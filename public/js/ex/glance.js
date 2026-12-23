import { glance, GLANCE_MAX, CLUTTER } from '../gen/memory.js';
import { h, press, chord } from '../ui.js';

const COUNT = 12;
const DIR = ['Top', 'Top right', 'Right', 'Bottom right', 'Bottom', 'Bottom left', 'Left', 'Top left'];
const SHAPE = ['<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="14" fill="currentColor"/></svg>', '<svg viewBox="0 0 40 40" aria-hidden="true"><rect x="7.6" y="7.6" width="24.8" height="24.8" fill="currentColor"/></svg>'];
const NOISE = '<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M4 4l32 32M36 4 4 36M20 2v36M2 20h36" stroke="currentColor" stroke-width="4"/><circle cx="20" cy="20" r="14" fill="none" stroke="currentColor" stroke-width="4"/><rect x="7.6" y="7.6" width="24.8" height="24.8" fill="none" stroke="currentColor" stroke-width="4"/></svg>';

export default {
  id: 'glance', name: 'Glance',
  hint: (level) => `A shape flashes in the middle and a solid dot at the edge. Catch both${level >= CLUTTER ? ', and ignore the rings' : ''}.`,
  tuning: { up: 0.25, p: 0.75, max: GLANCE_MAX, calibrate: 1.5 },
  async run(ctx) {
    const at = (r, k) => { const a = (k * Math.PI) / 4; return [50 + r * Math.sin(a), 50 - r * Math.cos(a)]; };
    const place = (el, [x, y]) => { el.style.left = `${x}%`; el.style.top = `${y}%`; return el; };
    const centre = place(h('div', { class: 'mid stim' }), [50, 50]);
    const spots = DIR.map((_, k) => place(h('div', { class: 'edge stim' }), at(39, k)));
    const inner = DIR.map((_, k) => place(h('div', { class: 'edge stim' }), at(22, k)));
    const noise = [[50, 50], ...DIR.map((_, k) => at(39, k)), ...DIR.map((_, k) => at(22, k))].map((p, i) => place(h('div', { class: `${i ? 'edge' : 'mid'} noise`, html: NOISE }), p));
    const cross = place(h('div', { class: 'fix' }), [50, 50]);
    let choose = () => {}, locate = () => {};
    const targets = DIR.map((d, k) => place(press(h('button', { class: 'spot', type: 'button', 'aria-label': d }), () => locate(k)), at(39, k)));
    const field = h('div', { class: 'field', 'data-phase': 'rest' }, centre, inner, spots, noise, cross, targets);
    const shapes = SHAPE.map((s, k) => press(h('button', { class: 'shape', type: 'button', 'aria-label': k ? 'Square' : 'Circle', html: s }), () => choose(k)));
    addEventListener('keydown', (e) => { if (chord(e)) return; if (e.key === 'ArrowLeft') choose(0); if (e.key === 'ArrowRight') choose(1); if (/^[1-8]$/.test(e.key)) locate(e.key - 1); }, { signal: ctx.signal });
    const help = h('p', { class: 'caption' });
    ctx.stage.append(field); ctx.pad.append(help, h('div', { class: 'shapes' }, shapes)); ctx.segments(COUNT);
    const phase = (p) => { field.dataset.phase = p; const s = p !== 'shape', l = p !== 'place'; shapes.forEach((b) => { b.disabled = s; }); targets.forEach((b) => { b.disabled = l; }); };

    // Rings can start mid-exercise, after the intro: say so the first two times.
    let tell = ctx.level() >= CLUTTER ? 0 : 2, right = 0, quickest = Infinity;
    for (let i = 0; i < COUNT; i++) {
      const q = glance(ctx.level());
      centre.innerHTML = SHAPE[q.shape];
      spots.forEach((s, k) => { s.className = `edge stim ${k === q.place ? 'target' : q.clutter ? 'decoy' : 'off'}`; });
      inner.forEach((s) => { s.className = `edge stim ${q.clutter ? 'decoy' : 'off'}`; });
      targets.forEach((t) => { t.className = 'spot'; }); shapes.forEach((b) => { b.className = 'shape'; });
      const rings = q.clutter && tell-- > 0;
      help.textContent = rings ? 'Ignore the rings' : ' '; if (rings) ctx.say('Ignore the rings');
      phase('fix');
      await ctx.wait((rings ? 1700 : 700) + Math.random() * 400);
      await ctx.frames(q.ms, () => phase('stim'), () => phase('noise'));
      await ctx.wait(300);
      phase('shape'); help.textContent = 'Which shape?'; ctx.say('Which shape?');
      const s = await ctx.until((done) => { choose = done; });
      choose = () => {}; shapes[s].classList.add('picked');
      phase('place'); help.textContent = 'Where was the dot?'; ctx.say('Where was the dot?');
      const p = await ctx.until((done) => { locate = done; });
      locate = () => {};
      const ok = s === q.shape && p === q.place;
      if (ok) { right++; quickest = Math.min(quickest, q.ms); }
      ctx.trial(ok); ctx.done(i); phase('answer');
      targets[q.place].classList.add('good'); if (p !== q.place) targets[p].classList.add('bad');
      shapes[q.shape].classList.add('good'); if (s !== q.shape) shapes[s].classList.add('bad');
      help.textContent = ' '; ctx.say(ok ? 'Right' : 'Not quite');
      await ctx.wait(ok ? 450 : 1100);
    }
    return { metric: `${right} of ${COUNT}`, detail: right ? `Fastest flash caught: ${Math.round(quickest)} ms` : '' };
  },
};
