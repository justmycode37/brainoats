import { make, num, MAX } from '../gen/sequences.js';
import { h, keypad, typed, onEnter } from '../ui.js';

const COUNT = 5, LIMIT = 60000;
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
      const q = make(ctx.level(), last); last = q;
      const slot = h('span', { class: 'slot' }, '?');
      const chars = q.terms.reduce((s, t) => s + num(t).length, 0) + Math.max(2, num(q.answer).length);
      row.style.setProperty('--chars', chars + (q.terms.length + 1) * 1.1);
      row.replaceChildren(...q.terms.map((t) => h('span', null, num(t))), slot);
      ctx.reveal(row); note.textContent = ''; go.textContent = 'Enter'; go.disabled = true;
      ctx.say(`${q.terms.map(num).join(', ')}. What comes next?`);
      const stop = ctx.fill(i, LIMIT);
      let value = '';
      const solved = () => /\d/.test(value) && Number(value.replace('−', '-')) === q.answer;
      const result = await ctx.until((done) => {
        onKey = (k) => { value = typed(value, k, 6); slot.textContent = value || '?'; slot.classList.toggle('live', !!value); go.disabled = !/\d/.test(value); };
        submit = () => { if (/\d/.test(value)) done('entered'); };
      }, LIMIT);
      stop(); onKey = submit = () => {};
      const ok = solved(), late = result === 'time' ? 'Time’s up. ' : '';
      ctx.trial(ok);
      if (ok) { right++; slot.classList.add('good'); go.disabled = true; ctx.say('Right'); await ctx.wait(650); continue; }
      slot.textContent = num(q.answer); slot.classList.add('live', 'reveal');
      note.textContent = late + q.rule; ctx.say(`${late}The answer is ${num(q.answer)}. ${q.rule}`);
      go.textContent = 'Continue'; go.disabled = false;
      await ctx.until((done) => { submit = done; });
      submit = () => {};
    }
    return { metric: `${right} of ${COUNT}` };
  },
};
