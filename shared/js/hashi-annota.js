/* Logica Lab – pannello di annotazione delle app Hashi, per il docente.
   Si apre solo aggiungendo ?annota all'indirizzo di un'app Hashi (dalle app non ci sono collegamenti). Senza, ogni
   chiamata qui sotto non fa nulla.
   - Un registro per ogni schema: ogni clic o azione con l'orario, il fatto e una lettura da verificare (con il «?»).
     Si chiude con «risolta», «soluzione mostrata» o con il passaggio a un altro schema; «Ricomincia» non lo chiude.
   - I registri restano solo finché la pagina è aperta. Nessun indicatore calcolato.
   - Con il pannello aperto non si salvano partite, progressi, sessioni, passi né misure.
   Va caricato dopo progress.js, session.js e ladder.js e PRIMA di actions-zone.js (nucleo), che ricava lo stato dei
   pulsanti da saveGame e deve avvolgere la versione che non salva. Le app chiamano prepara(), prova(), le funzioni
   delle azioni e fine().
   Funziona anche in Node (per i test):  node shared/js/hashi-annota.test.js */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(root);
  else { root.LogicaLab = root.LogicaLab || {}; root.LogicaLab.hashiAnnota = factory(root); }
})(typeof self !== 'undefined' ? self : this, function (root) {
  'use strict';

  const attiva = !!(root.location && /[?&]annota(=|&|$)/.test(root.location.search));

  /* ---------- Le letture (senza pagina: si provano in Node) ---------- */

  const ponti = n => n === 0 ? 'nessun ponte' : n === 1 ? '1 ponte' : n + ' ponti';
  const oraCe = n => n ? 'ora c\'è ' + ponti(n) : 'ora non c\'è nessun ponte';
  const grado = (p, i, drawn) => p.edges.reduce((s, e, k) => s + (e.a === i || e.b === i ? drawn[k] : 0), 0);

  /* Un ponte cambiato nelle app in cui si traccia. p.certain (apertura) o p.solution (ponti e numeri) dicono quanti
     ponti vanno lì; drawn è lo schema dopo il cambio; nome(i) è il nome dell'isola. */
  function letturaPonte(p, k, from, drawn, nome) {
    const to = drawn[k], e = p.edges[k], apertura = !!p.certain;
    const giusti = (apertura ? p.certain : p.solution)[k];
    const tra = 'tra ' + nome(e.a) + ' e ' + nome(e.b);
    let fatto, forse;
    if (to > from) {
      fatto = (to === 1 ? 'Ha tracciato un ponte ' : 'Ha raddoppiato il ponte ') + tra + '.';
      if (to <= giusti) forse = apertura ? 'È un ponte certo: l\'ha dedotto?' : 'È nella soluzione: l\'ha dedotto?';
      else if (apertura) forse = giusti ? 'Il primo è certo, questo no: ha raddoppiato per abitudine?' : 'L\'app non la considera ancora deducibile (guarda solo un\'isola e le sue vicine)';
      else forse = 'Non è nella soluzione: un tentativo o un conto sbagliato?';
    } else {
      fatto = 'Con un altro tocco ha tolto ' + (from === 1 ? 'il ponte ' : 'il ponte doppio ') + tra + '.';
      forse = from === giusti ? 'Era giusto: voleva un altro numero di ponti o ha cambiato idea?' : 'Ha notato che non andava?';
    }
    const troppi = [e.a, e.b].filter(i => !(p.hidden || []).includes(i) && grado(p, i, drawn) > p.islands[i].num);
    troppi.forEach(i => {
      fatto += ' ' + nome(i) + ' ne ha ora ' + grado(p, i, drawn) + ', il numero è ' + p.islands[i].num + '.';
    });
    if (troppi.length) forse = 'Supera il numero dell\'isola: non ha contato i ponti già presenti?';
    return { fatto: fatto, forse: forse };
  }

  /* Un segno messo o tolto nelle app «trova gli errori». sbagliato = quell'elemento fa parte di un errore vero. */
  function letturaSegno(cosa, messo, sbagliato) {
    return {
      fatto: (messo ? 'Ha segnato ' : 'Ha tolto il segno: ') + cosa + '.',
      forse: messo
        ? (sbagliato ? 'Lì c\'è davvero un errore: ha riconosciuto la regola violata?' : 'Lì le regole sono rispettate: un\'ipotesi o una regola fraintesa?')
        : (sbagliato ? 'Lì l\'errore c\'è: aveva un dubbio?' : 'Lì non c\'è errore: ha ricontrollato?')
    };
  }

  function letturaAiuto(prima) {          // prima = le righe del registro, la più recente in fondo
    const ultima = prima[prima.length - 1];
    if (ultima && ultima.tipo === 'aiuto' && Date.now() - ultima.t < 5000) return 'Scorre gli aiuti senza provare?';
    if (!prima.some(r => r.tipo === 'ponte' || r.tipo === 'segno')) return 'Non sa da dove partire?';
    return 'Qui non sa come andare avanti?';
  }

  const SIMBOLI = {
    inizio: ['◆', 'Inizio'], ponte: ['═', 'Ponte'], segno: ['●', 'Segno'], isola: ['◎', 'Isola'], respinta: ['⊘', 'Azione respinta'],
    vuoto: ['·', 'Clic a vuoto'], annulla: ['↶', 'Annulla'], ricomincia: ['↺', 'Ricomincia'], aiuto: ['?', 'Aiuto'],
    giusta: ['✓', 'Risposta giusta'], sbagliata: ['✗', 'Risposta da rivedere'], soluzione: ['◉', 'Soluzione'],
    comando: ['▸', 'Comando'], fine: ['■', 'Fine della prova']
  };

  const spento = () => {};
  if (!attiva || !root.document) {
    return {
      attiva: false, prepara: spento, prova: spento, nota: spento, ponte: spento, segno: spento, aiuto: spento, fine: spento,
      letturaPonte: letturaPonte, letturaSegno: letturaSegno, letturaAiuto: letturaAiuto, ponti: ponti, oraCe: oraCe, SIMBOLI: SIMBOLI
    };
  }

  /* ---------- Niente si salva ---------- */

  const L = root.LogicaLab, doc = root.document;
  L.progress.saveGame = spento;
  L.progress.loadGame = () => null;                    // si parte sempre da uno schema nuovo (o da quello del link)
  L.progress.record = () => ({ newBest: false });

  /* Il resto si spegne all'avvio dell'app (prepara): default-lesson.js, caricato dopo, avvolge le funzioni della sessione
     e aprirebbe una lezione anche se poi non registrano nulla. */
  function nienteSessioni() {
    ['start', 'record', 'leave', 'setWho', 'setName'].forEach(f => { L.session[f] = spento; });
    L.ladder.registra = spento;
    ['prova', 'rifai', 'conto', 'fine', 'lascia', 'mossa', 'annulla', 'ricomincia', 'utile'].forEach(f => { L.misure[f] = spento; });
  }

  /* ---------- Il registro ---------- */

  const registri = [];
  let visto = 0, scritte = 0, motivo = null, pannello = null, lista = null, scelta = null;
  const corrente = () => registri[registri.length - 1];
  const due = n => (n < 10 ? '0' : '') + n;
  const ora = t => { const d = new Date(t); return due(d.getHours()) + ':' + due(d.getMinutes()) + ':' + due(d.getSeconds()); };

  function nota(tipo, fatto, forse) {
    const r = corrente();
    if (!r) return;
    const t = Date.now(), ultima = r.righe[r.righe.length - 1];
    r.righe.push({ tipo: tipo, fatto: fatto, forse: forse || '', t: t, dopo: ultima ? Math.round((t - ultima.t) / 1000) : null });
    scritte++;
    if (visto === registri.length - 1) aggiungi(r.righe[r.righe.length - 1]);
  }

  function etichetta(r, i) { return 'Prova ' + (i + 1) + ' · ' + r.titolo + ' · ' + (r.esito || 'in corso'); }
  function aggiornaScelta() {
    scelta.textContent = '';
    registri.forEach((r, i) => scelta.add(new Option(etichetta(r, i), i)));
    scelta.value = visto;
  }

  function fine(esito, fatto) {
    const r = corrente();
    if (!r || r.esito) return;
    nota('fine', fatto || 'Prova conclusa: ' + esito + '.');
    r.esito = esito;
    aggiornaScelta();
  }

  /* Un nuovo schema: chiude come abbandonata la prova ancora aperta. */
  function prova(puzzle, nomeGrado) {
    if (corrente()) fine('abbandonata', 'Prova abbandonata: ' + (motivo === 'grado' ? 'ha cambiato grado.' : 'ha cambiato schema.'));
    motivo = null;
    registri.push({ titolo: (puzzle.codice || 'schema') + ' (' + nomeGrado + ')', esito: null, righe: [] });
    visto = registri.length - 1;
    lista.textContent = '';
    aggiornaScelta();
    nota('inizio', 'Nuovo schema ' + (puzzle.codice || '') + ', grado ' + nomeGrado + ', ' + puzzle.islands.length + ' isole.');
  }

  /* ---------- Il pannello ---------- */

  function el(tag, cls, testo) {
    const e = doc.createElement(tag);
    if (cls) e.className = cls;
    if (testo !== undefined) e.textContent = testo;
    return e;
  }

  function aggiungi(riga) {
    const li = el('li', 'annota__riga annota__riga--' + riga.tipo);
    const s = SIMBOLI[riga.tipo] || SIMBOLI.comando;
    const simbolo = el('span', 'annota__simbolo', s[0]);
    simbolo.title = s[1];
    simbolo.setAttribute('role', 'img');
    simbolo.setAttribute('aria-label', s[1]);
    const corpo = el('div');
    corpo.append(el('div', 'annota__ora', ora(riga.t) + (riga.dopo === null ? '' : ' · dopo ' + riga.dopo + ' s')), el('div', '', riga.fatto));
    if (riga.forse) corpo.append(el('div', 'annota__forse', riga.forse));
    li.append(simbolo, corpo);
    lista.prepend(li);
    lista.scrollTop = 0;
  }

  function sposta(x, y) {
    const w = doc.documentElement.clientWidth, h = root.innerHeight;
    pannello.style.left = Math.max(0, Math.min(x, w - pannello.offsetWidth)) + 'px';
    pannello.style.top = Math.max(0, Math.min(y, h - pannello.offsetHeight)) + 'px';
  }

  function costruisci() {
    pannello = el('section', 'annota');
    pannello.setAttribute('role', 'dialog');                  // non modale: la prova resta usabile
    pannello.setAttribute('aria-label', 'Annotazioni per il docente');
    const testa = el('div', 'annota__testa');
    const presa = el('button', 'annota__presa', '⠿ Annotazioni · non si salva nulla');
    presa.type = 'button';
    presa.title = 'Trascina per spostare (da tastiera: frecce)';
    const riduci = el('button', 'annota__riduci', 'Riduci');
    riduci.type = 'button';
    riduci.setAttribute('aria-expanded', 'true');
    testa.append(presa, riduci);
    scelta = el('select', 'annota__scelta');
    scelta.setAttribute('aria-label', 'Registro della prova');
    lista = el('ol', 'annota__lista');
    lista.tabIndex = 0;
    lista.setAttribute('aria-label', 'Annotazioni, la più recente in alto');
    pannello.append(testa, scelta, lista);
    doc.body.append(pannello);
    sposta(12, 132);

    scelta.addEventListener('change', () => {
      visto = Number(scelta.value);
      lista.textContent = '';
      registri[visto].righe.forEach(aggiungi);
    });
    riduci.addEventListener('click', () => {
      const chiuso = pannello.classList.toggle('annota--ridotto');
      riduci.textContent = chiuso ? 'Apri' : 'Riduci';
      riduci.setAttribute('aria-expanded', String(!chiuso));
    });

    let presaA = null;
    testa.addEventListener('pointerdown', e => {
      if (e.target === riduci || e.button > 0) return;
      const r = pannello.getBoundingClientRect();
      presaA = { dx: e.clientX - r.left, dy: e.clientY - r.top };
      testa.setPointerCapture(e.pointerId);
      e.preventDefault();
    });
    testa.addEventListener('pointermove', e => { if (presaA) sposta(e.clientX - presaA.dx, e.clientY - presaA.dy); });
    ['pointerup', 'pointercancel'].forEach(n => testa.addEventListener(n, () => { presaA = null; }));
    presa.addEventListener('keydown', e => {
      const passo = { ArrowLeft: [-24, 0], ArrowRight: [24, 0], ArrowUp: [0, -24], ArrowDown: [0, 24] }[e.key];
      if (!passo) return;
      e.preventDefault();
      const r = pannello.getBoundingClientRect();
      sposta(r.left + passo[0], r.top + passo[1]);
    });
    root.addEventListener('resize', () => { const r = pannello.getBoundingClientRect(); sposta(r.left, r.top); });
  }

  /* ---------- I clic che nessuna azione dell'app ha annotato ---------- */

  function generico(t, spentoPrima, soluzione) {
    if (soluzione.startsWith('#board')) {
      if (L.comparsa && L.comparsa.inCorso()) nota('respinta', 'Ha toccato lo schema mentre stava comparendo.', 'Ha fretta di cominciare?');
      else if (corrente() && corrente().esito) nota('respinta', 'Ha toccato lo schema a prova conclusa.', 'Vuole ancora provare qualcosa?');
      else nota('vuoto', 'Ha toccato lo schema in un punto vuoto.', 'Mira imprecisa, o pensa che lì si possa fare qualcosa?');
      return;
    }
    const b = t.closest('button, a, summary, select, input, label');
    if (!b) { nota('vuoto', 'Ha cliccato dove non c\'è niente da premere.', 'Sta indicando, esitando o cercando un comando?'); return; }
    if (b.tagName === 'SELECT') { nota('comando', b.id === 'level' ? 'Ha aperto l\'elenco dei gradi.' : 'Ha aperto un elenco.'); return; }
    const nome = (b.getAttribute('aria-label') || b.textContent || '').replace(/^[^\p{L}\d?]+/u, '').replace(/\s+/g, ' ').trim().slice(0, 60);
    if (spentoPrima) nota('respinta', 'Ha premuto «' + nome + '», che adesso non è disponibile.', 'Si aspettava che facesse qualcosa?');
    else if (b.id === 'btn-reveal') nota('comando', 'Ha premuto «' + nome + '».', 'Sta pensando di arrendersi?');
    else if (b.id === 'btn-rules' || b.classList.contains('ll-rules-btn')) nota('comando', 'Ha aperto «' + nome + '».', 'Ha un dubbio sulle regole o sull\'uso?');
    else nota('comando', 'Ha premuto «' + (nome || 'un comando') + '».');
  }

  function ascolta() {
    /* Sulla finestra, in cattura: passa prima di tutti, anche di actions-zone.js che ferma i pulsanti non disponibili. */
    root.addEventListener('click', e => {
      const t = e.target;
      if (!t || !t.closest || pannello.contains(t)) return;
      const prima = scritte, b = t.closest('button');
      const spentoPrima = !!b && b.getAttribute('aria-disabled') === 'true';
      const dove = t.closest('#board') ? '#board' : '';
      if (b && b.id === 'btn-new' && !spentoPrima) motivo = 'schema';
      setTimeout(() => { if (scritte === prima) generico(t, spentoPrima, dove); }, 0);
    }, true);
    root.addEventListener('change', e => {
      if (!e.target || e.target.id !== 'level') return;
      motivo = 'grado';
      const o = e.target.options[e.target.selectedIndex];
      nota('comando', 'Ha scelto il grado ' + (o ? o.textContent : '') + '.');
    }, true);
  }

  /* Da chiamare all'avvio dell'app, prima del primo schema. */
  function prepara(appId) {
    nienteSessioni();
    doc.documentElement.setAttribute('data-annota', '');
    const C = L.coords, vero = C.styleOf;                 // le coordinate si vedono sempre: il registro nomina le isole così
    C.styleOf = id => id === appId ? C.textStyle(appId) : vero(id);
    costruisci();
    ascolta();
  }

  return {
    attiva: true, prepara: prepara, prova: prova, nota: nota, fine: fine,
    ponte: (p, k, from, drawn, nome) => { const x = letturaPonte(p, k, from, drawn, nome); nota('ponte', x.fatto, x.forse); },
    segno: (cosa, messo, sbagliato) => { const x = letturaSegno(cosa, messo, sbagliato); nota('segno', x.fatto, x.forse); },
    aiuto: testo => {
      const r = corrente();
      if (r) nota('aiuto', String(testo).replace(/<[^>]*>/g, ''), letturaAiuto(r.righe));
    },
    letturaPonte: letturaPonte, letturaSegno: letturaSegno, letturaAiuto: letturaAiuto, ponti: ponti, oraCe: oraCe, SIMBOLI: SIMBOLI
  };
});
