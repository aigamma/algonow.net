// The lesson animation must replay the real scoring: its trace is compared
// with the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, exactShipped, byField, totals, sameNumber, FILL, CELL, ROW, EXTRA_X, WHOLE_X, rowY, columnX, W, H } from '../scenarios/score-an-extraction-field-by-field/visuals/fieldScoresModel.js';

const at = (relative) => new URL(`../scenarios/score-an-extraction-field-by-field/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(at('records.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(at('expected-trace.json'), 'utf8'));
const output = fs.readFileSync(at('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(at('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const endOf = (kind) => beatOf(kind).start + beatOf(kind).duration - 0.01;
const { fields: FIELDS, expected: EXPECTED, extracted: EXTRACTED } = data;
const TABLE = { vendor: { right: 6, wrong: 0, missing: 0 }, date: { right: 2, wrong: 4, missing: 0 }, total: { right: 5, wrong: 1, missing: 0 },
  currency: { right: 6, wrong: 0, missing: 0 }, order: { right: 4, wrong: 0, missing: 2 } };
const near = (one, other) => Math.abs(one - other) < 1e-9;
// A context that writes down the text and the rectangles that are drawn, with their color and how solid they are.
function recorder() {
  const calls = new Set();
  const written = [];
  const rects = [];
  const state = { globalAlpha: 1 };
  const ctx = new Proxy({}, {
    get: (target, name) => (name === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(name));
      if (name === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle, alpha: state.globalAlpha });
      if (name === 'fillRect') rects.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.fillStyle, alpha: state.globalAlpha });
      return undefined;
    }),
    set: (target, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written, rects };
}
// The color of every cell of the grid, read back from what was drawn: a row of colors for each record.
function grid(drawn) {
  return EXPECTED.map((record, place) => FIELDS.map((field, column) => {
    const cell = drawn.rects.find((rect) => near(rect.x, columnX(column) + 2) && near(rect.y, rowY(place) + 2) && rect.w === CELL - 4 && rect.h === ROW - 4);
    return cell ? cell.color : null;
  }));
}

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual([exactShipped(EXPECTED, EXTRACTED), exactShipped(EXPECTED, EXPECTED)], [0, 6]);
  const more = EXPECTED.map((record, place) => (place === 2 ? { ...record, terms: 'net 30' } : record));
  const fewer = EXPECTED.map((record, place) => (place === 2 ? { vendor: record.vendor } : record));
  assert.deepEqual([exactShipped(EXPECTED, more), exactShipped(EXPECTED, fewer)], [5, 5], 'a field too many or too few makes a record wrong');
  assert.deepEqual(byField(EXPECTED, EXTRACTED, FIELDS), [TABLE, 1]);
  assert.deepEqual(byField(EXPECTED, EXTRACTED, ['date']), [{ date: TABLE.date }, 23], 'asked about one field only, every other field counts as made up');
  const [precision, recall] = totals(...byField(EXPECTED, EXTRACTED, FIELDS));
  assert.ok(near(precision, 23 / 29) && near(recall, 23 / 30));
  assert.deepEqual([totals(...byField(EXPECTED, EXPECTED, FIELDS)), totals(...byField(EXPECTED, EXPECTED.map(() => ({})), FIELDS)), totals(...byField([], [], FIELDS))], [[1, 1], [0, 0], [0, 0]]);
  for (const [want, got, verdict] of [['1200.00', '1,200.00', true], ['86.40', '86.4', true], ['745.00', '754.00', false], ['745.00', 'n/a', false], ['745.00', '', false], ['1,200.00', '1200', true]]) {
    assert.equal(sameNumber('total', want, got), verdict, `${want} and ${got}`);
  }
  assert.deepEqual([sameNumber('vendor', 'Northwind', 'Northwind'), sameNumber('order', '1,200', '1200')], [true, false], 'the other fields are compared as text');
  assert.deepEqual(byField(EXPECTED, data.practice.extracted, FIELDS, sameNumber), [TABLE, 1], 'with totals as numbers, the practice records have the table of the worked example');
  assert.deepEqual([EXPECTED.length, EXTRACTED.length, EXTRACTED[3].terms], [6, 6, 'net 30'], 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty-one seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['intro', 'shipped', 'fields', 'table', 'pattern', 'shares', 'practice']);
});

test('captions state the measured results, in the names the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['6 invoices, and what the extractor made of them: 5 fields each, 30 fields in all',
    'None of the 6 does: 0 percent',
    '23 of the 30 expected fields are right, 5 are wrong, and 2 are missing',
    'The date is wrong in 4 records, the order number is missing in 2, and the total is wrong in 1',
    'The 4 wrong dates have day and month the other way round',
    'Record 4 has a field that nobody expects. Of the fields that were extracted 79.3 percent are right; of the fields that were expected, 76.7',
    'Compared as text the total is right in 2 of 6 records; compared as numbers, in 5']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ['as shipped: 0 of 6 records match in every field, 0 percent',
    'date            2      4        0', 'order           4      0        2',
    'fields that no record expects: 1',
    'of the fields that were extracted, 79.3 percent are right; of the fields that were expected, 76.7 percent']) assert.ok(output.includes(printed), printed);
  for (const printed of ['the total, compared as text:    2 right, 4 wrong', 'the total, compared as numbers: 5 right, 1 wrong', '  record 6: 754.00 where 745.00 was expected']) assert.ok(practiceOutput.includes(printed), printed);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('every cell takes the color of its verdict, column by column', () => {
  const colorOf = (place, field) => FILL[trace.records[place].verdicts[field]];
  const plain = recorder();
  drawScene(plain.ctx, scene(endOf('shipped')));
  assert.ok(grid(plain).every((row) => row.every((color) => color === FILL.plain)), 'before the fields are judged, every cell is plain');
  const judged = recorder();
  drawScene(judged.ctx, scene(endOf('fields')));
  assert.deepEqual(grid(judged), EXPECTED.map((record, place) => FIELDS.map((field) => colorOf(place, field))), 'afterward every cell has the color of its verdict');
  const colors = grid(judged).flat();
  assert.deepEqual([colors.filter((color) => color === FILL.right).length, colors.filter((color) => color === FILL.wrong).length, colors.filter((color) => color === FILL.missing).length], [23, 5, 2]);
  const half = recorder();
  drawScene(half.ctx, scene(beatOf('fields').start + 1.9));
  const done = FIELDS.map((field, column) => grid(half).every((row, place) => row[column] === colorOf(place, field) && (row[column] !== FILL.plain)));
  assert.ok(done[0] && !done[4], 'half way through, the first column is judged and the last is not');
  assert.deepEqual(done, [...done].sort((one, other) => Number(other) - Number(one)), 'the columns are judged from the left');
  for (const [place, record] of EXTRACTED.entries()) {
    for (const [column, field] of FIELDS.entries()) {
      const text = judged.written.find((entry) => near(entry.x, columnX(column) + 10) && near(entry.y, rowY(place) + 19));
      assert.equal(text.text, field in record ? record[field] : 'missing', `record ${place + 1}, ${field}: the extracted value stands in the cell`);
    }
  }
});

test('what shipped is told before the fields are judged, and the counts stand under their columns', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where = `at ${t.toFixed(2)}`;
    if (now.judged > 0) assert.ok(near(now.listed, 6), `the records are listed before one is judged ${where}`);
    if (now.shippedLine > 0) assert.ok(near(now.judged, 6), where);
    if (now.colored > 0) assert.equal(now.shippedLine, 1, `what shipped is told in full before the fields are judged ${where}`);
    if (now.fieldLine > 0) assert.ok(near(now.colored, 5), where);
    if (now.footers > 0) assert.equal(now.fieldLine, 1, where);
    if (now.emphasis > 0) assert.equal(now.footers, 1, where);
    if (now.extra > 0) assert.equal(now.emphasis, 1, where);
    if (now.sharesLine > 0) assert.equal(now.extra, 1, where);
    if (now.practiceLine > 0) assert.equal(now.sharesLine, 1, where);
  }
  const end = recorder();
  drawScene(end.ctx, scene(timeline.duration));
  const under = rowY(6);
  for (const [column, field] of FIELDS.entries()) {
    const texts = end.written.filter((entry) => near(entry.x, columnX(column) + 10) && entry.y > under && entry.y < under + 40).map((entry) => entry.text);
    const want = [`${TABLE[field].right} right`];
    if (TABLE[field].wrong > 0) want.push(`${TABLE[field].wrong} wrong`);
    if (TABLE[field].missing > 0) want.push(`${TABLE[field].missing} missing`);
    assert.deepEqual(texts, want, `the counts under ${field}`);
  }
  assert.deepEqual(end.written.filter((entry) => entry.text === 'no').map((entry) => [entry.x, entry.color]), Array(6).fill([WHOLE_X + 8, '#e2606c']), 'no record matches in every field: no, six times');
  assert.deepEqual(end.written.filter((entry) => near(entry.x, EXTRA_X + 10) && entry.y < under).map((entry) => [entry.text, Math.round((entry.y - 19 - rowY(0)) / ROW) + 1]), [['terms', 4]], 'the made-up field stands beside record 4');
  const outlined = end.rects.filter((rect) => rect.color === '#e2606c' && rect.h === 1 && near(rect.x, columnX(1) + 2) && rect.w === CELL - 4);
  assert.equal(outlined.length, 8, 'the four wrong dates are outlined, top and bottom');
});

test('the final scene holds the grid, what shipped, the table, and the practice line', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual([end.footers, end.emphasis, end.extra, end.shippedLine, end.fieldLine, end.sharesLine, end.practiceLine], Array(7).fill(1));
  assert.deepEqual([end.listed, end.judged, end.colored], [6, 6, 5]);
  assert.deepEqual([end.counts, end.madeUp, end.shipped, end.precision, end.recall, end.practice], [TABLE, 1, { whole: 0, of: 6 }, 79.3, 76.7, { asText: 2, asNumbers: 5, of: 6 }]);
  assert.deepEqual(end.records.map((record) => [record.whole, record.madeUp]), [[false, []], [false, []], [false, []], [false, ['terms']], [false, []], [false, []]]);
});

test('every sampled moment is consistent: six rows, values in range, and steps that only add', () => {
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    assert.ok(now.caption.length > 20, `caption at ${t}`);
    assert.equal(now.records.length, 6);
    const values = [now.listed, now.judged, now.colored, now.footers, now.emphasis, now.extra, now.shippedLine, now.fieldLine, now.sharesLine, now.practiceLine];
    for (const value of [now.footers, now.emphasis, now.extra, now.shippedLine, now.fieldLine, now.sharesLine, now.practiceLine]) assert.ok(value >= 0 && value <= 1);
    assert.ok(now.listed >= 0 && now.listed <= 6 && now.judged >= 0 && now.judged <= 6 && now.colored >= 0 && now.colored <= 5);
    if (before) values.forEach((value, index) => assert.ok(value >= before[index] - 1e-9, `nothing is taken back at ${t}`));
    before = values;
  }
  assert.deepEqual([scene(0).listed, scene(0).colored], [0, 0]);
});

test('drawScene writes the results into the finished picture, and runs against a bare 2D context at sampled moments', () => {
  const { ctx, calls, written } = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  written.length = 0;
  drawScene(ctx, scene(timeline.duration));
  for (const needed of ['fillRect', 'fillText']) assert.ok(calls.has(needed), needed);
  const texts = written.map((entry) => entry.text);
  for (const text of ['vendor', 'date', 'total', 'currency', 'order', 'made up', 'every field?', '2026-02-03', '754.00', 'PO-1058', 'terms', '1 in all', '0 of 6',
    'as shipped: 0 of 6 records match in every field',
    'field by field: 23 fields are right, 5 are wrong, and 2 are missing',
    'of the fields that were extracted 79.3 percent are right; of the fields that were expected, 76.7 percent',
    'practice: the total is right in 2 of 6 records as text, and in 5 as a number',
    'right', 'wrong, or made up']) assert.ok(texts.includes(text), text);
  assert.deepEqual([texts.filter((text) => text === 'missing').length, texts.filter((text) => text === 'no').length, texts.filter((text) => text === 'Northwind').length], [3, 6, 2], 'missing twice in the grid and once in the key');
  assert.deepEqual(written.filter((entry) => entry.text === 'missing' && entry.y < 300).map((entry) => entry.color), ['#f0b94b', '#f0b94b']);
});
