// The lesson animation must replay the real validations: its trace is compared
// with the fixture the Python suite derives from solution.py and the practice
// files, its timeline must be a reading pace, and its scenes must stay
// consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, forward, answerOf, loopSteps, FOLLOW,
  X_EXAMPLE, X_LABEL, COLUMNS, ROW_TOP, ROW, SQUARE, PITCH, X_SCORE, X_WRONG, rowY, W, H } from '../scenarios/evaluate-with-dropout-switched-off/visuals/evalModeModel.js';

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
