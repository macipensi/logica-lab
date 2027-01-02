/* Test degli indizi nelle lezioni con la chiave:  node shared/js/indizi-lezione.test.js */
'use strict';
const assert = require('assert');
const I = require('./indizi-lezione.js');
const sessione = require('./hashi-sessione.js');
const persistenza = require('./hashi-persistenza.js');
const orientamento = require('./hashi-orientamento.js');
const osservanzaHashi = require('./hashi-osservanza.js');
const stelle = require('./star-battle-osservanza.js');
const sudoku = require('./sudoku-osservanza.js');

assert.ok(I.passwordGiusta('AAjjwwpp') && I.passwordGiusta('aAJJ1122'));
['aaaaaaaa', 'aabbccaa', 'aabbccd', 'abababab', 'aabbccddee', ''].forEach(p => assert.ok(!I.passwordGiusta(p), p));

const dati = {};
const memoria = { getItem: k => (k in dati ? dati[k] : null), setItem: (k, v) => { dati[k] = String(v); } };
const chiave = I.chiaveDati('logicalab', 'abc');
assert.strictEqual(chiave, 'logicalab.progress.v1:abc');                 // il nucleo la cancella con la lezione
memoria.setItem(chiave, JSON.stringify({ 'hashi-errori': { tried: 1 } }));

let valida = true, rifacendo = false, led = '', t = 1000;
const crea = () => I.registratore({ memoria: memoria, chiave: chiave, sessione: sessione, osservanzaHashi: osservanzaHashi,
  orientamento: orientamento, stelle: stelle, valida: () => valida, rifacendo: () => rifacendo, stato: s => { led = s; }, ora: () => t++ });
const prove = () => I.leggi(memoria, chiave).prove;
const moduli = { sessione: sessione, persistenza: persistenza, orientamento: orientamento, osservanza: [osservanzaHashi, stelle, sudoku] };
/* Le voci della serie dell'app, in breve: «OSS:primo:favore PER:non». */
const breve = (elenco, app, aperta) => { const r = I.voci(elenco, moduli, app, aperta);
  return ['OSS', 'PER'].map(s => { const v = r.voci.find(x => x.sigla === s); return s + ':' + v.voce + (v.verso ? ':' + v.verso : ''); }).join(' '); };

let r = crea();
r.prepara('hashi-errori');
r.prova({ codice: 'b1' }, 'Passeggiata');
assert.strictEqual(led, 'nessuna');                                      // schema solo aperto
r.nota('segno');
assert.strictEqual(led, 'attiva');
r.conto({ errors: 1, hints: 0 });
r.fine('risolta');
assert.strictEqual(led, 'nessuna');
assert.strictEqual(breve(prove(), 'hashi-errori'), 'OSS:non PER:primo:favore');      // un errore superato
r.prova({ codice: 'b2' }, 'Passeggiata');
r.nota('segno'); r.conto({ errors: 2, hints: 0 }); r.fine('risolta');
assert.strictEqual(breve(prove(), 'hashi-errori'), 'OSS:non PER:ripete:favore');
assert.strictEqual(JSON.parse(dati[chiave])['hashi-errori'].tried, 1);    // i progressi restano
assert.ok(!('righe' in prove()[0]));                                      // nessun registro scritto

/* Ricaricando, la prova continua. */
r.prova({ codice: 'b3' }, 'Sfida');
r = crea(); r.prepara('hashi-errori');
r.riprendi({ codice: 'b3' });
r.nota('segno');
assert.strictEqual(prove().length, 3);
assert.strictEqual(led, 'attiva');
r.prova({ codice: 'b4' }, 'Sfida');                                      // la b3, lasciata, è abbandonata
assert.strictEqual(prove()[2].esito, 'abbandonata');
r.prova({ codice: 'b5' }, 'Sfida');                                      // la b4, senza gesti, si toglie
assert.deepStrictEqual(prove().map(p => p.codice), ['b1', 'b2', 'b3', 'b5']);

/* Mentre si rifà una prova, o a lezione finita, non si scrive. */
const prima = dati[chiave];
rifacendo = true; r.nota('segno'); r.fine('risolta'); r.evento({ tipo: 'mossa' }); rifacendo = false;
valida = false; r.nota('segno'); r.prova({ codice: 'b6' }, 'Sfida'); valida = true;
assert.strictEqual(dati[chiave], prima);

/* Memoria piena: led rosso. */
const pieno = memoria.setItem;
memoria.setItem = () => { throw new Error('quota'); };
r.nota('segno');
assert.strictEqual(led, 'guasta');
memoria.setItem = pieno;

/* Orientamento: due primi ponti certi. */
const schema = { edges: [{ a: 0, b: 1 }], certain: [1], solution: [1] };
r = crea(); r.prepara('hashi-apertura');
['o1', 'o2'].forEach(c => { r.prova({ codice: c }, 'Passeggiata'); r.ponte(schema, 0, [1], i => 'A' + i); r.fine('risolta'); });
assert.strictEqual(orientamento.conta(prove()).favore, 2);                // si registra ancora, senza voce

/* Il testo delle mosse non si salva. */
r.prepara('sudoku-regioni');
r.prova({ codice: 's1' }, 'Sfida');
r.regole(sudoku.nuovo({ riga: true, colonna: true }, false, []));
r.evento({ tipo: 'mossa', pezzi: 1, contrasti: [], cosa: 'Ha messo il pezzo A.', risolto: false });
assert.strictEqual(prove().filter(p => p.app === 'sudoku-regioni')[0].osservanza.eventi[0].cosa, '');


/* La regola. */
const V = (...x) => { const r = I.voce(x.map(c => ({ favore: c.includes('f'), contro: c.includes('c') }))); return r.voce + (r.verso ? ':' + r.verso : ''); };
assert.strictEqual(I.SOGLIA, 2);
assert.strictEqual(V(), 'non'); assert.strictEqual(V('', ''), 'non');
assert.strictEqual(V('f', ''), 'primo:favore'); assert.strictEqual(V('c'), 'primo:contro');
assert.strictEqual(V('f', 'f'), 'ripete:favore'); assert.strictEqual(V('c', 'c', 'c'), 'ripete:contro');
assert.strictEqual(V('fc'), 'guardare'); assert.strictEqual(V('f', 'f', 'c'), 'guardare');

/* Controlli a–d su «ponti e numeri»: errore superato, schema pulito, errore a regola già capita. */
const giusto = { numero: true, collegamento: true, massimo: true, errate: [], gruppi: 1, giusto: true, aiuti: 0 };
const gruppi = { numero: true, collegamento: false, massimo: true, errate: [], gruppi: 2, giusto: false, aiuti: 0 };
let n = 0;
const p = (codice, controlli, errori, altro) => Object.assign({ id: 'p' + ++n, app: 'hashi-completamento', grado: 'Impresa', codice: codice, inizio: n,
  esito: 'risolta', errori: errori, aiuti: 0, ricomincia: [], entrata: true, osservanza: { serve: 'si', controlli: controlli } }, altro);
const a = p('a', [gruppi, giusto], 1), b = p('b', [giusto], 0), c = p('c', [gruppi, giusto], 1);
assert.strictEqual(breve([a], a.app), 'OSS:primo:favore PER:primo:favore');
assert.strictEqual(breve([a, b], a.app), 'OSS:ripete:favore PER:primo:favore');
assert.strictEqual(breve([a, b, c], a.app), 'OSS:guardare PER:ripete:favore');
assert.strictEqual(breve([p('d', [giusto], 0, { grado: 'Passeggiata', osservanza: { serve: 'no', controlli: [giusto] } })], a.app), 'OSS:non PER:non');
/* Rifatto: conta una volta; tentativi opposti = discorde. La prova aperta non conta. Le serie non si sommano. */
assert.strictEqual(breve([b, p('b', [giusto], 0)], a.app), 'OSS:primo:favore PER:non');
assert.strictEqual(breve([p('r', [giusto], 1), p('r', [giusto], 1, { esito: 'abbandonata' })], a.app), 'OSS:primo:favore PER:guardare');
assert.strictEqual(breve([p('x', [gruppi], 1, { esito: null, id: 'aperta' })], a.app, 'aperta'), 'OSS:non PER:non');
assert.strictEqual(breve([a, b], 'sudoku-regioni'), 'OSS:non PER:non');
/* PER anche in Star Battle e Sudoku; le osservate vengono prima; coppia se almeno una prova della serie. */
const st = (codice, altro) => p(codice, [], 1, Object.assign({ app: stelle.APP, osservanza: undefined }, altro));
const due = I.voci([st('s1'), st('s2', { coppia: true }), a], moduli, stelle.APP);
assert.strictEqual(due.serie, 'Star Battle'); assert.strictEqual(due.coppia, true);
assert.strictEqual(due.voci[0].sigla + ':' + due.voci[0].voce, 'PER:ripete');
assert.strictEqual(due.voci[0].indizi.length, 2);
assert.strictEqual(I.voci([a, st('s1', { coppia: true })], moduli, a.app).coppia, false);

console.log('indizi-lezione: ok');
