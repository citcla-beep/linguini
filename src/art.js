// Illustrazioni SVG: la mascotte e lo spaghetto.

/** Lino, la ciotola di linguine. mood: 'happy' | 'wow' | 'oops' */
export function lino(mood = 'happy', size = 120) {
  const mouth = {
    happy: '<path d="M52 82q8 8 16 0" fill="none"/>',
    wow: '<ellipse cx="60" cy="85" rx="6" ry="7" fill="#12235f" stroke="none"/>',
    oops: '<path d="M53 87q7-7 14 0" fill="none"/>',
  }[mood];
  const eye = (x) => (mood === 'wow'
    ? `<path d="M${x - 5} 74q5-7 10 0" fill="none"/>`
    : `<circle cx="${x}" cy="72" r="3.6" fill="#12235f" stroke="none"/>`);
  return `<svg class="lino" width="${size}" height="${size}" viewBox="0 0 120 120" aria-hidden="true"
    stroke="#12235f" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round">
    <path d="M78 44 104 8M88 46l24-32" stroke="#d9343f" stroke-width="5"/>
    <g fill="none" stroke="#12235f" stroke-width="10">
      <path d="M22 54c0-24 22-28 28-12s22 12 24-2 24-8 24 14"/><path d="M36 54c0-16 16-18 22-6s20 8 24 6"/></g>
    <g fill="none" stroke="#ffc83d" stroke-width="5.5">
      <path d="M22 54c0-24 22-28 28-12s22 12 24-2 24-8 24 14"/><path d="M36 54c0-16 16-18 22-6s20 8 24 6"/></g>
    <path d="M10 54h100c0 28-18 48-38 50H48C28 102 10 82 10 54Z" fill="#fff"/>
    <path d="M13 61h94" stroke="#2848c7" stroke-width="3"/>
    <path d="M44 104h32v7H44z" fill="#2848c7"/>
    <circle cx="33" cy="80" r="5" fill="#ffb3b0" stroke="none"/><circle cx="87" cy="80" r="5" fill="#ffb3b0" stroke="none"/>
    ${eye(46)}${eye(74)}${mouth}
  </svg>`;
}

/** Barra di avanzamento a forma di spaghetto (ratio 0–1). */
export function noodleBar(ratio) {
  const wave = `M4 10${'q10-9 20 0t20 0'.repeat(7)}`;
  return `<svg class="noodle-bar" viewBox="0 0 288 20" preserveAspectRatio="none" role="progressbar"
    aria-label="Avanzamento" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(ratio * 100)}">
    <path class="strand-off" d="${wave}"/>
    <path class="strand-on" d="${wave}" pathLength="100" stroke-dasharray="${ratio * 100} 200"
      ${ratio ? '' : 'visibility="hidden"'}/></svg>`;
}

/** Spaghetto che unisce le tappe di un'unità. points: [x, y]; done: un booleano per tappa. */
export function noodlePath(points, done, width, height) {
  const all = [[width / 2, 0], ...points, [width / 2, height]];
  const segments = all.slice(1).map(([x, y], i) => {
    const [px, py] = all[i];
    const mid = (py + y) / 2;
    const on = i < done.length ? done[i] : done.every(Boolean);
    return { on, d: `M${px} ${py}C${px} ${mid} ${x} ${mid} ${x} ${y}` };
  });
  const draw = (on) => segments.filter((s) => s.on === on)
    .map((s) => `<path class="${on ? 'strand-on' : 'strand-off'}" d="${s.d}"/>`).join('');
  return `<svg class="noodle-path" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"
    aria-hidden="true">${draw(false)}${draw(true)}</svg>`;
}

const icon = (body) => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${body}</svg>`;
export const ICONS = {
  home: icon('<path d="M12 3c-7 3 7 6 0 9s7 6 0 9"/><circle cx="12" cy="3" r="1.5"/>'),
  book: icon('<path d="M4 5h16v11H11l-5 4v-4H4zM8 9h8M8 12h5"/>'),
  review: icon('<path d="M20 11a8 8 0 1 0-2 6M20 4v7h-7"/>'),
  settings: icon('<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>'),
  sound: icon('<path d="M4 9v6h4l5 4V5L8 9zM17 9q2 3 0 6M19.5 6.5q4 5.5 0 11"/>'),
  mic: icon('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11q0 7 7 7t7-7M12 18v3"/>'),
  show: icon('<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>'),
  close: icon('<path d="m6 6 12 12M18 6 6 18"/>'),
  check: icon('<path d="m5 13 4 4L19 7"/>'),
};
