// Weighted up/down staircase (Kaernbach 1991): with down/up = p/(1-p) it settles
// where the success rate is p. Steps start large and shrink after the first miss.
export const fresh = (level) => ({ level, calibrating: true, boost: 2, run: 0 });

export function step(s, ok, { up = 0.2, p = 0.85, max = 20, calibrate = 1 } = {}) {
  let { level, calibrating, boost, run } = s;
  run = ok ? run + 1 : 0;
  if (calibrating) {
    level += ok ? calibrate : -calibrate;
    if (!ok) calibrating = false;
  } else {
    const k = up * boost;
    level += ok ? k * (run >= 12 ? 2 : 1) : (-k * p) / (1 - p);
    boost = Math.max(1, boost * 0.8);
  }
  return { level: Math.min(max, Math.max(1, level)), calibrating, boost, run };
}
export const shown = (level) => Math.floor(level + 1e-9);
