// The lesson animation must replay the real losses: its trace is compared with
// the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, crossEntropy, classWeights, lossWeighted, bestConstant, flags,
  X_LABEL, X0, PITCH, Y_ZERO, Y_ONE, X_NAME, X_BAR, SCALE, BAR_ROWS, xOf, yOf, W, H } from '../scenarios/weight-the-loss-by-class-frequency/visuals/classWeightsModel.js';

const at = (relative) => new URL(`../scenarios/weight-the-loss-by-class-frequency/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(at('tickets.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(at('expected-trace.json'), 'utf8'));
const output = fs.readFileSync(at('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(at('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const endOf = (kind) => beatOf(kind).start + beatOf(kind).duration - 0.01;
const TICKETS = data.tickets;
const LABELS = TICKETS.map(([, label]) => label);
const EARLY = TICKETS.map(([, , chance]) => chance);
const LATE = TICKETS.map(([, , , chance]) => chance);
const WEIGHTS = classWeights(LABELS);
const PLAIN = { 0: 1, 1: 1 };
const INK = '#e9edf6', DIM = '#9aa5bd', GREEN = '#62d98a', RED = '#e2606c', NOBODY = '#8696b8', PERSON = '#b78cff';
const near = (one, other, slack = 1e-6) => Math.abs(one - other) < slack;
const round4 = (value) => Math.round(value * 1e4) / 1e4;
// The weighted mean loss another way: class by class, the sum of the logarithms of the chances that its tickets gave to their class.
function lossAnotherWay(chances, weights) {
  let total = 0;
  let weight = 0;
  for (const label of [0, 1]) {
    const logs = LABELS.map((own, place) => (own === label ? Math.log(label === 1 ? chances[place] : 1 - chances[place]) : null)).filter((value) => value !== null);
    total -= weights[label] * logs.reduce((sum, value) => sum + value, 0);
    weight += weights[label] * logs.length;
  }
  return total / weight;
}
// A context that writes down the text, the rectangles, and the circles that are drawn, with their color.
function recorder() {
  const calls = new Set();
  const written = [];
  const rects = [];
  const circles = [];
  const state = { globalAlpha: 1 };
  let path = [];
  const ctx = new Proxy({}, {
    get: (target, name) => (name === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(name));
      if (name === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle, alpha: state.globalAlpha });
      if (name === 'fillRect') rects.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.fillStyle, alpha: state.globalAlpha });
      if (name === 'beginPath') path = [];
      if (name === 'arc') path.push({ x: args[0], y: args[1], r: args[2] });
      if (name === 'fill') for (const piece of path) circles.push({ ...piece, color: state.fillStyle, alpha: state.globalAlpha });
      return undefined;
    }),
    set: (target, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written, rects, circles };
}
const drawn = (seconds) => { const out = recorder(); drawScene(out.ctx, scene(seconds)); return out; };
// The two parts of the bar in one row, and the words at its end.
function barAt(picture, row) {
  const parts = picture.rects.filter((rect) => rect.h === 14 && near(rect.y, BAR_ROWS[row])).sort((one, other) => one.x - other.x);
  if (parts.length === 0) return null;
  const end = parts[1].x + parts[1].w;
  const words = picture.written.find((entry) => near(entry.y, BAR_ROWS[row] + 11) && near(entry.x, end + 8));
  return { parts: parts.map((rect) => [rect.color, rect.x, rect.w]), words: words.text, color: words.color };
}

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual([round4(WEIGHTS[0]), WEIGHTS[1], classWeights([1, 1, 1, 1, 0, 0]), Object.values(classWeights([0, 0, 0, 0, 1, 1, 2])).map(round4)], [0.5556, 5, { 1: 0.75, 0: 1.5 }, [0.5833, 1.1667, 2.3333]]);
  assert.deepEqual([0, 0.5, 1].map((power) => [round4(classWeights(LABELS, power)[0]), round4(classWeights(LABELS, power)[1])]), [[1, 1], [0.7454, 2.2361], [0.5556, 5]]);
  assert.deepEqual([crossEntropy(1, 0.6), crossEntropy(0, 0.6), crossEntropy(1, 0.1), crossEntropy(0, 0.1)].map(round4), [0.5108, 0.9163, 2.3026, 0.1054]);
  for (const chances of [EARLY, LATE]) {
    for (const weights of [PLAIN, WEIGHTS, classWeights(LABELS, 0.5)]) assert.ok(near(lossWeighted(LABELS, chances, weights), lossAnotherWay(chances, weights), 1e-12), 'the loss class by class');
  }
  assert.deepEqual([lossWeighted(LABELS, EARLY, PLAIN), lossWeighted(LABELS, LATE, PLAIN), lossWeighted(LABELS, EARLY, WEIGHTS), lossWeighted(LABELS, LATE, WEIGHTS)].map(round4), [0.2706, 0.3249, 0.9296, 0.4269]);
  assert.deepEqual([bestConstant(LABELS, PLAIN), bestConstant(LABELS, WEIGHTS), bestConstant(LABELS, classWeights(LABELS, 0.5))].map(round4), [0.1, 0.5, 0.25]);
  // The best single chance, found by trying 999 values.
  for (const weights of [PLAIN, WEIGHTS]) {
    let best = null;
    for (let step = 1; step < 1000; step += 1) {
      const loss = lossWeighted(LABELS, LABELS.map(() => step / 1000), weights);
      if (best === null || loss < best[1]) best = [step / 1000, loss];
    }
    assert.ok(near(best[0], bestConstant(LABELS, weights), 0.0006), 'the one chance that a search finds');
  }
  assert.deepEqual([flags(LABELS, EARLY, 0.5), flags(LABELS, LATE, 0.5), flags([1, 0], [0.5, 0.5], 0.5), flags([1, 0], [0.4999, 0.4999], 0.5)], [[0, 0, 0], [5, 2, 3], [2, 1, 1], [0, 0, 0]]);
  assert.deepEqual([TICKETS.length, TICKETS[6]], [20, ['t07', 1, 0.15, 0.6]], 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty-one seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['intro', 'late', 'shipped', 'weights', 'rule', 'totals', 'practice']);
});

test('captions state the measured results, in the names the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['20 tickets, 2 of which need a person. At step 300 every ticket gets a chance between 0.05 and 0.20', 'At step 500, 5 tickets are at 0.5 or above: the 2 that need a person, and 3 that do not',
    'Step 300 has 0.271 and step 500 has 0.325: step 300 is kept', 'The weights: 0.56 for each of the 18 tickets, and 5.00 for each of the 2. Each class now weighs 10.0 in all',
    'With the weights, step 300 has 0.930 and step 500 has 0.427: step 500 is kept, and it finds 2 of 2', 'does best at 0.10 by the plain loss, and at 0.50 by the weighted loss',
    'With one half they are 0.75 and 2.24, and step 500 is still kept']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ['20 tickets, 2 of them need a person', 'weights: 0.56 for a ticket that needs nobody, and 5.00 for one that needs a person', 'each class weighs 10.0 in total',
    'step 300    0.271       0.930          0      0 of 2  0             90.0%', 'step 500    0.325       0.427          5      2 of 2  3             85.0%',
    'as shipped, the lower plain loss keeps step 300, which finds 0 of 2', 'with the weights, the lower loss keeps step 500, which finds 2 of 2',
    'one chance for every ticket does best at 0.10 by the plain loss, and at 0.50 by the weighted loss']) assert.ok(output.includes(printed), printed);
  for (const printed of ['0      1.00         1.00         0.10                     0.271     0.325     step 300', '0.5    0.75         2.24         0.25                     0.518     0.363     step 500',
    '1      0.56         5.00         0.50                     0.930     0.427     step 500']) assert.ok(practiceOutput.includes(printed), printed);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('every ticket has two dots at the chances of the two checkpoints, and the two that need a person stand in a band', () => {
  const end = drawn(timeline.duration);
  TICKETS.forEach(([ticket, label, early, late], place) => {
    const dots = end.circles.filter((circle) => near(circle.x, xOf(place)) && circle.y < 300);
    assert.deepEqual(dots.map((circle) => [circle.r, circle.color, round4(circle.y)]).sort((one, other) => one[0] - other[0]), [[4, DIM, round4(yOf(early))], [5, INK, round4(yOf(late))]], `${ticket}: its two dots`);
    assert.ok(end.written.some((entry) => entry.text === ticket && near(entry.x, xOf(place)) && entry.color === (label === 1 ? INK : DIM)), `${ticket}: named`);
    const band = end.rects.filter((rect) => rect.color === PERSON && rect.h > 100 && rect.x < xOf(place) && rect.x + rect.w > xOf(place));
    assert.equal(band.length, label, `${ticket}: a band exactly for a ticket that needs a person`);
  });
  assert.equal(end.written.filter((entry) => entry.text === 'needs a person').length, 2);
  assert.deepEqual([yOf(0), yOf(1), xOf(0), xOf(1) - xOf(0)], [Y_ZERO, Y_ONE, X0, PITCH]);
  // A dot is on or above the line of the threshold exactly when its ticket is flagged.
  const line = end.rects.find((rect) => rect.h === 1 && near(rect.y, yOf(0.5)));
  assert.ok(line && line.x < xOf(0) && line.x + line.w > xOf(19));
  assert.equal(TICKETS.filter(([, , , late]) => yOf(late) <= line.y).length, 5);
  assert.equal(TICKETS.filter(([, , early]) => yOf(early) <= line.y).length, 0);
  const early = drawn(endOf('intro'));
  assert.deepEqual([early.circles.filter((circle) => circle.r === 4 && circle.y < 300).length, early.circles.filter((circle) => circle.r === 5 && circle.y < 300).length], [20, 0], 'at first only the dots of step 300');
});

test('each loss of each checkpoint is a bar of two parts, and the shorter bar of each pair is the one that is kept', () => {
  const end = drawn(timeline.duration);
  const rows = [['step 300', PLAIN, '0.271  kept', RED], ['step 500', PLAIN, '0.325', DIM], ['step 300', WEIGHTS, '0.930', DIM], ['step 500', WEIGHTS, '0.427  kept', GREEN]];
  rows.forEach(([name, weights, words, color], row) => {
    const chances = name === 'step 300' ? EARLY : LATE;
    const nobody = LABELS.reduce((sum, label, place) => (label === 0 ? sum + crossEntropy(0, chances[place]) : sum), 0);
    const person = LABELS.reduce((sum, label, place) => (label === 1 ? sum + crossEntropy(1, chances[place]) : sum), 0);
    const bar = barAt(end, row);
    assert.deepEqual(bar.parts.map(([partColor]) => partColor), [NOBODY, PERSON], `${name}: the two parts in order`);
    assert.ok(near(bar.parts[0][1], X_BAR) && near(bar.parts[0][2], weights[0] * nobody * SCALE, 1e-3), `${name}: the part of the 18`);
    assert.ok(near(bar.parts[1][1], X_BAR + bar.parts[0][2]) && near(bar.parts[1][2], weights[1] * person * SCALE, 1e-3), `${name}: the part of the 2`);
    assert.deepEqual([bar.words, bar.color], [words, color], `${name}: its mean, and whether it is kept`);
    assert.ok(end.written.some((entry) => entry.text === name && near(entry.x, X_NAME) && near(entry.y, BAR_ROWS[row] + 11)), `${name}: named`);
    // The whole bar is as long as the sum of the weighted losses: 20 times the mean.
    assert.ok(near(bar.parts[0][2] + bar.parts[1][2], 20 * lossWeighted(LABELS, chances, weights) * SCALE, 1e-3));
  });
  const length = (row) => barAt(end, row).parts[0][2] + barAt(end, row).parts[1][2];
  assert.ok(length(0) < length(1) && length(3) < length(2), 'plainly the bar of step 300 is shorter, and with the weights the bar of step 500');
  assert.ok(barAt(end, 0).parts[1][2] > barAt(end, 0).parts[0][2] && barAt(end, 1).parts[1][2] < barAt(end, 1).parts[0][2], 'at step 500 the 18 tickets add more to the plain loss than the 2');
  assert.ok(X_BAR + length(2) < W - 60, 'the longest bar and its number fit');
});

test('the steps come in order: step 300, step 500, the plain loss, the weights, and then the weighted loss', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where = `at ${t.toFixed(2)}`;
    if (now.lateDots > 0) assert.ok(near(now.earlyDots, 20), where);
    if (now.thresholdLine > 0) assert.ok(near(now.lateDots, 20), where);
    if (now.plainBars > 0) assert.equal(now.thresholdLine, 1, where);
    if (now.shippedLine > 0) assert.ok(near(now.plainBars, 2), where);
    if (now.weightsLine > 0) assert.equal(now.shippedLine, 1, `the weights are told after what shipped ${where}`);
    if (now.weightedBars > 0) assert.equal(now.weightsLine, 1, where);
    if (now.ruleLine > 0) assert.ok(near(now.weightedBars, 2), where);
    if (now.practiceLine > 0) assert.equal(now.ruleLine, 1, where);
  }
  const shipped = drawn(endOf('shipped'));
  assert.ok(barAt(shipped, 0) && barAt(shipped, 1) && barAt(shipped, 2) === null && barAt(shipped, 3) === null, 'no weighted bar while what shipped is told');
  assert.ok(!shipped.written.some((entry) => entry.text.startsWith('the weights:')), 'and the weights are not written yet');
  const late = drawn(endOf('late'));
  assert.equal(barAt(late, 0), null, 'the tickets are shown before any loss');
});

test('the final scene holds every dot, all four bars, the weights, and the practice line', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual([end.earlyDots, end.lateDots, end.thresholdLine, end.plainBars, end.shippedLine, end.weightsLine, end.weightedBars, end.ruleLine, end.practiceLine, end.threshold], [20, 20, 1, 2, 1, 1, 2, 1, 1, 0.5]);
  assert.deepEqual([end.keptShipped, end.keptWeighted, end.best, end.weights], ['step 300', 'step 500', { plain: 0.1, weighted: 0.5 }, { nobody: 0.555556, person: 5 }]);
  assert.deepEqual(end.practice.map((row) => [row.power, round4(row.nobody), round4(row.person), round4(row.best), row.kept]), [[0, 1, 1, 0.1, 'step 300'], [0.5, 0.7454, 2.2361, 0.25, 'step 500'], [1, 0.5556, 5, 0.5, 'step 500']]);
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    const values = [now.earlyDots, now.lateDots, now.thresholdLine, now.plainBars, now.shippedLine, now.weightsLine, now.weightedBars, now.ruleLine, now.practiceLine];
    if (before) values.forEach((value, index) => assert.ok(value >= before[index] - 1e-9, `nothing is taken back at ${t}`));
    assert.ok(now.caption.length > 20);
    before = values;
  }
});

test('drawScene writes the results into the finished picture, and runs against a bare 2D context at sampled moments', () => {
  const { ctx, calls, written } = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  written.length = 0;
  drawScene(ctx, scene(timeline.duration));
  for (const needed of ['fillRect', 'fillText', 'arc', 'fill']) assert.ok(calls.has(needed), needed);
  const texts = written.map((entry) => entry.text);
  for (const text of ['twenty tickets, two checkpoints, and two ways to add up the loss', 'the chance of "needs a person" that each checkpoint gives to each ticket', '0', '0.5', '1', 'flagged at this line or above',
    'plain loss', 'weighted loss', 'the weights: 0.56 for each of the 18 tickets that need nobody, and 5.00 for each of the 2 that need a person',
    'as shipped, the plain loss keeps step 300, which flags 0 tickets and finds 0 of 2',
    'with the weights, the loss keeps step 500, which finds 2 of 2 and raises 3 false alarms',
    'practice: with a power of 0.5 the weights are 0.75 and 2.24, one chance does best at 0.25, and step 500 is kept',
    'the loss of the 18 that need nobody', 'the loss of the 2 that need a person']) assert.ok(texts.includes(text), text);
  assert.deepEqual([texts.filter((text) => text === 'step 300').length, texts.filter((text) => text === 'step 500').length, X_LABEL], [3, 3, 28], 'two bars and the key for each checkpoint');
});
