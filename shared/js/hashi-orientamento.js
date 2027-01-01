/* Logica Lab – indizi di orientamento di «Hashi (2 ponti): l'apertura», per il docente (versione sperimentale).
   Orientamento: «davanti a uno schema nuovo, trova da dove partire».
   Si guardano il PRIMO ponte tracciato nella prova («Ricomincia» non lo cambia), gli aiuti chiesti prima e il tempo,
   che non ha verso (non c'è un tempo standard). Ogni verso è «da verificare» e non si compensano tra loro.
   Nessun punteggio né media. Si vedono solo nel pannello ?annota (hashi-annota.js).
   Funziona anche in Node (per i test):  node shared/js/hashi-orientamento.test.js */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else { root.LogicaLab = root.LogicaLab || {}; root.LogicaLab.hashiOrientamento = factory(); }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const APP = 'hashi-apertura';

  /* Ciò che si registra in una prova. aperto = dal primo ponte non si è ancora fatto altro che ritoccarlo. */
  const nuovo = () => ({ primo: null, aiutoPrima: false, aperto: false });

  /* Dopo un cambio di ponte. k = collegamento, quanti = ponti lì adesso; certi e soluzione = ponti per collegamento;
     dove = «tra B1 e B3»; ms = tempo della prova. */
  function ponte(o, k, quanti, certi, soluzione, dove, ms) {
    if (!o.primo) {
      if (!quanti) return;
      o.primo = { k: k, quanti: quanti, dove: dove, ms: ms, tolto: false,
        classe: quanti <= certi[k] ? 'certo' : quanti <= soluzione[k] ? 'incerto' : 'errato' };
      o.aperto = true;
    } else if (o.aperto) {
      if (k !== o.primo.k) o.aperto = false;
      else { o.primo.quanti = quanti; if (!quanti) { o.primo.tolto = true; o.aperto = false; } }
    }
  }

  /* Ogni altra azione registrata. «Annulla» e «Ricomincia» subito dopo il primo ponte lo tolgono. */
  function azione(o, tipo) {
    if (tipo === 'aiuto' && !o.primo) o.aiutoPrima = true;
    if (!o.aperto || ['ponte', 'isola', 'vuoto', 'aiuto'].includes(tipo)) return;
    if (tipo === 'ricomincia' || (tipo === 'annulla' && o.primo.quanti === 1)) o.primo.tolto = true;
    o.aperto = false;
  }

  const indizio = (fatto, verso, alternativa) => ({
    fatto: fatto, verso: verso || null, daVerificare: !!verso, alternativa: alternativa || ''
  });
  const CLASSI = { certo: 'è certo', incerto: 'è nella soluzione ma non è ancora certo', errato: 'non è nella soluzione' };

  /* Gli indizi di una prova. [] per le altre app. tempo = funzione che scrive i millisecondi. */
  function indizi(p, tempo) {
    if (p.app !== APP) return [];
    const o = p.orientamento;
    if (!o) return [indizio('Orientamento non registrato in questa prova.')];
    const lista = [], giaVisto = p.nuovo === false ? ' Lo schema non era nuovo: poteva ricordarlo.' : '';
    if (o.aiutoPrima) {
      lista.push(indizio('Ha chiesto un aiuto prima di ogni ponte.', 'contro', 'Voleva forse solo capire la consegna.'));
    }
    const x = o.primo;
    if (x) {
      const fatto = 'Primo ponte ' + x.dove + (tempo ? ' dopo ' + tempo(x.ms) : '') + ': ' + CLASSI[x.classe] + '.';
      const tolto = x.tolto ? ' L\'ha tolto subito.' : '';
      if (x.classe === 'errato') {
        lista.push(indizio(fatto, 'contro', 'Può aver toccato per sbaglio, o per provare il comando.' + tolto + giaVisto));
      } else if (x.classe === 'incerto') {
        lista.push(indizio(fatto, null, 'Può averlo dedotto dal collegamento, come nel caso «1 con 1».' + tolto + giaVisto));
      } else if (o.aiutoPrima) {
        lista.push(indizio(fatto + ' Era dopo un aiuto.', null, (tolto + giaVisto).trim()));
      } else {
        lista.push(indizio(fatto, 'a favore', 'Può aver toccato a caso.' + tolto + giaVisto));
      }
    }
    if (!lista.length) lista.push(indizio('Nessun ponte e nessun aiuto: orientamento non osservato.'));
    return lista;
  }

  /* Conteggi di un gruppo di prove, solo quelle chiuse. */
  function conta(prove) {
    const c = { occasioni: 0, nonOsservate: 0, favore: 0, contro: 0, senzaVerso: 0 };
    prove.forEach(p => {
      if (p.app !== APP || !p.esito || !p.orientamento) return;
      if (!p.orientamento.primo && !p.orientamento.aiutoPrima) { c.nonOsservate++; return; }
      c.occasioni++;
      indizi(p).forEach(x => { c[x.verso === 'a favore' ? 'favore' : x.verso === 'contro' ? 'contro' : 'senzaVerso']++; });
    });
    return c;
  }

  function testo(c) {
    const non = c.nonOsservate ? ' Prove senza occasione: ' + c.nonOsservate + '.' : '';
    if (!c.occasioni) return 'Nessuna occasione: non osservata.' + non;
    return (c.occasioni === 1 ? '1 occasione' : c.occasioni + ' occasioni') + '. Indizi a favore: ' + c.favore +
      ' · contro: ' + c.contro + ' · senza verso: ' + c.senzaVerso + '.' + non;
  }

  return { APP: APP, nuovo: nuovo, ponte: ponte, azione: azione, indizi: indizi, conta: conta, testo: testo };
});
