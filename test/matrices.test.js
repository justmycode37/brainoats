import test from 'node:test';
import assert from 'node:assert/strict';
import { setRandom } from '../public/js/rng.js';
import { make, working, MAX, TYPES } from '../public/js/gen/matrices.js';

const seed = (a) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
setRandom(seed(7));
const calc = (s) => Function(`return ${s.replace(/−/g, '-').replace(/×/g, '*')}`)() + 0; // no −0

test('matrices: products, shapes and the working shown are right', () => {
  const seen = new Set();
  for (let lv = 1; lv <= MAX; lv++) {
    let last;
    for (let i = 0; i < 500; i++) {
      const q = make(lv, last), t = TYPES.find((x) => x.id === q.id), [rows, inner, cols] = t.size;
      seen.add(q.id);
      assert.deepEqual([q.a.length, q.a[0].length, q.b.length, q.b[0].length, q.c.length, q.c[0].length], [rows, inner, inner, cols, rows, cols]);
      assert.equal(q.ask.length, t.ask === 'one' ? 1 : t.ask === 'row' ? cols : rows * cols);
      assert.equal(new Set(q.ask.map(String)).size, q.ask.length);
      for (const [r, k] of q.ask) {
        let sum = 0;
        for (let j = 0; j < inner; j++) sum += q.a[r][j] * q.b[j][k];
        assert.equal(q.c[r][k], sum);
        assert.ok(Number.isInteger(sum) && Math.abs(sum) < 1000, 'fits three digits');
        const [left, right] = working(q, [r, k]).split(' = ');
        assert.equal(calc(left), sum); assert.equal(calc(right), sum);
      }
      assert.ok(q.limit >= 40000 && q.limit <= 300000);
      if (last) assert.notDeepEqual([q.a, q.b], [last.a, last.b]);
      last = q;
    }
  }
  assert.equal(seen.size, TYPES.length);
});

test('matrices: working is written the usual way', () => {
  assert.equal(working({ a: [[3, -4]], b: [[-2], [5]], c: [[-26]] }, [0, 0]), '3 × (−2) + (−4) × 5 = −26');
  assert.equal(working({ a: [[-3, 1]], b: [[2], [6]], c: [[0]] }, [0, 0]), '−3 × 2 + 1 × 6 = 0');
});

test('matrices: vectors come up at every level, on either side', () => {
  for (let lv = 1; lv <= MAX; lv++) {
    let vectors = 0, row = 0, column = 0;
    for (let i = 0; i < 1000; i++) { const q = make(lv), r = q.a.length === 1, c = q.b[0].length === 1; row += r; column += c; vectors += r || c || q.b.length === 1; }
    assert.ok(row > 30 && column > 100, `level ${lv}: ${row} row, ${column} column`);
    assert.ok(vectors > 250 && (lv < 3 || vectors < 900), `level ${lv}: ${vectors} with vectors`);
  }
});
