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
