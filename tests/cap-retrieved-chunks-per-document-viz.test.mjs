// The lesson animation must replay the real walk: its trace is compared with
// the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, byScore, topShipped, topCapped, topCappedFilled, count, answering, TINT, COLUMN, CELL_WIDTH, BAR_X, PER_SCORE, rowY, ROW, W, H, TALLY, priceX, PRACTICE_X } from '../scenarios/cap-retrieved-chunks-per-document/visuals/documentCapModel.js';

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

// ---------------------------------------------------------------- the motion
// The bars grow to their scores, each chunk taken into a context grows into its column, the rule's cursor walks down
// the list, a tally by document grows with every chunk taken, the price is a mark that goes from each chunk that
// leaves the context to the one that takes its place, and the practice marks slide in. These tests hold it to the trace.
const drawnAt = (seconds) => { const drawn = recorder(); drawScene(drawn.ctx, scene(seconds)); return drawn; };
const SPAN = (kind) => { const list = []; for (let local = 0; local <= beatOf(kind).duration + 1e-9; local += 0.05) list.push(beatOf(kind).start + local); return list; };
const byDocument = (rows) => Object.fromEntries(Object.keys(TINT).map((document) => [document, rows.filter((place) => SCORED_SORTED[place].document === document).length]).filter(([, n]) => n > 0));
const SCORED_SORTED = byScore(SCORED);
const rowsOf = (names) => names.map((name) => SCORED_SORTED.findIndex((chunk) => chunk.id === name));

test('the score bars grow to their scores, one row after another, and only grow', () => {
  let before = null;
  for (const t of SPAN('intro')) {
    const widths = SCORED_SORTED.map((chunk, place) => { const bar = drawnAt(t).rects.find((rect) => near(rect.x, BAR_X) && near(rect.y, rowY(place) + 5)); return bar ? bar.w : 0; });
    widths.forEach((w, place) => assert.ok(w <= SCORED_SORTED[place].score * PER_SCORE + 1e-9, `row ${place} never passes its score`));
    if (before) widths.forEach((w, place) => assert.ok(w >= before[place] - 1e-9, `row ${place} only grows at ${t}`));
    for (let place = 1; place < 12; place += 1) assert.ok(widths[place] / SCORED_SORTED[place].score <= widths[place - 1] / SCORED_SORTED[place - 1].score + 1e-9, `row ${place} is no further along than the row above at ${t}`);
    before = widths;
  }
  assert.ok(SPAN('intro').some((t) => { const w = drawnAt(t).rects.find((rect) => near(rect.x, BAR_X) && near(rect.y, rowY(0) + 5)); return w && w.w > 10 && w.w < SCORED_SORTED[0].score * PER_SCORE - 10; }), 'a bar is seen half grown');
});

test('as shipped the five best grow into the context one after another, and a tally by document counts them as they come', () => {
  const growing = (t, x) => drawnAt(t).rects.filter((rect) => near(rect.x, x) && rect.h === ROW - 4 && rect.w > 0 && rect.w < CELL_WIDTH).map((rect) => placeOf(rect.y - 2));
  let order = [];
  for (const t of SPAN('shipped')) for (const place of growing(t, COLUMN.shipped)) if (!order.includes(place)) order.push(place);
  assert.deepEqual(order, rowsOf(SHIPPED), 'the cells grow in order of score, and only for the chunks that shipped');
  const tally = (t, side) => {
    const drawn = drawnAt(t);
    return Object.fromEntries(Object.keys(TINT).map((document, row) => [document, drawn.rects.filter((rect) => rect.h === 4 && near(rect.y, TALLY.top + row * TALLY.row + side * 6) && near(rect.w, TALLY.segment)).length]).filter(([, n]) => n > 0));
  };
  assert.deepEqual(tally(endOf('shipped'), 0), byDocument(rowsOf(SHIPPED)), 'red: four from the handbook and one from the refund policy');
  assert.deepEqual(tally(endOf('walk'), 1), byDocument(rowsOf(RULE)), 'green: two from the handbook, and one from each other document');
  assert.ok(Object.values(tally(endOf('walk'), 1)).every((n) => n <= CAP), 'no document has more than the cap with the rule');
  assert.deepEqual([tally(beatOf('shipped').start + 0.3, 0), tally(endOf('shipped'), 1)], [{}, {}], 'nothing is counted before it is taken');
});

test('the rule walks a cursor down the list, never back, and decides each row as it passes', () => {
  let last = -1;
  for (const t of SPAN('walk')) {
    const now = scene(t);
    if (now.cursor === null) continue;
    assert.ok(now.cursor > last && now.cursor < now.reached, `the cursor goes down at ${t}`);
    last = now.cursor;
    const drawn = drawnAt(t);
    const decided = [...cellsOf(drawn, COLUMN.rule), ...drawn.written.filter((entry) => entry.text === 'passed over' && entry.alpha === 1).map((entry) => placeOf(entry.y - 14))];
    assert.ok(decided.every((place) => place < now.cursor), `no row below the cursor is decided at ${t}`);
    const marker = drawn.rects.find((rect) => near(rect.x, COLUMN.rule - 8) && rect.w === 3);
    assert.ok(marker && near(marker.y, rowY(now.cursor) + 2), `the cursor is drawn where it stands at ${t}`);
  }
  assert.ok(last > 8, 'the walk reaches the ninth chunk');
  assert.deepEqual([scene(endOf('walk')).cursor, scene(beatOf('walk').start + 0.3).cursor], [null, null]);
});

test('the price: a mark goes from each chunk that leaves the context down to the chunk that takes its place', () => {
  const out = SCORED_SORTED.map((chunk, place) => (SHIPPED.includes(chunk.id) && !RULE.includes(chunk.id) ? place : -1)).filter((place) => place >= 0);
  const brought = SCORED_SORTED.map((chunk, place) => (RULE.includes(chunk.id) && !SHIPPED.includes(chunk.id) ? place : -1)).filter((place) => place >= 0);
  assert.deepEqual([out, brought], [[2, 4], [6, 8]], 'handbook#07 and handbook#14 leave; billing-faq#4 and release-notes#5 come in');
  const marks = (t) => drawnAt(t).rects.filter((rect) => rect.w === 7 && rect.h === 7).map((rect) => [rect.x + 3, rect.y + 3]);
  assert.deepEqual(marks(endOf('cost')), out.map((from, index) => [priceX(index), rowY(brought[index]) + 10]));
  assert.deepEqual(marks(endOf('result')), []);
  for (const [index, from] of out.entries()) {
    let last = -Infinity;
    for (const t of SPAN('cost')) {
      const mark = marks(t).find(([x]) => near(x, priceX(index)));
      if (!mark) continue;
      assert.ok(mark[1] >= rowY(from) + 10 - 1e-9 && mark[1] <= rowY(brought[index]) + 10 + 1e-9 && mark[1] >= last - 1e-9, `mark ${index} goes down its way at ${t}`);
      last = mark[1];
    }
  }
});

test('the practice marks slide in for the chunks that a cap of 1 chooses, and the free place is filled last', () => {
  const strict = topCapped(SCORED, K, 1).map((chunk) => SCORED_SORTED.findIndex((item) => item.id === chunk.id));
  const filled = topCappedFilled(SCORED, K, 1).map((chunk) => SCORED_SORTED.findIndex((item) => item.id === chunk.id)).filter((place) => !strict.includes(place));
  assert.deepEqual([strict, filled], [[0, 3, 6, 8], [1]]);
  const marks = (t) => drawnAt(t).rects.filter((rect) => rect.x >= PRACTICE_X.to - 1e-9 && rect.color === '#f0b94b' && (rect.w === 10 || rect.w === 2)).map((rect) => [placeOf(rect.y - 5), rect.x, rect.w, rect.h]);
  const end = marks(timeline.duration);
  assert.deepEqual([...new Set(end.filter(([, , w, h]) => w === 10 && h === 10).map(([place]) => place))].sort((a, b) => a - b), strict);
  assert.deepEqual([...new Set(end.filter(([, , w, h]) => !(w === 10 && h === 10)).map(([place]) => place))], filled, 'the filled place has a hollow mark');
  assert.ok(end.every(([, x, w]) => near(x, PRACTICE_X.to) || near(x, PRACTICE_X.to + 8) || w === 10), 'every mark has arrived');
  const half = marks(beatOf('practice').start + 1.2);
  assert.ok(half.some(([, x]) => x > PRACTICE_X.to + 1), 'a mark is seen on its way');
  assert.deepEqual(marks(endOf('cost')), []);
});

// ---------------------------------------------------------- further inputs

// After each rest the figure replays two further sets of twelve scored chunks (alternate-inputs.json) from the same four
// documents, with room for five and a cap of two: a question about a bill that went up after an update, whose chunks
// that answer stand at places 3 and 10, so that the rule passes over five chunks of the handbook; then a question about
// a refund for an annual plan, whose chunks that answer stand at places 5 and 8, so that the rule passes over a chunk of
// the billing FAQ too. Their traces (alternate-traces.json) are what the Python suite derives from the real functions.
// The tests below hold each to what the lesson's own chunks are held to, against what is worked out here apart from the
// model: the two contexts, the walk, the price and the practice, the captions, and the picture, written again from the
// published steps.
import { createHash } from 'node:crypto';
import { frame, micro } from './helpers/lesson-motion.mjs';
import { PREFIX, FIELDS, CHUNK_FIELDS, COUNT, PLACES, CAP as CAP_DRAWN, DOCUMENTS, LONGEST, SCORES } from '../scenarios/cap-retrieved-chunks-per-document/visuals/documentCapModel.js';

const ALTERNATES = JSON.parse(fs.readFileSync(at('alternate-inputs.json'), 'utf8'));
const ALTERNATE_TRACES = JSON.parse(fs.readFileSync(at('alternate-traces.json'), 'utf8'));
const replayOf = (input, stored, label) => {
  const built = buildTrace(input);
  const laid = buildTimeline(built);
  return { label, data: input, trace: built, stored, timeline: laid, at: (seconds) => sceneAt(laid, built, input, seconds) };
};
const lessonReplay = replayOf(data, expected, "the lesson's chunks");
const FURTHER_LABELS = ['the bill that went up', 'the refund for an annual plan'];
const further = () => ALTERNATES.map((input, index) => replayOf(input, ALTERNATE_TRACES[index], FURTHER_LABELS[index]));
const drawnFor = (replay, seconds) => frame(W, H, replay.at, drawScene, seconds);
const KINDS = ['intro', 'answers', 'shipped', 'walk', 'result', 'cost', 'practice'];
const SECONDS = { intro: 4.2, answers: 4.0, shipped: 4.4, walk: 5.0, result: 4.4, cost: 4.2, practice: 4.4 };
const INK_COLOR = '#e9edf6', DIM_COLOR = '#9aa5bd', BG_COLOR = '#0d1119', GREEN_COLOR = '#62d98a', AMBER_COLOR = '#f0b94b', RED_COLOR = '#e2606c';
const CELL_COLOR = '#3a2d2f', FRESH_COLOR = '#1f4a36';
// The four documents in the order of the key, each with its color.
const TINTS = { handbook: '#8696b8', 'refund-policy': '#b78cff', 'billing-faq': '#5fd4d0', 'release-notes': '#d98ec2' };
const DOCS = Object.keys(TINTS);
const TITLE = 'twelve chunks in order of score, and which five go into the context';
// The list, written here again: the row of a chunk 20 px below the one before, from 92; its place written right-aligned
// at 44 px and its id from 56, sliding in from 32; its bar from 196, 200 px a point, 10 high and 5 px down the row, with
// its score 8 px past the end; the mark of a chunk that answers at 416, sliding in from 446; a cell 118 px wide and 16
// high, 2 px down the row, at 484 as shipped and at 680 with the rule, its words 8 px in and 14 down; the note of a chunk
// passed over at 688, sliding in from 704; the cursor of the rule 3 px wide at 672.
const rowAt = (place) => 92 + 20 * place;
const idOf = (chunk) => chunk.id;

// ------------------------------------------------ worked out apart from the model: the two contexts

// The chunks in order of score: the best first, and of two equal scores the smaller id.
const rankOf = (scored) => [...scored].sort((one, other) => (one.score === other.score ? (one.id < other.id ? -1 : 1) : other.score - one.score));
// A score written with two decimals, from its hundredths.
const scoreText = (score) => {
  const hundredths = Math.round(score * 100);
  return `${Math.floor(hundredths / 100)}.${String(hundredths % 100).padStart(2, '0')}`;
};
// What each way puts in the context, worked out another way than the walk: as shipped the five best; with the rule the
// best two of each document, and then the best five of that pool. The rule passes over every chunk outside it that
// stands above the last chunk it takes. With a cap of 1 each document gives its best chunk, and the practice fills the
// places left with the best of the chunks that were passed over.
const workedOut = (input) => {
  const ranked = rankOf(input.scored);
  const bestOf = (cap) => rankOf(DOCS.flatMap((document) => ranked.filter((chunk) => chunk.document === document).slice(0, cap)));
  const shipped = ranked.slice(0, input.k);
  const rule = bestOf(input.cap).slice(0, input.k);
  const last = Math.max(...rule.map((chunk) => ranked.indexOf(chunk)));
  const passed = ranked.filter((chunk, place) => !rule.includes(chunk) && place < last);
  const strict = bestOf(1).slice(0, input.k);
  const filled = ranked.filter((chunk) => !strict.includes(chunk)).slice(0, input.k - strict.length);
  const answering = (chunks) => chunks.filter((chunk) => input.answers.includes(chunk.id)).length;
  const handbook = (chunks) => chunks.filter((chunk) => chunk.document === 'handbook').length;
  return {
    ranked, shipped, rule, passed, strict, filled, answering, handbook,
    out: shipped.filter((chunk) => !rule.includes(chunk)), brought: rule.filter((chunk) => !shipped.includes(chunk)),
    places: ranked.map((chunk, place) => (input.answers.includes(chunk.id) ? place + 1 : 0)).filter((place) => place > 0),
  };
};
const traceOfWorked = (input, w) => ({
  k: input.k,
  cap: input.cap,
  chunks: w.ranked.map((chunk) => ({ id: chunk.id, document: chunk.document, score: chunk.score, answers: input.answers.includes(chunk.id),
    shipped: w.shipped.includes(chunk), rule: w.rule.includes(chunk), passed: w.passed.includes(chunk) })),
  shipped: { ids: w.shipped.map(idOf), handbook: w.handbook(w.shipped), answering: w.answering(w.shipped) },
  rule: { ids: w.rule.map(idOf), handbook: w.handbook(w.rule), answering: w.answering(w.rule) },
  answers: input.answers.length,
  practice: { strict: w.strict.length, filled: w.filled.map(idOf), ids: rankOf([...w.strict, ...w.filled]).map(idOf) },
});
const traceHolds = (built, input, label) => assert.deepEqual(built, traceOfWorked(input, workedOut(input)), `${label}: the trace is what the two ways put in the context`);

// The captions' claims, checked by the model's functions, called as the lesson calls them.
const claimsHold = (input, label) => {
  const w = workedOut(input);
  const shipped = topShipped(input.scored, input.k);
  const ruled = topCapped(input.scored, input.k, input.cap);
  assert.deepEqual([shipped.length, count(shipped, 'handbook'), answering(shipped, input.answers)], [5, 4, 1], `${label}: as shipped the five best, four of them from the handbook, and one of the two that answer`);
  assert.deepEqual([ruled.length, count(ruled, 'handbook'), answering(ruled, input.answers)], [5, 2, 2], `${label}: with the rule five chunks, two from the handbook, and both that answer`);
  assert.deepEqual(ruled, w.rule, `${label}: the walk takes what the best two of each document give`);
  for (const document of DOCS) assert.ok(count(ruled, document) <= 2, `${label}: no document has more than two with the rule`);
  // The walk: the rule comes to every chunk down to the last it takes, and each it passes over is from a document that
  // already has two in the context.
  const taken = {};
  for (const chunk of byScore(input.scored).slice(0, w.rule.length + w.passed.length)) {
    if (ruled.includes(chunk)) taken[chunk.document] = (taken[chunk.document] ?? 0) + 1;
    else assert.deepEqual([w.passed.includes(chunk), taken[chunk.document]], [true, 2], `${label}: ${chunk.id} is passed over, as its document already has two in the context`);
  }
  // Two chunks answer, in two documents other than the handbook, one outside the five best.
  const homes = input.answers.map((id) => input.scored.find((chunk) => chunk.id === id).document);
  assert.ok(homes.length === 2 && !homes.includes('handbook') && homes[0] !== homes[1], `${label}: two chunks answer, in two other documents`);
  // The price: two chunks of the handbook that shipped stay outside, for two chunks that come in from below the five.
  const out = shipped.filter((chunk) => !ruled.includes(chunk));
  const brought = ruled.filter((chunk) => !shipped.includes(chunk));
  assert.deepEqual([out.length, out.every((chunk) => chunk.document === 'handbook'), brought.length], [2, true, 2], `${label}: two chunks of the handbook make room for two others`);
  assert.deepEqual([out, brought], [w.out, w.brought], label);
  // The practice: with a cap of 1 the four documents fill four places, and the change gives the last one to the best
  // chunk that was passed over.
  const strict = topCapped(input.scored, input.k, 1);
  const filled = topCappedFilled(input.scored, input.k, 1);
  assert.deepEqual([strict.length, new Set(strict.map((chunk) => chunk.document)).size, filled.length], [4, 4, 5], `${label}: the cap alone fills four of the five places`);
  assert.deepEqual(filled.filter((chunk) => !strict.includes(chunk)), [byScore(input.scored).find((chunk) => !strict.includes(chunk))], `${label}: the last place goes to the best chunk that was passed over`);
  assert.deepEqual([strict, filled.filter((chunk) => !strict.includes(chunk))], [w.strict, w.filled], label);
  // One long handbook: more chunks than any other document.
  const held = DOCS.map((document) => count(input.scored, document));
  assert.ok(held.slice(1).every((chunks) => chunks < held[0]), `${label}: the handbook holds ${held[0]} chunks, more than any other`);
};

// The captions and the lines under the list, written from what the two ways put in the context: what the limits fix is
// written as it is.
const andOf = (words) => (words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')}, and ${words.at(-1)}`);
const captionsFor = (input) => {
  const w = workedOut(input);
  return [
    `12 chunks in order of score. ${w.handbook(input.scored)} of them are from one long handbook, which uses the words of nearly every question.`,
    `2 chunks answer the question. They stand at places ${w.places.join(' and ')}, in two other documents.`,
    'As shipped the 5 best scores go into the context: 4 of them from the handbook, and 1 of the 2 chunks that answer.',
    `The rule walks down the list and passes over a chunk when its document already has 2 in the context: ${andOf(w.passed.map(idOf))}.`,
    `The 5 places now go to ${new Set(w.rule.map((chunk) => chunk.document)).size} documents: 2 chunks from the handbook, and 2 of the 2 that answer.`,
    `The price: ${w.out.map((chunk) => `${chunk.id} at ${scoreText(chunk.score)}`).join(' and ')} stay outside, for chunks at ${w.brought.map((chunk) => scoreText(chunk.score)).join(' and ')}.`,
    `Practice variation: with a cap of 1 the documents fill 4 of the 5 places. The change fills the last one with ${w.filled[0].id}, the best chunk that was passed over.`,
  ];
};
const linesUnder = (w) => [
  'as shipped: 4 of 5 chunks are from the handbook, and 1 of the 2 answering chunks is in the context',
  'with the rule: 2 of 5 chunks are from the handbook, and 2 of the 2 answering chunks are in the context',
  `the price: chunks at ${w.out.map((chunk) => scoreText(chunk.score)).join(' and ')} stay outside, for chunks at ${w.brought.map((chunk) => scoreText(chunk.score)).join(' and ')}`,
  `practice: with a cap of 1, 4 of 5 places are filled; the change gives the last one to ${w.filled[0].id}`,
];

// ------------------------------------------------ the conditions of drawing, worked out here

const isPlain = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const holdsJust = (value, names) => isPlain(value) && JSON.stringify(Object.keys(value).sort()) === JSON.stringify([...names].sort());
// The geometry that sets the limits: an id is written from 56 px, 0.6 em a character, and keeps 1 px short of the bar at
// 196; a bar is 200 px a point long, so that a hundredth is a bar of 2 px; and a score is written 8 px past the end of
// its bar, in four characters that end short of the mark of a chunk that answers, at 416.
const idFits = (id) => 56 + id.length * 0.6 * 10.5 + 1 <= 196;
const scoreFits = (score) => score * 200 >= 2 && 196 + score * 200 + 8 + 4 * 0.6 * 10.5 <= 416;
const twoDecimals = (score) => Number(scoreText(score)) === score;
const conditionsOf = (input) => [
  ['the input is k, cap, answers and scored', () => holdsJust(input, ['k', 'cap', 'answers', 'scored'])],
  ['room for five, as the title counts them', () => input.k === 5],
  ['a cap of two, as with one the documents fill four places, and with three the price names one chunk at most', () => input.cap === 2],
  ['twelve chunks, as the title counts them', () => Array.isArray(input.scored) && input.scored.length === 12],
  ['every chunk an id, a document and a score', () => input.scored.every((chunk) => holdsJust(chunk, ['id', 'document', 'score']))],
  ['every document one of the four that the key colors', () => input.scored.every((chunk) => DOCS.includes(chunk.document))],
  ['every id its document, a # and a number, written short of the bar', () => input.scored.every((chunk) => typeof chunk.id === 'string'
    && new RegExp(`^${chunk.document}#[0-9]+$`).test(chunk.id) && idFits(chunk.id))],
  ['every score of two decimals, whose bar is seen and whose label ends short of the mark', () => input.scored.every((chunk) => typeof chunk.score === 'number'
    && scoreFits(chunk.score) && twoDecimals(chunk.score))],
  ['no id twice', () => new Set(input.scored.map(idOf)).size === 12],
  ['every document holds a chunk, so that a cap of 1 fills four places', () => new Set(input.scored.map((chunk) => chunk.document)).size === 4],
  ['the handbook holds more chunks than any other document', () => {
    const held = DOCS.map((document) => input.scored.filter((chunk) => chunk.document === document).length);
    return Math.max(...held.slice(1)) < held[0];
  }],
  ['two chunks answer, in two documents other than the handbook', () => {
    if (!(Array.isArray(input.answers) && input.answers.length === 2)) return false;
    const homes = input.answers.map((id) => input.scored.find((chunk) => chunk.id === id)?.document);
    return homes.every((home) => home !== undefined && home !== 'handbook') && homes[0] !== homes[1];
  }],
  ['as shipped, four chunks of the handbook and one that answers', () => { const w = workedOut(input); return w.handbook(w.shipped) === 4 && w.answering(w.shipped) === 1; }],
  ['with the rule, both chunks that answer', () => { const w = workedOut(input); return w.answering(w.rule) === 2; }],
];
const drawable = (input) => conditionsOf(input).every(([, holds]) => holds());

// ------------------------------------------------ the drawing, written here again from the published steps

const ramp01 = (t, from, duration) => {
  const p = Math.max(0, Math.min(1, (t - from) / duration));
  return p > 1 - 1e-9 ? 1 : (p < 1e-9 ? 0 : p);
};
const easeOf = (p) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
const clampOf = (value) => Math.max(0, Math.min(1, value));
const sumOf = (list) => list.reduce((total, p) => total + p, 0);
// Where everything stands at a moment, from the published steps alone: the rows come in one after another, 0.15 s
// apart, each bar growing for 0.6 s; the marks of the chunks that answer slide in; the five that shipped get their cells
// 0.3 s apart; the rule walks down every row it comes to in 3.2 s, taking a chunk or passing over it; its result draws
// the cap over the tally; the price sends a mark from each chunk that leaves to the one that comes in, 0.9 s apart; the
// practice marks its chunks 0.35 s apart, the filled one last; and each line under the list comes in at its moment.
const pacedOf = (replay, moment) => {
  const starts = [];
  let clock = 0;
  for (const kind of KINDS) { starts.push(clock); clock += SECONDS[kind]; }
  const t = Math.max(0, Math.min(moment, clock));
  let index = starts.findIndex((start, place) => t < start + SECONDS[KINDS[place]]);
  if (index < 0) index = KINDS.length - 1;
  const local = t - starts[index];
  const of = (kind, from, duration) => {
    const step = KINDS.indexOf(kind);
    return index > step ? 1 : (index === step ? ramp01(local, from, duration) : 0);
  };
  const w = workedOut(replay.data);
  const places = w.ranked.map((_, place) => place);
  const shippedPlaces = places.filter((place) => w.shipped.includes(w.ranked[place]));
  const reached = w.rule.length + w.passed.length;
  const grown = places.map((place) => of('intro', 0.4 + place * 0.15, 0.6));
  const takenRows = places.map((place) => (shippedPlaces.includes(place) ? of('shipped', 0.5 + shippedPlaces.indexOf(place) * 0.3, 0.6) : 0));
  const walked = of('walk', 0.5, 3.2) * reached;
  const decided = places.map((place) => (place < reached ? clampOf(walked - place) : 0));
  const outPlaces = places.filter((place) => w.out.includes(w.ranked[place]));
  const broughtPlaces = places.filter((place) => w.brought.includes(w.ranked[place]));
  return {
    t, index, kind: KINDS[index], caption: captionsFor(replay.data)[index], finished: t >= clock, w, reached,
    grown, takenRows, walked, decided,
    price: outPlaces.map((from, turn) => ({ from, to: broughtPlaces[turn], p: of('cost', 0.9 + turn * 0.9, 1.0) })),
    marks: [...w.strict, ...w.filled].map((chunk, turn) => ({ place: w.ranked.indexOf(chunk), filled: turn >= w.strict.length, p: of('practice', 0.9 + turn * 0.35, 0.6) })),
    listed: sumOf(grown), tagged: of('answers', 0.5, 0.6), taken: sumOf(takenRows),
    cursor: walked > 0 && walked < reached ? walked : null,
    capLine: of('result', 0.9, 0.8), shippedLine: of('shipped', 2.8, 0.5), ruleLine: of('result', 0.6, 0.5), costLine: of('cost', 0.6, 0.5), practiceLine: of('practice', 0.6, 0.5),
  };
};
const SCENE_KEYS = ['answers', 'beat', 'beatIndex', 'cap', 'capLine', 'caption', 'chunks', 'costLine', 'cursor', 'decided', 'finished', 'grown', 'k', 'listed', 'practice', 'practiceLine',
  'practiceMarks', 'price', 'reached', 'rule', 'ruleLine', 'shipped', 'shippedLine', 't', 'tagged', 'taken', 'takenRows', 'walked'];
// The scene the model gives at a moment is where the published steps put everything.
const sceneHolds = (replay, moment) => {
  const paced = pacedOf(replay, moment);
  const now = replay.at(moment);
  const where = `${replay.label} at ${moment.toFixed(2)}`;
  const worked = traceOfWorked(replay.data, paced.w);
  assert.deepEqual(Object.keys(now).sort(), SCENE_KEYS, where);
  assert.deepEqual([now.beatIndex, now.beat, now.caption, now.finished, micro(now.t)], [paced.index, paced.kind, paced.caption, paced.finished, micro(paced.t)], where);
  assert.deepEqual([now.chunks, now.k, now.cap, now.answers, now.shipped, now.rule, now.practice, now.reached], [worked.chunks, 5, 2, 2, worked.shipped, worked.rule, worked.practice, paced.reached], where);
  assert.deepEqual([now.grown, now.takenRows, now.decided].map((list) => list.map(micro)), [paced.grown, paced.takenRows, paced.decided].map((list) => list.map(micro)),
    `${where}: every row as far as the published steps put it`);
  assert.deepEqual(now.price.map(({ from, to, p }) => [from, to, micro(p)]), paced.price.map(({ from, to, p }) => [from, to, micro(p)]), `${where}: the price`);
  assert.deepEqual(now.practiceMarks.map(({ place, filled, p }) => [place, filled, micro(p)]), paced.marks.map(({ place, filled, p }) => [place, filled, micro(p)]), `${where}: the practice`);
  assert.deepEqual([now.listed, now.tagged, now.taken, now.walked, now.capLine, now.shippedLine, now.ruleLine, now.costLine, now.practiceLine].map(micro),
    [paced.listed, paced.tagged, paced.taken, paced.walked, paced.capLine, paced.shippedLine, paced.ruleLine, paced.costLine, paced.practiceLine].map(micro), `${where}: how far each part has come`);
  assert.deepEqual(now.cursor === null ? null : micro(now.cursor), paced.cursor === null ? null : micro(paced.cursor), `${where}: the cursor of the rule`);
  return paced;
};
// Every text the figure writes at a moment: [text, x, y, colour, alpha, align, size].
const textsAt = (replay, paced) => {
  const { w } = paced;
  const out = [];
  const add = (text, x, y, color, alpha = 1, size = 10.5, align = 'left') => { if (alpha > 0) out.push([text, x, y, color, alpha, align, size]); };
  add(TITLE, 28, 30, INK_COLOR, 1, 13);
  add('chunk', 56, 80, DIM_COLOR);
  add('score', 196, 80, DIM_COLOR);
  add('as shipped: the 5 best', 484, 62, RED_COLOR, 1, 12);
  add('with the rule:', 680, 62, GREEN_COLOR, 1, 12);
  add('at most 2 from a document', 680, 78, GREEN_COLOR);
  w.ranked.forEach((chunk, place) => {
    const y = rowAt(place) + 14;
    const shown = paced.grown[place];
    if (shown > 0) {
      const alpha = Math.min(1, shown * 2);
      add(String(place + 1), 44, y, DIM_COLOR, alpha, 10.5, 'right');
      add(chunk.id, 56 - 24 * (1 - easeOf(shown)), y, INK_COLOR, alpha);
      add(scoreText(chunk.score), 196 + chunk.score * 200 * easeOf(shown) + 8, y, DIM_COLOR, alpha);
    }
    if (replay.data.answers.includes(chunk.id)) add('answers', 416 + 30 * (1 - easeOf(paced.tagged)), y, GREEN_COLOR, paced.tagged);
    if (w.shipped.includes(chunk) && paced.takenRows[place] > 0) add('in the context', 492, y, INK_COLOR, clampOf((paced.takenRows[place] - 0.5) * 2));
    const decided = paced.decided[place];
    if (w.rule.includes(chunk)) {
      if (decided > 0) add('in the context', 688, y, INK_COLOR, clampOf((decided - 0.5) * 2));
    } else if (w.passed.includes(chunk)) add('passed over', 688 + 16 * (1 - easeOf(decided)), y, RED_COLOR, decided);
  });
  if (paced.marks.some((mark) => mark.p > 0)) add('cap 1', 806, 62, AMBER_COLOR, paced.practiceLine);
  if (paced.takenRows.some((p) => p > 0)) add('by document', 740, 348, DIM_COLOR);
  const lines = linesUnder(w);
  add(lines[0], 28, 356, RED_COLOR, paced.shippedLine);
  add(lines[1], 28, 374, GREEN_COLOR, paced.ruleLine);
  add(lines[2], 28, 392, INK_COLOR, paced.costLine);
  add(lines[3], 28, 410, AMBER_COLOR, paced.practiceLine);
  let x = 28;
  for (const document of DOCS) { add(document, x + 26, 464, DIM_COLOR); x += 46 + document.length * 7; }
  return out;
};
// Every rectangle the figure fills at a moment, in the order it fills them: [x, y, w, h, colour, alpha]. A bar grows
// from 196 as its row comes in; a cell grows from the left of its column; the cursor stands at the row the rule is
// deciding; a price mark runs down from the chunk that leaves to the one that comes in; a practice mark slides in from
// 884 to 806, hollow for the place that is filled; the tally gives each document a swatch at 740 and a segment 12 px
// long, 14 apart from 756, for each of its chunks in the context, red as shipped and green with the rule; the cap runs
// down over the tally at 783; and the key writes a swatch for each document.
const rectsAt = (replay, paced) => {
  const { w } = paced;
  const out = [];
  w.ranked.forEach((chunk, place) => {
    const shown = paced.grown[place];
    if (shown > 0) out.push([196, rowAt(place) + 5, chunk.score * 200 * easeOf(shown), 10, TINTS[chunk.document], Math.min(1, shown * 2)]);
    if (w.shipped.includes(chunk) && paced.takenRows[place] > 0) out.push([484, rowAt(place) + 2, 118 * easeOf(paced.takenRows[place]), 16, CELL_COLOR, 1]);
    if (w.rule.includes(chunk) && paced.decided[place] > 0) out.push([680, rowAt(place) + 2, 118 * easeOf(paced.decided[place]), 16, FRESH_COLOR, 1]);
  });
  if (paced.cursor !== null) out.push([672, rowAt(paced.cursor) + 2, 3, 16, INK_COLOR, 1]);
  paced.price.forEach(({ from, to, p }, turn) => {
    if (p <= 0) return;
    const x = 662 - 10 * turn;
    const y = rowAt(from) + 10 + (rowAt(to) - rowAt(from)) * easeOf(p);
    out.push([x, rowAt(from) + 10, 1, y - rowAt(from) - 10, AMBER_COLOR, 1], [x - 3, y - 3, 7, 7, AMBER_COLOR, 1]);
  });
  for (const { place, filled, p } of paced.marks) {
    if (p <= 0) continue;
    const x = 884 + (806 - 884) * easeOf(p);
    const y = rowAt(place) + 5;
    if (filled) out.push([x, y, 10, 2, AMBER_COLOR, 1], [x, y + 8, 10, 2, AMBER_COLOR, 1], [x, y, 2, 10, AMBER_COLOR, 1], [x + 8, y, 2, 10, AMBER_COLOR, 1]);
    else out.push([x, y, 10, 10, AMBER_COLOR, 1]);
  }
  if (paced.takenRows.some((p) => p > 0)) {
    const ruleRows = w.ranked.map((chunk, place) => (w.rule.includes(chunk) ? paced.decided[place] : 0));
    DOCS.forEach((document, row) => {
      const y = 356 + row * 18;
      out.push([740, y, 10, 10, TINTS[document], 1]);
      for (const [progress, color, side] of [[paced.takenRows, RED_COLOR, 0], [ruleRows, GREEN_COLOR, 1]]) {
        let n = 0;
        w.ranked.forEach((chunk, place) => {
          if (chunk.document !== document || progress[place] <= 0) return;
          out.push([756 + n * 14, y + side * 6, 12 * easeOf(progress[place]), 4, color, 1]);
          n += 1;
        });
      }
    });
  }
  if (paced.capLine > 0) out.push([783, 354, 1, 72 * easeOf(paced.capLine), GREEN_COLOR, 1]);
  let x = 28;
  for (const document of DOCS) { out.push([x, 453, 18, 12, TINTS[document], 1]); x += 46 + document.length * 7; }
  return out;
};

const fontSize = (font) => Number(/([0-9.]+)px/.exec(font)[1]);
// A text's box as the audits measure it: 0.6 em a character, from 0.78 of its size above the baseline to 0.22 below;
// a text aligned right ends at its x.
const drawnBox = (item) => {
  const across = item.text.length * 0.6 * fontSize(item.font);
  const left = item.align === 'right' ? item.x - across : item.x;
  return { text: item.text, left, right: left + across, top: item.y - 0.78 * fontSize(item.font), bottom: item.y + 0.22 * fontSize(item.font) };
};
const clear = (a, b) => a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top;
const inside = (a, b) => a.left >= b.left && a.right <= b.right && a.top >= b.top && a.bottom <= b.bottom;
const onCanvas = (box) => box.left >= 0 && box.right <= W && box.top >= 0 && box.bottom <= H;
// At the moments given, every text keeps on the canvas, and no two texts touch; a text stands inside at most one cell,
// swatch or box, its own, and keeps clear of every other one, and of every bar, mark and segment. That holds where the
// figure rests, at the end of each step.
const keepsApart = (replay, what, moments) => {
  for (const moment of moments) {
    const drawn = drawnFor(replay, moment);
    const boxes = drawn.texts.filter((item) => item.alpha > 0).map(drawnBox);
    const solids = drawn.rects.slice(1).filter((rect) => rect.alpha > 0).map((rect) => ({ left: rect.x, right: rect.x + rect.w, top: rect.y, bottom: rect.y + rect.h }));
    for (const box of boxes) if (!onCanvas(box)) assert.fail(`${what} at ${moment.toFixed(2)}: "${box.text}" on the canvas`);
    boxes.forEach((one, index) => boxes.slice(index + 1).forEach((other) => { if (!clear(one, other)) assert.fail(`${what} at ${moment.toFixed(2)}: "${one.text}" and "${other.text}" touch`); }));
    for (const box of boxes) {
      const holders = solids.filter((solid) => inside(box, solid) && solid.bottom - solid.top > 1);
      assert.ok(holders.length <= 1, `${what} at ${moment.toFixed(2)}: "${box.text}" stands inside one rectangle at most`);
      for (const solid of solids) if (!holders.includes(solid) && !clear(box, solid)) assert.fail(`${what} at ${moment.toFixed(2)}: "${box.text}" keeps clear of the rectangle at ${micro(solid.left)}, ${micro(solid.top)}`);
    }
  }
};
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
const byTexts = (a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] - b[1] || a[2] - b[2]);
// What drawScene wrote at a moment is what textsAt works out: each text, where it stands, in its colour, as solid,
// aligned and sized as the lesson writes it.
const textsHold = (replay, moment, paced) => {
  const drawn = drawnFor(replay, moment);
  const got = drawn.texts.filter((item) => item.alpha > 0).map((item) => [item.text, micro(item.x), micro(item.y), item.color, micro(item.alpha), item.align, fontSize(item.font)]).sort(byTexts);
  const want = textsAt(replay, paced).map(([text, x, y, color, alpha, align, size]) => [text, micro(x), micro(y), color, micro(alpha), align, size]).sort(byTexts);
  assert.deepEqual(got, want, `${replay.label} at ${moment.toFixed(2)}: the texts`);
};
const rectsHold = (replay, moment, paced) => {
  const drawn = drawnFor(replay, moment);
  assert.deepEqual(drawn.rects.slice(0, 1).map((rect) => [rect.x, rect.y, rect.w, rect.h, rect.color]), [[0, 0, W, H, BG_COLOR]], `${replay.label} at ${moment.toFixed(2)}: the background`);
  const got = drawn.rects.slice(1).filter((rect) => rect.alpha > 0).map((rect) => [micro(rect.x), micro(rect.y), micro(rect.w), micro(rect.h), rect.color, micro(rect.alpha)]);
  const want = rectsAt(replay, paced).filter((rect) => rect[5] > 0).map(([x, y, wide, high, color, alpha]) => [micro(x), micro(y), micro(wide), micro(high), color, micro(alpha)]);
  assert.deepEqual(got, want, `${replay.label} at ${moment.toFixed(2)}: the rectangles`);
};

const PUBLISHED = [
  "12 chunks in order of score. 7 of them are from one long handbook, which uses the words of nearly every question.",
  "2 chunks answer the question. They stand at places 4 and 7, in two other documents.",
  "As shipped the 5 best scores go into the context: 4 of them from the handbook, and 1 of the 2 chunks that answer.",
  "The rule walks down the list and passes over a chunk when its document already has 2 in the context: handbook#07, handbook#14, handbook#03, and handbook#21.",
  "The 5 places now go to 4 documents: 2 chunks from the handbook, and 2 of the 2 that answer.",
  "The price: handbook#07 at 0.79 and handbook#14 at 0.76 stay outside, for chunks at 0.73 and 0.66.",
  "Practice variation: with a cap of 1 the documents fill 4 of the 5 places. The change fills the last one with handbook#13, the best chunk that was passed over.",
];
const PUBLISHED_TEXTS = [
  ["twelve chunks in order of score, and which five go into the context",28,30,"#e9edf6"],
  ["chunk",56,80,"#9aa5bd"],
  ["score",196,80,"#9aa5bd"],
  ["as shipped: the 5 best",484,62,"#e2606c"],
  ["with the rule:",680,62,"#62d98a"],
  ["at most 2 from a document",680,78,"#62d98a"],
  ["1",44,106,"#9aa5bd"],
  ["handbook#12",56,106,"#e9edf6"],
  ["0.82",368,106,"#9aa5bd"],
  ["in the context",492,106,"#e9edf6"],
  ["in the context",688,106,"#e9edf6"],
  ["2",44,126,"#9aa5bd"],
  ["handbook#13",56,126,"#e9edf6"],
  ["0.80",364,126,"#9aa5bd"],
  ["in the context",492,126,"#e9edf6"],
  ["in the context",688,126,"#e9edf6"],
  ["3",44,146,"#9aa5bd"],
  ["handbook#07",56,146,"#e9edf6"],
  ["0.79",362,146,"#9aa5bd"],
  ["in the context",492,146,"#e9edf6"],
  ["passed over",688,146,"#e2606c"],
  ["4",44,166,"#9aa5bd"],
  ["refund-policy#2",56,166,"#e9edf6"],
  ["0.77",358,166,"#9aa5bd"],
  ["answers",416,166,"#62d98a"],
  ["in the context",492,166,"#e9edf6"],
  ["in the context",688,166,"#e9edf6"],
  ["5",44,186,"#9aa5bd"],
  ["handbook#14",56,186,"#e9edf6"],
  ["0.76",356,186,"#9aa5bd"],
  ["in the context",492,186,"#e9edf6"],
  ["passed over",688,186,"#e2606c"],
  ["6",44,206,"#9aa5bd"],
  ["handbook#03",56,206,"#e9edf6"],
  ["0.74",352,206,"#9aa5bd"],
  ["passed over",688,206,"#e2606c"],
  ["7",44,226,"#9aa5bd"],
  ["billing-faq#4",56,226,"#e9edf6"],
  ["0.73",350,226,"#9aa5bd"],
  ["answers",416,226,"#62d98a"],
  ["in the context",688,226,"#e9edf6"],
  ["8",44,246,"#9aa5bd"],
  ["handbook#21",56,246,"#e9edf6"],
  ["0.71",346,246,"#9aa5bd"],
  ["passed over",688,246,"#e2606c"],
  ["9",44,266,"#9aa5bd"],
  ["release-notes#5",56,266,"#e9edf6"],
  ["0.66",336,266,"#9aa5bd"],
  ["in the context",688,266,"#e9edf6"],
  ["10",44,286,"#9aa5bd"],
  ["refund-policy#1",56,286,"#e9edf6"],
  ["0.64",332,286,"#9aa5bd"],
  ["11",44,306,"#9aa5bd"],
  ["handbook#02",56,306,"#e9edf6"],
  ["0.61",326,306,"#9aa5bd"],
  ["12",44,326,"#9aa5bd"],
  ["billing-faq#1",56,326,"#e9edf6"],
  ["0.58",320,326,"#9aa5bd"],
  ["cap 1",806,62,"#f0b94b"],
  ["by document",740,348,"#9aa5bd"],
  ["as shipped: 4 of 5 chunks are from the handbook, and 1 of the 2 answering chunks is in the context",28,356,"#e2606c"],
  ["with the rule: 2 of 5 chunks are from the handbook, and 2 of the 2 answering chunks are in the context",28,374,"#62d98a"],
  ["the price: chunks at 0.79 and 0.76 stay outside, for chunks at 0.73 and 0.66",28,392,"#e9edf6"],
  ["practice: with a cap of 1, 4 of 5 places are filled; the change gives the last one to handbook#13",28,410,"#f0b94b"],
  ["handbook",54,464,"#9aa5bd"],
  ["refund-policy",156,464,"#9aa5bd"],
  ["billing-faq",293,464,"#9aa5bd"],
  ["release-notes",416,464,"#9aa5bd"],
];
const PUBLISHED_DIGEST = 'be8aec4a3d8bdc93a3dc504b25dd39522e8b7270536aabf5513346d8f3b51856';
const FURTHER_CAPTIONS = [
  [
    "12 chunks in order of score. 8 of them are from one long handbook, which uses the words of nearly every question.",
    "2 chunks answer the question. They stand at places 3 and 10, in two other documents.",
    "As shipped the 5 best scores go into the context: 4 of them from the handbook, and 1 of the 2 chunks that answer.",
    "The rule walks down the list and passes over a chunk when its document already has 2 in the context: handbook#18, handbook#26, handbook#11, handbook#09, and handbook#22.",
    "The 5 places now go to 4 documents: 2 chunks from the handbook, and 2 of the 2 that answer.",
    "The price: handbook#18 at 0.80 and handbook#26 at 0.77 stay outside, for chunks at 0.69 and 0.67.",
    "Practice variation: with a cap of 1 the documents fill 4 of the 5 places. The change fills the last one with handbook#05, the best chunk that was passed over.",
  ],
  [
    "12 chunks in order of score. 6 of them are from one long handbook, which uses the words of nearly every question.",
    "2 chunks answer the question. They stand at places 5 and 8, in two other documents.",
    "As shipped the 5 best scores go into the context: 4 of them from the handbook, and 1 of the 2 chunks that answer.",
    "The rule walks down the list and passes over a chunk when its document already has 2 in the context: handbook#33, handbook#08, and billing-faq#5.",
    "The 5 places now go to 3 documents: 2 chunks from the handbook, and 2 of the 2 that answer.",
    "The price: handbook#33 at 0.83 and handbook#08 at 0.81 stay outside, for chunks at 0.75 and 0.70.",
    "Practice variation: with a cap of 1 the documents fill 4 of the 5 places. The change fills the last one with handbook#16, the best chunk that was passed over.",
  ],
];
test('the further inputs replay what the Python solution traces, worked out again apart from the model', () => {
  assert.equal(ALTERNATES.length, 2);
  traceHolds(lessonReplay.trace, data, "the lesson's chunks");
  for (const replay of further()) {
    assert.deepEqual(Object.keys(replay.data), FIELDS, replay.label);
    assert.deepEqual(replay.trace, replay.stored, `${replay.label}: the trace is the one the Python suite derives`);
    traceHolds(replay.trace, replay.data, replay.label);
    assert.deepEqual([replay.data.k, replay.data.cap], [K, CAP], `${replay.label}: room for five, and a cap of two`);
  }
  // Where the chunks that answer stand, which chunks the rule passes over, which two leave the context and which two
  // come in, and which chunk the practice fills in: the lesson's, the bill's and the annual plan's.
  const ids = (built, holds) => built.chunks.filter(holds).map(idOf);
  assert.deepEqual([lessonReplay, ...further()].map(({ trace: built }) => [built.chunks.map((chunk, place) => (chunk.answers ? place + 1 : 0)).filter((place) => place > 0),
    ids(built, (chunk) => chunk.passed), ids(built, (chunk) => chunk.shipped && !chunk.rule), ids(built, (chunk) => chunk.rule && !chunk.shipped), built.practice.filled]), [
    [[4, 7], ['handbook#07', 'handbook#14', 'handbook#03', 'handbook#21'], ['handbook#07', 'handbook#14'], ['billing-faq#4', 'release-notes#5'], ['handbook#13']],
    [[3, 10], ['handbook#18', 'handbook#26', 'handbook#11', 'handbook#09', 'handbook#22'], ['handbook#18', 'handbook#26'], ['refund-policy#4', 'billing-faq#6'], ['handbook#05']],
    [[5, 8], ['handbook#33', 'handbook#08', 'billing-faq#5'], ['handbook#33', 'handbook#08'], ['billing-faq#7', 'refund-policy#6'], ['handbook#16']],
  ]);
  assert.deepEqual([lessonReplay, ...further()].map(({ trace: built }) => [built.shipped.handbook, built.shipped.answering, built.rule.handbook, built.rule.answering, built.answers, built.practice.strict]),
    Array(3).fill([4, 1, 2, 2, 2, 4]));
  // The chunks of each further set, with the scores the figure writes, and the two that answer.
  assert.deepEqual(ALTERNATES.map((input) => [input.scored.map((chunk) => `${chunk.id} ${chunk.score.toFixed(2)}`), input.answers]), [
    [['handbook#31 0.86', 'handbook#05 0.84', 'release-notes#9 0.81', 'handbook#18 0.80', 'handbook#26 0.77', 'handbook#11 0.74', 'handbook#09 0.72', 'handbook#22 0.71',
      'refund-policy#4 0.69', 'billing-faq#6 0.67', 'release-notes#3 0.57', 'handbook#40 0.52'], ['release-notes#9', 'billing-faq#6']],
    [['handbook#50 0.88', 'handbook#16 0.86', 'handbook#33 0.83', 'handbook#08 0.81', 'billing-faq#3 0.78', 'billing-faq#7 0.75', 'billing-faq#5 0.74', 'refund-policy#6 0.70',
      'handbook#27 0.68', 'release-notes#2 0.62', 'refund-policy#9 0.59', 'handbook#35 0.55'], ['billing-faq#3', 'refund-policy#6']],
  ]);
});

test("the further inputs leave the lesson's own figure exactly as published", () => {
  assert.deepEqual(lessonReplay.timeline.beats.map((beat) => beat.caption), PUBLISHED);
  assert.equal(digestOf(lessonReplay), PUBLISHED_DIGEST, "every frame of the lesson's own figure, every 0.1 s");
  const end = drawnFor(lessonReplay, lessonReplay.timeline.duration);
  assert.deepEqual(end.texts.map((item) => [item.text, Math.round(item.x * 100) / 100, item.y, item.color]), PUBLISHED_TEXTS);
});

test("each further input is another set of chunks than the lesson's, and its captions' claims hold", () => {
  const all = [lessonReplay, ...further()];
  for (const replay of all) claimsHold(replay.data, replay.label);
  // Where the chunks that answer stand, how many chunks the rule passes over, the document of the chunk that answers as
  // shipped, the chunk the practice fills in, and the best chunk.
  const features = all.map(({ data: input, trace: built }) => [built.chunks.map((chunk, place) => (chunk.answers ? place + 1 : 0)).filter((place) => place > 0).join(' '),
    built.chunks.filter((chunk) => chunk.passed).length, built.chunks.find((chunk) => chunk.answers && chunk.shipped).document, built.practice.filled[0], byScore(input.scored)[0].id]);
  for (let one = 0; one < all.length; one += 1) {
    for (let other = one + 1; other < all.length; other += 1) {
      features[one].forEach((value, which) => assert.notEqual(value, features[other][which], `each further input is another set than the lesson's: ${all[one].label}, ${all[other].label}, ${which}`));
      assert.deepEqual(all[one].data.scored.map(idOf).filter((id) => all[other].data.scored.some((chunk) => chunk.id === id)), [], `no chunk is in two sets: ${all[one].label}, ${all[other].label}`);
    }
  }
});

test('each further input states what was found in its captions, at a reading pace, and keeps the published steps and their lengths', () => {
  assert.deepEqual(further().map((replay) => replay.timeline.beats.map((beat) => beat.caption)), FURTHER_CAPTIONS);
  for (const replay of [lessonReplay, ...further()]) {
    assert.deepEqual(replay.timeline.beats.map((beat) => beat.caption), captionsFor(replay.data), `${replay.label}: the captions, written from what the two ways put in the context`);
    assert.deepEqual(replay.timeline.beats.map((beat) => [beat.kind, beat.duration]), KINDS.map((kind) => [kind, SECONDS[kind]]), replay.label);
    assert.deepEqual(replay.timeline.markers, lessonReplay.timeline.markers, replay.label);
    for (const beat of replay.timeline.beats) {
      assert.ok(beat.caption.length / beat.duration <= 60, `${replay.label}, ${beat.kind}: ${(beat.caption.length / beat.duration).toFixed(1)} characters a second`);
      assert.ok(!/[\u2014\u2013]/.test(beat.caption), `${replay.label}, ${beat.kind}: no dashes`);
    }
  }
});

test("each further input moves at the lesson's pace: every row, cell, cursor, mark and line as far at every moment as the published steps put it", () => {
  for (const replay of [lessonReplay, ...further()]) {
    for (let t = 0; t <= replay.timeline.duration + 1e-9; t += 0.05) sceneHolds(replay, t);
    for (const moment of stepEnds(replay)) sceneHolds(replay, moment);
  }
});

test('each further input: each text is written where its part of the picture stands, as solid as that part, aligned and sized as the lesson writes it', () => {
  for (const replay of [lessonReplay, ...further()]) {
    // Every 0.1 s, and 0.02 s later, where a text that comes on over half a second is at 0.04 of its full alpha.
    for (let t = 0; t <= replay.timeline.duration + 1e-9; t += 0.1) for (const moment of [t, t + 0.02]) textsHold(replay, moment, pacedOf(replay, moment));
    for (const moment of stepEnds(replay)) textsHold(replay, moment, pacedOf(replay, moment));
  }
});

test('each further input: every bar, cell, cursor, mark, segment and swatch is drawn where its part of the picture stands, and as solid', () => {
  for (const replay of [lessonReplay, ...further()]) {
    for (let t = 0; t <= replay.timeline.duration + 1e-9; t += 0.1) for (const moment of [t, t + 0.02]) rectsHold(replay, moment, pacedOf(replay, moment));
    for (const moment of stepEnds(replay)) rectsHold(replay, moment, pacedOf(replay, moment));
  }
});

test('each further input ends on the picture its chunks give, and keeps every text on the canvas and apart where it rests', () => {
  for (const replay of [lessonReplay, ...further()]) {
    const end = replay.at(replay.timeline.duration);
    const w = workedOut(replay.data);
    const reached = w.rule.length + w.passed.length;
    assert.equal(end.finished, true, replay.label);
    assert.deepEqual([end.tagged, end.capLine, end.shippedLine, end.ruleLine, end.costLine, end.practiceLine, end.cursor], [1, 1, 1, 1, 1, 1, null], replay.label);
    assert.deepEqual([end.grown, end.takenRows, end.decided], [Array(12).fill(1), w.ranked.map((chunk) => (w.shipped.includes(chunk) ? 1 : 0)), w.ranked.map((_, place) => (place < reached ? 1 : 0))], replay.label);
    assert.deepEqual([end.price.map(({ p }) => p), end.practiceMarks.map(({ p }) => p)], [[1, 1], [1, 1, 1, 1, 1]], replay.label);
    const drawn = drawnFor(replay, replay.timeline.duration);
    // Each column, read back from its cells: what shipped, and what the rule puts in the context.
    const cellsAt = (x) => drawn.rects.filter((rect) => rect.x === x && rect.w === 118 && rect.h === 16).map((rect) => [(rect.y - 94) / 20, rect.color]);
    assert.deepEqual(cellsAt(484), w.ranked.flatMap((chunk, place) => (w.shipped.includes(chunk) ? [[place, CELL_COLOR]] : [])), `${replay.label}: what shipped`);
    assert.deepEqual(cellsAt(680), w.ranked.flatMap((chunk, place) => (w.rule.includes(chunk) ? [[place, FRESH_COLOR]] : [])), `${replay.label}: what the rule puts in the context`);
    const written = (text) => drawn.texts.filter((item) => item.text === text).map((item) => [item.x, (item.y - 106) / 20]);
    assert.deepEqual(written('passed over'), w.ranked.flatMap((chunk, place) => (w.passed.includes(chunk) ? [[688, place]] : [])), `${replay.label}: every chunk the rule passed over`);
    assert.deepEqual(written('answers'), w.places.map((place) => [416, place - 1]), `${replay.label}: the two chunks that answer`);
    // Each row: its place, its id, and its score past a bar as long as the score, in the color of its document.
    w.ranked.forEach((chunk, place) => {
      const row = drawn.texts.filter((item) => item.y === rowAt(place) + 14 && item.x < 416).map((item) => item.text);
      assert.deepEqual(row, [String(place + 1), chunk.id, scoreText(chunk.score)], `${replay.label}: row ${place + 1}`);
      const bar = drawn.rects.find((rect) => rect.x === 196 && rect.y === rowAt(place) + 5);
      assert.deepEqual([micro(bar.w), bar.color], [micro(chunk.score * 200), TINTS[chunk.document]], `${replay.label}: the bar of row ${place + 1}`);
    });
    // The tally: a red segment for each chunk of a document as shipped, and a green one for each with the rule.
    const segments = (y, color) => drawn.rects.filter((rect) => rect.y === y && rect.color === color && rect.h === 4).length;
    assert.deepEqual(DOCS.map((document, row) => [segments(356 + row * 18, RED_COLOR), segments(362 + row * 18, GREEN_COLOR)]),
      DOCS.map((document) => [w.shipped.filter((chunk) => chunk.document === document).length, w.rule.filter((chunk) => chunk.document === document).length]), `${replay.label}: the tally`);
    // The price marks end at the chunks that came in; the practice marks its four chunks solid and the one it fills hollow.
    const priceEnds = drawn.rects.filter((rect) => rect.w === 7 && rect.h === 7).map((rect) => [rect.x + 3, (rect.y + 3 - 102) / 20]);
    assert.deepEqual(priceEnds, w.brought.map((chunk, turn) => [662 - 10 * turn, w.ranked.indexOf(chunk)]), `${replay.label}: the price`);
    const solid = drawn.rects.filter((rect) => rect.x === 806 && rect.w === 10 && rect.h === 10).map((rect) => (rect.y - 97) / 20);
    const hollow = drawn.rects.filter((rect) => rect.x === 806 && rect.w === 10 && rect.h === 2 && (rect.y - 97) % 20 === 0).map((rect) => (rect.y - 97) / 20);
    assert.deepEqual([solid, hollow], [w.strict.map((chunk) => w.ranked.indexOf(chunk)), w.filled.map((chunk) => w.ranked.indexOf(chunk))], `${replay.label}: the practice`);
    const texts = drawn.texts.map((item) => item.text);
    for (const text of linesUnder(w)) assert.ok(texts.includes(text), `${replay.label}: "${text}" in the finished picture`);
    keepsApart(replay, replay.label, [...stepEnds(replay), replay.timeline.duration]);
  }
});

// Inputs at the edges of the limits: the same list, under the same names, as the Python suite's. Each is the lesson's
// chunks, the bill's or the annual plan's with changes, a path and a value each (GONE takes the name away), or a whole
// input. Each is drawn (key null), or refused at the first limit it breaks, with the reason below.
const GONE = '@gone@';
const LIMIT_CASES = [
  {"name": "an input without its answers", "base": "lesson", "changes": [[["answers"], "@gone@"]], "key": "fields"},
  {"name": "an input with a fifth field, the question", "base": "lesson", "changes": [[["question"], "why did my bill go up"]], "key": "fields"},
  {"name": "an input that is a list", "base": null, "input": [5, 2, ["refund-policy#2", "billing-faq#4"], [{"id": "handbook#12", "document": "handbook", "score": 0.82}, {"id": "handbook#13", "document": "handbook", "score": 0.8}, {"id": "handbook#07", "document": "handbook", "score": 0.79}, {"id": "refund-policy#2", "document": "refund-policy", "score": 0.77}, {"id": "handbook#14", "document": "handbook", "score": 0.76}, {"id": "handbook#03", "document": "handbook", "score": 0.74}, {"id": "billing-faq#4", "document": "billing-faq", "score": 0.73}, {"id": "handbook#21", "document": "handbook", "score": 0.71}, {"id": "release-notes#5", "document": "release-notes", "score": 0.66}, {"id": "refund-policy#1", "document": "refund-policy", "score": 0.64}, {"id": "handbook#02", "document": "handbook", "score": 0.61}, {"id": "billing-faq#1", "document": "billing-faq", "score": 0.58}]], "key": "fields"},
  {"name": "an input that is null", "base": null, "input": null, "key": "fields"},
  {"name": "an input with a fifth field named __proto__", "base": null, "input": {"k": 5, "cap": 2, "answers": ["refund-policy#2", "billing-faq#4"], "scored": [{"id": "handbook#12", "document": "handbook", "score": 0.82}, {"id": "handbook#13", "document": "handbook", "score": 0.8}, {"id": "handbook#07", "document": "handbook", "score": 0.79}, {"id": "refund-policy#2", "document": "refund-policy", "score": 0.77}, {"id": "handbook#14", "document": "handbook", "score": 0.76}, {"id": "handbook#03", "document": "handbook", "score": 0.74}, {"id": "billing-faq#4", "document": "billing-faq", "score": 0.73}, {"id": "handbook#21", "document": "handbook", "score": 0.71}, {"id": "release-notes#5", "document": "release-notes", "score": 0.66}, {"id": "refund-policy#1", "document": "refund-policy", "score": 0.64}, {"id": "handbook#02", "document": "handbook", "score": 0.61}, {"id": "billing-faq#1", "document": "billing-faq", "score": 0.58}], ["__proto__"]: {}}, "key": "fields"},
  {"name": "an input whose fields come in another order", "base": null, "input": {"scored": [{"id": "handbook#12", "document": "handbook", "score": 0.82}, {"id": "handbook#13", "document": "handbook", "score": 0.8}, {"id": "handbook#07", "document": "handbook", "score": 0.79}, {"id": "refund-policy#2", "document": "refund-policy", "score": 0.77}, {"id": "handbook#14", "document": "handbook", "score": 0.76}, {"id": "handbook#03", "document": "handbook", "score": 0.74}, {"id": "billing-faq#4", "document": "billing-faq", "score": 0.73}, {"id": "handbook#21", "document": "handbook", "score": 0.71}, {"id": "release-notes#5", "document": "release-notes", "score": 0.66}, {"id": "refund-policy#1", "document": "refund-policy", "score": 0.64}, {"id": "handbook#02", "document": "handbook", "score": 0.61}, {"id": "billing-faq#1", "document": "billing-faq", "score": 0.58}], "answers": ["refund-policy#2", "billing-faq#4"], "cap": 2, "k": 5}, "key": null},
  {"name": "room for four", "base": "lesson", "changes": [[["k"], 4]], "key": "k"},
  {"name": "room for six", "base": "lesson", "changes": [[["k"], 6]], "key": "k"},
  {"name": "room for five, written 5.0", "base": "lesson", "changes": [[["k"], 5.0]], "key": null},
  {"name": "room for five, written as text", "base": "lesson", "changes": [[["k"], "5"]], "key": "k"},
  {"name": "room that is true", "base": "lesson", "changes": [[["k"], true]], "key": "k"},
  {"name": "room that is null", "base": "lesson", "changes": [[["k"], null]], "key": "k"},
  {"name": "a cap of 1", "base": "lesson", "changes": [[["cap"], 1]], "key": "cap"},
  {"name": "a cap of 3", "base": "lesson", "changes": [[["cap"], 3]], "key": "cap"},
  {"name": "a cap of 2, written 2.0", "base": "lesson", "changes": [[["cap"], 2.0]], "key": null},
  {"name": "a cap of 2.5", "base": "lesson", "changes": [[["cap"], 2.5]], "key": "cap"},
  {"name": "a cap that is a list of 2", "base": "lesson", "changes": [[["cap"], [2]]], "key": "cap"},
  {"name": "a cap of 0 in the bill", "base": "bill", "changes": [[["cap"], 0]], "key": "cap"},
  {"name": "eleven chunks", "base": "lesson", "changes": [[["scored"], [{"id": "handbook#12", "document": "handbook", "score": 0.82}, {"id": "handbook#13", "document": "handbook", "score": 0.8}, {"id": "handbook#07", "document": "handbook", "score": 0.79}, {"id": "refund-policy#2", "document": "refund-policy", "score": 0.77}, {"id": "handbook#14", "document": "handbook", "score": 0.76}, {"id": "handbook#03", "document": "handbook", "score": 0.74}, {"id": "billing-faq#4", "document": "billing-faq", "score": 0.73}, {"id": "handbook#21", "document": "handbook", "score": 0.71}, {"id": "release-notes#5", "document": "release-notes", "score": 0.66}, {"id": "refund-policy#1", "document": "refund-policy", "score": 0.64}, {"id": "handbook#02", "document": "handbook", "score": 0.61}]]], "key": "scored"},
  {"name": "thirteen chunks", "base": "lesson", "changes": [[["scored"], [{"id": "handbook#12", "document": "handbook", "score": 0.82}, {"id": "handbook#13", "document": "handbook", "score": 0.8}, {"id": "handbook#07", "document": "handbook", "score": 0.79}, {"id": "refund-policy#2", "document": "refund-policy", "score": 0.77}, {"id": "handbook#14", "document": "handbook", "score": 0.76}, {"id": "handbook#03", "document": "handbook", "score": 0.74}, {"id": "billing-faq#4", "document": "billing-faq", "score": 0.73}, {"id": "handbook#21", "document": "handbook", "score": 0.71}, {"id": "release-notes#5", "document": "release-notes", "score": 0.66}, {"id": "refund-policy#1", "document": "refund-policy", "score": 0.64}, {"id": "handbook#02", "document": "handbook", "score": 0.61}, {"id": "billing-faq#1", "document": "billing-faq", "score": 0.58}, {"id": "handbook#44", "document": "handbook", "score": 0.5}]]], "key": "scored"},
  {"name": "chunks that are an object", "base": "lesson", "changes": [[["scored"], {"handbook#12": 0.82}]], "key": "scored"},
  {"name": "chunks that are null", "base": "lesson", "changes": [[["scored"], null]], "key": "scored"},
  {"name": "a chunk without its score", "base": "lesson", "changes": [[["scored", 4, "score"], "@gone@"]], "key": "chunk"},
  {"name": "a chunk with a fourth field, its text", "base": "lesson", "changes": [[["scored", 4, "text"], "Refunds are issued within 30 days."]], "key": "chunk"},
  {"name": "a chunk that is a list", "base": "lesson", "changes": [[["scored", 4], ["handbook#14", "handbook", 0.76]]], "key": "chunk"},
  {"name": "a chunk that is null", "base": "lesson", "changes": [[["scored", 11], null]], "key": "chunk"},
  {"name": "a chunk with a field named __proto__ in place of its score", "base": null, "input": {"k": 5, "cap": 2, "answers": ["refund-policy#2", "billing-faq#4"], "scored": [{"id": "handbook#12", "document": "handbook", "score": 0.82}, {"id": "handbook#13", "document": "handbook", "score": 0.8}, {"id": "handbook#07", "document": "handbook", "score": 0.79}, {"id": "refund-policy#2", "document": "refund-policy", "score": 0.77}, {"id": "handbook#14", "document": "handbook", "score": 0.76}, {"id": "handbook#03", "document": "handbook", "score": 0.74}, {"id": "billing-faq#4", "document": "billing-faq", "score": 0.73}, {"id": "handbook#21", "document": "handbook", "score": 0.71}, {"id": "release-notes#5", "document": "release-notes", "score": 0.66}, {"id": "refund-policy#1", "document": "refund-policy", "score": 0.64}, {"id": "handbook#02", "document": "handbook", "score": 0.61}, {"id": "billing-faq#1", "document": "billing-faq", ["__proto__"]: 0.58}]}, "key": "chunk"},
  {"name": "a document that the key does not name", "base": "lesson", "changes": [[["scored", 8, "id"], "faq#5"], [["scored", 8, "document"], "faq"]], "key": "document"},
  {"name": "a document written with a capital letter", "base": "lesson", "changes": [[["scored", 0, "id"], "Handbook#12"], [["scored", 0, "document"], "Handbook"]], "key": "document"},
  {"name": "a document that is a number", "base": "lesson", "changes": [[["scored", 0, "document"], 1]], "key": "document"},
  {"name": "a document that is a list holding handbook", "base": "lesson", "changes": [[["scored", 0, "document"], ["handbook"]]], "key": "document"},
  {"name": "a document named __proto__", "base": "lesson", "changes": [[["scored", 11, "id"], "__proto__#1"], [["scored", 11, "document"], "__proto__"]], "key": "document"},
  {"name": "an id of 22 characters", "base": "lesson", "changes": [[["scored", 0, "id"], "handbook#1111111111111"]], "key": null},
  {"name": "an id of 23 characters", "base": "lesson", "changes": [[["scored", 0, "id"], "handbook#11111111111111"]], "key": "id"},
  {"name": "an id of 22 characters from the release notes", "base": "lesson", "changes": [[["scored", 8, "id"], "release-notes#55555555"]], "key": null},
  {"name": "an id of 23 characters from the release notes", "base": "lesson", "changes": [[["scored", 8, "id"], "release-notes#555555555"]], "key": "id"},
  {"name": "an id that names another document than its own", "base": "lesson", "changes": [[["scored", 0, "id"], "billing-faq#12"]], "key": "id"},
  {"name": "an id without a number", "base": "lesson", "changes": [[["scored", 0, "id"], "handbook#"]], "key": "id"},
  {"name": "an id without its #", "base": "lesson", "changes": [[["scored", 0, "id"], "handbook12"]], "key": "id"},
  {"name": "an id with a letter after its number", "base": "lesson", "changes": [[["scored", 0, "id"], "handbook#12a"]], "key": "id"},
  {"name": "an id with a space before its number", "base": "lesson", "changes": [[["scored", 0, "id"], "handbook# 12"]], "key": "id"},
  {"name": "an id whose number is written in Arabic-Indic digits", "base": "lesson", "changes": [[["scored", 0, "id"], "handbook#١٢"]], "key": "id"},
  {"name": "an id whose number is a superscript two", "base": "lesson", "changes": [[["scored", 0, "id"], "handbook#²"]], "key": "id"},
  {"name": "an id that is a number", "base": "lesson", "changes": [[["scored", 0, "id"], 12]], "key": "id"},
  {"name": "an id with a character beyond the basic plane", "base": "lesson", "changes": [[["scored", 0, "id"], "handbook#1😀"]], "key": "id"},
  {"name": "an id that ends in a lone surrogate", "base": "lesson", "changes": [[["scored", 0, "id"], "handbook#1\ud800"]], "key": "id"},
  {"name": "an id that ends in a newline", "base": "lesson", "changes": [[["scored", 0, "id"], "handbook#12\n"]], "key": "id"},
  {"name": "an id with its # doubled", "base": "lesson", "changes": [[["scored", 0, "id"], "handbook##12"]], "key": "id"},
  {"name": "an id whose number starts with zeros", "base": "lesson", "changes": [[["scored", 0, "id"], "handbook#0012"]], "key": null},
  {"name": "a score of 0.93", "base": "lesson", "changes": [[["scored", 0, "score"], 0.93]], "key": null},
  {"name": "a score of 0.94", "base": "lesson", "changes": [[["scored", 0, "score"], 0.94]], "key": "score"},
  {"name": "a score of 0.93 on a chunk that answers, at place 1", "base": "lesson", "changes": [[["scored", 3, "score"], 0.93]], "key": null},
  {"name": "a score of 0.01", "base": "lesson", "changes": [[["scored", 11, "score"], 0.01]], "key": null},
  {"name": "a score of 0", "base": "lesson", "changes": [[["scored", 11, "score"], 0]], "key": "score"},
  {"name": "a negative score", "base": "lesson", "changes": [[["scored", 11, "score"], -0.58]], "key": "score"},
  {"name": "a score of three decimals", "base": "lesson", "changes": [[["scored", 11, "score"], 0.585]], "key": "score"},
  {"name": "a score of 0.3 written 0.30000000000000004", "base": "lesson", "changes": [[["scored", 11, "score"], 0.30000000000000004]], "key": "score"},
  {"name": "a score of 0.07, whose hundredfold is 7.000000000000001", "base": "lesson", "changes": [[["scored", 11, "score"], 0.07]], "key": null},
  {"name": "a score of 0.29, whose hundredfold is 28.999999999999996", "base": "lesson", "changes": [[["scored", 11, "score"], 0.29]], "key": null},
  {"name": "a score that is text", "base": "lesson", "changes": [[["scored", 11, "score"], "0.58"]], "key": "score"},
  {"name": "a score that is true", "base": "lesson", "changes": [[["scored", 11, "score"], true]], "key": "score"},
  {"name": "a score of ten to the four hundredth", "base": "lesson", "changes": [[["scored", 11, "score"], 10000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000]], "key": "score"},
  {"name": "a score that is null", "base": "lesson", "changes": [[["scored", 11, "score"], null]], "key": "score"},
  {"name": "chunk 12 made chunk 1 again", "base": "lesson", "changes": [[["scored", 11], {"id": "handbook#12", "document": "handbook", "score": 0.82}]], "key": "repeated"},
  {"name": "one id twice, at two scores", "base": "lesson", "changes": [[["scored", 10, "id"], "handbook#12"]], "key": "repeated"},
  {"name": "two ids that differ in a zero in front", "base": "lesson", "changes": [[["scored", 10, "id"], "handbook#012"]], "key": null},
  {"name": "no chunk from the release notes", "base": "lesson", "changes": [[["scored", 8, "id"], "refund-policy#5"], [["scored", 8, "document"], "refund-policy"]], "key": "documents"},
  {"name": "the bill without its refund policy", "base": "bill", "changes": [[["scored", 8, "id"], "handbook#04"], [["scored", 8, "document"], "handbook"]], "key": "documents"},
  {"name": "the annual plan without its release note", "base": "annual", "changes": [[["scored", 9, "id"], "handbook#02"], [["scored", 9, "document"], "handbook"]], "key": "documents"},
  {"name": "the handbook with as many chunks as the billing FAQ", "base": "annual", "changes": [[["scored", 8, "id"], "billing-faq#27"], [["scored", 8, "document"], "billing-faq"], [["scored", 11, "id"], "refund-policy#35"], [["scored", 11, "document"], "refund-policy"]], "key": "handbook"},
  {"name": "the handbook with fewer chunks than the billing FAQ", "base": "annual", "changes": [[["scored", 8, "id"], "billing-faq#27"], [["scored", 8, "document"], "billing-faq"], [["scored", 11, "id"], "billing-faq#35"], [["scored", 11, "document"], "billing-faq"]], "key": "handbook"},
  {"name": "the handbook with one more chunk than the billing FAQ", "base": "annual", "changes": [[["scored", 8, "id"], "billing-faq#27"], [["scored", 8, "document"], "billing-faq"]], "key": null},
  {"name": "the handbook with four chunks, one more than any other document", "base": null, "input": {"k": 5, "cap": 2, "answers": ["refund-policy#1", "billing-faq#1"], "scored": [{"id": "handbook#1", "document": "handbook", "score": 0.9}, {"id": "handbook#2", "document": "handbook", "score": 0.89}, {"id": "handbook#3", "document": "handbook", "score": 0.88}, {"id": "handbook#4", "document": "handbook", "score": 0.87}, {"id": "refund-policy#1", "document": "refund-policy", "score": 0.86}, {"id": "refund-policy#2", "document": "refund-policy", "score": 0.85}, {"id": "billing-faq#1", "document": "billing-faq", "score": 0.84}, {"id": "billing-faq#2", "document": "billing-faq", "score": 0.83}, {"id": "billing-faq#3", "document": "billing-faq", "score": 0.82}, {"id": "release-notes#1", "document": "release-notes", "score": 0.81}, {"id": "release-notes#2", "document": "release-notes", "score": 0.8}, {"id": "refund-policy#3", "document": "refund-policy", "score": 0.79}]}, "key": null},
  {"name": "one answer", "base": "lesson", "changes": [[["answers"], ["refund-policy#2"]]], "key": "answers"},
  {"name": "three answers", "base": "lesson", "changes": [[["answers"], ["refund-policy#2", "billing-faq#4", "release-notes#5"]]], "key": "answers"},
  {"name": "an answer from the handbook", "base": "lesson", "changes": [[["answers"], ["handbook#12", "billing-faq#4"]]], "key": "answers"},
  {"name": "two answers from one document", "base": "lesson", "changes": [[["answers"], ["refund-policy#2", "refund-policy#1"]]], "key": "answers"},
  {"name": "an answer that is no chunk", "base": "lesson", "changes": [[["answers"], ["refund-policy#2", "billing-faq#9"]]], "key": "answers"},
  {"name": "the same answer twice", "base": "lesson", "changes": [[["answers"], ["refund-policy#2", "refund-policy#2"]]], "key": "answers"},
  {"name": "answers that are one text", "base": "lesson", "changes": [[["answers"], "refund-policy#2"]], "key": "answers"},
  {"name": "an answer that is a number", "base": "lesson", "changes": [[["answers"], ["refund-policy#2", 4]]], "key": "answers"},
  {"name": "an answer that ends in a lone surrogate", "base": "lesson", "changes": [[["answers"], ["refund-policy#2", "billing-faq#4\ud800"]]], "key": "answers"},
  {"name": "answers that are null", "base": "lesson", "changes": [[["answers"], null]], "key": "answers"},
  {"name": "the answers named in the other order", "base": "lesson", "changes": [[["answers"], ["billing-faq#4", "refund-policy#2"]]], "key": null},
  {"name": "both answers among the five best", "base": "lesson", "changes": [[["scored", 6, "score"], 0.78]], "key": "shipped"},
  {"name": "no answer among the five best", "base": "lesson", "changes": [[["scored", 3, "score"], 0.72]], "key": "shipped"},
  {"name": "three chunks of the handbook among the five best", "base": "lesson", "changes": [[["scored", 8, "score"], 0.78]], "key": "shipped"},
  {"name": "the answers named as the billing FAQ and the release note, so that none is among the five best", "base": "lesson", "changes": [[["answers"], ["billing-faq#4", "release-notes#5"]]], "key": "shipped"},
  {"name": "the answer at place 5, the last of the five best", "base": "lesson", "changes": [[["scored", 3, "score"], 0.75]], "key": null},
  {"name": "the answer at place 1", "base": "lesson", "changes": [[["scored", 3, "score"], 0.9]], "key": null},
  {"name": "equal scores, where the id puts the answer fifth", "base": "lesson", "changes": [[["scored", 3, "score"], 0.76]], "key": null},
  {"name": "every chunk at one score, taken in order of id", "base": "lesson", "changes": [[["scored", 0, "score"], 0.5], [["scored", 1, "score"], 0.5], [["scored", 2, "score"], 0.5], [["scored", 3, "score"], 0.5], [["scored", 4, "score"], 0.5], [["scored", 5, "score"], 0.5], [["scored", 6, "score"], 0.5], [["scored", 7, "score"], 0.5], [["scored", 8, "score"], 0.5], [["scored", 9, "score"], 0.5], [["scored", 10, "score"], 0.5], [["scored", 11, "score"], 0.5]], "key": "shipped"},
  {"name": "the second answer below two chunks the rule takes first", "base": "lesson", "changes": [[["scored", 6, "score"], 0.6]], "key": "rule"},
  {"name": "the second answer just above the first chunk the rule would take instead", "base": "lesson", "changes": [[["scored", 6, "score"], 0.67]], "key": null},
  {"name": "the second answer the last chunk the rule takes", "base": "lesson", "changes": [[["scored", 6, "score"], 0.65]], "key": null},
  {"name": "the second answer below both chunks the rule takes instead", "base": "lesson", "changes": [[["scored", 6, "score"], 0.63]], "key": "rule"},
  {"name": "the bill with its second answer at place 11", "base": "bill", "changes": [[["scored", 9, "score"], 0.55]], "key": "rule"},
  {"name": "the annual plan with its second answer below the release note", "base": "annual", "changes": [[["scored", 7, "score"], 0.6]], "key": "rule"},
  {"name": "the lesson's chunks in another order", "base": "lesson", "changes": [[["scored"], [{"id": "billing-faq#1", "document": "billing-faq", "score": 0.58}, {"id": "handbook#02", "document": "handbook", "score": 0.61}, {"id": "refund-policy#1", "document": "refund-policy", "score": 0.64}, {"id": "release-notes#5", "document": "release-notes", "score": 0.66}, {"id": "handbook#21", "document": "handbook", "score": 0.71}, {"id": "billing-faq#4", "document": "billing-faq", "score": 0.73}, {"id": "handbook#03", "document": "handbook", "score": 0.74}, {"id": "handbook#14", "document": "handbook", "score": 0.76}, {"id": "refund-policy#2", "document": "refund-policy", "score": 0.77}, {"id": "handbook#07", "document": "handbook", "score": 0.79}, {"id": "handbook#13", "document": "handbook", "score": 0.8}, {"id": "handbook#12", "document": "handbook", "score": 0.82}]]], "key": null},
  {"name": "two equal scores, taken in order of id", "base": "lesson", "changes": [[["scored", 1, "score"], 0.82]], "key": null},
  {"name": "the annual plan with every id 22 characters long", "base": null, "input": {"k": 5, "cap": 2, "answers": ["billing-faq#0000000003", "refund-policy#00000006"], "scored": [{"id": "handbook#0000000000050", "document": "handbook", "score": 0.88}, {"id": "handbook#0000000000016", "document": "handbook", "score": 0.86}, {"id": "handbook#0000000000033", "document": "handbook", "score": 0.83}, {"id": "handbook#0000000000008", "document": "handbook", "score": 0.81}, {"id": "billing-faq#0000000003", "document": "billing-faq", "score": 0.78}, {"id": "billing-faq#0000000007", "document": "billing-faq", "score": 0.75}, {"id": "billing-faq#0000000005", "document": "billing-faq", "score": 0.74}, {"id": "refund-policy#00000006", "document": "refund-policy", "score": 0.7}, {"id": "handbook#0000000000027", "document": "handbook", "score": 0.68}, {"id": "release-notes#00000002", "document": "release-notes", "score": 0.62}, {"id": "refund-policy#00000009", "document": "refund-policy", "score": 0.59}, {"id": "handbook#0000000000035", "document": "handbook", "score": 0.55}]}, "key": null},
  {"name": "the bill with every id 22 characters long", "base": null, "input": {"k": 5, "cap": 2, "answers": ["release-notes#00000009", "billing-faq#0000000006"], "scored": [{"id": "handbook#0000000000031", "document": "handbook", "score": 0.86}, {"id": "handbook#0000000000005", "document": "handbook", "score": 0.84}, {"id": "release-notes#00000009", "document": "release-notes", "score": 0.81}, {"id": "handbook#0000000000018", "document": "handbook", "score": 0.8}, {"id": "handbook#0000000000026", "document": "handbook", "score": 0.77}, {"id": "handbook#0000000000011", "document": "handbook", "score": 0.74}, {"id": "handbook#0000000000009", "document": "handbook", "score": 0.72}, {"id": "handbook#0000000000022", "document": "handbook", "score": 0.71}, {"id": "refund-policy#00000004", "document": "refund-policy", "score": 0.69}, {"id": "billing-faq#0000000006", "document": "billing-faq", "score": 0.67}, {"id": "release-notes#00000003", "document": "release-notes", "score": 0.57}, {"id": "handbook#0000000000040", "document": "handbook", "score": 0.52}]}, "key": null},
  {"name": "nine chunks of the handbook, seven of them passed over, each id 22 characters long", "base": null, "input": {"k": 5, "cap": 2, "answers": ["refund-policy#00000001", "billing-faq#0000000001"], "scored": [{"id": "handbook#0000000000001", "document": "handbook", "score": 0.9}, {"id": "handbook#0000000000002", "document": "handbook", "score": 0.89}, {"id": "refund-policy#00000001", "document": "refund-policy", "score": 0.88}, {"id": "handbook#0000000000003", "document": "handbook", "score": 0.87}, {"id": "handbook#0000000000004", "document": "handbook", "score": 0.86}, {"id": "handbook#0000000000005", "document": "handbook", "score": 0.85}, {"id": "handbook#0000000000006", "document": "handbook", "score": 0.84}, {"id": "release-notes#00000001", "document": "release-notes", "score": 0.83}, {"id": "handbook#0000000000007", "document": "handbook", "score": 0.82}, {"id": "handbook#0000000000008", "document": "handbook", "score": 0.81}, {"id": "handbook#0000000000009", "document": "handbook", "score": 0.8}, {"id": "billing-faq#0000000001", "document": "billing-faq", "score": 0.79}]}, "key": null},
];
const BASES = { lesson: data, bill: ALTERNATES[0], annual: ALTERNATES[1] };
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
  "an input without its answers": "the input holds exactly k, cap, answers and scored",
  "an input with a fifth field, the question": "the input holds exactly k, cap, answers and scored",
  "an input that is a list": "the input holds exactly k, cap, answers and scored",
  "an input that is null": "the input holds exactly k, cap, answers and scored",
  "an input with a fifth field named __proto__": "the input holds exactly k, cap, answers and scored",
  "room for four": "k is 4: 5, as the title counts five places in the context",
  "room for six": "k is 6: 5, as the title counts five places in the context",
  "room for five, written as text": "k is \"5\": 5, as the title counts five places in the context",
  "room that is true": "k is true: 5, as the title counts five places in the context",
  "room that is null": "k is null: 5, as the title counts five places in the context",
  "a cap of 1": "the cap is 1: 2, as with a cap of 1 the four documents would fill only four of the five places, and with a cap of 3 or more at most one chunk of the handbook as shipped would stay outside, where the price names two",
  "a cap of 3": "the cap is 3: 2, as with a cap of 1 the four documents would fill only four of the five places, and with a cap of 3 or more at most one chunk of the handbook as shipped would stay outside, where the price names two",
  "a cap of 2.5": "the cap is 2.5: 2, as with a cap of 1 the four documents would fill only four of the five places, and with a cap of 3 or more at most one chunk of the handbook as shipped would stay outside, where the price names two",
  "a cap that is a list of 2": "the cap is [2]: 2, as with a cap of 1 the four documents would fill only four of the five places, and with a cap of 3 or more at most one chunk of the handbook as shipped would stay outside, where the price names two",
  "a cap of 0 in the bill": "the cap is 0: 2, as with a cap of 1 the four documents would fill only four of the five places, and with a cap of 3 or more at most one chunk of the handbook as shipped would stay outside, where the price names two",
  "eleven chunks": "scored is a list of 11: a list of 12, as the title counts twelve chunks",
  "thirteen chunks": "scored is a list of 13: a list of 12, as the title counts twelve chunks",
  "chunks that are an object": "scored is {\"handbook#12\":0.82}: a list of 12, as the title counts twelve chunks",
  "chunks that are null": "scored is null: a list of 12, as the title counts twelve chunks",
  "a chunk without its score": "chunk 5 is {\"id\":\"handbook#14\",\"document\":\"handbook\"}: exactly an id, a document and a score",
  "a chunk with a fourth field, its text": "chunk 5 is {\"id\":\"handbook#14\",\"document\":\"handbook\",\"score\":0.76,\"text\":\"Refunds are issued within 30 days.\"}: exactly an id, a document and a score",
  "a chunk that is a list": "chunk 5 is [\"handbook#14\",\"handbook\",0.76]: exactly an id, a document and a score",
  "a chunk that is null": "chunk 12 is null: exactly an id, a document and a score",
  "a chunk with a field named __proto__ in place of its score": "chunk 12 is {\"id\":\"billing-faq#1\",\"document\":\"billing-faq\",\"__proto__\":0.58}: exactly an id, a document and a score",
  "a document that the key does not name": "the document of chunk 9 is \"faq\": one of handbook, refund-policy, billing-faq, release-notes, as the key names four documents and gives each its color",
  "a document written with a capital letter": "the document of chunk 1 is \"Handbook\": one of handbook, refund-policy, billing-faq, release-notes, as the key names four documents and gives each its color",
  "a document that is a number": "the document of chunk 1 is 1: one of handbook, refund-policy, billing-faq, release-notes, as the key names four documents and gives each its color",
  "a document that is a list holding handbook": "the document of chunk 1 is [\"handbook\"]: one of handbook, refund-policy, billing-faq, release-notes, as the key names four documents and gives each its color",
  "a document named __proto__": "the document of chunk 12 is \"__proto__\": one of handbook, refund-policy, billing-faq, release-notes, as the key names four documents and gives each its color",
  "an id of 23 characters": "the id of chunk 1 is \"handbook#11111111111111\": its document's name, a # and a number, in at most 22 characters, as the figure writes the id from 56 px and colors its bar by the document, and 22 characters end at 194.6 px, short of the bar at 196",
  "an id of 23 characters from the release notes": "the id of chunk 9 is \"release-notes#555555555\": its document's name, a # and a number, in at most 22 characters, as the figure writes the id from 56 px and colors its bar by the document, and 22 characters end at 194.6 px, short of the bar at 196",
  "an id that names another document than its own": "the id of chunk 1 is \"billing-faq#12\": its document's name, a # and a number, in at most 22 characters, as the figure writes the id from 56 px and colors its bar by the document, and 22 characters end at 194.6 px, short of the bar at 196",
  "an id without a number": "the id of chunk 1 is \"handbook#\": its document's name, a # and a number, in at most 22 characters, as the figure writes the id from 56 px and colors its bar by the document, and 22 characters end at 194.6 px, short of the bar at 196",
  "an id without its #": "the id of chunk 1 is \"handbook12\": its document's name, a # and a number, in at most 22 characters, as the figure writes the id from 56 px and colors its bar by the document, and 22 characters end at 194.6 px, short of the bar at 196",
  "an id with a letter after its number": "the id of chunk 1 is \"handbook#12a\": its document's name, a # and a number, in at most 22 characters, as the figure writes the id from 56 px and colors its bar by the document, and 22 characters end at 194.6 px, short of the bar at 196",
  "an id with a space before its number": "the id of chunk 1 is \"handbook# 12\": its document's name, a # and a number, in at most 22 characters, as the figure writes the id from 56 px and colors its bar by the document, and 22 characters end at 194.6 px, short of the bar at 196",
  "an id whose number is written in Arabic-Indic digits": "the id of chunk 1 is \"handbook#١٢\": its document's name, a # and a number, in at most 22 characters, as the figure writes the id from 56 px and colors its bar by the document, and 22 characters end at 194.6 px, short of the bar at 196",
  "an id whose number is a superscript two": "the id of chunk 1 is \"handbook#²\": its document's name, a # and a number, in at most 22 characters, as the figure writes the id from 56 px and colors its bar by the document, and 22 characters end at 194.6 px, short of the bar at 196",
  "an id that is a number": "the id of chunk 1 is 12: its document's name, a # and a number, in at most 22 characters, as the figure writes the id from 56 px and colors its bar by the document, and 22 characters end at 194.6 px, short of the bar at 196",
  "an id with a character beyond the basic plane": "the id of chunk 1 is \"handbook#1😀\": its document's name, a # and a number, in at most 22 characters, as the figure writes the id from 56 px and colors its bar by the document, and 22 characters end at 194.6 px, short of the bar at 196",
  "an id that ends in a lone surrogate": "the id of chunk 1 is \"handbook#1\\ud800\": its document's name, a # and a number, in at most 22 characters, as the figure writes the id from 56 px and colors its bar by the document, and 22 characters end at 194.6 px, short of the bar at 196",
  "an id that ends in a newline": "the id of chunk 1 is \"handbook#12\\n\": its document's name, a # and a number, in at most 22 characters, as the figure writes the id from 56 px and colors its bar by the document, and 22 characters end at 194.6 px, short of the bar at 196",
  "an id with its # doubled": "the id of chunk 1 is \"handbook##12\": its document's name, a # and a number, in at most 22 characters, as the figure writes the id from 56 px and colors its bar by the document, and 22 characters end at 194.6 px, short of the bar at 196",
  "a score of 0.94": "the score of chunk 1 is 0.94: a number of two decimals from 0.01 to 0.93, as the figure writes it with two, 8 px past the end of its bar, which is 200 px a point long, so that 0.93 ends at 415.2 px, short of the mark of a chunk that answers, at 416",
  "a score of 0": "the score of chunk 12 is 0: a number of two decimals from 0.01 to 0.93, as the figure writes it with two, 8 px past the end of its bar, which is 200 px a point long, so that 0.93 ends at 415.2 px, short of the mark of a chunk that answers, at 416",
  "a negative score": "the score of chunk 12 is -0.58: a number of two decimals from 0.01 to 0.93, as the figure writes it with two, 8 px past the end of its bar, which is 200 px a point long, so that 0.93 ends at 415.2 px, short of the mark of a chunk that answers, at 416",
  "a score of three decimals": "the score of chunk 12 is 0.585: a number of two decimals from 0.01 to 0.93, as the figure writes it with two, 8 px past the end of its bar, which is 200 px a point long, so that 0.93 ends at 415.2 px, short of the mark of a chunk that answers, at 416",
  "a score of 0.3 written 0.30000000000000004": "the score of chunk 12 is 0.30000000000000004: a number of two decimals from 0.01 to 0.93, as the figure writes it with two, 8 px past the end of its bar, which is 200 px a point long, so that 0.93 ends at 415.2 px, short of the mark of a chunk that answers, at 416",
  "a score that is text": "the score of chunk 12 is \"0.58\": a number of two decimals from 0.01 to 0.93, as the figure writes it with two, 8 px past the end of its bar, which is 200 px a point long, so that 0.93 ends at 415.2 px, short of the mark of a chunk that answers, at 416",
  "a score that is true": "the score of chunk 12 is true: a number of two decimals from 0.01 to 0.93, as the figure writes it with two, 8 px past the end of its bar, which is 200 px a point long, so that 0.93 ends at 415.2 px, short of the mark of a chunk that answers, at 416",
  "a score of ten to the four hundredth": "the score of chunk 12 is Infinity: a number of two decimals from 0.01 to 0.93, as the figure writes it with two, 8 px past the end of its bar, which is 200 px a point long, so that 0.93 ends at 415.2 px, short of the mark of a chunk that answers, at 416",
  "a score that is null": "the score of chunk 12 is null: a number of two decimals from 0.01 to 0.93, as the figure writes it with two, 8 px past the end of its bar, which is 200 px a point long, so that 0.93 ends at 415.2 px, short of the mark of a chunk that answers, at 416",
  "chunk 12 made chunk 1 again": "chunk 12 is chunk 1 again: 12 different ids, as the figure tells the chunks apart by their ids",
  "one id twice, at two scores": "chunk 11 is chunk 1 again: 12 different ids, as the figure tells the chunks apart by their ids",
  "no chunk from the release notes": "the documents hold 7, 3, 2, 0 chunks: at least one each, as the practice variation says that a cap of 1 fills four of the five places",
  "the bill without its refund policy": "the documents hold 9, 0, 1, 2 chunks: at least one each, as the practice variation says that a cap of 1 fills four of the five places",
  "the annual plan without its release note": "the documents hold 7, 2, 3, 0 chunks: at least one each, as the practice variation says that a cap of 1 fills four of the five places",
  "the handbook with as many chunks as the billing FAQ": "the documents hold 4, 3, 4, 1 chunks: the handbook more than any other, as the caption calls it one long handbook",
  "the handbook with fewer chunks than the billing FAQ": "the documents hold 4, 2, 5, 1 chunks: the handbook more than any other, as the caption calls it one long handbook",
  "one answer": "the answers are [\"refund-policy#2\"]: the ids of two chunks, from two documents other than the handbook, as the caption says that two chunks answer the question, in two other documents",
  "three answers": "the answers are [\"refund-policy#2\",\"billing-faq#4\",\"release-notes#5\"]: the ids of two chunks, from two documents other than the handbook, as the caption says that two chunks answer the question, in two other documents",
  "an answer from the handbook": "the answers are [\"handbook#12\",\"billing-faq#4\"]: the ids of two chunks, from two documents other than the handbook, as the caption says that two chunks answer the question, in two other documents",
  "two answers from one document": "the answers are [\"refund-policy#2\",\"refund-policy#1\"]: the ids of two chunks, from two documents other than the handbook, as the caption says that two chunks answer the question, in two other documents",
  "an answer that is no chunk": "the answers are [\"refund-policy#2\",\"billing-faq#9\"]: the ids of two chunks, from two documents other than the handbook, as the caption says that two chunks answer the question, in two other documents",
  "the same answer twice": "the answers are [\"refund-policy#2\",\"refund-policy#2\"]: the ids of two chunks, from two documents other than the handbook, as the caption says that two chunks answer the question, in two other documents",
  "answers that are one text": "the answers are \"refund-policy#2\": the ids of two chunks, from two documents other than the handbook, as the caption says that two chunks answer the question, in two other documents",
  "an answer that is a number": "the answers are [\"refund-policy#2\",4]: the ids of two chunks, from two documents other than the handbook, as the caption says that two chunks answer the question, in two other documents",
  "an answer that ends in a lone surrogate": "the answers are [\"refund-policy#2\",\"billing-faq#4\\ud800\"]: the ids of two chunks, from two documents other than the handbook, as the caption says that two chunks answer the question, in two other documents",
  "answers that are null": "the answers are null: the ids of two chunks, from two documents other than the handbook, as the caption says that two chunks answer the question, in two other documents",
  "both answers among the five best": "the five best hold 3 chunks of the handbook and 2 of the two that answer: 4 and 1, as the line as shipped says that one chunk that answers is in the context, and the price names two chunks of the handbook that stay outside",
  "no answer among the five best": "the five best hold 5 chunks of the handbook and 0 of the two that answer: 4 and 1, as the line as shipped says that one chunk that answers is in the context, and the price names two chunks of the handbook that stay outside",
  "three chunks of the handbook among the five best": "the five best hold 3 chunks of the handbook and 1 of the two that answer: 4 and 1, as the line as shipped says that one chunk that answers is in the context, and the price names two chunks of the handbook that stay outside",
  "the answers named as the billing FAQ and the release note, so that none is among the five best": "the five best hold 4 chunks of the handbook and 0 of the two that answer: 4 and 1, as the line as shipped says that one chunk that answers is in the context, and the price names two chunks of the handbook that stay outside",
  "every chunk at one score, taken in order of id": "the five best hold 3 chunks of the handbook and 1 of the two that answer: 4 and 1, as the line as shipped says that one chunk that answers is in the context, and the price names two chunks of the handbook that stay outside",
  "the second answer below two chunks the rule takes first": "with the rule the context holds 1 of the two chunks that answer: both, as the line of the rule says that they are in the context",
  "the second answer below both chunks the rule takes instead": "with the rule the context holds 1 of the two chunks that answer: both, as the line of the rule says that they are in the context",
  "the bill with its second answer at place 11": "with the rule the context holds 1 of the two chunks that answer: both, as the line of the rule says that they are in the context",
  "the annual plan with its second answer below the release note": "with the rule the context holds 1 of the two chunks that answer: both, as the line of the rule says that they are in the context",
};
// The limit each reason names: the key of the limit, and the pattern of its reason.
const KEYS = [
  ['fields', /^the input holds exactly k, cap, answers and scored$/],
  ['k', /^k is .*: 5, as the title counts five places in the context$/s],
  ['cap', /^the cap is .*: 2, as with a cap of 1 the four documents would fill only four of the five places, and with a cap of 3 or more at most one chunk of the handbook as shipped would stay outside, where the price names two$/s],
  ['scored', /^scored is .*: a list of 12, as the title counts twelve chunks$/s],
  ['chunk', /^chunk [0-9]+ is .*: exactly an id, a document and a score$/s],
  ['document', /^the document of chunk [0-9]+ is .*: one of handbook, refund-policy, billing-faq, release-notes, as the key names four documents and gives each its color$/s],
  ['id', /^the id of chunk [0-9]+ is .*: its document's name, a # and a number, in at most 22 characters, as the figure writes the id from 56 px and colors its bar by the document, and 22 characters end at 194\.6 px, short of the bar at 196$/s],
  ['score', /^the score of chunk [0-9]+ is .*: a number of two decimals from 0\.01 to 0\.93, as the figure writes it with two, 8 px past the end of its bar, which is 200 px a point long, so that 0\.93 ends at 415\.2 px, short of the mark of a chunk that answers, at 416$/s],
  ['repeated', /^chunk [0-9]+ is chunk [0-9]+ again: 12 different ids, as the figure tells the chunks apart by their ids$/],
  ['documents', /^the documents hold [0-9]+, [0-9]+, [0-9]+, [0-9]+ chunks: at least one each, as the practice variation says that a cap of 1 fills four of the five places$/],
  ['handbook', /^the documents hold [0-9]+, [0-9]+, [0-9]+, [0-9]+ chunks: the handbook more than any other, as the caption calls it one long handbook$/],
  ['answers', /^the answers are .*: the ids of two chunks, from two documents other than the handbook, as the caption says that two chunks answer the question, in two other documents$/s],
  ['shipped', /^the five best hold [0-9]+ chunks of the handbook and [0-9]+ of the two that answer: 4 and 1, as the line as shipped says that one chunk that answers is in the context, and the price names two chunks of the handbook that stay outside$/],
  ['rule', /^with the rule the context holds [0-9]+ of the two chunks that answer: both, as the line of the rule says that they are in the context$/],
];
const keyOf = (message) => {
  const keys = KEYS.filter(([, pattern]) => pattern.test(message)).map(([key]) => key);
  assert.equal(keys.length, 1, `one limit names "${message}"`);
  return keys[0];
};

test('the further inputs are drawn only within the limits: each input at an edge is drawn, or refused with its reason', () => {
  assert.deepEqual(KEYS.map(([key]) => key), ['fields', 'k', 'cap', 'scored', 'chunk', 'document', 'id', 'score', 'repeated', 'documents', 'handbook', 'answers', 'shipped', 'rule']);
  assert.equal(PREFIX, 'these chunks cannot be drawn truthfully: ');
  assert.deepEqual([FIELDS, CHUNK_FIELDS, DOCUMENTS], [['k', 'cap', 'answers', 'scored'], ['id', 'document', 'score'], DOCS]);
  assert.deepEqual([LIMIT_CASES.length, new Set(LIMIT_CASES.map(({ name }) => name)).size], [103, 103]);
  const refused = {};
  const drawn = [];
  for (const entry of LIMIT_CASES) {
    const input = inputOf(entry);
    if (entry.key === null) {
      assert.ok(drawable(input), `${entry.name}: every condition holds`);
      const replay = replayOf(input, null, entry.name);
      traceHolds(replay.trace, input, entry.name);
      claimsHold(input, entry.name);
      assert.deepEqual(replay.timeline.beats.map((beat) => beat.caption), captionsFor(input), entry.name);
      drawn.push(replay);
      continue;
    }
    assert.ok(!drawable(input), `${entry.name}: a condition fails`);
    let message = null;
    assert.throws(() => buildTrace(input), (error) => {
      message = error.message;
      return error instanceof RangeError && error.message.startsWith(PREFIX);
    }, `${entry.name}: refused`);
    const reason = message.slice(PREFIX.length);
    assert.equal(keyOf(reason), entry.key, `${entry.name}: refused at ${entry.key}`);
    refused[entry.name] = reason;
  }
  assert.deepEqual(refused, REFUSALS);
  assert.equal(drawn.length, 25, 'Twenty-five inputs at an edge are drawn');
  assert.deepEqual(new Set(Object.values(refused).map(keyOf)), new Set(KEYS.map(([key]) => key)), 'every limit refuses an input first');
  for (const replay of drawn) {
    for (let t = 0; t <= replay.timeline.duration + 1e-9; t += 0.25) {
      const paced = sceneHolds(replay, t);
      textsHold(replay, t, paced);
      rectsHold(replay, t, paced);
    }
    keepsApart(replay, replay.label, [...stepEnds(replay), replay.timeline.duration]);
  }
  // Where the two languages part, the limits refuse the input in both, or both draw it alike: JSON's 5.0 is 5 in
  // JavaScript, and Python draws it as 5 too; a character beyond the basic plane is two in JavaScript.
  const byName = Object.fromEntries(LIMIT_CASES.map((entry) => [entry.name, inputOf(entry)]));
  assert.deepEqual(buildTrace(byName['room for five, written 5.0']), expected, "room for five written 5.0 leaves the lesson's trace");
  assert.equal('\u{1f600}'.length, 2);
  // An id is written from 56 px, 6.3 px a character: 22 end at 194.6, short of the bar at 196, and 23 at 200.9. A score
  // of 0.93 is written from 394 px and ends at 415.2, short of the mark of a chunk that answers at 416; one of 0.94 would
  // end at 417.2; and a score of 0.01 has a bar of 2 px.
  assert.deepEqual([COUNT, PLACES, CAP_DRAWN, LONGEST, SCORES], [12, 5, 2, 22, [0.01, 0.93]]);
  assert.deepEqual([22, 23].map((length) => micro(56 + length * 6.3)), [194.6, 200.9]);
  assert.deepEqual([0.93, 0.94].map((score) => micro(196 + score * 200 + 8 + 4 * 6.3)), [415.2, 417.2]);
  assert.deepEqual([idFits('x'.repeat(22)), idFits('x'.repeat(23)), scoreFits(0.01), scoreFits(0.93), scoreFits(0.94), scoreFits(0.005), twoDecimals(0.07), twoDecimals(0.585)],
    [true, false, true, true, false, false, true, false]);
});

// The sweep of the count tests, the same in both suites: the lesson's first 0 to 15 chunks, with three more after its
// twelve; its chunk 1 at each score from 0.00 to 1.00; its chunk 7, the second that answers, at each score from 0.40 to
// 0.90; the id of its chunk 1 with a number of 1 to 20 digits; the id of its chunk 5 ending in each character from 30
// to 128; its chunk 12 made chunk 1 to 12 again; a cap of 0 to 6; room for 0 to 8; its chunk 9, the release note,
// moved to each document; and the first 0 to 7 of its chunks of the handbook, from the bottom up, moved to the refund
// policy.
const SWEEP_MORE = [{ id: 'handbook#44', document: 'handbook', score: 0.5 }, { id: 'billing-faq#8', document: 'billing-faq', score: 0.45 },
  { id: 'release-notes#6', document: 'release-notes', score: 0.4 }];
const sweepInput = (base, change) => { const input = structuredClone(base); change(input); return input; };
// Chunk `place`, counted from 1, moved to another document, with the number of its id.
const sweepMoved = (input, place, document) => {
  const chunk = input.scored[place - 1];
  chunk.id = `${document}#${chunk.id.split('#')[1]}`;
  chunk.document = document;
};
const SWEEP = [];
for (let count = 0; count <= 15; count += 1) {
  SWEEP.push(['counts', `the lesson's first ${count} chunks`, sweepInput(data, (input) => { input.scored = [...input.scored, ...structuredClone(SWEEP_MORE)].slice(0, count); })]);
}
for (let step = 0; step <= 100; step += 1) {
  SWEEP.push(['scores', `chunk 1 at ${step} hundredths`, sweepInput(data, (input) => { input.scored[0].score = step / 100; })]);
}
for (let step = 40; step <= 90; step += 1) {
  SWEEP.push(['answer scores', `chunk 7 at ${step} hundredths`, sweepInput(data, (input) => { input.scored[6].score = step / 100; })]);
}
for (let digits = 1; digits <= 20; digits += 1) {
  SWEEP.push(['lengths', `chunk 1 with a number of ${digits} digits`, sweepInput(data, (input) => { input.scored[0].id = `handbook#${'1'.repeat(digits)}`; })]);
}
for (let code = 30; code <= 128; code += 1) {
  SWEEP.push(['characters', `chunk 5 ending in the character ${code}`, sweepInput(data, (input) => { input.scored[4].id = `handbook#1${String.fromCharCode(code)}`; })]);
}
for (let place = 1; place <= 12; place += 1) {
  SWEEP.push(['repeats', `chunk 12 made chunk ${place}`, sweepInput(data, (input) => { input.scored[11] = structuredClone(input.scored[place - 1]); })]);
}
for (let cap = 0; cap <= 6; cap += 1) SWEEP.push(['caps', `a cap of ${cap}`, sweepInput(data, (input) => { input.cap = cap; })]);
for (let k = 0; k <= 8; k += 1) SWEEP.push(['rooms', `room for ${k}`, sweepInput(data, (input) => { input.k = k; })]);
for (const document of ['handbook', 'refund-policy', 'billing-faq', 'release-notes']) {
  SWEEP.push(['documents', `the release note moved to the ${document}`, sweepInput(data, (input) => sweepMoved(input, 9, document))]);
}
for (let moved = 0; moved <= 7; moved += 1) {
  SWEEP.push(['handbook sizes', `${moved} chunks of the handbook moved to the refund policy`, sweepInput(data, (input) => {
    for (const place of [11, 8, 6, 5, 3, 2, 1].slice(0, moved)) sweepMoved(input, place, 'refund-policy');
  })]);
}
// The lesson's first 0 to 15 chunks, with three more after its twelve; its chunk 1 at each score from 0.00 to 1.00; its
// chunk 7, the second that answers, at each score from 0.40 to 0.90; the id of its chunk 1 with a number of 1 to 20
// digits; the id of its chunk 5 ending in each character from 30 to 128; its chunk 12 made chunk 1 to 12 again; a cap of
// 0 to 6; room for 0 to 8; its release note moved to each document; and the first 0 to 7 of its chunks of the handbook,
// from the bottom up, moved to the refund policy: the model draws exactly those every condition holds of, worked out
// here, and refuses every other. Every caption is read at 60 characters a second at most, and the picture keeps every
// text on the canvas and apart where it rests.
test('the further inputs: every set of chunks the limits allow is drawn at a reading pace and fits the canvas, and every other is refused', () => {
  const KINDS_SWEPT = ['counts', 'scores', 'answer scores', 'lengths', 'characters', 'repeats', 'caps', 'rooms', 'documents', 'handbook sizes'];
  const swept = Object.fromEntries(KINDS_SWEPT.map((kind) => [kind, 0]));
  const allowed = Object.fromEntries(KINDS_SWEPT.map((kind) => [kind, 0]));
  let fastest = 0;
  let longest = 0;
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
    for (const line of linesUnder(workedOut(input))) longest = Math.max(longest, line.length);
    keepsApart(replay, what, [...stepEnds(replay), replay.timeline.duration]);
  }
  assert.deepEqual(swept, {"counts": 16, "scores": 101, "answer scores": 51, "lengths": 20, "characters": 99, "repeats": 12, "caps": 7, "rooms": 9, "documents": 4, "handbook sizes": 8});
  assert.deepEqual(allowed, {"counts": 1, "scores": 93, "answer scores": 12, "lengths": 13, "characters": 8, "repeats": 1, "caps": 1, "rooms": 1, "documents": 1, "handbook sizes": 3}, 'the counts allowed');
  assert.equal(longest, 102, 'the longest line under the list in the sweep');
  assert.ok(fastest <= 60, `the fastest caption is read at ${fastest.toFixed(2)} characters a second`);
});
