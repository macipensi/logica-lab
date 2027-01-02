/* Hashi (2 ponti): l'apertura – i testi e i disegni della guida «Come si usa» a tab [schede].
   La guida è del nucleo (v1/js/guida.js); gli schemi si disegnano con la stessa funzione del gioco (shared/js/hashi-board.js).
   Gli esempi mostrano i ponti certi calcolati dal motore. La prova non salva nulla. */
(function () {
  'use strict';
  const Hashi = window.HashiApertura;
  const APP = 'hashi-apertura';

  /* Sei isole agli angoli e a metà altezza di uno schema 5 × 5: A1, E1, A3, E3, A5, E5. */
  const POSTI = [[0, 0], [0, 4], [2, 0], [2, 4], [4, 0], [4, 4]];
  function schema(numeri, posti) {
    const islands = (posti || POSTI).map(([r, c], i) => ({ r: r, c: c, num: numeri[i] }));
    const p = { n: 5, islands: islands, edges: Hashi.edgesOf(5, islands) };
    p.certain = Hashi.analyse(p).certain;
    p.solution = Hashi.solve(p, 1)[0];
    return p;
  }
  const PIENA = schema([4, 2, 4, 2, 2, 2]);
  const QUASI = schema([3, 2, 3, 2, 1, 1]);
  const VICINA = schema([3, 1, 4, 2, 2, 2]);
  const COPPIA = schema([2, 2], [[2, 0], [2, 4]]);

  function el(tag, cls, html) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html !== undefined) e.innerHTML = html;       // solo testi scritti qui
    return e;
  }

  /* Uno schema nella zona `dove`, con le coordinate. Restituisce { disegna(ponti), board, boardEl }. */
  function tavola(dove, p, cls, didascalia) {
    const figura = el('figure', 'gd-schema ' + cls);
    const boardEl = el('div', 'board');
    figura.appendChild(boardEl);
    if (didascalia) figura.appendChild(el('figcaption', '', didascalia));
    dove.appendChild(figura);
    const board = LogicaLab.hashiBoard.create({ appId: APP, boardEl: boardEl });
    const disegna = ponti => board.render({ n: p.n, islands: p.islands,
      bridges: p.edges.map((e, k) => ({ a: e.a, b: e.b, m: ponti[k] })) }, 'foglio');
    return { disegna: disegna, board: board, boardEl: boardEl };
  }

  /* Uno schema da guardare: non si tocca e non si raggiunge con Tab; a parole lo dice `descrizione`. */
  function fisso(dove, p, ponti, cls, didascalia, descrizione) {
    const t = tavola(dove, p, cls, didascalia);
    t.disegna(ponti);
    const svg = t.boardEl.querySelector('svg');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', descrizione);
    svg.querySelectorAll('[data-key]').forEach(g => ['tabindex', 'role', 'aria-pressed', 'aria-label'].forEach(a => g.removeAttribute(a)));
  }

  /* «Prova tu»: gli stessi gesti del gioco, senza sessione, misure né salvataggi. */
  function prova(p) {
    return function (zona) {
      const ponti = p.edges.map(() => 0);
      let scelta = null;
      const t = tavola(zona, p, 'gd-grande');
      const nodo = key => t.boardEl.querySelector('[data-key="' + key + '"]');
      const esito = () => zona.parentElement.querySelector('.ll-guida__esito');
      function mostra() {
        const a = t.boardEl.contains(document.activeElement) ? document.activeElement.getAttribute('data-key') : null;
        t.disegna(ponti);
        if (scelta !== null) { nodo('i' + scelta).classList.add('marked'); nodo('i' + scelta).setAttribute('aria-pressed', 'true'); }
        if (a && nodo(a)) {
          t.boardEl.querySelectorAll('[data-key]').forEach(g => g.setAttribute('tabindex', '-1'));
          nodo(a).setAttribute('tabindex', '0');
          nodo(a).focus();
        }
      }
      function cambia(k) { ponti[k] = (ponti[k] + 1) % (Hashi.maxBridges + 1); esito().textContent = ''; }
      function tocca(key) {
        const n = Number(key.slice(1));
        if (key[0] === 'b') { scelta = null; cambia(n); }
        else if (scelta === null || scelta === n) scelta = scelta === n ? null : n;
        else {
          const k = p.edges.findIndex(e => (e.a === n && e.b === scelta) || (e.b === n && e.a === scelta));
          if (k < 0) scelta = n;
          else { scelta = null; cambia(k); }
        }
        mostra();
      }
      mostra();
      t.board.bind({ activate: tocca, pick: (x, y) => Hashi.pick(p, ponti, x, y), size: () => p.n, active: () => true });
      return {
        controlla: function () {
          const ck = Hashi.check(p, ponti);
          return ck.solved ? 'Sono proprio i ponti certi.'
            : ck.wrong.length || ck.early.length ? 'C\'è un ponte che non è ancora certo.' : 'Manca ancora un ponte certo.';
        }
      };
    };
  }

  function grado(p, descrizione, dati) {
    return Object.assign({
      guarda: zona => { fisso(zona, p, p.certain, 'gd-grande', '', descrizione); },
      prova: prova(p)
    }, dati);
  }

  const par = html => el('p', '', html);

  LogicaLab.guida({
    nome: 'Hashi (2 ponti): l\'apertura',
    frase: 'Trova da dove partire',
    serve: {
      testo: [
        par('Davanti a uno schema nuovo, la cosa difficile è <strong>capire da dove partire</strong>.'),
        'Qui ti alleni solo su questo: ci sono le isole, e tu tracci i ponti che sono già certi.',
        'Un ponte è certo se lo deduci guardando una sola isola e le sue vicine: anche se le altre direzioni ricevessero il massimo, quel ponte servirebbe ancora.',
        'Poi ti fermi. Non serve risolvere tutto lo schema.'
      ],
      disegno: zona => {
        fisso(zona, PIENA, PIENA.edges.map(() => 0), 'gd-medio', '<strong>Trovi</strong> solo le isole', 'Uno schema con sole isole.');
        const freccia = el('span', 'gd-freccia', '→');
        freccia.setAttribute('aria-hidden', 'true');
        zona.appendChild(freccia);
        fisso(zona, PIENA, PIENA.certain, 'gd-medio', '<strong>Lasci</strong> i ponti certi',
          'Lo stesso schema con i ponti certi: due ponti da A1 a E1 e due da A1 ad A3.');
      }
    },
    comandi: {
      testo: [
        'Tocca lo spazio tra due isole, oppure le due isole una dopo l\'altra.',
        'Ogni tocco cambia: un ponte, due ponti, nessuno.',
        par('Quando hai tracciato tutti e soli i ponti certi, premi <strong>«Controlla lo schema»</strong>.')
      ],
      disegno: zona => {
        [[1, '1 tocco: un ponte'], [2, '2 tocchi: due ponti'], [0, '3 tocchi: nessuno']].forEach(([m, testo]) =>
          fisso(zona, COPPIA, [m], 'gd-piccolo', testo, testo));
        zona.appendChild(el('ul', 'gd-comandi',
          '<li><span aria-hidden="true">↶</span> <strong>Annulla</strong> toglie l\'ultima mossa</li>' +
          '<li><span aria-hidden="true">↺</span> <strong>Ricomincia</strong> svuota lo schema</li>' +
          '<li><span aria-hidden="true">💡</span> <strong>Fornisci aiuto</strong>: chiederlo è una strategia come un\'altra</li>' +
          '<li><span aria-hidden="true">↻</span> <strong>Cambia schema</strong> ne propone un altro</li>' +
          '<li><strong>Mostra la soluzione</strong>, se vuoi vedere come va a finire</li>'));
      }
    },
    gradi: {
      Passeggiata: grado(PIENA, 'Il 4 in A1 ha due ponti verso E1 e due verso A3.', {
        titolo: 'L\'isola piena',
        testo: [
          par('Un\'isola è <strong>piena</strong> quando il suo numero è il massimo che può ricevere.'),
          'In ogni direzione passano al massimo due ponti. Quest\'isola 4 ha solo due vicine: 2 + 2 = 4.',
          'Quindi i due ponti doppi sono certi.'
        ],
        didascalia: 'Guarda il 4 nell\'angolo: due ponti a destra, due ponti in basso. Gli altri ponti non sono ancora certi: ci si ferma qui.',
        invito: 'Tocca a te: traccia i ponti certi del 4, poi premi «Controlla».'
      }),
      Sfida: grado(QUASI, 'Il 3 in A1 ha un ponte certo verso E1 e uno verso A3.', {
        titolo: 'L\'isola quasi piena',
        testo: [
          par('Manca <strong>un solo ponte</strong> al massimo: 3 su 4 possibili.'),
          'Non sai dove andrà il ponte che manca. Sai però che in ogni direzione ne passa almeno uno.',
          'Traccia solo quelli: il resto non è ancora certo.'
        ],
        didascalia: 'Il 3 nell\'angolo: un ponte certo a destra e uno in basso. Il resto, per ora, no.',
        invito: 'Tocca a te: traccia i ponti certi del 3, poi premi «Controlla».'
      }),
      Impresa: grado(VICINA, 'Il 3 in A1 ha un ponte verso l\'1 in E1 e due verso A3.', {
        titolo: 'La vicina «1»',
        testo: [
          par('Adesso guarda anche i <strong>numeri delle vicine</strong>.'),
          'Un\'isola «1» può ricevere un solo ponte: da quella parte il massimo scende da due a uno.',
          'Quest\'isola 3 può ricevere al massimo 1 + 2 = 3: è piena.'
        ],
        didascalia: 'A destra c\'è un 1: passa un ponte solo. In basso devono passarne due. Gli altri non sono ancora certi.',
        invito: 'Tocca a te: traccia i ponti certi del 3, poi premi «Controlla».'
      })
    }
  });
})();
