import { int, pick, chance, unlocked } from '../rng.js';

export const MAX = 20;
export const num = (n) => String(n).replace('-', '−');
const sg = (n) => (n < 0 ? `−${-n}` : `+${n}`);
const build = (first, n, next) => { const a = [...first]; while (a.length < n) a.push(next(a, a.length)); return a; };
const steps = (a, n = 4) => a.slice(1, n + 1).map((x, i) => sg(x - a[i])).join(', ');
const isPrime = (n) => { if (n < 2) return false; for (let i = 2; i * i <= n; i++) if (n % i === 0) return false; return true; };
const PRIMES = Array.from({ length: 80 }, (_, i) => i).filter(isPrime);

// Each generator returns every term including the answer, which comes last.
export const FAMILIES = [
  { id: 'add', from: 1, to: 5, gen: () => { const d = int(2, 9); return [build([int(1, 15)], 6, (a) => a.at(-1) + d), `Add ${d} each time.`]; } },
  { id: 'sub', from: 1, to: 7, gen: () => { const d = int(3, 13); return [build([int(70, 120)], 6, (a) => a.at(-1) - d), `Subtract ${d} each time.`]; } },
  { id: 'mul', from: 3, to: 8, gen: () => { const k = pick([2, 2, 3]); return [build([int(1, 6)], 6, (a) => a.at(-1) * k), `Multiply by ${k} each time.`]; } },
  { id: 'grow', from: 4, to: 10, gen: () => { const d = int(1, 6), g = int(1, 4); const a = build([int(1, 12)], 6, (x, i) => x.at(-1) + d + g * (i - 1)); return [a, `The step grows by ${g}: ${steps(a)}…`]; } },
  { id: 'zigzag', from: 5, to: 11, gen: () => { const u = int(5, 12), d = int(2, u - 2); return [build([int(4, 25)], 7, (a, i) => a.at(-1) + (i % 2 ? u : -d)), `Alternate +${u} and −${d}.`]; } },
  { id: 'div', from: 6, to: 11, gen: () => { const k = pick([2, 2, 3]), e = pick([1, 2, 3, 5, 7]); return [build([e * k ** 5], 6, (a) => a.at(-1) / k), `Divide by ${k} each time.`]; } },
  { id: 'square', from: 6, to: 13, gen: () => { const s = int(1, 6), c = pick([0, 0, 1, -1, 2, 3]); return [build([], 6, (a, i) => (s + i) ** 2 + c), c ? `Square numbers, ${sg(c)}.` : `Square numbers: ${s}², ${s + 1}², ${s + 2}²…`]; } },
  { id: 'weave', from: 7, to: 14, gen: () => { const p = int(1, 20), r = int(20, 50), d = int(2, 9), e = chance(0.5) ? -int(2, 5) : int(2, 9); return [build([p, r], int(7, 8), (a, i) => a[i - 2] + (i % 2 ? e : d)), `Two sequences taking turns: ${sg(d)} and ${sg(e)}.`]; } },
  { id: 'affine', from: 8, to: 15, gen: () => { const k = pick([2, 2, 3]), c = pick([-2, -1, 1, 2, 3, 4, 5]); return [build([int(2, 6)], 6, (a) => a.at(-1) * k + c), `Multiply by ${k}, then ${sg(c)}.`]; } },
  { id: 'fib', from: 9, to: 16, gen: () => [build([int(1, 9), int(2, 12)], 7, (a, i) => a[i - 1] + a[i - 2]), 'Each term is the sum of the two before it.'] },
  { id: 'altmul', from: 10, to: 18, gen: () => { const k = pick([2, 2, 3]), c = pick([-4, -3, -2, 2, 3, 4, 5, 6]); return [build([int(3, 8)], 7, (a, i) => (i % 2 ? a.at(-1) * k : a.at(-1) + c)), `Alternate ×${k} and ${sg(c)}.`]; } },
  { id: 'shrink', from: 11, to: 19, gen: () => { const g = int(2, 5), d = g * int(2, 4) + int(1, 3); const a = build([int(5, 40)], 6, (x, i) => x.at(-1) + d - g * (i - 1)); return [a, `The step shrinks by ${g}: ${steps(a)}…`]; } },
  { id: 'prime', from: 11, to: 19, gen: () => { const s = int(2, 14); return [PRIMES.slice(s, s + 6), 'Consecutive prime numbers.']; } },
  { id: 'dbl', from: 12, gen: () => { const c = int(1, 5); const a = build([int(1, 20)], 6, (x, i) => x.at(-1) + c * 2 ** (i - 1)); return [a, `The step doubles: ${steps(a)}…`]; } },
  { id: 'weavemul', from: 13, gen: () => {
    const d = pick([-4, -3, 3, 4, 5, 6, 7]), s = int(20, 45), g = int(1, 5);
    // Asking for the doubling half needs four of its terms: 1, 2, 4 alone could also go to 7.
    return chance(0.5)
      ? [build([s, g], 7, (a, i) => (i % 2 ? a[i - 2] * 2 : a[i - 2] + d)), `Two sequences taking turns: ${sg(d)} and ×2.`]
      : [build([g, s], 9, (a, i) => (i % 2 ? a[i - 2] + d : a[i - 2] * 2)), `Two sequences taking turns: ×2 and ${sg(d)}.`];
  } },
  { id: 'cube', from: 14, gen: () => { const s = int(1, 3), c = pick([0, 1, -1, 2, -2]); return [build([], 6, (a, i) => (s + i) ** 3 + c), c ? `Cube numbers, ${sg(c)}.` : 'Cube numbers.']; } },
  { id: 'fibc', from: 15, gen: () => { const c = pick([-2, -1, 1, 2, 3]); return [build([int(2, 7), int(4, 9)], 7, (a, i) => a[i - 1] + a[i - 2] + c), `Add the two terms before it, then ${sg(c)}.`]; } },
  { id: 'fact', from: 16, gen: () => { const c = pick([0, 1, 2, -1]); return [build([int(2, 4)], 6, (a, i) => a.at(-1) * i + c), c ? `Multiply by 1, 2, 3…, then ${sg(c)} each time.` : 'Multiply by 1, then 2, then 3…']; } },
  { id: 'stepsq', from: 17, gen: () => { const s = int(1, 3); const a = build([int(1, 15)], 6, (x, i) => x.at(-1) + (s + i - 1) ** 2); return [a, `The steps are squares: ${steps(a)}…`]; } },
  // Not from 11: 11, 13, 17, 19, 23 also reads as +2, +4, +2, +4.
  { id: 'steppr', from: 17, gen: () => { const s = int(0, 3); const a = build([int(1, 20)], 7, (x, i) => x.at(-1) + PRIMES[s + i - 1]); return [a, `The steps are primes: ${steps(a)}…`]; } },
  { id: 'trib', from: 18, gen: () => [build([int(1, 4), int(1, 6), int(2, 7)], 7, (a, i) => a[i - 1] + a[i - 2] + a[i - 3]), 'Each term is the sum of the three before it.'] },
  { id: 'lucas', from: 19, gen: () => [build([int(1, 4), int(3, 7)], 7, (a, i) => a[i - 1] + 2 * a[i - 2]), 'Add the previous term to twice the one before it.'] },
  { id: 'cycle', from: 20, gen: () => { const p = int(2, 6), c = int(1, 7); return [build([int(2, 6)], 8, (a, i) => [a.at(-1) - c, a.at(-1) + p, a.at(-1) * 2][i % 3]), `Repeat: +${p}, ×2, −${c}.`]; } },
];

// Every simple rule that fits all visible terms, as the next term it predicts.
export function predictions(t) {
  const n = t.length, out = [];
  const every = (from, f) => { for (let i = from; i < n; i++) if (!f(i)) return false; return true; };
  const d = t[1] - t[0];
  if (every(1, (i) => t[i] - t[i - 1] === d)) out.push(t[n - 1] + d);
  if (t[0] && every(1, (i) => t[i] * t[0] === t[i - 1] * t[1])) out.push((t[n - 1] * t[1]) / t[0]);
  const g = t[2] - 2 * t[1] + t[0];
  if (every(2, (i) => t[i] - 2 * t[i - 1] + t[i - 2] === g)) out.push(2 * t[n - 1] - t[n - 2] + g);
  if (n >= 5 && t[1] !== t[0]) {
    const k = (t[2] - t[1]) / (t[1] - t[0]), c = t[1] - k * t[0];
    if (every(1, (i) => Math.abs(t[i] - (t[i - 1] * k + c)) < 1e-9)) out.push(Math.round((t[n - 1] * k + c) * 1e6) / 1e6);
  }
  const s = t[2] - t[1] - t[0];
  if (every(2, (i) => t[i] - t[i - 1] - t[i - 2] === s)) out.push(t[n - 1] + t[n - 2] + s);
  const e = t[2] - t[0], f = t[3] - t[1];
  if (n >= 5 && every(2, (i) => t[i] - t[i - 2] === (i % 2 ? f : e))) out.push(t[n - 2] + (n % 2 ? f : e));
  return out;
}

export function make(level, last = {}) {
  const lv = Math.floor(level);
  for (;;) {
    const fam = unlocked(FAMILIES, lv, last.id);
    const [all, rule] = fam.gen();
    const terms = all.slice(0, -1), answer = all.at(-1);
    if (all.some((x) => !Number.isInteger(x) || Math.abs(x) > 4000)) continue;
    if (lv < 11 && all.some((x) => x < 0)) continue;
    if (new Set(terms).size < terms.length - 1) continue;
    if (predictions(terms).some((x) => x !== answer)) continue;
    return { id: fam.id, terms, answer, rule };
  }
}
