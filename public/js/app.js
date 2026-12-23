import { h, onEnter } from './ui.js';
import { after, track } from './clock.js';
import { step, shown } from './staircase.js';
import { state, load, save, day, plan, remaining, doneOn, record, complete } from './state.js';
import numbers from './ex/numbers.js';
import sequences from './ex/sequences.js';
import patterns from './ex/patterns.js';
import tiles from './ex/tiles.js';
import echo from './ex/echo.js';
import glance from './ex/glance.js';

const EX = { numbers, sequences, patterns, tiles, echo, glance };
const root = document.getElementById('app'), live = document.getElementById('live');
const QUIT = Symbol('quit');
// A trailing space that comes and goes makes repeated words be read out again.
const say = (t) => { live.textContent = t && live.textContent === t ? `${t}\u00a0` : t; };
const motion = () => !matchMedia('(prefers-reduced-motion: reduce)').matches;
const level = (id) => shown(state.ex[id].stair.level);

let flow = null, homeDay = '';
let stale = () => false; // true once a session left on an intro or summary belongs to an earlier day
let outdated = false; // a new version is installed and waiting for a reload

function show(screen, focus) {
  root.replaceChildren(screen);
  scrollTo(0, 0);
  (focus ?? screen.querySelector('h1'))?.focus({ preventScroll: true });
}
const title = (text) => h('h1', { tabindex: '-1' }, text);

/* ---------- home ---------- */

function greeting() {
  const t = new Date().getHours();
  return t < 4 ? 'Good night.' : t < 12 ? 'Good morning.' : t < 18 ? 'Good afternoon.' : 'Good evening.';
}

function week() {
  const letter = new Intl.DateTimeFormat('en', { weekday: 'narrow' }), full = new Intl.DateTimeFormat('en', { weekday: 'long' });
  return h('ol', { class: 'week', 'aria-label': 'Last seven days' }, Array.from({ length: 7 }, (_, i) => {
    const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - 6 + i);
    const done = doneOn(day(d));
    return h('li', { class: `${done ? 'on' : ''}${i === 6 ? ' today' : ''}`, 'aria-label': `${full.format(d)}, ${done ? 'done' : 'not done'}` }, h('i'), h('span', { 'aria-hidden': 'true' }, letter.format(d)));
  }));
}

function spark(history) {
  const pts = history.slice(-14).map((x) => x[1]);
  if (pts.length < 2) return null;
  const lo = Math.min(...pts), span = Math.max(1, Math.max(...pts) - lo);
  const xy = pts.map((p, i) => `${(2 + (i / (pts.length - 1)) * 44).toFixed(1)},${(14 - ((p - lo) / span) * 12).toFixed(1)}`).join(' ');
  return h('span', { class: 'spark', html: `<svg viewBox="0 0 48 16" width="48" height="16" aria-hidden="true"><polyline points="${xy}" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>` });
}

// Worked out on tap, in case the day changed while this screen was open.
function begin() {
  const left = remaining();
  session(doneOn(day()) || !left.length ? plan() : left);
}

function home() {
  flow = null; stale = () => false; homeDay = day(); say('');
  if (outdated) return location.reload();
  const left = remaining(), done = doneOn(homeDay), part = !done && left.length < plan().length;
  const date = new Intl.DateTimeFormat('en', { weekday: 'long', month: 'long', day: 'numeric' }).format(new Date());
  const played = Object.keys(EX).some((id) => state.ex[id].history.length);
  show(h('main', { class: 'home screen' },
    h('header', null, h('p', { class: 'dim' }, date), title(done ? 'Done for today.' : greeting())),
    week(),
    h('div', { class: 'start' },
      h('button', { class: `pill${done ? ' quiet' : ''}`, type: 'button', onclick: begin }, done ? 'Go again' : part ? 'Continue' : 'Begin'),
      h('p', { class: 'dim small' }, part ? `${left.length} to go` : 'About six minutes')),
    h('section', { 'aria-label': 'Practice' },
      h('div', { class: 'head dim small' }, h('h2', null, 'Practice'), played && h('span', null, 'Level')),
      h('ul', { class: 'list' }, Object.values(EX).map((ex) => {
        const e = state.ex[ex.id];
        return h('li', null, h('button', { type: 'button', onclick: () => solo(ex.id), 'aria-label': e.history.length ? `${ex.name}, level ${level(ex.id)}` : ex.name },
          h('span', null, ex.name), spark(e.history), h('span', { class: 'lv dim' }, e.history.length ? level(ex.id) : ''),
          h('span', { class: 'chev', html: '<svg viewBox="0 0 8 14" width="8" height="14" aria-hidden="true"><path d="m1.5 1.5 5 5.5-5 5.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>' })));
      }))),
    h('footer', { class: 'dim small' }, 'Progress stays on this device.')));
}

/* ---------- running an exercise ---------- */

function guard(signal, setup) {
  return new Promise((resolve, reject) => {
    if (signal.aborted) return reject(QUIT);
    let undo;
    const quit = () => { undo?.(); reject(QUIT); };
    signal.addEventListener('abort', quit, { once: true });
    undo = setup((v) => { signal.removeEventListener('abort', quit); resolve(v); });
  });
}

const CLOSE = '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="m2 2 12 12M14 2 2 14" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
const closeButton = () => h('button', { class: 'close', type: 'button', 'aria-label': 'Close', html: CLOSE, onclick: leave });

function intro(ex, signal, place) {
  return guard(signal, (go) => {
    const ac = new AbortController();
    signal.addEventListener('abort', () => ac.abort(), { once: true });
    const start = () => { ac.abort(); go(); };
    onEnter({ signal: ac.signal }, start);
    show(h('main', { class: 'intro screen' }, h('div', { class: 'top' }, closeButton()),
      h('div', { class: 'middle' }, place && h('p', { class: 'dim' }, place), title(ex.name), h('p', { class: 'lead' }, ex.hint(state.ex[ex.id].stair.level))),
      h('div', { class: 'bottom' }, h('button', { class: 'pill', type: 'button', onclick: start }, 'Start'))));
  });
}

// Keeps the screen on while an exercise runs. The browser drops the lock whenever the page hides.
function stayAwake(signal) {
  let lock = null;
  const free = (l) => { l?.release().catch(() => {}); };
  const ask = async () => {
    if (document.hidden) return;
    try { const l = await navigator.wakeLock.request('screen'); if (signal.aborted) free(l); else lock = l; } catch { /* unsupported or refused */ }
  };
  document.addEventListener('visibilitychange', ask, { signal });
  signal.addEventListener('abort', () => free(lock), { once: true });
  ask();
}

async function play(id, signal, sessionDay) {
  const ex = EX[id], ac = new AbortController(), stop = () => ac.abort();
  signal.addEventListener('abort', stop, { once: true });
  const bar = h('div', { class: 'segments', 'aria-hidden': 'true' });
  const stage = h('div', { class: 'stage' }), pad = h('div', { class: 'pad' });
  const before = level(id);
  const ctx = {
    stage, pad, say, signal: ac.signal,
    level: () => state.ex[id].stair.level,
    trial: (ok) => { state.ex[id].stair = step(state.ex[id].stair, ok, ex.tuning); save(); },
    wait: (ms) => guard(ac.signal, (r) => after(ms, r)),
    until: (setup, limit) => guard(ac.signal, (r) => {
      let over = false, cancel = null;
      const done = (v) => { if (over) return; over = true; cancel?.(); r(v); };
      if (limit != null) cancel = after(limit, () => done('time'));
      setup(done);
      return () => { over = true; cancel?.(); };
    }),
    // Shows a stimulus for a whole number of screen refreshes.
    frames: (ms, on, off) => guard(ac.signal, (r) => {
      let id2, t0;
      const tick = (t) => {
        if (t0 === undefined) { t0 = t; on(); } else if (t - t0 >= ms - 5) { off(); return r(); }
        id2 = requestAnimationFrame(tick);
      };
      id2 = requestAnimationFrame(tick);
      return () => cancelAnimationFrame(id2);
    }),
    segments: (n) => bar.replaceChildren(...Array.from({ length: n }, () => h('span', null, h('i')))),
    fill: (i, ms) => {
      const el = bar.children[i].firstChild;
      const a = el.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: ms, fill: 'forwards' });
      const untrack = track(a);
      const end = () => { untrack(); a.cancel(); el.classList.add('full'); };
      ac.signal.addEventListener('abort', untrack, { once: true });
      return end;
    },
    done: (i) => bar.children[i].firstChild.classList.add('full'),
    reveal: (...els) => { if (motion()) els.forEach((e) => e.animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.2,.7,.2,1)' })); },
  };
  say(''); stayAwake(ac.signal);
  show(h('main', { class: `play screen ${id}`, 'aria-label': ex.name }, h('div', { class: 'top' }, closeButton(), bar), stage, pad), root);
  try {
    const result = await ex.run(ctx);
    const r = { name: ex.name, before, after: level(id), ...result };
    record(id, sessionDay, r);
    return r;
  } finally { signal.removeEventListener('abort', stop); ac.abort(); }
}

const levelText = (r) => `Level ${r.after}${r.after > r.before ? ' ↑' : ''}`;

function run(body) {
  if (flow) return;
  flow = new AbortController();
  history.pushState({ flow: true }, '');
  body(flow.signal).catch((e) => { if (e !== QUIT) { console.error(e); leave(); } });
}

function solo(id) {
  run(async (signal) => {
    await intro(EX[id], signal);
    for (;;) {
      const r = await play(id, signal);
      await guard(signal, (again) => show(h('main', { class: 'intro screen' }, h('div', { class: 'top' }, closeButton()),
        h('div', { class: 'middle' }, h('p', { class: 'dim' }, r.name), title(r.metric), h('p', { class: 'lead' }, r.detail && h('span', null, r.detail), h('span', null, levelText(r)))),
        h('div', { class: 'bottom' }, h('button', { class: 'pill', type: 'button', onclick: () => again() }, 'Again'), h('button', { class: 'text', type: 'button', onclick: leave }, 'Done')))));
    }
  });
}

function session(ids) {
  const today = day(), all = plan();
  run(async (signal) => {
    // Just past midnight still counts for yesterday; the next morning is a new session.
    let active = Date.now();
    const overnight = () => day() !== today && Date.now() - active > 36e5;
    for (const [i, id] of ids.entries()) {
      if (overnight()) return leave();
      stale = overnight;
      await intro(EX[id], signal, `${all.length - ids.length + i + 1} of ${all.length}`);
      stale = () => false; active = Date.now();
      await play(id, signal, today);
    }
    complete(today); active = Date.now(); stale = overnight;
    const results = all.filter((id) => state.today.results[id]).map((id) => ({ name: EX[id].name, ...state.today.results[id] }));
    show(h('main', { class: 'intro screen' }, h('div', { class: 'top' }),
      h('div', { class: 'middle' }, title('Well done.'), h('p', { class: 'lead' }, 'See you tomorrow.'),
        h('ul', { class: 'results' }, results.map((r) => h('li', null, h('span', null, r.name), h('span', { class: 'dim' }, r.metric), h('span', { class: 'lv' }, levelText(r)))))),
      h('div', { class: 'bottom' }, h('button', { class: 'pill', type: 'button', onclick: leave }, 'Done'))));
  });
}

let leaving = false;
function leave() { if (leaving || !flow) return; leaving = true; history.back(); }
addEventListener('popstate', () => { leaving = false; const f = flow; flow = null; f?.abort(); home(); });
addEventListener('keydown', (e) => { if (e.key === 'Escape') leave(); });

/* ---------- start-up ---------- */

load(); home();
if (history.state?.flow) history.back(); // reloaded mid-exercise: drop the extra entry
// An installed app can stay open for days: refresh when it comes back.
let worker = null, checked = Date.now();
const refresh = () => {
  if (document.hidden) return;
  if (worker && Date.now() - checked > 36e5) { checked = Date.now(); worker.update().catch(() => {}); }
  if (!flow) { load(); home(); } else if (stale()) leave();
};
document.addEventListener('visibilitychange', refresh);
addEventListener('focus', () => { if (homeDay !== day()) refresh(); });
setInterval(() => { if (homeDay !== day()) refresh(); }, 30000);
addEventListener('pageshow', (e) => { if (e.persisted) refresh(); });
document.addEventListener('touchstart', () => {}, { passive: true }); // lets :active work on iOS
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  const sw = navigator.serviceWorker, updating = !!sw.controller;
  sw.register('/sw.js').then((r) => { worker = r; }).catch(() => {});
  if (updating) sw.addEventListener('controllerchange', () => { outdated = true; if (!flow) home(); });
}
