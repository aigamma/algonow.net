// The lesson animation must replay the real measurement: its trace is
// compared with the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, softmax, hardLoss, softLoss, slopes, pull, pulls, batchSoftLoss, W, H } from '../scenarios/scale-soft-loss-by-temperature-squared/visuals/softLossModel.js';
import { DROP, COLOR, LEFT, RIGHT, DIST_Y, DIST_ROW, DIST_BAR_X, DIST_SCALE, SHARE_Y, SHARE_ROW, SHARE_BAR_X, SHARE_W } from '../scenarios/scale-soft-loss-by-temperature-squared/visuals/softLossModel.js';
import { near as within, motionRecorder } from './helpers/lesson-motion.mjs';

const read = (relative) => JSON.parse(fs.readFileSync(new URL(relative, import.meta.url), 'utf8'));
const data = read('../scenarios/scale-soft-loss-by-temperature-squared/python/fixtures/ticket.json');
const expected = read('../scenarios/scale-soft-loss-by-temperature-squared/python/fixtures/expected-trace.json');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const { teacher, student, label, alpha } = data;
const near = (actual, wanted, tolerance = 1e-6) => assert.ok(Math.abs(actual - wanted) <= tolerance, `${actual} is not within ${tolerance} of ${wanted}`);

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual(softmax(teacher).map((p) => (100 * p).toFixed(1)), ['79.4', '17.7', '2.4', '0.5']);
  assert.deepEqual(softmax(student).map((p) => (100 * p).toFixed(1)), ['25.7', '57.1', '11.5', '5.7']);
  near(softmax([1000, 999]).reduce((sum, p) => sum + p, 0), 1, 1e-12);
  assert.deepEqual(softmax([0, 0, 0, 0]), [0.25, 0.25, 0.25, 0.25]);
  near(hardLoss(student, label), -Math.log(softmax(student)[label]), 1e-12);
  assert.deepEqual([1, 2, 4].map((temperature) => softLoss(student, teacher, temperature).toFixed(4)), ['0.6386', '0.2102', '0.0563']);
  assert.equal(softLoss(teacher, teacher, 4), 0, 'no soft loss when the student equals the teacher');
  // The measured slopes agree with the textbook formulas: (student - teacher) probabilities over the temperature.
  for (const temperature of [1, 2, 4]) {
    const p = softmax(teacher, temperature);
    const q = softmax(student, temperature);
    slopes((logits) => softLoss(logits, teacher, temperature), student).forEach((slope, index) => near(slope, (q[index] - p[index]) / temperature));
  }
  slopes((logits) => hardLoss(logits, label), student).forEach((slope, index) => near(slope, softmax(student)[index] - (index === label ? 1 : 0)));
  near(slopes((x) => x[0] * x[0] + 3 * x[1], [3, -2])[0], 6);
  near(pull((x) => x[0] * x[0] - 4 * x[1], [1, 9]), 6);
  assert.deepEqual(pulls(student, teacher, label, 4, alpha, 16).map((value) => value.toFixed(4)), ['0.7435', '0.6001']);
  assert.deepEqual(pulls(student, teacher, label, 4, alpha, 1).map((value) => value.toFixed(4)), ['0.7435', '0.0375']);
  assert.equal(pulls(student, teacher, label, 2, 1, 4)[1], 0, 'alpha 1 is the label alone');
  const { students, teachers, temperature } = data.practice;
  assert.equal(batchSoftLoss(students, teachers, temperature).toFixed(4), '0.6185');
  near(batchSoftLoss([student], [teacher], 4), 16 * softLoss(student, teacher, 4), 1e-12);
  near(batchSoftLoss([...students, ...students], [...teachers, ...teachers], 4), batchSoftLoss(students, teachers, 4), 1e-12);
  assert.deepEqual(data.teacher, [4.0, 2.5, 0.5, -1.0], 'the input is not changed');
  assert.deepEqual(data.student, [1.0, 1.8, 0.2, -0.5]);
});

test('the timeline is a reading pace and complete: no beat under three seconds, a little under half a minute in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['intro', 'soften', 'shipped', 'why', 'fixed', 'practice']);
});

test('captions state the measured results', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['One ticket, 4 classes, and the label is billing. The teacher says billing with 79.4%. The student says bug with 57.1%',
    'At T = 4 the teacher gives billing 41.8% and bug 28.7%',
    'The teacher\'s share of the pull is 41.9% at T = 1, 17.0% at T = 2 and 4.8% at T = 4',
    'The teacher\'s pull falls from 0.5371 to 0.1517 to 0.0375: about as 1 over T squared',
    'Multiply the soft loss by T squared. The teacher\'s pull is 0.5371, 0.6070 and 0.6001, and its share 41.9%, 44.9% and 44.7%',
    'Dividing by examples times classes makes it 4 times too small: 0.1546 where 0.6185 belongs']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('the classes appear one at a time, and the temperature then flattens both distributions step by step', () => {
  const intro = beatOf('intro');
  let previous = 0;
  for (let t = intro.start; t < intro.start + intro.duration; t += 0.05) {
    const at = scene(t);
    assert.ok(at.classesShown >= previous && at.classesShown - previous <= 1, `at ${t}`);
    assert.equal(at.temperature, 1);
    assert.deepEqual(at.teacher.map((value) => value.toFixed(1)), trace.rows[0].teacher, 'the bars are the distribution at temperature 1');
    previous = at.classesShown;
  }
  assert.equal(previous, 4);
  const soften = beatOf('soften');
  let top = 100;
  const seen = [];
  for (let t = soften.start; t < soften.start + soften.duration; t += 0.05) {
    const at = scene(t);
    assert.ok(at.teacher[0] <= top + 1e-9, `the teacher's first choice only shrinks, at ${t}`);
    near(at.teacher.reduce((sum, value) => sum + value, 0), 100, 0.11);
    near(at.student.reduce((sum, value) => sum + value, 0), 100, 0.11);
    top = at.teacher[0];
    if (seen[seen.length - 1] !== at.temperature) seen.push(at.temperature);
    assert.ok(at.shipped.every((bar) => bar.alpha === 0), 'the shares wait for their own step');
  }
  assert.deepEqual(seen, [1, 2, 4], 'the temperature on show goes 1, 2, 4');
  const done = scene(soften.start + soften.duration - 0.2);
  assert.deepEqual([done.temperature, done.teacher.map((value) => value.toFixed(1)), done.student.map((value) => value.toFixed(1))], [4, trace.rows[2].teacher, trace.rows[2].student]);
  const middle = scene(soften.start + 2.1);
  assert.deepEqual([middle.temperature, middle.teacher.map((value) => value.toFixed(1))], [2, trace.rows[1].teacher], 'it rests at temperature 2 on the way');
});

test('the share bars appear one temperature at a time, as shipped and then with the factor', () => {
  for (const [kind, key] of [['shipped', 'shipped'], ['fixed', 'scaled']]) {
    const beat = beatOf(kind);
    for (let t = beat.start; t < beat.start + beat.duration; t += 0.05) {
      const alphas = scene(t)[key].map((bar) => bar.alpha);
      for (let index = 1; index < alphas.length; index += 1) assert.ok(alphas[index - 1] >= alphas[index], `in order at ${t}`);
    }
    const done = scene(beat.start + beat.duration - 0.01);
    assert.deepEqual(done[key].map((bar) => [bar.temperature, bar.shareText, bar.pull, bar.alpha]), trace.rows.map((row) => [row.temperature, row[key].share, row[key].teacher, 1]));
    for (const bar of done[key]) assert.equal(bar.share, Number(bar.shareText), 'the bar is as long as the share it states');
  }
  const shipped = beatOf('shipped');
  assert.ok(scene(shipped.start + shipped.duration - 0.01).scaled.every((bar) => bar.alpha === 0), 'the repair waits for its own step');
  assert.equal(scene(shipped.start + shipped.duration - 0.01).shippedPulls, 0);
  assert.equal(scene(beatOf('why').start + 2).shippedPulls, 1);
  const shares = scene(timeline.duration).shipped.map((bar) => bar.share);
  assert.deepEqual(shares, [...shares].sort((a, b) => b - a), 'as shipped, the teacher\'s share only falls');
});

test('the final scene holds both sets of bars, both lines of pulls, and the practice line', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual([end.temperature, end.classesShown, end.label, end.alpha], [4, 4, 0, 0.5]);
  assert.deepEqual(end.shipped.map((bar) => bar.shareText), ['41.9', '17.0', '4.8']);
  assert.deepEqual(end.scaled.map((bar) => bar.shareText), ['41.9', '44.9', '44.7']);
  assert.ok([...end.shipped, ...end.scaled].every((bar) => bar.alpha === 1));
  assert.deepEqual([end.shippedPulls, end.scaledPulls, end.practice], [1, 1, 1]);
  assert.deepEqual(end.practiceTrace, { temperature: 4, examples: 3, classes: 4, batch: '0.6185', perEntry: '0.1546' });
});

test('every sampled moment is consistent: four classes, values in range, and steps that only add', () => {
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const at = scene(t);
    assert.ok(at.caption.length > 20, `caption at ${t}`);
    assert.equal(at.teacher.length, 4);
    assert.equal(at.student.length, 4);
    for (const value of [...at.teacher, ...at.student]) assert.ok(value > 0 && value < 100);
    const values = [at.classesShown / 4, ...at.shipped.map((bar) => bar.alpha), at.shippedPulls, ...at.scaled.map((bar) => bar.alpha), at.scaledPulls, at.practice];
    for (const value of values) assert.ok(value >= 0 && value <= 1);
    if (before) values.forEach((value, index) => assert.ok(value >= before[index], `nothing is taken back at ${t}`));
    if (at.scaled.some((bar) => bar.alpha > 0)) assert.equal(at.shippedPulls, 1, `the repair follows the explanation at ${t}`);
    if (at.practice > 0) assert.equal(at.scaledPulls, 1, `at ${t}`);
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
  for (const needed of ['fillRect', 'fillText', 'stroke']) assert.ok(calls.has(needed), needed);
});

// ---------------------------------------------------------------- motion

const drawnAt = (seconds) => { const out = motionRecorder(W, H); drawScene(out.ctx, scene(seconds)); return out; };
const rising = (values, what) => values.forEach((value, step) => step === 0 || assert.ok(value >= values[step - 1] - 1e-9, `${what} only goes one way`));
const distinct = (values) => new Set(values.map((value) => value.toFixed(2))).size;
const span = (from, to, every = 0.02) => { const out = []; for (let t = from; t <= to + 1e-9; t += every) out.push(t); return out; };
const momentsIn = (beat) => span(beat.start, beat.start + beat.duration - 1e-6);

test('as each class appears its two bars grow out from the axis, the value riding the end of each bar', () => {
  const firsts = [];
  trace.classes.forEach((name, index) => {
    for (const [x, tint, key] of [[LEFT, COLOR.teacher, 'teacher'], [RIGHT, COLOR.student, 'student']]) {
      const widths = [];
      let first = null;
      for (const t of momentsIn(beatOf('intro'))) {
        const drawn = drawnAt(t);
        const bar = drawn.rects.find((item) => item.color === tint && within(item.x, x + DIST_BAR_X) && within(item.y, DIST_Y + index * DIST_ROW));
        if (!bar) continue;
        const value = drawn.texts.find((item) => item.text === `${trace.rows[0][key][index]}%` && within(item.y, DIST_Y + index * DIST_ROW + 11) && Math.abs(item.x - x) < 400);
        assert.ok(value && within(value.x, x + DIST_BAR_X + bar.w + 8), `${name}'s ${key} value rides the end of its bar`);
        widths.push(bar.w);
        first ??= t;
      }
      rising(widths, `${name}'s ${key} bar`);
      assert.ok(distinct(widths) >= 5 && within(widths[widths.length - 1], Number(trace.rows[0][key][index]) * DIST_SCALE, 1e-6), `${name}'s ${key} bar is seen growing to ${trace.rows[0][key][index]}%`);
      if (key === 'teacher') firsts.push(first);
    }
  });
  rising(firsts, 'the classes appear one after another');
  assert.equal(new Set(firsts).size, trace.classes.length);
});

test("as the temperature rises the teacher's first bar is seen shrinking, its value riding its end", () => {
  const widths = [];
  for (const t of momentsIn(beatOf('soften'))) {
    const drawn = drawnAt(t);
    const bar = drawn.rects.find((item) => item.color === COLOR.teacher && within(item.x, LEFT + DIST_BAR_X) && within(item.y, DIST_Y));
    const value = drawn.texts.find((item) => item.text === `${scene(t).teacher[0].toFixed(1)}%` && within(item.y, DIST_Y + 11) && item.x < RIGHT);
    assert.ok(value && within(value.x, LEFT + DIST_BAR_X + bar.w + 8), 'the value rides the end of the bar');
    widths.push(bar.w);
  }
  rising(widths.map((w) => -w), "the teacher's first bar");
  assert.ok(distinct(widths) >= 10 && within(widths[0], Number(trace.rows[0].teacher[0]) * DIST_SCALE, 1e-6) && within(widths[widths.length - 1], Number(trace.rows[2].teacher[0]) * DIST_SCALE, 1e-6), 'it is seen shrinking from 79.4% to 41.8%');
});

test("each share bar sweeps out from the left with the teacher's part in proportion all the way, its share riding the end: as shipped, then with the factor", () => {
  for (const [kind, key, x, color] of [['shipped', 'shipped', LEFT, COLOR.amber], ['fixed', 'scaled', RIGHT, COLOR.green]]) {
    const firsts = [];
    trace.rows.forEach((row, index) => {
      const y = SHARE_Y + index * SHARE_ROW;
      const share = Number(row[key].share);
      const totals = [];
      let first = null;
      for (const t of momentsIn(beatOf(kind))) {
        const drawn = drawnAt(t);
        const labelPart = drawn.rects.find((item) => item.color === COLOR.label && within(item.x, x + SHARE_BAR_X) && within(item.y, y));
        const teacherPart = drawn.rects.find((item) => item.color === color && within(item.y, y) && item.x > x);
        if (!labelPart) continue;
        assert.ok(within(teacherPart.x, labelPart.x + labelPart.w, 1e-9), "the teacher's part follows the label's");
        const total = labelPart.w + teacherPart.w;
        if (total > 1e-6) assert.ok(within(teacherPart.w / total, share / 100, 1e-9), `the teacher's part is ${share}% of the bar all the way`);
        const text = drawn.texts.find((item) => item.text === `${row[key].share}%` && within(item.y, y + 12) && item.color === color);
        assert.ok(text && within(text.x, x + SHARE_BAR_X + total + 10, 1e-6), 'the share rides the end of the bar');
        totals.push(total);
        first ??= t;
      }
      rising(totals, `the ${kind} bar at T = ${row.temperature}`);
      assert.ok(distinct(totals) >= 5 && within(totals[totals.length - 1], SHARE_W, 1e-6), `the ${kind} bar at T = ${row.temperature} is seen sweeping out`);
      firsts.push(first);
    });
    rising(firsts, `the ${kind} bars come one temperature at a time`);
    assert.equal(new Set(firsts).size, trace.rows.length);
  }
});

test('the heading, the titles, the lines of pulls and the practice line drop into place', () => {
  for (const [kind, finder] of [
    ['shipped', (item) => item.text.startsWith('who pulls on the student')],
    ['shipped', (item) => item.text === 'what shipped: the soft loss as it is'],
    ['why', (item) => item.text.startsWith("the teacher's pull: ") && item.color === COLOR.amber],
    ['fixed', (item) => item.text === 'this lesson: the soft loss times T squared'],
    ['fixed', (item) => item.text.startsWith("the teacher's pull: ") && item.color === COLOR.green],
    ['practice', (item) => item.text.startsWith('practice: ')]]) {
    const ys = [];
    for (const t of momentsIn(beatOf(kind))) { const item = drawnAt(t).texts.find((each) => each.alpha > 0 && finder(each)); if (item) ys.push(item.y); }
    rising(ys, kind);
    assert.ok(distinct(ys) >= 5 && within(ys[ys.length - 1] - ys[0], DROP, 0.5), `a line of the ${kind} step drops ${DROP} pixels into place`);
  }
});

// @@FURTHER@@
// ---------------------------------------------------------- further inputs

// After each rest the figure replays two further tickets (python/fixtures/alternate-inputs.json), each traced by the
// Python suite (alternate-traces.json). The tests below hold for them, and the lesson's own ticket draws as before.
import { margin, ROUND_APART } from '../scenarios/scale-soft-loss-by-temperature-squared/visuals/softLossModel.js';

const alternateInputs = read('../scenarios/scale-soft-loss-by-temperature-squared/python/fixtures/alternate-inputs.json');
const alternateTraces = read('../scenarios/scale-soft-loss-by-temperature-squared/python/fixtures/alternate-traces.json');
// A further input the model turns away fails the tests of the further inputs, not the loading of this suite.
const runOf = (input, name, stored) => {
  let built;
  try { built = buildTrace(input); } catch (error) { return { label: name, data: input, stored, error }; }
  const laid = buildTimeline(built);
  return { label: name, data: input, trace: built, stored: stored ?? built, timeline: laid, scene: (seconds) => sceneAt(laid, built, input, seconds) };
};
const alternates = alternateInputs.map((input, index) => runOf(input, `input ${index + 2}`, alternateTraces[index]));
const further = () => alternates.map((run) => { assert.equal(run.error, undefined, `${run.label} is drawn`); return run; });
const lessonRun = runOf(data, "the lesson's own ticket", expected);
const beatIn = (run, kind) => run.timeline.beats.find((beat) => beat.kind === kind);
const drawnFor = (run, seconds) => { const out = motionRecorder(W, H); drawScene(out.ctx, run.scene(seconds)); return out; };
const topOf = (values) => { const numbers = values.map(Number); return numbers.indexOf(Math.max(...numbers)); };
const captionsOf = (run) => run.timeline.beats.map((beat) => beat.caption);
const paceOf = (beat) => beat.caption.length / beat.duration;

const FURTHER_CAPTIONS = [
  ["One ticket, 3 classes, and the label is login. The teacher says login with 66.5%. The student says refund with 55.0%. Two terms pull on the student: the label, and the teacher's whole distribution.",
    "A temperature softens both distributions, so that the teacher's second choices show. At T = 6 the teacher gives login 39.0% and refund 33.0%.",
    "What shipped weighted the two terms half and half. The teacher's share of the pull is 35.7% at T = 1, 5.8% at T = 3 and 1.5% at T = 6. The label does nearly all the work.",
    "The softer the distributions, the flatter the soft loss. The teacher's pull falls from 0.4180 to 0.0466 to 0.0114: about as 1 over T squared.",
    "Multiply the soft loss by T squared. The teacher's pull is 0.4180, 0.4197 and 0.4116, and its share 35.7%, 35.8% and 35.4%. Raising the temperature no longer turns the teacher down.",
    "Practice variation: for a batch, average the soft loss over the examples, not over every entry. Dividing by examples times classes makes it 3 times too small: 0.0870 where 0.2610 belongs."],
  ["One ticket, 5 classes, and the label is delivery. The teacher says delivery with 45.4%. The student says refund with 46.3%. Two terms pull on the student: the label, and the teacher's whole distribution.",
    "A temperature softens both distributions, so that the teacher's second choices show. At T = 5 the teacher gives delivery 26.1% and refund 23.6%.",
    "What shipped weighted the two terms half and half. The teacher's share of the pull is 29.8% at T = 1, 10.4% at T = 2 and 2.0% at T = 5. The label does nearly all the work.",
    "The softer the distributions, the flatter the soft loss. The teacher's pull falls from 0.3847 to 0.1048 to 0.0181: about as 1 over T squared.",
    "Multiply the soft loss by T squared. The teacher's pull is 0.3847, 0.4194 and 0.4526, and its share 29.8%, 31.6% and 33.3%. Raising the temperature no longer turns the teacher down.",
    "Practice variation: for a batch, average the soft loss over the examples, not over every entry. Dividing by examples times classes makes it 5 times too small: 0.0949 where 0.4747 belongs."],
];

// The lesson's own captions and finished picture as published, before the further inputs.
const PUBLISHED = [
  "One ticket, 4 classes, and the label is billing. The teacher says billing with 79.4%. The student says bug with 57.1%. Two terms pull on the student: the label, and the teacher's whole distribution.",
  "A temperature softens both distributions, so that the teacher's second choices show. At T = 4 the teacher gives billing 41.8% and bug 28.7%.",
  "What shipped weighted the two terms half and half. The teacher's share of the pull is 41.9% at T = 1, 17.0% at T = 2 and 4.8% at T = 4. The label does nearly all the work.",
  "The softer the distributions, the flatter the soft loss. The teacher's pull falls from 0.5371 to 0.1517 to 0.0375: about as 1 over T squared.",
  "Multiply the soft loss by T squared. The teacher's pull is 0.5371, 0.6070 and 0.6001, and its share 41.9%, 44.9% and 44.7%. Raising the temperature no longer turns the teacher down.",
  "Practice variation: for a batch, average the soft loss over the examples, not over every entry. Dividing by examples times classes makes it 4 times too small: 0.1546 where 0.6185 belongs.",
];
const PUBLISHED_TEXTS = [["weight the soft loss by T squared, so that the teacher keeps its share", 28, 36, '#e9edf6'], ['the teacher at T = 4', 28, 64, '#9aa5bd'],
  ['billing', 28, 87, '#e9edf6'], ['41.8%', 231.76, 87, '#e9edf6'], ['bug', 28, 106, '#9aa5bd'], ['28.7%', 189.84, 106, '#e9edf6'],
  ['access', 28, 125, '#9aa5bd'], ['17.4%', 153.68, 125, '#e9edf6'], ['other', 28, 144, '#9aa5bd'], ['12.0%', 136.4, 144, '#e9edf6'],
  ['the student at T = 4', 468, 64, '#9aa5bd'], ['billing', 468, 87, '#e9edf6'], ['26.8%', 623.76, 87, '#e9edf6'], ['bug', 468, 106, '#9aa5bd'],
  ['32.8%', 642.96, 106, '#e9edf6'], ['access', 468, 125, '#9aa5bd'], ['22.0%', 608.4, 125, '#e9edf6'], ['other', 468, 144, '#9aa5bd'],
  ['18.4%', 596.88, 144, '#e9edf6'], ['who pulls on the student: the label, and the teacher (alpha 0.5)', 28, 198, '#e9edf6'],
  ['what shipped: the soft loss as it is', 28, 218, '#9aa5bd'], ['T = 1', 28, 244, '#e9edf6'], ['41.9%', 370, 244, '#f0b94b'],
  ['T = 2', 28, 274, '#e9edf6'], ['17.0%', 370, 274, '#f0b94b'], ['T = 4', 28, 304, '#e9edf6'], ['4.8%', 370, 304, '#f0b94b'],
  ["the teacher's pull: 0.5371, 0.1517, 0.0375", 28, 334, '#f0b94b'], ['this lesson: the soft loss times T squared', 468, 218, '#9aa5bd'],
  ['T = 1', 468, 244, '#e9edf6'], ['41.9%', 810, 244, '#62d98a'], ['T = 2', 468, 274, '#e9edf6'], ['44.9%', 810, 274, '#62d98a'],
  ['T = 4', 468, 304, '#e9edf6'], ['44.7%', 810, 304, '#62d98a'], ["the teacher's pull: 0.5371, 0.6070, 0.6001", 468, 334, '#62d98a'],
  ['practice: a batch is averaged over its 3 examples, not its 12 entries: 0.6185, not 0.1546', 28, 376, '#f0b94b'],
  ["the label's part of the pull", 58, 434, '#9aa5bd'], ["the teacher's part, as shipped", 330, 434, '#9aa5bd'],
  ["the teacher's part, with T squared", 604, 434, '#9aa5bd'],
  ["the pull of a term is measured by nudging each of the student's logits and adding up the slopes", 28, 460, '#9aa5bd']];
const PUBLISHED_RECTS = [[0, 0, 900, 486, '#0d1119'], [90, 76, 133.76, 13, '#5fd4d0'], [90, 95, 91.84, 13, '#5fd4d0'], [90, 114, 55.68, 13, '#5fd4d0'],
  [90, 133, 38.4, 13, '#5fd4d0'], [530, 76, 85.76, 13, '#b78cff'], [530, 95, 104.96, 13, '#b78cff'], [530, 114, 70.4, 13, '#b78cff'],
  [530, 133, 58.88, 13, '#b78cff'], [80, 232, 162.68, 16, '#8696b8'], [242.68, 232, 117.32, 16, '#f0b94b'], [80, 262, 232.4, 16, '#8696b8'],
  [312.4, 262, 47.6, 16, '#f0b94b'], [80, 292, 266.56, 16, '#8696b8'], [346.56, 292, 13.44, 16, '#f0b94b'], [520, 232, 162.68, 16, '#8696b8'],
  [682.68, 232, 117.32, 16, '#62d98a'], [520, 262, 154.28, 16, '#8696b8'], [674.28, 262, 125.72, 16, '#62d98a'], [520, 292, 154.84, 16, '#8696b8'],
  [674.84, 292, 125.16, 16, '#62d98a'], [28, 424, 22, 11, '#8696b8'], [300, 424, 22, 11, '#f0b94b'], [574, 424, 22, 11, '#62d98a']];

test('the further inputs replay what the Python solution does, and every caption is pinned', () => {
  assert.equal(alternates.length, 2);
  for (const run of further()) {
    assert.deepEqual(run.trace, run.stored, `${run.label}: the trace is Python's`);
    const { teacher, student, label, alpha, practice } = run.data;
    assert.deepEqual([practice.teachers[0], practice.students[0]], [teacher, student], `${run.label}: the practice batch starts with the ticket, as in the lesson`);
    // Every number against the textbook: the slope of the soft loss is the student's probabilities less the teacher's,
    // over the temperature, and of the hard loss the student's probabilities less the label; a pull adds up their sizes.
    const divergence = (s, t, temperature) => { const p = softmax(t, temperature); const q = softmax(s, temperature); return p.reduce((sum, value, index) => sum + value * Math.log(value / q[index]), 0); };
    const hard = softmax(student).reduce((sum, value, index) => sum + Math.abs(value - (index === label ? 1 : 0)), 0);
    for (const row of run.trace.rows) {
      const temperature = row.temperature;
      const p = softmax(teacher, temperature);
      const q = softmax(student, temperature);
      const soft = q.reduce((sum, value, index) => sum + Math.abs(value - p[index]), 0) / temperature;
      p.forEach((value, index) => near(Number(row.teacher[index]), 100 * value, 0.05 + 1e-9));
      q.forEach((value, index) => near(Number(row.student[index]), 100 * value, 0.05 + 1e-9));
      near(Number(row.soft), divergence(student, teacher, temperature), 5e-5 + 1e-9);
      near(Number(row.softScaled), temperature * temperature * divergence(student, teacher, temperature), 5e-5 + 1e-9);
      near(Number(row.label), alpha * hard, 5e-5 + 1e-9);
      near(Number(row.shipped.teacher), (1 - alpha) * soft, 5e-5 + 1e-9);
      near(Number(row.scaled.teacher), (1 - alpha) * temperature * temperature * soft, 5e-5 + 1e-9);
      near(Number(row.shipped.share), 100 * soft / (hard + soft), 0.05 + 1e-9);
      near(Number(row.scaled.share), 100 * temperature * temperature * soft / (hard + temperature * temperature * soft), 0.05 + 1e-9);
    }
    const losses = practice.students.map((each, index) => divergence(each, practice.teachers[index], practice.temperature));
    const batch = practice.temperature ** 2 * losses.reduce((sum, value) => sum + value, 0) / losses.length;
    near(Number(run.trace.practice.batch), batch, 5e-5 + 1e-9);
    near(Number(run.trace.practice.perEntry), batch / run.data.classes.length, 5e-5 + 1e-9);
    assert.deepEqual([run.trace.practice.examples, run.trace.practice.classes, run.trace.practice.temperature], [practice.students.length, run.data.classes.length, practice.temperature]);
  }
  assert.deepEqual(alternates.map(captionsOf), FURTHER_CAPTIONS);
});

test("the further inputs leave the lesson's own ticket as it was: its captions and its finished picture", () => {
  assert.equal(lessonRun.error, undefined);
  assert.deepEqual(captionsOf(lessonRun), PUBLISHED);
  const round = (value) => Math.round(value * 100) / 100;
  const end = drawnFor(lessonRun, lessonRun.timeline.duration);
  assert.deepEqual(end.texts.map((item) => [item.text, round(item.x), round(item.y), item.color]), PUBLISHED_TEXTS);
  assert.deepEqual(end.rects.map((item) => [round(item.x), round(item.y), round(item.w), round(item.h), item.color]), PUBLISHED_RECTS);
});

test("the further inputs differ from the lesson's ticket: each of ten features differs in at least one of them", () => {
  const features = (run) => {
    const { classes, rows, practice } = run.trace;
    const values = rows[2].teacher.map(Number);
    const scaled = rows.map((row) => Number(row.scaled.share));
    return {
      classes: classes.length,
      label: classes[run.trace.label],
      teacherSays: classes[topOf(rows[0].teacher)],
      studentSays: classes[topOf(rows[0].student)],
      secondChoice: classes[values.indexOf([...values].sort((a, b) => b - a)[1])],
      temperatures: rows.map((row) => row.temperature).join(', '),
      lastShipped: rows[2].shipped.share,
      scaledRisesEachStep: scaled.every((value, index) => index === 0 || value > scaled[index - 1]),
      examples: practice.examples,
      practiceTemperature: practice.temperature,
    };
  };
  const own = features(lessonRun);
  const others = further().map(features);
  assert.deepEqual(own, { classes: 4, label: 'billing', teacherSays: 'billing', studentSays: 'bug', secondChoice: 'bug', temperatures: '1, 2, 4', lastShipped: '4.8', scaledRisesEachStep: false, examples: 3, practiceTemperature: 4 });
  assert.deepEqual(others, [
    { classes: 3, label: 'login', teacherSays: 'login', studentSays: 'refund', secondChoice: 'refund', temperatures: '1, 3, 6', lastShipped: '1.5', scaledRisesEachStep: false, examples: 2, practiceTemperature: 6 },
    { classes: 5, label: 'delivery', teacherSays: 'delivery', studentSays: 'refund', secondChoice: 'refund', temperatures: '1, 2, 5', lastShipped: '2.0', scaledRisesEachStep: true, examples: 4, practiceTemperature: 5 },
  ]);
  for (const key of Object.keys(own)) assert.ok(others.some((each) => each[key] !== own[key]), `a further input differs in ${key}`);
});

const changed = (input, edit) => { const out = structuredClone(input); edit(out); return out; };
// A copy of a ticket with other logits, the practice's first example following the ticket as in the lesson.
const ticketWith = (input, { teacher, student, ...fields }) => changed(input, (out) => {
  if (teacher) { out.teacher = teacher; out.practice.teachers[0] = teacher; }
  if (student) { out.student = student; out.practice.students[0] = student; }
  Object.assign(out, fields);
});
const withPractice = (input, fields) => changed(input, (out) => Object.assign(out.practice, fields));
const [second, third] = alternateInputs;
const TWO = { classes: ['refund', 'login'], teacher: [0.0, 0.5], student: [0.9, -0.8], label: 1, alpha: 0.5, temperatures: [1, 2, 4],
  practice: { teachers: [[0.0, 0.5], [-0.5, 0.5]], students: [[0.9, -0.8], [0.7, 2.0]], temperature: 4 } };
const NAME = 'is not a name of its own in one to eight small letters, written before its bars';
const LOGITS = 'logits, one for each class, each from -15 to 15, where no probability is exactly 0 or 1';
const TEMPERATURE = 'is not a whole number above the one before it, up to 10, where the two languages write the pulls alike';
const NEAR = 'within 0.002 of a place of where it would round the other way: the Python solution could write it otherwise';
// Each limit beside an input that fits at its edge: a message is the refusal, word for word, and null a ticket that fits.
const LIMIT_CASES = [
  ['one class', changed(second, (out) => Object.assign(out, { classes: ['refund'], teacher: [4.0], student: [1.1], label: 0, practice: { teachers: [[4.0], [0.5]], students: [[1.1], [-0.8]], temperature: 6 } })),
    'it has 1 class: the figure draws two to five, a row of bars for each above the line at 176 px'],
  ['two classes', TWO, null],
  ['six classes', changed(third, (out) => Object.assign(out, { classes: [...out.classes, 'spam'], teacher: [...out.teacher, 1.0], student: [...out.student, 0.5],
    practice: { teachers: out.practice.teachers.map((row) => [...row, 0.0]), students: out.practice.students.map((row) => [...row, 0.0]), temperature: 5 } })),
  'it has 6 classes: the figure draws two to five, a row of bars for each above the line at 176 px'],
  ['names of eight letters', changed(second, (out) => { out.classes = ['accounts', 'password', 'spamming']; }), null],
  ['a class of nine letters', changed(third, (out) => { out.classes = ['billing', 'refund', 'damage', 'deliverys', 'other']; }), `the class "deliverys" ${NAME}`],
  ['a class with a capital', changed(second, (out) => { out.classes = ['refund', 'Login', 'spam']; }), `the class "Login" ${NAME}`],
  ['a class named twice', changed(second, (out) => { out.classes = ['refund', 'login', 'refund']; }), `the class "refund" ${NAME}`],
  ['a teacher shifted up by 10, to 15', ticketWith(second, { teacher: [14.0, 15.0, 13.0] }), null],
  ['a teacher logit of 15.5', changed(second, (out) => { out.teacher = [14.5, 15.5, 13.5]; }), `the teacher and the student each need 3 ${LOGITS}`],
  ['a student shifted down by 14, to -15', ticketWith(third, { student: [-12.3, -12.0, -13.8, -13.6, -15.0] }), null],
  ['a student of two logits for three classes', changed(second, (out) => { out.student = [1.1, 0.3]; }), `the teacher and the student each need 3 ${LOGITS}`],
  ['a label of the last class', ticketWith(second, { label: 2 }), null],
  ['a label of 3 for three classes', ticketWith(second, { label: 3 }), 'the label 3 is not one of the 3 classes'],
  ['a label of -1', ticketWith(second, { label: -1 }), 'the label -1 is not one of the 3 classes'],
  ['alpha 0.7', ticketWith(second, { alpha: 0.7 }), 'alpha is 0.7: the captions say what shipped weighted the two terms half and half'],
  ['two temperatures', ticketWith(second, { temperatures: [1, 6] }), 'it has 2 temperatures: the steps that soften and share have time for three'],
  ['four temperatures', ticketWith(second, { temperatures: [1, 2, 3, 6] }), 'it has 4 temperatures: the steps that soften and share have time for three'],
  ['a first temperature of 2', ticketWith(second, { temperatures: [2, 3, 6] }), 'the first temperature is 2: the intro says what the teacher and the student say at T = 1'],
  ['temperatures up to 10', ticketWith(second, { temperatures: [1, 4, 10] }), null],
  ['temperatures that do not rise', ticketWith(second, { temperatures: [1, 3, 3] }), `the temperature 3 ${TEMPERATURE}`],
  ['a temperature of 11', ticketWith(second, { temperatures: [1, 3, 11] }), `the temperature 11 ${TEMPERATURE}`],
  ['a temperature of 2.5', ticketWith(second, { temperatures: [1, 2.5, 6] }), `the temperature 2.5 ${TEMPERATURE}`],
  ['a practice batch of one example', withPractice(second, { teachers: [[4.0, 5.0, 3.0]], students: [[1.1, 0.3, 0.1]] }),
    'the practice batch has 1 student and 1 teacher: the practice line averages two examples or more, each with its teacher'],
  ['a practice of three students and two teachers', withPractice(second, { students: [[1.1, 0.3, 0.1], [-0.8, 0.1, 2.1], [0.0, 0.0, 0.0]] }),
    'the practice batch has 3 students and 2 teachers: the practice line averages two examples or more, each with its teacher'],
  ['a practice example of two logits', withPractice(second, { students: [[1.1, 0.3, 0.1], [-0.8, 0.1]] }), 'every example of the practice batch needs 3 logits, one for each class, each from -15 to 15'],
  ['a practice logit of 16', withPractice(second, { teachers: [[4.0, 5.0, 3.0], [0.5, 16.0, 2.5]] }), 'every example of the practice batch needs 3 logits, one for each class, each from -15 to 15'],
  ['a practice temperature of 10', withPractice(second, { temperature: 10 }), null],
  ['a practice temperature of 1', withPractice(second, { temperature: 1 }), null],
  ['a practice temperature of 11', withPractice(second, { temperature: 11 }), "the practice's temperature 11 is not a whole number from 1 to 10, like the figure's own"],
  ['a practice temperature of 0.5', withPractice(second, { temperature: 0.5 }), "the practice's temperature 0.5 is not a whole number from 1 to 10, like the figure's own"],
  ['a teacher that ties at T = 1', ticketWith(second, { teacher: [5.0, 5.0, 3.0] }), 'at T = 1 the teacher gives two classes 46.8%: the intro names the one class it says'],
  ['a student that ties at T = 1', ticketWith(second, { student: [1.1, 1.1, 0.1] }), 'at T = 1 the student gives two classes 42.2%: the intro names the one class it says'],
  ['a teacher whose first two choices meet at T = 6', ticketWith(second, { teacher: [4.999, 5.0, 3.0] }),
    'at T = 6 the teacher gives 36.8%, 36.8%, 26.4%: the step that softens names its first two choices, each a class of its own'],
  ['a teacher whose second and third choices meet at T = 6', ticketWith(second, { teacher: [4.0, 5.0, 4.0] }),
    'at T = 6 the teacher gives 37.1%, 31.4%, 31.4%: the step that softens names its first two choices, each a class of its own'],
  ['a student sure of refund', ticketWith(second, { student: [7.4, -0.5, -1.9] }), 'at T = 1 the student gives refund 100.0%: written after its bar, it runs past the right edge'],
  ['a student that already agrees with its teacher', ticketWith(second, { student: [1.1, 2.1, 0.1] }), "the teacher's pull goes 0.0000, 0.0000, 0.0000: the captions say it falls"],
  ['a student and a teacher both sure of refund', ticketWith(second, { teacher: [8.0, 1.0, 0.0], student: [7.0, 0.5, 0.0], label: 0 }), "the teacher's pull goes 0.0012, 0.0106, 0.0048: the captions say it falls"],
  ['a pull times T squared 1.24 times its least', ticketWith(third, { student: [2.5, 2.0, -0.3, 0.4, -1.4] }), null],
  ['a pull times T squared 1.25 times its least', ticketWith(third, { student: [1.7, 1.5, 1.4, 0.4, -1.0] }),
    "the teacher's pull times T squared goes 0.3597, 0.4056, 0.4508: the captions say the pull falls about as 1 over T squared, which keeps that within a quarter of itself"],
  ['as shipped the teacher has 4.9% at T = 4', ticketWith(data, { student: [0.75, 1.8, 0.05, -0.5] }), null],
  ['as shipped the teacher has 5.1% at T = 4', ticketWith(data, { teacher: [3.9, 2.0, 0.5, -1.0] }),
    'as shipped the teacher has 5.1% of the pull at T = 4: the captions say the label does nearly all the work, the teacher under 5%'],
  ['with the factor a share that moves 4.9 points', ticketWith(third, { student: [3.4, 1.0, -1.1, -0.8, -1.4] }), null],
  ['with the factor a share that moves 5.2 points', ticketWith(third, { student: [1.7, 3.8, 0.2, -0.1, -0.3] }),
    "with the factor the teacher's share goes 37.0%, 40.8%, 42.2%: the title says it keeps its share, within 5 points"],
  ['a number 0.0024 of a place from rounding the other way', ticketWith(second, { student: [1.26, 0.3, 0.3] }), null],
  ["a teacher's percent near rounding", ticketWith(second, { teacher: [3.95, 4.65, 2.95] }), `24.05005 is written to 1 places, ${NEAR}`],
  ["a student's percent near rounding", ticketWith(third, { student: [2.5, 2.0, 0.2, -0.05, -1.95] }), `0.65006 is written to 1 places, ${NEAR}`],
  ['a soft loss near rounding', ticketWith(second, { student: [1.15, -0.7, -0.5] }), `0.02174995 is written to 4 places, ${NEAR}`],
  ['a soft loss times T squared near rounding', ticketWith(second, { student: [0.35, -0.25, 0.15] }), `0.50204983 is written to 4 places, ${NEAR}`],
  ['a pull of the label near rounding', ticketWith(third, { student: [1.75, 2.0, 0.11, 0.28, -1.0] }), `0.91705007 is written to 4 places, ${NEAR}`],
  ['a pull of the teacher as shipped near rounding', ticketWith(second, { student: [1.05, 0.6, 0.9] }), `0.04745004 is written to 4 places, ${NEAR}`],
  ['a share as shipped near rounding', ticketWith(second, { student: [2.1, 1.1, -0.2] }), `5.75007 is written to 1 places, ${NEAR}`],
  ['a pull of the teacher with the factor near rounding', ticketWith(second, { student: [0.75, 0.3, 0.1] }), `0.37674994 is written to 4 places, ${NEAR}`],
  ['a share with the factor near rounding', ticketWith(third, { student: [1.7, 2.13, 0.4, 0.49, -1.0] }), `32.25011 is written to 1 places, ${NEAR}`],
  ['a batch loss near rounding', ticketWith(third, { student: [2.35, 1.15, 0.2, -0.25, -1.0] }), `0.57904991 is written to 4 places, ${NEAR}`],
  ['a loss per entry near rounding', ticketWith(third, { student: [1.7, 2.0, 0.37, 0.41, -1.15] }), `0.09264984 is written to 4 places, ${NEAR}`],
];

test('the further inputs: refuseInput() and refuse() turn away a ticket the figure cannot draw truthfully, each limit beside a ticket that fits at its edge', () => {
  further();
  let fits = 0;
  for (const [name, input, message] of LIMIT_CASES) {
    if (message) {
      assert.throws(() => buildTrace(input), { message: `this ticket cannot be drawn truthfully: ${message}` }, name);
      continue;
    }
    fits += 1;
    for (const beat of buildTimeline(buildTrace(input)).beats) assert.ok(paceOf(beat) <= 60, `${name}: ${beat.kind} at ${paceOf(beat).toFixed(1)} characters a second`);
  }
  assert.deepEqual([LIMIT_CASES.length, fits], [55, 12]);
  // Softmax and the losses look only at the gaps between logits: a ticket shifted by a constant draws the same.
  assert.deepEqual(buildTrace(ticketWith(second, { teacher: [14.0, 15.0, 13.0] })), buildTrace(second));
  assert.deepEqual(buildTrace(ticketWith(third, { student: [-12.3, -12.0, -13.8, -13.6, -15.0] })), buildTrace(third));
  // How far a number is from where it would round the other way, in parts of its last place.
  assert.deepEqual([margin(0.25, 1), margin(24.05, 1), margin(0.12345, 4), margin(41.9, 1), margin(0.0475, 4)].map((value) => Number(value.toFixed(6))), [0, 0, 0, 0.5, 0.5]);
  assert.equal(ROUND_APART, 0.002);
  assert.ok(Math.abs(margin(24.05005259, 1) - 0.0005259) < 1e-9);
});

test("each further input: its timeline is the lesson's, every caption is read at sixty characters a second or less and so are the widest the limits allow, and every text is on the canvas and clear of the others when a step rests", () => {
  const shape = (run) => run.timeline.beats.map((beat) => [beat.kind, beat.start, beat.duration]);
  for (const run of further()) {
    assert.deepEqual(shape(run), shape(lessonRun), run.label);
    for (const beat of run.timeline.beats) assert.ok(paceOf(beat) <= 60, `${run.label}: ${beat.kind} at ${paceOf(beat).toFixed(1)} characters a second`);
  }
  // Every caption filled with the longest names and numbers there are: five classes of eight letters, the
  // temperatures 1, 9 and 10, every percent and share 100.0, every pull seven characters, and a practice loss of
  // 999.9999, which the limits keep the loss under.
  const widest = structuredClone(alternateTraces[1]);
  widest.classes = ['abcdefgh', 'bcdefghi', 'cdefghij', 'defghijk', 'efghijkl'];
  widest.rows.forEach((row, index) => {
    Object.assign(row, { temperature: [1, 9, 10][index], teacher: ['100.0', '99.9', '99.8', '99.7', '99.6'], student: ['100.0', '99.9', '99.8', '99.7', '99.6'],
      shipped: { teacher: '10.0000', share: '100.0' }, scaled: { teacher: '10.0000', share: '100.0' } });
  });
  Object.assign(widest.practice, { batch: '999.9999', perEntry: '999.9999' });
  const speeds = buildTimeline(widest).beats.map((beat) => [beat.kind, beat.caption.length, Number(paceOf(beat).toFixed(1))]);
  assert.deepEqual(speeds, [['intro', 207, 49.3], ['soften', 148, 32.2], ['shipped', 176, 35.2], ['why', 144, 32.7], ['fixed', 187, 37.4], ['practice', 191, 41.5]]);
  // Every text whole on the canvas and clear of every other, at the moment each step comes to rest, for all three
  // tickets; a character of monospace is taken as 0.62 of the font's size.
  const boxOf = (item) => {
    const size = parseFloat(item.font);
    const width = item.text.length * 0.62 * size;
    const x0 = item.align === 'center' ? item.x - width / 2 : (item.align === 'right' ? item.x - width : item.x);
    return { x0, x1: x0 + width, y0: item.y - 0.78 * size, y1: item.y + 0.22 * size };
  };
  for (const run of [lessonRun, ...further()]) {
    for (const beat of run.timeline.beats) {
      const texts = drawnFor(run, beat.start + beat.duration - 1e-3).texts.filter((item) => item.alpha > 0);
      const boxes = texts.map(boxOf);
      boxes.forEach((box, index) => assert.ok(box.x0 >= 0 && box.x1 <= W - 8 && box.y0 >= 0 && box.y1 <= H, `${run.label}, ${beat.kind}: "${texts[index].text}" is on the canvas`));
      boxes.forEach((a, i) => boxes.slice(i + 1).forEach((b, j) => {
        assert.ok(a.x1 <= b.x0 || b.x1 <= a.x0 || a.y1 <= b.y0 || b.y1 <= a.y0, `${run.label}, ${beat.kind}: "${texts[i].text}" and "${texts[i + 1 + j].text}" are apart`);
      }));
    }
  }
});

test('each further input: every sampled moment is consistent, and the finished scene holds both sets of bars, both lines of pulls and the practice line', () => {
  for (const run of further()) {
    const count = run.trace.classes.length;
    const rows = run.trace.rows;
    let before = null;
    for (let t = 0; t <= run.timeline.duration; t += 0.2) {
      const at = run.scene(t);
      assert.ok(at.caption.length > 20, `caption at ${t}`);
      assert.deepEqual([at.teacher.length, at.student.length], [count, count]);
      for (const value of [...at.teacher, ...at.student]) assert.ok(value > 0 && value < 100, `${run.label} at ${t}`);
      near(at.teacher.reduce((sum, value) => sum + value, 0), 100, 0.05 * count + 1e-9);
      near(at.student.reduce((sum, value) => sum + value, 0), 100, 0.05 * count + 1e-9);
      const values = [at.classesShown / count, ...at.shipped.map((bar) => bar.alpha), at.shippedPulls, ...at.scaled.map((bar) => bar.alpha), at.scaledPulls, at.practice];
      for (const value of values) assert.ok(value >= 0 && value <= 1);
      if (before) values.forEach((value, index) => assert.ok(value >= before[index], `${run.label}: nothing is taken back at ${t}`));
      if (at.scaled.some((bar) => bar.alpha > 0)) assert.equal(at.shippedPulls, 1, `the repair follows the explanation at ${t}`);
      if (at.practice > 0) assert.equal(at.scaledPulls, 1, `at ${t}`);
      before = values;
    }
    const end = run.scene(run.timeline.duration);
    assert.equal(end.finished, true);
    assert.deepEqual([end.temperature, end.classesShown, end.label, end.alpha], [rows[2].temperature, count, run.data.label, 0.5]);
    assert.deepEqual(end.shipped.map((bar) => [bar.temperature, bar.shareText, bar.pull]), rows.map((row) => [row.temperature, row.shipped.share, row.shipped.teacher]));
    assert.deepEqual(end.scaled.map((bar) => [bar.temperature, bar.shareText, bar.pull]), rows.map((row) => [row.temperature, row.scaled.share, row.scaled.teacher]));
    assert.ok([...end.shipped, ...end.scaled].every((bar) => bar.alpha === 1));
    assert.deepEqual([end.shippedPulls, end.scaledPulls, end.practice], [1, 1, 1]);
    assert.deepEqual(end.practiceTrace, run.trace.practice);
  }
});

test('each further input: as each class appears its two bars grow out from the axis, the value riding the end of each bar, the label written in ink', () => {
  for (const run of further()) {
    const firsts = [];
    run.trace.classes.forEach((name, index) => {
      for (const [x, tint, key] of [[LEFT, COLOR.teacher, 'teacher'], [RIGHT, COLOR.student, 'student']]) {
        const widths = [];
        let first = null;
        for (const t of momentsIn(beatIn(run, 'intro'))) {
          const drawn = drawnFor(run, t);
          const bar = drawn.rects.find((item) => item.color === tint && within(item.x, x + DIST_BAR_X) && within(item.y, DIST_Y + index * DIST_ROW));
          if (!bar) continue;
          const value = drawn.texts.find((item) => item.text === `${run.trace.rows[0][key][index]}%` && within(item.y, DIST_Y + index * DIST_ROW + 11) && Math.abs(item.x - x) < 400);
          assert.ok(value && within(value.x, x + DIST_BAR_X + bar.w + 8), `${run.label}: ${name}'s ${key} value rides the end of its bar`);
          const written = drawn.texts.find((item) => item.text === name && within(item.x, x) && within(item.y, DIST_Y + index * DIST_ROW + 11));
          assert.ok(written && (written.color === COLOR.ink) === (index === run.trace.label), `${run.label}: ${name} is written in ink only if it is the label`);
          widths.push(bar.w);
          first ??= t;
        }
        rising(widths, `${run.label}: ${name}'s ${key} bar`);
        assert.ok(distinct(widths) >= 5 && within(widths[widths.length - 1], Number(run.trace.rows[0][key][index]) * DIST_SCALE, 1e-6), `${run.label}: ${name}'s ${key} bar is seen growing to ${run.trace.rows[0][key][index]}%`);
        if (key === 'teacher') firsts.push(first);
      }
    });
    rising(firsts, `${run.label}: the classes appear one after another`);
    assert.equal(new Set(firsts).size, run.trace.classes.length);
  }
});

test("each further input: as the temperature rises the bar of the teacher's first choice is seen shrinking, its value riding its end, through each of the three temperatures", () => {
  for (const run of further()) {
    const rows = run.trace.rows;
    const top = topOf(rows[0].teacher);
    const soften = beatIn(run, 'soften');
    const widths = [];
    const seen = [];
    for (const t of momentsIn(soften)) {
      const at = run.scene(t);
      const drawn = drawnFor(run, t);
      const bar = drawn.rects.find((item) => item.color === COLOR.teacher && within(item.x, LEFT + DIST_BAR_X) && within(item.y, DIST_Y + top * DIST_ROW));
      const value = drawn.texts.find((item) => item.text === `${at.teacher[top].toFixed(1)}%` && within(item.y, DIST_Y + top * DIST_ROW + 11) && item.x < RIGHT);
      assert.ok(bar && value && within(value.x, LEFT + DIST_BAR_X + bar.w + 8), `${run.label}: the value rides the end of the bar at ${t}`);
      widths.push(bar.w);
      if (seen[seen.length - 1] !== at.temperature) seen.push(at.temperature);
      assert.ok(at.shipped.every((each) => each.alpha === 0), 'the shares wait for their own step');
    }
    rising(widths.map((w) => -w), `${run.label}: the teacher's first bar`);
    assert.ok(distinct(widths) >= 10 && within(widths[0], Number(rows[0].teacher[top]) * DIST_SCALE, 1e-6) && within(widths[widths.length - 1], Number(rows[2].teacher[top]) * DIST_SCALE, 1e-6),
      `${run.label}: it is seen shrinking from ${rows[0].teacher[top]}% to ${rows[2].teacher[top]}%`);
    assert.deepEqual(seen, rows.map((row) => row.temperature), `${run.label}: the temperature on show goes through all three`);
    const settled = (at) => [at.temperature, at.teacher.map((value) => value.toFixed(1)), at.student.map((value) => value.toFixed(1))];
    assert.deepEqual(settled(run.scene(soften.start + 2.1)), [rows[1].temperature, rows[1].teacher, rows[1].student], `${run.label}: it rests at the middle temperature on the way`);
    assert.deepEqual(settled(run.scene(soften.start + soften.duration - 0.2)), [rows[2].temperature, rows[2].teacher, rows[2].student]);
  }
});

test("each further input: each share bar sweeps out from the left with the teacher's part in proportion all the way, its share riding the end, one temperature at a time: as shipped, then with the factor", () => {
  for (const run of further()) {
    for (const [kind, key, x, color] of [['shipped', 'shipped', LEFT, COLOR.amber], ['fixed', 'scaled', RIGHT, COLOR.green]]) {
      const firsts = [];
      run.trace.rows.forEach((row, index) => {
        const y = SHARE_Y + index * SHARE_ROW;
        const share = Number(row[key].share);
        const totals = [];
        let first = null;
        for (const t of momentsIn(beatIn(run, kind))) {
          const drawn = drawnFor(run, t);
          const labelPart = drawn.rects.find((item) => item.color === COLOR.label && within(item.x, x + SHARE_BAR_X) && within(item.y, y));
          const teacherPart = drawn.rects.find((item) => item.color === color && within(item.y, y) && item.x > x);
          if (!labelPart) continue;
          assert.ok(within(teacherPart.x, labelPart.x + labelPart.w, 1e-9), "the teacher's part follows the label's");
          const total = labelPart.w + teacherPart.w;
          if (total > 1e-6) assert.ok(within(teacherPart.w / total, share / 100, 1e-9), `${run.label}: the teacher's part is ${share}% of the bar all the way`);
          const text = drawn.texts.find((item) => item.text === `${row[key].share}%` && within(item.y, y + 12) && item.color === color);
          assert.ok(text && within(text.x, x + SHARE_BAR_X + total + 10, 1e-6), `${run.label}: the share rides the end of the bar`);
          const tag = drawn.texts.find((item) => item.text === `T = ${row.temperature}` && within(item.x, x) && within(item.y, y + 12));
          assert.ok(tag, `${run.label}: the bar is marked with its temperature`);
          totals.push(total);
          first ??= t;
        }
        rising(totals, `${run.label}: the ${kind} bar at T = ${row.temperature}`);
        assert.ok(distinct(totals) >= 5 && within(totals[totals.length - 1], SHARE_W, 1e-6), `${run.label}: the ${kind} bar at T = ${row.temperature} is seen sweeping out`);
        firsts.push(first);
      });
      rising(firsts, `${run.label}: the ${kind} bars come one temperature at a time`);
      assert.equal(new Set(firsts).size, run.trace.rows.length);
    }
    const shipped = beatIn(run, 'shipped');
    assert.ok(run.scene(shipped.start + shipped.duration - 0.01).scaled.every((bar) => bar.alpha === 0), 'the repair waits for its own step');
  }
});

test('each further input: the heading, the titles, the lines of pulls and the practice line drop into place, each line saying what its ticket gives', () => {
  for (const run of further()) {
    const { rows, practice } = run.trace;
    for (const [kind, finder] of [
      ['shipped', (item) => item.text === `who pulls on the student: the label, and the teacher (alpha ${run.data.alpha})`],
      ['shipped', (item) => item.text === 'what shipped: the soft loss as it is'],
      ['why', (item) => item.text === `the teacher's pull: ${rows.map((row) => row.shipped.teacher).join(', ')}` && item.color === COLOR.amber],
      ['fixed', (item) => item.text === 'this lesson: the soft loss times T squared'],
      ['fixed', (item) => item.text === `the teacher's pull: ${rows.map((row) => row.scaled.teacher).join(', ')}` && item.color === COLOR.green],
      ['practice', (item) => item.text === `practice: a batch is averaged over its ${practice.examples} examples, not its ${practice.examples * run.data.classes.length} entries: ${practice.batch}, not ${practice.perEntry}`]]) {
      const ys = [];
      for (const t of momentsIn(beatIn(run, kind))) { const item = drawnFor(run, t).texts.find((each) => each.alpha > 0 && finder(each)); if (item) ys.push(item.y); }
      rising(ys, `${run.label}: ${kind}`);
      assert.ok(distinct(ys) >= 5 && within(ys[ys.length - 1] - ys[0], DROP, 0.5), `${run.label}: a line of the ${kind} step drops ${DROP} pixels into place`);
    }
    const end = drawnFor(run, run.timeline.duration);
    for (const title of [`the teacher at T = ${rows[2].temperature}`, `the student at T = ${rows[2].temperature}`]) assert.ok(end.texts.some((item) => item.text === title), `${run.label}: ${title}`);
  }
});
