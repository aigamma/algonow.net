// The lesson animation must replay the real choice of chunks: its trace is
// compared with the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, isIdentifier, isIdentifierOrLongNumber, partsOf, identifiers, bySimilarity, byIdentifier, listOf, rowY, widthOf,
  X_NAME, X_NUM, X_BAR, BAR_SCALE, BAR_H, X_SCORE, X_TEXT, X_SHIPPED, X_RULE, QUERY_Y, ROW_TOP, ROW, CHAR, OTHER_Y, FADED, W, H, DROP, CLOSE_IN, linesOf, spotOf } from '../scenarios/match-identifiers-exactly-before-ranking/visuals/exactIdsModel.js';
import { near as within, frame } from './helpers/lesson-motion.mjs';

const at = (relative) => new URL(`../scenarios/match-identifiers-exactly-before-ranking/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(at('chunks.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(at('expected-trace.json'), 'utf8'));
const output = fs.readFileSync(at('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(at('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
// The scene without its motion: every part that is there stands in its place, as the still picture draws it.
const still = (seconds) => ({ ...scene(seconds), motion: undefined });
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
// The picture at rest at a moment, as the still picture draws it: every part that is there in its place, and no ring. The tests at the end of this file hold the motion.
const drawn = (seconds) => { const out = recorder(); drawScene(out.ctx, still(seconds)); return out; };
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
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, still(t));
  written.length = 0;
  drawScene(ctx, still(timeline.duration));
  assert.deepEqual([...calls].sort(), ['fillRect', 'fillText', 'measureText'], 'at rest nothing but boxes and texts, each word placed where the canvas measures the one before it');
  const moving = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.05) drawScene(moving.ctx, scene(t));
  assert.deepEqual([...moving.calls].sort(), ['beginPath', 'fillRect', 'fillText', 'measureText', 'rect', 'stroke'], 'in motion the rings are drawn too');
  const texts = written.map((entry) => entry.text);
  for (const text of ['six help chunks and a query with an error code: the most similar, and the ones that hold the code', 'a row is a chunk with its similarity to the query; green is the code of the query, and violet is another code',
    'query:', 'similarity', 'chunk', 'as shipped', 'by the rule', 'as shipped, the 2 most similar: chunks 1 and 2 for both queries, the first of them about E-4021', 'by the rule: chunks 2 and 6 for E-4012, and no chunk for E-4099',
    'practice: five digits or more are an identifier too; order 88123 gets chunks 2 and 4 in place of 1 and 2', 'similarity to the query', 'the code of the query', 'another code']) assert.ok(texts.includes(text), text);
  assert.deepEqual([texts.filter((text) => text === 'handed over').length, texts.filter((text) => text === 'query:').length, texts.filter((text) => text === 'E-4012').length], [4, 2, 4], 'two marks in each column, two queries, and the code of the query in the query, in two chunks, and in the key');
  assert.deepEqual(written.filter((entry) => entry.y > 360 && entry.y < 420).map((entry) => [entry.color, entry.x]), [[RED, X_NAME], [GREEN, X_NAME], [AMBER, X_NAME]]);
  assert.deepEqual(JSON.stringify(drawn(timeline.duration).written), JSON.stringify(drawn(timeline.duration + 60).written), 'the still picture is the frame the animation rests on');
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
// A moment, counted from the start of a step.
const when = (kind, seconds) => beatOf(kind).start + seconds;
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
// Every moment of a part, drawn in one colour.
const inColour = (items, color, what) => { assert.ok(items.length > 0 && items.every(([, item]) => item.color === color), `${what} is drawn in its colour`); return items; };
// A text that rises DROP px into its place and settles there `soon` seconds after coming in, no sooner and no later,
// fading in as it comes; gives when it was first drawn.
const settlesOn = (items, rest, what, soon = 0.4) => {
  const values = items.map(([, item]) => item.y);
  assert.ok(values.length > 0, `${what} is drawn`);
  oneWay(values.map((y) => -y), what);
  assert.ok(howMany(values) >= 5 && within(values[0], rest + DROP, 1) && within(values.at(-1), rest), `${what} comes ${DROP} px into place`);
  smooth(values.map((y) => -y), what);
  assert.ok(within(items.find(([, item]) => within(item.y, rest))[0] - items[0][0], soon, 0.03), `${what} is in place ${soon} seconds after coming in, no sooner and no later`);
  const alphas = items.map(([, item]) => item.alpha);
  oneWay(alphas, `${what}, fading in`);
  assert.ok(alphas[0] < 0.2 && alphas.at(-1) === 1, `${what} fades in as it comes`);
  return items[0][0];
};
// A text anywhere from DROP px under its place.
const textOf = (text, x, y) => (picture) => picture.texts.find((item) => item.alpha > 0 && item.text === text && within(item.x, x, 1e-6) && item.y >= y && item.y <= y + DROP);
// The bar of a row, however far its row has come and however wide it has grown.
const barOf = (index) => (picture) => picture.rects.find((rect) => rect.color === SLATE && rect.h === BAR_H && within(rect.x, X_BAR, 1e-6) && rect.y >= rowY(index) - BAR_H - 1e-6 && rect.y <= rowY(index) - BAR_H + DROP);
// A bar that grows from its left edge to its full width with an eased run, in `soon` seconds, no faster and no slower;
// gives when it was first drawn.
const grows = (items, wide, what, soon) => {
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
// a text, 2 px out, from its top (9 px over its foot) to a little under its foot.
const partBox = (x, y, before, text) => [x + [...before].length * 6.3 - 2, y - 9 - 2, [...text].length * 6.3 + 4, 11 + 4];
const FIRST_WORDS = ['Error', 'Error', 'Errors', 'If', 'Version', 'Error'];

test('in motion the chunks come one after another, 2.6 / 6 seconds apart: each row rises into place as it fades in, its bar grows from its left a tenth of a second later, and a white ring closes on its similarity as it lands; then one on the query', () => {
  const moments = momentsOf(beatOf('chunks'));
  const pace = 2.6 / 6;
  CHUNKS.forEach((chunk, index) => {
    const y = rowY(index), from = 0.4 + pace * index;
    for (const [text, x, color, what] of [[`${index + 1}`, X_NUM, DIM, 'number'], [SCORES[index].toFixed(2), X_SCORE, DIM, 'similarity'], [FIRST_WORDS[index], X_TEXT, INK, 'first word']]) {
      assert.ok(within(settlesOn(inColour(track(moments, textOf(text, x, y)), color, `the ${what} of chunk ${index + 1}`), y, `the ${what} of chunk ${index + 1}`, pace), when('chunks', from), 0.03), `chunk ${index + 1} comes ${from.toFixed(2)} seconds into the step`);
    }
    assert.ok(within(grows(track(moments, barOf(index)), SCORES[index] * BAR_SCALE, `the bar of chunk ${index + 1}`, 0.5), when('chunks', from + 0.1), 0.03), 'a tenth of a second after its row');
    assert.ok(within(closesOn(moments, INK, partBox(X_SCORE, y, '', SCORES[index].toFixed(2)), `the similarity of chunk ${index + 1}`), when('chunks', from + pace), 0.03), 'rung as its row lands');
  });
  assert.ok(within(closesOn(moments, INK, partBox(X_NAME + 50, QUERY_Y, '', FIRST), 'the query'), when('chunks', 3.3), 0.03), 'then the query');
  assert.ok(moments.every(([, picture]) => !picture.texts.some((item) => item.text === 'handed over')), 'nothing is handed over yet');
  assert.equal(ringsOf(moments).length, 7, 'seven rings in this step');
});

test('in motion what shipped hands over rises in, the most similar chunk first, 0.4 seconds apart, and a red ring closes on each as it lands; then a white one on the code of the first of them, another error', () => {
  const moments = momentsOf(beatOf('shipped'));
  [1, 2].forEach((number, rank) => {
    assert.ok(within(settlesOn(inColour(track(moments, textOf('handed over', X_SHIPPED, rowY(number - 1))), RED, `chunk ${number} handed over as shipped`), rowY(number - 1), `chunk ${number} handed over as shipped`), when('shipped', 0.5 + 0.4 * rank), 0.03), 'the most similar first');
    assert.ok(within(closesOn(moments, RED, partBox(X_SHIPPED, rowY(number - 1), '', 'handed over'), `chunk ${number} handed over as shipped`), when('shipped', 0.9 + 0.4 * rank), 0.03), 'rung as it lands');
  });
  assert.ok(within(closesOn(moments, INK, partBox(X_TEXT, rowY(0), 'Error ', 'E-4021'), 'the code of chunk 1'), when('shipped', 1.9), 0.03), 'then the code of the first');
  assert.ok(moments.every(([, picture]) => picture.texts.filter((item) => item.text === 'handed over').every((item) => within(item.x, X_SHIPPED, 1e-6))), 'nothing yet by the rule');
  assert.equal(ringsOf(moments).length, 3, 'three rings in this step');
});

test('in motion a green ring closes on the code of the query as it turns green, and then rings close on the identifiers of each chunk as it is marked, one chunk after another, green on the code of the query and violet on another', () => {
  const moments = momentsOf(beatOf('ids'));
  const rings = [[GREEN, X_NAME + 50, QUERY_Y, 'What does error ', 'E-4012', 0.5], [VIOLET, X_TEXT, rowY(0), 'Error ', 'E-4021', 1.2], [GREEN, X_TEXT, rowY(1), 'Error ', 'E-4012', 1.2 + 2.8 / 6],
    [VIOLET, X_TEXT, rowY(2), 'Errors ', 'E-4010', 1.2 + 2.8 * 2 / 6], [VIOLET, X_TEXT, rowY(2), 'Errors E-4010 to ', 'E-4019', 1.2 + 2.8 * 2 / 6], [GREEN, X_TEXT, rowY(2), 'Errors E-4010 to E-4019 are session errors, and ', 'E-4012', 1.2 + 2.8 * 2 / 6],
    [GREEN, X_TEXT, rowY(5), 'Error ', 'e-4012', 1.2 + 2.8 * 5 / 6]];
  for (const [color, x, y, before, text, seconds] of rings) {
    const came = closesOn(moments, color, partBox(x, y, before, text), `${text} at ${y}`);
    assert.ok(within(came, when('ids', seconds), 0.03), `${text} at ${y} is rung as it is marked`);
    const marked = moments.find(([t]) => t >= came)[1].texts.find((item) => item.text === text && within(item.x, x + [...before].length * 6.3, 1e-6) && within(item.y, y, 1e-6));
    assert.equal(marked.color, color, `${text} at ${y} has its colour as its ring closes`);
  }
  assert.equal(ringsOf(moments).length, 7, 'seven rings in this step');
});

test('in motion white rings close on the similarity of each candidate, the most similar first, and what the rule hands over rises in, 0.4 seconds apart, with a green ring on each as it lands', () => {
  const moments = momentsOf(beatOf('rule'));
  [2, 6, 3].forEach((number, rank) => assert.ok(within(closesOn(moments, INK, partBox(X_SCORE, rowY(number - 1), '', SCORES[number - 1].toFixed(2)), `the similarity of chunk ${number}`), when('rule', 1.1 + 0.2 * rank), 0.03), 'the most similar candidate first'));
  [2, 6].forEach((number, rank) => {
    assert.ok(within(settlesOn(inColour(track(moments, textOf('handed over', X_RULE, rowY(number - 1))), GREEN, `chunk ${number} handed over by the rule`), rowY(number - 1), `chunk ${number} handed over by the rule`), when('rule', 1.5 + 0.4 * rank), 0.03), 'the most similar first');
    assert.ok(within(closesOn(moments, GREEN, partBox(X_RULE, rowY(number - 1), '', 'handed over'), `chunk ${number} handed over by the rule`), when('rule', 1.9 + 0.4 * rank), 0.03), 'rung as it lands');
  });
  assert.equal(ringsOf(moments).length, 5, 'five rings in this step');
});

test('in motion the second query rises in, and a green ring closes on its code; what shipped hands over for it rises in, and a red ring closes on the chunks; what the rule hands over rises in, and green rings close on no chunk holding the code and on none handed over', () => {
  const moments = momentsOf(beatOf('unknown'));
  assert.ok(within(settlesOn(inColour(track(moments, textOf('query:', X_NAME, OTHER_Y)), DIM, 'the second query'), OTHER_Y, 'the second query', 0.5), when('unknown', 0.4), 0.03)
    && within(settlesOn(inColour(track(moments, textOf('What', X_NAME + 50, OTHER_Y)), INK, 'the first word of the second query'), OTHER_Y, 'the first word of the second query', 0.5), when('unknown', 0.4), 0.03), 'the second query comes first');
  assert.ok(within(closesOn(moments, GREEN, partBox(X_NAME + 50, OTHER_Y, 'What does error ', 'E-4099'), 'the code of the second query'), when('unknown', 1.0), 0.03));
  assert.ok(within(settlesOn(inColour(track(moments, textOf('as shipped: chunks 1 and 2 are handed over again', X_NAME + 50, OTHER_Y + 18)), RED, 'what shipped hands over again'), OTHER_Y + 18, 'what shipped hands over again', 0.5), when('unknown', 1.5), 0.03));
  assert.ok(within(closesOn(moments, RED, partBox(X_NAME + 50, OTHER_Y + 18, 'as shipped: ', 'chunks 1 and 2'), 'the chunks handed over again'), when('unknown', 2.1), 0.03));
  assert.ok(within(settlesOn(inColour(track(moments, textOf('by the rule: no chunk holds E-4099, and none is handed over', X_NAME + 50, OTHER_Y + 36)), GREEN, 'what the rule hands over'), OTHER_Y + 36, 'what the rule hands over', 0.5), when('unknown', 2.8), 0.03));
  assert.ok(within(closesOn(moments, GREEN, partBox(X_NAME + 50, OTHER_Y + 36, 'by the rule: ', 'no chunk holds E-4099'), 'no chunk holds the code'), when('unknown', 3.4), 0.03)
    && within(closesOn(moments, GREEN, partBox(X_NAME + 50, OTHER_Y + 36, 'by the rule: no chunk holds E-4099, and ', 'none is handed over'), 'none handed over'), when('unknown', 3.8), 0.03));
  assert.equal(ringsOf(moments).length, 4, 'four rings in this step');
});

test('in motion the result as shipped rises in, and red rings close on the chunks it hands over for both queries and on what the first of them is about; then the result by the rule, and green rings on its chunks and on no chunk for the second code', () => {
  const moments = momentsOf(beatOf('totals'));
  const shipped = 'as shipped, the 2 most similar: chunks 1 and 2 for both queries, the first of them about E-4021', ruled = 'by the rule: chunks 2 and 6 for E-4012, and no chunk for E-4099';
  assert.ok(within(settlesOn(inColour(track(moments, textOf(shipped, X_NAME, 368)), RED, 'the result as shipped'), 368, 'the result as shipped', 0.5), when('totals', 0.5), 0.03)
    && within(settlesOn(inColour(track(moments, textOf(ruled, X_NAME, 386)), GREEN, 'the result by the rule'), 386, 'the result by the rule', 0.5), when('totals', 1.4), 0.03), 'the result as shipped, then the one by the rule');
  const rung = [[RED, 368, 'as shipped, the 2 most similar: ', 'chunks 1 and 2 for both queries'], [RED, 368, 'as shipped, the 2 most similar: chunks 1 and 2 for both queries, ', 'the first of them about E-4021'],
    [GREEN, 386, 'by the rule: ', 'chunks 2 and 6 for E-4012'], [GREEN, 386, 'by the rule: chunks 2 and 6 for E-4012, and ', 'no chunk for E-4099']].map(([color, y, before, text]) => closesOn(moments, color, partBox(X_NAME, y, before, text), text));
  assert.ok([1.1, 1.4, 2.0, 2.4].every((seconds, k) => within(rung[k], when('totals', seconds), 0.03)), 'one after another');
  assert.equal(ringsOf(moments).length, 4, 'four rings in this step');
});

test('in motion the result of the practice variation rises in, and amber rings close on the order, the chunks it gets, and the chunks in place of which', () => {
  const moments = momentsOf(beatOf('practice'));
  const line = 'practice: five digits or more are an identifier too; order 88123 gets chunks 2 and 4 in place of 1 and 2';
  assert.ok(within(settlesOn(inColour(track(moments, textOf(line, X_NAME, 404)), AMBER, 'the result of the practice variation'), 404, 'the result of the practice variation', 0.5), when('practice', 0.6), 0.03));
  const rung = [['practice: five digits or more are an identifier too; ', 'order 88123'], ['practice: five digits or more are an identifier too; order 88123 gets ', 'chunks 2 and 4'], ['practice: five digits or more are an identifier too; order 88123 gets chunks 2 and 4 in place of ', '1 and 2']]
    .map(([before, text]) => closesOn(moments, AMBER, partBox(X_NAME, 404, before, text), text));
  assert.ok([1.2, 1.6, 2.0].every((seconds, k) => within(rung[k], when('practice', seconds), 0.03)), 'one after another');
  assert.equal(ringsOf(moments).length, 3, 'three rings in this step');
});

test('every step ends on the picture at rest: no ring is left, every part is either not there yet or in place, and the frame is the one drawn without motion', () => {
  assert.deepEqual([DROP, CLOSE_IN, CHAR], [8, 6, 6.3], 'a part comes 8 px into its place, a ring closes in from 6 px out, and a sign is counted 6.3 px wide');
  const picture = (out) => JSON.stringify([out.rects, out.strokes, out.texts, out.paths]);
  for (const beat of timeline.beats) {
    const end = beat.start + beat.duration - 1e-6;
    const { motion } = scene(end);
    assert.deepEqual(motion.rings, [], `${beat.kind}: no ring`);
    const values = [...motion.rows, ...motion.bars, ...motion.shipped, ...motion.ruled, ...Object.values(motion.texts)];
    assert.ok(values.length === 6 + 6 + 2 + 2 + 6 && values.every((value) => value === 0 || value === 1), `${beat.kind}: every part is either not there yet or in place`);
    assert.equal(picture(drawnAt(end)), picture(restingAt(end)), `${beat.kind}: the moving picture ends on the picture at rest`);
  }
  const lines = linesOf(trace);
  assert.deepEqual([lines, ...Object.values(lines).map((pieces) => pieces.join(''))],
    [{ otherShipped: ['as shipped: ', 'chunks 1 and 2', ' are handed over again'], otherRule: ['by the rule: ', 'no chunk holds E-4099', ', and ', 'none is handed over'],
      shipped: ['as shipped, the 2 most similar: ', 'chunks 1 and 2 for both queries', ', ', 'the first of them about E-4021'], rule: ['by the rule: ', 'chunks 2 and 6 for E-4012', ', and ', 'no chunk for E-4099'],
      practice: ['practice: five digits or more are an identifier too; ', 'order 88123', ' gets ', 'chunks 2 and 4', ' in place of ', '1 and 2'] },
    'as shipped: chunks 1 and 2 are handed over again', 'by the rule: no chunk holds E-4099, and none is handed over', 'as shipped, the 2 most similar: chunks 1 and 2 for both queries, the first of them about E-4021',
    'by the rule: chunks 2 and 6 for E-4012, and no chunk for E-4099', 'practice: five digits or more are an identifier too; order 88123 gets chunks 2 and 4 in place of 1 and 2'], 'the pieces that the rings point into make up the lines that are drawn');
  assert.deepEqual([spotOf(CHUNKS[2], 'E-4012', ENDS), spotOf(CHUNKS[5], 'E-4012', ENDS), spotOf('see (E-4012)? now', 'E-4012', ENDS), spotOf(CHUNKS[3], 'E-4012', ENDS), spotOf('E-4012 first', 'E-4012', ENDS)],
    [['Errors E-4010 to E-4019 are session errors, and ', 'E-4012'], ['Error ', 'e-4012'], ['see (', 'E-4012'], null, ['', 'E-4012']], 'an identifier is found where it stands, as it is written, after the punctuation at its start');
  assert.equal(spotOf(CHUNKS[3], undefined, ENDS), null, 'a text without an identifier to look for has no ring');
});

test('for other inputs too every step ends on the picture at rest, and the motion follows the chunks: three handed over each way, four chunks, a code that one chunk holds in a longer query, a second code that a chunk holds, and chunk 3 the most similar', () => {
  const picture = (out) => JSON.stringify([out.rects, out.strokes, out.texts, out.paths]);
  // The same lesson on other chunks or queries: its trace, its timeline, and its scene at a moment.
  const other = (changes) => { const given = { ...data, ...changes }; const traced = buildTrace(given); const line = buildTimeline(traced); return { line, of: (seconds) => sceneAt(line, traced, given, seconds) }; };
  const variants = {
    three: other({ k: 3 }),
    four: other({ chunks: CHUNKS.slice(0, 4), queries: [[FIRST, SCORES.slice(0, 4)], [SECOND, OTHER_SCORES.slice(0, 4)]] }),
    single: other({ queries: [['What does the error E-4010 mean?', SCORES], [SECOND, OTHER_SCORES]] }),
    held: other({ queries: [[FIRST, SCORES], ['What does error E-4021 mean?', OTHER_SCORES]] }),
    top: other({ queries: [[FIRST, [0.84, 0.82, 0.9, 0.66, 0.58, 0.79]], [SECOND, OTHER_SCORES]] }),
  };
  for (const some of Object.values(variants)) {
    for (const beat of some.line.beats) {
      const end = beat.start + beat.duration - 1e-6;
      assert.deepEqual(some.of(end).motion.rings, [], `${beat.kind}: no ring`);
      assert.equal(picture(drawnAt(end, some.of)), picture(restingAt(end, some.of)), `${beat.kind}: the picture at rest`);
    }
  }
  const beatIn = (some, kind) => some.line.beats.find((beat) => beat.kind === kind);
  const atIn = (some, kind, seconds) => beatIn(some, kind).start + seconds;
  const stepOf = (some, kind) => momentsOf(beatIn(some, kind), some.of);
  // The rings of a step; every ring and text inside the picture as it moves.
  const count = (some, kind) => {
    const moments = stepOf(some, kind);
    moments.forEach(([t, drawnThen]) => {
      drawnThen.paths.forEach((path) => assert.ok(path.box[0] >= 0 && path.box[2] <= W && path.box[1] >= 55 && path.box[3] <= H && path.box.every(Number.isFinite), `a ring inside the picture at ${t.toFixed(2)}`));
      drawnThen.texts.forEach((item) => assert.ok(item.x >= 0 && item.x + [...item.text].length * 6.3 * (item.y === 30 ? 13 / 10.5 : 1) <= W && item.y >= 20 && item.y <= H, `a text inside the picture at ${t.toFixed(2)}`));
    });
    return ringsOf(moments).length;
  };
  assert.deepEqual(Object.fromEntries(Object.entries(variants).map(([name, some]) => [name, kinds.map((kind) => count(some, kind))])), {
    three: [7, 4, 7, 6, 4, 4, 3], four: [5, 3, 6, 4, 4, 4, 3], single: [7, 3, 7, 2, 4, 4, 3], held: [7, 3, 7, 5, 3, 4, 3], top: [7, 3, 7, 5, 4, 4, 3] });
  const { three, four, single, held, top } = variants;
  // Three handed over each way: the third comes 0.8 seconds after the first, and the code of the first chunk is rung
  // once all three are in.
  assert.ok(within(settlesOn(track(stepOf(three, 'shipped'), textOf('handed over', X_SHIPPED, rowY(5))), rowY(5), 'chunk 6 handed over as shipped'), atIn(three, 'shipped', 0.5 + 0.8), 0.03)
    && within(closesOn(stepOf(three, 'shipped'), INK, partBox(X_TEXT, rowY(0), 'Error ', 'E-4021'), 'the code of chunk 1'), atIn(three, 'shipped', 0.5 + 1.2 + 0.2 + 0.4), 0.03)
    && within(closesOn(stepOf(three, 'rule'), GREEN, partBox(X_RULE, rowY(2), '', 'handed over'), 'chunk 3 handed over by the rule'), atIn(three, 'rule', 1.5 + 0.8 + 0.4), 0.03), 'three handed over each way');
  // Four chunks: they come 2.6 / 4 seconds apart and are marked 2.8 / 4 seconds apart, and the two candidates are rung
  // 0.4 seconds apart.
  assert.ok(within(settlesOn(track(stepOf(four, 'chunks'), textOf('Errors', X_TEXT, rowY(2))), rowY(2), 'the third of four chunks', 2.6 / 4), atIn(four, 'chunks', 0.4 + 1.3), 0.03)
    && within(grows(track(stepOf(four, 'chunks'), barOf(3)), SCORES[3] * BAR_SCALE, 'the bar of the fourth of four chunks', 0.5), atIn(four, 'chunks', 0.4 + 1.95 + 0.1), 0.03)
    && within(closesOn(stepOf(four, 'ids'), GREEN, partBox(X_TEXT, rowY(1), 'Error ', 'E-4012'), 'the code in chunk 2'), atIn(four, 'ids', 1.2 + 0.7), 0.03)
    && within(closesOn(stepOf(four, 'rule'), INK, partBox(X_SCORE, rowY(2), '', '0.71'), 'the similarity of the second candidate'), atIn(four, 'rule', 1.5), 0.03), 'four chunks');
  // A code that one chunk holds, asked in a longer query: the ring on the query is as wide as the query, and the ring on its code
  // stands after the words before it; E-4010 in chunk 3 is green and the others violet, and its one candidate is rung at once.
  assert.ok(within(closesOn(stepOf(single, 'chunks'), INK, partBox(X_NAME + 50, QUERY_Y, '', 'What does the error E-4010 mean?'), 'the longer query'), atIn(single, 'chunks', 3.3), 0.03)
    && within(closesOn(stepOf(single, 'ids'), GREEN, partBox(X_NAME + 50, QUERY_Y, 'What does the error ', 'E-4010'), 'the code of the longer query'), atIn(single, 'ids', 0.5), 0.03), 'the ring on the query is its own');
  assert.ok(within(closesOn(stepOf(single, 'ids'), GREEN, partBox(X_TEXT, rowY(2), 'Errors ', 'E-4010'), 'E-4010 in chunk 3'), atIn(single, 'ids', 1.2 + 2.8 * 2 / 6), 0.03)
    && within(closesOn(stepOf(single, 'ids'), VIOLET, partBox(X_TEXT, rowY(1), 'Error ', 'E-4012'), 'E-4012 in chunk 2'), atIn(single, 'ids', 1.2 + 2.8 / 6), 0.03)
    && within(closesOn(stepOf(single, 'rule'), INK, partBox(X_SCORE, rowY(2), '', '0.71'), 'the similarity of the one candidate'), atIn(single, 'rule', 1.1), 0.03), 'a code that one chunk holds');
  // Chunk 3 the most similar: the white ring as shipped closes on the first code of chunk 3, where it stands, not on a code of chunk 1.
  assert.ok(within(closesOn(stepOf(top, 'shipped'), INK, partBox(X_TEXT, rowY(2), 'Errors ', 'E-4010'), 'the first code of chunk 3'), atIn(top, 'shipped', 1.9), 0.03), 'the code of the chunk handed over first');
  // A second code that a chunk holds: the rule hands over chunk 1 for it, which is rung, and there is nothing after it.
  assert.ok(within(closesOn(stepOf(held, 'unknown'), GREEN, partBox(X_NAME + 50, OTHER_Y + 36, 'by the rule: ', 'chunks 1'), 'the chunk that holds the second code'), atIn(held, 'unknown', 3.4), 0.03), 'a second code that a chunk holds');
});
