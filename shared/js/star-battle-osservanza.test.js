/* Indizi di osservanza di «le ultime stelle»: node shared/js/star-battle-osservanza.test.js */
'use strict';
const fs = require('fs');
const path = require('path');
const O = require('./star-battle-osservanza.js');
const E = require('../../apps/star-battle-ultime-stelle/puzzles.js');

let errori = 0;
const ok = (c, msg) => { if (!c) { errori++; console.log('✗ ' + msg); } };

/* Violazioni: due stelle in una griglia 5×5 a colonne-regione diverse */
const p = { n: 5, regions: [0,0,1,1,1, 0,0,1,2,2, 3,0,2,2,2, 3,3,3,4,4, 3,4,4,4,4] };
ok(O.violazioni(p, [0, 6], 6).join() === 'regione,contatto', 'regione e contatto');
ok(O.violazioni(p, [0, 2], 2).join() === 'riga', 'solo riga');
ok(O.violazioni(p, [0, 12], 12).join() === '', 'nessuna');

/* Regole richieste: con una stella sola non serve mai altro che riga e colonna; con più stelle sì */
for (let seme = 1; seme <= 20; seme++) {
  ok(!O.serve(E.generate(5, 1, seme)).almeno, 'k=1 seme ' + seme);
  for (const k of [2, 3, 4]) ok(O.serve(E.generate(7, k, seme)).almeno, 'k=' + k + ' seme ' + seme);
}
ok(/nessuna delle due/.test(O.testoServe({ almeno: true, regione: false, contatto: false })), 'testo: una vale l\'altra');
ok(/regione e contatto/.test(O.testoServe({ almeno: true, regione: true, contatto: true })), 'testo: entrambe');

const SERVE = { almeno: true, regione: true, contatto: false };
const ev = (tipo, i, viola, x) => Object.assign({ tipo: tipo, i: i, cella: 'c' + i, viola: viola || [], pulito: !(viola || []).length, segnala: false, aiuti: 0 }, x);
const prova = (eventi, x) => Object.assign({ app: O.APP, esito: 'risolta', aiuti: 0, osservanza: { serve: SERVE, eventi: eventi } }, x);
const versi = (prove, i) => O.indizi(prove, i === undefined ? prove.length - 1 : i).map(x => x.verso).filter(Boolean).join();
const capita = prova([ev('messa', 1), ev('risolto')]);

ok(versi([capita]) === 'a favore', 'risolto senza violazioni né aiuti');
ok(versi([prova([ev('messa', 1), ev('risolto', undefined, [], { aiuti: 1 })])]) === '', 'dopo un aiuto');
ok(versi([prova([ev('messa', 1), ev('risolto', undefined, [], { segnala: true })])]) === '', 'conflitti segnalati');

const avanti = [ev('messa', 1, ['regione']), ev('messa', 2)];
ok(versi([prova(avanti)]) === '', 'regola non ancora capita');
ok(versi([capita, prova(avanti)]) === 'contro', 'si prosegue');
ok(versi([capita, prova([ev('messa', 1, ['regione']), ev('controllo')])]) === 'contro', 'controllo con violazione');
ok(versi([capita, prova([ev('messa', 1, ['regione']), ev('tolta', 1, ['regione'])])]) === '', 'messa e tolta');
ok(versi([capita, prova([ev('messa', 1, ['riga']), ev('messa', 2)])]) === '', 'solo riga: nessun verso');
ok(versi([capita, prova([ev('messa', 1, ['contatto']), ev('messa', 2)])]) === '', 'contatto non capita');
ok(versi([capita, prova([ev('messa', 1, ['regione']), ev('azzera'), ev('messa', 2)])]) === '', 'Ricomincia');
ok(versi([prova([ev('messa', 1)], { esito: 'soluzione mostrata' }), prova(avanti)]) === '', 'soluzione mostrata non fa «capita»');

const corretta = [ev('messa', 1, ['regione']), ev('tolta', 1, ['regione']), ev('messa', 2)];
ok(versi([prova(corretta.concat(ev('risolto')))]) === 'a favore', 'correzione riuscita, senza doppione al risolto');
ok(versi([prova([ev('messa', 1, ['regione']), ev('tolta', 1, ['regione']), ev('messa', 2, ['contatto'])])]) === 'contro', 'nuova violazione');
ok(versi([prova([ev('messa', 1, ['regione']), ev('tolta', 1, ['regione']), ev('messa', 2, ['regione'])])]) === '', 'stessa regola');
ok(versi([prova([ev('messa', 1), ev('tolta', 1), ev('messa', 2)])]) === '', 'togliere una stella in regola non è correzione');
ok(versi([prova([ev('messa', 1, ['regione']), ev('tolta', 1, ['regione']), ev('messa', 2, [], { aiuti: 1 })])]) === '', 'correzione dopo un aiuto');

ok(versi([capita, prova([ev('messa', 1), ev('messa', 2, ['regione']), ev('tolta', 1, ['regione'], { restano: [] }), ev('messa', 3)])]) === 'a favore',
  'tolta l\'altra stella: quella rimasta non viola più');

const senza = prova([ev('messa', 1)], { osservanza: { serve: { almeno: false }, eventi: [] } });
ok(/non osservata/.test(O.indizi([senza], 0)[0].fatto), 'Passeggiata');
const c = O.conta([capita, prova(avanti), senza]);
ok(c.occasioni === 2 && c.nonOsservate === 1 && c.favore === 1 && c.contro === 1, 'conteggi');
ok(O.indizi([{ app: 'hashi-apertura' }], 0).length === 0, 'altre app: nulla');

/* Le pagine col pannello lo caricano prima di hashi-annota.js, e quello prima di actions-zone.js */
['hashi-errori', 'hashi-errori-2-ponti', 'hashi-apertura', 'hashi-completamento', 'star-battle-ultime-stelle'].forEach(app => {
  const html = fs.readFileSync(path.join(__dirname, '..', '..', 'apps', app, 'index.html'), 'utf8');
  const a = html.indexOf('star-battle-osservanza.js'), b = html.indexOf('hashi-annota.js');
  ok(a > 0 && a < b && b > html.indexOf('/ladder.js') && b < html.indexOf('/v1/js/actions-zone.js'), app + ': ordine degli script');
  ok(html.includes('shared/css/annota.css'), app + ': stile del pannello');
});

console.log(errori ? errori + ' errori' : 'Tutto bene.');
process.exit(errori ? 1 : 0);
