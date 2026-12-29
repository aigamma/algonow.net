// The lesson animation must replay the real validations: its trace is compared
// with the fixture the Python suite derives from solution.py and the practice
// files, its timeline must be a reading pace, and its scenes must stay
// consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, forward, answerOf, loopSteps, FOLLOW,
  X_EXAMPLE, X_LABEL, COLUMNS, ROW_TOP, ROW, SQUARE, PITCH, X_SCORE, X_WRONG, rowY, W, H, DROP, CLOSE_IN } from '../scenarios/evaluate-with-dropout-switched-off/visuals/evalModeModel.js';
import { near as within, frame } from './helpers/lesson-motion.mjs';

const at = (relative) => new URL(`../scenarios/evaluate-with-dropout-switched-off/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(at('model.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(at('expected-trace.json'), 'utf8'));
const output = fs.readFileSync(at('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(at('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const endOf = (kind) => beatOf(kind).start + beatOf(kind).duration - 0.01;
const { weights: WEIGHTS, rate: RATE, examples: EXAMPLES, kept: KEPT } = data;
const LABELS = EXAMPLES.map(([, label]) => label);
const INK = '#e9edf6', DIM = '#9aa5bd', BAND = '#1b2233', GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c', SLATE = '#8696b8';
const near = (one, other) => Math.abs(one - other) < 1e-6;
const signed = (score) => `${score >= 0 ? '+' : '-'}${Math.abs(score).toFixed(2)}`;
// The score another way: the weighted sum of the inputs that stay, divided once at the end by the share that stays.
const scoreAnotherWay = (inputs, kept) => inputs.reduce((sum, input, place) => sum + (kept === null || kept[place] ? WEIGHTS[place] * input : 0), 0) / (kept === null ? 1 : 1 - RATE);
const PLAIN = [-1.1, 0.69, -0.6, 2.07, -0.49, 1.67, -2.01, 0.4, -1.51, -0.32];
const RUN_SCORES = [[1.6, 3.86, -4.38, 0.3, 0, 0, -2.42, 1.94, -3.34, -0.64], [-0.64, 0.94, -1.7, 0, 0.08, 2.3, -4.02, 4.42, -1, 4.74], [-0.88, 3.86, -1.08, 4.34, 1, -0.36, -2.34, -0.66, -3.02, -1.76]];
// A context that writes down the text, the filled rectangles, and the outlined rectangles that are drawn, with their color.
function recorder() {
  const calls = new Set();
  const written = [];
  const rects = [];
  const outlines = [];
  const state = { globalAlpha: 1 };
  const ctx = new Proxy({}, {
    get: (target, name) => (name === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(name));
      if (name === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle, alpha: state.globalAlpha });
      if (name === 'fillRect') rects.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.fillStyle, alpha: state.globalAlpha });
      if (name === 'strokeRect') outlines.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.strokeStyle, alpha: state.globalAlpha });
      return undefined;
    }),
    set: (target, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written, rects, outlines };
}
const drawn = (seconds) => { const out = recorder(); drawScene(out.ctx, scene(seconds)); return out; };
// The squares of the table: the filled ones and the empty ones above the lines at the bottom.
const filledIn = (picture) => picture.rects.filter((rect) => rect.w === SQUARE && rect.h === SQUARE && rect.y < rowY(10));
const emptyIn = (picture) => picture.outlines.filter((rect) => rect.y < rowY(10));
const columnOf = (x) => COLUMNS.findIndex((left) => x >= left - 1 && x < left + 6 * PITCH);

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  const model = { weights: WEIGHTS, rate: RATE };
  EXAMPLES.forEach(([inputs], index) => {
    assert.ok(Math.abs(forward(model, inputs, null) - scoreAnotherWay(inputs, null)) < 1e-9 && near(Math.round(forward(model, inputs, null) * 100) / 100, PLAIN[index]), `example ${index + 1} in evaluation mode`);
    ['1', '2', '3'].forEach((seed, run) => {
      const score = forward(model, inputs, KEPT[seed][index]);
      assert.ok(Math.abs(score - scoreAnotherWay(inputs, KEPT[seed][index])) < 1e-9 && near(Math.round(score * 100) / 100, RUN_SCORES[run][index]), `example ${index + 1} in run ${seed}: ${score}`);
    });
  });
  assert.deepEqual([forward(model, [1, 1, 1, 1, 1, 1], [true, false, false, false, false, false]), forward(model, [1, 1, 1, 1, 1, 1], [false, false, false, false, false, false]), forward({ weights: WEIGHTS, rate: 0.75 }, [0, 1, 0, 0, 0, 0], [true, true, true, true, true, true])], [-2.6, 0, 3.2],
    'an input that stays is divided by the share that stays, and an input that is switched off counts nothing');
  assert.deepEqual([answerOf(0.01), answerOf(0), answerOf(-0.5), trace.runs.map((run) => run.right), trace.evaluation.right], [1, 0, 0, [7, 8, 6], 9], 'a score of exactly zero is the answer 0');
  assert.deepEqual([loopSteps(6, 3, false), loopSteps(6, 3, true), loopSteps(6, 6, false), loopSteps(4, 1, false), loopSteps(4, 9, false)], [3, 6, 6, 1, 4], 'the steps of a loop that run in training mode');
  assert.deepEqual([WEIGHTS, RATE, EXAMPLES.length, LABELS, Object.keys(KEPT), KEPT['1'].length, KEPT['1'][0].length], [[-1.3, 0.8, 0.8, -1.0, 0.9, -1.0], 0.5, 10, [0, 1, 0, 1, 0, 1, 0, 1, 0, 1], ['1', '2', '3'], 10, 6], 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty-one seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['run1', 'run2', 'run3', 'one', 'evaluation', 'totals', 'practice']);
});

test('captions state the measured results, in the names the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['dropout switches off about half of the 6 inputs of the last layer, and doubles the rest. Run 1 gets 7 of 10 right', 'Other inputs are switched off, and 8 of 10 are right', 'A third run: 6 of 10. One checkpoint, three results',
    'Example 6 has the label 1. Its score is +0.00, +2.30, and -0.36 in the three runs: right in 1 of them', 'Example 6 scores +1.67 every time, and 9 of 10 are right, in every run',
    'Three runs in training mode: 7, 8, and 6 of 10. Evaluation mode: 9 of 10', 'As shipped only the first 3 of 6 steps of a loop run in training mode; with the answer all 6 do']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ['10 examples, 6 inputs each; in training mode, dropout switches off 50% of the inputs', 'run 1       training    7 of 10', 'run 2       training    8 of 10', 'run 3       training    6 of 10',
    'run 4       evaluation  9 of 10', 'run 5       evaluation  9 of 10', 'the score of the sixth example in evaluation mode: +1.67, every time', 'after validation the model is in training mode: False']) assert.ok(output.includes(printed), printed);
  for (const printed of ['a fine-tune of 6 steps, with a validation after the third', '      validation: 9 of 10 right', 'steps with dropout on: 6 of 6']) assert.ok(practiceOutput.includes(printed), printed);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('in a run in training mode a square is filled when its input stays and empty when dropout has switched it off, and in evaluation mode every square is filled', () => {
  const end = drawn(timeline.duration);
  const filled = filledIn(end);
  const empty = emptyIn(end);
  ['1', '2', '3'].forEach((seed, column) => {
    EXAMPLES.forEach(([inputs], index) => inputs.forEach((input, place) => {
      const x = COLUMNS[column] + place * PITCH;
      const here = filled.filter((rect) => near(rect.x, x) && near(rect.y, rowY(index)));
      const hollow = empty.filter((rect) => near(rect.x, x + 0.5) && near(rect.y, rowY(index) + 0.5));
      if (KEPT[seed][index][place]) assert.deepEqual([here.map((rect) => rect.color), hollow.length], [[INK], 0], `run ${seed}, example ${index + 1}, input ${place + 1} stays`);
      else assert.deepEqual([here.length, hollow.map((rect) => [rect.w, rect.color])], [0, [[SQUARE - 1, DIM]]], `run ${seed}, example ${index + 1}, input ${place + 1} is switched off`);
    }));
  });
  EXAMPLES.forEach(([inputs], index) => inputs.forEach((input, place) => {
    assert.deepEqual(filled.filter((rect) => near(rect.x, COLUMNS[3] + place * PITCH) && near(rect.y, rowY(index))).map((rect) => rect.color), [SLATE], `evaluation mode, example ${index + 1}, input ${place + 1}`);
  }));
  const stays = ['1', '2', '3'].map((seed) => KEPT[seed].flat().filter(Boolean).length);
  assert.deepEqual([stays, filled.filter((rect) => rect.color === INK).length, empty.length, filled.filter((rect) => rect.color === SLATE).length], [[27, 36, 37], 100, 80, 60], 'of 180 inputs in the three runs, 100 stay and 80 are switched off');
  assert.deepEqual(KEPT['1'][FOLLOW], [false, false, false, false, false, false], 'in run 1 every input of the sixth example is switched off');
  assert.ok(PITCH > SQUARE && COLUMNS.every((left, index) => index === 0 || left - COLUMNS[index - 1] > X_WRONG + 40) && COLUMNS[3] + X_WRONG + 40 <= W, 'the columns stand side by side, and the last one is inside the picture');
  assert.deepEqual([rowY(0), rowY(1) - rowY(0), ROW > SQUARE + 6], [ROW_TOP, ROW, true]);
});

test('beside the squares stands the score, in red with the word wrong when the answer is not the label, and under each column its count', () => {
  const end = drawn(timeline.duration);
  const columns = [...trace.runs.map((run) => [run.scores, run.answers, run.right, RED]), [trace.evaluation.scores, trace.evaluation.answers, trace.evaluation.right, GREEN]];
  columns.forEach(([scores, answers, right, color], column) => {
    scores.forEach((score, index) => {
      const isRight = answers[index] === LABELS[index];
      const found = end.written.filter((entry) => near(entry.x, COLUMNS[column] + X_SCORE) && near(entry.y, rowY(index) + 10));
      assert.deepEqual(found.map((entry) => [entry.text, entry.color]), [[signed(score), isRight ? INK : RED]], `column ${column}, example ${index + 1}`);
      assert.equal(end.written.filter((entry) => entry.text === 'wrong' && near(entry.x, COLUMNS[column] + X_WRONG) && near(entry.y, rowY(index) + 10)).length, isRight ? 0 : 1, `the word wrong in column ${column}, example ${index + 1}`);
      assert.equal(answers[index], score > 0 ? 1 : 0);
    });
    assert.ok(end.written.some((entry) => entry.text === `${right} of 10 right` && entry.x === COLUMNS[column] && near(entry.y, rowY(10) + 12) && entry.color === color), `the count under column ${column}`);
    assert.equal(right, answers.filter((answer, index) => answer === LABELS[index]).length);
  });
  assert.deepEqual([end.written.filter((entry) => entry.text === 'wrong').length, end.written.filter((entry) => / of 10 right$/.test(entry.text)).map((entry) => entry.text)], [3 + 2 + 4 + 1, ['7 of 10 right', '8 of 10 right', '6 of 10 right', '9 of 10 right']]);
  LABELS.forEach((label, index) => {
    assert.ok(end.written.some((entry) => entry.text === `${index + 1}` && entry.x === X_EXAMPLE && near(entry.y, rowY(index) + 10)) && end.written.some((entry) => entry.text === `${label}` && entry.x === X_LABEL && near(entry.y, rowY(index) + 10)), `example ${index + 1} and its label`);
  });
  const band = end.rects.filter((rect) => rect.color === BAND);
  assert.deepEqual(band.map((rect) => [rect.y <= rowY(FOLLOW) && rect.y + rect.h >= rowY(FOLLOW) + SQUARE, rect.y > rowY(FOLLOW - 1) + SQUARE, rect.y + rect.h <= rowY(FOLLOW + 1)]), [[true, true, true]], 'one band, on the row of the sixth example');
  assert.deepEqual([trace.runs.map((run) => signed(run.scores[FOLLOW])), signed(trace.evaluation.scores[FOLLOW]), LABELS[FOLLOW]], [['+0.00', '+2.30', '-0.36'], '+1.67', 1]);
});

test('the steps come in order: the three runs in training mode one after another, the sixth example, and then evaluation mode', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where = `at ${t.toFixed(2)}`;
    for (let column = 0; column < 4; column += 1) if (now.counts[column] > 0) assert.ok(near(now.rows[column], 10), `a count is told when its column stands ${where}`);
    if (now.rows[1] > 0) assert.equal(now.counts[0], 1, where);
    if (now.rows[2] > 0) assert.equal(now.counts[1], 1, where);
    if (now.band > 0) assert.equal(now.counts[2], 1, where);
    if (now.rows[3] > 0) assert.equal(now.band, 1, `evaluation mode comes after the three runs ${where}`);
    if (now.shippedLine > 0) assert.equal(now.counts[3], 1, where);
    if (now.ruleLine > 0) assert.equal(now.shippedLine, 1, where);
    if (now.practiceLine > 0) assert.equal(now.ruleLine, 1, where);
  }
  const first = drawn(endOf('run1'));
  assert.deepEqual([[...new Set([...filledIn(first), ...emptyIn(first)].map((rect) => columnOf(rect.x)))], filledIn(first).length + emptyIn(first).length, first.written.filter((entry) => / of 10 right$/.test(entry.text)).length], [[0], 60, 1], 'after the first step only the first run stands');
  const third = drawn(endOf('one'));
  assert.deepEqual([filledIn(third).filter((rect) => rect.color === SLATE).length, filledIn(third).length + emptyIn(third).length, third.rects.filter((rect) => rect.color === BAND).length, third.written.some((entry) => entry.text === 'evaluation mode')], [0, 180, 1, false], 'no square of evaluation mode before its step');
  const half = drawn(beatOf('run2').start + 0.4 + 1.1);
  assert.deepEqual([[...new Set(filledIn(half).concat(emptyIn(half)).filter((rect) => columnOf(rect.x) === 1).map((rect) => Math.round((rect.y - ROW_TOP) / ROW)))].sort((one, other) => one - other), half.written.filter((entry) => / of 10 right$/.test(entry.text)).length], [[0, 1, 2, 3, 4], 1],
    'a column is drawn row by row, and its count is told at the end');
});

test('the final scene holds the four columns, the band, and the practice line', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual([end.rows, end.counts, end.band, end.shippedLine, end.ruleLine, end.practiceLine], [[10, 10, 10, 10], [1, 1, 1, 1], 1, 1, 1, 1]);
  assert.deepEqual([end.trace.runs.map((run) => [run.seed, run.right]), end.trace.evaluation.right, end.trace.practice, end.trace.rate], [[[1, 7], [2, 8], [3, 6]], 9, { steps: 6, after: 3, shipped: 3, restored: 6 }, 0.5]);
  assert.deepEqual(end.trace.evaluation.scores.map((score) => Math.round(score * 100) / 100), PLAIN);
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    const values = [...now.rows, ...now.counts, now.band, now.shippedLine, now.ruleLine, now.practiceLine];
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
  for (const needed of ['fillRect', 'fillText', 'strokeRect']) assert.ok(calls.has(needed), needed);
  const texts = written.map((entry) => entry.text);
  for (const text of ['one checkpoint, ten examples: three validations in training mode, and one in evaluation mode', 'a square is one input of the last layer; beside the squares stands the score, in red when the answer is wrong',
    'example', 'label', 'run 1, training mode', 'run 2, training mode', 'run 3, training mode', 'evaluation mode',
    'as shipped, in training mode: 7, 8, and 6 of 10 right, for one and the same checkpoint',
    'in evaluation mode: 9 of 10 right, in every run; no input is switched off, and no random number is drawn',
    'practice: the mode is put back after a validation, so 6 of 6 steps run in training mode, and not 3',
    'an input that stays, and counts double', 'an input that is switched off', 'an input as it is, in evaluation mode']) assert.ok(texts.includes(text), text);
  assert.deepEqual(written.filter((entry) => /training mode$|^evaluation mode$/.test(entry.text) && entry.y === 74).map((entry) => entry.color), [RED, RED, RED, GREEN]);
  assert.deepEqual(written.filter((entry) => entry.y > 360 && entry.y < 420).map((entry) => entry.color), [RED, GREEN, AMBER]);
  assert.equal(texts.filter((text) => /^[+-]\d+\.\d\d$/.test(text)).length, 40, 'forty scores: ten examples in four validations');
});

// ---------------------------------------------------------------- motion

const when = (kind, seconds) => beatOf(kind).start + seconds;
const drawnAt = (seconds, of = scene) => frame(W, H, of, drawScene, seconds);
const restingAt = (seconds, of = scene) => frame(W, H, (moment) => ({ ...of(moment), motion: undefined }), drawScene, seconds);
// Every 0.02 s of a step, and its very last moment.
const framesOf = (beat, of = scene) => {
  const out = [];
  for (let t = beat.start; t < beat.start + beat.duration - 1e-6; t += 0.02) out.push([t, drawnAt(t, of)]);
  out.push([beat.start + beat.duration - 1e-6, drawnAt(beat.start + beat.duration - 1e-6, of)]);
  return out;
};
const oneWay = (values, what) => values.forEach((value, step) => step === 0 || assert.ok(value >= values[step - 1] - 1e-9, `${what} only goes one way`));
const howMany = (values) => new Set(values.map((value) => value.toFixed(2))).size;
// An eased run, sampled every 0.02 s: the steps from one frame to the next rise to one peak and then fall, with no
// jump at either end, and the first and the last step are small beside the largest: it starts slowly and settles
// slowly, which a run at an even pace does not.
const smooth = (values, what) => {
  const steps = values.slice(1).map((value, k) => value - values[k]);
  const peak = steps.indexOf(Math.max(...steps));
  steps.forEach((step, k) => k === 0 || assert.ok(k <= peak ? step >= steps[k - 1] - 1e-9 : step <= steps[k - 1] + 1e-9, `${what} runs smoothly, with no jump`));
  const moving = steps.filter((step) => step > 1e-9);
  assert.ok(moving.length >= 5 && moving[0] < steps[peak] / 2 && moving.at(-1) < steps[peak] / 2, `${what} starts slowly and settles slowly`);
};
// A text that drops (or, with `below`, rises) DROP px into its place and settles there within `soon` seconds of coming in; gives when it was first drawn.
const settles = (frames, find, rest, what, below = false, soon = 0.5) => {
  const items = frames.map(([t, picture]) => [t, picture.texts.find((item) => item.alpha > 0 && find(item))]).filter(([, item]) => item);
  const values = items.map(([, item]) => item.y);
  assert.ok(values.length > 0, `${what} is drawn`);
  oneWay(below ? values.map((y) => -y) : values, what);
  assert.ok(howMany(values) >= 5 && within(values[0], rest + (below ? DROP : -DROP), 1) && within(values.at(-1), rest), `${what} comes ${DROP} px into place`);
  smooth(below ? values.map((y) => -y) : values, what);
  assert.ok(items.find(([, item]) => within(item.y, rest))[0] - items[0][0] <= soon, `${what} is in place within ${soon} seconds of coming in`);
  return items[0][0];
};
// A text that fades in from nearly nothing to full, never back.
const fades = (frames, find, what) => {
  const alphas = frames.map(([, picture]) => picture.texts.find((item) => item.alpha > 0 && find(item))).filter(Boolean).map((item) => item.alpha);
  oneWay(alphas, `${what}, fading in`);
  assert.ok(alphas[0] < 0.2 && alphas.at(-1) === 1, `${what} fades in as it comes`);
};
// A bar that grows: its length in each frame where it is drawn, from under a third of its full length to all of it,
// smoothly. Gives when it was first drawn and when it was whole.
const growing = (frames, find, length, full, what) => {
  const items = frames.map(([t, picture]) => [t, picture.rects.find(find)]).filter(([, rect]) => rect);
  const values = items.map(([, rect]) => length(rect));
  assert.ok(values.length > 0, `${what} is drawn`);
  oneWay(values, what);
  assert.ok(values[0] < full / 3 && within(values.at(-1), full, 1e-6) && howMany(values) >= 5, `${what} grows to its full length`);
  smooth(values, what);
  return [items[0][0], items.find(([, rect]) => within(length(rect), full, 1e-6))[0]];
};
// A ring that closes in on a box from CLOSE_IN px out, in its colour, and fades once it has closed; gives when it was first drawn.
const closesOn = (frames, color, box, what) => {
  const own = (picture) => picture.paths.find((item) => item.kind === 'stroke' && item.color === color && item.alpha > 0 && within((item.box[0] + item.box[2]) / 2, box[0] + box[2] / 2, 1e-6)
    && within((item.box[1] + item.box[3]) / 2, box[1] + box[3] / 2, 1e-6) && within(item.box[3] - item.box[1] - (item.box[2] - item.box[0]), box[3] - box[2], 1e-6));
  const items = frames.map(([t, picture]) => [t, own(picture)]).filter(([, item]) => item);
  const widths = items.map(([, item]) => item.box[2] - item.box[0]);
  assert.ok(widths.length > 0, `${what} is ringed`);
  oneWay(widths.map((w) => -w), `the ring on ${what}`);
  assert.ok(howMany(widths) >= 5 && within(widths[0], box[2] + 2 * CLOSE_IN, 0.6) && within(widths.at(-1), box[2], 1e-6), `the ring on ${what} is seen closing in`);
  assert.ok(items.find(([, item]) => within(item.box[2] - item.box[0], box[2], 1e-6))[0] - items[0][0] <= 0.35, `the ring on ${what} has closed within 0.35 seconds of coming in`);
  const alphas = items.filter(([, item]) => within(item.box[2] - item.box[0], box[2], 1e-6)).map(([, item]) => item.alpha);
  oneWay(alphas.map((alpha) => -alpha), `the ring on ${what}, fading`);
  assert.ok(alphas[0] === 1 && alphas.at(-1) < 0.1, `the ring on ${what} fades once it has closed`);
  return items[0][0];
};
// The rings drawn in a step, each once, by colour and centre: a centre within half a pixel of one already found is the
// same ring, whatever the rounding of its sides.
const ringsOf = (frames) => {
  const seen = [];
  for (const [, picture] of frames) {
    for (const item of picture.paths) {
      if (item.kind !== 'stroke' || item.alpha <= 0) continue;
      const x = (item.box[0] + item.box[2]) / 2, y = (item.box[1] + item.box[3]) / 2;
      if (!seen.some((one) => one.color === item.color && Math.abs(one.x - x) < 0.5 && Math.abs(one.y - y) < 0.5)) seen.push({ color: item.color, x, y });
    }
  }
  return seen;
};
// Worked out here, where the canvas cannot measure and a sign is 0.6 of the size of its type (6.3 px at 10.5 px, 5.4
// px at 9 px): the box of the six squares of a row, 2 px out; of a score, with the word wrong when it is there, 2 px
// out; and of a part of a line of text, `pad` px out.
const squaresBox = (column, index) => [COLUMNS[column] - 2, rowY(index) - 2, 5 * 14 + 11 + 4, 15];
const scoreBox = (column, index, text, wrong) => [COLUMNS[column] + 94 - 2, rowY(index) - 1, (wrong ? 40 + 5 * 5.4 : text.length * 6.3) + 4, 15];
const partBox = (x, y, before, text, pad) => [x + before.length * 6.3 - pad, y - 11, text.length * 6.3 + 2 * pad, 15];
const COUNT_Y = rowY(10) + 12;
// A text found by its text and where it rests, anywhere from DROP px above it.
const dropping = (text, x, y) => (item) => item.text === text && within(item.x, x, 1e-6) && item.y <= y && item.y >= y - DROP;
// In every frame, the texts and squares of the columns before `column` are all where they rest.
const standStill = (frames, column) => frames.every(([, picture]) => [...picture.texts, ...picture.rects.filter((rect) => rect.w === SQUARE), ...picture.strokes].filter((item) => item.x >= COLUMNS[0] - 1 && item.x < COLUMNS[column] - 1 && item.y < COUNT_Y + 1)
  .every((item) => item.text === undefined ? within((item.y - ROW_TOP) % ROW, 0) || within((item.y - ROW_TOP) % ROW, 0.5) : within((item.y - 10 - ROW_TOP) % ROW, 0) || item.y === 74 || within(item.y, COUNT_Y)));
const columnsOf = [...trace.runs.map((run) => ({ name: `run ${run.seed}, training mode`, ...run })), { name: 'evaluation mode', ...trace.evaluation }];

for (const [column, kind] of [[0, 'run1'], [1, 'run2'], [2, 'run3']]) {
  test(`in motion each row of run ${column + 1} drops into its place as it fades in, its squares and its score together, one after another from the top; its count drops in after the last row; and a red ring closes on each wrong answer once its row is in place`, () => {
    const frames = framesOf(beatOf(kind));
    const { name, scores, answers, right, kept } = columnsOf[column];
    const x = COLUMNS[column];
    const came = scores.map((value, index) => {
      const rest = rowY(index) + 10;
      const own = settles(frames, dropping(signed(value), x + X_SCORE, rest), rest, `the score of example ${index + 1}`);
      fades(frames, dropping(signed(value), x + X_SCORE, rest), `the score of example ${index + 1}`);
      // In every frame where the score of the row is drawn, its six squares are drawn as far up as it is.
      frames.forEach(([, picture]) => {
        const score = picture.texts.find((item) => item.alpha > 0 && dropping(signed(value), x + X_SCORE, rest)(item));
        if (!score) return;
        const top = score.y - 10;
        kept[index].forEach((stays, place) => assert.ok(stays ? picture.rects.some((rect) => within(rect.x, x + place * PITCH) && within(rect.y, top) && rect.w === SQUARE && rect.color === INK)
          : picture.strokes.some((rect) => within(rect.x, x + place * PITCH + 0.5) && within(rect.y, top + 0.5)), `square ${place + 1} of example ${index + 1} drops with its score`));
      });
      return own;
    });
    oneWay(came, 'the rows, from the top');
    assert.ok(howMany(came) === 10 && within(came[0], when(kind, 0.4), 0.03), 'one row after another, the first as the step begins to fill');
    assert.ok(within(settles(frames, (item) => dropping(name, x, 74)(item) && item.color === RED, 74, 'the name of the column'), came[0]), 'the name drops with the first row');
    fades(frames, dropping(name, x, 74), 'the name of the column');
    const count = settles(frames, dropping(`${right} of 10 right`, x, COUNT_Y), COUNT_Y, 'the count of the column');
    assert.ok(count > came[9] + 0.3, 'the count comes after the last row');
    const wrong = answers.map((answer, index) => [answer, index]).filter(([answer, index]) => answer !== LABELS[index]).map(([, index]) => index);
    for (const index of wrong) {
      const ring = closesOn(frames, RED, scoreBox(column, index, signed(scores[index]), true), `the wrong answer of example ${index + 1}`);
      assert.ok(ring > came[index] + 0.35 && ring - came[index] < 0.45, `example ${index + 1} is ringed once its row is in place`);
    }
    assert.deepEqual([wrong.length, ringsOf(frames).length], [[3, 2, 4][column], [3, 2, 4][column]], 'one ring for each wrong answer');
    assert.ok(standStill(frames, column), 'the columns before stand still');
  });
}

test('in motion the band grows from its left across the row of the sixth example as it fades in; then rings close on its squares and its score in each run in turn, red where its answer is wrong and white where it is right', () => {
  const frames = framesOf(beatOf('one'));
  const [first, whole] = growing(frames, (rect) => rect.color === BAND, (rect) => rect.w, W - 2 * 22, 'the band');
  assert.ok(within(first, when('one', 0.3), 0.03) && within(whole, when('one', 0.8), 0.03), 'the band grows as the step begins, for half a second');
  assert.ok(frames.every(([, picture]) => picture.rects.filter((rect) => rect.color === BAND).every((rect) => rect.x === 22 && rect.y === rowY(FOLLOW) - 4)), 'from its left, on the row of the sixth example');
  const colors = trace.runs.map((run, column) => (run.answers[FOLLOW] === LABELS[FOLLOW] ? INK : RED));
  const rings = trace.runs.map((run, column) => {
    const right = colors[column] === INK;
    const own = closesOn(frames, colors[column], squaresBox(column, FOLLOW), `the squares of the sixth example in run ${column + 1}`);
    assert.ok(within(closesOn(frames, colors[column], scoreBox(column, FOLLOW, signed(run.scores[FOLLOW]), !right), `the score of the sixth example in run ${column + 1}`), own), `its squares and its score are ringed together in run ${column + 1}`);
    return own;
  });
  assert.deepEqual(colors, [RED, INK, RED], 'wrong, right, wrong');
  assert.ok(rings[0] > whole && rings[1] > rings[0] + 0.8 && rings[2] > rings[1] + 0.8, 'one run after another, once the band is whole');
  assert.ok(standStill(frames, 3), 'the three runs stand still');
  assert.equal(ringsOf(frames).length, 6, 'six rings in this step');
});

test('in motion each row of evaluation mode drops into its place as it fades in, one after another from the top; its count drops in after the last; a green ring closes on the squares and the score of the sixth example once its row is in place, and a red ring on the one wrong answer', () => {
  const frames = framesOf(beatOf('evaluation'));
  const x = COLUMNS[3];
  const came = trace.evaluation.scores.map((value, index) => {
    const rest = rowY(index) + 10;
    const own = settles(frames, dropping(signed(value), x + X_SCORE, rest), rest, `the score of example ${index + 1}`);
    fades(frames, dropping(signed(value), x + X_SCORE, rest), `the score of example ${index + 1}`);
    frames.forEach(([, picture]) => {
      const score = picture.texts.find((item) => item.alpha > 0 && dropping(signed(value), x + X_SCORE, rest)(item));
      if (score) assert.ok([0, 1, 2, 3, 4, 5].every((place) => picture.rects.some((rect) => within(rect.x, x + place * PITCH) && within(rect.y, score.y - 10) && rect.color === SLATE)), `the squares of example ${index + 1} drop with its score`);
    });
    return own;
  });
  oneWay(came, 'the rows, from the top');
  assert.ok(howMany(came) === 10 && within(came[0], when('evaluation', 0.4), 0.03), 'one row after another');
  assert.ok(within(settles(frames, (item) => dropping('evaluation mode', x, 74)(item) && item.color === GREEN, 74, 'the name of the column'), came[0]), 'the name drops with the first row');
  fades(frames, dropping('evaluation mode', x, 74), 'the name of the column');
  assert.ok(settles(frames, dropping('9 of 10 right', x, COUNT_Y), COUNT_Y, 'the count of evaluation mode') > came[9] + 0.3, 'the count comes after the last row');
  const sixth = closesOn(frames, GREEN, squaresBox(3, FOLLOW), 'the squares of the sixth example');
  assert.ok(within(closesOn(frames, GREEN, scoreBox(3, FOLLOW, '+1.67', false), 'the score of the sixth example'), sixth) && sixth > came[FOLLOW] + 0.35 && sixth - came[FOLLOW] < 0.45, 'the sixth example is ringed once its row is in place');
  const wrong = closesOn(frames, RED, scoreBox(3, 9, '-0.32', true), 'the one wrong answer');
  assert.ok(wrong > came[9] + 0.35 && wrong - came[9] < 0.45, 'the wrong answer is ringed once its row is in place');
  assert.ok(standStill(frames, 3), 'the three runs stand still');
  assert.equal(ringsOf(frames).length, 3, 'three rings in this step');
});

test('in motion the line as shipped rises in, and red rings close on the counts of the three runs and on what it says of them, together; then the line of the rule rises in, and green rings close on the count of evaluation mode and on what it says of it', () => {
  const frames = framesOf(beatOf('totals'));
  const shipped = settles(frames, (item) => item.text === 'as shipped, in training mode: 7, 8, and 6 of 10 right, for one and the same checkpoint' && item.x === X_EXAMPLE, 372, 'the line as shipped', true, 0.6);
  const red = [...trace.runs.map((run, column) => closesOn(frames, RED, partBox(COLUMNS[column], COUNT_Y, '', `${run.right} of 10 right`, 2), `the count of run ${column + 1}`)),
    closesOn(frames, RED, partBox(X_EXAMPLE, 372, 'as shipped, in training mode: ', '7, 8, and 6 of 10 right', 2), 'what the line as shipped says of them')];
  assert.ok(red.every((ring) => within(ring, red[0])) && red[0] > shipped + 0.5, 'the three counts and the line are ringed together, once the line is in place');
  const rule = settles(frames, (item) => item.text === 'in evaluation mode: 9 of 10 right, in every run; no input is switched off, and no random number is drawn' && item.x === X_EXAMPLE, 390, 'the line of the rule', true, 0.6);
  const green = [closesOn(frames, GREEN, partBox(COLUMNS[3], COUNT_Y, '', '9 of 10 right', 2), 'the count of evaluation mode'), closesOn(frames, GREEN, partBox(X_EXAMPLE, 390, 'in evaluation mode: ', '9 of 10 right, in every run', 2), 'what the line of the rule says of it')];
  assert.ok(within(green[0], green[1]) && red[0] < rule && green[0] > rule + 0.5, 'then the line of the rule, and its rings');
  assert.ok(standStill(frames, 4), 'the columns stand still');
  assert.equal(ringsOf(frames).length, 6, 'six rings in this step');
});

test('in motion the line of the practice rises in, and amber rings close on what the answer changes and then on what that comes to', () => {
  const frames = framesOf(beatOf('practice'));
  const line = settles(frames, (item) => item.text === 'practice: the mode is put back after a validation, so 6 of 6 steps run in training mode, and not 3' && item.x === X_EXAMPLE, 408, 'the line of the practice', true, 0.6);
  const change = closesOn(frames, AMBER, partBox(X_EXAMPLE, 408, 'practice: ', 'the mode is put back after a validation', 2), 'what the answer changes');
  const steps = closesOn(frames, AMBER, partBox(X_EXAMPLE, 408, 'practice: the mode is put back after a validation, so ', '6 of 6 steps run in training mode', 2), 'what that comes to');
  assert.ok(line + 0.5 < change && change + 0.5 < steps, 'the line, what the answer changes, and what that comes to');
  assert.ok(frames.every(([, picture]) => picture.texts.filter((item) => item.x === X_EXAMPLE && (Math.abs(item.y - 372) < 7 || Math.abs(item.y - 390) < 7)).every((item) => item.y === 372 || item.y === 390)), 'the lines above stand still');
  assert.equal(ringsOf(frames).length, 2, 'two rings in this step');
});

test('every step ends on the picture at rest: no ring is left, every part is either not there yet or in place, and the frame is the one drawn without motion', () => {
  const picture = (out) => JSON.stringify([out.rects, out.strokes, out.texts, out.paths]);
  for (const beat of timeline.beats) {
    const end = beat.start + beat.duration - 1e-6;
    const { motion } = scene(end);
    assert.deepEqual(motion.rings, [], `${beat.kind}: no ring`);
    const values = [...motion.rows.flat(), ...motion.counts, motion.band, ...Object.values(motion.texts)];
    assert.ok(values.length === 40 + 4 + 1 + 3 && values.every((value) => value === 0 || value === 1), `${beat.kind}: every part is either not there yet or in place`);
    assert.equal(picture(drawnAt(end)), picture(restingAt(end)), `${beat.kind}: the moving picture ends on the picture at rest`);
  }
});

test('for other inputs too every step ends on the picture at rest; with the label of the sixth example turned round, its rings turn round with it, and a column of six examples is ringed in its own time', () => {
  const picture = (out) => JSON.stringify([out.rects, out.strokes, out.texts, out.paths]);
  const variant = (changed) => { const given = { ...data, ...changed }; const traced = buildTrace(given); const line = buildTimeline(traced); return { traced, line, of: (seconds) => sceneAt(line, traced, given, seconds) }; };
  const turned = variant({ examples: EXAMPLES.map(([inputs, label], index) => [inputs, index === FOLLOW ? 1 - label : label]) });
  const six = variant({ examples: EXAMPLES.slice(0, 6), kept: Object.fromEntries(Object.entries(KEPT).map(([seed, rows]) => [seed, rows.slice(0, 6)])) });
  for (const given of [turned, six]) {
    for (const beat of given.line.beats) {
      const end = beat.start + beat.duration - 1e-6;
      assert.deepEqual(given.of(end).motion.rings, [], `${beat.kind}: no ring`);
      assert.equal(picture(drawnAt(end, given.of)), picture(restingAt(end, given.of)), `${beat.kind}: the picture at rest`);
    }
  }
  const framesIn = (given, kind) => framesOf(given.line.beats.find((beat) => beat.kind === kind), given.of);
  // The sixth example with the label 0: right where its score is not above zero, and wrong in evaluation mode.
  const one = framesIn(turned, 'one');
  assert.deepEqual(turned.traced.runs.map((run) => run.answers[FOLLOW] === 0), [true, false, true]);
  [INK, RED, INK].forEach((color, column) => closesOn(one, color, squaresBox(column, FOLLOW), `the squares of the sixth example in run ${column + 1}`));
  const evaluation = framesIn(turned, 'evaluation');
  closesOn(evaluation, RED, squaresBox(3, FOLLOW), 'the squares of the sixth example, wrong in evaluation mode');
  closesOn(evaluation, RED, scoreBox(3, FOLLOW, '+1.67', true), 'its score, with the word wrong');
  assert.deepEqual(ringsOf(evaluation).map((ring) => ring.color), [RED, RED, RED], 'its squares and its score once, and the other wrong answer');
  // Six examples: the rows come a sixth of the fill apart, and each wrong answer is ringed once its row is in place.
  const run = framesIn(six, 'run1');
  const wrong = six.traced.runs[0].answers.map((answer, index) => [answer, index]).filter(([answer, index]) => answer !== LABELS[index]).map(([, index]) => index);
  assert.deepEqual(wrong, [0, 5]);
  for (const index of wrong) {
    const came = run.find(([, picture]) => picture.texts.some((item) => item.alpha > 0 && dropping(signed(six.traced.runs[0].scores[index]), COLUMNS[0] + X_SCORE, rowY(index) + 10)(item)))[0];
    const ring = closesOn(run, RED, scoreBox(0, index, signed(six.traced.runs[0].scores[index]), true), `the wrong answer of example ${index + 1}`);
    assert.ok(within(came, six.line.beats[0].start + 0.4 + 2.4 * index / 6, 0.03) && ring > came + 0.35 && ring - came < 0.45, `example ${index + 1} of six is ringed once its row is in place`);
  }
});
