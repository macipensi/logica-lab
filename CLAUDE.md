# CLAUDE.md – Logica Lab

Aggiornato il 30 dicembre 2026 (suite 1.68.0). Qui c'è solo ciò che non si ricava da `README.md`, `docs/` e dal README del repo `nucleo`: **leggili prima**.
Lingua: con l'utente e nei testi delle app, italiano.

Regole comuni in metaprogetto01/regole/: segui comunicazione.md e git.md; leggi com_main.md e git_main.md per sapere come lavora il MetaProgetto, che soltanto li applica. Se non hai quel repo, dillo a prof.

Legenda: **[C]** confermato dall'utente · **[P]** proposta o scelta di Claude · **[?]** non sicuro o non verificato.

## Scopo e stato
- App di logica per la scuola media, percepite come un unico set. [C]
- Otto app pubblicate su GitHub Pages; Netlify resta in parallelo. [C]
- Nessun lavoro lasciato a metà, salvo il ramo `rifai-prova` (vedi sotto). I test di `logica-lab` passano (30 dicembre); quelli di `labirinti` passavano il 27.
- Prove fatte solo in un browser simulato per le ultime novità: mancano PC di scuola, touchpad, tocco e telefono.

## Repo
Tutti sotto `github.com/macipensi/`, clonati uno accanto all'altro.

| Repo | Contenuto | Rapporto |
|---|---|---|
| `logica-lab` (pubblico) | questa suite | carica il `nucleo` |
| `nucleo` (pubblico) | parti comuni, in `v1/` | unica origine delle parti comuni |
| `labirinti` (pubblico) | suite dei labirinti | carica il `nucleo` |
| `circuiti` (pubblico) | suite dei circuiti | carica dal `nucleo` la Home, stile, temi, impostazioni e, nelle app 01 e 02, testata, gradi e sessioni; dal 30 dicembre 2026 anche la lezione |
| `metaprogetto01` (privato) | documenti comuni e riassunti delle suite | niente codice delle app |

## Dipendenze
- **Ciò che arriva su `main` di `nucleo` va subito online in tutte le suite.** Prima si prova in ognuna. Un cambiamento incompatibile va in `v2/`. [C: parti comuni solo nel nucleo]
- La Home (`home.js`, `home.css`) è usata da tutte e tre le suite. `apps.js`: `gruppo`, `livello` (ordine), `breve`, `pubblicata`, `status`.
- Ogni suite ha chiavi di salvataggio proprie (`suite.js` → `chiave`): non cambiarle.
- Dal 28 dicembre 2026 Circuiti non usa più copie del nucleo: una modifica a stile, temi, impostazioni e «Personalizza» arriva subito anche lì; a testata, gradi, messaggi e sessioni, nelle app 01 e 02.
- Formati letti anche fuori dalle app: chiave di lezione (`2B-K7M4P`, prima codice `LL1`), resoconto `LLR1`, dati `LLD2` e, fino alla 1.63.0, `LLD1` (`docs/` del nucleo). Ogni app nuova ha una sigla in `suite-elenco.js`, nel nucleo, prima di essere pubblicata. L'indice sui resoconti sarà calcolato da un'app separata dell'utente. [C] [?] stato di quell'app.
- Lezione, avatar, resoconto di lezione e misure sono nel nucleo (README, «Lezione comune»), sotto `palestra.`: una sola lezione per tutte le suite che la usano. [C]

## Preferenze dell'utente [C]
- **Non agire senza permesso:** dire che cosa si intende fare e attendere conferma.
- Per i lavori nuovi: riassunto dei compiti (con i casi non previsti), **per intero in chat**, poi il suo ok.
- Rami nuovi; unione su `main` solo con il suo ok.
- In `logica-lab`, commit e push sul ramo senza chiedere, seguiti dai comandi per VS Code (usa un Mac).
- Comandi git: **uno per blocco di codice**, mai più comandi su una riga. Guidarlo passo per passo.
- In `circuiti`: solo rami nuovi, mai direttamente su `main`.
- In `metaprogetto01`: si scrive solo in `logica-lab/`, sempre dopo conferma.
- A fine lavoro: proporre le modifiche a `metaprogetto01/logica-lab/riassunto-suite-logica-lab.md` e, con il suo ok, scriverle su `main`. Breve, stato attuale e non cronologia.
- Seguire `metaprogetto01/metodo-di-lavoro.md`.
- Sulle questioni concettuali preferisce andare piano e tornarci sopra.

## Decisioni e perché
Il «come» è nel README.

**Didattica e tono**
- Niente punteggi, vite, rosso o conto alla rovescia: l'allenamento deve essere senza ansia.
- Gradi suggeriti e mai bloccati: decide lo studente. Unica eccezione la Leggenda, che è un patto e non un esame. [C]
- «Livello» non compare nei testi: è riservato a un futuro discorso sulle competenze. Si dice «grado di difficoltà» (per intero) e «prova»; «schema» è il disegno. [C]
- Resoconto separato dalla conclusione della sessione: la rendicontazione «rompe l'incantesimo». [C] La parola «attestato» non si usa. [C]
- Il grado dice quanto si chiede, il passo (invisibile) su quale schema: così lo studente sceglie una cosa sola. Si sale dopo 3 prove sicure [C]; i pesi della discesa sono [P], da provare in classe.

**Interfaccia**
- Azioni principali a destra, perché lo schema resti in vista mentre si preme. [C]
- Sessione nella colonna sinistra con molto spazio: nell'allenamento è centrale. [C]
- Comandi all'imperativo, rivolti all'app («Annulla», «Fornisci aiuto»). [C]
- Spiegazione che indica un punto: l'app mostra come trovarlo, senza cambiare le scelte salvate. Vale per tutte le suite. [C]

**Lezione (28 dicembre 2026)**
- Con o senza chiave è identica: solo le sue sessioni, stessa chiusura che cancella tutto, 1 ora prorogabile a 2. [C]
- La chiave contiene l'ora di creazione e vale 1 ora per il primo ingresso; niente firma digitale. [C]
- Dopo una chiusura involontaria: con la chiave si rientra solo riscrivendola, senza si riprende. [C]
- «È tuo questo allenamento?», 10 minuti di fermo dopo la scadenza, 5 minuti di tolleranza sull'orologio: [P], accettati.

**Privacy (computer condivisi)**
- Nessun account né server; sessioni cancellate con la lezione; nessun elenco di nomi usati. [C: conservazione breve]
- Misure e resoconti senza nomi; l'app non invia nulla in rete. [C]

**Comuni alle suite**
- Criteri sugli esercizi di completamento: `metaprogetto01/didattica/carico-ed-esercizi.md` (ipotesi da verificare).
- Avatar legato alla lezione, non alla sessione; facoltativo. [C]

**Tecnica**
- Script classici senza build, scelta dell'utente. [C]
- Nomi interni rimasti in vecchio stile (`base`…`maestro`, `schemi`, `certificate.js`): **non rinominarli**, romperebbero i dati salvati.

## Eseguire e testare
Serve `nucleo` clonato accanto. Dalla cartella `logica-lab`:

```
python3 -m http.server 8000
```

```
for t in $(git ls-files '*.test.js'); do (cd "$(dirname "$t")" && node "$(basename "$t")") || echo "FALLITO $t"; done
```

(Lo stesso ciclo vale in `labirinti`.)

- **Le pagine caricano il nucleo pubblicato, non quello locale**, e senza rete non funzionano. Per provare una modifica del nucleo prima di `main` c'è `node strumenti/prova.js`, nel repo `nucleo`: apre le pagine delle tre suite con il nucleo locale e ne lancia i test. Serve Playwright.
- A ogni rilascio: `shared/js/version.js`.

## Problemi aperti
- Star Battle 9 × 9 (Leggenda di «trova gli errori»): la nona regione non ha nome né colore. Rimandato dall'utente. [C]
- «Ultime stelle»: compare «Mancano 1 stella».
- Con obiettivi oltre 40 prove, le tessere più vecchie non vengono disegnate (`tiles-core.js`, nel nucleo).
- Ramo `rifai-prova` («Rifai questa prova» in tutte le app, 23 dicembre): non unito e ora in conflitto con `main`. Oggi la funzione c'è solo nei Sudoku. Non si riprende così com'è e non va eliminato; se estendere la funzione si decide in MAIN. [C]
- Consegna dei dati: da provare con il modulo vero e sui PC di scuola.
- Colori del tema Caldo e loghi: provvisori.

## Prossimi passi possibili
Nessuno è stato fissato: chiedere all'utente.
- Nuova app Sudoku per riempire zone vuote (riga, colonna, altre forme): idea dell'utente, forme da decidere.
- Soglie di «chiarezza», «adeguatezza» e «correttezza» dopo le prime raccolte.
- «Livello» e competenze; che cosa proporre a una coppia.
