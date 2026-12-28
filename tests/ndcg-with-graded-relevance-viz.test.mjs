// The lesson animation must replay the real scores: its trace is compared
// with the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import { near as within, micro, frame, momentsOf } from './helpers/lesson-motion.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, gain, dcg, ndcg, reciprocalRank, ndcgJudgedOnly, W, H, CELL_X, CELL_STEP, CELL_W, CELL_H, ROW_Y, SCALE, SUM_H, SUM_Y, DROP, RISE } from '../scenarios/ndcg-with-graded-relevance/visuals/gradedRankingModel.js';

const read = (relative) => JSON.parse(fs.readFileSync(new URL(relative, import.meta.url), 'utf8'));
const data = read('../scenarios/ndcg-with-graded-relevance/python/fixtures/queries.json');
const expected = read('../scenarios/ndcg-with-graded-relevance/python/fixtures/expected-trace.json');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const close = (a, b) => Math.abs(a - b) < 1e-9;
// Every order of a list, to find the best possible sum without sorting.
const orders = (items) => (items.length <= 1 ? [items] : items.flatMap((item, index) => orders([...items.slice(0, index), ...items.slice(index + 1)]).map((rest) => [item, ...rest])));

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual([0, 1, 2, 3].map(gain), [0, 1, 3, 7]);
  assert.deepEqual([dcg([]), dcg([2])], [0, 3]);
  assert.ok(close(dcg([2, 1, 0, 0, 0]), 3 + 1 / Math.log2(3)));
  for (const { judged, old, new: fresh } of data.queries) {
    const best = Math.max(...orders(Object.values(judged)).map((order) => dcg(order.slice(0, data.k))));
    for (const ranking of [old, fresh]) {
      const score = ndcg(ranking, judged, data.k);
      assert.ok(score >= 0 && score <= 1);
      assert.ok(close(score, dcg(ranking.slice(0, data.k).map((page) => judged[page] ?? 0)) / best), 'the best possible sum is the best of all orders');
    }
    const ideal = Object.keys(judged).sort((a, b) => judged[b] - judged[a]);
    assert.equal(ndcg(ideal, judged, data.k), 1);
    assert.equal(ndcgJudgedOnly(old, judged, data.k), ndcg(old, judged, data.k), 'a ranking in which every page was judged scores as before');
  }
  const [first] = data.queries;
  assert.deepEqual([ndcg(first.old, first.judged, 1), ndcg(['d', 'a', 'b'], first.judged, 1), ndcg(['x', 'y'], first.judged, 5)], [1, 0, 0]);
  assert.throws(() => ndcg(['a'], { a: 0 }, 5), /no judged page is relevant/);
  assert.throws(() => ndcg(['a'], { a: 2 }, 0), /k must be at least 1/);
  assert.deepEqual([reciprocalRank(['d', 'e', 'c'], first.judged), reciprocalRank(['d', 'e', 'x'], first.judged), reciprocalRank([], first.judged)], [1 / 3, 0, 0]);
  assert.deepEqual(data.queries.map((query) => reciprocalRank(query.old, query.judged)), [1, 1, 1, 0.25]);
  assert.equal(ndcgJudgedOnly(['x', 'y', 'a'], { a: 2, b: 0 }, 1), 1, 'a judged page moves up past pages nobody judged');
  assert.equal(data.queries.length, 4, 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty-five seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['intro', 'shipped', 'old', 'fresh', 'best', 'table', 'unjudged', 'practice']);
});

test('captions state the measured results, in the numbers the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['Judges graded every page: 2 if it answers the question, 1 if it relates to it, and 0 otherwise',
    'Both rankers have one at rank 1, so both get a reciprocal rank of 1.00',
    'For the old ranker that is 3.00 and 0.63, a sum of 3.63',
    'The new ranker has the page that answers at rank 4, where its 3 points are divided by 2.32 and count 1.29. Its sum is 2.92',
    'Divide by the best that any order of the judged pages could reach, 4.13. The old ranker scores 0.88, and the new one 0.71',
    'Over the 4 queries, MRR goes from 0.81 up to 1.00, and nDCG at 5 goes from 0.82 down to 0.68',
    "3 of the new ranker's 20 results were never judged",
    'The new ranker then scores 0.74, still 0.07 below the old ranker']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  const output = fs.readFileSync(new URL('../scenarios/ndcg-with-graded-relevance/python/fixtures/expected-output.txt', import.meta.url), 'utf8');
  for (const printed of ['how long do refunds take        1.00  1.00      0.88  0.71', 'mean                            0.81  1.00      0.82  0.68', 'better, by 0.19', 'worse, by 0.14']) assert.ok(output.includes(printed), printed);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('what shipped is shown first, then what each result adds, and the scores only when the best order is there', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const at = scene(t);
    for (const row of [at.old, at.fresh]) {
      for (let index = 1; index < row.cells.length; index += 1) {
        assert.ok(row.cells[index - 1] >= row.cells[index], `the cells appear in the order of the ranks at ${t}`);
        assert.ok(row.partsShown[index - 1] >= row.partsShown[index], `and so does what they add at ${t}`);
      }
      if (row.sum > 0) assert.ok(row.partsShown.every((value) => value === 1), `a sum waits for its five parts at ${t}`);
      if (row.score > 0) assert.equal(at.ideal.alpha, 1, `a score waits for the best possible order at ${t}`);
    }
    if (at.marked > 0) assert.ok(at.old.cells.every((value) => value === 1) && at.fresh.cells.every((value) => value === 1));
    if (at.old.partsShown[0] > 0) assert.equal(at.marked, 1, `what shipped comes before the gains at ${t}`);
    if (at.fresh.partsShown[0] > 0) assert.equal(at.old.sum, 1, `the old ranker is added up before the new one at ${t}`);
    if (at.table.some((entry) => entry.alpha > 0)) assert.ok(at.old.score === 1 && at.fresh.score === 1);
    if (at.means.alpha > 0) assert.ok(at.table.every((entry) => entry.alpha === 1), `the means come after the four queries at ${t}`);
    if (at.unjudged.alpha > 0) assert.equal(at.means.alpha, 1);
  }
  const shipped = beatOf('shipped');
  const marked = scene(shipped.start + shipped.duration - 0.01);
  assert.deepEqual([marked.marked, marked.old.firstGraded, marked.fresh.firstGraded], [1, 0, 0], 'both rows have their first graded page at rank 1');
});

test('the numbers drawn for the first query add up', () => {
  const end = scene(timeline.duration);
  for (const row of [end.old, end.fresh]) {
    const sum = row.parts.reduce((total, part) => total + Number(part), 0);
    assert.ok(Math.abs(sum - Number(row.dcg)) < 0.0003, `${row.parts.join(' + ')} is ${row.dcg}`);
    assert.ok(Math.abs(Number(row.dcg) / Number(end.ideal.dcg) - Number(row.ndcg)) < 0.0002, 'the score is the sum over the best possible sum');
    row.grades.forEach((grade, index) => assert.equal((gain(grade) / Math.log2(index + 2)).toFixed(4), row.parts[index]));
  }
  assert.deepEqual([end.ideal.grades, end.old.grades, end.fresh.grades], [[2, 1, 1, 0, 0], [2, 1, 0, 0, 0], [1, 1, 0, 2, 0]]);
  assert.deepEqual(end.discounts, ['1.0000', '0.6309', '0.5000', '0.4307', '0.3869']);
});

test('the final scene holds the three rows, the table of four queries, the means, and the practice line', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual([end.old.dcg, end.old.ndcg, end.old.rr, end.fresh.dcg, end.fresh.ndcg, end.fresh.rr, end.ideal.dcg], ['3.6309', '0.8790', '1.0000', '2.9230', '0.7076', '1.0000', '4.1309']);
  assert.ok([end.old, end.fresh].every((row) => row.cells.every((value) => value === 1) && row.partsShown.every((value) => value === 1) && row.sum === 1 && row.score === 1));
  assert.deepEqual(end.table.map((entry) => [entry.text, entry.rrOld, entry.rrNew, entry.ndcgOld, entry.ndcgNew, entry.alpha]),
    [['how long do refunds take', '1.0000', '1.0000', '0.8790', '0.7076', 1], ['reset my password', '1.0000', '1.0000', '0.9639', '0.6885', 1],
      ['export my data', '1.0000', '1.0000', '0.9871', '0.6788', 1], ['change the invoice address', '0.2500', '1.0000', '0.4382', '0.6313', 1]]);
  assert.deepEqual(end.means, { rrOld: '0.8125', rrNew: '1.0000', ndcgOld: '0.8171', ndcgNew: '0.6765', alpha: 1 });
  assert.deepEqual(end.unjudged, { old: 0, new: 3, results: 20, alpha: 1 });
  assert.deepEqual([end.practice, end.practiceTrace], [1, { scores: ['0.7076', '0.6885', '0.7760', '0.7967'], mean: '0.7422' }]);
});

test('every sampled moment is consistent: two rows of five, values in range, and steps that only add', () => {
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const at = scene(t);
    assert.ok(at.caption.length > 20, `caption at ${t}`);
    assert.deepEqual([at.old.cells.length, at.fresh.cells.length, at.table.length], [5, 5, 4]);
    const values = [...[at.old, at.fresh].flatMap((row) => [...row.cells, ...row.partsShown, row.sum, row.score]), at.marked, at.discount, at.ideal.alpha,
      ...at.table.map((entry) => entry.alpha), at.means.alpha, at.unjudged.alpha, at.practice];
    for (const value of values) assert.ok(value >= 0 && value <= 1);
    if (before) values.forEach((value, index) => assert.ok(value >= before[index], `nothing is taken back at ${t}`));
    before = values;
  }
});

test('drawScene runs against a bare 2D context at sampled moments', () => {
  const calls = new Set();
  const ctx = new Proxy({}, {
    get: (target, key) => (key === 'canvas' ? { width: W, height: H } : (...args) => { calls.add(String(key)); return undefined; }),
    set: () => true,
  });
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  drawScene(ctx, scene(timeline.duration));
  for (const needed of ['fillRect', 'fillText', 'strokeRect']) assert.ok(calls.has(needed), needed);
});

// ---------------------------------------------------------------- the motion
// Every cell drops into its place in the ranking; what shipped closes in on the page it looks at; each result's
// part grows onto the end of its row's sum as it is written; the best order's sum grows, and its length falls onto
// each ranker's sum, so the share filled is the score; the rows of the table rise into place.
const drawnAt = (seconds) => frame(W, H, scene, drawScene, seconds);
const END = scene(timeline.duration);
const GREEN = '#62d98a', AMBER = '#f0b94b', INK = '#e9edf6';
const cellsOf = (drawn) => drawn.rects.filter((rect) => rect.w === CELL_W && rect.h === CELL_H);

test('every cell drops into its place in the ranking as it comes in', () => {
  let dropping = 0;
  for (const kind of ['intro', 'best']) for (const t of momentsOf(timeline, kind)) {
    for (const rect of cellsOf(drawnAt(t))) {
      const rank = Math.round((rect.x - CELL_X) / CELL_STEP);
      assert.ok(within(rect.x, CELL_X + rank * CELL_STEP), `a cell stands over a rank (${t})`);
      const home = Object.values(ROW_Y).find((y) => rect.y <= y + 1e-9 && rect.y >= y - DROP - 1e-9);
      assert.ok(home !== undefined, `a cell is on its way into a row, never past it (${t}, ${rect.y})`);
      if (rect.y < home - 1) dropping += 1;
    }
  }
  assert.ok(dropping > 10, 'the cells are seen dropping in');
  assert.deepEqual(cellsOf(drawnAt(timeline.duration)).map((rect) => rect.y), [ROW_Y.ideal, ROW_Y.ideal, ROW_Y.ideal, ROW_Y.ideal, ROW_Y.ideal,
    ROW_Y.old, ROW_Y.old, ROW_Y.old, ROW_Y.old, ROW_Y.old, ROW_Y.fresh, ROW_Y.fresh, ROW_Y.fresh, ROW_Y.fresh, ROW_Y.fresh]);
});

test('what shipped closes in on the first page with any grade, at rank 1 in both rows', () => {
  const marks = (t) => drawnAt(t).strokes.filter((entry) => entry.color === AMBER && entry.y < 400);
  let wide = 0;
  for (const t of momentsOf(timeline, 'shipped')) {
    for (const entry of marks(t)) {
      const centre = [entry.x + entry.w / 2, entry.y + entry.h / 2];
      assert.ok(within(centre[0], CELL_X + CELL_W / 2, 1e-6) && [ROW_Y.old, ROW_Y.fresh].some((y) => within(centre[1], y + CELL_H / 2, 1e-6)), `the mark is centred on a rank 1 cell (${t})`);
      assert.ok(entry.w >= CELL_W + 6 - 1e-9, 'it never closes tighter than the cell');
      if (entry.w > CELL_W + 7) wide += 1;
    }
  }
  assert.ok(wide > 3, 'it is seen closing in');
  assert.deepEqual(marks(timeline.duration).map((entry) => micro(entry.w)), [CELL_W + 6, CELL_W + 6]);
});

test('each part grows onto the end of its row\'s sum as it is written, and the whole bar is the sum', () => {
  const pieces = (t, y) => drawnAt(t).rects.filter((rect) => rect.color === GREEN && within(rect.y, y) && rect.h === SUM_H);
  for (const [row, y] of [[END.old, SUM_Y.old], [END.fresh, SUM_Y.fresh]]) {
    let at = 0;
    const expected = [];
    for (const part of row.parts.map(Number)) {
      if (part * SCALE > 1) expected.push([micro(CELL_X + at * SCALE), micro(part * SCALE - 1)]);
      at += part;
    }
    assert.deepEqual(pieces(timeline.duration, y).map((rect) => [micro(rect.x), micro(rect.w)]), expected, `${row.name}: one piece for each part that is not zero, end to end`);
    assert.ok(Math.abs(at - Number(row.dcg)) < 0.0003, 'the pieces add up to the sum');
  }
  const growing = momentsOf(timeline, 'fresh').some((t) => pieces(t, SUM_Y.fresh).some((rect) => within(rect.x, CELL_X + (1 + 0.6309) * SCALE, 1e-3) && rect.w > 2 && rect.w < 1.292 * SCALE - 2));
  assert.ok(growing, 'the part of the page at rank 4 is seen growing onto the end of the new ranker\'s sum');
});

test('the best order\'s length falls onto each ranker\'s sum, and the share it fills is the score', () => {
  const ideal = Number(END.ideal.dcg);
  const outlines = (t) => drawnAt(t).strokes.filter((entry) => entry.color === INK && within(entry.w, ideal * SCALE - 1, 0.05));
  assert.deepEqual(outlines(timeline.duration).map((entry) => micro(entry.y)), [micro(SUM_Y.old - 1.5), micro(SUM_Y.fresh - 1.5)]);
  for (const row of [END.old, END.fresh]) assert.ok(Math.abs(Number(row.dcg) / ideal - Number(row.ndcg)) < 0.0002, `${row.name}: the filled share is its score`);
  let falling = 0;
  for (const t of momentsOf(timeline, 'best')) for (const entry of outlines(t)) {
    assert.ok(entry.y >= SUM_Y.ideal - 1.5 - 1e-9 && entry.y <= SUM_Y.fresh - 1.5 + 1e-9, `between the best order's sum and the rankers' (${t})`);
    if (entry.y < SUM_Y.old - 2) falling += 1;
  }
  assert.ok(falling > 3, 'the best order\'s length is seen falling');
  const sums = (t) => drawnAt(t).rects.filter((rect) => rect.color === GREEN && within(rect.y, SUM_Y.ideal)).reduce((sum, rect) => sum + rect.w + 1, 0);
  assert.ok(Math.abs(sums(timeline.duration) - ideal * SCALE) < 0.05, 'the best order\'s sum, to the four places the trace keeps');
  assert.ok(momentsOf(timeline, 'best').some((t) => sums(t) > 2 && sums(t) < ideal * SCALE - 2), 'the best order\'s sum is seen growing');
});

test('the rows of the table rise into their places as they are added', () => {
  const rowsAt = (t) => drawnAt(t).texts.filter((text) => END.table.some((entry) => entry.text === text.text) || text.text === 'mean');
  assert.deepEqual(rowsAt(timeline.duration).map((text) => text.y), [304, 320, 336, 352, 374]);
  assert.ok(momentsOf(timeline, 'table').some((t) => rowsAt(t).some((text) => [304, 320, 336, 352, 374].every((y) => text.y !== y) && text.y < 374 + RISE)), 'a row is seen rising');
});
