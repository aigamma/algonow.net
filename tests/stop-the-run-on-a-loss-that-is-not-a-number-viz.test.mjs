// The lesson animation must replay the real checks: its trace is compared with
// the fixture the Python suite derives from solution.py, practice_answer.py,
// and starter.py, its timeline must be a reading pace, and its scenes must stay
// consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, overLimit, isBad, firstBad, lastGood, best, bestShipped, valueX, stepX,
  X_NAME, LINE_X0, UNIT, LINE_Y, LINE_END, MARK, TALL, STEP_X0, STEP_W, DOT, X_ASK, ROW_Y, W, H } from '../scenarios/stop-the-run-on-a-loss-that-is-not-a-number/visuals/finiteLossModel.js';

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
const drawn = (seconds) => { const out = recorder(); drawScene(out.ctx, scene(seconds)); return out; };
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
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  written.length = 0;
  drawScene(ctx, scene(timeline.duration));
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
