/* Indizi di persistenza Hashi: node shared/js/hashi-persistenza.test.js */
'use strict';
const fs = require('fs');
const path = require('path');
const P = require('./hashi-persistenza.js');

let errori = 0;
const ok = (c, msg) => { if (!c) { errori++; console.log('✗ ' + msg); } };
const versi = x => x.map(i => i.verso);
const prova = o => P.indizi(Object.assign({ errori: 0, aiuti: 0, esito: null, ricomincia: [], standard: null }, o));

/* Nessun errore */
let x = prova({ esito: 'risolta' });
ok(x.length === 1 && /non osservata/.test(x[0].fatto) && !x[0].verso && !x[0].daVerificare, 'nessun errore: non osservata');

/* Errori poi risolta, abbandonata, soluzione, in corso */
x = prova({ errori: 2, esito: 'risolta' });
ok(x.length === 1 && x[0].verso === 'a favore' && x[0].daVerificare && x[0].alternativa, 'errori poi risolta');
x = prova({ errori: 1, esito: 'abbandonata' });
ok(x.length === 1 && x[0].verso === 'contro' && x[0].daVerificare && x[0].alternativa, 'errore poi abbandonata');
x = prova({ errori: 1, esito: 'soluzione mostrata' });
ok(x.length === 1 && !x[0].verso && !x[0].daVerificare, 'errore poi soluzione: nessun verso');
x = prova({ errori: 1 });
ok(x.length === 1 && !x[0].verso && /in corso/.test(x[0].fatto), 'in corso: nessun verso');

/* «Ricomincia» senza tempo standard: nessun verso, numero e tempo */
x = prova({ ricomincia: [40, 130] });
ok(x.length === 1 && !x[0].verso && /2 volte dopo 0:40, 2:10/.test(x[0].fatto), 'senza standard');

/* «Ricomincia» con lo standard: entro (anche uguale) contro, oltre a favore; più volte non pesano di più */
ok(versi(prova({ ricomincia: [60], standard: 60 })).join() === 'contro', 'uguale allo standard è entro');
ok(versi(prova({ ricomincia: [61], standard: 60 })).join() === 'a favore', 'oltre lo standard');
x = prova({ ricomincia: [10, 20, 90, 100], standard: 60 });
ok(versi(x).join() === 'contro,a favore' && x.every(i => i.daVerificare), 'discordi: tutti, uno per verso');

/* Discordi tra errore e «Ricomincia», aiuti solo come numero */
x = prova({ errori: 1, esito: 'risolta', ricomincia: [5], standard: 60, aiuti: 3 });
ok(versi(x).join() === 'a favore,contro,' && /Aiuti chiesti: 3/.test(x[2].fatto), 'errore, «Ricomincia» e aiuti');

/* Tempo standard: vuoto; il codice dello schema vale più del grado */
Object.keys(P.STANDARD).forEach(a => ok(Object.keys(P.STANDARD[a]).length === 0, a + ': standard vuoto'));
const t = { a: { base: 90, 'g3-4321': 120 } };
ok(P.standardDi('a', 'base', 'x', t) === 90 && P.standardDi('a', 'base', 'g3-4321', t) === 120, 'grado o schema');
ok(P.standardDi('a', 'altro', 'x', t) === null && P.standardDi('b', 'base', 'x', t) === null, 'non fissato');

Object.keys(P.STANDARD).forEach(app => {
  const html = fs.readFileSync(path.join(__dirname, '..', '..', 'apps', app, 'index.html'), 'utf8');
  const a = html.indexOf('hashi-persistenza.js');
  ok(a > 0 && a < html.indexOf('hashi-annota.js'), app + ': caricato prima del pannello');
});

console.log(errori ? errori + ' errori' : 'Tutto bene.');
process.exit(errori ? 1 : 0);
