// The lesson animation must replay the real sums: its trace is compared with
// the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, weightedSum, scaled, fused, fusedShipped, fusedAll, ranked, found, rowY, SHIPPED_X, SHIPPED_PER_UNIT, RULE_X, RULE_PER_UNIT, W, H } from '../scenarios/scale-scores-before-adding-two-rankings/visuals/scoreFusionModel.js';
import { DROP, CLOSE_IN, COLOR, LEFT, SHIPPED_PLACE_X, RULE_PLACE_X, BAR_HEIGHT, ordinal, partsOf, ringBox } from '../scenarios/scale-scores-before-adding-two-rankings/visuals/scoreFusionModel.js';
import { near as within, motionRecorder } from './helpers/lesson-motion.mjs';

const at = (relative) => new URL(`../scenarios/scale-scores-before-adding-two-rankings/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(at('scores.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(at('expected-trace.json'), 'utf8'));
const output = fs.readFileSync(at('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(at('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const { keyword: KEYWORD, vector: VECTOR, weight: WEIGHT, answers: ANSWERS } = data;
const NAMES = ['c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7'];
const near = (one, other) => Math.abs(one - other) < 1e-12;
// A context that writes down the text and the rectangles that are drawn, with their color.
function recorder() {
  const calls = new Set();
  const written = [];
  const filled = [];
  const state = {};
  const ctx = new Proxy({}, {
    get: (target, name) => (name === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(name));
      if (name === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle });
      if (name === 'fillRect') filled.push({ x: args[0], y: args[1], width: args[2], height: args[3], color: state.fillStyle });
      return undefined;
    }),
    set: (target, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written, filled };
}

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  const keyword = scaled(KEYWORD);
  const vector = scaled(VECTOR);
  assert.deepEqual([keyword.c5, keyword.c1, vector.c3, vector.c6], [0, 1, 0, 1], 'the lowest score of a list becomes 0 and the highest 1');
  assert.ok(near(keyword.c2, 8.8 / 11.2) && near(vector.c2, 0.39 / 0.43));
  assert.deepEqual([scaled({ a: 7.5 }), scaled({ a: 2, b: 2 }), scaled({}), scaled({ a: -3, b: 1, c: -1 })], [{ a: 1 }, { a: 1, b: 1 }, {}, { a: 0, b: 1, c: 0.5 }]);
  const old = fusedShipped(KEYWORD, VECTOR, WEIGHT);
  const now = fused(KEYWORD, VECTOR, WEIGHT);
  assert.deepEqual(Object.keys(old), NAMES);
  assert.ok(near(old.c2, 6.295) && near(old.c6, 0.415) && near(old.c4, 3.55));
  assert.deepEqual([ranked(old), ranked(now)], [['c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7'], ['c2', 'c1', 'c6', 'c7', 'c3', 'c4', 'c5']]);
  assert.deepEqual(now, weightedSum(keyword, vector, WEIGHT));
  for (const weight of [0.2, 0.3, 0.7, 0.9]) assert.deepEqual(ranked(fusedShipped(KEYWORD, VECTOR, weight)).slice(0, 3), ['c1', 'c2', 'c3'], `as shipped with a weight of ${weight}`);
  const percent = Object.fromEntries(Object.entries(VECTOR).map(([name, value]) => [name, value * 100]));
  assert.deepEqual(ranked(fused(KEYWORD, percent, WEIGHT)), ranked(now), 'the scale of a list does not matter to the rule');
  assert.deepEqual(ranked(fusedShipped(KEYWORD, percent, WEIGHT)).slice(0, 3), ['c2', 'c6', 'c7'], 'and decides everything as shipped');
  const three = fusedAll([KEYWORD, VECTOR, data.practice.recent], data.practice.weights);
  assert.deepEqual(ranked(three), ['c2', 'c6', 'c1', 'c7', 'c4', 'c3', 'c5']);
  assert.deepEqual(fusedAll([KEYWORD, VECTOR], [0.5, 0.5]), now, 'two lists and half a point each: the worked function');
  assert.throws(() => fusedAll([KEYWORD, VECTOR, data.practice.recent], [0.5, 0.5]), RangeError);
  assert.deepEqual([ranked({ b: 1, a: 1, c: 3 }), found(['c1', 'c2', 'c3'], ANSWERS), found(['c2', 'c1', 'c6'], ANSWERS)], [['c', 'a', 'b'], 1, 2]);
  assert.deepEqual([Object.keys(KEYWORD), Object.keys(VECTOR)], [['c1', 'c2', 'c3', 'c4', 'c5'], ['c6', 'c2', 'c7', 'c1', 'c3']], 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty-five seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['intro', 'raw', 'shippedTop', 'scale', 'add', 'ruleTop', 'totals', 'practice']);
});

test('captions state the measured results, in the names the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['7 chunks for one question. A keyword search scored 5 of them and a vector search 5: c1, c2 and c3 are in both lists',
    'The keyword score runs up to 14.2, and the similarity stays under 1',
    'So the sum is the keyword order, and its first 3 are c1, c2 and c3. Of the chunks that answer the question, c2 and c6, 1 is among them',
    'its lowest score becomes 0, and its highest 1',
    'c2 is high in both lists, and c6 is the best of the vector list',
    'Now the first 3 are c2, c1 and c6, and 2 of the 2 answering chunks are among them',
    'As shipped the similarity can add 0.415 at most. On one scale each list can add 0.5',
    'weights of 0.4, 0.4 and 0.2. The first 3 are then c2, c6 and c1']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ['c2       11.80    0.79       6.295  |     0.79    0.91           0.85', 'c6           -    0.83       0.415  |        -    1.00           0.50',
    'first 3 by the keyword score alone: c1 c2 c3', 'first 3 as shipped:                 c1 c2 c3', 'first 3 with the rule:              c2 c1 c6',
    'chunks that answer the question, c2 and c6: 1 of 2 as shipped, 2 of 2 with the rule']) assert.ok(output.includes(printed), printed);
  for (const printed of ['with how recent:    c2 0.68, c6 0.60, c1 0.42, c7 0.41, c4 0.25, c3 0.23, c5 0.00', 'first three: c2 c1 c6 with two lists, c2 c6 c1 with three']) assert.ok(practiceOutput.includes(printed), printed);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('a row comes before its bars, the parts before their sum, and what shipped before the rule', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where = `at ${t.toFixed(2)}`;
    for (const name of ['shown', 'rawKeyword', 'rawVector', 'scaledKeywordShown', 'scaledVectorShown']) {
      for (let row = 1; row < now.chunks.length; row += 1) assert.ok(now.chunks[row - 1][name] >= now.chunks[row][name], `${name} from the top row down ${where}`);
    }
    const last = now.chunks[now.chunks.length - 1];
    const first = now.chunks[0];
    if (first.rawKeyword > 0) assert.equal(last.shown, 1, `every row is on show before a bar ${where}`);
    if (first.rawVector > 0) assert.equal(last.rawKeyword, 1, `the keyword parts come before the vector parts ${where}`);
    if (first.shippedSum > 0) assert.equal(last.rawVector, 1, `a sum is written when both its parts are drawn ${where}`);
    if (now.shippedPlaces > 0) assert.equal(first.shippedSum, 1, where);
    if (now.answersShown > 0) assert.equal(now.shippedPlaces, 1, where);
    if (now.shippedLine > 0) assert.equal(now.answersShown, 1, where);
    if (first.scaledKeywordShown > 0) assert.equal(now.shippedLine, 1, `the rule comes after what shipped ${where}`);
    if (first.scaledVectorShown > 0) assert.equal(last.scaledKeywordShown, 1, where);
    if (first.ruleSum > 0) assert.equal(last.scaledVectorShown, 1, where);
    if (now.rulePlaces > 0) assert.equal(first.ruleSum, 1, where);
    if (now.ruleLine > 0) assert.equal(now.rulePlaces, 1, where);
    if (now.totalsLine > 0) assert.equal(now.ruleLine, 1, where);
    if (now.practiceLine > 0) assert.equal(now.totalsLine, 1, where);
  }
  const shipped = scene(beatOf('shippedTop').start + 4.2);
  assert.deepEqual([shipped.shippedPlaces, shipped.shippedLine, shipped.chunks[0].scaledKeywordShown], [1, 1, 0], 'the first three as shipped have a step to themselves');
});

test('the bars are the parts of the sums, and the places are those of the functions', () => {
  const end = scene(timeline.duration);
  const old = fusedShipped(KEYWORD, VECTOR, WEIGHT);
  const now = fused(KEYWORD, VECTOR, WEIGHT);
  assert.deepEqual(end.chunks.map((chunk) => chunk.name), NAMES);
  assert.deepEqual(end.chunks.map((chunk) => [chunk.shipped, chunk.rule]), NAMES.map((name) => [old[name], now[name]]));
  assert.deepEqual(end.chunks.map((chunk) => chunk.shippedPlace), NAMES.map((name) => ranked(old).indexOf(name) + 1));
  assert.deepEqual(end.chunks.map((chunk) => chunk.rulePlace), NAMES.map((name) => ranked(now).indexOf(name) + 1));
  assert.deepEqual(end.chunks.filter((chunk) => chunk.answers).map((chunk) => chunk.name), ANSWERS);
  const { ctx, written, filled } = recorder();
  drawScene(ctx, end);
  const bars = (color, x0, x1) => filled.filter((rect) => rect.color === color && rect.height === 14 && rect.x >= x0 && rect.x < x1);
  const keywordBars = bars('#8696b8', SHIPPED_X, SHIPPED_X + 1);
  assert.deepEqual(keywordBars.map((rect) => [rect.y, Math.round(rect.width * 1000) / 1000]), ['c1', 'c2', 'c3', 'c4', 'c5'].map((name) => [rowY(NAMES.indexOf(name)), Math.round(WEIGHT * KEYWORD[name] * SHIPPED_PER_UNIT * 1000) / 1000]),
    'as shipped, the keyword part of a bar is its share of the sum');
  const slivers = bars('#5fd4d0', SHIPPED_X, RULE_X - 60);
  assert.deepEqual(slivers.map((rect) => rect.y).sort((one, other) => one - other), ['c1', 'c2', 'c3', 'c6', 'c7'].map((name) => rowY(NAMES.indexOf(name))));
  assert.ok(Math.max(...slivers.map((rect) => rect.width)) < Math.min(...keywordBars.map((rect) => rect.width)), 'the widest part of a similarity is narrower than the narrowest part of a keyword score');
  const scaledKeyword = scaled(KEYWORD);
  const ruleKeywordBars = bars('#8696b8', RULE_X, RULE_X + 1);
  assert.deepEqual(ruleKeywordBars.map((rect) => Math.round(rect.width * 1000) / 1000), ['c1', 'c2', 'c3', 'c4'].map((name) => Math.round(WEIGHT * scaledKeyword[name] * RULE_PER_UNIT * 1000) / 1000), 'with the rule, c5 has no keyword part: it is the lowest of its list');
  const places = (color) => written.filter((entry) => entry.color === color && /^\d(st|nd|rd)$/.test(entry.text)).map((entry) => [NAMES[(entry.y - 11 - rowY(0)) / 30], entry.text]);
  assert.deepEqual(places('#f0b94b'), [['c1', '1st'], ['c2', '2nd'], ['c3', '3rd']]);
  assert.deepEqual(places('#62d98a'), [['c1', '2nd'], ['c2', '1st'], ['c6', '3rd']]);
  const sums = written.filter((entry) => /^\d+\.\d{3}$/.test(entry.text) && entry.y < 320).map((entry) => entry.text);
  assert.deepEqual(sums, NAMES.map((name) => old[name].toFixed(3)), 'the sums that shipped, with three decimals as the file prints them');
});

test('the final scene holds both sums, both sets of three, and the practice line', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual([end.answersShown, end.shippedPlaces, end.shippedLine, end.rulePlaces, end.ruleLine, end.totalsLine, end.practiceLine], [1, 1, 1, 1, 1, 1, 1]);
  assert.ok(end.chunks.every((chunk) => chunk.shown === 1 && chunk.rawKeyword === 1 && chunk.rawVector === 1 && chunk.shippedSum === 1 && chunk.scaledKeywordShown === 1 && chunk.scaledVectorShown === 1 && chunk.ruleSum === 1));
  assert.deepEqual([end.orders.shipped.slice(0, 3), end.orders.rule.slice(0, 3), end.orders.keyword.slice(0, 3), end.found], [['c1', 'c2', 'c3'], ['c2', 'c1', 'c6'], ['c1', 'c2', 'c3'], { shipped: 1, rule: 2 }]);
  assert.deepEqual([end.practice.weights, end.practice.order.slice(0, 3)], [[0.4, 0.4, 0.2], ['c2', 'c6', 'c1']]);
});

test('every sampled moment is consistent: seven rows, values in range, and steps that only add', () => {
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    assert.ok(now.caption.length > 20, `caption at ${t}`);
    assert.equal(now.chunks.length, 7);
    const values = [now.answersShown, now.shippedPlaces, now.shippedLine, now.rulePlaces, now.ruleLine, now.totalsLine, now.practiceLine,
      ...now.chunks.flatMap((chunk) => [chunk.shown, chunk.rawKeyword, chunk.rawVector, chunk.shippedSum, chunk.scaledKeywordShown, chunk.scaledVectorShown, chunk.ruleSum])];
    for (const value of values) assert.ok(value >= 0 && value <= 1);
    if (before) values.forEach((value, index) => assert.ok(value >= before[index], `nothing is taken back at ${t}`));
    before = values;
  }
  assert.ok(scene(0).chunks.every((chunk) => chunk.shown === 0));
});

test('drawScene writes the results into the finished picture, and runs against a bare 2D context at sampled moments', () => {
  const { ctx, calls, written } = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  written.length = 0;
  drawScene(ctx, scene(timeline.duration));
  for (const needed of ['fillRect', 'fillText', 'arc']) assert.ok(calls.has(needed), needed);
  const texts = written.map((entry) => entry.text);
  for (const text of ['chunk', 'keyword', 'vector', 'as shipped: 0.5 of each score as it comes', 'with the rule: 0.5 of each score from 0 to 1',
    'as shipped the first 3 are c1 c2 c3, which is the keyword order: 1 of 2 answering chunks, and c6 is 6th of 7',
    'with the rule the first 3 are c2 c1 c6: 2 of 2 answering chunks',
    'as shipped the similarity adds 0.415 at most; on one scale each list adds up to 0.5',
    'practice: with a third list and the weights 0.4 0.4 0.2, the first 3 are c2 c6 c1',
    'the part of the keyword score', 'the part of the vector score', 'a chunk that answers the question']) assert.ok(texts.includes(text), text);
  for (const name of NAMES) assert.equal(texts.filter((text) => text === name).length, 1, `${name} has one row`);
  assert.deepEqual(['14.20', '0.83', '0.52', '0.85', '0.50'].map((text) => texts.includes(text)), [true, true, true, true, true]);
});

// ---------------------------------------------------------------- motion

// The recorder of the moving figures, measuring text as the QA recorder does (six pixels a character).
const measureCtx = { measureText: (text) => ({ width: String(text).length * 6 }) };
const drawnAt = (seconds) => {
  const out = motionRecorder(W, H);
  const ctx = new Proxy(out.ctx, { get: (target, key) => (key === 'measureText' ? measureCtx.measureText : target[key]), set: (target, key, value) => { target[key] = value; return true; } });
  const now = scene(seconds);
  drawScene(ctx, now);
  return { ...out, scene: now };
};
const rising = (values, what) => values.forEach((value, step) => step === 0 || assert.ok(value >= values[step - 1] - 1e-9, `${what} only goes one way`));
const distinct = (values) => new Set(values.map((value) => value.toFixed(2))).size;
const framesIn = (beat) => { const out = []; for (let t = beat.start; t < beat.start + beat.duration - 1e-6; t += 0.02) out.push([t, drawnAt(t)]); return out; };
const centred = (item, box) => within((item.box[0] + item.box[2]) / 2, box[0] + box[2] / 2, 1e-6) && within((item.box[1] + item.box[3]) / 2, box[1] + box[3] / 2, 1e-6);
const ys = (frames, find) => frames.map(([, drawn]) => drawn.texts.find((item) => item.alpha > 0 && find(item))).filter(Boolean).map((item) => item.y);
// A text that drops (or, with `below`, rises) DROP px into its place and settles there.
const comesIn = (values, rest, what, below = false) => {
  rising(below ? values.map((y) => -y) : values, what);
  assert.ok(distinct(values) >= 5 && within(values[0], rest + (below ? DROP : -DROP), 1) && within(values[values.length - 1], rest, 1e-9), `${what} comes ${DROP} px into place`);
};
// A ring seen closing in on its box from CLOSE_IN px out, in its colour; gives the moment it was first seen.
const closing = (frames, ring, color, what) => {
  const box = ringBox(measureCtx, frames[0][1].scene, ring);
  const own = (drawn) => drawn.paths.find((item) => item.kind === 'stroke' && item.alpha > 0 && item.color === color && centred(item, box));
  const widths = frames.map(([, drawn]) => own(drawn)).filter(Boolean).map((item) => item.box[2] - item.box[0]);
  assert.ok(widths.length > 0, `${what} is ringed`);
  rising(widths.map((w) => -w), `the ring on ${what}`);
  assert.ok(distinct(widths) >= 5 && within(widths[0], box[2] + 2 * CLOSE_IN, 0.6) && within(widths[widths.length - 1], box[2], 1e-9), `the ring on ${what} is seen closing in`);
  return frames.find(([, drawn]) => own(drawn))[0];
};
const rowOf = (name) => NAMES.indexOf(name);
const chunkOf = (name) => trace.chunks[rowOf(name)];
const textAt = (row) => rowY(row) + 11;
// The places of one set of three drop in one after another at their rows; gives when each was first seen.
const placesComeIn = (frames, order, x, color) => {
  const firsts = order.slice(0, trace.top).map((name, k) => {
    const rest = textAt(rowOf(name));
    const seen = frames.map(([t, drawn]) => [t, drawn.texts.find((item) => item.text === ordinal(k + 1) && item.color === color && within(item.x, x) && item.alpha > 0 && Math.abs(item.y - rest) <= DROP + 1)]).filter(([, item]) => item);
    comesIn(seen.map(([, item]) => item.y), rest, `the place of ${name}`);
    return seen[0][0];
  });
  rising(firsts, 'one place after another');
  assert.equal(distinct(firsts), trace.top, 'one place after another');
  return firsts;
};

test('the headings and then each row drop into place, one row after another, and a white ring closes on each chunk that both searches scored', () => {
  const frames = framesIn(beatOf('intro'));
  comesIn(ys(frames, (item) => item.text === 'chunk' && within(item.x, LEFT + 14)), 72, 'the heading');
  const firsts = trace.chunks.map((chunk, row) => {
    const seen = frames.map(([t, drawn]) => [t, drawn, drawn.texts.find((item) => item.text === chunk.name && within(item.x, LEFT + 14) && item.alpha > 0)]).filter(([, , item]) => item);
    comesIn(seen.map(([, , item]) => item.y), textAt(row), `the row of ${chunk.name}`);
    for (const [, drawn, name] of seen) {
      assert.ok(drawn.texts.some((item) => within(item.x, 126) && within(item.y, name.y, 1e-9)), `the keyword score of ${chunk.name} moves with its row`);
      assert.ok(drawn.texts.some((item) => within(item.x, 182) && within(item.y, name.y, 1e-9)), `the similarity of ${chunk.name} moves with its row`);
    }
    return seen[0][0];
  });
  rising(firsts, 'one row after another');
  assert.equal(distinct(firsts), NAMES.length);
  const both = trace.chunks.filter((chunk) => chunk.keyword !== null && chunk.vector !== null).map((chunk) => chunk.name);
  assert.deepEqual(both, ['c1', 'c2', 'c3']);
  const rings = both.map((name) => closing(frames, { target: 'row', row: rowOf(name) }, COLOR.ink, `the row of ${name}`));
  rising(rings, 'one ring after another');
  assert.ok(distinct(rings) === both.length && rings[0] > Math.max(...firsts), 'one ring after another, once every row is in');
});

test('as shipped the heading drops in, the keyword parts and then the similarity slivers grow, rings mark the highest keyword score and the highest similarity, and the sums drop in', () => {
  const frames = framesIn(beatOf('raw'));
  comesIn(ys(frames, (item) => item.text === `as shipped: ${WEIGHT} of each score as it comes` && within(item.x, SHIPPED_X)), 72, 'the heading as shipped');
  trace.chunks.forEach((chunk, row) => {
    const parts = partsOf(chunk, WEIGHT);
    for (const [x, width, color, what] of [[SHIPPED_X, parts.keyword, COLOR.keyword, 'keyword part'], [SHIPPED_X + parts.keyword, parts.vector, COLOR.vector, 'similarity sliver']]) {
      if (width <= 0) continue;
      const widths = frames.map(([, drawn]) => drawn.rects.find((rect) => rect.color === color && within(rect.x, x) && within(rect.y, rowY(row)))).filter(Boolean).map((rect) => rect.w);
      rising(widths, `the ${what} of ${chunk.name}`);
      assert.ok(distinct(widths) >= 5 && within(widths[widths.length - 1], width, 1e-9), `the ${what} of ${chunk.name} grows to its share of the sum`);
    }
    comesIn(ys(frames, (item) => item.text === chunk.shipped.toFixed(3) && within(item.x, SHIPPED_X + parts.keyword + parts.vector + 6)), textAt(row), `the sum of ${chunk.name}`);
  });
  assert.deepEqual([chunkOf('c1').keyword, Math.max(...Object.values(KEYWORD)), chunkOf('c6').vector, Math.max(...Object.values(VECTOR))], [14.2, 14.2, 0.83, 0.83]);
  const keyword = closing(frames, { target: 'keyword', row: rowOf('c1') }, COLOR.keyword, 'the highest keyword score, 14.20');
  const vector = closing(frames, { target: 'vector', row: rowOf('c6') }, COLOR.vector, 'the highest similarity, 0.83');
  assert.ok(keyword < vector, 'the keyword score first, then the similarity');
});

test('the first three as shipped: amber places drop in one after another, the dots of the answering chunks grow, the red line rises in, and rings mark c2, an answer among the three, then c6, the answer left sixth', () => {
  const frames = framesIn(beatOf('shippedTop'));
  const firsts = placesComeIn(frames, trace.shippedOrder, SHIPPED_PLACE_X, COLOR.amber);
  for (const name of ANSWERS) {
    const radii = frames.map(([, drawn]) => drawn.paths.find((item) => item.kind === 'fill' && item.color === COLOR.ink && within((item.box[0] + item.box[2]) / 2, LEFT + 4) && within((item.box[1] + item.box[3]) / 2, rowY(rowOf(name)) + 7))).filter(Boolean).map((item) => (item.box[2] - item.box[0]) / 2);
    rising(radii, `the dot of ${name}`);
    assert.ok(distinct(radii) >= 5 && within(radii[radii.length - 1], 3.5, 1e-9), `the dot of ${name} grows to its size`);
  }
  comesIn(ys(frames, (item) => item.text.startsWith('as shipped the first 3 are c1 c2 c3') && within(item.x, LEFT)), 336, 'the line as shipped', true);
  const among = ANSWERS.filter((name) => trace.shippedOrder.slice(0, trace.top).includes(name));
  const left = ANSWERS.filter((name) => !among.includes(name));
  assert.deepEqual([among, left, trace.shippedOrder.indexOf('c6') + 1], [['c2'], ['c6'], 6]);
  const amber = closing(frames, { target: 'shippedPlace', row: rowOf('c2') }, COLOR.amber, "c2's place, 2nd");
  const red = closing(frames, { target: 'shippedSum', row: rowOf('c6') }, COLOR.red, "c6's sum, 0.415");
  assert.ok(Math.max(...firsts) < amber && amber < red, 'the places, then c2, then c6');
});

test('with the rule the heading drops in and the divider grows down, rings mark the highest keyword score and then the lowest, the two ends of the scale, and c1\'s keyword part grows to the full weight', () => {
  const frames = framesIn(beatOf('scale'));
  comesIn(ys(frames, (item) => item.text === `with the rule: ${WEIGHT} of each score from 0 to 1` && within(item.x, RULE_X)), 72, 'the heading with the rule');
  const heights = frames.map(([, drawn]) => drawn.rects.find((rect) => rect.color === COLOR.grid && within(rect.x, 526) && within(rect.y, 60))).filter(Boolean).map((rect) => rect.h);
  rising(heights, 'the divider');
  assert.ok(distinct(heights) >= 5 && within(heights[heights.length - 1], rowY(NAMES.length) - 60, 1e-9), 'the divider grows down to the last row');
  assert.deepEqual([chunkOf('c1').scaledKeyword, chunkOf('c5').scaledKeyword], [1, 0], 'the highest becomes 1 and the lowest 0');
  const high = closing(frames, { target: 'keyword', row: rowOf('c1') }, COLOR.keyword, 'the highest keyword score');
  const low = closing(frames, { target: 'keyword', row: rowOf('c5') }, COLOR.keyword, 'the lowest keyword score');
  assert.ok(high < low, 'the highest, then the lowest');
  const widths = frames.map(([, drawn]) => drawn.rects.find((rect) => rect.color === COLOR.keyword && within(rect.x, RULE_X) && within(rect.y, rowY(rowOf('c1'))))).filter(Boolean).map((rect) => rect.w);
  rising(widths, "c1's keyword part");
  assert.ok(distinct(widths) >= 5 && within(widths[widths.length - 1], WEIGHT * RULE_PER_UNIT, 1e-9), "c1's keyword part grows to the full weight");
  assert.ok(frames.every(([, drawn]) => !drawn.rects.some((rect) => rect.color === COLOR.keyword && within(rect.x, RULE_X) && within(rect.y, rowY(rowOf('c5'))))), 'c5, the lowest, has no keyword part');
});

test('then rings mark the highest similarity and the lowest while those parts grow, the sums drop in, and a green ring closes on c2\'s sum, the best of all', () => {
  const frames = framesIn(beatOf('add'));
  assert.deepEqual([chunkOf('c6').scaledVector, chunkOf('c3').scaledVector], [1, 0]);
  const high = closing(frames, { target: 'vector', row: rowOf('c6') }, COLOR.vector, 'the highest similarity');
  const low = closing(frames, { target: 'vector', row: rowOf('c3') }, COLOR.vector, 'the lowest similarity');
  assert.ok(high < low, 'the highest, then the lowest');
  trace.chunks.forEach((chunk, row) => {
    const parts = partsOf(chunk, WEIGHT);
    comesIn(ys(frames, (item) => item.text === chunk.rule.toFixed(2) && within(item.x, RULE_X + parts.scaledKeyword + parts.scaledVector + 6)), textAt(row), `the sum of ${chunk.name} with the rule`);
  });
  assert.equal(trace.ruleOrder[0], 'c2');
  const best = closing(frames, { target: 'ruleSum', row: rowOf('c2') }, COLOR.green, "c2's sum, 0.85");
  assert.ok(low < best, 'the ends of the scale, then the best sum');
});

test('the first three with the rule: green places drop in one after another, the green line rises in, and green rings close on the places of the two answering chunks, c2 then c6', () => {
  const frames = framesIn(beatOf('ruleTop'));
  const firsts = placesComeIn(frames, trace.ruleOrder, RULE_PLACE_X, COLOR.green);
  comesIn(ys(frames, (item) => item.text.startsWith('with the rule the first 3 are c2 c1 c6') && within(item.x, LEFT)), 354, 'the line with the rule', true);
  const answering = trace.ruleOrder.slice(0, trace.top).filter((name) => ANSWERS.includes(name));
  assert.deepEqual(answering, ['c2', 'c6']);
  const rings = answering.map((name) => closing(frames, { target: 'rulePlace', row: rowOf(name) }, COLOR.green, `the place of ${name}`));
  rising(rings, 'c2, then c6');
  assert.ok(distinct(rings) === 2 && Math.max(...firsts) < rings[0], 'the places, then c2, then c6');
});

test('the totals: the line rises in, and rings mark c6\'s sliver as shipped, the most a similarity adds there, then its part on one scale, half of the sum', () => {
  const frames = framesIn(beatOf('totals'));
  comesIn(ys(frames, (item) => item.text.startsWith('as shipped the similarity adds 0.415 at most') && within(item.x, LEFT)), 372, 'the totals line', true);
  const parts = partsOf(chunkOf('c6'), WEIGHT);
  assert.ok(Math.abs(parts.vector / SHIPPED_PER_UNIT - 0.415) < 1e-12 && Math.abs(parts.scaledVector / RULE_PER_UNIT - 0.5) < 1e-12);
  const sliver = closing(frames, { target: 'sliver', row: rowOf('c6') }, COLOR.vector, "c6's sliver as shipped");
  const part = closing(frames, { target: 'ruleVector', row: rowOf('c6') }, COLOR.vector, "c6's part on one scale");
  assert.ok(sliver < part, 'as shipped, then on one scale');
});

test('the practice: the line rises in, and amber rings close on the names of its first three in their order', () => {
  const frames = framesIn(beatOf('practice'));
  comesIn(ys(frames, (item) => item.text.startsWith('practice: with a third list') && within(item.x, LEFT)), 390, 'the practice line', true);
  const order = trace.practice.order.slice(0, trace.top);
  assert.deepEqual(order, ['c2', 'c6', 'c1']);
  const rings = order.map((name) => closing(frames, { target: 'name', row: rowOf(name) }, COLOR.amber, `the name ${name}`));
  rising(rings, 'in their order');
  assert.equal(distinct(rings), order.length);
});

test('every step ends on its own picture: no ring, every text in its place, every bar at its full part, every dot whole, the divider full', () => {
  const rests = [30, 72, 336, 354, 372, 390, 441, ...NAMES.map((name, row) => textAt(row))];
  for (const beat of timeline.beats) {
    const drawn = drawnAt(beat.start + beat.duration - 1e-6);
    assert.equal(drawn.paths.filter((item) => item.kind === 'stroke' && item.alpha > 0).length, 0, `no ring at the end of ${beat.kind}`);
    for (const item of drawn.texts) assert.ok(rests.some((y) => within(item.y, y, 1e-9)), `"${item.text}" in place at the end of ${beat.kind}`);
    for (const rect of drawn.rects.filter((item) => item.h === BAR_HEIGHT)) {
      const row = NAMES.findIndex((name, index) => within(rect.y, rowY(index), 1e-9));
      assert.ok(row >= 0, `a bar on a row at the end of ${beat.kind}`);
      const parts = partsOf(trace.chunks[row], WEIGHT);
      const whole = [[SHIPPED_X, parts.keyword], [SHIPPED_X + parts.keyword, parts.vector], [RULE_X, parts.scaledKeyword], [RULE_X + parts.scaledKeyword, parts.scaledVector]];
      assert.ok(whole.some(([x, w]) => within(rect.x, x, 1e-9) && within(rect.w, w, 1e-9)), `a bar of ${NAMES[row]} at its full part at the end of ${beat.kind}`);
    }
    for (const dot of drawn.paths.filter((item) => item.kind === 'fill')) assert.ok(within(dot.box[2] - dot.box[0], 7, 1e-9), `a whole dot at the end of ${beat.kind}`);
    const divider = drawn.rects.find((rect) => rect.color === COLOR.grid);
    if (divider) assert.ok(within(divider.h, rowY(NAMES.length) - 60, 1e-9), `the divider is full at the end of ${beat.kind}`);
  }
});
