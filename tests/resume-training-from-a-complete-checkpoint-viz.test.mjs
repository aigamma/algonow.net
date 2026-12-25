// The lesson animation must replay the real runs: its trace is compared with
// the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, learningRate, train, save, load, loadWeightsOnly, W, H } from '../scenarios/resume-training-from-a-complete-checkpoint/visuals/resumeModel.js';

const read = (relative) => JSON.parse(fs.readFileSync(new URL(relative, import.meta.url), 'utf8'));
const data = read('../scenarios/resume-training-from-a-complete-checkpoint/python/fixtures/run.json');
const expected = read('../scenarios/resume-training-from-a-complete-checkpoint/python/fixtures/expected-trace.json');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const fresh = () => ({ w: 0, velocity: 0, step: 0 });
const runTo = (until) => { const state = fresh(); train(data, state, until); return state; };

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual(Array.from({ length: 20 }, (_, step) => learningRate(data, step).toFixed(3)),
    ['0.060', '0.120', '0.180', '0.240', '0.240', '0.225', '0.210', '0.195', '0.180', '0.165', '0.150', '0.135', '0.120', '0.105', '0.090', '0.075', '0.060', '0.045', '0.030', '0.015']);
  const whole = runTo(data.steps);
  assert.equal(whole.w.toFixed(4), '3.0199');
  // A run resumed from a complete checkpoint, written after any step, is the uninterrupted run.
  for (let position = 0; position <= data.steps; position += 1) {
    const resumed = load(save(runTo(position)));
    train(data, resumed, data.steps);
    assert.deepEqual(resumed, whole, `checkpoint after step ${position}`);
  }
  const first = runTo(data.checkpointAt);
  assert.deepEqual(load(save(first)), first, 'the text holds the state exactly');
  const shipped = loadWeightsOnly(save(first));
  assert.deepEqual(shipped, { w: first.w, velocity: 0, step: 0 });
  train(data, shipped, data.steps - data.checkpointAt);
  assert.deepEqual([shipped.w.toFixed(4), Math.abs(shipped.w - whole.w).toFixed(4), shipped.step], ['2.1461', '0.8738', 10]);
  for (const missing of ['w', 'velocity', 'step']) {
    const state = { ...first };
    delete state[missing];
    assert.throws(() => load(JSON.stringify(state)), new RegExp(`the checkpoint has no ${missing}`));
  }
  const state = fresh();
  assert.deepEqual([train(data, state, 5).length, state.step, train(data, state, 12).length, state.step, train(data, state, 12).length], [5, 5, 7, 12, 0]);
  assert.equal(data.batchNoise.length, 20, 'the input is not changed');
  assert.deepEqual(data.practice, { seed: 5, whole: '3.4812', restarted: '2.6923' });
});

test('the timeline is a reading pace and complete: no beat under three seconds, a little under half a minute in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['intro', 'whole', 'crash', 'shipped', 'resumed', 'practice']);
});

test('captions state the measured results', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['A fine-tune of 20 steps on one weight. The learning rate climbs for 4 steps to 0.240, and then falls in a straight line',
    'Left alone, the run takes the weight from 0 to 3.0199, close to the 3.0 that fits the data',
    'A checkpoint is written after step 10: the weight is 1.7288, the velocity 0.7139, and the step is 10. Then the machine is lost',
    'The count started again at 0: the learning rate climbed a second time, the momentum was gone, and the first 10 batches were trained on twice. It ends at 2.1461, 0.8738 away',
    'the run goes on at step 10 with a learning rate of 0.150. It ends at 3.0199: the same number as the uninterrupted run',
    'or the resumed run ends at 2.6923 where 3.4812 belongs']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('the schedule is drawn first, then the uninterrupted run, and each grows from left to right', () => {
  for (const [kind, key, full] of [['intro', 'ratesShown', 20], ['whole', 'wholeShown', 20]]) {
    const beat = beatOf(kind);
    let previous = 0;
    for (let t = beat.start; t < beat.start + beat.duration; t += 0.05) {
      const shown = scene(t)[key];
      assert.ok(shown >= previous && shown <= full, `${kind} at ${t}`);
      previous = shown;
    }
    assert.equal(scene(beat.start + beat.duration - 0.01)[key], full);
  }
  const intro = scene(beatOf('intro').start + 2);
  assert.deepEqual([intro.wholeShown, intro.crash, intro.shipped.shown, intro.resumed.shown], [0, 0, 0, 0], 'only the schedule at first');
  const whole = scene(beatOf('whole').start + beatOf('whole').duration - 0.01);
  assert.deepEqual([whole.whole.length, whole.whole[0], whole.whole[20].toFixed(4), whole.crash], [21, 0, '3.0199', 0], 'the weight starts at 0 and has one value after each step');
});

test('after the crash the amber run starts its schedule again, and the green run retraces the uninterrupted one', () => {
  const crash = scene(beatOf('crash').start + 2);
  assert.deepEqual([crash.crash, crash.checkpoint, crash.shipped.shown], [1, { w: '1.7288', velocity: '0.7139', step: 10 }, 0]);
  const shipped = beatOf('shipped');
  let previous = 0;
  for (let t = shipped.start; t < shipped.start + shipped.duration; t += 0.05) {
    const at = scene(t);
    assert.ok(at.shipped.shown >= previous && at.shipped.shown <= 10);
    assert.equal(at.resumed.shown, 0, 'the repair waits for its own step');
    if (at.shipped.alpha > 0) assert.equal(at.shipped.shown, 10, 'the end is stated when the line has reached it');
    previous = at.shipped.shown;
  }
  const end = scene(timeline.duration);
  assert.deepEqual(end.shipped.rates, end.rates.slice(0, 10), 'what shipped runs the first ten learning rates again');
  assert.equal(end.shipped.weights[0], end.whole[10], 'both resumed runs start from the weight in the checkpoint');
  assert.deepEqual(end.resumed.weights, end.whole.slice(10), 'the green line lies on the line of the uninterrupted run');
  assert.notDeepEqual(end.shipped.weights.slice(1), end.whole.slice(11));
  assert.deepEqual([end.shipped.weights[10].toFixed(4), end.resumed.weights[10].toFixed(4)], ['2.1461', '3.0199']);
});

test('the final scene holds every curve, the three ends, and the practice line', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual([end.ratesShown, end.wholeShown, end.crash, end.shipped.shown, end.resumed.shown], [20, 20, 1, 10, 10]);
  assert.deepEqual([end.end, end.shipped.end, end.shipped.away, end.resumed.end], ['3.0199', '2.1461', '0.8738', '3.0199']);
  assert.deepEqual([end.shipped.alpha, end.resumed.alpha, end.practice, end.steps, end.checkpointAt, end.target], [1, 1, 1, 20, 10, 3]);
  assert.deepEqual(end.practiceTrace, { seed: 5, whole: '3.4812', restarted: '2.6923' });
});

test('every sampled moment is consistent: values in range, and steps that only add', () => {
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const at = scene(t);
    assert.ok(at.caption.length > 20, `caption at ${t}`);
    const values = [at.ratesShown / 20, at.wholeShown / 20, at.crash, at.shipped.shown / 10, at.shipped.alpha, at.resumed.shown / 10, at.resumed.alpha, at.practice];
    for (const value of values) assert.ok(value >= 0 && value <= 1);
    if (before) values.forEach((value, index) => assert.ok(value >= before[index], `nothing is taken back at ${t}`));
    if (at.wholeShown > 0) assert.equal(at.ratesShown, 20, `the run follows its schedule at ${t}`);
    if (at.shipped.shown > 0) assert.equal(at.crash, 1, `the resume follows the crash at ${t}`);
    if (at.practice > 0) assert.equal(at.resumed.alpha, 1, `at ${t}`);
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
  for (const needed of ['fillRect', 'fillText', 'strokeRect', 'lineTo', 'stroke', 'setLineDash']) assert.ok(calls.has(needed), needed);
});
