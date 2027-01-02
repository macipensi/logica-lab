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
const livelli = aperta => I.tasselli(prove(), moduli, aperta).map(x => x.livello);

let r = crea();
r.prepara('hashi-errori');
r.prova({ codice: 'b1' }, 'Passeggiata');
assert.strictEqual(led, 'nessuna');                                      // schema solo aperto
r.nota('segno');
assert.strictEqual(led, 'attiva');
r.conto({ errors: 1, hints: 0 });
r.fine('risolta');
assert.strictEqual(led, 'nessuna');
assert.deepStrictEqual(livelli(), [0, 0, 0, 0]);                         // un solo indizio: non osservato
r.prova({ codice: 'b2' }, 'Passeggiata');
r.nota('segno'); r.conto({ errors: 2, hints: 0 }); r.fine('risolta');
assert.deepStrictEqual(livelli(), [0, 0, 3, 0]);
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
assert.strictEqual(livelli()[0], 3);

/* Il testo delle mosse non si salva. */
r.prepara('sudoku-regioni');
r.prova({ codice: 's1' }, 'Sfida');
r.regole(sudoku.nuovo({ riga: true, colonna: true }, false, []));
r.evento({ tipo: 'mossa', pezzi: 1, contrasti: [], cosa: 'Ha messo il pezzo A.', risolto: false });
assert.strictEqual(prove().filter(p => p.app === 'sudoku-regioni')[0].osservanza.eventi[0].cosa, '');

console.log('indizi-lezione: ok');
