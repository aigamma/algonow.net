// The lesson animation must replay the real scoring: its trace is compared
// with the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, exactShipped, byField, totals, sameNumber, FILL, CELL, ROW, EXTRA_X, WHOLE_X, rowY, columnX, W, H } from '../scenarios/score-an-extraction-field-by-field/visuals/fieldScoresModel.js';
import { DROP, SLIDE_IN, GRID_X, ROW_TOP } from '../scenarios/score-an-extraction-field-by-field/visuals/fieldScoresModel.js';
import { frame, momentsOf } from './helpers/lesson-motion.mjs';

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

// ---------------------------------------------------------------- motion

const drawnAt = (seconds) => frame(W, H, scene, drawScene, seconds);
const UNDER = rowY(EXPECTED.length);
const closeTo = (one, other) => Math.abs(one - other) < 1e-6;
const inStep = (kind, t) => t >= beatOf(kind).start && t < beatOf(kind).start + beatOf(kind).duration;

test('each record drops into its row, one after another, its cells with it', () => {
  const seen = EXPECTED.map(() => new Set());
  const first = EXPECTED.map(() => Infinity);
  for (const t of momentsOf(timeline, 'intro')) {
    const drawn = drawnAt(t);
    for (const place of EXPECTED.keys()) {
      const number = drawn.texts.filter((entry) => entry.text === String(place + 1) && near(entry.x, GRID_X - 14));
      if (number.length === 0) continue;
      assert.equal(number.length, 1, `one number for record ${place + 1} at ${t.toFixed(2)}`);
      const y = number[0].y - 19;
      assert.ok(y >= rowY(place) - DROP - 1e-9 && y <= rowY(place) + 1e-9, `record ${place + 1} keeps within a drop of its row at ${t.toFixed(2)}`);
      const cells = drawn.rects.filter((rect) => rect.w === CELL - 4 && rect.h === ROW - 4 && closeTo(rect.y, y + 2) && FIELDS.some((field, column) => near(rect.x, columnX(column) + 2)));
      assert.equal(cells.length, FIELDS.length, `the cells of record ${place + 1} drop with it at ${t.toFixed(2)}`);
      first[place] = Math.min(first[place], t);
      if (y > rowY(place) - DROP + 1e-6 && y < rowY(place) - 1e-6) seen[place].add(y.toFixed(3));
    }
  }
  for (const place of EXPECTED.keys()) assert.ok(seen[place].size >= 3, `record ${place + 1} is seen dropping: ${seen[place].size} heights`);
  assert.ok(first.every((moment, place) => place === 0 || moment > first[place - 1]), `the records come one after another, from the top: ${first.map((moment) => moment.toFixed(2))}`);
  const rest = drawnAt(endOf('intro'));
  for (const place of EXPECTED.keys()) assert.ok(rest.texts.some((entry) => entry.text === String(place + 1) && near(entry.x, GRID_X - 14) && near(entry.y, rowY(place) + 19)), `record ${place + 1} rests in its row`);
});

test('as shipped, a box runs down the records, and each no is written once the box reaches its record', () => {
  const tops = new Set();
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const drawn = drawnAt(t);
    const boxes = drawn.strokes.filter((stroke) => stroke.h === ROW - 2);
    if (!inStep('shipped', t)) { assert.equal(boxes.length, 0, `no box for whole records at ${t.toFixed(2)}`); continue; }
    assert.ok(boxes.length <= 1, `one box at most at ${t.toFixed(2)}`);
    if (boxes.length === 0) continue;
    const [box] = boxes;
    assert.ok(near(box.x, GRID_X + 1) && near(box.w, WHOLE_X + 48 - GRID_X), 'the box spans the whole record, up to its answer');
    assert.ok(box.y >= ROW_TOP + 1 - 1e-9 && box.y <= rowY(EXPECTED.length - 1) + 1 + 1e-9, `the box keeps to the records at ${t.toFixed(2)}`);
    for (const entry of drawn.texts.filter((item) => item.text === 'no')) {
      const place = Math.round((entry.y - 19 - ROW_TOP) / ROW);
      assert.ok(box.y - 1 > rowY(place) - ROW / 2 - 1e-9, `record ${place + 1} is answered only once the box has reached it, at ${t.toFixed(2)}`);
    }
    tops.add(box.y.toFixed(2));
  }
  assert.ok(tops.size > 10, `the box is seen running down the records: ${tops.size} places`);
});

test('field by field, a box runs across the fields, and a column takes its colors from the top down once the box reaches it', () => {
  const lefts = new Set();
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const drawn = drawnAt(t);
    const boxes = drawn.strokes.filter((stroke) => stroke.h === EXPECTED.length * ROW - 2);
    if (!inStep('fields', t)) { assert.equal(boxes.length, 0, `no box for the fields at ${t.toFixed(2)}`); continue; }
    assert.ok(boxes.length <= 1, `one box at most at ${t.toFixed(2)}`);
    const colors = grid(drawn);
    for (const column of FIELDS.keys()) {
      const judged = colors.map((row) => row[column] !== FILL.plain);
      assert.deepEqual(judged, [...judged].sort((one, other) => Number(other) - Number(one)), `column ${column + 1} is colored from the top down at ${t.toFixed(2)}`);
      if (judged.some(Boolean) && !judged.every(Boolean)) assert.equal(boxes.length, 1, `a column takes its colors under the box, at ${t.toFixed(2)}`);
    }
    if (boxes.length === 0) continue;
    const [box] = boxes;
    assert.ok(near(box.y, ROW_TOP + 1) && near(box.w, CELL - 2), 'the box spans one field of every record');
    assert.ok(box.x >= GRID_X + 1 - 1e-9 && box.x <= columnX(FIELDS.length - 1) + 1 + 1e-9, `the box keeps to the fields at ${t.toFixed(2)}`);
    for (const column of FIELDS.keys()) {
      if (colors.some((row) => row[column] !== FILL.plain)) assert.ok(box.x - 1 > columnX(column) - CELL / 2 - 1e-9, `column ${column + 1} is colored only once the box has reached it, at ${t.toFixed(2)}`);
    }
    lefts.add(box.x.toFixed(2));
  }
  assert.ok(lefts.size > 10, `the box is seen running across the fields: ${lefts.size} places`);
});

test('the counts drop out of their columns, the first column first', () => {
  const started = FIELDS.map(() => Infinity);
  const seen = FIELDS.map(() => new Set());
  for (const t of momentsOf(timeline, 'table')) {
    const drawn = drawnAt(t);
    for (const [column, field] of FIELDS.entries()) {
      const right = drawn.texts.filter((entry) => entry.text === `${TABLE[field].right} right` && near(entry.x, columnX(column) + 10));
      if (right.length === 0) continue;
      assert.equal(right.length, 1, `one count of right fields under ${field}`);
      const { y } = right[0];
      assert.ok(y >= UNDER + 18 - DROP - 1e-9 && y <= UNDER + 18 + 1e-9, `the counts under ${field} keep within a drop of their place at ${t.toFixed(2)}`);
      for (const entry of drawn.texts.filter((item) => / (wrong|missing)$/.test(item.text) && near(item.x, columnX(column) + 10) && item.y > UNDER)) {
        assert.ok(closeTo(entry.y, y + 16), `${entry.text} drops with ${right[0].text} at ${t.toFixed(2)}`);
      }
      if (y > UNDER + 18 - DROP + 1e-6) {
        started[column] = Math.min(started[column], t);
        if (y < UNDER + 18 - 1e-6) seen[column].add(y.toFixed(3));
      }
    }
  }
  for (const [column, field] of FIELDS.entries()) assert.ok(seen[column].size >= 3, `the counts under ${field} are seen dropping: ${seen[column].size} heights`);
  assert.ok(started.every((moment, column) => column === 0 || moment > started[column - 1]), `the columns drop their counts from the left: ${started.map((moment) => moment.toFixed(2))}`);
  const rest = drawnAt(endOf('table'));
  for (const [column, field] of FIELDS.entries()) assert.ok(rest.texts.some((entry) => entry.text === `${TABLE[field].right} right` && near(entry.x, columnX(column) + 10) && near(entry.y, UNDER + 18)), `the counts under ${field} rest in place`);
});

test('the wrong dates are outlined one after another, each outline growing out of the middle of its cell', () => {
  const wrong = [...EXPECTED.keys()].filter((place) => trace.records[place].verdicts.date === 'wrong');
  assert.deepEqual(wrong, [0, 1, 2, 3]);
  const first = wrong.map(() => Infinity);
  const widths = wrong.map(() => new Set());
  for (const t of momentsOf(timeline, 'pattern')) {
    const drawn = drawnAt(t);
    const red = drawn.rects.filter((rect) => rect.color === '#e2606c' && rect.y < UNDER);
    const inside = (rect, place) => {
      const [cx, cy] = [rect.x + rect.w / 2, rect.y + rect.h / 2];
      return cx >= columnX(1) + 2 && cx <= columnX(1) + CELL - 2 && cy >= rowY(place) + 2 && cy <= rowY(place) + ROW - 2;
    };
    assert.ok(red.every((rect) => wrong.some((place) => inside(rect, place))), `red outlines stand only on the wrong dates at ${t.toFixed(2)}`);
    for (const [index, place] of wrong.entries()) {
      const edges = red.filter((rect) => inside(rect, place));
      if (edges.length === 0) continue;
      assert.equal(edges.length, 4, `four edges around the date of record ${place + 1}`);
      const [x0, y0, x1, y1] = edges.reduce(([a, b, c, d], rect) => [Math.min(a, rect.x), Math.min(b, rect.y), Math.max(c, rect.x + rect.w), Math.max(d, rect.y + rect.h)], [Infinity, Infinity, -Infinity, -Infinity]);
      assert.ok(y1 - y0 >= 2 - 1e-9, `an outline is drawn only once it is two pixels tall, at ${t.toFixed(2)}`);
      assert.ok(closeTo((x0 + x1) / 2, columnX(1) + CELL / 2) && closeTo((y0 + y1) / 2, rowY(place) + ROW / 2), `the outline of record ${place + 1} is centred on its cell at ${t.toFixed(2)}`);
      assert.ok(closeTo((x1 - x0) * (ROW - 4), (y1 - y0) * (CELL - 4)), `the outline of record ${place + 1} keeps the shape of its cell at ${t.toFixed(2)}`);
      assert.ok(x1 - x0 <= CELL - 4 + 1e-9, 'and never outgrows it');
      first[index] = Math.min(first[index], t);
      if (x1 - x0 < CELL - 4 - 1e-6) widths[index].add((x1 - x0).toFixed(2));
    }
  }
  for (const [index, place] of wrong.entries()) assert.ok(widths[index].size >= 3, `the outline of record ${place + 1} is seen growing: ${widths[index].size} sizes`);
  assert.ok(first.every((moment, index) => index === 0 || moment > first[index - 1]), `the dates are outlined one after another: ${first.map((moment) => moment.toFixed(2))}`);
});

test('the field that nobody expects slides in beside record 4, from the right, its cell with it', () => {
  const place = trace.records.findIndex((record) => record.madeUp.length > 0);
  assert.equal(place, 3);
  const seen = new Set();
  for (const t of momentsOf(timeline, 'shares')) {
    const drawn = drawnAt(t);
    const terms = drawn.texts.filter((entry) => entry.text === 'terms');
    if (terms.length === 0) continue;
    assert.equal(terms.length, 1);
    const [entry] = terms;
    assert.ok(near(entry.y, rowY(place) + 19), 'beside record 4');
    assert.ok(entry.x >= EXTRA_X + 10 - 1e-9 && entry.x <= EXTRA_X + 10 + SLIDE_IN + 1e-9, `the field keeps within its slide at ${t.toFixed(2)}`);
    const cell = drawn.rects.filter((rect) => rect.color === FILL.wrong && rect.w === 76 && near(rect.y, rowY(place) + 2));
    assert.equal(cell.length, 1, 'one cell for the field');
    assert.ok(closeTo(cell[0].x + 8, entry.x), `the cell moves with its word at ${t.toFixed(2)}`);
    if (entry.x > EXTRA_X + 10 + 1e-6 && entry.x < EXTRA_X + 10 + SLIDE_IN - 1e-6) seen.add(entry.x.toFixed(2));
  }
  assert.ok(seen.size >= 3, `the field is seen sliding in: ${seen.size} places`);
  assert.ok(near(drawnAt(endOf('shares')).texts.find((entry) => entry.text === 'terms').x, EXTRA_X + 10), 'and it rests in its column');
  assert.ok(EXTRA_X + 2 + SLIDE_IN + 76 < WHOLE_X + 8, 'sliding in, the cell stays clear of the answers, which are written at WHOLE_X + 8');
});

test('the counts under the made-up field and under every field? drop into place too', () => {
  for (const [kind, text, x] of [['shipped', '0 of 6', WHOLE_X + 8], ['shares', '1 in all', EXTRA_X + 10]]) {
    const seen = new Set();
    for (const t of momentsOf(timeline, kind)) {
      const found = drawnAt(t).texts.filter((entry) => entry.text === text && near(entry.x, x));
      if (found.length === 0) continue;
      assert.equal(found.length, 1);
      const { y } = found[0];
      assert.ok(y >= UNDER + 18 - DROP - 1e-9 && y <= UNDER + 18 + 1e-9, `${text} keeps within a drop of its place at ${t.toFixed(2)}`);
      if (y > UNDER + 18 - DROP + 1e-6 && y < UNDER + 18 - 1e-6) seen.add(y.toFixed(3));
    }
    assert.ok(seen.size >= 3, `${text} is seen dropping: ${seen.size} heights`);
    assert.ok(drawnAt(endOf(kind)).texts.some((entry) => entry.text === text && near(entry.x, x) && near(entry.y, UNDER + 18)), `${text} rests under its column`);
  }
});
