// The lesson animation must replay the real searches: its trace is compared
// with the fixture the Python suite derives from solution.py,
// practice_answer.py, and starter.py, its timeline must be a reading pace,
// and its scenes must stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, dist, cellsOf, exact, nearestCells, approximate, approximateFilled, recall, probesFor, two, one, listed, probesLong, several, planeX, planeY, tableY, barY, borders,
  X_NOTE, PLANE, GRID, X_TABLE, TABLE_HEAD, TABLE_TOP, TABLE_GAP, X_EXACT, X_ONE, X_ONE_FOUND, X_RULE, X_RULE_FOUND, BARS_TOP, BARS_GAP, X_BAR, BAR_WIDE, BAR_HIGH, NOTE_PRACTICE, W, H } from '../scenarios/measure-what-an-approximate-index-loses/visuals/approximateIndexModel.js';

const at = (relative) => new URL(`../scenarios/measure-what-an-approximate-index-loses/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(at('vectors.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(at('expected-trace.json'), 'utf8'));
const output = fs.readFileSync(at('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(at('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const endOf = (kind) => beatOf(kind).start + beatOf(kind).duration - 0.01;
const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', TRACK = '#33405c', GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const fine = (value) => Math.round(value * 1000) / 1000;
const VECTOR = Object.fromEntries(data.chunks);
const QUERY = Object.fromEntries(data.queries);
// Searches another way: squared distances, and the k smallest picked one after another.
const squared = (first, second) => first.reduce((sum, value, place) => sum + (value - second[place]) ** 2, 0);
function nearestAnother(query, chunks, k) {
  const left = chunks.map(([name, vector]) => [squared(query, vector), name]);
  const out = [];
  while (out.length < k && left.length > 0) {
    let best = 0;
    left.forEach((pair, place) => { if (pair[0] < left[best][0] || (pair[0] === left[best][0] && pair[1] < left[best][1])) best = place; });
    out.push(left.splice(best, 1)[0][1]);
  }
  return out;
}
const ownerAnother = (point, centers) => centers.reduce((best, center, place) => (squared(point, center) < squared(point, centers[best]) ? place : best), 0);
function seeded(seed) {
  let state = seed;
  return () => { state = (state * 1103515245 + 12345) % 2147483648; return (Math.floor(state / 65536) % 10000 + 0.5) / 10000; };
}
// A context that writes down what is drawn: texts, filled and outlined boxes, filled and outlined circles, and lines.
function recorder() {
  const calls = new Set();
  const written = [], rects = [], boxes = [], discs = [], circles = [], lines = [];
  const state = { globalAlpha: 1 };
  let points = [], arcs = [];
  const ctx = new Proxy({}, {
    get: (target, name) => (name === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(name));
      if (name === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle, alpha: state.globalAlpha, align: state.textAlign });
      if (name === 'fillRect' && state.fillStyle !== BG) rects.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.fillStyle });
      if (name === 'strokeRect') boxes.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.strokeStyle, width: state.lineWidth });
      if (name === 'beginPath') { points = []; arcs = []; }
      if (name === 'moveTo' || name === 'lineTo') points.push([args[0], args[1]]);
      if (name === 'arc') arcs.push({ x: args[0], y: args[1], r: args[2] });
      if (name === 'fill') for (const arc of arcs) discs.push({ ...arc, color: state.fillStyle });
      if (name === 'stroke') {
        for (const arc of arcs) circles.push({ ...arc, color: state.strokeStyle, width: state.lineWidth });
        if (points.length > 1) lines.push({ from: points[0], to: points[points.length - 1], color: state.strokeStyle, width: state.lineWidth });
      }
      return undefined;
    }),
    set: (target, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written, rects, boxes, discs, circles, lines };
}
const drawn = (seconds, of = scene) => { const out = recorder(); drawScene(out.ctx, of(seconds)); return out; };
// The place of a vector in the picture, worked out here: the plane begins 36 units from the left and 72 from the
// top, a unit of a vector is 25 units of the picture, and the second number of a vector grows upward.
const spot = (vector) => [36 + vector[0] * 25, 72 + (10 - vector[1]) * 25];
const inPlane = (list) => list.filter((item) => (item.y ?? item.from[1]) < 330 && (item.x ?? item.from[0]) < 300);
const dotsOf = (picture, color) => inPlane(picture.discs).filter((disc) => disc.color === color).map((disc) => [fine(disc.x), fine(disc.y), disc.r]);
const linesFrom = (picture, origin, color) => inPlane(picture.lines).filter((line) => line.color === color && fine(line.from[0]) === fine(origin[0]) && fine(line.from[1]) === fine(origin[1])).map((line) => [fine(line.to[0]), fine(line.to[1]), line.width]);
const to = (names, width) => names.map((name) => [...spot(VECTOR[name]).map(fine), width]);
const ringsOf = (picture, color) => inPlane(picture.circles).filter((ring) => ring.color === color).map((ring) => [fine(ring.x), fine(ring.y), ring.r, ring.width]);
const column = (picture, x) => picture.written.filter((entry) => entry.x === x && entry.y >= 92 && entry.y < 200).map((entry) => [entry.text, entry.y, entry.color]);
const barsOf = (picture) => picture.rects.filter((rect) => rect.x === 408 && rect.h === 8 && rect.color !== TRACK).map((rect) => [rect.y, fine(rect.w), rect.color]);
const results = (picture) => picture.written.filter((entry) => entry.y > 376 && entry.y < 430);
const other = (changes) => { const given = { ...data, ...changes }; const traced = buildTrace(given); const line = buildTimeline(traced); return { given, traced, line, words: line.beats.map((beat) => beat.caption).join(' '), of: (seconds) => sceneAt(line, traced, given, seconds) }; };

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual([trace.cells, trace.queries[0].exact, trace.queries[0].order, trace.queries[0].byProbes.slice(0, 2), trace.queries.map((query) => query.byProbes[0].hits), trace.queries.map((query) => query.byProbes[1].hits), trace.recall, trace.chosen, trace.practice],
    [[['c1', 'c2', 'c3', 'c4', 'c5'], ['c6', 'c7', 'c8', 'c9', 'c10'], ['c11', 'c12', 'c13', 'c14'], ['c15', 'c16']], ['c7', 'c1', 'c6'], [1, 0, 2, 3], [{ probes: 1, got: ['c7', 'c6', 'c8'], hits: 2, measured: 5 }, { probes: 2, got: ['c7', 'c1', 'c6'], hits: 3, measured: 10 }],
      [2, 3, 1, 1, 2], [3, 3, 3, 3, 2], [{ probes: 1, recall: 0.6, measured: 4.2 }, { probes: 2, recall: 14 / 15, measured: 8 }, { probes: 3, recall: 1, measured: 12.8 }, { probes: 4, recall: 1, measured: 16 }], 2,
      { query: 'q4', got: ['c7', 'c16', 'c8'], measured: 7, recall: 11 / 15, measuredMean: 5.2 }]);
  // On seeded indexes: the cells, the exact search, and the approximate search are those of a search made another
  // way; with every cell searched the search is exact; more probes never find less; and the search of the practice
  // answer gives k names wherever the index holds as many.
  const next = seeded(1206);
  for (let round = 0; round < 60; round += 1) {
    const chunks = Array.from({ length: 40 }, (_, number) => [`p${number}`, [Math.round(1000 * next()) / 100, Math.round(1000 * next()) / 100]]);
    const centers = Array.from({ length: 6 }, () => chunks[Math.floor(next() * 40)][1]);
    const cells = cellsOf(chunks, centers);
    const query = [Math.round(1000 * next()) / 100, Math.round(1000 * next()) / 100];
    assert.deepEqual(cells.map((cell) => cell.map(([name]) => name)), centers.map((center, place) => chunks.filter(([, vector]) => ownerAnother(vector, centers) === place).map(([name]) => name)), `the cells, round ${round}`);
    assert.deepEqual([exact(query, chunks, 5), approximate(query, centers, cells, 6, 5)], [nearestAnother(query, chunks, 5), { got: nearestAnother(query, chunks, 5), measured: 40 }], `round ${round}`);
    let before = -1;
    for (let probes = 1; probes <= 6; probes += 1) {
      const order = centers.map((center, place) => [squared(query, center), place]).sort((first, second) => first[0] - second[0] || first[1] - second[1]).slice(0, probes).map(([, place]) => place);
      const candidates = order.flatMap((place) => cells[place]);
      const got = approximate(query, centers, cells, probes, 5);
      assert.deepEqual(got, { got: nearestAnother(query, candidates, 5), measured: candidates.length }, `round ${round}, ${probes} probes`);
      const filled = approximateFilled(query, centers, cells, probes, 5);
      assert.ok(filled.got.length === 5 && filled.measured >= got.measured && (got.measured < 5 || (filled.got.join() === got.got.join() && filled.measured === got.measured)), 'the practice answer gives five names, and changes nothing where five chunks were measured');
      const hits = got.got.filter((name) => nearestAnother(query, chunks, 5).includes(name)).length;
      assert.ok(hits >= before, 'more probes never find less');
      before = hits;
    }
  }
  const cells = cellsOf(data.chunks, data.centers);
  assert.deepEqual([[1, 2, 3, 4].map((probes) => recall(data.queries, data.chunks, data.centers, cells, probes, 3)), [0.5, 0.6, 0.61, 0.9, 14 / 15, 0.95, 1, 1.5].map((target) => probesFor(data.queries, data.chunks, data.centers, cells, target, 3)),
    approximate(QUERY.q4, data.centers, cells, 1, 3), approximateFilled(QUERY.q4, data.centers, cells, 1, 3), approximateFilled(QUERY.q2, data.centers, cells, 1, 3), approximateFilled([0, 0], [[0, 0], [5, 5]], [[['a', [0, 1]]], [['b', [5, 4]]]], 1, 3),
    recall(data.queries, data.chunks, data.centers, cells, 1, 3, approximateFilled), nearestCells(QUERY.q1, data.centers), dist([0, 0], [3, 4]), exact(QUERY.q1, data.chunks, 0), exact(QUERY.q1, data.chunks.slice(0, 2), 3)],
    [[{ recall: 0.6, measured: 4.2 }, { recall: 14 / 15, measured: 8 }, { recall: 1, measured: 12.8 }, { recall: 1, measured: 16 }], [1, 1, 2, 2, 2, 3, 3, 4], { got: ['c16', 'c15'], measured: 2 }, { got: ['c7', 'c16', 'c8'], measured: 7 }, { got: ['c1', 'c4', 'c5'], measured: 5 },
      { got: ['a', 'b'], measured: 2 }, { recall: 11 / 15, measured: 5.2 }, [1, 0, 2, 3], 5, [], ['c1', 'c2']]);
  assert.deepEqual([two(14 / 15), one(12.8), listed([]), listed(['c7']), listed(['c7', 'c1']), listed(['c7', 'c1', 'c6']), probesLong(1), probesLong(2), several(1, 'chunk', 'chunks'), several(5, 'chunk', 'chunks')],
    ['0.93', '12.8', 'none', 'c7', 'c7 and c1', 'c7, c1, and c6', '1 probe', '2 probes', '1 chunk', '5 chunks']);
  // Other queries and targets, on which the words fall another way: a first query that loses nothing with one
  // probe, one that loses two neighbors, a target that one probe reaches, and one that takes every cell.
  const whole = other({ queries: [data.queries[1], ...data.queries.filter((query) => query[0] !== 'q2')] });
  const twoLost = other({ queries: [data.queries[2], ...data.queries.filter((query) => query[0] !== 'q3')] });
  const easy = other({ target: 0.5 });
  const hard = other({ target: 1.5 });
  assert.deepEqual([whole.words.includes('5 chunks. Here that cell holds all 3 of the nearest chunks.'), whole.words.includes('for query q2, and finds the 3 nearest: c1, c4, and c5.'), whole.traced.recall, linesFrom(drawn(999, whole.of), spot(QUERY.q2), RED).length], [true, true, trace.recall, 0],
    'the order of the queries does not change the recall');
  assert.deepEqual([twoLost.words.includes('4 chunks. c3 and c1 lie across a border and are never measured, and c14 and c12, further away, are returned instead.'), twoLost.traced.chosen], [true, 2]);
  assert.deepEqual([easy.traced.chosen, easy.words.includes('With 1 probe the search measures the nearest cell, 5 chunks for q1, and finds 2 of 3. Over the 5 queries it finds 9 of 15.'), easy.words.includes('the target of 0.50: 1.'), column(drawn(999, easy.of), 668).map((entry) => entry[0])[0],
    results(drawn(999, easy.of))[1].text], [1, true, true, '1 probe', 'with the rule: 1 probe reaches the target of 0.50: a recall of 0.60, for 4.2 of 16 chunks measured'], 'a target that one probe reaches');
  assert.deepEqual([hard.traced.chosen, hard.words.includes('With 4 probes the search measures the 4 nearest cells, 16 chunks for q1, and finds all 3. Over the 5 queries it finds 15 of 15.')], [4, true], 'a target that nothing reaches takes every cell');
  for (const some of [whole, twoLost, easy, hard]) {
    assert.ok(!/undefined|null|NaN/.test(some.words), some.words);
    for (let t = 0; t <= some.line.duration; t += 1.7) assert.ok(drawn(t, some.of).written.every((entry) => !/undefined|null|NaN/.test(entry.text)));
  }
  assert.deepEqual([data.k, data.target, data.chunks.length, data.centers, data.queries.map(([name]) => name), data.chunks[0], data.practice], [3, 0.9, 16, [[2.9, 2.0], [7.4, 6.0], [1.3, 8.1], [8.8, 2.4]], ['q1', 'q2', 'q3', 'q4', 'q5'], ['c1', [4.1, 3.1]], { query: 'q4' }], 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['start', 'exact', 'shipped', 'all', 'rule', 'curve', 'practice']);
});

test('captions state the measured results, in the numbers the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['The index has 4 centers, and every chunk belongs to the cell of its nearest center: 5, 5, 4, and 2 chunks.', 'Exact search measures all 16 chunks for query q1, and finds the 3 nearest: c7, c1, and c6.',
    '5 chunks. c1 lies across a border and is never measured, and c8, further away, is returned instead.', 'Over the 5 queries, one probe finds 9 of 15 true neighbors: a recall of 0.60.',
    'With 2 probes the search measures the 2 nearest cells, 10 chunks for q1, and finds all 3. Over the 5 queries it finds 14 of 15.', '0.60 with 1 probe, 0.93 with 2 probes, 1.00 with 3 probes, for 4.2, 8.0, and 12.8 chunks measured.',
    'the smallest number of probes that reaches the target of 0.90: 2.', 'the cell of q4 holds 2 chunks, so one probe gives 2 names. The search goes on to the next cell while it has measured fewer than 3 chunks: c7, c16, and c8.']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ['16 chunks in 4 cells, 5 queries, and the 3 nearest chunks of each', '  q1     c7, c1, c6     c7, c6, c8     2 of 3', '  q3     c13, c3, c1    c13, c14, c12  1 of 3', '  q4     c7, c16, c8    c16, c15       1 of 3',
    'as shipped, with 1 probe: recall 0.60, and 4.2 chunks measured where exact search measures 16', 'with 2 probes: recall 0.93, and 8.0 chunks measured', 'with 3 probes: recall 1.00, and 12.8 chunks measured',
    'the rule: the smallest number of probes that reaches 0.90 is 2']) assert.ok(output.includes(printed), printed);
  for (const printed of ['q4 with 1 probe: c7, c16, c8', 'with 1 probe, and further cells while under 3 chunks: recall 0.73, and 5.2 chunks measured']) assert.ok(practiceOutput.includes(printed), printed);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('a dot is a chunk at the place of its vector, a cross is a center, and dotted lines are the borders of the cells', () => {
  const start = drawn(endOf('start'));
  assert.deepEqual([dotsOf(start, INK), start.boxes.map((box) => [box.x, box.y, box.w, box.h, box.color, box.width]), inPlane(start.lines).filter((line) => line.color === DIM).map((line) => [line.from.map(fine), line.to.map(fine), line.width])],
    [data.chunks.map(([, vector]) => [...spot(vector).map(fine), 3]), [[36.5, 72.5, 249, 249, TRACK, 1]], data.centers.flatMap((center) => { const [x, y] = spot(center).map(fine); return [[[fine(x - 4), y], [fine(x + 4), y], 1], [[x, fine(y - 4)], [x, fine(y + 4)], 1]]; })],
    'sixteen dots, a frame, and a cross of two short lines for each of the four centers');
  const marks = start.rects.filter((rect) => rect.color === TRACK && rect.w === 2 && rect.h === 2);
  assert.ok(marks.length > 60 && marks.length === borders(data.centers).length, `${marks.length} marks`);
  for (const mark of marks) {
    const point = [(mark.x + 1 - 36) / 25, 10 - (mark.y + 1 - 72) / 25];
    const near = data.centers.map((center) => Math.sqrt(squared(point, center))).sort((first, second) => first - second);
    assert.ok(near[1] - near[0] <= 0.25 + 1e-9 && point[0] > 0 && point[0] < 10 && point[1] > 0 && point[1] < 10, `a mark at ${point} lies where two centers are nearly equally near`);
  }
  assert.deepEqual([borders([[5, 5]]).length, borders([[2.5, 5], [7.5, 5]]).length, borders([[2.5, 5], [7.5, 5]]).every(([x]) => x === 5), inPlane(start.lines).filter((line) => line.color !== DIM).length, start.written.filter((entry) => entry.y > 60 && entry.y < 340).length], [0, 40, true, 0, 0],
    'one center has no border; two centers side by side have a straight one, halfway; no query yet');
  assert.deepEqual([PLANE, GRID, planeX(0), planeX(10), planeY(10), planeY(0), spot([4.6, 5.2]), [planeX(4.6), planeY(5.2)].map(fine)], [{ left: 36, top: 72, size: 250, units: 10 }, 0.25, 36, 286, 72, 322, [151, 192], [151, 192]]);
  for (const [name, vector] of data.chunks) assert.equal(cellsOf(data.chunks, data.centers)[ownerAnother(vector, data.centers)].some(([other_]) => other_ === name), true, `${name} is in the cell of its nearest center`);
});

test('exact search measures every chunk, and the search as shipped only the cell of the query', () => {
  const query = spot(QUERY.q1);
  const exactly = drawn(endOf('exact'));
  assert.deepEqual([linesFrom(exactly, query, TRACK), linesFrom(exactly, query, INK), ringsOf(exactly, INK), dotsOf(exactly, INK).length, exactly.written.filter((entry) => entry.y > 60 && entry.y < 340 && entry.x < 300).map((entry) => [entry.text, fine(entry.x), fine(entry.y), entry.color, entry.align])],
    [to(data.chunks.map(([name]) => name), 1), to(['c7', 'c1', 'c6'], 1.5), [...to(['c7', 'c1', 'c6'], 0).map(([x, y]) => [x, y, 6.5, 1.5]), [...query.map(fine), 4, 2]], 16,
      [['q1', fine(query[0] - 8), fine(query[1] + 4), INK, 'right'], ...['c7', 'c1', 'c6'].map((name) => [name, fine(spot(VECTOR[name])[0] + 9), fine(spot(VECTOR[name])[1] + 4), INK, 'left'])]],
    'a thin line to each of the sixteen chunks, a thick one to the three nearest, and a circle around each of those');
  assert.deepEqual(nearestAnother(QUERY.q1, data.chunks, 3), ['c7', 'c1', 'c6']);
  const shipped = drawn(endOf('shipped'));
  const own = data.chunks.filter(([, vector]) => ownerAnother(vector, data.centers) === ownerAnother(QUERY.q1, data.centers)).map(([name]) => name);
  assert.deepEqual([own, linesFrom(shipped, query, TRACK), linesFrom(shipped, query, RED), linesFrom(shipped, query, INK), dotsOf(shipped, RED), dotsOf(shipped, DIM).length, dotsOf(shipped, INK).length, ringsOf(shipped, INK).length,
    shipped.written.filter((entry) => entry.y > 60 && entry.y < 340 && entry.x < 300 && entry.align === 'left').map((entry) => [entry.text, entry.color])],
    [['c6', 'c7', 'c8', 'c9', 'c10'], to(own, 1), to(['c7', 'c6', 'c8'], 1.5), [], to(own, 3), 11, 0, 4, [['c7', INK], ['c1', INK], ['c6', INK], ['c8', RED]]],
    'five chunks are measured and drawn in red; c1 keeps its circle and gets no line; c8 is returned in its place');
  assert.deepEqual(ringsOf(shipped, INK), [...to(['c7', 'c1', 'c6'], 0).map(([x, y]) => [x, y, 6.5, 1.5]), [...query.map(fine), 4, 2]], 'the circles stay around the three true neighbors, whatever the search returns');
  assert.ok(linesFrom(shipped, query, RED).every(([x, y]) => !(x === fine(spot(VECTOR.c1)[0]) && y === fine(spot(VECTOR.c1)[1]))) && Math.sqrt(squared(QUERY.q1, VECTOR.c1)) < Math.sqrt(squared(QUERY.q1, VECTOR.c8)) && ownerAnother(VECTOR.c1, data.centers) !== ownerAnother(QUERY.q1, data.centers),
    'c1 is nearer than c8, and lies in another cell');
  assert.deepEqual([column(drawn(endOf('shipped')), 330).length, results(drawn(endOf('shipped'))).length], [0, 0], 'the table waits for its step');
});

test('the table gives every query, and the bars the recall with each number of probes', () => {
  const local = 0.4 + 0.9;
  const half = drawn(beatOf('all').start + local);
  assert.deepEqual([Math.ceil(Math.max(0, Math.min(1, (local - 0.4) / 2.0)) * 5), column(half, 330).length - 1, column(half, 668).length, barsOf(half).length], [3, 3, 0, 0], 'the queries come one after another');
  const all = drawn(endOf('all'));
  assert.deepEqual([column(all, 330), column(all, 384), column(all, 494), column(all, 606), column(all, 668).length, barsOf(all), results(all).map((entry) => [entry.text, entry.color]), results(drawn(beatOf('all').start + 2.9)).length],
    [[['query', 92, DIM], ...['q1', 'q2', 'q3', 'q4', 'q5'].map((name, place) => [name, 112 + place * 18, INK])], [['exact search', 92, DIM], ...['c7, c1, c6', 'c1, c4, c5', 'c13, c3, c1', 'c7, c16, c8', 'c1, c7, c4'].map((text, place) => [text, 112 + place * 18, DIM])],
      [['1 probe', 92, RED], ...['c7, c6, c8', 'c1, c4, c5', 'c13, c14, c12', 'c16, c15', 'c1, c4, c2'].map((text, place) => [text, 112 + place * 18, DIM])], [['found', 92, RED], ['2 of 3', 112, RED], ['3 of 3', 130, DIM], ['1 of 3', 148, RED], ['1 of 3', 166, RED], ['2 of 3', 184, RED]], 0,
      [[228, fine(0.6 * 240), RED]], [['as shipped, with 1 probe: 9 of 15 true neighbors found, a recall of 0.60, for 4.2 of 16 chunks measured', RED]], 0], 'with one probe only q2 gets all three');
  assert.deepEqual([inPlane(all.lines).length > 0, all.lines.filter((line) => line.from[0] === 624).map((line) => [line.from, line.to, line.color, line.width]), all.written.filter((entry) => entry.align === 'center').map((entry) => [entry.text, entry.x, entry.y, entry.color]), all.written.filter((entry) => entry.x === 658).map((entry) => [entry.text, entry.y, entry.color])],
    [true, [[[624, 222], [624, 296], INK, 1.5]], [['recall; target 0.90', 624, 218, INK]], [['0.60, 4.2 chunks measured', 236, RED]]], 'the bar of one probe ends before the line of the target');
  const rule = drawn(endOf('rule'));
  const query = spot(QUERY.q1);
  const two_ = data.chunks.filter(([, vector]) => [1, 0].includes(ownerAnother(vector, data.centers))).map(([name]) => name);
  assert.deepEqual([column(rule, 668), column(rule, 780), linesFrom(rule, query, GREEN), linesFrom(rule, query, TRACK).length, dotsOf(rule, GREEN).length, linesFrom(rule, query, RED).length, two_.length, barsOf(rule).length],
    [[['2 probes', 92, GREEN], ...['c7, c1, c6', 'c1, c4, c5', 'c13, c3, c1', 'c7, c16, c8', 'c1, c4, c2'].map((text, place) => [text, 112 + place * 18, DIM])], [['found', 92, GREEN], ['3 of 3', 112, GREEN], ['3 of 3', 130, GREEN], ['3 of 3', 148, GREEN], ['3 of 3', 166, GREEN], ['2 of 3', 184, INK]],
      to(['c7', 'c1', 'c6'], 1.5), 10, 10, 0, 10, 1], 'with two probes ten chunks are measured for q1, and all three circled chunks are reached; q5 still misses one');
  const curve = drawn(endOf('curve'));
  assert.deepEqual([barsOf(curve), curve.rects.filter((rect) => rect.x === 408 && rect.color === TRACK).map((rect) => [rect.y, rect.w, rect.h]), curve.written.filter((entry) => entry.x === 658).map((entry) => [entry.text, entry.y, entry.color]), curve.written.filter((entry) => entry.x === 330 && entry.y > 200 && entry.y < 300).map((entry) => [entry.text, entry.y, entry.color]),
    results(curve).map((entry) => [entry.text, entry.color]).slice(1), results(drawn(beatOf('curve').start + 2.5)).length],
    [[[228, 144, RED], [246, fine(14 / 15 * 240), GREEN], [264, 240, DIM], [282, 240, DIM]], [0, 1, 2, 3].map((place) => [228 + place * 18, 240, 8]),
      [['0.60, 4.2 chunks measured', 236, RED], ['0.93, 8.0 chunks measured', 254, GREEN], ['1.00, 12.8 chunks measured', 272, DIM], ['1.00, 16.0 chunks measured', 290, DIM]], [['1 probe', 236, RED], ['2 probes', 254, GREEN], ['3 probes', 272, DIM], ['4 probes', 290, DIM]],
      [['with the rule: 2 probes reach the target of 0.90: a recall of 0.93, for 8.0 of 16 chunks measured', GREEN]], 1], 'the bar of two probes is the first that passes the line of the target');
  assert.ok(408 + 0.6 * 240 < 624 && 408 + 14 / 15 * 240 >= 624, 'one probe ends before the target, and two probes pass it');
  const moment = beatOf('curve').start + 0.4 + 0.65;
  const grown = scene(moment).bars;
  const growing = drawn(moment);
  assert.ok(grown > 0.3 && grown < 0.7 && barsOf(growing).length === 4 && barsOf(growing).slice(1).every(([, wide], place) => Math.abs(wide - fine([14 / 15, 1, 1][place] * 240 * grown)) < 0.002) && barsOf(growing)[0][1] === 144, 'on the way, the three new bars have the same part of their length, and the first one is full');
  assert.deepEqual([growing.written.filter((entry) => entry.x === 658).length, ringsOf(drawn(endOf('curve')), AMBER).length, drawn(endOf('curve')).written.filter((entry) => entry.color === AMBER).length], [1, 0, 0], 'a number stands only beside a bar that is full, and the practice variation waits for its own step');
  const first = beatOf('all').start + 2.4 + 0.3;
  assert.ok(scene(first).firstBar > 0.3 && scene(first).firstBar < 0.7 && Math.abs(barsOf(drawn(first))[0][1] - 144 * scene(first).firstBar) < 0.002, 'the bar of one probe grows too');
  assert.deepEqual([X_TABLE, TABLE_HEAD, TABLE_TOP, TABLE_GAP, X_EXACT, X_ONE, X_ONE_FOUND, X_RULE, X_RULE_FOUND, BARS_TOP, BARS_GAP, X_BAR, BAR_WIDE, BAR_HIGH, tableY(4), barY(3), X_EXACT + 13 * 6.3 * 1.1 < X_ONE, X_ONE + 13 * 6.3 * 1.1 < X_ONE_FOUND, X_RULE + 13 * 6.3 * 1.1 < X_RULE_FOUND, X_BAR + BAR_WIDE + 10 + 26 * 6.3 * 1.1 < W],
    [330, 92, 112, 18, 384, 494, 606, 668, 780, 232, 18, 408, 240, 8, 184, 286, true, true, true, true]);
});

test('the steps come in order: the cells, exact search, what shipped, the table, the rule, and the bars', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where = `at ${t.toFixed(2)}`;
    assert.ok(Number.isInteger(now.shippedRows) && now.shippedRows >= 0 && now.shippedRows <= 5 && Number.isInteger(now.ruleRows) && now.ruleRows >= 0 && now.ruleRows <= 5, where);
    if (now.exactOn > 0) assert.equal(now.plane, 1, where);
    if (now.shippedOn > 0) assert.equal(now.exactOn, 1, where);
    if (now.shippedRows > 0) assert.equal(now.shippedOn, 1, where);
    if (now.firstBar > 0) assert.equal(now.shippedRows, 5, where);
    if (now.shippedLine > 0) assert.equal(now.firstBar, 1, where);
    if (now.ruleOn > 0) assert.equal(now.shippedLine, 1, where);
    if (now.ruleRows > 0) assert.equal(now.ruleOn, 1, where);
    if (now.bars > 0) assert.equal(now.ruleRows, 5, where);
    if (now.ruleLine > 0) assert.equal(now.bars, 1, where);
    if (now.practiceMark > 0) assert.equal(now.ruleLine, 1, where);
    if (now.practiceLine > 0) assert.equal(now.practiceMark, 1, where);
  }
  // At every moment the picture agrees with itself: a dot for every chunk once the plane stands, thick lines of one
  // color only, a row of the table for every query that has come, and each mark only with its step.
  const query = spot(QUERY.q1);
  for (let t = 0; t <= timeline.duration; t += 0.1) {
    const picture = drawn(t);
    const now = scene(t);
    const where = `at ${t.toFixed(1)}`;
    assert.equal(inPlane(picture.discs).length, now.plane > 0 ? 16 : 0, where);
    const thick = [INK, RED, GREEN].map((color) => linesFrom(picture, query, color).length);
    assert.deepEqual(thick, now.ruleOn > 0 ? [0, 0, 3] : (now.shippedOn > 0 ? [0, 3, 0] : (now.exactOn > 0 ? [3, 0, 0] : [0, 0, 0])), where);
    assert.equal(linesFrom(picture, query, TRACK).length, now.ruleOn > 0 ? 10 : (now.shippedOn > 0 ? 5 : (now.exactOn > 0 ? 16 : 0)), where);
    assert.equal(ringsOf(picture, INK).length, now.exactOn > 0 ? 4 : 0, where);
    assert.deepEqual([Math.max(0, column(picture, 330).length - 1), Math.max(0, column(picture, 668).length - 1)], [now.shippedRows, now.ruleRows], where);
    assert.equal(barsOf(picture).length, (now.firstBar > 0 ? 1 : 0) + (now.bars > 0 ? 3 : 0), where);
    assert.deepEqual([ringsOf(picture, AMBER).length, inPlane(picture.lines).filter((line) => line.color === AMBER).length], now.practiceMark > 0 ? [1, 3] : [0, 0], where);
    assert.equal(results(picture).length, (now.shippedLine > 0 ? 1 : 0) + (now.ruleLine > 0 ? 1 : 0) + (now.practiceLine > 0 ? 1 : 0), where);
  }
  assert.deepEqual([results(drawn(endOf('rule'))).map((entry) => entry.color), results(drawn(endOf('curve'))).map((entry) => entry.color)], [[RED], [RED, GREEN]], 'the result as shipped comes before the result of the rule, and the practice variation waits for its own step');
});

test('the final scene holds the plane, the table, the bars, and the three results, and drawScene runs against a bare 2D context at sampled moments', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual([end.plane, end.exactOn, end.shippedOn, end.ruleOn, end.shippedRows, end.shippedLine, end.ruleRows, end.firstBar, end.bars, end.ruleLine, end.practiceMark, end.practiceLine], [1, 1, 1, 1, 5, 1, 5, 1, 1, 1, 1, 1]);
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    const values = [now.plane, now.exactOn, now.shippedOn, now.ruleOn, now.shippedRows, now.shippedLine, now.ruleRows, now.firstBar, now.bars, now.ruleLine, now.practiceMark, now.practiceLine];
    if (before) values.forEach((value, index) => assert.ok(value >= before[index] - 1e-9, `nothing is taken back at ${t}`));
    assert.ok(now.caption.length > 20);
    before = values;
  }
  const { ctx, calls, written } = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  written.length = 0;
  drawScene(ctx, scene(timeline.duration));
  for (const needs of ['fillRect', 'fillText', 'strokeRect', 'stroke', 'moveTo', 'lineTo', 'arc', 'fill']) assert.ok(calls.has(needs), needs);
  const texts = written.map((entry) => entry.text);
  for (const text of ['an approximate index: measure what it loses against exact search', 'a dot is a chunk at the place of its vector; a cross is a center; dotted lines are the borders of the cells',
    'as shipped, with 1 probe: 9 of 15 true neighbors found, a recall of 0.60, for 4.2 of 16 chunks measured', 'with the rule: 2 probes reach the target of 0.90: a recall of 0.93, for 8.0 of 16 chunks measured',
    'practice: a search goes on to further cells while it has under 3 chunks; with 1 probe the recall is then 0.73', 'a chunk', 'a true neighbor', 'returned with 1 probe', 'returned with the rule', 'practice: searched on']) assert.ok(texts.includes(text), text);
  assert.deepEqual(written.filter((entry) => entry.y > 376 && entry.y < 430).map((entry) => [entry.color, entry.x, entry.y]), [[RED, X_NOTE, 386], [GREEN, X_NOTE, 404], [AMBER, X_NOTE, 422]]);
  const last = drawn(timeline.duration);
  const asked = spot(QUERY.q4);
  assert.deepEqual([linesFrom(last, asked, AMBER), ringsOf(last, AMBER), last.written.filter((entry) => entry.color === AMBER && entry.y < 376).map((entry) => [entry.text, fine(entry.x), fine(entry.y)]), nearestAnother(QUERY.q4, data.chunks, 3)],
    [to(['c7', 'c16', 'c8'], 1.5), [[...asked.map(fine), 4, 2]], [['q4', fine(asked[0] + 8), fine(asked[1] + 13)], ['q4: its cell holds 2 chunks; searched on, it gets c7, c16, and c8', 330, 344]], ['c7', 'c16', 'c8']],
    'the practice variation: the query whose cell is too small reaches its three true neighbors');
  assert.deepEqual([last.discs.filter((disc) => disc.y > 430).map((disc) => [disc.x, disc.y, disc.r, disc.color]), last.circles.filter((ring) => ring.y > 430).map((ring) => [ring.x, ring.y, ring.r, ring.color]), last.lines.filter((line) => line.from[1] > 430).map((line) => [line.from, line.to, line.color, line.width]),
    last.written.filter((entry) => entry.y === 451).map((entry) => [entry.text, entry.x, entry.color])],
    [[[34, 447, 3, INK]], [[118, 447, 5.5, INK]], [[[248, 447], [266, 447], RED, 1.5], [[430, 447], [448, 447], GREEN, 1.5], [[618, 447], [636, 447], AMBER, 1.5]],
      [['a chunk', 44, DIM], ['a true neighbor', 130, DIM], ['returned with 1 probe', 274, DIM], ['returned with the rule', 456, DIM], ['practice: searched on', 644, DIM]]], 'the key');
  assert.equal(NOTE_PRACTICE, 344);
  const picture = (seconds) => { const out = drawn(seconds); return JSON.stringify([out.written, out.rects, out.boxes, out.discs, out.circles, out.lines]); };
  assert.equal(picture(timeline.duration), picture(timeline.duration + 60), 'the still picture is the frame the animation rests on');
});
