let r = Math.random;
export const setRandom = (fn) => { r = fn; };
export const random = () => r();
export const int = (a, b) => a + Math.floor(r() * (b - a + 1));
export const pick = (xs) => xs[Math.floor(r() * xs.length)];
export const chance = (p) => r() < p;
export function shuffle(xs) {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
export const sample = (xs, n) => shuffle(xs).slice(0, n);
export function weighted(xs, w) {
  const ws = xs.map(w);
  let t = r() * ws.reduce((a, b) => a + b, 0);
  for (let i = 0; i < xs.length; i++) if ((t -= ws[i]) < 0) return xs[i];
  return xs[xs.length - 1];
}
// Entries unlock at `from` and retire after `to`; the newest are drawn most, older ones stay as review.
export function unlocked(types, level, lastId) {
  const open = types.filter((t) => t.from <= level && level <= (t.to ?? Infinity));
  const fresh = open.filter((t) => t.id !== lastId);
  return weighted(fresh.length ? fresh : open, (t) => 1 + 2 * Math.max(0, 1 - (level - t.from) / 4));
}
