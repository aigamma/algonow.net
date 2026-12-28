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
