// The lesson animation must replay the real sums: its trace is compared with
// the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, weightedSum, scaled, fused, fusedShipped, fusedAll, ranked, found, rowY, SHIPPED_X, SHIPPED_PER_UNIT, RULE_X, RULE_PER_UNIT, W, H } from '../scenarios/scale-scores-before-adding-two-rankings/visuals/scoreFusionModel.js';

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
