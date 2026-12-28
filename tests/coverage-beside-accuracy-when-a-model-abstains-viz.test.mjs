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
