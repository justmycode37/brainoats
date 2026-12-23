import test from 'node:test';
import assert from 'node:assert/strict';
import { setRandom } from '../public/js/rng.js';
import * as S from '../public/js/gen/sequences.js';

const seed = (a) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
setRandom(seed(7));

test('sequences: integers, bounded, and no simpler rule disagrees', () => {
  const seen = new Set();
  for (let lv = 1; lv <= S.MAX; lv++) for (let i = 0; i < 2000; i++) {
    const x = S.make(lv); seen.add(x.id);
    assert.ok(x.terms.length >= 5 && x.terms.length <= 7);
    assert.ok([...x.terms, x.answer].every((t) => Number.isInteger(t) && Math.abs(t) <= 4000));
    assert.ok(S.predictions(x.terms).every((p) => p === x.answer), JSON.stringify(x));
    assert.ok(x.rule.length < 70, x.rule);
  }
  assert.equal(seen.size, S.FAMILIES.length);
});

