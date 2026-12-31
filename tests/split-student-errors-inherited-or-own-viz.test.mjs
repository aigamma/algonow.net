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
// @@FURTHER@@
// ---------------------------------------------------------- further inputs

// After each rest the figure replays two further test sets of its own (python/fixtures/alternate-inputs.json), each
// traced by the Python suite (alternate-traces.json): an airline desk of eighteen tickets, then a bank of fifteen. The
// tests below hold for them, and the lesson's own tickets draw exactly as published.
import { frame } from './helpers/lesson-motion.mjs';

const alternateInputs = read('../scenarios/split-student-errors-inherited-or-own/python/fixtures/alternate-inputs.json');
const alternateTraces = read('../scenarios/split-student-errors-inherited-or-own/python/fixtures/alternate-traces.json');
// A further input the model turns away fails the tests of the further inputs, not the loading of this suite.
const replayOf = (input, name, stored) => {
  let built;
  try { built = buildTrace(input); } catch (error) { return { label: name, data: input, stored, error }; }
  const laid = buildTimeline(built);
  return { label: name, data: input, trace: built, stored: stored ?? built, timeline: laid, scene: (seconds) => sceneAt(laid, built, input, seconds),
    beatOf: (kind) => laid.beats.find((beat) => beat.kind === kind) };
};
const alternates = alternateInputs.map((input, index) => replayOf(input, `input ${index + 2}`, alternateTraces[index]));
const further = () => alternates.map((replay) => { assert.equal(replay.error, undefined, `${replay.label} is drawn`); return replay; });
const lessonReplay = replayOf(data, "the lesson's own tickets", expected);
const drawnFor = (replay, seconds) => frame(W, H, replay.scene, drawScene, seconds);
const captionsOf = (replay) => replay.timeline.beats.map((beat) => beat.caption);
const PREFIX = 'these tickets cannot be drawn truthfully: ';
// The outcome of a ticket from three yes-or-no facts, written here apart from the model: is the student right, is the
// teacher right, and do the two give the same answer.
const named = ([label, teacher, student]) => (student === label ? (teacher === label ? 'right' : 'fixed') : (teacher === label ? 'own' : (teacher === student ? 'inherited' : 'both wrong')));
// A part of the tickets as a whole percent, rounded as both languages round where they agree (no test set the limits
// draw has a share exactly halfway between two whole percents).
const percent = (count, n) => String(Math.round((100 * count) / n));
// What a box shows of an answer, written here apart from the model's table.
const SHORT_NAMES = new Map([['billing', 'bill'], ['bug', 'bug'], ['access', 'acc']]);
const boxText = (word) => SHORT_NAMES.get(word) ?? word.slice(0, 4);
const OUTCOMES = ['right', 'inherited', 'own', 'both wrong', 'fixed'];
// The practice answer's line, written here from the tickets: each label in order, with its outcomes in the order of the bars.
const practiceText = (rows) => `practice, by label: ${[...new Set(rows.map((row) => row[0]))].sort().map((name) => `${name}: ${OUTCOMES
  .map((kind) => [kind, rows.filter((row) => row[0] === name && named(row) === kind).length]).filter(([, count]) => count > 0).map(([kind, count]) => `${count} ${kind}`).join(', ')}`).join('   ')}`;
// The seven captions, written here from the tickets alone: the counts by the table above, the weak label as the label
// of the inherited errors, and the tickets of that label the teacher gets right.
const captionsFor = (rows) => {
  const n = rows.length;
  const count = (name) => rows.filter((row) => named(row) === name).length;
  const teacherRight = count('right') + count('own'), studentRight = count('right') + count('fixed');
  const errors = n - studentRight;
  const weakLabel = rows.find((row) => named(row) === 'inherited')[0];
  const weak = rows.filter((row) => row[0] === weakLabel);
  return [
    `${n} test tickets. For each one there is the label, the teacher's answer, and the student's answer. A wrong answer is outlined in red.`,
    `What shipped compared two numbers: the teacher is right on ${percent(teacherRight, n)}% and the student on ${percent(studentRight, n)}%. ${percent(teacherRight - studentRight, n)} points were lost, so the plan was to distill for longer.`,
    `Look at the ${errors} tickets the student gets wrong. On ${count('inherited')} of them it gives the teacher's wrong answer: those errors are inherited. On ${count('both wrong')} more, the teacher is wrong as well, in another way.`,
    `On only ${count('own')} is the teacher right. Those errors are the student's own, and they are the ones that copying the teacher better could cure.`,
    `The other ${n - errors} tickets: ${count('right')} where both are right, and ${count('fixed')} that the student fixes, where the teacher is wrong.`,
    `The student agrees with the teacher on ${count('right') + count('inherited')} of ${n} tickets. A perfect copy would get ${teacherRight} right, ${teacherRight - studentRight} more than now. To go further, the teacher's own errors have to be fixed.`,
    `Practice variation: make the same breakdown for each label. All ${count('inherited')} inherited errors are ${weakLabel} tickets, where the teacher gets ${weak.filter(([label, teacher]) => teacher === label).length} of ${weak.length} right.`,
  ];
};
const sizeOf = (font) => Number(/([0-9.]+)px/.exec(font)[1]);
// A text's box as the audits measure it: 0.6 em a character, from 0.78 of its size above the baseline to 0.22 below.
const boxOf = (item) => {
  const width = item.text.length * 0.6 * sizeOf(item.font);
  const left = item.align === 'center' ? item.x - width / 2 : (item.align === 'right' ? item.x - width : item.x);
  return { text: item.text, left, right: left + width, top: item.y - 0.78 * sizeOf(item.font), bottom: item.y + 0.22 * sizeOf(item.font) };
};
const apart = (a, b) => a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top;
// The limit each refusal names, from its words: the keys of the Python suite's mirror of the limits.
const KEYS = [
  ['fields', /^the input is an object of exactly rows and notes$/], ['notes', /^the notes are the five outcomes that outcome\(\) names/],
  ['tickets', /^(the tickets are .+, where a list is drawn as one column|\d+ tickets: 20 columns fill the width)/], ['ticket', /^the ticket /],
  ['boxes', /^\S+ and \S+ both show as /], ['own', /^the student has \d+ errors? of its own:/], ['inherited', /^\d+ inherited errors? against /],
  ['both wrong', /^\d+ tickets? where both are wrong in different ways:/], ['fixed', /^the student fixes \d+ tickets? against /],
  ['right', /^\d+ tickets? where both are right:/], ['errors step', /^\d+ errors where the teacher is wrong as well:/],
  ['labels', /^\d+ labels?: the practice variation/], ['weak label', /^inherited errors on tickets of /],
  ['halfway', /^\d+ of \d+ tickets, [^,]+, is \d+\.5%, exactly halfway/], ['lost', /^the teacher is right on \S+% and the student on \S+%, -?\d+ points apart, and the points lost print as /],
  ['practice width', /^the practice line is \d+ characters/], ['pace', /^a caption would be read at /],
];
const keyOf = (text) => {
  const found = KEYS.filter(([, pattern]) => pattern.test(text));
  assert.equal(found.length, 1, `one limit names: ${text}`);
  return found[0][0];
};
// Tickets with exactly these outcomes, as the Python suite's stream_of builds them: the inherited errors and the tickets
// both get wrong are tickets of the first label, which the teacher takes for the second; the rest are tickets of the
// second label, whose wrong answers are the third.
const streamOf = (right, inherited, own, bothWrong, fixed, labels = ['access', 'billing', 'bug']) => {
  const [weak, main, other] = labels;
  const rows = [...Array(inherited).fill([weak, main, main]), ...Array(bothWrong).fill([weak, main, other]), ...Array(own).fill([main, main, other]),
    ...Array(fixed).fill([main, other, main]), ...Array(right).fill([main, main, main])];
  return { rows: rows.map((row) => [...row]), notes: structuredClone(data.notes) };
};

const FURTHER_CAPTIONS = [
  [
    "18 test tickets. For each one there is the label, the teacher's answer, and the student's answer. A wrong answer is outlined in red.",
    "What shipped compared two numbers: the teacher is right on 67% and the student on 61%. 6 points were lost, so the plan was to distill for longer.",
    "Look at the 7 tickets the student gets wrong. On 3 of them it gives the teacher's wrong answer: those errors are inherited. On 2 more, the teacher is wrong as well, in another way.",
    "On only 2 is the teacher right. Those errors are the student's own, and they are the ones that copying the teacher better could cure.",
    "The other 11 tickets: 10 where both are right, and 1 that the student fixes, where the teacher is wrong.",
    "The student agrees with the teacher on 13 of 18 tickets. A perfect copy would get 12 right, 1 more than now. To go further, the teacher's own errors have to be fixed.",
    "Practice variation: make the same breakdown for each label. All 3 inherited errors are seat tickets, where the teacher gets 3 of 7 right.",
  ],
  [
    "15 test tickets. For each one there is the label, the teacher's answer, and the student's answer. A wrong answer is outlined in red.",
    "What shipped compared two numbers: the teacher is right on 60% and the student on 47%. 13 points were lost, so the plan was to distill for longer.",
    "Look at the 8 tickets the student gets wrong. On 4 of them it gives the teacher's wrong answer: those errors are inherited. On 1 more, the teacher is wrong as well, in another way.",
    "On only 3 is the teacher right. Those errors are the student's own, and they are the ones that copying the teacher better could cure.",
    "The other 7 tickets: 6 where both are right, and 1 that the student fixes, where the teacher is wrong.",
    "The student agrees with the teacher on 10 of 15 tickets. A perfect copy would get 9 right, 2 more than now. To go further, the teacher's own errors have to be fixed.",
    "Practice variation: make the same breakdown for each label. All 4 inherited errors are fees tickets, where the teacher gets 3 of 7 right.",
  ],
];

// The lesson's own captions and finished picture as published, before the further inputs.
const PUBLISHED = [
  "20 test tickets. For each one there is the label, the teacher's answer, and the student's answer. A wrong answer is outlined in red.",
  "What shipped compared two numbers: the teacher is right on 75% and the student on 70%. 5 points were lost, so the plan was to distill for longer.",
  "Look at the 6 tickets the student gets wrong. On 3 of them it gives the teacher's wrong answer: those errors are inherited. On 1 more, the teacher is wrong as well, in another way.",
  "On only 2 is the teacher right. Those errors are the student's own, and they are the ones that copying the teacher better could cure.",
  "The other 14 tickets: 13 where both are right, and 1 that the student fixes, where the teacher is wrong.",
  "The student agrees with the teacher on 16 of 20 tickets. A perfect copy would get 15 right, 1 more than now. To go further, the teacher's own errors have to be fixed.",
  "Practice variation: make the same breakdown for each label. All 3 inherited errors are access tickets, where the teacher gets 1 of 5 right.",
];
const PUBLISHED_TEXTS = [
  ["for every ticket the student gets wrong: is the error its own, or the teacher's?",28,36,"#e9edf6"],
  ["label",28,80,"#9aa5bd"],
  ["teacher",28,104,"#e9edf6"],
  ["student",28,128,"#e9edf6"],
  ["outcome",28,155,"#9aa5bd"],
  ["bill",113.5,79,"#9aa5bd"],
  ["bill",113.5,103,"#9aa5bd"],
  ["bill",113.5,127,"#9aa5bd"],
  ["bug",152.5,79,"#9aa5bd"],
  ["bug",152.5,103,"#9aa5bd"],
  ["bug",152.5,127,"#9aa5bd"],
  ["acc",191.5,79,"#9aa5bd"],
  ["bug",191.5,103,"#e9edf6"],
  ["bug",191.5,127,"#e9edf6"],
  ["bill",230.5,79,"#9aa5bd"],
  ["bill",230.5,103,"#9aa5bd"],
  ["bill",230.5,127,"#9aa5bd"],
  ["bug",269.5,79,"#9aa5bd"],
  ["bug",269.5,103,"#9aa5bd"],
  ["bug",269.5,127,"#9aa5bd"],
  ["bill",308.5,79,"#9aa5bd"],
  ["bug",308.5,103,"#e9edf6"],
  ["bill",308.5,127,"#9aa5bd"],
  ["acc",347.5,79,"#9aa5bd"],
  ["acc",347.5,103,"#9aa5bd"],
  ["acc",347.5,127,"#9aa5bd"],
  ["bug",386.5,79,"#9aa5bd"],
  ["bug",386.5,103,"#9aa5bd"],
  ["bill",386.5,127,"#e9edf6"],
  ["bill",425.5,79,"#9aa5bd"],
  ["bill",425.5,103,"#9aa5bd"],
  ["bill",425.5,127,"#9aa5bd"],
  ["acc",464.5,79,"#9aa5bd"],
  ["bug",464.5,103,"#e9edf6"],
  ["bug",464.5,127,"#e9edf6"],
  ["bug",503.5,79,"#9aa5bd"],
  ["bug",503.5,103,"#9aa5bd"],
  ["bug",503.5,127,"#9aa5bd"],
  ["bill",542.5,79,"#9aa5bd"],
  ["bill",542.5,103,"#9aa5bd"],
  ["acc",542.5,127,"#e9edf6"],
  ["bug",581.5,79,"#9aa5bd"],
  ["bug",581.5,103,"#9aa5bd"],
  ["bug",581.5,127,"#9aa5bd"],
  ["acc",620.5,79,"#9aa5bd"],
  ["bug",620.5,103,"#e9edf6"],
  ["bill",620.5,127,"#e9edf6"],
  ["bill",659.5,79,"#9aa5bd"],
  ["bill",659.5,103,"#9aa5bd"],
  ["bill",659.5,127,"#9aa5bd"],
  ["bug",698.5,79,"#9aa5bd"],
  ["bug",698.5,103,"#9aa5bd"],
  ["bug",698.5,127,"#9aa5bd"],
  ["acc",737.5,79,"#9aa5bd"],
  ["bug",737.5,103,"#e9edf6"],
  ["bug",737.5,127,"#e9edf6"],
  ["bill",776.5,79,"#9aa5bd"],
  ["bill",776.5,103,"#9aa5bd"],
  ["bill",776.5,127,"#9aa5bd"],
  ["bug",815.5,79,"#9aa5bd"],
  ["bug",815.5,103,"#9aa5bd"],
  ["bug",815.5,127,"#9aa5bd"],
  ["bill",854.5,79,"#9aa5bd"],
  ["bill",854.5,103,"#9aa5bd"],
  ["bill",854.5,127,"#9aa5bd"],
  ["what shipped reported: the teacher is right on 75%, the student on 70%, so 5 points were lost",28,184,"#f0b94b"],
  ["right",28,218,"#e9edf6"],
  ["both are right",426,218,"#9aa5bd"],
  ["13",392,218,"#e9edf6"],
  ["inherited",28,242,"#e9edf6"],
  ["the student gives the teacher's wrong answer",426,242,"#9aa5bd"],
  ["3",192,242,"#e9edf6"],
  ["own",28,266,"#e9edf6"],
  ["the teacher is right, and the student is not",426,266,"#9aa5bd"],
  ["2",172,266,"#e9edf6"],
  ["both wrong",28,290,"#e9edf6"],
  ["both are wrong, with different answers",426,290,"#9aa5bd"],
  ["1",152,290,"#e9edf6"],
  ["fixed",28,314,"#e9edf6"],
  ["the student is right where the teacher is wrong",426,314,"#9aa5bd"],
  ["1",152,314,"#e9edf6"],
  ["the student agrees with the teacher on 16 of 20 tickets (80%)",28,344,"#62d98a"],
  ["of its 6 errors, 3 are inherited and 2 are its own; a perfect copy of the teacher gets 15 right, the student 14",28,362,"#62d98a"],
  ["practice, by label: access: 1 right, 3 inherited, 1 both wrong   billing: 6 right, 1 own, 1 fixed   bug: 6 right, 1 own",28,392,"#f0b94b"],
  ["an answer that is not the label",58,443,"#9aa5bd"],
  ["an inherited error can only be cured where it came from: in the teacher, or in its labels",28,468,"#9aa5bd"],
];
const PUBLISHED_RECTS = [
  [0,0,900,486,"#0d1119"],
  [96,66,35,19,"#151c2b"],
  [96,90,35,19,"#151c2b"],
  [96,114,35,19,"#151c2b"],
  [96,142,35,16,"#8696b8"],
  [135,66,35,19,"#151c2b"],
  [135,90,35,19,"#151c2b"],
  [135,114,35,19,"#151c2b"],
  [135,142,35,16,"#8696b8"],
  [174,66,35,19,"#151c2b"],
  [174,90,35,19,"#151c2b"],
  [174,114,35,19,"#151c2b"],
  [174,142,35,16,"#5fd4d0"],
  [213,66,35,19,"#151c2b"],
  [213,90,35,19,"#151c2b"],
  [213,114,35,19,"#151c2b"],
  [213,142,35,16,"#8696b8"],
  [252,66,35,19,"#151c2b"],
  [252,90,35,19,"#151c2b"],
  [252,114,35,19,"#151c2b"],
  [252,142,35,16,"#8696b8"],
  [291,66,35,19,"#151c2b"],
  [291,90,35,19,"#151c2b"],
  [291,114,35,19,"#151c2b"],
  [291,142,35,16,"#62d98a"],
  [330,66,35,19,"#151c2b"],
  [330,90,35,19,"#151c2b"],
  [330,114,35,19,"#151c2b"],
  [330,142,35,16,"#8696b8"],
  [369,66,35,19,"#151c2b"],
  [369,90,35,19,"#151c2b"],
  [369,114,35,19,"#151c2b"],
  [369,142,35,16,"#e2606c"],
  [408,66,35,19,"#151c2b"],
  [408,90,35,19,"#151c2b"],
  [408,114,35,19,"#151c2b"],
  [408,142,35,16,"#8696b8"],
  [447,66,35,19,"#151c2b"],
  [447,90,35,19,"#151c2b"],
  [447,114,35,19,"#151c2b"],
  [447,142,35,16,"#5fd4d0"],
  [486,66,35,19,"#151c2b"],
  [486,90,35,19,"#151c2b"],
  [486,114,35,19,"#151c2b"],
  [486,142,35,16,"#8696b8"],
  [525,66,35,19,"#151c2b"],
  [525,90,35,19,"#151c2b"],
  [525,114,35,19,"#151c2b"],
  [525,142,35,16,"#e2606c"],
  [564,66,35,19,"#151c2b"],
  [564,90,35,19,"#151c2b"],
  [564,114,35,19,"#151c2b"],
  [564,142,35,16,"#8696b8"],
  [603,66,35,19,"#151c2b"],
  [603,90,35,19,"#151c2b"],
  [603,114,35,19,"#151c2b"],
  [603,142,35,16,"#b78cff"],
  [642,66,35,19,"#151c2b"],
  [642,90,35,19,"#151c2b"],
  [642,114,35,19,"#151c2b"],
  [642,142,35,16,"#8696b8"],
  [681,66,35,19,"#151c2b"],
  [681,90,35,19,"#151c2b"],
  [681,114,35,19,"#151c2b"],
  [681,142,35,16,"#8696b8"],
  [720,66,35,19,"#151c2b"],
  [720,90,35,19,"#151c2b"],
  [720,114,35,19,"#151c2b"],
  [720,142,35,16,"#5fd4d0"],
  [759,66,35,19,"#151c2b"],
  [759,90,35,19,"#151c2b"],
  [759,114,35,19,"#151c2b"],
  [759,142,35,16,"#8696b8"],
  [798,66,35,19,"#151c2b"],
  [798,90,35,19,"#151c2b"],
  [798,114,35,19,"#151c2b"],
  [798,142,35,16,"#8696b8"],
  [837,66,35,19,"#151c2b"],
  [837,90,35,19,"#151c2b"],
  [837,114,35,19,"#151c2b"],
  [837,142,35,16,"#8696b8"],
  [124,206,260,15,"#8696b8"],
  [124,230,60,15,"#5fd4d0"],
  [124,254,40,15,"#e2606c"],
  [124,278,20,15,"#b78cff"],
  [124,302,20,15,"#62d98a"],
];
const PUBLISHED_STROKES = [
  [96.5,66.5,34,18,"#232c40"],
  [96.5,90.5,34,18,"#232c40"],
  [96.5,114.5,34,18,"#232c40"],
  [135.5,66.5,34,18,"#232c40"],
  [135.5,90.5,34,18,"#232c40"],
  [135.5,114.5,34,18,"#232c40"],
  [174.5,66.5,34,18,"#232c40"],
  [174.5,90.5,34,18,"#e2606c"],
  [174.5,114.5,34,18,"#e2606c"],
  [213.5,66.5,34,18,"#232c40"],
  [213.5,90.5,34,18,"#232c40"],
  [213.5,114.5,34,18,"#232c40"],
  [252.5,66.5,34,18,"#232c40"],
  [252.5,90.5,34,18,"#232c40"],
  [252.5,114.5,34,18,"#232c40"],
  [291.5,66.5,34,18,"#232c40"],
  [291.5,90.5,34,18,"#e2606c"],
  [291.5,114.5,34,18,"#232c40"],
  [330.5,66.5,34,18,"#232c40"],
  [330.5,90.5,34,18,"#232c40"],
  [330.5,114.5,34,18,"#232c40"],
  [369.5,66.5,34,18,"#232c40"],
  [369.5,90.5,34,18,"#232c40"],
  [369.5,114.5,34,18,"#e2606c"],
  [408.5,66.5,34,18,"#232c40"],
  [408.5,90.5,34,18,"#232c40"],
  [408.5,114.5,34,18,"#232c40"],
  [447.5,66.5,34,18,"#232c40"],
  [447.5,90.5,34,18,"#e2606c"],
  [447.5,114.5,34,18,"#e2606c"],
  [486.5,66.5,34,18,"#232c40"],
  [486.5,90.5,34,18,"#232c40"],
  [486.5,114.5,34,18,"#232c40"],
  [525.5,66.5,34,18,"#232c40"],
  [525.5,90.5,34,18,"#232c40"],
  [525.5,114.5,34,18,"#e2606c"],
  [564.5,66.5,34,18,"#232c40"],
  [564.5,90.5,34,18,"#232c40"],
  [564.5,114.5,34,18,"#232c40"],
  [603.5,66.5,34,18,"#232c40"],
  [603.5,90.5,34,18,"#e2606c"],
  [603.5,114.5,34,18,"#e2606c"],
  [642.5,66.5,34,18,"#232c40"],
  [642.5,90.5,34,18,"#232c40"],
  [642.5,114.5,34,18,"#232c40"],
  [681.5,66.5,34,18,"#232c40"],
  [681.5,90.5,34,18,"#232c40"],
  [681.5,114.5,34,18,"#232c40"],
  [720.5,66.5,34,18,"#232c40"],
  [720.5,90.5,34,18,"#e2606c"],
  [720.5,114.5,34,18,"#e2606c"],
  [759.5,66.5,34,18,"#232c40"],
  [759.5,90.5,34,18,"#232c40"],
  [759.5,114.5,34,18,"#232c40"],
  [798.5,66.5,34,18,"#232c40"],
  [798.5,90.5,34,18,"#232c40"],
  [798.5,114.5,34,18,"#232c40"],
  [837.5,66.5,34,18,"#232c40"],
  [837.5,90.5,34,18,"#232c40"],
  [837.5,114.5,34,18,"#232c40"],
  [28.5,432.5,21,12,"#e2606c"],
];
const PUBLISHED_PATHS = [

];

test('the further inputs replay what the Python solution traces, and every outcome is the one three yes-or-no facts name', () => {
  assert.equal(alternates.length, 2);
  for (const replay of [lessonReplay, ...further()]) {
    const { trace: built, data: input } = replay;
    assert.deepEqual(built, replay.stored, `${replay.label}: the trace is Python's`);
    const n = input.rows.length;
    const count = (name) => input.rows.filter((row) => named(row) === name).length;
    assert.deepEqual(built.tickets.map((ticket) => [ticket.label, ticket.teacher, ticket.student, ticket.outcome]), input.rows.map((row) => [...row, named(row)]), `${replay.label}: the outcomes`);
    assert.deepEqual(built.counts, Object.fromEntries(OUTCOMES.map((name) => [name, count(name)])), `${replay.label}: the breakdown`);
    const teacherRight = input.rows.filter(([label, teacher]) => teacher === label).length;
    const studentRight = input.rows.filter(([label, , student]) => student === label).length;
    const agree = input.rows.filter(([, teacher, student]) => teacher === student).length;
    assert.deepEqual(built.shipped, { teacher: percent(teacherRight, n), student: percent(studentRight, n), lost: percent(teacherRight - studentRight, n) }, `${replay.label}: what shipped`);
    assert.deepEqual([built.agree, built.agreePercent, built.errors, built.copy, built.studentRight], [agree, percent(agree, n), n - studentRight, teacherRight, studentRight], `${replay.label}: the verdict`);
    assert.deepEqual(built.notes, data.notes);
    const labels = [...new Set(input.rows.map((row) => row[0]))].sort();
    assert.deepEqual(built.practice, Object.fromEntries(labels.map((label) => [label, Object.fromEntries(OUTCOMES.map((name) => [name, input.rows.filter((row) => row[0] === label && named(row) === name).length]).filter(([, value]) => value > 0))])), `${replay.label}: the practice answer`);
  }
  assert.deepEqual(alternates.map(captionsOf), FURTHER_CAPTIONS);
});

test("the further inputs leave the lesson's own figure exactly as published", () => {
  assert.deepEqual(captionsOf(lessonReplay), PUBLISHED);
  const end = drawnFor(lessonReplay, lessonReplay.timeline.duration);
  const round = (value) => Math.round(value * 100) / 100;
  assert.deepEqual(end.texts.map((item) => [item.text, round(item.x), round(item.y), item.color]), PUBLISHED_TEXTS);
  assert.deepEqual(end.rects.map((item) => [round(item.x), round(item.y), round(item.w), round(item.h), item.color]), PUBLISHED_RECTS);
  assert.deepEqual(end.strokes.map((item) => [round(item.x), round(item.y), round(item.w), round(item.h), item.color]), PUBLISHED_STROKES);
  assert.deepEqual(end.paths.map((item) => [item.kind, ...item.box.map(round), item.color]), PUBLISHED_PATHS);
});

test("each further input is another test set than the lesson's: its desk, its size, and where its errors fall", () => {
  const features = (replay) => {
    const { trace: built } = replay;
    const at = (name) => built.tickets.flatMap((ticket, index) => (ticket.outcome === name ? [index + 1] : [])).join(' ');
    return { tickets: built.tickets.length, labels: Object.keys(built.practice).join(' '), counts: OUTCOMES.map((name) => built.counts[name]).join(' '),
      shipped: `${built.shipped.teacher} ${built.shipped.student} ${built.shipped.lost}`, agree: `${built.agree} (${built.agreePercent}%)`,
      inherited: at('inherited'), bothWrong: at('both wrong'), own: at('own'), fixed: at('fixed'),
      weak: Object.keys(built.practice).find((label) => built.practice[label].inherited === built.counts.inherited) };
  };
  const [own, second, third] = [lessonReplay, ...further()].map(features);
  assert.deepEqual(own, { tickets: 20, labels: 'access billing bug', counts: '13 3 2 1 1', shipped: '75 70 5', agree: '16 (80%)', inherited: '3 10 17', bothWrong: '14', own: '8 12', fixed: '6', weak: 'access' });
  assert.deepEqual(second, { tickets: 18, labels: 'bags booking seat', counts: '10 3 2 2 1', shipped: '67 61 6', agree: '13 (72%)', inherited: '2 8 15', bothWrong: '6 17', own: '7 13', fixed: '10', weak: 'seat' });
  assert.deepEqual(third, { tickets: 15, labels: 'card fees loan', counts: '6 4 3 1 1', shipped: '60 47 13', agree: '10 (67%)', inherited: '2 4 8 13', bothWrong: '11', own: '5 6 12', fixed: '9', weak: 'fees' });
  const differing = (one, other) => Object.keys(one).filter((key) => one[key] !== other[key]).length;
  assert.deepEqual([Object.keys(own).length, differing(own, second), differing(own, third), differing(second, third)], [10, 10, 10, 10], 'each differs from the others in every feature');
});

test('each further input states its measured results in its captions, at a reading pace', () => {
  for (const replay of [lessonReplay, ...further()]) {
    const { data: input } = replay;
    const n = input.rows.length;
    const count = (name) => input.rows.filter((row) => named(row) === name).length;
    const teacherRight = count('right') + count('own'), studentRight = count('right') + count('fixed');
    const errors = n - studentRight;
    const weakLabels = [...new Set(input.rows.filter((row) => named(row) === 'inherited').map((row) => row[0]))];
    assert.equal(weakLabels.length, 1, `${replay.label}: every inherited error is a ticket of one label`);
    assert.deepEqual(captionsOf(replay), captionsFor(input.rows), `${replay.label}: the captions`);
    assert.ok(errors > 0 && teacherRight > 0);
    // What the captions claim, read from the tickets: errors of its own, more of them inherited, others where both are
    // wrong, fewer fixed than its own errors (so points were lost), and the points lost the difference of the two numbers.
    assert.ok(count('own') >= 2 && count('inherited') > count('own') && count('both wrong') >= 1 && count('fixed') >= 1 && count('fixed') < count('own') && count('right') >= 1, replay.label);
    assert.equal(Number(percent(teacherRight, n)) - Number(percent(studentRight, n)), Number(percent(teacherRight - studentRight, n)), `${replay.label}: the points lost are the difference of the two numbers`);
    for (const beat of replay.timeline.beats) {
      assert.ok(beat.caption.length / beat.duration <= 60, `${replay.label}, ${beat.kind}: ${(beat.caption.length / beat.duration).toFixed(1)} characters a second`);
      assert.ok(!/[\u2014\u2013]/.test(beat.caption));
    }
  }
});

test("each further input drops in its columns one after another, then marks the errors not the student's own, its own, and the rest, each in the order of the tickets", () => {
  for (const replay of further()) {
    const { trace: built } = replay;
    const intro = replay.beatOf('intro');
    const ys = built.tickets.map(() => []);
    const firsts = built.tickets.map(() => Infinity);
    for (const t of moments(intro)) {
      for (const box of drawnFor(replay, t).rects.filter((item) => item.color === COLOR.cell && item.w === CELL_W && item.h === CELL_H && item.alpha > 0 && item.y <= ROW_Y.label + 1e-9 && item.y >= ROW_Y.label - DROP - 1e-9)) {
        const index = Math.round((box.x - GRID_X) / PITCH);
        assert.ok(within(box.x, GRID_X + index * PITCH) && index < built.tickets.length, `${replay.label}: a column in its place, at ${t}`);
        ys[index].push(box.y);
        firsts[index] = Math.min(firsts[index], t);
      }
    }
    ys.forEach((seen, index) => {
      rising(seen, `${replay.label}: column ${index + 1}`);
      assert.ok(distinct(seen) >= 5 && within(seen.at(-1), ROW_Y.label), `${replay.label}: column ${index + 1} is seen dropping into place`);
      if (index) assert.ok(firsts[index] > firsts[index - 1], `${replay.label}: column ${index + 1} comes after column ${index}`);
    });
    assert.ok(replay.scene(intro.start + intro.duration - 1e-6).tickets.every((ticket) => ticket.shown === 1), `${replay.label}: every column is in place before the first step ends`);
    const firstMarked = built.tickets.map(() => Infinity);
    for (let t = replay.beatOf('shipped').start; t < replay.beatOf('verdict').start; t += 0.01) {
      replay.scene(t).tickets.forEach((ticket, index) => { if (ticket.marked > 0) firstMarked[index] = Math.min(firstMarked[index], t); });
    }
    for (const [kind, kinds] of [['errors', ['inherited', 'both wrong']], ['own', ['own']], ['rest', ['right', 'fixed']]]) {
      const beat = replay.beatOf(kind);
      const marked = built.tickets.flatMap((ticket, index) => (kinds.includes(ticket.outcome) ? [index] : []));
      marked.forEach((index, place) => {
        assert.ok(firstMarked[index] >= beat.start && firstMarked[index] < beat.start + beat.duration, `${replay.label}: ticket ${index + 1} (${built.tickets[index].outcome}) is marked in the ${kind} step`);
        if (place) assert.ok(firstMarked[index] > firstMarked[marked[place - 1]], `${replay.label}: ticket ${index + 1} is marked after ticket ${marked[place - 1] + 1}`);
      });
      const end = replay.scene(beat.start + beat.duration - 1e-6);
      for (const index of marked) assert.ok(end.tickets[index].marked === 1 && end.tickets[index].fly === 1, `${replay.label}: ticket ${index + 1} is marked and its copy has landed before the ${kind} step ends`);
      assert.deepEqual(end.tickets.filter((ticket) => ticket.marked > 0).length, built.tickets.filter((ticket) => ['inherited', 'both wrong', ...(kind === 'errors' ? [] : ['own']), ...(kind === 'rest' ? ['right', 'fixed'] : [])].includes(ticket.outcome)).length, `${replay.label}: only the tickets of the steps so far are marked at the end of the ${kind} step`);
      if (kind === 'rest') continue;
      for (const t of moments(beat)) assert.ok(replay.scene(t).tickets.filter((ticket) => ticket.marked > 0 && ticket.marked < 1).length <= 1, `${replay.label}: one ticket at a time at ${t}`);
    }
  }
});

test('each further input keeps the published timeline, and every sampled moment is consistent: its tickets, values in range, and steps that only add', () => {
  const kindsOf = (replay) => replay.timeline.beats.map((beat) => [beat.kind, beat.start, beat.duration]);
  for (const replay of further()) {
    assert.deepEqual(kindsOf(replay), kindsOf(lessonReplay), `${replay.label}: the same seven steps, as long as the lesson's`);
    let before = null;
    for (let t = 0; t <= replay.timeline.duration; t += 0.1) {
      const at = replay.scene(t);
      assert.ok(at.caption.length > 20);
      assert.equal(at.tickets.length, replay.trace.tickets.length);
      const values = [...at.tickets.flatMap((ticket) => [ticket.shown, ticket.marked, ticket.fly]), at.shipped.alpha, at.verdict.alpha, at.verdictLate, at.practice];
      for (const value of values) assert.ok(value >= 0 && value <= 1, `${replay.label} at ${t}`);
      if (before) values.forEach((value, index) => assert.ok(value >= before[index], `${replay.label}: nothing is taken back at ${t}`));
      for (const entry of at.counts) {
        assert.equal(entry.marked, at.tickets.filter((ticket) => ticket.outcome === entry.name && ticket.marked === 1).length);
        assert.equal(entry.landed, at.tickets.filter((ticket) => ticket.outcome === entry.name && ticket.fly === 1).length);
        assert.ok(entry.landed <= entry.marked && entry.marked <= entry.count, `${replay.label}: ${entry.name} at ${t}`);
      }
      if (at.tickets.some((ticket) => ticket.marked > 0)) assert.equal(at.shipped.alpha, 1, `${replay.label}: the breakdown follows the report at ${t}`);
      if (at.verdict.alpha > 0) assert.ok(at.tickets.every((ticket) => ticket.fly === 1), `${replay.label}: the verdict follows the last landing at ${t}`);
      before = values;
    }
  }
});

test("each further input grows each mark down from under its ticket, in the color of its outcome, and flies a copy of it into the next place of its outcome's bar, which grows by one place as it lands", () => {
  for (const replay of further()) {
    const { trace: built } = replay;
    const outcomesOf = built.tickets.map((ticket) => ticket.outcome);
    const rankAt = (index) => outcomesOf.slice(0, index).filter((name) => name === outcomesOf[index]).length;
    const heights = outcomesOf.map(() => []);
    const stage = outcomesOf.map(() => 'waiting');
    const shares = outcomesOf.map(() => []);
    for (const t of span(replay.beatOf('errors').start, replay.beatOf('verdict').start + 0.5)) {
      const drawn = drawnFor(replay, t);
      const at = replay.scene(t);
      for (const mark of drawn.rects.filter((item) => item.y === MARK_Y && item.w === CELL_W)) {
        const index = Math.round((mark.x - GRID_X) / PITCH);
        assert.ok(within(mark.x, GRID_X + index * PITCH) && mark.color === COLOR[outcomesOf[index]], `${replay.label}: the mark under ticket ${index + 1} is the color of ${outcomesOf[index]}`);
        heights[index].push(mark.h);
      }
      outcomesOf.forEach((name, index) => {
        const row = names.indexOf(name);
        const from = [GRID_X + index * PITCH, MARK_Y, CELL_W, MARK_H];
        const to = [BAR_X + rankAt(index) * UNIT, BAR_Y + row * BAR_PITCH, UNIT, UNIT_H];
        const copy = at.tickets[index].fly > 0 && at.tickets[index].fly < 1
          ? drawn.rects.find((item) => item.color === COLOR[name] && item.y > MARK_Y && [0, 1, 2, 3].every((k) => within([item.x, item.y, item.w, item.h][k], from[k] + (to[k] - from[k]) * ((item.y - from[1]) / (to[1] - from[1])), 1e-6)))
          : null;
        if (copy) { assert.notEqual(stage[index], 'landed', `${replay.label}: ticket ${index + 1}'s copy flies once`); stage[index] = 'flying'; shares[index].push((copy.y - from[1]) / (to[1] - from[1])); }
        else if (stage[index] === 'flying') stage[index] = 'landed';
      });
      names.forEach((name, row) => {
        const landed = outcomesOf.filter((each, index) => each === name && stage[index] === 'landed').length;
        const bar = drawn.rects.find((item) => within(item.x, BAR_X) && within(item.y, BAR_Y + row * BAR_PITCH) && item.h === UNIT_H && item.color === COLOR[name]);
        assert.equal(bar ? bar.w : 0, landed * UNIT, `${replay.label}: the ${name} bar holds its ${landed} landed copies at ${t}`);
        if (landed) assert.ok(visible(drawn).some((item) => item.text === String(landed) && within(item.x, GRID_X + 36 + landed * UNIT) && within(item.y, BAR_Y + row * BAR_PITCH + 12)), `${replay.label}: the ${name} bar is labelled ${landed} at ${t}`);
      });
    }
    heights.forEach((seen, index) => {
      rising(seen, `${replay.label}: mark ${index + 1}`);
      assert.ok(distinct(seen) >= 5 && within(seen.at(-1), MARK_H), `${replay.label}: mark ${index + 1} is seen growing to full height`);
    });
    shares.forEach((seen, index) => {
      rising(seen, `${replay.label}: ticket ${index + 1}'s copy`);
      assert.ok(stage[index] === 'landed' && distinct(seen) >= 5 && seen[0] < 0.15 && seen.at(-1) > 0.85, `${replay.label}: ticket ${index + 1}'s copy is seen flying the whole way to place ${rankAt(index) + 1} of the ${outcomesOf[index]} bar`);
    });
  }
});

test('each further input drops in the name and meaning of each outcome with its first mark, and the lines of what shipped, the verdict and the practice', () => {
  for (const replay of further()) {
    const { trace: built } = replay;
    const outcomesOf = built.tickets.map((ticket) => ticket.outcome);
    names.forEach((name, row) => {
      const firstMark = outcomesOf.indexOf(name);
      for (const [text, x] of [[name, LEFT], [built.notes[name], GRID_X + 330]]) {
        const ys = [];
        let seenAt = Infinity;
        let markAt = Infinity;
        for (const t of span(replay.beatOf('errors').start, replay.beatOf('verdict').start)) {
          if (replay.scene(t).tickets[firstMark].marked > 0) markAt = Math.min(markAt, t);
          const item = visible(drawnFor(replay, t)).find((each) => each.text === text && within(each.x, x));
          if (item) { ys.push(item.y); seenAt = Math.min(seenAt, t); }
        }
        rising(ys, `${replay.label}: ${text}`);
        assert.ok(distinct(ys) >= 5 && within(ys.at(-1), BAR_Y + row * BAR_PITCH + 12) && within(seenAt, markAt), `${replay.label}: "${text}" drops in with the mark of ticket ${firstMark + 1}`);
      }
    });
    for (const [kind, prefix, rest] of [['shipped', 'what shipped reported', 184], ['verdict', 'the student agrees with the teacher', 344], ['verdict', `of its ${built.errors} errors`, 362], ['practice', 'practice, by label', 392]]) {
      const ys = [];
      for (const t of moments(replay.beatOf(kind))) { const item = visible(drawnFor(replay, t)).find((each) => each.text.startsWith(prefix)); if (item) ys.push(item.y); }
      rising(ys, `${replay.label}: ${prefix}`);
      assert.ok(distinct(ys) >= 5 && within(ys.at(-1), rest), `${replay.label}: "${prefix}" drops into place`);
    }
  }
});

test('each further input finishes on its grid, its bars, its verdict and its practice line, every text in its place, on the canvas and apart', () => {
  for (const replay of further()) {
    const { trace: built, data: input } = replay;
    const n = input.rows.length;
    const count = (name) => input.rows.filter((row) => named(row) === name).length;
    const end = replay.scene(replay.timeline.duration);
    assert.equal(end.finished, true);
    assert.ok(end.tickets.every((ticket) => ticket.shown === 1 && ticket.marked === 1 && ticket.fly === 1));
    assert.deepEqual([end.practice, end.verdict.alpha, end.verdictLate, end.shipped.alpha], [1, 1, 1, 1]);
    const teacherRight = count('right') + count('own'), studentRight = count('right') + count('fixed');
    // Every text of the finished picture where it stands: the title, the names of the rows and the key as in the lesson's
    // own, the boxes of these tickets, the report, a bar for each outcome with its meaning and count, the verdict, and the
    // practice line.
    const wanted = [
      ["for every ticket the student gets wrong: is the error its own, or the teacher's?", LEFT, 36],
      ...['label', 'teacher', 'student'].map((row) => [row, LEFT, ROW_Y[row] + 14]), ['outcome', LEFT, MARK_Y + 13],
      ...input.rows.flatMap((ticket, index) => ['label', 'teacher', 'student'].map((row, place) => [boxText(ticket[place]), GRID_X + index * PITCH + CELL_W / 2, ROW_Y[row] + 13])),
      [`what shipped reported: the teacher is right on ${percent(teacherRight, n)}%, the student on ${percent(studentRight, n)}%, so ${percent(teacherRight - studentRight, n)} points were lost`, LEFT, 184],
      ...OUTCOMES.flatMap((name, row) => [[name, LEFT, BAR_Y + row * BAR_PITCH + 12], [data.notes[name], GRID_X + 330, BAR_Y + row * BAR_PITCH + 12],
        [String(count(name)), GRID_X + 36 + count(name) * UNIT, BAR_Y + row * BAR_PITCH + 12]]),
      [`the student agrees with the teacher on ${count('right') + count('inherited')} of ${n} tickets (${percent(count('right') + count('inherited'), n)}%)`, LEFT, 344],
      [`of its ${n - studentRight} errors, ${count('inherited')} are inherited and ${count('own')} are its own; a perfect copy of the teacher gets ${teacherRight} right, the student ${studentRight}`, LEFT, 362],
      [practiceText(input.rows), LEFT, 392],
      ['an answer that is not the label', LEFT + 30, 443], ['an inherited error can only be cured where it came from: in the teacher, or in its labels', LEFT, 468],
    ];
    const picture = drawnFor(replay, replay.timeline.duration);
    const sorted = (rows) => rows.map((row) => JSON.stringify(row)).sort();
    assert.deepEqual(sorted(picture.texts.map((item) => [item.text, item.x, item.y])), sorted(wanted), `${replay.label}: the texts of the finished picture`);
    // The boxes and marks of these tickets and a bar as long as each count; each box framed in red where its answer is not
    // the label, in the color of the frames of the labels where it is.
    assert.deepEqual([picture.rects[0].x, picture.rects[0].y, picture.rects[0].w, picture.rects[0].h], [0, 0, W, H]);
    const rects = [
      ...input.rows.flatMap((ticket, index) => [...['label', 'teacher', 'student'].map((row) => [GRID_X + index * PITCH, ROW_Y[row], CELL_W, CELL_H, COLOR.cell]),
        [GRID_X + index * PITCH, MARK_Y, CELL_W, MARK_H, COLOR[named(ticket)]]]),
      ...OUTCOMES.map((name, row) => [BAR_X, BAR_Y + row * BAR_PITCH, count(name) * UNIT, UNIT_H, COLOR[name]]),
    ];
    assert.deepEqual(sorted(picture.rects.slice(1).map((item) => [item.x, item.y, item.w, item.h, item.color])), sorted(rects), `${replay.label}: the boxes, the marks and the bars`);
    const frameOf = (index, row) => picture.strokes.find((item) => within(item.x, GRID_X + index * PITCH + 0.5) && within(item.y, ROW_Y[row] + 0.5) && within(item.w, CELL_W - 1) && within(item.h, CELL_H - 1));
    const line = frameOf(0, 'label').color;
    assert.notEqual(line, COLOR.own);
    input.rows.forEach((ticket, index) => {
      assert.equal(frameOf(index, 'label').color, line, `${replay.label}: the frame of label ${index + 1}`);
      for (const [row, place] of [['teacher', 1], ['student', 2]]) assert.equal(frameOf(index, row).color, ticket[place] === ticket[0] ? line : COLOR.own, `${replay.label}: the frame of the ${row}'s answer to ticket ${index + 1}`);
    });
    assert.equal(picture.strokes.length, 3 * n + 1, `${replay.label}: a frame for each box, and the key's`);
    const boxes = picture.texts.filter((item) => item.alpha > 0).map(boxOf);
    for (const box of boxes) assert.ok(box.left >= 0 && box.right <= W && box.top >= 0 && box.bottom <= H, `${replay.label}: ${box.text} on the canvas`);
    boxes.forEach((one, index) => boxes.slice(index + 1).forEach((other) => assert.ok(apart(one, other), `${replay.label}: "${one.text}" and "${other.text}" do not touch`)));
    // At every moment each text is on the canvas, and at the end of each step, when nothing is moving, the texts stand apart.
    for (let t = 0; t <= replay.timeline.duration; t += 0.1) {
      for (const box of visible(drawnFor(replay, t)).map(boxOf)) assert.ok(box.left >= 0 && box.right <= W && box.top >= 0 && box.bottom <= H, `${replay.label} at ${t}: ${box.text} on the canvas`);
    }
    for (const beat of replay.timeline.beats) {
      const still = visible(drawnFor(replay, beat.start + beat.duration - 0.01)).map(boxOf);
      still.forEach((one, index) => still.slice(index + 1).forEach((other) => assert.ok(apart(one, other), `${replay.label}, end of ${beat.kind}: "${one.text}" and "${other.text}" do not touch`)));
    }
  }
});

const LIMIT_CASES = (() => {
  const own = data;
  const [airline, bank] = alternateInputs;
  const notes = structuredClone(own.notes);
  const but = (base, changes) => ({ ...structuredClone(base), ...structuredClone(changes) });
  const without = (base, name) => Object.fromEntries(Object.entries(structuredClone(base)).filter(([key]) => key !== name));
  const withRows = (base, change) => { const copy = structuredClone(base); change(copy.rows); return copy; };
  const setAt = (index, field, value) => (rows) => { rows[index][field] = value; };
  const renamed = (base, old, name) => ({ ...structuredClone(base), rows: base.rows.map((row) => row.map((word) => (word === old ? name : word))) });
  return [
    ["the lesson's tickets", own],
    ['the airline desk', airline],
    ['the bank', bank],
    ['nine tickets under two labels, the fewest the captions allow', streamOf(2, 3, 2, 1, 1)],
    ['one ticket where both are right', streamOf(1, 4, 2, 1, 1)],
    ['the student fixing one fewer than its own errors', streamOf(10, 4, 3, 1, 2)],
    ['a label named constructor', renamed(own, 'access', 'constructor')],
    ['a label in capitals', renamed(own, 'access', 'Access')],
    ['a label with a digit', renamed(own, 'access', 'tier2')],
    ['an answer that is no label', withRows(own, setAt(13, 1, 'spam'))],
    ['a practice line that ends at its margin', renamed(own, 'access', 'accountaccessrequest')],
    ['an input without its notes', without(own, 'notes')],
    ['an input with a key more', but(own, { seed: 3 })],
    ['an input with a key renamed', { tickets: structuredClone(own.rows), notes }],
    ['a list for the input', [structuredClone(own)]],
    ['no input at all', null],
    ['a note reworded', but(own, { notes: { ...notes, right: 'both get it right' } })],
    ['the notes in another order', but(own, { notes: Object.fromEntries(Object.entries(notes).reverse()) })],
    ['a note missing', but(own, { notes: Object.fromEntries(Object.entries(notes).filter(([name]) => name !== 'fixed')) })],
    ['the notes as text', but(own, { notes: 'right, inherited, own, both wrong, fixed' })],
    ['twenty-one tickets', withRows(own, (rows) => rows.push(['bug', 'bug', 'bug']))],
    ['the tickets as text', but(own, { rows: 'billing billing billing' })],
    ['a ticket of two answers', withRows(own, (rows) => { rows[4] = ['bug', 'bug']; })],
    ['a ticket of four answers', withRows(own, (rows) => { rows[4] = ['bug', 'bug', 'bug', 'bug']; })],
    ['a label that is a number', withRows(own, setAt(4, 0, 7))],
    ['an answer of two words', withRows(own, setAt(13, 1, 'sign in'))],
    ["a student's answer of two words", withRows(own, setAt(13, 2, 'sign in'))],
    ['an empty answer', withRows(own, setAt(13, 1, ''))],
    ['an answer that is a number', withRows(own, setAt(13, 1, 7))],
    ['an answer that starts with a digit', withRows(own, setAt(13, 1, '2fa'))],
    ['an answer with a hyphen', withRows(own, setAt(13, 1, 'sign-in'))],
    ['an answer written as a list', withRows(own, setAt(13, 1, ['sign']))],
    ['a ticket written as an object', withRows(own, (rows) => { rows[4] = { label: 'bug', teacher: 'bug', student: 'bug' }; })],
    ['two answers that show alike', withRows(own, setAt(5, 1, 'bills'))],
    ['an answer that shows as the short name of another', withRows(own, setAt(13, 1, 'acc'))],
    ["one error of the student's own", streamOf(13, 3, 1, 1, 1)],
    ["as many inherited errors as the student's own", streamOf(12, 2, 2, 1, 1)],
    ['no ticket where both are wrong', streamOf(14, 3, 2, 0, 1)],
    ['no ticket the student fixes', streamOf(14, 3, 2, 1, 0)],
    ['as many tickets fixed as errors of its own', streamOf(12, 3, 2, 1, 2)],
    ['no ticket where both are right', streamOf(0, 3, 2, 1, 1)],
    ['six errors where the teacher is wrong as well', streamOf(10, 4, 3, 2, 1)],
    ['one label', { rows: [...Array(3).fill(['billing', 'bug', 'bug']), ['billing', 'bug', 'access'], ['billing', 'billing', 'bug'], ['billing', 'billing', 'access'],
      ['billing', 'bug', 'billing'], ...Array(6).fill(['billing', 'billing', 'billing'])].map((row) => [...row]), notes }],
    ['inherited errors under two labels', withRows(own, setAt(2, 0, 'billing'))],
    ["eight tickets, where the points lost are 12.5 and the teacher's 37.5% prints as 38 in both", streamOf(1, 3, 2, 1, 1)],
    ["sixteen tickets, where the teacher's share is 62.5%", streamOf(8, 3, 2, 2, 1)],
    ["sixteen tickets, where the student's share is 62.5%", streamOf(9, 3, 2, 1, 1)],
    ['sixteen tickets, where the two agree on 62.5%', streamOf(6, 4, 3, 1, 2)],
    ['eighteen tickets, where the points lost print one more than the difference', streamOf(11, 3, 2, 1, 1)],
    ['a practice line a character past its margin', renamed(own, 'access', 'accountaccessrequests')],
    ['no tickets at all', but(own, { rows: [] })],
    ['several limits at once', withRows(but(own, { notes: { ...notes, own: 'its own' } }), setAt(2, 0, 'billing'))],
  ];
})();

// What the model says of each test set at an edge it refuses, word for word; the test sets at an edge it draws are not here.
const REFUSALS = {
  "an input without its notes":
    "the input is an object of exactly rows and notes",
  "an input with a key more":
    "the input is an object of exactly rows and notes",
  "an input with a key renamed":
    "the input is an object of exactly rows and notes",
  "a list for the input":
    "the input is an object of exactly rows and notes",
  "no input at all":
    "the input is an object of exactly rows and notes",
  "a note reworded":
    "the notes are the five outcomes that outcome() names, right, inherited, own, both wrong, fixed, in the order of their bars, each with what it means",
  "the notes in another order":
    "the notes are the five outcomes that outcome() names, right, inherited, own, both wrong, fixed, in the order of their bars, each with what it means",
  "a note missing":
    "the notes are the five outcomes that outcome() names, right, inherited, own, both wrong, fixed, in the order of their bars, each with what it means",
  "the notes as text":
    "the notes are the five outcomes that outcome() names, right, inherited, own, both wrong, fixed, in the order of their bars, each with what it means",
  "twenty-one tickets":
    "21 tickets: 20 columns fill the width, and the boxes of a 21st would end at 911 px of the 900",
  "the tickets as text":
    "the tickets are \"billing billing billing\", where a list is drawn as one column for each ticket",
  "a ticket of two answers":
    "the ticket [\"bug\",\"bug\"]: a ticket is its label, the teacher's answer and the student's, each a word of letters and digits that starts with a letter, which its box shows by its short name or its first four characters",
  "a ticket of four answers":
    "the ticket [\"bug\",\"bug\",\"bug\",\"bug\"]: a ticket is its label, the teacher's answer and the student's, each a word of letters and digits that starts with a letter, which its box shows by its short name or its first four characters",
  "a label that is a number":
    "the ticket [7,\"bug\",\"bug\"]: a ticket is its label, the teacher's answer and the student's, each a word of letters and digits that starts with a letter, which its box shows by its short name or its first four characters",
  "an answer of two words":
    "the ticket [\"access\",\"sign in\",\"billing\"]: a ticket is its label, the teacher's answer and the student's, each a word of letters and digits that starts with a letter, which its box shows by its short name or its first four characters",
  "a student's answer of two words":
    "the ticket [\"access\",\"bug\",\"sign in\"]: a ticket is its label, the teacher's answer and the student's, each a word of letters and digits that starts with a letter, which its box shows by its short name or its first four characters",
  "an empty answer":
    "the ticket [\"access\",\"\",\"billing\"]: a ticket is its label, the teacher's answer and the student's, each a word of letters and digits that starts with a letter, which its box shows by its short name or its first four characters",
  "an answer that is a number":
    "the ticket [\"access\",7,\"billing\"]: a ticket is its label, the teacher's answer and the student's, each a word of letters and digits that starts with a letter, which its box shows by its short name or its first four characters",
  "an answer that starts with a digit":
    "the ticket [\"access\",\"2fa\",\"billing\"]: a ticket is its label, the teacher's answer and the student's, each a word of letters and digits that starts with a letter, which its box shows by its short name or its first four characters",
  "an answer with a hyphen":
    "the ticket [\"access\",\"sign-in\",\"billing\"]: a ticket is its label, the teacher's answer and the student's, each a word of letters and digits that starts with a letter, which its box shows by its short name or its first four characters",
  "an answer written as a list":
    "the ticket [\"access\",[\"sign\"],\"billing\"]: a ticket is its label, the teacher's answer and the student's, each a word of letters and digits that starts with a letter, which its box shows by its short name or its first four characters",
  "a ticket written as an object":
    "the ticket {\"label\":\"bug\",\"teacher\":\"bug\",\"student\":\"bug\"}: a ticket is its label, the teacher's answer and the student's, each a word of letters and digits that starts with a letter, which its box shows by its short name or its first four characters",
  "two answers that show alike":
    "billing and bills both show as bill: each box names one answer",
  "an answer that shows as the short name of another":
    "access and acc both show as acc: each box names one answer",
  "one error of the student's own":
    "the student has 1 error of its own: the caption speaks of those errors, so two or more",
  "as many inherited errors as the student's own":
    "2 inherited errors against 2 of the student's own: the caption says only 2 are its own, and the lesson that more of the errors are inherited",
  "no ticket where both are wrong":
    "0 tickets where both are wrong in different ways: the caption says that on so many more the teacher is wrong as well, at least one",
  "no ticket the student fixes":
    "the student fixes 0 tickets against 2 errors of its own: the caption counts the tickets it fixes, at least one, and says points were lost, so fewer than its own errors",
  "as many tickets fixed as errors of its own":
    "the student fixes 2 tickets against 2 errors of its own: the caption counts the tickets it fixes, at least one, and says points were lost, so fewer than its own errors",
  "no ticket where both are right":
    "0 tickets where both are right: the caption counts them, at least one",
  "six errors where the teacher is wrong as well":
    "6 errors where the teacher is wrong as well: the step that marks them, one every 0.8 s, has room for 5, and a sixth would still be flying when it ends",
  "one label":
    "1 label: the practice variation makes the breakdown for each label, and its caption sets the tickets of one apart from the others, so two or more",
  "inherited errors under two labels":
    "inherited errors on tickets of billing and access: the caption says they are all tickets of one label",
  "eight tickets, where the points lost are 12.5 and the teacher's 37.5% prints as 38 in both":
    "1 of 8 tickets, the points lost, is 12.5%, exactly halfway between two whole percents: JavaScript rounds it up to 13 and Python to the even 12, so the two would print it apart",
  "sixteen tickets, where the teacher's share is 62.5%":
    "10 of 16 tickets, the teacher's share, is 62.5%, exactly halfway between two whole percents: JavaScript rounds it up to 63 and Python to the even 62, so the two would print it apart",
  "sixteen tickets, where the student's share is 62.5%":
    "10 of 16 tickets, the student's share, is 62.5%, exactly halfway between two whole percents: JavaScript rounds it up to 63 and Python to the even 62, so the two would print it apart",
  "sixteen tickets, where the two agree on 62.5%":
    "10 of 16 tickets, where the two agree, is 62.5%, exactly halfway between two whole percents: JavaScript rounds it up to 63 and Python to the even 62, so the two would print it apart",
  "eighteen tickets, where the points lost print one more than the difference":
    "the teacher is right on 72% and the student on 67%, 5 points apart, and the points lost print as 6: the caption would say that 6 points were lost between those two numbers",
  "a practice line a character past its margin":
    "the practice line is 134 characters, which end at 872.2 px, past 872: it keeps the margin of 28 px on the right that it keeps on the left",
  "no tickets at all":
    "the student has 0 errors of its own: the caption speaks of those errors, so two or more",
  "several limits at once":
    "the notes are the five outcomes that outcome() names, right, inherited, own, both wrong, fixed, in the order of their bars, each with what it means",
};

test('the further inputs are drawn only within the limits: each test set at an edge is drawn, or refused with its reason', () => {
  assert.deepEqual([LIMIT_CASES.length, new Set(LIMIT_CASES.map(([name]) => name)).size], [52, 52]);
  const refused = {};
  for (const [name, input] of LIMIT_CASES) {
    let built;
    try { built = buildTrace(input); } catch (error) {
      assert.ok(error.message.startsWith(PREFIX), `${name}: ${error.message}`);
      refused[name] = error.message.slice(PREFIX.length);
      continue;
    }
    // A test set drawn at an edge says what its tickets hold, at a reading pace, and draws every box as its answer
    // reads, with every text on the canvas and apart.
    const laid = buildTimeline(built);
    assert.ok(laid.beats.every((beat) => beat.caption.length / beat.duration <= 60), `${name}: a drawn test set keeps the pace`);
    assert.deepEqual(laid.beats.map((beat) => beat.caption), captionsFor(input.rows), `${name}: the captions say what the tickets hold`);
    const texts = frame(W, H, (seconds) => sceneAt(laid, built, input, seconds), drawScene, laid.duration).texts;
    input.rows.forEach((ticket, index) => ['label', 'teacher', 'student'].forEach((row, place) => assert.ok(texts.some((item) => item.text === boxText(ticket[place])
      && within(item.x, GRID_X + index * PITCH + CELL_W / 2) && within(item.y, ROW_Y[row] + 13)), `${name}: the ${row} box of ticket ${index + 1} shows ${boxText(ticket[place])}`)));
    assert.ok(texts.some((item) => item.text === practiceText(input.rows) && within(item.y, 392)), `${name}: the practice line`);
    const boxes = texts.map(boxOf);
    for (const box of boxes) assert.ok(box.left >= 0 && box.right <= W && box.top >= 0 && box.bottom <= H, `${name}: ${box.text} on the canvas`);
    boxes.forEach((one, index) => boxes.slice(index + 1).forEach((other) => assert.ok(apart(one, other), `${name}: "${one.text}" and "${other.text}" do not touch`)));
  }
  assert.deepEqual(refused, REFUSALS);
  assert.equal(LIMIT_CASES.length - Object.keys(refused).length, 11, 'eleven test sets at an edge are drawn');
  assert.deepEqual(new Set(Object.values(refused).map(keyOf)), new Set(KEYS.map(([key]) => key).filter((key) => key !== 'pace')), 'every limit but the pace refuses a test set');
  // The edge of the practice line: 133 characters end at 865.9 px, and a 134th would end at 872.2, past the margin at 872.
  const line = (name) => practiceText(LIMIT_CASES.find(([each]) => each === name)[1].rows).length;
  assert.deepEqual([line('a practice line that ends at its margin'), line('a practice line a character past its margin')], [133, 134]);
});

test('the further inputs: of every set of the five counts up to 21 tickets the limits draw 44, and each of them lands every mark of a step before the step ends, its texts on the canvas and apart', () => {
  const tally = {};
  const drawnSets = [];
  for (let right = 0; right <= 21; right += 1) {
    for (let inherited = 0; inherited <= 21 - right; inherited += 1) {
      for (let own = 0; own <= 21 - right - inherited; own += 1) {
        for (let bothWrong = 0; bothWrong <= 21 - right - inherited - own; bothWrong += 1) {
          for (let fixed = 0; fixed <= 21 - right - inherited - own - bothWrong; fixed += 1) {
            const input = streamOf(right, inherited, own, bothWrong, fixed);
            let built;
            try { built = buildTrace(input); } catch (error) {
              assert.ok(error.message.startsWith(PREFIX), error.message);
              const key = keyOf(error.message.slice(PREFIX.length));
              tally[key] = (tally[key] ?? 0) + 1;
              continue;
            }
            tally.drawn = (tally.drawn ?? 0) + 1;
            drawnSets.push([right, inherited, own, bothWrong, fixed]);
            const laid = buildTimeline(built);
            for (const [kind, kinds] of [['intro', null], ['errors', ['inherited', 'both wrong']], ['own', ['own']], ['rest', ['right', 'fixed']]]) {
              const beat = laid.beats.find((each) => each.kind === kind);
              const at = sceneAt(laid, built, input, beat.start + beat.duration - 1e-6);
              const done = kinds === null ? at.tickets.every((ticket) => ticket.shown === 1) : at.tickets.filter((ticket) => kinds.includes(ticket.outcome)).every((ticket) => ticket.fly === 1);
              assert.ok(done, `${[right, inherited, own, bothWrong, fixed]}: the ${kind} step is over before it ends`);
            }
            const boxes = frame(W, H, (seconds) => sceneAt(laid, built, input, seconds), drawScene, laid.duration).texts.map(boxOf);
            for (const box of boxes) assert.ok(box.left >= 0 && box.right <= W && box.top >= 0 && box.bottom <= H, `${[right, inherited, own, bothWrong, fixed]}: ${box.text}`);
            boxes.forEach((one, index) => boxes.slice(index + 1).forEach((other) => assert.ok(apart(one, other), `${[right, inherited, own, bothWrong, fixed]}: "${one.text}" and "${other.text}"`)));
          }
        }
      }
    }
  }
  assert.deepEqual(tally, { tickets: 12650, own: 19481, inherited: 24817, 'both wrong': 2160, fixed: 4497, right: 564, 'errors step': 1553, halfway: 6, lost: 8, drawn: 44 });
  assert.deepEqual([...new Set(drawnSets.map((counts) => counts.reduce((sum, value) => sum + value, 0)))].sort((a, b) => a - b), [9, 10, 11, 12, 13, 14, 15, 17, 18, 19, 20]);
  assert.deepEqual([Math.max(...drawnSets.map((counts) => counts[0])), Math.max(...drawnSets.map((counts) => counts[0] + counts[4])), Math.max(...drawnSets.map((counts) => counts[2])), Math.max(...drawnSets.map((counts) => counts[1]))], [13, 14, 3, 4],
    'at most 13 where both are right, 14 in the step of the rest, 3 errors of its own and 4 inherited');
});

test('the further inputs: no test set the limits accept has a caption faster than 45.7 characters a second, so the check of the pace refuses nothing the other limits let through', () => {
  // The captions depend on the five counts, and the last also on the weak label: its name, which only the practice line
  // bounds, how many of its tickets the teacher gets right, and how many it has. So the longest name goes with one other
  // label of one letter, and every way to split the other outcomes between the two labels is tried, with the name as
  // long as a practice line of 133 characters allows.
  const rowsOf = (counts, weak, split) => OUTCOMES.flatMap((kind, place) => Array.from({ length: counts[place] }, (_, index) => {
    const label = kind === 'inherited' || index < (split[kind] ?? 0) ? weak : 'b';
    const other = label === weak ? 'b' : weak;
    return { right: [label, label, label], inherited: [label, other, other], own: [label, label, other], 'both wrong': [label, other, 'c'], fixed: [label, other, label] }[kind];
  }));
  const widest = Array(7).fill(0);
  // The sets of counts the limits draw (the test above counts them over every set up to 21 tickets): within these
  // bounds, since a sixth error where the teacher is wrong as well, or a fourth of the student's own, is refused.
  const sets = [];
  for (let right = 0; right <= 20; right += 1) for (let inherited = 0; inherited <= 5; inherited += 1) for (let own = 0; own <= 4; own += 1) {
    for (let bothWrong = 0; bothWrong <= 5; bothWrong += 1) for (let fixed = 0; fixed <= 4; fixed += 1) {
      if (right + inherited + own + bothWrong + fixed > 20) continue;
      try { buildTrace(streamOf(right, inherited, own, bothWrong, fixed)); sets.push([right, inherited, own, bothWrong, fixed]); } catch (error) { assert.ok(error.message.startsWith(PREFIX), error.message); }
    }
  }
  assert.equal(sets.length, 44);
  let tried = 0;
  for (const counts of sets) {
    const [right, , own, bothWrong, fixed] = counts;
    for (let a = 0; a <= right; a += 1) for (let b = 0; b <= own; b += 1) for (let c = 0; c <= bothWrong; c += 1) for (let d = 0; d <= fixed; d += 1) {
      if (a + b + c + d === right + own + bothWrong + fixed) continue; // the other label needs a ticket
      const split = { right: a, own: b, 'both wrong': c, fixed: d };
      const length = 134 - practiceText(rowsOf(counts, 'w', split)).length;
      let built;
      try { built = buildTrace({ rows: rowsOf(counts, 'w'.repeat(Math.max(1, length)), split), notes: structuredClone(data.notes) }); } catch (error) {
        assert.ok(error.message.startsWith(PREFIX), error.message);
        continue;
      }
      tried += 1;
      buildTimeline(built).beats.forEach((beat, index) => { widest[index] = Math.max(widest[index], beat.caption.length / beat.duration); });
    }
  }
  assert.ok(tried > 500, `${tried} test sets drawn`);
  assert.deepEqual(widest.map((pace) => Math.round(pace * 10) / 10), [33, 36.5, 39.1, 31.7, 26, 37.7, 45.7]);
});
