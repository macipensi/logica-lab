// Test del codice degli schemi. Uso: node codice-schema.test.js
const fs = require('fs'), path = require('path'), vm = require('vm'), crypto = require('crypto');
const C = require('./codice-schema.js');

let fails = 0;
function ok(c, m) { if (!c) { fails++; console.log('  ✗', m); } }
const uguale = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}: ${JSON.stringify(a)} invece di ${JSON.stringify(b)}`);

const L = [{ id: 'a', sizes: [5, 6] }, { id: 'b', sizes: [5, 6, 7] }, { id: 'c', sizes: [6, 7, 8] }, { id: 'd', sizes: [7, 8] }];

// lettura
uguale(C.leggi(null, L), null, 'nessun codice');
uguale(C.leggi('', L), null, 'codice vuoto');
uguale(C.leggi('g3-4321', L), { livello: 'c', numero: 4321, passo: 0, codice: 'g3-4321' }, 'prima misura');
uguale(C.leggi(' G3-104321 ', L), { livello: 'c', numero: 104321, passo: 1, codice: 'g3-104321' }, 'seconda misura, maiuscola e spazi');
uguale(C.leggi('g3-204321', L).passo, 2, 'terza misura');
uguale(C.leggi('1234', L), { livello: null, numero: 1234, passo: 0, codice: null }, 'vecchio link');
uguale(C.leggi('123456', L).passo, 0, 'vecchio link con un numero grande: prima misura');
['g7-12', 'g0-12', 'g1-0', '0', 'g1-204321', 'g4-204321', 'g3-1234567', 'g3', 'g3-', 'ciao', 'g3-12a', '-5', '1.5'].forEach(t =>
  uguale(C.leggi(t, L), { errato: true }, `«${t}»`));

// app con quattro passi per grado (steps)
const Q = [{ id: 'a', steps: 4 }, { id: 'b', steps: 4 }];
uguale(C.leggi('g2-304321', Q), { livello: 'b', numero: 304321, passo: 3, codice: 'g2-304321' }, 'quarta misura');
uguale(C.leggi('g2-404321', Q), { errato: true }, 'quinta misura');

// ogni numero a caso si rilegge con il suo passo
for (let passo = 0; passo < 3; passo++) for (let i = 0; i < 2000; i++) {
  const n = C.numeroCasuale(passo), r = C.leggi(C.scrivi(L, 'c', n), L);
  if (r.errato || r.passo !== passo || r.numero !== n) { ok(false, `numero ${n} del passo ${passo}`); break; }
}

// I codici già dati danno sempre lo stesso schema: queste impronte non si cambiano.
const ctx = { window: {}, LogicaLab: { codiceSchema: C, coords: require('./coords.js') }, Math };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, '../../apps/star-battle-errori/puzzles.js'), 'utf8'), ctx);
const errori = ctx.window.StarBattle, completa = require('../../apps/star-battle-ultime-stelle/puzzles.js');
const impronta = o => crypto.createHash('sha1').update(JSON.stringify(o)).digest('hex').slice(0, 12);
// [lato, stelle mancanti o fuori posto, numero, impronta]
const COMPLETA = [[5, 1, 1234, '5f50bc9e3691'], [5, 2, 1234, 'c1ffa396ab8e'], [6, 3, 4321, '82b34232a059'], [7, 3, 104321, '62ed10a3540f'], [7, 4, 77, 'eb29e00486cf']];
const ERRORI = [[5, 1, 1234, '978f89a227bd'], [5, 2, 1234, '214aee122f3a'], [6, 3, 4321, '1363927a3ede'], [7, 3, 104321, '5c0a1892f2ea'], [9, 4, 200077, 'ffd4ab5f51ea']];
COMPLETA.forEach(([n, k, s, h]) => uguale(impronta(completa.generate(n, k, s)), h, `completa n=${n} k=${k} numero=${s}`));
ERRORI.forEach(([n, e, s, h]) => uguale(impronta(errori.generate(n, e, s)), h, `errori n=${n} errori=${e} numero=${s}`));

// Stesso numero in gradi o app diverse: soluzioni diverse (altrimenti una prova svelerebbe l'altra).
const soluzioni = ['sudoku-errori', 'sudoku-regioni'].reduce((v, app) => v.concat(['esploratore', 'avventuriero', 'esperto', 'maestro'].map((l, g) =>
  require('../../apps/' + app + '/puzzles.js').generate(l, 0, C.seme(app, 'g' + (g + 1) + '-4321')).sol.join(''))), []);
uguale(new Set(soluzioni).size, 8, 'soluzioni diverse con lo stesso numero');

// Le altre app: per ogni codice, schema già corretto o no (nasceCorretto) e impronta. Neanche queste si cambiano.
const ALTRE = {
  'hashi-errori': [['g1-4321', 'c10de336d3c8'], ['g1-300012', '475710821aa4'], ['g2-104321', '000450c92792'], ['g3-4321', '6f5f46a5e59a'], ['g3-204321', 'f0d689c679f7'], ['g4-77', 'b60d053a2264'], ['g4-304321', '19cd939e1607']],
  'hashi-errori-2-ponti': [['g1-4321', '579f5f48d3e8'], ['g1-300012', '714f8d598191'], ['g2-104321', '26ddd59fa212'], ['g3-4321', 'ad2840a9a95f'], ['g3-204321', 'e3fd9e2d9c1a'], ['g4-77', '3128ed21e3f6'], ['g4-304321', '3309b1e97a59']],
  'hashi-apertura': [['g1-4321', '50b5a546aacd'], ['g1-300012', '132f86f43427'], ['g2-104321', 'a3aa0f83205e'], ['g3-4321', '0e724cec0e99'], ['g3-204321', 'bf0a875f1203'], ['g4-77', 'd8dc045e7c29'], ['g4-304321', 'cabb7e4e8838']],
  'hashi-completamento': [['g1-4321', '3c93e908687f'], ['g1-300012', 'd12d153a3574'], ['g2-104321', '314f877e5d7f'], ['g3-4321', '3e511fa09897'], ['g3-204321', 'b236e51fc070'], ['g4-77', '2651ff07ac39'], ['g4-304321', '1e4f95f275ad']],
  'sudoku-errori': [['g1-4321', 'b6a32a155f23'], ['g1-300012', '6443cf3f66f9'], ['g2-104321', '08d73e0d4dcd'], ['g3-4321', '045c1f24879d'], ['g3-204321', 'af39d1d405bb'], ['g4-77', '504278b42206'], ['g4-304321', 'adfdb509ce1c']],
  'sudoku-regioni': [['g1-4321', 'c0c972b5e201'], ['g1-300012', '5dbea454baf6'], ['g2-104321', 'd0966fcd9fba'], ['g3-4321', 'df9b6ab53ab5'], ['g3-204321', '65609b488baf'], ['g4-77', '5d091b2b769c'], ['g4-304321', 'c664810712f6']]
};
Object.keys(ALTRE).forEach(app => {
  const E = require('../../apps/' + app + '/puzzles.js');
  const livelli = E.LEVEL_ORDER.map(id => ({ id: id, steps: E.LEVELS[id].steps.length }));
  ALTRE[app].forEach(([codice, h]) => {
    const c = C.leggi(codice, livelli), crea = () => E.generate(c.livello, c.passo, C.seme(app, codice), C.nasceCorretto(app, codice));
    const p = crea();
    uguale(impronta(p), h, `${app} ${codice}`);
    ok(JSON.stringify(p) === JSON.stringify(crea()), `${app} ${codice}: due schemi diversi con lo stesso codice`);
  });
  // tutti i passi: nessun codice senza schema; circa 1 su 4 già corretto, e lo schema lo conferma
  let corretti = 0, tot = 0;
  livelli.forEach((l, g) => { for (let passo = 0; passo < l.steps; passo++) for (let i = 1; i <= 25; i++) {
    const n = passo * C.PER_MISURA + i * 37, codice = C.scrivi(livelli, l.id, n), si = C.nasceCorretto(app, codice);
    let p = null;
    try { p = E.generate(l.id, passo, C.seme(app, codice), si); } catch (e) { ok(false, `${app} ${codice}: nessuno schema`); continue; }
    tot++; if (si) corretti++;
    if (p.faults) ok((p.faults.length === 0) === si, `${app} ${codice}: già corretto?`);
  } });
  ok(corretti > tot * 0.18 && corretti < tot * 0.32, `${app}: ${corretti} già corretti su ${tot}`);
});

console.log(fails ? `\n${fails} controlli falliti` : 'Tutti i controlli superati');
process.exit(fails ? 1 : 0);
