// The lesson animation must replay the real means: its trace is compared with
// the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import { near as close, micro, frame, momentsOf } from './helpers/lesson-motion.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, padBatch, maskedMean, dilutedMean, meanOfRowMeans, W, H, GRID_X, GRID_Y, CELL_W, CELL_H, PITCH_X, PITCH_Y, TABLE_X, TABLE_Y, MEAN_BAR } from '../scenarios/mask-padding-in-token-level-loss/visuals/maskModel.js';

const read = (relative) => JSON.parse(fs.readFileSync(new URL(relative, import.meta.url), 'utf8'));
const data = read('../scenarios/mask-padding-in-token-level-loss/python/fixtures/batch.json');
const expected = read('../scenarios/mask-padding-in-token-level-loss/python/fixtures/expected-trace.json');
const trace = buildTrace(data);
const timeline = buildTimeline(trace, data);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const near = (actual, wanted, message) => assert.ok(Math.abs(actual - wanted) < 1e-9, `${message ?? 'value'}: ${actual} is not ${wanted}`);
const cellsOf = (at) => at.rows.flatMap((row) => row.cells);
const count = (at, pick) => cellsOf(at).filter(pick).length;

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  const narrow = padBatch(data.sequences, 5, data.junk);
  assert.deepEqual(narrow.losses, [[0.2, 0.4, 0.6, 0.4, 0.4], [0.9, 0.7, 0.8, 9.9, 9.9], [1.5, 1.1, 9.9, 9.9, 9.9]]);
  assert.deepEqual(narrow.mask, [[1, 1, 1, 1, 1], [1, 1, 1, 0, 0], [1, 1, 0, 0, 0]]);
  const wide = padBatch(data.sequences, 8, 0);
  near(maskedMean(narrow.losses, narrow.mask).mean, 0.7, 'masked mean at 5');
  assert.deepEqual(maskedMean(wide.losses, wide.mask), maskedMean(narrow.losses, narrow.mask), 'the width and the fill change nothing');
  assert.equal(maskedMean(narrow.losses, narrow.mask).tokens, 10);
  near(dilutedMean(narrow.losses, narrow.mask).mean, 7 / 15, 'what shipped at 5');
  near(dilutedMean(wide.losses, wide.mask).mean, 7 / 24, 'what shipped at 8');
  assert.deepEqual([dilutedMean(narrow.losses, narrow.mask).positions, dilutedMean(wide.losses, wide.mask).positions], [15, 24]);
  assert.deepEqual(maskedMean([[0, 1]], [[1, 1]]), { mean: 0.5, tokens: 2 }, 'a real token with a loss of zero still counts');
  const practice = meanOfRowMeans(narrow.losses, narrow.mask);
  near(practice.mean, 2.5 / 3, 'mean of the row means');
  assert.equal(practice.rows, 3);
  const withEmpty = meanOfRowMeans([...narrow.losses, Array(5).fill(9.9)], [...narrow.mask, Array(5).fill(0)]);
  near(withEmpty.mean, practice.mean, 'a row of padding only is skipped');
  assert.equal(withEmpty.rows, 3);
  assert.throws(() => padBatch(data.sequences, 4, 9.9), /a row of 5 tokens does not fit in a width of 4/);
  assert.throws(() => maskedMean([[9.9, 9.9]], [[0, 0]]), /no real tokens in the batch/);
  assert.throws(() => maskedMean([], []), /no real tokens in the batch/);
  assert.throws(() => meanOfRowMeans([[9.9]], [[0]]), /no real tokens in the batch/);
  assert.throws(() => maskedMean(narrow.losses, narrow.mask.slice(0, 2)), /zip\(\) argument 2 is shorter than argument 1/);
  assert.throws(() => dilutedMean(narrow.losses, narrow.mask.map((row) => row.slice(0, 4))), /zip\(\) argument 2 is shorter than argument 1/);
  assert.deepEqual(data.sequences.map((row) => row.length), [5, 3, 2], 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, a little under half a minute in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['intro', 'pad', 'shipped', 'masked', 'widen', 'compare', 'practice']);
});

test('captions state the measured numbers', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['3 sequences of 5, 3 and 2 tokens', 'The sums are 2.00, 2.40 and 2.60',
    'the short rows are padded to a width of 5. A padding position still gets a number, 9.9 here, and it means nothing',
    'The mask is 1 at a real token and 0 at padding',
    'What shipped zeroed the padding and then divided by every position: 7.00 / 15 = 0.4667',
    'The masked mean adds the same 7.00 and divides by the 10 real tokens: 0.7000',
    'pad the same sequences to a fixed width of 8. What shipped divides by 24 positions and falls to 0.2917. The masked mean still divides by 10: 0.7000',
    'Padding alone moved what shipped from 0.4667 to 0.2917, and the masked mean did not move',
    'Practice variation: count every sequence the same. The row means are 0.40, 0.80 and 1.30, and their mean is 0.8333']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('the sequences appear one at a time, the padding in its own step, and the wider columns in theirs', () => {
  const intro = beatOf('intro');
  let previous = 0;
  for (let t = intro.start; t < intro.start + intro.duration; t += 0.05) {
    const at = scene(t);
    const shown = at.rows.filter((row) => row.shown).length;
    assert.ok(shown >= previous && shown - previous <= 1, `rows at ${t}`);
    previous = shown;
    assert.equal(count(at, (cell) => !cell.real && cell.alpha > 0), 0, 'no padding before its step');
    assert.equal(count(at, (cell) => cell.real && cell.alpha === 1), at.rows.slice(0, shown).reduce((sum, row) => sum + row.length, 0));
    assert.equal(at.columns, shown === 0 ? 0 : 5);
  }
  assert.equal(previous, 3);
  const pad = beatOf('pad');
  const padded = scene(pad.start + 1.2);
  assert.equal(count(padded, (cell) => cell.alpha === 1), 15, 'the rectangle of five columns is complete');
  assert.equal(count(padded, (cell) => cell.alpha > 0 && cell.maskAlpha > 0), 0, 'the mask is written after the padding');
  const masked = scene(pad.start + 2.4);
  assert.deepEqual(masked.rows.map((row) => row.cells.slice(0, 5).map((cell) => (cell.maskAlpha === 1 ? (cell.real ? 1 : 0) : null))), trace.narrow.mask);
  assert.equal(masked.columns, 5);
  const widen = beatOf('widen');
  assert.equal(count(scene(widen.start + 0.2), (cell) => cell.alpha > 0), 15);
  const wide = scene(widen.start + 1.1);
  assert.equal(count(wide, (cell) => cell.alpha === 1), 24);
  assert.equal(wide.columns, 8);
  assert.deepEqual(wide.rows.map((row) => row.cells.map((cell) => (cell.real ? 1 : 0))), trace.wide.mask);
});

test('each mean marks exactly the cells it divides by', () => {
  const shipped = scene(beatOf('shipped').start + 2);
  assert.equal(count(shipped, (cell) => cell.amber === 1), 15, 'what shipped counts every position of the rectangle');
  assert.equal(count(shipped, (cell) => cell.green > 0), 0);
  const masked = scene(beatOf('masked').start + 2);
  assert.equal(count(masked, (cell) => cell.amber > 0), 0);
  assert.equal(count(masked, (cell) => cell.green === 1), 10, 'the masked mean counts the real tokens');
  assert.ok(cellsOf(masked).every((cell) => (cell.green === 1) === cell.real));
  const widened = scene(beatOf('widen').start + 3);
  assert.equal(count(widened, (cell) => cell.amber === 1), 24, 'what shipped now counts 24 positions');
  assert.equal(count(widened, (cell) => cell.green === 1), 10, 'the masked mean still counts 10');
  for (let t = 0; t <= timeline.duration; t += 0.1) {
    const at = scene(t);
    assert.ok(cellsOf(at).every((cell) => cell.amber === 0 || cell.alpha === 1), `an outline needs its cell at ${t}`);
    assert.ok(cellsOf(at).every((cell) => cell.green === 0 || cell.real), `green only on real tokens at ${t}`);
  }
});

test('the results are written in the order they are explained', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const at = scene(t);
    const { narrowShipped, narrowMasked, wideShipped, wideMasked } = at.readouts;
    if (narrowMasked > 0) assert.equal(narrowShipped, 1, `at ${t}`);
    if (wideShipped > 0) assert.equal(narrowMasked, 1, `at ${t}`);
    if (wideMasked > 0) assert.equal(wideShipped, 1, `at ${t}`);
    if (at.compare > 0) assert.equal(wideMasked, 1, `at ${t}`);
    if (at.rows.some((row) => row.meanAlpha > 0)) assert.equal(at.compare, 1, `at ${t}`);
    if (at.practice > 0) assert.ok(at.rows.every((row) => row.meanAlpha === 1), `the practice line follows the row means at ${t}`);
    const means = at.rows.map((row) => row.meanAlpha);
    assert.ok(means[0] >= means[1] && means[1] >= means[2], `row means appear top to bottom at ${t}`);
  }
  assert.equal(scene(beatOf('shipped').start + 1).readouts.narrowShipped, 0);
  assert.equal(scene(beatOf('shipped').start + 2).readouts.narrowShipped, 1);
  assert.equal(scene(beatOf('masked').start + 2).readouts.narrowMasked, 1);
  const widen = beatOf('widen');
  assert.deepEqual([scene(widen.start + 2.3).readouts.wideShipped, scene(widen.start + 2.3).readouts.wideMasked], [1, 0]);
  assert.equal(scene(widen.start + 3.1).readouts.wideMasked, 1);
  assert.equal(scene(beatOf('compare').start - 0.01).compare, 0);
  assert.equal(scene(beatOf('practice').start + 0.3).practice, 0);
});

test('the final scene holds the wide batch, both means at both widths, and the practice line', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual([end.columns, end.compare, end.practice, end.practiceValue, end.total], [8, 1, 1, 0.833333, 7]);
  assert.deepEqual(end.readouts, { narrowShipped: 1, narrowMasked: 1, wideShipped: 1, wideMasked: 1 });
  assert.deepEqual(end.rows.map((row) => [row.number, row.length, row.sum, row.mean, row.shown, row.meanAlpha]),
    [[1, 5, 2, 0.4, true, 1], [2, 3, 2.4, 0.8, true, 1], [3, 2, 2.6, 1.3, true, 1]]);
  assert.equal(count(end, (cell) => cell.alpha === 1), 24);
  assert.equal(count(end, (cell) => cell.maskAlpha === 1), 24);
  assert.equal(count(end, (cell) => cell.amber > 0), 0);
  assert.equal(count(end, (cell) => cell.green === 1), 10);
  assert.deepEqual(end.rows[1].cells.map((cell) => cell.value), [0.9, 0.7, 0.8, 9.9, 9.9, 9.9, 9.9, 9.9]);
  assert.deepEqual([end.narrow.shipped, end.narrow.masked, end.wide.shipped, end.wide.masked], [0.466667, 0.7, 0.291667, 0.7]);
});

test('every sampled moment is consistent: three rows of eight cells, values in range', () => {
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const at = scene(t);
    assert.ok(at.caption.length > 20, `caption at ${t}`);
    assert.equal(at.rows.length, 3);
    for (const row of at.rows) {
      assert.equal(row.cells.length, 8);
      assert.equal(row.cells.filter((cell) => cell.real).length, row.length);
      assert.ok(row.meanAlpha >= 0 && row.meanAlpha <= 1);
      for (const cell of row.cells) for (const value of [cell.alpha, cell.maskAlpha, cell.amber, cell.green]) assert.ok(value >= 0 && value <= 1);
    }
    for (const value of [...Object.values(at.readouts), at.compare, at.practice, at.wideAlpha]) assert.ok(value >= 0 && value <= 1);
    assert.ok([0, 5, 8].includes(at.columns));
  }
});

test('drawScene runs against a bare 2D context at sampled moments', () => {
  const calls = new Set();
  const ctx = new Proxy({}, {
    get: (target, key) => (key === 'canvas' ? { width: W, height: H } : (...args) => { calls.add(String(key)); return undefined; }),
    set: () => true,
  });
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  drawScene(ctx, scene(timeline.duration));
  for (const needed of ['fillRect', 'fillText', 'strokeRect', 'setLineDash']) assert.ok(calls.has(needed), needed);
});

// ---------------------------------------------------------------- the motion
// The cells slide in (real tokens from the left, padding from the right), an outline grows out of the middle of
// each cell as a mean counts it (every position for what shipped, the real tokens only for the masked mean), and
// each mean grows as a bar under its line.
const drawnAt = (seconds) => frame(W, H, scene, drawScene, seconds);
const END = scene(timeline.duration);
const cellAt = (r, c) => [GRID_X + c * PITCH_X, GRID_Y + r * PITCH_Y];

test('real tokens slide in from the left and padding from the right, and every cell ends in its place', () => {
  const slid = { real: false, pad: false };
  for (const kind of ['intro', 'pad', 'widen']) for (const t of momentsOf(timeline, kind)) {
    const drawn = drawnAt(t);
    for (const rect of drawn.rects.filter((item) => item.w === CELL_W && item.h === CELL_H)) {
      const r = Math.round((rect.y - GRID_Y) / PITCH_Y);
      const c = Math.round((rect.x - GRID_X) / PITCH_X);
      const [x] = cellAt(r, c);
      assert.ok(rect.x <= x + 1e-9 && rect.x >= x - 30 - 1e-9, `a real token comes from the left at ${t}`);
      if (rect.x < x - 1) slid.real = true;
    }
    for (const box of drawn.strokes.filter((item) => item.color === '#9aa5bd' && close(item.w, CELL_W - 1) && item.y < 250)) {
      const [x] = cellAt(0, Math.round((box.x - 0.5 - GRID_X) / PITCH_X));
      if (box.x > x + 1.5) slid.pad = true;
    }
  }
  assert.deepEqual(slid, { real: true, pad: true });
});

test('an outline grows out of the middle of each cell a mean counts: every position for what shipped, real tokens only for the masked mean', () => {
  const outlines = (t, color) => drawnAt(t).strokes.filter((item) => item.color === color && item.y < 250);
  for (const [kind, color, inset, full] of [['shipped', '#f0b94b', -1, 15], ['masked', '#62d98a', 3, 10], ['widen', '#f0b94b', -1, 24]]) {
    let growing = 0;
    for (const t of momentsOf(timeline, kind)) for (const box of outlines(t, color)) {
      const r = Math.round((box.y + box.h / 2 - GRID_Y - CELL_H / 2) / PITCH_Y);
      const c = Math.round((box.x + box.w / 2 - GRID_X - CELL_W / 2) / PITCH_X);
      const [x, y] = cellAt(r, c);
      assert.ok(close(box.x + box.w / 2, x + CELL_W / 2, 1e-6) && close(box.y + box.h / 2, y + CELL_H / 2, 1e-6), `a ${color} outline is centred on its cell at ${t}`);
      if (box.w < CELL_W - 2 * inset - 1) growing += 1;
    }
    assert.ok(growing > 0, `${kind}: outlines are seen growing`);
    const end = outlines(timeline.beats.find((item) => item.kind === kind).start + timeline.beats.find((item) => item.kind === kind).duration - 0.01, color).filter((box) => close(box.w, CELL_W - 2 * inset));
    assert.equal(end.length, full, `${kind}: ${full} cells counted at the end of the step`);
  }
});

test('each mean grows as a bar under its line: padding shortens what shipped and leaves the masked mean as it was', () => {
  const bars = drawnAt(timeline.duration).rects.filter((rect) => rect.h === MEAN_BAR.high).map((rect) => [rect.x, rect.y, micro(rect.w), rect.color]);
  assert.deepEqual(bars, [
    [TABLE_X[0], TABLE_Y + 24 + MEAN_BAR.below, micro(END.narrow.shipped * MEAN_BAR.per), '#f0b94b'], [TABLE_X[1], TABLE_Y + 24 + MEAN_BAR.below, micro(END.wide.shipped * MEAN_BAR.per), '#f0b94b'],
    [TABLE_X[0], TABLE_Y + 48 + MEAN_BAR.below, micro(END.narrow.masked * MEAN_BAR.per), '#62d98a'], [TABLE_X[1], TABLE_Y + 48 + MEAN_BAR.below, micro(END.wide.masked * MEAN_BAR.per), '#62d98a']]);
  assert.ok(bars[1][2] < bars[0][2] && bars[3][2] === bars[2][2], 'what shipped falls with the width, the masked mean stays');
});

// ------------------------------------------------------------------ further inputs
// After each rest the figure pads two further batches, each traced by the Python solution in alternate-traces.json:
// two sequences of 6 and 2 tokens, padded with 0.0 to a width of 6 and then 8, where the long row is the heavy one, so
// counting every sequence the same (0.6500) lands below the masked mean (0.8250); then three sequences of 4, 1 and 2
// tokens, padded with 1.0 to a width of 4 and then 7, where the one-token row's 2.10 lifts the practice to 1.1167 over
// a masked mean of 0.7857. Each must replay its stored trace; its captions must say what its batch gives; its cells,
// outlines and bars must move and stand as the lesson's do, at its own places; and every text must stay on the canvas
// and apart from the others.
import { refuse, EM, INFO_X } from '../scenarios/mask-padding-in-token-level-loss/visuals/maskModel.js';

const alternateTraces = read('../scenarios/mask-padding-in-token-level-loss/python/fixtures/alternate-traces.json');
// A further input the model refuses fails the further tests one by one and leaves the lesson's own to run.
const runOf = (input, label, stored) => {
  try {
    const own = buildTrace(input);
    return { label, data: input, stored, trace: own, timeline: buildTimeline(own, input) };
  } catch (error) {
    return { label, data: input, stored, error, trace: null, timeline: { beats: [], markers: [], duration: 0 } };
  }
};
const alternates = read('../scenarios/mask-padding-in-token-level-loss/python/fixtures/alternate-inputs.json')
  .map((input, index) => runOf(input, `input ${index + 2}`, alternateTraces[index]));
const lessonRun = { label: 'the lesson', data, stored: expected, trace, timeline };
const everyRun = [lessonRun, ...alternates];
const sceneFor = (run, seconds) => sceneAt(run.timeline, run.trace, run.data, seconds);
const drawnFor = (run, seconds) => frame(W, H, (at) => sceneFor(run, at), drawScene, seconds);
const beatIn = (run, kind) => run.timeline.beats.find((beat) => beat.kind === kind);
const widthsOf = (run) => [run.trace.narrow.width, run.trace.wide.width];
const COLOUR = { ink: '#e9edf6', dim: '#9aa5bd', green: '#62d98a', amber: '#f0b94b', cell: '#151c2b' };
// The captions a batch gives, written again from its losses alone in whole tenths, without the model's trace or
// timeline: the sums and the total in tenths, the row means in hundredths, and each mean as a count of
// ten-thousandths rounded from exact integers (no drawable batch sits on a tie).
const captionsFrom = (input) => {
  const tenths = input.sequences.map((row) => row.map((value) => Math.round(value * 10)));
  const n = tenths.length;
  const lengths = tenths.map((row) => row.length);
  const sums = tenths.map((row) => row.reduce((sum, value) => sum + value, 0));
  const total = sums.reduce((sum, value) => sum + value, 0);
  const tokens = lengths.reduce((sum, value) => sum + value, 0);
  const [first, second] = input.widths;
  const two = (k) => `${Math.floor(k / 100)}.${String(k % 100).padStart(2, '0')}`;
  const four = (num, den) => { const k = Math.round((10000 * num) / den); return `${Math.floor(k / 10000)}.${String(k % 10000).padStart(4, '0')}`; };
  const list = (values) => `${values.slice(0, -1).join(', ')} and ${values[values.length - 1]}`;
  const junk = Math.round(input.junk * 10);
  const means = sums.map((sum, r) => Math.round((10 * sum) / lengths[r]));
  const [narrow, wide, masked] = [four(total, 10 * n * first), four(total, 10 * n * second), four(total, 10 * tokens)];
  return [
    `${n} sequences of ${list(lengths)} tokens. At each token there is a loss: how far the student is from the teacher there. The sums are ${list(sums.map((sum) => two(10 * sum)))}.`,
    `A batch is a rectangle, so the short rows are padded to a width of ${first}. A padding position still gets a number, ${Math.floor(junk / 10)}.${junk % 10} here, and it means nothing. The mask is 1 at a real token and 0 at padding.`,
    `What shipped zeroed the padding and then divided by every position: ${two(10 * total)} / ${n * first} = ${narrow}.`,
    `The masked mean adds the same ${two(10 * total)} and divides by the ${tokens} real tokens: ${masked}. That is the loss of an average token.`,
    `Now pad the same sequences to a fixed width of ${second}. What shipped divides by ${n * second} positions and falls to ${wide}. The masked mean still divides by ${tokens}: ${masked}.`,
    `Nothing about the model changed. Padding alone moved what shipped from ${narrow} to ${wide}, and the masked mean did not move.`,
    `Practice variation: count every sequence the same. The row means are ${list(means.map(two))}, and their mean is ${four(means.reduce((sum, mean) => sum + mean, 0), 100 * n)}.`,
  ];
};
const refusal = (input) => { try { buildTrace(input); return null; } catch (error) { return error.message; } };
const because = (why) => `this input cannot be drawn truthfully: ${why}`;
const throws = (input, why, what) => assert.equal(refusal(input), because(why), what);
const fits = (input, what) => assert.equal(refusal(input), null, what);
const edit = (input, change) => { const out = structuredClone(input); change(out); return out; };
const tracedRefusal = (input, change) => {
  const edited = structuredClone(buildTrace(input));
  change(edited);
  try { refuse(edited, input); return null; } catch (error) { return error.message; }
};
const tracedThrows = (input, change, why, what) => assert.equal(tracedRefusal(input, change), because(why), what);
const tracedFits = (input, change, what) => assert.equal(tracedRefusal(input, change), null, what);
// The lesson's own captions as published before the further inputs.
const PUBLISHED = [
  "3 sequences of 5, 3 and 2 tokens. At each token there is a loss: how far the student is from the teacher there. The sums are 2.00, 2.40 and 2.60.",
  "A batch is a rectangle, so the short rows are padded to a width of 5. A padding position still gets a number, 9.9 here, and it means nothing. The mask is 1 at a real token and 0 at padding.",
  "What shipped zeroed the padding and then divided by every position: 7.00 / 15 = 0.4667.",
  "The masked mean adds the same 7.00 and divides by the 10 real tokens: 0.7000. That is the loss of an average token.",
  "Now pad the same sequences to a fixed width of 8. What shipped divides by 24 positions and falls to 0.2917. The masked mean still divides by 10: 0.7000.",
  "Nothing about the model changed. Padding alone moved what shipped from 0.4667 to 0.2917, and the masked mean did not move.",
  "Practice variation: count every sequence the same. The row means are 0.40, 0.80 and 1.30, and their mean is 0.8333.",
];

test('the further inputs replay what the Python solution does, and their captions say what each input shows', () => {
  assert.equal(alternates.length, 2);
  for (const run of alternates) {
    assert.equal(run.error, undefined, `${run.label} is drawn`);
    assert.deepEqual(run.trace, run.stored, `${run.label}: the trace the lesson's Python wrote`);
  }
  for (const run of everyRun) assert.deepEqual(run.timeline.beats.map((beat) => beat.caption), captionsFrom(run.data), `${run.label}: the captions its batch gives`);
  assert.deepEqual(alternates.map((run) => run.timeline.beats.map((beat) => beat.caption)), [[
    '2 sequences of 6 and 2 tokens. At each token there is a loss: how far the student is from the teacher there. The sums are 6.00 and 0.60.',
    'A batch is a rectangle, so the short rows are padded to a width of 6. A padding position still gets a number, 0.0 here, and it means nothing. The mask is 1 at a real token and 0 at padding.',
    'What shipped zeroed the padding and then divided by every position: 6.60 / 12 = 0.5500.',
    'The masked mean adds the same 6.60 and divides by the 8 real tokens: 0.8250. That is the loss of an average token.',
    'Now pad the same sequences to a fixed width of 8. What shipped divides by 16 positions and falls to 0.4125. The masked mean still divides by 8: 0.8250.',
    'Nothing about the model changed. Padding alone moved what shipped from 0.5500 to 0.4125, and the masked mean did not move.',
    'Practice variation: count every sequence the same. The row means are 1.00 and 0.30, and their mean is 0.6500.',
  ], [
    '3 sequences of 4, 1 and 2 tokens. At each token there is a loss: how far the student is from the teacher there. The sums are 1.80, 2.10 and 1.60.',
    'A batch is a rectangle, so the short rows are padded to a width of 4. A padding position still gets a number, 1.0 here, and it means nothing. The mask is 1 at a real token and 0 at padding.',
    'What shipped zeroed the padding and then divided by every position: 5.50 / 12 = 0.4583.',
    'The masked mean adds the same 5.50 and divides by the 7 real tokens: 0.7857. That is the loss of an average token.',
    'Now pad the same sequences to a fixed width of 7. What shipped divides by 21 positions and falls to 0.2619. The masked mean still divides by 7: 0.7857.',
    'Nothing about the model changed. Padding alone moved what shipped from 0.4583 to 0.2619, and the masked mean did not move.',
    'Practice variation: count every sequence the same. The row means are 0.45, 2.10 and 0.80, and their mean is 1.1167.',
  ]]);
});

test("the lesson's own captions are word for word the ones it published before the further inputs", () => {
  assert.deepEqual(timeline.beats.map((beat) => beat.caption), PUBLISHED);
});

test("the further inputs differ from the lesson's own wherever a caption or a picture could slide back to it", () => {
  assert.deepEqual(everyRun.map((run) => run.trace.rows.map((row) => row.length)), [[5, 3, 2], [6, 2], [4, 1, 2]], 'three rows, then two, then a row of one token');
  assert.deepEqual(everyRun.map((run) => [run.data.junk, ...widthsOf(run)]), [[9.9, 5, 8], [0, 6, 8], [1, 4, 7]]);
  assert.deepEqual(everyRun.map((run) => [run.trace.narrow.tokens, run.trace.narrow.positions, run.trace.wide.positions]), [[10, 15, 24], [8, 12, 16], [7, 12, 21]]);
  for (const pick of [(run) => run.trace.total, (run) => run.trace.narrow.masked, (run) => run.trace.narrow.shipped, (run) => run.trace.wide.shipped, (run) => run.trace.practice.value]) {
    assert.equal(new Set(everyRun.map(pick)).size, 3);
  }
  // Counting every sequence the same lands below the masked mean in input 2, where the long row is the heavy one, and
  // above it in the lesson's batch and in input 3.
  assert.deepEqual(everyRun.map((run) => Math.sign(run.trace.practice.value - run.trace.narrow.masked)), [1, -1, 1]);
});

test("each further input: its timeline is the lesson's, seven steps at the same pace, and every caption reads at sixty characters a second or less", () => {
  for (const run of alternates) {
    assert.deepEqual(run.timeline.beats.map((beat) => [beat.kind, beat.start, beat.duration]), timeline.beats.map((beat) => [beat.kind, beat.start, beat.duration]), run.label);
    assert.equal(run.timeline.duration, timeline.duration);
  }
  // The widest batch the limits let through: seven columns of 1.5 in two rows and six in the third, padded with 9.9
  // to 7 and then 8, whose masked mean of 1.5 draws a bar that ends exactly 10 px short of the wider batch's.
  const widest = { sequences: [Array(7).fill(1.5), Array(7).fill(1.5), Array(6).fill(1.5)], junk: 9.9, widths: [7, 8] };
  fits(widest, 'the widest batch');
  const widestRun = runOf(widest, 'the widest batch');
  for (const run of [...everyRun, widestRun]) for (const beat of run.timeline.beats) assert.ok(beat.caption.length / beat.duration <= 60, `${run.label} ${beat.kind}: ${beat.caption.length} characters in ${beat.duration} s`);
  assert.deepEqual(widestRun.timeline.beats.map((beat) => beat.caption.length), [147, 189, 88, 116, 152, 122, 115]);
});

test('each further input: refuse() turns away what the figure cannot draw or its captions cannot state, and draws what just fits', () => {
  const [second, third] = alternates.map((run) => run.data);
  fits(data, 'the lesson');
  fits(second, 'input 2');
  fits(third, 'input 3');
  fits(edit(second, (input) => { input.sequences.push([0.5]); }), 'three rows fit');
  throws(edit(third, (input) => { input.sequences.push([0.5]); }), '4 sequences; the figure has room for 3 rows above its readouts');
  // A row of no tokens is refused before any limit is read: the masked mean of that row alone, taken for the
  // practice's row means, throws.
  assert.throws(() => buildTrace(edit(third, (input) => { input.sequences[1] = []; })), /^Error: no real tokens in the batch$/);
  throws(edit(second, (input) => { input.widths = [7, 8]; }), 'the batch is padded first to 7, not to its longest row of 6; the caption pads only the short rows');
  assert.throws(() => buildTrace(edit(second, (input) => { input.widths = [5, 8]; })), /^Error: a row of 6 tokens does not fit in a width of 5$/);
  tracedFits(second, (edited) => { edited.rows[1].length = 5; });
  tracedThrows(second, (edited) => { edited.rows[1].length = 6; }, 'every row has 6 tokens; the caption pads the short rows');
  tracedFits(second, (edited) => { edited.wide.width = 7; });
  tracedThrows(second, (edited) => { edited.wide.width = 6; }, 'the second width, 6, is no wider than the first, 6; the caption says what shipped falls');
  // Eight columns end at 571, 33 px before the heading "real" at 604; nine end at 632, past it.
  tracedFits(third, (edited) => { edited.wide.width = 8; });
  tracedThrows(third, (edited) => { edited.wide.width = 9; }, '9 columns would run into the counts beside the grid');
  fits(edit(second, (input) => { input.junk = 0.1; }));
  throws(edit(second, (input) => { input.junk = 0.05; }), 'the padding is 0.05, not a whole number of tenths; its cell shows one decimal');
  throws(edit(second, (input) => { input.sequences[0] = [0.95, 1.15, 0.6, 1.1, 0.8, 1.4]; }), 'a loss in row 1 is 0.95, not a whole number of tenths; its cell shows one decimal', 'the same sum, in hundredths');
  fits(edit(second, (input) => { input.junk = 9.9; }));
  throws(edit(second, (input) => { input.junk = 10; }), 'the padding prints as 10.0, too wide for its cell beside its mask');
  throws(edit(second, (input) => { input.junk = -0.1; }), 'the padding prints as -0.1, too wide for its cell beside its mask');
  fits(edit(third, (input) => { input.junk = 2; }));
  throws(edit(third, (input) => { input.junk = 2.1; }), 'the padding, 2.1, is also a real loss in row 2; the fill must not be mistaken for one');
  fits(edit(third, (input) => { input.sequences = [[0, 0, 0, 0], [0.1], [0, 0]]; }));
  throws(edit(third, (input) => { input.sequences = [[0, 0, 0, 0], [0], [0, 0]]; }), 'the losses add to 0.00, so what shipped does not fall when the batch is padded wider');
  fits(edit(third, (input) => { input.sequences[0] = [0.4, 0.6, 0.5, 0.5]; }));
  throws(edit(third, (input) => { input.sequences[0] = [0.4, 0.6, 0.5, 0.4]; }), "row 1's mean, 0.475, is not a whole number of hundredths; the practice line adds the means it shows");
  // Padded to 8, input 2 has 16 positions: 6.8 / 16 is 0.425, and 6.7 / 16 is 0.41875, a tie at four decimals.
  fits(edit(second, (input) => { input.sequences[1] = [0.2, 0.6]; }));
  throws(edit(second, (input) => { input.sequences[1] = [0.2, 0.5]; }), 'what shipped at a width of 8, 0.41875, sits on a rounding tie at four decimals');
  tracedFits(third, (edited) => { edited.narrow.masked = 0.406251; });
  tracedThrows(third, (edited) => { edited.narrow.masked = 0.40625; }, 'the masked mean, 0.40625, sits on a rounding tie at four decimals');
  tracedFits(second, (edited) => { edited.narrow.masked = 1.5; });
  tracedThrows(second, (edited) => { edited.narrow.masked = 1.500001; }, "the masked mean, 1.5000, draws a bar that would reach the wider batch's bars");
  assert.equal(EM, 0.62);
});

test('each further input: the sequences appear one at a time, the padding in its own step, and the wider columns in theirs', () => {
  for (const run of alternates) {
    const [first, second] = widthsOf(run);
    const n = run.trace.rows.length;
    const intro = beatIn(run, 'intro');
    let previous = 0;
    for (let t = intro.start; t < intro.start + intro.duration; t += 0.05) {
      const at = sceneFor(run, t);
      const shown = at.rows.filter((row) => row.shown).length;
      assert.ok(shown >= previous && shown - previous <= 1, `${run.label}: rows at ${t}`);
      previous = shown;
      assert.equal(count(at, (cell) => !cell.real && cell.alpha > 0), 0, `${run.label}: no padding before its step`);
      assert.equal(count(at, (cell) => cell.real && cell.alpha === 1), at.rows.slice(0, shown).reduce((sum, row) => sum + row.length, 0));
      assert.equal(at.columns, shown === 0 ? 0 : first);
    }
    assert.equal(previous, n);
    const pad = beatIn(run, 'pad');
    assert.equal(count(sceneFor(run, pad.start + 1.2), (cell) => cell.alpha === 1), n * first, `${run.label}: the rectangle of ${first} columns is complete`);
    assert.equal(count(sceneFor(run, pad.start + 1.2), (cell) => cell.alpha > 0 && cell.maskAlpha > 0), 0, `${run.label}: the mask is written after the padding`);
    const masked = sceneFor(run, pad.start + 2.4);
    assert.deepEqual(masked.rows.map((row) => row.cells.slice(0, first).map((cell) => (cell.maskAlpha === 1 ? (cell.real ? 1 : 0) : null))), run.trace.narrow.mask);
    assert.equal(count(masked, (cell) => cell.alpha > 0), n * first, `${run.label}: nothing past the first width yet`);
    const widen = beatIn(run, 'widen');
    assert.equal(count(sceneFor(run, widen.start + 0.2), (cell) => cell.alpha > 0), n * first);
    const wide = sceneFor(run, widen.start + 1.1);
    assert.equal(count(wide, (cell) => cell.alpha === 1), n * second);
    assert.equal(wide.columns, second);
    assert.deepEqual(wide.rows.map((row) => row.cells.map((cell) => (cell.real ? 1 : 0))), run.trace.wide.mask);
  }
});

test('each further input: each mean marks exactly the cells it divides by', () => {
  for (const run of alternates) {
    const [first, second] = widthsOf(run);
    const n = run.trace.rows.length;
    const tokens = run.trace.narrow.tokens;
    const shipped = sceneFor(run, beatIn(run, 'shipped').start + 2);
    assert.equal(count(shipped, (cell) => cell.amber === 1), n * first, `${run.label}: what shipped counts every position of the rectangle`);
    assert.equal(count(shipped, (cell) => cell.green > 0), 0);
    const masked = sceneFor(run, beatIn(run, 'masked').start + 2);
    assert.equal(count(masked, (cell) => cell.amber > 0), 0);
    assert.equal(count(masked, (cell) => cell.green === 1), tokens, `${run.label}: the masked mean counts the real tokens`);
    assert.ok(cellsOf(masked).every((cell) => (cell.green === 1) === cell.real));
    const widened = sceneFor(run, beatIn(run, 'widen').start + 3);
    assert.equal(count(widened, (cell) => cell.amber === 1), n * second, `${run.label}: what shipped now counts ${n * second} positions`);
    assert.equal(count(widened, (cell) => cell.green === 1), tokens, `${run.label}: the masked mean still counts ${tokens}`);
    for (let t = 0; t <= run.timeline.duration; t += 0.1) {
      const at = sceneFor(run, t);
      assert.ok(cellsOf(at).every((cell) => cell.amber === 0 || cell.alpha === 1), `${run.label}: an outline needs its cell at ${t}`);
      assert.ok(cellsOf(at).every((cell) => cell.green === 0 || cell.real), `${run.label}: green only on real tokens at ${t}`);
    }
  }
});

test('each further input: the results are written in the order they are explained, and the row means slide in one after another', () => {
  for (const run of alternates) {
    let staggered = 0;
    for (let t = 0; t <= run.timeline.duration; t += 0.05) {
      const at = sceneFor(run, t);
      const { narrowShipped, narrowMasked, wideShipped, wideMasked } = at.readouts;
      if (narrowMasked > 0) assert.equal(narrowShipped, 1, `${run.label} at ${t}`);
      if (wideShipped > 0) assert.equal(narrowMasked, 1, `${run.label} at ${t}`);
      if (wideMasked > 0) assert.equal(wideShipped, 1, `${run.label} at ${t}`);
      if (at.compare > 0) assert.equal(wideMasked, 1, `${run.label} at ${t}`);
      if (at.rows.some((row) => row.meanAlpha > 0)) assert.equal(at.compare, 1, `${run.label} at ${t}`);
      if (at.practice > 0) assert.ok(at.rows.every((row) => row.meanAlpha === 1), `${run.label}: the practice line follows the row means at ${t}`);
      const means = at.rows.map((row) => row.meanAlpha);
      means.slice(1).forEach((value, index) => assert.ok(value <= means[index], `${run.label}: row means appear top to bottom at ${t}`));
      if (means[0] > 0 && means[means.length - 1] === 0) staggered += 1;
    }
    assert.ok(staggered > 0, `${run.label}: the first row's mean is on its way while the last has not begun`);
    // Each row's mean slides in from 20 px to the right of its column and stops there.
    const slid = new Set();
    for (const t of momentsOf(run.timeline, 'practice')) {
      for (const item of drawnFor(run, t).texts.filter((entry) => entry.color === COLOUR.amber && entry.align === 'right' && entry.y > GRID_Y && entry.y < TABLE_Y - 20)) {
        assert.ok(item.x >= INFO_X[2] - 1e-9 && item.x <= INFO_X[2] + 20 + 1e-9, `${run.label}: a row mean comes from the right at ${t}`);
        if (item.x > INFO_X[2] + 1) slid.add(Math.round((item.y - 23 - GRID_Y) / PITCH_Y));
      }
    }
    assert.deepEqual([...slid].sort(), run.trace.rows.map((_, r) => r), `${run.label}: every row's mean is seen sliding in`);
    const rest = drawnFor(run, run.timeline.duration).texts.filter((entry) => entry.color === COLOUR.amber && entry.align === 'right' && entry.y > GRID_Y && entry.y < TABLE_Y - 20);
    assert.deepEqual(rest.map((item) => [item.x, item.y]), run.trace.rows.map((_, r) => [INFO_X[2], GRID_Y + r * PITCH_Y + 23]), run.label);
  }
});

test('each further input: the final scene holds the wide batch, both means at both widths, and the practice line', () => {
  for (const run of alternates) {
    const [, second] = widthsOf(run);
    const n = run.trace.rows.length;
    const end = sceneFor(run, run.timeline.duration);
    assert.equal(end.finished, true);
    assert.deepEqual([end.columns, end.compare, end.practice, end.practiceValue, end.total], [second, 1, 1, run.trace.practice.value, run.trace.total]);
    assert.deepEqual(end.readouts, { narrowShipped: 1, narrowMasked: 1, wideShipped: 1, wideMasked: 1 });
    assert.deepEqual(end.rows.map((row) => [row.number, row.length, row.sum, row.mean, row.shown, row.meanAlpha]),
      run.trace.rows.map((row, r) => [r + 1, row.length, row.sum, row.mean, true, 1]));
    assert.equal(count(end, (cell) => cell.alpha === 1), n * second);
    assert.equal(count(end, (cell) => cell.maskAlpha === 1), n * second);
    assert.equal(count(end, (cell) => cell.amber > 0), 0);
    assert.equal(count(end, (cell) => cell.green === 1), run.trace.narrow.tokens);
    assert.deepEqual(end.rows.map((row) => row.cells.map((cell) => cell.value)), run.data.sequences.map((row) => [...row, ...Array(second - row.length).fill(run.data.junk)]));
  }
});

test('each further input: real tokens slide in from the left and padding from the right, every cell seen on its way, and every cell ends in its place', () => {
  for (const run of alternates) {
    const [, second] = widthsOf(run);
    const slid = new Set();
    for (const kind of ['intro', 'pad', 'widen']) for (const t of momentsOf(run.timeline, kind)) {
      const drawn = drawnFor(run, t);
      for (const rect of drawn.rects.filter((item) => item.w === CELL_W && item.h === CELL_H && item.color === COLOUR.cell)) {
        const r = Math.round((rect.y - GRID_Y) / PITCH_Y);
        const c = Math.round((rect.x - GRID_X) / PITCH_X);
        const [x, y] = cellAt(r, c);
        assert.ok(rect.y === y && rect.x <= x + 1e-9 && rect.x >= x - 30 - 1e-9, `${run.label}: a real token comes from the left at ${t}`);
        assert.ok(c < run.trace.rows[r].length, `${run.label}: a filled cell is a real token`);
        if (rect.x < x - 1) slid.add(`real ${r},${c}`);
      }
      for (const box of drawn.strokes.filter((item) => item.color === COLOUR.dim && close(item.w, CELL_W - 1) && item.y < 250)) {
        const r = Math.round((box.y - 0.5 - GRID_Y) / PITCH_Y);
        const c = Math.round((box.x - 0.5 - GRID_X) / PITCH_X);
        const [x] = cellAt(r, c);
        assert.ok(box.x - 0.5 >= x - 1e-9 && box.x - 0.5 <= x + 30 + 1e-9, `${run.label}: padding comes from the right at ${t}`);
        assert.ok(c >= run.trace.rows[r].length, `${run.label}: a dashed cell is padding`);
        if (box.x - 0.5 > x + 1) slid.add(`pad ${r},${c}`);
      }
    }
    const every = run.trace.rows.flatMap((row, r) => Array.from({ length: second }, (_, c) => `${c < row.length ? 'real' : 'pad'} ${r},${c}`));
    assert.deepEqual([...slid].sort(), every.sort(), `${run.label}: every cell is seen sliding in`);
    const end = drawnFor(run, run.timeline.duration);
    const fills = end.rects.filter((item) => item.w === CELL_W && item.h === CELL_H && item.color === COLOUR.cell).map((rect) => [rect.x, rect.y]);
    const dashes = end.strokes.filter((item) => item.color === COLOUR.dim && close(item.w, CELL_W - 1) && item.y < 250).map((box) => [box.x, box.y]);
    assert.deepEqual(fills, run.trace.rows.flatMap((row, r) => Array.from({ length: row.length }, (_, c) => cellAt(r, c))), run.label);
    assert.deepEqual(dashes, run.trace.rows.flatMap((row, r) => Array.from({ length: second - row.length }, (_, k) => cellAt(r, row.length + k).map((value) => value + 0.5))), run.label);
  }
});

test('each further input: an outline grows out of the middle of each cell a mean counts, one cell after another in reading order', () => {
  for (const run of alternates) {
    const [first, second] = widthsOf(run);
    const n = run.trace.rows.length;
    const outlines = (t, color) => drawnFor(run, t).strokes.filter((item) => item.color === color && item.y < 250);
    for (const [kind, color, inset, full] of [['shipped', COLOUR.amber, -1, n * first], ['masked', COLOUR.green, 3, run.trace.narrow.tokens], ['widen', COLOUR.amber, -1, n * second]]) {
      let growing = 0;
      for (const t of momentsOf(run.timeline, kind)) for (const box of outlines(t, color)) {
        const r = Math.round((box.y + box.h / 2 - GRID_Y - CELL_H / 2) / PITCH_Y);
        const c = Math.round((box.x + box.w / 2 - GRID_X - CELL_W / 2) / PITCH_X);
        const [x, y] = cellAt(r, c);
        assert.ok(close(box.x + box.w / 2, x + CELL_W / 2, 1e-6) && close(box.y + box.h / 2, y + CELL_H / 2, 1e-6), `${run.label}: a ${kind} outline is centred on its cell at ${t}`);
        if (box.w < CELL_W - 2 * inset - 1) growing += 1;
      }
      assert.ok(growing > 0, `${run.label} ${kind}: outlines are seen growing`);
      const beat = beatIn(run, kind);
      const end = outlines(beat.start + beat.duration - 0.01, color).filter((box) => close(box.w, CELL_W - 2 * inset));
      assert.equal(end.length, full, `${run.label} ${kind}: ${full} cells counted at the end of the step`);
    }
    // In reading order no cell's outline leads the one before it, and the first is under way while the last waits.
    const orders = {
      shipped: (at) => at.rows.flatMap((row) => row.cells.slice(0, first).map((cell) => cell.amberGrow)),
      masked: (at) => at.rows.flatMap((row) => row.cells.filter((cell) => cell.real).map((cell) => cell.greenGrow)),
      widen: (at) => at.rows.flatMap((row) => row.cells.slice(first).map((cell) => cell.amberGrow)),
    };
    for (const [kind, order] of Object.entries(orders)) {
      let staggered = 0;
      for (const t of momentsOf(run.timeline, kind)) {
        const grow = order(sceneFor(run, t));
        grow.slice(1).forEach((value, index) => assert.ok(value <= grow[index], `${run.label} ${kind}: cell ${index + 2} leads cell ${index + 1} at ${t}`));
        if (grow[0] > 0 && grow[grow.length - 1] === 0) staggered += 1;
      }
      assert.ok(staggered > 0, `${run.label} ${kind}: the first outline grows while the last has not begun`);
    }
  }
});

test('each further input: each mean grows as a bar under its line: padding shortens what shipped and leaves the masked mean as it was', () => {
  for (const run of alternates) {
    const end = sceneFor(run, run.timeline.duration);
    const barsAt = (t) => drawnFor(run, t).rects.filter((rect) => rect.h === MEAN_BAR.high).map((rect) => [rect.x, rect.y, micro(rect.w), rect.color]);
    const bars = barsAt(run.timeline.duration);
    assert.deepEqual(bars, [
      [TABLE_X[0], TABLE_Y + 24 + MEAN_BAR.below, micro(end.narrow.shipped * MEAN_BAR.per), COLOUR.amber], [TABLE_X[1], TABLE_Y + 24 + MEAN_BAR.below, micro(end.wide.shipped * MEAN_BAR.per), COLOUR.amber],
      [TABLE_X[0], TABLE_Y + 48 + MEAN_BAR.below, micro(end.narrow.masked * MEAN_BAR.per), COLOUR.green], [TABLE_X[1], TABLE_Y + 48 + MEAN_BAR.below, micro(end.wide.masked * MEAN_BAR.per), COLOUR.green]], run.label);
    assert.ok(bars[1][2] < bars[0][2] && bars[3][2] === bars[2][2], `${run.label}: what shipped falls with the width, the masked mean stays`);
    assert.ok(TABLE_X[0] + bars[2][2] <= TABLE_X[1] - 10, `${run.label}: the masked mean's bar stops short of the wider batch's`);
    for (const [kind, index] of [['shipped', 0], ['masked', 2], ['widen', 1], ['widen', 3]]) {
      const widths = momentsOf(run.timeline, kind).map((t) => barsAt(t).find((bar) => bar[0] === bars[index][0] && bar[1] === bars[index][1])?.[2] ?? 0);
      assert.ok(widths.some((w) => w > 0 && w < bars[index][2]), `${run.label}: bar ${index + 1} is seen growing in ${kind}`);
      widths.slice(1).forEach((w, i) => assert.ok(w >= widths[i], `${run.label}: bar ${index + 1} never shrinks in ${kind}`));
    }
  }
});

test('each further input: the grid, the row facts, the readouts and the lines under them say its own numbers', () => {
  const textsAt = (run) => drawnFor(run, run.timeline.duration).texts;
  const table = alternates.map((run) => textsAt(run).filter((item) => item.y >= TABLE_Y - 1 && item.y <= TABLE_Y + 109).map((item) => item.text));
  assert.deepEqual(table, [[
    'padded to 6', 'padded to 8', 'what shipped', '6.60 / 12 positions = 0.5500', '6.60 / 16 positions = 0.4125',
    'masked mean', '6.60 / 8 real tokens = 0.8250', '6.60 / 8 real tokens = 0.8250',
    'padding alone moved what shipped from 0.5500 to 0.4125; the masked mean did not move',
    'practice: every sequence counts the same: (1.00 + 0.30) / 2 = 0.6500',
  ], [
    'padded to 4', 'padded to 7', 'what shipped', '5.50 / 12 positions = 0.4583', '5.50 / 21 positions = 0.2619',
    'masked mean', '5.50 / 7 real tokens = 0.7857', '5.50 / 7 real tokens = 0.7857',
    'padding alone moved what shipped from 0.4583 to 0.2619; the masked mean did not move',
    'practice: every sequence counts the same: (0.45 + 2.10 + 0.80) / 3 = 1.1167',
  ]]);
  const facts = alternates.map((run) => textsAt(run).filter((item) => item.x >= INFO_X[0] - 1 && item.y > GRID_Y && item.y < TABLE_Y - 20).map((item) => item.text));
  assert.deepEqual(facts, [['6', '6.00', '1.00', '2', '0.60', '0.30'], ['4', '1.80', '0.45', '1', '2.10', '2.10', '2', '1.60', '0.80']]);
  const heads = alternates.map((run) => textsAt(run).filter((item) => item.y === GRID_Y - 12).map((item) => item.text));
  assert.deepEqual(heads, [['position', '1', '2', '3', '4', '5', '6', '7', '8', 'real', 'sum', 'mean'], ['position', '1', '2', '3', '4', '5', '6', '7', 'real', 'sum', 'mean']]);
  const cells = alternates.map((run) => textsAt(run).filter((item) => item.y > GRID_Y && item.y < TABLE_Y - 20 && item.align === 'center').map((item) => item.text));
  assert.deepEqual(cells, [
    ['0.9', '1.2', '0.6', '1.1', '0.8', '1.4', '0.0', '0.0', '0.2', '0.4', '0.0', '0.0', '0.0', '0.0', '0.0', '0.0'],
    ['0.4', '0.6', '0.5', '0.3', '1.0', '1.0', '1.0', '2.1', '1.0', '1.0', '1.0', '1.0', '1.0', '1.0', '0.7', '0.9', '1.0', '1.0', '1.0', '1.0', '1.0'],
  ]);
  const labels = alternates.map((run) => textsAt(run).filter((item) => item.text.startsWith('row ')).map((item) => item.text));
  assert.deepEqual(labels, [['row 1', 'row 2'], ['row 1', 'row 2', 'row 3']]);
});

test('each further input: every sampled moment is consistent: its rows of cells, values in range', () => {
  for (const run of alternates) {
    const [first, second] = widthsOf(run);
    for (let t = 0; t <= run.timeline.duration; t += 0.2) {
      const at = sceneFor(run, t);
      assert.ok(at.caption.length > 20, `${run.label}: caption at ${t}`);
      assert.equal(at.rows.length, run.trace.rows.length);
      for (const row of at.rows) {
        assert.equal(row.cells.length, second);
        assert.equal(row.cells.filter((cell) => cell.real).length, row.length);
        assert.ok(row.meanAlpha >= 0 && row.meanAlpha <= 1);
        for (const cell of row.cells) for (const value of [cell.alpha, cell.maskAlpha, cell.amber, cell.green, cell.enter, cell.amberGrow, cell.greenGrow]) assert.ok(value >= 0 && value <= 1, `${run.label} at ${t}`);
      }
      for (const value of [...Object.values(at.readouts), ...Object.values(at.bars), at.compare, at.practice, at.wideAlpha]) assert.ok(value >= 0 && value <= 1);
      assert.ok([0, first, second].includes(at.columns));
    }
  }
});

const boxOf = (item) => {
  const size = Number(/(\d+(?:\.\d+)?)px/.exec(item.font)[1]);
  const w = 0.6 * size * item.text.length;
  const x0 = item.align === 'center' ? item.x - w / 2 : item.align === 'right' ? item.x - w : item.x;
  return [x0, item.y - 0.78 * size, x0 + w, item.y + 0.22 * size];
};
const meets = (one, other) => Math.min(one[2], other[2]) > Math.max(one[0], other[0]) && Math.min(one[3], other[3]) > Math.max(one[1], other[1]);
const outside = (box) => box[0] < 0 || box[1] < 0 || box[2] > W || box[3] > H;
// One frame by the site's every-frame audit (scripts/qa/lesson-text-frames.mjs): a text of alpha 0.3 or more past an
// edge, or two of alpha 0.6 or more sharing a quarter of the smaller one's box.
const crowdedIn = (drawn) => {
  const texts = drawn.texts.filter((item) => item.text.trim()).map((item) => ({ item, box: boxOf(item) }));
  const out = texts.filter(({ item, box }) => item.alpha >= 0.3 && outside(box)).map(({ item }) => `"${item.text}" leaves the canvas`);
  const solid = texts.filter(({ item }) => item.alpha >= 0.6);
  solid.forEach(({ item, box }, i) => solid.slice(i + 1).forEach((other) => {
    const w = Math.min(box[2], other.box[2]) - Math.max(box[0], other.box[0]);
    const h = Math.min(box[3], other.box[3]) - Math.max(box[1], other.box[1]);
    const smaller = Math.min((box[2] - box[0]) * (box[3] - box[1]), (other.box[2] - other.box[0]) * (other.box[3] - other.box[1]));
    if (w > 0 && h > 0 && (w * h) / smaller >= 0.25) out.push(`"${item.text}" overlaps "${other.item.text}"`);
  }));
  return out;
};
// By the site's rule a text past an edge counts at once, and an overlap once it adds up to a second and a half of
// tenths or is there on a frame a reader rests on (the start of a step, the finished picture).
const lastingIn = (run) => {
  const resting = new Set([...run.timeline.markers, run.timeline.duration]);
  const times = [...resting];
  for (let t = 0; t < run.timeline.duration; t += 0.1) times.push(t);
  const seen = new Map();
  for (const t of times) {
    for (const finding of crowdedIn(drawnFor(run, t))) {
      const entry = seen.get(finding) || { frames: 0, resting: false };
      entry.frames += 1;
      entry.resting = entry.resting || resting.has(t);
      seen.set(finding, entry);
    }
  }
  return [...seen].filter(([finding, entry]) => finding.endsWith('leaves the canvas') || entry.frames * 0.1 >= 1.5 || entry.resting).map(([finding]) => finding);
};
// On the frames a reader rests on, strictly: any visible text past an edge, and any two visible texts that meet at all.
const strictIn = (drawn) => {
  const texts = drawn.texts.filter((item) => item.alpha > 0 && item.text.trim()).map((item) => ({ item, box: boxOf(item) }));
  const out = texts.filter(({ box }) => outside(box)).map(({ item }) => `"${item.text}" leaves the canvas`);
  texts.forEach(({ item, box }, i) => texts.slice(i + 1).forEach((other) => { if (meets(box, other.box)) out.push(`"${item.text}" meets "${other.item.text}"`); }));
  return out;
};
const restingOf = (run) => [...new Set([...run.timeline.beats.flatMap((beat) => [beat.start, beat.start + beat.duration - 0.01]), run.timeline.duration])];

test("the layout detectors, pointed at the lesson's own frames, find nothing lasting and nothing touching at rest, and do fire where texts meet", () => {
  assert.deepEqual(lastingIn(lessonRun), []);
  assert.deepEqual(restingOf(lessonRun).flatMap((t) => strictIn(drawnFor(lessonRun, t))), []);
  // The lesson's own figure never crowds a text, so the detectors are shown firing on its finished picture with one
  // text copied a little aside: 3 px to the right "what shipped" overlaps itself; 14 px lower it touches "masked mean"
  // under it, which only the strict rule counts (they share 2 px of height); 12 px higher, in the gap under the grid,
  // it meets nothing; and past the right edge it leaves the canvas.
  const end = drawnFor(lessonRun, lessonRun.timeline.duration);
  const label = end.texts.find((item) => item.text === 'what shipped');
  const withCopy = (dx, dy) => ({ ...end, texts: [...end.texts, { ...label, x: label.x + dx, y: label.y + dy }] });
  assert.deepEqual(crowdedIn(withCopy(3, 0)), ['"what shipped" overlaps "what shipped"']);
  assert.deepEqual(strictIn(withCopy(3, 0)), ['"what shipped" meets "what shipped"']);
  assert.deepEqual([crowdedIn(withCopy(0, 14)), strictIn(withCopy(0, 14))], [[], ['"masked mean" meets "what shipped"']]);
  assert.deepEqual([crowdedIn(withCopy(0, -12)), strictIn(withCopy(0, -12))], [[], []]);
  assert.deepEqual(crowdedIn(withCopy(W, 0)), ['"what shipped" leaves the canvas']);
});

test("each further input: every text stays on the canvas and apart from the others, by the site's rule in motion and strictly at rest", () => {
  for (const run of alternates) {
    assert.deepEqual(lastingIn(run), [], `${run.label}: nothing lasting`);
    assert.deepEqual(restingOf(run).flatMap((t) => strictIn(drawnFor(run, t)).map((finding) => `${t.toFixed(2)} ${finding}`)), [], `${run.label}: nothing touching at rest`);
  }
});
