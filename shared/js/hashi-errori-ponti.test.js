// Generatore di «trova gli errori» con gli errori sui ponti. Uso: node shared/js/hashi-errori-ponti.test.js
const H = require('../../apps/hashi-errori-2-ponti/puzzles.js');
const M = require('./hashi-errori-ponti.js');
const G = M.create(H);

let fails = 0;
function ok(cond, msg) { if (!cond) { fails++; if (fails <= 40) console.log('  ✗', msg); } }

const chiave = (f) => f.t === 'numero' ? 'n' + f.i + '=' + f.num : f.t + Math.min(f.a, f.b) + '-' + Math.max(f.a, f.b);
const insieme = (fix) => fix.map(chiave).sort().join(' ');

/* Lo schema dopo la correzione. */
function correggi(p, fix) {
  const S = JSON.parse(JSON.stringify(p));
  fix.forEach((f) => {
    if (f.t === 'numero') { S.islands[f.i].num = f.num; return; }
    let b = S.bridges.find((x) => x.a === Math.min(f.a, f.b) && x.b === Math.max(f.a, f.b));
    if (!b) S.bridges.push(b = { a: Math.min(f.a, f.b), b: Math.max(f.a, f.b), m: 0 });
    b.m += f.t === 'togli' ? -1 : 1;
  });
  S.bridges = S.bridges.filter((b) => b.m > 0);
  return S;
}

const SEEDS = Number(process.env.SEMI) || 40;
const famiglie = {}, modi = {};
for (const levelId of H.LEVEL_ORDER) {
  const L = H.LEVELS[levelId];
  L.steps.forEach((st, stepIdx) => {
    let worst = 0, total = 0;
    const conta = {};
    for (let seed = 1; seed <= SEEDS; seed++) {
      const tag = `${levelId} passo ${stepIdx + 1} seed ${seed}`;
      const wantValid = seed % 5 === 0;
      const t0 = Date.now();
      const p = G.generate(levelId, stepIdx, seed, wantValid, conta);
      const t = Date.now() - t0;
      worst = Math.max(worst, t); total += t;

      ok(p.v === 2 && p.n === st.n && p.islands.length === st.k, `${tag}: struttura`);
      ok(p.islands.every((i) => i.num >= 1 && i.num <= 8), `${tag}: numero fuori da 1..8`);
      ok(p.bridges.every((b) => b.a < b.b && b.m >= 1 && b.m <= 3), `${tag}: ponte malformato`);
      ok(p.fix.length === (wantValid ? 0 : L.errors) && p.faults.length === p.fix.length, `${tag}: ${p.fix.length} sbagli`);
      ok(H.evaluate(correggi(p, p.fix)).valid, `${tag}: dopo la correzione lo schema non è corretto`);
      ok(wantValid === H.evaluate(p).valid, `${tag}: corretto/sbagliato non coincide`);
      if (!wantValid) {
        const sol = G.solve(p, L.errors, 5);
        ok(sol.length === 1 && insieme(sol[0]) === insieme(p.fix), `${tag}: correzione non unica (${sol.length})`);
      }
      // nessuna isola è coinvolta in due sbagli
      const usate = [];
      p.fix.forEach((f) => usate.push(...(f.t === 'numero' ? [f.i] : [f.a, f.b])));
      ok(new Set(usate).size === usate.length, `${tag}: due sbagli sulla stessa isola`);
      // le isole che non tornano sono esattamente quelle degli sbagli
      const storte = H.evaluate(p).problems.filter((x) => x.type === 'conteggio').map((x) => Number(x.id.split(':i')[1]));
      ok(storte.slice().sort().join() === usate.slice().sort().join(), `${tag}: isole che non tornano ${storte} invece di ${usate}`);
      // un ponte doppio non sparisce mai del tutto
      p.fix.forEach((f, i) => {
        if (f.t === 'aggiungi') {
          const b = p.bridges.find((x) => x.a === Math.min(f.a, f.b) && x.b === Math.max(f.a, f.b));
          ok(!b || b.m === 1, `${tag}: manca un ponte dove ce ne sono già due`);
        }
        famiglie[p.faults[i]] = (famiglie[p.faults[i]] || 0) + 1;
        modi[f.t] = (modi[f.t] || 0) + 1;
      });
      ok(JSON.stringify(p) === JSON.stringify(G.generate(levelId, stepIdx, seed, wantValid)), `${tag}: non deterministico`);
    }
    console.log(`${levelId} passo ${stepIdx + 1} (${st.n}×${st.n}, ${st.k} isole, ${L.errors} errori): medio ${(total / SEEDS).toFixed(0)} ms, massimo ${worst} ms, schemi scartati perché ambigui ${conta.doppie || 0}`);
  });
}
console.log('famiglie', JSON.stringify(famiglie), 'correzioni', JSON.stringify(modi));
ok(['conti', 'forma', 'disposizione', 'collegamento'].every((f) => famiglie[f] > 0), 'manca una famiglia di errori');
ok(['numero', 'togli', 'aggiungi'].every((t) => modi[t] > 0), 'manca un tipo di correzione');

/* Il controllo di unicità confrontato con la forza bruta, sugli schemi piccoli: tutte le combinazioni di ponti. */
{
  let confrontati = 0, ambigui = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const base = H.base(6, 7, 0.3, 0.35, seed);
    if (!base) continue;
    const p = JSON.parse(JSON.stringify(base));
    const i = seed % p.islands.length;
    p.islands[i].num = p.islands[i].num > 1 ? p.islands[i].num - 1 : p.islands[i].num + 1;
    p.bridges.splice(seed % p.bridges.length, 1);
    const pairs = [];
    p.islands.forEach((a, x) => p.islands.forEach((b, y) => {
      if (x >= y || (a.r !== b.r && a.c !== b.c)) return;
      const inMezzo = p.islands.some((o) => a.r === b.r ? o.r === a.r && o.c > Math.min(a.c, b.c) && o.c < Math.max(a.c, b.c)
                                                       : o.c === a.c && o.r > Math.min(a.r, b.r) && o.r < Math.max(a.r, b.r));
      if (!inMezzo) pairs.push([x, y]);
    }));
    if (pairs.length > 10) continue;
    const max = 1 + seed % 3, attese = [];
    for (let code = 0; code < Math.pow(3, pairs.length); code++) {
      let c = code;
      const fix = [], deg = p.islands.map(() => 0), bridges = [];
      let costo = 0;
      pairs.forEach(([a, b]) => {
        const x = c % 3; c = Math.floor(c / 3);
        const d = (p.bridges.find((q) => q.a === a && q.b === b) || { m: 0 }).m;
        costo += Math.abs(x - d);
        for (let k = x; k < d; k++) fix.push({ t: 'togli', a, b });
        for (let k = d; k < x; k++) fix.push({ t: 'aggiungi', a, b });
        if (x) { bridges.push({ a, b, m: x }); deg[a] += x; deg[b] += x; }
      });
      p.islands.forEach((I, k) => { if (I.num !== deg[k]) { costo++; fix.push({ t: 'numero', i: k, num: deg[k] }); } });
      if (costo > max) continue;
      const S = { n: p.n, islands: p.islands.map((I, k) => ({ r: I.r, c: I.c, num: deg[k] })), bridges };
      if (deg.every((d) => d >= 1) && H.evaluate(S).valid) attese.push(insieme(fix));
    }
    const trovate = M.solve(p, max, 10000).map(insieme);
    ok(trovate.sort().join('|') === attese.sort().join('|'), `forza bruta seed ${seed}: ${trovate.length} soluzioni invece di ${attese.length}`);
    confrontati++; if (attese.length > 1) ambigui++;
  }
  ok(confrontati > 20 && ambigui > 0, `pochi confronti (${confrontati}, ambigui ${ambigui})`);
  console.log(`forza bruta: ${confrontati} schemi, ${ambigui} con più correzioni`);
}

if (fails) { console.log(`\n${fails} controlli falliti`); process.exit(1); }
console.log('\nTutti i controlli sono passati.');
