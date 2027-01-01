/* =========================================================
   Logica Lab – Hashi «trova gli errori» con gli errori sui ponti: generatore e controllo di unicità.
   Nessuna dipendenza dal DOM; funziona nel browser (LogicaLab.hashiErroriPonti) e in Node (require).
   Lo usa Hashi (2 ponti): trova gli errori (interfaccia in hashi-app.js).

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
   islands e bridges sono ciò che si vede, fix è la correzione. Gli sbagli sono da 1 al massimo del grado
   (0 se lo schema è corretto). Vale la correzione con meno modifiche: fix è l'unica fatta di così poche; gli schemi
   con un'altra correzione altrettanto breve si scartano. faults[i] = famiglia di fix[i], per il futuro discorso sul livello:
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

    /* Tipi usati: prima tutti diversi, poi si ripetono; «gruppi» al massimo una volta.
       Si inseriscono per primi quelli che hanno meno posto: «gruppi», poi «incrocio» (vuole quattro isole libere). */
    function scegliTipi(rng, pool, quanti) {
      const out = [];
      let sacco = [];
      while (out.length < quanti) {
        if (!sacco.length) sacco = rng.shuffle(pool.filter((k) => !(k === 'gruppi' && out.includes('gruppi'))));
        out.push(sacco.shift());
      }
      const peso = (k) => (k === 'gruppi' ? 2 : k === 'incrocio' ? 1 : 0);
      return out.sort((x, y) => peso(y) - peso(x));
    }

    /* Stesso seed = stesso schema. wantValid = schema già corretto. `quanti` (facoltativo) fissa il numero di sbagli,
       altrimenti lo decide il seed, da 1 al massimo del grado. `conta` (facoltativo) raccoglie gli scarti. */
    function generate(levelId, stepIndex, seed, wantValid, conta, quanti) {
      const level = LEVELS[levelId] ? levelId : engine.LEVEL_ORDER[0];
      const L = LEVELS[level];
      const step = Math.max(0, Math.min(stepIndex | 0, L.steps.length - 1));
      const st = L.steps[step];
      seed = (seed === undefined ? Math.floor(Math.random() * 2147483647) : seed) >>> 0;
      const errori = wantValid ? 0 : quanti || 1 + makeRng((seed ^ 0x5BD1E995) >>> 0).int(L.errors);

      let tipi = null;
      for (let attempt = 0; attempt < 400; attempt++) {
        const rng = makeRng((seed + Math.imul(attempt + 1, 0x9E3779B1)) >>> 0);
        const base = engine.base(st.n, st.k, st.extra, st.double || 0, (seed + Math.imul(attempt + 1, 0x85EBCA6B)) >>> 0);
        if (!base || !engine.evaluate(base).valid) continue;
        /* I tipi si scelgono una volta: scartare uno schema non deve rendere più rari quelli difficili. Solo se dopo molti
           tentativi non stanno insieme (per esempio incrocio e diagonale in uno schema piccolo) si cambiano. */
        if (!tipi || attempt % 100 === 0) tipi = errori ? scegliTipi(rng, st.kinds, errori) : [];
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
          v: 2, level: level, step: step, seed: seed, n: S.n, faults: tipi.map((k) => FAMIGLIA[k]),
          islands: S.islands, bridges: S.bridges, fix: fix
        };
        if (tipi.length && solve(puzzle, tipi.length, 2).length !== 1) { if (conta) conta.doppie = (conta.doppie || 0) + 1; continue; }
        return puzzle;
      }
      throw new Error('Hashi: impossibile generare lo schema (' + level + ', passo ' + step + ', seed ' + seed + ')');
    }

    return { generate, solve };
  }

  /* =========================================================
     CIÒ CHE SERVE ALL'INTERFACCIA: segni, controllo, aiuti, tocco.

     I segni dello studente sono stringhe, una per ogni modifica:
       'i3'        l'isola 3 ha il numero sbagliato
       'p2-5:err'  tra le isole 2 e 5 c'è una linea di troppo
       'p2-5:add'  tra le isole 2 e 5 manca una linea (disegnata dallo studente, tratteggiata)
     'i3' e 'p2-5' (senza stato) sono le «basi»: l'elemento su cui si agisce.
     ========================================================= */

  const baseDi = (segno) => segno.split(':')[0];
  const basePonte = (a, b) => 'p' + chiave(a, b);
  const segnoDi = (f) => f.t === 'numero' ? 'i' + f.i : basePonte(f.a, f.b) + (f.t === 'togli' ? ':err' : ':add');
  const statoDi = (marks, base) => (marks.includes(base + ':err') ? 'err' : marks.includes(base + ':add') ? 'add' : '');

  /* Tutti i posti dove c'è, o può esserci, un ponte: quelli disegnati e le coppie vuote. */
  function posti(p) {
    const out = new Map();
    coppie(p.islands, p.n).forEach((e) => { out.set(chiave(e.a, e.b), { a: Math.min(e.a, e.b), b: Math.max(e.a, e.b), m: 0 }); });
    p.bridges.forEach((b) => { out.set(chiave(b.a, b.b), { a: b.a, b: b.b, m: b.m }); });
    return [...out.values()].sort((x, y) => (x.a - y.a) || (x.b - y.b)).map((e) => Object.assign(e, { base: basePonte(e.a, e.b) }));
  }

  /* Si può aggiungere una linea lì? Solo tra isole in linea, e senza attraversare ciò che resta dello schema. */
  function siPuoAggiungere(p, posto, marks) {
    const I = p.islands;
    if (!dritto(I, posto) || posto.m >= MAXM) return false;
    return posti(p).every((q) => {
      if (q.base === posto.base || !dritto(I, q)) return true;
      const stato = statoDi(marks, q.base);
      const resta = stato === 'add' || (q.m > 0 && !(stato === 'err' && q.m === 1));
      return !resta || !siIncrociano(I, posto, q);
    });
  }

  /* Lo stato dopo un altro tocco. Singolo: errato, doppio, com'era. Doppio, triplo, diagonale: errato, com'era.
     Vuoto: aggiunto, vuoto. */
  function prossimo(p, base, marks) {
    if (base[0] === 'i') return marks.includes(base) ? '' : base;
    const posto = posti(p).find((q) => q.base === base);
    if (!posto) return '';
    const stato = statoDi(marks, base), aggiungibile = siPuoAggiungere(p, posto, marks);
    if (stato === 'add') return '';
    if (posto.m === 0) return aggiungibile ? base + ':add' : '';
    if (stato === '') return base + ':err';
    return posto.m === 1 && aggiungibile ? base + ':add' : '';
  }

  /* Come il Hashi di hashi.js, con gli errori sui ponti: l'app lo usa al posto di quello (correzioni: true). */
  function perApp(engine) {
    const G = create(engine);
    let NAMES = null;
    function setNames(nm) { NAMES = nm; engine.setNames(nm); }
    const COORDS = (typeof LogicaLab !== 'undefined' && LogicaLab.coords) ||
                   (typeof require === 'function' ? require('./coords.js') : null);
    const names = () => NAMES || COORDS.names('none', 9);
    const isola = (p, i) => {
      const x = p.islands[i];
      return (x.num === 1 || x.num === 8 ? 'l\'' : 'il ') + x.num + ' in ' + names().cellText(x.r, x.c);
    };
    const tra = (p, a, b) => 'tra ' + isola(p, a) + ' e ' + isola(p, b);
    const maiuscola = (t) => t.charAt(0).toUpperCase() + t.slice(1);

    /* La frase che spiega uno sbaglio. */
    function frase(p, f, famiglia) {
      if (f.t === 'numero') return 'Numero sbagliato: ' + isola(p, f.i) + ' dovrebbe essere ' + f.num + '.';
      const disegnato = p.bridges.find((b) => chiave(b.a, b.b) === chiave(f.a, f.b));
      const m = disegnato ? disegnato.m : 0;
      if (f.t === 'aggiungi') {
        return m ? 'Manca una linea: ' + tra(p, f.a, f.b) + ' il ponte è doppio.'
                 : 'Ponte mancante: ne serve uno ' + tra(p, f.a, f.b) + '.';
      }
      if (!dritto(p.islands, f)) return 'Ponte di troppo: quello ' + tra(p, f.a, f.b) + ' è in diagonale.';
      if (m > MAXM) return 'Linea di troppo: ' + tra(p, f.a, f.b) + ' ci sono tre ponti, al massimo sono due.';
      if (m > 1) return 'Linea di troppo: ' + tra(p, f.a, f.b) + ' il ponte è singolo, non doppio.';
      return 'Ponte di troppo: quello ' + tra(p, f.a, f.b) + (famiglia === 'disposizione' ? ' ne attraversa un altro.' : ' non ci deve essere.');
    }

    function zona(p, f) {
      const I = p.islands;
      const x = f.t === 'numero' ? I[f.i].c + 0.5 : (I[f.a].c + I[f.b].c) / 2 + 0.5;
      const y = f.t === 'numero' ? I[f.i].r + 0.5 : (I[f.a].r + I[f.b].r) / 2 + 0.5;
      return engine.zoneText(p.n, x, y);
    }

    function evaluate(p) {
      const problems = p.fix.map((f, k) => ({
        id: segnoDi(f), type: f.t, famiglia: p.faults[k], elements: [segnoDi(f)], fix: f, text: frase(p, f, p.faults[k])
      }));
      return { valid: problems.length === 0, problems: problems, groups: null };
    }

    function check(p, marks) {
      const ev = evaluate(p);
      const giusti = new Set(ev.problems.map((x) => x.elements[0]));
      const extra = marks.filter((k) => !giusti.has(k));
      const found = ev.problems.filter((x) => marks.includes(x.elements[0]));
      const missing = ev.problems.filter((x) => !marks.includes(x.elements[0]));
      return { ev: ev, valid: ev.valid, found: found, missing: missing, extra: extra, solved: !missing.length && !extra.length };
    }

    /* Due numeri segnati tra isole collegate (o collegabili), dove non è quella la risposta: forse basta un ponte. */
    function dueNumeri(p, extra) {
      const isole = extra.filter((k) => k[0] === 'i').map((k) => Number(k.slice(1)));
      return coppie(p.islands, p.n).concat(p.bridges).some((e) => isole.includes(e.a) && isole.includes(e.b));
    }

    const TECNICA = {
      conti: 'conta le linee che partono da ogni isola. Se non torna una sola isola è il numero; se non tornano due isole è il ponte tra loro.',
      forma: 'controlla la forma dei ponti: dritti, in orizzontale o in verticale, e al massimo due tra due isole.',
      disposizione: 'cerca due ponti che si attraversano: uno dei due è di troppo, e i numeri dicono quale.',
      collegamento: 'scegli un\'isola e segui i ponti: riesci ad arrivare a tutte le altre?'
    };

    function hint(p, marks, level) {
      const ck = check(p, marks);
      const dai = (id, testi, target, action) => ({
        id: id, text: testi[level - 1], target: level === 3 ? target : null, action: level === 3 ? action : null
      });
      if (ck.valid && !marks.length) {
        return dai('valid', [
          'Aiuto 1: prova a controllare una regola alla volta.',
          'Aiuto 2: confronta il numero di ogni isola con le linee che partono da lei; poi guarda se i ponti sono dritti, se si incrociano e se le isole sono tutte collegate.',
          'Aiuto 3: in questo schema nessuna regola viene violata. Puoi premere «zero errori».'
        ], null, null);
      }
      if (ck.missing.length) {
        const pr = ck.missing[0], giusto = pr.elements[0];
        const segnato = marks.some((k) => baseDi(k) === baseDi(giusto));
        const dove = pr.fix.t === 'aggiungi' ? 'dove c\'è la fascia arancione' : 'l\'elemento cerchiato in arancione';
        return dai(pr.id, [
          'Aiuto 1: prova a guardare con attenzione ' + zona(p, pr.fix) + '.',
          'Aiuto 2: qui funziona questa tecnica: ' + TECNICA[pr.famiglia],
          'Aiuto 3: ' + (segnato ? 'quel ponte va cambiato in un altro modo. ' : 'guarda ' + dove + '. ') + pr.text
        ], giusto, 'add');
      }
      if (ck.extra.length) {
        return dai('extra', [
          'Aiuto 1: hai già trovato tutti gli errori, ma qualcosa di ciò che hai segnato va tolto.',
          'Aiuto 2: per ogni segno chiediti se senza di lui lo schema rispetta ancora le regole.',
          'Aiuto 3: puoi togliere il segno dall\'elemento in arancione.'
        ], ck.extra[0], 'remove');
      }
      return { id: 'done', text: 'Hai già segnato tutto: premi il pulsante con il numero di errori che hai segnato.', target: null, action: null };
    }

    /* Che cosa si tocca? Come pick di hashi.js; qui si toccano anche i posti vuoti dove si può disegnare un ponte.
       Restituisce la base ('i3', 'p2-5') oppure null. */
    function pick(p, x, y, marks) {
      const I = p.islands;
      let bi = -1, bd = Infinity;
      I.forEach((s, i) => {
        const d = Math.hypot(x - (s.c + 0.5), y - (s.r + 0.5));
        if (d < bd) { bd = d; bi = i; }
      });
      if (bi >= 0 && bd <= 0.5) return 'i' + bi;
      let best = null, dist = Infinity;
      posti(p).forEach((q) => {
        const vuoto = !q.m && statoDi(marks || [], q.base) !== 'add';
        if (vuoto && !siPuoAggiungere(p, q, marks || [])) return;
        const ax = I[q.a].c + 0.5, ay = I[q.a].r + 0.5, dx = I[q.b].c + 0.5 - ax, dy = I[q.b].r + 0.5 - ay;
        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
        const d = Math.hypot(x - ax - t * dx, y - ay - t * dy);
        // un posto vuoto vuole un tocco più preciso: non si disegna per sbaglio
        if (d <= (vuoto ? 0.45 : 0.6) && d < dist) { dist = d; best = q.base; }
      });
      if (best) return best;
      return bi >= 0 && bd <= 0.62 ? 'i' + bi : null;
    }

    return {
      correzioni: true, maxBridges: MAXM,
      LEVELS: engine.LEVELS, LEVEL_ORDER: engine.LEVEL_ORDER,
      generate: G.generate, solve: G.solve,
      evaluate: evaluate, check: check, dueNumeri: dueNumeri, hint: hint, pick: pick, setNames: setNames,
      crossings: () => [], onCrossing: () => false,
      posti: posti, prossimo: prossimo, statoDi: statoDi, baseDi: baseDi, frase: frase
    };
  }

  return { create: create, perApp: perApp, solve: solve };
});
