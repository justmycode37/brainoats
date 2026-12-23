import { int, pick, sample, shuffle } from '../rng.js';

/* Tiles: remember a flashed pattern. */
export const TILES_MAX = 22;
export function tiles(level) {
  const count = Math.floor(level) + 2;
  const side = Math.max(3, Math.ceil(Math.sqrt(count * 2.6)));
  return { count, side, lit: new Set(sample([...Array(side * side).keys()], count)) };
}

/* Echo: position n-back. Three speeds per n. */
export const ECHO_MAX = 15;
export const echoSpec = (level) => { const l = Math.floor(level) - 1; return { n: 2 + Math.floor(l / 3), gap: [2600, 2200, 1800][l % 3] }; };
export function echo(level, length = 20, targets = 6) {
  const { n, gap } = echoSpec(level);
  const total = length + n;
  const isTarget = new Set(sample([...Array(length).keys()].map((i) => i + n), targets));
  // Lures match one step too early or too late, so familiarity alone isn't enough.
  const lure = new Set(sample([...Array(total).keys()].filter((i) => i > n && !isTarget.has(i)), 3));
  const seq = [];
  for (let i = 0; i < total; i++) {
    if (isTarget.has(i)) { seq.push(seq[i - n]); continue; }
    const banned = seq[i - n];
    const near = [seq[i - n - 1], seq[i - n + 1]].filter((p) => p !== undefined && p !== banned);
    if (lure.has(i) && near.length) { seq.push(pick(near)); continue; }
    let p; do p = int(0, 8); while (p === banned);
    seq.push(p);
  }
  return { n, gap, seq, targets: seq.map((p, i) => i >= n && p === seq[i - n]) };
}
export function echoStep({ level, calibrating }, errors) {
  if (errors >= 5) return { level: Math.max(1, level - 1), calibrating: false };
  if (errors >= 3) return { level, calibrating: false };
  return { level: Math.min(ECHO_MAX, level + (calibrating && errors === 0 ? 2 : 1)), calibrating };
}

/* Glance: a centre shape and an edge target, shown ever more briefly. */
export const GLANCE_MAX = 22;
export const CLUTTER = 8;
export const glanceMs = (level) => Math.max(16, 500 * 0.85 ** (level - 1));
export const glance = (level) => ({ shape: int(0, 1), place: int(0, 7), ms: glanceMs(level), clutter: level >= CLUTTER });

export { shuffle };
