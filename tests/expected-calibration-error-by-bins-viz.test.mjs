// The lesson animation must replay the real calibration table: its trace is
// compared with the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import { near as close, micro, frame, momentsOf } from './helpers/lesson-motion.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, binIndex, calibrationTable, expectedCalibrationError, equalCountEce, W, H, practiceCuts, xOf, yOf, PANEL_X, ECE } from '../scenarios/expected-calibration-error-by-bins/visuals/calibrationModel.js';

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

// ---------------------------------------------------------------- the motion
// Each prediction moves from the diagonal to the top or the bottom, the one-bin check sweeps in, the dividers drop,
// each bin's bar rises and its gap grows, the error is built of its weighted gaps and carried down to the comparison,
// and in the practice step the dividers slide to the cuts of the equal-count bins while their bars rise.
const drawnAt = (seconds) => frame(W, H, scene, drawScene, seconds);
const dotsOf = (drawn) => drawn.paths.filter((path) => path.kind === 'fill' && (path.color === '#62d98a' || path.color === '#e2606c') && close(path.box[2] - path.box[0], 8) && path.box[1] < yOf(0) + 10).map((path) => [micro((path.box[0] + path.box[2]) / 2), micro((path.box[1] + path.box[3]) / 2), path.color]);
const linesOf = (drawn, color) => drawn.paths.filter((path) => path.kind === 'stroke' && path.color === color).map((path) => path.box.map(micro));
const LINE = '#232c40';

test('each prediction starts on the diagonal at its confidence and moves straight to the top when right, to the bottom when wrong', () => {
  const last = new Map();
  for (const t of momentsOf(timeline, 'intro')) {
    for (const [x, y, color] of dotsOf(drawnAt(t))) {
      const prediction = trace.predictions.find((item) => close(micro(xOf(item.confidence)), x) && (item.right ? color === '#62d98a' : color === '#e2606c'));
      assert.ok(prediction, `a dot at ${x} is a prediction`);
      const [from, to] = [yOf(prediction.confidence), yOf(prediction.right ? 1 : 0)];
      assert.ok((y - from) * (to - from) >= -1e-6 && Math.abs(y - from) <= Math.abs(to - from) + 1e-6, `the dot of ${prediction.confidence} is between the diagonal and its end at ${t}`);
      const key = `${x} ${color}`;
      if (last.has(key)) assert.ok(Math.abs(y - from) >= Math.abs(last.get(key) - from) - 1e-6, `it only moves away from the diagonal at ${t}`);
      last.set(key, y);
    }
  }
  const end = dotsOf(drawnAt(beatOf('intro').start + beatOf('intro').duration - 0.01));
  assert.equal(end.length, 12);
  for (const prediction of trace.predictions) assert.ok(end.some(([x, y]) => close(x, micro(xOf(prediction.confidence))) && close(y, micro(yOf(prediction.right ? 1 : 0)))), `${prediction.confidence} ends where its outcome puts it`);
  assert.ok(momentsOf(timeline, 'intro').some((t) => dotsOf(drawnAt(t)).some(([x, y]) => y > yOf(1) + 5 && y < yOf(0) - 5)), 'a dot is seen on its way');
});

test('the one-bin check sweeps across, and its ring slides up the diagonal to the mean confidence', () => {
  let reach = -Infinity;
  for (const t of momentsOf(timeline, 'shipped')) {
    const amber = linesOf(drawnAt(t), '#f0b94b').filter(([x0, y0, x1, y1]) => close(y0, micro(yOf(trace.shipped.accuracy))) && close(y1, y0));
    if (!amber.length) continue;
    assert.ok(close(amber[0][0], micro(xOf(0))) && amber[0][2] >= reach - 1e-6, `the line grows to the right at ${t}`);
    reach = amber[0][2];
  }
  assert.ok(close(reach, micro(xOf(1))), 'it reaches the right edge');
  const rings = (t) => drawnAt(t).paths.filter((path) => path.kind === 'stroke' && path.color === '#f0b94b' && close(path.box[2] - path.box[0], 12)).map((path) => [(path.box[0] + path.box[2]) / 2, (path.box[1] + path.box[3]) / 2]);
  for (const t of momentsOf(timeline, 'shipped')) for (const [x, y] of rings(t)) assert.ok(close((x - xOf(0)) / 300, (yOf(0) - y) / 250, 1e-6), `the ring is on the diagonal at ${t}`);
  const [x] = rings(beatOf('shipped').start + beatOf('shipped').duration - 0.01)[0];
  assert.ok(close(x, xOf(trace.shipped.confidence), 1e-6), 'and stops at the mean confidence');
});

test('the dividers drop to the foot of the plot, and each bin\'s bar rises to its share right with its gap after it', () => {
  const end = drawnAt(beatOf('bins').start + beatOf('bins').duration - 0.01);
  const dividers = linesOf(end, LINE).filter(([x0, y0, x1, y1]) => close(x0, x1) && close(y0, micro(yOf(1))) && x0 > xOf(0) + 1);
  assert.deepEqual(dividers.map(([x0, , , y1]) => [x0, y1]), [1, 2, 3, 4].map((edge) => [micro(xOf(edge / 5)), micro(yOf(0))]));
  const half = drawnAt(beatOf('bins').start + 0.7);
  assert.ok(linesOf(half, LINE).some(([x0, y0, x1, y1]) => close(x0, x1) && close(y0, micro(yOf(1))) && x0 > xOf(0) + 1 && y1 < yOf(0) - 1), 'half way, a divider has not reached the foot');
  const rows = trace.rows.filter((row) => row.count > 0);
  for (const [order, row] of rows.entries()) {
    let top = Infinity;
    for (const t of momentsOf(timeline, 'gaps')) {
      const bar = linesOf(drawnAt(t), '#8696b8').find(([x0, , x1]) => close(x0, micro(xOf(row.low) + 2)) && close(x1, micro(xOf(row.high) - 2)));
      if (!bar) continue;
      assert.ok(bar[1] <= top + 1e-6 && bar[1] >= yOf(row.accuracy) - 1e-6, `the bar of bin ${order + 1} only rises, and not past its share right, at ${t}`);
      top = bar[1];
    }
    assert.ok(close(top, micro(yOf(row.accuracy))), `the bar of bin ${order + 1} ends at ${row.accuracy}`);
  }
  const gaps = linesOf(drawnAt(timeline.duration), '#e9edf6').filter(([x0, , x1]) => close(x0, x1));
  for (const row of rows) assert.ok(gaps.some(([x0, y0, , y1]) => close(x0, micro(xOf(row.confidence))) && close(Math.min(y0, y1), micro(Math.min(yOf(row.confidence), yOf(row.accuracy)))) && close(Math.max(y0, y1), micro(Math.max(yOf(row.confidence), yOf(row.accuracy))))), `the gap of ${row.confidence} runs from the diagonal to the bar`);
});

test('the error is a bar of the weighted gaps, one after another, carried down to the comparison', () => {
  const rows = trace.rows.filter((row) => row.count > 0);
  const widths = rows.map((row) => micro((row.count / 12) * row.gap * ECE.scale));
  const bars = (t) => drawnAt(t).rects.filter((rect) => rect.color === '#62d98a' && rect.h === ECE.high).map((rect) => [micro(rect.x), micro(rect.y), micro(rect.w)]);
  const errorEnd = bars(beatOf('error').start + beatOf('error').duration - 0.01);
  assert.deepEqual(errorEnd.map(([, , w]) => w), widths, 'segments of 4/12 x 0.300, 4/12 x 0.075 and 4/12 x 0.375, at 800 px for an error of 1');
  assert.ok(close(widths.reduce((sum, w) => sum + w, 0), micro(trace.error * ECE.scale), 1e-6), 'together, the error');
  errorEnd.forEach(([x], index) => assert.ok(close(x, micro(PANEL_X + widths.slice(0, index).reduce((sum, w) => sum + w, 0))), 'the segments stand side by side'));
  const compareEnd = bars(timeline.duration);
  assert.deepEqual(compareEnd.map(([x, , w]) => [micro(x - 130), w]), errorEnd.map(([x, , w]) => [x, w]), 'the same bar, carried to the right');
  assert.ok(compareEnd.every(([, y]) => close(y, errorEnd[0][1] + 28)), 'and down to the row of the comparison');
  let order = [];
  for (const t of momentsOf(timeline, 'error')) bars(t).forEach(([, , w], index) => { if (w > 0 && !order.includes(index)) order.push(index); });
  assert.deepEqual(order, [0, 1, 2], 'one gap after another');
});

test('in the practice step the dividers slide to the cuts between the groups of three, and each group\'s bar rises', () => {
  const cuts = practiceCuts(trace.predictions, 4);
  assert.deepEqual(cuts, [0.47, 0.68, 0.825], 'half way between 0.46 and 0.48, 0.66 and 0.70, and 0.82 and 0.83');
  const dividers = (drawn) => linesOf(drawn, LINE).filter(([x0, y0, x1, y1]) => close(x0, x1) && close(y0, micro(yOf(1))) && close(y1, micro(yOf(0))) && x0 > xOf(0) + 1).map(([x]) => x);
  const end = drawnAt(timeline.duration);
  assert.deepEqual(dividers(end).filter((x) => cuts.some((cut) => close(x, micro(xOf(cut))))).length, 3, 'three dividers stand at the cuts');
  assert.ok(!dividers(end).some((x) => close(x, micro(xOf(0.2)))), 'the divider to spare has faded');
  const columns = end.rects.filter((rect) => rect.color === '#f0b94b' && rect.alpha === 0.16);
  const edges = [0, ...cuts, 1];
  assert.deepEqual(columns.map((rect) => [micro(rect.x), micro(rect.y), micro(rect.w)]), trace.practice.groups.map((group, index) => [micro(xOf(edges[index]) + 3), micro(yOf(group.accuracy)), micro(xOf(edges[index + 1]) - xOf(edges[index]) - 6)]));
  const mid = drawnAt(beatOf('practice').start + 0.9);
  assert.ok(dividers(mid).some((x) => !cuts.some((cut) => close(x, micro(xOf(cut)))) && ![1, 2, 3, 4].some((edge) => close(x, micro(xOf(edge / 5))))), 'half way, a divider is between its old place and its cut');
});

// ------------------------------------------------------------------ further inputs
// @@FURTHER@@
// After each rest the figure replays two further sets of predictions, each traced by the Python solution in
// alternate-traces.json: eight, four of them right, whose one bin again says 0.000 while five bins find the router too
// modest from 0.2 to 0.4 and too sure from 0.6 to 0.8, an error of 0.325 that the practice's two halves raise to 0.420;
// then twelve, seven right, too modest from 0.2 to 0.4 and too sure from 0.4 to 0.6 and from 0.8 to 1.0, an error of
// 0.212 that three bins of four lower to 0.143. Each must replay its stored trace; its captions must say what its
// predictions give; its dots, line, dividers, bars, gaps, sum and practice must move and stand as the lesson's do, at
// its own places; every gap value must sit on a rim of the background, and the further inputs' values clear of every
// line and dot; and every text must stay on the canvas and apart from the others.
import { refuse, EM, gapLabelBox, errorLine } from '../scenarios/expected-calibration-error-by-bins/visuals/calibrationModel.js';

const alternateTraces = read('../scenarios/expected-calibration-error-by-bins/python/fixtures/alternate-traces.json');
// A further input the model refuses fails the further tests one by one and leaves the lesson's own to run.
const runOf = (input, label, stored) => {
  try {
    const own = buildTrace(input);
    return { label, data: input, stored, trace: own, timeline: buildTimeline(own) };
  } catch (error) {
    return { label, data: input, stored, error, trace: null, timeline: { beats: [], markers: [], duration: 0 } };
  }
};
const alternates = read('../scenarios/expected-calibration-error-by-bins/python/fixtures/alternate-inputs.json')
  .map((input, index) => runOf(input, `input ${index + 2}`, alternateTraces[index]));
const lessonRun = { label: 'the lesson', data, stored: expected, trace, timeline };
const everyRun = [lessonRun, ...alternates];
const sceneFor = (run, seconds) => sceneAt(run.timeline, run.trace, run.data, seconds);
const drawnFor = (run, seconds) => frame(W, H, (at) => sceneFor(run, at), drawScene, seconds);
const beatIn = (run, kind) => run.timeline.beats.find((beat) => beat.kind === kind);
const fullOf = (run) => run.trace.rows.filter((row) => row.count > 0);
const f3 = (value) => value.toFixed(3);
const BG = '#0d1119';
// The captions a set of predictions gives, written again from the predictions alone, without the model's trace or
// timeline: each confidence counted in whole hundredths, so every sum is exact, and its bin found from them.
const captionsFrom = (input) => {
  const { bins, practiceBins } = input;
  const hundredths = input.predictions.map(([confidence, right]) => [Math.round(confidence * 100), right]);
  const say = (values) => (values.length === 1 ? `${values[0]}` : `${values.slice(0, -1).join(', ')} and ${values[values.length - 1]}`);
  const count = hundredths.length;
  const right = hundredths.filter(([, was]) => was).length;
  const sum = hundredths.reduce((total, [value]) => total + value, 0);
  const meanOf = (members) => members.reduce((total, [value]) => total + value, 0) / 100 / members.length;
  const shareOf = (members) => members.filter(([, was]) => was).length / members.length;
  const binOf = (value) => Math.min(Math.floor((value * bins) / 100), bins - 1);
  const full = [];
  for (let index = 0; index < bins; index += 1) {
    const members = hundredths.filter(([value]) => binOf(value) === index);
    if (members.length) full.push({ low: (index / bins).toFixed(1), high: ((index + 1) / bins).toFixed(1), count: members.length, said: meanOf(members), share: shareOf(members) });
  }
  const gap = (row) => Math.abs(row.said - row.share);
  const error = full.reduce((total, row) => total + (row.count / count) * gap(row), 0);
  const modest = full.filter((row) => row.share > row.said);
  const sure = full.filter((row) => row.said > row.share);
  const sorted = [...hundredths].sort((one, other) => one[0] - other[0] || Number(one[1]) - Number(other[1]));
  const size = count / practiceBins;
  let practice = 0;
  for (let start = 0; start < count; start += size) practice += gap({ said: meanOf(sorted.slice(start, start + size)), share: shareOf(sorted.slice(start, start + size)) }) / practiceBins;
  const counts = full.map((row) => row.count);
  const oneBin = Math.abs(sum / 100 - right) / count;
  return [
    `${count} predictions. Each dot sits at its confidence: at the top when the prediction was right, at the bottom when it was wrong. ${right} of the ${count} were right.`,
    `The check that shipped compared two averages. Mean confidence is ${f3(sum / 100 / count)} and the share right is ${f3(right / count)}, so the gap is ${f3(oneBin)} and the router was declared calibrated.`,
    `Now cut the confidence axis into ${bins} bins and look inside each one. ${bins - full.length} are empty. The other ${full.length} hold ${new Set(counts).size === 1 ? `${counts[0]} ${counts[0] === 1 ? 'prediction' : 'predictions'} each` : `${say(counts)} predictions`}.`,
    full.map((row, index) => (index === 0 ? `From ${row.low} to ${row.high} the router says ${f3(row.said)} and is right ${f3(row.share)} of the time.` : `From ${row.low} to ${row.high}: ${f3(row.said)} against ${f3(row.share)}.`)).join(' '),
    `Weight each gap by the share of predictions in its bin: ${say(full.map((row) => `${row.count}/${count} of ${f3(gap(row))}`))}. The expected calibration error is ${f3(error)}.`,
    `One bin says ${f3(oneBin)} and ${bins} bins say ${f3(error)}. Below ${modest[modest.length - 1].high} the router is too modest and above ${sure[0].low} it is too sure, and in one average the two cancel.`,
    `Practice variation: cut the sorted predictions into ${practiceBins} bins of ${size} each. The error becomes ${f3(practice)}. The number depends on how the bins are cut.`,
  ];
};
const refusal = (input) => { try { buildTrace(input); return null; } catch (error) { return error.message; } };
const because = (why) => `this input cannot be drawn truthfully: ${why}`;
const throws = (input, why, what) => assert.equal(refusal(input), because(why), what);
const fits = (input, what) => assert.equal(refusal(input), null, what);
// An input changed: confidences moved from one value to another, outcomes flipped, predictions added, fields set.
const changed = (input, { moves = [], flips = [], added = [], ...fields } = {}) => {
  const out = structuredClone(input);
  for (const [old, value] of moves) {
    const hit = out.predictions.filter((prediction) => prediction[0] === old);
    assert.equal(hit.length, 1, `one prediction at ${old}`);
    hit[0][0] = value;
  }
  for (const value of flips) {
    const hit = out.predictions.filter((prediction) => prediction[0] === value);
    assert.equal(hit.length, 1, `one prediction at ${value}`);
    hit[0][1] = !hit[0][1];
  }
  out.predictions.push(...added.map((prediction) => [...prediction]));
  return Object.assign(out, fields);
};
// The lesson's own captions as published before the further inputs.
const PUBLISHED = [
  '12 predictions. Each dot sits at its confidence: at the top when the prediction was right, at the bottom when it was wrong. 8 of the 12 were right.',
  'The check that shipped compared two averages. Mean confidence is 0.667 and the share right is 0.667, so the gap is 0.000 and the router was declared calibrated.',
  'Now cut the confidence axis into 5 bins and look inside each one. 2 are empty. The other 3 hold 4 predictions each.',
  'From 0.4 to 0.6 the router says 0.450 and is right 0.750 of the time. From 0.6 to 0.8: 0.675 against 0.750. From 0.8 to 1.0: 0.875 against 0.500.',
  'Weight each gap by the share of predictions in its bin: 4/12 of 0.300, 4/12 of 0.075 and 4/12 of 0.375. The expected calibration error is 0.250.',
  'One bin says 0.000 and 5 bins say 0.250. Below 0.8 the router is too modest and above 0.8 it is too sure, and in one average the two cancel.',
  'Practice variation: cut the sorted predictions into 4 bins of 3 each. The error becomes 0.153. The number depends on how the bins are cut.',
];

test('the further inputs replay what the Python solution does, and their captions say what each input shows', () => {
  assert.equal(alternates.length, 2);
  for (const run of alternates) {
    assert.equal(run.error, undefined, `${run.label} is drawn`);
    assert.deepEqual(run.trace, run.stored, `${run.label}: the trace the lesson's Python wrote`);
  }
  for (const run of everyRun) assert.deepEqual(run.timeline.beats.map((beat) => beat.caption), captionsFrom(run.data), `${run.label}: the captions its predictions give`);
  assert.deepEqual(alternates.map((run) => run.timeline.beats.map((beat) => beat.caption)), [[
    '8 predictions. Each dot sits at its confidence: at the top when the prediction was right, at the bottom when it was wrong. 4 of the 8 were right.',
    'The check that shipped compared two averages. Mean confidence is 0.500 and the share right is 0.500, so the gap is 0.000 and the router was declared calibrated.',
    'Now cut the confidence axis into 5 bins and look inside each one. 3 are empty. The other 2 hold 3 and 5 predictions.',
    'From 0.2 to 0.4 the router says 0.233 and is right 0.667 of the time. From 0.6 to 0.8: 0.660 against 0.400.',
    'Weight each gap by the share of predictions in its bin: 3/8 of 0.433 and 5/8 of 0.260. The expected calibration error is 0.325.',
    'One bin says 0.000 and 5 bins say 0.325. Below 0.4 the router is too modest and above 0.6 it is too sure, and in one average the two cancel.',
    'Practice variation: cut the sorted predictions into 2 bins of 4 each. The error becomes 0.420. The number depends on how the bins are cut.',
  ], [
    '12 predictions. Each dot sits at its confidence: at the top when the prediction was right, at the bottom when it was wrong. 7 of the 12 were right.',
    'The check that shipped compared two averages. Mean confidence is 0.583 and the share right is 0.583, so the gap is 0.000 and the router was declared calibrated.',
    'Now cut the confidence axis into 5 bins and look inside each one. 2 are empty. The other 3 hold 3, 4 and 5 predictions.',
    'From 0.2 to 0.4 the router says 0.243 and is right 0.667 of the time. From 0.4 to 0.6: 0.455 against 0.250. From 0.8 to 1.0: 0.890 against 0.800.',
    'Weight each gap by the share of predictions in its bin: 3/12 of 0.423, 4/12 of 0.205 and 5/12 of 0.090. The expected calibration error is 0.212.',
    'One bin says 0.000 and 5 bins say 0.212. Below 0.4 the router is too modest and above 0.4 it is too sure, and in one average the two cancel.',
    'Practice variation: cut the sorted predictions into 3 bins of 4 each. The error becomes 0.143. The number depends on how the bins are cut.',
  ]]);
});

test("the lesson's own captions are word for word the ones it published before the further inputs", () => {
  assert.deepEqual(timeline.beats.map((beat) => beat.caption), PUBLISHED);
});

test("the further inputs differ from the lesson's own wherever a caption or a picture could slide back to it", () => {
  // Predictions, right ones, how many each bin that holds some holds, the practice's bins and its cuts.
  assert.deepEqual(everyRun.map((run) => [run.trace.predictions.length, run.trace.predictions.filter((prediction) => prediction.right).length, fullOf(run).map((row) => row.count),
    run.trace.practice.bins, practiceCuts(run.trace.predictions, run.trace.practice.bins)]),
  [[12, 8, [4, 4, 4], 4, [0.47, 0.68, 0.825]], [8, 4, [3, 5], 2, [0.63]], [12, 7, [3, 4, 5], 3, [0.425, 0.835]]]);
  // Which bins hold predictions, and which way each errs: the router turns from too modest to too sure at 0.8, then
  // between 0.4 and 0.6, then at 0.4.
  assert.deepEqual(everyRun.map((run) => fullOf(run).map((row) => `${row.low} ${row.confidence > row.accuracy ? 'sure' : 'modest'}`)),
    [['0.4 modest', '0.6 modest', '0.8 sure'], ['0.2 modest', '0.6 sure'], ['0.2 modest', '0.4 sure', '0.8 sure']]);
  // The practice comes out under the bins' error, then over it, then under it again; one bin says 0.667, 0.500, 0.583.
  assert.deepEqual(everyRun.map((run) => [run.trace.practice.error < run.trace.error, f3(run.trace.shipped.confidence)]), [[true, '0.667'], [false, '0.500'], [true, '0.583']]);
  assert.equal(new Set(everyRun.map((run) => f3(run.trace.error))).size, 3, 'and every error is its own');
});

test("each further input: its timeline is the lesson's, seven steps at the same pace, and every caption reads at 43 characters a second or less", () => {
  for (const run of alternates) {
    assert.deepEqual(run.timeline.beats.map((beat) => [beat.kind, beat.start, beat.duration]), timeline.beats.map((beat) => [beat.kind, beat.start, beat.duration]), run.label);
    assert.equal(run.timeline.duration, timeline.duration);
  }
  for (const run of everyRun) for (const beat of run.timeline.beats) assert.ok(beat.caption.length / beat.duration <= 43, `${run.label} ${beat.kind}: ${beat.caption.length} characters in ${beat.duration} s`);
});

test('each further input: refuse() turns away what the figure cannot draw or its captions cannot state, and draws what just fits', () => {
  const [eight, twelve] = alternates.map((run) => run.data);
  fits(data, 'the lesson');
  fits(eight, 'input 2');
  fits(twelve, 'input 3');
  throws(changed(eight, { bins: 4 }), '4 bins; the table has room for 5 rows, and each range is printed with one decimal');
  throws(changed(eight, { bins: 10 }), '10 bins; the table has room for 5 rows, and each range is printed with one decimal');
  // 13 predictions have room, but split into no practice of 2 to 5 bins, so 12 is the most a figure holds: with a 13th,
  // at 1.0 and right, input 3 is refused for a practice of 13 bins, not for its predictions; 14 are too many.
  throws(changed(twelve, { added: [[1, true]], practiceBins: 13 }), 'a practice of 13 bins; its cuts are the dividers of the 5 bins, slid there, and it has to cut at least once');
  assert.equal(refusal(changed(twelve, { added: [[1, true]] })), '13 predictions do not split into 3 equal bins');
  throws(changed(twelve, { added: [[0.41, true], [0.59, false]], practiceBins: 2 }), '14 predictions; each one settles inside the first step, which has room for 13');
  throws(changed(eight, { moves: [[0.7, 0.6], [0.66, 0.76]] }), 'a confidence of 0.6 sits on the edge between two bins, where its dot would stand on a divider');
  // 0.21 and 0.23, both right, are as close as two dots of one outcome may be.
  throws(changed(eight, { moves: [[0.23, 0.22], [0.26, 0.27]] }), '0.21 and 0.22 are both right and closer than 0.02, so one dot would hide the other');
  // A right and a wrong prediction may share a confidence, one dot at the top and one at the bottom: 0.68 here, and
  // 0.23 and 0.24 a hundredth apart.
  fits(changed(eight, { moves: [[0.26, 0.24], [0.66, 0.68]] }), 'a right and a wrong dot at 0.68');
  throws(changed(eight, { moves: [[0.7, 0.71]] }), 'one bin gives a gap of 0.001; the caption says the router was declared calibrated');
  // A confidence of 0.2132 lifts the mean to 0.5836: the gap prints as 0.000, the two means as 0.584 and 0.583.
  throws(changed(twelve, { moves: [[0.21, 0.2132]] }), "one bin's mean confidence and share right print as 0.584 and 0.583, which the caption calls a gap of 0.000");
  throws(changed(eight, { bins: 2 }), 'no bin is empty; the caption counts the empty ones');
  throws(changed(eight, { moves: [[0.7, 0.9], [0.23, 0.03]] }), '4 bins hold predictions; the gaps step reveals one every 1.4 seconds and has room for 3');
  // Over a bar below its mean: with 0.64 right and 0.21 wrong, 0.6 to 0.8 says 0.660 and is right 0.600, a gap of
  // 0.060, which just holds its value; with 0.7 and 0.21 moved to 0.23 and 0.68 it says 0.656, a gap of 0.056, which
  // does not. Under a bar above it, where a value needs less: with 0.89 wrong and 0.44 right, 0.4 to 0.6 says 0.455
  // and is right 0.500, a gap of 0.045, which holds it; with 0.89 and 0.5 moved to 0.52 and 0.87 it says 0.460, a gap
  // of 0.040, which does not.
  fits(changed(eight, { flips: [0.64, 0.21] }), 'a too sure gap of 0.060');
  throws(changed(eight, { moves: [[0.7, 0.23], [0.21, 0.68]] }), 'the gap from 0.6 to 0.8 is too short to hold its value, 0.056');
  fits(changed(twelve, { flips: [0.89, 0.44] }), 'a too modest gap of 0.045');
  throws(changed(twelve, { moves: [[0.89, 0.52], [0.5, 0.87]] }), 'the gap from 0.4 to 0.6 is too short to hold its value, 0.040');
  throws(changed(eight, { moves: [[0.66, 0.76], [0.26, 0.16]] }), 'a too sure bin lies below a too modest one; the comparison says the router is too modest below a point and too sure above it');
  throws(changed(eight, { practiceBins: 1 }), 'a practice of 1 bin; its cuts are the dividers of the 5 bins, slid there, and it has to cut at least once');
  fits(changed(twelve, { practiceBins: 2 }), 'two bins of six');
  fits(changed(twelve, { practiceBins: 4 }), 'four bins of three');
  throws(changed(twelve, { practiceBins: 6 }), 'a practice of 6 bins; its cuts are the dividers of the 5 bins, slid there, and it has to cut at least once');
  assert.equal(refusal(changed(twelve, { practiceBins: 5 })), '12 predictions do not split into 5 equal bins');
  throws(changed(twelve, { moves: [[0.24, 0.26], [0.41, 0.39]] }), 'the practice gives 0.143, as the 5 bins do; the caption says the number depends on how the bins are cut');
  throws(changed(eight, { moves: [[0.7, 0.76], [0.68, 0.62]] }), 'the practice cuts between two predictions of 0.62, so its divider would stand on their dots');
  throws(changed(eight, { practiceBins: 4 }), 'the practice bin from 0.63 to 0.67 is too narrow to draw');
  throws(changed(eight, { moves: [[0.21, 0.27], [0.62, 0.56], [0.23, 0.35], [0.7, 0.58]] }), 'the gap values 0.070 and 0.327 would be written over each other');
  throws(changed(eight, { flips: [0.26, 0.66] }), 'an error of 0.575 is a bar too long for the canvas');
  throws(changed(eight, { moves: [[0.23, 0.24], [0.62, 0.61]] }), '0.3225 lies half way between two values of three decimals');
  // The practice's error and a bin's values are held to it as well: 0.4225 for two halves of four, and 0.4575 for the
  // mean from 0.4 to 0.6, whose gap of 0.2075 lies half way too.
  throws(changed(eight, { moves: [[0.62, 0.61], [0.66, 0.67]] }), '0.4225 lies half way between two values of three decimals');
  throws(changed(twelve, { moves: [[0.47, 0.48], [0.97, 0.96]] }), '0.4575 lies half way between two values of three decimals');
  // No predictions make every bin too sure, since the one-bin gap would not be 0.000; a trace is held to it all the same.
  const oneWay = structuredClone(alternates[0].trace);
  oneWay.rows[1].accuracy = 0.1;
  assert.throws(() => refuse(oneWay), { message: because('every bin is too sure; the comparison names both') });
  refuse(alternates[0].trace);
  assert.equal(EM, 0.62);
  // The weighted sum needs no guard: the longest a drawable input could write, three terms of 13 predictions, ends at 804.
  for (const run of everyRun) assert.ok(PANEL_X + errorLine(fullOf(run), run.trace.predictions.length, run.trace.error).length * EM * 12 + 4 <= W, run.label);
  assert.ok(close(PANEL_X + errorLine([{ count: 13, gap: 0.123 }, { count: 13, gap: 0.123 }, { count: 13, gap: 0.123 }], 13, 0.123).length * EM * 12, 804.32, 1e-9));
});

test('each further input: the predictions appear one at a time in ticket order, each with its outcome and its bin', () => {
  for (const run of alternates) {
    const intro = beatIn(run, 'intro');
    let previous = 0;
    for (let t = intro.start; t < intro.start + intro.duration; t += 0.05) {
      const at = sceneFor(run, t);
      const shown = at.dots.filter((dot) => dot.shown).length;
      assert.ok(shown >= previous && shown - previous <= 1, `${run.label}: dots at ${t}`);
      assert.deepEqual(at.dots.map((dot) => dot.shown), at.dots.map((dot, index) => index < shown), `${run.label}: in ticket order`);
      assert.deepEqual([at.shippedLine, at.shippedText, at.dividers, at.error, at.compare, at.practice], [0, 0, 0, 0, 0, 0], `${run.label}: nothing else is drawn yet`);
      previous = shown;
    }
    assert.equal(previous, run.data.predictions.length);
    assert.deepEqual(sceneFor(run, 0).dots.map((dot) => [dot.confidence, dot.right]), run.data.predictions);
    // Each appears 0.24 s after the one before, on the diagonal, and settles in its own 0.6 s from then.
    run.trace.predictions.forEach((prediction, index) => {
      const from = intro.start + 0.3 + index * 0.24;
      const dot = (dt) => sceneFor(run, from + dt).dots[index];
      assert.deepEqual([dot(-0.01).shown, dot(1e-9).shown], [false, true], `${run.label}: dot ${index + 1} appears at ${from.toFixed(2)} s`);
      assert.ok(dot(1e-9).settle < 1e-6 && dot(0.3).settle > 0.45 && dot(0.3).settle < 0.55 && dot(0.6).settle === 1, `${run.label}: dot ${index + 1} settles in 0.6 s`);
    });
  }
  assert.deepEqual(alternates.map((run) => sceneFor(run, 0).dots.map((dot) => dot.bin)), [[3, 1, 3, 1, 3, 3, 1, 3], [4, 2, 1, 4, 2, 4, 1, 2, 4, 1, 2, 4]]);
});

test('each further input: the one-bin check is drawn before the bins, and steps back when they arrive', () => {
  for (const run of alternates) {
    const during = sceneFor(run, beatIn(run, 'shipped').start + 2.5);
    assert.deepEqual([during.shippedLine, during.shippedText, during.dividers], [1, 1, 0]);
    assert.deepEqual(during.shipped, run.stored.shipped);
    assert.ok(during.rows.every((row) => row.alpha === 0), `${run.label}: no bin is drawn yet`);
    const bins = sceneFor(run, beatIn(run, 'bins').start + 2);
    assert.equal(bins.dividers, 1);
    near(bins.shippedLine, 0.35, `${run.label}: the average line fades to a reference`);
    assert.deepEqual(bins.rows.map((row) => [row.count, row.alpha]), run.trace.rows.map((row) => [row.count, row.count ? 0 : 1]), `${run.label}: the empty bins are listed at once, the others wait`);
  }
  assert.deepEqual(alternates.map((run) => run.stored.shipped), [{ error: 0, confidence: 0.5, accuracy: 0.5 }, { error: 0, confidence: 0.583333, accuracy: 0.583333 }]);
});

test('each further input: each bin that holds predictions is revealed in turn, lowest confidence first', () => {
  for (const run of alternates) {
    const gaps = beatIn(run, 'gaps');
    const full = fullOf(run).length;
    let previous = 0;
    for (let t = gaps.start; t < gaps.start + gaps.duration; t += 0.05) {
      const at = sceneFor(run, t);
      const done = at.rows.filter((row) => row.count > 0 && row.alpha === 1).length;
      assert.ok(done >= previous && done - previous <= 1, `${run.label} at ${t}`);
      previous = done;
      const alphas = at.rows.filter((row) => row.count > 0).map((row) => row.alpha);
      alphas.forEach((alpha, index) => { if (index > 0) assert.ok(alphas[index - 1] >= alpha, `${run.label}: left to right at ${t}`); });
      assert.equal(at.error, 0, `${run.label}: the sum waits for the last bin`);
    }
    assert.equal(previous, full);
    const end = sceneFor(run, gaps.start + gaps.duration - 0.01);
    assert.deepEqual(end.rows.filter((row) => row.count).map((row) => [row.low, row.high, row.confidence, row.accuracy, row.gap]), fullOf(run).map((row) => [row.low, row.high, row.confidence, row.accuracy, row.gap]));
  }
});

test('each further input: the sum, the comparison, and the practice line appear in that order, and the final scene holds them all', () => {
  for (const run of alternates) {
    for (let t = 0; t <= run.timeline.duration; t += 0.05) {
      const at = sceneFor(run, t);
      if (at.error > 0) assert.ok(at.rows.every((row) => row.alpha === 1), `${run.label}: the sum follows the bins at ${t}`);
      if (at.compare > 0) assert.equal(at.error, 1, `${run.label} at ${t}`);
      if (at.practice > 0) assert.equal(at.compare, 1, `${run.label} at ${t}`);
    }
    const end = sceneFor(run, run.timeline.duration);
    assert.equal(end.finished, true);
    assert.deepEqual([end.total, end.bins, end.errorValue, end.practiceBins, end.practiceError], [run.data.predictions.length, 5, run.stored.error, run.data.practiceBins, run.stored.practice.error]);
    assert.deepEqual([end.dividers, end.shippedText, end.error, end.compare, end.practice], [1, 1, 1, 1, 1]);
    near(end.shippedLine, 0.35);
    assert.ok(end.dots.every((dot) => dot.shown));
    assert.ok(end.rows.every((row) => row.alpha === 1));
  }
});

test('each further input: every sampled moment is consistent: its dots, five rows, values in range', () => {
  for (const run of alternates) {
    const total = run.data.predictions.length;
    for (let t = 0; t <= run.timeline.duration; t += 0.2) {
      const at = sceneFor(run, t);
      assert.ok(at.caption.length > 20);
      assert.deepEqual([at.dots.length, at.rows.length], [total, 5]);
      for (const value of [at.shippedLine, at.shippedText, at.dividers, at.error, at.compare, at.practice, ...at.rows.map((row) => row.alpha)]) assert.ok(value >= 0 && value <= 1);
      assert.equal(at.rows.reduce((sum, row) => sum + row.count, 0), total, `${run.label}: every prediction is in exactly one bin`);
      if (at.rows.some((row) => row.count > 0 && row.alpha > 0)) assert.equal(at.dividers, 1, `${run.label}: a bin is drawn only after the axis is cut`);
    }
  }
});

test('each further input: each prediction moves from the diagonal straight to the top when right, to the bottom when wrong', () => {
  for (const run of alternates) {
    const last = new Map();
    const dots = (t) => drawnFor(run, t).paths.filter((path) => path.kind === 'fill' && (path.color === '#62d98a' || path.color === '#e2606c') && close(path.box[2] - path.box[0], 8) && path.box[1] < yOf(0) + 10)
      .map((path) => [micro((path.box[0] + path.box[2]) / 2), micro((path.box[1] + path.box[3]) / 2), path.color]);
    for (const t of momentsOf(run.timeline, 'intro')) {
      for (const [x, y, color] of dots(t)) {
        const prediction = run.trace.predictions.find((item) => close(micro(xOf(item.confidence)), x) && (item.right ? color === '#62d98a' : color === '#e2606c'));
        assert.ok(prediction, `${run.label}: a dot at ${x} is a prediction`);
        const [from, to] = [yOf(prediction.confidence), yOf(prediction.right ? 1 : 0)];
        assert.ok((y - from) * (to - from) >= -1e-6 && Math.abs(y - from) <= Math.abs(to - from) + 1e-6, `${run.label}: ${prediction.confidence} between the diagonal and its end at ${t}`);
        const key = `${x} ${color}`;
        if (last.has(key)) assert.ok(Math.abs(y - from) >= Math.abs(last.get(key) - from) - 1e-6, `${run.label}: it only moves away from the diagonal at ${t}`);
        last.set(key, y);
      }
    }
    const end = dots(beatIn(run, 'intro').start + beatIn(run, 'intro').duration - 0.01);
    assert.equal(end.length, run.data.predictions.length);
    for (const prediction of run.trace.predictions) assert.ok(end.some(([x, y]) => close(x, micro(xOf(prediction.confidence))) && close(y, micro(yOf(prediction.right ? 1 : 0)))), `${run.label}: ${prediction.confidence} ends where its outcome puts it`);
    assert.ok(momentsOf(run.timeline, 'intro').some((t) => dots(t).some(([, y]) => y > yOf(1) + 5 && y < yOf(0) - 5)), `${run.label}: a dot is seen on its way`);
  }
});

test('each further input: the one-bin check sweeps across, and its ring slides up the diagonal to the mean confidence', () => {
  for (const run of alternates) {
    let reach = -Infinity;
    for (const t of momentsOf(run.timeline, 'shipped')) {
      const amber = linesOf(drawnFor(run, t), '#f0b94b').filter(([x0, y0, x1, y1]) => close(y0, micro(yOf(run.trace.shipped.accuracy))) && close(y1, y0));
      if (!amber.length) continue;
      assert.ok(close(amber[0][0], micro(xOf(0))) && amber[0][2] >= reach - 1e-6, `${run.label}: the line grows to the right at ${t}`);
      reach = amber[0][2];
    }
    assert.ok(close(reach, micro(xOf(1))), `${run.label}: it reaches the right edge`);
    const across = momentsOf(run.timeline, 'shipped').map((t) => linesOf(drawnFor(run, t), '#f0b94b').find(([, y0, , y1]) => close(y0, micro(yOf(run.trace.shipped.accuracy))) && close(y1, y0)))
      .filter(Boolean).map(([, , x1]) => x1);
    assert.ok(across.some((x) => x > xOf(0) + 20 && x < xOf(1) - 20), `${run.label}: the line is seen on its way across`);
    const rings = (t) => drawnFor(run, t).paths.filter((path) => path.kind === 'stroke' && path.color === '#f0b94b' && close(path.box[2] - path.box[0], 12)).map((path) => [(path.box[0] + path.box[2]) / 2, (path.box[1] + path.box[3]) / 2]);
    for (const t of momentsOf(run.timeline, 'shipped')) for (const [x, y] of rings(t)) assert.ok(close((x - xOf(0)) / 300, (yOf(0) - y) / 250, 1e-6), `${run.label}: the ring is on the diagonal at ${t}`);
    const [x] = rings(beatIn(run, 'shipped').start + beatIn(run, 'shipped').duration - 0.01)[0];
    assert.ok(close(x, xOf(run.trace.shipped.confidence), 1e-6), `${run.label}: and stops at the mean confidence`);
    assert.ok(momentsOf(run.timeline, 'shipped').some((t) => rings(t).some(([cx]) => cx > xOf(0) + 10 && cx < xOf(run.trace.shipped.confidence) - 10)), `${run.label}: the ring is seen on its way up`);
  }
});

test("each further input: the dividers drop to the foot of the plot, and each bin's bar rises to its share right with its gap after it", () => {
  for (const run of alternates) {
    const end = drawnFor(run, beatIn(run, 'bins').start + beatIn(run, 'bins').duration - 0.01);
    const dividers = linesOf(end, LINE).filter(([x0, y0, x1]) => close(x0, x1) && close(y0, micro(yOf(1))) && x0 > xOf(0) + 1);
    assert.deepEqual(dividers.map(([x0, , , y1]) => [x0, y1]), [1, 2, 3, 4].map((edge) => [micro(xOf(edge / 5)), micro(yOf(0))]));
    // One after another: each divider is on its way down while the one after it waits at the top.
    const lengths = (t) => linesOf(drawnFor(run, t), LINE).filter(([x0, y0, x1]) => close(x0, x1) && close(y0, micro(yOf(1))) && x0 > xOf(0) + 1).map(([, y0, , y1]) => y1 - y0);
    for (let edge = 1; edge < 4; edge += 1) {
      assert.ok(momentsOf(run.timeline, 'bins').some((t) => { const now = lengths(t); return now.length === 4 && now[edge - 1] > 1 && now[edge] < 1e-6; }), `${run.label}: divider ${edge + 1} waits for divider ${edge}`);
    }
    for (const [order, row] of fullOf(run).entries()) {
      let top = Infinity;
      let rising = false;
      let growing = false;
      const length = Math.abs(yOf(row.confidence) - yOf(row.accuracy));
      for (const t of momentsOf(run.timeline, 'gaps')) {
        const drawn = drawnFor(run, t);
        const bar = linesOf(drawn, '#8696b8').find(([x0, , x1]) => close(x0, micro(xOf(row.low) + 2)) && close(x1, micro(xOf(row.high) - 2)));
        const gap = linesOf(drawn, '#e9edf6').find(([x0, , x1]) => close(x0, micro(xOf(row.confidence))) && close(x1, x0));
        if (gap && gap[3] - gap[1] > 2 && gap[3] - gap[1] < length - 2) growing = true;
        if (!bar) continue;
        assert.ok(bar[1] <= top + 1e-6 && bar[1] >= yOf(row.accuracy) - 1e-6, `${run.label}: the bar of bin ${order + 1} only rises, and not past its share right, at ${t}`);
        if (bar[1] < yOf(0) - 2 && bar[1] > yOf(row.accuracy) + 2) rising = true;
        top = bar[1];
      }
      assert.ok(close(top, micro(yOf(row.accuracy))), `${run.label}: the bar of bin ${order + 1} ends at ${row.accuracy}`);
      assert.ok(rising, `${run.label}: the bar of bin ${order + 1} is seen on its way up`);
      assert.ok(growing, `${run.label}: the gap of bin ${order + 1} is seen growing from the diagonal`);
    }
    const gaps = linesOf(drawnFor(run, run.timeline.duration), '#e9edf6').filter(([x0, , x1]) => close(x0, x1));
    for (const row of fullOf(run)) assert.ok(gaps.some(([x0, y0, , y1]) => close(x0, micro(xOf(row.confidence))) && close(Math.min(y0, y1), micro(Math.min(yOf(row.confidence), yOf(row.accuracy)))) && close(Math.max(y0, y1), micro(Math.max(yOf(row.confidence), yOf(row.accuracy))))), `${run.label}: the gap of ${row.confidence} runs from the diagonal to the bar`);
  }
});

test('each further input: the error is a bar of the weighted gaps, one after another, carried down to the comparison', () => {
  for (const run of alternates) {
    const total = run.data.predictions.length;
    const widths = fullOf(run).map((row) => micro((row.count / total) * row.gap * ECE.scale));
    const bars = (t) => drawnFor(run, t).rects.filter((rect) => rect.color === '#62d98a' && rect.h === ECE.high).map((rect) => [micro(rect.x), micro(rect.y), micro(rect.w)]);
    const errorEnd = bars(beatIn(run, 'error').start + beatIn(run, 'error').duration - 0.01);
    assert.deepEqual(errorEnd.map(([, , w]) => w), widths, run.label);
    // The gaps carry six decimals, so their segments add up to the error to within a hundredth of a pixel.
    assert.ok(close(widths.reduce((sum, w) => sum + w, 0), micro(run.trace.error * ECE.scale), 0.01), `${run.label}: together, the error`);
    errorEnd.forEach(([x], index) => assert.ok(close(x, micro(PANEL_X + widths.slice(0, index).reduce((sum, w) => sum + w, 0))), `${run.label}: side by side`));
    const compareEnd = bars(run.timeline.duration);
    assert.deepEqual(compareEnd.map(([x, , w]) => [micro(x - 130), w]), errorEnd.map(([x, , w]) => [x, w]), `${run.label}: carried to the right`);
    assert.ok(compareEnd.every(([, y]) => close(y, errorEnd[0][1] + 28)), `${run.label}: and down to the row of the comparison`);
    const order = [];
    for (const t of momentsOf(run.timeline, 'error')) bars(t).forEach(([, , w], index) => { if (w > 0 && !order.includes(index)) order.push(index); });
    assert.deepEqual(order, widths.map((_, index) => index), `${run.label}: one gap after another`);
    for (let count = 1; count <= widths.length; count += 1) assert.ok(momentsOf(run.timeline, 'error').some((t) => bars(t).length === count), `${run.label}: a moment with ${count} of the ${widths.length} drawn`);
  }
  assert.deepEqual(alternates.map((run) => fullOf(run).map((row) => micro((row.count / run.data.predictions.length) * row.gap * ECE.scale))), [[129.9999, 130], [84.6666, 54.666667, 30]]);
});

test("each further input: in the practice step the dividers slide to the cuts, the ones to spare fade, and each group's bar rises", () => {
  const dividersAt = (drawn) => linesOf(drawn, LINE).filter(([x0, y0, x1, y1]) => close(x0, x1) && close(y0, micro(yOf(1))) && close(y1, micro(yOf(0))) && x0 > xOf(0) + 1).map(([x]) => x);
  for (const run of alternates) {
    const cuts = practiceCuts(run.trace.predictions, run.trace.practice.bins);
    const end = drawnFor(run, run.timeline.duration);
    assert.deepEqual(dividersAt(end), cuts.map((cut) => micro(xOf(cut))), `${run.label}: a divider stands at each cut, and the rest have faded`);
    const columns = end.rects.filter((rect) => rect.color === '#f0b94b' && rect.alpha === 0.16);
    const edges = [0, ...cuts, 1];
    assert.deepEqual(columns.map((rect) => [micro(rect.x), micro(rect.y), micro(rect.w)]), run.trace.practice.groups.map((group, index) => [micro(xOf(edges[index]) + 3), micro(yOf(group.accuracy)), micro(xOf(edges[index + 1]) - xOf(edges[index]) - 6)]));
    const columnsAt = (t) => drawnFor(run, t).rects.filter((rect) => rect.color === '#f0b94b' && rect.alpha === 0.16).length;
    for (let count = 1; count <= run.trace.practice.groups.length; count += 1) assert.ok(momentsOf(run.timeline, 'practice').some((t) => columnsAt(t) === count), `${run.label}: a moment with ${count} of the practice's bars`);
    const mid = drawnFor(run, beatIn(run, 'practice').start + 0.9);
    assert.ok(dividersAt(mid).some((x) => !cuts.some((cut) => close(x, micro(xOf(cut)))) && ![1, 2, 3, 4].some((edge) => close(x, micro(xOf(edge / 5))))), `${run.label}: half way, a divider is between its old place and its cut`);
  }
  assert.deepEqual(alternates.map((run) => run.trace.practice.groups.map((group) => [group.confidence, group.accuracy])), [[[0.33, 0.75], [0.67, 0.25]], [[0.285, 0.5], [0.5575, 0.5], [0.9075, 0.75]]]);
});

test('each further input: the table, the sum, the comparison and the practice line say its own predictions', () => {
  const panel = (run) => drawnFor(run, run.timeline.duration).texts.filter((item) => item.x >= PANEL_X || item.y > 380).map((item) => item.text);
  assert.deepEqual(alternates.map(panel), [[
    'the check that shipped: one bin for everything', 'mean confidence 0.500   share right 0.500   gap 0.000',
    'bin', 'count', 'confidence', 'right', 'gap', '0.0 to 0.2', '0', '0.2 to 0.4', '3', '0.233', '0.667', '0.433', 'too modest', '0.4 to 0.6', '0', '0.6 to 0.8', '5', '0.660', '0.400', '0.260', 'too sure', '0.8 to 1.0', '0',
    "expected calibration error: each gap weighted by its bin's share", '3/8 x 0.433 + 5/8 x 0.260 = 0.325', 'one bin 0.000', '5 bins 0.325',
    'practice: 2 bins of 4 predictions each give 0.420; the number depends on how the bins are cut',
    'right: drawn at the top', 'wrong: drawn at the bottom', 'the share right in a bin', 'a calibrated model: share right equals confidence', 'the gap in a bin',
  ], [
    'the check that shipped: one bin for everything', 'mean confidence 0.583   share right 0.583   gap 0.000',
    'bin', 'count', 'confidence', 'right', 'gap', '0.0 to 0.2', '0', '0.2 to 0.4', '3', '0.243', '0.667', '0.423', 'too modest', '0.4 to 0.6', '4', '0.455', '0.250', '0.205', 'too sure', '0.6 to 0.8', '0',
    '0.8 to 1.0', '5', '0.890', '0.800', '0.090', 'too sure',
    "expected calibration error: each gap weighted by its bin's share", '3/12 x 0.423 + 4/12 x 0.205 + 5/12 x 0.090 = 0.212', 'one bin 0.000', '5 bins 0.212',
    'practice: 3 bins of 4 predictions each give 0.143; the number depends on how the bins are cut',
    'right: drawn at the top', 'wrong: drawn at the bottom', 'the share right in a bin', 'a calibrated model: share right equals confidence', 'the gap in a bin',
  ]]);
  // In the plot each bin that holds predictions writes its gap beside it.
  assert.deepEqual(alternates.map((run) => drawnFor(run, run.timeline.duration).texts.filter((item) => item.x < PANEL_X && item.y < 380 && /^0\.\d{3}$/.test(item.text)).map((item) => item.text)), [['0.433', '0.260'], ['0.423', '0.205', '0.090']]);
});

test("each further input: each gap value is written where the room checks measure it, and each mean sits on the diagonal at its confidence", () => {
  for (const run of everyRun) {
    const end = drawnFor(run, run.timeline.duration);
    const values = end.texts.filter((item) => item.x < PANEL_X && item.y < 380 && /^0\.\d{3}$/.test(item.text));
    assert.deepEqual(values.map((item) => [item.text, micro(item.x), micro(item.y), item.font]), fullOf(run).map((row) => {
      const box = gapLabelBox(row);
      return [f3(row.gap), micro(box[0]), micro(box[3] - 0.22 * 10.5), '10.5px ui-monospace, Menlo, Consolas, monospace'];
    }), `${run.label}: at gapLabelBox's places`);
    const dots = (color) => end.paths.filter((path) => path.kind === 'fill' && path.color === color && close(path.box[2] - path.box[0], 7)).map((path) => [micro((path.box[0] + path.box[2]) / 2), micro((path.box[1] + path.box[3]) / 2)]);
    assert.deepEqual(dots('#e9edf6'), fullOf(run).map((row) => [micro(xOf(row.confidence)), micro(yOf(row.confidence))]), `${run.label}: each bin's mean`);
    assert.deepEqual(dots('#f0b94b'), run.trace.practice.groups.map((group) => [micro(xOf(group.confidence)), micro(yOf(group.confidence))]), `${run.label}: each practice group's mean`);
  }
});

// What the frame recorder leaves out: each strokeText, with the style, width, join, font, alignment and alpha it is
// drawn with, and each fillText with the number of strokeTexts before it.
const rimsAt = (run, seconds) => {
  const state = { globalAlpha: 1 };
  const saved = [];
  const rims = [];
  const texts = [];
  const methods = {
    save: () => saved.push({ ...state }),
    restore: () => { const back = saved.pop(); for (const key of Object.keys(state)) delete state[key]; Object.assign(state, back); },
    strokeText: (text, x, y) => rims.push({ text, x, y, color: state.strokeStyle, width: state.lineWidth, join: state.lineJoin, font: state.font, align: state.textAlign, alpha: state.globalAlpha }),
    fillText: (text, x, y) => texts.push({ text, x, y, color: state.fillStyle, font: state.font, align: state.textAlign, alpha: state.globalAlpha, after: rims.length }),
  };
  const ctx = new Proxy({}, {
    get: (target, key) => (key === 'canvas' ? { width: W, height: H } : (methods[key] || (() => undefined))),
    set: (target, key, value) => { state[key] = value; return true; },
  });
  drawScene(ctx, sceneFor(run, seconds));
  return { rims, texts };
};

// Each of a run's gap values, at the end of the comparison and on the finished picture, sits on a rim of the background
// drawn just before it, at its place, size, alignment and alpha; and a rim appears with its value, as the gap grows.
const rimsHold = (run) => {
  {
    const values = fullOf(run).map((row) => f3(row.gap));
    for (const [moment, alpha] of [[beatIn(run, 'compare').start + beatIn(run, 'compare').duration - 0.01, 1], [run.timeline.duration, 0.3]]) {
      const { rims, texts } = rimsAt(run, moment);
      assert.deepEqual(rims.map((rim) => rim.text), values, `${run.label}: a rim under each gap value and nothing else`);
      rims.forEach((rim, index) => {
        const text = texts.find((item) => item.after === index + 1 && item.text === rim.text);
        assert.ok(text, `${run.label}: ${rim.text} is written right after its rim`);
        assert.deepEqual([rim.x, rim.y, rim.font, rim.align, rim.alpha], [text.x, text.y, text.font, text.align, text.alpha], `${run.label}: under ${rim.text}, exactly`);
        assert.deepEqual([rim.color, rim.width, rim.join, text.color], [BG, 3, 'round', '#e9edf6'], `${run.label}: ${rim.text}`);
        assert.ok(close(text.alpha, alpha), `${run.label}: ${rim.text} at ${alpha}`);
      });
      assert.ok(texts.filter((item) => item.after > 0).every((item) => item.color !== undefined));
    }
    // A rim appears with its value, as the bin's gap begins to grow.
    for (const t of momentsOf(run.timeline, 'gaps')) {
      const { rims, texts } = rimsAt(run, t);
      assert.deepEqual(rims.map((rim) => rim.text), texts.filter((item) => values.includes(item.text) && item.font.startsWith('10.5px') && item.x < PANEL_X).map((item) => item.text), `${run.label} at ${t}`);
    }
  }
};

test("the lesson's own gap values sit on a rim of the background that hides the lines drawn before them", () => rimsHold(lessonRun));

test("each further input: every gap value sits on a rim of the background, as the lesson's own do", () => {
  for (const run of alternates) rimsHold(run);
});

// Whether a segment comes within 1 px of a box, and a circle.
const segmentMeets = ([x1, y1], [x2, y2], box) => {
  const [left, top, right, bottom] = [box[0] - 1, box[1] - 1, box[2] + 1, box[3] + 1];
  let [from, to] = [0, 1];
  const [dx, dy] = [x2 - x1, y2 - y1];
  for (const [p, q] of [[-dx, x1 - left], [dx, right - x1], [-dy, y1 - top], [dy, bottom - y1]]) {
    if (p === 0) { if (q < 0) return false; continue; }
    if (p < 0) from = Math.max(from, q / p); else to = Math.min(to, q / p);
  }
  return from <= to;
};
const circleMeets = (cx, cy, r, box) => {
  const nx = Math.min(Math.max(cx, box[0] - 1), box[2] + 1);
  const ny = Math.min(Math.max(cy, box[1] - 1), box[3] + 1);
  return (nx - cx) ** 2 + (ny - cy) ** 2 < r * r;
};
// What a gap value would run into, from the geometry of the trace: every line and dot the plot draws at any step.
const underValues = (run) => {
  const { trace: drawn } = run;
  const full = fullOf(run);
  const cuts = practiceCuts(drawn.predictions, drawn.practice.bins);
  const edges = [0, ...cuts, 1];
  const segments = [['the diagonal', [xOf(0), yOf(0)], [xOf(1), yOf(1)]], ['the one-bin line', [xOf(0), yOf(drawn.shipped.accuracy)], [xOf(1), yOf(drawn.shipped.accuracy)]]];
  for (let edge = 1; edge < drawn.bins; edge += 1) segments.push([`the divider at ${edge / drawn.bins}`, [xOf(edge / drawn.bins), yOf(1)], [xOf(edge / drawn.bins), yOf(0)]]);
  for (const cut of cuts) segments.push([`the cut at ${cut}`, [xOf(cut), yOf(1)], [xOf(cut), yOf(0)]]);
  drawn.practice.groups.forEach((group, index) => segments.push([`practice bar ${index + 1}`, [xOf(edges[index]) + 3, yOf(group.accuracy)], [xOf(edges[index + 1]) - 3, yOf(group.accuracy)]]));
  for (const row of full) segments.push([`the bar from ${row.low}`, [xOf(row.low) + 2, yOf(row.accuracy)], [xOf(row.high) - 2, yOf(row.accuracy)]], [`the gap at ${row.confidence}`, [xOf(row.confidence), yOf(row.confidence)], [xOf(row.confidence), yOf(row.accuracy)]]);
  const circles = [['the ring', xOf(drawn.shipped.confidence), yOf(drawn.shipped.confidence), 6.75]];
  for (const row of full) circles.push([`the mean at ${row.confidence}`, xOf(row.confidence), yOf(row.confidence), 3.5]);
  drawn.practice.groups.forEach((group, index) => circles.push([`practice mean ${index + 1}`, xOf(group.confidence), yOf(group.confidence), 3.5]));
  for (const prediction of drawn.predictions) circles.push([`the dot at ${prediction.confidence}`, xOf(prediction.confidence), yOf(prediction.right ? 1 : 0), 4]);
  const boxes = full.map(gapLabelBox);
  return full.flatMap((row, index) => {
    const box = boxes[index];
    return [...segments.filter(([, from, to]) => segmentMeets(from, to, box)).map(([name]) => name), ...circles.filter(([, cx, cy, r]) => circleMeets(cx, cy, r, box)).map(([name]) => name),
      ...boxes.filter((other, k) => k !== index && Math.min(box[2], other[2]) > Math.max(box[0], other[0]) && Math.min(box[3], other[3]) > Math.max(box[1], other[1])).map((_, k) => `the value ${k}`)]
      .map((name) => `${f3(row.gap)}: ${name}`);
  });
};

test("each further input: every gap value stands clear of every line and dot of the plot, at every step; the lesson's own lies on lines its rims hide or the practice dims", () => {
  for (const run of alternates) assert.deepEqual(underValues(run), [], run.label);
  // The lesson's own, as published: the diagonal and the dividers, drawn before the values, which the rims now hide;
  // the one-bin line, under the baseline of 0.375 below its digits; and the practice's bars and means, drawn over
  // values the practice has dimmed to 0.3.
  assert.deepEqual(underValues(lessonRun), ['0.300: the diagonal', '0.300: the cut at 0.47', '0.300: practice mean 2', '0.075: the diagonal', '0.075: the divider at 0.8', '0.075: practice mean 3',
    '0.375: the one-bin line', '0.375: practice bar 4']);
  // The boxes follow the model's own: a value starts 7 px right of its gap, half way up it, 4 px lower.
  const [row] = fullOf(alternates[0]);
  assert.deepEqual(gapLabelBox(row).map(micro), [micro(xOf(row.confidence) + 7), micro((yOf(row.confidence) + yOf(row.accuracy)) / 2 + 4 - 8.19), micro(xOf(row.confidence) + 7 + 5 * 0.62 * 10.5), micro((yOf(row.confidence) + yOf(row.accuracy)) / 2 + 4 + 2.31)]);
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
  // text copied a little aside: 3 px to the right the column heading "count" overlaps itself; 14 px lower it touches
  // the "0" of the first row under it, which only the strict rule counts; 20 px higher it meets nothing; and past the
  // right edge it leaves the canvas.
  const end = drawnFor(lessonRun, lessonRun.timeline.duration);
  const heading = end.texts.find((item) => item.text === 'count');
  const withCopy = (dx, dy) => ({ ...end, texts: [...end.texts, { ...heading, x: heading.x + dx, y: heading.y + dy }] });
  assert.deepEqual(crowdedIn(withCopy(3, 0)), ['"count" overlaps "count"']);
  assert.deepEqual(strictIn(withCopy(3, 0)), ['"count" meets "count"']);
  assert.deepEqual([crowdedIn(withCopy(0, 14)), strictIn(withCopy(0, 14))], [[], ['"0" meets "count"']]);
  assert.deepEqual([crowdedIn(withCopy(0, -20)), strictIn(withCopy(0, -20))], [[], []]);
  assert.deepEqual(crowdedIn(withCopy(W, 0)), ['"count" leaves the canvas']);
});

test("each further input: every text stays on the canvas and apart from the others, by the site's rule in motion and strictly at rest", () => {
  for (const run of alternates) {
    assert.deepEqual(lastingIn(run), [], `${run.label}: nothing lasting`);
    assert.deepEqual(restingOf(run).flatMap((t) => strictIn(drawnFor(run, t)).map((finding) => `${t.toFixed(2)} ${finding}`)), [], `${run.label}: nothing touching at rest`);
  }
});
