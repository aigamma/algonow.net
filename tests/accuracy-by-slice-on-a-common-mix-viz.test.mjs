// The lesson animation must replay the real comparisons: its trace is
// compared with the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, overall, bySlice, onMix, pooledMix, W, H } from '../scenarios/accuracy-by-slice-on-a-common-mix/visuals/sliceAccuracyModel.js';

const read = (relative) => JSON.parse(fs.readFileSync(new URL(relative, import.meta.url), 'utf8'));
const data = read('../scenarios/accuracy-by-slice-on-a-common-mix/python/fixtures/results.json');
const expected = read('../scenarios/accuracy-by-slice-on-a-common-mix/python/fixtures/expected-trace.json');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const near = (actual, wanted, message) => assert.ok(Math.abs(actual - wanted) < 1e-9, `${message ?? 'value'}: ${actual} is not ${wanted}`);
const { results, mix } = data;

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  near(overall(results, 'A'), 0.525, 'overall A');
  near(overall(results, 'B'), 0.675, 'overall B');
  assert.deepEqual([bySlice(results, 'A'), bySlice(results, 'B')], [{ billing: 0.9, outage: 0.4 }, { billing: 0.8, outage: 0.3 }]);
  assert.deepEqual(bySlice([['A', 'x', 1, 2], ['B', 'x', 0, 9], ['A', 'x', 2, 2]], 'A'), { x: 0.75 }, 'two rows for one prompt and slice are added up');
  near(onMix(results, 'A', mix), 0.7, 'A on the mix');
  near(onMix(results, 'B', mix), 0.6, 'B on the mix');
  near(onMix(results, 'A', { billing: 0.25, outage: 0.75 }), overall(results, 'A'), 'the overall accuracy is the accuracy on the own mix');
  for (let tenths = 0; tenths <= 10; tenths += 1) {
    const other = { billing: tenths / 10, outage: 1 - tenths / 10 };
    near(onMix(results, 'A', other) - onMix(results, 'B', other), 0.1, `ahead on a mix of ${tenths} tenths billing`);
  }
  assert.deepEqual(pooledMix(results), { billing: 0.5, outage: 0.5 });
  assert.deepEqual(pooledMix([['A', 'refund', 1, 3], ['B', 'login', 0, 1]]), { refund: 0.75, login: 0.25 });
  assert.throws(() => onMix(results, 'A', { billing: 0.5, outage: 0.3 }), /the shares of the mix must add up to 1/);
  assert.throws(() => onMix(results, 'A', { billing: 0.5, refund: 0.5 }), /prompt A was not run on refund tickets/);
  assert.throws(() => overall(results, 'C'), /prompt C was run on no tickets/);
  assert.throws(() => bySlice([['A', 'billing', 0, 0]], 'A'), /prompt A was run on no billing tickets/);
  assert.throws(() => pooledMix([]), /there are no tickets to take a mix from/);
  assert.equal(results.length, 4, 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, a little under half a minute in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['intro', 'overall', 'slices', 'samples', 'mix', 'verdict', 'practice']);
});

test('captions state the measured numbers', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['Prompt A was run on 40 tickets and got 21 right. Prompt B was run on 40 other tickets and got 27 right',
    'What shipped compared those totals: A 52.5%, B 67.5%. B looks better by 15.0 points, so B shipped',
    'On billing tickets A is right 90.0% of the time and B 80.0%. On outage tickets A is right 40.0% of the time and B 30.0%. A is better at both',
    'A was run on 25% billing tickets, which are easy, and B on 75%',
    'on the same mix, 60% billing and 40% outage as in real traffic: A scores 70.0% and B 60.0%',
    'A is ahead by 10.0 points on this mix, and on any other', 'The 15.0 points for B came from the samples, not from the prompt',
    'take it from all 80 tickets that were run. That pooled mix is 50% billing, and on it A scores 65.0% and B 55.0%']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('the three charts grow in the order of the story, and the samples come between the second and the third', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const { grow, samples, verdicts, practice } = scene(t);
    if (grow.slices[0] > 0) assert.equal(grow.overall, 1, `the slices follow the totals at ${t}`);
    if (grow.slices[1] > 0) assert.equal(grow.slices[0], 1, `one slice at a time at ${t}`);
    if (samples > 0) assert.equal(grow.slices[1], 1, `the samples follow the slices at ${t}`);
    if (grow.mix > 0) assert.equal(samples, 1, `the common mix follows the samples at ${t}`);
    if (verdicts.slices > 0) assert.equal(grow.slices[1], 1, `at ${t}`);
    if (verdicts.mix > 0) assert.equal(grow.mix, 1, `at ${t}`);
    if (practice > 0) assert.equal(verdicts.mix, 1, `at ${t}`);
  }
  assert.deepEqual(scene(beatOf('intro').start + 2).grow, { overall: 0, slices: [0, 0], mix: 0 });
  assert.equal(scene(beatOf('overall').start + 2.5).grow.overall, 1);
  assert.deepEqual(scene(beatOf('slices').start + 1.5).grow.slices, [1, 0]);
  assert.equal(scene(beatOf('samples').start + 2).samples, 1);
  assert.equal(scene(beatOf('mix').start + 2).grow.mix, 1);
});

test('the bars carry the accuracies of the trace', () => {
  const end = scene(timeline.duration);
  const [a, b] = end.prompts;
  assert.deepEqual([a.name, b.name, end.parts], ['A', 'B', ['billing', 'outage']]);
  assert.deepEqual([a.overall, b.overall, a.onMix, b.onMix, a.onPooled, b.onPooled], [0.525, 0.675, 0.7, 0.6, 0.65, 0.55]);
  assert.deepEqual([a.slices, b.slices], [{ billing: 0.9, outage: 0.4 }, { billing: 0.8, outage: 0.3 }]);
  assert.deepEqual([a.sample, b.sample], [{ billing: 0.25, outage: 0.75 }, { billing: 0.75, outage: 0.25 }]);
  assert.ok(b.overall > a.overall && end.parts.every((part) => a.slices[part] > b.slices[part]) && a.onMix > b.onMix, 'the totals say B, the slices and the common mix say A');
  assert.deepEqual([end.mix, end.pooled], [{ billing: 0.6, outage: 0.4 }, { billing: 0.5, outage: 0.5 }]);
});

test('the final scene holds all three charts, the samples, the verdicts, and the practice line', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual(end.grow, { overall: 1, slices: [1, 1], mix: 1 });
  assert.deepEqual([end.samples, end.practice], [1, 1]);
  assert.deepEqual(end.verdicts, { overall: 1, slices: 1, mix: 1 });
});

test('every sampled moment is consistent: two prompts, values in range', () => {
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const at = scene(t);
    assert.ok(at.caption.length > 20, `caption at ${t}`);
    assert.equal(at.prompts.length, 2);
    for (const value of [at.grow.overall, ...at.grow.slices, at.grow.mix, at.samples, at.practice, ...Object.values(at.verdicts)]) assert.ok(value >= 0 && value <= 1);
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
  for (const needed of ['fillRect', 'fillText', 'lineTo']) assert.ok(calls.has(needed), needed);
});
