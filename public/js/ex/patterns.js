import { make, draw, describe, MAX } from '../gen/patterns.js';
import { h, onEnter, chord } from '../ui.js';

const COUNT = 5, LIMIT = 75000;
export default {
  id: 'patterns', name: 'Patterns',
  hint: () => 'Choose the tile that completes the grid.',
  tuning: { up: 0.2, p: 0.85, max: MAX },
  async run(ctx) {
    const grid = h('div', { class: 'matrix' }), opts = h('div', { class: 'options' });
    const note = h('p', { class: 'note' }), go = h('button', { class: 'pill', type: 'button' }, 'Continue');
    const after = h('div', { class: 'after', hidden: true }, note, go);
    let submit = () => {}, choose = () => {};
    go.addEventListener('click', () => submit());
    onEnter(ctx, () => submit());
    addEventListener('keydown', (e) => { if (!chord(e) && /^[1-8]$/.test(e.key)) choose(e.key - 1); }, { signal: ctx.signal });
    ctx.stage.append(grid); ctx.pad.append(opts, after);
    ctx.segments(COUNT);
    let right = 0, last;
    for (let i = 0; i < COUNT; i++) {
      const q = make(ctx.level(), last); last = q;
      const blank = h('div', { class: 'cell blank', role: 'img', 'aria-label': 'Missing' }, '?');
      grid.replaceChildren(...q.cells.slice(0, 8).map((c) => h('div', { class: 'cell', role: 'img', 'aria-label': describe(q, c), html: draw(q, c) })), blank);
      const buttons = q.options.map((o, k) => h('button', { class: 'cell', type: 'button', 'aria-label': describe(q, o), html: draw(q, o), onclick: () => choose(k) }));
      opts.replaceChildren(...buttons);
      after.hidden = true; ctx.pad.classList.remove('explain'); ctx.reveal(grid, opts);
      const stop = ctx.fill(i, LIMIT);
      const picked = await ctx.until((done) => { choose = (k) => { if (k < buttons.length) done(k); }; }, LIMIT);
      stop(); choose = () => {};
      const ok = picked === q.correct;
      ctx.trial(ok);
      buttons.forEach((b, k) => { b.disabled = true; b.classList.add(k === q.correct ? 'good' : k === picked ? 'bad' : 'faded'); });
      blank.className = 'cell filled'; blank.innerHTML = draw(q, q.cells[8]); blank.setAttribute('aria-label', describe(q, q.cells[8]));
      if (ok) { right++; ctx.say('Right'); await ctx.wait(750); continue; }
      const late = picked === 'time';
      note.replaceChildren(...q.rules.map((r, k) => h('span', null, late && !k ? `Time’s up. ${r}` : r)));
      after.hidden = false; ctx.pad.classList.add('explain'); ctx.say(`${late ? 'Time’s up.' : 'Not that one.'} ${q.rules.join(' ')}`);
      await ctx.until((done) => { submit = done; });
      submit = () => {};
    }
    return { metric: `${right} of ${COUNT}` };
  },
};
