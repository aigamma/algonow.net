// The lesson animation must replay the real merge: its trace is compared with
// the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, matmul, apply, merge, adapterForward, W, H } from '../scenarios/merge-lora-adapter-into-base-weight/visuals/loraModel.js';
import { DROP, TOKEN, CELL_W, CELL_H, TOP_Y, LOW_Y, B_X, A_X, BA_X, W_X, DELTA_X, MERGED_X, COLOR, cellCenter, offsetOfA, servedFrom, servedTargets } from '../scenarios/merge-lora-adapter-into-base-weight/visuals/loraModel.js';
import { near, frame, momentsOf } from './helpers/lesson-motion.mjs';

const read = (relative) => JSON.parse(fs.readFileSync(new URL(relative, import.meta.url), 'utf8'));
const data = read('../scenarios/merge-lora-adapter-into-base-weight/python/fixtures/matrices.json');
const expected = read('../scenarios/merge-lora-adapter-into-base-weight/python/fixtures/expected-trace.json');
const trace = buildTrace(data);
const timeline = buildTimeline(trace, data);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual(matmul(data.B, data.A), [[0.5, 0, 0.5], [0, 0.5, -0.25], [-0.5, 1, -1]]);
  assert.deepEqual(merge(data.W, data.B, data.A, 4), [[2, 0, 3], [0, 2, -1.5], [2, 3, -2]]);
  assert.deepEqual(adapterForward(data.W, data.B, data.A, 4, data.x), [11, -0.5, 2]);
  assert.deepEqual(apply(merge(data.W, data.B, data.A, 4), data.x), [11, -0.5, 2]);
  assert.deepEqual(apply(merge(data.W, data.B, data.A, 2), data.x), [9, -0.75, 3.5], 'what shipped: a scale of one');
  assert.deepEqual(merge(data.W, [[0, 0], [0, 0], [0, 0]], data.A, 4), data.W, 'B all zeros changes nothing');
  assert.deepEqual(merge(merge(data.W, data.B, data.A, 4), data.B, data.A, -4), data.W, 'the adapter taken back out');
  assert.throws(() => matmul(data.B, [[1, 0]]), /cannot multiply 3x2 by 1x2/);
  assert.throws(() => merge(data.W, data.B.slice(0, 2), data.A, 4), /the adapter is 2x3 and the weight is 3x3/);
  assert.throws(() => apply(data.W, [1, 2]), /shorter/);
  assert.deepEqual(data.W, [[1, 0, 2], [0, 1, -1], [3, 1, 0]], 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about half a minute in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5.5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['intro', 'cell', 'cells', 'add', 'forward', 'shipped', 'counts', 'practice']);
});

test('captions state the measured numbers', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['A frozen 3 by 3 weight W and an adapter of rank 2: B is 3 by 2 and A is 2 by 3',
    'With alpha 4.0 and rank 2 the scale is 2.0',
    'The first cell of B A is row 1 of B times column 1 of A: 0.50 x 1.00 + 0.00 x 0.00 = 0.50',
    'The other 8 cells the same way, each one row of B times one column of A. The last row comes out as -0.50, 1.00, -1.00',
    'Scale B A by 2.0 and add it to W, cell by cell. The last row is 3.00 - 1.00, 1.00 + 2.00, 0.00 - 2.00: 2.00, 3.00, -2.00',
    'For x = 1.0, 2.0, 3.0, the adapter gave 11.0, -0.5, 2.0 during training. The merged weight gives 11.0, -0.5, 2.0',
    'What shipped added B A without the scale and gives 9.0, -0.75, 3.5. With a scale of 2.0, leaving it out applies half of the adapter',
    'At 4096 by 4096 and rank 8 the adapter trains 65536 numbers and the weight has 16777216; at 3 by 3 it trains 12 against 9',
    'Practice variation: take the adapter back out, merged - 2.0 B A']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('the product is written one cell at a time in reading order, with the right row and column lit', () => {
  const first = beatOf('cell');
  const early = scene(first.start + 1);
  assert.deepEqual([early.filled, early.focus], [0, { row: 0, column: 0 }], 'the first cell is worked before it is written');
  assert.equal(scene(first.start + first.duration - 0.01).filled, 1);
  const rest = beatOf('cells');
  let previous = 1;
  const lit = [];
  for (let t = rest.start; t < rest.start + rest.duration; t += 0.05) {
    const at = scene(t);
    assert.ok(at.filled >= previous && at.filled - previous <= 1, `one more cell at a time (${t})`);
    previous = at.filled;
    assert.equal(at.rows, 0, 'the merged weight waits for the whole product');
    if (at.focus) {
      const cell = at.focus.row * 3 + at.focus.column;
      assert.equal(cell, at.filled - 1, 'the lit row and column belong to the cell just written');
      if (lit[lit.length - 1] !== cell) lit.push(cell);
    }
  }
  assert.equal(previous, 9);
  assert.deepEqual(lit, [1, 2, 3, 4, 5, 6, 7, 8]);
  assert.equal(scene(rest.start + rest.duration - 0.01).focus, null, 'nothing is lit once the product is complete');
});

test('the merged weight is written a row at a time, then the outputs appear in order', () => {
  const add = beatOf('add');
  assert.equal(scene(add.start + 0.2).rows, 0);
  let previous = 0;
  for (let t = add.start; t < add.start + add.duration; t += 0.05) {
    const at = scene(t);
    assert.ok(at.rows >= previous && at.rows - previous <= 1);
    previous = at.rows;
    assert.equal(at.filled, 9);
    assert.deepEqual([at.trained, at.served, at.shipped], [0, 0, 0]);
  }
  assert.equal(previous, 3);
  const forward = beatOf('forward');
  const middle = scene(forward.start + 1.2);
  assert.deepEqual([middle.trained, middle.served], [1, 0], 'the adapter first, then the merged weight');
  assert.equal(scene(forward.start + forward.duration - 0.01).served, 1);
  assert.equal(scene(forward.start + forward.duration - 0.01).shipped, 0);
  const shipped = beatOf('shipped');
  assert.equal(scene(shipped.start + shipped.duration - 0.01).shipped, 1);
  assert.equal(scene(shipped.start + shipped.duration - 0.01).counts, 0);
});

test('the final scene holds every cell, every output line, and the practice line', () => {
  assert.equal(scene(beatOf('practice').start).practice, 0);
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual([end.filled, end.rows, end.focus], [9, 3, null]);
  assert.deepEqual([end.fade, end.lower, end.trained, end.served, end.shipped, end.counts, end.practice], [1, 1, 1, 1, 1, 1, 1]);
  assert.deepEqual(end.trace, expected);
  assert.deepEqual(end.trace.practice.recovered, data.W);
});

test('every sampled moment is consistent: values in range, nothing shown before its turn', () => {
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const at = scene(t);
    assert.ok(at.caption.length > 20, `caption at ${t}`);
    assert.ok(at.filled >= 0 && at.filled <= 9 && at.rows >= 0 && at.rows <= 3);
    for (const value of [at.fade, at.lower, at.trained, at.served, at.shipped, at.counts, at.practice]) assert.ok(value >= 0 && value <= 1);
    if (at.rows > 0) assert.equal(at.filled, 9);
    if (at.served > 0) assert.equal(at.trained, 1);
    if (at.shipped > 0) assert.equal(at.served, 1);
    if (at.lower === 0) assert.equal(at.rows, 0);
    if (at.focus) assert.ok(at.focus.row >= 0 && at.focus.row < 3 && at.focus.column >= 0 && at.focus.column < 3);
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

// ---------------------------------------------------------------- motion

const drawnAt = (seconds) => frame(W, H, scene, drawScene, seconds);
const f2 = (x) => x.toFixed(2);
const py = (x) => (Number.isInteger(x) ? x.toFixed(1) : String(x));
const pyList = (values) => values.map(py).join(', ');
const middleOf = (rect) => [rect.x + rect.w / 2, rect.y + rect.h / 2];
const tokensIn = (drawn, color) => drawn.rects.filter((rect) => rect.w === TOKEN && rect.h === TOKEN && rect.color === color);
const onSegment = ([x, y], [fx, fy], [tx, ty]) => {
  const p = Math.abs(tx - fx) > 1e-9 ? (x - fx) / (tx - fx) : (y - fy) / (ty - fy);
  return p >= -1e-9 && p <= 1 + 1e-9 && near(x, fx + (tx - fx) * p, 1e-6) && near(y, fy + (ty - fy) * p, 1e-6);
};
const numberAt = (drawn, value, x, y, i, j) => drawn.texts.some((entry) => entry.text === f2(value) && entry.alpha > 0 && near(entry.x, x + j * CELL_W + CELL_W / 2) && near(entry.y, y + i * CELL_H + 18));
const lights = (drawn) => ({
  blue: drawn.rects.filter((rect) => rect.color === COLOR.blue && near(rect.h, CELL_H)),
  amber: drawn.rects.filter((rect) => rect.color === COLOR.amber && near(rect.w, CELL_W)),
});

test('the grids drop in one after another, carrying their numbers: B, then A, then the empty B A', () => {
  const grids = [
    { name: 'B', x: B_X, y: TOP_Y, matrix: data.B },
    { name: 'A', x: A_X, y: TOP_Y + offsetOfA(data), matrix: data.A },
    { name: 'B A', x: BA_X, y: TOP_Y, matrix: null },
  ];
  const seen = grids.map(() => []);
  for (const t of momentsOf(timeline, 'intro', 0.02)) {
    const drawn = drawnAt(t);
    grids.forEach((grid, g) => {
      const corner = drawn.strokes.find((stroke) => near(stroke.x, grid.x + 0.5) && stroke.alpha > 0 && stroke.y < grid.y + 1 && stroke.y > grid.y - DROP - 1);
      if (!corner) return;
      assert.ok(corner.y <= grid.y + 0.5 + 1e-9 && corner.y >= grid.y + 0.5 - DROP - 1e-9, `${grid.name} drops from just above its place`);
      if (grid.matrix) grid.matrix.forEach((row, i) => row.forEach((value, j) => assert.ok(numberAt(drawn, value, grid.x, corner.y - 0.5, i, j), `${grid.name} carries its numbers`)));
      else assert.ok(!trace.product.flat().some((value, index) => numberAt(drawn, value, grid.x, corner.y - 0.5, Math.floor(index / 3), index % 3)), 'B A is still empty');
      seen[g].push([t, corner.y]);
    });
  }
  seen.forEach((heights, g) => {
    heights.forEach(([, y], step) => step === 0 || assert.ok(y >= heights[step - 1][1] - 1e-9, `${grids[g].name} only goes down`));
    assert.ok(new Set(heights.map(([, y]) => y.toFixed(2))).size >= 5 && near(heights[heights.length - 1][1], grids[g].y + 0.5), `${grids[g].name} is seen dropping, and rests`);
    if (g > 0) assert.ok(heights[0][0] > seen[g - 1][0][0], 'one grid after another');
  });
});

test('for the first cell the row of B and the column of A light up from their starts, a token from each of their numbers travels to the cell, and then it is written', () => {
  const offsetA = offsetOfA(data);
  const to = cellCenter(BA_X, TOP_Y, 0, 0);
  const widths = [];
  const heights = [];
  const seen = new Set();
  let written = false;
  for (const t of momentsOf(timeline, 'cell', 0.02)) {
    const drawn = drawnAt(t);
    const { blue, amber } = lights(drawn);
    assert.equal(blue.length, amber.length, 'the row and the column light up together');
    if (blue.length) {
      assert.equal(blue.length, 1);
      assert.ok(near(blue[0].x, B_X) && near(blue[0].y, TOP_Y) && near(amber[0].x, A_X) && near(amber[0].y, TOP_Y + offsetA), 'row 1 of B and column 1 of A');
      widths.push(blue[0].w);
      heights.push(amber[0].h);
    }
    const tokens = [...tokensIn(drawn, COLOR.blue), ...tokensIn(drawn, COLOR.amber)];
    assert.ok(tokens.length === 0 || tokens.length === 2 * data.A.length, 'one token from each number of the row and of the column, all together');
    for (const token of tokens) {
      const starts = data.A.map((unused, k) => (token.color === COLOR.blue ? cellCenter(B_X, TOP_Y, 0, k) : cellCenter(A_X, TOP_Y + offsetA, k, 0)));
      assert.ok(starts.some((start) => onSegment(middleOf(token), start, to)), `a token goes from its number to the first cell, at ${t.toFixed(2)}`);
      seen.add(`${token.color}:${token.x.toFixed(2)}`);
    }
    if (numberAt(drawn, trace.product[0][0], BA_X, TOP_Y, 0, 0)) {
      assert.equal(tokens.length, 0, 'the cell is written once its tokens have arrived');
      assert.ok(seen.size >= 4 * 5, 'after its tokens were seen on their way');
      written = true;
    }
  }
  for (const [values, full] of [[widths, data.B[0].length * CELL_W], [heights, data.A.length * CELL_H]]) {
    values.forEach((value, step) => step === 0 || assert.ok(value >= values[step - 1] - 1e-9, 'the light only grows'));
    assert.ok(new Set(values.map((value) => value.toFixed(1))).size >= 5 && near(values[values.length - 1], full), 'it is seen growing to the whole row or column');
  }
  assert.ok(written);
});

test('each later cell: the light slides from the cell before, a token from each number of its row and column travels to it, and it is written as they arrive', () => {
  const columns = trace.product[0].length;
  const offsetA = offsetOfA(data);
  let lastRow = 0;
  const fractional = new Set();
  const sentTo = [];
  for (const t of momentsOf(timeline, 'cells', 0.02)) {
    const drawn = drawnAt(t);
    const written = trace.product.flatMap((row, i) => row.map((value, j) => numberAt(drawn, value, BA_X, TOP_Y, i, j)));
    const count = written.filter(Boolean).length;
    assert.deepEqual(written, written.map((unused, index) => index < count), `the cells are written in reading order, at ${t.toFixed(2)}`);
    const { blue, amber } = lights(drawn);
    assert.equal(blue.length, amber.length, 'the row and the column are lit together');
    let light = null;
    if (blue.length) {
      assert.equal(blue.length, 1);
      assert.ok(near(blue[0].x, B_X) && near(blue[0].w, data.B[0].length * CELL_W) && near(amber[0].y, TOP_Y + offsetA) && near(amber[0].h, data.A.length * CELL_H), 'a whole row of B and a whole column of A');
      light = { row: (blue[0].y - TOP_Y) / CELL_H, column: (amber[0].x - A_X) / CELL_W };
      assert.ok(light.row >= lastRow - 1e-9 && light.row <= trace.product.length - 1 + 1e-9, 'the blue row only steps down');
      assert.ok(light.column >= -1e-9 && light.column <= columns - 1 + 1e-9);
      lastRow = light.row;
      if (!near(light.row, Math.round(light.row)) || !near(light.column, Math.round(light.column))) fractional.add(`${light.row.toFixed(3)}:${light.column.toFixed(3)}`);
    }
    const tokens = [...tokensIn(drawn, COLOR.blue), ...tokensIn(drawn, COLOR.amber)];
    if (!tokens.length) continue;
    assert.equal(tokens.length, 2 * data.A.length, 'one token from each number of the row and of the column');
    const cell = count;
    const i = Math.floor(cell / columns);
    const j = cell % columns;
    assert.ok(light && near(light.row, i) && near(light.column, j), `the tokens leave once the light stands on cell ${cell + 1}`);
    const to = cellCenter(BA_X, TOP_Y, i, j);
    for (const token of tokens) {
      const starts = data.A.map((unused, k) => (token.color === COLOR.blue ? cellCenter(B_X, TOP_Y, i, k) : cellCenter(A_X, TOP_Y + offsetA, k, j)));
      assert.ok(starts.some((start) => onSegment(middleOf(token), start, to)), `a token goes from the row and column of cell ${cell + 1} to it, at ${t.toFixed(2)}`);
    }
    if (sentTo[sentTo.length - 1] !== cell) sentTo.push(cell);
  }
  assert.deepEqual(sentTo, [1, 2, 3, 4, 5, 6, 7, 8], 'every later cell gets its tokens, in reading order');
  assert.ok(fractional.size >= 16, `the light is seen sliding (${fractional.size} positions between cells)`);
});

test('a copy of B A comes down and is scaled as it lands; then a token from each number of W and of the scaled product travels across into each row of the merged weight', () => {
  const columns = trace.merged[0].length;
  const places = [];
  const rowsSent = [];
  for (const t of momentsOf(timeline, 'add', 0.02)) {
    const drawn = drawnAt(t);
    const corner = drawn.strokes.find((stroke) => stroke.alpha > 0 && onSegment([stroke.x - 0.5, stroke.y - 0.5], [BA_X, TOP_Y], [DELTA_X, LOW_Y])
      && !near(stroke.x - 0.5, BA_X) && !near(stroke.x - 0.5, DELTA_X));
    if (corner) {
      const x = corner.x - 0.5;
      const y = corner.y - 0.5;
      trace.product.forEach((row, i) => row.forEach((value, j) => assert.ok(numberAt(drawn, value, x, y, i, j), 'on its way the copy carries the numbers of B A')));
      if (places.length) assert.ok(x <= places[places.length - 1] + 1e-9, 'the copy only goes on');
      places.push(x);
    }
    const landed = trace.delta.every((row, i) => row.every((value, j) => numberAt(drawn, value, DELTA_X, LOW_Y, i, j)));
    if (landed) assert.ok(!corner, 'scaled once it has landed');
    const merged = trace.merged.map((row, i) => row.every((value, j) => numberAt(drawn, value, MERGED_X, LOW_Y, i, j)));
    const rows = merged.filter(Boolean).length;
    assert.deepEqual(merged, merged.map((unused, index) => index < rows), 'the merged weight is written a row at a time, in order');
    const tokens = tokensIn(drawn, COLOR.green).map(middleOf);
    if (!tokens.length) continue;
    assert.ok(landed, 'the rows are added once the scaled product has landed');
    assert.equal(tokens.length, 2 * columns, 'a token from each number of the row of W and of the scaled product');
    const i = Math.round((tokens[0][1] - LOW_Y - CELL_H / 2) / CELL_H);
    assert.equal(i, rows, 'the tokens go to the next row to be written');
    assert.ok(tokens.every(([, y]) => near(y, LOW_Y + i * CELL_H + CELL_H / 2, 1e-6)), 'all on the line of their row');
    const xs = tokens.map(([x]) => x).sort((a, b) => a - b);
    const fromW = cellCenter(W_X, LOW_Y, i, 0)[0];
    const p = (xs[0] - fromW) / (cellCenter(MERGED_X, LOW_Y, i, 0)[0] - fromW);
    assert.ok(p > 0 && p < 1);
    const expected = [];
    for (let j = 0; j < columns; j += 1) {
      for (const x0 of [W_X, DELTA_X]) {
        const from = cellCenter(x0, LOW_Y, i, j)[0];
        expected.push(from + (cellCenter(MERGED_X, LOW_Y, i, j)[0] - from) * p);
      }
    }
    expected.sort((a, b) => a - b);
    xs.forEach((x, index) => assert.ok(near(x, expected[index], 1e-6), `each token of row ${i + 1} on its way from its number to the cell it adds into, at ${t.toFixed(2)}`));
    if (rowsSent[rowsSent.length - 1] !== i) rowsSent.push(i);
  }
  assert.ok(new Set(places.map((x) => x.toFixed(1))).size >= 5, 'the copy is seen coming down');
  assert.deepEqual(rowsSent, [0, 1, 2]);
});

test('the output of the adapter drops in; then a token from each row of the merged weight travels to its number in the output of the merged weight, which is written once they arrive', () => {
  const targets = servedTargets(trace);
  const trainedAt = [];
  const seen = new Set();
  let served = false;
  for (const t of momentsOf(timeline, 'forward', 0.02)) {
    const drawn = drawnAt(t);
    const trained = drawn.texts.find((entry) => entry.text === pyList(trace.trained) && entry.color === COLOR.ink && entry.alpha > 0);
    if (trained) {
      assert.ok(trained.y <= TOP_Y + 37 + 1e-9 && trained.y >= TOP_Y + 37 - DROP - 1e-9, 'the output of the adapter drops into its place');
      if (trainedAt.length) assert.ok(trained.y >= trainedAt[trainedAt.length - 1] - 1e-9);
      trainedAt.push(trained.y);
    }
    const tokens = tokensIn(drawn, COLOR.green);
    assert.ok(tokens.length === 0 || tokens.length === trace.served.length, 'one token from each row');
    const owners = tokens.map((token) => targets.findIndex((to, i) => onSegment(middleOf(token), servedFrom(trace, i), to)));
    owners.forEach((owner) => assert.ok(owner >= 0, `each token goes from its row of the merged weight to its number, at ${t.toFixed(2)}`));
    assert.equal(new Set(owners).size, owners.length);
    if (tokens.length) assert.ok(trainedAt.length && near(trainedAt[trainedAt.length - 1], TOP_Y + 37), 'after the output of the adapter');
    tokens.forEach((token) => seen.add(token.y.toFixed(2)));
    const line = drawn.texts.find((entry) => entry.text === pyList(trace.served) && entry.color === COLOR.green && entry.alpha > 0);
    if (line) {
      assert.equal(tokens.length, 0, 'the output of the merged weight is written once its tokens arrive');
      assert.ok(line.y <= TOP_Y + 81 + 1e-9 && line.y >= TOP_Y + 81 - DROP - 1e-9);
      served = true;
    }
  }
  assert.ok(new Set(trainedAt.map((y) => y.toFixed(2))).size >= 5 && near(trainedAt[trainedAt.length - 1], TOP_Y + 37));
  assert.ok(seen.size >= 5 * trace.served.length / 3 && served, 'the tokens are seen on their way');
});

test('the line of what shipped, the two facts and the practice line drop into their places and rest', () => {
  for (const [kind, find, rest] of [
    ['shipped', (entry) => entry.text === pyList(trace.shipped) && entry.color === COLOR.red, TOP_Y + 125],
    ['counts', (entry) => entry.text === 'the merged weight is W', LOW_Y + 23],
    ['counts', (entry) => entry.text === `${trace.counts.realAdapter} of ${trace.counts.realWeight}`, LOW_Y + 67],
    ['practice', (entry) => entry.text.startsWith('practice: merged'), 418],
  ]) {
    const heights = [];
    for (const t of momentsOf(timeline, kind, 0.02)) {
      const entry = drawnAt(t).texts.find((item) => find(item) && item.alpha > 0);
      if (!entry) continue;
      assert.ok(entry.y <= rest + 1e-9 && entry.y >= rest - DROP - 1e-9, `${kind}: from just above its place`);
      if (heights.length) assert.ok(entry.y >= heights[heights.length - 1] - 1e-9, `${kind}: only down`);
      heights.push(entry.y);
    }
    assert.ok(new Set(heights.map((y) => y.toFixed(2))).size >= 5 && near(heights[heights.length - 1], rest), `${kind}: seen dropping, and rests`);
  }
});
// ------------------------------------------------------------------ further inputs
// After each rest the figure merges two further adapters, each traced by the Python solution in alternate-traces.json:
// one of rank 1 on a 3 by 3 weight with alpha 4.0, so the scale is 4.0 and the merge that shipped applies a quarter of
// the adapter; then one of rank 2 on a weight of two outputs and three inputs with alpha 1.0, so the scale is 0.5 and
// the merge that shipped applies twice the adapter. Each must replay its stored trace; its captions must say what its
// matrices give; its grids, light, tokens, copy, rows and lines must move as the lesson's do, at its own places; and
// every text must stay on the canvas and apart from the others.
import { refuse, EM, PANEL_X } from '../scenarios/merge-lora-adapter-into-base-weight/visuals/loraModel.js';

const alternateTraces = read('../scenarios/merge-lora-adapter-into-base-weight/python/fixtures/alternate-traces.json');
// A further input the model refuses fails the further tests one by one and leaves the lesson's own to run.
const runOf = (input, label, stored) => {
  try {
    const own = buildTrace(input);
    return { label, data: input, stored, trace: own, timeline: buildTimeline(own, input) };
  } catch (error) {
    return { label, data: input, stored, error, trace: { product: [[0]], merged: [[0]], delta: [[0]], served: [], trained: [], shipped: [], x: [] }, timeline: { beats: [], markers: [], duration: 0 } };
  }
};
const alternates = read('../scenarios/merge-lora-adapter-into-base-weight/python/fixtures/alternate-inputs.json')
  .map((input, index) => runOf(input, `input ${index + 2}`, alternateTraces[index]));
const lessonRun = { label: 'the lesson', data, stored: expected, trace, timeline };
const sceneFor = (run, seconds) => sceneAt(run.timeline, run.trace, run.data, seconds);
const drawnFor = (run, seconds) => frame(W, H, (at) => sceneFor(run, at), drawScene, seconds);
const beatIn = (run, kind) => run.timeline.beats.find((beat) => beat.kind === kind);
const shapeOf = (matrix) => [matrix.length, matrix[0].length];
const captionsOf = (input) => buildTimeline(buildTrace(input), input).beats.map((beat) => beat.caption);
// The captions an input's matrices give, written again from the matrices alone, without the model's trace or timeline:
// the products by columns of A, the adapter's output computed apart from the merged weight's, and what each step says.
const captionsFrom = (input) => {
  const two = (value) => value.toFixed(2);
  const asPython = (value) => (Number.isInteger(value) ? value.toFixed(1) : String(value));
  const listed = (values) => values.map(asPython).join(', ');
  const { W: weight, A: a, B: b, alpha, x } = input;
  const rank = a.length;
  const scale = alpha / rank;
  const [rows, columns] = shapeOf(weight);
  const columnsOfA = a[0].map((unused, j) => a.map((row) => row[j]));
  const product = b.map((row) => columnsOfA.map((column) => column.reduce((sum, value, k) => sum + row[k] * value, 0)));
  const times = (matrix, vector) => matrix.map((row) => row.reduce((sum, value, k) => sum + value * vector[k], 0));
  const merged = weight.map((row, i) => row.map((value, j) => value + scale * product[i][j]));
  const fromAdapter = times(weight, x).map((value, i) => value + scale * times(b, times(a, x))[i]);
  const shipped = times(weight.map((row, i) => row.map((value, j) => value + product[i][j])), x);
  const shape = (matrix) => `${matrix.length} by ${matrix[0].length}`;
  const part = { 0.5: 'twice', 2: 'half of', 4: 'a quarter of' }[scale];
  const last = rows - 1;
  return [
    `A frozen ${shape(weight)} weight W and an adapter of rank ${rank}: B is ${shape(b)} and A is ${shape(a)}. Training computes W x + (alpha / r) B (A x). With alpha ${asPython(alpha)} and rank ${rank} the scale is ${asPython(scale)}.`,
    `The first cell of B A is row 1 of B times column 1 of A: ${columnsOfA[0].map((value, k) => `${two(b[0][k])} x ${two(value)}`).join(' + ')} = ${two(product[0][0])}.`,
    `The other ${rows * columns - 1} cells the same way, each one row of B times one column of A. The last row comes out as ${product[last].map(two).join(', ')}.`,
    `Scale B A by ${asPython(scale)} and add it to W, cell by cell. The last row is ${weight[last].map((value, j) => `${two(value)} ${scale * product[last][j] < 0 ? '-' : '+'} ${two(Math.abs(scale * product[last][j]))}`).join(', ')}: ${merged[last].map(two).join(', ')}. The result is a new matrix, and W is untouched.`,
    `For x = ${listed(x)}, the adapter gave ${listed(fromAdapter)} during training. The merged weight gives ${listed(times(merged, x))}: the same outputs, with no adapter left to run.`,
    `What shipped added B A without the scale and gives ${listed(shipped)}. With a scale of ${asPython(scale)}, leaving it out applies ${part} the adapter, so the served model is not the one that was evaluated.`,
    `An adapter whose B is all zeros changes nothing, which is how training starts. At 4096 by 4096 and rank 8 the adapter trains 65536 numbers and the weight has 16777216; at ${shape(weight)} it trains ${rank * (rows + columns)} against ${rows * columns}.`,
    `Practice variation: take the adapter back out, merged - ${asPython(scale)} B A, so another adapter can be merged in its place. On these numbers W comes back exactly.`,
  ];
};
const refusal = (input) => { try { buildTrace(input); return null; } catch (error) { return error.message; } };
const throws = (input, why, what) => assert.equal(refusal(input), `this input cannot be drawn truthfully: ${why}`, what);
const fits = (input, what) => assert.equal(refusal(input), null, what);
const edit = (input, change) => { const out = structuredClone(input); change(out); return out; };
const tracedRefusal = (input, change) => {
  const edited = structuredClone(buildTrace(input));
  change(edited);
  try { refuse(edited, input); return null; } catch (error) { return error.message; }
};
const slim = (input) => { input.W = input.W.map((row) => row.slice(0, 2)); input.A = input.A.map((row) => row.slice(0, 2)); input.x = input.x.slice(0, 2); };
// Every caption of every input, the lesson's first, as the figure states them.
const CAPTIONS = [
  [
    "A frozen 3 by 3 weight W and an adapter of rank 2: B is 3 by 2 and A is 2 by 3. Training computes W x + (alpha / r) B (A x). With alpha 4.0 and rank 2 the scale is 2.0.",
    "The first cell of B A is row 1 of B times column 1 of A: 0.50 x 1.00 + 0.00 x 0.00 = 0.50.",
    "The other 8 cells the same way, each one row of B times one column of A. The last row comes out as -0.50, 1.00, -1.00.",
    "Scale B A by 2.0 and add it to W, cell by cell. The last row is 3.00 - 1.00, 1.00 + 2.00, 0.00 - 2.00: 2.00, 3.00, -2.00. The result is a new matrix, and W is untouched.",
    "For x = 1.0, 2.0, 3.0, the adapter gave 11.0, -0.5, 2.0 during training. The merged weight gives 11.0, -0.5, 2.0: the same outputs, with no adapter left to run.",
    "What shipped added B A without the scale and gives 9.0, -0.75, 3.5. With a scale of 2.0, leaving it out applies half of the adapter, so the served model is not the one that was evaluated.",
    "An adapter whose B is all zeros changes nothing, which is how training starts. At 4096 by 4096 and rank 8 the adapter trains 65536 numbers and the weight has 16777216; at 3 by 3 it trains 12 against 9.",
    "Practice variation: take the adapter back out, merged - 2.0 B A, so another adapter can be merged in its place. On these numbers W comes back exactly."],
  [
    "A frozen 3 by 3 weight W and an adapter of rank 1: B is 3 by 1 and A is 1 by 3. Training computes W x + (alpha / r) B (A x). With alpha 4.0 and rank 1 the scale is 4.0.",
    "The first cell of B A is row 1 of B times column 1 of A: 0.25 x 1.00 = 0.25.",
    "The other 8 cells the same way, each one row of B times one column of A. The last row comes out as 0.50, 1.00, -0.50.",
    "Scale B A by 4.0 and add it to W, cell by cell. The last row is 1.00 + 2.00, 0.00 + 4.00, -2.00 - 2.00: 3.00, 4.00, -4.00. The result is a new matrix, and W is untouched.",
    "For x = 2.0, 1.0, -1.0, the adapter gave 8.0, -10.0, 14.0 during training. The merged weight gives 8.0, -10.0, 14.0: the same outputs, with no adapter left to run.",
    "What shipped added B A without the scale and gives 4.25, -2.5, 6.5. With a scale of 4.0, leaving it out applies a quarter of the adapter, so the served model is not the one that was evaluated.",
    "An adapter whose B is all zeros changes nothing, which is how training starts. At 4096 by 4096 and rank 8 the adapter trains 65536 numbers and the weight has 16777216; at 3 by 3 it trains 6 against 9.",
    "Practice variation: take the adapter back out, merged - 4.0 B A, so another adapter can be merged in its place. On these numbers W comes back exactly."],
  [
    "A frozen 2 by 3 weight W and an adapter of rank 2: B is 2 by 2 and A is 2 by 3. Training computes W x + (alpha / r) B (A x). With alpha 1.0 and rank 2 the scale is 0.5.",
    "The first cell of B A is row 1 of B times column 1 of A: 1.00 x 1.00 + 0.50 x 0.00 = 1.00.",
    "The other 5 cells the same way, each one row of B times one column of A. The last row comes out as 0.00, -2.00, -2.00.",
    "Scale B A by 0.5 and add it to W, cell by cell. The last row is -1.00 + 0.00, 0.00 - 1.00, 3.00 - 1.00: -1.00, -1.00, 2.00. The result is a new matrix, and W is untouched.",
    "For x = 1.0, -1.0, 2.0, the adapter gave -0.5, 4.0 during training. The merged weight gives -0.5, 4.0: the same outputs, with no adapter left to run.",
    "What shipped added B A without the scale and gives 0.0, 3.0. With a scale of 0.5, leaving it out applies twice the adapter, so the served model is not the one that was evaluated.",
    "An adapter whose B is all zeros changes nothing, which is how training starts. At 4096 by 4096 and rank 8 the adapter trains 65536 numbers and the weight has 16777216; at 2 by 3 it trains 10 against 6.",
    "Practice variation: take the adapter back out, merged - 0.5 B A, so another adapter can be merged in its place. On these numbers W comes back exactly."],
];
// The lesson's own captions as published before the further inputs.
const PUBLISHED = [
    "A frozen 3 by 3 weight W and an adapter of rank 2: B is 3 by 2 and A is 2 by 3. Training computes W x + (alpha / r) B (A x). With alpha 4.0 and rank 2 the scale is 2.0.",
    "The first cell of B A is row 1 of B times column 1 of A: 0.50 x 1.00 + 0.00 x 0.00 = 0.50.",
    "The other 8 cells the same way, each one row of B times one column of A. The last row comes out as -0.50, 1.00, -1.00.",
    "Scale B A by 2.0 and add it to W, cell by cell. The last row is 3.00 - 1.00, 1.00 + 2.00, 0.00 - 2.00: 2.00, 3.00, -2.00. The result is a new matrix, and W is untouched.",
    "For x = 1.0, 2.0, 3.0, the adapter gave 11.0, -0.5, 2.0 during training. The merged weight gives 11.0, -0.5, 2.0: the same outputs, with no adapter left to run.",
    "What shipped added B A without the scale and gives 9.0, -0.75, 3.5. With a scale of 2.0, leaving it out applies half of the adapter, so the served model is not the one that was evaluated.",
    "An adapter whose B is all zeros changes nothing, which is how training starts. At 4096 by 4096 and rank 8 the adapter trains 65536 numbers and the weight has 16777216; at 3 by 3 it trains 12 against 9.",
    "Practice variation: take the adapter back out, merged - 2.0 B A, so another adapter can be merged in its place. On these numbers W comes back exactly."];

test('the further inputs replay what the Python solution does, and their captions say what each input shows', () => {
  assert.equal(alternates.length, 2);
  for (const run of alternates) {
    assert.equal(run.error, undefined, `${run.label} is drawn`);
    assert.deepEqual(run.trace, run.stored, `${run.label}: the trace the Python solution derives`);
    const { W: weight, A: a, B: b, alpha, x } = run.data;
    assert.deepEqual(adapterForward(weight, b, a, alpha, x), apply(merge(weight, b, a, alpha), x), `${run.label}: the merged weight gives the adapter's outputs`);
    assert.deepEqual(merge(merge(weight, b, a, alpha), b, a, -alpha), weight, `${run.label}: the adapter taken back out leaves W`);
    assert.notDeepEqual(apply(merge(weight, b, a, a.length), x), apply(merge(weight, b, a, alpha), x), `${run.label}: what shipped gives other outputs`);
  }
  const runs = [lessonRun, ...alternates];
  assert.deepEqual(runs.map((run) => run.timeline.beats.map((beat) => beat.caption)), CAPTIONS);
  assert.deepEqual(CAPTIONS[0], PUBLISHED, "the lesson's own captions are as published");
  runs.forEach((run, index) => assert.deepEqual(captionsFrom(run.data), CAPTIONS[index], `${run.label}: every caption written again from its matrices`));
  // What each further input shows that the lesson's own cannot: a rank of 1, a scale above 2 and one below 1, a weight
  // of two outputs, a product of six cells, and an adapter smaller than its weight.
  assert.deepEqual(runs.map((run) => [...shapeOf(run.data.W), run.trace.rank, run.trace.scale]), [[3, 3, 2, 2], [3, 3, 1, 4], [2, 3, 2, 0.5]]);
  assert.deepEqual(runs.map((run) => [run.trace.counts.adapter, run.trace.counts.weight]), [[12, 9], [6, 9], [10, 6]]);
  assert.deepEqual(runs.map((run) => run.trace.shipped), [[9, -0.75, 3.5], [4.25, -2.5, 6.5], [0, 3]]);
});

test('each further input: its timeline is a reading pace, one step for each part of the merge', () => {
  for (const run of alternates) {
    assert.deepEqual(run.timeline.beats.map((beat) => beat.kind), kinds, `${run.label}: the lesson's steps`);
    for (let index = 1; index < run.timeline.markers.length; index += 1) assert.ok(run.timeline.markers[index] > run.timeline.markers[index - 1]);
    for (const beat of run.timeline.beats) {
      assert.ok(beat.duration >= 3 && beat.duration <= 5.5, `${run.label}: ${beat.kind} lasts ${beat.duration} seconds`);
      assert.ok(beat.caption.length / beat.duration <= 60, `${run.label}: ${beat.kind} asks for ${(beat.caption.length / beat.duration).toFixed(1)} characters a second`);
      assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
    }
    const cells = run.trace.product.length * run.trace.product[0].length;
    assert.ok(near(beatIn(run, 'cells').duration, 0.4 + (cells - 1) * 0.45 + 0.9), `${run.label}: the other cells take their own time`);
  }
  assert.deepEqual([lessonRun, ...alternates].map((run) => run.timeline.duration.toFixed(2)), ['29.90', '29.90', '28.55']);
});

test('each further input: refuse() turns away what the canvas has no room for, and draws what just fits', () => {
  const [second, third] = alternates.map((run) => run.data);
  const room = '; the figure has room for 2 or 3 rows and columns, with 6 cells or more';
  fits(edit(second, slim), 'a weight of 3 by 2 fits, six cells');
  throws(edit(third, slim), `the weight is 2x2${room}`, 'four cells do not fill the step');
  throws(edit(second, (d) => { d.W.push([1, 1, 1]); d.B.push([0.25]); }), `the weight is 4x3${room}`);
  throws(edit(second, (d) => { d.W.forEach((row) => row.push(1)); d.A[0].push(1); d.x.push(1); }), `the weight is 3x4${room}`);
  fits(edit(second, (d) => { d.B = d.B.map((row) => [row[0], 0]); d.A = [d.A[0], [0, 0, 0]]; d.alpha = 8; }), 'rank 2 fits beside the sign');
  throws(edit(second, (d) => { d.B = d.B.map((row) => [row[0], 0, 0]); d.A = [d.A[0], [0, 0, 0], [0, 0, 0]]; d.alpha = 12; }), 'an adapter of rank 3; B has room for 1 or 2 columns');
  // A number of six characters fits its cell; one of seven does not, in W or in the merged weight.
  fits(edit(second, (d) => { d.W[0][0] = -99.75; }), '-99.75 fits');
  throws(edit(second, (d) => { d.W[0][0] = -100; }), 'W holds -100.00, wider than its cell');
  fits(edit(second, (d) => { d.W[0][0] = 98.75; }), 'a merged 99.75 fits');
  throws(edit(second, (d) => { d.W[0][0] = 999; }), 'the merged weight holds 1000.00, wider than its cell', '999.00 fits W, but the merged weight is 1000.00');
  assert.ok(6 * EM * 11 <= CELL_W - 4 && 7 * EM * 11 > CELL_W - 4, 'at 0.62 em six characters of 11 px fit a cell and seven do not');
  // The lines on the right: 32 characters fit, 33 do not.
  fits(edit(second, (d) => { d.x = [2.25, 1.25, -1]; }), 'outputs for x = 2.25, 1.25, -1.0 is 32 characters');
  throws(edit(second, (d) => { d.x = [2.25, 1.25, -1.25]; }), 'the line "outputs for x = 2.25, 1.25, -1.25", 33 characters, would run past the canvas');
  for (const line of ['trained', 'shipped']) {
    assert.equal(tracedRefusal(second, (t) => { t[line] = [-1234.0625, -1234.0625, -12345.5]; }), null, `${line}: 32 characters fit`);
    assert.equal(tracedRefusal(second, (t) => { t[line] = [-1234.0625, -1234.0625, -123456.5]; }),
      'this input cannot be drawn truthfully: the line "-1234.0625, -1234.0625, -123456.5", 33 characters, would run past the canvas', `${line}: 33 do not`);
  }
  assert.ok(32 * EM * 12 <= W - 8 - PANEL_X && 33 * EM * 12 > W - 8 - PANEL_X, 'at 0.62 em 32 characters of 12 px fit the panel and 33 do not');
});

test('each further input: refuse() turns away what the captions cannot state truthfully, and keeps what they can', () => {
  const [second, third] = alternates.map((run) => run.data);
  // The caption names what leaving out the scale applies: twice, half or a quarter of the adapter. A scale of 1.0 would
  // make what shipped right.
  const named = (scale) => `a scale of ${scale}; the caption names what leaving it out applies at 0.5, 2.0 and 4.0`;
  throws(edit(second, (d) => { d.alpha = 1; }), named('1.0'), 'rank 1 and alpha 1');
  throws(edit(third, (d) => { d.alpha = 2; }), named('1.0'), 'rank 2 and alpha 2');
  throws(edit(second, (d) => { d.alpha = 8; }), named('8.0'));
  fits(edit(second, (d) => { d.alpha = 2; }), 'a scale of 2.0 at rank 1');
  fits(edit(third, (d) => { d.alpha = 8; }), 'a scale of 4.0 at rank 2');
  // Every number a whole number of quarters, so the merged weight gives the adapter's outputs exactly, W comes back
  // exactly, and two decimals print every cell exactly.
  throws(edit(second, (d) => { d.W[0][0] = 0.125; }), 'W holds 0.125, not a whole number of quarters');
  throws(edit(second, (d) => { d.B[0][0] = 0.375; }), 'B holds 0.375, not a whole number of quarters');
  fits(edit(second, (d) => { d.A[0][0] = 2; }), 'B A holds 0.5');
  throws(edit(second, (d) => { d.A[0][0] = 1.5; }), 'B A holds 0.375, not a whole number of quarters');
  fits(edit(third, (d) => { d.B[1][1] = -0.5; }), 'the scaled B A holds quarters');
  throws(edit(third, (d) => { d.A[1][2] = 0.5; }), '0.5 x B A holds 0.125, not a whole number of quarters');
  throws(edit(second, (d) => { d.alpha = 0.5; }), '0.5 x B A holds 0.125, not a whole number of quarters', 'a scale of 0.5 at rank 1');
  fits(edit(second, (d) => { d.x[1] = 1.25; }), 'x holds 1.25');
  throws(edit(second, (d) => { d.x[1] = 1.125; }), 'x holds 1.125, not a whole number of quarters');
  // What shipped gives other outputs than were evaluated, or the caption would be false.
  throws(edit(second, (d) => { d.x = [1, 0, 1]; }), 'for x = 1.0, 0.0, 1.0 what shipped gives the outputs that were evaluated; the caption says it does not', 'A x is 0, so the adapter adds nothing');
  fits(edit(second, (d) => { d.x = [1, 0, 0.75]; }), 'A x is 0.25');
  assert.equal(refusal(data), null, "the lesson's own matrices");
});

test('the captions neither further input shows are written by the same rules', () => {
  const [second] = alternates.map((run) => run.data);
  const narrow = edit(second, slim);
  const half = edit(second, (d) => { d.alpha = 2; });
  for (const input of [narrow, half]) assert.deepEqual(captionsOf(input), captionsFrom(input));
  const [intro, , cells, , , , counts] = captionsOf(narrow);
  assert.ok(intro.startsWith('A frozen 3 by 2 weight W and an adapter of rank 1: B is 3 by 1 and A is 1 by 2.'), intro);
  assert.ok(cells.startsWith('The other 5 cells') && counts.endsWith('at 3 by 2 it trains 5 against 6.'));
  assert.ok(captionsOf(half)[5].includes('With a scale of 2.0, leaving it out applies half of the adapter'));
});

test('each further input: the grids drop in one after another, carrying their numbers: B, then A, then the empty B A', () => {
  for (const run of alternates) {
    const grids = [
      { name: 'B', x: B_X, y: TOP_Y, matrix: run.data.B },
      { name: 'A', x: A_X, y: TOP_Y + offsetOfA(run.data), matrix: run.data.A },
      { name: 'B A', x: BA_X, y: TOP_Y, matrix: null },
    ];
    const columns = run.trace.product[0].length;
    const seen = grids.map(() => []);
    for (const t of momentsOf(run.timeline, 'intro', 0.02)) {
      const drawn = drawnFor(run, t);
      grids.forEach((grid, g) => {
        const corner = drawn.strokes.find((stroke) => near(stroke.x, grid.x + 0.5) && stroke.alpha > 0 && stroke.y < grid.y + 1 && stroke.y > grid.y - DROP - 1);
        if (!corner) return;
        assert.ok(corner.y <= grid.y + 0.5 + 1e-9 && corner.y >= grid.y + 0.5 - DROP - 1e-9, `${run.label}: ${grid.name} drops from just above its place`);
        if (grid.matrix) grid.matrix.forEach((row, i) => row.forEach((value, j) => assert.ok(numberAt(drawn, value, grid.x, corner.y - 0.5, i, j), `${run.label}: ${grid.name} carries its numbers`)));
        else assert.ok(!run.trace.product.flat().some((value, index) => numberAt(drawn, value, grid.x, corner.y - 0.5, Math.floor(index / columns), index % columns)), 'B A is still empty');
        seen[g].push([t, corner.y]);
      });
    }
    seen.forEach((heights, g) => {
      heights.forEach(([, y], step) => step === 0 || assert.ok(y >= heights[step - 1][1] - 1e-9, `${run.label}: ${grids[g].name} only goes down`));
      assert.ok(new Set(heights.map(([, y]) => y.toFixed(2))).size >= 5 && near(heights[heights.length - 1][1], grids[g].y + 0.5), `${run.label}: ${grids[g].name} is seen dropping, and rests`);
      if (g > 0) assert.ok(heights[0][0] > seen[g - 1][0][0], 'one grid after another');
    });
  }
  assert.deepEqual([lessonRun, ...alternates].map((run) => offsetOfA(run.data)), [14, 28, 0], 'A stands level with the middle of B');
});

test('each further input: for the first cell the row of B and the column of A light up from their starts, a token from each of their numbers travels to the cell, and then it is written', () => {
  for (const run of alternates) {
    const offsetA = offsetOfA(run.data);
    const rank = run.data.A.length;
    const to = cellCenter(BA_X, TOP_Y, 0, 0);
    const widths = [];
    const heights = [];
    const seen = new Set();
    let written = false;
    for (const t of momentsOf(run.timeline, 'cell', 0.02)) {
      const drawn = drawnFor(run, t);
      const { blue, amber } = lights(drawn);
      assert.equal(blue.length, amber.length, 'the row and the column light up together');
      if (blue.length) {
        assert.equal(blue.length, 1);
        assert.ok(near(blue[0].x, B_X) && near(blue[0].y, TOP_Y) && near(amber[0].x, A_X) && near(amber[0].y, TOP_Y + offsetA), `${run.label}: row 1 of B and column 1 of A`);
        widths.push(blue[0].w);
        heights.push(amber[0].h);
      }
      const tokens = [...tokensIn(drawn, COLOR.blue), ...tokensIn(drawn, COLOR.amber)];
      assert.ok(tokens.length === 0 || tokens.length === 2 * rank, `${run.label}: one token from each number of the row and of the column, all together`);
      for (const token of tokens) {
        const starts = run.data.A.map((unused, k) => (token.color === COLOR.blue ? cellCenter(B_X, TOP_Y, 0, k) : cellCenter(A_X, TOP_Y + offsetA, k, 0)));
        assert.ok(starts.some((start) => onSegment(middleOf(token), start, to)), `${run.label}: a token goes from its number to the first cell, at ${t.toFixed(2)}`);
        seen.add(`${token.color}:${token.x.toFixed(2)}:${token.y.toFixed(2)}`);
      }
      if (numberAt(drawn, run.trace.product[0][0], BA_X, TOP_Y, 0, 0)) {
        assert.equal(tokens.length, 0, 'the cell is written once its tokens have arrived');
        assert.ok(seen.size >= 2 * rank * 5, 'after its tokens were seen on their way');
        written = true;
      }
    }
    for (const [values, full] of [[widths, rank * CELL_W], [heights, rank * CELL_H]]) {
      values.forEach((value, step) => step === 0 || assert.ok(value >= values[step - 1] - 1e-9, 'the light only grows'));
      assert.ok(new Set(values.map((value) => value.toFixed(1))).size >= 5 && near(values[values.length - 1], full), `${run.label}: it is seen growing to the whole row or column`);
    }
    assert.ok(written, `${run.label}: the first cell is written`);
  }
});

test('each further input: each later cell: the light slides from the cell before, a token from each number of its row and column travels to it, and it is written as they arrive', () => {
  for (const run of alternates) {
    const [rows, columns] = shapeOf(run.trace.product);
    const offsetA = offsetOfA(run.data);
    const rank = run.data.A.length;
    let lastRow = 0;
    const fractional = new Set();
    const sentTo = [];
    for (const t of momentsOf(run.timeline, 'cells', 0.02)) {
      const drawn = drawnFor(run, t);
      const written = run.trace.product.flatMap((row, i) => row.map((value, j) => numberAt(drawn, value, BA_X, TOP_Y, i, j)));
      const count = written.filter(Boolean).length;
      assert.deepEqual(written, written.map((unused, index) => index < count), `${run.label}: the cells are written in reading order, at ${t.toFixed(2)}`);
      const { blue, amber } = lights(drawn);
      assert.equal(blue.length, amber.length, 'the row and the column are lit together');
      let light = null;
      if (blue.length) {
        assert.equal(blue.length, 1);
        assert.ok(near(blue[0].x, B_X) && near(blue[0].w, rank * CELL_W) && near(amber[0].y, TOP_Y + offsetA) && near(amber[0].h, rank * CELL_H), `${run.label}: a whole row of B and a whole column of A`);
        light = { row: (blue[0].y - TOP_Y) / CELL_H, column: (amber[0].x - A_X) / CELL_W };
        assert.ok(light.row >= lastRow - 1e-9 && light.row <= rows - 1 + 1e-9, 'the blue row only steps down');
        assert.ok(light.column >= -1e-9 && light.column <= columns - 1 + 1e-9);
        lastRow = light.row;
        if (!near(light.row, Math.round(light.row)) || !near(light.column, Math.round(light.column))) fractional.add(`${light.row.toFixed(3)}:${light.column.toFixed(3)}`);
      }
      const tokens = [...tokensIn(drawn, COLOR.blue), ...tokensIn(drawn, COLOR.amber)];
      if (!tokens.length) continue;
      assert.equal(tokens.length, 2 * rank, 'one token from each number of the row and of the column');
      const cell = count;
      const i = Math.floor(cell / columns);
      const j = cell % columns;
      assert.ok(light && near(light.row, i) && near(light.column, j), `${run.label}: the tokens leave once the light stands on cell ${cell + 1}`);
      const to = cellCenter(BA_X, TOP_Y, i, j);
      for (const token of tokens) {
        const starts = run.data.A.map((unused, k) => (token.color === COLOR.blue ? cellCenter(B_X, TOP_Y, i, k) : cellCenter(A_X, TOP_Y + offsetA, k, j)));
        assert.ok(starts.some((start) => onSegment(middleOf(token), start, to)), `${run.label}: a token goes from the row and column of cell ${cell + 1} to it, at ${t.toFixed(2)}`);
      }
      if (sentTo[sentTo.length - 1] !== cell) sentTo.push(cell);
    }
    assert.deepEqual(sentTo, Array.from({ length: rows * columns - 1 }, (unused, index) => index + 1), `${run.label}: every later cell gets its tokens, in reading order`);
    assert.ok(fractional.size >= 2 * (rows * columns - 1), `${run.label}: the light is seen sliding (${fractional.size} positions between cells)`);
  }
});

test('each further input: a copy of B A comes down and is scaled as it lands; then a token from each number of W and of the scaled product travels across into each row of the merged weight', () => {
  for (const run of alternates) {
    const [rows, columns] = shapeOf(run.trace.merged);
    const places = [];
    const rowsSent = [];
    for (const t of momentsOf(run.timeline, 'add', 0.02)) {
      const drawn = drawnFor(run, t);
      const corner = drawn.strokes.find((stroke) => stroke.alpha > 0 && onSegment([stroke.x - 0.5, stroke.y - 0.5], [BA_X, TOP_Y], [DELTA_X, LOW_Y])
        && !near(stroke.x - 0.5, BA_X) && !near(stroke.x - 0.5, DELTA_X));
      if (corner) {
        const x = corner.x - 0.5;
        const y = corner.y - 0.5;
        run.trace.product.forEach((row, i) => row.forEach((value, j) => assert.ok(numberAt(drawn, value, x, y, i, j), `${run.label}: on its way the copy carries the numbers of B A`)));
        if (places.length) assert.ok(x <= places[places.length - 1] + 1e-9, 'the copy only goes on');
        places.push(x);
      }
      const landed = run.trace.delta.every((row, i) => row.every((value, j) => numberAt(drawn, value, DELTA_X, LOW_Y, i, j)));
      if (landed) assert.ok(!corner, 'scaled once it has landed');
      const merged = run.trace.merged.map((row, i) => row.every((value, j) => numberAt(drawn, value, MERGED_X, LOW_Y, i, j)));
      const written = merged.filter(Boolean).length;
      assert.deepEqual(merged, merged.map((unused, index) => index < written), `${run.label}: the merged weight is written a row at a time, in order`);
      const tokens = tokensIn(drawn, COLOR.green).map(middleOf);
      if (!tokens.length) continue;
      assert.ok(landed, 'the rows are added once the scaled product has landed');
      assert.equal(tokens.length, 2 * columns, 'a token from each number of the row of W and of the scaled product');
      const i = Math.round((tokens[0][1] - LOW_Y - CELL_H / 2) / CELL_H);
      assert.equal(i, written, 'the tokens go to the next row to be written');
      assert.ok(tokens.every(([, y]) => near(y, LOW_Y + i * CELL_H + CELL_H / 2, 1e-6)), 'all on the line of their row');
      const xs = tokens.map(([x]) => x).sort((p, q) => p - q);
      const fromW = cellCenter(W_X, LOW_Y, i, 0)[0];
      const p = (xs[0] - fromW) / (cellCenter(MERGED_X, LOW_Y, i, 0)[0] - fromW);
      assert.ok(p > 0 && p < 1);
      const expectedXs = [];
      for (let j = 0; j < columns; j += 1) {
        for (const x0 of [W_X, DELTA_X]) {
          const from = cellCenter(x0, LOW_Y, i, j)[0];
          expectedXs.push(from + (cellCenter(MERGED_X, LOW_Y, i, j)[0] - from) * p);
        }
      }
      expectedXs.sort((q, r) => q - r);
      xs.forEach((x, index) => assert.ok(near(x, expectedXs[index], 1e-6), `${run.label}: each token of row ${i + 1} on its way from its number to the cell it adds into, at ${t.toFixed(2)}`));
      if (rowsSent[rowsSent.length - 1] !== i) rowsSent.push(i);
    }
    assert.ok(new Set(places.map((x) => x.toFixed(1))).size >= 5, `${run.label}: the copy is seen coming down`);
    assert.deepEqual(rowsSent, Array.from({ length: rows }, (unused, index) => index), `${run.label}: every row of the merged weight gets its tokens`);
  }
});

test('each further input: the output of the adapter drops in; then a token from each row of the merged weight travels to its number in the output of the merged weight, which is written once they arrive', () => {
  for (const run of alternates) {
    const targets = servedTargets(run.trace);
    const trainedAt = [];
    const seen = new Set();
    let served = false;
    for (const t of momentsOf(run.timeline, 'forward', 0.02)) {
      const drawn = drawnFor(run, t);
      const trained = drawn.texts.find((entry) => entry.text === pyList(run.trace.trained) && entry.color === COLOR.ink && entry.alpha > 0);
      if (trained) {
        assert.ok(trained.y <= TOP_Y + 37 + 1e-9 && trained.y >= TOP_Y + 37 - DROP - 1e-9, `${run.label}: the output of the adapter drops into its place`);
        if (trainedAt.length) assert.ok(trained.y >= trainedAt[trainedAt.length - 1] - 1e-9);
        trainedAt.push(trained.y);
      }
      const tokens = tokensIn(drawn, COLOR.green);
      assert.ok(tokens.length === 0 || tokens.length === run.trace.served.length, `${run.label}: one token from each row`);
      const owners = tokens.map((token) => targets.findIndex((to, i) => onSegment(middleOf(token), servedFrom(run.trace, i), to)));
      owners.forEach((owner) => assert.ok(owner >= 0, `${run.label}: each token goes from its row of the merged weight to its number, at ${t.toFixed(2)}`));
      assert.equal(new Set(owners).size, owners.length);
      if (tokens.length) assert.ok(trainedAt.length && near(trainedAt[trainedAt.length - 1], TOP_Y + 37), 'after the output of the adapter');
      tokens.forEach((token) => seen.add(`${token.x.toFixed(2)}:${token.y.toFixed(2)}`));
      const line = drawn.texts.find((entry) => entry.text === pyList(run.trace.served) && entry.color === COLOR.green && entry.alpha > 0);
      if (line) {
        assert.equal(tokens.length, 0, 'the output of the merged weight is written once its tokens arrive');
        assert.ok(line.y <= TOP_Y + 81 + 1e-9 && line.y >= TOP_Y + 81 - DROP - 1e-9);
        served = true;
      }
    }
    assert.ok(new Set(trainedAt.map((y) => y.toFixed(2))).size >= 5 && near(trainedAt[trainedAt.length - 1], TOP_Y + 37), `${run.label}: the output of the adapter is seen dropping`);
    assert.ok(seen.size >= 5 * run.trace.served.length && served, `${run.label}: the tokens are seen on their way`);
  }
  assert.deepEqual(alternates.map((run) => servedTargets(run.trace).length), [3, 2], 'one target for each output');
});

test('each further input: the line of what shipped, the two facts and the practice line drop into their places and rest, saying its own numbers', () => {
  for (const run of alternates) {
    for (const [kind, find, rest] of [
      ['shipped', (entry) => entry.text === pyList(run.trace.shipped) && entry.color === COLOR.red, TOP_Y + 125],
      ['counts', (entry) => entry.text === 'the merged weight is W', LOW_Y + 23],
      ['counts', (entry) => entry.text === `${run.trace.counts.realAdapter} of ${run.trace.counts.realWeight}`, LOW_Y + 67],
      ['practice', (entry) => entry.text === `practice: merged - ${py(run.trace.scale)} x B A gives W back, to switch adapters`, 418],
    ]) {
      const heights = [];
      for (const t of momentsOf(run.timeline, kind, 0.02)) {
        const entry = drawnFor(run, t).texts.find((item) => find(item) && item.alpha > 0);
        if (!entry) continue;
        assert.ok(entry.y <= rest + 1e-9 && entry.y >= rest - DROP - 1e-9, `${run.label}: ${kind}: from just above its place`);
        if (heights.length) assert.ok(entry.y >= heights[heights.length - 1] - 1e-9, `${run.label}: ${kind}: only down`);
        heights.push(entry.y);
      }
      assert.ok(new Set(heights.map((y) => y.toFixed(2))).size >= 5 && near(heights[heights.length - 1], rest), `${run.label}: ${kind}: seen dropping, and rests`);
    }
  }
});

test('each further input: the product is written one cell at a time and the merged weight one row at a time, then the outputs appear in order', () => {
  for (const run of alternates) {
    const [rows, columns] = shapeOf(run.trace.product);
    const cells = rows * columns;
    const first = beatIn(run, 'cell');
    assert.deepEqual([sceneFor(run, first.start + 1).filled, sceneFor(run, first.start + 1).focus], [0, { row: 0, column: 0 }], `${run.label}: the first cell is worked before it is written`);
    assert.equal(sceneFor(run, first.start + first.duration - 0.01).filled, 1);
    let previous = 1;
    const lit = [];
    for (const t of momentsOf(run.timeline, 'cells', 0.05)) {
      const at = sceneFor(run, t);
      assert.ok(at.filled >= previous && at.filled - previous <= 1, `${run.label}: one more cell at a time (${t.toFixed(2)})`);
      previous = at.filled;
      assert.equal(at.rows, 0, 'the merged weight waits for the whole product');
      if (at.focus) {
        const cell = at.focus.row * columns + at.focus.column;
        assert.equal(cell, at.filled - 1, 'the lit row and column belong to the cell just written');
        if (lit[lit.length - 1] !== cell) lit.push(cell);
      }
    }
    assert.equal(previous, cells);
    assert.deepEqual(lit, Array.from({ length: cells - 1 }, (unused, index) => index + 1));
    const rest = beatIn(run, 'cells');
    assert.equal(sceneFor(run, rest.start + rest.duration - 0.01).focus, null, `${run.label}: nothing is lit once the product is complete`);
    let rowsSoFar = 0;
    for (const t of momentsOf(run.timeline, 'add', 0.05)) {
      const at = sceneFor(run, t);
      assert.ok(at.rows >= rowsSoFar && at.rows - rowsSoFar <= 1);
      rowsSoFar = at.rows;
      assert.equal(at.filled, cells);
      assert.deepEqual([at.trained, at.served, at.shipped], [0, 0, 0]);
    }
    assert.equal(rowsSoFar, rows);
    const forward = beatIn(run, 'forward');
    assert.deepEqual([sceneFor(run, forward.start + 1.2).trained, sceneFor(run, forward.start + 1.2).served], [1, 0], `${run.label}: the adapter first, then the merged weight`);
    assert.deepEqual([sceneFor(run, forward.start + forward.duration - 0.01).served, sceneFor(run, forward.start + forward.duration - 0.01).shipped], [1, 0]);
    const shipped = beatIn(run, 'shipped');
    assert.deepEqual([sceneFor(run, shipped.start + shipped.duration - 0.01).shipped, sceneFor(run, shipped.start + shipped.duration - 0.01).counts], [1, 0]);
  }
});

test('each further input: the final scene holds every cell, every output line, and the practice line', () => {
  for (const run of alternates) {
    const [rows, columns] = shapeOf(run.trace.product);
    assert.equal(sceneFor(run, beatIn(run, 'practice').start).practice, 0);
    const end = sceneFor(run, run.timeline.duration);
    assert.equal(end.finished, true);
    assert.deepEqual([end.filled, end.rows, end.focus], [rows * columns, rows, null]);
    assert.deepEqual([end.fade, end.lower, end.trained, end.served, end.shipped, end.counts, end.practice], [1, 1, 1, 1, 1, 1, 1]);
    assert.deepEqual(end.trace, run.stored);
    assert.deepEqual(end.trace.practice.recovered, run.data.W);
    const drawn = drawnFor(run, run.timeline.duration);
    const texts = drawn.texts.map((item) => item.text);
    for (const text of [`B  ${rows}x${run.trace.rank}`, `A  ${run.trace.rank}x${columns}`, `B A  ${rows}x${columns}`, `W  ${rows}x${columns}, frozen`, `${py(run.trace.scale)} x B A`,
      `outputs for x = ${pyList(run.trace.x)}`, pyList(run.trace.trained), pyList(run.trace.served), pyList(run.trace.shipped)]) assert.ok(texts.includes(text), `${run.label}: ${text}`);
    for (const [matrix, x0, y0] of [[run.data.B, B_X, TOP_Y], [run.data.A, A_X, TOP_Y + offsetOfA(run.data)], [run.trace.product, BA_X, TOP_Y], [run.data.W, W_X, LOW_Y], [run.trace.delta, DELTA_X, LOW_Y], [run.trace.merged, MERGED_X, LOW_Y]]) {
      matrix.forEach((row, i) => row.forEach((value, j) => assert.ok(numberAt(drawn, value, x0, y0, i, j), `${run.label}: ${f2(value)} in its cell`)));
    }
  }
});

test('each further input: the signs stand level with the middle of the grids beside them', () => {
  const heights = [lessonRun, ...alternates].map((run) => {
    const end = drawnFor(run, run.timeline.duration);
    return [['x', A_X - 26], ['=', BA_X - 34], ['+', DELTA_X - 34], ['=', MERGED_X - 34]].map(([text, x]) => end.texts.filter((item) => item.text === text && near(item.x, x)).map((item) => item.y));
  });
  assert.deepEqual(heights, [[[142], [142], [308], [308]], [[142], [142], [308], [308]], [[128], [128], [294], [294]]], 'three rows, three rows, two rows');
});

test('each further input: every sampled moment is consistent: values in range, nothing shown before its turn', () => {
  for (const run of alternates) {
    const [rows, columns] = shapeOf(run.trace.product);
    for (let t = 0; t <= run.timeline.duration; t += 0.1) {
      const at = sceneFor(run, t);
      assert.ok(at.caption.length > 20, `caption at ${t}`);
      assert.ok(at.filled >= 0 && at.filled <= rows * columns && at.rows >= 0 && at.rows <= rows);
      for (const value of [at.fade, at.lower, at.trained, at.served, at.shipped, at.counts, at.practice, at.descend, at.serve]) assert.ok(value >= 0 && value <= 1);
      if (at.rows > 0) assert.equal(at.filled, rows * columns);
      if (at.served > 0) assert.equal(at.trained, 1);
      if (at.shipped > 0) assert.equal(at.served, 1);
      if (at.lower === 0) assert.equal(at.rows, 0);
      if (at.focus) assert.ok(at.focus.row >= 0 && at.focus.row < rows && at.focus.column >= 0 && at.focus.column < columns);
    }
  }
});

// ------------------------------------------------------------------ layout
const boxOf = (item) => {
  const size = Number(/(\d+(?:\.\d+)?)px/.exec(item.font)[1]);
  const w = 0.6 * size * item.text.length;
  const x0 = item.align === 'center' ? item.x - w / 2 : item.align === 'right' ? item.x - w : item.x;
  return [x0, item.y - 0.78 * size, x0 + w, item.y + 0.22 * size];
};
const meets = (a, b) => Math.min(a[2], b[2]) > Math.max(a[0], b[0]) && Math.min(a[3], b[3]) > Math.max(a[1], b[1]);
const outside = (box) => box[0] < 0 || box[1] < 0 || box[2] > W || box[3] > H;
// One frame by the site's every-frame audit (scripts/qa/lesson-text-frames.mjs): a text of alpha 0.3 or more past an
// edge, or two of alpha 0.6 or more sharing a quarter of the smaller one's box.
const crowdedIn = (drawn) => {
  const texts = drawn.texts.filter((item) => item.text.trim()).map((item) => ({ item, box: boxOf(item) }));
  const out = texts.filter(({ item, box }) => item.alpha >= 0.3 && outside(box)).map(({ item }) => `"${item.text}" leaves the canvas`);
  const solid = texts.filter(({ item }) => item.alpha >= 0.6);
  solid.forEach(({ item, box }, i) => solid.slice(i + 1).forEach((other) => {
    const w = Math.min(box[2], other.box[2]) - Math.max(box[0], other.box[0]);
    const h = Math.min(box[3], other.box[3]) - Math.max(box[1], other.box[1]);
    const smaller = Math.min((box[2] - box[0]) * (box[3] - box[1]), (other.box[2] - other.box[0]) * (other.box[3] - other.box[1]));
    if (w > 0 && h > 0 && (w * h) / smaller >= 0.25) out.push(`"${item.text}" overlaps "${other.item.text}"`);
  }));
  return out;
};
// By the site's rule a text past an edge counts at once, and an overlap once it adds up to a second and a half of
// tenths or is there on a frame a reader rests on (the start of a step, the finished picture).
const lastingIn = (run) => {
  const resting = new Set([...run.timeline.markers, run.timeline.duration]);
  const times = [...resting];
  for (let t = 0; t < run.timeline.duration; t += 0.1) times.push(t);
  const seen = new Map();
  for (const t of times) {
    for (const finding of crowdedIn(drawnFor(run, t))) {
      const entry = seen.get(finding) || { frames: 0, resting: false };
      entry.frames += 1;
      entry.resting = entry.resting || resting.has(t);
      seen.set(finding, entry);
    }
  }
  return [...seen].filter(([finding, entry]) => finding.endsWith('leaves the canvas') || entry.frames * 0.1 >= 1.5 || entry.resting).map(([finding]) => finding);
};
// On the frames a reader rests on, strictly: any visible text past an edge, and any two visible texts that meet at all.
const strictIn = (drawn) => {
  const texts = drawn.texts.filter((item) => item.alpha > 0 && item.text.trim()).map((item) => ({ item, box: boxOf(item) }));
  const out = texts.filter(({ box }) => outside(box)).map(({ item }) => `"${item.text}" leaves the canvas`);
  texts.forEach(({ item, box }, i) => texts.slice(i + 1).forEach((other) => { if (meets(box, other.box)) out.push(`"${item.text}" meets "${other.item.text}"`); }));
  return out;
};
const restingOf = (run) => [...new Set([...run.timeline.beats.flatMap((beat) => [beat.start, beat.start + beat.duration - 0.01]), run.timeline.duration])];

test("the layout detectors, pointed at the lesson's own frames, find nothing lasting and nothing touching at rest, and do fire where texts meet", () => {
  assert.deepEqual(lastingIn(lessonRun), []);
  assert.deepEqual(restingOf(lessonRun).flatMap((t) => strictIn(drawnFor(lessonRun, t))), []);
  // The copy of B A leaving the product overlaps it by the site's rule, for a moment only.
  const leaving = crowdedIn(drawnFor(lessonRun, beatIn(lessonRun, 'add').start + 0.05));
  assert.ok(leaving.includes('"0.50" overlaps "0.50"'), JSON.stringify(leaving));
  // Strictly, the copy meets the label of the scaled product as it lands, and only then.
  const add = beatIn(lessonRun, 'add');
  const landing = momentsOf(lessonRun.timeline, 'add', 0.02).filter((t) => strictIn(drawnFor(lessonRun, t)).some((finding) => finding.includes('"2.0 x B A"')));
  assert.ok(landing.length > 0 && landing.every((t) => t > add.start && t < add.start + 0.5), JSON.stringify(landing));
});

test("each further input: every text stays on the canvas and apart from the others, by the site's rule in motion and strictly at rest", () => {
  for (const run of alternates) {
    assert.deepEqual(lastingIn(run), [], `${run.label}: nothing lasting`);
    assert.deepEqual(restingOf(run).flatMap((t) => strictIn(drawnFor(run, t)).map((finding) => `${t.toFixed(2)} ${finding}`)), [], `${run.label}: nothing touching at rest`);
  }
});
