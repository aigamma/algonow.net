// The lesson animation must replay the real calibration table: its trace is
// compared with the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, binIndex, calibrationTable, expectedCalibrationError, equalCountEce, W, H } from '../scenarios/expected-calibration-error-by-bins/visuals/calibrationModel.js';

const read = (relative) => JSON.parse(fs.readFileSync(new URL(relative, import.meta.url), 'utf8'));
const data = read('../scenarios/expected-calibration-error-by-bins/python/fixtures/predictions.json');
const expected = read('../scenarios/expected-calibration-error-by-bins/python/fixtures/expected-trace.json');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const near = (actual, wanted, message) => assert.ok(Math.abs(actual - wanted) < 1e-9, `${message ?? 'value'}: ${actual} is not ${wanted}`);
const { predictions } = data;

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual([0, 0.19, 0.2, 0.42, 0.6, 0.799, 0.8, 0.999, 1].map((confidence) => binIndex(confidence, 5)), [0, 0, 1, 2, 3, 3, 4, 4, 4]);
  assert.equal(Math.trunc(0.29 * 100), 28, 'the float product is a hair under 29');
  assert.equal(binIndex(0.29, 100), 29, 'and the bin is still the right one');
  assert.equal(binIndex(0.58, 50), 29);
  const table = calibrationTable(predictions, 5);
  assert.deepEqual(table.map((row) => row.count), [0, 0, 4, 4, 4]);
  assert.deepEqual(table[0], { count: 0, confidence: null, accuracy: null });
  [[0.45, 0.75], [0.675, 0.75], [0.875, 0.5]].forEach(([confidence, accuracy], index) => {
    near(table[index + 2].confidence, confidence, `confidence of bin ${index + 3}`);
    near(table[index + 2].accuracy, accuracy, `share right of bin ${index + 3}`);
  });
  near(expectedCalibrationError(predictions, 5), 0.25, 'five bins');
  near(expectedCalibrationError(predictions, 1), 0, 'one bin');
  [[2, 0.2], [3, 0.46 / 3], [4, 0.25], [10, 0.89 / 3], [20, 0.36], [100, 0.465]].forEach(([bins, value]) => near(expectedCalibrationError(predictions, bins), value, `${bins} bins`));
  [[1, 0], [2, 0.46 / 3], [3, 0.25], [4, 0.46 / 3], [6, 0.89 / 3], [12, 0.465]].forEach(([bins, value]) => near(equalCountEce(predictions, bins), value, `${bins} bins of equal count`));
  near(equalCountEce([...predictions].reverse(), 4), equalCountEce(predictions, 4), 'the order of the tickets does not matter');
  assert.throws(() => binIndex(1.2, 5), /confidence 1.2 is not between 0 and 1/);
  assert.throws(() => binIndex(-0.1, 5), /confidence -0.1 is not between 0 and 1/);
  assert.throws(() => expectedCalibrationError([], 5), /no predictions/);
  assert.throws(() => calibrationTable(predictions, 0), /bins must be at least 1/);
  assert.throws(() => equalCountEce(predictions, 5), /12 predictions do not split into 5 equal bins/);
  assert.throws(() => equalCountEce([], 3), /no predictions/);
  assert.deepEqual(predictions[0], [0.83, true], 'the input keeps its order');
});

test('the timeline is a reading pace and complete: no beat under three seconds, a little under half a minute in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['intro', 'shipped', 'bins', 'gaps', 'error', 'compare', 'practice']);
});

test('captions state the measured numbers', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['12 predictions. Each dot sits at its confidence', '8 of the 12 were right',
    'Mean confidence is 0.667 and the share right is 0.667, so the gap is 0.000 and the router was declared calibrated',
    'cut the confidence axis into 5 bins and look inside each one. 2 are empty. The other 3 hold 4 predictions each',
    'From 0.4 to 0.6 the router says 0.450 and is right 0.750 of the time. From 0.6 to 0.8: 0.675 against 0.750. From 0.8 to 1.0: 0.875 against 0.500',
    '4/12 of 0.300, 4/12 of 0.075 and 4/12 of 0.375. The expected calibration error is 0.250',
    'One bin says 0.000 and 5 bins say 0.250. Below 0.8 the router is too modest and above 0.8 it is too sure, and in one average the two cancel',
    'cut the sorted predictions into 4 bins of 3 each. The error becomes 0.153. The number depends on how the bins are cut']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('the predictions appear one at a time in ticket order, each with its outcome and its bin', () => {
  const intro = beatOf('intro');
  let previous = 0;
  for (let t = intro.start; t < intro.start + intro.duration; t += 0.05) {
    const at = scene(t);
    const shown = at.dots.filter((dot) => dot.shown).length;
    assert.ok(shown >= previous && shown - previous <= 1, `dots at ${t}`);
    assert.deepEqual(at.dots.map((dot) => dot.shown), at.dots.map((dot, index) => index < shown), 'in ticket order');
    assert.deepEqual([at.shippedLine, at.shippedText, at.dividers, at.error, at.compare, at.practice], [0, 0, 0, 0, 0, 0], 'nothing else is drawn yet');
    previous = shown;
  }
  assert.equal(previous, 12);
  assert.deepEqual(scene(0).dots.map((dot) => [dot.confidence, dot.right]), predictions);
  assert.deepEqual(scene(0).dots.map((dot) => dot.bin), [4, 2, 3, 4, 2, 3, 4, 2, 3, 4, 2, 3]);
});

test('the one-bin check is drawn before the bins, and steps back when they arrive', () => {
  const shipped = beatOf('shipped');
  const during = scene(shipped.start + 2.5);
  assert.deepEqual([during.shippedLine, during.shippedText, during.dividers], [1, 1, 0]);
  assert.deepEqual(during.shipped, { error: 0, confidence: 0.666667, accuracy: 0.666667 });
  assert.ok(during.rows.every((row) => row.alpha === 0), 'no bin is drawn yet');
  const bins = scene(beatOf('bins').start + 2);
  assert.equal(bins.dividers, 1);
  near(bins.shippedLine, 0.35, 'the average line fades to a reference');
  assert.equal(bins.shippedText, 1, 'its result stays written');
  assert.deepEqual(bins.rows.map((row) => [row.count, row.alpha]), [[0, 1], [0, 1], [4, 0], [4, 0], [4, 0]], 'the empty bins are listed at once, the others wait');
});

test('each bin that holds predictions is revealed in turn, lowest confidence first', () => {
  const gaps = beatOf('gaps');
  let previous = 0;
  for (let t = gaps.start; t < gaps.start + gaps.duration; t += 0.05) {
    const at = scene(t);
    const done = at.rows.filter((row) => row.count > 0 && row.alpha === 1).length;
    assert.ok(done >= previous && done - previous <= 1, `at ${t}`);
    previous = done;
    const alphas = at.rows.filter((row) => row.count > 0).map((row) => row.alpha);
    assert.ok(alphas[0] >= alphas[1] && alphas[1] >= alphas[2], `left to right at ${t}`);
    assert.equal(at.error, 0, 'the sum waits for the last bin');
  }
  assert.equal(previous, 3);
  const end = scene(gaps.start + gaps.duration - 0.01);
  assert.deepEqual(end.rows.slice(2).map((row) => [row.low, row.high, row.confidence, row.accuracy, row.gap]),
    [[0.4, 0.6, 0.45, 0.75, 0.3], [0.6, 0.8, 0.675, 0.75, 0.075], [0.8, 1, 0.875, 0.5, 0.375]]);
});

test('the sum, the comparison, and the practice line appear in that order', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const at = scene(t);
    if (at.error > 0) assert.ok(at.rows.every((row) => row.alpha === 1), `the sum follows the bins at ${t}`);
    if (at.compare > 0) assert.equal(at.error, 1, `at ${t}`);
    if (at.practice > 0) assert.equal(at.compare, 1, `at ${t}`);
  }
  assert.equal(scene(beatOf('error').start + 0.3).error, 0);
  assert.equal(scene(beatOf('error').start + 2).error, 1);
  assert.equal(scene(beatOf('compare').start + 2).compare, 1);
  assert.equal(scene(beatOf('practice').start + 0.3).practice, 0);
  assert.equal(scene(beatOf('practice').start + 2).practice, 1);
});

test('the final scene holds every dot, every bin, both results, and the practice line', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual([end.total, end.bins, end.errorValue, end.practiceBins, end.practiceError], [12, 5, 0.25, 4, 0.153333]);
  assert.deepEqual([end.dividers, end.shippedText, end.error, end.compare, end.practice], [1, 1, 1, 1, 1]);
  near(end.shippedLine, 0.35, 'the average line stays as a faint reference');
  assert.ok(end.dots.every((dot) => dot.shown));
  assert.equal(end.dots.filter((dot) => dot.right).length, 8);
  assert.deepEqual(end.rows.map((row) => [row.count, row.alpha]), [[0, 1], [0, 1], [4, 1], [4, 1], [4, 1]]);
});

test('every sampled moment is consistent: twelve dots, five rows, values in range', () => {
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const at = scene(t);
    assert.ok(at.caption.length > 20, `caption at ${t}`);
    assert.deepEqual([at.dots.length, at.rows.length], [12, 5]);
    for (const value of [at.shippedLine, at.shippedText, at.dividers, at.error, at.compare, at.practice, ...at.rows.map((row) => row.alpha)]) assert.ok(value >= 0 && value <= 1);
    assert.equal(at.rows.reduce((sum, row) => sum + row.count, 0), 12, 'every prediction is in exactly one bin');
    if (at.rows.some((row) => row.count > 0 && row.alpha > 0)) assert.equal(at.dividers, 1, 'a bin is drawn only after the axis is cut');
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
  for (const needed of ['fillRect', 'fillText', 'arc', 'setLineDash', 'lineTo', 'stroke']) assert.ok(calls.has(needed), needed);
});
