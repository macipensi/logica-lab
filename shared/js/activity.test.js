// Test della lezione: apertura, chiusura, rientro, scadenza. Uso: node shared/js/activity.test.js
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const MIN = 60 * 1000, ORA = 60 * MIN;
const clock = { now: new Date(2026, 11, 23, 9, 0).getTime() };
class FakeDate extends Date {
  constructor(...a) { if (a.length) super(...a); else super(clock.now); }
  static now() { return clock.now; }
}
class Store {
  constructor() { this.m = {}; }
  getItem(k) { return Object.prototype.hasOwnProperty.call(this.m, k) ? this.m[k] : null; }
  setItem(k, v) { this.m[k] = String(v); }
  removeItem(k) { delete this.m[k]; }
  get length() { return Object.keys(this.m).length; }
  key(i) { return Object.keys(this.m)[i]; }
}
function scheda(local, tab) {
  const ctx = {
    document: { addEventListener() {}, dispatchEvent() {}, hidden: false },
    CustomEvent: class { constructor(n) { this.type = n; } },
    localStorage: local, sessionStorage: tab || new Store(),
    setInterval() {}, addEventListener() {}, Date: FakeDate
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  ['apps.js', 'levels.js', 'lesson-key.js', 'activity.js', 'progress.js', 'session.js', 'default-lesson.js'].forEach(f =>
    vm.runInContext(fs.readFileSync((require('fs').existsSync(path.join(__dirname, f)) ? path.join(__dirname, f) : path.join(__dirname, '..', '..', '..', 'nucleo', 'v1', 'js', f)), 'utf8'), ctx, { filename: f }));
  return ctx.LogicaLab;
}

let errori = 0, prove = 0;
function ok(cond, msg) { prove++; if (!cond) { errori++; console.log('✗ ' + msg); } }
const K = require('./lesson-key.js');
const chiave = classe => K.build(classe || '2B', clock.now);
const prova = L => L.session.record({ app: 'hashi-errori', appTitle: 'Hashi', level: 'Passeggiata', solved: true });
const archivio = local => JSON.parse(local.getItem('logicalab.sessions.v2') || '{"sessions":[]}').sessions;

/* senza chiave: parte con la prima sessione, si riprende dopo una chiusura */
{
  const local = new Store(), tab = new Store();
  const L = scheda(local, tab), A = L.activity;
  ok(A.onOpen() === 'nessuna' && A.currentId() === null, 'all\'inizio non c\'è lezione');
  L.progress.saveGame('hashi-errori', { n: 1 });
  local.setItem('logicalab.tema.v1', JSON.stringify({ id: 'scuro', at: clock.now, activity: null }));
  prova(L);
  const id = A.currentId();
  ok(id && A.current().code === null && archivio(local)[0].activity === id, 'la prima prova apre la lezione e ne fa parte');
  ok(L.progress.loadGame('hashi-errori').n === 1 && local.getItem('logicalab.game.v1') === null, 'la partita già cominciata passa nella lezione');
  ok(JSON.parse(local.getItem('logicalab.tema.v1')).activity === id, 'il tema scelto resta');
  L.session.setName('Giulia');
  ok(A.who(id).name === 'Giulia', 'il nome viene dalla sessione');
  clock.now += 30 * MIN;
  ok(A.onOpen() === 'continua', 'dopo 30 minuti fermi si continua, senza domande');
  const dopo = scheda(local);
  ok(dopo.activity.onOpen() === 'continua' && dopo.session.list().length === 1, 'riaperta dopo una chiusura: si riprende');
  clock.now += 31 * MIN;
  const tardi = scheda(local);
  ok(tardi.activity.onOpen() === 'verifica' && tardi.activity.resolve(false) === 'finita', 'riaperta da scaduta');
  ok(archivio(local).length === 0 && A.list().length === 0 && local.getItem('logicalab.game.v1:' + id) === null, 'si cancella tutto, subito');
}

/* con la chiave */
{
  const local = new Store(), tab = new Store();
  const L = scheda(local, tab), A = L.activity;
  A.onOpen();
  ok(A.start('ciao').ok === false && A.currentId() === null, 'chiave sbagliata: niente lezione');
  const c = chiave(), r = A.start(c), id = r.activity.id;
  ok(r.ok && A.currentId() === id && r.activity.endsAt === clock.now + ORA, 'aperta, dura un\'ora');
  ok(A.start(c).uguale === true && A.list().length === 1, 'stessa chiave: si continua');
  prova(L); L.progress.saveGame('hashi-errori', { n: 7 });
  clock.now += 20 * MIN;
  ok(A.onOpen() === 'continua', 'ricaricare o stare fermi non chiede la chiave');

  let N = scheda(local);
  ok(N.activity.onOpen() === 'verifica' && N.activity.currentId() === null && N.session.list().length === 0, 'dopo una chiusura le sessioni non si vedono');
  ok(N.activity.resolve(true) === 'entra' && N.activity.currentId() === id, 'seconda scheda con la prima aperta: si entra');
  N = scheda(local);
  N.activity.onOpen();
  ok(N.activity.resolve(false) === 'chiave' && N.activity.currentId() === null, 'altrimenti serve la chiave');
  clock.now += 35 * MIN; A.update(a => { a.endsAt = a.startedAt + 2 * ORA; });
  clock.now += 30 * MIN;                                 // un'ora e 25: la chiave non vale più per entrare altrove
  ok(scheda(new Store()).activity.start(c).motivo === 'scaduta', 'su un altro computer è scaduta');
  ok(N.activity.start(c).activity.id === id && N.session.list().length === 1 && N.progress.loadGame('hashi-errori').n === 7, 'qui si rientra e si ritrova tutto');

  N = scheda(local);
  N.activity.onOpen(); N.activity.resolve(false); N.activity.leave();
  ok(N.session.list().length === 0 && N.lesson.type() === null, '«Continua senza chiave»');
  prova(N);
  const libera = N.activity.currentId();
  ok(libera !== id && N.activity.list().length === 2, 'comincia una lezione nuova, l\'altra resta da parte');
  const q = N.activity.start(c);
  ok(q.chiedi && !q.activity && N.activity.currentId() === libera, 'prima di rientrare si chiede di chi è l\'allenamento');
  N.activity.start(c, true);
  ok(N.activity.currentId() === id && N.session.list().length === 2 && N.activity.list().length === 1, 'unito alla lezione con la chiave');
  ok(N.activity.current().da === libera, 'e le misure sanno che è la stessa');

  N = scheda(local); N.activity.onOpen(); N.activity.resolve(false); N.activity.leave();
  clock.now += 36 * MIN;
  ok(scheda(local).activity.onOpen() === 'nessuna' && archivio(local).length === 0, 'una lezione da parte si cancella alla scadenza');
}

/* chiave a lezione cominciata, allenamento di un altro; chiave di un'altra classe */
{
  const local = new Store(), L = scheda(local, new Store()), A = L.activity;
  A.onOpen(); prova(L); L.progress.saveGame('hashi-errori', { n: 1 });
  const da = A.currentId();
  A.start(chiave(), false);
  ok(archivio(local).length === 0 && local.getItem('logicalab.game.v1:' + da) === null && A.list().length === 1, '«No, cancellalo»');
  prova(L);
  const prima = A.currentId();
  clock.now += 5 * MIN;
  const r = A.start(chiave('3C'));
  ok(r.activity && r.activity.id !== prima && L.session.list().length === 0 && A.list().length === 2, 'un\'altra chiave: la lezione di prima resta da parte');
  clock.now += ORA + MIN;
  A.start(chiave('1A'));
  ok(A.list().filter(a => a.classe === '3C').length === 0, 'una lezione scaduta si cancella con la chiave nuova');
}

/* scadenza a pagina aperta */
{
  const local = new Store(), tab = new Store(), L = scheda(local, tab), A = L.activity;
  A.onOpen(); prova(L);
  const id = A.currentId();
  for (let i = 0; i < 20; i++) { clock.now += 5 * MIN; ok(!L.lesson.touch() && A.onOpen() === 'continua', 'chi sta lavorando non viene interrotto alla scadenza'); }
  clock.now += 11 * MIN;
  ok(A.ended() && L.lesson.touch() && A.list().length === 0 && archivio(local).length === 0, 'scaduta e più di 10 minuti fermi: il primo gesto la cancella');
  clock.now = new Date(2026, 11, 23, 23, 30).getTime();
  prova(L);
  clock.now += 35 * MIN; ok(!L.lesson.touch(), 'passata la mezzanotte, non ancora scaduta: resta');
  for (let i = 0; i < 4; i++) { clock.now += 5 * MIN; L.lesson.touch(); }
  clock.now += 6 * MIN;
  ok(L.lesson.touch(), 'scaduta e un altro giorno: finisce');
}

/* alla prima apertura della 1.62.0 si toglie ciò che c'era prima */
{
  const local = new Store();
  local.setItem('logicalab.activity.v1', JSON.stringify({ current: 'VECCHIA', items: [{ id: 'VECCHIA', code: 'LL1-2B-261223-60-A-PA' }] }));
  ['logicalab.sessions.v2', 'logicalab.game.v1', 'logicalab.game.v1:VECCHIA', 'logicalab.progress.v1', 'logicalab.lesson.v1', 'logicalab.settings.v1', 'labirinti.sessions.v2'].forEach(k => local.setItem(k, '{}'));
  const A = scheda(local).activity;
  ok(A.onOpen() === 'nessuna' && Object.keys(local.m).sort().join() === 'labirinti.sessions.v2,logicalab.activity.v1,logicalab.settings.v1', 'restano le impostazioni e le altre suite: ' + Object.keys(local.m));
}

console.log(errori === 0 ? 'OK: ' + prove + ' controlli sulla lezione' : errori + ' errori su ' + prove + ' controlli');
process.exit(errori ? 1 : 0);
