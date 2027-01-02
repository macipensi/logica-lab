/* Logica Lab – indizi di osservanza di «Sudoku: puzzle delle regioni», per il docente (versione sperimentale).
   Osservanza: «con più regole in gioco, ne rispetta una senza perderne un'altra».
   Regole: riga, colonna, numero dato. Il riquadro è sempre a posto.
   Si osserva da Sfida in su, e solo negli schemi che richiedono sia le righe sia le colonne (senza una delle due ci
   sarebbero più soluzioni).
   Si registra lo schema dopo ogni mossa e a ogni «Controlla» e si ricava:
     contro     viola una sola regola, già capita, e prosegue (mette un altro pezzo o controlla senza averlo tolto);
                toglie un contrasto e ne crea uno di un'altra regola
     a favore   dopo un controllo sbagliato toglie i contrasti senza crearne; schema giusto al primo controllo
   Dopo un aiuto niente «a favore». Ogni verso è «da verificare» e non si compensano tra loro. Nessun punteggio né media.
   Scambio col tocco (tre gesti): dopo aver tolto un pezzo si giudica quando sullo schema tornano tanti pezzi quanti
   prima (o al «Controlla»). Per questo togliere un pezzo, da solo, non è «proseguire».
   Si vedono solo nel pannello ?annota (hashi-annota.js).
   Funziona anche in Node (per i test):  node shared/js/sudoku-osservanza.test.js */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else { root.LogicaLab = root.LogicaLab || {}; root.LogicaLab.sudokuOsservanza = factory(); }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const APP = 'sudoku-regioni';
  const NOMI = { riga: 'riga', colonna: 'colonna', numero: 'numero dato' };
  const REGOLE = Object.keys(NOMI);

  /* I contrasti sullo schema. M = il motore delle regioni (Regioni); nomi = { colonna(c), riga(r), cella(i) }.
     → [{ k (chiave), r (regola), con (chi è coinvolto), dove (numero e posto) }] */
  function contrasti(M, p, slots, nomi) {
    const G = M.geo, grid = M.gridOf(p, slots);
    const chi = i => {
      const s = G.boxOf[i];
      return p.fixed.includes(s)
        ? { k: 'f' + s, t: 'il riquadro fisso ' + M.slotName(s).replace(/^riquadro /, '') }
        : { k: slots[s] + '@' + s, t: 'il pezzo ' + M.pieceLetter(p, slots[s]) };
    };
    const lista = [];
    [['riga', G.rows], ['colonna', G.cols]].forEach(([regola, unita]) => unita.forEach((celle, u) => {
      celle.forEach((a, x) => celle.slice(x + 1).forEach(b => {
        if (!grid[a] || grid[a] !== grid[b]) return;
        const A = chi(a), B = chi(b);
        lista.push({ k: [regola, u, grid[a], A.k, B.k].join(':'), r: regola, con: A.t + ' con ' + B.t,
          dove: 'il ' + grid[a] + ' in ' + nomi[regola](u) });
      }));
    }));
    p.anchors.forEach(c => {
      if (!grid[c] || grid[c] === p.sol[c]) return;
      const A = chi(c);
      lista.push({ k: 'numero:' + c + ':' + A.k, r: 'numero', con: A.t + ' su un numero dato',
        dove: 'il ' + p.sol[c] + ' in ' + nomi.cella(c) + ' coperto da un ' + grid[c] });
    });
    return lista;
  }

  /* I contrasti a parole, raggruppati per chi è coinvolto. */
  function racconta(lista) {
    const gruppi = new Map();
    lista.forEach(c => gruppi.set(c.con, (gruppi.get(c.con) || []).concat(c.dove)));
    return [...gruppi].map(([con, dove]) => con + ': ' + dove.join(', ')).join('; ');
  }

  /* Quanti modi ci sono di finire lo schema senza guardare la regola «senza» (si ferma a 2). */
  function modi(M, p, senza) {
    const G = M.geo, liberi = M.emptySlots(p), slots = {}, usati = new Set();
    const unita = (senza === 'riga' ? [] : G.rows).concat(senza === 'colonna' ? [] : G.cols);
    let trovati = 0;
    const regge = () => {
      const g = M.gridOf(p, slots);
      return unita.every(u => { const d = u.map(c => g[c]).filter(Boolean); return new Set(d).size === d.length; }) &&
        (senza === 'numero' || p.anchors.every(c => !g[c] || g[c] === p.sol[c]));
    };
    (function cerca(i) {
      if (trovati > 1) return;
      if (i === liberi.length) { trovati++; return; }
      liberi.forEach(pezzo => {
        if (usati.has(pezzo)) return;
        slots[liberi[i]] = pezzo;
        if (regge()) { usati.add(pezzo); cerca(i + 1); usati.delete(pezzo); }
        delete slots[liberi[i]];
      });
    })(0);
    return trovati;
  }

  /* Le regole che lo schema richiede: senza, le soluzioni sono più di una. */
  function serve(M, p) {
    const s = {};
    REGOLE.forEach(r => { s[r] = modi(M, p, r) > 1; });
    return s;
  }

  function testoServe(s) {
    const da = REGOLE.filter(r => s[r]).map(r => NOMI[r]);
    return da.length ? da.join(', ') : 'nessuna delle tre, presa da sola';
  }

  /* facile = grado Passeggiata (solo registro); aiuti = gli aiuti visivi attivi, a parole. */
  const nuovo = (richieste, facile, visivi) => ({ serve: richieste, facile: !!facile, visivi: visivi || [], eventi: [] });

  const perche = o => o.facile ? 'Passeggiata: si registrano solo le azioni, osservanza non osservata.'
    : !(o.serve.riga && o.serve.colonna) ? 'Lo schema non richiede sia righe sia colonne: osservanza non osservata.'
    : !o.eventi.some(e => e.pezzi > 0) ? 'Nessun pezzo messo: osservanza non osservata.' : '';

  /* «Già capita»: prima, nella sessione, ha risolto senza «Mostra la soluzione» uno schema che la richiede. */
  function capita(prove, n, regola) {
    let trovata = null;
    for (let k = 0; k < n; k++) {
      const p = prove[k];
      if (p.app !== APP || p.esito !== 'risolta' || !p.osservanza || !p.osservanza.serve[regola]) continue;
      trovata = { aiuti: p.aiuti || 0 };
      if (!trovata.aiuti) break;
    }
    return trovata;
  }

  const indizio = (fatto, verso, alternativa) => ({
    fatto: fatto, verso: verso || null, daVerificare: !!verso, alternativa: alternativa || ''
  });
  const chiavi = lista => new Set(lista.map(c => c.k));
  const regoleDi = lista => REGOLE.filter(r => lista.some(c => c.r === r));
  const elenco = v => v.map(r => NOMI[r]).join(', ');
  
  /* Gli eventi di una prova, in ordine: { tipo, pezzi, contrasti, cosa, risolto, aiuti }
       tipo     'mossa' · 'annulla' · 'controllo' · 'azzera' («Ricomincia»)
       pezzi    quanti pezzi sono sullo schema dopo l'evento
       cosa     la mossa a parole */
  function indizi(prove, n) {
    const p = prove[n];
    if (p.app !== APP) return [];
    const o = p.osservanza;
    if (!o) return [indizio('Osservanza non registrata in questa prova.')];
    const no = perche(o);
    if (no) return [indizio(no)];

    const lista = [];
    const vuoto = { pezzi: 0, contrasti: [] };
    let prima = vuoto;                 // lo schema dopo l'evento precedente
    let base = null;                   // lo schema prima di aver tolto un pezzo, finché non tornano tanti pezzi
    let aperte = [];                   // violazioni ancora da giudicare: { x (indizio), k (chiavi), regole }
    let sbagliato = null;              // l'ultimo controllo sbagliato, finché si può correggere senza creare contrasti
    let controlli = 0, violato = false;

    /* Con il contrasto ancora lì, si è andati avanti. */
    function prosegue(ora, come) {
      const c = chiavi(ora.contrasti);
      aperte.forEach(a => {
        if (![...a.k].some(k => c.has(k))) return;                              // tolto alla mossa seguente
        a.x.fatto += ' Non l\'ha tolto e ' + come + '.';
        if (a.regole.length !== 1) return;
        const nota = capita(prove, n, a.regole[0]);
        if (!nota) { a.x.alternativa = 'Regola non ancora «già capita» in questa sessione: nessun verso.'; return; }
        a.x.verso = 'contro';
        a.x.daVerificare = true;
        a.x.alternativa = (a.regole[0] === 'numero' ? 'Forse non ricordava il numero coperto.' : 'Può aver messo il pezzo come prova provvisoria.') +
          (nota.aiuti ? ' La prova in cui l\'aveva mostrata era con aiuti.' : '');
      });
      aperte = [];
    }

    /* Lo schema è di nuovo «intero»: si confronta con quello di partenza. */
    function giudica(e, annullo) {
      const da = base || prima;
      base = null;
      const c0 = chiavi(da.contrasti), c1 = chiavi(e.contrasti);
      const tolti = da.contrasti.filter(c => !c1.has(c.k));
      const creati = annullo ? [] : e.contrasti.filter(c => !c0.has(c.k));
      if (creati.length) {
        violato = true;
        sbagliato = null;
        const nuove = regoleDi(creati), vecchie = regoleDi(tolti);
        const x = indizio(e.cosa + ' Viola ' + elenco(nuove) + ' (' + racconta(creati) + ').');
        x.evidenzia = 'Viola ' + elenco(nuove);                    // ciò che il pannello mette in ambra con ✗
        lista.push(x);
        if (tolti.length && nuove.some(r => !vecchie.includes(r))) {
          x.fatto = 'Correzione: tolto un contrasto di ' + elenco(vecchie) + ', ne crea uno di ' + elenco(nuove) + ' (' + racconta(creati) + ').';
          x.evidenzia = 'ne crea uno di ' + elenco(nuove);
          if (nuove.length === 1) {
            x.verso = 'contro';
            x.daVerificare = true;
            x.alternativa = 'Può stare ancora spostando i pezzi.';
          }
        } else aperte.push({ x: x, k: chiavi(creati), regole: nuove });
        if (nuove.length > 1) x.fatto += ' Più regole insieme.';
        return;
      }
      if (sbagliato && !e.contrasti.length && e.pezzi >= sbagliato.pezzi) {
        const fatto = 'Dopo un controllo sbagliato ha tolto i contrasti senza crearne';
        if (e.aiuti) lista.push(indizio(fatto + ' (dopo un aiuto).'));
        else lista.push(indizio(fatto + '.', 'a favore', 'Può aver seguito le celle evidenziate dal controllo.'));
        sbagliato = null;
      }
    }

    o.eventi.forEach(e => {
      if (e.tipo === 'azzera') { prima = vuoto; base = null; aperte = []; sbagliato = null; return; }
      if (e.tipo === 'controllo') {
        if (!e.contrasti.length && !e.risolto) return;                           // pezzi mancanti: non conta
        if (base) giudica(Object.assign({}, e, { cosa: 'Al controllo.' }), false);
        prosegue(e, 'ha chiesto il controllo');
        controlli++;
        if (e.risolto) {
          if (controlli === 1) {
            const fatto = 'Schema giusto al primo controllo';
            if (e.aiuti) lista.push(indizio(fatto + ', dopo un aiuto.'));
            else lista.push(indizio(fatto + ', senza aiuti.', 'a favore', 'Può aver indovinato una scelta.'));
          }
        } else sbagliato = { pezzi: e.pezzi };
        prima = e;
        return;
      }
      if (e.contrasti.length) violato = true;
      const riferimento = base || prima;
      if (e.pezzi < riferimento.pezzi) {                                        // un pezzo è tornato nel vassoio
        base = riferimento;
        const c = chiavi(e.contrasti);
        aperte = aperte.filter(a => [...a.k].some(k => c.has(k)));
      } else if (e.tipo === 'annulla') {
        const c = chiavi(e.contrasti);
        aperte = aperte.filter(a => [...a.k].some(k => c.has(k)));
        giudica(e, true);
      } else {
        prosegue(e, 'ha messo un altro pezzo');
        giudica(e, false);
      }
      prima = e;
    });
    if (!lista.length) lista.push(indizio(violato ? 'Nessun contrasto rimasto a schema intero.' : 'Nessun contrasto finora.'));
    return lista;
  }

  /* Conteggi di un gruppo di prove (serve l'elenco intero per «già capita»). Solo le prove chiuse. */
  function conta(prove) {
    const c = { occasioni: 0, nonOsservate: 0, favore: 0, contro: 0, senzaVerso: 0 };
    prove.forEach((p, i) => {
      if (p.app !== APP || !p.esito || !p.osservanza) return;
      if (perche(p.osservanza)) { c.nonOsservate++; return; }
      c.occasioni++;
      indizi(prove, i).forEach(x => { c[x.verso === 'a favore' ? 'favore' : x.verso === 'contro' ? 'contro' : 'senzaVerso']++; });
    });
    return c;
  }

  function testo(c) {
    const non = c.nonOsservate ? ' Prove senza occasione: ' + c.nonOsservate + '.' : '';
    if (!c.occasioni) return 'Nessuna occasione: non osservata.' + non;
    return (c.occasioni === 1 ? '1 occasione' : c.occasioni + ' occasioni') + '. Indizi a favore: ' + c.favore +
      ' · contro: ' + c.contro + ' · senza verso: ' + c.senzaVerso + '.' + non;
  }

  return { APP: APP, contrasti: contrasti, racconta: racconta, serve: serve, testoServe: testoServe, nuovo: nuovo, capita: capita,
    indizi: indizi, conta: conta, testo: testo };
});
