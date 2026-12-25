// Turns what a speech recogniser wrote down ("for", "forty-two", "3 point 5", "1 25") into numbers.
const UNITS = {
  zero: 0, oh: 0, o: 0, one: 1, won: 1, two: 2, to: 2, too: 2, three: 3, tree: 3, free: 3, four: 4, for: 4, fore: 4,
  five: 5, six: 6, sicks: 6, sics: 6, seven: 7, eight: 8, ate: 8, nine: 9, nein: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13,
  fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19,
  twenty: 20, thirty: 30, forty: 40, fourty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90,
};
// Everyday words that only sound like numbers. In a sentence ("wait for it") they mean themselves.
const LOOSE = new Set(['oh', 'o', 'won', 'to', 'too', 'tree', 'free', 'for', 'fore', 'sicks', 'sics', 'ate', 'nein']);
const SCALES = { hundred: 100, thousand: 1000 };
const POINT = new Set(['point', 'dot', 'decimal']);
const OPERATORS = new Set(['+', '-', '−', '*', '×', 'x', '/', '÷', '%', 'plus', 'minus', 'times', 'by', 'divided', 'over', 'of', 'percent', 'squared']);
const SKIP = new Set(['skip', 'pass']);
// Words people wrap around an answer. Anything else is conversation, which never counts as a wrong answer.
const FILLER = new Set(['um', 'uh', 'uhm', 'er', 'erm', 'hmm', 'and', 'a', 'the', 'answer', 'is', 'equals', '=', 'it', 'its', 'that', 'thats', 'makes', 'maybe', 'i', 'think', 'no', 'wait', 'sorry', 'ok', 'okay', 'so']);

const words = (text) => text.toLowerCase()
  .replace(/['’]/g, '')
  .replace(/(\d)[,:](?=\d)/g, '$1') // 1,215 and "one twenty five" written as a time, 1:25
  .replace(/([a-z])-(?=[a-z])/g, '$1 ')
  .replace(/(\d)(?:st|nd|rd|th)\b/g, '$1')
  .replace(/(\d)(?=[a-z])|([a-z])(?=\d)/g, '$& ')
  .replace(/[+*×÷/%=−]|-/g, ' $& ')
  .replace(/\.(?!\d)|[^\w\s.+*×÷/%=−-]/g, ' ')
  .split(/\s+/).filter(Boolean);

const whole = (w) => (w === undefined ? null : /^\d+$/.test(w) ? w : Object.hasOwn(UNITS, w) ? String(UNITS[w]) : null);
const zeros = (s) => (Number(s) ? /0*$/.exec(s)[0].length : 0);

// Reads one number starting at word i: "one hundred and five", "100 5", "forty two", "3.5", "zero point three six".
function number(ws, i) {
  let digits = null;
  if (/^\d*\.\d+$/.test(ws[i])) return { digits: ws[i].replace(/^\./, '0.'), end: i + 1 };
  const first = ws[i] === 'a' && Object.hasOwn(SCALES, ws[i + 1] ?? '') ? '1' : whole(ws[i]);
  if (first !== null) {
    digits = first; i++;
    for (;;) {
      const scale = Object.hasOwn(SCALES, ws[i] ?? '') ? SCALES[ws[i]] : 0;
      if (scale) {
        // In "two thousand three hundred" only the three is multiplied.
        const n = Number(digits), low = scale === 100 && n >= 1000 ? n % 1000 : n;
        digits = String(n - low + low * scale); i++; continue;
      }
      const j = ws[i] === 'and' && zeros(digits) >= 2 ? i + 1 : i, next = whole(ws[j]);
      if (next === null || !Number(next) || next.length > zeros(digits)) break;
      digits = String(Number(digits) + Number(next)); i = j + 1;
    }
  }
  if (POINT.has(ws[i]) && whole(ws[i + 1]) !== null) {
    let tail = '';
    for (i++; whole(ws[i]) !== null; i++) {
      // "point twenty five" is 25, not 205.
      tail = zeros(tail) === 1 && tail.length === 2 && /^[1-9]$/.test(whole(ws[i])) ? tail[0] + whole(ws[i]) : tail + whole(ws[i]);
    }
    return { digits: `${digits ?? '0'}.${tail}`, end: i };
  }
  return digits === null ? null : { digits, end: i };
}

export function parse(text) {
  const ws = words(text), found = [];
  let skip = false, chatter = false, after = false;
  for (let i = 0; i < ws.length;) {
    const n = number(ws, i);
    if (n) {
      // Numbers next to an operator are the problem being read out, not an answer.
      found.push({ ...n, operand: after || OPERATORS.has(ws[n.end]), loose: ws.slice(i, n.end).some((w) => LOOSE.has(w)), last: n.end === ws.length || whole(ws[n.end]) !== null });
      after = false; i = n.end; continue;
    }
    after = OPERATORS.has(ws[i]);
    if (SKIP.has(ws[i])) skip = true;
    else if (!after && !FILLER.has(ws[i]) && !POINT.has(ws[i])) chatter = true;
    i++;
  }
  return { ws, found: found.filter((f) => !f.loose || (f.last && !chatter)), skip, chatter };
}

// The words after those both have in common.
const beyond = (ws, old) => { let k = 0; while (k < old.length && ws[k] === old[k]) k++; return ws.slice(k); };

// What was said since `before`. Recognisers rewrite and glue words as they go ("4 2" → "42", "42 15" → "4215").
// Once `stale`, a different number in the same place is new speech rather than a rewrite.
export function rest(text, before, stale = false) {
  if (!before) return text;
  const { ws, found } = parse(text), old = parse(before);
  if (!old.found.length) return beyond(ws, old.ws).join(' ');
  const tail = old.ws.slice(old.found.at(-1).end);
  const was = old.found.map((f) => f.digits).join('');
  let seen = '';
  for (const f of found) {
    const all = seen + f.digits, from = (left) => [left, ...ws.slice(f.end)].join(' ');
    if (all === was) return beyond(ws.slice(f.end), tail).join(' ');
    if (all.startsWith(was)) return from(f.digits.slice(was.length - seen.length));
    if (!was.startsWith(all)) {
      // "20", then "5" for the next problem, comes back as "25".
      const part = was.slice(seen.length), more = Number(f.digits) - Number(part);
      if (was.startsWith(seen) && !/\./.test(all + was) && more > 0 && String(more).length <= zeros(part)) return from(String(more));
      break;
    }
    seen = all;
  }
  if (stale && found.length <= old.found.length) return text;
  const last = found[old.found.length - 1];
  return last ? beyond(ws.slice(last.end), tail).join(' ') : '';
}

const same = (a, b) => Number(a) === Number(b);
// The numbers that could be an answer. "Forty-two too" is still forty-two.
function numbers({ found }) {
  const said = found.filter((f) => !f.operand);
  while (said.length > 1 && said.at(-1).loose && !said.at(-2).loose && said.at(-2).digits.length > 1) said.pop();
  return said;
}
// The last number counts, also when it came digit by digit or in pairs: "one oh five", "seventy-six forty-four".
const runs = (said) => said.map((_, i) => said.slice(i).map((f) => f.digits).join(''));
// "Fifteen" and "fifty" are easy to mix up.
const alike = (a, b) => [[a, b], [b, a]].some(([teen, ty]) => /1[3-9]$/.test(teen) && ty === `${teen.slice(0, -2)}${teen.at(-1)}0`);

// `texts` are the recogniser's guesses, best first. The others only help when the best one isn't clear:
// they often hold a number ten off, which would turn a real mistake into a right answer.
// Numbers in `known`, such as the problem itself, are never a wrong answer.
export function judge(texts, answer, known = '') {
  const parsed = texts.map(parse), best = parsed[0];
  if (!best) return { kind: 'none' };
  const said = numbers(best), value = said.at(-1)?.digits;
  const unsure = !said.length || best.chatter || alike(value, answer);
  if ((unsure ? parsed : [best]).some((p) => runs(numbers(p)).some((r) => same(r, answer)))) return { kind: 'right', value: answer };
  if (best.skip && !best.chatter) return { kind: 'skip' };
  if (!said.length || best.chatter) return { kind: 'none' };
  if (parse(known).found.some((f) => same(f.digits, value))) return { kind: 'none' };
  return { kind: runs(said).some((r) => unfinished(r, answer)) ? 'partial' : 'wrong', value };
}

// "Twenty" on the way to 25, "one hundred" on the way to 125, "three" on the way to 3.5.
function unfinished(said, answer) {
  const [int] = answer.split('.');
  return answer.startsWith(said) || (said.length === int.length && zeros(said) > 0 && int.startsWith(said.slice(0, -zeros(said))));
}

// Could more words still turn this answer into another number? "Twenty" can; "twenty-five" hardly.
export const open = (answer) => answer.length === 1 || answer.includes('.') || zeros(answer) > 0;
