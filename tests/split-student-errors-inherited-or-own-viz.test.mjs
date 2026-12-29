// The lesson animation must replay the real breakdown: its trace is compared
// with the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, outcome, breakdown, shareRight, breakdownByLabel, W, H } from '../scenarios/split-student-errors-inherited-or-own/visuals/errorBreakdownModel.js';
import { DROP, COLOR, LEFT, GRID_X, PITCH, CELL_W, CELL_H, ROW_Y, MARK_Y, MARK_H, BAR_Y, BAR_PITCH, BAR_X, UNIT, UNIT_H } from '../scenarios/split-student-errors-inherited-or-own/visuals/errorBreakdownModel.js';
import { near as within, motionRecorder } from './helpers/lesson-motion.mjs';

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

// ---------------------------------------------------------------- motion

const drawnAt = (seconds) => { const out = motionRecorder(W, H); drawScene(out.ctx, scene(seconds)); return out; };
const rising = (values, what) => values.forEach((value, step) => step === 0 || assert.ok(value >= values[step - 1] - 1e-9, `${what} only goes one way`));
const distinct = (values) => new Set(values.map((value) => value.toFixed(2))).size;
const visible = (drawn) => drawn.texts.filter((item) => item.alpha > 0);
const span = (from, to) => { const out = []; for (let t = from; t <= to + 1e-9; t += 0.02) out.push(t); return out; };
const moments = (beat) => span(beat.start, beat.start + beat.duration - 1e-6);
const names = Object.keys(data.notes);
const outcomes = trace.tickets.map((ticket) => ticket.outcome);
// A ticket's place in its outcome's bar: how many tickets before it in the stream have the same outcome.
const rankOf = (index) => outcomes.slice(0, index).filter((name) => name === outcomes[index]).length;

test('each ticket\'s column drops in, one after another in the order of the stream', () => {
  const ys = outcomes.map(() => []);
  const firsts = outcomes.map(() => Infinity);
  for (const t of moments(beatOf('intro'))) {
    for (const box of drawnAt(t).rects.filter((item) => item.color === COLOR.cell && item.w === CELL_W && item.h === CELL_H && item.alpha > 0 && item.y <= ROW_Y.label + 1e-9 && item.y >= ROW_Y.label - DROP - 1e-9)) {
      const index = Math.round((box.x - GRID_X) / PITCH);
      ys[index].push(box.y);
      firsts[index] = Math.min(firsts[index], t);
    }
  }
  ys.forEach((seen, index) => {
    rising(seen, `column ${index + 1}`);
    assert.ok(distinct(seen) >= 5 && within(seen[seen.length - 1], ROW_Y.label), `column ${index + 1} is seen dropping into place`);
    if (index) assert.ok(firsts[index] > firsts[index - 1], `column ${index + 1} comes after column ${index}`);
  });
});

test('each mark grows down from under its ticket, in the color of the ticket\'s outcome', () => {
  const heights = outcomes.map(() => []);
  for (const t of span(beatOf('errors').start, beatOf('verdict').start)) {
    for (const mark of drawnAt(t).rects.filter((item) => item.y === MARK_Y && item.w === CELL_W)) {
      const index = Math.round((mark.x - GRID_X) / PITCH);
      assert.ok(within(mark.x, GRID_X + index * PITCH) && mark.color === COLOR[outcomes[index]], `the mark under ticket ${index + 1} is the color of ${outcomes[index]}`);
      heights[index].push(mark.h);
    }
  }
  heights.forEach((seen, index) => {
    rising(seen, `mark ${index + 1}`);
    assert.ok(distinct(seen) >= 5 && within(seen[seen.length - 1], MARK_H), `mark ${index + 1} is seen growing to full height`);
  });
});

test('a copy of each mark flies in a straight line into the next place of its outcome\'s bar, and the bar grows by one place exactly when it lands', () => {
  const stage = outcomes.map(() => 'waiting');
  const shares = outcomes.map(() => []);
  for (const t of span(beatOf('errors').start, beatOf('verdict').start + 0.5)) {
    const drawn = drawnAt(t);
    const at = scene(t);
    outcomes.forEach((name, index) => {
      const row = names.indexOf(name);
      const from = [GRID_X + index * PITCH, MARK_Y, CELL_W, MARK_H];
      const to = [BAR_X + rankOf(index) * UNIT, BAR_Y + row * BAR_PITCH, UNIT, UNIT_H];
      const copy = at.tickets[index].fly > 0 && at.tickets[index].fly < 1
        ? drawn.rects.find((item) => item.color === COLOR[name] && [0, 1, 2, 3].every((k) => within([item.x, item.y, item.w, item.h][k], from[k] + (to[k] - from[k]) * ((item.y - from[1]) / (to[1] - from[1])), 1e-6)) && item.y > MARK_Y)
        : null;
      if (copy) { assert.notEqual(stage[index], 'landed', `ticket ${index + 1}'s copy flies once`); stage[index] = 'flying'; shares[index].push((copy.y - from[1]) / (to[1] - from[1])); }
      else if (stage[index] === 'flying') stage[index] = 'landed';
    });
    names.forEach((name, row) => {
      const landed = outcomes.filter((each, index) => each === name && stage[index] === 'landed').length;
      const bar = drawn.rects.find((item) => within(item.x, BAR_X) && within(item.y, BAR_Y + row * BAR_PITCH) && item.h === UNIT_H && item.color === COLOR[name]);
      assert.equal(bar ? bar.w : 0, landed * UNIT, `the ${name} bar holds its ${landed} landed copies at ${t}`);
      if (landed) assert.ok(visible(drawn).some((item) => item.text === String(landed) && within(item.x, GRID_X + 36 + landed * UNIT)), `the ${name} bar is labelled ${landed} at ${t}`);
    });
  }
  shares.forEach((seen, index) => {
    rising(seen, `ticket ${index + 1}'s copy`);
    assert.ok(stage[index] === 'landed' && distinct(seen) >= 5 && seen[0] < 0.15 && seen[seen.length - 1] > 0.85, `ticket ${index + 1}'s copy is seen flying the whole way to place ${rankOf(index) + 1} of the ${outcomes[index]} bar`);
  });
});

test('the name and meaning of each outcome drop in with its first mark, and the lines of what shipped, the verdict and the practice drop into place', () => {
  names.forEach((name, row) => {
    const firstMark = outcomes.indexOf(name);
    const ys = [];
    let seenAt = Infinity;
    let markAt = Infinity;
    for (const t of span(beatOf('errors').start, beatOf('verdict').start)) {
      const at = scene(t);
      if (at.tickets[firstMark].marked > 0) markAt = Math.min(markAt, t);
      const item = visible(drawnAt(t)).find((each) => each.text === name && within(each.x, LEFT));
      if (item) { ys.push(item.y); seenAt = Math.min(seenAt, t); }
    }
    rising(ys, name);
    assert.ok(distinct(ys) >= 5 && within(ys[ys.length - 1], BAR_Y + row * BAR_PITCH + 12) && within(seenAt, markAt), `"${name}" drops in with the mark of ticket ${firstMark + 1}`);
  });
  for (const [kind, prefix, rest] of [['shipped', 'what shipped reported', 184], ['verdict', 'the student agrees with the teacher', 344], ['verdict', 'of its 6 errors', 362], ['practice', 'practice, by label', 392]]) {
    const ys = [];
    for (const t of moments(beatOf(kind))) { const item = visible(drawnAt(t)).find((each) => each.text.startsWith(prefix)); if (item) ys.push(item.y); }
    rising(ys, prefix);
    assert.ok(distinct(ys) >= 5 && within(ys[ys.length - 1], rest), `"${prefix}" drops into place`);
  }
});
