/* La sessione del pannello Hashi: node shared/js/hashi-sessione.test.js */
'use strict';
const fs = require('fs');
const path = require('path');
const S = require('./hashi-sessione.js');
const P = require('./hashi-persistenza.js');

let errori = 0;
const ok = (c, msg) => { if (!c) { errori++; console.log('✗ ' + msg); } };
const memoria = (iniziale) => {
  const m = Object.assign({}, iniziale);
  return { m: m, getItem: k => k in m ? m[k] : null, setItem: (k, v) => { m[k] = String(v); }, removeItem: k => { delete m[k]; } };
};
const prova = (id, o) => Object.assign({ id: id, app: 'hashi-apertura', grado: 'Passeggiata', codice: 'g1-1', inizio: Number(id),
  esito: 'risolta', errori: 0, aiuti: 0, ricomincia: [], standard: null, nuovo: null, righe: [] }, o);
const riga = fatto => ({ tipo: 'ponte', fatto: fatto, forse: '', t: 0 });
const nome = a => a;

/* Tre prove in due app, in ordine, e restano; i dati dei ragazzi non si toccano */
const altri = { 'logicalab.progress.v1': '{"a":1}', 'logicalab.sessions.v2': '{"b":2}' };
const m = memoria(altri);
S.salva(m, prova('3', { app: 'hashi-errori' }));
S.salva(m, prova('1'));
S.salva(m, prova('2', { errori: 1 }));
S.salva(m, prova('2', { errori: 2 }));
let e = S.elenco(m);
ok(e.length === 3 && e.map(p => p.id).join() === '1,2,3' && e[1].errori === 2, 'tre prove in ordine, aggiornate sul posto');
ok(Object.keys(altri).every(k => m.m[k] === altri[k]) && Object.keys(m.m).length === 3, 'si scrive solo la chiave del pannello');
S.svuota(m);
ok(S.elenco(m).length === 0 && Object.keys(m.m).length === 2, '«Nuova sessione» svuota solo il pannello');
ok(S.elenco(memoria({ [S.CHIAVE]: 'non è json' })).length === 0, 'archivio illeggibile');
ok(S.salva({ getItem: () => null, setItem: () => { throw new Error('pieno'); } }, prova('1')).salvata === false, 'spazio del browser finito');

/* Senza esito: interrotta, tranne la prova aperta in questa scheda */
S.salva(m, prova('1', { esito: null, errori: 1 }));
ok(S.elenco(m)[0].esito === 'interrotta', 'interrotta');
ok(S.elenco(m, prova('1', { esito: null }))[0].esito === null, 'aperta qui: in corso');
ok(/prova interrotta/.test(P.indizi(S.elenco(m)[0])[0].fatto) && !P.indizi(S.elenco(m)[0])[0].verso, 'interrotta: nessun verso');

/* Occasioni e versi */
let prove = [prova('1')];
ok(S.testoPersistenza(S.conta(prove, P.indizi)) === 'Nessuna occasione: non osservata.', 'nessuna occasione');
prove.push(prova('2', { errori: 1 }));
ok(/insufficienti/.test(S.testoPersistenza(S.conta(prove, P.indizi))), 'una sola occasione');
prove.push(prova('3', { errori: 1, esito: 'abbandonata' }), prova('4', { errori: 1, ricomincia: [5], standard: 60 }),
  prova('5', { errori: 1, esito: 'soluzione mostrata' }), prova('6', { errori: 1, esito: null }));
const c = S.conta(prove, P.indizi);
ok(c.occasioni === 4 && c.favore === 1 && c.contro === 1 && c.discordi === 1 && c.senzaVerso === 1 && c.inCorso === 1, 'conteggi');
ok(!/media|punteggio|%/i.test(S.testoPersistenza(c)), 'nessuna media né punteggio');

/* Dopo un abbandono: la prova successiva, senza verso */
ok(/^Poi: hashi-apertura, Passeggiata, risolta\.$/.test(S.dopo(prove, 2, nome)), 'prova successiva');
ok(S.dopo(prove, 1, nome) === '' && S.dopo([prova('1', { esito: 'abbandonata' })], 0, nome) === '', 'solo dopo un abbandono');

/* Limite di spazio: via le azioni delle prove più vecchie, il riepilogo resta */
const piccola = memoria();
const lunga = id => prova(id, { errori: 1, righe: [riga('x'.repeat(400))] });
S.salva(piccola, lunga('1'), 1500);
S.salva(piccola, lunga('2'), 1500);
const esito = S.salva(piccola, lunga('3'), 1500);
e = S.elenco(piccola);
ok(esito.tagliate >= 1 && e.length === 3 && e[0].tagliata && !e[0].righe.length && e[0].errori === 1 && e[2].righe.length === 1,
  'si tagliano le più vecchie');

/* Il testo da copiare */
const t = S.testo([prova('1', { nuovo: true, righe: [riga('Ha tracciato un ponte.')] })], P.indizi, nome, P);
ok(/RIEPILOGO/.test(t) && /Schema nuovo: sì/.test(t) && /Ha tracciato un ponte/.test(t) && /Pianificazione: non ancora definito/.test(t), 'testo');

/* I tempi nel testo: al decimo per le prove nuove, secondi interi per quelle salvate prima */
const nuova = S.testo([prova('1', { ms: true, tempo: 125340, righe: [Object.assign(riga('Uno.'), { dopoMs: null }), Object.assign(riga('Due.'), { dopoMs: 640 })] })], P.indizi, nome, P);
ok(/durata 2:05,3/.test(nuova) && /dopo 0,6 s  Due\./.test(nuova) && !/dopo[^\n]*Uno\./.test(nuova), 'testo al decimo');
const vecchia = S.testo([prova('1', { tempo: 40, righe: [Object.assign(riga('Due.'), { dopo: 3 })] })], P.indizi, nome, P);
ok(/durata 40 s/.test(vecchia) && /dopo 3 s  Due\./.test(vecchia) && !/\d,\d/.test(vecchia), 'vecchia sessione senza decimi');

ok(!S.gesto('inizio') && !S.gesto('comando') && S.gesto('ponte') && S.gesto('appunto') && S.gesto('sbagliata'), 'che cosa è un gesto');

/* Il radar: quota a favore per indicatore, mai zero per un dato mancante */
const finto = (favore, contro) => ({ APP: 'x', conta: () => ({ favore: favore, contro: contro }) });
const conErrori = [prova('1', { errori: 1 }), prova('2', { errori: 2 }), prova('3', { errori: 1, esito: 'abbandonata' })];
let assi = S.radar(conErrori, P.indizi, finto(0, 2), finto(3, 0));
ok(assi.map(a => a.sigla).join() === 'ORI,OSS,PER' && assi.map(a => a.percento).join() === '100,0,67', 'i tre assi, 0% e 100%');
ok(/67%: 2 a favore su 3 prove/.test(S.testoAsse(assi[2])), 'conteggi accanto al valore');
assi = S.radar([], P.indizi, finto(1, 0), finto(0, 0));
ok(assi.every(a => a.percento === null) && /dati insufficienti \(1 controllo/.test(S.testoAsse(assi[1])), 'sotto due indizi non c\'è valore');
assi = S.radar([prova('1'), prova('2', { errori: 1, esito: 'soluzione mostrata' })], P.indizi, finto(1, 1), finto(0, 0));
ok(assi[2].con === 0 && assi[1].percento === 50, 'senza verso e non osservato non contano');

S.APP.forEach(app => {
  const html = fs.readFileSync(path.join(__dirname, '..', '..', 'apps', app, 'index.html'), 'utf8');
  const a = html.indexOf('hashi-sessione.js');
  ok(a > 0 && a < html.indexOf('hashi-annota.js'), app + ': carica la sessione prima del pannello');
});

console.log(errori ? errori + ' errori' : 'Tutto bene.');
process.exit(errori ? 1 : 0);
