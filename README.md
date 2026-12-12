# Linguini 🍜

App per imparare le frasi che servono in viaggio, in **vietnamita**, **cambogiano (khmer)** e **inglese**.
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

Tutte le frasi insieme sono circa 3.600 caratteri. Lo script non può controllare quale piano hai
scelto: verifica nel portale che sia **F0**. Ad Azure arrivano solo le frasi, nessun dato personale.

Il riconoscimento vocale dipende dal browser e richiede internet: l'audio può essere inviato
al servizio vocale del browser. Se non è disponibile, si passa all'autovalutazione.

## Contenuti

Le frasi sono tutte in `src/content.js`, con il formato spiegato all'inizio del file.
Dopo ogni modifica esegui `npm test`. Se la frase era già registrata, il test fallisce finché
non esegui di nuovo `npm run audio`.

`npm run revisione` crea in `revisione/` un foglio per il khmer e uno per il vietnamita, con le
istruzioni in inglese e le frasi urgenti in alto. Richiede Python e `pip install openpyxl`. Non
sovrascrive i fogli esistenti, che potrebbero contenere correzioni.

> **Da far rivedere:** traduzioni e pronunce non sono ancora state controllate da madrelingua.
> Dai la precedenza al khmer e alle frasi su salute, allergie ed emergenze.
> Prima di partire verifica anche i numeri di emergenza.

## Struttura

| File | Contenuto |
| --- | --- |
| `src/content.js` | Lingue e frasi |
| `src/engine.js` | Lezioni, esercizi, ripasso (logica pura, coperta dai test) |
| `src/session.js` | Svolgimento di una lezione |
| `src/app.js` | Percorso, frasario, ripasso, opzioni |
| `src/audio.js` | Voce, microfono, effetti |
| `src/ui.js`, `src/art.js` | Componenti condivisi, mascotte, icone |
| `src/store.js` | Salvataggio |
| `audio/` | Registrazioni e `index.json`, creati da `npm run audio` |
| `tools/` | Script per l'audio e per i fogli di revisione |
| `sw.js` | Modalità offline: se aggiungi un file, inseriscilo in `FILES` |
