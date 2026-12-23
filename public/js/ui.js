export function h(tag, props, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k === 'html') e.innerHTML = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...kids.flat(Infinity).filter((x) => x != null && x !== false));
  return e;
}

// Fires on touch-down for speed, and still works from a keyboard or screen reader.
export function press(el, fn) {
  // Touch fires pointerleave before click, so only the click itself may clear the flag.
  // Keyboard clicks have detail 0 and never follow a pointerdown.
  let handled = false;
  el.addEventListener('pointerdown', (e) => { if (e.button || el.disabled) return; handled = true; fn(e); });
  el.addEventListener('click', (e) => { if (handled && e.detail) { handled = false; return; } fn(e); });
  return el;
}

export function mark(el, cls, ms = 350) {
  el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls);
  setTimeout(() => el.classList.remove(cls), ms);
}

const BACK = '<svg viewBox="0 0 28 22" width="28" height="22" aria-hidden="true"><path d="M9.2 2.5h14.3a2.5 2.5 0 0 1 2.5 2.5v12a2.5 2.5 0 0 1-2.5 2.5H9.2a2.5 2.5 0 0 1-1.8-.8L1.5 11l5.9-7.7a2.5 2.5 0 0 1 1.8-.8ZM13 7.5l7 7m0-7-7 7" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';

export function keypad(ctx, extra, onKey) {
  const names = { '−': 'Minus', '.': 'Decimal point', back: 'Delete' };
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', extra, '0', 'back'].map((k) => press(
    h('button', { class: `key${/\d/.test(k) ? '' : ' plain'}`, type: 'button', 'aria-label': names[k], html: k === 'back' ? BACK : k }), () => onKey(k)));
  addEventListener('keydown', (e) => {
    if (chord(e)) return;
    const k = e.key === 'Backspace' ? 'back' : e.key === ',' ? '.' : e.key === '-' ? '−' : e.key;
    if (/^\d$/.test(k) || k === extra || k === 'back') { e.preventDefault(); onKey(k); }
  }, { signal: ctx.signal });
  return h('div', { class: 'keypad' }, keys);
}
export const typed = (entry, k, max = 7) => {
  if (k === 'back') return entry.slice(0, -1);
  if (k === '−') return entry.startsWith('−') ? entry.slice(1) : `−${entry}`;
  if (k === '.' && entry.includes('.')) return entry;
  return entry.length >= max ? entry : entry + k;
};
// Focused controls that must keep Enter and Space for themselves.
export const ownKeys = (e) => !!e.target.closest?.('.close, .text, .cell');
export const chord = (e) => e.metaKey || e.ctrlKey || e.altKey;
export const onEnter = (ctx, fn) => addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.repeat && !chord(e) && !ownKeys(e)) { e.preventDefault(); fn(); } }, { signal: ctx.signal });
