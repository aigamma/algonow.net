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
