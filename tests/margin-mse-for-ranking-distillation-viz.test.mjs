// The lesson animation must replay the real losses: its trace is compared
// with the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import { near as close, micro, frame, momentsOf } from './helpers/lesson-motion.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, scoreMse, marginMse, marginErrors, pairsInOrder, worstPair, W, H, COLUMN_X, SCALE_W, ROW_Y, ROW_PITCH, GHOST, lowOf } from '../scenarios/margin-mse-for-ranking-distillation/visuals/marginModel.js';

const read = (relative) => JSON.parse(fs.readFileSync(new URL(relative, import.meta.url), 'utf8'));
const data = read('../scenarios/margin-mse-for-ranking-distillation/python/fixtures/pairs.json');
const expected = read('../scenarios/margin-mse-for-ranking-distillation/python/fixtures/expected-trace.json');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind, label) => timeline.beats.find((beat) => beat.kind === kind && (label === undefined || beat.label === label));
const near = (actual, wanted, message) => assert.ok(Math.abs(actual - wanted) < 1e-9, `${message ?? 'value'}: ${actual} is not ${wanted}`);

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  near(scoreMse(data.teacher, data.a), 25, 'score mse of student a');
  near(scoreMse(data.teacher, data.b), 0.0375, 'score mse of student b');
  near(marginMse(data.teacher, data.a), 0, 'margin mse of student a');
  near(marginMse(data.teacher, data.b), 0.15, 'margin mse of student b');
  assert.equal(scoreMse(data.teacher, data.teacher), 0);
  assert.equal(marginMse(data.teacher, data.teacher), 0);
  near(scoreMse([[1, 0]], [[0, 0]]), 0.5, 'one score off by one, averaged over two scores');
  near(marginMse([[1, 0]], [[0, 0]]), 1, 'a margin of 0 against a margin of 1');
  assert.deepEqual([pairsInOrder(data.teacher), pairsInOrder(data.a), pairsInOrder(data.b)], [4, 4, 2]);
  assert.equal(pairsInOrder([[0.5, 0.5], [0.4, 0.6], [0.6, 0.4]]), 1, 'a tie and a reversed pair do not count');
  marginErrors(data.teacher, data.b).forEach((error, index) => near(error, [0.36, 0.04, 0.16, 0.04][index], `pair ${index + 1}`));
  assert.equal(worstPair(data.teacher, data.b).number, 1);
  assert.equal(worstPair([...data.teacher].reverse(), [...data.b].reverse()).number, 4);
  assert.deepEqual(worstPair([[1, 0], [1, 0]], [[0, 0], [0, 0]]), { number: 1, error: 1 }, 'a tie keeps the earlier pair');
  for (const loss of [scoreMse, marginMse]) {
    assert.throws(() => loss([], []), /no pairs to score/);
    assert.throws(() => loss(data.teacher, data.a.slice(0, 3)), /zip\(\) argument 2 is shorter than argument 1/);
    assert.throws(() => loss(data.teacher.slice(0, 3), data.a), /zip\(\) argument 2 is longer than argument 1/);
  }
  assert.equal(data.teacher.length, 4, 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, a little under half a minute in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['intro', 'student', 'losses', 'student', 'losses', 'verdict', 'practice']);
  assert.deepEqual(timeline.beats.filter((beat) => beat.label).map((beat) => beat.label), ['a', 'a', 'b', 'b']);
});

test('captions state the measured numbers', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['4 queries. For each one the teacher scores a relevant passage and another one',
    'the gap between the two scores is the margin: 0.60, 0.30, 0.60, 0.20',
    'Student a scores on another scale, 5 higher everywhere, and keeps every gap: 0.60, 0.30, 0.60, 0.20. It ranks 4 of 4 pairs',
    'Every one is off by 5, so its value is 25.0000. The margin loss compares gaps, and its value is 0.0000',
    "Student b stays on the teacher's scale, but its gaps nearly vanish: 0.00, 0.10, 0.20, 0.00. It ranks 2 of 4 pairs",
    "None of its scores is more than 0.30 from the teacher's, so the loss that shipped is only 0.0375. Its margin loss is 0.1500",
    'Training on the loss that shipped prefers student b, 0.0375 against 25.0000, although it ranks 2 pairs where student a ranks 4. The margin loss prefers student a',
    'Practice variation: which pair costs the most? For student b it is pair 1, with 0.3600 of the 0.6000 total']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('the columns fill one pair at a time, in the order teacher, student a, student b', () => {
  let previous = [0, 0, 0];
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const rows = scene(t).columns.map((column) => column.rows);
    rows.forEach((count, index) => assert.ok(count >= previous[index] && count - previous[index] <= 1, `column ${index} at ${t}`));
    assert.ok(rows[0] >= rows[1] && rows[1] >= rows[2], `a later column never leads at ${t}`);
    if (rows[1] > 0) assert.equal(rows[0], 4, 'student a starts after the teacher is complete');
    if (rows[2] > 0) assert.equal(rows[1], 4, 'student b starts after student a is complete');
    previous = rows;
  }
  assert.deepEqual(previous, [4, 4, 4]);
  assert.deepEqual(scene(beatOf('intro').start + 0.2).columns.map((column) => column.rows), [0, 0, 0]);
  assert.deepEqual(scene(beatOf('student', 'a').start - 0.01).columns.map((column) => column.rows), [4, 0, 0]);
  assert.deepEqual(scene(beatOf('student', 'b').start - 0.01).columns.map((column) => column.rows), [4, 4, 0]);
  assert.deepEqual(scene(0).columns.map((column) => [column.key, column.name]), [['teacher', 'teacher'], ['a', 'student a'], ['b', 'student b']]);
});

test("each student's count and losses appear only after its last pair, the loss that shipped first", () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const [teacher, ...students] = scene(t).columns;
    assert.deepEqual([teacher.inOrderAlpha, teacher.scoreAlpha, teacher.marginAlpha], [0, 0, 0], 'the teacher has no loss');
    for (const column of students) {
      if (column.inOrderAlpha > 0) assert.equal(column.rows, 4, `${column.key} at ${t}`);
      if (column.scoreAlpha > 0) assert.equal(column.inOrderAlpha, 1, `${column.key} at ${t}`);
      if (column.marginAlpha > 0) assert.equal(column.scoreAlpha, 1, `${column.key} at ${t}`);
    }
  }
  const lossesA = beatOf('losses', 'a');
  const before = scene(lossesA.start + 0.2).columns[1];
  assert.deepEqual([before.inOrderAlpha, before.scoreAlpha, before.marginAlpha], [1, 0, 0]);
  const middle = scene(lossesA.start + 1.2).columns[1];
  assert.deepEqual([middle.scoreAlpha, middle.marginAlpha], [1, 0]);
  const after = scene(lossesA.start + lossesA.duration - 0.01);
  assert.deepEqual([after.columns[1].scoreAlpha, after.columns[1].marginAlpha], [1, 1]);
  assert.deepEqual([after.columns[2].rows, after.columns[2].scoreAlpha], [0, 0], 'student b has not started');
  assert.deepEqual([after.columns[1].scoreMse, after.columns[1].marginMse, after.columns[1].inOrder], [25, 0, 4]);
});

test('the verdict and the practice box appear only in their own steps, and the step in focus is named', () => {
  const verdict = beatOf('verdict');
  const practice = beatOf('practice');
  for (let t = 0; t < verdict.start; t += 0.1) assert.deepEqual([scene(t).verdict, scene(t).practice], [0, 0], `at ${t}`);
  assert.equal(scene(verdict.start + 0.3).verdict, 0);
  assert.equal(scene(verdict.start + 2).verdict, 1);
  for (let t = verdict.start; t < practice.start; t += 0.1) assert.equal(scene(t).practice, 0, `at ${t}`);
  assert.equal(scene(practice.start + 0.3).practice, 0);
  assert.equal(scene(practice.start + 2).practice, 1);
  assert.equal(scene(1).focus, null);
  assert.equal(scene(beatOf('student', 'a').start + 1).focus, 'a');
  assert.equal(scene(beatOf('losses', 'a').start + 1).focus, 'a');
  assert.equal(scene(beatOf('student', 'b').start + 1).focus, 'b');
  assert.equal(scene(beatOf('losses', 'b').start + 1).focus, 'b');
  assert.equal(scene(verdict.start + 1).focus, null);
});

test('the final scene holds all three columns, both losses for both students, and the practice line', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual([end.verdict, end.practice, end.worst, end.worstError], [1, 1, 1, 0.36]);
  assert.deepEqual(end.columns.map((column) => column.rows), [4, 4, 4]);
  assert.deepEqual(end.columns.map((column) => column.margins), [[0.6, 0.3, 0.6, 0.2], [0.6, 0.3, 0.6, 0.2], [0, 0.1, 0.2, 0]]);
  assert.deepEqual(end.columns.slice(1).map((column) => [column.inOrder, column.scoreMse, column.marginMse]), [[4, 25, 0], [2, 0.0375, 0.15]]);
  assert.deepEqual(end.columns.slice(1).map((column) => [column.inOrderAlpha, column.scoreAlpha, column.marginAlpha]), [[1, 1, 1], [1, 1, 1]]);
  assert.deepEqual(end.columns[1].pairs, data.a);
});

test('every sampled moment is consistent: three columns, four pairs each, values in range', () => {
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const at = scene(t);
    assert.ok(at.caption.length > 20, `caption at ${t}`);
    assert.equal(at.columns.length, 3);
    for (const column of at.columns) {
      assert.equal(column.pairs.length, 4);
      assert.ok(column.rows >= 0 && column.rows <= 4);
      for (const value of [column.inOrderAlpha, column.scoreAlpha, column.marginAlpha]) assert.ok(value >= 0 && value <= 1);
    }
    for (const value of [at.verdict, at.practice]) assert.ok(value >= 0 && value <= 1);
    if (at.verdict > 0) assert.deepEqual(at.columns.slice(1).map((column) => column.marginAlpha), [1, 1], 'the verdict follows both losses');
    if (at.practice > 0) assert.equal(at.verdict, 1, 'the practice line follows the verdict');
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
  for (const needed of ['fillRect', 'fillText', 'strokeRect', 'arc', 'stroke']) assert.ok(calls.has(needed), needed);
});

// ---------------------------------------------------------------- the motion
// Each pair's points slide out from the start of the scale to their scores, with the margin growing between them;
// when a student's losses are told, the teacher's margin of each pair slides across onto the student's row and ends
// where the student's relevant passage stands, so the two lengths can be compared; the practice box grows.
const drawnAt = (seconds) => frame(W, H, scene, drawScene, seconds);
const END = scene(timeline.duration);
const xIn = (column, place, score) => COLUMN_X[place] + (score - lowOf(column)) * SCALE_W;

test('each pair\'s points slide out from the start of the scale to their scores, the margin growing between them', () => {
  END.columns.forEach((column, place) => {
    const kind = place === 0 ? ['intro'] : ['student', column.key];
    const beat = timeline.beats.find((item) => item.kind === kind[0] && (kind[1] === undefined || item.label === kind[1]));
    let seen = 0;
    for (let local = 0; local <= beat.duration; local += 0.05) {
      const drawn = drawnAt(beat.start + local);
      column.pairs.forEach(([pos], index) => {
        const y = ROW_Y + index * ROW_PITCH;
        const dot = drawn.paths.find((path) => path.kind === 'fill' && path.color === '#e9edf6' && close(path.box[2] - path.box[0], 10) && close((path.box[1] + path.box[3]) / 2, y) && path.box[0] >= COLUMN_X[place] - 6 && path.box[2] <= COLUMN_X[place] + SCALE_W + 6);
        if (!dot) return;
        const x = (dot.box[0] + dot.box[2]) / 2;
        assert.ok(x >= COLUMN_X[place] - 1e-6 && x <= xIn(column, place, pos) + 1e-6, `the relevant passage of pair ${index + 1} of ${column.key} keeps between the start and its score`);
        if (x < xIn(column, place, pos) - 1) seen += 1;
      });
    }
    assert.ok(seen > 0, `${column.key}: a pair is seen sliding out`);
  });
});

test('the teacher\'s margin of each pair slides onto each student\'s row and ends at the student\'s relevant passage', () => {
  const teacher = END.columns[0];
  for (const place of [1, 2]) {
    const column = END.columns[place];
    const end = drawnAt(timeline.duration).strokes.filter((entry) => entry.color === GHOST && entry.y < 400);
    column.pairs.forEach(([pos], index) => {
      const [tPos, tNeg] = teacher.pairs[index];
      const y = ROW_Y + index * ROW_PITCH - 5.5;
      const ghost = end.find((entry) => close(entry.y, y) && close(entry.x + entry.w, xIn(column, place, pos) + 0.5, 1e-6));
      assert.ok(ghost && close(ghost.w, (tPos - tNeg) * SCALE_W, 1e-6), `pair ${index + 1} of ${column.key}: the teacher's margin ends at the student's relevant passage`);
    });
    const losses = timeline.beats.find((item) => item.kind === 'losses' && item.label === column.key);
    let moving = 0;
    for (let local = 0; local <= losses.duration; local += 0.05) for (const entry of drawnAt(losses.start + local).strokes.filter((item) => item.color === GHOST && item.y < 400 && item.x > COLUMN_X[0] + 1 && item.x < COLUMN_X[place] - 20)) moving += 1;
    assert.ok(moving > 3, `the teacher's margins are seen on their way to ${column.key}`);
  }
  assert.deepEqual(END.columns[1].margins, teacher.margins, 'student a keeps every margin of the teacher: its outlines fit its bars');
  assert.ok(END.columns[2].margins.every((margin, index) => margin < teacher.margins[index]), 'student b keeps none: every outline is longer than its bar');
});

test('the practice box grows around the pair that costs student b the most', () => {
  const boxes = (t) => drawnAt(t).strokes.filter((entry) => entry.color === '#f0b94b' && entry.y < 400).map((entry) => [micro(entry.x + entry.w / 2), micro(entry.y + entry.h / 2), micro(entry.w)]);
  const y = ROW_Y + (END.worst - 1) * ROW_PITCH;
  assert.deepEqual(boxes(timeline.duration), [[micro(COLUMN_X[2] - 8.5 + (SCALE_W + 62) / 2), micro(y - 14.5 + 14), SCALE_W + 62]]);
  const practice = beatOf('practice');
  assert.ok(momentsOf(timeline, 'practice').some((t) => boxes(t).some(([, , w]) => w > 0 && w < SCALE_W + 62)), 'it is seen growing');
  assert.ok(practice);
});

// ------------------------------------------------------------------ further inputs
// After each rest the figure scores two further sets of pairs, each traced by the Python solution in
// alternate-traces.json: three queries where student a sits 3 lower, on the scale from -3 to -2, and student b ranks
// one pair and reverses the third, which costs it the most; then four queries where student a sits 2.5 higher, half a
// scale to the left of the teacher's points, and student b ranks no pair at all, the last costing it the most. Each
// must replay its stored trace; its captions must say what its pairs give; its points, outlines, box and readouts must
// move and stand as the lesson's do, at its own places; and every text must stay on the canvas and apart from the others.
import { refuse, EM } from '../scenarios/margin-mse-for-ranking-distillation/visuals/marginModel.js';

const alternateTraces = read('../scenarios/margin-mse-for-ranking-distillation/python/fixtures/alternate-traces.json');
// A further input the model refuses fails the further tests one by one and leaves the lesson's own to run.
const runOf = (input, label, stored) => {
  try {
    const own = buildTrace(input);
    return { label, data: input, stored, trace: own, timeline: buildTimeline(own) };
  } catch (error) {
    const empty = { pairs: [], margins: [], inOrder: 0 };
    return { label, data: input, stored, error, trace: { teacher: empty, a: empty, b: empty, practice: { errors: [], worst: 0, worstError: 0 } }, timeline: { beats: [], markers: [], duration: 0 } };
  }
};
const alternates = read('../scenarios/margin-mse-for-ranking-distillation/python/fixtures/alternate-inputs.json')
  .map((input, index) => runOf(input, `input ${index + 2}`, alternateTraces[index]));
const lessonRun = { label: 'the lesson', data, stored: expected, trace, timeline };
const everyRun = [lessonRun, ...alternates];
const sceneFor = (run, seconds) => sceneAt(run.timeline, run.trace, run.data, seconds);
const drawnFor = (run, seconds) => frame(W, H, (at) => sceneFor(run, at), drawScene, seconds);
const beatIn = (run, kind, label) => run.timeline.beats.find((beat) => beat.kind === kind && (label === undefined || beat.label === label));
const COLOUR = { ink: '#e9edf6', dim: '#9aa5bd', green: '#62d98a', red: '#e2606c', amber: '#f0b94b' };
const xFor = (side, place, score) => COLUMN_X[place] + (score - lowOf(side)) * SCALE_W;
const rowY = (index) => ROW_Y + index * ROW_PITCH;
const READOUT = ROW_Y + 4 * ROW_PITCH + 14;
const MARGIN_RIGHT = (place) => COLUMN_X[place] + SCALE_W + 46;
// The captions an input's pairs give, written again from the pairs alone in whole tenths, without the model's trace or
// timeline: margins and differences as tenths, the losses as sums of squared tenths over their counts, the worst pair
// by the largest squared margin error, the earliest on a tie.
const captionsFrom = (input) => {
  const [t, a, b] = ['teacher', 'a', 'b'].map((key) => input[key].map((pair) => pair.map((score) => Math.round(score * 10))));
  const n = t.length;
  const asTenths = (k) => `${k < 0 ? '-' : ''}${Math.floor(Math.abs(k) / 10)}.${Math.abs(k) % 10}0`;
  const four = (k) => `${Math.floor(k / 10000)}.${String(k % 10000).padStart(4, '0')}`;     // k ten-thousandths
  const margins = (pairs) => pairs.map(([pos, neg]) => asTenths(pos - neg)).join(', ');
  const ranked = (pairs) => pairs.filter(([pos, neg]) => pos > neg).length;
  const shift = a[0][0] - t[0][0];
  const by = shift % 10 === 0 ? String(Math.abs(shift) / 10) : `${Math.floor(Math.abs(shift) / 10)}.${Math.abs(shift) % 10}`;
  const squares = (pairs) => pairs.reduce((sum, [pos, neg], i) => sum + (pos - t[i][0]) ** 2 + (neg - t[i][1]) ** 2, 0);
  const errors = b.map(([pos, neg], i) => ((pos - neg) - (t[i][0] - t[i][1])) ** 2);
  const total = errors.reduce((sum, error) => sum + error, 0);
  const worst = errors.indexOf(Math.max(...errors));
  const loss = (hundredths, count) => four(Math.round((100 * hundredths) / count));      // no drawable input sits on a tie
  const largest = Math.max(...b.flatMap(([pos, neg], i) => [Math.abs(pos - t[i][0]), Math.abs(neg - t[i][1])]));
  const [aScore, bScore, aMargin, bMargin] = [loss(squares(a), 2 * n), loss(squares(b), 2 * n), loss(0, n), loss(total, n)];
  return [
    `${n} queries. For each one the teacher scores a relevant passage and another one, and the gap between the two scores is the margin: ${margins(t)}.`,
    `Student a scores on another scale, ${by} ${shift > 0 ? 'higher' : 'lower'} everywhere, and keeps every gap: ${margins(a)}. It ranks ${ranked(a)} of ${n} pairs.`,
    `The loss that shipped compares scores. Every one is off by ${by}, so its value is ${aScore}. The margin loss compares gaps, and its value is ${aMargin}.`,
    `Student b stays on the teacher's scale, but its gaps nearly vanish: ${margins(b)}. It ranks ${ranked(b)} of ${n} pairs.`,
    `None of its scores is more than ${asTenths(largest)} from the teacher's, so the loss that shipped is only ${bScore}. Its margin loss is ${bMargin}.`,
    `Training on the loss that shipped prefers student b, ${bScore} against ${aScore}, although it ranks ${ranked(b)} ${ranked(b) === 1 ? 'pair' : 'pairs'} where student a ranks ${ranked(a)}. The margin loss prefers student a.`,
    `Practice variation: which pair costs the most? For student b it is pair ${worst + 1}, with ${four(100 * errors[worst])} of the ${four(100 * total)} total.`,
  ];
};
const refusal = (input) => { try { buildTrace(input); return null; } catch (error) { return error.message; } };
const because = (why) => `this input cannot be drawn truthfully: ${why}`;
const throws = (input, why, what) => assert.equal(refusal(input), because(why), what);
const fits = (input, what) => assert.equal(refusal(input), null, what);
const edit = (input, change) => { const out = structuredClone(input); change(out); return out; };
const tracedRefusal = (input, change) => {
  const edited = structuredClone(buildTrace(input));
  change(edited);
  try { refuse(edited); return null; } catch (error) { return error.message; }
};
const tracedThrows = (input, change, why, what) => assert.equal(tracedRefusal(input, change), because(why), what);
const tracedFits = (input, change, what) => assert.equal(tracedRefusal(input, change), null, what);
const shiftedBy = (by) => (input) => { input.a = input.teacher.map((pair) => pair.map((score) => Number((score + by).toFixed(1)))); };
const gapOf = (pair, value) => (edited) => { edited.teacher.margins[pair] = value; edited.a.margins[pair] = value; };
const lifted = (by) => (edited) => { for (const key of ['teacher', 'b']) edited[key].pairs = edited[key].pairs.map((pair) => pair.map((score) => Number((score + by).toFixed(1)))); };
// The lesson's own captions as published before the further inputs.
const PUBLISHED = [
  "4 queries. For each one the teacher scores a relevant passage and another one, and the gap between the two scores is the margin: 0.60, 0.30, 0.60, 0.20.",
  "Student a scores on another scale, 5 higher everywhere, and keeps every gap: 0.60, 0.30, 0.60, 0.20. It ranks 4 of 4 pairs.",
  "The loss that shipped compares scores. Every one is off by 5, so its value is 25.0000. The margin loss compares gaps, and its value is 0.0000.",
  "Student b stays on the teacher's scale, but its gaps nearly vanish: 0.00, 0.10, 0.20, 0.00. It ranks 2 of 4 pairs.",
  "None of its scores is more than 0.30 from the teacher's, so the loss that shipped is only 0.0375. Its margin loss is 0.1500.",
  "Training on the loss that shipped prefers student b, 0.0375 against 25.0000, although it ranks 2 pairs where student a ranks 4. The margin loss prefers student a.",
  "Practice variation: which pair costs the most? For student b it is pair 1, with 0.3600 of the 0.6000 total.",
];

test('the further inputs replay what the Python solution does, and their captions say what each input shows', () => {
  assert.equal(alternates.length, 2);
  for (const run of alternates) {
    assert.equal(run.error, undefined, `${run.label} is drawn`);
    assert.deepEqual(run.trace, run.stored, `${run.label}: the trace the lesson's Python wrote`);
  }
  for (const run of everyRun) assert.deepEqual(run.timeline.beats.map((beat) => beat.caption), captionsFrom(run.data), `${run.label}: the captions its pairs give`);
  assert.deepEqual(alternates.map((run) => run.timeline.beats.map((beat) => beat.caption)), [[
    '3 queries. For each one the teacher scores a relevant passage and another one, and the gap between the two scores is the margin: 0.50, 0.30, 0.60.',
    'Student a scores on another scale, 3 lower everywhere, and keeps every gap: 0.50, 0.30, 0.60. It ranks 3 of 3 pairs.',
    'The loss that shipped compares scores. Every one is off by 3, so its value is 9.0000. The margin loss compares gaps, and its value is 0.0000.',
    "Student b stays on the teacher's scale, but its gaps nearly vanish: 0.00, 0.10, -0.10. It ranks 1 of 3 pairs.",
    "None of its scores is more than 0.40 from the teacher's, so the loss that shipped is only 0.0667. Its margin loss is 0.2600.",
    'Training on the loss that shipped prefers student b, 0.0667 against 9.0000, although it ranks 1 pair where student a ranks 3. The margin loss prefers student a.',
    'Practice variation: which pair costs the most? For student b it is pair 3, with 0.4900 of the 0.7800 total.',
  ], [
    '4 queries. For each one the teacher scores a relevant passage and another one, and the gap between the two scores is the margin: 0.30, 0.20, 0.30, 0.50.',
    'Student a scores on another scale, 2.5 higher everywhere, and keeps every gap: 0.30, 0.20, 0.30, 0.50. It ranks 4 of 4 pairs.',
    'The loss that shipped compares scores. Every one is off by 2.5, so its value is 6.2500. The margin loss compares gaps, and its value is 0.0000.',
    "Student b stays on the teacher's scale, but its gaps nearly vanish: 0.00, 0.00, -0.10, 0.00. It ranks 0 of 4 pairs.",
    "None of its scores is more than 0.40 from the teacher's, so the loss that shipped is only 0.0425. Its margin loss is 0.1350.",
    'Training on the loss that shipped prefers student b, 0.0425 against 6.2500, although it ranks 0 pairs where student a ranks 4. The margin loss prefers student a.',
    'Practice variation: which pair costs the most? For student b it is pair 4, with 0.2500 of the 0.5400 total.',
  ]]);
});

test("the lesson's own captions are word for word the ones it published before the further inputs", () => {
  assert.deepEqual(timeline.beats.map((beat) => beat.caption), PUBLISHED);
});

test("the further inputs differ from the lesson's own wherever a caption or a picture could slide back to it", () => {
  const shiftOf = (run) => Number((run.data.a[0][0] - run.data.teacher[0][0]).toFixed(6));
  assert.deepEqual(everyRun.map((run) => run.data.teacher.length), [4, 3, 4], 'three queries, then four');
  assert.deepEqual(everyRun.map(shiftOf), [5, -3, 2.5], 'a shift up, down, and by a fraction');
  assert.deepEqual(everyRun.map((run) => lowOf(run.trace.a)), [5, -3, 3]);
  assert.deepEqual(everyRun.map((run) => run.trace.b.inOrder), [2, 1, 0], 'two pairs ranked, one, none');
  assert.deepEqual(everyRun.map((run) => run.trace.practice.worst), [1, 3, 4]);
  assert.deepEqual(everyRun.map((run) => run.trace.b.margins.filter((margin) => margin < 0).length), [0, 1, 1], 'each further student b reverses a pair');
  for (const key of ['scoreMse', 'marginMse']) assert.equal(new Set(everyRun.map((run) => run.trace.b[key])).size, 3, key);
  assert.equal(new Set(everyRun.map((run) => run.trace.practice.worstError)).size, 3);
  // The largest difference the losses caption names comes from the other passage in input 2 and from the relevant
  // passage in input 3, so a caption that reads one side alone is wrong on one of them.
  const sideOf = (run, place) => Math.max(...run.data.b.map((pair, index) => Math.abs(pair[place] - run.data.teacher[index][place]))).toFixed(2);
  assert.deepEqual(everyRun.map((run) => [sideOf(run, 0), sideOf(run, 1)]), [['0.30', '0.30'], ['0.30', '0.40'], ['0.40', '0.20']]);
});

test("each further input: its timeline is the lesson's, seven steps at the same pace, and every caption reads at sixty characters a second or less", () => {
  for (const run of alternates) {
    assert.deepEqual(run.timeline.beats.map((beat) => [beat.kind, beat.label, beat.duration]), timeline.beats.map((beat) => [beat.kind, beat.label, beat.duration]), run.label);
    assert.equal(run.timeline.duration, timeline.duration);
  }
  for (const run of everyRun) for (const beat of run.timeline.beats) assert.ok(beat.caption.length / beat.duration <= 60, `${run.label} ${beat.kind}: ${beat.caption.length} characters in ${beat.duration} s`);
});

test('each further input: refuse() turns away what the figure cannot draw or its captions cannot state, and draws what just fits', () => {
  const [second, third] = alternates.map((run) => run.data);
  fits(data, 'the lesson');
  fits(second, 'input 2');
  fits(third, 'input 3');
  throws(edit(second, (input) => { for (const key of ['teacher', 'a', 'b']) input[key].splice(1, 1); }), '2 pairs; the figure has room for 4 rows above its readouts, and fewer than 3 move for less than six seconds', 'two pairs move for 5.3 seconds');
  throws(edit(third, (input) => { input.teacher.push([0.8, 0.5]); input.a.push([3.3, 3]); input.b.push([0.7, 0.7]); }), '5 pairs; the figure has room for 4 rows above its readouts, and fewer than 3 move for less than six seconds');
  tracedFits(second, (edited) => { edited.teacher.pairs[0][1] = 0.2; });
  tracedThrows(second, (edited) => { edited.teacher.pairs[0][1] = 0.15; }, 'the teacher gives a score of 0.15, not a whole number of tenths');
  tracedFits(second, (edited) => { edited.b.pairs[2][1] = 1; });
  tracedThrows(second, (edited) => { edited.b.pairs[2][1] = 1.1; }, "student b's scores run from 0.3 to 1.1, more than the one unit its scale shows");
  tracedFits(second, gapOf(0, 0.1));
  tracedThrows(second, gapOf(0, 0), 'the teacher does not rank pair 1; the captions take its order as the truth');
  tracedThrows(second, (edited) => { edited.a.margins[1] = 0.4; }, 'student a changes the gap of pair 2; the caption says it keeps every gap');
  tracedThrows(second, (edited) => { edited.a.pairs[0][0] = -2.3; }, 'student a is not one shift away from the teacher; the captions name one shift');
  fits(edit(third, shiftedBy(0.5)), '0.5 higher is another scale, from 1 to 2');
  tracedThrows(third, (edited) => { edited.a.pairs = structuredClone(edited.teacher.pairs); }, "student a's scores sit on the teacher's scale; the caption says another scale");
  tracedThrows(second, (edited) => { edited.b.pairs = edited.b.pairs.map((pair) => pair.map((score) => Number((score - 1).toFixed(1)))); }, "student b's scores sit on the scale from -1 to 0; the caption says it stays on the teacher's");
  tracedFits(second, (edited) => { edited.b.margins[2] = -0.2; }, 'a third of 0.60');
  tracedThrows(second, (edited) => { edited.b.margins[2] = -0.3; }, "student b keeps more than a third of the teacher's gap in pair 3; the caption says its gaps nearly vanish");
  tracedThrows(second, (edited) => { edited.b.margins[1] = 0.2; }, "student b keeps more than a third of the teacher's gap in pair 2; the caption says its gaps nearly vanish", '0.10 is already a third of 0.30');
  tracedFits(second, (edited) => { edited.b.inOrder = 2; });
  tracedThrows(second, (edited) => { edited.b.inOrder = 3; }, 'student b ranks 3 of 3 pairs; the verdict says it ranks fewer than student a');
  tracedFits(second, (edited) => { edited.b.scoreMse = 8.9999; });
  tracedThrows(second, (edited) => { edited.b.scoreMse = 9; }, 'the loss that shipped does not prefer student b; the verdict says it does');
  tracedFits(second, (edited) => { edited.b.scoreMse = 0.066651; });
  tracedThrows(second, (edited) => { edited.b.scoreMse = 0.06665; }, "student b's loss that shipped, 0.06665, sits on a rounding tie at four decimals");
  tracedFits(second, (edited) => { edited.practice.errors[0] = 0.48; });
  tracedThrows(second, (edited) => { edited.practice.errors[0] = 0.49; }, 'pairs 1 and 3 cost student b the same; the practice names one pair');
  // The teacher's margin over student b's first pair starts at 576.04, 4 px clear of student a's margins, and at 575.87
  // it comes closer; over the third pair, which the practice box rings, it starts inside the box at 634.01 and outside
  // at 633.84. The first pair's outline already starts left of the box's edge, at 625, as the lesson's own third does.
  tracedFits(second, gapOf(0, 0.788));
  tracedThrows(second, gapOf(0, 0.789), "the teacher's margin laid over student b's pair 1 would reach student a's margins");
  tracedFits(second, gapOf(2, 0.747));
  tracedThrows(second, gapOf(2, 0.748), "the teacher's margin laid over student b's pair 3 would stick out of the practice box around it");
  // Student a 999.9 higher reads 999800.0100, eleven characters beside its title, and 1000 higher reads twelve; the
  // teacher's scale from 99999 to 100000 is 27 characters and ends 0.23 px inside its room, from 100000 to 100001 28.
  fits(edit(second, shiftedBy(999.9)), '999800.0100');
  throws(edit(second, shiftedBy(1000)), "student a's loss that shipped, 1000000.0000, is too wide to stand beside its title");
  tracedFits(second, lifted(99999));
  tracedThrows(second, lifted(100000), 'the teacher\'s scale label, "scores from 100000 to 100001", is too wide for student b\'s column');
  assert.equal(EM, 0.62);
});

test('each further input: the columns fill one pair at a time, in the order teacher, student a, student b', () => {
  for (const run of alternates) {
    const n = run.data.teacher.length;
    let previous = [0, 0, 0];
    for (let t = 0; t <= run.timeline.duration; t += 0.05) {
      const rows = sceneFor(run, t).columns.map((column) => column.rows);
      rows.forEach((count, index) => assert.ok(count >= previous[index] && count - previous[index] <= 1, `${run.label}: column ${index} at ${t}`));
      assert.ok(rows[0] >= rows[1] && rows[1] >= rows[2], `${run.label}: a later column never leads at ${t}`);
      if (rows[1] > 0) assert.equal(rows[0], n, `${run.label}: student a starts after the teacher is complete`);
      if (rows[2] > 0) assert.equal(rows[1], n, `${run.label}: student b starts after student a is complete`);
      previous = rows;
    }
    assert.deepEqual(previous, [n, n, n], run.label);
    assert.deepEqual(sceneFor(run, beatIn(run, 'student', 'a').start - 0.01).columns.map((column) => column.rows), [n, 0, 0]);
    assert.deepEqual(sceneFor(run, beatIn(run, 'student', 'b').start - 0.01).columns.map((column) => column.rows), [n, n, 0]);
  }
});

test("each further input: each pair's points slide out from the start of its scale to their scores, the margin growing between them", () => {
  for (const run of alternates) {
    const end = sceneFor(run, run.timeline.duration);
    end.columns.forEach((column, place) => {
      const beat = place === 0 ? beatIn(run, 'intro') : beatIn(run, 'student', column.key);
      const seen = new Set();
      for (let local = 0; local <= beat.duration + 1e-9; local += 0.05) {
        const drawn = drawnFor(run, beat.start + Math.min(local, beat.duration - 1e-6));
        column.pairs.forEach(([pos, neg], index) => {
          const y = rowY(index);
          const dotOf = (colour, wide) => drawn.paths.find((path) => path.kind === 'fill' && path.color === colour && close(path.box[2] - path.box[0], wide) && close((path.box[1] + path.box[3]) / 2, y) && path.box[0] >= COLUMN_X[place] - 6 && path.box[2] <= COLUMN_X[place] + SCALE_W + 6);
          const [relevant, other] = [dotOf(COLOUR.ink, 10), dotOf(COLOUR.dim, 8)];
          if (!relevant) return;
          const [x, otherX] = [relevant, other].map((dot) => (dot.box[0] + dot.box[2]) / 2);
          const fraction = (x - COLUMN_X[place]) / (xFor(column, place, pos) - COLUMN_X[place] || 1);
          assert.ok(x >= COLUMN_X[place] - 1e-6 && x <= xFor(column, place, pos) + 1e-6, `${run.label}: the relevant passage of pair ${index + 1} of ${column.key} keeps between the start and its score`);
          if (xFor(column, place, pos) > COLUMN_X[place]) assert.ok(close(otherX, COLUMN_X[place] + fraction * (xFor(column, place, neg) - COLUMN_X[place]), 1e-6), `${run.label}: the other passage of pair ${index + 1} of ${column.key} moves in step`);
          if (x < xFor(column, place, pos) - 1) seen.add(index);
        });
      }
      assert.equal(seen.size, column.pairs.length, `${run.label} ${column.key}: every pair is seen sliding out`);
      const rest = drawnFor(run, beat.start + beat.duration - 1e-6);
      column.pairs.forEach(([pos, neg], index) => {
        for (const [colour, wide, score] of [[COLOUR.ink, 10, pos], [COLOUR.dim, 8, neg]]) {
          assert.ok(rest.paths.some((path) => path.kind === 'fill' && path.color === colour && close(path.box[2] - path.box[0], wide) && close((path.box[0] + path.box[2]) / 2, xFor(column, place, score), 1e-6) && close((path.box[1] + path.box[3]) / 2, rowY(index))), `${run.label}: pair ${index + 1} of ${column.key} ends at its score ${score}`);
        }
      });
    });
  }
});

test('every run: a pair in order draws its bar and its margin in green; a tie or a reversed pair draws them in red and rings its relevant passage', () => {
  for (const run of everyRun) {
    const end = sceneFor(run, run.timeline.duration);
    const drawn = drawnFor(run, run.timeline.duration);
    end.columns.forEach((column, place) => column.pairs.forEach(([pos, neg], index) => {
      const y = rowY(index);
      const margin = column.margins[index];
      const colour = margin > 0 ? COLOUR.green : COLOUR.red;
      const what = `${run.label}, pair ${index + 1} of ${column.key}`;
      assert.ok(drawn.paths.some((path) => path.kind === 'stroke' && path.color === colour && close(path.box[1], y) && close(path.box[3], y)
        && close(path.box[0], xFor(column, place, Math.min(pos, neg)), 1e-6) && close(path.box[2], xFor(column, place, Math.max(pos, neg)), 1e-6)), `${what}: its bar in ${margin > 0 ? 'green' : 'red'}`);
      const text = drawn.texts.find((item) => close(item.x, MARGIN_RIGHT(place)) && close(item.y, y + 4));
      assert.deepEqual([text?.text, text?.color, text?.align], [margin.toFixed(2), colour, 'right'], `${what}: its margin`);
      const ring = drawn.paths.find((path) => path.kind === 'stroke' && path.color === COLOUR.red && close(path.box[2] - path.box[0], 18) && close((path.box[0] + path.box[2]) / 2, xFor(column, place, pos), 1e-6) && close((path.box[1] + path.box[3]) / 2, y));
      assert.equal(Boolean(ring), margin <= 0, `${what}: ${margin <= 0 ? 'ringed' : 'not ringed'}`);
    }));
  }
  const reversed = alternates.map((run) => drawnFor(run, run.timeline.duration).texts.filter((item) => item.text.startsWith('-')).map((item) => [item.text, item.color]));
  assert.deepEqual(reversed, [[['-0.10', COLOUR.red]], [['-0.10', COLOUR.red]]], 'each further student b prints its one reversed margin, in red, with its sign');
});

test("each further input: the teacher's margin slides onto each student's row and ends at the student's relevant passage, at rest clear of student a's margins and inside the practice box", () => {
  for (const run of everyRun) {
    const end = sceneFor(run, run.timeline.duration);
    const drawn = drawnFor(run, run.timeline.duration);
    const teacher = end.columns[0];
    const ghosts = drawn.strokes.filter((entry) => entry.color === GHOST && entry.y < 400);
    const box = drawn.strokes.find((entry) => entry.color === COLOUR.amber && entry.y < 400);
    for (const place of [1, 2]) {
      const column = end.columns[place];
      column.pairs.forEach(([pos], index) => {
        const [tPos, tNeg] = teacher.pairs[index];
        const ghost = ghosts.find((entry) => close(entry.y, rowY(index) - 5.5) && close(entry.x + entry.w, xFor(column, place, pos) + 0.5, 1e-6));
        assert.ok(ghost && close(ghost.w, (tPos - tNeg) * SCALE_W, 1e-6), `${run.label}: pair ${index + 1} of ${column.key}: the teacher's margin ends at the student's relevant passage`);
        if (place !== 2) return;
        const aMargin = drawn.texts.find((item) => close(item.x, MARGIN_RIGHT(1)) && close(item.y, rowY(index) + 4));
        assert.ok(ghost.x - 0.5 - aMargin.x >= 4, `${run.label}: over student b's pair ${index + 1} it starts ${ghost.x - 0.5 - aMargin.x} px from student a's margin`);
        if (index + 1 === end.worst) {
          assert.ok(ghost.x > box.x && ghost.x + ghost.w < box.x + box.w && ghost.y > box.y && ghost.y + ghost.h < box.y + box.h, `${run.label}: over the ringed pair it stays inside the practice box`);
        }
      });
      if (run === lessonRun) continue;
      const losses = beatIn(run, 'losses', column.key);
      let moving = 0;
      let staggered = 0;
      for (let local = 0; local <= losses.duration; local += 0.05) {
        moving += drawnFor(run, losses.start + local).strokes.filter((item) => item.color === GHOST && item.y < 400 && item.x > COLUMN_X[0] + 1 && item.x < COLUMN_X[place] - 20).length;
        // The outlines leave one after another, the first pair's first: none leads the one above it.
        const progress = sceneFor(run, losses.start + local).columns[place].ghost;
        progress.slice(1).forEach((value, index) => assert.ok(value <= progress[index], `${run.label} ${column.key}: pair ${index + 2}'s outline leads pair ${index + 1}'s at ${local}`));
        if (progress[0] > 0 && progress[progress.length - 1] === 0) staggered += 1;
      }
      assert.ok(moving > 3, `${run.label}: the teacher's margins are seen on their way to ${column.key}`);
      assert.ok(staggered > 0, `${run.label}: the first outline is under way to ${column.key} while the last has not left`);
    }
    assert.deepEqual(end.columns[1].margins, teacher.margins, `${run.label}: student a keeps every margin, so its outlines fit its bars`);
    assert.ok(end.columns[2].margins.every((margin, index) => 3 * Math.abs(margin) <= teacher.margins[index] + 1e-9), `${run.label}: student b keeps a third of each at most`);
  }
});

test("each further input: each student's count and losses appear only after its last pair, the loss that shipped first", () => {
  for (const run of alternates) {
    const n = run.data.teacher.length;
    for (let t = 0; t <= run.timeline.duration; t += 0.05) {
      const [teacher, ...students] = sceneFor(run, t).columns;
      assert.deepEqual([teacher.inOrderAlpha, teacher.scoreAlpha, teacher.marginAlpha], [0, 0, 0]);
      for (const column of students) {
        if (column.inOrderAlpha > 0) assert.equal(column.rows, n, `${run.label} ${column.key} at ${t}`);
        if (column.scoreAlpha > 0) assert.equal(column.inOrderAlpha, 1, `${run.label} ${column.key} at ${t}`);
        if (column.marginAlpha > 0) assert.equal(column.scoreAlpha, 1, `${run.label} ${column.key} at ${t}`);
      }
    }
  }
});

test('each further input: the scales, the readouts, the verdict and the practice line say its own numbers', () => {
  for (const run of everyRun) {
    const end = sceneFor(run, run.timeline.duration);
    const drawn = drawnFor(run, run.timeline.duration);
    const n = run.data.teacher.length;
    for (const place of [1, 2]) {
      const column = end.columns[place];
      const valueAt = (offset) => drawn.texts.find((item) => close(item.x, MARGIN_RIGHT(place)) && close(item.y, READOUT + offset))?.text;
      assert.deepEqual([0, 22, 44].map(valueAt), [`${column.inOrder} of ${n}`, column.scoreMse.toFixed(4), column.marginMse.toFixed(4)], `${run.label} ${column.key}`);
    }
  }
  const scales = everyRun.map((run) => drawnFor(run, run.timeline.duration).texts.filter((item) => item.text.startsWith('scores from')).map((item) => item.text));
  assert.deepEqual(scales, [['scores from 0 to 1', 'scores from 5 to 6', 'scores from 0 to 1'], ['scores from 0 to 1', 'scores from -3 to -2', 'scores from 0 to 1'], ['scores from 0 to 1', 'scores from 3 to 4', 'scores from 0 to 1']]);
  const readouts = alternates.map((run) => drawnFor(run, run.timeline.duration).texts.filter((item) => item.y >= READOUT - 1 && item.y <= READOUT + 45 && item.align === 'right').map((item) => item.text));
  assert.deepEqual(readouts, [['3 of 3', '9.0000', '0.0000', '1 of 3', '0.0667', '0.2600'], ['4 of 4', '6.2500', '0.0000', '0 of 4', '0.0425', '0.1350']]);
  const lines = alternates.map((run) => drawnFor(run, run.timeline.duration).texts.filter((item) => item.y >= 390 && item.y <= 440).map((item) => item.text));
  assert.deepEqual(lines, [[
    'the loss that shipped prefers student b: 0.0667 against 9.0000, with 1 pair in order against 3',
    'the margin loss prefers student a: 0.0000 against 0.2600',
    'practice: the pair that costs student b the most is pair 3, a squared difference of 0.4900',
  ], [
    'the loss that shipped prefers student b: 0.0425 against 6.2500, with 0 pairs in order against 4',
    'the margin loss prefers student a: 0.0000 against 0.1350',
    'practice: the pair that costs student b the most is pair 4, a squared difference of 0.2500',
  ]]);
});

test('each further input: the practice box grows around the pair that costs student b the most, and only in the practice', () => {
  for (const run of alternates) {
    const end = sceneFor(run, run.timeline.duration);
    const boxes = (t) => drawnFor(run, t).strokes.filter((entry) => entry.color === COLOUR.amber && entry.y < 400).map((entry) => [micro(entry.x + entry.w / 2), micro(entry.y + entry.h / 2), micro(entry.w)]);
    const y = rowY(end.worst - 1);
    assert.deepEqual(boxes(run.timeline.duration), [[micro(COLUMN_X[2] - 8.5 + (SCALE_W + 62) / 2), micro(y - 14.5 + 14), SCALE_W + 62]], run.label);
    assert.ok(momentsOf(run.timeline, 'practice').some((t) => boxes(t).some(([, , w]) => w > 0 && w < SCALE_W + 62)), `${run.label}: it is seen growing`);
    for (let t = 0; t < beatIn(run, 'practice').start; t += 0.1) assert.deepEqual(boxes(t), [], `${run.label}: no box before the practice, at ${t}`);
  }
});

test('each further input: every sampled moment is consistent: three columns of its own pairs, values in range, nothing shown before its turn', () => {
  for (const run of alternates) {
    const n = run.data.teacher.length;
    for (let t = 0; t <= run.timeline.duration; t += 0.2) {
      const at = sceneFor(run, t);
      assert.ok(at.caption.length > 20, `${run.label}: caption at ${t}`);
      assert.equal(at.columns.length, 3);
      for (const column of at.columns) {
        assert.equal(column.pairs.length, n);
        assert.ok(column.rows >= 0 && column.rows <= n);
        for (const value of [column.inOrderAlpha, column.scoreAlpha, column.marginAlpha, ...column.enter, ...column.ghost]) assert.ok(value >= 0 && value <= 1, `${run.label} ${column.key} at ${t}`);
      }
      for (const value of [at.verdict, at.practice, at.boxGrow]) assert.ok(value >= 0 && value <= 1);
      if (at.verdict > 0) assert.deepEqual(at.columns.slice(1).map((column) => column.marginAlpha), [1, 1], `${run.label}: the verdict follows both losses`);
      if (at.practice > 0) assert.equal(at.verdict, 1, `${run.label}: the practice line follows the verdict`);
    }
  }
});

const boxOf = (item) => {
  const size = Number(/(\d+(?:\.\d+)?)px/.exec(item.font)[1]);
  const w = 0.6 * size * item.text.length;
  const x0 = item.align === 'center' ? item.x - w / 2 : item.align === 'right' ? item.x - w : item.x;
  return [x0, item.y - 0.78 * size, x0 + w, item.y + 0.22 * size];
};
const meets = (one, other) => Math.min(one[2], other[2]) > Math.max(one[0], other[0]) && Math.min(one[3], other[3]) > Math.max(one[1], other[1]);
const outside = (box) => box[0] < 0 || box[1] < 0 || box[2] > W || box[3] > H;
// One frame by the site's every-frame audit (scripts/qa/lesson-text-frames.mjs): a text of alpha 0.3 or more past an
// edge, or two of alpha 0.6 or more sharing a quarter of the smaller one's box.
const crowdedIn = (drawn) => {
  const texts = drawn.texts.filter((item) => item.text.trim()).map((item) => ({ item, box: boxOf(item) }));
  const out = texts.filter(({ item, box }) => item.alpha >= 0.3 && outside(box)).map(({ item }) => `"${item.text}" leaves the canvas`);
  const solid = texts.filter(({ item }) => item.alpha >= 0.6);
  solid.forEach(({ item, box }, i) => solid.slice(i + 1).forEach((other) => {
    const w = Math.min(box[2], other.box[2]) - Math.max(box[0], other.box[0]);
    const h = Math.min(box[3], other.box[3]) - Math.max(box[1], other.box[1]);
    const smaller = Math.min((box[2] - box[0]) * (box[3] - box[1]), (other.box[2] - other.box[0]) * (other.box[3] - other.box[1]));
    if (w > 0 && h > 0 && (w * h) / smaller >= 0.25) out.push(`"${item.text}" overlaps "${other.item.text}"`);
  }));
  return out;
};
// By the site's rule a text past an edge counts at once, and an overlap once it adds up to a second and a half of
// tenths or is there on a frame a reader rests on (the start of a step, the finished picture).
const lastingIn = (run) => {
  const resting = new Set([...run.timeline.markers, run.timeline.duration]);
  const times = [...resting];
  for (let t = 0; t < run.timeline.duration; t += 0.1) times.push(t);
  const seen = new Map();
  for (const t of times) {
    for (const finding of crowdedIn(drawnFor(run, t))) {
      const entry = seen.get(finding) || { frames: 0, resting: false };
      entry.frames += 1;
      entry.resting = entry.resting || resting.has(t);
      seen.set(finding, entry);
    }
  }
  return [...seen].filter(([finding, entry]) => finding.endsWith('leaves the canvas') || entry.frames * 0.1 >= 1.5 || entry.resting).map(([finding]) => finding);
};
// On the frames a reader rests on, strictly: any visible text past an edge, and any two visible texts that meet at all.
const strictIn = (drawn) => {
  const texts = drawn.texts.filter((item) => item.alpha > 0 && item.text.trim()).map((item) => ({ item, box: boxOf(item) }));
  const out = texts.filter(({ box }) => outside(box)).map(({ item }) => `"${item.text}" leaves the canvas`);
  texts.forEach(({ item, box }, i) => texts.slice(i + 1).forEach((other) => { if (meets(box, other.box)) out.push(`"${item.text}" meets "${other.item.text}"`); }));
  return out;
};
const restingOf = (run) => [...new Set([...run.timeline.beats.flatMap((beat) => [beat.start, beat.start + beat.duration - 0.01]), run.timeline.duration])];

test("the layout detectors, pointed at the lesson's own frames, find nothing lasting and nothing touching at rest, and do fire where texts meet", () => {
  assert.deepEqual(lastingIn(lessonRun), []);
  assert.deepEqual(restingOf(lessonRun).flatMap((t) => strictIn(drawnFor(lessonRun, t))), []);
  // The lesson's own figure never crowds a text, so the detectors are shown firing on its finished picture with one
  // text copied a little aside: 3 px to the right it overlaps itself; 11 px lower it touches the "margin" heading under
  // it, which only the strict rule counts (they share 5% of the smaller box); 20 px higher, in the empty band under the
  // title, it meets nothing; and past the right edge it leaves the canvas.
  const end = drawnFor(lessonRun, lessonRun.timeline.duration);
  const scale = end.texts.find((item) => item.text === 'scores from 5 to 6');
  const withCopy = (dx, dy) => ({ ...end, texts: [...end.texts, { ...scale, x: scale.x + dx, y: scale.y + dy }] });
  assert.deepEqual(crowdedIn(withCopy(3, 0)), ['"scores from 5 to 6" overlaps "scores from 5 to 6"']);
  assert.deepEqual(strictIn(withCopy(3, 0)), ['"scores from 5 to 6" meets "scores from 5 to 6"']);
  assert.deepEqual([crowdedIn(withCopy(0, 11)), strictIn(withCopy(0, 11))], [[], ['"margin" meets "scores from 5 to 6"']]);
  assert.deepEqual([crowdedIn(withCopy(0, -20)), strictIn(withCopy(0, -20))], [[], []]);
  assert.deepEqual(crowdedIn(withCopy(W, 0)), ['"scores from 5 to 6" leaves the canvas']);
});

test("each further input: every text stays on the canvas and apart from the others, by the site's rule in motion and strictly at rest", () => {
  for (const run of alternates) {
    assert.deepEqual(lastingIn(run), [], `${run.label}: nothing lasting`);
    assert.deepEqual(restingOf(run).flatMap((t) => strictIn(drawnFor(run, t)).map((finding) => `${t.toFixed(2)} ${finding}`)), [], `${run.label}: nothing touching at rest`);
  }
});
