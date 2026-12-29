// Test del generatore «trova gli errori». Uso: node puzzles.test.js
const fs = require('fs'), path = require('path'), vm = require('vm');
const ctx = { window: {}, LogicaLab: {}, Math };
vm.createContext(ctx);
['../../shared/js/coords.js', 'puzzles.js'].forEach(f =>
  vm.runInContext(fs.readFileSync(path.join(__dirname, f), 'utf8'), ctx));
const coords = require('../../shared/js/coords.js');
ctx.LogicaLab.coords = coords;
ctx.LogicaLab.codiceSchema = require('../../shared/js/codice-schema.js');
const E = ctx.window.StarBattle;

let fails = 0;
function ok(c, m) { if (!c) { fails++; if (fails < 20) console.log('  ✗', m); } }
// errori per grado e lati usati (come in app.js)
for (const [errors, sizes] of [[1, [5, 6]], [2, [5, 6, 7]], [3, [6, 7, 8]], [4, [7, 8, 9]]]) {
  for (const n of sizes) {
    let corretti = 0;
    for (let seed = 1; seed <= 400; seed++) {
      const p = E.generate(n, errors, seed), res = E.evaluate(p), qui = `n=${n} errori=${errors} seme=${seed}`;
      ok(JSON.stringify(p) === JSON.stringify(E.generate(n, errors, seed)), `${qui}: due schemi diversi con lo stesso numero`);
      ok(p.valid === E.nasceCorretto(n, errors, seed), `${qui}: nasceCorretto non dice il vero`);
      ok(p.stars.length === n && new Set(p.stars.map(s => s[0])).size === n, `${qui}: una stella per riga`);
      ok(new Set(p.regions).size === n, `${qui}: numero di regioni`);
      if (p.valid) { corretti++; ok(res.reasons.length === 0, `${qui}: lo schema corretto ha conflitti`); }
      else ok(res.reasons.length > 0 && res.wrong.size >= errors, `${qui}: solo ${res.wrong.size} stelle da segnare`);
    }
    ok(corretti > 60 && corretti < 140, `n=${n} errori=${errors}: ${corretti} schemi corretti su 400`);
    console.log(`errori=${errors} n=${n}: ok`);
  }
}
console.log(fails ? `\n${fails} controlli falliti` : '\nTutti i controlli superati');
process.exit(fails ? 1 : 0);
