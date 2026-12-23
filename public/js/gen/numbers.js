import { int, pick, chance, unlocked } from '../rng.js';

export const MAX = 30;
const q = (text, answer) => ({ text, answer: String(answer) });
const mul = (a, b) => (chance(0.5) ? q(`${a} × ${b}`, a * b) : q(`${b} × ${a}`, a * b));
const minus = (a, b) => q(`${a} − ${b}`, a - b);
const tenth = (n) => String(n / 10);
const hundredth = (n) => String(n / 100);

// `par` is the time, in seconds, a fluent answer takes including typing it.
export const TYPES = [
  { id: 'add1', from: 1, to: 4, par: 3.5, gen: () => { const a = int(3, 9), b = int(3, 9); return q(`${a} + ${b}`, a + b); } },
  { id: 'sub1', from: 1, to: 5, par: 3.5, gen: () => { const b = int(3, 9), c = int(2, 9); return minus(b + c, b); } },
  { id: 'add21', from: 2, to: 6, par: 4, gen: () => { const a = int(12, 89), b = int(4, 9); return q(`${a} + ${b}`, a + b); } },
  { id: 'sub21', from: 2, to: 6, par: 4, gen: () => minus(int(21, 98), int(4, 9)) },
  { id: 'mul', from: 3, to: 9, par: 4, gen: () => mul(int(3, 9), int(3, 9)) },
  { id: 'div', from: 4, to: 10, par: 4, gen: () => { const a = int(3, 9), b = int(3, 12); return q(`${a * b} ÷ ${a}`, b); } },
  { id: 'add22', from: 5, to: 12, par: 5.5, gen: () => { const a = int(15, 89), b = int(15, 89); return q(`${a} + ${b}`, a + b); } },
  { id: 'sub22', from: 5, to: 12, par: 6, gen: () => { const a = int(41, 99); return minus(a, int(12, a - 9)); } },
  { id: 'mul12', from: 6, to: 11, par: 5, gen: () => mul(int(11, 15), int(3, 9)) },
  { id: 'mul21', from: 7, to: 16, par: 8, gen: () => mul(int(13, 49), int(3, 9)) },
  { id: 'div31', from: 8, to: 16, par: 8, gen: () => { const a = int(3, 9), b = int(13, 49); return q(`${a * b} ÷ ${a}`, b); } },
  { id: 'add33', from: 9, par: 8, gen: () => { const a = int(120, 890), b = int(35, 690); return q(`${a} + ${b}`, a + b); } },
  { id: 'sub33', from: 9, par: 8.5, gen: () => { const a = int(210, 990); return minus(a, int(35, a - 25)); } },
  { id: 'pct', from: 10, par: 6.5, gen: () => { const [p, m] = pick([[10, 10], [20, 5], [25, 4], [50, 2], [75, 4]]); const n = m * int(4, 30); return q(`${p}% of ${n}`, (p * n) / 100); } },
  { id: 'dec1', from: 11, par: 7.5, gen: () => { const a = int(12, 98), b = int(12, 98); return chance(0.5) ? q(`${tenth(a)} + ${tenth(b)}`, (a + b) / 10) : q(`${tenth(a + b)} − ${tenth(a)}`, b / 10); } },
  { id: 'decmul', from: 12, par: 7, gen: () => { const a = pick([2, 3, 4, 5, 6, 7, 8, 9, 11, 12]), b = int(3, 9); return q(`${tenth(a)} × ${tenth(b)}`, (a * b) / 100); } },
  { id: 'mul21b', from: 13, par: 10, gen: () => mul(int(51, 98), int(6, 9)) },
  { id: 'sq', from: 13, par: 9, gen: () => { const a = int(13, 25); return q(`${a}²`, a * a); } },
  { id: 'gap', from: 14, par: 10, gen: () => { const a = int(6, 9), b = int(23, 79), c = int(23, 79); return chance(0.5) ? q(`? × ${a} = ${a * b}`, b) : q(`? − ${b} = ${c}`, b + c); } },
  { id: 'pct5', from: 15, par: 11, gen: () => { const p = pick([5, 15, 35, 45, 60, 80]), n = 20 * int(3, 24); return q(`${p}% of ${n}`, (p * n) / 100); } },
  { id: 'teens', from: 16, par: 15, gen: () => mul(int(12, 19), int(12, 19)) },
  { id: 'dec2', from: 17, par: 11, gen: () => { const a = int(112, 989), b = int(112, 989); return chance(0.5) ? q(`${hundredth(a)} + ${hundredth(b)}`, (a + b) / 100) : q(`${hundredth(a + b)} − ${hundredth(a)}`, b / 100); } },
  { id: 'frac', from: 18, par: 12, gen: () => { const d = int(3, 9), n = int(2, d - 1), k = int(6, 24); return q(`${n}/${d} of ${d * k}`, n * k); } },
  { id: 'mul22', from: 19, par: 22, gen: () => mul(int(21, 49), int(12, 29)) },
  { id: 'decdiv', from: 19, par: 10, gen: () => { const a = int(3, 9), b = int(6, 24); return q(`${tenth(a * b)} ÷ ${tenth(a)}`, b); } },
  { id: 'mul22b', from: 20, par: 28, gen: () => mul(int(31, 98), int(23, 78)) },
];

export function make(level, last = {}) {
  const t = unlocked(TYPES, Math.min(20, Math.floor(level)), last.id);
  let item;
  do item = t.gen(); while (item.text === last.text);
  // Past level 20 the problems stay the same and the clock gets tighter.
  return { ...item, id: t.id, par: t.par * 1000 * 0.95 ** Math.max(0, level - 20) };
}

// Wrong as soon as the entry can no longer become the answer.
const norm = (s) => s.replace(/^0+(?=\d)/, '').replace(/^0(\.|$)/, '$1');
export function check(entry, answer) {
  const e = norm(entry), a = norm(answer);
  if (e === a) return 'right';
  return a.startsWith(e) ? 'partial' : 'wrong';
}
