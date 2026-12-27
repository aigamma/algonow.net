// The lesson animation must replay the real cuts: its trace is compared with
// the fixture the Python suite derives from solution.py, practice_answer.py,
// and starter.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, cutRight, fit, rowY, widthOf,
  X_NAME, X_TOKENS, X_COUNT, ROW_TOP, ROW, SECOND, CHAR, W, H } from '../scenarios/cut-the-prompt-not-the-answer-when-an-example-is-too-long/visuals/cutPromptModel.js';

const at = (relative) => new URL(`../scenarios/cut-the-prompt-not-the-answer-when-an-example-is-too-long/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(at('examples.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(at('expected-trace.json'), 'utf8'));
const output = fs.readFileSync(at('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(at('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const endOf = (kind) => beatOf(kind).start + beatOf(kind).duration - 0.01;
const EXAMPLES = data.examples;
const NAMES = EXAMPLES.map(([name]) => name);
const LIMIT = data.limit;
const JOINED = EXAMPLES.map(([, prompt, answer]) => [...prompt, ...answer]);
const INK = '#e9edf6', DIM = '#9aa5bd', FAINT = '#6f7b98', GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const near = (one, other) => Math.abs(one - other) < 1e-6;
// An example fitted another way: the answer is laid down first, and tokens of the prompt are put in front of it one
// by one, from the newest back, while there is room.
function fitAnother(prompt, answer, limit, least = 0) {
  if (answer.length >= limit) return null;
  const tokens = [...answer];
  let taken = 0;
  for (let place = prompt.length - 1; place >= 0 && tokens.length < limit; place -= 1) { tokens.unshift(prompt[place]); taken += 1; }
  return taken < least && taken < prompt.length ? null : tokens;
}
// Seeded pairs of a prompt and an answer of numbered tokens.
function pairsOf(seed, count) {
  let state = seed;
  const next = (below) => { state = (state * 1103515245 + 12345) % 2147483648; return Math.floor(state / 65536) % below; };
  return Array.from({ length: count }, () => [Array.from({ length: next(30) }, (unused, place) => `p${place}`), Array.from({ length: 1 + next(24) }, (unused, place) => `a${place}`)]);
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
// The x of each token of an example on its line, as the model lays them out where the canvas cannot measure.
// Places on the canvas are compared to a thousandth of a pixel: sums of widths differ in their last digits.
const fine = (value) => Math.round(value * 1000) / 1000;
const xsOf = (tokens) => { let x = X_TOKENS; return tokens.map((token) => { const here = x; x += (token.length + 1) * CHAR; return fine(here); }); };
// One line of an example as it is drawn: for each token its text, its color, and whether it is struck out.
function lineOf(picture, index, line) {
  const y = rowY(index, line);
  const words = picture.written.filter((entry) => near(entry.y, y) && entry.x >= X_TOKENS && entry.x < X_COUNT).sort((one, other) => one.x - other.x);
  const strikes = picture.rects.filter((rect) => rect.h === 1 && near(rect.y, y - 3));
  return words.map((entry) => [entry.text, entry.color, strikes.some((rect) => near(rect.x, entry.x) && near(rect.w, entry.text.length * CHAR) && rect.color === entry.color), fine(entry.x)]);
}
const marksOf = (picture, index, line) => picture.rects.filter((rect) => rect.w === 1 && rect.h === 15 && near(rect.y, rowY(index, line) - 11)).map((rect) => [fine(rect.x + 4), rect.color, rect.alpha]);
const countsOf = (picture, line) => picture.written.filter((entry) => entry.x === X_COUNT && NAMES.some((name, index) => near(entry.y, rowY(index, line)))).map((entry) => [Math.round((entry.y - ROW_TOP - line * SECOND) / ROW), entry.text, entry.color]);
const sidesOf = (picture, line) => picture.rects.filter((rect) => rect.w === 3 && rect.h === 11 && rect.x === X_TOKENS - 12 && rect.y < 400).filter((rect) => NAMES.some((name, index) => near(rect.y, rowY(index, line) - 9))).map((rect) => rect.color);

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual([trace.rows.map((row) => row.answerKept), trace.rows.map((row) => row.promptKept), trace.wholeShipped, trace.wholeRuled, trace.dropped, trace.practice], [[7, 0, 3, 10], [4, 8, 5, null], 1, 3, 1, { least: 6, rows: [['wrong invoice', 4], ['old address', 8], ['logged out', null], ['export', null]], kept: 2 }]);
  for (const [prompt, answer] of [...EXAMPLES.map(([, prompt, answer]) => [prompt, answer]), ...pairsOf(71, 500)]) {
    for (const limit of [1, 5, 14, 20, 60]) {
      assert.deepEqual(cutRight(prompt, answer, limit), [...prompt, ...answer].filter((token, place) => place < limit));
      const tokens = fit(prompt, answer, limit);
      assert.deepEqual(tokens, fitAnother(prompt, answer, limit), `${prompt.length} and ${answer.length} tokens into ${limit}`);
      if (tokens !== null) assert.deepEqual([tokens, tokens.length <= limit, tokens.slice(tokens.length - answer.length)], [[...prompt, ...answer].slice(-limit), true, answer], 'an example that is kept is the last tokens of prompt and answer, with the answer whole');
      for (const least of [1, 3, 6, 9]) assert.deepEqual(fit(prompt, answer, limit, least), fitAnother(prompt, answer, limit, least));
    }
  }
  const letters = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
  const exes = (count) => Array(count).fill('x');
  assert.deepEqual([fit(['a', 'b'], exes(14), 14), fit(['a', 'b'], exes(13), 14), fit(['a', 'b'], ['c'], 14), fit([], ['x'], 14), fit(letters, exes(10), 14, 6), fit(['a', 'b'], exes(10), 14, 6), fit(letters, exes(8), 14, 6).length, fit(letters, exes(9), 14, 6), cutRight(letters, exes(3), 0)],
    [null, ['b', ...exes(13)], ['a', 'b', 'c'], ['x'], null, ['a', 'b', ...exes(10)], 14, null, []], 'with no room left the example is dropped, where a slice from minus zero would keep the whole prompt');
  assert.deepEqual([NAMES, EXAMPLES.map(([, prompt]) => prompt.length), EXAMPLES.map(([, , answer]) => answer.length), LIMIT, data.practice.least, EXAMPLES.every(([, , answer]) => answer.at(-1) === '<end>')], [['wrong invoice', 'old address', 'logged out', 'export'], [4, 15, 11, 4], [7, 6, 9, 16], 14, 6, true],
    'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty-one seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['examples', 'limit', 'shipped', 'again', 'ruled', 'totals', 'practice']);
});

test('captions state the measured results, in the names the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['4 examples. Each is a prompt, the conversation so far, and after it the answer that the model should learn to give', 'The model takes 14 tokens for one example. As shipped, prompt and answer are joined, and the first 14 tokens are kept',
    'the answer of old address is gone, with 0 of 6 tokens left, and 2 more answers stop in the middle', 'the answer stays whole, and the room that it leaves goes to the end of the prompt: the last 14 tokens are kept, and not the first',
    'old address keeps 8 of 15. The answer of export has 16 tokens and leaves no room, so that example is dropped', 'Examples with their whole answer: 1 of 4 as shipped, and 3 of 4 by the rule. Dropped by the rule: 1',
    'With at least 6 tokens of a prompt that is cut, logged out is dropped as well: examples kept: 2 of 4']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ['4 examples, and room for 14 tokens in each', 'wrong invoice  4       7       answer 7 of 7       answer 7 of 7, prompt 4 of 4', 'old address    15      6       answer 0 of 6       answer 6 of 6, prompt 8 of 15', 'logged out     11      9       answer 3 of 9       answer 9 of 9, prompt 5 of 11',
    'export         4       16      answer 10 of 16     dropped', 'as shipped: examples with their whole answer: 1 of 4', 'by the rule: examples with their whole answer: 3 of 4; dropped: 1']) assert.ok(output.includes(printed), printed);
  for (const printed of ['4 examples, room for 14 tokens, and at least 6 tokens of a prompt that is cut', 'old address    15      6       kept, with 8 of the prompt', 'logged out     11      9       dropped', '2 of 4 examples kept']) assert.ok(practiceOutput.includes(printed), printed);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('every example is a line of words, the prompt in grey and the answer in white, with nothing struck out at first', () => {
  const start = drawn(endOf('examples'));
  EXAMPLES.forEach(([name, prompt, answer], index) => {
    assert.deepEqual(lineOf(start, index, 0), JOINED[index].map((token, place) => [token, place < prompt.length ? DIM : INK, false, xsOf(JOINED[index])[place]]), `${name}: every token in its place, the prompt first`);
    assert.equal(lineOf(start, index, 1).length, 0, 'the line of the rule comes later');
  });
  assert.deepEqual(start.written.filter((entry) => entry.x === X_NAME && NAMES.includes(entry.text)).map((entry) => [entry.text, entry.y, entry.color]), NAMES.map((name, index) => [name, rowY(index), INK]));
  assert.deepEqual([sidesOf(start, 0), sidesOf(start, 1), countsOf(start, 0).length, [0, 1, 2, 3].flatMap((index) => marksOf(start, index, 0)).length], [[RED, RED, RED, RED], [], 0, 0]);
  assert.deepEqual([0, 1, 2, 3].filter((index) => lineOf(drawn(beatOf('examples').start + 0.4 + 1.6), index, 0).length > 0), [0, 1], 'the examples come in from the top');
  const longest = Math.max(...JOINED.map((tokens) => tokens.join(' ').length));
  assert.ok(X_TOKENS + longest * CHAR * 1.1 + 8 < X_COUNT && X_COUNT + 8 * 6.3 * 1.1 + 12 < W && X_NAME + 13 * 6.3 * 1.1 + 2 < X_TOKENS - 12 && SECOND >= 18 && ROW > SECOND + 30 && rowY(3, 1) + 12 < 386 - 14 && rowY(1) - rowY(0) === ROW && rowY(0, 1) - rowY(0) === SECOND,
    'the longest line of words ends before the counts begin, and the two lines of an example stand closer than two examples');
  assert.deepEqual([widthOf({ measureText: (text) => ({ width: text.length * 7 }) }, 'abc'), widthOf({ measureText: () => undefined }, 'abc')], [21, 3 * CHAR], 'a word is measured by the canvas where it can measure');
});

test('as shipped the words after the fourteenth are struck out, and the cut words of the answer are red', () => {
  const marked = drawn(endOf('limit'));
  EXAMPLES.forEach(([name], index) => {
    assert.deepEqual(marksOf(marked, index, 0), JOINED[index].length > LIMIT ? [[xsOf(JOINED[index])[LIMIT], INK, 1]] : [], `${name}: a mark before the fifteenth token, where there is one`);
    assert.ok(lineOf(marked, index, 0).every(([, , struck]) => !struck), 'nothing is cut yet');
  });
  const end = drawn(endOf('shipped'));
  EXAMPLES.forEach(([name, prompt, answer], index) => {
    assert.deepEqual(lineOf(end, index, 0).map(([token, color, struck]) => [token, color, struck]), JOINED[index].map((token, place) => [token, place < LIMIT ? (place < prompt.length ? DIM : INK) : (place < prompt.length ? FAINT : RED), place >= LIMIT]),
      `${name}: the first 14 tokens are kept, and a cut token of the answer is red`);
    assert.equal(lineOf(end, index, 0).filter(([, color, struck]) => color === INK && !struck).length, trace.rows[index].answerKept, 'the white words that are left are the answer tokens that the table counts');
  });
  assert.deepEqual(countsOf(end, 0), [[0, '7 of 7', DIM], [1, '0 of 6', RED], [2, '3 of 9', RED], [3, '10 of 16', RED]]);
  assert.deepEqual([lineOf(end, 1, 0).filter(([, , struck]) => struck).map(([token]) => token), lineOf(end, 2, 0).filter(([, , struck]) => !struck).slice(-3).map(([token]) => token)], [['it', 'please', 'update', 'it', 'in', 'settings', '<end>'], ['clear', 'the', 'saved']],
    'the whole answer of old address is struck out, and the answer of logged out stops after three words');
  const some = drawn(beatOf('shipped').start + 0.4 + 1.5);
  assert.deepEqual([[0, 1, 2, 3].map((index) => lineOf(some, index, 0).some(([, , struck]) => struck)), countsOf(some, 0).map(([index]) => index)], [[false, true, false, false], [0, 1]], 'the cuts are made example by example from the top');
});

test('by the rule the oldest words of the prompt are struck out, the answer is whole and green, and one example is dropped', () => {
  const again = drawn(endOf('again'));
  EXAMPLES.forEach(([name, prompt], index) => {
    assert.deepEqual(lineOf(again, index, 1).map(([token, color, struck]) => [token, color, struck]), JOINED[index].map((token, place) => [token, place < prompt.length ? DIM : INK, false]), `${name}: the whole example a second time, before the cut of the rule`);
  });
  assert.deepEqual([sidesOf(again, 1), countsOf(again, 1).length], [[GREEN, GREEN, GREEN, GREEN], 0]);
  const end = drawn(timeline.duration);
  EXAMPLES.forEach(([name, prompt, answer], index) => {
    const kept = trace.rows[index].promptKept;
    const from = kept === null ? JOINED[index].length : prompt.length - kept;
    assert.deepEqual(lineOf(end, index, 1).map(([token, color, struck]) => [token, color, struck]), JOINED[index].map((token, place) => [token, place < from ? FAINT : (place < prompt.length ? DIM : GREEN), place < from]),
      `${name}: the oldest tokens are struck out, and the answer is green`);
    const left = lineOf(end, index, 1).filter(([, , struck]) => !struck).map(([token]) => token);
    assert.deepEqual(left, kept === null ? [] : JOINED[index].slice(-LIMIT), 'what is left is the last 14 tokens, or nothing');
    assert.deepEqual(marksOf(end, index, 1), from > 0 && from < JOINED[index].length ? [[xsOf(JOINED[index])[from], INK, 1]] : [], 'a mark before the first token that is kept, where the prompt is cut');
    assert.deepEqual(lineOf(end, index, 0).filter(([, , struck]) => !struck).map(([token]) => token), JOINED[index].slice(0, LIMIT), 'and the upper line still holds the first 14');
  });
  assert.deepEqual(countsOf(end, 1), [[0, '7 of 7', GREEN], [1, '6 of 6', GREEN], [2, '9 of 9', GREEN], [3, 'dropped', GREEN]]);
  assert.deepEqual([lineOf(end, 1, 1).filter(([, , struck]) => struck).map(([token]) => token), lineOf(end, 3, 1).every(([, color, struck]) => struck && color === FAINT)], [['i', 'moved', 'house', 'last', 'month', 'and', 'the'], true],
    'old address loses its first seven words, and every word of export is struck out');
  const some = drawn(beatOf('ruled').start + 0.4 + 1.5);
  assert.deepEqual([[0, 1, 2, 3].map((index) => lineOf(some, index, 1).some(([, color]) => color === GREEN)), countsOf(some, 1).map(([index]) => index)], [[true, true, false, false], [0, 1]], 'the cuts of the rule are made example by example too');
});

test('the steps come in order: the examples, the mark of the limit, the cut that shipped, the examples again, the cut of the rule, and the results', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where = `at ${t.toFixed(2)}`;
    assert.ok(now.rows >= 0 && now.rows <= 4 + 1e-9 && now.cutShipped <= 4 + 1e-9 && now.again <= 4 + 1e-9 && now.cutRuled <= 4 + 1e-9, where);
    if (now.mark > 0) assert.ok(near(now.rows, 4), where);
    if (now.cutShipped > 0) assert.equal(now.mark, 1, where);
    if (now.again > 0) assert.ok(near(now.cutShipped, 4), where);
    if (now.cutRuled > 0) assert.ok(near(now.again, 4), where);
    if (now.shippedLine > 0) assert.ok(near(now.cutRuled, 4), where);
    if (now.ruleLine > 0) assert.equal(now.shippedLine, 1, where);
    if (now.practiceLine > 0) assert.equal(now.ruleLine, 1, where);
  }
  // No word is ever struck out on a line whose count is not yet written, and no count stands beside a line that is not cut.
  for (let t = 0; t <= timeline.duration; t += 0.1) {
    const picture = drawn(t);
    for (const line of [0, 1]) {
      const counted = countsOf(picture, line).map(([index]) => index);
      EXAMPLES.forEach((example, index) => { if (lineOf(picture, index, line).some(([, , struck]) => struck)) assert.ok(counted.includes(index), `at ${t.toFixed(1)}`); });
    }
  }
  const totals = drawn(beatOf('totals').start + 1.2);
  assert.deepEqual(totals.written.filter((entry) => entry.y > 376 && entry.y < 430).map((entry) => entry.color), [RED], 'the result as shipped comes before the result of the rule');
});

test('the final scene holds both lines of every example and the three results, and drawScene runs against a bare 2D context at sampled moments', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual([end.rows, end.mark, end.cutShipped, end.again, end.cutRuled, end.shippedLine, end.ruleLine, end.practiceLine], [4, 1, 4, 4, 4, 1, 1, 1]);
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    const values = [now.rows, now.mark, now.cutShipped, now.again, now.cutRuled, now.shippedLine, now.ruleLine, now.practiceLine];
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
  for (const text of ['an example is too long for 14 tokens: which end is cut, the answer or the oldest part of the prompt?', 'grey words are the prompt and white words the answer; a word that is struck out does not reach the model',
    'upper line: as shipped; lower line: by the rule', 'as shipped: the first 14 tokens are kept; examples with their whole answer: 1 of 4', 'by the rule: the last 14 tokens are kept, if the answer leaves room; examples with their whole answer: 3 of 4; dropped: 1',
    'practice: at least 6 tokens of a prompt that is cut, so logged out is dropped too; examples kept: 2 of 4', 'as shipped', 'by the rule', 'a word of the answer that is cut', 'an answer that is kept whole']) assert.ok(texts.includes(text), text);
  assert.deepEqual(written.filter((entry) => entry.y > 376 && entry.y < 430).map((entry) => [entry.color, entry.x, entry.y]), [[RED, X_NAME, 386], [GREEN, X_NAME, 404], [AMBER, X_NAME, 422]]);
  const key = drawn(timeline.duration);
  assert.deepEqual([key.rects.filter((rect) => rect.y === 442).map((rect) => [rect.color, rect.w, rect.h]), written.filter((entry) => entry.y === 451).map((entry) => [entry.text, entry.color]), key.rects.filter((rect) => rect.y === 448).map((rect) => [rect.color, rect.h])],
    [[[RED, 3, 11], [GREEN, 3, 11]], [['as shipped', DIM], ['by the rule', DIM], ['answer', RED], ['a word of the answer that is cut', DIM], ['answer', GREEN], ['an answer that is kept whole', DIM]], [[RED, 1]]], 'the key has the two marks of the lines, a cut word of the answer, and a kept one');
  assert.deepEqual([[0, 1, 2, 3].map((index) => lineOf(key, index, 0).length), [0, 1, 2, 3].map((index) => lineOf(key, index, 1).length)], [[11, 21, 20, 20], [11, 21, 20, 20]]);
  const picture = (seconds) => { const out = drawn(seconds); return JSON.stringify([out.written, out.rects]); };
  assert.equal(picture(timeline.duration), picture(timeline.duration + 60), 'the still picture is the frame the animation rests on');
});
