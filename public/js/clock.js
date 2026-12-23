// One clock for every exercise. It stops while the page is hidden.
let away = 0, hiddenAt = document.hidden ? performance.now() : null;
const timers = new Set(), anims = new Set();
export const now = () => (hiddenAt ?? performance.now()) - away;

const arm = (t) => { if (hiddenAt === null) t.id = setTimeout(() => { timers.delete(t); t.fn(); }, Math.max(0, t.at - now())); };
export function after(ms, fn) {
  const t = { at: now() + ms, fn, id: 0 };
  timers.add(t); arm(t);
  return () => { clearTimeout(t.id); timers.delete(t); };
}
export function track(anim) { anims.add(anim); if (hiddenAt !== null) anim.pause(); return () => anims.delete(anim); }

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    if (hiddenAt !== null) return;
    hiddenAt = performance.now();
    timers.forEach((t) => clearTimeout(t.id));
    anims.forEach((a) => a.pause());
  } else if (hiddenAt !== null) {
    away += performance.now() - hiddenAt; hiddenAt = null;
    timers.forEach(arm);
    anims.forEach((a) => a.play());
  }
});
