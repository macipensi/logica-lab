/* Logica Lab – indizi di osservanza di «Hashi: ponti e numeri», per il docente (versione sperimentale).
   Osservanza: «con più regole in gioco, ne rispetta una senza perderne un'altra».
   Regole: NUMERO (una «?» vuole solo almeno un ponte: il suo valore non si conosce), COLLEGAMENTO (un solo gruppo),
   MASSIMO 2 ponti. Gli incroci no: l'app li respinge. A ogni «Controlla lo schema» si guarda lo schema intero.
   Ogni verso è «da verificare» e non si compensano tra loro. Nessun punteggio né media.
   Si vedono solo nel pannello ?annota (hashi-annota.js).
   Funziona anche in Node (per i test):  node shared/js/hashi-osservanza.test.js */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else { root.LogicaLab = root.LogicaLab || {}; root.LogicaLab.hashiOsservanza = factory(); }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const APP = 'hashi-completamento';

  /* Le regole sullo schema intero. drawn = ponti per collegamento, compresi quelli già disegnati; nome(i) = nome dell'isola. */
  function stato(p, drawn, nome) {
    const hidden = p.hidden || [];
    const grado = p.islands.map(() => 0), capo = p.islands.map((_, i) => i);
    const radice = i => capo[i] === i ? i : (capo[i] = radice(capo[i]));
    p.edges.forEach((e, k) => {
      const m = drawn[k] || 0;
      grado[e.a] += m; grado[e.b] += m;
      if (m) capo[radice(e.a)] = radice(e.b);
    });
    const errate = [];
    p.islands.forEach((s, i) => {
      if (hidden.includes(i)) { if (!grado[i]) errate.push(nome(i) + ': nessun ponte'); }
      else if (grado[i] !== s.num) errate.push(nome(i) + ': ' + grado[i] + ' su ' + s.num);
    });
    const gruppi = new Set(p.islands.map((_, i) => radice(i))).size;
    return { numero: !errate.length, collegamento: gruppi === 1, massimo: drawn.every(m => (m || 0) <= 2),
             errate: errate, gruppi: gruppi };
  }

  /* Aggiunge un controllo alla prova. Lo stesso schema controllato due volte di fila conta una volta.
     arancione = il controllo ha segnato sullo schema dei ponti da rivedere. → true se è stato aggiunto. */
  function aggiungi(oss, drawn, x) {
    const firma = drawn.join(''), ultimo = oss.controlli[oss.controlli.length - 1];
    if (ultimo && ultimo.firma === firma) return false;
    oss.controlli.push(Object.assign({ firma: firma }, x));
    return true;
  }

  /* «Già capito»: prima, nella sessione, ha risolto senza «Mostra la soluzione» una prova che richiede il collegamento.
     prove = in ordine. → { aiuti } della prova che lo mostra, o null. */
  function capito(prove, i) {
    let trovata = null;
    for (let k = 0; k < i; k++) {
      const p = prove[k];
      if (p.app !== APP || p.esito !== 'risolta' || !p.osservanza || p.osservanza.serve !== 'si') continue;
      trovata = { aiuti: p.aiuti || 0 };
      if (!trovata.aiuti) break;                                   // basta una risolta senza aiuti
    }
    return trovata;
  }

  /* Le tre regole di un controllo: il pannello le mette una per riga, il testo le mette in fila. */
  const elencoRegole = s => [
    { ok: s.numero, nome: 'numero ' + (s.numero ? 'rispettato' : 'violato'), dettaglio: s.numero ? '' : ' (' + s.errate.join('; ') + ')' },
    { ok: s.collegamento, nome: 'collegamento ' + (s.collegamento ? 'rispettato' : 'violato'), dettaglio: s.collegamento ? '' : ' (' + s.gruppi + ' gruppi)' },
    { ok: s.massimo, nome: 'massimo ' + (s.massimo ? 'rispettato' : 'violato'), dettaglio: '' }
  ];
  const regole = s => elencoRegole(s).map(r => r.nome + r.dettaglio).join(', ');
  const indizio = (fatto, verso, alternativa) => ({
    fatto: fatto, verso: verso || null, daVerificare: !!verso, alternativa: alternativa || ''
  });

  /* Gli indizi della prova i, tutti in elenco. [] per le altre app. */
  function indizi(prove, i) {
    const p = prove[i];
    if (p.app !== APP) return [];
    const o = p.osservanza;
    if (!o) return [indizio('Osservanza non registrata in questa prova.')];
    if (o.serve === 'no') return [indizio('Il collegamento non serve in questo schema: osservanza non osservata.')];
    if (!o.controlli.length) return [indizio('Nessun controllo: osservanza non osservata.')];
    const noto = o.serve === 'si', gia = capito(prove, i);
    let sospeso = false, arancione = false;                          // sospeso = c'è stato «numeri giusti, gruppi separati»
    return o.controlli.map((c, n) => {
      const testa = 'Controllo ' + (n + 1) + (c.aiuti ? ' (dopo un aiuto)' : '') + ':';
      const fatto = testa + ' ' + regole(c) + (c.giusto ? '. Schema risolto.' : '.');
      let x = indizio(fatto);
      if (!noto) x = indizio(fatto + ' Non si sa se il collegamento serve.');
      else if (c.numero && c.massimo && !c.collegamento) {
        x = gia ? indizio(fatto, 'contro', 'Può aver controllato prima di finire. Il «già capito» vale per tutta la sessione del pannello' +
          (gia.aiuti ? ', e in quella prova aveva chiesto aiuti.' : '.')) : indizio(fatto);
        sospeso = true;
      } else if (sospeso && c.collegamento && !(c.numero && c.massimo)) {
        x = indizio(fatto, 'contro', 'Può stare ancora spostando un ponte.');
      } else if (c.giusto && !c.aiuti && (sospeso || n === 0)) {
        const come = arancione ? 'Può aver seguito i ponti segnati in arancione dal controllo.'
          : sospeso ? 'Può aver spostato ponti per tentativi.' : 'Può aver indovinato una scelta.';
        x = indizio(fatto, 'a favore', come);
        sospeso = false;
      }
      if (c.arancione) arancione = true;
      x.controllo = { testa: testa, regole: elencoRegole(c), coda: x.fatto.slice((testa + ' ' + regole(c)).length) };
      return x;
    });
  }

  /* Conteggi di un gruppo di prove (indici in «prove», che serve intero per il «già capito»). Solo le prove chiuse. */
  function conta(prove) {
    const c = { occasioni: 0, nonOsservate: 0, favore: 0, contro: 0, senzaVerso: 0 };
    prove.forEach((p, i) => {
      if (p.app !== APP || !p.esito || !p.osservanza) return;
      const o = p.osservanza;
      if (o.serve === 'no' || !o.controlli.length) { c.nonOsservate++; return; }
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

  return { APP: APP, stato: stato, aggiungi: aggiungi, capito: capito, indizi: indizi, conta: conta, testo: testo };
});
