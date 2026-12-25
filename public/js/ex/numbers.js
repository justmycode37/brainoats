import { make, check, MAX } from '../gen/numbers.js';
import { h, keypad, typed, mark, press, chord } from '../ui.js';
import { now, after } from '../clock.js';
import { state } from '../state.js';
import { supported, toggle, option } from '../voice.js';
import { judge, open } from '../spoken.js';

const LENGTH = 90000, SETTLE = 450;
// Speech arrives in pieces: how long to wait for more before taking what was heard as the answer.
const GROW = 300, PAUSE = 1200, UNFINISHED = 2500, SHOWN = 900, LATE = 400;
export default {
  id: 'numbers', name: 'Numbers',
  hint: () => 'Solve as many as you can in 90 seconds. Answers submit themselves.',
  tuning: { up: 0.1, p: 0.85, max: MAX, calibrate: 0.5 },
  option,
  async run(ctx) {
    const text = h('div', { class: 'problem' }), entry = h('div', { class: 'entry' });
    let onKey = () => {}, onVoice = () => {}, onMic = () => {};
    const skip = press(h('button', { class: 'text', type: 'button' }, 'Skip'), () => onKey('skip'));
    addEventListener('keydown', (e) => { if (e.key === 's' && !e.repeat && !chord(e)) onKey('skip'); }, { signal: ctx.signal });
    ctx.stage.append(h('div', { class: 'calc' }, text, entry));
    const voice = supported ? toggle({ signal: ctx.signal, heard: (...a) => onVoice(...a), changed: (s, problem) => { onMic(s); if (problem) ctx.say(problem); } }) : null;
    ctx.pad.append(keypad(ctx, '.', (k) => onKey(k)), h('div', { class: 'action split' }, voice?.button, skip));
    ctx.segments(1);
    if (voice && state.voice) {
      // The clock waits for the microphone, and for the permission question that may come first.
      await ctx.until((done) => { onMic = (s) => { if (s !== 'starting') done(); }; onKey = done; ctx.say('Starting the microphone'); voice.mic.start(); }, 15000);
      onMic = onKey = () => {};
    }
    ctx.fill(0, LENGTH);

    const end = now() + LENGTH;
    let last, solved = 0, spent = 0, revealed = '';
    while (now() < end) {
      const q = make(ctx.level(), last); last = q;
      const width = q.text.length;
      text.textContent = q.text; text.dataset.size = width > 11 ? 's' : width > 8 ? 'm' : 'l';
      ctx.say(q.text);
      let value = '', missed = false, settle = null, spoken = false, pending = null, heardAt = 0;
      const show = () => { entry.textContent = value; entry.classList.toggle('bad', !!settle); };
      // A wrong entry stays up until typing stops, so its last digits don't start the second try.
      const clear = () => { settle?.(); settle = null; value = ''; show(); };
      const hold = (ms = SETTLE) => { settle?.(); settle = after(ms, clear); show(); };
      const settled = () => { pending?.(); pending = null; };
      show();
      const start = now();
      voice?.mic.consume();
      const result = await ctx.until((done) => {
        const miss = (ms) => {
          if (missed) return done('skip');
          missed = true; hold(ms); mark(entry, 'shake'); ctx.say('Try again');
        };
        onKey = (k) => {
          if (k === 'skip') return done('skip');
          // Typing takes over from whatever was being said.
          settled(); heardAt = 0; voice?.mic.consume();
          if (spoken) { spoken = false; clear(); }
          if (settle && k === 'back') return clear();
          value = typed(value, k);
          if (settle) return hold();
          show();
          const c = check(value, q.answer);
          if (c === 'right') return done('right');
          if (c === 'wrong') miss();
        };
        // Turned off or failed: what was half heard no longer counts.
        onMic = (s) => { if (s === 'on' || !pending) return; settled(); heardAt = 0; if (spoken) { spoken = false; clear(); } };
        onVoice = (texts, final) => {
          // Too soon to be about this problem: the end of the previous answer.
          if (now() - start < LATE) return voice.mic.consume();
          // A screen reader may be reading out the problem or the last answer.
          const r = judge(texts, q.answer, `${q.text} , ${revealed}`);
          settled();
          if (r.kind === 'none') {
            heardAt = 0;
            if (spoken && !settle) { spoken = false; value = ''; show(); }
            if (final) voice.mic.consume(); // finished talk that wasn't an answer
            return;
          }
          if (r.kind === 'skip') return done('skip');
          settle?.(); settle = null; value = r.value; spoken = true; show();
          if (r.kind === 'right') {
            heardAt ||= now();
            if (final || !open(q.answer)) return done('right');
            pending = after(GROW, () => done('right'));
            return;
          }
          heardAt = 0;
          const wrong = () => { voice.mic.consume(); miss(SHOWN); };
          if (final && r.kind === 'wrong') wrong(); else pending = after(r.kind === 'wrong' ? PAUSE : UNFINISHED, wrong);
        };
      }, end - now());
      onKey = onVoice = onMic = () => {}; settled(); settle?.(); settle = null; entry.classList.remove('bad');
      revealed = result === 'skip' ? q.answer : '';
      if (result === 'right') {
        const took = (heardAt || now()) - start;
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
