/* Test di «Hashi: ponti e numeri». Uso: node puzzles.test.js */
const E = require('./puzzles.js');

let fails = 0;
function ok(c, m) { if (!c) { fails++; console.log('  ✗', m); } }

/* Controllo indipendente dal motore: ricerca semplice di tutte le soluzioni, leggendo solo ciò che vede chi si allena. */
function soluzioni(p) {
  const I = p.islands, hid = new Set(p.hidden), X = E.crosses(p);
  const free = p.edges.map((_, k) => k).filter((k) => !p.given[k]);
  const m = p.given.slice(), fixed = p.given.map((v) => v > 0);
  const totale = p.told ? p.solution.reduce((s, v, k) => s + v - p.given[k], 0) : null;
  let found = 0;
  const islandOk = (i) => {
    let s = 0, liberi = 0;
    p.edges.forEach((e, k) => { if (e.a === i || e.b === i) { s += m[k]; if (!fixed[k]) liberi++; } });
    if (hid.has(i)) return liberi > 0 || s >= 1;
    return s <= I[i].num && s + 2 * liberi >= I[i].num;
  };
  const connessa = () => {
    const seen = new Set([0]), st = [0];
    while (st.length) {
      const i = st.pop();
      p.edges.forEach((e, k) => {
        const j = e.a === i ? e.b : e.b === i ? e.a : -1;
        if (j >= 0 && m[k] && !seen.has(j)) { seen.add(j); st.push(j); }
      });
    }
    return seen.size === I.length;
  };
  (function go(n, added) {
    if (found > 1) return;
    if (n === free.length) { if ((totale === null || added === totale) && connessa()) found++; return; }
    const k = free[n];
    fixed[k] = true;
    for (let v = 0; v <= 2; v++) {
      m[k] = v;
      if (v && X[k].some((j) => m[j])) break;
      if (totale !== null && added + v > totale) break;
      if (islandOk(p.edges[k].a) && islandOk(p.edges[k].b)) go(n + 1, added + v);
    }
    m[k] = 0;
    fixed[k] = false;
  })(0, 0);
  return found;
}

const TIER = { esploratore: [1, 0], avventuriero: [2, 0], esperto: [3, 1], maestro: [3, 3] };
E.LEVEL_ORDER.forEach((id) => {
  E.LEVELS[id].steps.forEach((st, step) => {
    let max = 0;
    for (let n = 1; n <= 40; n++) {
      const seed = n * 7919 + step, tag = `${id} passo ${step} seme ${seed}`;
      const t = Date.now(), p = E.generate(id, step, seed);
      max = Math.max(max, Date.now() - t);
      ok(p.n === st.n && p.islands.length === st.k, `${tag}: misura`);
      const holes = p.edges.map((_, k) => k).filter((k) => p.solution[k] && !p.given[k]);
      ok(holes.length === st.miss, `${tag}: collegamenti mancanti`);
      ok(p.given.every((v, k) => v === 0 || v === p.solution[k]), `${tag}: ponti disegnati completi`);
      ok(p.hidden.length === Math.round(st.miss / 2), `${tag}: numero di «?»`);
      ok(p.hidden.every((i) => holes.some((k) => p.edges[k].a === i || p.edges[k].b === i)), `${tag}: «?» senza ponti mancanti`);
      ok(!p.edges.some((e, k) => !p.given[k] && p.hidden.includes(e.a) && p.hidden.includes(e.b)), `${tag}: «?» vicine ancora collegabili`);
      p.islands.forEach((s, i) => {
        const deg = p.edges.reduce((v, e, k) => v + (e.a === i || e.b === i ? p.solution[k] : 0), 0);
        ok(deg === s.num && deg >= 1, `${tag}: numero dell'isola ${i}`);
      });
      ok(soluzioni(p) === 1, `${tag}: soluzione non unica`);
      const d = E.difficulty(p);
      ok(d.tier === TIER[id][0] && d.uses >= TIER[id][1], `${tag}: deduzione ${JSON.stringify(d)}`);
      ok(E.LEVELS[id].told === p.told, `${tag}: totale detto`);
      ok(JSON.stringify(E.generate(id, step, seed)) === JSON.stringify(p), `${tag}: stesso seme, schema diverso`);

      /* seguendo gli aiuti si arriva in fondo, senza mai un ponte sbagliato */
      const drawn = p.given.slice();
      let passi = 0;
      for (; passi < 60 && !E.check(p, drawn).solved; passi++) {
        const h = E.hint(p, drawn, 3), x = E.deduce(p, drawn);
        ok(x && h.text.startsWith('Aiuto 3:') && !/undefined|null/.test(h.text), `${tag}: aiuto`);
        if (!x) break;
        ok(x.d.v <= p.solution[x.d.e] && x.d.v > drawn[x.d.e], `${tag}: aiuto sbagliato (${x.d.rule})`);
        drawn[x.d.e] = x.d.v;
      }
      ok(E.check(p, drawn).solved, `${tag}: con gli aiuti non si finisce`);
      ok(E.hint(p, drawn, 1).id === 'done', `${tag}: aiuto a schema completo`);

      /* un ponte di troppo viene segnalato per primo */
      const k = p.edges.findIndex((_, j) => !p.given[j] && p.solution[j] < 2);
      if (k >= 0) {
        const w = p.given.slice();
        w[k] = p.solution[k] + 1;
        ok(E.check(p, w).wrong[0] === k && E.hint(p, w, 3).edge === k, `${tag}: ponte di troppo`);
      }
    }
    ok(max < 1500, `${id} passo ${step}: generazione lenta (${max} ms)`);
  });
});

console.log(fails ? `\n${fails} controlli falliti` : 'Tutti i controlli superati');
process.exit(fails ? 1 : 0);
