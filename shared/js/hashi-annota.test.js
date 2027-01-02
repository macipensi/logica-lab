/* Il pannello di annotazione Hashi: node shared/js/hashi-annota.test.js
   - senza ?annota non fa nulla e non tocca i salvataggi;
   - le letture di ponti, segni e aiuti;
   - ogni app Hashi lo carica dopo ladder.js (e quindi prima di actions-zone.js). */
'use strict';
const fs = require('fs');
const path = require('path');
const A = require('./hashi-annota.js');

let errori = 0;
const ok = (c, msg) => { if (!c) { errori++; console.log('✗ ' + msg); } };

ok(A.attiva === false, 'in Node, senza indirizzo, è spento');
A.prova(); A.nota(); A.fine();

const nome = i => 'isola' + i;
const apertura = { islands: [{ num: 4 }, { num: 1 }], edges: [{ a: 0, b: 1 }], certain: [1] };
let x = A.letturaPonte(apertura, 0, 0, [1], nome);
ok(/tracciato un ponte/.test(x.fatto) && /certo/.test(x.forse), 'ponte certo');
x = A.letturaPonte(apertura, 0, 1, [2], nome);
ok(/raddoppiato/.test(x.fatto) && /isola1 ne ha ora 2/.test(x.fatto) && /Supera/.test(x.forse), 'supera il numero');
x = A.letturaPonte(apertura, 0, 2, [0], nome);
ok(/doppio/.test(x.fatto), 'terzo tocco: tolto il doppio');
const completa = { islands: [{ num: 2 }, { num: 2 }], edges: [{ a: 0, b: 1 }], solution: [0], hidden: [1] };
x = A.letturaPonte(completa, 0, 0, [1], nome);
ok(/Non è nella soluzione/.test(x.forse), 'ponte fuori soluzione');

ok(/davvero un errore/.test(A.letturaSegno('x', true, true).forse), 'segno su un errore');
ok(/regole sono rispettate/.test(A.letturaSegno('x', true, false).forse), 'segno su una cosa giusta');
ok(/da dove partire/.test(A.letturaAiuto([{ tipo: 'inizio', t: 0 }])), 'aiuto senza mosse');
ok(/andare avanti/.test(A.letturaAiuto([{ tipo: 'ponte', t: 0 }])), 'aiuto dopo una mossa');

/* Colori: le parti che vanno in ambra e l'etichetta dell'esito */
const segna = t => A.daSegnare(t).map(p => p.testo + (p.croce ? ' ✗' : '')).join('|');
ok(segna('Ha raddoppiato il ponte tra B3 (1) e G3 (?). B3 (1) ne ha ora 3, il numero è 1.') === 'B3 (1) ne ha ora 3, il numero è 1.', 'numero superato');
ok(segna('Ha messo una stella in B2. Viola: riga, contatto.') === 'Viola: riga, contatto. ✗', 'stella che viola');
ok(/^Contrasti: .* ✗$/.test(segna('Ha messo il pezzo A. Contrasti: due 3 nella riga B.')), 'contrasti del Sudoku');
ok(segna('Ha messo il pezzo A. Nessun contrasto.') === '' && segna('Ha tolto la stella in B2. Violava: riga.') === '', 'niente da segnare');
ok(A.etichettaEsito('risolta').tipo === 'risolta' && A.etichettaEsito('soluzione mostrata').tipo === 'soluzione', 'esiti colorati');
ok(A.etichettaEsito('interrotta').tipo === 'neutro' && A.etichettaEsito(null).testo === 'in corso', 'esiti neutri');

/* Il tempo: dagli istanti, senza inattività e senza buchi */
ok(A.tratto(null, 500, 0) === 0, 'fermo');
ok(A.tratto(1000, 1640, 0) === 640, 'meno di un secondo');
ok(A.tratto(119950, 120050, 0) === 50 && A.tratto(130000, 130100, 0) === 0, 'oltre 2 minuti senza gesti');
ok(A.tratto(1000, 60000, 1000) === 1000, 'computer sospeso');
ok(A.intervallo(undefined, 5, 0, false) === null && A.intervallo({ t: 100 }, 700, 0, false) === 600, 'intervallo');
ok(A.intervallo({ t: 100 }, 1600, 1100, false) === 500 && A.intervallo({ t: 2000 }, 2300, 1100, false) === 300, 'primo: da quando è comparso');
ok(A.intervallo({ t: 100 }, 600, 0, true) === null, 'durante la comparsa non c\'è');

['hashi-errori', 'hashi-errori-2-ponti', 'hashi-apertura', 'hashi-completamento'].forEach(app => {
  const html = fs.readFileSync(path.join(__dirname, '..', '..', 'apps', app, 'index.html'), 'utf8');
  const a = html.indexOf('hashi-annota.js');
  ok(a > html.indexOf('/ladder.js') && a < html.indexOf('/v1/js/actions-zone.js'), app + ': ordine degli script');
});

console.log(errori ? errori + ' errori' : 'Tutto bene.');
process.exit(errori ? 1 : 0);
