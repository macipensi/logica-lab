/* Test degli indizi di orientamento:  node shared/js/hashi-orientamento.test.js */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const O = require('./hashi-orientamento.js');

const APP = 'hashi-apertura';
const certi = [2, 0, 0], soluzione = [2, 1, 0];
const prova = (o, x) => Object.assign({ app: APP, esito: 'risolta', orientamento: o }, x);
const primo = (k, quanti) => { const o = O.nuovo(); O.ponte(o, k, quanti, certi, soluzione, 'tra A e B', 6000); return o; };
const versi = p => O.indizi(p).map(x => x.verso);

/* Certo, non ancora certo, errato */
assert.deepStrictEqual(versi(prova(primo(0, 1))), ['a favore']);
assert.deepStrictEqual(versi(prova(primo(1, 1))), [null]);
assert.deepStrictEqual(versi(prova(primo(2, 1))), ['contro']);
assert.ok(/dopo 6 s: è certo/.test(O.indizi(prova(primo(0, 1)), ms => ms / 1000 + ' s')[0].fatto));
assert.ok(/non era nuovo/.test(O.indizi(prova(primo(0, 1), { nuovo: false }))[0].alternativa));

/* Conta solo il primo, anche dopo «Ricomincia» */
let o = primo(2, 1);
O.azione(o, 'ricomincia');
O.ponte(o, 0, 1, certi, soluzione, 'altrove', 9000);
assert.strictEqual(o.primo.classe, 'errato');
assert.ok(o.primo.tolto);

/* Tolto subito: con due tocchi, o con «Annulla» */
o = primo(0, 1);
O.ponte(o, 0, 2, certi, soluzione); O.azione(o, 'ponte');
O.ponte(o, 0, 0, certi, soluzione);
assert.ok(o.primo.tolto);
o = primo(0, 1); O.azione(o, 'annulla'); assert.ok(o.primo.tolto);
o = primo(0, 1); O.ponte(o, 1, 1, certi, soluzione); O.azione(o, 'annulla'); assert.ok(!o.primo.tolto);

/* Aiuto prima di ogni ponte */
o = O.nuovo(); O.azione(o, 'aiuto');
assert.deepStrictEqual(versi(prova(o)), ['contro']);
O.ponte(o, 0, 1, certi, soluzione, 'tra A e B', 1);
assert.deepStrictEqual(versi(prova(o)), ['contro', null]);
o = primo(0, 1); O.azione(o, 'aiuto'); assert.ok(!o.aiutoPrima);

/* Non osservato, non registrato, altre app */
assert.deepStrictEqual(versi(prova(O.nuovo())), [null]);
assert.ok(/non registrato/.test(O.indizi(prova(undefined))[0].fatto));
assert.deepStrictEqual(O.indizi({ app: 'hashi-errori' }), []);

/* Conteggi: le prove interrotte o abbandonate contano, quelle in corso no */
const c = O.conta([prova(primo(0, 1)), prova(primo(2, 1), { esito: 'abbandonata' }), prova(primo(1, 1), { esito: 'interrotta' }),
  prova(O.nuovo()), prova(primo(0, 1), { esito: null })]);
assert.deepStrictEqual(c, { occasioni: 3, nonOsservate: 1, favore: 1, contro: 1, senzaVerso: 1 });
assert.ok(/3 occasioni/.test(O.testo(c)) && !/media|punteggio|%/i.test(O.testo(c)));

['hashi-errori', 'hashi-errori-2-ponti', 'hashi-apertura', 'hashi-completamento'].forEach(app => {
  const html = fs.readFileSync(path.join(__dirname, '..', '..', 'apps', app, 'index.html'), 'utf8');
  const a = html.indexOf('hashi-orientamento.js');
  assert.ok(a > 0 && a < html.indexOf('hashi-annota.js'), app + ': caricato prima del pannello');
});

console.log('hashi-orientamento: ok');
