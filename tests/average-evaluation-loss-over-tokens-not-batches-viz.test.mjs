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

// ---------------------------------------------------------- further inputs

// After each rest the figure replays two further sets of ten examples (alternate-inputs.json): a code assistant
// evaluated on ten held-out functions, from a one-line helper of 12 tokens to a parser of 240; then a support assistant
// evaluated on ten held-out tickets, from 20 tokens to 150, whose last batch of 4 holds a few tokens fewer than the one
// before it. Their traces (alternate-traces.json) are what the Python suite derives from the real functions. The tests
// below hold each to what the lesson's own examples are held to, against what is worked out here apart from the model:
// every loss in whole hundredths, every mean as an exact fraction of whole numbers, each written as the exact mean
// rounds, and the captions, the table and the texts of the figure written from them.
import { createHash } from 'node:crypto';
import { frame, micro } from './helpers/lesson-motion.mjs';
import { PREFIX, FIELDS, SIZES as BATCH_SIZES, EXAMPLES as COUNT, HIGHEST, CHAR, ASCENT, DESCENT, GAP, RIGHT, LEFT, PLOT_X, pictureOf, textBox, apart }
  from '../scenarios/average-evaluation-loss-over-tokens-not-batches/visuals/tokenMeanLossModel.js';

const ALTERNATES = JSON.parse(fs.readFileSync(at('alternate-inputs.json'), 'utf8'));
const ALTERNATE_TRACES = JSON.parse(fs.readFileSync(at('alternate-traces.json'), 'utf8'));
const replayOf = (input, stored, label) => {
  const built = buildTrace(input);
  const laid = buildTimeline(built);
  return { label, data: input, trace: built, stored, timeline: laid, at: (seconds) => sceneAt(laid, built, input, seconds) };
};
const lessonReplay = replayOf(data, expected, "the lesson's examples");
const FURTHER_LABELS = ['the functions', 'the tickets'];
const further = () => ALTERNATES.map((input, index) => replayOf(input, ALTERNATE_TRACES[index], FURTHER_LABELS[index]));
const beatIn = (replay, kind) => replay.timeline.beats.find((beat) => beat.kind === kind);
const drawnFor = (replay, seconds) => frame(W, H, replay.at, drawScene, seconds);
const KINDS = ['intro', 'batches', 'shipped', 'rule', 'ones', 'whole', 'practice'];
const SECONDS = { intro: 4.4, batches: 4.4, shipped: 4.4, rule: 4.6, ones: 4.4, whole: 4.2, practice: 4.4 };
const ON_SHOW = { intro: 1, batches: 4, shipped: 4, rule: 4, ones: 1, whole: 10, practice: 4 };
const INK_COLOR = '#e9edf6', DIM_COLOR = '#9aa5bd', BG_COLOR = '#0d1119', GRID_COLOR = '#1d2638';
const GREEN_COLOR = '#62d98a', AMBER_COLOR = '#f0b94b', RED_COLOR = '#e2606c', BAR_COLOR = '#8696b8', FILL_COLOR = '#232d45';
const TITLE = 'ten examples in batches: as wide as their tokens, as high as their mean loss';
const KEY_TEXTS = [['a batch, and the mean loss it reports', LEFT + 26], ['the mean of the batch means', LEFT + 328], ['the mean loss of a token', LEFT + 566]];
const close = (one, other, tolerance = 1e-6) => Math.abs(one - other) <= tolerance;
// The plot, written here again: a token is 1 px wide from 76 px, and a loss of 1 stands 70 px above the axis at 296.
const xAt = (tokens) => 76 + tokens;
const yAt = (loss) => 296 - loss * 70;

// ------------------------------------------------ worked out apart from the model: whole numbers and exact fractions

// A loss as the whole number of hundredths its writing names: 2.9 is 290, and 0.05 is 5. The limits hold each to two
// decimals, so its shortest writing has no more.
const hundredthsOf = (value) => {
  const [whole, part = ''] = String(value).split('.');
  return Number(whole) * 100 + Number(part.padEnd(2, '0'));
};
// Exact fractions of whole numbers, kept in lowest terms with BigInt.
const gcd = (one, other) => (other === 0n ? (one < 0n ? -one : one) : gcd(other, one % other));
const fraction = (over, under = 1n) => {
  const [top, bottom] = [BigInt(over), BigInt(under)];
  const common = gcd(top, bottom) * (bottom < 0n ? -1n : 1n);
  return { over: top / common, under: bottom / common };
};
const plus = (one, other) => fraction(one.over * other.under + other.over * one.under, one.under * other.under);
const minus = (one, other) => fraction(one.over * other.under - other.over * one.under, one.under * other.under);
const times = (one, whole) => fraction(one.over * BigInt(whole), one.under);
const divided = (one, whole) => fraction(one.over, one.under * BigInt(whole));
const above = (one, other) => one.over * other.under > other.over * one.under;
const same = (one, other) => one.over === other.over && one.under === other.under;
// A fraction at `places` decimals: the whole number of units of 10^-places it rounds to, a half upward (the limits keep
// every mean the figure writes away from halfway), whether it lies exactly halfway, and its writing.
const unitsOf = (value, places) => {
  const scaled = value.over * 10n ** BigInt(places);
  return (2n * scaled + value.under) / (2n * value.under);
};
const halfwayAt = (value, places) => {
  const twice = 2n * value.over * 10n ** BigInt(places);
  return twice % value.under === 0n && (twice / value.under) % 2n === 1n;
};
const writtenAt = (units, places) => {
  const text = String(units).padStart(places + 1, '0');
  return `${text.slice(0, -places)}.${text.slice(-places)}`;
};
const roundedAt = (value, places) => writtenAt(unitsOf(value, places), places);
const asNumber = (value, places) => Number(roundedAt(value, places));
// The exponential of a fraction, to sixteen significant digits and more: its series, summed in exact fractions of
// whole numbers at a scale of 10^40, for the perplexities.
const SCALE = 10n ** 40n;
const expOf = (value) => {
  let term = SCALE;
  let sum = SCALE;
  for (let n = 1n; n < 80n; n += 1n) {
    term = (term * value.over) / (value.under * n);
    sum += term;
  }
  return fraction(sum, SCALE);
};

// Everything the figure shows of a set of examples, worked out another way: for every batch size, the batches with their
// tokens and the summed loss over them in hundredths, the mean loss of each as an exact fraction, what shipped (the mean
// of the batch means) and the rule (the summed loss over the tokens), and the perplexities of the practice.
const workedOut = (input) => {
  const examples = input.examples.map(([tokens, loss]) => ({ tokens, hundredths: hundredthsOf(loss) }));
  const tokens = examples.reduce((sum, each) => sum + each.tokens, 0);
  const summed = examples.reduce((sum, each) => sum + each.tokens * each.hundredths, 0);
  const rule = fraction(summed, 100 * tokens);
  const rows = BATCH_SIZES.map((size) => {
    const batches = [];
    for (let start = 0; start < examples.length; start += size) {
      const part = examples.slice(start, start + size);
      const width = part.reduce((sum, each) => sum + each.tokens, 0);
      const over = part.reduce((sum, each) => sum + each.tokens * each.hundredths, 0);
      batches.push({ tokens: width, summed: over, loss: fraction(over, 100 * width) });
    }
    const shipped = divided(batches.reduce((sum, batch) => plus(sum, batch.loss), fraction(0)), batches.length);
    const perplexityShipped = divided(batches.reduce((sum, batch) => plus(sum, expOf(batch.loss)), fraction(0)), batches.length);
    return { size, batches, shipped, perplexityShipped, perplexity: expOf(rule) };
  });
  const shipped = rows.map((row) => row.shipped);
  const highest = shipped.reduce((one, other) => (above(other, one) ? other : one));
  const lowest = shipped.reduce((one, other) => (above(one, other) ? other : one));
  return { examples, tokens, summed, rule, rows, spread: minus(highest, lowest), row: (size) => rows.find((each) => each.size === size) };
};
const traceOfWorked = (w, input) => ({
  examples: input.examples.map(([tokens, loss]) => ({ tokens, loss })),
  tokens: w.tokens,
  byTokens: asNumber(w.rule, 4),
  sizes: w.rows.map((row) => ({ size: row.size, batches: row.batches.map((batch) => ({ tokens: batch.tokens, loss: asNumber(batch.loss, 4) })),
    shipped: asNumber(row.shipped, 4), byTokens: asNumber(w.rule, 4), perplexityShipped: asNumber(row.perplexityShipped, 2), perplexity: asNumber(row.perplexity, 2) })),
  spread: { shipped: asNumber(w.spread, 4), byTokens: 0 },
});
const traceHolds = (built, input, label) => assert.deepEqual(built, traceOfWorked(workedOut(input), input), `${label}: the trace is what the exact means give`);

// The loss of a batch as its column and the caption write it: the four decimals the trace keeps, written with two, as
// JavaScript writes a number it holds: the nearest ten-thousandth of the exact mean, held as the double nearest it.
const twoOf = (kept) => kept.toFixed(2);
const boxAt = (text, x, y, align = 'left') => {
  const across = text.length * 6.3;
  const left = align === 'center' ? x - across / 2 : (align === 'right' ? x - across : x);
  return { left, right: left + across, top: y - 8.19, bottom: y + 2.31 };
};
const gapOf = (one, other) => Math.max(other.left - one.right, one.left - other.right, other.top - one.bottom, one.top - other.bottom);
// The room of each column, its loss and its tokens, and the two lines, worked out here from the exact means: a column
// from its first token to its last, 1 px in from a seam of 2 px between two batches, down to the axis; its loss 30 px
// under its top, its tokens 16 px under the axis; and the two lines across the plot, what shipped 2 px high about its
// value and the rule 2 px high under its own.
const pictureFor = (w) => {
  const columnsOf = (size) => {
    const { batches } = w.row(size);
    let from = 0;
    return batches.map((batch, place) => {
      const kept = asNumber(batch.loss, 4);
      const middle = xAt(from + batch.tokens / 2);
      const column = { size, place, left: place === 0 ? xAt(from) : xAt(from) + 1, right: place === batches.length - 1 ? xAt(from + batch.tokens) : xAt(from + batch.tokens) - 1,
        loss: boxAt(twoOf(kept), middle, yAt(kept) + 30, 'center'), tokens: boxAt(`${batch.tokens} tokens`, middle, 296 + 16, 'center') };
      from += batch.tokens;
      return column;
    });
  };
  const shipped = asNumber(w.row(4).shipped, 4);
  const rule = asNumber(w.rule, 4);
  return { fours: columnsOf(4), whole: columnsOf(10),
    lines: [{ left: 76, right: xAt(w.tokens), top: yAt(shipped) - 1, bottom: yAt(shipped) + 1 }, { left: 76, right: xAt(w.tokens), top: yAt(rule), bottom: yAt(rule) + 2 }] };
};
const isNumberHere = (value) => typeof value === 'number' && Number.isFinite(value);
const writtenWithTwo = (value) => isNumberHere(value) && /^\d+(\.\d{1,2})?$/.test(String(value));
// What must hold for the figure to draw a set of examples, each with what depends on it, worked out another way: from
// what workedOut finds, and from the picture that gives. Each is asked only once those before it hold.
const conditionsOf = (input) => {
  let found = null;
  let drawing = null;
  const w = () => { found ??= workedOut(input); return found; };
  const picture = () => { drawing ??= pictureFor(w()); return drawing; };
  const record = (value) => value !== null && typeof value === 'object' && !Array.isArray(value) && Object.keys(value).length === 2 && 'sizes' in value && 'examples' in value;
  return [
    ['exactly the batch sizes and the examples', () => record(input)],
    ['batch sizes of 1, 4 and 10, in that order, as the steps show them', () => Array.isArray(input.sizes) && input.sizes.length === 3 && [1, 4, 10].every((size, place) => input.sizes[place] === size)],
    ['ten examples, as the title counts them', () => Array.isArray(input.examples) && input.examples.length === 10],
    ['each a pair of its tokens, a whole number from 1, and its loss, above 0 and at most 3.30 written with two decimals',
      () => input.examples.every((each) => Array.isArray(each) && each.length === 2 && Number.isInteger(each[0]) && each[0] >= 1 && writtenWithTwo(each[1]) && each[1] > 0 && hundredthsOf(each[1]) <= 330)],
    ['shortest first, each with more tokens and a lower loss than the one before, as the caption says',
      () => w().examples.every((each, place, all) => place === 0 || (each.tokens > all[place - 1].tokens && each.hundredths < all[place - 1].hundredths))],
    ['the name of what shipped with batches of 1, the longest in the margin, ending within 872 px',
      () => boxAt(`as shipped ${roundedAt(w().row(1).shipped, 4)}`, xAt(w().tokens) + 8, 0).right <= 872],
    ['no mean the figure writes exactly halfway: the loss of each batch of 4 and of the one batch of 10 at two decimals and at four, and what shipped in batches of 4 at four',
      () => [4, 10].every((size) => w().row(size).batches.every((batch) => !halfwayAt(batch.loss, 2) && !halfwayAt(batch.loss, 4))) && !halfwayAt(w().row(4).shipped, 4)],
    ['in batches of 4 what shipped above the mean loss of a token, each written with four decimals', () => unitsOf(w().row(4).shipped, 4) > unitsOf(w().rule, 4)],
    ['the loss of each batch of 4 and of the one batch of 10 written with two decimals from the four the trace keeps as its exact mean is written with two',
      () => [4, 10].every((size) => w().row(size).batches.every((batch) => twoOf(asNumber(batch.loss, 4)) === roundedAt(batch.loss, 2)))],
    ['each loss at least 1 px inside its column, from both sides and the axis',
      () => [...picture().fours, ...picture().whole].every((column) => Math.min(column.loss.left - column.left, column.right - column.loss.right, 296 - column.loss.bottom) >= 1)],
    ['the tokens of the batches of 4 at least 1 px apart under the axis',
      () => picture().fours.every((one, place) => picture().fours.slice(place + 1).every((other) => gapOf(one.tokens, other.tokens) >= 1))],
    ['both lines at least 1 px clear of each loss of the batches of 4', () => picture().lines.every((line) => picture().fours.every((column) => gapOf(line, column.loss) >= 1))],
  ];
};
const drawable = (input) => conditionsOf(input).every(([, holds]) => holds());
// What the captions say of a set of examples, checked another way: the trace is what workedOut finds, every condition
// holds of it, and what the captions go on to say follows from the exact means: the narrow batch is narrower than the
// wide one; the rule is the same for every batch size, and what shipped with one batch of 10; what shipped is the mean
// of the examples with batches of 1, falls from there to batches of 4 and to one batch of 10, and the spread is what
// the table's rows give as written; and the perplexity from the mean loss of a token is the same for every batch size.
const claimsHold = (input, label) => {
  const w = workedOut(input);
  for (const [claim, holds] of conditionsOf(input)) assert.ok(holds(), `${label}: ${claim}`);
  const [ones, fours, whole] = BATCH_SIZES.map((size) => w.row(size));
  const widths = fours.batches.map((batch) => batch.tokens);
  assert.ok(Math.min(...widths) < Math.max(...widths), `${label}: a narrow batch and a wide one`);
  assert.ok(same(whole.shipped, w.rule) && same(whole.batches[0].loss, w.rule), `${label}: with one batch of 10 the two agree`);
  assert.ok(same(ones.shipped, fraction(w.examples.reduce((sum, each) => sum + each.hundredths, 0), 100 * COUNT)), `${label}: with batches of 1 what shipped is the mean of the examples`);
  for (const row of w.rows) {
    const weighted = row.batches.reduce((sum, batch) => plus(sum, times(batch.loss, batch.tokens)), fraction(0));
    assert.ok(same(divided(weighted, w.tokens), w.rule), `${label}: by tokens, each batch of ${row.size} counting by its width, the loss is the rule`);
  }
  assert.ok(above(ones.shipped, fours.shipped) && above(fours.shipped, whole.shipped), `${label}: as shipped the loss falls with the batch size`);
  assert.equal(unitsOf(ones.shipped, 4) - unitsOf(whole.shipped, 4), unitsOf(w.spread, 4), `${label}: the loss moved by what the rows write`);
  assert.ok(BATCH_SIZES.every((size) => same(w.row(size).perplexity, w.row(1).perplexity) && roundedAt(w.row(size).perplexity, 2) === roundedAt(expOf(w.rule), 2)), `${label}: the perplexity from the mean loss of a token is the same for every batch size`);
  assert.ok(above(fours.perplexityShipped, fours.perplexity), `${label}: the mean of the perplexities is above the perplexity of the mean`);
};
const captionsFor = (input) => {
  const w = workedOut(input);
  const [ones, fours, whole] = BATCH_SIZES.map((size) => w.row(size));
  const listed = fours.batches.map((batch) => `${twoOf(asNumber(batch.loss, 4))} for ${batch.tokens} tokens`);
  return [
    `${COUNT} examples in the order of the loader. Each is as wide as its tokens and as high as its mean loss: the short ones are the high ones.`,
    `In batches of 4 the model reports one mean loss for a batch: ${listed.slice(0, -1).join(', ')}, and ${listed.at(-1)}.`,
    `As shipped, the ${fours.batches.length} means are averaged and each counts once: ${roundedAt(fours.shipped, 4)}. The narrow batch weighs as much as the wide one.`,
    `By tokens, each batch counts by its width: the summed loss over the ${w.tokens} tokens is ${roundedAt(w.rule, 4)}, the mean loss of a token.`,
    `With batches of 1, what shipped is the mean of the examples: ${roundedAt(ones.shipped, 4)}. By tokens it is still ${roundedAt(w.rule, 4)}.`,
    `With one batch of 10 the two agree: ${roundedAt(whole.shipped, 4)}. As shipped, the loss moved by ${roundedAt(w.spread, 4)} with the batch size.`,
    `Practice variation: perplexity. As a mean of the perplexities of the batches of 4 it is ${roundedAt(fours.perplexityShipped, 2)}; from the mean loss of a token it is ${roundedAt(fours.perplexity, 2)}, for every batch size.`,
  ];
};
const linesUnderTheTable = (w) => [
  `as shipped the loss moves by ${roundedAt(w.spread, 4)} with the batch size; by tokens it moves by 0.0000`,
  `practice: perplexity ${roundedAt(w.row(4).perplexityShipped, 2)} as a mean over the batches of 4, ${roundedAt(w.row(4).perplexity, 2)} from the mean loss of a token`,
];

// ------------------------------------------------ the drawing, written here again from the published steps

const ramp01 = (t, from, duration) => Math.max(0, Math.min(1, (t - from) / duration));
const between = (from, to, part) => from + (to - from) * part;
// For every example, the mean loss of the batch that holds it, in batches of `size`, as the real functions give it.
const heightsOf = (input, size) => batched(input.examples, size).flatMap(([, loss], place) => Array(Math.min(size, input.examples.length - place * size)).fill(loss));
// The scene at a moment, from the published steps: the columns rise from the axis in the first step and level into the
// batches of each step 0.5 to 1.9 seconds into it when the batch size changes; the names of the batches leave in 0.1 to
// 0.5 and the new ones come in 1.9 to 2.3; the axes come in 0.1 to 0.5 into the first step; the line of what shipped 0.5
// to 1.1 into its step, and the rule 0.5 to 1.1 into its own; the header of the table 1.2 to 1.6 into the step of what
// shipped, its cells 1.6 to 2.1 into theirs, or 2.3 to 2.8 for the batches of 1 and of 10; the line of the spread 3.0 to
// 3.5 into the step of one batch, and the practice line 2.3 to 2.8 into its step. The line of what shipped follows the
// columns from the value of the batches before to the value of the batches now.
const pacedOf = (replay, moment) => {
  const { trace: built, timeline: laid, data: input } = replay;
  const t = Math.max(0, Math.min(moment, laid.duration));
  let index = KINDS.findIndex((kind, place) => t < KINDS.slice(0, place + 1).reduce((sum, each) => sum + SECONDS[each], 0));
  if (index < 0) index = KINDS.length - 1;
  const start = KINDS.slice(0, index).reduce((sum, each) => sum + SECONDS[each], 0);
  const local = t - start;
  const kind = KINDS[index];
  const size = ON_SHOW[kind];
  const before = index > 0 ? ON_SHOW[KINDS[index - 1]] : null;
  const state = (which, from, duration) => (index > KINDS.indexOf(which) ? 1 : (index === KINDS.indexOf(which) ? ramp01(local, from, duration) : 0));
  const moved = before === null ? ramp01(local, 0.4, 1.2) : (before === size ? 1 : ramp01(local, 0.5, 1.4));
  const target = heightsOf(input, size);
  const source = before === null ? target.map(() => 0) : heightsOf(input, before);
  const labels = { 1: 0, 4: 0, 10: 0 };
  if (before === size) labels[size] = 1;
  else {
    if (before !== null) labels[before] = 1 - ramp01(local, 0.1, 0.4);
    labels[size] = ramp01(local, 1.9, 0.4);
  }
  const shipped = (which) => built.sizes.find((row) => row.size === which).shipped;
  return { kind, size, moved, heights: source.map((from, place) => between(from, target[place], moved)), labels,
    axes: state('intro', 0.1, 0.4), red: state('shipped', 0.5, 0.6), green: state('rule', 0.5, 0.6), header: state('shipped', 1.2, 0.4),
    redAt: before === null || index <= KINDS.indexOf('shipped') ? shipped(4) : between(shipped(before), shipped(size), moved),
    cells: { '4:shipped': state('shipped', 1.6, 0.5), '4:byTokens': state('rule', 1.6, 0.5), '1:shipped': state('ones', 2.3, 0.5), '1:byTokens': state('ones', 2.3, 0.5),
      '10:shipped': state('whole', 2.3, 0.5), '10:byTokens': state('whole', 2.3, 0.5) },
    spreadLine: state('whole', 3.0, 0.5), practiceLine: state('practice', 2.3, 0.5) };
};
const sceneHolds = (replay, moment) => {
  const now = replay.at(moment);
  const paced = pacedOf(replay, moment);
  const what = `${replay.label} at ${moment.toFixed(2)}`;
  assert.deepEqual([now.beat, now.size, micro(now.moved), micro(now.axes), micro(now.red), micro(now.green), micro(now.header), micro(now.redAt), micro(now.spreadLine), micro(now.practiceLine)],
    [paced.kind, paced.size, micro(paced.moved), micro(paced.axes), micro(paced.red), micro(paced.green), micro(paced.header), micro(paced.redAt), micro(paced.spreadLine), micro(paced.practiceLine)], `${what}: the pace`);
  assert.deepEqual(now.columns.map((column) => micro(column.height)), paced.heights.map(micro), `${what}: the columns`);
  assert.deepEqual(Object.fromEntries(Object.entries(now.labels).map(([key, value]) => [key, micro(value)])), Object.fromEntries(Object.entries(paced.labels).map(([key, value]) => [key, micro(value)])), `${what}: the names of the batches`);
  assert.deepEqual(Object.fromEntries(Object.entries(now.cells).map(([key, value]) => [key, micro(value)])), Object.fromEntries(Object.entries(paced.cells).map(([key, value]) => [key, micro(value)])), `${what}: the table`);
  return paced;
};
// Every text that drawScene writes at a moment, worked out from the paced scene: [text, x, y, color, alpha, align, size].
const textsAt = (replay, paced) => {
  const { trace: built } = replay;
  const w = workedOut(replay.data);
  const texts = [[TITLE, LEFT, 30, INK_COLOR, 1, 'left', 13]];
  if (paced.axes > 0) {
    for (const loss of [0, 1, 2, 3]) texts.push([String(loss), 66, yAt(loss) + 4, DIM_COLOR, paced.axes, 'right', 10.5]);
    texts.push(['mean loss of a token', LEFT, 58, INK_COLOR, paced.axes, 'left', 10.5]);
  }
  for (const size of BATCH_SIZES) {
    const alpha = paced.labels[size];
    if (alpha <= 0) continue;
    const { batches } = w.row(size);
    if (batches.length > 5) {
      texts.push([`${batches.length} batches of ${size} example: ${batches[0].tokens} to ${batches.at(-1).tokens} tokens`, xAt(w.tokens / 2), 312, DIM_COLOR, alpha, 'center', 10.5]);
      continue;
    }
    let from = 0;
    for (const batch of batches) {
      const kept = asNumber(batch.loss, 4);
      texts.push([twoOf(kept), xAt(from + batch.tokens / 2), yAt(kept) + 30, INK_COLOR, alpha, 'center', 10.5]);
      texts.push([`${batch.tokens} tokens`, xAt(from + batch.tokens / 2), 312, DIM_COLOR, alpha, 'center', 10.5]);
      from += batch.tokens;
    }
  }
  if (paced.red > 0) texts.push([paced.moved < 1 ? 'as shipped' : `as shipped ${paced.redAt.toFixed(4)}`, xAt(w.tokens) + 8, yAt(paced.redAt) - 4, RED_COLOR, paced.red, 'left', 10.5]);
  if (paced.green > 0) texts.push([`by tokens ${roundedAt(w.rule, 4)}`, xAt(w.tokens) + 8, yAt(built.byTokens) + 13, GREEN_COLOR, paced.green, 'left', 10.5]);
  if (paced.header > 0) for (const [text, x] of [['batch size', LEFT + 76], ['as shipped', LEFT + 196], ['by tokens', LEFT + 306]]) texts.push([text, x, 338, DIM_COLOR, paced.header, 'right', 10.5]);
  w.rows.forEach((row, place) => {
    const shipped = paced.cells[`${row.size}:shipped`] ?? 0;
    const rule = paced.cells[`${row.size}:byTokens`] ?? 0;
    if (Math.max(shipped, rule) > 0) texts.push([String(row.size), LEFT + 76, 354 + place * 16, INK_COLOR, Math.max(shipped, rule), 'right', 10.5]);
    if (shipped > 0) texts.push([roundedAt(row.shipped, 4), LEFT + 196, 354 + place * 16, RED_COLOR, shipped, 'right', 10.5]);
    if (rule > 0) texts.push([roundedAt(w.rule, 4), LEFT + 306, 354 + place * 16, GREEN_COLOR, rule, 'right', 10.5]);
  });
  const [spread, practice] = linesUnderTheTable(w);
  if (paced.spreadLine > 0) texts.push([spread, LEFT, 412, INK_COLOR, paced.spreadLine, 'left', 10.5]);
  if (paced.practiceLine > 0) texts.push([practice, LEFT, 430, AMBER_COLOR, paced.practiceLine, 'left', 10.5]);
  for (const [text, x] of KEY_TEXTS) texts.push([text, x, 464, DIM_COLOR, 1, 'left', 10.5]);
  return texts;
};
// Every rectangle that drawScene fills at a moment, worked out from the paced scene, after the background:
// [x, y, w, h, color, alpha].
const rectsAt = (replay, paced) => {
  const { trace: built, data: input } = replay;
  const tokensOf = input.examples.map(([tokens]) => tokens);
  const rects = [];
  if (paced.axes > 0) for (const loss of [0, 1, 2, 3]) rects.push([76, yAt(loss), xAt(built.tokens) - 76, 1, GRID_COLOR, paced.axes]);
  // Neighbors that stand equally high are one bar.
  const bars = [];
  let from = 0;
  paced.heights.forEach((height, place) => {
    const last = bars.at(-1);
    if (last && Math.abs(last.height - height) < 1e-9) last.tokens += tokensOf[place];
    else bars.push({ from, tokens: tokensOf[place], height });
    from += tokensOf[place];
  });
  for (const bar of bars) {
    if (bar.height <= 0) continue;
    rects.push([xAt(bar.from), yAt(bar.height), bar.tokens, bar.height * 70, FILL_COLOR, 1]);
    rects.push([xAt(bar.from), yAt(bar.height), bar.tokens, 2, BAR_COLOR, 1]);
  }
  let edge = 0;
  for (const [tokens] of batched(input.examples, paced.size).slice(0, -1)) {
    edge += tokens;
    rects.push([xAt(edge) - 1, yAt(3.3), 2, 3.3 * 70, BG_COLOR, paced.moved]);
  }
  if (paced.red > 0) for (let x = 76; x < xAt(built.tokens); x += 10) rects.push([x, yAt(paced.redAt) - 1, 6, 2, RED_COLOR, paced.red]);
  if (paced.green > 0) rects.push([76, yAt(built.byTokens), xAt(built.tokens) - 76, 2, GREEN_COLOR, paced.green]);
  rects.push([LEFT, 453, 18, 12, FILL_COLOR, 1], [LEFT, 453, 18, 2, BAR_COLOR, 1]);
  for (let dash = 0; dash < 20; dash += 10) rects.push([LEFT + 300 + dash, 459, 6, 2, RED_COLOR, 1]);
  rects.push([LEFT + 540, 459, 18, 2, GREEN_COLOR, 1]);
  return rects;
};
const fontSize = (font) => Number(/([0-9.]+)px/.exec(font)[1]);
// A text's box as the audits measure it: 0.6 em a character, from 0.78 of its size above the baseline to 0.22 below.
const drawnBox = (item) => {
  const across = item.text.length * 0.6 * fontSize(item.font);
  const left = item.align === 'center' ? item.x - across / 2 : (item.align === 'right' ? item.x - across : item.x);
  return { text: item.text, x: item.x, y: item.y, left, right: left + across, top: item.y - 0.78 * fontSize(item.font), bottom: item.y + 0.22 * fontSize(item.font) };
};
const clear = (a, b) => a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top;
const onCanvas = (box) => box.left >= 0 && box.right <= W && box.top >= 0 && box.bottom <= H;
// At the moments given, every text keeps on the canvas and within 872 px, 28 px from the right edge, no two texts touch,
// and no text touches a line or the top of a bar other than the column it is written in: a loss inside its column, and
// the names in the margin right of the plot. That holds where the figure rests, at the end of each step.
const keepsApart = (replay, what, moments) => {
  for (const moment of moments) {
    const drawn = drawnFor(replay, moment);
    const boxes = drawn.texts.filter((item) => item.alpha > 0).map(drawnBox);
    for (const box of boxes) if (!onCanvas(box)) assert.fail(`${what} at ${moment.toFixed(2)}: "${box.text}" on the canvas`);
    for (const box of boxes) if (box.right > RIGHT + 1e-9) assert.fail(`${what} at ${moment.toFixed(2)}: "${box.text}" ends at ${box.right}, past ${RIGHT}`);
    boxes.forEach((one, index) => boxes.slice(index + 1).forEach((other) => { if (!clear(one, other)) assert.fail(`${what} at ${moment.toFixed(2)}: "${one.text}" and "${other.text}" touch`); }));
    const lines = drawn.rects.filter((rect) => (rect.color === RED_COLOR || rect.color === GREEN_COLOR || rect.color === BAR_COLOR) && rect.alpha > 0 && rect.y < 296)
      .map((rect) => ({ left: rect.x, right: rect.x + rect.w, top: rect.y, bottom: rect.y + rect.h, what: `a ${rect.color} line at ${micro(rect.y)}` }));
    for (const box of boxes) for (const line of lines) if (!clear(box, line)) assert.fail(`${what} at ${moment.toFixed(2)}: "${box.text}" keeps clear of ${line.what}`);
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
const rectsHold = (replay, moment, paced) => {
  const drawn = drawnFor(replay, moment);
  assert.deepEqual(drawn.rects.slice(0, 1).map((rect) => [rect.x, rect.y, rect.w, rect.h, rect.color]), [[0, 0, W, H, BG_COLOR]], `${replay.label} at ${moment.toFixed(2)}: the background`);
  const got = drawn.rects.slice(1).filter((rect) => rect.alpha > 0).map((rect) => [micro(rect.x), micro(rect.y), micro(rect.w), micro(rect.h), rect.color, micro(rect.alpha)]);
  const want = rectsAt(replay, paced).filter((rect) => rect[5] > 0).map(([x, y, wide, high, color, alpha]) => [micro(x), micro(y), micro(wide), micro(high), color, micro(alpha)]);
  assert.deepEqual(got, want, `${replay.label} at ${moment.toFixed(2)}: the rectangles`);
};

const PUBLISHED = [
  "10 examples in the order of the loader. Each is as wide as its tokens and as high as its mean loss: the short ones are the high ones.",
  "In batches of 4 the model reports one mean loss for a batch: 2.88 for 46 tokens, 2.14 for 224 tokens, and 1.87 for 380 tokens.",
  "As shipped, the 3 means are averaged and each counts once: 2.2943. The narrow batch weighs as much as the wide one.",
  "By tokens, each batch counts by its width: the summed loss over the 650 tokens is 2.0334, the mean loss of a token.",
  "With batches of 1, what shipped is the mean of the examples: 2.4300. By tokens it is still 2.0334.",
  "With one batch of 10 the two agree: 2.0334. As shipped, the loss moved by 0.3966 with the batch size.",
  "Practice variation: perplexity. As a mean of the perplexities of the batches of 4 it is 10.90; from the mean loss of a token it is 7.64, for every batch size.",
];
const PUBLISHED_TEXTS = [
  ["ten examples in batches: as wide as their tokens, as high as their mean loss",28,30,"#e9edf6"],
  ["0",66,300,"#9aa5bd"],
  ["1",66,230,"#9aa5bd"],
  ["2",66,160,"#9aa5bd"],
  ["3",66,90,"#9aa5bd"],
  ["mean loss of a token",28,58,"#e9edf6"],
  ["2.88",99,124.673,"#e9edf6"],
  ["46 tokens",99,312,"#9aa5bd"],
  ["2.14",234,176.501,"#e9edf6"],
  ["224 tokens",234,312,"#9aa5bd"],
  ["1.87",536,195.023,"#e9edf6"],
  ["380 tokens",536,312,"#9aa5bd"],
  ["as shipped 2.2943",734,131.399,"#e2606c"],
  ["by tokens 2.0334",734,166.662,"#62d98a"],
  ["batch size",104,338,"#9aa5bd"],
  ["as shipped",224,338,"#9aa5bd"],
  ["by tokens",334,338,"#9aa5bd"],
  ["1",104,354,"#e9edf6"],
  ["2.4300",224,354,"#e2606c"],
  ["2.0334",334,354,"#62d98a"],
  ["4",104,370,"#e9edf6"],
  ["2.2943",224,370,"#e2606c"],
  ["2.0334",334,370,"#62d98a"],
  ["10",104,386,"#e9edf6"],
  ["2.0334",224,386,"#e2606c"],
  ["2.0334",334,386,"#62d98a"],
  ["as shipped the loss moves by 0.3966 with the batch size; by tokens it moves by 0.0000",28,412,"#e9edf6"],
  ["practice: perplexity 10.90 as a mean over the batches of 4, 7.64 from the mean loss of a token",28,430,"#f0b94b"],
  ["a batch, and the mean loss it reports",54,464,"#9aa5bd"],
  ["the mean of the batch means",356,464,"#9aa5bd"],
  ["the mean loss of a token",594,464,"#9aa5bd"],
];
const PUBLISHED_DIGEST = '22611ef5ff0e01c865ac0ac6c155d21f6d818ae3de8900a96e5a3d92f55bd065';
const FURTHER_CAPTIONS = [
  [
    "10 examples in the order of the loader. Each is as wide as its tokens and as high as its mean loss: the short ones are the high ones.",
    "In batches of 4 the model reports one mean loss for a batch: 2.71 for 70 tokens, 2.07 for 216 tokens, and 1.65 for 370 tokens.",
    "As shipped, the 3 means are averaged and each counts once: 2.1453. The narrow batch weighs as much as the wide one.",
    "By tokens, each batch counts by its width: the summed loss over the 656 tokens is 1.9034, the mean loss of a token.",
    "With batches of 1, what shipped is the mean of the examples: 2.2900. By tokens it is still 1.9034.",
    "With one batch of 10 the two agree: 1.9034. As shipped, the loss moved by 0.3866 with the batch size.",
    "Practice variation: perplexity. As a mean of the perplexities of the batches of 4 it is 9.41; from the mean loss of a token it is 6.71, for every batch size.",
  ],
  [
    "10 examples in the order of the loader. Each is as wide as its tokens and as high as its mean loss: the short ones are the high ones.",
    "In batches of 4 the model reports one mean loss for a batch: 2.90 for 119 tokens, 2.27 for 263 tokens, and 1.94 for 260 tokens.",
    "As shipped, the 3 means are averaged and each counts once: 2.3705. The narrow batch weighs as much as the wide one.",
    "By tokens, each batch counts by its width: the summed loss over the 642 tokens is 2.2533, the mean loss of a token.",
    "With batches of 1, what shipped is the mean of the examples: 2.4900. By tokens it is still 2.2533.",
    "With one batch of 10 the two agree: 2.2533. As shipped, the loss moved by 0.2367 with the batch size.",
    "Practice variation: perplexity. As a mean of the perplexities of the batches of 4 it is 11.61; from the mean loss of a token it is 9.52, for every batch size.",
  ],
];
test('the further inputs replay what the Python solution traces, worked out again apart from the model', () => {
  assert.equal(ALTERNATES.length, 2);
  traceHolds(lessonReplay.trace, data, "the lesson's examples");
  for (const replay of further()) {
    assert.deepEqual(Object.keys(replay.data), FIELDS, replay.label);
    assert.deepEqual(replay.trace, replay.stored, `${replay.label}: the trace is the one the Python suite derives`);
    traceHolds(replay.trace, replay.data, replay.label);
    // The real functions, called as the lesson calls them: the mean loss of a token is the same for every batch size, to
    // the last bits of a double, and is the mean of a list with the loss of every single token; what shipped is the mean
    // of the batch means; and with one batch of 10 the two agree.
    const w = workedOut(replay.data);
    for (let size = 1; size <= 12; size += 1) assert.ok(near(lossByTokens(batched(replay.data.examples, size)), Number(w.rule.over) / Number(w.rule.under), 1e-12), `${replay.label}: by tokens, batches of ${size}`);
    assert.ok(near(lossByTokens(replay.data.examples), tokenByToken(replay.data.examples)), replay.label);
    for (const size of BATCH_SIZES) assert.ok(near(lossShipped(batched(replay.data.examples, size)), Number(w.row(size).shipped.over) / Number(w.row(size).shipped.under), 1e-12), replay.label);
    assert.ok(near(perplexity(batched(replay.data.examples, 4)), Math.exp(lossByTokens(replay.data.examples)), 1e-9), replay.label);
    assert.equal(lossShipped(batched(replay.data.examples, 10)), lossByTokens(replay.data.examples), `${replay.label}: with one batch of 10 the two agree`);
  }
  // The functions: a narrow first batch of 70 tokens at 2.71, and the last of 370 at 1.65; the tickets: the last batch of
  // 260 tokens a few fewer than the 263 of the one before it.
  assert.deepEqual([lessonReplay, ...further()].map(({ trace: built }) => [built.tokens, built.byTokens, built.sizes.map((row) => [row.shipped, row.batches.map((batch) => [batch.tokens, batch.loss])]), built.spread.shipped,
    built.sizes[1].perplexityShipped, built.sizes[1].perplexity]), [
    [650, 2.0334, [[2.43, expected.sizes[0].batches.map((batch) => [batch.tokens, batch.loss])], [2.2943, [[46, 2.8761], [224, 2.1357], [380, 1.8711]]], [2.0334, [[650, 2.0334]]]], 0.3966, 10.9, 7.64],
    [656, 1.9034, [[2.29, ALTERNATE_TRACES[0].sizes[0].batches.map((batch) => [batch.tokens, batch.loss])], [2.1453, [[70, 2.7129], [216, 2.0704], [370, 1.6527]]], [1.9034, [[656, 1.9034]]]], 0.3866, 9.41, 6.71],
    [642, 2.2533, [[2.49, ALTERNATE_TRACES[1].sizes[0].batches.map((batch) => [batch.tokens, batch.loss])], [2.3705, [[119, 2.9021], [263, 2.2671], [260, 1.9423]]], [2.2533, [[642, 2.2533]]]], 0.2367, 11.61, 9.52],
  ]);
});

test("the further inputs leave the lesson's own figure exactly as published", () => {
  assert.deepEqual(lessonReplay.timeline.beats.map((beat) => beat.caption), PUBLISHED);
  assert.equal(digestOf(lessonReplay), PUBLISHED_DIGEST, "every frame of the lesson's own figure, every 0.1 s");
  const end = drawnFor(lessonReplay, lessonReplay.timeline.duration);
  assert.deepEqual(end.texts.map((item) => [item.text, Math.round(item.x * 100) / 100, item.y, item.color]), PUBLISHED_TEXTS);
});

test("each further input is another set of examples than the lesson's, and its captions' claims hold", () => {
  const all = [lessonReplay, ...further()];
  for (const replay of all) claimsHold(replay.data, replay.label);
  const features = all.map(({ trace: built }) => [built.tokens, built.byTokens, built.spread.shipped, ...built.sizes.map((row) => row.shipped), ...built.sizes[1].batches.flatMap((batch) => [batch.tokens, batch.loss]),
    built.sizes[1].perplexityShipped, built.sizes[1].perplexity, built.examples[0].tokens, built.examples[9].tokens, built.examples[0].loss, built.examples[9].loss]);
  for (let one = 0; one < all.length; one += 1) {
    for (let other = one + 1; other < all.length; other += 1) {
      features[one].forEach((value, which) => assert.notEqual(value, features[other][which], `each further input is another set of examples than the lesson's: ${all[one].label}, ${all[other].label}, ${which}`));
    }
  }
});

test('each further input states what was found in its captions, at a reading pace, and keeps the published steps and their lengths', () => {
  assert.deepEqual(further().map((replay) => replay.timeline.beats.map((beat) => beat.caption)), FURTHER_CAPTIONS);
  for (const replay of [lessonReplay, ...further()]) {
    assert.deepEqual(replay.timeline.beats.map((beat) => beat.caption), captionsFor(replay.data), `${replay.label}: the captions, written from the exact means`);
    assert.deepEqual(replay.timeline.beats.map((beat) => [beat.kind, beat.duration]), KINDS.map((kind) => [kind, SECONDS[kind]]), replay.label);
    assert.deepEqual(replay.timeline.markers, lessonReplay.timeline.markers, replay.label);
    for (const beat of replay.timeline.beats) {
      assert.ok(beat.caption.length / beat.duration <= 60, `${replay.label}, ${beat.kind}: ${(beat.caption.length / beat.duration).toFixed(1)} characters a second`);
      assert.ok(!/[\u2014\u2013]/.test(beat.caption), `${replay.label}, ${beat.kind}: no dashes`);
    }
  }
});

test("each further input moves at the lesson's pace: every column, line, name and cell as far at every moment as the published steps put it", () => {
  for (const replay of [lessonReplay, ...further()]) {
    for (let t = 0; t <= replay.timeline.duration + 1e-9; t += 0.05) sceneHolds(replay, t);
    for (const moment of stepEnds(replay)) sceneHolds(replay, moment);
  }
});

test('each further input: each text is written where its part of the picture stands, as solid as that part, aligned and sized as the lesson writes it', () => {
  for (const replay of [lessonReplay, ...further()]) {
    for (let t = 0; t <= replay.timeline.duration + 1e-9; t += 0.1) textsHold(replay, t, pacedOf(replay, t));
    for (const moment of stepEnds(replay)) textsHold(replay, moment, pacedOf(replay, moment));
  }
});

test('each further input: every bar, seam, line and key is drawn where its part of the picture stands, and as solid', () => {
  for (const replay of [lessonReplay, ...further()]) {
    for (let t = 0; t <= replay.timeline.duration + 1e-9; t += 0.1) rectsHold(replay, t, pacedOf(replay, t));
    for (const moment of stepEnds(replay)) rectsHold(replay, moment, pacedOf(replay, moment));
  }
});

test('each further input ends on the picture its examples give, and keeps every text on the canvas and apart where it rests', () => {
  for (const replay of [lessonReplay, ...further()]) {
    const end = replay.at(replay.timeline.duration);
    assert.equal(end.finished, true, replay.label);
    assert.deepEqual([end.axes, end.red, end.green, end.header, end.spreadLine, end.practiceLine, end.moved, end.size], [1, 1, 1, 1, 1, 1, 1, 4], replay.label);
    assert.deepEqual(end.labels, { 1: 0, 4: 1, 10: 0 }, replay.label);
    const w = workedOut(replay.data);
    const texts = drawnFor(replay, replay.timeline.duration).texts.map((item) => item.text);
    for (const text of [`as shipped ${roundedAt(w.row(4).shipped, 4)}`, `by tokens ${roundedAt(w.rule, 4)}`, ...linesUnderTheTable(w), ...w.row(4).batches.map((batch) => `${batch.tokens} tokens`),
      ...BATCH_SIZES.map((size) => roundedAt(w.row(size).shipped, 4))]) assert.ok(texts.includes(text), `${replay.label}: "${text}" in the finished picture`);
    keepsApart(replay, replay.label, [...stepEnds(replay), replay.timeline.duration]);
  }
});

// Inputs at the edges of the limits: the same list, under the same names, as the Python suite's. Each is the lesson's
// examples, the code assistant's functions or the support assistant's tickets with changes, a path and a value each (GONE
// takes the name away), or a whole input. Each is drawn (key null), or refused at the first limit it breaks, with the
// reason below.
const GONE = '@gone@';
const LIMIT_CASES = [
  {"name": "an input without its sizes", "base": "lesson", "changes": [[["sizes"], "@gone@"]], "key": "fields"},
  {"name": "an input without its examples", "base": "lesson", "changes": [[["examples"], "@gone@"]], "key": "fields"},
  {"name": "an input with a further field", "base": "lesson", "changes": [[["seed"], 1]], "key": "fields"},
  {"name": "an input with batches in place of its sizes", "base": "lesson", "changes": [[["sizes"], "@gone@"], [["batches"], [1, 4, 10]]], "key": "fields"},
  {"name": "an input that is a list", "base": null, "input": [], "key": "fields"},
  {"name": "an input that is null", "base": null, "input": null, "key": "fields"},
  {"name": "an input that is a number", "base": null, "input": 3.0, "key": "fields"},
  {"name": "an input that is text", "base": null, "input": "examples", "key": "fields"},
  {"name": "an input without its sizes and with examples of text, refused at the fields first", "base": "lesson", "changes": [[["sizes"], "@gone@"], [["examples"], "8 3.10"]], "key": "fields"},
  {"name": "batch sizes of 1 and 4", "base": "lesson", "changes": [[["sizes"], [1, 4]]], "key": "sizes"},
  {"name": "batch sizes of 1, 4, 10 and 20", "base": "lesson", "changes": [[["sizes"], [1, 4, 10, 20]]], "key": "sizes"},
  {"name": "batch sizes of 4, 1 and 10", "base": "lesson", "changes": [[["sizes"], [4, 1, 10]]], "key": "sizes"},
  {"name": "batch sizes of 1, 2 and 10", "base": "lesson", "changes": [[["sizes"], [1, 2, 10]]], "key": "sizes"},
  {"name": "batch sizes of 1, 4 and the text 10", "base": "lesson", "changes": [[["sizes"], [1, 4, "10"]]], "key": "sizes"},
  {"name": "batch sizes of 1, 4 and 10.5", "base": "lesson", "changes": [[["sizes"], [1, 4, 10.5]]], "key": "sizes"},
  {"name": "batch sizes of true, 4 and 10", "base": "lesson", "changes": [[["sizes"], [true, 4, 10]]], "key": "sizes"},
  {"name": "batch sizes of 1, 4 and a number too large for a double", "base": "lesson", "changes": [[["sizes"], [1, 4, 10000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000]]], "key": "sizes"},
  {"name": "batch sizes that are null", "base": "lesson", "changes": [[["sizes"], null]], "key": "sizes"},
  {"name": "batch sizes that are text", "base": "lesson", "changes": [[["sizes"], "1 4 10"]], "key": "sizes"},
  {"name": "batch sizes that are a record", "base": "lesson", "changes": [[["sizes"], {"1": 1, "4": 4, "10": 10}]], "key": "sizes"},
  {"name": "no batch sizes", "base": "lesson", "changes": [[["sizes"], []]], "key": "sizes"},
  {"name": "batch sizes of 1.0, 4.0 and 10.0, written with decimals", "base": "lesson", "changes": [[["sizes"], [1.0, 4.0, 10.0]]], "key": null},
  {"name": "batch sizes of 1 and 4 and nine examples, refused at the sizes first", "base": "lesson", "changes": [[["sizes"], [1, 4]], [["examples"], [[8, 3.1], [10, 2.95], [12, 2.9], [16, 2.7], [24, 2.5], [40, 2.3], [64, 2.1], [96, 2.0], [160, 1.9]]]], "key": "sizes"},
  {"name": "examples that are null", "base": "lesson", "changes": [[["examples"], null]], "key": "examples"},
  {"name": "examples that are text", "base": "lesson", "changes": [[["examples"], "8 3.10"]], "key": "examples"},
  {"name": "examples that are a record", "base": "lesson", "changes": [[["examples"], {"1": [8, 3.1]}]], "key": "examples"},
  {"name": "nine examples", "base": "lesson", "changes": [[["examples"], [[8, 3.1], [10, 2.95], [12, 2.9], [16, 2.7], [24, 2.5], [40, 2.3], [64, 2.1], [96, 2.0], [160, 1.9]]]], "key": "examples"},
  {"name": "eleven examples", "base": "lesson", "changes": [[["examples"], [[8, 3.1], [10, 2.95], [12, 2.9], [16, 2.7], [24, 2.5], [40, 2.3], [64, 2.1], [96, 2.0], [160, 1.9], [220, 1.85], [300, 1.8]]]], "key": "examples"},
  {"name": "no examples", "base": "lesson", "changes": [[["examples"], []]], "key": "examples"},
  {"name": "one example", "base": "lesson", "changes": [[["examples"], [[8, 3.1]]]], "key": "examples"},
  {"name": "nine examples, one of them null, refused at the count first", "base": "lesson", "changes": [[["examples"], [[8, 3.1], [10, 2.95], [12, 2.9], [16, 2.7], [24, 2.5], [40, 2.3], [64, 2.1], [96, 2.0], null]]], "key": "examples"},
  {"name": "an example of one number", "base": "lesson", "changes": [[["examples", 2], [12]]], "key": "example"},
  {"name": "an example of three numbers", "base": "lesson", "changes": [[["examples", 2], [12, 2.9, 1]]], "key": "example"},
  {"name": "an example that is a number", "base": "lesson", "changes": [[["examples", 2], 12]], "key": "example"},
  {"name": "an example that is null", "base": "lesson", "changes": [[["examples", 2], null]], "key": "example"},
  {"name": "an example that is a record", "base": "lesson", "changes": [[["examples", 2], {"tokens": 12, "loss": 2.9}]], "key": "example"},
  {"name": "an example of 0 tokens", "base": "lesson", "changes": [[["examples", 0, 0], 0]], "key": "example"},
  {"name": "an example of -8 tokens", "base": "lesson", "changes": [[["examples", 0, 0], -8]], "key": "example"},
  {"name": "an example of 8.5 tokens", "base": "lesson", "changes": [[["examples", 0, 0], 8.5]], "key": "example"},
  {"name": "an example of text for its tokens", "base": "lesson", "changes": [[["examples", 0, 0], "8"]], "key": "example"},
  {"name": "an example of true for its tokens", "base": "lesson", "changes": [[["examples", 0, 0], true]], "key": "example"},
  {"name": "an example of more tokens than a double holds", "base": "lesson", "changes": [[["examples", 9, 0], 10000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000]], "key": "example"},
  {"name": "an example of 8.0 tokens, a whole number written with a decimal", "base": "lesson", "changes": [[["examples", 0, 0], 8.0]], "key": null},
  {"name": "an example of 1 token", "base": "lesson", "changes": [[["examples", 0, 0], 1]], "key": null},
  {"name": "a loss of 0", "base": "lesson", "changes": [[["examples", 9, 1], 0]], "key": "example"},
  {"name": "a loss of minus zero", "base": "lesson", "changes": [[["examples", 9, 1], -0.0]], "key": "example"},
  {"name": "a loss of -1.85", "base": "lesson", "changes": [[["examples", 9, 1], -1.85]], "key": "example"},
  {"name": "a loss of 2.905, with three decimals", "base": "lesson", "changes": [[["examples", 2, 1], 2.905]], "key": "example"},
  {"name": "a loss of the double after 2.9", "base": "lesson", "changes": [[["examples", 2, 1], 2.9000000000000004]], "key": "example"},
  {"name": "a loss of 3.31, above the top of the edges", "base": "lesson", "changes": [[["examples", 0, 1], 3.31]], "key": "example"},
  {"name": "a loss of 3.30, where the edges between batches reach", "base": "lesson", "changes": [[["examples", 0, 1], 3.3]], "key": null},
  {"name": "a loss of text", "base": "lesson", "changes": [[["examples", 2, 1], "2.90"]], "key": "example"},
  {"name": "a loss of true", "base": "lesson", "changes": [[["examples", 2, 1], true]], "key": "example"},
  {"name": "a loss of null", "base": "lesson", "changes": [[["examples", 2, 1], null]], "key": "example"},
  {"name": "a loss too large for a double", "base": "lesson", "changes": [[["examples", 2, 1], 10000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000]], "key": "example"},
  {"name": "an example of one number and another of text, refused at the earlier", "base": "lesson", "changes": [[["examples", 2], [12]], [["examples", 6, 1], "2.10"]], "key": "example"},
  {"name": "an example of one number among eleven, refused at the count first", "base": "lesson", "changes": [[["examples"], [[8, 3.1], [10, 2.95], [12], [16, 2.7], [24, 2.5], [40, 2.3], [64, 2.1], [96, 2.0], [160, 1.9], [220, 1.85], [300, 1.8]]]], "key": "examples"},
  {"name": "example 2 of 8 tokens, as many as example 1", "base": "lesson", "changes": [[["examples", 1, 0], 8]], "key": "order"},
  {"name": "example 2 of 7 tokens, fewer than example 1", "base": "lesson", "changes": [[["examples", 1, 0], 7]], "key": "order"},
  {"name": "example 2 at 3.10, as high as example 1", "base": "lesson", "changes": [[["examples", 1, 1], 3.1]], "key": "order"},
  {"name": "example 2 at 3.20, higher than example 1", "base": "lesson", "changes": [[["examples", 1, 1], 3.2]], "key": "order"},
  {"name": "example 10 of 150 tokens, fewer than example 9", "base": "lesson", "changes": [[["examples", 9, 0], 150]], "key": "order"},
  {"name": "examples 5 and 6 swapped", "base": "lesson", "changes": [[["examples", 4], [40, 2.3]], [["examples", 5], [24, 2.5]]], "key": "order"},
  {"name": "the examples in the reverse order, longest first", "base": "lesson", "changes": [[["examples"], [[220, 1.85], [160, 1.9], [96, 2.0], [64, 2.1], [40, 2.3], [24, 2.5], [16, 2.7], [12, 2.9], [10, 2.95], [8, 3.1]]]], "key": "order"},
  {"name": "the short examples at the low losses", "base": "lesson", "changes": [[["examples"], [[8, 1.85], [10, 1.9], [12, 2.0], [16, 2.1], [24, 2.3], [40, 2.5], [64, 2.7], [96, 2.9], [160, 2.95], [220, 3.1]]]], "key": "order"},
  {"name": "example 3 of fewer tokens than example 2 and example 7 of text, refused at the odd example first", "base": "lesson", "changes": [[["examples", 2, 0], 9], [["examples", 6], "64 2.10"]], "key": "example"},
  {"name": "a last example of 250 tokens, 680 in all, the name of what shipped ending at 871.1 px", "base": "lesson", "changes": [[["examples", 9, 0], 250]], "key": null},
  {"name": "a last example of 251 tokens, 681 in all, the name ending at 872.1 px", "base": "lesson", "changes": [[["examples", 9, 0], 251]], "key": "width"},
  {"name": "a last example of 400 tokens", "base": "lesson", "changes": [[["examples", 9, 0], 400]], "key": "width"},
  {"name": "a last example of 700 tokens after nine short ones, refused at the width before what shipped", "base": null, "input": {"sizes": [1, 4, 10], "examples": [[10, 3.0], [11, 2.99], [12, 2.98], [13, 2.97], [14, 2.96], [15, 2.95], [16, 2.94], [17, 2.93], [18, 1.0], [700, 0.99]]}, "key": "width"},
  {"name": "a narrow last batch at a low loss, what shipped 2.3077 under the mean loss of a token, 2.4594", "base": null, "input": {"sizes": [1, 4, 10], "examples": [[10, 3.0], [11, 2.99], [12, 2.98], [13, 2.97], [14, 2.96], [15, 2.95], [16, 2.94], [17, 2.93], [18, 1.0], [19, 0.99]]}, "key": "shipped"},
  {"name": "a last batch of 133 tokens at 2.44 and 2.43, what shipped 2.7881 under the mean loss of a token, 2.7882", "base": null, "input": {"sizes": [1, 4, 10], "examples": [[30, 3.0], [31, 2.99], [32, 2.98], [33, 2.97], [34, 2.96], [35, 2.95], [36, 2.94], [37, 2.93], [66, 2.44], [67, 2.43]]}, "key": "shipped"},
  {"name": "a last batch of 133 tokens at 2.52 and 2.51, what shipped as high as the mean loss of a token, 2.8147", "base": null, "input": {"sizes": [1, 4, 10], "examples": [[30, 3.0], [31, 2.99], [32, 2.98], [33, 2.97], [34, 2.96], [35, 2.95], [36, 2.94], [37, 2.93], [66, 2.52], [67, 2.51]]}, "key": "shipped"},
  {"name": "a last batch of 133 tokens at 2.53 and 2.52, what shipped 2.8181 above the mean loss of a token, 2.8180", "base": null, "input": {"sizes": [1, 4, 10], "examples": [[30, 3.0], [31, 2.99], [32, 2.98], [33, 2.97], [34, 2.96], [35, 2.95], [36, 2.94], [37, 2.93], [66, 2.53], [67, 2.52]]}, "key": null},
  {"name": "the tickets with a last loss of 1.95: the one batch of 10 at 2.26495, kept as 2.2650, which reads 2.27", "base": "tickets", "changes": [[["examples", 9, 1], 1.95]], "key": "written"},
  {"name": "the tickets with a last loss of 1.90, as shipped", "base": "tickets", "changes": [], "key": null},
  {"name": "a last batch of 133 tokens at 2.54 and 2.53, a mean loss of 2.53496, kept as 2.5350", "base": null, "input": {"sizes": [1, 4, 10], "examples": [[30, 3.0], [31, 2.99], [32, 2.98], [33, 2.97], [34, 2.96], [35, 2.95], [36, 2.94], [37, 2.93], [66, 2.54], [67, 2.53]]}, "key": "written"},
  {"name": "a last batch of 133 tokens at 2.56 and 2.55, a mean loss of 2.55496, kept as 2.5550", "base": null, "input": {"sizes": [1, 4, 10], "examples": [[30, 3.0], [31, 2.99], [32, 2.98], [33, 2.97], [34, 2.96], [35, 2.95], [36, 2.94], [37, 2.93], [66, 2.56], [67, 2.55]]}, "key": "written"},
  {"name": "a last batch of 133 tokens at 2.55 and 2.54, a mean loss of 2.545, kept as 2.5450", "base": null, "input": {"sizes": [1, 4, 10], "examples": [[30, 3.0], [31, 2.99], [32, 2.98], [33, 2.97], [34, 2.96], [35, 2.95], [36, 2.94], [37, 2.93], [66, 2.55], [67, 2.54]]}, "key": null},
  {"name": "the functions with a second loss of 2.81, batch 1 of 4 at 2.765 exactly, halfway between two hundredths", "base": "functions", "changes": [[["examples", 1, 1], 2.81]], "key": "halfway"},
  {"name": "a fourth example of 18 tokens, batch 1 of 4 at 2.81125 exactly, halfway between two ten-thousandths", "base": "lesson", "changes": [[["examples", 3, 0], 18]], "key": "halfway"},
  {"name": "a fifth loss of 2.40, batch 2 of 4 halfway between two hundredths", "base": "lesson", "changes": [[["examples", 4, 1], 2.4]], "key": "halfway"},
  {"name": "a fifth loss of 2.68, batch 2 of 4 halfway between two hundredths", "base": "lesson", "changes": [[["examples", 4, 1], 2.68]], "key": "halfway"},
  {"name": "the tickets with a last loss of 1.61, batch 3 of 4 halfway between two hundredths", "base": "tickets", "changes": [[["examples", 9, 1], 1.61]], "key": "halfway"},
  {"name": "a ninth example of 132 tokens, batch 3 of 4 halfway between two ten-thousandths", "base": "lesson", "changes": [[["examples", 8, 0], 132]], "key": "halfway"},
  {"name": "an eighth example of 66 tokens, the one batch of 10 halfway between two hundredths", "base": "lesson", "changes": [[["examples", 7, 0], 66]], "key": "halfway"},
  {"name": "a first loss of 3.23, the one batch of 10 at 2.03498, kept as 2.0350", "base": "lesson", "changes": [[["examples", 0, 1], 3.23]], "key": "written"},
  {"name": "a last example of 210 tokens, the mean loss of a token halfway between two ten-thousandths", "base": "lesson", "changes": [[["examples", 9, 0], 210]], "key": "halfway"},
  {"name": "a last example of 209 tokens", "base": "lesson", "changes": [[["examples", 9, 0], 209]], "key": null},
  {"name": "a last example of 211 tokens", "base": "lesson", "changes": [[["examples", 9, 0], 211]], "key": null},
  {"name": "the tickets with ticket 8 of 86 tokens, the mean loss of a token at 2.25375 exactly", "base": "tickets", "changes": [[["examples", 7, 0], 86]], "key": "halfway"},
  {"name": "the tickets with ticket 6 of 55 tokens and ticket 9 at 1.99, the mean loss of a token at 2.25125 exactly", "base": "tickets", "changes": [[["examples", 5, 0], 55], [["examples", 8, 1], 1.99]], "key": "halfway"},
  {"name": "the functions with function 6 at 2.17 and function 8 at 1.86, the mean loss of a token halfway", "base": "functions", "changes": [[["examples", 5, 1], 2.17], [["examples", 7, 1], 1.86]], "key": "halfway"},
  {"name": "the tickets with ticket 1 of 5 tokens and ticket 7 of 67, what shipped in batches of 4 halfway between two ten-thousandths", "base": "tickets", "changes": [[["examples", 0, 0], 5], [["examples", 6, 0], 67]], "key": "halfway"},
  {"name": "the functions with function 8 at 1.91 and function 10 of 248 tokens, what shipped in batches of 4 halfway, its batches of 70, 216 and 378 tokens", "base": "functions", "changes": [[["examples", 7, 1], 1.91], [["examples", 9, 0], 248]], "key": "halfway"},
  {"name": "a fifth example of 22 tokens at 2.55 and a seventh of 58 tokens at 2.05, batch 2 of 4 halfway between two hundredths, from losses that are no whole hundredths as doubles", "base": "lesson", "changes": [[["examples", 4, 0], 22], [["examples", 4, 1], 2.55], [["examples", 6, 0], 58], [["examples", 6, 1], 2.05]], "key": "halfway"},
  {"name": "examples of 8 to 146 tokens whose mean loss of a token is halfway, which in batches of 4 rounds the other way", "base": null, "input": {"sizes": [1, 4, 10], "examples": [[8, 3.08], [11, 3.02], [16, 2.69], [34, 2.53], [42, 2.51], [72, 2.01], [94, 1.68], [102, 1.11], [107, 0.83], [146, 0.65]]}, "key": "halfway"},
  {"name": "a last example of 210 tokens and a first of 0, refused at the odd example first", "base": "lesson", "changes": [[["examples", 9, 0], 210], [["examples", 0, 0], 0]], "key": "example"},
  {"name": "a narrow last batch at a low loss whose mean is also halfway, refused at the halfway mean before what shipped", "base": null, "input": {"sizes": [1, 4, 10], "examples": [[10, 3.0], [11, 2.99], [12, 2.98], [13, 2.97], [14, 2.96], [15, 2.95], [16, 2.94], [17, 2.93], [19, 1.0], [21, 0.99]]}, "key": "halfway"},
  {"name": "every loss 1.39 lower, the last batch's loss 1.4 px above the axis", "base": "lesson", "changes": [[["examples", 0], [8, 1.71]], [["examples", 1], [10, 1.56]], [["examples", 2], [12, 1.51]], [["examples", 3], [16, 1.31]], [["examples", 4], [24, 1.11]], [["examples", 5], [40, 0.91]], [["examples", 6], [64, 0.71]], [["examples", 7], [96, 0.61]], [["examples", 8], [160, 0.51]], [["examples", 9], [220, 0.46]]], "key": null},
  {"name": "every loss 1.40 lower, the last batch's loss 0.7 px above the axis", "base": "lesson", "changes": [[["examples", 0], [8, 1.7]], [["examples", 1], [10, 1.55]], [["examples", 2], [12, 1.5]], [["examples", 3], [16, 1.3]], [["examples", 4], [24, 1.1]], [["examples", 5], [40, 0.9]], [["examples", 6], [64, 0.7]], [["examples", 7], [96, 0.6]], [["examples", 8], [160, 0.5]], [["examples", 9], [220, 0.45]]], "key": "inside"},
  {"name": "a last loss of 0.01, the lowest two decimals write", "base": "lesson", "changes": [[["examples", 9, 1], 0.01]], "key": null},
  {"name": "a first batch of 29 tokens, its loss 0.9 px from its right side", "base": "lesson", "changes": [[["examples", 0, 0], 5], [["examples", 1, 0], 6], [["examples", 2, 0], 8], [["examples", 3, 0], 10]], "key": "inside"},
  {"name": "a first batch of 30 tokens, its loss 1.4 px from its right side", "base": "lesson", "changes": [[["examples", 0, 0], 5], [["examples", 1, 0], 6], [["examples", 2, 0], 8], [["examples", 3, 0], 11]], "key": null},
  {"name": "a last batch of 29 tokens, its loss 0.9 px from its left side", "base": "lesson", "changes": [[["examples", 0], [6, 3.1]], [["examples", 1], [7, 2.95]], [["examples", 2], [8, 2.9]], [["examples", 3], [9, 2.7]], [["examples", 4], [10, 2.5]], [["examples", 5], [11, 2.3]], [["examples", 6], [12, 2.1]], [["examples", 7], [13, 2.0]], [["examples", 8], [14, 1.9]], [["examples", 9], [15, 1.85]]], "key": "inside"},
  {"name": "a last batch of 30 tokens, standing inside its column, whose first two batches' tokens meet", "base": "lesson", "changes": [[["examples", 0], [6, 3.1]], [["examples", 1], [7, 2.95]], [["examples", 2], [8, 2.9]], [["examples", 3], [9, 2.7]], [["examples", 4], [10, 2.5]], [["examples", 5], [11, 2.3]], [["examples", 6], [12, 2.1]], [["examples", 7], [13, 2.0]], [["examples", 8], [14, 1.9]], [["examples", 9], [16, 1.85]]], "key": "tokens"},
  {"name": "ten examples of 1 to 10 tokens", "base": "lesson", "changes": [[["examples", 0], [1, 3.1]], [["examples", 1], [2, 2.95]], [["examples", 2], [3, 2.9]], [["examples", 3], [4, 2.7]], [["examples", 4], [5, 2.5]], [["examples", 5], [6, 2.3]], [["examples", 6], [7, 2.1]], [["examples", 7], [8, 2.0]], [["examples", 8], [9, 1.9]], [["examples", 9], [10, 1.85]]], "key": "inside"},
  {"name": "batches of 30 and 85 tokens, their tokens written 0.8 px apart", "base": "lesson", "changes": [[["examples", 0, 0], 6], [["examples", 1, 0], 7], [["examples", 2, 0], 8], [["examples", 3, 0], 9], [["examples", 4, 0], 10], [["examples", 5, 0], 11], [["examples", 6, 0], 12], [["examples", 7, 0], 52]], "key": "tokens"},
  {"name": "batches of 30 and 86 tokens, their tokens written 1.3 px apart", "base": "lesson", "changes": [[["examples", 0, 0], 6], [["examples", 1, 0], 7], [["examples", 2, 0], 8], [["examples", 3, 0], 9], [["examples", 4, 0], 10], [["examples", 5, 0], 11], [["examples", 6, 0], 12], [["examples", 7, 0], 53]], "key": null},
  {"name": "batches of 30 and 77 tokens, their tokens written over each other", "base": "lesson", "changes": [[["examples", 0, 0], 6], [["examples", 1, 0], 7], [["examples", 2, 0], 8], [["examples", 3, 0], 9], [["examples", 4, 0], 10], [["examples", 5, 0], 11], [["examples", 6, 0], 12], [["examples", 7, 0], 44]], "key": "tokens"},
  {"name": "batches of 70 and 45 tokens, the second and third, their tokens written 0.8 px apart", "base": null, "input": {"sizes": [1, 4, 10], "examples": [[12, 3.3], [13, 3.25], [14, 3.2], [15, 3.15], [16, 2.05], [17, 2.04], [18, 2.03], [19, 2.02], [20, 2.01], [25, 2.0]]}, "key": "tokens"},
  {"name": "batches of 70 and 46 tokens, the second and third, their tokens written 1.3 px apart", "base": null, "input": {"sizes": [1, 4, 10], "examples": [[12, 3.3], [13, 3.25], [14, 3.2], [15, 3.15], [16, 2.05], [17, 2.04], [18, 2.03], [19, 2.02], [20, 2.01], [26, 2.0]]}, "key": null},
  {"name": "batches of 70 and 45 tokens, the second and third, at the lesson's losses, refused at what shipped first", "base": "lesson", "changes": [[["examples", 0], [12, 3.1]], [["examples", 1], [13, 2.95]], [["examples", 2], [14, 2.9]], [["examples", 3], [15, 2.7]], [["examples", 4], [16, 2.5]], [["examples", 5], [17, 2.3]], [["examples", 6], [18, 2.1]], [["examples", 7], [19, 2.0]], [["examples", 8], [20, 1.9]], [["examples", 9], [25, 1.85]]], "key": "shipped"},
  {"name": "the first four losses at 2.90, 2.80, 2.70 and 2.60, the line of what shipped 0.2 px from a loss", "base": "lesson", "changes": [[["examples", 0, 1], 2.9], [["examples", 1, 1], 2.8], [["examples", 2, 1], 2.7], [["examples", 3, 1], 2.6]], "key": "lines"},
  {"name": "the first four losses at 2.94, 2.83, 2.72 and 2.61, the line of what shipped 1.2 px from a loss", "base": "lesson", "changes": [[["examples", 0, 1], 2.94], [["examples", 1, 1], 2.83], [["examples", 2, 1], 2.72], [["examples", 3, 1], 2.61]], "key": null},
  {"name": "a last loss of 1.35, the line of the rule 0.8 px from the loss of batch 2", "base": "lesson", "changes": [[["examples", 9, 1], 1.35]], "key": "lines"},
  {"name": "a last loss of 1.36, the line of the rule 1.0 px from the loss of batch 2", "base": "lesson", "changes": [[["examples", 9, 1], 1.36]], "key": null},
  {"name": "the functions with a last loss of 1.32, the line of the rule 0.9 px from a loss", "base": "functions", "changes": [[["examples", 9, 1], 1.32]], "key": "lines"},
  {"name": "the functions with a last loss of 1.33, the line of the rule 1.2 px from a loss", "base": "functions", "changes": [[["examples", 9, 1], 1.33]], "key": null},
];
const BASES = { lesson: data, functions: ALTERNATES[0], tickets: ALTERNATES[1] };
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
  "an input without its sizes": "the input holds exactly sizes and examples",
  "an input without its examples": "the input holds exactly sizes and examples",
  "an input with a further field": "the input holds exactly sizes and examples",
  "an input with batches in place of its sizes": "the input holds exactly sizes and examples",
  "an input that is a list": "the input holds exactly sizes and examples",
  "an input that is null": "the input holds exactly sizes and examples",
  "an input that is a number": "the input holds exactly sizes and examples",
  "an input that is text": "the input holds exactly sizes and examples",
  "an input without its sizes and with examples of text, refused at the fields first": "the input holds exactly sizes and examples",
  "batch sizes of 1 and 4": "the batch sizes are [1,4]: 1, 4 and 10, in that order, as the steps show batches of 4, of 1 and one batch of 10, and the table writes a row for each",
  "batch sizes of 1, 4, 10 and 20": "the batch sizes are [1,4,10,20]: 1, 4 and 10, in that order, as the steps show batches of 4, of 1 and one batch of 10, and the table writes a row for each",
  "batch sizes of 4, 1 and 10": "the batch sizes are [4,1,10]: 1, 4 and 10, in that order, as the steps show batches of 4, of 1 and one batch of 10, and the table writes a row for each",
  "batch sizes of 1, 2 and 10": "the batch sizes are [1,2,10]: 1, 4 and 10, in that order, as the steps show batches of 4, of 1 and one batch of 10, and the table writes a row for each",
  "batch sizes of 1, 4 and the text 10": "the batch sizes are [1,4,\"10\"]: 1, 4 and 10, in that order, as the steps show batches of 4, of 1 and one batch of 10, and the table writes a row for each",
  "batch sizes of 1, 4 and 10.5": "the batch sizes are [1,4,10.5]: 1, 4 and 10, in that order, as the steps show batches of 4, of 1 and one batch of 10, and the table writes a row for each",
  "batch sizes of true, 4 and 10": "the batch sizes are [true,4,10]: 1, 4 and 10, in that order, as the steps show batches of 4, of 1 and one batch of 10, and the table writes a row for each",
  "batch sizes of 1, 4 and a number too large for a double": "the batch sizes are [1,4,null]: 1, 4 and 10, in that order, as the steps show batches of 4, of 1 and one batch of 10, and the table writes a row for each",
  "batch sizes that are null": "the batch sizes are null: 1, 4 and 10, in that order, as the steps show batches of 4, of 1 and one batch of 10, and the table writes a row for each",
  "batch sizes that are text": "the batch sizes are \"1 4 10\": 1, 4 and 10, in that order, as the steps show batches of 4, of 1 and one batch of 10, and the table writes a row for each",
  "batch sizes that are a record": "the batch sizes are {\"1\":1,\"4\":4,\"10\":10}: 1, 4 and 10, in that order, as the steps show batches of 4, of 1 and one batch of 10, and the table writes a row for each",
  "no batch sizes": "the batch sizes are []: 1, 4 and 10, in that order, as the steps show batches of 4, of 1 and one batch of 10, and the table writes a row for each",
  "batch sizes of 1 and 4 and nine examples, refused at the sizes first": "the batch sizes are [1,4]: 1, 4 and 10, in that order, as the steps show batches of 4, of 1 and one batch of 10, and the table writes a row for each",
  "examples that are null": "the examples are null: a list of 10, as the title counts ten",
  "examples that are text": "the examples are \"8 3.10\": a list of 10, as the title counts ten",
  "examples that are a record": "the examples are {\"1\":[8,3.1]}: a list of 10, as the title counts ten",
  "nine examples": "the list holds 9 examples: 10, as the title counts ten",
  "eleven examples": "the list holds 11 examples: 10, as the title counts ten",
  "no examples": "the list holds 0 examples: 10, as the title counts ten",
  "one example": "the list holds 1 example: 10, as the title counts ten",
  "nine examples, one of them null, refused at the count first": "the list holds 9 examples: 10, as the title counts ten",
  "an example of one number": "example 3 is [12]: a pair of its tokens, a whole number from 1, and the mean loss of a token in it, above 0 and at most 3.30 written with two decimals, as the lesson writes a loss with two decimals and the edges between batches are drawn from 3.30 down to the axis, over every column",
  "an example of three numbers": "example 3 is [12,2.9,1]: a pair of its tokens, a whole number from 1, and the mean loss of a token in it, above 0 and at most 3.30 written with two decimals, as the lesson writes a loss with two decimals and the edges between batches are drawn from 3.30 down to the axis, over every column",
  "an example that is a number": "example 3 is 12: a pair of its tokens, a whole number from 1, and the mean loss of a token in it, above 0 and at most 3.30 written with two decimals, as the lesson writes a loss with two decimals and the edges between batches are drawn from 3.30 down to the axis, over every column",
  "an example that is null": "example 3 is null: a pair of its tokens, a whole number from 1, and the mean loss of a token in it, above 0 and at most 3.30 written with two decimals, as the lesson writes a loss with two decimals and the edges between batches are drawn from 3.30 down to the axis, over every column",
  "an example that is a record": "example 3 is {\"tokens\":12,\"loss\":2.9}: a pair of its tokens, a whole number from 1, and the mean loss of a token in it, above 0 and at most 3.30 written with two decimals, as the lesson writes a loss with two decimals and the edges between batches are drawn from 3.30 down to the axis, over every column",
  "an example of 0 tokens": "example 1 is [0,3.1]: a pair of its tokens, a whole number from 1, and the mean loss of a token in it, above 0 and at most 3.30 written with two decimals, as the lesson writes a loss with two decimals and the edges between batches are drawn from 3.30 down to the axis, over every column",
  "an example of -8 tokens": "example 1 is [-8,3.1]: a pair of its tokens, a whole number from 1, and the mean loss of a token in it, above 0 and at most 3.30 written with two decimals, as the lesson writes a loss with two decimals and the edges between batches are drawn from 3.30 down to the axis, over every column",
  "an example of 8.5 tokens": "example 1 is [8.5,3.1]: a pair of its tokens, a whole number from 1, and the mean loss of a token in it, above 0 and at most 3.30 written with two decimals, as the lesson writes a loss with two decimals and the edges between batches are drawn from 3.30 down to the axis, over every column",
  "an example of text for its tokens": "example 1 is [\"8\",3.1]: a pair of its tokens, a whole number from 1, and the mean loss of a token in it, above 0 and at most 3.30 written with two decimals, as the lesson writes a loss with two decimals and the edges between batches are drawn from 3.30 down to the axis, over every column",
  "an example of true for its tokens": "example 1 is [true,3.1]: a pair of its tokens, a whole number from 1, and the mean loss of a token in it, above 0 and at most 3.30 written with two decimals, as the lesson writes a loss with two decimals and the edges between batches are drawn from 3.30 down to the axis, over every column",
  "an example of more tokens than a double holds": "example 10 is [null,1.85]: a pair of its tokens, a whole number from 1, and the mean loss of a token in it, above 0 and at most 3.30 written with two decimals, as the lesson writes a loss with two decimals and the edges between batches are drawn from 3.30 down to the axis, over every column",
  "a loss of 0": "example 10 is [220,0]: a pair of its tokens, a whole number from 1, and the mean loss of a token in it, above 0 and at most 3.30 written with two decimals, as the lesson writes a loss with two decimals and the edges between batches are drawn from 3.30 down to the axis, over every column",
  "a loss of minus zero": "example 10 is [220,0]: a pair of its tokens, a whole number from 1, and the mean loss of a token in it, above 0 and at most 3.30 written with two decimals, as the lesson writes a loss with two decimals and the edges between batches are drawn from 3.30 down to the axis, over every column",
  "a loss of -1.85": "example 10 is [220,-1.85]: a pair of its tokens, a whole number from 1, and the mean loss of a token in it, above 0 and at most 3.30 written with two decimals, as the lesson writes a loss with two decimals and the edges between batches are drawn from 3.30 down to the axis, over every column",
  "a loss of 2.905, with three decimals": "example 3 is [12,2.905]: a pair of its tokens, a whole number from 1, and the mean loss of a token in it, above 0 and at most 3.30 written with two decimals, as the lesson writes a loss with two decimals and the edges between batches are drawn from 3.30 down to the axis, over every column",
  "a loss of the double after 2.9": "example 3 is [12,2.9000000000000004]: a pair of its tokens, a whole number from 1, and the mean loss of a token in it, above 0 and at most 3.30 written with two decimals, as the lesson writes a loss with two decimals and the edges between batches are drawn from 3.30 down to the axis, over every column",
  "a loss of 3.31, above the top of the edges": "example 1 is [8,3.31]: a pair of its tokens, a whole number from 1, and the mean loss of a token in it, above 0 and at most 3.30 written with two decimals, as the lesson writes a loss with two decimals and the edges between batches are drawn from 3.30 down to the axis, over every column",
  "a loss of text": "example 3 is [12,\"2.90\"]: a pair of its tokens, a whole number from 1, and the mean loss of a token in it, above 0 and at most 3.30 written with two decimals, as the lesson writes a loss with two decimals and the edges between batches are drawn from 3.30 down to the axis, over every column",
  "a loss of true": "example 3 is [12,true]: a pair of its tokens, a whole number from 1, and the mean loss of a token in it, above 0 and at most 3.30 written with two decimals, as the lesson writes a loss with two decimals and the edges between batches are drawn from 3.30 down to the axis, over every column",
  "a loss of null": "example 3 is [12,null]: a pair of its tokens, a whole number from 1, and the mean loss of a token in it, above 0 and at most 3.30 written with two decimals, as the lesson writes a loss with two decimals and the edges between batches are drawn from 3.30 down to the axis, over every column",
  "a loss too large for a double": "example 3 is [12,null]: a pair of its tokens, a whole number from 1, and the mean loss of a token in it, above 0 and at most 3.30 written with two decimals, as the lesson writes a loss with two decimals and the edges between batches are drawn from 3.30 down to the axis, over every column",
  "an example of one number and another of text, refused at the earlier": "example 3 is [12]: a pair of its tokens, a whole number from 1, and the mean loss of a token in it, above 0 and at most 3.30 written with two decimals, as the lesson writes a loss with two decimals and the edges between batches are drawn from 3.30 down to the axis, over every column",
  "an example of one number among eleven, refused at the count first": "the list holds 11 examples: 10, as the title counts ten",
  "example 2 of 8 tokens, as many as example 1": "example 2 has 8 tokens at 2.95, after 8 tokens at 3.10: more tokens and a lower loss than the one before it, as the caption says that the examples come in the order of the loader, shortest first, and that the short ones are the high ones",
  "example 2 of 7 tokens, fewer than example 1": "example 2 has 7 tokens at 2.95, after 8 tokens at 3.10: more tokens and a lower loss than the one before it, as the caption says that the examples come in the order of the loader, shortest first, and that the short ones are the high ones",
  "example 2 at 3.10, as high as example 1": "example 2 has 10 tokens at 3.10, after 8 tokens at 3.10: more tokens and a lower loss than the one before it, as the caption says that the examples come in the order of the loader, shortest first, and that the short ones are the high ones",
  "example 2 at 3.20, higher than example 1": "example 2 has 10 tokens at 3.20, after 8 tokens at 3.10: more tokens and a lower loss than the one before it, as the caption says that the examples come in the order of the loader, shortest first, and that the short ones are the high ones",
  "example 10 of 150 tokens, fewer than example 9": "example 10 has 150 tokens at 1.85, after 160 tokens at 1.90: more tokens and a lower loss than the one before it, as the caption says that the examples come in the order of the loader, shortest first, and that the short ones are the high ones",
  "examples 5 and 6 swapped": "example 6 has 24 tokens at 2.50, after 40 tokens at 2.30: more tokens and a lower loss than the one before it, as the caption says that the examples come in the order of the loader, shortest first, and that the short ones are the high ones",
  "the examples in the reverse order, longest first": "example 2 has 160 tokens at 1.90, after 220 tokens at 1.85: more tokens and a lower loss than the one before it, as the caption says that the examples come in the order of the loader, shortest first, and that the short ones are the high ones",
  "the short examples at the low losses": "example 2 has 10 tokens at 1.90, after 8 tokens at 1.85: more tokens and a lower loss than the one before it, as the caption says that the examples come in the order of the loader, shortest first, and that the short ones are the high ones",
  "example 3 of fewer tokens than example 2 and example 7 of text, refused at the odd example first": "example 7 is \"64 2.10\": a pair of its tokens, a whole number from 1, and the mean loss of a token in it, above 0 and at most 3.30 written with two decimals, as the lesson writes a loss with two decimals and the edges between batches are drawn from 3.30 down to the axis, over every column",
  "a last example of 251 tokens, 681 in all, the name ending at 872.1 px": "the 681 tokens make the plot 681 px wide, and the name of what shipped, 8 px right of it, would end at 872.1 px: within 872, 28 px from the right edge, as the figure starts 28 px from the left",
  "a last example of 400 tokens": "the 830 tokens make the plot 830 px wide, and the name of what shipped, 8 px right of it, would end at 1021.1 px: within 872, 28 px from the right edge, as the figure starts 28 px from the left",
  "a last example of 700 tokens after nine short ones, refused at the width before what shipped": "the 826 tokens make the plot 826 px wide, and the name of what shipped, 8 px right of it, would end at 1017.1 px: within 872, 28 px from the right edge, as the figure starts 28 px from the left",
  "a narrow last batch at a low loss, what shipped 2.3077 under the mean loss of a token, 2.4594": "in batches of 4 what shipped is 2.3077 and the mean loss of a token 2.4594: what shipped higher, as its line then stays above the line of the rule on every step, and the name above the one keeps apart from the name under the other",
  "a last batch of 133 tokens at 2.44 and 2.43, what shipped 2.7881 under the mean loss of a token, 2.7882": "in batches of 4 what shipped is 2.7881 and the mean loss of a token 2.7882: what shipped higher, as its line then stays above the line of the rule on every step, and the name above the one keeps apart from the name under the other",
  "a last batch of 133 tokens at 2.52 and 2.51, what shipped as high as the mean loss of a token, 2.8147": "in batches of 4 what shipped is 2.8147 and the mean loss of a token 2.8147: what shipped higher, as its line then stays above the line of the rule on every step, and the name above the one keeps apart from the name under the other",
  "the tickets with a last loss of 1.95: the one batch of 10 at 2.26495, kept as 2.2650, which reads 2.27": "the one batch of 10 has a mean loss of 2.2649532710280376, which is 2.26 with two decimals, but the four the trace keeps, 2.2650, read 2.27: the same, as the caption and the column write the loss of a batch with two decimals from those four",
  "a last batch of 133 tokens at 2.54 and 2.53, a mean loss of 2.53496, kept as 2.5350": "batch 3 of 4 has a mean loss of 2.5349624060150373, which is 2.53 with two decimals, but the four the trace keeps, 2.5350, read 2.54: the same, as the caption and the column write the loss of a batch with two decimals from those four",
  "a last batch of 133 tokens at 2.56 and 2.55, a mean loss of 2.55496, kept as 2.5550": "batch 3 of 4 has a mean loss of 2.5549624060150378, which is 2.55 with two decimals, but the four the trace keeps, 2.5550, read 2.56: the same, as the caption and the column write the loss of a batch with two decimals from those four",
  "the functions with a second loss of 2.81, batch 1 of 4 at 2.765 exactly, halfway between two hundredths": "batch 1 of 4 has 70 tokens at a summed loss of 190.05, a mean of exactly 2.715, halfway between 2.71 and 2.72: not halfway, as its column and the caption write it with two decimals, where the two roundings of the figure could part",
  "a fourth example of 18 tokens, batch 1 of 4 at 2.81125 exactly, halfway between two ten-thousandths": "batch 1 of 4 has 48 tokens at a summed loss of 137.70, a mean of exactly 2.86875, halfway between 2.8687 and 2.8688: not halfway, as the trace keeps it with four decimals, where the two roundings of the figure could part",
  "a fifth loss of 2.40, batch 2 of 4 halfway between two hundredths": "batch 2 of 4 has 224 tokens at a summed loss of 476.00, a mean of exactly 2.125, halfway between 2.12 and 2.13: not halfway, as its column and the caption write it with two decimals, where the two roundings of the figure could part",
  "a fifth loss of 2.68, batch 2 of 4 halfway between two hundredths": "batch 2 of 4 has 224 tokens at a summed loss of 482.72, a mean of exactly 2.155, halfway between 2.15 and 2.16: not halfway, as its column and the caption write it with two decimals, where the two roundings of the figure could part",
  "the tickets with a last loss of 1.61, batch 3 of 4 halfway between two hundredths": "batch 3 of 4 has 260 tokens at a summed loss of 461.50, a mean of exactly 1.775, halfway between 1.77 and 1.78: not halfway, as its column and the caption write it with two decimals, where the two roundings of the figure could part",
  "a ninth example of 132 tokens, batch 3 of 4 halfway between two ten-thousandths": "batch 3 of 4 has 352 tokens at a summed loss of 657.80, a mean of exactly 1.86875, halfway between 1.8687 and 1.8688: not halfway, as the trace keeps it with four decimals, where the two roundings of the figure could part",
  "an eighth example of 66 tokens, the one batch of 10 halfway between two hundredths": "the one batch of 10 has 620 tokens at a summed loss of 1261.70, a mean of exactly 2.035, halfway between 2.03 and 2.04: not halfway, as its column and the caption write it with two decimals, where the two roundings of the figure could part",
  "a first loss of 3.23, the one batch of 10 at 2.03498, kept as 2.0350": "the one batch of 10 has a mean loss of 2.0349846153846154, which is 2.03 with two decimals, but the four the trace keeps, 2.0350, read 2.04: the same, as the caption and the column write the loss of a batch with two decimals from those four",
  "a last example of 210 tokens, the mean loss of a token halfway between two ten-thousandths": "the one batch of 10 has 640 tokens at a summed loss of 1303.20, a mean of exactly 2.03625, halfway between 2.0362 and 2.0363: not halfway, as the trace keeps it with four decimals, where the two roundings of the figure could part",
  "the tickets with ticket 8 of 86 tokens, the mean loss of a token at 2.25375 exactly": "the one batch of 10 has 640 tokens at a summed loss of 1442.40, a mean of exactly 2.25375, halfway between 2.2537 and 2.2538: not halfway, as the trace keeps it with four decimals, where the two roundings of the figure could part",
  "the tickets with ticket 6 of 55 tokens and ticket 9 at 1.99, the mean loss of a token at 2.25125 exactly": "the one batch of 10 has 640 tokens at a summed loss of 1440.80, a mean of exactly 2.25125, halfway between 2.2512 and 2.2513: not halfway, as the trace keeps it with four decimals, where the two roundings of the figure could part",
  "the functions with function 6 at 2.17 and function 8 at 1.86, the mean loss of a token halfway": "the one batch of 10 has 656 tokens at a summed loss of 1243.94, a mean of exactly 1.89625, halfway between 1.8962 and 1.8963: not halfway, as the trace keeps it with four decimals, where the two roundings of the figure could part",
  "the tickets with ticket 1 of 5 tokens and ticket 7 of 67, what shipped in batches of 4 halfway between two ten-thousandths": "in batches of 4 what shipped is exactly 2.35625, the mean of the three batch means, halfway between 2.3562 and 2.3563: not halfway, as the table and the caption write it with four decimals, where the two roundings of the figure could part",
  "the functions with function 8 at 1.91 and function 10 of 248 tokens, what shipped in batches of 4 halfway, its batches of 70, 216 and 378 tokens": "in batches of 4 what shipped is exactly 2.14625, the mean of the three batch means, halfway between 2.1462 and 2.1463: not halfway, as the table and the caption write it with four decimals, where the two roundings of the figure could part",
  "a fifth example of 22 tokens at 2.55 and a seventh of 58 tokens at 2.05, batch 2 of 4 halfway between two hundredths, from losses that are no whole hundredths as doubles": "batch 2 of 4 has 216 tokens at a summed loss of 459.00, a mean of exactly 2.125, halfway between 2.12 and 2.13: not halfway, as its column and the caption write it with two decimals, where the two roundings of the figure could part",
  "examples of 8 to 146 tokens whose mean loss of a token is halfway, which in batches of 4 rounds the other way": "the one batch of 10 has 632 tokens at a summed loss of 891.91, a mean of exactly 1.41125, halfway between 1.4112 and 1.4113: not halfway, as the trace keeps it with four decimals, where the two roundings of the figure could part",
  "a last example of 210 tokens and a first of 0, refused at the odd example first": "example 1 is [0,3.1]: a pair of its tokens, a whole number from 1, and the mean loss of a token in it, above 0 and at most 3.30 written with two decimals, as the lesson writes a loss with two decimals and the edges between batches are drawn from 3.30 down to the axis, over every column",
  "a narrow last batch at a low loss whose mean is also halfway, refused at the halfway mean before what shipped": "batch 3 of 4 has 40 tokens at a summed loss of 39.79, a mean of exactly 0.99475, halfway between 0.9947 and 0.9948: not halfway, as the trace keeps it with four decimals, where the two roundings of the figure could part",
  "every loss 1.40 lower, the last batch's loss 0.7 px above the axis": "the loss of batch 3 of 4, 0.47 stands 0.7 px from the axis under it: at least 1 px inside its column, as the loss of each batch is written inside the column of the batch",
  "a first batch of 29 tokens, its loss 0.9 px from its right side": "the loss of batch 1 of 4, 2.88 stands 0.9 px from the right side of its column: at least 1 px inside its column, as the loss of each batch is written inside the column of the batch",
  "a last batch of 29 tokens, its loss 0.9 px from its left side": "the loss of batch 3 of 4, 1.87 stands 0.9 px from the left side of its column: at least 1 px inside its column, as the loss of each batch is written inside the column of the batch",
  "a last batch of 30 tokens, standing inside its column, whose first two batches' tokens meet": "the tokens of batch 1 of 4, 30, and the tokens of batch 2 of 4, 46, come within 1 px of each other under the axis: apart, as each names the batch above it",
  "ten examples of 1 to 10 tokens": "the loss of batch 1 of 4, 2.85 stands -7.6 px from the left side of its column: at least 1 px inside its column, as the loss of each batch is written inside the column of the batch",
  "batches of 30 and 85 tokens, their tokens written 0.8 px apart": "the tokens of batch 1 of 4, 30, and the tokens of batch 2 of 4, 85, come within 1 px of each other under the axis: apart, as each names the batch above it",
  "batches of 30 and 77 tokens, their tokens written over each other": "the tokens of batch 1 of 4, 30, and the tokens of batch 2 of 4, 77, come within 1 px of each other under the axis: apart, as each names the batch above it",
  "batches of 70 and 45 tokens, the second and third, their tokens written 0.8 px apart": "the tokens of batch 2 of 4, 70, and the tokens of batch 3 of 4, 45, come within 1 px of each other under the axis: apart, as each names the batch above it",
  "batches of 70 and 45 tokens, the second and third, at the lesson's losses, refused at what shipped first": "in batches of 4 what shipped is 2.3287 and the mean loss of a token 2.3420: what shipped higher, as its line then stays above the line of the rule on every step, and the name above the one keeps apart from the name under the other",
  "the first four losses at 2.90, 2.80, 2.70 and 2.60, the line of what shipped 0.2 px from a loss": "the line of what shipped, at 2.2428 comes within 1 px of the loss of batch 1 of 4, 2.72: clear of it, as a line through a number would strike it out",
  "a last loss of 1.35, the line of the rule 0.8 px from the loss of batch 2": "the line of the rule, at 1.8642 comes within 1 px of the loss of batch 2 of 4, 2.14: clear of it, as a line through a number would strike it out",
  "the functions with a last loss of 1.32, the line of the rule 0.9 px from a loss": "the line of the rule, at 1.8009 comes within 1 px of the loss of batch 2 of 4, 2.07: clear of it, as a line through a number would strike it out",
};
const KEYS = [
  ['fields', /^the input holds exactly /],
  ['sizes', /^the batch sizes are /],
  ['examples', /^(the examples are |the list holds \d+ examples?: )/],
  ['example', /^example \d+ is /],
  ['order', /^example \d+ has \d+ tokens at [\d.]+, after /],
  ['width', /^the \d+ tokens make the plot \d+ px wide, /],
  ['halfway', /^((the one batch of 10|batch \d of 4) has \d+ tokens at a summed loss of [\d.]+, a mean of exactly |in batches of 4 what shipped is exactly )/],
  ['shipped', /^in batches of 4 what shipped is \d/],
  ['written', /^(the one batch of 10|batch \d of 4) has a mean loss of /],
  ['inside', /^the loss of (the one batch of 10|batch \d of 4), [\d.]+ stands -?[\d.]+ px from the (left side of its column|right side of its column|axis under it): /],
  ['tokens', /^the tokens of batch \d of 4, \d+, and the tokens of batch \d of 4, \d+, come within 1 px of each other under the axis: /],
  ['lines', /^the line of (what shipped|the rule), at [\d.]+ comes within 1 px of the loss of (the one batch of 10|batch \d of 4), [\d.]+: /],
];
const keyOf = (message) => {
  const keys = KEYS.filter(([, pattern]) => pattern.test(message)).map(([key]) => key);
  assert.equal(keys.length, 1, `one limit names "${message}"`);
  return keys[0];
};

test('the further inputs are drawn only within the limits: each input at an edge is drawn, or refused with its reason', () => {
  assert.deepEqual(KEYS.map(([key]) => key), ['fields', 'sizes', 'examples', 'example', 'order', 'width', 'halfway', 'shipped', 'written', 'inside', 'tokens', 'lines']);
  assert.equal(PREFIX, 'these examples cannot be drawn truthfully: ');
  assert.deepEqual(FIELDS, ['sizes', 'examples']);
  assert.deepEqual([LIMIT_CASES.length, new Set(LIMIT_CASES.map(({ name }) => name)).size], [119, 119]);
  const refused = {};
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
    refused[entry.name] = reason;
  }
  assert.deepEqual(refused, REFUSALS);
  assert.equal(drawn.length, 18, 'Eighteen inputs at an edge are drawn');
  assert.deepEqual(new Set(Object.values(refused).map(keyOf)), new Set(KEYS.map(([key]) => key)), 'every limit refuses an input first');
  for (const replay of drawn) {
    for (let t = 0; t <= replay.timeline.duration + 1e-9; t += 0.25) {
      const paced = sceneHolds(replay, t);
      textsHold(replay, t, paced);
      rectsHold(replay, t, paced);
    }
    keepsApart(replay, replay.label, [...stepEnds(replay), replay.timeline.duration]);
  }
  // Where the two languages part, the limits refuse the input in both, or both draw it alike: JSON's 8.0 and 4.0 are the
  // whole numbers 8 and 4 in JavaScript, true is no number in it, and a whole number too large for a double is Infinity.
  const byName = Object.fromEntries(LIMIT_CASES.map((entry) => [entry.name, inputOf(entry)]));
  assert.deepEqual(buildTrace(byName['batch sizes of 1.0, 4.0 and 10.0, written with decimals']), expected, 'batch sizes written with decimals are the lesson\'s own');
  assert.deepEqual(buildTrace(byName['an example of 8.0 tokens, a whole number written with a decimal']), expected, 'and so is an example of 8.0 tokens');
  // The plot is 1 px a token from 76 px, and the name of what shipped, 17 characters, 107.1 px, starts 8 px right of it:
  // it ends at 871.1 for 680 tokens and at 872.1 for 681. A loss, 4 characters, is 25.2 px wide, centered in its column:
  // a first column of 30 tokens, 1 px inside the seam on its right, leaves it 1.4 px on that side, and one of 29, 0.9. It
  // stands 30 px under the top of its column and reaches 2.31 px under its baseline, so a loss of L stands 70 L - 32.31
  // px above the axis: 1.29 px for 0.48, and 0.59 px for 0.47. The tokens of two batches of 30 and 86, 9 characters
  // each, stand 1.3 px apart, and of 30 and 85, 0.8.
  assert.deepEqual([COUNT, HIGHEST, CHAR, ASCENT, DESCENT, GAP, RIGHT, LEFT, PLOT_X], [10, 3.3, 6.3, 8.19, 2.31, 1, 872, 28, 76]);
  assert.deepEqual([micro(xOf(680) + 8 + 17 * CHAR), micro(xOf(681) + 8 + 17 * CHAR)], [871.1, 872.1]);
  assert.deepEqual([micro(xOf(30) - 1 - (xOf(15) + 2 * CHAR)), micro(xOf(29) - 1 - (xOf(14.5) + 2 * CHAR))], [1.4, 0.9]);
  assert.deepEqual([micro(PLOT_BOTTOM - (yOf(0.48) + 30 + DESCENT)), micro(PLOT_BOTTOM - (yOf(0.47) + 30 + DESCENT))], [1.29, 0.59]);
  assert.deepEqual([micro((xOf(30 + 43) - 4.5 * CHAR) - (xOf(15) + 4.5 * CHAR)), micro((xOf(30 + 42.5) - 4.5 * CHAR) - (xOf(15) + 4.5 * CHAR))], [1.3, 0.8]);
  const picture = pictureOf(lessonReplay.trace);
  assert.deepEqual([picture.columns.length, picture.lines.length], [4, 2], 'the three batches of 4 and the one batch of 10, and the two lines');
  assert.ok(picture.columns.every((column) => apart(column.loss, column.tokens) > 0) && micro(textBox('2.88', 0, 0, 'center').right) === 12.6);
});

// The sweep of the count tests, the same in both suites: the lesson's ten examples with the tokens of the last from 161
// to 300; with its loss from 0.01 to 1.89 in hundredths; with the first four losses stepping down to 2.50 by every
// hundredth from 0.01 to 0.25; with the tokens of examples 1 to 7 at 6 to 12 and of example 8 from 13 to 159; with the
// tokens of examples 1 to 3 at 5, 6 and 8 and of example 4 from 9 to 23; with every loss lowered by each hundredth from
// 0.00 to 1.85; eight examples of 30 to 37 tokens at 3.00 down to 2.93 and two of 66 and 67 tokens at a loss from 1.00 to
// 2.92 and a hundredth under it; and the support assistant's tickets with the tokens of ticket 8 from 71 to 109.
const SWEEP_EXAMPLES = [[8, 3.1], [10, 2.95], [12, 2.9], [16, 2.7], [24, 2.5], [40, 2.3], [64, 2.1], [96, 2.0], [160, 1.9], [220, 1.85]];
const SWEEP_TICKETS = [[20, 3.2], [26, 3.05], [33, 2.85], [40, 2.7], [48, 2.5], [57, 2.35], [70, 2.25], [88, 2.1], [110, 2.0], [150, 1.9]];
const sweepInput = (examples) => ({ sizes: [1, 4, 10], examples: examples.map((example) => [...example]) });
const sweepWith = (examples, change) => examples.map((example, place) => change(example, place));
const hundredths = (value) => Math.round(value * 100) / 100;
const SWEEP = [];
for (let tokens = 161; tokens <= 300; tokens += 1) {
  SWEEP.push(['lasts', `a last example of ${tokens} tokens`, sweepInput(sweepWith(SWEEP_EXAMPLES, ([count, loss], place) => [place === 9 ? tokens : count, loss]))]);
}
for (let loss = 1; loss <= 189; loss += 1) {
  SWEEP.push(['losses', `a last loss of ${(loss / 100).toFixed(2)}`, sweepInput(sweepWith(SWEEP_EXAMPLES, ([count, was], place) => [count, place === 9 ? loss / 100 : was]))]);
}
for (let step = 1; step <= 25; step += 1) {
  SWEEP.push(['steps', `the first four losses ${step / 100} apart, down to 2.50`, sweepInput(sweepWith(SWEEP_EXAMPLES, ([count, loss], place) => [count, place < 4 ? hundredths(2.5 + (4 - place) * step / 100) : loss]))]);
}
for (let tokens = 13; tokens <= 159; tokens += 1) {
  SWEEP.push(['eighths', `examples of 6 to 12 tokens and an eighth of ${tokens}`, sweepInput(sweepWith(SWEEP_EXAMPLES, ([count, loss], place) => [place < 7 ? 6 + place : (place === 7 ? tokens : count), loss]))]);
}
for (let tokens = 9; tokens <= 23; tokens += 1) {
  SWEEP.push(['fourths', `examples of 5, 6 and 8 tokens and a fourth of ${tokens}`, sweepInput(sweepWith(SWEEP_EXAMPLES, ([count, loss], place) => [place < 3 ? [5, 6, 8][place] : (place === 3 ? tokens : count), loss]))]);
}
for (let lower = 0; lower <= 185; lower += 1) {
  SWEEP.push(['levels', `every loss ${(lower / 100).toFixed(2)} lower`, sweepInput(sweepWith(SWEEP_EXAMPLES, ([count, loss]) => [count, hundredths(loss - lower / 100)]))]);
}
for (let loss = 100; loss <= 292; loss += 1) {
  const examples = Array.from({ length: 8 }, (_, place) => [30 + place, hundredths(3 - place / 100)]).concat([[66, loss / 100], [67, hundredths(loss / 100 - 0.01)]]);
  SWEEP.push(['narrows', `a last batch of 66 and 67 tokens at ${(loss / 100).toFixed(2)}`, sweepInput(examples)]);
}
for (let tokens = 71; tokens <= 109; tokens += 1) {
  SWEEP.push(['tickets', `the tickets with ticket 8 of ${tokens} tokens`, sweepInput(sweepWith(SWEEP_TICKETS, ([count, loss], place) => [place === 7 ? tokens : count, loss]))]);
}
// The lesson's examples with the tokens of the last from 161 to 300, and its loss from 0.01 to 1.89; the first four
// losses stepping down to 2.50 by 0.01 to 0.25; the tokens of example 8 from 13 to 159 after examples of 6 to 12; the
// tokens of example 4 from 9 to 23 after examples of 5, 6 and 8; every loss lowered by 0.00 to 1.85; a last batch of 66
// and 67 tokens at 1.00 to 2.92; and the tickets with the tokens of ticket 8 from 71 to 109: the model draws exactly
// those every condition holds of, worked out here, and refuses every other. Every caption is read at 60 characters a
// second at most, and the picture keeps every text on the canvas and apart where it rests.
test('the further inputs: every set of examples the limits allow is drawn at a reading pace and fits the canvas, and every other is refused', () => {
  const KINDS_SWEPT = ['lasts', 'losses', 'steps', 'eighths', 'fourths', 'levels', 'narrows', 'tickets'];
  const swept = Object.fromEntries(KINDS_SWEPT.map((kind) => [kind, 0]));
  const allowed = Object.fromEntries(KINDS_SWEPT.map((kind) => [kind, 0]));
  const longest = { spread: 0, practice: 0 };
  let fastest = 0;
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
    linesUnderTheTable(workedOut(input)).forEach((text, index) => { const name = index === 0 ? 'spread' : 'practice'; longest[name] = Math.max(longest[name], text.length); });
    keepsApart(replay, what, [...stepEnds(replay), replay.timeline.duration]);
  }
  assert.deepEqual(swept, { lasts: 140, losses: 189, steps: 25, eighths: 147, fourths: 15, levels: 186, narrows: 193, tickets: 39 });
  assert.deepEqual(allowed, { lasts: 89, losses: 128, steps: 10, eighths: 104, fourths: 13, levels: 140, narrows: 19, tickets: 38 }, 'the counts allowed');
  assert.deepEqual(longest, { spread: 85, practice: 95 }, 'the longest lines under the table in the sweep');
  assert.ok(fastest <= 60, `the fastest caption is read at ${fastest.toFixed(2)} characters a second`);
});
