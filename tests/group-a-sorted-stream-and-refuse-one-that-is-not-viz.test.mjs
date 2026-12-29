// The lesson animation must replay the real functions: its trace is compared
// with the fixture the Python suite derives from solution.py and the practice
// files, its timeline must be a reading pace, and its scenes must stay
// consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, runsOf, groupsAsShipped, groups, told, used, tableOf, inOrder, read, several, billedOf, all, twice, short, xOfRecord, boxText, X_NOTE, ROW, Y, TABLE, W, H, STEP_MS, DROP, CLOSE_IN }
  from '../scenarios/group-a-sorted-stream-and-refuse-one-that-is-not/visuals/sortedGroupsModel.js';
import { near as within, frame } from './helpers/lesson-motion.mjs';

const from = (relative) => new URL(`../scenarios/group-a-sorted-stream-and-refuse-one-that-is-not/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(from('stream.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(from('expected-trace.json'), 'utf8'));
const output = fs.readFileSync(from('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(from('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
// The same moment without its motion: every part that the scene shows, in its place. A check of where the parts of a
// step stand, made in the middle of the step, reads this picture; the motion has its own checks, at the end.
const still = (seconds) => ({ ...scene(seconds), motion: undefined });
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const endOf = (kind) => beatOf(kind).start + beatOf(kind).duration - 0.01;
const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', TRACK = '#33405c', GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
function seeded(seed) {
  let state = seed;
  return () => { state = (state * 1103515245 + 12345) % 2147483648; return (Math.floor(state / 65536) % 10000 + 0.5) / 10000; };
}
// A context that writes down what is drawn: texts and filled boxes, and apart from them the boxes that clear the canvas.
function recorder() {
  const calls = new Set();
  const written = [], rects = [], clears = [];
  const state = { globalAlpha: 1 };
  const ctx = new Proxy({}, {
    get: (target, name) => (name === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(name));
      if (name === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle, alpha: state.globalAlpha, align: state.textAlign, font: state.font, base: state.textBaseline });
      if (name === 'fillRect' && args[2] === W && args[3] === H) clears.push([args[0], args[1], state.fillStyle, state.globalAlpha, written.length + rects.length]);
      if (name === 'fillRect' && !(args[2] === W && args[3] === H)) rects.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.fillStyle });
      return undefined;
    }),
    set: (target, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written, rects, clears };
}
const drawn = (seconds, of = scene) => { const out = recorder(); drawScene(out.ctx, of(seconds)); return out; };
// Places in the picture, worked out here. A box of a record is 96 wide and 20 high, 14 above the line of its row,
// and the boxes stand 104 apart from 42 on. The records as they were read stand at 106 and their totals at 138; the
// records in order at 270 and their totals at 302. A total is as wide as the boxes of its records and the gaps of 8
// between them. The bar where the rule stops stands 5 before the box of its record, from 4 above the row to 4 under it.
const xOf = (place) => 42 + place * 104;
const wideOf = (count) => count * 96 + (count - 1) * 8;
// The boxes of a row as the picture has them: what a box says, its left edge, its width, its color, and the color of its text, which is centered in it.
function boxesOf(picture, y) {
  const boxes = picture.rects.filter((rect) => rect.h === 20 && rect.y === y - 14);
  const texts = picture.written.filter((entry) => entry.align === 'center' && entry.y === y);
  assert.equal(boxes.length, texts.length, 'every box has a text');
  boxes.forEach((box, at) => assert.equal(texts[at].x, box.x + box.w / 2, 'the text of a box is centered in it'));
  return boxes.map((box, at) => [texts[at].text, box.x, box.w, box.color, texts[at].color]);
}
const wantedRecords = (row, count) => row.slice(0, count).map(([customer, tokens], place) => [`${customer} ${tokens}`, xOf(place), 96, TRACK, INK]);
// The totals of the lesson, each with the place of its first record and the number of its records.
const SHIPPED = [['acme 2000', 0, 2], ['birch 500', 2, 1], ['cedar 2300', 3, 2], ['acme 400', 5, 1], ['birch 700', 6, 1], ['dune 900', 7, 1]];
const RULED = [['acme 2400', 0, 3], ['birch 1200', 3, 2], ['cedar 2300', 5, 2], ['dune 900', 7, 1]];
const wantedTotals = (runs, count, color) => runs.slice(0, count).map(([text, first, records]) => [text, xOf(first), wideOf(records), color, BG]);
const TABLE_LINE = [['the table keeps the last total:', 42, DIM], ['acme 400', 266, RED], ['birch 700', 362, RED], ['cedar 2300', 458, INK], ['dune 900', 554, INK]];
const STOP_LINE = [['with the rule the job stops: record 6 is acme, after cedar', 42, GREEN]];
const STOP_BAR = [[xOf(5) - 5, 88, 28, GREEN]];
const barsOf = (picture) => picture.rects.filter((rect) => rect.w === 2 && rect.y < 430).map((rect) => [rect.x, rect.y, rect.h, rect.color]);
const onLine = (picture, y) => picture.written.filter((entry) => entry.y === y && entry.align === 'left').map((entry) => [entry.text, entry.x, entry.color]);
const textsOf = (picture, y) => boxesOf(picture, y).map((box) => box[0]);
const results = (picture) => picture.written.filter((entry) => entry.y > 376 && entry.y < 430);
// The right end of a text at 0.6 em a character and a width of 1.1, as the audit of the figure text measures it.
const rightOf = (entry) => { const wide = entry.text.length * 6.3 * 1.1 * (entry.y === 30 ? 13 / 10.5 : 1); return entry.align === 'center' ? entry.x + wide / 2 : entry.x + wide; };
const other = (changed) => { const given = { ...data, ...changed }; const traced = buildTrace(given); const line = buildTimeline(traced); return { given, traced, line, words: line.beats.map((beat) => beat.caption).join(' '), of: (seconds) => sceneAt(line, traced, given, seconds) }; };
// The runs of a stream worked out another way: the places where the customer changes, and the sum of every stretch between two of them.
function stretches(stream) {
  const starts = stream.map((record, place) => place).filter((place) => place === 0 || stream[place][0] !== stream[place - 1][0]);
  return starts.map((start, at) => {
    const end = at + 1 < starts.length ? starts[at + 1] : stream.length;
    let total = 0;
    for (let place = start; place < end; place += 1) total += stream[place][1];
    return { customer: stream[start][0], total, from: start, count: end - start };
  });
}
// The tokens of every customer, added up with no regard to order, with the customers in the order of their names.
function sums(stream) {
  const out = new Map();
  for (const [customer, tokens] of stream) out.set(customer, (out.get(customer) ?? 0) + tokens);
  return [...out].sort((one, two) => (one[0] < two[0] ? -1 : 1));
}
const byCustomer = (one, two) => (one[0] < two[0] ? -1 : (one[0] > two[0] ? 1 : 0));

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual([trace.stream, trace.used, trace.shipped.written, trace.shipped.table, trace.shipped.billed, trace.rule.error, trace.rule.ordered, trace.rule.totals, trace.rule.billed, trace.practice.shipped.stream, trace.practice.shipped.totals,
    trace.practice.shipped.error, trace.practice.answer.stream, trace.practice.answer.totals, trace.practice.answer.error],
    [[['acme', 1200], ['acme', 800], ['birch', 500], ['cedar', 2000], ['cedar', 300], ['acme', 400], ['birch', 700], ['dune', 900]], 6800, [['acme', 2000], ['birch', 500], ['cedar', 2300], ['acme', 400], ['birch', 700], ['dune', 900]],
      [['acme', 400], ['birch', 700], ['cedar', 2300], ['dune', 900]], 4300, 'record 6 is acme, after cedar: the stream is not sorted by customer',
      [['acme', 400], ['acme', 800], ['acme', 1200], ['birch', 500], ['birch', 700], ['cedar', 300], ['cedar', 2000], ['dune', 900]], [['acme', 2400], ['birch', 1200], ['cedar', 2300], ['dune', 900]], 6800,
      [['acme', 1200], ['acme', 800], ['birch', 500], ['cedar', 2000], ['cedar', 300], ['acme', 400], ['birch', 500], ['dune', 900]], [], 'record 6 is acme, after cedar: the stream is not sorted by customer',
      [['acme', 1200], ['acme', 800], ['acme', 400], ['birch', 500], ['birch', 500], ['cedar', 2000], ['cedar', 300], ['dune', 900]], [['acme', 2400], ['birch', 1000], ['cedar', 2300], ['dune', 900]], '']);
  // The parts of the port on seeded streams, against answers worked out another way. Some names begin with a
  // capital letter and some are numbers, which a table that is not a dictionary of Python would put in another order.
  const next = seeded(1481);
  const names = ['acme', 'birch', 'cedar', 'dune', 'Zed', '10', '9', '2'];
  const some = (most) => Array.from({ length: Math.floor(next() * most) }, () => [names[Math.floor(next() * names.length)], Math.floor(next() * 100)]);
  for (let round = 0; round < 400; round += 1) {
    const where = `round ${round}`;
    const stream = some(12);
    if (next() < 0.5) stream.sort(byCustomer);
    const kept = JSON.stringify(stream);
    // The runs, and what shipped writes for them.
    assert.deepEqual([runsOf(stream), groupsAsShipped(stream)], [stretches(stream), stretches(stream).map((run) => [run.customer, run.total])], where);
    // The rule: an error at the first record whose customer comes before the one of the record before it, and the totals of a dictionary when there is none.
    const breaks = stream.map((record, place) => place).filter((place) => place > 0 && stream[place][0] < stream[place - 1][0]);
    assert.deepEqual(groups(stream), breaks.length
      ? { totals: [], place: breaks[0] + 1, error: `record ${breaks[0] + 1} is ${stream[breaks[0]][0]}, after ${stream[breaks[0] - 1][0]}: the stream is not sorted by customer` }
      : { totals: sums(stream), place: 0, error: '' }, where);
    // The table keeps the last total of a customer, in the place where the customer came first.
    const pairs = groupsAsShipped(stream), customers = pairs.map((pair) => pair[0]);
    const firsts = customers.filter((customer, place) => customers.indexOf(customer) === place);
    assert.deepEqual(tableOf(pairs), firsts.map((customer) => [customer, pairs[customers.lastIndexOf(customer)][1]]), where);
    // The records in order: the same records, by customer and then by tokens.
    const ordered = inOrder(stream);
    assert.deepEqual([ordered.map((record) => JSON.stringify(record)).sort(), ordered.every((record, place) => place === 0 || ordered[place - 1][0] < record[0] || (ordered[place - 1][0] === record[0] && ordered[place - 1][1] <= record[1])),
      groups(ordered).totals, JSON.stringify(stream)], [stream.map((record) => JSON.stringify(record)).sort(), true, sums(stream), kept], where);
    // told and used, and the trace of a stream: with the records in order every token is billed, and as shipped the last total of every customer.
    let text = '', count = 0;
    for (const [customer, total] of pairs) text += `${text ? ', ' : ''}${customer} ${total}`;
    for (const record of stream) count += record[1];
    const traced = buildTrace({ ...data, stream });
    assert.deepEqual([told(pairs), used(stream), traced.used, traced.rule.billed, traced.rule.totals, traced.shipped.billed, traced.shipped.billed <= count, traced.rule.error === '', JSON.stringify(stream)],
      [text, count, count, count, sums(stream), firsts.reduce((sum, customer) => sum + pairs[customers.lastIndexOf(customer)][1], 0), true, breaks.length === 0, kept], where);
    // read of the practice variation: one file after the other as shipped; in the answer the common order, in which
    // the records of the first file come first for a customer, as a sort that keeps equal records in their order gives it.
    const first = some(7).sort(byCustomer), second = some(7).sort(byCustomer);
    const both = JSON.stringify([first, second]);
    assert.deepEqual([read(first, second, 'shipped'), read(first, second, 'answer'), groups(read(first, second, 'answer')), JSON.stringify([first, second])],
      [[...first, ...second], [...first, ...second].sort(byCustomer), { totals: sums([...first, ...second]), place: 0, error: '' }, both], where);
  }
  assert.deepEqual([runsOf([]), groups([]), groups([['b', 1], ['a', 2], ['b', 3], ['a', 4]]).place, tableOf([['10', 1], ['9', 2], ['10', 3]]), inOrder([['b', 1], ['a', 9], ['a', 2]]), read([], [['a', 1]], 'answer'), read([['a', 1]], [], 'answer'),
    read([['a', 1], ['a', 2]], [['a', 3]], 'answer'), read([['b', 2]], [['a', 1]], 'answer'), read([['b', 2]], [['a', 1]], 'shipped'), told([]), told([['b', 1], ['a', 2]]), used([]), several(1, 'total', 'totals'), several(0, 'total', 'totals'), billedOf(1, 6), billedOf(0, 0), billedOf(4300, 6800),
    all([]), all(['a']), all(['a', 'b']), all(['a', 'b', 'c']), all(['a', 'b', 'c', 'd']), twice(trace), short(trace), xOfRecord(0), xOfRecord(7), boxText('acme', 1200), boxText('abcdefgh', 1234), boxText('abcdefghi', 1234), boxText('cedarwood', 20000)],
    [[], { totals: [], place: 0, error: '' }, 2, [['10', 3], ['9', 2]], [['a', 2], ['a', 9], ['b', 1]], [['a', 1]], [['a', 1]], [['a', 1], ['a', 2], ['a', 3]], [['a', 1], ['b', 2]], [['b', 2], ['a', 1]], '', 'b 1, a 2', 0, '1 total', '0 totals', '1 token is billed of 6', '0 tokens are billed of 0', '4300 tokens are billed of 6800',
      '', 'a', 'a and b', 'a, b, and c', 'a, b, c, and d', ['acme', 'birch'], ['acme', 'birch'], 42, 770, 'acme 1200', 'abcdefgh 1234', 'abcdefghi ...', 'cedarwood ...']);
  // Other inputs, on which the words fall another way.
  const none = other({ stream: [] }), one = other({ stream: [['acme', 5]] }), sorted = other({ stream: [['acme', 1200], ['acme', 800], ['birch', 500], ['cedar', 2000]] }), both = other({ stream: [['a', 1], ['b', 2], ['a', 3], ['b', 4]] }),
    three = other({ stream: [['a', 1], ['b', 1], ['c', 1], ['a', 1], ['b', 1], ['c', 1]] }), zero = other({ stream: [['a', 0], ['b', 1], ['a', 3]] }), lone = other({ stream: [['a', 1]] }), least = other({ stream: [['a', 5], ['b', 0], ['a', 1]] }), backwards = other({ stream: [['dune', 1], ['cedar', 2], ['birch', 3], ['acme', 4]] }), numbers = other({ stream: [['10', 1], ['9', 2], ['10', 3]] }),
    long = other({ stream: [...data.stream, ['elm', 100], ['fir', 200], ['acme', 50]] }), cut = other({ stream: [['a', 1], ['a', 2], ['a', 3], ['a', 4], ['a', 5], ['a', 6], ['b', 7], ['b', 8], ['b', 9], ['b', 10]] }),
    many = other({ stream: [['a', 1], ['b', 1], ['c', 1], ['d', 1], ['e', 1], ['f', 1], ['g', 1], ['h', 1], ['a', 5]] }), wide = other({ stream: [['cedarwood', 20000], ['acme', 1]] }),
    late = other({ stream: [['a', 1], ['b', 1], ['c', 1], ['d', 1], ['e', 1], ['f', 1], ['g', 1], ['h', 1], ['i', 1], ['a', 9]] }),
    eighth = other({ stream: [['a', 1], ['b', 1], ['c', 1], ['d', 1], ['e', 1], ['f', 1], ['g', 1], ['a', 5]] }), practiceSorted = other({ practice: { first: [['acme', 1]], second: [['birch', 2]] } }),
    practiceOne = other({ practice: { first: [['a', 1]], second: [['a', 2]] } }), practiceLate = other({ practice: { first: [['b', 1], ['c', 2]], second: [['a', 3]] } });
  const end = (given) => drawn(999, given.of);
  assert.deepEqual([none.words.includes('Today 0 records were read, one file after the other.'), none.words.includes('whenever the customer changes: 0 totals for 0 customers. The table'),
    none.words.includes('Here the last total of every customer is all that it used: 0 tokens are billed of 0.'), none.words.includes('Here no customer comes after a later one, so the job runs to its end.'),
    none.words.includes('The records are in order as they are, and one pass is enough.'), none.words.includes('Here there is no record, so no total is written.'), [106, 138, 270, 302].map((y) => boxesOf(end(none), y)), barsOf(end(none)),
    [80, 244].map((y) => onLine(end(none), y)), onLine(end(none), 176), onLine(end(none), 204), end(none).written[0].text, results(end(none)).map((entry) => entry.text)],
    [true, true, true, true, true, true, [[], [], [], []], [], [[], []], [['the table keeps the last total:', 42, DIM]], [['with the rule the job runs to its end: no customer comes after a later one', 42, GREEN]],
      '0 records: 0 tokens billed as shipped, and 0 with the records in order, of 0 used',
      ['as shipped: 0 totals for 0 customers; 0 tokens are billed of 0', 'with the rule: the job runs, and 0 tokens are billed of 0', 'practice: as the file ships the job stops; with the files in their common order it writes 4 totals']],
    'with no record the rows are empty and have no heading, and nothing is refused');
  assert.deepEqual([one.words.includes('Today 1 record was read, one file after the other.'), one.words.includes('whenever the customer changes: 1 total for 1 customer. The table'), one.words.includes('Now every customer gets one total: acme 5. 5 tokens are billed of 5.'),
    [106, 138, 270, 302].map((y) => boxesOf(end(one), y)), end(one).written[0].text, results(end(one)).map((entry) => entry.text)[0], onLine(end(one), 80), onLine(end(one), 244)],
    [true, true, true, [[['acme 5', 42, 96, TRACK, INK]], [['acme 5', 42, 96, RED, BG]], [['acme 5', 42, 96, TRACK, INK]], [['acme 5', 42, 96, GREEN, BG]]], '1 record: 5 tokens billed as shipped, and 5 with the records in order, of 5 used',
      'as shipped: 1 total for 1 customer; 5 tokens are billed of 5', [['the records in the order they were read', 42, DIM]], [['the records in order', 42, DIM]]],
    'one record is said as one, and has one box in every row');
  assert.deepEqual([sorted.words.includes('whenever the customer changes: 3 totals for 3 customers. The table'), sorted.words.includes('Here the last total of every customer is all that it used: 4500 tokens are billed of 4500.'), barsOf(end(sorted)), onLine(end(sorted), 204),
    results(end(sorted)).map((entry) => entry.text)[1], boxesOf(end(sorted), 138), boxesOf(end(sorted), 302), textsOf(end(sorted), 270), onLine(end(sorted), 176).map((entry) => entry[2])],
    [true, true, [], [['with the rule the job runs to its end: no customer comes after a later one', 42, GREEN]], 'with the rule: the job runs, and 4500 tokens are billed of 4500',
      [['acme 2000', 42, 200, RED, BG], ['birch 500', xOf(2), 96, RED, BG], ['cedar 2000', xOf(3), 96, RED, BG]], [['acme 2000', 42, 200, GREEN, BG], ['birch 500', xOf(2), 96, GREEN, BG], ['cedar 2000', xOf(3), 96, GREEN, BG]],
      ['acme 800', 'acme 1200', 'birch 500', 'cedar 2000'], [DIM, INK, INK, INK]],
    'a stream that is sorted is not refused: no bar, the same totals under both rows, and no red total in the table');
  assert.deepEqual([both.words.includes('More than one total is written for a and b.'), both.words.includes('So a is billed 3 tokens where it used 4, and 7 tokens are billed of 10.'), both.words.includes('and writes nothing: record 3 is a, after b.'),
    barsOf(end(both)), onLine(end(both), 176), three.words.includes('More than one total is written for a, b, and c.'), twice(three.traced), short(three.traced), three.words.includes('So a is billed 1 token where it used 2, and 3 tokens are billed of 6.'),
    twice(zero.traced), short(zero.traced), zero.words.includes('More than one total is written for a.'), zero.words.includes('Here the last total of every customer is all that it used: 4 tokens are billed of 4.'), onLine(end(zero), 176).slice(1)],
    [true, true, true, [[xOf(2) - 5, 88, 28, GREEN]], [['the table keeps the last total:', 42, DIM], ['a 3', 266, RED], ['b 4', 362, RED]], true, ['a', 'b', 'c'], ['a', 'b', 'c'], true, ['a'], [], true, true, [['a 3', 266, INK], ['b 1', 362, INK]]],
    'the bar stands before the record that the error names; three customers with two totals each are named with commas, and each is billed for one of its two records; a first total of no tokens is lost without harm');
  assert.deepEqual([lone.words.includes('Here the last total of every customer is all that it used: 1 token is billed of 1.'), lone.words.includes('Now every customer gets one total: a 1. 1 token is billed of 1.'), end(lone).written[0].text,
    results(end(lone)).map((entry) => entry.text).slice(0, 2), least.words.includes('So a is billed 1 token where it used 6, and 1 token is billed of 6.'), end(least).written[0].text, results(end(least)).map((entry) => entry.text)[0],
    onLine(end(least), 176).slice(1)],
    [true, true, '1 record: 1 token billed as shipped, and 1 with the records in order, of 1 used', ['as shipped: 1 total for 1 customer; 1 token is billed of 1', 'with the rule: the job runs, and 1 token is billed of 1'], true,
      '3 records: 1 token billed as shipped, and 6 with the records in order, of 6 used', 'as shipped: 3 totals for 2 customers; 1 token is billed of 6', [['a 1', 266, RED], ['b 0', 362, INK]]],
    'one token is said as one token, in the heading, the captions, and the results');
  assert.deepEqual([backwards.words.includes('Here the last total of every customer is all that it used: 10 tokens are billed of 10.'), backwards.words.includes('and writes nothing: record 2 is cedar, after dune.'),
    backwards.words.includes('The records have to come in order. Here they are sorted, and then one pass is enough.'), onLine(end(backwards), 176), barsOf(end(backwards)), results(end(backwards)).map((entry) => entry.text)[1],
    twice(backwards.traced), short(backwards.traced), textsOf(end(backwards), 302)],
    [true, true, true, [['the table keeps the last total:', 42, DIM], ['dune 1', 266, INK], ['cedar 2', 362, INK], ['birch 3', 458, INK], ['acme 4', 554, INK]], [[xOf(1) - 5, 88, 28, GREEN]],
      'with the rule: the job stops, and with the records in order 10 tokens are billed of 10', [], [], ['acme 4', 'birch 3', 'cedar 2', 'dune 1']],
    'a stream whose customers each come in one run, from the last to the first, is refused though every total is right; its table has the customers as they came');
  assert.deepEqual([numbers.traced.shipped.table, numbers.traced.rule.ordered, numbers.traced.rule.error, onLine(end(numbers), 176), numbers.words.includes('So 10 is billed 3 tokens where it used 4, and 5 tokens are billed of 6.')],
    [[['10', 3], ['9', 2]], [['10', 1], ['10', 3], ['9', 2]], 'record 3 is 10, after 9: the stream is not sorted by customer', [['the table keeps the last total:', 42, DIM], ['10 3', 266, RED], ['9 2', 362, INK]], true],
    'names that are numbers are compared as text, and stay in the table in the order they were written');
  assert.deepEqual([end(long).written[1].text, textsOf(end(long), 106).length, textsOf(end(long), 138), textsOf(end(long), 270), boxesOf(end(long), 302), onLine(end(long), 176).slice(1),
    long.words.includes('whenever the customer changes: 9 totals for 6 customers.'), long.words.includes('So acme is billed 50 tokens where it used 2450, and 4250 tokens are billed of 7150.'),
    [long.of(999).stream, long.of(999).written, long.of(999).ordered, long.of(999).totals], results(end(long)).map((entry) => entry.text)[0]],
    ['a box for each record, a customer and the tokens of one request, and under them a box for each total (the first 8 of 11)', 8, ['acme 2000', 'birch 500', 'cedar 2300', 'acme 400', 'birch 700', 'dune 900'],
      ['acme 50', 'acme 400', 'acme 800', 'acme 1200', 'birch 500', 'birch 700', 'cedar 300', 'cedar 2000'], [['acme 2450', 42, wideOf(4), GREEN, BG], ['birch 1200', xOf(4), wideOf(2), GREEN, BG], ['cedar 2300', xOf(6), wideOf(2), GREEN, BG]],
      [['acme 50', 266, RED], ['birch 700', 362, RED], ['cedar 2300', 458, INK], ['dune 900', 554, INK], ['elm 100', 650, INK], ['fir 200', 746, INK]], true, true, [8, 6, 8, 3], 'as shipped: 9 totals for 6 customers; 4250 tokens are billed of 7150'],
    'of eleven records eight are drawn, with the totals of the runs that begin in them, and the line under the heading says so; the table has room for six customers, and the results count all the records');
  assert.deepEqual([boxesOf(end(cut), 138), boxesOf(end(cut), 302), barsOf(end(cut)), textsOf(end(cut), 106), cut.of(999).written],
    [[['a 21', 42, wideOf(6), RED, BG], ['b 34', xOf(6), wideOf(2), RED, BG]], [['a 21', 42, wideOf(6), GREEN, BG], ['b 34', xOf(6), wideOf(2), GREEN, BG]], [], ['a 1', 'a 2', 'a 3', 'a 4', 'a 5', 'a 6', 'b 7', 'b 8'], 2],
    'a run that goes on beyond the eight boxes is as wide as its boxes, and says the total of all its records');
  assert.deepEqual([onLine(end(many), 176), many.of(999).written, textsOf(end(many), 138).length, barsOf(end(many)), onLine(end(many), 204), textsOf(end(many), 302), onLine(end(late), 176).slice(5), barsOf(end(late)), onLine(end(late), 204), barsOf(end(eighth)),
    onLine(end(eighth), 176).slice(5)],
    [[['the table keeps the last total:', 42, DIM], ['a 5', 266, RED], ['b 1', 362, INK], ['c 1', 458, INK], ['d 1', 554, INK], ['e 1', 650, INK], ['and 3 more', 746, DIM]], 8, 8, [],
      [['with the rule the job stops: record 9 is a, after h', 42, GREEN]], ['a 6', 'b 1', 'c 1', 'd 1', 'e 1', 'f 1', 'g 1'], [['e 1', 650, INK], ['and 4 more', 746, DIM]], [], [['with the rule the job stops: record 10 is a, after i', 42, GREEN]], [[xOf(7) - 5, 88, 28, GREEN]],
      [['e 1', 650, INK], ['and 2 more', 746, DIM]]],
    'a table of more than six customers shows five and counts the others; a stop beyond the eight boxes has its line and no bar, and a stop at the eighth record has its bar');
  assert.deepEqual([boxesOf(end(wide), 106), boxesOf(end(wide), 138), onLine(end(wide), 176).slice(1), textsOf(end(wide), 302)],
    [[['cedarwood ...', 42, 96, TRACK, INK], ['acme 1', xOf(1), 96, TRACK, INK]], [['cedarwood ...', 42, 96, RED, BG], ['acme 1', xOf(1), 96, RED, BG]], [['cedarwood ...', 266, INK], ['acme 1', 362, INK]], ['acme 1', 'cedarwood ...']],
    'what does not fit in a box is cut to ten characters and three dots');
  assert.deepEqual([practiceSorted.words.includes('As the file ships the job runs to its end; with the change it writes 2 totals.'), results(end(practiceSorted)).map((entry) => entry.text)[2],
    practiceOne.words.includes('As the file ships the job runs to its end; with the change it writes 1 total.'), results(end(practiceOne)).map((entry) => entry.text)[2],
    practiceLate.words.includes('As the file ships the job stops at record 3; with the change it writes 3 totals.'), results(end(practiceLate)).map((entry) => entry.text)[2]],
    [true, 'practice: as the file ships the job runs; with the files in their common order it writes 2 totals', true, 'practice: as the file ships the job runs; with the files in their common order it writes 1 total', true,
      'practice: as the file ships the job stops; with the files in their common order it writes 3 totals'],
    'the practice variation says whether the job stops as the file ships, where, and how many totals the answer writes');
  for (const given of [none, one, sorted, both, three, zero, lone, least, backwards, numbers, long, cut, many, wide, late, eighth, practiceSorted, practiceOne, practiceLate]) {
    assert.ok(end(given).written.every((entry) => rightOf(entry) <= W), 'every text of every other input ends inside the picture');
    for (const beat of given.line.beats) assert.ok(/^[A-Z]/.test(beat.caption) && beat.caption.endsWith('.'), beat.caption);
  }
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['start', 'shipped', 'table', 'rule', 'order', 'result', 'practice']);
  assert.deepEqual([timeline.markers, timeline.duration], [timeline.beats.map((beat) => beat.start), timeline.beats.reduce((sum, beat) => sum + beat.duration, 0)], 'a marker at the start of every beat, the first at zero, and no time after the last beat');
  assert.equal(timeline.markers[0], 0);
});

test('captions state the measured results, in the numbers the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['Orbit bills by the tokens of a day. The records come sorted by customer, and the job adds them up in one pass. Today 8 records were read, one file after the other.',
    'As shipped, a total is written whenever the customer changes: 6 totals for 4 customers. More than one total is written for acme and birch.',
    'The table keeps the last total of a customer. So acme is billed 400 tokens where it used 2400, and 4300 tokens are billed of 6800.',
    'With the rule the job looks at the order as it goes. It stops at the first customer that comes after a later one, and writes nothing: record 6 is acme, after cedar.',
    'The records have to come in order. Here they are sorted, and then one pass is enough.',
    'Now every customer gets one total: acme 2400, birch 1200, cedar 2300, dune 900. 6800 tokens are billed of 6800.',
    'Practice variation: read two sorted files in their common order, so that nothing has to be sorted again. As the file ships the job stops at record 6; with the change it writes 4 totals.']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ['8 records of two files, read one after the other\n\n',
    'as shipped, a total is written whenever the customer changes\n  acme 2000, birch 500, cedar 2300, acme 400, birch 700, dune 900\n  the table keeps the last total of a customer: acme 400, birch 700, cedar 2300, dune 900\n  4300 tokens are billed, of 6800 that were used\n',
    'with the rule, a customer that comes after a later one stops the job\n  refused: record 6 is acme, after cedar: the stream is not sorted by customer\n  with the records in order: acme 2400, birch 1200, cedar 2300, dune 900\n  6800 tokens are billed, of 6800 that were used\nOK\n',
    `${trace.stream.length} records of two files`, `  ${told(trace.shipped.written)}\n`, `of a customer: ${told(trace.shipped.table)}\n`, `  ${trace.shipped.billed} tokens are billed, of ${trace.used} that were used\n`, `  refused: ${trace.rule.error}\n`,
    `  with the records in order: ${told(trace.rule.totals)}\n`, `  ${trace.rule.billed} tokens are billed, of ${trace.used} that were used\nOK\n`])
    assert.ok(output.includes(printed), printed);
  assert.equal(practiceOutput, '8 records in their common order\nacme 2400, birch 1000, cedar 2300, dune 900\n6600 tokens are billed, of 6600 that were used\nOK\n');
  assert.equal(practiceOutput, `${trace.practice.answer.stream.length} records in their common order\n${told(trace.practice.answer.totals)}\n${used(trace.practice.answer.stream)} tokens are billed, of ${used(trace.practice.answer.stream)} that were used\nOK\n`);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('the records come in one after another, and as shipped a total is written for every run: six totals for four customers', () => {
  const early = drawn(0.1);
  assert.deepEqual([early.rects.filter((rect) => rect.y < 430), early.written.filter((entry) => entry.y < 60).map((entry) => [entry.text, entry.x, entry.y, entry.color]), early.written.filter((entry) => entry.y > 60 && entry.y < 430)],
    [[], [['8 records: 4300 tokens billed as shipped, and 6800 with the records in order, of 6800 used', 28, 30, INK], ['a box for each record, a customer and the tokens of one request, and under them a box for each total', 28, 50, DIM]], []]);
  const some = drawn(beatOf('start').start + 1.2, still);
  assert.deepEqual([scene(beatOf('start').start + 1.2).stream, boxesOf(some, 106), onLine(some, 80), boxesOf(some, 138)], [3, wantedRecords(expected.stream, 3), [['the records in the order they were read', 42, DIM]], []],
    'the records come in one after another, from the left');
  const start = drawn(endOf('start'));
  assert.deepEqual([boxesOf(start, 106), textsOf(start, 106), boxesOf(start, 138), onLine(start, 176)],
    [wantedRecords(expected.stream, 8), ['acme 1200', 'acme 800', 'birch 500', 'cedar 2000', 'cedar 300', 'acme 400', 'birch 700', 'dune 900'], [], []]);
  const part = drawn(beatOf('shipped').start + 1.0, still);
  assert.deepEqual([scene(beatOf('shipped').start + 1.0).written, boxesOf(part, 138), boxesOf(part, 106).length], [2, wantedTotals(SHIPPED, 2, RED), 8], 'the totals come in run by run');
  const shipped = drawn(endOf('shipped'));
  assert.deepEqual([boxesOf(shipped, 138), onLine(shipped, 176), results(shipped).length, barsOf(shipped)],
    [[['acme 2000', 42, 200, RED, BG], ['birch 500', 250, 96, RED, BG], ['cedar 2300', 354, 200, RED, BG], ['acme 400', 562, 96, RED, BG], ['birch 700', 666, 96, RED, BG], ['dune 900', 770, 96, RED, BG]], [], 0, []],
    'six red totals, each under the records that it adds up: two of acme and two of birch');
  assert.deepEqual(boxesOf(shipped, 138), wantedTotals(SHIPPED, 6, RED));
  const table = drawn(beatOf('table').start + 1.2);
  assert.deepEqual([onLine(table, 176), results(table).length, onLine(drawn(beatOf('table').start + 0.4), 176)], [TABLE_LINE, 0, []], 'the table: the last total of acme and of birch in red, which is not what they used');
  const fading = results(drawn(beatOf('table').start + 2.65));
  assert.deepEqual([fading.length, Math.round(fading[0].alpha * 100)], [1, 50], 'a result fades in: half there in the middle of its half second');
  const tabled = drawn(endOf('table'));
  assert.deepEqual([results(tabled).map((entry) => [entry.text, entry.color]), barsOf(tabled), onLine(tabled, 204), X_NOTE, ROW, Y, TABLE],
    [[['as shipped: 6 totals for 4 customers; 4300 tokens are billed of 6800', RED]], [], [], 28, { left: 42, pitch: 104, wide: 96, high: 20, up: 14, most: 8 },
      { head: 80, stream: 106, shipped: 138, table: 176, rule: 204, order: 244, ordered: 270, totals: 302 }, { left: 266, pitch: 96, most: 6 }]);
  assert.deepEqual([xOf(7) + 96 < W, 13 * 6.3 * 1.1 < 96, 42 + 31 * 6.3 * 1.1 < 266, 266 + 5 * 96 + 13 * 6.3 * 1.1 < W, 13 * 6.3 * 1.1 < 96, 80 + 3 < 106 - 14, 106 + 6 < 138 - 14, 138 + 6 < 176 - 9, 204 + 3 < 244 - 9, 244 + 3 < 270 - 14, 302 + 6 < 364 - 9],
    [true, true, true, true, true, true, true, true, true, true, true],
    'eight boxes end before the right edge, a text of thirteen characters has room in a box and in a place of the table, the label of the table ends before its first place, and the rows do not touch');
});

test('the rule stops at the sixth record, and with the records in order every customer gets one total', () => {
  const before = drawn(beatOf('rule').start + 0.3);
  assert.deepEqual([barsOf(before), onLine(before, 204)], [[], []]);
  const rule = drawn(endOf('rule'));
  assert.deepEqual([barsOf(rule), onLine(rule, 204), boxesOf(rule, 270), onLine(rule, 244), boxesOf(rule, 138).length], [STOP_BAR, STOP_LINE, [], [], 6],
    'a green bar before the sixth record, the first that comes after a later customer, and the message of the error');
  assert.deepEqual([STOP_BAR[0][0], xOf(4) + 96 < STOP_BAR[0][0], STOP_BAR[0][0] + 2 < xOf(5)], [557, true, true], 'the bar stands in the gap between the fifth and the sixth record');
  const part = drawn(beatOf('order').start + 1.2, still);
  assert.deepEqual([scene(beatOf('order').start + 1.2).ordered, boxesOf(part, 270), onLine(part, 244), boxesOf(part, 302)], [3, wantedRecords(expected.rule.ordered, 3), [['the records in order', 42, DIM]], []]);
  const order = drawn(endOf('order'));
  assert.deepEqual([boxesOf(order, 270), textsOf(order, 270), boxesOf(order, 302)],
    [wantedRecords(expected.rule.ordered, 8), ['acme 400', 'acme 800', 'acme 1200', 'birch 500', 'birch 700', 'cedar 300', 'cedar 2000', 'dune 900'], []], 'the same eight records, by customer and then by tokens');
  const some = drawn(beatOf('result').start + 1.0, still);
  assert.deepEqual([scene(beatOf('result').start + 1.0).totals, boxesOf(some, 302)], [2, wantedTotals(RULED, 2, GREEN)]);
  const result = drawn(endOf('result'));
  assert.deepEqual([boxesOf(result, 302), results(result).map((entry) => [entry.text, entry.color]), results(drawn(beatOf('result').start + 2.2)).length],
    [[['acme 2400', 42, 304, GREEN, BG], ['birch 1200', 354, 200, GREEN, BG], ['cedar 2300', 562, 200, GREEN, BG], ['dune 900', 770, 96, GREEN, BG]],
      [['as shipped: 6 totals for 4 customers; 4300 tokens are billed of 6800', RED], ['with the rule: the job stops, and with the records in order 6800 tokens are billed of 6800', GREEN]], 1],
    'four green totals, one for every customer');
  assert.deepEqual(boxesOf(result, 302), wantedTotals(RULED, 4, GREEN));
  // The numbers of the boxes add up: the green totals to every token, and the last red total of every customer to the tokens billed as shipped.
  const number = (text) => Number(text.split(' ')[1]);
  const last = new Map(textsOf(result, 138).map((text) => [text.split(' ')[0], number(text)]));
  assert.deepEqual([textsOf(result, 302).reduce((sum, text) => sum + number(text), 0), textsOf(result, 106).reduce((sum, text) => sum + number(text), 0), [...last.values()].reduce((sum, value) => sum + value, 0)], [6800, 6800, 4300]);
});

test('the practice variation has a line and a result', () => {
  assert.deepEqual([onLine(drawn(endOf('result')), 364), onLine(drawn(endOf('practice')), 364), results(drawn(endOf('practice'))).map((entry) => [entry.text, entry.color])[2], results(drawn(beatOf('practice').start + 2.4)).length],
    [[], [['practice: read two sorted files in their common order, so that one pass is enough', 28, AMBER]], ['practice: as the file ships the job stops; with the files in their common order it writes 4 totals', AMBER], 2]);
});

test('the steps come in order: the records, the totals as shipped, the table, the stop, the records in order, their totals, and the practice variation', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where = `at ${t.toFixed(2)}`;
    assert.ok([now.stream, now.written, now.ordered, now.totals].every(Number.isInteger) && now.stream >= 0 && now.stream <= 8 && now.written >= 0 && now.written <= 6 && now.ordered >= 0 && now.ordered <= 8 && now.totals >= 0 && now.totals <= 4, where);
    assert.ok([now.table, now.shippedLine, now.stop, now.ruleLine, now.practice, now.practiceLine].every((value) => value >= 0 && value <= 1), where);
    if (now.written > 0) assert.equal(now.stream, 8, where);
    if (now.table > 0) assert.equal(now.written, 6, where);
    if (now.shippedLine > 0) assert.equal(now.table, 1, where);
    if (now.stop > 0) assert.equal(now.shippedLine, 1, where);
    if (now.ordered > 0) assert.equal(now.stop, 1, where);
    if (now.totals > 0) assert.equal(now.ordered, 8, where);
    if (now.ruleLine > 0) assert.equal(now.totals, 4, where);
    if (now.practice > 0) assert.equal(now.ruleLine, 1, where);
    if (now.practiceLine > 0) assert.equal(now.practice, 1, where);
  }
  assert.deepEqual([scene(beatOf('start').start + 0.3).stream, scene(beatOf('start').start + 0.5).stream, scene(beatOf('shipped').start + 0.3).written, scene(beatOf('shipped').start + 0.5).written, scene(beatOf('order').start + 0.3).ordered,
    scene(beatOf('order').start + 0.5).ordered, scene(beatOf('result').start + 0.3).totals, scene(beatOf('result').start + 0.5).totals],
    [0, 1, 0, 1, 0, 1, 0, 1], 'the first record and the first total are there as soon as their step begins, and not one step later');
  // At every moment the picture agrees with itself: the records that have come in, the totals that are written so
  // far, the bar and the line of the stop, and each line of text with its step.
  for (let t = 0; t <= timeline.duration; t += 0.1) {
    const picture = drawn(t, still);
    const now = scene(t);
    const where = `at ${t.toFixed(1)}`;
    assert.deepEqual([boxesOf(picture, 106), boxesOf(picture, 138), boxesOf(picture, 270), boxesOf(picture, 302), barsOf(picture), onLine(picture, 204), onLine(picture, 176)],
      [wantedRecords(expected.stream, now.stream), wantedTotals(SHIPPED, now.written, RED), wantedRecords(expected.rule.ordered, now.ordered), wantedTotals(RULED, now.totals, GREEN), now.stop > 0 ? STOP_BAR : [], now.stop > 0 ? STOP_LINE : [],
        now.table > 0 ? TABLE_LINE : []], where);
    assert.deepEqual([onLine(picture, 80).length, onLine(picture, 244).length, onLine(picture, 364).length, results(picture).length, picture.rects.filter((rect) => rect.y < 430).length],
      [now.stream > 0 ? 1 : 0, now.ordered > 0 ? 1 : 0, now.practice > 0 ? 1 : 0, (now.shippedLine > 0 ? 1 : 0) + (now.ruleLine > 0 ? 1 : 0) + (now.practiceLine > 0 ? 1 : 0), now.stream + now.written + now.ordered + now.totals + (now.stop > 0 ? 1 : 0)], where);
    assert.ok(picture.written.every((entry) => rightOf(entry) <= W && !entry.text.endsWith('more') && !entry.text.endsWith('...')), where);
    assert.ok(picture.written.filter((entry) => entry.y === 451 || entry.y < 345).every((entry) => entry.alpha === 1), `what does not fade in is drawn in full, ${where}`);
  }
});

test('the final scene holds both rows with their totals, the table, the stop, and the three results, and drawScene runs against a bare 2D context at sampled moments', () => {
  const end = scene(timeline.duration);
  assert.deepEqual([end.finished, scene(timeline.duration - 0.01).finished, end.t, scene(-5).t, scene(999).t, end.beat, end.beatIndex, scene(0).beat, scene(0).beatIndex, end.caption === timeline.beats[6].caption, end.trace === trace],
    [true, false, timeline.duration, 0, timeline.duration, 'practice', 6, 'start', 0, true, true]);
  assert.deepEqual([kinds.map((kind) => scene(beatOf(kind).start).beat), W, H, STEP_MS], [kinds, 900, 486, 50], 'a beat is on from its first moment');
  const fields = (now) => [now.stream, now.written, now.table, now.shippedLine, now.stop, now.ordered, now.totals, now.ruleLine, now.practice, now.practiceLine];
  assert.deepEqual(fields(end), [8, 6, 1, 1, 1, 8, 4, 1, 1, 1]);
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
  assert.deepEqual([...calls].sort(), ['fillRect', 'fillText']);
  // In motion the picture draws its rings as well: each a path, closed around a box or around a part of a text that
  // the canvas measures.
  const moving = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.05) drawScene(moving.ctx, scene(t));
  assert.deepEqual([...moving.calls].sort(), ['beginPath', 'fillRect', 'fillText', 'measureText', 'rect', 'stroke']);
  const said = written.map((entry) => entry.text);
  for (const text of ['8 records: 4300 tokens billed as shipped, and 6800 with the records in order, of 6800 used', 'a box for each record, a customer and the tokens of one request, and under them a box for each total',
    'the records in the order they were read', 'acme 1200', 'cedar 300', 'acme 2000', 'birch 700', 'the table keeps the last total:', 'with the rule the job stops: record 6 is acme, after cedar', 'the records in order', 'cedar 2000', 'acme 2400', 'birch 1200',
    'practice: read two sorted files in their common order, so that one pass is enough', 'as shipped: 6 totals for 4 customers; 4300 tokens are billed of 6800',
    'with the rule: the job stops, and with the records in order 6800 tokens are billed of 6800', 'practice: as the file ships the job stops; with the files in their common order it writes 4 totals', 'a record', 'a total as shipped',
    'a total with the records in order', 'the rule stops here', 'practice']) assert.ok(said.includes(text), text);
  assert.deepEqual(written.filter((entry) => entry.y > 376 && entry.y < 430).map((entry) => [entry.color, entry.x, entry.y]), [[RED, X_NOTE, 386], [GREEN, X_NOTE, 404], [AMBER, X_NOTE, 422]]);
  const last = drawn(timeline.duration);
  // Every text of the last frame: the heading and the line under it, the head of the upper row, eight records and six totals, the label of the table and its four customers, the line of the stop, the head of the lower row, eight
  // records and four totals, the practice line, three results, and five labels of the key. Every box: eight records and six totals, the bar, eight records and four totals, and the five of the key.
  assert.deepEqual([last.written.length, 2 + 1 + 8 + 6 + 5 + 1 + 1 + 8 + 4 + 1 + 3 + 5, last.rects.length, 8 + 6 + 1 + 8 + 4 + 5], [45, 45, 32, 32]);
  assert.deepEqual([boxesOf(last, 106), boxesOf(last, 138), boxesOf(last, 270), boxesOf(last, 302), barsOf(last), onLine(last, 176), onLine(last, 204), onLine(last, 80), onLine(last, 244)],
    [wantedRecords(expected.stream, 8), wantedTotals(SHIPPED, 6, RED), wantedRecords(expected.rule.ordered, 8), wantedTotals(RULED, 4, GREEN), STOP_BAR, TABLE_LINE, STOP_LINE, [['the records in the order they were read', 42, DIM]],
      [['the records in order', 42, DIM]]]);
  assert.deepEqual([last.rects.filter((rect) => rect.y > 430).map((rect) => [rect.x, rect.y, rect.w, rect.h, rect.color]), last.written.filter((entry) => entry.y === 451).map((entry) => [entry.text, entry.x, entry.color])],
    [[[29, 442, 16, 10, TRACK], [140, 442, 16, 10, RED], [320, 442, 16, 10, GREEN], [600, 441, 2, 12, GREEN], [778, 444, 18, 6, AMBER]],
      [['a record', 52, DIM], ['a total as shipped', 163, DIM], ['a total with the records in order', 343, DIM], ['the rule stops here', 610, DIM], ['practice', 803, DIM]]], 'the key');
  assert.deepEqual([last.written.filter((entry) => entry.y < 60).map((entry) => [entry.x, entry.y, entry.color]), last.written.every((entry) => entry.alpha === 1), 803 + 8 * 6.3 * 1.1 < W, 610 + 19 * 6.3 * 1.1 < 778, 343 + 33 * 6.3 * 1.1 < 600,
    163 + 18 * 6.3 * 1.1 < 320, 52 + 8 * 6.3 * 1.1 < 140], [[[28, 30, INK], [28, 50, DIM]], true, true, true, true, true, true]);
  assert.deepEqual([last.clears, last.written.every((entry) => entry.font === `${entry.y === 30 ? 13 : 10.5}px ui-monospace, Menlo, Consolas, monospace` && entry.base === 'alphabetic'), drawn(11.2).clears],
    [[[0, 0, BG, 1, 0]], true, [[0, 0, BG, 1, 0]]], 'the canvas is cleared once, before anything is drawn; the heading is larger than every other text');
  const picture = (seconds) => { const out = drawn(seconds); return JSON.stringify([out.written, out.rects]); };
  assert.equal(picture(timeline.duration), picture(timeline.duration + 60), 'the still picture is the frame the animation rests on');
});

// ---------------------------------------------------------------- motion

const when = (kind, seconds) => beatOf(kind).start + seconds;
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
// One part through the moments of a step: when it is drawn, and where.
const track = (moments, pick) => moments.map(([t, picture]) => [t, pick(picture)]).filter(([, item]) => item);
// A part that drops (or, with `below`, rises) DROP px into its place and settles there within `soon` seconds of coming
// in, fading in as it comes; gives when it was first drawn.
const settlesOn = (items, rest, what, below = false, soon = 0.4) => {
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
// A text anywhere from DROP px above its place (or, with `below`, under it); and the box of a record, which stands 14
// above the line of its row, anywhere from DROP px above its place.
const textOf = (text, x, y, below = false) => (picture) => picture.texts.find((item) => item.alpha > 0 && item.text === text && within(item.x, x, 1e-6) && (below ? item.y >= y && item.y <= y + DROP : item.y <= y && item.y >= y - DROP));
const boxAt = (x, y) => (picture) => picture.rects.find((item) => item.alpha > 0 && item.color === TRACK && item.h === 20 && within(item.x, x, 1e-6) && item.y <= y - 14 && item.y >= y - 14 - DROP);
// A ring that closes in on a box from CLOSE_IN px out, in its colour, and fades once it has closed; gives when it was first drawn.
const closesOn = (moments, color, box, what) => {
  const own = (picture) => picture.paths.find((item) => item.kind === 'stroke' && item.color === color && item.alpha > 0 && within((item.box[0] + item.box[2]) / 2, box[0] + box[2] / 2, 1e-6)
    && within((item.box[1] + item.box[3]) / 2, box[1] + box[3] / 2, 1e-6) && within(item.box[3] - item.box[1] - (item.box[2] - item.box[0]), box[3] - box[2], 1e-6));
  const items = moments.map(([t, picture]) => [t, own(picture)]).filter(([, item]) => item);
  const widths = items.map(([, item]) => item.box[2] - item.box[0]);
  assert.ok(widths.length > 0, `${what} is ringed`);
  oneWay(widths.map((w) => -w), `the ring on ${what}`);
  assert.ok(howMany(widths) >= 5 && within(widths[0], box[2] + 2 * CLOSE_IN, 0.6) && within(widths.at(-1), box[2], 1e-6), `the ring on ${what} is seen closing in`);
  assert.ok(items.find(([, item]) => within(item.box[2] - item.box[0], box[2], 1e-6))[0] - items[0][0] <= 0.35, `the ring on ${what} has closed within 0.35 seconds of coming in`);
  const alphas = items.filter(([, item]) => within(item.box[2] - item.box[0], box[2], 1e-6)).map(([, item]) => item.alpha);
  oneWay(alphas.map((alpha) => -alpha), `the ring on ${what}, fading`);
  assert.ok(alphas[0] === 1 && alphas.at(-1) < 0.1, `the ring on ${what} fades once it has closed`);
  return items[0][0];
};
// The rings drawn in a step, each once, by colour and centre: a centre within half a pixel of one already found is the
// same ring, whatever the rounding of its sides.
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
// Worked out here, where the canvas cannot measure and a sign is 6.3 px wide: the box of a part of a line of text,
// `pad` px out; of the records `first` to `last` of a row; and of a total of `count` records from `first`.
const partBox = (x, y, before, text, pad) => [x + before.length * 6.3 - pad, y - 9 - pad, text.length * 6.3 + 2 * pad, 11 + 2 * pad];
const spanBox = (y, first, last, pad) => [xOf(first) - pad, y - 14 - pad, (last - first) * 104 + 96 + 2 * pad, 20 + 2 * pad];
const totalBox = (y, first, count, pad) => [xOf(first) - pad, y - 14 - pad, wideOf(count) + 2 * pad, 20 + 2 * pad];
// A row of records coming in: each box and its text drop into their place together, one record every `gap` seconds
// from `start`; gives when each came.
const recordsCome = (moments, row, y, kind, gap, start) => {
  const came = row.map(([customer, tokens], place) => {
    const box = settlesOn(track(moments, boxAt(xOf(place), y)), y - 14, `the box of record ${place + 1}`);
    assert.ok(within(settlesOn(track(moments, textOf(`${customer} ${tokens}`, xOf(place) + 48, y)), y, `the text of record ${place + 1}`), box), 'the box and its text together');
    const landed = track(moments, boxAt(xOf(place), y)).find(([, item]) => within(item.y, y - 14))[0];
    assert.ok(landed - box >= gap - 0.05, `record ${place + 1} takes its whole turn to come in`);
    return box;
  });
  assert.ok(came.every((t, place) => within(t, when(kind, start + gap * place), 0.03)), `a record every ${gap} seconds`);
  return came;
};
// A row of totals growing: each from its left to the width of its records as it fades in, its text in its place with
// it, one total every `gap` seconds from `start`; gives when each came.
const totalsGrow = (moments, runs, y, color, kind, gap, start) => {
  const came = runs.map(([text, first, count]) => {
    const items = track(moments, (picture) => picture.rects.find((item) => item.color === color && item.alpha > 0 && item.h === 20 && item.y === y - 14 && within(item.x, xOf(first), 1e-6)));
    const widths = items.map(([, item]) => item.w), alphas = items.map(([, item]) => item.alpha);
    oneWay(widths, `the total ${text}, growing`);
    assert.ok(howMany(widths) >= 5 && widths[0] < wideOf(count) / 4 && within(widths.at(-1), wideOf(count)), `the total ${text} grows from its left to the width of its records`);
    smooth(widths, `the total ${text}`);
    assert.ok(items.find(([, item]) => within(item.w, wideOf(count)))[0] - items[0][0] >= gap - 0.05, `the total ${text} takes its whole turn to grow`);
    oneWay(alphas, `the total ${text}, fading in`);
    assert.ok(alphas[0] < 0.2 && alphas.at(-1) === 1, `the total ${text} fades in as it grows`);
    const words = track(moments, (picture) => picture.texts.find((item) => item.alpha > 0 && item.text === text && item.y === y && within(item.x, xOf(first) + wideOf(count) / 2, 1e-6)));
    assert.ok(words.length > 0 && within(words[0][0], items[0][0]) && words.every(([, item]) => item.color === BG), `the text of ${text} comes with it, in its place`);
    return items[0][0];
  });
  assert.ok(came.every((t, at) => within(t, when(kind, start + gap * at), 0.03)), `a total every ${gap} seconds`);
  return came;
};

test('in motion each record drops into its place as it fades in, its box and its text together, one every 0.3 seconds, with the head of the row; a white ring closes on the five records of the first file once the fifth has come in, and then on the three of the second', () => {
  const moments = momentsOf(beatOf('start'));
  const came = recordsCome(moments, data.stream, 106, 'start', 0.3, 0.4);
  assert.ok(within(settlesOn(track(moments, textOf('the records in the order they were read', 42, 80)), 80, 'the head of the row'), came[0]), 'the head with the first record');
  const first = closesOn(moments, INK, spanBox(106, 0, 4, 4), 'the five records of the first file');
  const second = closesOn(moments, INK, spanBox(106, 5, 7, 4), 'the three records of the second file');
  assert.ok(first > came[4] + 0.3 && first < came[5] + 0.3 && second > came[7] + 0.3, 'each file once its last record has come in');
  assert.equal(ringsOf(moments).length, 2, 'two rings in this step');
});

test('in motion each red total grows from its left under the records that it adds up as it fades in, with its text, run by run; then red rings close on the two totals of acme, and then on the two of birch', () => {
  const moments = momentsOf(beatOf('shipped'));
  const came = totalsGrow(moments, SHIPPED, 138, RED, 'shipped', 0.4, 0.4);
  const acme = [0, 3].map((at) => closesOn(moments, RED, totalBox(138, SHIPPED[at][1], SHIPPED[at][2], 3), `the total ${SHIPPED[at][0]}`));
  const birch = [1, 4].map((at) => closesOn(moments, RED, totalBox(138, SHIPPED[at][1], SHIPPED[at][2], 3), `the total ${SHIPPED[at][0]}`));
  assert.ok(within(acme[0], acme[1]) && within(birch[0], birch[1]) && acme[0] > came[5] + 0.4 && birch[0] > acme[0] + 0.5, 'acme and then birch, once every total is written');
  assert.equal(ringsOf(moments).length, 4, 'four rings in this step');
});

test('in motion the label and each customer of the table drop into place one after another as they fade in; white rings close on the last total of every customer, which the table keeps; then a red ring on what it keeps of acme, with white rings on the three records of acme; the line as shipped rises in, and a red ring closes on what it bills', () => {
  const moments = momentsOf(beatOf('table'));
  const came = TABLE_LINE.map(([text, x]) => settlesOn(track(moments, textOf(text, x, 176)), 176, `${text} in the table`));
  came.forEach((t, at) => at === 0 || assert.ok(t > came[at - 1] + 0.05, 'one after another'));
  assert.ok(within(came[0], when('table', 0.5), 0.03) && came.at(-1) < when('table', 0.9), 'all of them begin within the first second');
  const kept = [3, 4, 2, 5].map((at) => closesOn(moments, INK, totalBox(138, SHIPPED[at][1], SHIPPED[at][2], 3), `the last total ${SHIPPED[at][0]}`));
  const acme = closesOn(moments, RED, partBox(266, 176, '', 'acme 400', 2), 'acme 400 in the table');
  const used = [0, 1, 5].map((place) => closesOn(moments, INK, spanBox(106, place, place, 3), `record ${place + 1}, of acme`));
  const line = settlesOn(track(moments, textOf('as shipped: 6 totals for 4 customers; 4300 tokens are billed of 6800', 28, 386, true)), 386, 'the line as shipped', true, 0.6);
  const billed = closesOn(moments, RED, partBox(28, 386, 'as shipped: 6 totals for 4 customers; ', '4300 tokens are billed of 6800', 2), 'the tokens billed as shipped');
  assert.ok(kept.every((t) => within(t, kept[0])) && kept[0] > came.at(-1) + 0.3 && used.every((t) => within(t, acme)) && acme > kept[0] + 0.5 && line > acme && billed > line + 0.5,
    'what the table keeps once it stands, then acme, then the line and what it bills');
  assert.equal(ringsOf(moments).length, 4 + 1 + 3 + 1, 'nine rings in this step');
});

test('in motion the bar of the rule grows from its middle as it fades in, and the line of the rule drops in with it; then a green ring closes on record 6, where the rule stops, a white ring on record 5 before it, and a green ring on what the line says', () => {
  const moments = momentsOf(beatOf('rule'));
  const bars = track(moments, (picture) => picture.rects.find((item) => item.color === GREEN && item.w === 2 && item.alpha > 0 && item.y < 430));
  const heights = bars.map(([, item]) => item.h);
  oneWay(heights, 'the bar, growing');
  assert.ok(howMany(heights) >= 5 && heights[0] < 28 / 4 && within(heights.at(-1), 28) && bars.every(([, item]) => within(item.y + item.h / 2, 102) && within(item.x, xOf(5) - 5)), 'the bar grows from its middle to its full height');
  smooth(heights, 'the bar');
  const line = settlesOn(track(moments, textOf('with the rule the job stops: record 6 is acme, after cedar', 42, 204)), 204, 'the line of the rule', false, 0.6);
  assert.ok(within(line, bars[0][0]) && within(line, when('rule', 0.5), 0.03), 'the bar and the line together, at half a second');
  const at = closesOn(moments, GREEN, spanBox(106, 5, 5, 3), 'record 6, where the rule stops');
  const before = closesOn(moments, INK, spanBox(106, 4, 4, 3), 'record 5, before it');
  const said = closesOn(moments, GREEN, partBox(42, 204, 'with the rule the job stops: ', 'record 6 is acme, after cedar', 2), 'what the line says');
  assert.ok(at > line + 0.5 && before > at + 0.4 && said > before + 0.4, 'the record, the one before it, and what the line says');
  assert.equal(ringsOf(moments).length, 3, 'three rings in this step');
});

test('in motion the records in order drop into the lower row one every 0.3 seconds, with the head of the row; then white rings close on the records of each customer, one customer after another from the left', () => {
  const moments = momentsOf(beatOf('order'));
  const came = recordsCome(moments, expected.rule.ordered, 270, 'order', 0.3, 0.4);
  assert.ok(within(settlesOn(track(moments, textOf('the records in order', 42, 244)), 244, 'the head of the row'), came[0]), 'the head with the first record');
  const runs = [[0, 2], [3, 4], [5, 6], [7, 7]].map(([first, last]) => closesOn(moments, INK, spanBox(270, first, last, 4), `records ${first + 1} to ${last + 1}`));
  runs.forEach((t, k) => k === 0 || assert.ok(t > runs[k - 1] + 0.15, 'one customer after another'));
  assert.ok(runs[0] > came[7] + 0.3, 'once every record stands');
  assert.equal(ringsOf(moments).length, 4, 'four rings in this step');
});

test('in motion each green total grows from its left as it fades in, one every 0.4 seconds; green rings close on all four once every one is written; the line of the rule rises in, and a green ring closes on what it bills', () => {
  const moments = momentsOf(beatOf('result'));
  const came = totalsGrow(moments, RULED, 302, GREEN, 'result', 0.4, 0.4);
  const every = RULED.map(([text, first, count]) => closesOn(moments, GREEN, totalBox(302, first, count, 3), `the total ${text}`));
  const line = settlesOn(track(moments, textOf('with the rule: the job stops, and with the records in order 6800 tokens are billed of 6800', 28, 404, true)), 404, 'the line of the rule', true, 0.6);
  const billed = closesOn(moments, GREEN, partBox(28, 404, 'with the rule: the job stops, and with the records in order ', '6800 tokens are billed of 6800', 2), 'the tokens billed with the rule');
  assert.ok(every.every((t) => within(t, every[0])) && every[0] > came[3] + 0.4 && line > every[0] && billed > line + 0.5, 'the four totals once they stand, then the line and what it bills');
  assert.equal(ringsOf(moments).length, 5, 'five rings in this step');
});

test('in motion the practice line rises in and an amber ring closes on what it reads; then the line of the practice rises in, and amber rings close on how the job ends as the file ships and on how many totals the change writes', () => {
  const moments = momentsOf(beatOf('practice'));
  const note = settlesOn(track(moments, textOf('practice: read two sorted files in their common order, so that one pass is enough', 28, 364, true)), 364, 'the practice line', true, 0.6);
  const read = closesOn(moments, AMBER, partBox(28, 364, 'practice: ', 'read two sorted files in their common order', 2), 'what the practice reads');
  const text = 'practice: as the file ships the job stops; with the files in their common order it writes 4 totals';
  const line = settlesOn(track(moments, textOf(text, 28, 422, true)), 422, 'the line of the practice', true, 0.6);
  const stops = closesOn(moments, AMBER, partBox(28, 422, 'practice: as the file ships the job ', 'stops', 2), 'how the job ends as the file ships');
  const four = closesOn(moments, AMBER, partBox(28, 422, text.slice(0, -'4 totals'.length), '4 totals', 2), 'how many totals the change writes');
  assert.ok(read > note + 0.5 && line > read && stops > line + 0.5 && four > stops + 0.25, 'the practice line and what it reads, then the line of the practice and its two parts in turn');
  assert.equal(ringsOf(moments).length, 3, 'three rings in this step');
});

test('every step ends on the picture at rest: no ring is left, every part is either not there yet or in place, and the frame is the one drawn without motion', () => {
  assert.deepEqual([DROP, CLOSE_IN], [8, 6], 'a part comes 8 px into its place, and a ring closes in from 6 px out');
  const picture = (out) => JSON.stringify([out.rects, out.strokes, out.texts, out.paths]);
  for (const beat of timeline.beats) {
    const end = beat.start + beat.duration - 1e-6;
    const { motion } = scene(end);
    assert.deepEqual(motion.rings, [], `${beat.kind}: no ring`);
    const values = [...motion.records, ...motion.written, ...motion.ordered, ...motion.totals, ...motion.table, ...Object.values(motion.texts)];
    assert.ok(values.length === 8 + 6 + 8 + 4 + 5 + 5 && values.every((value) => value === 0 || value === 1), `${beat.kind}: every part is either not there yet or in place`);
    assert.equal(picture(drawnAt(end)), picture(restingAt(end)), `${beat.kind}: the moving picture ends on the picture at rest`);
  }
});

test('for other streams too every step ends on the picture at rest, and the rings follow the stream: a sorted one, one that breaks early, a long one, one that stops beyond the boxes, one with a full table, and none', () => {
  const picture = (out) => JSON.stringify([out.rects, out.strokes, out.texts, out.paths]);
  const sorted = other({ stream: [['acme', 1200], ['acme', 800], ['birch', 500], ['cedar', 2000]] }), both = other({ stream: [['a', 1], ['b', 2], ['a', 3], ['b', 4]] }),
    long = other({ stream: [...data.stream, ['elm', 100], ['fir', 200], ['acme', 50]] }), late = other({ stream: [['a', 1], ['b', 1], ['c', 1], ['d', 1], ['e', 1], ['f', 1], ['g', 1], ['h', 1], ['i', 1], ['a', 9]] }),
    many = other({ stream: [['a', 1], ['b', 1], ['c', 1], ['d', 1], ['e', 1], ['f', 1], ['g', 1], ['h', 1], ['a', 5]] }), none = other({ stream: [] }),
    cut = other({ stream: [['a', 1], ['a', 2], ['a', 3], ['a', 4], ['a', 5], ['a', 6], ['b', 7], ['b', 8], ['b', 9], ['b', 10]] });
  for (const some of [sorted, both, long, late, many, none, cut]) {
    for (const beat of some.line.beats) {
      const end = beat.start + beat.duration - 1e-6;
      assert.deepEqual(some.of(end).motion.rings, [], `${beat.kind}: no ring`);
      assert.equal(picture(drawnAt(end, some.of)), picture(restingAt(end, some.of)), `${beat.kind}: the picture at rest`);
    }
  }
  const count = (some, kind) => ringsOf(momentsOf(some.line.beats.find((beat) => beat.kind === kind), some.of)).length;
  // Sorted: one stretch, no customer written twice, nobody billed short, and the rule runs to its end.
  assert.deepEqual(['start', 'shipped', 'table', 'rule', 'order', 'result', 'practice'].map((kind) => count(sorted, kind)), [1, 0, 3 + 1, 1, 3, 3 + 1, 3]);
  const beatIn = (some, kind) => some.line.beats.find((beat) => beat.kind === kind);
  const ran = closesOn(momentsOf(beatIn(sorted, 'rule'), sorted.of), GREEN, partBox(42, 204, 'with the rule the job runs to its end: ', 'no customer comes after a later one', 2), 'what the line says when the rule runs to its end');
  assert.ok(within(ran, beatIn(sorted, 'rule').start + 1.15, 0.03), 'as soon as the line stands, since there is no record to ring first');
  closesOn(momentsOf(beatIn(sorted, 'table'), sorted.of), INK, partBox(28, 386, 'as shipped: 3 totals for 3 customers; ', '4500 tokens are billed of 4500', 2), 'what is billed as shipped, which is white when nobody is billed short');
  // A run that goes on beyond the eight boxes: its total, and the ring on it, are as wide as its boxes.
  closesOn(momentsOf(beatIn(cut, 'table'), cut.of), INK, totalBox(138, 6, 2, 3), 'the last total of b, as wide as its two boxes');
  closesOn(momentsOf(beatIn(cut, 'result'), cut.of), GREEN, totalBox(302, 6, 2, 3), 'the total of b in order, as wide as its two boxes');
  // Two customers, each twice: two stretches; their four totals; what the table keeps of both, a short, its two records,
  // and the count; and the stop at the third record.
  assert.deepEqual(['start', 'shipped', 'table', 'rule'].map((kind) => count(both, kind)), [2, 4, 2 + 1 + 2 + 1, 3]);
  closesOn(momentsOf(both.line.beats.find((beat) => beat.kind === 'rule'), both.of), GREEN, spanBox(106, 2, 2, 3), 'the third record, where the rule stops');
  // Long: eight of eleven records are drawn, and only what is drawn is ringed: the last totals of acme, elm, and fir
  // begin beyond the boxes.
  assert.deepEqual(['start', 'shipped', 'table', 'order', 'result'].map((kind) => count(long, kind)), [2, 4, 3 + 1 + 3 + 1, 3, 3 + 1]);
  // A stop beyond the eight boxes has no ring on a record; a table of more than six customers rings what it shows of
  // the five customers it names, and the last total of a only where it is drawn.
  assert.deepEqual([count(late, 'rule'), count(many, 'table'), count(none, 'start'), count(none, 'table'), count(none, 'rule'), count(none, 'result')], [1, 4 + 1 + 1 + 1, 0, 1, 1, 1]);
});
