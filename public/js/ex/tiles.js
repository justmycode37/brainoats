import { tiles, TILES_MAX } from '../gen/memory.js';
import { h, press } from '../ui.js';

const COUNT = 8;
export default {
  id: 'tiles', name: 'Tiles',
  hint: () => 'Some tiles light up. Remember them, then tap them.',
  tuning: { up: 0.25, p: 0.75, max: TILES_MAX },
  async run(ctx) {
    const board = h('div', { class: 'board' }), help = h('p', { class: 'caption' });
    ctx.stage.append(board); ctx.pad.append(help); ctx.segments(COUNT);
    let best = 0;
    for (let i = 0; i < COUNT; i++) {
      const q = tiles(ctx.level());
      let tap = () => {};
      const cells = Array.from({ length: q.side ** 2 }, (_, k) => press(h('button', { class: 'tile', type: 'button', disabled: true, 'aria-label': `Row ${Math.floor(k / q.side) + 1}, column ${(k % q.side) + 1}` }), () => tap(k)));
      board.style.setProperty('--side', q.side); board.replaceChildren(...cells);
      help.textContent = 'Watch';
      await ctx.wait(650);
      q.lit.forEach((k) => cells[k].classList.add('lit'));
      ctx.say([...q.lit].sort((a, b) => a - b).map((k) => cells[k].getAttribute('aria-label')).join('; '));
      await ctx.wait(1200);
      q.lit.forEach((k) => cells[k].classList.remove('lit'));
      help.textContent = ' ';
      await ctx.wait(700);
      cells.forEach((c) => { c.disabled = false; });
      help.textContent = `Tap ${q.count}`;
      const found = new Set();
      const wrong = await ctx.until((done) => {
        tap = (k) => {
          if (found.has(k)) return;
          if (!q.lit.has(k)) return done(k);
          found.add(k); cells[k].classList.add('lit'); cells[k].setAttribute('aria-pressed', 'true');
          help.textContent = q.count - found.size ? `Tap ${q.count - found.size}` : ' ';
          if (found.size === q.count) done(-1);
        };
      });
      tap = () => {};
      const ok = wrong === -1;
      ctx.trial(ok); ctx.done(i);
      cells.forEach((c) => c.classList.add('still'));
      if (ok) { best = Math.max(best, q.count); ctx.say('Right'); await ctx.wait(450); } else {
        cells[wrong].classList.add('wrong');
        q.lit.forEach((k) => { if (!found.has(k)) cells[k].classList.add('missed'); });
        ctx.say('Not that one'); await ctx.wait(1300);
      }
    }
    return { metric: best ? `${best} tiles` : 'No full pattern' };
  },
};
