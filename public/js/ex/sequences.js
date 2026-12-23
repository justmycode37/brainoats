import { make, num, MAX } from '../gen/sequences.js';
import { h, keypad, typed, onEnter } from '../ui.js';

const COUNT = 5;
export default {
  id: 'sequences', name: 'Sequences',
  hint: () => 'Find the number that comes next.',
  tuning: { up: 0.2, p: 0.85, max: MAX },
  async run(ctx) {
    const row = h('div', { class: 'terms' }), note = h('p', { class: 'note' });
    const go = h('button', { class: 'pill', type: 'button', disabled: true }, 'Enter');
    let onKey = () => {}, submit = () => {};
    go.addEventListener('click', () => submit());
    onEnter(ctx, () => submit());
    ctx.stage.append(row, note);
    ctx.pad.append(keypad(ctx, '−', (k) => onKey(k)), h('div', { class: 'action' }, go));
    ctx.segments(COUNT);
    let right = 0, last;
    for (let i = 0; i < COUNT; i++) {
      const lv = ctx.level(), q = make(lv, last); last = q;
      const slot = h('span', { class: 'slot' }, '?');
      const chars = q.terms.reduce((s, t) => s + num(t).length, 0) + Math.max(2, num(q.answer).length);
      row.style.setProperty('--chars', chars + (q.terms.length + 1) * 1.1);
      row.replaceChildren(...q.terms.map((t) => h('span', null, num(t))), slot);
      ctx.reveal(row); note.textContent = ''; go.textContent = 'Enter'; go.disabled = true;
      ctx.say(`${q.terms.map(num).join(', ')}. What comes next?`);
      const limit = Math.max(40, 60 - 4 * Math.max(0, lv - 20)) * 1000;
      const stop = ctx.fill(i, limit);
      let value = '';
      const ok = await ctx.until((done) => {
        onKey = (k) => { value = typed(value, k, 6); slot.textContent = value || '?'; slot.classList.toggle('live', !!value); go.disabled = !/\d/.test(value); };
        submit = () => { if (/\d/.test(value)) done(Number(value.replace('−', '-')) === q.answer); };
      }, limit);
      stop(); onKey = submit = () => {};
      ctx.trial(ok === true);
      if (ok === true) { right++; slot.classList.add('good'); go.disabled = true; ctx.say('Right'); await ctx.wait(650); continue; }
      slot.textContent = num(q.answer); slot.classList.add('live', 'reveal');
      note.textContent = q.rule; ctx.say(`The answer is ${num(q.answer)}. ${q.rule}`);
      go.textContent = 'Continue'; go.disabled = false;
      await ctx.until((done) => { submit = done; });
      submit = () => {};
    }
    return { metric: `${right} of ${COUNT}` };
  },
};
