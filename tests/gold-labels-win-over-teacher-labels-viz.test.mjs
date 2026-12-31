// The lesson animation must replay the real merges: its trace is compared with
// the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import { near as close, micro, frame, momentsOf } from './helpers/lesson-motion.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, merged, mergedShipped, disagreements, trainingTable, W, H, FLY, X_TEACHER, X_GOLD, X_SHIPPED, X_RULE, PILL, ROW_Y, ROW_STEP, ROW_H, COUNT_BAR } from '../scenarios/gold-labels-win-over-teacher-labels/visuals/goldFirstModel.js';

const at = (relative) => new URL(`../scenarios/gold-labels-win-over-teacher-labels/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(at('labels.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(at('expected-trace.json'), 'utf8'));
const output = fs.readFileSync(at('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(at('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const { gold: GOLD, teacher: TEACHER } = data;
const EVERY = [...new Set([...Object.keys(GOLD), ...Object.keys(TEACHER)])].sort();
// The rule, ticket by ticket: the gold label if a person gave one, and the teacher's label otherwise.
const byRule = (gold, teacher) => Object.fromEntries([...new Set([...Object.keys(gold), ...Object.keys(teacher)])].map((id) => [id, id in gold ? [gold[id], 'gold'] : [teacher[id], 'teacher']]));
// What shipped, ticket by ticket: the teacher's label if the teacher gave one.
const asShipped = (gold, teacher) => Object.fromEntries([...new Set([...Object.keys(gold), ...Object.keys(teacher)])].map((id) => [id, id in teacher ? teacher[id] : gold[id]]));
// A context that writes down the text that is drawn, with its place and its color.
function recorder() {
  const calls = new Set();
  const written = [];
  const state = {};
  const ctx = new Proxy({}, {
    get: (target, key) => (key === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(key));
      if (key === 'fillText' && (state.globalAlpha ?? 1) > 0.5) written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle });
      return undefined;
    }),
    set: (target, key, value) => { state[key] = value; return true; },
  });
  return { ctx, calls, written };
}

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  const cases = [[GOLD, TEACHER], [{}, TEACHER], [GOLD, {}], [{}, {}], [{ b: 'x', a: 'y' }, { a: 'z', c: 'x', b: 'x' }], [TEACHER, GOLD]];
  for (const [gold, teacher] of cases) {
    assert.deepEqual(merged(gold, teacher), byRule(gold, teacher));
    assert.deepEqual(mergedShipped(gold, teacher), asShipped(gold, teacher));
    const differ = disagreements(gold, teacher);
    assert.deepEqual(differ.map(([id]) => id), Object.keys(gold).filter((id) => id in teacher && teacher[id] !== gold[id]), 'in the order of the gold labels');
    for (const [id, ours, theirs] of differ) assert.deepEqual([ours, theirs], [gold[id], teacher[id]]);
    assert.deepEqual(Object.keys(mergedShipped(gold, teacher)).filter((id) => mergedShipped(gold, teacher)[id] !== merged(gold, teacher)[id][0]).sort(), differ.map(([id]) => id).sort(),
      'the two tables differ exactly where the sources disagree');
  }
  assert.deepEqual(Object.keys(mergedShipped(GOLD, TEACHER)), ['t02', 't05', 't07', 't09', 't11', 't01', 't03', 't04', 't06', 't08', 't10'], 'a key keeps its first place');
  assert.deepEqual(disagreements(GOLD, TEACHER), [['t05', 'chargeback', 'refund'], ['t09', 'refund', 'billing']]);
  assert.deepEqual(Object.keys(trainingTable(GOLD, TEACHER, ['t05', 't07'])), ['t01', 't02', 't03', 't04', 't06', 't08', 't09', 't10', 't11']);
  assert.deepEqual(trainingTable(GOLD, TEACHER, []), merged(GOLD, TEACHER));
  assert.deepEqual([Object.keys(GOLD).length, Object.keys(TEACHER).length], [5, 10], 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty-four seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['intro', 'shippedGold', 'shippedTeacher', 'shippedCount', 'ruleTeacher', 'ruleGold', 'differ', 'practice']);
});

test('captions state the measured results, in the numbers the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['The teacher labeled 10 tickets, and people labeled 5 by hand. Both labeled 4 of them, and one ticket has a gold label only',
    'As shipped, the merge starts from the gold labels: 5 tickets have one',
    "Then the teacher's labels are written over them. Where both have a label the later one wins, so t05 and t09 lose the label that a person gave them",
    '3 of 5 gold labels are left in the table. The other 2 were corrections of the teacher',
    "With the rule, the teacher's labels go in first, each with its source",
    'a ticket that a person labeled keeps that label. 5 of 5 gold labels are in the table',
    'they disagree on 2 of 4 tickets: t05 and t09',
    't05 and t07 are held out for evaluation, so they stay out of the training table, which has 9 tickets']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ['t05     refund    chargeback  refund      chargeback    gold   as shipped, the gold label was replaced',
    't09     billing   refund      billing     refund        gold   as shipped, the gold label was replaced', 't11     -         chargeback  chargeback  chargeback    gold',
    'gold labels in the table: 3 of 5 as shipped, 5 of 5 with the rule', 'sources with the rule: 5 gold, 6 teacher', 'both labeled 4 tickets, and disagree on 2:',
    '  t05: gold says chargeback, the teacher says refund', '  t09: gold says refund, the teacher says billing']) assert.ok(output.includes(printed), printed);
  for (const printed of ['held out for evaluation: t05 t07', "the training table: 9 tickets, 3 with a gold label and 6 with the teacher's", 't09 is in it with the label refund, from gold']) assert.ok(practiceOutput.includes(printed), printed);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('each merge is played in its two passes, and the second pass waits for the first', () => {
  const order = { gold: Object.keys(GOLD), teacher: Object.keys(TEACHER) };
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where = `at ${t.toFixed(2)}`;
    const row = (id) => now.rows.find((entry) => entry.id === id);
    // Inside a pass, the labels are written in the order of the dictionary they are read from.
    for (const [key, source] of [['shippedGold', 'gold'], ['shippedTeacher', 'teacher'], ['ruleTeacher', 'teacher'], ['ruleGold', 'gold']]) {
      const values = order[source].map((id) => row(id)[key]);
      for (let index = 1; index < values.length; index += 1) assert.ok(values[index - 1] >= values[index], `${key} in order ${where}`);
      for (const entry of now.rows) if (!order[source].includes(entry.id)) assert.equal(entry[key], 0, `${entry.id} has no ${source} label ${where}`);
    }
    const all = (key, source) => order[source].every((id) => row(id)[key] === 1);
    const any = (key) => now.rows.some((entry) => entry[key] > 0);
    if (any('shippedGold')) assert.ok(now.rows.every((entry) => entry.shown === 1), `the labels are on show before they are merged ${where}`);
    if (any('shippedTeacher')) assert.ok(all('shippedGold', 'gold'), `as shipped, the gold labels go in first ${where}`);
    if (now.shippedCount > 0) assert.ok(all('shippedTeacher', 'teacher'), where);
    if (any('ruleTeacher')) assert.equal(now.shippedCount, 1, `the rule is played after the shipped merge is counted ${where}`);
    if (any('ruleGold')) assert.ok(all('ruleTeacher', 'teacher'), `with the rule, the teacher's labels go in first ${where}`);
    if (now.ruleCount > 0) assert.ok(all('ruleGold', 'gold'), where);
    if (now.differing > 0) assert.equal(now.ruleCount, 1, where);
    if (now.practiceLine > 0 || now.rows.some((entry) => entry.held > 0)) assert.equal(now.differing, 1, where);
  }
  const between = scene(beatOf('shippedTeacher').start + 0.2);
  assert.ok(between.rows.every((entry) => entry.shippedTeacher === 0) && between.rows.filter((entry) => entry.shippedGold === 1).length === 5, 'between the two passes, the table holds the five gold labels');
});

test('the label drawn in each merged column is the label of the function, in the color of its source', () => {
  const { ctx, written } = recorder();
  drawScene(ctx, scene(timeline.duration));
  const shipped = mergedShipped(GOLD, TEACHER);
  const labels = merged(GOLD, TEACHER);
  const column = (x) => written.filter((entry) => entry.x === x && entry.y > 70 && entry.y < 360).map((entry) => [entry.text, entry.color]);
  // A gold label is written dark on its filled box, and a label of the teacher light inside its outline.
  const ink = (source) => (source === 'gold' ? '#0d1119' : '#e9edf6');
  assert.deepEqual(column(96 + 48), EVERY.filter((id) => id in TEACHER).map((id) => [TEACHER[id], ink('teacher')]));
  assert.deepEqual(column(206 + 48), EVERY.filter((id) => id in GOLD).map((id) => [GOLD[id], ink('gold')]));
  assert.deepEqual(column(364 + 48), EVERY.map((id) => [shipped[id], ink(id in TEACHER ? 'teacher' : 'gold')]), 'as shipped, the label is the teacher\'s wherever the teacher has one');
  assert.deepEqual(column(494 + 48), EVERY.map((id) => [labels[id][0], ink(labels[id][1])]));
  assert.deepEqual(column(606).map(([text]) => text), EVERY.map((id) => labels[id][1]), 'the source stands beside every label');
  const notes = written.filter((entry) => entry.text === 'the gold label was replaced');
  assert.deepEqual(notes.map((entry) => (entry.y - 13 - 72) / 26).map((index) => EVERY[index]), ['t05', 't09']);
  assert.deepEqual(written.filter((entry) => entry.text === 'differ').map((entry) => EVERY[(entry.y - 13 - 72) / 26]), ['t05', 't09']);
});

test('the final scene holds both merges, the counts, the disagreements, and the practice line', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual([end.headers, end.shippedHeader, end.shippedCount, end.ruleHeader, end.ruleCount, end.differing, end.practiceLine], [1, 1, 1, 1, 1, 1, 1]);
  assert.deepEqual(end.gold, { count: 5, shipped: 3, rule: 5 });
  assert.deepEqual([end.both, end.differ], [4, [{ id: 't05', gold: 'chargeback', teacher: 'refund' }, { id: 't09', gold: 'refund', teacher: 'billing' }]]);
  assert.deepEqual(end.practice, { heldOut: ['t05', 't07'], tickets: 9, gold: 3, teacher: 6 });
  assert.deepEqual(end.rows.map((row) => row.id), EVERY);
  assert.deepEqual(end.rows.filter((row) => row.replaced).map((row) => row.id), ['t05', 't09']);
  assert.deepEqual(end.rows.filter((row) => row.held === 1).map((row) => row.id), ['t05', 't07']);
  assert.deepEqual(end.rows.filter((row) => row.source === 'gold').map((row) => row.id), Object.keys(GOLD));
  for (const row of end.rows) {
    assert.equal(row.shown, 1);
    assert.deepEqual([row.shippedGold, row.ruleGold], row.gold === null ? [0, 0] : [1, 1]);
    assert.deepEqual([row.shippedTeacher, row.ruleTeacher], row.teacher === null ? [0, 0] : [1, 1]);
  }
});

test('every sampled moment is consistent: eleven rows, values in range, and steps that only add', () => {
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    assert.ok(now.caption.length > 20, `caption at ${t}`);
    assert.equal(now.rows.length, 11);
    const values = [now.headers, now.shippedHeader, now.shippedCount, now.ruleHeader, now.ruleCount, now.differing, now.practiceLine,
      ...now.rows.flatMap((row) => [row.shown, row.shippedGold, row.shippedTeacher, row.ruleTeacher, row.ruleGold, row.held])];
    for (const value of values) assert.ok(value >= 0 && value <= 1);
    if (before) values.forEach((value, index) => assert.ok(value >= before[index], `nothing is taken back at ${t}`));
    before = values;
  }
  assert.ok(scene(0).rows.every((row) => row.shown === 0 && row.shippedGold === 0 && row.ruleTeacher === 0));
});

test('drawScene writes the counts into the finished picture, and runs against a bare 2D context at sampled moments', () => {
  const { ctx, calls, written } = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  written.length = 0;
  drawScene(ctx, scene(timeline.duration));
  for (const needed of ['fillRect', 'fillText', 'strokeRect']) assert.ok(calls.has(needed), needed);
  const texts = written.map((entry) => entry.text);
  for (const text of ['ticket', 'the teacher', 'gold', 'as shipped', 'with the rule', 'source',
    "as shipped, 3 of 5 gold labels are in the table: the teacher's label replaced the other 2",
    'with the rule, 5 of 5 gold labels are in the table, and every label has its source',
    'both labeled 4 tickets, and disagree on 2: t05 (gold chargeback, the teacher refund), t09 (gold refund, the teacher billing)',
    'practice: t05 and t07 are held out for evaluation, and the training table has 9 tickets',
    'a label of the teacher', 'a gold label', 'held out for evaluation (practice)']) assert.ok(texts.includes(text), text);
  assert.deepEqual(written.filter((entry) => entry.x === 28 && entry.y > 70 && entry.y < 360).map((entry) => entry.text), EVERY, 'every ticket has a row');
  // In the middle of a pass the picture holds what has been written so far, and nothing of the pass that follows.
  const { ctx: early, written: then } = recorder();
  drawScene(early, scene(beatOf('ruleTeacher').start + 0.2));
  const inRows = (x) => then.filter((entry) => entry.x === x && entry.y > 70 && entry.y < 360).length;
  assert.equal(inRows(494 + 48), 0, 'the column of the rule is empty before its first label');
  assert.equal(inRows(364 + 48), 11, 'and the shipped column is complete');
});

// ---------------------------------------------------------------- the motion
// Every label of a merged column flies along its row from the column it is read from and lands just as it is
// written; the second pass lands on top of the first, so the label left on top is the one the merge keeps.
const drawnAt = (seconds) => frame(W, H, scene, drawScene, seconds);
const ROWS = scene(timeline.duration).rows;
const pillsOn = (drawn, y) => drawn.texts.filter((entry) => close(entry.y, y + 13) && entry.align === 'center').map((entry) => [micro(entry.x - PILL / 2), entry.text]);

test('each label flies along its row from its own column into the merged column, and lands as it is written', () => {
  const passes = [['shippedGold', 'gold', X_GOLD, X_SHIPPED], ['shippedTeacher', 'teacher', X_TEACHER, X_SHIPPED], ['ruleTeacher', 'teacher', X_TEACHER, X_RULE], ['ruleGold', 'gold', X_GOLD, X_RULE]];
  for (const [kind, source, from, to] of passes) {
    ROWS.forEach((row, index) => {
      const text = row[source];
      if (text === null) return;
      const y = ROW_Y + index * ROW_STEP;
      let seen = 0;
      for (const t of momentsOf(timeline, kind)) {
        for (const [x, written] of pillsOn(drawnAt(t), y)) if (written === text && x > Math.min(from, to) + 1 && x < Math.max(from, to) - 1 && !close(x, X_GOLD) && !close(x, X_SHIPPED)) seen += 1;
      }
      assert.ok(seen > 1, `${row.id}: the ${source} label ${text} is seen on its way in ${kind}`);
    });
  }
});

test('the label left on top of each merged cell is the one the merge keeps: the teacher as shipped, gold with the rule', () => {
  const end = drawnAt(timeline.duration);
  ROWS.forEach((row, index) => {
    const y = ROW_Y + index * ROW_STEP;
    const on = pillsOn(end, y);
    const top = (x) => [...on].reverse().find(([px]) => close(px, x));
    const shipped = row.teacher ?? row.gold;
    const rule = row.gold ?? row.teacher;
    assert.equal(top(X_SHIPPED)[1], shipped, `${row.id} as shipped`);
    assert.equal(top(X_RULE)[1], rule, `${row.id} with the rule`);
  });
  assert.deepEqual(ROWS.filter((row) => row.replaced).map((row) => row.id), ['t05', 't09']);
});

test('the gold labels each table keeps grow as bars: as shipped three kept and two replaced, with the rule all five', () => {
  const bars = (t) => drawnAt(t).rects.filter((rect) => rect.h === 8 && rect.x >= COUNT_BAR.x - 1e-9 && rect.y > 360).map((rect) => [micro(rect.x), rect.y, micro(rect.w), rect.color]);
  assert.deepEqual(bars(timeline.duration), [[COUNT_BAR.x, 370, 3 * COUNT_BAR.per, '#5fd4d0'], [COUNT_BAR.x + 3 * COUNT_BAR.per, 370, 2 * COUNT_BAR.per, '#e2606c'], [COUNT_BAR.x, 388, 5 * COUNT_BAR.per, '#5fd4d0']]);
  assert.deepEqual(bars(beatOf('shippedCount').start + 0.5), []);
  assert.ok(momentsOf(timeline, 'shippedCount').some((t) => bars(t).some(([, , w]) => w > 0 && w < 3 * COUNT_BAR.per - 1)), 'a bar is seen growing');
});

test('the practice marks grow down the rows of the two tickets held out', () => {
  const marks = (t) => drawnAt(t).rects.filter((rect) => rect.color === '#d98ec2' && rect.w === 3 && rect.y < 440).map((rect) => [Math.round((rect.y + 2 - ROW_Y) / ROW_STEP), micro(rect.h)]);
  assert.deepEqual(marks(timeline.duration).map(([index, h]) => [ROWS[index].id, h]), [['t05', ROW_H + 4], ['t07', ROW_H + 4]]);
  assert.ok(momentsOf(timeline, 'practice').some((t) => marks(t).some(([, h]) => h > 0 && h < ROW_H + 4)), 'a mark is seen growing');
});
// ---------------------------------------------------------- further inputs

// After each rest the figure replays two further inputs (alternate-inputs.json): an airline's ten support tickets,
// eight labeled by the teacher and six by hand in the order the leads checked them, where as shipped a03 and a07 lose
// their gold labels and a02, a07 and a10 are held out; then a software company's eight tickets, labeled by the teacher
// in the order its batch finished and four of them by hand, where s03 and s06 lose theirs and s01 and s08 are held out.
// Their traces (alternate-traces.json) are what the Python suite derives from the real functions. The tests below hold
// each to what the lesson's own labels are held to, against what is worked out here apart from the model: both tables
// ticket by ticket, as byRule and asShipped do, without writing one dictionary over another, and the captions and the
// texts of the figure written from those.
import { createHash } from 'node:crypto';
import { ease, lerp } from '../src/viz/lessonMotion.js';
import { PREFIX, LEFT, X_SOURCE, X_NOTE, MOST_ID, MOST_LABEL, MOST_TICKETS, MOST_LINE, PACE, GOLD_FROM, GOLD_PACE, WRITING, COUNTED_AT }
  from '../scenarios/gold-labels-win-over-teacher-labels/visuals/goldFirstModel.js';

const within = (value, target, tolerance = 1e-9) => Math.abs(value - target) <= tolerance;
const ALTERNATES = JSON.parse(fs.readFileSync(at('alternate-inputs.json'), 'utf8'));
const ALTERNATE_TRACES = JSON.parse(fs.readFileSync(at('alternate-traces.json'), 'utf8'));
const replayOf = (input, stored, label) => {
  const built = buildTrace(input);
  const laid = buildTimeline(built);
  return { label, data: input, trace: built, stored, timeline: laid, at: (seconds) => sceneAt(laid, built, input, seconds) };
};
const lessonReplay = replayOf(data, expected, "the lesson's labels");
const FURTHER_LABELS = ["the airline's tickets", "the software company's tickets"];
const further = () => ALTERNATES.map((input, index) => replayOf(input, ALTERNATE_TRACES[index], FURTHER_LABELS[index]));
const beatIn = (replay, kind) => replay.timeline.beats.find((beat) => beat.kind === kind);
const drawnFor = (replay, seconds) => frame(W, H, replay.at, drawScene, seconds);
const COLOR = { ink: '#e9edf6', dim: '#9aa5bd', bg: '#0d1119', green: '#62d98a', amber: '#f0b94b', red: '#e2606c', teacher: '#b78cff', gold: '#5fd4d0', held: '#d98ec2' };
const TITLE = 'two sets of labels, and which one wins where both have one';
const PASSES = [['shippedGold', 'gold', X_GOLD, X_SHIPPED], ['shippedTeacher', 'teacher', X_TEACHER, X_SHIPPED], ['ruleTeacher', 'teacher', X_TEACHER, X_RULE],
  ['ruleGold', 'gold', X_GOLD, X_RULE]];
const has = (labels, id) => Object.hasOwn(labels, id);
const and = (words) => (words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`);

// Both tables of an input, worked out here ticket by ticket: for every ticket, in the order of its id, the label each
// source gave it, the label each table keeps and its source, and whether the gold label is lost as shipped; then the
// gold labels each table keeps, the tickets both labeled, the disagreements in the order of the gold labels, and the
// training table of the practice.
const worked = (input) => {
  const { teacher, gold, heldOut } = input;
  const tickets = [...new Set([...Object.keys(gold), ...Object.keys(teacher)])].sort().map((id) => {
    const ours = has(gold, id) ? gold[id] : null;
    const theirs = has(teacher, id) ? teacher[id] : null;
    const shipped = theirs !== null ? theirs : ours;
    return { id, teacher: theirs, gold: ours, shipped, rule: ours !== null ? ours : theirs, source: ours !== null ? 'gold' : 'teacher', replaced: ours !== null && shipped !== ours };
  });
  const row = (id) => tickets.find((ticket) => ticket.id === id);
  const golden = Object.keys(gold);
  const table = tickets.filter((ticket) => !heldOut.includes(ticket.id));
  return {
    tickets,
    gold: { count: golden.length, shipped: golden.filter((id) => row(id).shipped === gold[id]).length,
      rule: golden.filter((id) => row(id).rule === gold[id] && row(id).source === 'gold').length },
    both: golden.filter((id) => has(teacher, id)).length,
    differ: golden.filter((id) => has(teacher, id) && teacher[id] !== gold[id]).map((id) => ({ id, gold: gold[id], teacher: teacher[id] })),
    practice: { heldOut: [...heldOut].sort(), tickets: table.length, gold: table.filter((ticket) => ticket.source === 'gold').length,
      teacher: table.filter((ticket) => ticket.source === 'teacher').length },
  };
};
const traceHolds = (built, input, label) => assert.deepEqual(built, worked(input), `${label}: the trace is both tables, worked out ticket by ticket`);
// What the captions claim of an input, held to the two merges of the published suite, ticket by ticket.
const claimsHold = (input, label) => {
  const { teacher, gold, heldOut } = input;
  const w = worked(input);
  const shipped = asShipped(gold, teacher);
  const rule = byRule(gold, teacher);
  const golden = Object.keys(gold);
  // "Both labeled 4 of them, and 2 tickets have a gold label only."
  assert.deepEqual([golden.filter((id) => has(teacher, id)).length, golden.filter((id) => !has(teacher, id)).length], [w.both, w.gold.count - w.both], label);
  // "Where both have a label the later one wins, so a03 and a07 lose the label that a person gave them": two tickets or
  // more, each labeled by both and differently, and as shipped each holds the teacher's label.
  const lose = w.tickets.filter((ticket) => ticket.replaced).map((ticket) => ticket.id);
  assert.ok(lose.length >= 2, `${label}: two tickets or more lose their gold label as shipped`);
  for (const id of lose) assert.ok(has(teacher, id) && teacher[id] !== gold[id] && shipped[id] === teacher[id], `${label}: ${id} keeps the teacher's label as shipped`);
  // "4 of 6 gold labels are left in the table. The other 2 were corrections of the teacher": a gold label is left
  // where the teacher gave none or the same one, and every other gold label is one that the teacher's differs from.
  const left = golden.filter((id) => shipped[id] === gold[id]);
  assert.equal(left.length, w.gold.shipped, label);
  assert.deepEqual(golden.filter((id) => !left.includes(id)).sort(), [...lose].sort(), `${label}: the gold labels lost are the corrections of the teacher`);
  // "6 of 6 gold labels are in the table": with the rule every gold label is in, from gold, and every other ticket has
  // the teacher's label.
  for (const ticket of w.tickets) assert.deepEqual(rule[ticket.id], ticket.gold !== null ? [ticket.gold, 'gold'] : [ticket.teacher, 'teacher'], `${label}: ${ticket.id} with the rule`);
  // "they disagree on 2 of 4 tickets: a07 and a03": the tickets both labeled, and labeled differently.
  assert.deepEqual(w.differ.map((entry) => entry.id), golden.filter((id) => has(teacher, id) && teacher[id] !== gold[id]), label);
  // "a02, a07 and a10 are held out for evaluation, so they stay out of the training table, which has 7 tickets": two
  // tickets or more, each with a label and none twice; the table holds every other ticket, two or more.
  assert.ok(heldOut.length >= 2 && new Set(heldOut).size === heldOut.length && heldOut.every((id) => has(teacher, id) || has(gold, id)), `${label}: the tickets held out`);
  assert.ok(w.practice.tickets >= 2 && w.practice.tickets === w.tickets.length - heldOut.length, `${label}: the training table`);
};
// The eight captions, written here from what is worked out.
const captionsFor = (input) => {
  const w = worked(input);
  const goldOnly = w.gold.count - w.both;
  const lose = w.tickets.filter((ticket) => ticket.replaced).map((ticket) => ticket.id);
  return [
    `The teacher labeled ${Object.keys(input.teacher).length} tickets, and people labeled ${w.gold.count} by hand. Both labeled ${w.both} of them, and ${goldOnly === 1 ? 'one ticket has' : `${goldOnly} tickets have`} a gold label only.`,
    `As shipped, the merge starts from the gold labels: ${w.gold.count} tickets have one.`,
    `Then the teacher's labels are written over them. Where both have a label the later one wins, so ${and(lose)} lose the label that a person gave them.`,
    `${w.gold.shipped} of ${w.gold.count} gold labels are left in the table. The other ${w.gold.count - w.gold.shipped} were corrections of the teacher.`,
    "With the rule, the teacher's labels go in first, each with its source.",
    `Then the gold labels are written over them, so a ticket that a person labeled keeps that label. ${w.gold.rule} of ${w.gold.count} gold labels are in the table.`,
    `Where both labeled, they disagree on ${w.differ.length} of ${w.both} tickets: ${and(w.differ.map((entry) => entry.id))}. That list is a first check of the teacher as well.`,
    `Practice variation: ${and(w.practice.heldOut)} are held out for evaluation, so they stay out of the training table, which has ${w.practice.tickets} tickets.`,
  ];
};
const ink = (source) => (source === 'gold' ? COLOR.bg : COLOR.ink);
const differLine = (w) => `both labeled ${w.both} tickets, and disagree on ${w.differ.length}: ${w.differ.map((entry) => `${entry.id} (gold ${entry.gold}, the teacher ${entry.teacher})`).join(', ')}`;
const practiceLine = (w) => `practice: ${and(w.practice.heldOut)} are held out for evaluation, and the training table has ${w.practice.tickets} tickets`;
// Every text of the finished picture, written here from what is worked out: what it says, where it stands, its colour.
const finishedTextsFor = (input) => {
  const w = worked(input);
  const out = [[TITLE, LEFT, 30, COLOR.ink], ['ticket', LEFT, 60, COLOR.dim], ['the teacher', X_TEACHER, 60, COLOR.dim], ['gold', X_GOLD, 60, COLOR.dim],
    ['as shipped', X_SHIPPED, 60, COLOR.amber], ['with the rule', X_RULE, 60, COLOR.green], ['source', X_SOURCE, 60, COLOR.dim]];
  w.tickets.forEach((ticket, index) => {
    const y = ROW_Y + index * ROW_STEP + 13;
    out.push([ticket.id, LEFT, y, COLOR.ink]);
    if (ticket.teacher !== null) out.push([ticket.teacher, X_TEACHER + PILL / 2, y, ink('teacher')]);
    if (ticket.gold !== null) out.push([ticket.gold, X_GOLD + PILL / 2, y, ink('gold')]);
    if (ticket.teacher !== null && ticket.gold !== null && ticket.teacher !== ticket.gold) out.push(['differ', (X_GOLD + PILL + X_SHIPPED) / 2, y, COLOR.ink]);
    out.push([ticket.shipped, X_SHIPPED + PILL / 2, y, ink(ticket.teacher !== null ? 'teacher' : 'gold')]);
    if (ticket.replaced) out.push(['the gold label was replaced', X_NOTE, y, COLOR.red]);
    out.push([ticket.rule, X_RULE + PILL / 2, y, ink(ticket.source)], [ticket.source, X_SOURCE, y, ticket.source === 'gold' ? COLOR.gold : COLOR.teacher]);
  });
  out.push([`as shipped, ${w.gold.shipped} of ${w.gold.count} gold labels are in the table: the teacher's label replaced the other ${w.gold.count - w.gold.shipped}`, LEFT, 378, COLOR.red],
    [`with the rule, ${w.gold.rule} of ${w.gold.count} gold labels are in the table, and every label has its source`, LEFT, 396, COLOR.green],
    [differLine(w), LEFT, 414, COLOR.ink], [practiceLine(w), LEFT, 432, COLOR.amber],
    ['a label of the teacher', LEFT + 38, 463, COLOR.dim], ['a gold label', 276, 463, COLOR.dim], ['held out for evaluation (practice)', 412, 463, COLOR.dim]);
  return out;
};
// Every text of a moment, from its scene: where it stands, its colour, how solid, and whether it is a label in flight,
// which is drawn whole along its row, over everything at rest in the rows.
const textsAt = (now) => {
  const rest = [];
  const flying = [];
  const say = (alpha, text, x, y, color) => { if (alpha > 0) rest.push([text, x, y, color, alpha, false]); };
  say(1, TITLE, LEFT, 30, COLOR.ink);
  say(now.headers, 'ticket', LEFT, 60, COLOR.dim);
  say(now.headers, 'the teacher', X_TEACHER, 60, COLOR.dim);
  say(now.headers, 'gold', X_GOLD, 60, COLOR.dim);
  say(now.shippedHeader, 'as shipped', X_SHIPPED, 60, COLOR.amber);
  say(now.ruleHeader, 'with the rule', X_RULE, 60, COLOR.green);
  say(now.ruleHeader, 'source', X_SOURCE, 60, COLOR.dim);
  const merged = (x, y, text, source, alpha, fly, from) => {
    if (fly > 0 && fly < 1) flying.push([text, lerp(from, x, ease(fly)) + PILL / 2, y, ink(source), 1, true]);
    else say(alpha, text, x + PILL / 2, y, ink(source));
  };
  now.rows.forEach((row, index) => {
    const y = ROW_Y + index * ROW_STEP + 13;
    const slide = 24 * (1 - ease(row.shown));
    say(row.shown, row.id, LEFT - slide, y, COLOR.ink);
    if (row.teacher !== null) say(row.shown, row.teacher, X_TEACHER - slide + PILL / 2, y, ink('teacher'));
    if (row.gold !== null) say(row.shown, row.gold, X_GOLD - slide + PILL / 2, y, ink('gold'));
    if (row.teacher !== null && row.gold !== null && row.teacher !== row.gold) say(now.differing, 'differ', (X_GOLD + PILL + X_SHIPPED) / 2, y, COLOR.ink);
    if (row.gold !== null) merged(X_SHIPPED, y, row.gold, 'gold', row.shippedGold * (1 - (row.teacher !== null ? row.shippedTeacher : 0)), row.fly.shippedGold, X_GOLD);
    if (row.teacher !== null) merged(X_SHIPPED, y, row.teacher, 'teacher', row.shippedTeacher, row.fly.shippedTeacher, X_TEACHER);
    if (row.replaced) say(row.shippedTeacher, 'the gold label was replaced', X_NOTE, y, COLOR.red);
    if (row.teacher !== null) merged(X_RULE, y, row.teacher, 'teacher', row.ruleTeacher * (1 - (row.gold !== null ? row.ruleGold : 0)), row.fly.ruleTeacher, X_TEACHER);
    if (row.gold !== null) merged(X_RULE, y, row.gold, 'gold', row.ruleGold, row.fly.ruleGold, X_GOLD);
    const sourced = row.gold !== null ? row.ruleGold : 0;
    if (row.teacher !== null) say(row.ruleTeacher * (1 - sourced), 'teacher', X_SOURCE, y, COLOR.teacher);
    say(sourced, 'gold', X_SOURCE, y, COLOR.gold);
  });
  const bottom = [];
  const tell = (alpha, text, y, color) => { if (alpha > 0) bottom.push([text, LEFT, y, color, alpha, false]); };
  const w = { both: now.both, differ: now.differ, practice: now.practice };
  tell(now.shippedCount, `as shipped, ${now.gold.shipped} of ${now.gold.count} gold labels are in the table: the teacher's label replaced the other ${now.gold.count - now.gold.shipped}`, 378, COLOR.red);
  tell(now.ruleCount, `with the rule, ${now.gold.rule} of ${now.gold.count} gold labels are in the table, and every label has its source`, 396, COLOR.green);
  tell(now.differing, differLine(w), 414, COLOR.ink);
  tell(now.practiceLine, practiceLine(w), 432, COLOR.amber);
  bottom.push(['a label of the teacher', LEFT + 38, 463, COLOR.dim, 1, false], ['a gold label', 276, 463, COLOR.dim, 1, false],
    ['held out for evaluation (practice)', 412, 463, COLOR.dim, 1, false]);
  return [...rest, ...flying, ...bottom];
};
const byText = (a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] - b[1] || a[2] - b[2]);
const sameTexts = (drawn, wanted, what) => {
  const got = drawn.map((item) => [item.text, item.x, item.y, item.color, item.alpha]).sort(byText);
  const want = wanted.map((item) => [...item, 1]).sort(byText);
  assert.deepEqual(got.map(([text, , , color, alpha]) => [text, color, alpha]), want.map(([text, , , color, alpha]) => [text, color, alpha]), `${what}: the texts, their colours, how solid`);
  got.forEach(([text, x, y], index) => assert.ok(within(x, want[index][1], 0.01) && within(y, want[index][2], 0.01), `${what}: "${text}" stands at ${want[index][1]}, ${want[index][2]}`));
};
const fontSize = (font) => Number(/([0-9.]+)px/.exec(font)[1]);
// A text's box as the audits measure it: 0.6 em a character, from 0.78 of its size above the baseline to 0.22 below.
const textBox = (item) => {
  const across = item.text.length * 0.6 * fontSize(item.font);
  const left = item.align === 'center' ? item.x - across / 2 : (item.align === 'right' ? item.x - across : item.x);
  return { text: item.text, left, right: left + across, top: item.y - 0.78 * fontSize(item.font), bottom: item.y + 0.22 * fontSize(item.font) };
};
const clear = (a, b) => a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top;
const onCanvas = (box) => box.left >= 0 && box.right <= W && box.top >= 0 && box.bottom <= H;
// Two texts at rest share a place only where one dissolves into the other: in the column of the sources, where the
// source of a ticket turns from the teacher to gold as its gold label lands, the two words at one place and together
// as solid as one.
const dissolves = (one, other) => one.x === X_SOURCE && other.x === X_SOURCE && one.y === other.y && within(one.alpha + other.alpha, 1);
// At the moments given, every text keeps on the canvas, and no two texts at rest touch but as one dissolves into the
// other; a label in flight passes over the row it flies along, in its box, drawn after everything at rest there.
const keepsApart = (replay, what, moments) => {
  for (const moment of moments) {
    const drawn = drawnFor(replay, moment).texts;
    const wanted = textsAt(replay.at(moment));
    assert.equal(drawn.length, wanted.length, `${what} at ${moment.toFixed(2)}: every text`);
    const boxes = drawn.map((item) => ({ ...textBox(item), x: item.x, y: item.y, alpha: item.alpha }));
    for (const box of boxes) assert.ok(onCanvas(box), `${what} at ${moment.toFixed(2)}: "${box.text}" on the canvas`);
    const still = boxes.filter((box, index) => !wanted[index][5]);
    still.forEach((one, index) => still.slice(index + 1).forEach((other) => assert.ok(clear(one, other) || dissolves(one, other),
      `${what} at ${moment.toFixed(2)}: "${one.text}" and "${other.text}" do not touch`)));
  }
};
const everyTenth = (replay) => Array.from({ length: Math.floor(replay.timeline.duration * 10) + 1 }, (_, k) => Math.min(k / 10, replay.timeline.duration));
const stepEnds = (replay) => replay.timeline.beats.map((beat) => beat.start + beat.duration - 1e-6);
// Every frame, every 0.1 s, as the list of what drawScene does to the canvas, numbers to six decimals: its digest.
const digestOf = (replay) => {
  const hash = createHash('sha256');
  for (let t = 0; t <= replay.timeline.duration + 1e-9; t += 0.1) {
    const calls = [];
    const state = {};
    const ctx = new Proxy({}, {
      get: (target, key) => (key === 'canvas' ? { width: W, height: H }
        : (Object.hasOwn(state, key) ? state[key] : (...args) => { calls.push(`${String(key)}(${args.map((x) => (typeof x === 'number' ? x.toFixed(6) : JSON.stringify(x))).join(',')})`); })),
      set: (target, key, value) => { state[key] = value; calls.push(`${String(key)}=${JSON.stringify(value)}`); return true; },
    });
    drawScene(ctx, replay.at(t));
    hash.update(`${calls.join(';')}\n`);
  }
  return hash.digest('hex');
};

const PUBLISHED = [
  "The teacher labeled 10 tickets, and people labeled 5 by hand. Both labeled 4 of them, and one ticket has a gold label only.",
  "As shipped, the merge starts from the gold labels: 5 tickets have one.",
  "Then the teacher's labels are written over them. Where both have a label the later one wins, so t05 and t09 lose the label that a person gave them.",
  "3 of 5 gold labels are left in the table. The other 2 were corrections of the teacher.",
  "With the rule, the teacher's labels go in first, each with its source.",
  "Then the gold labels are written over them, so a ticket that a person labeled keeps that label. 5 of 5 gold labels are in the table.",
  "Where both labeled, they disagree on 2 of 4 tickets: t05 and t09. That list is a first check of the teacher as well.",
  "Practice variation: t05 and t07 are held out for evaluation, so they stay out of the training table, which has 9 tickets.",
];
const PUBLISHED_TEXTS = [
  ["two sets of labels, and which one wins where both have one",28,30,"#e9edf6"],
  ["ticket",28,60,"#9aa5bd"],
  ["the teacher",96,60,"#9aa5bd"],
  ["gold",206,60,"#9aa5bd"],
  ["as shipped",364,60,"#f0b94b"],
  ["with the rule",494,60,"#62d98a"],
  ["source",606,60,"#9aa5bd"],
  ["t01",28,85,"#e9edf6"],
  ["refund",144,85,"#e9edf6"],
  ["refund",412,85,"#e9edf6"],
  ["refund",542,85,"#e9edf6"],
  ["teacher",606,85,"#b78cff"],
  ["t02",28,111,"#e9edf6"],
  ["login",144,111,"#e9edf6"],
  ["login",254,111,"#0d1119"],
  ["login",412,111,"#e9edf6"],
  ["login",542,111,"#0d1119"],
  ["gold",606,111,"#5fd4d0"],
  ["t03",28,137,"#e9edf6"],
  ["billing",144,137,"#e9edf6"],
  ["billing",412,137,"#e9edf6"],
  ["billing",542,137,"#e9edf6"],
  ["teacher",606,137,"#b78cff"],
  ["t04",28,163,"#e9edf6"],
  ["refund",144,163,"#e9edf6"],
  ["refund",412,163,"#e9edf6"],
  ["refund",542,163,"#e9edf6"],
  ["teacher",606,163,"#b78cff"],
  ["t05",28,189,"#e9edf6"],
  ["refund",144,189,"#e9edf6"],
  ["chargeback",254,189,"#0d1119"],
  ["differ",333,189,"#e9edf6"],
  ["refund",412,189,"#e9edf6"],
  ["the gold label was replaced",672,189,"#e2606c"],
  ["chargeback",542,189,"#0d1119"],
  ["gold",606,189,"#5fd4d0"],
  ["t06",28,215,"#e9edf6"],
  ["login",144,215,"#e9edf6"],
  ["login",412,215,"#e9edf6"],
  ["login",542,215,"#e9edf6"],
  ["teacher",606,215,"#b78cff"],
  ["t07",28,241,"#e9edf6"],
  ["shipping",144,241,"#e9edf6"],
  ["shipping",254,241,"#0d1119"],
  ["shipping",412,241,"#e9edf6"],
  ["shipping",542,241,"#0d1119"],
  ["gold",606,241,"#5fd4d0"],
  ["t08",28,267,"#e9edf6"],
  ["billing",144,267,"#e9edf6"],
  ["billing",412,267,"#e9edf6"],
  ["billing",542,267,"#e9edf6"],
  ["teacher",606,267,"#b78cff"],
  ["t09",28,293,"#e9edf6"],
  ["billing",144,293,"#e9edf6"],
  ["refund",254,293,"#0d1119"],
  ["differ",333,293,"#e9edf6"],
  ["billing",412,293,"#e9edf6"],
  ["the gold label was replaced",672,293,"#e2606c"],
  ["refund",542,293,"#0d1119"],
  ["gold",606,293,"#5fd4d0"],
  ["t10",28,319,"#e9edf6"],
  ["shipping",144,319,"#e9edf6"],
  ["shipping",412,319,"#e9edf6"],
  ["shipping",542,319,"#e9edf6"],
  ["teacher",606,319,"#b78cff"],
  ["t11",28,345,"#e9edf6"],
  ["chargeback",254,345,"#0d1119"],
  ["chargeback",412,345,"#0d1119"],
  ["chargeback",542,345,"#0d1119"],
  ["gold",606,345,"#5fd4d0"],
  ["as shipped, 3 of 5 gold labels are in the table: the teacher's label replaced the other 2",28,378,"#e2606c"],
  ["with the rule, 5 of 5 gold labels are in the table, and every label has its source",28,396,"#62d98a"],
  ["both labeled 4 tickets, and disagree on 2: t05 (gold chargeback, the teacher refund), t09 (gold refund, the teacher billing)",28,414,"#e9edf6"],
  ["practice: t05 and t07 are held out for evaluation, and the training table has 9 tickets",28,432,"#f0b94b"],
  ["a label of the teacher",66,463,"#9aa5bd"],
  ["a gold label",276,463,"#9aa5bd"],
  ["held out for evaluation (practice)",412,463,"#9aa5bd"],
];
const PUBLISHED_DIGEST = '2ab9b52bddf5d5c0307e349c67d6d6e532f657ec9cf0b57d8f18fc07d8117c62';
const FURTHER_CAPTIONS = [
  [
    "The teacher labeled 8 tickets, and people labeled 6 by hand. Both labeled 4 of them, and 2 tickets have a gold label only.",
    "As shipped, the merge starts from the gold labels: 6 tickets have one.",
    "Then the teacher's labels are written over them. Where both have a label the later one wins, so a03 and a07 lose the label that a person gave them.",
    "4 of 6 gold labels are left in the table. The other 2 were corrections of the teacher.",
    "With the rule, the teacher's labels go in first, each with its source.",
    "Then the gold labels are written over them, so a ticket that a person labeled keeps that label. 6 of 6 gold labels are in the table.",
    "Where both labeled, they disagree on 2 of 4 tickets: a07 and a03. That list is a first check of the teacher as well.",
    "Practice variation: a02, a07 and a10 are held out for evaluation, so they stay out of the training table, which has 7 tickets.",
  ],
  [
    "The teacher labeled 7 tickets, and people labeled 4 by hand. Both labeled 3 of them, and one ticket has a gold label only.",
    "As shipped, the merge starts from the gold labels: 4 tickets have one.",
    "Then the teacher's labels are written over them. Where both have a label the later one wins, so s03 and s06 lose the label that a person gave them.",
    "2 of 4 gold labels are left in the table. The other 2 were corrections of the teacher.",
    "With the rule, the teacher's labels go in first, each with its source.",
    "Then the gold labels are written over them, so a ticket that a person labeled keeps that label. 4 of 4 gold labels are in the table.",
    "Where both labeled, they disagree on 2 of 3 tickets: s06 and s03. That list is a first check of the teacher as well.",
    "Practice variation: s01 and s08 are held out for evaluation, so they stay out of the training table, which has 6 tickets.",
  ],
];
test('the further inputs replay what the Python solution traces, worked out again ticket by ticket apart from the model', () => {
  assert.equal(ALTERNATES.length, 2);
  for (const replay of [lessonReplay, ...further()]) {
    assert.deepEqual(replay.trace, replay.stored, `${replay.label}: the trace is the Python suite's`);
    traceHolds(replay.trace, replay.data, replay.label);
    const { teacher, gold, heldOut } = replay.data;
    assert.deepEqual(Object.keys(replay.data).sort(), ['gold', 'heldOut', 'teacher'], replay.label);
    assert.deepEqual(merged(gold, teacher), byRule(gold, teacher), replay.label);
    assert.deepEqual(mergedShipped(gold, teacher), asShipped(gold, teacher), replay.label);
    assert.deepEqual(Object.keys(trainingTable(gold, teacher, heldOut)).sort(), worked(replay.data).tickets.map((ticket) => ticket.id).filter((id) => !heldOut.includes(id)), replay.label);
    assert.deepEqual(disagreements(gold, teacher).map(([id, ours, theirs]) => ({ id, gold: ours, teacher: theirs })), worked(replay.data).differ, replay.label);
  }
});

test("the further inputs leave the lesson's own figure exactly as published", () => {
  assert.deepEqual(timeline.beats.map((beat) => beat.caption), PUBLISHED);
  const end = frame(W, H, scene, drawScene, timeline.duration);
  assert.deepEqual(end.texts.map((item) => [item.text, Math.round(item.x * 100) / 100, item.y, item.color]), PUBLISHED_TEXTS);
  assert.equal(digestOf(lessonReplay), PUBLISHED_DIGEST, 'every frame, every 0.1 s, draws what the published model drew');
});

test("each further input is other labels than the lesson's, and its captions' claims hold", () => {
  const replays = [lessonReplay, ...further()];
  const features = ({ data: input, trace: built }) => [Object.keys(input.teacher).join(' '), Object.keys(input.gold).join(' '), Object.values(input.teacher).join(' '),
    Object.values(input.gold).join(' '), input.heldOut.join(' '), built.tickets.length, built.gold.count, built.practice.tickets,
    built.differ.map((entry) => entry.id).join(' ')];
  const seen = replays.map(features);
  seen.forEach((one, first) => seen.slice(first + 1).forEach((other, offset) => one.forEach((value, which) => assert.notEqual(value, other[which],
    `${replays[first].label} and ${replays[first + 1 + offset].label} differ in feature ${which}`))));
  for (const replay of replays) claimsHold(replay.data, replay.label);
  // The airline's gold labels come in the order the leads checked them, not the order of the rows, so its two
  // disagreements are named a07 first; it has two tickets with a gold label only, and holds out a ticket with the
  // teacher's label only, a correction, and a ticket with a gold label only. The software company's teacher labels
  // come in the order its batch finished.
  assert.deepEqual(replays.map(({ trace: built }) => [built.tickets.map((ticket) => `${ticket.id} ${ticket.teacher ?? '-'} ${ticket.gold ?? '-'} ${ticket.shipped} ${ticket.rule} ${ticket.source}${ticket.replaced ? ' replaced' : ''}`),
    built.gold, built.both, built.differ.map((entry) => `${entry.id} ${entry.gold} ${entry.teacher}`), built.practice]), [
    [['t01 refund - refund refund teacher', 't02 login login login login gold', 't03 billing - billing billing teacher', 't04 refund - refund refund teacher',
      't05 refund chargeback refund chargeback gold replaced', 't06 login - login login teacher', 't07 shipping shipping shipping shipping gold', 't08 billing - billing billing teacher',
      't09 billing refund billing refund gold replaced', 't10 shipping - shipping shipping teacher', 't11 - chargeback chargeback chargeback gold'],
      { count: 5, shipped: 3, rule: 5 }, 4, ['t05 chargeback refund', 't09 refund billing'], { heldOut: ['t05', 't07'], tickets: 9, gold: 3, teacher: 6 }],
    [['a01 baggage baggage baggage baggage gold', 'a02 loyalty - loyalty loyalty teacher', 'a03 rebooking refund rebooking refund gold replaced', 'a04 seat - seat seat teacher',
      'a05 seat seat seat seat gold', 'a06 refund - refund refund teacher', 'a07 refund rebooking refund rebooking gold replaced', 'a08 baggage - baggage baggage teacher',
      'a09 - delay delay delay gold', 'a10 - baggage baggage baggage gold'],
      { count: 6, shipped: 4, rule: 6 }, 4, ['a07 rebooking refund', 'a03 refund rebooking'], { heldOut: ['a02', 'a07', 'a10'], tickets: 7, gold: 4, teacher: 3 }],
    [['s01 billing - billing billing teacher', 's02 billing billing billing billing gold', 's03 bug outage bug outage gold replaced', 's04 access - access access teacher',
      's05 access - access access teacher', 's06 bug feature bug feature gold replaced', 's07 bug - bug bug teacher', 's08 - access access access gold'],
      { count: 4, shipped: 2, rule: 4 }, 3, ['s06 feature bug', 's03 outage bug'], { heldOut: ['s01', 's08'], tickets: 6, gold: 3, teacher: 3 }],
  ]);
});

test('each further input states what was found in its captions, at a reading pace, and keeps the published steps and their lengths', () => {
  further().forEach((replay, index) => {
    const captions = replay.timeline.beats.map((beat) => beat.caption);
    assert.deepEqual(captions, FURTHER_CAPTIONS[index], `${replay.label}: the captions, pinned`);
    assert.deepEqual(captions, captionsFor(replay.data), `${replay.label}: the captions, written from what is worked out`);
    for (const beat of replay.timeline.beats) {
      assert.ok(beat.caption.length / beat.duration <= PACE, `${replay.label}, ${beat.kind}: ${(beat.caption.length / beat.duration).toFixed(1)} characters a second`);
      assert.ok(!/[\u2014\u2013]/.test(beat.caption), `${replay.label}: no dashes`);
    }
    assert.deepEqual(replay.timeline.beats.map((beat) => [beat.kind, beat.start, beat.duration]), timeline.beats.map((beat) => [beat.kind, beat.start, beat.duration]), `${replay.label}: the published steps`);
    assert.deepEqual([replay.timeline.duration, replay.timeline.markers], [timeline.duration, timeline.markers], replay.label);
  });
});

test('each further input: each merge is played in its two passes, one label at a time in the order of its dictionary, and every part fades in', () => {
  for (const replay of further()) {
    const { label, data: input } = replay;
    const order = { gold: Object.keys(input.gold), teacher: Object.keys(input.teacher) };
    const partial = new Map();
    const note = (name, value) => partial.set(name, partial.get(name) || (value > 0 && value < 1));
    for (let t = 0; t <= replay.timeline.duration + 1e-9; t += 0.05) {
      const now = replay.at(t);
      const where = `${label} at ${t.toFixed(2)}`;
      const row = (id) => now.rows.find((entry) => entry.id === id);
      for (const [key, source] of PASSES) {
        const values = order[source].map((id) => row(id)[key]);
        for (let index = 1; index < values.length; index += 1) {
          assert.ok(values[index] === 0 || values[index - 1] === 1, `${key}: a label is written only once the one before it in the ${source} labels is, ${where}`);
        }
        for (const entry of now.rows) if (!order[source].includes(entry.id)) assert.equal(entry[key], 0, `${entry.id} has no ${source} label, ${where}`);
      }
      const all = (key, source) => order[source].every((id) => row(id)[key] === 1);
      const any = (key) => now.rows.some((entry) => entry[key] > 0);
      // The rows come in one after another, after the headings; each heading of a merged column is written before
      // the first label lands in it, and the heading of the rule after the count as shipped; a bar grows only once
      // its count is being written, the bar of the rule once every gold label is in; and the marks of the tickets
      // held out are complete before the practice line is written.
      now.rows.forEach((entry, index) => assert.ok(index === 0 || entry.shown <= 1e-9 || now.rows[index - 1].shown >= 1 - 1e-9, `the rows come in one after another, ${where}`));
      if (any('shown')) assert.equal(now.headers, 1, `the headings are written before the first row, ${where}`);
      if (any('shippedGold')) assert.equal(now.shippedHeader, 1, `the heading as shipped is written before its first label lands, ${where}`);
      if (any('ruleTeacher')) assert.equal(now.ruleHeader, 1, `the heading of the rule is written before its first label lands, ${where}`);
      if (now.ruleHeader > 0) assert.equal(now.shippedCount, 1, `the heading of the rule comes after the count as shipped, ${where}`);
      if (now.shippedBar > 0) assert.ok(now.shippedCount > 0, `the bar as shipped grows as its count is written, ${where}`);
      if (now.ruleBar > 0) assert.ok(now.ruleCount > 0 && all('ruleGold', 'gold'), `the bar of the rule grows once every gold label is in, ${where}`);
      if (now.practiceLine > 0) assert.ok(now.rows.every((entry) => !input.heldOut.includes(entry.id) || entry.held === 1), `the marks are complete before the practice line, ${where}`);
      if (any('shippedGold')) assert.ok(now.rows.every((entry) => entry.shown === 1), `the labels are on show before they are merged, ${where}`);
      if (any('shippedTeacher')) assert.ok(all('shippedGold', 'gold'), `as shipped, the gold labels go in first, ${where}`);
      if (now.shippedCount > 0) assert.ok(all('shippedTeacher', 'teacher'), where);
      if (any('ruleTeacher')) assert.equal(now.shippedCount, 1, `the rule is played after the shipped merge is counted, ${where}`);
      if (any('ruleGold')) assert.ok(all('ruleTeacher', 'teacher'), `with the rule, the teacher's labels go in first, ${where}`);
      if (now.ruleCount > 0) assert.ok(all('ruleGold', 'gold'), `the count says all the gold labels are in only once they are, ${where}`);
      if (now.differing > 0) assert.equal(now.ruleCount, 1, where);
      if (now.practiceLine > 0 || now.rows.some((entry) => entry.held > 0)) assert.equal(now.differing, 1, where);
      for (const entry of now.rows) {
        note(`the row of ${entry.id}`, entry.shown);
        for (const [key, source] of PASSES) if (order[source].includes(entry.id)) note(`${entry.id} in ${key}`, entry[key]);
        if (input.heldOut.includes(entry.id)) note(`the mark of ${entry.id} held out`, entry.held);
      }
      for (const key of ['headers', 'shippedHeader', 'shippedCount', 'shippedBar', 'ruleHeader', 'ruleCount', 'ruleBar', 'differing', 'practiceLine']) note(key, now[key]);
    }
    assert.equal(partial.size, replay.trace.tickets.length + 2 * (order.gold.length + order.teacher.length) + input.heldOut.length + 9, label);
    for (const [name, seen] of partial) assert.ok(seen, `${label}: ${name} fades in, and is seen part of the way in`);
    const between = replay.at(beatIn(replay, 'shippedTeacher').start + 0.2);
    assert.ok(between.rows.every((entry) => entry.shippedTeacher === 0) && between.rows.filter((entry) => entry.shippedGold === 1).length === order.gold.length,
      `${label}: between the two passes, the table holds the gold labels`);
  }
});

test('each further input: the label drawn in each merged column is the label of its merge, in the colour of its source, and the final scene holds the counts', () => {
  for (const replay of further()) {
    const { label, data: input } = replay;
    const { teacher, gold } = input;
    const every = worked(input).tickets.map((ticket) => ticket.id);
    const end = drawnFor(replay, replay.timeline.duration);
    const shipped = mergedShipped(gold, teacher);
    const labels = merged(gold, teacher);
    const column = (x) => end.texts.filter((entry) => entry.x === x && entry.y > 70 && entry.y < 360).map((entry) => [entry.text, entry.color]);
    assert.deepEqual(column(X_TEACHER + PILL / 2), every.filter((id) => has(teacher, id)).map((id) => [teacher[id], ink('teacher')]), label);
    assert.deepEqual(column(X_GOLD + PILL / 2), every.filter((id) => has(gold, id)).map((id) => [gold[id], ink('gold')]), label);
    assert.deepEqual(column(X_SHIPPED + PILL / 2), every.map((id) => [shipped[id], ink(has(teacher, id) ? 'teacher' : 'gold')]), `${label}: as shipped, the teacher's label wherever the teacher has one`);
    assert.deepEqual(column(X_RULE + PILL / 2), every.map((id) => [labels[id][0], ink(labels[id][1])]), label);
    assert.deepEqual(column(X_SOURCE).map(([text]) => text), every.map((id) => labels[id][1]), `${label}: the source stands beside every label`);
    const rowOf = (entry) => every[(entry.y - 13 - ROW_Y) / ROW_STEP];
    const lose = worked(input).tickets.filter((ticket) => ticket.replaced).map((ticket) => ticket.id);
    assert.deepEqual(end.texts.filter((entry) => entry.text === 'the gold label was replaced').map(rowOf), lose, label);
    assert.deepEqual(end.texts.filter((entry) => entry.text === 'differ').map(rowOf), lose, label);
    // A gold label is drawn in a filled box, and a label of the teacher in an outline: in its own column, in the merged
    // column as shipped where it is the label kept, and with the rule likewise.
    const sorted = (list) => list.map((entry) => entry.join(' ')).sort();
    const tickets = worked(input).tickets;
    assert.deepEqual(sorted(end.rects.filter((rect) => rect.color === COLOR.gold && rect.w === PILL && rect.h === ROW_H).map((rect) => [rect.x, every[(rect.y - ROW_Y) / ROW_STEP]])),
      sorted(tickets.flatMap((ticket) => (ticket.gold === null ? [] : [[X_GOLD, ticket.id], ...(ticket.teacher === null ? [[X_SHIPPED, ticket.id]] : []), [X_RULE, ticket.id]]))),
      `${label}: the filled boxes of the gold labels`);
    assert.deepEqual(sorted(end.strokes.filter((stroke) => stroke.color === COLOR.teacher && stroke.w === PILL - 1 && stroke.h === ROW_H - 1)
      .map((stroke) => [stroke.x - 0.5, every[(stroke.y - 0.5 - ROW_Y) / ROW_STEP]])),
    sorted(tickets.flatMap((ticket) => (ticket.teacher === null ? [] : [[X_TEACHER, ticket.id], [X_SHIPPED, ticket.id], ...(ticket.gold === null ? [[X_RULE, ticket.id]] : [])]))),
    `${label}: the outlines of the teacher's labels`);
    // The red edge stands around the label as shipped of each ticket whose gold label is lost, and nowhere else.
    assert.deepEqual(end.strokes.filter((stroke) => stroke.color === COLOR.red).map((stroke) => [stroke.x, stroke.w, stroke.h, every[(stroke.y + 2 - ROW_Y) / ROW_STEP]]),
      lose.map((id) => [X_SHIPPED - 2, PILL + 4, ROW_H + 4, id]), label);
    const scene = replay.at(replay.timeline.duration);
    assert.equal(scene.finished, true);
    assert.deepEqual([scene.headers, scene.shippedHeader, scene.shippedCount, scene.ruleHeader, scene.ruleCount, scene.differing, scene.practiceLine], [1, 1, 1, 1, 1, 1, 1], label);
    assert.deepEqual(scene.rows.map((row) => row.id), every, label);
    assert.deepEqual(scene.rows.filter((row) => row.held === 1).map((row) => row.id), [...input.heldOut].sort(), label);
    for (const row of scene.rows) {
      assert.equal(row.shown, 1);
      assert.deepEqual([row.shippedGold, row.ruleGold], row.gold === null ? [0, 0] : [1, 1], `${label}: ${row.id}`);
      assert.deepEqual([row.shippedTeacher, row.ruleTeacher], row.teacher === null ? [0, 0] : [1, 1], `${label}: ${row.id}`);
      assert.equal(row.held, input.heldOut.includes(row.id) ? 1 : 0, `${label}: ${row.id}`);
    }
  }
});

test('each further input: every sampled moment has a row for each ticket, values in range, and steps that only add', () => {
  for (const replay of further()) {
    let before = null;
    for (let t = 0; t <= replay.timeline.duration + 1e-9; t += 0.05) {
      const now = replay.at(t);
      assert.equal(now.rows.length, replay.trace.tickets.length);
      assert.ok(now.rows.length <= MOST_TICKETS && ROW_Y + (now.rows.length - 1) * ROW_STEP + ROW_H + 3 < 370, `${replay.label}: the rows end above the counts`);
      const values = [now.headers, now.shippedHeader, now.shippedCount, now.shippedBar, now.ruleHeader, now.ruleCount, now.ruleBar, now.differing, now.practiceLine,
        ...now.rows.flatMap((row) => [row.shown, row.shippedGold, row.shippedTeacher, row.ruleTeacher, row.ruleGold, row.held, ...Object.values(row.fly)])];
      for (const value of values) assert.ok(value >= 0 && value <= 1, `${replay.label} at ${t.toFixed(2)}`);
      if (before) values.forEach((value, index) => assert.ok(value >= before[index], `${replay.label}: nothing is taken back at ${t.toFixed(2)}`));
      before = values;
    }
    assert.ok(replay.at(0).rows.every((row) => row.shown === 0 && row.shippedGold === 0 && row.ruleTeacher === 0), replay.label);
  }
});

test('each further input: every label flies along its row from its own column into the merged column, lands as it is written, and the label left on top is the one the merge keeps', () => {
  for (const replay of further()) {
    const { label } = replay;
    const rows = replay.at(replay.timeline.duration).rows;
    for (const [kind, source, from, to] of PASSES) {
      rows.forEach((row, index) => {
        const text = row[source];
        if (text === null) return;
        const y = ROW_Y + index * ROW_STEP;
        let seen = 0;
        let last = from;
        const flying = [];
        for (const t of momentsOf(replay.timeline, kind)) {
          const now = replay.at(t).rows[index];
          const fly = now.fly[kind];
          const on = drawnFor(replay, t).texts.filter((entry) => close(entry.y, y + 13) && entry.align === 'center' && entry.text === text);
          if (fly > 0 && fly < 1) {
            // In flight the label is drawn whole on its own row, between its two columns, never back toward where it
            // came from, and it is not yet written in the merged column.
            const x = lerp(from, to, ease(fly));
            assert.ok(on.some((entry) => close(entry.x, x + PILL / 2, 1e-6) && entry.alpha === 1), `${label}: ${row.id}'s ${source} label in flight in ${kind} at ${t.toFixed(2)}`);
            assert.ok(x > from && x < to && x >= last, `${label}: ${row.id}'s ${source} label moves only toward the merged column`);
            assert.ok(now[kind] < 1, `${label}: ${row.id}'s ${source} label is written in its column only as it lands, in ${kind}`);
            last = x;
            flying.push(t);
            if (x > from + 1 && x < to - 1) seen += 1;
          } else {
            assert.equal(now[kind], fly, `${label}: ${row.id}'s ${source} label is written as it lands, and not before it flies, in ${kind}`);
          }
        }
        assert.ok(seen > 1, `${label}: ${row.id}: the ${source} label ${text} is seen on its way in ${kind}`);
        assert.ok(flying.at(-1) - flying[0] >= FLY - 0.15, `${label}: ${row.id}: the ${source} label flies for ${FLY} s in ${kind}`);
      });
    }
    const end = drawnFor(replay, replay.timeline.duration);
    rows.forEach((row, index) => {
      const y = ROW_Y + index * ROW_STEP;
      const on = end.texts.filter((entry) => close(entry.y, y + 13) && entry.align === 'center').map((entry) => [micro(entry.x - PILL / 2), entry.text]);
      const top = (x) => [...on].reverse().find(([px]) => close(px, x));
      assert.equal(top(X_SHIPPED)[1], row.teacher ?? row.gold, `${label}: ${row.id} as shipped`);
      assert.equal(top(X_RULE)[1], row.gold ?? row.teacher, `${label}: ${row.id} with the rule`);
    });
  }
});

test('each further input: the gold labels each table keeps grow as bars, and the practice marks grow down the rows of the tickets held out', () => {
  for (const replay of further()) {
    const { label, trace: built } = replay;
    const drawn = (t) => drawnFor(replay, t);
    const bars = (t) => drawn(t).rects.filter((rect) => rect.h === 8 && rect.x >= COUNT_BAR.x - 1e-9 && rect.y > 360).map((rect) => [micro(rect.x), rect.y, micro(rect.w), rect.color]);
    const { count, shipped } = built.gold;
    assert.deepEqual(bars(replay.timeline.duration), [[COUNT_BAR.x, 370, shipped * COUNT_BAR.per, COLOR.gold], [COUNT_BAR.x + shipped * COUNT_BAR.per, 370, (count - shipped) * COUNT_BAR.per, COLOR.red],
      [COUNT_BAR.x, 388, count * COUNT_BAR.per, COLOR.gold]], label);
    assert.ok(COUNT_BAR.x + count * COUNT_BAR.per <= W - LEFT, `${label}: the bars end within the canvas`);
    assert.deepEqual(bars(beatIn(replay, 'shippedCount').start + 0.5), [], label);
    assert.ok(momentsOf(replay.timeline, 'shippedCount').some((t) => bars(t).some(([, y, w]) => y === 370 && w > 0 && w < shipped * COUNT_BAR.per - 1)), `${label}: the bar as shipped is seen growing`);
    assert.ok(momentsOf(replay.timeline, 'ruleGold').some((t) => bars(t).some(([, y, w]) => y === 388 && w > 0 && w < count * COUNT_BAR.per - 1)), `${label}: the bar with the rule is seen growing`);
    const marks = (t) => drawn(t).rects.filter((rect) => rect.color === COLOR.held && rect.w === 3 && rect.y < 440).map((rect) => [Math.round((rect.y + 2 - ROW_Y) / ROW_STEP), micro(rect.h), rect.x, micro(rect.y)]);
    assert.deepEqual(marks(replay.timeline.duration).map(([index, h, x, y]) => [built.tickets[index].id, h, x, y]),
      built.tickets.map((ticket, index) => [ticket.id, index]).filter(([id]) => built.practice.heldOut.includes(id)).map(([id, index]) => [id, ROW_H + 4, LEFT - 12, ROW_Y + index * ROW_STEP - 2]), label);
    assert.ok(momentsOf(replay.timeline, 'practice').some((t) => marks(t).some(([, h]) => h > 0 && h < ROW_H + 4)), `${label}: a mark is seen growing`);
  }
});

test('each further input: each text is written where its part of the picture stands, as solid as that part, and a label in flight over the rows at rest', () => {
  for (const replay of further()) {
    for (let t = 0; t <= replay.timeline.duration + 1e-9; t += 0.05) {
      const drawn = drawnFor(replay, t).texts.map((item) => [item.text, micro(item.x), item.y, item.color, micro(item.alpha)]);
      const wanted = textsAt(replay.at(t)).map(([text, x, y, color, alpha]) => [text, micro(x), y, color, micro(alpha)]);
      assert.deepEqual(drawn, wanted, `${replay.label} at ${t.toFixed(2)}`);
    }
  }
});

test('each further input ends on the picture its labels give, text by text, and keeps every text on the canvas and apart', () => {
  for (const replay of [lessonReplay, ...further()]) {
    sameTexts(drawnFor(replay, replay.timeline.duration).texts, finishedTextsFor(replay.data), replay.label);
    keepsApart(replay, replay.label, [...everyTenth(replay), ...stepEnds(replay)]);
    assert.ok(drawnFor(replay, replay.timeline.duration).texts.every((item) => /^[\x20-\x7e]*$/.test(item.text)), `${replay.label}: plain letters and digits only`);
    assert.ok(drawnFor(replay, replay.timeline.duration).rects.every((rect) => rect.x >= 0 && rect.y >= 0 && rect.x + rect.w <= W && rect.y + rect.h <= H), replay.label);
  }
});

// Inputs at the edges of the limits: the same list, under the same names, as the Python suite's. Each is the lesson's
// labels, the airline's or the software company's with changes, a path and a value each (GONE takes the name away),
// or a whole input. Each is drawn (key null), or refused at the first limit it breaks, with the reason below.
const GONE = '@gone@';
const LIMIT_CASES = [
  {"name": "an input with a further field", "base": "lesson", "changes": [[["note"], "tickets"]], "key": "fields"},
  {"name": "an input without its tickets held out", "base": "lesson", "changes": [[["heldOut"], "@gone@"]], "key": "fields"},
  {"name": "an input whose tickets held out are named held_out", "base": "lesson", "changes": [[["held_out"], ["t05", "t07"]], [["heldOut"], "@gone@"]], "key": "fields"},
  {"name": "a list for an input", "base": null, "input": [{"t01": "refund", "t02": "login", "t03": "billing", "t04": "refund", "t05": "refund", "t06": "login", "t07": "shipping", "t08": "billing", "t09": "billing", "t10": "shipping"}, {"t02": "login", "t05": "chargeback", "t07": "shipping", "t09": "refund", "t11": "chargeback"}, ["t05", "t07"]], "key": "fields"},
  {"name": "null for an input", "base": null, "input": null, "key": "fields"},
  {"name": "a text for an input", "base": null, "input": "labels.json", "key": "fields"},
  {"name": "the teacher's labels as a list of pairs", "base": "lesson", "changes": [[["teacher"], [["t01", "refund"], ["t02", "login"], ["t03", "billing"], ["t04", "refund"], ["t05", "refund"], ["t06", "login"], ["t07", "shipping"], ["t08", "billing"], ["t09", "billing"], ["t10", "shipping"]]]], "key": "labels"},
  {"name": "the gold labels as null", "base": "lesson", "changes": [[["gold"], null]], "key": "labels"},
  {"name": "the gold labels as a text", "base": "lesson", "changes": [[["gold"], "t02=login t05=chargeback"]], "key": "labels"},
  {"name": "no gold labels at all", "base": "lesson", "changes": [[["gold"], {}]], "key": "replaced"},
  {"name": "no labels of the teacher at all", "base": "lesson", "changes": [[["teacher"], {}]], "key": "replaced"},
  {"name": "an id of 10 characters, the most there is", "base": "lesson", "changes": [[["gold"], {"t02": "login", "t05": "chargeback", "t07": "shipping", "t09": "refund", "t123456789": "chargeback"}]], "key": null},
  {"name": "an id of 11 characters", "base": "lesson", "changes": [[["gold"], {"t02": "login", "t05": "chargeback", "t07": "shipping", "t09": "refund", "t1234567890": "chargeback"}]], "key": "id"},
  {"name": "an id of digits alone, which JavaScript puts first", "base": "lesson", "changes": [[["teacher"], {"t01": "refund", "t02": "login", "t03": "billing", "t04": "refund", "t05": "refund", "t06": "login", "t07": "shipping", "t08": "billing", "t09": "billing", "10": "shipping"}]], "key": "id"},
  {"name": "an id that begins with a digit", "base": "lesson", "changes": [[["teacher"], {"t01": "refund", "t02": "login", "t03": "billing", "t04": "refund", "t05": "refund", "t06": "login", "t07": "shipping", "t08": "billing", "t09": "billing", "1t0": "shipping"}]], "key": "id"},
  {"name": "an id with a capital letter", "base": "lesson", "changes": [[["gold"], {"t02": "login", "t05": "chargeback", "t07": "shipping", "t09": "refund", "T11": "chargeback"}]], "key": "id"},
  {"name": "an id named toString, a property every object has", "base": "lesson", "changes": [[["gold"], {"t02": "login", "t05": "chargeback", "t07": "shipping", "t09": "refund", "toString": "chargeback"}]], "key": "id"},
  {"name": "an id named valueOf", "base": "lesson", "changes": [[["teacher"], {"t01": "refund", "t02": "login", "t03": "billing", "t04": "refund", "t05": "refund", "t06": "login", "t07": "shipping", "t08": "billing", "t09": "billing", "valueOf": "shipping"}]], "key": "id"},
  {"name": "an id named constructor, 11 characters", "base": "lesson", "changes": [[["gold"], {"t02": "login", "t05": "chargeback", "t07": "shipping", "t09": "refund", "constructor": "chargeback"}]], "key": "id"},
  {"name": "an id with a newline at its end", "base": "lesson", "changes": [[["gold"], {"t02": "login", "t05": "chargeback", "t07": "shipping", "t09": "refund", "t11\n": "chargeback"}]], "key": "id"},
  {"name": "an empty id", "base": "lesson", "changes": [[["gold"], {"t02": "login", "t05": "chargeback", "t07": "shipping", "t09": "refund", "": "chargeback"}]], "key": "id"},
  {"name": "an id with a hyphen", "base": "lesson", "changes": [[["teacher"], {"t01": "refund", "t02": "login", "t03": "billing", "t04": "refund", "t05": "refund", "t06": "login", "t07": "shipping", "t08": "billing", "t09": "billing", "t-10": "shipping"}]], "key": "id"},
  {"name": "an id with an accented letter", "base": "lesson", "changes": [[["gold"], {"t02": "login", "t05": "chargeback", "t07": "shipping", "t09": "refund", "té11": "chargeback"}]], "key": "id"},
  {"name": "an id of digits alone after a label of the same set that is no label", "base": "lesson", "changes": [[["teacher"], {"t01": "re fund", "t02": "login", "t03": "billing", "t04": "refund", "t05": "refund", "t06": "login", "t07": "shipping", "t08": "billing", "t09": "billing", "t10": "shipping", "7": "login"}]], "key": "id"},
  {"name": "an id with a capital letter after a label of the same set that is no label", "base": "lesson", "changes": [[["teacher"], {"t01": "re fund", "t02": "login", "t03": "billing", "t04": "refund", "t05": "refund", "t06": "login", "t07": "shipping", "t08": "billing", "t09": "billing", "T10": "shipping"}]], "key": "id"},
  {"name": "a label of the teacher's that is no label, before an id of the gold labels that is none", "base": "lesson", "changes": [[["teacher", "t03"], "bill ing"], [["gold"], {"t02": "login", "t05": "chargeback", "t07": "shipping", "t09": "refund", "T11": "chargeback"}]], "key": "label"},
  {"name": "a label of 14 characters, the most there is", "base": "lesson", "changes": [[["gold", "t05"], "payment_failed"]], "key": null},
  {"name": "a label of 15 characters", "base": "lesson", "changes": [[["gold", "t05"], "billing_dispute"]], "key": "label"},
  {"name": "an empty label", "base": "lesson", "changes": [[["teacher", "t03"], ""]], "key": "label"},
  {"name": "a label with a space", "base": "lesson", "changes": [[["gold", "t05"], "charge back"]], "key": "label"},
  {"name": "a label with a slash", "base": "lesson", "changes": [[["teacher", "t04"], "refund/return"]], "key": "label"},
  {"name": "a label with an accented letter", "base": "lesson", "changes": [[["gold", "t11"], "réclamation"]], "key": "label"},
  {"name": "a label with a newline at its end", "base": "lesson", "changes": [[["gold", "t05"], "chargeback\n"]], "key": "label"},
  {"name": "a label that is a number", "base": "lesson", "changes": [[["teacher", "t03"], 5]], "key": "label"},
  {"name": "a label that is null", "base": "lesson", "changes": [[["gold", "t02"], null]], "key": "label"},
  {"name": "a label that is true", "base": "lesson", "changes": [[["gold", "t02"], true]], "key": "label"},
  {"name": "a label that is a list", "base": "lesson", "changes": [[["teacher", "t03"], ["billing"]]], "key": "label"},
  {"name": "a label that holds a lone surrogate", "base": "lesson", "changes": [[["gold", "t11"], "charge\ud800"]], "key": "label"},
  {"name": "labels with capitals, digits, underscores and hyphens", "base": "lesson", "changes": [[["teacher", "t01"], "Refund"], [["teacher", "t03"], "BILLING_2"], [["gold", "t11"], "charge-back"]], "key": null},
  {"name": "the tickets held out as a text", "base": "lesson", "changes": [[["heldOut"], "t05,t07"]], "key": "held out"},
  {"name": "the tickets held out as an object", "base": "lesson", "changes": [[["heldOut"], {"t05": true, "t07": true}]], "key": "held out"},
  {"name": "the tickets held out as null", "base": "lesson", "changes": [[["heldOut"], null]], "key": "held out"},
  {"name": "a ticket held out that has no label", "base": "lesson", "changes": [[["heldOut"], ["t05", "t12"]]], "key": "held out ticket"},
  {"name": "a ticket held out that is a number", "base": "lesson", "changes": [[["heldOut"], [5, "t07"]]], "key": "held out ticket"},
  {"name": "a ticket held out that is a list holding the id of a ticket", "base": "lesson", "changes": [[["heldOut"], [["t05"], "t07"]]], "key": "held out ticket"},
  {"name": "a ticket held out that is true, where a ticket is named true", "base": "lesson", "changes": [[["teacher"], {"t01": "refund", "t02": "login", "t03": "billing", "t04": "refund", "t05": "refund", "t06": "login", "t07": "shipping", "t08": "billing", "t09": "billing", "t10": "shipping", "true": "login"}], [["heldOut"], [true, "t07"]]], "key": "held out ticket"},
  {"name": "a ticket held out twice", "base": "lesson", "changes": [[["heldOut"], ["t05", "t07", "t05"]]], "key": "held twice"},
  {"name": "a ticket held out that has a gold label only", "base": "lesson", "changes": [[["heldOut"], ["t07", "t11"]]], "key": null},
  {"name": "tickets held out in another order than the rows", "base": "lesson", "changes": [[["heldOut"], ["t07", "t05", "t01"]]], "key": null},
  {"name": "twelve tickets, a ticket more for the teacher", "base": "lesson", "changes": [[["teacher", "t12"], "login"]], "key": "tickets"},
  {"name": "twelve tickets, a ticket more for gold", "base": "lesson", "changes": [[["gold", "t12"], "refund"]], "key": "tickets"},
  {"name": "eleven tickets of the airline, a ticket more for gold", "base": "airline", "changes": [[["gold"], {"a07": "rebooking", "a01": "baggage", "a09": "delay", "a03": "refund", "a10": "baggage", "a05": "seat", "a11": "seat"}], [["gold", "a05"], "@gone@"]], "key": null},
  {"name": "six gold labels, the most there is, one more for t01", "base": "lesson", "changes": [[["gold", "t01"], "refund"]], "key": null},
  {"name": "seven gold labels", "base": "airline", "changes": [[["gold", "a08"], "baggage"]], "key": "gold"},
  {"name": "seven gold labels, all of them replaced but five", "base": "lesson", "changes": [[["gold", "t01"], "refund"], [["gold", "t03"], "billing"]], "key": "gold"},
  {"name": "two gold labels, both replaced, and no ticket with a gold label only", "base": "lesson", "changes": [[["gold"], {"t05": "chargeback", "t09": "refund"}]], "key": null},
  {"name": "one gold label replaced as shipped", "base": "lesson", "changes": [[["gold", "t09"], "billing"]], "key": "replaced"},
  {"name": "no gold label replaced as shipped", "base": "lesson", "changes": [[["gold", "t05"], "refund"], [["gold", "t09"], "billing"]], "key": "replaced"},
  {"name": "gold labels for tickets the teacher did not label, and none replaced", "base": "software", "changes": [[["gold"], {"s08": "access", "s09": "outage"}], [["heldOut"], ["s01", "s08"]]], "key": "replaced"},
  {"name": "three gold labels replaced, too many for the line of the disagreements even with short labels", "base": "software", "changes": [[["teacher", "s05"], "bug"], [["gold"], {"s06": "feature", "s02": "billing", "s08": "access", "s03": "outage", "s05": "ux"}]], "key": "lines"},
  {"name": "three gold labels replaced, with ids and labels of one letter, on four rows", "base": null, "input": {"teacher": {"a": "x", "b": "x", "c": "x", "d": "y"}, "gold": {"a": "y", "b": "y", "c": "y"}, "heldOut": ["c", "d"]}, "key": null},
  {"name": "one ticket held out", "base": "lesson", "changes": [[["heldOut"], ["t05"]]], "key": "held"},
  {"name": "no ticket held out", "base": "lesson", "changes": [[["heldOut"], []]], "key": "held"},
  {"name": "every ticket but two held out", "base": "lesson", "changes": [[["heldOut"], ["t01", "t02", "t03", "t04", "t05", "t06", "t07", "t08", "t09"]]], "key": null},
  {"name": "every ticket but one held out", "base": "lesson", "changes": [[["heldOut"], ["t01", "t02", "t03", "t04", "t05", "t06", "t07", "t08", "t09", "t10"]]], "key": "table"},
  {"name": "every ticket held out", "base": "software", "changes": [[["heldOut"], ["s01", "s02", "s03", "s04", "s05", "s06", "s07", "s08"]]], "key": "table"},
  {"name": "a line of the disagreements of 133 characters, the most there is", "base": "lesson", "changes": [[["teacher", "t05"], "refund_request"], [["gold", "t09"], "refunds"]], "key": null},
  {"name": "a line of the disagreements of 134 characters", "base": "lesson", "changes": [[["teacher", "t05"], "refund_request"], [["gold", "t09"], "refunds"], [["gold", "t05"], "chargebacks"]], "key": "lines"},
  {"name": "four gold labels replaced, too many for the line of the disagreements", "base": "lesson", "changes": [[["gold"], {"t02": "billing", "t05": "chargeback", "t07": "login", "t09": "refund"}]], "key": "lines"},
  {"name": "eleven tickets with ids of 10 characters, six gold labels and four held out, at the edges of the figure", "base": null, "input": {"teacher": {"ticket0001": "refund", "ticket0002": "login", "ticket0003": "billing", "ticket0004": "refund", "ticket0005": "refund", "ticket0006": "login", "ticket0007": "shipping", "ticket0008": "billing", "ticket0009": "billing"}, "gold": {"ticket0005": "fraud", "ticket0002": "login", "ticket0009": "refund", "ticket0010": "refund", "ticket0011": "login", "ticket0007": "shipping"}, "heldOut": ["ticket0001", "ticket0005", "ticket0010", "ticket0011"]}, "key": null},
  {"name": "five tickets held out with ids of 10 characters, too many for the practice line", "base": null, "input": {"teacher": {"ticket0001": "refund", "ticket0002": "login", "ticket0003": "billing", "ticket0004": "refund", "ticket0005": "refund", "ticket0006": "login", "ticket0007": "shipping", "ticket0008": "billing", "ticket0009": "billing"}, "gold": {"ticket0005": "fraud", "ticket0002": "login", "ticket0009": "refund", "ticket0010": "refund", "ticket0011": "login", "ticket0007": "shipping"}, "heldOut": ["ticket0001", "ticket0005", "ticket0010", "ticket0011", "ticket0003"]}, "key": "lines"},
];
const BASES = { lesson: data, airline: ALTERNATES[0], software: ALTERNATES[1] };
const inputOf = ({ base, changes, input }) => {
  if (base === null) return structuredClone(input);
  const built = structuredClone(BASES[base]);
  for (const [path, value] of changes) {
    let holder = built;
    for (const part of path.slice(0, -1)) holder = holder[part];
    if (value === GONE) delete holder[path.at(-1)];
    else holder[path.at(-1)] = structuredClone(value);
  }
  return built;
};
const REFUSALS = {
  "an input with a further field": "the input holds exactly teacher, gold and heldOut",
  "an input without its tickets held out": "the input holds exactly teacher, gold and heldOut",
  "an input whose tickets held out are named held_out": "the input holds exactly teacher, gold and heldOut",
  "a list for an input": "the input holds exactly teacher, gold and heldOut",
  "null for an input": "the input holds exactly teacher, gold and heldOut",
  "a text for an input": "the input holds exactly teacher, gold and heldOut",
  "the teacher's labels as a list of pairs": "the teacher's labels are [[\"t01\",\"refund\"],[\"t02\",\"login\"],[\"t03\",\"billing\"],[\"t04\",\"refund\"],[\"t05\",\"refund\"],[\"t06\",\"login\"],[\"t07\",\"shipping\"],[\"t08\",\"billing\"],[\"t09\",\"billing\"],[\"t10\",\"shipping\"]]: the label of each ticket, by its id",
  "the gold labels as null": "the gold labels are null: the label of each ticket, by its id",
  "the gold labels as a text": "the gold labels are \"t02=login t05=chargeback\": the label of each ticket, by its id",
  "no gold labels at all": "the teacher's labels replace no gold label as shipped: two or more, as the step says the tickets that lose the label a person gave them, and the count calls the others corrections",
  "no labels of the teacher at all": "the teacher's labels replace no gold label as shipped: two or more, as the step says the tickets that lose the label a person gave them, and the count calls the others corrections",
  "an id of 11 characters": "the gold labels name the ticket \"t1234567890\": an id of 1 to 10 lowercase letters and digits that begins with a letter, as an id is written in the 68 px before the teacher's column, an id of digits alone would be put first by JavaScript, out of the order the labels came in, and no such id is the name of a property every object has, such as toString",
  "an id of digits alone, which JavaScript puts first": "the teacher's labels name the ticket \"10\": an id of 1 to 10 lowercase letters and digits that begins with a letter, as an id is written in the 68 px before the teacher's column, an id of digits alone would be put first by JavaScript, out of the order the labels came in, and no such id is the name of a property every object has, such as toString",
  "an id that begins with a digit": "the teacher's labels name the ticket \"1t0\": an id of 1 to 10 lowercase letters and digits that begins with a letter, as an id is written in the 68 px before the teacher's column, an id of digits alone would be put first by JavaScript, out of the order the labels came in, and no such id is the name of a property every object has, such as toString",
  "an id with a capital letter": "the gold labels name the ticket \"T11\": an id of 1 to 10 lowercase letters and digits that begins with a letter, as an id is written in the 68 px before the teacher's column, an id of digits alone would be put first by JavaScript, out of the order the labels came in, and no such id is the name of a property every object has, such as toString",
  "an id named toString, a property every object has": "the gold labels name the ticket \"toString\": an id of 1 to 10 lowercase letters and digits that begins with a letter, as an id is written in the 68 px before the teacher's column, an id of digits alone would be put first by JavaScript, out of the order the labels came in, and no such id is the name of a property every object has, such as toString",
  "an id named valueOf": "the teacher's labels name the ticket \"valueOf\": an id of 1 to 10 lowercase letters and digits that begins with a letter, as an id is written in the 68 px before the teacher's column, an id of digits alone would be put first by JavaScript, out of the order the labels came in, and no such id is the name of a property every object has, such as toString",
  "an id named constructor, 11 characters": "the gold labels name the ticket \"constructor\": an id of 1 to 10 lowercase letters and digits that begins with a letter, as an id is written in the 68 px before the teacher's column, an id of digits alone would be put first by JavaScript, out of the order the labels came in, and no such id is the name of a property every object has, such as toString",
  "an id with a newline at its end": "the gold labels name the ticket \"t11\\n\": an id of 1 to 10 lowercase letters and digits that begins with a letter, as an id is written in the 68 px before the teacher's column, an id of digits alone would be put first by JavaScript, out of the order the labels came in, and no such id is the name of a property every object has, such as toString",
  "an empty id": "the gold labels name the ticket \"\": an id of 1 to 10 lowercase letters and digits that begins with a letter, as an id is written in the 68 px before the teacher's column, an id of digits alone would be put first by JavaScript, out of the order the labels came in, and no such id is the name of a property every object has, such as toString",
  "an id with a hyphen": "the teacher's labels name the ticket \"t-10\": an id of 1 to 10 lowercase letters and digits that begins with a letter, as an id is written in the 68 px before the teacher's column, an id of digits alone would be put first by JavaScript, out of the order the labels came in, and no such id is the name of a property every object has, such as toString",
  "an id with an accented letter": "the gold labels name the ticket \"té11\": an id of 1 to 10 lowercase letters and digits that begins with a letter, as an id is written in the 68 px before the teacher's column, an id of digits alone would be put first by JavaScript, out of the order the labels came in, and no such id is the name of a property every object has, such as toString",
  "an id of digits alone after a label of the same set that is no label": "the teacher's labels name the ticket \"7\": an id of 1 to 10 lowercase letters and digits that begins with a letter, as an id is written in the 68 px before the teacher's column, an id of digits alone would be put first by JavaScript, out of the order the labels came in, and no such id is the name of a property every object has, such as toString",
  "an id with a capital letter after a label of the same set that is no label": "the teacher's labels name the ticket \"T10\": an id of 1 to 10 lowercase letters and digits that begins with a letter, as an id is written in the 68 px before the teacher's column, an id of digits alone would be put first by JavaScript, out of the order the labels came in, and no such id is the name of a property every object has, such as toString",
  "a label of the teacher's that is no label, before an id of the gold labels that is none": "the teacher's labels give t03 the label \"bill ing\": 1 to 14 letters, digits, underscores and hyphens, as a label is written in the middle of its box of 96 px",
  "a label of 15 characters": "the gold labels give t05 the label \"billing_dispute\": 1 to 14 letters, digits, underscores and hyphens, as a label is written in the middle of its box of 96 px",
  "an empty label": "the teacher's labels give t03 the label \"\": 1 to 14 letters, digits, underscores and hyphens, as a label is written in the middle of its box of 96 px",
  "a label with a space": "the gold labels give t05 the label \"charge back\": 1 to 14 letters, digits, underscores and hyphens, as a label is written in the middle of its box of 96 px",
  "a label with a slash": "the teacher's labels give t04 the label \"refund/return\": 1 to 14 letters, digits, underscores and hyphens, as a label is written in the middle of its box of 96 px",
  "a label with an accented letter": "the gold labels give t11 the label \"réclamation\": 1 to 14 letters, digits, underscores and hyphens, as a label is written in the middle of its box of 96 px",
  "a label with a newline at its end": "the gold labels give t05 the label \"chargeback\\n\": 1 to 14 letters, digits, underscores and hyphens, as a label is written in the middle of its box of 96 px",
  "a label that is a number": "the teacher's labels give t03 the label 5: 1 to 14 letters, digits, underscores and hyphens, as a label is written in the middle of its box of 96 px",
  "a label that is null": "the gold labels give t02 the label null: 1 to 14 letters, digits, underscores and hyphens, as a label is written in the middle of its box of 96 px",
  "a label that is true": "the gold labels give t02 the label true: 1 to 14 letters, digits, underscores and hyphens, as a label is written in the middle of its box of 96 px",
  "a label that is a list": "the teacher's labels give t03 the label [\"billing\"]: 1 to 14 letters, digits, underscores and hyphens, as a label is written in the middle of its box of 96 px",
  "a label that holds a lone surrogate": "the gold labels give t11 the label \"charge\\ud800\": 1 to 14 letters, digits, underscores and hyphens, as a label is written in the middle of its box of 96 px",
  "the tickets held out as a text": "the tickets held out are \"t05,t07\": a list of ids",
  "the tickets held out as an object": "the tickets held out are {\"t05\":true,\"t07\":true}: a list of ids",
  "the tickets held out as null": "the tickets held out are null: a list of ids",
  "a ticket held out that has no label": "ticket 2 held out is \"t12\": a ticket that has a label, as its row is marked and the step says it stays out of the training table",
  "a ticket held out that is a number": "ticket 1 held out is 5: a ticket that has a label, as its row is marked and the step says it stays out of the training table",
  "a ticket held out that is a list holding the id of a ticket": "ticket 1 held out is [\"t05\"]: a ticket that has a label, as its row is marked and the step says it stays out of the training table",
  "a ticket held out that is true, where a ticket is named true": "ticket 1 held out is true: a ticket that has a label, as its row is marked and the step says it stays out of the training table",
  "a ticket held out twice": "the ticket t05 is held out twice: once, as the step names each ticket held out",
  "twelve tickets, a ticket more for the teacher": "there are 12 tickets: at most 11, as a row is drawn for each, and row 12 would end at 376 px, below the line of the counts at 370",
  "twelve tickets, a ticket more for gold": "there are 12 tickets: at most 11, as a row is drawn for each, and row 12 would end at 376 px, below the line of the counts at 370",
  "seven gold labels": "there are 7 gold labels: with the rule the last would be written 3.75 s into its step, after the count that says all of them are in the table, at 3.3 s",
  "seven gold labels, all of them replaced but five": "there are 7 gold labels: with the rule the last would be written 3.75 s into its step, after the count that says all of them are in the table, at 3.3 s",
  "one gold label replaced as shipped": "the teacher's labels replace the gold label of t05 alone as shipped: two or more, as the step says the tickets that lose the label a person gave them, and the count calls the others corrections",
  "no gold label replaced as shipped": "the teacher's labels replace no gold label as shipped: two or more, as the step says the tickets that lose the label a person gave them, and the count calls the others corrections",
  "gold labels for tickets the teacher did not label, and none replaced": "the teacher's labels replace no gold label as shipped: two or more, as the step says the tickets that lose the label a person gave them, and the count calls the others corrections",
  "three gold labels replaced, too many for the line of the disagreements even with short labels": "the line of the disagreements has 146 characters: at most 133, as it is written from 28 px and would end at 947.8 px, past 872",
  "one ticket held out": "only t05 is held out: two or more, as the step says the tickets held out stay out of the training table",
  "no ticket held out": "no ticket is held out: two or more, as the step says the tickets held out stay out of the training table",
  "every ticket but one held out": "the training table has one ticket: two or more, as the step counts its tickets",
  "every ticket held out": "the training table has no tickets: two or more, as the step counts its tickets",
  "a line of the disagreements of 134 characters": "the line of the disagreements has 134 characters: at most 133, as it is written from 28 px and would end at 872.2 px, past 872",
  "four gold labels replaced, too many for the line of the disagreements": "the line of the disagreements has 203 characters: at most 133, as it is written from 28 px and would end at 1306.9 px, past 872",
  "five tickets held out with ids of 10 characters, too many for the practice line": "the line of the practice has 137 characters: at most 133, as it is written from 28 px and would end at 891.1 px, past 872",
};
const KEYS = [
  ['fields', /^the input holds exactly /],
  ['labels', /^(the teacher's labels|the gold labels) are .+: the label of each ticket, by its id$/],
  ['id', /^(the teacher's labels|the gold labels) name the ticket /],
  ['label', /^(the teacher's labels|the gold labels) give \S+ the label /],
  ['held out', /^the tickets held out are /],
  ['held out ticket', /^ticket \d+ held out is /],
  ['held twice', /^the ticket \S+ is held out twice/],
  ['tickets', /^there are \d+ tickets: at most /],
  ['gold', /^there are \d+ gold labels: with the rule /],
  ['replaced', /^the teacher's labels replace /],
  ['held', /^(only \S+ is|no ticket is) held out: /],
  ['table', /^the training table has (one ticket|no tickets): /],
  ['lines', /^the line of the (disagreements|practice) has \d+ characters: /],
  ['captions pace', /^the caption of the step \S+ is read at /],
];
const keyOf = (message) => {
  const found = KEYS.filter(([, pattern]) => pattern.test(message));
  assert.equal(found.length, 1, `one limit names: ${message}`);
  return found[0][0];
};

test('the further inputs are drawn only within the limits: each input at an edge is drawn, or refused with its reason', () => {
  assert.equal(PREFIX, 'these labels cannot be drawn truthfully: ');
  assert.deepEqual([LIMIT_CASES.length, new Set(LIMIT_CASES.map(({ name }) => name)).size], [71, 71]);
  const refused = {};
  const drawn = [];
  for (const entry of LIMIT_CASES) {
    const { name } = entry;
    const input = inputOf(entry);
    let built;
    try { built = buildTrace(input); } catch (error) {
      assert.ok(error instanceof RangeError && error.message.startsWith(PREFIX), `${name}: ${error.message}`);
      refused[name] = error.message.slice(PREFIX.length);
      assert.equal(keyOf(refused[name]), entry.key, `${name}: refused at ${entry.key}`);
      continue;
    }
    assert.equal(entry.key, null, `${name} is drawn`);
    drawn.push(name);
    // Labels drawn at an edge are traced as they are worked out here, their captions' claims hold and say what those
    // come to, they finish on the texts that gives, and they keep every text on the canvas and apart.
    traceHolds(built, input, name);
    claimsHold(input, name);
    const replay = replayOf(input, null, name);
    assert.deepEqual(replay.timeline.beats.map((beat) => beat.caption), captionsFor(input), `${name}: the captions say what the labels come to`);
    sameTexts(drawnFor(replay, replay.timeline.duration).texts, finishedTextsFor(input), name);
    keepsApart(replay, name, stepEnds(replay));
  }
  assert.deepEqual(refused, REFUSALS);
  assert.equal(drawn.length, 12, 'Twelve inputs at an edge are drawn');
  assert.deepEqual(new Set(Object.values(refused).map(keyOf)), new Set(KEYS.map(([key]) => key).filter((key) => key !== 'captions pace')),
    'every limit but one refuses an input first: the one that stands behind the others');
  // An id is written from 28 px: 10 characters end at 91 px, 5 px before the teacher's column at 96, and 11 would end at
  // 97.3 px, in it. A label of 14 characters takes 88.2 px of its box of 96, 3.9 px clear on each side, and one of 15
  // would leave 0.75 px. Row 12 would end at 376 px, below the line of the counts and its bar at 370; row 11, with the
  // red edge around a label lost, ends at 353. A line of 133 characters ends at 865.9 px, within the canvas less its
  // margin, 872, and one of 134 at 872.2. With the rule a sixth gold label is written by 3.25 s, before the count at 3.3
  // s, and a seventh would be written at 3.75 s.
  assert.ok(within(LEFT + MOST_ID * 6.3, 91) && within(LEFT + (MOST_ID + 1) * 6.3, 97.3) && X_TEACHER === 96);
  assert.ok(within(MOST_LABEL * 6.3, 88.2) && within((PILL - MOST_LABEL * 6.3) / 2, 3.9) && within((PILL - (MOST_LABEL + 1) * 6.3) / 2, 0.75));
  assert.ok(ROW_Y + MOST_TICKETS * ROW_STEP + ROW_H === 376 && ROW_Y + (MOST_TICKETS - 1) * ROW_STEP + ROW_H + 3 === 353);
  assert.ok(within(LEFT + MOST_LINE * 6.3, 865.9) && within(LEFT + (MOST_LINE + 1) * 6.3, 872.2) && W - LEFT === 872);
  assert.ok(GOLD_FROM + 5 * GOLD_PACE + WRITING === 3.25 && GOLD_FROM + 6 * GOLD_PACE + WRITING === 3.75 && COUNTED_AT === 3.3);
  for (const name of ['an id of 10 characters, the most there is', 'labels with capitals, digits, underscores and hyphens', 'a label of 14 characters, the most there is',
    'a ticket held out that has a gold label only', 'tickets held out in another order than the rows', 'eleven tickets of the airline, a ticket more for gold',
    'six gold labels, the most there is, one more for t01', 'two gold labels, both replaced, and no ticket with a gold label only',
    'three gold labels replaced, with ids and labels of one letter, on four rows', 'every ticket but two held out',
    'a line of the disagreements of 133 characters, the most there is',
    'eleven tickets with ids of 10 characters, six gold labels and four held out, at the edges of the figure']) {
    assert.ok(drawn.includes(name), name);
  }
});

test('the further inputs: the limit that stands behind the others refuses nothing that they let through', () => {
  // What a caption writes besides the lesson's words is counts and ids. Every count has one digit but that of the
  // teacher's labels, which may be 10 or 11: there are at most 6 gold labels and 11 tickets, two of them or more held
  // out. The ids are those of the tickets that lose their gold label, which are the disagreements, and of the tickets
  // held out. The line of the disagreements holds two of ids of 10 characters at the most, or three of 14 characters
  // in all, so the captions name them in 25 characters at the most; the practice line names the tickets held out in
  // 57. A trace with 11 labels of the teacher, 6 gold labels and those ids has its captions read at no more than
  // 37.95 characters a second, the practice's the fastest, and no input drawn has a caption longer than it: the
  // pace refuses nothing the other limits let through.
  const widest = structuredClone(lessonReplay.trace);
  const ids = [...'abcdefghijk'].map((letter) => letter.repeat(MOST_ID));
  widest.tickets = ids.map((id, index) => ({ ...widest.tickets[0], id, teacher: 'x', replaced: index < 2 }));
  widest.gold = { count: 6, shipped: 4, rule: 6 };
  widest.both = 6;
  widest.differ = ids.slice(0, 2).map((id) => ({ id, gold: 'x', teacher: 'y' }));
  widest.practice = { heldOut: [...ids.slice(0, 4), 'e'.repeat(6)], tickets: 9, gold: 0, teacher: 0 };
  assert.deepEqual([and(widest.practice.heldOut).length, and(ids.slice(0, 2)).length], [57, 25]);
  const wide = buildTimeline(widest).beats;
  const paces = Object.fromEntries(wide.map((beat) => [beat.kind, beat.caption.length / beat.duration]));
  assert.equal(Object.keys(paces).sort((a, b) => paces[a] - paces[b]).at(-1), 'practice');
  assert.ok(within(paces.practice, 37.95, 0.005) && paces.practice < PACE, `${paces.practice.toFixed(2)} characters a second`);
  const replays = [lessonReplay, ...further(), ...LIMIT_CASES.filter((entry) => entry.key === null).map((entry) => replayOf(inputOf(entry), null, entry.name))];
  for (const replay of replays) {
    const w = worked(replay.data);
    assert.ok(differLine(w).length <= MOST_LINE && practiceLine(w).length <= MOST_LINE, replay.label);
    assert.ok(w.differ.length <= 3 && and(w.differ.map((entry) => entry.id)).length <= 25 && and(w.practice.heldOut).length <= 57, `${replay.label}: the ids the captions name`);
    replay.timeline.beats.forEach((beat, index) => assert.ok(beat.caption.length <= wide[index].caption.length, `${replay.label}, ${beat.kind}`));
  }
});
