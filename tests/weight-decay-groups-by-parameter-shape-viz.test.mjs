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
