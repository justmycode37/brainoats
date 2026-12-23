import { echo, echoSpec, echoStep } from '../gen/memory.js';
import { h, press, mark, ownKeys } from '../ui.js';
import { state } from '../state.js';

const WORD = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven'];
export default {
  id: 'echo', name: 'Echo',
  hint: (level) => `A square moves around the grid. Tap Match whenever it is back where it was ${WORD[echoSpec(level).n]} steps earlier.`,
  async run(ctx) {
    const q = echo(ctx.level());
    const cells = Array.from({ length: 9 }, () => h('div', { class: 'tile' }));
    const board = h('div', { class: 'board', 'aria-hidden': 'true' }, cells);
    board.style.setProperty('--side', 3);
    let hit = () => {};
    const button = press(h('button', { class: 'match', type: 'button' }, 'Match'), () => hit());
    addEventListener('keydown', (e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat && !ownKeys(e)) { e.preventDefault(); hit(); } }, { signal: ctx.signal });
    ctx.stage.append(board);
    ctx.pad.append(h('p', { class: 'caption' }, `Same as ${WORD[q.n]} steps ago`), button);
    ctx.segments(1);
    await ctx.wait(1000);
    ctx.fill(0, q.seq.length * q.gap);
    let errors = 0;
    for (let i = 0; i < q.seq.length; i++) {
      let pressed = false;
      hit = () => {
        if (pressed) return;
        pressed = true; mark(button, q.targets[i] ? 'good' : 'shake');
      };
      cells[q.seq[i]].classList.add('lit'); ctx.say(`${q.seq[i] + 1}`);
      await ctx.wait(500);
      cells[q.seq[i]].classList.remove('lit');
      await ctx.wait(q.gap - 500);
      if (pressed !== q.targets[i]) errors++;
    }
    hit = () => {};
    const e = state.ex.echo;
    Object.assign(e.stair, echoStep(e.stair, errors));
    return { metric: `${q.n} back, ${errors ? `${errors} slip${errors > 1 ? 's' : ''}` : 'no slips'}` };
  },
};
