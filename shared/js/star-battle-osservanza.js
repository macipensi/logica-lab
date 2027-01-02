/* Logica Lab – indizi di osservanza di «Star Battle: le ultime stelle», per il docente (versione sperimentale).
   Osservanza: «con più regole in gioco, ne rispetta una senza perderne un'altra».
   Regole: riga, colonna, regione, contatto. L'app accetta anche le stelle che le violano.
   Riga e colonna bastano quando manca una stella sola: in quegli schemi (Passeggiata) non c'è nulla da osservare.
   Si registra ogni stella messa o tolta e si ricava:
     contro     stella giusta per riga e colonna che viola regione o contatto, e si prosegue (solo a regola «già capita»);
                correzione dopo cui la nuova stella viola un'altra regola
     a favore   correzione dopo cui tutto regge; schema risolto senza violazioni
   Dopo un aiuto niente «a favore»; con i conflitti segnalati subito dall'app, nessun verso.
   Ogni verso è «da verificare» e non si compensano tra loro. Nessun punteggio né media.
   Si vedono solo nel pannello ?annota (hashi-annota.js).
   Funziona anche in Node (per i test):  node shared/js/star-battle-osservanza.test.js */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else { root.LogicaLab = root.LogicaLab || {}; root.LogicaLab.starBattleOsservanza = factory(); }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const APP = 'star-battle-ultime-stelle';
  const REGOLE = ['riga', 'colonna', 'regione', 'contatto'];
  const NOMI = { riga: 'riga', colonna: 'colonna', regione: 'regione', contatto: 'contatto' };

  /* Le regole che due celle, con una stella ciascuna, violano insieme. */
  function coppia(p, a, b) {
    const n = p.n, ra = a / n | 0, ca = a % n, rb = b / n | 0, cb = b % n;
    return [ra === rb, ca === cb, p.regions[a] === p.regions[b], Math.abs(ra - rb) <= 1 && Math.abs(ca - cb) <= 1]
      .reduce((v, si, k) => (si ? v.concat(REGOLE[k]) : v), []);
  }

  /* Le regole violate dalla stella in i, date tutte le stelle sullo schema (quelle già messe comprese). */
  function violazioni(p, stelle, i) {
    const viste = new Set();
    stelle.forEach(s => { if (s !== i) coppia(p, i, s).forEach(r => viste.add(r)); });
    return REGOLE.filter(r => viste.has(r));
  }

  /* Quanti modi ci sono di finire lo schema senza guardare le regole in «senza» (si ferma a 2). */
  function modi(p, senza) {
    const n = p.n, stelle = p.given.slice();
    let trovati = 0;
    (function cerca(da) {
      if (trovati > 1) return;
      if (stelle.length === n) { trovati++; return; }
      for (let i = da; i < n * n; i++) {
        if (stelle.some(s => s === i || coppia(p, i, s).some(r => !senza.includes(r)))) continue;
        stelle.push(i);
        cerca(i + 1);
        stelle.pop();
      }
    })(0);
    return trovati;
  }

  /* Le regole che lo schema richiede: regione e contatto sono indispensabili se, senza, le soluzioni sono più di una.
     almeno = riga e colonna da sole non bastano (spesso regione e contatto valgono l'una al posto dell'altra). */
  function serve(p) {
    return { regione: modi(p, ['regione']) > 1, contatto: modi(p, ['contatto']) > 1, almeno: modi(p, ['regione', 'contatto']) > 1 };
  }

  function testoServe(s) {
    if (!s.almeno) return 'bastano riga e colonna';
    const da = ['regione', 'contatto'].filter(r => s[r]);
    return da.length ? 'indispensabile ' + da.join(' e ') : 'regione o contatto (nessuna delle due da sola)';
  }

  const nuovo = richieste => ({ serve: richieste, eventi: [] });

  /* «Già capita»: prima, nella sessione, ha risolto senza «Mostra la soluzione» uno schema in cui quella regola è
     indispensabile. prove = in ordine. → { aiuti } della prova che lo mostra, o null. */
  function capita(prove, i, regola) {
    let trovata = null;
    for (let k = 0; k < i; k++) {
      const p = prove[k];
      if (p.app !== APP || p.esito !== 'risolta' || !p.osservanza || !p.osservanza.serve[regola]) continue;
      trovata = { aiuti: p.aiuti || 0 };
      if (!trovata.aiuti) break;                                   // basta una risolta senza aiuti
    }
    return trovata;
  }

  const elenco = v => v.map(r => NOMI[r]).join(', ');
  const indizio = (fatto, verso, alternativa) => ({
    fatto: fatto, verso: verso || null, daVerificare: !!verso, alternativa: alternativa || ''
  });

  /* Gli eventi di una prova, in ordine: { tipo, i, cella, viola, pulito, restano, segnala, aiuti }
       tipo  'messa' · 'tolta' · 'rimessa' (da «Annulla») · 'controllo' · 'azzera' («Ricomincia») · 'risolto'
       viola regole violate da quella stella (per «tolta»: quelle che violava finché c'era)
       pulito dopo l'evento non c'è nessuna violazione sullo schema
       restano le celle con una stella che viola ancora qualcosa
       segnala l'app stava evidenziando i conflitti da sola */
  function indizi(prove, n) {
    const p = prove[n];
    if (p.app !== APP) return [];
    const o = p.osservanza;
    if (!o) return [indizio('Osservanza non registrata in questa prova.')];
    if (!o.serve.almeno) return [indizio('Bastano riga e colonna: osservanza non osservata.')];
    if (!o.eventi.length) return [indizio('Nessuna stella messa: osservanza non osservata.')];

    const lista = [];
    const aperte = new Map();          // cella → la violazione ancora sullo schema: { x (indizio), regole }
    let correzione = null;             // { regole, controllo } dopo aver tolto una stella che violava
    let controllato = false, violato = false, segnalato = false;

    /* Con la violazione ancora lì, si è andati avanti. */
    function prosegue(come, segnala) {
      aperte.forEach(a => {
        if (a.vista) return;
        a.vista = true;
        a.x.fatto += ' Non l\'ha tolta e ' + come + '.';
        if (a.x.verso || segnala) return;
        const dure = a.regole.filter(r => r === 'regione' || r === 'contatto');
        if (!dure.length || dure.length !== a.regole.length) return;           // riga o colonna: nessun verso
        const note = dure.map(r => capita(prove, n, r)).filter(Boolean);
        if (!note.length) { a.x.alternativa = 'Regola non ancora «già capita» in questa sessione: nessun verso.'; return; }
        a.x.verso = 'contro';
        a.x.daVerificare = true;
        a.x.alternativa = 'Può aver messo la stella come prova provvisoria.' +
          (note.every(x => x.aiuti) ? ' La prova in cui l\'aveva mostrata era con aiuti.' : '');
      });
    }

    o.eventi.forEach(e => {
      if (e.segnala) segnalato = true;
      if (e.tipo === 'azzera') { aperte.clear(); correzione = null; return; }
      if (e.tipo === 'controllo') { prosegue('ha chiesto il controllo', e.segnala); controllato = true; return; }
      if (e.tipo === 'tolta') {
        aperte.delete(e.i);
        if (e.restano) [...aperte.keys()].forEach(k => { if (!e.restano.includes(k)) aperte.delete(k); });
        if (e.viola.length) correzione = { regole: e.viola, controllo: controllato };
        return;
      }
      if (e.tipo === 'rimessa') { if (e.viola.length) violato = true; return; }
      if (e.tipo === 'risolto') {
        if (violato) return;
        if (e.segnala || segnalato) lista.push(indizio('Risolto senza violazioni, con i conflitti segnalati subito.'));
        else if (e.aiuti) lista.push(indizio('Risolto senza violazioni, dopo un aiuto.'));
        else lista.push(indizio('Risolto senza violazioni né aiuti.', 'a favore', 'Può aver indovinato una scelta.'));
        return;
      }
      /* messa */
      prosegue('ha messo un\'altra stella', e.segnala);
      const dove = 'Stella in ' + e.cella;
      let x = null;
      if (e.viola.length) {
        violato = true;
        x = indizio(dove + ': viola ' + elenco(e.viola) + (e.segnala ? ' (segnalato dall\'app)' : '') + '.');
        x.evidenzia = 'viola ' + elenco(e.viola);                  // ciò che il pannello mette in ambra con ✗
        aperte.set(e.i, { x: x, regole: e.viola });
        lista.push(x);
      }
      if (correzione) {
        const altre = e.viola.filter(r => !correzione.regole.includes(r));
        if (altre.length) {
          x.fatto = 'Correzione: tolta la stella che violava ' + elenco(correzione.regole) + ', la nuova in ' + e.cella +
            ' viola ' + elenco(e.viola) + '.';
          if (!e.segnala) {
            x.verso = 'contro';
            x.daVerificare = true;
            x.alternativa = 'Può stare ancora spostando le stelle.';
          }
        } else if (!e.viola.length && e.pulito) {
          const fatto = 'Correzione: tolta la stella che violava ' + elenco(correzione.regole) + ', con quella in ' + e.cella +
            ' tutte le regole reggono';
          if (e.segnala) lista.push(indizio(fatto + ' (conflitti segnalati dall\'app).'));
          else if (e.aiuti) lista.push(indizio(fatto + ' (dopo un aiuto).'));
          else lista.push(indizio(fatto + '.', 'a favore', correzione.controllo
            ? 'Può aver seguito le celle evidenziate dal controllo.' : 'Può aver spostato la stella per tentativi.'));
        }
        correzione = null;
      }
    });
    if (!lista.length) lista.push(indizio(violato ? 'Violazione rimessa con «Annulla».' : 'Nessuna violazione finora.'));
    return lista;
  }

  /* Conteggi di un gruppo di prove (serve l'elenco intero per «già capita»). Solo le prove chiuse. */
  function conta(prove) {
    const c = { occasioni: 0, nonOsservate: 0, favore: 0, contro: 0, senzaVerso: 0 };
    prove.forEach((p, i) => {
      if (p.app !== APP || !p.esito || !p.osservanza) return;
      if (!p.osservanza.serve.almeno || !p.osservanza.eventi.length) { c.nonOsservate++; return; }
      c.occasioni++;
      indizi(prove, i).forEach(x => { c[x.verso === 'a favore' ? 'favore' : x.verso === 'contro' ? 'contro' : 'senzaVerso']++; });
    });
    return c;
  }

  function testo(c) {
    const non = c.nonOsservate ? ' Prove senza occasione: ' + c.nonOsservate + '.' : '';
    if (!c.occasioni) return 'Nessuna occasione: non osservata.' + non;
    return (c.occasioni === 1 ? '1 occasione' : c.occasioni + ' occasioni') + '. Indizi a favore: ' + c.favore +
      ' · contro: ' + c.contro + ' · senza verso: ' + c.senzaVerso + '.' + non;
  }

  return { APP: APP, violazioni: violazioni, serve: serve, testoServe: testoServe, nuovo: nuovo, capita: capita,
    indizi: indizi, conta: conta, testo: testo };
});
