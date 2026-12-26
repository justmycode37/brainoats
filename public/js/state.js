import { fresh } from './staircase.js';

const KEY = 'brainoats.v1';
export const EXERCISES = ['numbers', 'matrices', 'sequences', 'patterns', 'tiles', 'echo', 'glance'];
const MAX = { numbers: 30, matrices: 20, sequences: 20, patterns: 20, tiles: 22, echo: 15, glance: 22 };
const START = { numbers: 3, matrices: 2, sequences: 2, patterns: 2, tiles: 2, echo: 1, glance: 3 };

export const day = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const isDay = (s) => typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s);
const finite = (n, lo, hi, or) => (Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : or);

function clean(raw) {
  const s = { ex: {}, days: [], today: { day: '', done: [], results: {} }, voice: raw?.voice === true };
  for (const id of EXERCISES) {
    const e = raw?.ex?.[id] ?? {}, f = fresh(START[id]);
    s.ex[id] = {
      stair: {
        level: finite(e.stair?.level, 1, MAX[id], f.level), calibrating: e.stair?.calibrating !== false,
        boost: finite(e.stair?.boost, 1, 2, f.boost), run: finite(e.stair?.run, 0, 1e6, 0),
      },
      history: Array.isArray(e.history) ? e.history.filter((h) => Array.isArray(h) && isDay(h[0]) && Number.isFinite(h[1])).slice(-60) : [],
    };
  }
  if (Array.isArray(raw?.days)) s.days = raw.days.filter(isDay).slice(-400);
  if (isDay(raw?.today?.day)) {
    s.today.day = raw.today.day;
    s.today.done = (Array.isArray(raw.today.done) ? raw.today.done : []).filter((x) => EXERCISES.includes(x));
    for (const id of s.today.done) {
      const r = raw.today.results?.[id];
      if (typeof r?.metric === 'string') s.today.results[id] = { metric: r.metric.slice(0, 40), before: finite(r.before, 1, 99, 1), after: finite(r.after, 1, 99, 1) };
    }
  }
  return s;
}

export let state = clean(null);
let unsaved = false;
export function load() {
  if (unsaved) return state;
  try { state = clean(JSON.parse(localStorage.getItem(KEY))); } catch { /* keep what is in memory */ }
  return state;
}
export function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); unsaved = false; } catch { unsaved = true; /* private mode: progress lasts for this visit */ } }

// Memory alternates between two exercises so each one gets days off. Matrices is practice only, to keep the session short.
export function plan(d = new Date()) {
  const n = Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);
  return ['numbers', n % 2 ? 'echo' : 'tiles', 'sequences', 'glance', 'patterns'];
}
export function remaining() {
  const done = state.today.day === day() ? state.today.done : [];
  return plan().filter((id) => !done.includes(id));
}
export const doneOn = (d) => state.days.includes(d);

export function record(id, session, result) {
  const e = state.ex[id], d = day(), last = e.history.at(-1);
  if (last?.[0] === d) last[1] = e.stair.level; else e.history.push([d, e.stair.level]);
  if (session) {
    if (state.today.day !== session) state.today = { day: session, done: [], results: {} };
    if (!state.today.done.includes(id)) state.today.done.push(id);
    state.today.results[id] = { metric: result.metric, before: result.before, after: result.after };
  }
  save();
}
export function complete(d) { if (!state.days.includes(d)) state.days.push(d); save(); }
