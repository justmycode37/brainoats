import test from 'node:test';
import assert from 'node:assert/strict';
import { setRandom } from '../../public/js/rng.js';
import * as P from '../../public/js/gen/patterns.js';

const seed = (a) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
setRandom(seed(7));

export const sweep = (from, to) => test(`patterns ${from}–${to}: one answer, unique by rule, balanced options`, () => {
  const layouts = {}; let worst = 0;
  const modal = { hit: 0, n: 0 };
  for (let lv = from; lv <= to; lv++) for (let i = 0; i < 1200; i++) {
    const x = P.make(lv);
    layouts[x.layout] = (layouts[x.layout] || 0) + 1;
    assert.ok([4, 8].includes(x.options.length));
    assert.equal(new Set(x.options.map((o) => P.draw(x, o))).size, x.options.length, 'options look different');
    assert.deepEqual(x.options[x.correct], x.cells[8]);
    for (const n of x.active) assert.deepEqual(P.predict(x.grids[n], P.DOMAINS[n]), [x.cells[8][n]]);
    if (x.layout === 'lines' || x.layout === 'cells') assert.ok(x.options.every((o) => o[x.layout] > 0));
    for (const n of Object.keys(x.cells[8])) if (!P.DOMAINS[n].set) {
      const c = x.options.filter((o) => o[n] === x.cells[8][n]).length;
      assert.ok(c === x.options.length || c === x.options.length / 2);
    }
    // Guessing the option most like all the others must not beat chance by much.
    if (x.options.length === 8) {
      const like = (a) => x.options.reduce((s, b) => s + Object.keys(a).filter((k) => a[k] === b[k]).length, 0);
      const scores = x.options.map(like), top = Math.max(...scores), tops = scores.filter((s) => s === top).length;
      modal.n++; if (scores[x.correct] === top) modal.hit += 1 / tops;
    }
    worst = Math.max(worst, x.rules.join(' ').length);
  }
  assert.ok(Object.keys(layouts).length >= (from < 5 ? 2 : 5));
  assert.ok(Math.abs(modal.hit / modal.n - 0.125) < 0.02, `mode strategy ${modal.hit / modal.n}`);
  assert.ok(worst < 230, `longest explanation ${worst}`);
});

