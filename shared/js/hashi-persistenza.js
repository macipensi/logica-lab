/* Logica Lab – indizi di persistenza delle app Hashi, per il docente (versione sperimentale).
   Persistenza: «dopo un errore o un blocco, il ragazzo continua e cambia qualcosa».
   Dai conteggi di una prova ricava un elenco di indizi: fatto, verso, «da verificare» e lettura alternativa.
   Nessun punteggio, media o livello. Si vedono solo nel pannello ?annota (hashi-annota.js), che li mostra sotto il registro.
   I conteggi non vedono il «blocco»: solo le verifiche sbagliate (anche solo incomplete) e «Ricomincia».
   Funziona anche in Node (per i test):  node shared/js/hashi-persistenza.test.js */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else { root.LogicaLab = root.LogicaLab || {}; root.LogicaLab.hashiPersistenza = factory(); }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* TEMPO STANDARD, in secondi: da riempire. Per ogni app la chiave è il grado (base, intermedio…) oppure il codice di
     uno schema, che vale più del grado. Finché è vuoto, «Ricomincia» non ha un verso.
     Esempio: 'hashi-apertura': { base: 90, 'g3-4321': 120 } */
  const STANDARD = {
    'hashi-errori': {},
    'hashi-errori-2-ponti': {},
    'hashi-apertura': {},
    'hashi-completamento': {}
  };

  function standardDi(app, grado, codice, tabella) {
    const t = (tabella || STANDARD)[app] || {};
    const v = t[codice] !== undefined ? t[codice] : t[grado];
    return v > 0 ? v : null;
  }

  const minuti = s => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');

  /* I tempi si conservano in millisecondi e si arrotondano al decimo solo qui: «0,6 s», da un minuto «2:05,3».
     Le prove salvate prima (senza prova.ms e riga.dopoMs) sono in secondi interi e restano così. */
  const decimi = ms => Math.round(ms / 100);
  function alDecimo(ms) {
    const d = decimi(ms), s = Math.floor(d / 10);
    return s < 60 ? s + ',' + d % 10 + ' s' : minuti(s) + ',' + d % 10;
  }
  const durataDi = p => p.tempo === undefined ? '' : p.ms ? alDecimo(p.tempo) : p.tempo < 60 ? p.tempo + ' s' : minuti(p.tempo);
  /* L'intervallo dall'azione precedente, o '' se non c'è. */
  function dopoDi(riga) {
    if (typeof riga.dopoMs === 'number') return 'dopo ' + alDecimo(riga.dopoMs);
    return typeof riga.dopo === 'number' ? 'dopo ' + riga.dopo + ' s' : '';
  }
  const errori = n => n === 1 ? '1 errore' : n + ' errori';
  const indizio = (fatto, verso, alternativa) => ({
    fatto: fatto, verso: verso || null, daVerificare: verso === 'a favore' || verso === 'contro', alternativa: alternativa || ''
  });

  /* prova = { errori, aiuti, esito: null (in corso) | 'risolta' | 'soluzione mostrata' | 'abbandonata' | 'interrotta',
               ricomincia: [tempo della prova a ogni «Ricomincia»], ms: true se quei tempi sono in millisecondi (se manca, secondi),
               standard: secondi o null } */
  function indizi(prova) {
    const n = prova.errori || 0, volte = prova.ricomincia || [], std = prova.standard || null;
    const lista = [];
    if (!n && !volte.length) {
      lista.push(indizio('Nessun errore e nessun «Ricomincia»: persistenza non osservata.', null,
        'Non vuol dire che manchi: non c\'è stata l\'occasione, o il blocco non si vede nei conteggi.'));
    }
    if (n) {
      if (prova.esito === 'risolta') {
        lista.push(indizio('Dopo ' + errori(n) + ' ha risolto senza soluzione.', 'a favore',
          'Potrebbe aver provato a caso, o il controllo era solo incompleto.'));
      } else if (prova.esito === 'abbandonata') {
        lista.push(indizio('Dopo ' + errori(n) + ' ha lasciato la prova.', 'contro',
          'Può essere finito il tempo, o qualcuno ha chiesto di cambiare.'));
      } else if (prova.esito === 'interrotta') {
        lista.push(indizio(errori(n) + ', prova interrotta.', null, ''));
      } else if (prova.esito === 'soluzione mostrata') {
        lista.push(indizio('Dopo ' + errori(n) + ' ha chiesto la soluzione.', null,
          'Può essere una rinuncia o il desiderio di capire.'));
      } else {
        lista.push(indizio(errori(n) + ', prova ancora in corso.', null, ''));
      }
    }
    const scrivi = prova.ms ? alDecimo : minuti;
    const quando = v => (v.length === 1 ? '' : v.length + ' volte ') + 'dopo ' + v.map(scrivi).join(prova.ms ? '; ' : ', ');
    const nelTempo = t => prova.ms ? decimi(t) <= std * 10 : t <= std;            // si confronta il valore mostrato
    if (volte.length && !std) {
      lista.push(indizio('Ha premuto «Ricomincia» ' + quando(volte) + '. Tempo standard non fissato.', null, ''));
    } else if (volte.length) {
      const entro = volte.filter(nelTempo), oltre = volte.filter(t => !nelTempo(t));
      if (entro.length) {
        lista.push(indizio('Ha premuto «Ricomincia» ' + quando(entro) + ', entro il tempo standard di ' + minuti(std) + '.', 'contro',
          'Può essersi accorto presto di una strada sbagliata, o aver toccato il pulsante per caso.'));
      }
      if (oltre.length) {
        lista.push(indizio('Ha premuto «Ricomincia» ' + quando(oltre) + ', oltre il tempo standard di ' + minuti(std) + '.', 'a favore',
          'Può aver lasciato lo schema fermo mentre faceva altro.'));
      }
    }
    if (prova.aiuti) lista.push(indizio('Aiuti chiesti: ' + prova.aiuti + '.', null, ''));
    return lista;
  }

  return { STANDARD: STANDARD, standardDi: standardDi, indizi: indizi, minuti: minuti,
    alDecimo: alDecimo, durataDi: durataDi, dopoDi: dopoDi };
});
