// The lesson animation must replay the real chunks: its trace is compared with
// the fixture the Python suite derives from solution.py, practice_answer.py,
// and starter.py, its timeline must be a reading pace, and its scenes must stay
// consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, byLines, withHeader, cellsOf, nameOf, chunkOf, readable, withCaption, withCaptionShipped, cardHeight, cardTop, lineY, uncutY,
  X_NAME, X_COL, X_NOTE, CARD_W, LINE_H, PAD, GAP, TOP, STRIP, DOT, W, H } from '../scenarios/repeat-the-table-header-in-every-chunk/visuals/tableChunksModel.js';

const at = (relative) => new URL(`../scenarios/repeat-the-table-header-in-every-chunk/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(at('table.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(at('expected-trace.json'), 'utf8'));
const output = fs.readFileSync(at('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(at('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace, data);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const endOf = (kind) => beatOf(kind).start + beatOf(kind).duration - 0.01;
const TABLE = data.table;
const HEADER = TABLE.slice(0, 2);
const BODY = TABLE.slice(2);
const TEAM = TABLE[4];
const LEFT = [4, 4, 1];
const RIGHT = [4, 4, 4, 3];
const INK = '#e9edf6', DIM = '#9aa5bd', BAND = '#1b2233', GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c', VIOLET = '#b78cff';
const near = (one, other) => Math.abs(one - other) < 1e-6;
// The chunks another way: each line goes to the chunk whose number is its place divided by the size.
const groups = (lines, size) => { const out = []; lines.forEach((line, place) => { (out[Math.floor(place / size)] ??= []).push(line); }); return out; };
const withHeaderAnotherWay = (lines, size, top = []) => groups(lines.slice(2), size - 2 - top.length).map((rows) => [...top, ...lines.slice(0, 2), ...rows]);
// Seeded tables: a header of two lines and up to forty rows.
function tablesOf(seed, count) {
  let state = seed;
  const next = (below) => { state = (state * 1103515245 + 12345) % 2147483648; return Math.floor(state / 65536) % below; };
  return Array.from({ length: count }, (unused, number) => ['| name | value |', '|------|-------|', ...Array.from({ length: next(41) }, (other, row) => `| item${number}x${row} | ${next(900)} |`)]);
}
// A context that writes down the text and the rectangles that are drawn, with their color.
function recorder() {
  const calls = new Set();
  const written = [];
  const rects = [];
  const state = { globalAlpha: 1 };
  const ctx = new Proxy({}, {
    get: (target, name) => (name === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(name));
      if (name === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle, alpha: state.globalAlpha, align: state.textAlign });
      if (name === 'fillRect') rects.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.fillStyle, alpha: state.globalAlpha });
      return undefined;
    }),
    set: (target, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written, rects };
}
const drawn = (seconds) => { const out = recorder(); drawScene(out.ctx, scene(seconds)); return out; };
// The parts of the picture, for the left column (0, what shipped) and the right one (1, with the header).
const cardsOf = (picture, column) => picture.rects.filter((rect) => rect.x === X_COL[column] && rect.w === CARD_W && rect.color === BAND).sort((one, other) => one.y - other.y).map((rect) => [rect.y, rect.h]);
const stripsOf = (picture, column) => picture.rects.filter((rect) => rect.x === X_COL[column] && rect.w === STRIP).sort((one, other) => one.y - other.y).map((rect) => [rect.y, rect.h, rect.color]);
const linesOf = (picture, column) => picture.written.filter((entry) => entry.x === X_COL[column] + 10).sort((one, other) => one.y - other.y).map((entry) => [entry.y, entry.text, entry.color]);
const notesOf = (picture, column) => picture.written.filter((entry) => entry.x === X_NOTE[column]).sort((one, other) => one.y - other.y).map((entry) => [entry.y, entry.text, entry.color]);
const colorOf = (line) => (line === TEAM ? VIOLET : (HEADER.includes(line) ? INK : DIM));

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual([byLines(TABLE, 4), withHeader(TABLE, 4), withHeader(TABLE, 9), withHeader(HEADER, 4), byLines([], 4)],
    [[TABLE.slice(0, 4), TABLE.slice(4, 8), TABLE.slice(8)], [[...HEADER, ...BODY.slice(0, 2)], [...HEADER, ...BODY.slice(2, 4)], [...HEADER, ...BODY.slice(4, 6)], [...HEADER, ...BODY.slice(6)]], [TABLE], [], []]);
  assert.deepEqual([nameOf(TEAM), nameOf(TABLE[0]), nameOf('The plans of Orbit.'), nameOf('a | b'), cellsOf(TEAM), cellsOf(TABLE[0]), cellsOf('no bars'), chunkOf(withHeader(TABLE, 4), 'Team'), chunkOf(byLines(TABLE, 4), 'Team'), chunkOf(byLines(TABLE, 4), 'Nobody'), chunkOf(withHeader(TABLE, 4), '25')],
    ['Team', 'plan', '', '', ['Team', '25', '60', '99'], ['plan', 'seats', 'gigabytes', 'euros'], [], [...HEADER, TABLE[4], TABLE[5]], TABLE.slice(4, 8), null, null]);
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((size) => readable(byLines(TABLE, size), HEADER)), [0, 0, 1, 2, 3, 4, 5, 6, 7, 7, 7], 'by lines only the rows of the first chunk can be read');
  for (const size of [2, 1, 0, -3]) assert.throws(() => withHeader(TABLE, size), { name: 'RangeError', message: `a chunk of ${size} lines has no room for a row under the header` });
  for (const lines of [TABLE, ...tablesOf(11, 120)]) {
    for (const size of [1, 2, 3, 4, 5, 8, 13, 50]) {
      assert.deepEqual(byLines(lines, size), groups(lines, size));
      if (size < 3) continue;
      const chunks = withHeader(lines, size);
      assert.deepEqual(chunks, withHeaderAnotherWay(lines, size));
      assert.deepEqual([chunks.flatMap((chunk) => chunk.slice(2)), chunks.every((chunk) => chunk.length <= size && chunk.length > 2 && chunk[0] === lines[0] && chunk[1] === lines[1]), readable(chunks, lines.slice(0, 2))], [lines.slice(2), true, lines.length - 2]);
      if (size > 3) assert.deepEqual(withCaption('about', lines, size), withHeaderAnotherWay(lines, size, ['about']));
    }
  }
  const shipped = withCaptionShipped(data.caption, TABLE, data.practiceSize);
  assert.deepEqual([shipped.map((chunk) => chunk.length), shipped.map((chunk) => chunk[0] === data.caption), withCaption(data.caption, TABLE, data.practiceSize).map((chunk) => chunk.length)], [[6, 5, 3], [true, false, false], [5, 5, 5, 4]]);
  assert.deepEqual([TABLE.length, new Set(TABLE.map((line) => line.length)).size, data.size, data.head, data.practiceSize, data.caption.includes('|')], [9, 1, 4, 2, 5, false], 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty-one seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['table', 'lines', 'question', 'header', 'answer', 'totals', 'practice']);
});

test('captions state the measured results, in the names the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['A table of 7 rows under a header of 2 lines', 'the page is cut into chunks of 4 lines. Only the first chunk has the header: 2 of 7 rows are in a chunk that says what the columns are',
    'A question about the Team plan finds the chunk with that row: 25, 60, 99, and nothing that says which of them is the seats', 'a chunk is the header and up to 2 rows: 4 chunks, and each one begins with the names of the columns',
    'Now the chunk with the row of Team says what its numbers are: seats 25, gigabytes 60, euros 99', '2 of 7 rows can be read as shipped, and 7 of 7 with the header, for 15 lines where there were 9',
    'With the caption on every chunk as well, 4 of 4 chunks begin with it, and the longest has 5 lines']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ['a table of 7 rows, in chunks of at most 4 lines', 'as shipped, by lines: 3 chunks, and this one holds the row of Team', 'with the header in every chunk: 4 chunks, and this one holds the row of Team', `    ${TEAM}`,
    'as shipped: 2 of 7 rows are in a chunk that says what the columns are', 'with the header: 7 of 7 rows', 'the price: the header is written 4 times, so there are 15 lines where there were 9']) assert.ok(output.includes(printed), printed);
  for (const printed of ['a table of 7 rows with a caption, in chunks of at most 5 lines', `    ${data.caption}`, '4 of 4 chunks begin with the caption, and the longest has 5 lines']) assert.ok(practiceOutput.includes(printed), printed);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('on the left the table comes apart into the three chunks that shipped, and only the first has a green strip', () => {
  const whole = drawn(endOf('table'));
  assert.deepEqual(linesOf(whole, 0), TABLE.map((line, place) => [uncutY(place), line, HEADER.includes(line) ? INK : DIM]), 'the nine lines of the table, one under the other');
  const block = cardsOf(whole, 0);
  assert.ok(block.length === 3 && block.every(([top, height], index) => index === 0 || top <= block[index - 1][0] + block[index - 1][1]), 'before the cut the three cards lie against each other as one block');
  assert.deepEqual([stripsOf(whole, 0).length, notesOf(whole, 0).length, linesOf(whole, 1).length], [0, 0, 0]);
  const halfway = drawn(beatOf('lines').start + 0.5 + 0.7);
  assert.ok(near(scene(beatOf('lines').start + 0.5 + 0.7).cut, 0.5));
  assert.deepEqual(cardsOf(halfway, 0).map(([top]) => top), LEFT.map((count, index) => (TOP + [0, 4, 8][index] * LINE_H + cardTop(LEFT, index)) / 2), 'halfway through the cut each card is halfway to its place');
  const end = drawn(timeline.duration);
  assert.deepEqual(cardsOf(end, 0), LEFT.map((count, index) => [cardTop(LEFT, index), cardHeight(count)]));
  assert.deepEqual(linesOf(end, 0), byLines(TABLE, 4).flatMap((chunk, index) => chunk.map((line, place) => [lineY(LEFT, index, place), line, colorOf(line)])), 'every line of the table once, in the card of its chunk');
  assert.deepEqual(stripsOf(end, 0), LEFT.map((count, index) => [cardTop(LEFT, index), cardHeight(count), index === 0 ? GREEN : RED]), 'a strip is green where the chunk begins with the header');
  assert.deepEqual(notesOf(end, 0).filter(([, text]) => text === 'no header').map(([y, , color]) => [y, color]), [1, 2].map((index) => [cardTop(LEFT, index) + cardHeight(LEFT[index]) / 2 + 3, RED]), 'and the two chunks without it say so');
  assert.deepEqual([stripsOf(end, 0).filter(([, , color]) => color === GREEN).length * 2, trace.shipped.readable], [2, 2], 'the rows under the one green strip are the rows that the summary counts');
});

test('on the right every chunk is a card that begins with the header, and the seven rows are there once', () => {
  const end = drawn(timeline.duration);
  assert.deepEqual(cardsOf(end, 1), RIGHT.map((count, index) => [cardTop(RIGHT, index), cardHeight(count)]));
  assert.deepEqual(linesOf(end, 1), withHeader(TABLE, 4).flatMap((chunk, index) => chunk.map((line, place) => [lineY(RIGHT, index, place), line, colorOf(line)])));
  assert.deepEqual(stripsOf(end, 1), RIGHT.map((count, index) => [cardTop(RIGHT, index), cardHeight(count), GREEN]));
  const rows = linesOf(end, 1).map(([, text]) => text).filter((text) => !HEADER.includes(text));
  assert.deepEqual([rows, linesOf(end, 1).filter(([, text]) => text === TABLE[0]).length, linesOf(end, 1).filter(([, text]) => text === TABLE[1]).length], [BODY, 4, 4], 'the header four times, and each row once and in its order');
  assert.ok(end.written.some((entry) => entry.text === 'as shipped: chunks of 4 lines' && entry.x === X_COL[0] && entry.color === RED) && end.written.some((entry) => entry.text === 'with the header in every chunk' && entry.x === X_COL[1] && entry.color === GREEN));
  const longest = Math.max(...TABLE.map((line) => line.length));
  assert.ok(cardTop(RIGHT, 3) + cardHeight(3) < 372 && cardTop(LEFT, 1) - cardTop(LEFT, 0) === cardHeight(4) + GAP && lineY(RIGHT, 0, 1) - lineY(RIGHT, 0, 0) === LINE_H && lineY(RIGHT, 0, 0) === TOP + PAD + 10 && uncutY(0) === lineY(LEFT, 0, 0)
    && 10 + longest * 5.7 * 1.1 < CARD_W && X_COL[0] + CARD_W < X_NOTE[0] && X_NOTE[0] + 19 * 6.3 < X_COL[1] && X_COL[1] + CARD_W < X_NOTE[1] && X_NOTE[1] + 9 * 6.3 < W - 20, 'the lines fit their cards, and the cards, the notes, and the two columns stand side by side');
});

test('the row of the question is violet in both columns: on the left with numbers alone, and on the right under the names of its columns', () => {
  const before = drawn(endOf('lines'));
  assert.deepEqual([linesOf(before, 0).find(([, text]) => text === TEAM)[2], notesOf(before, 0).some(([, text]) => text.startsWith('which')), linesOf(before, 1).length], [DIM, false, 0], 'before the question is asked the row is a row like the others');
  const asked = drawn(endOf('question'));
  const left = linesOf(asked, 0).find(([, text]) => text === TEAM);
  assert.deepEqual([left[2], notesOf(asked, 0).filter(([, text]) => text.startsWith('which')), linesOf(asked, 1).length], [VIOLET, [[left[0], 'which is the seats?', RED]], 0], 'the note stands beside the row');
  // On the left the row is in a card with a red strip and no header in it.
  const strip = stripsOf(asked, 0).find(([top, height]) => left[0] > top && left[0] < top + height);
  const inCard = linesOf(asked, 0).filter(([y]) => y > strip[0] && y < strip[0] + strip[1]).map(([, text]) => text);
  assert.deepEqual([strip[2], inCard.includes(TABLE[0]), inCard.map((text) => nameOf(text))], [RED, false, ['Team', 'Business', 'Scale', 'Campus']]);
  // On the right it is in a card with a green strip whose first line names the columns, and the note reads the cell under seats.
  const end = drawn(timeline.duration);
  const right = linesOf(end, 1).find(([, text]) => text === TEAM);
  const card = stripsOf(end, 1).find(([top, height]) => right[0] > top && right[0] < top + height);
  const above = linesOf(end, 1).filter(([y]) => y > card[0] && y < right[0]).map(([, text]) => text);
  const place = cellsOf(above[0]).indexOf('seats');
  assert.deepEqual([right[2], card[2], above, notesOf(end, 1), cellsOf(TEAM)[place]], [VIOLET, GREEN, HEADER, [[right[0], 'seats: 25', GREEN]], '25']);
  assert.deepEqual(notesOf(drawn(endOf('header')), 1), [], 'the answer is not there before its step');
});

test('the steps come in order: the table, the cuts, the question, the chunks with the header, and then the answer', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where = `at ${t.toFixed(2)}`;
    if (now.cut > 0) assert.ok(near(now.table, 9), where);
    if (now.marks > 0) assert.equal(now.cut, 1, where);
    if (now.asked > 0) assert.equal(now.marks, 1, where);
    if (now.cards > 0) assert.equal(now.asked, 1, where);
    if (now.answer > 0) assert.ok(near(now.cards, 4), where);
    if (now.shippedLine > 0) assert.equal(now.answer, 1, where);
    if (now.ruleLine > 0) assert.equal(now.shippedLine, 1, where);
    if (now.practiceLine > 0) assert.equal(now.ruleLine, 1, where);
  }
  const coming = drawn(beatOf('table').start + 0.3 + 0.9);
  assert.deepEqual(linesOf(coming, 0).map(([, text]) => text), TABLE.slice(0, 5), 'the lines of the table come in from the top');
  const cards = drawn(beatOf('header').start + 0.5 + 1.2);
  assert.deepEqual([cardsOf(cards, 1).length, linesOf(cards, 1).map(([, text]) => nameOf(text)).filter((name) => !['plan', '------------'].includes(name))], [2, ['Free', 'Starter', 'Team', 'Business']], 'the chunks with the header come in one after the other');
  const cut = drawn(endOf('lines'));
  assert.deepEqual([stripsOf(cut, 0).length, cardsOf(cut, 1).length, cut.written.filter((entry) => entry.y > 376 && entry.y < 430).length], [3, 0, 0]);
  const answered = drawn(endOf('answer'));
  assert.deepEqual([cardsOf(answered, 1).length, notesOf(answered, 1).length, answered.written.filter((entry) => entry.y > 376 && entry.y < 430).length], [4, 1, 0]);
});

test('the final scene holds both columns and the three results, and drawScene runs against a bare 2D context at sampled moments', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual([end.table, end.cut, end.marks, end.asked, end.cards, end.answer, end.shippedLine, end.ruleLine, end.practiceLine], [9, 1, 1, 1, 4, 1, 1, 1, 1]);
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    const values = [now.table, now.cut, now.marks, now.asked, now.cards, now.answer, now.shippedLine, now.ruleLine, now.practiceLine];
    if (before) values.forEach((value, index) => assert.ok(value >= before[index] - 1e-9, `nothing is taken back at ${t}`));
    assert.ok(now.caption.length > 20);
    before = values;
  }
  const { ctx, calls, written } = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  written.length = 0;
  drawScene(ctx, scene(timeline.duration));
  for (const needed of ['fillRect', 'fillText']) assert.ok(calls.has(needed), needed);
  const texts = written.map((entry) => entry.text);
  for (const text of ['a table of seven rows in chunks of four lines: which chunks say what the columns are', 'a card is a chunk, with its lines as the retriever hands them to the model',
    'as shipped, by lines: 2 of 7 rows are in a chunk that says what the columns are', 'with the header in every chunk: 7 of 7 rows, for 15 lines where there were 9',
    'practice: a caption on every chunk as well: 4 of 4 chunks begin with it, and the longest has 5 lines', 'a chunk that begins with the header', 'a chunk without the header', 'the row that the question is about']) assert.ok(texts.includes(text), text);
  assert.deepEqual(written.filter((entry) => entry.y > 376 && entry.y < 430).map((entry) => [entry.color, entry.x]), [[RED, X_NAME], [GREEN, X_NAME], [AMBER, X_NAME]]);
  const key = drawn(timeline.duration);
  assert.deepEqual([key.rects.filter((rect) => rect.y === 443 && rect.w === DOT).map((rect) => rect.color), key.written.filter((entry) => entry.y === 451).map((entry) => entry.color)], [[GREEN, RED], [DIM, DIM, VIOLET]], 'the key has a square for each kind of chunk, and the color of the row');
  assert.deepEqual(JSON.stringify([drawn(timeline.duration).written, drawn(timeline.duration).rects]), JSON.stringify([drawn(timeline.duration + 60).written, drawn(timeline.duration + 60).rects]), 'the still picture is the frame the animation rests on');
});
