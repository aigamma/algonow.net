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
// @@FURTHER@@
// ---------------------------------------------------------- further inputs

// After each rest the figure replays two further runs with settings of their own (python/fixtures/alternate-inputs.json),
// each traced by the Python suite (alternate-traces.json). The tests below hold for them, and the lesson's own run
// draws exactly as published.
import { motionRecorder, frame } from './helpers/lesson-motion.mjs';
import { MAX_STEPS, CHECKPOINT_LABEL, PLOT_X, PLOT_W, FACTS_X, RATE, WEIGHT } from '../scenarios/resume-training-from-a-complete-checkpoint/visuals/resumeModel.js';

const alternateInputs = read('../scenarios/resume-training-from-a-complete-checkpoint/python/fixtures/alternate-inputs.json');
const alternateTraces = read('../scenarios/resume-training-from-a-complete-checkpoint/python/fixtures/alternate-traces.json');
// A further input the model turns away fails the tests of the further inputs, not the loading of this suite.
const replayOf = (input, name, stored) => {
  let built;
  try { built = buildTrace(input); } catch (error) { return { label: name, data: input, stored, error }; }
  const laid = buildTimeline(built);
  return { label: name, data: input, trace: built, stored: stored ?? built, timeline: laid, scene: (seconds) => sceneAt(laid, built, input, seconds) };
};
const alternates = alternateInputs.map((input, index) => replayOf(input, `input ${index + 2}`, alternateTraces[index]));
const further = () => alternates.map((replay) => { assert.equal(replay.error, undefined, `${replay.label} is drawn`); return replay; });
const lessonReplay = replayOf(data, "the lesson's own run", expected);
const drawnFor = (replay, seconds) => frame(W, H, replay.scene, drawScene, seconds);
const captionsOf = (replay) => replay.timeline.beats.map((beat) => beat.caption);
const PREFIX = 'this run cannot be drawn truthfully: ';
const TINT = '#8696b8', AMBER = '#f0b94b', GREEN = '#62d98a', RED = '#e2606c';
const WIDE = 0.6;   // the audits measure a character at 0.6 em, the widest face the figure gets
const sizeOf = (font) => Number(/([0-9.]+)px/.exec(font)[1]);
// A text's box as the audits measure it: 0.6 em a character, from 0.78 of its size above the baseline to 0.22 below.
const boxOf = (item) => {
  const size = sizeOf(item.font);
  const width = item.text.length * WIDE * size;
  const left = item.align === 'center' ? item.x - width / 2 : (item.align === 'right' ? item.x - width : item.x);
  return { text: item.text, left, right: left + width, top: item.y - 0.78 * size, bottom: item.y + 0.22 * size };
};
// The run again without the lesson's functions: a loop handed a weight, a velocity and the steps to run, which reads its
// learning rates from a table built from the settings another way, as lesson_support.py does in the Python suite.
const tableOf = (settings) => Array.from({ length: settings.steps }, (_, step) => (step < settings.warmup ? settings.peak * (step + 1) / settings.warmup
  : settings.peak - settings.peak * (step - settings.warmup) / (settings.steps - settings.warmup)));
const loop = (settings, weight, velocity, from, to) => {
  const table = tableOf(settings);
  const weights = [];
  for (let step = from; step < to; step += 1) {
    velocity = settings.momentum * velocity + 2 * (weight - settings.target) + settings.batchNoise[step];
    weight -= table[step] * velocity;
    weights.push(weight);
  }
  return { weight, velocity, weights };
};
// Every line a frame strokes, with its color, whether it is dashed, and its points.
const linesOf = (replay, seconds) => {
  const lines = [];
  const state = { strokeStyle: '#000', dash: [] };
  let points = [];
  const ctx = new Proxy({}, {
    get: (target, key) => {
      if (key === 'canvas') return { width: W, height: H };
      if (key === 'beginPath') return () => { points = []; };
      if (key === 'moveTo' || key === 'lineTo') return (x, y) => { points.push([x, y]); };
      if (key === 'stroke') return () => { lines.push({ color: state.strokeStyle, dashed: state.dash.length > 0, points }); };
      if (key === 'setLineDash') return (dash) => { state.dash = dash; };
      return () => undefined;
    },
    set: (target, key, value) => { state[key] = value; return true; },
  });
  drawScene(ctx, replay.scene(seconds));
  return lines;
};
const yOf = (chart, value) => chart.top + chart.height * (1 - value / chart.max);
const xOf = (steps, step) => PLOT_X + PLOT_W * step / steps;
// The curves of a frame: the lines inside the two charts (the key's swatches and the line of the crash lie elsewhere).
const curvesOf = (replay, seconds) => linesOf(replay, seconds).filter((line) => [TINT, AMBER, GREEN].includes(line.color) && line.points.every(([, y]) => y < 420));
const inChart = (chart, [x, y]) => x >= PLOT_X - 1e-9 && x <= PLOT_X + PLOT_W + 1e-9 && y >= chart.top - 1e-9 && y <= chart.top + chart.height + 1e-9;

const FURTHER_CAPTIONS = [
  [
    "A fine-tune of 28 steps on one weight. The learning rate climbs for 5 steps to 0.160, and then falls in a straight line. This is the run as it was planned.",
    "Left alone, the run takes the weight from 0 to 2.4145, close to the 2.4 that fits the data.",
    "A checkpoint is written after step 15: the weight is 2.8363, the velocity 0.3985, and the step is 15. Then the machine is lost.",
    "What shipped read the weight alone. The count started again at 0: the learning rate climbed a second time, the momentum was gone, and the first 13 batches were trained on twice. It ends at 3.3656, 0.9511 away.",
    "Read the step and the velocity back as well, and the run goes on at step 15 with a learning rate of 0.090. It ends at 2.4145: the same number as the uninterrupted run.",
    "Practice variation: a real run also draws random numbers. Save the state of the generator too, or the resumed run ends at 2.8746 where 2.3906 belongs.",
  ],
  [
    "A fine-tune of 16 steps on one weight. The learning rate climbs for 2 steps to 0.220, and then falls in a straight line. This is the run as it was planned.",
    "Left alone, the run takes the weight from 0 to 1.4987, close to the 1.5 that fits the data.",
    "A checkpoint is written after step 9: the weight is 1.5450, the velocity -3.4775, and the step is 9. Then the machine is lost.",
    "What shipped read the weight alone. The count started again at 0: the learning rate climbed a second time, the momentum was gone, and the first 7 batches were trained on twice. It ends at 0.7415, 0.7572 away.",
    "Read the step and the velocity back as well, and the run goes on at step 9 with a learning rate of 0.110. It ends at 1.4987: the same number as the uninterrupted run.",
    "Practice variation: a real run also draws random numbers. Save the state of the generator too, or the resumed run ends at 1.2930 where 1.9368 belongs.",
  ],
];

// The lesson's own captions and finished picture as published, before the further inputs.
const PUBLISHED = [
  "A fine-tune of 20 steps on one weight. The learning rate climbs for 4 steps to 0.240, and then falls in a straight line. This is the run as it was planned.",
  "Left alone, the run takes the weight from 0 to 3.0199, close to the 3.0 that fits the data.",
  "A checkpoint is written after step 10: the weight is 1.7288, the velocity 0.7139, and the step is 10. Then the machine is lost.",
  "What shipped read the weight alone. The count started again at 0: the learning rate climbed a second time, the momentum was gone, and the first 10 batches were trained on twice. It ends at 2.1461, 0.8738 away.",
  "Read the step and the velocity back as well, and the run goes on at step 10 with a learning rate of 0.150. It ends at 3.0199: the same number as the uninterrupted run.",
  "Practice variation: a real run also draws random numbers. Save the state of the generator too, or the resumed run ends at 2.6923 where 3.4812 belongs.",
];
const PUBLISHED_TEXTS = [
  ["a checkpoint has to hold the step and the velocity, not only the weight",28,36,"#e9edf6"],
  ["learning rate, by step",28,68,"#9aa5bd"],
  ["0",76,188,"#9aa5bd"],
  ["0.12",76,140,"#9aa5bd"],
  ["0.24",76,92,"#9aa5bd"],
  ["0",84,198,"#9aa5bd"],
  ["5",209,198,"#9aa5bd"],
  ["10",334,198,"#9aa5bd"],
  ["15",459,198,"#9aa5bd"],
  ["20",584,198,"#9aa5bd"],
  ["the weight, after each step",28,220,"#9aa5bd"],
  ["0",76,392,"#9aa5bd"],
  ["3.0",76,294.5,"#9aa5bd"],
  ["0",84,402,"#9aa5bd"],
  ["5",209,402,"#9aa5bd"],
  ["10",334,402,"#9aa5bd"],
  ["15",459,402,"#9aa5bd"],
  ["20",584,402,"#9aa5bd"],
  ["checkpoint, then the machine is lost",342,214,"#e2606c"],
  ["never interrupted",624,92,"#8696b8"],
  ["ends at 3.0199",624,110,"#e9edf6"],
  ["in the checkpoint: step 10,",624,148,"#e2606c"],
  ["weight 1.7288, velocity 0.7139",624,166,"#e2606c"],
  ["what shipped: the weight alone",624,206,"#f0b94b"],
  ["ends at 2.1461",624,224,"#f0b94b"],
  ["0.8738 away",624,242,"#f0b94b"],
  ["a complete checkpoint",624,282,"#62d98a"],
  ["ends at 3.0199",624,300,"#62d98a"],
  ["the same number, to the last digit",624,318,"#62d98a"],
  ["practice: save the state of the",624,358,"#f0b94b"],
  ["random generator as well",624,376,"#f0b94b"],
  ["never interrupted",62,444,"#9aa5bd"],
  ["resumed from the weight alone",284,444,"#9aa5bd"],
  ["resumed from a complete checkpoint",566,444,"#9aa5bd"],
  ["the dotted line is the weight that fits the data; the green run lies on top of the one that was never interrupted",28,468,"#9aa5bd"],
];
const PUBLISHED_STROKES = [
  [84.5,80.5,500,104,"#232c40"],
  [84.5,232.5,500,156,"#232c40"],
];
const PUBLISHED_PATHS = [
  ["stroke",84,291,584,291,"#9aa5bd"],
  ["stroke",84,88,559,178,"#8696b8"],
  ["stroke",84,243.07,584,388,"#8696b8"],
  ["stroke",334.5,80,334.5,388,"#e2606c"],
  ["stroke",334,88,559,160,"#f0b94b"],
  ["stroke",334,279.79,584,331.81,"#f0b94b"],
  ["stroke",334,124,559,178,"#62d98a"],
  ["stroke",334,284.12,584,331.81,"#62d98a"],
  ["stroke",28,440.5,54,440.5,"#8696b8"],
  ["stroke",250,440.5,276,440.5,"#f0b94b"],
  ["stroke",532,440.5,558,440.5,"#62d98a"],
];

test('the further inputs replay what the Python solution traces, and a loop of their own agrees', () => {
  assert.equal(alternates.length, 2);
  for (const replay of [lessonReplay, ...further()]) {
    const { trace: built, data: settings } = replay;
    assert.deepEqual(built, replay.stored, `${replay.label}: the trace is Python's`);
    const { steps, checkpointAt: at } = settings;
    const whole = loop(settings, 0, 0, 0, steps);
    const first = loop(settings, 0, 0, 0, at);
    const shipped = loop(settings, first.weight, 0, 0, steps - at);
    const resumed = loop(settings, first.weight, first.velocity, at, steps);
    const within = (value, printed, what) => assert.ok(Math.abs(value - Number(printed)) <= 0.00005 + 1e-12, `${replay.label}: ${what} ${value} against ${printed}`);
    within(whole.weight, built.end, 'the end');
    within(first.weight, built.checkpoint.w, 'the weight in the checkpoint');
    within(first.velocity, built.checkpoint.velocity, 'the velocity in the checkpoint');
    within(shipped.weight, built.shipped.end, 'the end of what shipped');
    within(Math.abs(shipped.weight - whole.weight), built.shipped.away, 'how far it is');
    within(resumed.weight, built.resumed.end, 'the end of the resumed run');
    whole.weights.forEach((value, index) => within(value, built.whole[index], `the weight after step ${index + 1}`));
    shipped.weights.forEach((value, index) => within(value, built.shipped.weights[index], `what shipped after step ${index + 1}`));
    assert.deepEqual(built.rates, tableOf(settings).map((rate) => rate.toFixed(3)), `${replay.label}: the schedule`);
    assert.deepEqual([built.steps, built.checkpointAt, built.target, built.checkpoint.step], [steps, at, settings.target, at]);
    assert.deepEqual(built.resumed.weights, built.whole.slice(at), `${replay.label}: the resumed run retraces the uninterrupted one`);
    assert.equal(built.resumed.same, true);
    assert.equal(built.resumed.end, built.end);
    assert.deepEqual(built.shipped.rates, built.rates.slice(0, steps - at), `${replay.label}: what shipped ran the first rates again`);
    assert.deepEqual(built.practice, settings.practice, `${replay.label}: the practice ends are the fixture's, which the Python suite checks against the practice answer`);
  }
  assert.deepEqual(alternates.map(captionsOf), FURTHER_CAPTIONS);
});

test('the further inputs leave the lesson\'s own figure exactly as published', () => {
  assert.deepEqual(captionsOf(lessonReplay), PUBLISHED);
  const end = drawnFor(lessonReplay, lessonReplay.timeline.duration);
  const round = (value) => Math.round(value * 100) / 100;
  assert.deepEqual(end.texts.map((item) => [item.text, round(item.x), round(item.y), item.color]), PUBLISHED_TEXTS);
  assert.deepEqual(end.strokes.map((item) => [round(item.x), round(item.y), round(item.w), round(item.h), item.color]), PUBLISHED_STROKES);
  assert.deepEqual(end.paths.map((item) => [item.kind, ...item.box.map(round), item.color]), PUBLISHED_PATHS);
});

test('each further input is another run than the lesson\'s: its settings, its ends, and where what shipped lands', () => {
  const features = (replay) => {
    const built = replay.trace;
    return { steps: built.steps, warmup: replay.data.warmup, peak: [...built.rates].sort().reverse()[0], momentum: replay.data.momentum, target: built.target,
      checkpointAt: built.checkpointAt, end: built.end, velocity: Number(built.checkpoint.velocity) > 0 ? 'forward' : 'back',
      shipped: Number(built.shipped.end) > Number(built.end) ? 'above' : 'below', seed: built.practice.seed };
  };
  const [own, second, third] = [lessonReplay, ...further()].map(features);
  assert.deepEqual(own, { steps: 20, warmup: 4, peak: '0.240', momentum: 0.7, target: 3, checkpointAt: 10, end: '3.0199', velocity: 'forward', shipped: 'below', seed: 5 });
  assert.deepEqual(second, { steps: 28, warmup: 5, peak: '0.160', momentum: 0.75, target: 2.4, checkpointAt: 15, end: '2.4145', velocity: 'forward', shipped: 'above', seed: 7 });
  assert.deepEqual(third, { steps: 16, warmup: 2, peak: '0.220', momentum: 0.5, target: 1.5, checkpointAt: 9, end: '1.4987', velocity: 'back', shipped: 'below', seed: 23 });
  const differing = (one, other) => Object.keys(one).filter((key) => one[key] !== other[key]).length;
  assert.deepEqual([differing(own, second), differing(own, third), differing(second, third)], [9, 9, 10]);
});

const LIMIT_CASES = (() => {
  const own = data;
  const [longer, short] = alternateInputs;
  const run = (target, steps, warmup, peak, momentum, checkpointAt, batchNoise) => ({ target, steps, warmup, peak, momentum, checkpointAt, batchNoise,
    practice: { seed: 1, whole: '1.0000', restarted: '2.0000' } });
  const but = (base, changes) => ({ ...structuredClone(base), ...changes });
  const half = [-1.0, 0.2, -0.5, 0.4, 0.5, -1.7, -1.9, 1.3, -1.0, -1.1, 2.0, -0.1, 1.3, -0.1, 0.6, -1.4, 0.5, 1.5, 0.1, 1.0, 0.7, -1.7, 1.0, 0.4, -0.8, -1.9, 1.5, -0.1];
  const longRun = run(2.2, 248, 30, 0.12, 0.6, 148, [...Array(140).fill(1.0), ...Array(108).fill(0.0)]);
  const { practice: _, ...bare } = own;
  return [
    ["the lesson's run", own],
    ['the longer run', longer],
    ['the short run', short],
    ['a run without its practice line', bare],
    ['a run with a key more', but(own, { seed: 1 })],
    ['a run with a key renamed', Object.fromEntries(Object.entries(structuredClone(own)).map(([key, value]) => [key === 'momentum' ? 'momentun' : key, value]))],
    ['a list for settings', [own]],
    ['a run of 18 steps', but(own, { steps: 18 })],
    ['a run of 252 steps', but(own, { steps: 252 })],
    ['a run of 0 steps', but(own, { steps: 0 })],
    ['steps as text', but(own, { steps: '20' })],
    ['a run of 4 steps', run(1.5, 4, 2, 0.24, 0.5, 2, [-1.6, 0.8, 0.6, 1.8])],
    ['a run of 248 steps, its checkpoint after step 148', longRun],
    ['a run of 248 steps, its checkpoint after step 149', but(longRun, { checkpointAt: 149 })],
    ['a warmup of 1', but(own, { warmup: 1 })],
    ['a warmup of 2.5', but(own, { warmup: 2.5 })],
    ['a warmup 2 steps short of the end', run(2.0, 16, 14, 0.24, 0.6, 9, [1.4, 1.0, -0.3, -1.0, 0.0, -0.4, 1.1, -0.8, -0.1, 0.3, 1.6, 0.0, -0.9, 1.0, 0.5, -1.0])],
    ['a warmup 1 step short of the end', but(own, { warmup: 19 })],
    ['a peak of 0', but(own, { peak: 0 })],
    ['a peak as text', but(own, { peak: '0.24' })],
    ['a peak of 0.26', run(2.6, 20, 4, 0.26, 0.6, 10, [-1.5, 1.4, 1.1, -1.0, 0.0, -0.2, 0.6, 1.2, -1.6, -1.9, 1.3, -0.3, 1.0, -2.0, -0.2, 0.9, -1.1, 1.8, 1.6, -1.9])],
    ['a peak of 0.261', but(own, { peak: 0.261 })],
    ['a momentum of 0', but(own, { momentum: 0 })],
    ['a momentum as text', but(own, { momentum: '0.7' })],
    ['a momentum of 1', but(own, { momentum: 1 })],
    ['a target of 0.3', but(own, { target: 0.3 })],
    ['a target as text', but(own, { target: '3.0' })],
    ['a target of 0.4', run(0.4, 20, 4, 0.12, 0.5, 10, [-0.3, 0.0, -0.1, 0.1, 0.1, -0.4, -0.5, 0.3, -0.2, -0.3, 0.5, 0.0, 0.3, 0.0, 0.1, -0.3, 0.1, 0.4, 0.0, 0.2])],
    ['a target of 4.9', but(own, { target: 4.9 })],
    ['a target of 2.45', but(own, { target: 2.45 })],
    ['a checkpoint before half the run', but(longer, { checkpointAt: 13 })],
    ['a checkpoint at half the run', but(longer, { checkpointAt: 14, batchNoise: half })],
    ['a checkpoint after step 16 of 28', but(longer, { checkpointAt: 16, batchNoise: half })],
    ['a checkpoint after step 17 of 28', but(longer, { checkpointAt: 17 })],
    ['a checkpoint after step 12 of 20', but(own, { checkpointAt: 12 })],
    ['a checkpoint after half a step more', but(longer, { checkpointAt: 15.5 })],
    ['a batch too few', but(own, { batchNoise: own.batchNoise.slice(0, -1) })],
    ['a batch as text', but(own, { batchNoise: ['0.5', ...own.batchNoise.slice(1)] })],
    ['the batch noise as text', but(own, { batchNoise: '0'.repeat(20) })],
    ['practice ends that agree', but(own, { practice: { seed: 5, whole: '3.4812', restarted: '3.4812' } })],
    ['a practice end of three decimals', but(own, { practice: { seed: 5, whole: '3.481', restarted: '2.6923' } })],
    ['a practice seed of true', but(own, { practice: { seed: true, whole: '3.4812', restarted: '2.6923' } })],
    ['practice ends as numbers', but(own, { practice: { seed: 5, whole: 3.4812, restarted: 2.6923 } })],
    ['several limits at once', but(own, { warmup: 1, peak: 0.3, momentum: 1.2, target: 5.0 })],
    ['a learning rate halfway between two printed numbers', but(own, { peak: 0.125, warmup: 2 })],
    ['a weight halfway between two printed numbers', run(1.0, 4, 2, 0.25, 0.5, 2, [1.75, 0.0, 0.0, 0.0])],
    ['a weight of what shipped halfway between two printed numbers', run(1.0, 4, 2, 0.25, 0.5, 2, [-2.125, 0.34375, 0.15625, 2.46875])],
    ['a velocity halfway between two printed numbers', run(1.0, 4, 2, 0.25, 0.5, 2, [0.625, 2.1875, 0.34375, -1.84375])],
    ['a distance halfway between two printed numbers', run(1.0, 4, 2, 0.25, 0.5, 2, [-2.625, 0.96875, 1.375, -0.1875])],
    ['a learning rate halfway that both print alike', run(2.0, 16, 2, 0.1875, 0.6, 9, [1.8, 1.8, -1.8, -1.7, 1.3, 0.9, 0.7, -0.8, 0.4, 0.4, 0.3, -1.4, -0.3, -0.4, 0.9, 2.0])],
    ['a run that leaves the chart', but(own, { batchNoise: own.batchNoise.map((value) => value - 2) })],
    ['a run that dips below the chart', but(own, { batchNoise: [7.0, ...own.batchNoise.slice(1)] })],
    ['rates that print the peak a step early', but(own, { warmup: 18, peak: 0.005 })],
    ['the short run with its last batch 4 higher', but(short, { batchNoise: [...short.batchNoise.slice(0, -1), short.batchNoise.at(-1) + 4] })],
    ['a run that ends just within reading of its target', but(longer, { batchNoise: [0.7, -1.6, 0.5, 1.4, 1.3, 0.1, 0.5, -0.5, 0.1, -1.6, 0.7, 0.4, -0.9, -0.5, 0.9, -0.2, 1.8, 1.9, 1.4, -1.6, -1.7, -0.8, -0.6, 0.8, 1.3, 0.3, 0.6, 0.3] })],
    ['a velocity of zero in the checkpoint', but(short, { batchNoise: [1.8, 1.8, -1.8, -1.7, 1.3, 0.9, 0.7, -0.8, 0.3758019116759691, 0.4, 0.3, -1.4, -0.3, -0.4, 0.9, 2.0] })],
    ['a velocity a hair below zero in the checkpoint', but(short, { batchNoise: [1.8, 1.8, -1.8, -1.7, 1.3, 0.9, 0.7, -0.8, 0.37580091167596913, 0.4, 0.3, -1.4, -0.3, -0.4, 0.9, 2.0] })],
    ['what shipped ends next to the run', but(longer, { batchNoise: [-1.8, 0.8, -1.4, -0.1, 0.7, 1.2, -0.2, 0.0, -1.9, -0.3, -0.5, 1.4, 0.2, 1.0, -0.3, -1.3, 1.4, 1.3, -0.5, -1.6, 0.0, 0.0, 1.1, 0.4, 0.0, 0.3, -0.5, -1.8] })],
    ["what shipped ends within a line's width", but(longer, { batchNoise: [-0.6, 1.3, -0.6, -1.8, -0.1, 0.9, 0.7, -1.7, 0.0, -1.2, -1.9, 1.9, 0.8, -0.6, 1.1, 1.2, -2.0, -0.5, -0.8, -1.8, 1.0, 1.5, -0.1, 1.3, 0.2, -0.4, 0.3, 1.3] })],
    ["what shipped ends just over a line's width away", but(longer, { batchNoise: [1.6, -0.1, -0.1, 0.2, 1.4, 0.9, 1.6, -0.8, -1.0, 1.5, -0.7, -0.3, 1.8, -0.1, -0.1, -1.8, -1.3, 1.2, 0.5, -1.6, 0.6, 1.7, -0.3, -0.5, 0.1, -0.8, -0.8, -1.9] })],
    ['practice ends of fifty-eight digits', but(own, { practice: { seed: 5, whole: `${'1'.repeat(58)}.0000`, restarted: `${'2'.repeat(58)}.0000` } })],
    ['practice ends of fifty-nine digits', but(own, { practice: { seed: 5, whole: `${'1'.repeat(59)}.0000`, restarted: `${'2'.repeat(59)}.0000` } })],
  ];
})();

// What the model says of each run at an edge it refuses, word for word; the runs at an edge it draws are not here.
const REFUSALS = {
  "a run without its practice line":
    "the settings are an object of exactly target, steps, warmup, peak, momentum, checkpointAt, batchNoise and practice",
  "a run with a key more":
    "the settings are an object of exactly target, steps, warmup, peak, momentum, checkpointAt, batchNoise and practice",
  "a run with a key renamed":
    "the settings are an object of exactly target, steps, warmup, peak, momentum, checkpointAt, batchNoise and practice",
  "a list for settings":
    "the settings are an object of exactly target, steps, warmup, peak, momentum, checkpointAt, batchNoise and practice",
  "a run of 18 steps":
    "a run of 18 steps: a run is a whole number of steps from 4 to 248 that 4 divides, as the axis of the steps is labeled at its quarters, and over more than 248 steps two would stand less than 2 px apart, closer than the line is wide",
  "a run of 252 steps":
    "a run of 252 steps: a run is a whole number of steps from 4 to 248 that 4 divides, as the axis of the steps is labeled at its quarters, and over more than 248 steps two would stand less than 2 px apart, closer than the line is wide",
  "a run of 0 steps":
    "a run of 0 steps: a run is a whole number of steps from 4 to 248 that 4 divides, as the axis of the steps is labeled at its quarters, and over more than 248 steps two would stand less than 2 px apart, closer than the line is wide",
  "steps as text":
    "a run of \"20\" steps: a run is a whole number of steps from 4 to 248 that 4 divides, as the axis of the steps is labeled at its quarters, and over more than 248 steps two would stand less than 2 px apart, closer than the line is wide",
  "a run of 248 steps, its checkpoint after step 149":
    "a checkpoint after step 149 of 248: it is written after a whole number of steps, no fewer than half of the run, as the caption says the batches what shipped trains on again were all trained on before, and early enough that its label, 226.8 px from 8 px after its line, ends at least a character's width, 6.3 px, before the facts at 624 px",
  "a warmup of 1":
    "a warmup of 1: the caption says the learning rate climbs for the steps of the warmup and then falls, so the warmup is a whole number from 2, as a warmup of one step would start at the peak, to 2 short of the run, as one step short would end on it",
  "a warmup of 2.5":
    "a warmup of 2.5: the caption says the learning rate climbs for the steps of the warmup and then falls, so the warmup is a whole number from 2, as a warmup of one step would start at the peak, to 2 short of the run, as one step short would end on it",
  "a warmup 1 step short of the end":
    "a warmup of 19: the caption says the learning rate climbs for the steps of the warmup and then falls, so the warmup is a whole number from 2, as a warmup of one step would start at the peak, to 2 short of the run, as one step short would end on it",
  "a peak of 0":
    "a peak of 0: the learning rate is drawn on a chart from 0 to 0.26, so the peak is more than 0 and at most 0.26",
  "a peak as text":
    "a peak of \"0.24\": the learning rate is drawn on a chart from 0 to 0.26, so the peak is more than 0 and at most 0.26",
  "a peak of 0.261":
    "a peak of 0.261: the learning rate is drawn on a chart from 0 to 0.26, so the peak is more than 0 and at most 0.26",
  "a momentum of 0":
    "a momentum of 0: a momentum is more than 0, or the velocity in the checkpoint would carry nothing for the caption to say was gone, and less than 1, or the velocity would never fade",
  "a momentum as text":
    "a momentum of \"0.7\": a momentum is more than 0, or the velocity in the checkpoint would carry nothing for the caption to say was gone, and less than 1, or the velocity would never fade",
  "a momentum of 1":
    "a momentum of 1: a momentum is more than 0, or the velocity in the checkpoint would carry nothing for the caption to say was gone, and less than 1, or the velocity would never fade",
  "a target of 0.3":
    "a target of 0.3: the target is written with one decimal, and its label stands on the chart of the weight from 0.4, 2.5 px clear of the label 0 at its foot, where 0.3 would touch it, to 4.8, its top",
  "a target as text":
    "a target of \"3.0\": the target is written with one decimal, and its label stands on the chart of the weight from 0.4, 2.5 px clear of the label 0 at its foot, where 0.3 would touch it, to 4.8, its top",
  "a target of 4.9":
    "a target of 4.9: the target is written with one decimal, and its label stands on the chart of the weight from 0.4, 2.5 px clear of the label 0 at its foot, where 0.3 would touch it, to 4.8, its top",
  "a target of 2.45":
    "a target of 2.45: the target is written with one decimal, and its label stands on the chart of the weight from 0.4, 2.5 px clear of the label 0 at its foot, where 0.3 would touch it, to 4.8, its top",
  "a checkpoint before half the run":
    "a checkpoint after step 13 of 28: it is written after a whole number of steps, no fewer than half of the run, as the caption says the batches what shipped trains on again were all trained on before, and early enough that its label, 226.8 px from 8 px after its line, ends at least a character's width, 6.3 px, before the facts at 624 px",
  "a checkpoint after step 17 of 28":
    "a checkpoint after step 17 of 28: it is written after a whole number of steps, no fewer than half of the run, as the caption says the batches what shipped trains on again were all trained on before, and early enough that its label, 226.8 px from 8 px after its line, ends at least a character's width, 6.3 px, before the facts at 624 px",
  "a checkpoint after step 12 of 20":
    "a checkpoint after step 12 of 20: it is written after a whole number of steps, no fewer than half of the run, as the caption says the batches what shipped trains on again were all trained on before, and early enough that its label, 226.8 px from 8 px after its line, ends at least a character's width, 6.3 px, before the facts at 624 px",
  "a checkpoint after half a step more":
    "a checkpoint after step 15.5 of 28: it is written after a whole number of steps, no fewer than half of the run, as the caption says the batches what shipped trains on again were all trained on before, and early enough that its label, 226.8 px from 8 px after its line, ends at least a character's width, 6.3 px, before the facts at 624 px",
  "a batch too few":
    "the batch noise is a list of 20 numbers, one for each step",
  "a batch as text":
    "the batch noise is a list of 20 numbers, one for each step",
  "the batch noise as text":
    "the batch noise is a list of 20 numbers, one for each step",
  "practice ends that agree":
    "the practice line needs the seed of the practice run, a whole number, and its two ends, each a number with four decimals, which differ, as the caption says the resumed run ends at one where the other belongs",
  "a practice end of three decimals":
    "the practice line needs the seed of the practice run, a whole number, and its two ends, each a number with four decimals, which differ, as the caption says the resumed run ends at one where the other belongs",
  "a practice seed of true":
    "the practice line needs the seed of the practice run, a whole number, and its two ends, each a number with four decimals, which differ, as the caption says the resumed run ends at one where the other belongs",
  "practice ends as numbers":
    "the practice line needs the seed of the practice run, a whole number, and its two ends, each a number with four decimals, which differ, as the caption says the resumed run ends at one where the other belongs",
  "several limits at once":
    "a warmup of 1: the caption says the learning rate climbs for the steps of the warmup and then falls, so the warmup is a whole number from 2, as a warmup of one step would start at the peak, to 2 short of the run, as one step short would end on it",
  "a learning rate halfway between two printed numbers":
    "0.0625 lies exactly halfway between two printed numbers, where JavaScript takes the one above and Python the even one, here the one below: the figure would print it apart from the solution",
  "a weight halfway between two printed numbers":
    "0.03125 lies exactly halfway between two printed numbers, where JavaScript takes the one above and Python the even one, here the one below: the figure would print it apart from the solution",
  "a weight of what shipped halfway between two printed numbers":
    "1.40625 lies exactly halfway between two printed numbers, where JavaScript takes the one above and Python the even one, here the one below: the figure would print it apart from the solution",
  "a velocity halfway between two printed numbers":
    "-0.15625 lies exactly halfway between two printed numbers, where JavaScript takes the one above and Python the even one, here the one below: the figure would print it apart from the solution",
  "a distance halfway between two printed numbers":
    "0.28125 lies exactly halfway between two printed numbers, where JavaScript takes the one above and Python the even one, here the one below: the figure would print it apart from the solution",
  "a run that leaves the chart":
    "the weight reaches 5.4956, off the chart of the weight, which runs from 0 to 4.8",
  "a run that dips below the chart":
    "the weight reaches -0.0600, off the chart of the weight, which runs from 0 to 4.8",
  "rates that print the peak a step early":
    "the learning rates print the peak, 0.005, after 17 of the 18 steps of the warmup: the caption reads the warmup off the printed rates, and would say 17",
  "the short run with its last batch 4 higher":
    "the run ends at 1.4358, which does not read as its target, 1.5, at one decimal: the caption says it ends close to it",
  "a velocity of zero in the checkpoint":
    "the velocity in the checkpoint prints as zero, so the caption could not say the momentum was gone",
  "a velocity a hair below zero in the checkpoint":
    "the velocity in the checkpoint prints as zero, so the caption could not say the momentum was gone",
  "what shipped ends next to the run":
    "what shipped ends 0.0206 from the run never interrupted, less than 0.0615, which is 2 px on the chart of the weight, the width of the line: its end would sit on the end of the other",
  "what shipped ends within a line's width":
    "what shipped ends 0.0361 from the run never interrupted, less than 0.0615, which is 2 px on the chart of the weight, the width of the line: its end would sit on the end of the other",
  "practice ends of fifty-nine digits":
    "a caption would be read at 60.5 characters a second, more than the 60 the captions keep to",
};

test('the further inputs are drawn only within the limits: each run at an edge is drawn, or refused with its reason', () => {
  assert.deepEqual([LIMIT_CASES.length, new Set(LIMIT_CASES.map(([name]) => name)).size], [62, 62]);
  const refused = {};
  for (const [name, input] of LIMIT_CASES) {
    try {
      const built = buildTrace(input);
      assert.ok(buildTimeline(built).beats.every((beat) => beat.caption.length / beat.duration <= 60), `${name}: a drawn run keeps the pace`);
    } catch (error) {
      assert.ok(error.message.startsWith(PREFIX), `${name}: ${error.message}`);
      refused[name] = error.message.slice(PREFIX.length);
    }
  }
  assert.deepEqual(refused, REFUSALS);
  assert.equal(LIMIT_CASES.length - Object.keys(refused).length, 14, 'fourteen runs at an edge are drawn');
  // The refusals of the settings are read before the run is trained, so they hold for any batch noise.
  for (const [name, input] of LIMIT_CASES.filter(([, input]) => !Array.isArray(input) && 'batchNoise' in input)) {
    if (!REFUSALS[name]) continue;
    const message = REFUSALS[name];
    if (!/^(a run of|a warmup of|a peak of|a momentum of|a target of|a checkpoint after|the batch noise|the practice)/.test(message)) continue;
    const wild = Array.isArray(input.batchNoise) ? input.batchNoise.map((value) => (typeof value === 'number' ? 1e300 : value)) : input.batchNoise;
    assert.throws(() => buildTrace({ ...input, batchNoise: wild }),
      (error) => error.message === PREFIX + message, `${name}: the settings are refused before the run`);
  }
});

test('each further input, and any run, keeps the label of its checkpoint clear of the facts: every checkpoint of every run length, against the drawing', () => {
  const end = lessonReplay.scene(lessonReplay.timeline.duration);
  const base = { ...data, warmup: 2 };
  const drawnUpTo = [];
  for (let steps = 4; steps <= MAX_STEPS; steps += 4) {
    let last = 0;
    for (let at = 1; at < steps; at += 1) {
      let message = '';
      try { buildTrace({ ...base, steps, checkpointAt: at, batchNoise: Array(steps).fill(0) }); } catch (error) { message = error.message; }
      const refused = message.startsWith(`${PREFIX}a checkpoint after step`);
      const drawn = motionRecorder(W, H);
      drawScene(drawn.ctx, { ...end, steps, checkpointAt: at });
      const label = boxOf(drawn.texts.find((item) => item.text === CHECKPOINT_LABEL));
      const facts = Math.min(...drawn.texts.filter((item) => item.x >= FACTS_X).map((item) => boxOf(item).left));
      const clear = label.right + WIDE * 10.5 <= facts && 2 * at >= steps;
      assert.equal(refused, !clear, `a checkpoint after step ${at} of ${steps}`);
      assert.equal(clear, 5000 * at <= 2989 * steps && 2 * at >= steps, `${at} of ${steps}, in whole numbers`);
      if (!refused) last = at;
    }
    drawnUpTo.push(last);
  }
  // From half of each run to the last step whose label ends a character's width before the facts at 624 px.
  assert.deepEqual(drawnUpTo.slice(0, 8), [2, 4, 7, 9, 11, 14, 16, 19]);
  assert.equal(drawnUpTo.reduce((sum, last, index) => sum + last - 2 * (index + 1) + 1, 0), 794, 'checkpoints drawn, over every run length');
  assert.equal(drawnUpTo.at(-1), 148);
});

test('each further input states its measured results in its captions, at a reading pace', () => {
  for (const replay of [lessonReplay, ...further()]) {
    const { data: settings, trace: built } = replay;
    const [intro, whole, crash, shipped, resumed, practice] = captionsOf(replay);
    assert.ok(intro.includes(`A fine-tune of ${settings.steps} steps on one weight. The learning rate climbs for ${settings.warmup} steps to ${settings.peak.toFixed(3)}, and then falls`), `${replay.label}: the schedule`);
    assert.ok(whole.includes(`from 0 to ${built.end}, close to the ${settings.target.toFixed(1)} that fits the data`) && Math.abs(Number(built.end) - settings.target) < 0.05, `${replay.label}: close`);
    assert.ok(crash.includes(`after step ${settings.checkpointAt}: the weight is ${built.checkpoint.w}, the velocity ${built.checkpoint.velocity}, and the step is ${settings.checkpointAt}`));
    assert.ok(Number(built.checkpoint.velocity) !== 0, `${replay.label}: there was momentum to lose`);
    const left = settings.steps - settings.checkpointAt;
    assert.ok(shipped.includes(`the first ${left} batches were trained on twice. It ends at ${built.shipped.end}, ${built.shipped.away} away`) && left <= settings.checkpointAt, `${replay.label}: what shipped`);
    assert.ok(learningRate(settings, 1) > learningRate(settings, 0), `${replay.label}: the learning rate climbed a second time`);
    assert.ok(resumed.includes(`goes on at step ${settings.checkpointAt} with a learning rate of ${learningRate(settings, settings.checkpointAt).toFixed(3)}. It ends at ${built.end}: the same number`));
    assert.ok(practice.includes(`ends at ${settings.practice.restarted} where ${settings.practice.whole} belongs`));
    for (const beat of replay.timeline.beats) {
      assert.ok(beat.caption.length / beat.duration <= 60, `${replay.label}, ${beat.kind}: ${(beat.caption.length / beat.duration).toFixed(1)} characters a second`);
      assert.ok(!/[\u2014\u2013]/.test(beat.caption));
    }
  }
});

test('each further input keeps the published timeline and grows its curves in order', () => {
  const kindsOf = (replay) => replay.timeline.beats.map((beat) => [beat.kind, beat.start, beat.duration]);
  for (const replay of further()) {
    assert.deepEqual(kindsOf(replay), kindsOf(lessonReplay), `${replay.label}: the same six steps, as long as the lesson's`);
    const { steps, checkpointAt } = replay.data;
    const left = steps - checkpointAt;
    let before = null;
    for (let t = 0; t <= replay.timeline.duration + 1e-9; t += 0.05) {
      const at = replay.scene(t);
      const values = [at.ratesShown / steps, at.wholeShown / steps, at.crash, at.shipped.shown / left, at.shipped.alpha, at.resumed.shown / left, at.resumed.alpha, at.practice];
      for (const value of values) assert.ok(value >= 0 && value <= 1, `${replay.label} at ${t}`);
      if (before) values.forEach((value, index) => assert.ok(value >= before[index], `${replay.label}: nothing is taken back at ${t}`));
      if (at.wholeShown > 0) assert.equal(at.ratesShown, steps, `${replay.label}: the run follows its schedule at ${t}`);
      if (at.shipped.shown > 0) assert.equal(at.crash, 1, `${replay.label}: the resume follows the crash at ${t}`);
      if (at.resumed.shown > 0) assert.equal(at.shipped.alpha, 1, `${replay.label}: the repair waits for its own step at ${t}`);
      if (at.shipped.alpha > 0) assert.equal(at.shipped.shown, left, `${replay.label}: the end is stated when the line has reached it at ${t}`);
      if (at.resumed.alpha > 0) assert.equal(at.resumed.shown, left, `${replay.label}: at ${t}`);
      // Each part waits for its own step.
      for (const [kind, shown] of [['whole', at.wholeShown], ['crash', at.crash], ['shipped', at.shipped.shown], ['resumed', at.resumed.shown], ['practice', at.practice]]) {
        if (t < replay.timeline.beats.find((beat) => beat.kind === kind).start) assert.equal(shown, 0, `${replay.label}: ${kind} waits for its step at ${t}`);
      }
      before = values;
    }
    // The curves grow from left to right, a step at a time: the end of each line moves right while its step lasts.
    for (const [kind, color, chart] of [['intro', TINT, RATE], ['whole', TINT, WEIGHT], ['shipped', AMBER, WEIGHT], ['shipped', AMBER, RATE], ['resumed', GREEN, WEIGHT]]) {
      const beat = replay.timeline.beats.find((item) => item.kind === kind);
      const ends = [];
      for (let t = beat.start + 0.6; t < beat.start + 3.4; t += 0.2) {
        const lines = curvesOf(replay, t).filter((line) => line.color === color && line.points.every((point) => inChart(chart, point)));
        ends.push(Math.max(...lines.map((line) => Math.max(...line.points.map(([x]) => x)))));
      }
      for (let index = 1; index < ends.length; index += 1) assert.ok(ends[index] >= ends[index - 1] - 1e-9, `${replay.label}, ${kind}: the line grows to the right`);
      assert.ok(new Set(ends.map((x) => x.toFixed(1))).size >= 8, `${replay.label}, ${kind}: it moves through at least eight places`);
    }
  }
});

test('each further input draws its curves inside their charts and its texts apart on the canvas', () => {
  for (const replay of further()) {
    for (const t of [...Array(28).keys()].map((index) => index).concat([replay.timeline.duration])) {
      for (const line of curvesOf(replay, Math.min(t, replay.timeline.duration))) {
        const chart = line.points.every(([, y]) => y <= RATE.top + RATE.height + 1e-9) ? RATE : WEIGHT;
        for (const point of line.points) assert.ok(inChart(chart, point), `${replay.label} at ${t}: ${point} lies inside its chart`);
      }
      const boxes = drawnFor(replay, Math.min(t, replay.timeline.duration)).texts.filter((item) => item.alpha > 0).map(boxOf);
      for (const box of boxes) assert.ok(box.left >= 0 && box.right <= W && box.top >= 0 && box.bottom <= H, `${replay.label} at ${t}: ${box.text} on the canvas`);
      for (let one = 0; one < boxes.length; one += 1) {
        for (let other = one + 1; other < boxes.length; other += 1) {
          const [a, b] = [boxes[one], boxes[other]];
          const apart = a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top;
          assert.ok(apart, `${replay.label} at ${t}: "${a.text}" and "${b.text}" do not touch`);
        }
      }
    }
  }
});

test('each further input finishes on every curve, the three ends, and the practice line', () => {
  for (const replay of further()) {
    const { steps, checkpointAt } = replay.data;
    const left = steps - checkpointAt;
    const built = replay.trace;
    const end = replay.scene(replay.timeline.duration);
    assert.deepEqual([end.finished, end.ratesShown, end.wholeShown, end.crash, end.shipped.shown, end.resumed.shown, end.shipped.alpha, end.resumed.alpha, end.practice],
      [true, steps, steps, 1, left, left, 1, 1, 1], replay.label);
    const texts = drawnFor(replay, replay.timeline.duration).texts.map((item) => [item.text, item.color]);
    for (const expectedText of [['never interrupted', TINT], [`ends at ${built.end}`, '#e9edf6'], [`in the checkpoint: step ${checkpointAt},`, RED],
      [`weight ${built.checkpoint.w}, velocity ${built.checkpoint.velocity}`, RED], ['what shipped: the weight alone', AMBER], [`ends at ${built.shipped.end}`, AMBER],
      [`${built.shipped.away} away`, AMBER], ['a complete checkpoint', GREEN], [`ends at ${built.resumed.end}`, GREEN], ['the same number, to the last digit', GREEN],
      ['practice: save the state of the', AMBER], ['random generator as well', AMBER], [CHECKPOINT_LABEL, RED], [built.target.toFixed(1), '#9aa5bd']]) {
      assert.ok(texts.some(([text, color]) => text === expectedText[0] && color === expectedText[1]), `${replay.label}: ${expectedText[0]}`);
    }
    // The step labels of both charts mark the quarters of this run, after the tick 0 of each chart.
    const quarters = [0, steps / 4, steps / 2, 3 * steps / 4, steps].map(String);
    assert.deepEqual(texts.filter(([text, color]) => color === '#9aa5bd' && /^[0-9]+$/.test(text)).map(([text]) => text), ['0', ...quarters, '0', ...quarters], replay.label);
    // Every text stands where the lesson's own does, in its color and face, but the label of the checkpoint, 8 px after
    // the line of this run's checkpoint, and the label of the target, beside the dotted line of this run's target.
    const ownTexts = drawnFor(lessonReplay, lessonReplay.timeline.duration).texts;
    const theirs = drawnFor(replay, replay.timeline.duration).texts;
    assert.equal(theirs.length, ownTexts.length, `${replay.label}: as many texts as the lesson's`);
    const targetY = yOf(WEIGHT, built.target);
    theirs.forEach((item, index) => {
      const mine = ownTexts[index];
      const [x, y] = item.text === CHECKPOINT_LABEL ? [xOf(steps, checkpointAt) + 8, mine.y] : (item.text === built.target.toFixed(1) && item.align === 'right' ? [mine.x, targetY + 4] : [mine.x, mine.y]);
      assert.deepEqual([item.x, item.y, item.color, item.font, item.align], [x, y, mine.color, mine.font, mine.align], `${replay.label}: ${item.text} where ${mine.text} is`);
    });
    const dotted = linesOf(replay, replay.timeline.duration).filter((line) => line.color === '#9aa5bd' && line.dashed);
    assert.deepEqual(dotted.map((line) => line.points), [[[PLOT_X, targetY + 0.5], [PLOT_X + PLOT_W, targetY + 0.5]]], `${replay.label}: the dotted line of the target`);
    const crash = linesOf(replay, replay.timeline.duration).filter((line) => line.color === RED && line.dashed);
    assert.deepEqual(crash.map((line) => line.points), [[[xOf(steps, checkpointAt) + 0.5, RATE.top], [xOf(steps, checkpointAt) + 0.5, WEIGHT.top + WEIGHT.height]]], `${replay.label}: the line of the crash`);
    // Each curve ends where its run ends: the tint and the green on the end of the run never interrupted, the amber on what shipped.
    const curves = curvesOf(replay, replay.timeline.duration);
    const lastOf = (color, chart, dashed = false) => curves.filter((line) => line.color === color && line.dashed === dashed && line.points.every((point) => inChart(chart, point))).map((line) => line.points.at(-1));
    const near = (point, x, y) => Math.abs(point[0] - x) < 1e-6 && Math.abs(point[1] - y) < 1e-6;
    assert.ok(lastOf(TINT, WEIGHT).some((point) => near(point, xOf(steps, steps), yOf(WEIGHT, Number(built.whole.at(-1))))), `${replay.label}: the tint line ends on the run's end`);
    assert.ok(lastOf(GREEN, WEIGHT, true).some((point) => near(point, xOf(steps, steps), yOf(WEIGHT, Number(built.resumed.weights.at(-1))))), `${replay.label}: the green line ends there too`);
    assert.ok(lastOf(AMBER, WEIGHT).some((point) => near(point, xOf(steps, steps), yOf(WEIGHT, Number(built.shipped.weights.at(-1))))), `${replay.label}: the amber line ends on what shipped`);
  }
});

test('each further input restarts the amber schedule at the checkpoint and lays the green run on the uninterrupted one', () => {
  for (const replay of further()) {
    const { steps, checkpointAt } = replay.data;
    const left = steps - checkpointAt;
    const end = replay.scene(replay.timeline.duration);
    assert.deepEqual(end.shipped.rates, end.rates.slice(0, left), `${replay.label}: what shipped runs the first learning rates again`);
    assert.equal(end.shipped.weights[0], end.whole[checkpointAt], `${replay.label}: both resumed runs start from the weight in the checkpoint`);
    assert.deepEqual(end.resumed.weights, end.whole.slice(checkpointAt), `${replay.label}: the green line lies on the line of the uninterrupted run`);
    assert.notDeepEqual(end.shipped.weights.slice(1), end.whole.slice(checkpointAt + 1));
    // In the drawing: from the line of the crash, the amber rate starts again at the bottom of its climb, where the green
    // rate goes on from the rate that was due.
    const curves = curvesOf(replay, replay.timeline.duration);
    const firstOf = (color, dashed) => curves.filter((line) => line.color === color && line.dashed === dashed && line.points.every((point) => inChart(RATE, point))).map((line) => line.points[0]);
    const crashX = xOf(steps, checkpointAt);
    assert.ok(firstOf(AMBER, false).some(([x, y]) => Math.abs(x - crashX) < 1e-9 && Math.abs(y - yOf(RATE, end.rates[0])) < 1e-9), `${replay.label}: the amber rate restarts`);
    assert.ok(firstOf(GREEN, true).some(([x, y]) => Math.abs(x - crashX) < 1e-9 && Math.abs(y - yOf(RATE, end.rates[checkpointAt])) < 1e-9), `${replay.label}: the green rate goes on`);
    assert.ok(end.shipped.rates[1] > end.shipped.rates[0], `${replay.label}: after the restart the learning rate climbs a second time`);
    assert.notDeepEqual(end.shipped.rates, end.rates.slice(checkpointAt, checkpointAt + left), `${replay.label}: and is not the schedule that was due`);
  }
});

test('each further input ends what shipped visibly apart from the run, above it in input 2 and below it in input 3', () => {
  const [second, third] = further();
  for (const [replay, side] of [[second, 'above'], [third, 'below']]) {
    const built = replay.trace;
    const apart = (Number(built.shipped.end) - Number(built.end)) * WEIGHT.height / WEIGHT.max;
    assert.ok(Math.abs(apart) >= 2, `${replay.label}: the ends are at least the width of the line apart`);
    assert.equal(apart > 0 ? 'above' : 'below', side, `${replay.label}: what shipped ends ${side} the run`);
    // Higher on the chart is a smaller y.
    const shippedY = yOf(WEIGHT, Number(built.shipped.weights.at(-1)));
    const wholeY = yOf(WEIGHT, Number(built.whole.at(-1)));
    assert.equal(shippedY < wholeY ? 'above' : 'below', side);
  }
});
