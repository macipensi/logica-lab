/* Logica Lab – interfaccia comune delle app Hashi «trova gli errori» (un solo ponte, due ponti).
   Con un solo ponte lo schema è completo e si segna cosa viola le regole. Con due ponti (motore con `correzioni`,
   hashi-errori-ponti.js) si dice come correggere: numero sbagliato, linea di troppo, linea mancante da disegnare.
   La generazione, il controllo e gli aiuti stanno nel motore (shared/js/hashi.js, configurato dal puzzles.js
   di ogni app); i progressi in shared/js/progress.js, la sessione e il certificato in session.js e certificate.js.
   Gli stili stanno in shared/css/hashi.css.

   Uso, nel app.js di ogni app Hashi:
       LogicaLab.hashiApp.start({ appId: 'hashi-errori', title: 'Hashi: trova gli errori', engine: Hashi });

   Il LIVELLO decide quanti errori al massimo ci sono; il PASSO è la progressione dentro il livello
   (schema più grande, errori più sottili, più tipi): avanza da solo ogni volta che si conclude uno schema,
   senza mai tornare indietro. */
window.LogicaLab = window.LogicaLab || {};

LogicaLab.hashiApp = (function () {
  'use strict';

  function start(cfg) {

    const APP_ID = cfg.appId;
    const APP_TITLE = cfg.title;
    const Annota = LogicaLab.hashiAnnota;     // pannello del docente (?annota): senza, non fa nulla
    const Hashi = cfg.engine;                 // il motore (puzzles.js dell'app, creato da shared/js/hashi.js)
    const MAXM = Hashi.maxBridges;            // massimo di ponti tra due isole: 1 o 2
    const PONTI = !!Hashi.correzioni;         // errori sui ponti: si disegna e si corregge
    const VERSIONE = PONTI ? 2 : 1;           // forma dello schema salvato

    // Livelli con gli stessi nomi (non giudicanti) delle altre app, tutti sbloccati fin dall'inizio.
    const LEVELS = Hashi.LEVEL_ORDER.map(id => ({
      id: id, name: Hashi.LEVELS[id].name, errors: Hashi.LEVELS[id].errors, steps: Hashi.LEVELS[id].steps.length
    }));
    const P_VALID = { rara: 0.12, media: 0.25, frequente: 0.4 };   // quanti schemi sono già corretti (come Star Battle)
    const PAUSE_EVERY = 5;                                          // messaggio gentile ogni 5 schemi

    // Impostazioni locali (scheda "Solo per questa app" del pannello Impostazioni)
    LogicaLab.settings.registerLocal(APP_ID, [
      LogicaLab.coords.field,
      { id: 'correctFreq', label: 'Quanto spesso lo schema è già corretto', type: 'select', default: 'media',
        options: [['rara', 'Raramente'], ['media', 'A volte'], ['frequente', 'Spesso']] },
      { id: 'openEffect', label: 'Effetto quando appare un nuovo schema', type: 'select', default: 'si',
        options: [['si', 'Dissolvenza'], ['no', 'Nessun effetto']] },
      { id: 'sounds', label: 'Suono leggero durante l\'effetto', type: 'checkbox', default: false }
    ]);

    const $ = sel => document.querySelector(sel);
    const boardEl = $('#board');
    const feedbackEl = $('#feedback');
    const levelEl = $('#level');
    const timerEl = $('#timer');
    const statusEl = $('#status');
    const splitBtn = $('#btn-split');
    const emptyEl = $('#side-empty');
    const gameEl = $('.game-col');
    const paneSes = $('#pane-ses');

    let puzzle = null;
    let result = null;          // esito di Hashi.evaluate
    let marks = new Set();      // chiavi segnate dall'utente: 'i3' (isola), 'b5' (ponte), 'split'
    let history = [];           // ordine delle segnalazioni, per «Annulla»
    let appunti = new Set();    // solo PONTI: «per me è giusto» su isole e ponti; non si valutano
    let posti = [];             // solo PONTI: i ponti disegnati e le coppie vuote, nell'ordine della tavola ('b<k>')
    let finished = false;       // schema già concluso (risolto o rivelato)
    let recorded = false;       // progressi già registrati per questo schema
    let hintStep = 0, hintFor = null;
    let helped = false;         // in questo schema è stato usato «Aiuto» o la soluzione (per il livello suggerito)
    let tally = LogicaLab.progress.newTally('');   // conto della prova in corso (vedi progress.js)
    let elapsed = 0;            // secondi passati su questo schema
    let sessionDone = 0;        // schemi conclusi in questa visita
  let lastMove = null;        // come si è mosso il passo dopo l'ultima prova (ladder.js)

    const levelOf = id => LEVELS.find(l => l.id === id) || LEVELS[0];

    /* Il codice dello schema e il link ?schema=g3-4321 (shared/js/codice-schema.js) */
    const Codice = LogicaLab.codiceSchema;
    const codice = Codice.crea({
      appId: APP_ID, livelli: LEVELS, levelEl: levelEl,
      quantiCorretti: () => P_VALID[LogicaLab.settings.getLocal(APP_ID, 'correctFreq')] || P_VALID.media,
      genera: (l, passo, seme, corretto) => Hashi.generate(l.id, passo, seme, corretto),
      puzzle: () => puzzle, restore: () => restore(), nuovo: link => newPuzzle(false, link),
      avvisa: t => setFeedback('info', t), occupato: () => LogicaLab.comparsa.inCorso()
    });

    /* ---------- Coordinate (shared/js/coords.js) ---------- */

    const styleNow = () => LogicaLab.coords.styleOf(APP_ID);
    /* Imposta i nomi delle celle usati nei testi, secondo l'impostazione «Coordinate». */
    function applyNames() {
      if (puzzle) Hashi.setNames(LogicaLab.coords.names(LogicaLab.coords.textStyle(APP_ID), puzzle.n));
    }

    /* ---------- Interfaccia ---------- */


    function setFeedback(kind, html) {
      feedbackEl.className = 'feedback feedback--' + kind;
      feedbackEl.innerHTML = html;
      feedbackEl.hidden = false;
      emptyEl.hidden = true;
    }
    function clearFeedback() { feedbackEl.hidden = true; feedbackEl.innerHTML = ''; emptyEl.hidden = false; }

    /* Riga di riepilogo della sessione (nel pannello a destra): vedi session-ui.js. */
    function updateProgress() { LogicaLab.sessionUI.renderLine($('#progress')); }

    function fmtTime(s) {
      return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
    }

    const bucketOf = () => levelEl.value + '-' + ((puzzle ? puzzle.step : 0) + 1);

    /* Il tempo è nascosto di default: si vede solo se lo attivi nelle Impostazioni.
       Si confronta solo con il tuo record (per livello e passo). */
    function updateTimer() {
      const show = LogicaLab.settings.getGlobal('showTimer');
      timerEl.hidden = !show;
      if (!show) return;
      const best = (LogicaLab.progress.get(APP_ID).best || {})[bucketOf()];
      timerEl.textContent = '⏱ ' + fmtTime(elapsed) + (best != null ? ' · il tuo record: ' + fmtTime(best) : '');
    }

    function updateStatus() {
      if (!puzzle) return;
      const lvl = levelOf(puzzle.level);
      // Due righe: l'intervallo comprende «zero errori», come il pulsante
      statusEl.classList.add('status-line--intervallo');
      statusEl.innerHTML = 'Il numero di errori da trovare<br>è compreso tra: zero errori e ' +
        lvl.errors + (lvl.errors === 1 ? '&nbsp;errore' : '&nbsp;errori');
      // «Isole non collegate» compare solo dove questo tipo di errore può esserci
      const kinds = Hashi.LEVELS[puzzle.level].steps[puzzle.step].kinds;
      splitBtn.hidden = PONTI || !kinds.includes('gruppi');
      splitBtn.setAttribute('aria-pressed', marks.has('split') ? 'true' : 'false');
    }

    /* Salvataggio continuo: si può chiudere la pagina e riprendere dopo. */
    function saveState() {
      LogicaLab.misure.conto(tally);
      Annota.conto(tally);
      if (history.length) tally.moved = true;
      LogicaLab.progress.saveGame(APP_ID, {
        level: levelEl.value, puzzle: puzzle, marks: [...marks], history: history, appunti: [...appunti],
        finished: finished, recorded: recorded, helped: helped, tally: tally, hintStep: hintStep, hintFor: hintFor,
        elapsed: elapsed
      });
    }

    /* ---------- Disegno dello schema (shared/js/hashi-board.js) ---------- */

    const board = LogicaLab.hashiBoard.create({ appId: APP_ID, boardEl: boardEl });

    function render() {
      Codice.mostra(puzzle);
      if (PONTI) {
        posti = Hashi.posti(puzzle);
        board.render({ n: puzzle.n, islands: puzzle.islands, bridges: posti }, styleNow());
        posti.forEach(q => dipingi(q.base));
        marks.forEach(k => dipingi(Hashi.baseDi(k)));
        appunti.forEach(base => board.appunto(chiaveTavola(base), true));
        return;
      }
      board.render(puzzle, styleNow(), { crossings: Hashi.crossings(puzzle) });
      marks.forEach(k => paint(k, true));
    }

    /* ---------- Solo PONTI: dalla tavola ai segni ---------- */

    /* La tavola chiama i ponti 'b<k>'; i segni usano le isole ai capi ('p2-5'), che non cambiano. */
    const baseDaTavola = key => key[0] === 'b' ? posti[Number(key.slice(1))].base : key;
    const chiaveTavola = base => base[0] === 'p' ? 'b' + posti.findIndex(q => q.base === base) : base;
    const segniSu = base => [...marks].filter(k => Hashi.baseDi(k) === base);

    function nomiIsole() {
      const nm = LogicaLab.coords.names(LogicaLab.coords.textStyle(APP_ID), puzzle.n);
      return i => nm.cellText(puzzle.islands[i].r, puzzle.islands[i].c) + ' (' + puzzle.islands[i].num + ')';
    }

    /* Aspetto e descrizione di un elemento secondo i segni. */
    function dipingi(base) {
      const key = chiaveTavola(base), g = boardEl.querySelector('[data-key="' + key + '"]');
      if (!g) return;
      const stato = Hashi.statoDi([...marks], base), on = base[0] === 'i' ? marks.has(base) : !!stato;
      g.classList.toggle('marked', on);
      g.setAttribute('aria-pressed', on ? 'true' : 'false');
      const nota = appunti.has(base) ? ', il tuo appunto: giusto' : '';
      const isola = nomiIsole();
      if (base[0] === 'i') {
        board.etichetta(key, 'Isola ' + isola(Number(base.slice(1))) + (on ? ', segnata: numero sbagliato' : '') + nota);
        return;
      }
      const q = posti[Number(key.slice(1))];
      board.disegna(Number(key.slice(1)), stato === 'add');
      const cosa = q.m === 0 ? 'nessun ponte' : q.m === 1 ? 'ponte' : q.m === 2 ? 'ponte doppio' : 'ponte triplo';
      board.etichetta(key, 'Tra ' + isola(q.a) + ' e ' + isola(q.b) + ': ' + cosa +
        (stato === 'err' ? ', segnato di troppo' : stato === 'add' ? ', linea aggiunta da te' : '') + nota);
    }

    /* Mette (o toglie, con '') il segno su un elemento. */
    function metti(base, segno) {
      segniSu(base).forEach(k => marks.delete(k));
      if (segno) marks.add(segno);
      dipingi(base);
    }

    /* Appunto: tasto destro, pressione lunga o tasto A. Non conta e non si annulla con «Annulla». */
    function annota(key) {
      if (finished || LogicaLab.comparsa.inCorso()) return;
      const base = baseDaTavola(key);
      if (appunti.has(base)) appunti.delete(base); else appunti.add(base);
      board.appunto(key, appunti.has(base));
      dipingi(base);
      if (Annota.attiva) Annota.nota('appunto', (appunti.has(base) ? 'Ha preso un appunto «giusto»: ' : 'Ha tolto l\'appunto: ') + nomeDi(base) + '.', 'Sta escludendo ciò che ha già controllato?');
      saveState();
    }

    /* Segna o toglie il segno dall'aspetto di un elemento. */
    function paint(key, on) {
      if (key === 'split') { splitBtn.setAttribute('aria-pressed', on ? 'true' : 'false'); return; }
      const g = boardEl.querySelector('[data-key="' + key + '"]');
      if (!g) return;
      g.classList.toggle('marked', on);
      g.setAttribute('aria-pressed', on ? 'true' : 'false');
    }

    function setMark(key, on) {
      if (on) marks.add(key); else marks.delete(key);
      paint(key, on);
    }

    function toggleMark(key) {
      if (finished || LogicaLab.comparsa.inCorso()) return;
      if (PONTI) {
        const base = baseDaTavola(key), prima = segniSu(base)[0] || '', dopo = Hashi.prossimo(puzzle, base, [...marks]);
        if (dopo === prima) return;
        metti(base, dopo);
        history.push({ base: base, via: prima });
        annotaSegno(dopo || prima);
      } else {
        setMark(key, !marks.has(key));
        history.push(key);
        annotaSegno(key);
      }
      LogicaLab.misure.mossa();
      saveState();
    }

    /* Per il registro del docente: che cosa è stato segnato e se lì c'è davvero un errore. */
    function nomeDi(key) {
      if (key === 'split') return '«Isole non collegate»';
      if (PONTI) {
        const isola = nomiIsole(), base = Hashi.baseDi(key), stato = key.split(':')[1];
        if (base[0] === 'i') return 'l\'isola ' + isola(Number(base.slice(1)));
        const [a, b] = base.slice(1).split('-').map(Number);
        return (stato === 'add' ? 'una linea aggiunta' : stato === 'err' ? 'una linea di troppo' : 'il ponte') + ' tra ' + isola(a) + ' e ' + isola(b);
      }
      const nm = LogicaLab.coords.names(LogicaLab.coords.textStyle(APP_ID), puzzle.n);
      const isola = i => nm.cellText(puzzle.islands[i].r, puzzle.islands[i].c) + ' (' + puzzle.islands[i].num + ')';
      if (key[0] === 'x') {
        const q = Hashi.crossings(puzzle).find(x => x.key === key);
        return 'l\'incrocio vicino a ' + nm.cellText(Math.round(q.y - 0.5), Math.round(q.x - 0.5));
      }
      if (key[0] === 'i') return 'l\'isola ' + isola(Number(key.slice(1)));
      const b = puzzle.bridges[Number(key.slice(1))];
      return 'il ponte tra ' + isola(b.a) + ' e ' + isola(b.b);
    }
    function annotaSegno(key) {
      if (!Annota.attiva) return;
      Annota.segno(nomeDi(key), marks.has(key), result.problems.some(p => p.elements.includes(key)));
    }

    /* Annulla l'ultima segnalazione (nessuna conseguenza). */
    function undo() {
      if (finished || history.length === 0) return;
      LogicaLab.misure.annulla();
      if (PONTI) {
        const passo = history.pop(), tolto = segniSu(passo.base)[0] || '';
        metti(passo.base, passo.via);
        if (Annota.attiva) Annota.nota('annulla', 'Ha annullato: ' + (passo.via ? 'torna il segno: ' : 'via il segno: ') + nomeDi(passo.via || tolto) + '.', 'Ci ha ripensato?');
      } else {
        const key = history.pop();
        setMark(key, !marks.has(key));
        if (Annota.attiva) Annota.nota('annulla', 'Ha annullato: ' + (marks.has(key) ? 'torna il segno: ' : 'via il segno: ') + nomeDi(key) + '.', 'Ci ha ripensato?');
      }
      saveState();
    }

    /* Ricomincia lo stesso schema da capo. */
    function restart() {
      LogicaLab.misure.ricomincia();
      Annota.nota('ricomincia', 'Ha premuto «Ricomincia»: via ' + (marks.size === 1 ? '1 segno' : marks.size + ' segni') + '.', 'Vuole ripartire da capo?');
      marks.clear(); history = []; appunti.clear(); hintStep = 0; hintFor = null; elapsed = 0;
      finished = false;
      clearFeedback();
      render();
      updateStatus();
      updateTimer();
      saveState();
    }

    /* ---------- Evidenziazioni (errori spiegati, aiuti, gruppi) ---------- */

    function clearHinted() {
      boardEl.querySelectorAll('.is-hinted').forEach(e => e.classList.remove('is-hinted'));
      splitBtn.classList.remove('is-hinted');
    }

    function clearGroups() {
      boardEl.querySelectorAll('.island').forEach(g => {
        g.setAttribute('class', g.getAttribute('class').replace(/\bgrp\d\b/g, '').replace(/\s+/g, ' ').trim());
        g.querySelector('.letter').textContent = '';
      });
    }

    /* Due (o tre) gruppi separati: colore e lettera, così il colore non è l'unico indizio. */
    function showGroups() {
      if (!result.groups) return;
      clearGroups();
      result.groups.forEach((gr, i) => {
        const g = boardEl.querySelector('[data-key="i' + i + '"]');
        if (!g) return;
        g.classList.add('grp' + Math.min(gr, 2));
        g.querySelector('.letter').textContent = String.fromCharCode(65 + gr);
      });
    }

    function highlightWrong() {
      if (PONTI) {
        result.problems.forEach(pr => {
          const f = pr.fix, base = Hashi.baseDi(pr.elements[0]), key = chiaveTavola(base);
          const g = boardEl.querySelector('[data-key="' + key + '"]');
          if (!g) return;
          if (f.t === 'aggiungi') board.disegna(Number(key.slice(1)), true);
          g.classList.add('is-wrong');
          if (f.t === 'numero') board.isoletta(f.i, f.num);
        });
        return;
      }
      result.problems.forEach(pr => pr.elements.forEach(k => {
        const g = boardEl.querySelector('[data-key="' + k + '"]');
        if (g) g.classList.add('is-wrong');
      }));
      showGroups();
    }

    function reasonsHtml() {
      return '<ul>' + result.problems.map(r => '<li>' + r.text + '</li>').join('') + '</ul>';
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

    /* Restituisce true se è il tuo nuovo tempo migliore. */
    function finish(solved) {
      finished = true;
      let newBest = false;
      if (!recorded) {
        recorded = true;
        LogicaLab.misure.fine(tally, solved);
        const r = LogicaLab.progress.record(APP_ID, solved, elapsed, bucketOf());
        newBest = r.newBest;
        sessionDone++;
        LogicaLab.session.record({ app: APP_ID, appTitle: APP_TITLE, level: levelOf(puzzle.level).name, solved: solved, helped: helped,
        hints: tally.hints, errors: tally.errors, solution: tally.solution });
      lastMove = LogicaLab.ladder.registra(APP_ID, puzzle.level, levelOf(puzzle.level).steps, tally);
      }
      updateProgress();
      updateTimer();
      return newBest;
    }

    /* Dopo qualche sfida, un messaggio gentile: fermarsi va benissimo. */
    function pauseNote() {
      if (sessionDone > 0 && sessionDone % PAUSE_EVERY === 0) {
        return '<p>Hai fatto ' + sessionDone + ' prove: è un ottimo allenamento. Se ti va, puoi fermarti qui: ' +
               'quando torni ritrovi tutto com\'era.</p>';
      }
      return '';
    }

    function recordNote(newBest) {
      return newBest && LogicaLab.settings.getGlobal('showTimer')
        ? '<p>È il tuo tempo migliore finora.</p>' : '';
    }

    /* ---------- Azioni ---------- */

    /* link = lo schema di un codice; senza, un numero a caso del passo giusto. */
    function newPuzzle(byUser, link) {
      LogicaLab.comparsa.ferma();
      leaveProof();                    // prima del nuovo passo: la prova di prima era a metà?
      puzzle = codice.prossimo(link);
      if (!puzzle) { setFeedback('info', 'Non sono riuscito a preparare lo schema. Riprova con «Cambia schema».'); return; }
      Annota.prova(puzzle, levelOf(puzzle.level).name);
      applyNames();
      result = Hashi.evaluate(puzzle);
      marks = new Set();
      history = [];
      appunti = new Set();
      finished = false;
      tally = LogicaLab.progress.newTally(levelOf(puzzle.level).name);
      recorded = false; helped = false;
      hintStep = 0; hintFor = null;
      elapsed = 0;
      clearFeedback();
      render();
      updateStatus();
      updateTimer();
      LogicaLab.misure.prova(APP_ID, puzzle, tally, { valid: result.valid });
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

    /* Riprende lo schema lasciato a metà (se c'è). Restituisce true se l'ha ripreso. */
    function restore() {
      const s = LogicaLab.progress.loadGame(APP_ID);
      if (!s || !s.puzzle || s.puzzle.v !== VERSIONE || !s.puzzle.islands || !LEVELS.some(l => l.id === s.level) || s.puzzle.level !== s.level) return false;
      levelEl.value = s.level;
      puzzle = s.puzzle;
      Annota.riprendi(puzzle);
      applyNames();
      result = Hashi.evaluate(puzzle);
      marks = new Set(s.marks || []);
      history = s.history || [];
      appunti = new Set(s.appunti || []);
      finished = !!s.finished;
      recorded = !!s.recorded; helped = !!s.helped;
      tally = LogicaLab.progress.newTally(levelOf(s.level).name, s.tally);
      if (s.history && s.history.length) tally.moved = true;
      hintStep = s.hintStep || 0;
      hintFor = s.hintFor || null;
      elapsed = s.elapsed || 0;
      render();
      updateStatus();
      if (finished && !result.valid) highlightWrong();
      updateTimer();
      LogicaLab.misure.prova(APP_ID, puzzle, tally, { valid: result.valid, finished: finished, recorded: recorded });
      return true;
    }

    function checkMarks() {
      if (finished) return;
      const ck = Hashi.check(puzzle, [...marks]);
      if (ck.valid) {
        if (marks.size === 0) { Annota.nota('sbagliata', 'Ha chiesto il controllo senza segni; lo schema è corretto.', 'Intendeva «zero errori»?'); setFeedback('hint', 'Non hai segnato nulla. Se pensi che lo schema sia giusto, premi «zero errori».'); return; }
        Annota.nota('sbagliata', 'Ha chiesto il controllo, ma lo schema è corretto.', 'Vede un errore dove non c\'è: quale regola ha in mente?');
        wrongAnswer();
        setFeedback('hint', 'Non ancora: in questo schema tutto rispetta le regole. Proviamo a ricontrollare con calma, isola per isola.');
        return;
      }
      if (marks.size === 0) {
        Annota.nota('sbagliata', 'Ha chiesto il controllo senza segni.', 'Non sa da dove partire, o sta provando il pulsante?');
        setFeedback('hint', PONTI ? 'Non hai ancora segnato nulla. Tocca un numero sbagliato, un ponte di troppo o il posto dove ne manca uno.'
                                  : 'Non hai ancora segnato nulla. Tocca le isole o i ponti che secondo te violano una regola.');
        return;
      }
      if (ck.solved) {
        highlightWrong();
        Annota.nota('giusta', 'Controllo: ha trovato tutti gli errori.');
        Annota.fine('risolta');
        const nb = finish(true);
        const next = advanceLadder();
        saveState();
        setFeedback('ok', '<strong>Ottimo lavoro!</strong> Hai trovato tutti gli errori.' + reasonsHtml() + recordNote(nb) + next + pauseNote());
      } else if (ck.extra.length === 0) {
        Annota.nota('sbagliata', 'Controllo: i segni sono giusti, ma manca ancora qualcosa.', 'Ha smesso di cercare dopo il primo errore?');
        wrongAnswer();
        setFeedback('hint', PONTI
          ? 'Quello che hai segnato va bene, ma manca ancora qualcosa. Controlla le altre isole: numeri, ponti di troppo o mancanti, incroci, collegamenti.'
          : 'Quello che hai segnato va davvero rivisto, ma manca ancora qualcosa. Prova a controllare un\'altra regola: numeri, ponti dritti, incroci, ponti doppi, collegamenti.');
      } else {
        Annota.nota('sbagliata', 'Controllo: tra i segni c\'è qualcosa che rispetta le regole.', 'Ha segnato per tentativi?');
        wrongAnswer();
        if (PONTI) {
          setFeedback('hint', Hashi.dueNumeri(puzzle, ck.extra)
            ? 'Vale la correzione con meno modifiche: prima di cambiare due numeri, guarda se basta correggere un ponte.'
            : 'Qualcosa di ciò che hai segnato non va. Controlla isola per isola, contando le linee. Se vuoi, usa «Fornisci aiuto».');
          return;
        }
        setFeedback('hint', 'Qualcosa di ciò che hai segnato rispetta in realtà le regole. Proviamo un altro modo: controlla isola per isola, contando i ponti. Se vuoi, usa «Fornisci aiuto».' +
          (ck.extra.some(k => Hashi.onCrossing(puzzle, k)) ? ' Un incrocio si segna toccando il punto in cui i ponti si attraversano.' : ''));
      }
    }

    function claimNoErrors() {
      if (finished) return;
      if (result.valid) {
        Annota.nota('giusta', 'Ha risposto «zero errori»: giusto.');
        Annota.fine('risolta');
        const nb = finish(true);
        const next = advanceLadder();
        saveState();
        setFeedback('ok', '<strong>Esatto!</strong> Questo schema è corretto: ogni isola ha i suoi ponti, i ponti sono dritti, non si incrociano, ' +
                          'tra due isole ce n\'è al massimo ' + (MAXM === 1 ? 'uno' : 'due') + ' e tutte le isole sono collegate.' + recordNote(nb) + next + pauseNote());
      } else {
        Annota.nota('sbagliata', 'Ha risposto «zero errori», ma un errore c\'è.', 'Ha controllato tutte le regole, o solo i numeri?');
        wrongAnswer();
        setFeedback('hint', 'Non ancora: in questo schema c\'è almeno un errore. Riprova a controllare con calma, oppure chiedi un aiuto.');
      }
    }

    /* Tre livelli di aiuto, ognuno più esplicito del precedente (la logica è in puzzles.js).
       Nessuna penalità: chiedere aiuto è una strategia normale. Quando il tema dell'aiuto cambia, si riparte dal primo. */
    function giveHint() {
      if (finished) return;
      helped = true;
      tally.hints++;
      const probe = Hashi.hint(puzzle, [...marks], 1);
      if (probe.id !== hintFor) { hintFor = probe.id; hintStep = 0; }
      hintStep = Math.min(hintStep + 1, 3);
      const h = Hashi.hint(puzzle, [...marks], hintStep);
      clearHinted();
      if (h.target === 'split') { splitBtn.classList.add('is-hinted'); showGroups(); }
      else if (h.target) {
        const g = boardEl.querySelector('[data-key="' + (PONTI ? chiaveTavola(Hashi.baseDi(h.target)) : h.target) + '"]');
        if (g) g.classList.add('is-hinted');
      }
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
        spiega: 'Questo schema finisce qui: non conta come risolto e i tuoi tentativi non vengono mostrati. ' +
                'Con «Ricomincia» potrai riprovarlo; se preferisci, continua a provare.',
        pulsanti: [yes, no], primo: no, conferma: true
      });
      no.addEventListener('click', () => d.close());
      yes.addEventListener('click', () => { d.close(); reveal(); });
    }

    function reveal() {
      if (finished) return;
      LogicaLab.actions.solution(true);      // cornice «Soluzione» (shared/js/actions-zone.js)
      helped = true;
      tally.solution = true;
      Annota.nota('soluzione', 'Ha chiesto di vedere la soluzione.', 'Rinuncia, o vuole capire?');
      Annota.fine('soluzione mostrata');
      finish(false);
      clearHinted();
      saveState();
      if (result.valid) {
        setFeedback('info feedback--fine', 'Questo schema era corretto: nessuna regola viene violata.');
      } else {
        highlightWrong();
        setFeedback('info feedback--fine', '<strong>' + (PONTI ? 'Ecco le correzioni' : 'Ecco gli errori') + '</strong> (in arancione):' + reasonsHtml() + '<p>Se vuoi, prova con un nuovo schema.</p>');
      }
    }

    /* ---------- Avvio ---------- */

    LEVELS.forEach(l => {
      const opt = document.createElement('option');
      opt.value = l.id;
      opt.textContent = l.name;
      levelEl.appendChild(opt);
    });

    /* Regole generali del gioco (il pulsante nel pannello a sinistra) */
    function showGeneralRules() {
      const box = document.createElement('div');
      box.className = 'rules-panel stack';
      box.innerHTML =
        '<ul>' +
          '<li>il <strong>numero</strong> di un\'isola dice quanti ponti partono da lei' + (MAXM === 1 ? '' : ' (un ponte doppio conta due)') + ';</li>' +
          '<li>i ponti sono linee <strong>dritte</strong>, in orizzontale o in verticale, e vanno da un\'isola alla prima isola che incontrano;</li>' +
          (MAXM === 1
            ? '<li>in questa versione tra due isole c\'è <strong>un solo ponte</strong>, mai due;</li>'
            : '<li>tra due isole ci può essere <strong>un ponte o un ponte doppio</strong>, mai tre;</li>') +
          '<li>i ponti <strong>non si incrociano</strong>;</li>' +
          '<li>tutte le isole devono formare <strong>un unico gruppo</strong>: da ogni isola si arriva a tutte le altre seguendo i ponti.</li>' +
        '</ul>' +
        (PONTI
          ? '<p>In questo allenamento lo schema è da correggere. Uno sbaglio può essere un numero, un ponte di troppo o un ponte mancante: ' +
            'se non torna una sola isola è il numero, se non tornano le due isole ai capi è il ponte. Vale la correzione con meno modifiche.</p>'
          : '<p>In questo allenamento i ponti sono già disegnati: tocca a te scoprire se qualcosa viola una regola. ') +
        (PONTI ? '<p>' : '') +
        'Nei gradi di difficoltà più semplici le isole sono sempre tutte collegate; più avanti può capitare che formino gruppi separati.</p>';
      LogicaLab.ui.dialog('Regole dell\'Hashi', box, {
        spiega: 'L\'Hashi (detto anche «Ponti») si gioca su una griglia con delle isole numerate. Le isole si collegano con dei ponti così:'
      });
    }

    board.bind({
      activate: toggleMark,
      pick: (x, y) => {
        if (!puzzle) return null;
        if (!PONTI) return Hashi.pick(puzzle, x, y);
        const base = Hashi.pick(puzzle, x, y, [...marks]);
        return base && chiaveTavola(base);
      },
      annota: PONTI ? annota : null,
      size: () => puzzle ? puzzle.n : 0,
      active: () => !finished && !LogicaLab.comparsa.inCorso()
    });

    $('#btn-new').addEventListener('click', cambiaSchema);
    levelEl.addEventListener('change', cambiaSchema);
    splitBtn.addEventListener('click', () => toggleMark('split'));
    $('#btn-undo').addEventListener('click', undo);
    $('#btn-restart').addEventListener('click', restart);
    $('#btn-check').addEventListener('click', checkMarks);
    $('#btn-none').addEventListener('click', claimNoErrors);
    $('#btn-hint').addEventListener('click', giveHint);
    $('#btn-reveal').addEventListener('click', askReveal);
    $('#btn-rules').addEventListener('click', showGeneralRules);

    // Fascia di destra: schede e pannello della sessione
    LogicaLab.session.mountPanel(paneSes);
    document.addEventListener('logicalab:session', updateProgress);

    // Quando cambiano le impostazioni, l'app si aggiorna subito.
    document.addEventListener('logicalab:settings', e => {
      if (e.detail.id === 'showTimer') updateTimer();
      if (e.detail.id === 'coords' && puzzle) {                  // i testi cambiano nome alle celle
        applyNames();
        result = Hashi.evaluate(puzzle);
        render();
        if (finished && !result.valid) highlightWrong();
      }
    });

    // Il tempo scorre solo quando la pagina è visibile e lo schema non è concluso.
    setInterval(() => {
      if (finished || LogicaLab.comparsa.inCorso() || document.hidden || !puzzle || LogicaLab.pausa.inCorso()) return;
      elapsed++;
      updateTimer();
      if (elapsed % 10 === 0) saveState();
    }, 1000);

    updateProgress();
    Annota.prepara(APP_ID);
    codice.avvia();                  // la partita salvata, o lo schema del link
  }

  return { start: start };
})();
