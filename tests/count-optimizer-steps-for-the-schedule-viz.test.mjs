// The lesson animation must replay the real count: its trace is compared with
// the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, groups, optimizerSteps, shippedSteps, optimizerStepsDropping, learningRate, percent, W, H } from '../scenarios/count-optimizer-steps-for-the-schedule/visuals/stepCountModel.js';

const read = (relative) => JSON.parse(fs.readFileSync(new URL(relative, import.meta.url), 'utf8'));
const data = read('../scenarios/count-optimizer-steps-for-the-schedule/python/fixtures/run.json');
const expected = read('../scenarios/count-optimizer-steps-for-the-schedule/python/fixtures/expected-trace.json');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);

// A training loop walked one micro-batch at a time: the steps the optimizer takes.
function walk(examples, batchSize, accumulate, epochs, drop = false) {
  let steps = 0;
  for (let epoch = 0; epoch < epochs; epoch += 1) {
    let pending = 0;
    for (let start = 0; start < examples; start += batchSize) {
      if (drop && examples - start < batchSize) break;
      pending += 1;
      if (pending === accumulate) { steps += 1; pending = 0; }
    }
    if (pending && !drop) steps += 1;
  }
  return steps;
}

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual([0, 1, 7, 8, 9, 16, 17].map((items) => groups(items, 8)), [0, 1, 1, 1, 2, 2, 3]);
  assert.deepEqual([optimizerSteps(9973, 8, 4, 3), shippedSteps(9973, 8, 3), optimizerStepsDropping(9973, 8, 4, 3), optimizerStepsDropping(30, 8, 4, 2), optimizerSteps(30, 8, 4, 2)], [936, 3739, 933, 0, 2]);
  assert.deepEqual([1, 2, 4, 8, 16].map((accumulate) => optimizerSteps(9973, 8, accumulate, 3)), [3741, 1872, 936, 468, 234]);
  // Both counts equal a walked loop on a grid of small runs.
  for (let examples = 1; examples <= 70; examples += 3) {
    for (const batchSize of [1, 2, 5, 8]) {
      for (const accumulate of [1, 3, 4]) {
        for (const epochs of [1, 3]) {
          assert.equal(optimizerSteps(examples, batchSize, accumulate, epochs), walk(examples, batchSize, accumulate, epochs), `${examples} ${batchSize} ${accumulate} ${epochs}`);
          assert.equal(optimizerStepsDropping(examples, batchSize, accumulate, epochs), walk(examples, batchSize, accumulate, epochs, true));
        }
      }
    }
  }
  assert.throws(() => groups(10, 0), /cannot put 10 items into groups of 0/);
  assert.throws(() => optimizerSteps(0, 8, 4, 3), /a run needs at least 1 example and 1 epoch/);
  assert.deepEqual([learningRate(0, 936, 94), learningRate(46, 936, 94), learningRate(93, 936, 94), learningRate(94, 936, 94)], [1 / 94, 0.5, 1, 1]);
  assert.ok(Math.abs(learningRate(94 + 421, 936, 94) - 0.5) < 1e-12, 'half way down in steps is half way down in rate');
  assert.throws(() => learningRate(936, 936, 94), /the schedule has 936 steps, and step 936 is not one of them/);
  assert.throws(() => learningRate(-1, 936, 94), /step -1 is not one of them/);
  assert.deepEqual([percent('0.9330'), percent('0.3996', 0), percent('0.0000'), percent('0.7872')], ['93.3%', '40%', '0.0%', '78.7%']);
  assert.equal(data.examples, 9973, 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty-five seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['intro', 'batches', 'steps', 'shipped', 'cut', 'counted', 'mean', 'practice']);
});

test('captions state the measured results, in the same numbers as the Python output', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['A run: 9,973 examples, micro-batches of 8, gradients accumulated over 4 micro-batches, 3 epochs',
    '9,973 examples fill 1,246 micro-batches of 8, and 5 examples are left for one more: 1,247 in an epoch',
    '1,247 make 311 full groups, and 3 are left for one more step: 312 in an epoch, and 936 in 3 epochs',
    'What shipped divided examples times epochs by the batch size: 3,739. That counts micro-batches, not steps. Its schedule warms up for 374 steps',
    'But the run has 936 steps, and training ends here, with the schedule a quarter done. Warmup took 40% of the run, and the last step runs at 93.3% of the peak',
    'warmup for 94 steps, and the learning rate comes down to zero at the last step',
    'the model trained at 78.7% of the peak rate on average. The schedule was designed for 50.1%',
    'It takes 933 steps here, and on 30 examples it takes none']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  const output = fs.readFileSync(new URL('../scenarios/count-optimizer-steps-for-the-schedule/python/fixtures/expected-output.txt', import.meta.url), 'utf8');
  for (const printed of ['9,973', '1,247', '312', '936', '3,739', 'warmup takes 374 steps, 40% of the run; the last step runs at 93.3% of the peak', 'warmup takes  94 steps, 10% of the run; the last step runs at 0.0% of the peak']) assert.ok(output.includes(printed), printed);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('the count is stated before any schedule is drawn, and the schedule that shipped before the end of the run is marked', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const at = scene(t);
    for (let index = 1; index < 3; index += 1) {
      assert.ok(at.asked[index - 1] >= at.asked[index], `the three lines are asked in order at ${t}`);
      assert.ok(at.found[index - 1] >= at.found[index], `and answered in order at ${t}`);
    }
    if (at.found[0] > 0) assert.equal(at.asked[2], 1);
    if (at.shipped.drawn > 0) assert.equal(at.found[2], 1, `the count comes before the first curve at ${t}`);
    if (at.cut > 0) assert.equal(at.shipped.drawn, 1, `the whole schedule is drawn before the run is cut off at ${t}`);
    if (at.shipped.end > 0) assert.equal(at.cut, 1);
    if (at.counted.drawn > 0) assert.equal(at.shipped.line, 1, `what shipped is summed up before the right schedule appears at ${t}`);
    if (at.counted.end > 0) assert.equal(at.counted.drawn, 1);
    if (at.mean > 0) assert.equal(at.counted.line, 1);
  }
  const shipped = beatOf('shipped');
  const half = scene(shipped.start + 2.0).shipped.drawn;
  assert.ok(half > 0.3 && half < 0.7, 'the curve is drawn from left to right over the beat');
});

test('the final scene holds the count, both schedules, the end of the run, and the practice line', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual([end.asked, end.found], [[1, 1, 1], [1, 1, 1]]);
  assert.deepEqual([end.shipped, end.cut, end.counted, end.mean, end.practice], [{ drawn: 1, end: 1, line: 1 }, 1, { drawn: 1, end: 1, line: 1 }, 1, 1]);
  assert.deepEqual(end.trace.count, { batches: 1247, lastBatch: 5, inEpoch: 312, lastGroup: 3, steps: 936 });
  assert.deepEqual([end.trace.shipped.steps, end.trace.shipped.warmup, end.trace.shipped.last, end.trace.shipped.mean], [3739, 374, '0.9330', '0.7872']);
  assert.deepEqual([end.trace.counted.steps, end.trace.counted.warmup, end.trace.counted.last, end.trace.counted.mean], [936, 94, '0.0000', '0.5011']);
  assert.deepEqual(end.trace.practice, { dropping: 933, tiny: 0 });
});

test('the two curves are the schedules of the trace, sampled', () => {
  for (const [name, schedule] of [['shipped', trace.shipped], ['counted', trace.counted]]) {
    for (const [step, rate] of Object.entries(schedule.samples)) {
      assert.equal(learningRate(Number(step), schedule.steps, schedule.warmup).toFixed(4), rate, `${name} at step ${step}`);
    }
  }
  const shipped = Array.from({ length: 936 }, (_, step) => learningRate(step, 3739, 374));
  const counted = Array.from({ length: 936 }, (_, step) => learningRate(step, 936, 94));
  assert.ok(shipped.slice(374).every((rate) => rate >= 0.9329), 'after its warmup the schedule that shipped never comes down in the steps that ran');
  assert.ok(counted.slice(94).every((rate, index, all) => !index || rate <= all[index - 1]), 'the schedule built from the count only falls after its warmup');
  assert.ok(counted.at(-1) < 0.0001 && counted.at(-1) > 0);
});

test('every sampled moment is consistent: values in range, and steps that only add', () => {
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const at = scene(t);
    assert.ok(at.caption.length > 20, `caption at ${t}`);
    const values = [...at.asked, ...at.found, at.shipped.drawn, at.shipped.end, at.shipped.line, at.cut, at.counted.drawn, at.counted.end, at.counted.line, at.mean, at.practice];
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
  for (const needed of ['fillRect', 'fillText', 'strokeRect', 'lineTo', 'arc', 'stroke']) assert.ok(calls.has(needed), needed);
});
