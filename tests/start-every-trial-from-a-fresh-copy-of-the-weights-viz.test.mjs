// The lesson animation must replay the real functions: its trace is compared
// with the fixture the Python suite derives from solution.py,
// practice_answer.py, and starter.py, its timeline must be a reading pace,
// and its scenes must stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, predict, loss, train, sweepAsShipped, sweep, pickOf, three, rateText, listed, turns, spread, lossY, leftX, rightX,
  X_NOTE, CHART, LEFT, RIGHT, BOXES, W, H } from '../scenarios/start-every-trial-from-a-fresh-copy-of-the-weights/visuals/freshTrialsModel.js';

const at = (relative) => new URL(`../scenarios/start-every-trial-from-a-fresh-copy-of-the-weights/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(at('trials.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(at('expected-trace.json'), 'utf8'));
const output = fs.readFileSync(at('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(at('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const endOf = (kind) => beatOf(kind).start + beatOf(kind).duration - 0.01;
const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', TRACK = '#33405c', GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const fine = (value) => Math.round(value * 1000) / 1000;
// Training another way: new weights for every step, and nothing that is handed in is changed.
const scoreOf = (weights, row) => Math.max(-30, Math.min(30, weights[0] + weights[1] * row[0] + weights[2] * row[1]));
function trainedAnother(weights, rows, rate, steps) {
  let now = [...weights];
  for (let step = 0; step < steps; step += 1) {
    const misses = rows.map((row) => 1 / (1 + Math.exp(-scoreOf(now, row))) - row[2]);
    const slope = [misses.reduce((sum, miss) => sum + miss, 0), ...[0, 1].map((place) => misses.reduce((sum, miss, index) => sum + miss * rows[index][place], 0))];
    now = now.map((weight, place) => weight - rate * slope[place] / rows.length);
  }
  return now;
}
// The loss in the form that stays exact for large scores.
const lossAnother = (weights, rows) => rows.reduce((sum, row) => { const score = scoreOf(weights, row); return sum + Math.log1p(Math.exp(-Math.abs(score))) + Math.max(row[2] === 1 ? -score : score, 0); }, 0) / rows.length;
function seeded(seed) {
  let state = seed;
  return () => { state = (state * 1103515245 + 12345) % 2147483648; return (Math.floor(state / 65536) % 10000 + 0.5) / 10000; };
}
// A context that writes down what is drawn: texts, outlined boxes, filled and outlined circles, and lines with every
// place on them.
function recorder() {
  const calls = new Set();
  const written = [], boxes = [], discs = [], circles = [], lines = [];
  const state = { globalAlpha: 1 };
  let places = [], arcs = [];
  const ctx = new Proxy({}, {
    get: (target, name) => (name === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(name));
      if (name === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle, alpha: state.globalAlpha, align: state.textAlign });
      if (name === 'strokeRect') boxes.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.strokeStyle, width: state.lineWidth });
      if (name === 'beginPath') { places = []; arcs = []; }
      if (name === 'moveTo' || name === 'lineTo') places.push([args[0], args[1]]);
      if (name === 'arc') arcs.push({ x: args[0], y: args[1], r: args[2] });
      if (name === 'fill') for (const arc of arcs) discs.push({ ...arc, color: state.fillStyle });
      if (name === 'stroke') {
        for (const arc of arcs) circles.push({ ...arc, color: state.strokeStyle, width: state.lineWidth });
        if (places.length > 1) lines.push({ from: places[0], to: places[places.length - 1], places: [...places], color: state.strokeStyle, width: state.lineWidth });
      }
      return undefined;
    }),
    set: (target, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written, boxes, discs, circles, lines };
}
const drawn = (seconds, of = scene) => { const out = recorder(); drawScene(out.ctx, of(seconds)); return out; };
// Places in the picture, worked out here: a loss of 0 lies at 262 and a loss of 1.1 at 92; a step of the whole sweep
// is 3.9 units wide from 56 on, and a step of one trial 14 units from 520 on.
const high = (value) => 262 - Math.min(value, 1.1) / 1.1 * 170;
const onLeft = (step) => 56 + 3.9 * step;
const onRight = (step) => 520 + 14 * step;
// The lines of the trials: every line in a chart that is not an axis and not the short line from an end to its words.
const curvesOf = (picture, isLeft) => picture.lines.filter((line) => line.color !== TRACK && line.from[0] !== 803 && line.from[1] < 280 && (line.from[0] < 480) === isLeft).map((line) => ({ places: line.places.map(([x, y]) => [fine(x), fine(y)]), color: line.color, width: line.width }));
const dotsOf = (picture, isLeft) => picture.discs.filter((disc) => disc.y < 280 && (disc.x < 480) === isLeft).map((disc) => [fine(disc.x), fine(disc.y), disc.r, disc.color]);
const ringsOf = (picture) => picture.circles.filter((ring) => ring.y < 280).map((ring) => [fine(ring.x), fine(ring.y), ring.r, ring.color]);
const texts = (picture, test_) => picture.written.filter(test_).map((entry) => [entry.text, fine(entry.x), fine(entry.y), entry.color, entry.align]);
const results = (picture) => picture.written.filter((entry) => entry.y > 376 && entry.y < 430);
const strip = (list) => list.filter((item) => (item.y ?? item.from[1]) > 290 && (item.y ?? item.from[1]) < 376);
const other = (changes) => { const given = { ...data, ...changes }; const traced = buildTrace(given); const line = buildTimeline(traced); return { given, traced, line, words: line.beats.map((beat) => beat.caption).join(' '), of: (seconds) => sceneAt(line, traced, given, seconds) }; };

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual([trace.shipped.trials.map((trial) => trial.loss), trace.ruled.trials.map((trial) => trial.loss), trace.shipped.trials[1].begin, trace.shipped.trials[0].end, trace.ruled.trials.map((trial) => trial.begin), trace.shipped.trials[0].curve.slice(0, 4), trace.startLoss,
    trace.shipped.pick, trace.ruled.pick, trace.turned, trace.practice],
    [[0.947218, 0.487265, 0.480345, 0.478046, 0.477357], [0.947218, 0.371312, 0.331037, 0.403611, 0.554984], [2.345828, 0.881258, 4.391793], [2.345828, 0.881258, 4.391793], Array(5).fill([0.1, -0.2, 0.3]), [0.726602, 0.123965, 1.045799, 0.09915], 0.726602,
      0.03, 0.3, { shipped: 3.0, ruled: 0.3 }, { start: [[0.5, -0.5], [1.0]], shallow: [false, true, true], deep: [false, false, false] }]);
  // On seeded rows: the loss and the training are those of versions made another way; training changes the array it
  // is handed and nothing else; a sweep as shipped is a chain of trials, and a sweep of the rule is not.
  const next = seeded(1234);
  for (let round = 0; round < 60; round += 1) {
    const rows = Array.from({ length: 3 + Math.floor(next() * 8) }, () => [Math.round((4 * next() - 2) * 100) / 100, Math.round((4 * next() - 2) * 100) / 100, next() < 0.5 ? 1 : 0]);
    const start = [2 * next() - 1, 2 * next() - 1, 2 * next() - 1];
    const rate = [1, 0.3, 0.1, 0.03][Math.floor(next() * 4)], steps = Math.floor(next() * 12);
    const mine = [...start];
    const kept = JSON.stringify(rows);
    assert.equal(train(mine, rows, rate, steps), undefined);
    const wanted = trainedAnother(start, rows, rate, steps);
    assert.ok(mine.every((value, place) => Math.abs(value - wanted[place]) < 1e-9) && JSON.stringify(rows) === kept, `training, round ${round}`);
    assert.ok(Math.abs(loss(mine, rows) - lossAnother(mine, rows)) < 1e-9 && predict(mine, rows[0]) > 0 && predict(mine, rows[0]) < 1, `the loss, round ${round}`);
    const rates = [1, 0.3, 0.1];
    const fresh = sweep(start, rates, rows, rows, 5);
    const shared = [...start];
    const chained = sweepAsShipped(shared, rates, rows, rows, 5);
    let weights = [...start];
    rates.forEach((one, place) => {
      weights = trainedAnother(weights, rows, one, 5);
      assert.ok(Math.abs(chained[place][0] - lossAnother(weights, rows)) < 1e-9 && Math.abs(fresh[place][0] - lossAnother(trainedAnother(start, rows, one, 5), rows)) < 1e-9, `the sweeps, round ${round}`);
    });
    assert.ok(shared.some((value, place) => value !== start[place]) && chained[0][0] === fresh[0][0], 'what shipped changes the array it is handed, and its first trial is a fresh one');
  }
  assert.deepEqual([pickOf([[0.5, 3], [0.2, 0.3], [0.2, 0.1]]), pickOf([[0.5, 3]]), three(0.477357), rateText(3), rateText(1), rateText(0.03), listed(['a']), listed(['a', 'b']), listed(['a', 'b', 'c']), turns([1, 2, 1, 2, 1]), turns([3, 2, 1]), turns([1]), turns(trace.shipped.trials[0].curve), turns(trace.ruled.trials[2].curve),
    spread([10, 12, 40, 11], 12), spread([], 12), fine(predict([0.1, -0.2, 0.3], data.train[0])), predict([0, 0, 0], [5, 5, 1]), fine(loss([0, 0, 0], data.valid))],
    [0.1, 3, '0.477', '3.0', '1.0', '0.03', 'a', 'a and b', 'a, b, and c', 3, 0, 0, 19, 0, [10, 34, 46, 22], [], 0.325, 0.5, 0.693]);
  // Other inputs, on which the words fall another way: the rates from the smallest up, two rates on which both
  // sweeps agree, longer trials, and other weights for the practice variation.
  const upward = other({ rates: [...data.rates].reverse() });
  const agreed = other({ rates: [0.3, 3.0] });
  const longer = other({ steps: 80 });
  const boxes = other({ practice: { start: [[1, 2.5], [3]] } });
  assert.deepEqual([upward.traced.shipped.pick, upward.traced.ruled.pick, upward.traced.turned, upward.words.includes('at a rate of 0.03. The loss ends at 0.555.'), upward.words.includes('the lowest of all is at 3.0, the rate that was tried last.'),
    upward.words.includes('the rate that shipped, 3.0, reaches 0.947.'), upward.words.includes('what shipped picks 0.03, and the rule still picks 0.3.'), results(drawn(999, upward.of))[0].text, texts(drawn(999, upward.of), (entry) => entry.y === 84).map((entry) => entry[0])],
    [3.0, 0.3, { shipped: 0.03, ruled: 0.3 }, true, true, true, true, 'as shipped: the lowest loss is at 3.0, the rate that was tried last; from a fresh copy that rate reaches 0.947', ['tried in the other order, the pick is 0.03', 'tried in the other order, the pick is still 0.3']],
    'from the smallest rate up, what shipped picks the largest, which is again the one it tried last');
  assert.deepEqual([agreed.traced.shipped.pick, agreed.traced.ruled.pick, agreed.traced.turned, agreed.words.includes('The loss is 0.319: the lowest of all is at 3.0, the rate that was tried last.'), agreed.words.includes('The lowest is at 0.3; the rate that shipped, 3.0, reaches 0.947.'), agreed.traced.shipped.trials.length],
    [3.0, 0.3, { shipped: 0.3, ruled: 0.3 }, true, true, 2], 'two rates: what shipped picks the one it tried last in either order, and so the two orders disagree');
  assert.deepEqual([longer.traced.ruled.pick, longer.traced.ruled.trials[0].curve.length, curvesOf(drawn(999, longer.of), true)[0].places.length, fine(curvesOf(drawn(999, longer.of), true)[4].places[80][0]), longer.words.includes('for 80 steps each')], [0.1, 81, 81, 446, true],
    'trials of 80 steps: from a fresh copy the best rate is another one, and the whole sweep still fills its chart');
  assert.deepEqual([texts(drawn(999, boxes.of), (entry) => entry.y === 354).map((entry) => entry[0]), boxes.traced.practice.shallow, strip(drawn(999, boxes.of).boxes).map((box) => box.w)], [['[1.0, 2.5]', '[3.0]', '[1.0, 2.5]', '[3.0]'], [false, true, true], [40, 75, 44, 40, 40, 75, 44]],
    'other weights for the practice variation: the boxes are as wide as their words');
  const mixed = other({ rates: [0.03, 0.1, 3.0, 0.3, 1.0] });
  assert.deepEqual([mixed.traced.shipped.pick, mixed.traced.ruled.pick, mixed.words.includes('The losses are 0.379, 0.988, 0.517, and 0.492: the lowest of all is at 0.1.'), results(drawn(999, mixed.of))[0].text, ringsOf(drawn(999, mixed.of))[0].slice(0, 1), ringsOf(drawn(999, mixed.of))[0][3]],
    [0.1, 0.3, true, 'as shipped: the lowest loss is at 0.1; from a fresh copy that rate reaches 0.404', [fine(onLeft(40))], RED], 'an order in which what shipped picks a rate that was not tried last: the pick is wrong all the same, and nothing is said about last');
  for (const some of [upward, agreed, longer, boxes, mixed]) {
    assert.ok(!/undefined|null|NaN|Infinity/.test(some.words), some.words);
    for (let t = 0; t <= some.line.duration; t += 1.7) assert.ok(drawn(t, some.of).written.every((entry) => !/undefined|null|NaN|Infinity/.test(entry.text)));
  }
  assert.deepEqual([data.steps, data.rates, data.start, data.train.length, data.valid.length, data.train[0], data.practice], [20, [3.0, 1.0, 0.3, 0.1, 0.03], [0.1, -0.2, 0.3], 8, 6, [1.9, -1.5, 0], { start: [[0.5, -0.5], [1.0]] }], 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['start', 'first', 'chain', 'fresh', 'picks', 'order', 'practice']);
});

test('captions state the measured results, in the numbers the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['A sweep tries 5 learning rates for 20 steps each, and keeps the rate with the lowest validation loss.', 'where the loss is 0.727.', 'at a rate of 3.0. That rate overshoots: the loss jumps up and down, and it ends at 0.947.',
    'The losses are 0.487, 0.480, 0.478, and 0.477: the lowest of all is at 0.03, the rate that was tried last.', 'so all 5 begin at 0.727.', 'From a fresh copy the losses are 0.947, 0.371, 0.331, 0.404, and 0.555. The lowest is at 0.3; the rate that shipped, 0.03, reaches 0.555.',
    'Tried in the opposite order, what shipped picks 3.0, and the rule still picks 0.3.', 'A copy made with list has a new outer list and the same two inner lists']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ['rate    as shipped   from a fresh copy', '3.0     0.947        0.947', '1.0     0.487        0.371', '0.3     0.480        0.331', '0.1     0.478        0.404', '0.03    0.477        0.555',
    'as shipped: the lowest loss is at 0.03, the rate that was tried last', 'the starting weights went in as [0.1, -0.2, 0.3] and came out as [2.79, 1.79, 4.34]', 'with the rule: the lowest loss is at 0.3', 'from a fresh copy, 0.03 reaches 0.555 and 0.3 reaches 0.331',
    'tried in the other order: as shipped picks 3.0, and the rule picks 0.3\nOK']) assert.ok(output.includes(printed), printed);
  for (const printed of ['after a trial on a fresh copy, the weights are [[0.4, -0.6], [0.9]]', 'after a trial on a fresh copy, the start is still [[0.5, -0.5], [1.0]]']) assert.ok(practiceOutput.includes(printed), printed);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('as shipped one line runs through all five trials: each begins where the one before it stopped', () => {
  const start = drawn(endOf('start'));
  assert.deepEqual([start.lines.map((line) => [line.from.map(fine), line.to.map(fine), line.color, line.width]), dotsOf(start, true), dotsOf(start, false), texts(start, (entry) => entry.y > 60 && entry.y < 290)],
    [[[[56, 92], [56, 262], TRACK, 1], [[56, 262], [446, 262], TRACK, 1], [[520, 92], [520, 262], TRACK, 1], [[520, 262], [800, 262], TRACK, 1], ...[1, 2, 3, 4].map((trial) => [[onLeft(20 * trial), 92], [onLeft(20 * trial), 262], TRACK, 1])],
      [[56, fine(high(0.726602)), 3, INK]], [[520, fine(high(0.726602)), 3, INK]],
      [['as shipped: one list of weights, trained 5 times in a row', 56, 70, RED, 'left'], ['with the rule: every trial trains its own copy', 520, 70, GREEN, 'left'],
        ...[56, 520].flatMap((x) => [['0', x - 8, 266, DIM, 'right'], ['0.5', x - 8, fine(high(0.5) + 4), DIM, 'right'], ['1.0', x - 8, fine(high(1) + 4), DIM, 'right'], ['start', x - 8, fine(high(0.726602) + 4), INK, 'right']]),
        ...['rate 3.0', '1.0', '0.3', '0.1', '0.03'].map((text, trial) => [text, onLeft(20 * trial + 10), 278, DIM, 'center']), ['0', 520, 278, DIM, 'center'], ['10', 660, 278, DIM, 'center'], ['20', 800, 278, DIM, 'center'], ['steps', 816, 278, DIM, 'left']]],
    'both charts with their axes, a dot at the loss of the start, the five rates under the left chart, and no line yet');
  const first = drawn(endOf('first'));
  const shippedTrials = expected.shipped.trials;
  assert.deepEqual([curvesOf(first, true), dotsOf(first, true).slice(1), texts(first, (entry) => entry.y > 95 && entry.y < 262 && entry.x > 60 && entry.x < 480), curvesOf(first, false).length],
    [[{ places: shippedTrials[0].curve.map((value, step) => [fine(onLeft(step)), fine(high(value))]), color: INK, width: 1.5 }], [[fine(onLeft(20)), fine(high(0.947218)), 3, INK]], [['0.947', fine(onLeft(20) + 7), fine(high(0.947218) - 9), INK, 'left']], 0],
    'the first trial: 21 places from the start, a dot at its end, and its loss to the right of the dot, since this line jumps');
  const ups = curvesOf(first, true)[0].places.filter(([, y], index, all) => index > 1 && (y - all[index - 1][1]) * (all[index - 1][1] - all[index - 2][1]) < 0).length;
  assert.deepEqual([ups, turns(shippedTrials[0].curve)], [19, 19], 'the line of the first trial turns at every step');
  const moment = beatOf('first').start + 0.4 + 1.25;
  assert.deepEqual([scene(moment).firstSteps, curvesOf(drawn(moment), true)[0].places.length, dotsOf(drawn(moment), true).length, curvesOf(drawn(beatOf('first').start + 0.3), true).length], [10, 11, 1, 0], 'the first trial is drawn step by step, and its dot waits for its end');
  const chain = drawn(endOf('chain'));
  assert.deepEqual([curvesOf(chain, true).map((curve) => curve.places), dotsOf(chain, true).slice(1), ringsOf(chain), texts(chain, (entry) => entry.y > 95 && entry.y < 262 && entry.x > 60 && entry.x < 480).slice(1), results(chain).map((entry) => [entry.text, entry.color])],
    [shippedTrials.map((trial, place) => trial.curve.map((value, step) => [fine(onLeft(20 * place + step)), fine(high(value))])), shippedTrials.map((trial, place) => [fine(onLeft(20 * (place + 1))), fine(high(trial.loss)), 3, place === 4 ? RED : INK]), [[446, fine(high(0.477357)), 6, RED]],
      shippedTrials.slice(1).map((trial, place) => [three(trial.loss), fine(onLeft(20 * (place + 2)) - 2), fine(high(trial.loss) - 9), place === 3 ? RED : INK, 'right']), [['as shipped: the lowest loss is at 0.03, the rate that was tried last; from a fresh copy that rate reaches 0.555', RED]]],
    'five lines, a dot and a loss at the end of each, and a red ring around the lowest: the last');
  const lines = curvesOf(chain, true).map((curve) => curve.places);
  assert.ok([1, 2, 3, 4].every((trial) => lines[trial][0][0] === lines[trial - 1][20][0] && lines[trial][0][1] === lines[trial - 1][20][1]) && lines[1][0][1] !== fine(high(0.726602)), 'every later line begins exactly where the line before it ends, and not at the start');
  const partly = beatOf('chain').start + 0.4 + 1.27;
  assert.deepEqual([scene(partly).chainSteps, curvesOf(drawn(partly), true).map((curve) => curve.places.length), dotsOf(drawn(partly), true).length, ringsOf(drawn(partly)).length, results(drawn(partly)).length], [40, [21, 21, 21], 4, 0, 0], 'the later trials are drawn one after another, and a dot comes when its trial is whole');
  assert.deepEqual([CHART, LEFT, RIGHT, lossY(0), lossY(1.1), lossY(9), leftX(0, 100), leftX(100, 100), rightX(20, 20), fine(lossY(0.5)), fine(high(0.5))], [{ top: 92, base: 262, most: 1.1, title: 70, note: 84, ticks: 278 }, { x: 56, wide: 390 }, { x: 520, wide: 280, labels: 808 }, 262, 92, 92, 56, 446, 800, 184.727, 184.727]);
});

test('with the rule five lines fan out from the same start, and the lowest of their ends is the pick', () => {
  const fresh = drawn(endOf('fresh'));
  const ruledTrials = expected.ruled.trials;
  const curves = curvesOf(fresh, false);
  assert.deepEqual([curves.map((curve) => [curve.places, curve.color, curve.width]), dotsOf(fresh, false).length, texts(fresh, (entry) => entry.x >= 808 && entry.y < 270).length],
    [[0, 1, 3, 4, 2].map((trial) => [ruledTrials[trial].curve.map((value, step) => [onRight(step), fine(high(value))]), trial === 0 ? DIM : INK, trial === 0 ? 1 : 1.5]), 1, 0],
    'five lines of 21 places; the one that jumps is thin and dim, and it is drawn first; the line of the lowest loss is drawn last, so that nothing lies over it');
  assert.ok(curves.every((curve) => curve.places[0][0] === 520 && curve.places[0][1] === fine(high(0.726602))), 'all five begin at the same place: step 0, and the loss of the start');
  const moment = beatOf('fresh').start + 0.5 + 1.35;
  assert.deepEqual([scene(moment).freshSteps, curvesOf(drawn(moment), false).map((curve) => curve.places.length)], [10, [11, 11, 11, 11, 11]], 'the five lines grow together, step by step');
  const picks = drawn(endOf('picks'));
  const heights = (() => { const order = ruledTrials.map((trial, place) => [high(trial.loss) + 4, place]).sort((one, other_) => one[0] - other_[0]); const out = []; let before = -Infinity; for (const [height, place] of order) { before = Math.max(height, before + 12); out[place] = before; } return out; })();
  assert.deepEqual([curvesOf(picks, false).map((curve) => [curve.places.length, curve.color, curve.width]), curvesOf(picks, false)[4].places[20], dotsOf(picks, false).slice(1).sort((one, other_) => one[1] - other_[1]), ringsOf(picks).slice(1),
    texts(picks, (entry) => entry.x === 808).sort((one, other_) => one[2] - other_[2]), picks.lines.filter((line) => line.from[0] === 803).map((line) => [line.from.map(fine), line.to.map(fine), line.color, line.width]).sort((one, other_) => one[0][1] - other_[0][1]),
    results(picks).map((entry) => [entry.text, entry.color])[1]],
    [[[21, DIM, 1], [21, INK, 1.5], [21, INK, 1.5], [21, INK, 1.5], [21, GREEN, 2]], [800, fine(high(0.331037))], [0, 4, 3, 1, 2].map((trial) => [800, fine(high(ruledTrials[trial].loss)), 3, trial === 2 ? GREEN : INK]), [[800, fine(high(0.331037)), 6, GREEN]],
      [0, 4, 3, 1, 2].map((trial) => [`${rateText(ruledTrials[trial].rate)}: ${three(ruledTrials[trial].loss)}`, 808, fine(heights[trial]), trial === 2 ? GREEN : DIM, 'left']),
      [0, 4, 3, 1, 2].map((trial) => [[803, fine(high(ruledTrials[trial].loss))], [806, fine(heights[trial] - 4)], trial === 2 ? GREEN : TRACK, 1]), ['with the rule: the lowest loss is at 0.3, which reaches 0.331; the starting weights come out as they went in', GREEN]],
    'the line of the pick is green, thick, and drawn last; at the ends stand the rates with their losses, from the highest loss down, and a short line leads from each end to its words');
  assert.ok(heights.slice().sort((one, other_) => one - other_).every((height, place, all) => place === 0 || height - all[place - 1] >= 12) && Math.abs(heights[0] - (high(0.947218) + 4)) < 1e-9 && heights[2] > high(0.331037) + 4,
    'the words at the ends never stand on each other: the lowest three are pushed down, each 12 units under the one before');
  const early = beatOf('picks').start + 0.4 + 0.7;
  assert.deepEqual([ringsOf(drawn(early)).length, curvesOf(drawn(early), false).filter((curve) => curve.color === GREEN).length, texts(drawn(early), (entry) => entry.x === 808 && entry.color === GREEN).length, texts(drawn(early), (entry) => entry.x === 808).length], [1, 0, 0, 5], 'the losses stand at the ends before the pick is marked');
});

test('the picks in the other order stand above the charts, and the lists of the practice variation are boxes', () => {
  const order = drawn(endOf('order'));
  assert.deepEqual([texts(order, (entry) => entry.y === 84), texts(drawn(endOf('picks')), (entry) => entry.y === 84).length, strip(order.boxes).length],
    [[['tried in the other order, the pick is 3.0', 56, 84, RED, 'left'], ['tried in the other order, the pick is still 0.3', 520, 84, GREEN, 'left']], 0, 0], 'what shipped picks another rate in the other order, and the rule the same one');
  const practice = drawn(endOf('practice'));
  const group = (x, color, own) => [[x + 0.5, 310.5, 40, 16, color, 1], ...(own ? [[x - 20 + 0.5, 342.5, 81, 16, color, 1], [x - 20 + 81 + 10 + 0.5, 342.5, 44, 16, color, 1]] : [])];
  assert.deepEqual([strip(practice.boxes).map((box) => [box.x, box.y, box.w, box.h, box.color, box.width]), strip(practice.lines).map((line) => [line.from, line.to, line.color, line.width]), texts(practice, (entry) => entry.y > 290 && entry.y < 376),
    results(practice).map((entry) => [entry.text, entry.color])[2]],
    [[...group(76, INK, true), ...group(250, RED, false), ...group(560, AMBER, true)],
      [[[96.5, 310], [96.5, 326], INK, 1], [[86, 326], [96.5, 342], INK, 1], [[106, 326], [169, 342], INK, 1], [[270.5, 310], [270.5, 326], RED, 1], [[260, 326], [96.5, 342], RED, 1], [[280, 326], [169, 342], RED, 1],
        [[580.5, 310], [580.5, 326], AMBER, 1], [[570, 326], [580.5, 342], AMBER, 1], [[590, 326], [653, 342], AMBER, 1]],
      [['practice: the weights of two layers are a list of two lists', 56, 300, AMBER, 'left'], ['start', 126, 322, INK, 'left'], ['[0.5, -0.5]', 62, 354, INK, 'left'], ['[1.0]', 153, 354, INK, 'left'], ['list(start): the same inner lists', 300, 322, RED, 'left'],
        ['the answer: its own inner lists', 610, 322, AMBER, 'left'], ['[0.5, -0.5]', 546, 354, AMBER, 'left'], ['[1.0]', 637, 354, AMBER, 'left']],
      ['practice: list() copies the outer list only; a copy that shares nothing has a new list for every layer', AMBER]],
    'the start has an outer box and two inner boxes; the copy made with list has an outer box of its own, and its two lines lead to the inner boxes of the start; the answer has inner boxes of its own');
  assert.deepEqual([expected.practice.shallow, expected.practice.deep], [[false, true, true], [false, false, false]], 'which is what the two functions of the practice variation really do: a new outer list in both, and shared inner lists only as shipped');
  const some = beatOf('practice').start + 1.2;
  assert.deepEqual([strip(drawn(some).boxes).length, strip(drawn(beatOf('practice').start + 2.2).boxes).length, strip(drawn(endOf('order')).written).length, texts(drawn(some), (entry) => entry.color === RED && entry.y > 290 && entry.y < 376).length], [3, 4, 0, 0], 'the start comes first, then the copy that shares, then the answer');
  assert.deepEqual([BOXES, 76 - 20 + 81 + 10 + 44 < 250, 250 + 50 + 33 * 6.3 * 1.1 < 560 - 20, 560 + 50 + 31 * 6.3 * 1.1 < W], [{ title: 300, outer: 310, inner: 342, high: 16, cell: 20, start: 76, shared: 250, own: 560 }, true, true, true]);
});

test('the steps come in order: the charts, the first trial, the trials after it, the trials of the rule, their losses, and the other order', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where = `at ${t.toFixed(2)}`;
    assert.ok(Number.isInteger(now.firstSteps) && now.firstSteps >= 0 && now.firstSteps <= 20 && Number.isInteger(now.chainSteps) && now.chainSteps >= 0 && now.chainSteps <= 80 && Number.isInteger(now.freshSteps) && now.freshSteps >= 0 && now.freshSteps <= 20, where);
    if (now.firstSteps > 0) assert.equal(now.frames, 1, where);
    if (now.firstDot > 0) assert.equal(now.firstSteps, 20, where);
    if (now.chainSteps > 0) assert.equal(now.firstDot, 1, where);
    if (now.shippedPick > 0) assert.equal(now.chainSteps, 80, where);
    if (now.shippedLine > 0) assert.equal(now.shippedPick, 1, where);
    if (now.freshSteps > 0) assert.equal(now.shippedLine, 1, where);
    if (now.ends > 0) assert.equal(now.freshSteps, 20, where);
    if (now.rulePick > 0) assert.equal(now.ends, 1, where);
    if (now.ruleLine > 0) assert.equal(now.rulePick, 1, where);
    if (now.turned > 0) assert.equal(now.ruleLine, 1, where);
    if (now.practiceStart > 0) assert.equal(now.turned, 1, where);
    if (now.practiceShared > 0) assert.equal(now.practiceStart, 1, where);
    if (now.practiceOwn > 0) assert.equal(now.practiceShared, 1, where);
    if (now.practiceLine > 0) assert.equal(now.practiceOwn, 1, where);
  }
  // At every moment the picture agrees with itself: a line for every trial that has begun, as long as the steps that
  // are drawn; a dot for every trial that is whole; a ring only around a pick; and each mark only with its step.
  for (let t = 0; t <= timeline.duration; t += 0.1) {
    const picture = drawn(t);
    const now = scene(t);
    const where = `at ${t.toFixed(1)}`;
    const wanted = [now.firstSteps, ...[1, 2, 3, 4].map((trial) => Math.max(0, Math.min(20, now.chainSteps - 20 * (trial - 1))))].filter((steps) => steps > 0).map((steps) => steps + 1);
    assert.deepEqual(curvesOf(picture, true).map((curve) => curve.places.length), wanted, where);
    assert.deepEqual(curvesOf(picture, false).map((curve) => curve.places.length), now.freshSteps > 0 ? Array(5).fill(now.freshSteps + 1) : [], where);
    assert.equal(dotsOf(picture, true).length, (now.frames > 0 ? 1 : 0) + (now.firstDot > 0 ? 1 : 0) + [1, 2, 3, 4].filter((trial) => now.chainSteps >= 20 * trial).length, where);
    assert.equal(dotsOf(picture, false).length, (now.frames > 0 ? 1 : 0) + (now.ends > 0 ? 5 : 0), where);
    assert.deepEqual(ringsOf(picture).map((ring) => ring[3]), [...(now.shippedPick > 0 ? [RED] : []), ...(now.rulePick > 0 && now.ends > 0 ? [GREEN] : [])], where);
    assert.equal(picture.written.filter((entry) => entry.y === 84).length, now.turned > 0 ? 2 : 0, where);
    assert.equal(strip(picture.boxes).length, (now.practiceStart > 0 ? 3 : 0) + (now.practiceShared > 0 ? 1 : 0) + (now.practiceOwn > 0 ? 3 : 0), where);
    assert.equal(results(picture).length, (now.shippedLine > 0 ? 1 : 0) + (now.ruleLine > 0 ? 1 : 0) + (now.practiceLine > 0 ? 1 : 0), where);
  }
  assert.deepEqual([results(drawn(endOf('fresh'))).map((entry) => entry.color), results(drawn(endOf('order'))).map((entry) => entry.color), results(drawn(endOf('first'))).length], [[RED], [RED, GREEN], 0], 'the result as shipped comes before the result of the rule, and the practice variation waits for its own step');
});

test('the final scene holds both charts, both picks, the boxes, and the three results, and drawScene runs against a bare 2D context at sampled moments', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  const fields = (now) => [now.frames, now.firstSteps, now.firstDot, now.chainSteps, now.shippedPick, now.shippedLine, now.freshSteps, now.ends, now.rulePick, now.ruleLine, now.turned, now.practiceStart, now.practiceShared, now.practiceOwn, now.practiceLine];
  assert.deepEqual(fields(end), [1, 20, 1, 80, 1, 1, 20, 1, 1, 1, 1, 1, 1, 1, 1]);
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    const values = fields(now);
    if (before) values.forEach((value, index) => assert.ok(value >= before[index] - 1e-9, `nothing is taken back at ${t}`));
    assert.ok(now.caption.length > 20);
    before = values;
  }
  const { ctx, calls, written } = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  written.length = 0;
  drawScene(ctx, scene(timeline.duration));
  for (const needs of ['fillRect', 'fillText', 'strokeRect', 'stroke', 'moveTo', 'lineTo', 'arc', 'fill']) assert.ok(calls.has(needs), needs);
  const said = written.map((entry) => entry.text);
  for (const text of ['a sweep of learning rates: where does each trial begin?', 'a line is the validation loss of a trial, step by step; a dot is the loss that the sweep reports for its rate',
    'as shipped: the lowest loss is at 0.03, the rate that was tried last; from a fresh copy that rate reaches 0.555', 'with the rule: the lowest loss is at 0.3, which reaches 0.331; the starting weights come out as they went in',
    'practice: list() copies the outer list only; a copy that shares nothing has a new list for every layer', 'the loss that a sweep reports for a rate', 'picked as shipped', 'picked with the rule', 'practice: a list of lists']) assert.ok(said.includes(text), text);
  assert.deepEqual(written.filter((entry) => entry.y > 376 && entry.y < 430).map((entry) => [entry.color, entry.x, entry.y]), [[RED, X_NOTE, 386], [GREEN, X_NOTE, 404], [AMBER, X_NOTE, 422]]);
  const last = drawn(timeline.duration);
  assert.deepEqual([last.discs.filter((disc) => disc.y > 430).map((disc) => [disc.x, disc.y, disc.r, disc.color]), last.circles.filter((ring) => ring.y > 430).map((ring) => [ring.x, ring.y, ring.r, ring.color]), last.boxes.filter((box) => box.y > 430).map((box) => [box.x, box.y, box.w, box.h, box.color]),
    last.written.filter((entry) => entry.y === 451).map((entry) => [entry.text, entry.x, entry.color])],
    [[[34, 447, 3, INK]], [[348, 447, 5, RED], [502, 447, 5, GREEN]], [[676.5, 441.5, 12, 10, AMBER]], [['the loss that a sweep reports for a rate', 44, DIM], ['picked as shipped', 360, DIM], ['picked with the rule', 514, DIM], ['practice: a list of lists', 696, DIM]]], 'the key');
  assert.deepEqual([last.written.filter((entry) => entry.y < 60).map((entry) => [entry.x, entry.y, entry.color]), last.written.every((entry) => entry.alpha === 1), 696 + 25 * 6.3 * 1.1 < W, 808 + 11 * 6.3 * 1.1 < W], [[[28, 30, INK], [28, 50, DIM]], true, true, true]);
  const picture = (seconds) => { const out = drawn(seconds); return JSON.stringify([out.written, out.boxes, out.discs, out.circles, out.lines]); };
  assert.equal(picture(timeline.duration), picture(timeline.duration + 60), 'the still picture is the frame the animation rests on');
});
