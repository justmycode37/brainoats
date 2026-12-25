import { h } from './ui.js';
import { after } from './clock.js';
import { state, save } from './state.js';
import { rest } from './spoken.js';

const Recognition = globalThis.SpeechRecognition ?? globalThis.webkitSpeechRecognition;
export const supported = !!Recognition;
// Android ends after every phrase anyway, and repeats itself when asked to keep going. Its desktop mode says Linux.
const CONTINUOUS = !(/android/i.test(navigator.userAgent) || (/linux/i.test(navigator.userAgent) && navigator.maxTouchPoints > 0));
const PROBLEMS = {
  'not-allowed': 'Mic is blocked', 'service-not-allowed': 'Voice not allowed', 'audio-capture': 'No mic found',
  again: 'Tap to listen', network: 'Voice is offline', 'language-not-supported': 'No English voice',
};

// Listens until told to stop. Browsers end a session on their own after a pause or a minute, so it starts again.
export function listener({ signal, heard = () => {}, changed = () => {} }) {
  let rec = null, wanted = false, results = [], base = 0, before = '', dealt = 0, carry = '', worked = false, failures = 0, retry = null, status = 'off';
  const set = (s, problem) => { status = s; changed(s, s === 'failed' ? PROBLEMS[problem] ?? 'Voice unavailable' : undefined, problem); };
  const news = (alt) => rest(text(base, alt), before, performance.now() - dealt);
  const text = (from, alt = 0) => results.slice(from).map((r, i, all) => (i === all.length - 1 && r[alt]) || r[0]).map((g) => g?.transcript ?? '').join(' ');

  function open() {
    retry = null;
    if (!wanted || rec || document.hidden) return;
    const r = new Recognition();
    let live = 0, got = false, problem = null;
    r.lang = 'en-US'; r.continuous = CONTINUOUS; r.interimResults = true; r.maxAlternatives = 5;
    r.onstart = () => { if (rec !== r) return; live = performance.now(); worked = true; set('on'); };
    r.onresult = (e) => {
      if (rec !== r) return;
      got = true; results = Array.from(e.results);
      if (base > results.length) { base = 0; before = ''; } // it started a new list
      if (base === results.length) return;
      const last = results.at(-1), texts = [];
      for (let i = 0; i < Math.max(1, last.length); i++) texts.push(`${carry} ${news(i)}`);
      heard(texts, last.isFinal);
    };
    r.onerror = (e) => { problem = e.error; };
    r.onend = () => {
      if (rec !== r) return;
      // A pause can end the session halfway: "twenty", then "five" in the next one.
      carry = `${carry} ${news(0)}`.trim();
      rec = null; results = []; base = 0; before = '';
      if (!wanted) return;
      // Some browsers only start listening on a tap, so a restart can be refused.
      if (problem === 'not-allowed' && worked) return fail('again');
      if (['not-allowed', 'service-not-allowed', 'audio-capture', 'language-not-supported'].includes(problem)) return fail(problem);
      // A session that ends in silence is normal. One that keeps ending at once is not.
      failures = got || (live && performance.now() - live > 1000 && (!problem || problem === 'no-speech')) ? 0 : failures + 1;
      if (failures > 3) return fail(problem);
      retry = after(failures * 300, open);
    };
    rec = r;
    try { r.start(); } catch { rec = null; if (++failures > 3) fail(); else retry = after(failures * 300, open); }
  }
  function close() {
    retry?.(); retry = null;
    const r = rec; rec = null; results = []; base = 0; before = carry = '';
    try { r?.abort(); } catch { /* already over */ }
  }
  function fail(problem) { wanted = worked = false; close(); set('failed', problem); }

  const api = {
    get status() { return status; },
    start() { if (wanted || signal.aborted) return; wanted = true; failures = 0; set('starting'); open(); },
    stop() { wanted = false; close(); set('off'); },
    // Everything heard so far is dealt with. Unfinished results keep changing, so remember what they said.
    consume() {
      const n = results.findIndex((r) => !r.isFinal);
      base = n < 0 ? results.length : n; before = text(base); dealt = performance.now(); carry = '';
    },
  };
  document.addEventListener('visibilitychange', () => { if (document.hidden) close(); else if (wanted && !rec) { set('starting'); open(); } }, { signal });
  signal.addEventListener('abort', () => { wanted = false; close(); }, { once: true });
  return api;
}

const MIC = '<svg viewBox="0 0 16 20" width="14" height="18" aria-hidden="true"><rect x="5" y="1" width="6" height="11" rx="3" fill="currentColor"/><path d="M1.5 9.5a6.5 6.5 0 0 0 13 0M8 16v3" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
const LABELS = { off: 'Answer by voice', starting: 'Starting…', on: 'Listening' };

function control(labels = LABELS) {
  const label = h('span'), button = h('button', { class: 'text voice', type: 'button' }, h('span', { class: 'mic', html: MIC }), label);
  const show = (status, problem) => {
    button.dataset.status = status;
    label.textContent = problem ?? labels[status];
    button.setAttribute('aria-label', status === 'off' ? labels.off : `${labels.off}: ${label.textContent}`);
  };
  show('off');
  return { button, show };
}
const remember = (on) => { state.voice = on; save(); };

// The button that turns voice on and off during an exercise. The choice is remembered.
export function toggle({ signal, heard, changed = () => {} }) {
  const { button, show } = control();
  const mic = listener({ signal, heard, changed: (s, p, why) => {
    show(s, p); changed(s, p);
    if (s === 'failed' && why !== 'again' && why !== 'network') remember(false);
  } });
  button.addEventListener('click', () => {
    const on = mic.status === 'off' || mic.status === 'failed';
    remember(on);
    if (on) mic.start(); else mic.stop();
  });
  return { mic, button };
}

// The same choice on the intro screen. Turning it on asks for the microphone while no clock is running, then lets go of it.
export function option(signal) {
  if (!supported) return null;
  const { button, show } = control({ ...LABELS, on: 'Voice is on' });
  const mic = listener({ signal, changed: (s, p) => {
    if (s === 'on') { mic.stop(); show('on'); } else if (s !== 'off') show(s, p);
    if (s === 'failed') remember(false);
  } });
  if (state.voice) show('on');
  button.addEventListener('click', () => {
    const on = button.dataset.status === 'off' || button.dataset.status === 'failed';
    remember(on);
    if (on) mic.start(); else { mic.stop(); show('off'); }
  });
  return button;
}
