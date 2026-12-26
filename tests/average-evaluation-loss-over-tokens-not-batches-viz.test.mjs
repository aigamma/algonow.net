// The lesson animation must replay the real averages: its trace is compared
// with the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, batched, lossShipped, lossByTokens, perplexityShipped, perplexity, heightsFor, barsOf, STAGE, xOf, yOf, PER_TOKEN, PER_LOSS, PLOT_BOTTOM, W, H } from '../scenarios/average-evaluation-loss-over-tokens-not-batches/visuals/tokenMeanLossModel.js';

const at = (relative) => new URL(`../scenarios/average-evaluation-loss-over-tokens-not-batches/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(at('examples.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(at('expected-trace.json'), 'utf8'));
const output = fs.readFileSync(at('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(at('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const endOf = (kind) => beatOf(kind).start + beatOf(kind).duration - 0.01;
const { examples: EXAMPLES, sizes: SIZES } = data;
const TRUE = 1321.7 / 650;
const near = (one, other, tolerance = 1e-9) => Math.abs(one - other) < tolerance;
const four = (value) => Math.round(value * 1e4) / 1e4;
// The mean loss of a token another way: the loss of every single token in one long list, and its plain mean.
function tokenByToken(examples) {
  const losses = [];
  for (const [tokens, loss] of examples) for (let token = 0; token < tokens; token += 1) losses.push(loss);
  return losses.reduce((sum, loss) => sum + loss, 0) / losses.length;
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

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual(batched(EXAMPLES, 4).map(([tokens, loss]) => [tokens, four(loss)]), [[46, 2.8761], [224, 2.1357], [380, 1.8711]]);
  assert.deepEqual(batched(EXAMPLES, 3).map(([tokens]) => tokens), [30, 80, 320, 220], 'the last batch holds what is left');
  assert.deepEqual([batched(EXAMPLES, 1).length, batched(EXAMPLES, 10).length, batched(EXAMPLES, 500).length, batched([], 4).length], [10, 1, 1, 0]);
  assert.deepEqual(SIZES.map((size) => four(lossShipped(batched(EXAMPLES, size)))), [2.43, 2.2943, 2.0334]);
  for (let size = 1; size <= 12; size += 1) assert.ok(near(lossByTokens(batched(EXAMPLES, size)), TRUE, 1e-12), `by tokens, batches of ${size}`);
  assert.ok(near(lossByTokens(EXAMPLES), tokenByToken(EXAMPLES)), 'the mean of a list with the loss of every single token');
  assert.deepEqual([lossShipped([[1, 4], [999, 1]]), four(lossByTokens([[1, 4], [999, 1]])), lossByTokens([[0, 9.9], [10, 2]]), lossByTokens([[10, 0], [30, 0]])], [2.5, 1.003, 2, 0]);
  assert.throws(() => lossByTokens([]), /no tokens to average over/);
  assert.throws(() => lossByTokens([[0, 1], [0, 2]]), /no tokens to average over/);
  assert.ok(near(perplexity(batched(EXAMPLES, 4)), Math.exp(TRUE)) && near(perplexity([[30, 1], [10, 3]]), Math.exp(1.5)));
  assert.ok(near(perplexityShipped([[10, 1], [10, 3]]), (Math.E + Math.E ** 3) / 2));
  assert.deepEqual([EXAMPLES.length, EXAMPLES[0], EXAMPLES[9]], [10, [8, 3.1], [220, 1.85]], 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty-one seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['intro', 'batches', 'shipped', 'rule', 'ones', 'whole', 'practice']);
  assert.deepEqual(kinds.map((kind) => STAGE[kind]), [1, 4, 4, 4, 1, 10, 4], 'the picture ends on the batches of four');
});

test('captions state the measured results, in the names the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['10 examples in the order of the loader',
    'In batches of 4 the model reports one mean loss for a batch: 2.88 for 46 tokens, 2.14 for 224 tokens, and 1.87 for 380 tokens',
    'the 3 means are averaged and each counts once: 2.2943',
    'the summed loss over the 650 tokens is 2.0334, the mean loss of a token',
    'With batches of 1, what shipped is the mean of the examples: 2.4300. By tokens it is still 2.0334',
    'With one batch of 10 the two agree: 2.0334. As shipped, the loss moved by 0.3966 with the batch size',
    'As a mean of the perplexities of the batches of 4 it is 10.90; from the mean loss of a token it is 7.64']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ['10 examples, 650 tokens; the mean loss of a token is 2.0334',
    '         1        10       2.4300      2.0334', '         4         3       2.2943      2.0334', '        10         1       2.0334      2.0334',
    'as shipped, the loss moves by 0.3966 with the batch size; by tokens it moves by 0.0000']) assert.ok(output.includes(printed), printed);
  for (const printed of ['         4         3        10.90                   7.64', 'the perplexity of the 10 examples is 7.64 for every batch size']) assert.ok(practiceOutput.includes(printed), printed);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('the columns level into the batches of each step, and the line of what shipped follows them', () => {
  for (const kind of kinds) {
    const rest = scene(endOf(kind));
    const want = heightsFor(data, STAGE[kind]);
    assert.ok(rest.columns.every((column, place) => near(column.height, want[place])), `at the end of ${kind} every column stands at the mean of its batch of ${STAGE[kind]}`);
    assert.equal(rest.moved, 1);
    assert.deepEqual(rest.edges, batched(EXAMPLES, STAGE[kind]).map(([tokens]) => tokens));
    assert.equal(barsOf(rest.columns).length, batched(EXAMPLES, STAGE[kind]).length, 'one bar for each batch');
    const row = trace.sizes.find((each) => each.size === STAGE[kind]);
    if (rest.red > 0) assert.equal(rest.redAt, row.shipped, `the line of what shipped rests at ${row.shipped} at the end of ${kind}`);
    assert.deepEqual(Object.entries(rest.labels).filter(([, alpha]) => alpha > 0).map(([size]) => Number(size)), [STAGE[kind]], 'only the batches on show are named');
  }
  assert.deepEqual(heightsFor(data, 1), EXAMPLES.map(([, loss]) => loss));
  assert.deepEqual(heightsFor(data, 4).map(four), [2.8761, 2.8761, 2.8761, 2.8761, 2.1357, 2.1357, 2.1357, 2.1357, 1.8711, 1.8711]);
  assert.ok(heightsFor(data, 10).every((height) => near(height, TRUE)));
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where = `at ${t.toFixed(2)}`;
    const widest = Math.max(...EXAMPLES.map(([, loss]) => loss));
    assert.ok(now.columns.every((column) => column.height >= 0 && column.height <= widest + 1e-9), `no column stands above the highest loss ${where}`);
    assert.ok(now.redAt >= 2.0334 && now.redAt <= 2.43, `the line of what shipped stays between its lowest and its highest value ${where}`);
    if (now.red > 0) assert.ok(now.beatIndex >= kinds.indexOf('shipped') && (now.beatIndex > kinds.indexOf('shipped') || now.moved === 1), `what shipped is drawn after the batches have come to rest ${where}`);
    if (now.green > 0) assert.equal(now.red, 1, `the rule comes after what shipped ${where}`);
    if (now.cells['4:shipped'] > 0) assert.equal(now.red, 1, where);
    if (now.cells['4:byTokens'] > 0) assert.equal(now.green, 1, where);
    if (now.cells['1:shipped'] > 0) assert.ok(now.beatIndex > kinds.indexOf('ones') || now.moved === 1, `a row of the table is written when its batches are at rest ${where}`);
    if (now.cells['10:shipped'] > 0) assert.ok(now.beatIndex > kinds.indexOf('whole') || now.moved === 1, where);
    if (now.spreadLine > 0) assert.equal(now.cells['10:shipped'], 1, where);
    if (now.practiceLine > 0) assert.ok(now.spreadLine === 1 && now.moved === 1, where);
    const shown = Object.values(now.labels).filter((alpha) => alpha > 0).length;
    assert.ok(shown <= 1, `the names of one batching leave before those of the next arrive ${where}`);
  }
  const moving = scene(beatOf('ones').start + 1.2);
  assert.ok(moving.moved > 0 && moving.moved < 1 && moving.redAt > 2.2943 && moving.redAt < 2.43, 'while the batches change, the line of what shipped is on its way');
});

test('every bar is as wide as its tokens and as high as its mean loss, and the lines stand at the two averages', () => {
  const end = scene(timeline.duration);
  const { ctx, rects, written } = recorder();
  drawScene(ctx, end);
  const fills = rects.filter((rect) => rect.color === '#232d45' && rect.y < PLOT_BOTTOM);
  const main = trace.sizes.find((row) => row.size === 4);
  assert.equal(fills.length, 3, 'three bars at rest, one for each batch of four');
  let from = 0;
  for (const [place, [tokens, loss]] of batched(EXAMPLES, 4).entries()) {
    assert.ok(near(fills[place].x, xOf(from)) && near(fills[place].w, tokens * PER_TOKEN), `batch ${place + 1} is as wide as its ${tokens} tokens`);
    assert.ok(near(fills[place].y, yOf(loss)) && near(fills[place].h, loss * PER_LOSS), `batch ${place + 1} is as high as its mean loss`);
    assert.ok(near(fills[place].y + fills[place].h, PLOT_BOTTOM), 'and stands on the axis');
    const name = written.find((entry) => entry.text === main.batches[place].loss.toFixed(2));
    assert.ok(near(name.x, xOf(from + tokens / 2)) && name.y > yOf(loss) && name.y < PLOT_BOTTOM, 'its mean loss is written inside it');
    const under = written.find((entry) => entry.text === `${tokens} tokens`);
    assert.ok(near(under.x, xOf(from + tokens / 2)) && under.y > PLOT_BOTTOM, 'and its tokens under it');
    from += tokens;
  }
  const area = fills.reduce((sum, rect) => sum + rect.w * rect.h, 0);
  assert.ok(near(area / (650 * PER_TOKEN) / PER_LOSS, TRUE, 1e-9), 'the area of the bars over their width is the mean loss of a token');
  assert.ok(near(fills.reduce((sum, rect) => sum + rect.h, 0) / fills.length / PER_LOSS, lossShipped(batched(EXAMPLES, 4))), 'and the mean of their heights is what shipped');
  const red = rects.filter((rect) => rect.color === '#e2606c' && rect.h === 2 && rect.y < PLOT_BOTTOM);
  const green = rects.filter((rect) => rect.color === '#62d98a' && rect.h === 2 && rect.y < PLOT_BOTTOM);
  assert.ok(red.length > 20 && red.every((rect) => near(rect.y, yOf(2.2943) - 1)), 'the dotted line of what shipped stands at 2.2943');
  assert.ok(green.length === 1 && near(green[0].y, yOf(2.0334)) && near(green[0].w, 650 * PER_TOKEN), 'the line of the rule stands at 2.0334, across the whole plot');
  assert.ok(yOf(2.2943) < yOf(2.0334) && yOf(2.8761) < yOf(2.2943) && yOf(2.1357) < yOf(2.0334) && yOf(1.8711) > yOf(2.0334));
  const ones = recorder();
  drawScene(ones.ctx, scene(endOf('ones')));
  assert.equal(ones.rects.filter((rect) => rect.color === '#232d45' && rect.y < PLOT_BOTTOM).length, 10, 'ten bars for batches of one');
  const whole = recorder();
  drawScene(whole.ctx, scene(endOf('whole')));
  const one = whole.rects.filter((rect) => rect.color === '#232d45' && rect.y < PLOT_BOTTOM);
  assert.ok(one.length === 1 && near(one[0].w, 650 * PER_TOKEN) && near(one[0].y, yOf(TRUE)), 'one bar for one batch');
  const names = whole.written.filter((entry) => entry.text.startsWith('as shipped 2.0334') || entry.text.startsWith('by tokens 2.0334'));
  assert.ok(names.length === 2 && Math.abs(names[0].y - names[1].y) >= 12, 'when the two lines meet, their names do not');
});

test('the final scene holds the batches of four, both lines, the table, and the practice line', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual([end.axes, end.red, end.green, end.header, end.spreadLine, end.practiceLine, end.moved], Array(7).fill(1));
  assert.deepEqual(end.cells, { '4:shipped': 1, '4:byTokens': 1, '1:shipped': 1, '1:byTokens': 1, '10:shipped': 1, '10:byTokens': 1 });
  assert.deepEqual([end.size, end.redAt, end.byTokens, end.tokens, end.spread], [4, 2.2943, 2.0334, 650, { shipped: 0.3966, byTokens: 0 }]);
  assert.deepEqual(end.labels, { 1: 0, 4: 1, 10: 0 });
  assert.deepEqual(end.sizes.map((row) => [row.size, row.batches.length, row.shipped, row.byTokens, row.perplexityShipped, row.perplexity]),
    [[1, 10, 2.43, 2.0334, 12.51, 7.64], [4, 3, 2.2943, 2.0334, 10.9, 7.64], [10, 1, 2.0334, 2.0334, 7.64, 7.64]]);
});

test('every sampled moment is consistent: ten columns, values in range, and what is written stays written', () => {
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    assert.ok(now.caption.length > 20, `caption at ${t}`);
    assert.equal(now.columns.length, 10);
    assert.equal(now.columns.reduce((sum, column) => sum + column.tokens, 0), 650);
    assert.deepEqual(now.columns.map((column) => column.from), [0, 8, 18, 30, 46, 70, 110, 174, 270, 430], 'the columns stand side by side in the order of the loader');
    const values = [now.axes, now.red, now.green, now.header, now.spreadLine, now.practiceLine, ...Object.values(now.cells)];
    for (const value of [...values, now.moved, ...Object.values(now.labels)]) assert.ok(value >= 0 && value <= 1);
    if (before) values.forEach((value, index) => assert.ok(value >= before[index], `nothing that was written is taken back at ${t}`));
    before = values;
  }
  assert.ok(scene(0).columns.every((column) => column.height === 0));
});

test('drawScene writes the results into the finished picture, and runs against a bare 2D context at sampled moments', () => {
  const { ctx, calls, written } = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  written.length = 0;
  drawScene(ctx, scene(timeline.duration));
  for (const needed of ['fillRect', 'fillText']) assert.ok(calls.has(needed), needed);
  const texts = written.map((entry) => entry.text);
  for (const text of ['mean loss of a token', '0', '3', '2.88', '2.14', '1.87', '46 tokens', '224 tokens', '380 tokens', 'as shipped 2.2943', 'by tokens 2.0334',
    'batch size', 'as shipped', 'by tokens', '2.4300', '2.2943',
    'as shipped the loss moves by 0.3966 with the batch size; by tokens it moves by 0.0000',
    'practice: perplexity 10.90 as a mean over the batches of 4, 7.64 from the mean loss of a token',
    'a batch, and the mean loss it reports', 'the mean of the batch means', 'the mean loss of a token']) assert.ok(texts.includes(text), text);
  assert.equal(texts.filter((text) => text === '2.0334').length, 4, 'by tokens three times in the table, and once for what shipped with one batch');
  assert.deepEqual(written.filter((entry) => ['2.4300', '2.2943'].includes(entry.text)).map((entry) => entry.color), ['#e2606c', '#e2606c'], 'what shipped is written in red');
  const moving = recorder();
  drawScene(moving.ctx, scene(beatOf('ones').start + 1.2));
  assert.ok(moving.written.some((entry) => entry.text === 'as shipped') && !moving.written.some((entry) => entry.text.startsWith('as shipped 2.')), 'while its line moves, what shipped has no number');
});
