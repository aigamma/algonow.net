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
