// The lesson animation must replay the real checks: its trace is compared with
// the fixture the Python suite derives from solution.py, practice_answer.py,
// and starter.py, its timeline must be a reading pace, and its scenes must stay
// consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, overLimit, isBad, firstBad, lastGood, best, bestShipped, valueX, stepX,
  X_NAME, LINE_X0, UNIT, LINE_Y, LINE_END, MARK, TALL, STEP_X0, STEP_W, DOT, X_ASK, ROW_Y, W, H, GLIDE } from '../scenarios/stop-the-run-on-a-loss-that-is-not-a-number/visuals/finiteLossModel.js';
import { DROP, CLOSE_IN, RING_CLOSE, RING_HOLD, RING_FADE } from '../src/viz/lessonMotion.js';
import { near as within, frame } from './helpers/lesson-motion.mjs';

const at = (relative) => new URL(`../scenarios/stop-the-run-on-a-loss-that-is-not-a-number/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(at('losses.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(at('expected-trace.json'), 'utf8'));
const output = fs.readFileSync(at('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(at('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const endOf = (kind) => beatOf(kind).start + beatOf(kind).duration - 0.01;
const number = (value) => (value === 'nan' ? NaN : value);
const LOSSES = data.losses.map(number);
const PRACTICE = data.practice.map(number);
const LIMIT = data.limit;
const NUMBERS = [2.31, 1.87, 1.52, 1.31, 1.18, 1.09];
const STEPS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const INK = '#e9edf6', DIM = '#9aa5bd', BAND = '#1b2233', GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c', VIOLET = '#b78cff';
const near = (one, other) => Math.abs(one - other) < 1e-6;
// The checks another way: NaN is the one number that is not equal to itself, and the infinities are named.
const isBadAnotherWay = (loss, limit) => (loss !== loss || loss === Infinity || loss === -Infinity ? true : loss > limit); // eslint-disable-line no-self-compare
const firstBadAnotherWay = (losses, limit) => { const steps = losses.map((loss, index) => (isBadAnotherWay(loss, limit) ? index + 1 : null)).filter((step) => step !== null); return steps.length ? Math.min(...steps) : null; };
const bestAnotherWay = (losses) => { const pairs = losses.map((loss, index) => [loss, index + 1]).filter(([loss]) => !isBadAnotherWay(loss, Infinity)).sort((one, other) => one[0] - other[0] || one[1] - other[1]); return pairs.length ? pairs[0][1] : null; };
// What min of Python gives, in two passes: the value it keeps, and then the first place of that value.
const bestShippedAnotherWay = (losses) => { const kept = losses.reduce((lowest, loss) => (loss < lowest ? loss : lowest)); return losses.findIndex((loss) => Object.is(loss, kept)) + 1; };
// Seeded lists of losses, some of them with a NaN or an infinity in them.
function listsOf(seed, count) {
  let state = seed;
  const next = (below) => { state = (state * 1103515245 + 12345) % 2147483648; return Math.floor(state / 65536) % below; };
  return Array.from({ length: count }, () => Array.from({ length: 1 + next(8) }, () => { const draw = next(10); return draw === 0 ? NaN : (draw === 1 ? Infinity : (draw === 2 ? -Infinity : next(400) / 100)); }));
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
// The scene without its motion: every part as the fields of the scene give it, as a reader who has turned motion off
// sees it at every moment, and as every step ends.
const resting = (seconds, of = scene) => ({ ...of(seconds), motion: undefined });
const drawn = (seconds) => { const out = recorder(); drawScene(out.ctx, resting(seconds)); return out; };
// The parts of the picture. A square of a row: [step, color]. A mark on the number line: its value.
const stepOf = (x) => (x - STEP_X0) / STEP_W + 1;
const squaresOf = (picture, row) => picture.rects.filter((rect) => rect.w === DOT && rect.h === DOT && near(rect.y, ROW_Y[row] - 4 - DOT / 2)).sort((one, other) => one.x - other.x).map((rect) => [stepOf(rect.x + DOT / 2), rect.color]);
const marksOf = (picture) => picture.rects.filter((rect) => rect.w === MARK && rect.h === TALL).sort((one, other) => other.x - one.x).map((rect) => [(rect.x + MARK / 2 - LINE_X0) / UNIT, rect.color, rect.y + rect.h]);
const dashesOf = (picture) => picture.rects.filter((rect) => rect.w === 6 && rect.h === 1 && near(rect.y, ROW_Y.ruled - 5)).sort((one, other) => one.x - other.x).map((rect) => [stepOf(rect.x + 3), rect.color]);
const textsAt = (picture, y) => picture.written.filter((entry) => near(entry.y, y)).sort((one, other) => one.x - other.x);
const lossRow = (picture) => textsAt(picture, ROW_Y.loss).filter((entry) => entry.align === 'center').map((entry) => [stepOf(entry.x), entry.text, entry.color]);

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual([firstBad(LOSSES, LIMIT, isBad), firstBad(LOSSES, LIMIT, overLimit), lastGood(LOSSES, LIMIT), best(PRACTICE), bestShipped(PRACTICE), bestShipped([2.0, NaN, 1.5, 1.8]), bestShipped([2.0, 1.5, NaN]), best([NaN, Infinity]), best([3.0, -Infinity, 2.0]), best([2.0, 2.0, 1.0, 1.0])],
    [7, null, 6, 5, 1, 3, 2, null, 3, 3]);
  const values = [NaN, Infinity, -Infinity, 0, 1.09, 9.999, 10, 10.000001, 10.5, 1e308, -1e308, -3.5];
  for (const loss of values) {
    for (const limit of [10, 0, 2, -1]) {
      assert.equal(isBad(loss, limit), isBadAnotherWay(loss, limit), `${loss} with a limit of ${limit}`);
      if (Number.isFinite(loss)) assert.equal(isBad(loss, limit), overLimit(loss, limit), 'both checks agree on a loss that is a number');
    }
    assert.equal(overLimit(NaN, loss), false, 'no limit is low enough for a NaN');
  }
  for (const losses of [...listsOf(5, 300), LOSSES, NUMBERS, [NaN], [], [12, NaN], [1, 2, 12]]) {
    assert.equal(firstBad(losses, LIMIT, isBad), firstBadAnotherWay(losses, LIMIT));
    const stop = firstBadAnotherWay(losses, LIMIT);
    assert.equal(lastGood(losses, LIMIT), (stop === null ? losses.length : stop - 1) || null);
    assert.equal(best(losses), bestAnotherWay(losses));
    if (losses.length) assert.equal(bestShipped(losses), bestShippedAnotherWay(losses));
  }
  assert.deepEqual([firstBad([5, 6], LIMIT, (loss) => loss > 5.5), firstBad([5, 6], 9, (loss, limit) => limit === 10)], [2, null], 'the function that is handed in decides');
  assert.deepEqual([data.losses.length, data.losses.slice(0, 6), data.losses.slice(6), data.limit, data.practice], [12, NUMBERS, ['nan', 'nan', 'nan', 'nan', 'nan', 'nan'], 10, ['nan', 1.21, 1.14, 1.19, 1.08, 1.11]], 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty-one seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['losses', 'nan', 'shipped', 'rule', 'kept', 'totals', 'practice']);
});

test('captions state the measured results, in the names the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['6 steps of a fine tuning run. The loss falls from 2.31 to 1.09, and both checks say: go on', 'At step 7 a bad batch makes the loss nan, the float that stands for not a number',
    'the check asks whether the loss is over 10. For nan the answer is False, so the run goes on: 6 steps run on a loss that is not a number', 'The rule asks first whether the loss is a finite number. For nan the answer is no, so the run stops at step 7',
    'The checkpoint of step 6 is kept. Its loss, 1.09, is the last one that is a number', 'The same 12 losses, two checks: as shipped the run never stops, and by the rule it stops at step 7',
    'the lowest loss among the finite ones is 1.08, at step 5. As shipped, min gives step 1, whose loss is nan']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ['nan > 10.0: False    nan < 10.0: False    nan == nan: False', '6     1.09    go on       go on', '7     nan     go on       stop', '12    nan     go on       stop',
    'as shipped: the check never says stop, and 6 steps run on a loss that is not a number', 'by the rule: stop at step 7, and keep the checkpoint of step 6, with a loss of 1.09']) assert.ok(output.includes(printed), printed);
  for (const printed of ['6 losses of a run that was started again', '1     nan', '5     1.08', 'the lowest loss is 1.08, at step 5']) assert.ok(practiceOutput.includes(printed), printed);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('the six losses that are numbers get a mark on the number line, far under the limit, and a loss that is not a number gets none', () => {
  const start = drawn(endOf('losses'));
  assert.deepEqual(marksOf(start).map(([value, color, foot]) => [Math.round(value * 100) / 100, color, foot]), NUMBERS.map((loss) => [loss, INK, LINE_Y - 3]));
  const end = drawn(timeline.duration);
  assert.deepEqual([marksOf(end).length, marksOf(end).every(([value]) => value < 3), LOSSES.filter((loss) => Number.isFinite(loss)).length], [6, true, 6], 'twelve losses, and still six marks');
  // The line itself, its numbers, and the limit.
  assert.ok(end.rects.some((rect) => rect.x === LINE_X0 && rect.y === LINE_Y && rect.h === 1 && near(rect.w, valueX(LINE_END) + 8 - LINE_X0) && rect.color === DIM), 'the line runs from 0 to 12');
  assert.deepEqual(textsAt(end, LINE_Y + 18).map((entry) => [entry.text, entry.x, entry.color, entry.align]), [0, 2, 4, 6, 8, 10, 12].map((value) => [String(value), valueX(value), value === 10 ? INK : DIM, 'center']));
  assert.ok(end.rects.some((rect) => rect.x === valueX(LIMIT) && rect.w === 1 && rect.h === 24 && rect.color === INK), 'the limit is a line at 10');
  assert.ok(end.rects.some((rect) => rect.x === valueX(LIMIT) && near(rect.x + rect.w, valueX(LINE_END) + 8) && rect.color === BAND), 'and the part over the limit is a band from there to the end');
  assert.ok(end.written.some((entry) => entry.text === 'the limit, 10' && entry.x === valueX(LIMIT) && entry.align === 'center') && end.written.some((entry) => entry.text === 'over the limit: stop' && entry.x === valueX(LIMIT) + 8));
  assert.deepEqual([valueX(0), valueX(1) - valueX(0), valueX(LIMIT), valueX(LINE_END) + 8 < W - 20], [LINE_X0, UNIT, LINE_X0 + 10 * UNIT, true]);
  // What is said of the loss that is not a number, and the question that each check asks of it.
  const said = [['nan has no place on the line:  nan > 10 is False,  nan < 10 is False,  nan == nan is False', VIOLET], ['as shipped asks: is the loss over 10?  for nan the answer is False, so the run goes on', RED], ['the rule asks first: is the loss a finite number?  for nan the answer is no, so the run stops', GREEN]];
  assert.deepEqual(said.map(([text]) => end.written.filter((entry) => entry.text === text).map((entry) => [entry.x, entry.color])), said.map(([, color]) => [[X_ASK, color]]));
  assert.ok(end.rects.some((rect) => rect.x === LINE_X0 && rect.w === DOT && rect.h === DOT && rect.color === VIOLET && rect.y < ROW_Y.step - 40), 'a violet square stands beside the line about nan');
  assert.deepEqual(said.map(([text]) => start.written.some((entry) => entry.text === text)), [false, false, false], 'none of it is there before the loss is not a number');
});

test('every step has a column with its loss, and as shipped the run goes on at every step, six of them on a loss that is not a number', () => {
  const end = drawn(timeline.duration);
  assert.deepEqual(lossRow(end), STEPS.map((step) => [step, step <= 6 ? NUMBERS[step - 1].toFixed(2) : 'nan', step <= 6 ? INK : VIOLET]));
  assert.deepEqual(textsAt(end, ROW_Y.step).filter((entry) => entry.align === 'center').map((entry) => [stepOf(entry.x), entry.text]), STEPS.map((step) => [step, String(step)]));
  assert.deepEqual(squaresOf(end, 'shipped'), STEPS.map((step) => [step, step <= 6 ? INK : RED]));
  assert.deepEqual([squaresOf(end, 'shipped').filter(([, color]) => color === RED).length, trace.wasted], [6, 6], 'the red squares are the steps that the summary counts');
  assert.deepEqual([['step', DIM], ['loss', DIM], ['as shipped: loss > 10', RED], ['by the rule', GREEN]].map(([text]) => end.written.filter((entry) => entry.text === text && entry.x === X_NAME).map((entry) => [entry.y, entry.color])),
    [[[ROW_Y.step, DIM]], [[ROW_Y.loss, DIM]], [[ROW_Y.shipped, RED]], [[ROW_Y.ruled, GREEN]]]);
  assert.ok(stepX(1) === STEP_X0 && stepX(2) - stepX(1) === STEP_W && stepX(12) + 26 < W - 20 && stepX(1) - 26 > X_NAME + 150 && ROW_Y.step < ROW_Y.loss && ROW_Y.loss < ROW_Y.shipped && ROW_Y.shipped < ROW_Y.ruled, 'the columns lie beside the names of the rows');
});

test('by the rule the run goes on for six steps and stops at step 7, the steps after it are not run, and the checkpoint of step 6 is kept', () => {
  const end = drawn(timeline.duration);
  assert.deepEqual(squaresOf(end, 'ruled'), [...STEPS.slice(0, 6).map((step) => [step, INK]), [7, GREEN]]);
  assert.deepEqual(dashesOf(end), STEPS.slice(7).map((step) => [step, DIM]), 'a dash for each step that is not run');
  assert.deepEqual(end.written.filter((entry) => entry.text === 'stop').map((entry) => [stepOf(entry.x), entry.y, entry.color, entry.align]), [[7, ROW_Y.ruled + 18, GREEN, 'center']]);
  assert.deepEqual(end.frames.map((frame) => [frame.color, frame.x < stepX(6) - 14 && frame.x + frame.w > stepX(6) + 14, frame.x > stepX(5) + 14, frame.x + frame.w < stepX(7) - 14, frame.y < ROW_Y.loss - 9 && frame.y + frame.h > ROW_Y.loss]), [[GREEN, true, true, true, true]],
    'one frame, around the loss of step 6 and of no other step');
  assert.ok(end.written.some((entry) => entry.text === 'the checkpoint of step 6 is kept: its loss, 1.09, is the last one that is a number' && entry.color === GREEN && entry.y > ROW_Y.ruled + 30));
  assert.equal(lossRow(end).find(([step]) => step === trace.kept)[1], '1.09', 'the loss in the frame is the one that the line names');
});

test('the steps come in order: the losses, the one that is not a number, what shipped says, what the rule says, and the checkpoint', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where = `at ${t.toFixed(2)}`;
    assert.ok(now.shippedShown <= now.shown + 1e-9, `${where}: a check does not answer before the loss is there`);
    if (now.nanLine > 0) assert.ok(now.shown >= 7 - 1e-9, `${where}: the loss of step 7 is there before anything is said of it`);
    if (now.shown > 7 + 1e-9) assert.equal(now.shippedAsk, 1, `${where}: the steps after it run only as shipped`);
    if (now.shippedAsk > 0) assert.equal(now.nanLine, 1, where);
    if (now.shippedShown > 6) assert.equal(now.shippedAsk, 1, where);
    if (now.ruleAsk > 0) assert.ok(near(now.shippedShown, 12), where);
    if (now.stop > 0) assert.equal(now.ruleAsk, 1, where);
    if (now.notRun > 0) assert.equal(now.stop, 1, where);
    if (now.kept > 0) assert.equal(now.notRun, 1, where);
    if (now.shippedLine > 0) assert.equal(now.kept, 1, where);
    if (now.ruleLine > 0) assert.equal(now.shippedLine, 1, where);
    if (now.practiceLine > 0) assert.equal(now.ruleLine, 1, where);
  }
  const coming = drawn(beatOf('losses').start + 0.4 + 1.25);
  assert.deepEqual([lossRow(coming).map(([step]) => step), squaresOf(coming, 'shipped').map(([step]) => step), squaresOf(coming, 'ruled').map(([step]) => step), marksOf(coming).length], [[1, 2, 3], [1, 2, 3], [1, 2, 3], 3], 'the losses come in one by one, each with its mark and with what both checks say');
  const lost = drawn(endOf('nan'));
  assert.deepEqual([lossRow(lost).map(([step, text]) => text).slice(5), squaresOf(lost, 'shipped').length, squaresOf(lost, 'ruled').length, marksOf(lost).length], [['1.09', 'nan'], 6, 6, 6], 'the loss of step 7 is there, and no check has answered yet');
  const shipped = drawn(endOf('shipped'));
  assert.deepEqual([lossRow(shipped).length, squaresOf(shipped, 'shipped').length, squaresOf(shipped, 'ruled').length, shipped.written.some((entry) => entry.text === 'stop'), dashesOf(shipped).length, shipped.written.some((entry) => entry.text.startsWith('the rule asks first'))], [12, 12, 6, false, 0, false]);
  const ruled = drawn(endOf('rule'));
  assert.deepEqual([squaresOf(ruled, 'ruled').length, dashesOf(ruled).length, ruled.frames.length, ruled.written.filter((entry) => entry.y > 376 && entry.y < 430).length], [7, 5, 0, 0], 'the stop and the steps that are not run, and no checkpoint and no summary yet');
});

test('the final scene holds the line, the twelve columns, and the three lines, and drawScene runs against a bare 2D context at sampled moments', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual([end.shown, end.shippedShown, end.nanLine, end.shippedAsk, end.ruleAsk, end.stop, end.notRun, end.kept, end.shippedLine, end.ruleLine, end.practiceLine], [12, 12, 1, 1, 1, 1, 1, 1, 1, 1, 1]);
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    const values = [now.shown, now.shippedShown, now.nanLine, now.shippedAsk, now.ruleAsk, now.stop, now.notRun, now.kept, now.shippedLine, now.ruleLine, now.practiceLine];
    if (before) values.forEach((value, index) => assert.ok(value >= before[index] - 1e-9, `nothing is taken back at ${t}`));
    assert.ok(now.caption.length > 20);
    before = values;
  }
  const { ctx, calls, written } = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, resting(t));
  written.length = 0;
  drawScene(ctx, resting(timeline.duration));
  for (const needed of ['fillRect', 'fillText', 'strokeRect']) assert.ok(calls.has(needed), needed);
  const texts = written.map((entry) => entry.text);
  for (const text of ['twelve steps of a fine tuning run: from step 7 on, the loss is not a number', 'the check that shipped asks whether a loss is over the limit; the rule asks first whether it is a finite number',
    'the number line: a comparison asks where a loss lies on it', 'as shipped: no comparison with nan is true, so the check never says stop; 6 steps run on a loss that is not a number',
    'by the rule: stop at step 7, and keep the checkpoint of step 6, with a loss of 1.09', 'practice: the lowest loss among the finite ones is 1.08, at step 5; as shipped, min gives step 1, whose loss is nan',
    'the run goes on', 'it goes on, on a loss that is not a number', 'it stops', 'a loss that is not a number']) assert.ok(texts.includes(text), text);
  assert.deepEqual(written.filter((entry) => entry.y > 376 && entry.y < 430).map((entry) => [entry.color, entry.x]), [[RED, X_NAME], [GREEN, X_NAME], [AMBER, X_NAME]]);
  const key = drawn(timeline.duration);
  assert.deepEqual(key.rects.filter((rect) => rect.y === 443).map((rect) => rect.color), [INK, RED, GREEN], 'the key has a square for each of the three answers');
  assert.deepEqual(key.written.filter((entry) => entry.y === 451 && entry.text === 'nan').map((entry) => entry.color), [VIOLET]);
  assert.deepEqual(JSON.stringify([drawn(timeline.duration).written, drawn(timeline.duration).rects, drawn(timeline.duration).frames]), JSON.stringify([drawn(timeline.duration + 60).written, drawn(timeline.duration + 60).rects, drawn(timeline.duration + 60).frames]), 'the still picture is the frame the animation rests on');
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
// A part that rises DROP px into its place at `y` as it fades in, in `soon` seconds: the time it takes to fade in.
const rises = (items, y, what, soon) => glides(items, y + DROP, y, what, soon);
const textAt = (text, x, y) => (picture) => picture.texts.find((item) => item.alpha > 0 && item.text === text && within(item.x, x) && item.y >= y && item.y <= y + DROP);
// A square of a row with its middle at x, whose top stands at `top` at rest.
const squareAt = (x, top, color) => (picture) => picture.rects.find((rect) => rect.alpha > 0 && rect.w === DOT && rect.h === DOT && rect.x === x - DOT / 2 && rect.color === color && rect.y >= top && rect.y <= top + DROP);
// The mark of a loss on its way from [x, y] to [x, y]: a mark whose corner lies on that line.
const markOn = ([x0, y0], [x1, y1]) => (picture) => picture.rects.find((rect) => rect.alpha > 0 && rect.w === MARK && rect.h === TALL && rect.y >= y1 - 1e-9 && rect.y <= y0 + 1e-9 && within((rect.x - x1) * (y0 - y1), (x0 - x1) * (rect.y - y1), 1e-6));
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
// The rings of a run, worked out from its trace, by step: on the loss of the first bad step when it is nan, as the line
// about nan comes; on the square of that step in the row as shipped when that check goes on there, as the square comes;
// and on the square where the rule stops the run, as it comes.
const ringsOf = (traced) => {
  const x = stepX(traced.stopRule), row = traced.rows[traced.stopRule - 1];
  return { nan: row.loss === 'nan' ? [[[x - 20, ROW_Y.loss - 12, 40, 16], 1.2, VIOLET]] : [], shipped: row.shipped === 'go on' ? [[[x - 6, ROW_Y.shipped - 10, 12, 12], 1.0, RED]] : [], rule: [[[x - 6, ROW_Y.ruled - 10, 12, 12], 1.3, GREEN]] };
};
// The way of the mark of a loss: from the loss of its step, 10 px above the foot of the text, to its place on the line.
const wayOf = (step, loss) => [[stepX(step) - MARK / 2, ROW_Y.loss - 10], [valueX(loss) - MARK / 2, LINE_Y - 3 - TALL]];
const other = (changed) => { const given = { ...data, ...changed }; const traced = buildTrace(given); const line = buildTimeline(traced); return { traced, line, of: (seconds) => sceneAt(line, traced, given, seconds) }; };
const NAN_LINE = 'nan has no place on the line:  nan > 10 is False,  nan < 10 is False,  nan == nan is False';
const SHIPPED_ASK = 'as shipped asks: is the loss over 10?  for nan the answer is False, so the run goes on';
const RULE_ASK = 'the rule asks first: is the loss a finite number?  for nan the answer is no, so the run stops';
const KEPT_LINE = 'the checkpoint of step 6 is kept: its loss, 1.09, is the last one that is a number';
const SHIPPED_LINE = 'as shipped: no comparison with nan is true, so the check never says stop; 6 steps run on a loss that is not a number';
const RULE_LINE = 'by the rule: stop at step 7, and keep the checkpoint of step 6, with a loss of 1.09';
const PRACTICE_LINE = 'practice: the lowest loss among the finite ones is 1.08, at step 5; as shipped, min gives step 1, whose loss is nan';

test('in motion each of the six losses that are numbers comes with its step: its number, its loss and the two squares rise in as they fade in, and its mark goes up from the loss to its place on the number line', () => {
  const moments = momentsIn(beatOf('losses'));
  assert.deepEqual([GLIDE, ...[wayOf(1, 2.31), wayOf(6, 1.09)].map((way) => way.map((point) => point.map((value) => Math.round(value * 100) / 100)))], [0.8, [[212.5, 226], [206.34, 100]], [[472.5, 226], [128.26, 100]]], 'the mark of step 1 goes up a little to the left, and that of step 6 far to the left');
  NUMBERS.forEach((loss, index) => {
    const step = index + 1, x = stepX(step), turn = 0.4 + 0.5 * index, what = `step ${step}`;
    soonAs(rises(track(moments, textAt(String(step), x, ROW_Y.step)), ROW_Y.step, `${what}: its number`, 0.5), 'losses', turn);
    soonAs(rises(track(moments, textAt(loss.toFixed(2), x, ROW_Y.loss)), ROW_Y.loss, `${what}: its loss`, 0.5), 'losses', turn);
    soonAs(rises(track(moments, squareAt(x, ROW_Y.shipped - 8, INK)), ROW_Y.shipped - 8, `${what}: its square as shipped`, 0.5), 'losses', turn);
    soonAs(rises(track(moments, squareAt(x, ROW_Y.ruled - 8, INK)), ROW_Y.ruled - 8, `${what}: its square by the rule`, 0.5), 'losses', turn);
    const [from_, to] = wayOf(step, loss);
    const marks = track(moments, markOn(from_, to));
    soonAs(glides(marks, from_[1], to[1], `${what}: its mark`, GLIDE), 'losses', turn);
    assert.ok(within(marks[0][1].x, from_[0], 1) && within(marks.at(-1)[1].x, to[0]), `${what}: its mark leaves its step and lands at ${loss} on the line`);
  });
  assert.ok(moments.every(([, picture]) => picture.paths.length === 0), 'no ring');
});

test('in motion the column of step 7 rises in with nan, then the line about nan rises in with its violet square, as a violet ring closes on that nan', () => {
  const moments = momentsIn(beatOf('nan'));
  soonAs(rises(track(moments, textAt('7', stepX(7), ROW_Y.step)), ROW_Y.step, 'the number of step 7', 0.4), 'nan', 0.4);
  soonAs(rises(track(moments, textAt('nan', stepX(7), ROW_Y.loss)), ROW_Y.loss, 'the loss of step 7', 0.4), 'nan', 0.4);
  soonAs(rises(track(moments, textAt(NAN_LINE, X_ASK, 154)), 154, 'the line about nan', 0.5), 'nan', 1.2);
  soonAs(rises(track(moments, (picture) => picture.rects.find((rect) => rect.alpha > 0 && rect.color === VIOLET && rect.x === LINE_X0)), 146, 'its violet square', 0.5), 'nan', 1.2);
  assert.ok(moments.every(([, picture]) => !picture.rects.some((rect) => rect.w === MARK && rect.h === TALL && rect.y > LINE_Y)), 'no mark leaves the loss of step 7: nan has no place on the line');
  assert.deepEqual(ringsOf(trace).nan, [[[506, 224, 40, 16], 1.2, VIOLET]], 'around the nan of step 7, with its middle at 526');
  ringsOn(moments, ringsOf(trace).nan, beatOf('nan').start, 'nan');
});

test('in motion the question as shipped rises in, the red square of step 7 rises in as a red ring closes on it, and the five steps after it come one after another', () => {
  const moments = momentsIn(beatOf('shipped'));
  soonAs(rises(track(moments, textAt(SHIPPED_ASK, X_ASK, 172)), 172, 'the question as shipped', 0.5), 'shipped', 0.3);
  soonAs(rises(track(moments, squareAt(stepX(7), ROW_Y.shipped - 8, RED)), ROW_Y.shipped - 8, 'the red square of step 7', 0.3), 'shipped', 1.0);
  for (const step of [8, 9, 10, 11, 12]) {
    const x = stepX(step), turn = 1.6 + 0.44 * (step - 8);
    soonAs(rises(track(moments, textAt(String(step), x, ROW_Y.step)), ROW_Y.step, `the number of step ${step}`, 0.44), 'shipped', turn);
    soonAs(rises(track(moments, textAt('nan', x, ROW_Y.loss)), ROW_Y.loss, `the loss of step ${step}`, 0.44), 'shipped', turn);
    soonAs(rises(track(moments, squareAt(x, ROW_Y.shipped - 8, RED)), ROW_Y.shipped - 8, `the red square of step ${step}`, 0.44), 'shipped', turn);
  }
  assert.deepEqual(ringsOf(trace).shipped, [[[520, 258, 12, 12], 1.0, RED]], 'around the square of step 7 as shipped');
  ringsOn(moments, ringsOf(trace).shipped, beatOf('shipped').start, 'as shipped');
});

test('in motion the question of the rule rises in, the green stop of step 7 rises in with its word as a green ring closes on it, and then the dashes of the steps that are not run', () => {
  const moments = momentsIn(beatOf('rule'));
  soonAs(rises(track(moments, textAt(RULE_ASK, X_ASK, 188)), 188, 'the question of the rule', 0.5), 'rule', 0.3);
  soonAs(rises(track(moments, squareAt(stepX(7), ROW_Y.ruled - 8, GREEN)), ROW_Y.ruled - 8, 'the green square of step 7', 0.4), 'rule', 1.3);
  soonAs(rises(track(moments, textAt('stop', stepX(7), ROW_Y.ruled + 18)), ROW_Y.ruled + 18, 'the word stop', 0.4), 'rule', 1.3);
  for (const step of [8, 9, 10, 11, 12]) soonAs(rises(track(moments, (picture) => picture.rects.find((rect) => rect.alpha > 0 && rect.w === 6 && rect.h === 1 && rect.x === stepX(step) - 3)), ROW_Y.ruled - 5, `the dash of step ${step}`, 0.6), 'rule', 2.2);
  assert.deepEqual(ringsOf(trace).rule, [[[520, 288, 12, 12], 1.3, GREEN]], 'around the square of step 7 by the rule');
  ringsOn(moments, ringsOf(trace).rule, beatOf('rule').start, 'by the rule');
});

test('in motion the frame of the checkpoint closes in on the loss of step 6 as it fades in, as a ring does, and its line rises in', () => {
  const moments = momentsIn(beatOf('kept'));
  const frames = track(moments, (picture) => picture.strokes.find((rect) => rect.alpha > 0 && rect.color === GREEN));
  const [x, y, w, h] = [stepX(6) - 20.5, ROW_Y.loss - 12.5, 41, 17];
  const outs = frames.map(([, rect]) => x - rect.x);
  frames.forEach(([t, rect], k) => assert.ok(within(rect.y, y - outs[k]) && within(rect.w, w + 2 * outs[k]) && within(rect.h, h + 2 * outs[k]), `the frame stands around the loss of step 6 at ${t.toFixed(2)}`));
  assert.ok(frames.length > 0 && within(outs[0], CLOSE_IN, 0.1) && outs.at(-1) === 0 && frames[0][1].alpha < 0.2 && frames.at(-1)[1].alpha === 1, 'from 6 px out to the place of the frame at rest, as it fades in');
  oneWay(outs.map((out) => -out), 'the frame closing in');
  oneWay(frames.map(([, rect]) => rect.alpha), 'the frame fading in');
  const steps = outs.slice(1).map((out, k) => outs[k] - out), peak = steps.indexOf(Math.max(...steps));
  assert.ok(steps[0] < steps[peak] / 2, 'the frame starts to close slowly, as an eased run does');
  soonAs(frames[0][0], 'kept', 0.5);
  assert.ok(within(frames.find(([, rect]) => rect.x === x)[0] - frames[0][0], 0.6, 0.03), 'it closes in 0.6 seconds');
  soonAs(rises(track(moments, textAt(KEPT_LINE, STEP_X0 - 26, 338)), 338, 'the line of the checkpoint', 0.6), 'kept', 0.5);
  assert.ok(moments.every(([, picture]) => picture.paths.length === 0), 'no ring');
});

test('in motion the two results rise in, and the practice line', () => {
  const totals = momentsIn(beatOf('totals')), practice = momentsIn(beatOf('practice'));
  soonAs(rises(track(totals, textAt(SHIPPED_LINE, X_NAME, 386)), 386, 'the result as shipped', 0.5), 'totals', 0.5);
  soonAs(rises(track(totals, textAt(RULE_LINE, X_NAME, 404)), 404, 'the result of the rule', 0.5), 'totals', 1.4);
  soonAs(rises(track(practice, textAt(PRACTICE_LINE, X_NAME, 422)), 422, 'the practice line', 0.5), 'practice', 0.6);
  assert.ok([...totals, ...practice].every(([, picture]) => picture.paths.length === 0), 'no ring');
});

test('with motion off nothing moves: every text, box and frame drawn at any moment stands where it stands when one of the steps ends, and only its strength changes', () => {
  const place = { texts: (item) => [item.text, item.x, item.y], rects: (item) => [item.x, item.y, item.w, item.h], strokes: (item) => [item.x, item.y, item.w, item.h] };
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

test('every step ends on the picture at rest: every mark is either not there yet or on the line, no ring is left, and the frame is the one drawn without motion', () => {
  assert.deepEqual([DROP, GLIDE], [8, 0.8], 'a part rises 8 px into its place, and a mark goes up to the line in 0.8 seconds');
  const picture = (out) => JSON.stringify([out.rects, out.strokes, out.texts, out.paths]);
  for (const beat of timeline.beats) {
    const end = beat.start + beat.duration - 1e-6;
    const { motion } = scene(end);
    assert.ok(motion.marks.length === 6 && motion.marks.every((value) => value === 0 || value === 1) && motion.rings.length === 0, `${beat.kind}: every mark is either not there yet or on the line`);
    assert.equal(picture(movingAt(end)), picture(restingAt(end)), `${beat.kind}: the moving picture ends on the picture at rest`);
  }
});

test('for other inputs too every step ends on the picture at rest, each mark goes up at its turn, and a ring closes only where its step tells what it names', () => {
  const picture = (out) => JSON.stringify([out.rects, out.strokes, out.texts, out.paths]);
  const cases = [other({ losses: [3.2, 2.5, 'nan', 'nan'] }), other({ losses: [2.0, 1.5, 1.2, 1.0, 0.9, 0.8, 0.7, 0.65, 'nan', 'nan', 'nan', 'nan'] }), other({ losses: [2.0, 1.5, 12, 'nan', 'nan'] })];
  assert.deepEqual(cases.map(({ traced }) => Object.values(ringsOf(traced)).map((rings) => rings.length)), [[1, 1, 1], [1, 1, 1], [0, 0, 1]],
    'where the first bad loss is a number over the limit it is no nan, and the check as shipped stops there: only the ring of the rule');
  for (const { traced, line, of } of cases) {
    const good = traced.stopRule - 1, what = `${traced.rows.length} steps, the first bad at ${traced.stopRule}`;
    for (const beat of line.beats) {
      const end = beat.start + beat.duration - 1e-6;
      assert.equal(picture(movingAt(end, of)), picture(restingAt(end, of)), `${what}, ${beat.kind}: the picture at rest`);
    }
    const [losses, nan, shipped, rule] = line.beats, moments = momentsIn(losses, of);
    traced.rows.slice(0, good).forEach((row, index) => {
      const [from_, to] = wayOf(row.step, row.loss);
      assert.ok(within(glides(track(moments, markOn(from_, to)), from_[1], to[1], `${what}: the mark of step ${row.step}`, GLIDE), losses.start + 0.4 + 3.0 * index / good, 0.03), `${what}: the mark of step ${row.step} at its turn`);
    });
    const rings = ringsOf(traced);
    for (const [beat, kind] of [[nan, 'nan'], [shipped, 'shipped'], [rule, 'rule']]) ringsOn(momentsIn(beat, of), rings[kind], beat.start, `${what}, ${kind}`);
  }
});
