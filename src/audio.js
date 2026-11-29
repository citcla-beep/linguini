// Audio delle frasi, riconoscimento vocale ed effetti sonori.
import { LANGS } from './content.js';
import { state } from './store.js';

const synth = window.speechSynthesis;
const Recognition = window.SpeechRecognition ?? window.webkitSpeechRecognition;
let voices = [];

/** Alcuni browser caricano le voci in ritardo: onChange avvisa quando arrivano. */
export function initVoices(onChange) {
  if (!synth) return;
  voices = synth.getVoices();
  synth.addEventListener?.('voiceschanged', () => {
    voices = synth.getVoices();
    onChange();
  });
}

function voiceFor(lang) {
  const tag = (v) => v.lang.toLowerCase().replace('_', '-');
  const matching = voices.filter((v) => tag(v).split('-')[0] === lang);
  const exact = matching.filter((v) => tag(v) === LANGS[lang].bcp47.toLowerCase());
  const list = exact.length ? exact : matching;
  // Senza rete funzionano solo le voci installate sul dispositivo.
  if (!navigator.onLine) return list.find((v) => v.localService);
  return list.find((v) => /natural|google/i.test(v.name)) ?? list[0];
}

// ---------- Audio incluso ----------

const AUDIO_CACHE = 'linguini-audio'; // sw.js non la elimina quando cambia versione
const clips = new Map(); // "lingua/id" -> { text, url }
const player = new Audio();
let loading = false;

export const isLoadingClips = () => loading;

async function fetchClip(cache, url) {
  const saved = await cache?.match(url);
  if (saved) return saved.blob();
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${response.status} ${url}`);
  await cache?.put(url, response.clone());
  return response.blob();
}

/**
 * Scarica l'audio di tutte le lingue, partendo da `first`, e lo conserva per l'uso offline.
 * Tiene i file in memoria: su Safari l'audio servito da un service worker può non partire.
 */
export async function loadClips(first, onChange) {
  if (loading) return;
  loading = true;
  try {
    const index = await (await fetch('audio/index.json')).json();
    const cache = await globalThis.caches?.open(AUDIO_CACHE); // assente su http
    const langs = Object.keys(LANGS).sort((a, b) => (b === first) - (a === first));
    const urls = new Set();
    for (const lang of langs) {
      await Promise.all(Object.entries(index[lang] ?? {}).map(async ([id, { text, v }]) => {
        const url = new URL(`audio/${lang}/${id}.mp3?v=${v}`, document.baseURI).href;
        urls.add(url);
        const key = `${lang}/${id}`;
        if (clips.has(key)) return;
        try {
          clips.set(key, { text, url: URL.createObjectURL(await fetchClip(cache, url)) });
        } catch (err) {
          console.warn('Audio non scaricato:', err); // si riprova quando torna la rete
        }
      }));
      onChange();
    }
    for (const request of await cache?.keys() ?? []) {
      if (!urls.has(request.url)) await cache.delete(request);
    }
  } catch (err) {
    console.warn('Audio incluso non disponibile:', err);
  } finally {
    loading = false;
    onChange();
  }
}

/** La registrazione vale solo se corrisponde al testo attuale della frase. */
function clipFor(item, lang) {
  const clip = clips.get(`${lang}/${item.id}`);
  return clip?.text === item.text ? clip : null;
}

export const hasClip = (item, lang) => Boolean(clipFor(item, lang));
export const canPlay = (item, lang) => hasClip(item, lang) || Boolean(synth && voiceFor(lang));

/** Riproduce la registrazione della frase; se manca, usa la voce del dispositivo. */
export function say(item, lang, slow = state.settings.slow) {
  hush();
  const clip = clipFor(item, lang);
  if (clip) {
    player.src = clip.url;
    player.playbackRate = slow ? 0.65 : 1;
    player.play().catch((err) => {
      if (err.name !== 'AbortError') console.warn('Audio non riprodotto:', err);
    });
    return;
  }
  const voice = synth && voiceFor(lang);
  if (!voice) return; // meglio il silenzio di una voce nella lingua sbagliata
  const u = new SpeechSynthesisUtterance(item.text);
  u.voice = voice;
  u.lang = voice.lang;
  u.rate = slow ? 0.6 : 0.9;
  synth.speak(u);
}

export function hush() {
  player.pause();
  synth?.cancel();
}

export const canRecognise = () => Boolean(Recognition && navigator.onLine);

/** Ascolta una frase: `result` contiene le possibili trascrizioni, `stop` interrompe. */
export function listen(lang) {
  hush();
  const rec = new Recognition();
  rec.lang = LANGS[lang].bcp47;
  rec.maxAlternatives = 5;
  const result = new Promise((resolve, reject) => {
    let heard = [];
    rec.onresult = (e) => { heard = Array.from(e.results[0], (alt) => alt.transcript); };
    rec.onerror = (e) => reject(new Error(e.error));
    rec.onend = () => resolve(heard);
    rec.start();
  });
  return { result, stop: () => rec.abort() };
}

// ---------- Effetti ----------

let ctx;
function play(list, type = 'triangle') {
  if (!state.settings.sounds) return;
  try {
    ctx ??= new AudioContext();
    ctx.resume();
    for (const [freq, at, len] of list) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t = ctx.currentTime + at;
      osc.type = type;
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.12, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + len);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + len);
    }
  } catch { /* audio non disponibile */ }
}

export const fx = {
  ok: () => play([[660, 0, 0.12], [880, 0.09, 0.2]]),
  no: () => { play([[220, 0, 0.25]], 'sine'); navigator.vibrate?.(60); },
  win: () => play([[523, 0, 0.15], [659, 0.12, 0.15], [784, 0.24, 0.15], [1047, 0.36, 0.4]]),
};
