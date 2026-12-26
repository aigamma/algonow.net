// The lesson animation must replay the real depths and rates: its trace is
// compared with the fixture the Python suite derives from solution.py,
// practice_answer.py, and starter.py, its timeline must be a reading pace, and
// its scenes must stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, depthByCharacter, depthOf, rate, layerOf, layerOfShipped, rowY, widthOf,
  PLACE, X_NAME, X_BAR, PER, BAR_H, ROW_TOP, ROW, CHAR, LINE_DROP, LINE_H, FRAME_RISE, FRAME_H, FRAME_PAD, W, H } from '../scenarios/a-learning-rate-for-each-layer-from-its-name/visuals/layerRatesModel.js';

const at = (relative) => new URL(`../scenarios/a-learning-rate-for-each-layer-from-its-name/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(at('names.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(at('expected-trace.json'), 'utf8'));
const output = fs.readFileSync(at('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(at('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const endOf = (kind) => beatOf(kind).start + beatOf(kind).duration - 0.01;
const { names: NAMES, layers: LAYERS, base: BASE, decay: DECAY } = data;
const TOP_DOWN = [...NAMES].reverse();
const INK = '#e9edf6', DIM = '#9aa5bd', GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const near = (one, other) => Math.abs(one - other) < 1e-6;
const tidy = (value) => Math.round(value * 1e6) / 1e6;
const two = (value) => value.toFixed(2);
// The rates of the lesson, written out: 100 for the classifier, and 0.8 times less for every step down.
const RULED = [100, 80, 64, 51.2, 40.96, 32.768, 26.2144, 20.97152, 16.777216, 13.421773, 10.737418, 8.589935, 6.871948, 5.497558];
const SHIPPED = [100, 8.589935, 8.589935, ...RULED.slice(3)];
// The names of a model with this many layers, from the input to the output.
const model = (layers) => ['embeddings.word.weight', ...Array.from({ length: layers }, (unused, number) => `encoder.layer.${number}.output.weight`), 'classifier.weight'];
// The depth another way, with regular expressions; what shipped another way, with the first sign of the third part; and the rate as a product.
const depthAnother = (name, layers) => {
  if (/^embeddings(\.|$)/.test(name)) return 0;
  const found = /^encoder\.layer\.([0-9]+)(\.|$)/.exec(name);
  if (found) return Number(found[1]) + 1;
  return /^classifier(\.|$)/.test(name) ? layers + 1 : 'refused';
};
const shippedAnother = (name, layers) => (/^embeddings/.test(name) ? 0 : (/^encoder\.layer\./.test(name) ? Number(name.split('.')[2][0]) + 1 : layers + 1));
const rateAnother = (depth, layers, base, decay) => { let value = base; for (let step = depth; step < layers + 1; step += 1) value *= decay; return value; };
const refused = (run) => { try { return run(); } catch (error) { return error instanceof RangeError ? 'refused' : 'another error'; } };
// Seeded names in four ways to name a layer, with names that have no layer among them: [the name, its layer or null, whether the number is the third part].
function namesOf(seed, count) {
  let state = seed;
  const next = (below) => { state = (state * 1103515245 + 12345) % 2147483648; return Math.floor(state / 65536) % below; };
  const ways = [(number) => `encoder.layer.${number}.output.weight`, (number) => `h.${number}.attn.weight`, (number) => `decoder.layers.${number}.fc1.weight`, (number) => `model.blocks.${number}.norm2.bias`];
  const none = ['classifier.weight', 'embeddings.position.weight', 'pooler.dense.bias', 'lm_head.weight', 'fc1.bias'];
  return Array.from({ length: count }, () => {
    if (next(5) === 0) return [none[next(none.length)], null, false];
    const number = next(48);
    const way = next(ways.length);
    return [ways[way](number), number, way !== 1];
  });
}
// A context that writes down the text, the rectangles, and the frames that are drawn, with their color.
function recorder() {
  const calls = new Set();
  const written = [];
  const rects = [];
  const frames = [];
  const state = { globalAlpha: 1 };
  const ctx = new Proxy({}, {
    get: (target, name) => (name === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(name));
      if (name === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle, alpha: state.globalAlpha, align: state.textAlign });
      if (name === 'fillRect') rects.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.fillStyle, alpha: state.globalAlpha });
      if (name === 'strokeRect') frames.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.strokeStyle, alpha: state.globalAlpha });
      return undefined;
    }),
    set: (target, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written, rects, frames };
}
const drawn = (seconds) => { const out = recorder(); drawScene(out.ctx, scene(seconds)); return out; };
// The parts of the picture, by the row of the parameter (0 is the classifier) and by the place of a sign in its name.
const rowOf = (y) => Math.round((y - ROW_TOP) / ROW);
const onRow = (y) => near((y - ROW_TOP) / ROW, rowOf(y)) && rowOf(y) >= 0 && rowOf(y) < NAMES.length;
const placeOf = (x) => tidy((x - X_NAME) / CHAR);
const namesOf14 = (picture) => picture.written.filter((entry) => entry.x === X_NAME && onRow(entry.y)).map((entry) => [rowOf(entry.y), entry.text, entry.color, entry.alpha]);
const barsOf = (picture, way) => picture.rects.filter((rect) => rect.h === BAR_H && rect.x === X_BAR[way] && onRow(rect.y + 8)).map((rect) => [rowOf(rect.y + 8), tidy(rect.w / PER), rect.color]).sort((one, other) => one[0] - other[0]);
const numbersOf = (picture, way) => picture.written.filter((entry) => /^[0-9]+\.[0-9]{2}$/.test(entry.text) && entry.x > X_BAR[way] && entry.x < X_BAR[way] + 100 * PER + 7 && onRow(entry.y)).map((entry) => [rowOf(entry.y), entry.text, entry.color, tidy(entry.x - X_BAR[way]), tidy(entry.alpha)]).sort((one, other) => one[0] - other[0]);
const linesOf = (picture) => picture.rects.filter((rect) => rect.h === LINE_H && onRow(rect.y - LINE_DROP)).map((rect) => [rowOf(rect.y - LINE_DROP), placeOf(rect.x), tidy(rect.w / CHAR), rect.color]).sort((one, other) => one[0] - other[0]);
const framesOf = (picture) => picture.frames.filter((frame) => frame.h === FRAME_H && onRow(frame.y + FRAME_RISE)).map((frame) => [rowOf(frame.y + FRAME_RISE), placeOf(frame.x + FRAME_PAD), tidy((frame.w - 2 * FRAME_PAD) / CHAR), frame.color]).sort((one, other) => one[0] - other[0]);

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual([NAMES.map((name) => depthByCharacter(name, LAYERS)), NAMES.map((name) => depthOf(name, LAYERS))], [[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 2, 2, 13], [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]]);
  assert.deepEqual([trace.rows.map((row) => row.rate), trace.rows.map((row) => row.rateShipped), trace.wrong, trace.rows.map((row) => row.name)], [RULED, SHIPPED, ['11', '10'], TOP_DOWN]);
  for (const layers of [6, 10, 12, 24, 48]) {
    for (const name of model(layers)) {
      assert.deepEqual([depthOf(name, layers), depthByCharacter(name, layers)], [depthAnother(name, layers), shippedAnother(name, layers)], `${name} of ${layers} layers`);
      assert.ok(near(rate(depthOf(name, layers), layers, BASE, DECAY), rateAnother(depthAnother(name, layers), layers, BASE, DECAY)), name);
    }
  }
  assert.deepEqual([6, 10, 12, 24, 48].map((layers) => model(layers).filter((name) => depthByCharacter(name, layers) !== depthOf(name, layers)).length), [0, 0, 2, 14, 38], 'what shipped misreads every layer from number 10 on');
  assert.deepEqual(['pooler.dense.weight', 'model.encoder.layer.2.output.weight', 'encoder.block.3.x', '', 'encoder', 'encoder.layer.x.weight', 'encoder.layer..weight', 'encoder.layer.3a.weight', 'encoder.layer.007.x', 'embeddings', 'classifier.bias'].map((name) => refused(() => depthOf(name, LAYERS))),
    ['refused', 'refused', 'refused', 'refused', 'refused', 'refused', 'refused', 'refused', 8, 0, 13], 'a name that is not known is refused, as the Python function refuses it');
  assert.deepEqual([refused(() => depthByCharacter('encoder.layer.x.weight', LAYERS)), depthByCharacter('pooler.dense.weight', LAYERS), depthByCharacter('model.encoder.layer.2.x', LAYERS), depthByCharacter('encoder.layer.23.x', LAYERS)], ['refused', 13, 13, 3]);
  assert.deepEqual([rate(13, 12, 100, 0.8), rate(12, 12, 100, 0.8), tidy(rate(0, 12, 100, 0.8)), rate(3, 2, 10, 0.5), rate(0, 2, 10, 0.5)], [100, 80, 5.497558, 10, 1.25]);
  for (const [name, layer, third] of namesOf(23, 600)) {
    assert.deepEqual([layerOf(name), layerOfShipped(name)], [layer, third ? layer : null], name);
  }
  assert.deepEqual([layerOf('h.7.attn.weight'), layerOf('h.10.attn.weight'), layerOf('decoder.layers.3.fc1.weight'), layerOf('layers.3.4.weight'), layerOf('0.weight'), layerOf('fc1.bias'), layerOf(''), layerOfShipped('h.7.attn.weight'), layerOfShipped('a.b.0'), layerOfShipped('a.b')],
    [7, 10, 3, 3, 0, null, null, null, 0, null]);
  assert.deepEqual([trace.practice.layers, trace.practice.shipped, data.practice.length], [[10, 0, 11, 3, 12, null], [10, null, null, 3, 12, null], 6]);
  assert.deepEqual([NAMES.length, NAMES[0], NAMES[13], LAYERS, BASE, DECAY, PLACE, NAMES[11][PLACE], NAMES[11].split('.')[2]], [14, 'embeddings.word.weight', 'classifier.weight', 12, 100, 0.8, 14, '1', '10'], 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty-one seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['names', 'character', 'shippedBars', 'part', 'ruleBars', 'totals', 'practice']);
});

test('captions state the measured results, in the names the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['14 parameters of a model with 12 layers, from the classifier at the top down to the embeddings', 'the number of a layer is the character at place 14 of its name. For layers 10 and 11 that character is a 1, the first of two digits',
    'layers 10 and 11 train at 8.59 millionths, the rate of layer 1, between a classifier at 100.00 and a layer below them at 51.20', 'the third part is read as a whole number: 10 is read as 10, and not as 1',
    'every layer trains at 0.8 times the rate of the layer above it: 100.00, 80.00, 64.00, and so on down to 5.50 for the embeddings', 'as shipped 2 of 12 layers have the wrong rate, and by the rule none',
    'The first part that is a whole number finds the layer in 5 of 6 names, and the third part alone in 3']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ['14 parameters, a base rate of 100 millionths, and 0.8 from each layer to the one below', 'classifier.weight               100.00      100.00', 'encoder.layer.11.output.weight  8.59        80.00', 'encoder.layer.10.output.weight  8.59        64.00',
    'encoder.layer.9.output.weight   51.20       51.20', 'embeddings.word.weight          5.50        5.50', 'as shipped: layers 10 and 11 train at the rate of layer 1', 'by the rule: every layer has a higher rate than the layer below it']) assert.ok(output.includes(printed), printed);
  for (const printed of ['6 names from three models', 'h.0.attn.weight                 0', 'decoder.layers.3.fc1.weight     3', 'classifier.weight               none', '5 of 6 names have a layer number']) assert.ok(practiceOutput.includes(printed), printed);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('every name is a row from the classifier down, with a red line under one character and a green frame around the third part', () => {
  const start = drawn(endOf('names'));
  assert.deepEqual(namesOf14(start), TOP_DOWN.map((name, index) => [index, name, INK, 1]), 'fourteen names, the classifier at the top and the embeddings at the bottom');
  assert.deepEqual([linesOf(start).length, framesOf(start).length, barsOf(start, 0).length, barsOf(start, 1).length, numbersOf(start, 0).length], [0, 0, 0, 0, 0], 'nothing is read yet');
  const half = drawn(beatOf('names').start + 0.4 + 1.5);
  assert.deepEqual(namesOf14(half).map(([row, text]) => [row, text]), TOP_DOWN.slice(0, 7).map((name, index) => [index, name]), 'the names come in one at a time from the top');
  const read = drawn(endOf('character'));
  assert.deepEqual(linesOf(read), Array.from({ length: 12 }, (unused, index) => [index + 1, PLACE, 1, RED]), 'a red line under the one character at place 14 of each of the twelve layer names');
  assert.deepEqual(framesOf(read), [], 'the frames come later');
  const framed = drawn(endOf('part'));
  assert.deepEqual(framesOf(framed), Array.from({ length: 12 }, (unused, index) => [index + 1, PLACE, index < 2 ? 2 : 1, GREEN]), 'a green frame around the whole third part: two signs for layers 11 and 10, and one for the others');
  for (const [row, place, signs] of framesOf(framed)) {
    const name = TOP_DOWN[row];
    assert.deepEqual([name.slice(place, place + signs), name[place - 1], name[place + signs], name[linesOf(framed)[row - 1][1]]], [name.split('.')[2], '.', '.', name.split('.')[2][0]], `${name}: the frame holds the part between two dots, and the line is under its first sign`);
  }
  assert.deepEqual([TOP_DOWN[1].split('.')[2], TOP_DOWN[2].split('.')[2], linesOf(framed)[0][2], framesOf(framed)[0][2], linesOf(framed)[1][2], framesOf(framed)[1][2]], ['11', '10', 1, 2, 1, 2], 'for layers 11 and 10 the line is under the 1 only, and the frame is around both digits');
  // The line lies inside the frame and under the text, the frames of two rows do not touch, and a name ends before the bars begin.
  assert.ok(LINE_DROP >= 2 && LINE_DROP + LINE_H < FRAME_H - FRAME_RISE - 1 && FRAME_RISE > 8 && FRAME_H < ROW - 2 && ROW > BAR_H + 6, 'the line is under the baseline and above the bottom of the frame');
  assert.ok(X_NAME + Math.max(...NAMES.map((name) => name.length)) * CHAR * 1.1 + 20 < X_BAR[0] && rowY(NAMES.length - 1) + 6 < 386 - 12 && rowY(NAMES.length - 2) + FRAME_H - FRAME_RISE < rowY(NAMES.length - 1) - 8 && rowY(0) - FRAME_RISE > 76 + 4 && rowY(1) - rowY(0) === ROW && rowY(0) === ROW_TOP);
  const measured = { measureText: (text) => ({ width: text.length * 7 }) };
  assert.deepEqual([widthOf(measured, 'abc'), widthOf({ measureText: () => undefined }, 'abc')], [21, 3 * CHAR], 'a place inside a name is measured by the canvas where it can measure');
});

test('as shipped the bars fall to 8.59 for layers 11 and 10, in red, and jump back up to 51.20 for layer 9', () => {
  const end = drawn(endOf('shippedBars'));
  assert.deepEqual(barsOf(end, 0), SHIPPED.map((value, index) => [index, value, index === 1 || index === 2 ? RED : DIM]), 'the two layers that are misread are red, and every other bar is the rate of the rule');
  assert.deepEqual(numbersOf(end, 0), SHIPPED.map((value, index) => [index, two(value), index === 1 || index === 2 ? RED : DIM, tidy(value * PER + 6), 1]), 'each bar has its rate behind it, with two decimals');
  assert.deepEqual(barsOf(end, 1), [], 'the bars of the rule come later');
  const widths = barsOf(end, 0).map(([, value]) => value);
  assert.deepEqual([widths[1] === widths[2], widths[1] === widths[11], TOP_DOWN[11], widths[3] > widths[2] * 5, widths[0] > widths[1] * 11, widths.slice(3).every((value, index, list) => index === 0 || value < list[index - 1])],
    [true, true, 'encoder.layer.1.output.weight', true, true, true], 'layers 11 and 10 have the bar of layer 1, and from layer 9 down the bars fall evenly');
  assert.deepEqual([numbersOf(end, 0)[1][1], numbersOf(end, 0)[2][1], numbersOf(end, 0)[3][1], numbersOf(end, 0)[0][1], numbersOf(end, 0)[13][1]], ['8.59', '8.59', '51.20', '100.00', '5.50']);
  assert.ok(end.written.some((entry) => entry.text === 'as shipped: the character at place 14' && entry.x === X_BAR[0] && entry.y === 76 && entry.color === RED));
  assert.ok(X_BAR[0] + 100 * PER + 6 + 6 * 5.7 * 1.1 + 12 < X_BAR[1], 'the longest bar and its number end before the bars of the rule begin');
});

test('by the rule every bar is 0.8 times the bar above it, in green, down to 5.50 for the embeddings', () => {
  const end = drawn(timeline.duration);
  assert.deepEqual(barsOf(end, 1), RULED.map((value, index) => [index, value, GREEN]));
  assert.deepEqual(numbersOf(end, 1), RULED.map((value, index) => [index, two(value), GREEN, tidy(value * PER + 6), 1]));
  const widths = barsOf(end, 1).map(([, value]) => value);
  for (let index = 1; index < widths.length; index += 1) assert.ok(Math.abs(widths[index] - widths[index - 1] * DECAY) < 1e-5, `row ${index} is 0.8 times row ${index - 1}`);
  assert.deepEqual(barsOf(end, 0), SHIPPED.map((value, index) => [index, value, index === 1 || index === 2 ? RED : DIM]), 'the bars as shipped stay beside them');
  assert.deepEqual(barsOf(end, 0).map(([row, value]) => value === barsOf(end, 1)[row][1]), SHIPPED.map((value, index) => index !== 1 && index !== 2), 'the two ways differ in the rows of layers 11 and 10 only');
  assert.deepEqual([numbersOf(end, 1)[0][1], numbersOf(end, 1)[1][1], numbersOf(end, 1)[2][1], numbersOf(end, 1)[3][1], numbersOf(end, 1)[13][1]], ['100.00', '80.00', '64.00', '51.20', '5.50']);
  assert.ok(end.written.some((entry) => entry.text === 'by the rule: the third part of the name' && entry.x === X_BAR[1] && entry.y === 76 && entry.color === GREEN));
  assert.ok(X_BAR[1] + 100 * PER + 6 + 6 * 5.7 * 1.1 + 12 < W && X_BAR[1] + 39 * CHAR * 1.1 < W, 'the longest bar, its number, and the head of the column fit on the canvas');
});

test('the steps come in order: the names, the character, the bars as shipped, the part, the bars by the rule, and the results', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where = `at ${t.toFixed(2)}`;
    assert.ok(now.names >= 0 && now.names <= NAMES.length + 1e-9 && now.bars.every((grown) => grown >= 0 && grown <= 1), where);
    if (now.character > 0) assert.ok(near(now.names, NAMES.length), where);
    if (now.bars[0] > 0) assert.equal(now.character, 1, where);
    if (now.part > 0) assert.equal(now.bars[0], 1, where);
    if (now.bars[1] > 0) assert.equal(now.part, 1, where);
    if (now.shippedLine > 0) assert.equal(now.bars[1], 1, where);
    if (now.ruleLine > 0) assert.equal(now.shippedLine, 1, where);
    if (now.practiceLine > 0) assert.equal(now.ruleLine, 1, where);
  }
  const growing = beatOf('shippedBars').start + 0.4 + 1.1;
  assert.ok(near(scene(growing).bars[0], 0.5));
  const mid = drawn(growing);
  // A part of a rate can lie on the edge between two rounded values, so the lengths are compared within a hundredth of a pixel.
  const sameBars = (bars, share, colors, message) => {
    assert.deepEqual(bars.map(([row, , color]) => [row, color]), colors.map((color, index) => [index, color]), message);
    bars.forEach(([row, value]) => assert.ok(Math.abs(value - trace.rows[row][colors[0] === GREEN ? 'rate' : 'rateShipped'] * share) < 1e-5, `${message}: row ${row}`));
  };
  sameBars(barsOf(mid, 0), 0.5, SHIPPED.map((value, index) => (index === 1 || index === 2 ? RED : DIM)), 'halfway, every bar as shipped has half its length');
  assert.deepEqual(numbersOf(mid, 0).map(([row, text, , , alpha]) => [row, text, alpha]), SHIPPED.map((value, index) => [index, two(value), 0.5]), 'and its number is the whole rate, half faded in');
  numbersOf(mid, 0).forEach(([row, , , x]) => assert.ok(Math.abs(x - (SHIPPED[row] * PER * 0.5 + 6)) < 1e-4, `the number of row ${row} stands at the end of its bar`));
  assert.deepEqual([barsOf(mid, 1).length, framesOf(mid).length, linesOf(mid).length], [0, 0, 12]);
  const later = beatOf('ruleBars').start + 0.4 + 0.55;
  assert.ok(near(scene(later).bars[1], 0.25));
  sameBars(barsOf(drawn(later), 1), 0.25, RULED.map(() => GREEN), 'a quarter of the way, every bar of the rule has a quarter of its length');
  assert.deepEqual([barsOf(drawn(later), 0).length, framesOf(drawn(later)).length], [14, 12], 'with the bars as shipped and the frames in place');
  const totals = drawn(beatOf('totals').start + 1.2);
  assert.deepEqual(totals.written.filter((entry) => entry.y > 376 && entry.y < 430).map((entry) => entry.color), [RED], 'the result as shipped comes before the result of the rule');
});

test('the final scene holds both sets of bars and the three results, and drawScene runs against a bare 2D context at sampled moments', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual([end.names, end.character, end.bars, end.part, end.shippedLine, end.ruleLine, end.practiceLine], [14, 1, [1, 1], 1, 1, 1, 1]);
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    const values = [now.names, now.character, ...now.bars, now.part, now.shippedLine, now.ruleLine, now.practiceLine];
    if (before) values.forEach((value, index) => assert.ok(value >= before[index] - 1e-9, `nothing is taken back at ${t}`));
    assert.ok(now.caption.length > 20);
    before = values;
  }
  const { ctx, calls, written } = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  written.length = 0;
  drawScene(ctx, scene(timeline.duration));
  for (const needed of ['fillRect', 'fillText', 'strokeRect']) assert.ok(calls.has(needed), needed);
  const texts = written.map((entry) => entry.text);
  for (const text of ['a learning rate for each layer: lower near the input, and read from the name of the parameter', 'a bar is the learning rate of a parameter, in millionths; the classifier at the top trains at the base rate',
    'as shipped: layers 10 and 11 are read as layer 1 and train at 8.59 millionths, where it should be 64.00 and 80.00', 'by the rule: every layer trains at 0.8 times the rate of the layer above it',
    'practice: the first part that is a whole number finds the layer in 5 of 6 names; the third part alone in 3', 'the character that shipped reads', 'the part that the rule reads', 'red: a rate that is not the one of the rule']) assert.ok(texts.includes(text), text);
  assert.deepEqual(written.filter((entry) => entry.y > 376 && entry.y < 430).map((entry) => [entry.color, entry.x, entry.y]), [[RED, X_NAME, 386], [GREEN, X_NAME, 404], [AMBER, X_NAME, 422]]);
  const key = drawn(timeline.duration);
  assert.deepEqual([key.rects.filter((rect) => rect.y === 447).map((rect) => [rect.color, rect.w, rect.h]), key.frames.filter((frame) => frame.y === 441.5).map((frame) => [frame.color, frame.w, frame.h]), written.filter((entry) => entry.y === 451).map((entry) => entry.color)],
    [[[RED, 18, LINE_H]], [[GREEN, 18, 12]], [DIM, DIM, RED]], 'the key has the red line, the green frame, and the meaning of a red bar');
  assert.deepEqual([linesOf(key).length, framesOf(key).length, barsOf(key, 0).length, barsOf(key, 1).length, namesOf14(key).length], [12, 12, 14, 14, 14]);
  assert.deepEqual(JSON.stringify([drawn(timeline.duration).written, drawn(timeline.duration).rects, drawn(timeline.duration).frames]), JSON.stringify([drawn(timeline.duration + 60).written, drawn(timeline.duration + 60).rects, drawn(timeline.duration + 60).frames]), 'the still picture is the frame the animation rests on');
});
