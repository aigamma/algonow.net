// The lesson animation must replay the real functions: its trace is compared
// with the fixture the Python suite derives from solution.py and the practice
// files, its timeline must be a reading pace, and its scenes must stay
// consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, keyOf, teacher, step, shownByTeacher, slipAt, run, inOrder, reached, withLabels, summed, toAsk, several, all, named, xOfMove, yOfTask, ROOM, X_NOTE, GRID, TEXT, W, H,
  DROP, CLOSE_IN, linesOf, firstBoxOf, stuckOf, PRACTICE_SAID, PRACTICE_FIRST, widthOf, CHAR }
  from '../scenarios/label-the-states-the-student-reaches/visuals/studentStatesModel.js';
import { near as within, frame } from './helpers/lesson-motion.mjs';

const from = (relative) => new URL(`../scenarios/label-the-states-the-student-reaches/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(from('tasks.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(from('expected-trace.json'), 'utf8'));
const output = fs.readFileSync(from('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(from('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace, data);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
// The scene without its motion: every part that is there stands in its place, as the still picture draws it.
const still = (seconds) => ({ ...scene(seconds), motion: undefined });
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const endOf = (kind) => beatOf(kind).start + beatOf(kind).duration - 0.01;
const INK = '#e9edf6', DIM = '#9aa5bd', TRACK = '#33405c', GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const ASKED = [['has_order', 'refund'], ['has_reason', 'ask_order'], ['policy_checked', 'ask_reason']];
function seeded(seed) {
  let state = seed;
  return () => { state = (state * 1103515245 + 12345) % 2147483648; return (Math.floor(state / 65536) % 10000 + 0.5) / 10000; };
}
// A context that writes down what is drawn: texts and filled boxes, but for the one box that clears the canvas.
function recorder() {
  const calls = new Set();
  const written = [], rects = [];
  const state = { globalAlpha: 1 };
  const ctx = new Proxy({}, {
    get: (target, name) => (name === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(name));
      if (name === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle, alpha: state.globalAlpha, align: state.textAlign });
      if (name === 'fillRect' && !(args[2] === W && args[3] === H)) rects.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.fillStyle });
      return undefined;
    }),
    set: (target, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written, rects };
}
const drawn = (seconds, of = scene) => { const out = recorder(); drawScene(out.ctx, of(seconds)); return out; };
// Places in the picture, worked out here. The grid as shipped begins at 150 and the grid of the rule at 540. A task
// is a row 14 high at 92 and then every 20; a move is a box 26 wide every 30. A task that is done ends with a box
// 8 wide. A mark 2 high lies one point under the first box of each state that the teacher is asked about.
const LEFT = 150, RIGHT = 540;
const boxesOf = (picture, left) => picture.rects.filter((rect) => rect.h === 14 && rect.y < 430 && rect.x >= left && rect.x < left + 300).map((rect) => [rect.x, rect.y, rect.w, rect.color]);
// The boxes of one grid: the rows that are drawn, with no more boxes of a state without a row than `lost`.
function wantedBoxes(part, left, count, lost, known) {
  const boxes = [];
  part.rows.slice(0, count).forEach((row, place) => {
    let stuck = 0;
    row.states.forEach(([stage, wrong], move) => {
      const has = known.some((state) => state[0] === stage && state[1] === wrong);
      if (wrong && !has) { stuck += 1; if (stuck > lost) return; }
      boxes.push([left + move * 30, 92 + place * 20, 26, wrong ? (has ? DIM : RED) : TRACK]);
    });
    if (row.done) boxes.push([left + row.moves * 30, 92 + place * 20, 8, GREEN]);
  });
  return boxes;
}
const numbersOf = (picture, left) => picture.written.filter((entry) => entry.align === 'right' && entry.x === left - 12).map((entry) => [entry.text, entry.y, entry.color]);
const marksOf = (picture) => picture.rects.filter((rect) => rect.h === 2).map((rect) => [rect.x, rect.y, rect.w, rect.color]);
const MARKS = [[210, 127, 26, INK], [240, 167, 26, INK], [270, 187, 26, INK]];
const onLine = (picture, y) => picture.written.filter((entry) => entry.y === y && entry.align !== 'right').map((entry) => [entry.text, entry.x, entry.color]);
const results = (picture) => picture.written.filter((entry) => entry.y > 376 && entry.y < 430);
// The right end of a text at 0.6 em a character and a width of 1.1, as the audit of the figure text measures it.
const rightOf = (entry) => { const wide = entry.text.length * 6.3 * 1.1 * (entry.y === 30 ? 13 / 10.5 : 1); return entry.align === 'right' ? entry.x : entry.x + wide; };
const other = (changes) => { const given = { ...data, ...changes }; const traced = buildTrace(given); const line = buildTimeline(traced, given); return { given, traced, line, words: line.beats.map((beat) => beat.caption).join(' '), of: (seconds) => sceneAt(line, traced, given, seconds) }; };

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual([trace.shown, trace.teacher, trace.asked, trace.next, [trace.shipped.done, trace.shipped.moves, trace.shipped.table], [trace.rule.done, trace.rule.moves, trace.rule.table], trace.shipped.rows.map((row) => row.moves), trace.rule.rows.map((row) => row.moves),
    trace.shipped.rows[1].states.map(named), trace.rule.rows[1].states.map(named), trace.practice],
    [[['has_order', ''], ['has_reason', ''], ['policy_checked', ''], ['start', '']], 40, ASKED, [], [5, 60, 4], [10, 50, 7], [4, 8, 4, 8, 8, 4, 8, 4, 8, 4], [4, 6, 4, 6, 6, 4, 6, 4, 6, 4],
      ['start', 'has_order', ...Array(6).fill('has_order after refund')], ['start', 'has_order', 'has_order after refund', 'has_order', 'has_reason', 'policy_checked'],
      { shipped: { asked: [['has_reason', 'ask_order'], ['policy_checked', 'ask_reason']], done: 10, tasks: 12 }, answer: { asked: [['policy_checked', 'ask_reason'], ['start', 'refund']], done: 11, tasks: 12 } }]);
  // The parts of the port on seeded tasks, against runs made another way: a state as one text, and a table as a
  // plain object.
  const next = seeded(1431);
  for (let round = 0; round < 300; round += 1) {
    const where = `round ${round}`;
    const stages = ['start', ...Array.from({ length: Math.floor(next() * 4) }, (unused, place) => `s${place + 1}`)];
    const right = Object.fromEntries(stages.map((stage, place) => [stage, `go${place}`])), after = Object.fromEntries(stages.map((stage, place) => [stage, stages[place + 1] || 'done']));
    const tasks = Array.from({ length: Math.floor(next() * 7) }, (unused, place) => place + 1), limit = 2 + Math.floor(next() * 10);
    const moves = ['x', 'y', 'recap', 'go0', 'go1'];
    const slips = [];
    for (const task of tasks) for (let count = 0; count < limit; count += 1) if (next() < 0.15) slips.push([task, count, moves[Math.floor(next() * moves.length)]]);
    const given = { right, next: after, tasks, limit, fallback: moves[Math.floor(next() * moves.length)], slips, practice: data.practice };
    // The same world, done with texts.
    const teach = (text) => (text.split('/')[1] ? 'recap' : right[text.split('/')[0]]);
    const go = (text, move) => { const [stage, wrong] = text.split('/'); return wrong ? (move === 'recap' ? `${stage}/` : text) : (move === right[stage] ? `${after[stage]}/` : `${stage}/${move}`); };
    const play = (rows, task) => {
      let at = 'start/', count = 0;
      const seen = [];
      while (count < limit && at !== 'done/') {
        seen.push(at);
        const slip = slips.find((entry) => entry[0] === task && entry[1] === count);
        at = go(at, slip ? slip[2] : (at in rows ? rows[at] : given.fallback));
        count += 1;
      }
      return { done: at === 'done/', moves: count, states: seen };
    };
    const shown = {};
    if (tasks.length) { let at = 'start/'; for (let count = 0; count < limit && at !== 'done/'; count += 1) { shown[at] = teach(at); at = go(at, teach(at)); } }
    const table = shownByTeacher(given);
    assert.deepEqual([...table].map(([key, move]) => [key.replace('|', '/'), move]).sort(), Object.entries(shown).sort(), where);
    const text = (state) => `${state[0]}/${state[1]}`;
    for (const task of tasks) {
      const got = run(given, table, task), want = play(shown, task);
      assert.deepEqual([got.done, got.moves, got.states.map(text)], [want.done, want.moves, want.states], where);
    }
    const fresh = [...new Set(tasks.flatMap((task) => play(shown, task).states))].filter((at) => !(at in shown)).sort();
    assert.deepEqual(reached(given, table).map(text).sort(), fresh, where);
    const larger = withLabels(given, table, reached(given, table)), rows = { ...shown, ...Object.fromEntries(fresh.map((at) => [at, teach(at)])) };
    assert.deepEqual([[...larger].map(([key, move]) => [key.replace('|', '/'), move]).sort(), table.size, summed(given, larger)], [Object.entries(rows).sort(), Object.keys(shown).length,
      { done: tasks.filter((task) => play(rows, task).done).length, moves: tasks.reduce((sum, task) => sum + play(rows, task).moves, 0) }], where);
    // The practice variation: the count of tasks for each new state, and the order by count and then by name.
    const counts = {};
    for (const task of tasks) for (const at of new Set(play(shown, task).states)) if (!(at in shown)) counts[at] = (counts[at] || 0) + 1;
    const budget = Math.floor(next() * 4);
    const ranked = reached(given, table).slice().sort((one, two) => counts[text(two)] - counts[text(one)] || inOrder(one, two));
    assert.deepEqual([toAsk(given, table, budget, 'answer'), toAsk(given, table, budget, 'shipped')], [ranked.slice(0, budget), reached(given, table).slice(0, budget)], where);
  }
  const table = shownByTeacher(data);
  assert.deepEqual([keyOf(['start', '']), keyOf(['has_order', 'refund']), teacher(data, ['has_reason', '']), teacher(data, ['has_reason', 'x']), step(data, ['start', ''], 'ask_order'), step(data, ['start', ''], 'refund'), step(data, ['start', 'refund'], 'ask_order'),
    step(data, ['start', 'refund'], 'recap'), step(data, ['policy_checked', ''], 'refund'), slipAt(data, 2, 1), slipAt(data, 2, 2), slipAt(data, 3, 1), table.size, [...table.keys()].sort(), [['b', 'x'], ['a', 'y'], ['b', ''], ['a', '']].sort(inOrder),
    several(1, 'state', 'states'), several(0, 'state', 'states'), all(['a']), all(['a', 'b']), all(['a', 'b', 'c']), named(['start', '']), named(['start', 'refund']), ROOM, xOfMove(150, 3), yOfTask(9)],
    ['start|', 'has_order|refund', 'check_policy', 'recap', ['has_order', ''], ['start', 'refund'], ['start', 'refund'], ['start', ''], ['done', ''], 'refund', null, null, 4, ['has_order|', 'has_reason|', 'policy_checked|', 'start|'],
      [['a', ''], ['a', 'y'], ['b', ''], ['b', 'x']], '1 state', '0 states', 'a', 'a and b', 'a, b, and c', 'start', 'start after refund', 2, 240, 272]);
  // Other inputs, on which the words fall another way.
  const noslip = other({ slips: [] }), one = other({ tasks: [2] }), none = other({ tasks: [] }), two = other({ slips: [[1, 1, 'refund'], [1, 4, 'ask_order']] }), lucky = other({ fallback: 'recap' }), short = other({ limit: 5 }),
    alike = other({ practice: { ...data.practice, slips: [] } }), early = other({ slips: [[1, 0, 'refund'], [2, 0, 'refund'], [3, 0, 'refund']] });
  const end = (some) => drawn(999, some.of);
  assert.deepEqual([noslip.words.includes('The student does not slip in these 10 tasks, so it is never in a state that the teacher has not shown.'), noslip.words.includes('Here there is none, and nothing is asked.'),
    noslip.words.includes('The table stays as it is, and so do the runs of the student.'), noslip.words.includes('With the rule, 10 of 10 tasks are done in 40 moves, where the teacher needs 40. Practice'), marksOf(end(noslip)), onLine(end(noslip), 330), onLine(end(noslip), 306)[1],
    boxesOf(end(noslip), LEFT).some((box) => box[3] === RED), JSON.stringify(boxesOf(end(noslip), LEFT).map((box) => [box[0] - LEFT, ...box.slice(1)])) === JSON.stringify(boxesOf(end(noslip), RIGHT).map((box) => [box[0] - RIGHT, ...box.slice(1)]))],
    [true, true, true, true, [], [['asked: nothing, for no state is new', 28, INK]], ['4 rows: there was nothing to add', 540, DIM], false, true], 'with no slip the two grids are the same, nothing is asked, and no row is added');
  assert.deepEqual([one.words.includes("The teacher's 1 run shows 4 states"), one.words.includes('In 1 of the 1 tasks the student slips.'), one.words.includes('and the task is never done.'), one.words.includes('with 1 row more.'),
    one.words.includes('With the rule, 1 of 1 tasks are done in 6 moves, where the teacher needs 4. The 2 more are the slips and the recaps after them.'), end(one).written[0].text, numbersOf(end(one), LEFT), marksOf(end(one)),
    none.words.includes('Here there is no task, so the teacher shows nothing and the student has nothing to copy.'), none.words.includes('With no task there is no slip either.'), none.words.includes('As shipped, there is nothing to count.'),
    none.words.includes('With the rule, there is nothing to count either.'), end(none).rects.filter((rect) => rect.y < 430), onLine(end(none), 78), none.traced.shown],
    [true, true, true, true, true, '1 task done by the student: what happens after a slip?', [['2', 103, DIM]], [[210, 107, 26, INK]], true, true, true, true, [], [], []], 'one task is not plural, and its number is the number of the task; with no task nothing is drawn');
  assert.deepEqual([two.traced.asked, two.traced.next, two.traced.rule.done, two.words.includes('With the rule, 9 of 10 tasks are done in 44 moves, where the teacher needs 40. 1 state is new once more: with more rows the student gets further, and slips where it has not been before. That is the next round.'),
    boxesOf(end(two), RIGHT).filter((box) => box[1] === 92).map((box) => box[3]), lucky.words.includes('It does what it knows there, recap, and here that happens to lead back, so every task is done all the same.'), lucky.traced.shipped.done, lucky.traced.asked.length,
    boxesOf(end(lucky), LEFT).filter((box) => box[3] === RED).length, short.words.includes('With the rule, 5 of 10 tasks are done in 45 moves, where the teacher needs 40. The others ran out of moves: a task may take 5.'), short.traced.next,
    alike.words.includes('Practice variation: the teacher can be asked about 2 states only. Here both ways of choosing them get 12 of 12 tasks done.'), results(end(alike)).map((entry) => entry.text)[2],
    early.words.includes('In 3 of the 10 tasks the student slips.'), early.traced.asked, marksOf(end(early))],
    [[['has_order', 'refund']], [['has_reason', 'ask_order']], 9, true, [TRACK, TRACK, DIM, TRACK, TRACK, RED, RED, RED], true, 10, 3, 5, true, [], true, 'practice: 12 of 12 tasks done with room for 2 states; in the order of their names, 12', true, [['start', 'refund']],
      [[180, 107, 26, INK]]],
    'a task with two slips is red again after its second slip, in a state that the next round asks about; a student whose fallback is a recap is in a new state for one move and gets on; with five moves a task with a slip cannot be done; '
    + 'three tasks that slip at the same move reach one state, and one mark shows it');
  const tight = other({ limit: 3 }), mixed = other({ slips: [[1, 1, 'refund'], [1, 3, 'refund'], [2, 1, 'refund']], limit: 6, fallback: 'recap' });
  assert.deepEqual([tight.words.includes("The teacher's 10 runs show 3 states, and the student copies the move of the teacher in each. A task needs 4 moves and may take 3, so none can be done."), tight.words.includes('A task with no slip is done'),
    tight.words.includes('and 10 tasks are never done.'), tight.traced.shown.length, mixed.words.includes('In 2 of the 10 tasks the student slips.'), mixed.words.includes('It does what it knows there, recap, and 1 task is never done.'),
    mixed.words.includes('With the rule, 9 of 10 tasks are done in 44 moves, where the teacher needs 40. The others ran out of moves: a task may take 6.'), [mixed.traced.shipped.done, mixed.traced.rule.done, mixed.traced.next.length]],
    [true, false, true, 3, true, true, true, [9, 9, 0]],
    'when a task needs more moves than it may take, the words say so; when one of two tasks with a slip gets back and the other runs out of moves, the words count the one that is not done');
  // Two tasks slip, and one of them slips again at a stage that the teacher was asked about, with another wrong move.
  const further = other({ slips: [[1, 1, 'refund'], [1, 4, 'refund'], [2, 2, 'ask_order']] });
  // A practice file in which three states were each reached by one task: both ways choose the same two.
  const tied = other({ practice: { ...data.practice, slips: [[1, 3, 'ask_reason'], [2, 2, 'ask_order'], [9, 0, 'refund']] } });
  assert.deepEqual([further.traced.asked, further.traced.next, further.words.includes('With the rule, 9 of 10 tasks are done in 46 moves, where the teacher needs 40. 1 state is new once more:'),
    boxesOf(end(further), RIGHT).filter((box) => box[1] === 92).map((box) => box[3]), tied.traced.practice.answer, tied.traced.practice.shipped.asked,
    tied.words.includes('Practice variation: the teacher can be asked about 2 states only. Here both ways of choosing them get 11 of 12 tasks done.'), results(end(tied)).map((entry) => entry.text)[2]],
    [[['has_order', 'refund'], ['has_reason', 'ask_order']], [['has_reason', 'refund']], true, [TRACK, TRACK, DIM, TRACK, TRACK, RED, RED, RED], { asked: [['has_reason', 'ask_order'], ['policy_checked', 'ask_reason']], done: 11, tasks: 12 },
      [['has_reason', 'ask_order'], ['policy_checked', 'ask_reason']], true, 'practice: 11 of 12 tasks done with room for 2 states; in the order of their names, 11'],
    'two states are asked about and one is new once more: the stage has a row after one wrong move and none after another, and that box is red; when both ways choose the same states, the words say that they do as well');
  for (const some of [noslip, one, none, two, lucky, short, alike, early, tight, mixed, further, tied]) {
    assert.ok(!/undefined|null|NaN/.test(some.words), some.words);
    for (let t = 0; t <= some.line.duration; t += 0.7) assert.ok(drawn(t, some.of).written.every((entry) => !/undefined|null|NaN/.test(entry.text) && rightOf(entry) <= W), `at ${t.toFixed(1)}`);
  }
  assert.deepEqual([data.tasks.length, data.limit, data.fallback, data.slips, Object.keys(data.right), data.practice.tasks.length, data.practice.slips.length],
    [10, 8, 'ask_order', [[2, 1, 'refund'], [4, 2, 'ask_order'], [5, 3, 'ask_reason'], [7, 1, 'refund'], [9, 2, 'ask_order']], ['start', 'has_order', 'has_reason', 'policy_checked'], 12, 6], 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['start', 'lost', 'shipped', 'asked', 'rule', 'result', 'practice']);
  assert.deepEqual([timeline.markers, timeline.duration], [timeline.beats.map((beat) => beat.start), timeline.beats.reduce((sum, beat) => sum + beat.duration, 0)], 'a marker at the start of every beat, the first at zero, and no time after the last beat');
  assert.equal(timeline.markers[0], 0);
});

test('captions state the measured results, in the numbers the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ["Orbit distills a refund assistant. The teacher's 10 runs show 4 states, and the student copies the move of the teacher in each. A task with no slip is done in 4 moves.",
    'In 5 of the 10 tasks the student slips. Then it is in a state that no run of the teacher shows. It does what it knows there, ask_order, and these tasks are never done.',
    'As shipped, 5 of 10 tasks are done. More runs of the teacher add no row: the teacher never slips, so every run shows the same 4 states.',
    'With the rule, the student is run, and the states that it reached and has no row for are collected: 3 here. The teacher is asked for its move in each, and that move is a recap.',
    'The student is trained again, with 3 rows more. Now a slip leads to a state that it has a row for: it recaps, and goes on.',
    'With the rule, 10 of 10 tasks are done in 50 moves, where the teacher needs 40. The 10 more are the slips and the recaps after them.',
    'Practice variation: the teacher can be asked about 2 states only. With the ones in which the most tasks were lost, 11 of 12 tasks are done, and with the first ones in the order of their names 10.']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ["the teacher's 10 runs show 4 states, and 100 runs show 4", "as shipped, the student is trained on the teacher's runs alone\n  5 of 10 tasks done; 5 ended in a state that no run of the teacher shows",
    'with the rule, the teacher is asked at the states that the student reached\n  3 states asked: has_order after refund, has_reason after ask_order, policy_checked after ask_reason\n  10 of 10 tasks done, in 50 moves where the teacher needs 40\nOK'])
    assert.ok(output.includes(printed), printed);
  assert.equal(practiceOutput, 'room for 2: policy_checked after ask_reason and start after refund; 11 of 12 tasks done\nby name: has_reason after ask_order and policy_checked after ask_reason; 10 of 12 tasks done\nOK\n');
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('as shipped a task with a slip is red from the move after the slip to its last move', () => {
  const early = drawn(0.1, still);
  assert.deepEqual([early.rects.filter((rect) => rect.y < 430), early.written.filter((entry) => entry.y < 60).map((entry) => [entry.text, entry.x, entry.y, entry.color]), early.written.filter((entry) => entry.y > 60 && entry.y < 430)],
    [[], [['10 tasks done by the student: what happens after a slip?', 28, 30, INK], ['a row for each task and a box for each move; a red box is a state that the student has no row for', 28, 50, DIM]], []]);
  const some = drawn(beatOf('start').start + 1.4, still);
  assert.deepEqual([scene(beatOf('start').start + 1.4).rows, boxesOf(some, LEFT), numbersOf(some, LEFT), onLine(some, 78), boxesOf(some, RIGHT)],
    [5, wantedBoxes(expected.shipped, LEFT, 5, 0, []), [['1', 103, DIM], ['2', 123, DIM], ['3', 143, DIM], ['4', 163, DIM], ['5', 183, DIM]], [['as shipped', 150, INK]], []], 'the tasks come in one after another, as far as the student is on the way of the teacher');
  const start = drawn(endOf('start'));
  assert.deepEqual([boxesOf(start, LEFT), boxesOf(start, LEFT).filter((box) => box[1] === 92), boxesOf(start, LEFT).filter((box) => box[1] === 112), boxesOf(start, LEFT).filter((box) => box[3] === RED).length, boxesOf(start, LEFT).filter((box) => box[3] === GREEN).length],
    [wantedBoxes(expected.shipped, LEFT, 10, 0, []), [[150, 92, 26, TRACK], [180, 92, 26, TRACK], [210, 92, 26, TRACK], [240, 92, 26, TRACK], [270, 92, 8, GREEN]], [[150, 112, 26, TRACK], [180, 112, 26, TRACK]], 0, 5],
    'task 1 is four dark boxes and a green one; task 2 has two boxes so far, and its second move is the slip');
  const half = drawn(beatOf('lost').start + 1.6, still);
  assert.deepEqual([scene(beatOf('lost').start + 1.6).lost, boxesOf(half, LEFT), boxesOf(half, LEFT).filter((box) => box[1] === 112).map((box) => box[3])], [4, wantedBoxes(expected.shipped, LEFT, 10, 4, []), [TRACK, TRACK, RED, RED, RED, RED]],
    'after the slip the student stays in a state with no row, move after move');
  const lost = drawn(endOf('lost'));
  assert.deepEqual([boxesOf(lost, LEFT), boxesOf(lost, LEFT).filter((box) => box[3] === RED).length, boxesOf(lost, LEFT).filter((box) => box[1] === 112), boxesOf(lost, LEFT).filter((box) => box[1] === 172).map((box) => box[3]), results(lost).length, marksOf(lost)],
    [wantedBoxes(expected.shipped, LEFT, 10, 8, []), 6 + 5 + 4 + 6 + 5, [[150, 112, 26, TRACK], [180, 112, 26, TRACK], ...[210, 240, 270, 300, 330, 360].map((x) => [x, 112, 26, RED])], [TRACK, TRACK, TRACK, TRACK, RED, RED, RED, RED], 0, []],
    '26 red boxes in five tasks: each of them runs to the eighth move, and no green box follows');
  const shipped = drawn(endOf('shipped'));
  assert.deepEqual([results(shipped).map((entry) => [entry.text, entry.color]), onLine(shipped, 306), results(drawn(beatOf('shipped').start + 0.4, still)).length, GRID],
    [[['as shipped: 5 of 10 tasks done; more runs of the teacher show the same 4 states', RED]], [['4 rows, from the runs of the teacher', 150, DIM]], 0, { top: 92, row: 20, high: 14, pitch: 30, wide: 26, shipped: 150, rule: 540 }]);
  assert.deepEqual([150 + 8 * 30 < 540 - 30, 540 + 8 * 30 + 8 < W, 92 + 10 * 20 < 306 - 9, 26 < 30 && 14 + 2 + 2 < 20, 150 - 12 - 2 * 6.3 * 1.1 > 28, 78 + 3 < 92], [true, true, true, true, true, true],
    'the two grids stand side by side with room for eight moves and a green box each, and the rows leave room for the marks under them');
});

test('the teacher is asked about three states, and with those rows a slip is one light box and the task goes on', () => {
  const asked = drawn(endOf('asked'));
  assert.deepEqual([marksOf(asked), onLine(asked, 330), marksOf(drawn(beatOf('asked').start + 0.4, still)), onLine(drawn(beatOf('asked').start + 0.4, still), 330), boxesOf(asked, RIGHT),
    MARKS.map((mark) => boxesOf(asked, LEFT).some((box) => box[0] === mark[0] && box[1] === mark[1] - 15 && box[3] === RED)), MARKS.map((mark) => boxesOf(asked, LEFT).some((box) => box[0] === mark[0] - 30 && box[1] === mark[1] - 15 && box[3] === RED))],
    [MARKS, [['asked: has_order after refund, has_reason after ask_order, policy_checked after ask_reason', 28, INK]], [], [], [], [true, true, true], [false, false, false]],
    'a mark under the first red box of tasks 2, 4, and 5: the first time that each of the three states was reached');
  const part = drawn(beatOf('rule').start + 1.6, still);
  assert.deepEqual([scene(beatOf('rule').start + 1.6).again, boxesOf(part, RIGHT), numbersOf(part, RIGHT), onLine(part, 78), onLine(part, 306)[1]],
    [5, wantedBoxes(expected.rule, RIGHT, 5, 8, ASKED), [['1', 103, DIM], ['2', 123, DIM], ['3', 143, DIM], ['4', 163, DIM], ['5', 183, DIM]], [['as shipped', 150, INK], ['with the rule', 540, INK]], ['7 rows: 3 more, at states that the student reached', 540, DIM]]);
  const rule = drawn(endOf('rule'));
  assert.deepEqual([boxesOf(rule, RIGHT), boxesOf(rule, RIGHT).filter((box) => box[1] === 112), boxesOf(rule, RIGHT).filter((box) => box[3] === DIM).length, boxesOf(rule, RIGHT).filter((box) => box[3] === RED).length, boxesOf(rule, RIGHT).filter((box) => box[3] === GREEN).length,
    boxesOf(rule, LEFT), results(rule).length],
    [wantedBoxes(expected.rule, RIGHT, 10, 8, ASKED), [[540, 112, 26, TRACK], [570, 112, 26, TRACK], [600, 112, 26, DIM], [630, 112, 26, TRACK], [660, 112, 26, TRACK], [690, 112, 26, TRACK], [720, 112, 8, GREEN]], 5, 0, 10, wantedBoxes(expected.shipped, LEFT, 10, 8, []), 1],
    'task 2 with the rule: two dark boxes, one light box for the state after the slip, three dark boxes, and a green one after six moves; no box is red, and all ten tasks end in green');
  const result = drawn(endOf('result'));
  assert.deepEqual(results(result).map((entry) => [entry.text, entry.color]), [['as shipped: 5 of 10 tasks done; more runs of the teacher show the same 4 states', RED], ['with the rule: 10 of 10 tasks done, in 50 moves where the teacher needs 40', GREEN]]);
  assert.deepEqual([540 + 50 * 6.3 * 1.1 < W, 150 + 35 * 6.3 * 1.1 < 540, 187 + 2 < 192, 306 + 4 < 330 - 9, TEXT], [true, true, true, true, { head: 78, rows: 306, asked: 330, call: 364 }], 'the notes under the grids do not touch, and a mark ends before the next row');
});

test('the practice variation has a line and a result', () => {
  assert.deepEqual([onLine(drawn(endOf('result')), 364), onLine(drawn(endOf('practice')), 364), results(drawn(endOf('practice'))).map((entry) => [entry.text, entry.color])[2], results(drawn(beatOf('practice').start + 2.2, still)).length],
    [[], [['practice: with room for few states, the ones in which the most tasks were lost come first', 28, AMBER]], ['practice: 11 of 12 tasks done with room for 2 states; in the order of their names, 10', AMBER], 2]);
});

test('the steps come in order: the tasks, the red boxes, the states asked about, the tasks once more, and the practice variation', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where = `at ${t.toFixed(2)}`;
    assert.ok([now.rows, now.lost, now.again].every(Number.isInteger) && now.rows >= 0 && now.rows <= 10 && now.lost >= 0 && now.lost <= 8 && now.again >= 0 && now.again <= 10, where);
    if (now.lost > 0) assert.equal(now.rows, 10, where);
    if (now.shippedLine > 0) assert.equal(now.lost, 8, where);
    if (now.asked > 0) assert.equal(now.shippedLine, 1, where);
    if (now.again > 0) assert.equal(now.asked, 1, where);
    if (now.ruleLine > 0) assert.equal(now.again, 10, where);
    if (now.practice > 0) assert.equal(now.ruleLine, 1, where);
    if (now.practiceLine > 0) assert.equal(now.practice, 1, where);
  }
  assert.deepEqual([scene(beatOf('start').start + 0.3).rows, scene(beatOf('start').start + 0.5).rows, scene(beatOf('lost').start + 0.3).lost, scene(beatOf('lost').start + 0.6).lost, scene(beatOf('rule').start + 0.3).again, scene(beatOf('rule').start + 0.6).again],
    [0, 1, 0, 1, 0, 1], 'the first task and the first red box are there as soon as their step begins, and not one step later');
  // At every moment the picture agrees with itself: each grid has the rows that the scene has reached, the left one
  // with as many red boxes in a row as the scene says, the marks and the names stand only once the teacher is asked,
  // and each line of text stands with its step.
  for (let t = 0; t <= timeline.duration; t += 0.1) {
    const picture = drawn(t, still);
    const now = scene(t);
    const where = `at ${t.toFixed(1)}`;
    assert.deepEqual([boxesOf(picture, LEFT), boxesOf(picture, RIGHT), numbersOf(picture, LEFT).length, numbersOf(picture, RIGHT).length, marksOf(picture)],
      [wantedBoxes(expected.shipped, LEFT, now.rows, now.lost, []), wantedBoxes(expected.rule, RIGHT, now.again, 8, ASKED), now.rows, now.again, now.asked > 0 ? MARKS : []], where);
    assert.deepEqual([onLine(picture, 78).length, onLine(picture, 306).length, onLine(picture, 330).length, onLine(picture, 364).length, results(picture).length],
      [(now.rows > 0 ? 1 : 0) + (now.again > 0 ? 1 : 0), (now.shippedLine > 0 ? 1 : 0) + (now.again > 0 ? 1 : 0), now.asked > 0 ? 1 : 0, now.practice > 0 ? 1 : 0, (now.shippedLine > 0 ? 1 : 0) + (now.ruleLine > 0 ? 1 : 0) + (now.practiceLine > 0 ? 1 : 0)], where);
    assert.ok(picture.written.every((entry) => rightOf(entry) <= W), where);
    assert.ok(picture.written.filter((entry) => entry.align === 'right' || entry.y === 451 || entry.y < 60 || entry.y === 78 || (entry.x === 540 && entry.y === 306)).every((entry) => entry.alpha === 1), `what does not fade in is drawn in full, ${where}`);
  }
});

test('the final scene holds both grids, the states asked about, and the three results, and drawScene runs against a bare 2D context at sampled moments', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  const fields = (now) => [now.rows, now.lost, now.shippedLine, now.asked, now.again, now.ruleLine, now.practice, now.practiceLine];
  assert.deepEqual(fields(end), [10, 8, 1, 1, 10, 1, 1, 1]);
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    const values = fields(now);
    if (before) values.forEach((value, index) => assert.ok(value >= before[index] - 1e-9, `nothing is taken back at ${t}`));
    assert.ok(now.caption.length > 20);
    before = values;
  }
  const { ctx, calls, written } = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, still(t));
  written.length = 0;
  drawScene(ctx, scene(timeline.duration));
  for (const needs of ['fillRect', 'fillText']) assert.ok(calls.has(needs), needs);
  assert.deepEqual([...calls].sort(), ['fillRect', 'fillText'], 'at rest nothing but boxes and texts');
  const moving = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.1) drawScene(moving.ctx, scene(t));
  assert.deepEqual([...moving.calls].sort(), ['beginPath', 'fillRect', 'fillText', 'measureText', 'rect', 'stroke'], 'in motion the rings are drawn too, each measured where the canvas can measure');
  const said = written.map((entry) => entry.text);
  for (const text of ['10 tasks done by the student: what happens after a slip?', 'a row for each task and a box for each move; a red box is a state that the student has no row for', 'as shipped', 'with the rule', '4 rows, from the runs of the teacher',
    '7 rows: 3 more, at states that the student reached', 'asked: has_order after refund, has_reason after ask_order, policy_checked after ask_reason', 'practice: with room for few states, the ones in which the most tasks were lost come first',
    'as shipped: 5 of 10 tasks done; more runs of the teacher show the same 4 states', 'with the rule: 10 of 10 tasks done, in 50 moves where the teacher needs 40', 'practice: 11 of 12 tasks done with room for 2 states; in the order of their names, 10',
    'on the way of the teacher', 'no row for this state', 'after a slip, with a row', 'done', 'practice']) assert.ok(said.includes(text), text);
  assert.deepEqual(written.filter((entry) => entry.y > 376 && entry.y < 430).map((entry) => [entry.color, entry.x, entry.y]), [[RED, X_NOTE, 386], [GREEN, X_NOTE, 404], [AMBER, X_NOTE, 422]]);
  const last = drawn(timeline.duration);
  assert.deepEqual([boxesOf(last, LEFT), boxesOf(last, RIGHT), marksOf(last), numbersOf(last, LEFT).map((entry) => entry[0]).join(' '), numbersOf(last, RIGHT).length],
    [wantedBoxes(expected.shipped, LEFT, 10, 8, []), wantedBoxes(expected.rule, RIGHT, 10, 8, ASKED), MARKS, '1 2 3 4 5 6 7 8 9 10', 10]);
  assert.deepEqual([last.rects.filter((rect) => rect.y > 430).map((rect) => [rect.x, rect.y, rect.w, rect.h, rect.color]), last.written.filter((entry) => entry.y === 451).map((entry) => [entry.text, entry.x, entry.color])],
    [[[29, 442, 16, 10, TRACK], [248, 442, 16, 10, RED], [440, 442, 16, 10, DIM], [650, 442, 8, 10, GREEN], [778, 444, 18, 6, AMBER]],
      [['on the way of the teacher', 52, DIM], ['no row for this state', 271, DIM], ['after a slip, with a row', 463, DIM], ['done', 665, DIM], ['practice', 803, DIM]]], 'the key');
  assert.deepEqual([last.written.filter((entry) => entry.y < 60).map((entry) => [entry.x, entry.y, entry.color]), last.written.every((entry) => entry.alpha === 1), 803 + 8 * 6.3 * 1.1 < W, 665 + 4 * 6.3 * 1.1 < 778, 463 + 24 * 6.3 * 1.1 < 650, 271 + 21 * 6.3 * 1.1 < 440,
    52 + 25 * 6.3 * 1.1 < 248, last.rects.filter((rect) => rect.y < 430).length],
    [[[28, 30, INK], [28, 50, DIM]], true, true, true, true, true, true, 20 + 14 + 26 + 5 + 50 + 10 + 3]);
  const picture = (seconds) => { const out = drawn(seconds); return JSON.stringify([out.written, out.rects]); };
  assert.equal(picture(timeline.duration), picture(timeline.duration + 60), 'the still picture is the frame the animation rests on');
});

// ---------------------------------------------------------------- motion

const drawnAt = (seconds, of = scene) => frame(W, H, of, drawScene, seconds);
const restingAt = (seconds, of = scene) => frame(W, H, (moment) => ({ ...of(moment), motion: undefined }), drawScene, seconds);
// Every 0.02 s of a step, and its very last moment.
const momentsOf = (beat, of = scene) => {
  const out = [];
  for (let t = beat.start; t < beat.start + beat.duration - 1e-6; t += 0.02) out.push([t, drawnAt(t, of)]);
  out.push([beat.start + beat.duration - 1e-6, drawnAt(beat.start + beat.duration - 1e-6, of)]);
  return out;
};
const oneWay = (values, what) => values.forEach((value, step) => step === 0 || assert.ok(value >= values[step - 1] - 1e-9, `${what} only goes one way`));
const howMany = (values) => new Set(values.map((value) => value.toFixed(2))).size;
// An eased run, sampled every 0.02 s: the steps from one frame to the next rise to one peak and then fall, with no
// jump at either end, and the first and the last step are small beside the largest: it starts slowly and settles
// slowly, which a run at an even pace does not.
const smooth = (values, what) => {
  const steps = values.slice(1).map((value, k) => value - values[k]);
  const peak = steps.indexOf(Math.max(...steps));
  steps.forEach((step, k) => k === 0 || assert.ok(k <= peak ? step >= steps[k - 1] - 1e-9 : step <= steps[k - 1] + 1e-9, `${what} runs smoothly, with no jump`));
  const moving = steps.filter((step) => step > 1e-9);
  assert.ok(moving.length >= 5 && moving[0] < steps[peak] / 2 && moving.at(-1) < steps[peak] / 2, `${what} starts slowly and settles slowly`);
};
// One part through the moments of a step: when it is drawn, and how.
const track = (moments, pick) => moments.map(([t, picture]) => [t, pick(picture)]).filter(([, item]) => item);
// A text that drops (or, with `below`, rises) DROP px into its place and settles there within `soon` seconds of coming
// in, fading in as it comes; gives when it was first drawn.
const settlesOn = (items, rest, what, below = false, soon = 0.45) => {
  const values = items.map(([, item]) => item.y);
  assert.ok(values.length > 0, `${what} is drawn`);
  oneWay(below ? values.map((y) => -y) : values, what);
  assert.ok(howMany(values) >= 5 && within(values[0], rest + (below ? DROP : -DROP), 1) && within(values.at(-1), rest), `${what} comes ${DROP} px into place`);
  smooth(below ? values.map((y) => -y) : values, what);
  assert.ok(items.find(([, item]) => within(item.y, rest))[0] - items[0][0] <= soon, `${what} is in place within ${soon} seconds of coming in`);
  const alphas = items.map(([, item]) => item.alpha);
  oneWay(alphas, `${what}, fading in`);
  assert.ok(alphas[0] < 0.2 && alphas.at(-1) === 1, `${what} fades in as it comes`);
  return items[0][0];
};
// A text anywhere from DROP px above its place (or, with `below`, under it).
const textOf = (text, x, y, below = false) => (picture) => picture.texts.find((item) => item.alpha > 0 && item.text === text && within(item.x, x, 1e-6) && (below ? item.y >= y && item.y <= y + DROP : item.y <= y && item.y >= y - DROP));
// A box of a grid, `high` high and in `color`, whose left edge is at (x, y), however wide it has grown.
const boxAt = (x, y, high, color) => (picture) => picture.rects.find((rect) => within(rect.x, x, 1e-6) && within(rect.y, y, 1e-6) && rect.h === high && rect.color === color);
// A box that grows from its left edge to its full width with an eased run, in `soon` seconds, no faster and no slower;
// gives when it was first drawn.
const grows = (items, wide, what, soon = 0.2) => {
  const widths = items.map(([, item]) => item.w);
  assert.ok(widths.length > 0, `${what} is drawn`);
  oneWay(widths, what);
  assert.ok(howMany(widths) >= 5 && widths[0] < wide * 0.1 && within(widths.at(-1), wide), `${what} grows from its left edge to its full width`);
  smooth(widths, what);
  assert.ok(within(items.find(([, item]) => within(item.w, wide))[0] - items[0][0], soon, 0.03), `${what} grows in ${soon} seconds`);
  return items[0][0];
};
// A ring that closes in on its box from CLOSE_IN px out in 0.3 seconds, and then fades in 0.4 more; gives when it came.
const closesOn = (moments, color, box, what) => {
  const own = (picture) => picture.paths.find((item) => item.kind === 'stroke' && item.color === color && item.alpha > 0 && within((item.box[0] + item.box[2]) / 2, box[0] + box[2] / 2, 1e-6)
    && within((item.box[1] + item.box[3]) / 2, box[1] + box[3] / 2, 1e-6) && within(item.box[3] - item.box[1] - (item.box[2] - item.box[0]), box[3] - box[2], 1e-6));
  const items = moments.map(([t, picture]) => [t, own(picture)]).filter(([, item]) => item);
  const widths = items.map(([, item]) => item.box[2] - item.box[0]);
  assert.ok(widths.length > 0, `${what} is ringed`);
  oneWay(widths.map((w) => -w), `the ring on ${what}`);
  assert.ok(howMany(widths) >= 5 && within(widths[0], box[2] + 2 * CLOSE_IN, 0.6) && within(widths.at(-1), box[2], 1e-6), `the ring on ${what} is seen closing in`);
  smooth(widths.map((w) => -w), `the ring on ${what}`);
  assert.ok(within(items.find(([, item]) => within(item.box[2] - item.box[0], box[2], 1e-6))[0] - items[0][0], 0.29, 0.03), `the ring on ${what} closes in 0.3 seconds`);
  const alphas = items.filter(([, item]) => within(item.box[2] - item.box[0], box[2], 1e-6)).map(([, item]) => item.alpha);
  oneWay(alphas.map((alpha) => -alpha), `the ring on ${what}, fading`);
  assert.ok(alphas[0] === 1 && alphas.at(-1) < 0.1, `the ring on ${what} fades once it has closed`);
  assert.ok(within(items.at(-1)[0] - items[0][0], 0.73, 0.03), `the ring on ${what} is gone 0.75 seconds after it came`);
  return items[0][0];
};
// The rings of a step, each counted once: by its colour and its middle.
const ringsOf = (moments) => {
  const seen = [];
  for (const [, picture] of moments) {
    for (const item of picture.paths) {
      if (item.kind !== 'stroke' || item.alpha <= 0) continue;
      const x = (item.box[0] + item.box[2]) / 2, y = (item.box[1] + item.box[3]) / 2;
      if (!seen.some((one) => one.color === item.color && Math.abs(one.x - x) < 0.5 && Math.abs(one.y - y) < 0.5)) seen.push({ color: item.color, x, y });
    }
  }
  return seen;
};
// Worked out here, where the canvas cannot measure and a sign of a 10.5 px text is 6.3 px wide: the box of a part of
// a text, 2 px out, from its top (9 px over its foot) to a little under its foot; and the box of a run of `count` boxes
// of a grid from its move `move`, 2 px out.
const partBox = (x, y, before, text) => [x + [...before].length * 6.3 - 2, y - 9 - 2, [...text].length * 6.3 + 4, 11 + 4];
const runBox = (left, place, move, count, wide = 26) => [left + move * 30 - 2, 92 + place * 20 - 2, (count - 1) * 30 + wide + 4, 14 + 4];
const ROWS_LINE = '4 rows, from the runs of the teacher', RULE_ROWS = '7 rows: 3 more, at states that the student reached';
const OLD = 'as shipped: 5 of 10 tasks done; more runs of the teacher show the same 4 states', NEW = 'with the rule: 10 of 10 tasks done, in 50 moves where the teacher needs 40';
const ASKED_LINE = 'asked: has_order after refund, has_reason after ask_order, policy_checked after ask_reason';
const PRACTICE_LINE = 'practice: with room for few states, the ones in which the most tasks were lost come first', PRACTICE_RESULT = 'practice: 11 of 12 tasks done with room for 2 states; in the order of their names, 10';
const NAMES = ['has_order after refund', 'has_reason after ask_order', 'policy_checked after ask_reason'];
// Worked out here by hand from the runs: each task that slipped as shipped, with the move after its slip and how many
// moves are left after it, all red.
const STUCK = [null, [2, 6], null, [3, 5], [4, 4], null, [2, 6], null, [3, 5], null];
// The light boxes with the rule: a state after a slip that now has a row, as [place, move].
const LIGHT = [[1, 2], [3, 3], [4, 4], [6, 2], [8, 3]];
// Worked out here by hand: with five new states, and with six, the first box of each as [place, move], in the order of
// their names, and the rings of each step with five.
const MANY_FIRSTS = [[5, 2], [1, 2], [2, 3], [4, 1], [0, 1]], SIX_FIRSTS = [[5, 2], [1, 2], [2, 3], [3, 4], [4, 1], [0, 1]], MANY_RINGS = [1, 5, 3, 10, 5, 3, 3];

test('in motion the head as shipped drops into place, and the tasks come one after another, 0.26 seconds apart: the number of each drops into place, and its boxes grow in from the left one after another, 0.1 seconds apart, as far as the student is on the way of the teacher, with the box that ends a task that is done; a white ring closes on the moves of the first task, and a green ring on the box that ends it', () => {
  const moments = momentsOf(beatOf('start'));
  const at = (seconds) => beatOf('start').start + seconds;
  assert.ok(within(settlesOn(track(moments, textOf('as shipped', 150, 78)), 78, 'the head as shipped'), at(0.3), 0.03), 'the head comes with the first task');
  expected.shipped.rows.forEach((row, place) => {
    const y = 92 + place * 20, base = 0.3 + 2.6 * place / 10;
    assert.ok(within(settlesOn(track(moments, textOf(String(row.task), 138, y + 11)), y + 11, `the number of task ${row.task}`), at(base), 0.03), `task ${row.task} comes ${base.toFixed(2)} seconds into the step`);
    const way = row.states.findIndex((state) => state[1]), moves = way < 0 ? row.states.length : way;
    for (let move = 0; move < moves; move += 1)
      assert.ok(within(grows(track(moments, boxAt(150 + move * 30, y, 14, TRACK)), 26, `move ${move + 1} of task ${row.task}`), at(base + 0.1 * move), 0.03), `move ${move + 1} of task ${row.task} comes after the one before it`);
    if (row.done) assert.ok(within(grows(track(moments, boxAt(150 + row.moves * 30, y, 14, GREEN)), 8, `the box that ends task ${row.task}`), at(base + 0.1 * row.moves), 0.03), `task ${row.task} ends in green after its last move`);
    assert.equal(track(moments, (picture) => picture.rects.find((rect) => rect.h === 14 && within(rect.y, y, 1e-6) && rect.x >= 150 + moves * 30 + (row.done ? 30 : 0) && rect.x < 540)).length, 0, `no box of task ${row.task} after its slip comes in this step`);
  });
  assert.ok(moments.every(([, picture]) => !picture.rects.some((rect) => rect.h === 14 && rect.y < 430 && (rect.color === RED || rect.x >= 540))), 'no red box comes before the slips, and the grid of the rule is empty');
  const run = closesOn(moments, INK, runBox(150, 0, 0, 4), 'the moves of the first task');
  const done = closesOn(moments, GREEN, runBox(150, 0, 4, 1, 8), 'the box that ends the first task');
  assert.ok(within(run, at(3.0), 0.03) && within(done, at(3.4), 0.03), 'the rings come once every task is in');
  assert.equal(ringsOf(moments).length, 2, 'two rings in this step');
});

test('in motion each move after a slip comes in as it is counted: a red box grows in from its left in every task that slipped at once, one move every 0.325 seconds; red rings close on the red boxes of each task that slipped, one task after another', () => {
  const moments = momentsOf(beatOf('lost'));
  const at = (seconds) => beatOf('lost').start + seconds;
  assert.deepEqual(stuckOf(expected.shipped, []), STUCK, 'the tasks that slipped: the move after the slip, and how many moves are left');
  STUCK.forEach((found, place) => {
    if (!found) return;
    const [first, count] = found, task = expected.shipped.rows[place].task;
    for (let k = 0; k < count; k += 1)
      assert.ok(within(grows(track(moments, boxAt(150 + (first + k) * 30, 92 + place * 20, 14, RED)), 26, `red box ${k + 1} of task ${task}`), at(0.4 + 2.6 * k / 8), 0.03), `red box ${k + 1} of task ${task} comes as it is counted`);
  });
  assert.ok(moments.every(([, picture]) => picture.rects.filter((rect) => rect.h === 14 && rect.y < 430 && rect.color !== RED).every((rect) => rect.w === 26 || rect.w === 8)), 'the boxes of the step before stay as they are');
  const slipped = STUCK.map((found, place) => [found, place]).filter(([found]) => found);
  const rung = slipped.map(([[first, count], place]) => closesOn(moments, RED, runBox(150, place, first, count), `the red boxes of task ${expected.shipped.rows[place].task}`));
  assert.ok(rung.every((came, k) => within(came, at(2.5 + 0.2 * k), 0.03)), 'one task after another, once its red boxes are in');
  assert.equal(ringsOf(moments).length, 5, 'five rings in this step');
});

test('in motion the rows of the table as shipped rise in under the grid, and so does the result as shipped; a white ring closes on how many rows there are, a red ring on the tasks done, and a white ring on the same states that every run of the teacher shows', () => {
  const moments = momentsOf(beatOf('shipped'));
  const at = (seconds) => beatOf('shipped').start + seconds;
  assert.ok(within(settlesOn(track(moments, textOf(ROWS_LINE, 150, 306, true)), 306, 'the rows of the table as shipped', true, 0.55), at(0.6), 0.03), 'the rows come with the result');
  assert.ok(within(settlesOn(track(moments, textOf(OLD, 28, 386, true)), 386, 'the result as shipped', true, 0.55), at(0.6), 0.03), 'the result as shipped comes 0.6 seconds into the step');
  const rows = closesOn(moments, INK, partBox(150, 306, '', '4 rows'), 'how many rows the table has');
  const done = closesOn(moments, RED, partBox(28, 386, 'as shipped: ', '5 of 10 tasks done'), 'the tasks done as shipped');
  const same = closesOn(moments, INK, partBox(28, 386, 'as shipped: 5 of 10 tasks done; more runs of the teacher show ', 'the same 4 states'), 'the same states that every run shows');
  assert.ok(within(rows, at(1.3), 0.03) && within(done, at(1.9), 0.03) && within(same, at(2.5), 0.03), 'one after another, once the lines are in');
  assert.equal(ringsOf(moments).length, 3, 'three rings in this step');
});

test('in motion the marks under the three states that the teacher is asked about grow in one after another, and their names rise in; white rings close on the first box of each state and on its name, one state after another', () => {
  const moments = momentsOf(beatOf('asked'));
  const at = (seconds) => beatOf('asked').start + seconds;
  MARKS.forEach(([x, y, wide], k) => assert.ok(within(grows(track(moments, boxAt(x, y, 2, INK)), wide, `the mark under ${NAMES[k]}`, 0.4), at(0.6 + 0.2 * k), 0.03), `the mark under ${NAMES[k]} comes after the one before it`));
  assert.ok(within(settlesOn(track(moments, textOf(ASKED_LINE, 28, 330, true)), 330, 'the names of the states asked about', true, 0.55), at(0.6), 0.03), 'the names come with the marks');
  const rung = MARKS.map(([x, y], k) => [closesOn(moments, INK, [x - 2, y - 15 - 2, 30, 18], `the first box of ${NAMES[k]}`), closesOn(moments, INK, partBox(28, 330, `asked: ${NAMES.slice(0, k).map((name) => `${name}, `).join('')}`, NAMES[k]), `the name ${NAMES[k]}`)]);
  assert.ok(rung.every(([box, name], k) => within(box, at(1.6 + 0.5 * k), 0.03) && within(name, at(1.6 + 0.5 * k), 0.03)), 'each box with its name, one state after another');
  assert.deepEqual(ASKED.map((state) => firstBoxOf(expected.shipped, state)), [[1, 2], [3, 3], [4, 4]], 'each first box: a red box of task 2, 4 and 5');
  assert.equal(ringsOf(moments).length, 6, 'six rings in this step');
});

test('in motion the head with the rule drops into place and the rows of its table rise in; the tasks come once more, 0.28 seconds apart, each number dropping into place and each box growing in from its left; a green ring closes on each light box, a state after a slip that now has a row, as it has grown in', () => {
  const moments = momentsOf(beatOf('rule'));
  const at = (seconds) => beatOf('rule').start + seconds;
  assert.ok(within(settlesOn(track(moments, textOf('with the rule', 540, 78)), 78, 'the head with the rule'), at(0.4), 0.03)
    && within(settlesOn(track(moments, textOf(RULE_ROWS, 540, 306, true)), 306, 'the rows of the table with the rule', true), at(0.4), 0.03), 'the head and the rows come with the first task');
  expected.rule.rows.forEach((row, place) => {
    const y = 92 + place * 20, base = 0.4 + 2.8 * place / 10;
    assert.ok(within(settlesOn(track(moments, textOf(String(row.task), 528, y + 11)), y + 11, `the number of task ${row.task} with the rule`), at(base), 0.03), `task ${row.task} comes ${base.toFixed(2)} seconds into the step`);
    row.states.forEach((state, move) => assert.ok(within(grows(track(moments, boxAt(540 + move * 30, y, 14, state[1] ? DIM : TRACK)), 26, `move ${move + 1} of task ${row.task} with the rule`), at(base + 0.1 * move), 0.03), `move ${move + 1} of task ${row.task} comes after the one before it`));
    assert.ok(row.done && within(grows(track(moments, boxAt(540 + row.moves * 30, y, 14, GREEN)), 8, `the box that ends task ${row.task} with the rule`), at(base + 0.1 * row.moves), 0.03), `task ${row.task} ends in green`);
  });
  assert.ok(moments.every(([, picture]) => !picture.rects.some((rect) => rect.h === 14 && rect.y < 430 && rect.x >= 540 && rect.color === RED)), 'no box of the rule is red');
  const rung = LIGHT.map(([place, move]) => closesOn(moments, GREEN, runBox(540, place, move, 1), `the light box of task ${place + 1}`));
  assert.ok(rung.every((came, k) => within(came, at(0.4 + 2.8 * LIGHT[k][0] / 10 + 0.1 * LIGHT[k][1] + 0.2), 0.03)), 'each light box is rung as soon as it has grown in');
  assert.deepEqual(stuckOf(expected.rule, ASKED), Array(10).fill(null), 'with the rule no state is without a row');
  assert.equal(ringsOf(moments).length, 5, 'five rings in this step');
});

test('in motion the result of the rule rises in under the one as shipped; a green ring closes on the tasks done, and white rings on the moves and on what the teacher needs', () => {
  const moments = momentsOf(beatOf('result'));
  const at = (seconds) => beatOf('result').start + seconds;
  assert.ok(within(settlesOn(track(moments, textOf(NEW, 28, 404, true)), 404, 'the result of the rule', true, 0.55), at(0.6), 0.03), 'the result of the rule comes 0.6 seconds into the step');
  const done = closesOn(moments, GREEN, partBox(28, 404, 'with the rule: ', '10 of 10 tasks done'), 'the tasks done with the rule');
  const moves = closesOn(moments, INK, partBox(28, 404, 'with the rule: 10 of 10 tasks done, in ', '50 moves'), 'the moves with the rule');
  const needs = closesOn(moments, INK, partBox(28, 404, 'with the rule: 10 of 10 tasks done, in 50 moves where ', 'the teacher needs 40'), 'what the teacher needs');
  assert.ok(within(done, at(1.3), 0.03) && within(moves, at(1.9), 0.03) && within(needs, at(2.5), 0.03), 'one after another, once the line is in');
  assert.equal(ringsOf(moments).length, 3, 'three rings in this step');
});

test('in motion the line of the practice variation rises in, and later its result; an amber ring closes on which states come first, and amber rings on the tasks done each way', () => {
  const moments = momentsOf(beatOf('practice'));
  const at = (seconds) => beatOf('practice').start + seconds;
  assert.ok(within(settlesOn(track(moments, textOf(PRACTICE_LINE, 28, 364, true)), 364, 'the line of the practice variation', true, 0.55), at(0.4), 0.03)
    && within(settlesOn(track(moments, textOf(PRACTICE_RESULT, 28, 422, true)), 422, 'the result of the practice variation', true, 0.55), at(2.6), 0.03), 'the line comes first and its result later');
  const first = closesOn(moments, AMBER, partBox(28, 364, PRACTICE_SAID, PRACTICE_FIRST), 'which states come first');
  const answer = closesOn(moments, AMBER, partBox(28, 422, 'practice: ', '11 of 12 tasks done'), 'the tasks done with the answer');
  const names = closesOn(moments, AMBER, partBox(28, 422, 'practice: 11 of 12 tasks done with room for 2 states; ', 'in the order of their names, 10'), 'the tasks done in the order of the names');
  assert.ok(within(first, at(1.2), 0.03) && within(answer, at(3.0), 0.03) && within(names, at(3.4), 0.03), 'one after another');
  assert.equal(ringsOf(moments).length, 3, 'three rings in this step');
});

test('every step ends on the picture at rest: no ring is left, every part is either not there yet or in place, and the frame is the one drawn without motion', () => {
  assert.deepEqual([DROP, CLOSE_IN, CHAR], [8, 6, 6.3], 'a part comes 8 px into its place, a ring closes in from 6 px out, and a sign is counted 6.3 px wide');
  const picture = (out) => JSON.stringify([out.rects, out.strokes, out.texts, out.paths]);
  for (const beat of timeline.beats) {
    const end = beat.start + beat.duration - 1e-6;
    const { motion } = scene(end);
    assert.deepEqual(motion.rings, [], `${beat.kind}: no ring`);
    const values = [...motion.shippedRuns.flat(), ...motion.shippedIds, ...motion.lost, ...motion.marks, ...motion.ruleRuns.flat(), ...motion.ruleIds, ...Object.values(motion.heads), ...Object.values(motion.texts)];
    assert.ok(values.length === 10 * 9 + 10 + 8 + 3 + 10 * 9 + 10 + 2 + 5 && values.every((value) => value === 0 || value === 1), `${beat.kind}: every part is either not there yet or in place`);
    assert.equal(picture(drawnAt(end)), picture(restingAt(end)), `${beat.kind}: the moving picture ends on the picture at rest`);
  }
  const lines = linesOf(trace);
  assert.deepEqual([lines, lines.rows.join(''), lines.shipped.join(''), lines.rule.join(''), lines.practice.join(''), `${PRACTICE_SAID}${PRACTICE_FIRST}`],
    [{ rows: ['4 rows', ', from the runs of the teacher'], shipped: ['as shipped: ', '5 of 10 tasks done', '; more runs of the teacher show ', 'the same 4 states'], rule: ['with the rule: ', '10 of 10 tasks done', ', in ', '50 moves', ' where ', 'the teacher needs 40'],
      practice: ['practice: ', '11 of 12 tasks done', ' with room for 2 states; ', 'in the order of their names, 10'] }, ROWS_LINE, OLD, NEW, PRACTICE_RESULT, PRACTICE_LINE], 'the pieces that the rings point into make up the lines that are drawn');
  assert.deepEqual([ASKED.map((state) => firstBoxOf(expected.rule, state)), stuckOf(expected.shipped, ASKED), stuckOf({ rows: [{ states: [['a', ''], ['a', 'x'], ['b', 'y'], ['b', 'y']] }] }, [['b', 'y']]), widthOf({ measureText: () => ({ width: 42 }) }, 'abc'), widthOf({ measureText: () => undefined }, 'abc')],
    [[[1, 2], [3, 3], [4, 4]], Array(10).fill(null), [[1, 1]], 42, 3 * 6.3], 'the first box of each state, the boxes without a row, and a width where the canvas can measure and where it cannot');
});

test('for other tasks too every step ends on the picture at rest, and the motion follows the runs: no slip, one task, no task, three tasks that slip at the first move, five and six new states, and a task that may take eleven moves', () => {
  const picture = (out) => JSON.stringify([out.rects, out.strokes, out.texts, out.paths]);
  const variants = { noslip: other({ slips: [] }), one: other({ tasks: [2] }), none: other({ tasks: [] }), two: other({ slips: [[1, 1, 'refund'], [1, 4, 'ask_order']] }), lucky: other({ fallback: 'recap' }), short: other({ limit: 5 }),
    early: other({ slips: [[1, 0, 'refund'], [2, 0, 'refund'], [3, 0, 'refund']] }), tight: other({ limit: 3 }),
    many: other({ slips: [[1, 0, 'refund'], [2, 1, 'refund'], [3, 2, 'refund'], [5, 0, 'ask_reason'], [6, 1, 'ask_order']] }), six: other({ slips: [[1, 0, 'refund'], [2, 1, 'refund'], [3, 2, 'refund'], [4, 3, 'ask_order'], [5, 0, 'ask_reason'], [6, 1, 'ask_order']] }),
    long: other({ limit: 11, slips: [[9, 1, 'refund'], [10, 2, 'ask_order'], [10, 6, 'refund']] }) };
  for (const some of Object.values(variants)) {
    for (const beat of some.line.beats) {
      const end = beat.start + beat.duration - 1e-6;
      assert.deepEqual(some.of(end).motion.rings, [], `${beat.kind}: no ring`);
      assert.ok([...some.of(end).motion.shippedRuns.flat(), ...some.of(end).motion.ruleRuns.flat(), ...some.of(end).motion.lost, ...some.of(end).motion.marks].every((value) => value === 0 || value === 1), `${beat.kind}: every box is either not there yet or in place`);
      assert.equal(picture(drawnAt(end, some.of)), picture(restingAt(end, some.of)), `${beat.kind}: the picture at rest`);
    }
  }
  const beatIn = (some, kind) => some.line.beats.find((beat) => beat.kind === kind);
  const atIn = (some, kind, seconds) => beatIn(some, kind).start + seconds;
  const stepOf = (some, kind) => momentsOf(beatIn(some, kind), some.of);
  // The rings of a step; every ring, text and box inside the picture as it moves.
  const count = (some, kind) => {
    const moments = stepOf(some, kind);
    moments.forEach(([t, drawnThen]) => {
      drawnThen.paths.forEach((path) => assert.ok(path.box[0] >= 0 && path.box[2] <= W && path.box[1] >= 60 && path.box[3] <= H, `a ring inside the picture at ${t.toFixed(2)}`));
      drawnThen.texts.forEach((item) => assert.ok(item.x >= 0 && item.x + (item.align === 'right' ? 0 : [...item.text].length * 6.3 * (item.y === 30 ? 13 / 10.5 : 1)) <= W && item.y >= 20 && item.y <= H, `a text inside the picture at ${t.toFixed(2)}`));
      drawnThen.rects.forEach((rect) => assert.ok(rect.x >= 0 && rect.x + rect.w <= W && rect.y >= 0 && rect.y + rect.h <= H, `a box inside the picture at ${t.toFixed(2)}`));
    });
    return ringsOf(moments).length;
  };
  // Six new states make a list of names longer than the picture is wide, as the picture at rest draws it: that one is
  // counted for its timing only.
  assert.deepEqual(Object.fromEntries(Object.entries(variants).filter(([name]) => name !== 'six').map(([name, some]) => [name, kinds.map((kind) => count(some, kind))])), {
    noslip: [2, 0, 3, 0, 0, 3, 3], one: [1, 1, 3, 2, 1, 3, 3], none: [0, 0, 3, 0, 0, 3, 3], two: [1, 1, 3, 2, 1, 3, 3], lucky: [2, 5, 3, 6, 5, 3, 3], short: [2, 5, 3, 6, 5, 3, 3],
    early: [1, 3, 3, 2, 3, 3, 3], tight: [1, 2, 3, 2, 2, 3, 3], many: MANY_RINGS, long: [2, 2, 3, 4, 2, 3, 3] });
  // One task, task 2: its two moves on the way of the teacher are rung, and no green box, for it is never done.
  const { one, none, early, many, six, long, short } = variants;
  // Five moves: the boxes of a run come 0.1 seconds apart, as with eight, and no further apart for the room there is.
  const shortStart = stepOf(short, 'start');
  assert.ok([0, 1, 2, 3].every((move) => within(grows(track(shortStart, boxAt(150 + move * 30, 92, 14, TRACK)), 26, `move ${move + 1} of task 1 with five moves`), atIn(short, 'start', 0.3 + 0.1 * move), 0.03))
    && within(grows(track(shortStart, boxAt(150 + 4 * 30, 92, 14, GREEN)), 8, 'the box that ends task 1 with five moves'), atIn(short, 'start', 0.3 + 0.1 * 4), 0.03), 'five moves, 0.1 seconds apart');
  const oneStart = stepOf(one, 'start');
  assert.ok(within(closesOn(oneStart, INK, runBox(150, 0, 0, 2), 'the two moves of task 2'), atIn(one, 'start', 3.0), 0.03) && !oneStart.some(([, drawnThen]) => drawnThen.paths.some((path) => path.color === GREEN))
    && within(settlesOn(track(oneStart, textOf('2', 138, 103)), 103, 'the number of task 2'), atIn(one, 'start', 0.3), 0.03), 'one task: its number is its own, and it is not done');
  // No task: nothing comes in the grids, and nothing is rung before the result.
  assert.ok(['start', 'lost', 'asked', 'rule'].every((kind) => stepOf(none, kind).every(([, drawnThen]) => !drawnThen.rects.some((rect) => rect.y < 430 && rect.h !== H) && drawnThen.paths.length === 0)), 'no task: no box and no ring');
  // Three tasks that slip at the first move: their red boxes begin at the second move, and one mark shows the state.
  const earlyLost = stepOf(early, 'lost');
  assert.ok([0, 1, 2].every((place) => [0, 1, 2, 3, 4, 5, 6].every((k) => within(grows(track(earlyLost, boxAt(180 + k * 30, 92 + place * 20, 14, RED)), 26, `red box ${k + 1} of task ${place + 1}`), atIn(early, 'lost', 0.4 + 2.6 * k / 8), 0.03)))
    && within(grows(track(stepOf(early, 'asked'), boxAt(180, 107, 2, INK)), 26, 'the one mark', 0.4), atIn(early, 'asked', 0.6), 0.03), 'three tasks that slip at once');
  // Five new states: the marks come 0.2 seconds apart and the rings closer, 0.25 seconds apart; six new states: the
  // marks come closer too, 0.16 seconds apart, and the rings 0.2 seconds apart, so that all are in well before the step
  // ends.
  for (const [some, firsts, apart, ringsApart] of [[many, MANY_FIRSTS, 0.2, 0.25], [six, SIX_FIRSTS, 0.16, 0.2]]) {
    const asked = stepOf(some, 'asked');
    assert.deepEqual(some.traced.asked.map((state) => firstBoxOf(some.traced.shipped, state)), firsts, 'the first box of each new state');
    assert.ok(firsts.every(([place, move], k) => within(grows(track(asked, boxAt(150 + move * 30, 92 + place * 20 + 15, 2, INK)), 26, `mark ${k + 1}`, 0.4), atIn(some, 'asked', 0.6 + apart * k), 0.03)
      && within(closesOn(asked, INK, [150 + move * 30 - 2, 92 + place * 20 - 2, 30, 18], `the first box of new state ${k + 1}`), atIn(some, 'asked', 1.6 + ringsApart * k), 0.03)), `${firsts.length} new states, closer together`);
    assert.equal(ringsOf(asked).length, 2 * firsts.length, 'a ring on each first box and on each name');
  }
  // A task that may take eleven moves: the boxes of a run come 0.8 / 11 seconds apart, so that the last run is in well
  // before the step ends, and the light box of task 10 is rung as it has grown in.
  const longRule = stepOf(long, 'rule'), pace = 0.8 / 11;
  const last = long.traced.rule.rows[9];
  assert.deepEqual([last.task, last.moves, last.done, stuckOf(long.traced.shipped, [])[8]], [10, 6, true, [2, 9]], 'task 10 with the rule, and task 9 as shipped, nine moves red');
  assert.ok(last.states.every((state, move) => within(grows(track(longRule, boxAt(540 + move * 30, 272, 14, state[1] ? DIM : TRACK)), 26, `move ${move + 1} of task 10`), atIn(long, 'rule', 0.4 + 2.8 * 0.9 + pace * move), 0.03))
    && within(grows(track(longRule, boxAt(540 + 6 * 30, 272, 14, GREEN)), 8, 'the box that ends task 10'), atIn(long, 'rule', 0.4 + 2.8 * 0.9 + pace * 6), 0.03)
    && within(closesOn(longRule, GREEN, runBox(540, 9, 3, 1), 'the light box of task 10'), atIn(long, 'rule', 0.4 + 2.8 * 0.9 + pace * 3 + 0.2), 0.03)
    && [0, 1, 2, 3, 4, 5, 6, 7, 8].every((k) => within(grows(track(stepOf(long, 'lost'), boxAt(150 + (2 + k) * 30, 252, 14, RED)), 26, `red box ${k + 1} of task 9`), atIn(long, 'lost', 0.4 + 2.6 * k / 11), 0.03)), 'eleven moves, closer together');
});
