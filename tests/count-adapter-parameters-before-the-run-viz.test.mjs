// The lesson animation must replay the real count: its trace is compared with
// the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, targeted, estimateShipped, adapterSize, rankOf, count, stepOf, BAR_X, BAR_FULL, rowY, W, H } from '../scenarios/count-adapter-parameters-before-the-run/visuals/adapterCountModel.js';

const at = (relative) => new URL(`../scenarios/count-adapter-parameters-before-the-run/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(at('layers.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(at('expected-trace.json'), 'utf8'));
const output = fs.readFileSync(at('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(at('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const endOf = (kind) => beatOf(kind).start + beatOf(kind).duration - 0.01;
const { layers: LAYERS, targets: TARGETS, rank: RANK, hidden: HIDDEN } = data;
const SIZES = { 'block0.q': 16384, 'block0.v': 16384, 'block0.up': 40960, 'block0.down': 40960, 'block1.q': 16384, 'block1.v': 16384, 'block1.up': 40960, 'block1.down': 40960, head: 488192 };
const near = (one, other) => Math.abs(one - other) < 1e-6;
// The size of an adapter another way: build its two matrices and count their cells.
function cellsOfAdapter(rows, columns, rank) {
  const down = Array.from({ length: rank }, () => new Array(columns).fill(0));
  const up = Array.from({ length: rows }, () => new Array(rank).fill(0));
  return down.reduce((sum, row) => sum + row.length, 0) + up.reduce((sum, row) => sum + row.length, 0);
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
// The bars of one color beside the layers, read back from what was drawn: the row of each and its length.
const barsOf = (drawn, color, height) => drawn.rects.filter((rect) => rect.color === color && rect.h === height && near(rect.x, BAR_X) && rect.y < 330)
  .map((rect) => ({ row: Math.round((rect.y - rowY(0)) / (rowY(1) - rowY(0)) - 0.3), width: rect.w }));

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual(LAYERS.map(([name]) => targeted(name, TARGETS)), [false, true, true, true, true, true, true, true, true, true]);
  assert.deepEqual([targeted('block0.query', ['q']), targeted('q.norm', ['q']), targeted('head', [])], [false, false, false], 'the whole kind has to match, and it is the last part of the name');
  assert.deepEqual([estimateShipped(LAYERS, TARGETS, RANK, HIDDEN), estimateShipped(LAYERS, ['q', 'v'], RANK, HIDDEN), estimateShipped([], TARGETS, RANK, HIDDEN)], [147456, 65536, 0]);
  for (const [rows, columns, rank] of [[512, 512, 16], [2048, 512, 16], [30000, 512, 16], [7, 3, 2], [1, 9, 4], [5, 5, 0]]) assert.equal(adapterSize(rows, columns, rank), cellsOfAdapter(rows, columns, rank), `${rows} by ${columns} at rank ${rank}`);
  assert.deepEqual(count(LAYERS, TARGETS, RANK), [35962880, 717568, SIZES]);
  assert.deepEqual([count(LAYERS, ['q', 'v'], RANK)[1], count(LAYERS, ['q', 'v', 'up', 'down'], RANK)[1], count(LAYERS, [], RANK)[1]], [65536, 229376, 0], 'for square layers alone the count is the estimate');
  assert.deepEqual([rankOf('head', { head: 4 }, 16), rankOf('block0.q', { q: 8 }, 16), rankOf('block1.up', { head: 4 }, 16), rankOf('q.head', { q: 8, head: 2 }, 16)], [4, 8, 16, 2]);
  assert.deepEqual([count(LAYERS, TARGETS, RANK, { head: 4 })[1], count(LAYERS, TARGETS, RANK, { head: 4 })[2].head], [351424, 122048]);
  assert.deepEqual([LAYERS.length, LAYERS[9]], [10, ['head', 30000, 512]], 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty-one seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['intro', 'shipped', 'square', 'wide', 'head', 'totals', 'practice']);
});

test('captions state the measured results, in the names the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['10 layers of a small model', 'An adapter of rank 16 adds 16 times its rows and columns together',
    '2 times the rank times the hidden width, 16,384, for each of the 9 layers: 147,456 in all',
    'For the 4 square layers, 512 by 512, that is exactly right: 16,384 each',
    'The 4 layers of 2048 by 512, or the other way round, have adapters of 40,960',
    'The head is 30,000 by 512. Its adapter has 488,192 parameters, about 30 times the estimate for a layer',
    '717,568 parameters to train, 2.00 percent of the model, where the plan said 147,456 and 0.41 percent',
    'a rank of 4 for the head. Its adapter shrinks to 122,048 parameters, and all adapters together to 351,424']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ['10 layers, 35,962,880 parameters; adapters of rank 16 on 9 of them',
    'block0.up         2048 x 512    40,960', 'head             30000 x 512   488,192', 'embedding        30000 x 512      none',
    'as shipped, the estimate:   147,456 parameters to train, 0.41 percent of the model',
    'counted layer by layer:     717,568 parameters to train, 2.00 percent of the model',
    'the adapter of head alone is 488,192: 68 percent of them']) assert.ok(output.includes(printed), printed);
  for (const printed of ['the adapter of the head:   122,048 parameters, where rank 16 gave 488,192', 'all adapters together:     351,424 parameters, where rank 16 gave 717,568']) assert.ok(practiceOutput.includes(printed), printed);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('every counted bar is as long as its adapter, and the estimate is the same length for every layer', () => {
  const end = recorder();
  drawScene(end.ctx, scene(timeline.duration));
  const scale = BAR_FULL / 488192;
  const green = barsOf(end, '#62d98a', 8);
  const red = barsOf(end, '#e2606c', 4);
  assert.deepEqual(green.map((bar) => bar.row), [1, 2, 3, 4, 5, 6, 7, 8, 9], 'a counted bar for each of the nine layers with an adapter');
  green.forEach((bar) => assert.ok(near(bar.width, SIZES[LAYERS[bar.row][0]] * scale), `${LAYERS[bar.row][0]}: as long as its adapter`));
  assert.deepEqual(red.map((bar) => bar.row), [1, 2, 3, 4, 5, 6, 7, 8, 9]);
  assert.ok(red.every((bar) => near(bar.width, 16384 * scale)), 'the estimate is one length, whatever the layer');
  assert.ok(near(green[8].width, BAR_FULL) && near(green[8].width / red[8].width, 488192 / 16384), 'the bar of the head is thirty times its estimate');
  assert.ok(green.slice(0, 2).every((bar, place) => near(bar.width, red[place].width)), 'for a square layer the two bars are equally long');
  assert.ok(end.written.some((entry) => entry.text === 'no adapter' && near(entry.y, rowY(0) + 15)), 'the embedding has no bar');
  for (const [place, [name, rows, columns]] of LAYERS.entries()) {
    assert.ok(end.written.some((entry) => entry.text === name && near(entry.y, rowY(place) + 15)), `${name} is named in its row`);
    assert.ok(end.written.some((entry) => entry.text === `${rows} x ${columns}` && near(entry.y, rowY(place) + 15)), `${name} has its shape`);
  }
  assert.deepEqual(end.written.filter((entry) => entry.color === '#62d98a' && entry.y < 330).map((entry) => entry.text), ['16,384', '16,384', '40,960', '40,960', '16,384', '16,384', '40,960', '40,960', '488,192']);
});

test('the estimate is shown before the count, and the count comes square layers first', () => {
  assert.deepEqual(trace.layers.map((layer) => stepOf(layer, trace)), [null, 'square', 'square', 'wide', 'wide', 'square', 'square', 'wide', 'wide', 'head']);
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where = `at ${t.toFixed(2)}`;
    const grown = (step) => Math.max(...now.layers.filter((layer) => stepOf(layer, trace) === step).map((layer) => layer.counted));
    if (now.estimate > 0) assert.ok(near(now.listed, 10), `the layers are listed before a bar is drawn ${where}`);
    if (grown('square') > 0) assert.equal(now.shippedLine, 1, `the estimate is told in full before a layer is counted ${where}`);
    if (grown('wide') > 0) assert.equal(grown('square'), 1, where);
    if (grown('head') > 0) assert.equal(grown('wide'), 1, where);
    if (now.ruleLine > 0) assert.equal(grown('head'), 1, where);
    if (now.largestLine > 0) assert.equal(now.ruleLine, 1, where);
    if (now.practiceLine > 0) assert.equal(now.largestLine, 1, where);
    assert.ok(now.layers.every((layer) => layer.adapter !== null || layer.counted === 0), 'a layer without an adapter never has a bar');
  }
  const growing = recorder();
  drawScene(growing.ctx, scene(beatOf('head').start + 1.5));
  const head = barsOf(growing, '#62d98a', 8).find((bar) => bar.row === 9);
  assert.ok(head.width > 100 && head.width < BAR_FULL, 'half way through its step, the bar of the head is still growing');
  assert.ok(!growing.written.some((entry) => entry.text === '488,192'), 'and its number is written when it has arrived');
});

test('the final scene holds every layer, both totals, and the practice line', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual([end.estimate, end.shippedLine, end.ruleLine, end.largestLine, end.practiceLine, end.listed], [1, 1, 1, 1, 1, 10]);
  assert.deepEqual(end.layers.map((layer) => [layer.name, layer.adapter, layer.counted]), LAYERS.map(([name]) => [name, name in SIZES ? SIZES[name] : null, name in SIZES ? 1 : 0]));
  assert.deepEqual([end.assumed, end.shipped, end.rule, end.largest, end.practice],
    [16384, { parameters: 147456, percent: 0.41 }, { parameters: 717568, percent: 2 }, { name: 'head', parameters: 488192, percent: 68 }, { rank: 4, head: 122048, parameters: 351424, percent: 0.98 }]);
});

test('every sampled moment is consistent: ten layers, values in range, and steps that only add', () => {
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    assert.ok(now.caption.length > 20, `caption at ${t}`);
    assert.equal(now.layers.length, 10);
    const values = [now.listed, now.estimate, now.shippedLine, now.ruleLine, now.largestLine, now.practiceLine, ...now.layers.map((layer) => layer.counted)];
    for (const value of values.slice(1)) assert.ok(value >= 0 && value <= 1);
    assert.ok(now.listed >= 0 && now.listed <= 10);
    if (before) values.forEach((value, index) => assert.ok(value >= before[index] - 1e-9, `nothing is taken back at ${t}`));
    before = values;
  }
  assert.deepEqual([scene(0).listed, scene(0).estimate], [0, 0]);
});

test('drawScene writes the results into the finished picture, and runs against a bare 2D context at sampled moments', () => {
  const { ctx, calls, written } = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  written.length = 0;
  drawScene(ctx, scene(timeline.duration));
  for (const needed of ['fillRect', 'fillText']) assert.ok(calls.has(needed), needed);
  const texts = written.map((entry) => entry.text);
  for (const text of ['layer', 'rows x columns', 'parameters of its adapter', 'no adapter', '488,192',
    'as shipped, the same 16,384 for each of 9 layers: 147,456 parameters, 0.41 percent of the model',
    'counted layer by layer: 717,568 parameters, 2.00 percent of the model',
    'the adapter of the head alone is 488,192: 68 percent of them',
    'practice: with a rank of 4 for the head, 351,424 parameters, 0.98 percent of the model',
    'the estimate for a layer', 'its adapter, counted from its shape']) assert.ok(texts.includes(text), text);
  const early = recorder();
  drawScene(early.ctx, scene(endOf('shipped')));
  assert.equal(early.written.filter((entry) => entry.text === '16,384' && entry.color === '#e2606c').length, 9, 'before the count, the estimate is written beside every layer in red');
});
