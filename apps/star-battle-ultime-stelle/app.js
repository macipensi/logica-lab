/* Star Battle: le ultime stelle – ciò che è proprio di quest'app: le stelle da mettere, i segni, la tastiera,
   i controlli e gli aiuti. Lo schema è quasi completo: mancano da 1 a 4 stelle (a seconda del grado di difficoltà).
   La parte comune alle app Star Battle sta in shared/js/star-battle-app.js; la generazione e i testi degli aiuti
   in puzzles.js. */
(function () {
  'use strict';

  const APP_ID = 'star-battle-ultime-stelle';

  // Stessi nomi dei livelli della prima app, tutti sbloccati fin dall'inizio.
  // Qui il livello decide quante stelle mancano (k); la dimensione (sizes) segue il passo (ladder.js).
  const LEVELS = [
    { id: 'esploratore',  name: 'Passeggiata',  k: 1, sizes: [5, 6] },
    { id: 'avventuriero', name: 'Sfida', k: 2, sizes: [5, 6, 7] },
    { id: 'esperto',      name: 'Impresa',      k: 3, sizes: [6, 7, 8] },
    { id: 'maestro',      name: 'Leggenda',      k: 4, sizes: [7, 8] }   // si apre con un patto (levels.js)
  ];

  // lo stato comune (schema, mosse, conto) è in S.stato; qui { puzzle: n, k, seed, regions, solution, given, missing }
  let marks = [];               // per cella: 0 vuota, 1 segno (•), 2 stella dell'utente
  let mode = 'star';            // cosa mette il tocco: 'star' | 'mark'
  let focusIdx = 0;
  let view = emptyView();       // evidenziazioni temporanee (conflitti, aiuti)

  const S = LogicaLab.starBattleApp.crea({
    appId: APP_ID, title: 'Star Battle: le ultime stelle', livelli: LEVELS,
    impostazioni: [
      { id: 'autoCheck', label: 'Mostra subito i conflitti', type: 'checkbox', default: false,
        help: 'Di solito conviene controllare quando vuoi tu, con «Controlla lo schema».' }
    ],
    codice: {
      genera: (l, passo, seme, corretto, numero) => Object.assign(StarBattle.generate(l.sizes[passo], l.k, numero), { level: l.id, step: passo })
    },
    regole: 'Ogni schema ha una sola soluzione. Per trovarla aiuta ragionare per <strong>esclusione</strong>: ' +
      'ogni stella esclude le celle intorno a sé e le altre celle della sua riga, colonna e regione. ' +
      'Se in una riga, in una colonna o in una regione resta libera una sola cella, la stella va lì. ' +
      'Con il pulsante «Segno» puoi ricordarti le celle escluse.</p>' +
      '<p>In questo allenamento lo schema è quasi finito: mancano solo le ultime stelle e tocca a te trovarle.',
    azzera: () => { marks = new Array(st.puzzle.n * st.puzzle.n).fill(0); resetView(); },
    nuovoSchema: () => { focusIdx = 0; annotaSchema(); },
    disegna: () => render(),
    ricomincia: () => {
      if (!Annota) return;
      const via = playerStars().length;
      Annota.nota('ricomincia', 'Ha premuto «Ricomincia»: via ' + (via === 1 ? '1 stella' : via + ' stelle') + '.', 'Vuole ripartire da capo?');
      Annota.stella({ tipo: 'azzera', viola: [], pulito: true, segnala: segnalati() });
    },
    salva: () => ({ marks: marks, history: st.history.slice(-200) }),
    valida: partita => {
      const p = partita.puzzle;
      return p.k === LEVELS.find(l => l.id === partita.level).k && Array.isArray(partita.marks) && partita.marks.length === p.n * p.n;
    },
    riprendi: partita => { marks = partita.marks; resetView(); render(); },
    annulla: h => {
      const prima = marks[h.i];
      const violava = violate(h.i);
      marks[h.i] = h.from;
      if (Annota) annotaAnnulla(h.i, prima, violava);
      resetView();
      S.clearFeedback();
      render();
    },
    soluzione: () => showSolution(),
    impostazione: id => {
      if (id === 'coords') S.applyNames();           // i testi cambiano nome alle celle
      if ((id === 'showLetters' || id === 'autoCheck' || id === 'coords') && st.puzzle) render();
    }
  });
  const st = S.stato;
  const boardEl = S.boardEl;
  const $ = sel => document.querySelector(sel);
  const modeBtn = $('#btn-mode');
  const Annota = S.annota;                 // pannello del docente (?annota): null senza
  const Osservanza = LogicaLab.starBattleOsservanza;

  /* ---------- Annotazioni per il docente ---------- */

  const stelle = () => st.puzzle.given.concat(playerStars());
  const violate = i => Annota && marks[i] === 2 ? Osservanza.violazioni(st.puzzle, stelle(), i) : [];
  const nomeCella = i => {
    const n = st.puzzle.n;
    return LogicaLab.coords.names(LogicaLab.coords.textStyle(APP_ID), n).cellText((i / n) | 0, i % n);
  };
  const segnalati = () => !!LogicaLab.settings.getLocal(APP_ID, 'autoCheck');
  const pulito = () => !StarBattle.findConflicts(st.puzzle, stelle()).length;

  function annotaSchema() {
    if (!Annota) return;
    const p = st.puzzle, mancano = p.n - p.given.length;
    Annota.prova(p, S.levelOf(p.level).name, p.n + '×' + p.n + ', ' + (mancano === 1 ? 'manca 1 stella' : 'mancano ' + mancano + ' stelle'));
    Annota.schema(p);
  }

  /* tipo = 'messa' | 'tolta' | 'rimessa'; viola = le regole violate da quella stella (prima di toglierla, se tolta). */
  function annotaStella(tipo, i, viola) {
    Annota.stella({ tipo: tipo, i: i, cella: nomeCella(i), viola: viola, pulito: pulito(),
      restano: StarBattle.findConflicts(st.puzzle, stelle()).flatMap(c => c.cells), segnala: segnalati() });
  }
  const regoleViolate = v => v.length ? ' Viola: ' + v.join(', ') + '.' : '';

  function annotaMossa(i, from, violava) {
    const cella = nomeCella(i);
    if (marks[i] === 2) {
      const v = violate(i);
      Annota.nota('stella', 'Ha messo una stella in ' + cella + '.' + regoleViolate(v),
        v.length ? 'Ha guardato tutte le regole?'
          : st.puzzle.solution.includes(i) ? 'È nella soluzione: l\'ha dedotta?' : 'Per ora non viola nulla, ma non è nella soluzione: un tentativo?');
      annotaStella('messa', i, v);
    } else if (from === 2) {
      Annota.nota('stella', 'Ha tolto la stella in ' + cella + '.' + (violava.length ? ' Violava: ' + violava.join(', ') + '.' : ''),
        violava.length ? 'Ha notato che non andava?' : 'Un dubbio, o ha cambiato idea?');
      annotaStella('tolta', i, violava);
    } else {
      Annota.nota('segno', (marks[i] === 1 ? 'Ha messo un segno in ' : 'Ha tolto il segno in ') + cella + '.', 'Sta escludendo delle celle?');
    }
  }

  function annotaAnnulla(i, prima, violava) {
    const cella = nomeCella(i);
    if (prima === 2) {
      Annota.nota('annulla', 'Ha annullato: via la stella in ' + cella + '.', 'Ci ha ripensato?');
      annotaStella('tolta', i, violava);
    } else if (marks[i] === 2) {
      Annota.nota('annulla', 'Ha annullato: torna la stella in ' + cella + '.', 'Ci ha ripensato?');
      annotaStella('rimessa', i, violate(i));
    } else Annota.nota('annulla', 'Ha annullato un segno in ' + cella + '.', 'Ci ha ripensato?');
  }

  function emptyView() { return { wrong: new Set(), unit: new Set(), target: null, revealed: new Set() }; }
  const playerStars = () => marks.reduce((a, m, i) => (m === 2 ? (a.push(i), a) : a), []);
  const lowerFirst = t => t.charAt(0).toLowerCase() + t.slice(1);

  /* ---------- Interfaccia ---------- */

  function updateStatus() {
    if (!st.puzzle) return;
    const left = st.puzzle.n - st.puzzle.given.length - playerStars().length;
    $('#status').textContent = st.finished ? 'Schema concluso.'
      : left > 0 ? 'Mancano ' + left + (left === 1 ? ' stella.' : ' stelle.')
      : left === 0 ? 'Hai messo tutte le stelle: premi «Controlla lo schema» quando vuoi.'
      : 'Ci sono più stelle del necessario: prova a toglierne qualcuna.';
  }

  /* ---------- Disegno dello schema ---------- */

  function render() {
    const puzzle = st.puzzle;
    const n = puzzle.n;
    const given = new Set(puzzle.given);
    const names = LogicaLab.coords.names(LogicaLab.coords.styleOf(APP_ID), n);
    const auto = LogicaLab.settings.getLocal(APP_ID, 'autoCheck') && !st.finished
      ? new Set(StarBattle.findConflicts(puzzle, puzzle.given.concat(playerStars())).flatMap(c => c.cells))
      : new Set();
    if (focusIdx >= n * n) focusIdx = 0;

    S.griglia((btn, i, r, c) => {
      btn.dataset.i = i;
      btn.tabIndex = i === focusIdx ? 0 : -1;

      let state;
      if (given.has(i)) {
        state = 'stella già messa';
        btn.classList.add('is-given');
        btn.appendChild(S.starSpan());
      } else if (marks[i] === 2) {
        state = 'tua stella';
        btn.classList.add('is-mine');
        btn.appendChild(S.starSpan());
      } else if (marks[i] === 1) {
        state = 'segno';
        const dot = document.createElement('span');
        dot.className = 'dot'; dot.textContent = '•'; dot.setAttribute('aria-hidden', 'true');
        btn.appendChild(dot);
      } else {
        state = 'vuota';
      }
      if (st.finished) btn.classList.add('is-final');

      const wrong = view.wrong.has(i) || auto.has(i);
      if (wrong) btn.classList.add('is-wrong');
      if (view.unit.has(i)) btn.classList.add('is-hint-unit');
      if (view.target === i || view.revealed.has(i)) btn.classList.add('is-hinted');

      btn.setAttribute('aria-label', names.cellLabel(r, c) + ', regione ' +
        StarBattle.regionName(puzzle.regions[i]) + ', ' + state + (wrong ? ', da rivedere' : '') +
        (view.target === i ? ', cella suggerita' : ''));
    });
    updateStatus();
  }

  function focusCell() {
    const el = boardEl.querySelector('[data-i="' + focusIdx + '"]');
    if (el) el.focus();
  }

  /* ---------- Mosse ---------- */

  function resetView() { view = emptyView(); st.hintStep = 0; }

  function setCell(i, to, record) {
    if (st.finished || S.inComparsa()) return;
    const from = marks[i];
    if (from === to) return;
    const violava = violate(i);
    marks[i] = to;
    if (record !== false) st.history.push({ i: i, from: from, to: to });
    LogicaLab.misure.mossa();
    if (Annota) annotaMossa(i, from, violava);
    resetView();
    S.clearFeedback();
    render();
    focusCell();
    S.saveState();
    if (StarBattle.check(st.puzzle, playerStars()).status === 'solved') complete();
  }

  function onCell(i, forcedMode) {
    if (st.finished || S.inComparsa()) return;
    if (st.puzzle.given.includes(i)) {
      if (Annota) Annota.nota('respinta', 'Ha toccato la stella già messa in ' + nomeCella(i) + '.', 'Voleva spostarla?');
      S.setFeedback('info', 'Questa stella era già al suo posto e non si sposta.');
      return;
    }
    const m = forcedMode || mode;
    const cur = marks[i];
    setCell(i, m === 'star' ? (cur === 2 ? 0 : 2) : (cur === 1 ? 0 : 1));
  }

  /* ---------- Controlli ---------- */

  function complete() {
    const nb = S.finish(true);
    if (Annota) {
      Annota.stella({ tipo: 'risolto', viola: [], pulito: true, segnala: segnalati() });
      Annota.fine('risolta');
    }
    resetView();
    render();
    const k = st.puzzle.k;
    S.setFeedback('ok', '<strong>Ottimo lavoro!</strong> Hai trovato ' +
      (k === 1 ? 'la stella mancante' : 'le ' + k + ' stelle mancanti') + '.' + S.note(nb));
  }

  function checkPuzzle() {
    if (st.finished || S.inComparsa()) return;
    const res = StarBattle.check(st.puzzle, playerStars());
    resetView();
    if (res.status === 'solved') { complete(); return; }
    if (Annota) {
      Annota.nota(res.status === 'ok' ? 'giusta' : 'sbagliata', 'Controllo: ' + res.text.replace(/<[^>]*>/g, ''),
        res.status === 'ok' ? 'Vuole una conferma prima di andare avanti?' : 'Pensava di essere a posto?');
      Annota.stella({ tipo: 'controllo', viola: [], pulito: pulito(), segnala: segnalati() });
    }
    if (res.status === 'conflict' || res.status === 'deadend') S.wrongAnswer();   // «ok» = fin qui va bene, solo incompleto
    if (res.status === 'conflict') view.wrong = new Set(res.cells);
    if (res.status === 'deadend') view.unit = new Set(res.cells);
    render();
    S.setFeedback(res.status === 'ok' ? 'info' : 'hint',
      res.status === 'ok' ? res.text : '<strong>Non ancora.</strong> ' + res.text);
  }

  /* Tre livelli di aiuto, ognuno più esplicito del precedente (gli stessi in tutte le app).
     Nessuna penalità: chiedere aiuto è una strategia normale. */
  function giveHint() {
    if (st.finished || S.inComparsa()) return;
    const step = S.contaAiuto();
    const h = StarBattle.hint(st.puzzle, playerStars(), step);
    if (Annota) Annota.aiuto(h.text);
    view = emptyView();
    if (step < 3) view.unit = new Set(h.cells);      // aiuti 1 e 2: la riga/colonna/regione da guardare
    else {                                               // aiuto 3: la cella della mossa
      view.target = h.target;
      if (h.type === 'conflict') view.wrong = new Set(h.cells);
    }
    render();
    S.saveState();
    S.setFeedback('info', 'Aiuto ' + step + ': ' + lowerFirst(h.text) +
      (step < 3 ? ' Se ti serve di più, premi di nuovo «Fornisci aiuto».' : ''));
  }

  function showSolution() {
    marks = new Array(st.puzzle.n * st.puzzle.n).fill(0);
    st.puzzle.missing.forEach(i => { marks[i] = 2; });
    view = emptyView();
    view.revealed = new Set(st.puzzle.missing);
    render();
    if (Annota) {
      Annota.nota('soluzione', 'Ha chiesto di vedere la soluzione.', 'Rinuncia, o vuole capire?');
      Annota.fine('soluzione mostrata');
    }
    S.setFeedback('info feedback--fine', '<strong>Ecco la soluzione</strong>: le stelle mancanti sono quelle cerchiate in arancione. ' +
      'Prova a capire con quale regola si trovano; se vuoi, passa a un nuovo schema.');
  }

  function setMode(m) {
    mode = m;
    modeBtn.textContent = m === 'star' ? '★ Stella' : '• Segno';
    modeBtn.setAttribute('aria-pressed', m === 'mark' ? 'true' : 'false');
  }

  /* ---------- Avvio ---------- */

  $('#btn-check').addEventListener('click', checkPuzzle);
  $('#btn-hint').addEventListener('click', giveHint);
  modeBtn.addEventListener('click', () => {
    setMode(mode === 'star' ? 'mark' : 'star');
    if (Annota) Annota.nota('comando', 'Ha scelto il modo «' + (mode === 'star' ? 'Stella' : 'Segno') + '».');
  });

  // Schema: tocco/clic e tastiera (frecce per muoversi, Invio/Spazio per mettere, S = stella, M = segno)
  boardEl.addEventListener('click', e => {
    const b = e.target.closest('.cell');
    if (!b) return;
    focusIdx = Number(b.dataset.i);
    onCell(focusIdx);
  });
  boardEl.addEventListener('keydown', e => {
    const b = e.target.closest('.cell');
    if (!b || !st.puzzle) return;
    const n = st.puzzle.n, i = Number(b.dataset.i), r = (i / n) | 0, c = i % n;
    const to = { ArrowLeft: c > 0 ? i - 1 : i, ArrowRight: c < n - 1 ? i + 1 : i,
                 ArrowUp: r > 0 ? i - n : i, ArrowDown: r < n - 1 ? i + n : i };
    if (e.key in to) {
      e.preventDefault();
      focusIdx = to[e.key];
      boardEl.querySelectorAll('.cell').forEach(x => { x.tabIndex = Number(x.dataset.i) === focusIdx ? 0 : -1; });
      focusCell();
    } else if (e.key === 's' || e.key === 'S') { e.preventDefault(); focusIdx = i; onCell(i, 'star'); }
    else if (e.key === 'm' || e.key === 'M') { e.preventDefault(); focusIdx = i; onCell(i, 'mark'); }
  });

  setMode('star');
  S.avvia();
})();
