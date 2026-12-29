// The lesson's animation, without a DOM: the same over_limit, is_bad,
// first_bad, and last_good as solution.py (and the best of the practice answer
// and of the practice file as shipped), run on the same losses
// (python/fixtures/losses.json), recorded as a trace, laid out on a
// reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which the
// Python suite derives from the real functions, so the picture cannot drift.
// JSON has no NaN, so the fixtures write it as the text "nan".

import { clamp01, ramp, ease, got, away, ringsFor, drawRings, CLOSE_IN } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

const number = (value) => (value === 'nan' ? NaN : value);
const text = (value) => (Number.isNaN(value) ? 'nan' : value);

// over_limit: what shipped, a loss is bad when it is over the limit.
export const overLimit = (loss, limit) => loss > limit;

// is_bad: a loss is bad when it is not a finite number, or when it is over the limit.
export const isBad = (loss, limit) => !Number.isFinite(loss) || loss > limit;

// first_bad: the first step with a bad loss, counted from 1, or null when no loss is bad.
export function firstBad(losses, limit, bad) {
  for (let index = 0; index < losses.length; index += 1) if (bad(losses[index], limit)) return index + 1;
  return null;
}

// last_good: the last step before the first bad loss, or null when there is no such step.
export function lastGood(losses, limit) {
  const stop = firstBad(losses, limit, isBad);
  const kept = stop === null ? losses.length : stop - 1;
  return kept > 0 ? kept : null;
}

// best, from the practice answer: the step with the lowest loss among the finite ones, the earlier of equal losses.
export function best(losses) {
  let found = null;
  losses.forEach((loss, index) => {
    if (Number.isFinite(loss) && (found === null || loss < losses[found - 1])) found = index + 1;
  });
  return found;
}

// best as the practice file ships: the step that min of Python gives, which keeps its first value
// unless a later one is lower, and nothing is lower than a NaN.
export function bestShipped(losses) {
  let place = 0;
  for (let index = 1; index < losses.length; index += 1) if (losses[index] < losses[place]) place = index;
  return place + 1;
}

export function buildTrace(data) {
  const losses = data.losses.map(number);
  const practice = data.practice.map(number);
  const { limit } = data;
  const nan = NaN;
  const stop = firstBad(losses, limit, isBad);
  const kept = lastGood(losses, limit);
  const found = best(practice);
  return { limit,
    rows: losses.map((loss, index) => ({ step: index + 1, loss: text(loss), shipped: overLimit(loss, limit) ? 'stop' : 'go on', ruled: isBad(loss, limit) ? 'stop' : 'go on' })),
    comparisons: { over: nan > limit, under: nan < limit, equal: nan === nan },
    stopShipped: firstBad(losses, limit, overLimit), stopRule: stop, kept, keptLoss: losses[kept - 1], wasted: losses.length - stop + 1,
    practice: { losses: practice.map(text), best: found, lowest: practice[found - 1], shipped: bestShipped(practice) } };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The losses that are numbers,
// the first loss that is not, the check that shipped, the rule, the
// checkpoint that is kept, the two results, and the practice variation.
const DURATION = { losses: 4.6, nan: 4.2, shipped: 4.8, rule: 4.4, kept: 4.0, totals: 4.2, practice: 4.4 };
const two = (value) => value.toFixed(2);

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const first = trace.stopRule;
  const { practice } = trace;
  const shippedLoss = practice.losses[practice.shipped - 1];
  push('losses', `${first - 1} steps of a fine tuning run. The loss falls from ${two(trace.rows[0].loss)} to ${two(trace.keptLoss)}, and both checks say: go on.`);
  push('nan', `At step ${first} a bad batch makes the loss nan, the float that stands for not a number. It has no place on the number line.`);
  push('shipped', `As shipped, the check asks whether the loss is over ${trace.limit}. For nan the answer is False, so the run goes on: ${trace.wasted} steps run on a loss that is not a number.`);
  push('rule', `The rule asks first whether the loss is a finite number. For nan the answer is no, so the run stops at step ${first}.`);
  push('kept', `The checkpoint of step ${trace.kept} is kept. Its loss, ${two(trace.keptLoss)}, is the last one that is a number.`);
  push('totals', `The same ${trace.rows.length} losses, two checks: as shipped the run ${trace.stopShipped === null ? 'never stops' : `stops at step ${trace.stopShipped}`}, and by the rule it stops at step ${first}.`);
  push('practice', `Practice variation: the lowest loss among the finite ones is ${two(practice.lowest)}, at step ${practice.best}. As shipped, min gives step ${practice.shipped}, whose loss is ${shippedLoss === 'nan' ? 'nan' : two(shippedLoss)}.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

// In motion a loss that is a number goes up from its step to its place on the line in GLIDE seconds.
export const GLIDE = 0.8;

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
  const good = trace.stopRule - 1;
  const rest = trace.rows.length - trace.stopRule;
  const numbers = state('losses', 0.4, 3.0) * good;
  const later = state('shipped', 1.6, 2.2) * rest;
  // In motion a ring closes on the first bad loss as the line that tells of nan comes, on the square of that step as
  // the check that shipped lets the run go on there, and on the square where the rule stops the run.
  const [rings, ring] = ringsFor(beat.kind, local);
  const at = stepX(trace.stopRule), bad = trace.rows[trace.stopRule - 1];
  if (bad.loss === 'nan') ring({ box: [at - 20, ROW_Y.loss - 12, 40, 16] }, VIOLET, 'nan', 1.2);
  if (bad.shipped === 'go on') ring({ box: [at - 6, ROW_Y.shipped - 10, 12, 12] }, RED, 'shipped', 1.0);
  ring({ box: [at - 6, ROW_Y.ruled - 10, 12, 12] }, GREEN, 'rule', 1.3);
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace,
    // How many steps are shown so far: the losses that are numbers, then the first that is not, then the steps that ran after it.
    shown: numbers + state('nan', 0.4, 0.4) + later,
    nanLine: state('nan', 1.2, 0.5),
    shippedAsk: state('shipped', 0.3, 0.5),
    // How many steps have their answer from the check that shipped.
    shippedShown: numbers + state('shipped', 1.0, 0.3) + later,
    ruleAsk: state('rule', 0.3, 0.5),
    stop: state('rule', 1.3, 0.4),
    notRun: state('rule', 2.2, 0.6),
    kept: state('kept', 0.5, 0.6),
    shippedLine: state('totals', 0.5, 0.5),
    ruleLine: state('totals', 1.4, 0.5),
    practiceLine: state('practice', 0.6, 0.5),
    finished,
    // In motion: each loss that is a number, from the moment at which the picture at rest takes its step in.
    motion: { rings, marks: Array.from({ length: good }, (_, k) => state('losses', 0.4 + 3.0 * k / good, GLIDE)) } };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', BAND = '#1b2233';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c', VIOLET = '#b78cff';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
export const X_NAME = 28, LINE_X0 = 60, UNIT = 64, LINE_Y = 112, LINE_END = 12, MARK = 3, TALL = 9;
export const STEP_X0 = 214, STEP_W = 52, DOT = 8, X_ASK = 76;
export const ROW_Y = { step: 216, loss: 236, shipped: 268, ruled: 298 };
export const valueX = (value) => LINE_X0 + value * UNIT;
export const stepX = (step) => STEP_X0 + (step - 1) * STEP_W;

function label(ctx, words, x, y, color = DIM, size = 10.5, align = 'left') {
  ctx.font = `${size}px ${MONO}`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(words, x, y);
}

export function drawScene(ctx, scene) {
  ctx.globalAlpha = 1;
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = 'alphabetic';
  ctx.lineWidth = 1;
  const m = scene.motion;
  // In motion a part that fades in rises into its place as it does.
  const up = (alpha) => (m ? away(alpha) : 0);
  const say = (alpha, words, x, y, color, size = 10.5, align = 'left') => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    label(ctx, words, x, y + up(alpha), color, size, align);
    ctx.globalAlpha = 1;
  };
  const square = (alpha, x, y, color) => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.fillRect(x - DOT / 2, y - 4 - DOT / 2 + up(alpha), DOT, DOT);
    ctx.globalAlpha = 1;
  };
  const { trace } = scene;
  const { limit } = trace;
  const first = trace.stopRule;
  const word = (answer) => (answer ? 'True' : 'False');
  label(ctx, `twelve steps of a fine tuning run: from step ${first} on, the loss is not a number`, X_NAME, 30, INK, 13);
  label(ctx, 'the check that shipped asks whether a loss is over the limit; the rule asks first whether it is a finite number', X_NAME, 50, DIM);

  // The number line, with the part that is over the limit, and a mark for every loss that is a number.
  label(ctx, 'the number line: a comparison asks where a loss lies on it', X_NAME, 78);
  ctx.fillStyle = BAND;
  ctx.fillRect(valueX(limit), LINE_Y - 20, valueX(LINE_END) + 8 - valueX(limit), 20);
  label(ctx, 'over the limit: stop', valueX(limit) + 8, LINE_Y - 6);
  ctx.fillStyle = DIM;
  ctx.fillRect(LINE_X0, LINE_Y, valueX(LINE_END) + 8 - LINE_X0, 1);
  for (let value = 0; value <= LINE_END; value += 2) {
    ctx.fillStyle = DIM;
    ctx.fillRect(valueX(value), LINE_Y - 3, 1, 7);
    label(ctx, String(value), valueX(value), LINE_Y + 18, value === limit ? INK : DIM, 9.5, 'center');
  }
  ctx.fillStyle = INK;
  ctx.fillRect(valueX(limit), LINE_Y - 20, 1, 24);
  label(ctx, `the limit, ${limit}`, valueX(limit), LINE_Y - 26, INK, 9.5, 'center');
  trace.rows.forEach((row, index) => {
    const appear = clamp01(scene.shown - index);
    if (appear <= 0 || row.loss === 'nan') return;
    ctx.globalAlpha = appear;
    ctx.fillStyle = INK;
    // In motion the mark goes up from the loss of its step to its place on the line.
    const go = 1 - ease(got(m?.marks, index));
    ctx.fillRect(valueX(row.loss) + (stepX(row.step) - valueX(row.loss)) * go - MARK / 2, LINE_Y - 3 - TALL + (ROW_Y.loss - 10 - (LINE_Y - 3 - TALL)) * go, MARK, TALL);
    ctx.globalAlpha = 1;
  });

  // A loss that is not a number has no mark on the line, and the two questions that are asked of it.
  if (scene.nanLine > 0) {
    ctx.globalAlpha = scene.nanLine;
    ctx.fillStyle = VIOLET;
    ctx.fillRect(LINE_X0, 146 + up(scene.nanLine), DOT, DOT);
    ctx.globalAlpha = 1;
  }
  say(scene.nanLine, `nan has no place on the line:  nan > ${limit} is ${word(trace.comparisons.over)},  nan < ${limit} is ${word(trace.comparisons.under)},  nan == nan is ${word(trace.comparisons.equal)}`, X_ASK, 154, VIOLET);
  say(scene.shippedAsk, `as shipped asks: is the loss over ${limit}?  for nan the answer is ${word(trace.comparisons.over)}, so the run goes on`, X_ASK, 172, RED);
  say(scene.ruleAsk, 'the rule asks first: is the loss a finite number?  for nan the answer is no, so the run stops', X_ASK, 188, GREEN);

  // The steps: a column for each, with its loss and what each check says.
  label(ctx, 'step', X_NAME, ROW_Y.step);
  label(ctx, 'loss', X_NAME, ROW_Y.loss);
  label(ctx, `as shipped: loss > ${limit}`, X_NAME, ROW_Y.shipped, RED);
  label(ctx, 'by the rule', X_NAME, ROW_Y.ruled, GREEN);
  trace.rows.forEach((row, index) => {
    const x = stepX(row.step);
    const appear = clamp01(scene.shown - index);
    say(appear, String(row.step), x, ROW_Y.step, DIM, 9.5, 'center');
    say(appear, row.loss === 'nan' ? 'nan' : two(row.loss), x, ROW_Y.loss, row.loss === 'nan' ? VIOLET : INK, 9.5, 'center');
    // As shipped the run goes on at every step: white on a loss that is a number, red on one that is not.
    square(clamp01(scene.shippedShown - index), x, ROW_Y.shipped, row.ruled === 'stop' ? RED : INK);
    // By the rule the run goes on up to the first bad loss, stops there, and the steps after it are not run.
    if (row.step < first) square(appear, x, ROW_Y.ruled, INK);
    else if (row.step === first) {
      square(scene.stop, x, ROW_Y.ruled, GREEN);
      say(scene.stop, 'stop', x, ROW_Y.ruled + 18, GREEN, 9.5, 'center');
    } else if (scene.notRun > 0) {
      ctx.globalAlpha = scene.notRun;
      ctx.fillStyle = DIM;
      ctx.fillRect(x - 3, ROW_Y.ruled - 5 + up(scene.notRun), 6, 1);
      ctx.globalAlpha = 1;
    }
  });
  // The checkpoint that is kept: a frame around the loss of its step.
  if (scene.kept > 0 && trace.kept !== null) {
    ctx.globalAlpha = scene.kept;
    ctx.strokeStyle = GREEN;
    // In motion the frame closes in on the loss of the step, as a ring does.
    const out = m ? CLOSE_IN * (1 - ease(scene.kept)) : 0;
    ctx.strokeRect(stepX(trace.kept) - 20.5 - out, ROW_Y.loss - 12.5 - out, 41 + 2 * out, 17 + 2 * out);
    ctx.globalAlpha = 1;
  }
  if (m) drawRings(ctx, m.rings, (one) => one.box);
  say(scene.kept, `the checkpoint of step ${trace.kept} is kept: its loss, ${two(trace.keptLoss)}, is the last one that is a number`, STEP_X0 - 26, 338, GREEN);

  const { practice } = trace;
  const shippedLoss = practice.losses[practice.shipped - 1];
  say(scene.shippedLine, `as shipped: no comparison with nan is true, so the check never says stop; ${trace.wasted} steps run on a loss that is not a number`, X_NAME, 386, RED);
  say(scene.ruleLine, `by the rule: stop at step ${first}, and keep the checkpoint of step ${trace.kept}, with a loss of ${two(trace.keptLoss)}`, X_NAME, 404, GREEN);
  say(scene.practiceLine, `practice: the lowest loss among the finite ones is ${two(practice.lowest)}, at step ${practice.best}; as shipped, min gives step ${practice.shipped}, whose loss is ${shippedLoss === 'nan' ? 'nan' : two(shippedLoss)}`, X_NAME, 422, AMBER);

  // The key.
  let x = X_NAME;
  ctx.fillStyle = INK; ctx.fillRect(x, 443, DOT, DOT);
  label(ctx, 'the run goes on', x + 16, 451);
  x += 152;
  ctx.fillStyle = RED; ctx.fillRect(x, 443, DOT, DOT);
  label(ctx, 'it goes on, on a loss that is not a number', x + 16, 451);
  x += 330;
  ctx.fillStyle = GREEN; ctx.fillRect(x, 443, DOT, DOT);
  label(ctx, 'it stops', x + 16, 451);
  x += 100;
  label(ctx, 'nan', x, 451, VIOLET);
  label(ctx, 'a loss that is not a number', x + 28, 451);
  ctx.globalAlpha = 1;
}
