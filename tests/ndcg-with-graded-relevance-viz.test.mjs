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

// ---------------------------------------------------------- further inputs

// After each rest the figure replays two further inputs (alternate-inputs.json): the developer docs of an API, whose
// first query, about rotating a key, has three pages that relate beside the one that answers, and a travel help
// center, whose first query, about cancelling a booking, has one. Their traces (alternate-traces.json) are what the
// Python suite derives from the real functions. The tests below hold each to what the lesson's own queries are held
// to, against what is found here apart from the model: every grade looked up, what each rank adds, the best order
// found by trying every order, both scores, the means, the pages nobody judged, and the captions and texts written
// from those.
import { createHash } from 'node:crypto';
import { PREFIX, LEFT, RIGHT, TEXT_MAX, TABLE_MAX, REACH } from '../scenarios/ndcg-with-graded-relevance/visuals/gradedRankingModel.js';

const alternateInputs = read('../scenarios/ndcg-with-graded-relevance/python/fixtures/alternate-inputs.json');
const alternateTraces = read('../scenarios/ndcg-with-graded-relevance/python/fixtures/alternate-traces.json');
const replayOf = (input, stored, label) => {
  const built = buildTrace(input);
  const laid = buildTimeline(built);
  return { label, data: input, trace: built, stored, timeline: laid, at: (seconds) => sceneAt(laid, built, input, seconds) };
};
const lessonReplay = replayOf(data, expected, "the lesson's queries");
const FURTHER_LABELS = ["an API's developer docs", 'a travel help center'];
const further = () => alternateInputs.map((input, index) => replayOf(input, alternateTraces[index], FURTHER_LABELS[index]));
const beatIn = (replay, kind) => replay.timeline.beats.find((beat) => beat.kind === kind);
const drawnFor = (replay, seconds) => frame(W, H, replay.at, drawScene, seconds);
const DIM = '#9aa5bd', BG = '#0d1119', LINE = '#232c40', CELL = '#151c2b', TINT = '#8696b8', MID = '#3a4560';

// What an input comes to, found here apart from the model: each page's grade, looked up among the judged pages it
// holds itself, and 0 for a page nobody judged; what each rank adds, its gain of 0, 1 or 3 over the logarithm of one
// more than the rank; the best that any order of the judged pages reaches, by trying every order; each score and
// reciprocal rank; the means of the four queries; the pages nobody judged; and the practice, which takes those pages
// out of the new ranking before it scores it.
const GAIN = [0, 1, 3];
const fourOf = (value) => value.toFixed(4);
const twoOf = (value) => Number(fourOf(value)).toFixed(2);
const unitsOf = (value) => Math.round(Number(fourOf(value)) * 10000);
const gradeIn = (judged, page) => (Object.hasOwn(judged, page) ? judged[page] : 0);
const partsOf = (grades) => grades.map((grade, index) => GAIN[grade] / Math.log2(index + 2));
const totalOf = (values) => values.reduce((sum, value) => sum + value, 0);
const sideOf = (ranking, judged) => {
  const grades = ranking.slice(0, 5).map((page) => gradeIn(judged, page));
  const parts = partsOf(grades);
  const first = grades.findIndex((grade) => grade >= 1);
  return { pages: ranking.slice(0, 5), grades, parts, dcg: totalOf(parts), rr: first < 0 ? 0 : 1 / (first + 1),
    judged: ranking.slice(0, 5).map((page) => Object.hasOwn(judged, page)) };
};
const studyOf = (input) => {
  const queries = input.queries.map(({ text, judged, old, new: fresh }) => {
    const tops = orders(Object.values(judged)).map((order) => order.slice(0, 5));
    const ideal = tops.reduce((top, order) => (totalOf(partsOf(order)) > totalOf(partsOf(top)) ? order : top));
    const best = totalOf(partsOf(ideal));
    const rows = { old: sideOf(old, judged), fresh: sideOf(fresh, judged) };
    for (const row of Object.values(rows)) row.ndcg = row.dcg / best;
    const kept = fresh.filter((page) => Object.hasOwn(judged, page));
    return { text, judged, ideal, best, ...rows, practice: sideOf(kept, judged).dcg / best,
      unjudged: { old: old.filter((page) => !Object.hasOwn(judged, page)).length, fresh: fresh.filter((page) => !Object.hasOwn(judged, page)).length } };
  });
  const meanOf = (pick) => totalOf(queries.map(pick)) / queries.length;
  return { queries, means: { rrOld: meanOf((query) => query.old.rr), rrNew: meanOf((query) => query.fresh.rr), ndcgOld: meanOf((query) => query.old.ndcg),
    ndcgNew: meanOf((query) => query.fresh.ndcg), practice: meanOf((query) => query.practice) },
  unjudged: { old: totalOf(queries.map((query) => query.unjudged.old)), fresh: totalOf(queries.map((query) => query.unjudged.fresh)) } };
};
// The trace an input gives, written here from what it comes to.
const expectedOf = (input) => {
  const s = studyOf(input);
  const side = (row) => ({ pages: row.pages, grades: row.grades, judged: row.judged, parts: row.parts.map(fourOf), dcg: fourOf(row.dcg), ndcg: fourOf(row.ndcg), rr: fourOf(row.rr) });
  return { k: 5, discounts: [1, 2, 3, 4, 5].map((rank) => fourOf(1 / Math.log2(rank + 1))),
    queries: s.queries.map((query) => ({ text: query.text, ideal: { grades: query.ideal, dcg: fourOf(query.best) }, old: side(query.old), new: side(query.fresh) })),
    means: { rrOld: fourOf(s.means.rrOld), rrNew: fourOf(s.means.rrNew), ndcgOld: fourOf(s.means.ndcgOld), ndcgNew: fourOf(s.means.ndcgNew) },
    unjudged: { old: s.unjudged.old, new: s.unjudged.fresh, results: 20 },
    practice: { scores: s.queries.map((query) => fourOf(query.practice)), mean: fourOf(s.means.practice) } };
};
const listOf = (parts) => (parts.length > 2 ? `${parts.slice(0, -1).join(', ')}, and ${parts.at(-1)}` : parts.join(' and '));
const gapOf = (one, other) => (Number(fourOf(one)) - Number(fourOf(other))).toFixed(2);
// The eight captions, written here from what the input comes to.
const captionsFor = (input) => {
  const s = studyOf(input);
  const [first] = s.queries;
  const at = first.fresh.grades.indexOf(2) + 1;
  return [
    'One query, and the top 5 of two rankers. Judges graded every page: 2 if it answers the question, 1 if it relates to it, and 0 otherwise.',
    'What shipped looks for the first page with any grade. Both rankers have one at rank 1, so both get a reciprocal rank of 1.00. It does not see that one of them answers and the other only relates.',
    `nDCG gives every result a gain: 3 for a grade of 2, 1 for a grade of 1. Each gain is divided by a discount that grows with the rank. For the old ranker that is ${listOf(first.old.parts.filter((part) => part > 0).map(twoOf))}, a sum of ${twoOf(first.old.dcg)}.`,
    `The new ranker has the page that answers at rank ${at}, where its 3 points are divided by ${Math.log2(at + 1).toFixed(2)} and count ${twoOf(3 / Math.log2(at + 1))}. Its sum is ${twoOf(first.fresh.dcg)}.`,
    `Divide by the best that any order of the judged pages could reach, ${twoOf(first.best)}. The old ranker scores ${twoOf(first.old.ndcg)}, and the new one ${twoOf(first.fresh.ndcg)}.`,
    `Over the 4 queries, MRR goes from ${twoOf(s.means.rrOld)} up to ${twoOf(s.means.rrNew)}, and nDCG at 5 goes from ${twoOf(s.means.ndcgOld)} down to ${twoOf(s.means.ndcgNew)}. The two metrics point in opposite directions.`,
    `A caution about the grades: ${s.unjudged.fresh} of the new ranker's 20 results were never judged, and count as grade 0 here. Every result of the old ranker was judged.`,
    `Practice variation: leave the pages nobody judged out of the ranking. The new ranker then scores ${twoOf(s.means.practice)}, still ${gapOf(s.means.ndcgOld, s.means.practice)} below the old ranker.`,
  ];
};
const centerOf = (index) => CELL_X + index * CELL_STEP + CELL_W / 2;
const inkOf = (grade) => (grade === 2 ? BG : (grade === 1 ? INK : DIM));
// Every text of the finished picture, written here from what the input comes to: what it says, where it stands, its color.
const finishedTextsFor = (input) => {
  const s = studyOf(input);
  const [first] = s.queries;
  const out = [['a result counts for what it is worth, and for where it stands', LEFT, 36, INK], [`query: ${first.text}`, LEFT, 58, DIM], ['the discount', LEFT, 74, DIM]];
  for (let index = 0; index < 5; index += 1) out.push([`rank ${index + 1}`, centerOf(index), 58, DIM], [`/ ${Math.log2(index + 2).toFixed(2)}`, centerOf(index), 74, DIM]);
  out.push(['the best possible order', LEFT, ROW_Y.ideal + 15, INK], [`sum ${twoOf(first.best)}`, RIGHT, ROW_Y.ideal + 15, INK]);
  first.ideal.forEach((grade, index) => out.push([`grade ${grade}`, centerOf(index), ROW_Y.ideal + 15, inkOf(grade)]));
  for (const [row, name, y] of [[first.old, 'the old ranker', ROW_Y.old], [first.fresh, 'the new ranker', ROW_Y.fresh]]) {
    out.push([name, LEFT, y + 15, INK], [`MRR ${twoOf(row.rr)}`, RIGHT, y + 1, AMBER], [`sum ${twoOf(row.dcg)}`, RIGHT, y + 17, INK],
      [`${twoOf(row.dcg)} / ${twoOf(first.best)} = ${twoOf(row.ndcg)}`, RIGHT, y + 33, GREEN]);
    row.grades.forEach((grade, index) => out.push([`grade ${grade}`, centerOf(index), y + 15, inkOf(grade)],
      [`${GAIN[grade]} / ${Math.log2(index + 2).toFixed(2)} = ${twoOf(row.parts[index])}`, centerOf(index), y + 38, GREEN]));
  }
  out.push(['query', LEFT, 286, DIM], ['MRR old', 300, 286, AMBER], ['new', 380, 286, AMBER], ['nDCG old', 450, 286, GREEN], ['new', 540, 286, GREEN]);
  s.queries.forEach((query, index) => {
    const y = 304 + index * 16;
    out.push([query.text, LEFT, y, INK], [twoOf(query.old.rr), 300, y, AMBER], [twoOf(query.fresh.rr), 380, y, AMBER], [twoOf(query.old.ndcg), 450, y, GREEN], [twoOf(query.fresh.ndcg), 540, y, GREEN]);
  });
  const { means } = s;
  out.push(['mean', LEFT, 374, INK], [twoOf(means.rrOld), 300, 374, AMBER], [twoOf(means.rrNew), 380, 374, AMBER], [twoOf(means.ndcgOld), 450, 374, GREEN], [twoOf(means.ndcgNew), 540, 374, GREEN],
    [`MRR says: better, by ${gapOf(means.rrNew, means.rrOld)}`, 620, 320, AMBER], [`nDCG says: worse, by ${gapOf(means.ndcgOld, means.ndcgNew)}`, 620, 338, GREEN],
    [`${s.unjudged.fresh} of the new ranker's 20 results were never judged, and count as grade 0`, LEFT, 402, INK],
    [`practice: leave those pages out of the ranking. The new ranker then scores ${twoOf(means.practice)}, still below ${twoOf(means.ndcgOld)}`, LEFT, 424, AMBER],
    ['what shipped looks at: the first page with any grade', LEFT + 30, 459, DIM], ['what a result adds to the sum, and the score', 450, 459, DIM]);
  return out;
};
const byText = (a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] - b[1] || a[2] - b[2]);
const sameTexts = (drawn, wanted, what) => {
  const got = drawn.filter((item) => item.alpha > 0).map((item) => [item.text, item.x, item.y, item.color]).sort(byText);
  const want = [...wanted].sort(byText);
  assert.deepEqual(got.map(([text, , , color]) => [text, color]), want.map(([text, , , color]) => [text, color]), `${what}: the texts and their colors`);
  got.forEach(([text, x, y], index) => assert.ok(within(x, want[index][1], 1e-6) && within(y, want[index][2], 1e-6), `${what}: "${text}" stands at ${want[index][1]}, ${want[index][2]}`));
  assert.ok(drawn.every((item) => item.alpha === 1), `${what}: every text is drawn solid`);
};
// The boxes of the finished picture, in the order they are drawn: the background; the cells of the best order and of
// both rankers, each with its outline, and the mark of what shipped around the first of each ranker; each ranker's sum
// in a piece for each part that is not zero, then the best order's; the length of the best order laid over each
// ranker's sum; and the key.
const sameShapes = (drawn, input, what) => {
  const [first] = studyOf(input).queries;
  const fillOf = (grade) => (grade === 2 ? TINT : (grade === 1 ? MID : CELL));
  const cellAt = (grade, index, y) => [CELL_X + index * CELL_STEP, y, CELL_W, CELL_H, fillOf(grade)];
  const outline = (index, y) => [CELL_X + index * CELL_STEP + 0.5, y + 0.5, CELL_W - 1, CELL_H - 1, LINE];
  const mark = (y) => [CELL_X - 3, y - 3, CELL_W + 6, CELL_H + 6, AMBER];
  const pieces = (parts, y) => {
    const out = [];
    let at = 0;
    for (const part of parts) { if (part * SCALE > 1) out.push([CELL_X + at * SCALE, y, part * SCALE - 1, SUM_H, GREEN]); at += part; }
    return out;
  };
  const drawnParts = (row) => row.parts.map((part) => Number(fourOf(part)));
  const best = totalOf(partsOf(first.ideal));
  const rects = [[0, 0, W, H, BG], ...first.ideal.map((grade, index) => cellAt(grade, index, ROW_Y.ideal)),
    ...first.old.grades.map((grade, index) => cellAt(grade, index, ROW_Y.old)), ...pieces(drawnParts(first.old), SUM_Y.old),
    ...first.fresh.grades.map((grade, index) => cellAt(grade, index, ROW_Y.fresh)), ...pieces(drawnParts(first.fresh), SUM_Y.fresh),
    ...pieces(partsOf(first.ideal), SUM_Y.ideal), [420, 449, 21, 9, GREEN]];
  const rows = (y) => [outline(0, y), mark(y), ...[1, 2, 3, 4].map((index) => outline(index, y))];
  const strokes = [...[0, 1, 2, 3, 4].map((index) => outline(index, ROW_Y.ideal)), ...rows(ROW_Y.old), ...rows(ROW_Y.fresh),
    [CELL_X + 0.5, SUM_Y.old - 1.5, best * SCALE - 1, SUM_H + 3, INK], [CELL_X + 0.5, SUM_Y.fresh - 1.5, best * SCALE - 1, SUM_H + 3, INK], [LEFT + 1, 448, 20, 12, AMBER]];
  for (const [kind, got, want] of [['boxes', drawn.rects, rects], ['outlines', drawn.strokes, strokes]]) {
    assert.deepEqual(got.map((item) => [item.color, item.alpha]), want.map((item) => [item[4], 1]), `${what}: the ${kind}, in order, and their colors`);
    got.forEach((item, index) => assert.ok(['x', 'y', 'w', 'h'].every((key, place) => within(item[key], want[index][place], 1e-9)), `${what}: ${kind} ${index} stands at ${want[index].slice(0, 4).join(', ')}`));
  }
  assert.equal(drawn.paths.length, 0, what);
};
const sizeOf = (font) => Number(/([0-9.]+)px/.exec(font)[1]);
// A text's box as the audits measure it: 0.6 em a character, from 0.78 of its size above the baseline to 0.22 below.
const boxOf = (item) => {
  const width = item.text.length * 0.6 * sizeOf(item.font);
  const left = item.align === 'center' ? item.x - width / 2 : (item.align === 'right' ? item.x - width : item.x);
  return { text: item.text, left, right: left + width, top: item.y - 0.78 * sizeOf(item.font), bottom: item.y + 0.22 * sizeOf(item.font) };
};
const clear = (a, b) => a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top;
const onCanvas = (box) => box.left >= 0 && box.right <= W && box.top >= 0 && box.bottom <= H;
// At the end of each step every text that is shown keeps on the canvas, and no two touch.
const keepsApart = (replay, what) => {
  for (const beat of replay.timeline.beats) {
    const drawn = drawnFor(replay, beat.start + beat.duration - 1e-6);
    const still = drawn.texts.filter((item) => item.alpha > 0).map(boxOf);
    for (const box of still) assert.ok(onCanvas(box), `${what}, end of ${beat.kind}: "${box.text}" on the canvas`);
    still.forEach((one, index) => still.slice(index + 1).forEach((other) => assert.ok(clear(one, other), `${what}, end of ${beat.kind}: "${one.text}" and "${other.text}" do not touch`)));
  }
};
// Every frame, every 0.1 s, as the list of what drawScene does to the canvas, numbers to six decimals: its digest.
const digestOf = (replay) => {
  const hash = createHash('sha256');
  for (let t = 0; t <= replay.timeline.duration + 1e-9; t += 0.1) {
    const calls = [];
    const state = {};
    const ctx = new Proxy({}, {
      get: (target, key) => (key === 'canvas' ? { width: W, height: H }
        : (Object.hasOwn(state, key) ? state[key] : (...args) => { calls.push(`${String(key)}(${args.map((x) => (typeof x === 'number' ? x.toFixed(6) : JSON.stringify(x))).join(',')})`); })),
      set: (target, key, value) => { state[key] = value; calls.push(`${String(key)}=${JSON.stringify(value)}`); return true; },
    });
    drawScene(ctx, replay.at(t));
    hash.update(`${calls.join(';')}\n`);
  }
  return hash.digest('hex');
};
// What the captions claim of an input, held to what it comes to: one page answers the first query, and the old ranker
// puts it at rank 1, the new ranker a page that only relates, so both have a reciprocal rank of 1; the old ranker's
// parts that are not zero, as drawn, add up to its sum as drawn; the new ranker has the page that answers further
// down; over the four queries the mean reciprocal rank goes up, and the mean nDCG down, each by 0.01 or more, drawn
// and to four places; several pages of the new ranker were never judged, and none of the old; the practice stays
// below the old ranker, by 0.01 or more; and no number drawn to two decimals, nor any difference drawn, is halfway at
// four places, where the score itself could round either way.
const claimsHold = (input, built, label) => {
  const s = studyOf(input);
  const [first] = s.queries;
  assert.equal(Object.values(first.judged).filter((grade) => grade === 2).length, 1, `${label}: one page answers the first query`);
  assert.deepEqual([first.old.grades[0], first.fresh.grades[0], first.old.rr, first.fresh.rr], [2, 1, 1, 1], `${label}: the old ranker puts the page that answers first, the new one a page that only relates`);
  const shown = first.old.parts.filter((part) => part > 0).map((part) => Number(twoOf(part)));
  assert.ok(shown.length >= 2 && Math.abs(totalOf(shown) - Number(twoOf(first.old.dcg))) < 0.005, `${label}: the old ranker's parts, as drawn, add up to its sum, as drawn`);
  assert.ok(first.fresh.grades.indexOf(2) >= 1, `${label}: the new ranker has the page that answers further down`);
  const { means } = s;
  const up = (high, low) => Number(twoOf(high)) > Number(twoOf(low)) && unitsOf(high) - unitsOf(low) > 50;
  assert.ok(up(means.rrNew, means.rrOld), `${label}: MRR goes up by 0.01 or more`);
  assert.ok(up(means.ndcgOld, means.ndcgNew), `${label}: nDCG goes down by 0.01 or more`);
  assert.ok(up(means.ndcgOld, means.practice), `${label}: the practice stays below the old ranker by 0.01 or more`);
  assert.deepEqual([s.unjudged.old, s.unjudged.fresh >= 2], [0, true], `${label}: every result of the old ranker was judged, and several of the new were not`);
  const numbers = [...first.old.parts, ...first.fresh.parts, first.best, first.old.dcg, first.fresh.dcg, first.old.ndcg, first.fresh.ndcg,
    ...s.queries.flatMap((query) => [query.old.rr, query.fresh.rr, query.old.ndcg, query.fresh.ndcg]), means.rrOld, means.rrNew, means.ndcgOld, means.ndcgNew, means.practice];
  assert.ok(numbers.every((value) => unitsOf(value) % 100 !== 50), `${label}: every number drawn rounds one way`);
  const gaps = [unitsOf(means.rrNew) - unitsOf(means.rrOld), unitsOf(means.ndcgOld) - unitsOf(means.ndcgNew), unitsOf(means.ndcgOld) - unitsOf(means.practice)];
  assert.ok(gaps.every((gap) => Math.abs(gap) % 100 !== 50), `${label}: every difference drawn rounds one way`);
  assert.equal(built.queries[0].new.grades.indexOf(2), first.fresh.grades.indexOf(2), label);
};

const PUBLISHED = [
  "One query, and the top 5 of two rankers. Judges graded every page: 2 if it answers the question, 1 if it relates to it, and 0 otherwise.",
  "What shipped looks for the first page with any grade. Both rankers have one at rank 1, so both get a reciprocal rank of 1.00. It does not see that one of them answers and the other only relates.",
  "nDCG gives every result a gain: 3 for a grade of 2, 1 for a grade of 1. Each gain is divided by a discount that grows with the rank. For the old ranker that is 3.00 and 0.63, a sum of 3.63.",
  "The new ranker has the page that answers at rank 4, where its 3 points are divided by 2.32 and count 1.29. Its sum is 2.92.",
  "Divide by the best that any order of the judged pages could reach, 4.13. The old ranker scores 0.88, and the new one 0.71.",
  "Over the 4 queries, MRR goes from 0.81 up to 1.00, and nDCG at 5 goes from 0.82 down to 0.68. The two metrics point in opposite directions.",
  "A caution about the grades: 3 of the new ranker's 20 results were never judged, and count as grade 0 here. Every result of the old ranker was judged.",
  "Practice variation: leave the pages nobody judged out of the ranking. The new ranker then scores 0.74, still 0.07 below the old ranker.",
];
const PUBLISHED_TEXTS = [
  ["a result counts for what it is worth, and for where it stands",28,36,"#e9edf6"],
  ["query: how long do refunds take",28,58,"#9aa5bd"],
  ["rank 1",262,58,"#9aa5bd"],
  ["/ 1.00",262,74,"#9aa5bd"],
  ["rank 2",366,58,"#9aa5bd"],
  ["/ 1.58",366,74,"#9aa5bd"],
  ["rank 3",470,58,"#9aa5bd"],
  ["/ 2.00",470,74,"#9aa5bd"],
  ["rank 4",574,58,"#9aa5bd"],
  ["/ 2.32",574,74,"#9aa5bd"],
  ["rank 5",678,58,"#9aa5bd"],
  ["/ 2.58",678,74,"#9aa5bd"],
  ["the discount",28,74,"#9aa5bd"],
  ["the best possible order",28,111,"#e9edf6"],
  ["grade 2",262,111,"#0d1119"],
  ["grade 1",366,111,"#e9edf6"],
  ["grade 1",470,111,"#e9edf6"],
  ["grade 0",574,111,"#9aa5bd"],
  ["grade 0",678,111,"#9aa5bd"],
  ["sum 4.13",740,111,"#e9edf6"],
  ["the old ranker",28,161,"#e9edf6"],
  ["grade 2",262,161,"#0d1119"],
  ["3 / 1.00 = 3.00",262,184,"#62d98a"],
  ["grade 1",366,161,"#e9edf6"],
  ["1 / 1.58 = 0.63",366,184,"#62d98a"],
  ["grade 0",470,161,"#9aa5bd"],
  ["0 / 2.00 = 0.00",470,184,"#62d98a"],
  ["grade 0",574,161,"#9aa5bd"],
  ["0 / 2.32 = 0.00",574,184,"#62d98a"],
  ["grade 0",678,161,"#9aa5bd"],
  ["0 / 2.58 = 0.00",678,184,"#62d98a"],
  ["MRR 1.00",740,147,"#f0b94b"],
  ["sum 3.63",740,163,"#e9edf6"],
  ["3.63 / 4.13 = 0.88",740,179,"#62d98a"],
  ["the new ranker",28,219,"#e9edf6"],
  ["grade 1",262,219,"#e9edf6"],
  ["1 / 1.00 = 1.00",262,242,"#62d98a"],
  ["grade 1",366,219,"#e9edf6"],
  ["1 / 1.58 = 0.63",366,242,"#62d98a"],
  ["grade 0",470,219,"#9aa5bd"],
  ["0 / 2.00 = 0.00",470,242,"#62d98a"],
  ["grade 2",574,219,"#0d1119"],
  ["3 / 2.32 = 1.29",574,242,"#62d98a"],
  ["grade 0",678,219,"#9aa5bd"],
  ["0 / 2.58 = 0.00",678,242,"#62d98a"],
  ["MRR 1.00",740,205,"#f0b94b"],
  ["sum 2.92",740,221,"#e9edf6"],
  ["2.92 / 4.13 = 0.71",740,237,"#62d98a"],
  ["query",28,286,"#9aa5bd"],
  ["MRR old",300,286,"#f0b94b"],
  ["new",380,286,"#f0b94b"],
  ["nDCG old",450,286,"#62d98a"],
  ["new",540,286,"#62d98a"],
  ["how long do refunds take",28,304,"#e9edf6"],
  ["1.00",300,304,"#f0b94b"],
  ["1.00",380,304,"#f0b94b"],
  ["0.88",450,304,"#62d98a"],
  ["0.71",540,304,"#62d98a"],
  ["reset my password",28,320,"#e9edf6"],
  ["1.00",300,320,"#f0b94b"],
  ["1.00",380,320,"#f0b94b"],
  ["0.96",450,320,"#62d98a"],
  ["0.69",540,320,"#62d98a"],
  ["export my data",28,336,"#e9edf6"],
  ["1.00",300,336,"#f0b94b"],
  ["1.00",380,336,"#f0b94b"],
  ["0.99",450,336,"#62d98a"],
  ["0.68",540,336,"#62d98a"],
  ["change the invoice address",28,352,"#e9edf6"],
  ["0.25",300,352,"#f0b94b"],
  ["1.00",380,352,"#f0b94b"],
  ["0.44",450,352,"#62d98a"],
  ["0.63",540,352,"#62d98a"],
  ["mean",28,374,"#e9edf6"],
  ["0.81",300,374,"#f0b94b"],
  ["1.00",380,374,"#f0b94b"],
  ["0.82",450,374,"#62d98a"],
  ["0.68",540,374,"#62d98a"],
  ["MRR says: better, by 0.19",620,320,"#f0b94b"],
  ["nDCG says: worse, by 0.14",620,338,"#62d98a"],
  ["3 of the new ranker's 20 results were never judged, and count as grade 0",28,402,"#e9edf6"],
  ["practice: leave those pages out of the ranking. The new ranker then scores 0.74, still below 0.82",28,424,"#f0b94b"],
  ["what shipped looks at: the first page with any grade",58,459,"#9aa5bd"],
  ["what a result adds to the sum, and the score",450,459,"#9aa5bd"],
];
const PUBLISHED_DIGEST = 'e67ded974267078f2255e0e9ad0d83cda9d475d651aaf2aa9f1d07f366313a21';
const FURTHER_CAPTIONS = [
  [
    "One query, and the top 5 of two rankers. Judges graded every page: 2 if it answers the question, 1 if it relates to it, and 0 otherwise.",
    "What shipped looks for the first page with any grade. Both rankers have one at rank 1, so both get a reciprocal rank of 1.00. It does not see that one of them answers and the other only relates.",
    "nDCG gives every result a gain: 3 for a grade of 2, 1 for a grade of 1. Each gain is divided by a discount that grows with the rank. For the old ranker that is 3.00, 0.50, and 0.39, a sum of 3.89.",
    "The new ranker has the page that answers at rank 5, where its 3 points are divided by 2.58 and count 1.16. Its sum is 3.29.",
    "Divide by the best that any order of the judged pages could reach, 4.56. The old ranker scores 0.85, and the new one 0.72.",
    "Over the 4 queries, MRR goes from 0.75 up to 1.00, and nDCG at 5 goes from 0.80 down to 0.69. The two metrics point in opposite directions.",
    "A caution about the grades: 2 of the new ranker's 20 results were never judged, and count as grade 0 here. Every result of the old ranker was judged.",
    "Practice variation: leave the pages nobody judged out of the ranking. The new ranker then scores 0.71, still 0.09 below the old ranker.",
  ],
  [
    "One query, and the top 5 of two rankers. Judges graded every page: 2 if it answers the question, 1 if it relates to it, and 0 otherwise.",
    "What shipped looks for the first page with any grade. Both rankers have one at rank 1, so both get a reciprocal rank of 1.00. It does not see that one of them answers and the other only relates.",
    "nDCG gives every result a gain: 3 for a grade of 2, 1 for a grade of 1. Each gain is divided by a discount that grows with the rank. For the old ranker that is 3.00 and 0.43, a sum of 3.43.",
    "The new ranker has the page that answers at rank 3, where its 3 points are divided by 2.00 and count 1.50. Its sum is 2.50.",
    "Divide by the best that any order of the judged pages could reach, 3.63. The old ranker scores 0.94, and the new one 0.69.",
    "Over the 4 queries, MRR goes from 0.71 up to 1.00, and nDCG at 5 goes from 0.78 down to 0.65. The two metrics point in opposite directions.",
    "A caution about the grades: 4 of the new ranker's 20 results were never judged, and count as grade 0 here. Every result of the old ranker was judged.",
    "Practice variation: leave the pages nobody judged out of the ranking. The new ranker then scores 0.73, still 0.05 below the old ranker.",
  ],
];
const REFUSALS = {
  "an input without k":
    "the input holds exactly k and queries",
  "an input with a further field":
    "the input holds exactly k and queries",
  "an input with a further field in place of k":
    "the input holds exactly k and queries",
  "the queries alone, without k":
    "the input holds exactly k and queries",
  "k of 4":
    "k is 4: the figure has a column for each of 5 ranks",
  "k of 6":
    "k is 6: the figure has a column for each of 5 ranks",
  "k written as text":
    "k is \"5\": the figure has a column for each of 5 ranks",
  "k of true":
    "k is true: the figure has a column for each of 5 ranks",
  "three queries":
    "the queries are 4 records of a text, the judged pages, and the old and the new ranking: the table has a row for each of them above the means",
  "five queries":
    "the queries are 4 records of a text, the judged pages, and the old and the new ranking: the table has a row for each of them above the means",
  "a query without its new ranking":
    "the queries are 4 records of a text, the judged pages, and the old and the new ranking: the table has a row for each of them above the means",
  "a query with a further field":
    "the queries are 4 records of a text, the judged pages, and the old and the new ranking: the table has a row for each of them above the means",
  "a query with a further field in place of its new ranking":
    "the queries are 4 records of a text, the judged pages, and the old and the new ranking: the table has a row for each of them above the means",
  "the queries as a record":
    "the queries are 4 records of a text, the judged pages, and the old and the new ranking: the table has a row for each of them above the means",
  "a query with two spaces between words":
    "a query is \"reset my  password\": words of printable ASCII one space apart, every character as wide as the others",
  "a query that ends in a space":
    "a query is \"reset my password \": words of printable ASCII one space apart, every character as wide as the others",
  "an empty query":
    "a query is \"\": words of printable ASCII one space apart, every character as wide as the others",
  "a query with a tab":
    "a query is \"reset my\\tpassword\": words of printable ASCII one space apart, every character as wide as the others",
  "a query that is a number":
    "a query is 42: words of printable ASCII one space apart, every character as wide as the others",
  "a query with an accented letter":
    "a query is \"export my café data\": words of printable ASCII one space apart, every character as wide as the others",
  "a query with a unit separator":
    "a query is \"reset my\\u001fpassword\": words of printable ASCII one space apart, every character as wide as the others",
  "a first query of 27 characters":
    "the query \"when will my refunds arrive\" has 27 characters: at most 26 for the first, whose line ends before the label of rank 1, and 42 for the others, which end before the column of MRR",
  "a last query of 43 characters":
    "the query \"change the address on the next two invoices\" has 43 characters: at most 26 for the first, whose line ends before the label of rank 1, and 42 for the others, which end before the column of MRR",
  "two queries with the same text":
    "two queries have the same text: the table names each query once",
  "a grade of 3":
    "the judged pages of \"reset my password\" are {\"a\":3,\"b\":1,\"c\":0,\"d\":0,\"e\":0}: each page with a grade of 0, 1 or 2, as the captions name them",
  "a grade of -1":
    "the judged pages of \"reset my password\" are {\"a\":2,\"b\":1,\"c\":-1,\"d\":0,\"e\":0}: each page with a grade of 0, 1 or 2, as the captions name them",
  "a grade of 1.5":
    "the judged pages of \"export my data\" are {\"a\":2,\"b\":2,\"c\":1.5,\"d\":0,\"e\":0,\"f\":0}: each page with a grade of 0, 1 or 2, as the captions name them",
  "a grade written as text":
    "the judged pages of \"change the invoice address\" are {\"a\":2,\"b\":\"1\",\"c\":0,\"d\":0,\"e\":0}: each page with a grade of 0, 1 or 2, as the captions name them",
  "a grade of true":
    "the judged pages of \"reset my password\" are {\"a\":2,\"b\":true,\"c\":0,\"d\":0,\"e\":0}: each page with a grade of 0, 1 or 2, as the captions name them",
  "judged pages as a list":
    "the judged pages of \"export my data\" are [2,2,1,0,0,0]: each page with a grade of 0, 1 or 2, as the captions name them",
  "judged pages of null":
    "the judged pages of \"change the invoice address\" are null: each page with a grade of 0, 1 or 2, as the captions name them",
  "an old ranking of four pages":
    "the old ranking of \"reset my password\" is [\"a\",\"c\",\"b\",\"d\"]: the names of its top 5 pages, one for each rank",
  "a new ranking of six pages":
    "the new ranking of \"export my data\" is [\"c\",\"x1\",\"a\",\"d\",\"b\",\"e\"]: the names of its top 5 pages, one for each rank",
  "a ranking that names a page by a number":
    "the new ranking of \"change the invoice address\" is [\"b\",2,\"x3\",\"a\",\"c\"]: the names of its top 5 pages, one for each rank",
  "a ranking that is text":
    "the old ranking of \"reset my password\" is \"a c b d e\": the names of its top 5 pages, one for each rank",
  "a ranking written as one text of five letters":
    "the old ranking of \"reset my password\" is \"acbde\": the names of its top 5 pages, one for each rank",
  "a page nobody judged, named constructor":
    "a page is named \"constructor\", which JavaScript finds on every object: the figure would look its grade up there",
  "a judged page named toString":
    "a page is named \"toString\", which JavaScript finds on every object: the figure would look its grade up there",
  "a page named __proto__ in a ranking":
    "a page is named \"__proto__\", which JavaScript finds on every object: the figure would look its grade up there",
  "an old ranking that lists a page twice":
    "the old ranking of \"reset my password\" lists \"a\" twice: a ranker lists a page once",
  "a new ranking that lists a page nobody judged twice":
    "the new ranking of \"change the invoice address\" lists \"x2\" twice: a ranker lists a page once",
  "a later query whose judged pages all have grade 0":
    "no judged page of \"change the invoice address\" has a grade above 0: nDCG has no best ranking to compare it with",
  "a later query with no judged pages":
    "no judged page of \"export my data\" has a grade above 0: nDCG has no best ranking to compare it with",
  "a first query with four judged pages":
    "the first query has 4 judged pages: at least 5, so that its best possible order fills the 5 ranks",
  "a first query with two pages of grade 2":
    "the first query has 2 pages of grade 2: the captions call one of them the page that answers",
  "a first query with no page of grade 2":
    "the first query has 0 pages of grade 2: the captions call one of them the page that answers",
  "an old ranker that puts a page that only relates first":
    "the old ranker puts a page of grade 1 first for the first query: the captions say it puts the page that answers there",
  "an old ranker that puts a page of grade 0 first":
    "the old ranker puts a page of grade 0 first for the first query: the captions say it puts the page that answers there",
  "a new ranker that puts the page that answers first":
    "the new ranker puts a page of grade 2 first for the first query: the captions say it puts one that only relates there",
  "a new ranker that puts a page of grade 0 first":
    "the new ranker puts a page of grade 0 first for the first query: the captions say it puts one that only relates there",
  "a new ranker that puts a page nobody judged first":
    "the new ranker puts a page of grade 0 first for the first query: the captions say it puts one that only relates there",
  "a new ranker without the page that answers":
    "the new ranker leaves the page that answers the first query out of its top 5: the captions give its rank",
  "an old ranker with no page with a grade but the one that answers":
    "the old ranker has 1 page with a grade in its top 5 for the first query: the captions add up two parts or more",
  "a first query with four pages of grade 1, its best sum drawn to 746.6 px":
    "the best possible sum of the first query would be drawn to 746.6 px: at most 736, so that laid over the old ranker's sum it ends before the labels at 740",
  "an old ranker with a page nobody judged":
    "the old ranker's \"x9\" for \"export my data\" was never judged: the captions say that every result of the old ranker was",
  "one page nobody judged":
    "1 of the new ranker's results was never judged: the captions say that several were, and the practice leaves them out",
  "no page nobody judged":
    "0 of the new ranker's results were never judged: the captions say that several were, and the practice leaves them out",
  "a mean MRR of the old ranker of 0.6250, halfway, which JavaScript rounds up and Python down":
    "a number drawn to two decimals is 0.6250 to four places, halfway: the score itself could round either way",
  "a mean MRR of the old ranker of 0.8750, halfway, which both round up":
    "a number drawn to two decimals is 0.8750 to four places, halfway: the score itself could round either way",
  "a mean MRR of the new ranker of 0.8750, halfway":
    "a number drawn to two decimals is 0.8750 to four places, halfway: the score itself could round either way",
  "an nDCG in the table of 0.5950, halfway":
    "a number drawn to two decimals is 0.5950 to four places, halfway: the score itself could round either way",
  "a mean nDCG of the old ranker of 0.8150, halfway":
    "a number drawn to two decimals is 0.8150 to four places, halfway: the score itself could round either way",
  "a mean nDCG of the practice of 0.7750, halfway":
    "a number drawn to two decimals is 0.7750 to four places, halfway: the score itself could round either way",
  "nDCG down by 0.1750, halfway":
    "a difference drawn to two decimals is 0.1750 to four places, halfway: the difference itself could round either way",
  "the practice below by 0.0450, halfway":
    "a difference drawn to two decimals is 0.0450 to four places, halfway: the difference itself could round either way",
  "MRR up by 0.1250, halfway":
    "a difference drawn to two decimals is 0.1250 to four places, halfway: the difference itself could round either way",
  "MRR the same for both rankers":
    "MRR goes from 0.81 to 0.81, by 0.0000: the captions say it goes up, and the figure that it is better by 0.01 or more",
  "MRR down":
    "MRR goes from 0.81 to 0.75, by -0.0625: the captions say it goes up, and the figure that it is better by 0.01 or more",
  "MRR up from 0.41 to 0.42 in two decimals, by only 0.0042":
    "MRR goes from 0.41 to 0.42, by 0.0042: the captions say it goes up, and the figure that it is better by 0.01 or more",
  "nDCG up":
    "nDCG goes from 0.66 to 0.68, by -0.0167: the captions say it goes down, and the figure that it is worse by 0.01 or more",
  "nDCG down from 0.82 to 0.81 in two decimals, by only 0.0041":
    "nDCG goes from 0.82 to 0.81, by 0.0041: the captions say it goes down, and the figure that it is worse by 0.01 or more",
  "nDCG down by 0.0060 but 0.74 in two decimals both":
    "nDCG goes from 0.74 to 0.74, by 0.0060: the captions say it goes down, and the figure that it is worse by 0.01 or more",
  "the practice above the old ranker":
    "the practice scores 0.74 against the old ranker's 0.73, -0.0129 apart: the captions say it stays below, by 0.01 or more",
  "the practice below in two decimals, by only 0.0039":
    "the practice scores 0.74 against the old ranker's 0.75, 0.0039 apart: the captions say it stays below, by 0.01 or more",
  "the practice below by 0.0064 but 0.76 in two decimals both":
    "the practice scores 0.76 against the old ranker's 0.76, 0.0064 apart: the captions say it stays below, by 0.01 or more",
};

test('the further inputs replay what the Python solution traces, and every grade, part, sum, score and mean is what the input comes to', () => {
  assert.equal(alternateInputs.length, 2);
  for (const replay of [lessonReplay, ...further()]) {
    assert.deepEqual(replay.trace, replay.stored, `${replay.label}: the trace is the Python suite's`);
    assert.deepEqual(replay.trace, expectedOf(replay.data), `${replay.label}: the trace is what its queries come to, found apart from the model`);
    // The best possible sum is the best of every order, and the order the trace keeps is one that reaches it.
    for (const query of studyOf(replay.data).queries) assert.ok(totalOf(partsOf(query.ideal)) >= Math.max(...orders(Object.values(query.judged)).map((order) => totalOf(partsOf(order.slice(0, 5))))) - 1e-12);
  }
});

test("the further inputs leave the lesson's own figure exactly as published", () => {
  assert.deepEqual(timeline.beats.map((beat) => beat.caption), PUBLISHED);
  const end = frame(W, H, scene, drawScene, timeline.duration);
  assert.deepEqual(end.texts.map((item) => [item.text, Math.round(item.x * 100) / 100, item.y, item.color]), PUBLISHED_TEXTS);
  assert.equal(digestOf(lessonReplay), PUBLISHED_DIGEST, 'every frame, every 0.1 s, draws what the published model drew');
});

test("each further input is other queries than the lesson's, and its captions' claims hold", () => {
  const replays = [lessonReplay, ...further()];
  const features = ({ trace: built }) => [built.queries[0].text, built.queries[0].ideal.grades.join(), built.queries[0].old.grades.join(), built.queries[0].new.grades.join(),
    built.queries[0].new.grades.indexOf(2), built.queries[0].ideal.dcg, built.means.rrOld, built.means.ndcgOld, built.means.ndcgNew, built.unjudged.new, built.practice.mean];
  const seen = replays.map(features);
  seen.forEach((one, first) => seen.slice(first + 1).forEach((other, offset) => one.forEach((value, which) => assert.notEqual(value, other[which],
    `${replays[first].label} and ${replays[first + 1 + offset].label} differ in feature ${which}`))));
  for (const replay of replays) claimsHold(replay.data, replay.trace, replay.label);
  // The API's docs: three pages relate to rotating a key, and the new ranker has the page that answers at rank 5; the
  // travel help center: one page relates to cancelling a booking, and the new ranker has the page that answers at rank 3.
  assert.deepEqual(further().map(({ trace: built }) => [built.queries[0].ideal, built.queries[0].old.grades, built.queries[0].old.ndcg, built.queries[0].new.grades, built.queries[0].new.ndcg]), [
    [{ grades: [2, 1, 1, 1, 0], dcg: '4.5616' }, [2, 0, 1, 0, 1], '0.8521', [1, 1, 1, 0, 2], '0.7216'],
    [{ grades: [2, 1, 0, 0, 0], dcg: '3.6309' }, [2, 0, 0, 1, 0], '0.9448', [1, 0, 2, 0, 0], '0.6885'],
  ]);
  assert.deepEqual(further().map(({ trace: built }) => [built.means, built.unjudged, built.practice.mean]), [
    [{ rrOld: '0.7500', rrNew: '1.0000', ndcgOld: '0.8002', ndcgNew: '0.6900' }, { old: 0, new: 2, results: 20 }, '0.7115'],
    [{ rrOld: '0.7083', rrNew: '1.0000', ndcgOld: '0.7791', ndcgNew: '0.6499' }, { old: 0, new: 4, results: 20 }, '0.7335'],
  ]);
});

test('each further input states what was measured in its captions, at a reading pace, and keeps the published steps and their lengths', () => {
  further().forEach((replay, index) => {
    const captions = replay.timeline.beats.map((beat) => beat.caption);
    assert.deepEqual(captions, FURTHER_CAPTIONS[index], replay.label);
    assert.deepEqual(captions, captionsFor(replay.data), `${replay.label}: the captions are those its queries give`);
    for (const beat of replay.timeline.beats) {
      assert.ok(beat.caption.length / beat.duration <= 60, `${replay.label}, ${beat.kind}: ${(beat.caption.length / beat.duration).toFixed(1)} characters a second`);
      assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
    }
    assert.deepEqual(replay.timeline.beats.map((beat) => [beat.kind, beat.start, beat.duration]), timeline.beats.map((beat) => [beat.kind, beat.start, beat.duration]));
    assert.deepEqual([replay.timeline.duration, replay.timeline.markers], [timeline.duration, timeline.markers]);
  });
  assert.deepEqual(timeline.beats.map((beat) => beat.caption), captionsFor(data), "the lesson's own captions are those its queries give");
});

test('each further input: every cell drops into its place in the ranking as it comes in, one rank after another', () => {
  for (const replay of further()) {
    const { label } = replay;
    let dropping = 0;
    const firsts = {};
    for (const kind of ['intro', 'best']) for (const t of momentsOf(replay.timeline, kind)) {
      for (const rect of cellsOf(drawnFor(replay, t))) {
        const rank = Math.round((rect.x - CELL_X) / CELL_STEP);
        assert.ok(rank >= 0 && rank < 5 && within(rect.x, CELL_X + rank * CELL_STEP), `${label}: a cell stands over a rank (${t})`);
        const home = Object.entries(ROW_Y).find(([, y]) => rect.y <= y + 1e-9 && rect.y >= y - DROP - 1e-9);
        assert.ok(home !== undefined, `${label}: a cell is on its way into a row, never past it (${t}, ${rect.y})`);
        if (rect.y < home[1] - 1) dropping += 1;
        firsts[`${home[0]} ${rank}`] ??= t;
      }
    }
    assert.ok(dropping > 10, `${label}: the cells are seen dropping in`);
    for (const row of ['old', 'fresh']) for (let rank = 1; rank < 5; rank += 1) assert.ok(firsts[`${row} ${rank}`] > firsts[`${row} ${rank - 1}`], `${label}: in the ${row} row, rank ${rank + 1} comes in after rank ${rank}`);
    assert.deepEqual(cellsOf(drawnFor(replay, replay.timeline.duration)).map((rect) => rect.y), [ROW_Y.ideal, ROW_Y.ideal, ROW_Y.ideal, ROW_Y.ideal, ROW_Y.ideal,
      ROW_Y.old, ROW_Y.old, ROW_Y.old, ROW_Y.old, ROW_Y.old, ROW_Y.fresh, ROW_Y.fresh, ROW_Y.fresh, ROW_Y.fresh, ROW_Y.fresh]);
  }
});

test('each further input: what shipped closes in on the first page with any grade, at rank 1 in both rows', () => {
  for (const replay of further()) {
    const { label } = replay;
    const marks = (t) => drawnFor(replay, t).strokes.filter((entry) => entry.color === AMBER && entry.y < 400);
    const widths = new Set();
    for (const t of momentsOf(replay.timeline, 'shipped')) {
      for (const entry of marks(t)) {
        const centre = [entry.x + entry.w / 2, entry.y + entry.h / 2];
        assert.ok(within(centre[0], CELL_X + CELL_W / 2, 1e-6) && [ROW_Y.old, ROW_Y.fresh].some((y) => within(centre[1], y + CELL_H / 2, 1e-6)), `${label}: the mark is centred on a rank 1 cell (${t})`);
        assert.ok(entry.w >= CELL_W + 6 - 1e-9, `${label}: it never closes tighter than the cell`);
        widths.add(entry.w.toFixed(1));
      }
    }
    assert.ok(widths.size >= 8, `${label}: it is seen closing in, at ${widths.size} widths`);
    assert.deepEqual(marks(replay.timeline.duration).map((entry) => micro(entry.w)), [CELL_W + 6, CELL_W + 6]);
  }
});

test("each further input: each part grows onto the end of its row's sum as its label is written, one after another, and the whole bar is the sum", () => {
  for (const replay of further()) {
    const { label } = replay;
    const end = replay.at(replay.timeline.duration);
    const pieces = (drawn, y) => drawn.rects.filter((rect) => rect.color === GREEN && within(rect.y, y) && rect.h === SUM_H);
    for (const [row, y, kind, rowY] of [[end.old, SUM_Y.old, 'old', ROW_Y.old], [end.fresh, SUM_Y.fresh, 'fresh', ROW_Y.fresh]]) {
      const parts = row.parts.map(Number);
      const starts = parts.map((part, index) => totalOf(parts.slice(0, index)));
      const wanted = parts.flatMap((part, index) => (part * SCALE > 1 ? [[micro(CELL_X + starts[index] * SCALE), micro(part * SCALE - 1)]] : []));
      assert.deepEqual(pieces(drawnFor(replay, replay.timeline.duration), y).map((rect) => [micro(rect.x), micro(rect.w)]), wanted, `${label}, ${row.name}: one piece for each part that is not zero, end to end`);
      assert.ok(Math.abs(totalOf(parts) - Number(row.dcg)) < 0.0003, `${label}: the pieces add up to the sum`);
      const growing = parts.map(() => false);
      const firsts = parts.map(() => null);
      const written = parts.map(() => null);
      for (const t of momentsOf(replay.timeline, kind)) {
        const drawn = drawnFor(replay, t);
        parts.forEach((part, index) => {
          const text = drawn.texts.find((item) => within(item.x, centerOf(index)) && within(item.y, rowY + 38) && item.alpha > 0);
          if (text) written[index] ??= t;
        });
        for (const rect of pieces(drawn, y)) {
          const index = parts.findIndex((part, place) => part > 0 && within(rect.x, CELL_X + starts[place] * SCALE, 1e-6));
          assert.ok(index >= 0 && rect.w <= parts[index] * SCALE - 1 + 1e-9, `${label}: a piece stands at the start of its part, and is never longer than it (${t})`);
          const written = drawn.texts.find((text) => text.text === `${GAIN[row.grades[index]]} / ${Math.log2(index + 2).toFixed(2)} = ${Number(row.parts[index]).toFixed(2)}` && within(text.x, centerOf(index)) && within(text.y, rowY + 38));
          assert.ok(written && written.alpha > 0, `${label}: the piece of rank ${index + 1} grows while its label is written (${t})`);
          if (rect.w > 2 && rect.w < parts[index] * SCALE - 2) growing[index] = true;
          firsts[index] ??= t;
        }
      }
      parts.forEach((part, index) => part === 0 || assert.ok(growing[index], `${label}: the part at rank ${index + 1} is seen growing onto the end of the sum`));
      const order = firsts.filter((first) => first !== null);
      order.forEach((first, index) => index === 0 || assert.ok(first > order[index - 1], `${label}: the pieces come one after another`));
      written.forEach((first, index) => assert.ok(first !== null && (index === 0 || first > written[index - 1]), `${label}: the label of rank ${index + 1} is written after the one before it`));
    }
  }
});

test("each further input: the best order's length falls onto each ranker's sum, and the share it fills is the score", () => {
  for (const replay of further()) {
    const { label } = replay;
    const end = replay.at(replay.timeline.duration);
    const ideal = Number(end.ideal.dcg);
    const outlines = (t) => drawnFor(replay, t).strokes.filter((entry) => entry.color === INK && within(entry.w, ideal * SCALE - 1, 0.05));
    assert.deepEqual(outlines(replay.timeline.duration).map((entry) => micro(entry.y)), [micro(SUM_Y.old - 1.5), micro(SUM_Y.fresh - 1.5)], label);
    for (const row of [end.old, end.fresh]) assert.ok(Math.abs(Number(row.dcg) / ideal - Number(row.ndcg)) < 0.0002, `${label}, ${row.name}: the filled share is its score`);
    const heights = new Set();
    for (const t of momentsOf(replay.timeline, 'best')) for (const entry of outlines(t)) {
      assert.ok(entry.y >= SUM_Y.ideal - 1.5 - 1e-9 && entry.y <= SUM_Y.fresh - 1.5 + 1e-9, `${label}: between the best order's sum and the rankers' (${t})`);
      if (entry.y < SUM_Y.old - 2) heights.add(entry.y.toFixed(1));
    }
    assert.ok(heights.size >= 5, `${label}: the best order's length is seen falling, at ${heights.size} heights`);
    const sums = (t) => drawnFor(replay, t).rects.filter((rect) => rect.color === GREEN && within(rect.y, SUM_Y.ideal)).reduce((sum, rect) => sum + rect.w + 1, 0);
    assert.ok(Math.abs(sums(replay.timeline.duration) - ideal * SCALE) < 0.05, `${label}: the best order's sum, to the four places the trace keeps`);
    assert.ok(momentsOf(replay.timeline, 'best').some((t) => sums(t) > 2 && sums(t) < ideal * SCALE - 2), `${label}: the best order's sum is seen growing`);
  }
});

test('each further input: the rows of the table rise into their places as they are added, one after another', () => {
  for (const replay of further()) {
    const { label } = replay;
    const names = [...replay.data.queries.map((query) => query.text), 'mean'];
    const places = [304, 320, 336, 352, 374];
    const rowsAt = (t) => drawnFor(replay, t).texts.filter((text) => within(text.x, LEFT) && names.includes(text.text) && text.y > 280);
    assert.deepEqual(rowsAt(replay.timeline.duration).map((text) => [text.text, text.y]), names.map((name, index) => [name, places[index]]), label);
    const heights = names.map(() => []);
    for (const t of momentsOf(replay.timeline, 'table')) {
      for (const text of rowsAt(t)) {
        const index = names.indexOf(text.text);
        assert.ok(text.y >= places[index] - 1e-9 && text.y <= places[index] + RISE + 1e-9, `${label}: ${text.text} rises from just below its place`);
        heights[index].push(text.y);
      }
    }
    const firsts = names.map((name) => momentsOf(replay.timeline, 'table').find((t) => rowsAt(t).some((text) => text.text === name)));
    firsts.forEach((first, index) => assert.ok(first !== undefined && (index === 0 || first > firsts[index - 1]), `${label}: ${names[index]} comes in after the row before it`));
    heights.forEach((seen, index) => {
      seen.forEach((y, step) => step === 0 || assert.ok(y <= seen[step - 1] + 1e-9, `${label}: ${names[index]} only goes up`));
      assert.ok(new Set(seen.map((y) => y.toFixed(2))).size >= 5 && within(seen.at(-1), places[index]), `${label}: ${names[index]} is seen rising, and rests in its place`);
    });
  }
});

test('each further input: the line of the pages nobody judged and the line of the practice each fade in, in its own step, once the means are there', () => {
  for (const replay of further()) {
    const { label } = replay;
    for (const [kind, y, after] of [['unjudged', 402, 'table'], ['practice', 424, 'unjudged']]) {
      const alphas = new Set();
      for (const t of momentsOf(replay.timeline, kind)) {
        const line = drawnFor(replay, t).texts.find((item) => within(item.x, LEFT) && within(item.y, y));
        if (line) alphas.add(line.alpha.toFixed(2));
      }
      assert.ok(alphas.size >= 5 && alphas.has('1.00'), `${label}: the ${kind} line is seen fading in, at ${alphas.size} alphas`);
      const before = beatIn(replay, after);
      assert.ok(!drawnFor(replay, before.start + before.duration - 1e-6).texts.some((item) => within(item.x, LEFT) && within(item.y, y)), `${label}: the ${kind} line waits for its step`);
    }
  }
});

test('each further input: what shipped is shown first, then what each result adds, the scores only when the best order is there, and nothing taken back', () => {
  for (const replay of further()) {
    const { label } = replay;
    let before = null;
    for (let t = 0; t <= replay.timeline.duration; t += 0.05) {
      const at = replay.at(t);
      for (const row of [at.old, at.fresh]) {
        for (let index = 1; index < row.cells.length; index += 1) {
          assert.ok(row.cells[index - 1] >= row.cells[index], `${label}: the cells appear in the order of the ranks at ${t}`);
          assert.ok(row.partsShown[index - 1] >= row.partsShown[index], `${label}: and so does what they add at ${t}`);
        }
        if (row.sum > 0) assert.ok(row.partsShown.every((value) => value === 1), `${label}: a sum waits for its five parts at ${t}`);
        if (row.score > 0) assert.equal(at.ideal.alpha, 1, `${label}: a score waits for the best possible order at ${t}`);
      }
      if (at.marked > 0) assert.ok(at.old.cells.every((value) => value === 1) && at.fresh.cells.every((value) => value === 1), `${label}: what shipped looks once both rows are in`);
      if (at.old.partsShown[0] > 0) assert.equal(at.marked, 1, `${label}: what shipped comes before the gains at ${t}`);
      if (at.fresh.partsShown[0] > 0) assert.equal(at.old.sum, 1, `${label}: the old ranker is added up before the new one at ${t}`);
      if (at.table.some((entry) => entry.alpha > 0)) assert.ok(at.old.score === 1 && at.fresh.score === 1, label);
      if (at.means.alpha > 0) assert.ok(at.table.every((entry) => entry.alpha === 1), `${label}: the means come after the four queries at ${t}`);
      if (at.unjudged.alpha > 0) assert.equal(at.means.alpha, 1, label);
      if (at.practice > 0) assert.equal(at.unjudged.alpha, 1, label);
      assert.ok(at.caption.length > 20, `${label}: caption at ${t}`);
      assert.deepEqual([at.old.cells.length, at.fresh.cells.length, at.table.length], [5, 5, 4]);
      const values = [...[at.old, at.fresh].flatMap((row) => [...row.cells, ...row.partsShown, row.sum, row.score]), at.marked, at.focus, at.discount, at.ideal.alpha,
        ...at.bars.old, ...at.bars.fresh, at.bars.ideal, ...at.bars.fall, ...at.table.map((entry) => entry.alpha), at.means.alpha, at.unjudged.alpha, at.practice];
      for (const value of values) assert.ok(value >= 0 && value <= 1, `${label}: a value in range at ${t}`);
      if (before) values.forEach((value, index) => assert.ok(value >= before[index], `${label}: nothing is taken back at ${t}`));
      before = values;
    }
    const shipped = beatIn(replay, 'shipped');
    const marked = replay.at(shipped.start + shipped.duration - 0.01);
    assert.deepEqual([marked.marked, marked.old.firstGraded, marked.fresh.firstGraded], [1, 0, 0], `${label}: both rows have their first graded page at rank 1`);
  }
});

test('each further input: every step ends on its own picture, every cell in its row, and every text that is shown solid, on the canvas and apart from the others', () => {
  for (const replay of [lessonReplay, ...further()]) {
    const { label } = replay;
    for (const beat of replay.timeline.beats) {
      const drawn = drawnFor(replay, beat.start + beat.duration - 1e-6);
      const what = `${label}, end of ${beat.kind}`;
      assert.ok(cellsOf(drawn).every((rect) => Object.values(ROW_Y).includes(rect.y)), `${what}: every cell in its row`);
      assert.ok(drawn.strokes.filter((entry) => entry.color === AMBER && entry.y < 400).every((entry) => within(entry.w, CELL_W + 6, 1e-9)), `${what}: the mark has closed in`);
      assert.ok(drawn.strokes.filter((entry) => entry.color === INK).every((entry) => [SUM_Y.old - 1.5, SUM_Y.fresh - 1.5].some((y) => within(entry.y, y, 1e-9))), `${what}: the best order's length has fallen`);
      for (const item of drawn.texts) assert.ok(item.alpha === 1, `${what}: "${item.text}" is drawn solid`);
    }
    keepsApart(replay, label);
  }
});

test('each further input finishes on its three rows, its table and its means, the pages nobody judged and the practice, every text and box in its place', () => {
  for (const replay of further()) {
    const end = drawnFor(replay, replay.timeline.duration);
    sameTexts(end.texts, finishedTextsFor(replay.data), replay.label);
    sameShapes(end, replay.data, replay.label);
    const at = replay.at(replay.timeline.duration);
    assert.deepEqual([at.finished, at.practice, at.means.alpha, at.unjudged.alpha, at.ideal.alpha], [true, 1, 1, 1, 1], replay.label);
  }
  sameTexts(frame(W, H, scene, drawScene, timeline.duration).texts, finishedTextsFor(data), "the lesson's queries");
  sameShapes(frame(W, H, scene, drawScene, timeline.duration), data, "the lesson's queries");
});

// The inputs at the edges of the limits. edited() is the lesson's input with changes made: a change sets the value at a
// path of names and places, or with gone takes the name away. renamed() gives pages of one query other names, in its
// grades and in both its rankings; ranked() sets rankings, each by the place of its query and its side.
const gone = Symbol('gone');
const lesson = () => structuredClone(data);
const changed = (input, changes) => {
  for (const [path, value] of changes) {
    const holder = path.slice(0, -1).reduce((inner, part) => inner[part], input);
    if (value === gone) delete holder[path.at(-1)];
    else holder[path.at(-1)] = value;
  }
  return input;
};
const edited = (...changes) => changed(lesson(), changes);
const renamed = (input, place, names) => {
  const query = input.queries[place];
  const name = (page) => (Object.hasOwn(names, page) ? names[page] : page);
  query.judged = Object.fromEntries(Object.entries(query.judged).map(([page, grade]) => [name(page), grade]));
  for (const side of ['old', 'new']) query[side] = query[side].map(name);
  return input;
};
const ranked = (...changes) => edited(...changes.map(([place, side, ranking]) => [['queries', place, side], ranking]));
// Every text at its longest, the first query's best sum at its reach, the old ranker with four parts, and ten pages
// nobody judged.
const WIDEST = { k: 5, queries: [
  { text: 'when will my refund arrive', judged: { a: 2, b: 1, c: 1, d: 1, e: 0, f: 0 }, old: ['a', 'b', 'c', 'd', 'e'], new: ['b', 'c', 'x1', 'x2', 'a'] },
  { text: 'reset my password with the email I use now', judged: { a: 2, b: 1, c: 0, d: 0, e: 0 }, old: ['c', 'a', 'b', 'd', 'e'], new: ['b', 'x3', 'x4', 'c', 'x5'] },
  { text: 'export every order I made to a spreadsheet', judged: { a: 2, b: 2, c: 1, d: 0, e: 0, f: 0 }, old: ['a', 'b', 'd', 'c', 'e'], new: ['c', 'x6', 'd', 'x7', 'e'] },
  { text: 'change the address on my next two invoices', judged: { a: 2, b: 1, c: 0, d: 0, e: 0 }, old: ['c', 'd', 'e', 'b', 'a'], new: ['b', 'x8', 'x9', 'c', 'x10'] },
] };
const LIMIT_CASES = [
  ["the lesson's queries", lesson()],
  ["the lesson's queries with k and every grade written with a decimal point", JSON.parse(JSON.stringify(data).replace(/:([0-9])([,}])/g, ':$1.0$2'))],
  // The input and its queries.
  ['an input without k', edited([['k'], gone])],
  ['an input with a further field', edited([['kind'], 'help search'])],
  ['an input with a further field in place of k', edited([['k'], gone], [['kind'], 5])],
  ['the queries alone, without k', lesson().queries],
  ['k of 4', edited([['k'], 4])],
  ['k of 6', edited([['k'], 6])],
  ['k written as text', edited([['k'], '5'])],
  ['k of true', edited([['k'], true])],
  ['three queries', changed(lesson(), [[['queries'], lesson().queries.slice(0, 3)]])],
  ['five queries', changed(lesson(), [[['queries'], [...lesson().queries, lesson().queries[0]]]])],
  ['a query without its new ranking', edited([['queries', 2, 'new'], gone])],
  ['a query with a further field', edited([['queries', 1, 'id'], 2])],
  ['a query with a further field in place of its new ranking', edited([['queries', 2, 'new'], gone], [['queries', 2, 'id'], 2])],
  ['the queries as a record', edited([['queries'], { first: lesson().queries[0] }])],
  // The texts.
  ['a query of one word', edited([['queries', 1, 'text'], 'password'])],
  ['a query with punctuation', edited([['queries', 2, 'text'], 'export my data (csv)?'])],
  ['a query with two spaces between words', edited([['queries', 1, 'text'], 'reset my  password'])],
  ['a query that ends in a space', edited([['queries', 1, 'text'], 'reset my password '])],
  ['an empty query', edited([['queries', 3, 'text'], ''])],
  ['a query with a tab', edited([['queries', 1, 'text'], 'reset my\tpassword'])],
  ['a query that is a number', edited([['queries', 2, 'text'], 42])],
  ['a query with an accented letter', edited([['queries', 2, 'text'], 'export my caf\u00e9 data'])],
  ['a query with a unit separator', edited([['queries', 1, 'text'], 'reset my\x1fpassword'])],
  ['a first query of 26 characters', edited([['queries', 0, 'text'], 'when will my refund arrive'])],
  ['a first query of 27 characters', edited([['queries', 0, 'text'], 'when will my refunds arrive'])],
  ['a last query of 42 characters', edited([['queries', 3, 'text'], 'change the address on my next two invoices'])],
  ['a last query of 43 characters', edited([['queries', 3, 'text'], 'change the address on the next two invoices'])],
  ['two queries with the same text', edited([['queries', 2, 'text'], 'reset my password'])],
  ['two queries whose texts differ only in case', edited([['queries', 1, 'text'], 'Export my data'])],
  // The grades and the rankings.
  ['a grade of 3', edited([['queries', 1, 'judged', 'a'], 3])],
  ['a grade of -1', edited([['queries', 1, 'judged', 'c'], -1])],
  ['a grade of 1.5', edited([['queries', 2, 'judged', 'c'], 1.5])],
  ['a grade written as text', edited([['queries', 3, 'judged', 'b'], '1'])],
  ['a grade of true', edited([['queries', 1, 'judged', 'b'], true])],
  ['judged pages as a list', edited([['queries', 2, 'judged'], [2, 2, 1, 0, 0, 0]])],
  ['judged pages of null', edited([['queries', 3, 'judged'], null])],
  ['an old ranking of four pages', edited([['queries', 1, 'old'], ['a', 'c', 'b', 'd']])],
  ['a new ranking of six pages', edited([['queries', 2, 'new'], ['c', 'x1', 'a', 'd', 'b', 'e']])],
  ['a ranking that names a page by a number', edited([['queries', 3, 'new', 1], 2])],
  ['a ranking that is text', edited([['queries', 1, 'old'], 'a c b d e'])],
  ['a ranking written as one text of five letters', edited([['queries', 1, 'old'], 'acbde'])],
  ['pages named prototype and hasownproperty', renamed(lesson(), 1, { a: 'prototype', b: 'hasownproperty' })],
  ['a page nobody judged, named constructor', edited([['queries', 1, 'new', 4], 'constructor'])],
  ['a judged page named toString', renamed(lesson(), 2, { f: 'toString' })],
  ['a page named __proto__ in a ranking', edited([['queries', 3, 'new', 1], '__proto__'])],
  ['an old ranking that lists a page twice', edited([['queries', 1, 'old', 4], 'a'])],
  ['a new ranking that lists a page nobody judged twice', edited([['queries', 3, 'new', 2], 'x2'])],
  ['a later query whose judged pages all have grade 0', edited([['queries', 3, 'judged', 'a'], 0], [['queries', 3, 'judged', 'b'], 0])],
  ['a later query with no judged pages', edited([['queries', 2, 'judged'], {}])],
  ['a later query with one page of grade 1 and none of grade 2', edited([['queries', 3, 'judged', 'a'], 1], [['queries', 3, 'judged', 'b'], 0])],
  // The first query, as the captions tell it.
  ['a first query with exactly five judged pages', edited([['queries', 0, 'judged', 'f'], gone], [['queries', 0, 'old'], ['a', 'b', 'd', 'c', 'e']])],
  ['a first query with four judged pages', edited([['queries', 0, 'judged', 'e'], gone], [['queries', 0, 'judged', 'f'], gone])],
  ['a first query with two pages of grade 2', edited([['queries', 0, 'judged', 'b'], 2])],
  ['a first query with no page of grade 2', edited([['queries', 0, 'judged', 'a'], 1])],
  ['an old ranker that puts a page that only relates first', ranked([0, 'old', ['b', 'a', 'd', 'e', 'f']])],
  ['an old ranker that puts a page of grade 0 first', ranked([0, 'old', ['d', 'a', 'b', 'e', 'f']])],
  ['a new ranker that puts the page that answers first', ranked([0, 'new', ['a', 'c', 'd', 'b', 'e']])],
  ['a new ranker that puts a page of grade 0 first', ranked([0, 'new', ['d', 'b', 'c', 'a', 'e']])],
  ['a new ranker that puts a page nobody judged first', ranked([0, 'new', ['x9', 'c', 'd', 'a', 'e']])],
  ['a new ranker with the page that answers at rank 2', ranked([0, 'new', ['b', 'a', 'd', 'c', 'e']])],
  ['a new ranker with the page that answers at rank 5', ranked([0, 'new', ['b', 'c', 'd', 'e', 'a']])],
  ['a new ranker without the page that answers', ranked([0, 'new', ['b', 'c', 'd', 'e', 'f']])],
  ['an old ranker with its second page with a grade at rank 5', ranked([0, 'old', ['a', 'd', 'e', 'f', 'b']])],
  ['an old ranker with no page with a grade but the one that answers', edited([['queries', 0, 'judged', 'g'], 0], [['queries', 0, 'old'], ['a', 'd', 'e', 'f', 'g']])],
  ['a first query with three pages of grade 1, its best sum drawn to 706.4 px', edited([['queries', 0, 'judged', 'd'], 1])],
  ['a first query with four pages of grade 1, its best sum drawn to 746.6 px', edited([['queries', 0, 'judged', 'd'], 1], [['queries', 0, 'judged', 'e'], 1])],
  // The pages nobody judged.
  ['an old ranker with a page nobody judged', edited([['queries', 2, 'old', 4], 'x9'])],
  ['two pages nobody judged', ranked([3, 'new', ['b', 'x2', 'd', 'a', 'c']])],
  ['one page nobody judged', ranked([2, 'new', ['c', 'e', 'a', 'd', 'b']], [3, 'new', ['b', 'd', 'x3', 'a', 'c']])],
  ['no page nobody judged', ranked([2, 'new', ['c', 'e', 'a', 'd', 'b']], [3, 'new', ['b', 'd', 'e', 'a', 'c']])],
  // The numbers drawn to two decimals.
  ['an nDCG of the new ranker of 0.7549, one below halfway', ranked([3, 'new', ['a', 'x2', 'x3', 'b', 'c']])],
  ['a mean MRR of the old ranker of 0.6250, halfway, which JavaScript rounds up and Python down', ranked([2, 'old', ['e', 'f', 'd', 'c', 'a']])],
  ['a mean MRR of the old ranker of 0.8750, halfway, which both round up', ranked([3, 'old', ['c', 'a', 'e', 'b', 'd']])],
  ['a mean MRR of the new ranker of 0.8750, halfway', ranked([1, 'new', ['c', 'b', 'a', 'd', 'e']])],
  ['an nDCG in the table of 0.5950, halfway', ranked([3, 'new', ['b', 'x2', 'x3', 'c', 'a']])],
  ['a mean nDCG of the old ranker of 0.8150, halfway', ranked([2, 'old', ['a', 'b', 'd', 'e', 'c']])],
  ['a mean nDCG of the practice of 0.7750, halfway', ranked([2, 'new', ['b', 'x1', 'a', 'd', 'e']])],
  ['nDCG down by 0.1750, halfway', ranked([3, 'new', ['d', 'x2', 'b', 'a', 'c']])],
  ['the practice below by 0.0450, halfway', ranked([2, 'old', ['a', 'e', 'd', 'b', 'c']])],
  ['MRR up by 0.1250, halfway', ranked([2, 'old', ['f', 'c', 'd', 'b', 'a']], [3, 'new', ['e', 'd', 'x4', 'b', 'x2']])],
  // The directions the captions name.
  ['MRR up from 0.80 to 0.81, by 0.0125', edited([['queries', 3, 'judged', 'f'], 0], [['queries', 3, 'old'], ['c', 'd', 'e', 'f', 'a']], [['queries', 3, 'new'], ['x2', 'x3', 'c', 'a', 'b']])],
  ['MRR the same for both rankers', ranked([3, 'new', ['d', 'x2', 'x3', 'a', 'c']])],
  ['MRR down', ranked([1, 'new', ['x1', 'c', 'x2', 'd', 'e']])],
  ['MRR up from 0.41 to 0.42 in two decimals, by only 0.0042', edited([['queries', 1, 'old'], ['c', 'd', 'e', 'a', 'b']], [['queries', 1, 'new'], ['c', 'x1', 'b', 'a', 'd']],
    [['queries', 2, 'judged', 'g'], 0], [['queries', 2, 'old'], ['d', 'e', 'f', 'g', 'a']], [['queries', 2, 'new'], ['d', 'x2', 'c', 'a', 'b']],
    [['queries', 3, 'judged', 'f'], 0], [['queries', 3, 'old'], ['c', 'd', 'e', 'f', 'a']], [['queries', 3, 'new'], ['c', 'd', 'e', 'x2', 'x3']])],
  ['nDCG down from 0.82 to 0.81, by 0.0095', ranked([2, 'new', ['b', 'f', 'a', 'd', 'x4']], [3, 'new', ['a', 'b', 'x3', 'x2', 'x4']])],
  ['nDCG up', ranked([2, 'old', ['d', 'f', 'a', 'c', 'e']])],
  ['nDCG down from 0.82 to 0.81 in two decimals, by only 0.0041', ranked([3, 'new', ['a', 'x2', 'x4', 'd', 'b']], [1, 'new', ['a', 'x1', 'e', 'd', 'b']])],
  ['nDCG down by 0.0060 but 0.74 in two decimals both', ranked([2, 'old', ['d', 'b', 'c', 'a', 'e']], [2, 'new', ['a', 'c', 'e', 'b', 'x4']])],
  ['the practice below the old ranker by 0.0060', ranked([1, 'old', ['b', 'c', 'a', 'd', 'e']])],
  ['the practice above the old ranker', ranked([2, 'old', ['a', 'f', 'd', 'c', 'e']])],
  ['the practice below in two decimals, by only 0.0039', ranked([2, 'old', ['c', 'd', 'a', 'b', 'e']])],
  ['the practice below by 0.0064 but 0.76 in two decimals both', ranked([2, 'old', ['b', 'd', 'e', 'f', 'a']], [2, 'new', ['x2', 'x1', 'a', 'd', 'b']])],
  // The widest: every text at its longest, and the captions at their fastest.
  ['every text at its longest', structuredClone(WIDEST)],
];
const KEYS = [
  ['fields', /^the input holds exactly k and queries$/],
  ['k', /^k is .*: the figure has a column for each of 5 ranks$/s],
  ['queries', /^the queries are 4 records of a text, the judged pages, and the old and the new ranking: the table has a row for each of them above the means$/],
  ['texts', /^a query is .*: words of printable ASCII one space apart, every character as wide as the others$/s],
  ['text length', /^the query ".*" has \d+ characters: at most 26 for the first, whose line ends before the label of rank 1, and 42 for the others, which end before the column of MRR$/],
  ['distinct texts', /^two queries have the same text: the table names each query once$/],
  ['judged', /^the judged pages of ".*" are .*: each page with a grade of 0, 1 or 2, as the captions name them$/s],
  ['rankings', /^the (old|new) ranking of ".*" is .*: the names of its top 5 pages, one for each rank$/s],
  ['inherited', /^a page is named ".*", which JavaScript finds on every object: the figure would look its grade up there$/],
  ['twice', /^the (old|new) ranking of ".*" lists ".*" twice: a ranker lists a page once$/],
  ['relevant', /^no judged page of ".*" has a grade above 0: nDCG has no best ranking to compare it with$/],
  ['judged pages', /^the first query has \d+ judged pages: at least 5, so that its best possible order fills the 5 ranks$/],
  ['answer', /^the first query has \d+ pages of grade 2: the captions call one of them the page that answers$/],
  ['old first', /^the old ranker puts a page of grade [01] first for the first query: the captions say it puts the page that answers there$/],
  ['new first', /^the new ranker puts a page of grade [02] first for the first query: the captions say it puts one that only relates there$/],
  ['answer kept', /^the new ranker leaves the page that answers the first query out of its top 5: the captions give its rank$/],
  ['old parts', /^the old ranker has 1 page with a grade in its top 5 for the first query: the captions add up two parts or more$/],
  ['reach', /^the best possible sum of the first query would be drawn to [\d.]+ px: at most 736, so that laid over the old ranker's sum it ends before the labels at 740$/],
  ['old judged', /^the old ranker's ".*" for ".*" was never judged: the captions say that every result of the old ranker was$/],
  ['unjudged', /^[01] of the new ranker's results (was|were) never judged: the captions say that several were, and the practice leaves them out$/],
  ['halfway', /^a number drawn to two decimals is [\d.]+ to four places, halfway: the score itself could round either way$/],
  ['difference halfway', /^a difference drawn to two decimals is -?[\d.]+ to four places, halfway: the difference itself could round either way$/],
  ['mrr up', /^MRR goes from [\d.]+ to [\d.]+, by -?[\d.]+: the captions say it goes up, and the figure that it is better by 0\.01 or more$/],
  ['ndcg down', /^nDCG goes from [\d.]+ to [\d.]+, by -?[\d.]+: the captions say it goes down, and the figure that it is worse by 0\.01 or more$/],
  ['practice below', /^the practice scores [\d.]+ against the old ranker's [\d.]+, -?[\d.]+ apart: the captions say it stays below, by 0\.01 or more$/],
  ['captions pace', /^the caption of the step [a-z]+ is read at [\d.]+ characters a second: at most 60$/],
];
const keyOf = (message) => {
  const found = KEYS.filter(([, pattern]) => pattern.test(message));
  assert.equal(found.length, 1, `one limit names: ${message}`);
  return found[0][0];
};

test('the further inputs are drawn only within the limits: each input at an edge is drawn, or refused with its reason', () => {
  assert.equal(PREFIX, 'these queries cannot be drawn truthfully: ');
  assert.deepEqual([LIMIT_CASES.length, new Set(LIMIT_CASES.map(([name]) => name)).size], [95, 95]);
  const refused = {};
  const drawn = [];
  for (const [name, input] of LIMIT_CASES) {
    let built;
    try { built = buildTrace(input); } catch (error) {
      assert.ok(error instanceof RangeError && error.message.startsWith(PREFIX), `${name}: ${error.message}`);
      refused[name] = error.message.slice(PREFIX.length);
      continue;
    }
    drawn.push(name);
    // An input drawn at an edge is traced as it is found here, its captions say what its queries hold, it finishes on
    // the texts and boxes they give, and it keeps every text on the canvas and apart, at the end of each step.
    assert.deepEqual(built, expectedOf(input), name);
    claimsHold(input, built, name);
    const replay = replayOf(input, null, name);
    assert.deepEqual(replay.timeline.beats.map((beat) => beat.caption), captionsFor(input), `${name}: the captions say what the queries hold`);
    const end = drawnFor(replay, replay.timeline.duration);
    sameTexts(end.texts, finishedTextsFor(input), name);
    sameShapes(end, input, name);
    keepsApart(replay, name);
  }
  assert.deepEqual(refused, REFUSALS);
  assert.equal(drawn.length, 20, 'twenty inputs at an edge are drawn');
  assert.deepEqual(new Set(Object.values(refused).map(keyOf)), new Set(KEYS.map(([key]) => key).filter((key) => key !== 'captions pace')),
    'every limit but one refuses an input first: the one that stands behind the others');
  const named = Object.fromEntries(LIMIT_CASES);
  // JSON's 5.0 and 2.0 are the numbers 5 and 2: the same queries as the lesson's.
  assert.deepEqual(buildTrace(named["the lesson's queries with k and every grade written with a decimal point"]), trace);
  // A first query of 26 characters, after "query: ", ends at 235.9 px, 7.2 px before the label of rank 1 at 243.1; a
  // query of 42 characters in the table ends at 292.6 px, 7.4 px before the column of MRR at 300.
  assert.ok(within(LEFT + ('query: '.length + TEXT_MAX) * 6.3, 235.9, 1e-9) && within(centerOf(0) - 'rank 1'.length * 6.3 / 2, 243.1, 1e-9) && within(LEFT + TABLE_MAX * 6.3, 292.6, 1e-9));
  // With one page that answers and three that relate, the best sum of the first query, 4.5616, is drawn to 706.4 px;
  // with four that relate, 4.9485, it would reach 746.6 px. Laid over the old ranker's sum, from 188.5 to 198.5 px, the
  // best sum of the widest first query the limits allow ends at 735.5 px, 4.5 px before the label of the new ranker's
  // reciprocal rank at 740, whose letters reach up to 196.81 px.
  const reachOf = (relates) => CELL_X + totalOf(partsOf([2, ...Array(relates).fill(1)])) * SCALE;
  assert.ok(within(reachOf(3), 706.4, 0.05) && within(reachOf(4), 746.6, 0.05) && reachOf(3) <= REACH && reachOf(4) > REACH);
  assert.ok(CELL_X + 0.5 + (REACH - CELL_X) - 1 <= RIGHT - 4.5 + 1e-9 && ROW_Y.fresh + 1 - 0.78 * 10.5 < SUM_Y.old - 1.5 + SUM_H + 3);
  // Pages named prototype and hasownproperty are names like any other: JavaScript keeps neither on every object.
  assert.deepEqual(buildTrace(named['pages named prototype and hasownproperty']).queries[1].old.pages, ['prototype', 'c', 'hasownproperty', 'd', 'e']);
});

test('the further inputs: the limit that stands behind the others refuses nothing that they let through, and with every text at its longest the texts keep apart', () => {
  // The caption of what shipped is the fastest, read at 44.1 characters a second, and it says the same for every
  // input. The caption of the old ranker is the next: it names at most four parts, as the first query has one page
  // that answers and at most three that relate, so it holds at most 202 characters, read at 43.9 a second. The others
  // say numbers of a fixed width and a count of at most two digits: none is read at more than 36 characters a second.
  const replay = replayOf(WIDEST, null, 'the widest');
  const paces = replay.timeline.beats.map((beat) => [beat.kind, beat.caption.length / beat.duration]);
  const [fastest, pace] = paces.reduce((best, item) => (item[1] > best[1] ? item : best));
  assert.equal(fastest, 'shipped');
  assert.ok(within(pace, 194 / 4.4, 1e-9), `${pace.toFixed(2)} characters a second at most`);
  assert.ok(within(paces.find(([kind]) => kind === 'old')[1], 202 / 4.6, 1e-9));
  assert.ok(paces.filter(([kind]) => kind !== 'shipped' && kind !== 'old').every(([, value]) => value <= 36));
  assert.deepEqual(WIDEST.queries.map((query) => query.text.length), [TEXT_MAX, TABLE_MAX, TABLE_MAX, TABLE_MAX]);
  keepsApart(replay, 'the widest');
  const end = drawnFor(replay, replay.timeline.duration);
  sameTexts(end.texts, finishedTextsFor(WIDEST), 'the widest');
  const right = Math.max(...end.texts.map((item) => boxOf(item).right));
  assert.ok(right <= W, `the texts end by ${right.toFixed(1)} px`);
});
