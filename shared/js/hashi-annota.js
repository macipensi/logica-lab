/* Logica Lab – pannello di sessione per il docente: app Hashi, «Star Battle: le ultime stelle»
   e «Sudoku: puzzle delle regioni».
   Si apre solo aggiungendo ?annota all'indirizzo di una di queste app (dalle app non ci sono collegamenti). Senza, ogni
   chiamata qui sotto non fa nulla.
   Quattro schede: «Riepilogo» della sessione (per serie, con i quattro indicatori: definiti sono orientamento,
   osservanza e persistenza),
   «Prove» con la più recente in alto (app, grado, esito, indizi, che stanno solo qui), «Azioni» della singola prova (ogni clic con l'orario, il fatto e una
   lettura da verificare, con il «?») e «Radar» (orientamento, osservanza e persistenza su tre assi, per ognuno la quota
   degli indizi a favore). Nessuna media fra indicatori.
   - La sessione è l'unica cosa che si salva (hashi-sessione.js): non si salvano partite, progressi, sessioni dei
     ragazzi, passi né misure. Una prova vi entra al primo gesto sullo schema.
   - La prova si chiude con «risolta», «soluzione mostrata» o con il passaggio a un altro schema; «Ricomincia» non la
     chiude. Ricaricando la pagina o cambiando app resta «interrotta».
   Va caricato dopo progress.js, session.js, ladder.js, hashi-persistenza.js, hashi-sessione.js, hashi-osservanza.js,
   hashi-orientamento.js, star-battle-osservanza.js, sudoku-osservanza.js e PRIMA di
   actions-zone.js (nucleo), che ricava lo stato dei pulsanti da saveGame e deve avvolgere la versione che non salva.
   Le app chiamano prepara(), prova(), le funzioni delle azioni e fine().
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
    if (!prima.some(r => r.tipo === 'ponte' || r.tipo === 'segno' || r.tipo === 'stella' || r.tipo === 'pezzo')) return 'Non sa da dove partire?';
    return 'Qui non sa come andare avanti?';
  }

  const SIMBOLI = {
    inizio: ['◆', 'Inizio'], ponte: ['═', 'Ponte'], stella: ['★', 'Stella'], pezzo: ['▦', 'Pezzo'], segno: ['●', 'Segno'], isola: ['◎', 'Isola'], respinta: ['⊘', 'Azione respinta'],
    appunto: ['✎', 'Appunto'], vuoto: ['·', 'Clic a vuoto'], annulla: ['↶', 'Annulla'], ricomincia: ['↺', 'Ricomincia'], aiuto: ['?', 'Aiuto'],
    giusta: ['✓', 'Risposta giusta'], sbagliata: ['✗', 'Risposta da rivedere'], soluzione: ['◉', 'Soluzione'],
    comando: ['▸', 'Comando'], fine: ['■', 'Fine della prova']
  };

  /* Nel testo di un'azione, le parti con una regola violata o un numero superato: vanno in ambra.
     croce = con il ✗ davanti (Star Battle e Sudoku). */
  const VIOLAZIONI = [
    [/[^\s.;,]+ \([^)]*\) ne ha ora \d+, il numero è \d+\./g, false],     // Hashi
    [/Viola: [^.]+\./g, true],                                             // Star Battle
    [/Contrasti: .+$/g, true]                                              // Sudoku
  ];
  function daSegnare(fatto) {
    const trovate = [];
    VIOLAZIONI.forEach(([re, croce]) => (fatto.match(re) || []).forEach(t => trovate.push({ testo: t, croce: croce })));
    return trovate;
  }

  /* L'etichetta dell'esito in «Prove»: simbolo e colore. Verde giusto, ambra soluzione mostrata, neutre le altre. */
  const ESITI = { 'risolta': ['✓', 'risolta'], 'soluzione mostrata': ['◉', 'soluzione'], 'abbandonata': ['■', 'neutro'] };
  const etichettaEsito = esito => {
    const e = ESITI[esito] || ['…', 'neutro'];
    return { simbolo: e[0], tipo: e[1], testo: esito || 'in corso' };
  };

  /* ---------- Il tempo ---------- */

  const FERMO_MS = 2 * 60 * 1000;               // come nelle misure del nucleo: dopo questo silenzio il tempo non si conta
  const PASSO_MS = 100;                         // ogni quanto si guarda se il tempo scorre
  const BUCO_MS = 1000;                         // se il computer si è fermato (sospensione), il buco non si conta

  /* I millisecondi da aggiungere: da = da quando il tempo scorre (null se è fermo), azione = l'ultimo gesto. */
  const tratto = (da, adesso, azione) =>
    da === null ? 0 : Math.max(0, Math.min(adesso, azione + FERMO_MS, da + BUCO_MS) - da);

  /* L'intervallo di una riga: dall'azione prima, e mai da prima che lo schema fosse comparso del tutto.
     null = non c'è (prima riga, o gesto fatto mentre lo schema compariva). */
  const intervallo = (prima, t, comparso, inComparsa) =>
    !prima || inComparsa ? null : Math.max(0, t - Math.max(prima.t, comparso || 0));

  const spento = () => {};
  if (!attiva || !root.document) {
    return {
      attiva: false, prepara: spento, prova: spento, riprendi: spento, nota: spento, serve: spento, controllo: spento, ponte: spento, schema: spento, stella: spento, regole: spento, evento: spento, segno: spento, aiuto: spento, fine: spento, conto: spento,
      letturaPonte: letturaPonte, letturaSegno: letturaSegno, letturaAiuto: letturaAiuto, ponti: ponti, oraCe: oraCe, SIMBOLI: SIMBOLI,
      tratto: tratto, intervallo: intervallo, daSegnare: daSegnare, etichettaEsito: etichettaEsito
    };
  }

  /* ---------- Niente di ciò che è dei ragazzi si salva ---------- */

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

  let appId = '', azione = 0, da = null, cur = null, led = null, guasta = false;
  let visto = null, vista = 'azioni', scritte = 0, motivo = null;
  let pannello = null, lista = null, scelta = null, nuovoSel = null, riepilogoEl = null, proveEl = null, radarEl = null, avviso = null;
  const linguette = {}, viste = {};
  let S, memoria;
  const due = n => (n < 10 ? '0' : '') + n;
  const ora = t => { const d = new Date(t); return due(d.getHours()) + ':' + due(d.getMinutes()) + ':' + due(d.getSeconds()); };
  /* Il nome breve; per Star Battle il titolo intero, perché «Completa lo schema» c'è anche negli Hashi. */
  const nomeApp = id => {
    const a = (L.apps || []).find(x => x.id === id);
    const intero = [L.starBattleOsservanza, L.sudokuOsservanza].some(o => o && id === o.APP);
    return !a ? id : intero ? a.title : a.breve || a.title;
  };
  const indiziDi = p => S.APP.includes(p.app) ? L.hashiPersistenza.indizi(p) : [];   // la persistenza è solo di Hashi
  const diHashi = elenco => elenco.filter(p => S.APP.includes(p.app));
  /* Le prove della sessione; quella aperta qui c'è solo se è già entrata (o se serve per il registro). */
  const prove = conAperta => S.elenco(memoria, cur && !cur.scartata && (cur.entrata || conAperta) ? cur : null);
  const provaVista = () => visto === (cur && cur.id) ? cur : prove(true).find(p => p.id === visto) || null;

  function salva(p) {
    if (!p.entrata || p.scartata) return;
    const x = S.salva(memoria, p);
    guasta = !x.salvata;
    if (!x.salvata) avvisa('Non riesco a salvare: lo spazio del browser è pieno. Copia la sessione.');
    else if (x.tagliate) avvisa('Spazio quasi pieno: tolte le azioni delle prove più vecchie, il riepilogo resta.');
  }

  function nota(tipo, fatto, forse) {
    if (!cur) return;
    aggiorna();
    const t = Date.now(), ultima = cur.righe[cur.righe.length - 1];
    const riga = { tipo: tipo, fatto: fatto, forse: forse || '', t: t, dopoMs: intervallo(ultima, t, cur.comparso, inComparsa()) };
    cur.righe.push(riga);
    scritte++;
    contaRicomincia(cur, tipo);
    if (cur.orientamento && !cur.esito) L.hashiOrientamento.azione(cur.orientamento, tipo);
    const entra = !cur.entrata && S.gesto(tipo);
    if (entra) cur.entrata = true;
    salva(cur);
    if (visto === cur.id) aggiungi(riga);
    if (entra) aggiornaScelta();
    ridisegna();
  }

  /* «Ricomincia» conta solo a prova aperta e se dall'inizio, o dal «Ricomincia» prima, si è fatto qualcosa. */
  function contaRicomincia(r, tipo) {
    if (r.esito) return;
    if (['ponte', 'stella', 'pezzo', 'segno', 'annulla', 'aiuto'].includes(tipo)) r.fatto = true;
    else if (tipo === 'ricomincia' && r.fatto) { r.ricomincia.push(r.tempo); r.fatto = false; }
  }

  /* Errori e aiuti della prova in corso: le app lo chiamano a ogni salvataggio. */
  function conto(tally) {
    if (!cur || cur.esito) return;
    if (tally.errors > cur.errori) cur.fatto = true;
    cur.errori = tally.errors || 0;
    cur.aiuti = tally.hints || 0;
    salva(cur);
    ridisegna();
  }

  /* Il verso di un indizio: simbolo, parole e colore. Senza verso si distingue se c'è stata l'occasione (testo del fatto). */
  const VERSI = { favore: ['▲', 'A favore'], contro: ['▼', 'Contro'], senza: ['●', 'Senza verso'], non: ['○', 'Non osservato'] };
  const chiave = x => x.verso === 'a favore' ? 'favore' : x.verso === 'contro' ? 'contro' : /non osservat|non registrat/.test(x.fatto) ? 'non' : 'senza';
  function verso(x) {
    const k = chiave(x), d = el('div', 'annota__verso'), m = el('span', 'annota__evid annota__evid--' + k);
    const s = el('span', '', VERSI[k][0] + ' '); s.setAttribute('aria-hidden', 'true');
    m.append(s, doc.createTextNode(VERSI[k][1]));
    d.append(m);
    if (x.daVerificare) d.append(el('span', 'annota__daver', ', da verificare'));
    return d;
  }
  /* Un testo con le violazioni in ambra. parti = [{ testo, croce }], tutte contenute nel testo. */
  function violata(testo, croce) {
    const m = el('span', 'annota__viola');
    if (croce) { const s = el('span', '', '✗ '); s.setAttribute('aria-hidden', 'true'); m.append(s); }
    m.append(doc.createTextNode(testo));
    return m;
  }
  function conViolazioni(cls, testo, parti) {
    const d = el('div', cls);
    let resto = testo;
    parti.forEach(p => {
      const i = resto.indexOf(p.testo);
      if (i < 0) return;
      d.append(doc.createTextNode(resto.slice(0, i)), violata(p.testo, p.croce));
      resto = resto.slice(i + p.testo.length);
    });
    d.append(doc.createTextNode(resto));
    return d;
  }
  /* Un controllo degli Hashi: una regola per riga, ✓ rispettata o ✗ violata. */
  function controlloARighe(c) {
    const d = el('div');
    d.append(el('div', '', c.testa));
    c.regole.forEach((r, i) => {
      const riga = el('div');
      if (r.ok) {
        const s = el('span', '', '✓ '); s.setAttribute('aria-hidden', 'true');
        const ok = el('span', 'annota__rispettata'); ok.append(s, doc.createTextNode(r.nome));
        riga.append(ok);
      } else riga.append(violata(r.nome, true));
      riga.append(doc.createTextNode(r.dettaglio + (i === c.regole.length - 1 ? c.coda : '')));
      d.append(riga);
    });
    return d;
  }
  function indizio(x) {
    const li = el('li', 'annota__indizio annota__indizio--' + chiave(x));
    li.append(verso(x), x.controllo ? controlloARighe(x.controllo)
      : conViolazioni('', x.fatto, x.evidenzia ? [{ testo: x.evidenzia, croce: true }] : []));
    if (x.alternativa) li.append(el('div', 'annota__forse', 'Oppure: ' + x.alternativa));
    return li;
  }
  function riquadro(titolo) {
    const d = el('section', 'annota__riquadro');
    d.append(el('h3', 'annota__indicatore', titolo));
    return d;
  }

  /* Il riquadro di un indicatore in «Prove»: la sigla in una targhetta. */
  function riquadroProva(sigla, nome) {
    const d = el('section', 'annota__riquadro annota__riquadro--prova'), h = el('h3', 'annota__indicatore');
    h.append(el('span', 'annota__targa', sigla), doc.createTextNode(' ' + nome));
    d.append(h);
    return d;
  }

  const orientamentoDi = p => L.hashiOrientamento.indizi(p, L.hashiPersistenza.alDecimo);

  /* Solo «le ultime stelle»: le regole che lo schema richiede, poi ogni stella messa o tolta e ogni controllo. */
  function schema(puzzle) {
    if (!cur) return;
    cur.osservanza = L.starBattleOsservanza.nuovo(L.starBattleOsservanza.serve(puzzle));
    salva(cur);
    ridisegna();
  }

  function stella(evento) {
    if (!cur || cur.esito || !cur.osservanza) return;
    cur.osservanza.eventi.push(Object.assign({ t: Date.now(), aiuti: cur.aiuti }, evento));
    salva(cur);
    ridisegna();
  }

  /* Solo «puzzle delle regioni»: le regole richieste e gli aiuti visivi; gli eventi passano da stella(). */
  function regole(osservanza) {
    if (!cur) return;
    cur.osservanza = osservanza;
    salva(cur);
    ridisegna();
  }

  /* Solo «ponti e numeri»: se il collegamento serve, e lo schema intero a ogni «Controlla lo schema». */
  function serve(risposta) {
    if (!cur) return;
    cur.osservanza = { serve: risposta, controlli: [] };
    ridisegna();
  }

  function controllo(puzzle, drawn, esito, nome) {
    if (!cur || cur.esito || !cur.osservanza) return;
    L.hashiOsservanza.aggiungi(cur.osservanza, drawn, Object.assign(L.hashiOsservanza.stato(puzzle, drawn, nome),
      { giusto: esito.solved, arancione: esito.wrong.length > 0, aiuti: cur.aiuti }));
    salva(cur);
    ridisegna();
  }

  /* Il tempo della prova: fermo a pagina nascosta, tra due schemi, mentre lo schema compare, con una finestra aperta
     e dopo 2 minuti senza gesti. «Ricomincia» non lo azzera. Si somma in millisecondi dagli istanti: a ogni passo, a ogni
     gesto e quando la pagina si nasconde o torna. */
  const inPausa = () => !!(L.pausa && L.pausa.inCorso());
  const inComparsa = () => !!(L.comparsa && L.comparsa.inCorso());
  function aggiorna() {
    const r = cur, t = Date.now();
    if (!r) return;
    if (!r.esito) r.tempo += tratto(da, t, azione);
    const pausa = inPausa(), compare = inComparsa();
    if (pausa || compare) azione = t;
    else if (r.righe.length && !r.comparso) r.comparso = t;          // lo schema è comparso del tutto
    da = r.esito || doc.hidden || pausa || compare || doc.querySelector('dialog[open]') ? null : t;
  }

  const titolo = (r, i) => 'Prova ' + (i + 1) + ' · ' + nomeApp(r.app) + ' · ' + r.grado + ' · ' + r.codice;
  const etichetta = (r, i) => titolo(r, i) + ' · ' + (r.esito || 'in corso');

  function aggiornaScelta() {
    scelta.textContent = '';
    prove(true).forEach((r, i) => scelta.prepend(new Option(etichetta(r, i), r.id)));       // la più recente in alto
    scelta.value = visto;
  }

  function fine(esito, fatto) {
    if (!cur || cur.esito) return;
    aggiorna();
    nota('fine', fatto || 'Prova conclusa: ' + esito + '.');
    cur.esito = esito;
    salva(cur);
    aggiornaScelta();
    ridisegna();
  }

  /* Un nuovo schema: chiude come abbandonata la prova ancora aperta. */
  function prova(puzzle, nomeGrado, com) {
    if (cur) fine('abbandonata', 'Prova abbandonata: ' + (motivo === 'grado' ? 'ha cambiato grado.' : 'ha cambiato schema.'));
    motivo = null;
    const t = Date.now();
    cur = { id: t.toString(36) + Math.random().toString(36).slice(2, 7), app: appId, grado: nomeGrado,
      codice: puzzle.codice || 'schema', inizio: t, esito: null, righe: [], errori: 0, aiuti: 0, ms: true, tempo: 0, ricomincia: [], comparso: 0,
      fatto: false, entrata: false, nuovo: null, standard: L.hashiPersistenza.standardDi(appId, puzzle.level, puzzle.codice) };
    azione = t;
    da = null;
    if (appId === L.hashiOrientamento.APP) cur.orientamento = L.hashiOrientamento.nuovo();
    mostra(cur.id);
    nota('inizio', 'Nuovo schema ' + (puzzle.codice || '') + ', grado ' + nomeGrado + ', ' + (com || puzzle.islands.length + ' isole') + '.');
    root.setTimeout(aggiorna, 0);                    // dopo che l'app ha avviato la comparsa (se è spenta, è già comparso)
  }

  /* Il registro di una prova nel livello «Azioni». */
  function mostra(id) {
    visto = id;
    aggiornaScelta();
    const r = provaVista();
    lista.textContent = '';
    if (r) r.righe.forEach(aggiungi);
    if (r && r.tagliata) lista.append(el('li', 'annota__forse', 'Azioni non più conservate (spazio esaurito).'));
    nuovoSel.value = !r || r.nuovo === null ? '' : r.nuovo ? 'si' : 'no';
  }

  /* ---------- Riepilogo e prove ---------- */

  function disegnaRiepilogo() {
    const tutte = prove(false), c = S.conta(diHashi(tutte), indiziDi);
    riepilogoEl.textContent = '';
    riepilogoEl.append(el('h2', 'annota__titolo', 'Serie Hashi'), el('p', 'annota__nota', S.testoProve(c)));
    S.INDICATORI.forEach(([sigla, nome]) => {
      const q = riquadro(nome + ' (' + sigla + ')');
      if (sigla === 'ORI' || sigla === 'OSS') {
        const o = sigla === 'ORI' ? L.hashiOrientamento : L.hashiOsservanza;
        q.append(el('div', '', nomeApp(o.APP) + ': ' + o.testo(o.conta(tutte))), el('div', 'annota__forse', 'Altre app Hashi: non ancora definito.'));
      } else if (sigla !== 'PER') q.append(el('div', 'annota__forse', 'Non ancora definito.'));
      else {
        q.append(el('div', '', 'Serie: ' + S.testoPersistenza(c)));
        S.APP.forEach(a => q.append(el('div', 'annota__perapp', nomeApp(a) + ': ' + S.testoPersistenza(S.conta(tutte.filter(p => p.app === a), indiziDi)))));
      }
      riepilogoEl.append(q);
    });
    const sb = L.starBattleOsservanza, stelle = tutte.filter(p => p.app === sb.APP);
    riepilogoEl.append(el('h2', 'annota__titolo', 'Serie Star Battle'), el('p', 'annota__nota', S.testoProve(S.conta(stelle, indiziDi))));
    S.INDICATORI.forEach(([sigla, nome]) => {
      const q = riquadro(nome + ' (' + sigla + ')');
      if (sigla === 'OSS') {
        q.append(el('div', '', nomeApp(sb.APP) + ': ' + sb.testo(sb.conta(tutte))), el('div', 'annota__forse', 'Altre app Star Battle: non ancora definito.'));
      } else q.append(el('div', 'annota__forse', 'Non ancora definito.'));
      riepilogoEl.append(q);
    });
    const sd = L.sudokuOsservanza, regioni = tutte.filter(p => p.app === sd.APP);
    riepilogoEl.append(el('h2', 'annota__titolo', 'Serie Sudoku'), el('p', 'annota__nota', S.testoProve(S.conta(regioni, indiziDi))));
    S.INDICATORI.forEach(([sigla, nome]) => {
      const q = riquadro(nome + ' (' + sigla + ')');
      if (sigla === 'OSS') {
        q.append(el('div', '', nomeApp(sd.APP) + ': ' + sd.testo(sd.conta(tutte))), el('div', 'annota__forse', 'Altre app Sudoku: non ancora definito.'));
      } else q.append(el('div', 'annota__forse', 'Non ancora definito.'));
      riepilogoEl.append(q);
    });
  }

  function disegnaProve() {
    const tutte = prove(false), torna = segnaPosto();
    proveEl.textContent = '';
    if (!tutte.length) { proveEl.append(el('p', 'annota__nota', 'Ancora nessuna prova: entra al primo gesto sullo schema.')); return; }
    const ol = el('ol', 'annota__elenco');
    tutte.forEach((p, i) => {
      const li = el('li');
      li.dataset.prova = p.id;
      const b = el('button', 'annota__prova', titolo(p, i));
      b.type = 'button';
      b.addEventListener('click', () => { apri('azioni'); mostra(p.id); linguette.azioni.focus(); });
      const ul = el('div');
      const gruppo = (sigla, nome, elenco) => {
        if (!elenco.length) return;
        const q = riquadroProva(sigla, nome), l = el('ul', 'annota__elenco');
        elenco.forEach(x => l.append(indizio(x)));
        q.append(l); ul.append(q);
      };
      gruppo('ORI', 'Orientamento', orientamentoDi(p));
      gruppo('PER', 'Persistenza', indiziDi(p));
      gruppo('OSS', 'Osservanza', L.hashiOsservanza.indizi(tutte, i));   // serve tutta la sessione, per il «già capito»
      gruppo('OSS', 'Osservanza', L.starBattleOsservanza.indizi(tutte, i));
      gruppo('OSS', 'Osservanza', L.sudokuOsservanza.indizi(tutte, i));
      const poi = S.dopo(tutte, i, nomeApp);
      const durata = L.hashiPersistenza.durataDi(p);
      const e = etichettaEsito(p.esito), esito = el('span', 'annota__esito annota__esito--' + e.tipo);
      const segno = el('span', '', e.simbolo + ' '); segno.setAttribute('aria-hidden', 'true');
      esito.append(segno, doc.createTextNode(e.testo));
      li.append(b, esito, el('div', 'annota__ora', S.orario(p.inizio) + (durata ? ' · durata ' + durata : '')), ul);
      if (poi) li.append(el('div', 'annota__forse', poi));
      ol.prepend(li);                                    // la più recente in alto, con il suo numero
    });
    proveEl.append(ol);
    torna();
  }

  /* Ridisegnando l'elenco, chi è in cima resta in cima (e vede la prova nuova); chi è più in basso
     resta sulla prova che stava leggendo. */
  function segnaPosto() {
    const alto = () => proveEl.getBoundingClientRect().top;
    const li = proveEl.scrollTop > 0 &&
      [...proveEl.querySelectorAll('li[data-prova]')].find(x => x.getBoundingClientRect().bottom > alto());
    if (!li) return () => { proveEl.scrollTop = 0; };
    const id = li.dataset.prova, dove = li.getBoundingClientRect().top - alto();
    return () => {
      const nuovo = proveEl.querySelector('li[data-prova="' + id + '"]');
      if (nuovo) proveEl.scrollTop += nuovo.getBoundingClientRect().top - alto() - dove;
    };
  }

  /* Un elemento del disegno. */
  function svg(tag, attr, testo) {
    const e = doc.createElementNS('http://www.w3.org/2000/svg', tag);
    Object.keys(attr).forEach(k => e.setAttribute(k, attr[k]));
    if (testo !== undefined) e.textContent = testo;
    return e;
  }

  /* Tre assi da 0 a 100%. L'area c'è solo se i tre hanno un valore; un asse senza dati non ha il punto. */
  function disegno(assi) {
    const cx = 130, cy = 112, r = 82;
    const xy = (i, q) => {
      const g = (-90 + 120 * i) * Math.PI / 180;
      return [+(cx + r * q * Math.cos(g)).toFixed(1), +(cy + r * q * Math.sin(g)).toFixed(1)];
    };
    const giro = q => assi.map((_, i) => xy(i, q).join(',')).join(' ');
    const d = svg('svg', { viewBox: '0 0 260 184', class: 'annota__radar', 'aria-hidden': 'true' });
    [.25, .5, .75, 1].forEach(q => d.append(svg('polygon', { points: giro(q), class: 'annota__griglia' })));
    assi.forEach((a, i) => {
      const fine = xy(i, 1);
      d.append(svg('line', { x1: cx, y1: cy, x2: fine[0], y2: fine[1], class: 'annota__griglia' }));
      const t = [[cx, cy - r - 9, 'middle'], [fine[0], fine[1] + 16, 'middle'], [fine[0], fine[1] + 16, 'middle']][i];
      d.append(svg('text', { x: t[0], y: t[1], 'text-anchor': t[2], class: 'annota__sigla' },
        a.sigla + ' ' + (a.percento === null ? '–' : a.percento + '%')));
    });
    [[.5, '50%'], [1, '100%']].forEach(([q, t]) =>
      d.append(svg('text', { x: cx + 3, y: xy(0, q)[1] + 10, class: 'annota__scala' }, t)));
    const punti = assi.map((a, i) => a.percento === null ? null : xy(i, a.percento / 100));
    if (punti.every(Boolean)) d.append(svg('polygon', { points: punti.map(p => p.join(',')).join(' '), class: 'annota__area-radar' }));
    punti.forEach(p => {
      if (!p) return;
      d.append(svg('line', { x1: cx, y1: cy, x2: p[0], y2: p[1], class: 'annota__raggio' }),
        svg('circle', { cx: p[0], cy: p[1], r: 5, class: 'annota__punto' }));
    });
    return d;
  }

  function disegnaRadar() {
    const assi = S.radar(diHashi(prove(false)), indiziDi, L.hashiOsservanza, L.hashiOrientamento);
    radarEl.textContent = '';
    radarEl.append(el('h2', 'annota__titolo', 'Serie Hashi'),
      el('p', 'annota__forse', 'Misura sperimentale: indizi da verificare, non una valutazione.'), disegno(assi));
    const ul = el('ul', 'annota__elenco');
    assi.forEach(a => {
      const li = el('li');
      li.append(el('strong', '', a.nome + ' (' + a.sigla + ')'), el('div', '', S.testoAsse(a)),
        el('div', 'annota__ora', a.fonte ? 'Solo da ' + nomeApp(a.fonte) + '.' : 'Da tutte le app Hashi.'));
      ul.append(li);
    });
    radarEl.append(ul);
  }

  /* Il led di prova: gli stessi stati e colori di quello nel riquadro «Lezione» (indizi-lezione.js), che c'è solo con la chiave. */
  function disegnaLed() {
    if (!led) return;
    const stato = guasta ? 'guasta' : cur && cur.entrata && !cur.esito ? 'attiva' : 'nessuna';
    led.dataset.stato = stato;
    led.setAttribute('aria-label', 'Led di prova: ' + { nessuna: 'spento', attiva: 'acceso', guasta: 'errore' }[stato]);
    led.title = led.getAttribute('aria-label');
  }

  function ridisegna() {
    if (!pannello) return;
    disegnaLed();
    if (vista === 'riepilogo') disegnaRiepilogo();
    else if (vista === 'prove') disegnaProve();
    else if (vista === 'radar') disegnaRadar();
  }

  function apri(nome) {
    vista = nome;
    Object.keys(viste).forEach(k => {
      viste[k].hidden = k !== nome;
      linguette[k].setAttribute('aria-selected', String(k === nome));
      linguette[k].tabIndex = k === nome ? 0 : -1;
    });
    if (nome === 'azioni') mostra(visto); else ridisegna();
  }

  function avvisa(testo) { if (avviso) avviso.textContent = testo; }

  /* ---------- I comandi della sessione ---------- */

  function pulsante(testo, fa) {
    const b = el('button', 'annota__comando', testo);
    b.type = 'button';
    b.addEventListener('click', fa);
    return b;
  }

  function copia() {
    const testo = S.testo(prove(false), indiziDi, nomeApp, L.hashiPersistenza, L.hashiOsservanza, L.hashiOrientamento, L.starBattleOsservanza, L.sudokuOsservanza);
    const aMano = () => {
      const area = el('textarea', 'annota__area');
      area.value = testo;
      pannello.append(area);
      area.select();
      let fatto = false;
      try { fatto = doc.execCommand('copy'); } catch (e) { /* ignora */ }
      area.remove();
      avvisa(fatto ? 'Sessione copiata.' : 'Non riesco a copiare da questo browser.');
    };
    if (root.navigator.clipboard) root.navigator.clipboard.writeText(testo).then(() => avvisa('Sessione copiata.'), aMano);
    else aMano();
  }

  function comandi() {
    const piede = el('div', 'annota__piede');
    const riga = el('div', 'annota__bottoni');
    const conferma = el('div', 'annota__bottoni');
    conferma.hidden = true;
    const nuova = pulsante('Nuova sessione', () => { riga.hidden = true; conferma.hidden = false; no.focus(); });
    const no = pulsante('Annulla', () => { conferma.hidden = true; riga.hidden = false; nuova.focus(); });
    const si = pulsante('Cancella tutto', () => {
      S.svuota(memoria);
      if (cur) cur.scartata = true;
      conferma.hidden = true; riga.hidden = false;
      visto = cur && cur.id;
      lista.textContent = '';
      aggiornaScelta();
      apri('riepilogo');
      avvisa('Sessione vuota. La prova in corso non ne fa parte: la prossima parte con «Cambia schema».');
    });
    riga.append(pulsante('Copia la sessione', copia), nuova);
    conferma.append(el('span', '', 'Cancellare tutte le prove?'), si, no);
    const app = el('nav', 'annota__app');
    app.setAttribute('aria-label', 'Apri un\'altra app con il pannello');
    S.APP.concat(L.starBattleOsservanza.APP, L.sudokuOsservanza.APP).forEach(id => {
      if (id === appId) { app.append(el('span', '', nomeApp(id))); return; }
      const a = el('a', '', nomeApp(id));
      a.href = '../' + id + '/index.html?annota';
      app.append(a);
    });
    avviso = el('div', 'annota__avviso');
    avviso.setAttribute('role', 'status');
    piede.append(riga, conferma, app, avviso);
    return piede;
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
    const dopo = L.hashiPersistenza.dopoDi(riga);
    corpo.append(el('div', 'annota__ora', ora(riga.t) + (dopo ? ' · ' + dopo : '')),
      conViolazioni('annota__fatto', riga.fatto, daSegnare(riga.fatto)));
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

  /* Larghezza e altezza: si trascinano il lato destro, il lato in basso o l'angolo, sempre dentro la finestra. */
  function misura(larga, alta) {
    const r = pannello.getBoundingClientRect();
    const limita = (v, max) => Math.max(0, Math.min(v, max)) + 'px';           // il minimo è nel CSS
    if (larga !== null) pannello.style.width = limita(larga, doc.documentElement.clientWidth - r.left);
    if (alta !== null) pannello.style.height = limita(alta, root.innerHeight - r.top);
  }

  function maniglia(dove, inX, inY) {
    const m = el(inX && inY ? 'button' : 'div', 'annota__maniglia annota__maniglia--' + dove);
    if (inX && inY) {                                          // solo l'angolo è raggiungibile da tastiera
      m.type = 'button';
      m.setAttribute('aria-label', 'Ridimensiona il pannello (frecce)');
      m.title = 'Trascina per allargare o allungare (da tastiera: frecce)';
    } else m.setAttribute('aria-hidden', 'true');
    let presaA = null;
    m.addEventListener('pointerdown', e => {
      if (e.button > 0) return;
      const r = pannello.getBoundingClientRect();
      presaA = { dx: r.right - e.clientX, dy: r.bottom - e.clientY };
      m.setPointerCapture(e.pointerId);
      e.preventDefault();
    });
    m.addEventListener('pointermove', e => {
      if (!presaA) return;
      const r = pannello.getBoundingClientRect();
      misura(inX ? e.clientX + presaA.dx - r.left : null, inY ? e.clientY + presaA.dy - r.top : null);
    });
    ['pointerup', 'pointercancel'].forEach(n => m.addEventListener(n, () => { presaA = null; }));
    m.addEventListener('keydown', e => {
      const passo = { ArrowLeft: [-24, 0], ArrowRight: [24, 0], ArrowUp: [0, -24], ArrowDown: [0, 24] }[e.key];
      if (!passo) return;
      e.preventDefault();
      const r = pannello.getBoundingClientRect();
      misura(passo[0] ? r.width + passo[0] : null, passo[1] ? r.height + passo[1] : null);
    });
    return m;
  }

  function costruisci() {
    pannello = el('section', 'annota');
    pannello.setAttribute('role', 'dialog');                  // non modale: la prova resta usabile
    pannello.setAttribute('aria-label', 'Sessione, per il docente');
    const testa = el('div', 'annota__testa');
    const presa = el('button', 'annota__presa', '⠿ Sessione · si salva solo questo pannello');
    presa.type = 'button';
    presa.title = 'Trascina per spostare (da tastiera: frecce)';
    const riduci = el('button', 'annota__riduci', 'Riduci');
    riduci.type = 'button';
    riduci.setAttribute('aria-expanded', 'true');
    led = el('span', 'annota__led');
    led.setAttribute('role', 'img');
    const tasti = el('button', 'annota__riduci', 'Tasselli');
    tasti.type = 'button';
    tasti.addEventListener('click', () => L.indiziLezione.mostraTasselli(root, prove(false), cur && !cur.esito ? cur.id : null));
    testa.append(presa, led, tasti, riduci);
    disegnaLed();

    const barra = el('div', 'annota__linguette');
    barra.setAttribute('role', 'tablist');
    const nomi = { riepilogo: 'Riepilogo', prove: 'Prove', azioni: 'Azioni', radar: 'Radar' };
    Object.keys(nomi).forEach(k => {
      const b = el('button', 'annota__linguetta', nomi[k]);
      b.type = 'button';
      b.id = 'annota-tab-' + k;
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-controls', 'annota-vista-' + k);
      b.addEventListener('click', () => apri(k));
      linguette[k] = b;
      barra.append(b);
      const v = el('div', 'annota__vista annota__vista--' + k);
      v.id = 'annota-vista-' + k;
      v.setAttribute('role', 'tabpanel');
      v.setAttribute('aria-labelledby', b.id);
      viste[k] = v;
    });
    barra.addEventListener('keydown', e => {
      const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
      if (!d) return;
      e.preventDefault();
      const k = Object.keys(nomi), n = k[(k.indexOf(vista) + d + k.length) % k.length];
      apri(n);
      linguette[n].focus();
    });

    riepilogoEl = viste.riepilogo;
    proveEl = viste.prove;
    radarEl = viste.radar;
    riepilogoEl.tabIndex = proveEl.tabIndex = radarEl.tabIndex = 0;

    scelta = el('select', 'annota__scelta');
    scelta.setAttribute('aria-label', 'Registro della prova');
    const etichettaNuovo = el('label', 'annota__nuovo', 'Lo schema era nuovo? ');
    nuovoSel = el('select');
    [['', 'non indicato'], ['si', 'sì'], ['no', 'no']].forEach(([v, t]) => nuovoSel.add(new Option(t, v)));
    etichettaNuovo.append(nuovoSel);
    lista = el('ol', 'annota__lista');
    lista.tabIndex = 0;
    lista.setAttribute('aria-label', 'Annotazioni, la più recente in alto');
    viste.azioni.append(scelta, etichettaNuovo, lista);

    pannello.append(testa, barra, viste.riepilogo, viste.prove, viste.azioni, viste.radar, comandi(),
      maniglia('destra', true, false), maniglia('basso', false, true), maniglia('angolo', true, true));
    doc.body.append(pannello);
    Object.keys(viste).forEach(k => {
      viste[k].hidden = k !== vista;
      linguette[k].setAttribute('aria-selected', String(k === vista));
      linguette[k].tabIndex = k === vista ? 0 : -1;
    });
    sposta(12, 132);

    scelta.addEventListener('change', () => mostra(scelta.value));
    nuovoSel.addEventListener('change', () => {
      const r = provaVista();
      if (!r) return;
      r.nuovo = nuovoSel.value === '' ? null : nuovoSel.value === 'si';
      if (r === cur) { salva(r); return; }
      const vera = S.leggi(memoria).prove.find(p => p.id === r.id);       // senza toccare l'esito salvato
      if (vera) { vera.nuovo = r.nuovo; S.salva(memoria, vera); }
    });
    root.addEventListener('storage', e => { if (e.key === S.CHIAVE) { aggiornaScelta(); ridisegna(); } });
    root.addEventListener('pagehide', () => { if (cur) { aggiorna(); salva(cur); } });
    doc.addEventListener('visibilitychange', () => { if (cur) { aggiorna(); salva(cur); } });
    riduci.addEventListener('click', () => {
      const chiuso = pannello.classList.toggle('annota--ridotto');
      riduci.textContent = chiuso ? 'Apri' : 'Riduci';
      riduci.setAttribute('aria-expanded', String(!chiuso));
    });

    let presaA = null;
    testa.addEventListener('pointerdown', e => {
      if (e.target.matches('.annota__riduci') || e.button > 0) return;      // i pulsanti della testata non trascinano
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
      else if (cur && cur.esito) nota('respinta', 'Ha toccato lo schema a prova conclusa.', 'Vuole ancora provare qualcosa?');
      else nota('vuoto', 'Ha toccato lo schema in un punto vuoto.', 'Mira imprecisa, o pensa che lì si possa fare qualcosa?');
      return;
    }
    if (t.closest('.slot, .piece')) return;            // pezzi e posti del Sudoku: li racconta l'app (eventi pointer)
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
  function prepara(id) {
    appId = id;
    S = L.hashiSessione;
    try { memoria = root.localStorage; memoria.getItem(S.CHIAVE); }
    catch (e) { memoria = { getItem: () => null, setItem: () => { throw e; }, removeItem: () => {} }; }
    nienteSessioni();
    doc.documentElement.setAttribute('data-annota', '');
    const C = L.coords, vero = C.styleOf;                 // le coordinate si vedono sempre: il registro nomina le isole così
    C.styleOf = x => x === id ? C.textStyle(id) : vero(x);
    costruisci();
    ascolta();
    ['pointerdown', 'keydown'].forEach(n => root.addEventListener(n, () => { aggiorna(); azione = Date.now(); aggiorna(); }, true));
    root.setInterval(aggiorna, PASSO_MS);
  }

  return {
    attiva: true, prepara: prepara, prova: prova, riprendi: () => {}, schema: schema, stella: stella, regole: regole, evento: stella, serve: serve, controllo: controllo, nota: nota, fine: fine, conto: conto,
    ponte: (p, k, from, drawn, nome) => {
      const x = letturaPonte(p, k, from, drawn, nome);
      nota('ponte', x.fatto, x.forse);
      if (!cur || cur.esito || !cur.orientamento) return;
      const e = p.edges[k];
      L.hashiOrientamento.ponte(cur.orientamento, k, drawn[k], p.certain, p.solution, 'tra ' + nome(e.a) + ' e ' + nome(e.b), cur.tempo);
      salva(cur);
      ridisegna();
    },
    segno: (cosa, messo, sbagliato) => { const x = letturaSegno(cosa, messo, sbagliato); nota('segno', x.fatto, x.forse); },
    aiuto: testo => {
      if (cur) nota('aiuto', String(testo).replace(/<[^>]*>/g, ''), letturaAiuto(cur.righe));
    },
    letturaPonte: letturaPonte, letturaSegno: letturaSegno, letturaAiuto: letturaAiuto, ponti: ponti, oraCe: oraCe, SIMBOLI: SIMBOLI
  };
});
