// The lesson's animation, without a DOM: the same loss, ranked,
// first_in_file, highest_loss, and found as solution.py (and the suggested of
// the practice answer), run on the same examples
// (python/fixtures/examples.json), recorded as a trace, laid out on a
// reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which the
// Python suite derives from the real functions, so the picture cannot drift.
import { clamp01, ramp, ease, got, away, ringsFor, drawRings } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it
export const FLOOR = 1e-9;             // a probability of 0 has no logarithm

// loss: minus the logarithm of the probability that the model gives the label; a label that is not a class is an error.
export function loss(label, probabilities) {
  if (!Object.hasOwn(probabilities, label)) throw new RangeError(`no class ${label}`);
  return -Math.log(Math.max(probabilities[label], FLOOR));
}

// ranked: every example as [its loss, its number], from the highest loss to the lowest; of equal losses the earlier first.
export const ranked = (examples) => examples.map(([label, probabilities], index) => [loss(label, probabilities), index + 1]).sort((one, other) => other[0] - one[0] || one[1] - other[1]);

// first_in_file: what shipped, the numbers of the first examples in the file.
export const firstInFile = (examples, budget) => Array.from({ length: Math.min(budget, examples.length) }, (unused, index) => index + 1);

// highest_loss: the numbers of the examples with the highest loss, highest first.
export const highestLoss = (examples, budget) => ranked(examples).slice(0, budget).map(([, number]) => number);

// found: how many of these examples have a wrong label.
export const found = (numbers, wrong) => numbers.filter((number) => wrong.includes(number)).length;

// suggested, from the practice answer: the class that the model gives the highest probability, and that probability; of
// several classes with the highest, the first.
export function suggested(probabilities) {
  let best = null;
  for (const name of Object.keys(probabilities)) if (best === null || probabilities[name] > probabilities[best]) best = name;
  return [best, probabilities[best]];
}

const round6 = (value) => Math.round(1e6 * value) / 1e6;

export function buildTrace(data) {
  const { examples, wrong, budget } = data;
  const shipped = firstInFile(examples, budget);
  const byLoss = highestLoss(examples, budget);
  return { budget, classes: Object.keys(examples[0][1]),
    examples: examples.map(([label, probabilities], index) => ({ label, given: probabilities[label], loss: round6(loss(label, probabilities)), wrong: wrong.includes(index + 1) })),
    order: ranked(examples).map(([, number]) => number), wrong: [...wrong].sort((one, other) => one - other),
    shipped: { numbers: shipped, found: found(shipped, wrong) }, byLoss: { numbers: byLoss, found: found(byLoss, wrong) },
    practice: byLoss.map((number) => { const [says, at] = suggested(examples[number - 1][1]); return { number, says, at }; }) };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The examples in the order of
// the file, their losses, the review that shipped, the examples sorted by
// loss, the review by loss, the two results, and the practice variation.
const DURATION = { file: 4.2, losses: 4.4, shipped: 4.4, rank: 4.8, review: 4.6, totals: 4.2, practice: 4.4 };

// "7", "7 and 2", "7, 2, and 10".
export const listOf = (items) => (items.length < 3 ? items.join(' and ') : `${items.slice(0, -1).join(', ')}, and ${items[items.length - 1]}`);

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const of = (number) => trace.examples[number - 1];
  const low = of(trace.order[0]);
  const first = trace.examples[0];
  const seen = trace.shipped.numbers.filter((number) => of(number).wrong);
  const leading = trace.byLoss.numbers.filter((number) => of(number).wrong);
  const right = trace.byLoss.numbers.filter((number) => !of(number).wrong);
  const [sure, unsure] = [trace.practice[0], trace.practice[trace.practice.length - 1]];
  push('file', `${trace.examples.length} examples for fine tuning, each with its label and the probability that a model gives that label. The model has not seen them, and there is time to review ${trace.budget}.`);
  push('losses', `The loss is minus the logarithm of that probability: ${first.loss.toFixed(3)} where the model gives the label ${first.given.toFixed(2)}, and ${low.loss.toFixed(3)} where it gives the label ${low.given.toFixed(2)}.`);
  push('shipped', `As shipped, the first ${trace.budget} in the file were reviewed. ${trace.shipped.found} of the ${trace.wrong.length} wrong labels was among them, the one of example ${listOf(seen)}, and the run went ahead.`);
  push('rank', `Sorted by loss, highest first: the examples ${listOf(leading)} lead. There the model is sure of another class.`);
  push('review', `The highest ${trace.budget} hold all ${trace.byLoss.found} wrong labels. The label of example ${listOf(right)} is right: a high loss says where to look, and a person decides.`);
  push('totals', `The same time to review: ${trace.shipped.found} of the ${trace.wrong.length} wrong labels in the order of the file, and ${trace.byLoss.found} of ${trace.wrong.length} by loss.`);
  push('practice', `Practice variation: the list also shows what the model says: ${sure.says} at ${sure.at.toFixed(2)} for example ${sure.number}, and ${unsure.says} at only ${unsure.at.toFixed(2)} for example ${unsure.number}.`);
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
  const count = trace.examples.length;
  // Rings close on the losses that the caption names, those of the first example and of the highest loss, once the losses
  // have come; on each wrong label that the review as shipped finds, once its note has come; and on each wrong label that
  // the review by loss finds, once its note has come.
  const [rings, ring] = ringsFor(beat.kind, local), of = (number) => trace.examples[number - 1];
  const around = (x, y, chars) => ({ box: [x - 3, y - 1, 5.7 * chars + 6, 14] });
  new Set([1, trace.order[0]]).forEach((number) => ring(around(PANELS[0] + X_BAR + of(number).loss * PX + 6, rowY(number - 1), of(number).loss.toFixed(3).length), INK, 'losses', 2.8));
  trace.shipped.numbers.forEach((number) => of(number).wrong && ring(around(PANELS[0] + X_MARK, rowY(number - 1), 11), RED, 'shipped', 2.3));
  trace.byLoss.numbers.forEach((number, place) => of(number).wrong && ring(around(PANELS[1] + X_MARK, rowY(place), 11), GREEN, 'review', 2.2));
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace,
    // The rows of the file that are shown so far, and how far their bars have grown.
    rows: state('file', 0.4, 2.6) * count,
    bars: state('losses', 0.5, 1.6),
    lossText: state('losses', 2.3, 0.5),
    shippedMark: state('shipped', 0.5, 0.6),
    shippedFound: state('shipped', 1.7, 0.6),
    // The rows of the sorted list that are shown so far.
    sorted: state('rank', 0.5, 3.4) * count,
    lossMark: state('review', 0.5, 0.6),
    lossFound: state('review', 1.6, 0.6),
    rightNote: state('review', 2.7, 0.5),
    shippedLine: state('totals', 0.5, 0.5),
    ruleLine: state('totals', 1.4, 0.5),
    practiceLine: state('practice', 0.6, 0.5),
    // In motion: how far the k-th row of each list has come, in COME seconds from the very moment at which the picture at
    // rest begins it: 0.4 + 2.6 k / n seconds into the first step in the order of the file, and 0.5 + 3.4 k / n seconds into
    // the step of the sorted list by loss; and the rings.
    motion: { rows: Array.from({ length: count }, (_, k) => state('file', 0.4 + 2.6 * k / count, COME)), sorted: Array.from({ length: count }, (_, k) => state('rank', 0.5 + 3.4 * k / count, COME)), rings },
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const SLATE = '#8696b8';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
export const X_NAME = 28, PANELS = [28, 470], ROW_TOP = 94, ROW = 21, BAR_H = 12, X_NUM = 18, X_LABEL = 26, X_GIVEN = 84, X_BAR = 122, PX = 40, X_MARK = 312, MARK_X = -8, MARK_W = 3;
export const rowY = (index) => ROW_TOP + index * ROW;

function label(ctx, text, x, y, color = DIM, size = 10.5, align = 'left') {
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
  ctx.lineWidth = 1;
  // In motion a text that fades in rises into its place as it does.
  const m = scene.motion;
  const say = (alpha, text, x, y, color, size = 10.5, align = 'left') => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    label(ctx, text, x, y + (m ? away(alpha) : 0), color, size, align);
    ctx.globalAlpha = 1;
  };
  const { trace } = scene;
  label(ctx, 'twelve examples, and time to review four: the first rows, and the highest loss', X_NAME, 30, INK, 13);
  label(ctx, 'a row is an example: its number, its label, the probability that the model gives the label, and its loss as a bar', X_NAME, 50, DIM);

  // One row: the number, the label, the probability of the label, the bar of the loss, and the loss. In motion a row fades
  // and rises into its place as far as it has come, and the bars of the losses grow eased.
  const row = (panel, index, number, appear, bars, lossText, come) => {
    const a = m ? come : appear;
    if (appear <= 0 || a <= 0) return;
    const example = trace.examples[number - 1];
    const left = PANELS[panel];
    const y = rowY(index), dy = m ? away(a) : 0;
    ctx.globalAlpha = a;
    label(ctx, `${number}`, left + X_NUM, y + 10 + dy, INK, 10.5, 'right');
    label(ctx, example.label, left + X_LABEL, y + 10 + dy, INK);
    label(ctx, example.given.toFixed(2), left + X_GIVEN, y + 10 + dy, DIM);
    if (bars > 0) {
      ctx.fillStyle = SLATE;
      ctx.fillRect(left + X_BAR, y + dy, example.loss * PX * (m ? ease(bars) : bars), BAR_H);
    }
    ctx.globalAlpha = 1;
    say(Math.min(a, lossText), example.loss.toFixed(3), left + X_BAR + example.loss * PX + 6, y + 10, INK, 9.5);
  };
  // The examples that are reviewed: a line beside their rows, which in motion grows down from its top as it fades in.
  const mark = (panel, rows, alpha, color) => {
    if (alpha <= 0 || rows <= 0) return;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.fillRect(PANELS[panel] + MARK_X, rowY(0) - 3, MARK_W, (rows * ROW - (ROW - BAR_H) + 6) * (m ? ease(alpha) : 1));
    ctx.globalAlpha = 1;
  };
  const note = (panel, index, alpha, text, color) => say(alpha, text, PANELS[panel] + X_MARK, rowY(index) + 10, color, 9.5);

  // On the left the order of the file, with the review that shipped.
  label(ctx, 'in the order of the file', PANELS[0], 78, scene.shippedMark > 0 ? RED : DIM);
  trace.examples.forEach((example, index) => {
    row(0, index, index + 1, clamp01(scene.rows - index), scene.bars, scene.lossText, got(m?.rows, index));
    if (!example.wrong) return;
    // A wrong label is marked when a review finds it: the review that shipped, or later the review by loss.
    note(0, index, trace.shipped.numbers.includes(index + 1) ? scene.shippedFound : scene.lossFound, 'wrong label', RED);
  });
  mark(0, trace.shipped.numbers.length, scene.shippedMark, RED);

  // On the right the same examples sorted by loss, with the review by loss.
  if (scene.sorted > 0) {
    say(m ? m.sorted[0] : 1, 'by loss, highest first', PANELS[1], 78, scene.lossMark > 0 ? GREEN : DIM);
    trace.order.forEach((number, index) => {
      row(1, index, number, clamp01(scene.sorted - index), 1, 1, got(m?.sorted, index));
      if (trace.examples[number - 1].wrong) note(1, index, scene.lossFound, 'wrong label', RED);
      else if (trace.byLoss.numbers.includes(number)) note(1, index, scene.rightNote, 'right label', DIM);
    });
    mark(1, trace.byLoss.numbers.length, scene.lossMark, GREEN);
  }

  const [sure, unsure] = [trace.practice[0], trace.practice[trace.practice.length - 1]];
  say(scene.shippedLine, `as shipped, the first ${trace.budget} in the file: examples ${trace.shipped.numbers.join(' ')}, with ${trace.shipped.found} of the ${trace.wrong.length} wrong labels`, X_NAME, 372, RED);
  say(scene.ruleLine, `by loss, the highest ${trace.budget}: examples ${trace.byLoss.numbers.join(' ')}, with ${trace.byLoss.found} of the ${trace.wrong.length} wrong labels`, X_NAME, 390, GREEN);
  say(scene.practiceLine, `practice: the list also shows what the model says: ${sure.says} at ${sure.at.toFixed(2)} for example ${sure.number}, and ${unsure.says} at only ${unsure.at.toFixed(2)} for example ${unsure.number}`, X_NAME, 408, AMBER);

  if (m) drawRings(ctx, m.rings, (one) => one.box);

  // The key.
  let x = X_NAME;
  ctx.fillStyle = SLATE; ctx.fillRect(x, 440, 26, BAR_H);
  label(ctx, 'the loss: minus the logarithm of the probability of the label', x + 34, 450);
  x += 470;
  ctx.fillStyle = RED; ctx.fillRect(x, 437, MARK_W, 18);
  ctx.fillStyle = GREEN; ctx.fillRect(x + 8, 437, MARK_W, 18);
  label(ctx, 'the examples that are reviewed', x + 20, 450);
  ctx.globalAlpha = 1;
}
