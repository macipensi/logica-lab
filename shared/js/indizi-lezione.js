/* Logica Lab – indizi nelle lezioni con la chiave: registrazione in sottofondo, led e tasselli per il docente.
   - Vale solo se all'apertura della pagina c'è una lezione con la chiave e non c'è ?annota. Altrimenti questo file non fa nulla.
   - Le app chiamano le stesse funzioni del pannello ?annota (hashi-annota.js, che resta com'è): qui il registratore ne prende il posto.
   - Non si salva il registro scritto delle azioni, solo quello che serve ai calcoli. Tutto sta dentro i progressi della lezione
     (logicalab.progress.v1:<id>), così «Concludi e cancella», da qualunque suite, lo toglie. Non entra nei dati consegnati.
   - Il tempo della prova non si misura: finché non c'è un tempo standard, «Ricomincia» non ha un verso.
   - Il led (nucleo, LogicaLab.lesson.registrazione) dice solo se si sta registrando. Toccandolo si apre, con la password,
     il dialog [finestra] delle voci di osservanza e persistenza della serie dell'app, calcolate al momento sulla lezione di
     questo computer. L'orientamento si continua a registrare e si vede in ?annota.
   - La password (8 lettere o cifre in 4 coppie diverse) è solo una barriera leggera: il codice è pubblico.
   Con ?annota il pannello ha un led di prova e il pulsante «Tasselli» (senza password), con gli stessi calcoli di qui.
   In ogni prova si salva anche un sì/no: svolta in coppia.
   Va caricato subito dopo hashi-annota.js.
   Funziona anche in Node (per i test):  node shared/js/indizi-lezione.test.js */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else {
    root.LogicaLab = root.LogicaLab || {};
    root.LogicaLab.indiziLezione = factory();
    root.LogicaLab.indiziLezione.avvia(root);
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const CAMPO = 'indizi';                    // il campo nei progressi, accanto a quelli delle app
  const SIGLE = [['ORI', 'Orientamento'], ['OSS', 'Osservanza'], ['PER', 'Persistenza'], ['PIA', 'Pianificazione']];
  const GESTI_PROVA = ['ponte', 'stella', 'pezzo', 'segno', 'annulla', 'aiuto'];

  const chiaveDati = (suite, lezione) => suite + '.progress.v1:' + lezione;

  /* Quattro coppie di tasti uguali, tutte diverse fra loro; maiuscole e minuscole valgono uguale. */
  function passwordGiusta(testo) {
    const m = /^([a-z0-9])\1([a-z0-9])\2([a-z0-9])\3([a-z0-9])\4$/.exec(String(testo).toLowerCase());
    return !!m && new Set(m.slice(1)).size === 4;
  }

  function leggi(memoria, chiave) {
    let tutto = {};
    try { tutto = JSON.parse(memoria.getItem(chiave)) || {}; } catch (e) { /* illeggibile: si riparte */ }
    const d = tutto[CAMPO];
    return { tutto: tutto, prove: d && Array.isArray(d.prove) ? d.prove : [] };
  }

  /* Il registratore. d = { memoria, chiave, sessione, osservanzaHashi, orientamento, valida(), rifacendo(), stato(s), ora(), coppia() }.
     valida() = la lezione di questa pagina è ancora quella in corso; stato() = 'nessuna' | 'attiva' | 'guasta', per il led. */
  function registratore(d) {
    let app = '', cur = null, guasta = false;
    const attivo = () => d.valida() && !d.rifacendo();
    const led = () => d.stato(guasta ? 'guasta' : cur && cur.entrata && !cur.esito ? 'attiva' : 'nessuna');

    /* Rilegge sempre prima di scrivere: due schede non si cancellano a vicenda. cambia(prove) → le prove nuove. */
    function scrivi(cambia) {
      if (!d.valida()) return;
      const x = leggi(d.memoria, d.chiave);
      x.tutto[CAMPO] = { prove: cambia(x.prove) };
      try { d.memoria.setItem(d.chiave, JSON.stringify(x.tutto)); guasta = false; }
      catch (e) { guasta = true; }
    }
    function salva() {
      const p = cur;
      scrivi(prove => {
        const i = prove.findIndex(q => q.id === p.id);
        if (i < 0) prove.push(p); else prove[i] = p;
        return prove;
      });
      led();
    }

    function nota(tipo) {
      if (!cur || !attivo()) return;
      if (!cur.esito) {
        if (GESTI_PROVA.includes(tipo)) cur.fatto = true;
        else if (tipo === 'ricomincia' && cur.fatto) { cur.ricomincia.push(0); cur.fatto = false; }
        if (cur.orientamento) d.orientamento.azione(cur.orientamento, tipo);
      }
      if (d.sessione.gesto(tipo)) cur.entrata = true;
      salva();
    }

    function fine(esito) {
      if (!cur || cur.esito || !attivo()) return;
      cur.entrata = true;
      cur.esito = esito;
      if (d.coppia && d.coppia()) cur.coppia = true;
      salva();
    }

    /* Le prove di quest'app rimaste aperte: quelle con un gesto diventano «abbandonata», le altre si tolgono. */
    function chiudiAperte() {
      scrivi(prove => prove.filter(p => p.app !== app || p.esito || p.entrata).map(p => {
        if (p.app === app && !p.esito) p.esito = 'abbandonata';
        return p;
      }));
    }

    function prova(puzzle, grado) {
      if (!attivo()) return;
      chiudiAperte();
      const t = d.ora();
      cur = { id: t.toString(36) + Math.random().toString(36).slice(2, 7), app: app, grado: grado, codice: puzzle.codice || 'schema',
        inizio: t, esito: null, errori: 0, aiuti: 0, ms: true, tempo: 0, ricomincia: [], fatto: false, entrata: false,
        nuovo: null, standard: null, coppia: !!(d.coppia && d.coppia()) };
      if (app === d.orientamento.APP) cur.orientamento = d.orientamento.nuovo();
      salva();
    }

    /* La partita salvata è tornata sullo schema: si continua la sua prova. Se non c'è, non si registra. */
    function riprendi(puzzle) {
      if (!attivo()) return;
      const codice = puzzle.codice || 'schema';
      cur = leggi(d.memoria, d.chiave).prove.filter(p => p.app === app && !p.esito && p.codice === codice).pop() || null;
      led();
    }

    function conto(tally) {
      if (!cur || cur.esito || !attivo()) return;
      if (tally.errors > cur.errori) cur.fatto = true;
      cur.errori = tally.errors || 0;
      cur.aiuti = tally.hints || 0;
      salva();
    }

    /* Osservanza: che cosa serve (all'inizio dello schema), poi gli eventi o i controlli. */
    const osserva = valore => { if (cur && attivo()) { cur.osservanza = valore; salva(); } };

    return {
      prepara: id => { app = id; led(); },
      prova: prova, riprendi: riprendi, nota: nota, fine: fine, conto: conto,
      serve: risposta => osserva({ serve: risposta, controlli: [] }),
      regole: osservanza => osserva(osservanza),
      stellaSchema: serve => osserva(d.stelle.nuovo(serve)),
      evento: evento => {
        if (!cur || cur.esito || !cur.osservanza || !cur.osservanza.eventi || !attivo()) return;
        cur.osservanza.eventi.push(Object.assign({ t: d.ora(), aiuti: cur.aiuti }, evento, evento.cosa ? { cosa: '' } : {}));
        salva();
      },
      controllo: (puzzle, drawn, esito, nome) => {
        if (!cur || cur.esito || !cur.osservanza || !cur.osservanza.controlli || !attivo()) return;
        d.osservanzaHashi.aggiungi(cur.osservanza, drawn, Object.assign(d.osservanzaHashi.stato(puzzle, drawn, nome),
          { giusto: esito.solved, arancione: esito.wrong.length > 0, aiuti: cur.aiuti }));
        salva();
      },
      ponte: (p, k, drawn, nome) => {
        if (!cur || !attivo()) return;
        nota('ponte');
        if (cur.esito || !cur.orientamento) return;
        const e = p.edges[k];
        d.orientamento.ponte(cur.orientamento, k, drawn[k], p.certain, p.solution, 'tra ' + nome(e.a) + ' e ' + nome(e.b), 0);
        salva();
      },
      aperta: () => (cur && !cur.esito ? cur.id : null)
    };
  }

  /* ---------- Le voci del livello (prototipo; regola in macipensi/livello, calcolo-livello.md) ----------
     Per indicatore e serie, sugli schemi chiusi: uno schema vale a favore, contro, discorde (entrambi) o niente; rifatto, conta
     una volta (si uniscono i tentativi). Nessuno schema con verso = «Non osservato»; meno di SOGLIA = «Primo segnale»;
     da SOGLIA tutti concordi = «Si ripete»; uno discorde, o a favore e contro insieme = «Da guardare insieme».
     Nessun punteggio né media, nessuna somma fra serie. */
  const SOGLIA = 2;
  const INDICATORI = [['OSS', 'Osservanza'], ['PER', 'Persistenza']];

  /* schemi = [{ favore, contro }], uno per schema. → { voce: 'non'|'primo'|'ripete'|'guardare', verso: 'favore'|'contro'|null } */
  function voce(schemi) {
    const con = schemi.filter(s => s.favore || s.contro);
    if (!con.length) return { voce: 'non', verso: null };
    if (con.some(s => s.favore && s.contro) || (con.some(s => s.favore) && con.some(s => s.contro))) return { voce: 'guardare', verso: null };
    return { voce: con.length < SOGLIA ? 'primo' : 'ripete', verso: con[0].favore ? 'favore' : 'contro' };
  }

  /* La serie di un'app. m = { sessione, persistenza, osservanza: [i tre moduli] }. */
  function serieDi(app, m) {
    const stelle = m.osservanza[1].APP, sudoku = m.osservanza[2].APP;
    if (app === stelle) return { nome: 'Star Battle', app: [stelle] };
    if (app === sudoku) return { nome: 'Sudoku', app: [sudoku] };
    return { nome: 'Hashi', app: m.sessione.APP };
  }

  /* Le voci della serie dell'app. aperta = id della prova in corso, che non conta ancora.
     → { serie, coppia, voci: [{ sigla, nome, voce, verso, indizi: [{ app, grado, fatto, verso, daVerificare, alternativa }] }] },
     prima quelle che si ripetono, in fondo le non osservate. */
  function voci(prove, m, app, aperta) {
    const serie = serieDi(app, m);
    const elenco = prove.filter(p => p.entrata).sort((a, b) => a.inizio - b.inizio)
      .map(p => p.esito || p.id === aperta ? p : Object.assign({}, p, { esito: 'interrotta' }));
    const diSerie = elenco.map((p, i) => ({ p: p, i: i })).filter(x => serie.app.includes(x.p.app) && x.p.esito);
    const indiziDi = { OSS: x => m.osservanza.reduce((v, o) => v.concat(o.indizi(elenco, x.i)), []),      // serve l'elenco intero
      PER: x => m.persistenza.indizi(x.p) };
    const lista = INDICATORI.map(([sigla, nome]) => {
      const schemi = new Map(), indizi = [];
      diSerie.forEach(x => {
        const p = x.p, chiave = p.app + '|' + (p.codice === 'schema' ? p.id : p.codice);
        const s = schemi.get(chiave) || { favore: false, contro: false };
        indiziDi[sigla](x).forEach(y => {
          if (y.verso === 'a favore') s.favore = true;
          if (y.verso === 'contro') s.contro = true;
          if (!/non osservat|non registrat/.test(y.fatto)) indizi.push(Object.assign({ app: p.app, grado: p.grado }, y));
        });
        schemi.set(chiave, s);
      });
      return Object.assign({ sigla: sigla, nome: nome, indizi: indizi }, voce([...schemi.values()]));
    });
    const posto = { ripete: 0, guardare: 1, primo: 1, non: 2 };
    return { serie: serie.nome, coppia: diSerie.some(x => x.p.coppia), voci: lista.sort((a, b) => posto[a.voce] - posto[b.voce]) };
  }

  const NOMI_VOCE = { non: 'Non osservato', primo: 'Primo segnale', ripete: 'Si ripete', guardare: 'Da guardare insieme' };
  const NOMI_VERSO = { favore: '▲ a favore', contro: '▼ contro' };
  const testoVoce = v => NOMI_VOCE[v.voce] + (v.verso ? ', ' + NOMI_VERSO[v.verso] : '');

  /* ---------- Nella pagina ---------- */

  /* Il dialog [finestra] del docente. dati() = { prove, aperta, app }, letti al momento; conPassword = prima la chiede. */
  function dialogoDocente(root, dati, conPassword) {
    const L = root.LogicaLab, doc = root.document;
    if (doc.querySelector('dialog.indizi')) return;
    const el = (tag, cls, testo) => {
      const n = doc.createElement(tag);
      if (cls) n.className = cls;
      if (testo !== undefined) n.textContent = testo;
      return n;
    };
    const dialogo = el('dialog', 'indizi');
    dialogo.setAttribute('aria-label', 'Docente');
    const chiudi = el('button', 'btn btn--ghost', 'Chiudi');
    chiudi.type = 'button';
    chiudi.addEventListener('click', () => dialogo.close());
    const nomeApp = id => { const a = (L.apps || []).find(x => x.id === id); return a ? a.title : id; };
    const riga = y => {
      const li = el('li', 'indizi__indizio');
      li.append(el('div', 'indizi__dove', nomeApp(y.app) + ' · ' + y.grado), el('div', '', y.fatto));
      if (y.verso) li.append(el('div', 'indizi__verso', NOMI_VERSO[y.verso === 'contro' ? 'contro' : 'favore'] + (y.daVerificare ? ' · da verificare' : '')));
      if (y.alternativa) li.append(el('div', 'indizi__alternativa', 'Oppure: ' + y.alternativa));
      return li;
    };
    const elencoIndizi = indizi => { const ul = el('ul', 'indizi__indizi'); indizi.forEach(y => ul.append(riga(y))); return ul; };
    const lista = () => {
      const d = dati(), r = voci(d.prove, { sessione: L.hashiSessione, persistenza: L.hashiPersistenza,
        osservanza: [L.hashiOsservanza, L.starBattleOsservanza, L.sudokuOsservanza] }, d.app, d.aperta);
      const corpo = el('div', 'indizi__corpo');
      corpo.append(el('h2', 'indizi__titolo', (r.coppia ? 'Voci della coppia' : 'Voci') + ' · ' + r.serie));
      r.voci.filter(v => v.voce !== 'non').forEach(v => {
        const q = el('section', 'indizi__voce indizi__voce--' + (v.verso || v.voce));
        q.append(el('h3', '', v.nome), el('p', 'indizi__esito', testoVoce(v)), elencoIndizi(v.indizi));
        corpo.append(q);
      });
      const non = r.voci.filter(v => v.voce === 'non');
      if (non.length) corpo.append(el('p', 'indizi__non', 'Non osservati: ' + non.map(v => v.nome.toLowerCase()).join(', ') + '.'));
      non.filter(v => v.indizi.length).forEach(v => {                    // gli indizi senza verso si vedono, ma non fanno la voce
        const q = el('details', 'indizi__senza');
        q.append(el('summary', '', v.nome + ': indizi senza verso'), elencoIndizi(v.indizi));
        corpo.append(q);
      });
      return corpo;
    };
    /* L'elenco può essere lungo: si dà il fuoco senza scorrere, così si legge dalla prima voce. */
    const inCima = n => { n.focus({ preventScroll: true }); dialogo.scrollTop = 0; };
    let campo = null;
    if (!conPassword) dialogo.append(lista(), chiudi);
    else {
      const modulo = el('form', 'indizi__modulo'), ok = el('button', 'btn btn--outline', 'Apri');
      /* Non è un campo «password»: il browser non deve proporre di ricordarla sul computer della scuola. */
      campo = el('input', 'indizi__campo');
      campo.type = 'text'; campo.autocomplete = 'off'; campo.spellcheck = false; campo.maxLength = 8;
      campo.setAttribute('autocapitalize', 'off');
      campo.setAttribute('aria-label', 'Password del docente');
      ok.type = 'submit';
      const errore = el('p', 'indizi__errore');
      errore.setAttribute('role', 'alert');
      modulo.append(el('label', '', 'Password del docente'), campo, errore, ok);
      modulo.addEventListener('submit', e => {
        e.preventDefault();
        if (!passwordGiusta(campo.value)) { errore.textContent = 'Password errata.'; campo.value = ''; campo.focus(); return; }
        modulo.replaceWith(lista());
        inCima(chiudi);
      });
      dialogo.append(modulo, chiudi);
    }
    dialogo.addEventListener('close', () => dialogo.remove());
    doc.body.append(dialogo);
    dialogo.showModal();
    inCima(campo || chiudi);
  }

  function avvia(root) {
    const L = root.LogicaLab, doc = root.document;
    if (!doc || (L.hashiAnnota && L.hashiAnnota.attiva)) return;
    const lezione = L.activity && L.activity.current();
    if (!lezione || !lezione.code) return;

    const chiave = chiaveDati((L.suite && L.suite.chiave) || 'logicalab', lezione.id);
    const valida = () => L.activity.currentId() === lezione.id;
    let stato = 'nessuna';
    /* lesson arriva con default-lesson.js, caricato dopo. */
    const mostra = s => { stato = s; if (L.lesson && L.lesson.registrazione) L.lesson.registrazione(valida() ? s : null); };
    const reg = registratore({
      memoria: root.localStorage, chiave: chiave, sessione: L.hashiSessione, osservanzaHashi: L.hashiOsservanza,
      orientamento: L.hashiOrientamento, stelle: L.starBattleOsservanza,
      valida: valida, rifacendo: () => !!(L.replay && L.replay.active()), stato: mostra, ora: () => Date.now(),
      coppia: () => !!(L.session && L.session.getWho && L.session.getWho().pair)
    });

    /* Al posto del pannello, con gli stessi nomi che le app usano. */
    L.hashiAnnota = Object.assign({}, L.hashiAnnota, {
      attiva: true, prepara: id => { reg.prepara(id); root.setTimeout(() => mostra(stato), 0); },
      prova: reg.prova, riprendi: reg.riprendi, nota: reg.nota, fine: reg.fine, conto: reg.conto,
      serve: reg.serve, regole: reg.regole, controllo: reg.controllo, stella: reg.evento, evento: reg.evento,
      schema: puzzle => reg.stellaSchema(L.starBattleOsservanza.serve(puzzle)),
      ponte: (p, k, from, drawn, nome) => reg.ponte(p, k, drawn, nome),
      segno: () => reg.nota('segno'), aiuto: () => reg.nota('aiuto')
    });

    const apri = () => dialogoDocente(root, () => ({ prove: leggi(root.localStorage, chiave).prove, aperta: reg.aperta(), app: doc.body.dataset.app }), true);
    /* Il led lo disegna il nucleo (default-lesson-ui.js): se ne cambia la classe, va rivisto qui. */
    doc.addEventListener('click', e => { if (e.target.closest && e.target.closest('.lesson-box__led')) apri(); });
  }

  return { CAMPO: CAMPO, chiaveDati: chiaveDati, passwordGiusta: passwordGiusta, leggi: leggi, registratore: registratore,
    SOGLIA: SOGLIA, voce: voce, voci: voci, testoVoce: testoVoce,
    mostraTasselli: (root, prove, aperta) => dialogoDocente(root, () => ({ prove: prove, aperta: aperta, app: root.document.body.dataset.app }), false),
    avvia: avvia };
});
