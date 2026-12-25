import test from 'node:test';
import assert from 'node:assert/strict';
import { setRandom } from '../public/js/rng.js';
import { make, MAX } from '../public/js/gen/numbers.js';
import { judge, rest, parse } from '../public/js/spoken.js';

const seed = (a) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
setRandom(seed(7));

const SMALL = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const TENS = ', ,twenty,thirty,forty,fifty,sixty,seventy,eighty,ninety'.split(',');
function say(n, and = '') {
  if (n < 20) return SMALL[n];
  if (n < 100) return TENS[Math.floor(n / 10)] + (n % 10 ? `-${SMALL[n % 10]}` : '');
  const [size, word] = n < 1000 ? [100, 'hundred'] : [1000, 'thousand'], left = n % size;
  return `${say(Math.floor(n / size), and)} ${word}${left ? `${left < 100 ? and : ''} ${say(left, and)}` : ''}`;
}
const speak = (answer, and) => { const [a, b] = answer.split('.'); return say(+a, and) + (b ? ` point ${[...b].map((d) => SMALL[d]).join(' ')}` : ''); };
const kind = (text, answer) => judge([text].flat(), answer).kind;

test('spoken: every answer is understood in words and digits', () => {
  for (let lv = 1; lv <= MAX; lv++) for (let i = 0; i < 150; i++) {
    const { answer, text } = make(lv);
    const [a, b] = answer.split('.');
    for (const s of [answer, speak(answer), speak(answer, ' and'), `um the answer is ${speak(answer)}`, [...answer].join(' ').replace('.', 'point'), Number(answer).toLocaleString('en-US'), `${text.replace('?', 'what')} is ${speak(answer)}`]) {
      assert.equal(kind(s, answer), 'right', `${s} for ${answer}`);
    }
    if (!b && a.length > 2) assert.equal(kind(`${a.slice(0, -2)}:${a.slice(-2)}`, answer), 'right', answer);
    // On the way there it is never wrong.
    const ws = speak(answer).replace(/-/g, ' ').split(' ');
    for (let k = 1; k < ws.length; k++) assert.notEqual(kind(ws.slice(0, k).join(' '), answer), 'wrong', `${ws.slice(0, k).join(' ')} for ${answer}`);
    const off = String(Number(answer) + 1);
    assert.notEqual(kind(speak(answer), off), 'right', `${answer} for ${off}`);
  }
});

test('spoken: sound-alikes, guesses and corrections', () => {
  for (const [s, a] of [['for', '4'], ['to', '2'], ['Too.', '2'], ['ate', '8'], ['won', '1'], ['tree', '3'], ['twenty for', '24'], ['forty to', '42'], ['one twenty five', '125'], ['1 25', '125'], ['one oh five', '105'],
    ['seventy-six forty-four', '7644'], ['a hundred and five', '105'], ['zero point three six', '0.36'], ['point 36', '0.36'], ['.36', '0.36'], ['3 point twenty five', '3.25'], ['4th', '4'], ['41 no 42', '42'], ['$42', '42']]) assert.equal(kind(s, a), 'right', s);
  assert.equal(kind(['50', '15'], '15'), 'right');
  assert.equal(kind(['115', '150'], '150'), 'right');
  assert.equal(kind(['50', '60'], '15'), 'wrong');
  assert.equal(kind(['43', '33'], '33'), 'wrong');
  assert.equal(kind(['fort knox', '49'], '49'), 'right');
  assert.equal(kind('twenty five', '20'), 'wrong');
  assert.equal(kind('twenty five', '5'), 'wrong');
});

test('spoken: an unfinished number is not wrong yet', () => {
  for (const [s, a] of [['one thousand two', '1234'], ['seventy', '7644'], ['seventy six forty', '7644'], ['twenty', '2500'], ['three point twenty', '3.25'], ['zero point thirty', '0.36'], ['one twenty', '125']]) assert.equal(kind(s, a), 'partial', s);
});

test('spoken: only a clear number is wrong', () => {
  for (const s of ['', 'um', 'what', 'I have to go for lunch', 'seven times eight', '7 * 8', '7x8', '7 × 8', 'eighty minus', '12-5', 'constructor', 'one of them']) assert.equal(kind(s, '56'), 'none', s);
  assert.equal(kind('57', '56'), 'wrong');
  assert.equal(kind('7 × 8 is 54', '56'), 'wrong');
  assert.equal(kind('fifty', '56'), 'partial');
  assert.equal(kind('one hundred', '125'), 'partial');
  assert.equal(kind('skip', '56'), 'skip');
  assert.equal(kind('pass the salt', '56'), 'none');
  assert.equal(judge([], '4').kind, 'none');
});

test('spoken: talk with number-like words is not an answer', () => {
  for (const [s, a] of [['wait for it', '4'], ['what is this for', '4'], ['I have to think', '2'], ['I need to go', '2'], ['I ate lunch', '8'], ['one of them', '1'], ['oh no', '10']]) assert.notEqual(kind(s, a), 'right', s);
  for (const s of ['for', 'for for', 'oh 4']) assert.equal(kind(s, '4'), 'right', s);
  assert.equal(kind('I think its for', '4'), 'right');
  assert.equal(kind('42 too', '42'), 'right');
  assert.equal(kind('55 56 57', '56'), 'wrong');
  assert.equal(kind('is it 16 or 17', '16'), 'none');
  assert.equal(kind('5 no 6', '56'), 'wrong');
  for (const s of ['oh', 'oh no', 'um oh', 'oh sorry', 'wait for it', 'that is too', 'i am free', '6 take away 3']) assert.equal(kind(s, '56'), 'none', s);
  assert.equal(judge(['one two'], '135').value, '12');
});

test('spoken: reading the problem aloud is not an answer', () => {
  for (const [s, p, a] of [['x times 6 = 162', '? × 6 = 162', '27'], ['times 6 equals 162', '? × 6 = 162', '27'], ['x - 36 = 47', '? − 36 = 47', '83'], ['20% of 60', '20% of 60', '12'], ['three quarters', '3/4 of 24', '18']]) {
    assert.equal(judge([s], a, p).kind, 'none', s);
    assert.equal(judge([`${s} ${a}`], a, p).kind, 'right', s);
    assert.equal(judge([String(Number(a) + 1)], a, p).kind, 'wrong', a);
  }
  assert.equal(judge(['the answer is 56'], '17', '9 + 8 , 56').kind, 'none');
});

test('spoken: what was already dealt with is left out', () => {
  const left3 = (text, before, age) => parse(rest(text, before, age)).found.map((f) => f.digits).join(' ');
  const left = (text, before) => parse(rest(text, before)).found.map((f) => f.digits).join(' ');
  for (const [text, before, want] of [['42', '', '42'], ['42', '42', ''], ['42', '4 2', ''], ['42', 'forty to', ''], ['42 15', '42', '15'], ['4215', '42', '15'], ['42 15', '4 2', '15'], ['25', '20', '5'], ['20 5', '20', '5'],
    ['125', '100', '25'], ['43', '42', ''], ['43 15', '42', '15'], ['4', '42', ''], ['', '42', ''], ['42 42', '42', '42'], ['3.5 7', '3.5', '7'], ['the answer is 7', 'the', '7']]) assert.equal(left(text, before), want, `${text} after ${before}`);
  for (const [text, before] of [['skip', 'skip'], ['42 skip', '42 skip'], ['skip 9', 'skip'], ['42 skip 9', '42 skip']]) assert.equal(parse(rest(text, before)).skip, false, text);
  assert.equal(rest('12', '56', 3000), '12');
  // Straight away it is only a correction of what was just heard.
  for (const [text, before, age, want] of [['55', '50', 500, ''], ['40', '4', 500, ''], ['40', '4', 1000, ''], ['49', 'fort knox', 500, ''], ['43 15', '4 2', 500, '15'], ['99 7', '100', 500, '7']]) assert.equal(left3(text, before, age), want, `${text} after ${before}`);
  assert.equal(parse(rest('skip skip', 'skip')).skip, true);
});
