// The lesson animation must replay the real groups: its trace is compared
// with the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, matched, splitByName, splitByShape, splitSparingEmbeddings, checkGroups, kept, shapeText, W, H } from '../scenarios/weight-decay-groups-by-parameter-shape/visuals/decayGroupsModel.js';
import { DROP, CLOSE_IN, COLOR, SCAN_AT, SCAN_EVERY, SECOND_AT, SECOND_FOR, CHECK_AT, CHECK_EVERY, LEFT, ICON_X, DIMS_X, SHIPPED_X, BY_SHAPE_X, DIFFERS_X, SPARING_X, ROW_Y, ROW_STEP, CHIP_W, ICON_W, CELL, PAIR } from '../scenarios/weight-decay-groups-by-parameter-shape/visuals/decayGroupsModel.js';
import { near, motionRecorder } from './helpers/lesson-motion.mjs';

const read = (relative) => JSON.parse(fs.readFileSync(new URL(relative, import.meta.url), 'utf8'));
const data = read('../scenarios/weight-decay-groups-by-parameter-shape/python/fixtures/parameters.json');
const expected = read('../scenarios/weight-decay-groups-by-parameter-shape/python/fixtures/expected-trace.json');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const MATRICES = ['embed.weight', 'h.0.attn.weight', 'h.0.mlp.weight', 'head.weight'];
const NORMS = ['h.0.ln_1.weight', 'h.0.ln_2.weight', 'ln_f.weight'];

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  const { parameters, pieces } = data;
  const names = parameters.map(({ name }) => name);
  // The rule by shape, written another way: a stable sort by whether a shape has fewer than two numbers.
  const sorted = [...parameters].sort((a, b) => Number(a.shape.length < 2) - Number(b.shape.length < 2)).map(({ name }) => name);
  const [decay, free] = splitByShape(parameters);
  assert.deepEqual([...decay, ...free], sorted);
  assert.deepEqual(decay, MATRICES);
  // The rule by name, written another way: one search with a regular expression.
  const pattern = new RegExp(pieces.map((piece) => piece.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'));
  const [shippedDecay, shippedFree] = splitByName(parameters, pieces);
  assert.deepEqual(shippedFree, names.filter((name) => pattern.test(name)));
  assert.deepEqual(shippedDecay, names.filter((name) => !pattern.test(name)));
  assert.deepEqual(shippedDecay.filter((name) => !decay.includes(name)), NORMS);
  assert.deepEqual([matched(parameters, 'bias'), matched(parameters, 'LayerNorm.weight'), matched(parameters, 'ln_'), matched(parameters, '')], [5, 0, 6, 12]);
  assert.deepEqual(splitByName(parameters, []), [names, []]);
  assert.deepEqual(splitByShape([{ name: 'scale', shape: [] }, { name: 'bias', shape: [3, 5] }, { name: 'conv.weight', shape: [8, 4, 3, 3] }, { name: 'weight', shape: [7] }]), [['bias', 'conv.weight'], ['scale', 'weight']]);
  assert.doesNotThrow(() => checkGroups(parameters, [decay, free]));
  assert.doesNotThrow(() => checkGroups(parameters, [shippedDecay, shippedFree]));
  assert.throws(() => checkGroups(parameters, [decay.slice(0, -1), free]), /^RangeError: head\.weight is in the groups 0 times, and has to be there exactly once$/);
  assert.throws(() => checkGroups(parameters, [decay, [...free, 'ln_f.bias']]), /ln_f\.bias is in the groups 2 times/);
  assert.deepEqual(splitSparingEmbeddings(parameters)[0], MATRICES.slice(1));
  assert.deepEqual(splitSparingEmbeddings([{ name: 'embedding.weight', shape: [2, 3] }, { name: 'embed.pos.weight', shape: [4, 4] }, { name: 'h.0.embed.weight', shape: [2, 2] }]), [['embedding.weight', 'h.0.embed.weight'], ['embed.pos.weight']]);
  let weight = 1;
  for (let step = 0; step < data.steps; step += 1) weight *= 1 - data.rate * data.decay;
  assert.ok(Math.abs(kept(data.steps, data.rate, data.decay) - weight) < 1e-9, 'the power is the multiplication done step after step');
  assert.deepEqual([kept(0, data.rate, data.decay), kept(data.steps, data.rate, 0)], [1, 1]);
  assert.deepEqual([shapeText([32]), shapeText([1000, 32]), shapeText([])], ['(32,)', '(1000, 32)', '()']);
  assert.equal(data.parameters.length, 12, 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty-five seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['intro', 'list', 'shipped', 'shape', 'differ', 'pull', 'check', 'practice']);
});

test('captions state the measured results, in the numbers the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['The 12 parameters of a small model',
    'Its piece bias is in 5 names. Its piece LayerNorm.weight is in 0: this model calls its normalization layers ln_1, ln_2, and ln_f',
    'So 5 parameters get no decay and 7 get it. 3 of those 7 are normalization weights',
    'That gives 4 parameters with decay and 8 without',
    'The two rules differ for 3 parameters: h.0.ln_1.weight, h.0.ln_2.weight, ln_f.weight',
    '55% of it is left after 20,000 steps',
    'A grouping that forgets the head is refused: head.weight is in the groups 0 times, and has to be there exactly once',
    'that takes a name: 3 parameters with decay, and 9 without']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const name of NORMS) assert.ok(['ln_1', 'ln_2', 'ln_f'].some((layer) => name.includes(layer)), 'the layers the caption names are the ones in the model');
  const output = fs.readFileSync(new URL('../scenarios/weight-decay-groups-by-parameter-shape/python/fixtures/expected-output.txt', import.meta.url), 'utf8');
  for (const printed of ['the piece "bias" is in 5 names', 'the piece "LayerNorm.weight" is in 0 names', 'as shipped: 7 parameters with decay, 5 without', 'by shape:   4 parameters with decay, 8 without',
    'decayed by mistake: h.0.ln_1.weight, h.0.ln_2.weight, ln_f.weight', 'decay alone leaves 55% of such a weight after 20,000 steps',
    'a grouping that forgets the head is refused: head.weight is in the groups 0 times, and has to be there exactly once',
    'h.0.ln_1.weight   (32,)            32   decay      no decay   <- differs']) assert.ok(output.includes(printed), printed);
  const practice = fs.readFileSync(new URL('../scenarios/weight-decay-groups-by-parameter-shape/python/fixtures/expected-practice-output.txt', import.meta.url), 'utf8');
  assert.ok(practice.includes('sparing the embeddings: 3 parameters with decay, 9 without'));
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('the old list is tried before its groups are shown, and the shape rule before the two are compared', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const at = scene(t);
    at.rows.forEach((row, index) => {
      if (index > 0) {
        for (const key of ['shown', 'shippedShown', 'dimsShown', 'shapeShown', 'sparingShown']) assert.ok(at.rows[index - 1][key] >= row[key], `${key} goes down the rows at ${t}`);
      }
      if (row.hit > 0 || row.shippedShown > 0) assert.equal(row.shown, 1, `a row is there before anything is said about it at ${t}`);
      if (row.shapeShown > 0) assert.ok(row.dimsShown > 0, `the length of a shape is counted before its group appears at ${t}`);
      if (row.differs > 0) assert.ok(row.shippedShown === 1 && row.shapeShown === 1 && row.mistaken, `a difference waits for both groups at ${t}`);
    });
    const [first, second] = at.pieces;
    if (first.counted > 0) assert.ok(at.rows.filter((row) => row.name.includes(first.piece)).every((row) => row.hit === 1), `the count waits for the marks at ${t}`);
    if (second.alpha > 0) assert.equal(first.counted, 1, `one piece after the other at ${t}`);
    if (at.rows[0].shippedShown > 0) assert.equal(second.counted, 1, `the groups as shipped wait for the list at ${t}`);
    if (at.shippedSum > 0) assert.ok(at.rows.every((row) => row.shippedShown === 1));
    if (at.shapeSum > 0) assert.ok(at.rows.every((row) => row.shapeShown === 1));
    if (at.pull.alpha > 0) assert.ok(at.rows.filter((row) => row.mistaken).every((row) => row.differs === 1), `the pull is shown after the mistake at ${t}`);
    if (at.refused > 0) assert.equal(at.check, 1);
    if (at.practice > 0) assert.ok(at.rows.every((row) => row.sparingShown === 1));
  }
  const marks = scene(beatOf('list').start + beatOf('list').duration - 0.01);
  assert.deepEqual(marks.rows.filter((row) => row.hit === 1).map((row) => row.name), ['h.0.ln_1.bias', 'h.0.attn.bias', 'h.0.ln_2.bias', 'h.0.mlp.bias', 'ln_f.bias']);
  assert.ok(marks.rows.filter((row) => !row.name.includes('bias')).every((row) => row.hit === 0), 'the second piece marks no row');
});

test('the weight of the pull shrinks step by step to what the solution prints', () => {
  const pull = beatOf('pull');
  let before = null;
  for (let t = pull.start; t <= pull.start + pull.duration; t += 0.05) {
    const at = scene(t).pull;
    assert.ok(at.steps >= 0 && at.steps <= data.steps && Number.isInteger(at.steps));
    assert.ok(Math.abs(at.left - kept(at.steps, data.rate, data.decay)) < 1e-12, 'what is left is what the function gives for the steps played');
    if (before) assert.ok(at.steps >= before.steps && at.left <= before.left, `the weight only shrinks at ${t}`);
    before = at;
  }
  assert.deepEqual([scene(pull.start).pull.steps, scene(pull.start).pull.left], [0, 1]);
  const end = scene(pull.start + pull.duration - 0.01).pull;
  assert.deepEqual([end.steps, end.left.toFixed(4), end.kept, Math.round(end.left * 100)], [20000, '0.5488', '0.5488', 55]);
  const half = scene(pull.start + 0.6 + 1.3).pull;
  assert.deepEqual([half.steps, half.left.toFixed(4)], [10000, '0.7408']);
});

test('the final scene holds the twelve rows with three groups each, the sums, the pull, and the practice line', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual(end.rows.map((row) => [row.name, row.shapeText, row.dims, row.shipped, row.byShape, row.sparing, row.mistaken]), [
    ['embed.weight', '(1000, 32)', 2, 'decay', 'decay', 'no decay', false],
    ['h.0.ln_1.weight', '(32,)', 1, 'decay', 'no decay', 'no decay', true],
    ['h.0.ln_1.bias', '(32,)', 1, 'no decay', 'no decay', 'no decay', false],
    ['h.0.attn.weight', '(96, 32)', 2, 'decay', 'decay', 'decay', false],
    ['h.0.attn.bias', '(96,)', 1, 'no decay', 'no decay', 'no decay', false],
    ['h.0.ln_2.weight', '(32,)', 1, 'decay', 'no decay', 'no decay', true],
    ['h.0.ln_2.bias', '(32,)', 1, 'no decay', 'no decay', 'no decay', false],
    ['h.0.mlp.weight', '(128, 32)', 2, 'decay', 'decay', 'decay', false],
    ['h.0.mlp.bias', '(128,)', 1, 'no decay', 'no decay', 'no decay', false],
    ['ln_f.weight', '(32,)', 1, 'decay', 'no decay', 'no decay', true],
    ['ln_f.bias', '(32,)', 1, 'no decay', 'no decay', 'no decay', false],
    ['head.weight', '(1000, 32)', 2, 'decay', 'decay', 'decay', false]]);
  for (const row of end.rows) {
    assert.deepEqual([row.shown, row.shippedShown, row.dimsShown, row.shapeShown, row.sparingShown, row.differs, row.hit], [1, 1, 1, 1, 1, row.mistaken ? 1 : 0, row.name.includes('bias') ? 1 : 0]);
    assert.equal(row.byShape, row.dims >= 2 ? 'decay' : 'no decay');
  }
  assert.deepEqual(end.counts, { shipped: [7, 5], byShape: [4, 8], sparing: [3, 9] });
  for (const key of ['shipped', 'byShape', 'sparing']) assert.deepEqual([end.rows.filter((row) => row[key] === 'decay').length, end.rows.filter((row) => row[key] === 'no decay').length], end.counts[key], 'the sums are the rows counted');
  assert.deepEqual(end.pieces, [{ piece: 'bias', matched: 5, alpha: 1, counted: 1 }, { piece: 'LayerNorm.weight', matched: 0, alpha: 1, counted: 1 }]);
  assert.deepEqual([end.mistaken, end.shippedSum, end.mistakenNote, end.shapeSum, end.check, end.refused, end.practice], [NORMS, 1, 1, 1, 1, 1, 1]);
  assert.deepEqual(end.pull, { alpha: 1, steps: 20000, left: kept(20000, data.rate, data.decay), total: 20000, kept: '0.5488' });
});

test('every sampled moment is consistent: twelve rows, values in range, and steps that only add', () => {
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const at = scene(t);
    assert.ok(at.caption.length > 20, `caption at ${t}`);
    assert.equal(at.rows.length, 12);
    const values = [...at.rows.flatMap((row) => [row.shown, row.hit, row.shippedShown, row.dimsShown, row.shapeShown, row.differs, row.sparingShown]),
      ...at.pieces.flatMap((piece) => [piece.alpha, piece.counted]), at.shippedSum, at.mistakenNote, at.shapeSum, at.pull.alpha, at.check, at.refused, at.practice];
    for (const value of values) assert.ok(value >= 0 && value <= 1);
    if (before) values.forEach((value, index) => assert.ok(value >= before[index], `nothing is taken back at ${t}`));
    before = values;
  }
  assert.ok(scene(0).rows.every((row) => row.shown === 0));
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

const drawnAt = (seconds) => { const out = motionRecorder(W, H); drawScene(out.ctx, scene(seconds)); return out; };
const rising = (values, what) => values.forEach((value, step) => step === 0 || assert.ok(value >= values[step - 1] - 1e-9, `${what} only goes one way`));
const distinct = (values) => new Set(values.map((value) => value.toFixed(2))).size;
const momentsIn = (beat) => { const out = []; for (let t = beat.start; t < beat.start + beat.duration - 1e-6; t += 0.02) out.push(t); return out; };
const rowY = (index) => ROW_Y + index * ROW_STEP;
const n = trace.parameters.length;
const finalRows = scene(timeline.duration).rows;

test('the rows drop in one after another, and the picture of each shape grows out from the left', () => {
  const firsts = trace.parameters.map((parameter, index) => {
    const ys = [];
    const widths = [];
    let first = null;
    for (const t of momentsIn(beatOf('intro'))) {
      const drawn = drawnAt(t);
      const name = drawn.texts.find((item) => item.text === parameter.name && item.x === LEFT && item.alpha > 0);
      if (name) { ys.push(name.y); first ??= t; }
      const picture = drawn.rects.find((item) => item.x === ICON_X && near(item.y, rowY(index) + (parameter.dims >= 2 ? 2 : 6)) && item.color === COLOR.dim && item.alpha > 0);
      if (picture) {
        widths.push(picture.w);
        assert.equal(picture.h, parameter.dims >= 2 ? 12 : 3, 'a block for a matrix, a line for a vector');
      }
    }
    rising(ys, parameter.name);
    assert.ok(distinct(ys) >= 5 && near(ys[0], rowY(index) + 12 - DROP, 0.5) && near(ys[ys.length - 1], rowY(index) + 12), `${parameter.name} is seen dropping in`);
    rising(widths, `the picture of ${parameter.name}`);
    assert.ok(distinct(widths) >= 5 && widths[0] < ICON_W * 0.2 && near(widths[widths.length - 1], ICON_W), `the picture of ${parameter.name} is seen growing out`);
    return first;
  });
  rising(firsts, 'the rows come in order');
  assert.equal(new Set(firsts).size, n);
});

test('an amber box walks down the names at a steady pace as the old list is tried, and each mark grows as the box reaches its name', () => {
  const list = beatOf('list');
  const walks = [[], []];
  const marks = new Map();
  for (const t of momentsIn(list)) {
    const local = t - list.start;
    const drawn = drawnAt(t);
    const box = drawn.strokes.find((item) => item.color === COLOR.amber && near(item.x, CELL.x) && near(item.w, CELL.w));
    const boxRow = box ? (box.y - ROW_Y - CELL.dy) / ROW_STEP : null;
    if (box) {
      const second = local >= SECOND_AT;
      const expectedRow = second ? Math.min(n - 1, (local - SECOND_AT) / (SECOND_FOR / (n - 1))) : Math.min(n - 1, (local - SCAN_AT) / SCAN_EVERY);
      assert.ok(near(boxRow, expectedRow, 1e-6), `the box walks at a steady pace at ${local.toFixed(2)}`);
      walks[second ? 1 : 0].push(boxRow);
    }
    for (const mark of drawn.rects.filter((item) => near(item.x, LEFT - 10) && item.w === 4 && item.color === COLOR.amber && item.alpha > 0)) {
      const index = Math.round((mark.y + mark.h / 2 - ROW_Y - 8) / ROW_STEP);
      assert.ok(near(mark.y + mark.h / 2, rowY(index) + 8, 1e-6), 'a mark grows from its middle');
      if (!marks.has(index)) {
        marks.set(index, []);
        assert.ok(boxRow !== null && boxRow >= index - 1e-6 && local < SECOND_AT, `the mark of row ${index} waits for the box to reach it`);
      }
      marks.get(index).push(mark.h);
    }
  }
  for (const walk of walks) {
    rising(walk, 'the box');
    assert.ok(walk[0] < 0.5 && near(walk[walk.length - 1], n - 1) && distinct(walk) >= n, 'the box walks all the names');
  }
  const holding = trace.parameters.map((parameter, index) => (parameter.name.includes(trace.pieces[0].piece) ? index : -1)).filter((index) => index >= 0);
  assert.deepEqual([...marks.keys()], holding, `only the names holding "${trace.pieces[0].piece}" are marked, in order, and the second piece marks none`);
  for (const [index, heights] of marks) {
    rising(heights, `the mark of row ${index}`);
    assert.ok(distinct(heights) >= 5 && near(heights[heights.length - 1], 10), `the mark of row ${index} is seen growing`);
  }
});

test('the groups grow out of their columns row by row, filled for decay and an outline for none', () => {
  for (const [key, x, kind, colorOf] of [
    ['shipped', SHIPPED_X, 'shipped', (row) => (row.mistaken ? COLOR.red : COLOR.amber)],
    ['byShape', BY_SHAPE_X, 'shape', () => COLOR.green],
    ['sparing', SPARING_X, 'practice', () => COLOR.tint]]) {
    const firsts = finalRows.map((row, index) => {
      const filled = row[key] === 'decay';
      const widths = [];
      let first = null;
      for (const t of momentsIn(beatOf(kind))) {
        const drawn = drawnAt(t);
        const shape = (filled ? drawn.rects : drawn.strokes).find((item) => near(item.x, filled ? x : x + 0.5) && near(item.y, filled ? rowY(index) : rowY(index) + 0.5) && item.color === colorOf(row) && item.alpha > 0);
        if (shape) { widths.push(shape.w); first ??= t; }
      }
      const full = filled ? CHIP_W : CHIP_W - 1;
      rising(widths, `the ${key} group of ${row.name}`);
      assert.ok(distinct(widths) >= 5 && widths[0] < full * 0.2 && near(widths[widths.length - 1], full), `the ${key} group of ${row.name} is seen growing out`);
      return first;
    });
    rising(firsts, `the ${key} groups come row by row`);
    assert.equal(new Set(firsts).size, n);
  }
});

test('as the length of each shape is counted, its picture turns green from the left and the length drops into place', () => {
  trace.parameters.forEach((parameter, index) => {
    const y = rowY(index) + (parameter.dims >= 2 ? 2 : 6);
    const widths = [];
    const ys = [];
    for (const t of momentsIn(beatOf('shape'))) {
      const drawn = drawnAt(t);
      const green = drawn.rects.find((item) => item.x === ICON_X && near(item.y, y) && item.color === COLOR.green);
      if (green) {
        widths.push(green.w);
        if (green.w < ICON_W - 1e-9) assert.ok(drawn.rects.some((item) => item.x === ICON_X && near(item.y, y) && item.color === COLOR.dim && near(item.w, ICON_W)), 'the rest of the picture stays as it was');
      }
      const length = drawn.texts.find((item) => item.text === `len ${parameter.dims}` && item.x === DIMS_X && item.y <= rowY(index) + 12 + 1e-9 && item.y >= rowY(index) + 12 - DROP - 1e-9 && item.alpha > 0);
      if (length) ys.push(length.y);
    }
    rising(widths, `the green of ${parameter.name}`);
    assert.ok(distinct(widths) >= 5 && widths[0] < ICON_W * 0.2 && near(widths[widths.length - 1], ICON_W), `the picture of ${parameter.name} is seen turning green`);
    rising(ys, `the length of ${parameter.name}`);
    assert.ok(distinct(ys) >= 5 && near(ys[0], rowY(index) + 12 - DROP, 0.5) && near(ys[ys.length - 1], rowY(index) + 12), `the length of ${parameter.name} drops in`);
  });
});

test('a red ring closes in on both groups of each row where the rules differ, and leaves before the step ends', () => {
  const differ = beatOf('differ');
  finalRows.forEach((row, index) => {
    const widths = [];
    const ys = [];
    for (const t of momentsIn(differ)) {
      const drawn = drawnAt(t);
      const ring = drawn.strokes.find((item) => item.color === COLOR.red && near(item.x + item.w / 2, PAIR.x + PAIR.w / 2, 1e-6) && near(item.y + item.h / 2, rowY(index) + PAIR.dy + PAIR.h / 2, 1e-6) && item.alpha > 0);
      if (ring) widths.push(ring.w);
      const label = drawn.texts.find((item) => item.text === 'differs' && item.x === DIFFERS_X && item.y <= rowY(index) + 12 + 1e-9 && item.y >= rowY(index) + 12 - DROP - 1e-9 && item.alpha > 0);
      if (label) ys.push(label.y);
    }
    if (!row.mistaken) { assert.equal(widths.length + ys.length, 0, `nothing differs for ${row.name}`); return; }
    rising(widths.map((w) => -w), `the ring on ${row.name}`);
    assert.ok(distinct(widths) >= 5 && near(widths[0], PAIR.w + 2 * CLOSE_IN, 0.6) && near(widths[widths.length - 1], PAIR.w), `the ring is seen closing in on both groups of ${row.name}`);
    rising(ys, `differs, for ${row.name}`);
    assert.ok(distinct(ys) >= 5 && near(ys[ys.length - 1], rowY(index) + 12), `differs drops in for ${row.name}`);
  });
  assert.equal(drawnAt(differ.start + differ.duration - 0.01).strokes.filter((item) => item.color === COLOR.red).length, 0, 'every ring is gone before the step ends');
});

test('a green box walks down the names before the check is stated, and a red ring closes in on the head the refused grouping forgets', () => {
  const check = beatOf('check');
  const forgotten = finalRows.findIndex((row) => trace.refused.startsWith(`${row.name} `));
  assert.equal(finalRows[forgotten].name, 'head.weight');
  const walk = [];
  const widths = [];
  let walked = null;
  let checkedAt = null;
  let ringAt = null;
  let refusedAt = null;
  for (const t of momentsIn(check)) {
    const local = t - check.start;
    const drawn = drawnAt(t);
    const box = drawn.strokes.find((item) => item.color === COLOR.green && near(item.x, CELL.x) && near(item.w, CELL.w));
    if (box) {
      const row = (box.y - ROW_Y - CELL.dy) / ROW_STEP;
      assert.ok(near(row, Math.min(n - 1, (local - CHECK_AT) / CHECK_EVERY), 1e-6), 'the box walks at a steady pace');
      walk.push(row);
      if (near(row, n - 1)) walked ??= t;
    }
    if (checkedAt === null && drawn.texts.some((item) => item.text.startsWith('check: every parameter') && item.alpha > 0)) checkedAt = t;
    const ring = drawn.strokes.find((item) => item.color === COLOR.red && near(item.x + item.w / 2, CELL.x + CELL.w / 2, 1e-6) && near(item.y + item.h / 2, rowY(forgotten) + CELL.dy + CELL.h / 2, 1e-6) && item.alpha > 0);
    if (ring) { widths.push(ring.w); ringAt ??= t; }
    if (refusedAt === null && drawn.texts.some((item) => item.text === 'a grouping without the head is refused' && item.alpha > 0)) refusedAt = t;
  }
  rising(walk, 'the box');
  assert.ok(walk[0] < 0.5 && distinct(walk) >= n && walked !== null && checkedAt > walked, 'the box walks every name before the check is stated');
  rising(widths.map((w) => -w), 'the ring');
  assert.ok(distinct(widths) >= 5 && near(widths[0], CELL.w + 2 * CLOSE_IN, 0.6) && near(widths[widths.length - 1], CELL.w), 'the ring is seen closing in on the head');
  assert.ok(near(ringAt, refusedAt, 0.03), 'the ring closes in as the refusal is stated');
  const end = drawnAt(check.start + check.duration - 0.01);
  assert.equal(end.strokes.filter((item) => item.color === COLOR.red || (item.color === COLOR.green && near(item.x, CELL.x))).length, 0, 'the box and the ring are gone before the step ends');
});

test('the lines of the figure drop into place', () => {
  const resting = drawnAt(timeline.duration).texts;
  const [first, second] = trace.pieces;
  for (const [match, kind] of [
    [(text) => text === 'the old list:', 'list'], [(text) => text === `"${first.piece}"`, 'list'], [(text) => text === `is in ${first.matched} names`, 'list'],
    [(text) => text === `"${second.piece}"`, 'list'], [(text) => text === `is in ${second.matched} names`, 'list'],
    [(text) => text === 'as shipped', 'shipped'], [(text) => text.startsWith('as shipped: '), 'shipped'], [(text) => text.endsWith('are normalization weights'), 'shipped'],
    [(text) => text === 'by shape', 'shape'], [(text) => text.startsWith('by shape: '), 'shape'],
    [(text) => text.startsWith('decay alone, after'), 'pull'],
    [(text) => text.startsWith('check: every parameter'), 'check'], [(text) => text === 'a grouping without the head is refused', 'check'],
    [(text) => text === 'sparing the embeddings', 'practice'], [(text) => text.startsWith('practice: '), 'practice']]) {
    const ys = [];
    for (const t of momentsIn(beatOf(kind))) {
      const item = drawnAt(t).texts.find((each) => match(each.text) && each.alpha > 0);
      if (item) ys.push(item.y);
    }
    const rest = resting.find((each) => match(each.text)).y;
    rising(ys, 'a line');
    assert.ok(distinct(ys) >= 5 && near(ys[0], rest - DROP, 0.5) && near(ys[ys.length - 1], rest), `a line drops ${DROP} px into place (${ys.length} samples)`);
  }
});

// ---------------------------------------------------------- further inputs

// After each rest the figure replays two further inputs (alternate-inputs.json): a small image classifier, whose
// normalization layers norm1 and norm2 an old list of bias and layer_norm.weight never names, and a small language
// model with a normalization layer after its embeddings, whose four normalization layers an old list of bias and norm
// never names. Their traces (alternate-traces.json) are what the Python suite derives from the real functions. The
// tests below hold each to what the lesson's own parameters are held to, against what is found here apart from the
// model: the groups of each rule found another way, the weight left multiplied step after step, and the captions, the
// texts and the boxes of the figure written from those.
import { createHash } from 'node:crypto';
import { frame } from './helpers/lesson-motion.mjs';
import { PREFIX } from '../scenarios/weight-decay-groups-by-parameter-shape/visuals/decayGroupsModel.js';

const alternateInputs = read('../scenarios/weight-decay-groups-by-parameter-shape/python/fixtures/alternate-inputs.json');
const alternateTraces = read('../scenarios/weight-decay-groups-by-parameter-shape/python/fixtures/alternate-traces.json');
const replayOf = (input, stored, label) => {
  const built = buildTrace(input);
  const laid = buildTimeline(built);
  return { label, data: input, trace: built, stored, timeline: laid, at: (seconds) => sceneAt(laid, built, input, seconds) };
};
const lessonReplay = replayOf(data, expected, "the lesson's parameters");
const FURTHER_LABELS = ['a small image classifier', 'a small language model with a normalization layer after its embeddings'];
const further = () => alternateInputs.map((input, index) => replayOf(input, alternateTraces[index], FURTHER_LABELS[index]));
const beatIn = (replay, kind) => replay.timeline.beats.find((beat) => beat.kind === kind);
const drawnFor = (replay, seconds) => frame(W, H, replay.at, drawScene, seconds);
// Every frame of a step, every 0.02 s, drawn once for each input.
const framesIn = (() => {
  const kept = new Map();
  return (replay, kind) => {
    const key = `${replay.label}\n${kind}`;
    if (!kept.has(key)) kept.set(key, momentsIn(beatIn(replay, kind)).map((t) => [t, drawnFor(replay, t)]));
    return kept.get(key);
  };
})();
// The colors and the places of the figure.
const INK = COLOR.ink, DIM = COLOR.dim, BG = COLOR.bg, GREEN = COLOR.green, AMBER = COLOR.amber, RED = COLOR.red, TINT = COLOR.tint, LINE = '#232c40';
const SHAPE_X = 150, BAR_X = 480, BAR_W = 200, CHIP_H = 16;

// What an input comes to, found here apart from the model: the rule by name as one search with a regular expression
// made of the pieces; the rule by shape as a stable sort by whether a shape has fewer than two numbers, cut where that
// changes; the practice's rule as those matrices but the one whose name starts with embed.; the parameters decayed by
// mistake as those the search misses that the sort puts after the cut; and the grouping that forgets the head, every
// name counted over its groups.
const escaped = (piece) => piece.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const studyOf = (input) => {
  const names = input.parameters.map(({ name }) => name);
  const pattern = new RegExp(input.pieces.map(escaped).join('|'));
  const sorted = [...input.parameters].sort((a, b) => Number(a.shape.length < 2) - Number(b.shape.length < 2));
  const cut = sorted.findIndex(({ shape }) => shape.length < 2);
  const matrices = (cut < 0 ? sorted : sorted.slice(0, cut)).map(({ name }) => name);
  const byName = names.filter((name) => !pattern.test(name));
  const sparing = matrices.filter((name) => !name.startsWith('embed.'));
  const mistaken = byName.filter((name) => !matrices.includes(name));
  const forgets = [...matrices.slice(0, -1), ...names.filter((name) => !matrices.includes(name))];
  const missing = names.map((name) => [name, forgets.filter((entry) => entry === name).length]).find(([, times]) => times !== 1) ?? null;
  return { names, matrices, byName, sparing, mistaken, missing, hits: input.pieces.map((piece) => names.filter((name) => name.indexOf(piece) >= 0).length) };
};
// What decay alone leaves of a weight: one multiplication after another, for a run short enough to do so here; for a
// longer one, e to the steps times the log of what one step keeps.
const leftOf = ({ steps, rate, decay }) => {
  if (steps > 200000) return Math.exp(steps * Math.log1p(-rate * decay));
  let weight = 1;
  for (let step = 0; step < steps; step += 1) weight *= 1 - rate * decay;
  return weight;
};
// The four places the trace keeps: the multiplication, step after step, written to four places, which the limits keep
// from a tie; for a run too long to multiply here, the power itself, which the claims below hold to e to the steps
// times the log.
const placesOf = (input) => (input.steps > 200000 ? (1 - input.rate * input.decay) ** input.steps : leftOf(input)).toFixed(4);
// The percent of a weight that decay alone leaves, from e to the steps times the log of what one step keeps.
const percentOf = (input) => Math.round(Math.exp(input.steps * Math.log1p(-input.rate * input.decay)) * 100);
const tupleOf = (shape) => `(${shape.join(', ')}${shape.length === 1 ? ',' : ''})`;
const wordOf = (decayed) => (decayed ? 'decay' : 'no decay');
// The trace an input gives, written here from what it comes to.
const expectedOf = (input) => {
  const s = studyOf(input);
  const sizes = (group) => [group.length, s.names.length - group.length];
  return {
    pieces: input.pieces.map((piece, index) => ({ piece, matched: s.hits[index] })),
    parameters: input.parameters.map(({ name, shape }) => ({ name, shape, shapeText: tupleOf(shape), dims: shape.length, values: shape.reduce((product, size) => product * size, 1),
      shipped: wordOf(s.byName.includes(name)), byShape: wordOf(s.matrices.includes(name)), sparing: wordOf(s.sparing.includes(name)) })),
    counts: { shipped: sizes(s.byName), byShape: sizes(s.matrices), sparing: sizes(s.sparing) },
    mistaken: s.mistaken,
    steps: input.steps,
    kept: placesOf(input),
    refused: s.missing ? `${s.missing[0]} is in the groups ${s.missing[1]} times, and has to be there exactly once` : null,
  };
};
// The weight of a normalization layer: a name that ends in weight, after a layer named with ln at its start or after
// _, or with norm; and the layers of the parameters decayed by mistake, each once, in the order of the model.
const normWeight = (name) => { const parts = name.split('.'); return parts.length > 1 && parts[parts.length - 1] === 'weight' && /(^|_)ln|norm/i.test(parts[parts.length - 2]); };
const layersOf = (names) => [...new Set(names.map((name) => name.split('.').slice(-2)[0]))];
// What the captions claim of an input, held to what its parameters come to: the first piece of the old list is in two
// or more names and the second in none; the list spares no matrix, so the two rules differ only where it decays a
// vector, two or more of them, and those are the weights of the normalization layers, every one of them; the head is
// the last matrix, so the grouping that forgets it is refused for the head; one matrix is a table of embeddings, which
// the practice spares; a step multiplies a weight by a little less than 1; and what decay alone leaves of a weight
// rounds to a percent from 1 to 99, the same from the four places the trace keeps as from the weight itself.
const claimsHold = (input, label) => {
  const s = studyOf(input);
  assert.ok(s.hits[0] >= 2 && s.hits[1] === 0, `${label}: the first piece is in ${s.hits[0]} names, the second in none`);
  assert.ok(s.matrices.every((name) => s.byName.includes(name)), `${label}: the old list spares no matrix`);
  assert.ok(s.mistaken.length >= 2, `${label}: the rules differ for ${s.mistaken.length} parameters`);
  assert.deepEqual(s.names.filter(normWeight), s.mistaken, `${label}: they differ for every normalization weight, and only for those`);
  assert.equal(s.matrices[s.matrices.length - 1], 'head.weight', `${label}: the head is the last matrix`);
  assert.deepEqual(s.missing, ['head.weight', 0], `${label}: so the grouping that forgets it is refused for the head`);
  assert.equal(s.matrices.filter((name) => name.startsWith('embed.')).length, 1, `${label}: one matrix is a table of embeddings`);
  assert.ok(s.sparing.length === s.matrices.length - 1 && s.sparing.length >= 2, `${label}: which the practice spares`);
  const pull = input.rate * input.decay;
  assert.ok(pull >= 1e-10 && pull <= 0.001, `${label}: a step multiplies a weight by ${1 - pull}, a little less than 1`);
  const percent = percentOf(input);
  assert.ok(percent >= 1 && percent <= 99, `${label}: decay alone leaves ${percent}% of a weight`);
  assert.equal(Math.round(Number(placesOf(input)) * 100), percent, `${label}: the four places the trace keeps give the same percent`);
  assert.ok(Math.abs(Number(placesOf(input)) - Math.exp(input.steps * Math.log1p(-pull))) <= 0.000051, label);
};
// Thousands with commas, and a list of layers, written here apart from the model.
const commas = (count) => String(count).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
const inWords = (items) => (items.length === 1 ? items[0] : (items.length === 2 ? `${items[0]} and ${items[1]}` : `${items.slice(0, -1).join(', ')}, and ${items[items.length - 1]}`));
// The eight captions, written here from what the input holds and what it comes to.
const captionsFor = (input) => {
  const s = studyOf(input);
  const all = s.names.length;
  return [
    `The ${all} parameters of a small model. Each has a name and a shape: two numbers for a matrix, one for a vector, such as a bias or the weight of a normalization layer.`,
    `What shipped goes by name, with a list from an older project. Its piece ${input.pieces[0]} is in ${s.hits[0]} names. Its piece ${input.pieces[1]} is in ${s.hits[1]}: this model calls its normalization layers ${inWords(layersOf(s.mistaken))}.`,
    `So ${all - s.byName.length} parameters get no decay and ${s.byName.length} get it. ${s.mistaken.length} of those ${s.byName.length} are normalization weights, and nothing in the run says so.`,
    `The worked example counts the dimensions of a shape. Two or more: a matrix, which gets decay. Fewer: no decay. That gives ${s.matrices.length} parameters with decay and ${all - s.matrices.length} without.`,
    `The two rules differ for ${s.mistaken.length} parameters: ${s.mistaken.join(', ')}. As shipped they were decayed by mistake.`,
    `Each step multiplies a decayed weight by a little less than 1. With nothing to push back, ${percentOf(input)}% of it is left after ${commas(input.steps)} steps.`,
    `Whatever the rule, every parameter has to be in the groups exactly once. A grouping that forgets the head is refused: ${s.missing[0]} is in the groups ${s.missing[1]} times, and has to be there exactly once.`,
    `Practice variation: some recipes keep decay off the embeddings as well. Their table is a matrix, so that takes a name: ${s.sparing.length} parameters with decay, and ${all - s.sparing.length} without.`,
  ];
};
// Every text of the finished picture, written here from what the input comes to: what it says, where it stands, its color.
const finishedTextsFor = (input) => {
  const s = studyOf(input);
  const [first, second] = input.pieces;
  const out = [['weight decay for the matrices, and for nothing else', LEFT, 30, INK], ['the old list:', LEFT, 54, DIM], [`"${first}"`, 130, 54, AMBER],
    [`is in ${s.hits[0]} names`, 176, 54, AMBER], [`"${second}"`, 300, 54, AMBER], [`is in ${s.hits[1]} names`, 436, 54, RED],
    ['parameter', LEFT, 80, DIM], ['shape', SHAPE_X, 80, DIM], ['as shipped', SHIPPED_X, 80, AMBER], ['by shape', BY_SHAPE_X, 80, GREEN], ['sparing the embeddings', SPARING_X, 80, TINT]];
  input.parameters.forEach(({ name, shape }, index) => {
    const y = ROW_Y + index * ROW_STEP + 12;
    const wrong = s.mistaken.includes(name);
    out.push([name, LEFT, y, INK], [tupleOf(shape), SHAPE_X, y, DIM], [`len ${shape.length}`, DIMS_X, y, GREEN]);
    for (const [decayed, x, color] of [[s.byName.includes(name), SHIPPED_X, wrong ? RED : AMBER], [s.matrices.includes(name), BY_SHAPE_X, GREEN], [s.sparing.includes(name), SPARING_X, TINT]]) {
      out.push([wordOf(decayed), x + CHIP_W / 2, y, decayed ? BG : color]);
    }
    if (wrong) out.push(['differs', DIFFERS_X, y, RED]);
  });
  const all = s.names.length;
  out.push([`as shipped: ${s.byName.length} with decay, ${all - s.byName.length} without`, LEFT, 360, AMBER],
    [`${s.mistaken.length} of the ${s.byName.length} are normalization weights`, 330, 360, RED],
    [`by shape:   ${s.matrices.length} with decay, ${all - s.matrices.length} without`, LEFT, 378, GREEN],
    [`decay alone, after ${commas(input.steps)} steps, leaves ${percentOf(input)}% of a weight`, LEFT, 396, RED],
    ['check: every parameter is in the groups exactly once', LEFT, 414, GREEN], ['a grouping without the head is refused', 400, 414, RED],
    [`practice: the embeddings are spared too, by name: ${s.sparing.length} with decay, ${all - s.sparing.length} without`, LEFT, 432, AMBER],
    ['a matrix', LEFT + 38, 459, DIM], ['a vector', 178, 459, DIM], ['decay', 282, 459, BG], ['no decay', 348, 459, DIM], ['decay', 428, 459, BG], ['decayed by mistake', 456, 459, DIM]);
  return out;
};
const byText = (a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] - b[1] || a[2] - b[2]);
const sameTexts = (drawn, wanted, what) => {
  const got = drawn.filter((item) => item.alpha > 0).map((item) => [item.text, item.x, item.y, item.color]).sort(byText);
  const want = [...wanted].sort(byText);
  assert.deepEqual(got.map(([text, , , color]) => [text, color]), want.map(([text, , , color]) => [text, color]), `${what}: the texts and their colors`);
  got.forEach(([text, x, y], index) => assert.ok(near(x, want[index][1], 1e-6) && near(y, want[index][2], 1e-6), `${what}: "${text}" stands at ${want[index][1]}, ${want[index][2]}`));
  assert.ok(drawn.every((item) => item.alpha === 1), `${what}: every text is drawn solid`);
};
// The boxes of the finished picture, in the order they are drawn: the background; for each row the mark of a name that
// holds the first piece, the picture of its shape, green once its length is counted, and its three groups, filled for
// decay; the weight left in its bar; and the key. Then the outline of each group with no decay, the bar's, and the key's.
const sameShapes = (drawn, input, what) => {
  const s = studyOf(input);
  const rects = [[0, 0, W, H, BG, 1]];
  const strokes = [];
  input.parameters.forEach(({ name, shape }, index) => {
    const y = ROW_Y + index * ROW_STEP;
    if (name.includes(input.pieces[0])) rects.push([LEFT - 10, y + 3, 4, 10, AMBER, 1]);
    rects.push(shape.length >= 2 ? [ICON_X, y + 2, ICON_W, 12, GREEN, 1] : [ICON_X, y + 6, ICON_W, 3, GREEN, 1]);
    for (const [decayed, x, color] of [[s.byName.includes(name), SHIPPED_X, s.mistaken.includes(name) ? RED : AMBER], [s.matrices.includes(name), BY_SHAPE_X, GREEN], [s.sparing.includes(name), SPARING_X, TINT]]) {
      if (decayed) rects.push([x, y, CHIP_W, CHIP_H, color, 1]);
      else strokes.push([x + 0.5, y + 0.5, CHIP_W - 1, CHIP_H - 1, color, 1]);
    }
  });
  strokes.push([BAR_X + 0.5, 386.5, BAR_W - 1, 11, LINE, 1]);
  rects.push([BAR_X, 386, BAR_W * leftOf(input), 12, RED, 1], [LEFT, 449, 30, 12, DIM, 1], [140, 454, 30, 3, DIM, 1], [262, 448, 40, 14, DIM, 1], [408, 448, 40, 14, RED, 1]);
  strokes.push([318.5, 448.5, 59, 13, DIM, 1]);
  for (const [kind, got, want] of [['boxes', drawn.rects, rects], ['outlines', drawn.strokes, strokes]]) {
    assert.deepEqual(got.map((item) => [item.color, item.alpha]), want.map((item) => [item[4], item[5]]), `${what}: the ${kind}, in order, their colors and how solid`);
    got.forEach((item, index) => assert.ok(['x', 'y', 'w', 'h'].every((key, place) => near(item[key], want[index][place], 1e-3)), `${what}: ${kind} ${index} stands at ${want[index].slice(0, 4).join(', ')}`));
  }
  assert.equal(drawn.paths.length, 0, what);
};
const sizeOf = (font) => Number(/([0-9.]+)px/.exec(font)[1]);
// A text's box as the audits measure it: 0.6 em a character, from 0.78 of its size above the baseline to 0.22 below.
const boxOf = (item) => {
  const width = item.text.length * 0.6 * sizeOf(item.font);
  const left = item.align === 'center' ? item.x - width / 2 : (item.align === 'right' ? item.x - width : item.x);
  return { text: item.text, x: item.x, y: item.y, left, right: left + width, top: item.y - 0.78 * sizeOf(item.font), bottom: item.y + 0.22 * sizeOf(item.font) };
};
const clear = (a, b) => a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top;
const onCanvas = (box) => box.left >= 0 && box.right <= W && box.top >= 0 && box.bottom <= H;
// At the end of each step every text that is shown keeps on the canvas, and no two touch; a name ends inside the box
// that walks the names, a shape before its picture, and the line of the pull before its bar.
const keepsApart = (replay, what) => {
  for (const beat of replay.timeline.beats) {
    const drawn = drawnFor(replay, beat.start + beat.duration - 1e-6);
    const still = drawn.texts.filter((item) => item.alpha > 0).map(boxOf);
    for (const box of still) assert.ok(onCanvas(box), `${what}, end of ${beat.kind}: "${box.text}" on the canvas`);
    still.forEach((one, index) => still.slice(index + 1).forEach((other) => assert.ok(clear(one, other), `${what}, end of ${beat.kind}: "${one.text}" and "${other.text}" do not touch`)));
    for (const box of still.filter((item) => item.y > 80 && item.y < 350)) {
      if (box.x === LEFT) assert.ok(box.right <= CELL.x + CELL.w, `${what}: ${box.text} ends inside the box that walks the names`);
      if (box.x === SHAPE_X) assert.ok(box.right <= ICON_X - 4, `${what}: ${box.text} ends before its picture`);
    }
    const pull = still.find((box) => box.text.startsWith('decay alone, after'));
    if (pull) assert.ok(pull.right <= BAR_X - 4, `${what}: the line of the pull ends before its bar`);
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

const PUBLISHED = [
  "The 12 parameters of a small model. Each has a name and a shape: two numbers for a matrix, one for a vector, such as a bias or the weight of a normalization layer.",
  "What shipped goes by name, with a list from an older project. Its piece bias is in 5 names. Its piece LayerNorm.weight is in 0: this model calls its normalization layers ln_1, ln_2, and ln_f.",
  "So 5 parameters get no decay and 7 get it. 3 of those 7 are normalization weights, and nothing in the run says so.",
  "The worked example counts the dimensions of a shape. Two or more: a matrix, which gets decay. Fewer: no decay. That gives 4 parameters with decay and 8 without.",
  "The two rules differ for 3 parameters: h.0.ln_1.weight, h.0.ln_2.weight, ln_f.weight. As shipped they were decayed by mistake.",
  "Each step multiplies a decayed weight by a little less than 1. With nothing to push back, 55% of it is left after 20,000 steps.",
  "Whatever the rule, every parameter has to be in the groups exactly once. A grouping that forgets the head is refused: head.weight is in the groups 0 times, and has to be there exactly once.",
  "Practice variation: some recipes keep decay off the embeddings as well. Their table is a matrix, so that takes a name: 3 parameters with decay, and 9 without.",
];
const PUBLISHED_TEXTS = [
  ["weight decay for the matrices, and for nothing else",28,30,"#e9edf6"],
  ["the old list:",28,54,"#9aa5bd"],
  ["\"bias\"",130,54,"#f0b94b"],
  ["is in 5 names",176,54,"#f0b94b"],
  ["\"LayerNorm.weight\"",300,54,"#f0b94b"],
  ["is in 0 names",436,54,"#e2606c"],
  ["parameter",28,80,"#9aa5bd"],
  ["shape",150,80,"#9aa5bd"],
  ["as shipped",350,80,"#f0b94b"],
  ["by shape",450,80,"#62d98a"],
  ["sparing the embeddings",610,80,"#b78cff"],
  ["embed.weight",28,104,"#e9edf6"],
  ["(1000, 32)",150,104,"#9aa5bd"],
  ["len 2",278,104,"#62d98a"],
  ["decay",383,104,"#0d1119"],
  ["decay",483,104,"#0d1119"],
  ["no decay",643,104,"#b78cff"],
  ["h.0.ln_1.weight",28,125,"#e9edf6"],
  ["(32,)",150,125,"#9aa5bd"],
  ["len 1",278,125,"#62d98a"],
  ["decay",383,125,"#0d1119"],
  ["no decay",483,125,"#62d98a"],
  ["differs",530,125,"#e2606c"],
  ["no decay",643,125,"#b78cff"],
  ["h.0.ln_1.bias",28,146,"#e9edf6"],
  ["(32,)",150,146,"#9aa5bd"],
  ["len 1",278,146,"#62d98a"],
  ["no decay",383,146,"#f0b94b"],
  ["no decay",483,146,"#62d98a"],
  ["no decay",643,146,"#b78cff"],
  ["h.0.attn.weight",28,167,"#e9edf6"],
  ["(96, 32)",150,167,"#9aa5bd"],
  ["len 2",278,167,"#62d98a"],
  ["decay",383,167,"#0d1119"],
  ["decay",483,167,"#0d1119"],
  ["decay",643,167,"#0d1119"],
  ["h.0.attn.bias",28,188,"#e9edf6"],
  ["(96,)",150,188,"#9aa5bd"],
  ["len 1",278,188,"#62d98a"],
  ["no decay",383,188,"#f0b94b"],
  ["no decay",483,188,"#62d98a"],
  ["no decay",643,188,"#b78cff"],
  ["h.0.ln_2.weight",28,209,"#e9edf6"],
  ["(32,)",150,209,"#9aa5bd"],
  ["len 1",278,209,"#62d98a"],
  ["decay",383,209,"#0d1119"],
  ["no decay",483,209,"#62d98a"],
  ["differs",530,209,"#e2606c"],
  ["no decay",643,209,"#b78cff"],
  ["h.0.ln_2.bias",28,230,"#e9edf6"],
  ["(32,)",150,230,"#9aa5bd"],
  ["len 1",278,230,"#62d98a"],
  ["no decay",383,230,"#f0b94b"],
  ["no decay",483,230,"#62d98a"],
  ["no decay",643,230,"#b78cff"],
  ["h.0.mlp.weight",28,251,"#e9edf6"],
  ["(128, 32)",150,251,"#9aa5bd"],
  ["len 2",278,251,"#62d98a"],
  ["decay",383,251,"#0d1119"],
  ["decay",483,251,"#0d1119"],
  ["decay",643,251,"#0d1119"],
  ["h.0.mlp.bias",28,272,"#e9edf6"],
  ["(128,)",150,272,"#9aa5bd"],
  ["len 1",278,272,"#62d98a"],
  ["no decay",383,272,"#f0b94b"],
  ["no decay",483,272,"#62d98a"],
  ["no decay",643,272,"#b78cff"],
  ["ln_f.weight",28,293,"#e9edf6"],
  ["(32,)",150,293,"#9aa5bd"],
  ["len 1",278,293,"#62d98a"],
  ["decay",383,293,"#0d1119"],
  ["no decay",483,293,"#62d98a"],
  ["differs",530,293,"#e2606c"],
  ["no decay",643,293,"#b78cff"],
  ["ln_f.bias",28,314,"#e9edf6"],
  ["(32,)",150,314,"#9aa5bd"],
  ["len 1",278,314,"#62d98a"],
  ["no decay",383,314,"#f0b94b"],
  ["no decay",483,314,"#62d98a"],
  ["no decay",643,314,"#b78cff"],
  ["head.weight",28,335,"#e9edf6"],
  ["(1000, 32)",150,335,"#9aa5bd"],
  ["len 2",278,335,"#62d98a"],
  ["decay",383,335,"#0d1119"],
  ["decay",483,335,"#0d1119"],
  ["decay",643,335,"#0d1119"],
  ["as shipped: 7 with decay, 5 without",28,360,"#f0b94b"],
  ["3 of the 7 are normalization weights",330,360,"#e2606c"],
  ["by shape:   4 with decay, 8 without",28,378,"#62d98a"],
  ["decay alone, after 20,000 steps, leaves 55% of a weight",28,396,"#e2606c"],
  ["check: every parameter is in the groups exactly once",28,414,"#62d98a"],
  ["a grouping without the head is refused",400,414,"#e2606c"],
  ["practice: the embeddings are spared too, by name: 3 with decay, 9 without",28,432,"#f0b94b"],
  ["a matrix",66,459,"#9aa5bd"],
  ["a vector",178,459,"#9aa5bd"],
  ["decay",282,459,"#0d1119"],
  ["no decay",348,459,"#9aa5bd"],
  ["decay",428,459,"#0d1119"],
  ["decayed by mistake",456,459,"#9aa5bd"],
];
const PUBLISHED_DIGEST = 'c9f94eb6af0f2f3e69cb10cccaa610436bc4fdaae548330be73072acb1fcf192';
const FURTHER_CAPTIONS = [
  [
    "The 11 parameters of a small model. Each has a name and a shape: two numbers for a matrix, one for a vector, such as a bias or the weight of a normalization layer.",
    "What shipped goes by name, with a list from an older project. Its piece bias is in 4 names. Its piece layer_norm.weight is in 0: this model calls its normalization layers norm1 and norm2.",
    "So 4 parameters get no decay and 7 get it. 2 of those 7 are normalization weights, and nothing in the run says so.",
    "The worked example counts the dimensions of a shape. Two or more: a matrix, which gets decay. Fewer: no decay. That gives 5 parameters with decay and 6 without.",
    "The two rules differ for 2 parameters: h.0.norm1.weight, h.0.norm2.weight. As shipped they were decayed by mistake.",
    "Each step multiplies a decayed weight by a little less than 1. With nothing to push back, 86% of it is left after 3,000 steps.",
    "Whatever the rule, every parameter has to be in the groups exactly once. A grouping that forgets the head is refused: head.weight is in the groups 0 times, and has to be there exactly once.",
    "Practice variation: some recipes keep decay off the embeddings as well. Their table is a matrix, so that takes a name: 4 parameters with decay, and 7 without.",
  ],
  [
    "The 12 parameters of a small model. Each has a name and a shape: two numbers for a matrix, one for a vector, such as a bias or the weight of a normalization layer.",
    "What shipped goes by name, with a list from an older project. Its piece bias is in 4 names. Its piece norm is in 0: this model calls its normalization layers embed_ln, ln_1, ln_2, and ln_f.",
    "So 4 parameters get no decay and 8 get it. 4 of those 8 are normalization weights, and nothing in the run says so.",
    "The worked example counts the dimensions of a shape. Two or more: a matrix, which gets decay. Fewer: no decay. That gives 4 parameters with decay and 8 without.",
    "The two rules differ for 4 parameters: embed_ln.weight, h.0.ln_1.weight, h.0.ln_2.weight, ln_f.weight. As shipped they were decayed by mistake.",
    "Each step multiplies a decayed weight by a little less than 1. With nothing to push back, 5% of it is left after 50,000 steps.",
    "Whatever the rule, every parameter has to be in the groups exactly once. A grouping that forgets the head is refused: head.weight is in the groups 0 times, and has to be there exactly once.",
    "Practice variation: some recipes keep decay off the embeddings as well. Their table is a matrix, so that takes a name: 3 parameters with decay, and 9 without.",
  ],
];
const REFUSALS = {
  "no input at all":
    "the input holds exactly pieces, rate, decay, steps and parameters",
  "a list in place of the input":
    "the input holds exactly pieces, rate, decay, steps and parameters",
  "an input without its steps":
    "the input holds exactly pieces, rate, decay, steps and parameters",
  "an input with a note besides":
    "the input holds exactly pieces, rate, decay, steps and parameters",
  "an input with a note in place of its steps":
    "the input holds exactly pieces, rate, decay, steps and parameters",
  "an old list of one piece":
    "the old list is [\"bias\"]: two pieces of names, each of letters, digits, _ and dots, which the figure tries one after the other",
  "an old list of three pieces":
    "the old list is [\"bias\",\"LayerNorm.weight\",\"ln_\"]: two pieces of names, each of letters, digits, _ and dots, which the figure tries one after the other",
  "an old list written as text":
    "the old list is \"bias\": two pieces of names, each of letters, digits, _ and dots, which the figure tries one after the other",
  "an empty piece":
    "the old list is [\"\",\"LayerNorm.weight\"]: two pieces of names, each of letters, digits, _ and dots, which the figure tries one after the other",
  "a piece with a space":
    "the old list is [\"bias\",\"Layer Norm\"]: two pieces of names, each of letters, digits, _ and dots, which the figure tries one after the other",
  "a piece with a dash":
    "the old list is [\"bias\",\"layer-norm\"]: two pieces of names, each of letters, digits, _ and dots, which the figure tries one after the other",
  "a piece written as a number":
    "the old list is [7,\"LayerNorm.weight\"]: two pieces of names, each of letters, digits, _ and dots, which the figure tries one after the other",
  "a first piece of 5 characters":
    "the first piece, .bias, has 5 characters: at most 4, which end in quotes before what it is in",
  "a second piece of 19 characters":
    "the second piece, LayerNorm.weight.xy, has 19 characters: at most 18, which end in quotes before what it is in",
  "a rate of 0":
    "the rate is 0: a number above 0",
  "a negative decay":
    "the decay is -0.1: a number above 0",
  "a rate written as text":
    "the rate is \"0.0003\": a number above 0",
  "a decay of true":
    "the decay is true: a number above 0",
  "a decay of null":
    "the decay is null: a number above 0",
  "a step that keeps a little less than 0.999 of a weight":
    "a step multiplies a decayed weight by 1 - 0.0100001 times 0.1, 0.99899999: the captions call it a little less than 1, at least 0.999",
  "a step that takes a little less than 1e-10 off a weight":
    "rate times decay is 9.9e-11: at least 1e-10, or rounding 1 - rate * decay could change the percent the figure writes",
  "a run of 1 step":
    "the steps are 1: a whole number from 2, which the captions count in the plural, that JavaScript holds exactly",
  "a run of 2 steps":
    "decay alone leaves 99.9940% of a weight: the bar shows what is left, a share that rounds to 1% to 99%",
  "a run of 5 steps at the strongest pull":
    "decay alone leaves 99.5010% of a weight, within 0.006 of a half: the caption rounds the four places the trace keeps, and the figure and Python round the weight itself, so they could write different percents",
  "a run of 2.5 steps":
    "the steps are 2.5: a whole number from 2, which the captions count in the plural, that JavaScript holds exactly",
  "steps written as text":
    "the steps are \"20000\": a whole number from 2, which the captions count in the plural, that JavaScript holds exactly",
  "a run of 9,007,199,254,740,991 steps":
    "decay alone leaves 0.0000% of a weight: the bar shows what is left, a share that rounds to 1% to 99%",
  "a run of 9,007,199,254,740,992 steps":
    "the steps are 9007199254740992: a whole number from 2, which the captions count in the plural, that JavaScript holds exactly",
  "one parameter":
    "the parameters are 2 to 12 records of a name and a shape: the twelfth row is the last above the sums",
  "two parameters":
    "the piece bias is in 0 names: the captions say it is in two or more",
  "thirteen parameters":
    "the parameters are 2 to 12 records of a name and a shape: the twelfth row is the last above the sums",
  "the parameters written as a record":
    "the parameters are 2 to 12 records of a name and a shape: the twelfth row is the last above the sums",
  "a parameter without its shape":
    "the parameters are 2 to 12 records of a name and a shape: the twelfth row is the last above the sums",
  "a parameter with a note besides":
    "the parameters are 2 to 12 records of a name and a shape: the twelfth row is the last above the sums",
  "a parameter with a size in place of its shape":
    "the parameters are 2 to 12 records of a name and a shape: the twelfth row is the last above the sums",
  "a parameter that is null":
    "the parameters are 2 to 12 records of a name and a shape: the twelfth row is the last above the sums",
  "a name with a space":
    "a parameter is named \"h.0.ln 1.bias\": parts of letters, digits and _ joined by dots, as PyTorch names a parameter",
  "a name that ends with a dot":
    "a parameter is named \"h.0.ln_1.\": parts of letters, digits and _ joined by dots, as PyTorch names a parameter",
  "a name with two dots in a row":
    "a parameter is named \"h.0..ln_1.bias\": parts of letters, digits and _ joined by dots, as PyTorch names a parameter",
  "an empty name":
    "a parameter is named \"\": parts of letters, digits and _ joined by dots, as PyTorch names a parameter",
  "a name written as a number":
    "a parameter is named 7: parts of letters, digits and _ joined by dots, as PyTorch names a parameter",
  "a name with a dash":
    "a parameter is named \"h.0.ln-1.bias\": parts of letters, digits and _ joined by dots, as PyTorch names a parameter",
  "a name of one part":
    "scale is decayed by mistake and is not the weight of a normalization layer, one named with ln or norm: the captions say every one is",
  "a name of 18 characters":
    "the name h.0.mlp_projs.bias has 18 characters: at most 17, which end inside the box that walks the names",
  "two parameters with the same name":
    "two parameters have the same name: each is in the groups once",
  "a shape of no dimensions":
    "the shape of h.0.ln_1.weight is []: one or two whole numbers from 1 that JavaScript holds exactly, two for a matrix and one for a vector, as the captions say",
  "a shape of three dimensions":
    "the shape of h.0.attn.weight is [3,32,32]: one or two whole numbers from 1 that JavaScript holds exactly, two for a matrix and one for a vector, as the captions say",
  "a size of 0":
    "the shape of h.0.attn.weight is [96,0]: one or two whole numbers from 1 that JavaScript holds exactly, two for a matrix and one for a vector, as the captions say",
  "a size written as text":
    "the shape of h.0.ln_1.weight is [\"32\"]: one or two whole numbers from 1 that JavaScript holds exactly, two for a matrix and one for a vector, as the captions say",
  "a size of 2.5":
    "the shape of h.0.ln_1.weight is [2.5]: one or two whole numbers from 1 that JavaScript holds exactly, two for a matrix and one for a vector, as the captions say",
  "a shape written as a number":
    "the shape of h.0.ln_1.weight is 32: one or two whole numbers from 1 that JavaScript holds exactly, two for a matrix and one for a vector, as the captions say",
  "a size of true":
    "the shape of h.0.ln_1.weight is [true]: one or two whole numbers from 1 that JavaScript holds exactly, two for a matrix and one for a vector, as the captions say",
  "a size of 9,007,199,254,740,992":
    "the shape of h.0.ln_1.weight is [9007199254740992]: one or two whole numbers from 1 that JavaScript holds exactly, two for a matrix and one for a vector, as the captions say",
  "a shape written in 13 characters":
    "the shape of embed.weight is written (99999, 9999), in 13 characters: at most 12, which end before its picture",
  "a vector of 1,000,000,000 values":
    "the shape of h.0.attn.bias is written (1000000000,), in 13 characters: at most 12, which end before its picture",
  "a first piece in no name":
    "the piece Bias is in 0 names: the captions say it is in two or more",
  "a first piece in one name":
    "the piece head is in 1 name: the captions say it is in two or more",
  "a second piece in one name":
    "the piece ln_f.weight is in 1 name: the captions say it is in none, as this model names its normalization layers another way",
  "a second piece in every name":
    "the piece . is in 12 names: the captions say it is in none, as this model names its normalization layers another way",
  "a matrix whose name holds bias":
    "the old list spares the matrix rel_bias.weight: the captions say the two rules differ only where a vector is decayed by mistake",
  "one weight decayed by mistake":
    "the old list decays 1 vector by mistake: the captions count two or more",
  "no weight decayed by mistake":
    "the old list decays 0 vectors by mistake: the captions count two or more",
  "a vector decayed by mistake that is no weight":
    "h.0.attn.scale is decayed by mistake and is not the weight of a normalization layer, one named with ln or norm: the captions say every one is",
  "a normalization layer whose shift is called beta":
    "h.0.ln_1.beta is decayed by mistake and is not the weight of a normalization layer, one named with ln or norm: the captions say every one is",
  "a weight decayed by mistake in a layer named kiln":
    "h.0.kiln.weight is decayed by mistake and is not the weight of a normalization layer, one named with ln or norm: the captions say every one is",
  "the weight of a normalization layer that is a matrix":
    "ln_f.weight is the weight of a normalization layer and is not decayed by mistake: the captions name the layers of all of them",
  "the weight of a normalization layer that the old list spares":
    "ln_bias.weight is the weight of a normalization layer and is not decayed by mistake: the captions name the layers of all of them",
  "two matrices":
    "the model has 2 matrices: at least 3, so that with the embeddings spared the practice still counts parameters with decay",
  "no table of embeddings":
    "no matrix has a name that starts with embed.: the practice spares one table of embeddings, a matrix",
  "two tables of embeddings":
    "2 matrices have a name that starts with embed.: the practice spares one table of embeddings, a matrix",
  "a last matrix that is not the head":
    "the last matrix is lm_head.weight: the captions say a grouping that forgets the head, head.weight, is refused",
  "the head before another matrix":
    "the last matrix is h.0.mlp.weight: the captions say a grouping that forgets the head, head.weight, is refused",
  "a weight left 0.005998 of a point from a half":
    "decay alone leaves 18.5060% of a weight, within 0.006 of a half: the caption rounds the four places the trace keeps, and the figure and Python round the weight itself, so they could write different percents",
  "a weight left that rounds to 100%":
    "decay alone leaves 99.7004% of a weight: the bar shows what is left, a share that rounds to 1% to 99%",
  "a weight left that rounds to 0%":
    "decay alone leaves 0.2479% of a weight: the bar shows what is left, a share that rounds to 1% to 99%",
  "a weight left on a tie at four places":
    "decay alone leaves 0.5488500000000153 of a weight, on a tie at four places: JavaScript and Python could write it apart",
  "a weight left half a millionth of a place from a tie":
    "decay alone leaves 0.5488500000500116 of a weight, on a tie at four places: JavaScript and Python could write it apart",
  "six weights decayed by mistake":
    "6 rows differ: their rings close 0.5 s apart from 0.5 s, and only 5 have closed when the rings leave at 3.2 s",
  "a last bias in row 12":
    "the last name that holds bias, ln_f.bias, is row 12: its mark grows as the walking box reaches it, and only those of the first 11 rows have grown when the count is written",
};
test('the further inputs replay what the Python solution traces, and every group, count and share is what their parameters come to', () => {
  assert.equal(alternateInputs.length, 2);
  for (const replay of [lessonReplay, ...further()]) {
    assert.deepEqual(replay.trace, replay.stored, `${replay.label}: the trace is the Python suite's`);
    assert.deepEqual(replay.trace, expectedOf(replay.data), `${replay.label}: the trace is what its parameters come to, found here another way`);
  }
});

test("the further inputs leave the lesson's own figure exactly as published", () => {
  assert.deepEqual(timeline.beats.map((beat) => beat.caption), PUBLISHED);
  const end = frame(W, H, scene, drawScene, timeline.duration);
  assert.deepEqual(end.texts.map((item) => [item.text, Math.round(item.x * 100) / 100, item.y, item.color]), PUBLISHED_TEXTS);
  assert.equal(digestOf(lessonReplay), PUBLISHED_DIGEST, 'every frame, every 0.1 s, draws what the published model drew');
});

test("each further input is another model than the lesson's, and its captions' claims hold", () => {
  const replays = [lessonReplay, ...further()];
  const features = ({ data: input, trace: built }) => [input.pieces[1], input.rate, input.steps, built.kept, built.mistaken.length, built.parameters[0].shapeText, built.parameters[1].name,
    layersOf(built.mistaken).join(' ')];
  const seen = replays.map(features);
  seen.forEach((one, first) => seen.slice(first + 1).forEach((other, offset) => one.forEach((value, which) => assert.notEqual(value, other[which],
    `${replays[first].label} and ${replays[first + 1 + offset].label} differ in feature ${which}`))));
  for (const replay of replays) claimsHold(replay.data, replay.label);
  // The classifier: eleven parameters, the piece bias in four names, its normalization weights norm1 and norm2 decayed
  // by mistake, and 86% of such a weight left after 3,000 steps. The language model: twelve, bias in four names, the
  // weights of embed_ln, ln_1, ln_2 and ln_f decayed by mistake, and 5% left after 50,000 steps.
  assert.deepEqual(further().map(({ trace: built }) => [built.parameters.length, built.pieces.map((entry) => entry.matched), built.counts, built.mistaken, built.kept]), [
    [11, [4, 0], { shipped: [7, 4], byShape: [5, 6], sparing: [4, 7] }, ['h.0.norm1.weight', 'h.0.norm2.weight'], '0.8607'],
    [12, [4, 0], { shipped: [8, 4], byShape: [4, 8], sparing: [3, 9] }, ['embed_ln.weight', 'h.0.ln_1.weight', 'h.0.ln_2.weight', 'ln_f.weight'], '0.0498'],
  ]);
  assert.deepEqual(further().map(({ data: input }) => percentOf(input)), [86, 5]);
});

test('each further input states what was found in its captions, at a reading pace, and keeps the published steps and their lengths', () => {
  further().forEach((replay, index) => {
    const captions = replay.timeline.beats.map((beat) => beat.caption);
    assert.deepEqual(captions, FURTHER_CAPTIONS[index], replay.label);
    assert.deepEqual(captions, captionsFor(replay.data), `${replay.label}: the captions are those its parameters give`);
    for (const beat of replay.timeline.beats) {
      assert.ok(beat.caption.length / beat.duration <= 60, `${replay.label}, ${beat.kind}: ${(beat.caption.length / beat.duration).toFixed(1)} characters a second`);
      assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
    }
    assert.deepEqual(replay.timeline.beats.map((beat) => [beat.kind, beat.start, beat.duration]), timeline.beats.map((beat) => [beat.kind, beat.start, beat.duration]));
    assert.deepEqual([replay.timeline.duration, replay.timeline.markers], [timeline.duration, timeline.markers]);
  });
  assert.deepEqual(timeline.beats.map((beat) => beat.caption), captionsFor(data), "the lesson's own captions are those its parameters give");
});

test('each further input: the rows drop in one after another, and the picture of each shape grows out from the left', () => {
  for (const replay of [lessonReplay, ...further()]) {
    const { label, trace: built } = replay;
    const firsts = built.parameters.map((parameter, index) => {
      const ys = [];
      const widths = [];
      let first = null;
      for (const [t, drawn] of framesIn(replay, 'intro')) {
        const name = drawn.texts.find((item) => item.text === parameter.name && item.x === LEFT && item.alpha > 0);
        if (name) { ys.push(name.y); first ??= t; }
        const picture = drawn.rects.find((item) => item.x === ICON_X && near(item.y, rowY(index) + (parameter.dims >= 2 ? 2 : 6)) && item.color === DIM && item.alpha > 0);
        if (picture) {
          widths.push(picture.w);
          assert.equal(picture.h, parameter.dims >= 2 ? 12 : 3, `${label}: a block for a matrix, a line for a vector`);
        }
      }
      rising(ys, `${label}: ${parameter.name}`);
      assert.ok(distinct(ys) >= 5 && near(ys[0], rowY(index) + 12 - DROP, 0.5) && near(ys[ys.length - 1], rowY(index) + 12), `${label}: ${parameter.name} is seen dropping in`);
      rising(widths, `${label}: the picture of ${parameter.name}`);
      assert.ok(distinct(widths) >= 5 && widths[0] < ICON_W * 0.2 && near(widths[widths.length - 1], ICON_W), `${label}: the picture of ${parameter.name} is seen growing out`);
      return first;
    });
    rising(firsts, `${label}: the rows come in order`);
    assert.equal(new Set(firsts).size, built.parameters.length, label);
  }
});

test('each further input: an amber box walks down the names at a steady pace as the old list is tried, and each mark grows as the box reaches its name, all of them before the count', () => {
  for (const replay of [lessonReplay, ...further()]) {
    const { label, trace: built } = replay;
    const rows = built.parameters.length;
    const list = beatIn(replay, 'list');
    const walks = [[], []];
    const marks = new Map();
    for (const [t, drawn] of framesIn(replay, 'list')) {
      const local = t - list.start;
      const box = drawn.strokes.find((item) => item.color === AMBER && near(item.x, CELL.x) && near(item.w, CELL.w));
      const boxRow = box ? (box.y - ROW_Y - CELL.dy) / ROW_STEP : null;
      if (box) {
        const second = local >= SECOND_AT;
        const due = second ? Math.min(rows - 1, (local - SECOND_AT) / (SECOND_FOR / (rows - 1))) : Math.min(rows - 1, (local - SCAN_AT) / SCAN_EVERY);
        assert.ok(near(boxRow, due, 1e-6), `${label}: the box walks at a steady pace at ${local.toFixed(2)}`);
        walks[second ? 1 : 0].push(boxRow);
      }
      for (const mark of drawn.rects.filter((item) => near(item.x, LEFT - 10) && item.w === 4 && item.color === AMBER && item.alpha > 0)) {
        const index = Math.round((mark.y + mark.h / 2 - ROW_Y - 8) / ROW_STEP);
        assert.ok(near(mark.y + mark.h / 2, rowY(index) + 8, 1e-6), `${label}: a mark grows from its middle`);
        if (!marks.has(index)) {
          marks.set(index, []);
          assert.ok(boxRow !== null && boxRow >= index - 1e-6 && local < SECOND_AT, `${label}: the mark of row ${index} waits for the box to reach it`);
        }
        marks.get(index).push(mark.h);
      }
    }
    for (const walk of walks) {
      rising(walk, `${label}: the box`);
      assert.ok(walk[0] < 0.5 && near(walk[walk.length - 1], rows - 1) && distinct(walk) >= rows, `${label}: the box walks all the names`);
    }
    const holding = built.parameters.map((parameter, index) => (parameter.name.includes(built.pieces[0].piece) ? index : -1)).filter((index) => index >= 0);
    assert.deepEqual([...marks.keys()], holding, `${label}: only the names holding "${built.pieces[0].piece}" are marked, in order, and the second piece marks none`);
    for (const [index, heights] of marks) {
      rising(heights, `${label}: the mark of row ${index}`);
      assert.ok(distinct(heights) >= 5 && near(heights[heights.length - 1], 10), `${label}: the mark of row ${index} is seen growing`);
    }
    const counted = framesIn(replay, 'list').find(([, drawn]) => drawn.texts.some((item) => item.text === `is in ${built.pieces[0].matched} names` && item.x === 176 && item.alpha > 0));
    const full = counted[1].rects.filter((item) => near(item.x, LEFT - 10) && item.color === AMBER && item.alpha === 1 && near(item.h, 10));
    assert.equal(full.length, holding.length, `${label}: every mark has grown when the count is written, at ${(counted[0] - list.start).toFixed(2)} s`);
  }
});

test('each further input: the groups grow out of their columns row by row, filled for decay and an outline for none', () => {
  for (const replay of [lessonReplay, ...further()]) {
    const { label } = replay;
    const rows = replay.at(replay.timeline.duration).rows;
    for (const [key, x, kind, colorOf] of [
      ['shipped', SHIPPED_X, 'shipped', (row) => (row.mistaken ? RED : AMBER)],
      ['byShape', BY_SHAPE_X, 'shape', () => GREEN],
      ['sparing', SPARING_X, 'practice', () => TINT]]) {
      const firsts = rows.map((row, index) => {
        const filled = row[key] === 'decay';
        const widths = [];
        let first = null;
        for (const [t, drawn] of framesIn(replay, kind)) {
          const shape = (filled ? drawn.rects : drawn.strokes).find((item) => near(item.x, filled ? x : x + 0.5) && near(item.y, filled ? rowY(index) : rowY(index) + 0.5) && item.color === colorOf(row) && item.alpha > 0);
          if (shape) { widths.push(shape.w); first ??= t; }
        }
        const whole = filled ? CHIP_W : CHIP_W - 1;
        rising(widths, `${label}: the ${key} group of ${row.name}`);
        assert.ok(distinct(widths) >= 5 && widths[0] < whole * 0.2 && near(widths[widths.length - 1], whole), `${label}: the ${key} group of ${row.name} is seen growing out`);
        return first;
      });
      rising(firsts, `${label}: the ${key} groups come row by row`);
      assert.equal(new Set(firsts).size, rows.length, label);
    }
  }
});

test('each further input: as the length of each shape is counted, its picture turns green from the left and the length drops into place', () => {
  for (const replay of [lessonReplay, ...further()]) {
    const { label, trace: built } = replay;
    built.parameters.forEach((parameter, index) => {
      const y = rowY(index) + (parameter.dims >= 2 ? 2 : 6);
      const widths = [];
      const ys = [];
      for (const [, drawn] of framesIn(replay, 'shape')) {
        const green = drawn.rects.find((item) => item.x === ICON_X && near(item.y, y) && item.color === GREEN);
        if (green) {
          widths.push(green.w);
          if (green.w < ICON_W - 1e-9) assert.ok(drawn.rects.some((item) => item.x === ICON_X && near(item.y, y) && item.color === DIM && near(item.w, ICON_W)), `${label}: the rest of the picture stays as it was`);
        }
        const length = drawn.texts.find((item) => item.text === `len ${parameter.dims}` && item.x === DIMS_X && item.y <= rowY(index) + 12 + 1e-9 && item.y >= rowY(index) + 12 - DROP - 1e-9 && item.alpha > 0);
        if (length) ys.push(length.y);
      }
      rising(widths, `${label}: the green of ${parameter.name}`);
      assert.ok(distinct(widths) >= 5 && widths[0] < ICON_W * 0.2 && near(widths[widths.length - 1], ICON_W), `${label}: the picture of ${parameter.name} is seen turning green`);
      rising(ys, `${label}: the length of ${parameter.name}`);
      assert.ok(distinct(ys) >= 5 && near(ys[0], rowY(index) + 12 - DROP, 0.5) && near(ys[ys.length - 1], rowY(index) + 12), `${label}: the length of ${parameter.name} drops in`);
    });
  }
});

test('each further input: a red ring closes in on both groups of each row where the rules differ, one after another, and every ring is gone before the step ends', () => {
  for (const replay of [lessonReplay, ...further()]) {
    const { label } = replay;
    const differ = beatIn(replay, 'differ');
    const closed = [];
    replay.at(replay.timeline.duration).rows.forEach((row, index) => {
      const widths = [];
      const ys = [];
      let shut = null;
      for (const [t, drawn] of framesIn(replay, 'differ')) {
        const ring = drawn.strokes.find((item) => item.color === RED && near(item.x + item.w / 2, PAIR.x + PAIR.w / 2, 1e-6) && near(item.y + item.h / 2, rowY(index) + PAIR.dy + PAIR.h / 2, 1e-6) && item.alpha > 0);
        if (ring) {
          widths.push(ring.w);
          if (near(ring.w, PAIR.w) && ring.alpha === 1) shut ??= t;
        }
        const named = drawn.texts.find((item) => item.text === 'differs' && item.x === DIFFERS_X && item.y <= rowY(index) + 12 + 1e-9 && item.y >= rowY(index) + 12 - DROP - 1e-9 && item.alpha > 0);
        if (named) ys.push(named.y);
      }
      if (!row.mistaken) { assert.equal(widths.length + ys.length, 0, `${label}: nothing differs for ${row.name}`); return; }
      rising(widths.map((w) => -w), `${label}: the ring on ${row.name}`);
      assert.ok(distinct(widths) >= 5 && near(widths[0], PAIR.w + 2 * CLOSE_IN, 0.6) && shut !== null, `${label}: the ring is seen closing in on both groups of ${row.name}, and is shut before the rings leave`);
      rising(ys, `${label}: differs, for ${row.name}`);
      assert.ok(distinct(ys) >= 5 && near(ys[ys.length - 1], rowY(index) + 12), `${label}: differs drops in for ${row.name}`);
      closed.push(shut);
    });
    rising(closed, `${label}: the rings close one after another`);
    assert.equal(new Set(closed).size, closed.length, label);
    assert.equal(drawnFor(replay, differ.start + differ.duration - 0.01).strokes.filter((item) => item.color === RED).length, 0, `${label}: every ring is gone before the step ends`);
  }
});

test('each further input: a green box walks down the names before the check is stated, and a red ring closes in on the head the refused grouping forgets', () => {
  for (const replay of [lessonReplay, ...further()]) {
    const { label, trace: built } = replay;
    const rows = built.parameters.length;
    const check = beatIn(replay, 'check');
    const forgotten = built.parameters.findIndex((row) => built.refused.startsWith(`${row.name} `));
    assert.equal(built.parameters[forgotten].name, 'head.weight', label);
    const walk = [];
    const widths = [];
    let walked = null;
    let checkedAt = null;
    let ringAt = null;
    let refusedAt = null;
    for (const [t, drawn] of framesIn(replay, 'check')) {
      const local = t - check.start;
      const box = drawn.strokes.find((item) => item.color === GREEN && near(item.x, CELL.x) && near(item.w, CELL.w));
      if (box) {
        const row = (box.y - ROW_Y - CELL.dy) / ROW_STEP;
        assert.ok(near(row, Math.min(rows - 1, (local - CHECK_AT) / CHECK_EVERY), 1e-6), `${label}: the box walks at a steady pace`);
        walk.push(row);
        if (near(row, rows - 1)) walked ??= t;
      }
      if (checkedAt === null && drawn.texts.some((item) => item.text.startsWith('check: every parameter') && item.alpha > 0)) checkedAt = t;
      const ring = drawn.strokes.find((item) => item.color === RED && near(item.x + item.w / 2, CELL.x + CELL.w / 2, 1e-6) && near(item.y + item.h / 2, rowY(forgotten) + CELL.dy + CELL.h / 2, 1e-6) && item.alpha > 0);
      if (ring) { widths.push(ring.w); ringAt ??= t; }
      if (refusedAt === null && drawn.texts.some((item) => item.text === 'a grouping without the head is refused' && item.alpha > 0)) refusedAt = t;
    }
    rising(walk, `${label}: the box`);
    assert.ok(walk[0] < 0.5 && distinct(walk) >= rows && walked !== null && checkedAt > walked, `${label}: the box walks every name before the check is stated`);
    rising(widths.map((w) => -w), `${label}: the ring`);
    assert.ok(distinct(widths) >= 5 && near(widths[0], CELL.w + 2 * CLOSE_IN, 0.6) && near(widths[widths.length - 1], CELL.w), `${label}: the ring is seen closing in on the head`);
    assert.ok(near(ringAt, refusedAt, 0.03), `${label}: the ring closes in as the refusal is stated`);
    const end = drawnFor(replay, check.start + check.duration - 0.01);
    assert.equal(end.strokes.filter((item) => item.color === RED || (item.color === GREEN && near(item.x, CELL.x))).length, 0, `${label}: the box and the ring are gone before the step ends`);
  }
});

test('each further input: the weight of the pull shrinks step by step to what decay alone leaves, and its line and bar say so', () => {
  for (const replay of [lessonReplay, ...further()]) {
    const { label, data: input } = replay;
    const pull = beatIn(replay, 'pull');
    let before = null;
    for (let t = pull.start; t <= pull.start + pull.duration; t += 0.05) {
      const at = replay.at(t).pull;
      assert.ok(at.steps >= 0 && at.steps <= input.steps && Number.isInteger(at.steps), label);
      assert.ok(Math.abs(at.left - leftOf({ ...input, steps: at.steps })) < 1e-9, `${label}: what is left is the weight multiplied ${at.steps} times`);
      if (before) assert.ok(at.steps >= before.steps && at.left <= before.left, `${label}: the weight only shrinks at ${t}`);
      before = at;
    }
    assert.deepEqual([replay.at(pull.start).pull.steps, replay.at(pull.start).pull.left], [0, 1], label);
    const end = drawnFor(replay, pull.start + pull.duration - 0.01);
    const said = end.texts.find((item) => item.text.startsWith('decay alone, after'));
    assert.equal(said.text, `decay alone, after ${commas(input.steps)} steps, leaves ${percentOf(input)}% of a weight`, label);
    const bar = end.rects.find((item) => item.color === RED && item.x === BAR_X && item.h === 12);
    assert.ok(near(bar.w, BAR_W * leftOf(input), 1e-6), `${label}: the bar shows what is left`);
    const widths = [];
    for (const [, drawn] of framesIn(replay, 'pull')) {
      const red = drawn.rects.find((item) => item.color === RED && item.x === BAR_X && item.h === 12);
      if (red) widths.push(red.w);
    }
    rising(widths.map((w) => -w), `${label}: the bar`);
    assert.ok(distinct(widths) >= 8 && near(widths[0], BAR_W, 1e-6), `${label}: the bar is seen shrinking from a whole weight`);
  }
});

test('each further input: the lines of the figure drop into place', () => {
  for (const replay of [lessonReplay, ...further()]) {
    const { label, trace: built } = replay;
    const resting = drawnFor(replay, replay.timeline.duration).texts;
    const [first, second] = built.pieces;
    for (const [match, kind] of [
      [(text) => text === 'the old list:', 'list'], [(text) => text === `"${first.piece}"`, 'list'], [(text) => text === `is in ${first.matched} names`, 'list'],
      [(text) => text === `"${second.piece}"`, 'list'], [(text) => text === `is in ${second.matched} names`, 'list'],
      [(text) => text === 'as shipped', 'shipped'], [(text) => text.startsWith('as shipped: '), 'shipped'], [(text) => text.endsWith('are normalization weights'), 'shipped'],
      [(text) => text === 'by shape', 'shape'], [(text) => text.startsWith('by shape: '), 'shape'],
      [(text) => text.startsWith('decay alone, after'), 'pull'],
      [(text) => text.startsWith('check: every parameter'), 'check'], [(text) => text === 'a grouping without the head is refused', 'check'],
      [(text) => text === 'sparing the embeddings', 'practice'], [(text) => text.startsWith('practice: '), 'practice']]) {
      const ys = [];
      for (const [, drawn] of framesIn(replay, kind)) {
        const item = drawn.texts.find((each) => match(each.text) && each.alpha > 0);
        if (item) ys.push(item.y);
      }
      const rest = resting.find((each) => match(each.text)).y;
      rising(ys, `${label}: a line`);
      assert.ok(distinct(ys) >= 5 && near(ys[0], rest - DROP, 0.5) && near(ys[ys.length - 1], rest), `${label}: a line drops ${DROP} px into place (${ys.length} samples)`);
    }
  }
});

test('each further input: the old list is tried before its groups are shown, the shape rule before the two are compared, and nothing is taken back', () => {
  for (const replay of further()) {
    const { label } = replay;
    let before = null;
    for (let t = 0; t <= replay.timeline.duration; t += 0.05) {
      const at = replay.at(t);
      at.rows.forEach((row, index) => {
        if (index > 0) {
          for (const key of ['shown', 'shippedShown', 'dimsShown', 'shapeShown', 'sparingShown']) assert.ok(at.rows[index - 1][key] >= row[key], `${label}: ${key} goes down the rows at ${t}`);
        }
        if (row.hit > 0 || row.shippedShown > 0) assert.equal(row.shown, 1, `${label}: a row is there before anything is said about it at ${t}`);
        if (row.shapeShown > 0) assert.ok(row.dimsShown > 0, `${label}: the length of a shape is counted before its group appears at ${t}`);
        if (row.differs > 0) assert.ok(row.shippedShown === 1 && row.shapeShown === 1 && row.mistaken, `${label}: a difference waits for both groups at ${t}`);
      });
      const [first, second] = at.pieces;
      if (first.counted > 0) assert.ok(at.rows.filter((row) => row.name.includes(first.piece)).every((row) => row.hit === 1), `${label}: the count waits for the marks at ${t}`);
      if (second.alpha > 0) assert.equal(first.counted, 1, `${label}: one piece after the other at ${t}`);
      if (at.rows[0].shippedShown > 0) assert.equal(second.counted, 1, `${label}: the groups as shipped wait for the list at ${t}`);
      if (at.shippedSum > 0) assert.ok(at.rows.every((row) => row.shippedShown === 1), label);
      if (at.shapeSum > 0) assert.ok(at.rows.every((row) => row.shapeShown === 1), label);
      if (at.pull.alpha > 0) assert.ok(at.rows.filter((row) => row.mistaken).every((row) => row.differs === 1), `${label}: the pull is shown after the mistake at ${t}`);
      if (at.refused > 0) assert.equal(at.check, 1, label);
      if (at.practice > 0) assert.ok(at.rows.every((row) => row.sparingShown === 1), label);
      const shares = [...at.rows.flatMap((row) => [row.shown, row.hit, row.shippedShown, row.dimsShown, row.shapeShown, row.differs, row.sparingShown]),
        ...at.pieces.flatMap((piece) => [piece.alpha, piece.counted]), at.shippedSum, at.mistakenNote, at.shapeSum, at.pull.alpha, at.check, at.refused, at.practice];
      for (const value of shares) assert.ok(value >= 0 && value <= 1, `${label}: a value in range at ${t}`);
      const values = [...shares, at.pull.steps];
      if (before) values.forEach((value, index) => assert.ok(value >= before[index], `${label}: nothing is taken back at ${t}`));
      before = values;
    }
  }
});

test('each further input: every step ends on its own picture, still for its last 0.3 s, with every text that is shown solid, on the canvas and apart from the others', () => {
  for (const replay of [lessonReplay, ...further()]) {
    const { label } = replay;
    for (const beat of replay.timeline.beats) {
      const end = drawnFor(replay, beat.start + beat.duration - 1e-6);
      const rest = drawnFor(replay, beat.start + beat.duration - 0.3 + 1e-3);
      for (const key of ['rects', 'strokes', 'texts', 'paths']) assert.deepEqual(rest[key], end[key], `${label}: the end of ${beat.kind} holds still, ${key} and all, for its last 0.3 s`);
      for (const item of end.texts) assert.equal(item.alpha, 1, `${label}, end of ${beat.kind}: "${item.text}" is drawn solid`);
    }
    keepsApart(replay, label);
  }
});

test('each further input finishes on its rows, their groups, the sums, the weight left, the check and the practice, every text and box in its place', () => {
  for (const replay of [lessonReplay, ...further()]) {
    const end = drawnFor(replay, replay.timeline.duration);
    sameTexts(end.texts, finishedTextsFor(replay.data), replay.label);
    sameShapes(end, replay.data, replay.label);
    assert.equal(replay.at(replay.timeline.duration).finished, true, replay.label);
  }
});

// Inputs at the edges of the limits, each built from the lesson's parameters: the same inputs, under the same names,
// as the Python suite's. Each is drawn, or refused at the first limit it breaks.
const own = () => structuredClone(data);
const put = (changes) => ({ ...own(), ...changes });
const OWN_ROWS = data.parameters.map(({ name, shape }) => [name, shape]);
const rows = (...list) => put({ parameters: list.map(([name, shape]) => ({ name, shape })) });
// The lesson's rows, some of them renamed or reshaped: [index, name, shape] each, the shape kept when it is left out.
const replaced = (...changes) => {
  const list = OWN_ROWS.map(([name, shape]) => [name, [...shape]]);
  for (const [index, name, shape] of changes) list[index] = [name, shape === undefined ? list[index][1] : shape];
  return rows(...list);
};
const without = (...names) => rows(...OWN_ROWS.filter(([name]) => !names.includes(name)));
const edited = (change) => { const input = own(); change(input); return input; };
// Two blocks with a weight decayed by mistake in each of their two normalization layers, and a last one.
const TWO_BLOCKS = [['embed.weight', [1000, 32]], ['h.0.ln_1.weight', [32]], ['h.0.attn.weight', [96, 32]], ['h.0.attn.bias', [96]], ['h.0.ln_2.weight', [32]],
  ['h.1.ln_1.weight', [32]], ['h.1.attn.weight', [96, 32]], ['h.1.attn.bias', [96]], ['h.1.ln_2.weight', [32]], ['ln_f.weight', [32]], ['head.weight', [1000, 32]]];
// Every name of 17 characters, every shape written in 12, five weights decayed by mistake, and the last name that holds
// bias in row 10.
const WIDEST = [['embed.weight', [99999, 999]], ['layernorm1.weight', [999999999]], ['h.0.attn_out.bias', [999999999]], ['h.0.attn_q.weight', [99999, 999]],
  ['layernorm2.weight', [999999999]], ['h.0.mlp_up.weight', [99999, 999]], ['h.0.mlp_up_x.bias', [999999999]], ['layernorm3.weight', [999999999]],
  ['layernorm4.weight', [999999999]], ['h.0.mlp_outp.bias', [999999999]], ['layernorm5.weight', [999999999]], ['head.weight', [99999, 999]]];
const LIMIT_CASES = [
  // The input, and its fields.
  ["the lesson's parameters", own()],
  ["the lesson's parameters with every number written with a decimal point", own()],
  ['no input at all', null],
  ['a list in place of the input', []],
  ['an input without its steps', edited((input) => { delete input.steps; })],
  ['an input with a note besides', put({ note: 'from the old project' })],
  ['an input with a note in place of its steps', edited((input) => { delete input.steps; input.note = 20000; })],
  // The old list: two pieces of names, each of letters, digits, _ and dots, which end in quotes before what they are in.
  ['an old list of one piece', put({ pieces: ['bias'] })],
  ['an old list of three pieces', put({ pieces: ['bias', 'LayerNorm.weight', 'ln_'] })],
  ['an old list written as text', put({ pieces: 'bias' })],
  ['an empty piece', put({ pieces: ['', 'LayerNorm.weight'] })],
  ['a piece with a space', put({ pieces: ['bias', 'Layer Norm'] })],
  ['a piece with a dash', put({ pieces: ['bias', 'layer-norm'] })],
  ['a piece written as a number', put({ pieces: [7, 'LayerNorm.weight'] })],
  ['a first piece of 5 characters', put({ pieces: ['.bias', 'LayerNorm.weight'] })],
  ['a second piece of 18 characters', put({ pieces: ['bias', 'LayerNorm.weight.x'] })],
  ['a second piece of 19 characters', put({ pieces: ['bias', 'LayerNorm.weight.xy'] })],
  // The run: a rate and a decay above 0, whose step keeps 0.999 of a weight or more and takes 1e-10 off it or more, over
  // a whole number of steps.
  ['a rate of 0', put({ rate: 0 })],
  ['a negative decay', put({ decay: -0.1 })],
  ['a rate written as text', put({ rate: '0.0003' })],
  ['a decay of true', put({ decay: true })],
  ['a decay of null', put({ decay: null })],
  ['a step that keeps 0.999 of a weight', put({ rate: 0.01, decay: 0.1, steps: 700 })],
  ['a step that keeps a little less than 0.999 of a weight', put({ rate: 0.0100001, decay: 0.1, steps: 700 })],
  ['a step that takes 1e-10 off a weight', put({ rate: 1e-10, decay: 1, steps: 10000000000 })],
  ['a step that takes a little less than 1e-10 off a weight', put({ rate: 9.9e-11, decay: 1, steps: 10000000000 })],
  ['a run of 1 step', put({ steps: 1 })],
  ['a run of 2 steps', put({ steps: 2 })],
  ['a run of 5 steps at the strongest pull', put({ rate: 0.01, decay: 0.1, steps: 5 })],
  ['a run of 6 steps at the strongest pull', put({ rate: 0.01, decay: 0.1, steps: 6 })],
  ['a run of 2.5 steps', put({ steps: 2.5 })],
  ['steps written as text', put({ steps: '20000' })],
  ['a run of 9,007,199,254,740,991 steps', put({ steps: 9007199254740991 })],
  ['a run of 9,007,199,254,740,992 steps', put({ steps: 9007199254740992 })],
  // The parameters: 2 to 12 records of a name and a shape.
  ['one parameter', rows(['embed.weight', [1000, 32]])],
  ['two parameters', rows(['embed.weight', [1000, 32]], ['head.weight', [1000, 32]])],
  ['thirteen parameters', rows(...OWN_ROWS, ['head.bias', [1000]])],
  ['the parameters written as a record', put({ parameters: { 'embed.weight': [1000, 32] } })],
  ['a parameter without its shape', edited((input) => { delete input.parameters[3].shape; })],
  ['a parameter with a note besides', edited((input) => { input.parameters[3].note = 'fused'; })],
  ['a parameter with a size in place of its shape', edited((input) => { input.parameters[3] = { name: 'h.0.attn.weight', size: 3072 }; })],
  ['a parameter that is null', edited((input) => { input.parameters[3] = null; })],
  // Names: parts of letters, digits and _ joined by dots, of 17 characters at most, each once.
  ['a name with a space', replaced([2, 'h.0.ln 1.bias'])],
  ['a name that ends with a dot', replaced([2, 'h.0.ln_1.'])],
  ['a name with two dots in a row', replaced([2, 'h.0..ln_1.bias'])],
  ['an empty name', replaced([2, ''])],
  ['a name written as a number', replaced([2, 7])],
  ['a name with a dash', replaced([2, 'h.0.ln-1.bias'])],
  ['a name of one part', replaced([8, 'scale', [128]])],
  ['a name of 17 characters', replaced([8, 'h.0.mlp_proj.bias'])],
  ['a name of 18 characters', replaced([8, 'h.0.mlp_projs.bias'])],
  ['two parameters with the same name', replaced([6, 'h.0.ln_1.bias'])],
  // Shapes: one or two whole numbers from 1, written in 12 characters at most.
  ['a shape of no dimensions', replaced([1, 'h.0.ln_1.weight', []])],
  ['a shape of three dimensions', replaced([3, 'h.0.attn.weight', [3, 32, 32]])],
  ['a size of 0', replaced([3, 'h.0.attn.weight', [96, 0]])],
  ['a size written as text', replaced([1, 'h.0.ln_1.weight', ['32']])],
  ['a size of 2.5', replaced([1, 'h.0.ln_1.weight', [2.5]])],
  ['a shape written as a number', replaced([1, 'h.0.ln_1.weight', 32])],
  ['a size of true', replaced([1, 'h.0.ln_1.weight', [true]])],
  ['a size of 9,007,199,254,740,992', replaced([1, 'h.0.ln_1.weight', [9007199254740992]])],
  ['a shape written in 12 characters', replaced([0, 'embed.weight', [99999, 999]])],
  ['a shape written in 13 characters', replaced([0, 'embed.weight', [99999, 9999]])],
  ['a vector of 999,999,999 values', replaced([4, 'h.0.attn.bias', [999999999]])],
  ['a vector of 1,000,000,000 values', replaced([4, 'h.0.attn.bias', [1000000000]])],
  // The model as the captions tell it.
  ['a first piece in no name', put({ pieces: ['Bias', 'LayerNorm.weight'] })],
  ['a first piece in one name', put({ pieces: ['head', 'LayerNorm.weight'] })],
  ['a first piece in two names', without('h.0.ln_1.bias', 'h.0.ln_2.bias', 'ln_f.bias')],
  ['a second piece in one name', put({ pieces: ['bias', 'ln_f.weight'] })],
  ['a second piece in every name', put({ pieces: ['bias', '.'] })],
  ['a matrix whose name holds bias', replaced([3, 'rel_bias.weight'])],
  ['one weight decayed by mistake', without('h.0.ln_2.weight', 'ln_f.weight')],
  ['no weight decayed by mistake', without('h.0.ln_1.weight', 'h.0.ln_2.weight', 'ln_f.weight')],
  ['a vector decayed by mistake that is no weight', replaced([8, 'h.0.attn.scale'])],
  ['a normalization layer whose shift is called beta', replaced([2, 'h.0.ln_1.beta'])],
  ['a weight decayed by mistake in a layer named kiln', replaced([5, 'h.0.kiln.weight'])],
  ['a weight decayed by mistake in a layer named mlp_ln', replaced([1, 'h.0.mlp_ln.weight'])],
  ['a weight decayed by mistake in a layer named Norm', replaced([9, 'Norm.weight'])],
  ['the weight of a normalization layer that is a matrix', replaced([9, 'ln_f.weight', [32, 32]])],
  ['the weight of a normalization layer that the old list spares', replaced([9, 'ln_bias.weight'])],
  ['two matrices', without('h.0.attn.weight', 'h.0.attn.bias', 'h.0.mlp.weight', 'h.0.mlp.bias')],
  ['three matrices', without('h.0.mlp.weight', 'h.0.mlp.bias')],
  ['no table of embeddings', replaced([0, 'wte.weight'])],
  ['two tables of embeddings', replaced([3, 'embed.pos.weight'])],
  ['an embedding that is a vector', replaced([4, 'embed.bias'])],
  ['a last matrix that is not the head', replaced([11, 'lm_head.weight'])],
  ['the head before another matrix', rows(...OWN_ROWS.slice(0, 7), OWN_ROWS[11], ...OWN_ROWS.slice(8, 11), OWN_ROWS[7])],
  // What decay alone leaves of a weight: a share that rounds to 1% to 99%, the same in the caption, the figure and
  // Python, and written the same at four places in both languages.
  ['a weight left 0.006018 of a point from a half', put({ steps: 49730 })],
  ['a weight left 0.005998 of a point from a half', put({ steps: 56235 })],
  ['a weight left that rounds to 100%', put({ steps: 100 })],
  ['a weight left that rounds to 99%', put({ steps: 300 })],
  ['a weight left that rounds to 1%', put({ steps: 150000 })],
  ['a weight left that rounds to 0%', put({ steps: 200000 })],
  ['a weight left on a tie at four places', put({ rate: 0.0005997501767690538, decay: 1, steps: 1000 })],
  ['a weight left half a millionth of a place from a tie', put({ rate: 0.0005997501766780156, decay: 1, steps: 1000 })],
  ['a weight left two millionths of a place from a tie', put({ rate: 0.0005997501764049007, decay: 1, steps: 1000 })],
  // The figure as it moves: five rings at most, and a last mark in the first eleven rows.
  ['five weights decayed by mistake', rows(...TWO_BLOCKS)],
  ['six weights decayed by mistake', rows(TWO_BLOCKS[0], ['embed_ln.weight', [32]], ...TWO_BLOCKS.slice(1))],
  ['two weights decayed by mistake in layers of one name', rows(['embed.weight', [1000, 32]], ['h.0.ln.weight', [32]], ['h.0.attn.weight', [96, 32]], ['h.0.attn.bias', [96]],
    ['h.1.ln.weight', [32]], ['h.1.attn.weight', [96, 32]], ['h.1.attn.bias', [96]], ['head.weight', [1000, 32]])],
  ['a last bias in row 12', rows(...OWN_ROWS.slice(0, 10), OWN_ROWS[11], OWN_ROWS[10])],
  // Every name, shape and piece at its widest, with a run of eleven digits.
  ['every name, shape and piece at its widest', { pieces: ['bias', 'abcdefghijklmnopqr'], rate: 1e-10, decay: 1, steps: 10000000000, parameters: WIDEST.map(([name, shape]) => ({ name, shape })) }],
];
// The limit each refusal names, read from its words, in the model's order.
const KEYS = [
  ['fields', /^the input holds exactly /],
  ['pieces', /^the old list is /],
  ['first width', /^the first piece, /],
  ['second width', /^the second piece, /],
  ['settings', /^the (?:rate|decay) is /],
  ['pull', /^a step multiplies a decayed weight by /],
  ['faint pull', /^rate times decay is /],
  ['steps', /^the steps are /],
  ['parameters', /^the parameters are 2 to /],
  ['names', /^a parameter is named /],
  ['name width', /^the name \S+ has \d+ characters/],
  ['distinct names', /^two parameters have the same name/],
  ['shapes', /^the shape of \S+ is (?!written )/],
  ['shape width', /^the shape of \S+ is written /],
  ['first piece', /^the piece \S+ is in .+: the captions say it is in two or more$/],
  ['second piece', /^the piece \S+ is in .+: the captions say it is in none, /],
  ['spared matrix', /^the old list spares the matrix /],
  ['mistakes', /^the old list decays /],
  ['not a norm', /^\S+ is decayed by mistake and is not the weight of a normalization layer/],
  ['norm kept', /^\S+ is the weight of a normalization layer and is not decayed by mistake/],
  ['matrices', /^the model has \d+ matri(?:x|ces): /],
  ['embeddings', /^(?:no matrix has|\d+ matrices have) a name that starts with embed\.: /],
  ['head', /^the last matrix is /],
  ['half percent', /of a half: the caption rounds /],
  ['weight left', /: the bar shows what is left, a share that rounds to 1% to 99%$/],
  ['four places', /on a tie at four places: /],
  ['rings', /^\d+ rows differ: their rings close /],
  ['marks', /^the last name that holds /],
  ['captions pace', /^the caption of the step /],
];
const keyOf = (message) => {
  const found = KEYS.filter(([, pattern]) => pattern.test(message));
  assert.equal(found.length, 1, `one limit names: ${message}`);
  return found[0][0];
};

test('the further inputs are drawn only within the limits: each input at an edge is drawn, or refused with its reason', () => {
  assert.equal(PREFIX, 'these parameters cannot be drawn truthfully: ');
  assert.deepEqual([LIMIT_CASES.length, new Set(LIMIT_CASES.map(([name]) => name)).size], [100, 100]);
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
    // An input drawn at an edge is traced as it is found here, its captions say what its parameters hold, it finishes
    // on the texts and boxes they give, and it keeps every text on the canvas and apart, at the end of each step.
    assert.deepEqual(built, expectedOf(input), name);
    claimsHold(input, name);
    const replay = replayOf(input, null, name);
    assert.deepEqual(replay.timeline.beats.map((beat) => beat.caption), captionsFor(input), `${name}: the captions say what the parameters hold`);
    const end = drawnFor(replay, replay.timeline.duration);
    sameTexts(end.texts, finishedTextsFor(input), name);
    sameShapes(end, input, name);
    keepsApart(replay, name);
  }
  assert.deepEqual(refused, REFUSALS);
  assert.equal(drawn.length, 21, 'twenty-one inputs at an edge are drawn');
  assert.deepEqual(new Set(Object.values(refused).map(keyOf)), new Set(KEYS.map(([key]) => key).filter((key) => key !== 'captions pace')),
    'every limit but one refuses an input first: the one that stands behind the others');
  const named = Object.fromEntries(LIMIT_CASES);
  // JSON's 20000.0 is the number 20000: the same parameters as the lesson's.
  assert.deepEqual(buildTrace(named["the lesson's parameters with every number written with a decimal point"]), trace);
  // A name of 17 characters ends at 135.1 px, inside the box that walks the names, which ends at 140; a shape written in
  // 12 characters ends at 225.6 px, 10.4 px before its picture; the first piece in quotes ends 8.2 px before what it is
  // in, and the second 10 px before.
  assert.ok(near(LEFT + 17 * 6.3, 135.1, 1e-9) && CELL.x + CELL.w === 140 && near(SHAPE_X + 12 * 6.3, 225.6, 1e-9));
  assert.ok(near(176 - (130 + 6 * 6.3), 8.2, 1e-9) && near(436 - (300 + 20 * 6.3), 10, 1e-9));
  // The twelfth row ends at 341 px, and the first line of the sums starts at 351.81: a thirteenth would end at 362.
  assert.ok(ROW_Y + 11 * ROW_STEP + 17 + 1 <= 360 - 0.78 * 10.5 && ROW_Y + 12 * ROW_STEP + 17 + 1 > 360 - 0.78 * 10.5);
  // The fifth ring has closed by 2.9 s, before the rings leave at 3.2 s; a sixth would close at 3.4 s. The mark of the
  // eleventh row has grown by 2.4 s, when the count comes in at 2.5 s; the twelfth's would grow until 2.55 s.
  assert.ok(0.5 + 4 * 0.5 + 0.4 <= 3.2 && 0.5 + 5 * 0.5 + 0.4 > 3.2);
  assert.ok(SCAN_AT + 10 * SCAN_EVERY + 0.3 <= 2.5 && SCAN_AT + 11 * SCAN_EVERY + 0.3 > 2.5);
  for (const name of ['a name of 17 characters', 'a shape written in 12 characters', 'a second piece of 18 characters', 'five weights decayed by mistake', 'every name, shape and piece at its widest',
    'a step that keeps 0.999 of a weight', 'a step that takes 1e-10 off a weight', 'a weight left that rounds to 99%', 'a weight left that rounds to 1%']) assert.ok(drawn.includes(name), name);
});

test('the further inputs: the limit that stands behind the others refuses nothing that they let through', () => {
  // What a caption writes besides the lesson's words is a count of at most twelve parameters, two digits; the pieces of
  // the old list, of at most 4 and 18 characters; the layers and the names of at most five parameters decayed by
  // mistake, each name of at most 17 characters, so each layer of at most 10, as its name ends in .weight; a percent of
  // at most two digits; a run of at most 9,007,199,254,740,991 steps; and the refusal of the grouping that forgets the
  // head, the same for every input. With each at its widest, the captions would be read at no more than 51.52
  // characters a second, the list's the fastest, then the check's at 45.00: the pace refuses nothing the other limits
  // let through.
  const widest = { pieces: [{ piece: 'x'.repeat(4), matched: 10 }, { piece: 'x'.repeat(18), matched: 10 }], parameters: Array(12).fill(null),
    counts: { shipped: [10, 10], byShape: [10, 10], sparing: [10, 10] }, mistaken: [...'abcde'].map((letter) => `${letter.repeat(10)}.weight`),
    steps: 9007199254740991, kept: '0.9900', refused: 'head.weight is in the groups 0 times, and has to be there exactly once' };
  const paces = Object.fromEntries(buildTimeline(widest).beats.map((beat) => [beat.kind, beat.caption.length / beat.duration]));
  const fastest = Object.keys(paces).reduce((best, kind) => (paces[kind] > paces[best] ? kind : best));
  assert.equal(fastest, 'list');
  assert.ok(near(paces.list, 51.52, 0.005) && near(paces.check, 45, 0.005), `${paces.list.toFixed(2)} characters a second at most`);
  assert.ok(paces.list < 60);
  const replays = [...further(), ...LIMIT_CASES.filter(([name]) => !Object.hasOwn(REFUSALS, name)).map(([name, input]) => replayOf(input, null, name))];
  for (const replay of replays) {
    const { trace: built } = replay;
    assert.ok(built.parameters.length <= 12 && built.mistaken.length <= 5 && built.mistaken.every((name) => name.length <= 17), replay.label);
    assert.ok(layersOf(built.mistaken).every((layer) => layer.length <= 10), replay.label);
    for (const beat of replay.timeline.beats) assert.ok(beat.caption.length / beat.duration <= paces[beat.kind] + 1e-9, `${replay.label}, ${beat.kind}`);
  }
});
