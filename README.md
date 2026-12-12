# Linguini 🍜

App per imparare le frasi che servono in viaggio, in **vietnamita**, **cambogiano (khmer)**, **cinese (mandarino)**,
**giapponese**, **spagnolo** e **inglese**.
È una web app installabile (PWA) senza dipendenze né build.

## Avvio

Serve solo Node.js.

```
npm start            # http://localhost:5173
npm start -- --lan   # raggiungibile anche dal telefono, sulla stessa rete Wi-Fi
npm test             # controlla contenuti e logica
npm run audio        # registra le frasi nuove o cambiate (Azure)
npm run revisione    # crea i fogli Excel per i madrelingua
```

Con `--lan` il telefono usa `http://`: va bene per provare l'app, ma il browser blocca
**modalità offline e microfono**. Per averli sul telefono, l'app va pubblicata su un
indirizzo `https://`. Basta un qualsiasi hosting statico.

## Che cosa c'è

- **Percorso**: 8 situazioni, ognuna con due lezioni e una prova "Sul campo". Nessun blocco, nessuna vita da perdere.
- **Esercizi**: schede, significato, ascolto, traduzione, situazioni, frasi da comporre, coppie, pronuncia a voce.
- **Frasario**: ricerca, testo a tutto schermo da mostrare, numeri di emergenza.
- **Ripasso**: le frasi tornano dopo 1, 2, 4, 8, 16 e 30 giorni; quelle sbagliate tornano subito.

I progressi sono salvati nel browser (`localStorage`), solo su quel dispositivo.

## Link diretti

`?lang=vi` (oppure `km`, `en`) apre subito quel corso; `&vista=frasario` (oppure `percorso`, `ripasso`)
apre anche la scheda. Waytinery usa questi link nella giornata, per i paesi delle tappe.

## Audio

L'app usa per prime le registrazioni in `audio/`. Le scarica tutte alla prima apertura e, su
`https://`, le conserva per l'uso offline: in **Opzioni → Audio incluso** vedi quante sono pronte.
Se una registrazione manca o non corrisponde più al testo, usa la voce del dispositivo. Se manca
anche quella, la frase resta senza audio e non compare negli esercizi di ascolto.

### Registrare le frasi

1. Nel portale Azure crea una risorsa **Speech** con il piano **Free F0**, non S0.
2. Copia `.env.example`, chiama la copia `.env` e inserisci chiave e area. **Non pubblicare questo
   file e non condividerlo**: `.gitignore` lo esclude già da Git.
3. Esegui `npm run audio`, poi `npm test`. La prima volta servono circa 14 minuti; se si
   interrompe, rilancialo e riparte da dove era. `npm run audio -- --dry` fa solo il conteggio.

Ogni lingua sono circa 1.000–1.500 caratteri, molto meno del limite mensile del piano gratuito. Lo script non può controllare quale piano hai
scelto: verifica nel portale che sia **F0**. Ad Azure arrivano solo le frasi, nessun dato personale.

Il riconoscimento vocale dipende dal browser e richiede internet: l'audio può essere inviato
al servizio vocale del browser. Se non è disponibile, si passa all'autovalutazione.

## Contenuti

Le frasi sono tutte in `src/content.js`, con il formato spiegato all'inizio del file.

### Aggiungere una lingua

Tutto quello che riguarda una lingua sta in `src/langs.js`: nome, paesi, voce di Azure, scrittura,
legenda della pronuncia, toni, numeri di emergenza, foglio di revisione. Per aggiungerne una:

1. una voce in `src/langs.js` (i campi sono spiegati all'inizio del file);
2. le frasi in `src/content.js`, con il codice della lingua accanto a `en`, `vi`, `km`…;
3. `npm test`, che controlla blocchi, scrittura e paesi; poi `npm run audio`.

App, script e test leggono le lingue da lì. Anche Waytinery: in base al paese della tappa propone
il corso giusto, quindi una lingua nuova compare anche lì al suo aggiornamento successivo.
Dopo ogni modifica esegui `npm test`. Se la frase era già registrata, il test fallisce finché
non esegui di nuovo `npm run audio`.

`npm run revisione` crea in `revisione/` un foglio per ogni lingua da rivedere (tutte tranne l'inglese), con le
istruzioni in inglese e le frasi urgenti in alto. Richiede Python e `pip install openpyxl`. Non
sovrascrive i fogli esistenti, che potrebbero contenere correzioni.

> **Da far rivedere:** traduzioni e pronunce non sono ancora state controllate da madrelingua.
> Dai la precedenza alle frasi su salute, allergie ed emergenze. Cinese, giapponese e spagnolo sono
> stati aggiunti dopo e sono ancora tutti da rivedere.
> Prima di partire verifica anche i numeri di emergenza.

## Struttura

| File | Contenuto |
| --- | --- |
| `src/langs.js` | Le lingue: paesi, voce, pronuncia, toni, emergenze |
| `src/content.js` | Frasi |
| `src/engine.js` | Lezioni, esercizi, ripasso (logica pura, coperta dai test) |
| `src/session.js` | Svolgimento di una lezione |
| `src/app.js` | Percorso, frasario, ripasso, opzioni |
| `src/audio.js` | Voce, microfono, effetti |
| `src/ui.js`, `src/art.js` | Componenti condivisi, mascotte, icone |
| `src/store.js` | Salvataggio |
| `audio/` | Registrazioni e `index.json`, creati da `npm run audio` |
| `tools/` | Script per l'audio e per i fogli di revisione |
| `sw.js` | Modalità offline: se aggiungi un file, inseriscilo in `FILES` |
