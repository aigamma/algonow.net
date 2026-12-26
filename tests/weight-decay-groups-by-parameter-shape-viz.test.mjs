// The lesson animation must replay the real groups: its trace is compared
// with the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, matched, splitByName, splitByShape, splitSparingEmbeddings, checkGroups, kept, shapeText, W, H } from '../scenarios/weight-decay-groups-by-parameter-shape/visuals/decayGroupsModel.js';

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
