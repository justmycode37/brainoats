import { int, unlocked } from '../rng.js';
import { num } from './sequences.js';

export const MAX = 20;
// size: rows of the first × numbers to pair up × columns of the second.
// A 1 at either end makes that side a row or a column vector.
// ask: the entries to work out, one or a row of them. Without it, all.
export const TYPES = [
  { id: 'dot2', from: 1, to: 4, size: [1, 2, 1], range: [1, 5] },
  { id: 'vec2', from: 2, to: 7, size: [2, 2, 1], range: [1, 5] },
  { id: 'row2', from: 3, to: 8, size: [1, 2, 2], range: [1, 5] },
  { id: 'one2', from: 3, to: 7, size: [2, 2, 2], range: [1, 6], ask: 'one' },
  { id: 'full2', from: 4, to: 11, size: [2, 2, 2], range: [0, 5] },
  { id: 'outer2', from: 5, to: 10, size: [2, 1, 2], range: [2, 9] },
  { id: 'dot3', from: 5, to: 11, size: [1, 3, 1], range: [1, 7] },
  { id: 'vec2neg', from: 6, to: 12, size: [2, 2, 1], range: [-5, 6] },
  { id: 'vec23', from: 6, to: 12, size: [2, 3, 1], range: [0, 6] },
  { id: 'vec3', from: 7, to: 14, size: [3, 3, 1], range: [0, 6] },
  { id: 'row3', from: 7, to: 14, size: [1, 3, 3], range: [0, 6] },
  { id: 'full2neg', from: 8, size: [2, 2, 2], range: [-5, 6] },
  { id: 'vec32', from: 8, to: 15, size: [3, 2, 1], range: [-7, 8] },
  { id: 'one3', from: 9, to: 15, size: [3, 3, 3], range: [1, 9], ask: 'one' },
  { id: 'outer3', from: 9, to: 16, size: [3, 1, 3], range: [-7, 9] },
  { id: 'rect', from: 10, to: 16, size: [2, 3, 2], range: [0, 6] },
  { id: 'dot4', from: 10, size: [1, 4, 1], range: [-6, 9] },
  { id: 'vec3neg', from: 11, size: [3, 3, 1], range: [-6, 7] },
  { id: 'row3neg', from: 12, size: [1, 3, 3], range: [-6, 7] },
  { id: 'big2', from: 12, size: [2, 2, 2], range: [3, 12] },
  { id: 'line3', from: 13, size: [3, 3, 3], range: [0, 9], ask: 'row' },
  { id: 'rectneg', from: 14, size: [2, 3, 2], range: [-5, 7] },
  { id: 'one3neg', from: 15, size: [3, 3, 3], range: [-12, 12], ask: 'one' },
  { id: 'big2neg', from: 16, size: [2, 2, 2], range: [-12, 12] },
  { id: 'vec3big', from: 16, size: [3, 3, 1], range: [-12, 12] },
  { id: 'line3neg', from: 17, size: [3, 3, 3], range: [-9, 9], ask: 'row' },
  { id: 'full3', from: 18, size: [3, 3, 3], range: [-3, 6] },
];

const fill = (rows, cols, [lo, hi]) => Array.from({ length: rows }, () => Array.from({ length: cols }, () => int(lo, hi)));
const times = (a, b) => a.map((row) => b[0].map((_, k) => row.reduce((s, x, i) => s + x * b[i][k], 0)));
const zeros = (m) => m.flat().filter((x) => !x).length;
// The numbers that go into one entry: a row of the first, a column of the second.
const parts = ({ a, b }, [r, k]) => a[r].map((x, i) => [x, b[i][k]]);

export function make(level, last = {}) {
  const t = unlocked(TYPES, Math.floor(level), last.id), [rows, inner, cols] = t.size;
  const r = int(0, rows - 1), k = int(0, cols - 1);
  const ask = Array.from({ length: rows * cols }, (_, i) => [Math.floor(i / cols), i % cols])
    .filter(([y, x]) => !t.ask || (y === r && (t.ask === 'row' || x === k)));
  let q;
  do {
    const a = fill(rows, inner, t.range), b = fill(inner, cols, t.range);
    q = { id: t.id, a, b, c: times(a, b), ask };
  } while (zeros(q.a) > 1 || zeros(q.b) > 1 || (t.range[0] < 0 && !ask.some((e) => parts(q, e).flat().some((x) => x < 0))) || String([q.a, q.b]) === String([last.a, last.b]));
  return { ...q, limit: (20 + 10 * ask.length * inner) * 1000 };
}

const wrap = (n) => (n < 0 ? `(${num(n)})` : num(n));
export const working = (q, e) => `${parts(q, e).map(([x, y], i) => `${i ? wrap(x) : num(x)} × ${wrap(y)}`).join(' + ')} = ${num(q.c[e[0]][e[1]])}`;
