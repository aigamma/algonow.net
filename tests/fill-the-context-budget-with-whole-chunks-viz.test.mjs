// The lesson animation must replay the real packing: its trace is compared
// with the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, size, leftOf, pack, packSkipping, layoutOf, colorOf, xOf,
  X_NAME, X0, PX, ROWS, BAR, GAP, W, H } from '../scenarios/fill-the-context-budget-with-whole-chunks/visuals/contextBudgetModel.js';

const at = (relative) => new URL(`../scenarios/fill-the-context-budget-with-whole-chunks/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(at('parts.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(at('expected-trace.json'), 'utf8'));
const output = fs.readFileSync(at('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(at('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const endOf = (kind) => beatOf(kind).start + beatOf(kind).duration - 0.01;
const { limit: LIMIT, instructions: INSTRUCTIONS, chunks: CHUNKS, question: QUESTION } = data;
const SIZES = [8, 17, 22, 9, 14, 5, 7];
const NAMES = ['instructions', 'chunk 1', 'chunk 2', 'chunk 3', 'chunk 4', 'chunk 5', 'question'];
const STARTS = [0, 8, 25, 47, 56, 70, 75];
const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c', SLATE = '#8696b8', PINK = '#d98ec2', TEAL = '#5fd4d0';
const COLORS = [PINK, SLATE, SLATE, SLATE, SLATE, SLATE, TEAL];
const near = (one, other) => Math.abs(one - other) < 1e-6;
const words = (text) => text.split(' ').filter((word) => word !== '').length;
// The pack another way: the running totals of the sizes, and as many chunks from the front as have a total that fits.
function packAnotherWay(chunks, room) {
  let total = 0;
  let count = 0;
  for (const chunk of chunks) {
    total += words(chunk);
    if (total > room) break;
    count += 1;
  }
  return chunks.slice(0, count);
}
// The practice pack another way, by a recursion.
const packSkippingAnotherWay = (chunks, room) => (chunks.length === 0 ? [] : (words(chunks[0]) <= room ? [chunks[0], ...packSkippingAnotherWay(chunks.slice(1), room - words(chunks[0]))] : packSkippingAnotherWay(chunks.slice(1), room)));
// What a cut leaves of each part another way: every token gets the number of its part, and the list is cut.
function leftOfAnotherWay(sizes, limit) {
  const owners = sizes.flatMap((tokens, part) => new Array(tokens).fill(part)).slice(0, Math.max(0, limit));
  return sizes.map((tokens, part) => owners.filter((owner) => owner === part).length);
}
// A context that writes down the text, the filled rectangles, and the outlined rectangles that are drawn, with their color.
function recorder() {
  const calls = new Set();
  const written = [];
  const rects = [];
  const outlines = [];
  const state = { globalAlpha: 1 };
  const ctx = new Proxy({}, {
    get: (target, name) => (name === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(name));
      if (name === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle, alpha: state.globalAlpha });
      if (name === 'fillRect') rects.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.fillStyle, alpha: state.globalAlpha });
      if (name === 'strokeRect') outlines.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.strokeStyle, alpha: state.globalAlpha });
      return undefined;
    }),
    set: (target, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written, rects, outlines };
}
const drawn = (seconds) => { const out = recorder(); drawScene(out.ctx, scene(seconds)); return out; };
// The bars and the outlines of one row, from the left, as [first token, tokens, color].
const barsOf = (picture, row) => picture.rects.filter((rect) => rect.h === BAR && near(rect.y, ROWS[row]) && rect.alpha > 0.001).map((rect) => [(rect.x - X0) / PX, (rect.w + GAP) / PX, rect.color]).sort((one, other) => one[0] - other[0]);
const outlinesOf = (picture, row) => picture.outlines.filter((rect) => near(rect.y, ROWS[row] + 0.5) && rect.alpha > 0.001).map((rect) => [(rect.x - 0.5 - X0) / PX, (rect.w + 1 + GAP) / PX, rect.color]).sort((one, other) => one[0] - other[0]);

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  for (let room = 0; room <= 90; room += 1) {
    for (const chunks of [CHUNKS, [...CHUNKS].reverse(), ['a b c d e f g', 'h', 'i j'], ['a b c', 'd e f g', 'h i j'], []]) {
      assert.deepEqual(pack(chunks, room), packAnotherWay(chunks, room), `the pack at ${room}`);
      assert.deepEqual(packSkipping(chunks, room), packSkippingAnotherWay(chunks, room), `the pack that skips at ${room}`);
    }
    assert.deepEqual(leftOf(SIZES, room), leftOfAnotherWay(SIZES, room), `what a cut at ${room} leaves`);
  }
  assert.deepEqual([[INSTRUCTIONS, ...CHUNKS, QUESTION].map(size), size('  two   words '), size(''), leftOf(SIZES, 60), pack(CHUNKS, 45).map((chunk) => CHUNKS.indexOf(chunk) + 1), packSkipping(CHUNKS, 45).map((chunk) => CHUNKS.indexOf(chunk) + 1)],
    [SIZES, 2, 0, [8, 17, 22, 9, 4, 0, 0], [1, 2], [1, 2, 5]]);
  assert.deepEqual([pack(CHUNKS, 39).length, pack(CHUNKS, 38).length, pack(['a b c d e f g', 'h'], 5), packSkipping(['a b c d e f g', 'h'], 5), packSkipping(['a b c', 'd e f g', 'h i j'], 6)], [2, 1, [], ['h'], ['a b c', 'h i j']],
    'a chunk that fills the room exactly fits; the pack stops at a chunk that does not fit, and the practice skips it');
  assert.deepEqual([LIMIT, CHUNKS.length, QUESTION], [60, 5, 'How do I get my money back?'], 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['intro', 'shipped', 'reserve', 'pack', 'result', 'totals', 'practice']);
});

test('captions state the measured results, in the names the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['The instructions, 5 chunks in the order of their rank, and the question at the end: 82 tokens in all, for a room of 60', 'cut after 60 tokens. The cut goes through chunk 4, and chunk 5 and the question are gone',
    'the room of the instructions and of the question: 8 and 7 tokens. That leaves 45 for the chunks', 'Chunk 1 and chunk 2 fit whole. Chunk 3 needs 9 tokens and 6 are left, so the packing stops there',
    'The prompt has 54 tokens. The question is whole, and no chunk is cut in the middle: 3 chunks are left out whole', 'as shipped 4 of the 14 tokens of chunk 4 and no question; by the rule 2 whole chunks and the question',
    'Chunk 5 has 5 tokens and fits: 59 of 60 tokens']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ['5 chunks in the order of their rank; the prompt has room for 60 tokens, and all the parts have 82', 'chunk 2       22      22          22', 'chunk 4       14      4           0', 'question      7       0           7',
    'in the prompt         60          54', 'as shipped the prompt ends with: vouchers. A yearly plan can', 'by the rule the prompt ends with: I get my money back?']) assert.ok(output.includes(printed), printed);
  for (const printed of ['5      5       left out                             kept', 'room used      39 of 45                             44 of 45']) assert.ok(practiceOutput.includes(printed), printed);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('the first row holds every part as a bar as wide as its tokens, in the order of the prompt, with its name and its tokens', () => {
  const end = drawn(timeline.duration);
  assert.deepEqual(barsOf(end, 0), SIZES.map((tokens, index) => [STARTS[index], tokens, COLORS[index]]), 'seven bars, one after another');
  SIZES.forEach((tokens, index) => {
    const middle = xOf(STARTS[index]) + (tokens * PX - GAP) / 2;
    assert.ok(end.written.some((entry) => entry.text === NAMES[index] && near(entry.x, middle) && entry.y === ROWS[0] - 6), `the name of ${NAMES[index]} over its bar`);
    assert.ok(end.written.some((entry) => entry.text === `${tokens}` && near(entry.x, middle) && entry.y === ROWS[0] + 14 && entry.color === BG), `the tokens of ${NAMES[index]} in its bar`);
    assert.equal(colorOf(NAMES[index]), COLORS[index]);
  });
  assert.deepEqual([STARTS[6] + SIZES[6], outlinesOf(end, 0).length, near(xOf(0), X0), near(xOf(10) - xOf(0), 10 * PX)], [82, 0, true, true]);
  assert.ok(end.written.some((entry) => entry.text === '82 tokens' && near(entry.x, xOf(82) + 8)) && xOf(82) + 8 + 60 < W, 'the sum stands after the last bar, inside the picture');
});

test('as shipped everything before the line is a bar, what lies past it is an outline, and the question is a red outline', () => {
  const end = drawn(timeline.duration);
  const stay = leftOfAnotherWay(SIZES, LIMIT);
  assert.deepEqual(barsOf(end, 1), SIZES.map((tokens, index) => [STARTS[index], stay[index], COLORS[index]]).filter((bar) => bar[1] > 0), 'the pieces that the cut leaves');
  assert.deepEqual(outlinesOf(end, 1), SIZES.map((tokens, index) => [STARTS[index] + stay[index], tokens - stay[index], index === 6 ? RED : DIM]).filter((bar) => bar[1] > 0), 'the pieces that the cut takes away');
  assert.deepEqual([barsOf(end, 1).filter((bar) => bar[0] + bar[1] > LIMIT).length, outlinesOf(end, 1).filter((bar) => bar[0] < LIMIT).length, barsOf(end, 1).reduce((sum, bar) => sum + bar[1], 0)], [0, 0, 60], 'the cut is at the sixtieth token exactly');
  assert.deepEqual([barsOf(end, 1).filter((bar) => bar[0] === 56), outlinesOf(end, 1).filter((bar) => bar[0] === 60)], [[[56, 4, SLATE]], [[60, 10, DIM]]], 'chunk 4 is a bar for 4 tokens and an outline for 10');
  const line = end.rects.filter((rect) => rect.w === 1 && rect.color === INK && rect.h > 60);
  assert.deepEqual(line.map((rect) => [rect.x, rect.y <= ROWS[1], rect.y + rect.h >= ROWS[3] + BAR]), [[xOf(LIMIT) - 1, true, true]], 'one line, after the sixtieth token, through the three rows of prompts');
  assert.ok(end.written.some((entry) => entry.text === 'as shipped' && entry.color === RED) && end.written.some((entry) => entry.text === 'room for 60'));
});

test('by the rule the question stands at the end of the room, the kept chunks are whole bars, and the chunks that are left out are outlines past the line', () => {
  const end = drawn(timeline.duration);
  assert.deepEqual(barsOf(end, 2), [[0, 8, PINK], [8, 17, SLATE], [25, 22, SLATE], [53, 7, TEAL]], 'the instructions, two chunks, a gap of six tokens, and the question');
  assert.deepEqual(outlinesOf(end, 2), [[62, 9, DIM], [71, 14, DIM], [85, 5, DIM]], 'the chunks 3, 4, and 5 are left out whole');
  assert.deepEqual(barsOf(end, 3), [[0, 8, PINK], [8, 17, SLATE], [25, 22, SLATE], [47, 5, SLATE], [53, 7, TEAL]], 'the practice variation: chunk 5 after chunk 2');
  assert.deepEqual(outlinesOf(end, 3), [[62, 9, DIM], [71, 14, DIM]]);
  for (const row of [2, 3]) {
    const bars = barsOf(end, row);
    assert.ok(bars.every((bar) => bar[0] + bar[1] <= LIMIT) && bars[bars.length - 1][0] + bars[bars.length - 1][1] === LIMIT && outlinesOf(end, row).every((bar) => bar[0] >= LIMIT), 'the prompt ends at the limit, and nothing of it lies past the line');
    assert.ok(bars.slice(1, -1).every((bar) => SIZES.slice(1, -1).includes(bar[1])), 'every chunk in the prompt is whole');
  }
  assert.deepEqual([layoutOf(trace, [1, 2]).map((placed) => [placed.name, placed.from, placed.tokens, placed.inPrompt]), xOf(90) <= W - 20],
    [[['instructions', 0, 8, true], ['chunk 1', 8, 17, true], ['chunk 2', 25, 22, true], ['question', 53, 7, true], ['chunk 3', 62, 9, false], ['chunk 4', 71, 14, false], ['chunk 5', 85, 5, false]], true]);
  assert.ok(end.written.some((entry) => entry.text === '54 of 60 tokens, and every part whole' && entry.color === GREEN) && end.written.some((entry) => entry.text === '59 of 60 tokens' && entry.color === AMBER)
    && end.written.some((entry) => entry.text === 'whole chunks' && entry.x === X_NAME && entry.color === GREEN) && end.written.some((entry) => entry.text === 'skip, try next' && entry.color === AMBER));
});

test('the steps come in order: all the parts, the cut as shipped, the room that is set aside, the packing, and then the practice variation', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where = `at ${t.toFixed(2)}`;
    if (now.shippedRow > 0) assert.ok(near(now.parts, 7), where);
    if (now.cut > 0) assert.equal(now.shippedRow, 1, where);
    if (now.reserve > 0) assert.equal(now.cut, 1, where);
    if (now.packed > 0) assert.equal(now.reserve, 1, `the chunks come after the room is set aside ${where}`);
    if (now.leftOut > 0) assert.ok(near(now.packed, 2), where);
    if (now.result > 0) assert.equal(now.leftOut, 1, where);
    if (now.shippedLine > 0) assert.equal(now.result, 1, where);
    if (now.ruleLine > 0) assert.equal(now.shippedLine, 1, where);
    if (now.practiceRow > 0) assert.equal(now.ruleLine, 1, where);
    if (now.practiceLine > 0) assert.equal(now.practiceRow, 1, where);
  }
  const first = drawn(endOf('intro'));
  assert.deepEqual([barsOf(first, 0).length, barsOf(first, 1).length, barsOf(first, 2).length, first.rects.filter((rect) => rect.w === 1 && rect.color === INK && rect.h > 60).length], [7, 0, 0, 0], 'at first only the parts');
  const joined = drawn(beatOf('shipped').start + 1.2);
  assert.deepEqual([barsOf(joined, 1), outlinesOf(joined, 1).length], [SIZES.map((tokens, index) => [STARTS[index], tokens, COLORS[index]]), 0], 'before the cut the prompt as shipped is all the parts, joined');
  const reserved = drawn(endOf('reserve'));
  assert.deepEqual([barsOf(reserved, 2), outlinesOf(reserved, 2).length, barsOf(reserved, 3).length], [[[0, 8, PINK], [53, 7, TEAL]], 0, 0], 'first the instructions and the question alone');
  const packed = drawn(endOf('pack'));
  assert.deepEqual([barsOf(packed, 2).length, outlinesOf(packed, 2).length, packed.written.some((entry) => entry.text.includes('every part whole')), barsOf(packed, 3).length], [4, 3, false, 0]);
  const one = drawn(beatOf('pack').start + 0.5 + 0.7);
  assert.deepEqual(barsOf(one, 2), [[0, 8, PINK], [8, 17, SLATE], [53, 7, TEAL]], 'the chunks are added one after another, in the order of their rank');
});

test('the final scene holds the four rows and the three lines, and drawScene runs against a bare 2D context at sampled moments', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual([end.parts, end.shippedRow, end.cut, end.reserve, end.packed, end.leftOut, end.result, end.shippedLine, end.ruleLine, end.practiceRow, end.practiceLine], [7, 1, 1, 1, 2, 1, 1, 1, 1, 1, 1]);
  assert.deepEqual([end.trace.limit, end.trace.room, end.trace.shipped, end.trace.kept, end.trace.used, end.trace.practice], [60, 45, [8, 17, 22, 9, 4, 0, 0], [1, 2], 54, { kept: [1, 2, 5], used: 59 }]);
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    const values = [now.parts, now.shippedRow, now.cut, now.reserve, now.packed, now.leftOut, now.result, now.shippedLine, now.ruleLine, now.practiceRow, now.practiceLine];
    if (before) values.forEach((value, index) => assert.ok(value >= before[index] - 1e-9, `nothing is taken back at ${t}`));
    assert.ok(now.caption.length > 20);
    before = values;
  }
  const { ctx, calls, written } = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  written.length = 0;
  drawScene(ctx, scene(timeline.duration));
  for (const needed of ['fillRect', 'fillText', 'strokeRect']) assert.ok(calls.has(needed), needed);
  const texts = written.map((entry) => entry.text);
  for (const text of ['one prompt with room for 60 tokens: what is cut, and what is left out whole', 'a bar is a part, as wide as its tokens; an outline is a part, or a piece of one, that is not in the prompt', 'all the parts',
    'as shipped: 4 of the 14 tokens of chunk 4, and the question is cut away',
    'whole chunks: chunks 1 and 2 and the whole question, in 54 tokens; the room of the question is set aside first',
    'practice: a chunk that does not fit is skipped, and chunk 5 fits: 59 of 60 tokens',
    'the instructions', 'a retrieved chunk', 'the question', 'not in the prompt']) assert.ok(texts.includes(text), text);
  assert.deepEqual(written.filter((entry) => entry.y > 360 && entry.y < 420).map((entry) => entry.color), [RED, GREEN, AMBER]);
});
