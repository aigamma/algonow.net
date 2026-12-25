// The lesson animation must replay the real intervals: its trace is compared
// with the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, measure, textbookInterval, wilsonInterval, overlap, casesNeeded, holds, percent, W, H } from '../scenarios/wilson-interval-for-a-pass-rate/visuals/passRateIntervalModel.js';

const read = (relative) => JSON.parse(fs.readFileSync(new URL(relative, import.meta.url), 'utf8'));
const data = read('../scenarios/wilson-interval-for-a-pass-rate/python/fixtures/evals.json');
const expected = read('../scenarios/wilson-interval-for-a-pass-rate/python/fixtures/expected-trace.json');
const trace = buildTrace(data);
const timeline = buildTimeline(trace, data);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const four = (pair) => pair.map((value) => value.toFixed(4));

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual([17, 19, 20].map((passed) => four(textbookInterval(passed, 20))), [['0.6935', '1.0065'], ['0.8545', '1.0455'], ['1.0000', '1.0000']]);
  assert.deepEqual([17, 19, 20].map((passed) => four(wilsonInterval(passed, 20))), [['0.6396', '0.9476'], ['0.7639', '0.9911'], ['0.8389', '1.0000']]);
  assert.deepEqual(four(wilsonInterval(19, 20, 2.576)), ['0.6817', '0.9941']);
  // With no failure the interval ends at exactly one, and with no pass it starts at exactly zero.
  for (let total = 1; total <= 2000; total += 1) {
    assert.equal(wilsonInterval(total, total)[1], 1);
    assert.equal(wilsonInterval(0, total)[0], 0);
  }
  // Mirrored for failures, and never off the scale.
  for (let total = 1; total <= 60; total += 1) {
    for (let passed = 0; passed <= total; passed += 1) {
      const [low, high] = wilsonInterval(passed, total);
      const [mirrorLow, mirrorHigh] = wilsonInterval(total - passed, total);
      assert.ok(low >= 0 && low <= passed / total && passed / total <= high && high <= 1 && high > low);
      assert.ok(Math.abs(low - (1 - mirrorHigh)) < 1e-12 && Math.abs(high - (1 - mirrorLow)) < 1e-12);
    }
  }
  assert.throws(() => wilsonInterval(0, 0), /there are no cases to count/);
  assert.throws(() => wilsonInterval(21, 20), /passed must be between 0 and 20, got 21/);
  assert.throws(() => wilsonInterval(-1, 20), /passed must be between 0 and 20, got -1/);
  assert.deepEqual([overlap([0.1, 0.5], [0.3, 0.9]), overlap([0.1, 0.5], [0.5, 0.9]), overlap([0.1, 0.3], [0.5, 0.9])], [[0.3, 0.5], [0.5, 0.5], null]);
  assert.deepEqual([casesNeeded(1.0, 0.05), casesNeeded(0.95, 0.10), casesNeeded(0.85, 0.10), casesNeeded(0.5, 0.10), casesNeeded(1.0, 0.8)], [73, 83, 196, 381, 1]);
  assert.throws(() => casesNeeded(0.5, 0.01, 1000), /no eval of up to 1000 cases is that precise/);
  assert.equal(casesNeeded(1.0, 0.05, 73), 73);
  const { histogram, trueRate } = data.simulation;
  assert.deepEqual([holds(textbookInterval, histogram, 20, trueRate), holds(wilsonInterval, histogram, 20, trueRate)], [6396, 9226]);
  assert.equal(Object.values(histogram).reduce((sum, evals) => sum + evals, 0), 10000);
  assert.deepEqual([percent(0.8388698745050669), percent(1.0064900000000001), percent(1)], ['83.9%', '100.6%', '100.0%']);
  assert.deepEqual(data.passed, [17, 19, 20], 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty-five seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['intro', 'shipped', 'luck', 'wilson', 'shared', 'coverage', 'more', 'practice']);
});

test('captions state the measured results, in the same words as the Python output', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['An eval of 20 cases. The old prompt passed 17 of them, and the new one passes all 20',
    'For 17 and 19 of 20 it runs past 100%, and for 20 of 20 it has no width at all: 100.0% to 100.0%',
    'Suppose the true rate is 95%. Of 10,000 simulated evals of 20 cases, 3,585 pass every case. That is the second most likely result',
    'For 20 of 20 it runs from 83.9% to 100.0%: there may be as much as 1 failure in 6',
    'The intervals for 17 of 20 and 20 of 20 share the range from 83.9% to 94.8%. Twenty cases cannot tell the old prompt from the new one',
    'what the dashboard showed holds it 6,396 times, and the Wilson interval 9,226 times',
    '170 of 200 gives 79.4% to 89.3%, and 200 of 200 gives 98.1% to 100.0%. Now the two are apart',
    'How many cases does a perfect score need before it shows a true rate above 95%? The answer is 73']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  const output = fs.readFileSync(new URL('../scenarios/wilson-interval-for-a-pass-rate/python/fixtures/expected-output.txt', import.meta.url), 'utf8');
  const end = scene(timeline.duration);
  for (const row of end.rows) {
    for (const value of [...row.textbook, ...row.wilson]) assert.ok(output.includes(percent(value)), `${percent(value)} is printed by solution.py`);
  }
  for (const value of [...end.shared.range, ...timeline.values.more.old, ...timeline.values.more.new]) assert.ok(output.includes(percent(value)), percent(value));
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('what the dashboard showed comes first, then the simulated evals, then the Wilson intervals', () => {
  const intro = beatOf('intro');
  const early = scene(intro.start + intro.duration - 0.01);
  assert.ok(early.rows.every((row) => row.shown === 1 && row.dashboard === 0 && row.wilsonAlpha === 0));
  const shipped = beatOf('shipped');
  const sent = scene(shipped.start + shipped.duration - 0.01);
  assert.ok(sent.rows.every((row) => row.dashboard === 1 && row.wilsonAlpha === 0), 'the three amber intervals stand alone first');
  assert.ok(sent.histogram.every((entry) => entry.grown === 0));
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const at = scene(t);
    for (const key of ['shown', 'dashboard', 'wilsonAlpha']) {
      const values = at.rows.map((row) => row[key]);
      for (let index = 1; index < values.length; index += 1) assert.ok(values[index - 1] >= values[index], `${key} goes row by row at ${t}`);
    }
    if (at.rows.some((row) => row.wilsonAlpha > 0)) assert.ok(at.histogram.every((entry) => entry.grown === 1), `the histogram is complete before the Wilson intervals at ${t}`);
    if (at.shared.alpha > 0) assert.ok(at.rows.every((row) => row.wilsonAlpha === 1), `the shared range waits for the three intervals at ${t}`);
    if (at.coverage.alpha > 0) assert.equal(at.shared.alpha, 1);
    assert.ok(at.coverage.dashboard >= at.coverage.wilson, `the dashboard is counted first at ${t}`);
    if (at.rows.some((row) => row.more && row.more.alpha > 0)) assert.equal(at.coverage.wilson, 1, `ten times the cases come after the counts at ${t}`);
  }
});

test('the histogram holds the ten thousand evals, and the bar of perfect scores is marked', () => {
  const luck = beatOf('luck');
  const end = scene(luck.start + luck.duration - 0.01);
  assert.deepEqual(end.histogram.map((entry) => [entry.passed, entry.evals, entry.all, entry.grown]),
    [[15, 19, false, 1], [16, 118, false, 1], [17, 637, false, 1], [18, 1863, false, 1], [19, 3778, false, 1], [20, 3585, true, 1]]);
  assert.equal(end.histogram.reduce((sum, entry) => sum + entry.evals, 0), end.simulation.runs);
  assert.deepEqual([end.simulation.runs, end.simulation.trueRate], [10000, 0.95]);
  for (let t = luck.start; t < luck.start + luck.duration; t += 0.05) {
    const grown = scene(t).histogram.map((entry) => entry.grown);
    for (let index = 1; index < grown.length; index += 1) assert.ok(grown[index - 1] >= grown[index], `the bars grow from the left at ${t}`);
  }
});

test('the final scene holds the three rows, the shared range, the two counts, and the practice line', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual(end.rows.map((row) => [row.passed, four(row.textbook), four(row.wilson), row.shown, row.dashboard, row.wilsonAlpha]),
    [[17, ['0.6935', '1.0065'], ['0.6396', '0.9476'], 1, 1, 1], [19, ['0.8545', '1.0455'], ['0.7639', '0.9911'], 1, 1, 1], [20, ['1.0000', '1.0000'], ['0.8389', '1.0000'], 1, 1, 1]]);
  assert.deepEqual(end.rows.map((row) => row.more && [row.more.passed, row.more.cases, four(row.more.interval), row.more.alpha]),
    [[170, 200, ['0.7939', '0.8929'], 1], null, [200, 200, ['0.9812', '1.0000'], 1]]);
  assert.deepEqual([end.shared.alpha, four(end.shared.range)], [1, ['0.8389', '0.9476']]);
  assert.deepEqual(end.coverage, { alpha: 1, dashboard: 1, wilson: 1, textbookHolds: 6396, wilsonHolds: 9226 });
  assert.deepEqual([end.practice, end.practiceTrace], [1, { perfect: 73, usual: 83, points: '16.1' }]);
  assert.deepEqual(measure(data).more.apart, true);
});

test('every sampled moment is consistent: three rows, six bars, values in range, and steps that only add', () => {
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const at = scene(t);
    assert.ok(at.caption.length > 20, `caption at ${t}`);
    assert.deepEqual([at.rows.length, at.histogram.length], [3, 6]);
    const values = [...at.rows.flatMap((row) => [row.shown, row.dashboard, row.wilsonAlpha, row.more ? row.more.alpha : 0]), ...at.histogram.map((entry) => entry.grown),
      at.simulation.alpha, at.shared.alpha, at.coverage.alpha, at.coverage.dashboard, at.coverage.wilson, at.practice];
    for (const value of values) assert.ok(value >= 0 && value <= 1);
    if (before) values.forEach((value, index) => assert.ok(value >= before[index], `nothing is taken back at ${t}`));
    before = values;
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
  for (const needed of ['fillRect', 'fillText', 'strokeRect', 'stroke']) assert.ok(calls.has(needed), needed);
});
