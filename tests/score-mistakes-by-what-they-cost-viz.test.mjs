// The lesson animation must replay the real comparison: its trace is compared
// with the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, right, confusion, totalCost, byAccuracy, byCost, expectedCost, decide, mostProbable, sumOf,
  X_NAME, PANELS, ROW_HEAD, CELL_W, CELL_H, GAP, TABLE_TOP, cellX, cellY, W, H } from '../scenarios/score-mistakes-by-what-they-cost/visuals/mistakeCostModel.js';

const at = (relative) => new URL(`../scenarios/score-mistakes-by-what-they-cost/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(at('tickets.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(at('expected-trace.json'), 'utf8'));
const output = fs.readFileSync(at('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(at('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const endOf = (kind) => beatOf(kind).start + beatOf(kind).duration - 0.01;
const { queues: QUEUES, truth: TRUTH, models: MODELS, chances: CHANCES } = data;
const COST = new Map(data.cost.map(([true_, queue, minutes]) => [`${true_}|${queue}`, minutes]));
const TABLES = { A: [[4, 0, 2], [0, 6, 0], [0, 0, 8]], B: [[6, 0, 0], [0, 5, 1], [2, 0, 6]] };
const INK = '#e9edf6', DIM = '#9aa5bd', BAND = '#1b2233', GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const near = (one, other) => Math.abs(one - other) < 1e-6;
// The table another way: for every pair of queues, the tickets that have it are counted one by one.
const tableAnotherWay = (truth, chosen) => QUEUES.map((true_) => QUEUES.map((queue) => truth.filter((one, index) => one === true_ && chosen[index] === queue).length));
// The cost another way: ticket by ticket, without a table.
const costAnotherWay = (truth, chosen) => truth.reduce((total, true_, index) => total + (true_ === chosen[index] ? 0 : COST.get(`${true_}|${chosen[index]}`)), 0);
// A context that writes down the text, the filled rectangles, and the outlined rectangles that are drawn, with their color.
function recorder() {
  const calls = new Set();
  const written = [];
  const rects = [];
  const outlines = [];
  const state = { globalAlpha: 1 };
  const ctx = new Proxy({}, {
    get: (target, name) => (name === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(name));
      if (name === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle, alpha: state.globalAlpha });
      if (name === 'fillRect') rects.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.fillStyle, alpha: state.globalAlpha });
      if (name === 'strokeRect') outlines.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.strokeStyle, alpha: state.globalAlpha });
      return undefined;
    }),
    set: (target, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written, rects, outlines };
}
const drawn = (seconds) => { const out = recorder(); drawScene(out.ctx, scene(seconds)); return out; };
const cellsOf = (picture, panel) => picture.rects.filter((rect) => rect.w === CELL_W && rect.h === CELL_H && rect.x >= PANELS[panel] && rect.x < PANELS[panel] + ROW_HEAD + 3 * (CELL_W + GAP));

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  for (const [name, chosen] of Object.entries(MODELS)) {
    const counts = confusion(TRUTH, chosen);
    assert.deepEqual(QUEUES.map((true_) => QUEUES.map((queue) => counts.get(`${true_}|${queue}`) ?? 0)), tableAnotherWay(TRUTH, chosen), `the table of model ${name}`);
    assert.deepEqual([tableAnotherWay(TRUTH, chosen), totalCost(counts, COST), right(TRUTH, chosen)], [TABLES[name], costAnotherWay(TRUTH, chosen), TRUTH.filter((true_, index) => true_ === chosen[index]).length]);
  }
  assert.deepEqual([right(TRUTH, MODELS.A), right(TRUTH, MODELS.B), totalCost(confusion(TRUTH, MODELS.A), COST), totalCost(confusion(TRUTH, MODELS.B), COST), totalCost(confusion(TRUTH, TRUTH), COST)], [18, 17, 120, 40, 0]);
  assert.deepEqual([byAccuracy(TRUTH, MODELS), byCost(TRUTH, MODELS, COST), byAccuracy(TRUTH, { B: MODELS.B, A: MODELS.A }), byAccuracy(TRUTH, { first: MODELS.A, second: MODELS.A }), byCost(TRUTH, { first: MODELS.B, second: MODELS.B }, COST)], ['A', 'B', 'A', 'first', 'first'],
    'of two equal models, the first');
  assert.throws(() => totalCost(new Map([['outage|refund', 1]]), COST), /no cost for outage\|refund/, 'a mistake without a cost is an error');
  const same = new Map([...COST.keys()].map((pair) => [pair, 1]));
  assert.deepEqual([totalCost(confusion(TRUTH, MODELS.A), same), totalCost(confusion(TRUTH, MODELS.B), same), byCost(TRUTH, MODELS, same)], [2, 3, 'A'], 'when every mistake costs the same, the two ways agree');
  for (const chances of CHANCES) {
    for (const queue of QUEUES) {
      const sum = QUEUES.filter((true_) => true_ !== queue).reduce((total, true_) => total + chances[true_] * COST.get(`${true_}|${queue}`), 0);
      assert.ok(Math.abs(expectedCost(chances, COST, queue, QUEUES) - sum) < 1e-9);
    }
    assert.equal(decide(chances, same, QUEUES), mostProbable(chances, QUEUES));
  }
  assert.deepEqual([CHANCES.map((chances) => mostProbable(chances, QUEUES)), CHANCES.map((chances) => decide(chances, COST, QUEUES))],
    [['outage', 'question', 'question', 'question', 'billing', 'question'], ['outage', 'outage', 'question', 'billing', 'billing', 'question']]);
  assert.deepEqual([QUEUES, TRUTH.length, Object.keys(MODELS), data.cost.length], [['outage', 'billing', 'question'], 20, ['A', 'B'], 6], 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['tableA', 'tableB', 'shipped', 'costs', 'totals', 'pick', 'practice']);
});

test('captions state the measured results, in the names the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['20 tickets with a known queue', 'the queue that model A chose: 18 of 20 lie on the diagonal', 'Model B is right for 17 of 20. Its 3 mistakes lie in two other cells of the table',
    'compared by their right answers: 90% against 85%. So model A is picked', 'An outage that is filed as a question waits 60 minutes, and a question that is filed as an outage costs 15',
    'Model A: 2 times 60 is 120 minutes. Model B: 10 and 2 times 15 is 40 minutes', 'By the cost of its mistakes, model B is picked: 1 right answer less, and 40 minutes against 120',
    '2 of 6 tickets change their queue, and the expected cost falls from 34.7 to 25.2 minutes']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ['20 tickets, 3 queues, 2 models', 'model A: 18 of 20 right, 90%', 'outage             4         0         2', 'mistakes: 2, and they cost 120 minutes', 'model B: 17 of 20 right, 85%',
    'question           2         0         6', 'mistakes: 3, and they cost 40 minutes', 'as shipped, by right answers: model A', 'by the cost of the mistakes: model B, with 40 minutes against 120']) assert.ok(output.includes(printed), printed);
  for (const printed of ['2       0.30    0.10     0.60      question, 19.0 minutes  outage, 10.5 minutes', 'in all                             34.7 minutes            25.2 minutes']) assert.ok(practiceOutput.includes(printed), printed);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('each table holds the count of every pair of a true and a chosen queue: a right answer in white, and a mistake in red in a red frame', () => {
  const end = drawn(timeline.duration);
  Object.keys(MODELS).forEach((name, panel) => {
    const table = tableAnotherWay(TRUTH, MODELS[name]);
    assert.equal(cellsOf(end, panel).length, 9, `nine cells for model ${name}`);
    QUEUES.forEach((true_, row) => QUEUES.forEach((queue, column) => {
      const count = table[row][column];
      const x = cellX(panel, column);
      const y = cellY(row);
      assert.ok(end.rects.some((rect) => rect.x === x && rect.y === y && rect.w === CELL_W && rect.h === CELL_H && rect.color === BAND), `the cell ${true_} as ${queue} of model ${name}`);
      assert.deepEqual(end.written.filter((entry) => near(entry.x, x + 16) && near(entry.y, y + 26)).map((entry) => [entry.text, entry.color]), [[`${count}`, row === column ? INK : (count > 0 ? RED : DIM)]], `${name}: ${true_} as ${queue}`);
      assert.equal(end.outlines.filter((rect) => near(rect.x, x + 0.5) && near(rect.y, y + 0.5) && rect.color === RED).length, row !== column && count > 0 ? 1 : 0, `${name}: a red frame around ${true_} as ${queue}, or none`);
    }));
    QUEUES.forEach((queue, index) => {
      assert.ok(end.written.some((entry) => entry.text === queue && near(entry.x, cellX(panel, index) + CELL_W / 2) && entry.y === 104), `the column of ${queue}`);
      assert.ok(end.written.some((entry) => entry.text === queue && entry.x === PANELS[panel] && near(entry.y, cellY(index) + 24)), `the row of ${queue}`);
      assert.equal(table[index].reduce((sum, count) => sum + count, 0), TRUTH.filter((true_) => true_ === queue).length, 'a row adds up to the tickets of its true queue');
    });
    assert.ok(end.written.some((entry) => entry.text === `model ${name}` && entry.x === PANELS[panel]));
  });
  assert.deepEqual([end.outlines.filter((rect) => rect.color === RED && rect.y < 300).length, cellX(0, 2) + CELL_W < PANELS[1], cellX(1, 2) + CELL_W <= W - 20, cellY(1) - cellY(0), near(cellY(0), TABLE_TOP)], [3, true, true, CELL_H + GAP, true],
    'three kinds of mistakes in all, and the two tables side by side');
});

test('a cell with mistakes says what one of them costs, and under each table stand its right answers and what its mistakes cost', () => {
  const end = drawn(timeline.duration);
  Object.keys(MODELS).forEach((name, panel) => {
    const table = TABLES[name];
    QUEUES.forEach((true_, row) => QUEUES.forEach((queue, column) => {
      const mistake = row !== column && table[row][column] > 0;
      const found = end.written.filter((entry) => near(entry.x, cellX(panel, column) + 30) && near(entry.y, cellY(row) + 25));
      assert.deepEqual(found.map((entry) => [entry.text, entry.color]), mistake ? [[`x ${COST.get(`${true_}|${queue}`)} min`, RED]] : [], `${name}: the cost in the cell ${true_} as ${queue}`);
    }));
  });
  const under = cellY(3) + 14;
  assert.deepEqual(end.written.filter((entry) => near(entry.y, under)).map((entry) => [entry.text, entry.x, entry.color]), [['18 of 20 right: 90%', PANELS[0], RED], ['17 of 20 right: 85%', PANELS[1], INK]], 'the model that was picked by right answers is marked');
  assert.deepEqual(end.written.filter((entry) => near(entry.y, under + 18)).map((entry) => [entry.text, entry.x, entry.color]), [['its mistakes cost 2 times 60 = 120 minutes', PANELS[0], INK], ['its mistakes cost 10 and 2 times 15 = 40 minutes', PANELS[1], GREEN]], 'the model that is picked by cost is marked');
  assert.deepEqual([end.written.filter((entry) => entry.text === 'picked by right answers').map((entry) => [entry.x, entry.color]), end.written.filter((entry) => entry.text === 'picked by cost').map((entry) => [entry.x, entry.color])], [[[PANELS[0] + 76, RED]], [[PANELS[1] + 76, GREEN]]]);
  assert.deepEqual([sumOf(trace.models[0], trace), sumOf(trace.models[1], trace), 2 * 60, 10 + 2 * 15], ['2 times 60', '10 and 2 times 15', 120, 40]);
  const listed = end.written.filter((entry) => entry.y === 318 || entry.y === 334).map((entry) => entry.text).join(' ');
  for (const [true_, queue, minutes] of data.cost) assert.ok(listed.includes(`${true_} as ${queue} ${minutes}`), `the cost of ${true_} as ${queue} in the list`);
});

test('the steps come in order: the two tables, the right answers and the pick that shipped, the costs, their sums, and then the pick by cost', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where = `at ${t.toFixed(2)}`;
    if (now.cells[1] > 0) assert.ok(near(now.cells[0], 9), where);
    if (now.accuracy > 0) assert.ok(near(now.cells[1], 9), where);
    if (now.shippedMark > 0) assert.equal(now.accuracy, 1, where);
    if (now.costs > 0) assert.equal(now.shippedMark, 1, `the costs come after the pick that shipped ${where}`);
    if (now.totals[0] > 0) assert.equal(now.costs, 1, where);
    if (now.totals[1] > 0) assert.equal(now.totals[0], 1, where);
    if (now.cheapestMark > 0) assert.equal(now.totals[1], 1, where);
    if (now.shippedLine > 0) assert.equal(now.cheapestMark, 1, where);
    if (now.ruleLine > 0) assert.equal(now.shippedLine, 1, where);
    if (now.practiceLine > 0) assert.equal(now.ruleLine, 1, where);
  }
  const first = drawn(endOf('tableA'));
  assert.deepEqual([cellsOf(first, 0).length, cellsOf(first, 1).length, first.written.some((entry) => entry.text.includes('right:')), first.written.some((entry) => entry.text.endsWith(' min'))], [9, 0, false, false], 'first the table of one model, and nothing else');
  const half = drawn(beatOf('tableA').start + 0.4 + 1.2);
  assert.deepEqual(cellsOf(half, 0).map((rect) => [Math.round((rect.x - cellX(0, 0)) / (CELL_W + GAP)), Math.round((rect.y - TABLE_TOP) / (CELL_H + GAP))]).filter(([column, row]) => row === 2).length, 0, 'a table fills in row by row');
  const shipped = drawn(endOf('shipped'));
  assert.deepEqual([shipped.written.filter((entry) => entry.text.includes('right:')).length, shipped.written.some((entry) => entry.text === 'picked by right answers'), shipped.written.some((entry) => entry.text.endsWith(' min')), shipped.written.some((entry) => entry.text.startsWith('its mistakes cost'))], [2, true, false, false],
    'the pick that shipped is made before any cost is shown');
  const costs = drawn(endOf('costs'));
  assert.deepEqual([costs.written.filter((entry) => entry.text.endsWith(' min')).length, costs.written.some((entry) => entry.text.startsWith('its mistakes cost')), costs.written.some((entry) => entry.text === 'picked by cost')], [3, false, false]);
});

test('the final scene holds both tables, their sums, the two picks, and the practice line', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual([end.cells, end.accuracy, end.shippedMark, end.costs, end.totals, end.cheapestMark, end.shippedLine, end.ruleLine, end.practiceLine], [[9, 9], 1, 1, 1, [1, 1], 1, 1, 1, 1]);
  assert.deepEqual([end.trace.models.map((model) => [model.name, model.right, model.table, model.cost]), end.trace.shipped, end.trace.cheapest, end.trace.practice], [[['A', 18, TABLES.A, 120], ['B', 17, TABLES.B, 40]], 'A', 'B', { tickets: 6, changed: 2, plain: 34.7, best: 25.2 }]);
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    const values = [...now.cells, now.accuracy, now.shippedMark, now.costs, ...now.totals, now.cheapestMark, now.shippedLine, now.ruleLine, now.practiceLine];
    if (before) values.forEach((value, index) => assert.ok(value >= before[index] - 1e-9, `nothing is taken back at ${t}`));
    assert.ok(now.caption.length > 20);
    before = values;
  }
});

test('drawScene writes the results into the finished picture, and runs against a bare 2D context at sampled moments', () => {
  const { ctx, calls, written } = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  written.length = 0;
  drawScene(ctx, scene(timeline.duration));
  for (const needed of ['fillRect', 'fillText', 'strokeRect']) assert.ok(calls.has(needed), needed);
  const texts = written.map((entry) => entry.text);
  for (const text of ['twenty tickets, two models: how often each is right, and what its mistakes cost', 'a row is the true queue, and a column is the queue that the model chose; a number off the diagonal is a kind of mistake',
    'model A', 'model B', 'true, and chosen:', 'picked by right answers', 'picked by cost',
    'what a mistake costs, in minutes: outage as billing 60, outage as question 60, billing as outage 15,', 'billing as question 10, question as outage 15, question as billing 5',
    'as shipped, by right answers: model A, with 18 of 20; its mistakes cost 120 minutes',
    'by the cost of the mistakes: model B, with 40 minutes; it is right for 17 of 20',
    'practice: the costs decide; 2 of 6 tickets change their queue, and the expected cost falls from 34.7 to 25.2 minutes',
    'tickets in their own queue', 'tickets in a wrong queue, and what each one costs']) assert.ok(texts.includes(text), text);
  assert.deepEqual(written.filter((entry) => entry.y > 360 && entry.y < 420).map((entry) => entry.color), [RED, GREEN, AMBER]);
  assert.equal(X_NAME, 28);
});
