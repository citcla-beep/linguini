// Stampa in JSON le frasi da far controllare (le usa crea-fogli.py).
import { LANGS, UNITS } from '../src/content.js';
import { unitsFor } from '../src/engine.js';

// Il revisore può non sapere l'italiano: il significato è in inglese.
const ENGLISH = { 'yes-m': 'Yes (said by a man)', 'yes-f': 'Yes (said by a woman)', discount: 'Can you give me a discount?' };
const TOPICS = {
  saluti: 'Greetings', capirsi: 'Communication', numeri: 'Numbers', acquisti: 'Shopping',
  cibo: 'Food', trasporti: 'Transport', hotel: 'Hotel', emergenze: 'Emergencies',
};
const URGENT = new Set(['no-meat', 'no-peanuts', 'not-spicy', 'water', 'no-ice', 'help-me']);

const english = new Map(UNITS.flatMap((u) => u.phrases)
  .map((ph) => [ph.id, ENGLISH[ph.id] ?? ph.langs.en[0].replaceAll('|', ' ')]));

const rows = (lang) => unitsFor(lang).flatMap((u) => u.phrases).map((item) => ({
  id: item.id, topic: TOPICS[item.unitId], english: english.get(item.id), text: item.text,
  urgent: item.unitId === 'emergenze' || URGENT.has(item.id),
})).sort((a, b) => b.urgent - a.urgent);

// Una voce per ogni lingua da far rivedere: { lingua: { name, font, rows } }
const out = Object.fromEntries(Object.entries(LANGS).filter(([, l]) => l.review)
  .map(([lang, { review }]) => [lang, { ...review, rows: rows(lang) }]));
process.stdout.write(JSON.stringify(out));
