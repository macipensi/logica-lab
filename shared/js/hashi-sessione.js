/* Logica Lab – la sessione del pannello del docente (?annota): memoria, conteggi e testo da copiare.
   È la sola cosa che il pannello salva, sotto una chiave sua: non legge né scrive partite, progressi e sessioni dei ragazzi.
   Resta al cambio di schema, di app e dopo aver ricaricato; la svuota solo «Nuova sessione».
   Nessuna media fra indicatori e nessun confronto tra serie diverse. La scheda «Radar» mostra, per indicatore, la sola
   quota degli indizi a favore tra quelli con un verso: è una misura sperimentale, non una valutazione.
   Funziona anche in Node (per i test):  node shared/js/hashi-sessione.test.js */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else { root.LogicaLab = root.LogicaLab || {}; root.LogicaLab.hashiSessione = factory(); }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const CHIAVE = 'logicalab.annota.v1';
  /* Circa 1 MB (il browser usa 2 byte a carattere): lo spazio è condiviso con le altre suite. */
  const LIMITE = 500000;

  /* Le app Hashi, nell'ordine della Home. */
  const APP = ['hashi-errori', 'hashi-errori-2-ponti', 'hashi-apertura', 'hashi-completamento'];
  const INDICATORI = [['ORI', 'Orientamento'], ['OSS', 'Osservanza'], ['PIA', 'Pianificazione'], ['PER', 'Persistenza']];

  /* Le azioni che da sole non fanno entrare una prova nella sessione: uno schema solo aperto non conta. */
  const SENZA_GESTI = ['inizio', 'fine', 'comando', 'vuoto', 'respinta'];
  const gesto = tipo => !SENZA_GESTI.includes(tipo);

  function leggi(memoria) {
    try {
      const db = JSON.parse(memoria.getItem(CHIAVE));
      if (db && db.v === 1 && Array.isArray(db.prove)) return db;
    } catch (e) { /* illeggibile: si riparte */ }
    return { v: 1, prove: [] };
  }

  /* Aggiunge o aggiorna una prova. Si rilegge ogni volta, così due schede aperte non si cancellano a vicenda.
     Oltre il limite si tolgono le azioni delle prove più vecchie, tenendo il riepilogo. */
  function salva(memoria, prova, limite) {
    const db = leggi(memoria), max = limite || LIMITE;
    const i = db.prove.findIndex(p => p.id === prova.id);
    const copia = JSON.parse(JSON.stringify(prova));
    if (i < 0) db.prove.push(copia); else db.prove[i] = copia;
    db.prove.sort((a, b) => a.inizio - b.inizio);
    let testoDb = JSON.stringify(db), tagliate = 0;
    for (let k = 0; testoDb.length > max && k < db.prove.length; k++) {
      const p = db.prove[k];
      if (p.id === prova.id || !p.righe.length) continue;
      p.righe = [];
      p.tagliata = true;
      tagliate++;
      testoDb = JSON.stringify(db);
    }
    try { memoria.setItem(CHIAVE, testoDb); } catch (e) { return { salvata: false, tagliate: 0 }; }
    return { salvata: true, tagliate: tagliate };
  }

  function svuota(memoria) {
    try { memoria.removeItem(CHIAVE); } catch (e) { /* ignora */ }
  }

  /* Le prove in ordine. Una prova senza esito che non è quella aperta in questa scheda è stata interrotta
     (pagina ricaricata o chiusa, cambio di app). */
  function elenco(memoria, aperta) {
    const prove = leggi(memoria).prove.filter(p => !aperta || p.id !== aperta.id);
    if (aperta) prove.push(aperta);
    return prove.sort((a, b) => a.inizio - b.inizio)
      .map(p => p.esito || (aperta && p.id === aperta.id) ? p : Object.assign({}, p, { esito: 'interrotta' }));
  }

  /* Un'occasione di persistenza: una prova chiusa con almeno un errore o un «Ricomincia». */
  const occasione = p => !!p.esito && (p.errori > 0 || p.ricomincia.length > 0);

  /* Conteggi di un gruppo di prove. indizi = hashiPersistenza.indizi. */
  function conta(prove, indizi) {
    const c = { prove: prove.length, risolte: 0, soluzione: 0, abbandonate: 0, interrotte: 0, inCorso: 0,
      occasioni: 0, favore: 0, contro: 0, discordi: 0, senzaVerso: 0 };
    const campo = { 'risolta': 'risolte', 'soluzione mostrata': 'soluzione', 'abbandonata': 'abbandonate', 'interrotta': 'interrotte' };
    prove.forEach(p => {
      c[campo[p.esito] || 'inCorso']++;
      if (!occasione(p)) return;
      c.occasioni++;
      const versi = indizi(p).map(x => x.verso), a = versi.includes('a favore'), b = versi.includes('contro');
      c[a && b ? 'discordi' : a ? 'favore' : b ? 'contro' : 'senzaVerso']++;
    });
    return c;
  }

  const quante = (n, una, tante) => n + ' ' + (n === 1 ? una : tante);

  function testoProve(c) {
    const parti = [[c.risolte, 'risolta', 'risolte'], [c.soluzione, 'con la soluzione', 'con la soluzione'],
      [c.abbandonate, 'abbandonata', 'abbandonate'], [c.interrotte, 'interrotta', 'interrotte'], [c.inCorso, 'in corso', 'in corso']]
      .filter(x => x[0]).map(x => quante(x[0], x[1], x[2]));
    return quante(c.prove, 'prova', 'prove') + (parti.length ? ': ' + parti.join(', ') : '') + '.';
  }

  function testoPersistenza(c) {
    if (!c.occasioni) return 'Nessuna occasione: non osservata.';
    if (c.occasioni === 1) return '1 occasione: osservazioni insufficienti.';
    return c.occasioni + ' occasioni. A favore: ' + c.favore + ' · contro: ' + c.contro +
      ' · discordi: ' + c.discordi + ' · senza verso: ' + c.senzaVerso + '.';
  }

  /* Sotto questo numero di indizi con verso un asse del radar non ha un valore (mai zero per un dato mancante). */
  const MINIMO = 2;

  /* Gli assi del radar: quota a favore su (a favore + contro). Senza verso, discordi e non osservati non contano.
     Orientamento conta indizi, osservanza controlli, persistenza prove. fonte = id dell'app, o null se sono tutte. */
  function radar(prove, indizi, oss, ori) {
    const asse = (sigla, c, unita, uno, fonte) => {
      const con = c.favore + c.contro;
      return { sigla: sigla, nome: INDICATORI.find(x => x[0] === sigla)[1], fonte: fonte, favore: c.favore, contro: c.contro,
        con: con, unita: con === 1 ? uno : unita, percento: con < MINIMO ? null : Math.round(100 * c.favore / con) };
    };
    return [asse('ORI', ori.conta(prove), 'indizi', 'indizio', ori.APP),
      asse('OSS', oss.conta(prove), 'controlli', 'controllo', oss.APP),
      asse('PER', conta(prove, indizi), 'prove', 'prova', null)];
  }

  const testoAsse = a => a.percento === null
    ? 'dati insufficienti (' + a.con + ' ' + a.unita + ' con verso, ne servono ' + MINIMO + ').'
    : a.percento + '%: ' + a.favore + ' a favore su ' + a.con + ' ' + a.unita + ' con verso.';

  /* Per un abbandono si mostra la prova che è venuta dopo, senza verso. */
  function dopo(prove, i, nomeApp) {
    if (prove[i].esito !== 'abbandonata') return '';
    const s = prove[i + 1];
    return s ? 'Poi: ' + nomeApp(s.app) + ', ' + s.grado + ', ' + (s.esito || 'in corso') + '.' : '';
  }

  const due = n => (n < 10 ? '0' : '') + n;
  function orario(t) {
    const d = new Date(t);
    return due(d.getDate()) + '/' + due(d.getMonth() + 1) + ' ' + due(d.getHours()) + ':' + due(d.getMinutes()) + ':' + due(d.getSeconds());
  }
  const nuovo = v => v === true ? 'sì' : v === false ? 'no' : 'non indicato';

  /* L'intera sessione, da copiare. tempi = hashiPersistenza (durataDi, dopoDi); oss = hashiOsservanza; ori = hashiOrientamento. */
  function testo(prove, indizi, nomeApp, tempi, oss, ori, sb, sd) {
    const hashi = prove.filter(p => APP.includes(p.app));
    const r = ['SESSIONE (pannello del docente)', '', 'RIEPILOGO', 'Serie Hashi', testoProve(conta(hashi, indizi)),
      'Orientamento, ' + (ori ? nomeApp(ori.APP) + ': ' + ori.testo(ori.conta(prove)) : 'non ancora definito.'),
      'Pianificazione: non ancora definito.',
      'Osservanza, ' + (oss ? nomeApp(oss.APP) + ': ' + oss.testo(oss.conta(prove)) : 'non ancora definito.'),
      'Persistenza, serie: ' + testoPersistenza(conta(hashi, indizi))];
    APP.forEach(a => r.push('Persistenza, ' + nomeApp(a) + ': ' + testoPersistenza(conta(prove.filter(p => p.app === a), indizi))));
    if (sb) {
      r.push('', 'Serie Star Battle', testoProve(conta(prove.filter(p => p.app === sb.APP), indizi)),
        'Osservanza, ' + nomeApp(sb.APP) + ': ' + sb.testo(sb.conta(prove)),
        'Orientamento, pianificazione e persistenza: non ancora definiti.');
    }
    if (sd) {
      r.push('', 'Serie Sudoku', testoProve(conta(prove.filter(p => p.app === sd.APP), indizi)),
        'Osservanza, ' + nomeApp(sd.APP) + ': ' + sd.testo(sd.conta(prove)),
        'Orientamento, pianificazione e persistenza: non ancora definiti.');
    }
    r.push('', 'PROVE');
    prove.forEach((p, i) => {
      const durata = tempi.durataDi(p);
      r.push('', (i + 1) + '. ' + nomeApp(p.app) + ' · ' + p.grado + ' · ' + p.codice + ' · ' + orario(p.inizio) + ' · ' + (p.esito || 'in corso') +
        (durata ? ' · durata ' + durata : ''),
        '   Schema nuovo: ' + nuovo(p.nuovo));
      const riga = (x, prima) => '   - ' + prima + x.fatto + (x.verso ? ' [' + x.verso + (x.daVerificare ? ', da verificare' : '') + ']' : '') +
        (x.alternativa ? ' Oppure: ' + x.alternativa : '');
      if (ori) ori.indizi(p, tempi.alDecimo).forEach(x => r.push(riga(x, 'Orientamento. ')));
      indizi(p).forEach(x => r.push(riga(x, '')));
      if (oss) {
        if (p.app === oss.APP && p.osservanza) r.push('   Serve il collegamento: ' + p.osservanza.serve + '.');
        oss.indizi(prove, i).forEach(x => r.push(riga(x, 'Osservanza. ')));
      }
      if (sb) {
        if (p.app === sb.APP && p.osservanza) r.push('   Regole richieste: ' + sb.testoServe(p.osservanza.serve) + '.');
        sb.indizi(prove, i).forEach(x => r.push(riga(x, 'Osservanza. ')));
      }
      if (sd) {
        if (p.app === sd.APP && p.osservanza) {
          r.push('   Regole richieste: ' + sd.testoServe(p.osservanza.serve) + '.',
            '   Aiuti visivi: ' + (p.osservanza.visivi.join(', ') || 'nessuno') + '.');
        }
        sd.indizi(prove, i).forEach(x => r.push(riga(x, 'Osservanza. ')));
      }
      if (dopo(prove, i, nomeApp)) r.push('   ' + dopo(prove, i, nomeApp));
      if (p.tagliata) r.push('   Azioni non più conservate (spazio esaurito).');
      p.righe.forEach(x => {
        const dopoRiga = tempi.dopoDi(x);
        r.push('   ' + orario(x.t).slice(6) + (dopoRiga ? ' · ' + dopoRiga : '') + '  ' + x.fatto + (x.forse ? '  (' + x.forse + ')' : ''));
      });
    });
    return r.join('\n');
  }

  return { CHIAVE: CHIAVE, LIMITE: LIMITE, APP: APP, INDICATORI: INDICATORI, gesto: gesto, leggi: leggi, salva: salva,
    svuota: svuota, elenco: elenco, occasione: occasione, conta: conta, testoProve: testoProve,
    testoPersistenza: testoPersistenza, MINIMO: MINIMO, radar: radar, testoAsse: testoAsse, dopo: dopo, orario: orario, testo: testo };
});
