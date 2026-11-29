// Genera gli MP3 delle frasi con Azure Speech (piano gratuito F0).
//   npm run audio            crea solo l'audio mancante o delle frasi cambiate
//   npm run audio -- --dry   mostra che cosa farebbe, senza contattare Azure
// La chiave si legge dal file .env (vedi .env.example). Ad Azure arrivano solo le frasi.
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { LANGS } from '../src/content.js';
import { unitsFor } from '../src/engine.js';

const AUDIO = fileURLToPath(new URL('../audio/', import.meta.url));
const INDEX = `${AUDIO}index.json`;
const VOICES = { vi: 'vi-VN-HoaiMyNeural', km: 'km-KH-SreymomNeural', en: 'en-US-JennyNeural' };
const SPECIAL = { 'km/yes-m': 'km-KH-PisethNeural' }; // il "sì" maschile con una voce maschile
const MAX_CHARS = 10_000; // freno di sicurezza: tutte le frasi insieme sono circa 3.600 caratteri
const PAUSE = 3200; // il piano F0 accetta 20 richieste al minuto
const MAX_TRIES = 5;

const wait = (ms) => new Promise((done) => setTimeout(done, ms));
const xml = (s) => s.replace(/[<>&"']/g, (c) => `&#${c.charCodeAt(0)};`);

function stop(message) {
  console.error(`\n${message}`);
  process.exit(1);
}

const index = JSON.parse(await readFile(INDEX, 'utf8'));
const wanted = Object.keys(LANGS).flatMap((lang) => unitsFor(lang).flatMap((u) => u.phrases)
  .map(({ id, text }) => ({ lang, id, text, voice: SPECIAL[`${lang}/${id}`] ?? VOICES[lang] })));
const todo = wanted.filter(({ lang, id, text, voice }) => {
  const clip = index[lang]?.[id];
  return clip?.text !== text || clip.voice !== voice || !existsSync(`${AUDIO}${lang}/${id}.mp3`);
});
const chars = todo.reduce((sum, { text }) => sum + text.length, 0);

console.log(`Frasi da registrare: ${todo.length} su ${wanted.length} (${chars} caratteri).`);
if (process.argv.includes('--dry')) process.exit();
if (chars > MAX_CHARS) stop(`Mi fermo: superano il limite di sicurezza di ${MAX_CHARS} caratteri.`);

if (todo.length) {
  const { AZURE_SPEECH_KEY: key, AZURE_SPEECH_REGION: region } = process.env;
  if (!key || !/^[a-z0-9]+$/.test(region ?? '')) {
    stop('Mancano chiave o area. Copia .env.example in .env e compila le due righe (area, per esempio: westeurope).');
  }
  const base = `https://${region}.tts.speech.microsoft.com/cognitiveservices`;
  const auth = { 'Ocp-Apim-Subscription-Key': key, 'User-Agent': 'tts-client' };

  const list = await fetch(`${base}/voices/list`, { headers: auth });
  if (list.status === 401 || list.status === 403) stop('Azure rifiuta la chiave: controlla chiave e area nel file .env.');
  if (!list.ok) stop(`Azure non risponde come previsto (errore ${list.status}). Riprova più tardi.`);
  const available = new Set((await list.json()).map((v) => v.ShortName));
  const missing = [...new Set(todo.map((t) => t.voice))].filter((v) => !available.has(v));
  if (missing.length) stop(`Voci non disponibili in quest'area: ${missing.join(', ')}. Prova un'altra area.`);

  console.log(`Ci vorranno circa ${Math.ceil((todo.length * PAUSE) / 60_000)} minuti. Se si interrompe, rilancia: riparte da dove era.`);
  for (const [n, item] of todo.entries()) {
    const mp3 = await synthesize(base, auth, item);
    await mkdir(`${AUDIO}${item.lang}`, { recursive: true });
    await writeFile(`${AUDIO}${item.lang}/${item.id}.mp3`, mp3);
    (index[item.lang] ??= {})[item.id] = {
      text: item.text, voice: item.voice, v: createHash('sha256').update(mp3).digest('hex').slice(0, 10),
    };
    await saveIndex();
    console.log(`${n + 1}/${todo.length}  ${item.lang}/${item.id}`);
    if (n + 1 < todo.length) await wait(PAUSE);
  }
}

await removeOld();
console.log('Fatto. Ora esegui: npm test');

async function synthesize(base, auth, { lang, text, voice }) {
  const body = `<speak version="1.0" xml:lang="${LANGS[lang].bcp47}"><voice name="${voice}">${xml(text)}</voice></speak>`;
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(`${base}/v1`, {
      method: 'POST',
      headers: {
        ...auth, 'Content-Type': 'application/ssml+xml',
        'X-Microsoft-OutputFormat': 'audio-24khz-48kbitrate-mono-mp3',
      },
      body,
    });
    if (res.ok) {
      const mp3 = Buffer.from(await res.arrayBuffer());
      if (mp3.length) return mp3;
      stop(`Azure ha restituito un audio vuoto per "${text}".`);
    }
    const retry = res.status === 429 || res.status >= 500;
    if (!retry || attempt === MAX_TRIES) {
      stop(`Azure ha risposto con l'errore ${res.status} per "${text}". L'audio già creato è salvo: `
        + 'rilancia più tardi. Non serve passare a un piano a pagamento.');
    }
    await wait((Number(res.headers.get('retry-after')) || attempt * 10) * 1000);
  }
}

async function saveIndex() {
  await writeFile(INDEX, `${JSON.stringify(index, null, 1)}\n`);
}

/** Elimina l'audio delle frasi tolte dai contenuti. */
async function removeOld() {
  const keep = new Set(wanted.map(({ lang, id }) => `${lang}/${id}`));
  for (const lang of Object.keys(LANGS)) {
    for (const id of Object.keys(index[lang] ?? {})) if (!keep.has(`${lang}/${id}`)) delete index[lang][id];
    if (!existsSync(`${AUDIO}${lang}`)) continue;
    for (const file of await readdir(`${AUDIO}${lang}`)) {
      if (file.endsWith('.mp3') && !keep.has(`${lang}/${file.slice(0, -4)}`)) await rm(`${AUDIO}${lang}/${file}`);
    }
  }
  await saveIndex();
}
