/* =========================================================
   Logica Lab – motore di «Hashi: ponti e numeri» (nessuna dipendenza dal DOM).
   Mancano alcuni ponti e alcuni numeri («?»): si completano i ponti, e i numeri vengono da sé.

   REGOLE DI QUESTA APP
     - i ponti già disegnati sono giusti e completi: su quei collegamenti non se ne aggiungono;
     - circa un «?» ogni due collegamenti mancanti, e ogni «?» tocca almeno un collegamento mancante;
     - mai due «?» vicini tra loro e ancora collegabili (la soluzione sarebbe quasi sempre doppia);
     - ogni schema ha UNA soluzione e si risolve ragionando, senza tirare a indovinare.

   DEDUZIONI, dalla più semplice (il GRADO dice fin dove serve arrivare):
     1  un'isola con il numero, guardata da sola (e gli incroci)
     2  una «?» ha almeno un ponte; il totale dei ponti mancanti, quando è detto
     3  tutte le isole devono essere collegate (anche: un gruppo non può chiudersi da solo)

   Schema:  { v, level, step, seed, n, islands:[{r,c,num}], hidden:[i], edges:[{a,b}], solution:[m], given:[m], told, carico }
   `num` è il numero vero anche per le «?» (serve a fine prova): il ragionamento non lo legge mai.
   ========================================================= */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./hashi.js'), require('./coords.js'), require('./hashi-apertura.js'));
  } else {
    root.LogicaLab = root.LogicaLab || {};
    root.LogicaLab.hashiCompletamento = factory(root.LogicaLab.hashi, root.LogicaLab.coords, root.LogicaLab.hashiApertura);
  }
})(typeof self !== 'undefined' ? self : this, function (core, COORDS, apertura) {
  'use strict';

  function create(cfg) {
    const MAXM = 2;
    const LEVELS = cfg.levels, LEVEL_ORDER = cfg.levelOrder;
    const engine = core.create({ maxBridges: MAXM, levelOrder: LEVEL_ORDER, levels: LEVELS });
    const geo = apertura.create({ maxBridges: MAXM, levelOrder: LEVEL_ORDER, levels: LEVELS });   // collegamenti, incroci, tocco

    let NAMES = null;
    const setNames = (nm) => { NAMES = nm; };
    const cellText = (s) => (NAMES || COORDS.names('none', 9)).cellText(s.r, s.c);
    const ponti = (m) => m === 1 ? '1 ponte' : m + ' ponti';

    /* Ciò che vede chi si allena, con i collegamenti pronti per il ragionamento. */
    function view(p) {
      const links = p.islands.map(() => []);
      p.edges.forEach((e, k) => { links[e.a].push({ e: k, j: e.b }); links[e.b].push({ e: k, j: e.a }); });
      const hidden = p.islands.map(() => false);
      p.hidden.forEach((i) => { hidden[i] = true; });
      return {
        p: p, links: links, cross: geo.crosses(p), hidden: hidden,
        num: p.islands.map((s, i) => hidden[i] ? null : s.num),
        total: p.told ? missingTotal(p) : null
      };
    }
    function missingTotal(p) { return p.solution.reduce((s, m, k) => s + m - p.given[k], 0); }
    /* Lo stato di partenza: lo = ponti che ci sono di sicuro, hi = massimo possibile. */
    function start(p, drawn) {
      return {
        lo: p.edges.map((_, k) => Math.max(p.given[k], (drawn && drawn[k]) || 0)),
        hi: p.edges.map((_, k) => p.given[k] || MAXM)
      };
    }

    function connected(V, hi, skip) {
      const seen = new Set([0]), stack = [0];
      while (stack.length) {
        const i = stack.pop();
        for (const l of V.links[i]) if (l.e !== skip && hi[l.e] > 0 && !seen.has(l.j)) { seen.add(l.j); stack.push(l.j); }
      }
      return seen.size === V.num.length;
    }
    /* C'è un gruppo, non con tutte le isole, a cui non si può più aggiungere nulla? */
    function closedGroup(V, lo, hi) {
      const n = V.num.length, seen = new Array(n).fill(false);
      for (let s = 0; s < n; s++) {
        if (seen[s]) continue;
        const group = [s];
        seen[s] = true;
        for (let k = 0; k < group.length; k++) {
          for (const l of V.links[group[k]]) if (lo[l.e] > 0 && !seen[l.j]) { seen[l.j] = true; group.push(l.j); }
        }
        if (group.length < n && group.every((i) => V.links[i].every((l) => hi[l.e] === lo[l.e]))) return true;
      }
      return false;
    }

    /* Una deduzione alla volta, la più semplice disponibile fino a `tier`.
       → null (nessuna) | { bad:true } (contraddizione) | { e, side:'lo'|'hi', v, tier, rule, i? } */
    function next(V, lo, hi, tier) {
      for (let e = 0; e < lo.length; e++) {
        if (lo[e] > hi[e]) return { bad: true };
        if (lo[e]) for (const f of V.cross[e]) {
          if (lo[f]) return { bad: true };
          if (hi[f]) return { e: f, side: 'hi', v: 0, tier: 1, rule: 'incrocio' };
        }
      }
      for (let pass = 1; pass <= Math.min(tier, 2); pass++) {
        for (let i = 0; i < V.num.length; i++) {
          if ((V.hidden[i] ? 2 : 1) !== pass) continue;
          let sl = 0, sh = 0;
          for (const l of V.links[i]) { sl += lo[l.e]; sh += hi[l.e]; }
          const min = V.hidden[i] ? 1 : V.num[i], max = V.hidden[i] ? 4 * MAXM : V.num[i];
          if (sh < min || sl > max) return { bad: true };
          for (const l of V.links[i]) {
            const a = min - (sh - hi[l.e]), b = max - (sl - lo[l.e]);
            const rule = V.hidden[i] ? 'ignota' : 'isola';
            if (a > lo[l.e]) return { e: l.e, side: 'lo', v: a, tier: pass, rule: rule, i: i };
            if (b < hi[l.e]) return { e: l.e, side: 'hi', v: b, tier: pass, rule: rule, i: i };
          }
        }
      }
      if (tier >= 2 && V.total !== null) {
        let sl = 0, sh = 0;
        lo.forEach((v, e) => { if (!V.p.given[e]) { sl += v; sh += hi[e]; } });
        if (sl > V.total || sh < V.total) return { bad: true };
        for (let e = 0; e < lo.length; e++) {
          if (V.p.given[e]) continue;
          const a = V.total - (sh - hi[e]), b = V.total - (sl - lo[e]);
          if (a > lo[e]) return { e: e, side: 'lo', v: a, tier: 2, rule: 'totale' };
          if (b < hi[e]) return { e: e, side: 'hi', v: b, tier: 2, rule: 'totale' };
        }
      }
      if (tier >= 3) {
        if (!connected(V, hi, -1)) return { bad: true };
        for (let e = 0; e < lo.length; e++) {
          if (!lo[e] && hi[e] && !connected(V, hi, e)) return { e: e, side: 'lo', v: 1, tier: 3, rule: 'unico' };
        }
        for (let e = 0; e < lo.length; e++) {
          if (lo[e] === hi[e]) continue;
          for (const v of [lo[e], hi[e]]) {
            const a = lo.slice(), b = hi.slice();
            a[e] = b[e] = v;
            if (run(V, a, b, 2) && closedGroup(V, a, b)) {
              return { e: e, side: v === lo[e] ? 'lo' : 'hi', v: v === lo[e] ? v + 1 : v - 1, tier: 3, rule: 'gruppo' };
            }
          }
        }
      }
      return null;
    }

    /* Applica le deduzioni finché ce ne sono (modifica lo e hi). → elenco delle deduzioni, o null se c'è una contraddizione. */
    function run(V, lo, hi, tier) {
      const log = [];
      for (let d = next(V, lo, hi, tier); d; d = next(V, lo, hi, tier)) {
        if (d.bad) return null;
        (d.side === 'lo' ? lo : hi)[d.e] = d.v;
        log.push(d);
      }
      return log;
    }
    const complete = (lo, hi) => lo.every((v, e) => v === hi[e]);

    /* Quante soluzioni (fino a `limit`)? Ricerca completa, indipendente dai gradi. */
    function solve(p, limit) {
      const V = view(p), found = [];
      let budget = 4000;
      const s = start(p);
      (function search(lo, hi) {
        if (found.length >= limit || budget-- <= 0) return;
        if (!run(V, lo, hi, 2) || !connected(V, hi, -1)) return;
        const e = lo.findIndex((v, k) => v < hi[k]);
        if (e < 0) { found.push(lo); return; }
        for (let v = lo[e]; v <= hi[e]; v++) {
          const a = lo.slice(), b = hi.slice();
          a[e] = b[e] = v;
          search(a, b);
        }
      })(s.lo, s.hi);
      found.complete = budget > 0;
      return found;
    }

    /* Il collegamento serve? 'si' se i numeri, il massimo, gli incroci (e il totale, quando è detto) si possono rispettare
       lasciando gruppi separati; 'no' se no; 'non noto' se la ricerca è troppo lunga. Per il pannello del docente. */
    function serveCollegamento(p) {
      const V = view(p), s = start(p);
      let budget = 20000, separati = false;
      (function search(lo, hi) {
        if (separati || budget-- <= 0 || !run(V, lo, hi, 2)) return;
        const e = lo.findIndex((v, k) => v < hi[k]);
        if (e < 0) { separati = !connected(V, lo, -1); return; }
        for (let v = lo[e]; v <= hi[e]; v++) {
          const a = lo.slice(), b = hi.slice();
          a[e] = b[e] = v;
          search(a, b);
        }
      })(s.lo, s.hi);
      return separati ? 'si' : budget > 0 ? 'no' : 'non noto';
    }

    /* La deduzione più semplice che basta a risolvere: 1, 2 o 3 (0 = non basta); uses = volte in cui serve il collegamento. */
    function difficulty(p) {
      const V = view(p);
      for (let tier = 1; tier <= 3; tier++) {
        const s = start(p), log = run(V, s.lo, s.hi, tier);
        if (log && complete(s.lo, s.hi)) return { tier: tier, uses: log.filter((d) => d.tier === 3).length, chain: log.length };
      }
      return { tier: 0, uses: 0, chain: 0 };
    }

    /* ---------- Generazione ---------- */
    function hollow(S, edges, st, seed) {
      const rng = core.mulberry32((seed ^ 0x5bd1e995) >>> 0);
      const shuffle = (a) => {
        for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; }
        return a;
      };
      const solution = edges.map((e) => { const b = S.bridges.find((x) => x.a === e.a && x.b === e.b); return b ? b.m : 0; });
      const used = shuffle(solution.map((m, k) => m ? k : -1).filter((k) => k >= 0));
      if (used.length <= st.miss) return null;
      const holes = used.slice(0, st.miss);
      const given = solution.map((m, k) => holes.indexOf(k) < 0 ? m : 0);
      const want = Math.round(st.miss / 2);
      const hidden = [];
      const near = (i, j) => edges.some((e, k) => !given[k] && ((e.a === i && e.b === j) || (e.b === i && e.a === j)));
      for (const i of shuffle([...new Set(holes.flatMap((k) => [edges[k].a, edges[k].b]))])) {
        if (hidden.length < want && !hidden.some((j) => near(i, j))) hidden.push(i);
      }
      if (hidden.length < want) return null;
      return { solution: solution, given: given, hidden: hidden.sort((a, b) => a - b) };
    }

    function generate(levelId, stepIndex, seed) {
      const id = LEVELS[levelId] ? levelId : LEVEL_ORDER[0], L = LEVELS[id];
      const stepNo = Math.max(0, Math.min(stepIndex | 0, L.steps.length - 1));
      const st = L.steps[stepNo];
      seed = (seed === undefined ? Math.floor(Math.random() * 2147483647) : seed) >>> 0;
      for (let attempt = 0; attempt < 20000; attempt++) {
        const own = (seed + Math.imul(attempt + 1, 0x9E3779B1)) >>> 0;
        const S = engine.base(st.n, st.k, 0.35, 0.55, own);
        if (!S) continue;
        const edges = geo.edgesOf(S.n, S.islands);
        const h = hollow(S, edges, st, own);
        if (!h) continue;
        const p = { v: 1, level: id, step: stepNo, seed: seed, n: S.n, islands: S.islands, hidden: h.hidden, edges: edges,
                    solution: h.solution, given: h.given, told: !!L.told };
        const d = difficulty(p);                       // prima il ragionamento: scarta molto e costa poco
        if (d.tier < L.tier[0] || d.tier > L.tier[1] || d.uses < (L.uses || 0)) continue;
        const sols = solve(p, 2);
        if (!sols.complete || sols.length !== 1) continue;
        p.carico = { volume: missingTotal(p), incognite: p.hidden.length, collegamento: d.uses, catena: d.chain };
        return p;
      }
      throw new Error('Hashi ponti e numeri: impossibile generare lo schema (' + id + ', passo ' + stepNo + ', seed ' + seed + ')');
    }

    /* ---------- Controllo di ciò che è stato tracciato ---------- */
    /* drawn = [m per collegamento], compresi i ponti già disegnati. */
    function check(p, drawn) {
      const wrong = [], missing = [];
      p.edges.forEach((e, k) => {
        const d = drawn[k] || 0;
        if (d > p.solution[k]) wrong.push(k);
        else if (d < p.solution[k]) missing.push(k);
      });
      return { wrong: wrong, missing: missing, solved: !wrong.length && !missing.length };
    }

    /* Un'isola in parole brevi: «il 4 in B1», «la «?» in C3». */
    const isola = (V, i) => (V.hidden[i] ? 'la «?»' : (V.num[i] === 1 || V.num[i] === 8 ? 'l\'' : 'il ') + V.num[i]) +
      ' in ' + cellText(V.p.islands[i]);
    const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

    /* La prima deduzione che fa tracciare un ponte, partendo da quelli (giusti) già tracciati. */
    function deduce(p, drawn) {
      const V = view(p), s = start(p, drawn);
      for (let d = next(V, s.lo, s.hi, 3); d && !d.bad; d = next(V, s.lo, s.hi, 3)) {
        if (d.side === 'lo' && d.v > (drawn[d.e] || 0)) return { V: V, lo: s.lo, hi: s.hi, d: d };
        (d.side === 'lo' ? s.lo : s.hi)[d.e] = d.v;
      }
      return null;
    }

    function explain(x) {
      const V = x.V, d = x.d, p = V.p, E = p.edges[d.e];
      const between = 'tra ' + isola(V, E.a) + ' e ' + isola(V, E.b);
      if (d.rule === 'isola' || d.rule === 'ignota') {
        const j = E.a === d.i ? E.b : E.a;
        const others = V.links[d.i].reduce((s, l) => s + (l.e === d.e ? 0 : x.hi[l.e]), 0);
        const head = cap(isola(V, d.i)) + (d.rule === 'ignota' ? ' ha almeno un ponte' : ' vuole ' + ponti(V.num[d.i]));
        const rest = others ? 'dalle altre direzioni ne possono arrivare al massimo ' + others : 'dalle altre direzioni non ne può arrivare nessuno';
        return head + ': ' + rest + ', quindi verso ' + isola(V, j) + ' ne servono almeno ' + d.v + '.';
      }
      if (d.rule === 'totale') {
        return 'In tutto i ponti da aggiungere sono ' + V.total + ': senza quelli ' + between + ' non ci si arriva. Lì ne servono almeno ' + d.v + '.';
      }
      if (d.rule === 'unico') return 'Senza un ponte ' + between + ' le isole non potrebbero essere tutte collegate.';
      return cap(between) + ' ne servono almeno ' + d.v + ': con ' + (d.v - 1 ? ponti(d.v - 1) : 'nessun ponte') +
        ' un gruppo di isole resterebbe chiuso, staccato dalle altre.';
    }

    const TECHNIQUE = {
      isola: 'scegli un\'isola con il numero e immagina che le altre direzioni ricevano il massimo possibile: quanti ponti restano per questa?',
      ignota: 'anche una «?» ha almeno un ponte: da dove può arrivare?',
      totale: 'guarda quanti ponti mancano in tutto e dove possono ancora stare.',
      unico: 'tutte le isole devono essere collegate: c\'è un gruppo che ha una sola via per uscire?',
      gruppo: 'tutte le isole devono essere collegate: prova a vedere quale scelta chiuderebbe un gruppo su se stesso.'
    };

    /* Tre aiuti sempre più espliciti. Un ponte di troppo viene prima di quelli mancanti. → { id, text, island, edge } */
    function hint(p, drawn, level) {
      const ck = check(p, drawn);
      if (ck.wrong.length) {
        const k = ck.wrong[0], V = view(p), E = p.edges[k];
        const texts = [
          'Aiuto 1: prima di aggiungere altro, ricontrolla i ponti che hai già tracciato.',
          'Aiuto 2: conta i ponti di ogni isola con il numero, e controlla che nessun gruppo resti chiuso.',
          'Aiuto 3: guarda il ponte cerchiato in arancione, tra ' + isola(V, E.a) + ' e ' + isola(V, E.b) + '. Ne hai tracciati più di quanti ce ne possono essere.'
        ];
        return { id: 'bad:' + k, text: texts[level - 1], island: null, edge: level === 3 ? k : null };
      }
      const x = ck.missing.length ? deduce(p, drawn) : null;
      if (!x) return { id: 'done', text: 'Hai tracciato tutto: premi «Controlla lo schema».', island: null, edge: null };
      const d = x.d, k = d.e, i = d.i === undefined ? null : d.i;
      const at = p.islands[i === null ? p.edges[k].a : i];
      const texts = [
        'Aiuto 1: prova a guardare con attenzione ' + core.zoneText(p.n, at.c + 0.5, at.r + 0.5) + '.',
        'Aiuto 2: ' + TECHNIQUE[d.rule],
        'Aiuto 3: ' + explain(x)
      ];
      return { id: 'miss:' + d.rule + ':' + k + ':' + d.v, text: texts[level - 1],
               island: level === 3 ? i : null, edge: level === 3 && i === null ? k : null };
    }

    return { LEVELS, LEVEL_ORDER, maxBridges: MAXM, generate, solve, difficulty, serveCollegamento, missingTotal, check, deduce, explain, hint,
             crosses: geo.crosses, edgesOf: geo.edgesOf, pick: geo.pick, setNames };
  }

  return { create: create };
});
