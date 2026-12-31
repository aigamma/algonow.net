// The lesson animation must replay the real scores: its trace is compared with
// the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, accuracyShipped, scored, utility, W, H, BARS, LINES, ROW_Y, X0, STEP, TILE, DROP } from '../scenarios/coverage-beside-accuracy-when-a-model-abstains/visuals/abstainScoresModel.js';

const at = (relative) => new URL(`../scenarios/coverage-beside-accuracy-when-a-model-abstains/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(at('answers.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(at('expected-trace.json'), 'utf8'));
const output = fs.readFileSync(at('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(at('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const { gold: GOLD } = data;
const { A: MODEL_A, B: MODEL_B } = data.models;
// The four counts, each taken by itself over the questions.
const counted = (answers, gold) => ({
  answered: answers.filter((answer) => answer !== null).length,
  correct: answers.filter((answer, place) => answer !== null && answer === gold[place]).length,
  wrong: answers.filter((answer, place) => answer !== null && answer !== gold[place]).length,
  abstained: answers.filter((answer) => answer === null).length,
});
// A context that writes down the text and the rectangles that are drawn, with their color.
function recorder() {
  const calls = new Set();
  const written = [];
  const filled = [];
  const outlined = [];
  const state = {};
  const ctx = new Proxy({}, {
    get: (target, key) => (key === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(key));
      if (key === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle });
      if (key === 'fillRect') filled.push({ x: args[0], y: args[1], width: args[2], height: args[3], color: state.fillStyle });
      if (key === 'strokeRect') outlined.push({ x: args[0], y: args[1], width: args[2], height: args[3], color: state.strokeStyle });
      return undefined;
    }),
    set: (target, key, value) => { state[key] = value; return true; },
  });
  return { ctx, calls, written, filled, outlined };
}

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  const cases = [[MODEL_A, GOLD], [MODEL_B, GOLD], [['', 0, null, 'x'], ['', 0, 'y', 'z']], [[null, null], ['x', 'y']], [['y'], ['x']]];
  for (const [answers, gold] of cases) {
    const result = scored(answers, gold);
    const counts = counted(answers, gold);
    assert.deepEqual([result.answered, result.correct, result.wrong, result.abstained], [counts.answered, counts.correct, counts.wrong, counts.abstained]);
    assert.equal(result.coverage, counts.answered / gold.length);
    assert.equal(result.of_all, counts.correct / gold.length);
    assert.equal(result.when_answering, counts.answered ? counts.correct / counts.answered : null);
    if (counts.answered) assert.equal(accuracyShipped(answers, gold), result.when_answering, 'what shipped is the accuracy when answering');
    else assert.throws(() => accuracyShipped(answers, gold), (error) => error.name === 'ZeroDivisionError');
    for (const penalty of [0, 0.5, 1, 3]) assert.equal(utility(answers, gold, penalty), counts.correct - penalty * counts.wrong);
  }
  assert.throws(() => scored(MODEL_A.slice(0, 11), GOLD), (error) => error.name === 'ValueError' && error.message === '11 answers for 12 questions');
  assert.throws(() => scored([], []), (error) => error.name === 'ValueError');
  assert.deepEqual([accuracyShipped(MODEL_A, GOLD), accuracyShipped(MODEL_B, GOLD)], [0.75, 1]);
  assert.deepEqual([MODEL_A.length, MODEL_B.filter((answer) => answer === null).length], [12, 7], 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty-four seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['intro', 'silent', 'shipped', 'hidden', 'three', 'ofall', 'price', 'practice']);
});

test('captions state the measured results, in the numbers the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['12 questions, and what model A did with each of them: 9 answers are right, and 3 are wrong',
    'It answers 5 questions, all of them correctly, and leaves 7 open',
    'the correct answers divided by the questions that were answered: 75% for A, and 100% for B',
    'That number does not see the 7 open questions. B is ahead with 100%, having answered 42% of the questions',
    'Coverage: 100% for A and 42% for B. Accuracy when answering: 75% and 100%. Correct of all: 75% and 42%',
    'Of all 12 questions, A answers 9 correctly, and B answers 5',
    'A gives 3 wrong answers, and B leaves 7 questions open',
    'With a penalty of 1, A has 6 points and B has 5. With 3, A has 0, and B still 5']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ['A            12        9      3          0         75%      100%             75%     75%',
    'B             5        5      0          7        100%       42%            100%     42%', 'as shipped, B is ahead: 100% against 75%',
    'of all 12 questions, A answers 9 correctly and B answers 5', 'A gives 3 wrong answers and leaves 0 questions open; B gives 0 and leaves 7']) assert.ok(output.includes(printed), printed);
  for (const printed of ['      1     6     5', '      3     0     5', 'B is ahead once a wrong answer costs more than 1.33 correct ones']) assert.ok(practiceOutput.includes(printed), printed);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('the answers come question by question, and a number waits for the answers it is made of', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where = `at ${t.toFixed(2)}`;
    const [a, b] = now.rows;
    for (const row of now.rows) {
      for (let place = 1; place < row.tiles.length; place += 1) assert.ok(row.tiles[place - 1].shown >= row.tiles[place].shown, `one question after the other ${where}`);
      if (row.counted > 0) assert.ok(row.tiles.every((entry) => entry.shown === 1), `the answers are counted when all of them are on show ${where}`);
      if (row.shippedLine > 0) assert.equal(row.counted, 1, where);
      if (row.ratesLine > 0) assert.ok(row.shippedLine === 1 && now.unseen === 1, `the three rates come after the number that shipped and what it does not see ${where}`);
    }
    if (b.tiles[0].shown > 0) assert.equal(a.counted, 1, `model B comes after model A ${where}`);
    if (b.shippedLine > 0) assert.equal(a.shippedLine, 1, where);
    if (now.unseen > 0) assert.equal(b.shippedLine, 1, where);
    if (b.ratesLine > 0) assert.equal(a.ratesLine, 1, where);
    if (now.ofAll > 0) assert.equal(b.ratesLine, 1, where);
    if (now.price > 0) assert.equal(now.ofAll, 1, where);
    if (now.practiceLine > 0) assert.equal(now.price, 1, where);
  }
  const hidden = scene(beatOf('hidden').start + 2);
  assert.deepEqual([hidden.unseen, hidden.rows[0].ratesLine, hidden.rows[1].shippedLine], [1, 0, 1], 'what the number does not see has a step to itself');
});

test('the tiles are the answers of the models, and the numbers beside them are the counts', () => {
  const end = scene(timeline.duration);
  const outcome = (answer, right) => (answer === null ? 'open' : (answer === right ? 'correct' : 'wrong'));
  assert.deepEqual(end.rows[0].tiles.map((entry) => entry.result), MODEL_A.map((answer, place) => outcome(answer, GOLD[place])));
  assert.deepEqual(end.rows[1].tiles.map((entry) => entry.result), MODEL_B.map((answer, place) => outcome(answer, GOLD[place])));
  for (const [row, answers] of [[end.rows[0], MODEL_A], [end.rows[1], MODEL_B]]) {
    const counts = counted(answers, GOLD);
    assert.deepEqual([row.answered, row.correct, row.wrong, row.abstained], [counts.answered, counts.correct, counts.wrong, counts.abstained]);
    assert.equal(row.tiles.filter((entry) => entry.result === 'correct').length, counts.correct);
    assert.equal(row.tiles.filter((entry) => entry.result === 'open').length, counts.abstained);
  }
  const { ctx, written, filled, outlined } = recorder();
  drawScene(ctx, end);
  const inRows = (rect) => rect.y >= 100 && rect.y < 300;
  assert.equal(filled.filter((rect) => rect.color === '#5fd4d0' && inRows(rect)).length, 9 + 5, 'a filled tile for every correct answer');
  assert.equal(filled.filter((rect) => rect.color === '#e2606c' && inRows(rect)).length, 3, 'and a red one for every wrong answer');
  assert.equal(outlined.filter((rect) => rect.color === '#9aa5bd' && inRows(rect)).length, 7, 'and an outline for every question left open');
  assert.equal(outlined.filter((rect) => rect.color === '#e2606c' && inRows(rect)).length, 7, 'each of which is marked as not counted');
  const words = (word) => written.filter((entry) => entry.text === word).length;
  assert.deepEqual([words('right'), words('wrong'), words('open')], [14, 3, 7]);
});

test('the final scene holds both models, the number that shipped, the three rates, and the practice line', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual([end.questions, end.unseen, end.ofAll, end.price, end.practiceLine], [12, 1, 1, 1, 1]);
  const [a, b] = end.rows;
  assert.deepEqual([a.name, a.shipped, a.coverage, a.whenAnswering, a.ofAll], ['A', '75%', '100%', '75%', '75%']);
  assert.deepEqual([b.name, b.shipped, b.coverage, b.whenAnswering, b.ofAll], ['B', '100%', '42%', '100%', '42%']);
  assert.ok(end.rows.every((row) => row.counted === 1 && row.shippedLine === 1 && row.ratesLine === 1 && row.tiles.every((entry) => entry.shown === 1)));
  assert.deepEqual(end.practice, [{ penalty: 0, A: 9, B: 5 }, { penalty: 1, A: 6, B: 5 }, { penalty: 2, A: 3, B: 5 }, { penalty: 3, A: 0, B: 5 }]);
});

test('every sampled moment is consistent: two rows of twelve, values in range, and steps that only add', () => {
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    assert.ok(now.caption.length > 20, `caption at ${t}`);
    assert.deepEqual(now.rows.map((row) => row.tiles.length), [12, 12]);
    const values = [now.unseen, now.ofAll, now.price, now.practiceLine, ...now.rows.flatMap((row) => [row.counted, row.shippedLine, row.ratesLine, ...row.tiles.map((entry) => entry.shown)])];
    for (const value of values) assert.ok(value >= 0 && value <= 1);
    if (before) values.forEach((value, index) => assert.ok(value >= before[index], `nothing is taken back at ${t}`));
    before = values;
  }
  assert.ok(scene(0).rows.every((row) => row.tiles.every((entry) => entry.shown === 0)));
});

test('drawScene writes the numbers into the finished picture, and runs against a bare 2D context at sampled moments', () => {
  const { ctx, calls, written } = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  written.length = 0;
  drawScene(ctx, scene(timeline.duration));
  for (const needed of ['fillRect', 'fillText', 'strokeRect']) assert.ok(calls.has(needed), needed);
  const texts = written.map((entry) => entry.text);
  for (const text of ['model A', 'model B', '9 right, 3 wrong', '5 right, 7 open', 'as shipped: 9 correct of 12 answered, 75%', 'as shipped: 5 correct of 5 answered, 100%',
    'coverage 100%, accuracy when answering 75%, correct of all 75%', 'coverage 42%, accuracy when answering 100%, correct of all 42%',
    'not counted as shipped: 7 of 12 questions', 'of all 12 questions, A answers 9 correctly and B answers 5',
    'A gives 3 wrong answers; B gives 0, and leaves 7 questions open',
    'practice: with a penalty of 1 for a wrong answer, A has 6 points and B 5; with a penalty of 3, A has 0 and B 5',
    'a correct answer', 'a wrong answer', 'a question left open']) assert.ok(texts.includes(text), text);
  assert.deepEqual(written.filter((entry) => entry.y === 86 && entry.text !== 'question').map((entry) => entry.text), ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12']);
  // The number that shipped is written in amber, and the three rates in green.
  assert.equal(written.filter((entry) => entry.text.startsWith('as shipped:') && entry.color === '#f0b94b').length, 2);
  assert.equal(written.filter((entry) => entry.text.startsWith('coverage') && entry.color === '#62d98a').length, 2);
});

// ---------------------------------------------------------------- the motion
// Each answer drops into its row, the numbers grow as bars on the rows of their lines, red rings grow around the
// questions B left open, the two counts of correct answers of all come down to the line that compares them, and the
// price grows as a red bar and an outline. These tests hold the motion to the counts.

const near = (one, other) => Math.abs(one - other) < 1e-9;
// A context for the motion tests: filled rectangles as rects, outlines as strokes, each with its color.
function motionRecorder() {
  const rects = [];
  const strokes = [];
  const state = {};
  const ctx = new Proxy({}, {
    get: (target, key) => (key === 'canvas' ? { width: W, height: H } : (...args) => {
      if (key === 'fillRect') rects.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.fillStyle });
      if (key === 'strokeRect') strokes.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.strokeStyle });
      return undefined;
    }),
    set: (target, key, value) => { state[key] = value; return true; },
  });
  return { ctx, rects, strokes };
}
const drawnAt = (seconds) => { const drawn = motionRecorder(); drawScene(drawn.ctx, scene(seconds)); return drawn; };
const SPAN = (kind) => { const list = []; for (let local = 0; local <= beatOf(kind).duration + 1e-9; local += 0.05) list.push(beatOf(kind).start + local); return list; };
const COUNTS = { A: counted(MODEL_A, GOLD), B: counted(MODEL_B, GOLD) };
const micro = (value) => Math.round(value * 1e6) / 1e6;
const barsOn = (drawn, y) => drawn.rects.filter((rect) => near(rect.y, y - BARS.high) && rect.h === BARS.high && rect.x >= BARS.x - 1e-9).map((rect) => [micro(rect.x), micro(rect.w), rect.color]);

test('each answer drops into its place in the row, and never comes up again', () => {
  for (const [index, kind] of [[0, 'intro'], [1, 'silent']]) {
    const last = new Map();
    for (const t of SPAN(kind)) {
      const drawn = drawnAt(t);
      const tiles = drawn.rects.filter((rect) => rect.w === TILE && rect.h === TILE && rect.y > ROW_Y[index] - 30 && rect.y < ROW_Y[index] + 1);
      for (const rect of tiles) {
        const place = Math.round((rect.x - X0) / STEP);
        assert.ok(rect.y >= ROW_Y[index] - DROP - 1e-9 && rect.y <= ROW_Y[index] + 1e-9, `answer ${place + 1} drops from above its place at ${t}`);
        assert.ok(rect.y >= (last.get(place) ?? -Infinity) - 1e-9, `answer ${place + 1} only goes down at ${t}`);
        last.set(place, rect.y);
      }
    }
    for (const [place, y] of last) assert.ok(near(y, ROW_Y[index]), `answer ${place + 1} ends in its place`);
    assert.ok([...last.values()].length > 0 || index === 1, 'filled answers are seen dropping');
  }
});

test('the numbers grow as bars on the rows of their lines, to lengths in proportion to the counts', () => {
  const end = drawnAt(timeline.duration);
  for (const [index, name] of ['A', 'B'].entries()) {
    const { correct, answered } = COUNTS[name];
    const y = ROW_Y[index];
    assert.deepEqual(barsOn(end, y + 64), [[BARS.x, micro(BARS.shipped * correct / answered), '#f0b94b']], `the score that shipped for ${name}`);
    assert.deepEqual(barsOn(end, y + 82), [answered / 12, correct / answered, correct / 12].map((value, part) => [BARS.x + part * BARS.gap, micro(BARS.rate * value), '#62d98a']), `coverage, accuracy when answering, and correct of all, for ${name}`);
  }
  assert.ok(near(barsOn(end, ROW_Y[1] + 64)[0][1], BARS.shipped) && barsOn(end, ROW_Y[0] + 64)[0][1] < BARS.shipped, 'as shipped, B looks perfect and A does not');
  assert.deepEqual(barsOn(end, LINES.ofAll), [[BARS.x, micro(BARS.rate * COUNTS.A.correct / 12), '#62d98a'], [BARS.x + BARS.gap, micro(BARS.rate * COUNTS.B.correct / 12), '#62d98a']], 'of all the questions, A first and B second');
  assert.ok(barsOn(end, LINES.ofAll)[0][1] > barsOn(end, LINES.ofAll)[1][1], 'of all the questions, A answers more correctly');
  assert.deepEqual(barsOn(end, LINES.price), [[BARS.x, micro(BARS.rate * COUNTS.A.wrong / 12), '#e2606c']]);
  let before = null;
  for (const t of [...SPAN('shipped'), ...SPAN('three')]) {
    const drawn = drawnAt(t);
    const widths = [0, 1].flatMap((index) => [64, 82].flatMap((line) => barsOn(drawn, ROW_Y[index] + line).map(([x, w]) => [`${index} ${line} ${x}`, w])));
    if (before) for (const [key, w] of widths) assert.ok(w >= (before.get(key) || 0) - 1e-9, `${key} only grows at ${t}`);
    before = new Map(widths);
  }
  const box = end.strokes.find((entry) => entry.color === '#9aa5bd' && near(entry.y, LINES.price - BARS.high + 0.5));
  assert.ok(box && near(box.x, BARS.x + BARS.gap + 0.5) && Math.abs(box.w - (BARS.rate * COUNTS.B.abstained / 12 - 1)) < 1e-6, 'the open questions of B are an outline beside the wrong answers of A');
});

test('red rings grow around the questions B left open, one after another, and around no other answer', () => {
  const open = MODEL_B.map((answer, place) => (answer === null || answer === undefined || answer === '' ? place : -1)).filter((place) => place >= 0);
  const opened = scene(timeline.duration).rows[1].tiles.map((entry, place) => (entry.result === 'open' ? place : -1)).filter((place) => place >= 0);
  assert.equal(opened.length, 7);
  let order = [];
  for (const t of SPAN('hidden')) {
    const drawn = drawnAt(t);
    for (const { x, y, w, h } of drawn.strokes.filter((entry) => entry.color === '#e2606c')) {
      const place = Math.round((x + w / 2 - X0 - TILE / 2) / STEP);
      assert.ok(opened.includes(place), `a ring around answer ${place + 1}, which B left open`);
      assert.ok(near(x + w / 2, X0 + place * STEP + TILE / 2) && near(y + h / 2, ROW_Y[1] + TILE / 2) && w <= TILE + 4 + 1e-9, `the ring of ${place + 1} grows from the middle of its tile`);
      if (!order.includes(place)) order.push(place);
    }
  }
  assert.deepEqual(order, opened, 'the rings come in the order of the questions');
  assert.deepEqual(open, opened, 'the open questions are the answers B did not give');
});

test('the two counts of correct answers of all come down from the rates to the line that compares them', () => {
  for (const [index, name] of ['A', 'B'].entries()) {
    const wide = BARS.rate * COUNTS[name].correct / 12;
    const from = [BARS.x + 2 * BARS.gap, ROW_Y[index] + 82 - BARS.high];
    const to = [BARS.x + index * BARS.gap, LINES.ofAll - BARS.high];
    let seen = 0;
    for (const t of SPAN('ofall')) {
      const moving = drawnAt(t).rects.filter((rect) => near(rect.w, wide) && rect.color === '#62d98a' && rect.h === BARS.high && rect.y > ROW_Y[index] + 82 - BARS.high + 1e-6 && rect.y < LINES.ofAll - BARS.high - 1e-6);
      for (const rect of moving) {
        const share = (rect.y - from[1]) / (to[1] - from[1]);
        assert.ok(share > 0 && share < 1 && near(rect.x, from[0] + (to[0] - from[0]) * share), `the bar of ${name} keeps to its straight way at ${t}`);
        seen += 1;
      }
    }
    assert.ok(seen > 3, `the bar of ${name} is seen on its way`);
  }
});
// ---------------------------------------------------------- further inputs

// After each rest the figure replays two further inputs (alternate-inputs.json): an IT help desk's ten questions,
// each to be routed to a queue, where model A answers all ten and gets two wrong, and model B answers four, all
// correctly, and leaves six open; then a bank's eleven chat questions, where A gets four wrong and B answers six and
// leaves five open. Their traces (alternate-traces.json) are what the Python suite derives from the real functions.
// The tests below hold each to what the lesson's own answers are held to, against what is worked out here apart from
// the model: every count taken by itself over the questions, the rates as whole percents by integer arithmetic, and
// the captions and the texts of the figure written from those.
import { createHash } from 'node:crypto';
import { ease, lerp } from '../src/viz/lessonMotion.js';
import { frame, momentsOf } from './helpers/lesson-motion.mjs';
import { PREFIX, LEFT, NOTE_X, MOST_QUESTIONS, LEAST_WRONG, LEAST_ANSWERED, LEAST_OPEN, PENALTIES }
  from '../scenarios/coverage-beside-accuracy-when-a-model-abstains/visuals/abstainScoresModel.js';

const ALTERNATES = JSON.parse(fs.readFileSync(at('alternate-inputs.json'), 'utf8'));
const ALTERNATE_TRACES = JSON.parse(fs.readFileSync(at('alternate-traces.json'), 'utf8'));
const replayOf = (input, stored, label) => {
  const built = buildTrace(input);
  const laid = buildTimeline(built);
  return { label, data: input, trace: built, stored, timeline: laid, at: (seconds) => sceneAt(laid, built, input, seconds) };
};
const lessonReplay = replayOf(data, expected, "the lesson's answers");
const FURTHER_LABELS = ["the IT help desk's answers", "the bank's answers"];
const further = () => ALTERNATES.map((input, index) => replayOf(input, ALTERNATE_TRACES[index], FURTHER_LABELS[index]));
const beatIn = (replay, kind) => replay.timeline.beats.find((beat) => beat.kind === kind);
const drawnFor = (replay, seconds) => frame(W, H, replay.at, drawScene, seconds);
const INK_COLOR = '#e9edf6', DIM_COLOR = '#9aa5bd', BG_COLOR = '#0d1119', TEAL = '#5fd4d0', RED_COLOR = '#e2606c', GREEN_COLOR = '#62d98a', AMBER_COLOR = '#f0b94b';
const TITLE = 'two models, and what a score over the answered questions does not see';
const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;
// A rate as a whole percent, by integer arithmetic: the nearest whole percent to count in of, which the limits keep
// from lying halfway between two.
const wholePercent = (count, of) => `${Math.floor((200 * count + of) / (2 * of))}%`;
const outcomeOf = (answer, right) => (answer === null ? 'open' : (answer === right ? 'correct' : 'wrong'));
const pointsOf = (answers, gold, penalty) => counted(answers, gold).correct - penalty * counted(answers, gold).wrong;

// Everything the figure shows of an input, worked out here question by question: what each model did with each
// question, the counts each taken by itself, the rates as whole percents, and the points of the practice.
const worked = (input) => {
  const { gold, models, penalties } = input;
  const questions = gold.length;
  const rates = (answers) => {
    const { answered, correct, wrong, abstained } = counted(answers, gold);
    return { answered, correct, wrong, abstained, shipped: wholePercent(correct, answered), coverage: wholePercent(answered, questions),
      whenAnswering: wholePercent(correct, answered), ofAll: wholePercent(correct, questions) };
  };
  return { questions, outcomes: { A: models.A.map((answer, place) => outcomeOf(answer, gold[place])), B: models.B.map((answer, place) => outcomeOf(answer, gold[place])) },
    models: { A: rates(models.A), B: rates(models.B) },
    practice: penalties.map((penalty) => ({ penalty, A: pointsOf(models.A, gold, penalty), B: pointsOf(models.B, gold, penalty) })) };
};
const traceHolds = (built, input, label) => assert.deepEqual(built, worked(input), `${label}: the trace is every count, worked out question by question`);
// What the captions claim of an input, held to the counts taken by themselves.
const claimsHold = (input, label) => {
  const { gold, models } = input;
  const a = counted(models.A, gold);
  const b = counted(models.B, gold);
  // "10 questions, and what model A did with each of them: 8 answers are right, and 2 are wrong": A answers every
  // question, and gets two or more wrong.
  assert.ok(models.A.every((answer) => typeof answer === 'string') && a.answered === gold.length && a.abstained === 0, `${label}: A answers every question`);
  assert.ok(a.wrong >= 2, `${label}: A gets two or more wrong`);
  // "It answers 4 questions, all of them correctly, and leaves 6 open".
  assert.ok(b.wrong === 0 && b.answered >= 3 && b.abstained >= 2, `${label}: B answers three or more, all correctly, and leaves two or more open`);
  // "B is ahead with 100%": as shipped, the correct answers of the answered questions put B above A.
  assert.ok(b.correct / b.answered === 1 && a.correct / a.answered < 1, `${label}: as shipped, B is ahead`);
  // "Of all 10 questions, A answers 8 correctly, and B answers 4": A answers more of all the questions correctly.
  assert.ok(a.correct > b.correct, `${label}: of all the questions, A answers more correctly`);
  // "Which of the two is worse depends on what a wrong answer costs": with no penalty A has more points, and with a
  // penalty one above the one at which they are level B has more.
  const level = (a.correct - b.correct) / a.wrong;
  assert.ok(pointsOf(models.A, gold, 0) > pointsOf(models.B, gold, 0) && pointsOf(models.A, gold, level + 1) < pointsOf(models.B, gold, level + 1), `${label}: which is worse depends on the cost`);
  // "and B still 4": a question left open costs B nothing at any penalty.
  assert.equal(pointsOf(models.B, gold, 1), pointsOf(models.B, gold, 3), `${label}: the points of B do not change with the penalty`);
};
// The eight captions, written here from what is worked out.
const captionsFor = (input) => {
  const w = worked(input);
  const [a, b] = [w.models.A, w.models.B];
  const one = w.practice.find((row) => row.penalty === 1);
  const three = w.practice.find((row) => row.penalty === 3);
  return [
    `${w.questions} questions, and what model A did with each of them: ${a.correct} answers are right, and ${a.wrong} are wrong.`,
    `Model B may say that it does not know. It answers ${b.answered} questions, all of them correctly, and leaves ${b.abstained} open.`,
    `As shipped, the score is the correct answers divided by the questions that were answered: ${a.shipped} for A, and ${b.shipped} for B.`,
    `That number does not see the ${b.abstained} open questions. B is ahead with ${b.shipped}, having answered ${b.coverage} of the questions.`,
    `So report three rates. Coverage: ${a.coverage} for A and ${b.coverage} for B. Accuracy when answering: ${a.whenAnswering} and ${b.whenAnswering}. Correct of all: ${a.ofAll} and ${b.ofAll}.`,
    `Of all ${w.questions} questions, A answers ${a.correct} correctly, and B answers ${b.correct}.`,
    `A gives ${a.wrong} wrong answers, and B leaves ${b.abstained} questions open. Which of the two is worse depends on what a wrong answer costs.`,
    `Practice variation: a point for a correct answer, and a penalty for a wrong one. With a penalty of 1, A has ${plural(one.A, 'point')} and B has ${one.B}. With 3, A has ${three.A}, and B still ${three.B}.`,
  ];
};
const tileWord = (result) => (result === 'open' ? 'open' : (result === 'correct' ? 'right' : 'wrong'));
const countText = (row) => [`${row.correct} right`, ...(row.wrong ? [`${row.wrong} wrong`] : []), ...(row.abstained ? [`${row.abstained} open`] : [])].join(', ');
const shippedText = (row) => `as shipped: ${row.correct} correct of ${row.answered} answered, ${row.shipped}`;
const ratesText = (row) => `coverage ${row.coverage}, accuracy when answering ${row.whenAnswering}, correct of all ${row.ofAll}`;
const unseenText = (b, questions) => `not counted as shipped: ${b.abstained} of ${questions} questions`;
const ofAllText = (a, b, questions) => `of all ${questions} questions, A answers ${a.correct} correctly and B answers ${b.correct}`;
const priceText = (a, b) => `A gives ${a.wrong} wrong answers; B gives ${b.wrong}, and leaves ${b.abstained} questions open`;
const practiceText = (practice) => {
  const one = practice.find((row) => row.penalty === 1);
  const three = practice.find((row) => row.penalty === 3);
  return `practice: with a penalty of 1 for a wrong answer, A has ${plural(one.A, 'point')} and B ${one.B}; with a penalty of 3, A has ${three.A} and B ${three.B}`;
};
const KEY_TEXTS = [['a correct answer', LEFT + 24, 452, DIM_COLOR], ['a wrong answer', 214, 452, DIM_COLOR], ['a question left open', 364, 452, DIM_COLOR]];
const tileX = (place) => X0 + place * STEP;
// Every text of the finished picture, written here from what is worked out: what it says, where it stands, its colour.
const finishedTextsFor = (input) => {
  const w = worked(input);
  const [a, b] = [w.models.A, w.models.B];
  const out = [[TITLE, LEFT, 30, INK_COLOR]];
  for (let place = 0; place < w.questions; place += 1) out.push([String(place + 1), tileX(place) + TILE / 2, 86, DIM_COLOR]);
  out.push(['question', LEFT, 86, DIM_COLOR]);
  [['A', a], ['B', b]].forEach(([name, row], index) => {
    const y = ROW_Y[index];
    out.push([`model ${name}`, LEFT, y + 26, INK_COLOR]);
    w.outcomes[name].forEach((result, place) => out.push([tileWord(result), tileX(place) + TILE / 2, y + 26, result === 'open' ? DIM_COLOR : BG_COLOR]));
    out.push([countText(row), NOTE_X, y + 26, INK_COLOR], [shippedText(row), X0, y + 64, AMBER_COLOR], [ratesText(row), X0, y + 82, GREEN_COLOR]);
  });
  out.push([unseenText(b, w.questions), X0 + 300, ROW_Y[1] + 64, RED_COLOR], [ofAllText(a, b, w.questions), LEFT, LINES.ofAll, INK_COLOR],
    [priceText(a, b), LEFT, LINES.price, INK_COLOR], [practiceText(w.practice), LEFT, LINES.practice, AMBER_COLOR], ...KEY_TEXTS);
  return out;
};
// Every text of a moment, from its scene, in the order it is drawn: what it says, where, its colour and how solid.
const textsAt = (now) => {
  const out = [];
  const say = (alpha, text, x, y, color) => { if (alpha > 0) out.push([text, x, y, color, alpha]); };
  say(1, TITLE, LEFT, 30, INK_COLOR);
  const [a, b] = now.rows;
  for (let place = 0; place < now.questions; place += 1) say(a.tiles[place].shown, String(place + 1), tileX(place) + TILE / 2, 86, DIM_COLOR);
  say(a.tiles[0].shown, 'question', LEFT, 86, DIM_COLOR);
  now.rows.forEach((row, index) => {
    const y = ROW_Y[index];
    say(row.tiles[0].shown, `model ${row.name}`, LEFT, y + 26, INK_COLOR);
    row.tiles.forEach((entry, place) => say(entry.shown, tileWord(entry.result), tileX(place) + TILE / 2, y - DROP * (1 - ease(entry.shown)) + 26, entry.result === 'open' ? DIM_COLOR : BG_COLOR));
    say(row.counted, countText(row), NOTE_X, y + 26, INK_COLOR);
    say(row.shippedLine, shippedText(row), X0, y + 64, AMBER_COLOR);
    say(row.ratesLine, ratesText(row), X0, y + 82, GREEN_COLOR);
  });
  say(now.unseen, unseenText(b, now.questions), X0 + 300, ROW_Y[1] + 64, RED_COLOR);
  say(now.ofAll, ofAllText(a, b, now.questions), LEFT, LINES.ofAll, INK_COLOR);
  say(now.price, priceText(a, b), LEFT, LINES.price, INK_COLOR);
  say(now.practiceLine, practiceText(now.practice), LEFT, LINES.practice, AMBER_COLOR);
  for (const [text, x, y, color] of KEY_TEXTS) say(1, text, x, y, color);
  return out;
};
const byText = (a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] - b[1] || a[2] - b[2]);
const sameTexts = (drawn, wanted, what) => {
  const got = drawn.map((item) => [item.text, item.x, item.y, item.color, item.alpha]).sort(byText);
  const want = wanted.map((item) => [...item, 1]).sort(byText);
  assert.deepEqual(got.map(([text, , , color, alpha]) => [text, color, alpha]), want.map(([text, , , color, alpha]) => [text, color, alpha]), `${what}: the texts, their colours, how solid`);
  got.forEach(([text, x, y], index) => assert.ok(near(x, want[index][1]) && near(y, want[index][2]), `${what}: "${text}" stands at ${want[index][1]}, ${want[index][2]}`));
};
const fontSize = (font) => Number(/([0-9.]+)px/.exec(font)[1]);
// A text's box as the audits measure it: 0.6 em a character, from 0.78 of its size above the baseline to 0.22 below.
const textBox = (item) => {
  const across = item.text.length * 0.6 * fontSize(item.font);
  const left = item.align === 'center' ? item.x - across / 2 : (item.align === 'right' ? item.x - across : item.x);
  return { text: item.text, left, right: left + across, top: item.y - 0.78 * fontSize(item.font), bottom: item.y + 0.22 * fontSize(item.font) };
};
const clear = (a, b) => a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top;
const onCanvas = (box) => box.left >= 0 && box.right <= W && box.top >= 0 && box.bottom <= H;
// The marks of a frame as boxes: every tile, bar and box, and every outline with the width of its line (the rings are
// drawn 2 px wide), but the background. A tile's word is written on its own tile, so a tile is no mark for its word.
const marksOf = (drawn) => [
  ...drawn.rects.filter((rect) => !(rect.color === BG_COLOR && rect.w === W && rect.h === H) && rect.alpha > 0 && rect.w > 0)
    .map((rect) => ({ what: `a mark at ${rect.x}, ${rect.y}`, tile: rect.w === TILE && rect.h === TILE, left: rect.x, right: rect.x + rect.w, top: rect.y, bottom: rect.y + rect.h })),
  ...drawn.strokes.filter((stroke) => stroke.alpha > 0).map((stroke) => ({ what: `an outline at ${stroke.x}, ${stroke.y}`, tile: stroke.w === TILE - 1 && stroke.h === TILE - 1,
    left: stroke.x - 1, right: stroke.x + stroke.w + 1, top: stroke.y - 1, bottom: stroke.y + stroke.h + 1 })),
];
const TILE_WORDS = new Set(['right', 'wrong', 'open']);
// At the moments given, every text and every mark keeps on the canvas, every text within the canvas less its margin,
// and no two texts touch; with marks, no text touches a mark either, but a tile's word its own tile and the ring
// around it. That holds where the figure rests, at the end of each step: in motion an answer drops past the number of
// its question as the two come in together.
const keepsApart = (replay, what, moments, { marks: withMarks = true } = {}) => {
  for (const moment of moments) {
    const drawn = drawnFor(replay, moment);
    const boxes = drawn.texts.filter((item) => item.alpha > 0).map(textBox);
    const marks = marksOf(drawn);
    for (const box of [...boxes, ...marks]) if (!onCanvas(box)) assert.fail(`${what} at ${moment.toFixed(2)}: ${box.text ?? box.what} on the canvas`);
    for (const box of boxes) if (box.right > W - LEFT + 1e-9) assert.fail(`${what} at ${moment.toFixed(2)}: "${box.text}" ends at ${box.right}, past ${W - LEFT}`);
    boxes.forEach((one, index) => boxes.slice(index + 1).forEach((other) => { if (!clear(one, other)) assert.fail(`${what} at ${moment.toFixed(2)}: "${one.text}" and "${other.text}" touch`); }));
    for (const box of withMarks ? boxes : []) {
      for (const mark of marks) {
        const ownTile = TILE_WORDS.has(box.text) && mark.left <= box.left && mark.right >= box.right && mark.top <= box.top && mark.bottom >= box.bottom;
        if (!ownTile && !clear(box, mark)) assert.fail(`${what} at ${moment.toFixed(2)}: "${box.text}" keeps clear of ${mark.what}`);
      }
    }
  }
};
const everyTenth = (replay) => Array.from({ length: Math.floor(replay.timeline.duration * 10) + 1 }, (_, step) => Math.min(step / 10, replay.timeline.duration));
const stepEnds = (replay) => replay.timeline.beats.map((beat) => beat.start + beat.duration - 1e-6);
// Every frame, every 0.1 s, as the list of what drawScene does to the canvas, numbers to six decimals: its digest.
const digestOf = (replay) => {
  const hash = createHash('sha256');
  for (let t = 0; t <= replay.timeline.duration + 1e-9; t += 0.1) {
    const calls = [];
    const state = {};
    const ctx = new Proxy({}, {
      get: (target, key) => (key === 'canvas' ? { width: W, height: H }
        : (Object.hasOwn(state, key) ? state[key] : (...args) => { calls.push(`${String(key)}(${args.map((x) => (typeof x === 'number' ? x.toFixed(6) : JSON.stringify(x))).join(',')})`); })),
      set: (target, key, value) => { state[key] = value; calls.push(`${String(key)}=${JSON.stringify(value)}`); return true; },
    });
    drawScene(ctx, replay.at(t));
    hash.update(`${calls.join(';')}\n`);
  }
  return hash.digest('hex');
};
// The order of the steps at every sampled moment, as the lesson's own answers are held to it above: the answers come
// question by question, A before B; each number waits for the answers it is made of, and each bar for its line; the
// open questions are ringed once the number that shipped is on show for both, and have a step to themselves.
const orderHolds = (replay) => {
  const { label, timeline: laid } = replay;
  for (let t = 0; t <= laid.duration; t += 0.05) {
    const now = replay.at(t);
    const where = `${label} at ${t.toFixed(2)}`;
    const [a, b] = now.rows;
    for (const row of now.rows) {
      for (let place = 1; place < row.tiles.length; place += 1) assert.ok(row.tiles[place - 1].shown >= row.tiles[place].shown, `one question after the other, ${where}`);
      if (row.counted > 0) assert.ok(row.tiles.every((entry) => entry.shown === 1), `the answers are counted when all of them are on show, ${where}`);
      if (row.shippedLine > 0) assert.equal(row.counted, 1, where);
      if (row.shippedBar > 0) assert.ok(row.shippedLine > 0, `the bar of the number that shipped grows beside its line, ${where}`);
      if (row.ratesLine > 0) assert.ok(row.shippedLine === 1 && now.unseen === 1, `the three rates come after the number that shipped and what it does not see, ${where}`);
      if (row.rateBars.some((grown) => grown > 0)) assert.ok(row.ratesLine > 0, `the bars of the rates grow beside their line, ${where}`);
    }
    if (b.tiles[0].shown > 0) assert.equal(a.counted, 1, `model B comes after model A, ${where}`);
    if (b.shippedLine > 0) assert.equal(a.shippedLine, 1, where);
    if (now.rings.some((grown) => grown > 0)) assert.equal(b.shippedLine, 1, `the open questions are ringed once the number that shipped is on show for both, ${where}`);
    if (b.ratesLine > 0) assert.equal(a.ratesLine, 1, where);
    if (now.ofAll > 0) assert.equal(b.ratesLine, 1, where);
    if (now.ofAllBars > 0) assert.ok(now.ofAll > 0, `the counts of all come down to a line already on show, ${where}`);
    if (now.price > 0) assert.equal(now.ofAll, 1, where);
    if (now.priceBars.some((grown) => grown > 0)) assert.ok(now.price > 0, where);
    if (now.practiceLine > 0) assert.equal(now.price, 1, where);
  }
  const hidden = replay.at(beatIn(replay, 'hidden').start + 2);
  assert.deepEqual([hidden.unseen, hidden.rows[0].ratesLine, hidden.rows[1].shippedLine], [1, 0, 1], `${label}: what the number does not see has a step to itself`);
};
// The motion, as the lesson's own figure is held to it above: each answer drops into its place, one after another, and
// never comes up again; the numbers grow as bars on the rows of their lines to lengths in proportion to the counts; a
// red ring grows around each question B left open, one after another and around no other; the two counts of correct
// answers of all come down to their line along a straight way; and the price grows as a red bar and an outline.
const motionHolds = (replay) => {
  const { label, timeline: laid, data: input } = replay;
  const { gold, models } = input;
  const questions = gold.length;
  const count = { A: counted(models.A, gold), B: counted(models.B, gold) };
  for (const [index, name, kind] of [[0, 'A', 'intro'], [1, 'B', 'silent']]) {
    const last = new Map();
    let dropping = 0;
    let oneAfterAnother = 0;
    for (const t of momentsOf(laid, kind)) {
      const drawn = drawnFor(replay, t);
      const tiles = [...drawn.rects.filter((rect) => rect.w === TILE && rect.h === TILE), ...drawn.strokes.filter((stroke) => stroke.w === TILE - 1 && stroke.h === TILE - 1)
        .map((stroke) => ({ ...stroke, x: stroke.x - 0.5, y: stroke.y - 0.5 }))].filter((rect) => rect.y > ROW_Y[index] - DROP - 1 && rect.y < ROW_Y[index] + 1);
      for (const rect of tiles) {
        const place = Math.round((rect.x - X0) / STEP);
        assert.ok(near(rect.x, tileX(place)) && place >= 0 && place < questions, `${label}: answer ${place + 1} drops in its column (${t})`);
        assert.ok(rect.y >= ROW_Y[index] - DROP - 1e-9 && rect.y <= ROW_Y[index] + 1e-9, `${label}: answer ${place + 1} drops from above its place (${t})`);
        assert.ok(rect.y >= (last.get(place) ?? -Infinity) - 1e-9, `${label}: answer ${place + 1} only goes down (${t})`);
        if (rect.y < ROW_Y[index] - 1e-6) dropping += 1;
        last.set(place, rect.y);
      }
      const shown = replay.at(t).rows[index].tiles.map((entry) => entry.shown);
      if (shown.some((value, place) => place && shown[place - 1] > value + 1e-9 && value > 0)) oneAfterAnother += 1;
    }
    assert.equal(last.size, questions, `${label}: every answer of ${name} is seen`);
    for (const [place, y] of last) assert.ok(near(y, ROW_Y[index]), `${label}: answer ${place + 1} of ${name} ends in its place`);
    assert.ok(dropping > 20 && oneAfterAnother > 10, `${label}: the answers of ${name} are seen dropping, one after another`);
  }
  const end = drawnFor(replay, laid.duration);
  for (const [index, name] of ['A', 'B'].entries()) {
    const { correct, answered } = count[name];
    const y = ROW_Y[index];
    assert.deepEqual(barsOn(end, y + 64), [[BARS.x, micro(BARS.shipped * correct / answered), AMBER_COLOR]], `${label}: the score that shipped for ${name}`);
    assert.deepEqual(barsOn(end, y + 82), [answered / questions, correct / answered, correct / questions].map((value, part) => [BARS.x + part * BARS.gap, micro(BARS.rate * value), GREEN_COLOR]),
      `${label}: coverage, accuracy when answering, and correct of all, for ${name}`);
  }
  assert.deepEqual(barsOn(end, LINES.ofAll), [[BARS.x, micro(BARS.rate * count.A.correct / questions), GREEN_COLOR], [BARS.x + BARS.gap, micro(BARS.rate * count.B.correct / questions), GREEN_COLOR]], `${label}: of all the questions, A first and B second`);
  assert.deepEqual(barsOn(end, LINES.price), [[BARS.x, micro(BARS.rate * count.A.wrong / questions), RED_COLOR]], `${label}: the wrong answers of A`);
  const box = end.strokes.find((stroke) => stroke.color === DIM_COLOR && near(stroke.y, LINES.price - BARS.high + 0.5));
  assert.ok(box && near(box.x, BARS.x + BARS.gap + 0.5) && near(box.w, BARS.rate * count.B.abstained / questions - 1), `${label}: the open questions of B are an outline beside the wrong answers of A`);
  let before = null;
  let growing = 0;
  for (const t of [...momentsOf(laid, 'shipped'), ...momentsOf(laid, 'three')]) {
    const drawn = drawnFor(replay, t);
    const widths = [0, 1].flatMap((index) => [64, 82].flatMap((line) => barsOn(drawn, ROW_Y[index] + line).map(([x, w]) => [`${index} ${line} ${x}`, w])));
    if (before) for (const [key, w] of widths) assert.ok(w >= (before.get(key) || 0) - 1e-9, `${label}: ${key} only grows (${t})`);
    for (const [key, w] of widths) if (before && w > (before.get(key) || 0) + 1e-9) growing += 1;
    before = new Map(widths);
  }
  assert.ok(growing > 20, `${label}: the bars are seen growing`);
  const opened = count.B && models.B.map((answer, place) => (answer === null ? place : -1)).filter((place) => place >= 0);
  const order = [];
  let ringing = 0;
  for (const t of momentsOf(laid, 'hidden')) {
    for (const { x, y, w, h } of drawnFor(replay, t).strokes.filter((stroke) => stroke.color === RED_COLOR)) {
      const place = Math.round((x + w / 2 - X0 - TILE / 2) / STEP);
      assert.ok(opened.includes(place), `${label}: a ring around answer ${place + 1}, which B left open (${t})`);
      assert.ok(near(x + w / 2, tileX(place) + TILE / 2) && near(y + h / 2, ROW_Y[1] + TILE / 2) && w <= TILE + 4 + 1e-9 && near(w, h), `${label}: the ring of ${place + 1} grows from the middle of its tile (${t})`);
      if (w < TILE + 4 - 1e-6) ringing += 1;
      if (!order.includes(place)) order.push(place);
    }
  }
  assert.deepEqual(order, opened, `${label}: the rings come in the order of the questions, around every question B left open`);
  assert.ok(ringing > opened.length * 3, `${label}: the rings are seen growing`);
  let inTurn = 0;
  for (const t of momentsOf(laid, 'hidden')) {
    const grown = opened.map((place) => replay.at(t).rings[place]);
    grown.forEach((value, index) => assert.ok(!index || grown[index - 1] >= value, `${label}: the ring of question ${opened[index] + 1} is not ahead of the one before it (${t})`));
    if (grown.some((value, index) => index && grown[index - 1] > value + 1e-9 && value > 0)) inTurn += 1;
  }
  assert.ok(inTurn > 3, `${label}: the rings are seen growing one after another`);
  for (const [index, name] of ['A', 'B'].entries()) {
    const wide = BARS.rate * count[name].correct / questions;
    const from = [BARS.x + 2 * BARS.gap, ROW_Y[index] + 82 - BARS.high];
    const to = [BARS.x + index * BARS.gap, LINES.ofAll - BARS.high];
    let seen = 0;
    for (const t of momentsOf(laid, 'ofall')) {
      const moving = drawnFor(replay, t).rects.filter((rect) => near(rect.w, wide) && rect.color === GREEN_COLOR && rect.h === BARS.high && rect.y > from[1] + 1e-6 && rect.y < to[1] - 1e-6);
      for (const rect of moving) {
        const share = (rect.y - from[1]) / (to[1] - from[1]);
        assert.ok(share > 0 && share < 1 && near(rect.x, lerp(from[0], to[0], share)), `${label}: the bar of ${name} keeps to its straight way (${t})`);
        seen += 1;
      }
    }
    assert.ok(seen > 3, `${label}: the bar of ${name} is seen on its way`);
  }
  let pricing = 0;
  for (const t of momentsOf(laid, 'price')) {
    const drawn = drawnFor(replay, t);
    for (const [, w] of barsOn(drawn, LINES.price)) {
      assert.ok(w <= micro(BARS.rate * count.A.wrong / questions) + 1e-9, `${label}: the red bar keeps within the wrong answers of A (${t})`);
      if (w < micro(BARS.rate * count.A.wrong / questions) - 1e-6) pricing += 1;
    }
  }
  assert.ok(pricing > 3, `${label}: the price is seen growing`);
};

// Every bar of a moment, from its scene, in the order it is drawn: where it stands, how long it is, and its colour.
// Each is as long as its count says, of the questions answered or of all of them, grown as far as its part of the
// picture has, and the two counts of all on their straight way down; the outline of the open questions of B beside the
// wrong answers of A; and a ring around each open question, grown from the middle of its tile.
const barsAt = (now) => {
  const out = [];
  const bar = (x, y, wide, color) => { if (wide > 0) out.push([micro(x), micro(y), micro(wide), color]); };
  const { questions } = now;
  now.rows.forEach((row, index) => {
    const y = ROW_Y[index];
    bar(BARS.x, y + 64 - BARS.high, BARS.shipped * (row.correct / row.answered) * ease(row.shippedBar), AMBER_COLOR);
    [row.answered / questions, row.correct / row.answered, row.correct / questions]
      .forEach((value, part) => bar(BARS.x + part * BARS.gap, y + 82 - BARS.high, BARS.rate * value * ease(row.rateBars[part]), GREEN_COLOR));
  });
  if (now.ofAllBars > 0) {
    now.rows.forEach((row, index) => {
      const p = ease(now.ofAllBars);
      bar(lerp(BARS.x + 2 * BARS.gap, BARS.x + index * BARS.gap, p), lerp(ROW_Y[index] + 82 - BARS.high, LINES.ofAll - BARS.high, p), BARS.rate * (row.correct / questions), GREEN_COLOR);
    });
  }
  bar(BARS.x, LINES.price - BARS.high, BARS.rate * (now.rows[0].wrong / questions) * ease(now.priceBars[0]), RED_COLOR);
  return out;
};
const outlineAt = (now) => (now.priceBars[1] > 0
  ? [[micro(BARS.x + BARS.gap + 0.5), micro(Math.max(1, BARS.rate * (now.rows[1].abstained / now.questions) * ease(now.priceBars[1]) - 1)), BARS.high - 1, DIM_COLOR]] : []);
const ringsAt = (now) => now.rings.flatMap((grown, place) => {
  if (grown <= 0) return [];
  const half = (TILE / 2 + 2) * ease(grown);
  const [cx, cy] = [tileX(place) + TILE / 2, ROW_Y[1] + TILE / 2];
  return [[micro(cx - half), micro(cy - half), micro(2 * half), micro(2 * half)]];
});

const PUBLISHED = [
  "12 questions, and what model A did with each of them: 9 answers are right, and 3 are wrong.",
  "Model B may say that it does not know. It answers 5 questions, all of them correctly, and leaves 7 open.",
  "As shipped, the score is the correct answers divided by the questions that were answered: 75% for A, and 100% for B.",
  "That number does not see the 7 open questions. B is ahead with 100%, having answered 42% of the questions.",
  "So report three rates. Coverage: 100% for A and 42% for B. Accuracy when answering: 75% and 100%. Correct of all: 75% and 42%.",
  "Of all 12 questions, A answers 9 correctly, and B answers 5.",
  "A gives 3 wrong answers, and B leaves 7 questions open. Which of the two is worse depends on what a wrong answer costs.",
  "Practice variation: a point for a correct answer, and a penalty for a wrong one. With a penalty of 1, A has 6 points and B has 5. With 3, A has 0, and B still 5.",
];
const PUBLISHED_TEXTS = [
  ["two models, and what a score over the answered questions does not see",28,30,"#e9edf6"],
  ["1",132,86,"#9aa5bd"],
  ["2",182,86,"#9aa5bd"],
  ["3",232,86,"#9aa5bd"],
  ["4",282,86,"#9aa5bd"],
  ["5",332,86,"#9aa5bd"],
  ["6",382,86,"#9aa5bd"],
  ["7",432,86,"#9aa5bd"],
  ["8",482,86,"#9aa5bd"],
  ["9",532,86,"#9aa5bd"],
  ["10",582,86,"#9aa5bd"],
  ["11",632,86,"#9aa5bd"],
  ["12",682,86,"#9aa5bd"],
  ["question",28,86,"#9aa5bd"],
  ["model A",28,126,"#e9edf6"],
  ["right",132,126,"#0d1119"],
  ["right",182,126,"#0d1119"],
  ["right",232,126,"#0d1119"],
  ["right",282,126,"#0d1119"],
  ["right",332,126,"#0d1119"],
  ["wrong",382,126,"#0d1119"],
  ["wrong",432,126,"#0d1119"],
  ["right",482,126,"#0d1119"],
  ["right",532,126,"#0d1119"],
  ["right",582,126,"#0d1119"],
  ["wrong",632,126,"#0d1119"],
  ["right",682,126,"#0d1119"],
  ["9 right, 3 wrong",724,126,"#e9edf6"],
  ["as shipped: 9 correct of 12 answered, 75%",110,164,"#f0b94b"],
  ["coverage 100%, accuracy when answering 75%, correct of all 75%",110,182,"#62d98a"],
  ["model B",28,262,"#e9edf6"],
  ["right",132,262,"#0d1119"],
  ["right",182,262,"#0d1119"],
  ["open",232,262,"#9aa5bd"],
  ["right",282,262,"#0d1119"],
  ["right",332,262,"#0d1119"],
  ["open",382,262,"#9aa5bd"],
  ["open",432,262,"#9aa5bd"],
  ["open",482,262,"#9aa5bd"],
  ["open",532,262,"#9aa5bd"],
  ["open",582,262,"#9aa5bd"],
  ["open",632,262,"#9aa5bd"],
  ["right",682,262,"#0d1119"],
  ["5 right, 7 open",724,262,"#e9edf6"],
  ["as shipped: 5 correct of 5 answered, 100%",110,300,"#f0b94b"],
  ["coverage 42%, accuracy when answering 100%, correct of all 42%",110,318,"#62d98a"],
  ["not counted as shipped: 7 of 12 questions",410,300,"#e2606c"],
  ["of all 12 questions, A answers 9 correctly and B answers 5",28,372,"#e9edf6"],
  ["A gives 3 wrong answers; B gives 0, and leaves 7 questions open",28,390,"#e9edf6"],
  ["practice: with a penalty of 1 for a wrong answer, A has 6 points and B 5; with a penalty of 3, A has 0 and B 5",28,408,"#f0b94b"],
  ["a correct answer",52,452,"#9aa5bd"],
  ["a wrong answer",214,452,"#9aa5bd"],
  ["a question left open",364,452,"#9aa5bd"],
];
const PUBLISHED_DIGEST = '6bc47f6b589ed3af2dcb0965421313866d84dc14c943ea49d1f9e62dba4f762a';
const FURTHER_CAPTIONS = [
  [
    "10 questions, and what model A did with each of them: 8 answers are right, and 2 are wrong.",
    "Model B may say that it does not know. It answers 4 questions, all of them correctly, and leaves 6 open.",
    "As shipped, the score is the correct answers divided by the questions that were answered: 80% for A, and 100% for B.",
    "That number does not see the 6 open questions. B is ahead with 100%, having answered 40% of the questions.",
    "So report three rates. Coverage: 100% for A and 40% for B. Accuracy when answering: 80% and 100%. Correct of all: 80% and 40%.",
    "Of all 10 questions, A answers 8 correctly, and B answers 4.",
    "A gives 2 wrong answers, and B leaves 6 questions open. Which of the two is worse depends on what a wrong answer costs.",
    "Practice variation: a point for a correct answer, and a penalty for a wrong one. With a penalty of 1, A has 6 points and B has 4. With 3, A has 2, and B still 4.",
  ],
  [
    "11 questions, and what model A did with each of them: 7 answers are right, and 4 are wrong.",
    "Model B may say that it does not know. It answers 6 questions, all of them correctly, and leaves 5 open.",
    "As shipped, the score is the correct answers divided by the questions that were answered: 64% for A, and 100% for B.",
    "That number does not see the 5 open questions. B is ahead with 100%, having answered 55% of the questions.",
    "So report three rates. Coverage: 100% for A and 55% for B. Accuracy when answering: 64% and 100%. Correct of all: 64% and 55%.",
    "Of all 11 questions, A answers 7 correctly, and B answers 6.",
    "A gives 4 wrong answers, and B leaves 5 questions open. Which of the two is worse depends on what a wrong answer costs.",
    "Practice variation: a point for a correct answer, and a penalty for a wrong one. With a penalty of 1, A has 3 points and B has 6. With 3, A has -5, and B still 6.",
  ],
];
test('the further inputs replay what the Python solution traces, worked out again question by question apart from the model', () => {
  assert.equal(ALTERNATES.length, 2);
  for (const replay of [lessonReplay, ...further()]) {
    assert.deepEqual(replay.trace, replay.stored, `${replay.label}: the trace is the Python suite's`);
    traceHolds(replay.trace, replay.data, replay.label);
    const { gold, models, penalties } = replay.data;
    assert.deepEqual([Object.keys(replay.data).sort(), Object.keys(models).sort(), penalties], [['gold', 'models', 'penalties'], ['A', 'B'], PENALTIES], replay.label);
    for (const answers of [models.A, models.B]) {
      const result = scored(answers, gold);
      assert.deepEqual([result.answered, result.correct, result.wrong, result.abstained], Object.values(counted(answers, gold)), replay.label);
      assert.equal(accuracyShipped(answers, gold), result.when_answering, `${replay.label}: what shipped is the accuracy when answering`);
      for (const penalty of [0, 0.5, 1, 3]) assert.equal(utility(answers, gold, penalty), pointsOf(answers, gold, penalty), replay.label);
    }
  }
});

test("the further inputs leave the lesson's own figure exactly as published", () => {
  assert.deepEqual(timeline.beats.map((beat) => beat.caption), PUBLISHED);
  const end = frame(W, H, scene, drawScene, timeline.duration);
  assert.deepEqual(end.texts.map((item) => [item.text, Math.round(item.x * 100) / 100, item.y, item.color]), PUBLISHED_TEXTS);
  assert.equal(digestOf(lessonReplay), PUBLISHED_DIGEST, 'every frame, every 0.1 s, draws what the published model drew');
});

test("each further input is other answers than the lesson's, and its captions' claims hold", () => {
  const replays = [lessonReplay, ...further()];
  const features = ({ data: input, trace: built }) => [built.questions, built.models.A.correct, built.models.A.wrong, built.models.B.answered, built.models.B.abstained,
    built.outcomes.A.join(' '), built.outcomes.B.join(' '), input.gold.join(' '), built.models.A.shipped, built.models.B.coverage, built.practice[3].A];
  const seen = replays.map(features);
  seen.forEach((one, first) => seen.slice(first + 1).forEach((other, offset) => one.forEach((value, which) => assert.notEqual(value, other[which],
    `${replays[first].label} and ${replays[first + 1 + offset].label} differ in feature ${which}`))));
  for (const replay of replays) claimsHold(replay.data, replay.label);
  // The lesson's twelve questions; the help desk's ten, where B answers question 4, which A gets wrong; the bank's
  // eleven, where B is ahead already at a penalty of 1.
  assert.deepEqual(replays.map(({ trace: built }) => [built.questions, built.outcomes.A.map((result) => result[0]).join(''), built.outcomes.B.map((result) => result[0]).join(''),
    ['A', 'B'].map((name) => Object.values(built.models[name]).join(' ')), built.practice.map((row) => `${row.penalty}: ${row.A} ${row.B}`)]), [
    [12, 'cccccwwcccwc', 'ccoccooooooc', ['12 9 3 0 75% 100% 75% 75%', '5 5 0 7 100% 42% 100% 42%'], ['0: 9 5', '1: 6 5', '2: 3 5', '3: 0 5']],
    [10, 'cccwcccwcc', 'cooccooooc', ['10 8 2 0 80% 100% 80% 80%', '4 4 0 6 100% 40% 100% 40%'], ['0: 8 4', '1: 6 4', '2: 4 4', '3: 2 4']],
    [11, 'ccwccwcwcwc', 'ccoccooococ', ['11 7 4 0 64% 100% 64% 64%', '6 6 0 5 100% 55% 100% 55%'], ['0: 7 6', '1: 3 6', '2: -1 6', '3: -5 6']],
  ]);
});

test('each further input states what was found in its captions, at a reading pace, and keeps the published steps and their lengths', () => {
  further().forEach((replay, index) => {
    const captions = replay.timeline.beats.map((beat) => beat.caption);
    assert.deepEqual(captions, FURTHER_CAPTIONS[index], `${replay.label}: the captions, pinned`);
    assert.deepEqual(captions, captionsFor(replay.data), `${replay.label}: the captions, written from what is worked out`);
    for (const beat of replay.timeline.beats) {
      assert.ok(beat.caption.length / beat.duration <= 60, `${replay.label}, ${beat.kind}: ${(beat.caption.length / beat.duration).toFixed(1)} characters a second`);
      assert.ok(!/[\u2014\u2013]/.test(beat.caption), `${replay.label}: no dashes`);
    }
    assert.deepEqual(replay.timeline.beats.map((beat) => [beat.kind, beat.start, beat.duration]), timeline.beats.map((beat) => [beat.kind, beat.start, beat.duration]), `${replay.label}: the published steps`);
    assert.deepEqual([replay.timeline.duration, replay.timeline.markers], [timeline.duration, timeline.markers], replay.label);
  });
});

test('each further input: the answers come question by question, and a number waits for the answers it is made of', () => {
  for (const replay of further()) orderHolds(replay);
});

test('each further input: every answer drops into its place one after another, the bars grow to the counts, the rings come around the open questions in turn, and the counts of all come down to their line', () => {
  for (const replay of further()) motionHolds(replay);
});

test('each further input: the tiles are the answers of the models, and the bars are as long as the counts', () => {
  for (const replay of further()) {
    const { label, data: input } = replay;
    const { gold, models } = input;
    const end = replay.at(replay.timeline.duration);
    for (const [index, name] of ['A', 'B'].entries()) {
      assert.deepEqual(end.rows[index].tiles.map((entry) => entry.result), models[name].map((answer, place) => outcomeOf(answer, gold[place])), `${label}: the tiles of ${name}`);
      assert.deepEqual([end.rows[index].answered, end.rows[index].correct, end.rows[index].wrong, end.rows[index].abstained], Object.values(counted(models[name], gold)), label);
    }
    const drawn = drawnFor(replay, replay.timeline.duration);
    for (const [index, name] of ['A', 'B'].entries()) {
      models[name].forEach((answer, place) => {
        const result = outcomeOf(answer, gold[place]);
        const filled = drawn.rects.find((rect) => near(rect.x, tileX(place)) && near(rect.y, ROW_Y[index]) && rect.w === TILE && rect.h === TILE);
        const outline = drawn.strokes.find((stroke) => near(stroke.x, tileX(place) + 0.5) && near(stroke.y, ROW_Y[index] + 0.5) && stroke.w === TILE - 1);
        if (result === 'open') assert.ok(!filled && outline && outline.color === DIM_COLOR, `${label}: ${name} left question ${place + 1} open, an outline`);
        else assert.ok(filled && !outline && filled.color === (result === 'correct' ? TEAL : RED_COLOR), `${label}: ${name}'s answer to question ${place + 1} is ${result}`);
      });
    }
    const a = counted(models.A, gold);
    const b = counted(models.B, gold);
    const inRows = (rect) => rect.y >= ROW_Y[0] - DROP && rect.y < ROW_Y[1] + TILE + 4;
    assert.equal(drawn.rects.filter((rect) => rect.color === TEAL && inRows(rect)).length, a.correct + b.correct, `${label}: a filled tile for every correct answer`);
    assert.equal(drawn.rects.filter((rect) => rect.color === RED_COLOR && inRows(rect)).length, a.wrong, `${label}: and a red one for every wrong answer`);
    assert.equal(drawn.strokes.filter((stroke) => stroke.color === DIM_COLOR && inRows(stroke)).length, b.abstained, `${label}: and an outline for every question left open`);
    assert.equal(drawn.strokes.filter((stroke) => stroke.color === RED_COLOR && inRows(stroke)).length, b.abstained, `${label}: each of which is ringed as not counted`);
    const words = (word) => drawn.texts.filter((item) => item.text === word).length;
    assert.deepEqual([words('right'), words('wrong'), words('open')], [a.correct + b.correct, a.wrong, b.abstained], label);
    assert.deepEqual(drawn.texts.filter((item) => item.y === 86 && item.text !== 'question').map((item) => item.text), gold.map((_, place) => String(place + 1)), `${label}: a number over every question`);
  }
});

test('each further input: every sampled moment has two rows of a tile for each question, values in range, and steps that only add', () => {
  for (const replay of further()) {
    const questions = replay.data.gold.length;
    let before = null;
    for (let t = 0; t <= replay.timeline.duration + 1e-9; t += 0.05) {
      const now = replay.at(t);
      assert.deepEqual(now.rows.map((row) => row.tiles.length), [questions, questions], replay.label);
      assert.ok(now.caption.length > 20, replay.label);
      const values = [now.unseen, now.ofAll, now.ofAllBars, now.price, ...now.priceBars, now.practiceLine, ...now.rings,
        ...now.rows.flatMap((row) => [row.counted, row.shippedLine, row.shippedBar, row.ratesLine, ...row.rateBars, ...row.tiles.map((entry) => entry.shown)])];
      for (const value of values) assert.ok(value >= 0 && value <= 1, `${replay.label} at ${t.toFixed(2)}`);
      if (before) values.forEach((value, index) => assert.ok(value >= before[index], `${replay.label}: nothing is taken back at ${t.toFixed(2)}`));
      before = values;
    }
    assert.ok(replay.at(0).rows.every((row) => row.tiles.every((entry) => entry.shown === 0)), replay.label);
    const end = replay.at(replay.timeline.duration);
    assert.equal(end.finished, true);
    assert.deepEqual([end.unseen, end.ofAll, end.price, end.practiceLine], [1, 1, 1, 1], replay.label);
    assert.ok(end.rows.every((row) => row.counted === 1 && row.shippedLine === 1 && row.ratesLine === 1 && row.tiles.every((entry) => entry.shown === 1)), replay.label);
  }
});

test('each further input: each text is written where its part of the picture stands, as solid as that part', () => {
  for (const replay of further()) {
    for (let t = 0; t <= replay.timeline.duration + 1e-9; t += 0.05) {
      const drawn = drawnFor(replay, t).texts.map((item) => [item.text, micro(item.x), micro(item.y), item.color, micro(item.alpha)]);
      const wanted = textsAt(replay.at(t)).map(([text, x, y, color, alpha]) => [text, micro(x), micro(y), color, micro(alpha)]);
      assert.deepEqual(drawn, wanted, `${replay.label} at ${t.toFixed(2)}`);
    }
  }
});

test('each further input: every bar and every ring is as long as its count, grown as far as its part of the picture, in its colour and place', () => {
  for (const replay of further()) {
    for (let t = 0; t <= replay.timeline.duration + 1e-9; t += 0.05) {
      const drawn = drawnFor(replay, t);
      const now = replay.at(t);
      const where = `${replay.label} at ${t.toFixed(2)}`;
      assert.deepEqual(drawn.rects.filter((rect) => rect.h === BARS.high).map((rect) => [micro(rect.x), micro(rect.y), micro(rect.w), rect.color]), barsAt(now), `${where}: the bars`);
      assert.deepEqual(drawn.strokes.filter((stroke) => near(stroke.y, LINES.price - BARS.high + 0.5)).map((stroke) => [micro(stroke.x), micro(stroke.w), stroke.h, stroke.color]), outlineAt(now), `${where}: the outline`);
      assert.deepEqual(drawn.strokes.filter((stroke) => stroke.color === RED_COLOR).map((stroke) => [micro(stroke.x), micro(stroke.y), micro(stroke.w), micro(stroke.h)]), ringsAt(now), `${where}: the rings`);
    }
  }
});

test('each further input ends on the picture its answers give, text by text, and keeps every text and mark on the canvas and apart', () => {
  for (const replay of [lessonReplay, ...further()]) {
    sameTexts(drawnFor(replay, replay.timeline.duration).texts, finishedTextsFor(replay.data), replay.label);
    keepsApart(replay, replay.label, everyTenth(replay), { marks: false });
    keepsApart(replay, replay.label, [...stepEnds(replay), replay.timeline.duration]);
    assert.ok(drawnFor(replay, replay.timeline.duration).texts.every((item) => /^[\x20-\x7e]*$/.test(item.text)), `${replay.label}: plain letters and digits only`);
  }
});

// Inputs at the edges of the limits: the same list, under the same names, as the Python suite's. Each is the lesson's
// answers, the IT help desk's or the bank's with changes, a path and a value each (GONE takes the name away), or a
// whole input. Each is drawn (key null), or refused at the first limit it breaks, with the reason below.
const GONE = '@gone@';
const LIMIT_CASES = [
  {"name": "an input with a further field", "base": "lesson", "changes": [[["note"], "support"]], "key": "fields"},
  {"name": "an input without its penalties", "base": "lesson", "changes": [[["penalties"], "@gone@"]], "key": "fields"},
  {"name": "an input whose right answers are named labels", "base": "lesson", "changes": [[["labels"], ["refund", "login", "billing", "refund", "shipping", "login", "chargeback", "billing", "refund", "shipping", "chargeback", "login"]], [["gold"], "@gone@"]], "key": "fields"},
  {"name": "a list for an input", "base": null, "input": [["refund", "login", "billing", "refund", "shipping", "login", "chargeback", "billing", "refund", "shipping", "chargeback", "login"], {"A": ["refund", "login", "billing", "refund", "shipping", "billing", "refund", "billing", "refund", "shipping", "refund", "login"], "B": ["refund", "login", null, "refund", "shipping", null, null, null, null, null, null, "login"]}, [0, 1, 2, 3]], "key": "fields"},
  {"name": "null for an input", "base": null, "input": null, "key": "fields"},
  {"name": "a text for an input", "base": null, "input": "answers.json", "key": "fields"},
  {"name": "an empty object for an input", "base": null, "input": {}, "key": "fields"},
  {"name": "thirteen questions, one more than a row has room for", "base": "lesson", "changes": [[["gold"], ["refund", "login", "billing", "refund", "shipping", "login", "chargeback", "billing", "refund", "shipping", "chargeback", "login", "refund"]], [["models", "A"], ["refund", "login", "billing", "refund", "shipping", "billing", "refund", "billing", "refund", "shipping", "refund", "login", "refund"]], [["models", "B"], ["refund", "login", null, "refund", "shipping", null, null, null, null, null, null, "login", null]]], "key": "gold"},
  {"name": "no questions", "base": "lesson", "changes": [[["gold"], []], [["models", "A"], []], [["models", "B"], []]], "key": "gold"},
  {"name": "right answers as a text", "base": "lesson", "changes": [[["gold"], "refund"]], "key": "gold"},
  {"name": "right answers as null", "base": "lesson", "changes": [[["gold"], null]], "key": "gold"},
  {"name": "right answers as an object", "base": "lesson", "changes": [[["gold"], {"1": "refund"}]], "key": "gold"},
  {"name": "six questions, the fewest that can be drawn", "base": null, "input": {"gold": ["refund", "login", "billing", "shipping", "chargeback", "invoice"], "models": {"A": ["refund", "unsure", "billing", "shipping", "unsure", "invoice"], "B": ["refund", null, "billing", null, null, "invoice"]}, "penalties": [0, 1, 2, 3]}, "key": null},
  {"name": "twelve questions where B answers nine, the most it can", "base": null, "input": {"gold": ["refund", "login", "billing", "shipping", "chargeback", "invoice", "refund", "login", "billing", "shipping", "chargeback", "invoice"], "models": {"A": ["refund", "login", "billing", "unsure", "chargeback", "invoice", "refund", "login", "unsure", "shipping", "chargeback", "invoice"], "B": [null, "login", "billing", null, "chargeback", "invoice", "refund", "login", null, "shipping", "chargeback", "invoice"]}, "penalties": [0, 1, 2, 3]}, "key": null},
  {"name": "seven questions", "base": null, "input": {"gold": ["refund", "login", "billing", "shipping", "chargeback", "invoice", "refund"], "models": {"A": ["refund", "login", "unsure", "shipping", "chargeback", "unsure", "refund"], "B": [null, "login", null, "shipping", "chargeback", null, "refund"]}, "penalties": [0, 1, 2, 3]}, "key": null},
  {"name": "one question", "base": null, "input": {"gold": ["refund"], "models": {"A": ["login"], "B": [null]}, "penalties": [0, 1, 2, 3]}, "key": "A wrong"},
  {"name": "a right answer of null", "base": "lesson", "changes": [[["gold", 3], null]], "key": "label"},
  {"name": "a right answer of 7", "base": "lesson", "changes": [[["gold", 0], 7]], "key": "label"},
  {"name": "a right answer as a list", "base": "lesson", "changes": [[["gold", 11], ["login"]]], "key": "label"},
  {"name": "a right answer of true", "base": "lesson", "changes": [[["gold", 5], true]], "key": "label"},
  {"name": "a right answer that is an empty text, which an empty answer gets right", "base": "lesson", "changes": [[["gold", 0], ""], [["models", "A", 0], ""], [["models", "B", 0], ""]], "key": null},
  {"name": "right answers beyond ASCII, which are never written", "base": "desk", "changes": [[["gold", 2], "imprimante étiquette"], [["models", "A", 2], "imprimante étiquette"]], "key": null},
  {"name": "a right answer of 200 characters, which is never written", "base": "lesson", "changes": [[["gold", 2], "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb"]], "key": null},
  {"name": "a right answer in capitals, which neither model's answer matches", "base": "lesson", "changes": [[["gold", 0], "Refund"]], "key": "B wrong"},
  {"name": "a right answer with a space at its end, which no answer matches", "base": "lesson", "changes": [[["gold", 1], "login "]], "key": "B wrong"},
  {"name": "right answers of digits, as text", "base": "lesson", "changes": [[["gold", 1], "404"], [["models", "A", 1], "404"], [["models", "B", 1], "404"]], "key": null},
  {"name": "models without B", "base": "lesson", "changes": [[["models", "B"], "@gone@"]], "key": "models"},
  {"name": "a third model", "base": "lesson", "changes": [[["models", "C"], ["refund", "login", "billing", "refund", "shipping", "billing", "refund", "billing", "refund", "shipping", "refund", "login"]]], "key": "models"},
  {"name": "models as a list", "base": "lesson", "changes": [[["models"], [["refund", "login", "billing", "refund", "shipping", "billing", "refund", "billing", "refund", "shipping", "refund", "login"], ["refund", "login", null, "refund", "shipping", null, null, null, null, null, null, "login"]]]], "key": "models"},
  {"name": "models as null", "base": "lesson", "changes": [[["models"], null]], "key": "models"},
  {"name": "models named a and b", "base": "lesson", "changes": [[["models"], {"a": ["refund", "login", "billing", "refund", "shipping", "billing", "refund", "billing", "refund", "shipping", "refund", "login"], "b": ["refund", "login", null, "refund", "shipping", null, null, null, null, null, null, "login"]}]], "key": "models"},
  {"name": "A with eleven answers", "base": "lesson", "changes": [[["models", "A"], ["refund", "login", "billing", "refund", "shipping", "billing", "refund", "billing", "refund", "shipping", "refund"]]], "key": "A"},
  {"name": "A with thirteen answers", "base": "lesson", "changes": [[["models", "A"], ["refund", "login", "billing", "refund", "shipping", "billing", "refund", "billing", "refund", "shipping", "refund", "login", "refund"]]], "key": "A"},
  {"name": "A as a text", "base": "lesson", "changes": [[["models", "A"], "refund"]], "key": "A"},
  {"name": "A as null", "base": "lesson", "changes": [[["models", "A"], null]], "key": "A"},
  {"name": "A as an object", "base": "lesson", "changes": [[["models", "A"], {"0": "refund"}]], "key": "A"},
  {"name": "A says that it does not know", "base": "lesson", "changes": [[["models", "A", 2], null]], "key": "A answer"},
  {"name": "an answer of A that is a number", "base": "lesson", "changes": [[["models", "A", 0], 1]], "key": "A answer"},
  {"name": "an answer of A as a list", "base": "lesson", "changes": [[["models", "A", 11], ["login"]]], "key": "A answer"},
  {"name": "an answer of A of false", "base": "lesson", "changes": [[["models", "A", 4], false]], "key": "A answer"},
  {"name": "B with eleven answers", "base": "lesson", "changes": [[["models", "B"], ["refund", "login", null, "refund", "shipping", null, null, null, null, null, null]]], "key": "B"},
  {"name": "B as an object", "base": "lesson", "changes": [[["models", "B"], {"0": "refund"}]], "key": "B"},
  {"name": "B as null", "base": "lesson", "changes": [[["models", "B"], null]], "key": "B"},
  {"name": "an answer of B that is 0", "base": "lesson", "changes": [[["models", "B", 2], 0]], "key": "B answer"},
  {"name": "an answer of B of false", "base": "lesson", "changes": [[["models", "B", 2], false]], "key": "B answer"},
  {"name": "an answer of B that is a list holding null", "base": "lesson", "changes": [[["models", "B", 2], [null]]], "key": "B answer"},
  {"name": "an answer of B that is an object", "base": "lesson", "changes": [[["models", "B", 0], {"answer": "refund"}]], "key": "B answer"},
  {"name": "penalties of 0, 1 and 2", "base": "lesson", "changes": [[["penalties"], [0, 1, 2]]], "key": "penalties"},
  {"name": "penalties of 1 and 3 alone", "base": "lesson", "changes": [[["penalties"], [1, 3]]], "key": "penalties"},
  {"name": "penalties up to 4", "base": "lesson", "changes": [[["penalties"], [0, 1, 2, 3, 4]]], "key": "penalties"},
  {"name": "penalties out of order", "base": "lesson", "changes": [[["penalties"], [0, 1, 3, 2]]], "key": "penalties"},
  {"name": "penalties as texts", "base": "lesson", "changes": [[["penalties"], ["0", "1", "2", "3"]]], "key": "penalties"},
  {"name": "a penalty of true, which Python counts as 1", "base": "lesson", "changes": [[["penalties"], [0, true, 2, 3]]], "key": "penalties"},
  {"name": "a penalty of a half", "base": "lesson", "changes": [[["penalties"], [0, 0.5, 2, 3]]], "key": "penalties"},
  {"name": "penalties as null", "base": "lesson", "changes": [[["penalties"], null]], "key": "penalties"},
  {"name": "no penalties", "base": "lesson", "changes": [[["penalties"], []]], "key": "penalties"},
  {"name": "a penalty of 3.0, which JSON reads as 3", "base": "lesson", "changes": [[["penalties"], [0, 1, 2, 3.0]]], "key": null},
  {"name": "a penalty of -0.0, which is 0 in both languages", "base": "lesson", "changes": [[["penalties"], [-0.0, 1, 2, 3]]], "key": null},
  {"name": "A with two wrong answers, the fewest there are", "base": "lesson", "changes": [[["models", "A", 5], "login"]], "key": null},
  {"name": "A with one wrong answer", "base": "lesson", "changes": [[["models", "A", 5], "login"], [["models", "A", 6], "chargeback"]], "key": "A wrong"},
  {"name": "A with no wrong answer", "base": "lesson", "changes": [[["models", "A"], ["refund", "login", "billing", "refund", "shipping", "login", "chargeback", "billing", "refund", "shipping", "chargeback", "login"]]], "key": "A wrong"},
  {"name": "A wrong on every question", "base": "lesson", "changes": [[["models", "A"], ["unsure", "unsure", "unsure", "unsure", "unsure", "unsure", "unsure", "unsure", "unsure", "unsure", "unsure", "unsure"]]], "key": "of all"},
  {"name": "the help desk with A wrong on one question only", "base": "desk", "changes": [[["models", "A", 3], "access"]], "key": "A wrong"},
  {"name": "four right answers of A and eight wrong, the fewest right there are", "base": null, "input": {"gold": ["refund", "login", "billing", "shipping", "chargeback", "invoice", "refund", "login", "billing", "shipping", "chargeback", "invoice"], "models": {"A": ["refund", "unsure", "unsure", "shipping", "unsure", "unsure", "refund", "unsure", "unsure", "shipping", "unsure", "unsure"], "B": ["refund", null, null, null, null, null, "refund", null, null, "shipping", null, null]}, "penalties": [0, 1, 2, 3]}, "key": null},
  {"name": "one point for A at a penalty of 1, written in the singular", "base": null, "input": {"gold": ["refund", "login", "billing", "shipping", "chargeback", "invoice", "refund", "login", "billing", "shipping", "chargeback"], "models": {"A": ["refund", "unsure", "billing", "unsure", "chargeback", "unsure", "refund", "unsure", "billing", "unsure", "chargeback"], "B": ["refund", null, null, null, "chargeback", null, "refund", null, "billing", null, null]}, "penalties": [0, 1, 2, 3]}, "key": null},
  {"name": "minus one point for A at a penalty of 1", "base": null, "input": {"gold": ["refund", "login", "billing", "shipping", "chargeback", "invoice", "refund", "login", "billing", "shipping", "chargeback"], "models": {"A": ["unsure", "login", "unsure", "shipping", "unsure", "invoice", "unsure", "login", "unsure", "shipping", "unsure"], "B": [null, "login", null, "shipping", null, "invoice", null, "login", null, null, null]}, "penalties": [0, 1, 2, 3]}, "key": null},
  {"name": "no points for A at a penalty of 1", "base": null, "input": {"gold": ["refund", "login", "billing", "shipping", "chargeback", "invoice", "refund", "login", "billing", "shipping"], "models": {"A": ["unsure", "login", "unsure", "shipping", "unsure", "invoice", "unsure", "login", "unsure", "shipping"], "B": [null, "login", null, "shipping", null, "invoice", null, "login", null, null]}, "penalties": [0, 1, 2, 3]}, "key": null},
  {"name": "B answers one question wrongly", "base": "lesson", "changes": [[["models", "B", 0], "login"]], "key": "B wrong"},
  {"name": "B answers wrongly where it was silent", "base": "lesson", "changes": [[["models", "B", 2], "refund"]], "key": "B wrong"},
  {"name": "B wrong on the last question", "base": "lesson", "changes": [[["models", "B", 11], "refund"]], "key": "B wrong"},
  {"name": "an answer of B that is the text null, which is an answer and a wrong one", "base": "lesson", "changes": [[["models", "B", 2], "null"]], "key": "B wrong"},
  {"name": "an answer of B that is an empty text, a wrong one", "base": "lesson", "changes": [[["models", "B", 2], ""]], "key": "B wrong"},
  {"name": "B answers two questions", "base": "lesson", "changes": [[["models", "B", 0], null], [["models", "B", 1], null], [["models", "B", 3], null]], "key": "B answered"},
  {"name": "B answers one question", "base": "lesson", "changes": [[["models", "B"], [null, null, null, null, null, null, null, null, null, null, null, "login"]]], "key": "B answered"},
  {"name": "B answers nothing", "base": "lesson", "changes": [[["models", "B"], [null, null, null, null, null, null, null, null, null, null, null, null]]], "key": "B answered"},
  {"name": "B answers three questions, the fewest there are", "base": "lesson", "changes": [[["models", "B", 0], null], [["models", "B", 1], null]], "key": null},
  {"name": "the help desk with B answering a question A gets wrong as well", "base": "desk", "changes": [[["models", "B", 7], "access"]], "key": null},
  {"name": "the bank with B silent on one more question", "base": "bank", "changes": [[["models", "B", 0], null]], "key": null},
  {"name": "the open questions of B first", "base": "lesson", "changes": [[["models", "B"], [null, null, null, null, null, null, null, "billing", "refund", "shipping", "chargeback", "login"]]], "key": null},
  {"name": "B leaves one question open", "base": "lesson", "changes": [[["models", "B"], ["refund", "login", "billing", "refund", "shipping", "login", "chargeback", "billing", "refund", "shipping", "chargeback", null]]], "key": "B open"},
  {"name": "B leaves no question open", "base": "lesson", "changes": [[["models", "B"], ["refund", "login", "billing", "refund", "shipping", "login", "chargeback", "billing", "refund", "shipping", "chargeback", "login"]]], "key": "B open"},
  {"name": "B leaves two questions open, and answers more correctly than A", "base": "lesson", "changes": [[["models", "B"], ["refund", "login", "billing", "refund", "shipping", "login", "chargeback", "billing", "refund", "shipping", null, null]]], "key": "of all"},
  {"name": "B answers as many correctly as A", "base": "lesson", "changes": [[["models", "B", 2], "billing"], [["models", "B", 7], "billing"], [["models", "B", 8], "refund"], [["models", "B", 9], "shipping"]], "key": "of all"},
  {"name": "B answers one fewer correctly than A", "base": "lesson", "changes": [[["models", "B", 2], "billing"], [["models", "B", 7], "billing"], [["models", "B", 8], "refund"]], "key": null},
  {"name": "the bank with B answering every question A gets right", "base": "bank", "changes": [[["models", "B", 6], "statement"]], "key": "of all"},
  {"name": "six questions where B answers as many correctly as A", "base": null, "input": {"gold": ["refund", "login", "billing", "shipping", "chargeback", "invoice"], "models": {"A": ["refund", "unsure", "billing", "shipping", "unsure", "invoice"], "B": ["refund", null, "billing", "shipping", null, "invoice"]}, "penalties": [0, 1, 2, 3]}, "key": "of all"},
  {"name": "eight questions where A is right on five, 62.5%", "base": null, "input": {"gold": ["refund", "login", "billing", "shipping", "chargeback", "invoice", "refund", "login"], "models": {"A": ["refund", "unsure", "billing", "unsure", "chargeback", "invoice", "unsure", "login"], "B": ["refund", null, "billing", null, "chargeback", null, null, "login"]}, "penalties": [0, 1, 2, 3]}, "key": "percent"},
  {"name": "eight questions where B answers three, 37.5%", "base": null, "input": {"gold": ["refund", "login", "billing", "shipping", "chargeback", "invoice", "refund", "login"], "models": {"A": ["refund", "login", "unsure", "shipping", "chargeback", "unsure", "refund", "login"], "B": [null, "login", null, "shipping", null, null, "refund", null]}, "penalties": [0, 1, 2, 3]}, "key": "percent"},
  {"name": "eight questions where A is right on five and B answers three, A first", "base": null, "input": {"gold": ["refund", "login", "billing", "shipping", "chargeback", "invoice", "refund", "login"], "models": {"A": ["refund", "unsure", "billing", "unsure", "chargeback", "invoice", "unsure", "login"], "B": ["refund", null, null, null, "chargeback", null, null, "login"]}, "penalties": [0, 1, 2, 3]}, "key": "percent"},
  {"name": "eight questions with whole percents, 75% and 50%", "base": null, "input": {"gold": ["refund", "login", "billing", "shipping", "chargeback", "invoice", "refund", "login"], "models": {"A": ["refund", "login", "unsure", "shipping", "chargeback", "unsure", "refund", "login"], "B": [null, "login", null, "shipping", "chargeback", null, "refund", null]}, "penalties": [0, 1, 2, 3]}, "key": null},
  {"name": "eight questions where A is right on five and B answers as many, the comparison first", "base": null, "input": {"gold": ["refund", "login", "billing", "shipping", "chargeback", "invoice", "refund", "login"], "models": {"A": ["refund", "unsure", "billing", "unsure", "chargeback", "invoice", "unsure", "login"], "B": ["refund", null, "billing", null, "chargeback", "invoice", null, "login"]}, "penalties": [0, 1, 2, 3]}, "key": "of all"},
  {"name": "a further field and thirteen questions, the field first", "base": "lesson", "changes": [[["note"], 1], [["gold"], ["refund", "login", "billing", "refund", "shipping", "login", "chargeback", "billing", "refund", "shipping", "chargeback", "login", "refund"]]], "key": "fields"},
  {"name": "thirteen questions and a right answer of null, the count first", "base": "lesson", "changes": [[["gold"], ["refund", "login", "billing", "refund", "shipping", "login", "chargeback", "billing", "refund", "shipping", "chargeback", "login", null]]], "key": "gold"},
  {"name": "a right answer of null and models without B, the label first", "base": "lesson", "changes": [[["gold", 0], null], [["models", "B"], "@gone@"]], "key": "label"},
  {"name": "a third model and A with eleven answers, the models first", "base": "lesson", "changes": [[["models", "C"], ["refund", "login", "billing", "refund", "shipping", "billing", "refund", "billing", "refund", "shipping", "refund", "login"]], [["models", "A"], ["refund", "login", "billing", "refund", "shipping", "billing", "refund", "billing", "refund", "shipping", "refund"]]], "key": "models"},
  {"name": "A with eleven answers and an answer of B that is 0, A first", "base": "lesson", "changes": [[["models", "A"], ["refund", "login", "billing", "refund", "shipping", "billing", "refund", "billing", "refund", "shipping", "refund"]], [["models", "B", 2], 0]], "key": "A"},
  {"name": "A silent on a question and B with eleven answers, A first", "base": "lesson", "changes": [[["models", "A", 2], null], [["models", "B"], ["refund", "login", null, "refund", "shipping", null, null, null, null, null, null]]], "key": "A answer"},
  {"name": "B with eleven answers and penalties of 0, 1 and 2, B first", "base": "lesson", "changes": [[["models", "B"], ["refund", "login", null, "refund", "shipping", null, null, null, null, null, null]], [["penalties"], [0, 1, 2]]], "key": "B"},
  {"name": "an answer of B that is 0 and no penalties, the answer first", "base": "lesson", "changes": [[["models", "B", 2], 0], [["penalties"], []]], "key": "B answer"},
  {"name": "penalties of 0, 1 and 2 and A with one wrong answer, the penalties first", "base": "lesson", "changes": [[["penalties"], [0, 1, 2]], [["models", "A", 5], "login"], [["models", "A", 6], "chargeback"]], "key": "penalties"},
  {"name": "A with one wrong answer and B wrong, A first", "base": "lesson", "changes": [[["models", "A", 5], "login"], [["models", "A", 6], "chargeback"], [["models", "B", 0], "login"]], "key": "A wrong"},
  {"name": "B wrong and answering two questions, the wrong answer first", "base": "lesson", "changes": [[["models", "B", 0], "login"], [["models", "B", 1], null], [["models", "B", 3], null], [["models", "B", 4], null]], "key": "B wrong"},
  {"name": "three questions where B answers two and leaves one open, its count first", "base": null, "input": {"gold": ["refund", "login", "billing"], "models": {"A": ["login", "refund", "billing"], "B": ["refund", "login", null]}, "penalties": [0, 1, 2, 3]}, "key": "B answered"},
  {"name": "B leaving one question open and an answer of B that is wrong, the wrong answer first", "base": "lesson", "changes": [[["models", "B"], ["refund", "login", "billing", "refund", "shipping", "login", "chargeback", "billing", "refund", "shipping", "refund", null]]], "key": "B wrong"},
];
const BASES = { lesson: data, desk: ALTERNATES[0], bank: ALTERNATES[1] };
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
  "an input with a further field": "the input holds exactly gold, models and penalties",
  "an input without its penalties": "the input holds exactly gold, models and penalties",
  "an input whose right answers are named labels": "the input holds exactly gold, models and penalties",
  "a list for an input": "the input holds exactly gold, models and penalties",
  "null for an input": "the input holds exactly gold, models and penalties",
  "a text for an input": "the input holds exactly gold, models and penalties",
  "an empty object for an input": "the input holds exactly gold, models and penalties",
  "thirteen questions, one more than a row has room for": "the right answers are 13 labels: a list of 1 to 12 labels, as each question has a tile in each row, and a row has room for 12 before the count written beside it",
  "no questions": "the right answers are 0 labels: a list of 1 to 12 labels, as each question has a tile in each row, and a row has room for 12 before the count written beside it",
  "right answers as a text": "the right answers are \"refund\": a list of 1 to 12 labels, as each question has a tile in each row, and a row has room for 12 before the count written beside it",
  "right answers as null": "the right answers are null: a list of 1 to 12 labels, as each question has a tile in each row, and a row has room for 12 before the count written beside it",
  "right answers as an object": "the right answers are {\"1\":\"refund\"}: a list of 1 to 12 labels, as each question has a tile in each row, and a row has room for 12 before the count written beside it",
  "one question": "model A gives 1 wrong answer: 2 at least, as the number that shipped puts B ahead only when A gets one wrong, and the steps count A's wrong answers in the plural",
  "a right answer of null": "the right answer to question 4 is null: a label, as text, as an answer is right when it is the same text",
  "a right answer of 7": "the right answer to question 1 is 7: a label, as text, as an answer is right when it is the same text",
  "a right answer as a list": "the right answer to question 12 is [\"login\"]: a label, as text, as an answer is right when it is the same text",
  "a right answer of true": "the right answer to question 6 is true: a label, as text, as an answer is right when it is the same text",
  "a right answer in capitals, which neither model's answer matches": "model B answers question 1 wrongly: never, as a step says that B answers all of its questions correctly",
  "a right answer with a space at its end, which no answer matches": "model B answers question 2 wrongly: never, as a step says that B answers all of its questions correctly",
  "models without B": "the models are exactly A and B, as the figure has a row for each of the two",
  "a third model": "the models are exactly A and B, as the figure has a row for each of the two",
  "models as a list": "the models are exactly A and B, as the figure has a row for each of the two",
  "models as null": "the models are exactly A and B, as the figure has a row for each of the two",
  "models named a and b": "the models are exactly A and B, as the figure has a row for each of the two",
  "A with eleven answers": "model A has 11 answers: one for each of the questions, 12",
  "A with thirteen answers": "model A has 13 answers: one for each of the questions, 12",
  "A as a text": "model A has the answers \"refund\": one for each of the questions, 12",
  "A as null": "model A has the answers null: one for each of the questions, 12",
  "A as an object": "model A has the answers {\"0\":\"refund\"}: one for each of the questions, 12",
  "A says that it does not know": "model A's answer to question 3 is null: a label, as text, as A answers every question and the first step tells what it did with each of them",
  "an answer of A that is a number": "model A's answer to question 1 is 1: a label, as text, as A answers every question and the first step tells what it did with each of them",
  "an answer of A as a list": "model A's answer to question 12 is [\"login\"]: a label, as text, as A answers every question and the first step tells what it did with each of them",
  "an answer of A of false": "model A's answer to question 5 is false: a label, as text, as A answers every question and the first step tells what it did with each of them",
  "B with eleven answers": "model B has 11 answers: one for each of the questions, 12",
  "B as an object": "model B has the answers {\"0\":\"refund\"}: one for each of the questions, 12",
  "B as null": "model B has the answers null: one for each of the questions, 12",
  "an answer of B that is 0": "model B's answer to question 3 is 0: a label, as text, or null where B says that it does not know",
  "an answer of B of false": "model B's answer to question 3 is false: a label, as text, or null where B says that it does not know",
  "an answer of B that is a list holding null": "model B's answer to question 3 is [null]: a label, as text, or null where B says that it does not know",
  "an answer of B that is an object": "model B's answer to question 1 is {\"answer\":\"refund\"}: a label, as text, or null where B says that it does not know",
  "penalties of 0, 1 and 2": "the penalties are [0,1,2]: 0, 1, 2 and 3, the penalties the practice prints, as the last step names the points at 1 and 3",
  "penalties of 1 and 3 alone": "the penalties are [1,3]: 0, 1, 2 and 3, the penalties the practice prints, as the last step names the points at 1 and 3",
  "penalties up to 4": "the penalties are [0,1,2,3,4]: 0, 1, 2 and 3, the penalties the practice prints, as the last step names the points at 1 and 3",
  "penalties out of order": "the penalties are [0,1,3,2]: 0, 1, 2 and 3, the penalties the practice prints, as the last step names the points at 1 and 3",
  "penalties as texts": "the penalties are [\"0\",\"1\",\"2\",\"3\"]: 0, 1, 2 and 3, the penalties the practice prints, as the last step names the points at 1 and 3",
  "a penalty of true, which Python counts as 1": "the penalties are [0,true,2,3]: 0, 1, 2 and 3, the penalties the practice prints, as the last step names the points at 1 and 3",
  "a penalty of a half": "the penalties are [0,0.5,2,3]: 0, 1, 2 and 3, the penalties the practice prints, as the last step names the points at 1 and 3",
  "penalties as null": "the penalties are null: 0, 1, 2 and 3, the penalties the practice prints, as the last step names the points at 1 and 3",
  "no penalties": "the penalties are []: 0, 1, 2 and 3, the penalties the practice prints, as the last step names the points at 1 and 3",
  "A with one wrong answer": "model A gives 1 wrong answer: 2 at least, as the number that shipped puts B ahead only when A gets one wrong, and the steps count A's wrong answers in the plural",
  "A with no wrong answer": "model A gives 0 wrong answers: 2 at least, as the number that shipped puts B ahead only when A gets one wrong, and the steps count A's wrong answers in the plural",
  "A wrong on every question": "of all the questions, A answers 0 correctly and B answers 5: A more, as the figure shows the number that shipped putting B ahead of a model that answers more of them correctly, and says that which of the two is worse depends on what a wrong answer costs",
  "the help desk with A wrong on one question only": "model A gives 1 wrong answer: 2 at least, as the number that shipped puts B ahead only when A gets one wrong, and the steps count A's wrong answers in the plural",
  "B answers one question wrongly": "model B answers question 1 wrongly: never, as a step says that B answers all of its questions correctly",
  "B answers wrongly where it was silent": "model B answers question 3 wrongly: never, as a step says that B answers all of its questions correctly",
  "B wrong on the last question": "model B answers question 12 wrongly: never, as a step says that B answers all of its questions correctly",
  "an answer of B that is the text null, which is an answer and a wrong one": "model B answers question 3 wrongly: never, as a step says that B answers all of its questions correctly",
  "an answer of B that is an empty text, a wrong one": "model B answers question 3 wrongly: never, as a step says that B answers all of its questions correctly",
  "B answers two questions": "model B answers 2 questions: 3 at least, as a step says that it answers all of them correctly",
  "B answers one question": "model B answers 1 question: 3 at least, as a step says that it answers all of them correctly",
  "B answers nothing": "model B answers 0 questions: 3 at least, as a step says that it answers all of them correctly",
  "B leaves one question open": "model B leaves 1 question open: 2 at least, as the number that shipped does not see them, which the steps count in the plural",
  "B leaves no question open": "model B leaves 0 questions open: 2 at least, as the number that shipped does not see them, which the steps count in the plural",
  "B leaves two questions open, and answers more correctly than A": "of all the questions, A answers 9 correctly and B answers 10: A more, as the figure shows the number that shipped putting B ahead of a model that answers more of them correctly, and says that which of the two is worse depends on what a wrong answer costs",
  "B answers as many correctly as A": "of all the questions, A answers 9 correctly and B answers 9: A more, as the figure shows the number that shipped putting B ahead of a model that answers more of them correctly, and says that which of the two is worse depends on what a wrong answer costs",
  "the bank with B answering every question A gets right": "of all the questions, A answers 7 correctly and B answers 7: A more, as the figure shows the number that shipped putting B ahead of a model that answers more of them correctly, and says that which of the two is worse depends on what a wrong answer costs",
  "six questions where B answers as many correctly as A": "of all the questions, A answers 4 correctly and B answers 4: A more, as the figure shows the number that shipped putting B ahead of a model that answers more of them correctly, and says that which of the two is worse depends on what a wrong answer costs",
  "eight questions where A is right on five, 62.5%": "a rate of 5 in 8 is 62.5%, halfway between two whole percents: none, as Python rounds such a rate to the even percent and JavaScript up, so the two would write it apart",
  "eight questions where B answers three, 37.5%": "a rate of 3 in 8 is 37.5%, halfway between two whole percents: none, as Python rounds such a rate to the even percent and JavaScript up, so the two would write it apart",
  "eight questions where A is right on five and B answers three, A first": "a rate of 5 in 8 is 62.5%, halfway between two whole percents: none, as Python rounds such a rate to the even percent and JavaScript up, so the two would write it apart",
  "eight questions where A is right on five and B answers as many, the comparison first": "of all the questions, A answers 5 correctly and B answers 5: A more, as the figure shows the number that shipped putting B ahead of a model that answers more of them correctly, and says that which of the two is worse depends on what a wrong answer costs",
  "a further field and thirteen questions, the field first": "the input holds exactly gold, models and penalties",
  "thirteen questions and a right answer of null, the count first": "the right answers are 13 labels: a list of 1 to 12 labels, as each question has a tile in each row, and a row has room for 12 before the count written beside it",
  "a right answer of null and models without B, the label first": "the right answer to question 1 is null: a label, as text, as an answer is right when it is the same text",
  "a third model and A with eleven answers, the models first": "the models are exactly A and B, as the figure has a row for each of the two",
  "A with eleven answers and an answer of B that is 0, A first": "model A has 11 answers: one for each of the questions, 12",
  "A silent on a question and B with eleven answers, A first": "model A's answer to question 3 is null: a label, as text, as A answers every question and the first step tells what it did with each of them",
  "B with eleven answers and penalties of 0, 1 and 2, B first": "model B has 11 answers: one for each of the questions, 12",
  "an answer of B that is 0 and no penalties, the answer first": "model B's answer to question 3 is 0: a label, as text, or null where B says that it does not know",
  "penalties of 0, 1 and 2 and A with one wrong answer, the penalties first": "the penalties are [0,1,2]: 0, 1, 2 and 3, the penalties the practice prints, as the last step names the points at 1 and 3",
  "A with one wrong answer and B wrong, A first": "model A gives 1 wrong answer: 2 at least, as the number that shipped puts B ahead only when A gets one wrong, and the steps count A's wrong answers in the plural",
  "B wrong and answering two questions, the wrong answer first": "model B answers question 1 wrongly: never, as a step says that B answers all of its questions correctly",
  "three questions where B answers two and leaves one open, its count first": "model B answers 2 questions: 3 at least, as a step says that it answers all of them correctly",
  "B leaving one question open and an answer of B that is wrong, the wrong answer first": "model B answers question 11 wrongly: never, as a step says that B answers all of its questions correctly",
};
const KEYS = [
  ['fields', /^the input holds exactly /],
  ['gold', /^the right answers are /],
  ['label', /^the right answer to question \d+ is /],
  ['models', /^the models are exactly /],
  ['A', /^model A has /],
  ['A answer', /^model A's answer to question \d+ is /],
  ['B', /^model B has /],
  ['B answer', /^model B's answer to question \d+ is /],
  ['penalties', /^the penalties are /],
  ['A wrong', /^model A gives \d+ wrong answers?: /],
  ['B wrong', /^model B answers question \d+ wrongly: /],
  ['B answered', /^model B answers \d+ questions?: /],
  ['B open', /^model B leaves \d+ questions? open: /],
  ['of all', /^of all the questions, A answers \d+ correctly and B answers \d+: /],
  ['percent', /^a rate of \d+ in \d+ is [0-9.]+%, halfway between two whole percents: /],
];
const keyOf = (message) => {
  const found = KEYS.filter(([, pattern]) => pattern.test(message));
  assert.equal(found.length, 1, `one limit names: ${message}`);
  return found[0][0];
};

test('the further inputs are drawn only within the limits: each input at an edge is drawn, or refused with its reason', () => {
  assert.equal(PREFIX, 'these answers cannot be drawn truthfully: ');
  assert.deepEqual([LIMIT_CASES.length, new Set(LIMIT_CASES.map(({ name }) => name)).size], [104, 104]);
  const refused = {};
  const drawn = [];
  for (const entry of LIMIT_CASES) {
    const { name } = entry;
    const input = inputOf(entry);
    let built;
    try { built = buildTrace(input); } catch (error) {
      assert.ok(error instanceof RangeError && error.message.startsWith(PREFIX), `${name}: ${error.message}`);
      refused[name] = error.message.slice(PREFIX.length);
      assert.equal(keyOf(refused[name]), entry.key, `${name}: refused at ${entry.key}`);
      continue;
    }
    assert.equal(entry.key, null, `${name} is drawn`);
    drawn.push(name);
    // Answers drawn at an edge are traced as they are worked out here, their captions' claims hold and say what those
    // come to, they finish on the texts that gives, and they keep every text and mark on the canvas and apart.
    traceHolds(built, input, name);
    claimsHold(input, name);
    const replay = replayOf(input, null, name);
    assert.deepEqual(replay.timeline.beats.map((beat) => beat.caption), captionsFor(input), `${name}: the captions say what the answers come to`);
    sameTexts(drawnFor(replay, replay.timeline.duration).texts, finishedTextsFor(input), name);
    keepsApart(replay, name, [...stepEnds(replay), replay.timeline.duration]);
  }
  assert.deepEqual(refused, REFUSALS);
  assert.equal(drawn.length, 20, 'Twenty inputs at an edge are drawn');
  assert.deepEqual(new Set(Object.values(refused).map(keyOf)), new Set(KEYS.map(([key]) => key)), 'every limit refuses an input first');
  // A row has room for 12 tiles: the twelfth runs from 660 to 704 px, and its ring to 707, before the count written from
  // 724; a thirteenth would run from 710 to 754, over it. A wrong answer of A, an open question of B and the answers B
  // gives are counted in the plural, and B answers three at least, as a step says that it answers all of them
  // correctly. The penalties are those the practice prints.
  assert.ok(X0 + (MOST_QUESTIONS - 1) * STEP + TILE === 704 && X0 + (MOST_QUESTIONS - 1) * STEP + TILE / 2 + TILE / 2 + 2 + 1 === 707 && NOTE_X === 724);
  assert.ok(X0 + MOST_QUESTIONS * STEP === 710 && X0 + MOST_QUESTIONS * STEP + TILE === 754);
  assert.deepEqual([LEAST_WRONG, LEAST_ANSWERED, LEAST_OPEN, PENALTIES], [2, 3, 2, [0, 1, 2, 3]]);
  for (const name of ['six questions, the fewest that can be drawn', 'twelve questions where B answers nine, the most it can', 'seven questions',
    'a right answer that is an empty text, which an empty answer gets right', 'right answers beyond ASCII, which are never written',
    'a right answer of 200 characters, which is never written', 'right answers of digits, as text', 'a penalty of 3.0, which JSON reads as 3',
    'a penalty of -0.0, which is 0 in both languages', 'A with two wrong answers, the fewest there are', 'four right answers of A and eight wrong, the fewest right there are',
    'one point for A at a penalty of 1, written in the singular', 'minus one point for A at a penalty of 1', 'no points for A at a penalty of 1',
    'B answers three questions, the fewest there are', 'the help desk with B answering a question A gets wrong as well', 'the bank with B silent on one more question',
    'the open questions of B first', 'B answers one fewer correctly than A', 'eight questions with whole percents, 75% and 50%']) {
    assert.ok(drawn.includes(name), name);
  }
});

// Every count of questions, right answers of A, and answers of B, up to one question more than a row holds: the model
// draws exactly those the limits allow, worked out here from the counts alone, and refuses every other. The steps and
// the picture depend on the counts and not on which questions they fall on, so each count allowed is drawn once, with
// the wrong answers of A first and the open questions of B last: every caption is read at most at 60 characters a
// second, and the picture keeps every text and mark on the canvas, every text within its margin, and all of them apart.
test('the further inputs: every count the limits allow is drawn at a reading pace and fits the canvas, and every other is refused', () => {
  const inputFor = (questions, right, answered) => {
    const gold = Array.from({ length: questions }, (_, place) => ['refund', 'login', 'billing', 'shipping'][place % 4]);
    return { gold, models: { A: gold.map((label, place) => (place < questions - right ? 'unsure' : label)), B: gold.map((label, place) => (place < answered ? label : null)) }, penalties: [0, 1, 2, 3] };
  };
  const halfway = (count, of) => of > 0 && (200 * count) % of === 0 && (100 * count) % of !== 0;
  let allowed = 0;
  let fastest = 0;
  for (let questions = 1; questions <= MOST_QUESTIONS + 1; questions += 1) {
    for (let right = 0; right <= questions; right += 1) {
      for (let answered = 0; answered <= questions; answered += 1) {
        const input = inputFor(questions, right, answered);
        const allow = questions <= 12 && questions - right >= 2 && answered >= 3 && questions - answered >= 2 && right > answered
          && ![[right, questions], [answered, questions]].some(([count, of]) => halfway(count, of));
        const what = `${questions} questions, A right on ${right}, B answering ${answered}`;
        if (!allow) {
          assert.throws(() => buildTrace(input), (error) => error instanceof RangeError && error.message.startsWith(PREFIX), `${what}: refused`);
          continue;
        }
        allowed += 1;
        const replay = replayOf(input, null, what);
        traceHolds(replay.trace, input, what);
        const captions = replay.timeline.beats.map((beat) => beat.caption);
        assert.deepEqual(captions, captionsFor(input), what);
        for (const beat of replay.timeline.beats) fastest = Math.max(fastest, beat.caption.length / beat.duration);
        keepsApart(replay, what, [...stepEnds(replay), replay.timeline.duration]);
      }
    }
  }
  assert.equal(allowed, 79, 'seventy-nine counts are allowed');
  assert.ok(fastest <= 60, `the fastest caption is read at ${fastest.toFixed(2)} characters a second`);
});
