// The lesson animation must replay the real count: its trace is compared with
// the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, targeted, estimateShipped, adapterSize, rankOf, count, stepOf, BAR_X, BAR_FULL, rowY, W, H } from '../scenarios/count-adapter-parameters-before-the-run/visuals/adapterCountModel.js';
import { DROP, CLOSE_IN, COLOR, LEFT, SHAPE_X, LINE_Y, lineText } from '../scenarios/count-adapter-parameters-before-the-run/visuals/adapterCountModel.js';
import { near as within, motionRecorder } from './helpers/lesson-motion.mjs';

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

// ---------------------------------------------------------------- motion

// The recorder of the moving figures, measuring text as the QA recorder does (six pixels a character).
const measureText = (text) => ({ width: String(text).length * 6 });
const drawnAt = (seconds) => {
  const out = motionRecorder(W, H);
  const ctx = new Proxy(out.ctx, { get: (target, key) => (key === 'measureText' ? measureText : target[key]), set: (target, key, value) => { target[key] = value; return true; } });
  const now = scene(seconds);
  drawScene(ctx, now);
  return { ...out, scene: now };
};
const rising = (values, what) => values.forEach((value, step) => step === 0 || assert.ok(value >= values[step - 1] - 1e-9, `${what} only goes one way`));
const distinct = (values) => new Set(values.map((value) => value.toFixed(2))).size;
const framesIn = (beat) => { const out = []; for (let t = beat.start; t < beat.start + beat.duration - 1e-6; t += 0.02) out.push([t, drawnAt(t)]); return out; };
// A text that drops (or, with `below`, rises) DROP px into its place and settles there; gives when it was first seen.
const comesIn = (frames, find, rest, what, below = false) => {
  const items = frames.map(([t, drawn]) => [t, drawn.texts.find((item) => item.alpha > 0 && find(item))]).filter(([, item]) => item);
  const values = items.map(([, item]) => item.y);
  assert.ok(values.length > 0, `${what} is drawn`);
  rising(below ? values.map((y) => -y) : values, what);
  assert.ok(distinct(values) >= 5 && within(values[0], rest + (below ? DROP : -DROP), 1) && within(values[values.length - 1], rest, 1e-9), `${what} comes ${DROP} px into place`);
  return items[0][0];
};
// A ring path that closes in on its box from CLOSE_IN px out, in its colour; gives when it was first seen.
const ringCloses = (frames, color, box, what) => {
  const own = (drawn) => drawn.paths.find((item) => item.kind === 'stroke' && item.color === color && item.alpha > 0 && within((item.box[0] + item.box[2]) / 2, box[0] + box[2] / 2, 1e-6) && within((item.box[1] + item.box[3]) / 2, box[1] + box[3] / 2, 1e-6));
  const widths = frames.map(([, drawn]) => own(drawn)).filter(Boolean).map((item) => item.box[2] - item.box[0]);
  assert.ok(widths.length > 0, `${what} is ringed`);
  rising(widths.map((w) => -w), `the ring on ${what}`);
  assert.ok(distinct(widths) >= 5 && within(widths[0], box[2] + 2 * CLOSE_IN, 0.6) && within(widths[widths.length - 1], box[2], 1e-9), `the ring on ${what} is seen closing in`);
  return frames.find(([, drawn]) => own(drawn))[0];
};
const SCALE = BAR_FULL / 488192;
const n = (value) => value.toLocaleString('en-US');
const valueX = (layer) => BAR_X + layer.adapter * SCALE + 8;
const textBox = (x, y, text) => [x - 4, y - 11, text.length * 6 + 8, 15];
const rowBox = (place) => [SHAPE_X - 4, rowY(place) + 2, valueX(trace.layers[place]) + n(trace.layers[place].adapter).length * 6 + 8 - SHAPE_X, 20];
const partBox = (which, part) => textBox(LEFT + lineText(scene(timeline.duration), which).indexOf(part) * 6, LINE_Y[which], part);
const HEAD = trace.layers.findIndex((layer) => layer.name === 'head');

test('the rows drop into place one after another, and a ring closes on the column of shapes once all ten are in', () => {
  const frames = framesIn(beatOf('intro'));
  const firsts = trace.layers.map((layer, place) => {
    const first = comesIn(frames, (item) => item.text === layer.name && within(item.x, LEFT), rowY(place) + 15, `the row of ${layer.name}`);
    for (const [, drawn] of frames) {
      const name = drawn.texts.find((item) => item.text === layer.name && within(item.x, LEFT));
      if (name) assert.ok(drawn.texts.some((item) => item.text === `${layer.rows} x ${layer.columns}` && within(item.x, SHAPE_X) && within(item.y, name.y, 1e-9)), `the shape of ${layer.name} moves with its name`);
    }
    return first;
  });
  rising(firsts, 'one row after another');
  assert.equal(distinct(firsts), trace.layers.length);
  comesIn(frames, (item) => item.text === 'no adapter', rowY(0) + 15, 'the no adapter of the embedding');
  const widest = Math.max(...trace.layers.map((layer) => `${layer.rows} x ${layer.columns}`.length * 6));
  const ringed = ringCloses(frames, COLOR.ink, [SHAPE_X - 6, rowY(0) + 3, widest + 12, rowY(9) + 18 - rowY(0)], 'the column of shapes');
  assert.ok(ringed > firsts.at(-1) + 0.4, 'the ring waits for the last row to land');
});

test('the red estimate grows beside every layer at once, one length for all with its value riding the end, then the line rises in and a ring marks its total', () => {
  const frames = framesIn(beatOf('shipped'));
  const widths = [];
  for (const [, drawn] of frames) {
    const red = drawn.rects.filter((rect) => rect.color === COLOR.red && rect.h === 4 && within(rect.x, BAR_X) && rect.y < 330 && rect.alpha > 0);
    if (red.length === 0) continue;
    assert.equal(red.length, 9, 'a red bar beside each of the nine layers with an adapter');
    assert.ok(red.every((rect) => within(rect.w, red[0].w, 1e-9)), 'one length for every layer');
    const values = drawn.texts.filter((item) => item.text === n(trace.assumed) && item.color === COLOR.red && item.y < 330);
    assert.equal(values.length, 9);
    assert.ok(values.every((item) => within(item.x, BAR_X + red[0].w + 8, 1e-9)), 'each value rides the end of its bar');
    widths.push(red[0].w);
  }
  rising(widths, 'the estimate');
  assert.ok(distinct(widths) >= 5 && within(widths.at(-1), trace.assumed * SCALE, 1e-9), 'the estimate grows to 16,384');
  const line = comesIn(frames, (item) => item.text === lineText(scene(timeline.duration), 'shipped'), LINE_Y.shipped, 'the line of what shipped', true);
  const ringed = ringCloses(frames, COLOR.red, partBox('shipped', '147,456 parameters'), 'the total that shipped');
  assert.ok(line < ringed, 'the line first, then its total');
});

test('in each counting step the green bars grow, each value drops in once its bar has arrived, and rings close on the rows just counted, one after another', () => {
  for (const step of ['square', 'wide', 'head']) {
    const frames = framesIn(beatOf(step));
    const places = trace.layers.map((layer, place) => place).filter((place) => stepOf(trace.layers[place], trace) === step);
    const rings = places.map((place) => {
      const layer = trace.layers[place];
      const widths = frames.map(([t, drawn]) => [t, drawn.rects.find((rect) => rect.color === COLOR.green && rect.h === 8 && within(rect.x, BAR_X) && within(rect.y, rowY(place) + 10))]).filter(([, rect]) => rect);
      rising(widths.map(([, rect]) => rect.w), `the bar of ${layer.name}`);
      assert.ok(distinct(widths.map(([, rect]) => rect.w)) >= 5 && within(widths.at(-1)[1].w, layer.adapter * SCALE, 1e-9), `the bar of ${layer.name} grows to its adapter`);
      const whole = widths.find(([, rect]) => within(rect.w, layer.adapter * SCALE, 1e-9))[0];
      const value = comesIn(frames, (item) => item.text === n(layer.adapter) && item.color === COLOR.green && within(item.x, valueX(layer), 1e-9) && item.y >= rowY(place) + 18 - DROP - 1e-9 && item.y <= rowY(place) + 18 + 1e-9, rowY(place) + 18, `the value of ${layer.name}`);
      assert.ok(value >= whole - 1e-9, `the value of ${layer.name} waits for its bar`);
      return ringCloses(frames, step === 'square' ? COLOR.green : COLOR.ink, rowBox(place), `the row of ${layer.name}`);
    });
    rising(rings, `the ${step} rows one after another`);
    assert.equal(distinct(rings), places.length);
  }
});

test('the totals rise in, and rings mark the count, then the estimate, then the adapter of the head', () => {
  const frames = framesIn(beatOf('totals'));
  const end = scene(timeline.duration);
  const rule = comesIn(frames, (item) => item.text === lineText(end, 'rule'), LINE_Y.rule, 'the line of the count', true);
  const largest = comesIn(frames, (item) => item.text === lineText(end, 'largest'), LINE_Y.largest, 'the line of the head', true);
  const order = [
    ringCloses(frames, COLOR.green, partBox('rule', '717,568 parameters'), 'the count, 717,568'),
    ringCloses(frames, COLOR.red, partBox('shipped', '147,456 parameters'), 'the estimate, 147,456'),
    ringCloses(frames, COLOR.ink, textBox(valueX(trace.layers[HEAD]), rowY(HEAD) + 18, '488,192'), 'the adapter of the head'),
  ];
  rising([rule, ...order.slice(0, 2), largest, order[2]], 'each line before the rings that read it');
  assert.equal(distinct(order), 3);
});

test("the practice line rises in, and amber rings mark the rank, the part of the head's bar that rank keeps, and the new total", () => {
  const frames = framesIn(beatOf('practice'));
  const line = comesIn(frames, (item) => item.text === lineText(scene(timeline.duration), 'practice'), LINE_Y.practice, 'the practice line', true);
  const order = [
    ringCloses(frames, COLOR.amber, partBox('practice', 'a rank of 4'), 'the rank of 4'),
    ringCloses(frames, COLOR.amber, [BAR_X - 3, rowY(HEAD) + 1, trace.practice.head * SCALE + 6, 20], "the part of the head's bar that rank 4 keeps"),
    ringCloses(frames, COLOR.amber, partBox('practice', '351,424 parameters'), 'the new total'),
  ];
  assert.equal(trace.practice.head, 122048);
  rising([line, ...order], 'the line, then the rank, the head and the total');
  assert.equal(distinct(order), 3);
});

test('every step ends on its own picture: no ring, every row, bar and line in place', () => {
  const rests = [30, 68, 464, ...trace.layers.flatMap((layer, place) => [rowY(place) + 12, rowY(place) + 15, rowY(place) + 18]), ...Object.values(LINE_Y)];
  for (const beat of timeline.beats) {
    const drawn = drawnAt(beat.start + beat.duration - 1e-6);
    assert.equal(drawn.paths.filter((item) => item.kind === 'stroke' && item.alpha > 0).length, 0, `no ring at the end of ${beat.kind}`);
    for (const item of drawn.texts) assert.ok(rests.some((y) => within(item.y, y, 1e-9)), `"${item.text}" in place at the end of ${beat.kind}`);
    for (const rect of drawn.rects.filter((item) => within(item.x, BAR_X) && item.y < 330)) {
      const place = trace.layers.findIndex((layer, k) => within(rect.y, rowY(k) + (rect.h === 4 ? 4 : 10), 1e-9));
      assert.ok(place >= 0, `a bar in its row at the end of ${beat.kind}`);
      assert.ok(within(rect.w, (rect.h === 4 ? trace.assumed : trace.layers[place].adapter) * SCALE, 1e-9), `a bar at its full length at the end of ${beat.kind}`);
    }
  }
});

// ---------------------------------------------------------- further inputs

// After each rest the figure replays two further models of ten layers (alternate-inputs.json): a multilingual model, the
// lesson's width with a vocabulary of 100,000 and adapters of rank 8, whose head takes 88 percent of all the adapters;
// then a wider model, 1024 wide with a vocabulary of 16,000 and adapters of rank 4 on q, v, the down projections and the
// head, whose two layers of 4096 by 1024 get no adapter. Their traces (alternate-traces.json) are what the Python suite
// derives from the real functions. The tests below hold each to what the lesson's own layers are held to, against what
// is worked out here apart from the model: every adapter from its two matrices, the totals, the practice and their
// shares, the captions, and the picture, written again from the published steps.
import { createHash } from 'node:crypto';
import { frame, micro } from './helpers/lesson-motion.mjs';
import { PREFIX, INPUT, COUNT, NAME, SHAPE, RINGS, VALUE, HALF, VALUE_AT, TAKEN } from '../scenarios/count-adapter-parameters-before-the-run/visuals/adapterCountModel.js';

const ALTERNATES = JSON.parse(fs.readFileSync(at('alternate-inputs.json'), 'utf8'));
const ALTERNATE_TRACES = JSON.parse(fs.readFileSync(at('alternate-traces.json'), 'utf8'));
const replayOf = (input, stored, label) => {
  const built = buildTrace(input);
  const laid = buildTimeline(built);
  return { label, data: input, trace: built, stored, timeline: laid, at: (seconds) => sceneAt(laid, built, input, seconds) };
};
const lessonReplay = replayOf(data, expected, "the lesson's layers");
const FURTHER_LABELS = ['the multilingual model', 'the wider model'];
const further = () => ALTERNATES.map((input, index) => replayOf(input, ALTERNATE_TRACES[index], FURTHER_LABELS[index]));
const drawnFor = (replay, seconds) => frame(W, H, replay.at, drawScene, seconds);
const STEPS = ['intro', 'shipped', 'square', 'wide', 'head', 'totals', 'practice'];
const SECONDS = { intro: 4.2, shipped: 4.4, square: 4.2, wide: 4.4, head: 4.6, totals: 4.4, practice: 4.4 };
const INK_COLOR = '#e9edf6', DIM_COLOR = '#9aa5bd', BG_COLOR = '#0d1119', GREEN_COLOR = '#62d98a', AMBER_COLOR = '#f0b94b', RED_COLOR = '#e2606c';
const RING_COLORS = { ink: INK_COLOR, green: GREEN_COLOR, amber: AMBER_COLOR, red: RED_COLOR };
const TITLE = 'ten layers, and the adapter that each one gets: estimated, and counted';
// The picture, written here again: the rows 24 px apart from 82, each name from 28 px and each shape from 150 px, 15 px
// down; the bars from 270, the head's 520 px long and every other as long against it as its adapter, the red estimate 4
// px tall 4 px down, the green count 8 px tall 10 px down with its value 8 px after its end and 18 px down, and the red
// value of the estimate 12 px down; the lines at the bottom at 352, 370, 388 and 406; the key at 458 and 456, its words
// at 464.
const rowTop = (place) => 82 + 24 * place;
const BARS_FROM = 270, HEAD_BAR = 520;
const LINE_AT = { shipped: 352, rule: 370, largest: 388, practice: 406 };
// A text's width, 0.6 em of its 10.5 px a character, as a canvas without measureText takes it.
const CHARACTER = 6.3;
const widthOf = (text) => text.length * CHARACTER;

// ------------------------------------------------ worked out apart from the model: every adapter, the totals and the practice

// The kind of a layer, read another way than split: the text after its last point.
const kindAfter = (name) => name.slice(name.lastIndexOf('.') + 1);
// An adapter, counted from its two matrices: one of rank rows by the layer's columns, and one of the layer's rows by rank.
const cellsOf = (rows, columns, rank) => rank * columns + rows * rank;
// A share rounded to a whole number of parts in `scale`, a half up, in whole numbers, without a double in between.
const shareOf = (parts, whole, scale) => Number((2n * BigInt(scale) * BigInt(parts) + BigInt(whole)) / (2n * BigInt(whole)));
// A whole number with a comma between each three digits, written another way than toLocaleString.
const grouped = (value) => String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
// A number of hundredths, written with two decimals another way than toFixed.
const hundredths = (value) => `${Math.floor(value / 100)}.${String(value % 100).padStart(2, '0')}`;
// The layers that get an adapter and every adapter, counted from their matrices; the model summed in whole numbers
// without a double in between; the largest adapter found by sorting; and every share rounded exactly.
const workedOut = (input) => {
  const { rank, hidden, targets, layers } = input;
  const smaller = input.practice.ranks.head;
  const gets = layers.filter(([name]) => targets.includes(kindAfter(name)));
  const sizes = new Map(gets.map(([name, rows, columns]) => [name, cellsOf(rows, columns, rank)]));
  const practiceSizes = new Map(gets.map(([name, rows, columns]) => [name, cellsOf(rows, columns, kindAfter(name) === 'head' ? smaller : rank)]));
  const base = Number(layers.reduce((sum, [, rows, columns]) => sum + BigInt(rows) * BigInt(columns), 0n));
  const adapters = [...sizes.values()].reduce((sum, size) => sum + size, 0);
  const practiceTotal = [...practiceSizes.values()].reduce((sum, size) => sum + size, 0);
  const assumed = 2 * rank * hidden;
  const largest = [...sizes.keys()].sort((one, other) => sizes.get(other) - sizes.get(one))[0];
  const planned = assumed * gets.length;
  const isSquare = ([name, rows, columns]) => name !== 'head' && rows === hidden && columns === hidden;
  return {
    rank, hidden, smaller, gets, sizes, base, adapters, assumed, largest, planned, practiceTotal, practiceHead: practiceSizes.get('head'),
    shippedShare: shareOf(planned, base, 10000), ruleShare: shareOf(adapters, base, 10000), practiceShare: shareOf(practiceTotal, base, 10000),
    headShare: shareOf(sizes.get(largest), adapters, 100), multiple: shareOf(sizes.get(largest), assumed, 1),
    square: gets.filter(isSquare), wide: gets.filter((layer) => layer[0] !== 'head' && !isSquare(layer)),
  };
};
const traceOfWorked = (input, w) => ({
  rank: w.rank,
  hidden: w.hidden,
  layers: input.layers.map(([name, rows, columns]) => ({ name, rows, columns, adapter: w.sizes.has(name) ? w.sizes.get(name) : null })),
  base: w.base,
  assumed: w.assumed,
  shipped: { parameters: w.planned, percent: w.shippedShare / 100 },
  rule: { parameters: w.adapters, percent: w.ruleShare / 100 },
  largest: { name: w.largest, parameters: w.sizes.get(w.largest), percent: w.headShare },
  practice: { rank: w.smaller, head: w.practiceHead, parameters: w.practiceTotal, percent: w.practiceShare / 100 },
});
const traceHolds = (built, input, label) => assert.deepEqual(built, traceOfWorked(input, workedOut(input)), `${label}: the trace is what the two matrices of each adapter give`);

// The captions' claims, checked by the model's functions, called as the lesson calls them: the plan takes the same
// estimate for every layer with an adapter; for a square layer the adapter is exactly that, and for a layer four times as
// wide two and a half times it; the head's adapter is the largest; and a smaller rank for the head shrinks its adapter
// and leaves every other as it was.
const claimsHold = (input, label) => {
  const w = workedOut(input);
  const { rank, hidden, targets, layers } = input;
  const [base, adapters, sizes] = count(layers, targets, rank);
  const guess = estimateShipped(layers, targets, rank, hidden);
  assert.deepEqual([base, adapters, guess], [w.base, w.adapters, w.planned], `${label}: the model, its adapters and the plan, as counted here`);
  assert.deepEqual(Object.keys(sizes).sort(), w.gets.map(([name]) => name).sort(), `${label}: an adapter for each layer of a kind in the targets`);
  assert.equal(guess, 2 * rank * hidden * Object.keys(sizes).length, `${label}: the plan takes the same estimate for every layer with an adapter`);
  for (const [name, rows, columns] of layers) {
    if (!Object.hasOwn(sizes, name)) {
      assert.ok(!targeted(name, targets), `${label}: ${name} gets no adapter`);
      continue;
    }
    assert.equal(sizes[name], adapterSize(rows, columns, rank), `${label}: ${name}`);
    if (name === 'head') {
      assert.ok(Object.entries(sizes).every(([other, size]) => other === 'head' || size < sizes.head), `${label}: the head's adapter is the largest`);
      assert.ok(2 * sizes.head > 5 * 2 * rank * hidden, `${label}: and more than two and a half times the estimate`);
    } else if (rows === columns) assert.equal(sizes[name], 2 * rank * hidden, `${label}: for the square ${name} the estimate is exactly right`);
    else assert.equal(2 * sizes[name], 5 * 2 * rank * hidden, `${label}: for ${name}, four times as wide, the adapter is two and a half times the estimate`);
  }
  assert.ok(guess < adapters, `${label}: the plan said less than the count`);
  const [, smallerTotal, smallerSizes] = count(layers, targets, rank, input.practice.ranks);
  assert.deepEqual(Object.entries(smallerSizes).filter(([name]) => name !== 'head'), Object.entries(sizes).filter(([name]) => name !== 'head'), `${label}: a rank for the head leaves every other adapter as it was`);
  assert.ok(smallerSizes.head < sizes.head, `${label}: and the head's adapter shrinks`);
  assert.deepEqual([smallerTotal, smallerSizes.head, rankOf('head', input.practice.ranks, rank)], [w.practiceTotal, w.practiceHead, w.smaller], label);
  assert.ok(w.square.length >= 2 && w.wide.length >= 2, `${label}: the captions name the square layers and those four times as wide in the plural`);
};

// The captions and the lines at the bottom, written from what is worked out here: what the limits fix is written as it is.
const captionsFor = (input) => {
  const w = workedOut(input);
  const [, headRows, headColumns] = input.layers.find(([name]) => name === 'head');
  const turned = new Set(w.wide.map(([, rows]) => rows)).size === 2;
  return [
    `10 layers of a small model, each with its shape. An adapter of rank ${w.rank} adds ${w.rank} times its rows and columns together.`,
    `As shipped, the plan took 2 times the rank times the hidden width, ${grouped(w.assumed)}, for each of the ${w.gets.length} layers: ${grouped(w.planned)} in all.`,
    `For the ${w.square.length} square layers, ${w.hidden} by ${w.hidden}, that is exactly right: ${grouped(w.assumed)} each.`,
    `The ${w.wide.length} layers of ${w.wide[0][1]} by ${w.wide[0][2]}${turned ? ', or the other way round,' : ''} have adapters of ${grouped(5 * w.rank * w.hidden)}: two and a half times the estimate.`,
    `The head is ${grouped(headRows)} by ${headColumns}. Its adapter has ${grouped(w.sizes.get('head'))} parameters, about ${w.multiple} times the estimate for a layer.`,
    `Counted layer by layer: ${grouped(w.adapters)} parameters to train, ${hundredths(w.ruleShare)} percent of the model, where the plan said ${grouped(w.planned)} and ${hundredths(w.shippedShare)} percent.`,
    `Practice variation: a rank of ${w.smaller} for the head. Its adapter shrinks to ${grouped(w.practiceHead)} parameters, and all adapters together to ${grouped(w.practiceTotal)}.`,
  ];
};
const linesUnder = (input, w) => [
  `as shipped, the same ${grouped(w.assumed)} for each of ${w.gets.length} layers: ${grouped(w.planned)} parameters, ${hundredths(w.shippedShare)} percent of the model`,
  `counted layer by layer: ${grouped(w.adapters)} parameters, ${hundredths(w.ruleShare)} percent of the model`,
  `the adapter of the head alone is ${grouped(w.sizes.get('head'))}: ${w.headShare} percent of them`,
  `practice: with a rank of ${w.smaller} for the head, ${grouped(w.practiceTotal)} parameters, ${hundredths(w.practiceShare)} percent of the model`,
];

// ------------------------------------------------ the conditions of drawing, worked out here

const isPlain = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const holdsJust = (value, names) => isPlain(value) && JSON.stringify(Object.keys(value).sort()) === JSON.stringify([...names].sort());
// A whole number from 1 that a double holds exactly: a number, not a bool, with nothing after its point, below 2 to the 53.
const wholeFromOne = (value) => typeof value === 'number' && value % 1 === 0 && value >= 1 && value < 2 ** 53;
const MONOSPACE = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789._-';
// Whether a whole number over a whole number lies within a millionth of a half, worked out in whole numbers.
const nearHalf = (top, bottom) => {
  const over = BigInt(bottom);
  const left = (BigInt(top) % over) * 2n - over;
  return 1000000n * (left < 0n ? -left : left) < 2n * over;
};
// Where the ring on what the practice keeps of the head's bar may end, as a part of the head's bar: from 3 px before the
// bars, 6 px after that part, 6 px further out while it closes, and half its line of 1.5 px, to where the head's value is
// written, in quarters of a px.
const KEPT_QUARTERS = 4 * (VALUE_AT - (BARS_FROM - 3 + 6 + 6 + 0.75));
// Each is asked only once those before it hold.
const conditionsOf = (input) => {
  const names = () => input.layers.map(([name]) => name);
  const others = () => input.layers.filter(([name]) => name !== 'head' && input.targets.includes(kindAfter(name)));
  const square = () => others().filter(([, rows, columns]) => rows === input.hidden && columns === input.hidden);
  const wide = () => others().filter(([, rows, columns]) => (rows === 4 * input.hidden && columns === input.hidden) || (rows === input.hidden && columns === 4 * input.hidden));
  const headAdapter = () => {
    const [, rows, columns] = input.layers.find(([name]) => name === 'head');
    return cellsOf(rows, columns, input.rank);
  };
  const w = () => workedOut(input);
  return [
    ['the input is rank, hidden, targets, layers and practice', () => holdsJust(input, ['rank', 'hidden', 'targets', 'layers', 'practice'])],
    ['the practice gives the head a rank, and nothing else', () => holdsJust(input.practice, ['ranks']) && holdsJust(input.practice.ranks, ['head'])],
    ['ten layers, as the title counts ten', () => Array.isArray(input.layers) && input.layers.length === 10],
    ['each layer a name and two whole numbers from 1 that a double holds', () => input.layers.every((layer) => Array.isArray(layer) && layer.length === 3 && typeof layer[0] === 'string'
      && wholeFromOne(layer[1]) && wholeFromOne(layer[2]))],
    ['each name of the monospace letters, digits, points, underscores and hyphens, ending before the ring on the column of shapes',
      () => names().every((name) => name.length > 0 && [...name].every((char) => MONOSPACE.includes(char)) && LEFT + widthOf(name) < SHAPE_X - 6 - 6 - 0.75)],
    ['no kind that every JavaScript object answers to', () => names().every((name) => !(kindAfter(name) in {}))],
    ['a name for each layer', () => new Set(names()).size === 10],
    ['the ring on the column of shapes ends before the bars', () => SHAPE_X - 6 + Math.max(...input.layers.map(([, rows, columns]) => widthOf(`${rows} x ${columns}`))) + 12 + 6 + 0.75 <= BARS_FROM],
    ['a whole rank from 1, less than the hidden width', () => wholeFromOne(input.rank) && wholeFromOne(input.hidden) && input.rank < input.hidden],
    ['a whole rank for the head from 1, less than the rank', () => wholeFromOne(input.practice.ranks.head) && input.practice.ranks.head < input.rank],
    ['the targets a list of kinds', () => Array.isArray(input.targets) && input.targets.every((kind) => typeof kind === 'string')],
    ['one layer of the kind head, named head, with an adapter', () => JSON.stringify(names().filter((name) => kindAfter(name) === 'head')) === '["head"]' && input.targets.includes('head')],
    ['every other layer with an adapter square or four times as wide', () => square().length + wide().length === others().length],
    ['two to six square layers, whose rings close before they fade', () => square().length >= 2 && 0.5 + 1.2 + 0.2 + 0.25 * (square().length - 1) + 0.3 <= 4.2 - 0.6],
    ['two to six layers four times as wide, whose rings close before they fade', () => wide().length >= 2 && 0.5 + 1.4 + 0.2 + 0.25 * (wide().length - 1) + 0.3 <= 4.4 - 0.6],
    ["the head's value, with its ring, ends inside the canvas", () => BARS_FROM + HEAD_BAR + 8 + widthOf(grouped(headAdapter())) + 4 + 6 + 0.75 <= W],
    ["the head's adapter larger than any other", () => others().every(([, rows, columns]) => cellsOf(rows, columns, input.rank) < headAdapter())],
    ['no value the figure rounds within a millionth of a half', () => {
      const { planned, adapters, practiceTotal, base, sizes, largest, assumed } = w();
      return ![[10000n * BigInt(planned), base], [10000n * BigInt(adapters), base], [10000n * BigInt(practiceTotal), base], [100n * BigInt(sizes.get(largest)), adapters],
        [BigInt(sizes.get(largest)), assumed]].some(([top, bottom]) => nearHalf(top, bottom));
    }],
    ['the plan at 0.01 percent of the model once rounded', () => w().shippedShare >= 1],
    ["the ring on what the practice keeps of the head's bar ends at its value at most", () => 4n * BigInt(HEAD_BAR) * BigInt(w().practiceHead) <= BigInt(KEPT_QUARTERS) * BigInt(w().sizes.get('head'))],
  ];
};
const drawable = (input) => conditionsOf(input).every(([, holds]) => holds());

// ------------------------------------------------ the drawing, written here again from the published steps

const ramp01 = (t, from, duration) => {
  const p = Math.max(0, Math.min(1, (t - from) / duration));
  return p > 1 - 1e-9 ? 1 : (p < 1e-9 ? 0 : p);
};
const easeOf = (p) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
const clampOf = (value) => Math.max(0, Math.min(1, value));
const awayOf = (p) => 8 * (1 - easeOf(p));
// When the green bars of each counting step grow: from, and for how long.
const GROWS = { square: [0.5, 1.2], wide: [0.5, 1.4], head: [0.5, 2.2] };
// Where everything stands at a moment, from the published steps alone: the rows are listed in 1.6 s from 0.4 s, each
// dropping into place over 0.4 s as its turn comes, and a ring closes on the column of shapes at 2.5 s and fades at 3.4
// s; the red estimate grows in 1.2 s from 0.5 s, the line of what shipped rises in over 0.5 s from 2.4 s, and a ring
// closes on its total at 3.0 s and fades at 3.9 s; in each counting step the green bars grow from 0.5 s, in 1.2 s for
// the square layers, 1.4 s for those four times as wide and 2.2 s for the head, each value drops in over 0.3 s once its
// bar has arrived, and a ring closes on each row just counted 0.2 s after, a quarter of a second after the one before,
// all fading 0.6 s before the step ends; the line of the count rises in at 0.6 s and the line of the head at 1.6 s, and
// rings close on the count at 1.2 s, the estimate at 1.5 s and the head's value at 2.3 s, fading at 3.6 s; and the
// practice line rises in at 0.6 s, with rings on the rank at 1.3 s, the part of the head's bar it keeps at 1.7 s and the
// new total at 2.1 s, fading at 3.2 s. Every ring closes in 0.3 s and fades in 0.4 s.
const pacedOf = (replay, moment) => {
  const starts = [];
  let clock = 0;
  for (const kind of STEPS) { starts.push(clock); clock += SECONDS[kind]; }
  const t = Math.max(0, Math.min(moment, clock));
  let index = starts.findIndex((start, place) => t < start + SECONDS[STEPS[place]]);
  if (index < 0) index = STEPS.length - 1;
  const local = t - starts[index];
  const kind = STEPS[index];
  const of = (step, from, duration) => {
    const at = STEPS.indexOf(step);
    return index > at ? 1 : (index === at ? ramp01(local, from, duration) : 0);
  };
  const w = workedOut(replay.data);
  const ring = (spec, from, goneAt) => ({ ...spec, close: ramp01(local, from, 0.3), gone: ramp01(local, goneAt, 0.4) });
  const headPlace = replay.data.layers.findIndex(([name]) => name === 'head');
  // Which step counts a layer: none without an adapter, the head its own, and every other by its shape.
  const stepFor = ([name, rows, columns]) => (!w.sizes.has(name) ? null : (name === 'head' ? 'head' : (rows === w.hidden && columns === w.hidden ? 'square' : 'wide')));
  const rings = [];
  if (kind === 'intro') rings.push(ring({ kind: 'shapes', color: 'ink' }, 2.5, 3.4));
  if (kind === 'shipped') rings.push(ring({ kind: 'part', line: 'shipped', part: `${grouped(w.planned)} parameters`, color: 'red' }, 3.0, 3.9));
  if (kind in GROWS) {
    const [from, duration] = GROWS[kind];
    replay.data.layers.map((layer, place) => [layer, place]).filter(([layer]) => stepFor(layer) === kind)
      .forEach(([, place], k) => rings.push(ring({ kind: 'row', place, color: kind === 'square' ? 'green' : 'ink' }, from + duration + 0.2 + k * 0.25, SECONDS[kind] - 0.4 - 0.2)));
  }
  if (kind === 'totals') {
    rings.push(ring({ kind: 'part', line: 'rule', part: `${grouped(w.adapters)} parameters`, color: 'green' }, 1.2, 3.6));
    rings.push(ring({ kind: 'part', line: 'shipped', part: `${grouped(w.planned)} parameters`, color: 'red' }, 1.5, 3.6));
    rings.push(ring({ kind: 'value', place: headPlace, color: 'ink' }, 2.3, 3.6));
  }
  if (kind === 'practice') {
    rings.push(ring({ kind: 'part', line: 'practice', part: `a rank of ${w.smaller}`, color: 'amber' }, 1.3, 3.2));
    rings.push(ring({ kind: 'practiceHead', place: headPlace, color: 'amber' }, 1.7, 3.2));
    rings.push(ring({ kind: 'part', line: 'practice', part: `${grouped(w.practiceTotal)} parameters`, color: 'amber' }, 2.1, 3.2));
  }
  return {
    t, index, kind, caption: captionsFor(replay.data)[index], finished: t >= clock, w,
    layers: replay.data.layers.map((layer) => {
      const step = stepFor(layer);
      return { name: layer[0], rows: layer[1], columns: layer[2], adapter: step === null ? null : w.sizes.get(layer[0]),
        counted: step === null ? 0 : of(step, ...GROWS[step]), valueIn: step === null ? 0 : of(step, GROWS[step][0] + GROWS[step][1], 0.3) };
    }),
    listed: of('intro', 0.4, 1.6) * 10,
    rowsIn: replay.data.layers.map((layer, place) => of('intro', 0.4 + (1.6 * place) / 10, 0.4)),
    rings,
    estimate: of('shipped', 0.5, 1.2), shippedLine: of('shipped', 2.4, 0.5), ruleLine: of('totals', 0.6, 0.5), largestLine: of('totals', 1.6, 0.5), practiceLine: of('practice', 0.6, 0.5),
  };
};
const SCENE_KEYS = ['assumed', 'beat', 'beatIndex', 'caption', 'estimate', 'finished', 'largest', 'largestLine', 'layers', 'listed', 'practice', 'practiceLine', 'rank', 'rings',
  'rowsIn', 'rule', 'ruleLine', 'shipped', 'shippedLine', 't'];
const microAll = (value) => (typeof value === 'number' ? micro(value) : (Array.isArray(value) ? value.map(microAll)
  : (value && typeof value === 'object' ? Object.fromEntries(Object.entries(value).map(([name, one]) => [name, microAll(one)])) : value)));
// The scene the model gives at a moment is where the published steps put everything.
const sceneHolds = (replay, moment) => {
  const paced = pacedOf(replay, moment);
  const now = replay.at(moment);
  const where = `${replay.label} at ${moment.toFixed(2)}`;
  const worked = traceOfWorked(replay.data, paced.w);
  assert.deepEqual(Object.keys(now).sort(), SCENE_KEYS, where);
  assert.deepEqual([now.beatIndex, now.beat, now.caption, now.finished, micro(now.t)], [paced.index, paced.kind, paced.caption, paced.finished, micro(paced.t)], where);
  assert.deepEqual([now.rank, now.assumed, now.shipped, now.rule, now.largest, now.practice], [worked.rank, worked.assumed, worked.shipped, worked.rule, worked.largest, worked.practice], where);
  assert.deepEqual(microAll([now.listed, now.estimate, now.shippedLine, now.ruleLine, now.largestLine, now.practiceLine]),
    microAll([paced.listed, paced.estimate, paced.shippedLine, paced.ruleLine, paced.largestLine, paced.practiceLine]), `${where}: how far each part has come`);
  assert.deepEqual(microAll([now.layers, now.rowsIn]), microAll([paced.layers, paced.rowsIn]), `${where}: every row, bar and value as far as the published steps put it`);
  assert.deepEqual(microAll(now.rings), microAll(paced.rings), `${where}: every ring, as far closed and as faded as the published steps put it`);
  return paced;
};
// Every text the figure writes at a moment: [text, x, y, colour, alpha, align, size].
const textsAt = (replay, paced) => {
  const { w } = paced;
  const bar = (parameters) => HEAD_BAR * parameters / w.sizes.get('head');
  const out = [];
  const add = (text, x, y, color, alpha = 1, size = 10.5) => { if (alpha > 0) out.push([text, x, y, color, alpha, 'left', size]); };
  add(TITLE, 28, 30, INK_COLOR, 1, 13);
  add('layer', 28, 68, DIM_COLOR);
  add('rows x columns', 150, 68, DIM_COLOR);
  add('parameters of its adapter', 270, 68, DIM_COLOR);
  paced.layers.forEach((layer, place) => {
    const shown = clampOf(paced.listed - place);
    if (shown <= 0) return;
    const y = rowTop(place) - awayOf(paced.rowsIn[place]);
    add(layer.name, 28, y + 15, INK_COLOR, shown);
    add(`${layer.rows} x ${layer.columns}`, 150, y + 15, DIM_COLOR, shown);
    if (layer.adapter === null) add('no adapter', 270, y + 15, DIM_COLOR, shown);
    else if (layer.counted >= 1) add(grouped(layer.adapter), 270 + bar(layer.adapter) + 8, y + 18 - awayOf(layer.valueIn), GREEN_COLOR, layer.valueIn);
    else if (layer.counted <= 0) add(grouped(w.assumed), 270 + bar(w.assumed) * easeOf(paced.estimate) + 8, y + 12, RED_COLOR, paced.estimate);
  });
  const lines = linesUnder(replay.data, w);
  add(lines[0], 28, LINE_AT.shipped + awayOf(paced.shippedLine), RED_COLOR, paced.shippedLine);
  add(lines[1], 28, LINE_AT.rule + awayOf(paced.ruleLine), GREEN_COLOR, paced.ruleLine);
  add(lines[2], 28, LINE_AT.largest + awayOf(paced.largestLine), INK_COLOR, paced.largestLine);
  add(lines[3], 28, LINE_AT.practice + awayOf(paced.practiceLine), AMBER_COLOR, paced.practiceLine);
  add('the estimate for a layer', 54, 464, DIM_COLOR);
  add('its adapter, counted from its shape', 274, 464, DIM_COLOR);
  return out;
};
// Every rectangle the figure fills at a moment, in the order it fills them: [x, y, w, h, colour, alpha]. Beside each
// layer with an adapter, the red estimate as far as it has grown, as solid as it has come in, and the green count as far
// as it has grown; and the key's swatches.
const rectsAt = (replay, paced) => {
  const { w } = paced;
  const bar = (parameters) => HEAD_BAR * parameters / w.sizes.get('head');
  const out = [[0, 0, W, H, BG_COLOR, 1]];
  paced.layers.forEach((layer, place) => {
    if (clampOf(paced.listed - place) <= 0 || layer.adapter === null) return;
    const y = rowTop(place) - awayOf(paced.rowsIn[place]);
    if (paced.estimate > 0) out.push([270, y + 4, bar(w.assumed) * easeOf(paced.estimate), 4, RED_COLOR, paced.estimate]);
    if (layer.counted > 0) out.push([270, y + 10, bar(layer.adapter) * layer.counted, 8, GREEN_COLOR, 1]);
  });
  out.push([28, 458, 18, 4, RED_COLOR, 1], [248, 456, 18, 8, GREEN_COLOR, 1]);
  return out;
};
// Every ring the figure strokes at a moment, as the box it spans: [left, top, right, bottom, colour, alpha]. The column
// of shapes from 6 px before the shapes to 6 px after the widest, from 3 px under the first row's top to 18 px under the
// last's; a row just counted from 4 px before its shape to 4 px after its value, 20 px tall from 2 px under its top; a
// value from 4 px before it to 4 px after it, from 11 px above its baseline, 15 px tall; the part of the head's bar the
// practice keeps from 3 px before the bar to 3 px after that part, 20 px tall from 1 px under its top; and a part of a
// line at the bottom as a value. Each starts 6 px further out and closes in.
const pathsAt = (replay, paced) => {
  const { w } = paced;
  const bar = (parameters) => HEAD_BAR * parameters / w.sizes.get('head');
  const lines = linesUnder(replay.data, w);
  const lineOf = { shipped: lines[0], rule: lines[1], largest: lines[2], practice: lines[3] };
  const around = (x, y, text) => [x - 4, y - 11, widthOf(text) + 8, 15];
  const boxOf = (ring) => {
    if (ring.kind === 'shapes') return [SHAPE_X - 6, rowTop(0) + 3, Math.max(...paced.layers.map((layer) => widthOf(`${layer.rows} x ${layer.columns}`))) + 12, rowTop(9) + 18 - rowTop(0)];
    if (ring.kind === 'practiceHead') return [BARS_FROM - 3, rowTop(ring.place) + 1, bar(w.practiceHead) + 6, 20];
    if (ring.kind === 'part') {
      const line = lineOf[ring.line];
      return around(LEFT + widthOf(line.slice(0, line.indexOf(ring.part))), LINE_AT[ring.line], ring.part);
    }
    const layer = paced.layers[ring.place];
    const x = BARS_FROM + bar(layer.adapter) + 8;
    if (ring.kind === 'value') return around(x, rowTop(ring.place) + 18, grouped(layer.adapter));
    return [SHAPE_X - 4, rowTop(ring.place) + 2, x + widthOf(grouped(layer.adapter)) + 8 - SHAPE_X, 20];
  };
  const out = [];
  for (const ring of paced.rings) {
    if (ring.close <= 0 || ring.gone >= 1) continue;
    const [x, y, wide, high] = boxOf(ring);
    const away = 6 * (1 - easeOf(ring.close));
    out.push([x - away, y - away, (x - away) + (wide + 2 * away), (y - away) + (high + 2 * away), RING_COLORS[ring.color], 1 - ring.gone]);
  }
  return out;
};

const fontSize = (font) => Number(/([0-9.]+)px/.exec(font)[1]);
// A text's box as the audits measure it: 0.6 em a character, from 0.78 of its size above the baseline to 0.22 below.
const drawnBox = (item) => ({ text: item.text, left: item.x, right: item.x + item.text.length * 0.6 * fontSize(item.font), top: item.y - 0.78 * fontSize(item.font), bottom: item.y + 0.22 * fontSize(item.font) });
const clear = (a, b) => a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top;
const onCanvas = (box) => box.left >= 0 && box.right <= W && box.top >= 0 && box.bottom <= H;
// At the moments given, every text keeps on the canvas, no two texts touch, and no text touches a bar or a swatch. That
// holds where the figure rests, at the end of each step.
const keepsApart = (replay, what, moments) => {
  for (const moment of moments) {
    const drawn = drawnFor(replay, moment);
    const boxes = drawn.texts.filter((item) => item.alpha > 0).map(drawnBox);
    const solids = drawn.rects.slice(1).filter((rect) => rect.alpha > 0).map((rect) => ({ left: rect.x, right: rect.x + rect.w, top: rect.y, bottom: rect.y + rect.h }));
    for (const box of boxes) if (!onCanvas(box)) assert.fail(`${what} at ${moment.toFixed(2)}: "${box.text}" on the canvas`);
    boxes.forEach((one, index) => boxes.slice(index + 1).forEach((other) => { if (!clear(one, other)) assert.fail(`${what} at ${moment.toFixed(2)}: "${one.text}" and "${other.text}" touch`); }));
    for (const box of boxes) {
      for (const solid of solids) if (!clear(box, solid)) assert.fail(`${what} at ${moment.toFixed(2)}: "${box.text}" keeps clear of the bar or swatch at ${micro(solid.left)}, ${micro(solid.top)}`);
    }
  }
};
// At every moment sampled, each ring keeps inside the canvas with its line of 1.5 px; the ring on the column of shapes
// keeps after the longest name and before the bars; and the ring on what the practice keeps of the head's bar ends
// where the head's value is written, at the most.
const ringsKeep = (replay, what, every) => {
  const longestName = Math.max(...replay.data.layers.map(([name]) => LEFT + widthOf(name)));
  for (let t = 0; t <= replay.timeline.duration + 1e-9; t += every) {
    const live = pacedOf(replay, t).rings.filter((ring) => ring.close > 0 && ring.gone < 1);
    const strokes = drawnFor(replay, t).paths.filter((path) => path.kind === 'stroke' && path.alpha > 0);
    assert.equal(strokes.length, live.length, `${what} at ${t.toFixed(2)}: a ring for each the published steps draw`);
    live.forEach((ring, k) => {
      const [left, top, right, bottom] = strokes[k].box;
      assert.ok(left - 0.75 >= 0 && top - 0.75 >= 0 && right + 0.75 <= W + 1e-9 && bottom + 0.75 <= H, `${what} at ${t.toFixed(2)}: the ring of kind ${ring.kind} inside the canvas`);
      if (ring.kind === 'shapes') assert.ok(longestName < left - 0.75 && right + 0.75 <= BARS_FROM + 1e-9, `${what} at ${t.toFixed(2)}: the ring on the column of shapes after the names and before the bars`);
      if (ring.kind === 'practiceHead') assert.ok(right + 0.75 <= VALUE_AT + 1e-9, `${what} at ${t.toFixed(2)}: the ring on what the practice keeps ends at the head's value at the most`);
    });
  }
};
const stepEnds = (replay) => replay.timeline.beats.map((beat) => beat.start + beat.duration - 1e-6);
// Every frame, every 0.1 s, as the list of what drawScene does to the canvas, numbers to six decimals: its digest.
const digestOf = (replay) => {
  const hash = createHash('sha256');
  for (let t = 0; t <= replay.timeline.duration + 1e-9; t += 0.1) {
    const calls = [];
    const state = {};
    const ctx = new Proxy({}, {
      get: (target, name) => (name === 'canvas' ? { width: W, height: H }
        : (Object.hasOwn(state, name) ? state[name] : (...args) => { calls.push(`${String(name)}(${args.map((x) => (typeof x === 'number' ? x.toFixed(6) : JSON.stringify(x))).join(',')})`); })),
      set: (target, name, value) => { state[name] = value; calls.push(`${String(name)}=${JSON.stringify(value)}`); return true; },
    });
    drawScene(ctx, replay.at(t));
    hash.update(`${calls.join(';')}\n`);
  }
  return hash.digest('hex');
};
const byTexts = (a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] - b[1] || a[2] - b[2]);
// What drawScene wrote at a moment is what textsAt works out: each text, where it stands, in its colour, as solid,
// aligned and sized as the lesson writes it.
const textsHold = (replay, moment, paced) => {
  const drawn = drawnFor(replay, moment);
  const got = drawn.texts.filter((item) => item.alpha > 0).map((item) => [item.text, micro(item.x), micro(item.y), item.color, micro(item.alpha), item.align, fontSize(item.font)]).sort(byTexts);
  const want = textsAt(replay, paced).map(([text, x, y, color, alpha, align, size]) => [text, micro(x), micro(y), color, micro(alpha), align, size]).sort(byTexts);
  assert.deepEqual(got, want, `${replay.label} at ${moment.toFixed(2)}: the texts`);
};
const shapesHold = (replay, moment, paced) => {
  const drawn = drawnFor(replay, moment);
  const got = drawn.rects.filter((rect) => rect.alpha > 0).map((rect) => [micro(rect.x), micro(rect.y), micro(rect.w), micro(rect.h), rect.color, micro(rect.alpha)]);
  const want = rectsAt(replay, paced).filter((rect) => rect[5] > 0).map(([x, y, wide, high, color, alpha]) => [micro(x), micro(y), micro(wide), micro(high), color, micro(alpha)]);
  assert.deepEqual(got, want, `${replay.label} at ${moment.toFixed(2)}: the rectangles`);
  const rings = drawn.paths.filter((path) => path.alpha > 0).map((path) => [path.kind, ...path.box.map(micro), path.color, micro(path.alpha)]);
  assert.deepEqual(rings, pathsAt(replay, paced).map(([left, top, right, bottom, color, alpha]) => ['stroke', micro(left), micro(top), micro(right), micro(bottom), color, micro(alpha)]),
    `${replay.label} at ${moment.toFixed(2)}: the rings`);
};

const PUBLISHED = [
  "10 layers of a small model, each with its shape. An adapter of rank 16 adds 16 times its rows and columns together.",
  "As shipped, the plan took 2 times the rank times the hidden width, 16,384, for each of the 9 layers: 147,456 in all.",
  "For the 4 square layers, 512 by 512, that is exactly right: 16,384 each.",
  "The 4 layers of 2048 by 512, or the other way round, have adapters of 40,960: two and a half times the estimate.",
  "The head is 30,000 by 512. Its adapter has 488,192 parameters, about 30 times the estimate for a layer.",
  "Counted layer by layer: 717,568 parameters to train, 2.00 percent of the model, where the plan said 147,456 and 0.41 percent.",
  "Practice variation: a rank of 4 for the head. Its adapter shrinks to 122,048 parameters, and all adapters together to 351,424.",
];
const PUBLISHED_TEXTS = [
  ["ten layers, and the adapter that each one gets: estimated, and counted",28,30,"#e9edf6"],
  ["layer",28,68,"#9aa5bd"],
  ["rows x columns",150,68,"#9aa5bd"],
  ["parameters of its adapter",270,68,"#9aa5bd"],
  ["embedding",28,97,"#e9edf6"],
  ["30000 x 512",150,97,"#9aa5bd"],
  ["no adapter",270,97,"#9aa5bd"],
  ["block0.q",28,121,"#e9edf6"],
  ["512 x 512",150,121,"#9aa5bd"],
  ["16,384",295.45,124,"#62d98a"],
  ["block0.v",28,145,"#e9edf6"],
  ["512 x 512",150,145,"#9aa5bd"],
  ["16,384",295.45,148,"#62d98a"],
  ["block0.up",28,169,"#e9edf6"],
  ["2048 x 512",150,169,"#9aa5bd"],
  ["40,960",321.63,172,"#62d98a"],
  ["block0.down",28,193,"#e9edf6"],
  ["512 x 2048",150,193,"#9aa5bd"],
  ["40,960",321.63,196,"#62d98a"],
  ["block1.q",28,217,"#e9edf6"],
  ["512 x 512",150,217,"#9aa5bd"],
  ["16,384",295.45,220,"#62d98a"],
  ["block1.v",28,241,"#e9edf6"],
  ["512 x 512",150,241,"#9aa5bd"],
  ["16,384",295.45,244,"#62d98a"],
  ["block1.up",28,265,"#e9edf6"],
  ["2048 x 512",150,265,"#9aa5bd"],
  ["40,960",321.63,268,"#62d98a"],
  ["block1.down",28,289,"#e9edf6"],
  ["512 x 2048",150,289,"#9aa5bd"],
  ["40,960",321.63,292,"#62d98a"],
  ["head",28,313,"#e9edf6"],
  ["30000 x 512",150,313,"#9aa5bd"],
  ["488,192",798,316,"#62d98a"],
  ["as shipped, the same 16,384 for each of 9 layers: 147,456 parameters, 0.41 percent of the model",28,352,"#e2606c"],
  ["counted layer by layer: 717,568 parameters, 2.00 percent of the model",28,370,"#62d98a"],
  ["the adapter of the head alone is 488,192: 68 percent of them",28,388,"#e9edf6"],
  ["practice: with a rank of 4 for the head, 351,424 parameters, 0.98 percent of the model",28,406,"#f0b94b"],
  ["the estimate for a layer",54,464,"#9aa5bd"],
  ["its adapter, counted from its shape",274,464,"#9aa5bd"],
];
const PUBLISHED_DIGEST = '427b757403723e5fb12de9bcefbff21f4946ebf0a21ce7c09c332fc884a6424a';
const FURTHER_CAPTIONS = [
  [
    "10 layers of a small model, each with its shape. An adapter of rank 8 adds 8 times its rows and columns together.",
    "As shipped, the plan took 2 times the rank times the hidden width, 8,192, for each of the 9 layers: 73,728 in all.",
    "For the 4 square layers, 512 by 512, that is exactly right: 8,192 each.",
    "The 4 layers of 2048 by 512, or the other way round, have adapters of 20,480: two and a half times the estimate.",
    "The head is 100,000 by 512. Its adapter has 804,096 parameters, about 98 times the estimate for a layer.",
    "Counted layer by layer: 918,784 parameters to train, 0.85 percent of the model, where the plan said 73,728 and 0.07 percent.",
    "Practice variation: a rank of 2 for the head. Its adapter shrinks to 201,024 parameters, and all adapters together to 315,712.",
  ],
  [
    "10 layers of a small model, each with its shape. An adapter of rank 4 adds 4 times its rows and columns together.",
    "As shipped, the plan took 2 times the rank times the hidden width, 8,192, for each of the 7 layers: 57,344 in all.",
    "For the 4 square layers, 1024 by 1024, that is exactly right: 8,192 each.",
    "The 2 layers of 1024 by 4096 have adapters of 20,480: two and a half times the estimate.",
    "The head is 16,000 by 1024. Its adapter has 68,096 parameters, about 8 times the estimate for a layer.",
    "Counted layer by layer: 141,824 parameters to train, 0.26 percent of the model, where the plan said 57,344 and 0.11 percent.",
    "Practice variation: a rank of 2 for the head. Its adapter shrinks to 34,048 parameters, and all adapters together to 107,776.",
  ],
];
test('the further inputs replay what the Python solution traces, worked out again apart from the model', () => {
  assert.equal(ALTERNATES.length, 2);
  traceHolds(lessonReplay.trace, data, "the lesson's layers");
  for (const replay of further()) {
    assert.deepEqual(Object.keys(replay.data), INPUT, replay.label);
    assert.deepEqual(replay.trace, replay.stored, `${replay.label}: the trace is the one the Python suite derives`);
    traceHolds(replay.trace, replay.data, replay.label);
    // Each adapter found a third way, as the lesson's own test finds it: its two matrices built and their cells counted.
    for (const layer of replay.trace.layers) if (layer.adapter !== null) assert.equal(layer.adapter, cellsOfAdapter(layer.rows, layer.columns, replay.trace.rank), `${replay.label}: ${layer.name}`);
  }
  const modelOf = (hidden, vocabulary) => [['embedding', vocabulary, hidden],
    ...[0, 1].flatMap((number) => [[`block${number}.q`, hidden, hidden], [`block${number}.v`, hidden, hidden], [`block${number}.up`, 4 * hidden, hidden], [`block${number}.down`, hidden, 4 * hidden]]),
    ['head', vocabulary, hidden]];
  assert.deepEqual(ALTERNATES, [{ rank: 8, hidden: 512, targets: ['q', 'v', 'up', 'down', 'head'], layers: modelOf(512, 100000), practice: { ranks: { head: 2 } } },
    { rank: 4, hidden: 1024, targets: ['q', 'v', 'down', 'head'], layers: modelOf(1024, 16000), practice: { ranks: { head: 2 } } }]);
  // For each, the adapter of every layer, the plan and the count with their shares of the model, the head's share of the
  // adapters, and the practice: the lesson's, the multilingual model's and the wider model's.
  assert.deepEqual([lessonReplay, ...further()].map(({ trace: built }) => [built.layers.map((layer) => layer.adapter), built.base, built.shipped, built.rule, built.largest, built.practice]), [
    [[null, 16384, 16384, 40960, 40960, 16384, 16384, 40960, 40960, 488192], 35962880, { parameters: 147456, percent: 0.41 }, { parameters: 717568, percent: 2 },
      { name: 'head', parameters: 488192, percent: 68 }, { rank: 4, head: 122048, parameters: 351424, percent: 0.98 }],
    [[null, 8192, 8192, 20480, 20480, 8192, 8192, 20480, 20480, 804096], 107642880, { parameters: 73728, percent: 0.07 }, { parameters: 918784, percent: 0.85 },
      { name: 'head', parameters: 804096, percent: 88 }, { rank: 2, head: 201024, parameters: 315712, percent: 0.29 }],
    [[null, 8192, 8192, null, 20480, 8192, 8192, null, 20480, 68096], 53739520, { parameters: 57344, percent: 0.11 }, { parameters: 141824, percent: 0.26 },
      { name: 'head', parameters: 68096, percent: 48 }, { rank: 2, head: 34048, parameters: 107776, percent: 0.2 }],
  ]);
  // The count against the plan: nearly five times it for the lesson, more than twelve times for the multilingual model,
  // and about two and a half times for the wider one, whose two largest layers get no adapter.
  assert.deepEqual([lessonReplay, ...further()].map(({ trace: built }) => Math.round((100 * built.rule.parameters) / built.shipped.parameters) / 100), [4.87, 12.46, 2.47]);
});

test("the further inputs leave the lesson's own figure exactly as published", () => {
  assert.deepEqual(lessonReplay.timeline.beats.map((beat) => beat.caption), PUBLISHED);
  assert.equal(digestOf(lessonReplay), PUBLISHED_DIGEST, "every frame of the lesson's own figure, every 0.1 s");
  const end = drawnFor(lessonReplay, lessonReplay.timeline.duration);
  assert.deepEqual(end.texts.map((item) => [item.text, Math.round(item.x * 100) / 100, item.y, item.color]), PUBLISHED_TEXTS);
});

test("each further input is another model than the lesson's, and its captions' claims hold", () => {
  const all = [lessonReplay, ...further()];
  for (const replay of all) claimsHold(replay.data, replay.label);
  // The rank, the vocabulary and the head's share of the adapters: no two inputs share one.
  const features = all.map(({ trace: built }) => [built.rank, built.layers[9].rows, built.largest.percent]);
  assert.deepEqual(features, [[16, 30000, 68], [8, 100000, 88], [4, 16000, 48]]);
  for (let one = 0; one < all.length; one += 1) {
    for (let other = one + 1; other < all.length; other += 1) {
      features[one].forEach((value, which) => assert.notEqual(value, features[other][which], `each further input is another model than the lesson's: ${all[one].label}, ${all[other].label}, ${which}`));
    }
  }
});

test('each further input states what was found in its captions, at a reading pace, and keeps the published steps and their lengths', () => {
  assert.deepEqual(further().map((replay) => replay.timeline.beats.map((beat) => beat.caption)), FURTHER_CAPTIONS);
  for (const replay of [lessonReplay, ...further()]) {
    assert.deepEqual(replay.timeline.beats.map((beat) => beat.caption), captionsFor(replay.data), `${replay.label}: the captions, written from the two matrices of each adapter`);
    assert.deepEqual(replay.timeline.beats.map((beat) => [beat.kind, beat.duration]), STEPS.map((kind) => [kind, SECONDS[kind]]), replay.label);
    assert.deepEqual(replay.timeline.markers, lessonReplay.timeline.markers, replay.label);
    for (const beat of replay.timeline.beats) {
      assert.ok(beat.caption.length / beat.duration <= 60, `${replay.label}, ${beat.kind}: ${(beat.caption.length / beat.duration).toFixed(1)} characters a second`);
      assert.ok(!/[\u2014\u2013]/.test(beat.caption), `${replay.label}, ${beat.kind}: no dashes`);
    }
  }
});

test("each further input moves at the lesson's pace: every row, bar, value, line and ring as far at every moment as the published steps put it", () => {
  for (const replay of [lessonReplay, ...further()]) {
    for (let t = 0; t <= replay.timeline.duration + 1e-9; t += 0.05) sceneHolds(replay, t);
    for (const moment of stepEnds(replay)) sceneHolds(replay, moment);
  }
});

test('each further input: each text is written where its part of the picture stands, as solid as that part, aligned and sized as the lesson writes it', () => {
  for (const replay of [lessonReplay, ...further()]) {
    // Every 0.1 s, and 0.02 s later, where a text that comes in over 0.3 s is a fifteenth of the way.
    for (let t = 0; t <= replay.timeline.duration + 1e-9; t += 0.1) for (const moment of [t, t + 0.02]) textsHold(replay, moment, pacedOf(replay, moment));
    for (const moment of stepEnds(replay)) textsHold(replay, moment, pacedOf(replay, moment));
  }
});

test('each further input: every bar, swatch and ring is drawn where its part of the picture stands, and as solid, and every ring keeps inside what the limits promise', () => {
  for (const replay of [lessonReplay, ...further()]) {
    // Every 0.1 s, and 0.01, 0.02, 0.04, 0.06 and 0.09 s later: each ring begins and vanishes on a twentieth of a second,
    // so each is seen in the first hundredth of a second of its closing and the last of its fading.
    for (let t = 0; t <= replay.timeline.duration + 1e-9; t += 0.1) for (const moment of [t, t + 0.01, t + 0.02, t + 0.04, t + 0.06, t + 0.09]) shapesHold(replay, moment, pacedOf(replay, moment));
    for (const moment of stepEnds(replay)) shapesHold(replay, moment, pacedOf(replay, moment));
    ringsKeep(replay, replay.label, 0.05);
  }
});

test('each further input ends on the picture its layers give, and keeps every text on the canvas and apart where it rests', () => {
  for (const replay of [lessonReplay, ...further()]) {
    const end = replay.at(replay.timeline.duration);
    const w = workedOut(replay.data);
    assert.equal(end.finished, true, replay.label);
    assert.deepEqual([end.listed, end.estimate, end.shippedLine, end.ruleLine, end.largestLine, end.practiceLine], [10, 1, 1, 1, 1, 1], replay.label);
    const drawn = drawnFor(replay, replay.timeline.duration);
    // Each bar, read back: beside every layer with an adapter the red estimate, one length for all, and the green count,
    // as long against the head's 520 px as its adapter, with its value 8 px after its end.
    const bar = (parameters) => HEAD_BAR * parameters / w.sizes.get('head');
    const rowsWith = replay.data.layers.flatMap(([name], place) => (w.sizes.has(name) ? [place] : []));
    const barsIn = (color, tall) => drawn.rects.filter((rect) => rect.color === color && rect.h === tall && rect.y < 330).map((rect) => [micro(rect.x), micro(rect.y), micro(rect.w)]);
    assert.deepEqual(barsIn(RED_COLOR, 4), rowsWith.map((place) => [270, rowTop(place) + 4, micro(bar(w.assumed))]), `${replay.label}: the estimate beside every layer with an adapter, one length`);
    assert.deepEqual(barsIn(GREEN_COLOR, 8), rowsWith.map((place) => [270, rowTop(place) + 10, micro(bar(w.sizes.get(replay.data.layers[place][0])))]), `${replay.label}: each count as long as its adapter`);
    assert.equal(micro(bar(w.sizes.get('head'))), HEAD_BAR, `${replay.label}: the head's bar the full length`);
    const texts = drawn.texts.map((item) => [item.text, micro(item.x), micro(item.y)]);
    const written = (text, x, y) => assert.ok(texts.some(([one, atX, atY]) => one === text && atX === micro(x) && atY === micro(y)), `${replay.label}: "${text}" at ${micro(x)}, ${micro(y)} in the finished picture`);
    for (const [place, [name, rows, columns]] of replay.data.layers.entries()) {
      written(name, LEFT, rowTop(place) + 15);
      written(`${rows} x ${columns}`, SHAPE_X, rowTop(place) + 15);
      if (w.sizes.has(name)) written(grouped(w.sizes.get(name)), 270 + bar(w.sizes.get(name)) + 8, rowTop(place) + 18);
      else written('no adapter', 270, rowTop(place) + 15);
    }
    linesUnder(replay.data, w).forEach((line, k) => written(line, LEFT, Object.values(LINE_AT)[k]));
    assert.deepEqual(drawn.paths, [], `${replay.label}: nothing that moved is left drawn once the figure rests`);
    keepsApart(replay, replay.label, [...stepEnds(replay), replay.timeline.duration]);
  }
});

// Inputs at the edges of the limits: the same list, under the same names, as the Python suite's. Each is the lesson's
// layers, the multilingual model's or the wider model's with changes, a path and a value each (GONE takes the name
// away), or a whole input.
// Each is drawn (key null), or refused at the first limit it breaks, with the reason below.
const GONE = '@gone@';
const LIMIT_CASES = [
  {"name": "no practice", "base": "lesson", "changes": [[["practice"], "@gone@"]], "key": "input"},
  {"name": "a key the figure does not know", "base": "lesson", "changes": [[["vocabulary"], 30000]], "key": "input"},
  {"name": "a sixth key named __proto__", "base": null, "input": {"rank": 16, "hidden": 512, "targets": ["q", "v", "up", "down", "head"], "layers": [["embedding", 30000, 512], ["block0.q", 512, 512], ["block0.v", 512, 512], ["block0.up", 2048, 512], ["block0.down", 512, 2048], ["block1.q", 512, 512], ["block1.v", 512, 512], ["block1.up", 2048, 512], ["block1.down", 512, 2048], ["head", 30000, 512]], "practice": {"ranks": {"head": 4}}, ["__proto__"]: 1}, "key": "input"},
  {"name": "a list in place of the input", "base": null, "input": [16, 512, ["q", "v", "up", "down", "head"], [["embedding", 30000, 512], ["block0.q", 512, 512], ["block0.v", 512, 512], ["block0.up", 2048, 512], ["block0.down", 512, 2048], ["block1.q", 512, 512], ["block1.v", 512, 512], ["block1.up", 2048, 512], ["block1.down", 512, 2048], ["head", 30000, 512]], {"ranks": {"head": 4}}], "key": "input"},
  {"name": "nothing in place of the input", "base": null, "input": null, "key": "input"},
  {"name": "a practice with no ranks", "base": "lesson", "changes": [[["practice"], {}]], "key": "practice"},
  {"name": "a rank for q as well as for the head", "base": "lesson", "changes": [[["practice"], {"ranks": {"head": 4, "q": 8}}]], "key": "practice"},
  {"name": "a rank for the embedding in place of the head", "base": "lesson", "changes": [[["practice"], {"ranks": {"embedding": 4}}]], "key": "practice"},
  {"name": "the practice written as text", "base": "lesson", "changes": [[["practice"], "head 4"]], "key": "practice"},
  {"name": "the ranks as a list", "base": "lesson", "changes": [[["practice"], {"ranks": [4]}]], "key": "practice"},
  {"name": "a rank named __proto__ beside the head's", "base": null, "input": {"rank": 16, "hidden": 512, "targets": ["q", "v", "up", "down", "head"], "layers": [["embedding", 30000, 512], ["block0.q", 512, 512], ["block0.v", 512, 512], ["block0.up", 2048, 512], ["block0.down", 512, 2048], ["block1.q", 512, 512], ["block1.v", 512, 512], ["block1.up", 2048, 512], ["block1.down", 512, 2048], ["head", 30000, 512]], "practice": {"ranks": {"head": 4, ["__proto__"]: 2}}}, "key": "practice"},
  {"name": "nine layers", "base": "lesson", "changes": [[["layers"], [["embedding", 30000, 512], ["block0.q", 512, 512], ["block0.v", 512, 512], ["block0.up", 2048, 512], ["block0.down", 512, 2048], ["block1.q", 512, 512], ["block1.v", 512, 512], ["block1.up", 2048, 512], ["block1.down", 512, 2048]]]], "key": "count"},
  {"name": "eleven layers", "base": "lesson", "changes": [[["layers"], [["embedding", 30000, 512], ["block0.q", 512, 512], ["block0.v", 512, 512], ["block0.up", 2048, 512], ["block0.down", 512, 2048], ["block1.q", 512, 512], ["block1.v", 512, 512], ["block1.up", 2048, 512], ["block1.down", 512, 2048], ["final.norm", 512, 1], ["head", 30000, 512]]]], "key": "count"},
  {"name": "the layers written as text", "base": "lesson", "changes": [[["layers"], "embedding, block0.q, head"]], "key": "count"},
  {"name": "no list of layers", "base": "lesson", "changes": [[["layers"], null]], "key": "count"},
  {"name": "an embedding of no rows", "base": "lesson", "changes": [[["layers", 0, 1], 0]], "key": "layer"},
  {"name": "an embedding of minus 512 columns", "base": "lesson", "changes": [[["layers", 0, 2], -512]], "key": "layer"},
  {"name": "an embedding of no columns", "base": "lesson", "changes": [[["layers", 0, 2], 0]], "key": "layer"},
  {"name": "a square layer of 512.5 columns", "base": "lesson", "changes": [[["layers", 1, 2], 512.5]], "key": "layer"},
  {"name": "the rows of the head written as text", "base": "lesson", "changes": [[["layers", 9, 1], "30000"]], "key": "layer"},
  {"name": "rows that are true", "base": "lesson", "changes": [[["layers", 0, 1], true]], "key": "layer"},
  {"name": "an embedding without its columns", "base": "lesson", "changes": [[["layers", 0], ["embedding", 30000]]], "key": "layer"},
  {"name": "a layer with a fourth value", "base": "lesson", "changes": [[["layers", 0], ["embedding", 30000, 512, 1]]], "key": "layer"},
  {"name": "a layer named by a number", "base": "lesson", "changes": [[["layers", 0, 0], 7]], "key": "layer"},
  {"name": "a layer written as an object", "base": "lesson", "changes": [[["layers", 0], {"name": "embedding", "rows": 30000, "columns": 512}]], "key": "layer"},
  {"name": "an embedding of 2 to the 53 rows, past the whole numbers a double holds", "base": "lesson", "changes": [[["layers", 0, 1], 9007199254740992]], "key": "layer"},
  {"name": "an embedding of 2 to the 53 less 1 rows, the largest a double holds", "base": "lesson", "changes": [[["layers", 0, 1], 9007199254740991]], "key": "shape"},
  {"name": "whole numbers written with a point", "base": "lesson", "changes": [[["layers", 0, 1], 30000.0], [["layers", 9, 2], 512.0], [["rank"], 16.0], [["practice", "ranks", "head"], 4.0]], "key": null},
  {"name": "a name of 18 characters", "base": "lesson", "changes": [[["layers", 0, 0], "embedding.tokens.x"]], "key": "name"},
  {"name": "a name of 17 characters", "base": "lesson", "changes": [[["layers", 0, 0], "embedding.tokens_"]], "key": null},
  {"name": "an empty name", "base": "lesson", "changes": [[["layers", 0, 0], ""]], "key": "name"},
  {"name": "a name with a space", "base": "lesson", "changes": [[["layers", 1, 0], "block0 q"]], "key": "name"},
  {"name": "a name with a letter the monospace face may not hold", "base": "lesson", "changes": [[["layers", 0, 0], "embédding"]], "key": "name"},
  {"name": "a name with a slash", "base": "lesson", "changes": [[["layers", 1, 0], "block0/q"]], "key": "name"},
  {"name": "the head named with a newline after it", "base": "lesson", "changes": [[["layers", 9, 0], "head\n"]], "key": "name"},
  {"name": "names with hyphens and underscores", "base": "lesson", "changes": [[["layers", 0, 0], "tok_embed-0"], [["layers", 1, 0], "layer-0.q"]], "key": null},
  {"name": "a layer of the kind constructor", "base": "lesson", "changes": [[["layers", 0, 0], "e.constructor"]], "key": "taken"},
  {"name": "a layer named __proto__", "base": "lesson", "changes": [[["layers", 0, 0], "__proto__"]], "key": "taken"},
  {"name": "a layer named toString", "base": "lesson", "changes": [[["layers", 0, 0], "toString"]], "key": "taken"},
  {"name": "a layer of the kind valueOf", "base": "lesson", "changes": [[["layers", 0, 0], "tied.valueOf"]], "key": "taken"},
  {"name": "a layer named hasOwnProperty", "base": "lesson", "changes": [[["layers", 0, 0], "hasOwnProperty"]], "key": "taken"},
  {"name": "a layer named prototype, which no object answers to", "base": "lesson", "changes": [[["layers", 0, 0], "prototype"]], "key": null},
  {"name": "a layer named toJSON, which no object answers to", "base": "lesson", "changes": [[["layers", 0, 0], "toJSON"]], "key": null},
  {"name": "two layers named block0.q", "base": "lesson", "changes": [[["layers", 5, 0], "block0.q"]], "key": "unique"},
  {"name": "the embedding named head as well", "base": "lesson", "changes": [[["layers", 0, 0], "head"]], "key": "unique"},
  {"name": "a model a million wide, whose shapes are 17 characters", "base": null, "input": {"rank": 1000, "hidden": 1000000, "targets": ["q", "v", "up", "down", "head"], "layers": [["embedding", 7000000, 1000000], ["block0.q", 1000000, 1000000], ["block0.v", 1000000, 1000000], ["block0.up", 4000000, 1000000], ["block0.down", 1000000, 4000000], ["block1.q", 1000000, 1000000], ["block1.v", 1000000, 1000000], ["block1.up", 4000000, 1000000], ["block1.down", 1000000, 4000000], ["head", 7000000, 1000000]], "practice": {"ranks": {"head": 500}}}, "key": null},
  {"name": "a model a million wide with an embedding of 70000000 x 1000000, 18 characters", "base": null, "input": {"rank": 1000, "hidden": 1000000, "targets": ["q", "v", "up", "down", "head"], "layers": [["embedding", 70000000, 1000000], ["block0.q", 1000000, 1000000], ["block0.v", 1000000, 1000000], ["block0.up", 4000000, 1000000], ["block0.down", 1000000, 4000000], ["block1.q", 1000000, 1000000], ["block1.v", 1000000, 1000000], ["block1.up", 4000000, 1000000], ["block1.down", 1000000, 4000000], ["head", 7000000, 1000000]], "practice": {"ranks": {"head": 500}}}, "key": "shape"},
  {"name": "an embedding of 100000000000 x 512, 18 characters", "base": "lesson", "changes": [[["layers", 0, 1], 100000000000]], "key": "shape"},
  {"name": "a rank of 0", "base": "lesson", "changes": [[["rank"], 0]], "key": "rank"},
  {"name": "a rank of 16.5", "base": "lesson", "changes": [[["rank"], 16.5]], "key": "rank"},
  {"name": "a rank of 512, as wide as the layers", "base": "lesson", "changes": [[["rank"], 512]], "key": "rank"},
  {"name": "a rank of 511, one less than the hidden width", "base": "lesson", "changes": [[["rank"], 511]], "key": null},
  {"name": "a rank written as text", "base": "lesson", "changes": [[["rank"], "16"]], "key": "rank"},
  {"name": "a rank that is true", "base": "lesson", "changes": [[["rank"], true]], "key": "rank"},
  {"name": "no hidden width", "base": "lesson", "changes": [[["hidden"], null]], "key": "rank"},
  {"name": "a rank of 16 for the head, the rank itself", "base": "lesson", "changes": [[["practice", "ranks", "head"], 16]], "key": "smaller"},
  {"name": "a rank of 15 for the head", "base": "lesson", "changes": [[["practice", "ranks", "head"], 15]], "key": null},
  {"name": "a rank of 1 for the head", "base": "lesson", "changes": [[["practice", "ranks", "head"], 1]], "key": null},
  {"name": "a rank of 0 for the head", "base": "lesson", "changes": [[["practice", "ranks", "head"], 0]], "key": "smaller"},
  {"name": "a rank of 2.5 for the head", "base": "lesson", "changes": [[["practice", "ranks", "head"], 2.5]], "key": "smaller"},
  {"name": "a rank for the head written as text", "base": "lesson", "changes": [[["practice", "ranks", "head"], "4"]], "key": "smaller"},
  {"name": "the targets written as text", "base": "lesson", "changes": [[["targets"], "q v up down head"]], "key": "targets"},
  {"name": "a target that is a number", "base": "lesson", "changes": [[["targets"], ["q", "v", "up", "down", "head", 7]]], "key": "targets"},
  {"name": "no targets", "base": "lesson", "changes": [[["targets"], null]], "key": "targets"},
  {"name": "no head", "base": "lesson", "changes": [[["layers", 9, 0], "output"]], "key": "head"},
  {"name": "the head named output.head", "base": "lesson", "changes": [[["layers", 9, 0], "output.head"]], "key": "head"},
  {"name": "a second layer of the kind head", "base": "lesson", "changes": [[["layers", 0, 0], "tied.head"]], "key": "head"},
  {"name": "no adapter on the head", "base": "lesson", "changes": [[["targets"], ["q", "v", "up", "down"]]], "key": "head"},
  {"name": "the head listed first", "base": "lesson", "changes": [[["layers", 0], ["head", 30000, 512]], [["layers", 9], ["embedding", 30000, 512]]], "key": null},
  {"name": "adapters on the embedding too", "base": "lesson", "changes": [[["targets"], ["q", "v", "up", "down", "head", "embedding"]]], "key": "kinds"},
  {"name": "a square layer of 256 by 256", "base": "lesson", "changes": [[["layers", 1], ["block0.q", 256, 256]]], "key": "kinds"},
  {"name": "an up-projection three times as wide", "base": "lesson", "changes": [[["layers", 3], ["block0.up", 1536, 512]]], "key": "kinds"},
  {"name": "the up-projections of 512 by 2048, lying as the down-projections do", "base": "lesson", "changes": [[["layers", 3], ["block0.up", 512, 2048]], [["layers", 7], ["block1.up", 512, 2048]]], "key": null},
  {"name": "adapters on q alone of the square layers", "base": "lesson", "changes": [[["targets"], ["q", "up", "down", "head"]]], "key": null},
  {"name": "one square layer", "base": "lesson", "changes": [[["targets"], ["q", "up", "down", "head"]], [["layers", 5, 0], "block1.k"]], "key": "square"},
  {"name": "no square layer", "base": "lesson", "changes": [[["targets"], ["up", "down", "head"]]], "key": "square"},
  {"name": "six square layers", "base": null, "input": {"rank": 16, "hidden": 512, "targets": ["q", "up", "head"], "layers": [["embedding", 30000, 512], ["sq0.q", 512, 512], ["sq1.q", 512, 512], ["sq2.q", 512, 512], ["sq3.q", 512, 512], ["sq4.q", 512, 512], ["sq5.q", 512, 512], ["wd0.up", 2048, 512], ["wd1.up", 2048, 512], ["head", 30000, 512]], "practice": {"ranks": {"head": 4}}}, "key": null},
  {"name": "seven square layers", "base": null, "input": {"rank": 16, "hidden": 512, "targets": ["q", "up", "head"], "layers": [["sq0.q", 512, 512], ["sq1.q", 512, 512], ["sq2.q", 512, 512], ["sq3.q", 512, 512], ["sq4.q", 512, 512], ["sq5.q", 512, 512], ["sq6.q", 512, 512], ["wd0.up", 2048, 512], ["wd1.up", 2048, 512], ["head", 30000, 512]], "practice": {"ranks": {"head": 4}}}, "key": "square"},
  {"name": "one layer four times as wide", "base": "lesson", "changes": [[["targets"], ["q", "v", "up", "head"]], [["layers", 7, 0], "block1.gate"]], "key": "wide"},
  {"name": "no layer four times as wide", "base": "lesson", "changes": [[["targets"], ["q", "v", "head"]]], "key": "wide"},
  {"name": "six layers four times as wide", "base": null, "input": {"rank": 16, "hidden": 512, "targets": ["q", "up", "head"], "layers": [["embedding", 30000, 512], ["sq0.q", 512, 512], ["sq1.q", 512, 512], ["wd0.up", 2048, 512], ["wd1.up", 2048, 512], ["wd2.up", 2048, 512], ["wd3.up", 2048, 512], ["wd4.up", 2048, 512], ["wd5.up", 2048, 512], ["head", 30000, 512]], "practice": {"ranks": {"head": 4}}}, "key": null},
  {"name": "seven layers four times as wide", "base": null, "input": {"rank": 16, "hidden": 512, "targets": ["q", "up", "head"], "layers": [["sq0.q", 512, 512], ["sq1.q", 512, 512], ["wd0.up", 2048, 512], ["wd1.up", 2048, 512], ["wd2.up", 2048, 512], ["wd3.up", 2048, 512], ["wd4.up", 2048, 512], ["wd5.up", 2048, 512], ["wd6.up", 2048, 512], ["head", 30000, 512]], "practice": {"ranks": {"head": 4}}}, "key": "wide"},
  {"name": "a head whose adapter is 14 characters", "base": null, "input": {"rank": 1000, "hidden": 1000000, "targets": ["q", "v", "up", "down", "head"], "layers": [["embedding", 9000000, 1000000], ["block0.q", 1000000, 1000000], ["block0.v", 1000000, 1000000], ["block0.up", 4000000, 1000000], ["block0.down", 1000000, 4000000], ["block1.q", 1000000, 1000000], ["block1.v", 1000000, 1000000], ["block1.up", 4000000, 1000000], ["block1.down", 1000000, 4000000], ["head", 9000000, 1000000]], "practice": {"ranks": {"head": 500}}}, "key": null},
  {"name": "a head whose adapter is 15 characters", "base": null, "input": {"rank": 10000, "hidden": 1000000, "targets": ["q", "v", "up", "down", "head"], "layers": [["embedding", 9000000, 1000000], ["block0.q", 1000000, 1000000], ["block0.v", 1000000, 1000000], ["block0.up", 4000000, 1000000], ["block0.down", 1000000, 4000000], ["block1.q", 1000000, 1000000], ["block1.v", 1000000, 1000000], ["block1.up", 4000000, 1000000], ["block1.down", 1000000, 4000000], ["head", 9000000, 1000000]], "practice": {"ranks": {"head": 500}}}, "key": "value"},
  {"name": "a head of 2048 rows, whose adapter is a wide layer's", "base": "lesson", "changes": [[["layers", 9, 1], 2048]], "key": "largest"},
  {"name": "a head of 2049 rows, 16 parameters larger than a wide layer's", "base": "lesson", "changes": [[["layers", 9, 1], 2049]], "key": null},
  {"name": "a head of 512 rows", "base": "lesson", "changes": [[["layers", 9, 1], 512]], "key": "largest"},
  {"name": "a head of 5840 rows, whose plan is 0.625 percent of the model", "base": "lesson", "changes": [[["layers", 9, 1], 5840]], "key": "half"},
  {"name": "a head of 2885 rows, whose count is 1.285 percent of the model", "base": "lesson", "changes": [[["layers", 9, 1], 2885]], "key": "half"},
  {"name": "a head of 106560 rows, whose practice is 0.875 percent of the model", "base": "lesson", "changes": [[["layers", 9, 1], 106560]], "key": "half"},
  {"name": "a head of 67072 rows, whose adapter is 82.5 percent of them", "base": "lesson", "changes": [[["layers", 9, 1], 67072]], "key": "half"},
  {"name": "a head of 3072 rows, whose adapter is 3.5 estimates", "base": "lesson", "changes": [[["layers", 9, 1], 3072]], "key": "half"},
  {"name": "a head of 3073 rows, 3.5 estimates and a sixty-fourth", "base": "lesson", "changes": [[["layers", 9, 1], 3073]], "key": null},
  {"name": "a head of 782617 rows, whose plan is 3.50000061 hundredths of a percent, within a millionth of a half", "base": "lesson", "changes": [[["layers", 9, 1], 782617]], "key": "half"},
  {"name": "a head of 80749 rows, whose practice is 89.50000103 hundredths of a percent, just past a millionth from a half", "base": "lesson", "changes": [[["layers", 9, 1], 80749]], "key": null},
  {"name": "an embedding of 100000000 x 512", "base": "lesson", "changes": [[["layers", 0, 1], 100000000]], "key": "percent"},
  {"name": "an embedding of 5760000 x 512, the plan at 0.0049 percent", "base": "lesson", "changes": [[["layers", 0, 1], 5760000]], "key": "percent"},
  {"name": "an embedding of 5719000 x 512, the plan at 0.0050 percent, written 0.01", "base": "lesson", "changes": [[["layers", 0, 1], 5719000]], "key": null},
  {"name": "a rank of 2080 with 2073 for the head, whose ring ends at the head's value", "base": null, "input": {"rank": 2080, "hidden": 4096, "targets": ["q", "v", "up", "down", "head"], "layers": [["embedding", 50000, 4096], ["block0.q", 4096, 4096], ["block0.v", 4096, 4096], ["block0.up", 16384, 4096], ["block0.down", 4096, 16384], ["block1.q", 4096, 4096], ["block1.v", 4096, 4096], ["block1.up", 16384, 4096], ["block1.down", 4096, 16384], ["head", 50000, 4096]], "practice": {"ranks": {"head": 2073}}}, "key": null},
  {"name": "a rank of 2080 with 2074 for the head, whose ring ends past the head's value", "base": null, "input": {"rank": 2080, "hidden": 4096, "targets": ["q", "v", "up", "down", "head"], "layers": [["embedding", 50000, 4096], ["block0.q", 4096, 4096], ["block0.v", 4096, 4096], ["block0.up", 16384, 4096], ["block0.down", 4096, 16384], ["block1.q", 4096, 4096], ["block1.v", 4096, 4096], ["block1.up", 16384, 4096], ["block1.down", 4096, 16384], ["head", 50000, 4096]], "practice": {"ranks": {"head": 2074}}}, "key": "keeps"},
  {"name": "the multilingual model with adapters of rank 16", "base": "multilingual", "changes": [[["rank"], 16]], "key": null},
  {"name": "the wider model with adapters on the up-projections too", "base": "wider", "changes": [[["targets"], ["q", "v", "up", "down", "head"]]], "key": null},
  {"name": "the wider model with a rank of 3 for the head", "base": "wider", "changes": [[["rank"], 8], [["practice", "ranks", "head"], 3]], "key": null},
];
const BASES = { lesson: data, multilingual: ALTERNATES[0], wider: ALTERNATES[1] };
const inputOf = ({ base, changes, input }) => {
  if (base === null) return structuredClone(input);
  const built = structuredClone(BASES[base]);
  for (const [path, value] of changes) {
    let holder = built;
    for (const part of path.slice(0, -1)) holder = holder[part];
    if (value === GONE) delete holder[path.at(-1)];
    else holder[path.at(-1)] = structuredClone(value);
  }
  return built;
};
const REFUSALS = {
  "no practice": "the input holds exactly rank, hidden, targets, layers and practice",
  "a key the figure does not know": "the input holds exactly rank, hidden, targets, layers and practice",
  "a sixth key named __proto__": "the input holds exactly rank, hidden, targets, layers and practice",
  "a list in place of the input": "the input holds exactly rank, hidden, targets, layers and practice",
  "nothing in place of the input": "the input holds exactly rank, hidden, targets, layers and practice",
  "a practice with no ranks": "the practice is {}: exactly a rank for the head, as its caption gives the head a rank of its own",
  "a rank for q as well as for the head": "the practice is {\"ranks\":{\"head\":4,\"q\":8}}: exactly a rank for the head, as its caption gives the head a rank of its own",
  "a rank for the embedding in place of the head": "the practice is {\"ranks\":{\"embedding\":4}}: exactly a rank for the head, as its caption gives the head a rank of its own",
  "the practice written as text": "the practice is \"head 4\": exactly a rank for the head, as its caption gives the head a rank of its own",
  "the ranks as a list": "the practice is {\"ranks\":[4]}: exactly a rank for the head, as its caption gives the head a rank of its own",
  "a rank named __proto__ beside the head's": "the practice is {\"ranks\":{\"head\":4,\"__proto__\":2}}: exactly a rank for the head, as its caption gives the head a rank of its own",
  "nine layers": "the layers are a list of 9: a list of 10, as the title counts ten layers",
  "eleven layers": "the layers are a list of 11: a list of 10, as the title counts ten layers",
  "the layers written as text": "the layers are \"embedding, block0.q, head\": a list of 10, as the title counts ten layers",
  "no list of layers": "the layers are null: a list of 10, as the title counts ten layers",
  "an embedding of no rows": "layer 1 is [\"embedding\",0,512]: a name and two whole numbers from 1 to 9007199254740991, its rows and its columns, which the figure counts exactly",
  "an embedding of minus 512 columns": "layer 1 is [\"embedding\",30000,-512]: a name and two whole numbers from 1 to 9007199254740991, its rows and its columns, which the figure counts exactly",
  "an embedding of no columns": "layer 1 is [\"embedding\",30000,0]: a name and two whole numbers from 1 to 9007199254740991, its rows and its columns, which the figure counts exactly",
  "a square layer of 512.5 columns": "layer 2 is [\"block0.q\",512,512.5]: a name and two whole numbers from 1 to 9007199254740991, its rows and its columns, which the figure counts exactly",
  "the rows of the head written as text": "layer 10 is [\"head\",\"30000\",512]: a name and two whole numbers from 1 to 9007199254740991, its rows and its columns, which the figure counts exactly",
  "rows that are true": "layer 1 is [\"embedding\",true,512]: a name and two whole numbers from 1 to 9007199254740991, its rows and its columns, which the figure counts exactly",
  "an embedding without its columns": "layer 1 is [\"embedding\",30000]: a name and two whole numbers from 1 to 9007199254740991, its rows and its columns, which the figure counts exactly",
  "a layer with a fourth value": "layer 1 is [\"embedding\",30000,512,1]: a name and two whole numbers from 1 to 9007199254740991, its rows and its columns, which the figure counts exactly",
  "a layer named by a number": "layer 1 is [7,30000,512]: a name and two whole numbers from 1 to 9007199254740991, its rows and its columns, which the figure counts exactly",
  "a layer written as an object": "layer 1 is {\"name\":\"embedding\",\"rows\":30000,\"columns\":512}: a name and two whole numbers from 1 to 9007199254740991, its rows and its columns, which the figure counts exactly",
  "an embedding of 2 to the 53 rows, past the whole numbers a double holds": "layer 1 is [\"embedding\",9007199254740992,512]: a name and two whole numbers from 1 to 9007199254740991, its rows and its columns, which the figure counts exactly",
  "an embedding of 2 to the 53 less 1 rows, the largest a double holds": "the shape of layer 1, 9007199254740991 x 512, is 22 characters: at most 17, as the ring that closes on the column of shapes ends before the bars",
  "a name of 18 characters": "layer 1 is named \"embedding.tokens.x\": 1 to 17 characters, each a letter, a digit, a point, an underscore or a hyphen, as a name is written from 28 px in characters of 6.3 px and ends before the ring that closes on the column of shapes",
  "an empty name": "layer 1 is named \"\": 1 to 17 characters, each a letter, a digit, a point, an underscore or a hyphen, as a name is written from 28 px in characters of 6.3 px and ends before the ring that closes on the column of shapes",
  "a name with a space": "layer 2 is named \"block0 q\": 1 to 17 characters, each a letter, a digit, a point, an underscore or a hyphen, as a name is written from 28 px in characters of 6.3 px and ends before the ring that closes on the column of shapes",
  "a name with a letter the monospace face may not hold": "layer 1 is named \"embédding\": 1 to 17 characters, each a letter, a digit, a point, an underscore or a hyphen, as a name is written from 28 px in characters of 6.3 px and ends before the ring that closes on the column of shapes",
  "a name with a slash": "layer 2 is named \"block0/q\": 1 to 17 characters, each a letter, a digit, a point, an underscore or a hyphen, as a name is written from 28 px in characters of 6.3 px and ends before the ring that closes on the column of shapes",
  "the head named with a newline after it": "layer 10 is named \"head\\n\": 1 to 17 characters, each a letter, a digit, a point, an underscore or a hyphen, as a name is written from 28 px in characters of 6.3 px and ends before the ring that closes on the column of shapes",
  "a layer of the kind constructor": "layer 1 is named e.constructor, of the kind constructor: a kind that no JavaScript object already answers to, as the figure keeps the adapters by name and the practice its ranks by kind in such objects",
  "a layer named __proto__": "layer 1 is named __proto__, of the kind __proto__: a kind that no JavaScript object already answers to, as the figure keeps the adapters by name and the practice its ranks by kind in such objects",
  "a layer named toString": "layer 1 is named toString, of the kind toString: a kind that no JavaScript object already answers to, as the figure keeps the adapters by name and the practice its ranks by kind in such objects",
  "a layer of the kind valueOf": "layer 1 is named tied.valueOf, of the kind valueOf: a kind that no JavaScript object already answers to, as the figure keeps the adapters by name and the practice its ranks by kind in such objects",
  "a layer named hasOwnProperty": "layer 1 is named hasOwnProperty, of the kind hasOwnProperty: a kind that no JavaScript object already answers to, as the figure keeps the adapters by name and the practice its ranks by kind in such objects",
  "two layers named block0.q": "layers 2 and 6 are both named block0.q: a name for each layer, as the figure finds the adapter of a layer by its name",
  "the embedding named head as well": "layers 1 and 10 are both named head: a name for each layer, as the figure finds the adapter of a layer by its name",
  "a model a million wide with an embedding of 70000000 x 1000000, 18 characters": "the shape of layer 1, 70000000 x 1000000, is 18 characters: at most 17, as the ring that closes on the column of shapes ends before the bars",
  "an embedding of 100000000000 x 512, 18 characters": "the shape of layer 1, 100000000000 x 512, is 18 characters: at most 17, as the ring that closes on the column of shapes ends before the bars",
  "a rank of 0": "the rank is 0 and the hidden width 512: two whole numbers, the rank at least 1 and less than the hidden width, as the adapters are of low rank, narrower than the layers they sit on",
  "a rank of 16.5": "the rank is 16.5 and the hidden width 512: two whole numbers, the rank at least 1 and less than the hidden width, as the adapters are of low rank, narrower than the layers they sit on",
  "a rank of 512, as wide as the layers": "the rank is 512 and the hidden width 512: two whole numbers, the rank at least 1 and less than the hidden width, as the adapters are of low rank, narrower than the layers they sit on",
  "a rank written as text": "the rank is \"16\" and the hidden width 512: two whole numbers, the rank at least 1 and less than the hidden width, as the adapters are of low rank, narrower than the layers they sit on",
  "a rank that is true": "the rank is true and the hidden width 512: two whole numbers, the rank at least 1 and less than the hidden width, as the adapters are of low rank, narrower than the layers they sit on",
  "no hidden width": "the rank is 16 and the hidden width null: two whole numbers, the rank at least 1 and less than the hidden width, as the adapters are of low rank, narrower than the layers they sit on",
  "a rank of 16 for the head, the rank itself": "the practice gives the head a rank of 16: a whole number at least 1 and less than the rank, 16, as its caption says the head's adapter shrinks",
  "a rank of 0 for the head": "the practice gives the head a rank of 0: a whole number at least 1 and less than the rank, 16, as its caption says the head's adapter shrinks",
  "a rank of 2.5 for the head": "the practice gives the head a rank of 2.5: a whole number at least 1 and less than the rank, 16, as its caption says the head's adapter shrinks",
  "a rank for the head written as text": "the practice gives the head a rank of \"4\": a whole number at least 1 and less than the rank, 16, as its caption says the head's adapter shrinks",
  "the targets written as text": "the targets are \"q v up down head\": a list of the kinds of layer that get an adapter",
  "a target that is a number": "the targets are [\"q\",\"v\",\"up\",\"down\",\"head\",7]: a list of the kinds of layer that get an adapter",
  "no targets": "the targets are null: a list of the kinds of layer that get an adapter",
  "no head": "no layer is of the kind head: exactly one, named head, and it gets an adapter, as the captions name the head and the practice gives it a rank of its own",
  "the head named output.head": "the layer of the kind head is output.head: exactly one, named head, and it gets an adapter, as the captions name the head and the practice gives it a rank of its own",
  "a second layer of the kind head": "the layers of the kind head are tied.head and head: exactly one, named head, and it gets an adapter, as the captions name the head and the practice gives it a rank of its own",
  "no adapter on the head": "the layer of the kind head is head, and it gets no adapter: exactly one, named head, and it gets an adapter, as the captions name the head and the practice gives it a rank of its own",
  "adapters on the embedding too": "embedding is 30000 by 512 and gets an adapter: every layer that gets one is 512 by 512, 2048 by 512 or the other way round, or is the head, as the captions count the square layers, the layers four times as wide, and the head",
  "a square layer of 256 by 256": "block0.q is 256 by 256 and gets an adapter: every layer that gets one is 512 by 512, 2048 by 512 or the other way round, or is the head, as the captions count the square layers, the layers four times as wide, and the head",
  "an up-projection three times as wide": "block0.up is 1536 by 512 and gets an adapter: every layer that gets one is 512 by 512, 2048 by 512 or the other way round, or is the head, as the captions count the square layers, the layers four times as wide, and the head",
  "one square layer": "1 square layer gets an adapter: 2 to 6, as the caption names them in the plural and a ring closes on each, one after another, before the rings fade",
  "no square layer": "0 square layers get an adapter: 2 to 6, as the caption names them in the plural and a ring closes on each, one after another, before the rings fade",
  "seven square layers": "7 square layers get an adapter: 2 to 6, as the caption names them in the plural and a ring closes on each, one after another, before the rings fade",
  "one layer four times as wide": "1 layer four times as wide gets an adapter: 2 to 6, as the caption names them in the plural and a ring closes on each, one after another, before the rings fade",
  "no layer four times as wide": "0 layers four times as wide get an adapter: 2 to 6, as the caption names them in the plural and a ring closes on each, one after another, before the rings fade",
  "seven layers four times as wide": "7 layers four times as wide get an adapter: 2 to 6, as the caption names them in the plural and a ring closes on each, one after another, before the rings fade",
  "a head whose adapter is 15 characters": "the adapter of the head is 100,000,000,000, 15 characters: at most 14, as its value is written after the end of its bar, with the ring that closes on it, inside the canvas",
  "a head of 2048 rows, whose adapter is a wide layer's": "the adapter of the head is 40,960, and that of a layer four times as wide 40,960: the head's the larger, as the figure counts the head last, as the largest adapter, whose bar sets the length of every other",
  "a head of 512 rows": "the adapter of the head is 16,384, and that of a layer four times as wide 40,960: the head's the larger, as the figure counts the head last, as the largest adapter, whose bar sets the length of every other",
  "a head of 5840 rows, whose plan is 0.625 percent of the model": "the share of the model as shipped, in hundredths of a percent, is 62.50000000: not within a millionth of a half, as the figure writes it rounded to a whole number, and JavaScript rounds a half up where Python rounds it to the even side",
  "a head of 2885 rows, whose count is 1.285 percent of the model": "the share of the model counted layer by layer, in hundredths of a percent, is 128.50000000: not within a millionth of a half, as the figure writes it rounded to a whole number, and JavaScript rounds a half up where Python rounds it to the even side",
  "a head of 106560 rows, whose practice is 0.875 percent of the model": "the share of the model in the practice, in hundredths of a percent, is 87.50000000: not within a millionth of a half, as the figure writes it rounded to a whole number, and JavaScript rounds a half up where Python rounds it to the even side",
  "a head of 67072 rows, whose adapter is 82.5 percent of them": "the head's share of the adapters, in percent, is 82.50000000: not within a millionth of a half, as the figure writes it rounded to a whole number, and JavaScript rounds a half up where Python rounds it to the even side",
  "a head of 3072 rows, whose adapter is 3.5 estimates": "the head's adapter, in estimates for a layer, is 3.50000000: not within a millionth of a half, as the figure writes it rounded to a whole number, and JavaScript rounds a half up where Python rounds it to the even side",
  "a head of 782617 rows, whose plan is 3.50000061 hundredths of a percent, within a millionth of a half": "the share of the model as shipped, in hundredths of a percent, is 3.50000061: not within a millionth of a half, as the figure writes it rounded to a whole number, and JavaScript rounds a half up where Python rounds it to the even side",
  "an embedding of 100000000 x 512": "as shipped the plan's 147,456 parameters are 0.00 percent of the model's 51,220,602,880: at least 0.01, as the captions write the percent with two decimals",
  "an embedding of 5760000 x 512, the plan at 0.0049 percent": "as shipped the plan's 147,456 parameters are 0.00 percent of the model's 2,969,722,880: at least 0.01, as the captions write the percent with two decimals",
  "a rank of 2080 with 2074 for the head, whose ring ends past the head's value": "the ring on the part of the head's bar that a rank of 2074 keeps ends at 798.25 px: at most 798 px, before the head's value, which is written 8 px after its bar",
};
// The limit each reason names: the key of the limit, and the pattern of its reason.
const KEYS = [
  ['input', /^the input holds exactly rank, hidden, targets, layers and practice$/],
  ['practice', /^the practice is .*: exactly a rank for the head, as its caption gives the head a rank of its own$/s],
  ['count', /^the layers are .*: a list of 10, as the title counts ten layers$/s],
  ['layer', /^layer [0-9]+ is .*: a name and two whole numbers from 1 to 9007199254740991, its rows and its columns, which the figure counts exactly$/s],
  ['name', /^layer [0-9]+ is named .*: 1 to 17 characters, each a letter, a digit, a point, an underscore or a hyphen, as a name is written from 28 px in characters of 6\.3 px and ends before the ring that closes on the column of shapes$/s],
  ['taken', /^layer [0-9]+ is named [A-Za-z0-9._-]+, of the kind [A-Za-z0-9_-]+: a kind that no JavaScript object already answers to, as the figure keeps the adapters by name and the practice its ranks by kind in such objects$/],
  ['unique', /^layers [0-9]+ and [0-9]+ are both named [A-Za-z0-9._-]+: a name for each layer, as the figure finds the adapter of a layer by its name$/],
  ['shape', /^the shape of layer [0-9]+, [0-9]+ x [0-9]+, is [0-9]+ characters: at most 17, as the ring that closes on the column of shapes ends before the bars$/],
  ['rank', /^the rank is .* and the hidden width .*: two whole numbers, the rank at least 1 and less than the hidden width, as the adapters are of low rank, narrower than the layers they sit on$/s],
  ['smaller', /^the practice gives the head a rank of .*: a whole number at least 1 and less than the rank, [0-9]+, as its caption says the head's adapter shrinks$/s],
  ['targets', /^the targets are .*: a list of the kinds of layer that get an adapter$/s],
  ['head', /^(no layer is of the kind head|the layers? of the kind head (is|are) .*): exactly one, named head, and it gets an adapter, as the captions name the head and the practice gives it a rank of its own$/s],
  ['kinds', /^[A-Za-z0-9._-]+ is [0-9]+ by [0-9]+ and gets an adapter: every layer that gets one is [0-9]+ by [0-9]+, [0-9]+ by [0-9]+ or the other way round, or is the head, as the captions count the square layers, the layers four times as wide, and the head$/],
  ['square', /^[0-9]+ square layers? gets? an adapter: 2 to 6, as the caption names them in the plural and a ring closes on each, one after another, before the rings fade$/],
  ['wide', /^[0-9]+ layers? four times as wide gets? an adapter: 2 to 6, as the caption names them in the plural and a ring closes on each, one after another, before the rings fade$/],
  ['value', /^the adapter of the head is [0-9,]+, [0-9]+ characters: at most 14, as its value is written after the end of its bar, with the ring that closes on it, inside the canvas$/],
  ['largest', /^the adapter of the head is [0-9,]+, and that of a layer four times as wide [0-9,]+: the head's the larger, as the figure counts the head last, as the largest adapter, whose bar sets the length of every other$/],
  ['half', /^(the share of the model (as shipped|counted layer by layer|in the practice), in hundredths of a percent,|the head's share of the adapters, in percent,|the head's adapter, in estimates for a layer,) is [0-9]+\.[0-9]{8}: not within a millionth of a half, as the figure writes it rounded to a whole number, and JavaScript rounds a half up where Python rounds it to the even side$/],
  ['percent', /^as shipped the plan's [0-9,]+ parameters are 0\.00 percent of the model's [0-9,]+: at least 0\.01, as the captions write the percent with two decimals$/],
  ['keeps', /^the ring on the part of the head's bar that a rank of [0-9]+ keeps ends at [0-9.]+ px: at most 798 px, before the head's value, which is written 8 px after its bar$/],
];
const keyOf = (message) => {
  const keys = KEYS.filter(([, pattern]) => pattern.test(message)).map(([key]) => key);
  assert.equal(keys.length, 1, `one limit names "${message}"`);
  return keys[0];
};

test('the further inputs are drawn only within the limits: each input at an edge is drawn, or refused with its reason', () => {
  assert.deepEqual(KEYS.map(([key]) => key), ['input', 'practice', 'count', 'layer', 'name', 'taken', 'unique', 'shape', 'rank', 'smaller', 'targets', 'head', 'kinds', 'square', 'wide',
    'value', 'largest', 'half', 'percent', 'keeps']);
  assert.equal(PREFIX, 'these layers cannot be drawn truthfully: ');
  assert.deepEqual([INPUT, COUNT, NAME, SHAPE, RINGS, VALUE, HALF, VALUE_AT], [['rank', 'hidden', 'targets', 'layers', 'practice'], 10, 17, 17, 6, 14, 1e-6, 798]);
  // The names every JavaScript object already answers to are those of Object.prototype.
  assert.deepEqual([...TAKEN].sort(), Object.getOwnPropertyNames(Object.prototype).sort());
  assert.deepEqual([LIMIT_CASES.length, new Set(LIMIT_CASES.map(({ name }) => name)).size], [103, 103]);
  const refusals = {};
  const drawn = [];
  for (const entry of LIMIT_CASES) {
    const input = inputOf(entry);
    if (entry.key === null) {
      assert.ok(drawable(input), `${entry.name}: every condition holds`);
      const replay = replayOf(input, null, entry.name);
      traceHolds(replay.trace, input, entry.name);
      claimsHold(input, entry.name);
      assert.deepEqual(replay.timeline.beats.map((beat) => beat.caption), captionsFor(input), entry.name);
      drawn.push(replay);
      continue;
    }
    assert.ok(!drawable(input), `${entry.name}: a condition fails`);
    let message = null;
    assert.throws(() => buildTrace(input), (error) => {
      message = error.message;
      return error instanceof RangeError && error.message.startsWith(PREFIX);
    }, `${entry.name}: refused`);
    const reason = message.slice(PREFIX.length);
    assert.equal(keyOf(reason), entry.key, `${entry.name}: refused at ${entry.key}`);
    refusals[entry.name] = reason;
  }
  assert.deepEqual(refusals, REFUSALS);
  assert.equal(drawn.length, 23, 'Twenty-three inputs at an edge are drawn');
  assert.deepEqual(new Set(Object.values(refusals).map(keyOf)), new Set(KEYS.map(([key]) => key)), 'every limit refuses an input first');
  for (const replay of drawn) {
    for (let t = 0; t <= replay.timeline.duration + 1e-9; t += 0.25) {
      const paced = sceneHolds(replay, t);
      textsHold(replay, t, paced);
      shapesHold(replay, t, paced);
    }
    ringsKeep(replay, replay.label, 0.1);
    keepsApart(replay, replay.label, [...stepEnds(replay), replay.timeline.duration]);
  }
  // Where the two languages part, the limits read the input alike: JSON's true is no number to the model; a whole number
  // written with a point is the same double as one without; 2 to the 53 is past the whole numbers a double holds, as
  // its next is the same double; a name that every JavaScript object answers to would find what the object holds, and
  // one that none answers to is a name like any other; and a half is refused, as JavaScript rounds it up where Python
  // rounds it to the even side.
  assert.deepEqual([typeof true, JSON.parse('30000.0') === 30000, Number.isSafeInteger(2 ** 53 - 1), Number.isSafeInteger(2 ** 53), 2 ** 53 === 2 ** 53 + 1, 'toString' in {}, 'prototype' in {},
    'toJSON' in {}, Math.round(2.5)], ['boolean', true, true, false, true, true, false, false, 3]);
  const byName = Object.fromEntries(LIMIT_CASES.map((entry) => [entry.name, entry]));
  for (const [name, key] of [['rows that are true', 'layer'], ['whole numbers written with a point', null], ['an embedding of 2 to the 53 rows, past the whole numbers a double holds', 'layer'],
    ['an embedding of 2 to the 53 less 1 rows, the largest a double holds', 'shape'], ['a layer named __proto__', 'taken'], ['a layer named prototype, which no object answers to', null],
    ['a head of 3072 rows, whose adapter is 3.5 estimates', 'half'], ['a head of 3073 rows, 3.5 estimates and a sixty-fourth', null]]) {
    assert.equal(byName[name].key, key, name);
  }
  // A name of 17 characters of 6.3 px from 28 px ends at 135.1, before the ring on the column of shapes at 137.25, and
  // one of 18 at 141.4. A shape of 17 characters puts the ring's end at 269.85, before the bars at 270, and one of 18 at
  // 276.15. The sixth ring on a square row has closed 3.45 seconds into its step, before the rings fade at 3.6, and a
  // seventh would close at 3.7; on a row four times as wide at 3.65, before 3.8, and 3.9. The head's value of 14
  // characters ends with its ring at 896.95, inside the canvas, and one of 15 at 903.25. A rank of 2073 for the head of
  // 2080 keeps a part of its bar whose ring ends at 798, where the head's value is written, and one of 2074 at 798.25.
  assert.deepEqual([17, 18].map((length) => micro(LEFT + widthOf('x'.repeat(length)))).concat([SHAPE_X - 6 - 6 - 0.75]), [135.1, 141.4, 137.25]);
  assert.deepEqual([17, 18].map((length) => micro(SHAPE_X - 6 + widthOf('x'.repeat(length)) + 12 + 6 + 0.75)), [269.85, 276.15]);
  assert.deepEqual([[1.2, 6], [1.2, 7], [1.4, 6], [1.4, 7]].map(([grow, rings]) => micro(0.5 + grow + 0.2 + 0.25 * (rings - 1) + 0.3)), [3.45, 3.7, 3.65, 3.9]);
  assert.deepEqual([14, 15].map((length) => micro(BARS_FROM + HEAD_BAR + 8 + widthOf('x'.repeat(length)) + 4 + 6 + 0.75)), [896.95, 903.25]);
  assert.deepEqual([2073, 2074].map((smaller) => micro(BARS_FROM - 3 + (HEAD_BAR * smaller) / 2080 + 6 + 6 + 0.75)).concat([KEPT_QUARTERS]), [798, 798.25, 2073]);
  // The plan of a head of 782,617 rows is 3.50000061 hundredths of a percent of the model, 0.61 millionths from a half,
  // and is refused; the practice of a head of 80,749 rows is 89.50000103, 1.03 millionths from a half, and is drawn.
  assert.deepEqual([[1474560000, 421302784], [5544200000, 61946368]].map(([top, bottom]) => Math.round(Math.abs(top / bottom - Math.floor(top / bottom) - 0.5) * 1e9)), [608, 1033]);
});

// The sweep of the count tests, the same in both suites: the lesson's layers with adapters of rank 1 to 48; with a rank
// of 0 to 20 for the head; with a head of 1,000 to 60,000 rows; the lesson's model 32 to 2048 wide; the lesson's layers
// with adapters on each of the 32 choices of its targets; the multilingual model with adapters of rank 1 to 24; and the
// wider model with a vocabulary of 1,000 to 64,000.
const sweepInput = (base, change) => { const input = structuredClone(base); change(input); return input; };
const sweepModel = (hidden, vocabulary) => [['embedding', vocabulary, hidden],
  ...[0, 1].flatMap((number) => [[`block${number}.q`, hidden, hidden], [`block${number}.v`, hidden, hidden], [`block${number}.up`, 4 * hidden, hidden], [`block${number}.down`, hidden, 4 * hidden]]),
  ['head', vocabulary, hidden]];
const SWEEP_TARGETS = ['q', 'v', 'up', 'down', 'head'];
const SWEEP = [];
for (let rank = 1; rank <= 48; rank += 1) {
  SWEEP.push(['rank', `the lesson's layers with adapters of rank ${rank}`, sweepInput(data, (input) => { input.rank = rank; })]);
}
for (let smaller = 0; smaller <= 20; smaller += 1) {
  SWEEP.push(['head rank', `the lesson's layers with a rank of ${smaller} for the head`, sweepInput(data, (input) => { input.practice.ranks.head = smaller; })]);
}
for (let rows = 1000; rows <= 60000; rows += 1000) {
  SWEEP.push(['head rows', `the lesson's head of ${rows} rows`, sweepInput(data, (input) => { input.layers[9][1] = rows; })]);
}
for (let hidden = 32; hidden <= 2048; hidden += 32) {
  SWEEP.push(['width', `the lesson's model ${hidden} wide`, sweepInput(data, (input) => { input.hidden = hidden; input.layers = sweepModel(hidden, 30000); })]);
}
for (let mask = 0; mask < 32; mask += 1) {
  const targets = SWEEP_TARGETS.filter((kind, place) => (mask >> place) & 1);
  SWEEP.push(['targets', `the lesson's layers with adapters on ${targets.length ? targets.join(', ') : 'no kind'}`, sweepInput(data, (input) => { input.targets = targets; })]);
}
for (let rank = 1; rank <= 24; rank += 1) {
  SWEEP.push(['multilingual rank', `the multilingual model with adapters of rank ${rank}`, sweepInput(ALTERNATES[0], (input) => { input.rank = rank; })]);
}
for (let vocabulary = 1000; vocabulary <= 64000; vocabulary += 1000) {
  SWEEP.push(['wider vocabulary', `the wider model with a vocabulary of ${vocabulary}`, sweepInput(ALTERNATES[1], (input) => { input.layers[0][1] = vocabulary; input.layers[9][1] = vocabulary; })]);
}
// The lesson's layers with adapters of rank 1 to 48; with a rank of 0 to 20 for the head; with a head of 1,000 to
// 60,000 rows; the lesson's model 32 to 2048 wide; the lesson's layers with adapters on each of the 32 choices of its
// targets; the multilingual model with adapters of rank 1 to 24; and the wider model with a vocabulary of 1,000 to
// 64,000: the model draws exactly those every condition holds of, worked out here, and refuses every other. Every
// caption is read at 60 characters a second at most, and the picture keeps every text on the canvas and apart where it
// rests.
test('the further inputs: every model the limits allow is drawn at a reading pace and fits the canvas, and every other is refused', () => {
  const KINDS_SWEPT = ['rank', 'head rank', 'head rows', 'width', 'targets', 'multilingual rank', 'wider vocabulary'];
  const swept = Object.fromEntries(KINDS_SWEPT.map((kind) => [kind, 0]));
  const allowed = Object.fromEntries(KINDS_SWEPT.map((kind) => [kind, 0]));
  let fastest = 0;
  let longest = 0;
  for (const [kind, what, input] of SWEEP) {
    swept[kind] += 1;
    if (!drawable(input)) {
      assert.throws(() => buildTrace(input), (error) => error instanceof RangeError && error.message.startsWith(PREFIX), `${what}: refused`);
      continue;
    }
    allowed[kind] += 1;
    const replay = replayOf(input, null, what);
    traceHolds(replay.trace, input, what);
    claimsHold(input, what);
    assert.deepEqual(replay.timeline.beats.map((beat) => beat.caption), captionsFor(input), what);
    for (const beat of replay.timeline.beats) fastest = Math.max(fastest, beat.caption.length / beat.duration);
    for (const line of linesUnder(input, workedOut(input))) longest = Math.max(longest, line.length);
    keepsApart(replay, what, [...stepEnds(replay), replay.timeline.duration]);
  }
  assert.deepEqual(swept, {"rank": 48, "head rank": 21, "head rows": 60, "width": 64, "targets": 32, "multilingual rank": 24, "wider vocabulary": 64});
  assert.deepEqual(allowed, {"rank": 44, "head rank": 15, "head rows": 58, "width": 64, "targets": 9, "multilingual rank": 22, "wider vocabulary": 60}, 'the counts allowed');
  assert.equal(longest, 95, 'the longest line at the bottom in the sweep');
  assert.ok(fastest <= 60, `the fastest caption is read at ${fastest.toFixed(2)} characters a second`);
});
