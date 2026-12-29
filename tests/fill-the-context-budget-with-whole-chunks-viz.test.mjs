// The lesson animation must replay the real packing: its trace is compared
// with the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, size, leftOf, pack, packSkipping, layoutOf, colorOf, xOf,
  X_NAME, X0, PX, ROWS, BAR, GAP, W, H, COME } from '../scenarios/fill-the-context-budget-with-whole-chunks/visuals/contextBudgetModel.js';
import { DROP, CLOSE_IN, RING_CLOSE, RING_HOLD, RING_FADE } from '../src/viz/lessonMotion.js';
import { near as within, frame } from './helpers/lesson-motion.mjs';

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
// The scene without its motion: every part as the fields of the scene give it, as a reader who has turned motion off
// sees it at every moment, and as every step ends.
const resting = (seconds, of = scene) => ({ ...of(seconds), motion: undefined });
const drawn = (seconds) => { const out = recorder(); drawScene(out.ctx, resting(seconds)); return out; };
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
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, resting(t));
  written.length = 0;
  drawScene(ctx, resting(timeline.duration));
  for (const needed of ['fillRect', 'fillText', 'strokeRect']) assert.ok(calls.has(needed), needed);
  const texts = written.map((entry) => entry.text);
  for (const text of ['one prompt with room for 60 tokens: what is cut, and what is left out whole', 'a bar is a part, as wide as its tokens; an outline is a part, or a piece of one, that is not in the prompt', 'all the parts',
    'as shipped: 4 of the 14 tokens of chunk 4, and the question is cut away',
    'whole chunks: chunks 1 and 2 and the whole question, in 54 tokens; the room of the question is set aside first',
    'practice: a chunk that does not fit is skipped, and chunk 5 fits: 59 of 60 tokens',
    'the instructions', 'a retrieved chunk', 'the question', 'not in the prompt']) assert.ok(texts.includes(text), text);
  assert.deepEqual(written.filter((entry) => entry.y > 360 && entry.y < 420).map((entry) => entry.color), [RED, GREEN, AMBER]);
});

// ---------------------------------------------------------------- motion

const movingAt = (seconds, of = scene) => frame(W, H, of, drawScene, seconds);
const restingAt = (seconds, of = scene) => frame(W, H, (moment) => resting(moment, of), drawScene, seconds);
const when = (kind, local, line = timeline) => line.beats.find((beat) => beat.kind === kind).start + local;
// Every 0.02 s of a step, and its very last moment: the picture in motion and the picture at rest.
const momentsIn = (beat, of = scene) => {
  const out = [];
  const add = (t) => out.push([t, movingAt(t, of), restingAt(t, of)]);
  for (let t = beat.start; t < beat.start + beat.duration - 1e-6; t += 0.02) add(t);
  add(beat.start + beat.duration - 1e-6);
  return out;
};
const oneWay = (values, what) => values.forEach((value, step) => step === 0 || assert.ok(value >= values[step - 1] - 1e-9, `${what} only goes one way`));
// One part through the moments of a step, where it is drawn.
const track = (moments, pick) => moments.map(([t, picture]) => [t, pick(picture)]).filter(([, item]) => item !== undefined);
// Values that go one way to `to`, slowly at first and at the end, with no jump, the last of them `soon` seconds after
// the first. Gives when they started.
const eased = (items, values, to, what, soon) => {
  const steps = values.slice(1).map((value, k) => Math.abs(value - values[k])), peak = steps.indexOf(Math.max(...steps));
  steps.forEach((step, k) => k === 0 || assert.ok(k <= peak ? step >= steps[k - 1] - 1e-9 : step <= steps[k - 1] + 1e-9, `${what} moves smoothly, with no jump`));
  assert.ok(steps[0] < steps[peak] / 2, `${what} starts slowly, as an eased run does, and not at an even pace`);
  // The moments are 0.02 s apart: the first and the last may each come up to one of them late.
  assert.ok(within(items[values.findIndex((value) => within(value, to))][0] - items[0][0], soon, 0.03), `${what} takes ${soon} seconds`);
  return items[0][0];
};
// A part that rises DROP px into its place at `y` as it fades in, in `soon` seconds. Gives when it came.
const rises = (items, y, what, soon) => {
  const values = items.map(([, item]) => item.y), alphas = items.map(([, item]) => item.alpha);
  assert.ok(values.length > 0, `${what} is drawn`);
  oneWay(values.map((value) => -value), what);
  oneWay(alphas, `${what}, fading in`);
  assert.ok(alphas[0] < 0.2 && alphas.at(-1) === 1 && new Set(values.map((value) => value.toFixed(2))).size >= 5 && within(values[0], y + DROP, 1) && within(values.at(-1), y), `${what} rises from ${y + DROP} to ${y} as it fades in`);
  return eased(items, values, y, what, soon);
};
// A value that goes one way from `from` to `to` in `soon` seconds, eased (a width that grows, a place that glides).
// Gives when it started.
const goes = (items, from, to, what, soon) => {
  const values = items.map(([, value]) => value), sign = to >= from ? 1 : -1;
  assert.ok(values.length > 0, `${what} is drawn`);
  oneWay(values.map((value) => sign * value), what);
  // An eased run barely moves in its first 0.02 s: the first moment at which it is drawn is within 1 px of its start.
  assert.ok(Math.abs(values[0] - from) < 1 && within(values.at(-1), to) && new Set(values.map((value) => value.toFixed(2))).size >= 5, `${what} goes from ${from} to ${to}, not from ${values[0]}`);
  return eased(items, values.map((value) => sign * value), sign * to, what, soon);
};
const textAt = (text, x, y) => (picture) => picture.texts.find((item) => item.alpha > 0 && item.text === text && within(item.x, x) && item.y >= y - 1e-9 && item.y <= y + DROP + 1e-9);
// The bar of a row at the token `from`, as far below the row as a part that rises; and the outline as wide as `tokens`.
const barAt = (row, from, color) => (picture) => picture.rects.find((rect) => rect.alpha > 0 && rect.h === BAR && rect.color === color && within(rect.x, xOf(from)) && rect.y >= ROWS[row] - 1e-9 && rect.y <= ROWS[row] + DROP + 1e-9);
const outlineOf = (row, tokens) => (picture) => picture.strokes.find((rect) => rect.alpha > 0 && within(rect.w, tokens * PX - GAP - 1) && rect.y >= ROWS[row] + 0.5 - 1e-9 && rect.y <= ROWS[row] + 0.5 + DROP + 1e-9);
const lineOf = (picture) => picture.rects.find((rect) => rect.w === 1 && rect.color === INK && rect.y === ROWS[1] - 8);
const soonAs = (t, kind, local, line = timeline) => assert.ok(within(t, when(kind, local, line), 0.03), `at ${local} seconds into ${kind}, not at ${t}`);
// Whatever does not move in a step is drawn as at rest: every text, bar, outline and path for which `moves` is false.
const still = (moments, moves = () => false) => {
  const kept = (picture) => JSON.stringify(['texts', 'rects', 'strokes', 'paths'].map((kind) => picture[kind].filter((item) => !moves(item, kind))));
  for (const [t, moving, rest] of moments) assert.equal(kept(moving), kept(rest), `what does not move is drawn as at rest at ${t.toFixed(2)}`);
};
const isRing = (item, kind) => kind === 'paths' && item.kind === 'stroke';
// The ring drawn around [x, y, w, h], if one is: a ring with the middle of that box.
const ringAround = ([x, y, w, h]) => (picture) => picture.paths.find((item) => item.kind === 'stroke' && within(item.box[0] + item.box[2], 2 * x + w) && within(item.box[1] + item.box[3], 2 * y + h));
// Rings [box, moment, colour], each from its moment in the step that begins at `start`: it closes from CLOSE_IN px out in
// RING_CLOSE seconds, holds, fades, and is gone RING_HOLD + RING_FADE seconds after it came; and at every moment there
// are as many rings as have come and are not yet gone.
const ringsOn = (moments, expected, start, what) => {
  for (const [[x, y, w, h], local, color] of expected) {
    const from_ = start + local, rings = track(moments, ringAround([x, y, w, h]));
    assert.ok(rings.length > 0 && rings.every(([, item]) => item.color === color), `${what}: a ring of ${color} around ${[x, y, w, h]}`);
    assert.ok(within(rings[0][0], from_, 0.03), `${what}: the ring comes at ${from_}, not at ${rings[0][0]}`);
    for (const [t, item] of rings) {
      const [x0, y0, x1, y1] = item.box, out = x - x0;
      assert.ok(out >= -1e-9 && out <= CLOSE_IN + 1e-9 && within(y0, y - out) && within(x1, x + w + out) && within(y1, y + h + out), `${what}: the ring is around its box at ${t.toFixed(2)}`);
    }
    const outs = rings.map(([, item]) => x - item.box[0]), alphas = rings.map(([, item]) => item.alpha);
    oneWay(outs.map((out) => -out), 'the ring closing in');
    assert.ok(within(outs[0], CLOSE_IN, 0.5) && within(rings.find(([, item]) => within(x - item.box[0], 0))[0] - rings[0][0], RING_CLOSE, 0.03), `${what}: it closes from 6 px out in 0.3 seconds`);
    oneWay(alphas.map((alpha) => -alpha), 'the ring fading');
    const gone = from_ + RING_HOLD + RING_FADE;
    assert.ok(alphas[0] === 1 && rings.at(-1)[0] < gone && rings.at(-1)[0] > gone - 0.03, `${what}: it is gone 0.75 seconds after it came`);
  }
  for (const [t, picture] of moments) {
    const live = expected.map(([, local]) => t - start - local);
    if (live.some((since) => Math.abs(since) < 1e-6 || Math.abs(since - RING_HOLD - RING_FADE) < 1e-6)) continue;
    assert.equal(picture.paths.filter((item) => item.kind === 'stroke').length, live.filter((since) => since > 0 && since < RING_HOLD + RING_FADE).length, `${what}: as many rings as have come and are not gone at ${t.toFixed(2)}`);
  }
};
// The rings of a run in a step, worked out from its parts apart from the model, each around a part in a row (2 px out
// of its bar): red on the part that the cut as shipped goes through and then on the question, which it cuts away, half
// a second apart from 2.3 seconds into the step of the cut; white on the room that is left for the chunks; green on
// each part of the prompt by the rule, the k-th of n at 1 + 2 k / n seconds into the step of the result; red on the
// question as shipped and green on the question by the rule as their lines come; and amber on each chunk that the
// practice adds, in its place in the practice row.
const ringsOf = (given, kind) => {
  const sizes = [given.instructions, ...given.chunks, given.question].map(words), last = sizes.length - 1;
  const starts = sizes.map((tokens, index) => sizes.slice(0, index).reduce((sum, one) => sum + one, 0)), stay = leftOfAnotherWay(sizes, given.limit), room = given.limit - sizes[0] - sizes[last];
  const kept = packAnotherWay(given.chunks, room).map((chunk) => given.chunks.indexOf(chunk) + 1), skipping = packSkippingAnotherWay(given.chunks, room).map((chunk) => given.chunks.indexOf(chunk) + 1);
  const box = (row, from, tokens) => [124 + from * 8 - 2, [96, 158, 220, 282][row] - 2, tokens * 8 + 2, 24];
  // The prompt by the rule: the instructions, the chunks one after another, and the question at the end of the room.
  const prompt = (numbers) => { let from = sizes[0]; return [[0, sizes[0]], ...numbers.map((number) => { from += sizes[number]; return [from - sizes[number], sizes[number]]; }), [given.limit - sizes[last], sizes[last]]]; };
  if (kind === 'shipped') {
    const cut = sizes.findIndex((tokens, index) => stay[index] > 0 && stay[index] < tokens);
    return [...new Set([cut, ...(stay[last] < sizes[last] ? [last] : [])])].map((index, k) => [box(1, starts[index], sizes[index]), 2.3 + 0.5 * k, RED]);
  }
  if (kind === 'reserve') return [[box(2, sizes[0], room), 1.6, INK]];
  if (kind === 'result') return prompt(kept).map(([from, tokens], k, all) => [box(2, from, tokens), 1 + 2 * k / all.length, GREEN]);
  if (kind === 'totals') return [[box(1, starts[last], sizes[last]), 0.5, RED], [box(2, given.limit - sizes[last], sizes[last]), 1.4, GREEN]];
  if (kind === 'practice') return skipping.map((number, k) => [number, prompt(skipping)[k + 1]]).filter(([number]) => !kept.includes(number)).map(([, [from, tokens]]) => [box(3, from, tokens), 1.3, AMBER]);
  return [];
};
const hundredths = (value) => Math.round(value * 100) / 100;
const LINES = { shipped: 'as shipped: 4 of the 14 tokens of chunk 4, and the question is cut away', rule: 'whole chunks: chunks 1 and 2 and the whole question, in 54 tokens; the room of the question is set aside first',
  practice: 'practice: a chunk that does not fit is skipped, and chunk 5 fits: 59 of 60 tokens', result: '54 of 60 tokens, and every part whole' };

test('in motion each part grows from its start into its bar as it fades in, one after another, and its name, its tokens and the sum rise in', () => {
  assert.deepEqual([COME, DROP, CLOSE_IN, RING_CLOSE, RING_HOLD + RING_FADE], [0.4, 8, 6, 0.3, 0.75], 'a chunk that is packed grows in 0.4 seconds; a part rises 8 px; a ring closes from 6 px out in 0.3 seconds and is gone after 0.75');
  const moments = momentsIn(beatOf('intro'));
  SIZES.forEach((tokens, index) => {
    const from = 0.4 + 2.4 * index / 7, middle = xOf(STARTS[index]) + (tokens * PX - GAP) / 2;
    soonAs(goes(track(moments, (picture) => barAt(0, STARTS[index], COLORS[index])(picture)?.w), 0, tokens * PX - GAP, `the bar of ${NAMES[index]}`, 2.4 / 7), 'intro', from);
    soonAs(rises(track(moments, textAt(NAMES[index], middle, ROWS[0] - 6)), ROWS[0] - 6, `the name of ${NAMES[index]}`, 2.4 / 7), 'intro', from);
    soonAs(rises(track(moments, textAt(`${tokens}`, middle, ROWS[0] + 14)), ROWS[0] + 14, `the tokens of ${NAMES[index]}`, 2.4 / 7), 'intro', from);
  });
  soonAs(rises(track(moments, textAt('82 tokens', xOf(82) + 8, ROWS[0] + 14)), ROWS[0] + 14, 'the sum', 2.4 / 7), 'intro', 0.4 + 2.4 * 6 / 7);
  still(moments, (item, kind) => (kind === 'rects' && item.y === ROWS[0]) || (kind === 'texts' && item.x > X_NAME + 60 && item.y > 80 && item.y < 125));
});

test('in motion the row as shipped rises in, each bar past the line draws back to it as the cut is made while the line grows down, and a red ring closes on chunk 4, which the cut goes through, and on the question, which it cuts away', () => {
  const moments = momentsIn(beatOf('shipped'));
  soonAs(rises(track(moments, textAt('as shipped', X_NAME, ROWS[1] + 14)), ROWS[1] + 14, 'as shipped', 0.6), 'shipped', 0.4);
  SIZES.forEach((tokens, index) => soonAs(rises(track(moments.filter(([t]) => t < when('shipped', 1.4)), barAt(1, STARTS[index], COLORS[index])), ROWS[1], `the bar of ${NAMES[index]} as shipped`, 0.6), 'shipped', 0.4));
  const cut = moments.filter(([t]) => t > when('shipped', 1.4) - 1e-6);
  soonAs(goes(track(cut, (picture) => barAt(1, 56, SLATE)(picture)?.w), 14 * PX - GAP, 4 * PX - GAP, 'the bar of chunk 4 drawing back to the line', 0.8), 'shipped', 1.4);
  for (const index of [5, 6]) {
    const widths = track(cut, (picture) => barAt(1, STARTS[index], COLORS[index])(picture)?.w);
    oneWay(widths.map(([, wide]) => -wide), `the bar of ${NAMES[index]} drawing back`);
    assert.ok(widths[0][1] === SIZES[index] * PX - GAP && widths.at(-1)[0] > when('shipped', 1.9) && widths.at(-1)[0] < when('shipped', 2.2), `the bar of ${NAMES[index]} draws back from its whole width until it is gone, near the end of the cut`);
  }
  soonAs(goes(track(cut, (picture) => lineOf(picture)?.h), 0, ROWS[1] + BAR + 4 - (ROWS[1] - 8), 'the line of the limit growing down', 0.8), 'shipped', 1.4);
  soonAs(rises(track(cut, textAt('room for 60', xOf(60) + 4, ROWS[1] - 8)), ROWS[1] - 8, 'room for 60', 0.8), 'shipped', 1.4);
  const expected_ = ringsOf(data, 'shipped');
  assert.deepEqual(expected_, [[[xOf(56) - 2, ROWS[1] - 2, 14 * PX - GAP + 4, BAR + 4], 2.3, RED], [[xOf(75) - 2, ROWS[1] - 2, 7 * PX - GAP + 4, BAR + 4], 2.8, RED]], 'chunk 4, then the question');
  ringsOn(moments, expected_, beatOf('shipped').start, 'the cut as shipped');
  still(moments, (item, kind) => isRing(item, kind) || (kind === 'rects' && (item.w === 1 || (item.y >= ROWS[1] && item.y <= ROWS[1] + DROP))) || (kind === 'texts' && (item.text === 'as shipped' || item.text === 'room for 60')));
});

test('in motion the row of the rule rises in as the question glides from the end of all the parts to the end of the room, the line grows down to it, and a white ring closes on the room left for the chunks', () => {
  const moments = momentsIn(beatOf('reserve'));
  soonAs(rises(track(moments, textAt('whole chunks', X_NAME, ROWS[2] + 14)), ROWS[2] + 14, 'whole chunks', 0.6), 'reserve', 0.5);
  soonAs(rises(track(moments, barAt(2, 0, PINK)), ROWS[2], 'the instructions', 0.6), 'reserve', 0.5);
  const question = track(moments, (picture) => picture.rects.find((rect) => rect.alpha > 0 && rect.h === BAR && rect.color === TEAL && rect.y >= ROWS[2] - 1e-9 && rect.y <= ROWS[2] + DROP + 1e-9));
  soonAs(goes(question.map(([t, rect]) => [t, rect.x]), xOf(75), xOf(53), 'the question gliding to the end of the room', 0.6), 'reserve', 0.5);
  soonAs(goes(track(moments.filter(([t]) => t > when('reserve', 0.5) - 1e-6), (picture) => lineOf(picture)?.h), ROWS[1] + BAR + 4 - (ROWS[1] - 8), ROWS[2] + BAR + 4 - (ROWS[1] - 8), 'the line growing down to the row of the rule', 0.6), 'reserve', 0.5);
  const expected_ = ringsOf(data, 'reserve');
  assert.deepEqual(expected_, [[[xOf(8) - 2, ROWS[2] - 2, 45 * PX - GAP + 4, BAR + 4], 1.6, INK]], 'the 45 tokens between the instructions and the question');
  ringsOn(moments, expected_, beatOf('reserve').start, 'the room for the chunks');
  still(moments, (item, kind) => isRing(item, kind) || (kind === 'rects' && (item.w === 1 || (item.y >= ROWS[2] && item.y <= ROWS[2] + DROP))) || (kind === 'texts' && item.text === 'whole chunks'));
});

test('in motion each chunk that is packed grows into its place in turn, and the chunk at which the packing stops glides from the end of the packed chunks to its place past the line as the others that are left out rise in', () => {
  const moments = momentsIn(beatOf('pack'));
  [[8, 17], [25, 22]].forEach(([from, tokens], k) => soonAs(goes(track(moments, (picture) => barAt(2, from, SLATE)(picture)?.w), 0, tokens * PX - GAP, `the bar of chunk ${k + 1}`, COME), 'pack', 0.5 + 1.6 * k / 2));
  soonAs(goes(track(moments, (picture) => outlineOf(2, 9)(picture)?.x), xOf(47) + 0.5, xOf(62) + 0.5, 'chunk 3, from the gap of 6 tokens where it does not fit to its place past the line', 0.6), 'pack', 2.6);
  assert.ok(track(moments, outlineOf(2, 9)).every(([, rect]) => rect.y === ROWS[2] + 0.5), 'chunk 3 glides along its row');
  for (const [from, tokens] of [[71, 14], [85, 5]]) {
    const outline = track(moments, outlineOf(2, tokens));
    assert.ok(outline.every(([, rect]) => within(rect.x, xOf(from) + 0.5)), `chunk ${from === 71 ? 4 : 5} stands at its place`);
    soonAs(rises(outline, ROWS[2] + 0.5, `the outline of the chunk at ${from}`, 0.6), 'pack', 2.6);
  }
  assert.deepEqual(ringsOf(data, 'pack'), [], 'no ring while the chunks are packed');
  still(moments, (item, kind) => (kind === 'rects' && item.y === ROWS[2] && item.color === SLATE) || (kind === 'strokes' && item.y >= ROWS[2] && item.y < 240));
});

test('in motion a green ring closes on each part of the prompt by the rule in turn as the result rises in, and the lines of the totals rise in as a red ring closes on the question as shipped and a green one on the question by the rule', () => {
  const result = momentsIn(beatOf('result'));
  soonAs(rises(track(result, textAt(LINES.result, X_NAME + 96, ROWS[2] + BAR + 16)), ROWS[2] + BAR + 16, LINES.result, 0.5), 'result', 0.5);
  const whole = ringsOf(data, 'result');
  assert.deepEqual(whole.map(([box, local, color]) => [box, hundredths(local), color]), [[0, 8, 1], [8, 17, 1.5], [25, 22, 2], [53, 7, 2.5]].map(([from, tokens, local]) => [[xOf(from) - 2, ROWS[2] - 2, tokens * PX - GAP + 4, BAR + 4], local, GREEN]),
    'the instructions, chunks 1 and 2, and the question, half a second apart');
  ringsOn(result, whole, beatOf('result').start, 'the parts of the prompt, each whole');
  still(result, (item, kind) => isRing(item, kind) || (kind === 'texts' && item.text === LINES.result));
  const totals = momentsIn(beatOf('totals'));
  soonAs(rises(track(totals, textAt(LINES.shipped, X_NAME, 372)), 372, LINES.shipped, 0.5), 'totals', 0.5);
  soonAs(rises(track(totals, textAt(LINES.rule, X_NAME, 390)), 390, LINES.rule, 0.5), 'totals', 1.4);
  const questions = ringsOf(data, 'totals');
  assert.deepEqual(questions, [[[xOf(75) - 2, ROWS[1] - 2, 7 * PX - GAP + 4, BAR + 4], 0.5, RED], [[xOf(53) - 2, ROWS[2] - 2, 7 * PX - GAP + 4, BAR + 4], 1.4, GREEN]]);
  ringsOn(totals, questions, beatOf('totals').start, 'the question as shipped and by the rule');
  still(totals, (item, kind) => isRing(item, kind) || (kind === 'texts' && (item.text === LINES.shipped || item.text === LINES.rule)));
});

test('in motion the practice row rises in as chunk 5 glides from its place past the line into the room where it fits, the line grows down to it, and an amber ring closes on chunk 5', () => {
  const moments = momentsIn(beatOf('practice'));
  soonAs(rises(track(moments, textAt('skip, try next', X_NAME, ROWS[3] + 14)), ROWS[3] + 14, 'skip, try next', 0.8), 'practice', 0.4);
  soonAs(rises(track(moments, textAt('59 of 60 tokens', X_NAME + 96, ROWS[3] + BAR + 16)), ROWS[3] + BAR + 16, '59 of 60 tokens', 0.8), 'practice', 0.4);
  soonAs(rises(track(moments, barAt(3, 8, SLATE)), ROWS[3], 'chunk 1 in the practice row', 0.8), 'practice', 0.4);
  const five = track(moments, (picture) => picture.rects.find((rect) => rect.alpha > 0 && rect.h === BAR && rect.w === 5 * PX - GAP && rect.y >= ROWS[3] - 1e-9 && rect.y <= ROWS[3] + DROP + 1e-9));
  soonAs(goes(five.map(([t, rect]) => [t, rect.x]), xOf(85), xOf(47), 'chunk 5 gliding into the room', 0.8), 'practice', 0.4);
  soonAs(goes(track(moments.filter(([t]) => t > when('practice', 0.4) - 1e-6), (picture) => lineOf(picture)?.h), ROWS[2] + BAR + 4 - (ROWS[1] - 8), ROWS[3] + BAR + 4 - (ROWS[1] - 8), 'the line growing down to the practice row', 0.8), 'practice', 0.4);
  const expected_ = ringsOf(data, 'practice');
  assert.deepEqual(expected_, [[[xOf(47) - 2, ROWS[3] - 2, 5 * PX - GAP + 4, BAR + 4], 1.3, AMBER]], 'chunk 5, in the gap that chunk 3 did not fit');
  ringsOn(moments, expected_, beatOf('practice').start, 'the chunk that the practice adds');
  soonAs(rises(track(moments, textAt(LINES.practice, X_NAME, 408)), 408, LINES.practice, 0.5), 'practice', 1.6);
  const band = (item) => item.y >= ROWS[3] && item.y < 330;
  still(moments, (item, kind) => isRing(item, kind) || (kind === 'rects' && (item.w === 1 || band(item))) || (kind === 'strokes' && band(item)) || (kind === 'texts' && (band(item) || item.text === LINES.practice)));
});

test('with motion off nothing moves: every bar and outline is a whole number of tokens from a token in a row, every text stands where texts stand when a step ends, the line of the limit ends at the bottom of a row, and no ring is drawn', () => {
  const places = new Set();
  for (const beat of timeline.beats) restingAt(beat.start + beat.duration - 1e-6).texts.forEach((item) => places.add(`${item.x}/${item.y}`));
  const whole = (value) => within(value, Math.round(value), 1e-6);
  for (let t = 0; t <= timeline.duration + 1e-9; t += 0.05) {
    const picture = restingAt(Math.min(t, timeline.duration)), where = `at ${t.toFixed(2)} s`;
    assert.equal(picture.paths.length, 0, `no ring ${where}`);
    for (const rect of picture.rects.filter((one) => one.h === BAR)) assert.ok(whole((rect.x - X0) / PX) && whole((rect.w + GAP) / PX) && ROWS.includes(rect.y), `a whole bar in its row ${where}: ${JSON.stringify(rect)}`);
    for (const rect of picture.strokes.filter((one) => one.h === BAR - 1)) assert.ok(whole((rect.x - 0.5 - X0) / PX) && whole((rect.w + 1 + GAP) / PX) && ROWS.includes(rect.y - 0.5), `a whole outline in its row ${where}: ${JSON.stringify(rect)}`);
    const line = lineOf(picture);
    if (line) assert.ok([1, 2, 3].some((row) => line.y + line.h === ROWS[row] + BAR + 4), `the line ends at the bottom of a row ${where}`);
    for (const item of picture.texts) if (item.alpha > 0) assert.ok(places.has(`${item.x}/${item.y}`), `${item.text} stands where texts stand when a step ends ${where}`);
  }
});

test('every step ends on the picture at rest, with no ring left; and for other parts too, with the rings, the growth and the glides that their parts give', () => {
  const picture = (out) => JSON.stringify([out.rects, out.strokes, out.texts, out.paths]);
  for (const beat of timeline.beats) {
    const end = beat.start + beat.duration - 1e-6;
    assert.deepEqual(scene(end).motion.rings, [], `${beat.kind}: no ring is left`);
    assert.equal(picture(movingAt(end)), picture(restingAt(end)), `${beat.kind}: the moving picture ends on the picture at rest`);
  }
  // Texts of so many words.
  const text = (count, letter) => Array.from({ length: count }, (_, k) => `${letter}${k}`).join(' ');
  const inputs = { three: { limit: 60, instructions: text(8, 'i'), chunks: [10, 12, 15, 20, 3, 2].map((count, k) => text(count, `c${k}`)), question: text(7, 'q') },
    none: { limit: 19, instructions: text(5, 'i'), chunks: [text(12, 'a'), text(3, 'b')], question: text(6, 'q') },
    // The cut goes through the question itself: one red ring, on the question, and not two.
    question: { limit: 28, instructions: text(2, 'i'), chunks: [4, 15, 2].map((count, k) => text(count, `c${k}`)), question: text(12, 'q') } };
  const counts = { base: timeline.beats.map((beat) => ringsOf(data, beat.kind).length) };
  for (const [label, given] of Object.entries(inputs)) {
    const traced = buildTrace(given), line = buildTimeline(traced), of = (seconds) => sceneAt(line, traced, given, seconds);
    counts[label] = [];
    for (const beat of line.beats) {
      const end = beat.start + beat.duration - 1e-6;
      assert.equal(picture(frame(W, H, of, drawScene, end)), picture(frame(W, H, (moment) => resting(moment, of), drawScene, end)), `${label}, ${beat.kind}: the picture at rest`);
      const expected_ = ringsOf(given, beat.kind);
      counts[label].push(expected_.length);
      if (expected_.length > 0) ringsOn(momentsIn(beat, of), expected_, beat.start, `${label}, ${beat.kind}`);
    }
    const pack_ = momentsIn(line.beats.find((beat) => beat.kind === 'pack'), of), practice = momentsIn(line.beats.find((beat) => beat.kind === 'practice'), of);
    if (label === 'three') {
      [[8, 10], [18, 12], [30, 15]].forEach(([from, tokens], k) => soonAs(goes(track(pack_, (picture_) => barAt(2, from, SLATE)(picture_)?.w), 0, tokens * PX - GAP, `three: the bar of chunk ${k + 1}`, COME), 'pack', 0.5 + 1.6 * k / 3, line));
      soonAs(goes(track(pack_, (picture_) => outlineOf(2, 20)(picture_)?.x), xOf(45) + 0.5, xOf(62) + 0.5, 'three: chunk 4, from the end of chunk 3', 0.6), 'pack', 2.6, line);
      for (const [from, to, tokens] of [[82, 45, 3], [85, 48, 2]]) soonAs(goes(track(practice, (picture_) => picture_.rects.find((rect) => rect.alpha > 0 && rect.h === BAR && rect.w === tokens * PX - GAP && rect.y >= ROWS[3] - 1e-9 && rect.y <= ROWS[3] + DROP + 1e-9)?.x), xOf(from), xOf(to), `three: the chunk of ${tokens} tokens gliding into the room`, 0.8), 'practice', 0.4, line);
    } else if (label === 'none') soonAs(goes(track(pack_, (picture_) => outlineOf(2, 12)(picture_)?.x), xOf(5) + 0.5, xOf(21) + 0.5, 'none: chunk 1, from the end of the instructions, as no chunk fits', 0.6), 'pack', 2.6, line);
    else {
      const cutting = momentsIn(line.beats.find((beat) => beat.kind === 'shipped'), of).filter(([t]) => t > when('shipped', 1.4, line) - 1e-6);
      soonAs(goes(track(cutting, (picture_) => barAt(1, 23, TEAL)(picture_)?.w), 12 * PX - GAP, 5 * PX - GAP, 'question: the question drawing back to the line, which goes through it', 0.8), 'shipped', 1.4, line);
      soonAs(goes(track(pack_, (picture_) => outlineOf(2, 15)(picture_)?.x), xOf(6) + 0.5, xOf(30) + 0.5, 'question: chunk 2, from the end of chunk 1', 0.6), 'pack', 2.6, line);
      soonAs(goes(track(practice, (picture_) => picture_.rects.find((rect) => rect.alpha > 0 && rect.h === BAR && rect.color === SLATE && rect.w === 2 * PX - GAP && rect.y >= ROWS[3] - 1e-9 && rect.y <= ROWS[3] + DROP + 1e-9)?.x), xOf(45), xOf(6), 'question: chunk 3 gliding into the room', 0.8), 'practice', 0.4, line);
    }
  }
  assert.deepEqual(counts, { base: [0, 2, 1, 0, 4, 2, 1], three: [0, 2, 1, 0, 5, 2, 2], none: [0, 2, 1, 0, 2, 2, 1], question: [0, 1, 1, 0, 3, 2, 1] },
    'rings in each step: the cut and the question; the room; every part of the prompt; the two questions; and every chunk that the practice adds');
});
