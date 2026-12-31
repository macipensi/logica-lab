/* Logica Lab – il grado di difficoltà in quattro pulsanti, ognuno con la sua testa di vite (soluzione provvisoria).
   Per ora lo caricano le app Hashi; non dipende dall'Hashi, quindi può passare a tutta la suite o al nucleo.

   Il selettore #level resta nella pagina, nascosto: lo leggono l'app e il nucleo (level-hints.js, grade-info.js).
   I pulsanti ne cambiano il valore e lanciano «change», quindi il patto della Leggenda e la scheda del grado restano
   quelli di prima. Va caricato dopo level-hints.js e grade-info.js. Stili in shared/css/gradi-vite.css. */
(function () {
  'use strict';
  const sel = document.getElementById('level');
  if (!sel) return;

  /* L'impronta, nel quadrato 120 × 120 (disco scuro di raggio 46 al centro). */
  const VITI = {
    'Passeggiata': ['verde', '<rect x="14" y="53" width="92" height="14"/>'],                                                  // piatta
    'Sfida':       ['blu',   '<path d="M54,25h12v29h29v12h-29v29h-12v-29h-29v-12h29z"/>'],                                     // Phillips
    'Impresa':     ['ambra', '<polygon points="60,30 86,45 86,75 60,90 34,75 34,45"/>'],                                       // Allen
    'Leggenda':    ['grigio','<polygon points="60,28 71,41 88,44 82,60 88,76 71,79 60,92 49,79 32,76 38,60 32,44 49,41"/>']    // Torx
  };
  const testa = v => '<svg class="vite__testa vite__testa--' + v[0] + '" viewBox="0 0 120 120" aria-hidden="true" focusable="false">' +
    '<rect class="vite__fondo" width="120" height="120" rx="14"/><circle class="vite__disco" cx="60" cy="60" r="46"/>' +
    '<g class="vite__impronta">' + v[1] + '</g></svg>';

  const gruppo = document.createElement('div');
  gruppo.className = 'vite';
  gruppo.setAttribute('role', 'group');
  gruppo.setAttribute('aria-label', 'Grado di difficoltà');

  function segna() {
    [...gruppo.children].forEach(b => b.setAttribute('aria-pressed', String(b.value === sel.value)));
  }
  function scegli(valore) {
    if (valore === sel.value) return;
    sel.dispatchEvent(new Event('mousedown'));      // level-hints ricorda il grado di prima (serve se la Leggenda è chiusa)
    sel.value = valore;
    sel.dispatchEvent(new CustomEvent('change', { bubbles: true, detail: { daUtente: true } }));
    segna();
  }
  function disegna() {
    gruppo.textContent = '';
    [...sel.options].forEach(o => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'vite__scelta';
      b.value = o.value;
      const v = VITI[o.textContent];
      b.innerHTML = v ? testa(v) : '';
      const nome = document.createElement('span');
      nome.textContent = o.textContent;
      b.appendChild(nome);
      b.addEventListener('click', () => scegli(o.value));
      gruppo.appendChild(b);
    });
    segna();
  }

  /* Il valore cambia anche da codice (partita ripresa, Leggenda rifiutata, «Provalo»): i pulsanti lo seguono. */
  const proprieta = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value');
  Object.defineProperty(sel, 'value', {
    configurable: true,
    get() { return proprieta.get.call(sel); },
    set(v) { proprieta.set.call(sel, v); segna(); }
  });
  new MutationObserver(disegna).observe(sel, { childList: true });     // le voci le aggiunge l'app, dopo

  const etichetta = sel.parentNode.querySelector('label[for="level"]');
  if (etichetta) etichetta.hidden = true;
  sel.classList.add('vite-origine');
  sel.parentNode.insertBefore(gruppo, sel);
  disegna();
})();
