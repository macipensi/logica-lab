/* Hashi: ponti e numeri – interfaccia: si tracciano i ponti mancanti, e le «?» prendono il loro numero.
   Regole, generatore, controllo e aiuti stanno in shared/js/hashi-completamento.js; lo schema sullo schermo in
   shared/js/hashi-board.js. Niente timer, punteggi, vite o rosso. */
window.LogicaLab = window.LogicaLab || {};

(function () {
  'use strict';

    const APP_ID = 'hashi-completamento';
    const APP_TITLE = 'Hashi (2 ponti): ponti e numeri';
    const Hashi = HashiCompletamento;
    const PAUSE_EVERY = 5;
    const Annota = LogicaLab.hashiAnnota;       // pannello del docente (?annota): senza, non fa nulla
    const FOUND = '<p>Le «?» ora mostrano il loro numero.</p>';
    const LEVELS = Hashi.LEVEL_ORDER.map(id => ({ id: id, name: Hashi.LEVELS[id].name, steps: Hashi.LEVELS[id].steps.length }));

    LogicaLab.settings.registerLocal(APP_ID, [
      LogicaLab.coords.field,
      { id: 'openEffect', label: 'Effetto quando appare un nuovo schema', type: 'select', default: 'si',
        options: [['si', 'Dissolvenza'], ['no', 'Nessun effetto']] },
      { id: 'sounds', label: 'Suono leggero durante l\'effetto', type: 'checkbox', default: false }
    ]);

    const $ = sel => document.querySelector(sel);
    const boardEl = $('#board');
    const feedbackEl = $('#feedback');
    const levelEl = $('#level');
    const statusEl = $('#status');
    const emptyEl = $('#side-empty');
    const board = LogicaLab.hashiBoard.create({ appId: APP_ID, boardEl: boardEl });

    let puzzle = null;
    let drawn = [];             // ponti sullo schema, compresi quelli già disegnati: 0, 1 o 2 per ogni collegamento
    let history = [];           // { e, from }, per «Annulla»
    let selected = null;        // isola toccata, in attesa della seconda
    let finished = false, recorded = false, helped = false;
    let hintStep = 0, hintFor = null;
    let tally = LogicaLab.progress.newTally('');
    let sessionDone = 0;
    let lastMove = null;

    const levelOf = id => LEVELS.find(l => l.id === id) || LEVELS[0];
    /* Il codice dello schema e il link ?schema=g3-4321 (shared/js/codice-schema.js) */
    const Codice = LogicaLab.codiceSchema;
    const codice = Codice.crea({
      appId: APP_ID, livelli: LEVELS, levelEl: levelEl,
      genera: (l, passo, seme) => Hashi.generate(l.id, passo, seme),
      puzzle: () => puzzle, restore: () => restore(), nuovo: link => newPuzzle(false, link),
      avvisa: t => setFeedback('info', t), occupato: () => LogicaLab.comparsa.inCorso()
    });

    const styleNow = () => LogicaLab.coords.styleOf(APP_ID);
    const pos = i => LogicaLab.coords.names(styleNow(), puzzle.n).cellText(puzzle.islands[i].r, puzzle.islands[i].c);
    function applyNames() { if (puzzle) Hashi.setNames(LogicaLab.coords.names(LogicaLab.coords.textStyle(APP_ID), puzzle.n)); }

    function setFeedback(kind, html) {
      feedbackEl.className = 'feedback feedback--' + kind;
      feedbackEl.innerHTML = html;
      feedbackEl.hidden = false;
      emptyEl.hidden = true;
    }
    function clearFeedback() { feedbackEl.hidden = true; feedbackEl.innerHTML = ''; emptyEl.hidden = false; }

    /* Riga di riepilogo della sessione (nel pannello a destra): vedi session-ui.js. */
    function updateProgress() { LogicaLab.sessionUI.renderLine($('#progress')); }

    function saveState() {
      LogicaLab.misure.conto(tally);
      Annota.conto(tally);
      if (history.length) tally.moved = true;
      LogicaLab.progress.saveGame(APP_ID, {
        level: levelEl.value, puzzle: puzzle, drawn: drawn, history: history,
        finished: finished, recorded: recorded, helped: helped, tally: tally, hintStep: hintStep, hintFor: hintFor
      });
    }

    /* ---------- Lo schema ---------- */

    /* Il nome di un'isola nel registro del docente. */
    const nomeIsola = i => pos(i) + ' (' + ((puzzle.hidden || []).includes(i) ? '?' : puzzle.islands[i].num) + ')';

    const WORD = ['nessun ponte', 'un ponte', 'due ponti'];
    const degree = i => puzzle.edges.reduce((s, e, k) => s + (e.a === i || e.b === i ? drawn[k] : 0), 0);
    const isHidden = i => puzzle.hidden.includes(i);
    /* Il numero che si legge sull'isola: le «?» lo mostrano solo a prova conclusa. */
    const shown = i => isHidden(i) && !finished ? '?' : puzzle.islands[i].num;
    const full = i => !isHidden(i) && degree(i) === puzzle.islands[i].num;
    const labels = {
      island: i => 'Isola in ' + pos(i) + ', ' +
        (isHidden(i) ? (finished ? 'il numero da scoprire era ' + puzzle.islands[i].num : 'numero da scoprire') : 'numero ' + puzzle.islands[i].num) +
        ', ponti: ' + degree(i) + (full(i) ? ', completa' : ''),
      bridge: (b, k) => 'Tra l\'isola in ' + pos(b.a) + ' e l\'isola in ' + pos(b.b) + ': ' + WORD[b.m] + (puzzle.given[k] ? ', già disegnato' : '')
    };

    /* Sotto lo schema: quanti ponti mancano, solo nei gradi che lo dicono. */
    function showStatus() {
      if (!puzzle || !puzzle.told) { statusEl.textContent = 'Completa i ponti: le «?» avranno il loro numero.'; return; }
      const left = Hashi.missingTotal(puzzle) - drawn.reduce((s, m, k) => s + m - puzzle.given[k], 0);
      statusEl.textContent = left > 0 ? 'Ponti ancora da aggiungere: ' + left
        : left < 0 ? 'Hai aggiunto ' + (left === -1 ? '1 ponte' : -left + ' ponti') + ' in più.' : 'Ponti da aggiungere: nessuno.';
    }

    const boardNode = key => boardEl.querySelector('[data-key="' + key + '"]');
    function addClass(key, cls) { const g = boardNode(key); if (g) g.classList.add(cls); }

    function render() {
      Codice.mostra(puzzle);
      const focused = boardEl.contains(document.activeElement) ? document.activeElement.getAttribute('data-key') : null;
      board.render({ n: puzzle.n, islands: puzzle.islands.map((s, i) => ({ r: s.r, c: s.c, num: shown(i) })),
                     bridges: puzzle.edges.map((e, k) => ({ a: e.a, b: e.b, m: drawn[k] })) }, styleNow(), labels);
      puzzle.islands.forEach((s, i) => {
        if (isHidden(i)) addClass('i' + i, finished ? 'is-found' : 'is-unknown');
        else if (full(i)) addClass('i' + i, 'is-full');
      });
      puzzle.edges.forEach((e, k) => addClass('b' + k, puzzle.given[k] ? 'is-given' : 'is-mine'));
      showStatus();
      if (selected !== null) {
        addClass('i' + selected, 'marked');
        boardNode('i' + selected).setAttribute('aria-pressed', 'true');
      }
      if (focused && boardNode(focused)) {
        boardEl.querySelectorAll('[data-key]').forEach(g => g.setAttribute('tabindex', '-1'));
        boardNode(focused).setAttribute('tabindex', '0');
        boardNode(focused).focus();
      }
    }

    function cycle(k) {
      if (puzzle.given[k]) {
        LogicaLab.misure.utile();
        setFeedback('hint', 'Quel ponte era già disegnato: quel collegamento è completo.');
        return;
      }
      const from = drawn[k], to = (from + 1) % (Hashi.maxBridges + 1);
      if (!from && Hashi.crosses(puzzle)[k].some(j => drawn[j])) {
        LogicaLab.misure.utile();
        Annota.nota('respinta', 'Ha provato un ponte che ne incrocerebbe un altro, tra ' + nomeIsola(puzzle.edges[k].a) + ' e ' + nomeIsola(puzzle.edges[k].b) + '.', 'Non ha visto il ponte già tracciato, o non ricorda la regola?');
        setFeedback('hint', 'Qui passa già un ponte: due ponti non possono incrociarsi.');
        return;
      }
      drawn[k] = to;
      history.push({ e: k, from: from });
      Annota.ponte(puzzle, k, from, drawn, nomeIsola);
      LogicaLab.misure.mossa();
      clearFeedback();
      render();
      saveState();
    }

    /* Un tocco: tra due isole cambia il ponte; su un'isola la sceglie, e la seconda isola completa il gesto. */
    function activate(key) {
      if (finished || LogicaLab.comparsa.inCorso()) return;
      const n = Number(key.slice(1));
      if (key[0] === 'b') { selected = null; cycle(n); return; }
      if (selected === null || selected === n) {
        Annota.nota('isola', (selected === n ? 'Ha lasciato l\'isola ' : 'Ha scelto l\'isola ') + nomeIsola(n) + '.', selected === n ? 'Ci ha ripensato?' : 'Vuole tracciare da lì?');
        selected = selected === n ? null : n; LogicaLab.misure.utile(); render(); return;
      }
      const k = puzzle.edges.findIndex(e => (e.a === n && e.b === selected) || (e.b === n && e.a === selected));
      if (k < 0) {
        Annota.nota('respinta', nomeIsola(selected) + ' e ' + nomeIsola(n) + ' non si possono unire: ora è scelta la seconda.', 'Pensa che si possano unire, o ha solo cambiato isola?');
        selected = n; LogicaLab.misure.utile(); render(); return;
      }
      selected = null;
      cycle(k);
      render();
    }

    function undo() {
      if (finished || !history.length) return;
      LogicaLab.misure.annulla();
      const last = history.pop();
      drawn[last.e] = last.from;
      selected = null;
      if (Annota.attiva) Annota.nota('annulla', 'Ha annullato: tra ' + nomeIsola(puzzle.edges[last.e].a) + ' e ' + nomeIsola(puzzle.edges[last.e].b) + ' ' + Annota.oraCe(drawn[last.e]) + '.', 'Ci ha ripensato?');
      clearFeedback();
      render();
      saveState();
    }

    function restart() {
      LogicaLab.misure.ricomincia();
      Annota.nota('ricomincia', 'Ha premuto «Ricomincia».', 'Vuole ripartire da capo?');
      drawn = puzzle.given.slice();
      history = []; selected = null; hintStep = 0; hintFor = null; finished = false;
      clearFeedback();
      render();
      saveState();
    }

    function clearHighlights() {
      boardEl.querySelectorAll('.is-hinted, .is-wrong').forEach(e => e.classList.remove('is-hinted', 'is-wrong'));
    }

    /* ---------- Progressione dentro il livello ---------- */

  /* Si dice solo quando si sale: quando si scende, succede e basta. */
  const advanceLadder = () => lastMove === 'su' ? '<p>Il prossimo schema sarà un po\' più impegnativo.</p>' : '';

  /* ---------- Conclusione di uno schema ---------- */

    /* Una risposta da rivedere. */
    function wrongAnswer() { tally.errors++; saveState(); }

    /* Una prova cambiata senza concluderla, dopo averci lavorato, resta segnata come «lasciata». */
    function leaveProof() {
      LogicaLab.misure.lascia(tally);
      if (recorded || !LogicaLab.progress.touched(tally)) return;
      LogicaLab.session.leave({ app: APP_ID, appTitle: APP_TITLE, level: tally.level, hints: tally.hints, errors: tally.errors });
      LogicaLab.ladder.registra(APP_ID, puzzle.level, levelOf(puzzle.level).steps, tally, true);
    }

    function finish(solved) {
      finished = true;
      selected = null;
      if (!recorded) {
        recorded = true;
        LogicaLab.misure.fine(tally, solved);
        LogicaLab.progress.record(APP_ID, solved);
        sessionDone++;
        LogicaLab.session.record({ app: APP_ID, appTitle: APP_TITLE, level: levelOf(puzzle.level).name, solved: solved, helped: helped,
          hints: tally.hints, errors: tally.errors, solution: tally.solution });
        lastMove = LogicaLab.ladder.registra(APP_ID, puzzle.level, levelOf(puzzle.level).steps, tally);
      }
      updateProgress();
    }

    /* Dopo qualche sfida, un messaggio gentile: fermarsi va benissimo. */
    function pauseNote() {
      if (sessionDone > 0 && sessionDone % PAUSE_EVERY === 0) {
        return '<p>Hai fatto ' + sessionDone + ' prove: è un ottimo allenamento. Se ti va, puoi fermarti qui: ' +
               'quando torni ritrovi tutto com\'era.</p>';
      }
      return '';
    }

    /* ---------- Azioni ---------- */

    /* link = lo schema di un codice; senza, un numero a caso del passo giusto. */
    function newPuzzle(byUser, link) {
      LogicaLab.comparsa.ferma();
      leaveProof();
      puzzle = codice.prossimo(link);
      if (!puzzle) { setFeedback('info', 'Non sono riuscito a preparare lo schema. Riprova con «Cambia schema».'); return; }
      Annota.prova(puzzle, levelOf(puzzle.level).name);
      if (Annota.attiva) Annota.serve(Hashi.serveCollegamento(puzzle));
      applyNames();
      drawn = puzzle.given.slice();
      history = []; selected = null; finished = false; recorded = false; helped = false;
      tally = LogicaLab.progress.newTally(levelOf(puzzle.level).name);
      hintStep = 0; hintFor = null;
      clearFeedback();
      render();
      LogicaLab.misure.prova(APP_ID, puzzle, tally);
      saveState();
      setFeedback('info', 'Preparo il nuovo schema…');
      board.comparsa(!!byUser, () => { clearFeedback(); codice.mostraAvviso(); });      // il suono parte solo dopo un clic dell'utente
    }

    /* Si passa a uno schema nuovo («Cambia schema», grado): prima 1 secondo di vuoto (LogicaLab.pausa, nel nucleo). */
    function cambiaSchema() {
      LogicaLab.comparsa.ferma();
      board.svegliaSuono();
      LogicaLab.pausa(() => newPuzzle(true));
    }

    function restore() {
      const s = LogicaLab.progress.loadGame(APP_ID);
      if (!s || !s.puzzle || s.puzzle.v !== 1 || !s.puzzle.edges || !s.puzzle.given || !s.puzzle.hidden || !LEVELS.some(l => l.id === s.level) || s.puzzle.level !== s.level) return false;
      levelEl.value = s.level;
      puzzle = s.puzzle;
      Annota.riprendi(puzzle);
      applyNames();
      drawn = puzzle.edges.map((_, k) => puzzle.given[k] || (s.drawn || [])[k] || 0);
      history = s.history || [];
      finished = !!s.finished; recorded = !!s.recorded; helped = !!s.helped;
      tally = LogicaLab.progress.newTally(levelOf(s.level).name, s.tally);
      if (history.length) tally.moved = true;
      hintStep = s.hintStep || 0; hintFor = s.hintFor || null;
      render();
      if (finished) setFeedback('info', '<strong>Prova conclusa.</strong>' + FOUND);
      LogicaLab.misure.prova(APP_ID, puzzle, tally, { finished: finished, recorded: recorded });
      return true;
    }

    function checkBoard() {
      if (finished) return;
      selected = null;
      render();
      if (!drawn.some((m, k) => m > puzzle.given[k])) {
        Annota.nota('sbagliata', 'Ha chiesto il controllo senza aggiungere ponti.', 'Non sa da dove partire, o sta provando il pulsante?');
        setFeedback('hint', 'Non hai ancora aggiunto ponti. Cerca un\'isola con il numero che ti dica con certezza dove va almeno un ponte.');
        return;
      }
      const ck = Hashi.check(puzzle, drawn);
      if (Annota.attiva) Annota.controllo(puzzle, drawn, ck, nomeIsola);
      if (ck.solved) {
        Annota.nota('giusta', 'Controllo: schema completato.');
        Annota.fine('risolta');
        finish(true);
        render();
        const next = advanceLadder();
        saveState();
        setFeedback('ok', '<strong>Ottimo lavoro!</strong> Hai completato lo schema.' + FOUND + next + pauseNote());
        return;
      }
      Annota.nota('sbagliata', ck.wrong.length ? 'Controllo: ' + ck.wrong.length + (ck.wrong.length === 1 ? ' collegamento' : ' collegamenti') + ' da rivedere.' : 'Controllo: ciò che c\'è va bene, ma lo schema non è completo.',
        ck.wrong.length ? 'Ha fatto un conto sbagliato?' : 'Crede di aver finito: ha guardato tutte le isole?');
      wrongAnswer();
      if (ck.wrong.length) {
        ck.wrong.forEach(k => addClass('b' + k, 'is-wrong'));
        setFeedback('hint', '<p>Da rivedere (in arancione con «!»): in questo schema lì non ' +
          (ck.wrong.length === 1 && drawn[ck.wrong[0]] === 1 ? 'ci va nessun ponte.' : 'ci stanno tutti quei ponti.') + '</p>');
      } else {
        setFeedback('hint', 'Quello che hai tracciato va bene, ma lo schema non è ancora completo.');
      }
    }

    function giveHint() {
      if (finished) return;
      helped = true;
      tally.hints++;
      selected = null;
      render();
      const probe = Hashi.hint(puzzle, drawn, 1);
      if (probe.id !== hintFor) { hintFor = probe.id; hintStep = 0; }
      hintStep = Math.min(hintStep + 1, 3);
      const h = Hashi.hint(puzzle, drawn, hintStep);
      clearHighlights();
      if (h.island !== null) addClass('i' + h.island, 'is-hinted');
      if (h.edge !== null) addClass('b' + h.edge, 'is-hinted');
      Annota.aiuto(h.text);
      setFeedback('info', h.text);
      saveState();
    }

    /* Chiede conferma prima di mostrare la soluzione, per evitare clic involontari. */
    function askReveal() {
      if (finished) return;
      const yes = document.createElement('button');
      yes.type = 'button'; yes.className = 'btn'; yes.textContent = 'Sì, mostra la soluzione';
      const no = document.createElement('button');
      no.type = 'button'; no.className = 'btn btn--primary'; no.textContent = 'Continuo a provare';
      const d = LogicaLab.ui.dialog('Mostra la soluzione', 'Vuoi vedere la soluzione?', {
        spiega: 'Questo schema finisce qui: non conta come risolto e vedrai tutti i ponti al loro posto, con i numeri delle «?». ' +
                'Con «Ricomincia» potrai riprovarlo; se preferisci, continua a provare.',
        pulsanti: [yes, no], primo: no, conferma: true
      });
      no.addEventListener('click', () => d.close());
      yes.addEventListener('click', () => { d.close(); reveal(); });
    }

    function reveal() {
      if (finished) return;
      LogicaLab.actions.solution(true);
      helped = true;
      tally.solution = true;
      Annota.nota('soluzione', 'Ha chiesto di vedere la soluzione.', 'Rinuncia, o vuole capire?');
      Annota.fine('soluzione mostrata');
      drawn = puzzle.solution.slice();
      finish(false);
      render();
      saveState();
      setFeedback('info feedback--fine', '<strong>Ecco la soluzione.</strong>' + FOUND +
        '<p>Se vuoi, prova con un nuovo schema.</p>');
    }

    /* ---------- Avvio ---------- */

    LEVELS.forEach(l => {
      const opt = document.createElement('option');
      opt.value = l.id;
      opt.textContent = l.name;
      levelEl.appendChild(opt);
    });
    
    function showGeneralRules() {
      const box = document.createElement('div');
      box.className = 'rules-panel stack';
      box.innerHTML =
        '<ul>' +
          '<li>il <strong>numero</strong> di un\'isola dice quanti ponti partono da lei (un ponte doppio conta due);</li>' +
          '<li>da ogni isola parte <strong>almeno un ponte</strong>;</li>' +
          '<li>i ponti sono linee <strong>dritte</strong>, in orizzontale o in verticale, e vanno da un\'isola alla prima isola che incontrano;</li>' +
          '<li>tra due isole ci può essere <strong>un ponte o un ponte doppio</strong>, mai tre;</li>' +
          '<li>i ponti <strong>non si incrociano</strong>;</li>' +
          '<li>alla fine tutte le isole formano <strong>un unico gruppo</strong>.</li>' +
        '</ul>' +
        '<p><strong>In questo allenamento</strong> alcuni ponti sono già disegnati: sono giusti e completi, e su quei collegamenti ' +
        'non se ne aggiungono. Al posto di alcuni numeri c\'è una «?»: si scopre completando i ponti.</p>';
      LogicaLab.ui.dialog('Regole dell\'Hashi', box, {
        spiega: 'L\'Hashi (detto anche «Ponti») si gioca su una griglia con delle isole numerate. Le isole si collegano con dei ponti così:'
      });
    }

    board.bind({
      activate: activate,
      pick: (x, y) => puzzle ? Hashi.pick(puzzle, drawn, x, y) : null,
      size: () => puzzle ? puzzle.n : 0,
      active: () => !finished && !LogicaLab.comparsa.inCorso()
    });

    $('#btn-new').addEventListener('click', cambiaSchema);
    levelEl.addEventListener('change', cambiaSchema);
    $('#btn-undo').addEventListener('click', undo);
    $('#btn-restart').addEventListener('click', restart);
    $('#btn-check').addEventListener('click', checkBoard);
    $('#btn-hint').addEventListener('click', giveHint);
    $('#btn-reveal').addEventListener('click', askReveal);
    $('#btn-rules').addEventListener('click', showGeneralRules);

    LogicaLab.session.mountPanel($('#pane-ses'));
    document.addEventListener('logicalab:session', updateProgress);
    document.addEventListener('logicalab:settings', e => {
      if (e.detail.id === 'coords' && puzzle) { applyNames(); render(); }
    });

    updateProgress();
    Annota.prepara(APP_ID);
    codice.avvia();                  // la partita salvata, o lo schema del link
})();
