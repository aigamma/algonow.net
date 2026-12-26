// The lesson animation must replay the real walk: its trace is compared with
// the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, byScore, topShipped, topCapped, topCappedFilled, count, answering, TINT, COLUMN, CELL_WIDTH, BAR_X, PER_SCORE, rowY, ROW, W, H } from '../scenarios/cap-retrieved-chunks-per-document/visuals/documentCapModel.js';

const at = (relative) => new URL(`../scenarios/cap-retrieved-chunks-per-document/python/fixtures/${relative}`, import.meta.url);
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
const { scored: SCORED, answers: ANSWERS, k: K, cap: CAP } = data;
const idsOf = (chunks) => chunks.map((chunk) => chunk.id);
const SHIPPED = ['handbook#12', 'handbook#13', 'handbook#07', 'refund-policy#2', 'handbook#14'];
const RULE = ['handbook#12', 'handbook#13', 'refund-policy#2', 'billing-faq#4', 'release-notes#5'];
const PASSED = ['handbook#07', 'handbook#14', 'handbook#03', 'handbook#21'];
const near = (one, other) => Math.abs(one - other) < 1e-9;
// The capped list another way: the best chunks of every document first, and then the best of that pool.
function cappedAnotherWay(scored, k, cap) {
  const pool = [];
  for (const document of new Set(scored.map((chunk) => chunk.document))) pool.push(...byScore(scored.filter((chunk) => chunk.document === document)).slice(0, Math.max(cap, 0)));
  return idsOf(byScore(pool).slice(0, k));
}
// A context that writes down the text and the rectangles that are drawn, with their color and how solid they are.
function recorder() {
  const calls = new Set();
  const written = [];
  const rects = [];
  const state = { globalAlpha: 1 };
  const ctx = new Proxy({}, {
    get: (target, name) => (name === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(name));
      if (name === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle, alpha: state.globalAlpha });
      if (name === 'fillRect') rects.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.fillStyle, alpha: state.globalAlpha });
      return undefined;
    }),
    set: (target, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written, rects };
}
const placeOf = (y) => Math.round((y - rowY(0)) / ROW);
// The rows that one column marks as in the context, read back from what was drawn at full strength.
const cellsOf = (drawn, x) => drawn.rects.filter((rect) => near(rect.x, x) && rect.w === CELL_WIDTH && rect.alpha === 1 && rect.y < 340).map((rect) => placeOf(rect.y - 2));

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual(idsOf(byScore([...SCORED].reverse())), idsOf(SCORED), 'the best score first, whatever the order they come in');
  const equal = [{ id: 'b#1', document: 'b', score: 0.7 }, { id: 'a#2', document: 'a', score: 0.7 }, { id: 'a#1', document: 'a', score: 0.7 }, { id: 'c#1', document: 'c', score: 0.9 }];
  assert.deepEqual(idsOf(byScore(equal)), ['c#1', 'a#1', 'a#2', 'b#1'], 'equal scores by id');
  assert.deepEqual([idsOf(topShipped(SCORED, K)), idsOf(topCapped(SCORED, K, CAP))], [SHIPPED, RULE]);
  for (let k = 0; k <= 13; k += 1) for (let cap = -1; cap <= 8; cap += 1) assert.deepEqual(idsOf(topCapped(SCORED, k, cap)), cappedAnotherWay(SCORED, k, cap), `room for ${k}, a cap of ${cap}`);
  assert.deepEqual([idsOf(topCapped(SCORED, K, 4)), idsOf(topCapped(SCORED, K, 1)), topCapped(SCORED, K, -1)], [SHIPPED, ['handbook#12', 'refund-policy#2', 'billing-faq#4', 'release-notes#5'], []]);
  assert.deepEqual([count(topShipped(SCORED, K), 'handbook'), answering(topShipped(SCORED, K), ANSWERS), count(topCapped(SCORED, K, CAP), 'handbook'), answering(topCapped(SCORED, K, CAP), ANSWERS)], [4, 1, 2, 2]);
  assert.deepEqual(idsOf(topCappedFilled(SCORED, K, 1)), ['handbook#12', 'handbook#13', 'refund-policy#2', 'billing-faq#4', 'release-notes#5']);
  assert.deepEqual(idsOf(topCappedFilled(SCORED, 7, 1)), ['handbook#12', 'handbook#13', 'handbook#07', 'refund-policy#2', 'handbook#14', 'billing-faq#4', 'release-notes#5']);
  assert.deepEqual(idsOf(topCappedFilled(SCORED, K, CAP)), RULE, 'when the cap leaves no place free, nothing is filled in');
  assert.deepEqual([SCORED.length, SCORED[0].id, SCORED[11].id], [12, 'handbook#12', 'billing-faq#1'], 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty-one seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['intro', 'answers', 'shipped', 'walk', 'result', 'cost', 'practice']);
});

test('captions state the measured results, in the names the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['12 chunks in order of score. 7 of them are from one long handbook',
    '2 chunks answer the question. They stand at places 4 and 7',
    'the 5 best scores go into the context: 4 of them from the handbook, and 1 of the 2 chunks that answer',
    'when its document already has 2 in the context: handbook#07, handbook#14, handbook#03, and handbook#21',
    'The 5 places now go to 4 documents: 2 chunks from the handbook, and 2 of the 2 that answer',
    'handbook#07 at 0.79 and handbook#14 at 0.76 stay outside, for chunks at 0.73 and 0.66',
    'with a cap of 1 the documents fill 4 of the 5 places. The change fills the last one with handbook#13']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ['12 scored chunks from 4 documents; room for 5 in the context, and 2 chunks answer the question',
    '  handbook#07      0.79             refund-policy#2  0.77  answers',
    '  refund-policy#2  0.77  answers    billing-faq#4    0.73  answers',
    'as shipped:    4 of 5 chunks are from the handbook, and 1 of 2 answering chunks is in the context',
    'with the rule: 2 of 5 chunks are from the handbook, and 2 of 2 answering chunks are in the context']) assert.ok(output.includes(printed), printed);
  for (const printed of ['at most 1 chunk from a document: the cap alone fills 4 of the 5 places', '  handbook#13      0.80  filled in']) assert.ok(practiceOutput.includes(printed), printed);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('at the end of every step each column marks the chunks that its function chose', () => {
  const places = (names) => names.map((name) => idsOf(SCORED).indexOf(name));
  const want = {
    intro: { listed: 12, tagged: 0, shipped: [], rule: [], passed: [] },
    answers: { listed: 12, tagged: 2, shipped: [], rule: [], passed: [] },
    shipped: { listed: 12, tagged: 2, shipped: places(SHIPPED), rule: [], passed: [] },
    walk: { listed: 12, tagged: 2, shipped: places(SHIPPED), rule: places(RULE), passed: places(PASSED) },
  };
  for (const kind of ['result', 'cost', 'practice']) want[kind] = want.walk;
  for (const kind of kinds) {
    const drawn = recorder();
    drawScene(drawn.ctx, scene(endOf(kind)));
    const names = drawn.written.filter((entry) => idsOf(SCORED).includes(entry.text) && entry.alpha === 1 && entry.y < 340);
    assert.equal(names.length, want[kind].listed, `the chunks listed at the end of ${kind}`);
    assert.equal(drawn.written.filter((entry) => entry.text === 'answers' && entry.alpha === 1).length, want[kind].tagged);
    assert.deepEqual(cellsOf(drawn, COLUMN.shipped).sort((one, other) => one - other), [...want[kind].shipped].sort((one, other) => one - other), `what shipped at the end of ${kind}`);
    assert.deepEqual(cellsOf(drawn, COLUMN.rule).sort((one, other) => one - other), [...want[kind].rule].sort((one, other) => one - other), `the rule at the end of ${kind}`);
    const over = drawn.written.filter((entry) => entry.text === 'passed over' && entry.alpha === 1).map((entry) => placeOf(entry.y - 14));
    assert.deepEqual(over.sort((one, other) => one - other), [...want[kind].passed].sort((one, other) => one - other), `the chunks passed over at the end of ${kind}`);
  }
  const end = recorder();
  drawScene(end.ctx, scene(timeline.duration));
  assert.deepEqual(end.written.filter((entry) => entry.text === 'answers').map((entry) => placeOf(entry.y - 14)), [3, 6], 'the mark stands at the fourth and the seventh chunk');
  for (const [place, chunk] of SCORED.entries()) {
    const bar = end.rects.find((rect) => near(rect.x, BAR_X) && near(rect.y, rowY(place) + 5));
    assert.ok(bar && near(bar.w, chunk.score * PER_SCORE) && bar.color === TINT[chunk.document], `${chunk.id} has a bar as long as its score, in the color of its document`);
  }
  assert.equal(new Set(Object.values(TINT)).size, 4, 'four documents, four colors');
});

test('the rule walks in order of score, and never marks more than the functions chose', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where = `at ${t.toFixed(2)}`;
    if (now.tagged > 0) assert.ok(near(now.listed, 12), `the list is whole before the answers are marked ${where}`);
    if (now.taken > 0) assert.equal(now.tagged, 1, where);
    if (now.shippedLine > 0) assert.ok(near(now.taken, K), where);
    if (now.walked > 0) assert.equal(now.shippedLine, 1, `what shipped is told in full before the rule begins ${where}`);
    if (now.ruleLine > 0) assert.ok(near(now.walked, now.reached), where);
    if (now.costLine > 0) assert.equal(now.ruleLine, 1, where);
    if (now.practiceLine > 0) assert.equal(now.costLine, 1, where);
    assert.ok(now.walked <= now.reached + 1e-9 && now.taken <= K + 1e-9);
  }
  assert.equal(scene(0).reached, 9, 'the walk reaches nine chunks: five that go in, and four that are passed over');
  const half = recorder();
  drawScene(half.ctx, scene(beatOf('walk').start + 2.1));
  const inContext = cellsOf(half, COLUMN.rule);
  const over = half.written.filter((entry) => entry.text === 'passed over' && entry.alpha === 1).map((entry) => placeOf(entry.y - 14));
  const reached = Math.max(...inContext, ...over);
  assert.ok(reached >= 2 && reached < 8, 'half way through the walk, the upper rows are decided and the lower ones are not');
  for (let place = 0; place <= reached; place += 1) assert.ok(inContext.includes(place) || over.includes(place), `row ${place + 1} is decided before the rows below it`);
});

test('the final scene holds both contexts, the chunks passed over, and the practice line', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual([end.tagged, end.shippedLine, end.ruleLine, end.costLine, end.practiceLine], Array(5).fill(1));
  assert.deepEqual([end.listed, end.taken, end.walked, end.reached], [12, 5, 9, 9]);
  assert.deepEqual([end.shipped, end.rule], [{ ids: SHIPPED, handbook: 4, answering: 1 }, { ids: RULE, handbook: 2, answering: 2 }]);
  assert.deepEqual(end.chunks.filter((chunk) => chunk.passed).map((chunk) => chunk.id), PASSED);
  assert.deepEqual(end.chunks.filter((chunk) => !chunk.rule && !chunk.passed).map((chunk) => chunk.id), ['refund-policy#1', 'handbook#02', 'billing-faq#1'], 'three chunks are below the place where the walk stops');
  assert.deepEqual(end.practice, { strict: 4, filled: ['handbook#13'], ids: ['handbook#12', 'handbook#13', 'refund-policy#2', 'billing-faq#4', 'release-notes#5'] });
});

test('every sampled moment is consistent: twelve rows, values in range, and steps that only add', () => {
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    assert.ok(now.caption.length > 20, `caption at ${t}`);
    assert.equal(now.chunks.length, 12);
    const values = [now.listed, now.tagged, now.taken, now.walked, now.shippedLine, now.ruleLine, now.costLine, now.practiceLine];
    for (const value of [now.tagged, now.shippedLine, now.ruleLine, now.costLine, now.practiceLine]) assert.ok(value >= 0 && value <= 1);
    assert.ok(now.listed >= 0 && now.listed <= 12 && now.taken >= 0 && now.walked >= 0);
    if (before) values.forEach((value, index) => assert.ok(value >= before[index] - 1e-9, `nothing is taken back at ${t}`));
    before = values;
  }
  assert.deepEqual([scene(0).listed, scene(0).taken, scene(0).walked], [0, 0, 0]);
});

test('drawScene writes the results into the finished picture, and runs against a bare 2D context at sampled moments', () => {
  const { ctx, calls, written } = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  written.length = 0;
  drawScene(ctx, scene(timeline.duration));
  for (const needed of ['fillRect', 'fillText']) assert.ok(calls.has(needed), needed);
  const texts = written.map((entry) => entry.text);
  for (const text of ['chunk', 'score', 'as shipped: the 5 best', 'with the rule:', 'at most 2 from a document', 'answers', 'in the context', 'passed over', '0.82', '0.58',
    'as shipped: 4 of 5 chunks are from the handbook, and 1 of the 2 answering chunks is in the context',
    'with the rule: 2 of 5 chunks are from the handbook, and 2 of the 2 answering chunks are in the context',
    'the price: chunks at 0.79 and 0.76 stay outside, for chunks at 0.73 and 0.66',
    'practice: with a cap of 1, 4 of 5 places are filled; the change gives the last one to handbook#13',
    'handbook', 'refund-policy', 'billing-faq', 'release-notes']) assert.ok(texts.includes(text), text);
  for (const chunk of SCORED) assert.equal(texts.filter((text) => text === chunk.id).length, 1, `${chunk.id} is listed once`);
  assert.deepEqual([texts.filter((text) => text === 'in the context').length, texts.filter((text) => text === 'passed over').length, texts.filter((text) => text === 'answers').length], [10, 4, 2]);
  assert.deepEqual(written.filter((entry) => entry.text === 'passed over').map((entry) => entry.color), Array(4).fill('#e2606c'), 'passed over is written in red');
});
