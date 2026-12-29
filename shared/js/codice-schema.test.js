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

console.log(fails ? `\n${fails} controlli falliti` : 'Tutti i controlli superati');
process.exit(fails ? 1 : 0);
