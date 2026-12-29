/* Logica Lab – il codice degli schemi, con il grado: g3-4321 (oggi nelle due app Star Battle).
   Con ?schema=g3-4321 nell'indirizzo tutti hanno lo stesso schema, qualunque siano impostazioni e passo (ladder.js).
     g1 Passeggiata, g2 Sfida, g3 Impresa, g4 Leggenda; dopo il trattino il numero, che è il seme dello schema.
   Il numero dice anche la misura, cioè il passo dentro il grado: fino a 99999 la prima, da 100000 la seconda, da 200000 la terza.
   I vecchi link hanno solo il numero (?schema=1234): valgono sempre la prima misura e il grado scelto in quel momento.
   Un codice già dato deve continuare a dare lo stesso schema: non cambiare i generatori senza un nuovo formato.
   Funziona anche in Node (require), per i test:  node codice-schema.test.js */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else { root.LogicaLab = root.LogicaLab || {}; root.LogicaLab.codiceSchema = factory(); }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const PER_MISURA = 100000;

  /* Numeri casuali con seme: lo stesso seme dà la stessa sequenza in tutti i browser. */
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* livelli = i gradi dell'app, dal più semplice, ognuno con `sizes` (una misura per passo). */
  function scrivi(livelli, livelloId, numero) {
    return 'g' + (livelli.findIndex(l => l.id === livelloId) + 1) + '-' + numero;
  }

  /* null = nessun codice; { errato: true } = non si legge; altrimenti { livello (null nei vecchi link), numero, passo, codice }. */
  function leggi(testo, livelli) {
    const t = String(testo == null ? '' : testo).trim();
    if (!t) return null;
    if (/^\d{1,9}$/.test(t) && Number(t) > 0) return { livello: null, numero: Number(t), passo: 0, codice: null };
    const m = /^g(\d)-(\d{1,6})$/i.exec(t);
    const l = m && livelli[Number(m[1]) - 1], numero = m ? Number(m[2]) : 0;
    const passo = Math.floor(numero / PER_MISURA);
    if (!l || numero < 1 || passo >= l.sizes.length) return { errato: true };
    return { livello: l.id, numero: numero, passo: passo, codice: scrivi(livelli, l.id, numero) };
  }

  /* Un numero a caso per uno schema di quel passo. */
  function numeroCasuale(passo) { return passo * PER_MISURA + 1 + Math.floor(Math.random() * (PER_MISURA - 1)); }

  /* ---------- Nella pagina ---------- */

  function daIndirizzo(livelli) { return leggi(new URLSearchParams(location.search).get('schema'), livelli); }

  /* Quando si passa a un altro schema il codice esce dall'indirizzo: ricaricando si ritrova la partita in corso. */
  function togliDaIndirizzo() {
    const u = new URL(location.href);
    if (!u.searchParams.has('schema')) return;
    u.searchParams.delete('schema');
    try { window.history.replaceState(null, '', u.href); } catch (e) { /* ignora */ }
  }

  /* La riga sotto lo schema (#codice). Le partite salvate prima dei codici non ne hanno uno. */
  function mostra(puzzle) {
    const el = document.getElementById('codice');
    if (!el) return;
    el.hidden = !(puzzle && puzzle.codice);
    el.textContent = el.hidden ? '' : 'Schema ' + puzzle.codice;
  }

  /* Leggenda senza patto: apre la scheda del grado che dice che cosa manca (grade-info.js, nel nucleo). */
  function pattoAperto(appId) { return !LogicaLab.session.maestroMancano(appId).length; }
  function mostraPatto() { if (LogicaLab.gradeInfo) LogicaLab.gradeInfo.mostraChiuso(); }

  const AVVISI = {
    errato: () => 'Il codice dello schema nell\'indirizzo non è giusto: controlla di averlo copiato tutto. Intanto puoi allenarti con questo schema.',
    patto: codice => 'Lo schema ' + codice + ' è una Leggenda, che si apre con un patto: sotto lo schema trovi che cosa manca. ' +
      'Quando il patto è completo, scegli Leggenda e parte lo schema ' + codice + '.'
  };

  return { mulberry32, scrivi, leggi, numeroCasuale, daIndirizzo, togliDaIndirizzo, mostra, pattoAperto, mostraPatto, AVVISI, PER_MISURA };
});
