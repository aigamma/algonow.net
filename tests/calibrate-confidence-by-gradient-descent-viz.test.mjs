// The lesson animation must replay the real training loop: its trace is
// compared with the fixture the Python suite derives from solution.py, its
// timeline must be a reading pace, and its scenes must stay consistent at
// every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, fit, lossAndGradients, sigmoid, SHOWN_EPOCHS, W, H } from '../scenarios/calibrate-confidence-by-gradient-descent/visuals/calibrationFitModel.js';
import { DROP, CLOSE_IN, COLOR, PX0, PX1, PY0, SX0, SY0, SY1, xOf, yOf, dotBox, readoutBox, pointBox, escalatedBox, sparkPointBox } from '../scenarios/calibrate-confidence-by-gradient-descent/visuals/calibrationFitModel.js';
import { near as within, frame } from './helpers/lesson-motion.mjs';

const read = (relative) => JSON.parse(fs.readFileSync(new URL(relative, import.meta.url), 'utf8'));
const data = read('../scenarios/calibrate-confidence-by-gradient-descent/python/fixtures/answers.json');
const expected = read('../scenarios/calibrate-confidence-by-gradient-descent/python/fixtures/expected-trace.json');
// The page bundles only the further inputs; their traces, derived by the Python suite, are for the tests.
const alternates = read('../scenarios/calibrate-confidence-by-gradient-descent/python/fixtures/alternate-inputs.json')
  .map((input, index) => ({ input, trace: read('../scenarios/calibrate-confidence-by-gradient-descent/python/fixtures/alternate-traces.json')[index] }));
const trace = buildTrace(data);
const timeline = buildTimeline(trace, data);
const kinds = timeline.beats.map((beat) => beat.kind);

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.equal(sigmoid(0), 0.5);
  assert.throws(() => lossAndGradients([0.5], [2], 1, 0), /not 0 or 1/);
  assert.throws(() => lossAndGradients([0.5, 0.6], [1], 1, 0), /shorter/);
  const zero = fit(data.scores, data.labels, data.start, 0, 3);
  assert.deepEqual([zero.a, zero.b], [data.start.a, data.start.b], 'a zero learning rate moves nothing');
});

test('the timeline is a reading pace and complete: no beat under a second, under half a minute in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 1, `${beat.kind} lasts ${beat.duration} seconds`);
  for (const beat of timeline.beats.filter((b) => b.kind === 'epoch')) assert.ok(beat.duration >= 2 && beat.duration <= 3, 'about two and a half seconds per shown epoch');
  assert.deepEqual(timeline.beats.filter((b) => b.kind === 'epoch').map((b) => b.epoch), SHOWN_EPOCHS);
  assert.deepEqual(kinds.filter((kind) => kind !== 'epoch'), ['intro', 'outro', 'practice-intro', 'practice']);
});

test('captions state the measured numbers and the final scene holds the fitted and early-stopped curves', () => {
  const captions = timeline.beats.map((beat) => `${beat.caption} ${beat.captionLate || ''}`).join(' ');
  for (const phrase of ['2 were right: 67 percent', 'loss 0.6941', 'moves a to 0.9694 and b to -0.0818', 'Epoch 50: a = 1.5246, b = -0.9634, loss 0.6129',
    'after its update a = 3.2320, b = -2.1830, loss 0.5533', '0.9 reads 0.674', '0.7 reads 0.520', '0.5 reads 0.362', '5 of the 8 answers now escalate instead of 2',
    'Early stop at epoch 87', 'improved by 0.000497', 'a = 2.0350, b = -1.3266']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  const end = sceneAt(timeline, trace, data, timeline.duration);
  assert.ok(Math.abs(end.curve.a - expected.fitted.a) < 1e-9 && Math.abs(end.curve.b - expected.fitted.b) < 1e-9, 'the curve ends at the fitted parameters');
  assert.equal(end.readout.fitted, true);
  assert.deepEqual([end.practiceCurve.a, end.practiceCurve.b], [expected.early_stop.a, expected.early_stop.b]);
  assert.equal(end.spark.upTo, data.epochs);
  assert.equal(end.ticks.filter((tick) => tick.escalates).length, expected.escalation.calibrated);
  assert.equal(end.finished, true);
});

test('the curve walks the real trace: at each shown epoch the parameters equal that epoch record', () => {
  for (const beat of timeline.beats.filter((b) => b.kind === 'epoch')) {
    const scene = sceneAt(timeline, trace, data, beat.start + beat.duration - 0.01);
    const target = beat.to > data.epochs ? expected.fitted : expected.records[beat.to - 1];
    assert.ok(Math.abs(scene.curve.a - target.a) < 1e-9 && Math.abs(scene.curve.b - target.b) < 1e-9, `epoch ${beat.epoch}`);
    assert.ok(Math.abs(scene.readout.loss - target.loss) < 1e-9, `loss at epoch ${beat.epoch}`);
  }
});

test('every sampled moment is consistent: parameters stay within the run, the sparkline only grows, captions present', () => {
  const aValues = expected.records.map((r) => r.a).concat(expected.fitted.a);
  const bValues = expected.records.map((r) => r.b).concat(expected.fitted.b);
  let lastUpTo = 0;
  for (let t = 0; t <= timeline.duration; t += 0.25) {
    const scene = sceneAt(timeline, trace, data, t);
    assert.ok(scene.caption.length > 20, `caption at ${t}`);
    if (scene.curve) {
      assert.ok(scene.curve.a >= Math.min(...aValues) - 1e-9 && scene.curve.a <= Math.max(...aValues) + 1e-9, `a at ${t}`);
      assert.ok(scene.curve.b >= Math.min(...bValues) - 1e-9 && scene.curve.b <= Math.max(...bValues) + 1e-9, `b at ${t}`);
    }
    assert.ok(scene.spark.upTo >= lastUpTo, `sparkline shrank at ${t}`);
    lastUpTo = scene.spark.upTo;
    assert.equal(scene.dots.length, data.scores.length);
  }
});

test('drawScene runs against a bare 2D context at sampled moments', () => {
  const calls = new Set();
  const ctx = new Proxy({}, {
    get: (target, key) => (key === 'canvas' ? { width: W, height: H } : (...args) => { calls.add(String(key)); return undefined; }),
    set: () => true,
  });
  for (const t of [0, 1, 2, 3, 3.5, 5, 8.2, 12, 16, 20, 21.2, 22, 24.5, 25.5, 27, timeline.duration]) {
    drawScene(ctx, sceneAt(timeline, trace, data, t));
  }
  for (const needed of ['fillRect', 'fillText', 'stroke', 'fill', 'beginPath', 'arc']) assert.ok(calls.has(needed), needed);
});

// ---------------------------------------------------------------- motion

const drawnAt = (seconds) => frame(W, H, (moment) => sceneAt(timeline, trace, data, moment), drawScene, seconds);
const stepsOf = (kind) => timeline.beats.filter((beat) => beat.kind === kind);
// Every 0.02 s of a step, and its very last moment.
const framesOf = (beat) => {
  const out = [];
  for (let t = beat.start; t < beat.start + beat.duration - 1e-6; t += 0.02) out.push([t, drawnAt(t)]);
  out.push([beat.start + beat.duration - 1e-6, drawnAt(beat.start + beat.duration - 1e-6)]);
  return out;
};
const endOf = (beat) => sceneAt(timeline, trace, data, beat.start + beat.duration - 1e-6);
const oneWay = (values, what) => values.forEach((value, step) => step === 0 || assert.ok(value >= values[step - 1] - 1e-9, `${what} only goes one way`));
const howMany = (values) => new Set(values.map((value) => value.toFixed(2))).size;
// A text that drops (or, with `below`, rises) DROP px into its place and settles there; gives when it was first drawn.
const settles = (frames, find, rest, what, below = false) => {
  const items = frames.map(([t, drawn]) => [t, drawn.texts.find((item) => item.alpha > 0 && find(item))]).filter(([, item]) => item);
  const values = items.map(([, item]) => item.y);
  assert.ok(values.length > 0, `${what} is drawn`);
  oneWay(below ? values.map((y) => -y) : values, what);
  assert.ok(howMany(values) >= 5 && within(values[0], rest + (below ? DROP : -DROP), 1) && within(values.at(-1), rest), `${what} comes ${DROP} px into place`);
  return items[0][0];
};
// A ring that closes in on its box from CLOSE_IN px out, in its colour; gives when it was first drawn.
const closesOn = (frames, color, box, what) => {
  const own = (drawn) => drawn.paths.find((item) => item.kind === 'stroke' && item.color === color && item.alpha > 0 && item.box[2] - item.box[0] > 8 && item.box[3] - item.box[1] > 8
    && within((item.box[0] + item.box[2]) / 2, box[0] + box[2] / 2, 1e-6) && within((item.box[1] + item.box[3]) / 2, box[1] + box[3] / 2, 1e-6)
    && within(item.box[3] - item.box[1] - (item.box[2] - item.box[0]), box[3] - box[2], 1e-6));
  const widths = frames.map(([, drawn]) => own(drawn)).filter(Boolean).map((item) => item.box[2] - item.box[0]);
  assert.ok(widths.length > 0, `${what} is ringed`);
  oneWay(widths.map((w) => -w), `the ring on ${what}`);
  assert.ok(howMany(widths) >= 5 && within(widths[0], box[2] + 2 * CLOSE_IN, 0.6) && within(widths.at(-1), box[2]), `the ring on ${what} is seen closing in`);
  return frames.find(([, drawn]) => own(drawn))[0];
};
// A line or a curve drawn out from its start: the end of the stroke `find` picks (read by `end` from its box) moves
// one way through at least five places, from `from` to `to`. Gives when it was first whole.
const drawnOut = (frames, find, end, from, to, what) => {
  const items = frames.map(([t, drawn]) => [t, drawn.paths.find((item) => item.kind === 'stroke' && item.alpha > 0 && find(item))]).filter(([, item]) => item);
  const values = items.map(([, item]) => end(item.box));
  assert.ok(values.length > 0, `${what} is drawn`);
  oneWay(to > from ? values : values.map((value) => -value), what);
  assert.ok(howMany(values) >= 5 && within(values[0], from, 12) && within(values.at(-1), to, 1e-6), `${what} is drawn out from ${from} to ${to}`);
  return items.find(([, item]) => within(end(item.box), to, 1e-6))[0];
};
// Whether a text (six pixels a character, as the QA recorder measures) sits inside a box.
const inside = (item, box) => item.x >= box[0] && item.x + item.text.length * 6 <= box[0] + box[2] && item.y - 8 >= box[1] && item.y <= box[1] + box[3];

test('the answers drop in one after another, the line that shipped is drawn corner to corner as its label drops in, and once the caption names what it hid, rings close on the three answers scored 0.85 or higher', () => {
  const [intro] = stepsOf('intro');
  const frames = framesOf(intro);
  const dropped = data.scores.map((score, index) => {
    const color = data.labels[index] === 1 ? COLOR.green : COLOR.red;
    const items = frames.map(([t, drawn]) => [t, drawn.paths.find((item) => item.kind === 'fill' && item.color === color && item.alpha > 0 && within(item.box[2] - item.box[0], 12) && within((item.box[0] + item.box[2]) / 2, xOf(score)))]).filter(([, item]) => item);
    const ys = items.map(([, item]) => (item.box[1] + item.box[3]) / 2);
    oneWay(ys, `answer ${score}`);
    assert.ok(howMany(ys) >= 5 && within(ys[0], yOf(data.labels[index]) - DROP, 1) && within(ys.at(-1), yOf(data.labels[index])), `answer ${score} drops ${DROP} px into place`);
    return items[0][0];
  });
  oneWay(dropped, 'the answers, one after another');
  assert.equal(howMany(dropped), data.scores.length);
  drawnOut(frames, (item) => item.color === COLOR.amber && within(item.box[0], xOf(0)) && within(item.box[3], yOf(0)), (box) => box[2], xOf(0), xOf(1), 'the line that shipped');
  settles(frames, (item) => item.text === 'what shipped: p = score', yOf(0.6) - 10, 'its label');
  const high = data.scores.map((score, index) => ({ score, label: data.labels[index] })).filter((dot) => dot.score >= 0.85);
  assert.deepEqual(high.map((dot) => dot.label), [1, 1, 0], 'two right and one wrong, as the caption says');
  const ringed = high.map((dot) => closesOn(frames, COLOR.ink, dotBox(dot.score, dot.label), `answer ${dot.score}`));
  oneWay(ringed, 'the rings, one after another');
  assert.equal(howMany(ringed), 3);
  const centers = new Set(frames.flatMap(([, drawn]) => drawn.paths.filter((item) => item.kind === 'stroke' && item.color === COLOR.ink)
    .map((item) => `${((item.box[0] + item.box[2]) / 2).toFixed(1)} ${((item.box[1] + item.box[3]) / 2).toFixed(1)}`)));
  assert.equal(centers.size, 3, 'those three rings and no other');
  assert.equal(sceneAt(timeline, trace, data, ringed[0]).caption, intro.captionLate, 'once the caption names what shipped and what it hid');
});

test('epoch 1: the blue curve is drawn from left to right while the readout lines drop in, and once it is whole a ring closes on a = 1 and b = 0, the plain sigmoid', () => {
  const beat = stepsOf('epoch').find((item) => item.epoch === 1);
  const frames = framesOf(beat);
  const whole = drawnOut(frames, (item) => item.color === COLOR.blue && within(item.box[0], PX0), (box) => box[2], PX0, PX1, 'the curve at epoch 1');
  const record = expected.records[0];
  const lines = [`epoch 1 of ${data.epochs}`, `a = ${record.a.toFixed(4)}`, `b = ${record.b.toFixed(4)}`, `mean loss ${record.loss.toFixed(4)}`];
  const arrived = lines.map((line, index) => settles(frames, (item) => item.text === line && item.color === COLOR.ink, PY0 + 48 + index * 24, `"${line}"`));
  oneWay(arrived, 'the readout lines, top to bottom');
  assert.equal(howMany(arrived), 4);
  assert.deepEqual([record.a, record.b], [1, 0], 'a = 1 and b = 0: the curve is the plain sigmoid of the score');
  const ringed = closesOn(frames, COLOR.ink, readoutBox(lines, 1, 2), 'a and b');
  assert.ok(ringed > whole, 'once the curve is whole');
  const rest = frames.at(-1)[1].texts;
  lines.slice(1, 3).forEach((line) => assert.ok(inside(rest.find((item) => item.text === line), readoutBox(lines, 1, 2)), `"${line}" inside its ring`));
});

test('each later epoch: once the curve has settled on that epoch, a ring closes on the point where a raw 0.9 sits, at the value its caption gives', () => {
  for (const beat of stepsOf('epoch').filter((item) => item.epoch > 1)) {
    const frames = framesOf(beat);
    const target = beat.to > data.epochs ? expected.fitted : expected.records[beat.to - 1];
    const p = sigmoid(target.a * 0.9 + target.b);
    assert.ok(new RegExp(`A raw 0\\.9 (now )?reads ${p.toFixed(3)}`).test(beat.caption), `the caption of epoch ${beat.epoch} gives ${p.toFixed(3)}`);
    const ringed = closesOn(frames, COLOR.ink, pointBox(0.9, p), `the curve at 0.9 in epoch ${beat.epoch}`);
    const curve = sceneAt(timeline, trace, data, ringed).curve;
    assert.ok(within(curve.a, target.a) && within(curve.b, target.b), `the curve has settled on epoch ${beat.epoch} before the ring closes`);
  }
});

test('the outro: the threshold is drawn across, each answer\'s mark slides from its raw score on the line that shipped down to its calibrated probability, amber once below 0.6, and an amber ring closes on the three that now escalate though their raw score did not', () => {
  const [outro] = stepsOf('outro');
  const frames = framesOf(outro);
  const threshold = trace.escalation.threshold;
  drawnOut(frames, (item) => item.color === COLOR.amber && within(item.box[1], yOf(threshold)) && within(item.box[3], yOf(threshold)), (box) => box[2], PX0, PX1, 'the threshold');
  settles(frames, (item) => item.text === `escalate below ${threshold}`, yOf(threshold) + 14, 'its label');
  const markOf = (drawn, score) => drawn.paths.find((item) => item.kind === 'fill' && item.alpha > 0 && within(item.box[2] - item.box[0], 8) && within((item.box[0] + item.box[2]) / 2, xOf(score)));
  const started = data.scores.map((score, index) => {
    const probability = trace.escalation.probabilities[index];
    const marks = frames.map(([t, drawn]) => [t, markOf(drawn, score)]).filter(([, item]) => item);
    const ys = marks.map(([, item]) => (item.box[1] + item.box[3]) / 2);
    oneWay(ys, `the mark of ${score}`);   // every calibrated probability is below its raw score, so every mark slides down
    assert.ok(howMany(ys) >= 5 && within(ys[0], yOf(score)) && within(ys.at(-1), yOf(probability)), `the mark of ${score} slides from ${score} to ${probability}`);
    marks.forEach(([t, item]) => {
      const y = (item.box[1] + item.box[3]) / 2;
      if (Math.abs(y - yOf(threshold)) > 1e-6) assert.equal(item.color, y > yOf(threshold) ? COLOR.amber : COLOR.blue, `the mark of ${score} at ${t.toFixed(2)} s is amber only below the threshold`);
    });
    return marks.find(([, item]) => (item.box[1] + item.box[3]) / 2 > yOf(score) + 1e-9)[0];
  });
  oneWay(started, 'the marks, one after another');
  assert.equal(howMany(started), data.scores.length);
  const end = endOf(outro);
  assert.equal(end.ticks.filter((tick) => tick.below).length, trace.escalation.calibrated, '5 of the 8 escalate');
  const box = escalatedBox(end.ticks, threshold);
  const ringed = closesOn(frames, COLOR.amber, box, 'the answers that now escalate');
  assert.ok(sceneAt(timeline, trace, data, ringed).ticks.every((tick) => tick.shown === tick.probability), 'once every mark has arrived');
  const turned = end.ticks.filter((tick) => tick.score >= threshold && tick.probability < threshold).map((tick) => tick.score);
  assert.deepEqual(turned, [0.8, 0.7, 0.6]);
  for (const tick of end.ticks) {
    const [x, y] = [xOf(tick.score), yOf(tick.probability)];
    assert.equal(x > box[0] && x < box[0] + box[2] && y > box[1] && y < box[1] + box[3], turned.includes(tick.score), `the ring holds the mark of ${tick.score} only if it turned`);
  }
});

test('the practice: the early-stopped curve is drawn from left to right in dashed green, the stop line is drawn down the sparkline as its label rises in, and a green ring closes on the loss at epoch 87', () => {
  const [practice] = stepsOf('practice');
  const frames = framesOf(practice);
  const curve = drawnOut(frames, (item) => item.color === COLOR.green && within(item.box[0], PX0), (box) => box[2], PX0, PX1, 'the early-stopped curve');
  const end = endOf(practice);
  const stop = trace.early_stop.stopped_at;
  const point = sparkPointBox(end.spark, stop);
  const x = point[0] + point[2] / 2;
  const line = drawnOut(frames, (item) => item.color === COLOR.green && within(item.box[0], x) && within(item.box[2], x), (box) => box[3], SY0 + 26, SY1 - 10, 'the stop line');
  settles(frames, (item) => item.text === `stop: epoch ${stop}`, SY0 + 36, 'its label', true);
  const ringed = closesOn(frames, COLOR.green, point, 'the loss at the stop');
  assert.ok(ringed > Math.max(curve, line), 'once the curve and the line are whole');
  assert.equal(end.spark.losses[stop - 1], expected.records[stop - 1].loss, 'the ringed point is the loss of epoch 87');
});

test('every ring has faded and every motion is over before its step ends, so each step ends on the picture the narration describes', () => {
  for (const beat of timeline.beats) {
    const end = endOf(beat);
    const what = `${beat.kind}${beat.epoch ? ` ${beat.epoch}` : ''}`;
    assert.deepEqual(end.rings, [], `no ring at the end of ${what}`);
    for (const reach of [end.identityReach, end.thresholdReach, end.spark.stopReach, end.curve ? end.curve.reach : 1, end.practiceCurve ? end.practiceCurve.reach : 1]) assert.ok(reach === 0 || reach === 1, `${what}: a line is still being drawn`);
    if (end.readout) assert.ok(end.readout.lineIn.every((value) => value === 1), `${what}: a readout line is still dropping`);
    assert.ok(end.dots.every((dot) => dot.alpha === 1), `${what}: an answer is still dropping`);
    assert.ok(end.ticks.every((tick) => tick.shown === tick.probability || tick.shown === tick.score), `${what}: a mark is still sliding`);
  }
});

// After each rest the figure plays another eight answers with their own
// learning rate, tolerance and threshold. Each must replay what the Python
// functions do, state its own numbers, and keep every step's ending still.
const FURTHER = [
  { phrases: ['Of the 3 answers scored 0.85 or higher, 2 were right: 67 percent.',
    'Epoch 1: a = 1.0000, b = 0.0000, loss 0.7842. Mean gradients 0.1500 and 0.2843: the update moves a to 0.8800 and b to -0.2275.',
    'Epoch 100: a = 2.2827, b = -2.0344, loss 0.5733. A raw 0.9 now reads 0.505.',
    'after its update a = 3.2326, b = -2.7396, loss 0.5555. A raw 0.9 reads 0.542.',
    'Calibrated: 0.9 reads 0.542, 0.75 reads 0.422, 0.5 reads 0.245. Below the 0.5 threshold, 5 of the 8 answers now escalate instead of 2.',
    'Early stop at epoch 63: the loss improved by 0.000498, under the tolerance. a = 1.7557, b = -1.6497, loss 0.5877'],
    title: 'learning rate 0.8, 200 epochs', turned: [0.76, 0.65, 0.55] },
  { phrases: ['Of the 2 answers scored 0.85 or higher, 1 was right: 50 percent.',
    'Epoch 1: a = 1.0000, b = 0.0000, loss 0.7848. Mean gradients 0.1460 and 0.2788: the update moves a to 0.8540 and b to -0.2788.',
    'after its update a = 3.2292, b = -2.6498, loss 0.5757. A raw 0.9 reads 0.564.',
    'Calibrated: 0.9 reads 0.564, 0.8 reads 0.483, 0.6 reads 0.329. Below the 0.6 threshold, 7 of the 8 answers now escalate instead of 3.',
    'Early stop at epoch 48: the loss improved by 0.000499, under the tolerance. a = 1.5588, b = -1.4775, loss 0.6055'],
    title: 'learning rate 1, 200 epochs', turned: [0.88, 0.8, 0.75, 0.62] },
];

test('the further inputs replay what the Python functions do, and their captions and title state their own numbers', () => {
  assert.equal(alternates.length, FURTHER.length);
  alternates.forEach(({ input, trace: stored }, index) => {
    const own = buildTrace(input);
    assert.deepEqual(own, stored);
    const line = buildTimeline(own, input);
    const captions = line.beats.map((beat) => `${beat.caption} ${beat.captionLate || ''}`).join(' ');
    for (const phrase of FURTHER[index].phrases) assert.ok(captions.includes(phrase), `input ${index + 2}: ${phrase}`);
    const end = frame(W, H, (moment) => sceneAt(line, own, input, moment), drawScene, line.duration);
    assert.ok(end.texts.some((item) => item.text.includes(FURTHER[index].title)), `input ${index + 2}: the title`);
    const stop = end.texts.find((item) => item.text === `stop: epoch ${own.early_stop.stopped_at}`);
    assert.ok(stop && stop.x + stop.text.length * 6.6 <= SX0 + 236, `input ${index + 2}: the stop label stays inside the sparkline panel`);
  });
});

test('every further input: each mark slides one way to its calibrated probability, amber only below its threshold, and the ring holds exactly the answers that turned', () => {
  alternates.forEach(({ input, trace: stored }, index) => {
    const line = buildTimeline(stored, input);
    const outro = line.beats.find((beat) => beat.kind === 'outro');
    const threshold = stored.escalation.threshold;
    const shown = input.scores.map(() => []);
    for (let t = outro.start; t < outro.start + outro.duration; t += 0.02) {
      sceneAt(line, stored, input, t).ticks.forEach((tick, k) => {
        shown[k].push(tick.shown);
        assert.equal(tick.below, tick.shown < threshold);
      });
    }
    shown.forEach((values, k) => {
      const down = values.at(-1) <= values[0];
      values.forEach((value, step) => step === 0 || assert.ok(down ? value <= values[step - 1] + 1e-9 : value >= values[step - 1] - 1e-9, `input ${index + 2}: the mark of ${input.scores[k]} goes one way`));
      assert.ok(within(values[0], input.scores[k]) && within(values.at(-1), stored.escalation.probabilities[k]));
    });
    const end = sceneAt(line, stored, input, outro.start + outro.duration - 1e-6);
    const turned = end.ticks.filter((tick) => tick.score >= threshold && tick.probability < threshold);
    assert.deepEqual(turned.map((tick) => tick.score), FURTHER[index].turned);
    const box = escalatedBox(end.ticks, threshold);
    for (const tick of end.ticks) {
      const [x, y] = [xOf(tick.score), yOf(tick.probability)];
      assert.equal(x > box[0] && x < box[0] + box[2] && y > box[1] && y < box[1] + box[3], turned.includes(tick), `input ${index + 2}: the ring holds ${tick.score} only if it turned`);
    }
  });
});

test('every further input ends each step on a still picture: no ring left, no line half drawn, no answer or mark in motion', () => {
  for (const { input, trace: stored } of alternates) {
    const line = buildTimeline(stored, input);
    for (const beat of line.beats) {
      const end = sceneAt(line, stored, input, beat.start + beat.duration - 1e-6);
      assert.deepEqual(end.rings, [], `no ring at the end of ${beat.kind}`);
      for (const reach of [end.identityReach, end.thresholdReach, end.spark.stopReach, end.curve ? end.curve.reach : 1, end.practiceCurve ? end.practiceCurve.reach : 1]) assert.ok(reach === 0 || reach === 1);
      if (end.readout) assert.ok(end.readout.lineIn.every((value) => value === 1));
      assert.ok(end.dots.every((dot) => dot.alpha === 1) && end.ticks.every((tick) => tick.shown === tick.probability || tick.shown === tick.score));
    }
  }
});
