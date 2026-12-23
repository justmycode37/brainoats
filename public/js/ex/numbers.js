import { make, check, MAX } from '../gen/numbers.js';
import { h, keypad, typed, mark, press, chord } from '../ui.js';
import { now, after } from '../clock.js';

const LENGTH = 90000, SETTLE = 450;
export default {
  id: 'numbers', name: 'Numbers',
  hint: () => 'Solve as many as you can in 90 seconds. Answers submit themselves.',
  tuning: { up: 0.1, p: 0.85, max: MAX, calibrate: 0.5 },
  async run(ctx) {
    const text = h('div', { class: 'problem' }), entry = h('div', { class: 'entry' });
    let onKey = () => {};
    const skip = press(h('button', { class: 'text', type: 'button' }, 'Skip'), () => onKey('skip'));
    addEventListener('keydown', (e) => { if (e.key === 's' && !e.repeat && !chord(e)) onKey('skip'); }, { signal: ctx.signal });
    ctx.stage.append(h('div', { class: 'calc' }, text, entry));
    ctx.pad.append(keypad(ctx, '.', (k) => onKey(k)), h('div', { class: 'action' }, skip));
    ctx.segments(1); ctx.fill(0, LENGTH);

    const end = now() + LENGTH;
    let last, solved = 0, spent = 0;
    while (now() < end) {
      const q = make(ctx.level(), last); last = q;
      const width = q.text.length;
      text.textContent = q.text; text.dataset.size = width > 11 ? 's' : width > 8 ? 'm' : 'l';
      ctx.say(q.text);
      let value = '', missed = false, settle = null;
      const show = () => { entry.textContent = value; entry.classList.toggle('bad', !!settle); };
      // A wrong entry stays up until typing stops, so its last digits don't start the second try.
      const clear = () => { settle?.(); settle = null; value = ''; show(); };
      const hold = () => { settle?.(); settle = after(SETTLE, clear); show(); };
      show();
      const start = now();
      const result = await ctx.until((done) => {
        onKey = (k) => {
          if (k === 'skip') return done('skip');
          if (settle && k === 'back') return clear();
          value = typed(value, k);
          if (settle) return hold();
          show();
          const c = check(value, q.answer);
          if (c === 'right') return done('right');
          if (c === 'wrong') {
            if (missed) return done('skip');
            missed = true; hold(); mark(entry, 'shake'); ctx.say('Try again');
          }
        };
      }, end - now());
      onKey = () => {}; settle?.(); settle = null; entry.classList.remove('bad');
      if (result === 'right') {
        const took = now() - start;
        solved++; spent += took;
        ctx.trial(!missed && took <= q.par);
        entry.classList.add('good'); await ctx.wait(130); entry.classList.remove('good');
      } else {
        if (result === 'skip' || missed) ctx.trial(false);
        if (result === 'skip') {
          entry.textContent = q.answer; entry.classList.add('reveal'); ctx.say(`The answer is ${q.answer}`);
          await ctx.wait(1100); entry.classList.remove('reveal');
        }
      }
    }
    return { metric: `${solved} solved`, detail: solved ? `${(spent / solved / 1000).toFixed(1)} seconds each` : '' };
  },
};
