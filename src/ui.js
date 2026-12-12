// Pezzi di interfaccia condivisi.
import { LANGS } from './content.js';
import { toneOf } from './engine.js';
import { canPlay } from './audio.js';
import { ICONS } from './art.js';

const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ENTITIES[c]);

/** Frase + pronuncia. In cambogiano la pronuncia viene prima della scrittura khmer. */
export function phraseHtml({ text, pron }, lang) {
  const script = (cls) => `<span class="${cls}" lang="${lang}">${esc(text)}</span>`;
  const sound = (cls) => `<span class="${cls}">${esc(pron)}</span>`;
  return LANGS[lang].lead === 'pron' ? sound('lead') + script('sub') : script('lead') + sound('sub');
}

/** Frase grande per le schede, con le frecce dei toni dove servono. */
export function bigPhraseHtml(item, lang) {
  const { tones } = LANGS[lang];
  if (!tones) return `<div class="big">${phraseHtml(item, lang)}</div>`;
  // Vietnamita: frecce sulla frase scritta. Cinese: sul pinyin, con i caratteri sotto.
  const onText = tones.from === 'text';
  const attr = onText ? ` lang="${lang}"` : '';
  const syllables = (onText ? item.text : item.pron).split(' ').map((syl) => {
    const arrow = /^(ATM|Wi-Fi)/.test(syl) ? '' : toneOf(syl, lang);
    return `<span class="syl"><span${attr}>${esc(syl)}</span><i aria-hidden="true">${arrow}</i></span>`;
  }).join(' ');
  const sub = onText ? `<span class="sub">${esc(item.pron)}</span>` : `<span class="sub" lang="${lang}">${esc(item.text)}</span>`;
  return `<div class="big"><span class="lead">${syllables}</span>${sub}</div>`;
}

export function soundButtons(item, lang) {
  if (!canPlay(item, lang)) return '';
  return `<div class="sound-buttons">
    <button class="round large" data-act="play" aria-label="Ascolta">${ICONS.sound}</button>
    <button class="pill" data-act="play-slow">Più piano</button></div>`;
}

/** Apre una finestra modale. I pulsanti con data-close la chiudono. */
export function openDialog(html, { className = '', onClick, onClose } = {}) {
  const dialog = document.createElement('dialog');
  dialog.className = className;
  dialog.innerHTML = html;
  dialog.addEventListener('click', (e) => {
    const el = e.target.closest('button');
    if (!el) return;
    if ('close' in el.dataset) dialog.close();
    if (el.dataset.act) onClick?.(el.dataset.act);
  });
  dialog.addEventListener('close', () => {
    dialog.remove();
    onClose?.();
  });
  document.body.append(dialog);
  dialog.showModal();
}
