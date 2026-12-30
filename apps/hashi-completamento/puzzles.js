/* =========================================================
   Hashi: ponti e numeri – gradi e passi di questa app.
   Regole, generatore, controllo e aiuti stanno in shared/js/hashi-completamento.js.
   Funziona sia nel browser (window.HashiCompletamento) sia in Node: node puzzles.test.js

   Il GRADO dice quanto è nascosta la deduzione che serve (tier: 1 isola con il numero, 2 «?» e totale, 3 collegamento):
     Passeggiata  basta un'isola con il numero alla volta; i ponti mancanti sono detti
     Sfida        serve ragionare anche sulla «?» o sul totale; i ponti mancanti sono detti
     Impresa      serve sapere che le isole sono tutte collegate
     Leggenda     il collegamento serve più volte
   Il PASSO (progressione dentro il grado, ladder.js) decide la misura:
     n = lato, k = isole, miss = collegamenti mancanti (le «?» sono circa la metà).
   ========================================================= */
(function (root, factory) {
  const isNode = typeof module === 'object' && module.exports;
  const motore = isNode ? require('../../shared/js/hashi-completamento.js') : root.LogicaLab.hashiCompletamento;
  if (isNode) module.exports = factory(motore);
  else root.HashiCompletamento = factory(motore);
})(typeof self !== 'undefined' ? self : this, function (motore) {
  'use strict';

  const LEVEL_ORDER = ['esploratore', 'avventuriero', 'esperto', 'maestro'];
  const s = (n, k, miss) => ({ n, k, miss });
  const LEVELS = {
    esploratore: { name: 'Passeggiata', told: true, tier: [1, 1], steps: [s(5, 7, 3), s(6, 9, 4), s(6, 10, 5), s(7, 12, 6)] },
    avventuriero: { name: 'Sfida', told: true, tier: [2, 2], steps: [s(6, 9, 5), s(7, 11, 6), s(7, 12, 7), s(8, 15, 8)] },
    esperto: { name: 'Impresa', told: false, tier: [3, 3], steps: [s(7, 11, 5), s(7, 13, 6), s(8, 15, 7), s(8, 17, 8)] },
    maestro: { name: 'Leggenda', told: false, tier: [3, 3], uses: 3, steps: [s(8, 16, 8), s(8, 18, 9), s(9, 20, 10), s(9, 22, 11)] }
  };

  return motore.create({ levelOrder: LEVEL_ORDER, levels: LEVELS });
});
