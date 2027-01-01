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
// ---------------------------------------------------------- further inputs

// After each rest the figure replays two further searches (alternate-inputs.json): a shop's help search for a gift
// returned without its receipt, where two of the three answering chunks, r16 and r17, are found by the vector search
// alone; then an HR handbook's search for the weeks of parental leave, where the word leave puts annual and sick leave
// first, four chunks are in both lists, and the best of the vector list, hr207, is no answer. Their traces
// (alternate-traces.json) are what the Python suite derives from the real functions. The tests below hold each to what
// the lesson's own search is held to, against what is worked out here apart from the model: every sum and every place
// on a scale in exact fractions of the scores as they are written, the orders and the counts from those, and the
// captions and the texts of the figure written from them.
import { createHash } from 'node:crypto';
import { ease, ramp } from '../src/viz/lessonMotion.js';
import { frame, micro } from './helpers/lesson-motion.mjs';
import { PREFIX, FIELDS, CHUNKS, FEWEST_IN_BOTH, MOST_IN_BOTH, PLACES_CLEAR, RIGHT, LONGEST_LINE, CHAR, shippedLineOf, practiceLineOf }
  from '../scenarios/scale-scores-before-adding-two-rankings/visuals/scoreFusionModel.js';

const ALTERNATES = JSON.parse(fs.readFileSync(at('alternate-inputs.json'), 'utf8'));
const ALTERNATE_TRACES = JSON.parse(fs.readFileSync(at('alternate-traces.json'), 'utf8'));
const replayOf = (input, stored, label) => {
  const built = buildTrace(input);
  const laid = buildTimeline(built);
  return { label, data: input, trace: built, stored, timeline: laid, at: (seconds) => sceneAt(laid, built, input, seconds) };
};
const lessonReplay = replayOf(data, expected, "the lesson's search");
const FURTHER_LABELS = ['the shop', 'the handbook'];
const further = () => ALTERNATES.map((input, index) => replayOf(input, ALTERNATE_TRACES[index], FURTHER_LABELS[index]));
const beatIn = (replay, kind) => replay.timeline.beats.find((beat) => beat.kind === kind);
const drawnFor = (replay, seconds) => frame(W, H, replay.at, drawScene, seconds);
const KINDS = ['intro', 'raw', 'shippedTop', 'scale', 'add', 'ruleTop', 'totals', 'practice'];
const INK_COLOR = '#e9edf6', DIM_COLOR = '#9aa5bd', BG_COLOR = '#0d1119', GRID_COLOR = '#1d2638';
const GREEN_COLOR = '#62d98a', AMBER_COLOR = '#f0b94b', RED_COLOR = '#e2606c', KEYWORD_COLOR = '#8696b8', VECTOR_COLOR = '#5fd4d0';
const RING_COLORS = { ink: INK_COLOR, keyword: KEYWORD_COLOR, vector: VECTOR_COLOR, amber: AMBER_COLOR, red: RED_COLOR, green: GREEN_COLOR };
const TITLE = 'two scores for seven chunks, added as they come and added on one scale';
const KEY_TEXTS = [['the part of the keyword score', LEFT + 30], ['the part of the vector score', LEFT + 280], ['a chunk that answers the question', LEFT + 512]];
const joined = (values) => (values.length < 2 ? values.join('') : `${values.slice(0, -1).join(', ')} and ${values.at(-1)}`);
const close = (one, other, tolerance = 1e-6) => Math.abs(one - other) <= tolerance;
const nth = (place) => `${place}${['st', 'nd', 'rd'][place - 1] ?? 'th'}`;
const rowTop = (row) => 96 + 30 * row;
const restOf = (row) => rowTop(row) + 11;
const letters = (text) => text.length * 10.5 * 0.6;     // a text of 10.5 px, 0.6 em a character, as the audits measure it

// Exact fractions, as pairs of BigInts: a score as the fraction its writing names, as the Python suite's exact does,
// and the sums, differences, products and quotients of those, in lowest terms.
const gcdOf = (one, other) => { let [a, b] = [one < 0n ? -one : one, other < 0n ? -other : other]; while (b) [a, b] = [b, a % b]; return a; };
const fraction = (n, d = 1n) => { const sign = d < 0n ? -1n : 1n; const g = gcdOf(n, d) || 1n; return { n: (sign * n) / g, d: (sign * d) / g }; };
const exactOf = (value) => {
  const [mantissa, power = '0'] = String(value).split('e');
  const [whole, part = ''] = mantissa.split('.');
  const shift = Number(power) - part.length;
  const digits = BigInt(`${whole}${part}`);
  return shift >= 0 ? fraction(digits * 10n ** BigInt(shift)) : fraction(digits, 10n ** BigInt(-shift));
};
const plus = (a, b) => fraction(a.n * b.d + b.n * a.d, a.d * b.d);
const minus = (a, b) => fraction(a.n * b.d - b.n * a.d, a.d * b.d);
const times = (a, b) => fraction(a.n * b.n, a.d * b.d);
const over = (a, b) => fraction(a.n * b.d, a.d * b.n);
const compare = (a, b) => { const difference = a.n * b.d - b.n * a.d; return difference > 0n ? 1 : (difference < 0n ? -1 : 0); };
const floatOf = (a) => Number(a.n) / Number(a.d);
const ZERO = fraction(0n), ONE = fraction(1n), HALF = fraction(1n, 2n);
const exactly = (scores) => Object.fromEntries(Object.entries(scores).map(([name, score]) => [name, exactOf(score)]));
// A list on the scale from 0 to 1: the place of each score between the lowest and the highest of its list; all 1 when
// they are equal.
const scaledExactly = (scores) => {
  const entries = Object.entries(exactly(scores));
  if (!entries.length) return {};
  const low = entries.reduce((one, [, value]) => (compare(value, one) < 0 ? value : one), entries[0][1]);
  const high = entries.reduce((one, [, value]) => (compare(value, one) > 0 ? value : one), entries[0][1]);
  const spread = minus(high, low);
  return Object.fromEntries(entries.map(([name, value]) => [name, spread.n === 0n ? ONE : over(minus(value, low), spread)]));
};
// The weighted sum of some lists, each scaled first unless `scale` is false; a chunk a list lacks gets 0 from it.
const summedExactly = (lists, weights, scale = true) => {
  const names = [...new Set(lists.flatMap((scores) => Object.keys(scores)))].sort();
  const prepared = lists.map((scores) => (scale ? scaledExactly(scores) : exactly(scores)));
  return Object.fromEntries(names.map((name) => [name, prepared.reduce((total, scores, place) => plus(total, times(exactOf(weights[place]), Object.hasOwn(scores, name) ? scores[name] : ZERO)), ZERO)]));
};
// Names by falling score, and by name for equal scores.
const orderOf = (scores) => Object.entries(scores).sort(([one, a], [other, b]) => compare(b, a) || (one < other ? -1 : (one > other ? 1 : 0))).map(([name]) => name);
// Everything the figure shows of a search, worked out here apart from the model: the chunks by name, each with its two
// scores, its sum as shipped, its place on each scale and its sum with the rule; the orders of the keyword scores, the
// similarities and the sums each way; how many answering chunks are among the first three of each; and, of three
// weights, the practice's sums and their order.
const workedOut = (input) => {
  const { keyword, vector, weight, top, answers, practice: { recent, weights } } = input;
  const shipped = summedExactly([keyword, vector], [weight, 1 - weight], false);
  const rule = summedExactly([keyword, vector], [weight, 1 - weight]);
  const onScale = { keyword: scaledExactly(keyword), vector: scaledExactly(vector) };
  const orders = { keyword: orderOf(exactly(keyword)), vector: orderOf(exactly(vector)), shipped: orderOf(shipped), rule: orderOf(rule) };
  const three = weights.length === 3 ? summedExactly([keyword, vector, recent], weights) : null;
  const own = (scores, name) => (Object.hasOwn(scores, name) ? scores[name] : null);
  return {
    chunks: Object.keys(shipped).sort().map((name) => ({ name, keyword: own(keyword, name), vector: own(vector, name), shipped: shipped[name],
      scaledKeyword: own(onScale.keyword, name), scaledVector: own(onScale.vector, name), rule: rule[name] })),
    keywordOrder: orders.keyword, vectorOrder: orders.vector, shippedOrder: orders.shipped, ruleOrder: orders.rule,
    found: Object.fromEntries(['shipped', 'rule'].map((way) => [way, answers.filter((name) => orders[way].slice(0, top).includes(name)).length])),
    practice: three && { weights, order: orderOf(three), scores: three },
  };
};
// The lines at the foot, written here from what is worked out.
const shippedTextOf = (w, answers) => `as shipped the first 3 are ${w.shippedOrder.slice(0, 3).join(' ')}, which is the keyword order: ${w.found.shipped} of ${answers.length} answering chunks, and ${
  answers.filter((name) => !w.shippedOrder.slice(0, 3).includes(name)).map((name) => `${name} is ${nth(w.shippedOrder.indexOf(name) + 1)} of ${w.shippedOrder.length}`).join(', ')}`;
const ruleTextOf = (w, answers) => `with the rule the first 3 are ${w.ruleOrder.slice(0, 3).join(' ')}: ${w.found.rule} of ${answers.length} answering chunks`;
const widestOf = (input) => ((1 - input.weight) * Math.max(...Object.values(input.vector))).toFixed(3);
const totalsTextOf = (input) => `as shipped the similarity adds ${widestOf(input)} at most; on one scale each list adds up to ${input.weight}`;
const practiceTextOf = (w) => `practice: with a third list and the weights ${w.practice.weights.join(' ')}, the first 3 are ${w.practice.order.slice(0, 3).join(' ')}`;
const traceHolds = (built, input, label) => {
  const w = workedOut(input);
  assert.deepEqual([built.question, built.weight, built.top, built.answers], [input.question, input.weight, input.top, input.answers], label);
  assert.deepEqual(built.chunks.map((chunk) => [chunk.name, chunk.keyword, chunk.vector]), w.chunks.map((chunk) => [chunk.name, chunk.keyword, chunk.vector]), `${label}: the chunks and their scores`);
  built.chunks.forEach((chunk, row) => {
    for (const key of ['shipped', 'scaledKeyword', 'scaledVector', 'rule']) {
      const want = w.chunks[row][key];
      assert.equal(chunk[key] === null, want === null, `${label}: ${chunk.name}, ${key}`);
      if (want !== null) assert.ok(Math.abs(chunk[key] - floatOf(want)) < 1e-12, `${label}: ${chunk.name}, ${key} is the exact sum as near as a float can be`);
    }
  });
  assert.deepEqual([built.keywordOrder, built.shippedOrder, built.ruleOrder, built.found], [w.keywordOrder, w.shippedOrder, w.ruleOrder, w.found], `${label}: the orders and the counts`);
  assert.deepEqual([built.practice.weights, built.practice.order, Object.keys(built.practice.scores)], [w.practice.weights, w.practice.order, Object.keys(w.practice.scores)], `${label}: the practice`);
  for (const [name, value] of Object.entries(w.practice.scores)) assert.ok(Math.abs(built.practice.scores[name] - floatOf(value)) < 1e-12, `${label}: the practice's sum of ${name}`);
};
// What must hold for the figure to draw a search, each with what depends on it, worked out here from what workedOut
// finds and the texts that gives, written from 28 px in characters of 6.3 px; each asked once those before it hold.
const conditionsOf = (input, w) => {
  const { keyword, vector, answers, practice: { recent, weights } } = input;
  const { chunks } = w;
  const names = chunks.map((chunk) => chunk.name);
  const both = chunks.filter((chunk) => chunk.keyword !== null && chunk.vector !== null).map((chunk) => chunk.name);
  const writtenOnce = (scores) => {
    const values = Object.values(scores);
    const count = (text) => values.filter((value) => value.toFixed(2) === text).length;
    return count(Math.max(...values).toFixed(2)) === 1 && count(Math.min(...values).toFixed(2)) === 1;
  };
  const best = () => chunks.find((chunk) => chunk.name === w.ruleOrder[0]);
  const vectorBest = () => chunks.filter((chunk) => chunk.scaledVector !== null && compare(chunk.scaledVector, ONE) === 0).map((chunk) => chunk.name);
  const endOf = (chunk) => plus(fraction(206n), plus(times(fraction(26n), chunk.shipped), times(fraction(63n, 10n), fraction(BigInt(floatOf(chunk.shipped).toFixed(3).length)))));
  return [
    ['a question', () => typeof input.question === 'string' && input.question.length > 0],
    ['half and half, as the captions say', () => input.weight === 0.5],
    ['the first three, as the captions count them', () => input.top === 3],
    ['names of 1 to 7 letters and digits, which end clear of a score in their row, and none that every record answers to',
      () => [...Object.keys(keyword), ...Object.keys(vector)].every((name) => /^[A-Za-z0-9]{1,7}$/.test(name) && !(name in {}))],
    ['keyword scores of 0 or more, drawn as bars', () => Object.values(keyword).every((value) => Number.isFinite(value) && value >= 0)],
    ['similarities under 1 and written under 1.00, as the caption says', () => Object.values(vector).every((value) => value >= 0 && value < 1 && value.toFixed(2) !== '1.00')],
    ['seven chunks, as the title counts them', () => chunks.length === 7],
    ['each sum as shipped written within 448 px, clear of the places', () => chunks.every((chunk) => compare(endOf(chunk), fraction(448n)) <= 0)],
    ['two to four chunks in both lists, as the caption says that they are in both, and their rings close before they fade', () => both.length >= 2 && both.length <= 4],
    ['the ends of each list written once, as rings mark them', () => writtenOnce(keyword) && writtenOnce(vector)],
    ['two answering chunks or more, each once', () => answers.length >= 2 && new Set(answers).size === answers.length && answers.every((name) => names.includes(name))],
    ['a third list of the chunks, from 0 to 1', () => Object.keys(recent).length >= 1 && Object.entries(recent).every(([name, value]) => names.includes(name) && value >= 0 && value <= 1)],
    ['three weights from 0.01 to 0.99', () => weights.length === 3 && weights.every((one) => one >= 0.01 && one <= 0.99)],
    ['the sum as shipped is the keyword order, of three chunks or more', () => w.keywordOrder.length >= 3 && w.keywordOrder.every((name, place) => w.shippedOrder[place] === name)],
    ['as shipped 1 answering chunk is among the first three', () => w.found.shipped === 1],
    ['the best with the rule is high in both lists, at a half of each scale or more, and is not the best of the vector list',
      () => both.includes(best().name) && compare(best().scaledKeyword, HALF) >= 0 && compare(best().scaledVector, HALF) >= 0 && !(vectorBest().length === 1 && vectorBest()[0] === best().name)],
    ['with the rule 2 answering chunks or more are among the first three, in the plural', () => w.found.rule >= 2],
    ['the two lines at the foot end within 872 px', () => Math.max(shippedTextOf(w, answers).length, practiceTextOf(w).length) <= 133],
  ];
};
const drawable = (input) => { const w = workedOut(input); return conditionsOf(input, w).every(([, holds]) => holds()); };
const claimsHold = (input, label) => {
  const w = workedOut(input);
  for (const [claim, holds] of conditionsOf(input, w)) assert.ok(holds(), `${label}: ${claim}`);
};
// The eight captions, written here from what is worked out.
const captionsFor = (input) => {
  const w = workedOut(input);
  const both = w.chunks.filter((chunk) => chunk.keyword !== null && chunk.vector !== null).map((chunk) => chunk.name);
  return [
    `${w.chunks.length} chunks for one question. A keyword search scored ${Object.keys(input.keyword).length} of them and a vector search ${Object.keys(input.vector).length}: ${joined(both)} are in both lists.`,
    `As shipped the two scores are added as they come, half and half. The keyword score runs up to ${Math.max(...Object.values(input.keyword))}, and the similarity stays under 1.`,
    `So the sum is the keyword order, and its first ${input.top} are ${joined(w.shippedOrder.slice(0, 3))}. Of the chunks that answer the question, ${joined(input.answers)}, ${w.found.shipped} is among them.`,
    'With the rule each list is brought to the scale from 0 to 1 first: its lowest score becomes 0, and its highest 1.',
    `Then they are added with the same weight of ${input.weight}. ${w.ruleOrder[0]} is high in both lists, and ${w.vectorOrder[0]} is the best of the vector list.`,
    `Now the first ${input.top} are ${joined(w.ruleOrder.slice(0, 3))}, and ${w.found.rule} of the ${input.answers.length} answering chunks are among them.`,
    `As shipped the similarity can add ${widestOf(input)} at most. On one scale each list can add ${input.weight}.`,
    `Practice variation: a third list, how lately a chunk was updated, and weights of ${joined(input.practice.weights.map(String))}. The first ${input.top} are then ${joined(w.practice.order.slice(0, 3))}.`,
  ];
};
// The widths of a chunk's four bar parts, from its trace: a share of the sum as shipped at 26 px a point, and of the sum
// with the rule at 200 px a point.
const partsFor = (chunk, weight) => ({ keyword: weight * (chunk.keyword ?? 0) * 26, vector: (1 - weight) * (chunk.vector ?? 0) * 26,
  scaledKeyword: weight * (chunk.scaledKeyword ?? 0) * 200, scaledVector: (1 - weight) * (chunk.scaledVector ?? 0) * 200 });
const scoreOf = (score) => (score === null ? '-' : score.toFixed(2));
// Every text of the finished picture, written here from what is worked out: what it says, where it stands, its colour.
const finishedTextsFor = (replay) => {
  const { data: input, trace: built } = replay;
  const w = workedOut(input);
  const out = [[TITLE, LEFT, 30, INK_COLOR], ['chunk', LEFT + 14, 72, DIM_COLOR], ['keyword', 126, 72, KEYWORD_COLOR], ['vector', 182, 72, VECTOR_COLOR],
    [`as shipped: ${input.weight} of each score as it comes`, 200, 72, AMBER_COLOR], [`with the rule: ${input.weight} of each score from 0 to 1`, 566, 72, GREEN_COLOR]];
  built.chunks.forEach((chunk, row) => {
    const parts = partsFor(chunk, input.weight);
    out.push([chunk.name, LEFT + 14, restOf(row), INK_COLOR], [scoreOf(chunk.keyword), 126, restOf(row), chunk.keyword === null ? DIM_COLOR : INK_COLOR],
      [scoreOf(chunk.vector), 182, restOf(row), chunk.vector === null ? DIM_COLOR : INK_COLOR], [chunk.shipped.toFixed(3), 200 + parts.keyword + parts.vector + 6, restOf(row), INK_COLOR]);
    const shippedPlace = w.shippedOrder.indexOf(chunk.name) + 1;
    if (shippedPlace <= 3) out.push([nth(shippedPlace), 452, restOf(row), AMBER_COLOR]);
    out.push([chunk.rule.toFixed(2), 566 + parts.scaledKeyword + parts.scaledVector + 6, restOf(row), INK_COLOR]);
    const rulePlace = w.ruleOrder.indexOf(chunk.name) + 1;
    if (rulePlace <= 3) out.push([nth(rulePlace), 822, restOf(row), GREEN_COLOR]);
  });
  out.push([shippedTextOf(w, input.answers), LEFT, 336, RED_COLOR], [ruleTextOf(w, input.answers), LEFT, 354, GREEN_COLOR], [totalsTextOf(input), LEFT, 372, INK_COLOR],
    [practiceTextOf(w), LEFT, 390, AMBER_COLOR], ...KEY_TEXTS.map(([text, x]) => [text, x, 441, DIM_COLOR]));
  return out;
};
const away = (value) => 8 * (1 - ease(value));
// Every text of a moment, from its scene, in the order it is drawn: what it says, where, its colour, how solid, how it
// is aligned and its size. The headings and the rows drop into place from 8 px above, a sum or a place drops into its
// row, and a line at the foot rises into place from 8 px below.
const textsAt = (now, replay) => {
  const { data: input, trace: built } = replay;
  const w = workedOut(input);
  const out = [];
  const say = (alpha, text, x, y, color, align = 'left', size = 10.5) => { if (alpha > 0) out.push([text, x, y, color, alpha, align, size]); };
  say(1, TITLE, LEFT, 30, INK_COLOR, 'left', 13);
  const first = now.chunks[0];
  say(first.shown, 'chunk', LEFT + 14, 72 - away(first.shown), DIM_COLOR);
  say(first.shown, 'keyword', 126, 72 - away(first.shown), KEYWORD_COLOR, 'right');
  say(first.shown, 'vector', 182, 72 - away(first.shown), VECTOR_COLOR, 'right');
  say(first.rawKeyword, `as shipped: ${input.weight} of each score as it comes`, 200, 72 - away(first.rawKeyword), AMBER_COLOR);
  say(first.scaledKeywordShown, `with the rule: ${input.weight} of each score from 0 to 1`, 566, 72 - away(first.scaledKeywordShown), GREEN_COLOR);
  now.chunks.forEach((entry, row) => {
    const chunk = built.chunks[row];
    const parts = partsFor(chunk, input.weight);
    const enter = restOf(row) - away(entry.shown);
    say(entry.shown, chunk.name, LEFT + 14, enter, INK_COLOR);
    say(entry.shown, scoreOf(chunk.keyword), 126, enter, chunk.keyword === null ? DIM_COLOR : INK_COLOR, 'right');
    say(entry.shown, scoreOf(chunk.vector), 182, enter, chunk.vector === null ? DIM_COLOR : INK_COLOR, 'right');
    say(entry.shippedSum, chunk.shipped.toFixed(3), 200 + parts.keyword + parts.vector + 6, restOf(row) - away(entry.shippedSum), INK_COLOR);
    const shippedPlace = w.shippedOrder.indexOf(chunk.name) + 1;
    if (shippedPlace <= 3) say(now.shippedPlaceIn[shippedPlace - 1], nth(shippedPlace), 452, restOf(row) - away(now.shippedPlaceIn[shippedPlace - 1]), AMBER_COLOR);
    say(entry.ruleSum, chunk.rule.toFixed(2), 566 + parts.scaledKeyword + parts.scaledVector + 6, restOf(row) - away(entry.ruleSum), INK_COLOR);
    const rulePlace = w.ruleOrder.indexOf(chunk.name) + 1;
    if (rulePlace <= 3) say(now.rulePlaceIn[rulePlace - 1], nth(rulePlace), 822, restOf(row) - away(now.rulePlaceIn[rulePlace - 1]), GREEN_COLOR);
  });
  say(now.shippedLine, shippedTextOf(w, input.answers), LEFT, 336 + away(now.shippedLine), RED_COLOR);
  say(now.ruleLine, ruleTextOf(w, input.answers), LEFT, 354 + away(now.ruleLine), GREEN_COLOR);
  say(now.totalsLine, totalsTextOf(input), LEFT, 372 + away(now.totalsLine), INK_COLOR);
  say(now.practiceLine, practiceTextOf(w), LEFT, 390 + away(now.practiceLine), AMBER_COLOR);
  for (const [text, x] of KEY_TEXTS) say(1, text, x, 441, DIM_COLOR);
  return out;
};
// Every rectangle of a moment but the background, from its scene, in the order it is drawn: the divider growing down
// with the rule, each bar part growing from its left end, and the key.
const rectsAt = (now, replay) => {
  const { data: input, trace: built } = replay;
  const out = [];
  const rect = (alpha, x, y, wide, high, color) => out.push([micro(x), micro(y), micro(wide), micro(high), color, micro(alpha)]);
  const bar = (shown, x, y, width, color) => { if (shown > 0 && width > 0) rect(1, x, y, width * shown, 14, color); };
  const first = now.chunks[0];
  if (first.scaledKeywordShown > 0) rect(first.scaledKeywordShown, 526, 60, 1, (rowTop(7) - 60) * ease(first.scaledKeywordShown), GRID_COLOR);
  now.chunks.forEach((entry, row) => {
    const parts = partsFor(built.chunks[row], input.weight);
    bar(entry.rawKeyword, 200, rowTop(row), parts.keyword, KEYWORD_COLOR);
    bar(entry.rawVector, 200 + parts.keyword, rowTop(row), parts.vector, VECTOR_COLOR);
    bar(entry.scaledKeywordShown, 566, rowTop(row), parts.scaledKeyword, KEYWORD_COLOR);
    bar(entry.scaledVectorShown, 566 + parts.scaledKeyword, rowTop(row), parts.scaledVector, VECTOR_COLOR);
  });
  rect(1, LEFT, 432, 22, 10, KEYWORD_COLOR);
  rect(1, LEFT + 250, 432, 22, 10, VECTOR_COLOR);
  return out;
};
// The box a ring closes on, written here again: a row's name and scores; a score, a name, a sum or a place with 4 px
// each side; or a bar part with 3 px round it.
const ringBoxOf = (ring, replay) => {
  const chunk = replay.trace.chunks[ring.row];
  const parts = partsFor(chunk, replay.data.weight);
  const top = rowTop(ring.row);
  const around = (left, text) => [left - 4, top, letters(text) + 8, 16];
  const w = workedOut(replay.data);
  return {
    row: [LEFT + 10, top, 186 - LEFT - 10, 16],
    keyword: around(126 - letters(scoreOf(chunk.keyword)), scoreOf(chunk.keyword)),
    vector: around(182 - letters(scoreOf(chunk.vector)), scoreOf(chunk.vector)),
    name: around(LEFT + 14, chunk.name),
    shippedSum: around(200 + parts.keyword + parts.vector + 6, chunk.shipped.toFixed(3)),
    ruleSum: around(566 + parts.scaledKeyword + parts.scaledVector + 6, chunk.rule.toFixed(2)),
    shippedPlace: around(452, nth(w.shippedOrder.indexOf(chunk.name) + 1)),
    rulePlace: around(822, nth(w.ruleOrder.indexOf(chunk.name) + 1)),
    sliver: [200 + parts.keyword - 3, top - 3, parts.vector + 6, 20],
    ruleVector: [566 + parts.scaledKeyword - 3, top - 3, parts.scaledVector + 6, 20],
  }[ring.target];
};
// Every path of a moment, in the order it is drawn: the dot of each answering chunk growing in, the dot of the key, and
// each ring that has started to close and not yet faded, from 6 px out, in its colour.
const pathsAt = (now, replay) => {
  const { data: input, trace: built } = replay;
  const out = [];
  const path = (kind, box, color, alpha) => out.push([kind, ...box.map(micro), color, micro(alpha)]);
  built.chunks.forEach((chunk, row) => {
    if (!input.answers.includes(chunk.name) || now.answersShown <= 0) return;
    const r = 3.5 * ease(now.answersShown);
    path('fill', [LEFT + 4 - r, rowTop(row) + 7 - r, LEFT + 4 + r, rowTop(row) + 7 + r], INK_COLOR, now.answersShown);
  });
  path('fill', [LEFT + 500 - 3.5, 437 - 3.5, LEFT + 500 + 3.5, 437 + 3.5], INK_COLOR, 1);
  for (const ring of now.rings) {
    if (ring.close <= 0 || ring.gone >= 1) continue;
    const [x, y, wide, high] = ringBoxOf(ring, replay);
    const out6 = 6 * (1 - ease(ring.close));
    path('stroke', [x - out6, y - out6, (x - out6) + (wide + 2 * out6), (y - out6) + (high + 2 * out6)], RING_COLORS[ring.color], 1 - ring.gone);
  }
  return out;
};
const byTexts = (a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] - b[1] || a[2] - b[2]);
const sameTexts = (drawn, wanted, what) => {
  const got = drawn.map((item) => [item.text, item.x, item.y, item.color, item.alpha]).sort(byTexts);
  const want = wanted.map((item) => [...item, 1]).sort(byTexts);
  assert.deepEqual(got.map(([text, , , color, alpha]) => [text, color, alpha]), want.map(([text, , , color, alpha]) => [text, color, alpha]), `${what}: the texts, their colours, how solid`);
  got.forEach(([text, x, y], index) => assert.ok(close(x, want[index][1]) && close(y, want[index][2]), `${what}: "${text}" stands at ${want[index][1]}, ${want[index][2]}`));
};
const fontSize = (font) => Number(/([0-9.]+)px/.exec(font)[1]);
// A text's box as the audits measure it: 0.6 em a character, from 0.78 of its size above the baseline to 0.22 below.
const textBox = (item) => {
  const across = item.text.length * 0.6 * fontSize(item.font);
  const left = item.align === 'center' ? item.x - across / 2 : (item.align === 'right' ? item.x - across : item.x);
  return { text: item.text, x: item.x, y: item.y, left, right: left + across, top: item.y - 0.78 * fontSize(item.font), bottom: item.y + 0.22 * fontSize(item.font) };
};
const clear = (a, b) => a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top;
const onCanvas = (box) => box.left >= 0 && box.right <= W && box.top >= 0 && box.bottom <= H;
// The marks of a frame as boxes: every bar part, the divider, the marks of the key and every dot, but the background;
// and apart from those every ring, with the width of its line.
const marksOf = (drawn) => [
  ...drawn.rects.filter((rect) => rect.color !== BG_COLOR && rect.alpha > 0 && rect.w > 0 && rect.h > 0)
    .map((rect) => ({ what: `a mark at ${rect.x}, ${rect.y}`, left: rect.x, right: rect.x + rect.w, top: rect.y, bottom: rect.y + rect.h })),
  ...drawn.paths.filter((item) => item.kind === 'fill' && item.alpha > 0).map((item) => ({ what: `a dot at ${item.box[0]}, ${item.box[1]}`, left: item.box[0], right: item.box[2], top: item.box[1], bottom: item.box[3] })),
];
const ringsOf = (drawn) => drawn.paths.filter((item) => item.kind === 'stroke' && item.alpha > 0)
  .map((item) => ({ what: `a ring at ${item.box[0]}, ${item.box[1]}`, left: item.box[0] - 0.75, right: item.box[2] + 0.75, top: item.box[1] - 0.75, bottom: item.box[3] + 0.75 }));
// At the moments given, every text, mark and ring keeps on the canvas, every text within 872 px, and no two texts touch,
// nor a text a mark. That holds where the figure rests, at the end of each step. In motion a row drops into place from
// 8 px above, and a sum or a place drops into its row; so at every moment only the texts that stand where the finished
// picture has them are held apart (settled).
const keepsApart = (replay, what, moments, { settled = false } = {}) => {
  const places = new Set(finishedTextsFor(replay).map(([text, x, y]) => `${text}|${micro(x)}|${micro(y)}`));
  for (const moment of moments) {
    const drawn = drawnFor(replay, moment);
    const boxes = drawn.texts.filter((item) => item.alpha > 0).map(textBox);
    const marks = marksOf(drawn);
    for (const box of [...boxes, ...marks, ...ringsOf(drawn)]) if (!onCanvas(box)) assert.fail(`${what} at ${moment.toFixed(2)}: ${box.text ?? box.what} on the canvas`);
    for (const box of boxes) if (box.right > RIGHT + 1e-9) assert.fail(`${what} at ${moment.toFixed(2)}: "${box.text}" ends at ${box.right}, past ${RIGHT}`);
    const held = settled ? boxes.filter((box) => places.has(`${box.text}|${micro(box.x)}|${micro(box.y)}`)) : boxes;
    held.forEach((one, index) => held.slice(index + 1).forEach((other) => { if (!clear(one, other)) assert.fail(`${what} at ${moment.toFixed(2)}: "${one.text}" and "${other.text}" touch`); }));
    if (settled) continue;
    for (const box of boxes) for (const mark of marks) if (!clear(box, mark)) assert.fail(`${what} at ${moment.toFixed(2)}: "${box.text}" keeps clear of ${mark.what}`);
  }
};
const everyTenth = (replay) => Array.from({ length: Math.floor(replay.timeline.duration * 10) + 1 }, (_, step) => Math.min(step / 10, replay.timeline.duration));
const stepEnds = (replay) => replay.timeline.beats.map((beat) => beat.start + beat.duration - 1e-6);
// Every frame, every 0.1 s, as the list of what drawScene does to the canvas, numbers to six decimals: its digest.
const digestOf = (replay) => {
  const hash = createHash('sha256');
  for (let t = 0; t <= replay.timeline.duration + 1e-9; t += 0.1) {
    const calls = [];
    const state = {};
    const ctx = new Proxy({}, {
      get: (target, name) => (name === 'canvas' ? { width: W, height: H }
        : (Object.hasOwn(state, name) ? state[name] : (...args) => { calls.push(`${String(name)}(${args.map((x) => (typeof x === 'number' ? x.toFixed(6) : JSON.stringify(x))).join(',')})`); })),
      set: (target, name, value) => { state[name] = value; calls.push(`${String(name)}=${JSON.stringify(value)}`); return true; },
    });
    drawScene(ctx, replay.at(t));
    hash.update(`${calls.join(';')}\n`);
  }
  return hash.digest('hex');
};
// The order of the steps at every sampled moment, as the lesson's own search is held to it above: a row before its
// bars, from the top row down, the keyword parts before the similarity slivers, both parts before their sum, the places
// as shipped before the dots, those before the red line, what shipped before the rule, the two scales before their
// sums, those before the places, and each line after the one above it; and at the end of each step what that step has
// shown.
const orderHolds = (replay) => {
  const { label, timeline: laid } = replay;
  for (let t = 0; t <= laid.duration + 1e-9; t += 0.05) {
    const now = replay.at(t);
    const where = `${label} at ${t.toFixed(2)}`;
    for (const name of ['shown', 'rawKeyword', 'rawVector', 'scaledKeywordShown', 'scaledVectorShown']) {
      for (let row = 1; row < now.chunks.length; row += 1) assert.ok(now.chunks[row - 1][name] >= now.chunks[row][name], `${name} from the top row down, ${where}`);
    }
    const first = now.chunks[0];
    const last = now.chunks.at(-1);
    if (first.rawKeyword > 0) assert.equal(last.shown, 1, `every row is on show before a bar, ${where}`);
    if (first.rawVector > 0) assert.equal(last.rawKeyword, 1, `the keyword parts come before the slivers, ${where}`);
    if (first.shippedSum > 0) assert.equal(last.rawVector, 1, `a sum is written when both its parts are drawn, ${where}`);
    if (now.shippedPlaces > 0) assert.equal(first.shippedSum, 1, where);
    if (now.answersShown > 0) assert.equal(now.shippedPlaces, 1, where);
    if (now.shippedLine > 0) assert.equal(now.answersShown, 1, where);
    if (first.scaledKeywordShown > 0) assert.equal(now.shippedLine, 1, `the rule comes after what shipped, ${where}`);
    if (first.scaledVectorShown > 0) assert.equal(last.scaledKeywordShown, 1, where);
    if (first.ruleSum > 0) assert.equal(last.scaledVectorShown, 1, where);
    if (now.rulePlaces > 0) assert.equal(first.ruleSum, 1, where);
    if (now.ruleLine > 0) assert.equal(now.rulePlaces, 1, where);
    if (now.totalsLine > 0) assert.equal(now.ruleLine, 1, where);
    if (now.practiceLine > 0) assert.equal(now.totalsLine, 1, where);
  }
  const shipped = replay.at(beatIn(replay, 'shippedTop').start + 4.2);
  assert.deepEqual([shipped.shippedPlaces, shipped.shippedLine, shipped.chunks[0].scaledKeywordShown], [1, 1, 0], `${label}: the first three as shipped have a step to themselves`);
  const some = (values) => (values.every((value) => value === 1) ? 'all' : (values.every((value) => value === 0) ? 'none' : 'some'));
  assert.deepEqual(laid.beats.map((beat) => {
    const now = replay.at(beat.start + beat.duration - 1e-6);
    const of = (name) => some(now.chunks.map((chunk) => chunk[name]));
    return [of('shown'), of('rawKeyword'), of('rawVector'), of('shippedSum'), now.shippedPlaces, now.answersShown, now.shippedLine, of('scaledKeywordShown'), of('scaledVectorShown'), of('ruleSum'),
      now.rulePlaces, now.ruleLine, now.totalsLine, now.practiceLine];
  }), [
    ['all', 'none', 'none', 'none', 0, 0, 0, 'none', 'none', 'none', 0, 0, 0, 0],
    ['all', 'all', 'all', 'all', 0, 0, 0, 'none', 'none', 'none', 0, 0, 0, 0],
    ['all', 'all', 'all', 'all', 1, 1, 1, 'none', 'none', 'none', 0, 0, 0, 0],
    ['all', 'all', 'all', 'all', 1, 1, 1, 'all', 'none', 'none', 0, 0, 0, 0],
    ['all', 'all', 'all', 'all', 1, 1, 1, 'all', 'all', 'all', 0, 0, 0, 0],
    ['all', 'all', 'all', 'all', 1, 1, 1, 'all', 'all', 'all', 1, 1, 0, 0],
    ['all', 'all', 'all', 'all', 1, 1, 1, 'all', 'all', 'all', 1, 1, 1, 0],
    ['all', 'all', 'all', 'all', 1, 1, 1, 'all', 'all', 'all', 1, 1, 1, 1],
  ], `${label}: what each step has shown at its end`);
};
// The frames of a step of a replay every 0.02 s, recorded as the lesson's own are above (six pixels a character).
const drawnOf = (replay, seconds) => {
  const out = motionRecorder(W, H);
  const ctx = new Proxy(out.ctx, { get: (target, key) => (key === 'measureText' ? measureCtx.measureText : target[key]), set: (target, key, value) => { target[key] = value; return true; } });
  const now = replay.at(seconds);
  drawScene(ctx, now);
  return { ...out, scene: now };
};
const framesFor = (replay, kind) => { const beat = beatIn(replay, kind); const out = []; for (let t = beat.start; t < beat.start + beat.duration - 1e-6; t += 0.02) out.push([t, drawnOf(replay, t)]); return out; };
// The places of one set of three drop in one after another at their rows; gives when each was first seen.
const placesFor = (replay, frames, order, x, color) => {
  const names = replay.trace.chunks.map((chunk) => chunk.name);
  const firsts = order.slice(0, 3).map((name, k) => {
    const rest = restOf(names.indexOf(name));
    const seen = frames.map(([t, drawn]) => [t, drawn.texts.find((item) => item.text === nth(k + 1) && item.color === color && within(item.x, x) && item.alpha > 0 && Math.abs(item.y - rest) <= DROP + 1)]).filter(([, item]) => item);
    comesIn(seen.map(([, item]) => item.y), rest, `${replay.label}: the place of ${name}`);
    return seen[0][0];
  });
  rising(firsts, `${replay.label}: one place after another`);
  assert.equal(distinct(firsts), 3, `${replay.label}: one place after another`);
  return firsts;
};
// The motion, as the lesson's own figure is held to it above: the headings and each row drop into place, one row after
// another, and a white ring closes on each chunk in both lists; as shipped the parts and the slivers grow to their
// shares, rings mark the highest keyword score and the highest similarity, and the sums drop in; the amber places drop
// in one after another, the dots of the answering chunks grow, the red line rises in, and rings mark the answer among
// the three and each one left out; with the rule the divider grows down, rings mark the two ends of the keyword scale
// and then of the vector scale while the parts grow, the sums drop in under a green ring on the best, the green places
// drop in and green rings close on the answering chunks among them; the totals ring the widest sliver and its part on
// one scale; the practice rings the names of its first three; and every step ends on its own picture.
const motionHolds = (replay) => {
  const { label, trace: built, data: input } = replay;
  const w = workedOut(input);
  const names = built.chunks.map((chunk) => chunk.name);
  const rowOfName = (name) => names.indexOf(name);
  const both = built.chunks.filter((chunk) => chunk.keyword !== null && chunk.vector !== null).map((chunk) => chunk.name);
  const inRow = (item, row) => Math.abs(item.y - restOf(row)) <= DROP + 1e-9;
  const grows = (frames, x, row, width, color, what) => {
    if (width <= 0) return;
    const widths = frames.map(([, drawn]) => drawn.rects.find((rect) => rect.color === color && within(rect.x, x) && within(rect.y, rowTop(row)))).filter(Boolean).map((rect) => rect.w);
    rising(widths, `${label}: ${what}`);
    assert.ok(distinct(widths) >= 5 && within(widths.at(-1), width, 1e-9), `${label}: ${what} grows to its share`);
  };
  let frames = framesFor(replay, 'intro');
  comesIn(ys(frames, (item) => item.text === 'chunk' && within(item.x, LEFT + 14)), 72, `${label}: the heading`);
  const firsts = names.map((name, row) => {
    const seen = frames.map(([t, drawn]) => [t, drawn, drawn.texts.find((item) => item.text === name && within(item.x, LEFT + 14) && item.alpha > 0)]).filter(([, , item]) => item);
    comesIn(seen.map(([, , item]) => item.y), restOf(row), `${label}: the row of ${name}`);
    for (const [, drawn, item] of seen) {
      assert.ok(drawn.texts.some((other) => within(other.x, 126) && within(other.y, item.y, 1e-9)), `${label}: the keyword score of ${name} moves with its row`);
      assert.ok(drawn.texts.some((other) => within(other.x, 182) && within(other.y, item.y, 1e-9)), `${label}: the similarity of ${name} moves with its row`);
    }
    return seen[0][0];
  });
  rising(firsts, `${label}: one row after another`);
  assert.equal(distinct(firsts), names.length, label);
  const white = both.map((name) => closing(frames, { target: 'row', row: rowOfName(name) }, COLOR.ink, `${label}: the row of ${name}`));
  rising(white, `${label}: one ring after another`);
  assert.ok(distinct(white) === both.length && white[0] > Math.max(...firsts), `${label}: one ring after another, once every row is in`);

  frames = framesFor(replay, 'raw');
  comesIn(ys(frames, (item) => item.text === `as shipped: ${input.weight} of each score as it comes` && within(item.x, 200)), 72, `${label}: the heading as shipped`);
  built.chunks.forEach((chunk, row) => {
    const parts = partsFor(chunk, input.weight);
    grows(frames, 200, row, parts.keyword, KEYWORD_COLOR, `the keyword part of ${chunk.name}`);
    grows(frames, 200 + parts.keyword, row, parts.vector, VECTOR_COLOR, `the similarity sliver of ${chunk.name}`);
    comesIn(ys(frames, (item) => item.text === chunk.shipped.toFixed(3) && within(item.x, 200 + parts.keyword + parts.vector + 6) && inRow(item, row)), restOf(row), `${label}: the sum of ${chunk.name}`);
  });
  const highest = closing(frames, { target: 'keyword', row: rowOfName(w.keywordOrder[0]) }, COLOR.keyword, `${label}: the highest keyword score`);
  const likest = closing(frames, { target: 'vector', row: rowOfName(w.vectorOrder[0]) }, COLOR.vector, `${label}: the highest similarity`);
  assert.ok(highest < likest, `${label}: the keyword score first, then the similarity`);

  frames = framesFor(replay, 'shippedTop');
  const shippedFirsts = placesFor(replay, frames, w.shippedOrder, SHIPPED_PLACE_X, AMBER_COLOR);
  for (const name of input.answers) {
    const radii = frames.map(([, drawn]) => drawn.paths.find((item) => item.kind === 'fill' && item.color === INK_COLOR && within((item.box[0] + item.box[2]) / 2, LEFT + 4)
      && within((item.box[1] + item.box[3]) / 2, rowTop(rowOfName(name)) + 7))).filter(Boolean).map((item) => (item.box[2] - item.box[0]) / 2);
    rising(radii, `${label}: the dot of ${name}`);
    assert.ok(distinct(radii) >= 5 && within(radii.at(-1), 3.5, 1e-9), `${label}: the dot of ${name} grows to its size`);
  }
  comesIn(ys(frames, (item) => item.text === shippedTextOf(w, input.answers) && within(item.x, LEFT)), 336, `${label}: the line as shipped`, true);
  const among = input.answers.filter((name) => w.shippedOrder.slice(0, 3).includes(name));
  const left = input.answers.filter((name) => !among.includes(name));
  const amber = among.map((name) => closing(frames, { target: 'shippedPlace', row: rowOfName(name) }, COLOR.amber, `${label}: the place of ${name}`));
  const red = left.map((name) => closing(frames, { target: 'shippedSum', row: rowOfName(name) }, COLOR.red, `${label}: the sum of ${name}, left out`));
  assert.ok(Math.max(...shippedFirsts) < Math.min(...amber) && Math.max(...amber) < Math.min(...red), `${label}: the places, then the answer among them, then those left out`);

  frames = framesFor(replay, 'scale');
  comesIn(ys(frames, (item) => item.text === `with the rule: ${input.weight} of each score from 0 to 1` && within(item.x, 566)), 72, `${label}: the heading with the rule`);
  const heights = frames.map(([, drawn]) => drawn.rects.find((rect) => rect.color === GRID_COLOR && within(rect.x, 526) && within(rect.y, 60))).filter(Boolean).map((rect) => rect.h);
  rising(heights, `${label}: the divider`);
  assert.ok(distinct(heights) >= 5 && within(heights.at(-1), rowTop(7) - 60, 1e-9), `${label}: the divider grows down to the last row`);
  const high = closing(frames, { target: 'keyword', row: rowOfName(w.keywordOrder[0]) }, COLOR.keyword, `${label}: the highest keyword score`);
  const low = closing(frames, { target: 'keyword', row: rowOfName(w.keywordOrder.at(-1)) }, COLOR.keyword, `${label}: the lowest keyword score`);
  assert.ok(high < low, `${label}: the highest, then the lowest`);
  built.chunks.forEach((chunk, row) => grows(frames, 566, row, partsFor(chunk, input.weight).scaledKeyword, KEYWORD_COLOR, `the keyword part of ${chunk.name} on its scale`));
  assert.ok(within(partsFor(built.chunks[rowOfName(w.keywordOrder[0])], input.weight).scaledKeyword, input.weight * 200, 1e-9), `${label}: the highest has the full weight`);
  assert.ok(frames.every(([, drawn]) => !drawn.rects.some((rect) => rect.color === KEYWORD_COLOR && within(rect.x, 566) && within(rect.y, rowTop(rowOfName(w.keywordOrder.at(-1)))))),
    `${label}: the lowest has no keyword part on its scale`);

  frames = framesFor(replay, 'add');
  const likeliest = closing(frames, { target: 'vector', row: rowOfName(w.vectorOrder[0]) }, COLOR.vector, `${label}: the highest similarity`);
  const unlikeliest = closing(frames, { target: 'vector', row: rowOfName(w.vectorOrder.at(-1)) }, COLOR.vector, `${label}: the lowest similarity`);
  assert.ok(likeliest < unlikeliest, `${label}: the highest, then the lowest`);
  built.chunks.forEach((chunk, row) => {
    const parts = partsFor(chunk, input.weight);
    grows(frames, 566 + parts.scaledKeyword, row, parts.scaledVector, VECTOR_COLOR, `the vector part of ${chunk.name} on its scale`);
    comesIn(ys(frames, (item) => item.text === chunk.rule.toFixed(2) && within(item.x, 566 + parts.scaledKeyword + parts.scaledVector + 6) && inRow(item, row)), restOf(row), `${label}: the sum of ${chunk.name} with the rule`);
  });
  const best = closing(frames, { target: 'ruleSum', row: rowOfName(w.ruleOrder[0]) }, COLOR.green, `${label}: the sum of ${w.ruleOrder[0]}, the best of all`);
  assert.ok(unlikeliest < best, `${label}: the ends of the scale, then the best sum`);

  frames = framesFor(replay, 'ruleTop');
  const ruleFirsts = placesFor(replay, frames, w.ruleOrder, RULE_PLACE_X, GREEN_COLOR);
  comesIn(ys(frames, (item) => item.text === ruleTextOf(w, input.answers) && within(item.x, LEFT)), 354, `${label}: the line with the rule`, true);
  const answering = w.ruleOrder.slice(0, 3).filter((name) => input.answers.includes(name));
  const green = answering.map((name) => closing(frames, { target: 'rulePlace', row: rowOfName(name) }, COLOR.green, `${label}: the place of ${name}`));
  rising(green, `${label}: one after another`);
  assert.ok(distinct(green) === answering.length && Math.max(...ruleFirsts) < green[0], `${label}: the places, then the answering chunks among them`);

  frames = framesFor(replay, 'totals');
  comesIn(ys(frames, (item) => item.text === totalsTextOf(input) && within(item.x, LEFT)), 372, `${label}: the totals line`, true);
  const sliver = closing(frames, { target: 'sliver', row: rowOfName(w.vectorOrder[0]) }, COLOR.vector, `${label}: the widest sliver as shipped`);
  const part = closing(frames, { target: 'ruleVector', row: rowOfName(w.vectorOrder[0]) }, COLOR.vector, `${label}: its part on one scale`);
  assert.ok(sliver < part, `${label}: as shipped, then on one scale`);

  frames = framesFor(replay, 'practice');
  comesIn(ys(frames, (item) => item.text === practiceTextOf(w) && within(item.x, LEFT)), 390, `${label}: the practice line`, true);
  const practiced = w.practice.order.slice(0, 3).map((name) => closing(frames, { target: 'name', row: rowOfName(name) }, COLOR.amber, `${label}: the name ${name}`));
  rising(practiced, `${label}: in their order`);
  assert.equal(distinct(practiced), 3, label);

  const rests = [30, 72, 336, 354, 372, 390, 441, ...names.map((name, row) => restOf(row))];
  for (const beat of replay.timeline.beats) {
    const drawn = drawnOf(replay, beat.start + beat.duration - 1e-6);
    assert.equal(drawn.paths.filter((item) => item.kind === 'stroke' && item.alpha > 0).length, 0, `${label}: no ring at the end of ${beat.kind}`);
    for (const item of drawn.texts) assert.ok(rests.some((y) => within(item.y, y, 1e-9)), `${label}: "${item.text}" in place at the end of ${beat.kind}`);
    for (const rect of drawn.rects.filter((item) => item.h === 14)) {
      const row = names.findIndex((name, index) => within(rect.y, rowTop(index), 1e-9));
      assert.ok(row >= 0, `${label}: a bar on a row at the end of ${beat.kind}`);
      const parts = partsFor(built.chunks[row], input.weight);
      const whole = [[200, parts.keyword], [200 + parts.keyword, parts.vector], [566, parts.scaledKeyword], [566 + parts.scaledKeyword, parts.scaledVector]];
      assert.ok(whole.some(([x, wide]) => within(rect.x, x, 1e-9) && within(rect.w, wide, 1e-9)), `${label}: a bar of ${names[row]} at its full part at the end of ${beat.kind}`);
    }
    for (const dot of drawn.paths.filter((item) => item.kind === 'fill')) assert.ok(within(dot.box[2] - dot.box[0], 7, 1e-9), `${label}: a whole dot at the end of ${beat.kind}`);
    const divider = drawn.rects.find((rect) => rect.color === GRID_COLOR);
    if (divider) assert.ok(within(divider.h, rowTop(7) - 60, 1e-9), `${label}: the divider is full at the end of ${beat.kind}`);
  }
};
// The pace of the figure, which no input changes, written out again from the published steps: a row drops in 0.3 s
// after the one above it, from 0.4 s into the first step, in 0.3 s; as shipped a keyword part grows 0.12 s after the
// one above it, from 0.4 s, and a sliver from 2 s, each in 0.6 s, and the sums drop in at 3.4 s, in 0.4 s; the places
// as shipped drop in from half a second into their step, 0.2 s apart, in 0.4 s, the dots grow at 1.8 s and the red line
// rises at 2.6 s, each in half a second; with the rule a keyword part grows 0.12 s after the one above it, from 0.6 s,
// a vector part from half a second into the next step, and the sums drop in at 2 s; the green places as the amber ones,
// the green line at 1.8 s, and the totals and the practice lines half a second into their steps. A ring closes in 0.3 s
// and fades in 0.4 s: white on each chunk in both lists 0.2 s apart from 2.7 s, fading at 3.6; as shipped on the
// highest keyword score at 1 s and on the highest similarity at 2.4, fading 0.8 s later, then amber on the answer among
// the three at 2 s and red on each one left out at 2.7, fading at 3.6; with the rule on the highest keyword score at 1 s
// and the lowest at 1.3, fading at 2.6, on the highest similarity at 0.8 s and the lowest at 1.1, fading at 2, and green
// on the best sum at 2.6, fading at 3.4; green on each answering chunk among the first three with the rule 0.2 s apart
// from 2.3 s, fading at 3.4; on the widest sliver at 1.2 s and its part on one scale at 1.6, fading at 2.8; and amber on
// the names of the practice's first three 0.2 s apart from 1.2 s, fading at 2.6. The rule is checked on the lesson's
// own search first.
const pacedOf = (replay, moment) => {
  const { timeline: laid, data: input } = replay;
  const w = workedOut(input);
  const names = w.chunks.map((chunk) => chunk.name);
  const t = Math.max(0, Math.min(moment, laid.duration));
  let index = laid.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (index < 0) index = laid.beats.length - 1;
  const local = t - laid.beats[index].start;
  const kind = KINDS[index];
  const step = (name, from, duration) => { const at = KINDS.indexOf(name); return index > at ? 1 : (index === at ? ramp(local, from, duration) : 0); };
  const rings = [];
  const ring = (target, name, color, from, goneAt) => rings.push({ target, row: names.indexOf(name), color, close: ramp(local, from, 0.3), gone: ramp(local, goneAt, 0.4) });
  const among = input.answers.filter((name) => w.shippedOrder.slice(0, 3).includes(name));
  if (kind === 'intro') w.chunks.filter((chunk) => chunk.keyword !== null && chunk.vector !== null).forEach((chunk, k) => ring('row', chunk.name, 'ink', 2.7 + k * 0.2, 3.6));
  if (kind === 'raw') { ring('keyword', w.keywordOrder[0], 'keyword', 1.0, 1.8); ring('vector', w.vectorOrder[0], 'vector', 2.4, 3.2); }
  if (kind === 'shippedTop') {
    among.forEach((name) => ring('shippedPlace', name, 'amber', 2.0, 3.6));
    input.answers.filter((name) => !among.includes(name)).forEach((name) => ring('shippedSum', name, 'red', 2.7, 3.6));
  }
  if (kind === 'scale') { ring('keyword', w.keywordOrder[0], 'keyword', 1.0, 2.6); ring('keyword', w.keywordOrder.at(-1), 'keyword', 1.3, 2.6); }
  if (kind === 'add') { ring('vector', w.vectorOrder[0], 'vector', 0.8, 2.0); ring('vector', w.vectorOrder.at(-1), 'vector', 1.1, 2.0); ring('ruleSum', w.ruleOrder[0], 'green', 2.6, 3.4); }
  if (kind === 'ruleTop') w.ruleOrder.slice(0, 3).filter((name) => input.answers.includes(name)).forEach((name, k) => ring('rulePlace', name, 'green', 2.3 + k * 0.2, 3.4));
  if (kind === 'totals') { ring('sliver', w.vectorOrder[0], 'vector', 1.2, 2.8); ring('ruleVector', w.vectorOrder[0], 'vector', 1.6, 2.8); }
  if (kind === 'practice') w.practice.order.slice(0, 3).forEach((name, k) => ring('name', name, 'amber', 1.2 + k * 0.2, 2.6));
  return {
    t, beatIndex: index, beat: kind, caption: captionsFor(input)[index], finished: t >= laid.duration,
    orders: { keyword: w.keywordOrder, shipped: w.shippedOrder, rule: w.ruleOrder }, found: w.found,
    chunks: names.map((name, row) => ({ answers: input.answers.includes(name), shippedPlace: w.shippedOrder.indexOf(name) + 1, rulePlace: w.ruleOrder.indexOf(name) + 1,
      shown: step('intro', 0.4 + row * 0.3, 0.3), rawKeyword: step('raw', 0.4 + row * 0.12, 0.6), rawVector: step('raw', 2.0 + row * 0.12, 0.6), shippedSum: step('raw', 3.4, 0.4),
      scaledKeywordShown: step('scale', 0.6 + row * 0.12, 0.6), scaledVectorShown: step('add', 0.5 + row * 0.12, 0.6), ruleSum: step('add', 2.0, 0.4) })),
    answersShown: step('shippedTop', 1.8, 0.5), shippedPlaces: step('shippedTop', 0.5, 0.5), shippedLine: step('shippedTop', 2.6, 0.5),
    rulePlaces: step('ruleTop', 0.5, 0.5), ruleLine: step('ruleTop', 1.8, 0.5), totalsLine: step('totals', 0.5, 0.5), practiceLine: step('practice', 0.5, 0.5),
    shippedPlaceIn: [0, 1, 2].map((k) => step('shippedTop', 0.5 + k * 0.2, 0.4)), rulePlaceIn: [0, 1, 2].map((k) => step('ruleTop', 0.5 + k * 0.2, 0.4)),
    rings,
  };
};
const sceneValues = (now) => ({
  t: now.t, beatIndex: now.beatIndex, beat: now.beat, caption: now.caption, finished: now.finished, orders: now.orders, found: now.found,
  chunks: now.chunks.map(({ answers, shippedPlace, rulePlace, shown, rawKeyword, rawVector, shippedSum, scaledKeywordShown, scaledVectorShown, ruleSum }) => (
    { answers, shippedPlace, rulePlace, shown, rawKeyword, rawVector, shippedSum, scaledKeywordShown, scaledVectorShown, ruleSum })),
  answersShown: now.answersShown, shippedPlaces: now.shippedPlaces, shippedLine: now.shippedLine, rulePlaces: now.rulePlaces, ruleLine: now.ruleLine,
  totalsLine: now.totalsLine, practiceLine: now.practiceLine, shippedPlaceIn: now.shippedPlaceIn, rulePlaceIn: now.rulePlaceIn,
  rings: now.rings.map(({ target, row, color, close: closed, gone }) => ({ target, row, color, close: closed, gone })),
});
const microAll = (value) => (Array.isArray(value) ? value.map(microAll) : (typeof value === 'number' ? micro(value)
  : (value && typeof value === 'object' ? Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, microAll(inner)])) : value)));

const PUBLISHED = [
  "7 chunks for one question. A keyword search scored 5 of them and a vector search 5: c1, c2 and c3 are in both lists.",
  "As shipped the two scores are added as they come, half and half. The keyword score runs up to 14.2, and the similarity stays under 1.",
  "So the sum is the keyword order, and its first 3 are c1, c2 and c3. Of the chunks that answer the question, c2 and c6, 1 is among them.",
  "With the rule each list is brought to the scale from 0 to 1 first: its lowest score becomes 0, and its highest 1.",
  "Then they are added with the same weight of 0.5. c2 is high in both lists, and c6 is the best of the vector list.",
  "Now the first 3 are c2, c1 and c6, and 2 of the 2 answering chunks are among them.",
  "As shipped the similarity can add 0.415 at most. On one scale each list can add 0.5.",
  "Practice variation: a third list, how lately a chunk was updated, and weights of 0.4, 0.4 and 0.2. The first 3 are then c2, c6 and c1.",
];
const PUBLISHED_TEXTS = [
  ["two scores for seven chunks, added as they come and added on one scale",28,30,"#e9edf6"],
  ["chunk",42,72,"#9aa5bd"],
  ["keyword",126,72,"#8696b8"],
  ["vector",182,72,"#5fd4d0"],
  ["as shipped: 0.5 of each score as it comes",200,72,"#f0b94b"],
  ["with the rule: 0.5 of each score from 0 to 1",566,72,"#62d98a"],
  ["c1",42,107,"#e9edf6"],
  ["14.20",126,107,"#e9edf6"],
  ["0.42",182,107,"#e9edf6"],
  ["7.310",396.06,107,"#e9edf6"],
  ["1st",452,107,"#f0b94b"],
  ["0.52",676.65,107,"#e9edf6"],
  ["2nd",822,107,"#62d98a"],
  ["c2",42,137,"#e9edf6"],
  ["11.80",126,137,"#e9edf6"],
  ["0.79",182,137,"#e9edf6"],
  ["6.295",369.67,137,"#e9edf6"],
  ["2nd",452,137,"#f0b94b"],
  ["0.85",741.27,137,"#e9edf6"],
  ["1st",822,137,"#62d98a"],
  ["c3",42,167,"#e9edf6"],
  ["9.50",126,167,"#e9edf6"],
  ["0.40",182,167,"#e9edf6"],
  ["4.950",334.7,167,"#e9edf6"],
  ["3rd",452,167,"#f0b94b"],
  ["0.29",630.04,167,"#e9edf6"],
  ["c4",42,197,"#e9edf6"],
  ["7.10",126,197,"#e9edf6"],
  ["-",182,197,"#9aa5bd"],
  ["3.550",298.3,197,"#e9edf6"],
  ["0.18",608.61,197,"#e9edf6"],
  ["c5",42,227,"#e9edf6"],
  ["3.00",126,227,"#e9edf6"],
  ["-",182,227,"#9aa5bd"],
  ["1.500",245,227,"#e9edf6"],
  ["0.00",572,227,"#e9edf6"],
  ["c6",42,257,"#e9edf6"],
  ["-",126,257,"#9aa5bd"],
  ["0.83",182,257,"#e9edf6"],
  ["0.415",216.79,257,"#e9edf6"],
  ["0.50",672,257,"#e9edf6"],
  ["3rd",822,257,"#62d98a"],
  ["c7",42,287,"#e9edf6"],
  ["-",126,287,"#9aa5bd"],
  ["0.71",182,287,"#e9edf6"],
  ["0.355",215.23,287,"#e9edf6"],
  ["0.36",644.09,287,"#e9edf6"],
  ["as shipped the first 3 are c1 c2 c3, which is the keyword order: 1 of 2 answering chunks, and c6 is 6th of 7",28,336,"#e2606c"],
  ["with the rule the first 3 are c2 c1 c6: 2 of 2 answering chunks",28,354,"#62d98a"],
  ["as shipped the similarity adds 0.415 at most; on one scale each list adds up to 0.5",28,372,"#e9edf6"],
  ["practice: with a third list and the weights 0.4 0.4 0.2, the first 3 are c2 c6 c1",28,390,"#f0b94b"],
  ["the part of the keyword score",58,441,"#9aa5bd"],
  ["the part of the vector score",308,441,"#9aa5bd"],
  ["a chunk that answers the question",540,441,"#9aa5bd"],
];
const PUBLISHED_DIGEST = 'c728f71bd300ad363b6cbac1c65061d4bf17d8c17a7496156e08a743a365ff16';
const FURTHER_CAPTIONS = [
  [
    "7 chunks for one question. A keyword search scored 5 of them and a vector search 4: r11 and r14 are in both lists.",
    "As shipped the two scores are added as they come, half and half. The keyword score runs up to 11.6, and the similarity stays under 1.",
    "So the sum is the keyword order, and its first 3 are r11, r12 and r13. Of the chunks that answer the question, r11, r16 and r17, 1 is among them.",
    "With the rule each list is brought to the scale from 0 to 1 first: its lowest score becomes 0, and its highest 1.",
    "Then they are added with the same weight of 0.5. r11 is high in both lists, and r16 is the best of the vector list.",
    "Now the first 3 are r11, r16 and r12, and 2 of the 3 answering chunks are among them.",
    "As shipped the similarity can add 0.430 at most. On one scale each list can add 0.5.",
    "Practice variation: a third list, how lately a chunk was updated, and weights of 0.35, 0.4 and 0.25. The first 3 are then r11, r16 and r17.",
  ],
  [
    "7 chunks for one question. A keyword search scored 6 of them and a vector search 5: hr201, hr202, hr203 and hr205 are in both lists.",
    "As shipped the two scores are added as they come, half and half. The keyword score runs up to 14.8, and the similarity stays under 1.",
    "So the sum is the keyword order, and its first 3 are hr201, hr202 and hr203. Of the chunks that answer the question, hr203 and hr205, 1 is among them.",
    "With the rule each list is brought to the scale from 0 to 1 first: its lowest score becomes 0, and its highest 1.",
    "Then they are added with the same weight of 0.5. hr203 is high in both lists, and hr207 is the best of the vector list.",
    "Now the first 3 are hr203, hr205 and hr201, and 2 of the 2 answering chunks are among them.",
    "As shipped the similarity can add 0.465 at most. On one scale each list can add 0.5.",
    "Practice variation: a third list, how lately a chunk was updated, and weights of 0.3, 0.5 and 0.2. The first 3 are then hr205, hr203 and hr207.",
  ],
];
test('the further inputs replay what the Python solution traces, worked out again apart from the model', () => {
  assert.equal(ALTERNATES.length, 2);
  for (const replay of [lessonReplay, ...further()]) {
    const { label, data: input } = replay;
    assert.deepEqual(replay.trace, replay.stored, `${label}: the trace is the Python suite's`);
    traceHolds(replay.trace, input, label);
    assert.deepEqual(Object.keys(input), FIELDS, label);
    // The functions the figure runs, as the lesson runs them: as shipped the weighted sum of the two lists as they come,
    // with the rule that of the two lists each on the scale from 0 to 1, and the practice fusedAll of three.
    const { keyword, vector, weight, answers } = input;
    const old = fusedShipped(keyword, vector, weight);
    const now = fused(keyword, vector, weight);
    assert.deepEqual([old, now], [weightedSum(keyword, vector, weight), weightedSum(scaled(keyword), scaled(vector), weight)], label);
    assert.deepEqual(replay.trace.chunks.map((chunk) => [chunk.shipped, chunk.rule]), replay.trace.chunks.map((chunk) => [old[chunk.name], now[chunk.name]]), label);
    assert.deepEqual([replay.trace.shippedOrder, replay.trace.ruleOrder, replay.trace.found], [ranked(old), ranked(now), { shipped: found(ranked(old).slice(0, 3), answers), rule: found(ranked(now).slice(0, 3), answers) }], label);
    assert.deepEqual(replay.trace.practice.order, ranked(fusedAll([keyword, vector, input.practice.recent], input.practice.weights)), label);
    // The rule does not care how a list is scaled: every keyword score ten times, or the similarities in percent, give
    // the same order with the rule; as shipped the similarities in percent decide the first three instead.
    const tenfold = Object.fromEntries(Object.entries(keyword).map(([name, value]) => [name, value * 10]));
    const percent = Object.fromEntries(Object.entries(vector).map(([name, value]) => [name, value * 100]));
    assert.deepEqual([ranked(fused(tenfold, vector, weight)), ranked(fused(keyword, percent, weight))], [replay.trace.ruleOrder, replay.trace.ruleOrder], label);
    assert.notDeepEqual(ranked(fusedShipped(keyword, percent, weight)).slice(0, 3), replay.trace.shippedOrder.slice(0, 3), label);
  }
});

test("the further inputs leave the lesson's own figure exactly as published", () => {
  assert.deepEqual(timeline.beats.map((beat) => beat.caption), PUBLISHED);
  const end = frame(W, H, scene, drawScene, timeline.duration);
  assert.deepEqual(end.texts.map((item) => [item.text, Math.round(item.x * 100) / 100, item.y, item.color]), PUBLISHED_TEXTS);
  assert.equal(digestOf(lessonReplay), PUBLISHED_DIGEST, 'every frame, every 0.1 s, draws what the published model drew');
});

test("each further input is another search than the lesson's, and its captions' claims hold", () => {
  const replays = [lessonReplay, ...further()];
  const bothOf = (built) => built.chunks.filter((chunk) => chunk.keyword !== null && chunk.vector !== null).map((chunk) => chunk.name).join(' ');
  const bestOf = (built) => built.chunks.find((chunk) => chunk.scaledVector === 1).name;
  const features = ({ trace: built }) => [built.question, built.chunks[0].name, bothOf(built), built.answers.join(' '), built.shippedOrder.slice(0, 3).join(' '), built.ruleOrder.slice(0, 3).join(' '),
    built.practice.order.slice(0, 3).join(' '), bestOf(built), Math.max(...built.chunks.map((chunk) => chunk.keyword ?? 0)), built.practice.weights.join(' ')];
  const seen = replays.map(features);
  seen.forEach((one, first) => seen.slice(first + 1).forEach((other, offset) => one.forEach((value, which) => assert.notEqual(value, other[which],
    `${replays[first].label} and ${replays[first + 1 + offset].label} differ in feature ${which}`))));
  for (const replay of replays) claimsHold(replay.data, replay.label);
  // The lesson's search for moving sign-in codes to a new phone, three chunks in both lists; the shop, two of them, and
  // two of its three answering chunks found by the vector search alone; the handbook, four, where the best of the
  // vector list is no answer.
  assert.deepEqual(replays.map(({ trace: built }) => [bothOf(built), built.shippedOrder.slice(0, 3).join(' '), built.found.shipped, built.ruleOrder.slice(0, 3).join(' '), built.found.rule,
    bestOf(built), built.practice.order.slice(0, 3).join(' ')]), [
    ['c1 c2 c3', 'c1 c2 c3', 1, 'c2 c1 c6', 2, 'c6', 'c2 c6 c1'],
    ['r11 r14', 'r11 r12 r13', 1, 'r11 r16 r12', 2, 'r16', 'r11 r16 r17'],
    ['hr201 hr202 hr203 hr205', 'hr201 hr202 hr203', 1, 'hr203 hr205 hr201', 2, 'hr207', 'hr205 hr203 hr207'],
  ]);
});

test('each further input states what was found in its captions, at a reading pace, and keeps the published steps and their lengths', () => {
  further().forEach((replay, index) => {
    const captions = replay.timeline.beats.map((beat) => beat.caption);
    assert.deepEqual(captions, FURTHER_CAPTIONS[index], `${replay.label}: the captions, pinned`);
    assert.deepEqual(captions, captionsFor(replay.data), `${replay.label}: the captions, written from what is worked out`);
    for (const beat of replay.timeline.beats) {
      assert.ok(beat.caption.length / beat.duration <= 60, `${replay.label}, ${beat.kind}: ${(beat.caption.length / beat.duration).toFixed(1)} characters a second`);
      assert.ok(!/[\u2014\u2013]/.test(beat.caption), `${replay.label}: no dashes`);
    }
    assert.deepEqual(replay.timeline.beats.map((beat) => [beat.kind, beat.start, beat.duration]), timeline.beats.map((beat) => [beat.kind, beat.start, beat.duration]), `${replay.label}: the published steps`);
    assert.deepEqual([replay.timeline.duration, replay.timeline.markers], [timeline.duration, timeline.markers], replay.label);
  });
  assert.deepEqual(captionsFor(data), PUBLISHED, "the lesson's own captions, written the same way");
});

test('each further input: a row comes before its bars, the parts before their sum, and what shipped before the rule', () => {
  for (const replay of further()) orderHolds(replay);
});

test('each further input: the bars are the parts of the sums, and the places are those worked out', () => {
  for (const replay of further()) {
    const { label, data: input, trace: built } = replay;
    const w = workedOut(input);
    const end = replay.at(replay.timeline.duration);
    const names = built.chunks.map((chunk) => chunk.name);
    assert.deepEqual(end.chunks.map((chunk) => chunk.name), names, label);
    assert.deepEqual(end.chunks.map((chunk) => [chunk.shippedPlace, chunk.rulePlace]), names.map((name) => [w.shippedOrder.indexOf(name) + 1, w.ruleOrder.indexOf(name) + 1]), label);
    assert.deepEqual(end.chunks.filter((chunk) => chunk.answers).map((chunk) => chunk.name), names.filter((name) => input.answers.includes(name)), label);
    const { ctx, written, filled } = recorder();
    drawScene(ctx, end);
    const bars = (color, x0, x1) => filled.filter((rect) => rect.color === color && rect.height === 14 && rect.x >= x0 && rect.x < x1);
    const rounded = (value) => Math.round(value * 1000) / 1000;
    const keywordBars = bars(KEYWORD_COLOR, 200, 201);
    assert.deepEqual(keywordBars.map((rect) => [rect.y, rounded(rect.width)]), built.chunks.map((chunk, row) => [chunk, row]).filter(([chunk]) => chunk.keyword > 0)
      .map(([chunk, row]) => [rowTop(row), rounded(input.weight * chunk.keyword * 26)]), `${label}: as shipped the keyword part of a bar is its share of the sum`);
    const slivers = bars(VECTOR_COLOR, 200, 526);
    assert.deepEqual(slivers.map((rect) => rect.y).sort((one, other) => one - other), built.chunks.map((chunk, row) => [chunk, row]).filter(([chunk]) => chunk.vector > 0).map(([, row]) => rowTop(row)), label);
    assert.ok(Math.max(...slivers.map((rect) => rect.width)) < Math.min(...keywordBars.map((rect) => rect.width)), `${label}: the widest part of a similarity is narrower than the narrowest part of a keyword score`);
    const ruleKeywordBars = bars(KEYWORD_COLOR, 566, 567);
    assert.deepEqual(ruleKeywordBars.map((rect) => rounded(rect.width)), w.chunks.filter((chunk) => chunk.scaledKeyword !== null && compare(chunk.scaledKeyword, ZERO) > 0)
      .map((chunk) => rounded(input.weight * floatOf(chunk.scaledKeyword) * 200)), `${label}: with the rule the lowest of the keyword list has no keyword part`);
    const places = (color) => written.filter((entry) => entry.color === color && /^\d(st|nd|rd)$/.test(entry.text)).map((entry) => [names[(entry.y - 11 - 96) / 30], entry.text]).sort();
    assert.deepEqual(places(AMBER_COLOR), w.shippedOrder.slice(0, 3).map((name, k) => [name, nth(k + 1)]).sort(), label);
    assert.deepEqual(places(GREEN_COLOR), w.ruleOrder.slice(0, 3).map((name, k) => [name, nth(k + 1)]).sort(), label);
    const sums = written.filter((entry) => /^\d+\.\d{3}$/.test(entry.text) && entry.y < 320).map((entry) => entry.text);
    assert.deepEqual(sums, built.chunks.map((chunk) => chunk.shipped.toFixed(3)), `${label}: the sums that shipped, with three decimals, of the sums traceHolds ties to the exact ones`);
  }
});

test('each further input: the final scene holds both sums, both sets of three, and the practice line', () => {
  for (const replay of further()) {
    const { label, data: input } = replay;
    const w = workedOut(input);
    const end = replay.at(replay.timeline.duration);
    assert.equal(end.finished, true, label);
    assert.deepEqual([end.answersShown, end.shippedPlaces, end.shippedLine, end.rulePlaces, end.ruleLine, end.totalsLine, end.practiceLine], [1, 1, 1, 1, 1, 1, 1], label);
    assert.ok(end.chunks.every((chunk) => chunk.shown === 1 && chunk.rawKeyword === 1 && chunk.rawVector === 1 && chunk.shippedSum === 1 && chunk.scaledKeywordShown === 1 && chunk.scaledVectorShown === 1 && chunk.ruleSum === 1), label);
    assert.deepEqual([end.orders.keyword, end.orders.shipped, end.orders.rule, end.found], [w.keywordOrder, w.shippedOrder, w.ruleOrder, w.found], label);
    assert.deepEqual([end.practice.weights, end.practice.order], [w.practice.weights, w.practice.order], label);
    const drawn = drawnFor(replay, replay.timeline.duration);
    assert.deepEqual(drawn.texts.filter((item) => item.y === 336 || item.y === 390).map((item) => item.text), [shippedLineOf(w.shippedOrder, 3, input.answers, w.found.shipped), practiceLineOf(w.practice.weights, 3, w.practice.order)],
      `${label}: the lines that grow with the names, written by the functions the limits measure`);
  }
});

test('each further input: every sampled moment is consistent, seven rows, values in range, and steps that only add', () => {
  for (const replay of further()) {
    let before = null;
    for (let t = 0; t <= replay.timeline.duration + 1e-9; t += 0.05) {
      const now = replay.at(t);
      assert.ok(now.caption.length > 20, replay.label);
      assert.equal(now.chunks.length, 7, replay.label);
      const values = [now.answersShown, now.shippedPlaces, now.shippedLine, now.rulePlaces, now.ruleLine, now.totalsLine, now.practiceLine, ...now.shippedPlaceIn, ...now.rulePlaceIn,
        ...now.chunks.flatMap((chunk) => [chunk.shown, chunk.rawKeyword, chunk.rawVector, chunk.shippedSum, chunk.scaledKeywordShown, chunk.scaledVectorShown, chunk.ruleSum])];
      for (const value of values) assert.ok(value >= 0 && value <= 1, `${replay.label} at ${t.toFixed(2)}`);
      for (const ring of now.rings) assert.ok(ring.close >= 0 && ring.close <= 1 && ring.gone >= 0 && ring.gone <= 1 && ring.row >= 0 && ring.row < 7, `${replay.label} at ${t.toFixed(2)}: a ring`);
      if (before) values.forEach((value, index) => assert.ok(value >= before[index], `${replay.label}: nothing is taken back at ${t.toFixed(2)}`));
      before = values;
    }
    assert.ok(replay.at(0).chunks.every((chunk) => chunk.shown === 0), replay.label);
    // A moment before the start is the start, and one past the end is the end, as the player asks for both.
    assert.deepEqual(microAll(sceneValues(replay.at(-2))), microAll(sceneValues(replay.at(0))), `${replay.label}: before the start`);
    assert.deepEqual(microAll(sceneValues(replay.at(replay.timeline.duration + 7))), microAll(sceneValues(replay.at(replay.timeline.duration))), `${replay.label}: past the end`);
  }
});

test('each further input: the rows drop into place, the bars grow, the rings close on what the captions name, the places drop in one after another, and the lines rise in', () => {
  for (const replay of further()) motionHolds(replay);
});

test("each further input moves at the lesson's pace: every row, bar, sum, place, line and ring as far at every moment as the published steps put it", () => {
  for (const replay of [lessonReplay, ...further()]) {
    for (let t = 0; t <= replay.timeline.duration + 1e-9; t += 0.05) {
      assert.deepEqual(microAll(sceneValues(replay.at(t))), microAll(pacedOf(replay, t)), `${replay.label} at ${t.toFixed(2)}`);
    }
  }
});

test('each further input: each text is written where its part of the picture stands, as solid as that part, aligned and sized as the lesson writes it', () => {
  for (const replay of [lessonReplay, ...further()]) {
    for (let t = 0; t <= replay.timeline.duration + 1e-9; t += 0.05) {
      const drawn = drawnFor(replay, t).texts.map((item) => [item.text, micro(item.x), micro(item.y), item.color, micro(item.alpha), item.align, fontSize(item.font)]);
      const wanted = textsAt(replay.at(t), replay).map(([text, x, y, color, alpha, align, size]) => [text, micro(x), micro(y), color, micro(alpha), align, size]);
      assert.deepEqual(drawn, wanted, `${replay.label} at ${t.toFixed(2)}`);
    }
  }
});

test('each further input: every bar, dot, ring and mark stands where its part of the picture is, as far on show and as solid', () => {
  for (const replay of [lessonReplay, ...further()]) {
    for (let t = 0; t <= replay.timeline.duration + 1e-9; t += 0.05) {
      const drawn = drawnFor(replay, t);
      const now = replay.at(t);
      const where = `${replay.label} at ${t.toFixed(2)}`;
      assert.deepEqual(drawn.rects[0], { x: 0, y: 0, w: W, h: H, color: BG_COLOR, alpha: 1 }, `${where}: the background first`);
      assert.deepEqual(drawn.rects.slice(1).map((rect) => [micro(rect.x), micro(rect.y), micro(rect.w), micro(rect.h), rect.color, micro(rect.alpha)]), rectsAt(now, replay), `${where}: the rectangles`);
      assert.deepEqual(drawn.paths.map((item) => [item.kind, ...item.box.map(micro), item.color, micro(item.alpha)]), pathsAt(now, replay), `${where}: the dots and the rings`);
      assert.deepEqual(drawn.strokes, [], `${where}: no outlines`);
    }
  }
});

test('each further input ends on the picture its scores give, text by text, and keeps every text and mark on the canvas and apart', () => {
  for (const replay of [lessonReplay, ...further()]) {
    sameTexts(drawnFor(replay, replay.timeline.duration).texts, finishedTextsFor(replay), replay.label);
    keepsApart(replay, replay.label, everyTenth(replay), { settled: true });
    keepsApart(replay, replay.label, [...stepEnds(replay), replay.timeline.duration]);
    assert.ok(drawnFor(replay, replay.timeline.duration).texts.every((item) => /^[\x20-\x7e]*$/.test(item.text)), `${replay.label}: plain letters and digits only`);
  }
});

// Inputs at the edges of the limits: the same list, under the same names, as the Python suite's. Each is the lesson's
// scores, the shop or the handbook with changes, a path and a value each (GONE takes the name away), or
// a whole input. Each is drawn (key null), or refused at the first limit it breaks, with the reason below.
const GONE = '@gone@';
const LIMIT_CASES = [
  {"name": "an input without its answers", "base": "lesson", "changes": [[["answers"], "@gone@"]], "key": "fields"},
  {"name": "an input without its practice", "base": "lesson", "changes": [[["practice"], "@gone@"]], "key": "fields"},
  {"name": "an input with a further field", "base": "lesson", "changes": [[["seed"], 1]], "key": "fields"},
  {"name": "an input that is a list", "base": null, "input": [], "key": "fields"},
  {"name": "an input that is null", "base": null, "input": null, "key": "fields"},
  {"name": "an empty question", "base": "lesson", "changes": [[["question"], ""]], "key": "question"},
  {"name": "a question that is a number", "base": "lesson", "changes": [[["question"], 7]], "key": "question"},
  {"name": "a question that is null", "base": "lesson", "changes": [[["question"], null]], "key": "question"},
  {"name": "a question of one character", "base": "lesson", "changes": [[["question"], "?"]], "key": null},
  {"name": "a question of spaces", "base": "lesson", "changes": [[["question"], "   "]], "key": null},
  {"name": "a question in Spanish", "base": "lesson", "changes": [[["question"], "¿Puedo devolver un regalo sin el recibo?"]], "key": null},
  {"name": "a question that is a lone surrogate", "base": "lesson", "changes": [[["question"], "\ud800"]], "key": null},
  {"name": "a weight of 0.6", "base": "lesson", "changes": [[["weight"], 0.6]], "key": "weight"},
  {"name": "a weight of 0.5 written as text", "base": "lesson", "changes": [[["weight"], "0.5"]], "key": "weight"},
  {"name": "a weight of true", "base": "lesson", "changes": [[["weight"], true]], "key": "weight"},
  {"name": "a weight of the double after 0.5", "base": "lesson", "changes": [[["weight"], 0.5000000000000001]], "key": "weight"},
  {"name": "a weight of the double before 0.5", "base": "lesson", "changes": [[["weight"], 0.49999999999999994]], "key": "weight"},
  {"name": "a top of 2", "base": "lesson", "changes": [[["top"], 2]], "key": "top"},
  {"name": "a top of 4", "base": "lesson", "changes": [[["top"], 4]], "key": "top"},
  {"name": "a top of 3.0", "base": "lesson", "changes": [[["top"], 3.0]], "key": null},
  {"name": "a top of true", "base": "lesson", "changes": [[["top"], true]], "key": "top"},
  {"name": "a top of \"3\"", "base": "lesson", "changes": [[["top"], "3"]], "key": "top"},
  {"name": "keyword scores that are a list", "base": "lesson", "changes": [[["keyword"], [["c1", 14.2], ["c2", 11.8], ["c3", 9.5], ["c4", 7.1], ["c5", 3.0]]]], "key": "lists"},
  {"name": "keyword scores that are a number", "base": "lesson", "changes": [[["keyword"], 14.2]], "key": "lists"},
  {"name": "vector scores that are null", "base": "lesson", "changes": [[["vector"], null]], "key": "lists"},
  {"name": "vector scores that are a list", "base": "lesson", "changes": [[["vector"], [0.83, 0.79, 0.71, 0.42, 0.4]]], "key": "lists"},
  {"name": "a chunk named with 8 characters", "base": "lesson", "changes": [[["keyword"], {"chunk001": 14.2, "c2": 11.8, "c3": 9.5, "c4": 7.1, "c5": 3.0}], [["vector"], {"c6": 0.83, "c2": 0.79, "c7": 0.71, "chunk001": 0.42, "c3": 0.4}], [["answers"], ["c2", "c6"]], [["practice", "recent"], {"c6": 0.9, "c7": 0.6, "c4": 0.5, "c2": 0.1}]], "key": "names"},
  {"name": "a chunk named with 7 characters, the longest there can be", "base": "lesson", "changes": [[["keyword"], {"chunk01": 14.2, "c2": 11.8, "c3": 9.5, "c4": 7.1, "c5": 3.0}], [["vector"], {"c6": 0.83, "c2": 0.79, "c7": 0.71, "chunk01": 0.42, "c3": 0.4}], [["answers"], ["c2", "c6"]], [["practice", "recent"], {"c6": 0.9, "c7": 0.6, "c4": 0.5, "c2": 0.1}]], "key": null},
  {"name": "a chunk named with a space", "base": "lesson", "changes": [[["keyword"], {"c1": 14.2, "c2": 11.8, "c3": 9.5, "c4": 7.1, "c5": 3.0}], [["vector"], {"c6": 0.83, "c2": 0.79, "c 7": 0.71, "c1": 0.42, "c3": 0.4}], [["answers"], ["c2", "c6"]], [["practice", "recent"], {"c6": 0.9, "c 7": 0.6, "c4": 0.5, "c2": 0.1}]], "key": "names"},
  {"name": "a chunk named with a hyphen", "base": "lesson", "changes": [[["keyword"], {"c1": 14.2, "c2": 11.8, "c3": 9.5, "c4": 7.1, "c5": 3.0}], [["vector"], {"c6": 0.83, "c2": 0.79, "c-7": 0.71, "c1": 0.42, "c3": 0.4}], [["answers"], ["c2", "c6"]], [["practice", "recent"], {"c6": 0.9, "c-7": 0.6, "c4": 0.5, "c2": 0.1}]], "key": "names"},
  {"name": "a chunk with no name", "base": "lesson", "changes": [[["keyword"], {"c1": 14.2, "c2": 11.8, "c3": 9.5, "c4": 7.1, "": 3.0}], [["vector"], {"c6": 0.83, "c2": 0.79, "c7": 0.71, "c1": 0.42, "c3": 0.4}], [["answers"], ["c2", "c6"]], [["practice", "recent"], {"c6": 0.9, "c7": 0.6, "c4": 0.5, "c2": 0.1}]], "key": "names"},
  {"name": "a chunk named __proto__", "base": "lesson", "changes": [[["keyword"], {"c1": 14.2, "c2": 11.8, "c3": 9.5, "c4": 7.1, ["__proto__"]: 3.0}], [["vector"], {"c6": 0.83, "c2": 0.79, "c7": 0.71, "c1": 0.42, "c3": 0.4}], [["answers"], ["c2", "c6"]], [["practice", "recent"], {"c6": 0.9, "c7": 0.6, "c4": 0.5, "c2": 0.1}]], "key": "names"},
  {"name": "a chunk named constructor", "base": "lesson", "changes": [[["keyword"], {"c1": 14.2, "c2": 11.8, "c3": 9.5, "c4": 7.1, "constructor": 3.0}], [["vector"], {"c6": 0.83, "c2": 0.79, "c7": 0.71, "c1": 0.42, "c3": 0.4}], [["answers"], ["c2", "c6"]], [["practice", "recent"], {"c6": 0.9, "c7": 0.6, "c4": 0.5, "c2": 0.1}]], "key": "names"},
  {"name": "a chunk named with an accented letter", "base": "lesson", "changes": [[["keyword"], {"c1": 14.2, "c2": 11.8, "c3": 9.5, "c4": 7.1, "cé": 3.0}], [["vector"], {"c6": 0.83, "c2": 0.79, "c7": 0.71, "c1": 0.42, "c3": 0.4}], [["answers"], ["c2", "c6"]], [["practice", "recent"], {"c6": 0.9, "c7": 0.6, "c4": 0.5, "c2": 0.1}]], "key": "names"},
  {"name": "a chunk named with a full-width digit", "base": "lesson", "changes": [[["keyword"], {"c1": 14.2, "c2": 11.8, "c3": 9.5, "c4": 7.1, "c５": 3.0}], [["vector"], {"c6": 0.83, "c2": 0.79, "c7": 0.71, "c1": 0.42, "c3": 0.4}], [["answers"], ["c2", "c6"]], [["practice", "recent"], {"c6": 0.9, "c7": 0.6, "c4": 0.5, "c2": 0.1}]], "key": "names"},
  {"name": "a chunk named 1", "base": "lesson", "changes": [[["keyword"], {"1": 14.2, "c2": 11.8, "c3": 9.5, "c4": 7.1, "c5": 3.0}], [["vector"], {"c6": 0.83, "c2": 0.79, "c7": 0.71, "1": 0.42, "c3": 0.4}], [["answers"], ["c2", "c6"]], [["practice", "recent"], {"c6": 0.9, "c7": 0.6, "c4": 0.5, "c2": 0.1}]], "key": null},
  {"name": "chunks named 9 and 10", "base": "lesson", "changes": [[["keyword"], {"9": 14.2, "10": 11.8, "c3": 9.5, "c4": 7.1, "c5": 3.0}], [["vector"], {"c6": 0.83, "10": 0.79, "c7": 0.71, "9": 0.42, "c3": 0.4}], [["answers"], ["10", "c6"]], [["practice", "recent"], {"c6": 0.9, "c7": 0.6, "c4": 0.5, "10": 0.1}]], "key": null},
  {"name": "a chunk named with capitals", "base": "lesson", "changes": [[["keyword"], {"c1": 14.2, "FAQ2": 11.8, "c3": 9.5, "c4": 7.1, "c5": 3.0}], [["vector"], {"c6": 0.83, "FAQ2": 0.79, "c7": 0.71, "c1": 0.42, "c3": 0.4}], [["answers"], ["FAQ2", "c6"]], [["practice", "recent"], {"c6": 0.9, "c7": 0.6, "c4": 0.5, "FAQ2": 0.1}]], "key": null},
  {"name": "a chunk of the vector list only, named with 8 characters", "base": "lesson", "changes": [[["keyword"], {"c1": 14.2, "c2": 11.8, "c3": 9.5, "c4": 7.1, "c5": 3.0}], [["vector"], {"c6": 0.83, "c2": 0.79, "vector07": 0.71, "c1": 0.42, "c3": 0.4}], [["answers"], ["c2", "c6"]], [["practice", "recent"], {"c6": 0.9, "vector07": 0.6, "c4": 0.5, "c2": 0.1}]], "key": "names"},
  {"name": "a chunk named valueOf, of the keyword list only", "base": "lesson", "changes": [[["keyword"], {"c1": 14.2, "c2": 11.8, "c3": 9.5, "c4": 7.1, "valueOf": 3.0}], [["vector"], {"c6": 0.83, "c2": 0.79, "c7": 0.71, "c1": 0.42, "c3": 0.4}], [["answers"], ["c2", "c6"]], [["practice", "recent"], {"c6": 0.9, "c7": 0.6, "c4": 0.5, "c2": 0.1}]], "key": "names"},
  {"name": "a chunk named valueOf, of the vector list only", "base": "lesson", "changes": [[["keyword"], {"c1": 14.2, "c2": 11.8, "c3": 9.5, "c4": 7.1, "c5": 3.0}], [["vector"], {"c6": 0.83, "c2": 0.79, "valueOf": 0.71, "c1": 0.42, "c3": 0.4}], [["answers"], ["c2", "c6"]], [["practice", "recent"], {"c6": 0.9, "valueOf": 0.6, "c4": 0.5, "c2": 0.1}]], "key": "names"},
  {"name": "a chunk named valueOf, of both lists", "base": "lesson", "changes": [[["keyword"], {"valueOf": 14.2, "c2": 11.8, "c3": 9.5, "c4": 7.1, "c5": 3.0}], [["vector"], {"c6": 0.83, "c2": 0.79, "c7": 0.71, "valueOf": 0.42, "c3": 0.4}], [["answers"], ["c2", "c6"]], [["practice", "recent"], {"c6": 0.9, "c7": 0.6, "c4": 0.5, "c2": 0.1}]], "key": "names"},
  {"name": "a chunk named toString", "base": "lesson", "changes": [[["keyword"], {"c1": 14.2, "c2": 11.8, "c3": 9.5, "c4": 7.1, "toString": 3.0}], [["vector"], {"c6": 0.83, "c2": 0.79, "c7": 0.71, "c1": 0.42, "c3": 0.4}], [["answers"], ["c2", "c6"]], [["practice", "recent"], {"c6": 0.9, "c7": 0.6, "c4": 0.5, "c2": 0.1}]], "key": "names"},
  {"name": "a chunk named valueof, in small letters", "base": "lesson", "changes": [[["keyword"], {"c1": 14.2, "c2": 11.8, "c3": 9.5, "c4": 7.1, "valueof": 3.0}], [["vector"], {"c6": 0.83, "c2": 0.79, "c7": 0.71, "c1": 0.42, "c3": 0.4}], [["answers"], ["c2", "c6"]], [["practice", "recent"], {"c6": 0.9, "c7": 0.6, "c4": 0.5, "c2": 0.1}]], "key": null},
  {"name": "a chunk named length", "base": "lesson", "changes": [[["keyword"], {"c1": 14.2, "c2": 11.8, "c3": 9.5, "c4": 7.1, "length": 3.0}], [["vector"], {"c6": 0.83, "c2": 0.79, "c7": 0.71, "c1": 0.42, "c3": 0.4}], [["answers"], ["c2", "c6"]], [["practice", "recent"], {"c6": 0.9, "c7": 0.6, "c4": 0.5, "c2": 0.1}]], "key": null},
  {"name": "a keyword score of -1", "base": "lesson", "changes": [[["keyword", "c5"], -1]], "key": "keyword"},
  {"name": "a keyword score of 0", "base": "lesson", "changes": [[["keyword", "c5"], 0]], "key": "order"},
  {"name": "a keyword score of minus zero", "base": "lesson", "changes": [[["keyword", "c5"], -0.0]], "key": "order"},
  {"name": "a keyword score that is text", "base": "lesson", "changes": [[["keyword", "c3"], "9.5"]], "key": "keyword"},
  {"name": "a keyword score of null", "base": "lesson", "changes": [[["keyword", "c3"], null]], "key": "keyword"},
  {"name": "a keyword score of true", "base": "lesson", "changes": [[["keyword", "c3"], true]], "key": "keyword"},
  {"name": "a keyword score too large for a double", "base": "lesson", "changes": [[["keyword", "c1"], 10000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000]], "key": "keyword"},
  {"name": "a keyword score of 1e308", "base": "lesson", "changes": [[["keyword", "c1"], 100000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000]], "key": "sums"},
  {"name": "a keyword score of two to the 53 and one", "base": "lesson", "changes": [[["keyword", "c1"], 9007199254740993]], "key": "sums"},
  {"name": "a keyword score of 3 written whole", "base": "lesson", "changes": [[["keyword", "c5"], 3]], "key": null},
  {"name": "a similarity of 1", "base": "lesson", "changes": [[["vector", "c6"], 1]], "key": "vector"},
  {"name": "a similarity of 1.0", "base": "lesson", "changes": [[["vector", "c6"], 1.0]], "key": "vector"},
  {"name": "a similarity of 0.999, written 1.00", "base": "lesson", "changes": [[["vector", "c6"], 0.999]], "key": "vector"},
  {"name": "a similarity of the double before 1, written 1.00", "base": "lesson", "changes": [[["vector", "c6"], 0.9999999999999999]], "key": "vector"},
  {"name": "a similarity of 0.995, written 0.99, the most there can be", "base": "lesson", "changes": [[["vector", "c6"], 0.995]], "key": null},
  {"name": "a similarity of the double after 0.995, written 1.00", "base": "lesson", "changes": [[["vector", "c6"], 0.9950000000000001]], "key": "vector"},
  {"name": "a similarity of 0.994", "base": "lesson", "changes": [[["vector", "c6"], 0.994]], "key": null},
  {"name": "a similarity of -0.1", "base": "lesson", "changes": [[["vector", "c3"], -0.1]], "key": "vector"},
  {"name": "a similarity of 0", "base": "lesson", "changes": [[["vector", "c3"], 0]], "key": null},
  {"name": "a similarity that is text", "base": "lesson", "changes": [[["vector", "c3"], "0.4"]], "key": "vector"},
  {"name": "a similarity of null", "base": "lesson", "changes": [[["vector", "c3"], null]], "key": "vector"},
  {"name": "a similarity too large for a double", "base": "lesson", "changes": [[["vector", "c3"], 10000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000]], "key": "vector"},
  {"name": "an eighth chunk, in the vector list", "base": "lesson", "changes": [[["vector", "c8"], 0.5]], "key": "chunks"},
  {"name": "an eighth chunk, in the keyword list", "base": "lesson", "changes": [[["keyword", "c8"], 4.0]], "key": "chunks"},
  {"name": "six chunks", "base": "lesson", "changes": [[["vector", "c7"], "@gone@"]], "key": "chunks"},
  {"name": "the shop with an eighth chunk", "base": "shop", "changes": [[["vector", "r18"], 0.5]], "key": "chunks"},
  {"name": "a sum as shipped that ends at 447.97 px, the widest there can be", "base": "lesson", "changes": [[["keyword", "c1"], 15.77]], "key": null},
  {"name": "a sum as shipped that ends at 448.1 px", "base": "lesson", "changes": [[["keyword", "c1"], 15.78]], "key": "sums"},
  {"name": "a keyword score of 100", "base": "lesson", "changes": [[["keyword", "c1"], 100]], "key": "sums"},
  {"name": "a sum as shipped of 10 or more", "base": "lesson", "changes": [[["keyword", "c1"], 19.6]], "key": "sums"},
  {"name": "the handbook with its widest sum widened past the places", "base": "handbook", "changes": [[["keyword", "hr201"], 16.0]], "key": "sums"},
  {"name": "two chunks in both lists, the fewest", "base": "lesson", "changes": [[["vector", "c1"], "@gone@"]], "key": null},
  {"name": "one chunk in both lists", "base": "lesson", "changes": [[["vector"], {"c6": 0.83, "c2": 0.79, "c7": 0.71, "c4": 0.3, "c5": 0.2}], [["keyword"], {"c1": 14.2, "c2": 11.8, "c3": 9.5}]], "key": "both"},
  {"name": "four chunks in both lists, the most", "base": "lesson", "changes": [[["vector", "c4"], 0.5]], "key": null},
  {"name": "five chunks in both lists", "base": "lesson", "changes": [[["vector", "c4"], 0.5], [["vector", "c5"], 0.45]], "key": "both"},
  {"name": "no chunk in both lists", "base": "lesson", "changes": [[["vector"], {"c6": 0.83, "c7": 0.71}]], "key": "both"},
  {"name": "two highest keyword scores", "base": "lesson", "changes": [[["keyword", "c2"], 14.2]], "key": "ends"},
  {"name": "two lowest keyword scores", "base": "lesson", "changes": [[["keyword", "c4"], 3.0]], "key": "ends"},
  {"name": "two highest similarities", "base": "lesson", "changes": [[["vector", "c2"], 0.83]], "key": "ends"},
  {"name": "two lowest similarities", "base": "lesson", "changes": [[["vector", "c1"], 0.4]], "key": "ends"},
  {"name": "two lowest keyword scores, 3 and 3.0", "base": "lesson", "changes": [[["keyword", "c4"], 3]], "key": "ends"},
  {"name": "two lowest keyword scores a double apart, both written 3.00", "base": "lesson", "changes": [[["keyword", "c4"], 3.0000000000000004]], "key": "ends"},
  {"name": "two lowest keyword scores written apart, 3.01 and 3.00", "base": "lesson", "changes": [[["keyword", "c4"], 3.01]], "key": null},
  {"name": "two highest keyword scores written alike, 14.20", "base": "lesson", "changes": [[["keyword", "c2"], 14.199]], "key": "ends"},
  {"name": "two highest keyword scores written apart, 14.20 and 14.19", "base": "lesson", "changes": [[["keyword", "c2"], 14.19]], "key": "order"},
  {"name": "two lowest similarities written alike, 0.40", "base": "lesson", "changes": [[["vector", "c1"], 0.404]], "key": "ends"},
  {"name": "two highest similarities written alike, 0.83", "base": "lesson", "changes": [[["vector", "c2"], 0.8299]], "key": "ends"},
  {"name": "two lowest similarities written apart, 0.41 and 0.40", "base": "lesson", "changes": [[["vector", "c1"], 0.41]], "key": null},
  {"name": "one answer", "base": "lesson", "changes": [[["answers"], ["c2"]]], "key": "answers"},
  {"name": "an answer given twice", "base": "lesson", "changes": [[["answers"], ["c2", "c2"]]], "key": "answers"},
  {"name": "an answer that is no chunk", "base": "lesson", "changes": [[["answers"], ["c2", "c9"]]], "key": "answers"},
  {"name": "an answer that is a number", "base": "lesson", "changes": [[["answers"], ["c2", 6]]], "key": "answers"},
  {"name": "answers that are a text", "base": "lesson", "changes": [[["answers"], "c2 c6"]], "key": "answers"},
  {"name": "answers that are lists", "base": "lesson", "changes": [[["answers"], [["c2"], ["c6"]]]], "key": "answers"},
  {"name": "three answers", "base": "lesson", "changes": [[["answers"], ["c2", "c6", "c7"]]], "key": null},
  {"name": "the answers in the other order", "base": "lesson", "changes": [[["answers"], ["c6", "c2"]]], "key": null},
  {"name": "a practice without its weights", "base": "lesson", "changes": [[["practice", "weights"], "@gone@"]], "key": "practice"},
  {"name": "a practice with a further field", "base": "lesson", "changes": [[["practice", "teacher"], "t2"]], "key": "practice"},
  {"name": "a practice that is a list", "base": "lesson", "changes": [[["practice"], [{"c6": 0.9, "c7": 0.6, "c4": 0.5, "c2": 0.1}, [0.4, 0.4, 0.2]]]], "key": "practice"},
  {"name": "a third list with a chunk of neither list", "base": "lesson", "changes": [[["practice", "recent", "c9"], 0.5]], "key": "recent"},
  {"name": "an empty third list", "base": "lesson", "changes": [[["practice", "recent"], {}]], "key": "recent"},
  {"name": "a third list with a score of 1.5", "base": "lesson", "changes": [[["practice", "recent", "c7"], 1.5]], "key": "recent"},
  {"name": "a third list with a score of -0.1", "base": "lesson", "changes": [[["practice", "recent", "c7"], -0.1]], "key": "recent"},
  {"name": "a third list with a score that is text", "base": "lesson", "changes": [[["practice", "recent", "c7"], "0.6"]], "key": "recent"},
  {"name": "a third list that is a list", "base": "lesson", "changes": [[["practice", "recent"], [0.9, 0.6, 0.5, 0.1]]], "key": "recent"},
  {"name": "a third list of one chunk", "base": "lesson", "changes": [[["practice", "recent"], {"c6": 0.9}]], "key": null},
  {"name": "a third list of 0 and 1", "base": "lesson", "changes": [[["practice", "recent"], {"c6": 1, "c2": 0}]], "key": null},
  {"name": "a third list of every chunk", "base": "lesson", "changes": [[["practice", "recent"], {"c1": 0.1, "c2": 0.2, "c3": 0.3, "c4": 0.4, "c5": 0.5, "c6": 0.6, "c7": 0.7}]], "key": null},
  {"name": "the shop with a third list of one chunk", "base": "shop", "changes": [[["practice", "recent"], {"r16": 0.9}]], "key": null},
  {"name": "the shop with the practice of the handbook", "base": "shop", "changes": [[["practice"], {"recent": {"hr205": 1.0, "hr204": 0.7, "hr203": 0.2, "hr201": 0.1}, "weights": [0.3, 0.5, 0.2]}]], "key": "recent"},
  {"name": "two weights", "base": "lesson", "changes": [[["practice", "weights"], [0.5, 0.5]]], "key": "weights"},
  {"name": "four weights", "base": "lesson", "changes": [[["practice", "weights"], [0.4, 0.3, 0.2, 0.1]]], "key": "weights"},
  {"name": "a weight of 0", "base": "lesson", "changes": [[["practice", "weights", 2], 0]], "key": "weights"},
  {"name": "a weight of 1", "base": "lesson", "changes": [[["practice", "weights", 0], 1]], "key": "weights"},
  {"name": "a weight of 0.01, the least there can be", "base": "lesson", "changes": [[["practice", "weights", 2], 0.01]], "key": null},
  {"name": "a weight of 0.99, the most there can be", "base": "lesson", "changes": [[["practice", "weights", 0], 0.99]], "key": null},
  {"name": "a weight of 0.009", "base": "lesson", "changes": [[["practice", "weights", 2], 0.009]], "key": "weights"},
  {"name": "a weight of 0.991", "base": "lesson", "changes": [[["practice", "weights", 0], 0.991]], "key": "weights"},
  {"name": "a weight that is text", "base": "lesson", "changes": [[["practice", "weights", 1], "0.4"]], "key": "weights"},
  {"name": "weights that are a record", "base": "lesson", "changes": [[["practice", "weights"], {"keyword": 0.4, "vector": 0.4, "recent": 0.2}]], "key": "weights"},
  {"name": "a keyword order that the sum as shipped does not keep", "base": "lesson", "changes": [[["keyword", "c2"], 14.0]], "key": "order"},
  {"name": "a chunk of the vector list only above one of the keyword list, as shipped", "base": "lesson", "changes": [[["keyword", "c5"], 0.5]], "key": "order"},
  {"name": "three chunks in the keyword list, the fewest", "base": "lesson", "changes": [[["keyword"], {"c1": 14.2, "c2": 12.5, "c3": 9.5}], [["vector"], {"c6": 0.83, "c2": 0.79, "c7": 0.71, "c1": 0.42, "c3": 0.4, "c4": 0.3, "c5": 0.2}]], "key": null},
  {"name": "two chunks in the keyword list", "base": "lesson", "changes": [[["keyword"], {"c1": 14.2, "c2": 12.5}], [["vector"], {"c6": 0.83, "c2": 0.79, "c7": 0.71, "c1": 0.42, "c3": 0.4, "c4": 0.3, "c5": 0.2}]], "key": "order"},
  {"name": "no answer among the first three as shipped", "base": "lesson", "changes": [[["answers"], ["c6", "c7"]]], "key": "shipped"},
  {"name": "two answers among the first three as shipped", "base": "lesson", "changes": [[["answers"], ["c1", "c2"]]], "key": "shipped"},
  {"name": "the handbook with hr201 an answer too", "base": "handbook", "changes": [[["answers"], ["hr203", "hr205", "hr201"]]], "key": "shipped"},
  {"name": "the best with the rule is the best of the vector list", "base": "lesson", "changes": [[["vector", "c2"], 0.9]], "key": "best"},
  {"name": "the best with the rule low on the vector scale", "base": "lesson", "changes": [[["keyword", "c2"], 4.0], [["answers"], ["c1", "c6"]]], "key": "best"},
  {"name": "the best with the rule at 0.5 on the vector scale, the least there can be", "base": "lesson", "changes": [[["vector", "c2"], 0.615]], "key": null},
  {"name": "the best with the rule just under 0.5 on the vector scale", "base": "lesson", "changes": [[["vector", "c2"], 0.614]], "key": "best"},
  {"name": "the best with the rule at 0.5 on the keyword scale, the least there can be", "base": "lesson", "changes": [[["keyword", "c2"], 8.6]], "key": null},
  {"name": "the best with the rule just under 0.5 on the keyword scale", "base": "lesson", "changes": [[["keyword", "c2"], 8.59]], "key": "best"},
  {"name": "the best with the rule of the vector list only", "base": null, "input": {"question": "Where is the reset link?", "weight": 0.5, "top": 3, "answers": ["a1", "k1"], "keyword": {"k1": 9.0, "k2": 8.0, "k3": 7.0, "b1": 2.0, "b2": 1.0}, "vector": {"a1": 0.9, "v2": 0.6, "b1": 0.2, "b2": 0.1}, "practice": {"recent": {"a1": 0.5}, "weights": [0.4, 0.4, 0.2]}}, "key": "best"},
  {"name": "the best with the rule of the keyword list only", "base": null, "input": {"question": "Where is the reset link?", "weight": 0.5, "top": 3, "answers": ["v1", "k1"], "keyword": {"k1": 9.0, "k2": 8.0, "k3": 7.0, "b1": 2.0, "b2": 1.0}, "vector": {"v1": 0.9, "v2": 0.6, "b1": 0.2, "b2": 0.1}, "practice": {"recent": {"v1": 0.5}, "weights": [0.4, 0.4, 0.2]}}, "key": "best"},
  {"name": "one answer among the first three with the rule", "base": "lesson", "changes": [[["answers"], ["c2", "c7"]]], "key": "rule"},
  {"name": "the shop with r16 no answer", "base": "shop", "changes": [[["answers"], ["r11", "r17"]]], "key": "rule"},
  {"name": "the shop with r17 no answer", "base": "shop", "changes": [[["answers"], ["r11", "r16"]]], "key": null},
  {"name": "the handbook with hr207 an answer too, and its line as shipped of 139 characters", "base": "handbook", "changes": [[["answers"], ["hr203", "hr205", "hr207"]]], "key": "line"},
  {"name": "the handbook with hr207 an answer in place of hr205", "base": "handbook", "changes": [[["answers"], ["hr203", "hr207"]]], "key": "rule"},
  {"name": "a line as shipped of 133 characters, the longest there can be", "base": "shop", "changes": [[["keyword"], {"r11": 11.6, "r12": 10.9, "r13": 9.7, "r14": 5.3, "r15": 1.8}], [["vector"], {"r16abcd": 0.86, "r17": 0.79, "r11": 0.74, "r14": 0.34}], [["answers"], ["r11", "r16abcd", "r17"]], [["practice", "recent"], {"r17": 0.9, "r16abcd": 0.8, "r12": 0.2, "r11": 0.1}]], "key": null},
  {"name": "a line as shipped of 134 characters", "base": "shop", "changes": [[["keyword"], {"r11": 11.6, "r12": 10.9, "r13": 9.7, "r14": 5.3, "r15": 1.8}], [["vector"], {"r16abcd": 0.86, "r17a": 0.79, "r11": 0.74, "r14": 0.34}], [["answers"], ["r11", "r16abcd", "r17a"]], [["practice", "recent"], {"r17a": 0.9, "r16abcd": 0.8, "r12": 0.2, "r11": 0.1}]], "key": "line"},
  {"name": "five answers, four left out as shipped", "base": "lesson", "changes": [[["answers"], ["c2", "c6", "c7", "c5", "c4"]]], "key": "line"},
  {"name": "a practice line of 133 characters, the longest there can be", "base": "lesson", "changes": [[["keyword"], {"c1": 14.2, "c2abcde": 11.8, "c3": 9.5, "c4": 7.1, "c5": 3.0}], [["vector"], {"c6": 0.83, "c2abcde": 0.79, "c7": 0.71, "c1": 0.42, "c3": 0.4}], [["answers"], ["c2abcde", "c6"]], [["practice", "recent"], {"c6": 0.9, "c7": 0.6, "c4": 0.5, "c2abcde": 0.1}], [["practice", "weights"], [0.30000000000000004, 0.7999999999999999, 0.30000000000000004]]], "key": null},
  {"name": "a practice line of 134 characters", "base": "lesson", "changes": [[["keyword"], {"c1": 14.2, "c2abcde": 11.8, "c3": 9.5, "c4": 7.1, "c5": 3.0}], [["vector"], {"c6": 0.83, "c2abcde": 0.79, "c7": 0.71, "c1": 0.42, "c3": 0.4}], [["answers"], ["c2abcde", "c6"]], [["practice", "recent"], {"c6": 0.9, "c7": 0.6, "c4": 0.5, "c2abcde": 0.1}], [["practice", "weights"], [0.30000000000000004, 0.30000000000000004, 0.30000000000000004]]], "key": "line"},
  {"name": "no answers and a weight of 0.6, refused at the fields first", "base": "lesson", "changes": [[["answers"], "@gone@"], [["weight"], 0.6]], "key": "fields"},
  {"name": "an empty question and a top of 4, refused at the question first", "base": "lesson", "changes": [[["question"], ""], [["top"], 4]], "key": "question"},
  {"name": "a weight of 0.6 and a top of 4, refused at the weight first", "base": "lesson", "changes": [[["weight"], 0.6], [["top"], 4]], "key": "weight"},
  {"name": "a top of 4 and vector scores that are null, refused at the top first", "base": "lesson", "changes": [[["top"], 4], [["vector"], null]], "key": "top"},
  {"name": "keyword scores that are a list and a name of 8, refused at the lists first", "base": "lesson", "changes": [[["keyword"], [["c1", 14.2], ["c2", 11.8], ["c3", 9.5], ["c4", 7.1], ["c5", 3.0]]], [["vector", "vector07"], 0.5]], "key": "lists"},
  {"name": "a name of 8 and a keyword score of -1, refused at the names first", "base": "lesson", "changes": [[["vector", "vector07"], 0.5], [["keyword", "c5"], -1]], "key": "names"},
  {"name": "a keyword score of -1 and a similarity of 1, refused at the keyword scores first", "base": "lesson", "changes": [[["keyword", "c5"], -1], [["vector", "c6"], 1]], "key": "keyword"},
  {"name": "a similarity of 1 and an eighth chunk, refused at the similarities first", "base": "lesson", "changes": [[["vector", "c6"], 1], [["vector", "c8"], 0.5]], "key": "vector"},
  {"name": "an eighth chunk and a sum past the places, refused at the chunks first", "base": "lesson", "changes": [[["vector", "c8"], 0.5], [["keyword", "c1"], 20]], "key": "chunks"},
  {"name": "a sum past the places and two highest scores, refused at the sums first", "base": "lesson", "changes": [[["keyword", "c1"], 20], [["keyword", "c2"], 20]], "key": "sums"},
  {"name": "five chunks in both lists and two lowest similarities, refused at the chunks in both first", "base": "lesson", "changes": [[["vector", "c4"], 0.4], [["vector", "c5"], 0.45]], "key": "both"},
  {"name": "two highest similarities and one answer, refused at the ends first", "base": "lesson", "changes": [[["vector", "c2"], 0.83], [["answers"], ["c2"]]], "key": "ends"},
  {"name": "one answer and no weights, refused at the answers first", "base": "lesson", "changes": [[["answers"], ["c2"]], [["practice", "weights"], "@gone@"]], "key": "answers"},
  {"name": "no weights and an empty third list, refused at the practice first", "base": "lesson", "changes": [[["practice", "weights"], "@gone@"], [["practice", "recent"], {}]], "key": "practice"},
  {"name": "an empty third list and two weights, refused at the third list first", "base": "lesson", "changes": [[["practice", "recent"], {}], [["practice", "weights"], [0.5, 0.5]]], "key": "recent"},
  {"name": "two weights and a keyword order the sum does not keep, refused at the weights first", "base": "lesson", "changes": [[["practice", "weights"], [0.5, 0.5]], [["keyword", "c2"], 14.0]], "key": "weights"},
  {"name": "a keyword order the sum does not keep and no answer among its first three, refused at the order first", "base": "lesson", "changes": [[["keyword", "c2"], 14.0], [["answers"], ["c6", "c7"]]], "key": "order"},
  {"name": "no answer among the first three as shipped, and the best of the vector list best with the rule, refused at the first three as shipped first", "base": "lesson", "changes": [[["answers"], ["c6", "c7"]], [["vector", "c2"], 0.9]], "key": "shipped"},
  {"name": "the best of the vector list best with the rule, and one answer among its first three, refused at the best first", "base": "lesson", "changes": [[["vector", "c2"], 0.9], [["answers"], ["c2", "c7"]]], "key": "best"},
  {"name": "one answer among the first three with the rule and a long line, refused at the rule first", "base": "lesson", "changes": [[["answers"], ["c2", "c7", "c5", "c4"]]], "key": "rule"},
  {"name": "an empty question and a weight of 0.6, refused at the question first", "base": "lesson", "changes": [[["question"], ""], [["weight"], 0.6]], "key": "question"},
  {"name": "a sum past the places and one chunk in both lists, refused at the sums first", "base": "lesson", "changes": [[["keyword", "c1"], 20], [["vector", "c1"], "@gone@"], [["vector", "c2"], "@gone@"]], "key": "sums"},
  {"name": "keyword scores that are a list and vector scores that are null, refused at the keyword list first", "base": "lesson", "changes": [[["keyword"], [["c1", 14.2], ["c2", 11.8], ["c3", 9.5], ["c4", 7.1], ["c5", 3.0]]], [["vector"], null]], "key": "lists"},
  {"name": "two highest keyword scores and two highest similarities, refused at the ends of the keyword list first", "base": "lesson", "changes": [[["keyword", "c2"], 14.2], [["vector", "c2"], 0.83]], "key": "ends"},
  {"name": "a line as shipped and a practice line both too long, refused at the line as shipped first", "base": "shop", "changes": [[["keyword"], {"r11": 11.6, "r12": 10.9, "r13": 9.7, "r14": 5.3, "r15": 1.8}], [["vector"], {"r16abcd": 0.86, "r17a": 0.79, "r11": 0.74, "r14": 0.34}], [["answers"], ["r11", "r16abcd", "r17a"]], [["practice", "recent"], {"r17a": 0.9, "r16abcd": 0.8, "r12": 0.2, "r11": 0.1}], [["practice", "weights"], [0.30000000000000004, 0.30000000000000004, 0.30000000000000004]]], "key": "line"},
  {"name": "a chunk named valueOf with a keyword score of -1, refused at the names first", "base": "lesson", "changes": [[["keyword", "valueOf"], -1]], "key": "names"},
  {"name": "a similarity of 1.2", "base": "lesson", "changes": [[["vector", "c6"], 1.2]], "key": "vector"},
  {"name": "an input with a seed in place of its practice", "base": "lesson", "changes": [[["practice"], "@gone@"], [["seed"], 1]], "key": "fields"},
  {"name": "the handbook with a similarity of 0.95 for hr205, the widest sliver a chunk of both lists", "base": "handbook", "changes": [[["vector", "hr205"], 0.95]], "key": null},
  {"name": "the shop with its question in other words", "base": "shop", "changes": [[["question"], "Returning a present without a receipt"]], "key": null},
  {"name": "the shop with the weights of the lesson", "base": "shop", "changes": [[["practice", "weights"], [0.4, 0.4, 0.2]]], "key": null},
  {"name": "the handbook with the answers in the other order", "base": "handbook", "changes": [[["answers"], ["hr205", "hr203"]]], "key": null},
  {"name": "the handbook with hr206 in the vector list too", "base": "handbook", "changes": [[["vector", "hr206"], 0.5]], "key": "both"},
  {"name": "the handbook with its chunks renamed h1 to h7", "base": "handbook", "changes": [[["keyword"], {"h1": 14.8, "h2": 12.3, "h3": 9.6, "h4": 7.9, "h5": 6.2, "h6": 2.6}], [["vector"], {"h7": 0.93, "h3": 0.89, "h5": 0.86, "h1": 0.41, "h2": 0.37}], [["answers"], ["h3", "h5"]], [["practice", "recent"], {"h5": 1.0, "h4": 0.7, "h3": 0.2, "h1": 0.1}]], "key": null},
];
const BASES = { lesson: data, shop: ALTERNATES[0], handbook: ALTERNATES[1] };
const inputOf = ({ base, changes, input }) => {
  if (base === null) return structuredClone(input);
  const built = structuredClone(BASES[base]);
  for (const [path, value] of changes) {
    let holder = built;
    for (const part of path.slice(0, -1)) holder = holder[part];
    if (value === GONE) delete holder[path.at(-1)];
    else holder[path.at(-1)] = structuredClone(value);
  }
  return built;
};
const REFUSALS = {
  "an input without its answers": "the input holds exactly question, weight, top, answers, keyword, vector and practice",
  "an input without its practice": "the input holds exactly question, weight, top, answers, keyword, vector and practice",
  "an input with a further field": "the input holds exactly question, weight, top, answers, keyword, vector and practice",
  "an input that is a list": "the input holds exactly question, weight, top, answers, keyword, vector and practice",
  "an input that is null": "the input holds exactly question, weight, top, answers, keyword, vector and practice",
  "an empty question": "the question is \"\": a text of one character or more",
  "a question that is a number": "the question is 7: a text of one character or more",
  "a question that is null": "the question is null: a text of one character or more",
  "a weight of 0.6": "the weight is 0.6: 0.5, as the captions say that the two scores are added half and half",
  "a weight of 0.5 written as text": "the weight is \"0.5\": 0.5, as the captions say that the two scores are added half and half",
  "a weight of true": "the weight is true: 0.5, as the captions say that the two scores are added half and half",
  "a weight of the double after 0.5": "the weight is 0.5000000000000001: 0.5, as the captions say that the two scores are added half and half",
  "a weight of the double before 0.5": "the weight is 0.49999999999999994: 0.5, as the captions say that the two scores are added half and half",
  "a top of 2": "the top is 2: 3, as the first three chunks go to the model, and the places 1st, 2nd and 3rd drop in on each side",
  "a top of 4": "the top is 4: 3, as the first three chunks go to the model, and the places 1st, 2nd and 3rd drop in on each side",
  "a top of true": "the top is true: 3, as the first three chunks go to the model, and the places 1st, 2nd and 3rd drop in on each side",
  "a top of \"3\"": "the top is \"3\": 3, as the first three chunks go to the model, and the places 1st, 2nd and 3rd drop in on each side",
  "keyword scores that are a list": "the keyword scores are [[\"c1\",14.2],[\"c2\",11.8],[\"c3\",9.5],[\"c4\",7.1],[\"c5\",3]]: a record of the names of chunks and their scores",
  "keyword scores that are a number": "the keyword scores are 14.2: a record of the names of chunks and their scores",
  "vector scores that are null": "the vector scores are null: a record of the names of chunks and their scores",
  "vector scores that are a list": "the vector scores are [0.83,0.79,0.71,0.42,0.4]: a record of the names of chunks and their scores",
  "a chunk named with 8 characters": "a chunk is named \"chunk001\": 1 to 7 letters and digits, as a name is written in its row from 42 px, where 7 characters end at 86.1, clear of a score right-aligned at 126, and the captions and the lines join the names with commas and spaces",
  "a chunk named with a space": "a chunk is named \"c 7\": 1 to 7 letters and digits, as a name is written in its row from 42 px, where 7 characters end at 86.1, clear of a score right-aligned at 126, and the captions and the lines join the names with commas and spaces",
  "a chunk named with a hyphen": "a chunk is named \"c-7\": 1 to 7 letters and digits, as a name is written in its row from 42 px, where 7 characters end at 86.1, clear of a score right-aligned at 126, and the captions and the lines join the names with commas and spaces",
  "a chunk with no name": "a chunk is named \"\": 1 to 7 letters and digits, as a name is written in its row from 42 px, where 7 characters end at 86.1, clear of a score right-aligned at 126, and the captions and the lines join the names with commas and spaces",
  "a chunk named __proto__": "a chunk is named \"__proto__\": 1 to 7 letters and digits, as a name is written in its row from 42 px, where 7 characters end at 86.1, clear of a score right-aligned at 126, and the captions and the lines join the names with commas and spaces",
  "a chunk named constructor": "a chunk is named \"constructor\": 1 to 7 letters and digits, as a name is written in its row from 42 px, where 7 characters end at 86.1, clear of a score right-aligned at 126, and the captions and the lines join the names with commas and spaces",
  "a chunk named with an accented letter": "a chunk is named \"cé\": 1 to 7 letters and digits, as a name is written in its row from 42 px, where 7 characters end at 86.1, clear of a score right-aligned at 126, and the captions and the lines join the names with commas and spaces",
  "a chunk named with a full-width digit": "a chunk is named \"c５\": 1 to 7 letters and digits, as a name is written in its row from 42 px, where 7 characters end at 86.1, clear of a score right-aligned at 126, and the captions and the lines join the names with commas and spaces",
  "a chunk of the vector list only, named with 8 characters": "a chunk is named \"vector07\": 1 to 7 letters and digits, as a name is written in its row from 42 px, where 7 characters end at 86.1, clear of a score right-aligned at 126, and the captions and the lines join the names with commas and spaces",
  "a chunk named valueOf, of the keyword list only": "a chunk is named valueOf: not a name that every record answers to, as the figure looks each chunk up by its name in both lists, and in the list that lacks valueOf it would find the record's own valueOf",
  "a chunk named valueOf, of the vector list only": "a chunk is named valueOf: not a name that every record answers to, as the figure looks each chunk up by its name in both lists, and in the list that lacks valueOf it would find the record's own valueOf",
  "a chunk named valueOf, of both lists": "a chunk is named valueOf: not a name that every record answers to, as the figure looks each chunk up by its name in both lists, and in the list that lacks valueOf it would find the record's own valueOf",
  "a chunk named toString": "a chunk is named \"toString\": 1 to 7 letters and digits, as a name is written in its row from 42 px, where 7 characters end at 86.1, clear of a score right-aligned at 126, and the captions and the lines join the names with commas and spaces",
  "a keyword score of -1": "the keyword score of c5 is -1: a number of 0 or more, as a keyword score has no upper end, and its part of a sum is drawn as a bar",
  "a keyword score of 0": "as shipped the order is c1 c2 c3 c4 c6 c7 c5, and that of the keyword scores c1 c2 c3 c4 c5: the chunks of the keyword list first, in its order, and 3 or more of them, as the captions say that the sum as shipped is the keyword order, and that its first 3 are that order's",
  "a keyword score of minus zero": "as shipped the order is c1 c2 c3 c4 c6 c7 c5, and that of the keyword scores c1 c2 c3 c4 c5: the chunks of the keyword list first, in its order, and 3 or more of them, as the captions say that the sum as shipped is the keyword order, and that its first 3 are that order's",
  "a keyword score that is text": "the keyword score of c3 is \"9.5\": a number of 0 or more, as a keyword score has no upper end, and its part of a sum is drawn as a bar",
  "a keyword score of null": "the keyword score of c3 is null: a number of 0 or more, as a keyword score has no upper end, and its part of a sum is drawn as a bar",
  "a keyword score of true": "the keyword score of c3 is true: a number of 0 or more, as a keyword score has no upper end, and its part of a sum is drawn as a bar",
  "a keyword score too large for a double": "the keyword score of c1 is Infinity: a number of 0 or more, as a keyword score has no upper end, and its part of a sum is drawn as a bar",
  "a keyword score of 1e308": "the sum as shipped of c1, 5e+307, ends at Infinity px: at most 448, 4 px before the places as shipped at 452, as it is written 6 px after its bar, which grows 26 px a point from 200 px",
  "a keyword score of two to the 53 and one": "the sum as shipped of c1, 4503599627370496.000, ends at 117093590311633216.0 px: at most 448, 4 px before the places as shipped at 452, as it is written 6 px after its bar, which grows 26 px a point from 200 px",
  "a similarity of 1": "the similarity of c6 is 1: a number from 0 to under 1 that two decimals write under 1.00, as the caption says that the similarity stays under 1, the similarities are written with two decimals, and its part of a sum is drawn as a bar",
  "a similarity of 1.0": "the similarity of c6 is 1: a number from 0 to under 1 that two decimals write under 1.00, as the caption says that the similarity stays under 1, the similarities are written with two decimals, and its part of a sum is drawn as a bar",
  "a similarity of 0.999, written 1.00": "the similarity of c6 is 0.999: a number from 0 to under 1 that two decimals write under 1.00, as the caption says that the similarity stays under 1, the similarities are written with two decimals, and its part of a sum is drawn as a bar",
  "a similarity of the double before 1, written 1.00": "the similarity of c6 is 0.9999999999999999: a number from 0 to under 1 that two decimals write under 1.00, as the caption says that the similarity stays under 1, the similarities are written with two decimals, and its part of a sum is drawn as a bar",
  "a similarity of the double after 0.995, written 1.00": "the similarity of c6 is 0.9950000000000001: a number from 0 to under 1 that two decimals write under 1.00, as the caption says that the similarity stays under 1, the similarities are written with two decimals, and its part of a sum is drawn as a bar",
  "a similarity of -0.1": "the similarity of c3 is -0.1: a number from 0 to under 1 that two decimals write under 1.00, as the caption says that the similarity stays under 1, the similarities are written with two decimals, and its part of a sum is drawn as a bar",
  "a similarity that is text": "the similarity of c3 is \"0.4\": a number from 0 to under 1 that two decimals write under 1.00, as the caption says that the similarity stays under 1, the similarities are written with two decimals, and its part of a sum is drawn as a bar",
  "a similarity of null": "the similarity of c3 is null: a number from 0 to under 1 that two decimals write under 1.00, as the caption says that the similarity stays under 1, the similarities are written with two decimals, and its part of a sum is drawn as a bar",
  "a similarity too large for a double": "the similarity of c3 is Infinity: a number from 0 to under 1 that two decimals write under 1.00, as the caption says that the similarity stays under 1, the similarities are written with two decimals, and its part of a sum is drawn as a bar",
  "an eighth chunk, in the vector list": "the two lists score 8 chunks: 7, as the title counts seven chunks, and for an eighth row the divider would grow down into the line as shipped, at 336 px",
  "an eighth chunk, in the keyword list": "the two lists score 8 chunks: 7, as the title counts seven chunks, and for an eighth row the divider would grow down into the line as shipped, at 336 px",
  "six chunks": "the two lists score 6 chunks: 7, as the title counts seven chunks, and for an eighth row the divider would grow down into the line as shipped, at 336 px",
  "the shop with an eighth chunk": "the two lists score 8 chunks: 7, as the title counts seven chunks, and for an eighth row the divider would grow down into the line as shipped, at 336 px",
  "a sum as shipped that ends at 448.1 px": "the sum as shipped of c1, 8.100, ends at 448.1 px: at most 448, 4 px before the places as shipped at 452, as it is written 6 px after its bar, which grows 26 px a point from 200 px",
  "a keyword score of 100": "the sum as shipped of c1, 50.210, ends at 1549.3 px: at most 448, 4 px before the places as shipped at 452, as it is written 6 px after its bar, which grows 26 px a point from 200 px",
  "a sum as shipped of 10 or more": "the sum as shipped of c1, 10.010, ends at 504.1 px: at most 448, 4 px before the places as shipped at 452, as it is written 6 px after its bar, which grows 26 px a point from 200 px",
  "the handbook with its widest sum widened past the places": "the sum as shipped of hr201, 8.205, ends at 450.8 px: at most 448, 4 px before the places as shipped at 452, as it is written 6 px after its bar, which grows 26 px a point from 200 px",
  "one chunk in both lists": "1 chunk is in both lists: 2 to 4, as the caption says that they \"are in both lists\", and their white rings close 0.2 s apart, the fourth as they fade at 3.6 s",
  "five chunks in both lists": "5 chunks are in both lists: 2 to 4, as the caption says that they \"are in both lists\", and their white rings close 0.2 s apart, the fourth as they fade at 3.6 s",
  "no chunk in both lists": "0 chunks are in both lists: 2 to 4, as the caption says that they \"are in both lists\", and their white rings close 0.2 s apart, the fourth as they fade at 3.6 s",
  "two highest keyword scores": "the keyword list has 2 scores written as its highest, 14.20, and 1 score as its lowest, 3.00: one of each, as rings mark the two ends of each scale, the scores are written with two decimals, and a caption names the best of the vector list",
  "two lowest keyword scores": "the keyword list has 1 score written as its highest, 14.20, and 2 scores as its lowest, 3.00: one of each, as rings mark the two ends of each scale, the scores are written with two decimals, and a caption names the best of the vector list",
  "two highest similarities": "the vector list has 2 scores written as its highest, 0.83, and 1 score as its lowest, 0.40: one of each, as rings mark the two ends of each scale, the scores are written with two decimals, and a caption names the best of the vector list",
  "two lowest similarities": "the vector list has 1 score written as its highest, 0.83, and 2 scores as its lowest, 0.40: one of each, as rings mark the two ends of each scale, the scores are written with two decimals, and a caption names the best of the vector list",
  "two lowest keyword scores, 3 and 3.0": "the keyword list has 1 score written as its highest, 14.20, and 2 scores as its lowest, 3.00: one of each, as rings mark the two ends of each scale, the scores are written with two decimals, and a caption names the best of the vector list",
  "two lowest keyword scores a double apart, both written 3.00": "the keyword list has 1 score written as its highest, 14.20, and 2 scores as its lowest, 3.00: one of each, as rings mark the two ends of each scale, the scores are written with two decimals, and a caption names the best of the vector list",
  "two highest keyword scores written alike, 14.20": "the keyword list has 2 scores written as its highest, 14.20, and 1 score as its lowest, 3.00: one of each, as rings mark the two ends of each scale, the scores are written with two decimals, and a caption names the best of the vector list",
  "two highest keyword scores written apart, 14.20 and 14.19": "as shipped the order is c2 c1 c3 c4 c5 c6 c7, and that of the keyword scores c1 c2 c3 c4 c5: the chunks of the keyword list first, in its order, and 3 or more of them, as the captions say that the sum as shipped is the keyword order, and that its first 3 are that order's",
  "two lowest similarities written alike, 0.40": "the vector list has 1 score written as its highest, 0.83, and 2 scores as its lowest, 0.40: one of each, as rings mark the two ends of each scale, the scores are written with two decimals, and a caption names the best of the vector list",
  "two highest similarities written alike, 0.83": "the vector list has 2 scores written as its highest, 0.83, and 1 score as its lowest, 0.40: one of each, as rings mark the two ends of each scale, the scores are written with two decimals, and a caption names the best of the vector list",
  "one answer": "the answers are [\"c2\"]: 2 or more of the chunks, each once, as one of them is among the first three as shipped, and a red ring marks each one left out",
  "an answer given twice": "the answers are [\"c2\",\"c2\"]: 2 or more of the chunks, each once, as one of them is among the first three as shipped, and a red ring marks each one left out",
  "an answer that is no chunk": "the answers are [\"c2\",\"c9\"]: 2 or more of the chunks, each once, as one of them is among the first three as shipped, and a red ring marks each one left out",
  "an answer that is a number": "the answers are [\"c2\",6]: 2 or more of the chunks, each once, as one of them is among the first three as shipped, and a red ring marks each one left out",
  "answers that are a text": "the answers are \"c2 c6\": 2 or more of the chunks, each once, as one of them is among the first three as shipped, and a red ring marks each one left out",
  "answers that are lists": "the answers are [[\"c2\"],[\"c6\"]]: 2 or more of the chunks, each once, as one of them is among the first three as shipped, and a red ring marks each one left out",
  "a practice without its weights": "the practice is {\"recent\":{\"c6\":0.9,\"c7\":0.6,\"c4\":0.5,\"c2\":0.1}}: exactly a third list, recent, and the weights",
  "a practice with a further field": "the practice is {\"recent\":{\"c6\":0.9,\"c7\":0.6,\"c4\":0.5,\"c2\":0.1},\"weights\":[0.4,0.4,0.2],\"teacher\":\"t2\"}: exactly a third list, recent, and the weights",
  "a practice that is a list": "the practice is [{\"c6\":0.9,\"c7\":0.6,\"c4\":0.5,\"c2\":0.1},[0.4,0.4,0.2]]: exactly a third list, recent, and the weights",
  "a third list with a chunk of neither list": "the third list is {\"c6\":0.9,\"c7\":0.6,\"c4\":0.5,\"c2\":0.1,\"c9\":0.5}: how lately 1 or more of the chunks were updated, each a number from 0 to 1, as the caption says, and rings mark the names of the first three of the practice in their rows",
  "an empty third list": "the third list is {}: how lately 1 or more of the chunks were updated, each a number from 0 to 1, as the caption says, and rings mark the names of the first three of the practice in their rows",
  "a third list with a score of 1.5": "the third list is {\"c6\":0.9,\"c7\":1.5,\"c4\":0.5,\"c2\":0.1}: how lately 1 or more of the chunks were updated, each a number from 0 to 1, as the caption says, and rings mark the names of the first three of the practice in their rows",
  "a third list with a score of -0.1": "the third list is {\"c6\":0.9,\"c7\":-0.1,\"c4\":0.5,\"c2\":0.1}: how lately 1 or more of the chunks were updated, each a number from 0 to 1, as the caption says, and rings mark the names of the first three of the practice in their rows",
  "a third list with a score that is text": "the third list is {\"c6\":0.9,\"c7\":\"0.6\",\"c4\":0.5,\"c2\":0.1}: how lately 1 or more of the chunks were updated, each a number from 0 to 1, as the caption says, and rings mark the names of the first three of the practice in their rows",
  "a third list that is a list": "the third list is [0.9,0.6,0.5,0.1]: how lately 1 or more of the chunks were updated, each a number from 0 to 1, as the caption says, and rings mark the names of the first three of the practice in their rows",
  "the shop with the practice of the handbook": "the third list is {\"hr205\":1,\"hr204\":0.7,\"hr203\":0.2,\"hr201\":0.1}: how lately 1 or more of the chunks were updated, each a number from 0 to 1, as the caption says, and rings mark the names of the first three of the practice in their rows",
  "two weights": "the weights are [0.5,0.5]: three numbers from 0.01 to 0.99, the part of each list in the sum, as the caption speaks of a third list",
  "four weights": "the weights are [0.4,0.3,0.2,0.1]: three numbers from 0.01 to 0.99, the part of each list in the sum, as the caption speaks of a third list",
  "a weight of 0": "the weights are [0.4,0.4,0]: three numbers from 0.01 to 0.99, the part of each list in the sum, as the caption speaks of a third list",
  "a weight of 1": "the weights are [1,0.4,0.2]: three numbers from 0.01 to 0.99, the part of each list in the sum, as the caption speaks of a third list",
  "a weight of 0.009": "the weights are [0.4,0.4,0.009]: three numbers from 0.01 to 0.99, the part of each list in the sum, as the caption speaks of a third list",
  "a weight of 0.991": "the weights are [0.991,0.4,0.2]: three numbers from 0.01 to 0.99, the part of each list in the sum, as the caption speaks of a third list",
  "a weight that is text": "the weights are [0.4,\"0.4\",0.2]: three numbers from 0.01 to 0.99, the part of each list in the sum, as the caption speaks of a third list",
  "weights that are a record": "the weights are {\"keyword\":0.4,\"vector\":0.4,\"recent\":0.2}: three numbers from 0.01 to 0.99, the part of each list in the sum, as the caption speaks of a third list",
  "a keyword order that the sum as shipped does not keep": "as shipped the order is c2 c1 c3 c4 c5 c6 c7, and that of the keyword scores c1 c2 c3 c4 c5: the chunks of the keyword list first, in its order, and 3 or more of them, as the captions say that the sum as shipped is the keyword order, and that its first 3 are that order's",
  "a chunk of the vector list only above one of the keyword list, as shipped": "as shipped the order is c1 c2 c3 c4 c6 c7 c5, and that of the keyword scores c1 c2 c3 c4 c5: the chunks of the keyword list first, in its order, and 3 or more of them, as the captions say that the sum as shipped is the keyword order, and that its first 3 are that order's",
  "two chunks in the keyword list": "as shipped the order is c1 c2 c6 c7 c3 c4 c5, and that of the keyword scores c1 c2: the chunks of the keyword list first, in its order, and 3 or more of them, as the captions say that the sum as shipped is the keyword order, and that its first 3 are that order's",
  "no answer among the first three as shipped": "as shipped 0 of the answering chunks are among the first 3: 1, as the caption says \"1 is among them\"",
  "two answers among the first three as shipped": "as shipped 2 of the answering chunks are among the first 3: 1, as the caption says \"1 is among them\"",
  "the handbook with hr201 an answer too": "as shipped 2 of the answering chunks are among the first 3: 1, as the caption says \"1 is among them\"",
  "the best with the rule is the best of the vector list": "the best with the rule is c2, at 0.7857142857142858 on the keyword scale and 1 on the vector scale, and the best of the vector list is c2: a chunk of both lists, at 0.5 or more on each scale, and not c2, as the caption says that it is high in both lists, and names the best of the vector list beside it",
  "the best with the rule low on the vector scale": "the best with the rule is c1, at 1 on the keyword scale and 0.04651162790697666 on the vector scale, and the best of the vector list is c6: a chunk of both lists, at 0.5 or more on each scale, and not c6, as the caption says that it is high in both lists, and names the best of the vector list beside it",
  "the best with the rule just under 0.5 on the vector scale": "the best with the rule is c2, at 0.7857142857142858 on the keyword scale and 0.49767441860465117 on the vector scale, and the best of the vector list is c6: a chunk of both lists, at 0.5 or more on each scale, and not c6, as the caption says that it is high in both lists, and names the best of the vector list beside it",
  "the best with the rule just under 0.5 on the keyword scale": "the best with the rule is c2, at 0.49910714285714286 on the keyword scale and 0.9069767441860467 on the vector scale, and the best of the vector list is c6: a chunk of both lists, at 0.5 or more on each scale, and not c6, as the caption says that it is high in both lists, and names the best of the vector list beside it",
  "the best with the rule of the vector list only": "the best with the rule is a1, at null on the keyword scale and 1 on the vector scale, and the best of the vector list is a1: a chunk of both lists, at 0.5 or more on each scale, and not a1, as the caption says that it is high in both lists, and names the best of the vector list beside it",
  "the best with the rule of the keyword list only": "the best with the rule is k1, at 1 on the keyword scale and null on the vector scale, and the best of the vector list is v1: a chunk of both lists, at 0.5 or more on each scale, and not v1, as the caption says that it is high in both lists, and names the best of the vector list beside it",
  "one answer among the first three with the rule": "with the rule 1 of the answering chunks is among the first 3: 2 or more, as the caption counts them in the plural, and green rings close on them",
  "the shop with r16 no answer": "with the rule 1 of the answering chunks is among the first 3: 2 or more, as the caption counts them in the plural, and green rings close on them",
  "the handbook with hr207 an answer too, and its line as shipped of 139 characters": "the line as shipped has 139 characters: at most 133, which written from 28 px end at 865.9, within 872, 28 px from the right edge as the figure starts 28 px from the left",
  "the handbook with hr207 an answer in place of hr205": "with the rule 1 of the answering chunks is among the first 3: 2 or more, as the caption counts them in the plural, and green rings close on them",
  "a line as shipped of 134 characters": "the line as shipped has 134 characters: at most 133, which written from 28 px end at 865.9, within 872, 28 px from the right edge as the figure starts 28 px from the left",
  "five answers, four left out as shipped": "the line as shipped has 156 characters: at most 133, which written from 28 px end at 865.9, within 872, 28 px from the right edge as the figure starts 28 px from the left",
  "a practice line of 134 characters": "the line of the practice has 134 characters: at most 133, which written from 28 px end at 865.9, within 872, 28 px from the right edge as the figure starts 28 px from the left",
  "no answers and a weight of 0.6, refused at the fields first": "the input holds exactly question, weight, top, answers, keyword, vector and practice",
  "an empty question and a top of 4, refused at the question first": "the question is \"\": a text of one character or more",
  "a weight of 0.6 and a top of 4, refused at the weight first": "the weight is 0.6: 0.5, as the captions say that the two scores are added half and half",
  "a top of 4 and vector scores that are null, refused at the top first": "the top is 4: 3, as the first three chunks go to the model, and the places 1st, 2nd and 3rd drop in on each side",
  "keyword scores that are a list and a name of 8, refused at the lists first": "the keyword scores are [[\"c1\",14.2],[\"c2\",11.8],[\"c3\",9.5],[\"c4\",7.1],[\"c5\",3]]: a record of the names of chunks and their scores",
  "a name of 8 and a keyword score of -1, refused at the names first": "a chunk is named \"vector07\": 1 to 7 letters and digits, as a name is written in its row from 42 px, where 7 characters end at 86.1, clear of a score right-aligned at 126, and the captions and the lines join the names with commas and spaces",
  "a keyword score of -1 and a similarity of 1, refused at the keyword scores first": "the keyword score of c5 is -1: a number of 0 or more, as a keyword score has no upper end, and its part of a sum is drawn as a bar",
  "a similarity of 1 and an eighth chunk, refused at the similarities first": "the similarity of c6 is 1: a number from 0 to under 1 that two decimals write under 1.00, as the caption says that the similarity stays under 1, the similarities are written with two decimals, and its part of a sum is drawn as a bar",
  "an eighth chunk and a sum past the places, refused at the chunks first": "the two lists score 8 chunks: 7, as the title counts seven chunks, and for an eighth row the divider would grow down into the line as shipped, at 336 px",
  "a sum past the places and two highest scores, refused at the sums first": "the sum as shipped of c1, 10.210, ends at 509.3 px: at most 448, 4 px before the places as shipped at 452, as it is written 6 px after its bar, which grows 26 px a point from 200 px",
  "five chunks in both lists and two lowest similarities, refused at the chunks in both first": "5 chunks are in both lists: 2 to 4, as the caption says that they \"are in both lists\", and their white rings close 0.2 s apart, the fourth as they fade at 3.6 s",
  "two highest similarities and one answer, refused at the ends first": "the vector list has 2 scores written as its highest, 0.83, and 1 score as its lowest, 0.40: one of each, as rings mark the two ends of each scale, the scores are written with two decimals, and a caption names the best of the vector list",
  "one answer and no weights, refused at the answers first": "the answers are [\"c2\"]: 2 or more of the chunks, each once, as one of them is among the first three as shipped, and a red ring marks each one left out",
  "no weights and an empty third list, refused at the practice first": "the practice is {\"recent\":{}}: exactly a third list, recent, and the weights",
  "an empty third list and two weights, refused at the third list first": "the third list is {}: how lately 1 or more of the chunks were updated, each a number from 0 to 1, as the caption says, and rings mark the names of the first three of the practice in their rows",
  "two weights and a keyword order the sum does not keep, refused at the weights first": "the weights are [0.5,0.5]: three numbers from 0.01 to 0.99, the part of each list in the sum, as the caption speaks of a third list",
  "a keyword order the sum does not keep and no answer among its first three, refused at the order first": "as shipped the order is c2 c1 c3 c4 c5 c6 c7, and that of the keyword scores c1 c2 c3 c4 c5: the chunks of the keyword list first, in its order, and 3 or more of them, as the captions say that the sum as shipped is the keyword order, and that its first 3 are that order's",
  "no answer among the first three as shipped, and the best of the vector list best with the rule, refused at the first three as shipped first": "as shipped 0 of the answering chunks are among the first 3: 1, as the caption says \"1 is among them\"",
  "the best of the vector list best with the rule, and one answer among its first three, refused at the best first": "the best with the rule is c2, at 0.7857142857142858 on the keyword scale and 1 on the vector scale, and the best of the vector list is c2: a chunk of both lists, at 0.5 or more on each scale, and not c2, as the caption says that it is high in both lists, and names the best of the vector list beside it",
  "one answer among the first three with the rule and a long line, refused at the rule first": "with the rule 1 of the answering chunks is among the first 3: 2 or more, as the caption counts them in the plural, and green rings close on them",
  "an empty question and a weight of 0.6, refused at the question first": "the question is \"\": a text of one character or more",
  "a sum past the places and one chunk in both lists, refused at the sums first": "the sum as shipped of c1, 10.000, ends at 503.8 px: at most 448, 4 px before the places as shipped at 452, as it is written 6 px after its bar, which grows 26 px a point from 200 px",
  "keyword scores that are a list and vector scores that are null, refused at the keyword list first": "the keyword scores are [[\"c1\",14.2],[\"c2\",11.8],[\"c3\",9.5],[\"c4\",7.1],[\"c5\",3]]: a record of the names of chunks and their scores",
  "two highest keyword scores and two highest similarities, refused at the ends of the keyword list first": "the keyword list has 2 scores written as its highest, 14.20, and 1 score as its lowest, 3.00: one of each, as rings mark the two ends of each scale, the scores are written with two decimals, and a caption names the best of the vector list",
  "a line as shipped and a practice line both too long, refused at the line as shipped first": "the line as shipped has 134 characters: at most 133, which written from 28 px end at 865.9, within 872, 28 px from the right edge as the figure starts 28 px from the left",
  "a chunk named valueOf with a keyword score of -1, refused at the names first": "a chunk is named valueOf: not a name that every record answers to, as the figure looks each chunk up by its name in both lists, and in the list that lacks valueOf it would find the record's own valueOf",
  "a similarity of 1.2": "the similarity of c6 is 1.2: a number from 0 to under 1 that two decimals write under 1.00, as the caption says that the similarity stays under 1, the similarities are written with two decimals, and its part of a sum is drawn as a bar",
  "an input with a seed in place of its practice": "the input holds exactly question, weight, top, answers, keyword, vector and practice",
  "the handbook with hr206 in the vector list too": "5 chunks are in both lists: 2 to 4, as the caption says that they \"are in both lists\", and their white rings close 0.2 s apart, the fourth as they fade at 3.6 s",
};
const KEYS = [
  ['fields', /^the input holds exactly /],
  ['question', /^the question is /],
  ['weight', /^the weight is /],
  ['top', /^the top is /],
  ['lists', /^the (keyword|vector) scores are /],
  ['names', /^a chunk is named /],
  ['keyword', /^the keyword score of /],
  ['vector', /^the similarity of /],
  ['chunks', /^the two lists score /],
  ['sums', /^the sum as shipped of /],
  ['both', /^\d+ chunks? (is|are) in both lists: /],
  ['ends', /^the (keyword|vector) list has /],
  ['answers', /^the answers are /],
  ['practice', /^the practice is /],
  ['recent', /^the third list is /],
  ['weights', /^the weights are /],
  ['order', /^as shipped the order is /],
  ['shipped', /^as shipped \d+ of the answering chunks /],
  ['best', /^the best with the rule is /],
  ['rule', /^with the rule \d+ of the answering chunks /],
  ['line', /^the line (as shipped|of the practice) has /],
]
const keyOf = (message) => {
  const found = KEYS.filter(([, pattern]) => pattern.test(message));
  assert.equal(found.length, 1, `one limit names: ${message}`);
  return found[0][0];
};

test('the further inputs are drawn only within the limits: each input at an edge is drawn, or refused with its reason', () => {
  assert.equal(PREFIX, 'these scores cannot be drawn truthfully: ');
  assert.deepEqual([LIMIT_CASES.length, new Set(LIMIT_CASES.map(({ name }) => name)).size], [184, 184]);
  const refused = {};
  const drawn = [];
  for (const entry of LIMIT_CASES) {
    const { name } = entry;
    const input = inputOf(entry);
    let built;
    try { built = buildTrace(input); } catch (error) {
      assert.ok(error instanceof RangeError && error.message.startsWith(PREFIX), `${name}: ${error.message}`);
      refused[name] = error.message.slice(PREFIX.length);
      assert.equal(keyOf(refused[name]), entry.key, `${name}: refused at ${entry.key}`);
      continue;
    }
    assert.equal(entry.key, null, `${name} is drawn`);
    drawn.push(name);
    // A search drawn at an edge is traced as it is worked out here, every condition holds of it, its captions say
    // what those come to, it finishes on the texts that gives, it keeps every text and mark on the canvas and apart,
    // and at every quarter second its dots and rings are those its steps call for, each ring on what it marks.
    traceHolds(built, input, name);
    claimsHold(input, name);
    const replay = replayOf(input, null, name);
    assert.deepEqual(replay.timeline.beats.map((beat) => beat.caption), captionsFor(input), `${name}: the captions say what the search comes to`);
    sameTexts(drawnFor(replay, replay.timeline.duration).texts, finishedTextsFor(replay), name);
    keepsApart(replay, name, [...stepEnds(replay), replay.timeline.duration]);
    for (let t = 0; t <= replay.timeline.duration + 1e-9; t += 0.25) {
      const paths = drawnFor(replay, t).paths.map((item) => [item.kind, ...item.box.map(micro), item.color, micro(item.alpha)]);
      assert.deepEqual(paths, pathsAt(replay.at(t), replay), `${name} at ${t.toFixed(2)}: the dots and the rings`);
    }
  }
  assert.deepEqual(refused, REFUSALS);
  assert.equal(drawn.length, 39, 'Thirty-nine inputs at an edge are drawn');
  assert.deepEqual(new Set(Object.values(refused).map(keyOf)), new Set(KEYS.map(([key]) => key)), 'every limit refuses an input first');
  // The rows stand 30 px apart from 96 px: for seven the divider grows down to 306 px, and for an eighth it would reach
  // the line as shipped at 336. A name of 7 characters written from 42 px ends at 86.1, clear of a score of five
  // characters right-aligned at 126, which starts at 94.5. The widest sum as shipped allowed ends at 448, 4 px before the
  // places as shipped at 452. A line at the foot of 133 characters written from 28 px ends at 865.9, within 872, 28 px
  // from the right edge, and one of 134 at 872.2. The fourth white ring closes 0.2 s after the third, at 3.6 s, as the
  // rings fade; a fifth would still be closing.
  const em = 0.6 * 10.5;
  assert.deepEqual([rowTop(CHUNKS), rowTop(CHUNKS + 1)], [306, 336]);
  assert.ok(close(42 + 7 * em, 86.1) && close(126 - 5 * em, 94.5) && close(28 + LONGEST_LINE * em, 865.9) && close(28 + (LONGEST_LINE + 1) * em, 872.2));
  assert.ok(28 + LONGEST_LINE * em <= RIGHT && 28 + (LONGEST_LINE + 1) * em > RIGHT && RIGHT === W - 28 && close(CHAR, em));
  assert.deepEqual([PLACES_CLEAR, RIGHT, CHUNKS, FEWEST_IN_BOTH, MOST_IN_BOTH, LONGEST_LINE], [448, 872, 7, 2, 4, 133]);
  assert.deepEqual(Array.from({ length: MOST_IN_BOTH + 1 }, (_, place) => micro(2.7 + place * 0.2 + 0.3)), [3, 3.2, 3.4, 3.6, 3.8]);
});

// The sweep of the count tests, the same in both suites: the seven chunks p1 to p7, each in the keyword list, the vector
// list or both, with the same scores; the lesson's shape (p1, p2 and p3 in both lists, p4 and p5 in the keyword list
// only, p6 and p7 in the vector list only) with every set of answering chunks, the names of two, seven or eight
// characters; and the same shape with every list of two or three weights from 0, 0.01, 0.35, 0.99, 1 and
// 0.30000000000000004, and every list of four from 0.01 and 0.35.
const SWEEP_KEYWORD = [14.2, 11.8, 9.5, 7.1, 3.0, 5.3, 1.6];
const SWEEP_VECTOR = [0.42, 0.79, 0.40, 0.31, 0.22, 0.83, 0.71];
const SWEEP_SHAPE = [2, 2, 2, 0, 0, 1, 1];     // 0 the keyword list only, 1 the vector list only, 2 both
const SWEEP_WEIGHTS = [0, 0.01, 0.35, 0.99, 1, 0.30000000000000004];
const sweepNames = (size) => Array.from({ length: 7 }, (_, place) => `p${place + 1}`.padEnd(size, 'x'));
const sweepSearch = (shape, names, answers, weights) => ({
  question: 'Which chunk answers the question?', weight: 0.5, top: 3, answers: answers.map((place) => names[place]),
  keyword: Object.fromEntries(names.flatMap((name, place) => (shape[place] === 1 ? [] : [[name, SWEEP_KEYWORD[place]]]))),
  vector: Object.fromEntries(names.flatMap((name, place) => (shape[place] === 0 ? [] : [[name, SWEEP_VECTOR[place]]]))),
  practice: { recent: { [names[5]]: 0.9, [names[6]]: 0.6, [names[3]]: 0.5, [names[1]]: 0.1 }, weights: [...weights] },
});
const sweepLists = (values, count) => (count === 0 ? [[]] : sweepLists(values, count - 1).flatMap((head) => values.map((value) => [...head, value])));
const SWEEP = [];
for (let code = 0; code < 3 ** 7; code += 1) {
  const shape = Array.from({ length: 7 }, (_, place) => Math.floor(code / 3 ** place) % 3);
  SWEEP.push(['shapes', `the shape ${shape.join('')}`, sweepSearch(shape, sweepNames(2), [1, 5], [0.4, 0.4, 0.2])]);
}
for (const size of [2, 7, 8]) {
  for (let mask = 1; mask < 2 ** 7; mask += 1) {
    SWEEP.push(['answers', `names of ${size}, the answers ${mask}`, sweepSearch(SWEEP_SHAPE, sweepNames(size), [0, 1, 2, 3, 4, 5, 6].filter((place) => (mask >> place) & 1), [0.4, 0.4, 0.2])]);
  }
}
for (const weights of [...sweepLists(SWEEP_WEIGHTS, 2), ...sweepLists(SWEEP_WEIGHTS, 3), ...sweepLists([0.01, 0.35], 4)]) {
  SWEEP.push(['weights', `the weights ${weights.join(' ')}`, sweepSearch(SWEEP_SHAPE, sweepNames(2), [1, 5], weights)]);
}
// Every search of the seven chunks p1 to p7, each in the keyword list, the vector list or both; the lesson's shape with
// every set of answering chunks, the names of two, seven or eight characters; and with every list of two or three
// weights from 0, 0.01, 0.35, 0.99, 1 and 0.30000000000000004, and every list of four from 0.01 and 0.35: the model draws
// exactly those every condition holds of, worked out here, and refuses every other. Every caption is read at 60
// characters a second at most, and the picture keeps every text and mark on the canvas, every text within 872 px, and
// all of them apart.
test('the further inputs: every search the limits allow is drawn at a reading pace and fits the canvas, and every other is refused', () => {
  const swept = { shapes: 0, answers: 0, weights: 0 };
  const allowed = { shapes: 0, answers: 0, weights: 0 };
  const longest = { shipped: 0, practice: 0 };
  let fastest = 0;
  for (const [kind, what, input] of SWEEP) {
    swept[kind] += 1;
    if (!drawable(input)) {
      assert.throws(() => buildTrace(input), (error) => error instanceof RangeError && error.message.startsWith(PREFIX), `${what}: refused`);
      continue;
    }
    allowed[kind] += 1;
    const replay = replayOf(input, null, what);
    traceHolds(replay.trace, input, what);
    claimsHold(input, what);
    assert.deepEqual(replay.timeline.beats.map((beat) => beat.caption), captionsFor(input), what);
    for (const beat of replay.timeline.beats) fastest = Math.max(fastest, beat.caption.length / beat.duration);
    const w = workedOut(input);
    longest.shipped = Math.max(longest.shipped, shippedTextOf(w, input.answers).length);
    longest.practice = Math.max(longest.practice, practiceTextOf(w).length);
    keepsApart(replay, what, [...stepEnds(replay), replay.timeline.duration]);
  }
  assert.deepEqual(swept, { shapes: 2187, answers: 381, weights: 268 });
  assert.deepEqual(allowed, { shapes: 323, answers: 10, weights: 64 }, 'the counts allowed');
  assert.deepEqual(longest, { shipped: 128, practice: 129 }, 'the longest lines at the foot in the sweep');
  assert.ok(fastest <= 60, `the fastest caption is read at ${fastest.toFixed(2)} characters a second`);
});
