import test from 'node:test';
import assert from 'node:assert/strict';
import { setRandom } from '../public/js/rng.js';
import * as N from '../public/js/gen/numbers.js';

const seed = (a) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
setRandom(seed(7));

function solve(text) {
  const ex = (s) => {
    s = s.replace(/−/g, '-').replace(/×/g, '*').replace(/÷/g, '/').replace(/(\d+)²/g, '$1**2').replace(/([\d.]+)% of (\d+)/, '$1*$2/100').replace(/(\d+)\/(\d+) of (\d+)/, '$1*$3/$2');
    return Function(`return ${s}`)();
  };
  if (!text.includes('=')) return ex(text);
  const [l, r] = text.split(' = ');
  const m = l.match(/^\? (.) (\d+)$/);
  return m[1] === '×' ? r / m[2] : +r + +m[2];
}

test('numbers: every answer is right, finite and short', () => {
  for (let lv = 1; lv <= N.MAX; lv++) {
    let last;
    for (let i = 0; i < 2000; i++) {
      const x = N.make(lv, last);
      assert.ok(Math.abs(solve(x.text) - Number(x.answer)) < 1e-9, x.text + ' ' + x.answer);
      assert.match(x.answer, /^\d+(\.\d{1,2})?$/, x.text + ' ' + x.answer);
      assert.ok(Number(x.answer) > 0 && x.par > 2000, x.text);
      assert.equal(N.check(x.answer, x.answer), 'right');
      for (let k = 1; k < x.answer.length; k++) assert.notEqual(N.check(x.answer.slice(0, k), x.answer), 'wrong', x.answer);
      if (last) assert.notEqual(x.text, last.text);
      last = x;
    }
  }
});


test('numbers: entry checking', () => {
  assert.equal(N.check('.36', '0.36'), 'right');
  assert.equal(N.check('0', '0.36'), 'partial');
  assert.equal(N.check('0.35', '0.36'), 'wrong');
  assert.equal(N.check('19', '21'), 'wrong');
  assert.equal(N.check('', '21'), 'partial');
  assert.equal(N.check('95', '105'), 'wrong');
  assert.equal(N.check('21', '2.1'), 'wrong');
  assert.equal(N.check('10', '105'), 'partial');
  assert.equal(N.check('021', '21'), 'right');
});

