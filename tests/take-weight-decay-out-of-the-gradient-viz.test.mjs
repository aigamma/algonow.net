// The lesson animation must replay the real steps: its trace is compared with
// the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, adaptiveStep, train, STEPS, LINES, X_LABEL, X0, X1, xOf, yOf, W, H } from '../scenarios/take-weight-decay-out-of-the-gradient/visuals/decoupledDecayModel.js';

const at = (relative) => new URL(`../scenarios/take-weight-decay-out-of-the-gradient/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(at('settings.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(at('expected-trace.json'), 'utf8'));
const output = fs.readFileSync(at('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(at('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const endOf = (kind) => beatOf(kind).start + beatOf(kind).duration - 0.01;
const DIM = '#9aa5bd', GREEN = '#62d98a', RED = '#e2606c';
const near = (one, other, within = 1e-6) => Math.abs(one - other) < within;
const round4 = (value) => Math.round(value * 1e4) / 1e4;
const alternating = (size, steps) => Array.from({ length: steps }, (unused, index) => (index % 2 === 0 ? size : -size));
// The weights another way: nothing is carried from step to step but the weight, and both averages are worked out
// again at every step from all the gradients so far.
function fromHistory(start, gradients, how, anchor = 0) {
  const { lr, decay, beta1, beta2, tiny } = data;
  let weight = start;
  const seen = [];
  const out = [];
  gradients.forEach((gradient, index) => {
    const step = index + 1;
    seen.push(how === 'shipped' ? gradient + decay * weight : gradient);
    const first = seen.reduce((sum, value, place) => sum + (1 - beta1) * beta1 ** (step - place - 1) * value, 0) / (1 - beta1 ** step);
    const second = seen.reduce((sum, value, place) => sum + (1 - beta2) * beta2 ** (step - place - 1) * value * value, 0) / (1 - beta2 ** step);
    const move = lr * first / (Math.sqrt(second) + tiny);
    weight = how === 'decoupled' ? weight - lr * decay * (weight - anchor) - move : weight - move;
    out.push(weight);
  });
  return out;
}
// A context that writes down the text and the lines that are drawn, with their color.
function recorder() {
  const calls = new Set();
  const written = [];
  const paths = [];
  const state = { globalAlpha: 1 };
  let path = [];
  const ctx = new Proxy({}, {
    get: (target, name) => (name === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(name));
      if (name === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle, alpha: state.globalAlpha });
      if (name === 'beginPath') path = [];
      if (name === 'moveTo' || name === 'lineTo') path.push([args[0], args[1]]);
      if (name === 'stroke') paths.push({ points: path, color: state.strokeStyle });
      return undefined;
    }),
    set: (target, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written, paths };
}
const drawn = (seconds) => { const out = recorder(); drawScene(out.ctx, scene(seconds)); return out; };

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  for (const size of Object.values(data.gradients)) for (const how of ['plain', 'shipped', 'decoupled']) {
    const ours = train(data.start, size, data.steps, how, data);
    const other = fromHistory(data.start, alternating(size, data.steps), how);
    assert.ok(ours.every((value, index) => near(value, other[index], 1e-12)), `${how} at ${size}: the weights that the whole history of gradients gives`);
  }
  for (const gradient of [4, 0.04, 500]) assert.ok(near(adaptiveStep(gradient, { m: 0, v: 0 }, 1, data), data.lr), 'the first step is one learning rate whatever the gradient');
  const state = { m: 0, v: 0 };
  adaptiveStep(4, state, 1, data);
  assert.deepEqual([Math.round(state.m * 1e6) / 1e6, Math.round(state.v * 1e6) / 1e6], [0.4, 0.016], 'the two averages are brought up to date');
  const last = data.steps - 1;
  assert.deepEqual(['plain', 'shipped', 'decoupled'].map((how) => round4(train(2, 4, 100, how, data)[last])), [1.9824, 1.9341, 1.7936]);
  assert.deepEqual(['plain', 'shipped', 'decoupled'].map((how) => round4(train(2, 0.04, 100, how, data)[last])), [1.9824, 1.12, 1.7936]);
  assert.ok(near(STEPS.decoupled(2, 4, { m: 0, v: 0 }, 1, data), 2 - 0.002 - 0.01, 1e-8), 'the first step with the decay beside it');
  const toward = train(2, data.practice.size, 100, 'decoupled', data, 2);
  assert.deepEqual([round4(toward[last]), toward.every((value, index) => near(value, fromHistory(2, alternating(4, 100), 'decoupled', 2)[index], 1e-12))], [1.984, true]);
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty-one seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['intro', 'plain', 'busy', 'quiet', 'decoupled', 'took', 'practice']);
  assert.deepEqual(LINES.map((line) => `${line.key} ${line.weight} in ${line.beat}`), ['plain busy in plain', 'shipped busy in busy', 'shipped quiet in quiet', 'decoupled busy in decoupled']);
});

test('captions state the measured results, in the names the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['Two weights start at 2.0', '4.0 for one and 0.04 for the other', 'A step of decay should take 0.1 percent of a weight',
    'the first steps of the optimizer take them to 1.9824',
    'The weight with large gradients ends at 1.9341: the decay took 0.0483 from it in 100 steps',
    'The weight with small gradients ends at 1.1200. The same decay took 0.8624 from it, about 18 times as much',
    'both weights follow one line to 1.7936: the decay took 0.1888 from each',
    'After 100 steps the weight stands at 1.9840, and not at 1.7936']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ['two weights that start at 2.0; learning rate 0.01, weight decay 0.1: 0.1% of a weight at every step',
    '100     1.9824     1.9341                  1.7936', '100     1.9824     1.1200                  1.7936', '1       1.9900     1.9900                  1.9880',
    'busy   as shipped 0.0483; taken from the weight 0.1888', 'quiet  as shipped 0.8624; taken from the weight 0.1888']) assert.ok(output.includes(printed), printed);
  for (const printed of ['decay toward zero:               1.7936', 'decay toward the starting value: 1.9840']) assert.ok(practiceOutput.includes(printed), printed);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('every line runs through the weights of its run, step by step, in its color', () => {
  const end = drawn(timeline.duration);
  const lines = end.paths.filter((path) => path.points.length === data.steps + 1);
  assert.equal(lines.length, 4, 'four lines of a hundred steps each');
  const wanted = [['plain', 'busy', DIM], ['shipped', 'busy', RED], ['shipped', 'quiet', RED], ['decoupled', 'busy', GREEN]];
  wanted.forEach(([how, weight, color], index) => {
    const history = train(data.start, data.gradients[weight], data.steps, how, data);
    const line = lines[index];
    assert.equal(line.color, color, `${how} ${weight}: its color`);
    assert.ok(near(line.points[0][0], xOf(0, data.steps)) && near(line.points[0][1], yOf(data.start)), 'every line starts at the starting weight');
    history.forEach((value, step) => {
      assert.ok(near(line.points[step + 1][0], xOf(step + 1, data.steps)) && near(line.points[step + 1][1], yOf(value), 1e-3), `${how} ${weight} at step ${step + 1}: the line is drawn from weights rounded to six decimals`);
    });
  });
  assert.ok(near(yOf(2) - yOf(1.8), yOf(1.4) - yOf(1.2)) && yOf(1.12) > yOf(1.9341) && xOf(100, 100) === X1 && xOf(0, 100) === X0, 'one scale for the weights, with the larger weight higher up');
  // The lines of the two weights coincide where the decay is the same for both, so one line stands for both.
  const quiet = train(data.start, data.gradients.quiet, data.steps, 'decoupled', data);
  const busy = train(data.start, data.gradients.busy, data.steps, 'decoupled', data);
  assert.ok(busy.every((value, index) => near(value, quiet[index])), 'taken from the weight, the two weights are one line');
});

test('the lines are drawn one after the other, each from the first step on, and its value is written when it is whole', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    now.drawn.forEach((steps, index) => {
      assert.ok(steps >= 0 && steps <= 100);
      if (steps > 0 && index > 0) assert.equal(now.drawn[index - 1], 100, `a line begins when the one before it is whole, at ${t.toFixed(2)}`);
      if (steps > 0) assert.equal(now.axes, 1);
    });
    if (now.shippedText > 0) assert.equal(now.drawn[2], 100);
    if (now.ruleText > 0) assert.equal(now.drawn[3], 100);
  }
  const half = drawn(beatOf('quiet').start + 1.7);
  const growing = half.paths.filter((path) => path.color === RED && path.points.length > 2 && path.points.length < 101);
  assert.equal(growing.length, 1, 'half way through its step, the line of the quiet weight is still growing');
  assert.ok(!half.written.some((entry) => entry.text.startsWith('as shipped, small gradients')), 'and its value is not written yet');
  assert.ok(half.written.some((entry) => entry.text === 'as shipped, large gradients: 1.9341'), 'while the line before it has its value');
  const ends = drawn(timeline.duration).written.filter((entry) => near(entry.x, X1 + 14) && entry.y < 340).map((entry) => [entry.text, entry.color]);
  assert.deepEqual(ends.slice(0, 4), [['no decay: 1.9824', DIM], ['as shipped, large gradients: 1.9341', RED], ['as shipped, small gradients: 1.1200', RED], ['from the weight, both: 1.7936', GREEN]]);
});

test('the final scene holds every line, both totals, and the practice line', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual([end.axes, end.drawn, end.shippedText, end.ruleText, end.practiceText], [1, [100, 100, 100, 100], 1, 1, 1]);
  assert.deepEqual([end.took, end.practice], [{ busy: { shipped: 0.0483, decoupled: 0.1888 }, quiet: { shipped: 0.8624, decoupled: 0.1888 } }, { towardZero: 1.7936, towardStart: 1.984 }]);
  assert.deepEqual([end.weights.busy.size, end.weights.quiet.size, end.weights.busy.plain.length, end.start, end.steps], [4, 0.04, 100, 2, 100]);
});

test('every sampled moment is consistent: values in range, and steps that only add', () => {
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    assert.ok(now.caption.length > 20, `caption at ${t}`);
    const values = [now.axes, ...now.drawn, now.shippedText, now.ruleText, now.practiceText];
    for (const value of [now.axes, now.shippedText, now.ruleText, now.practiceText]) assert.ok(value >= 0 && value <= 1);
    if (before) values.forEach((value, index) => assert.ok(value >= before[index] - 1e-9, `nothing is taken back at ${t}`));
    before = values;
  }
  assert.deepEqual([scene(0).axes, scene(0).drawn], [0, [0, 0, 0, 0]]);
});

test('drawScene writes the results into the finished picture, and runs against a bare 2D context at sampled moments', () => {
  const { ctx, calls, written } = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  written.length = 0;
  drawScene(ctx, scene(timeline.duration));
  for (const needed of ['fillRect', 'fillText', 'lineTo', 'stroke']) assert.ok(calls.has(needed), needed);
  const texts = written.map((entry) => entry.text);
  for (const text of ['two weights of one size over a hundred steps: what the decay takes from each', 'weight', 'steps', '2.0', '1.2', '0', '100',
    'as shipped, the decay took 0.0483 from the weight with large gradients, and 0.8624 from the one with small gradients',
    'taken from the weight itself, the decay took 0.1888 from each of the two',
    'practice: with a decay toward the starting value, the weight stands at 1.9840 after 100 steps, and not at 1.7936',
    'no decay', 'decay in the gradient, as shipped', 'decay taken from the weight']) assert.ok(texts.includes(text), text);
  assert.ok(written.every((entry) => entry.x >= X_LABEL - 1), 'nothing is written left of the margin');
});
