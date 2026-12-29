// The lesson animation must replay the real losses: its trace is compared with
// the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, crossEntropy, classWeights, lossWeighted, bestConstant, flags,
  X_LABEL, X0, PITCH, Y_ZERO, Y_ONE, X_NAME, X_BAR, SCALE, BAR_ROWS, xOf, yOf, W, H, GLIDE } from '../scenarios/weight-the-loss-by-class-frequency/visuals/classWeightsModel.js';
import { DROP, CLOSE_IN, RING_CLOSE, RING_HOLD, RING_FADE } from '../src/viz/lessonMotion.js';
import { near as within, frame } from './helpers/lesson-motion.mjs';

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
// The scene without its motion: every part as the fields of the scene give it, as a reader who has turned motion off
// sees it at every moment, and as every step ends.
const resting = (seconds, of = scene) => ({ ...of(seconds), motion: undefined });
const drawn = (seconds, of = scene) => { const out = recorder(); drawScene(out.ctx, resting(seconds, of)); return out; };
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
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, resting(t));
  written.length = 0;
  drawScene(ctx, resting(timeline.duration));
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

// ---------------------------------------------------------------- motion

const movingAt = (seconds, of = scene) => frame(W, H, of, drawScene, seconds);
const restingAt = (seconds, of = scene) => frame(W, H, (moment) => resting(moment, of), drawScene, seconds);
const when = (kind, local, line = timeline) => line.beats.find((beat) => beat.kind === kind).start + local;
// Every 0.02 s of a step, and its very last moment: the picture in motion and the picture at rest.
const momentsIn = (beat, of = scene) => {
  const out = [];
  const add = (t) => out.push([t, movingAt(t, of), restingAt(t, of)]);
  for (let t = beat.start; t < beat.start + beat.duration - 1e-6; t += 0.02) add(t);
  add(beat.start + beat.duration - 1e-6);
  return out;
};
const oneWay = (values, what) => values.forEach((value, step) => step === 0 || assert.ok(value >= values[step - 1] - 1e-9, `${what} only goes one way`));
// One part through the moments of a step, where it is drawn.
const track = (moments, pick) => moments.map(([t, picture]) => [t, pick(picture)]).filter(([, item]) => item);
// Values that go one way to `to`, slowly at first and at the end, with no jump, the last of them `soon` seconds after
// the first. Gives when they started.
const eased = (items, values, to, what, soon) => {
  const steps = values.slice(1).map((value, k) => Math.abs(value - values[k])), peak = steps.indexOf(Math.max(...steps));
  steps.forEach((step, k) => k === 0 || assert.ok(k <= peak ? step >= steps[k - 1] - 1e-9 : step <= steps[k - 1] + 1e-9, `${what} moves smoothly, with no jump`));
  assert.ok(steps[0] < steps[peak] / 2, `${what} starts slowly, as an eased run does, and not at an even pace`);
  // The moments are 0.02 s apart: the first and the last may each come up to one of them late.
  assert.ok(within(items[values.findIndex((value) => within(value, to))][0] - items[0][0], soon, 0.03), `${what} takes ${soon} seconds`);
  return items[0][0];
};
// A part that rises DROP px into its place at `y` as it fades in, in `soon` seconds. Gives when it came.
const rises = (items, y, what, soon) => {
  const values = items.map(([, item]) => item.y), alphas = items.map(([, item]) => item.alpha);
  assert.ok(values.length > 0, `${what} is drawn`);
  oneWay(values.map((value) => -value), what);
  oneWay(alphas, `${what}, fading in`);
  assert.ok(alphas[0] < 0.2 && alphas.at(-1) === 1 && new Set(values.map((value) => value.toFixed(2))).size >= 5 && within(values[0], y + DROP, 1) && within(values.at(-1), y), `${what} rises from ${y + DROP} to ${y} as it fades in`);
  return eased(items, values, y, what, soon);
};
// A length that grows from nothing to `size` in `soon` seconds. Gives when it started.
const grows = (items, size, what, soon) => {
  const values = items.map(([, value]) => value);
  assert.ok(values.length > 0, `${what} is drawn`);
  oneWay(values, what);
  assert.ok(values[0] < size / 20 && within(values.at(-1), size) && new Set(values.map((value) => value.toFixed(2))).size >= 5, `${what} grows from nothing to ${size}`);
  return eased(items, values, size, what, soon);
};
const textAt = (text, x, y) => (picture) => picture.texts.find((item) => item.alpha > 0 && item.text === text && within(item.x, x) && item.y >= y && item.y <= y + DROP);
const soonAs = (t, kind, local, line = timeline) => assert.ok(within(t, when(kind, local, line), 0.03), `at ${local} seconds into ${kind}, not at ${t}`);
// Whatever does not move in a step is drawn as at rest: every text, box and path for which `moves` is false, and no
// ring where `moves` lets none through.
const still = (moments, moves = () => false) => {
  const kept = (picture) => JSON.stringify(['texts', 'rects', 'paths'].map((kind) => picture[kind].filter((item) => !moves(item, kind))));
  for (const [t, moving, rest] of moments) assert.equal(kept(moving), kept(rest), `what does not move is drawn as at rest at ${t.toFixed(2)}`);
};
// The dot of radius r and colour `color` of the ticket at `place` on the chart, if it is drawn: its middle and how solid.
const dotOf = (place, r, color) => (picture) => {
  const found = picture.paths.find((item) => item.kind === 'fill' && item.color === color && item.alpha > 0 && within(item.box[0] + r, xOf(place)) && within(item.box[2] - item.box[0], 2 * r) && item.box[3] < 300);
  return found && { y: (found.box[1] + found.box[3]) / 2, alpha: found.alpha };
};
// A dot that goes from the height `from` to the height `to` in GLIDE seconds, one way, eased, and fades in as the dot
// at rest does, at every moment. Gives when it came.
const glides = (moments, place, r, color, from, to, what) => {
  const find = dotOf(place, r, color), items = track(moments, find), values = items.map(([, item]) => item.y);
  assert.ok(values.length > 0, `${what} is drawn`);
  assert.ok(moments.every(([, moving, rest]) => Boolean(find(moving)) === Boolean(find(rest)) && (!find(moving) || find(moving).alpha === find(rest).alpha)), `${what} fades in as the dot at rest does`);
  oneWay(values.map((value) => (to > from ? value : -value)), what);
  assert.ok(within(values[0], from, 0.5) && within(values.at(-1), to) && new Set(values.map((value) => value.toFixed(2))).size >= 5, `${what} goes from ${from} to ${to}`);
  return eased(items, values, to, what, GLIDE);
};
// The two parts of the bar in a row as it is drawn, if it is.
const barIn = (picture, row) => { const parts = picture.rects.filter((rect) => rect.h === 14 && rect.y === BAR_ROWS[row] && rect.alpha > 0); return parts.length === 2 ? parts : null; };
// The bar in a row grows from its start in 0.8 seconds, eased, as it fades in, from `from` seconds into its step: the
// part of the tickets that need nobody first and then the part of those that need a person, with its words riding at
// its end; its words and its names rise in with it.
const barGrows = (moments, kind, row, from, names) => {
  const rest = barAt(drawn(endOf(kind)), row), [nobody, person] = rest.parts.map(([, , wide]) => wide), y = BAR_ROWS[row] + 11;
  for (const [t, picture] of moments) {
    const parts = barIn(picture, row);
    if (!parts) continue;
    assert.ok(parts[0].color === NOBODY && parts[1].color === PERSON && parts[0].x === X_BAR && within(parts[1].x, X_BAR + parts[0].w) && (parts[1].w === 0 || within(parts[0].w, nobody)) && parts[0].w <= nobody + 1e-9,
      `row ${row}: the part of the 18 fills before the part of the 2 at ${t.toFixed(2)}`);
    const words = picture.texts.find((item) => item.alpha > 0 && item.text === rest.words && item.y >= y && item.y <= y + DROP);
    assert.ok(words && within(words.x, X_BAR + parts[0].w + parts[1].w + 8), `row ${row}: the words ride at the end of the bar at ${t.toFixed(2)}`);
  }
  soonAs(grows(track(moments, (picture) => { const parts = barIn(picture, row); return parts && parts[0].w + parts[1].w; }), nobody + person, `the bar of row ${row}`, 0.8), kind, from);
  rises(track(moments, (picture) => picture.texts.find((item) => item.alpha > 0 && item.text === rest.words && item.y >= y && item.y <= y + DROP)), y, `the words of row ${row}`, 0.8);
  for (const [text, x] of names) soonAs(rises(track(moments, textAt(text, x, y)), y, `${text} in row ${row}`, 0.8), kind, from);
};
// The ring drawn around [x, y, w, h], if one is: a stroke with the middle of that box.
const ringAround = ([x, y, w, h]) => (picture) => picture.paths.find((item) => item.kind === 'stroke' && within(item.box[0] + item.box[2], 2 * x + w) && within(item.box[1] + item.box[3], 2 * y + h));
// Rings [box, moment, colour], each from its moment in the step that begins at `start`: it closes from CLOSE_IN px out in
// RING_CLOSE seconds, holds, fades, and is gone RING_HOLD + RING_FADE seconds after it came; and at every moment there
// are as many rings as have come and are not yet gone.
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
    assert.equal(picture.paths.filter((item) => item.kind === 'stroke').length, live.filter((since) => since > 0 && since < RING_HOLD + RING_FADE).length, `${what}: as many rings as have come and are not gone at ${t.toFixed(2)}`);
  }
};
// The rings of a run in a step, worked out from its input and its picture at rest: white on each dot of step 500 at or
// above the threshold, as the threshold comes; and a ring on the words of each loss that is kept, red for the plain
// loss and green for the weighted one, as its line comes, around the words at the end of the bar at rest.
const ringsOf = (given, kind, of = scene) => {
  if (kind === 'late') return given.tickets.flatMap(([, , , late], place) => (late >= given.threshold ? [[[xOf(place) - 9, yOf(late) - 9, 18, 18], 3.25, INK]] : []));
  const rest = drawn(1e9, of);
  return (kind === 'shipped' ? [0, 1] : [2, 3]).flatMap((row) => {
    const bar = barAt(rest, row);
    assert.ok(11 * 6.3 < 78 - 8, 'the ring is wide enough for the words and the word kept');
    return bar.words.endsWith('  kept') ? [[[bar.parts[1][1] + bar.parts[1][2] + 4, BAR_ROWS[row] - 1, 78, 17], 3.2, kind === 'shipped' ? RED : GREEN]] : [];
  });
};
const rounded = (rings) => rings.map(([box, local, color]) => [box.map((value) => Math.round(value * 100) / 100), local, color]);
const stroked = (item, kind) => kind === 'paths' && item.kind === 'stroke';
const LINE_OF = { shipped: 'as shipped, the plain loss keeps step 300, which flags 0 tickets and finds 0 of 2', rule: 'with the weights, the loss keeps step 500, which finds 2 of 2 and raises 3 false alarms',
  weights: 'the weights: 0.56 for each of the 18 tickets that need nobody, and 5.00 for each of the 2 that need a person', practice: 'practice: with a power of 0.5 the weights are 0.75 and 2.24, one chance does best at 0.25, and step 500 is kept' };

test('in motion each dot of step 300 goes up from the zero line to its chance as it fades in, one ticket after another, and nothing else moves', () => {
  assert.deepEqual([GLIDE, DROP, CLOSE_IN, RING_CLOSE, RING_HOLD + RING_FADE], [0.6, 8, 6, 0.3, 0.75], 'a dot glides in 0.6 seconds; a text rises 8 px; a ring closes from 6 px out in 0.3 seconds and is gone after 0.75');
  const moments = momentsIn(beatOf('intro'));
  EARLY.forEach((chance, place) => soonAs(glides(moments, place, 4, DIM, Y_ZERO, yOf(chance), `the dot of ${TICKETS[place][0]} at step 300`), 'intro', 0.5 + 2 * place / 20));
  still(moments, (item, kind) => kind === 'paths' && item.color === DIM && item.box[3] < 300);
});

test('in motion each dot of step 500 goes from the chance of step 300 to its own, the threshold grows across the chart, and a white ring closes on each dot it flags', () => {
  const moments = momentsIn(beatOf('late'));
  LATE.forEach((chance, place) => soonAs(glides(moments, place, 5, INK, yOf(EARLY[place]), yOf(chance), `the dot of ${TICKETS[place][0]} at step 500`), 'late', 0.5 + 2 * place / 20));
  soonAs(grows(track(moments, (picture) => picture.rects.find((rect) => rect.h === 1 && rect.color === DIM && rect.alpha > 0 && rect.x === X0 - 16 && rect.y === yOf(0.5))?.w), 19 * PITCH + 32, 'the threshold', 0.6), 'late', 2.6);
  soonAs(rises(track(moments, textAt('flagged at this line or above', X0 - 10, yOf(0.5) + 12)), yOf(0.5) + 12, 'the words of the threshold', 0.6), 'late', 2.6);
  const expected = ringsOf(data, 'late');
  assert.deepEqual(rounded(expected), [[[187, 119.5, 18, 18], 3.25, INK], [[339, 113, 18, 18], 3.25, INK], [[491, 119.5, 18, 18], 3.25, INK], [[643, 119.5, 18, 18], 3.25, INK], [[757, 119.5, 18, 18], 3.25, INK]], 'the five flagged dots: t03, t07, t11, t15 and t18');
  ringsOn(moments, expected, beatOf('late').start, 'the flagged dots');
  still(moments, (item, kind) => stroked(item, kind) || (kind === 'paths' && item.color === INK && item.box[3] < 300) || (kind === 'rects' && item.h === 1 && item.color === DIM) || (kind === 'texts' && item.text === 'flagged at this line or above'));
});

test('in motion each bar of the plain loss grows from its start, the part of the eighteen first, with its words at its end, and a red ring closes on the plain loss that is kept', () => {
  const moments = momentsIn(beatOf('shipped'));
  barGrows(moments, 'shipped', 0, 0.6, [['plain loss', X_LABEL], ['step 300', X_NAME]]);
  barGrows(moments, 'shipped', 1, 1.4, [['step 500', X_NAME]]);
  soonAs(rises(track(moments, textAt(LINE_OF.shipped, X_LABEL, 366)), 366, 'the line of what shipped', 0.5), 'shipped', 3.2);
  const expected = ringsOf(data, 'shipped');
  assert.deepEqual(rounded(expected), [[[356.37, 245, 78, 17], 3.2, RED]], 'a red ring on 0.271 kept, the plain loss of step 300');
  ringsOn(moments, expected, beatOf('shipped').start, 'the plain loss that is kept');
  still(moments, (item, kind) => stroked(item, kind) || (kind === 'rects' && item.h === 14) || (kind === 'texts' && item.y > 250 && item.y < 290) || (kind === 'texts' && item.text === LINE_OF.shipped));
});

test('in motion the line of the weights rises in, and nothing else moves', () => {
  const moments = momentsIn(beatOf('weights'));
  soonAs(rises(track(moments, textAt(LINE_OF.weights, X_LABEL, 296)), 296, 'the line of the weights', 0.6), 'weights', 0.6);
  still(moments, (item, kind) => kind === 'texts' && item.text === LINE_OF.weights);
});

test('in motion each bar of the weighted loss grows from its start, the part of the eighteen first, and a green ring closes on the weighted loss that is kept', () => {
  const moments = momentsIn(beatOf('rule'));
  barGrows(moments, 'rule', 2, 0.6, [['weighted loss', X_LABEL], ['step 300', X_NAME]]);
  barGrows(moments, 'rule', 3, 1.4, [['step 500', X_NAME]]);
  soonAs(rises(track(moments, textAt(LINE_OF.rule, X_LABEL, 384)), 384, 'the line of the rule', 0.5), 'rule', 3.2);
  const expected = ringsOf(data, 'rule');
  assert.deepEqual(rounded(expected), [[[450.12, 325, 78, 17], 3.2, GREEN]], 'a green ring on 0.427 kept, the weighted loss of step 500');
  ringsOn(moments, expected, beatOf('rule').start, 'the weighted loss that is kept');
  still(moments, (item, kind) => stroked(item, kind) || (kind === 'rects' && item.h === 14 && item.y > 300) || (kind === 'texts' && item.y > 310 && item.y < 350) || (kind === 'texts' && item.text === LINE_OF.rule));
});

test('in motion the totals stand still, and the line of the practice rises in', () => {
  still(momentsIn(beatOf('totals')));
  const moments = momentsIn(beatOf('practice'));
  soonAs(rises(track(moments, textAt(LINE_OF.practice, X_LABEL, 402)), 402, 'the line of the practice', 0.5), 'practice', 0.6);
  still(moments, (item, kind) => kind === 'texts' && item.text === LINE_OF.practice);
});

test('with motion off nothing moves: every text, box and dot drawn at any moment stands where it stands when one of the steps ends, and no ring is drawn', () => {
  const place = { texts: (item) => [item.text, item.x, item.y], rects: (item) => [item.x, item.y, item.w, item.h], paths: (item) => [item.kind, ...item.box] };
  const known = Object.fromEntries(Object.keys(place).map((key) => [key, new Set()]));
  for (const beat of timeline.beats) {
    const end = restingAt(beat.start + beat.duration - 1e-6);
    for (const [key, of] of Object.entries(place)) end[key].forEach((item) => known[key].add(JSON.stringify(of(item))));
  }
  for (let t = 0; t <= timeline.duration + 1e-9; t += 0.05) {
    const picture = restingAt(Math.min(t, timeline.duration));
    assert.ok(picture.paths.every((item) => item.kind === 'fill'), `no ring at ${t.toFixed(2)} s`);
    for (const [key, of] of Object.entries(place)) {
      for (const item of picture[key]) if (item.alpha > 0) assert.ok(known[key].has(JSON.stringify(of(item))), `${key} at ${t.toFixed(2)} s: ${JSON.stringify(of(item))} stands where it stands when a step ends`);
    }
  }
});

test('every step ends on the picture at rest: every dot in its place, every bar whole, and no ring', () => {
  const picture = (out) => JSON.stringify([out.rects, out.strokes, out.texts, out.paths]);
  for (const beat of timeline.beats) {
    const end = beat.start + beat.duration - 1e-6;
    assert.deepEqual([scene(end).motion.rings, scene(end).motion.early.every((value) => value === 1), scene(end).motion.late.every((value) => value === (beat.kind === 'intro' ? 0 : 1))], [[], true, true], `${beat.kind}: every glide has ended`);
    assert.equal(picture(movingAt(end)), picture(restingAt(end)), `${beat.kind}: the moving picture ends on the picture at rest`);
  }
});

test('for other inputs too (a threshold of 0.2, the two checkpoints swapped, and the first ten tickets) every step ends on the picture at rest, each dot of step 500 glides from its chance at step 300 at the turn of its own count, and the rings follow the threshold and the losses that are kept', () => {
  const picture = (out) => JSON.stringify([out.rects, out.strokes, out.texts, out.paths]);
  const swapped = { ...data, tickets: data.tickets.map(([ticket, label, early, late]) => [ticket, label, late, early]) };
  const cases = [[{ ...data, threshold: 0.2 }, 17, 'step 300', 'step 500'], [swapped, 0, 'step 500', 'step 300'], [{ ...data, tickets: data.tickets.slice(0, 10) }, 2, 'step 300', 'step 500']];
  for (const [given, flagged, plainKept, weightedKept] of cases) {
    const traced = buildTrace(given), line = buildTimeline(traced), of = (seconds) => sceneAt(line, traced, given, seconds);
    assert.deepEqual([traced.keptShipped, traced.keptWeighted], [plainKept, weightedKept], 'the input keeps what it should');
    for (const beat of line.beats) {
      const end = beat.start + beat.duration - 1e-6;
      assert.equal(picture(frame(W, H, of, drawScene, end)), picture(frame(W, H, (moment) => resting(moment, of), drawScene, end)), `${beat.kind}: the picture at rest`);
    }
    const late = momentsIn(line.beats[1], of);
    given.tickets.forEach(([ticket, , early, chance], place) => soonAs(glides(late, place, 5, INK, yOf(early), yOf(chance), `the dot of ${ticket} at step 500`), 'late', 0.5 + 2 * place / given.tickets.length, line));
    const expected = ringsOf(given, 'late');
    assert.equal(expected.length, flagged, 'the dots at or above the threshold');
    ringsOn(late, expected, line.beats[1].start, 'the flagged dots');
    for (const [kind, index, row] of [['shipped', 2, plainKept === 'step 300' ? 0 : 1], ['rule', 4, weightedKept === 'step 300' ? 2 : 3]]) {
      const rings = ringsOf(given, kind, of);
      assert.deepEqual(rings.map(([box]) => box[1]), [BAR_ROWS[row] - 1], `${kind}: the ring is on the row of the loss that is kept`);
      ringsOn(momentsIn(line.beats[index], of), rings, line.beats[index].start, `${kind}: the loss that is kept`);
    }
  }
});
