// The lesson animation must replay the real searches: its trace is compared
// with the fixture the Python suite derives from solution.py,
// practice_answer.py, and starter.py, its timeline must be a reading pace,
// and its scenes must stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, dist, cellsOf, exact, nearestCells, approximate, approximateFilled, recall, probesFor, two, one, listed, probesLong, several, planeX, planeY, tableY, barY, borders,
  X_NOTE, PLANE, GRID, X_TABLE, TABLE_HEAD, TABLE_TOP, TABLE_GAP, X_EXACT, X_ONE, X_ONE_FOUND, X_RULE, X_RULE_FOUND, BARS_TOP, BARS_GAP, X_BAR, BAR_WIDE, BAR_HIGH, NOTE_PRACTICE, W, H } from '../scenarios/measure-what-an-approximate-index-loses/visuals/approximateIndexModel.js';
import { DROP, CLOSE_IN, ease } from '../src/viz/lessonMotion.js';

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
  const written = [], rects = [], boxes = [], discs = [], circles = [], lines = [], strokes = [];
  const state = { globalAlpha: 1 };
  let points = [], arcs = [];
  const ctx = new Proxy({}, {
    get: (target, name) => (name === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(name));
      if (name === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle, alpha: state.globalAlpha, align: state.textAlign });
      if (name === 'fillRect' && state.fillStyle !== BG) rects.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.fillStyle });
      if (name === 'strokeRect') boxes.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.strokeStyle, width: state.lineWidth });
      if (name === 'rect') strokes.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.strokeStyle, alpha: state.globalAlpha, width: state.lineWidth });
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
  return { ctx, calls, written, rects, boxes, discs, circles, lines, strokes };
}
// The picture at rest, which a reader who asks for less motion sees, and the picture in motion.
const resting = (seconds, of = scene) => ({ ...of(seconds), motion: undefined });
const drawn = (seconds, of = scene) => { const out = recorder(); drawScene(out.ctx, resting(seconds, of)); return out; };
const moving = (seconds, of = scene) => { const out = recorder(); drawScene(out.ctx, of(seconds)); return out; };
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

// ------------------------------------------------------------------ motion
// A number to four places; two numbers that are the same but for the error of a float; a moment in a step; a progress within a billionth of its start or of
// its end is that start or that end; the step at t; how far a part of a step has come at t, at an even pace over `duration` seconds from `from` seconds into
// its step; and a ring of a step at t. A ring closes from CLOSE_IN px out in 0.3 seconds, holds, and fades in 0.4 seconds from 0.35 seconds after it came.
const four = (value) => (typeof value === 'number' ? Math.round(value * 1e4) / 1e4 : value);
const near = (first_, second_) => Math.abs(first_ - second_) < 1e-6;
const when = (kind, seconds) => beatOf(kind).start + seconds;
const snapped = (p) => (p > 1 - 1e-9 ? 1 : (p < 1e-9 ? 0 : p));
const stepAt = (line, t) => { const found = line.beats.findIndex((beat) => t < beat.start + beat.duration); return found < 0 ? line.beats.length - 1 : found; };
const comeAt = (line, t, kind, from, duration) => { const of = line.beats.findIndex((beat) => beat.kind === kind), now = stepAt(line, t); return now > of ? 1 : (now < of ? 0 : Math.max(0, Math.min(1, (t - line.beats[of].start - from) / duration))); };
const ringAt = (line, t, kind, start, [x, top, wide, high], color) => {
  const of = line.beats.findIndex((beat) => beat.kind === kind);
  if (stepAt(line, t) !== of) return [];
  const local = t - line.beats[of].start, close = snapped(Math.max(0, Math.min(1, (local - start) / 0.3))), gone = snapped(Math.max(0, Math.min(1, (local - (start + 0.35)) / 0.4)));
  const out = CLOSE_IN * (1 - ease(close));
  return close > 0 && gone < 1 ? [[x - out, top - out, wide + 2 * out, high + 2 * out, color, 1 - gone, 1.5]] : [];
};
// The picture in motion at t, worked out here from the picture at rest at t and from the trace. Every text rises DROP px into its place as it fades in, and
// the rows of the table come one after another, each fading in over its share of the time: the rows of one probe over 2.0 seconds from 0.4 seconds into the
// step of all the queries, and those of the rule over 1.6 seconds from 1.6 seconds into its step. The frame of the plane closes in from CLOSE_IN px out and
// its dots grow, with the ease of the plane; the lines of a search grow out of its query with the ease of the search, and the circle around each true
// neighbor (6.5 px at rest) closes in from CLOSE_IN px out with the ease of exact search; and the bars grow with the ease of their growth, where at rest
// they grow at an even pace. Rings close: red on the name of each true neighbor of the first query that one probe misses, 1.3 seconds into the step of the
// search as shipped, once that search has come; green on such a name, 1.3 seconds into the step of the rule, if the probes of the rule find it; and red on
// each count of one probe under k, 2.6 seconds into the step of all the queries, once every row has come. A ring stands 3 px around its text, at 6.3 px a
// character, from 11 px over its foot to 3 px under it.
function inMotion(c, t) {
  const now = c.of(t), still = drawn(t, c.of), rise = (p) => DROP * (1 - ease(p)), clamp = (value) => Math.max(0, Math.min(1, value));
  const { k, queries, chosen, centers } = c.trace, first = queries[0], asked = queries.find((query) => query.name === c.trace.practice.query), at = Object.fromEntries(c.given.chunks);
  const rows = queries.length * comeAt(c.line, t, 'all', 0.4, 2.0), ruled = queries.length * comeAt(c.line, t, 'rule', 1.6, 1.6);
  const texts = still.written.map((each) => {
    const place = queries.findIndex((query, index) => each.y === tableY(index)), alpha = place >= 0 && each.x >= X_TABLE ? clamp((each.x >= X_RULE ? ruled : rows) - place) : each.alpha;
    return [each.text, each.x, each.y + rise(alpha), each.color, alpha];
  });
  const rects = still.rects.map((each) => (each.x === X_BAR && each.h === BAR_HIGH && each.color !== TRACK
    ? [each.x, each.y, c.trace.recall[Math.round((each.y + BAR_HIGH / 2 - BARS_TOP) / BARS_GAP)].recall * BAR_WIDE * ease(each.y + BAR_HIGH / 2 === BARS_TOP ? now.firstBar : now.bars), each.h, each.color]
    : [each.x, each.y, each.w, each.h, each.color]));
  const out = CLOSE_IN * (1 - ease(now.plane));
  const boxes = still.boxes.map((each) => [each.x - out, each.y - out, each.w + 2 * out, each.h + 2 * out, each.color, each.width]);
  const discs = still.discs.map((each) => [each.x, each.y, each.y < 330 ? each.r * ease(now.plane) : each.r, each.color]);
  const circles = still.circles.map((each) => [each.x, each.y, each.r === 6.5 ? each.r + CLOSE_IN * (1 - ease(now.exactOn)) : each.r, each.color, each.width]);
  const [qx, qy] = spot(first.vector), [ax, ay] = spot(asked.vector);
  const search = ease(now.ruleOn > 0 ? now.ruleOn : (now.shippedOn > 0 ? now.shippedOn : now.exactOn)), mark = ease(now.practiceMark);
  const lines = still.lines.map((each) => {
    const [x, y] = each.from;
    const p = y < 330 && each.color === AMBER && near(x, ax) && near(y, ay) ? mark : (y < 330 && each.color !== DIM && each.color !== AMBER && near(x, qx) && near(y, qy) ? search : 1);
    return [x, y, p < 1 ? x + (each.to[0] - x) * p : each.to[0], p < 1 ? y + (each.to[1] - y) * p : each.to[1], each.color, each.width];
  });
  const textAt = (x, y) => still.written.find((each) => near(each.x, x) && near(each.y, y));
  const rings = [], add = (kind, start, x, y, color) => { const entry = textAt(x, y); if (entry) rings.push(...ringAt(c.line, t, kind, start, [entry.x - 3, entry.y - 11, 6.3 * entry.text.length + 6, 14], color)); };
  for (const name of first.exact.filter((each) => !first.byProbes[0].got.includes(each))) {
    const [x, y] = spot(at[name]);
    add('shipped', 1.3, x + 9, y + 4, RED);
    if (first.byProbes[Math.min(chosen, centers.length) - 1].got.includes(name)) add('rule', 1.3, x + 9, y + 4, GREEN);
  }
  queries.forEach((query, place) => { if (query.byProbes[0].hits < k) add('all', 2.6, X_ONE_FOUND, tableY(place), RED); });
  return [texts, rects, boxes, discs, circles, lines, rings].map((list) => list.map((entry) => entry.map(four)));
}
// What the figure draws, in the same form: every text, every box but the ground, the frame, every dot, every circle, every line, and every ring; and parts of it.
const formOf = (out) => [out.written.map((each) => [each.text, each.x, each.y, each.color, each.alpha]), out.rects.map((each) => [each.x, each.y, each.w, each.h, each.color]),
  out.boxes.map((each) => [each.x, each.y, each.w, each.h, each.color, each.width]), out.discs.map((each) => [each.x, each.y, each.r, each.color]), out.circles.map((each) => [each.x, each.y, each.r, each.color, each.width]),
  out.lines.map((each) => [...each.from, ...each.to, each.color, each.width]), out.strokes.map((each) => [each.x, each.y, each.w, each.h, each.color, each.alpha, each.width])].map((list) => list.map((entry) => entry.map(four)));
const seenIn = (c, t) => formOf(moving(t, c.of));
const sayAt = (picture, text) => picture.written.filter((entry) => entry.text === text).map((entry) => [entry.x, entry.y, entry.color, entry.alpha].map(four));
const closing = (picture) => picture.strokes.map((ring) => [ring.x, ring.y, ring.w, ring.h, ring.color, ring.alpha, ring.width].map(four));
const circlesIn = (picture) => inPlane(picture.circles).filter((ring) => ring.color === INK).map((ring) => [ring.x, ring.y, ring.r].map(four));
const [SHIPPED, RULE, PRACTICE] = ['as shipped, with 1 probe: 9 of 15 true neighbors found, a recall of 0.60, for 4.2 of 16 chunks measured', 'with the rule: 2 probes reach the target of 0.90: a recall of 0.93, for 8.0 of 16 chunks measured',
  'practice: a search goes on to further cells while it has under 3 chunks; with 1 probe the recall is then 0.73'];
// The lesson, and four other runs: the third query first, so that one probe misses two true neighbors of the first query and the rule finds both; the second
// query first, so that one probe misses none; a target of 0.50, so that the rule is one probe and finds nothing that one probe misses; and two neighbors
// for each of three queries, so that a count is under 2 and the rows are paced over three.
const otherRun = (changes) => { const given = { ...data, ...changes }, traced = buildTrace(given), line = buildTimeline(traced); return { given, trace: traced, line, of: (seconds) => sceneAt(line, traced, given, seconds) }; };
const LESSON = { given: data, trace, line: timeline, of: scene };
const OTHERS = { 'the third query first': otherRun({ queries: [data.queries[2], data.queries[0], data.queries[1], ...data.queries.slice(3)] }), 'the second query first': otherRun({ queries: [data.queries[1], data.queries[0], ...data.queries.slice(2)] }),
  'a target of 0.50': otherRun({ target: 0.5 }), 'two neighbors for each of three queries': otherRun({ k: 2, queries: data.queries.filter(([name]) => ['q1', 'q2', 'q4'].includes(name)) }) };
// What the other runs are: how many queries, how many neighbors, how many probes the rule takes, how many true neighbors of the first query one probe
// misses and how many of those the rule finds, and how many counts of one probe are under k; and fewer moments than the lesson and the other runs have with
// a ring, and with a text, a box, a dot, a circle, or a line in motion.
const FACTS = [[5, 3, 2, 2, 2, 4], [5, 3, 2, 0, 0, 4], [5, 3, 1, 1, 0, 4], [3, 2, 2, 1, 1, 2]], RINGED = 200, CHANGING = 1000;

test('in motion the frame of the plane closes in and its dots grow as it fades in; lines grow out of the query to every chunk, circles close in on its true neighbors, and the names rise in', () => {
  const coming = moving(0.55), searching = moving(when('exact', 0.68)), query = spot(QUERY.q1);
  assert.deepEqual([coming.boxes.map((box) => [box.x, box.y, box.w, box.h].map(four)), inPlane(coming.discs).slice(0, 2).map((disc) => [disc.x, disc.y, disc.r].map(four)), moving(0.85).boxes.map((box) => [box.x, box.w].map(four)), four(inPlane(moving(0.85).discs)[0].r)],
    [[[30.875, 66.875, 260.25, 260.25]], [[138.5, 244.5, 0.1875], [118.5, 312, 0.1875]], [[36.125, 249.75]], 2.8125]);
  assert.deepEqual([linesFrom(searching, query, INK), linesFrom(searching, query, TRACK).length, circlesIn(searching), sayAt(searching, 'q1'), sayAt(searching, 'c1')],
    [[[156.4, 193.89, 1.5], [149.65, 197.67, 1.5], [153.7, 186.6, 1.5]], 16, [[201, 209.5, 11.852], [138.5, 244.5, 11.852], [176, 142, 11.852], [151, 192, 4]], [[143, 203.136, INK, 0.3]], [[147.5, 255.636, INK, 0.3]]]);
});

test('in motion the lines of the search as shipped grow out of the query, and a red ring closes on the name of the true neighbor that it misses once it has come', () => {
  assert.deepEqual([linesFrom(moving(when('shipped', 0.68)), spot(QUERY.q1), RED), closing(moving(when('shipped', 1.25))), closing(moving(when('shipped', 1.39))), closing(moving(when('shipped', 1.95))), closing(moving(when('shipped', 2.1)))],
    [[[156.4, 193.89, 1.5], [153.7, 186.6, 1.5], [160.45, 191.19, 1.5]], [], [[139.148, 232.148, 29.304, 24.704, RED, 1, 1.5]], [[144.5, 237.5, 18.6, 14, RED, 0.25, 1.5]], []]);
});

test('in motion the rows of the table rise in one after another, the bar of one probe grows with its ease, red rings close on the counts under 3 once every row has come, and the result rises in', () => {
  const coming = moving(when('all', 1.32)), growing = moving(when('all', 2.58));
  assert.deepEqual([sayAt(coming, 'q2'), sayAt(coming, 'q3'), sayAt(coming, '1 of 3'), sayAt(coming, 'q4'), barsOf(growing), sayAt(growing, 'recall; target 0.90'), sayAt(growing, '1 probe'), sayAt(moving(when('all', 3.15)), SHIPPED)],
    [[[330, 130, INK, 1]], [[330, 155.136, INK, 0.3]], [[606, 155.136, RED, 0.3]], [], [[228, 15.552, RED]], [[624, 225.136, INK, 0.3]], [[494, 92, RED, 1], [330, 236.032, RED, 0.9]], [[28, 393.136, RED, 0.3]]]);
  assert.deepEqual([closing(moving(when('all', 2.55))), closing(moving(when('all', 2.69)))],
    [[], [112, 148, 166, 184].map((y) => [597.648, y - 16.352, 54.504, 24.704, RED, 1, 1.5])]);
});

test('in motion the lines of the search with the rule grow out of the query, a green ring closes on the name that it now finds, and the rows of the rule rise in one after another', () => {
  const rows = moving(when('rule', 2.5));
  assert.deepEqual([linesFrom(moving(when('rule', 0.68)), spot(QUERY.q1), GREEN), closing(moving(when('rule', 1.25))), closing(moving(when('rule', 1.39))), sayAt(rows, 'c13, c3, c1'), sayAt(rows, '3 of 3'), sayAt(rows, 'c1, c4, c2')],
    [[[156.4, 193.89, 1.5], [149.65, 197.67, 1.5], [153.7, 186.6, 1.5]], [], [[139.148, 232.148, 29.304, 24.704, GREEN, 1, 1.5]], [[384, 148, DIM, 1], [668, 148.2109, DIM, 0.8125]],
      [[780, 112, GREEN, 1], [606, 130, DIM, 1], [780, 130, GREEN, 1], [780, 148.2109, GREEN, 0.8125]], [[494, 184, DIM, 1]]]);
});

test('in motion the bars grow with their ease and their names rise in, the lines of the practice variation grow out of its query, and the results rise in', () => {
  const growing = moving(when('curve', 0.82)), practising = moving(when('practice', 0.68));
  assert.deepEqual([barsOf(growing), sayAt(growing, '2 probes'), sayAt(growing, '3 probes'), sayAt(moving(when('curve', 2.75)), RULE)],
    [[[228, 144, RED], [246, 24.192, GREEN], [264, 25.92, DIM], [282, 25.92, DIM]], [[668, 92, GREEN, 1], [330, 254.032, GREEN, 0.9]], [[330, 272.032, DIM, 0.9]], [[28, 411.136, GREEN, 0.3]]]);
  assert.deepEqual([linesFrom(practising, spot(QUERY.q4), AMBER), sayAt(practising, 'q4'), sayAt(practising, 'q4: its cell holds 2 chunks; searched on, it gets c7, c16, and c8'), sayAt(moving(when('practice', 1.55)), PRACTICE)],
    [[[218.84, 225.11, 1.5], [223.7, 228.89, 1.5], [222.89, 222.41, 1.5]], [[229, 247.136, AMBER, 0.3], [330, 166, INK, 1]], [[330, 351.136, AMBER, 0.3]], [[28, 429.136, AMBER, 0.3]]]);
});

test('in motion every text, box, dot, circle, line, and ring is where it is worked out here, every 0.02 s of the lesson and every 0.05 s of four other runs', () => {
  assert.deepEqual(Object.values(OTHERS).map((c) => {
    const first = c.trace.queries[0], missed = first.exact.filter((name) => !first.byProbes[0].got.includes(name));
    return [c.trace.queries.length, c.trace.k, c.trace.chosen, missed.length, missed.filter((name) => first.byProbes[c.trace.chosen - 1].got.includes(name)).length, c.trace.queries.filter((query) => query.byProbes[0].hits < c.trace.k).length];
  }), FACTS);
  let samples = 0, ringed = 0, changing = 0;
  for (const [name, c, every] of [['the lesson', LESSON, 0.02], ...Object.entries(OTHERS).map(([name_, run]) => [name_, run, 0.05])]) {
    for (let i = 0; i * every <= c.line.duration + 1e-9; i += 1) {
      const t = Math.min(i * every, c.line.duration), wanted = inMotion(c, t);
      assert.deepEqual(seenIn(c, t), wanted, `${name} at ${t}`);
      samples += 1;
      ringed += wanted[6].length > 0 ? 1 : 0;
      changing += JSON.stringify(wanted.slice(0, 6)) !== JSON.stringify(formOf(drawn(t, c.of)).slice(0, 6)) ? 1 : 0;
    }
  }
  assert.deepEqual([samples, ringed > RINGED, changing > CHANGING], [3983, true, true], `${samples} moments, ${ringed} with a ring, and ${changing} with a text, a box, a dot, a circle, or a line in motion`);
});

test('every step starts and ends on the picture at rest, for the lesson and for the other runs; and at rest a row stands in its place as it comes, the frame, the dots, the lines, and the circles stand at their size, the bars grow at an even pace, and no ring is drawn', () => {
  for (const c of [LESSON, ...Object.values(OTHERS)]) {
    for (const t of [...c.line.beats.flatMap((beat) => [beat.start, beat.start + beat.duration - 0.001]), c.line.duration]) {
      const now = moving(t, c.of), still = drawn(t, c.of);
      assert.deepEqual([now.written, now.rects, now.boxes, now.discs, now.circles, now.lines, now.strokes], [still.written, still.rects, still.boxes, still.discs, still.circles, still.lines, []], `at ${t}`);
    }
  }
  for (let i = 0; i * 0.05 <= timeline.duration; i += 1) assert.equal(drawn(i * 0.05).calls.has('rect'), false, `at ${i * 0.05}`);
  const rows = drawn(when('all', 1.32)), searching = drawn(when('exact', 0.68));
  assert.deepEqual([drawn(0.55).boxes.map((box) => [box.x, box.y, box.w, box.h]), inPlane(drawn(0.55).discs)[0].r, linesFrom(searching, spot(QUERY.q1), INK), circlesIn(searching).map(([, , r]) => r), sayAt(searching, 'q1'), sayAt(rows, 'q3'), sayAt(rows, '1 of 3'),
    barsOf(drawn(when('all', 2.58))), sayAt(drawn(when('rule', 2.5)), '3 of 3').slice(-1), barsOf(drawn(when('curve', 0.82))).map(([, wide]) => wide)],
    [[[36.5, 72.5, 249, 249]], 3, [[201, 209.5, 1.5], [138.5, 244.5, 1.5], [176, 142, 1.5]], [6.5, 6.5, 6.5, 4], [[143, 196, INK, 0.3]], [[330, 148, INK, 1]], [[606, 148, RED, 1]], [[228, 43.2, RED]], [[780, 148, GREEN, 1]], [144, 67.2, 72, 72]]);
});
