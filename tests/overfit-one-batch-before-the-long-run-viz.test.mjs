// The lesson animation must replay the real training: its trace is compared
// with the fixture the Python suite derives from solution.py,
// practice_answer.py, and starter.py, its timeline must be a reading pace,
// and its scenes must stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, predict, lossOf, slopesOf, stepAsShipped, step, overfit, needed, three, two, stepX, lossY,
  PLOT, LOSS_HIGH, X_NOTE, X_STEP, X_SHIPPED, X_REPAIRED, TABLE_TOP, TABLE_ROW, W, H } from '../scenarios/overfit-one-batch-before-the-long-run/visuals/oneBatchModel.js';

const at = (relative) => new URL(`../scenarios/overfit-one-batch-before-the-long-run/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(at('batch.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(at('expected-trace.json'), 'utf8'));
const output = fs.readFileSync(at('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(at('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const endOf = (kind) => beatOf(kind).start + beatOf(kind).duration - 0.01;
const BATCH = data.batch;
const STEPS = data.steps;
const INK = '#e9edf6', DIM = '#9aa5bd', TRACK = '#33405c', GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const near = (first, second, by = 1e-6) => Math.abs(first - second) < by;
const fine = (value) => Math.round(value * 1000) / 1000;
// The loss another way: for each example the log of 1 plus e to the minus score, with the sign of the score turned
// for a label of 0. And the slopes another way: measured, by nudging each weight a little up and a little down.
const lossAnother = (weights, batch) => batch.reduce((sum, [features, label]) => { const score = weights[2] + weights[0] * features[0] + weights[1] * features[1]; return sum + Math.log1p(Math.exp(label === 1 ? -score : score)); }, 0) / batch.length;
const slopesAnother = (weights, batch) => weights.map((unused, place) => { const up = [...weights]; const down = [...weights]; up[place] += 1e-6; down[place] -= 1e-6; return (lossAnother(up, batch) - lossAnother(down, batch)) / 2e-6; });
// Seeded weights and batches.
function seeded(seed) {
  let state = seed;
  const next = () => { state = (state * 1103515245 + 12345) % 2147483648; return (Math.floor(state / 65536) % 10000) / 10000; };
  return { weights: () => [next() * 8 - 4, next() * 8 - 4, next() * 8 - 4], batch: () => Array.from({ length: 8 }, () => { const first = next(); const second = next(); return [[first, second], first > second ? 1 : 0]; }) };
}
// A context that writes down what is drawn: texts, lines through several points, and dots, with their color.
function recorder() {
  const calls = new Set();
  const written = [];
  const paths = [];
  const dots = [];
  const state = { globalAlpha: 1 };
  let arc = null;
  let points = [];
  const ctx = new Proxy({}, {
    get: (target, name) => (name === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(name));
      if (name === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle, alpha: state.globalAlpha, align: state.textAlign });
      if (name === 'beginPath') { arc = null; points = []; }
      if (name === 'arc') arc = { x: args[0], y: args[1], r: args[2] };
      if (name === 'moveTo' || name === 'lineTo') points.push([args[0], args[1]]);
      if (name === 'fill' && arc) dots.push({ ...arc, color: state.fillStyle, alpha: state.globalAlpha });
      if (name === 'stroke' && points.length > 1) paths.push({ points, color: state.strokeStyle, width: state.lineWidth, alpha: state.globalAlpha });
      return undefined;
    }),
    set: (target, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written, paths, dots };
}
const drawn = (seconds) => { const out = recorder(); drawScene(out.ctx, scene(seconds)); return out; };
// Where a step stands across and a loss stands upward, worked out here from the scale: 1.7 units of the drawing for
// a step, and 300 for a loss of 1.
const X = (count) => 90 + 1.7 * count;
const Y = (loss) => 336 - 300 * loss;
const curveOf = (picture, color) => picture.paths.filter((path) => path.color === color && path.points[0][1] < 376);
const plotDots = (picture, color) => picture.dots.filter((dot) => dot.color === color && dot.y < 376).map((dot) => [fine(dot.x), fine(dot.y), dot.r]);
const tableOf = (picture, x) => picture.written.filter((entry) => entry.x === x && entry.y >= TABLE_TOP && entry.y < 376 && entry.align === 'right').map((entry) => [entry.text, entry.y, entry.color]);
const results = (picture) => picture.written.filter((entry) => entry.y > 376 && entry.y < 430);
const stepsAt = (kind, local) => Math.floor(Math.max(0, Math.min(1, (local - 0.5) / 3.4)) * STEPS);

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual([trace.shipped.length, trace.repaired.length, [...new Set(trace.shipped)], trace.shown.map((count) => trace.repaired[count]), trace.shippedGoes, trace.repairedGoes, trace.practice], [301, 301, [0.693147], [0.693147, 0.659259, 0.445048, 0.279673, 0.126179, 0.072345, 0.041047], false, true, { repaired: 101, shipped: null }]);
  const draw = seeded(111);
  for (let round = 0; round < 300; round += 1) {
    const weights = draw.weights();
    const batch = round % 2 === 0 ? BATCH : draw.batch();
    for (const [features] of batch) {
      const total = weights[2] + weights[0] * features[0] + weights[1] * features[1];
      assert.ok(near(predict(weights, features), 1 / (1 + Math.exp(-total)), 1e-12) && near(predict(weights, features) + predict(weights.map((weight) => -weight), features), 1, 1e-12), 'the chance, and the chance of the other label');
    }
    assert.ok(near(lossOf(weights, batch, data.tiny), lossAnother(weights, batch), 1e-9), `the loss of ${weights}`);
    slopesOf(weights, batch).forEach((slope, place) => assert.ok(near(slope, slopesAnother(weights, batch)[place], 1e-5), `the slopes of ${weights}`));
    const after = step(weights, batch, 0.5);
    assert.ok(after !== weights && after.every((weight, place) => near(weight, weights[place] - 0.5 * slopesAnother(weights, batch)[place], 1e-5)) && lossAnother(after, batch) <= lossAnother(weights, batch) + 1e-9, 'a new list, each weight moved against its slope');
    const kept = [...weights];
    assert.ok(stepAsShipped(weights, batch, 0.5) === weights && weights.every((weight, place) => weight === kept[place]), 'as shipped the same list comes back, with the same numbers in it');
  }
  assert.deepEqual([predict([0, 0, 0], [0.9, 0.2]), predict([0, 0, 800], [0, 0]), predict([0, 0, -800], [0, 0]), predict([0, 0, 5000], [0, 0]), fine(lossOf([-5000, 5000, 0], BATCH, data.tiny)), fine(-Math.log(data.tiny))], [0.5, 1, 0, 1, 27.631, 27.631], 'no total is too large or too small, and the loss has a ceiling');
  const losses = overfit(step, data, STEPS);
  assert.deepEqual([losses.length, losses.every((loss, count) => count === 0 || loss < losses[count - 1]), needed(step, data, STEPS), losses.findIndex((loss) => loss < data.bar), needed(stepAsShipped, data, STEPS), needed(step, data, 101), needed(step, data, 100), needed(step, data, 0)], [301, true, 101, 101, null, 101, null, null],
    'the loss falls at every step, and the count of the practice answer is the first step under the bar');
  // Other settings, in which the answers fall another way: a rate of 0 cannot learn, and a higher bar is reached sooner.
  const still = buildTrace({ ...data, rate: 0 });
  const easy = buildTrace({ ...data, bar: 0.69 });
  assert.deepEqual([still.repairedGoes, still.practice, easy.shippedGoes, easy.repairedGoes, easy.practice], [false, { repaired: null, shipped: null }, false, true, { repaired: 1, shipped: null }]);
  const words = buildTimeline(still).beats.map((beat) => beat.caption).join(' ');
  assert.deepEqual([words.includes('It ends over the bar, so the check says stop.'), words.includes('Here the loss is not under the bar after 300 steps.'), words.includes('null')], [true, true, false], 'a loop that never gets under the bar has its own words');
  const drawnStill = recorder();
  drawScene(drawnStill.ctx, sceneAt(buildTimeline(still), still, data, 999));
  assert.ok(drawnStill.written.some((entry) => entry.text === 'repaired: the loss is 0.693 after 300 steps, not under the bar: stop') && drawnStill.written.some((entry) => entry.text === 'practice: a working loop is not under the bar after 300 steps') && drawnStill.paths.every((path) => path.color !== AMBER || path.points[0][1] > 400));
  assert.deepEqual([BATCH.length, BATCH.map(([, label]) => label), data.rate, STEPS, data.bar, data.shown, three(0.0996), two(0.1)], [8, [1, 1, 1, 1, 0, 0, 0, 0], 1, 300, 0.1, [0, 1, 10, 25, 75, 150, 300], '0.100', '0.10'], 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['start', 'shipped', 'stop', 'repaired', 'go', 'totals', 'practice']);
});

test('captions state the measured results, in the names the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['One batch of 8 examples. Before any step every chance is one half, and the loss on the batch is 0.693', 'gets under the bar of 0.10', 'As shipped: 300 steps on the same batch, and the loss is 0.693 after every one of them',
    'The loss is not under the bar, so the check says stop. A loop that cannot learn 8 examples will not learn from all of them', 'The loss falls: 0.445 after 10 steps, 0.126 after 75, and 0.041 after 300', 'It ends under the bar, so the check says go: the long run can start',
    '0.693 with the step that shipped, and 0.041 with the step repaired', 'The loss is first under the bar after 101 steps. The loop that shipped never gets there']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ['one batch of 8 examples, 300 steps on that batch alone, and a bar of 0.10 for the loss', '10          0.693       0.445', '75          0.693       0.126', '300         0.693       0.041',
    'as shipped: the loss is 0.693 after 300 steps, not under the bar: stop, this loop cannot learn', 'repaired: the loss is 0.041 after 300 steps, under the bar: go']) assert.ok(output.includes(printed), printed);
  for (const printed of ['repaired: under the bar after 101 steps', 'as shipped: not under the bar after 300 steps']) assert.ok(practiceOutput.includes(printed), printed);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('before any step the picture has its axes, the bar, and one dot for both loops at 0.693', () => {
  const start = drawn(endOf('start'));
  assert.deepEqual(start.paths.filter((path) => path.color === TRACK).map((path) => path.points.map(([px, py]) => [px, fine(py)])), [0, 0.2, 0.4, 0.6, 0.8].map((loss) => [[PLOT.left, fine(Y(loss))], [PLOT.right, fine(Y(loss))]]), 'a line for every fifth of the loss');
  assert.deepEqual([start.written.filter((entry) => entry.x === PLOT.left - 8).map((entry) => [entry.text, fine(entry.y)]), start.written.filter((entry) => entry.y === PLOT.bottom + 18).map((entry) => [entry.text, fine(entry.x)])],
    [[['0.0', 340], ['0.2', 280], ['0.4', 220], ['0.6', 160], ['0.8', 100]], [['0', 90], ['100', 260], ['200', 430], ['300', 600], ['steps', 614]]]);
  assert.deepEqual([curveOf(start, INK).map((path) => path.points.map(([px, py]) => [px, fine(py)])), start.written.filter((entry) => entry.text === 'the bar: 0.10').map((entry) => [fine(entry.x), fine(entry.y), entry.color])], [[[[PLOT.left, 306], [PLOT.right, 306]]], [[fine(X(120)), 300, INK]]], 'the bar is a line at a loss of 0.10');
  assert.deepEqual([plotDots(start, INK), start.written.filter((entry) => entry.text.endsWith('before any step')).map((entry) => [entry.text, fine(entry.x), fine(entry.y)])], [[[90, fine(Y(0.693147)), 3]], [['0.693 before any step', 100, fine(Y(0.693147) - 8)]]], 'one dot at step 0, at a loss of 0.693');
  assert.deepEqual([tableOf(start, X_STEP).map(([text]) => text), tableOf(start, X_SHIPPED).length, tableOf(start, X_REPAIRED).length, start.written.filter((entry) => entry.y === TABLE_TOP - TABLE_ROW).map((entry) => [entry.text, entry.x, entry.color])],
    [['0', '1', '10', '25', '75', '150', '300'], 0, 0, [['after step', X_STEP, DIM], ['as shipped', X_SHIPPED, RED], ['repaired', X_REPAIRED, GREEN]]], 'the table has its steps and no losses yet');
  assert.deepEqual([curveOf(start, RED).length, curveOf(start, GREEN).length, stepX(trace, 0), stepX(trace, 300), lossY(0), lossY(0.8), lossY(5), LOSS_HIGH], [0, 0, X(0), X(300), Y(0), fine(Y(0.8)), PLOT.top, 0.8], 'a loss over the top of the picture is drawn at its top');
  assert.ok(PLOT.right + 8 < X_STEP - 10 * 6.3 * 1.1 && X_STEP + 10 < X_SHIPPED - 10 * 6.3 * 1.1 && X_SHIPPED + 10 < X_REPAIRED - 8 * 6.3 * 1.1 && X_REPAIRED + 12 < W && TABLE_TOP + 6 * TABLE_ROW + 30 < 376 && PLOT.bottom + 32 + 4 < 376, 'the picture and the table stand clear of each other');
});

test('as shipped the loss is a level line: the same after every step, and the check says stop', () => {
  const local = 0.5 + 1.71;      // a moment that is not on the edge of a step
  const half = drawn(beatOf('shipped').start + local);
  const count = stepsAt('shipped', local);
  assert.deepEqual([count, curveOf(half, RED).map((path) => [path.points.length, path.width, path.points.every(([px, py], place) => near(px, X(place)) && near(py, Y(0.693147)))]), plotDots(half, RED)], [150, [[151, 1.5, true]], [[fine(X(150)), fine(Y(0.693147)), 3]]],
    'halfway, 150 steps are drawn, every one at the height of the first');
  assert.deepEqual(tableOf(half, X_SHIPPED), [0, 1, 10, 25, 75, 150].map((step, row) => ['0.693', TABLE_TOP + row * TABLE_ROW, RED]), 'the table fills in as the steps go by');
  const end = drawn(endOf('shipped'));
  assert.deepEqual([curveOf(end, RED)[0].points.length, new Set(curveOf(end, RED)[0].points.map(([, py]) => fine(py))).size, tableOf(end, X_SHIPPED).length, end.written.filter((entry) => entry.text.startsWith('as shipped: 0.693')).length], [301, 1, 7, 0]);
  const stop = drawn(endOf('stop'));
  assert.deepEqual(stop.written.filter((entry) => entry.text.startsWith('as shipped: 0.693')).map((entry) => [entry.text, entry.x, fine(entry.y), entry.color, entry.align]), [['as shipped: 0.693: stop', PLOT.right - 4, fine(Y(0.693147) + 16), RED, 'right']], 'the verdict stands under the end of the line');
  assert.ok(Y(0.693147) < Y(data.bar) - 100 && curveOf(stop, GREEN).length === 0, 'the line lies far over the bar, and the repaired loop has not begun');
});

test('repaired, the loss falls at every step, crosses the bar, and the check says go', () => {
  const local = 0.5 + 1.71;      // a moment that is not on the edge of a step
  const half = drawn(beatOf('repaired').start + local);
  assert.deepEqual([curveOf(half, GREEN).map((path) => [path.points.length, path.width]), curveOf(half, GREEN)[0].points.every(([px, py], count) => near(px, X(count)) && near(py, Y(trace.repaired[count]))), plotDots(half, GREEN)], [[[151, 1.5]], true, [[fine(X(150)), fine(Y(trace.repaired[150])), 3]]],
    'halfway, the curve has reached step 150, each point at the loss after that step');
  assert.deepEqual(tableOf(half, X_REPAIRED), [['0.693', TABLE_TOP, GREEN], ['0.659', TABLE_TOP + TABLE_ROW, GREEN], ['0.445', TABLE_TOP + 2 * TABLE_ROW, GREEN], ['0.280', TABLE_TOP + 3 * TABLE_ROW, GREEN], ['0.126', TABLE_TOP + 4 * TABLE_ROW, GREEN], ['0.072', TABLE_TOP + 5 * TABLE_ROW, GREEN]]);
  const end = drawn(endOf('repaired'));
  const curve = curveOf(end, GREEN)[0].points;
  assert.deepEqual([curve.length, curve.every(([, py], count) => count === 0 || py > curve[count - 1][1]), curve[100][1] < Y(data.bar), curve[101][1] > Y(data.bar), fine(curve[300][1]), tableOf(end, X_REPAIRED).at(-1)], [301, true, true, true, fine(Y(0.041047)), ['0.041', TABLE_TOP + 6 * TABLE_ROW, GREEN]],
    'the curve falls at every step, is over the bar at step 100 and under it at step 101, and ends at 0.041');
  assert.equal(end.written.filter((entry) => entry.text.startsWith('repaired: 0.041')).length, 0, 'its verdict waits for its own step');
  const go = drawn(endOf('go'));
  assert.deepEqual(go.written.filter((entry) => entry.text.startsWith('repaired: 0.041')).map((entry) => [entry.text, entry.x, fine(entry.y), entry.color, entry.align]), [['repaired: 0.041: go', PLOT.right - 4, fine(Y(0.041047) - 24), GREEN, 'right']]);
  assert.deepEqual([curveOf(go, RED)[0].points.length, plotDots(go, RED), plotDots(go, GREEN)], [301, [[fine(X(300)), fine(Y(0.693147)), 3]], [[fine(X(300)), fine(Y(0.041047)), 3]]], 'both loops are drawn to their last step');
});

test('the steps come in order: the start, the loop that shipped, its verdict, the loop repaired, its verdict, and the results', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where = `at ${t.toFixed(2)}`;
    assert.ok(now.shippedSteps >= 0 && now.shippedSteps <= 300 && now.repairedSteps >= 0 && now.repairedSteps <= 300 && Number.isInteger(now.shippedSteps) && Number.isInteger(now.repairedSteps), where);
    if (now.shippedSteps > 0) assert.equal(now.start, 1, where);
    if (now.shippedVerdict > 0) assert.equal(now.shippedSteps, 300, where);
    if (now.repairedSteps > 0) assert.equal(now.shippedVerdict, 1, where);
    if (now.repairedVerdict > 0) assert.equal(now.repairedSteps, 300, where);
    if (now.shippedLine > 0) assert.equal(now.repairedVerdict, 1, where);
    if (now.ruleLine > 0) assert.equal(now.shippedLine, 1, where);
    if (now.practiceLine > 0) assert.equal(now.ruleLine, 1, where);
  }
  // A loss is written in the table only when its step has been drawn, and a verdict only for a loop drawn to its end.
  for (let t = 0; t <= timeline.duration; t += 0.1) {
    const picture = drawn(t);
    const where = `at ${t.toFixed(1)}`;
    for (const [color, x, verdict] of [[RED, X_SHIPPED, 'as shipped: 0.693'], [GREEN, X_REPAIRED, 'repaired: 0.041']]) {
      const curve = curveOf(picture, color)[0];
      const reached = curve ? curve.points.length - 1 : 0;
      assert.equal(tableOf(picture, x).length, reached === 0 ? 0 : data.shown.filter((count) => count <= reached).length, where);
      if (picture.written.some((entry) => entry.text.startsWith(verdict))) assert.equal(reached, 300, where);
    }
    assert.equal(picture.paths.some((path) => path.color === AMBER && path.points[0][1] < 376), results(picture).some((entry) => entry.color === AMBER), where);
  }
  const totals = drawn(beatOf('totals').start + 1.2);
  assert.deepEqual(results(totals).map((entry) => entry.color), [RED], 'the result as shipped comes before the result of the repaired loop');
  assert.deepEqual([results(drawn(endOf('go'))).length, results(drawn(endOf('totals'))).map((entry) => entry.color)], [0, [RED, GREEN]], 'no result stands there before both verdicts, and the practice variation waits for its own step');
});

test('the final scene holds both curves, the table, and the three results, and drawScene runs against a bare 2D context at sampled moments', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual([end.start, end.shippedSteps, end.shippedVerdict, end.repairedSteps, end.repairedVerdict, end.shippedLine, end.ruleLine, end.practiceLine], [1, 300, 1, 300, 1, 1, 1, 1]);
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    const values = [now.start, now.shippedSteps, now.shippedVerdict, now.repairedSteps, now.repairedVerdict, now.shippedLine, now.ruleLine, now.practiceLine];
    if (before) values.forEach((value, index) => assert.ok(value >= before[index] - 1e-9, `nothing is taken back at ${t}`));
    assert.ok(now.caption.length > 20);
    before = values;
  }
  const { ctx, calls, written } = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  written.length = 0;
  drawScene(ctx, scene(timeline.duration));
  for (const needs of ['fillRect', 'fillText', 'arc', 'fill', 'stroke', 'moveTo', 'lineTo']) assert.ok(calls.has(needs), needs);
  const texts = written.map((entry) => entry.text);
  for (const text of ['can this loop learn at all? one batch, a few hundred steps, and the loss on that same batch', 'steps across, and the loss on the batch upward; a loop that works gets under the bar of 0.10',
    'as shipped: the loss is 0.693 after 300 steps, not under the bar: stop, this loop cannot learn', 'repaired: the loss is 0.041 after 300 steps, under the bar: go',
    'practice: the repaired loop is under the bar after 101 steps, and the loop that shipped never', 'the bar: 0.10', 'as shipped: 0.693: stop', 'repaired: 0.041: go', 'the step that shipped', 'the step repaired', 'the bar', 'practice: the first step under the bar']) assert.ok(texts.includes(text), text);
  assert.deepEqual(written.filter((entry) => entry.y > 376 && entry.y < 430).map((entry) => [entry.color, entry.x, entry.y]), [[RED, X_NOTE, 386], [GREEN, X_NOTE, 404], [AMBER, X_NOTE, 422]]);
  const last = drawn(timeline.duration);
  assert.deepEqual([last.paths.filter((path) => path.color === AMBER && path.points[0][1] < 376).map((path) => path.points.map(([px, py]) => [fine(px), fine(py)])), last.written.filter((entry) => entry.text === '101').map((entry) => [fine(entry.x), entry.y, entry.color, entry.align])],
    [[[[fine(X(101)), fine(Y(trace.repaired[101]))], [fine(X(101)), PLOT.bottom]]], [[fine(X(101)), PLOT.bottom + 32, AMBER, 'center']]], 'an amber mark from the curve down to the axis at the first step under the bar');
  assert.deepEqual([last.paths.filter((path) => path.points[0][1] > 400).map((path) => [path.color, path.width]), last.written.filter((entry) => entry.y === 451).map((entry) => [entry.text, entry.color])],
    [[[RED, 1.5], [GREEN, 1.5], [INK, 1], [AMBER, 1.5]], [['the step that shipped', DIM], ['the step repaired', DIM], ['the bar', DIM], ['practice: the first step under the bar', DIM]]], 'the key names both loops, the bar, and the mark of the practice variation');
  assert.deepEqual([tableOf(last, X_SHIPPED).length, tableOf(last, X_REPAIRED).map(([text]) => text), written.filter((entry) => entry.color === AMBER).length], [7, ['0.693', '0.659', '0.445', '0.280', '0.126', '0.072', '0.041'], 2]);
  const picture = (seconds) => { const out = drawn(seconds); return JSON.stringify([out.written, out.paths, out.dots]); };
  assert.equal(picture(timeline.duration), picture(timeline.duration + 60), 'the still picture is the frame the animation rests on');
});
