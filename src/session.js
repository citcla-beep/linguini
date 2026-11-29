// Una sessione di esercizi, dalla prima scheda al riepilogo.
import {
  buildSession, shuffle, speechScore, SPEECH_OK, nextSrs, nextStreak, dayNumber,
} from './engine.js';
import { state, save, course } from './store.js';
import { say, hush, canPlay, canRecognise, listen, fx } from './audio.js';
import { lino, noodleBar, ICONS } from './art.js';
import { esc, phraseHtml, bigPhraseHtml, soundButtons, openDialog } from './ui.js';

const PRAISE = ['Giusto!', 'Ottimo!', 'Così si fa!', 'Perfetto!'];
const MAX_TRIES = 2; // tentativi a voce prima di passare all'autovalutazione

/** Avvia una sessione dentro `root`. Alla fine chiama onExit(ripeti). */
export function startSession(root, { items, pool, mode, title, lessonId }, onExit) {
  const lang = state.lang;
  const queue = buildSession({ items, pool, mode, canListen: (item) => canPlay(item, lang) })
    .filter((s) => s.type !== 'speak' || state.settings.speaking);
  const total = queue.length;
  const graded = new Set(); // frasi messe alla prova
  const missed = new Set(); // frasi sbagliate almeno una volta
  let completed = 0;
  let finished = false;
  let local = {}; // stato dell'esercizio corrente
  let recorder = null;

  const step = () => queue[0];
  const $ = (sel) => root.querySelector(sel);

  // ---------- Struttura ----------

  function frame(body, footer) {
    root.innerHTML = `<div class="session">
      <header class="session-top">
        <button class="round plain" data-act="quit" aria-label="Esci dalla lezione">${ICONS.close}</button>
        ${noodleBar(completed / total)}
      </header>
      <main class="exercise" tabindex="-1">${body}</main>
      <footer class="session-foot" aria-live="polite">${footer}</footer></div>`;
    window.scrollTo(0, 0);
    $('.exercise').focus({ preventScroll: true });
  }

  const cta = (label, act = 'next', disabled = false) =>
    `<button class="btn" data-act="${act}" ${disabled ? 'disabled' : ''}>${label}</button>`;

  function show() {
    hush();
    recorder?.stop();
    recorder = null;
    if (!queue.length) {
      finish();
      return;
    }
    local = { answered: false };
    views[step().type](step());
  }

  function next() {
    queue.shift();
    show();
  }

  /** Chiude un esercizio. Se è sbagliato, torna in fondo alla coda. */
  function grade(correct) {
    local.answered = true;
    const { item } = step();
    graded.add(item.id);
    if (correct) {
      completed += 1;
      fx.ok();
    } else {
      missed.add(item.id);
      // Risposte rimescolate: va ricordata la frase, non la posizione.
      const again = { ...step() };
      if (again.options) again.options = shuffle(again.options);
      if (again.tiles) again.tiles = shuffle(again.tiles);
      queue.push(again);
      fx.no();
    }
    $('.noodle-bar').outerHTML = noodleBar(completed / total);
    const head = correct ? PRAISE[Math.floor(Math.random() * PRAISE.length)] : 'Non ancora. La rivedrai tra poco.';
    const foot = $('.session-foot');
    foot.className = `session-foot ${correct ? 'good' : 'bad'}`;
    foot.innerHTML = `<div class="feedback">${lino(correct ? 'wow' : 'oops', 60)}
      <div><b>${head}</b><p>${esc(item.it)}</p><div class="answer">${phraseHtml(item, lang)}</div></div></div>
      ${cta('Continua')}`;
    foot.querySelector('.btn').focus();
    setTimeout(() => { if (local.answered && step()?.item === item) say(item, lang); }, 350);
  }

  // ---------- Esercizi ----------

  function choiceView(kicker, prompt, { options, item }, label) {
    const buttons = options.map((o, i) => `<button class="option" data-act="choose" data-id="${o.id}">
      <kbd aria-hidden="true">${i + 1}</kbd><span>${label(o)}</span></button>`).join('');
    frame(`<h1 class="kicker">${kicker}</h1>${prompt}<div class="options">${buttons}</div>`, '');
    local.item = item;
  }

  const italian = (o) => esc(o.it);
  const foreign = (o) => phraseHtml(o, lang);

  const views = {
    card({ item }) {
      frame(`<h1 class="kicker">Nuova frase</h1>
        <div class="card"><p class="card-it">${esc(item.it)}</p>${bigPhraseHtml(item, lang)}
        ${soundButtons(item, lang)}${item.note ? `<p class="note">${esc(item.note)}</p>` : ''}</div>
        <p class="hint center">Ripetila ad alta voce, poi vai avanti.</p>`, cta('Continua', 'card-done'));
      say(item, lang);
    },
    meaning(s) {
      choiceView('Che cosa significa?', `<div class="prompt">${bigPhraseHtml(s.item, lang)}${soundButtons(s.item, lang)}</div>`, s, italian);
      say(s.item, lang);
    },
    listen(s) {
      choiceView('Ascolta. Che cosa dice?', `<div class="prompt">${soundButtons(s.item, lang)}</div>`, s, italian);
      say(s.item, lang);
    },
    translate(s) {
      choiceView('Come si dice?', `<p class="prompt ask">${esc(s.item.it)}</p>`, s, foreign);
    },
    situation(s) {
      choiceView('Che cosa dici?', `<div class="scene">${lino('happy', 76)}<p>${esc(s.item.sit)}</p></div>`, s, foreign);
    },
    build(s) {
      local.picked = [];
      frame(`<h1 class="kicker">Componi la frase</h1><p class="prompt ask">${esc(s.item.it)}</p>
        <div class="slots" aria-label="La tua frase"></div><div class="tiles"></div>`, cta('Controlla', 'check', true));
      drawTiles(s);
    },
    match(s) {
      local.left = shuffle(s.items);
      local.right = shuffle(s.items);
      local.matched = new Set();
      frame(`<h1 class="kicker">Abbina le coppie</h1><div class="match"></div>`, '');
      drawMatch();
    },
    speak({ item }) {
      local.tries = 0;
      local.manual = !canRecognise();
      frame(`<h1 class="kicker">Dillo ad alta voce</h1>
        <div class="card"><p class="card-it">${esc(item.it)}</p>${bigPhraseHtml(item, lang)}${soundButtons(item, lang)}</div>
        <div class="mic-area" aria-live="polite"></div>`,
      '<button class="btn ghost" data-act="skip-speak">Ora non posso parlare</button>');
      drawMic(local.manual ? 'Prova a dirla, poi valuta com’è andata.' : 'Tocca il microfono e parla.');
    },
  };

  function drawTiles(s) {
    const tile = (i, act) => `<button class="tile" data-act="${act}" data-id="${i}">${phraseHtml(s.tiles[i], lang)}</button>`;
    $('.slots').innerHTML = local.picked.map((i) => tile(i, 'unpick')).join('')
      || '<span class="hint">Tocca i blocchi nell’ordine giusto</span>';
    $('.tiles').innerHTML = s.tiles.map((_, i) => (local.picked.includes(i) ? '' : tile(i, 'pick-tile'))).join('');
    const check = $('[data-act=check]');
    if (check) check.disabled = !local.picked.length;
  }

  function drawMatch() {
    const cell = (side, label) => (o) => {
      const off = local.matched.has(o.id);
      const on = local.side === side && local.sel === o.id;
      return `<button class="option ${off ? 'matched' : ''}" data-act="match" data-side="${side}" data-id="${o.id}"
        aria-pressed="${on}" ${off ? 'disabled' : ''}><span>${label(o)}</span></button>`;
    };
    $('.match').innerHTML = `<div>${local.left.map(cell('it', italian)).join('')}</div>
      <div>${local.right.map(cell('tr', foreign)).join('')}</div>`;
  }

  function drawMic(message) {
    const area = $('.mic-area');
    if (local.manual) {
      area.innerHTML = `<p>${message}</p><div class="self">
        <button class="btn ghost" data-act="self-bad">Da rivedere</button>
        <button class="btn" data-act="self-good">È andata bene</button></div>`;
      return;
    }
    area.innerHTML = `<button class="mic ${recorder ? 'on' : ''}" data-act="record"
        aria-label="${recorder ? 'Interrompi' : 'Parla'}">${ICONS.mic}</button>
      <p>${message}</p>
      <p class="hint">Serve internet. L’audio viene elaborato dal servizio vocale del browser.</p>`;
  }

  async function record() {
    if (recorder) {
      recorder.stop();
      return;
    }
    const current = step();
    const mine = local; // se nel frattempo si cambia esercizio, il risultato va ignorato
    try {
      recorder = listen(lang);
      const session = recorder;
      drawMic('Ti ascolto…');
      const heard = await session.result;
      if (local !== mine || finished) return;
      recorder = null;
      if (!heard.length) {
        drawMic('Non ho sentito niente. Riprova.');
        return;
      }
      if (heard.some((h) => speechScore(h, current.item) >= SPEECH_OK)) {
        grade(true);
        return;
      }
      local.tries += 1;
      local.manual = local.tries >= MAX_TRIES;
      const said = `Ho capito: “${esc(heard[0])}”.`;
      drawMic(local.manual ? `${said} Il riconoscimento può sbagliare: com’è andata secondo te?` : `${said} Riprova.`);
    } catch (err) {
      if (local !== mine || finished) return;
      recorder = null;
      if (err.message === 'no-speech') drawMic('Non ho sentito niente. Riprova.');
      else if (err.message === 'aborted') drawMic('Tocca il microfono e parla.');
      else {
        local.manual = true;
        drawMic(err.message === 'not-allowed'
          ? 'Il microfono è bloccato. Ripeti la frase e valuta com’è andata.'
          : 'Il riconoscimento vocale non è disponibile. Ripeti la frase e valuta com’è andata.');
      }
    }
  }

  // ---------- Azioni ----------

  const actions = {
    next,
    quit: () => askQuit(),
    play: () => say(step().item, lang),
    'play-slow': () => say(step().item, lang, true),
    'card-done': () => { completed += 1; next(); },
    choose({ id }) {
      if (local.answered) return;
      const { item } = step();
      root.querySelectorAll('.option').forEach((b) => {
        b.disabled = true;
        if (b.dataset.id === item.id) b.classList.add('right');
        else if (b.dataset.id === id) b.classList.add('wrong');
      });
      grade(id === item.id);
    },
    'pick-tile': ({ id }) => {
      if (local.answered) return;
      local.picked.push(Number(id));
      drawTiles(step());
    },
    unpick: ({ id }) => {
      if (local.answered) return;
      local.picked = local.picked.filter((i) => i !== Number(id));
      drawTiles(step());
    },
    check() {
      const { tiles, answer } = step();
      grade(local.picked.map((i) => tiles[i].text).join('|') === answer.join('|'));
    },
    match({ side, id }) {
      if (side === 'tr') say(step().items.find((i) => i.id === id), lang);
      if (!local.sel || local.side === side) {
        Object.assign(local, { side, sel: id });
        drawMatch();
        return;
      }
      const first = local.sel;
      local.sel = null;
      if (first === id) {
        local.matched.add(id);
        graded.add(id);
        fx.ok();
        drawMatch();
        if (local.matched.size === local.left.length) {
          completed += 1;
          $('.noodle-bar').outerHTML = noodleBar(completed / total);
          $('.session-foot').innerHTML = cta('Continua');
          $('.session-foot .btn').focus();
        }
        return;
      }
      // L’errore va alla frase italiana, di cui non si è trovata la traduzione.
      missed.add(side === 'tr' ? first : id);
      fx.no();
      drawMatch();
      root.querySelectorAll('.match .option').forEach((b) => {
        const pair = b.dataset.side === side ? id : first;
        if (b.dataset.id === pair) b.classList.add('shake');
      });
    },
    record,
    'self-good': () => { if (!local.answered) grade(true); },
    'self-bad': () => {
      // Senza voltare pagina all'infinito: la frase va al ripasso, non in fondo alla coda.
      missed.add(step().item.id);
      graded.add(step().item.id);
      completed += 1;
      next();
    },
    'skip-speak': () => {
      for (let i = queue.length - 1; i >= 0; i--) {
        if (queue[i].type === 'speak') { queue.splice(i, 1); completed += 1; }
      }
      show();
    },
    again: () => exit(true),
    home: () => exit(false),
  };

  function askQuit() {
    if (finished) {
      exit(false);
      return;
    }
    if (document.querySelector('dialog')) return;
    openDialog(`<h2>Vuoi uscire?</h2><p>I progressi di questa lezione non verranno salvati.</p>
      <div class="dialog-actions"><button class="btn ghost" data-act="leave" data-close>Esci</button>
      <button class="btn" data-close>Continua la lezione</button></div>`, {
      onClick: (act) => { if (act === 'leave') exit(false); },
    });
  }

  // ---------- Fine ----------

  function finish() {
    finished = true;
    const today = dayNumber();
    const progress = course(lang);
    for (const id of graded) progress.srs[id] = nextSrs(progress.srs[id], !missed.has(id), today);
    const good = [...graded].filter((id) => !missed.has(id)).length;
    const score = graded.size ? Math.round((good / graded.size) * 100) : 100;
    const points = 10 + (score === 100 ? 5 : 0);
    if (lessonId) progress.done[lessonId] = Math.max(progress.done[lessonId] ?? 0, score);
    state.xp += points;
    state.streak = nextStreak(state.streak, today);
    save();
    fx.win();

    const toReview = items.filter((i) => missed.has(i.id));
    root.innerHTML = `<div class="session"><main class="summary" tabindex="-1">${lino('wow', 150)}
      <h1>${score === 100 ? 'Tutto giusto!' : 'Lezione finita!'}</h1><p class="lede">${esc(title)}</p>
      <dl class="results"><div><dt>Al primo colpo</dt><dd>${score}%</dd></div>
        <div><dt>Punti</dt><dd>+${points}</dd></div>
        <div><dt>Giorni di fila</dt><dd>${state.streak.count}</dd></div></dl>
      ${toReview.length ? `<h2>Da rivedere</h2><ul class="rows">${toReview.map((i) => `<li><div class="row-main">
        <span class="row-it">${esc(i.it)}</span>${phraseHtml(i, lang)}</div></li>`).join('')}</ul>` : ''}
      </main><footer class="session-foot two">
        <button class="btn ghost" data-act="again">Ripeti</button>
        <button class="btn" data-act="home">Continua</button></footer></div>`;
    window.scrollTo(0, 0);
    $('.summary').focus({ preventScroll: true });
  }

  function onClick(e) {
    const el = e.target.closest('[data-act]');
    if (el && !el.disabled) actions[el.dataset.act]?.(el.dataset);
  }

  function onKey(e) {
    if (document.querySelector('dialog') || e.repeat || !/^[1-4]$/.test(e.key)) return;
    if (step()?.options && !local.answered) root.querySelectorAll('.option')[e.key - 1]?.click();
  }

  // Il tasto Indietro del telefono chiede conferma invece di chiudere l'app.
  function onBack() {
    if (!finished) history.pushState({ session: true }, '');
    askQuit();
  }

  function exit(repeat) {
    finished = true;
    hush();
    recorder?.stop();
    root.removeEventListener('click', onClick);
    document.removeEventListener('keydown', onKey);
    window.removeEventListener('popstate', onBack);
    // Riparte dopo il clic corrente, così non lo riceve anche la schermata successiva.
    setTimeout(() => onExit(repeat), 0);
  }

  // Anche l'ascolto parte dopo il clic che ha aperto la lezione.
  setTimeout(() => {
    if (!history.state?.session) history.pushState({ session: true }, '');
    root.addEventListener('click', onClick);
    document.addEventListener('keydown', onKey);
    window.addEventListener('popstate', onBack);
  }, 0);
  show();
}
