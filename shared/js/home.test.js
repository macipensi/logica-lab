/* Controlli su «Nuova» e nomi brevi: node shared/js/home.test.js */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ctx = { document: { getElementById: () => null } };
ctx.window = ctx;
ctx.LogicaLab = {};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', '..', '..', 'nucleo', 'v1', 'js', 'home.js'), 'utf8'), ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, 'apps.js'), 'utf8'), ctx);
const N = ctx.LogicaLab.home.eNuova;

let errori = 0, prove = 0;
function ok(c, m) { prove++; if (!c) { errori++; console.log('✗ ' + m); } }
const il = (a, m, g, h) => new Date(a, m - 1, g, h || 0);

ok(N('2026-12-13', il(2026, 12, 13)), 'nuova il giorno stesso');
ok(N('2026-12-13', il(2027, 1, 11, 23)), 'nuova fino al 30º giorno compreso');
ok(!N('2026-12-13', il(2027, 1, 12)), 'poi sparisce');
ok(!N('2026-12-13', il(2026, 12, 12)), 'non prima della pubblicazione');
ok(!N(undefined, il(2026, 12, 13)) && !N('ieri', il(2026, 12, 13)), 'senza data valida niente etichetta');
ctx.LogicaLab.apps.filter(a => a.status !== 'soon').forEach(a => {
  ok(/^\d{4}-\d{2}-\d{2}$/.test(a.pubblicata || ''), a.id + ': manca la data di pubblicazione');
});

console.log(errori ? errori + ' errori su ' + prove : 'Tutto a posto (' + prove + ' controlli)');
process.exit(errori ? 1 : 0);
