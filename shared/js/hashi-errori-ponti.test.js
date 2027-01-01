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
const famiglie = {}, modi = {}, quanti = {};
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
      ok((wantValid ? p.fix.length === 0 : p.fix.length >= 1 && p.fix.length <= L.errors) && p.faults.length === p.fix.length, `${tag}: ${p.fix.length} sbagli`);
      quanti[levelId + p.fix.length] = (quanti[levelId + p.fix.length] || 0) + 1;
      ok(H.evaluate(correggi(p, p.fix)).valid, `${tag}: dopo la correzione lo schema non è corretto`);
      ok(wantValid === H.evaluate(p).valid, `${tag}: corretto/sbagliato non coincide`);
      if (!wantValid) {
        const sol = G.solve(p, p.fix.length, 5);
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
for (const id of H.LEVEL_ORDER) {
  for (let k = 0; k <= H.LEVELS[id].errors; k++) ok(quanti[id + k] > 0, `${id}: mai ${k} errori`);
}
/* I semi che prima non davano uno schema (Sfida, passo 1, due errori). */
for (let seed = 1; seed <= 2000; seed++) {
  try { G.generate('avventuriero', 0, seed, false, null, 2); }
  catch (e) { ok(false, e.message); }
}

/* Segni, controllo, aiuti e tocco: ciò che usa l'interfaccia. */
{
  const A = M.perApp(H);
  let percorsi = 0;
  for (const levelId of H.LEVEL_ORDER) {
    A.LEVELS[levelId].steps.forEach((st, stepIdx) => {
      for (let seed = 1; seed <= 30; seed++) {
        const tag = `app ${levelId} passo ${stepIdx + 1} seed ${seed}`;
        const p = A.generate(levelId, stepIdx, seed, seed % 5 === 0);
        const giusti = A.evaluate(p).problems.map((x) => x.elements[0]);
        ok(A.check(p, giusti).solved, `${tag}: la correzione non risolve`);
        ok(!A.check(p, giusti.concat('i' + p.islands.findIndex((_, i) => !giusti.includes('i' + i)))).solved, `${tag}: un segno in più passa`);
        // ogni segno giusto si può fare con i tocchi
        let marks = [];
        giusti.forEach((g) => {
          const base = A.baseDi(g);
          for (let n = 0; n < 3 && !marks.includes(g); n++) {
            const nuovo = A.prossimo(p, base, marks);
            marks = marks.filter((k) => A.baseDi(k) !== base);
            if (nuovo) marks.push(nuovo);
          }
        });
        ok(A.check(p, marks).solved, `${tag}: con i tocchi non si arriva a ${giusti} (${marks})`);
        // seguendo l'aiuto 3 si arriva alla soluzione, anche partendo da un segno sbagliato
        marks = p.bridges.length ? [A.posti(p).find((q) => q.m).base + ':err'] : [];
        for (let n = 0; n < 12 && !A.check(p, marks).solved; n++) {
          const h = A.hint(p, marks, 3);
          if (!h.target) break;
          marks = marks.filter((k) => A.baseDi(k) !== A.baseDi(h.target));
          if (h.action === 'add') marks.push(h.target);
        }
        ok(A.check(p, marks).solved, `${tag}: gli aiuti non portano alla soluzione`);
        // tocco: il centro di ogni isola e la metà di ogni ponte disegnato, dove non ne passa un altro
        p.islands.forEach((i, k) => ok(A.pick(p, i.c + 0.5, i.r + 0.5, []) === 'i' + k, `${tag}: tocco isola ${k}`));
        A.posti(p).filter((q) => q.m && p.fix.every((f) => f.t === 'numero')).forEach((q) => {
          const a = p.islands[q.a], b = p.islands[q.b];
          ok(A.pick(p, (a.c + b.c) / 2 + 0.5, (a.r + b.r) / 2 + 0.5, []) === q.base, `${tag}: tocco ponte ${q.base}`);
        });
        percorsi++;
      }
    });
  }
  console.log(`interfaccia: ${percorsi} schemi risolti con i tocchi e con gli aiuti`);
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
