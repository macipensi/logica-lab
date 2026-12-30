/* Logica Lab – il codice degli schemi, con il grado: g3-4321 (in tutte le app).
   Con ?schema=g3-4321 nell'indirizzo tutti hanno lo stesso schema, qualunque siano impostazioni e passo (ladder.js).
     g1 Passeggiata, g2 Sfida, g3 Impresa, g4 Leggenda; dopo il trattino il numero, che è il seme dello schema.
   Il numero dice anche la misura, cioè il passo dentro il grado: fino a 99999 la prima, da 100000 la seconda, da 200000 la terza, da 300000 la quarta.
   Lo stesso codice dà schemi diversi in app diverse.
   I vecchi link di Star Battle hanno solo il numero (?schema=1234): valgono sempre la prima misura e il grado scelto in quel momento.
   Un codice già dato deve continuare a dare lo stesso schema: non cambiare i generatori senza un nuovo formato.
   Funziona anche in Node (require), per i test:  node codice-schema.test.js */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else { root.LogicaLab = root.LogicaLab || {}; root.LogicaLab.codiceSchema = factory(); }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const PER_MISURA = 100000;
  const LEGGENDA = 'maestro';

  /* Numeri casuali con seme: lo stesso seme dà la stessa sequenza in tutti i browser. */
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* livelli = i gradi dell'app, dal più semplice, ognuno con i suoi passi: `sizes` (una misura per passo) o `steps` (quanti sono). */
  const quantiPassi = l => l.sizes ? l.sizes.length : l.steps;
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
    if (!l || numero < 1 || passo >= quantiPassi(l)) return { errato: true };
    return { livello: l.id, numero: numero, passo: passo, codice: scrivi(livelli, l.id, numero) };
  }

  /* Un numero a caso per uno schema di quel passo. */
  function numeroCasuale(passo) { return passo * PER_MISURA + 1 + Math.floor(Math.random() * (PER_MISURA - 1)); }

  /* Il seme per il generatore, da app e codice intero: con il solo numero, g2-4321 e g3-4321 (o due app Sudoku) avrebbero la stessa
     soluzione. Fa parte del codice: non va cambiato. (Star Battle ha una regola sua, in puzzles.js.) */
  function seme(appId, codice) {
    const t = appId + ' ' + codice;
    let h = 2166136261;
    for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619);
    return h >>> 0;
  }

  /* «Trova gli errori»: con questo codice lo schema nasce già corretto? Lo decide il codice, circa 1 volta su 4, e non l'impostazione:
     così tutti hanno lo stesso schema. Fa parte del codice: non va cambiato. (Star Battle ha una regola sua, in puzzles.js.) */
  const P_CORRETTO = 0.25;
  function nasceCorretto(appId, codice) { return mulberry32(seme(appId, codice))() < P_CORRETTO; }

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

  /* Il codice in un'app: link nell'indirizzo, numero del prossimo schema, avvisi. cfg:
       appId, livelli, levelEl          (il selettore del grado)
       puzzle()                         lo schema sullo schermo
       genera(livello, passo, seme, corretto, numero)   crea lo schema (può lanciare un errore: si prova un altro numero)
       restore(), nuovo(link)           riprende la partita salvata; comincia uno schema (quello del link, se c'è)
       avvisa(testo), occupato()        mostra un messaggio; sta comparendo lo schema (LogicaLab.comparsa)?
       quantiCorretti()                 facoltativo, «trova gli errori»: con quale frequenza proporre schemi già corretti
       corretto(livello, passo, numero) facoltativo: la regola dell'app al posto di nasceCorretto
       vecchiLink                       true se l'app ha avuto link con il solo numero */
  function crea(cfg) {
    let inAttesa = null;        // link di una Leggenda aperto prima che il patto fosse completo
    let avviso = null;          // messaggio sul link, da mostrare dopo la comparsa dello schema
    const corretto = cfg.corretto || ((l, passo, numero) => nasceCorretto(cfg.appId, scrivi(cfg.livelli, l.id, numero)));

    /* Da chiamare quando finisce la comparsa dello schema. */
    function mostraAvviso() {
      if (!avviso || cfg.occupato()) return;
      cfg.avvisa(avviso);
      avviso = null;
    }

    /* Un numero a caso; l'impostazione decide solo se cercarne uno che dà uno schema già corretto. */
    function scegliNumero(l, passo) {
      const voluto = cfg.quantiCorretti ? Math.random() < cfg.quantiCorretti() : null;
      let n;
      do { n = numeroCasuale(passo); } while (voluto !== null && corretto(l, passo, n) !== voluto);
      return n;
    }

    /* Il prossimo schema: quello del link oppure uno a caso del passo giusto. null se non si riesce a crearlo. */
    function prossimo(link) {
      if (link && link.livello) cfg.levelEl.value = link.livello;
      const l = cfg.livelli.find(x => x.id === cfg.levelEl.value) || cfg.livelli[0];
      if (!link && inAttesa && l.id === LEGGENDA && pattoAperto(cfg.appId)) { link = inAttesa; inAttesa = null; }
      else if (!link && !inAttesa) togliDaIndirizzo();
      for (let k = 0; k < 5; k++) {
        const passo = link ? link.passo : LogicaLab.ladder.passo(cfg.appId, l.id, quantiPassi(l));
        const numero = link ? link.numero : scegliNumero(l, passo);
        try {
          const p = cfg.genera(l, passo, seme(cfg.appId, scrivi(cfg.livelli, l.id, numero)), corretto(l, passo, numero), numero);
          p.codice = link && !link.livello && numero >= PER_MISURA ? String(numero) : scrivi(cfg.livelli, l.id, numero);
          return p;
        } catch (e) {
          if (link) { link = null; avviso = AVVISI.errato(); }      // quel codice non dà nessuno schema: se ne prende un altro
        }
      }
      return null;
    }

    /* All'apertura della pagina: la partita salvata, oppure lo schema del link. */
    function avvia() {
      let link = daIndirizzo(cfg.livelli);
      if (link && !link.errato && !link.livello && !cfg.vecchiLink) link = { errato: true };
      const ripresa = cfg.restore();
      const giaAperto = l => ripresa && (l.livello ? cfg.puzzle().codice === l.codice : cfg.puzzle().seed === l.numero);
      if (!link || link.errato || giaAperto(link)) {
        if (link && link.errato) avviso = AVVISI.errato();
        if (!ripresa) cfg.nuovo();
      } else if (link.livello === LEGGENDA && !pattoAperto(cfg.appId)) {
        inAttesa = link;                     // la Leggenda resta chiusa: si dice che cosa manca
        avviso = AVVISI.patto(link.codice);
        if (!ripresa) cfg.nuovo();
        mostraPatto();
      } else {
        cfg.nuovo(link);
      }
      mostraAvviso();
    }

    return { prossimo, avvia, mostraAvviso };
  }

  return { crea, seme, nasceCorretto, mulberry32, scrivi, leggi, numeroCasuale, daIndirizzo, togliDaIndirizzo, mostra, pattoAperto, mostraPatto, AVVISI, PER_MISURA };
});
