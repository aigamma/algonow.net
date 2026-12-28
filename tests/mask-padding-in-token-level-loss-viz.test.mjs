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
