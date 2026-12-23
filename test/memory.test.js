import test from 'node:test';
import assert from 'node:assert/strict';
import { setRandom } from '../public/js/rng.js';
import * as M from '../public/js/gen/memory.js';
import { fresh, step } from '../public/js/staircase.js';

const seed = (a) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
setRandom(seed(7));

test('memory generators', () => {
  for (let lv = 1; lv <= M.TILES_MAX; lv++) { const t = M.tiles(lv); assert.equal(t.lit.size, t.count); assert.ok(t.side <= 8 && t.count < t.side ** 2 / 2); }
  for (let lv = 1; lv <= M.ECHO_MAX; lv++) for (let i = 0; i < 300; i++) {
    const e = M.echo(lv);
    assert.equal(e.targets.filter(Boolean).length, 6);
    e.targets.forEach((t, k) => assert.equal(t, k >= e.n && e.seq[k] === e.seq[k - e.n]));
  }
  assert.ok(M.glanceMs(M.GLANCE_MAX) < 18 && M.glanceMs(1) === 500);
});


test('staircase settles near its target rate', () => {
  for (const p of [0.75, 0.85]) {
    // Simulated player whose success falls smoothly around level 12.
    let s = fresh(3), ok = 0, n = 0; const r = seed(3);
    for (let i = 0; i < 6000; i++) {
      const win = r() < 1 / (1 + Math.exp((s.level - 12) * 0.9));
      if (i > 500) { n++; ok += win; }
      s = step(s, win, { up: 0.2, p, max: 20 });
    }
    assert.ok(Math.abs(ok / n - p) < 0.05, `${p}: ${ok / n}`);
  }
  let s = fresh(2); for (let i = 0; i < 50; i++) s = step(s, false); assert.equal(s.level, 1);
  s = fresh(2); for (let i = 0; i < 300; i++) s = step(s, true); assert.equal(s.level, 20);
});
