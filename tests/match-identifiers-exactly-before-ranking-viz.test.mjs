// The lesson animation must replay the real choice of chunks: its trace is
// compared with the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, isIdentifier, isIdentifierOrLongNumber, partsOf, identifiers, bySimilarity, byIdentifier, listOf, rowY, widthOf,
  X_NAME, X_NUM, X_BAR, BAR_SCALE, BAR_H, X_SCORE, X_TEXT, X_SHIPPED, X_RULE, QUERY_Y, ROW_TOP, ROW, CHAR, OTHER_Y, FADED, W, H } from '../scenarios/match-identifiers-exactly-before-ranking/visuals/exactIdsModel.js';

const at = (relative) => new URL(`../scenarios/match-identifiers-exactly-before-ranking/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(at('chunks.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(at('expected-trace.json'), 'utf8'));
const output = fs.readFileSync(at('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(at('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const endOf = (kind) => beatOf(kind).start + beatOf(kind).duration - 0.01;
const CHUNKS = data.chunks;
const ENDS = data.ends;
const [[FIRST, SCORES], [SECOND, OTHER_SCORES]] = data.queries;
const INK = '#e9edf6', DIM = '#9aa5bd', GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c', SLATE = '#8696b8', VIOLET = '#b78cff';
const near = (one, other) => Math.abs(one - other) < 1e-6;
const IDS = [['E-4021'], ['E-4012'], ['E-4010', 'E-4012', 'E-4019'], [], [], ['E-4012']];
// The identifiers another way, with patterns: a token between spaces, without the punctuation at its ends, that holds a
// digit and a letter.
const identifiersAnotherWay = (text) => [...new Set(text.trim().split(/\s+/).map((token) => token.replace(/^[.,:;?!()]+|[.,:;?!()]+$/g, '').toUpperCase()).filter((token) => /\d/.test(token) && /[A-Z]/.test(token)))].sort();
// The ranking another way: the chunks that hold every identifier of the query, and then the one with the highest
// similarity again and again; of equal similarities the earlier chunk.
function byIdentifierAnotherWay(query, chunks, scores, k) {
  const wanted = identifiersAnotherWay(query);
  const left = chunks.map((unused, index) => index + 1).filter((number) => wanted.every((one) => identifiersAnotherWay(chunks[number - 1]).includes(one)));
  const picked = [];
  while (picked.length < k && left.length > 0) {
    let best = 0;
    for (let place = 1; place < left.length; place += 1) if (scores[left[place] - 1] > scores[left[best] - 1]) best = place;
    picked.push(left.splice(best, 1)[0]);
  }
  return picked;
}
// Seeded chunks, queries, and similarities for the comparison: a few codes that look alike, some in small letters or
// with punctuation at their ends, and similarities in steps of a twentieth, so that equal ones occur.
function caseOf(seed) {
  let state = seed;
  const next = (below) => { state = (state * 1103515245 + 12345) % 2147483648; return Math.floor(state / 65536) % below; };
  const codes = ['E-4012', 'E-4021', 'e-4012', 'E-4012,', '(E-4021)', 'v2', '4.0.12', '14', 'E-4099.', 'A113?'];
  const words = ['error', 'means', 'that', 'the', 'session', 'card', 'expired', 'again', 'code', 'page'];
  const sentence = () => Array.from({ length: 3 + next(6) }, () => (next(3) === 0 ? codes[next(codes.length)] : words[next(words.length)])).join(' ');
  const chunks = Array.from({ length: 4 + next(8) }, sentence);
  return [sentence(), chunks, chunks.map(() => (1 + next(19)) / 20)];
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
// The pieces of a line of text between two columns, from left to right, and the line put together again: a gap of one
// letter between two pieces is a space.
const piecesOf = (picture, y, from, to) => picture.written.filter((entry) => near(entry.y, y) && entry.x >= from && entry.x < to).sort((one, other) => one.x - other.x);
const lineOf = (pieces) => pieces.map((entry, index) => (index > 0 && entry.x - (pieces[index - 1].x + pieces[index - 1].text.length * CHAR) > CHAR / 2 ? ' ' : '') + entry.text).join('');
const rowPieces = (picture, index) => piecesOf(picture, rowY(index), X_TEXT, X_SHIPPED);
const columnOf = (picture, x) => picture.written.filter((entry) => near(entry.x, x) && entry.y >= ROW_TOP - 2 && entry.y <= rowY(5) + 2).map((entry) => [Math.round((entry.y - ROW_TOP) / ROW) + 1, entry.text, entry.color]);
const barsOf = (picture) => picture.rects.filter((rect) => rect.h === BAR_H && rect.color === SLATE && near(rect.x, X_BAR) && rect.y < rowY(5) + 2).sort((one, other) => one.y - other.y);

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual([CHUNKS.map((chunk) => identifiers(chunk, ENDS)), bySimilarity(SCORES, 6), byIdentifier(FIRST, CHUNKS, SCORES, 6, ENDS), byIdentifier(FIRST, CHUNKS, SCORES, 2, ENDS), byIdentifier(SECOND, CHUNKS, OTHER_SCORES, 2, ENDS)], [IDS, [1, 2, 6, 3, 4, 5], [2, 6, 3], [2, 6], []]);
  let equal = 0;
  for (let seed = 1; seed <= 60; seed += 1) {
    const [query, chunks, scores] = caseOf(seed);
    const given = JSON.stringify([query, chunks, scores]);
    for (const text of [query, ...chunks]) assert.deepEqual(identifiers(text, ENDS), identifiersAnotherWay(text), text);
    for (const k of [0, 1, 2, chunks.length]) assert.deepEqual(byIdentifier(query, chunks, scores, k, ENDS), byIdentifierAnotherWay(query, chunks, scores, k), `seed ${seed}, k ${k}`);
    assert.deepEqual(bySimilarity(scores, chunks.length), byIdentifierAnotherWay('no code here', chunks, scores, chunks.length), 'a query without an identifier gets the order by similarity');
    equal += new Set(scores).size < scores.length ? 1 : 0;
    assert.equal(JSON.stringify([query, chunks, scores]), given, 'what is handed in is not changed');
  }
  assert.ok(equal > 20, 'many of the seeded cases hold equal similarities, so the order of equals is tested');
  assert.deepEqual(['E-4012', 'v2', '4.0.12', '14', 'error', '', 'E-', '88123', '4012E', '3rd'].map((token) => isIdentifier(token)), [true, true, false, false, false, false, false, false, true, true]);
  assert.deepEqual(['88123', '14', '2024', '4.0.12', 'E-4012', '88-123', '8812', ''].map((token) => isIdentifierOrLongNumber(token)), [true, false, false, false, true, true, false, false]);
  assert.deepEqual([partsOf('E-4019,', ENDS), partsOf('(E-4012)?', ENDS), partsOf('mean?', ENDS), partsOf('4.0.12.', ENDS), partsOf('...', ENDS), partsOf('', ENDS)], [['', 'E-4019', ','], ['(', 'E-4012', ')?'], ['', 'mean', '?'], ['', '4.0.12', '.'], ['...', '', ''], ['', '', '']]);
  assert.deepEqual([CHUNKS.length, data.k, ENDS, SCORES, data.practice.query], [6, 2, '.,:;?!()', [0.84, 0.82, 0.71, 0.66, 0.58, 0.79], 'Where is order 88123?'], 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty-one seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['chunks', 'shipped', 'ids', 'rule', 'unknown', 'totals', 'practice']);
});

test('captions state the measured results, in the names the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['6 help chunks, each with its similarity to the query: What does error E-4012 mean?', 'the 2 most similar chunks are handed to the model: chunks 1 and 2. The first is about E-4021, another error',
    'The query holds E-4012, and so do the chunks 2, 3, and 6, chunk 6 in small letters', 'Only those 3 chunks are candidates, and the 2 most similar of them are handed over: chunks 2 and 6',
    'Asked about E-4099, what shipped hands over the chunks 1 and 2 again. No chunk holds E-4099, so the rule hands over none', 'What shipped cannot tell E-4012 from E-4021',
    'order 88123 gets the chunks 2 and 4 in place of 1 and 2']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ['1      E-4021', '3      E-4010 E-4012 E-4019', '4      none', 'query: What does error E-4012 mean?', 'as shipped, the 2 most similar: chunks 1 and 2', 'by the rule, the 2 most similar that hold E-4012: chunks 2 and 6', 'by the rule: no chunk holds E-4099']) assert.ok(output.includes(printed), printed);
  for (const printed of ['query: Where is order 88123?', 'identifiers in the query: 88123', 'as shipped, the 2 most similar: chunks 1 and 2', 'by the rule, the 2 most similar that hold 88123: chunks 2 and 4']) assert.ok(practiceOutput.includes(printed), printed);
  assert.deepEqual([listOf([2]), listOf([2, 6]), listOf([2, 3, 6])], ['2', '2 and 6', '2, 3, and 6']);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('every chunk is a row with its number, a bar as long as its similarity, and the whole of its text', () => {
  const end = drawn(timeline.duration);
  const bars = barsOf(end);
  assert.equal(bars.length, 6, 'six chunks, six bars');
  CHUNKS.forEach((chunk, index) => {
    const y = rowY(index);
    assert.equal(lineOf(rowPieces(end, index)), chunk, `the whole text of chunk ${index + 1}`);
    assert.ok(near(rowPieces(end, index)[0].x, X_TEXT));
    assert.ok(near(bars[index].y, y - BAR_H) && near(bars[index].w, SCORES[index] * BAR_SCALE), `the bar of chunk ${index + 1} is as long as ${SCORES[index]}`);
    assert.ok(end.written.some((entry) => entry.text === SCORES[index].toFixed(2) && near(entry.x, X_SCORE) && near(entry.y, y)), `the similarity of chunk ${index + 1}`);
    assert.ok(end.written.some((entry) => entry.text === `${index + 1}` && near(entry.x, X_NUM) && near(entry.y, y) && entry.align === 'right'));
  });
  assert.equal(lineOf(piecesOf(end, QUERY_Y, X_NAME + 50, W)), FIRST, 'the query over the list');
  const longest = Math.max(...CHUNKS.map((chunk) => chunk.length));
  assert.ok(X_TEXT + longest * CHAR * 1.1 < X_SHIPPED - 10 && X_RULE + 11 * CHAR * 1.1 < W - 20 && X_BAR + 1 * BAR_SCALE < X_SCORE && rowY(1) - rowY(0) === ROW && rowY(0) === ROW_TOP && rowY(5) + 12 < OTHER_Y - 12, 'the longest chunk ends before the first column');
  assert.ok(bars[0].w === Math.max(...bars.map((rect) => rect.w)) && bars[4].w === Math.min(...bars.map((rect) => rect.w)), 'chunk 1 has the longest bar, and chunk 5 the shortest');
  const bare = recorder();
  assert.deepEqual([widthOf(bare.ctx, 'E-4012'), widthOf({ measureText: (text) => ({ width: text.length * 5 }) }, 'E-4012')], [6 * CHAR, 30]);
});

test('the code of the query is green wherever it stands, another code is violet, and every other word is ink', () => {
  const end = drawn(timeline.duration);
  CHUNKS.forEach((chunk, index) => {
    for (const piece of rowPieces(end, index)) {
      const code = identifiersAnotherWay(piece.text)[0];
      assert.equal(piece.color, code === undefined ? INK : (code === 'E-4012' ? GREEN : VIOLET), `${piece.text} in chunk ${index + 1}`);
    }
  });
  const colored = (index) => rowPieces(end, index).filter((piece) => piece.color !== INK).map((piece) => [piece.text, piece.color]);
  assert.deepEqual([0, 1, 2, 3, 4, 5].map(colored), [[['E-4021', VIOLET]], [['E-4012', GREEN]], [['E-4010', VIOLET], ['E-4019', VIOLET], ['E-4012', GREEN]], [], [], [['e-4012', GREEN]]],
    'the version 4.0.12 in chunk 5 is no identifier, and the code in small letters in chunk 6 is the code of the query');
  assert.deepEqual(piecesOf(end, QUERY_Y, X_NAME + 50, W).filter((piece) => piece.color !== INK).map((piece) => [piece.text, piece.color]), [['E-4012', GREEN]]);
  // Before the rule looks for identifiers, every word is ink.
  const before = drawn(endOf('shipped'));
  assert.ok([0, 1, 2, 3, 4, 5].every((index) => rowPieces(before, index).every((piece) => piece.color === INK)) && piecesOf(before, QUERY_Y, X_NAME + 50, W).every((piece) => piece.color === INK));
});

test('what shipped hands over the two most similar chunks, and the rule the two most similar that hold the code; the others fade', () => {
  const end = drawn(timeline.duration);
  assert.deepEqual([columnOf(end, X_SHIPPED), columnOf(end, X_RULE)], [[[1, 'handed over', RED], [2, 'handed over', RED]], [[2, 'handed over', GREEN], [6, 'handed over', GREEN]]]);
  const alphaOf = (picture, index) => [...new Set(rowPieces(picture, index).map((piece) => piece.alpha))];
  assert.deepEqual([0, 1, 2, 3, 4, 5].map((index) => alphaOf(end, index)), [[FADED], [1], [1], [FADED], [FADED], [1]], 'the chunks 1, 4, and 5 do not hold the code, and fade');
  assert.deepEqual([0, 1, 2, 3, 4, 5].map((index) => alphaOf(drawn(endOf('ids')), index)), [[1], [1], [1], [1], [1], [1]], 'no chunk fades before the rule has made its candidates');
  assert.ok(end.written.filter((entry) => entry.text === 'handed over').every((entry) => entry.alpha === 1) && barsOf(end)[0].alpha === FADED, 'a faded row keeps its mark of what shipped at full strength');
  const headers = (picture) => ['as shipped', 'by the rule'].map((text) => picture.written.find((entry) => entry.text === text)).map((entry) => [entry.x, entry.color]);
  assert.deepEqual([headers(end), headers(drawn(endOf('chunks'))), headers(drawn(endOf('ids')))], [[[X_SHIPPED, RED], [X_RULE, GREEN]], [[X_SHIPPED, DIM], [X_RULE, DIM]], [[X_SHIPPED, RED], [X_RULE, DIM]]]);
  // The second query: a code that no chunk holds.
  assert.equal(lineOf(piecesOf(end, OTHER_Y, X_NAME + 50, W)), SECOND);
  assert.deepEqual(piecesOf(end, OTHER_Y, X_NAME + 50, W).filter((piece) => piece.color !== INK).map((piece) => [piece.text, piece.color]), [['E-4099', GREEN]]);
  assert.deepEqual(end.written.filter((entry) => entry.y > OTHER_Y && entry.y < OTHER_Y + 40).map((entry) => [entry.text, entry.color]), [['as shipped: chunks 1 and 2 are handed over again', RED], ['by the rule: no chunk holds E-4099, and none is handed over', GREEN]]);
});

test('the steps come in order: the chunks, what shipped, the identifiers row by row, the candidates, and the code without a page', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where = `at ${t.toFixed(2)}`;
    if (now.shipped > 0) assert.ok(near(now.rows, 6), where);
    if (now.wanted > 0) assert.equal(now.shipped, 1, where);
    if (now.marked > 0) assert.equal(now.wanted, 1, where);
    if (now.dim > 0) assert.ok(near(now.marked, 6), where);
    if (now.ruled > 0) assert.equal(now.dim, 1, where);
    if (now.otherQuery > 0) assert.equal(now.ruled, 1, where);
    if (now.otherShipped > 0) assert.equal(now.otherQuery, 1, where);
    if (now.otherRule > 0) assert.equal(now.otherShipped, 1, where);
    if (now.shippedLine > 0) assert.equal(now.otherRule, 1, where);
    if (now.ruleLine > 0) assert.equal(now.shippedLine, 1, where);
    if (now.practiceLine > 0) assert.equal(now.ruleLine, 1, where);
  }
  const first = drawn(endOf('chunks'));
  assert.deepEqual([barsOf(first).length, columnOf(first, X_SHIPPED).length, columnOf(first, X_RULE).length, first.written.filter((entry) => entry.y >= OTHER_Y - 2 && entry.y < 430).length], [6, 0, 0, 0], 'at first the chunks and their similarities');
  // While the identifiers are marked, a row gets its colors only when the marking has reached it.
  const moment = beatOf('ids').start + 1.2 + 1.2;
  const marking = drawn(moment);
  assert.ok(scene(moment).marked > 2.5 && scene(moment).marked < 2.6);
  assert.deepEqual([0, 1, 2, 3, 4, 5].map((index) => rowPieces(marking, index).filter((piece) => piece.color !== INK).length), [1, 1, 3, 0, 0, 0], 'three rows are marked, and the code in chunk 6 is still ink');
  assert.deepEqual([columnOf(marking, X_RULE).length, piecesOf(marking, QUERY_Y, X_NAME + 50, W).filter((piece) => piece.color === GREEN).length], [0, 1], 'the code of the query is green before the rows are');
  const ruled = drawn(endOf('rule'));
  assert.deepEqual([columnOf(ruled, X_RULE).length, ruled.written.filter((entry) => entry.y >= OTHER_Y - 2 && entry.y < 430).length], [2, 0]);
  const asked = drawn(beatOf('unknown').start + 2.2);
  assert.deepEqual(asked.written.filter((entry) => entry.y > OTHER_Y && entry.y < OTHER_Y + 40).map((entry) => entry.color), [RED], 'what shipped is told before the rule');
});

test('the final scene holds the rows, both queries, and the three lines, and drawScene runs against a bare 2D context at sampled moments', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual([end.rows, end.shipped, end.wanted, end.marked, end.dim, end.ruled, end.otherQuery, end.otherShipped, end.otherRule, end.shippedLine, end.ruleLine, end.practiceLine], [6, 1, 1, 6, 1, 1, 1, 1, 1, 1, 1, 1]);
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    const values = [now.rows, now.shipped, now.wanted, now.marked, now.dim, now.ruled, now.otherQuery, now.otherShipped, now.otherRule, now.shippedLine, now.ruleLine, now.practiceLine];
    if (before) values.forEach((value, index) => assert.ok(value >= before[index] - 1e-9, `nothing is taken back at ${t}`));
    assert.ok(now.caption.length > 20);
    before = values;
  }
  const { ctx, calls, written } = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  written.length = 0;
  drawScene(ctx, scene(timeline.duration));
  for (const needed of ['fillRect', 'fillText', 'measureText']) assert.ok(calls.has(needed), needed);
  const texts = written.map((entry) => entry.text);
  for (const text of ['six help chunks and a query with an error code: the most similar, and the ones that hold the code', 'a row is a chunk with its similarity to the query; green is the code of the query, and violet is another code',
    'query:', 'similarity', 'chunk', 'as shipped', 'by the rule', 'as shipped, the 2 most similar: chunks 1 and 2 for both queries, the first of them about E-4021', 'by the rule: chunks 2 and 6 for E-4012, and no chunk for E-4099',
    'practice: five digits or more are an identifier too; order 88123 gets chunks 2 and 4 in place of 1 and 2', 'similarity to the query', 'the code of the query', 'another code']) assert.ok(texts.includes(text), text);
  assert.deepEqual([texts.filter((text) => text === 'handed over').length, texts.filter((text) => text === 'query:').length, texts.filter((text) => text === 'E-4012').length], [4, 2, 4], 'two marks in each column, two queries, and the code of the query in the query, in two chunks, and in the key');
  assert.deepEqual(written.filter((entry) => entry.y > 360 && entry.y < 420).map((entry) => [entry.color, entry.x]), [[RED, X_NAME], [GREEN, X_NAME], [AMBER, X_NAME]]);
  assert.deepEqual(JSON.stringify(drawn(timeline.duration).written), JSON.stringify(drawn(timeline.duration + 60).written), 'the still picture is the frame the animation rests on');
});
