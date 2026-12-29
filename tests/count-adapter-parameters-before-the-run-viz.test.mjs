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
