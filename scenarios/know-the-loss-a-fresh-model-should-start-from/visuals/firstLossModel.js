// The lesson's animation, without a DOM: the same chances, loss,
// loss_as_shipped, loss_of, knows_nothing, and verdict as solution.py (and
// both versions of expected_loss of the practice variation), run on the
// same batch of six examples (python/fixtures/batch.json), recorded as a
// trace, laid out on a reading-pace timeline, and turned into a drawable
// scene for any moment. Tests compare the trace with
// python/fixtures/expected-trace.json, which the Python suite derives from
// the real functions, so the picture cannot drift.
import { ramp, ease, got, away, ringsFor, drawRings } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// chances: scores to chances that add up to 1. The highest score is taken off first.
export function chances(scores) {
  const top = Math.max(...scores);
  const powers = scores.map((score) => Math.exp(score - top));
  const total = powers.reduce((sum, power) => sum + power, 0);
  return powers.map((power) => power / total);
}
// loss: minus the logarithm of the chance that the model gives to the class that is right.
export const loss = (scores, label) => -Math.log(chances(scores)[label]);
// loss_as_shipped: the sum over the examples of a batch. loss_of: their mean.
export const lossAsShipped = (batch) => batch.reduce((sum, [scores, label]) => sum + loss(scores, label), 0);
export const lossOf = (batch) => lossAsShipped(batch) / batch.length;
// knows_nothing: the loss of a model that gives every class the same chance.
export const knowsNothing = (classes) => Math.log(classes);
// verdict: go within the tolerance of the loss that is expected, over it or under it, and stop outside it.
export const verdictOf = (first, expected, tolerance) => (Math.abs(first - expected) <= tolerance * expected ? 'go' : 'stop');
// expected_loss of the practice answer: the loss of a model that knows only how common each class is.
export const expectedLoss = (shares) => shares.reduce((sum, share) => (share > 0 ? sum - share * Math.log(share) : sum), 0);
// A number with six places: the powers and logarithms of two languages may differ in the last place.
export const kept = (value) => Math.round(value * 1e6) / 1e6;

export function buildTrace(data) {
  const { classes, tolerance, batch } = data;
  const rows = batch.map(([scores, label]) => ({ scores, label, chance: kept(chances(scores)[label]), loss: kept(loss(scores, label)) }));
  // A batch with no example has no mean: nothing is drawn for it, and the words say so.
  const shipped = lossAsShipped(batch), mean = batch.length ? lossOf(batch) : 0, expected = knowsNothing(classes);
  // The practice variation: a last layer that starts with the logarithm of the share of each class.
  const scores = data.practice.shares.map((share) => Math.log(share));
  const first = lossOf(data.practice.labels.map((label) => [scores, label]));
  const practiceOf = (wanted) => ({ first: kept(first), expected: kept(wanted), verdict: verdictOf(first, wanted, tolerance) });
  // With one class nothing is expected, and a loss is not so many times nothing: the ratio is left at 0.
  const times = (first) => (expected > 0 ? kept(first / expected) : 0);
  return { classes, tolerance, rows, expected: kept(expected),
    shipped: { first: kept(shipped), times: times(shipped), verdict: verdictOf(shipped, expected, tolerance) },
    rule: { first: kept(mean), times: times(mean), verdict: verdictOf(mean, expected, tolerance) },
    practice: { shares: data.practice.shares, shipped: practiceOf(Math.log(data.practice.shares.length)), answer: practiceOf(expectedLoss(data.practice.shares)) } };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The batch, the loss of a model that knows nothing, the sum that
// shipped, the stop, the mean, what the check finds and what it does not, and the practice variation.
const DURATION = { start: 4.2, nothing: 4.2, shipped: 4.2, stop: 4.4, mean: 4.4, why: 4.4, practice: 4.2 };
export const several = (count, single, many) => (count === 1 ? `1 ${single}` : `${count} ${many}`);
export const all = (names) => (names.length < 3 ? names.join(' and ') : `${names.slice(0, -1).join(', ')}, and ${names[names.length - 1]}`);
// A loss with three places, and a ratio with two, as the file prints them.
export const three = (value) => value.toFixed(3);
export const two = (value) => value.toFixed(2);
// A tolerance in words: a tenth, a fifth, or so many percent.
export function shareWord(tolerance) {
  const named = [[0.05, 'a twentieth'], [0.1, 'a tenth'], [0.2, 'a fifth'], [0.25, 'a quarter'], [0.5, 'half']].find(([value]) => value === tolerance);
  return named ? named[1] : `${Math.round(tolerance * 100)} percent`;
}

// A first loss beside the loss that is expected: so many times it, or, when nothing is expected, over it or the same.
export const beside = (part, expected) => (expected > 0 ? `${two(part.times)} times` : (part.first > 0 ? 'over' : 'the same as'));

// What the practice variation expects in place of the logarithm of the number of classes; for classes that are
// equally common the two are the same number.
export const instead = (practice) => (three(practice.answer.expected) === three(practice.shipped.expected)
  ? `the logarithm of ${practice.shares.length}, as for classes that are equally common` : `and not ${three(practice.shipped.expected)}`);

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { classes, tolerance, rows, expected, shipped, rule, practice } = trace;
  const count = rows.length;
  const share = shareWord(tolerance);
  const given = rows.map((row) => row.chance), losses = rows.map((row) => row.loss);
  // From the lowest to the highest, or one number when they are written the same.
  const span = (values) => (three(Math.min(...values)) === three(Math.max(...values)) ? `of ${three(values[0])}` : `between ${three(Math.min(...values))} and ${three(Math.max(...values))}`);
  push('start', count
    ? `Orbit fine-tunes a model that sorts tickets into ${several(classes, 'class', 'classes')}. Before any step, the fresh model looks at a batch of ${several(count, 'example', 'examples')}. It gives the right class a chance ${span(given)}, and ${count === 1 ? 'the' : 'each'} example a loss ${span(losses)}.`
    : `Orbit fine-tunes a model that sorts tickets into ${several(classes, 'class', 'classes')}. Here the batch is empty, and there is no first loss to look at.`);
  push('nothing', classes > 1
    ? `A model that knows nothing gives each of ${several(classes, 'class', 'classes')} the same chance, 1 in ${classes}, and its loss is the logarithm of ${classes}: ${three(expected)}. A fresh model should start within ${share} of that.`
    : `With 1 class there is nothing to tell apart: its chance is 1, and the loss that is expected is the logarithm of 1, which is ${three(expected)}. A fresh model should start there.`);
  push('shipped', `As shipped, the loss of the batch was the sum over its ${several(count, 'example', 'examples')}: ${three(shipped.first)}. It was logged, and the run went on.`);
  push('stop', `With the rule, the first loss is compared with ${three(expected)} before any step. ${three(shipped.first)} is ${beside(shipped, expected)} that: ${shipped.verdict}.${shipped.verdict === 'stop' && Math.round(shipped.times) === count && count > 1 ? ` A ratio near the size of the batch points at a sum where a mean was meant.` : ''}`);
  push('mean', `As a mean over the batch, the first loss is ${count ? three(rule.first) : 'not there'}${count ? `, ${beside(rule, expected)} ${three(expected)}: ${rule.verdict}` : ''}.${count > 1 ? ` A plain gradient step is now ${count} times smaller than it was.` : ''}`);
  push('why', 'The check costs one batch and no step. It also finds a last layer that starts too large, and one that has another number of outputs than there are classes. It does not find labels that were mixed up.');
  push('practice', `Practice variation: when the classes are not equally common and the last layer starts with their shares, the fresh model should start lower. For shares of ${all(practice.shares.map(String))} that is ${three(practice.answer.expected)}, ${instead(practice)}.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

// How long a part takes to come into its place.
export const COME = 0.4;
// How far along its growth, eased, the axis is when its tip reaches a share of its length.
export const reached = (share) => (share < 0.5 ? Math.cbrt(share / 4) : 1 - Math.cbrt(2 * (1 - share)) / 2);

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
  // A ring closes on the band as the first loss is compared with it, and on the end of the sum and of the mean as
  // their verdicts come, in the color of the verdict.
  const [rings, ring] = ringsFor(beat.kind, local);
  const low = placeOf(trace, trace.expected * (1 - trace.tolerance)), high = placeOf(trace, trace.expected * (1 + trace.tolerance));
  const end = (value, y) => ({ box: [placeOf(trace, value) - 7, y - 4, 14, AXIS.high + 8] });
  if (trace.rows.length) {
    if (high > low) ring({ box: [low - 2, AXIS.shipped - 8, high - low + 4, AXIS.line - AXIS.shipped + 10] }, INK, 'stop', 0.3);
    ring(end(trace.shipped.first, AXIS.shipped), trace.shipped.verdict === 'stop' ? RED : GREEN, 'stop', 0.6);
    ring(end(trace.rule.first, AXIS.rule), trace.rule.verdict === 'go' ? GREEN : RED, 'mean', 1.7);
  }
  const count = trace.rows.length;
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace,
    // The examples come in from the left, each with its chance and its loss.
    rows: Math.ceil(state('start', 0.3, 2.2) * trace.rows.length),
    // The line of a model that knows nothing, with a tenth on each side.
    band: state('nothing', 0.4, 0.6),
    // The losses are laid end to end: the sum that shipped.
    summed: Math.ceil(state('shipped', 0.4, 2.2) * trace.rows.length),
    shippedLine: state('shipped', 3.0, 0.5),
    stop: state('stop', 0.6, 0.5),
    // The mean grows from nothing to its length, and its verdict follows.
    mean: state('mean', 0.4, 1.2),
    ruleLine: state('mean', 2.6, 0.5),
    notes: [state('why', 0.3, 0.5), state('why', 1.4, 0.5), state('why', 2.6, 0.5)],
    practice: state('practice', 0.4, 0.5),
    practiceLine: state('practice', 2.6, 0.5),
    // In motion each column of the table rises into its place as it comes, and the count of the rest after the
    // last; the axis grows from its left, eased, and each number under it rises in as the axis reaches it; the band
    // opens from its middle; each loss is laid as a box that grows from where the one before ends, in the time until
    // the next comes; the names of the two rows rise in; and the rings close.
    motion: { columns: trace.rows.slice(0, TABLE.most + 1).map((_, k) => state('start', 0.3 + 2.2 * k / count, COME)), axis: state('nothing', 0.4, 1.2),
      ticks: axisTicks(trace).map(([, x]) => state('nothing', 0.4 + 1.2 * reached((x - AXIS.left) / (AXIS.right - AXIS.left)), COME)), band: state('nothing', 0.4, 0.8),
      boxes: trace.rows.map((_, k) => state('shipped', 0.4 + 2.2 * k / count, 2.2 / count)), shippedName: state('shipped', 0.4, COME), ruleName: state('mean', 0.4, COME), rings },
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', TRACK = '#33405c';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
// A table with the chance and the loss of every example, and under it an axis of loss: the losses laid end to end
// are the sum that shipped, and one bar is their mean. A band marks a tenth each way of a model that knows nothing.
export const X_NOTE = 28, TABLE = { left: 190, pitch: 100, head: 84, chance: 102, loss: 120, most: 6, more: 770 }, AXIS = { left: 150, right: 850, shipped: 150, rule: 176, high: 16, line: 200 }, NOTES = { top: 266, row: 18 }, TEXT = { band: 238, call: 364 };
// How wide one unit of loss is: the largest loss of the picture fills the axis, and a unit is 100 at the most.
export const unitOf = (trace) => Math.min(100, Math.floor((AXIS.right - AXIS.left) / Math.max(trace.shipped.first, trace.rule.first, trace.expected * (1 + trace.tolerance))));
export const placeOf = (trace, value) => AXIS.left + Math.round(value * unitOf(trace));
// How many units of loss lie between two numbers under the axis, so that the numbers do not touch.
export const tickStep = (unit) => [1, 2, 5, 10, 20, 50, 100, 200, 500].find((step) => step * unit >= 28) || 1000;
// The numbers under the axis, each with its place.
export function axisTicks(trace) {
  const unit = unitOf(trace), out = [];
  for (let tick = 0; AXIS.left + tick * unit <= AXIS.right; tick += tickStep(unit)) out.push([tick, AXIS.left + tick * unit]);
  return out;
}
// Where the column of each example stands in the table: over the middle of its box on the axis when every box is
// wide enough for a number, and at a fixed pitch when one is not, or when the batch has more examples than columns.
export function columnsOf(trace) {
  const shown = trace.rows.slice(0, TABLE.most);
  let total = 0;
  const middles = shown.map((row) => { const from = placeOf(trace, total); total += row.loss; return Math.round((from + placeOf(trace, total)) / 2); });
  const roomy = trace.rows.length <= TABLE.most && middles.every((middle, place) => place === 0 || middle - middles[place - 1] >= 48);
  return roomy ? middles : shown.map((row, place) => TABLE.left + place * TABLE.pitch);
}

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
  // In motion a text rises into its place as it fades in; without motion it stands in its place.
  const m = scene.motion;
  const up = (alpha) => (m ? away(alpha) : 0);
  const say = (alpha, text, x, y, color, size = 10.5, align = 'left') => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    label_(ctx, text, x, y + up(alpha), color, size, align);
    ctx.globalAlpha = 1;
  };
  // A text that the picture at rest draws whole: in motion it rises in with its part.
  const show = (q, text, x, y, color, size, align) => say(m ? q : 1, text, x, y, color, size, align);
  const bar = (x, y, wide, high, color) => { ctx.fillStyle = color; ctx.fillRect(x, y, wide, high); };
  const { trace } = scene;
  const { classes, tolerance, rows, expected, shipped, rule, practice } = trace;
  const at = (value) => placeOf(trace, value);
  label_(ctx, `${several(classes, 'class', 'classes')}, and the first loss of a fresh model: is it where it should be?`, X_NOTE, 30, INK, 13);
  label_(ctx, 'the chance that the fresh model gives to the right class of each example, and the loss of that example', X_NOTE, 50, DIM);

  // The examples of the batch.
  const come = (place) => got(m?.columns, place);
  if (scene.rows > 0) {
    show(come(0), 'example', X_NOTE, TABLE.head, DIM);
    show(come(0), 'chance', X_NOTE, TABLE.chance, INK);
    show(come(0), 'loss', X_NOTE, TABLE.loss, INK);
  }
  const columns = columnsOf(trace);
  rows.slice(0, Math.min(scene.rows, TABLE.most)).forEach((row, place) => {
    const x = columns[place], q = come(place);
    show(q, String(place + 1), x, TABLE.head, DIM, 10.5, 'center');
    show(q, three(row.chance), x, TABLE.chance, INK, 10.5, 'center');
    show(q, three(row.loss), x, TABLE.loss, INK, 10.5, 'center');
  });
  // A batch with more examples than the table has room for: the rest is counted.
  if (scene.rows > TABLE.most) show(come(TABLE.most), `and ${rows.length - TABLE.most} more`, TABLE.more, TABLE.head, DIM);

  // The axis of loss, with the band of a model that knows nothing. With one class nothing is expected: no band.
  // In motion the band opens from its middle, and the axis grows from its left.
  const low = at(expected * (1 - tolerance)), high = at(expected * (1 + tolerance));
  const opened = m ? ease(m.band) : 1, from = opened < 1 ? (low + high - (high - low) * opened) / 2 : low, across = opened < 1 ? (high - low) * opened : high - low;
  if (scene.band > 0) {
    if (high > low && across > 0) bar(from, AXIS.shipped - 6, across, AXIS.line - AXIS.shipped + 6, TRACK);
    const grown = m ? ease(m.axis) : 1;
    if (grown > 0) bar(AXIS.left, AXIS.line, grown < 1 ? (AXIS.right - AXIS.left) * grown : AXIS.right - AXIS.left, 1, DIM);
    axisTicks(trace).forEach(([tick, x], k) => show(got(m?.ticks, k), String(tick), x, AXIS.line + 14, DIM, 10.5, 'center'));
  }
  say(scene.band, `${three(expected)}, the logarithm of ${classes}, and ${shareWord(tolerance)} each way: where a fresh model should start`, X_NOTE, TEXT.band, INK);

  // The sum that shipped: the losses laid end to end.
  // In motion each box grows from where the one before ends.
  if (scene.summed > 0) show(m?.shippedName, 'as shipped', X_NOTE, AXIS.shipped + 12, INK);
  let total = 0;
  rows.slice(0, scene.summed).forEach((row, place) => {
    const wide = Math.max(1, at(total + row.loss) - at(total) - 1), grown = ease(got(m?.boxes, place));
    if (grown > 0) bar(at(total) + 1, AXIS.shipped, grown < 1 ? wide * grown : wide, AXIS.high, RED);
    total += row.loss;
  });
  // A word at the end of a bar stays inside the picture, however long the bar is.
  const inside = (text, x) => Math.min(x, W - 12 - text.length * 7);
  const stopWord = expected > 0 ? `${two(shipped.times)} times: ${shipped.verdict}` : shipped.verdict, meanWord = `the mean, ${three(rule.first)}: ${rule.verdict}`;
  if (rows.length) say(scene.stop, stopWord, inside(stopWord, at(shipped.first) + 6), AXIS.shipped - 10, shipped.verdict === 'stop' ? RED : GREEN);

  // The mean: one bar.
  if (scene.mean > 0 && rows.length) {
    show(m?.ruleName, 'with the rule', X_NOTE, AXIS.rule + 12, INK);
    // In motion the bar of the mean grows eased.
    bar(AXIS.left + 1, AXIS.rule, Math.max(1, Math.round((m ? ease(scene.mean) : scene.mean) * (at(rule.first) - AXIS.left)) - 1), AXIS.high, GREEN);
  }
  // The two edges of the band, over the bars: a bar that ends between them is where it should be.
  if (scene.band > 0 && high > low && across > 0) {
    bar(from, AXIS.shipped - 6, 1, AXIS.line - AXIS.shipped + 6, INK);
    bar(from + across - 1, AXIS.shipped - 6, 1, AXIS.line - AXIS.shipped + 6, INK);
  }
  // The verdict on the mean stands after its bar when it has room before the band, and after the band when not.
  const after = at(rule.first) + 10;
  const meanX = after + meanWord.length * 7 < low ? after : inside(meanWord, Math.max(at(rule.first), high) + 10);
  if (rows.length) say(scene.ruleLine, meanWord, meanX, AXIS.rule + 12, rule.verdict === 'go' ? GREEN : RED);
  if (m) drawRings(ctx, m.rings, (one) => one.box);

  // What the check finds, and what it does not.
  const note = (alpha, line, text, color) => say(alpha, text, X_NOTE, NOTES.top + line * NOTES.row, color);
  note(scene.notes[0], 0, 'the check costs one batch, and no step', INK);
  note(scene.notes[1], 1, 'it also finds a last layer that starts too large, or with another number of outputs than classes', DIM);
  note(scene.notes[2], 2, 'it does not find labels that were mixed up: the fresh model starts at the same loss with them', DIM);

  // The practice variation.
  say(scene.practice, 'practice: classes that are not equally common, and a last layer that starts with their shares', X_NOTE, TEXT.call, AMBER);

  say(scene.shippedLine, `as shipped: a first loss of ${three(shipped.first)} was logged, and the run went on`, X_NOTE, 386, RED);
  say(scene.ruleLine, `with the rule: ${three(shipped.first)} is ${beside(shipped, expected)} ${three(expected)}, ${shipped.verdict}; as a mean it is ${rows.length ? three(rule.first) : 'not there'}${rows.length ? `, ${rule.verdict}` : ''}`, X_NOTE, 404, GREEN);
  say(scene.practiceLine, `practice: shares of ${all(practice.shares.map(String))} should start at ${three(practice.answer.expected)}, ${instead(practice).replace('and not ', 'and not at ')}`, X_NOTE, 422, AMBER);

  // The key.
  bar(29, 442, 16, 10, RED);
  label_(ctx, 'the loss as it shipped: a sum', 52, 451);
  bar(270, 442, 16, 10, GREEN);
  label_(ctx, 'the loss as a mean', 293, 451);
  bar(438, 442, 16, 10, TRACK);
  label_(ctx, `within ${shareWord(tolerance)} of a model that knows nothing`, 461, 451);
  bar(778, 444, 18, 6, AMBER);
  label_(ctx, 'practice', 803, 451);
}
