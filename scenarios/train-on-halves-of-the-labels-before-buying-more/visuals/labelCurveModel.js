// The lesson's animation, without a DOM: the same parts, gained_once, and
// gains as solution.py (and the enough of the practice answer), run on the
// same runs (python/fixtures/runs.json), recorded as a trace, laid out on a
// reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which the
// Python suite derives from the real functions, so the picture cannot drift.
import { clamp01, ramp, ease, away, ringsFor, drawRings, CLOSE_IN } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// parts: a list cut into `count` equal parts, in order; what is left over at the end is not used.
export function parts(items, count) {
  if (count < 1 || count > items.length) throw new RangeError(`${items.length} items cannot be cut into ${count} parts`);
  const size = Math.floor(items.length / count);
  const out = [];
  for (let start = 0; start < size * count; start += size) out.push(items.slice(start, start + size));
  return out;
}

export const percent = (right, gold) => 100 * right / gold;
export const mean = (values) => values.reduce((sum, value) => sum + value, 0) / values.length;
const inOrder = (runs) => [...runs].sort((one, other) => one[0] - other[0]);

// gained_once: what shipped, the gain of the last doubling in points, from one run of the largest size and the first
// run of the size before.
export function gainedOnce(runs, gold) {
  const sorted = inOrder(runs);
  return percent(sorted[sorted.length - 1][1][0] - sorted[sorted.length - 2][1][0], gold);
}

// gains: for each doubling the size before, the size after, and the points gained, from the mean of all the runs of
// each size.
export function gains(runs, gold) {
  const sorted = inOrder(runs);
  const out = [];
  for (let place = 0; place + 1 < sorted.length; place += 1) {
    const [small, before] = sorted[place];
    const [large, after] = sorted[place + 1];
    out.push([small, large, percent(mean(after) - mean(before), gold)]);
  }
  return out;
}

// enough, from the practice answer: the size before the first doubling that gained less than `least` points; null
// when every doubling gained at least that.
export function enough(runs, gold, least) {
  for (const [small, , gain] of gains(runs, gold)) if (gain < least) return small;
  return null;
}

export function buildTrace(data) {
  const { runs, gold, least, tickets, practice } = data;
  const sorted = inOrder(runs);
  const steps = gains(runs, gold);
  const once = gainedOnce(runs, gold);
  return { gold, least,
    rows: sorted.map(([size, scores]) => ({ size, runs: scores, low: percent(Math.min(...scores), gold), mean: percent(mean(scores), gold), high: percent(Math.max(...scores), gold) })),
    steps, once, onceFrom: percent(sorted[sorted.length - 2][1][0], gold), onceTo: percent(sorted[sorted.length - 1][1][0], gold), shippedBuys: once >= least, ruleBuys: steps[steps.length - 1][2] >= least,
    cut: [2, 4].map((count) => [count, parts(tickets, count)]),
    practice: { least: practice.least, enough: enough(runs, gold, practice.least), atTheBar: enough(runs, gold, least), shipped: sorted[sorted.length - 1][0] } };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The runs of every part, how
// far the runs of one size lie apart, what shipped, the mean of each size,
// the gain of each doubling, the two results, and the practice variation.
const DURATION = { runs: 4.4, spread: 4.2, shipped: 4.4, means: 4.4, gains: 4.4, totals: 4.2, practice: 4.4 };
export const one = (value) => value.toFixed(1);
export const signed = (value) => `${value < 0 ? '-' : '+'}${Math.abs(value).toFixed(1)}`;
const listOf = (words) => (words.length > 1 ? `${words.slice(0, -1).join(', ')}, and ${words[words.length - 1]}` : words.join(''));

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { rows, steps, practice } = trace;
  const whole = rows[rows.length - 1];
  const half = rows[rows.length - 2];
  const last = steps[steps.length - 1];
  const count = rows.reduce((sum, row) => sum + row.runs.length, 0);
  push('runs', `The ${whole.size} labels that were bought, cut into equal parts: ${listOf(rows.map((row) => `${row.runs.length} of ${row.size}`))}. A student is trained on every part, and each dot is one student, scored on the same ${trace.gold} gold tickets.`);
  push('spread', `Students of one size do not score the same: ${one(rows[0].high - rows[0].low)} points lie between the lowest and the highest with ${rows[0].size} labels, and ${one(half.high - half.low)} between the two halves. One run is one draw.`);
  push('shipped', `As shipped: one run of each. The student of the first half had ${one(trace.onceFrom)}%, and the one with all labels ${one(trace.onceTo)}%: ${signed(trace.once)} points, ${trace.shippedBuys ? 'at least' : 'under'} the bar of ${one(trace.least)}. The plan to buy more was ${trace.shippedBuys ? 'kept' : 'dropped'}.`);
  push('means', `By the rule, the mean of the runs of one size is one point of the curve: ${listOf(rows.map((row) => `${one(row.mean)}%`))}.`);
  push('gains', `Each step is what a doubling gained: ${listOf(steps.map((step) => signed(step[2])))} points. The last one is ${trace.ruleBuys ? 'at least' : 'under'} the bar of ${one(trace.least)}: ${trace.ruleBuys ? `buy the next ${whole.size} labels` : 'stop'}.`);
  push('totals', `The same ${count} runs, read two ways: as shipped ${signed(trace.once)} points and ${trace.shippedBuys ? 'buy' : 'stop'}, by the rule ${signed(last[2])} points and ${trace.ruleBuys ? 'buy' : 'stop'}. The first half was one draw of two: the other half had ${one(percent(half.runs[half.runs.length - 1], trace.gold))}%.`);
  push('practice', practice.enough === null
    ? `Practice variation: looking back, how many labels were enough? With a bar of ${one(practice.least)} points, every doubling was worth its price.`
    : `Practice variation: looking back, how many labels were enough? With a bar of ${one(practice.least)} points, the doubling after ${practice.enough} was not worth its price: ${practice.enough} labels were enough.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

// How long a part takes to come into its place.
export const COME = 0.4;

// The drawable state at `elapsed` seconds: how much of each part is drawn, and the caption.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf(kind) ? 1 : (beatIndex === indexOf(kind) ? ramp(local, from, duration) : 0));
  // Rings close on how far apart the runs lie with the fewest labels and with the halves, once that has come; on the gain
  // as shipped, once it has come; and on the gain of the last doubling by the rule, once it has come. A ring stands 3 px
  // around its text, at 6.3 px a character.
  const [rings, ring] = ringsFor(beat.kind, local), { rows, steps } = trace, y = (value) => yOf(trace, value), n = rows.length, half = n - 2;
  const around = (x, base, text, center) => ({ box: [x - (center ? 3.15 * text.length : 0) - 3, base - 11, 6.3 * text.length + 6, 14] });
  new Set([0, half]).forEach((index) => rows[index].runs.length > 1 && ring(around(xOf(index), y(rows[index].low) + 17, `${one(rows[index].high - rows[index].low)} apart`, true), INK, 'spread', 1.1));
  const from = [dotX(half, 0, rows[half].runs.length), y(trace.onceFrom)], to = [dotX(half + 1, 0, rows[half + 1].runs.length), y(trace.onceTo)];
  ring(around((from[0] + to[0]) / 2, Math.min(from[1], to[1]) - 9, signed(trace.once), true), RED, 'shipped', 2.8);
  ring(around(X_GAINED, TABLE_TOP + steps.length * TABLE_ROW, signed(steps[steps.length - 1][2]), false), GREEN, 'gains', 3.2);
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace,
    // For how many sizes the runs are shown, from the smallest.
    sizes: state('runs', 0.4, 3.0) * trace.rows.length,
    // How far the runs of one size lie apart.
    spread: state('spread', 0.5, 0.6),
    // As shipped: how much of the line from the first half to the whole is drawn, and then its number.
    once: state('shipped', 0.5, 1.6),
    onceLabel: state('shipped', 2.3, 0.5),
    // By the rule: for how many sizes the mean is shown, and then for how many doublings the gain.
    means: state('means', 0.4, 2.8) * trace.rows.length,
    gains: state('gains', 0.4, 2.4) * trace.steps.length,
    shippedLine: state('totals', 0.5, 0.5),
    ruleLine: state('totals', 1.4, 0.5),
    practiceLine: state('practice', 0.6, 0.5),
    // In motion: how far each part of the labels and its student have come, the parts of a size one after another over the
    // share of the first step in which the picture at rest fades that size in; how far each mean has come from the moment at
    // which the picture at rest draws it, and each gain; and the rings.
    motion: { runs: rows.map((row, index) => row.runs.map((score, place) => state('runs', 0.4 + 3.0 * (index + place / row.runs.length) / n, COME))),
      means: rows.map((row, index) => state('means', 0.4 + 2.8 * (index + 1) / n, COME)), gains: steps.map((step, index) => state('gains', 0.4 + 2.4 * (index + 1) / steps.length, COME)), rings },
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', TRACK = '#33405c';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
// The plot: one column for each size, a doubling apart, and the accuracy upward.
export const PLOT = { left: 96, right: 616, top: 84, bottom: 330 };
export const X_FIRST = 150, X_STEP = 140, DOT_STEP = 9, DOT = 3, HALF_TICK = 44, X_NOTE = 28, X_TABLE = 640, X_MEAN = 710, X_GAINED = 776, TABLE_TOP = 118, TABLE_ROW = 22;
export const xOf = (index) => X_FIRST + index * X_STEP;
// The accuracy axis: from a point under the lowest run to a point over the highest one, in whole points.
export const axisOf = (trace) => [Math.floor(Math.min(...trace.rows.map((row) => row.low))) - 1, Math.ceil(Math.max(...trace.rows.map((row) => row.high))) + 1];
export const yOf = (trace, value) => { const [low, high] = axisOf(trace); return PLOT.bottom - (value - low) * (PLOT.bottom - PLOT.top) / (high - low); };
// Where the dot of one run stands: the runs of a size side by side, in the order of their parts.
export const dotX = (index, place, count) => xOf(index) + (place - (count - 1) / 2) * DOT_STEP;

function label(ctx, text, x, y, color = DIM, size = 10.5, align = 'left') {
  ctx.font = `${size}px ${MONO}`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function line(ctx, x1, y1, x2, y2, color, width = 1) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function dot(ctx, x, y, color, radius = DOT) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
}

export function drawScene(ctx, scene) {
  ctx.globalAlpha = 1;
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = 'alphabetic';
  // In motion a text that fades in rises into its place as it does.
  const m = scene.motion;
  const say = (alpha, text, x, y, color, size = 10.5, align = 'left') => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    label(ctx, text, x, y + (m ? away(alpha) : 0), color, size, align);
    ctx.globalAlpha = 1;
  };
  const { trace } = scene;
  const { rows, steps, practice } = trace;
  const y = (value) => yOf(trace, value);
  const [low, high] = axisOf(trace);
  const whole = rows[rows.length - 1];
  const half = rows[rows.length - 2];
  label(ctx, 'should more labels be bought? one run of each size, or the mean of every part', X_NOTE, 30, INK, 13);
  label(ctx, 'a dot is one student, trained on one part of the labels; a step to the right is a doubling of the labels', X_NOTE, 50, DIM);

  // The accuracy axis: a line and a number for every second point.
  for (let value = low + (low % 2 === 0 ? 2 : 1); value < high; value += 2) {
    line(ctx, PLOT.left, y(value), PLOT.right, y(value), TRACK);
    label(ctx, `${value}%`, PLOT.left - 8, y(value) + 4, DIM, 10.5, 'right');
  }

  rows.forEach((row, index) => {
    const appear = clamp01(scene.sizes - index);
    if (appear <= 0) return;
    const count = row.runs.length;
    // The cut: the labels as a bar, in as many parts as this size has runs; and the runs, one dot for each student. In motion
    // each part and its student fade and rise into their place one after another, and the name of the cut comes with the first.
    const part = (place) => (m ? m.runs[index][place] : appear);
    const cell = (2 * HALF_TICK - 2 * (count - 1)) / count;
    row.runs.forEach((score, place) => {
      const a = part(place), dy = m ? away(a) : 0;
      if (a <= 0) return;
      ctx.globalAlpha = a;
      ctx.fillStyle = TRACK; ctx.fillRect(xOf(index) - HALF_TICK + place * (cell + 2), 340 + dy, cell, 7);
      dot(ctx, dotX(index, place, count), y(percent(score, trace.gold)) + dy, DIM);
    });
    ctx.globalAlpha = 1;
    say(part(0), `${count} ${count === 1 ? 'part' : 'parts'} of ${row.size}`, xOf(index), 364, DIM, 10.5, 'center');
    // How far the runs of this size lie apart: a bracket at the left of the dots, which in motion grows down from the highest
    // run, and the distance under them.
    if (scene.spread > 0 && count > 1) {
      const s = scene.spread, x = dotX(index, 0, count) - 9, end = m ? y(row.high) + (y(row.low) - y(row.high)) * ease(s) : y(row.low);
      ctx.globalAlpha = s;
      line(ctx, x, y(row.high), x, end, DIM);
      line(ctx, x, y(row.high), x + 4, y(row.high), DIM);
      line(ctx, x, end, x + 4, end, DIM);
      ctx.globalAlpha = 1;
      say(s, `${one(row.high - row.low)} apart`, xOf(index), y(row.low) + 17, DIM, 10.5, 'center');
    }
  });

  // As shipped: a line from the first run of the half to the run of the whole, the two parts in red, and the gain.
  if (scene.once > 0) {
    const from = [dotX(rows.length - 2, 0, half.runs.length), y(trace.onceFrom)];
    const to = [dotX(rows.length - 1, 0, whole.runs.length), y(trace.onceTo)];
    // In motion the line and the red part of the half grow with the ease of their step.
    const o = m ? ease(scene.once) : scene.once;
    line(ctx, from[0], from[1], from[0] + (to[0] - from[0]) * o, from[1] + (to[1] - from[1]) * o, RED, 1.5);
    dot(ctx, from[0], from[1], RED, DOT + 1);
    if (scene.once >= 1) dot(ctx, to[0], to[1], RED, DOT + 1);
    const cell = (2 * HALF_TICK - 2 * (half.runs.length - 1)) / half.runs.length;
    ctx.fillStyle = RED;
    ctx.fillRect(xOf(rows.length - 2) - HALF_TICK, 349, cell * (m ? o : 1), 2);
    if (scene.once >= 1) ctx.fillRect(xOf(rows.length - 1) - HALF_TICK, 349, 2 * HALF_TICK, 2);
    say(scene.onceLabel, signed(trace.once), (from[0] + to[0]) / 2, Math.min(from[1], to[1]) - 9, RED, 10.5, 'center');
    say(scene.onceLabel, `as shipped: ${one(trace.onceFrom)} to ${one(trace.onceTo)}: ${signed(trace.once)}`, X_TABLE, TABLE_TOP + (rows.length + 1) * TABLE_ROW, RED);
  }

  // By the rule: the mean of each size as a bar across its dots, the curve through the means, and the gains.
  label(ctx, 'labels', X_TABLE, TABLE_TOP - TABLE_ROW, DIM);
  label(ctx, 'mean', X_MEAN, TABLE_TOP - TABLE_ROW, DIM);
  label(ctx, 'gained', X_GAINED, TABLE_TOP - TABLE_ROW, DIM);
  label(ctx, `the bar: ${one(trace.least)} points`, X_TABLE, TABLE_TOP + (rows.length + 2) * TABLE_ROW, DIM);
  rows.forEach((row, index) => {
    label(ctx, String(row.size), X_TABLE, TABLE_TOP + index * TABLE_ROW, clamp01(scene.sizes - index) > 0 ? INK : DIM);
    if (scene.means < index + 1 - 1e-9) return;
    // In motion a mean grows from its middle, the curve grows on to it from the mean before, and its number rises in.
    const g = m ? m.means[index] : 1, e = ease(g), on = (start, end) => (m ? start + (end - start) * e : end);
    line(ctx, xOf(index) - HALF_TICK * e, y(row.mean), xOf(index) + HALF_TICK * e, y(row.mean), GREEN, 2);
    if (index > 0) line(ctx, xOf(index - 1), y(rows[index - 1].mean), on(xOf(index - 1), xOf(index)), on(y(rows[index - 1].mean), y(row.mean)), GREEN, 1.5);
    say(g, one(row.mean), X_MEAN, TABLE_TOP + index * TABLE_ROW, GREEN);
  });
  steps.forEach(([, , gain], index) => {
    if (scene.gains < index + 1 - 1e-9) return;
    const middle = (y(rows[index].mean) + y(rows[index + 1].mean)) / 2, g = m ? m.gains[index] : 1;
    say(g, signed(gain), xOf(index) + X_STEP / 2, middle + 17, GREEN, 10.5, 'center');
    say(g, signed(gain), X_GAINED, TABLE_TOP + (index + 1) * TABLE_ROW, GREEN);
  });

  const last = steps[steps.length - 1];
  say(scene.shippedLine, `as shipped: one run of ${whole.size} after one run of ${half.size}: ${signed(trace.once)} points, ${trace.shippedBuys ? 'at least' : 'under'} the bar: ${trace.shippedBuys ? 'buy more' : 'stop'}`, X_NOTE, 386, RED);
  say(scene.ruleLine, `by the rule: the mean of each size: ${signed(last[2])} points, ${trace.ruleBuys ? 'at least' : 'under'} the bar: ${trace.ruleBuys ? `buy the next ${whole.size} labels` : 'stop'}`, X_NOTE, 404, GREEN);
  say(scene.practiceLine, practice.enough === null ? `practice: looking back with a bar of ${one(practice.least)} points, every doubling was worth its price`
    : `practice: looking back with a bar of ${one(practice.least)} points, ${practice.enough} labels were enough`, X_NOTE, 422, AMBER);
  // The practice variation: a frame around the size that was enough.
  if (scene.practiceLine > 0 && practice.enough !== null) {
    const index = rows.findIndex((row) => row.size === practice.enough);
    if (index >= 0) {
      ctx.globalAlpha = scene.practiceLine;
      ctx.strokeStyle = AMBER;
      ctx.lineWidth = 1;
      // In motion the frame closes in on the size as it fades in.
      const out = m ? CLOSE_IN * (1 - ease(scene.practiceLine)) : 0;
      ctx.strokeRect(xOf(index) - HALF_TICK - 6 - out, 336 - out, 2 * HALF_TICK + 12 + 2 * out, 34 + 2 * out);
      ctx.globalAlpha = 1;
    }
  }
  if (m) drawRings(ctx, m.rings, (each) => each.box);

  // The key.
  let x = X_NOTE;
  dot(ctx, x + 4, 447, DIM);
  label(ctx, 'one run', x + 14, 451);
  x += 90;
  line(ctx, x, 447, x + 18, 447, GREEN, 2);
  label(ctx, 'the mean of the runs of one size', x + 26, 451);
  x += 252;
  line(ctx, x, 447, x + 18, 447, RED, 1.5);
  label(ctx, 'as shipped: one run after one run', x + 26, 451);
  x += 256;
  ctx.strokeStyle = AMBER; ctx.lineWidth = 1; ctx.strokeRect(x, 441, 14, 12);
  label(ctx, 'practice: enough', x + 22, 451);
  ctx.globalAlpha = 1;
}
