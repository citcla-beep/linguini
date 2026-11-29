import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { LANGS, UNITS } from '../src/content.js';
import * as E from '../src/engine.js';

const codes = Object.keys(LANGS);

test('contenuti: id unici, blocchi allineati, niente campi vuoti', () => {
  const ids = UNITS.flatMap((u) => u.phrases.map((ph) => ph.id));
  assert.equal(new Set(ids).size, ids.length);
  for (const ph of UNITS.flatMap((u) => u.phrases)) {
    for (const [lang, [text, pron]] of Object.entries(ph.langs)) {
      assert.ok(codes.includes(lang), `${ph.id}: lingua sconosciuta ${lang}`);
      const [t, r] = [text.split('|'), pron.split('|')];
      assert.equal(t.length, r.length, `${ph.id}/${lang}: ${t.length} blocchi di testo, ${r.length} di pronuncia`);
      assert.ok([...t, ...r].every((s) => s.trim()), `${ph.id}/${lang}: blocco vuoto`);
      if (lang === 'km') assert.match(text, /[ក-៿]/, `${ph.id}: manca la scrittura khmer`);
    }
  }
});

test('contenuti: nessun testo o significato doppio nella stessa lingua', () => {
  for (const lang of codes) {
    const all = E.unitsFor(lang).flatMap((u) => u.phrases);
    for (const key of ['text', 'it']) {
      assert.equal(new Set(all.map((i) => i[key])).size, all.length, `${lang}: ${key} doppio`);
    }
  }
});

test('le due lezioni coprono tutte le frasi dell’unità', () => {
  for (const lang of codes) {
    for (const unit of E.unitsFor(lang)) {
      const learned = E.lessonsFor(unit).filter((l) => l.mode === 'learn').flatMap((l) => l.items);
      assert.deepEqual(learned, unit.phrases);
    }
  }
});

function checkStep(s, canListen) {
  if (!canListen) assert.notEqual(s.type, 'listen');
  if (s.options) {
    assert.equal(new Set(s.options.map((o) => o.text)).size, 4);
    assert.ok(s.options.includes(s.item));
  }
  if (s.type === 'situation') assert.ok(s.item.sit);
  if (s.type === 'build') {
    const left = s.tiles.map((t) => t.text);
    for (const word of s.answer) {
      assert.ok(left.includes(word));
      left.splice(left.indexOf(word), 1);
    }
    assert.equal(left.length, 2);
  }
}

test('ogni lezione genera esercizi risolvibili', () => {
  for (const lang of codes) {
    const units = E.unitsFor(lang);
    const pool = units.flatMap((u) => u.phrases);
    for (const lesson of units.flatMap(E.lessonsFor)) {
      for (const canListen of [true, false]) {
        const steps = E.buildSession({ ...lesson, pool, canListen: () => canListen });
        assert.ok(steps.length >= 10 && steps.length <= 20, `${lesson.id}: ${steps.length} passi`);
        steps.forEach((s) => checkStep(s, canListen));
      }
    }
  }
});

test('il ripasso funziona anche con una sola frase', () => {
  const pool = E.unitsFor('km').flatMap((u) => u.phrases);
  for (const n of [1, 3, 8]) {
    const steps = E.buildSession({ items: pool.slice(0, n), pool, mode: 'review', canListen: () => true });
    assert.ok(steps.length > n);
    steps.forEach((s) => checkStep(s, true));
  }
});

test('le schede arrivano prima delle domande sulla stessa frase', () => {
  const units = E.unitsFor('vi');
  const steps = E.buildSession({ ...E.lessonsFor(units[0])[0], pool: units.flatMap((u) => u.phrases) });
  const shown = new Set();
  for (const s of steps) {
    if (s.type === 'card') shown.add(s.item.id);
    else for (const i of s.items ?? [s.item]) assert.ok(shown.has(i.id));
  }
});

test('gli esercizi di ascolto usano solo frasi con audio', () => {
  const pool = E.unitsFor('km').flatMap((u) => u.phrases);
  const withAudio = new Set(pool.filter((_, i) => i % 2).map((i) => i.id));
  const canListen = (item) => withAudio.has(item.id);
  for (let n = 0; n < 50; n++) {
    const steps = E.buildSession({ items: pool.slice(0, 8), pool, mode: 'learn', canListen });
    for (const s of steps) if (s.type === 'listen') assert.ok(canListen(s.item));
  }
});

test('audio: ogni registrazione ha il suo file e corrisponde al testo attuale', () => {
  const url = (path) => new URL(`../audio/${path}`, import.meta.url);
  const index = JSON.parse(readFileSync(url('index.json'), 'utf8'));
  for (const [lang, entries] of Object.entries(index)) {
    const phrases = new Map(E.unitsFor(lang).flatMap((u) => u.phrases).map((i) => [i.id, i.text]));
    for (const [id, { text }] of Object.entries(entries)) {
      assert.ok(existsSync(url(`${lang}/${id}.mp3`)), `manca audio/${lang}/${id}.mp3`);
      assert.equal(text, phrases.get(id), `${lang}/${id}: audio da rigenerare con "npm run audio"`);
    }
  }
});

test('toni vietnamiti', () => {
  assert.deepEqual(['ba', 'chào', 'nói', 'cảm', 'lỗi', 'được', 'ớt', 'Mười'].map(E.toneOf),
    ['→', '↘', '↗', '∪', '≀', '↓', '↗', '↘']);
});

test('tessere: la maiuscola non svela l’inizio, ma "I" resta maiuscola', () => {
  const tiles = (text) => E.tilesOf({ chunks: text.split('|'), pronChunks: [] }).map((t) => t.text);
  assert.deepEqual(tiles('Is|it|far?'), ['is', 'it', 'far']);
  assert.deepEqual(tiles("I'm|lost"), ["I'm", 'lost']);
});

test('voce: punteggio tollerante', () => {
  const item = { text: 'Xin chào' };
  assert.equal(E.speechScore('xin chào!', item), 1);
  assert.equal(E.speechScore('', item), 0);
  assert.ok(E.speechScore('tạm biệt', item) < E.SPEECH_OK);
  assert.equal(E.speechScore('5', { text: 'Five', digit: '5' }), 1);
  assert.equal(E.speechScore('ខ្ញុំ មិន យល់ ទេ', { text: 'ខ្ញុំមិនយល់ទេ' }), 1);
});

test('ripasso e serie di giorni', () => {
  assert.deepEqual(E.nextSrs(undefined, true, 100), { box: 0, due: 101 });
  assert.deepEqual(E.nextSrs({ box: 0, due: 101 }, true, 101), { box: 1, due: 103 });
  assert.deepEqual(E.nextSrs({ box: 1, due: 103 }, true, 101), { box: 1, due: 103 });
  assert.deepEqual(E.nextSrs({ box: 4, due: 1 }, false, 100), { box: 0, due: 100 });
  assert.equal(E.nextStreak({ count: 3, last: 9 }, 10).count, 4);
  assert.equal(E.nextStreak({ count: 3, last: 10 }, 10).count, 3);
  assert.equal(E.nextStreak({ count: 3, last: 8 }, 10).count, 1);
  assert.equal(E.liveStreak({ count: 3, last: 8 }, 10), 0);
  const items = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
  const r = E.reviewItems(items, { a: { box: 2, due: 5 }, b: { box: 0, due: 20 } }, 10);
  assert.deepEqual([r.seen.length, r.due.length, r.pick[0].id], [2, 1, 'a']);
});
