// The lesson animation must replay the real chunks: its trace is compared with
// the fixture the Python suite derives from solution.py, practice_answer.py,
// and starter.py, its timeline must be a reading pace, and its scenes must stay
// consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, byLines, withHeader, cellsOf, nameOf, chunkOf, readable, withCaption, withCaptionShipped, cardHeight, cardTop, lineY, uncutY,
  X_NAME, X_COL, X_NOTE, CARD_W, LINE_H, PAD, GAP, TOP, STRIP, DOT, W, H } from '../scenarios/repeat-the-table-header-in-every-chunk/visuals/tableChunksModel.js';
import { DROP, ease } from '../src/viz/lessonMotion.js';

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
// A context that writes down the text and the rectangles that are drawn, with their color, and apart from them the rings
// that close on what a step points at; and the order in which the texts and the boxes are drawn, by kind, x and width.
function recorder() {
  const calls = new Set();
  const written = [];
  const rects = [];
  const strokes = [];
  const order = [];
  const state = { globalAlpha: 1 };
  const ctx = new Proxy({}, {
    get: (target, name) => (name === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(name));
      if (name === 'fillText') order.push(['text', args[1]]);
      if (name === 'fillRect') order.push(['box', args[0], args[2]]);
      if (name === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle, alpha: state.globalAlpha, align: state.textAlign });
      if (name === 'fillRect') rects.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.fillStyle, alpha: state.globalAlpha });
      if (name === 'rect') strokes.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.strokeStyle, alpha: state.globalAlpha, width: state.lineWidth });
      return undefined;
    }),
    set: (target, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written, rects, strokes, order };
}
// The scene without its motion: the picture at rest, which the figure draws for a reader who has turned motion off, and on which every step starts and ends.
const resting = (seconds, of = scene) => ({ ...of(seconds), motion: undefined });
const drawn = (seconds, of = scene) => { const out = recorder(); drawScene(out.ctx, resting(seconds, of)); return out; };
const moving = (seconds, of = scene) => { const out = recorder(); drawScene(out.ctx, of(seconds)); return out; };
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

// ------------------------------------------------------------------ the motion
// The motion, worked out here from the steps and from the moments at which the parts come, and not from the model: a part that starts `from` seconds into
// the step of `kind` and lasts `long` seconds has not come before that step, has come all the way after it, and in it has come this far; a progress within
// a billionth of its start or of its end is that start or that end. A part comes in 0.4 seconds, DROP px into its place as it fades in; a ring closes from
// 6 px out in 0.3 seconds, holds, and fades in 0.4 seconds from 0.35 seconds after it came.
const BG = '#0d1119';
const four = (value) => (typeof value === 'number' ? Math.round(value * 1e4) / 1e4 : value);
const when = (kind, seconds) => beatOf(kind).start + seconds;
const snapped = (p) => (p > 1 - 1e-9 ? 1 : (p < 1e-9 ? 0 : p));
const stepAt = (line, t) => { const found = line.beats.findIndex((beat) => t < beat.start + beat.duration); return found < 0 ? line.beats.length - 1 : found; };
const progressOf = (line, t, kind, from, long) => {
  const now = stepAt(line, t), of = line.beats.findIndex((beat) => beat.kind === kind);
  return now === of ? snapped(Math.max(0, Math.min(1, ((t - line.beats[of].start) - from) / long))) : (now > of ? 1 : 0);
};
const ringAt = (line, t, kind, start, [x, y, wide, high], color) => {
  const of = line.beats.findIndex((beat) => beat.kind === kind);
  if (stepAt(line, t) !== of) return [];
  const local = t - line.beats[of].start, close = snapped(Math.max(0, Math.min(1, (local - start) / 0.3))), gone = snapped(Math.max(0, Math.min(1, (local - (start + 0.35)) / 0.4)));
  const out = 6 * (1 - ease(close));
  return close > 0 && gone < 1 ? [[x - out, y - out, wide + 2 * out, high + 2 * out, color, 1 - gone, 1.5]] : [];
};
// The picture in motion at t, worked out here from the picture at rest at t. On the left the k-th of the n lines of the table comes in 0.4 seconds from
// 0.3 + 1.8 k / n seconds into the first step, the moment at which the picture at rest takes it in, and rises into its place in its card as it fades in; the
// cards come apart with the ease of the cut, from where they lie as one block to their places; and a strip grows down from the top of its card with the
// ease of the strips. On the right a card grows down from its top with the ease of its fade, its strip with it, and a line shows as far as the card has grown
// over the 13 units below the top of its line. Every other text between the heading and the key rises DROP px into its place as it fades in. The rings
// close on the header of a chunk as shipped that has one, once the strips have come; on the row of the question as it turns violet, and then on its chunk
// where that has no header; on the header of each chunk with the header once the chunk is whole; on the row of the question there as it turns violet, and
// then on the header above it; and with the results on each chunk as shipped without the header, and around every chunk with the header.
function inMotion(c, t) {
  const come = (kind, from, long) => progressOf(c.line, t, kind, from, long), still = drawn(t, c.of), { table } = c.given, { head, lines } = c.trace;
  const leftChunks = c.trace.shipped.chunks, rightChunks = c.trace.ruled.chunks, left = leftChunks.map((chunk) => chunk.length), right = rightChunks.map((chunk) => chunk.length);
  const cut = ease(come('lines', 0.5, 1.4)), marks = come('lines', 2.2, 0.5);
  const leftTop = (index) => { const uncut = uncutY(leftChunks[index][0]) - PAD - 10; return uncut + (cardTop(left, index) - uncut) * cut; };
  const texts = [];
  for (const entry of still.written.filter((one) => one.y > 60 && one.y < 440)) {
    if (entry.x === X_COL[0] + 10) {
      const place = table.indexOf(entry.text), index = leftChunks.findIndex((chunk) => chunk.includes(place)), q = come('table', 0.3 + 1.8 * place / lines, 0.4);
      if (q > 0) texts.push([entry.text, entry.x, leftTop(index) + PAD + 10 + leftChunks[index].indexOf(place) * LINE_H + DROP * (1 - ease(q)), entry.color, entry.alpha * q, entry.align]);
    } else if (entry.x === X_COL[1] + 10) {
      const index = right.findIndex((count, at) => entry.y > cardTop(right, at) && entry.y < cardTop(right, at) + cardHeight(count)), line = (entry.y - cardTop(right, index) - PAD - 10) / LINE_H;
      const shown = Math.max(0, Math.min(1, (cardHeight(right[index]) * ease(entry.alpha) - PAD - line * LINE_H) / LINE_H));
      if (shown > 0) texts.push([entry.text, entry.x, entry.y, entry.color, entry.alpha * shown, entry.align]);
    } else texts.push([entry.text, entry.x, entry.y + DROP * (1 - ease(entry.alpha)), entry.color, entry.alpha, entry.align]);
  }
  const counted = [0, 0, 0, 0];
  const rects = still.rects.filter((rect) => rect.color !== BG && rect.y < 430).map((rect) => {
    const column = rect.x === X_COL[0] ? 0 : 1, strip = rect.w === STRIP, index = counted[column * 2 + (strip ? 1 : 0)]++;
    if (column === 0) return [rect.x, leftTop(index), rect.w, strip ? cardHeight(left[index]) * ease(marks) : rect.h, rect.color, rect.alpha];
    return [rect.x, rect.y, rect.w, cardHeight(right[index]) * ease(rect.alpha), rect.color, rect.alpha];
  });
  const rings = [], begins = (chunk) => chunk.slice(0, head).every((place, at) => place === at), team = table.findIndex((line) => nameOf(line) === 'Team');
  const around = (column, counts, index, from, to = from) => [X_COL[column] + 7, lineY(counts, index, from) - 10, 240, (to - from) * LINE_H + 14];
  const whole = (index) => [25, cardTop(left, index) - 3, 290, cardHeight(left[index]) + 6];
  leftChunks.forEach((chunk, index) => rings.push(...(begins(chunk) ? ringAt(c.line, t, 'lines', 2.7, around(0, left, index, 0, head - 1), GREEN) : ringAt(c.line, t, 'totals', 0.5, whole(index), RED))));
  const asked = c.trace.shipped.team, answered = c.trace.ruled.team;
  rings.push(...ringAt(c.line, t, 'question', 0.5, around(0, left, asked, leftChunks[asked].indexOf(team)), VIOLET));
  if (!begins(leftChunks[asked])) rings.push(...ringAt(c.line, t, 'question', 1.2, whole(asked), RED));
  right.forEach((count, index) => rings.push(...ringAt(c.line, t, 'header', 0.5 + 3.0 * (index + 1) / right.length, around(1, right, index, 0, head - 1), GREEN)));
  rings.push(...ringAt(c.line, t, 'answer', 0.5, around(1, right, answered, rightChunks[answered].indexOf(team)), VIOLET), ...ringAt(c.line, t, 'answer', 1.2, around(1, right, answered, 0, head - 1), GREEN));
  rings.push(...ringAt(c.line, t, 'totals', 1.4, [477, 83, 290, cardTop(right, right.length) - GAP - TOP + 6], GREEN));
  return [texts, rects, rings].map((list) => list.map((entry) => entry.map(four)));
}
// What the figure draws in motion at t, in the same form; and parts of it.
const seen = (c, t) => {
  const out = moving(t, c.of);
  return [out.written.filter((entry) => entry.y > 60 && entry.y < 440).map((entry) => [entry.text, entry.x, entry.y, entry.color, entry.alpha, entry.align]), out.rects.filter((rect) => rect.color !== BG && rect.y < 430).map((rect) => [rect.x, rect.y, rect.w, rect.h, rect.color, rect.alpha]),
    out.strokes.map((ring) => [ring.x, ring.y, ring.w, ring.h, ring.color, ring.alpha, ring.width])].map((list) => list.map((entry) => entry.map(four)));
};
const sayAt = (picture, text) => picture.written.filter((entry) => entry.text === text).map((entry) => [entry.x, entry.y, entry.color, entry.alpha].map(four));
const ringsOf = (picture) => picture.strokes.map((ring) => [ring.x, ring.y, ring.w, ring.h, ring.color, ring.alpha, ring.width].map(four));
const rounded = (list) => list.map((entry) => entry.map(four));
// The lesson, and four other runs: chunks of five lines, so that the row of Team is in the chunk as shipped that has the header; the first five rows; the
// row of Team moved to the end, alone in the last chunk as shipped; and a header of one line, the names of the columns alone.
const otherRun = (changes) => { const given = { ...data, ...changes }, traced = buildTrace(given), line = buildTimeline(traced, given); return { given, trace: traced, line, of: (seconds) => sceneAt(line, traced, given, seconds) }; };
const LESSON = { given: data, trace, line: timeline, of: scene };
const RUNS = { 'chunks of five lines': otherRun({ size: 5 }), 'five rows': otherRun({ table: TABLE.slice(0, 7) }), 'the row of Team last': otherRun({ table: [...TABLE.slice(0, 4), ...TABLE.slice(5), TEAM] }), 'a header of one line': otherRun({ head: 1 }) };

test('in motion the lines of the table rise in one after another as they fade in', () => {
  const first = moving(when('table', 0.6)), later = moving(when('table', 1.2));
  assert.deepEqual([sayAt(first, TABLE[0]), sayAt(first, TABLE[1]), sayAt(first, TABLE[2]), sayAt(later, TABLE[3]), sayAt(later, TEAM), sayAt(later, TABLE[5])],
    [[[38, 101.5, INK, 0.75]], [[38, 121.5, INK, 0.25]], [], [[38, 140.5, DIM, 0.75]], [[38, 160.5, DIM, 0.125]], []]);
});

test('in motion the table comes apart eased, the strips grow down as the notes rise in, and a green ring closes on the header of the one chunk that has it', () => {
  const marked = moving(when('lines', 2.45));
  assert.deepEqual([rounded(cardsOf(moving(when('lines', 0.85)), 0)), rounded(stripsOf(marked, 0)), notesOf(marked, 0).map((note) => note.map(four)), ringsOf(moving(when('lines', 2.6))), ringsOf(moving(when('lines', 2.85)))],
    [[[86, 62], [139.25, 62], [192.5, 23]], [[86, 31, GREEN], [158, 31, RED], [230, 11.5, RED]], [[196, 'no header', RED], [248.5, 'no header', RED]], [], [[32, 88, 246, 33, GREEN, 1, 1.5]]]);
});

test('in motion a violet ring closes on the row of the question as it turns violet, and a red ring on its chunk, which has no header, once the note has risen in', () => {
  const asked = moving(when('question', 0.65));
  assert.deepEqual([ringsOf(asked), sayAt(asked, 'which is the seats?'), ringsOf(moving(when('question', 1.35)))], [[[32, 160, 246, 20, VIOLET, 1, 1.5]], [[322, 180.136, RED, 0.3]], [[22, 152, 296, 74, RED, 1, 1.5]]]);
});

test('in motion each chunk with the header grows down from its top, its lines showing as it reaches them, and a green ring closes on its header once it is whole', () => {
  const growing = moving(when('header', 0.95));
  assert.deepEqual([rounded(cardsOf(growing, 1)), rounded(stripsOf(growing, 1)), linesOf(growing, 1), sayAt(growing, TABLE[0]), sayAt(growing, TABLE[3]), ringsOf(growing), ringsOf(moving(when('header', 1.4))), ringsOf(moving(when('header', 3.65)))],
    [[[86, 46.128]], [[86, 46.128, GREEN]], [[101, TABLE[0], INK], [114, TABLE[1], INK], [127, TABLE[2], DIM], [140, TABLE[3], DIM]], [[38, 101, INK, 1], [490, 101, INK, 0.6]], [[38, 140, DIM, 1], [490, 140, DIM, 0.0982]], [],
      [[484, 88, 246, 33, GREEN, 1, 1.5]], [[484, 304, 246, 33, GREEN, 1, 1.5]]]);
});

test('in motion a violet ring closes on the row of the question with the header as it turns violet, and a green ring on the header above it, as the answer rises in', () => {
  const answered = moving(when('answer', 0.65));
  assert.deepEqual([ringsOf(answered), sayAt(answered, 'seats: 25'), ringsOf(moving(when('answer', 1.35)))], [[[484, 186, 246, 20, VIOLET, 1, 1.5]], [[774, 206.136, GREEN, 0.3]], [[484, 160, 246, 33, GREEN, 1, 1.5]]]);
});

test('in motion red rings close on the chunks as shipped without the header as the result as shipped rises in, a green ring around the chunks with the header as the result of the rule rises in, and the practice line rises in', () => {
  const shipped = moving(when('totals', 0.65)), ruled = moving(when('totals', 1.55));
  assert.deepEqual([ringsOf(shipped), sayAt(shipped, 'as shipped, by lines: 2 of 7 rows are in a chunk that says what the columns are'), ringsOf(ruled), sayAt(ruled, 'with the header in every chunk: 7 of 7 rows, for 15 lines where there were 9'),
    sayAt(moving(when('practice', 0.85)), 'practice: a caption on every chunk as well: 4 of 4 chunks begin with it, and the longest has 5 lines')],
    [[[22, 152, 296, 74, RED, 1, 1.5], [22, 224, 296, 35, RED, 1, 1.5]], [[28, 393.136, RED, 0.3]], [[474, 80, 296, 277, GREEN, 1, 1.5]], [[28, 411.136, GREEN, 0.3]], [[28, 426, AMBER, 0.5]]]);
});

test('in motion every text, card, strip, and ring is where it is worked out here, every 0.02 s of the lesson and every 0.05 s of four other runs', () => {
  assert.deepEqual(Object.values(RUNS).map((c) => [c.trace.shipped.chunks, c.trace.shipped.team, c.trace.ruled.chunks, c.trace.ruled.team]),
    [[[[0, 1, 2, 3, 4], [5, 6, 7, 8]], 0, [[0, 1, 2, 3, 4], [0, 1, 5, 6, 7], [0, 1, 8]], 0], [[[0, 1, 2, 3], [4, 5, 6]], 1, [[0, 1, 2, 3], [0, 1, 4, 5], [0, 1, 6]], 1],
      [[[0, 1, 2, 3], [4, 5, 6, 7], [8]], 2, [[0, 1, 2, 3], [0, 1, 4, 5], [0, 1, 6, 7], [0, 1, 8]], 3], [[[0, 1, 2, 3], [4, 5, 6, 7], [8]], 1, [[0, 1, 2, 3], [0, 4, 5, 6], [0, 7, 8]], 1]]);
  let samples = 0, ringed = 0, growing = 0, cutting = 0;
  for (const [name, c, every] of [['the lesson', LESSON, 0.02], ...Object.entries(RUNS).map(([name_, run]) => [name_, run, 0.05])]) {
    for (let i = 0; i * every <= c.line.duration + 1e-9; i += 1) {
      const t = Math.min(i * every, c.line.duration), wanted = inMotion(c, t);
      assert.deepEqual(seen(c, t), wanted, `${name} at ${t}`);
      samples += 1;
      ringed += wanted[2].length > 0 ? 1 : 0;
      growing += wanted[1].some((rect) => rect[0] === X_COL[1] && rect[2] === CARD_W && rect[3] < 49) ? 1 : 0;
      cutting += stepAt(c.line, t) === 1 && progressOf(c.line, t, 'lines', 0.5, 1.4) % 1 > 0 ? 1 : 0;
    }
  }
  assert.deepEqual([samples, ringed > 500, growing > 200, cutting > 100], [1551 + 4 * 621, true, true, true], `${samples} moments, ${ringed} with a ring, ${growing} with a card growing, and ${cutting} with the table coming apart`);
});

test('every step starts and ends on the picture at rest, for the lesson and for the other runs; and at rest every card and strip is whole and no ring is drawn', () => {
  for (const c of [LESSON, ...Object.values(RUNS)]) {
    for (const t of [...c.line.beats.flatMap((beat) => [beat.start, beat.start + beat.duration - 0.001]), c.line.duration]) {
      const now = moving(t, c.of), still = drawn(t, c.of);
      assert.deepEqual([now.written, now.rects, now.strokes], [still.written, still.rects, []], `at ${t}`);
    }
  }
  for (let i = 0; i * 0.05 <= timeline.duration; i += 1) {
    const still = drawn(i * 0.05);
    assert.deepEqual([still.calls.has('rect'), cardsOf(still, 0).every(([, h], k) => h === cardHeight(LEFT[k])), stripsOf(still, 0).every(([, h], k) => h === cardHeight(LEFT[k])), cardsOf(still, 1).every(([, h], k) => h === cardHeight(RIGHT[k])),
      stripsOf(still, 1).every(([, h], k) => h === cardHeight(RIGHT[k]))], [false, true, true, true, true], `at ${i * 0.05}`);
  }
  const lines = drawn(when('table', 0.6)), growing = drawn(when('header', 0.95));
  assert.deepEqual([sayAt(lines, TABLE[0]), sayAt(lines, TABLE[1]), rounded(cardsOf(drawn(when('lines', 0.85)), 0)), stripsOf(drawn(when('lines', 2.45)), 0), notesOf(drawn(when('lines', 2.45)), 0), cardsOf(growing, 1), linesOf(growing, 1).length, sayAt(drawn(when('question', 0.65)), 'which is the seats?')],
    [[[38, 101, INK, 1]], [[38, 114, INK, 1]], [[86, 62], [143, 62], [200, 23]], [[86, 62, GREEN], [158, 62, RED], [230, 23, RED]], [[192, 'no header', RED], [244.5, 'no header', RED]], [[86, 62]], 4, [[322, 173, RED, 0.3]]],
    'at rest a line stands whole as it comes, the table comes apart at an even pace, a strip and a card stand whole as they fade in, and a note fades in where it stands');
});

test('every card as shipped is laid before any line is written on one: while the table is one block a card reaches 2 px above the last line of the card over it', () => {
  for (const [kind, seconds] of [['table', 1.3], ['lines', 0.85], ['question', 2.0]]) {
    for (const picture of [moving(when(kind, seconds)), drawn(when(kind, seconds))]) {
      const cards = picture.order.flatMap(([what, x, wide], at) => (what === 'box' && x === X_COL[0] && wide === CARD_W ? [at] : []));
      const lines = picture.order.flatMap(([what, x], at) => (what === 'text' && x === X_COL[0] + 10 ? [at] : []));
      assert.ok(cards.length >= 2 && lines.length >= 5 && Math.max(...cards) < Math.min(...lines), `at ${kind} ${seconds}: cards at ${cards}, lines from ${lines[0]}`);
    }
  }
  const one = drawn(when('table', 1.3)), apart = moving(when('lines', 0.85));
  assert.deepEqual([cardsOf(one, 0).map(([y]) => y), sayAt(one, TABLE[3]), four(cardsOf(apart, 0)[1][0]), sayAt(apart, TABLE[3])], [[86, 138], [[38, 140, DIM, 1]], 139.25, [[38, 140, DIM, 1]]]);
});
