// The lesson animation must replay the real cuts: its trace is compared with
// the fixture the Python suite derives from solution.py, practice_answer.py,
// and starter.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, cutRight, fit, rowY, widthOf,
  X_NAME, X_TOKENS, X_COUNT, ROW_TOP, ROW, SECOND, CHAR, W, H, DROP, CLOSE_IN } from '../scenarios/cut-the-prompt-not-the-answer-when-an-example-is-too-long/visuals/cutPromptModel.js';
import { near as within, frame } from './helpers/lesson-motion.mjs';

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
// The picture at rest with the same counts: the scene drawn without its motion. Every step ends on it, and the tests
// of what stands there at a moment in the middle of a step read it; the tests of the motion further down read the moving picture.
const still = (seconds) => { const out = recorder(); drawScene(out.ctx, { ...scene(seconds), motion: undefined }); return out; };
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
  assert.deepEqual([0, 1, 2, 3].filter((index) => lineOf(still(beatOf('examples').start + 0.4 + 1.6), index, 0).length > 0), [0, 1], 'the examples come in from the top');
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
  const some = still(beatOf('shipped').start + 0.4 + 1.5);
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
  const some = still(beatOf('ruled').start + 0.4 + 1.5);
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
    const picture = still(t);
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

// ---------------------------------------------------------------- motion

const drawnAt = (seconds) => frame(W, H, scene, drawScene, seconds);
const restingAt = (seconds) => frame(W, H, (moment) => ({ ...scene(moment), motion: undefined }), drawScene, seconds);
// Every 0.02 s of a step, and its very last moment.
const framesOf = (beat) => {
  const out = [];
  for (let t = beat.start; t < beat.start + beat.duration - 1e-6; t += 0.02) out.push([t, drawnAt(t)]);
  out.push([beat.start + beat.duration - 1e-6, drawnAt(beat.start + beat.duration - 1e-6)]);
  return out;
};
const oneWay = (values, what) => values.forEach((value, step) => step === 0 || assert.ok(value >= values[step - 1] - 1e-9, `${what} only goes one way`));
const howMany = (values) => new Set(values.map((value) => value.toFixed(2))).size;
// An eased run, sampled every 0.02 s: the steps from one frame to the next rise to one peak and then fall, with no
// jump at either end.
const smooth = (values, what) => {
  const steps = values.slice(1).map((value, k) => value - values[k]);
  const peak = steps.indexOf(Math.max(...steps));
  steps.forEach((step, k) => k === 0 || assert.ok(k <= peak ? step >= steps[k - 1] - 1e-9 : step <= steps[k - 1] + 1e-9, `${what} runs smoothly, with no jump`));
};
// A text that drops (or, with `below`, rises) DROP px into its place and settles there within `soon` seconds of coming in; gives when it was first drawn.
const settles = (frames, find, rest, what, below = false, soon = 0.5) => {
  const items = frames.map(([t, drawn]) => [t, drawn.texts.find((item) => item.alpha > 0 && find(item))]).filter(([, item]) => item);
  const values = items.map(([, item]) => item.y);
  assert.ok(values.length > 0, `${what} is drawn`);
  oneWay(below ? values.map((y) => -y) : values, what);
  assert.ok(howMany(values) >= 5 && within(values[0], rest + (below ? DROP : -DROP), 1) && within(values.at(-1), rest), `${what} comes ${DROP} px into place`);
  assert.ok(items.find(([, item]) => within(item.y, rest))[0] - items[0][0] <= soon, `${what} is in place within ${soon} seconds of coming in`);
  return items[0][0];
};
// A ring that closes in on a box from CLOSE_IN px out, in its colour, and fades once it has closed; gives when it was first drawn.
const closesOn = (frames, color, box, what) => {
  const own = (drawn) => drawn.paths.find((item) => item.kind === 'stroke' && item.color === color && item.alpha > 0 && within((item.box[0] + item.box[2]) / 2, box[0] + box[2] / 2, 1e-6)
    && within((item.box[1] + item.box[3]) / 2, box[1] + box[3] / 2, 1e-6) && within(item.box[3] - item.box[1] - (item.box[2] - item.box[0]), box[3] - box[2], 1e-6));
  const items = frames.map(([t, drawn]) => [t, own(drawn)]).filter(([, item]) => item);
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
// The rings drawn in a step, each once, by colour and centre.
const ringsOf = (frames) => new Set(frames.flatMap(([, drawn]) => drawn.paths.filter((item) => item.kind === 'stroke' && item.alpha > 0)
  .map((item) => `${item.color} ${((item.box[0] + item.box[2]) / 2).toFixed(1)} ${((item.box[1] + item.box[3]) / 2).toFixed(1)}`)));
// Worked out here, where the canvas cannot measure and a sign is CHAR wide: the x of each token, unrounded, the end
// of a line, the box of a count 4 px out, and the box of a run of tokens 2 px out.
const rawXs = (tokens) => { let x = X_TOKENS; return tokens.map((token) => { const here = x; x += (token.length + 1) * CHAR; return here; }); };
const endOf_ = (tokens) => X_TOKENS + tokens.reduce((sum, token) => sum + (token.length + 1) * CHAR, 0);
const countAt = (index, line, text) => [X_COUNT - 4, rowY(index, line) - 11, text.length * CHAR + 8, 15];
const runAt = (index, line, first, last) => { const xs = rawXs(JOINED[index]); return [xs[first] - 2, rowY(index, line) - 11, xs[last] + JOINED[index][last].length * CHAR - xs[first] + 4, 15]; };
// The strike of one token of a line: its width in each frame where it is drawn; it runs from the left of the token to
// its whole width. Gives when it was first drawn and when it was whole.
const strikeOf = (frames, index, line, place, what) => {
  const x = rawXs(JOINED[index])[place];
  const whole = JOINED[index][place].length * CHAR;
  const items = frames.map(([t, drawn]) => [t, drawn.rects.find((rect) => rect.h === 1 && within(rect.y, rowY(index, line) - 3, 1e-6) && within(rect.x, x, 1e-6))]).filter(([, rect]) => rect);
  const widths = items.map(([, rect]) => rect.w);
  assert.ok(widths.length > 0, `${what} is struck`);
  oneWay(widths, what);
  assert.ok(widths[0] < whole / 3 && within(widths.at(-1), whole, 1e-6) && howMany(widths) >= 5, `${what}: the strike runs from the left of the token to its whole width`);
  smooth(widths, what);
  return [items[0][0], items.find(([, rect]) => within(rect.w, whole, 1e-6))[0], items.find(([, rect]) => rect.w > 0)[0]];
};

test('in motion each example drops in by its name and its mark, one after another, and once it is whole its tokens drop in one after another, from the first to the last', () => {
  const frames = framesOf(beatOf('examples'));
  const came = NAMES.map((name, index) => {
    const y = rowY(index);
    const own = settles(frames, (item) => item.text === name && item.x === X_NAME, y, `the name ${name}`);
    const sides = frames.map(([t, drawn]) => [t, drawn.rects.find((rect) => rect.w === 3 && rect.h === 11 && rect.x === X_TOKENS - 12 && rect.color === RED && rect.alpha > 0 && rect.y <= y - 9 && rect.y >= y - 9 - DROP)]).filter(([, rect]) => rect);
    assert.ok(within(sides[0][0], own) && within(sides[0][1].y, y - 9 - DROP, 1) && sides.at(-1)[1].y === y - 9, `the mark of ${name} drops with its name`);
    const xs = rawXs(JOINED[index]);
    const tokens = JOINED[index].map((token, place) => settles(frames, (item) => item.text === token && within(item.x, xs[place], 1e-6) && item.y <= y && item.y >= y - DROP, y, `token ${place} of ${name}`));
    oneWay(tokens, `the tokens of ${name}, from the first`);
    assert.ok(howMany(tokens) === JOINED[index].length && tokens[0] - own >= 0.35 - 0.03, `the tokens of ${name} drop in one after another, once its name has landed`);
    return own;
  });
  oneWay(came, 'the examples, from the top');
  assert.equal(howMany(came), 4);
  assert.equal(ringsOf(frames).size, 0, 'no ring in this step');
});

test('in motion the mark of the limit glides in each example that is too long, from the start of its line to the fifteenth token, all together', () => {
  const frames = framesOf(beatOf('limit'));
  const marksIn = (index) => frames.map(([t, drawn]) => [t, drawn.rects.find((rect) => rect.w === 1 && rect.h === 15 && rect.alpha > 0 && within(rect.y, rowY(index, 0) - 11, 1e-6))]).filter(([, rect]) => rect);
  assert.equal(marksIn(0).length, 0, 'wrong invoice fits: it has no mark');
  const starts = [1, 2, 3].map((index) => {
    const marks = marksIn(index);
    const xs = marks.map(([, rect]) => rect.x + 4);
    oneWay(xs, `the mark of ${NAMES[index]}, to the right`);
    assert.ok(howMany(xs) >= 20 && within(xs[0], X_TOKENS, 1) && within(xs.at(-1), rawXs(JOINED[index])[LIMIT], 1e-6), `the mark of ${NAMES[index]} glides from the start of the line to the fifteenth token`);
    smooth(xs, `the mark of ${NAMES[index]}`);
    assert.ok(marks.find(([, rect]) => within(rect.x + 4, rawXs(JOINED[index])[LIMIT], 1e-6))[0] - marks[0][0] <= 1.25, `the mark of ${NAMES[index]} is in place within 1.25 seconds`);
    return marks[0][0];
  });
  assert.ok(starts.every((at_) => within(at_, starts[0])), 'the marks glide together');
  assert.equal(ringsOf(frames).size, 0, 'no ring in this step');
});

test('in motion, as shipped, the cut reaches one example after another: its count drops in, the strikes run over the tokens after the fourteenth from the mark to the end of the line, and a red ring closes on the count of each answer that is cut', () => {
  const frames = framesOf(beatOf('shipped'));
  const cuts = EXAMPLES.map(([name, prompt, answer], index) => {
    const y = rowY(index, 0);
    const count = settles(frames, (item) => item.x === X_COUNT && item.text === `${trace.rows[index].answerKept} of ${answer.length}` && item.y <= y && item.y >= y - DROP, y, `the count of ${name}`);
    const strikes = JOINED[index].map((token, place) => (place < LIMIT ? null : strikeOf(frames, index, 0, place, `token ${place} of ${name}`))).filter(Boolean);
    assert.ok(strikes.every(([first]) => first >= count - 1e-9), `no token of ${name} is struck before its count comes`);
    oneWay(strikes.map(([, done]) => done), `the strikes of ${name}, from the mark to the end`);
    assert.equal(strikes.length, Math.max(0, JOINED[index].length - LIMIT));
    return count;
  });
  oneWay(cuts, 'the cuts, from the top');
  assert.equal(howMany(cuts), 4);
  const rings = [1, 2, 3].map((index) => closesOn(frames, RED, countAt(index, 0, `${trace.rows[index].answerKept} of ${EXAMPLES[index][2].length}`), `the count of ${NAMES[index]}`));
  rings.forEach((at_, k) => assert.ok(within(at_, cuts[k + 1], 0.03), 'each ring comes with its count'));
  assert.equal(ringsOf(frames).size, 3, 'a ring on each count of an answer that is cut, and none on 7 of 7');
});

test('in motion the second line of each example drops in whole, with its green mark, one after another', () => {
  const frames = framesOf(beatOf('again'));
  const came = EXAMPLES.map(([name], index) => {
    const y = rowY(index, 1);
    const xs = rawXs(JOINED[index]);
    const first = settles(frames, (item) => item.text === JOINED[index][0] && within(item.x, xs[0], 1e-6) && item.y <= y && item.y >= y - DROP, y, `the first token of the second line of ${name}`);
    const last = settles(frames, (item) => item.text === JOINED[index].at(-1) && within(item.x, xs.at(-1), 1e-6) && item.y <= y && item.y >= y - DROP, y, `the last token of the second line of ${name}`);
    const sides = frames.map(([t, drawn]) => [t, drawn.rects.find((rect) => rect.w === 3 && rect.h === 11 && rect.x === X_TOKENS - 12 && rect.color === GREEN && rect.y <= y - 9 && rect.y >= y - 9 - DROP)]).filter(([, rect]) => rect);
    assert.ok(within(first, last) && within(sides[0][0], first) && within(sides[0][1].y, y - 9 - DROP, 1) && sides.at(-1)[1].y === y - 9, `the second line of ${name} comes whole, with its green mark`);
    return first;
  });
  oneWay(came, 'the second lines, from the top');
  assert.equal(howMany(came), 4);
  assert.equal(ringsOf(frames).size, 0, 'no ring in this step');
});

test('in motion, by the rule, the cut reaches one example after another: its count drops in, the mark glides back from the end of the line to the first token that is kept, then the strikes run over the oldest tokens from the left, and green rings close on the answer that shipped lost whole and on the example that is dropped', () => {
  const frames = framesOf(beatOf('ruled'));
  const cuts = EXAMPLES.map(([name, prompt, answer], index) => {
    const y = rowY(index, 1);
    const kept = trace.rows[index].promptKept;
    const count = settles(frames, (item) => item.x === X_COUNT && item.text === (kept === null ? 'dropped' : `${answer.length} of ${answer.length}`) && item.y <= y && item.y >= y - DROP, y, `the count of ${name} by the rule`);
    const total = JOINED[index].length;
    const from = kept === null ? total : prompt.length - kept;
    const marks = frames.map(([t, drawn]) => [t, drawn.rects.find((rect) => rect.w === 1 && rect.h === 15 && within(rect.y, y - 11, 1e-6))]).filter(([, rect]) => rect);
    let placed = count;
    if (from > 0 && from < total) {
      const xs = marks.map(([, rect]) => rect.x + 4);
      oneWay(xs.map((x) => -x), `the mark of ${name}, to the left`);
      assert.ok(howMany(xs) >= 10 && within(xs[0], endOf_(JOINED[index]), 1) && within(xs.at(-1), rawXs(JOINED[index])[from], 1e-6), `the mark of ${name} glides back from the end of the line to the first token that is kept`);
      smooth(xs.map((x) => -x), `the mark of ${name}`);
      assert.ok(within(marks[0][0], count), `the mark of ${name} comes with its count`);
      placed = marks.find(([, rect]) => within(rect.x + 4, rawXs(JOINED[index])[from], 1e-6))[0];
    } else assert.equal(marks.length, 0, `${name} has no mark: nothing or everything is cut`);
    const strikes = JOINED[index].slice(0, from).map((token, place) => strikeOf(frames, index, 1, place, `token ${place} of ${name} by the rule`));
    oneWay(strikes.map(([, done]) => done), `the strikes of ${name}, from the left`);
    assert.ok(strikes.every(([, , moving]) => moving >= placed - 1e-9), `the strikes of ${name} begin once its mark is in place`);
    return count;
  });
  oneWay(cuts, 'the cuts of the rule, from the top');
  assert.equal(howMany(cuts), 4);
  const sixOfSix = closesOn(frames, GREEN, countAt(1, 1, '6 of 6'), 'the whole answer of old address');
  const dropped = closesOn(frames, GREEN, countAt(3, 1, 'dropped'), 'the dropped example');
  assert.ok(within(sixOfSix, cuts[1], 0.03) && within(dropped, cuts[3], 0.03), 'each ring comes with its count');
  assert.equal(ringsOf(frames).size, 2, 'two rings in this step');
});

test('in motion the result as shipped rises in as a red ring closes on its one whole answer, and the result of the rule rises in as green rings close on its three', () => {
  const frames = framesOf(beatOf('totals'));
  const shipped = settles(frames, (item) => item.text.startsWith('as shipped: the first 14 tokens'), 386, 'the result as shipped', true, 0.6);
  const red = closesOn(frames, RED, countAt(0, 0, '7 of 7'), 'the whole answer of wrong invoice as shipped');
  const rule = settles(frames, (item) => item.text.startsWith('by the rule: the last 14 tokens'), 404, 'the result of the rule', true, 0.6);
  const greens = [[0, '7 of 7'], [1, '6 of 6'], [2, '9 of 9']].map(([index, text]) => closesOn(frames, GREEN, countAt(index, 1, text), `the whole answer of ${NAMES[index]} by the rule`));
  oneWay(greens, 'the green rings, from the top');
  assert.ok(shipped < red && red < rule && rule < greens[0] && howMany(greens) === 3, 'the result as shipped and its ring, then the result of the rule and its rings');
  assert.equal(ringsOf(frames).size, 4, 'four rings in this step');
});

test('in motion the practice result rises in, and an amber ring closes on the five tokens of its prompt that the rule keeps for logged out, fewer than the six it needs', () => {
  const frames = framesOf(beatOf('practice'));
  const told = settles(frames, (item) => item.text.startsWith('practice: at least 6 tokens'), 422, 'the result of the practice', true, 0.6);
  const prompt = EXAMPLES[2][1];
  const from = prompt.length - trace.rows[2].promptKept;
  const ring = closesOn(frames, AMBER, runAt(2, 1, from, prompt.length - 1), 'the five tokens of the prompt that logged out keeps');
  assert.ok(told < ring && trace.rows[2].promptKept === 5 && trace.rows[2].promptKept < data.practice.least, 'the result, then the ring on the five tokens');
  const box = runAt(2, 1, from, prompt.length - 1);
  assert.ok(box[0] - 0.75 > rawXs(JOINED[2])[from] - 4 + 1 && box[0] + box[2] + 0.75 < rawXs(JOINED[2])[prompt.length], 'the ring stays clear of the mark before the tokens and of the token after them');
  assert.equal(ringsOf(frames).size, 1, 'one ring in this step');
});

test('every step ends on the picture at rest: no ring is left, every part is either not there yet or in place, and the frame is the one drawn without motion', () => {
  const picture = (drawn) => JSON.stringify([drawn.rects, drawn.strokes, drawn.texts, drawn.paths]);
  const tokens = JOINED.reduce((sum, list) => sum + list.length, 0);
  for (const beat of timeline.beats) {
    const end = beat.start + beat.duration - 1e-6;
    const { motion } = scene(end);
    assert.deepEqual(motion.rings, [], `${beat.kind}: no ring`);
    const values = [...motion.names, ...motion.tokens.flat(), motion.glide, ...motion.shippedStrikes.flat(), ...motion.shippedCounts, ...motion.again, ...motion.ruleGlide, ...motion.ruleStrikes.flat(), ...motion.ruleCounts, ...Object.values(motion.lines)];
    assert.ok(values.length === 4 * 5 + 3 * tokens + 1 + 3 && values.every((value) => value === 0 || value === 1), `${beat.kind}: every part is either not there yet or in place`);
    assert.equal(picture(drawnAt(end)), picture(restingAt(end)), `${beat.kind}: the moving picture ends on the picture at rest`);
  }
});

test('a strike stays on the line of its token wherever the token is drawn, also in a scene made by hand where the cut lines are lifted', () => {
  const end = scene(timeline.duration);
  const lifted = frame(W, H, () => ({ ...end, motion: { ...end.motion, again: end.motion.again.map(() => 0.5), tokens: end.motion.tokens.map((list) => list.map(() => 0.5)) } }), drawScene, 0);
  const strikes = lifted.rects.filter((rect) => rect.h === 1 && rect.y < 400 && rect.x >= X_TOKENS);
  assert.ok(strikes.length > 20, 'the cut lines have their strikes');
  for (const rect of strikes) assert.ok(lifted.texts.some((item) => within(item.x, rect.x, 1e-6) && within(item.y - 3, rect.y, 1e-6)), `the strike at ${rect.x.toFixed(1)}, ${rect.y.toFixed(1)} crosses its token`);
  assert.ok(strikes.every((rect) => !NAMES.some((name, index) => [0, 1].some((line) => within(rect.y, rowY(index, line) - 3, 1e-6)))), 'every strike is lifted with its token');
});
