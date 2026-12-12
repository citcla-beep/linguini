// Schermate principali: percorso, frasario, ripasso, impostazioni.
import { LANGS } from './content.js';
import { unitsFor, lessonsFor, reviewItems, liveStreak, dayNumber, toneLegend } from './engine.js';
import { state, save, course, resetCourse } from './store.js';
import { initVoices, loadClips, isLoadingClips, hasClip, canPlay, say, hush } from './audio.js';
import { lino, noodlePath, ICONS } from './art.js';
import { esc, phraseHtml, soundButtons, openDialog } from './ui.js';
import { startSession } from './session.js';

const root = document.querySelector('#app');
const TABS = [
  ['home', 'Percorso', ICONS.home],
  ['book', 'Frasario', ICONS.book],
  ['review', 'Ripasso', ICONS.review],
  ['settings', 'Opzioni', ICONS.settings],
];

let view = 'home'; // una scheda, 'pick' (scelta lingua) oppure 'session'
let filter = { unit: 'all', query: '' };

const allPhrases = () => unitsFor(state.lang).flatMap((u) => u.phrases);

// ---------- Struttura ----------

function render() {
  if (view === 'session') return;
  if (!state.lang || view === 'pick') {
    root.innerHTML = pickView();
    return;
  }
  const { due } = reviewItems(allPhrases(), course().srs, dayNumber());
  const body = { home: homeView, book: bookView, review: reviewView, settings: settingsView }[view]();
  const streak = liveStreak(state.streak, dayNumber());
  root.innerHTML = `
    <header class="topbar">
      <button class="lang-chip" data-act="pick" aria-label="Cambia lingua. Ora: ${LANGS[state.lang].name}">
        ${LANGS[state.lang].name}<span aria-hidden="true">▾</span></button>
      <p class="stat"><b>${streak}</b> ${streak === 1 ? 'giorno' : 'giorni'} di fila</p>
      <p class="stat"><b>${state.xp}</b> punti</p>
    </header>
    <main class="page">${body}</main>
    <nav class="tabs" aria-label="Sezioni">${TABS.map(([id, label, icon]) => `
      <button data-act="tab" data-id="${id}" ${view === id ? 'aria-current="page"' : ''}>
        ${icon}<span>${label}</span>
        ${id === 'review' && due.length ? `<span class="badge" aria-label="${due.length} da ripassare">${due.length}</span>` : ''}
      </button>`).join('')}</nav>`;
  if (view === 'book') renderBookList();
}

function go(next) {
  hush();
  view = next;
  render();
  window.scrollTo(0, 0);
}

// ---------- Scelta della lingua ----------

function pickView() {
  return `<main class="page pick">
    ${lino('wow', 132)}
    <h1>Linguini</h1>
    <p class="lede">Le frasi che servono in viaggio, pronte in pochi minuti.</p>
    <h2>Dove vai?</h2>
    <div class="pick-list">${Object.entries(LANGS).map(([id, l]) => `
      <button class="pick-card" data-act="set-lang" data-id="${id}">
        <span class="pick-hello" lang="${id}">${l.hello}</span>
        <span><b>${l.name}</b><small>${l.place}</small></span>
      </button>`).join('')}</div>
  </main>`;
}

// ---------- Percorso ----------

function voiceNotice() {
  if (isLoadingClips() || allPhrases().every((item) => canPlay(item, state.lang))) return '';
  const { name } = LANGS[state.lang];
  return `<details class="notice"><summary>${name}: alcune frasi sono senza audio</summary>
    <p>Si studiano con la pronuncia scritta, senza esercizi di ascolto.
    Controlla la connessione e riapri l’app, oppure aggiungi una voce al dispositivo:</p>
    <ul><li><b>Android:</b> Impostazioni → Sintesi vocale → Google → Installa dati vocali.</li>
    <li><b>iPhone:</b> Impostazioni → Accessibilità → Contenuto letto → Voci, se la lingua è disponibile.</li>
    <li><b>Windows:</b> prova ad aprire Linguini con Microsoft Edge.</li></ul></details>`;
}

const WIDTH = 328;
const HEIGHT = 372;

function homeView() {
  const { done } = course();
  const units = unitsFor(state.lang);
  const next = units.flatMap(lessonsFor).find((l) => !(l.id in done));
  return voiceNotice() + units.map((unit, index) => {
    const lessons = lessonsFor(unit);
    const xs = index % 2 ? [244, 84, 244] : [84, 244, 84];
    const points = lessons.map((_, i) => [xs[i], 70 + i * 116]);
    const nodes = lessons.map((lesson, i) => {
      const [x, y] = points[i];
      const isDone = lesson.id in done;
      const isNext = lesson === next || lesson.id === next?.id;
      const face = isDone ? ICONS.check : `<span aria-hidden="true">${lesson.mode === 'field' ? '🎒' : unit.icon}</span>`;
      return `<button class="stop ${isDone ? 'done' : ''} ${isNext ? 'next' : ''} ${x < WIDTH / 2 ? 'left' : 'right'}"
        style="left:${x}px;top:${y}px" data-act="lesson" data-id="${lesson.id}">
        <span class="plate">${face}</span>
        <span class="stop-label">${isNext ? '<em>Inizia da qui</em>' : ''}<b>${lesson.title}</b>
          <small>${isDone ? `Completata: ${done[lesson.id]}%` : esc(lesson.subtitle)}</small></span>
      </button>`;
    }).join('');
    return `<section class="unit" aria-labelledby="unit-${unit.id}">
      <div class="unit-head"><h2 id="unit-${unit.id}">${unit.title}</h2><p>${unit.goal}</p></div>
      <div class="path" style="width:${WIDTH}px;height:${HEIGHT}px">
        ${noodlePath(points, lessons.map((l) => l.id in done), WIDTH, HEIGHT)}${nodes}</div>
    </section>`;
  }).join('') + `<div class="path-end">${lino(next ? 'happy' : 'wow', 96)}
    <p>${next ? 'Non devi seguire l’ordine: parti da quello che ti serve.' : 'Hai finito tutto. Buon viaggio!'}</p></div>`;
}

// ---------- Frasario ----------

const plain = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
  .replace(/đ/g, 'd').replace(/[’']/g, ' ');

function bookView() {
  const chips = [['all', 'Tutte'], ...unitsFor(state.lang).map((u) => [u.id, `${u.icon} ${u.title}`])];
  return `<h1>Frasario</h1>
    <p class="lede">Tocca una frase per ingrandirla e mostrarla a chi hai davanti.</p>
    <input id="search" class="search" type="search" placeholder="Cerca: bagno, conto, aiuto…"
      aria-label="Cerca nel frasario" autocomplete="off" value="${esc(filter.query)}">
    <div class="chips">${chips.map(([id, label]) => `
      <button data-act="filter" data-id="${id}" aria-pressed="${filter.unit === id}">${label}</button>`).join('')}</div>
    <div id="book-list"></div>`;
}

function renderBookList() {
  const words = plain(filter.query).split(/\s+/).filter(Boolean);
  const found = allPhrases().filter((i) => {
    const haystack = plain(`${i.it} ${i.text} ${i.pron}`);
    return (filter.unit === 'all' || i.unitId === filter.unit) && words.every((w) => haystack.includes(w));
  });
  const { emergency } = LANGS[state.lang];
  const numbers = filter.unit === 'emergenze' && emergency.length ? `<div class="sos">
    ${emergency.map(([num, label]) => `<a href="tel:${num}"><b>${num}</b>${label}</a>`).join('')}</div>
    <p class="hint">Tocca un numero per chiamare. Non sempre chi risponde parla inglese: se puoi, fatti aiutare da qualcuno del posto.</p>` : '';
  const rows = found.map((item) => `<li>
    <button class="row-main" data-act="show" data-id="${item.id}" aria-label="Mostra in grande: ${esc(item.it)}">
      <span class="row-it">${esc(item.it)}</span>${phraseHtml(item, state.lang)}</button>
    ${canPlay(item, state.lang) ? `<button class="round" data-act="say" data-id="${item.id}" aria-label="Ascolta">${ICONS.sound}</button>` : ''}
  </li>`).join('');
  document.querySelector('#book-list').innerHTML = numbers + (found.length
    ? `<ul class="rows">${rows}</ul>`
    : `<div class="empty">${lino('oops', 96)}<p>Nessuna frase trovata. Prova con una sola parola o scegli “Tutte”.</p></div>`);
}

function showPhrase(item) {
  openDialog(`<div class="show">
      <p class="show-it">${esc(item.it)}</p>
      <p class="show-text" lang="${state.lang}">${esc(item.text)}</p>
      <p class="show-pron">${esc(item.pron)}</p>
      ${soundButtons(item, state.lang)}
      ${item.note ? `<p class="note">${esc(item.note)}</p>` : ''}
      <button class="btn" data-close>Chiudi</button>
    </div>`, {
    className: 'full',
    onClick: (act) => {
      if (act === 'play') say(item, state.lang);
      if (act === 'play-slow') say(item, state.lang, true);
    },
    onClose: hush,
  });
}

// ---------- Ripasso ----------

function reviewView() {
  const { seen, due, pick } = reviewItems(allPhrases(), course().srs, dayNumber());
  if (!seen.length) {
    return `<div class="empty">${lino('happy', 120)}<h1>Ancora niente da ripassare</h1>
      <p>Completa una lezione: le frasi torneranno qui al momento giusto.</p>
      <button class="btn" data-act="tab" data-id="home">Vai al percorso</button></div>`;
  }
  const weak = [...seen].sort((a, b) => course().srs[a.id].box - course().srs[b.id].box).slice(0, 6);
  const title = due.length
    ? `${due.length} ${due.length === 1 ? 'frase' : 'frasi'} da ripassare`
    : 'Per oggi hai finito';
  return `<div class="review-top">${lino(due.length ? 'happy' : 'wow', 110)}
      <h1>${title}</h1>
      <p class="lede">${due.length ? 'Un giro veloce per non dimenticarle.' : 'Se vuoi, puoi comunque allenarti sulle più difficili.'}</p>
      <button class="btn" data-act="review">${due.length ? 'Ripassa' : 'Allenati'} (${pick.length})</button></div>
    <h2>Le meno sicure</h2>
    <ul class="rows">${weak.map((item) => `<li>
      <button class="row-main" data-act="show" data-id="${item.id}"><span class="row-it">${esc(item.it)}</span>
      ${phraseHtml(item, state.lang)}</button></li>`).join('')}</ul>`;
}

// ---------- Opzioni ----------

function offlineAudio() {
  const rows = Object.entries(LANGS).map(([lang, { name }]) => {
    const phrases = unitsFor(lang).flatMap((u) => u.phrases);
    const ready = phrases.filter((item) => hasClip(item, lang)).length;
    return `<div><dt>${ready}/${phrases.length}</dt><dd>${name}</dd></div>`;
  }).join('');
  if (isLoadingClips()) return `<dl class="legend">${rows}</dl><p class="hint">Sto preparando l’audio: aspetta che finisca.</p>`;
  const hint = globalThis.caches
    ? 'Frasi con l’audio pronto. Prima di partire, chiudi e riapri l’app in modalità aereo: i numeri devono restare uguali.'
    : 'Con questo indirizzo l’audio non resta salvato offline: serve un indirizzo https.';
  return `<dl class="legend">${rows}</dl><p class="hint">${hint}</p>`;
}

function settingsView() {
  const lang = LANGS[state.lang];
  const toggle = (key, label, hint) => `<label class="toggle"><span><b>${label}</b><small>${hint}</small></span>
    <input type="checkbox" role="switch" data-setting="${key}" ${state.settings[key] ? 'checked' : ''}></label>`;
  const legend = (rows) => `<dl class="legend">${rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
  return `<h1>Opzioni</h1>
    ${voiceNotice()}
    <div class="panel">
      ${toggle('slow', 'Voce lenta', 'Le frasi vengono lette più piano')}
      ${toggle('speaking', 'Esercizi a voce', 'Disattivali se non puoi parlare')}
      ${toggle('sounds', 'Effetti sonori', 'Suoni per risposte giuste e sbagliate')}
    </div>
    <h2>Audio incluso</h2>
    ${offlineAudio()}
    <h2>Come leggere la pronuncia</h2>
    <p>${lang.intro}</p>
    <p class="hint">La pronuncia scritta è un’approssimazione per chi parla italiano. Se c’è la voce, imita quella.</p>
    ${legend(lang.legend)}
    ${lang.tones ? `<h2>I toni</h2>${legend(toneLegend(state.lang))}` : ''}
    <h2>Progressi</h2>
    <p class="hint">I progressi sono salvati solo su questo dispositivo.</p>
    <button class="btn danger" data-act="reset">Azzera i progressi: ${lang.name.toLowerCase()}</button>`;
}

// ---------- Azioni ----------

function play(options) {
  view = 'session';
  startSession(root, { ...options, pool: allPhrases() }, (repeat) => {
    if (repeat) play(options);
    else go('home');
  });
}

const byId = (id) => allPhrases().find((i) => i.id === id);

const actions = {
  tab: ({ id }) => go(id),
  pick: () => go('pick'),
  'set-lang': ({ id }) => {
    state.lang = id;
    save();
    filter = { unit: 'all', query: '' };
    go('home');
  },
  lesson: ({ id }) => {
    const { mode, title, items } = unitsFor(state.lang).flatMap(lessonsFor).find((l) => l.id === id);
    play({ lessonId: id, mode, title, items });
  },
  review: () => {
    const { pick } = reviewItems(allPhrases(), course().srs, dayNumber());
    play({ mode: 'review', title: 'Ripasso', items: pick });
  },
  filter: ({ id }) => {
    filter.unit = id;
    document.querySelectorAll('[data-act=filter]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.id === id));
    renderBookList();
  },
  show: ({ id }) => showPhrase(byId(id)),
  say: ({ id }) => say(byId(id), state.lang),
  reset: () => openDialog(`<h2>Azzerare i progressi?</h2>
    <p>Perderai le lezioni completate e il ripasso di questa lingua: ${LANGS[state.lang].name.toLowerCase()}. Punti e giorni di fila restano.</p>
    <div class="dialog-actions"><button class="btn ghost" data-close>Annulla</button>
    <button class="btn danger" data-act="confirm" data-close>Azzera</button></div>`, {
    onClick: (act) => {
      if (act !== 'confirm') return;
      resetCourse(state.lang);
      go('home');
    },
  }),
};

root.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (el && view !== 'session') actions[el.dataset.act]?.(el.dataset);
});
root.addEventListener('input', (e) => {
  if (e.target.id !== 'search') return;
  filter.query = e.target.value;
  renderBookList();
});
root.addEventListener('change', (e) => {
  const key = e.target.dataset.setting;
  if (!key) return;
  state.settings[key] = e.target.checked;
  save();
});

function refreshAudio() {
  if (view === 'home' || view === 'settings') render();
  else if (view === 'book') renderBookList();
}
const downloadAudio = () => loadClips(state.lang, refreshAudio);

// Link da altre app (es. Waytinery): ?lang=vi apre quel corso, &vista=frasario una scheda.
// I parametri si tolgono subito dall'indirizzo, così ricaricando la pagina non si torna lì.
const VISTE = { percorso: 'home', frasario: 'book', ripasso: 'review' };
const params = new URLSearchParams(location.search);
if (Object.hasOwn(LANGS, params.get('lang') ?? '')) {
  state.lang = params.get('lang');
  save();
  view = VISTE[params.get('vista')] ?? 'home';
}
if (params.has('lang') || params.has('vista')) history.replaceState(null, '', location.pathname + location.hash);

initVoices(refreshAudio);
window.addEventListener('online', downloadAudio);
render();
downloadAudio();

if ('serviceWorker' in navigator && window.isSecureContext) {
  navigator.serviceWorker.register('./sw.js').catch((err) => console.warn('Modalità offline non attiva:', err));
}
