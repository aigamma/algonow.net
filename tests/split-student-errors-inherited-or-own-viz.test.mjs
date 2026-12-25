// The lesson animation must replay the real breakdown: its trace is compared
// with the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, outcome, breakdown, shareRight, breakdownByLabel, W, H } from '../scenarios/split-student-errors-inherited-or-own/visuals/errorBreakdownModel.js';

const read = (relative) => JSON.parse(fs.readFileSync(new URL(relative, import.meta.url), 'utf8'));
const data = read('../scenarios/split-student-errors-inherited-or-own/python/fixtures/rows.json');
const expected = read('../scenarios/split-student-errors-inherited-or-own/python/fixtures/expected-trace.json');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const { rows } = data;

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual([outcome('access', 'access', 'access'), outcome('access', 'bug', 'access'), outcome('access', 'access', 'bug'), outcome('access', 'bug', 'bug'), outcome('access', 'bug', 'billing')],
    ['right', 'fixed', 'own', 'inherited', 'both wrong']);
  // Every combination of three answers gets the outcome that three yes-or-no facts name.
  const labels = ['billing', 'bug', 'access'];
  for (const label of labels) for (const teacher of labels) for (const student of labels) {
    const named = student === label ? (teacher === label ? 'right' : 'fixed') : (teacher === label ? 'own' : (teacher === student ? 'inherited' : 'both wrong'));
    assert.equal(outcome(label, teacher, student), named);
  }
  assert.deepEqual(breakdown(rows), { right: 13, inherited: 3, fixed: 1, own: 2, 'both wrong': 1 });
  assert.deepEqual([shareRight(rows, 1), shareRight(rows, 2), shareRight(rows, 0)], [0.75, 0.7, 1]);
  assert.throws(() => shareRight([], 1), /there are no tickets to score/);
  assert.deepEqual(breakdown([]), {});
  assert.deepEqual(breakdownByLabel(rows), { billing: { right: 6, fixed: 1, own: 1 }, bug: { right: 6, own: 1 }, access: { inherited: 3, right: 1, 'both wrong': 1 } });
  assert.equal(rows.length, 20, 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about half a minute in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['intro', 'shipped', 'errors', 'own', 'rest', 'verdict', 'practice']);
});

test('captions state the measured results', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['20 test tickets. For each one there is the label, the teacher\'s answer, and the student\'s answer',
    'the teacher is right on 75% and the student on 70%. 5 points were lost, so the plan was to distill for longer',
    'Look at the 6 tickets the student gets wrong. On 3 of them it gives the teacher\'s wrong answer: those errors are inherited. On 1 more, the teacher is wrong as well, in another way',
    'On only 2 is the teacher right. Those errors are the student\'s own',
    'The other 14 tickets: 13 where both are right, and 1 that the student fixes, where the teacher is wrong',
    'The student agrees with the teacher on 16 of 20 tickets. A perfect copy would get 15 right, 1 more than now',
    'All 3 inherited errors are access tickets, where the teacher gets 1 of 5 right']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('the tickets appear in order, and the errors that are not the student\'s own are marked first', () => {
  const intro = beatOf('intro');
  for (let t = intro.start; t < intro.start + intro.duration; t += 0.05) {
    const at = scene(t);
    const shown = at.tickets.map((ticket) => ticket.shown);
    for (let index = 1; index < shown.length; index += 1) assert.ok(shown[index - 1] >= shown[index], `in order at ${t}`);
    assert.ok(at.tickets.every((ticket) => ticket.marked === 0) && at.shipped.alpha === 0);
  }
  const marked = (seconds) => scene(seconds).tickets.filter((ticket) => ticket.marked === 1).map((ticket) => ticket.outcome).sort();
  const errors = beatOf('errors');
  assert.deepEqual(marked(errors.start + errors.duration - 0.01), ['both wrong', 'inherited', 'inherited', 'inherited']);
  const own = beatOf('own');
  assert.deepEqual(marked(own.start + own.duration - 0.01), ['both wrong', 'inherited', 'inherited', 'inherited', 'own', 'own'], 'then the two errors of its own: all six errors are marked');
  const rest = beatOf('rest');
  assert.equal(marked(rest.start + rest.duration - 0.01).length, 20);
  for (let t = errors.start; t < errors.start + errors.duration; t += 0.05) {
    const count = scene(t).tickets.filter((ticket) => ticket.marked > 0 && ticket.marked < 1).length;
    assert.ok(count <= 1, `one ticket at a time at ${t}`);
  }
});

test('each bar is as long as the tickets marked with its outcome so far', () => {
  for (let t = 0; t <= timeline.duration; t += 0.1) {
    const at = scene(t);
    for (const entry of at.counts) {
      assert.equal(entry.marked, at.tickets.filter((ticket) => ticket.outcome === entry.name && ticket.marked === 1).length);
      assert.ok(entry.marked <= entry.count);
    }
  }
  const end = scene(timeline.duration);
  assert.deepEqual(end.counts.map((entry) => [entry.name, entry.count, entry.marked]), [['right', 13, 13], ['inherited', 3, 3], ['own', 2, 2], ['both wrong', 1, 1], ['fixed', 1, 1]]);
  assert.deepEqual(end.counts.map((entry) => entry.note), Object.values(data.notes));
  assert.deepEqual(end.tickets.map((ticket) => ticket.outcome), rows.map(([label, teacher, student]) => outcome(label, teacher, student)));
});

test('the final scene holds the grid, the report, the verdict, and the practice line', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.ok(end.tickets.every((ticket) => ticket.shown === 1 && ticket.marked === 1));
  assert.deepEqual(end.tickets.filter((ticket) => ticket.outcome === 'inherited').map((ticket) => ticket.number), [3, 10, 17]);
  assert.deepEqual(end.shipped, { teacher: '75', student: '70', lost: '5', alpha: 1 });
  assert.deepEqual(end.verdict, { alpha: 1, agree: 16, agreePercent: '80', errors: 6, inherited: 3, own: 2, copy: 15, studentRight: 14 });
  assert.deepEqual([end.practice, end.practiceTrace.access], [1, { right: 1, inherited: 3, 'both wrong': 1 }]);
});

test('every sampled moment is consistent: twenty tickets, values in range, and steps that only add', () => {
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const at = scene(t);
    assert.ok(at.caption.length > 20, `caption at ${t}`);
    assert.equal(at.tickets.length, 20);
    const values = [...at.tickets.flatMap((ticket) => [ticket.shown, ticket.marked]), at.shipped.alpha, at.verdict.alpha, at.practice];
    for (const value of values) assert.ok(value >= 0 && value <= 1);
    if (before) values.forEach((value, index) => assert.ok(value >= before[index], `nothing is taken back at ${t}`));
    if (at.tickets.some((ticket) => ticket.marked > 0)) assert.equal(at.shipped.alpha, 1, `the breakdown follows the report at ${t}`);
    if (at.verdict.alpha > 0) assert.ok(at.tickets.every((ticket) => ticket.marked === 1), `the verdict follows the last mark at ${t}`);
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
  for (const needed of ['fillRect', 'fillText', 'strokeRect']) assert.ok(calls.has(needed), needed);
});
