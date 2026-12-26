// The lesson animation must replay the real averages: its trace is compared
// with the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, smoothed, smoothedShipped, stepsUntilClose, spikes, percent, W, H } from '../scenarios/smooth-loss-with-corrected-moving-average/visuals/lossAverageModel.js';

const at = (relative) => new URL(`../scenarios/smooth-loss-with-corrected-moving-average/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(at('losses.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(at('expected-trace.json'), 'utf8'));
const output = fs.readFileSync(at('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(at('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const close = (one, other, message) => assert.ok(Math.abs(one - other) < 1e-9, `${message}: ${one} against ${other}`);
// The rows of the table that solution.py prints: step, loss, as shipped, filled, corrected.
const table = output.split('\n').slice(1, 1 + data.losses.length).map((line) => line.trim().split(/\s+/));
// The corrected average written out in full: every loss so far weighted by beta to the power of its age.
function weightedMean(losses, beta) {
  return losses.map((_, index) => {
    const weights = losses.slice(0, index + 1).map((__, place) => beta ** (index - place));
    return weights.reduce((sum, weight, place) => sum + weight * losses[place], 0) / weights.reduce((sum, weight) => sum + weight, 0);
  });
}
// A context that writes down what is drawn as text, and where.
function recorder() {
  const calls = new Set();
  const written = [];
  const ctx = new Proxy({}, {
    get: (target, key) => (key === 'canvas' ? { width: W, height: H } : (...args) => { calls.add(String(key)); if (key === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2] }); return undefined; }),
    set: () => true,
  });
  return { ctx, calls, written };
}

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  for (const [losses, beta] of [[data.losses, data.beta], [data.run, 0.5], [[2, 2, 2, 2, 2], 0.9], [[0.5, 6, 0.25, 3, 3, 1], 0.99], [data.losses, 0]]) {
    const right = smoothed(losses, beta);
    const old = smoothedShipped(losses, beta);
    weightedMean(losses, beta).forEach((value, index) => {
      close(right[index], value, `step ${index + 1} with a beta of ${beta}`);
      close(old[index], value * (1 - beta ** (index + 1)), 'as shipped, the corrected value times the share that is filled');
    });
  }
  assert.deepEqual(smoothed([], 0.9), []);
  assert.deepEqual([stepsUntilClose(0.9, 0.05), stepsUntilClose(0.99, 0.05), stepsUntilClose(0.9, 0.01), stepsUntilClose(0.5, 0.25), stepsUntilClose(0, 0.05), stepsUntilClose(0.9, 2)], [29, 299, 44, 2, 1, 1]);
  for (const wrong of [() => smoothed(data.losses, 1), () => smoothed(data.losses, -0.1), () => stepsUntilClose(1, 0.05), () => stepsUntilClose(0.9, 0), () => stepsUntilClose(0.9, -1)]) {
    assert.throws(wrong, (error) => error.name === 'ValueError');
  }
  const curve = smoothed(data.run, data.beta);
  assert.deepEqual([spikes(data.run, curve, 2), spikes(data.run, curve, 3), spikes(data.run, smoothedShipped(data.run, data.beta), 2)], [[7], [], [2, 3, 4, 5, 6, 7]]);
  assert.deepEqual([spikes([9, 1, 1, 5], smoothed([9, 1, 1, 5], 0.5), 2), spikes([1, 2], [1, 1.5], 2), spikes([], [], 2)], [[4], [], []]);
  assert.equal(data.losses.length, 12, 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty-five seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['intro', 'start', 'climb', 'share', 'divide', 'corrected', 'howlong', 'practice']);
});

test('captions state the measured results, in the numbers the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['The loss of the first 12 steps of a run. It goes up at 5 of the 11 steps, and still falls, from 2.31 to 1.90',
    'the average starts at 0. Every step keeps 0.9 of it and adds 0.1 of the loss, so after 1 step it is 0.23',
    'after 12 steps it is 1.49. It rose at 11 of 11 steps, while the loss fell',
    'Real losses fill 10% of it after 1 step, 47% after 6, and 72% after 12',
    '0.231 divided by 0.100 is 2.31: the first loss itself',
    'The corrected curve goes from 2.31 to 2.08. It falls as the loss does, and rises at 1 of 11 steps',
    'With a beta of 0.9, the curve that starts at 0 is more than 5% too low until step 29. With a beta of 0.99, until step 299',
    'a loss of 5.20 at step 7, against an average of 2.23 before it, is a spike. Against the curve from 0, steps 2 to 7 would all be spikes']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ['   1   2.31        0.23     10%       2.31', '   6   2.10        1.05     47%       2.23', '  12   1.90        1.49     72%       2.08',
    'the loss falls from 2.31 to 1.90; as shipped the curve rises at 11 of 11 steps, from 0.23 to 1.49', 'the corrected curve goes from 2.31 to 2.08',
    'with a beta of 0.9, the curve that starts at 0 is more than 5% too low until step 29', 'with a beta of 0.99, the curve that starts at 0 is more than 5% too low until step 299']) assert.ok(output.includes(printed), printed);
  for (const printed of ['step 7: a loss of 5.20 against an average of 2.23 before it', 'spikes with a factor of 2: step 7', 'the same test against the curve that starts at 0: steps 2 3 4 5 6 7']) assert.ok(practiceOutput.includes(printed), printed);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('each curve is drawn step by step, and nothing is said about a curve before it is complete', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where = `at ${t.toFixed(2)}`;
    for (const key of ['dot', 'old', 'bar', 'right']) {
      for (let index = 1; index < now.steps.length; index += 1) assert.ok(now.steps[index - 1][key] >= now.steps[index][key], `${key} one step after the other ${where}`);
    }
    now.steps.forEach((step) => {
      if (step.old > 0) assert.equal(step.dot, 1, `a loss is on show before its average ${where}`);
      if (step.bar > 0) assert.equal(step.old, 1, `the curve as shipped is complete before the shares ${where}`);
      if (step.right > 0) assert.ok(step.bar === 1 && now.steps.every((other) => other.bar === 1), `the shares are complete before a corrected value ${where}`);
    });
    if (now.steps[0].old > 0) assert.equal(now.zero, 1, `the curve as shipped starts from its 0 ${where}`);
    if (now.climbed > 0) assert.ok(now.steps.every((step) => step.old === 1), `the rises are counted when the curve is complete ${where}`);
    if (now.fell > 0) assert.ok(now.steps.every((step) => step.right === 1), where);
    if (now.howlong > 0) assert.equal(now.fell, 1, where);
    if (now.spike > 0) assert.equal(now.howlong, 1, where);
    // The panel holds the last step that the newest thing on show has reached.
    const key = { intro: 'dot', start: 'old', climb: 'old', share: 'bar', divide: 'right', corrected: 'right' }[now.beat];
    const reached = key ? now.steps.filter((step) => step[key] > 0).length : now.steps.length;
    assert.equal(now.focus, Math.max(0, reached - 1), `the panel follows the picture ${where}`);
  }
  const divide = scene(beatOf('divide').start + 2.6);
  assert.deepEqual([divide.focus, divide.steps[0].right, divide.steps[1].right], [0, 1, 0], 'the first corrected value has a step to itself');
});

test('the numbers in the panel are the rows of the table that the Python file prints', () => {
  const corrected = beatOf('corrected');
  table.forEach((row, index) => {
    const moment = index === 0 ? beatOf('divide').start + 2.6 : corrected.start + 0.5 + (index - 1) * 0.28 + 0.26;
    const now = scene(moment);
    assert.equal(now.focus, index, `step ${index + 1} is in the panel`);
    const { ctx, written } = recorder();
    drawScene(ctx, now);
    const panel = written.filter((entry) => entry.x >= 664 && entry.y >= 160 && entry.y <= 244);
    assert.deepEqual(panel.filter((entry) => entry.x === 664).map((entry) => entry.text), [`step ${row[0]} of 12`, 'loss', 'as shipped', 'filled', 'corrected']);
    assert.deepEqual(panel.filter((entry) => entry.x > 664).map((entry) => entry.text), row.slice(1), `the values of step ${row[0]}`);
  });
  const end = scene(timeline.duration);
  end.steps.forEach((step, index) => {
    // The trace holds four decimals, so a point is within half of the last one.
    const near = (shown, exact, message) => assert.ok(Math.abs(Number(shown) - exact) <= 0.00005 + 1e-12, `${message}: ${shown} against ${exact}`);
    near(step.shipped, smoothedShipped(data.losses, data.beta)[index], 'the point drawn for the average as shipped');
    near(step.corrected, weightedMean(data.losses, data.beta)[index], 'the point drawn for the corrected average');
    near(step.filled, 1 - 0.9 ** (index + 1), 'the bar');
    assert.equal(percent(step.filled), table[index][3]);
    assert.equal(Number(step.loss), data.losses[index]);
  });
});

test('the final scene holds both curves, every share, the two results, and the practice line', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual([end.focus, end.zero, end.climbed, end.shareTitle, end.fell, end.howlong, end.spike], [11, 1, 1, 1, 1, 1, 1]);
  assert.ok(end.steps.every((step) => step.dot === 1 && step.old === 1 && step.bar === 1 && step.right === 1));
  assert.deepEqual(end.rises, { loss: 5, shipped: 11, corrected: 1, of: 11 });
  assert.deepEqual(end.until, [{ beta: 0.9, step: 29 }, { beta: 0.99, step: 299 }]);
  assert.deepEqual(end.practice, { factor: 2, spikes: [7], loss: '5.20', before: '2.2330', alarms: [2, 3, 4, 5, 6, 7] });
  assert.ok(end.steps.every((step) => Number(step.shipped) < 1.9 && Number(step.corrected) > 2.08 - 1e-9), 'as shipped every value is below every loss, and the corrected curve is among the losses');
});

test('every sampled moment is consistent: twelve steps, values in range, and steps that only add', () => {
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    assert.ok(now.caption.length > 20, `caption at ${t}`);
    assert.equal(now.steps.length, 12);
    assert.ok(now.focus >= 0 && now.focus < 12);
    const values = [now.zero, now.climbed, now.shareTitle, now.fell, now.howlong, now.spike, ...now.steps.flatMap((step) => [step.dot, step.old, step.bar, step.right])];
    for (const value of values) assert.ok(value >= 0 && value <= 1);
    if (before) values.forEach((value, index) => assert.ok(value >= before[index], `nothing is taken back at ${t}`));
    before = values;
  }
  assert.ok(scene(0).steps.every((step) => step.dot === 0 && step.old === 0 && step.bar === 0 && step.right === 0));
});

test('drawScene writes the results into the finished picture, and runs against a bare 2D context at sampled moments', () => {
  const { ctx, calls, written } = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  written.length = 0;
  drawScene(ctx, scene(timeline.duration));
  for (const needed of ['fillRect', 'fillText', 'arc', 'stroke', 'lineTo']) assert.ok(calls.has(needed), needed);
  const texts = written.map((entry) => entry.text);
  for (const text of ['as shipped the curve rises at 11 of 11 steps, from 0.23 to 1.49, while the loss falls', 'corrected, it goes from 2.31 to 2.08, and rises at 1 of 11 steps',
    'from 0, the curve is more than 5% too low until step 29 with a beta of 0.9, and until step 299 with 0.99',
    'practice: step 7 has a loss of 5.20 against an average of 2.23 before it: a spike', '5.20, above this scale',
    'the share of the average that real losses have filled', 'step 12 of 12', 'the loss of each step', 'the average as shipped', 'the corrected average']) assert.ok(texts.includes(text), text);
  // The bars carry the shares of the Python table, and each curve ends with its last value.
  const bars = written.filter((entry) => entry.text.endsWith('%') && entry.x < 664).map((entry) => entry.text);
  assert.deepEqual(bars, table.map((row) => row[3]));
  const ends = written.filter((entry) => entry.x === 100 + 11 * 44 + 12).map((entry) => entry.text);
  assert.deepEqual(ends, ['1.90', '1.49', '2.08']);
  assert.deepEqual(written.filter((entry) => entry.y === 405 && entry.x >= 100).map((entry) => entry.text), table.map((row) => row[0]), 'the steps are numbered under the bars');
});
