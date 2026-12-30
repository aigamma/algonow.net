// The lesson animation must replay the real arithmetic: its trace is compared
// with the fixture the Python suite derives from solution.py, its timeline must
// be a reading pace, and its scenes must stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, softmax, W, H } from '../scenarios/distill-soft-targets/visuals/distillationModel.js';
import { DROP, CLOSE_IN, COLOR, PX, PY, PW, PH, BAR_X, BAR_W, ROW_H, ROWS_Y, TEACHER_H, RX, panelRect, ringBox, temperatureText } from '../scenarios/distill-soft-targets/visuals/distillationModel.js';
import { near, motionRecorder } from './helpers/lesson-motion.mjs';

const read = (relative) => JSON.parse(fs.readFileSync(new URL(relative, import.meta.url), 'utf8'));
const data = read('../scenarios/distill-soft-targets/python/fixtures/logits.json');
const expected = read('../scenarios/distill-soft-targets/python/fixtures/expected-trace.json');
const trace = buildTrace(data);
const timeline = buildTimeline(trace, data);
const sum = (values) => values.reduce((a, b) => a + b, 0);

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.throws(() => softmax([1, 2, 3, 4], 0), /temperature must be positive/);
  const huge = softmax([1000, 999, 998, 997], 1);
  assert.ok(Math.abs(sum(huge) - 1) < 1e-12 && huge.every(Number.isFinite), 'the max trick survives large logits in the browser too');
});

test('the timeline is a reading pace and complete: no beat under a second, under a minute in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 1, `${beat.kind} lasts ${beat.duration} seconds`);
  const sharpen = timeline.beats.filter((beat) => beat.kind === 'sharpen');
  assert.equal(sharpen.length, 3);
  for (const beat of sharpen) assert.ok(beat.duration >= 2 && beat.duration <= 3.5, 'two to three and a half seconds per example');
  for (const kind of ['intro', 'soften', 'student', 'outro', 'practice-intro', 'practice', 'final']) {
    assert.equal(timeline.beats.filter((beat) => beat.kind === kind).length, 1, kind);
  }
});

test('captions carry the measured numbers and the final scene shows every distribution and loss', () => {
  const captions = timeline.beats.map((beat) => `${beat.caption} ${beat.captionLate || ''}`).join(' ');
  for (const phrase of ['0.174, 0.039, 0.779, 0.009', 'outage 0.329 next to access 0.422', '0.389, 0.494, 0.125', '0.627, 0.427, 0.952',
    'Mean soft loss 0.336, mean hard loss 0.669', '0.460, 0.474, 0.373', 'mean 0.436', 'subtract the largest (3.5)']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  const end = sceneAt(timeline, trace, data, timeline.duration);
  assert.equal(end.finished, true);
  assert.equal(end.temperature, 2);
  assert.equal(end.alphaLabel, 'alpha = 0.7');
  assert.equal(end.panels.length, 3);
  end.panels.forEach((panel, index) => {
    assert.deepEqual(panel.teacher, trace.examples[index].teacher_t2);
    assert.deepEqual(panel.student, trace.examples[index].student_t2);
    assert.equal(panel.losses.lossAlpha, 1);
    assert.equal(panel.losses.blendAlpha, 1);
    assert.equal(panel.losses.blended, trace.blend.per_example[index]);
  });
});

test('every sampled moment is consistent: bars stay probabilities, the top class never changes, T only rises', () => {
  let previousT = 0;
  let sawSpotlight = false;
  for (let t = 0; t <= timeline.duration; t += 0.25) {
    const scene = sceneAt(timeline, trace, data, t);
    assert.ok(scene.caption.length > 20, `caption at ${t}`);
    assert.ok(scene.temperature >= previousT - 1e-9, `temperature falls at ${t}`);
    previousT = scene.temperature;
    assert.equal(scene.panels.length, 3);
    for (const panel of scene.panels) {
      assert.equal(panel.teacher.length, 4);
      for (const value of panel.teacher) assert.ok(value >= 0 && value <= 1 + 1e-9, `teacher bar ${value} at ${t}`);
      assert.ok(Math.abs(sum(panel.teacher) - 1) < 1e-6, `teacher bars sum ${sum(panel.teacher)} at ${t}`);
      const top = panel.teacher.indexOf(Math.max(...panel.teacher));
      assert.equal(top, panel.goldIndex, `the top class moved off the gold class at ${t}`);
      if (panel.student) for (const value of panel.student) assert.ok(value >= 0 && value <= 1 + 1e-9, `student bar ${value} at ${t}`);
      if (panel.spotlight) sawSpotlight = true;
    }
  }
  assert.ok(sawSpotlight, 'example 3 must be spotlighted during the outro');
});

test('drawScene runs against a bare 2D context at sampled moments', () => {
  const calls = new Set();
  const ctx = new Proxy({}, {
    get: (target, key) => (key === 'canvas' ? { width: W, height: H } : (...args) => { calls.add(String(key)); return undefined; }),
    set: () => true,
  });
  for (const t of [0, 1, 2.9, 3.5, 5, 7, 9.5, 12, 13.5, 15.5, 18, 20, 22, 24, 25.5, timeline.duration]) {
    drawScene(ctx, sceneAt(timeline, trace, data, t));
  }
  for (const needed of ['fillRect', 'fillText', 'stroke', 'fill', 'beginPath']) assert.ok(calls.has(needed), needed);
});

// ---------------------------------------------------------------- motion

// The recorder, with rounded rectangles recorded as rectangles.
const drawnAt = (seconds) => {
  const out = motionRecorder(W, H);
  const ctx = new Proxy(out.ctx, {
    get: (target, key) => (key === 'roundRect' ? (x, y, w, h) => target.rect(x, y, w, h) : target[key]),
    set: (target, key, value) => { target[key] = value; return true; },
  });
  const scene = sceneAt(timeline, trace, data, seconds);
  drawScene(ctx, scene);
  return { ...out, scene };
};
const rising = (values, what) => values.forEach((value, step) => step === 0 || assert.ok(value >= values[step - 1] - 1e-9, `${what} only goes one way`));
const distinct = (values) => new Set(values.map((value) => value.toFixed(2))).size;
const momentsIn = (beat) => { const out = []; for (let t = beat.start; t < beat.start + beat.duration - 1e-6; t += 0.02) out.push(t); return out; };
const framesIn = (beat) => momentsIn(beat).map((t) => [t, drawnAt(t)]);
const beatsOf = (kind) => timeline.beats.filter((beat) => beat.kind === kind);
const endOf = (beat) => drawnAt(beat.start + beat.duration - 1e-6);
const centred = (item, box) => near((item.box[0] + item.box[2]) / 2, box[0] + box[2] / 2, 1e-6) && near((item.box[1] + item.box[3]) / 2, box[1] + box[3] / 2, 1e-6);
const isPanelBorder = (item) => near(item.box[0], PX) && near(item.box[2], PX + PW) && near(item.box[3] - item.box[1], PH);
const isRing = (item) => item.kind === 'stroke' && [COLOR.red, COLOR.green, COLOR.amber].includes(item.color) && item.alpha > 0 && item.box[2] - item.box[0] > 0 && item.box[3] - item.box[1] > 0 && !isPanelBorder(item);
const ys = (frames, find) => frames.map(([, drawn]) => drawn.texts.find((item) => item.alpha > 0 && find(item))).filter(Boolean).map((item) => item.y);
const valueY = (panel, row) => panelRect(panel).y + ROWS_Y + row * ROW_H + 9;
// A text that drops DROP px into its place and settles there.
const comesIn = (values, rest, what) => {
  rising(values, what);
  assert.ok(distinct(values) >= 5 && near(values[0], rest - DROP, 1) && near(values[values.length - 1], rest, 1e-9), `${what} drops ${DROP} px into place`);
};
// A ring seen closing in on its box from CLOSE_IN px out, in its colour; gives the moment it was first seen.
const closing = (frames, ring, color, what) => {
  const box = ringBox({}, ring);
  const own = (drawn) => drawn.paths.find((item) => isRing(item) && item.color === color && centred(item, box));
  const widths = frames.map(([, drawn]) => own(drawn)).filter(Boolean).map((item) => item.box[2] - item.box[0]);
  assert.ok(widths.length > 0, `${what} is ringed`);
  rising(widths.map((w) => -w), `the ring on ${what}`);
  assert.ok(distinct(widths) >= 5 && near(widths[0], box[2] + 2 * CLOSE_IN, 0.6) && near(widths[widths.length - 1], box[2], 1e-9), `the ring on ${what} is seen closing in`);
  return frames.find(([, drawn]) => own(drawn))[0];
};

test('the panels drop into place one after another, and each hard label grows across its track once its panel has landed', () => {
  const frames = framesIn(beatsOf('intro')[0]);
  const firsts = trace.examples.map((example, index) => {
    const rest = panelRect(index).y;
    const header = (drawn) => drawn.texts.find((item) => item.text === `example ${index + 1}` && near(item.x, PX + 12) && item.alpha > 0);
    const seen = frames.map(([t, drawn]) => [t, header(drawn)]).filter(([, item]) => item);
    comesIn(seen.map(([, item]) => item.y), rest + 17, `panel ${index + 1}`);
    const goldBar = (drawn) => drawn.paths.find((item) => item.kind === 'fill' && item.color === COLOR.green && item.alpha > 0 && near(item.box[0], PX + BAR_X)
      && near(item.box[3] - item.box[1], TEACHER_H) && item.box[1] >= rest - DROP - 1e-9 && item.box[1] <= rest + PH);
    const bars = frames.map(([, drawn]) => [drawn, goldBar(drawn)]).filter(([, bar]) => bar);
    const widths = bars.map(([, bar]) => bar.box[2] - bar.box[0]);
    rising(widths, `the hard label of example ${index + 1}`);
    assert.ok(distinct(widths) >= 5 && near(widths[0], 0, 1e-9) && near(widths[widths.length - 1], BAR_W, 1e-9), `the hard label of example ${index + 1} grows across its whole track`);
    for (const [drawn, bar] of bars) if (bar.box[2] > bar.box[0]) assert.ok(near(header(drawn).y, rest + 17, 1e-9), `the hard label of example ${index + 1} grows only once its panel has landed`);
    return seen[0][0];
  });
  rising(firsts, 'one panel after another');
  assert.equal(distinct(firsts), trace.examples.length);
});

test("what shipped: the note drops in and red rings close on example 1's near miss and then its far miss, both at zero", () => {
  const [beat] = beatsOf('intro');
  const frames = framesIn(beat);
  comesIn(ys(frames, (item) => item.text === 'what shipped: hard labels only' && near(item.x, RX)), PY + 34, 'the note');
  comesIn(ys(frames, (item) => item.text === 'near miss, far miss: the same score' && near(item.x, RX)), PY + 52, 'the second line of the note');
  const first = trace.examples[0];
  const gold = trace.classes.indexOf(first.label);
  const others = [0, 1, 2, 3].filter((row) => row !== gold);
  const nearRow = others.reduce((a, b) => (first.teacher_logits[b] > first.teacher_logits[a] ? b : a));
  const farRow = others.reduce((a, b) => (first.teacher_logits[b] < first.teacher_logits[a] ? b : a));
  assert.deepEqual([trace.classes[nearRow], trace.classes[farRow]], ['billing', 'feature']);
  const nearAt = closing(frames, { kind: 'value', panel: 0, row: nearRow, text: '0.000' }, COLOR.red, 'the near miss');
  const farAt = closing(frames, { kind: 'value', panel: 0, row: farRow, text: '0.000' }, COLOR.red, 'the far miss');
  assert.ok(nearAt < farAt, 'the near miss first, then the far miss');
  const end = endOf(beat);
  for (const row of [nearRow, farRow]) assert.ok(end.texts.some((item) => item.text === '0.000' && near(item.y, valueY(0, row), 1e-9)), 'both score zero');
});

test("in each sharpen step, once the bars have morphed, a green ring closes on the gold class's probability at T = 1", () => {
  const golds = beatsOf('sharpen').map((beat) => {
    const example = trace.examples[beat.example];
    const gold = trace.classes.indexOf(example.label);
    const text = example.teacher_t1[gold].toFixed(3);
    const at = closing(framesIn(beat), { kind: 'value', panel: beat.example, row: gold, text }, COLOR.green, `the gold probability of example ${beat.example + 1}`);
    assert.ok(drawnAt(at).texts.some((item) => item.text === text && near(item.y, valueY(beat.example, gold), 1e-9)), `the ring closes on ${text}, the morph already done`);
    return text;
  });
  assert.deepEqual(golds, ['0.779', '0.934', '0.558']);
});

test("as the temperature climbs to 2, amber rings close on example 3's outage and then its access, close together now", () => {
  const [beat] = beatsOf('soften');
  const frames = framesIn(beat);
  const third = trace.examples[2];
  const [outage, access] = [trace.classes.indexOf('outage'), trace.classes.indexOf('access')];
  const first = closing(frames, { kind: 'value', panel: 2, row: outage, text: third.teacher_t2[outage].toFixed(3) }, COLOR.amber, "example 3's outage");
  const second = closing(frames, { kind: 'value', panel: 2, row: access, text: third.teacher_t2[access].toFixed(3) }, COLOR.amber, "example 3's access");
  assert.ok(first < second, 'the runner-up first, then the gold class');
  const end = endOf(beat);
  assert.deepEqual([outage, access].map((row) => end.texts.find((item) => near(item.x, PX + BAR_X + BAR_W + 8) && near(item.y, valueY(2, row), 1e-9)).text), ['0.329', '0.422']);
});

test("the student's soft and hard losses drop in together beside every panel", () => {
  const frames = framesIn(beatsOf('student')[0]);
  trace.examples.forEach((example, index) => {
    const r = panelRect(index);
    const soft = ys(frames, (item) => item.text === `soft loss  ${example.soft_loss.toFixed(3)}` && near(item.x, RX));
    const hard = ys(frames, (item) => item.text === `hard loss  ${example.hard_loss.toFixed(3)}` && near(item.x, RX));
    comesIn(soft, r.y + 34, `the soft loss of example ${index + 1}`);
    comesIn(hard, r.y + 56, `the hard loss of example ${index + 1}`);
    soft.forEach((y, k) => assert.ok(near(hard[k] - y, 22, 1e-9), 'the two lines move together'));
  });
});

test("the outro rings example 3's panel and then its hard loss in red, and the means drop in", () => {
  const frames = framesIn(beatsOf('outro')[0]);
  const panelAt = closing(frames, { kind: 'panel', panel: 2 }, COLOR.red, "example 3's panel");
  const hardAt = closing(frames, { kind: 'hard', panel: 2, text: `hard loss  ${trace.examples[2].hard_loss.toFixed(3)}` }, COLOR.red, "example 3's hard loss");
  assert.ok(panelAt < hardAt, 'the panel first, then its hard loss');
  comesIn(ys(frames, (item) => item.text === `means: soft ${trace.means.soft.toFixed(3)}, hard ${trace.means.hard.toFixed(3)}` && near(item.x, RX)), H - 30, 'the means');
});

test('the practice intro rings the two losses of every panel in green, one panel after another', () => {
  const frames = framesIn(beatsOf('practice-intro')[0]);
  const firsts = trace.examples.map((example, index) => closing(frames,
    { kind: 'losses', panel: index, text: `soft loss  ${example.soft_loss.toFixed(3)}`, other: `hard loss  ${example.hard_loss.toFixed(3)}` }, COLOR.green, `the losses of example ${index + 1}`));
  rising(firsts, 'one panel after another');
  assert.equal(distinct(firsts), trace.examples.length);
});

test('in the practice the alpha label drops in and each blended loss drops in beside its panel, one after another', () => {
  const frames = framesIn(beatsOf('practice')[0]);
  comesIn(ys(frames, (item) => item.text === `alpha = ${trace.blend.alpha}` && near(item.x, W - PX)), 60, 'the alpha label');
  const firsts = trace.blend.per_example.map((value, index) => {
    const seen = frames.map(([t, drawn]) => [t, drawn.texts.find((item) => item.text === `blended    ${value.toFixed(3)}` && near(item.x, RX) && item.alpha > 0)]).filter(([, item]) => item);
    comesIn(seen.map(([, item]) => item.y), panelRect(index).y + 82, `the blended loss of example ${index + 1}`);
    return seen[0][0];
  });
  rising(firsts, 'one panel after another');
  assert.equal(distinct(firsts), trace.examples.length);
  assert.deepEqual(trace.blend.per_example.map((value) => value.toFixed(3)), ['0.460', '0.474', '0.373']);
});

test('the final step rings the two knobs: the temperature, then alpha', () => {
  const frames = framesIn(beatsOf('final')[0]);
  const temperatureAt = closing(frames, { kind: 'readout', which: 'T', text: temperatureText(trace.temperature) }, COLOR.amber, 'the temperature');
  const alphaAt = closing(frames, { kind: 'readout', which: 'alpha', text: `alpha = ${trace.blend.alpha}` }, COLOR.green, 'alpha');
  assert.ok(temperatureAt < alphaAt, 'the temperature first, then alpha');
  assert.ok(endOf(beatsOf('final')[0]).texts.some((item) => item.text === 'T = 2' && near(item.x, W - PX)), 'the readout says T = 2');
});

test('every step ends on its own picture: no ring, every panel, gold bar and line in its place', () => {
  for (const beat of timeline.beats) {
    const drawn = endOf(beat);
    const { scene } = drawn;
    assert.equal(drawn.paths.filter(isRing).length, 0, `no ring at the end of ${beat.kind}`);
    scene.panels.forEach((panel, index) => {
      const r = panelRect(index);
      assert.ok(drawn.texts.some((item) => item.text === `example ${index + 1}` && near(item.y, r.y + 17, 1e-9)), `panel ${index + 1} in place at the end of ${beat.kind}`);
      const gold = panel.goldIndex;
      const bar = drawn.paths.find((item) => item.kind === 'fill' && item.color === COLOR.green && near(item.box[0], PX + BAR_X) && near(item.box[1], r.y + ROWS_Y + gold * ROW_H, 1e-9) && near(item.box[3] - item.box[1], TEACHER_H));
      assert.ok(bar && near(bar.box[2] - bar.box[0], BAR_W * panel.teacher[gold], 1e-9), `the gold bar of example ${index + 1} at its value at the end of ${beat.kind}`);
    });
    const rests = [...scene.panels.flatMap((panel, index) => [34, 56, 82].map((offset) => panelRect(index).y + offset)), PY + 34, PY + 52, H - 30];
    for (const item of drawn.texts.filter((text) => near(text.x, RX))) assert.ok(rests.some((y) => near(item.y, y, 1e-9)), `"${item.text}" in place at the end of ${beat.kind}`);
    if (scene.alphaLabel) assert.ok(drawn.texts.some((item) => item.text === scene.alphaLabel && near(item.y, 60, 1e-9)), `the alpha label in place at the end of ${beat.kind}`);
  }
});

// After each rest the figure plays three other tickets for the same four
// classes, with their own logits, temperature and alpha. Each must replay what
// the Python functions do, and every caption and ring must name that input's
// own classes and numbers, not the lesson's outage and access.
const alternateTraces = read('../scenarios/distill-soft-targets/python/fixtures/alternate-traces.json');
const alternates = read('../scenarios/distill-soft-targets/python/fixtures/alternate-inputs.json').map((input, index) => {
  const own = buildTrace(input);
  return { input, stored: alternateTraces[index], trace: own, timeline: buildTimeline(own, input) };
});
const FURTHER = [
  { phrases: ['For example 1, billing is 1 and every other class is 0: zero credit for a near miss.',
    'Example 1, gold billing. Teacher logits 3, 1.5, -0.5, 0 at T = 1: subtract the largest (3), exponentiate, divide by the sum: 0.767, 0.171, 0.023, 0.038.',
    'Example 2, gold feature.', 'Example 3, gold outage.',
    'At T = 3 every logit is divided by 3 before the softmax. The peaks drop (0.767 to 0.437, 0.869 to 0.484, 0.582 to 0.386); example 3 now gives access 0.327 next to outage 0.386.',
    'KL times T squared: 0.363, 0.503, 0.356. Hard loss at T = 1: 0.787, 0.672, 1.219.',
    "Mean soft loss 0.407, mean hard loss 0.893. Example 3: the hard target gives access 0, the teacher gives it 0.327, so the student's lean toward access costs 0.356 soft against 1.219 hard",
    'alpha 0.5: blended losses 0.575, 0.588, 0.788, mean 0.650, between the soft mean 0.407 and the hard mean 0.893.'],
    misses: ['access', 'outage'], softened: [['access', '0.327'], ['outage', '0.386']], T: 'T = 3', alpha: 'alpha = 0.5' },
  { phrases: ['For example 1, access is 1 and every other class is 0: zero credit for a near miss.',
    'Example 2, gold outage. Teacher logits -0.5, 1, 4, -1 at T = 1: subtract the largest (4), exponentiate, divide by the sum: 0.010, 0.047, 0.937, 0.006.',
    'At T = 2.5 every logit is divided by 2.5 before the softmax. The peaks drop (0.836 to 0.522, 0.937 to 0.624, 0.599 to 0.412); example 3 now gives billing 0.324 next to feature 0.412.',
    'KL times T squared: 0.468, 0.638, 0.259. Hard loss at T = 1: 0.747, 0.461, 1.175.',
    "Example 3: the hard target gives billing 0, the teacher gives it 0.324, so the student's lean toward billing costs 0.259 soft against 1.175 hard",
    'alpha 0.8: blended losses 0.524, 0.602, 0.442, mean 0.523, between the soft mean 0.455 and the hard mean 0.794.'],
    misses: ['outage', 'feature'], softened: [['billing', '0.324'], ['feature', '0.412']], T: 'T = 2.5', alpha: 'alpha = 0.8' },
];
const drawnFor = (alt, seconds) => {
  const out = motionRecorder(W, H);
  const ctx = new Proxy(out.ctx, {
    get: (target, key) => (key === 'roundRect' ? (x, y, w, h) => target.rect(x, y, w, h) : target[key]),
    set: (target, key, value) => { target[key] = value; return true; },
  });
  const scene = sceneAt(alt.timeline, alt.trace, alt.input, seconds);
  drawScene(ctx, scene);
  return { ...out, scene };
};
const framesOf = (alt, beat) => momentsIn(beat).map((t) => [t, drawnFor(alt, t)]);

test('the further inputs replay what the Python functions do, and their captions name their own classes and numbers', () => {
  assert.equal(alternates.length, FURTHER.length);
  alternates.forEach((alt, index) => {
    assert.deepEqual(alt.trace, alt.stored);
    const captions = alt.timeline.beats.map((beat) => `${beat.caption} ${beat.captionLate || ''}`).join(' ');
    for (const phrase of FURTHER[index].phrases) assert.ok(captions.includes(phrase), `input ${index + 2}: ${phrase}`);
    assert.ok(!/outage is 1|next to access|lean toward outage/.test(captions), `input ${index + 2} does not borrow the lesson's classes`);
    const end = sceneAt(alt.timeline, alt.trace, alt.input, alt.timeline.duration);
    assert.deepEqual([temperatureText(end.temperature), end.alphaLabel], [FURTHER[index].T, FURTHER[index].alpha]);
    end.panels.forEach((panel, row) => {
      assert.deepEqual([panel.teacher, panel.student, panel.losses.blended], [alt.trace.examples[row].teacher_t2, alt.trace.examples[row].student_t2, alt.trace.blend.per_example[row]]);
    });
  });
});

test("each further input rings its own example 1's near and far miss at zero, and its own example 3's runner-up and gold class as they soften", () => {
  alternates.forEach((alt, index) => {
    const beats = (kind) => alt.timeline.beats.filter((beat) => beat.kind === kind);
    const first = alt.trace.examples[0];
    const gold = alt.trace.classes.indexOf(first.label);
    const others = [0, 1, 2, 3].filter((row) => row !== gold);
    const nearRow = others.reduce((a, b) => (first.teacher_logits[b] > first.teacher_logits[a] ? b : a));
    const farRow = others.reduce((a, b) => (first.teacher_logits[b] < first.teacher_logits[a] ? b : a));
    assert.deepEqual([alt.trace.classes[nearRow], alt.trace.classes[farRow]], FURTHER[index].misses);
    const intro = framesOf(alt, beats('intro')[0]);
    const nearAt = closing(intro, { kind: 'value', panel: 0, row: nearRow, text: '0.000' }, COLOR.red, `input ${index + 2}'s near miss`);
    const farAt = closing(intro, { kind: 'value', panel: 0, row: farRow, text: '0.000' }, COLOR.red, `input ${index + 2}'s far miss`);
    assert.ok(nearAt < farAt);
    const soften = framesOf(alt, beats('soften')[0]);
    const rows = FURTHER[index].softened.map(([name]) => alt.trace.classes.indexOf(name));
    const at = rows.map((row, k) => closing(soften, { kind: 'value', panel: 2, row, text: FURTHER[index].softened[k][1] }, COLOR.amber, `input ${index + 2}'s ${FURTHER[index].softened[k][0]}`));
    assert.ok(at[0] < at[1], 'the runner-up first, then the gold class');
    assert.equal(rows[1], alt.trace.classes.indexOf(alt.trace.examples[2].label));
  });
});

test('every step of every further input ends on its own picture, and every moment keeps the bars probabilities with the gold class on top', () => {
  for (const alt of alternates) {
    for (const beat of alt.timeline.beats) {
      const drawn = drawnFor(alt, beat.start + beat.duration - 1e-6);
      assert.equal(drawn.paths.filter(isRing).length, 0, `no ring at the end of ${beat.kind}`);
      const rests = [...drawn.scene.panels.flatMap((panel, index) => [34, 56, 82].map((offset) => panelRect(index).y + offset)), PY + 34, PY + 52, H - 30];
      for (const item of drawn.texts.filter((text) => near(text.x, RX))) assert.ok(rests.some((y) => near(item.y, y, 1e-9)), `"${item.text}" in place at the end of ${beat.kind}`);
    }
    let previousT = 0;
    for (let t = 0; t <= alt.timeline.duration; t += 0.25) {
      const scene = sceneAt(alt.timeline, alt.trace, alt.input, t);
      assert.ok(scene.temperature >= previousT - 1e-9, `temperature falls at ${t}`);
      previousT = scene.temperature;
      for (const panel of scene.panels) {
        // Four probabilities, each stored to six decimals, sum to 1 within four half-millionths.
        assert.ok(Math.abs(sum(panel.teacher) - 1) <= 2e-6 + 1e-12, `teacher bars sum ${sum(panel.teacher)} at ${t}`);
        assert.equal(panel.teacher.indexOf(Math.max(...panel.teacher)), panel.goldIndex, `the top class moved off the gold class at ${t}`);
      }
    }
  }
});
