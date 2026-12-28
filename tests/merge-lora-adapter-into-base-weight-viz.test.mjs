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
