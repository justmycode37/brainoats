import { make, working, MAX } from '../gen/matrices.js';
import { num } from '../gen/sequences.js';
import { h, keypad, typed, onEnter } from '../ui.js';
import { now } from '../clock.js';

// Below this level the row and column that belong together are marked from the start.
const COUNT = 5, GUIDED = 5;
const chars = (m) => Math.max(...m.flat().map((x) => num(x).length));
const spoken = (m) => m.map((row) => row.map(num).join(', ')).join('; ');

function box(m, width, label) {
  const cells = m.map((row) => row.map((x) => h('span', null, x === null ? '' : num(x))));
  const el = h('div', { class: 'mx', role: label && 'img', 'aria-label': label }, cells);
  el.style.setProperty('--cols', m[0].length); el.style.setProperty('--chars', width);
  return { el, cells, wide: m[0].length * (width * 0.64 + 0.5) + 0.5 };
}

export default {
  id: 'matrices', name: 'Matrices',
  hint: () => 'Multiply the matrices. Each entry is a row of the first times a column of the second.',
  tuning: { up: 0.2, p: 0.85, max: MAX },
  async run(ctx) {
    const product = h('div', { class: 'product' }), note = h('p', { class: 'note' });
    const go = h('button', { class: 'pill', type: 'button', disabled: true }, 'Enter');
    let onKey = () => {}, submit = () => {};
    go.addEventListener('click', () => submit());
    onEnter(ctx, () => submit());
    ctx.stage.append(product);
    ctx.pad.append(h('div', { class: 'swap' }, keypad(ctx, '−', (k) => onKey(k)), note), h('div', { class: 'action' }, go));
    ctx.segments(COUNT);
    let right = 0, last;
    for (let i = 0; i < COUNT; i++) {
      const q = make(ctx.level(), last); last = q;
      const a = box(q.a, chars(q.a), `First matrix: ${spoken(q.a)}`), b = box(q.b, chars(q.b), `Second matrix: ${spoken(q.b)}`);
      const c = box(q.c.map((row) => row.map(() => null)), Math.max(2, chars(q.c)));
      const at = ([r, k]) => c.cells[r][k];
      c.cells.flat().forEach((x) => { x.className = 'other'; });
      q.ask.forEach((e) => { at(e).className = 'open'; });
      // Everything on one line, or the answer below when that would get too small.
      const sign = 1.3, top = a.wide + b.wide + sign, high = Math.max(q.a.length, q.b.length), below = top + c.wide + sign > 16;
      product.classList.toggle('below', below);
      product.style.setProperty('--wide', below ? Math.max(top, c.wide + 2 * sign) : top + c.wide + sign);
      product.style.setProperty('--tall', (below ? high + q.c.length : high) * 1.45 + (below ? 1.3 : 0.3));
      product.replaceChildren(h('div', null, a.el, h('i', null, '×'), b.el), h('div', null, h('i', null, '='), c.el));
      const light = ([r, k], on = true) => {
        a.cells.forEach((row, y) => row.forEach((x) => x.classList.toggle('on', on && y === r)));
        b.cells.forEach((row) => row.forEach((x, y) => x.classList.toggle('on', on && y === k)));
      };
      ctx.pad.classList.remove('explain'); ctx.reveal(product); go.textContent = 'Enter';
      const stop = ctx.fill(i, q.limit), end = now() + q.limit, guided = ctx.level() < GUIDED;
      let missed = null, late = '';
      for (const [n, e] of q.ask.entries()) {
        const cell = at(e), answer = q.c[e[0]][e[1]];
        let value = '';
        cell.className = 'live'; go.disabled = true; light(e, guided);
        ctx.say(`${n ? 'Right.' : `First matrix: ${spoken(q.a)}. Second matrix: ${spoken(q.b)}.`} What is row ${e[0] + 1}, column ${e[1] + 1}?`);
        const result = await ctx.until((done) => {
          onKey = (k) => { value = typed(value, k, value.startsWith('−') ? 4 : 3); cell.textContent = value; go.disabled = !/\d/.test(value); };
          submit = () => { if (/\d/.test(value)) done('entered'); };
        }, end - now());
        onKey = submit = () => {};
        if (/\d/.test(value) && Number(value.replace('−', '-')) === answer) { cell.textContent = num(answer); cell.className = 'done'; continue; }
        missed = e; late = result === 'time' ? 'Time’s up. ' : ''; break;
      }
      stop(); ctx.trial(!missed);
      if (!missed) {
        right++; light([], false); q.ask.forEach((e) => at(e).classList.add('good')); go.disabled = true; ctx.say('Right');
        await ctx.wait(750); continue;
      }
      q.ask.forEach((e) => { const x = at(e); if (x.className !== 'done') { x.textContent = num(q.c[e[0]][e[1]]); x.className = e === missed ? 'reveal' : 'rest'; } });
      light(missed);
      const where = `${late}Row ${missed[0] + 1} × column ${missed[1] + 1}`, sum = working(q, missed);
      note.replaceChildren(h('span', null, where), h('span', null, sum)); ctx.pad.classList.add('explain');
      ctx.say(`${late || 'Not that one. '}Row ${missed[0] + 1}, column ${missed[1] + 1}: ${sum}`);
      go.textContent = 'Continue'; go.disabled = false;
      await ctx.until((done) => { submit = done; });
      submit = () => {};
    }
    return { metric: `${right} of ${COUNT}` };
  },
};
