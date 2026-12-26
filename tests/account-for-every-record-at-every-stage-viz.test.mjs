// The lesson animation must replay the real stages: its trace is compared with
// the fixture the Python suite derives from solution.py and the practice
// files, its timeline must be a reading pace, and its scenes must stay
// consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, parse, longEnough, dedupe, join, run, check, tally, count, newest, TINTS,
  X_LABEL, X0, COLUMN, CELL, PITCH, PER_ROW, GRID_TOP, DROP_TOP, X_PRODUCT, PRODUCT_TOP, columnX, slotX, slotY, W, H } from '../scenarios/account-for-every-record-at-every-stage/visuals/recordLedgerModel.js';

const at = (relative) => new URL(`../scenarios/account-for-every-record-at-every-stage/python/fixtures/${relative}`, import.meta.url);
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
const { records: RECORDS, labels: LABELS, edits: EDITS, shortest: SHORTEST } = data;
const STAGES = [['parse', parse], ['filter', longEnough(SHORTEST)], ['dedupe', dedupe], ['join', join(LABELS)]];
const IDS = RECORDS.map((record) => record.id);
const PRODUCT = Object.fromEntries(RECORDS.map((record) => [record.id, record.product]));
const WRITTEN = ['r01', 'r02', 'r04', 'r06', 'r08', 'r10', 'r13', 'r14', 'r16', 'r21', 'r22', 'r24'];
const DROPS = [['r05', 'r17'], ['r09', 'r20'], ['r12', 'r18'], ['r03', 'r07', 'r11', 'r15', 'r19', 'r23']];
const REASONS = ['no text', 'too short', 'duplicate', 'no label'];
const INK = '#e9edf6', EMPTY = '#1b2233', GREEN = '#62d98a', RED = '#e2606c';
const near = (one, other) => Math.abs(one - other) < 1e-6;
const ids = (records) => records.map((record) => record.id);
// What becomes of every ticket, found in one pass: each ticket is asked the four questions in turn.
function fates() {
  const seen = new Set();
  const out = {};
  for (const record of RECORDS) {
    if (record.text === '') out[record.id] = 'no text';
    else if (record.text.split(' ').length < SHORTEST) out[record.id] = 'too short';
    else if (seen.has(record.text)) out[record.id] = 'duplicate';
    else {
      seen.add(record.text);
      out[record.id] = record.id in LABELS ? 'written' : 'no label';
    }
  }
  return out;
}
// A context that writes down the text, the rectangles, and the outlines that are drawn, with their color.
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
      if (name === 'strokeRect') outlines.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.strokeStyle });
      return undefined;
    }),
    set: (target, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written, rects, outlines };
}
const drawn = (seconds) => { const out = recorder(); drawScene(out.ctx, scene(seconds)); return out; };
// The square of one ticket in one column of the grid: its color, or nothing.
const squareAt = (picture, column, place) => picture.rects.find((rect) => rect.w === CELL && rect.h === CELL && near(rect.x, slotX(column, place)) && near(rect.y, slotY(place)));

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  const [written, ledger] = run(RECORDS, STAGES);
  assert.deepEqual([ids(written), ledger.map((row) => [row.stage, row.in, row.kept, row.dropped.map(([record]) => record.id)])],
    [WRITTEN, [['parse', 24, 22, DROPS[0]], ['filter', 22, 20, DROPS[1]], ['dedupe', 20, 18, DROPS[2]], ['join', 18, 12, DROPS[3]]]]);
  const told = Object.fromEntries(written.map((record) => [record.id, 'written']));
  for (const row of ledger) for (const [record, reason] of row.dropped) told[record.id] = reason;
  assert.deepEqual(told, fates(), 'every ticket has the fate that it has when it is followed on its own');
  assert.deepEqual(check(ledger), []);
  assert.deepEqual(check(run(RECORDS, [['parse', parse], ['filter', (records) => [longEnough(SHORTEST)(records)[0], []]]])[1]), ['filter: 22 came in, 20 were kept, and 0 were dropped']);
  assert.deepEqual(check(run(RECORDS, [['parse', (records) => [records.concat(records.slice(0, 1)), []]]])[1]), ['parse: 24 came in, 25 were kept, and 0 were dropped']);
  assert.deepEqual([tally(ledger, 'product'), ['app', 'billing', 'web'].map((product) => [count(RECORDS, product), count(written, product)])],
    [{ 'no text': { app: 1, web: 1 }, 'too short': { app: 1, web: 1 }, duplicate: { web: 1, app: 1 }, 'no label': { billing: 5, app: 1 } }, [[10, 6], [5, 0], [9, 6]]]);
  const tickets = RECORDS.concat(EDITS);
  const [kept, dropped] = newest(tickets);
  assert.deepEqual([tickets.length, ids(kept), dropped.map(([record, reason]) => [record.id, record.version || 1, reason]), kept[3].version, kept[13].version],
    [27, IDS, [['r04', 1, 'older version'], ['r14', 1, 'older version'], ['r04', 2, 'older version']], 3, 2]);
  assert.deepEqual([newest(tickets, true)[1], newest([{ id: 'x', version: 2 }, { id: 'x', version: 1 }])[0][0].version, newest([{ id: 'x', version: 2 }, { id: 'x', version: 1 }])[1][0][0].version], [[], 2, 1]);
  assert.deepEqual([RECORDS.length, RECORDS[2].product, Object.keys(LABELS).length], [24, 'billing', 18], 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty-one seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['intro', 'parse', 'filter', 'dedupe', 'join', 'products', 'practice']);
});

test('captions state the measured results, in the names the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['24 tickets of three products: 10 of the app, 9 of the web, and 5 of billing', 'parse gets 24, keeps 22, and drops 2 for "no text". 24 is 22 and 2',
    'filter gets the 22 that parse kept, keeps 20, and drops 2 for "too short"', 'dedupe gets 20, keeps 18, and drops 2, each a "duplicate" of an earlier ticket',
    'join gets 18, keeps 12, and drops 6 for "no label". 5 of the 6 are billing tickets', 'one number, 12. By product: 6 of 10, 6 of 9, and 0 of the 5 billing tickets are written',
    'a new stage got 27 records and kept 24 without a word']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ['24 tickets, 18 labels in the export', 'parse   24   22    2        no text', 'filter  22   20    2        too short', 'dedupe  20   18    2        duplicate',
    'join    18   12    6        no label', 'every stage accounts for all that it got', 'no label     1        5        0', 'billing  5    0        0.0%', 'web      9    6        66.7%',
    'as shipped, the pipeline printed one line: 12 examples written']) assert.ok(output.includes(printed), printed);
  for (const printed of ['24 tickets and 3 later versions', 'newest  27   24    3        older version', 'every stage accounts for all that it got', 'written: 12 examples']) assert.ok(practiceOutput.includes(printed), printed);
  assert.deepEqual(trace.practice.silent, ['newest: 27 came in, 24 were kept, and 0 were dropped']);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('every ticket is a square in the color of its product, and it keeps its place from column to column', () => {
  const end = drawn(timeline.duration);
  let came = IDS;
  IDS.forEach((id, place) => assert.equal(squareAt(end, 0, place).color, TINTS[PRODUCT[id]], `${id}: in the first column`));
  DROPS.forEach((gone, index) => {
    const kept = came.filter((id) => !gone.includes(id));
    IDS.forEach((id, place) => {
      const square = squareAt(end, index + 1, place);
      if (!came.includes(id)) assert.equal(square, undefined, `${id}: left before stage ${index + 1}, and has no square there`);
      else assert.equal(square.color, kept.includes(id) ? TINTS[PRODUCT[id]] : EMPTY, `${id}: after stage ${index + 1}`);
    });
    assert.ok(end.written.some((entry) => entry.text === `${STAGES[index][0]} keeps ${kept.length}` && near(entry.x, columnX(index + 1))), `the count that stage ${index + 1} keeps`);
    came = kept;
  });
  assert.deepEqual(came, WRITTEN);
  assert.deepEqual([columnX(0), columnX(1) - columnX(0), slotX(0, 7) - slotX(0, 6), slotX(0, 6), slotY(6) - slotY(0), slotY(0)], [X0, COLUMN, PITCH, X0, PITCH, GRID_TOP]);
  assert.ok(PER_ROW * PITCH < COLUMN && columnX(4) + PER_ROW * PITCH < W, 'the columns do not touch, and the last one fits');
  const early = drawn(endOf('intro'));
  assert.deepEqual([IDS.filter((id, place) => squareAt(early, 0, place)).length, IDS.filter((id, place) => squareAt(early, 1, place)).length], [24, 0], 'at first there is only what came in');
});

test('under each stage stand the tickets that it drops, with the reason and the sum that has to hold', () => {
  const end = drawn(timeline.duration);
  const sums = ['24 = 22 + 2', '22 = 20 + 2', '20 = 18 + 2', '18 = 12 + 6'];
  DROPS.forEach((gone, index) => {
    const column = index + 1;
    const squares = end.rects.filter((rect) => rect.w === CELL && rect.h === CELL && near(rect.y, DROP_TOP) && rect.x >= columnX(column) && rect.x < columnX(column) + COLUMN).sort((one, other) => one.x - other.x);
    assert.deepEqual(squares.map((rect) => [rect.x, rect.color]), gone.map((id, place) => [columnX(column) + place * PITCH, TINTS[PRODUCT[id]]]), `the tickets that stage ${column} drops, in their order`);
    const edges = end.outlines.filter((entry) => near(entry.y, DROP_TOP - 1) && entry.x >= columnX(column) - 1 && entry.x < columnX(column) - 1 + COLUMN);
    assert.deepEqual([edges.length, edges.every((entry) => entry.color === RED)], [gone.length, true], `a red edge around each of them`);
    assert.ok(end.written.some((entry) => entry.text === `drops ${gone.length}: ${REASONS[index]}` && near(entry.x, columnX(column)) && entry.color === RED), `the reason of stage ${column}`);
    assert.ok(end.written.some((entry) => entry.text === sums[index] && near(entry.x, columnX(column)) && entry.color === GREEN), `the sum of stage ${column}`);
  });
  const billing = DROPS[3].filter((id) => PRODUCT[id] === 'billing').length;
  assert.deepEqual([billing, DROPS.slice(0, 3).flat().filter((id) => PRODUCT[id] === 'billing').length], [5, 0], 'five of the six that the join drops are billing tickets, and none before');
  // What is written of each product: as many squares as tickets came in, and the written ones filled.
  [['app', 10, 6], ['billing', 5, 0], ['web', 9, 6]].forEach(([product, came, wrote], row) => {
    const squares = end.rects.filter((rect) => rect.w === CELL && rect.h === CELL && near(rect.y, PRODUCT_TOP + row * 22)).sort((one, other) => one.x - other.x);
    assert.deepEqual(squares.map((rect) => rect.color), Array.from({ length: came }, (unused, index) => (index < wrote ? TINTS[product] : EMPTY)), `${product}: ${wrote} of ${came}`);
    assert.ok(near(squares[0].x, X_PRODUCT));
    assert.ok(end.written.some((entry) => entry.text === `${wrote} of ${came}` && entry.color === (wrote === 0 ? RED : '#9aa5bd')), `${product}: in numbers`);
  });
});

test('the steps come in order: the tickets, then one stage after another, each with what it keeps before what it drops', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where = `at ${t.toFixed(2)}`;
    now.kept.forEach((kept, index) => {
      if (kept > 0) assert.ok(index === 0 ? near(now.listed, 24) : now.drops[index - 1] === 1, `stage ${index + 1} starts when the one before it is told ${where}`);
      if (now.drops[index] > 0) assert.equal(kept, 1, `a stage shows what it keeps before what it drops ${where}`);
    });
    if (now.productRows > 0) assert.equal(now.drops[3], 1, where);
    if (now.shippedLine > 0) assert.ok(near(now.productRows, 3), where);
    if (now.ruleLine > 0) assert.equal(now.shippedLine, 1, where);
    if (now.practiceLine > 0) assert.equal(now.ruleLine, 1, where);
  }
  const filter = drawn(endOf('filter'));
  assert.ok(squareAt(filter, 2, 0) && !squareAt(filter, 3, 0), 'dedupe is not drawn while the filter is told');
  assert.ok(!filter.written.some((entry) => entry.text.startsWith('written, of each product')), 'and nothing about the products yet');
});

test('the final scene holds every column, every drop, the products, and the practice line', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual([end.listed, end.kept, end.drops, end.productRows, end.shippedLine, end.ruleLine, end.practiceLine, end.shipped], [24, [1, 1, 1, 1], [1, 1, 1, 1], 3, 1, 1, 1, 12]);
  assert.deepEqual([end.problems, end.products, end.practice], [[], [{ product: 'app', in: 10, written: 6 }, { product: 'billing', in: 5, written: 0 }, { product: 'web', in: 9, written: 6 }],
    { in: 27, kept: 24, dropped: 3, silent: ['newest: 27 came in, 24 were kept, and 0 were dropped'] }]);
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    const values = [now.listed, ...now.kept, ...now.drops, now.productRows, now.shippedLine, now.ruleLine, now.practiceLine];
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
  for (const text of ['24 tickets through four stages: what each stage keeps, and what it drops', '24 tickets', 'parse keeps 22', 'filter keeps 20', 'dedupe keeps 18', 'join keeps 12',
    'written, of each product', 'as shipped, the pipeline printed one line: 12 examples written',
    'with the ledger: every stage adds up, and join drops 6 for "no label", 5 of them billing tickets',
    'practice: a stage that keeps the newest version got 27 and kept 24 without a word, and the check names it',
    'dropped, with a reason', 'no longer there']) assert.ok(texts.includes(text), text);
  assert.deepEqual([texts.filter((text) => text === 'billing').length, texts.filter((text) => text === 'app').length, X_LABEL, INK.length], [2, 2, 28, 7], 'each product is named in its row and in the key');
});
