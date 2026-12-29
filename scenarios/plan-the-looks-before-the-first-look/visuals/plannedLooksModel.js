// The lesson's animation, without a DOM: the same apart, bound_for,
// first_beyond, and better as solution.py (and both versions of bounds of the
// practice variation), run on the same looks (python/fixtures/looks.json),
// recorded as a trace, laid out on a reading-pace timeline, and turned into
// a drawable scene for any moment. Tests compare the trace with
// python/fixtures/expected-trace.json, which the Python suite derives from
// the real functions, so the picture cannot drift.
import { ramp, ease, lerp, away } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// apart: how far apart the prompts are, in units of what chance alone does.
export const apart = (onlyA, onlyB) => (onlyA + onlyB === 0 ? 0 : (onlyB - onlyA) / Math.sqrt(onlyA + onlyB));
// A sum of powers of r with the given factors, the highest power first.
const powers = (factors, r) => factors.reduce((sum, factor) => sum * r + factor, 0);
// The value that a normal number stays under with the chance p: what statistics.NormalDist().inv_cdf gives in
// Python, by the same formulas (Wichura, algorithm AS 241). One formula serves the middle of the bell, one its
// sides, and one its far ends.
const MIDDLE = [[2509.0809287301226727, 33430.575583588128105, 67265.770927008700853, 45921.953931549871457, 13731.693765509461125, 1971.5909503065514427, 133.14166789178437745, 3.387132872796366608],
  [5226.495278852854561, 28729.085735721942674, 39307.89580009271061, 21213.794301586595867, 5394.1960214247511077, 687.1870074920579083, 42.313330701600911252, 1]];
const SIDES = [[7.7454501427834140764e-4, 0.0227238449892691845833, 0.24178072517745061177, 1.27045825245236838258, 3.64784832476320460504, 5.7694972214606914055, 4.6303378461565452959, 1.42343711074968357734],
  [1.05075007164441684324e-9, 5.475938084995344946e-4, 0.0151986665636164571966, 0.14810397642748007459, 0.68976733498510000455, 1.6763848301838038494, 2.05319162663775882187, 1]];
const ENDS = [[2.01033439929228813265e-7, 2.71155556874348757815e-5, 0.0012426609473880784386, 0.026532189526576123093, 0.29656057182850489123, 1.7848265399172913358, 5.4637849111641143699, 6.6579046435011037772],
  [2.04426310338993978564e-15, 1.4215117583164458887e-7, 1.8463183175100546818e-5, 7.868691311456132591e-4, 0.0148753612908506148525, 0.13692988092273580531, 0.59983220655588793769, 1]];
export function inverseNormal(p) {
  if (!(p > 0 && p < 1)) throw new Error('p must be in the range 0.0 < p < 1.0');
  const q = p - 0.5;
  if (Math.abs(q) <= 0.425) return powers(MIDDLE[0], 0.180625 - q * q) * q / powers(MIDDLE[1], 0.180625 - q * q);
  const r = Math.sqrt(-Math.log(q <= 0 ? p : 1 - p));
  const x = r <= 5 ? powers(SIDES[0], r - 1.6) / powers(SIDES[1], r - 1.6) : powers(ENDS[0], r - 5) / powers(ENDS[1], r - 5);
  return q < 0 ? -x : x;
}
// bound_for: the bound for each of several looks that share one chance of a false alarm.
export const boundFor = (looks, alarm) => {
  if (looks === 0) throw new Error('division by zero');
  return inverseNormal(1 - alarm / (2 * looks));
};
// first_beyond: the first look that is at least as far apart as its bound. `bounds` is one bound for every look,
// or a list with a bound for each look; no look comes back as null.
export function firstBeyond(looks, bounds) {
  const count = Array.isArray(bounds) ? bounds.length : looks.length;
  for (let place = 0; place < count; place += 1) {
    const [tickets, onlyA, onlyB] = looks[place];
    const distance = apart(onlyA, onlyB);
    if (Math.abs(distance) >= (Array.isArray(bounds) ? bounds[place] : bounds)) return { look: place + 1, tickets, apart: distance, better: distance > 0 ? 'B' : 'A' };
  }
  return null;
}
// bounds of the practice variation: as the file ships the same share of the chance for every look; in the answer a
// share in proportion to the number of the look.
export function boundsOf(count, alarm, how) {
  const parts = count * (count + 1) / 2;
  return Array.from({ length: count }, (unused, place) => inverseNormal(1 - (how === 'shipped' ? alarm / count : alarm * (place + 1) / parts) / 2));
}
const six = (number) => Math.round(number * 1e6) / 1e6;
const rounded = (found) => (found ? { ...found, apart: six(found.apart) } : null);

export function buildTrace(data) {
  const { alarm, looks } = data;
  const one = boundFor(1, alarm), shared = boundFor(looks.length, alarm);
  const practice = (how) => { const planned = boundsOf(data.practice.length, alarm, how); return { bounds: planned.map(six), found: rounded(firstBeyond(data.practice, planned)) }; };
  return { alarm, looks: looks.map(([tickets, onlyA, onlyB]) => ({ tickets, onlyA, onlyB, apart: six(apart(onlyA, onlyB)) })), one: six(one), shared: six(shared),
    shipped: rounded(firstBeyond(looks, one)), rule: rounded(firstBeyond(looks, shared)),
    practice: { looks: data.practice.map(([tickets, onlyA, onlyB]) => ({ tickets, apart: six(apart(onlyA, onlyB)) })), shipped: practice('shipped'), answer: practice('answer') } };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The bound for one look, the looks up to the one that ends the
// evaluation as shipped, the stop, the shared bound, the looks that follow, the last look, and the practice variation.
const DURATION = { start: 4.2, looks: 4.4, stop: 4.2, rule: 4.2, run: 4.4, end: 4.2, practice: 4.4 };
export const several = (count, single, many) => (count === 1 ? `1 ${single}` : `${count} ${many}`);
export const two = (number) => number.toFixed(2);
// The look that first_beyond found, in a few words.
export const where = (found) => (found ? `look ${found.look}, at ${two(found.apart)}` : 'no look');
// A look that first_beyond found, in words.
export const told = (found) => `look ${found.look}, after ${several(found.tickets, 'ticket', 'tickets')}, is at ${two(found.apart)}`;

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { looks, shipped, rule, practice } = trace;
  const count = looks.length, last = looks[count - 1];
  const chance = Math.round(1 / trace.alarm);
  // The looks come at even steps when look n comes after n times the tickets of the first look.
  const even = looks.every((look, place) => look.tickets === (place + 1) * looks[0].tickets);
  const planned = practice.answer.bounds;
  push('start', `Orbit compares a new prompt, B, with the one in use, A, on tickets that are graded as they come in. A difference further out than ${two(trace.one)} is called real: of equal prompts, chance alone gets that far once in ${chance} at one look.`);
  push('looks', `The team looks at the result ${several(count, 'time', 'times')}${count > 1 && even ? `, every ${several(looks[0].tickets, 'ticket', 'tickets')}` : ''}, and as shipped the first look beyond the bound ends the evaluation.`);
  push('stop', shipped
    ? `Here ${told(shipped)}: prompt ${shipped.better} ships${shipped.look < count ? `, and the ${several(count - shipped.look, 'look', 'looks')} after it ${count - shipped.look === 1 ? 'is' : 'are'} never taken` : ''}. But every look was one more chance to get that far.`
    : 'Here no look is beyond the bound for one look, so nothing ships. But every look was one more chance to get that far.');
  push('rule', `With the rule the ${several(count, 'look shares', 'looks share')} the one chance in ${chance}, which gives each look the bound ${two(trace.shared)}.`);
  push('run', rule
    ? `Here ${told(rule)}, which is beyond the shared bound: prompt ${rule.better} is called better, with the chance of a false alarm that was planned.`
    : `No look is beyond it, so the evaluation runs to its end${shipped && shipped.look < count ? `: the ${several(count - shipped.look, 'look', 'looks')} that ${count - shipped.look === 1 ? 'was' : 'were'} never taken as shipped ${count - shipped.look === 1 ? 'is' : 'are'} taken now` : ''}.`);
  push('end', rule
    ? `The evaluation ends there, after ${several(rule.tickets, 'ticket', 'tickets')}${rule.look < count ? `, and the ${several(count - rule.look, 'look', 'looks')} after it ${count - rule.look === 1 ? 'is' : 'are'} not needed` : ''}.`
    : `At the last look, after ${several(last.tickets, 'ticket', 'tickets')}, the prompts are ${two(last.apart)} apart: no prompt is called better.${shipped ? (shipped.look === 1 ? ' What shipped was the first look alone.' : ` What shipped was the best of ${shipped.look} looks.`) : ''}`);
  const going = planned.length > 1 ? `The bounds go down from ${two(planned[0])} to ${two(planned[planned.length - 1])}`
    : (planned.length === 1 ? `Here the one look has the whole chance and the bound ${two(planned[0])}` : 'Here there is no look and no bound');
  push('practice', `Practice variation, on another evaluation: a share that grows with the number of the look. ${going}, and ${practice.answer.found ? told(practice.answer.found) : 'no look is beyond its bound'}.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

// The motion: how far a text rises into its place, the shared value of every lesson figure; and in seconds how long
// a part takes to come, the longest a look glides, and how long a bound of the practice moves.
export { DROP } from '../../../src/viz/lessonMotion.js';
export const COME = 0.4, GLIDE = 0.6, SLIDE = 0.5;

// The drawable state at `elapsed` seconds: which parts are there, how much of each fading part is drawn, and the
// caption. No more looks are drawn than the picture has room for.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf(kind) ? 1 : (beatIndex === indexOf(kind) ? ramp(local, from, duration) : 0));
  // A part that is there or is not: from a moment of its beat on.
  const since = (kind, from) => beatIndex > indexOf(kind) || (beatIndex === indexOf(kind) && local >= from);
  const count = Math.min(trace.looks.length, CHART.most);
  // As shipped the looks are taken up to the one that ends the evaluation. With the rule the evaluation runs on,
  // to its end or to the first look beyond the shared bound, which is never an earlier one.
  const first = trace.shipped ? Math.min(trace.shipped.look, count) : count;
  const until = trace.rule ? Math.min(trace.rule.look, count) : count;
  // The motion, all of it on the way to the picture that the fields below describe. The k-th of `length` parts comes
  // `span` seconds times k / length after the first and takes `duration` seconds. A look comes at its turn, as in the
  // fields, and glides from the look before it (the first from the line of nothing) to its place until the next one
  // comes, but no longer than GLIDE; a bound grows from the left; the square that ends the evaluation grows; and each
  // bound of the practice moves from the bound the file ships for every look to its own.
  const each = (kind, from, span, length, duration) => Array.from({ length }, (_, k) => state(kind, from + span * k / length, duration));
  const walk = (kind, length) => each(kind, 0.4, 2.4, length, Math.min(GLIDE, 2.4 / length));
  const bounds = Math.min(trace.practice.answer.bounds.length, CHART.most);
  const motion = { looks: [...walk('looks', first), ...walk('run', until - first)], one: state('start', 0.5, COME), stop: state('stop', 0.5, COME), shared: state('rule', 0.5, COME),
    last: state('end', 0.5, COME), bounds: each('practice', 0.9, 1.5, bounds, SLIDE) };
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace, motion,
    // The bound for one look.
    one: since('start', 0.5),
    // The looks as shipped, one after another, and then the stop.
    seen: Math.ceil(state('looks', 0.4, 2.4) * first) + Math.ceil(state('run', 0.4, 2.4) * (until - first)),
    stop: since('stop', 0.5),
    shippedLine: state('stop', 2.4, 0.5),
    // The shared bound.
    shared: since('rule', 0.5),
    // The last look, and the result of the rule.
    last: since('end', 0.5),
    ruleLine: state('end', 2.4, 0.5),
    practice: state('practice', 0.4, 0.5),
    practiceLine: state('practice', 2.6, 0.5),
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', TRACK = '#33405c';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
// A chart: a square for each look, from left to right, as high as the prompts are apart. A line stands at
// nothing, a red line at the bound for one look, and a green line at the bound that the looks share. Under the
// line of nothing stand the tickets of each look.
export const X_NOTE = 28;
export const CHART = { left: 120, right: 850, first: 170, pitch: 70, zero: 290, unit: 62, top: 3.5, low: -0.5, square: 9, most: 10, tickets: 338 };
export const xOfLook = (place) => CHART.first + place * CHART.pitch;
// The height of a distance on the chart, which is cut off above and below.
export const yOf = (distance) => Math.round(CHART.zero - Math.max(CHART.low, Math.min(CHART.top, distance)) * CHART.unit);

function label_(ctx, text, x, y, color = DIM, size = 10.5, align = 'left') {
  ctx.font = `${size}px ${MONO}`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

export function drawScene(ctx, scene) {
  ctx.globalAlpha = 1;
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = 'alphabetic';
  const m = scene.motion;
  // A text that fades in, and in motion rises into its place as it does; and how far a part of the motion has come,
  // which at rest is all the way.
  const say = (alpha, text, x, y, color, align) => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    label_(ctx, text, x, y + (m ? away(alpha) : 0), color, 10.5, align);
    ctx.globalAlpha = 1;
  };
  const done = (part) => (m ? part : 1);
  const bar = (x, y, wide, high, color) => { ctx.fillStyle = color; ctx.fillRect(x, y, wide, high); };
  const { trace } = scene;
  const { looks, shipped, rule, practice } = trace;
  const drawn = looks.slice(0, CHART.most);
  // The number of the look that ends the evaluation as shipped, or nothing if no look on the chart does.
  const stopAt = shipped !== null && shipped.look <= drawn.length ? shipped.look : 0;
  const more = drawn.length < looks.length ? ` (the first ${drawn.length} of ${looks.length} looks)` : '';
  label_(ctx, `${several(looks.length, 'look', 'looks')}: as shipped ${shipped ? `look ${shipped.look} ends it at ${two(shipped.apart)}` : 'no look ends it'}; with a shared bound of ${two(trace.shared)} ${rule ? `look ${rule.look} does` : 'no look does'}`,
    X_NOTE, 30, INK, 13);
  label_(ctx, `a square for each look: how far apart the two prompts are, in units of what chance alone does${more}`, X_NOTE, 50, DIM);

  // The line of nothing.
  bar(CHART.left, CHART.zero, CHART.right - CHART.left, 1, TRACK);
  label_(ctx, '0', CHART.left - 14, CHART.zero + 4, DIM);
  // The bounds: for one look, and shared.
  if (scene.one) {
    bar(CHART.left, yOf(trace.one), (CHART.right - CHART.left) * ease(done(m?.one)), 2, RED);
    say(done(m?.one), `${two(trace.one)}, the bound for one look`, CHART.right - 4, yOf(trace.one) - 5, RED, 'right');
  }
  if (scene.shared) {
    // Where the two bounds are one line or nearly, as for a single look, the label of the shared bound stands under it.
    bar(CHART.left, yOf(trace.shared), (CHART.right - CHART.left) * ease(done(m?.shared)), 2, GREEN);
    say(done(m?.shared), `${two(trace.shared)}, the bound for each of ${several(looks.length, 'look', 'looks')}`, CHART.right - 4, yOf(trace.shared) + (yOf(trace.one) - yOf(trace.shared) < 12 ? 14 : -5), GREEN, 'right');
  }
  // The practice variation: a bound of its own for every look, lower from look to look.
  // In motion each fades in at the bound that the file ships for every look and moves to its own.
  if (scene.practice > 0) practice.answer.bounds.slice(0, CHART.most).forEach((bound, place) => {
    ctx.globalAlpha = done(scene.practice);
    bar(xOfLook(place) - 12, lerp(yOf(practice.shipped.bounds[place]), yOf(bound), ease(done(m?.bounds[place]))), 24, 2, AMBER);
    ctx.globalAlpha = 1;
  });
  // The looks: a square as high as the prompts are apart, and under the line the tickets so far.
  // In motion a look glides from the one before it, the first from the line of nothing, and its tickets rise in.
  drawn.slice(0, scene.seen).forEach((look, place) => {
    const ends = scene.stop && stopAt === place + 1;
    const side = ends ? CHART.square + 4 * ease(done(m?.stop)) : CHART.square;
    const come = done(m?.looks[place]), x = lerp(xOfLook(Math.max(place - 1, 0)), xOfLook(place), ease(come)), y = lerp(place ? yOf(drawn[place - 1].apart) : CHART.zero, yOf(look.apart), ease(come));
    bar(x - (side - 1) / 2, y - (side - 1) / 2, side, side, ends ? RED : INK);
    say(come, String(look.tickets), xOfLook(place), CHART.tickets, DIM, 'center');
  });
  if (scene.seen > 0) label_(ctx, 'tickets', CHART.left - 14, CHART.tickets, DIM, 10.5, 'right');
  // The look that ends the evaluation as shipped. And the last look, when the rule runs to it and it is not that
  // look or the one after it, where the two labels would meet.
  if (scene.stop && stopAt > 0) say(done(m?.stop), `look ${stopAt}: ${two(shipped.apart)}`, xOfLook(stopAt - 1), yOf(shipped.apart) - 12, RED, 'center');
  if (scene.last && rule === null && !(stopAt > 0 && stopAt >= drawn.length - 1)) {
    say(done(m?.last), `look ${drawn.length}: ${two(drawn[drawn.length - 1].apart)}`, xOfLook(drawn.length - 1), yOf(drawn[drawn.length - 1].apart) - 12, INK, 'center');
  }

  // The practice variation.
  say(scene.practice, 'practice: a share of the chance that grows with the number of the look, and a bound that goes down', X_NOTE, 364, AMBER);

  say(scene.shippedLine, `as shipped: ${shipped ? `${told(shipped)}, and prompt ${shipped.better} ships` : 'no look is beyond the bound for one look, and nothing ships'}`, X_NOTE, 386, RED);
  say(scene.ruleLine, `with the rule: the bound for each look is ${two(trace.shared)}, and ${rule ? `${told(rule)}: prompt ${rule.better} is called better` : 'no look is beyond it: no prompt is called better'}`, X_NOTE, 404, GREEN);
  say(scene.practiceLine, `practice, on another evaluation: with a bound for each look it ends at ${where(practice.answer.found)}; with one bound, at ${where(practice.shipped.found)}`, X_NOTE, 422, AMBER);

  // The key.
  bar(29, 442, 9, 9, INK);
  label_(ctx, 'a look', 46, 451);
  bar(110, 446, 18, 2, RED);
  label_(ctx, 'the bound for one look, as shipped', 135, 451);
  bar(400, 446, 18, 2, GREEN);
  label_(ctx, 'the bound that the looks share', 425, 451);
  bar(778, 446, 18, 2, AMBER);
  label_(ctx, 'practice', 803, 451);
}
