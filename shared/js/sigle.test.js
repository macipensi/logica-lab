// Ogni app pubblicata ha la sua sigla nell'elenco del nucleo (v1/js/suite-elenco.js): senza, resoconto e dati la segnano come sconosciuta.
// Uso: node shared/js/sigle.test.js
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const ELENCO = require(path.join(__dirname, '..', '..', '..', 'nucleo', 'v1', 'js', 'suite-elenco.js'));

const ctx = {}; ctx.window = ctx; vm.createContext(ctx);
['suite.js', 'apps.js'].forEach(f => vm.runInContext(fs.readFileSync(path.join(__dirname, f), 'utf8'), ctx, { filename: f }));
const mia = ELENCO.perChiave(ctx.LogicaLab.suite.chiave);
const mancano = ctx.LogicaLab.apps.filter(a => a.status !== 'soon' && !(mia && mia.app[a.id])).map(a => a.id);
if (mancano.length) { console.log('✗ manca la sigla di ' + mancano.join(', ')); process.exit(1); }
console.log('Tutte le app hanno una sigla.');
