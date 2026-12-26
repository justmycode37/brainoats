import { make, working, MAX } from '../gen/matrices.js';
import { num } from '../gen/sequences.js';
import { h, keypad, typed, press, chord, onEnter } from '../ui.js';

// Below this level the row and column that belong together are marked from the start.
const COUNT = 5, GUIDED = 5;
const chars = (m) => Math.max(...m.flat().map((x) => num(x).length));
// The size comes first: read aloud, a row and a column would sound the same.
const spoken = (m) => `${m.length} by ${m[0].length}. ${m.map((row, i) => `Row ${i + 1}: ${row.map(num).join(', ')}`).join('. ')}`;
const filled = (v) => /\d/.test(v);

function box(rows, width, props) {
  const el = h('div', { class: 'mx', ...props }, rows), cols = rows[0].length;
  // Makes room for that many characters in each entry and returns the whole width in em.
  const fit = (n) => { el.style.setProperty('--chars', n); return cols * (n * 0.64 + 0.5) + 0.5; };
  el.style.setProperty('--cols', cols);
  return { el, rows, fit, wide: fit(width) };
}
const given = (m, name) => box(m.map((row) => row.map((x) => h('span', null, num(x)))), chars(m), { role: 'img', 'aria-label': `${name}, ${spoken(m)}` });

export default {
  id: 'matrices', name: 'Matrices',
  hint: () => 'Multiply the matrices. Each entry is a row of the first times a column of the second.',
  tuning: { up: 0.2, p: 0.85, max: MAX },
  async run(ctx) {
    const product = h('div', { class: 'product' }), note = h('p', { class: 'note' });
    const go = h('button', { class: 'pill', type: 'button', disabled: true }, 'Enter');
    let onKey = () => {}, submit = () => {}, choose = () => {}, at = 0;
    go.addEventListener('click', () => submit());
    onEnter(ctx, () => submit());
    ctx.stage.append(product);
    ctx.pad.append(h('div', { class: 'swap' }, keypad(ctx, '−', (k) => onKey(k)), note), h('div', { class: 'action' }, go));
    ctx.segments(COUNT);
    let right = 0, last, cells = [];
    // Tab goes through the entries, except while the working is shown.
    addEventListener('keydown', (e) => {
      if (e.key !== 'Tab' || chord(e) || ctx.pad.classList.contains('explain')) return;
      e.preventDefault();
      if (cells.length > 1) choose((at + (e.shiftKey ? cells.length - 1 : 1)) % cells.length);
    }, { signal: ctx.signal });
    for (let i = 0; i < COUNT; i++) {
      const q = make(ctx.level(), last); last = q;
      const a = given(q.a, 'First matrix'), b = given(q.b, 'Second matrix');
      cells = q.ask.map((e, n) => press(h('button', { type: 'button', tabindex: '-1' }), () => choose(n)));
      const least = Math.max(2, chars(q.c)), c = box(q.c.map((row, r) => row.map((_, k) => cells[q.ask.findIndex((e) => e[0] === r && e[1] === k)] ?? h('span', { class: 'other', 'aria-hidden': 'true' }))), least, { role: 'group', 'aria-label': 'Product' });
      // Everything on one line, or the answer below when that would get too small.
      const sign = 1.3, top = a.wide + b.wide + sign, high = Math.max(q.a.length, q.b.length), below = top + c.wide + sign > 16;
      product.classList.toggle('below', below);
      const fit = (texts = []) => { const w = c.fit(Math.max(least, ...texts.map((v) => v.length))); product.style.setProperty('--wide', below ? Math.max(top, w + 2 * sign) : top + w + sign); };
      fit();
      product.style.setProperty('--tall', (below ? high + q.c.length : high) * 1.45 + (below ? 1.3 : 0.3));
      product.replaceChildren(h('div', null, a.el, h('i', null, '×'), b.el), h('div', null, h('i', null, '='), c.el));
      const light = (e) => {
        a.rows.forEach((row, y) => row.forEach((x) => x.classList.toggle('on', y === e?.[0])));
        b.rows.forEach((row) => row.forEach((x, y) => x.classList.toggle('on', y === e?.[1])));
      };
      const name = ([r, k]) => `Row ${r + 1}, column ${k + 1}`, answer = ([r, k]) => q.c[r][k];
      const put = (n, text, cls, extra = '') => { cells[n].textContent = text; cells[n].className = cls; cells[n].setAttribute('aria-label', `${name(q.ask[n])}: ${text || 'empty'}${extra}`); };
      ctx.pad.classList.remove('explain'); ctx.reveal(product);
      const stop = ctx.fill(i, q.limit), guided = ctx.level() < GUIDED, values = q.ask.map(() => '');
      let picked = false; // came back to a filled entry: typing replaces it
      const show = () => {
        values.forEach((v, n) => { put(n, v, n !== at ? 'open' : picked ? 'live picked' : 'live'); cells[n].setAttribute('aria-current', n === at); });
        fit(values);
        go.textContent = values.every((v, n) => n === at || filled(v)) ? 'Enter' : 'Next'; go.disabled = !filled(values[at]);
      };
      const result = await ctx.until((done) => {
        choose = (n, before = '') => { at = n; picked = filled(values[n]); show(); light(guided ? q.ask[n] : null); ctx.say(`${before}${name(q.ask[n])}${values[n] && `: ${values[n]}`}`); };
        onKey = (k) => {
          const old = picked ? '' : values[at];
          values[at] = typed(old, k, old.startsWith('−') ? 4 : 3); picked = false; show();
        };
        // On to the next empty entry. Once there is none, the whole product is checked.
        submit = () => {
          const next = values.map((_, n) => (at + n) % values.length).find((n) => !filled(values[n]));
          if (next === undefined) done('entered'); else choose(next);
        };
        choose(0, `First matrix, ${spoken(q.a)}. Second matrix, ${spoken(q.b)}. Now the product. `);
      }, q.limit);
      stop(); onKey = submit = choose = () => {}; fit();
      cells.forEach((x) => { x.removeAttribute('aria-current'); x.setAttribute('aria-disabled', 'true'); });
      const ok = values.map((v, n) => filled(v) && Number(v.replace('−', '-')) === answer(q.ask[n])), miss = ok.indexOf(false);
      ctx.trial(miss < 0);
      if (miss < 0) {
        right++; light(); values.forEach((v, n) => put(n, v, 'good')); go.disabled = true; ctx.say('Right');
        await ctx.wait(750); continue;
      }
      values.forEach((v, n) => put(n, num(answer(q.ask[n])), ok[n] ? '' : n === miss ? 'fixed on' : 'fixed', ok[n] ? ', right' : filled(v) ? `, you entered ${v}` : ', you left it empty'));
      const e = q.ask[miss], late = result === 'time' ? 'Time’s up. ' : '', sum = working(q, e);
      light(e);
      note.replaceChildren(h('span', null, `${late}Row ${e[0] + 1} × column ${e[1] + 1}`), h('span', null, sum)); ctx.pad.classList.add('explain');
      ctx.say(`${late || 'Not quite. '}${name(e)}: ${sum}`);
      go.textContent = 'Continue'; go.disabled = false;
      await ctx.until((done) => { submit = done; });
      submit = () => {};
    }
    return { metric: `${right} of ${COUNT}` };
  },
};
