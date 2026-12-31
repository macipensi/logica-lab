/* =========================================================
   Logica Lab – Hashi «trova gli errori» con gli errori sui ponti: generatore e controllo di unicità.
   Nessuna dipendenza dal DOM; funziona nel browser (LogicaLab.hashiErroriPonti) e in Node (require).
   Non è ancora usato dalle app: l'interfaccia arriva con la seconda fase.

       const G = LogicaLab.hashiErroriPonti.create(Hashi);      // Hashi = il motore di un'app (hashi.js)
       G.generate(levelId, stepIndex, seed, wantValid)  → schema
       G.solve(schema, max, limit)                      → correzioni possibili, al più `limit`

   Uno sbaglio è una sola cosa da correggere:
     { t: 'numero', i, num }     l'isola i ha il numero sbagliato: quello giusto è num
     { t: 'togli', a, b }        tra le isole a e b c'è un ponte di troppo (una linea)
     { t: 'aggiungi', a, b }     tra le isole a e b manca un ponte (una linea)
   Con un numero sbagliato non torna una sola isola; con un ponte di troppo o mancante non tornano le due ai capi.
   I numeri non vengono mai ritoccati per far tornare un ponte sbagliato (anche triplo, diagonale o incrociato).

   Uno schema è { v: 2, level, step, seed, n, faults, islands: [{r,c,num}], bridges: [{a,b,m}], fix: [...] }:
   islands e bridges sono ciò che si vede, fix è l'unica correzione con al massimo tanti sbagli quanti
   ne ammette il grado. faults[i] = famiglia di fix[i], per il futuro discorso sul livello:
   'conti', 'forma' (triplo, diagonale), 'disposizione' (incrocio), 'collegamento'.

   I gradi e i passi (e i tipi di errore di ogni passo, `kinds`) sono quelli del motore:
     conteggio2  numero sbagliato di 2
     conteggio   numero sbagliato di 1, oppure un ponte mancante, oppure un ponte di troppo
     triplo, storto, incrocio   un ponte di troppo di quella forma
     gruppi      un ponte mancante che divide le isole in due gruppi
   ========================================================= */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else { root.LogicaLab = root.LogicaLab || {}; root.LogicaLab.hashiErroriPonti = factory(); }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const FAMIGLIA = { conteggio2: 'conti', conteggio: 'conti', triplo: 'forma', storto: 'forma', incrocio: 'disposizione', gruppi: 'collegamento' };
  const MAXM = 2, MAXNUM = 8;

  /* ---------- Geometria sulla griglia ---------- */

  /* Coppie di isole che si possono collegare: in linea, senza altre isole in mezzo. */
  function coppie(islands, n) {
    const cella = new Map(islands.map((x, i) => [x.r * n + x.c, i]));
    const out = [];
    islands.forEach((I, i) => {
      [[0, 1], [1, 0]].forEach(([dr, dc]) => {
        for (let r = I.r + dr, c = I.c + dc; r < n && c < n; r += dr, c += dc) {
          if (cella.has(r * n + c)) { out.push({ a: i, b: cella.get(r * n + c) }); break; }
        }
      });
    });
    return out;
  }

  /* Due ponti dritti si attraversano (senza avere isole in comune). */
  function siIncrociano(islands, e, f) {
    let A = islands[e.a], B = islands[e.b], C = islands[f.a], D = islands[f.b];
    if (A.r !== B.r) { [A, B, C, D] = [C, D, A, B]; }
    if (A.r !== B.r || C.c !== D.c) return false;
    return C.c > Math.min(A.c, B.c) && C.c < Math.max(A.c, B.c) && A.r > Math.min(C.r, D.r) && A.r < Math.max(C.r, D.r);
  }

  const dritto = (islands, e) => islands[e.a].r === islands[e.b].r || islands[e.a].c === islands[e.b].c;
  const chiave = (a, b) => Math.min(a, b) + '-' + Math.max(a, b);

  /* ---------- Tutte le correzioni possibili ----------
     Cerca gli schemi corretti (numeri = ponti, ponti dritti, al massimo due, senza incroci, tutto collegato) che si
     ottengono da quello disegnato con al massimo `max` cambi: una linea tolta o aggiunta conta 1, un numero cambiato 1.
     Si ferma a `limit` soluzioni. Ogni soluzione è una lista di correzioni. */
  function solve(p, max, limit) {
    const I = p.islands, K = I.length, out = [];
    limit = limit || 2;
    const drawn = new Map(p.bridges.map((b) => [chiave(b.a, b.b), b.m]));
    const E = coppie(I, p.n).map((e) => ({ a: e.a, b: e.b, d: drawn.get(chiave(e.a, e.b)) || 0 }));

    const deg = new Array(K).fill(0);
    let linee = 0;                                  // cambi di linee fatti fin qui
    const obbligate = [];                           // ponti che vanno tolti in ogni caso
    p.bridges.forEach((b) => {
      if (dritto(I, b)) return;
      for (let k = 0; k < b.m; k++) obbligate.push({ t: 'togli', a: b.a, b: b.b });
      linee += b.m;
    });
    E.forEach((e) => {
      e.x = Math.min(e.d, MAXM);
      for (let k = e.x; k < e.d; k++) obbligate.push({ t: 'togli', a: e.a, b: e.b });
      linee += e.d - e.x;
      deg[e.a] += e.x; deg[e.b] += e.x;
    });
    let storti = 0;                                 // isole il cui numero non torna
    for (let i = 0; i < K; i++) if (deg[i] !== I[i].num) storti++;

    const incroci = E.map((e) => E.map((f, j) => (siIncrociano(I, e, f) ? j : -1)).filter((j) => j >= 0));

    function valido() {
      for (let k = 0; k < E.length; k++) if (E[k].x && incroci[k].some((j) => E[j].x)) return false;
      for (let i = 0; i < K; i++) if (deg[i] < 1 || deg[i] > MAXNUM) return false;
      const parent = [];
      for (let i = 0; i < K; i++) parent.push(i);
      const find = (x) => { while (parent[x] !== x) { parent[x] = parent[parent[x]]; x = parent[x]; } return x; };
      let gruppi = K;
      E.forEach((e) => {
        if (!e.x) return;
        const a = find(e.a), b = find(e.b);
        if (a !== b) { parent[a] = b; gruppi--; }
      });
      return gruppi === 1;
    }

    function soluzione() {
      const s = obbligate.slice();
      E.forEach((e) => {
        const da = Math.min(e.d, MAXM);
        for (let k = e.x; k < da; k++) s.push({ t: 'togli', a: e.a, b: e.b });
        for (let k = da; k < e.x; k++) s.push({ t: 'aggiungi', a: e.a, b: e.b });
      });
      for (let i = 0; i < K; i++) if (deg[i] !== I[i].num) s.push({ t: 'numero', i: i, num: deg[i] });
      return s;
    }

    const torna = (i) => deg[i] === I[i].num;
    function muovi(e, x) {
      const prima = (torna(e.a) ? 0 : 1) + (torna(e.b) ? 0 : 1);
      deg[e.a] += x - e.x; deg[e.b] += x - e.x;
      e.x = x;
      storti += (torna(e.a) ? 0 : 1) + (torna(e.b) ? 0 : 1) - prima;
    }

    /* Ogni insieme di cambi si visita una volta sola: gli archi si scelgono in ordine crescente. */
    (function cerca(da) {
      if (linee + storti <= max && valido()) out.push(soluzione());
      for (let k = da; k < E.length && out.length < limit; k++) {
        const e = E[k], base = e.x;
        for (let x = 0; x <= MAXM && out.length < limit; x++) {
          if (x === base) continue;
          const costo = Math.abs(x - base);
          muovi(e, x); linee += costo;
          // una linea sistema al più due isole: se nemmeno così si sta nel limite, inutile proseguire
          if (linee + Math.ceil(storti / 2) <= max) cerca(k + 1);
          muovi(e, base); linee -= costo;
        }
      }
    })(0);

    return out;
  }

  /* ---------- Generatore ---------- */

  function create(engine) {
    const LEVELS = engine.LEVELS;

    function makeRng(seed) {
      const f = engine.mulberry32(seed >>> 0);
      const rng = {
        int: (n) => Math.floor(f() * n),
        shuffle(a) {
          for (let i = a.length - 1; i > 0; i--) { const j = rng.int(i + 1); const t = a[i]; a[i] = a[j]; a[j] = t; }
          return a;
        }
      };
      return rng;
    }

    const copia = (S) => ({ n: S.n, islands: S.islands.map((x) => Object.assign({}, x)), bridges: S.bridges.map((x) => Object.assign({}, x)) });
    const trova = (S, a, b) => S.bridges.find((x) => chiave(x.a, x.b) === chiave(a, b));

    /* Cambia di `delta` le linee tra a e b. */
    function linea(S, a, b, delta) {
      let p = trova(S, a, b);
      if (!p) S.bridges.push(p = { a: Math.min(a, b), b: Math.max(a, b), m: 0 });
      p.m += delta;
      if (!p.m) S.bridges.splice(S.bridges.indexOf(p), 1);
    }

    /* Le regole violate, contate per tipo: serve a controllare che uno sbaglio faccia solo ciò che deve. */
    function violazioni(S) {
      const c = { conteggio: 0, incrocio: 0, storto: 0, triplo: 0, gruppi: 0 };
      engine.evaluate(S).problems.forEach((pr) => { c[pr.type]++; });
      return c;
    }
    function aggiunge(prima, dopo, attese) {
      const A = violazioni(prima), B = violazioni(dopo);
      return Object.keys(B).every((k) => B[k] - A[k] === (attese[k] || 0));
    }

    /* I candidati per ogni modo di sbagliare: { islands: coinvolte, fix, applica(S), attese }. */
    const PONTE = { conteggio: 2 };
    const MODI = {
      numero(S, rng, diff) {
        const out = [];
        S.islands.forEach((I, i) => {
          let opts = [I.num - diff, I.num + diff].filter((x) => x >= 1 && x <= MAXNUM);
          if (!opts.length) opts = [I.num - 1, I.num + 1].filter((x) => x >= 1 && x <= MAXNUM);
          opts.forEach((x) => out.push({ islands: [i], fix: { t: 'numero', i: i, num: I.num }, applica: (T) => { T.islands[i].num = x; }, attese: { conteggio: 1 } }));
        });
        return out;
      },
      mancante(S, rng, diff, attese) {
        return S.bridges.map((b) => ({
          islands: [b.a, b.b], fix: { t: 'aggiungi', a: b.a, b: b.b }, applica: (T) => linea(T, b.a, b.b, -1), attese: attese || PONTE
        }));
      },
      troppo(S) {
        return coppie(S.islands, S.n).filter((e) => { const b = trova(S, e.a, e.b); return !b || b.m === 1; }).map((e) => di(e.a, e.b, PONTE));
      },
      triplo(S) {
        return S.bridges.filter((b) => b.m === MAXM).map((b) => di(b.a, b.b, { conteggio: 2, triplo: 1 }));
      },
      storto(S) {
        const out = [], I = S.islands;
        for (let x = 0; x < I.length; x++) for (let y = x + 1; y < I.length; y++) {
          if (I[x].r === I[y].r || I[x].c === I[y].c) continue;
          const dr = I[y].r - I[x].r, dc = I[y].c - I[x].c, len = Math.hypot(dr, dc);
          if (len > 4.3) continue;
          const vicina = I.some((o, k) => {                    // non passa vicino ad altre isole
            if (k === x || k === y) return false;
            const t = Math.max(0, Math.min(1, ((o.r - I[x].r) * dr + (o.c - I[x].c) * dc) / (len * len)));
            return Math.hypot(o.r - I[x].r - t * dr, o.c - I[x].c - t * dc) < 0.6;
          });
          if (!vicina) out.push(di(x, y, { conteggio: 2, storto: 1 }));
        }
        return out;
      },
      incrocio(S) {
        return coppie(S.islands, S.n).filter((e) => !trova(S, e.a, e.b)).map((e) => {
          const sotto = S.bridges.filter((b) => dritto(S.islands, b) && siIncrociano(S.islands, e, b));
          if (sotto.length !== 1) return null;
          const c = di(e.a, e.b, { conteggio: 2, incrocio: 1 });
          c.islands.push(sotto[0].a, sotto[0].b);              // il ponte attraversato resta com'è
          return c;
        }).filter(Boolean);
      },
      gruppi(S, rng) {
        return MODI.mancante(S, rng, 1, { conteggio: 2, gruppi: 1 }).filter((c) => {
          const T = copia(S); c.applica(T);
          const ev = engine.evaluate(T);
          if (ev.comps !== 2) return false;
          return [0, 1].every((g) => ev.groups.filter((x) => x === g).length >= 2);
        });
      }
    };
    /* Un ponte di troppo tra a e b. */
    function di(a, b, attese) {
      return { islands: [a, b], fix: { t: 'togli', a: a, b: b }, applica: (T) => linea(T, a, b, 1), attese: attese };
    }

    /* Inserisce uno sbaglio del tipo `kind` tra isole non ancora toccate. Restituisce { S, islands, fix } o null. */
    function inserisci(kind, S, rng, prot) {
      const modi = kind === 'conteggio' ? rng.shuffle(['numero', 'mancante', 'troppo'])
        : kind === 'conteggio2' ? ['numero'] : [kind];
      for (const modo of modi) {
        const cand = rng.shuffle(MODI[modo](S, rng, kind === 'conteggio2' ? 2 : 1));
        for (const c of cand) {
          if (c.islands.some((i) => prot.has(i))) continue;
          const T = copia(S);
          c.applica(T);
          if (aggiunge(S, T, c.attese)) return { S: T, islands: c.islands, fix: c.fix };
        }
      }
      return null;
    }

    /* Tipi usati: prima tutti diversi, poi si ripetono; «gruppi» al massimo una volta e per primo. */
    function scegliTipi(rng, pool, quanti) {
      const out = [];
      let sacco = [];
      while (out.length < quanti) {
        if (!sacco.length) sacco = rng.shuffle(pool.filter((k) => !(k === 'gruppi' && out.includes('gruppi'))));
        out.push(sacco.shift());
      }
      return out.sort((x, y) => (y === 'gruppi') - (x === 'gruppi'));
    }

    /* Stesso seed = stesso schema. wantValid = schema già corretto. `conta` (facoltativo) raccoglie gli scarti. */
    function generate(levelId, stepIndex, seed, wantValid, conta) {
      const L = LEVELS[levelId] || LEVELS[engine.LEVEL_ORDER[0]];
      const step = Math.max(0, Math.min(stepIndex | 0, L.steps.length - 1));
      const st = L.steps[step];
      seed = (seed === undefined ? Math.floor(Math.random() * 2147483647) : seed) >>> 0;

      let tipi = null;
      for (let attempt = 0; attempt < 200; attempt++) {
        const rng = makeRng((seed + Math.imul(attempt + 1, 0x9E3779B1)) >>> 0);
        const base = engine.base(st.n, st.k, st.extra, st.double || 0, (seed + Math.imul(attempt + 1, 0x85EBCA6B)) >>> 0);
        if (!base || !engine.evaluate(base).valid) continue;
        // i tipi si scelgono una volta sola: scartare uno schema non deve rendere più rari quelli difficili
        if (!tipi) tipi = wantValid ? [] : scegliTipi(rng, st.kinds, L.errors);
        let S = copia(base);
        const prot = new Set(), fix = [];
        for (const kind of tipi) {
          const r = inserisci(kind, S, rng, prot);
          if (!r) break;
          S = r.S; fix.push(r.fix);
          r.islands.forEach((i) => prot.add(i));
        }
        if (fix.length !== tipi.length) continue;
        S.bridges.sort((x, y) => (x.a - y.a) || (x.b - y.b));
        const puzzle = {
          v: 2, level: levelId, step: step, seed: seed, n: S.n, faults: tipi.map((k) => FAMIGLIA[k]),
          islands: S.islands, bridges: S.bridges, fix: fix
        };
        if (tipi.length && solve(puzzle, L.errors, 2).length !== 1) { if (conta) conta.doppie = (conta.doppie || 0) + 1; continue; }
        return puzzle;
      }
      throw new Error('Hashi: impossibile generare lo schema (' + levelId + ', passo ' + step + ', seed ' + seed + ')');
    }

    return { generate, solve };
  }

  return { create: create, solve: solve };
});
