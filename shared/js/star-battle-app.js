/* Logica Lab – parte comune delle app Star Battle («trova gli errori», «le ultime stelle»).
   Qui stanno: disegno di regioni e stelle, partita salvata, «Annulla», «Ricomincia», conteggio degli aiuti,
   conclusione di uno schema, comparsa di uno schema nuovo, soluzione, regole e tempo.
   Ogni app tiene in app.js ciò che è suo: i segni sullo schema, i controlli, i testi degli aiuti.
   Il generatore resta nel puzzles.js di ogni app (window.StarBattle). Gli stili comuni stanno in shared/css/star-battle.css.

   Uso, nel app.js di un'app Star Battle:
       const S = LogicaLab.starBattleApp.crea({ appId, title, livelli, … });   // vedi sotto le voci di cfg
       …
       S.avvia();

   Lo stato della prova è in S.stato: { puzzle, history, finished, recorded, helped, tally, hintStep, elapsed }.

   Voci di cfg:
     appId, title, livelli          (ogni livello ha id, name, sizes: un lato per ogni passo, ladder.js)
     impostazioni                   campi locali propri dell'app, tra «Coordinate» e l'effetto di comparsa
     codice                         voci per codice-schema.js (genera e, se serve, corretto e quantiCorretti)
     regole                         l'ultimo paragrafo delle «Regole dello Star Battle»
     azzera()                       toglie segni ed evidenziazioni (schema nuovo e «Ricomincia»)
     nuovoSchema()                  solo per uno schema nuovo, dopo azzera()
     disegna()                      ridisegna lo schema e ciò che lo accompagna
     salva()                        { segni, history } da mettere nella partita salvata
     valida(partita)                facoltativa: la partita salvata si può riprendere?
     riprendi(partita)              rimette i segni e disegna
     annulla(mossa)                 disfa la mossa tolta da history
     ricomincia()                   facoltativa: prima di azzerare, con «Ricomincia»
     soluzione()                    scrive la soluzione sullo schema e il messaggio
     impostazione(id)               un'impostazione è cambiata */
window.LogicaLab = window.LogicaLab || {};

LogicaLab.starBattleApp = (function () {
  'use strict';

  function crea(cfg) {

    const APP_ID = cfg.appId;
    const APP_TITLE = cfg.title;
    const LEVELS = cfg.livelli;
    const PAUSE_EVERY = 5;      // messaggio gentile ogni 5 schemi

    // Impostazioni locali (scheda "Solo per questa app" del pannello Impostazioni)
    LogicaLab.settings.registerLocal(APP_ID, [
      { id: 'showLetters', label: 'Mostra le lettere sulle regioni', type: 'checkbox', default: true },
      LogicaLab.coords.field,
      ...cfg.impostazioni,
      { id: 'openEffect', label: 'Effetto quando appare un nuovo schema', type: 'select', default: 'si',
        options: [['si', 'Dissolvenza'], ['no', 'Nessun effetto']] },
      { id: 'sounds', label: 'Suono leggero durante l\'effetto', type: 'checkbox', default: false }
    ]);

    /* Pannello del docente (?annota): solo nelle app che lo caricano; altrimenti null. */
    const Annota = LogicaLab.hashiAnnota && LogicaLab.hashiAnnota.attiva ? LogicaLab.hashiAnnota : null;

    const $ = sel => document.querySelector(sel);
    const boardEl = $('#board');
    const feedbackEl = $('#feedback');
    const levelEl = $('#level');
    const timerEl = $('#timer');
    const emptyEl = $('#side-empty');
    const paneSes = $('#pane-ses');

    const stato = {
      puzzle: null,
      history: [],          // mosse, per «Annulla»
      finished: false,      // schema già concluso (risolto o rivelato)
      recorded: false,      // progressi già registrati per questo schema
      helped: false,        // in questo schema è stato usato «Aiuto» o la soluzione (per il livello suggerito)
      tally: LogicaLab.progress.newTally(''),   // conto della prova in corso (vedi progress.js)
      hintStep: 0,
      elapsed: 0            // secondi passati su questo schema
    };
    let sessionDone = 0;    // schemi conclusi in questa visita
    let lastMove = null;    // come si è mosso il passo dopo l'ultima prova (ladder.js)

    const levelOf = id => LEVELS.find(l => l.id === id) || LEVELS[0];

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

    const bucketOf = () => levelEl.value + '-' + ((stato.puzzle && stato.puzzle.step || 0) + 1);

    /* Il tempo è nascosto di default: si vede solo se lo attivi nelle Impostazioni.
       Si confronta solo con il tuo record. */
    function updateTimer() {
      const show = LogicaLab.settings.getGlobal('showTimer');
      timerEl.hidden = !show;
      if (!show) return;
      const best = (LogicaLab.progress.get(APP_ID).best || {})[bucketOf()];
      timerEl.textContent = '⏱ ' + fmtTime(stato.elapsed) + (best != null ? ' · il tuo record: ' + fmtTime(best) : '');
    }

    /* Salvataggio continuo: si può chiudere la pagina e riprendere dopo. */
    function saveState() {
      LogicaLab.misure.conto(stato.tally);
      if (Annota) Annota.conto(stato.tally);
      if (stato.history.length) stato.tally.moved = true;
      LogicaLab.progress.saveGame(APP_ID, Object.assign({ level: levelEl.value, puzzle: stato.puzzle }, cfg.salva(), {
        finished: stato.finished, recorded: stato.recorded, helped: stato.helped, tally: stato.tally,
        hintStep: stato.hintStep, elapsed: stato.elapsed
      }));
    }

    /* Il codice dello schema e il link ?schema=g3-4321 (shared/js/codice-schema.js) */
    const Codice = LogicaLab.codiceSchema;
    const codice = Codice.crea(Object.assign({
      appId: APP_ID, livelli: LEVELS, levelEl: levelEl, vecchiLink: true,
      puzzle: () => stato.puzzle, restore: () => restore(), nuovo: link => newPuzzle(false, link),
      avvisa: t => setFeedback('info', t), occupato: () => inComparsa()
    }, cfg.codice));

    /* ---------- Coordinate (shared/js/coords.js) ---------- */

    /* Imposta i nomi di righe, colonne e celle usati nei testi, secondo l'impostazione «Coordinate». */
    function applyNames() {
      if (stato.puzzle) StarBattle.setNames(LogicaLab.coords.names(LogicaLab.coords.textStyle(APP_ID), stato.puzzle.n));
    }

    /* ---------- Disegno dello schema ---------- */

    /* Griglia con regioni, bordi e lettere; riempi(btn, i, r, c) mette in ogni cella ciò che è proprio dell'app. */
    function griglia(riempi) {
      const puzzle = stato.puzzle;
      const n = puzzle.n;
      Codice.mostra(puzzle);
      boardEl.style.setProperty('--n', n);
      boardEl.classList.toggle('hide-letters', !LogicaLab.settings.getLocal(APP_ID, 'showLetters'));
      boardEl.innerHTML = '';
      const firstOfRegion = {};

      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
          const i = r * n + c;
          const reg = puzzle.regions[i];
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'cell r' + reg;
          btn.setAttribute('role', 'gridcell');

          // bordi spessi dove cambia la regione
          if (r === 0 || puzzle.regions[i - n] !== reg) btn.classList.add('b-top');
          if (c === n - 1 || puzzle.regions[i + 1] !== reg) btn.classList.add('b-right');
          if (r === n - 1 || puzzle.regions[i + n] !== reg) btn.classList.add('b-bottom');
          if (c === 0 || puzzle.regions[i - 1] !== reg) btn.classList.add('b-left');

          // lettera nella prima cella (in ordine di lettura) di ogni regione
          if (!(reg in firstOfRegion)) {
            firstOfRegion[reg] = true;
            const letter = document.createElement('span');
            letter.className = 'tag-letter';
            letter.textContent = String.fromCharCode(65 + reg);
            letter.setAttribute('aria-hidden', 'true');
            btn.appendChild(letter);
          }

          riempi(btn, i, r, c);
          boardEl.appendChild(btn);
        }
      }
      LogicaLab.coords.mount(boardEl, n, LogicaLab.coords.styleOf(APP_ID));
    }

    function starSpan() {
      const star = document.createElement('span');
      star.className = 'star';
      star.textContent = '★';
      star.setAttribute('aria-hidden', 'true');
      return star;
    }

    /* ---------- Mosse ---------- */

    /* Annulla l'ultima mossa (nessuna conseguenza). */
    function undo() {
      if (stato.finished || inComparsa() || stato.history.length === 0) return;
      LogicaLab.misure.annulla();
      cfg.annulla(stato.history.pop());
      saveState();
    }

    /* Ricomincia lo stesso schema da capo. */
    function restart() {
      if (inComparsa()) return;
      LogicaLab.misure.ricomincia();
      if (cfg.ricomincia) cfg.ricomincia();
      stato.history = []; stato.hintStep = 0; stato.elapsed = 0;
      stato.finished = false;
      cfg.azzera();
      clearFeedback();
      cfg.disegna();
      updateTimer();
      saveState();
    }

    /* Conta un aiuto e dice a che livello si è (da 1 a 3). */
    function contaAiuto() {
      stato.helped = true;
      stato.tally.hints++;
      stato.hintStep = Math.min(stato.hintStep + 1, 3);
      return stato.hintStep;
    }

    /* ---------- Conclusione di uno schema ---------- */

    /* Una risposta da rivedere. */
    function wrongAnswer() { stato.tally.errors++; saveState(); }

    /* Una prova cambiata senza concluderla, dopo averci lavorato, resta segnata come «lasciata». */
    function leaveProof() {
      const tally = stato.tally, puzzle = stato.puzzle;
      LogicaLab.misure.lascia(tally);
      if (stato.recorded || !LogicaLab.progress.touched(tally)) return;
      LogicaLab.session.leave({ app: APP_ID, appTitle: APP_TITLE, level: tally.level, hints: tally.hints, errors: tally.errors });
      if (puzzle && puzzle.level) LogicaLab.ladder.registra(APP_ID, puzzle.level, levelOf(puzzle.level).sizes.length, tally, true);
    }

    /* Restituisce true se è il tuo nuovo tempo migliore. */
    function finish(solved) {
      const tally = stato.tally;
      stato.finished = true;
      let newBest = false;
      if (!stato.recorded) {
        stato.recorded = true;
        LogicaLab.misure.fine(tally, solved);
        const r = LogicaLab.progress.record(APP_ID, solved, stato.elapsed, bucketOf());
        newBest = r.newBest;
        sessionDone++;
        LogicaLab.session.record({ app: APP_ID, appTitle: APP_TITLE, level: levelOf(levelEl.value).name, solved: solved,
          helped: stato.helped, hints: tally.hints, errors: tally.errors, solution: tally.solution });
        lastMove = LogicaLab.ladder.registra(APP_ID, levelEl.value, levelOf(levelEl.value).sizes.length, tally);
      }
      updateProgress();
      updateTimer();
      saveState();
      return newBest;
    }

    /* Le frasi in coda a «Ottimo lavoro!»: record, passo più impegnativo, invito a fermarsi. */
    function note(newBest) {
      return (newBest && LogicaLab.settings.getGlobal('showTimer') ? '<p>È il tuo tempo migliore finora.</p>' : '') +
        // si dice solo quando si sale: quando si scende, succede e basta
        (lastMove === 'su' ? '<p>Il prossimo schema sarà un po\' più impegnativo.</p>' : '') +
        // dopo qualche sfida, un messaggio gentile: fermarsi va benissimo
        (sessionDone > 0 && sessionDone % PAUSE_EVERY === 0
          ? '<p>Hai fatto ' + sessionDone + ' prove: è un ottimo allenamento. Se ti va, puoi fermarti qui: ' +
            'quando torni ritrovi tutto com\'era.</p>'
          : '');
    }

    /* ---------- Comparsa di uno schema nuovo ---------- */

    /* In due passaggi: griglia, poi regioni e stelle. Durate, suono e blocco dei comandi: LogicaLab.comparsa, nel nucleo. */
    const inComparsa = () => LogicaLab.comparsa.inCorso();
    const suoni = () => LogicaLab.settings.getLocal(APP_ID, 'sounds');

    function comparsa(conSuono) {
      setFeedback('info', 'Preparo il nuovo schema…');
      LogicaLab.comparsa({
        elementi: '#board .star, #board .tag-letter',
        celle: '#board .cell',
        suono: conSuono && suoni(),
        effetti: LogicaLab.settings.getLocal(APP_ID, 'openEffect') !== 'no',
        dopo: () => { clearFeedback(); codice.mostraAvviso(); }
      });
    }

    /* ---------- Azioni ---------- */

    /* link = lo schema di un codice; senza, un numero a caso del passo giusto. */
    function newPuzzle(byUser, link) {
      LogicaLab.comparsa.ferma();
      leaveProof();                    // prima del nuovo passo: la prova di prima era a metà?
      stato.puzzle = codice.prossimo(link);
      const level = levelOf(stato.puzzle.level);
      applyNames();
      stato.history = [];
      stato.finished = false;
      stato.tally = LogicaLab.progress.newTally(level.name);
      stato.recorded = false; stato.helped = false;
      stato.hintStep = 0;
      stato.elapsed = 0;
      cfg.azzera();
      cfg.nuovoSchema();
      clearFeedback();
      cfg.disegna();
      updateTimer();
      LogicaLab.misure.prova(APP_ID, stato.puzzle, stato.tally);
      saveState();
      comparsa(!!byUser);      // il suono parte solo dopo un clic dell'utente
    }

    /* Si passa a uno schema nuovo («Cambia schema», grado): prima 1 secondo di vuoto (LogicaLab.pausa, nel nucleo). */
    function cambiaSchema() {
      LogicaLab.comparsa.ferma();
      if (suoni()) LogicaLab.comparsa.svegliaSuono();      // al clic: dopo la pausa Safari lo bloccherebbe
      LogicaLab.pausa(() => newPuzzle(true));
    }

    /* Riprende lo schema lasciato a metà (se c'è). Restituisce true se l'ha ripreso. */
    function restore() {
      const s = LogicaLab.progress.loadGame(APP_ID);
      if (!s || !s.puzzle || !LEVELS.some(l => l.id === s.level)) return false;
      if (cfg.valida && !cfg.valida(s)) return false;
      levelEl.value = s.level;
      stato.puzzle = s.puzzle;
      if (Annota) Annota.riprendi(s.puzzle);
      applyNames();
      stato.history = s.history || [];
      stato.finished = !!s.finished;
      stato.recorded = !!s.recorded; stato.helped = !!s.helped;
      stato.tally = LogicaLab.progress.newTally(levelOf(s.level).name, s.tally);
      if (s.history && s.history.length) stato.tally.moved = true;
      stato.hintStep = s.hintStep || 0;
      stato.elapsed = s.elapsed || 0;
      cfg.riprendi(s);
      updateTimer();
      LogicaLab.misure.prova(APP_ID, stato.puzzle, stato.tally, { finished: stato.finished, recorded: stato.recorded });
      return true;
    }

    /* ---------- Soluzione e regole ---------- */

    /* Chiede conferma prima di mostrare la soluzione, per evitare clic involontari. */
    function askReveal() {
      if (stato.finished || inComparsa()) return;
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
      if (stato.finished) return;
      LogicaLab.actions.solution(true);      // cornice «Soluzione» (shared/js/actions-zone.js)
      stato.helped = true;
      stato.tally.solution = true;
      finish(false);
      cfg.soluzione();
    }

    /* Regole generali del gioco (il pulsante nel pannello a sinistra) */
    function showGeneralRules() {
      const box = document.createElement('div');
      box.className = 'rules-panel stack';
      box.innerHTML =
        '<ul>' +
          '<li>in ogni <strong>riga</strong> c\'è esattamente una stella;</li>' +
          '<li>in ogni <strong>colonna</strong> c\'è esattamente una stella;</li>' +
          '<li>in ogni <strong>regione colorata</strong> c\'è esattamente una stella;</li>' +
          '<li>due stelle non possono <strong>toccarsi</strong>, nemmeno in diagonale.</li>' +
        '</ul>' +
        '<p>' + cfg.regole + '</p>';
      LogicaLab.ui.dialog('Regole dello Star Battle', box, {
        spiega: 'Lo Star Battle si gioca su una griglia divisa in regioni colorate. Bisogna mettere delle stelle così:'
      });
    }

    /* ---------- Avvio ---------- */

    LEVELS.forEach(l => {
      const opt = document.createElement('option');
      opt.value = l.id;
      opt.textContent = l.name;
      levelEl.appendChild(opt);
    });

    $('#btn-new').addEventListener('click', cambiaSchema);
    levelEl.addEventListener('change', cambiaSchema);
    $('#btn-undo').addEventListener('click', undo);
    $('#btn-restart').addEventListener('click', restart);
    $('#btn-reveal').addEventListener('click', askReveal);
    $('#btn-rules').addEventListener('click', showGeneralRules);

    // Fascia di destra: schede e pannello della sessione
    LogicaLab.session.mountPanel(paneSes);
    document.addEventListener('logicalab:session', updateProgress);

    // Quando cambiano le impostazioni, l'app si aggiorna subito.
    document.addEventListener('logicalab:settings', e => {
      if (e.detail.id === 'showTimer') updateTimer();
      cfg.impostazione(e.detail.id);
    });

    // Il tempo scorre solo quando la pagina è visibile e lo schema non è concluso.
    setInterval(() => {
      if (stato.finished || inComparsa() || document.hidden || !stato.puzzle || LogicaLab.pausa.inCorso()) return;
      stato.elapsed++;
      updateTimer();
      if (stato.elapsed % 10 === 0) saveState();
    }, 1000);

    /* Da chiamare per ultimo: la partita salvata, o lo schema del link. */
    function avvia() {
      if (Annota) Annota.prepara(APP_ID);
      updateProgress();
      codice.avvia();
    }

    return {
      annota: Annota, stato: stato, boardEl: boardEl, levelOf: levelOf, avvia: avvia,
      setFeedback: setFeedback, clearFeedback: clearFeedback, applyNames: applyNames,
      griglia: griglia, starSpan: starSpan, inComparsa: inComparsa,
      saveState: saveState, wrongAnswer: wrongAnswer, contaAiuto: contaAiuto, finish: finish, note: note
    };
  }

  return { crea: crea };
})();
