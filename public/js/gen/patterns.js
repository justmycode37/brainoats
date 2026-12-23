import { int, pick, shuffle, sample, weighted } from '../rng.js';

// 3×3 grids. Every attribute is checked by `predict`: across rows and down columns,
// all rules that fit must agree on the missing cell.

export const MAX = 20;
const ROWS = [0, 1, 2];

/* ---------- rules on ordinary values ---------- */

const latin = (vals, dir) => ROWS.map((r) => ROWS.map((c) => vals[(r + dir * c + 3) % 3]));

const RULES = {
  same: (dom) => { const v = dom.n > 2 ? sample(dom.all, 3) : shuffle([0, 1, pick([0, 1])]); return ROWS.map((r) => [v[r], v[r], v[r]]); },
  each: (dom, dir) => latin(sample(dom.all, 3), dir),
  step: (dom) => {
    const d = dom.mod ? pick([1, 2, 3, -1, -2, -3]) : pick([1, -1]);
    const lo = dom.min, hi = dom.min + dom.n - 1;
    const starts = dom.mod ? sample(dom.all, 3) : ROWS.map(() => (d > 0 ? int(lo, hi - 2) : int(lo + 2, hi)));
    return starts.map((s) => ROWS.map((c) => (dom.mod ? (s + d * c + 24) % dom.mod : s + d * c)));
  },
  sum: (dom) => ROWS.map(() => { const a = int(1, 3), b = int(1, 5 - Math.max(a, 1)); return [a, Math.min(b, 5 - a), a + Math.min(b, 5 - a)]; }),
  diff: () => ROWS.map(() => { const a = int(3, 5), b = int(1, a - 1); return [a, b, a - b]; }),
};

function predictRows(g, dom) {
  const out = [], [a, b, c] = g, two = [a, b];
  const all = (f) => two.every(f);
  if (all((r) => r[0] === r[1] && r[1] === r[2]) && c[0] === c[1]) out.push(c[1]);
  const wrap = (x) => (dom.mod ? ((x % dom.mod) + dom.mod) % dom.mod : x);
  if (dom.ordered) {
    const d = wrap(a[1] - a[0]);
    if (d !== 0 && all((r) => wrap(r[1] - r[0]) === d && wrap(r[2] - r[1]) === d) && wrap(c[1] - c[0]) === d) out.push(wrap(c[1] + d));
  }
  const set = [...new Set(a)];
  if (set.length === 3 && new Set([...a, ...b]).size === 3 && new Set(b).size === 3 && c[0] !== c[1] && set.includes(c[0]) && set.includes(c[1])) out.push(set.find((v) => v !== c[0] && v !== c[1]));
  if (dom.counts) {
    if (all((r) => r[0] + r[1] === r[2])) out.push(c[0] + c[1]);
    if (all((r) => r[0] - r[1] === r[2])) out.push(c[0] - c[1]);
    if (all((r) => Math.abs(r[0] - r[1]) === r[2])) out.push(Math.abs(c[0] - c[1]));
    const total = a[0] + a[1] + a[2], left = total - c[0] - c[1];
    if (b[0] + b[1] + b[2] === total && dom.all.includes(left)) out.push(left);
    // The third as a fixed distance from the first or second, or always the same.
    for (const j of [0, 1]) if (a[2] - a[j] === b[2] - b[j] && dom.all.includes(c[j] + a[2] - a[j])) out.push(c[j] + a[2] - a[j]);
    if (a[2] === b[2]) out.push(a[2]);
  }
  return out;
}

/* ---------- rules on sets of strokes or cells (bitmasks) ---------- */

const OPS = {
  or: (a, b) => a | b,
  xor: (a, b) => a ^ b,
  and: (a, b) => a & b,
  sub: (a, b) => a & ~b,
};
const bits = (m) => { let n = 0; for (; m; m &= m - 1) n++; return n; };

function setGrid(op, size) {
  const mask = (n) => sample([...Array(size).keys()], n).reduce((m, i) => m | (1 << i), 0);
  for (;;) {
    const g = ROWS.map(() => {
      for (;;) {
        const a = mask(int(2, size > 7 ? 5 : 4)), b = mask(int(op === 'sub' ? 1 : 2, size > 7 ? 5 : 3)), c = OPS[op](a, b);
        const both = a & b;
        if (!c || c === a || c === b || !both || bits(c) > 6) continue;
        if (op === 'sub' && (b & ~a)) continue;
        return [a, b, c];
      }
    });
    if (new Set(g.flat()).size >= 7) return g;
  }
}
function predictSetRows([a, b, c]) {
  const out = [];
  for (const f of [...Object.values(OPS), (x, y) => y & ~x]) if (f(a[0], a[1]) === a[2] && f(b[0], b[1]) === b[2]) out.push(f(c[0], c[1]));
  return out;
}

const flip = (g) => ROWS.map((r) => ROWS.map((c) => g[c][r]));
export function predict(g, dom) {
  const f = dom.set ? predictSetRows : predictRows;
  return [...new Set([...f(g, dom), ...f(flip(g), dom)])];
}

/* ---------- attributes ---------- */

const range = (n, min = 0) => Array.from({ length: n }, (_, i) => i + min);
const dom = (n, extra = {}) => ({ n, min: extra.min ?? 0, all: range(n, extra.min ?? 0), ...extra });
export const DOMAINS = {
  shape: dom(5), outer: dom(5), inner: dom(5),
  fill: dom(3, { ordered: true }), core: dom(3, { ordered: true }), back: dom(2),
  count: dom(5, { min: 1, ordered: true, counts: true }),
  hand: dom(8, { mod: 8, ordered: true }), dot: dom(8, { mod: 8, ordered: true }),
  lines: { set: true, size: 7 }, cells: { set: true, size: 9 },
};
const LABEL = { shape: 'Shape', outer: 'Outer shape', inner: 'Inner shape', fill: 'Shading', core: 'Inner shading', back: 'Outer shading', count: 'Number', hand: 'Hand', dot: 'Dot', lines: 'Lines', cells: 'Squares' };
const SAY = {
  same: () => 'stays the same across each row',
  each: () => 'one of each in every row',
  step: (g, d) => {
    if (d.mod) { let k = (g[0][1] - g[0][0] + 8) % 8; const cw = k <= 4; if (!cw) k = 8 - k; return `turns ${k * 45}° ${cw ? 'clockwise' : 'anticlockwise'}`; }
    return d.counts ? (g[0][1] > g[0][0] ? 'one more each step' : 'one fewer each step') : (g[0][1] > g[0][0] ? 'outlined, then shaded, then solid' : 'solid, then shaded, then outlined');
  },
  sum: () => 'first plus second makes the third',
  diff: () => 'first minus second makes the third',
  or: () => 'first and second combine',
  xor: () => 'combine, but anything shared disappears',
  and: () => 'only what the first two share remains',
  sub: () => 'the second is taken away from the first',
};

const LAYOUTS = {
  objects: { shape: ['each', 'same'], fill: ['each', 'step', 'same'], count: ['step', 'each', 'same'] },
  nested: { outer: ['each', 'same'], inner: ['each', 'same'], core: ['each', 'step'], back: ['same'] },
  dial: { hand: ['step', 'step', 'each'], dot: ['step', 'each'], core: ['each', 'step', 'same'] },
  lines: { lines: ['or'] },
  cells: { cells: ['or'] },
};

// What each level may draw: [layout, number of active rules, weight, options]
function menu(lv) {
  if (lv <= 2) return [['objects', 1, 1]];
  if (lv <= 4) return [['objects', 2, 3], ['dial', 1, 1]];
  if (lv <= 6) return [['objects', 2, 2], ['nested', 2, 2], ['dial', 1, 1], ['lines', 1, 1, ['or']]];
  if (lv <= 8) return [['objects', 3, 2], ['nested', 2, 1], ['dial', 2, 2], ['lines', 1, 1, ['or', 'sub']], ['cells', 1, 1, ['or', 'sub']]];
  if (lv <= 11) return [['objects', 3, 2, ['sum', 'diff']], ['nested', 3, 2], ['dial', 2, 2], ['lines', 1, 2, ['sub', 'and', 'xor']], ['cells', 1, 1, ['and', 'sub']]];
  if (lv <= 14) return [['objects', 3, 1, ['sum', 'diff']], ['nested', 3, 1], ['dial', 3, 2], ['lines', 1, 2, ['and', 'xor']], ['cells', 1, 2, ['and', 'xor']]];
  return [['nested', 4, 2], ['dial', 3, 2], ['lines', 1, 2, ['xor']], ['cells', 1, 3, ['xor', 'and']], ['objects', 3, 1, ['sum', 'diff']]];
}

const flat = (v) => ROWS.map(() => [v, v, v]);

function attribute(name, rule, dir) {
  const d = DOMAINS[name];
  for (let i = 0; i < 200; i++) {
    const g = d.set ? setGrid(rule, d.size) : RULES[rule](d, dir);
    const p = predict(g, d);
    const dull = (rule === 'sum' || rule === 'diff') && new Set(g.map(String)).size < 3;
    if (!dull && p.length === 1 && p[0] === g[2][2]) return g;
  }
  return null;
}

/* ---------- options ---------- */

// Each option varies k attributes between the right value and one alternative, in
// balanced halves, so the answer can't be found by picking the most common look.
function options(answer, grids, active) {
  const names = Object.keys(grids);
  let alts;
  if (DOMAINS[names[0]].set) {
    const name = names[0], [a, b] = grids[name][2], size = DOMAINS[name].size, c = answer[name];
    for (let tries = 0; ; tries++) {
      const all = shuffle(range(size));
      const shared = all.filter((i) => (a & b) >> i & 1), kept = all.filter((i) => c >> i & 1);
      const first = pick(shared), second = pick(kept.filter((i) => i !== first).length ? kept.filter((i) => i !== first) : all.filter((i) => i !== first));
      const third = all.find((i) => i !== first && i !== second && ((a | b) >> i & 1 || tries > 20));
      if (third === undefined) continue;
      const out = range(8).map((m) => ({ [name]: [first, second, third].reduce((s, bit, i) => (m >> i & 1 ? s ^ (1 << bit) : s), c) }));
      if (out.every((o) => o[name])) return out;
      if (tries > 200) return null;
    }
  }
  const idle = names.filter((n) => !active.includes(n));
  const ranked = [...shuffle(active), ...shuffle(idle).sort((a, b) => (a === 'count') - (b === 'count'))];
  const use = ranked.slice(0, active.length === 1 ? 2 : Math.max(3, active.length));
  alts = use.map((n) => {
    const seen = [...new Set(grids[n].flat())].filter((v) => v !== answer[n]);
    const others = DOMAINS[n].all.filter((v) => v !== answer[n]);
    return pick(seen.length ? seen : others);
  });
  const combos = range(2 ** use.length).filter((m) => use.length < 4 || bits(m) % 2 === 0);
  return combos.map((m) => { const o = { ...answer }; use.forEach((n, i) => { if (m >> i & 1) o[n] = alts[i]; }); return o; });
}

/* ---------- items ---------- */

function attempt(lv, lastLayout) {
  const rows = menu(lv);
  const [layout, k, , extra] = weighted(rows, (r) => (rows.length > 1 && r[0] === lastLayout ? 0.2 : 1) * r[2]);
  const spec = LAYOUTS[layout], names = Object.keys(spec);
  const grids = {}, rules = {};
  let active = sample(names, k);
  if (extra && layout === 'objects' && !active.includes('count')) active = ['count', ...active.slice(1)];
  const dirs = shuffle([1, -1, 1, -1]);
  active.forEach((n, i) => {
    let rule = pick(spec[n]);
    if (extra && (DOMAINS[n].set || n === 'count')) rule = pick(extra);
    if (lv <= 2 && rule === 'same') rule = 'each';
    rules[n] = rule;
    grids[n] = attribute(n, rule, dirs[i]);
  });
  if (Object.values(grids).some((g) => !g)) return null;
  if (active.length > 1 && active.every((n) => rules[n] === 'same')) return null;
  for (const n of names) if (!grids[n]) grids[n] = flat(n === 'count' ? (active.length === 1 ? 1 : int(2, 4)) : n === 'back' ? 0 : pick(DOMAINS[n].all));

  // Two attributes that always move together would really be one rule.
  const key = (g) => { const m = new Map(); return g.flat().map((v) => m.get(v) ?? (m.set(v, m.size), m.size - 1)).join(''); };
  if (new Set(active.map((n) => key(grids[n]))).size < active.length) return null;

  const cells = ROWS.flatMap((r) => ROWS.map((c) => Object.fromEntries(names.map((n) => [n, grids[n][r][c]]))));
  const answer = cells[8];
  const opts = options(answer, grids, active);
  if (!opts) return null;
  const ids = opts.map((o) => JSON.stringify(o));
  if (new Set(ids).size < ids.length) return null;
  const mixed = shuffle(opts);
  const single = layout === 'objects' && [...cells, ...opts].every((c) => c.count === 1);
  return {
    layout, single, cells, options: mixed,
    correct: mixed.findIndex((o) => JSON.stringify(o) === JSON.stringify(answer)),
    rules: active.map((n) => `${LABEL[n]}: ${SAY[rules[n]](grids[n], DOMAINS[n])}.`),
    grids, active,
  };
}

export function make(level, last = {}) {
  const lv = Math.floor(level);
  for (;;) { const item = attempt(lv, last.layout); if (item) return item; }
}

/* ---------- drawing ---------- */

const f1 = (n) => Math.round(n * 10) / 10;
const FILL = ['fill="none"', 'fill="currentColor" fill-opacity=".28"', 'fill="currentColor"', 'fill="var(--cell)"'];
// A backed glyph hides whatever is drawn behind it.
export function glyph(shape, x, y, r, fill, w = 4, backed = false) {
  if (backed) return glyph(shape, x, y, r, 3, w) + glyph(shape, x, y, r, fill, w);
  const a = `${FILL[fill]} stroke="currentColor" stroke-width="${w}" stroke-linejoin="round"`;
  const poly = (pts) => `<polygon points="${pts.map(([px, py]) => `${f1(x + px * r)},${f1(y + py * r)}`).join(' ')}" ${a}/>`;
  if (shape === 0) return `<circle cx="${x}" cy="${y}" r="${r}" ${a}/>`;
  if (shape === 1) return poly([[-0.88, -0.88], [0.88, -0.88], [0.88, 0.88], [-0.88, 0.88]]);
  if (shape === 2) return poly([[0, -1.1], [1.1, 0.85], [-1.1, 0.85]]);
  if (shape === 3) return poly([[0, -1.25], [1.25, 0], [0, 1.25], [-1.25, 0]]);
  const t = 0.4, l = 1.1;
  return poly([[-t, -l], [t, -l], [t, -t], [l, -t], [l, t], [t, t], [t, l], [-t, l], [-t, t], [-l, t], [-l, -t], [-t, -t]]);
}
const SPOTS = { 1: [[50, 50]], 2: [[28, 50], [72, 50]], 3: [[50, 28], [27, 70], [73, 70]], 4: [[28, 28], [72, 28], [28, 72], [72, 72]], 5: [[21, 21], [79, 21], [50, 50], [21, 79], [79, 79]] };
const L = (x1, y1, x2, y2) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`;
const STROKES = [L(50, 14, 50, 86), L(14, 50, 86, 50), L(14, 14, 86, 86), L(86, 14, 14, 86), '<circle cx="50" cy="50" r="20"/>', '<rect x="14" y="14" width="72" height="72"/>', '<polygon points="50,14 86,50 50,86 14,50"/>'];
const polar = (k, r) => [f1(50 + r * Math.sin((k * Math.PI) / 4)), f1(50 - r * Math.cos((k * Math.PI) / 4))];

export function draw(item, c) {
  let s = '';
  if (item.layout === 'objects') s = SPOTS[c.count].map(([x, y]) => glyph(c.shape, x, y, item.single ? 27 : 13, c.fill)).join('');
  if (item.layout === 'nested') s = glyph(c.outer, 50, c.outer === 2 ? 54 : 50, c.outer === 3 ? 33 : 37, c.back) + glyph(c.inner, 50, c.outer === 2 ? 58 : 50, 12, c.core, 4, true);
  if (item.layout === 'dial') {
    const [hx, hy] = polar(c.hand, 25), [dx, dy] = polar(c.dot, 38);
    s = `<circle cx="50" cy="50" r="38" fill="none" stroke="currentColor" stroke-width="3" stroke-opacity=".3"/><line x1="50" y1="50" x2="${hx}" y2="${hy}" stroke="currentColor" stroke-width="6" stroke-linecap="round"/>${glyph(0, 50, 50, 10, c.core, 4, true)}<circle cx="${dx}" cy="${dy}" r="8" fill="currentColor"/>`;
  }
  if (item.layout === 'lines') s = `<g fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">${STROKES.filter((_, i) => c.lines >> i & 1).join('')}</g>`;
  if (item.layout === 'cells') s = range(9).map((i) => `<rect x="${15 + (i % 3) * 25}" y="${15 + Math.floor(i / 3) * 25}" width="20" height="20" rx="4" fill="currentColor" fill-opacity="${c.cells >> i & 1 ? 1 : 0.1}"/>`).join('');
  return `<svg viewBox="0 0 100 100" aria-hidden="true">${s}</svg>`;
}

const SH = ['circle', 'square', 'triangle', 'diamond', 'cross'], FI = ['outlined', 'shaded', 'solid'];
const DIR = ['up', 'up right', 'right', 'down right', 'down', 'down left', 'left', 'up left'];
const ST = ['vertical', 'horizontal', 'falling diagonal', 'rising diagonal', 'circle', 'square', 'diamond'];
export function describe(item, c) {
  if (item.layout === 'objects') return `${c.count} ${FI[c.fill]} ${SH[c.shape]}${c.count > 1 ? (c.shape === 4 ? 'es' : 's') : ''}`;
  if (item.layout === 'nested') return `${FI[c.core]} ${SH[c.inner]} inside ${c.back ? 'a shaded' : 'an outlined'} ${SH[c.outer]}`;
  if (item.layout === 'dial') return `hand ${DIR[c.hand]}, dot ${DIR[c.dot]}, ${FI[c.core]} centre`;
  if (item.layout === 'lines') return ST.filter((_, i) => c.lines >> i & 1).join(', ');
  return `squares ${range(9).filter((i) => c.cells >> i & 1).map((i) => i + 1).join(', ')}`;
}
