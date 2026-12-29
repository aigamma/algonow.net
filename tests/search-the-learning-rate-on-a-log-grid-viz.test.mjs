// The lesson animation must replay the real functions: its trace is compared
// with the fixture the Python suite derives from solution.py and the practice
// files, its timeline must be a reading pace, and its scenes must stay
// consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, lossAfter, equalSteps, equalFactors, tried, drawn as drawnRates, powersIn, powerOf, nine, several, power, shown, lowest, xOfRate, yOfLoss, X_NOTE, CHART, W, H, STEP_MS, COME, GLIDE }
  from '../scenarios/search-the-learning-rate-on-a-log-grid/visuals/logGridModel.js';
import { DROP, CLOSE_IN, RING_CLOSE, RING_HOLD, RING_FADE } from '../src/viz/lessonMotion.js';
import { near as within, frame } from './helpers/lesson-motion.mjs';

const from = (relative) => new URL(`../scenarios/search-the-learning-rate-on-a-log-grid/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(from('sweep.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(from('expected-trace.json'), 'utf8'));
const output = fs.readFileSync(from('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(from('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const endOf = (kind) => beatOf(kind).start + beatOf(kind).duration - 0.01;
const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', TRACK = '#33405c', GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
function seeded(seed) {
  let state = seed;
  return () => { state = (state * 1103515245 + 12345) % 2147483648; return (Math.floor(state / 65536) % 10000 + 0.5) / 10000; };
}
// A context that writes down what is drawn: texts and filled boxes, and apart from them the boxes that clear the canvas.
function recorder() {
  const calls = new Set();
  const written = [], rects = [], clears = [];
  const state = { globalAlpha: 1 };
  const ctx = new Proxy({}, {
    get: (target, name) => (name === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(name));
      if (name === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle, alpha: state.globalAlpha, align: state.textAlign, font: state.font, base: state.textBaseline });
      if (name === 'fillRect' && args[2] === W && args[3] === H) clears.push([args[0], args[1], state.fillStyle, state.globalAlpha, written.length + rects.length]);
      if (name === 'fillRect' && !(args[2] === W && args[3] === H)) rects.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.fillStyle });
      return undefined;
    }),
    set: (target, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written, rects, clears };
}
// The scene without its motion: every part as the fields of the scene give it, as a reader who has turned motion off
// sees it at every moment, and as every step ends.
const resting = (seconds, of = scene) => ({ ...of(seconds), motion: undefined });
const drawn = (seconds, of = scene) => { const out = recorder(); drawScene(out.ctx, resting(seconds, of)); return out; };
// Places in the picture, worked out here. The axis of the rates runs from 130 to 850, 144 for every power of ten,
// so the six powers from 0.00001 to 1 stand at 130, 274, 418, 562, 706 and 850. A loss of 0.1 stands at 270, and
// every power of ten is 54 higher, up to the top of the chart at 78, where every higher loss stands. The rates of
// the sweep that shipped lie at 130, 749, 793, 818, 836 and 850.
const xOf = (rate) => Math.round(130 + (Math.log10(rate) + 5) * 144);
const yOf = (loss) => Math.round(Math.max(78, Math.min(270, 270 - (Math.log10(Math.max(loss, 0.1)) + 1) * 54)));
const SHIPPED_X = [130, 749, 793, 818, 836, 850], RULE_X = [130, 274, 418, 562, 706, 850];
const SHIPPED_Y = [125, 78, 78, 78, 78, 78], RULE_Y = [125, 133, 211, 242, 78, 78];
const squaresOf = (picture, side, color) => picture.rects.filter((rect) => rect.w === side && rect.h === side && rect.color === color && rect.y < 430).map((rect) => [rect.x, rect.y]);
// The squares of a sweep that are there when some of its trials have come: one on the chart and one in its row for each.
const onChart = (xs, ys, seen, side) => xs.slice(0, seen).map((x, place) => [x - (side - 1) / 2, ys[place] - (side - 1) / 2]);
const inRow = (xs, seen, y) => xs.slice(0, seen).map((x) => [x - 4, y - 4]);
const dotsOf = (picture) => picture.rects.filter((rect) => rect.w === 3 && rect.h === 3 && rect.y < 430).map((rect) => [rect.x, rect.y, rect.color]);
const wantedDots = (seen) => expected.curve.slice(0, seen).map(([rate, loss], place) => [130 + 18 * place - 1, yOf(loss) - 1, DIM]);
const marksOf = (picture) => picture.rects.filter((rect) => rect.w === 3 && rect.h === 9).map((rect) => [rect.x, rect.y, rect.color]);
const wantedMarks = expected.practice.answer.rates.map((rate) => [xOf(rate) - 1, 340, AMBER]);
const textsAt = (picture, y) => picture.written.filter((entry) => entry.y === y).map((entry) => [entry.text, entry.x, entry.color, entry.align]);
const results = (picture) => picture.written.filter((entry) => entry.y > 376 && entry.y < 430);
const rowNames = (picture) => picture.written.filter((entry) => entry.x === 28 && entry.y > 300 && entry.y < 350).map((entry) => [entry.text, entry.y, entry.color]);
const TICKS = [['1e-05', 130, DIM, 'center'], ['1e-04', 274, DIM, 'center'], ['1e-03', 418, DIM, 'center'], ['1e-02', 562, DIM, 'center'], ['1e-01', 706, DIM, 'center'], ['1e+00', 850, DIM, 'center']];
const FRAME = [[130, 274, 721, 1, TRACK], [130, 274, 1, 5, TRACK], [274, 274, 1, 5, TRACK], [418, 274, 1, 5, TRACK], [562, 274, 1, 5, TRACK], [706, 274, 1, 5, TRACK], [850, 274, 1, 5, TRACK], [130, 124, 721, 1, TRACK]];
const frameOf = (picture) => picture.rects.filter((rect) => rect.color === TRACK).map((rect) => [rect.x, rect.y, rect.w, rect.h, rect.color]);
const SHIPPED_LINE = 'as shipped: 5 of 6 trials above the start, and the best loss is 48.54, at 1e-05';
const RULE_LINE = 'with the rule: 2 of 6 trials above the start, and the best loss is 0.33, at 1e-02';
const PRACTICE_LINE = 'practice: in the 5 powers of ten, 3 3 6 3 5 with the power drawn, and 0 0 0 0 20 as shipped';
const PRACTICE = [['practice: rates drawn at random, with the same chance for every power of ten', 28, AMBER, 'left']];
// The two ends of a text at 0.6 em a character and a width of 1.1, as the audit of the figure text measures it.
const wideOf = (entry) => entry.text.length * 6.3 * 1.1 * (entry.y === 30 ? 13 / 10.5 : 1);
const rightOf = (entry) => (entry.align === 'center' ? entry.x + wideOf(entry) / 2 : (entry.align === 'right' ? entry.x : entry.x + wideOf(entry)));
const leftOf = (entry) => (entry.align === 'center' ? entry.x - wideOf(entry) / 2 : (entry.align === 'right' ? entry.x - wideOf(entry) : entry.x));
const other = (changed) => { const given = { ...data, ...changed }; const traced = buildTrace(given); const line = buildTimeline(traced); return { given, traced, line, words: line.beats.map((beat) => beat.caption).join(' '), of: (seconds) => sceneAt(line, traced, given, seconds) }; };
const close = (one, two) => Math.abs(one - two) <= 1e-9 * Math.max(1, Math.abs(one), Math.abs(two));

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual([trace.low, trace.high, trace.steps, trace.start, trace.shipped, trace.rule, trace.curve.length, trace.curve[0], trace.curve[26], trace.curve[27], trace.curve[40], lowest(trace.curve), trace.practice.numbers.length,
    trace.practice.shipped.counts, trace.practice.shipped.best, trace.practice.answer.counts, trace.practice.answer.best, trace.practice.answer.rates.slice(0, 3)],
    [0.00001, 1, 20, 50.5, { rates: [0.00001, 0.200008, 0.400006, 0.600004, 0.800002, 1], losses: [48.5383106, 7.0769393e+52, 2.19695692e+65, 3.41325114e+72, 4.01881149e+77, 3.34485879e+81], best: { rate: 0.00001, loss: 48.5383106 }, above: 5 },
      { rates: [0.00001, 0.0001, 0.001, 0.01, 0.1, 1], losses: [48.5383106, 33.9465918, 1.21942925, 0.334485879, 7.39044147e+39, 3.34485879e+81], best: { rate: 0.01, loss: 0.334485879 }, above: 2 },
      41, [0.00001, 48.5383106], [0.0177827941, 0.246143531], [0.0237137371, 15318023.7], [1, 3.34485879e+81], [0.0177827941, 0.246143531], 20, [0, 0, 0, 0, 20], { rate: 0.124210162, loss: 1.01662298e+44 }, [3, 3, 6, 3, 5],
      { rate: 0.00857598612, loss: 0.354280594 }, [0.00857598612, 0.6316302, 0.000316879153]]);
  // The loss, against its closed form: each direction shrinks or grows by one factor at every step.
  const next = seeded(1531);
  for (let round = 0; round < 300; round += 1) {
    const rate = 10 ** (-6 + 4.5 * next()), steps = Math.floor(next() * 40), steep = 1 + Math.floor(next() * 200), shallow = 0.5 + next();
    const direct = (steep * (1 - rate * steep) ** (2 * steps) + shallow * (1 - rate * shallow) ** (2 * steps)) / 2;
    assert.ok(close(lossAfter(rate, steps, steep, shallow), direct), `round ${round}`);
  }
  assert.deepEqual([lossAfter(0, 20, 100, 1), lossAfter(0.01, 0, 100, 1), lossAfter(0.01, 1, 100, 1), lossAfter(0.5, 1, 100, 1), lossAfter(1, 2, 100, 1), nine(lossAfter(0.02, 20, 100, 1)), lossAfter(0.0201, 20, 100, 1) > 50.5, nine(lossAfter(0.3, 4, 1, 1))],
    [50.5, 50.5, 0.49005, 120050.125, 4802980050, 50.2228502, true, nine(0.7 ** 8)], 'no step leaves the loss at its start; at 0.02 the steep direction jumps from side to side and stays where it is, and above it every step makes things worse');
  // The two grids, and tried, on seeded ranges.
  for (let round = 0; round < 300; round += 1) {
    const where_ = `round ${round}`;
    const low = 10 ** (-7 + 6 * next()), high = low * 10 ** (0.2 + 6 * next()), count = 2 + Math.floor(next() * 10);
    const steps = equalSteps(low, high, count), factors = equalFactors(low, high, count);
    const factor = (high / low) ** (1 / (count - 1));
    assert.ok(steps.length === count && steps[0] === low && close(steps[count - 1], high) && steps.every((rate, place) => place === 0 || close(rate - steps[place - 1], (high - low) / (count - 1))), where_);
    assert.ok(factors.length === count && close(factors[0], low) && close(factors[count - 1], high) && factors.every((rate, place) => place === 0 || close(rate, factors[place - 1] * factor)), where_);
    const found = tried(factors, 20, 100, 1);
    const losses = factors.map((rate) => lossAfter(rate, 20, 100, 1));
    const least = Math.min(...losses);
    assert.deepEqual([found.losses, found.lowest, found.where, found.above], [losses, least, factors[losses.indexOf(least)], losses.filter((loss) => loss > 50.5).length], where_);
    const numbers = Array.from({ length: 5 }, () => next());
    assert.ok(drawnRates(low, high, numbers, 'shipped').every((rate, place) => close(rate, low + (high - low) * numbers[place])) && drawnRates(low, high, numbers, 'answer').every((rate, place) => close(rate, low * (high / low) ** numbers[place])), where_);
  }
  assert.deepEqual([equalSteps(2, 8, 4), equalSteps(0, 1, 3), equalSteps(5, 1, 3), equalSteps(1, 2, 2), equalSteps(1, 2, 0), equalFactors(1, 1000, 4), equalFactors(1, 100, 2), equalFactors(2, 8, 0), equalFactors(2, 32, 5).map(nine), equalFactors(100, 1, 3).map(nine),
    equalFactors(0.00001, 1, 11).map(power), tried([0], 5, 100, 1), tried([0.01, 0.01], 1, 100, 1).where, tried([0.5, 0], 3, 100, 1).above, tried([0.02], 20, 100, 1).above, tried([0.0201], 20, 100, 1).above, drawnRates(0.001, 0.1, [0, 1, 0.5], 'answer').map(nine),
    drawnRates(0.001, 0.1, [0, 1, 0.5], 'shipped').map(nine), drawnRates(1, 2, [], 'answer')],
    [[2, 4, 6, 8], [0, 0.5, 1], [5, 3, 1], [1, 2], [], [1, 10, 100, 1000], [1, 100], [], [2, 4, 8, 16, 32], [100, 10, 1], ['1e-05', '3e-05', '1e-04', '3e-04', '1e-03', '3e-03', '1e-02', '3e-02', '1e-01', '3e-01', '1e+00'],
      { losses: [50.5], lowest: 50.5, where: 0, above: 0 }, 0.01, 1, 0, 1, [0.001, 0.1, 0.01], [0.001, 0.1, 0.0505], []]);
  assert.throws(() => equalSteps(1, 2, 1), /division by zero/);
  assert.throws(() => equalFactors(1, 2, 1), /division by zero/);
  for (const [low, high] of [[0, 1], [-1, 1], [1, 0]]) assert.throws(() => equalFactors(low, high, 3), /math domain error/);
  assert.throws(() => tried([], 20, 100, 1), /no rate to try/);
  for (const changed of [{ trials: 1 }, { trials: 0 }, { low: 0 }, { numbers: [] }]) assert.throws(() => buildTrace({ ...data, ...changed }), /division by zero|no rate|math domain error/);
  // The words for numbers, against what Python writes with .0e and .2f, and the powers of ten of a range.
  assert.deepEqual([[0.00027, 1, 7.39e39, 0.2, 12345, 0.00096, 0.0177827941, 99.4, 0.5, 1e-7, 10].map(power), [48.5383106, 0.334485879, 999.99, 0.246143531, 50.5, 5.5, 1000, 7.39e39, 0].map(shown), several(1, 'trial', 'trials'), several(0, 'trial', 'trials'),
    nine(1 / 3), nine(7.0769393123e52), nine(0.1 + 0.2), [powersIn(0.00001, 1), powersIn(0.00002, 0.5), powersIn(0.1, 1), powersIn(1e-7, 10), powersIn(0.00001, 0.01), powersIn(0.00006, 1)],
    [0.00001, 0.000099, 0.0001, 0.05, 0.1, 0.999, 1].map((rate) => powerOf(rate, 0.00001, 5)), lowest([[1, 5], [2, 3], [3, 3], [4, 9]])],
    [['3e-04', '1e+00', '7e+39', '2e-01', '1e+04', '1e-03', '2e-02', '1e+02', '5e-01', '1e-07', '1e+01'], ['48.54', '0.33', '999.99', '0.25', '50.50', '5.50', '1e+03', '7e+39', '0.00'], '1 trial', '0 trials', 0.333333333, 7.07693931e+52, 0.3,
      [5, 5, 1, 8, 3, 5], [0, 0, 1, 3, 4, 4, 4], [2, 3]]);
  assert.deepEqual([xOfRate(0.00001, trace), xOfRate(1, trace), xOfRate(0.001, trace), trace.shipped.rates.map((rate) => xOfRate(rate, trace)), trace.shipped.losses.map(yOfLoss), trace.rule.losses.map(yOfLoss), yOfLoss(0.1), yOfLoss(0.001), yOfLoss(1), yOfLoss(100),
    yOfLoss(50.5), yOfLoss(360), yOfLoss(1e80), yOfLoss(0)],
    [130, 850, 418, SHIPPED_X, SHIPPED_Y, RULE_Y, 270, 270, 216, 108, 124, 78, 78, 270]);
  // Other inputs, on which the words fall another way.
  const two = other({ trials: 2 }), three = other({ trials: 3 }), noSteps = other({ steps: 0 }), oneStep = other({ steps: 1 }), calm = other({ high: 0.01 }), oneDecade = other({ low: 0.1 }), mild = other({ steep: 10 }), odd = other({ low: 0.00002, high: 0.5 }),
    wide = other({ low: 1e-7, high: 10 }), atHigh = other({ numbers: [1, 0, 0.5] }), lone = other({ numbers: [0.3] }), short = other({ low: 0.00002, high: 0.8 }), twentyOne = other({ trials: 21 });
  const end = (given) => drawn(999, given.of);
  const lines = (given) => results(end(given)).map((entry) => entry.text);
  const title = (given) => end(given).written[0].text;
  const bests = (given) => end(given).written.filter((entry) => (entry.color === RED || entry.color === GREEN) && entry.y < 300 && entry.x !== 28).map((entry) => [entry.text, entry.x, entry.y, entry.color, entry.align]);
  const named = (given, word) => end(given).written.filter((entry) => entry.text.includes(word)).map((entry) => [entry.text, entry.x, entry.y, entry.align]);
  assert.deepEqual([two.words.includes('Orbit tries 2 learning rates between 1e-05 and 1e+00 for 20 steps each.'), two.words.includes('As shipped the rates are equal steps apart: 1e-05, 1e+00. On an axis of powers of ten, 1 of the 2 lies in the last power of ten.'),
    two.line.beats[2].caption === '1 of the 2 trials ends above the loss at the start, and the best loss is 48.54, at 1e-05.', two.words.includes('Now 1 of the 2 trials ends above the loss at the start'), title(two), bests(two), lines(two).slice(0, 2),
    drawn(endOf('blown'), two.of).written.filter((entry) => entry.text === '48.54').map((entry) => entry.color), twentyOne.words.includes('19 of the 21 lie in the last power of ten.'),
    three.words.includes('1e-05, 5e-01, 1e+00. On an axis of powers of ten, 2 of the 3 lie in the last power of ten.'), three.words.includes('1e-05, 3e-03, 1e+00.'), three.words.includes('Now 1 of the 3 trials ends above the loss at the start, and the best loss is 0.44, at 3e-03.'),
    bests(three)],
    [true, true, true, true, '2 trials: as shipped the best loss is 48.54, at 1e-05; with the rule it is 48.54, at 1e-05', [['48.54', 130, 143, GREEN, 'center']],
      ['as shipped: 1 of 2 trials above the start, and the best loss is 48.54, at 1e-05', 'with the rule: 1 of 2 trials above the start, and the best loss is 48.54, at 1e-05'], [RED], true, true, true, true,
      [['48.54', 140, 141, RED, 'left'], ['0.44', xOf(0.00316227766), yOf(0.440515155) + 18, GREEN, 'center']]],
    'two trials are the two ends in both grids: the sweeps are the same, and the best of both has one name, red until the rule is told and then that of the rule; with three trials the rule has one in the middle of the powers; of twenty one rates that are equal steps apart, the second is under 0.1');
  assert.deepEqual([noSteps.words.includes('for 0 steps each'), noSteps.words.includes('0 of the 6 trials end above the loss at the start, and the best loss is 50.50, at 1e-05.'), noSteps.words.includes('Here the best trial of the rule is as low as the lowest point of the curve, 50.50.'),
    named(noSteps, 'blows'), named(noSteps, 'lowest'), dotsOf(end(noSteps)).every((dot) => dot[1] === 123), noSteps.traced.practice.answer.best.rate === noSteps.traced.practice.answer.rates[0], oneStep.words.includes('for 1 step each'), end(oneStep).written[1].text,
    oneStep.words.includes('Here the best trial of the rule is as low as the lowest point of the curve, 0.49.'), named(oneStep, 'lowest')],
    [true, true, true, [], [['50.50, the lowest', 138, 128, 'left']], true, true, true, 'the loss after 1 step at each learning rate, on axes of powers of ten; a loss above the chart stands at its top', true, [['0.49, the lowest', 570, 237, 'left']]],
    'with no step every loss is the loss at the start, nothing blows up, and of the equal rates of the practice the first is named; after one step the best trial is the lowest point of the curve');
  assert.deepEqual([calm.words.includes('between 1e-05 and 1e-02'), calm.words.includes('1e-05, 2e-03, 4e-03, 6e-03, 8e-03, 1e-02. On an axis of powers of ten, 5 of the 6 lie in the last power of ten.'),
    calm.words.includes('0 of the 6 trials end above the loss at the start, and the best loss is 0.33, at 1e-02.'), calm.words.includes('the 3 powers of ten get 5, 8, 7.'), named(calm, 'lowest'), named(calm, 'blows'), bests(calm), lines(calm)[2],
    textsAt(end(calm), 286).map((entry) => [entry[0], entry[1]])],
    [true, true, true, true, [['0.33, the lowest', 842, 246, 'right']], [], [['0.33', 850, 260, GREEN, 'center']], 'practice: in the 3 powers of ten, 5 8 7 with the power drawn, and 0 0 20 as shipped', [['1e-05', 130], ['1e-04', 370], ['1e-03', 610], ['1e-02', 850]]],
    'a range that ends at 0.01: no trial blows up, both sweeps have their best at the high end, and the name of the lowest point stands at its left, inside the chart');
  assert.deepEqual([oneDecade.words.includes('1e-01, 3e-01, 5e-01, 6e-01, 8e-01, 1e+00. On an axis of powers of ten, 6 of the 6 lie in the last power of ten.'),
    oneDecade.words.includes('6 of the 6 trials end above the loss at the start, and the best loss is 7e+39, at 1e-01.'), oneDecade.words.includes('the 1 power of ten gets 20.'), lines(oneDecade)[2], named(oneDecade, 'blows'), title(oneDecade),
    mild.words.includes('it starts at 5.50.'), mild.words.includes('4 of the 6 trials end above the loss at the start, and the best loss is 5.02, at 2e-01.'), mild.words.includes('Now 1 of the 6 trials ends above the loss at the start, and the best loss is 0.01, at 1e-01.'),
    named(mild, 'at the start'), odd.words.includes('2e-05, 1e-01, 2e-01, 3e-01, 4e-01, 5e-01.'), lines(odd)[2], textsAt(end(odd), 286).map((entry) => entry[0]), wide.words.includes('the 8 powers of ten get 1, 2, 3, 3, 3, 3, 2, 3.'),
    textsAt(end(wide), 286).map((entry) => [entry[0], entry[1]])],
    [true, true, true, 'practice: in the 1 power of ten, 20 with the power drawn, and 20 as shipped', [['the loss blows up', 120, 82, 'right']], '6 trials: as shipped the best loss is 7e+39, at 1e-01; with the rule it is 7e+39, at 1e-01', true, true, true,
      [['5.50 at the start', 136, 171, 'left']], true, 'practice: in the 5 powers of ten, 2 4 6 4 4 with the power drawn, and 0 0 0 3 17 as shipped', ['2e-05', '2e-04', '2e-03', '2e-02', '2e-01'], true,
      [['1e-07', 130], ['1e-06', 220], ['1e-05', 310], ['1e-04', 400], ['1e-03', 490], ['1e-02', 580], ['1e-01', 670], ['1e+00', 760], ['1e+01', 850]]],
    'a range of one power of ten in which every trial blows up; a loss that is less steep; a range that begins and ends between powers of ten; and a range of eight powers');
  assert.deepEqual([atHigh.traced.practice.answer.counts, atHigh.traced.practice.shipped.counts, atHigh.traced.practice.answer.rates, marksOf(end(atHigh)), atHigh.words.includes('Practice variation: 3 rates drawn at random.'),
    atHigh.words.includes('and 2 of 3 land in the last power of ten.'), lone.words.includes('Practice variation: 1 rate drawn at random.'), lone.traced.practice.answer.best.rate === lone.traced.practice.answer.rates[0]],
    [[1, 0, 1, 0, 1], [1, 0, 0, 0, 2], [1, 0.00001, 0.00316227766], [[849, 340, AMBER], [129, 340, AMBER], [489, 340, AMBER]], true, true, true, true],
    'a random number of one gives the high end, which is counted in the last power of ten, and a number of nothing the low end');
  assert.deepEqual([textsAt(end(short), 286).map((entry) => [entry[0], entry[1]]), frameOf(end(short)).filter((mark) => mark[2] === 1 && mark[3] === 5).length, textsAt(end(short), 286).every((entry) => entry[1] <= 850)],
    [[['2e-05', 130], ['2e-04', 286], ['2e-03', 443], ['2e-02', 599], ['2e-01', 756]], 5, true],
    'a range of four and a half powers of ten has five marks, the last of them before the high end, and none beyond it');
  for (const given of [two, three, noSteps, oneStep, calm, oneDecade, mild, odd, wide, atHigh, lone, short]) {
    assert.ok(end(given).written.every((entry) => rightOf(entry) <= W && leftOf(entry) >= 0), 'every text of every other input is inside the picture');
    for (const beat of given.line.beats) assert.ok(/^[A-Z0-9]/.test(beat.caption) && beat.caption.endsWith('.'), beat.caption);
  }
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['start', 'shipped', 'blown', 'rule', 'found', 'coarse', 'practice']);
  assert.deepEqual([timeline.markers, timeline.duration], [timeline.beats.map((beat) => beat.start), timeline.beats.reduce((sum, beat) => sum + beat.duration, 0)], 'a marker at the start of every beat, the first at zero, and no time after the last beat');
  assert.equal(timeline.markers[0], 0);
});

test('captions state the measured results, in the numbers the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['Before a long fine-tune, Orbit tries 6 learning rates between 1e-05 and 1e+00 for 20 steps each. The dots are the loss after those steps at every rate, on an axis of powers of ten: it starts at 50.50.',
    'As shipped the rates are equal steps apart: 1e-05, 2e-01, 4e-01, 6e-01, 8e-01, 1e+00. On an axis of powers of ten, 5 of the 6 lie in the last power of ten.',
    '5 of the 6 trials end above the loss at the start, and the best loss is 48.54, at 1e-05.',
    'With the rule the rates are equal steps apart in the power of ten: 1e-05, 1e-04, 1e-03, 1e-02, 1e-01, 1e+00. Each is the one before it times the same factor.',
    'Now 2 of the 6 trials end above the loss at the start, and the best loss is 0.33, at 1e-02.',
    'The grid is coarse: the lowest loss of the curve is 0.25, near 2e-02, between two trials. A second, finer sweep around the best rate would come closer.',
    'Practice variation: 20 rates drawn at random. As the file ships every rate has the same chance, and 20 of 20 land in the last power of ten. With the power drawn, the 5 powers of ten get 3, 3, 6, 3, 5.']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  const row = (name, texts) => `  ${name}${texts.map((text) => text.padStart(8)).join('')}\n`;
  for (const printed of ['6 trials of 20 steps each, for learning rates from 1e-05 to 1e+00; the loss starts at 50.50\n\n',
    'as shipped, the rates are equal steps apart\n  rate   1e-05   2e-01   4e-01   6e-01   8e-01   1e+00\n  loss   48.54   7e+52   2e+65   3e+72   4e+77   3e+81\n  5 of 6 trials end above the loss at the start, and the best is 48.54, at 1e-05\n',
    'with the rule, the rates are equal steps apart in the power of ten\n  rate   1e-05   1e-04   1e-03   1e-02   1e-01   1e+00\n  loss   48.54   33.95    1.22    0.33   7e+39   3e+81\n  2 of 6 trials end above the loss at the start, and the best is 0.33, at 1e-02\nOK\n',
    `${trace.shipped.rates.length} trials of ${trace.steps} steps each, for learning rates from ${power(trace.low)} to ${power(trace.high)}; the loss starts at ${shown(trace.start)}\n`,
    row('rate', trace.shipped.rates.map(power)) + row('loss', trace.shipped.losses.map(shown)) + `  ${trace.shipped.above} of 6 trials end above the loss at the start, and the best is ${shown(trace.shipped.best.loss)}, at ${power(trace.shipped.best.rate)}\n`,
    row('rate', trace.rule.rates.map(power)) + row('loss', trace.rule.losses.map(shown)) + `  ${trace.rule.above} of 6 trials end above the loss at the start, and the best is ${shown(trace.rule.best.loss)}, at ${power(trace.rule.best.rate)}\n`])
    assert.ok(output.includes(printed), printed);
  assert.equal(practiceOutput, '20 rates drawn at random between 1e-05 and 1e+00\nin the five powers of ten, from 1e-05 up: 3 3 6 3 5\nthe best loss is 0.35, at 8.6e-03\nOK\n');
  const answer = trace.practice.answer;
  assert.equal(practiceOutput, `${answer.rates.length} rates drawn at random between ${power(trace.low)} and ${power(trace.high)}\nin the five powers of ten, from ${power(trace.low)} up: ${answer.counts.join(' ')}\n`
    + `the best loss is ${shown(answer.best.loss)}, at ${answer.best.rate.toExponential(1).replace('e-', 'e-0')}\nOK\n`);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('the loss is drawn over an axis of powers of ten, and as shipped one trial stands at the far left and five in the last power of ten, at the top of the chart', () => {
  const early = drawn(0.1);
  assert.deepEqual([frameOf(early), early.rects.filter((rect) => rect.y < 430).length, early.written.filter((entry) => entry.y < 60).map((entry) => [entry.text, entry.x, entry.y, entry.color]), textsAt(early, 286),
    early.written.filter((entry) => entry.x === 124).map((entry) => [entry.text, entry.y, entry.color, entry.align]), textsAt(early, 119), rowNames(early), early.written.filter((entry) => entry.y > 350 && entry.y < 430).length],
    [FRAME, 8, [['6 trials: as shipped the best loss is 48.54, at 1e-05; with the rule it is 0.33, at 1e-02', 28, 30, INK],
      ['the loss after 20 steps at each learning rate, on axes of powers of ten; a loss above the chart stands at its top', 28, 50, DIM]], TICKS, [['0.1', 274, DIM, 'right'], ['1', 220, DIM, 'right'], ['10', 166, DIM, 'right'], ['100', 112, DIM, 'right']],
      [['50.50 at the start', 136, DIM, 'left']], [['as shipped', 312, DIM], ['with the rule', 330, DIM], ['practice', 348, DIM]], 0],
    'at first the axes are there: a mark and a name for each of six powers of ten, four losses at the left, and a line at the loss of the start');
  const some = drawn(1.4);
  assert.deepEqual([scene(1.4).dots, dotsOf(some), textsAt(some, 82)], [18, wantedDots(18), []], 'the dots of the loss come in from the low end');
  const start = drawn(endOf('start'));
  assert.deepEqual([dotsOf(start), dotsOf(start).filter((dot) => dot[1] === 77).length, dotsOf(start)[26], textsAt(start, 82), [scene(0.3).dots, scene(0.45).dots, scene(1.9).dots, scene(1.95).dots, scene(2.1).dots], textsAt(drawn(1.95), 82), textsAt(drawn(2.1), 82).length],
    [wantedDots(41), 14, [597, 248, DIM], [['the loss blows up', 606, DIM, 'right']], [0, 1, 26, 27, 30], [], 1],
    'forty one dots: flat near the start, down to the lowest at the twenty seventh, and the fourteen after it at the top of the chart, where a word says that the loss blows up; the word comes with the first of those dots, and not with the dot before it');
  const shippedSome = drawn(beatOf('shipped').start + 1.4);
  assert.deepEqual([scene(beatOf('shipped').start + 1.4).shippedTrials, squaresOf(shippedSome, 11, RED), squaresOf(shippedSome, 9, RED), rowNames(shippedSome)[0], rowNames(drawn(beatOf('shipped').start + 0.3))[0]],
    [3, onChart(SHIPPED_X, SHIPPED_Y, 3, 11), inRow(SHIPPED_X, 3, 308), ['as shipped', 312, RED], ['as shipped', 312, DIM]], 'the trials as shipped come one after another: a red square on the chart and one in the row under the axis, whose name turns red');
  const shipped = drawn(endOf('shipped'));
  assert.deepEqual([squaresOf(shipped, 11, RED), squaresOf(shipped, 9, RED), squaresOf(shipped, 9, RED).filter((square) => square[0] > 706).length, results(shipped).length,
    [scene(beatOf('shipped').start + 0.45).shippedTrials, scene(beatOf('shipped').start + 1.9).shippedTrials, scene(beatOf('shipped').start + 2.5).shippedTrials]],
    [[[125, 120], [744, 73], [788, 73], [813, 73], [831, 73], [845, 73]], [[126, 304], [745, 304], [789, 304], [814, 304], [832, 304], [846, 304]], 5, 0, [1, 4, 6]],
    'one red square at the far left, a little under the loss at the start, and five to the right of the mark of 0.1, at the top of the chart');
  const fading = results(drawn(beatOf('blown').start + 0.75));
  assert.deepEqual([fading.length, Math.round(fading[0].alpha * 100)], [1, 50], 'a result fades in: half there in the middle of its half second');
  const blown = drawn(endOf('blown'));
  assert.deepEqual([results(blown).map((entry) => [entry.text, entry.x, entry.y, entry.color]), blown.written.filter((entry) => entry.text === '48.54').map((entry) => [entry.x, entry.y, entry.color, entry.align]), X_NOTE, CHART],
    [[[SHIPPED_LINE, 28, 386, RED]], [[140, 141, RED, 'left']], 28, { left: 130, right: 850, top: 78, bottom: 270, floor: 0.1, perTen: 54, ticks: 286, shipped: 308, rule: 326, practice: 344, name: 124 }]);
  assert.deepEqual([RULE_X.map((x) => x - 130), [48.5383106, 33.9465918, 1.21942925, 0.334485879].map(yOf), SHIPPED_X.every((x, place) => x === xOf(expected.shipped.rates[place])), 270 - 3.5 * 54 > 78 && 270 - 3.6 * 54 < 78, 28 + 13 * 6.3 * 1.1 < 130 - 6,
    850 + 5 * 6.3 * 1.1 / 2 < W, 308 + 5 < 326 - 4, 326 + 5 < 344 - 4, 344 + 5 < 364 - 9, 274 + 5 < 286],
    [[0, 144, 288, 432, 576, 720], [125, 133, 211, 242], true, true, true, true, true, true, true, true],
    'a power of ten is 144 wide; the heights of four losses; a loss of more than about 360 stands at the top; the names of the rows end before the chart begins, the rows do not meet, and the marks of the axis end above the line of their names');
});

test('with the rule a trial stands at every mark of the axis, and the fourth lands low on the curve', () => {
  const ruleSome = drawn(beatOf('rule').start + 1.4);
  assert.deepEqual([scene(beatOf('rule').start + 1.4).ruleTrials, squaresOf(ruleSome, 7, GREEN), squaresOf(ruleSome, 9, GREEN), rowNames(ruleSome)[1], rowNames(drawn(beatOf('rule').start + 0.3))[1]],
    [3, onChart(RULE_X, RULE_Y, 3, 7), inRow(RULE_X, 3, 326), ['with the rule', 330, GREEN], ['with the rule', 330, DIM]]);
  const rule = drawn(endOf('rule'));
  assert.deepEqual([squaresOf(rule, 7, GREEN), squaresOf(rule, 9, GREEN), squaresOf(rule, 11, RED).length, results(rule).length, rule.written.filter((entry) => entry.text === '0.33').length],
    [[[127, 122], [271, 130], [415, 208], [559, 239], [703, 75], [847, 75]], [[126, 322], [270, 322], [414, 322], [558, 322], [702, 322], [846, 322]], 6, 1, 0],
    'six green squares, one at every mark: the first inside the red square at the far left, the fourth low on the curve, and the last two at the top');
  const found = drawn(endOf('found'));
  assert.deepEqual([results(found).map((entry) => [entry.text, entry.color]), found.written.filter((entry) => entry.text === '0.33').map((entry) => [entry.x, entry.y, entry.color, entry.align]), found.written.filter((entry) => entry.text === '48.54').length,
    Math.round(results(drawn(beatOf('found').start + 0.75))[1].alpha * 100), found.rects.filter((rect) => rect.w === 5).length],
    [[[SHIPPED_LINE, RED], [RULE_LINE, GREEN]], [[562, 260, GREEN, 'center']], 1, 50, 0], 'the best trial of the rule is named under its square: 0.33, where the best as shipped is 48.54');
  const coarse = drawn(endOf('coarse'));
  assert.deepEqual([coarse.rects.filter((rect) => rect.w === 5 && rect.h === 5).map((rect) => [rect.x, rect.y, rect.color]), coarse.written.filter((entry) => entry.text.includes('lowest')).map((entry) => [entry.text, entry.x, entry.y, entry.color, entry.align]),
    drawn(beatOf('coarse').start + 0.4).rects.filter((rect) => rect.w === 5).length, marksOf(coarse)],
    [[[596, 247, INK]], [['0.25, the lowest', 606, 253, INK, 'left']], 0, []], 'a white mark at the lowest point of the curve, two dots to the right of the best trial');
});

test('the practice variation has a line, a mark for each of twenty rates in a row of their own, and a result', () => {
  const practice = drawn(endOf('practice'));
  assert.deepEqual([textsAt(drawn(endOf('coarse')), 364), textsAt(practice, 364), marksOf(practice), [0, 1, 2, 3, 4].map((place) => marksOf(practice).filter((mark) => mark[0] + 1 >= 130 + 144 * place && mark[0] + 1 < 274 + 144 * place).length),
    results(practice).map((entry) => [entry.text, entry.color])[2], results(drawn(beatOf('practice').start + 2.4)).length, marksOf(drawn(beatOf('practice').start + 0.3)).length, rowNames(practice)[2], rowNames(drawn(beatOf('practice').start + 0.3))[2]],
    [[], PRACTICE, wantedMarks, [3, 3, 6, 3, 5], [PRACTICE_LINE, AMBER], 2, 0, ['practice', 348, AMBER], ['practice', 348, DIM]],
    'twenty amber marks under the axis: three, three, six, three and five between the marks of the powers of ten');
});

test('the steps come in order: the loss over the range, the trials as shipped, what they found, the trials of the rule, what they found, the lowest point, and the practice variation', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where_ = `at ${t.toFixed(2)}`;
    assert.ok(Number.isInteger(now.dots) && now.dots >= 0 && now.dots <= 41 && [now.shippedTrials, now.ruleTrials].every((value) => Number.isInteger(value) && value >= 0 && value <= 6), where_);
    assert.ok((now.low === true || now.low === false) && [now.shippedLine, now.ruleLine, now.practice, now.practiceLine].every((value) => value >= 0 && value <= 1), where_);
    if (now.shippedTrials > 0) assert.equal(now.dots, 41, where_);
    if (now.shippedLine > 0) assert.equal(now.shippedTrials, 6, where_);
    if (now.ruleTrials > 0) assert.equal(now.shippedLine, 1, where_);
    if (now.ruleLine > 0) assert.equal(now.ruleTrials, 6, where_);
    if (now.low) assert.equal(now.ruleLine, 1, where_);
    if (now.practice > 0) assert.equal(now.low, true, where_);
    if (now.practiceLine > 0) assert.equal(now.practice, 1, where_);
  }
  // Each part comes at its moment and not before: a little before it is not there, and a little after it is.
  for (const [kind, from_, field] of [['blown', 0.5, 'shippedLine'], ['found', 0.5, 'ruleLine'], ['coarse', 0.5, 'low'], ['practice', 0.4, 'practice'], ['practice', 2.6, 'practiceLine']]) {
    assert.deepEqual([Number(scene(beatOf(kind).start + from_ - 0.05)[field]) > 0, Number(scene(beatOf(kind).start + from_ + 0.05)[field]) > 0], [false, true], field);
  }
  assert.deepEqual([scene(beatOf('rule').start + 0.3).ruleTrials, scene(beatOf('rule').start + 0.45).ruleTrials, scene(beatOf('rule').start + 1.9).ruleTrials, scene(beatOf('rule').start + 2.5).ruleTrials, scene(beatOf('shipped').start + 0.3).shippedTrials],
    [0, 1, 4, 6, 0], 'the first trial is there as soon as its step begins, and the trials come at an even pace');
  // What fades in is half there in the middle of its half second.
  assert.deepEqual([results(drawn(beatOf('practice').start + 2.85))[2].alpha, drawn(beatOf('practice').start + 0.65).written.filter((entry) => entry.y === 364)[0].alpha].map((alpha) => Math.round(alpha * 100)), [50, 50]);
  // At every moment the picture agrees with itself: the frame, the dots, the squares of both sweeps, the names, the marks, and each line of text.
  for (let t = 0; t <= timeline.duration; t += 0.1) {
    const picture = drawn(t);
    const now = scene(t);
    const where_ = `at ${t.toFixed(1)}`;
    assert.deepEqual([frameOf(picture), dotsOf(picture), squaresOf(picture, 11, RED), squaresOf(picture, 9, RED), squaresOf(picture, 7, GREEN), squaresOf(picture, 9, GREEN), marksOf(picture), textsAt(picture, 286), textsAt(picture, 82).length],
      [FRAME, wantedDots(now.dots), onChart(SHIPPED_X, SHIPPED_Y, now.shippedTrials, 11), inRow(SHIPPED_X, now.shippedTrials, 308), onChart(RULE_X, RULE_Y, now.ruleTrials, 7), inRow(RULE_X, now.ruleTrials, 326), now.practice > 0 ? wantedMarks : [], TICKS,
        now.dots > 27 ? 1 : 0], where_);
    assert.deepEqual([rowNames(picture), picture.written.filter((entry) => entry.text === '48.54').length, picture.written.filter((entry) => entry.text === '0.33').length, picture.rects.filter((rect) => rect.w === 5 && rect.h === 5).length,
      picture.written.filter((entry) => entry.text.includes('lowest')).length, textsAt(picture, 364).length, results(picture).length],
      [[['as shipped', 312, now.shippedTrials > 0 ? RED : DIM], ['with the rule', 330, now.ruleTrials > 0 ? GREEN : DIM], ['practice', 348, now.practice > 0 ? AMBER : DIM]], now.shippedLine > 0 ? 1 : 0, now.ruleLine > 0 ? 1 : 0, now.low ? 1 : 0, now.low ? 1 : 0,
        now.practice > 0 ? 1 : 0, (now.shippedLine > 0 ? 1 : 0) + (now.ruleLine > 0 ? 1 : 0) + (now.practiceLine > 0 ? 1 : 0)], where_);
    assert.deepEqual([picture.rects.filter((rect) => rect.y < 430).length, picture.written.length],
      [8 + now.dots + 2 * now.shippedTrials + 2 * now.ruleTrials + (now.low ? 1 : 0) + (now.practice > 0 ? 20 : 0),
        2 + 6 + 4 + 1 + 3 + 4 + (now.dots > 27 ? 1 : 0) + (now.low ? 1 : 0) + (now.practice > 0 ? 1 : 0) + 2 * ((now.shippedLine > 0 ? 1 : 0) + (now.ruleLine > 0 ? 1 : 0)) + (now.practiceLine > 0 ? 1 : 0)], where_);
    assert.ok(picture.written.every((entry) => rightOf(entry) <= W && leftOf(entry) >= 0), where_);
    assert.ok(picture.written.filter((entry) => entry.y === 451 || entry.y < 355).every((entry) => entry.alpha === 1), `what does not fade in is drawn in full, ${where_}`);
  }
});

test('the final scene holds the loss over the range, the trials of both sweeps, the lowest point, the marks of the practice variation, and the three results, and drawScene runs against a bare 2D context at sampled moments', () => {
  const end = scene(timeline.duration);
  assert.deepEqual([end.finished, scene(timeline.duration - 0.01).finished, end.t, scene(-5).t, scene(999).t, end.beat, end.beatIndex, scene(0).beat, scene(0).beatIndex, end.caption === timeline.beats[6].caption, end.trace === trace],
    [true, false, timeline.duration, 0, timeline.duration, 'practice', 6, 'start', 0, true, true]);
  assert.deepEqual([kinds.map((kind) => scene(beatOf(kind).start).beat), W, H, STEP_MS], [kinds, 900, 486, 50], 'a beat is on from its first moment');
  const fields = (now) => [now.dots, now.shippedTrials, now.shippedLine, now.ruleTrials, now.ruleLine, now.low, now.practice, now.practiceLine];
  assert.deepEqual(fields(end), [41, 6, 1, 6, 1, true, 1, 1]);
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    const values = fields(now);
    if (before) values.forEach((value, index) => assert.ok(Number(value) >= Number(before[index]) - 1e-9, `nothing is taken back at ${t}`));
    assert.ok(now.caption.length > 20);
    before = values;
  }
  const { ctx, calls, written } = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, resting(t));
  written.length = 0;
  drawScene(ctx, resting(timeline.duration));
  assert.deepEqual([...calls].sort(), ['fillRect', 'fillText']);
  const said = written.map((entry) => entry.text);
  for (const text of ['6 trials: as shipped the best loss is 48.54, at 1e-05; with the rule it is 0.33, at 1e-02', 'the loss after 20 steps at each learning rate, on axes of powers of ten; a loss above the chart stands at its top', '1e-05', '1e+00', '0.1', '100',
    '50.50 at the start', 'the loss blows up', 'as shipped', 'with the rule', 'practice', '48.54', '0.33', '0.25, the lowest', PRACTICE[0][0], SHIPPED_LINE, RULE_LINE, PRACTICE_LINE, 'the loss at a rate', 'a trial, as shipped', 'a trial, with the rule'])
    assert.ok(said.includes(text), text);
  assert.deepEqual(written.filter((entry) => entry.y > 376 && entry.y < 430).map((entry) => [entry.color, entry.x, entry.y]), [[RED, X_NOTE, 386], [GREEN, X_NOTE, 404], [AMBER, X_NOTE, 422]]);
  const last = drawn(timeline.duration);
  // Every text of the last frame: the heading and the line under it, six powers of ten and four losses at the axes, the loss at the start, the word where the loss leaves the chart, three names of rows, the best loss of each sweep, the
  // lowest point, the practice line, three results, and four labels of the key. Every box: the axis with six marks and the line of the start, forty one dots, two squares for each of twelve trials, the lowest point, twenty marks, and the four of the key.
  assert.deepEqual([last.written.length, 2 + 6 + 4 + 1 + 1 + 3 + 2 + 1 + 1 + 3 + 4, last.rects.length, 8 + 41 + 24 + 1 + 20 + 4], [28, 28, 98, 98]);
  assert.deepEqual([frameOf(last), dotsOf(last), squaresOf(last, 11, RED), squaresOf(last, 9, RED), squaresOf(last, 7, GREEN), squaresOf(last, 9, GREEN), marksOf(last), textsAt(last, 286), textsAt(last, 364), rowNames(last)],
    [FRAME, wantedDots(41), onChart(SHIPPED_X, SHIPPED_Y, 6, 11), inRow(SHIPPED_X, 6, 308), onChart(RULE_X, RULE_Y, 6, 7), inRow(RULE_X, 6, 326), wantedMarks, TICKS, PRACTICE, [['as shipped', 312, RED], ['with the rule', 330, GREEN], ['practice', 348, AMBER]]]);
  assert.deepEqual([last.rects.filter((rect) => rect.y > 430).map((rect) => [rect.x, rect.y, rect.w, rect.h, rect.color]), last.written.filter((entry) => entry.y === 451).map((entry) => [entry.text, entry.x, entry.color, entry.align])],
    [[[32, 445, 3, 3, DIM], [214, 441, 11, 11, RED], [418, 443, 7, 7, GREEN], [778, 446, 18, 2, AMBER]],
      [['the loss at a rate', 46, DIM, 'left'], ['a trial, as shipped', 232, DIM, 'left'], ['a trial, with the rule', 432, DIM, 'left'], ['practice', 803, DIM, 'left']]], 'the key');
  assert.deepEqual([last.written.filter((entry) => entry.y < 60).map((entry) => [entry.x, entry.y, entry.color]), last.written.every((entry) => entry.alpha === 1), 803 + 8 * 6.3 * 1.1 < W, 432 + 22 * 6.3 * 1.1 < 778, 232 + 19 * 6.3 * 1.1 < 418,
    46 + 18 * 6.3 * 1.1 < 214], [[[28, 30, INK], [28, 50, DIM]], true, true, true, true, true]);
  assert.deepEqual([last.clears, last.written.every((entry) => entry.font === `${entry.y === 30 ? 13 : 10.5}px ui-monospace, Menlo, Consolas, monospace` && entry.base === 'alphabetic'), drawn(11.2).clears],
    [[[0, 0, BG, 1, 0]], true, [[0, 0, BG, 1, 0]]], 'the canvas is cleared once, before anything is drawn; the heading is larger than every other text');
  const faint = recorder();
  faint.ctx.globalAlpha = 0.3;
  drawScene(faint.ctx, resting(5));
  assert.deepEqual([faint.clears, faint.written.length > 5 && faint.written.every((entry) => entry.alpha === 1)], [[[0, 0, BG, 1, 0]], true], 'a context that comes in faint is set right before the canvas is cleared');
  const picture = (seconds) => { const out = drawn(seconds); return JSON.stringify([out.written, out.rects]); };
  assert.equal(picture(timeline.duration), picture(timeline.duration + 60), 'the still picture is the frame the animation rests on');
});

// ---------------------------------------------------------------- motion

const movingAt = (seconds, of = scene) => frame(W, H, of, drawScene, seconds);
const restingAt = (seconds, of = scene) => frame(W, H, (moment) => resting(moment, of), drawScene, seconds);
const when = (kind, local) => beatOf(kind).start + local;
// Every 0.02 s of a step, and its very last moment.
const momentsIn = (beat, of = scene) => {
  const out = [];
  for (let t = beat.start; t < beat.start + beat.duration - 1e-6; t += 0.02) out.push([t, movingAt(t, of)]);
  out.push([beat.start + beat.duration - 1e-6, movingAt(beat.start + beat.duration - 1e-6, of)]);
  return out;
};
const oneWay = (values, what) => values.forEach((value, step) => step === 0 || assert.ok(value >= values[step - 1] - 1e-9, `${what} only goes one way`));
// One part through the moments of a step, where it is drawn.
const track = (moments, pick) => moments.map(([t, picture]) => [t, pick(picture)]).filter(([, item]) => item);
// A part that goes from the height `from` to the height `to` in `soon` seconds as it fades in: one way, slowly at first
// and at the end, with no jump. Gives when it came.
const glides = (items, from, to, what, soon) => {
  const values = items.map(([, item]) => item.y), alphas = items.map(([, item]) => item.alpha), way = Math.sign(to - from);
  assert.ok(values.length > 0, `${what} is drawn`);
  oneWay(values.map((value) => value * way), what);
  oneWay(alphas, `${what}, fading in`);
  assert.ok(alphas[0] < 0.2 && alphas.at(-1) === 1 && new Set(values.map((value) => value.toFixed(2))).size >= 5 && within(values[0], from, 1) && within(values.at(-1), to), `${what} goes from ${from} to ${to} as it fades in`);
  const steps = values.slice(1).map((value, k) => Math.abs(value - values[k])), peak = steps.indexOf(Math.max(...steps));
  steps.forEach((step, k) => k === 0 || assert.ok(k <= peak ? step >= steps[k - 1] - 1e-9 : step <= steps[k - 1] + 1e-9, `${what} moves smoothly, with no jump`));
  assert.ok(steps[0] < steps[peak] / 2, `${what} starts slowly, as an eased run does, and not at an even pace`);
  // The moments are 0.02 s apart: the first and the last may each come up to one of them late.
  assert.ok(within(items.find(([, item]) => within(item.y, to))[0] - items[0][0], soon, 0.03), `${what} takes ${soon} seconds`);
  return items[0][0];
};
// A part that rises DROP px into its place at `y` as it fades in.
const rises = (items, y, what, soon = COME) => glides(items, y + DROP, y, what, soon);
const textAt = (text, x, y) => (picture) => picture.texts.find((item) => item.alpha > 0 && item.text === text && within(item.x, x) && item.y >= y && item.y <= y + DROP);
// The square of a side and a colour with its middle at x, wherever it stands; a dot of the curve is a square of 3.
const squareOf = (side, color, x) => (picture) => picture.rects.find((rect) => rect.alpha > 0 && rect.w === side && rect.h === side && rect.color === color && rect.x === x - (side - 1) / 2 && rect.y < 430);
const soonAs = (t, kind, local) => assert.ok(within(t, when(kind, local), 0.03), `at ${local} seconds into ${kind}, not at ${t}`);
// The ring drawn around [x, y, w, h], if one is: a stroke with the middle of that box.
const ringAround = ([x, y, w, h]) => (picture) => picture.paths.find((item) => item.kind === 'stroke' && within(item.box[0] + item.box[2], 2 * x + w) && within(item.box[1] + item.box[3], 2 * y + h));
// Rings [box, moment, colour], each from its moment in the step that begins at `start`: it closes from CLOSE_IN px out in
// RING_CLOSE seconds, holds, fades, and is gone RING_HOLD + RING_FADE seconds after it came; and at every moment there
// are as many rings as come and are not yet gone.
const ringsOn = (moments, expected, start, what) => {
  for (const [[x, y, w, h], local, color] of expected) {
    const from_ = start + local, rings = track(moments, ringAround([x, y, w, h]));
    assert.ok(rings.length > 0 && rings.every(([, item]) => item.color === color), `${what}: a ring of ${color} around ${[x, y, w, h]}`);
    assert.ok(within(rings[0][0], from_, 0.03), `${what}: the ring comes at ${from_}, not at ${rings[0][0]}`);
    for (const [t, item] of rings) {
      const [x0, y0, x1, y1] = item.box, out = x - x0;
      assert.ok(out >= -1e-9 && out <= CLOSE_IN + 1e-9 && within(y0, y - out) && within(x1, x + w + out) && within(y1, y + h + out), `${what}: the ring is around its box at ${t.toFixed(2)}`);
    }
    const outs = rings.map(([, item]) => x - item.box[0]), alphas = rings.map(([, item]) => item.alpha);
    oneWay(outs.map((out) => -out), 'the ring closing in');
    assert.ok(within(outs[0], CLOSE_IN, 0.5) && within(rings.find(([, item]) => within(x - item.box[0], 0))[0] - rings[0][0], RING_CLOSE, 0.03), `${what}: it closes from 6 px out in 0.3 seconds`);
    oneWay(alphas.map((alpha) => -alpha), 'the ring fading');
    const gone = from_ + RING_HOLD + RING_FADE;
    assert.ok(alphas[0] === 1 && rings.at(-1)[0] < gone && rings.at(-1)[0] > gone - 0.03, `${what}: it is gone 0.75 seconds after it came`);
  }
  for (const [t, picture] of moments) {
    const live = expected.map(([, local]) => t - start - local);
    if (live.some((since) => Math.abs(since) < 1e-6 || Math.abs(since - RING_HOLD - RING_FADE) < 1e-6)) continue;
    assert.equal(picture.paths.length, live.filter((since) => since > 0 && since < RING_HOLD + RING_FADE).length, `${what}: as many rings as come and are not gone at ${t.toFixed(2)}`);
  }
};
// The rings of a sweep, worked out from its trace: 2 px out from the square of what each result names, at 0.5
// seconds into its step: red on the best trial as shipped, green on the best trial of the rule, and white on the lowest
// point of the curve.
const ringsOf = (traced) => {
  const around = ([rate, loss], side) => [xOfRate(rate, traced) - (side + 3) / 2, yOfLoss(loss) - (side + 3) / 2, side + 4, side + 4];
  return { blown: [[around([traced.shipped.best.rate, traced.shipped.best.loss], 11), 0.5, RED]], found: [[around([traced.rule.best.rate, traced.rule.best.loss], 7), 0.5, GREEN]], coarse: [[around(lowest(traced.curve), 5), 0.5, INK]] };
};
// A sweep coming in: each trial rises into its row as it fades in, and its loss goes up from the row to its place on
// the chart, from 0.4 + 2.4 k / n seconds into the step, in GLIDE seconds.
const sweepComes = (moments, beat, sweep, traced, side, row, color, what) => sweep.rates.forEach((rate, place) => {
  const x = xOfRate(rate, traced), turn = beat.start + 0.4 + 2.4 * place / sweep.rates.length, half = (side - 1) / 2, part = `${what}: the trial at ${power(rate)}`;
  assert.ok(within(glides(track(moments, squareOf(side, color, x)), row - half, yOfLoss(sweep.losses[place]) - half, `${part}, on the chart`, GLIDE), turn, 0.03), `${part} goes up at its turn`);
  assert.ok(within(rises(track(moments, squareOf(9, color, x)), row - 4, `${part}, in its row`, GLIDE), turn, 0.03), `${part} rises into its row at its turn`);
});

test('in motion each dot of the loss rises into its place as it fades in, 2.4 / 41 seconds apart from 0.4, and the word that the loss blows up rises in with the first dot at the top', () => {
  const moments = momentsIn(beatOf('start'));
  trace.curve.forEach(([rate, loss], place) => soonAs(rises(track(moments, squareOf(3, DIM, xOf(rate))), yOf(loss) - 1, `the dot at ${power(rate)}`), 'start', 0.4 + 2.4 * place / 41));
  soonAs(rises(track(moments, textAt('the loss blows up', 606, 82)), 82, 'the word that the loss blows up'), 'start', 0.4 + 2.4 * 27 / 41);
  assert.ok(moments.every(([, picture]) => picture.paths.length === 0), 'no ring');
});

test('in motion each trial as shipped rises into its row, and its loss goes up from the row to its place on the chart, one after another; the five that blow up go to the top', () => {
  const moments = momentsIn(beatOf('shipped'));
  assert.deepEqual([SHIPPED_X, SHIPPED_Y, GLIDE], [trace.shipped.rates.map(xOf), trace.shipped.losses.map(yOf), 0.6]);
  sweepComes(moments, beatOf('shipped'), trace.shipped, trace, 11, 308, RED, 'as shipped');
  assert.ok(moments.every(([, picture]) => picture.paths.length === 0), 'no ring');
});

test('in motion the result as shipped rises in with the name of its best loss, as a red ring closes on that trial, 48.54 at the far left', () => {
  const moments = momentsIn(beatOf('blown'));
  soonAs(rises(track(moments, textAt(SHIPPED_LINE, 28, 386)), 386, 'the result as shipped', 0.5), 'blown', 0.5);
  soonAs(rises(track(moments, textAt('48.54', 140, 141)), 141, 'the name of the best loss as shipped', 0.5), 'blown', 0.5);
  assert.deepEqual(ringsOf(trace).blown, [[[123, 118, 15, 15], 0.5, RED]], 'around the red square at 1e-05, with its middle at 130, 125');
  ringsOn(moments, ringsOf(trace).blown, beatOf('blown').start, 'the best as shipped');
});

test('in motion each trial of the rule rises into its row, and its loss goes up from the row to its place on the chart, one at every power of ten', () => {
  const moments = momentsIn(beatOf('rule'));
  assert.deepEqual([RULE_X, RULE_Y], [trace.rule.rates.map(xOf), trace.rule.losses.map(yOf)]);
  sweepComes(moments, beatOf('rule'), trace.rule, trace, 7, 326, GREEN, 'with the rule');
  assert.ok(moments.every(([, picture]) => picture.paths.length === 0), 'no ring');
});

test('in motion the result of the rule rises in with the name of its best loss, as a green ring closes on that trial, 0.33 at 0.01', () => {
  const moments = momentsIn(beatOf('found'));
  soonAs(rises(track(moments, textAt(RULE_LINE, 28, 404)), 404, 'the result of the rule', 0.5), 'found', 0.5);
  soonAs(rises(track(moments, textAt('0.33', 562, 260)), 260, 'the name of the best loss of the rule', 0.5), 'found', 0.5);
  assert.deepEqual(ringsOf(trace).found, [[[557, 237, 11, 11], 0.5, GREEN]], 'around the green square at 1e-02, with its middle at 562, 242');
  ringsOn(moments, ringsOf(trace).found, beatOf('found').start, 'the best of the rule');
});

test('in motion the lowest point of the curve rises in with its name as a white ring closes on it, between two trials of the rule', () => {
  const moments = momentsIn(beatOf('coarse'));
  soonAs(rises(track(moments, squareOf(5, INK, 598)), 247, 'the mark of the lowest point'), 'coarse', 0.5);
  soonAs(rises(track(moments, textAt('0.25, the lowest', 606, 253)), 253, 'the name of the lowest point'), 'coarse', 0.5);
  assert.deepEqual(ringsOf(trace).coarse, [[[594, 245, 9, 9], 0.5, INK]], 'around the white mark at 0.018, with its middle at 598, 249, to the right of the trial at 0.01');
  ringsOn(moments, ringsOf(trace).coarse, beatOf('coarse').start, 'the lowest point');
});

test('in motion the twenty marks of the practice rise into their row with the practice line, and then its result rises in', () => {
  const moments = momentsIn(beatOf('practice'));
  for (const rate of trace.practice.answer.rates) soonAs(rises(track(moments, (picture) => picture.rects.find((rect) => rect.alpha > 0 && rect.w === 3 && rect.h === 9 && rect.x === xOf(rate) - 1)), 340, `the mark at ${power(rate)}`, 0.5), 'practice', 0.4);
  soonAs(rises(track(moments, textAt(PRACTICE[0][0], 28, 364)), 364, 'the practice line', 0.5), 'practice', 0.4);
  soonAs(rises(track(moments, textAt(PRACTICE_LINE, 28, 422)), 422, 'the result of the practice', 0.5), 'practice', 2.6);
  assert.ok(moments.every(([, picture]) => picture.paths.length === 0), 'no ring');
});

test('with motion off nothing moves: every text and box drawn at any moment stands where it stands when one of the steps ends, and only its strength changes', () => {
  const place = { texts: (item) => [item.text, item.x, item.y], rects: (item) => [item.x, item.y, item.w, item.h] };
  const known = Object.fromEntries(Object.keys(place).map((key) => [key, new Set()]));
  for (const beat of timeline.beats) {
    const end = restingAt(beat.start + beat.duration - 1e-6);
    for (const [key, of] of Object.entries(place)) end[key].forEach((item) => known[key].add(JSON.stringify(of(item))));
  }
  for (let t = 0; t <= timeline.duration + 1e-9; t += 0.05) {
    const picture = restingAt(Math.min(t, timeline.duration));
    assert.equal(picture.paths.length, 0, 'no ring');
    for (const [key, of] of Object.entries(place)) {
      for (const item of picture[key]) if (item.alpha > 0) assert.ok(known[key].has(JSON.stringify(of(item))), `${key} at ${t.toFixed(2)} s: ${JSON.stringify(of(item))} stands where it stands when a step ends`);
    }
  }
});

test('every step ends on the picture at rest: every dot and trial is either not there yet or in place, no ring is left, and the frame is the one drawn without motion', () => {
  assert.deepEqual([DROP, COME, GLIDE], [8, 0.4, 0.6], 'a part rises 8 px into its place in 0.4 seconds, and a loss goes up to the chart in 0.6');
  const picture = (out) => JSON.stringify([out.rects, out.strokes, out.texts, out.paths]);
  for (const beat of timeline.beats) {
    const end = beat.start + beat.duration - 1e-6;
    const { motion } = scene(end);
    const values = [...motion.dots, ...motion.shipped, ...motion.rule, motion.low];
    assert.ok(values.length === 54 && values.every((value) => value === 0 || value === 1) && motion.rings.length === 0, `${beat.kind}: every part is either not there yet or in place`);
    assert.equal(picture(movingAt(end)), picture(restingAt(end)), `${beat.kind}: the moving picture ends on the picture at rest`);
  }
});

test('for other inputs too every step ends on the picture at rest, each trial goes up from its row at its turn, and each ring closes on what its result names', () => {
  const picture = (out) => JSON.stringify([out.rects, out.strokes, out.texts, out.paths]);
  for (const { traced, line, of } of [other({ trials: 3 }), other({ trials: 2 }), other({ high: 0.01 }), other({ low: 1e-7, high: 10 })]) {
    const what = `${traced.shipped.rates.length} trials from ${power(traced.low)} to ${power(traced.high)}`;
    for (const beat of line.beats) {
      const end = beat.start + beat.duration - 1e-6;
      assert.equal(picture(movingAt(end, of)), picture(restingAt(end, of)), `${what}, ${beat.kind}: the picture at rest`);
    }
    const [, shipped, blown, rule, found, coarse] = line.beats;
    sweepComes(momentsIn(shipped, of), shipped, traced.shipped, traced, 11, 308, RED, `${what}, as shipped`);
    sweepComes(momentsIn(rule, of), rule, traced.rule, traced, 7, 326, GREEN, `${what}, with the rule`);
    const rings = ringsOf(traced);
    for (const [beat, kind] of [[blown, 'blown'], [found, 'found'], [coarse, 'coarse']]) ringsOn(momentsIn(beat, of), rings[kind], beat.start, `${what}, ${kind}`);
  }
});
