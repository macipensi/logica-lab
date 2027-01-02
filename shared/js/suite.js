/* L'identità di questa suite, letta dal nucleo comune (https://github.com/macipensi/nucleo).
   Va caricato per primo, prima di settings.js. Non cambiare `chiave`: le sessioni salvate si perderebbero. */
window.LogicaLab = window.LogicaLab || {};
LogicaLab.suite = {
  nome: 'Logica Lab',
  motto: 'esercizi di ragionamento logico',
  chiave: 'logicalab',
  chiaveFile: 'logica-lab',
  lezioneComune: true,          // la lezione è una sola per tutte le suite (README del nucleo, «Lezione comune»)
  concludiSchede: true,         // «Concludi lezione» a schede e resoconto a striscia (README del nucleo)
  sondaggio: true,              // «Come ho lavorato» e «Il mio codice» (README del nucleo; richiede concludiSchede)
  colonna: true,                // nuovo ordine della colonna di destra (README del nucleo, «Colonna di destra»)
  logo: 'shared/loghi/logo-logica-lab.svg',
  esempio: { titolo: 'Sudoku: trova gli errori', pulsante: 'Zero errori' }
};
