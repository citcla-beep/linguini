// Salvataggio locale: i progressi restano su questo dispositivo.
const KEY = 'linguini.v1';

function load() {
  const base = {
    lang: null, xp: 0, streak: { count: 0, last: 0 }, courses: {},
    settings: { slow: false, sounds: true, speaking: true },
  };
  try {
    const saved = JSON.parse(localStorage.getItem(KEY)) ?? {};
    return { ...base, ...saved, settings: { ...base.settings, ...saved.settings } };
  } catch {
    return base; // dati illeggibili o localStorage bloccato: si riparte da zero
  }
}

export const state = load();

export function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch { /* spazio esaurito o localStorage bloccato */ }
}

export function course(lang = state.lang) {
  return (state.courses[lang] ??= { done: {}, srs: {} });
}

export function resetCourse(lang) {
  delete state.courses[lang];
  save();
}
