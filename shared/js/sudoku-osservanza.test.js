/* Indizi di osservanza di «puzzle delle regioni»: node shared/js/sudoku-osservanza.test.js */
'use strict';
const fs = require('fs');
const path = require('path');
const O = require('./sudoku-osservanza.js');
const M = require('../../apps/sudoku-regioni/puzzles.js');

let errori = 0;
const ok = (c, msg) => { if (!c) { errori++; console.log('✗ ' + msg); } };
const nomi = { riga: r => 'riga ' + (r + 1), colonna: c => 'colonna ' + (c + 1), cella: i => 'cella ' + i };

/* Contrasti: la soluzione non ne ha; i pezzi scambiati sì, e dicono regola e pezzo */
const p = M.generate('avventuriero', 3, 7);
const giusto = {};
M.emptySlots(p).forEach(s => { giusto[s] = s; });
ok(O.contrasti(M, p, giusto, nomi).length === 0, 'soluzione senza contrasti');
let visti = [];
for (let seme = 1; seme <= 30; seme++) {
  const q = M.generate('esperto', 0, seme), lib = M.emptySlots(q), s = {};
  lib.forEach((x, i) => { s[x] = lib[(i + 1) % lib.length]; });
  visti = visti.concat(O.contrasti(M, q, s, nomi));
}
ok(['riga', 'colonna', 'numero'].every(r => visti.some(c => c.r === r)), 'le tre regole');
ok(visti.every(c => /pezzo|riquadro/.test(c.con)), 'dicono con quale pezzo');
ok(O.racconta([{ con: 'A con B', dove: 'x' }, { con: 'A con B', dove: 'y' }]) === 'A con B: x, y', 'raggruppati');

/* Regole richieste */
const s = O.serve(M, p);
ok(s.riga && s.colonna && !s.numero, 'Sfida senza indizi: righe e colonne');
ok(/riga, colonna/.test(O.testoServe(s)), 'testo');

const SERVE = { riga: true, colonna: true, numero: true };
const R = { k: 'r1', r: 'riga', con: 'a', dove: 'b' }, R2 = { k: 'r2', r: 'riga', con: 'a', dove: 'c' };
const C = { k: 'c1', r: 'colonna', con: 'd', dove: 'e' };
const ev = (tipo, pezzi, contrasti, x) => Object.assign({ tipo: tipo, pezzi: pezzi, contrasti: contrasti || [], cosa: 'Mossa.', risolto: false, aiuti: 0 }, x);
const mossa = (n, c, x) => ev('mossa', n, c, x);
const vinto = n => ev('controllo', n, [], { risolto: true });
const prova = (eventi, x) => Object.assign({ app: O.APP, esito: 'risolta', aiuti: 0, osservanza: { serve: SERVE, facile: false, visivi: [], eventi: eventi } }, x);
const versi = prove => O.indizi(prove, prove.length - 1).map(x => x.verso).filter(Boolean).join();
const capita = prova([mossa(1), vinto(1)]);

ok(versi([capita]) === 'a favore', 'giusto al primo controllo');
ok(versi([prova([mossa(1), ev('controllo', 1, [], { risolto: true, aiuti: 1 })])]) === '', 'dopo un aiuto');
ok(versi([prova([mossa(1), ev('controllo', 1), mossa(2), vinto(2)])]) === 'a favore', 'controllo con pezzi mancanti: non conta');

const avanti = [mossa(1), mossa(2, [R]), mossa(3, [R])];
ok(versi([prova(avanti)]) === '', 'regola non ancora capita');
ok(versi([capita, prova(avanti)]) === 'contro', 'si prosegue');
ok(versi([capita, prova([mossa(2, [R]), ev('controllo', 2, [R])])]) === 'contro', 'controllo con il contrasto');
ok(versi([capita, prova([mossa(2, [R]), mossa(1)])]) === '', 'tolto alla mossa seguente');
ok(versi([capita, prova([mossa(2, [R, C]), mossa(3, [R, C])])]) === '', 'più regole insieme');
ok(versi([capita, prova([mossa(2, [R]), ev('azzera', 0), mossa(1)])]) === '', 'Ricomincia');
ok(versi([prova([mossa(1)], { esito: 'soluzione mostrata' }), prova(avanti)]) === '', 'soluzione mostrata non fa «capita»');

/* Correzioni */
ok(versi([prova([mossa(3, [R]), mossa(3, [C])])]) === 'contro', 'toglie un contrasto e ne crea uno di un\'altra regola');
ok(versi([prova([mossa(3, [R]), mossa(3, [R2])])]) === '', 'stessa regola: nessun verso');
/* scambio col tocco: via il pezzo, un altro al suo posto (il secondo torna in mano), lo si rimette */
ok(versi([prova([mossa(3, [R]), mossa(2), mossa(2, [C]), mossa(3)])]) === '', 'contrasto di passaggio nello scambio');
ok(versi([prova([mossa(3, [R]), mossa(2), mossa(2), mossa(3, [C])])]) === 'contro', 'scambio che finisce con un\'altra regola');

const sbaglio = [mossa(3, [R]), ev('controllo', 3, [R])];
ok(versi([prova(sbaglio.concat(mossa(2), mossa(3), vinto(3)))]) === 'a favore', 'corretto dopo il controllo, senza doppione');
ok(versi([prova(sbaglio.concat(mossa(2)))]) === '', 'togliere soltanto non basta');
ok(versi([prova(sbaglio.concat(mossa(3, [R2]), mossa(3)))]) === '', 'correzione che crea altri contrasti');
ok(versi([prova(sbaglio.concat(mossa(3, [], { aiuti: 1 })))]) === '', 'correzione dopo un aiuto');
ok(versi([capita, prova([mossa(2, [R]), ev('annulla', 1)])]) === '', 'Annulla toglie il contrasto');

/* Non osservato */
const facile = prova(avanti, { osservanza: { serve: SERVE, facile: true, visivi: [], eventi: avanti } });
ok(/Passeggiata/.test(O.indizi([facile], 0)[0].fatto), 'Passeggiata');
const una = prova([], { osservanza: { serve: { riga: true, colonna: false, numero: true }, eventi: [mossa(1)] } });
ok(/sia righe sia colonne/.test(O.indizi([una], 0)[0].fatto), 'serve solo una delle due');
ok(/Nessun pezzo/.test(O.indizi([prova([])], 0)[0].fatto), 'nessun pezzo');
const c = O.conta([capita, prova(avanti), una]);
ok(c.occasioni === 2 && c.nonOsservate === 1 && c.favore === 1 && c.contro === 1, 'conteggi');
ok(O.indizi([{ app: 'hashi-apertura' }], 0).length === 0, 'altre app: nulla');

/* Le pagine col pannello lo caricano prima di hashi-annota.js, e quello prima di actions-zone.js */
['hashi-errori', 'hashi-errori-2-ponti', 'hashi-apertura', 'hashi-completamento', 'star-battle-ultime-stelle', 'sudoku-regioni'].forEach(app => {
  const html = fs.readFileSync(path.join(__dirname, '..', '..', 'apps', app, 'index.html'), 'utf8');
  const a = html.indexOf('sudoku-osservanza.js'), b = html.indexOf('hashi-annota.js');
  ok(a > 0 && a < b && b > html.indexOf('/ladder.js') && b < html.indexOf('/v1/js/actions-zone.js'), app + ': ordine degli script');
  ok(html.includes('shared/css/annota.css'), app + ': stile del pannello');
});

console.log(errori ? errori + ' errori' : 'Tutto bene.');
process.exit(errori ? 1 : 0);
