/* Star Battle: trova gli errori – ciò che è proprio di quest'app: le stelle da segnare, i controlli, gli aiuti.
   La parte comune alle app Star Battle sta in shared/js/star-battle-app.js, la generazione degli schemi in puzzles.js. */
(function () {
  'use strict';

  const APP_ID = 'star-battle-errori';

  // Livelli con nomi non giudicanti, tutti sbloccati fin dall'inizio.
  const LEVELS = [
    // errors = quante stelle sono fuori posto; sizes = lato dello schema, un valore per ogni passo (ladder.js)
    { id: 'esploratore',  name: 'Passeggiata', errors: 1, sizes: [5, 6] },
    { id: 'avventuriero', name: 'Sfida',       errors: 2, sizes: [5, 6, 7] },
    { id: 'esperto',      name: 'Impresa',     errors: 3, sizes: [6, 7, 8] },
    { id: 'maestro',      name: 'Leggenda',    errors: 4, sizes: [7, 8, 9] }   // si apre con un patto (levels.js)
  ];
  const P_VALID = { rara: 0.12, media: 0.25, frequente: 0.4 };   // quanti schemi sono già corretti

  let result = null;          // esito di StarBattle.evaluate
  let marked = new Set();     // chiavi "r,c" segnate dall'utente

  const S = LogicaLab.starBattleApp.crea({
    appId: APP_ID, title: 'Star Battle: trova gli errori', livelli: LEVELS,
    impostazioni: [
      { id: 'correctFreq', label: 'Quanto spesso lo schema è già corretto', type: 'select', default: 'media',
        options: [['rara', 'Raramente'], ['media', 'A volte'], ['frequente', 'Spesso']] }
    ],
    codice: {
      corretto: (l, passo, numero) => StarBattle.nasceCorretto(l.sizes[passo], l.errors, numero),
      quantiCorretti: () => P_VALID[LogicaLab.settings.getLocal(APP_ID, 'correctFreq')] || P_VALID.media,
      genera: (l, passo, seme, corretto, numero) => Object.assign(StarBattle.generate(l.sizes[passo], l.errors, numero), { level: l.id, step: passo })
    },
    regole: 'In questo allenamento le stelle sono già al loro posto: tocca a te scoprire se qualcuna viola una regola.',
    azzera: () => { marked = new Set(); },
    nuovoSchema: () => { result = StarBattle.evaluate(st.puzzle); },
    disegna: () => { render(); updateStatus(); },
    salva: () => ({ marked: [...marked], history: st.history }),
    riprendi: partita => {
      result = StarBattle.evaluate(st.puzzle);
      marked = new Set(partita.marked || []);
      render();
      if (st.finished && !result.valid) highlightWrong();
      updateStatus();
    },
    annulla: key => setMark(key, !marked.has(key)),
    soluzione: () => showSolution(),
    impostazione: id => {
      if ((id === 'showLetters' || id === 'coords') && st.puzzle) {
        if (id === 'coords') { S.applyNames(); result = StarBattle.evaluate(st.puzzle); }   // i testi cambiano nome alle celle
        render();
        if (st.finished && !result.valid) highlightWrong();
      }
    }
  });
  const st = S.stato;
  const boardEl = S.boardEl;
  const $ = sel => document.querySelector(sel);

  /* ---------- Interfaccia ---------- */

  function updateStatus() {
    const e = S.levelOf($('#level').value).errors;
    $('#status').textContent = 'Stelle fuori posto: al massimo ' + e + '. Segna tutte quelle che violano una regola.';
  }

  function render() {
    const n = st.puzzle.n;
    const starSet = new Set(st.puzzle.stars.map(s => s.join(',')));
    const names = LogicaLab.coords.names(LogicaLab.coords.styleOf(APP_ID), n);
    S.griglia((btn, i, r, c) => {
      const key = r + ',' + c;
      btn.dataset.key = key;
      const regionName = StarBattle.regionName(st.puzzle.regions[i]);
      if (starSet.has(key)) {
        btn.classList.add('has-star');
        btn.setAttribute('aria-pressed', marked.has(key) ? 'true' : 'false');
        if (marked.has(key)) btn.classList.add('marked');
        btn.appendChild(S.starSpan());
        btn.setAttribute('aria-label', names.cellLabel(r, c) + ', regione ' + regionName + ', stella');
        btn.addEventListener('click', () => toggleMark(key));
      } else {
        btn.tabIndex = -1;
        btn.setAttribute('aria-label', names.cellLabel(r, c) + ', regione ' + regionName + ', vuota');
      }
    });
  }

  function setMark(key, on) {
    const btn = boardEl.querySelector('[data-key="' + key + '"]');
    if (on) marked.add(key); else marked.delete(key);
    if (btn) { btn.classList.toggle('marked', on); btn.setAttribute('aria-pressed', on ? 'true' : 'false'); }
  }

  function toggleMark(key) {
    if (st.finished) return;
    setMark(key, !marked.has(key));
    st.history.push(key);
    LogicaLab.misure.mossa();
    S.saveState();
  }

  function highlightWrong() {
    boardEl.querySelectorAll('.cell').forEach(el => {
      el.classList.toggle('is-wrong', result.wrong.has(el.dataset.key));
    });
  }

  function reasonsHtml() {
    return '<ul>' + result.reasons.map(r => '<li>' + r.text + '</li>').join('') + '</ul>';
  }

  /* ---------- Controlli ---------- */

  function checkMarks() {
    if (st.finished) return;
    if (result.valid) {
      if (marked.size === 0) { S.setFeedback('hint', 'Non hai segnato nulla. Se pensi che lo schema sia giusto, premi «Zero errori».'); return; }
      S.wrongAnswer();
      S.setFeedback('hint', 'Non ancora: in questo schema le stelle rispettano tutte le regole. Proviamo a ricontrollare riga per riga.');
      return;
    }
    if (marked.size === 0) {
      S.setFeedback('hint', 'Non hai ancora segnato nessuna stella. Tocca quelle che secondo te violano una regola.');
      return;
    }
    const sameSize = marked.size === result.wrong.size;
    const allIn = [...marked].every(k => result.wrong.has(k));
    if (sameSize && allIn) {
      highlightWrong();
      const nb = S.finish(true);
      S.setFeedback('ok', '<strong>Ottimo lavoro!</strong> Hai trovato tutte le stelle da rivedere.' + reasonsHtml() + S.note(nb));
    } else if (allIn) {
      S.wrongAnswer();
      S.setFeedback('hint', 'Le stelle che hai segnato vanno davvero riviste, ma ne manca ancora qualcuna. Prova a pensare: con quale altra stella forma il conflitto?');
    } else {
      S.wrongAnswer();
      S.setFeedback('hint', 'Qualche stella segnata rispetta in realtà le regole. Proviamo un altro modo: controlla righe, colonne, regioni e contatti. Se vuoi, usa «Fornisci aiuto».');
    }
  }

  function claimNoErrors() {
    if (st.finished) return;
    if (result.valid) {
      const nb = S.finish(true);
      S.setFeedback('ok', '<strong>Esatto!</strong> Questo schema è corretto: una stella per riga, colonna e regione, e nessun contatto.' + S.note(nb));
    } else {
      S.wrongAnswer();
      S.setFeedback('hint', 'Non ancora: in questo schema c\'è almeno un conflitto. Riprova a controllare con calma, oppure chiedi un aiuto.');
    }
  }

  /* Tre livelli di aiuto, ognuno più esplicito del precedente.
     Nessuna penalità: chiedere aiuto è una strategia normale. */
  const TECHNIQUE = {
    riga: 'conta le stelle di ogni riga, una per una.',
    colonna: 'conta le stelle di ogni colonna, una per una.',
    regione: 'conta le stelle dentro ogni regione colorata.',
    contatto: 'guarda le otto celle attorno a ogni stella: non ci devono essere altre stelle.'
  };

  function giveHint() {
    if (st.finished) return;
    const step = S.contaAiuto();
    S.saveState();

    if (result.valid) {
      const texts = [
        'Aiuto 1: prova a controllare una regola alla volta.',
        'Aiuto 2: conta le stelle di ogni riga, poi di ogni colonna, poi di ogni regione. Infine guarda attorno a ogni stella.',
        'Aiuto 3: in questo schema nessuna regola viene violata. Puoi premere «Zero errori».'
      ];
      S.setFeedback('info', texts[step - 1]);
      return;
    }

    const first = result.reasons[0];
    if (step === 1) {
      S.setFeedback('info', 'Aiuto 1: prova a guardare con attenzione ' + first.where + '.');
    } else if (step === 2) {
      S.setFeedback('info', 'Aiuto 2: qui funziona questa tecnica: ' + TECHNIQUE[first.type]);
    } else {
      const key = [...result.wrong][0];
      const [r, c] = key.split(',').map(Number);
      boardEl.querySelectorAll('.is-hinted').forEach(el => el.classList.remove('is-hinted'));
      const cell = boardEl.querySelector('[data-key="' + key + '"]');
      if (cell) cell.classList.add('is-hinted');
      S.setFeedback('info', 'Aiuto 3: la stella nella cella ' + LogicaLab.coords.names(LogicaLab.coords.textStyle(APP_ID), st.puzzle.n).cellText(r, c) + ' è coinvolta in un conflitto (cerchiata in arancione). ' + first.text);
    }
  }

  function showSolution() {
    if (result.valid) {
      S.setFeedback('info feedback--fine', 'Questo schema era corretto: nessuna regola viene violata.');
    } else {
      highlightWrong();
      S.setFeedback('info feedback--fine', '<strong>Ecco gli errori</strong> (stelle cerchiate in arancione):' + reasonsHtml() + '<p>Se vuoi, prova con un nuovo schema.</p>');
    }
  }

  /* ---------- Avvio ---------- */

  $('#btn-check').addEventListener('click', checkMarks);
  $('#btn-none').addEventListener('click', claimNoErrors);
  $('#btn-hint').addEventListener('click', giveHint);

  S.avvia();
})();
