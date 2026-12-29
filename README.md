# Logica Lab

Set di web app didattiche per allenarsi a ragionare (puzzle logici). HTML + CSS + JavaScript classici, nessun build: si pubblica così com'è su GitHub Pages (e, in parallelo, su Netlify).

**Sito pubblicato:** https://prof-pedrelli.github.io/logica-lab/

## Struttura

```
logica-lab/
├── index.html                  hub: app raggruppate per tipo di puzzle (costruito da home.js, nel nucleo)
├── netlify.toml                publish = "."  (nessun build)
├── .nojekyll                   file vuoto: GitHub Pages pubblica la cartella così com'è, senza Jekyll
├── shared/                     pezzi comuni alle app di questa suite; quelli comuni a tutte le suite stanno nel repo nucleo (v1/)
│   ├── avatar/                 immagini degli avatar (PNG)
│   ├── vendor/                 libreria esterna per i QR, con la sua licenza
│   ├── loghi/                  loghi provvisori della suite, delle famiglie e delle app (SVG): per cambiarne uno basta sostituire il suo file
│   ├── css/hashi.css           stili comuni delle app Hashi (schema in SVG, isole, ponti)
│   ├── css/avatar.css          avatar nella scheda della sessione
│   ├── css/concludi.css        dialog [finestra] «Concludi la lezione»
│   ├── css/sudoku.css          stili comuni delle app Sudoku (griglia, riquadri, segni, aiuto colori, tastierino)
│   ├── css/contrasto.test.js   controlla i contrasti WCAG di tutti i temi: `node shared/css/contrasto.test.js`
│   └── js/
│       ├── consegna.js         testo da copiare a fine lezione e sua lettura (test: `node shared/js/consegna.test.js`)
│       ├── activity.js         la lezione (per il nucleo un'«attività»), con o senza chiave: apertura, chiusura, rientro, scadenza (test: `node shared/js/activity.test.js`)
│       ├── activity-code.js    codice del resoconto `LLR1`, quello nel QR (test: `node shared/js/activity-code.test.js`)
│       ├── activity-report.js  finestra «Concludi lezione» (test: `node shared/js/activity-report.test.js`)
│       ├── lesson-key.js       chiave di lezione `2B-K7M4P` (test: `node shared/js/lesson-key.test.js`)
│       ├── lesson-key-ui.js    chiave in «Impostazioni», rientro dopo una chiusura, «È tuo questo allenamento?» (test: `node shared/js/lesson-key-ui.test.js`)
│       ├── ladder.js           passo dentro il grado di difficoltà, che si regola da solo (test: `node shared/js/ladder.test.js`)
│       ├── replay.js           «Rifai questa prova»
│       ├── misure.js           riepilogo per prova, solo sul dispositivo (test: `node shared/js/misure.test.js`)
│       ├── apps.js             registro dei gruppi e delle app (una voce per app)
│       ├── suite.js            identità della suite, letta dal nucleo: va caricato per primo; `chiave` non va cambiata
│       ├── version.js          versioni della suite e delle app + scheda «Informazioni sulla versione» (test: `node shared/js/version.test.js`)
│       ├── home.test.js        «Nuova» e date di pubblicazione: `node shared/js/home.test.js`
│       ├── *.test.js di file del nucleo: levels, session, session-sound, session-text, tema (settings.js), tiles, time-bar (serve `nucleo` clonato accanto)
│       ├── coords.js           coordinate intorno allo schema (stile scacchi o foglio di calcolo) e nomi delle celle nei testi (test: `node shared/js/coords.test.js`)
│       ├── hashi.js            motore comune delle app Hashi (generazione, regole, aiuti, tocco); `maxBridges` = 1 o 2 ponti tra le isole
│       ├── hashi-app.js        interfaccia comune delle app Hashi: `LogicaLab.hashiApp.start({ appId, title, engine })`
│       ├── hashi-board.js      lo schema Hashi sullo schermo (SVG, tastiera, tocco, effetto di apertura), per tutte le app Hashi
│       ├── hashi-apertura.js   motore dell'«apertura»: regola dei ponti certi, risolutore, generatore, controllo, aiuti; funziona anche in Node
│       ├── hashi-apertura-app.js  interfaccia dell'«apertura»
│       ├── sudoku.js           motore comune delle app Sudoku (geometria dei riquadri, soluzione casuale, ricerca di schemi «vicini», generatore e controllo «trova gli errori»); funziona anche in Node
│       ├── sudoku-ui.js        interfaccia comune delle app Sudoku: `LogicaLab.sudokuUI` (disegno della griglia, anche non interattiva, tastiera a frecce, tastierino, campi delle impostazioni «aiuto colori» e «correzione»)
│       ├── sudoku-regioni.js   motore del «Puzzle delle regioni» (disposizioni valide dei pezzi, scelta degli indizi, controllo, aiuti); funziona anche in Node
│       ├── default-lesson.js   durata, proroga e avatar della lezione; senza chiave la fa partire con la prima sessione (test: `node shared/js/default-lesson.test.js`)
│       ├── default-lesson-ui.js  «Concludi lezione», spazio «Lezione» con l'avatar sotto la scheda della sessione, avviso «+1 ora» e scheda «Avatar» di «Personalizza»
│       └── avatar.js           scelta dell'avatar nella scheda «Nuova sessione» (si aggancia alla scheda del nucleo; immagini in shared/avatar/)
├── docente/                    pagine per l’insegnante, non collegate alla Home: chiave di lezione (index.html) e dati delle prove (dati.html)
└── apps/
    ├── star-battle-errori/     una cartella per app
    │   ├── index.html
    │   ├── style.css           solo gli stili specifici dell'app
    │   ├── puzzles.js          logica pura (generazione, controllo)
    │   └── app.js              interfaccia
    ├── star-battle-ultime-stelle/   stessa struttura; in più puzzles.test.js
    │                           (test della logica: `node puzzles.test.js`)
    ├── hashi-errori/           Hashi (un solo ponte), trova gli errori: stessa struttura e stessi test
    │                           (`node apps/hashi-errori/puzzles.test.js`); lo schema è disegnato in SVG
    ├── hashi-errori-2-ponti/   Hashi (fino a 2 ponti tra le isole), trova gli errori, 4 livelli
    │                           (`node apps/hashi-errori-2-ponti/puzzles.test.js`)
    ├── hashi-apertura/         Hashi (2 ponti), l'apertura: si tracciano i soli ponti certi, 4 gradi
    │                           (`node apps/hashi-apertura/puzzles.test.js`)
    ├── sudoku-errori/          Sudoku 6 × 6 già completo, trova gli errori (numeri cambiati o scambiati), 4 livelli
    │                           (`node apps/sudoku-errori/puzzles.test.js`)
    └── sudoku-regioni/         Sudoku 6 × 6 tagliato nei suoi 6 riquadri: si rimettono i pezzi al loro posto, 4 livelli
                                (`node apps/sudoku-regioni/puzzles.test.js`)
```

## Come aggiungere una nuova app

1. Copia `apps/star-battle-errori/` con un nuovo nome.
2. Nel nuovo `index.html` cambia `data-app` (deve coincidere con l'`id` nel registro) e il titolo.
3. Aggiungi una voce in `shared/js/apps.js`, con `gruppo` (id di un gruppo esistente) e `livello` (1 = più semplice; decide l'ordine nel gruppo). Per un nuovo tipo di puzzle aggiungi prima il gruppo in `LogicaLab.gruppi`. `breve` è il nome sul tassello e `pubblicata` (AAAA-MM-GG) fa comparire «Nuova» per 30 giorni: le regole sono nel README del nucleo.
4. Usa `LogicaLab.progress.record(id, risolto)` per i progressi.
5. Se lo schema è una griglia, supporta le coordinate (vedi sotto): carica `coords.js`, aggiungi `LogicaLab.coords.field` alle impostazioni locali, chiama `LogicaLab.coords.mount(...)` a fine disegno e fai nominare le celle nei testi con `LogicaLab.coords.names(...)`.

## App Hashi: come sono fatte

Le app Hashi condividono motore (`shared/js/hashi.js`), schema sullo schermo (`shared/js/hashi-board.js`) e stili (`shared/css/hashi.css`); le due «trova gli errori» anche l'interfaccia (`shared/js/hashi-app.js`).
Ogni app ha solo: `index.html`, `puzzles.js` (livelli e passi, più la chiamata `LogicaLab.hashi.create({ maxBridges, … })`) e un `app.js` di una riga che avvia l'interfaccia.
Per una nuova variante basta copiare una delle due cartelle e cambiare `maxBridges`, i livelli e i testi della pagina.

### L'apertura (`apps/hashi-apertura/`)

Si parte dalle sole isole, si tracciano i ponti **già certi** e ci si ferma. Certo = si deduce da una sola isola e dalle sue vicine: per ogni direzione, numero dell'isola meno il massimo delle altre direzioni (minore tra 2 e il numero della vicina). I certi si calcolano con la regola, non dalla soluzione; si generano solo schemi con **una** soluzione. Le deduzioni sul collegamento tra tutte le isole (1–1, 2=2) per ora non contano.

| Grado | Deduzioni richieste |
|---|---|
| Passeggiata | isole piene (numero = 2 × direzioni, o una sola vicina) |
| Sfida | anche quasi piene (numero = 2 × direzioni − 1, vicine ≥ 2) |
| Impresa | anche piene grazie alle vicine «1» |
| Leggenda | anche certe solo in parte, con poche isole piene |

Il passo decide il lato dello schema. Ogni schema porta il suo `carico`: volume (ponti certi), coordinazione (l'isola più le vicine «1» da notare), spunti (= volume), catena (1), isole (da cui si può partire).

A prova conclusa (risolta o con la soluzione) le isole toccate dai ponti certi si colorano con il colore del tema (`--brand-soft` e `--brand`); un anello segna quelle da cui, guardando solo loro e le vicine, si deduce almeno un ponte (`highlights()`; stile in `apps/hashi-apertura/style.css`).

## Coordinate durante le spiegazioni (suite 1.50.0, `shared/js/coords.js`)

Se un testo indica un punto, per quel tempo l'app mostra come trovarlo, senza cambiare le scelte salvate.

- I testi si scrivono con `coords.textStyle(APP_ID)`: con «Nessuna» vale lo stile foglio di calcolo.
- Con «Nessuna» non si riserva spazio (suite 1.51.0): lo schema è centrato e grande quanto il suo posto. Le etichette compaiono solo quando nel messaggio o nella domanda di correzione si legge una cella, una riga o una colonna (le app non segnalano nulla): lo schema si restringe di 1,5rem, il riquadro resta alto uguale e per 0,4 s i tocchi sullo schema sono ignorati. La disposizione è in `nucleo` (`v1/css/base.css`, attributo `data-compact`).
- Con uno stile scelto lo spazio delle etichette c'è sempre.
- Intanto le etichette dei lettori di schermo usano gli stessi nomi.
- Fino a 860 px di larghezza il messaggio che indica un punto (con uno stile scelto: ogni messaggio) passa sotto lo schema, che resta fermo in alto (non durante la correzione del Sudoku).

## Progressione dentro il grado di difficoltà

Il **grado** (Passeggiata, Sfida, Impresa, Leggenda) lo sceglie chi si allena e decide quanto si chiede (errori, stelle mancanti, pezzi). Il **passo**, invisibile, decide su che schema, e si regola da solo con `shared/js/ladder.js` (test: `node shared/js/ladder.test.js`):

| Esito della prova | Serie | Fatica |
|---|---|---|
| risolta senza aiuti né errori | +1 | −1 |
| risolta con aiuti | 0 | +1 |
| almeno una risposta da rivedere | 0 | +2 |
| soluzione vista o prova lasciata a metà | 0 | +3 |

Con 3 prove sicure di fila si sale di un passo; con 4 punti di fatica si scende. I conti valgono per sessione, app e grado. Il lato degli schemi Star Battle è nel campo `sizes` dei `LEVELS` di ogni app.

## Parti comuni: il nucleo

Testata, sessioni, Resoconto, «Personalizza», «Come si usa», impostazioni, temi e caratteri stanno nel repo [`nucleo`](https://github.com/prof-pedrelli/nucleo)
e le pagine li caricano da `https://prof-pedrelli.github.io/nucleo/v1/`. **Si modificano solo là**, anche dove questo file dice ancora `shared/js/…` o `shared/css/…`.
L'identità della suite è in `shared/js/suite.js`. Per i test va clonato `nucleo` nella cartella accanto.

## App Sudoku: come sono fatte

Le app Sudoku condividono il motore (`shared/js/sudoku.js`), le parti comuni dell'interfaccia (`shared/js/sudoku-ui.js`) e gli stili (`shared/css/sudoku.css`).
Il motore lavora su una geometria `n`, `br × bc` (6×6 con riquadri 2×3; il 9×9 con 3×3 è già previsto) e non conosce il DOM.
- **Trova gli errori** (`apps/sudoku-errori/`): il `puzzles.js` dell'app descrive livelli e passi e chiama `LogicaLab.sudoku.create({ n, br, bc, levelOrder, levels })`.
  Un errore è una cifra cambiata oppure due cifre scambiate (nella stessa riga, colonna o riquadro); lo scambio sporca due celle ma conta come un solo errore.
  Il generatore scarta gli schemi ambigui: lo schema giusto deve essere l'**unico** schema valido a distanza minore o uguale al numero di celle sbagliate, e ogni errore deve provocare almeno una cifra ripetuta visibile.
- **Puzzle delle regioni** (`apps/sudoku-regioni/`): il `puzzles.js` dell'app descrive livelli e passi e chiama `LogicaLab.sudokuRegioni.create({ levelOrder, levels })`.
  Un livello fissa quanti riquadri sono già al loro posto (6 − `fixed` = pezzi da sistemare); un passo decide quanti **indizi** (`anchors`: celle già scritte nei posti vuoti), se mostrare le **guide** (righe e colonne del posto su cui ci si trova) e quanta ambiguità c'è prima degli indizi (`minValid`).
  Il generatore sceglie gli indizi con una ricerca di copertura: con i riquadri fissi e gli indizi, la disposizione dei pezzi che rispetta righe e colonne deve essere **una sola** (il test lo ricontrolla per ogni schema). Un passo senza indizi (`anchors: 0`) vale solo se la disposizione è già unica.
  I pezzi si muovono toccando (pezzo, poi posto), trascinando (Pointer Events, anche col dito) o da tastiera (Tab e Invio; le lettere A–F scelgono un pezzo). Il controllo è solo finale («Controlla lo schema»): nessun avviso prima. Su schermi stretti il vassoio dei pezzi passa sotto lo schema.
- Impostazioni locali delle app Sudoku (campi pronti in `sudoku-ui.js`): «Aiuto per riconoscere i numeri» (nessuno, pari/dispari, un colore per numero; usa le tinte `--r0…` dei temi, quindi niente colori nuovi) e, nelle app «trova gli errori», «Dopo aver trovato un errore, scegli anche il numero giusto» (spenta di base).

## Convenzioni del set (per far sembrare le app una famiglia)

- Ogni pagina app: nel `<head>` `base.css`, `temi-suite.css`, `themes.css`, `settings.js` (nel head, così il tema scelto è già applicato al primo disegno) e `style.css`; in fondo `apps.js`, `progress.js`, `version.js`, `header.js`, `layout.js`, poi gli script propri.
- Struttura della pagina: istruzioni «Come si usa» (`<details id="rules-details">`, che `layout.js` trasforma in un pulsante accanto al nome dell'app con la sua finestra, aperta da sola solo alla prima visita su schermi larghi) → colonna di gioco a sinistra, con lo **schema per primo**, poi stato, grado di difficoltà (con la scheda del grado) e modalità → pannello a destra (`side-panel`) con, nell'ordine: **zona operativa** («Annulla», «Ricomincia», «Fornisci aiuto»: comandi all'app, all'imperativo), **zona di uscita** (le risposte dello studente: «Zero errori», «N errori» e «Cambia schema»; nelle app senza errori da segnare «Controlla lo schema» e «Cambia schema»), box dei messaggi (`#feedback`). «Mostra la soluzione» sta nella zona di uscita, sopra «Cambia schema» (suite 1.35.0: non è più il link in fondo). **La sessione sta nella scheda di sinistra** (suite 1.22.0): `tiles.js` la crea (`<nav class="tiles">`) e vi porta, da `.side-panel`, l'elemento `<details class="ses-details">` (la riga di riepilogo `#progress` e, aperta, il pannello di `session.js`), che le app lasciano scritto nel pannello a destra: nella scheda l'ordine è intestazione (nome, titolo, obiettivo) → riga «Sessione» (`.tiles__slot`) → tessere. **Tre larghezze:** da 1200 px tre fasce, le due laterali larghe uguali (`--col-lato`, 316–380 px) e lo schema al centro (`--col-gioco`); da 861 a 1199 px la sessione è una barra sopra lo schema (intestazione, tessere e riga «Sessione») e restano schema e azioni; fino a 860 px una colonna sola, con la scheda sopra lo schema e la riga «Sessione» di nuovo in fondo al pannello delle azioni (`tiles.js` la sposta con `matchMedia`). **Scorrimento (suite 1.31.0):** da 861 px le tre fasce sono `position: sticky; top: 1rem; align-self: start` e restano ferme in alto mentre si scorre la pagina; le due laterali hanno `max-height: calc(100vh - 2rem)` e scorrono al loro interno se non ci stanno, lo schema al centro non ha scorrimento interno (se è più alto della finestra scorre la pagina). Fino a 860 px nessuna fascia è ferma. Nelle pagine delle app (`body[data-app]`) il contenitore arriva a 1560 px. Il layout (`play-layout--3`, `game-col`, `side-panel`, `btn-row`) sta solo in `base.css`: le app non lo ridefiniscono. `layout.js` va caricato dopo `header.js`.
- Fine schema: il messaggio di successo usa `setFeedback('ok', …)`; quello dopo «Mostra la soluzione» usa `setFeedback('info feedback--fine', …)`. In entrambi i casi `layout.js` rende «Cambia schema» (`#btn-new`) il pulsante principale (`btn--primary`) finché il messaggio resta: le app devono avere `#feedback` e `#btn-new` e non aggiungono niente.
- Pulsanti di scelta: «Zero errori» e «N errori» (o «Controlla lo schema») hanno lo stesso aspetto (`btn--outline`); `btn--primary` è riservato all'azione che conclude, cioè «Cambia schema» a schema concluso.
- Pulsanti ricorrenti: «Cambia schema», «Controlla …», «Fornisci aiuto», «Mostra la soluzione». Durante l'effetto di apertura dello schema le righe `.btn-row`, `.link-row` e `#board-wrap` sono rese `inert` (anche quelle nel pannello a destra).
- Feedback con tono calmo: classi `feedback--ok` / `--hint` / `--info`; niente rosso, niente timer, niente vite.
- Aiuto graduale prima della soluzione completa.
- Coordinate: impostazione locale «Coordinate» (nessuna / stile scacchi `a1` in basso a sinistra / stile foglio di calcolo `A1` in alto a sinistra), di default nessuna. Le etichette stanno fuori dallo schema, per non confondersi con le lettere delle regioni e dei gruppi. Con «nessuna» i testi restano «riga 3, colonna 8». Ogni modulo della logica riceve i nomi con `setNames(LogicaLab.coords.names(stile, n))` prima di generare, ripristinare o valutare, e riparte quando l'impostazione cambia.
- Accessibilità: aria-label sulle celle, colore mai da solo (lettere sulle regioni), bersagli touch ≥ 44 px.

## Prova in locale

Gli script sono classici (non moduli), quindi basta aprire `index.html`. Serve però la rete: le pagine caricano il nucleo pubblicato. In alternativa:

```
python3 -m http.server 8000
```

## Pubblicazione

Il sito è statico (nessun build): si pubblica la cartella principale così com'è. Tutti i percorsi sono relativi, quindi funziona anche in una sottocartella come `/logica-lab/`. Non scrivere percorsi che iniziano con `/` nelle pagine o negli script.

**GitHub Pages** (indirizzo: https://prof-pedrelli.github.io/logica-lab/): Settings → Pages → Source «Deploy from a branch», ramo `main`, cartella `/ (root)`. Si aggiorna da solo a ogni merge su `main`. Il file `.nojekyll` alla radice evita che Jekyll scarti file.

**Netlify** (resta attivo in parallelo): collega il repository GitHub a Netlify, build command vuoto, publish directory `.` (già nel `netlify.toml`).

Sessioni e impostazioni stanno nel `localStorage` del browser, che è separato per ogni indirizzo: su Pages e su Netlify partono da zero e non si condividono.

## Aspetto e accessibilità

Nel pannello **Impostazioni → Per tutte le app** ognuno sceglie (valido per tutte le app, salvato solo su quel dispositivo):
**alto contrasto** (nero e giallo, prevale sul tema), **colori di «giusto» e «da controllare»** (standard o per il daltonismo), **carattere** (standard, Atkinson Hyperlegible, OpenDyslexic), **dimensione del testo** (fino a «Enorme»), **spazio tra righe e lettere**, **riduci le animazioni**, e **Ripristina le impostazioni di base**.

**Personalizza** (suite 1.40.0, `personalizza.js`, pulsante nell'intestazione): finestra a schede («Aspetto» e, in Logica Lab, «Avatar»: Normale, Piccolo, Nascosto, valido per la lezione in corso). «Aspetto» ha tre temi (Chiaro, predefinito; Scuro; Caldo) che si applicano al clic. Riguarda solo lo stile. Ogni tema ha cinque colori (sfondo, riquadri, testo, pulsanti, accento) scritti **solo** in `temi-suite.css`; i colori con un significato (giusto, aiuto, segnalato, regioni) stanno in `themes.css` e hanno una versione per i fondi chiari e una per quello scuro. L'accento è solo decorativo (logo, scheda attiva): in Chiaro non ha contrasto sufficiente per testo o bordi necessari. La scelta è salvata in `logicalab.tema.v1`: fuori dalla lezione torna Chiaro dopo 4 ore senza usare le app; durante la lezione appartiene a lei e finisce con lei. Per aggiungere una scheda: `LogicaLab.personalizza.aggiungiScheda({ id, titolo, crea })`. Test: `node shared/js/tema.test.js`.

Come funziona: `settings.js` scrive su `<html>` gli attributi `data-tema`, `data-stati`, `data-font`, `data-spazi`; `themes.css` ridefinisce solo le variabili. **Regola per chi scrive CSS: nessun colore scritto a mano nei componenti**, solo variabili (`--surface`, `--text`, `--ok-soft`, `--ok-text`, …; elenco e significato in testa a `themes.css`).
Le **8 regioni degli schemi** sono i token `--r0 … --r7` (una tavolozza per ogni tema): le app usano `.rN { --region-color: var(--rN); }`. Le regioni restano riconoscibili anche senza colore, grazie ai bordi spessi e alla lettera.
Bordi di pulsanti e campi: `--control-line` (contrasto ≥ 3:1); filetti decorativi: `--line`; linea sottile tra le celle: `--cell-line`.
Se aggiungi o cambi un colore dei temi, lancia `node shared/css/contrasto.test.js`: verifica 4,5:1 per il testo e 3:1 per bordi, focus e stelle in ogni tema (regioni comprese).

Altre scelte di inclusione: anello di focus uniforme, «Vai al contenuto» per la tastiera, lettera delle regioni più leggibile. Lo stesso sistema è usato in EduFin (repo `edufin`): quando cambi un temi.css, tienili allineati.

## Misure per migliorare le app (`shared/js/misure.js`, consegna in `consegna.js`)

L'app non cambia comportamento. **Un riepilogo per tentativo**, in `localStorage` (`logicalab.misure.v1`), aggiornato mentre si lavora. Niente nomi, testi, avatar, identificativi di sessione; nessun invio in rete.

- **Consegna:** «Copia i dati della lezione» nel passo 2 di «Concludi lezione»; il testo si incolla nel modulo del docente. Formato: `docs/formato-dati.md`.
- **Lettura:** `docente/dati.html` unisce le risposte del modulo in un CSV (e scarica anche i dati del solo computer).
- **Durata:** i dati sono di una lezione sola. Si cancellano con «Concludi e cancella»; se la lezione scade da sola restano, leggibili da `docente/dati.html`, finché non inizia la successiva (con o senza chiave, o dopo 2 ore di silenzio) e comunque dopo 7 giorni.
- **Test:** `node shared/js/misure.test.js` e `node shared/js/consegna.test.js`.

| Dato | Come si conta |
|---|---|
| codice schema | grado, passo e seme (`-ok` = schema senza errori); Star Battle: `SB…`, e in «trova gli errori» lo schema intero |
| esito | risolta, soluzione, lasciata (cambiata con «Cambia schema» o cambiando grado), non conclusa |
| tempo | secondi a pagina visibile, fermo dopo 2 minuti senza gesti |
| mosse | ogni cambiamento sullo schema (non Annulla, Ricomincia, risposte) |
| errori, aiuti | gli stessi della sessione |
| clic a vuoto, clic sullo sfondo | gesti che non fanno nulla, sullo schema o fuori (comandi e finestre esclusi) |
| primo clic | secondi da quando lo schema è utilizzabile |
| primo incontro | prima prova di quell'app nella lezione |
| aperture | «Come si usa» (solo volute) e, a parte, «Regole del…» |
| errori tecnici | tipo, file e riga, senza messaggio |

«Rifai questa prova» è un tentativo a sé (`rifacimento`). Una prova continuata in un altro giorno o in un’altra lezione ha il segno `ripresa`. Ogni riga ha anche passo, dimensione dello schema e un numero casuale per scartare i doppioni. In una nuova app: caricare `misure.js` nel `<head>` e chiamare `prova` (e `rifai`, se sa rifare una prova), `conto`, `fine`, `lascia`, `mossa`, `annulla`, `ricomincia` (e `utile` per i gesti che scelgono senza muovere), come in `star-battle-errori/app.js`. Le aperture di «Come si usa» si contano osservando `.ll-rules-btn`, creato da `layout.js` nel nucleo: se cambia là, va cambiato qui.

## Versioni e scheda «Informazioni sulla versione»

In fondo a ogni pagina c'è il link «Versione …»: apre una finestra con la versione della suite e dell'app (data di aggiornamento, cosa c'è di nuovo, versioni precedenti). Nell'hub mostra la suite e tutte le app pubblicate.
**A ogni rilascio si aggiorna un solo file, `shared/js/version.js`** (le istruzioni sono in testa al file): nuovo numero e data, 2–4 frasi semplici in `novita`, la vecchia voce spostata in `storia`.
Numeri: la prima cifra cambia per un rinnovamento grande, la seconda per una nuova funzione, la terza per una correzione.
**Sessioni** (`session.js`): tutto resta sul dispositivo (`localStorage`: archivio `logicalab.sessions.v2`; `sessionStorage`: la sessione di ogni scheda). Stati: attiva, in pausa (40 minuti senza attività), conclusa. Ogni sessione si cancella 4 ore dopo l'ultima attività, quindi anche una conclusa resta 4 ore e l'attestato si può ancora avere. **Maestro** è il quarto livello di ogni app (`fasce.maestro` in `apps.js`): si apre solo se `maestroMancano(app)` è vuoto (una sessione con obiettivo raggiunto, 10 schemi Avanzato risolti in quell'app, un obiettivo nella sessione di questa scheda); `level-hints.js` blocca il cambio di livello e spiega che cosa manca. Cambiare obiettivo o passare a «libera» non cancella una sessione già portata a termine (`guidedDone`). I **Traguardi** (`traguardi(id)`) si calcolano dagli schemi: in una fascia di un'app, 4 schemi su 5 consecutivi risolti senza aiuti; una volta ottenuti non si perdono. `certificate.js` disegna il «Resoconto di allenamento» (`open`) e il foglio del Traguardo (`openTraguardo`); nei testi visibili «attestato» e «certificato» non si usano più. Ogni schema registrato ricorda anche la `fascia` (da `levels.js`), se c'è stato un aiuto (`helped`: le app lo passano a `record()`; contano «Aiuto» e «Mostra la soluzione») e se la fascia era più alta di quella suggerita (`forced`). `levelInfo(app)`, `levelCheck(app, livello)` e `tone()` servono ai messaggi del livello suggerito (`levels.js` va caricato prima di `session.js`). Ogni sessione ha chi si allena (uno studente o una coppia, vedi sotto), un titolo (sempre presente, vedi «Titolo e tempi»), un'intenzione e un obiettivo (`libera`, `schemi` N, `minuti` N; `goalStatus()` dice a che punto è). Le app usano solo `record()`, `summary()`, `mountPanel()`; `setDetails()`, `rename()`, `markGoalSeen()`, `start()`, `switchTo()`, `conclude()`, `remove()`, `list()` e `markCertDownloaded()` servono ai riquadri e ai menu. Nella Home l'elenco «Le tue sessioni» (`mountHomeList`, richiamato da `home.js`) permette di riprendere una sessione (apre l'ultima app usata, `lastApp`) e di avere l'attestato di qualsiasi sessione. L'interfaccia è in `session-ui.js` (va caricato dopo `certificate.js` e dopo `session-text.js`): riquadro non modale in cima a `.play-layout`, scheda «Il mio allenamento di oggi» (vedi sotto), i dettagli (`mountPanel`: schemi per app e Traguardi) nella riga che si apre sotto la tessera, `concludeDialog(id)` e `openOthers()`. Concludere non cancella: la sessione resta 4 ore (e il resoconto si può aprire anche dopo). Il resoconto e la conclusione sono due cose staccate (suite 1.24.0): vedi «La tessera della sessione». La sessione del formato precedente (`logicalab.session.v1`) si converte da sola.

**Chi si allena: uno studente o una coppia** (suite 1.21.0): i nomi appartengono alla sessione (campi `pair`, `names` = [primo, secondo] e `name` = testo da scrivere: «Giulia» oppure «Giulia e Marco»), non alle impostazioni: spariscono con la sessione, dopo 4 ore o quando si conclude. Il plurale vale solo con «coppia» e due nomi scritti (`getWho().plural`, `summarize().pair`); una sessione nel vecchio formato si legge come uno studente. `session.js`: `getWho()`, `setWho(w, id?)`, `start({who})`, `setDetails({who})`; `getName/setName/rename` restano per compatibilità e valgono per un solo studente. Scrivere un nome senza sessione ne inizia una (`ensure()`). L'interfaccia è un solo blocco riusabile, `LogicaLab.sessionUI.whoBlock({idp, value, onChange, ...})` (scelta «Uno studente / Una coppia» e due campi), usato nella scheda «Chi si allena» di `settings.js` (in cima a «Per tutte le app»), nella linguetta 2 della scheda «Il mio allenamento di oggi», nel pannello della sessione e nei dialoghi di `certificate.js`, che scrive i testi al plurale con `verbo(pair, singolare, plurale)`. `session.js` è nel nucleo comune; anche le app 01 e 02 di Circuiti hanno la scelta tra uno studente e una coppia, con un'interfaccia propria (`session-ui.js` di `circuiti`).

**La scheda «Il mio allenamento di oggi»** (suite 1.23.0): sostituisce la vecchia finestra «Inizia una sessione» e quella di modifica (`LogicaLab.sessionUI.startDialog({ edit: id, tab: 0..4 })`; senza `edit` inizia una sessione). È un dialogo a tutto schermo (`LogicaLab.ui.dialog(..., { full: true, noBackdropClose: true })`, classe `ll-dialog--full`) con cinque linguette: 1 «Come ci alleniamo» (le quattro idee, solo lettura; si apre da sola solo la prima volta su quel dispositivo, chiave `logicalab.ui.senso`, poi la scheda si apre sulla 2), 2 «Chi si allena» (blocco `whoBlock`), 3 «Cosa voglio allenare» (sei frasi in prima persona, «Decidere strada facendo» e la riga libera «Oggi voglio…»), 4 «Come mi voglio allenare» (quattro modi con lo stesso peso, **nessuno preselezionato**: libero, per numero di sfide con 10/20/30/40/50 + campo, a tempo con 10/20/30/40 minuti + campo, «a punti» solo annunciato e non scegliibile) e 5 «Il mio allenamento» (riepilogo con «Cambia», titolo e colore). «Comincio» senza aver scelto il modo riporta alla linguetta 4 con un invito gentile. Il tempo è solo una guida (nessun conto alla rovescia). Si dà del «tu»; appena si sceglie «Una coppia» tutta la scheda passa al «voi». I testi stanno solo in `session-text.js` (`LogicaLab.sessionText.t(pair)`); `intentLine()` scrive «Oggi voglio: …» nella fascia a sinistra (`tiles.js`) e nel pannello. Nei dati della sessione i tipi di obiettivo restano `libera`, `schemi` e `minuti` (compatibilità); la scheda li chiama «sfide» e «tempo». In modifica `goal` arriva a `setDetails` solo se è cambiato (cambiarlo azzera `goalSeen`); «Annulla» rimette il colore di prima (l'anteprima scrive `data-sessione`).

**Titolo e tempi della sessione** (suite 1.23.0, nel nucleo `session.js`): una sessione ha sempre un titolo; se non lo si sceglie è «Allenamento N di oggi GG/MM» (per altri giorni «del GG/MM»; `titleAuto: true`). Il numero N viene da un contatore del giorno in una chiave a parte (`logicalab.sessions.count.v1`, tolti dopo circa 3 giorni): non torna indietro se si elimina una sessione, e un titolo scelto a mano non consuma il numero. `peekTitle()` mostra il prossimo titolo senza usarlo; le sessioni salvate senza titolo lo ricevono alla lettura. `intent` è `{ id, free }` o `null`. **Tempi:** `startedAt` = quando si preme «Comincio»; `lastActive` = ultima attività; `activeMs` = tempo attivo; `concludedAt` = solo se la sessione è stata conclusa a mano (una sessione lasciata ferma non ha fine: `lastActive` ne è la stima). Gli orologi dei computer della scuola possono essere sbagliati, quindi i tempi vanno letti come indicativi.

**Le parole: «prova» e «schema»** (suite 1.24.1, rinominata in 1.28.0: prima si diceva «sfida»): in Logica Lab una **prova** è un esercizio da fare (quello che si conta nella sessione, nelle tessere, nel resoconto, nei Traguardi e nei messaggi dei livelli: «3 di 30 prove», «Prova 2», «prove risolte/esaminate»); uno **schema** è il disegno che si ha davanti (la griglia, le sue dimensioni, «Controlla lo schema», «questo schema è corretto»). Nei dati i tipi di obiettivo restano `libera`, `schemi`, `minuti` e l'id `schemi-avanzato`: sono identificatori, non testi. Il nucleo comune (`session.js`, `tiles-core.js`, `messages.js`) non cambia le sue parole di fabbrica («schemi»): se esiste `LogicaLab.lessico` (definito in `session-text.js` per Logica Lab) le legge da lì — `conta(n)`, `fatte(n)`, `messaggi`, `elementi` — Circuiti ha il suo in `suite-registry.js`. Per cambiare una parola basta toccare `session-text.js`. Dal 1.28.0 la parola «sfida» è libera: è il nome del secondo grado di difficoltà (vedi sotto). Le chiavi interne (`sfide`, `nSfide`, `PRESET_SFIDE`, `lessico`) non sono state rinominate.

**Colonna sinistra: un riquadro, due zone** (suite 1.57.0): la colonna è un solo riquadro con bordo grigio, come gli altri due. **Zona 1, sessione** (nucleo): fascia nel colore della sessione con «Sessione», nome e orario di inizio (grigia se non è in corso, anche in pausa); sotto, chi si allena, come si allena, riga «In questa sessione», tessere, «Modifica», «Pausa», «Concludi» e «Resoconto». **Zona 2, lezione** (`default-lesson-ui.js`, in `.tiles-extra`): fascia a strisce diagonali di 14 px nel colore della sessione (`--sess` e `--lez-striscia`: 20% di nero in Chiaro e Caldo, 20% di bianco nello Scuro, perché il titolo si legga; suite 1.60.1), oppure grigio-blu (`--lez`, per tema) senza una sessione in corso e in alto contrasto, con «Lezione», nome e orario di inizio. Il nome è «Lezione di oggi», con la chiave «Lezione di oggi · 2B» e, a destra nella fascia, il segno di una chiave (suite 1.62.1); nella riga sotto c'è il giorno di inizio («domenica 27 dicembre», o «dom 27 dic» se la riga andrebbe a capo). Poi «Sessioni della lezione», solo i nomi, con quella in corso in grassetto e un pallino (tre righe, due sotto i 700 px di altezza, poi scorrimento); in fondo «Concludi lezione» (creato da `header.js`, o qui se la lezione comincia a pagina aperta) e avatar fermo in posa base (56 px; 32 px sotto i 1200 px), nessuna figura se non scelto. L'avviso «+1 ora» prende il posto del pulsante. Da 1200 px restano fermi la fascia della sessione, «Resoconto» e la zona 2, e scorre il resto della sessione: su schermi bassi (1366×650) «Concludi sessione» si raggiunge scorrendo. Sul telefono l'elenco si apre con «Mostra dettagli». Nelle pagine senza colonna «Concludi lezione» resta nell'intestazione.

**Avvisi nella scheda** (suite 1.33.0): il riquadro `.session-banner` creato da `session-ui.js` (`initBanner`) non è più una fascia in cima alla pagina: `tiles.js` lo sposta in cima alla scheda della sessione (`.tiles`), dove ha due soli usi: «Hai una sessione in pausa… Riprendila» e «Obiettivo raggiunto» (Concludi la sessione / Continua). Senza sessione non c'è avviso: l'invito è lo stato vuoto della scheda («Nessuna sessione in corso», «Puoi scegliere un obiettivo oppure allenarti liberamente», «Inizia una sessione»). Non c'è più «Più tardi». A schermi medi (861-1199 px) la scheda è una griglia e, con l'avviso visibile, `.tiles--avviso` sposta le altre righe in basso; se la pagina non ha la scheda l'avviso resta in cima al gioco. **La tessera della sessione** (suite 1.24.0, `tiles.js` + `session-ui.js`): la tessera colorata a sinistra è «la sessione» e porta tutto ciò che la riguarda: il titolo (`LogicaLab.sessionText.titleLabel`: «Sessione Chiaro di Luna»; il titolo automatico «Allenamento 1 di oggi 21/12» resta senza «Sessione» davanti), i nomi, «Iniziata alle HH:MM» (da `startedAt`), obiettivo e intenzione, e i due pulsanti **«Modifica sessione»** (apre la scheda grande sulla linguetta 5) e **«Concludi sessione»** (`sessionUI.concludeDialog(id)`: una domanda breve, poi un messaggio con «Vedi il resoconto» facoltativo; il resoconto non è obbligatorio). Dentro la tessera, sotto l'orario, c'è il **riquadro «come» e «cosa»** (suite 1.25.0, `riquadro()` in `tiles.js`, stili `.tiles__box`): in alto «Come mi voglio allenare» / «Come ci vogliamo allenare» (etichette prese dalle linguette di `session-text.js`) con il modo scelto in grande e un segno a sinistra (∞ allenamento libero, il numero per le sfide, «N min» per il tempo) e il dettaglio (per le sfide «0 di 30 sfide»; per il tempo «20 minuti, come guida», senza «fino alle» perché non c'è conto alla rovescia); sotto «Cosa voglio allenare» con la frase scelta (la riga non c'è se non è stata scelta). La riga dei dettagli (`renderLine`) non ripete più l'obiettivo. Sotto le tessere, **staccati** dalla tessera e separati da una riga, ci sono il «mondo reale»: **«Resoconto»** (apre il resoconto della sessione in corso quando si vuole, anche a metà; non conclude nulla; è nascosto se non c'è una sessione) e **«Altre sessioni sul dispositivo (N)»** (`sessionUI.openOthers()`: elenco con «Passa a questa»/«Riprendi», «Resoconto», «Cancella ora» e «Nuova sessione»). **Tessere e schema concluso** (suite 1.32.0): il numero della prova sta sotto ogni tessera (`.tile__n`, `aria-hidden`: la descrizione per il lettore di schermo è già nella tessera) e dentro c'è solo il segno dello stato (`SEGNO` in `tiles.js`). Finché lo schema appena concluso è ancora sulla scacchiera la prova nuova non è cominciata, quindi la tessera dopo resta «da fare» e diventa «in corso» solo con «Cambia schema»: `layout.js` (`evidenziaNuovo`) scrive `data-schema-concluso="true|false"` su `<html>` e lancia l'evento `logicalab:schema`; `tiles.js` lo usa per declassare la tessera «in corso» e si ridisegna. `tiles-core.js` (nucleo comune) non cambia: il conto delle tessere resta uguale in Circuiti. Il resoconto è tenuto fuori dalla tessera apposta: rompe l'incanto dell'allenamento e porta la rendicontazione, quindi chi vuole lo apre, chi no lo ignora. Su schermo largo il gruppo resta in fondo alla fascia (`position: sticky`); tra 861 e 1199 px sta sotto la barra; fino a 860 px si sposta, insieme alla riga dei dettagli, in fondo al pannello delle azioni. La riga dei dettagli (`.ses-details` nell'HTML delle app, `mountPanel`) si vede solo con una sessione. `certificate.open({ id })` non conosce più `ending`. Tutti i testi sono in `session-text.js` (`tessera`, `concludi`, `altre`). Non serve toccare `session.js` (nucleo): Circuiti non cambia.

**Tutte le sessioni** (suite 1.41.0, `sessionUI.openAll`): una sola finestra con tutte le sessioni del dispositivo (nomi in primo piano, uno studente o una coppia), aperta dal pulsante in testata in tutte le pagine (`headerButton`, messo da `header.js`; su telefono «Sessioni (n)»). Nella Home «Riprendi» e «Continua» aprono anche l'ultima app. Sostituisce l'elenco «Le tue sessioni» della Home e «Altre sessioni sul dispositivo».

**Rifai questa prova** (suite 1.42.0, `replay.js`, per ora nei due Sudoku): la sessione conserva lo schema di ogni prova conclusa (`entries[].puzzle`); cliccando la sua tessera compare il pulsante. Il rifacimento parte da capo e non conta di nuovo (esito, conteggi, obiettivi, progressi e Traguardi restano uguali); se riesce, la tessera ha il segno ↻. Intanto la partita in corso non viene sovrascritta. Un'app aderisce con `LogicaLab.replay.register(appId, { save, open, close })` e va aggiunta all'elenco `APPS` di `replay.js`.

**La pausa** (suite 1.26.0, `session.js` + `tiles.js` + `session-ui.js`): il pulsante **«Metti in pausa»** (`sessionUI.pauseSession(id)` → `LogicaLab.session.pause(id)`) toglie la sessione dalla tessera senza domande; il tempo non conta più, `status()` dà subito «in pausa» (oltre alla pausa automatica dopo 40 minuti fermi) e `pausedAt` dice quando. Si riprende con `switchTo(id)` (avviso «Hai una sessione in pausa» o «Tutte le sessioni → Riprendi»), che aggiunge a `pauses` un oggetto `{ from, to, auto }` (`auto: true` se la sessione era ferma da sola, non messa in pausa) e azzera `pausedAt`. In una scheda c'è **una sola sessione alla volta**: `start()` e `switchTo()` mettono in pausa quella attiva della stessa scheda (non quelle di altre schede). Il limite di 4 ore parte dall'ultima attività e la pausa **non lo allunga** (computer condivisi): nell'elenco compare «in pausa dalle HH:MM · si cancella alle HH:MM». Nella linguetta 5 della scheda, se c'è già una sessione in corso, una riga avvisa che andrà in pausa (`riepilogo.pausaAvviso`, voce singolare/plurale). Ai nuovi campi `pausedAt` e `pauses` il nucleo risponde anche per le sessioni vecchie (mancano = nessuna pausa). Il file `session.js` è nucleo condiviso: lo caricano anche le app 01 e 02 di Circuiti.

**Parole: «grado di difficoltà», non «livello»** (suite 1.28.0): nei testi che si leggono il selettore si chiama **«Grado di difficoltà:»** (mai abbreviato in «difficoltà») e ha una scala unica per tutte le app: **Passeggiata, Sfida, Impresa, Leggenda** (prima: Esploratore/Avventuriero/Esperto/Maestro nelle app e Base/Intermedio/Avanzato/Maestro nei messaggi). I nomi stanno in `levels.js` (`FASCE[].nome`) e nei `name:` dei livelli di ogni app; gli id interni non cambiano (`base`, `intermedio`, `avanzato`, `maestro`; `esploratore`, `avventuriero`, `esperto`, `maestro` nelle app), quindi i salvataggi e le sessioni già fatte funzionano ancora: `fasciaDiLivello()` riconosce sia il nome interno sia il nome della scala. La **Leggenda** è il grado con il patto d'ingresso (prima «Maestro»). Nei messaggi del bot basta «grado» o il nome («Passeggiata»). La parola **«livello» è riservata** a un futuro avanzamento di competenze, di cui si parlerà a parte: non usarla nei testi visibili. Nel codice restano `level`, `livello`, `livelli`, `fasciaDiLivello` ecc. come nomi interni, e il campo `livello` di `apps.js` (posizione dell'app nel suo gruppo) è un'altra cosa: non vanno rinominati. I file `messages.js` e `levels.js` sono nucleo condiviso: li caricano anche le app 01 e 02 di Circuiti.

**Fascia destra: zona operativa e zona di uscita** (suite 1.30.0, `actions-zone.js`, `layout.js`, stili `.zone` in `base.css`): i comandi stanno in alto, le risposte sotto, poi i messaggi. **Zona operativa** («Annulla», «Ricomincia», «Fornisci aiuto»): sono comandi all'app, sempre all'imperativo, come se ci si rivolgesse a un androide. **Zona di uscita**: le risposte dello studente, cioè «Zero errori», «N errori» (grigio «? errori» finché non c'è nessun segno; il numero conta i segni sullo schema, quindi in Sudoku due numeri scambiati fanno «2 errori» per un errore solo: se serve lo si spiega) e «Cambia schema» (prima «Nuova prova» e «Prossima prova ➔»), che diventa il pulsante principale a schema concluso. Nelle app senza errori da segnare («ultime stelle» e «puzzle delle regioni») la risposta è «Controlla lo schema». Gli `id` dei pulsanti non cambiano (`btn-undo`, `btn-restart`, `btn-hint`, `btn-none`, `btn-check`, `btn-new`, `btn-reveal`): il codice delle app non è cambiato. Perché `actions-zone.js` conti i segni, lo schema (`#board`) deve mettere `aria-pressed="true"` su ogni elemento segnato e `#btn-check` deve avere l'attributo `data-segni`. «Mostra la soluzione» è in fondo alla fascia, piccolo. Nel Puzzle delle regioni, sopra le zone ci sono i pezzi (`#dock-box`, che su schermi stretti l'app sposta sotto lo schema).

**Pulsanti non disponibili** (suite 1.34.0, `actions-zone.js`, stili `.btn--unavailable` e `.zone-note` in `base.css`): regola unica per tutti i pulsanti delle zone e per «Mostra la soluzione» (`#btn-reveal`). Un pulsante è *disponibile* o *non disponibile*; quello non disponibile è grigio con bordo tratteggiato e ha `aria-disabled="true"` (mai l'attributo `disabled`: resta toccabile). Un listener di click in fase di cattura lo intercetta (l'app non vede il clic) e scrive sotto i pulsanti la riga `.zone-note` (`role="status"`, sparisce dopo 9 s o quando la situazione cambia): ««X» adesso non è disponibile. [motivo] Puoi usare: A, B e C.» (elenco = pulsanti usabili adesso, in ordine di schermo, al massimo 5, esclusi i grigi). Le regole non stanno nelle app: `actions-zone.js` avvolge `LogicaLab.progress.saveGame` e le ricava dallo stato salvato a ogni cambiamento (`history`, `finished`, `hintStep`, `fix`) e da `loadGame` al caricamento: schema concluso → Annulla, Fornisci aiuto, Zero errori, N errori/Controlla e Mostra la soluzione; Annulla senza mosse; correzione in corso (Sudoku errori); dopo il 3° aiuto «Fornisci aiuto» resta bloccato finché la firma di `history` (lunghezza + ultima voce) non cambia. «Ricomincia» e «Cambia schema» non si bloccano mai. Un'app che ha una regola sua usa `LogicaLab.actions.set(id, disponibile, sorgente, motivo)`; **non** assegna più `.disabled` ai pulsanti delle zone.

**Mostra la soluzione** (suite 1.35.0, `actions-zone.js`, stili `.is-solution` e `.solution-tag` in `base.css`): è una rinuncia, un'uscita dall'allenamento, non un altro aiuto. `#btn-reveal` (un `<button class="btn">` dentro un `.btn-row` nella zona di uscita, sopra `#btn-new`; non esiste più il `.link-row`) è grigio e non disponibile finché in quello schema non è stato visto il 3° aiuto; poi resta disponibile fino a «Ricomincia» o «Cambia schema». Lo stato «sbloccata» è salvato insieme alla partita (`actions-zone.js` aggiunge a ogni `saveGame` i campi `sbloccata` e `soluzione`: le app non li conoscono). Premuto, ogni app chiede conferma (`askReveal`: «Questo schema finisce qui: non conta come risolto e i tuoi tentativi non vengono mostrati») e poi, in `reveal()`, **come prima riga dopo `if (finished) return;` chiama `LogicaLab.actions.solution(true)`**: lo schema prende la cornice tratteggiata nel colore della sessione (`.board-wrap.is-solution`) con l'etichetta «Soluzione», e la cornice resta anche dopo aver ricaricato la pagina, finché lo schema non ricomincia. `reveal()` mostra solo il lavoro dell'app (errori cerchiati, stelle mancanti, pezzi al loro posto), mai i segni dell'utente, e chiude con `finish(false)`: la sessione registra lo schema come *esaminato* (tessera ○), non come risolto. Chi aggiunge un'app con «Mostra la soluzione» segue lo stesso schema.

**Scheda del grado di difficoltà** (suite 1.29.0, `grade-info.js`, stili in `base.css`): il selettore `#level` ha nelle voci **solo il nome del grado** (nessun numero di errori o dimensione dello schema: le app scrivono `opt.textContent = l.name`). Sotto, dentro la colonna di gioco, c'è una `<details class="grade-info">` richiudibile che descrive il grado scelto **per quella app**. I testi stanno tutti in `apps.js`, nel campo `fasce` di ogni app: `significato` (frase breve, nel titolo chiuso) e `dettagli` (da 2 a 4 righe), più `passi` a livello di app (come cambia la prova dentro il grado, se l'app ha la progressione). Chi aggiunge un'app scrive questi testi insieme al resto del registro: `levels.test.js` controlla che ci siano per tutti e quattro i gradi, che non contengano «livello» né «sfida» e che non siano voci del selettore. Aperta o chiusa: la scelta dell'utente si ricorda (`logicalab.gradeinfo.v1`); finché non ha scelto è aperta sugli schermi larghi **e alti** (almeno 861 × 900 px) e chiusa sugli altri, perché con la scheda aperta la colonna centrale può diventare più alta della finestra. **Leggenda ancora chiusa**: quando si prova a sceglierla `level-hints.js` lascia il grado di prima e chiama `LogicaLab.gradeInfo.mostraChiuso()`: la scheda si apre e mostra la Leggenda («si apre con un patto»), il messaggio `maestro-manca` e il pulsante «Scegli un obiettivo», più «Torna a …». Se la scheda non c'è, `level-hints.js` usa ancora la nota di prima. Circuiti non carica dal nucleo `grade-info.js` e `level-hints.js`.

**Margini delle tre schede** (suite 1.27.1, `base.css`): sessione, schema e azioni usano lo stesso `--scheda-pad` (`.75rem 1rem`), quindi il contenuto sta alla stessa distanza dalla cornice sottile. Lo schema non riceve più il margine della colonna (`.stack`) dopo la didascalia vuota della sessione (`.tiles__caption`, che resta nel DOM perché annuncia): se si cambia quella didascalia, ricontrollare che lo schema parta alla stessa altezza delle altre due schede. Se una nuova scheda entra nella riga, deve usare `var(--scheda-pad)`.

**I suoni della sessione** (suite 1.27.0, `session-sound.js`, testato in `session-sound.test.js`): quattro suoni brevi (inizio, pausa, ripresa, conclusione) sintetizzati con WebAudio, senza file audio, con la voce «carillon» (seno + armonica alta, note della scala pentatonica di Do). Regole: **spenti di default**; si accendono con l'impostazione globale `suoniSessione` («Suoni leggeri della sessione», sezione «Suoni»), e quando si accendono si sente un'anteprima; si suonano **solo subito dopo un clic** (`session-ui.js`: «Comincio», «Metti in pausa», «Riprendila»/«Riprendi»/«Passa a questa», conferma di «Concludi la sessione»), **mai per un errore**, mai da soli e mai come unico segnale. Non suonano nella Home (la pagina cambia subito). `LogicaLab.sessionSound.play(motivo)` non fa nulla se l'impostazione è spenta o se il browser non ha audio. Il modulo è nel nucleo e lo usa anche Labirinti; Circuiti non lo carica. Va caricato prima di `session-ui.js`.

**Colore della sessione** (suite 1.17.0): ogni sessione ha un `color` (id: `blu` predefinito, `turchese`, `verde`, `viola`, `arancio`, `ardesia`; `session.colori` ne dà l'elenco, un id sconosciuto torna a `blu`). `session.js` conosce solo l'id, quindi fa parte del nucleo comune; il disegno è in `themes.css` (`--sess`, `--sess-on`, `--sess-soft`, con i valori per chiaro, caldo e scuro; l'alto contrasto resta nero e giallo) e in `base.css` (cornice di 3 px con `body::before`, fascia e tessere). La scheda della sessione (`tiles.js`, sempre presente: senza sessione invita a iniziarne una; con la sessione ha un riquadro colorato con nome, titolo e obiettivo, poi le tessere in griglia) è larga quanto il pannello a destra (`--col-lato`) e contiene anche la riga della sessione (vedi «Struttura della pagina»). Le tre schede (fascia, schema `.game-col`, pannello `.side-panel`) hanno la stessa cornice neutra, gli stessi angoli e stanno vicine: le colonne laterali del layout (`minmax(0, 1fr)`) si dividono lo spazio che avanza e la larghezza dello schema è `--col-gioco`. La cornice si spegne in Impostazioni («Cornice colorata durante la sessione», `data-cornice` su `<html>`). Ogni colore è controllato in ogni tema da `contrasto.test.js`: per aggiungerne uno, aggiungere l'id in `session.js`, le due righe in `themes.css` e l'id nell'elenco del test.

**Dialog [finestre]** (suite 1.62.3): sempre `LogicaLab.ui.dialog()` del nucleo, «Libro aperto» (vedi il README del nucleo). A sinistra (`spiega`) che cosa succede, a destra che cosa si fa o si decide; i pulsanti in `pulsanti`, il principale per ultimo; nelle domande brevi `conferma: true`, con `primo` sul pulsante che non cancella nulla.

Una nuova app: oltre alla voce in `apps.js`, aggiungi la sua scheda in `version.js`. `node shared/js/version.test.js` controlla che registro e schede coincidano e che numeri e date siano validi.

**I conti di ogni prova** (suite 1.35.1, preparazione della modalità lezione): ogni voce di `entries` ha anche `hints` (quante volte è stato premuto «Fornisci aiuto»), `errors` (risposte da rivedere) e `solution` (vista «Mostra la soluzione»). Una **risposta da rivedere** è un «Zero errori», «N errori» o «Controlla lo schema» che non va, o un numero sbagliato nella correzione del Sudoku; non contano i pulsanti premuti senza aver segnato nulla né uno schema fin qui giusto ma incompleto. Una prova **lasciata** (cambiato schema o grado dopo una mossa, un aiuto o una risposta) va in `left`, un elenco a parte che non entra in conteggi, tessere, obiettivi e Traguardi; `session.leave()` non fa partire una sessione. Nelle app il conto sta in `tally` (`progress.newTally`), salvato con la partita. Chi aggiunge un'app: `wrongAnswer()` sulle risposte che non vanno, `tally.hints++` negli aiuti, `tally.solution` in `reveal()`, `leaveProof()` prima di azzerare lo schema. Il conto è nel nucleo (`session.js`).

## Lezione

**Chiave di lezione** (suite 1.62.0, `lesson-key.js`, test: `node shared/js/lesson-key.test.js`): `2B-K7M4P` = classe, minuto di creazione (4 caratteri) e un carattere di controllo. Sostituisce il codice `LL1-…`, che non vale più. `check()` la accetta per 1 ora dalla creazione, secondo l'orologio del computer, con 5 minuti di tolleranza se è indietro: è il tempo per entrare, non la durata della lezione. Trattino, spazi e minuscole non contano. Il controllo scopre ogni carattere sbagliato e ogni scambio di vicini; non è una firma. La crea la pagina `docente/`, che non salva nulla; gli studenti la scrivono in Impostazioni → «Chiave di lezione». Quel riquadro è di `lesson-key-ui.js`: quello del nucleo (`settings.js`) compare solo se esiste `LogicaLab.lessonCode`, che qui non c'è più.

**La lezione** (suite 1.62.0, `activity.js`, test: `node shared/js/activity.test.js`): con o senza chiave è la stessa cosa. Con la chiave si apre con `activity.start(chiave)`, poi la pagina va ricaricata; senza, parte con la prima sessione (`open()`, chiamata da `default-lesson.js`) e tiene la partita già cominciata. Dura 1 ora, prorogabile una volta a 2. Le sessioni portano il suo id in `activity` e si vedono solo quelle; partite e progressi stanno in `logicalab.game.v1:ID` e `logicalab.progress.v1:ID`; `remove(id)` cancella tutto. L'archivio è `logicalab.activity.v1`, con `v: 2`: alla prima apertura della 1.62.0 ciò che era salvato prima si cancella.

- **Chiusura:** si riconosce perché `sessionStorage` è vuoto. Ricaricare, cambiare app o restare fermi non lo sono; una seconda scheda chiede alla prima, con `BroadcastChannel`, se la lezione è aperta. Se il browser ripristina le schede, `sessionStorage` torna e la chiave potrebbe non essere richiesta.
- **Rientro:** senza chiave si riprende. Con la chiave la pagina resta «bloccata» (`current()` è null) finché non la si riscrive; vale fino alla fine della lezione su quel computer. Con «Continua senza chiave» la lezione resta da parte fino alla scadenza.
- **Scadenza:** chi lavora non viene interrotto. La lezione si cancella alla riapertura, con una chiave nuova, o se si torna dopo più di 10 minuti fermi o in un altro giorno (`ended()`).
- **Chiave a lezione cominciata:** si chiede «È tuo questo allenamento?». Con sì le sessioni passano nella lezione con la chiave (`da` ne ricorda l'origine, per `misure.js`), con no si cancellano.

`activity.js` va caricato dopo `ui.js` e `lesson-key.js` e prima di `progress.js`; subito dopo, `lesson-key-ui.js`. Il raggruppamento delle sessioni sta nel nucleo (`session.js`), la lezione no.

**Concludi lezione** (suite 1.38.0, `activity-report.js`, test: `node shared/js/activity-report.test.js`): durante la lezione, con o senza chiave, c'è «Concludi lezione». Quattro passi (suite 1.63.0, stili in `shared/css/concludi.css`):

1. **Il percorso:** le sessioni in ordine di inizio, ognuna con una tabella di una riga (Prove, Risolte, Senza aiuti, Gradi, App, Serie; niente punti), i Traguardi e «Resoconto di sessione», che è quello del nucleo e si apre sopra il dialog. App e serie sono i nomi della Home (`breve` e `gruppo` in `apps.js`).
2. **Informazioni su come funzionano le app:** che cosa contengono i dati `LLD1` e «Copia i dati della lezione». Se cambia il formato, va aggiornato anche questo elenco.
3. **Resoconto di lezione:** PNG con il QR e «Copia codice». Simbolo e colore vengono dal nucleo (`ui.RESOCONTI.lezione`).
4. **Conferma:** due avvisi distinti, dati e resoconto, solo se c'è qualcosa da salvare; poi `activity.remove()` e la pagina si ricarica. Che cosa si è già salvato sta in `sessionStorage` (`logicalab.activity.saved`), con un'impronta: se dopo si lavora ancora, l'avviso ricompare.

Dentro una lezione non c'è «Cancella ora» sulle singole sessioni, così il percorso resta intero. Va caricato dopo `session-ui.js` e `certificate.js`, prima di `header.js`.

**Codice del resoconto e QR** (suite 1.39.0, `activity-code.js`, test: `node shared/js/activity-code.test.js`): il formato è descritto in [`docs/formato-resoconto.md`](docs/formato-resoconto.md). Il QR è disegnato nel PNG con `shared/vendor/qrcode.js` (qrcode-generator 2.0.4, licenza MIT, non modificato).

**Chi aggiunge un'app** le dà una sigla di due caratteri in `activity-code.js` e nel documento del formato, e carica in `index.html` gli stessi script delle altre.

## Nucleo comune con le altre suite

L'unica origine delle parti comuni è il repo [`nucleo`](https://github.com/prof-pedrelli/nucleo), cartella `v1/`: si modificano solo là.

- **Logica Lab e Labirinti** le caricano dal nucleo pubblicato, senza copie.
- **Circuiti** carica dal nucleo pubblicato la home (`home.js`, `home.css`), i colori dei temi (`temi-suite.css`, in tutte le pagine) e, nelle app 01 e 02, `levels.js`, `messages.js`, `tiles-core.js` e `session.js`. Il resto dell'interfaccia è suo. `session.js` salva in `localStorage` e si aspetta che la suite definisca `LogicaLab.apps` e `LogicaLab.sessionUI`.

## Carico ed esercizi

I criteri comuni alle suite stanno in [`metaprogetto01/didattica/carico-ed-esercizi.md`](https://github.com/prof-pedrelli/metaprogetto01/blob/main/didattica/carico-ed-esercizi.md) (repo privato): leggerlo prima di progettare una prova, senza copiarlo qui.

- **App:** dichiara che cos'è una mossa e quali sono i vincoli (o perché le misure non si applicano).
- **Prova:** ha i propri valori di Volume, Coordinazione, Spunti e Catena.
