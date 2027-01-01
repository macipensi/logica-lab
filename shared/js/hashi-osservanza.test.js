/* Test degli indizi di osservanza:  node shared/js/hashi-osservanza.test.js */
const assert = require('assert');
const O = require('./hashi-osservanza.js');
const H = require('../../apps/hashi-completamento/puzzles.js');

const APP = O.APP;
const c = (numero, collegamento, x) => Object.assign({ numero: numero, collegamento: collegamento, massimo: true,
  errate: numero ? [] : ['A1: 3 su 2'], gruppi: collegamento ? 1 : 2, giusto: numero && collegamento, aiuti: 0, arancione: false }, x);
const prova = (controlli, x) => Object.assign({ app: APP, esito: 'risolta', aiuti: 0, osservanza: { serve: 'si', controlli: controlli } }, x);
const capita = prova([c(true, true)]);
const versi = (...prove) => O.indizi(prove, prove.length - 1).map(x => x.verso);

// Due gruppi con i numeri giusti: contro solo se già capito
assert.deepStrictEqual(versi(prova([c(true, false)])), [null]);
assert.deepStrictEqual(versi(capita, prova([c(true, false)])), ['contro']);
assert.deepStrictEqual(versi(prova([c(true, true)], { esito: 'soluzione mostrata' }), prova([c(true, false)])), [null]);
// Gruppi uniti ma un'isola in eccesso: contro; uniti e giusti: a favore
assert.deepStrictEqual(versi(prova([c(true, false), c(false, true), c(true, true)])), [null, 'contro', 'a favore']);
// Giusto al primo controllo: a favore; dopo un aiuto nessun verso
assert.deepStrictEqual(versi(prova([c(true, true)])), ['a favore']);
assert.deepStrictEqual(versi(prova([c(true, true, { aiuti: 1 })])), [null]);
assert.deepStrictEqual(versi(prova([c(true, false), c(true, true, { aiuti: 2 })])), [null, null]);
// Più regole violate, solo il numero, sbagliato senza violazioni, giusto più tardi senza i due gruppi: nessun verso
assert.deepStrictEqual(versi(prova([c(false, false), c(false, true), c(true, true, { giusto: false }), c(true, true)])),
  [null, null, null, null]);
// Non osservata: il collegamento non serve, o nessun controllo
for (const p of [prova([c(true, true)], { osservanza: { serve: 'no', controlli: [c(true, true)] } }), prova([], { esito: 'abbandonata' })]) {
  assert.deepStrictEqual(versi(p), [null]);
  assert.ok(/non osservata/.test(O.indizi([p], 0)[0].fatto));
}
// Non noto: fatti senza verso
assert.deepStrictEqual(versi(capita, prova([], { osservanza: { serve: 'non noto', controlli: [c(true, false)] } })), [null]);
// Le altre app non hanno indizi
assert.deepStrictEqual(O.indizi([{ app: 'hashi-apertura' }], 0), []);
assert.strictEqual(O.testo(O.conta([capita, prova([c(true, false)])])),
  '2 occasioni. Indizi a favore: 1 · contro: 1 · senza verso: 0.');

// Lo stesso schema controllato due volte di fila conta una volta
const oss = { controlli: [] };
assert.strictEqual(O.aggiungi(oss, [1, 0], c(true, false)), true);
assert.strictEqual(O.aggiungi(oss, [1, 0], c(true, false)), false);
assert.strictEqual(oss.controlli.length, 1);

// Sullo schema vero: la soluzione rispetta tutto; lo schema di partenza no. Il collegamento serve da Impresa in su
const attesi = { esploratore: 'no', avventuriero: 'no', esperto: 'si', maestro: 'si' };
for (const l of H.LEVEL_ORDER) for (let seme = 1; seme <= 25; seme++) {
  const p = H.generate(l, seme % 4, seme * 7919);
  assert.strictEqual(H.serveCollegamento(p), attesi[l], l + ' ' + seme);
  const s = O.stato(p, p.solution, i => 'i' + i);
  assert.ok(s.numero && s.collegamento && s.massimo, 'soluzione ' + l + ' ' + seme);
  assert.ok(!O.stato(p, p.given, i => 'i' + i).numero, 'partenza ' + l + ' ' + seme);
}
console.log('hashi-osservanza: ok');
