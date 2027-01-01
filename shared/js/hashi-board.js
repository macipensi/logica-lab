/* Logica Lab – lo schema Hashi sullo schermo, comune a tutte le app Hashi: disegno in SVG, tastiera, tocco
   e comparsa di uno schema nuovo. Non sa niente del tipo di esercizio: le app decidono che cosa fa un tocco.

       const board = LogicaLab.hashiBoard.create({ appId, boardEl });
       board.render(puzzle, stileCoordinate, { island(i), bridge(b, k), crossings });   // tutto facoltativo
       board.bind({ activate(chiave), pick(x, y), size(), active() });        // chiavi: 'i3' isola, 'b5' ponte, 'x3,7' incrocio
       board.svegliaSuono();  board.comparsa(conSuono, dopo);

   crossings = [{ key, x, y }]: gli incroci che si possono segnare (crocetta con alone, visibile solo se serve).
   Un ponte con m = 0 non si vede, ma resta raggiungibile da tastiera.
   Per Hashi con gli errori sui ponti ci sono anche:
       board.disegna(k, aggiunto)   ridisegna il ponte k, con in più la linea tratteggiata dello studente
       board.etichetta(chiave, testo), board.isoletta(i, numero), board.appunto(chiave, si)
   e, in bind(), annota(chiave): tasto destro, pressione lunga o tasto A. */
window.LogicaLab = window.LogicaLab || {};

LogicaLab.hashiBoard = (function () {
  'use strict';

  const NS = 'http://www.w3.org/2000/svg';
  const MWORD = { 2: 'doppio', 3: 'triplo' };

  function create(cfg) {
    const appId = cfg.appId, boardEl = cfg.boardEl;
    let puzzle = null, styleName = 'none';
    let items = [];             // elementi toccabili, in ordine per la tastiera

    function el(tag, attrs, cls, parent) {
      const e = document.createElementNS(NS, tag);
      if (cls) e.setAttribute('class', cls);
      Object.keys(attrs || {}).forEach(k => e.setAttribute(k, attrs[k]));
      if (parent) parent.appendChild(e);
      return e;
    }

    const num = v => Math.round(v * 1000) / 1000;
    const pos = isl => LogicaLab.coords.names(styleName, puzzle.n).cellText(isl.r, isl.c);

    function dirWord(A, Z) {
      if (Z.r === A.r) return Z.c > A.c ? 'a destra' : 'a sinistra';
      if (Z.c === A.c) return Z.r > A.r ? 'in basso' : 'in alto';
      return 'in diagonale verso ' + pos(Z);
    }

    /* Descrizione a parole di un'isola (per lettori di schermo): numero e direzione dei ponti. */
    function islandLabel(i) {
      const isl = puzzle.islands[i];
      const links = [];
      puzzle.bridges.forEach(b => {
        if (b.m < 1) return;
        if (b.a === i) links.push(dirWord(isl, puzzle.islands[b.b]) + (b.m > 1 ? ' (' + MWORD[b.m] + ')' : ''));
        else if (b.b === i) links.push(dirWord(isl, puzzle.islands[b.a]) + (b.m > 1 ? ' (' + MWORD[b.m] + ')' : ''));
      });
      return 'Isola in ' + pos(isl) + ', numero ' + isl.num + ', ' +
        (links.length ? 'ponti: ' + links.join(', ') : 'nessun ponte');
    }
    function bridgeLabel(b) {
      const A = puzzle.islands[b.a], Z = puzzle.islands[b.b];
      return 'Ponte tra l\'isola in ' + pos(A) + ' e l\'isola in ' + pos(Z) +
        (b.m > 1 ? ', ' + MWORD[b.m] : '') + (A.r !== Z.r && A.c !== Z.c ? ', in diagonale' : '');
    }

    /* Le linee di un ponte; `aggiunto` = più la linea tratteggiata disegnata dallo studente (accanto a quella che c'è). */
    function linee(g, b, aggiunto) {
      g.querySelectorAll('.line').forEach(e => e.remove());
      const A = puzzle.islands[b.a], Z = puzzle.islands[b.b];
      const x1 = A.c + 0.5, y1 = A.r + 0.5, x2 = Z.c + 0.5, y2 = Z.r + 0.5;
      const len = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / len, uy = (y2 - y1) / len;
      const tot = b.m + (aggiunto ? 1 : 0);
      const offs = tot < 1 ? [] : tot > 2 ? [-0.21, 0, 0.21] : tot > 1 ? [-0.1, 0.1] : [0];
      const prima = g.querySelector('.warn');
      offs.forEach((o, k) => {
        const ox = -uy * o, oy = ux * o;
        const tratto = aggiunto && k === offs.length - 1;
        const attrs = { d: 'M' + num(x1 + ox) + ' ' + num(y1 + oy) + ' L' + num(x2 + ox) + ' ' + num(y2 + oy) };
        if (!tratto) attrs.pathLength = 1;
        g.insertBefore(el('path', attrs, tratto ? 'line line--aggiunta' : 'line'), prima);
      });
    }

    const elemento = key => boardEl.querySelector('[data-key="' + key + '"]');
    function disegna(k, aggiunto) {
      const g = elemento('b' + k);
      if (g) linee(g, puzzle.bridges[k], aggiunto);
    }
    function etichetta(key, testo) {
      const g = elemento(key);
      if (g) g.setAttribute('aria-label', testo);
    }

    /* Il numero giusto, piccolo, accanto all'isola: in alto a destra; se lì parte un ponte diagonale, in alto a sinistra,
       poi in basso a destra, poi in basso a sinistra. */
    function isoletta(i, numero) {
      const g = elemento('i' + i), isl = puzzle.islands[i];
      if (!g || g.querySelector('.isoletta')) return;
      const occupati = puzzle.bridges.filter(b => b.m > 0 && (b.a === i || b.b === i)).map(b => {
        const o = puzzle.islands[b.a === i ? b.b : b.a];
        return Math.sign(o.c - isl.c) + ',' + Math.sign(o.r - isl.r);
      });
      const posto = [[1, -1], [-1, -1], [1, 1], [-1, 1]].find(v => !occupati.includes(v[0] + ',' + v[1])) || [1, -1];
      const x = isl.c + 0.5 + 0.32 * posto[0], y = isl.r + 0.5 + 0.32 * posto[1];
      const s = el('g', { 'aria-hidden': 'true' }, 'isoletta', g);
      el('circle', { cx: num(x), cy: num(y), r: 0.175 }, '', s);
      el('text', { x: num(x), y: num(y + 0.085) }, '', s).textContent = numero;
    }

    /* Appunto dello studente («per me è giusto»): un pallino neutro, non valutato. */
    function appunto(key, si) {
      const g = elemento(key);
      if (!g) return;
      const vecchio = g.querySelector('.appunto');
      if (vecchio) vecchio.remove();
      if (!si) return;
      let x, y;
      if (key[0] === 'i') {
        const isl = puzzle.islands[Number(key.slice(1))];
        x = isl.c + 0.77; y = isl.r + 0.77;
      } else {
        const b = puzzle.bridges[Number(key.slice(1))], A = puzzle.islands[b.a], Z = puzzle.islands[b.b];
        x = (A.c + Z.c) / 2 + 0.5; y = (A.r + Z.r) / 2 + 0.5;
      }
      el('circle', { cx: num(x), cy: num(y), r: 0.095 }, 'appunto', g);
    }

    function render(p, style, labels) {
      puzzle = p;
      const n = puzzle.n;
      styleName = style;
      const islandText = (labels && labels.island) || islandLabel;
      const bridgeText = (labels && labels.bridge) || bridgeLabel;
      boardEl.innerHTML = '';
      const svg = el('svg', { viewBox: '0 0 ' + n + ' ' + n, role: 'group',
                              'aria-label': 'Schema Hashi con ' + puzzle.islands.length + ' isole' }, 'hashi-svg', boardEl);

      // puntini nelle celle vuote: aiutano a leggere righe e colonne
      const occ = new Set(puzzle.islands.map(i => i.r * n + i.c));
      for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
        if (!occ.has(r * n + c)) el('circle', { cx: c + 0.5, cy: r + 0.5, r: 0.035 }, 'dot', svg);
      }

      const gU = el('g', {}, '', svg);
      const gB = el('g', {}, '', svg);
      const gX = el('g', {}, '', svg);
      const gI = el('g', {}, '', svg);
      items = [];

      puzzle.bridges.forEach((b, bi) => {
        const A = puzzle.islands[b.a], Z = puzzle.islands[b.b];
        const x1 = A.c + 0.5, y1 = A.r + 0.5, x2 = Z.c + 0.5, y2 = Z.r + 0.5;
        const len = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / len, uy = (y2 - y1) / len;
        const g = el('g', { 'data-key': 'b' + bi, role: 'button', tabindex: -1, 'aria-pressed': 'false',
                            'aria-label': bridgeText(b, bi) }, 'bridge', gB);
        el('path', { d: 'M' + x1 + ' ' + y1 + ' L' + x2 + ' ' + y2 }, 'glow', g);
        linee(g, b, false);
        const w = el('text', { x: num((x1 + x2) / 2 - uy * 0.3), y: num((y1 + y2) / 2 + ux * 0.3 + 0.1), 'aria-hidden': 'true' }, 'warn', g);
        w.textContent = '!';
        /* «?» (ponte non ancora deducibile): sopra un ponte orizzontale, a destra di uno verticale; dall'altro lato
           se il ponte è lungo il bordo (prima riga, ultima colonna), dove toccherebbe la cornice. */
        const inPiedi = A.c === Z.c;
        const dx = inPiedi ? (A.c === n - 1 ? -0.37 : 0.37) : 0;
        const dy = inPiedi ? 0.13 : (A.r === 0 ? 0.5 : -0.24);
        const q = el('text', { x: num((x1 + x2) / 2 + dx), y: num((y1 + y2) / 2 + dy), 'aria-hidden': 'true' }, 'dubbio', g);
        q.textContent = '?';
        items.push(g);
      });

      /* Alone e fondo della crocetta stanno sotto i ponti (gU), crocetta e «!» sopra (gX). I bracci seguono i due ponti. */
      ((labels && labels.crossings) || []).forEach(q => {
        const x = num(q.x), y = num(q.y);
        const arms = [q.a, q.b].map(bi => {
          const b = puzzle.bridges[bi], A = puzzle.islands[b.a], Z = puzzle.islands[b.b];
          const k = 0.55 / Math.hypot(Z.c - A.c, Z.r - A.r), dx = (Z.c - A.c) * k, dy = (Z.r - A.r) * k;
          return 'M' + num(x - dx) + ' ' + num(y - dy) + ' L' + num(x + dx) + ' ' + num(y + dy);
        }).join(' ');
        const under = el('g', { 'aria-hidden': 'true' }, 'crossing', gU);
        el('circle', { cx: x, cy: y, r: 0.46 }, 'halo', under);
        el('path', { d: arms }, 'bed', under);
        const cell = { r: Math.round(q.y - 0.5), c: Math.round(q.x - 0.5) };
        const g = el('g', { 'data-key': q.key, role: 'button', tabindex: -1, 'aria-pressed': 'false',
                            'aria-label': 'Incrocio di due ponti vicino a ' + pos(cell) }, 'crossing', gX);
        el('circle', { cx: x, cy: y, r: 0.46 }, 'ring', g);
        el('path', { d: arms }, 'cross', g);
        const w = el('text', { x: num(x + 0.36), y: num(y - 0.2), 'aria-hidden': 'true' }, 'warn', g);
        w.textContent = '!';
        items.push(g);
        // le app segnano l'elemento con data-key: la parte di sotto ne copia le classi
        new MutationObserver(() => under.setAttribute('class', g.getAttribute('class'))).observe(g, { attributes: true, attributeFilter: ['class'] });
      });

      const islandEls = [];
      puzzle.islands.forEach((isl, i) => {
        const cx = isl.c + 0.5, cy = isl.r + 0.5;
        const g = el('g', { 'data-key': 'i' + i, role: 'button', tabindex: -1, 'aria-pressed': 'false',
                            'aria-label': islandText(i) }, 'island', gI);
        el('circle', { cx: cx, cy: cy, r: 0.34 }, 'disc', g);
        el('circle', { cx: cx, cy: cy, r: 0.47 }, 'ring', g);
        const t = el('text', { x: cx, y: cy + 0.16, 'aria-hidden': 'true' }, 'num', g);
        t.textContent = isl.num;
        const l = el('text', { x: cx - 0.37, y: cy - 0.3, 'aria-hidden': 'true' }, 'letter', g);
        l.textContent = '';
        const w = el('text', { x: cx + 0.36, y: cy - 0.26, 'aria-hidden': 'true' }, 'warn', g);
        w.textContent = '!';
        islandEls.push(g);
      });
      items = islandEls.concat(items);
      LogicaLab.coords.mount(boardEl, n, style);

      // un solo punto di sosta per la tastiera (poi le frecce), così non ci sono decine di tappe con Tab
      items.forEach(it => it.setAttribute('tabindex', '-1'));
      if (items[0]) items[0].setAttribute('tabindex', '0');
    }

    /* ---------- Comparsa di uno schema nuovo ---------- */

    /* In due passaggi: riquadro vuoto, poi isole, ponti e puntini (che stanno solo dove non ci sono isole: da soli le svelerebbero).
       Durate, suono e blocco dei comandi: LogicaLab.comparsa, nel nucleo. */
    const suoni = () => LogicaLab.settings.getLocal(appId, 'sounds');

    function comparsa(conSuono, dopo) {
      LogicaLab.comparsa({
        elementi: '#board .hashi-svg',
        suono: conSuono && suoni(),
        effetti: LogicaLab.settings.getLocal(appId, 'openEffect') !== 'no',
        dopo: dopo
      });
    }

    /* Al clic, prima della pausa: dopo, Safari bloccherebbe il suono. */
    function svegliaSuono() { if (suoni()) LogicaLab.comparsa.svegliaSuono(); }

    function bind(h) {
      /* Appunti (solo dove l'app li prevede): tasto destro o menu contestuale, pressione lunga, tasto A. */
      let lunga = null, daTocco = false, saltaClic = false;
      const ferma = () => { clearTimeout(lunga); lunga = null; };
      /* Tastiera: un solo punto di sosta nello schema, poi si naviga con le frecce; Invio o Spazio segnano. */
      boardEl.addEventListener('focusin', e => {
        const it = e.target.closest && e.target.closest('[data-key]');
        if (!it) return;
        items.forEach(x => x.setAttribute('tabindex', x === it ? '0' : '-1'));
      });
      boardEl.addEventListener('keydown', e => {
        const it = e.target.closest && e.target.closest('[data-key]');
        if (!it) return;
        const i = items.indexOf(it);
        let to = -1;
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') to = Math.min(i + 1, items.length - 1);
        else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') to = Math.max(i - 1, 0);
        else if (e.key === 'Home') to = 0;
        else if (e.key === 'End') to = items.length - 1;
        else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); h.activate(it.dataset.key); return; }
        else if ((e.key === 'a' || e.key === 'A') && h.annota && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); h.annota(it.dataset.key); return; }
        if (to >= 0) { e.preventDefault(); items[to].focus(); }
      });
      /* Il tocco si interpreta in base alla distanza (Hashi.pick): i ponti corti sono facili da prendere. */
      function keyAt(e) {
        const svg = boardEl.querySelector('svg');
        if (!svg || !h.size()) return null;
        const r = svg.getBoundingClientRect();
        return h.pick((e.clientX - r.left) / r.width * h.size(), (e.clientY - r.top) / r.height * h.size());
      }
      boardEl.addEventListener('click', e => {
        if (saltaClic) { saltaClic = false; return; }
        const key = keyAt(e);
        if (key) h.activate(key);
      });
      if (h.annota) {
        let inizio = null;
        boardEl.addEventListener('pointerdown', e => {
          daTocco = e.pointerType !== 'mouse';
          saltaClic = false;
          ferma();
          if (!daTocco) return;
          const key = keyAt(e);
          inizio = { x: e.clientX, y: e.clientY };
          if (key) lunga = setTimeout(() => { saltaClic = true; h.annota(key); }, 550);
        });
        boardEl.addEventListener('pointermove', e => {
          if (lunga && Math.hypot(e.clientX - inizio.x, e.clientY - inizio.y) > 10) ferma();
        });
        ['pointerup', 'pointercancel', 'pointerleave'].forEach(n => boardEl.addEventListener(n, ferma));
        boardEl.addEventListener('contextmenu', e => {
          e.preventDefault();
          if (daTocco) return;                      // al tocco ci pensa la pressione lunga
          const it = e.target.closest && e.target.closest('[data-key]');
          const key = it ? it.dataset.key : keyAt(e);
          if (key) h.annota(key);
        });
      }
      boardEl.addEventListener('pointermove', e => {
        if (e.pointerType === 'touch') return;
        boardEl.style.cursor = h.active() && keyAt(e) ? 'pointer' : '';
      });
    }

    return { render, bind, svegliaSuono, comparsa, disegna, etichetta, isoletta, appunto };
  }

  return { create: create };
})();
