// Logica pura dell'app (niente DOM): si prova con `npm test`.
import { LANGS, UNITS } from './content.js';

// ---------- Contenuti ----------

function localize(phrase, unitId, lang) {
  const entry = phrase.langs[lang];
  if (!entry) return null;
  const chunks = entry[0].split('|');
  const pronChunks = entry[1].split('|');
  return {
    id: phrase.id, unitId, it: phrase.it, sit: phrase.sit, digit: phrase.digit,
    note: phrase.note?.[lang],
    text: chunks.join(LANGS[lang].joiner), pron: pronChunks.join(' '),
    chunks, pronChunks,
  };
}

export function unitsFor(lang) {
  return UNITS.map((unit) => ({
    ...unit,
    phrases: unit.phrases.map((ph) => localize(ph, unit.id, lang)).filter(Boolean),
  }));
}

/** Due lezioni per imparare e una finale "Sul campo" per ogni unità. */
export function lessonsFor(unit) {
  const half = Math.ceil(unit.phrases.length / 2);
  const preview = (items) => items.slice(0, 2).map((i) => i.it.replace(/ [/(].*$/, '')).join(' · ');
  const parts = [unit.phrases.slice(0, half), unit.phrases.slice(half)];
  return [
    ...parts.map((items, i) => ({
      id: `${unit.id}-${i + 1}`, mode: 'learn', title: `Lezione ${i + 1}`, subtitle: preview(items), items,
    })),
    { id: `${unit.id}-campo`, mode: 'field', title: 'Sul campo', subtitle: 'Mettiti alla prova', items: unit.phrases },
  ];
}

// ---------- Utilità ----------

export function shuffle(list, rng = Math.random) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Legenda dei toni di una lingua (vuota se la lingua non ha toni). */
export function toneLegend(lang) {
  const { tones } = LANGS[lang];
  return tones ? [tones.none, ...Object.values(tones.marks)] : [];
}

/** Freccia del tono di una sillaba, ricavata dai segni diacritici (vietnamita, pinyin). */
export function toneOf(syllable, lang) {
  const { marks, none } = LANGS[lang].tones;
  for (const ch of syllable.normalize('NFD')) if (marks[ch]) return marks[ch][0];
  return none[0];
}

// Punteggiatura da togliere dalle tessere, anche spagnola (¿ ¡) e cinese/giapponese (？ ！ 。 ，)
const TILE_PUNCT = /[?!.,…¿¡？！。，、]/g;

/** Tessere senza punteggiatura né maiuscola iniziale, che svelerebbero l'ordine. */
export function tilesOf(item) {
  return item.chunks.map((chunk, i) => {
    let text = chunk.replace(TILE_PUNCT, '');
    if (i === 0 && !/^I\b/.test(text)) text = text[0].toLowerCase() + text.slice(1);
    return { text, pron: item.pronChunks[i] };
  });
}

// ---------- Esercizi ----------

function distractors(item, pool, count, rng) {
  const ok = pool.filter((o) => o.id !== item.id && o.text !== item.text && o.it !== item.it);
  const near = shuffle(ok.filter((o) => o.unitId === item.unitId), rng);
  const far = shuffle(ok.filter((o) => o.unitId !== item.unitId), rng);
  return [...near, ...far].slice(0, count);
}

const choice = (type, item, pool, rng) => ({
  type, item, options: shuffle([item, ...distractors(item, pool, 3, rng)], rng),
});

function build(item, pool, rng) {
  const own = tilesOf(item);
  const used = new Set(own.map((t) => t.text.toLowerCase()));
  const extra = [];
  for (const tile of shuffle(pool, rng).flatMap(tilesOf)) {
    if (extra.length === 2) break;
    const key = tile.text.toLowerCase();
    if (!used.has(key)) { used.add(key); extra.push(tile); }
  }
  return { type: 'build', item, answer: own.map((t) => t.text), tiles: shuffle([...own, ...extra], rng) };
}

/**
 * Crea la sequenza di esercizi.
 * mode: 'learn' (schede + pratica), 'field' (situazioni), 'review' (ripasso).
 * canListen(item) dice se la frase ha un audio.
 */
export function buildSession({ items, pool, mode, canListen = () => false, rng = Math.random }) {
  const recognise = (item, i) =>
    choice(i % 2 && canListen(item) ? 'listen' : 'meaning', item, pool, rng);
  const produce = (item) =>
    (item.chunks.length >= 3 ? build(item, pool, rng) : choice('translate', item, pool, rng));
  const speak = (item) => ({ type: 'speak', item });
  const steps = [];

  if (mode === 'learn') {
    // Schede a coppie, seguite subito dalle domande.
    for (let i = 0; i < items.length; i += 2) {
      const pair = items.slice(i, i + 2);
      steps.push(...pair.map((item) => ({ type: 'card', item })));
      steps.push(...shuffle(pair, rng).map((item, j) => recognise(item, i + j)));
    }
    steps.push({ type: 'match', items: shuffle(items, rng).slice(0, 4) });
    const mixed = shuffle(items, rng);
    return [...steps, ...mixed.slice(0, 3).map(produce), ...mixed.slice(-2).map(speak)];
  }

  if (mode === 'field') {
    const order = shuffle(items, rng);
    const inSituation = order.filter((i) => i.sit).slice(0, 5);
    const rest = order.filter((i) => !inSituation.includes(i));
    const sits = inSituation.map((item) => choice('situation', item, pool, rng));
    const others = [...rest, ...inSituation].slice(0, 10 - sits.length).map(produce);
    return [...shuffle([...sits, ...others], rng), ...shuffle(items, rng).slice(0, 2).map(speak)];
  }

  const order = shuffle(items, rng);
  steps.push(...order.map((item, i) => (i % 2 ? produce(item) : recognise(item, i / 2))));
  if (order.length >= 4) steps.push({ type: 'match', items: order.slice(0, 4) });
  return [...steps, ...order.slice(0, 2).map(speak)];
}

// ---------- Voce ----------

const clean = (s) => s.normalize('NFC').toLowerCase().replace(/[\s\p{P}​]/gu, '');

function levenshtein(a, b) {
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = row;
  }
  return prev[b.length];
}

/** Somiglianza 0–1 fra la trascrizione del riconoscimento vocale e la frase. */
export function speechScore(heard, item) {
  const a = clean(heard);
  const b = clean(item.text);
  if (!a) return 0;
  if (item.digit && a === item.digit) return 1;
  return 1 - levenshtein(a, b) / Math.max(a.length, b.length);
}
export const SPEECH_OK = 0.65;

// ---------- Progressi ----------

/** Numero del giorno nel fuso orario locale. */
export const dayNumber = (d = new Date()) =>
  Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);

const INTERVALS = [1, 2, 4, 8, 16, 30]; // giorni prima del prossimo ripasso

export function nextSrs(entry, correct, today) {
  if (!correct) return { box: 0, due: today };
  // Ripetere una frase non ancora in scadenza non allunga l'intervallo.
  if (entry && entry.due > today) return entry;
  const box = Math.min((entry?.box ?? -1) + 1, INTERVALS.length - 1);
  return { box, due: today + INTERVALS[box] };
}

export function nextStreak(streak, today) {
  if (streak.last === today) return streak;
  return { count: streak.last === today - 1 ? streak.count + 1 : 1, last: today };
}

/** Serie da mostrare: si azzera se è saltato almeno un giorno. */
export const liveStreak = (streak, today) => (streak.last >= today - 1 ? streak.count : 0);

export function reviewItems(items, srs, today, limit = 8) {
  const seen = items.filter((i) => srs[i.id]);
  const due = seen.filter((i) => srs[i.id].due <= today);
  const weakestFirst = (a, b) => srs[a.id].box - srs[b.id].box || srs[a.id].due - srs[b.id].due;
  return { seen, due, pick: [...(due.length ? due : seen)].sort(weakestFirst).slice(0, limit) };
}
