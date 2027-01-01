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

// ---------------------------------------------------------- further inputs

// After each rest the figure replays two further batches of six invoices (alternate-inputs.json) that the same extractor
// read: six from November, where only two days could be read as a month, so that two dates are wrong and one record
// matches in every field; then six from July, where five days could be read as a month, so that five dates are wrong,
// two totals are wrong and three order numbers are missing. Their traces (alternate-traces.json) are what the Python
// suite derives from the real functions. The tests below hold each to what the lesson's own records are held to, against
// what is worked out here apart from the model: the verdicts, the table, the shares and the practice, the captions, and
// the picture, written again from the published steps.
import { createHash } from 'node:crypto';
import { micro } from './helpers/lesson-motion.mjs';
import { PREFIX, INPUT, FIELDS as MODEL_FIELDS, COUNT, LONGEST, NAME, writtenAnotherWay } from '../scenarios/score-an-extraction-field-by-field/visuals/fieldScoresModel.js';

const ALTERNATES = JSON.parse(fs.readFileSync(at('alternate-inputs.json'), 'utf8'));
const ALTERNATE_TRACES = JSON.parse(fs.readFileSync(at('alternate-traces.json'), 'utf8'));
const replayOf = (input, stored, label) => {
  const built = buildTrace(input);
  const laid = buildTimeline(built, input);
  return { label, data: input, trace: built, stored, timeline: laid, at: (seconds) => sceneAt(laid, built, input, seconds) };
};
const lessonReplay = replayOf(data, expected, "the lesson's records");
const FURTHER_LABELS = ['November', 'July'];
const further = () => ALTERNATES.map((input, index) => replayOf(input, ALTERNATE_TRACES[index], FURTHER_LABELS[index]));
const drawnFor = (replay, seconds) => frame(W, H, replay.at, drawScene, seconds);
const KINDS = ['intro', 'shipped', 'fields', 'table', 'pattern', 'shares', 'practice'];
const SECONDS = { intro: 4.2, shipped: 4.4, fields: 5.0, table: 4.4, pattern: 4.4, shares: 4.4, practice: 4.4 };
const INK_COLOR = '#e9edf6', DIM_COLOR = '#9aa5bd', BG_COLOR = '#0d1119', GREEN_COLOR = '#62d98a', AMBER_COLOR = '#f0b94b', RED_COLOR = '#e2606c';
const FILLS = { plain: '#232d45', right: '#1f4a36', wrong: '#5a2630', missing: '#0d1119' };
const NAMES = ['vendor', 'date', 'total', 'currency', 'order'];
const PLACES = [0, 1, 2, 3, 4, 5];
const TITLE = 'six invoices, five fields each: what was extracted, and whether it is right';
// The grid, written here again: a record's row 30 px below the one before, from 96; a field's column 124 px wide, from
// 70; a cell 2 px into its column and its row, 120 by 26, its value 10 px in and 19 down; the number of a record
// right-aligned 14 px before the grid; the field that nobody expects in a cell of 76 at 702, its name at 710, sliding in
// from 16 px to the right; the answer of every field? at 800; and the counts 18 and 34 px under the grid, which ends at
// 276, dropping in from 8 px above, as the records do.
const rowOf = (place) => 96 + 30 * place;
const columnOf = (column) => 70 + 124 * column;

// ------------------------------------------------ worked out apart from the model: the verdicts

// A total as an amount in cents, however it is written: without its commas, read as a number.
const amountIn = (text) => Math.round(Number(text.replaceAll(',', '')) * 100);
// Every field of every record compared as text, from the keys of the two records: right, wrong or missing; the fields
// that no record expects, in the order of their names; a record whole when it has every field right and no other; the
// table and the shares from the verdicts; and the practice's totals read as amounts.
const workedOut = (input) => {
  const rows = input.expected.map((want, place) => {
    const got = input.extracted[place];
    const verdicts = Object.fromEntries(NAMES.map((name) => [name, !Object.hasOwn(got, name) ? 'missing' : (got[name] === want[name] ? 'right' : 'wrong')]));
    const madeUp = Object.keys(got).filter((name) => !NAMES.includes(name)).sort();
    return { verdicts, madeUp, whole: madeUp.length === 0 && NAMES.every((name) => verdicts[name] === 'right') };
  });
  const tally = Object.fromEntries(NAMES.map((name) => [name, Object.fromEntries(['right', 'wrong', 'missing'].map((verdict) => [verdict, rows.filter((row) => row.verdicts[name] === verdict).length]))]));
  const sum = (verdict) => NAMES.reduce((total, name) => total + tally[name][verdict], 0);
  const madeUp = rows.reduce((total, row) => total + row.madeUp.length, 0);
  const copies = input.practice.extracted;
  return {
    rows, tally, madeUp, right: sum('right'), wrong: sum('wrong'), missing: sum('missing'),
    whole: rows.filter((row) => row.whole).length,
    // The shares in tenths of a percent: of the fields extracted, the made-up one among them, and of the fields expected.
    precision: Math.round((1000 * sum('right')) / (sum('right') + sum('wrong') + madeUp)) / 10,
    recall: Math.round((1000 * sum('right')) / (sum('right') + sum('wrong') + sum('missing'))) / 10,
    asText: input.expected.filter((want, place) => copies[place].total === want.total).length,
    asNumbers: input.expected.filter((want, place) => amountIn(copies[place].total) === amountIn(want.total)).length,
    named: input.expected.flatMap((want, place) => (copies[place].total !== want.total && amountIn(copies[place].total) === amountIn(want.total) ? [copies[place].total] : [])),
    wrongDates: rows.flatMap((row, place) => (row.verdicts.date === 'wrong' ? [place] : [])),
    madeUpPlace: rows.findIndex((row) => row.madeUp.length > 0),
  };
};
const traceOfWorked = (input, w) => ({
  fields: NAMES,
  records: w.rows,
  counts: w.tally,
  madeUp: w.madeUp,
  shipped: { whole: w.whole, of: 6 },
  precision: w.precision,
  recall: w.recall,
  practice: { asText: w.asText, asNumbers: w.asNumbers, of: 6 },
});
const traceHolds = (built, input, label) => assert.deepEqual(built, traceOfWorked(input, workedOut(input)), `${label}: the trace is what the verdicts of every field give`);

// The captions' claims, checked by the model's functions, called as the lesson calls them.
const claimsHold = (input, label) => {
  const w = workedOut(input);
  const { expected: wanted, extracted: read } = input;
  const copies = input.practice.extracted;
  const [counts, madeUp] = byField(wanted, read, NAMES);
  assert.equal(exactShipped(wanted, read), w.whole, `${label}: what shipped counts the records that match in every field`);
  assert.deepEqual([counts.vendor.right, counts.currency.right, counts.order.wrong, counts.total.missing, madeUp], [6, 6, 0, 0, 1],
    `${label}: the table names what is wrong in the date, the order number and the total alone, and one field that nobody expects`);
  assert.ok(counts.date.wrong >= 2 && counts.order.missing >= 2 && counts.total.wrong >= 1, `${label}: the wrong dates and the missing order numbers are counted in the plural, and a total is wrong`);
  // A date is wrong exactly when its day could be read as a month, and then it has day and month the other way round.
  wanted.forEach((want, place) => {
    const [year, month, day] = want.date.split('-');
    assert.equal(read[place].date !== want.date, Number(day) <= 12, `${label}: the date of record ${place + 1} is wrong exactly when its day could be read as a month`);
    if (read[place].date !== want.date) assert.equal(read[place].date, `${year}-${day}-${month}`, `${label}: record ${place + 1} has day and month the other way round`);
  });
  assert.deepEqual(read.flatMap((got, place) => (Object.keys(got).some((name) => !NAMES.includes(name)) ? [place] : [])), [w.madeUpPlace], `${label}: the record the caption names has the field that nobody expects`);
  const [precision, recall] = totals(counts, madeUp);
  assert.deepEqual([Math.round(1000 * precision) / 10, Math.round(1000 * recall) / 10], [w.precision, w.recall], `${label}: the two shares`);
  const [asText] = byField(wanted, copies, NAMES);
  const [asNumbers] = byField(wanted, copies, NAMES, sameNumber);
  assert.deepEqual([asText.total.right, asNumbers.total.right], [w.asText, w.asNumbers], `${label}: the total compared as text and as a number`);
  // The totals the practice caption names are written another way, and are the same number to sameNumber.
  const named = wanted.flatMap((want, place) => (copies[place].total !== want.total && sameNumber('total', want.total, copies[place].total) ? [copies[place].total] : []));
  assert.ok(named.length >= 2, `${label}: two totals written another way`);
  assert.deepEqual([named, writtenAnotherWay(input)], [w.named, w.named], `${label}: the totals written another way, and the same number`);
};

// The captions and the lines under the grid, written from the verdicts: what the limits fix is written as it is.
const captionsFor = (input) => {
  const w = workedOut(input);
  return [
    '6 invoices, and what the extractor made of them: 5 fields each, 30 fields in all.',
    `As shipped, a record counts only when every field matches. ${w.whole === 0 ? 'None' : w.whole} of the 6 ${w.whole > 1 ? 'do' : 'does'}: ${Math.round((100 * w.whole) / 6)} percent.`,
    `Field by field: ${w.right} of the 30 expected fields are right, ${w.wrong} are wrong, and ${w.missing} are missing.`,
    `The table says where. The date is wrong in ${w.tally.date.wrong} records, the order number is missing in ${w.tally.order.missing}, and the total is wrong in ${w.tally.total.wrong}.`,
    `The ${w.tally.date.wrong} wrong dates have day and month the other way round. They are the records whose day could be read as a month.`,
    `Record ${w.madeUpPlace + 1} has a field that nobody expects. Of the fields that were extracted ${w.precision.toFixed(1)} percent are right; of the fields that were expected, ${w.recall.toFixed(1)}.`,
    `Practice variation: totals written as ${w.named[0]} and ${w.named[1]}. Compared as text the total is right in ${w.asText} of 6 records; compared as numbers, in ${w.asNumbers}.`,
  ];
};
const linesUnder = (w) => [
  `as shipped: ${w.whole} of 6 records ${w.whole === 1 ? 'matches' : 'match'} in every field`,
  `field by field: ${w.right} fields are right, ${w.wrong} are wrong, and ${w.missing} are missing`,
  `of the fields that were extracted ${w.precision.toFixed(1)} percent are right; of the fields that were expected, ${w.recall.toFixed(1)} percent`,
  `practice: the total is right in ${w.asText} of 6 records as text, and in ${w.asNumbers} as a number`,
];

// ------------------------------------------------ the conditions of drawing, worked out here

const isPlain = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const holdsJust = (value, names) => isPlain(value) && JSON.stringify(Object.keys(value).sort()) === JSON.stringify([...names].sort());
// The geometry that sets the limits: a value is written 10 px into its column, 0.6 em a character of 10.5 px, in a cell
// that ends 122 px into it; the name of the field that nobody expects is written 10 px into its column, in a cell that
// ends 78 px into it.
const valueFits = (text) => 10 + text.length * 0.6 * 10.5 <= 122;
const nameFits = (name) => 10 + name.length * 0.6 * 10.5 <= 78;
// Printable ASCII, with no space at either end.
const printable = (text) => typeof text === 'string' && text.length > 0 && [...text].every((character) => character >= ' ' && character <= '~') && text.trim() === text;
// A date of the calendar written year-month-day: the calendar repeats every 400 years, so that a year is read as the
// year at the same place in the cycle from 2000, and a day that is not in its month runs over into the next.
const calendarDate = (text) => {
  if (typeof text !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(text)) return null;
  const [year, month, day] = text.split('-').map(Number);
  const date = new Date(Date.UTC(2000 + (year % 400), month - 1, day));
  return date.getUTCMonth() === month - 1 && date.getUTCDate() === day ? { month, day } : null;
};
// A total as the invoices write it: at most seven digits, no zero before another digit, a point and two digits.
const invoiceTotal = (text) => typeof text === 'string' && /^\d{1,7}\.\d\d$/.test(text) && !/^0\d/.test(text);
// A total as the practice may write it: the same digits, with commas between every three from the right, or with one
// zero after the point, or the point and its zeros, left off.
const practiceTotal = (text) => {
  if (typeof text !== 'string') return false;
  const [whole, part, ...rest] = text.split('.');
  if (rest.length > 0 || (part !== undefined && !/^\d{1,2}$/.test(part))) return false;
  const groups = whole.split(',');
  if (!groups.every((group) => /^\d+$/.test(group)) || (/^0/.test(whole) && whole !== '0')) return false;
  return groups.length === 1 || (groups[0].length <= 3 && groups.slice(1).every((group) => group.length === 3));
};
// The practice record is its extracted record, with the total, if it has one, written as a text another way.
const copiedFrom = (record, original) => {
  if (!isPlain(record) || Object.hasOwn(record, 'total') !== Object.hasOwn(original, 'total') || (Object.hasOwn(record, 'total') && typeof record.total !== 'string')) return false;
  const rest = (one) => JSON.stringify(Object.entries(one).filter(([name]) => name !== 'total').sort(([a], [b]) => (a < b ? -1 : 1)));
  return rest(record) === rest(original);
};
const conditionsOf = (input) => [
  ['the input is fields, expected, extracted and practice', () => holdsJust(input, ['fields', 'expected', 'extracted', 'practice'])],
  ['the five fields of the lesson, in its order, as the heads of the columns name them', () => JSON.stringify(input.fields) === JSON.stringify(NAMES)],
  ['six records expected and six extracted, as the title counts six invoices', () => [input.expected, input.extracted].every((records) => Array.isArray(records) && records.length === 6)],
  ['every expected record the five fields and no other, each printable ASCII that its cell holds', () => input.expected.every((record) => holdsJust(record, NAMES)
    && NAMES.every((name) => printable(record[name]) && valueFits(record[name])))],
  ['every expected date a date of the calendar whose day is not its month', () => input.expected.every((record) => { const date = calendarDate(record.date); return date !== null && date.month !== date.day; })],
  ['every expected total as the invoices write it', () => input.expected.every((record) => invoiceTotal(record.total))],
  ['every extracted record fields whose values are texts', () => input.extracted.every((record) => isPlain(record) && Object.values(record).every((value) => typeof value === 'string'))],
  ['the practice six extracted records', () => holdsJust(input.practice, ['extracted']) && Array.isArray(input.practice.extracted) && input.practice.extracted.length === 6],
  ['each practice record its extracted record, with the total written as a text another way', () => input.practice.extracted.every((record, place) => copiedFrom(record, input.extracted[place]))],
  ['the vendor and the currency read as they were expected', () => input.extracted.every((got, place) => got.vendor === input.expected[place].vendor && got.currency === input.expected[place].currency)],
  ['each date read with day and month the other way round exactly when its day could be read as a month', () => input.extracted.every((got, place) => {
    const [year, month, day] = input.expected[place].date.split('-');
    return got.date === (Number(day) <= 12 ? `${year}-${day}-${month}` : input.expected[place].date);
  })],
  ['every total read as the invoices write it, none left out', () => input.extracted.every((got) => invoiceTotal(got.total))],
  ['every order number read as it was expected, or left out', () => input.extracted.every((got, place) => !Object.hasOwn(got, 'order') || got.order === input.expected[place].order)],
  ['one field that nobody expects, named in small letters that its cell holds', () => {
    const made = input.extracted.flatMap((got) => Object.keys(got).filter((name) => !NAMES.includes(name)));
    return made.length === 1 && /^[a-z]+$/.test(made[0]) && nameFits(made[0]);
  }],
  ['every practice total the amount that was read, written as it is, with commas between the thousands, or with zeros after the point left off', () => input.practice.extracted.every((record, place) => practiceTotal(record.total)
    && amountIn(record.total) === amountIn(input.extracted[place].total))],
  ['at least two wrong dates, two missing order numbers and one wrong total, as the captions count them', () => { const w = workedOut(input); return w.tally.date.wrong >= 2 && w.tally.order.missing >= 2 && w.tally.total.wrong >= 1; }],
  ['two of the totals that are right written another way in the practice, as its caption names two', () => workedOut(input).named.length >= 2],
];
const drawable = (input) => conditionsOf(input).every(([, holds]) => holds());

// ------------------------------------------------ the drawing, written here again from the published steps

const ramp01 = (t, from, duration) => {
  const p = Math.max(0, Math.min(1, (t - from) / duration));
  return p > 1 - 1e-9 ? 1 : (p < 1e-9 ? 0 : p);
};
const easeOf = (p) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
const clampOf = (value) => Math.max(0, Math.min(1, value));
// Where everything stands at a moment, from the published steps alone: the records drop into their rows, all six in
// 1.6 s, each in 0.5 s; what shipped is answered down the records in 1.6 s; the fields take their colors across in 3.2 s;
// the counts drop out of their columns 0.15 s apart, each in 0.5 s; the wrong dates are outlined 0.25 s apart, each in
// 0.45 s; the field that nobody expects slides in over 0.6 s; and each line under the grid comes in at its moment.
const pacedOf = (replay, moment) => {
  const starts = [];
  let clock = 0;
  for (const kind of KINDS) { starts.push(clock); clock += SECONDS[kind]; }
  const t = Math.max(0, Math.min(moment, clock));
  let index = starts.findIndex((start, place) => t < start + SECONDS[KINDS[place]]);
  if (index < 0) index = KINDS.length - 1;
  const local = t - starts[index];
  const of = (kind, from, duration) => {
    const step = KINDS.indexOf(kind);
    return index > step ? 1 : (index === step ? ramp01(local, from, duration) : 0);
  };
  const w = workedOut(replay.data);
  return {
    t, index, kind: KINDS[index], caption: captionsFor(replay.data)[index], finished: t >= clock, w,
    listed: of('intro', 0.4, 1.6) * 6, judged: of('shipped', 0.5, 1.6) * 6, colored: of('fields', 0.5, 3.2) * 5,
    footers: of('table', 0.5, 0.6), emphasis: of('pattern', 0.5, 0.5), extra: of('shares', 0.5, 0.5),
    shippedLine: of('shipped', 2.6, 0.5), fieldLine: of('fields', 4.0, 0.5), sharesLine: of('shares', 1.4, 0.5), practiceLine: of('practice', 0.6, 0.5),
    rowsIn: PLACES.map((place) => of('intro', 0.4 + (place * 1.6) / 6, 0.5)),
    footersIn: NAMES.map((name, column) => of('table', 0.5 + column * 0.15, 0.5)),
    dates: PLACES.map((place) => (w.wrongDates.includes(place) ? of('pattern', 0.5 + w.wrongDates.indexOf(place) * 0.25, 0.45) : 0)),
    extraIn: of('shares', 0.5, 0.6),
  };
};
const SCENE_KEYS = ['beat', 'beatIndex', 'caption', 'colored', 'counts', 'dates', 'emphasis', 'extra', 'extraIn', 'extracted', 'fieldLine', 'fields', 'finished', 'footers', 'footersIn',
  'judged', 'listed', 'madeUp', 'practice', 'practiceLine', 'precision', 'recall', 'records', 'rowsIn', 'sharesLine', 'shipped', 'shippedLine', 't'];
// The scene the model gives at a moment is where the published steps put everything.
const sceneHolds = (replay, moment) => {
  const paced = pacedOf(replay, moment);
  const now = replay.at(moment);
  const where = `${replay.label} at ${moment.toFixed(2)}`;
  const worked = traceOfWorked(replay.data, paced.w);
  assert.deepEqual(Object.keys(now).sort(), SCENE_KEYS, where);
  assert.deepEqual([now.beatIndex, now.beat, now.caption, now.finished, micro(now.t)], [paced.index, paced.kind, paced.caption, paced.finished, micro(paced.t)], where);
  assert.deepEqual([now.fields, now.records, now.counts, now.madeUp, now.shipped, now.precision, now.recall, now.practice, now.extracted],
    [worked.fields, worked.records, worked.counts, worked.madeUp, worked.shipped, worked.precision, worked.recall, worked.practice, replay.data.extracted], where);
  assert.deepEqual([now.rowsIn, now.footersIn, now.dates].map((list) => list.map(micro)), [paced.rowsIn, paced.footersIn, paced.dates].map((list) => list.map(micro)),
    `${where}: every row, count and outline as far as the published steps put it`);
  assert.deepEqual([now.listed, now.judged, now.colored, now.footers, now.emphasis, now.extra, now.extraIn, now.shippedLine, now.fieldLine, now.sharesLine, now.practiceLine].map(micro),
    [paced.listed, paced.judged, paced.colored, paced.footers, paced.emphasis, paced.extra, paced.extraIn, paced.shippedLine, paced.fieldLine, paced.sharesLine, paced.practiceLine].map(micro),
    `${where}: how far each part has come`);
  return paced;
};
// A column takes its colors from the top down: the cell of a record once the box has come halfway down its row.
const judgedAt = (paced, place, column) => clampOf(paced.colored - column) >= (place + 0.5) / 6;
// Every text the figure writes at a moment: [text, x, y, colour, alpha, align, size].
const textsAt = (replay, paced) => {
  const { w } = paced;
  const out = [];
  const add = (text, x, y, color, alpha = 1, size = 10.5, align = 'left') => { if (alpha > 0) out.push([text, x, y, color, alpha, align, size]); };
  add(TITLE, 28, 30, INK_COLOR, 1, 13);
  NAMES.forEach((name, column) => add(name, columnOf(column) + 8, 86, INK_COLOR));
  add('made up', 708, 86, DIM_COLOR);
  add('every field?', 792, 86, DIM_COLOR);
  w.rows.forEach((row, place) => {
    const shown = clampOf(paced.listed - place);
    if (shown <= 0) return;
    const y = rowOf(place) - 8 * (1 - easeOf(paced.rowsIn[place]));
    add(String(place + 1), 56, y + 19, DIM_COLOR, shown, 10.5, 'right');
    NAMES.forEach((name, column) => {
      const x = columnOf(column);
      if (row.verdicts[name] === 'missing') add('missing', x + 10, y + 19, AMBER_COLOR, judgedAt(paced, place, column) ? shown : 0);
      else add(replay.data.extracted[place][name], x + 10, y + 19, INK_COLOR, shown);
    });
    if (row.madeUp.length > 0) add(row.madeUp.join(' '), 710 + 16 * (1 - easeOf(paced.extraIn)), y + 19, INK_COLOR, paced.extra);
    add(row.whole ? 'yes' : 'no', 800, y + 19, row.whole ? GREEN_COLOR : RED_COLOR, clampOf(paced.judged - place));
  });
  NAMES.forEach((name, column) => {
    const dy = -8 * (1 - easeOf(paced.footersIn[column]));
    const one = w.tally[name];
    add(`${one.right} right`, columnOf(column) + 10, 276 + 18 + dy, GREEN_COLOR, paced.footers);
    if (one.wrong > 0) add(`${one.wrong} wrong`, columnOf(column) + 10, 276 + 34 + dy, RED_COLOR, paced.footers);
    if (one.missing > 0) add(`${one.missing} missing`, columnOf(column) + 10, 276 + 34 + dy, AMBER_COLOR, paced.footers);
  });
  add(`${w.madeUp} in all`, 710, 276 + 18 - 8 * (1 - easeOf(paced.extraIn)), RED_COLOR, paced.extra);
  add(`${w.whole} of 6`, 800, 276 + 18 - 8 * (1 - easeOf(paced.shippedLine)), RED_COLOR, paced.shippedLine);
  const lines = linesUnder(w);
  add(lines[0], 28, 352, RED_COLOR, paced.shippedLine);
  add(lines[1], 28, 370, GREEN_COLOR, paced.fieldLine);
  add(lines[2], 28, 388, INK_COLOR, paced.sharesLine);
  add(lines[3], 28, 406, AMBER_COLOR, paced.practiceLine);
  add('right', 54, 464, DIM_COLOR);
  add('wrong, or made up', 140, 464, DIM_COLOR);
  add('missing', 306, 464, DIM_COLOR);
  return out;
};
// Every rectangle the figure fills at a moment, in the order it fills them: [x, y, w, h, colour, alpha]. Each cell takes
// the color of its verdict once its column is judged; a missing field is outlined in amber as its cell takes its color;
// a wrong date is outlined in red as the pattern comes, the outline growing out of the middle of the cell, edges of one
// pixel, drawn once it is two pixels tall; the cell of the field that nobody expects slides in with its name; and the
// key writes a swatch for right, one for wrong or made up, and an amber outline for missing.
const rectsAt = (replay, paced) => {
  const { w } = paced;
  const out = [];
  const outline = (alpha, x, y, wide, high, color, size = 1) => {
    if (alpha <= 0 || size <= 0) return;
    const [gw, gh] = [wide * size, high * size];
    if (gw < 2 || gh < 2) return;
    const [gx, gy] = [x + (wide - gw) / 2, y + (high - gh) / 2];
    out.push([gx, gy, gw, 1, color, alpha], [gx, gy + gh - 1, gw, 1, color, alpha], [gx, gy, 1, gh, color, alpha], [gx + gw - 1, gy, 1, gh, color, alpha]);
  };
  w.rows.forEach((row, place) => {
    const shown = clampOf(paced.listed - place);
    if (shown <= 0) return;
    const y = rowOf(place) - 8 * (1 - easeOf(paced.rowsIn[place]));
    NAMES.forEach((name, column) => {
      const verdict = row.verdicts[name];
      const judged = judgedAt(paced, place, column);
      const x = columnOf(column);
      out.push([x + 2, y + 2, 120, 26, judged ? FILLS[verdict] : FILLS.plain, shown]);
      if (verdict === 'missing') { if (judged) outline(shown, x + 2, y + 2, 120, 26, AMBER_COLOR); }
      else if (name === 'date' && verdict === 'wrong') outline(paced.emphasis, x + 2, y + 2, 120, 26, RED_COLOR, easeOf(paced.dates[place]));
    });
    if (row.madeUp.length > 0 && paced.extra > 0) out.push([702 + 16 * (1 - easeOf(paced.extraIn)), y + 2, 76, 26, FILLS.wrong, paced.extra]);
  });
  out.push([28, 453, 18, 12, FILLS.right, 1], [114, 453, 18, 12, FILLS.wrong, 1]);
  outline(1, 280, 453, 18, 12, AMBER_COLOR);
  return out;
};
// The two boxes, as they run: as shipped one down the records, the height of a row and the width of the grid up to the
// answers; field by field one across the fields, the width of a column and the height of the grid.
const strokesAt = (paced) => {
  const out = [];
  if (paced.judged > 0 && paced.judged < 6) out.push([71, 96 + Math.min(Math.max(paced.judged - 0.5, 0), 5) * 30 + 1, 770, 28, INK_COLOR, 1]);
  if (paced.colored > 0 && paced.colored < 5) out.push([70 + Math.min(Math.max(paced.colored - 0.5, 0), 4) * 124 + 1, 97, 122, 178, INK_COLOR, 1]);
  return out;
};

const fontSize = (font) => Number(/([0-9.]+)px/.exec(font)[1]);
// A text's box as the audits measure it: 0.6 em a character, from 0.78 of its size above the baseline to 0.22 below;
// a text aligned right ends at its x.
const drawnBox = (item) => {
  const across = item.text.length * 0.6 * fontSize(item.font);
  const left = item.align === 'right' ? item.x - across : item.x;
  return { text: item.text, left, right: left + across, top: item.y - 0.78 * fontSize(item.font), bottom: item.y + 0.22 * fontSize(item.font) };
};
const clear = (a, b) => a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top;
const inside = (a, b) => a.left >= b.left && a.right <= b.right && a.top >= b.top && a.bottom <= b.bottom;
const onCanvas = (box) => box.left >= 0 && box.right <= W && box.top >= 0 && box.bottom <= H;
// At the moments given, every text keeps on the canvas, and no two texts touch; a text stands inside at most one cell or
// swatch, its own, and keeps clear of every other one, and of every outline. That holds where the figure rests, at the
// end of each step.
const keepsApart = (replay, what, moments) => {
  for (const moment of moments) {
    const drawn = drawnFor(replay, moment);
    const boxes = drawn.texts.filter((item) => item.alpha > 0).map(drawnBox);
    const solids = drawn.rects.slice(1).filter((rect) => rect.alpha > 0).map((rect) => ({ left: rect.x, right: rect.x + rect.w, top: rect.y, bottom: rect.y + rect.h }));
    for (const box of boxes) if (!onCanvas(box)) assert.fail(`${what} at ${moment.toFixed(2)}: "${box.text}" on the canvas`);
    boxes.forEach((one, index) => boxes.slice(index + 1).forEach((other) => { if (!clear(one, other)) assert.fail(`${what} at ${moment.toFixed(2)}: "${one.text}" and "${other.text}" touch`); }));
    for (const box of boxes) {
      const holders = solids.filter((solid) => inside(box, solid) && solid.bottom - solid.top > 1);
      assert.ok(holders.length <= 1, `${what} at ${moment.toFixed(2)}: "${box.text}" stands inside one rectangle at most`);
      for (const solid of solids) if (!holders.includes(solid) && !clear(box, solid)) assert.fail(`${what} at ${moment.toFixed(2)}: "${box.text}" keeps clear of the rectangle at ${micro(solid.left)}, ${micro(solid.top)}`);
    }
  }
};
const stepEnds = (replay) => replay.timeline.beats.map((beat) => beat.start + beat.duration - 1e-6);
// Every frame, every 0.1 s, as the list of what drawScene does to the canvas, numbers to six decimals: its digest.
const digestOf = (replay) => {
  const hash = createHash('sha256');
  for (let t = 0; t <= replay.timeline.duration + 1e-9; t += 0.1) {
    const calls = [];
    const state = {};
    const ctx = new Proxy({}, {
      get: (target, name) => (name === 'canvas' ? { width: W, height: H }
        : (Object.hasOwn(state, name) ? state[name] : (...args) => { calls.push(`${String(name)}(${args.map((x) => (typeof x === 'number' ? x.toFixed(6) : JSON.stringify(x))).join(',')})`); })),
      set: (target, name, value) => { state[name] = value; calls.push(`${String(name)}=${JSON.stringify(value)}`); return true; },
    });
    drawScene(ctx, replay.at(t));
    hash.update(`${calls.join(';')}\n`);
  }
  return hash.digest('hex');
};
const byTexts = (a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] - b[1] || a[2] - b[2]);
// What drawScene wrote at a moment is what textsAt works out: each text, where it stands, in its colour, as solid,
// aligned and sized as the lesson writes it.
const textsHold = (replay, moment, paced) => {
  const drawn = drawnFor(replay, moment);
  const got = drawn.texts.filter((item) => item.alpha > 0).map((item) => [item.text, micro(item.x), micro(item.y), item.color, micro(item.alpha), item.align, fontSize(item.font)]).sort(byTexts);
  const want = textsAt(replay, paced).map(([text, x, y, color, alpha, align, size]) => [text, micro(x), micro(y), color, micro(alpha), align, size]).sort(byTexts);
  assert.deepEqual(got, want, `${replay.label} at ${moment.toFixed(2)}: the texts`);
};
const rectsHold = (replay, moment, paced) => {
  const drawn = drawnFor(replay, moment);
  assert.deepEqual(drawn.rects.slice(0, 1).map((rect) => [rect.x, rect.y, rect.w, rect.h, rect.color]), [[0, 0, W, H, BG_COLOR]], `${replay.label} at ${moment.toFixed(2)}: the background`);
  const got = drawn.rects.slice(1).filter((rect) => rect.alpha > 0).map((rect) => [micro(rect.x), micro(rect.y), micro(rect.w), micro(rect.h), rect.color, micro(rect.alpha)]);
  const want = rectsAt(replay, paced).filter((rect) => rect[5] > 0).map(([x, y, wide, high, color, alpha]) => [micro(x), micro(y), micro(wide), micro(high), color, micro(alpha)]);
  assert.deepEqual(got, want, `${replay.label} at ${moment.toFixed(2)}: the rectangles`);
  const strokes = drawn.strokes.filter((rect) => rect.alpha > 0).map((rect) => [micro(rect.x), micro(rect.y), micro(rect.w), micro(rect.h), rect.color, micro(rect.alpha)]);
  assert.deepEqual(strokes, strokesAt(paced).map(([x, y, wide, high, color, alpha]) => [micro(x), micro(y), micro(wide), micro(high), color, micro(alpha)]), `${replay.label} at ${moment.toFixed(2)}: the boxes`);
};

const PUBLISHED = [
  "6 invoices, and what the extractor made of them: 5 fields each, 30 fields in all.",
  "As shipped, a record counts only when every field matches. None of the 6 does: 0 percent.",
  "Field by field: 23 of the 30 expected fields are right, 5 are wrong, and 2 are missing.",
  "The table says where. The date is wrong in 4 records, the order number is missing in 2, and the total is wrong in 1.",
  "The 4 wrong dates have day and month the other way round. They are the records whose day could be read as a month.",
  "Record 4 has a field that nobody expects. Of the fields that were extracted 79.3 percent are right; of the fields that were expected, 76.7.",
  "Practice variation: totals written as 1,200.00 and 86.4. Compared as text the total is right in 2 of 6 records; compared as numbers, in 5.",
];
const PUBLISHED_TEXTS = [
  ["six invoices, five fields each: what was extracted, and whether it is right",28,30,"#e9edf6"],
  ["vendor",78,86,"#e9edf6"],
  ["date",202,86,"#e9edf6"],
  ["total",326,86,"#e9edf6"],
  ["currency",450,86,"#e9edf6"],
  ["order",574,86,"#e9edf6"],
  ["made up",708,86,"#9aa5bd"],
  ["every field?",792,86,"#9aa5bd"],
  ["1",56,115,"#9aa5bd"],
  ["Northwind",80,115,"#e9edf6"],
  ["2026-02-03",204,115,"#e9edf6"],
  ["1200.00",328,115,"#e9edf6"],
  ["EUR",452,115,"#e9edf6"],
  ["PO-1041",576,115,"#e9edf6"],
  ["no",800,115,"#e2606c"],
  ["2",56,145,"#9aa5bd"],
  ["Lumen Labs",80,145,"#e9edf6"],
  ["2026-05-03",204,145,"#e9edf6"],
  ["86.40",328,145,"#e9edf6"],
  ["USD",452,145,"#e9edf6"],
  ["PO-1042",576,145,"#e9edf6"],
  ["no",800,145,"#e2606c"],
  ["3",56,175,"#9aa5bd"],
  ["Northwind",80,175,"#e9edf6"],
  ["2026-09-03",204,175,"#e9edf6"],
  ["430.00",328,175,"#e9edf6"],
  ["EUR",452,175,"#e9edf6"],
  ["missing",576,175,"#f0b94b"],
  ["no",800,175,"#e2606c"],
  ["4",56,205,"#9aa5bd"],
  ["Harbor Co",80,205,"#e9edf6"],
  ["2026-12-03",204,205,"#e9edf6"],
  ["59.90",328,205,"#e9edf6"],
  ["USD",452,205,"#e9edf6"],
  ["PO-1050",576,205,"#e9edf6"],
  ["terms",710,205,"#e9edf6"],
  ["no",800,205,"#e2606c"],
  ["5",56,235,"#9aa5bd"],
  ["Lumen Labs",80,235,"#e9edf6"],
  ["2026-03-16",204,235,"#e9edf6"],
  ["2310.50",328,235,"#e9edf6"],
  ["USD",452,235,"#e9edf6"],
  ["missing",576,235,"#f0b94b"],
  ["no",800,235,"#e2606c"],
  ["6",56,265,"#9aa5bd"],
  ["Harbor Co",80,265,"#e9edf6"],
  ["2026-03-20",204,265,"#e9edf6"],
  ["754.00",328,265,"#e9edf6"],
  ["EUR",452,265,"#e9edf6"],
  ["PO-1058",576,265,"#e9edf6"],
  ["no",800,265,"#e2606c"],
  ["6 right",80,294,"#62d98a"],
  ["2 right",204,294,"#62d98a"],
  ["4 wrong",204,310,"#e2606c"],
  ["5 right",328,294,"#62d98a"],
  ["1 wrong",328,310,"#e2606c"],
  ["6 right",452,294,"#62d98a"],
  ["4 right",576,294,"#62d98a"],
  ["2 missing",576,310,"#f0b94b"],
  ["1 in all",710,294,"#e2606c"],
  ["0 of 6",800,294,"#e2606c"],
  ["as shipped: 0 of 6 records match in every field",28,352,"#e2606c"],
  ["field by field: 23 fields are right, 5 are wrong, and 2 are missing",28,370,"#62d98a"],
  ["of the fields that were extracted 79.3 percent are right; of the fields that were expected, 76.7 percent",28,388,"#e9edf6"],
  ["practice: the total is right in 2 of 6 records as text, and in 5 as a number",28,406,"#f0b94b"],
  ["right",54,464,"#9aa5bd"],
  ["wrong, or made up",140,464,"#9aa5bd"],
  ["missing",306,464,"#9aa5bd"],
];
const PUBLISHED_DIGEST = '95790ef0344d51bb08f447362efc703549a8f4c51bbaeec428c24ff911c34712';
const FURTHER_CAPTIONS = [
  [
    "6 invoices, and what the extractor made of them: 5 fields each, 30 fields in all.",
    "As shipped, a record counts only when every field matches. 1 of the 6 does: 17 percent.",
    "Field by field: 25 of the 30 expected fields are right, 3 are wrong, and 2 are missing.",
    "The table says where. The date is wrong in 2 records, the order number is missing in 2, and the total is wrong in 1.",
    "The 2 wrong dates have day and month the other way round. They are the records whose day could be read as a month.",
    "Record 6 has a field that nobody expects. Of the fields that were extracted 86.2 percent are right; of the fields that were expected, 83.3.",
    "Practice variation: totals written as 1,475.00 and 12.5. Compared as text the total is right in 3 of 6 records; compared as numbers, in 5.",
  ],
  [
    "6 invoices, and what the extractor made of them: 5 fields each, 30 fields in all.",
    "As shipped, a record counts only when every field matches. None of the 6 does: 0 percent.",
    "Field by field: 20 of the 30 expected fields are right, 7 are wrong, and 3 are missing.",
    "The table says where. The date is wrong in 5 records, the order number is missing in 3, and the total is wrong in 2.",
    "The 5 wrong dates have day and month the other way round. They are the records whose day could be read as a month.",
    "Record 2 has a field that nobody expects. Of the fields that were extracted 71.4 percent are right; of the fields that were expected, 66.7.",
    "Practice variation: totals written as 2,860.00 and 415.6. Compared as text the total is right in 1 of 6 records; compared as numbers, in 4.",
  ],
];
test('the further inputs replay what the Python solution traces, worked out again apart from the model', () => {
  assert.equal(ALTERNATES.length, 2);
  traceHolds(lessonReplay.trace, data, "the lesson's records");
  for (const replay of further()) {
    assert.deepEqual(Object.keys(replay.data), INPUT, replay.label);
    assert.deepEqual(replay.trace, replay.stored, `${replay.label}: the trace is the one the Python suite derives`);
    traceHolds(replay.trace, replay.data, replay.label);
  }
  // The records whose dates are wrong, whose order numbers are missing and whose totals are wrong, the record with the
  // field that nobody expects and its name, the records that match in every field, the two shares, and the practice:
  // the lesson's, November's and July's.
  const places = (built, name, verdict) => built.records.flatMap((record, place) => (record.verdicts[name] === verdict ? [place + 1] : []));
  assert.deepEqual([lessonReplay, ...further()].map(({ trace: built }) => [places(built, 'date', 'wrong'), places(built, 'order', 'missing'), places(built, 'total', 'wrong'),
    built.records.flatMap((record, place) => (record.madeUp.length > 0 ? [[place + 1, record.madeUp]] : [])), built.records.flatMap((record, place) => (record.whole ? [place + 1] : [])),
    built.precision, built.recall, built.practice]), [
    [[1, 2, 3, 4], [3, 5], [6], [[4, ['terms']]], [], 79.3, 76.7, { asText: 2, asNumbers: 5, of: 6 }],
    [[1, 2], [5, 6], [4], [[6, ['vat']]], [3], 86.2, 83.3, { asText: 3, asNumbers: 5, of: 6 }],
    [[1, 2, 3, 4, 5], [1, 4, 6], [3, 5], [[2, ['notes']]], [], 71.4, 66.7, { asText: 1, asNumbers: 4, of: 6 }],
  ]);
  // The records of each further batch as expected, as the figure writes what was extracted, and the totals of the
  // practice.
  assert.deepEqual(ALTERNATES.map((input) => input.expected.map((record) => NAMES.map((name) => record[name]).join(' '))), [
    ['Juniper Print 2026-11-04 318.40 GBP PO-2210', 'Kestrel Paper 2026-11-09 1475.00 GBP PO-2214', 'Slate Works 2026-11-17 96.00 EUR PO-2219', 'Juniper Print 2026-11-23 2208.75 GBP PO-2226', 'Kestrel Paper 2026-11-26 540.00 GBP PO-2231', 'Slate Works 2026-11-30 12.50 EUR PO-2237'],
    ['Mesa Medical 2026-07-01 2860.00 USD PO-3302', 'Orchard Labs 2026-07-03 74.25 USD PO-3305', 'Bluefin Supply 2026-07-08 1920.00 CAD PO-3311', 'Mesa Medical 2026-07-10 415.60 USD PO-3318', 'Orchard Labs 2026-07-12 3050.00 USD PO-3320', 'Bluefin Supply 2026-07-21 238.90 CAD PO-3327'],
  ]);
  assert.deepEqual(ALTERNATES.map((input) => input.extracted.map((record) => NAMES.map((name) => (Object.hasOwn(record, name) ? record[name] : 'missing')).join(' ')
    + Object.keys(record).filter((name) => !NAMES.includes(name)).map((name) => ` ${name}=${record[name]}`).join(''))), [
    ['Juniper Print 2026-04-11 318.40 GBP PO-2210', 'Kestrel Paper 2026-09-11 1475.00 GBP PO-2214', 'Slate Works 2026-11-17 96.00 EUR PO-2219', 'Juniper Print 2026-11-23 2280.75 GBP PO-2226', 'Kestrel Paper 2026-11-26 540.00 GBP missing', 'Slate Works 2026-11-30 12.50 EUR missing vat=20%'],
    ['Mesa Medical 2026-01-07 2860.00 USD missing', 'Orchard Labs 2026-03-07 74.25 USD PO-3305 notes=rush', 'Bluefin Supply 2026-08-07 192.00 CAD PO-3311', 'Mesa Medical 2026-10-07 415.60 USD missing', 'Orchard Labs 2026-12-07 3005.00 USD PO-3320', 'Bluefin Supply 2026-07-21 238.90 CAD missing'],
  ]);
  assert.deepEqual(ALTERNATES.map((input) => input.practice.extracted.map((record) => record.total)), [
    ['318.40', '1,475.00', '96.00', '2,280.75', '540.00', '12.5'],
    ['2,860.00', '74.25', '192.00', '415.6', '3,005.00', '238.9'],
  ]);
});

test("the further inputs leave the lesson's own figure exactly as published", () => {
  assert.deepEqual(lessonReplay.timeline.beats.map((beat) => beat.caption), PUBLISHED);
  assert.deepEqual(buildTimeline(expected, data), buildTimeline(expected), "given the lesson's own records, the timeline is the one the trace alone gives");
  assert.deepEqual(writtenAnotherWay(data).slice(0, 2), ['1,200.00', '86.4'], 'the two totals the published caption names');
  assert.equal(digestOf(lessonReplay), PUBLISHED_DIGEST, "every frame of the lesson's own figure, every 0.1 s");
  const end = drawnFor(lessonReplay, lessonReplay.timeline.duration);
  assert.deepEqual(end.texts.map((item) => [item.text, Math.round(item.x * 100) / 100, item.y, item.color]), PUBLISHED_TEXTS);
});

test("each further input is another batch of invoices than the lesson's, and its captions' claims hold", () => {
  const all = [lessonReplay, ...further()];
  for (const replay of all) claimsHold(replay.data, replay.label);
  // How many dates are wrong, the record with the field that nobody expects, how many totals are right as text, and the
  // share of what was extracted that is right: no two batches share one, and no vendor is in two batches.
  const features = all.map(({ trace: built }) => [built.counts.date.wrong, built.records.findIndex((record) => record.madeUp.length > 0), built.practice.asText, built.precision]);
  for (let one = 0; one < all.length; one += 1) {
    for (let other = one + 1; other < all.length; other += 1) {
      features[one].forEach((value, which) => assert.notEqual(value, features[other][which], `each further input is another batch than the lesson's: ${all[one].label}, ${all[other].label}, ${which}`));
      const vendors = new Set(all[other].data.expected.map((record) => record.vendor));
      assert.deepEqual(all[one].data.expected.map((record) => record.vendor).filter((vendor) => vendors.has(vendor)), [], `no vendor is in two batches: ${all[one].label}, ${all[other].label}`);
    }
  }
});

test('each further input states what was found in its captions, at a reading pace, and keeps the published steps and their lengths', () => {
  assert.deepEqual(further().map((replay) => replay.timeline.beats.map((beat) => beat.caption)), FURTHER_CAPTIONS);
  for (const replay of [lessonReplay, ...further()]) {
    assert.deepEqual(replay.timeline.beats.map((beat) => beat.caption), captionsFor(replay.data), `${replay.label}: the captions, written from the verdicts of every field`);
    assert.deepEqual(replay.timeline.beats.map((beat) => [beat.kind, beat.duration]), KINDS.map((kind) => [kind, SECONDS[kind]]), replay.label);
    assert.deepEqual(replay.timeline.markers, lessonReplay.timeline.markers, replay.label);
    for (const beat of replay.timeline.beats) {
      assert.ok(beat.caption.length / beat.duration <= 60, `${replay.label}, ${beat.kind}: ${(beat.caption.length / beat.duration).toFixed(1)} characters a second`);
      assert.ok(!/[\u2014\u2013]/.test(beat.caption), `${replay.label}, ${beat.kind}: no dashes`);
    }
  }
});

test("each further input moves at the lesson's pace: every record, cell, count, outline and line as far at every moment as the published steps put it", () => {
  for (const replay of [lessonReplay, ...further()]) {
    for (let t = 0; t <= replay.timeline.duration + 1e-9; t += 0.05) sceneHolds(replay, t);
    for (const moment of stepEnds(replay)) sceneHolds(replay, moment);
  }
});

test('each further input: each text is written where its part of the picture stands, as solid as that part, aligned and sized as the lesson writes it', () => {
  for (const replay of [lessonReplay, ...further()]) {
    // Every 0.1 s, and 0.02 s later, where a text that comes on over half a second is at 0.04 of its full alpha.
    for (let t = 0; t <= replay.timeline.duration + 1e-9; t += 0.1) for (const moment of [t, t + 0.02]) textsHold(replay, moment, pacedOf(replay, moment));
    for (const moment of stepEnds(replay)) textsHold(replay, moment, pacedOf(replay, moment));
  }
});

test('each further input: every cell, outline, swatch and box is drawn where its part of the picture stands, and as solid', () => {
  for (const replay of [lessonReplay, ...further()]) {
    for (let t = 0; t <= replay.timeline.duration + 1e-9; t += 0.1) for (const moment of [t, t + 0.02]) rectsHold(replay, moment, pacedOf(replay, moment));
    for (const moment of stepEnds(replay)) rectsHold(replay, moment, pacedOf(replay, moment));
  }
});

test('each further input ends on the picture its records give, and keeps every text on the canvas and apart where it rests', () => {
  for (const replay of [lessonReplay, ...further()]) {
    const end = replay.at(replay.timeline.duration);
    const w = workedOut(replay.data);
    assert.equal(end.finished, true, replay.label);
    assert.deepEqual([end.footers, end.emphasis, end.extra, end.extraIn, end.shippedLine, end.fieldLine, end.sharesLine, end.practiceLine], Array(8).fill(1), replay.label);
    assert.deepEqual([end.listed, end.judged, end.colored, end.rowsIn, end.footersIn, end.dates],
      [6, 6, 5, Array(6).fill(1), Array(5).fill(1), PLACES.map((place) => (w.wrongDates.includes(place) ? 1 : 0))], replay.label);
    const drawn = drawnFor(replay, replay.timeline.duration);
    // Each cell, read back: the color of its verdict, and the value that was extracted, or missing.
    const cells = PLACES.map((place) => NAMES.map((name, column) => drawn.rects.find((rect) => rect.x === columnOf(column) + 2 && rect.y === rowOf(place) + 2 && rect.w === 120 && rect.h === 26)?.color));
    assert.deepEqual(cells, w.rows.map((row) => NAMES.map((name) => FILLS[row.verdicts[name]])), `${replay.label}: every cell in the color of its verdict`);
    const values = PLACES.map((place) => NAMES.map((name, column) => drawn.texts.find((item) => item.x === columnOf(column) + 10 && item.y === rowOf(place) + 19)?.text));
    assert.deepEqual(values, replay.data.extracted.map((got) => NAMES.map((name) => (Object.hasOwn(got, name) ? got[name] : 'missing'))), `${replay.label}: every value that was extracted, or missing`);
    // every field?: yes for each record that matches in every field, no for every other; and the field that nobody
    // expects beside its record.
    assert.deepEqual(drawn.texts.filter((item) => item.x === 800 && item.y < 276).map((item) => [item.text, item.color, (item.y - 115) / 30]),
      w.rows.map((row, place) => [row.whole ? 'yes' : 'no', row.whole ? GREEN_COLOR : RED_COLOR, place]), `${replay.label}: every field?`);
    assert.deepEqual(drawn.texts.filter((item) => item.x === 710 && item.y < 276).map((item) => [item.text, (item.y - 115) / 30]),
      [[w.rows[w.madeUpPlace].madeUp.join(' '), w.madeUpPlace]], `${replay.label}: the field that nobody expects`);
    const cell = drawn.rects.filter((rect) => rect.x === 702 && rect.w === 76).map((rect) => [(rect.y - 98) / 30, rect.color]);
    assert.deepEqual(cell, [[w.madeUpPlace, FILLS.wrong]], `${replay.label}: the cell of the field that nobody expects`);
    // The wrong dates outlined in red, and the missing fields in amber: a top and a bottom edge 120 px long on each.
    const edges = (color) => drawn.rects.filter((rect) => rect.color === color && rect.h === 1 && rect.w === 120).map((rect) => [Math.floor((rect.y - 96) / 30), (rect.x - 72) / 124]);
    assert.deepEqual(edges(RED_COLOR), w.wrongDates.flatMap((place) => [[place, 1], [place, 1]]), `${replay.label}: the wrong dates outlined`);
    assert.deepEqual(edges(AMBER_COLOR), w.rows.flatMap((row, place) => NAMES.flatMap((name, column) => (row.verdicts[name] === 'missing' ? [[place, column], [place, column]] : []))),
      `${replay.label}: the missing fields outlined`);
    // The counts under every column.
    for (const [column, name] of NAMES.entries()) {
      const one = w.tally[name];
      assert.deepEqual(drawn.texts.filter((item) => item.x === columnOf(column) + 10 && item.y > 276).map((item) => item.text),
        [`${one.right} right`, ...(one.wrong > 0 ? [`${one.wrong} wrong`] : []), ...(one.missing > 0 ? [`${one.missing} missing`] : [])], `${replay.label}: the counts under ${name}`);
    }
    const texts = drawn.texts.map((item) => item.text);
    for (const text of [...linesUnder(w), `${w.madeUp} in all`, `${w.whole} of 6`]) assert.ok(texts.includes(text), `${replay.label}: "${text}" in the finished picture`);
    assert.deepEqual(drawn.strokes, [], `${replay.label}: no box once the figure rests`);
    keepsApart(replay, replay.label, [...stepEnds(replay), replay.timeline.duration]);
  }
});

// Inputs at the edges of the limits: the same list, under the same names, as the Python suite's. Each is the lesson's
// records, November's or July's with changes, a path and a value each (GONE takes the name away), or a whole input.
// Each is drawn (key null), or refused at the first limit it breaks, with the reason below.
const GONE = '@gone@';
const LIMIT_CASES = [
  {"name": "an input without its practice", "base": "lesson", "changes": [[["practice"], "@gone@"]], "key": "fields"},
  {"name": "an input with a fifth field, the list of vendors", "base": "lesson", "changes": [[["vendors"], ["Northwind", "Lumen Labs", "Harbor Co"]]], "key": "fields"},
  {"name": "an input that is a list", "base": null, "input": [["vendor", "date", "total", "currency", "order"], [{"vendor": "Northwind", "date": "2026-03-02", "total": "1200.00", "currency": "EUR", "order": "PO-1041"}, {"vendor": "Lumen Labs", "date": "2026-03-05", "total": "86.40", "currency": "USD", "order": "PO-1042"}, {"vendor": "Northwind", "date": "2026-03-09", "total": "430.00", "currency": "EUR", "order": "PO-1047"}, {"vendor": "Harbor Co", "date": "2026-03-12", "total": "59.90", "currency": "USD", "order": "PO-1050"}, {"vendor": "Lumen Labs", "date": "2026-03-16", "total": "2310.50", "currency": "USD", "order": "PO-1053"}, {"vendor": "Harbor Co", "date": "2026-03-20", "total": "745.00", "currency": "EUR", "order": "PO-1058"}], [{"vendor": "Northwind", "date": "2026-02-03", "total": "1200.00", "currency": "EUR", "order": "PO-1041"}, {"vendor": "Lumen Labs", "date": "2026-05-03", "total": "86.40", "currency": "USD", "order": "PO-1042"}, {"vendor": "Northwind", "date": "2026-09-03", "total": "430.00", "currency": "EUR"}, {"vendor": "Harbor Co", "date": "2026-12-03", "total": "59.90", "currency": "USD", "order": "PO-1050", "terms": "net 30"}, {"vendor": "Lumen Labs", "date": "2026-03-16", "total": "2310.50", "currency": "USD"}, {"vendor": "Harbor Co", "date": "2026-03-20", "total": "754.00", "currency": "EUR", "order": "PO-1058"}], {"extracted": [{"vendor": "Northwind", "date": "2026-02-03", "total": "1,200.00", "currency": "EUR", "order": "PO-1041"}, {"vendor": "Lumen Labs", "date": "2026-05-03", "total": "86.4", "currency": "USD", "order": "PO-1042"}, {"vendor": "Northwind", "date": "2026-09-03", "total": "430.00", "currency": "EUR"}, {"vendor": "Harbor Co", "date": "2026-12-03", "total": "59.90", "currency": "USD", "order": "PO-1050", "terms": "net 30"}, {"vendor": "Lumen Labs", "date": "2026-03-16", "total": "2,310.50", "currency": "USD"}, {"vendor": "Harbor Co", "date": "2026-03-20", "total": "754.00", "currency": "EUR", "order": "PO-1058"}]}], "key": "fields"},
  {"name": "an input that is null", "base": null, "input": null, "key": "fields"},
  {"name": "an input with a fifth field named __proto__", "base": null, "input": {"fields": ["vendor", "date", "total", "currency", "order"], "expected": [{"vendor": "Northwind", "date": "2026-03-02", "total": "1200.00", "currency": "EUR", "order": "PO-1041"}, {"vendor": "Lumen Labs", "date": "2026-03-05", "total": "86.40", "currency": "USD", "order": "PO-1042"}, {"vendor": "Northwind", "date": "2026-03-09", "total": "430.00", "currency": "EUR", "order": "PO-1047"}, {"vendor": "Harbor Co", "date": "2026-03-12", "total": "59.90", "currency": "USD", "order": "PO-1050"}, {"vendor": "Lumen Labs", "date": "2026-03-16", "total": "2310.50", "currency": "USD", "order": "PO-1053"}, {"vendor": "Harbor Co", "date": "2026-03-20", "total": "745.00", "currency": "EUR", "order": "PO-1058"}], "extracted": [{"vendor": "Northwind", "date": "2026-02-03", "total": "1200.00", "currency": "EUR", "order": "PO-1041"}, {"vendor": "Lumen Labs", "date": "2026-05-03", "total": "86.40", "currency": "USD", "order": "PO-1042"}, {"vendor": "Northwind", "date": "2026-09-03", "total": "430.00", "currency": "EUR"}, {"vendor": "Harbor Co", "date": "2026-12-03", "total": "59.90", "currency": "USD", "order": "PO-1050", "terms": "net 30"}, {"vendor": "Lumen Labs", "date": "2026-03-16", "total": "2310.50", "currency": "USD"}, {"vendor": "Harbor Co", "date": "2026-03-20", "total": "754.00", "currency": "EUR", "order": "PO-1058"}], "practice": {"extracted": [{"vendor": "Northwind", "date": "2026-02-03", "total": "1,200.00", "currency": "EUR", "order": "PO-1041"}, {"vendor": "Lumen Labs", "date": "2026-05-03", "total": "86.4", "currency": "USD", "order": "PO-1042"}, {"vendor": "Northwind", "date": "2026-09-03", "total": "430.00", "currency": "EUR"}, {"vendor": "Harbor Co", "date": "2026-12-03", "total": "59.90", "currency": "USD", "order": "PO-1050", "terms": "net 30"}, {"vendor": "Lumen Labs", "date": "2026-03-16", "total": "2,310.50", "currency": "USD"}, {"vendor": "Harbor Co", "date": "2026-03-20", "total": "754.00", "currency": "EUR", "order": "PO-1058"}]}, ["__proto__"]: {}}, "key": "fields"},
  {"name": "an input whose fields come in another order", "base": null, "input": {"practice": {"extracted": [{"vendor": "Northwind", "date": "2026-02-03", "total": "1,200.00", "currency": "EUR", "order": "PO-1041"}, {"vendor": "Lumen Labs", "date": "2026-05-03", "total": "86.4", "currency": "USD", "order": "PO-1042"}, {"vendor": "Northwind", "date": "2026-09-03", "total": "430.00", "currency": "EUR"}, {"vendor": "Harbor Co", "date": "2026-12-03", "total": "59.90", "currency": "USD", "order": "PO-1050", "terms": "net 30"}, {"vendor": "Lumen Labs", "date": "2026-03-16", "total": "2,310.50", "currency": "USD"}, {"vendor": "Harbor Co", "date": "2026-03-20", "total": "754.00", "currency": "EUR", "order": "PO-1058"}]}, "extracted": [{"vendor": "Northwind", "date": "2026-02-03", "total": "1200.00", "currency": "EUR", "order": "PO-1041"}, {"vendor": "Lumen Labs", "date": "2026-05-03", "total": "86.40", "currency": "USD", "order": "PO-1042"}, {"vendor": "Northwind", "date": "2026-09-03", "total": "430.00", "currency": "EUR"}, {"vendor": "Harbor Co", "date": "2026-12-03", "total": "59.90", "currency": "USD", "order": "PO-1050", "terms": "net 30"}, {"vendor": "Lumen Labs", "date": "2026-03-16", "total": "2310.50", "currency": "USD"}, {"vendor": "Harbor Co", "date": "2026-03-20", "total": "754.00", "currency": "EUR", "order": "PO-1058"}], "expected": [{"vendor": "Northwind", "date": "2026-03-02", "total": "1200.00", "currency": "EUR", "order": "PO-1041"}, {"vendor": "Lumen Labs", "date": "2026-03-05", "total": "86.40", "currency": "USD", "order": "PO-1042"}, {"vendor": "Northwind", "date": "2026-03-09", "total": "430.00", "currency": "EUR", "order": "PO-1047"}, {"vendor": "Harbor Co", "date": "2026-03-12", "total": "59.90", "currency": "USD", "order": "PO-1050"}, {"vendor": "Lumen Labs", "date": "2026-03-16", "total": "2310.50", "currency": "USD", "order": "PO-1053"}, {"vendor": "Harbor Co", "date": "2026-03-20", "total": "745.00", "currency": "EUR", "order": "PO-1058"}], "fields": ["vendor", "date", "total", "currency", "order"]}, "key": null},
  {"name": "the fields in another order", "base": "lesson", "changes": [[["fields"], ["date", "vendor", "total", "currency", "order"]]], "key": "names"},
  {"name": "a sixth field, the due date", "base": "lesson", "changes": [[["fields"], ["vendor", "date", "total", "currency", "order", "due"]]], "key": "names"},
  {"name": "four fields", "base": "lesson", "changes": [[["fields"], ["vendor", "date", "total", "currency"]]], "key": "names"},
  {"name": "the fields as one text", "base": "lesson", "changes": [[["fields"], "vendor,date,total,currency,order"]], "key": "names"},
  {"name": "a field written with a capital letter", "base": "lesson", "changes": [[["fields"], ["Vendor", "date", "total", "currency", "order"]]], "key": "names"},
  {"name": "the fields as an object", "base": "lesson", "changes": [[["fields"], {"vendor": 1, "date": 2, "total": 3, "currency": 4, "order": 5}]], "key": "names"},
  {"name": "the fields as an object with the places and the length of a list", "base": "lesson", "changes": [[["fields"], {"0": "vendor", "1": "date", "2": "total", "3": "currency", "4": "order", "length": 5}]], "key": "names"},
  {"name": "the fields of the July batch in another order", "base": "july", "changes": [[["fields"], ["vendor", "date", "currency", "total", "order"]]], "key": "names"},
  {"name": "five expected records", "base": "lesson", "changes": [[["expected"], [{"vendor": "Northwind", "date": "2026-03-02", "total": "1200.00", "currency": "EUR", "order": "PO-1041"}, {"vendor": "Lumen Labs", "date": "2026-03-05", "total": "86.40", "currency": "USD", "order": "PO-1042"}, {"vendor": "Northwind", "date": "2026-03-09", "total": "430.00", "currency": "EUR", "order": "PO-1047"}, {"vendor": "Harbor Co", "date": "2026-03-12", "total": "59.90", "currency": "USD", "order": "PO-1050"}, {"vendor": "Lumen Labs", "date": "2026-03-16", "total": "2310.50", "currency": "USD", "order": "PO-1053"}]]], "key": "records"},
  {"name": "seven extracted records", "base": "lesson", "changes": [[["extracted"], [{"vendor": "Northwind", "date": "2026-02-03", "total": "1200.00", "currency": "EUR", "order": "PO-1041"}, {"vendor": "Lumen Labs", "date": "2026-05-03", "total": "86.40", "currency": "USD", "order": "PO-1042"}, {"vendor": "Northwind", "date": "2026-09-03", "total": "430.00", "currency": "EUR"}, {"vendor": "Harbor Co", "date": "2026-12-03", "total": "59.90", "currency": "USD", "order": "PO-1050", "terms": "net 30"}, {"vendor": "Lumen Labs", "date": "2026-03-16", "total": "2310.50", "currency": "USD"}, {"vendor": "Harbor Co", "date": "2026-03-20", "total": "754.00", "currency": "EUR", "order": "PO-1058"}, {"vendor": "Northwind", "date": "2026-02-03", "total": "1200.00", "currency": "EUR", "order": "PO-1041"}]]], "key": "records"},
  {"name": "expected records that are an object", "base": "lesson", "changes": [[["expected"], {"1": {"vendor": "Northwind", "date": "2026-03-02", "total": "1200.00", "currency": "EUR", "order": "PO-1041"}}]], "key": "records"},
  {"name": "extracted records that are null", "base": "lesson", "changes": [[["extracted"], null]], "key": "records"},
  {"name": "no records at all", "base": "lesson", "changes": [[["expected"], []], [["extracted"], []], [["practice"], {"extracted": []}]], "key": "records"},
  {"name": "the November batch with five extracted records", "base": "november", "changes": [[["extracted"], [{"vendor": "Juniper Print", "date": "2026-04-11", "total": "318.40", "currency": "GBP", "order": "PO-2210"}, {"vendor": "Kestrel Paper", "date": "2026-09-11", "total": "1475.00", "currency": "GBP", "order": "PO-2214"}, {"vendor": "Slate Works", "date": "2026-11-17", "total": "96.00", "currency": "EUR", "order": "PO-2219"}, {"vendor": "Juniper Print", "date": "2026-11-23", "total": "2280.75", "currency": "GBP", "order": "PO-2226"}, {"vendor": "Kestrel Paper", "date": "2026-11-26", "total": "540.00", "currency": "GBP"}]]], "key": "records"},
  {"name": "an expected record without its order number", "base": "lesson", "changes": [[["expected", 0, "order"], "@gone@"]], "key": "expected"},
  {"name": "an expected record with a sixth field", "base": "lesson", "changes": [[["expected", 1, "terms"], "net 30"]], "key": "expected"},
  {"name": "an expected record that is a list", "base": "lesson", "changes": [[["expected", 0], ["Northwind", "2026-03-02", "1200.00", "EUR", "PO-1041"]]], "key": "expected"},
  {"name": "an expected record that is null", "base": "lesson", "changes": [[["expected", 5], null]], "key": "expected"},
  {"name": "an expected total that is a number", "base": "lesson", "changes": [[["expected", 0, "total"], 1200]], "key": "expected"},
  {"name": "a vendor of 17 characters", "base": "lesson", "changes": [[["expected", 0, "vendor"], "Northwind Traders"], [["extracted", 0, "vendor"], "Northwind Traders"], [["practice", "extracted", 0, "vendor"], "Northwind Traders"]], "key": null},
  {"name": "a vendor of 18 characters", "base": "lesson", "changes": [[["expected", 0, "vendor"], "Northwind Tradings"], [["extracted", 0, "vendor"], "Northwind Tradings"], [["practice", "extracted", 0, "vendor"], "Northwind Tradings"]], "key": "expected"},
  {"name": "a vendor with a space at its end", "base": "lesson", "changes": [[["expected", 1, "vendor"], "Lumen Labs "], [["extracted", 1, "vendor"], "Lumen Labs "], [["practice", "extracted", 1, "vendor"], "Lumen Labs "]], "key": "expected"},
  {"name": "a vendor with a space at its start", "base": "lesson", "changes": [[["expected", 1, "vendor"], " Lumen Labs"], [["extracted", 1, "vendor"], " Lumen Labs"], [["practice", "extracted", 1, "vendor"], " Lumen Labs"]], "key": "expected"},
  {"name": "a vendor of one character", "base": "lesson", "changes": [[["expected", 1, "vendor"], "L"], [["extracted", 1, "vendor"], "L"], [["practice", "extracted", 1, "vendor"], "L"]], "key": null},
  {"name": "an empty vendor", "base": "lesson", "changes": [[["expected", 1, "vendor"], ""], [["extracted", 1, "vendor"], ""], [["practice", "extracted", 1, "vendor"], ""]], "key": "expected"},
  {"name": "a vendor with two spaces inside", "base": "lesson", "changes": [[["expected", 1, "vendor"], "Lumen  Labs"], [["extracted", 1, "vendor"], "Lumen  Labs"], [["practice", "extracted", 1, "vendor"], "Lumen  Labs"]], "key": null},
  {"name": "a vendor with an accent", "base": "lesson", "changes": [[["expected", 1, "vendor"], "Café Nord"], [["extracted", 1, "vendor"], "Café Nord"], [["practice", "extracted", 1, "vendor"], "Café Nord"]], "key": "expected"},
  {"name": "a vendor with a tab", "base": "lesson", "changes": [[["expected", 1, "vendor"], "Lumen\tLabs"], [["extracted", 1, "vendor"], "Lumen\tLabs"], [["practice", "extracted", 1, "vendor"], "Lumen\tLabs"]], "key": "expected"},
  {"name": "a vendor with a character beyond the basic plane", "base": "lesson", "changes": [[["expected", 1, "vendor"], "Lumen 😀"], [["extracted", 1, "vendor"], "Lumen 😀"], [["practice", "extracted", 1, "vendor"], "Lumen 😀"]], "key": "expected"},
  {"name": "a vendor that ends in a lone surrogate", "base": "lesson", "changes": [[["expected", 1, "vendor"], "Lumen Labs\ud800"], [["extracted", 1, "vendor"], "Lumen Labs\ud800"], [["practice", "extracted", 1, "vendor"], "Lumen Labs\ud800"]], "key": "expected"},
  {"name": "a vendor with a new line at its end", "base": "lesson", "changes": [[["expected", 1, "vendor"], "Lumen Labs\n"], [["extracted", 1, "vendor"], "Lumen Labs\n"], [["practice", "extracted", 1, "vendor"], "Lumen Labs\n"]], "key": "expected"},
  {"name": "a vendor with an ampersand and a full stop", "base": "lesson", "changes": [[["expected", 3, "vendor"], "Harbor & Co."], [["extracted", 3, "vendor"], "Harbor & Co."], [["practice", "extracted", 3, "vendor"], "Harbor & Co."]], "key": null},
  {"name": "an order number of 17 characters", "base": "lesson", "changes": [[["expected", 0, "order"], "PO-10410000000000"], [["extracted", 0, "order"], "PO-10410000000000"], [["practice", "extracted", 0, "order"], "PO-10410000000000"]], "key": null},
  {"name": "an order number of 18 characters", "base": "lesson", "changes": [[["expected", 0, "order"], "PO-104100000000000"], [["extracted", 0, "order"], "PO-104100000000000"], [["practice", "extracted", 0, "order"], "PO-104100000000000"]], "key": "expected"},
  {"name": "an order number of 18 characters where it was not read", "base": "lesson", "changes": [[["expected", 2, "order"], "PO-104700000000000"]], "key": "expected"},
  {"name": "a currency of one letter", "base": "lesson", "changes": [[["expected", 0, "currency"], "E"], [["extracted", 0, "currency"], "E"], [["practice", "extracted", 0, "currency"], "E"]], "key": null},
  {"name": "a currency written in small letters", "base": "lesson", "changes": [[["expected", 0, "currency"], "eur"], [["extracted", 0, "currency"], "eur"], [["practice", "extracted", 0, "currency"], "eur"]], "key": null},
  {"name": "an expected record with a field named __proto__", "base": null, "input": {"fields": ["vendor", "date", "total", "currency", "order"], "expected": [{"vendor": "Northwind", "date": "2026-03-02", "total": "1200.00", "currency": "EUR", "order": "PO-1041"}, {"vendor": "Lumen Labs", "date": "2026-03-05", "total": "86.40", "currency": "USD", "order": "PO-1042"}, {"vendor": "Northwind", "date": "2026-03-09", "total": "430.00", "currency": "EUR", "order": "PO-1047"}, {"vendor": "Harbor Co", "date": "2026-03-12", "total": "59.90", "currency": "USD", "order": "PO-1050"}, {"vendor": "Lumen Labs", "date": "2026-03-16", "total": "2310.50", "currency": "USD", "order": "PO-1053"}, {"vendor": "Harbor Co", "date": "2026-03-20", "total": "745.00", "currency": "EUR", "order": "PO-1058", ["__proto__"]: "x"}], "extracted": [{"vendor": "Northwind", "date": "2026-02-03", "total": "1200.00", "currency": "EUR", "order": "PO-1041"}, {"vendor": "Lumen Labs", "date": "2026-05-03", "total": "86.40", "currency": "USD", "order": "PO-1042"}, {"vendor": "Northwind", "date": "2026-09-03", "total": "430.00", "currency": "EUR"}, {"vendor": "Harbor Co", "date": "2026-12-03", "total": "59.90", "currency": "USD", "order": "PO-1050", "terms": "net 30"}, {"vendor": "Lumen Labs", "date": "2026-03-16", "total": "2310.50", "currency": "USD"}, {"vendor": "Harbor Co", "date": "2026-03-20", "total": "754.00", "currency": "EUR", "order": "PO-1058"}], "practice": {"extracted": [{"vendor": "Northwind", "date": "2026-02-03", "total": "1,200.00", "currency": "EUR", "order": "PO-1041"}, {"vendor": "Lumen Labs", "date": "2026-05-03", "total": "86.4", "currency": "USD", "order": "PO-1042"}, {"vendor": "Northwind", "date": "2026-09-03", "total": "430.00", "currency": "EUR"}, {"vendor": "Harbor Co", "date": "2026-12-03", "total": "59.90", "currency": "USD", "order": "PO-1050", "terms": "net 30"}, {"vendor": "Lumen Labs", "date": "2026-03-16", "total": "2,310.50", "currency": "USD"}, {"vendor": "Harbor Co", "date": "2026-03-20", "total": "754.00", "currency": "EUR", "order": "PO-1058"}]}}, "key": "expected"},
  {"name": "the November batch with a vendor of 18 characters", "base": "november", "changes": [[["expected", 2, "vendor"], "Slate Works Studio"], [["extracted", 2, "vendor"], "Slate Works Studio"], [["practice", "extracted", 2, "vendor"], "Slate Works Studio"]], "key": "expected"},
  {"name": "February 29 in a leap year", "base": "lesson", "changes": [[["expected", 4, "date"], "2028-02-29"], [["extracted", 4, "date"], "2028-02-29"], [["practice", "extracted", 4, "date"], "2028-02-29"]], "key": null},
  {"name": "February 29 in a year that is no leap year", "base": "lesson", "changes": [[["expected", 4, "date"], "2026-02-29"], [["extracted", 4, "date"], "2026-02-29"], [["practice", "extracted", 4, "date"], "2026-02-29"]], "key": "date"},
  {"name": "February 29 in 2000", "base": "lesson", "changes": [[["expected", 4, "date"], "2000-02-29"], [["extracted", 4, "date"], "2000-02-29"], [["practice", "extracted", 4, "date"], "2000-02-29"]], "key": null},
  {"name": "February 29 in 2100", "base": "lesson", "changes": [[["expected", 4, "date"], "2100-02-29"], [["extracted", 4, "date"], "2100-02-29"], [["practice", "extracted", 4, "date"], "2100-02-29"]], "key": "date"},
  {"name": "April 31", "base": "lesson", "changes": [[["expected", 4, "date"], "2026-04-31"], [["extracted", 4, "date"], "2026-04-31"], [["practice", "extracted", 4, "date"], "2026-04-31"]], "key": "date"},
  {"name": "March 31", "base": "lesson", "changes": [[["expected", 4, "date"], "2026-03-31"], [["extracted", 4, "date"], "2026-03-31"], [["practice", "extracted", 4, "date"], "2026-03-31"]], "key": null},
  {"name": "a month 13", "base": "lesson", "changes": [[["expected", 5, "date"], "2026-13-20"], [["extracted", 5, "date"], "2026-13-20"], [["practice", "extracted", 5, "date"], "2026-13-20"]], "key": "date"},
  {"name": "a month 00", "base": "lesson", "changes": [[["expected", 5, "date"], "2026-00-20"], [["extracted", 5, "date"], "2026-00-20"], [["practice", "extracted", 5, "date"], "2026-00-20"]], "key": "date"},
  {"name": "a day 00", "base": "lesson", "changes": [[["expected", 5, "date"], "2026-03-00"], [["extracted", 5, "date"], "2026-00-03"], [["practice", "extracted", 5, "date"], "2026-00-03"]], "key": "date"},
  {"name": "a date written with slashes", "base": "lesson", "changes": [[["expected", 4, "date"], "2026/03/16"], [["extracted", 4, "date"], "2026/03/16"], [["practice", "extracted", 4, "date"], "2026/03/16"]], "key": "date"},
  {"name": "a date whose day is its month", "base": "lesson", "changes": [[["expected", 0, "date"], "2026-03-03"], [["extracted", 0, "date"], "2026-03-03"], [["practice", "extracted", 0, "date"], "2026-03-03"]], "key": "date"},
  {"name": "a date whose day is its month, in July", "base": "july", "changes": [[["expected", 5, "date"], "2026-07-07"], [["extracted", 5, "date"], "2026-07-07"], [["practice", "extracted", 5, "date"], "2026-07-07"]], "key": "date"},
  {"name": "a date with a time", "base": "lesson", "changes": [[["expected", 4, "date"], "2026-03-16T10:00"], [["extracted", 4, "date"], "2026-03-16T10:00"], [["practice", "extracted", 4, "date"], "2026-03-16T10:00"]], "key": "date"},
  {"name": "a date whose year has five digits", "base": "lesson", "changes": [[["expected", 4, "date"], "20260-03-16"], [["extracted", 4, "date"], "20260-03-16"], [["practice", "extracted", 4, "date"], "20260-03-16"]], "key": "date"},
  {"name": "a date of the year 0001", "base": "lesson", "changes": [[["expected", 4, "date"], "0001-03-16"], [["extracted", 4, "date"], "0001-03-16"], [["practice", "extracted", 4, "date"], "0001-03-16"]], "key": null},
  {"name": "a date with a day of one digit", "base": "lesson", "changes": [[["expected", 0, "date"], "2026-03-9"], [["extracted", 0, "date"], "2026-9-03"], [["practice", "extracted", 0, "date"], "2026-9-03"]], "key": "date"},
  {"name": "a date written in Arabic-Indic digits", "base": "lesson", "changes": [[["expected", 4, "date"], "٢٠٢٦-٠٣-١٦"], [["extracted", 4, "date"], "٢٠٢٦-٠٣-١٦"], [["practice", "extracted", 4, "date"], "٢٠٢٦-٠٣-١٦"]], "key": "expected"},
  {"name": "a date whose day is 12, the last that could be a month", "base": "lesson", "changes": [[["expected", 4, "date"], "2026-03-11"], [["extracted", 4, "date"], "2026-11-03"], [["practice", "extracted", 4, "date"], "2026-11-03"]], "key": null},
  {"name": "a date whose day is 13, the first that could not be a month", "base": "lesson", "changes": [[["expected", 3, "date"], "2026-03-13"], [["extracted", 3, "date"], "2026-03-13"], [["practice", "extracted", 3, "date"], "2026-03-13"]], "key": null},
  {"name": "an expected total without its cents", "base": "lesson", "changes": [[["expected", 0, "total"], "1200"]], "key": "total"},
  {"name": "an expected total with one decimal", "base": "lesson", "changes": [[["expected", 1, "total"], "86.4"]], "key": "total"},
  {"name": "an expected total with a comma", "base": "lesson", "changes": [[["expected", 0, "total"], "1,200.00"]], "key": "total"},
  {"name": "an expected total of seven digits", "base": "lesson", "changes": [[["expected", 4, "total"], "1234567.00"], [["extracted", 4, "total"], "1234567.00"], [["practice", "extracted", 4, "total"], "1,234,567.00"]], "key": null},
  {"name": "an expected total of eight digits", "base": "lesson", "changes": [[["expected", 4, "total"], "12345678.00"], [["extracted", 4, "total"], "12345678.00"], [["practice", "extracted", 4, "total"], "12,345,678.00"]], "key": "total"},
  {"name": "an expected total of 0.00", "base": "lesson", "changes": [[["expected", 2, "total"], "0.00"], [["extracted", 2, "total"], "0.00"], [["practice", "extracted", 2, "total"], "0.00"]], "key": null},
  {"name": "an expected total with a zero in front", "base": "lesson", "changes": [[["expected", 2, "total"], "0430.00"]], "key": "total"},
  {"name": "a negative expected total", "base": "lesson", "changes": [[["expected", 3, "total"], "-59.90"]], "key": "total"},
  {"name": "an expected total with a space at its end", "base": "lesson", "changes": [[["expected", 3, "total"], "59.90 "]], "key": "expected"},
  {"name": "an expected total with three decimals", "base": "lesson", "changes": [[["expected", 3, "total"], "59.900"]], "key": "total"},
  {"name": "an extracted record that is a list", "base": "lesson", "changes": [[["extracted", 0], ["Northwind", "2026-02-03", "1200.00", "EUR", "PO-1041"]]], "key": "extracted"},
  {"name": "an extracted record that is null", "base": "lesson", "changes": [[["extracted", 1], null]], "key": "extracted"},
  {"name": "an extracted total that is a number", "base": "lesson", "changes": [[["extracted", 0, "total"], 1200]], "key": "extracted"},
  {"name": "a field nobody expects whose value is a number", "base": "lesson", "changes": [[["extracted", 3, "terms"], 30]], "key": "extracted"},
  {"name": "a field nobody expects whose value is null", "base": "lesson", "changes": [[["extracted", 3, "terms"], null], [["practice", "extracted", 3, "terms"], null]], "key": "extracted"},
  {"name": "an extracted record with no fields", "base": "lesson", "changes": [[["extracted", 0], {}], [["practice", "extracted", 0], {}]], "key": "kept"},
  {"name": "a practice without its records", "base": "lesson", "changes": [[["practice"], {}]], "key": "practice"},
  {"name": "a practice of five records", "base": "lesson", "changes": [[["practice"], {"extracted": [{"vendor": "Northwind", "date": "2026-02-03", "total": "1,200.00", "currency": "EUR", "order": "PO-1041"}, {"vendor": "Lumen Labs", "date": "2026-05-03", "total": "86.4", "currency": "USD", "order": "PO-1042"}, {"vendor": "Northwind", "date": "2026-09-03", "total": "430.00", "currency": "EUR"}, {"vendor": "Harbor Co", "date": "2026-12-03", "total": "59.90", "currency": "USD", "order": "PO-1050", "terms": "net 30"}, {"vendor": "Lumen Labs", "date": "2026-03-16", "total": "2,310.50", "currency": "USD"}]}]], "key": "practice"},
  {"name": "a practice that is a list", "base": "lesson", "changes": [[["practice"], [{"vendor": "Northwind", "date": "2026-02-03", "total": "1,200.00", "currency": "EUR", "order": "PO-1041"}, {"vendor": "Lumen Labs", "date": "2026-05-03", "total": "86.4", "currency": "USD", "order": "PO-1042"}, {"vendor": "Northwind", "date": "2026-09-03", "total": "430.00", "currency": "EUR"}, {"vendor": "Harbor Co", "date": "2026-12-03", "total": "59.90", "currency": "USD", "order": "PO-1050", "terms": "net 30"}, {"vendor": "Lumen Labs", "date": "2026-03-16", "total": "2,310.50", "currency": "USD"}, {"vendor": "Harbor Co", "date": "2026-03-20", "total": "754.00", "currency": "EUR", "order": "PO-1058"}]]], "key": "practice"},
  {"name": "a practice with a second field", "base": "lesson", "changes": [[["practice"], {"extracted": [{"vendor": "Northwind", "date": "2026-02-03", "total": "1,200.00", "currency": "EUR", "order": "PO-1041"}, {"vendor": "Lumen Labs", "date": "2026-05-03", "total": "86.4", "currency": "USD", "order": "PO-1042"}, {"vendor": "Northwind", "date": "2026-09-03", "total": "430.00", "currency": "EUR"}, {"vendor": "Harbor Co", "date": "2026-12-03", "total": "59.90", "currency": "USD", "order": "PO-1050", "terms": "net 30"}, {"vendor": "Lumen Labs", "date": "2026-03-16", "total": "2,310.50", "currency": "USD"}, {"vendor": "Harbor Co", "date": "2026-03-20", "total": "754.00", "currency": "EUR", "order": "PO-1058"}], "note": "totals as numbers"}]], "key": "practice"},
  {"name": "a practice that is null", "base": "lesson", "changes": [[["practice"], null]], "key": "practice"},
  {"name": "a practice record without its field that nobody expects", "base": "lesson", "changes": [[["practice", "extracted", 3, "terms"], "@gone@"]], "key": "copies"},
  {"name": "a practice record with another vendor", "base": "lesson", "changes": [[["practice", "extracted", 0, "vendor"], "Northwind Ltd"]], "key": "copies"},
  {"name": "a practice record with its order number where it was not read", "base": "lesson", "changes": [[["practice", "extracted", 2, "order"], "PO-1047"]], "key": "copies"},
  {"name": "a practice total that is a number", "base": "lesson", "changes": [[["practice", "extracted", 0, "total"], 1200]], "key": "copies"},
  {"name": "a practice record that is a list", "base": "lesson", "changes": [[["practice", "extracted", 2], ["Northwind", "2026-09-03", "430.00", "EUR"]]], "key": "copies"},
  {"name": "a practice record with its fields in another order", "base": "lesson", "changes": [[["practice", "extracted", 0], {"order": "PO-1041", "currency": "EUR", "total": "1,200.00", "date": "2026-02-03", "vendor": "Northwind"}]], "key": null},
  {"name": "a practice record of July with another note", "base": "july", "changes": [[["practice", "extracted", 1, "notes"], "urgent"]], "key": "copies"},
  {"name": "a vendor read wrong", "base": "lesson", "changes": [[["extracted", 1, "vendor"], "Lumen Lab"], [["practice", "extracted", 1, "vendor"], "Lumen Lab"]], "key": "kept"},
  {"name": "a currency read wrong", "base": "lesson", "changes": [[["extracted", 4, "currency"], "EUR"], [["practice", "extracted", 4, "currency"], "EUR"]], "key": "kept"},
  {"name": "a vendor not read", "base": "lesson", "changes": [[["extracted", 0, "vendor"], "@gone@"], [["practice", "extracted", 0, "vendor"], "@gone@"]], "key": "kept"},
  {"name": "a currency not read", "base": "lesson", "changes": [[["extracted", 5, "currency"], "@gone@"], [["practice", "extracted", 5, "currency"], "@gone@"]], "key": "kept"},
  {"name": "a vendor read in small letters", "base": "lesson", "changes": [[["extracted", 3, "vendor"], "harbor co"], [["practice", "extracted", 3, "vendor"], "harbor co"]], "key": "kept"},
  {"name": "a currency of November read wrong", "base": "november", "changes": [[["extracted", 2, "currency"], "GBP"], [["practice", "extracted", 2, "currency"], "GBP"]], "key": "kept"},
  {"name": "a date read right though its day could be read as a month", "base": "lesson", "changes": [[["extracted", 0, "date"], "2026-03-02"], [["practice", "extracted", 0, "date"], "2026-03-02"]], "key": "dates"},
  {"name": "a date read the other way round though its day could not be a month", "base": "lesson", "changes": [[["extracted", 4, "date"], "2026-16-03"], [["practice", "extracted", 4, "date"], "2026-16-03"]], "key": "dates"},
  {"name": "a date not read", "base": "lesson", "changes": [[["extracted", 0, "date"], "@gone@"], [["practice", "extracted", 0, "date"], "@gone@"]], "key": "dates"},
  {"name": "a date read with another year", "base": "lesson", "changes": [[["extracted", 4, "date"], "2025-03-16"], [["practice", "extracted", 4, "date"], "2025-03-16"]], "key": "dates"},
  {"name": "a date whose day is 12 read as it is", "base": "lesson", "changes": [[["extracted", 3, "date"], "2026-03-12"], [["practice", "extracted", 3, "date"], "2026-03-12"]], "key": "dates"},
  {"name": "a date whose day is 13 read the other way round", "base": "lesson", "changes": [[["expected", 4, "date"], "2026-03-13"], [["extracted", 4, "date"], "2026-13-03"], [["practice", "extracted", 4, "date"], "2026-13-03"]], "key": "dates"},
  {"name": "a date of November read right though its day could be read as a month", "base": "november", "changes": [[["extracted", 1, "date"], "2026-11-09"], [["practice", "extracted", 1, "date"], "2026-11-09"]], "key": "dates"},
  {"name": "a date of July read wrong though its day could not be a month", "base": "july", "changes": [[["extracted", 5, "date"], "2026-21-07"], [["practice", "extracted", 5, "date"], "2026-21-07"]], "key": "dates"},
  {"name": "an extracted total not read", "base": "lesson", "changes": [[["extracted", 5, "total"], "@gone@"], [["practice", "extracted", 5, "total"], "@gone@"]], "key": "totals"},
  {"name": "an extracted total written with a comma", "base": "lesson", "changes": [[["extracted", 0, "total"], "1,200.00"], [["practice", "extracted", 0, "total"], "1,200.00"]], "key": "totals"},
  {"name": "an extracted total with one decimal", "base": "lesson", "changes": [[["extracted", 1, "total"], "86.4"], [["practice", "extracted", 1, "total"], "86.4"]], "key": "totals"},
  {"name": "an extracted total of eight digits", "base": "lesson", "changes": [[["extracted", 5, "total"], "75400000.00"], [["practice", "extracted", 5, "total"], "75400000.00"]], "key": "totals"},
  {"name": "an extracted total with a letter O for a zero", "base": "lesson", "changes": [[["extracted", 5, "total"], "754.0O"], [["practice", "extracted", 5, "total"], "754.0O"]], "key": "totals"},
  {"name": "an extracted total of another amount, written in the practice another way", "base": "lesson", "changes": [[["extracted", 1, "total"], "68.40"], [["practice", "extracted", 1, "total"], "68.4"]], "key": null},
  {"name": "an order number read wrong", "base": "lesson", "changes": [[["extracted", 0, "order"], "PO-1014"], [["practice", "extracted", 0, "order"], "PO-1014"]], "key": "orders"},
  {"name": "an order number read with a space", "base": "lesson", "changes": [[["extracted", 1, "order"], "PO-1042 "], [["practice", "extracted", 1, "order"], "PO-1042 "]], "key": "orders"},
  {"name": "an order number not read in a record that had it", "base": "lesson", "changes": [[["extracted", 0, "order"], "@gone@"], [["practice", "extracted", 0, "order"], "@gone@"]], "key": null},
  {"name": "an order number of July read wrong", "base": "july", "changes": [[["extracted", 1, "order"], "PO-3350"], [["practice", "extracted", 1, "order"], "PO-3350"]], "key": "orders"},
  {"name": "no field that nobody expects", "base": "lesson", "changes": [[["extracted", 3, "terms"], "@gone@"], [["practice", "extracted", 3, "terms"], "@gone@"]], "key": "madeup"},
  {"name": "two fields that nobody expects, in one record", "base": "lesson", "changes": [[["extracted", 3, "note"], "paid"], [["practice", "extracted", 3, "note"], "paid"]], "key": "madeup"},
  {"name": "two fields that nobody expects, in two records", "base": "lesson", "changes": [[["extracted", 0, "note"], "paid"], [["practice", "extracted", 0, "note"], "paid"]], "key": "madeup"},
  {"name": "a field that nobody expects named in 10 letters", "base": "lesson", "changes": [[["extracted", 3, "terms"], "@gone@"], [["practice", "extracted", 3, "terms"], "@gone@"], [["extracted", 3, "conditions"], "net 30"], [["practice", "extracted", 3, "conditions"], "net 30"]], "key": null},
  {"name": "a field that nobody expects named in 11 letters", "base": "lesson", "changes": [[["extracted", 3, "terms"], "@gone@"], [["practice", "extracted", 3, "terms"], "@gone@"], [["extracted", 3, "paymentterm"], "net 30"], [["practice", "extracted", 3, "paymentterm"], "net 30"]], "key": "madeup"},
  {"name": "a field that nobody expects named in one letter", "base": "lesson", "changes": [[["extracted", 3, "terms"], "@gone@"], [["practice", "extracted", 3, "terms"], "@gone@"], [["extracted", 3, "t"], "net 30"], [["practice", "extracted", 3, "t"], "net 30"]], "key": null},
  {"name": "a field that nobody expects named with a capital letter", "base": "lesson", "changes": [[["extracted", 3, "terms"], "@gone@"], [["practice", "extracted", 3, "terms"], "@gone@"], [["extracted", 3, "Terms"], "net 30"], [["practice", "extracted", 3, "Terms"], "net 30"]], "key": "madeup"},
  {"name": "a field that nobody expects named with an underscore", "base": "lesson", "changes": [[["extracted", 3, "terms"], "@gone@"], [["practice", "extracted", 3, "terms"], "@gone@"], [["extracted", 3, "due_date"], "2026-04-11"], [["practice", "extracted", 3, "due_date"], "2026-04-11"]], "key": "madeup"},
  {"name": "a field that nobody expects named with a digit", "base": "lesson", "changes": [[["extracted", 3, "terms"], "@gone@"], [["practice", "extracted", 3, "terms"], "@gone@"], [["extracted", 3, "terms2"], "net 30"], [["practice", "extracted", 3, "terms2"], "net 30"]], "key": "madeup"},
  {"name": "a field that nobody expects named with an accent", "base": "lesson", "changes": [[["extracted", 3, "terms"], "@gone@"], [["practice", "extracted", 3, "terms"], "@gone@"], [["extracted", 3, "délai"], "30"], [["practice", "extracted", 3, "délai"], "30"]], "key": "madeup"},
  {"name": "a field that nobody expects named __proto__", "base": null, "input": {"fields": ["vendor", "date", "total", "currency", "order"], "expected": [{"vendor": "Northwind", "date": "2026-03-02", "total": "1200.00", "currency": "EUR", "order": "PO-1041"}, {"vendor": "Lumen Labs", "date": "2026-03-05", "total": "86.40", "currency": "USD", "order": "PO-1042"}, {"vendor": "Northwind", "date": "2026-03-09", "total": "430.00", "currency": "EUR", "order": "PO-1047"}, {"vendor": "Harbor Co", "date": "2026-03-12", "total": "59.90", "currency": "USD", "order": "PO-1050"}, {"vendor": "Lumen Labs", "date": "2026-03-16", "total": "2310.50", "currency": "USD", "order": "PO-1053"}, {"vendor": "Harbor Co", "date": "2026-03-20", "total": "745.00", "currency": "EUR", "order": "PO-1058"}], "extracted": [{"vendor": "Northwind", "date": "2026-02-03", "total": "1200.00", "currency": "EUR", "order": "PO-1041"}, {"vendor": "Lumen Labs", "date": "2026-05-03", "total": "86.40", "currency": "USD", "order": "PO-1042"}, {"vendor": "Northwind", "date": "2026-09-03", "total": "430.00", "currency": "EUR"}, {"vendor": "Harbor Co", "date": "2026-12-03", "total": "59.90", "currency": "USD", "order": "PO-1050", ["__proto__"]: "net 30"}, {"vendor": "Lumen Labs", "date": "2026-03-16", "total": "2310.50", "currency": "USD"}, {"vendor": "Harbor Co", "date": "2026-03-20", "total": "754.00", "currency": "EUR", "order": "PO-1058"}], "practice": {"extracted": [{"vendor": "Northwind", "date": "2026-02-03", "total": "1,200.00", "currency": "EUR", "order": "PO-1041"}, {"vendor": "Lumen Labs", "date": "2026-05-03", "total": "86.4", "currency": "USD", "order": "PO-1042"}, {"vendor": "Northwind", "date": "2026-09-03", "total": "430.00", "currency": "EUR"}, {"vendor": "Harbor Co", "date": "2026-12-03", "total": "59.90", "currency": "USD", "order": "PO-1050", ["__proto__"]: "net 30"}, {"vendor": "Lumen Labs", "date": "2026-03-16", "total": "2,310.50", "currency": "USD"}, {"vendor": "Harbor Co", "date": "2026-03-20", "total": "754.00", "currency": "EUR", "order": "PO-1058"}]}}, "key": "madeup"},
  {"name": "the field that nobody expects of July, in a second record too", "base": "july", "changes": [[["extracted", 4, "notes"], "rush"], [["practice", "extracted", 4, "notes"], "rush"]], "key": "madeup"},
  {"name": "a practice total of another amount", "base": "lesson", "changes": [[["practice", "extracted", 0, "total"], "1,300.00"]], "key": "rewritten"},
  {"name": "a practice total with a space between the thousands", "base": "lesson", "changes": [[["practice", "extracted", 0, "total"], "1 200.00"]], "key": "rewritten"},
  {"name": "a practice total with a comma in the wrong place", "base": "lesson", "changes": [[["practice", "extracted", 0, "total"], "12,00.00"]], "key": "rewritten"},
  {"name": "a practice total of three decimals", "base": "lesson", "changes": [[["practice", "extracted", 0, "total"], "1200.000"]], "key": "rewritten"},
  {"name": "a practice total with a currency sign", "base": "lesson", "changes": [[["practice", "extracted", 0, "total"], "$1200.00"]], "key": "rewritten"},
  {"name": "a practice total written with a point between the thousands and a comma before the cents", "base": "lesson", "changes": [[["practice", "extracted", 0, "total"], "1.200,00"]], "key": "rewritten"},
  {"name": "a practice total without its cents", "base": "lesson", "changes": [[["practice", "extracted", 0, "total"], "1,200"]], "key": null},
  {"name": "a practice total without its point", "base": "lesson", "changes": [[["practice", "extracted", 0, "total"], "1200"]], "key": null},
  {"name": "a practice total with a zero in front", "base": "lesson", "changes": [[["practice", "extracted", 0, "total"], "01200.00"]], "key": "rewritten"},
  {"name": "a practice total that ends in a point", "base": "lesson", "changes": [[["practice", "extracted", 0, "total"], "1200."]], "key": "rewritten"},
  {"name": "a practice total written with an exponent", "base": "lesson", "changes": [[["practice", "extracted", 0, "total"], "1.2e3"]], "key": "rewritten"},
  {"name": "a practice total with an underscore between the thousands", "base": "lesson", "changes": [[["practice", "extracted", 0, "total"], "1_200.00"]], "key": "rewritten"},
  {"name": "a practice total that is nan", "base": "lesson", "changes": [[["practice", "extracted", 0, "total"], "nan"]], "key": "rewritten"},
  {"name": "a practice total with a comma after four digits, the same amount", "base": "lesson", "changes": [[["expected", 0, "total"], "1200000.00"], [["extracted", 0, "total"], "1200000.00"], [["practice", "extracted", 0, "total"], "1200,000.00"]], "key": "rewritten"},
  {"name": "a practice total with a group of four digits, the same amount", "base": "lesson", "changes": [[["expected", 0, "total"], "12000.00"], [["extracted", 0, "total"], "12000.00"], [["practice", "extracted", 0, "total"], "1,2000.00"]], "key": "rewritten"},
  {"name": "a practice total written in Arabic-Indic digits", "base": "lesson", "changes": [[["practice", "extracted", 0, "total"], "١٢٠٠"]], "key": "rewritten"},
  {"name": "a wrong total written another way, the same amount", "base": "lesson", "changes": [[["practice", "extracted", 5, "total"], "754"]], "key": null},
  {"name": "a practice total of 0 for 0.00", "base": "lesson", "changes": [[["expected", 2, "total"], "0.00"], [["extracted", 2, "total"], "0.00"], [["practice", "extracted", 2, "total"], "0"]], "key": null},
  {"name": "a practice total of .5 for 0.50", "base": "lesson", "changes": [[["expected", 2, "total"], "0.50"], [["extracted", 2, "total"], "0.50"], [["practice", "extracted", 2, "total"], ".5"]], "key": "rewritten"},
  {"name": "a practice total of July of another amount", "base": "july", "changes": [[["practice", "extracted", 3, "total"], "415.06"]], "key": "rewritten"},
  {"name": "one wrong date", "base": "lesson", "changes": [[["expected", 1, "date"], "2026-03-15"], [["extracted", 1, "date"], "2026-03-15"], [["practice", "extracted", 1, "date"], "2026-03-15"], [["expected", 2, "date"], "2026-03-18"], [["extracted", 2, "date"], "2026-03-18"], [["practice", "extracted", 2, "date"], "2026-03-18"], [["expected", 3, "date"], "2026-03-22"], [["extracted", 3, "date"], "2026-03-22"], [["practice", "extracted", 3, "date"], "2026-03-22"]], "key": "counts"},
  {"name": "two wrong dates", "base": "lesson", "changes": [[["expected", 2, "date"], "2026-03-18"], [["extracted", 2, "date"], "2026-03-18"], [["practice", "extracted", 2, "date"], "2026-03-18"], [["expected", 3, "date"], "2026-03-22"], [["extracted", 3, "date"], "2026-03-22"], [["practice", "extracted", 3, "date"], "2026-03-22"]], "key": null},
  {"name": "no wrong date", "base": "lesson", "changes": [[["expected", 0, "date"], "2026-03-14"], [["extracted", 0, "date"], "2026-03-14"], [["practice", "extracted", 0, "date"], "2026-03-14"], [["expected", 1, "date"], "2026-03-15"], [["extracted", 1, "date"], "2026-03-15"], [["practice", "extracted", 1, "date"], "2026-03-15"], [["expected", 2, "date"], "2026-03-18"], [["extracted", 2, "date"], "2026-03-18"], [["practice", "extracted", 2, "date"], "2026-03-18"], [["expected", 3, "date"], "2026-03-22"], [["extracted", 3, "date"], "2026-03-22"], [["practice", "extracted", 3, "date"], "2026-03-22"]], "key": "counts"},
  {"name": "one missing order number", "base": "lesson", "changes": [[["extracted", 4, "order"], "PO-1053"], [["practice", "extracted", 4, "order"], "PO-1053"]], "key": "counts"},
  {"name": "no wrong total", "base": "lesson", "changes": [[["extracted", 5, "total"], "745.00"], [["practice", "extracted", 5, "total"], "745.00"]], "key": "counts"},
  {"name": "the November batch with its wrong total read right", "base": "november", "changes": [[["extracted", 3, "total"], "2208.75"], [["practice", "extracted", 3, "total"], "2208.75"]], "key": "counts"},
  {"name": "the July batch with one order number missing", "base": "july", "changes": [[["extracted", 0, "order"], "PO-3302"], [["practice", "extracted", 0, "order"], "PO-3302"], [["extracted", 3, "order"], "PO-3318"], [["practice", "extracted", 3, "order"], "PO-3318"]], "key": "counts"},
  {"name": "the November batch with one wrong date", "base": "november", "changes": [[["expected", 1, "date"], "2026-11-19"], [["extracted", 1, "date"], "2026-11-19"], [["practice", "extracted", 1, "date"], "2026-11-19"]], "key": "counts"},
  {"name": "one total written another way", "base": "lesson", "changes": [[["practice", "extracted", 1, "total"], "86.40"], [["practice", "extracted", 4, "total"], "2310.50"]], "key": "written"},
  {"name": "no total written another way", "base": "lesson", "changes": [[["practice", "extracted", 0, "total"], "1200.00"], [["practice", "extracted", 1, "total"], "86.40"], [["practice", "extracted", 4, "total"], "2310.50"]], "key": "written"},
  {"name": "two totals written another way", "base": "lesson", "changes": [[["practice", "extracted", 4, "total"], "2310.50"]], "key": null},
  {"name": "a wrong total written another way, which does not count", "base": "lesson", "changes": [[["practice", "extracted", 1, "total"], "86.40"], [["practice", "extracted", 4, "total"], "2310.50"], [["practice", "extracted", 5, "total"], "754"]], "key": "written"},
  {"name": "the November batch with one total written another way", "base": "november", "changes": [[["practice", "extracted", 5, "total"], "12.50"]], "key": "written"},
  {"name": "two records match in every field", "base": "lesson", "changes": [[["extracted", 0, "order"], "@gone@"], [["practice", "extracted", 0, "order"], "@gone@"], [["extracted", 1, "total"], "68.40"], [["practice", "extracted", 1, "total"], "68.4"], [["extracted", 4, "order"], "PO-1053"], [["practice", "extracted", 4, "order"], "PO-1053"], [["extracted", 5, "total"], "745.00"], [["practice", "extracted", 5, "total"], "745.00"]], "key": null},
  {"name": "four records of November match in every field", "base": "november", "changes": [[["extracted", 0, "order"], "@gone@"], [["practice", "extracted", 0, "order"], "@gone@"], [["extracted", 0, "total"], "381.40"], [["practice", "extracted", 0, "total"], "381.40"], [["extracted", 1, "order"], "@gone@"], [["practice", "extracted", 1, "order"], "@gone@"], [["extracted", 1, "vat"], "20%"], [["practice", "extracted", 1, "vat"], "20%"], [["extracted", 3, "total"], "2208.75"], [["practice", "extracted", 3, "total"], "2208.75"], [["extracted", 4, "order"], "PO-2231"], [["practice", "extracted", 4, "order"], "PO-2231"], [["extracted", 5, "order"], "PO-2237"], [["practice", "extracted", 5, "order"], "PO-2237"], [["extracted", 5, "vat"], "@gone@"], [["practice", "extracted", 5, "vat"], "@gone@"], [["practice", "extracted", 0, "total"], "381.4"], [["practice", "extracted", 3, "total"], "2,208.75"]], "key": null},
  {"name": "the lesson's records with their fields in another order", "base": "lesson", "changes": [[["expected", 0], {"order": "PO-1041", "currency": "EUR", "total": "1200.00", "date": "2026-03-02", "vendor": "Northwind"}], [["expected", 1], {"order": "PO-1042", "currency": "USD", "total": "86.40", "date": "2026-03-05", "vendor": "Lumen Labs"}], [["expected", 2], {"order": "PO-1047", "currency": "EUR", "total": "430.00", "date": "2026-03-09", "vendor": "Northwind"}], [["expected", 3], {"order": "PO-1050", "currency": "USD", "total": "59.90", "date": "2026-03-12", "vendor": "Harbor Co"}], [["expected", 4], {"order": "PO-1053", "currency": "USD", "total": "2310.50", "date": "2026-03-16", "vendor": "Lumen Labs"}], [["expected", 5], {"order": "PO-1058", "currency": "EUR", "total": "745.00", "date": "2026-03-20", "vendor": "Harbor Co"}], [["extracted", 0], {"order": "PO-1041", "currency": "EUR", "total": "1200.00", "date": "2026-02-03", "vendor": "Northwind"}], [["extracted", 1], {"order": "PO-1042", "currency": "USD", "total": "86.40", "date": "2026-05-03", "vendor": "Lumen Labs"}], [["extracted", 2], {"currency": "EUR", "total": "430.00", "date": "2026-09-03", "vendor": "Northwind"}], [["extracted", 3], {"terms": "net 30", "order": "PO-1050", "currency": "USD", "total": "59.90", "date": "2026-12-03", "vendor": "Harbor Co"}], [["extracted", 4], {"currency": "USD", "total": "2310.50", "date": "2026-03-16", "vendor": "Lumen Labs"}], [["extracted", 5], {"order": "PO-1058", "currency": "EUR", "total": "754.00", "date": "2026-03-20", "vendor": "Harbor Co"}]], "key": null},
  {"name": "the made-up field of July in its last record", "base": "july", "changes": [[["extracted", 1, "notes"], "@gone@"], [["practice", "extracted", 1, "notes"], "@gone@"], [["extracted", 5, "notes"], "rush"], [["practice", "extracted", 5, "notes"], "rush"]], "key": null},
  {"name": "every value at its longest", "base": null, "input": {"fields": ["vendor", "date", "total", "currency", "order"], "expected": [{"vendor": "Northwind Traders", "date": "2026-03-02", "total": "1234567.89", "currency": "Euro of the union", "order": "PO-10410000000000"}, {"vendor": "Lumen Laboratorie", "date": "2026-03-05", "total": "9999999.99", "currency": "US dollar in cash", "order": "PO-10420000000000"}, {"vendor": "Northwind Traders", "date": "2026-03-09", "total": "4300000.00", "currency": "Euro of the union", "order": "PO-10470000000000"}, {"vendor": "Harbor Company Lt", "date": "2026-03-12", "total": "5990000.90", "currency": "US dollar in cash", "order": "PO-10500000000000"}, {"vendor": "Lumen Laboratorie", "date": "2026-03-16", "total": "2310000.50", "currency": "US dollar in cash", "order": "PO-10530000000000"}, {"vendor": "Harbor Company Lt", "date": "2026-03-20", "total": "7450000.00", "currency": "Euro of the union", "order": "PO-10580000000000"}], "extracted": [{"vendor": "Northwind Traders", "date": "2026-02-03", "total": "1234567.89", "currency": "Euro of the union", "order": "PO-10410000000000"}, {"vendor": "Lumen Laboratorie", "date": "2026-05-03", "total": "9999999.99", "currency": "US dollar in cash", "order": "PO-10420000000000"}, {"vendor": "Northwind Traders", "date": "2026-09-03", "total": "4300000.00", "currency": "Euro of the union"}, {"vendor": "Harbor Company Lt", "date": "2026-12-03", "total": "5990000.90", "currency": "US dollar in cash", "order": "PO-10500000000000", "conditions": "net 30"}, {"vendor": "Lumen Laboratorie", "date": "2026-03-16", "total": "2310000.50", "currency": "US dollar in cash"}, {"vendor": "Harbor Company Lt", "date": "2026-03-20", "total": "7540000.00", "currency": "Euro of the union", "order": "PO-10580000000000"}], "practice": {"extracted": [{"vendor": "Northwind Traders", "date": "2026-02-03", "total": "1,234,567.89", "currency": "Euro of the union", "order": "PO-10410000000000"}, {"vendor": "Lumen Laboratorie", "date": "2026-05-03", "total": "9,999,999.99", "currency": "US dollar in cash", "order": "PO-10420000000000"}, {"vendor": "Northwind Traders", "date": "2026-09-03", "total": "4,300,000", "currency": "Euro of the union"}, {"vendor": "Harbor Company Lt", "date": "2026-12-03", "total": "5,990,000.9", "currency": "US dollar in cash", "order": "PO-10500000000000", "conditions": "net 30"}, {"vendor": "Lumen Laboratorie", "date": "2026-03-16", "total": "2,310,000.50", "currency": "US dollar in cash"}, {"vendor": "Harbor Company Lt", "date": "2026-03-20", "total": "7,540,000.00", "currency": "Euro of the union", "order": "PO-10580000000000"}]}}, "key": null},
];
const BASES = { lesson: data, november: ALTERNATES[0], july: ALTERNATES[1] };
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
  "an input without its practice": "the input holds exactly fields, expected, extracted and practice",
  "an input with a fifth field, the list of vendors": "the input holds exactly fields, expected, extracted and practice",
  "an input that is a list": "the input holds exactly fields, expected, extracted and practice",
  "an input that is null": "the input holds exactly fields, expected, extracted and practice",
  "an input with a fifth field named __proto__": "the input holds exactly fields, expected, extracted and practice",
  "the fields in another order": "the fields are [\"date\",\"vendor\",\"total\",\"currency\",\"order\"]: vendor, date, total, currency, order, in this order, as the heads of the columns name them and the captions name the date, the order number and the total",
  "a sixth field, the due date": "the fields are [\"vendor\",\"date\",\"total\",\"currency\",\"order\",\"due\"]: vendor, date, total, currency, order, in this order, as the heads of the columns name them and the captions name the date, the order number and the total",
  "four fields": "the fields are [\"vendor\",\"date\",\"total\",\"currency\"]: vendor, date, total, currency, order, in this order, as the heads of the columns name them and the captions name the date, the order number and the total",
  "the fields as one text": "the fields are \"vendor,date,total,currency,order\": vendor, date, total, currency, order, in this order, as the heads of the columns name them and the captions name the date, the order number and the total",
  "a field written with a capital letter": "the fields are [\"Vendor\",\"date\",\"total\",\"currency\",\"order\"]: vendor, date, total, currency, order, in this order, as the heads of the columns name them and the captions name the date, the order number and the total",
  "the fields as an object": "the fields are {\"vendor\":1,\"date\":2,\"total\":3,\"currency\":4,\"order\":5}: vendor, date, total, currency, order, in this order, as the heads of the columns name them and the captions name the date, the order number and the total",
  "the fields as an object with the places and the length of a list": "the fields are {\"0\":\"vendor\",\"1\":\"date\",\"2\":\"total\",\"3\":\"currency\",\"4\":\"order\",\"length\":5}: vendor, date, total, currency, order, in this order, as the heads of the columns name them and the captions name the date, the order number and the total",
  "the fields of the July batch in another order": "the fields are [\"vendor\",\"date\",\"currency\",\"total\",\"order\"]: vendor, date, total, currency, order, in this order, as the heads of the columns name them and the captions name the date, the order number and the total",
  "five expected records": "the expected records are a list of 5: a list of 6, as the title counts six invoices",
  "seven extracted records": "the extracted records are a list of 7: a list of 6, as the title counts six invoices",
  "expected records that are an object": "the expected records are {\"1\":{\"vendor\":\"Northwind\",\"date\":\"2026-03-02\",\"total\":\"1200.00\",\"currency\":\"EUR\",\"order\":\"PO-1041\"}}: a list of 6, as the title counts six invoices",
  "extracted records that are null": "the extracted records are null: a list of 6, as the title counts six invoices",
  "no records at all": "the expected records are a list of 0: a list of 6, as the title counts six invoices",
  "the November batch with five extracted records": "the extracted records are a list of 5: a list of 6, as the title counts six invoices",
  "an expected record without its order number": "expected record 1 is {\"vendor\":\"Northwind\",\"date\":\"2026-03-02\",\"total\":\"1200.00\",\"currency\":\"EUR\"}: the five fields and no other, each printable ASCII in 1 to 17 characters with no space at either end, as the figure writes a value 8 px into a cell 120 px wide, 6.3 px a character",
  "an expected record with a sixth field": "expected record 2 is {\"vendor\":\"Lumen Labs\",\"date\":\"2026-03-05\",\"total\":\"86.40\",\"currency\":\"USD\",\"order\":\"PO-1042\",\"terms\":\"net 30\"}: the five fields and no other, each printable ASCII in 1 to 17 characters with no space at either end, as the figure writes a value 8 px into a cell 120 px wide, 6.3 px a character",
  "an expected record that is a list": "expected record 1 is [\"Northwind\",\"2026-03-02\",\"1200.00\",\"EUR\",\"PO-1041\"]: the five fields and no other, each printable ASCII in 1 to 17 characters with no space at either end, as the figure writes a value 8 px into a cell 120 px wide, 6.3 px a character",
  "an expected record that is null": "expected record 6 is null: the five fields and no other, each printable ASCII in 1 to 17 characters with no space at either end, as the figure writes a value 8 px into a cell 120 px wide, 6.3 px a character",
  "an expected total that is a number": "expected record 1 is {\"vendor\":\"Northwind\",\"date\":\"2026-03-02\",\"total\":1200,\"currency\":\"EUR\",\"order\":\"PO-1041\"}: the five fields and no other, each printable ASCII in 1 to 17 characters with no space at either end, as the figure writes a value 8 px into a cell 120 px wide, 6.3 px a character",
  "a vendor of 18 characters": "expected record 1 is {\"vendor\":\"Northwind Tradings\",\"date\":\"2026-03-02\",\"total\":\"1200.00\",\"currency\":\"EUR\",\"order\":\"PO-1041\"}: the five fields and no other, each printable ASCII in 1 to 17 characters with no space at either end, as the figure writes a value 8 px into a cell 120 px wide, 6.3 px a character",
  "a vendor with a space at its end": "expected record 2 is {\"vendor\":\"Lumen Labs \",\"date\":\"2026-03-05\",\"total\":\"86.40\",\"currency\":\"USD\",\"order\":\"PO-1042\"}: the five fields and no other, each printable ASCII in 1 to 17 characters with no space at either end, as the figure writes a value 8 px into a cell 120 px wide, 6.3 px a character",
  "a vendor with a space at its start": "expected record 2 is {\"vendor\":\" Lumen Labs\",\"date\":\"2026-03-05\",\"total\":\"86.40\",\"currency\":\"USD\",\"order\":\"PO-1042\"}: the five fields and no other, each printable ASCII in 1 to 17 characters with no space at either end, as the figure writes a value 8 px into a cell 120 px wide, 6.3 px a character",
  "an empty vendor": "expected record 2 is {\"vendor\":\"\",\"date\":\"2026-03-05\",\"total\":\"86.40\",\"currency\":\"USD\",\"order\":\"PO-1042\"}: the five fields and no other, each printable ASCII in 1 to 17 characters with no space at either end, as the figure writes a value 8 px into a cell 120 px wide, 6.3 px a character",
  "a vendor with an accent": "expected record 2 is {\"vendor\":\"Café Nord\",\"date\":\"2026-03-05\",\"total\":\"86.40\",\"currency\":\"USD\",\"order\":\"PO-1042\"}: the five fields and no other, each printable ASCII in 1 to 17 characters with no space at either end, as the figure writes a value 8 px into a cell 120 px wide, 6.3 px a character",
  "a vendor with a tab": "expected record 2 is {\"vendor\":\"Lumen\\tLabs\",\"date\":\"2026-03-05\",\"total\":\"86.40\",\"currency\":\"USD\",\"order\":\"PO-1042\"}: the five fields and no other, each printable ASCII in 1 to 17 characters with no space at either end, as the figure writes a value 8 px into a cell 120 px wide, 6.3 px a character",
  "a vendor with a character beyond the basic plane": "expected record 2 is {\"vendor\":\"Lumen 😀\",\"date\":\"2026-03-05\",\"total\":\"86.40\",\"currency\":\"USD\",\"order\":\"PO-1042\"}: the five fields and no other, each printable ASCII in 1 to 17 characters with no space at either end, as the figure writes a value 8 px into a cell 120 px wide, 6.3 px a character",
  "a vendor that ends in a lone surrogate": "expected record 2 is {\"vendor\":\"Lumen Labs\\ud800\",\"date\":\"2026-03-05\",\"total\":\"86.40\",\"currency\":\"USD\",\"order\":\"PO-1042\"}: the five fields and no other, each printable ASCII in 1 to 17 characters with no space at either end, as the figure writes a value 8 px into a cell 120 px wide, 6.3 px a character",
  "a vendor with a new line at its end": "expected record 2 is {\"vendor\":\"Lumen Labs\\n\",\"date\":\"2026-03-05\",\"total\":\"86.40\",\"currency\":\"USD\",\"order\":\"PO-1042\"}: the five fields and no other, each printable ASCII in 1 to 17 characters with no space at either end, as the figure writes a value 8 px into a cell 120 px wide, 6.3 px a character",
  "an order number of 18 characters": "expected record 1 is {\"vendor\":\"Northwind\",\"date\":\"2026-03-02\",\"total\":\"1200.00\",\"currency\":\"EUR\",\"order\":\"PO-104100000000000\"}: the five fields and no other, each printable ASCII in 1 to 17 characters with no space at either end, as the figure writes a value 8 px into a cell 120 px wide, 6.3 px a character",
  "an order number of 18 characters where it was not read": "expected record 3 is {\"vendor\":\"Northwind\",\"date\":\"2026-03-09\",\"total\":\"430.00\",\"currency\":\"EUR\",\"order\":\"PO-104700000000000\"}: the five fields and no other, each printable ASCII in 1 to 17 characters with no space at either end, as the figure writes a value 8 px into a cell 120 px wide, 6.3 px a character",
  "an expected record with a field named __proto__": "expected record 6 is {\"vendor\":\"Harbor Co\",\"date\":\"2026-03-20\",\"total\":\"745.00\",\"currency\":\"EUR\",\"order\":\"PO-1058\",\"__proto__\":\"x\"}: the five fields and no other, each printable ASCII in 1 to 17 characters with no space at either end, as the figure writes a value 8 px into a cell 120 px wide, 6.3 px a character",
  "the November batch with a vendor of 18 characters": "expected record 3 is {\"vendor\":\"Slate Works Studio\",\"date\":\"2026-11-17\",\"total\":\"96.00\",\"currency\":\"EUR\",\"order\":\"PO-2219\"}: the five fields and no other, each printable ASCII in 1 to 17 characters with no space at either end, as the figure writes a value 8 px into a cell 120 px wide, 6.3 px a character",
  "February 29 in a year that is no leap year": "the date of expected record 5 is \"2026-02-29\": a date of the calendar written year-month-day, whose day is not its month, as the caption tells which days could be read as a month",
  "February 29 in 2100": "the date of expected record 5 is \"2100-02-29\": a date of the calendar written year-month-day, whose day is not its month, as the caption tells which days could be read as a month",
  "April 31": "the date of expected record 5 is \"2026-04-31\": a date of the calendar written year-month-day, whose day is not its month, as the caption tells which days could be read as a month",
  "a month 13": "the date of expected record 6 is \"2026-13-20\": a date of the calendar written year-month-day, whose day is not its month, as the caption tells which days could be read as a month",
  "a month 00": "the date of expected record 6 is \"2026-00-20\": a date of the calendar written year-month-day, whose day is not its month, as the caption tells which days could be read as a month",
  "a day 00": "the date of expected record 6 is \"2026-03-00\": a date of the calendar written year-month-day, whose day is not its month, as the caption tells which days could be read as a month",
  "a date written with slashes": "the date of expected record 5 is \"2026/03/16\": a date of the calendar written year-month-day, whose day is not its month, as the caption tells which days could be read as a month",
  "a date whose day is its month": "the date of expected record 1 is \"2026-03-03\": a date of the calendar written year-month-day, whose day is not its month, as the caption tells which days could be read as a month",
  "a date whose day is its month, in July": "the date of expected record 6 is \"2026-07-07\": a date of the calendar written year-month-day, whose day is not its month, as the caption tells which days could be read as a month",
  "a date with a time": "the date of expected record 5 is \"2026-03-16T10:00\": a date of the calendar written year-month-day, whose day is not its month, as the caption tells which days could be read as a month",
  "a date whose year has five digits": "the date of expected record 5 is \"20260-03-16\": a date of the calendar written year-month-day, whose day is not its month, as the caption tells which days could be read as a month",
  "a date with a day of one digit": "the date of expected record 1 is \"2026-03-9\": a date of the calendar written year-month-day, whose day is not its month, as the caption tells which days could be read as a month",
  "a date written in Arabic-Indic digits": "expected record 5 is {\"vendor\":\"Lumen Labs\",\"date\":\"٢٠٢٦-٠٣-١٦\",\"total\":\"2310.50\",\"currency\":\"USD\",\"order\":\"PO-1053\"}: the five fields and no other, each printable ASCII in 1 to 17 characters with no space at either end, as the figure writes a value 8 px into a cell 120 px wide, 6.3 px a character",
  "an expected total without its cents": "the total of expected record 1 is \"1200\": at most seven digits, a point and two digits, as the practice reads a total to the cent",
  "an expected total with one decimal": "the total of expected record 2 is \"86.4\": at most seven digits, a point and two digits, as the practice reads a total to the cent",
  "an expected total with a comma": "the total of expected record 1 is \"1,200.00\": at most seven digits, a point and two digits, as the practice reads a total to the cent",
  "an expected total of eight digits": "the total of expected record 5 is \"12345678.00\": at most seven digits, a point and two digits, as the practice reads a total to the cent",
  "an expected total with a zero in front": "the total of expected record 3 is \"0430.00\": at most seven digits, a point and two digits, as the practice reads a total to the cent",
  "a negative expected total": "the total of expected record 4 is \"-59.90\": at most seven digits, a point and two digits, as the practice reads a total to the cent",
  "an expected total with a space at its end": "expected record 4 is {\"vendor\":\"Harbor Co\",\"date\":\"2026-03-12\",\"total\":\"59.90 \",\"currency\":\"USD\",\"order\":\"PO-1050\"}: the five fields and no other, each printable ASCII in 1 to 17 characters with no space at either end, as the figure writes a value 8 px into a cell 120 px wide, 6.3 px a character",
  "an expected total with three decimals": "the total of expected record 4 is \"59.900\": at most seven digits, a point and two digits, as the practice reads a total to the cent",
  "an extracted record that is a list": "extracted record 1 is [\"Northwind\",\"2026-02-03\",\"1200.00\",\"EUR\",\"PO-1041\"]: fields whose values are texts, as the figure writes what was extracted",
  "an extracted record that is null": "extracted record 2 is null: fields whose values are texts, as the figure writes what was extracted",
  "an extracted total that is a number": "extracted record 1 is {\"vendor\":\"Northwind\",\"date\":\"2026-02-03\",\"total\":1200,\"currency\":\"EUR\",\"order\":\"PO-1041\"}: fields whose values are texts, as the figure writes what was extracted",
  "a field nobody expects whose value is a number": "extracted record 4 is {\"vendor\":\"Harbor Co\",\"date\":\"2026-12-03\",\"total\":\"59.90\",\"currency\":\"USD\",\"order\":\"PO-1050\",\"terms\":30}: fields whose values are texts, as the figure writes what was extracted",
  "a field nobody expects whose value is null": "extracted record 4 is {\"vendor\":\"Harbor Co\",\"date\":\"2026-12-03\",\"total\":\"59.90\",\"currency\":\"USD\",\"order\":\"PO-1050\",\"terms\":null}: fields whose values are texts, as the figure writes what was extracted",
  "an extracted record with no fields": "extracted record 1 has no vendor and no currency: the vendor and the currency that were expected, as the table names what is wrong in the date, the order number and the total alone",
  "a practice without its records": "the practice is {}: its extracted records, a list of 6, as its caption counts the totals of six records",
  "a practice of five records": "the practice is {\"extracted\":[{\"vendor\":\"Northwind\",\"date\":\"2026-02-03\",\"total\":\"1,200.00\",\"currency\":\"EUR\",\"order\":\"PO-1041\"},{\"vendor\":\"Lumen Labs\",\"date\":\"2026-05-03\",\"total\":\"86.4\",\"currency\":\"USD\",\"order\":\"PO-1042\"},{\"vendor\":\"Northwind\",\"date\":\"2026-09-03\",\"total\":\"430.00\",\"currency\":\"EUR\"},{\"vendor\":\"Harbor Co\",\"date\":\"2026-12-03\",\"total\":\"59.90\",\"currency\":\"USD\",\"order\":\"PO-1050\",\"terms\":\"net 30\"},{\"vendor\":\"Lumen Labs\",\"date\":\"2026-03-16\",\"total\":\"2,310.50\",\"currency\":\"USD\"}]}: its extracted records, a list of 6, as its caption counts the totals of six records",
  "a practice that is a list": "the practice is [{\"vendor\":\"Northwind\",\"date\":\"2026-02-03\",\"total\":\"1,200.00\",\"currency\":\"EUR\",\"order\":\"PO-1041\"},{\"vendor\":\"Lumen Labs\",\"date\":\"2026-05-03\",\"total\":\"86.4\",\"currency\":\"USD\",\"order\":\"PO-1042\"},{\"vendor\":\"Northwind\",\"date\":\"2026-09-03\",\"total\":\"430.00\",\"currency\":\"EUR\"},{\"vendor\":\"Harbor Co\",\"date\":\"2026-12-03\",\"total\":\"59.90\",\"currency\":\"USD\",\"order\":\"PO-1050\",\"terms\":\"net 30\"},{\"vendor\":\"Lumen Labs\",\"date\":\"2026-03-16\",\"total\":\"2,310.50\",\"currency\":\"USD\"},{\"vendor\":\"Harbor Co\",\"date\":\"2026-03-20\",\"total\":\"754.00\",\"currency\":\"EUR\",\"order\":\"PO-1058\"}]: its extracted records, a list of 6, as its caption counts the totals of six records",
  "a practice with a second field": "the practice is {\"extracted\":[{\"vendor\":\"Northwind\",\"date\":\"2026-02-03\",\"total\":\"1,200.00\",\"currency\":\"EUR\",\"order\":\"PO-1041\"},{\"vendor\":\"Lumen Labs\",\"date\":\"2026-05-03\",\"total\":\"86.4\",\"currency\":\"USD\",\"order\":\"PO-1042\"},{\"vendor\":\"Northwind\",\"date\":\"2026-09-03\",\"total\":\"430.00\",\"currency\":\"EUR\"},{\"vendor\":\"Harbor Co\",\"date\":\"2026-12-03\",\"total\":\"59.90\",\"currency\":\"USD\",\"order\":\"PO-1050\",\"terms\":\"net 30\"},{\"vendor\":\"Lumen Labs\",\"date\":\"2026-03-16\",\"total\":\"2,310.50\",\"currency\":\"USD\"},{\"vendor\":\"Harbor Co\",\"date\":\"2026-03-20\",\"total\":\"754.00\",\"currency\":\"EUR\",\"order\":\"PO-1058\"}],\"note\":\"totals as numbers\"}: its extracted records, a list of 6, as its caption counts the totals of six records",
  "a practice that is null": "the practice is null: its extracted records, a list of 6, as its caption counts the totals of six records",
  "a practice record without its field that nobody expects": "practice record 4 is {\"vendor\":\"Harbor Co\",\"date\":\"2026-12-03\",\"total\":\"59.90\",\"currency\":\"USD\",\"order\":\"PO-1050\"}: extracted record 4 with its total written another way, as the practice changes how a total is compared and nothing else",
  "a practice record with another vendor": "practice record 1 is {\"vendor\":\"Northwind Ltd\",\"date\":\"2026-02-03\",\"total\":\"1,200.00\",\"currency\":\"EUR\",\"order\":\"PO-1041\"}: extracted record 1 with its total written another way, as the practice changes how a total is compared and nothing else",
  "a practice record with its order number where it was not read": "practice record 3 is {\"vendor\":\"Northwind\",\"date\":\"2026-09-03\",\"total\":\"430.00\",\"currency\":\"EUR\",\"order\":\"PO-1047\"}: extracted record 3 with its total written another way, as the practice changes how a total is compared and nothing else",
  "a practice total that is a number": "practice record 1 is {\"vendor\":\"Northwind\",\"date\":\"2026-02-03\",\"total\":1200,\"currency\":\"EUR\",\"order\":\"PO-1041\"}: extracted record 1 with its total written another way, as the practice changes how a total is compared and nothing else",
  "a practice record that is a list": "practice record 3 is [\"Northwind\",\"2026-09-03\",\"430.00\",\"EUR\"]: extracted record 3 with its total written another way, as the practice changes how a total is compared and nothing else",
  "a practice record of July with another note": "practice record 2 is {\"vendor\":\"Orchard Labs\",\"date\":\"2026-03-07\",\"total\":\"74.25\",\"currency\":\"USD\",\"order\":\"PO-3305\",\"notes\":\"urgent\"}: extracted record 2 with its total written another way, as the practice changes how a total is compared and nothing else",
  "a vendor read wrong": "extracted record 2 has the vendor \"Lumen Lab\" and the currency \"USD\": the vendor and the currency that were expected, as the table names what is wrong in the date, the order number and the total alone",
  "a currency read wrong": "extracted record 5 has the vendor \"Lumen Labs\" and the currency \"EUR\": the vendor and the currency that were expected, as the table names what is wrong in the date, the order number and the total alone",
  "a vendor not read": "extracted record 1 has no vendor and the currency \"EUR\": the vendor and the currency that were expected, as the table names what is wrong in the date, the order number and the total alone",
  "a currency not read": "extracted record 6 has the vendor \"Harbor Co\" and no currency: the vendor and the currency that were expected, as the table names what is wrong in the date, the order number and the total alone",
  "a vendor read in small letters": "extracted record 4 has the vendor \"harbor co\" and the currency \"USD\": the vendor and the currency that were expected, as the table names what is wrong in the date, the order number and the total alone",
  "a currency of November read wrong": "extracted record 3 has the vendor \"Slate Works\" and the currency \"GBP\": the vendor and the currency that were expected, as the table names what is wrong in the date, the order number and the total alone",
  "a date read right though its day could be read as a month": "extracted record 1 has the date \"2026-03-02\" where \"2026-03-02\" was expected: the day and the month the other way round when the day could be read as a month, and as expected otherwise, as the caption says that the wrong dates are the records whose day could be read as a month",
  "a date read the other way round though its day could not be a month": "extracted record 5 has the date \"2026-16-03\" where \"2026-03-16\" was expected: the day and the month the other way round when the day could be read as a month, and as expected otherwise, as the caption says that the wrong dates are the records whose day could be read as a month",
  "a date not read": "extracted record 1 has no date where \"2026-03-02\" was expected: the day and the month the other way round when the day could be read as a month, and as expected otherwise, as the caption says that the wrong dates are the records whose day could be read as a month",
  "a date read with another year": "extracted record 5 has the date \"2025-03-16\" where \"2026-03-16\" was expected: the day and the month the other way round when the day could be read as a month, and as expected otherwise, as the caption says that the wrong dates are the records whose day could be read as a month",
  "a date whose day is 12 read as it is": "extracted record 4 has the date \"2026-03-12\" where \"2026-03-12\" was expected: the day and the month the other way round when the day could be read as a month, and as expected otherwise, as the caption says that the wrong dates are the records whose day could be read as a month",
  "a date whose day is 13 read the other way round": "extracted record 5 has the date \"2026-13-03\" where \"2026-03-13\" was expected: the day and the month the other way round when the day could be read as a month, and as expected otherwise, as the caption says that the wrong dates are the records whose day could be read as a month",
  "a date of November read right though its day could be read as a month": "extracted record 2 has the date \"2026-11-09\" where \"2026-11-09\" was expected: the day and the month the other way round when the day could be read as a month, and as expected otherwise, as the caption says that the wrong dates are the records whose day could be read as a month",
  "a date of July read wrong though its day could not be a month": "extracted record 6 has the date \"2026-21-07\" where \"2026-07-21\" was expected: the day and the month the other way round when the day could be read as a month, and as expected otherwise, as the caption says that the wrong dates are the records whose day could be read as a month",
  "an extracted total not read": "extracted record 6 has no total: a total of at most seven digits, a point and two digits, as the invoices write it, as the table counts a total as right or wrong and never missing",
  "an extracted total written with a comma": "extracted record 1 has the total \"1,200.00\": a total of at most seven digits, a point and two digits, as the invoices write it, as the table counts a total as right or wrong and never missing",
  "an extracted total with one decimal": "extracted record 2 has the total \"86.4\": a total of at most seven digits, a point and two digits, as the invoices write it, as the table counts a total as right or wrong and never missing",
  "an extracted total of eight digits": "extracted record 6 has the total \"75400000.00\": a total of at most seven digits, a point and two digits, as the invoices write it, as the table counts a total as right or wrong and never missing",
  "an extracted total with a letter O for a zero": "extracted record 6 has the total \"754.0O\": a total of at most seven digits, a point and two digits, as the invoices write it, as the table counts a total as right or wrong and never missing",
  "an order number read wrong": "extracted record 1 has the order number \"PO-1014\" where \"PO-1041\" was expected: as expected or missing, as the table counts an order number as missing and never wrong",
  "an order number read with a space": "extracted record 2 has the order number \"PO-1042 \" where \"PO-1042\" was expected: as expected or missing, as the table counts an order number as missing and never wrong",
  "an order number of July read wrong": "extracted record 2 has the order number \"PO-3350\" where \"PO-3305\" was expected: as expected or missing, as the table counts an order number as missing and never wrong",
  "no field that nobody expects": "the fields that no record expects are []: one, named in 1 to 10 small letters, as the caption names the record that has a field that nobody expects, and the figure writes its name 8 px into a cell 76 px wide",
  "two fields that nobody expects, in one record": "the fields that no record expects are [\"terms\",\"note\"]: one, named in 1 to 10 small letters, as the caption names the record that has a field that nobody expects, and the figure writes its name 8 px into a cell 76 px wide",
  "two fields that nobody expects, in two records": "the fields that no record expects are [\"note\",\"terms\"]: one, named in 1 to 10 small letters, as the caption names the record that has a field that nobody expects, and the figure writes its name 8 px into a cell 76 px wide",
  "a field that nobody expects named in 11 letters": "the fields that no record expects are [\"paymentterm\"]: one, named in 1 to 10 small letters, as the caption names the record that has a field that nobody expects, and the figure writes its name 8 px into a cell 76 px wide",
  "a field that nobody expects named with a capital letter": "the fields that no record expects are [\"Terms\"]: one, named in 1 to 10 small letters, as the caption names the record that has a field that nobody expects, and the figure writes its name 8 px into a cell 76 px wide",
  "a field that nobody expects named with an underscore": "the fields that no record expects are [\"due_date\"]: one, named in 1 to 10 small letters, as the caption names the record that has a field that nobody expects, and the figure writes its name 8 px into a cell 76 px wide",
  "a field that nobody expects named with a digit": "the fields that no record expects are [\"terms2\"]: one, named in 1 to 10 small letters, as the caption names the record that has a field that nobody expects, and the figure writes its name 8 px into a cell 76 px wide",
  "a field that nobody expects named with an accent": "the fields that no record expects are [\"délai\"]: one, named in 1 to 10 small letters, as the caption names the record that has a field that nobody expects, and the figure writes its name 8 px into a cell 76 px wide",
  "a field that nobody expects named __proto__": "the fields that no record expects are [\"__proto__\"]: one, named in 1 to 10 small letters, as the caption names the record that has a field that nobody expects, and the figure writes its name 8 px into a cell 76 px wide",
  "the field that nobody expects of July, in a second record too": "the fields that no record expects are [\"notes\",\"notes\"]: one, named in 1 to 10 small letters, as the caption names the record that has a field that nobody expects, and the figure writes its name 8 px into a cell 76 px wide",
  "a practice total of another amount": "practice record 1 writes the total \"1,300.00\" where \"1200.00\" was extracted: the same amount, written as it is, with commas between the thousands, or with a zero after the point left off, as the practice reads it as the same number",
  "a practice total with a space between the thousands": "practice record 1 writes the total \"1 200.00\" where \"1200.00\" was extracted: the same amount, written as it is, with commas between the thousands, or with a zero after the point left off, as the practice reads it as the same number",
  "a practice total with a comma in the wrong place": "practice record 1 writes the total \"12,00.00\" where \"1200.00\" was extracted: the same amount, written as it is, with commas between the thousands, or with a zero after the point left off, as the practice reads it as the same number",
  "a practice total of three decimals": "practice record 1 writes the total \"1200.000\" where \"1200.00\" was extracted: the same amount, written as it is, with commas between the thousands, or with a zero after the point left off, as the practice reads it as the same number",
  "a practice total with a currency sign": "practice record 1 writes the total \"$1200.00\" where \"1200.00\" was extracted: the same amount, written as it is, with commas between the thousands, or with a zero after the point left off, as the practice reads it as the same number",
  "a practice total written with a point between the thousands and a comma before the cents": "practice record 1 writes the total \"1.200,00\" where \"1200.00\" was extracted: the same amount, written as it is, with commas between the thousands, or with a zero after the point left off, as the practice reads it as the same number",
  "a practice total with a zero in front": "practice record 1 writes the total \"01200.00\" where \"1200.00\" was extracted: the same amount, written as it is, with commas between the thousands, or with a zero after the point left off, as the practice reads it as the same number",
  "a practice total that ends in a point": "practice record 1 writes the total \"1200.\" where \"1200.00\" was extracted: the same amount, written as it is, with commas between the thousands, or with a zero after the point left off, as the practice reads it as the same number",
  "a practice total written with an exponent": "practice record 1 writes the total \"1.2e3\" where \"1200.00\" was extracted: the same amount, written as it is, with commas between the thousands, or with a zero after the point left off, as the practice reads it as the same number",
  "a practice total with an underscore between the thousands": "practice record 1 writes the total \"1_200.00\" where \"1200.00\" was extracted: the same amount, written as it is, with commas between the thousands, or with a zero after the point left off, as the practice reads it as the same number",
  "a practice total that is nan": "practice record 1 writes the total \"nan\" where \"1200.00\" was extracted: the same amount, written as it is, with commas between the thousands, or with a zero after the point left off, as the practice reads it as the same number",
  "a practice total with a comma after four digits, the same amount": "practice record 1 writes the total \"1200,000.00\" where \"1200000.00\" was extracted: the same amount, written as it is, with commas between the thousands, or with a zero after the point left off, as the practice reads it as the same number",
  "a practice total with a group of four digits, the same amount": "practice record 1 writes the total \"1,2000.00\" where \"12000.00\" was extracted: the same amount, written as it is, with commas between the thousands, or with a zero after the point left off, as the practice reads it as the same number",
  "a practice total written in Arabic-Indic digits": "practice record 1 writes the total \"١٢٠٠\" where \"1200.00\" was extracted: the same amount, written as it is, with commas between the thousands, or with a zero after the point left off, as the practice reads it as the same number",
  "a practice total of .5 for 0.50": "practice record 3 writes the total \".5\" where \"0.50\" was extracted: the same amount, written as it is, with commas between the thousands, or with a zero after the point left off, as the practice reads it as the same number",
  "a practice total of July of another amount": "practice record 4 writes the total \"415.06\" where \"415.60\" was extracted: the same amount, written as it is, with commas between the thousands, or with a zero after the point left off, as the practice reads it as the same number",
  "one wrong date": "the wrong dates, the missing order numbers and the wrong totals number 1, 2 and 1: at least 2, 2 and 1, as the captions count the wrong dates and the missing fields in the plural, and the table names a wrong total",
  "no wrong date": "the wrong dates, the missing order numbers and the wrong totals number 0, 2 and 1: at least 2, 2 and 1, as the captions count the wrong dates and the missing fields in the plural, and the table names a wrong total",
  "one missing order number": "the wrong dates, the missing order numbers and the wrong totals number 4, 1 and 1: at least 2, 2 and 1, as the captions count the wrong dates and the missing fields in the plural, and the table names a wrong total",
  "no wrong total": "the wrong dates, the missing order numbers and the wrong totals number 4, 2 and 0: at least 2, 2 and 1, as the captions count the wrong dates and the missing fields in the plural, and the table names a wrong total",
  "the November batch with its wrong total read right": "the wrong dates, the missing order numbers and the wrong totals number 2, 2 and 0: at least 2, 2 and 1, as the captions count the wrong dates and the missing fields in the plural, and the table names a wrong total",
  "the July batch with one order number missing": "the wrong dates, the missing order numbers and the wrong totals number 5, 1 and 2: at least 2, 2 and 1, as the captions count the wrong dates and the missing fields in the plural, and the table names a wrong total",
  "the November batch with one wrong date": "the wrong dates, the missing order numbers and the wrong totals number 1, 2 and 1: at least 2, 2 and 1, as the captions count the wrong dates and the missing fields in the plural, and the table names a wrong total",
  "one total written another way": "the practice writes 1 of the totals that are right another way: at least 2, as its caption names two",
  "no total written another way": "the practice writes 0 of the totals that are right another way: at least 2, as its caption names two",
  "a wrong total written another way, which does not count": "the practice writes 1 of the totals that are right another way: at least 2, as its caption names two",
  "the November batch with one total written another way": "the practice writes 1 of the totals that are right another way: at least 2, as its caption names two",
};
// The limit each reason names: the key of the limit, and the pattern of its reason.
const KEYS = [
  ['fields', /^the input holds exactly fields, expected, extracted and practice$/],
  ['names', /^the fields are .*: vendor, date, total, currency, order, in this order, as the heads of the columns name them and the captions name the date, the order number and the total$/s],
  ['records', /^the (expected|extracted) records are .*: a list of 6, as the title counts six invoices$/s],
  ['expected', /^expected record [0-9]+ is .*: the five fields and no other, each printable ASCII in 1 to 17 characters with no space at either end, as the figure writes a value 8 px into a cell 120 px wide, 6\.3 px a character$/s],
  ['date', /^the date of expected record [0-9]+ is .*: a date of the calendar written year-month-day, whose day is not its month, as the caption tells which days could be read as a month$/s],
  ['total', /^the total of expected record [0-9]+ is .*: at most seven digits, a point and two digits, as the practice reads a total to the cent$/s],
  ['extracted', /^extracted record [0-9]+ is .*: fields whose values are texts, as the figure writes what was extracted$/s],
  ['practice', /^the practice is .*: its extracted records, a list of 6, as its caption counts the totals of six records$/s],
  ['copies', /^practice record [0-9]+ is .*: extracted record [0-9]+ with its total written another way, as the practice changes how a total is compared and nothing else$/s],
  ['kept', /^extracted record [0-9]+ has (the vendor .*|no vendor) and (the currency .*|no currency): the vendor and the currency that were expected, as the table names what is wrong in the date, the order number and the total alone$/s],
  ['dates', /^extracted record [0-9]+ has (the date .*|no date) where ".*" was expected: the day and the month the other way round when the day could be read as a month, and as expected otherwise, as the caption says that the wrong dates are the records whose day could be read as a month$/s],
  ['totals', /^extracted record [0-9]+ has (the total .*|no total): a total of at most seven digits, a point and two digits, as the invoices write it, as the table counts a total as right or wrong and never missing$/s],
  ['orders', /^extracted record [0-9]+ has the order number .* where ".*" was expected: as expected or missing, as the table counts an order number as missing and never wrong$/s],
  ['madeup', /^the fields that no record expects are .*: one, named in 1 to 10 small letters, as the caption names the record that has a field that nobody expects, and the figure writes its name 8 px into a cell 76 px wide$/s],
  ['rewritten', /^practice record [0-9]+ writes the total .* where ".*" was extracted: the same amount, written as it is, with commas between the thousands, or with a zero after the point left off, as the practice reads it as the same number$/s],
  ['counts', /^the wrong dates, the missing order numbers and the wrong totals number [0-9]+, [0-9]+ and [0-9]+: at least 2, 2 and 1, as the captions count the wrong dates and the missing fields in the plural, and the table names a wrong total$/],
  ['written', /^the practice writes [0-9]+ of the totals that are right another way: at least 2, as its caption names two$/],
];
const keyOf = (message) => {
  const keys = KEYS.filter(([, pattern]) => pattern.test(message)).map(([key]) => key);
  assert.equal(keys.length, 1, `one limit names "${message}"`);
  return keys[0];
};

test('the further inputs are drawn only within the limits: each input at an edge is drawn, or refused with its reason', () => {
  assert.deepEqual(KEYS.map(([key]) => key), ['fields', 'names', 'records', 'expected', 'date', 'total', 'extracted', 'practice', 'copies', 'kept', 'dates', 'totals', 'orders', 'madeup',
    'rewritten', 'counts', 'written']);
  assert.equal(PREFIX, 'these records cannot be drawn truthfully: ');
  assert.deepEqual([INPUT, MODEL_FIELDS, COUNT, LONGEST, NAME], [['fields', 'expected', 'extracted', 'practice'], NAMES, 6, 17, 10]);
  assert.deepEqual([LIMIT_CASES.length, new Set(LIMIT_CASES.map(({ name }) => name)).size], [166, 166]);
  const refused = {};
  const drawn = [];
  for (const entry of LIMIT_CASES) {
    const input = inputOf(entry);
    if (entry.key === null) {
      assert.ok(drawable(input), `${entry.name}: every condition holds`);
      const replay = replayOf(input, null, entry.name);
      traceHolds(replay.trace, input, entry.name);
      claimsHold(input, entry.name);
      assert.deepEqual(replay.timeline.beats.map((beat) => beat.caption), captionsFor(input), entry.name);
      drawn.push(replay);
      continue;
    }
    assert.ok(!drawable(input), `${entry.name}: a condition fails`);
    let message = null;
    assert.throws(() => buildTrace(input), (error) => {
      message = error.message;
      return error instanceof RangeError && error.message.startsWith(PREFIX);
    }, `${entry.name}: refused`);
    const reason = message.slice(PREFIX.length);
    assert.equal(keyOf(reason), entry.key, `${entry.name}: refused at ${entry.key}`);
    refused[entry.name] = reason;
  }
  assert.deepEqual(refused, REFUSALS);
  assert.equal(drawn.length, 32, 'Thirty-two inputs at an edge are drawn');
  assert.deepEqual(new Set(Object.values(refused).map(keyOf)), new Set(KEYS.map(([key]) => key)), 'every limit refuses an input first');
  for (const replay of drawn) {
    for (let t = 0; t <= replay.timeline.duration + 1e-9; t += 0.25) {
      const paced = sceneHolds(replay, t);
      textsHold(replay, t, paced);
      rectsHold(replay, t, paced);
    }
    keepsApart(replay, replay.label, [...stepEnds(replay), replay.timeline.duration]);
  }
  // Where the two languages part, the limits refuse the input in both: a character beyond the basic plane is two in
  // JavaScript and one in Python; and Python's float reads Arabic-Indic digits, an exponent and an underscore between the
  // thousands, so that the practice answer, as Python runs it, finds 1200 in each, where sameNumber finds it in none.
  const byName = Object.fromEntries(LIMIT_CASES.map((entry) => [entry.name, inputOf(entry)]));
  assert.equal('\u{1f600}'.length, 2);
  assert.deepEqual(['\u0661\u0662\u0660\u0660', '1.2e3', '1_200.00', 'nan'].map((written) => sameNumber('total', '1200.00', written)), [false, false, false, false]);
  for (const [name, key] of [['a vendor with a character beyond the basic plane', 'expected'], ['a practice total written in Arabic-Indic digits', 'rewritten'],
    ['a practice total written with an exponent', 'rewritten'], ['a practice total with an underscore between the thousands', 'rewritten'], ['a field that nobody expects named __proto__', 'madeup']]) {
    assert.throws(() => buildTrace(byName[name]), (error) => error instanceof RangeError && keyOf(error.message.slice(PREFIX.length)) === key, name);
  }
  // A value is written 10 px into its column, 6.3 px a character, in a cell that ends 122 px into it: 17 characters end
  // at 117.1 and 18 at 123.4. The name of the field that nobody expects is written 10 px into its column, in a cell that
  // ends 78 px into it: 10 letters end at 73 and 11 at 79.3.
  assert.deepEqual([17, 18, 10, 11].map((length) => micro(10 + length * 6.3)), [117.1, 123.4, 73, 79.3]);
  assert.deepEqual([valueFits('x'.repeat(17)), valueFits('x'.repeat(18)), nameFits('x'.repeat(10)), nameFits('x'.repeat(11))], [true, false, true, false]);
});

// The sweep of the count tests, the same in both suites: the lesson's first 0 to 8 records, with two more after its six;
// the date of its record 2 on each day from 00 to 32 of April, read as the extractor reads it; the total of its record 6
// with 0 to 9 sevens before the point, read so and in the practice; the vendor of its record 1 in 1 to 20 letters; the
// vendor of its record 4 ending in each character from 30 to 128; the order numbers of its six records kept or left out
// in each of the 64 ways; the field that nobody expects, in its record 4, named in 1 to 12 letters; the total of its
// record 1 written in the practice in each of 17 ways; the first 0 to 4 of its wrong dates moved to a day that could not
// be read as a month; and the total of its record 6, read so and in the practice, at each whole amount from 740.00 to
// 760.00.
const SWEEP_MORE = [
  { vendor: 'Northwind', date: '2026-03-24', total: '88.00', currency: 'EUR', order: 'PO-1060' },
  { vendor: 'Lumen Labs', date: '2026-03-27', total: '412.30', currency: 'USD', order: 'PO-1063' },
];
const SWEEP_WRITTEN = ['1200.00', '1,200.00', '1200.0', '1200', '1,200', '1,200.0', '1.200,00', '1 200.00', '12,00.00', '1200.000', '$1200.00', '1200.', '01200.00',
  '1,2000.00', '1.2e3', '1200.50', '1,200.5'];
const sweepInput = (base, change) => { const input = structuredClone(base); change(input); return input; };
// A field of record `place`, counted from 1, as read and in the practice.
const sweepRead = (input, place, field, value) => {
  for (const record of [input.extracted[place - 1], input.practice.extracted[place - 1]]) {
    if (value === undefined) delete record[field];
    else record[field] = value;
  }
};
// A field of record `place` as expected, as read and in the practice.
const sweepEvery = (input, place, field, value) => { input.expected[place - 1][field] = value; sweepRead(input, place, field, value); };
const SWEEP = [];
for (let count = 0; count <= 8; count += 1) {
  SWEEP.push(['counts', `the lesson's first ${count} records`, sweepInput(data, (input) => {
    input.expected = [...input.expected, ...structuredClone(SWEEP_MORE)].slice(0, count);
    input.extracted = [...input.extracted, ...structuredClone(SWEEP_MORE)].slice(0, count);
    input.practice.extracted = [...input.practice.extracted, ...structuredClone(SWEEP_MORE)].slice(0, count);
  })]);
}
for (let day = 0; day <= 32; day += 1) {
  const dd = String(day).padStart(2, '0');
  SWEEP.push(['april days', `record 2 on April ${dd}`, sweepInput(data, (input) => {
    input.expected[1].date = `2026-04-${dd}`;
    sweepRead(input, 2, 'date', day >= 1 && day <= 12 ? `2026-${dd}-04` : `2026-04-${dd}`);
  })]);
}
for (let digits = 0; digits <= 9; digits += 1) {
  SWEEP.push(['total digits', `record 6 read with a total of ${digits} sevens and two zeros`, sweepInput(data, (input) => sweepRead(input, 6, 'total', `${'7'.repeat(digits)}.00`))]);
}
for (let length = 1; length <= 20; length += 1) {
  SWEEP.push(['vendor lengths', `record 1 from a vendor of ${length} letters`, sweepInput(data, (input) => sweepEvery(input, 1, 'vendor', 'NorthwindTradersLimited'.slice(0, length)))]);
}
for (let code = 30; code <= 128; code += 1) {
  SWEEP.push(['characters', `record 4 from a vendor ending in the character ${code}`, sweepInput(data, (input) => sweepEvery(input, 4, 'vendor', `Harbor C${String.fromCharCode(code)}`))]);
}
for (let mask = 0; mask < 64; mask += 1) {
  SWEEP.push(['orders', `the order numbers left out by the mask ${mask}`, sweepInput(data, (input) => {
    for (let place = 1; place <= 6; place += 1) sweepRead(input, place, 'order', mask & (1 << (place - 1)) ? undefined : input.expected[place - 1].order);
  })]);
}
for (let length = 1; length <= 12; length += 1) {
  SWEEP.push(['name lengths', `the field that nobody expects named in ${length} letters`, sweepInput(data, (input) => {
    sweepRead(input, 4, 'terms', undefined);
    sweepRead(input, 4, 'conditionsxy'.slice(0, length), 'net 30');
  })]);
}
for (const written of SWEEP_WRITTEN) {
  SWEEP.push(['rewrites', `the practice writing the total of record 1 as ${written}`, sweepInput(data, (input) => { input.practice.extracted[0].total = written; })]);
}
for (let moved = 0; moved <= 4; moved += 1) {
  SWEEP.push(['dates read right', `the first ${moved} wrong dates moved past the twelfth`, sweepInput(data, (input) => {
    for (let place = 1; place <= moved; place += 1) { input.expected[place - 1].date = `2026-03-${20 + place}`; sweepRead(input, place, 'date', `2026-03-${20 + place}`); }
  })]);
}
for (let amount = 740; amount <= 760; amount += 1) {
  SWEEP.push(['record 6 totals', `record 6 read with the total ${amount}.00`, sweepInput(data, (input) => sweepRead(input, 6, 'total', `${amount}.00`))]);
}
// The lesson's first 0 to 8 records, with two more after its six; the date of its record 2 on each day from 00 to 32 of
// April; the total of its record 6 with 0 to 9 sevens before the point; the vendor of its record 1 in 1 to 20 letters;
// the vendor of its record 4 ending in each character from 30 to 128; its order numbers kept or left out in each of the
// 64 ways; the field that nobody expects named in 1 to 12 letters; the total of its record 1 written in the practice in
// each of 17 ways; the first 0 to 4 of its wrong dates moved past the twelfth; and the total of its record 6 at each
// whole amount from 740.00 to 760.00: the model draws exactly those every condition holds of, worked out here, and
// refuses every other. Every caption is read at 60 characters a second at most, and the picture keeps every text on the
// canvas and apart where it rests.
test('the further inputs: every batch of invoices the limits allow is drawn at a reading pace and fits the canvas, and every other is refused', () => {
  const KINDS_SWEPT = ['counts', 'april days', 'total digits', 'vendor lengths', 'characters', 'orders', 'name lengths', 'rewrites', 'dates read right', 'record 6 totals'];
  const swept = Object.fromEntries(KINDS_SWEPT.map((kind) => [kind, 0]));
  const allowed = Object.fromEntries(KINDS_SWEPT.map((kind) => [kind, 0]));
  let fastest = 0;
  let longest = 0;
  for (const [kind, what, input] of SWEEP) {
    swept[kind] += 1;
    if (!drawable(input)) {
      assert.throws(() => buildTrace(input), (error) => error instanceof RangeError && error.message.startsWith(PREFIX), `${what}: refused`);
      continue;
    }
    allowed[kind] += 1;
    const replay = replayOf(input, null, what);
    traceHolds(replay.trace, input, what);
    claimsHold(input, what);
    assert.deepEqual(replay.timeline.beats.map((beat) => beat.caption), captionsFor(input), what);
    for (const beat of replay.timeline.beats) fastest = Math.max(fastest, beat.caption.length / beat.duration);
    for (const line of linesUnder(workedOut(input))) longest = Math.max(longest, line.length);
    keepsApart(replay, what, [...stepEnds(replay), replay.timeline.duration]);
  }
  assert.deepEqual(swept, {"counts": 9, "april days": 33, "total digits": 10, "vendor lengths": 20, "characters": 99, "orders": 64, "name lengths": 12, "rewrites": 17, "dates read right": 5, "record 6 totals": 21});
  assert.deepEqual(allowed, {"counts": 1, "april days": 29, "total digits": 7, "vendor lengths": 17, "characters": 94, "orders": 57, "name lengths": 10, "rewrites": 6, "dates read right": 3, "record 6 totals": 20}, 'the counts allowed');
  assert.equal(longest, 104, 'the longest line under the grid in the sweep');
  assert.ok(fastest <= 60, `the fastest caption is read at ${fastest.toFixed(2)} characters a second`);
});
