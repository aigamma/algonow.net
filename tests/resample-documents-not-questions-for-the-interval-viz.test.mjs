// The lesson animation must replay the real resamples: its trace is compared
// with the fixture the Python suite derives from solution.py,
// practice_answer.py, and starter.py, its random numbers must be Python's, its
// timeline must be a reading pace, and its scenes must stay consistent at every
// sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, pythonRandom, draw, byQuestion, byDocument, scoreOf, scoreOfShipped, interval, timesDrawn, rowY, scoreX, barHeight,
  X_NAME, X_CELL, CELL, CELL_STEP, X_TIMES, ROW_TOP, ROW, X_AXIS, AXIS_W, LOW, BASE, BAR_MAX, BAR_W, W, H } from '../scenarios/resample-documents-not-questions-for-the-interval/visuals/clusterBootstrapModel.js';

const at = (relative) => new URL(`../scenarios/resample-documents-not-questions-for-the-interval/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(at('documents.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(at('expected-trace.json'), 'utf8'));
const output = fs.readFileSync(at('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(at('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const endOf = (kind) => beatOf(kind).start + beatOf(kind).duration - 0.01;
const DOCUMENTS = data.documents;
const NAMES = DOCUMENTS.map(([name]) => name);
const FLAT = DOCUMENTS.flatMap(([, results]) => results);
const INK = '#e9edf6', DIM = '#9aa5bd', TRACK = '#33405c', GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const near = (one, other) => Math.abs(one - other) < 1e-6;
const tidy = (value) => Math.round(value * 1e6) / 1e6;
// The first numbers of Python's random.Random(seed).random(), as Python printed them.
const PYTHON = { 7: [0.32383276483316237, 0.15084917392450192, 0.6509344730398537], 0: [0.8444218515250481, 0.7579544029403025, 0.420571580830845], 1: [0.13436424411240122, 0.8474337369372327, 0.763774618976614],
  4294967295: [0.6353574441341173, 0.20319993954407756, 0.6073666030347188], 20261226: [0.9763547044997978, 0.6505672835219719, 0.8511459438350458] };
// A generator that hands out numbers from a list, to test the drawing apart from the random numbers.
const fixed = (numbers) => { let place = 0; return { random: () => numbers[place++ % numbers.length] }; };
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
// The parts of the picture: the boxes by their document and their question, the dots under them, and the bars by
// their count of right answers.
const rowOf = (y) => Math.round((y - ROW_TOP) / ROW);
const onRow = (y) => near((y - ROW_TOP) / ROW, rowOf(y)) && rowOf(y) >= 0 && rowOf(y) < DOCUMENTS.length;
const columnOf = (x) => tidy((x - X_CELL) / CELL_STEP);
const byRow = (one, other) => one[0] - other[0] || one[1] - other[1];
const boxesOf = (picture) => picture.frames.filter((frame) => frame.w === CELL && frame.h === CELL && onRow(frame.y + 12.5)).map((frame) => [rowOf(frame.y + 12.5), columnOf(frame.x - 0.5), frame.color]).sort(byRow);
const resultsOf = (picture) => picture.written.filter((entry) => entry.align === 'center' && onRow(entry.y) && entry.x < X_TIMES).map((entry) => [rowOf(entry.y), columnOf(entry.x - CELL / 2), entry.text, entry.color]).sort(byRow);
const dotsOf = (picture) => { const counts = new Map(); for (const rect of picture.rects.filter((one) => one.w === 2 && one.h === 2 && onRow(one.y - 6))) { const key = `${rowOf(rect.y - 6)} ${Math.floor((rect.x - X_CELL) / CELL_STEP)}`; counts.set(key, (counts.get(key) ?? 0) + 1); } return counts; };
const namesOf = (picture) => picture.written.filter((entry) => entry.x === X_NAME && onRow(entry.y)).map((entry) => [rowOf(entry.y), entry.text, entry.color]).sort(byRow);
const timesOf = (picture) => picture.written.filter((entry) => entry.x === X_TIMES && onRow(entry.y)).map((entry) => [rowOf(entry.y), entry.text, entry.color]).sort(byRow);
const barsOf = (picture, way) => picture.rects.filter((rect) => rect.w === BAR_W && near(rect.y + rect.h, BASE[way])).map((rect) => [Math.round(((rect.x + BAR_W / 2 - X_AXIS) / AXIS_W * (1 - LOW) + LOW) * trace.asked), tidy(rect.h), rect.color]).sort(byRow);
const rangeOf = (picture, way) => picture.rects.filter((rect) => rect.h === 2 && rect.y === BASE[way] + 6).map((rect) => [tidy((rect.x - X_AXIS) / AXIS_W * (1 - LOW) + LOW), tidy((rect.x + rect.w - X_AXIS) / AXIS_W * (1 - LOW) + LOW), rect.color]);
const MOST = Math.max(...expected.histShipped, ...expected.histRuled);

test('the random numbers are those of Python, and the animation replays exactly the trace the Python solution produces', () => {
  for (const [seed, numbers] of Object.entries(PYTHON)) {
    const rng = pythonRandom(Number(seed));
    assert.deepEqual([rng.random(), rng.random(), rng.random()], numbers, `the first three numbers for the seed ${seed}`);
  }
  const far = pythonRandom(7);
  for (let call = 0; call < 700; call += 1) far.random();
  assert.equal(far.random(), 0.33805157034346633, 'and the number after 700 calls, when the generator has made its numbers anew twice');
  assert.deepEqual(trace, expected);
  assert.deepEqual([trace.right, trace.asked, trace.questionRight, trace.documentPicks, trace.documentRight, trace.shipped, trace.ruled, trace.noWrong, trace.histShipped.reduce((sum, count) => sum + count, 0), trace.histRuled.reduce((sum, count) => sum + count, 0)],
    [30, 40, 31, [2, 1, 5, 0, 4, 2, 0, 4], 24, [0.6, 0.875], [0.475, 1], 51, 2000, 2000]);
  assert.deepEqual([trace.questionPicks.slice(0, 6), trace.questionPicks.length, new Set(trace.questionPicks).size, trace.questionPicks.reduce((sum, pick) => sum + FLAT[pick], 0)], [[12, 6, 26, 2, 21, 14], 40, 25, 31], 'the first resample by question, as Python draws it');
  assert.deepEqual(trace.practice, { whole: 0.791667, low: 0.4375, high: 0.941176, shippedWhole: 0.591667, shippedLow: 0.25, shippedHigh: 0.916667 });
  // The drawing, apart from the random numbers: with numbers handed out from a list.
  assert.deepEqual([draw(fixed([0.999]), 8), draw(fixed([0]), 8), draw(fixed([0.5]), 8), draw(fixed([0.124]), 8), draw(fixed([0.125]), 8)], [7, 0, 4, 0, 1]);
  const two = [['found', [1, 1, 1, 1]], ['missed', [0, 0, 0, 0]]];
  assert.deepEqual([byDocument(two, 2, fixed([0.1, 0.1, 0.9, 0.1])), byQuestion(two, 1, fixed([0.1, 0.2, 0.3, 0.4, 0.6, 0.7, 0.8, 0.9])), byQuestion(two, 1, fixed([0.1])), byDocument(two, 1, fixed([0.9]))], [[1, 0.5], [0.5], [1], [0]],
    'two draws of the first document give 1, and one of each gives a half');
  assert.deepEqual([scoreOf([[1, 1, 1, 1], [0]]), scoreOf([[1], [1], [0, 0]]), scoreOf([[1, 1], [1, 0]]), scoreOfShipped([[1, 1, 1, 1], [0]]), scoreOfShipped([[1, 1], [1, 0]])], [0.8, 0.5, 0.75, 0.5, 0.75]);
  const numbers = Array.from({ length: 1000 }, (unused, index) => index / 1000);
  assert.deepEqual([interval(numbers), interval([...numbers].reverse()), interval(Array.from({ length: 2000 }, (unused, index) => index)), interval([0.5, 0.5, 0.5]), interval([0.2, 0.9]), interval([0.4]), timesDrawn([2, 1, 5, 0, 4, 2, 0, 4], 8)],
    [[0.025, 0.974], [0.025, 0.974], [50, 1949], [0.5, 0.5], [0.2, 0.2], [0.4, 0.4], [2, 1, 2, 0, 2, 1, 0, 0]], 'the ends of the interval are the places that the Python function takes');
  const oneEach = Array.from({ length: 10 }, (unused, index) => [`document ${index}`, [index % 3 === 0 ? 0 : 1]]);
  assert.deepEqual(byQuestion(oneEach, 200, pythonRandom(5)), byDocument(oneEach, 200, pythonRandom(5)), 'with one question for each document both ways draw the same scores');
  assert.deepEqual([NAMES, DOCUMENTS.map(([, results]) => results.reduce((sum, result) => sum + result, 0)), data.rounds, data.seed, data.practice.documents.map(([, results]) => results.length)],
    [['billing', 'refunds', 'export', 'sign in', 'roles', 'audit log', 'api keys', 'invoices'], [5, 5, 0, 5, 4, 1, 5, 5], 2000, 7, [8, 5, 2, 4, 4, 1]], 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty-one seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['documents', 'question', 'shipped', 'document', 'ruled', 'totals', 'practice']);
});

test('captions state the measured results, in the names the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['40 questions from 8 documents: 30 right, 75.0%', 'a resample draws 40 questions, each on its own. This one, the first, has 31 right answers: 77.5%',
    '2000 such resamples. The middle 95 in 100 of their scores run from 60.0% to 87.5%: 27.5 points wide', 'a resample draws 8 documents with all their questions. This one draws billing, export, and roles twice, and 3 documents not at all: 24 right answers, 60.0%',
    'Their scores lie much further apart: from 47.5% to 100.0%, 52.5 points wide', 'two intervals: 27.5 points wide when the questions are drawn, and 52.5 when the documents are drawn. The benchmark is a sample of 8 documents',
    'The score of a resample is its right answers over its questions: 79.2%, from 43.8% to 94.1%']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ['40 questions from 8 documents: 30 right, 75.0%', '2000 resamples each way, with the seed 7', 'as shipped, question by question:   from 60.0% to 87.5%, 27.5 points wide', 'by the rule, document by document:  from 47.5% to 100.0%, 52.5 points wide']) assert.ok(output.includes(printed), printed);
  for (const printed of ['24 questions from 6 documents of different sizes: 79.2% right', 'right answers over questions: from 43.8% to 94.1%']) assert.ok(practiceOutput.includes(printed), printed);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('every document is a row of five boxes with its results, and the first resample as shipped puts a dot under a question each time it is drawn', () => {
  const start = drawn(endOf('documents'));
  assert.deepEqual(namesOf(start), NAMES.map((name, row) => [row, name, INK]));
  assert.deepEqual(resultsOf(start), DOCUMENTS.flatMap(([, results], row) => results.map((result, column) => [row, column, String(result), result === 1 ? INK : DIM])), 'forty boxes: a 1 for a right answer and a 0 for a wrong one');
  assert.deepEqual([boxesOf(start).map(([, , color]) => color).every((color) => color === TRACK), boxesOf(start).length, dotsOf(start).size, timesOf(start).length], [true, 40, 0, 0], 'nothing is drawn yet');
  assert.deepEqual(namesOf(drawn(beatOf('documents').start + 0.4 + 1.3)).map(([row]) => row), [0, 1, 2, 3], 'the documents come in from the top');
  const first = drawn(endOf('question'));
  const times = timesDrawn(trace.questionPicks, trace.asked);
  const want = new Map(times.map((count, place) => [`${Math.floor(place / 5)} ${place % 5}`, count]).filter(([, count]) => count > 0));
  assert.deepEqual([...dotsOf(first)].sort(), [...want].sort(), 'as many dots under a question as it was drawn');
  assert.deepEqual([[...dotsOf(first).values()].reduce((sum, count) => sum + count, 0), dotsOf(first).size, Math.max(...dotsOf(first).values())], [40, 25, 5], '40 draws: 25 questions come up, and one of them five times');
  assert.deepEqual(boxesOf(first).map(([row, column, color]) => color === RED), times.map((count) => count > 0), 'the box of a drawn question is red');
  assert.ok(first.written.some((entry) => entry.text === 'first resample by question: 31 of 40 right' && entry.x === X_NAME && entry.y === rowY(8) + 2 && entry.color === RED));
  const half = drawn(beatOf('question').start + 0.4 + 1.4);
  assert.ok([...dotsOf(half).values()].reduce((sum, count) => sum + count, 0) < 20 && dotsOf(half).size > 5, 'the draws come one after another');
  assert.ok(X_NAME + 9 * 6.3 * 1.1 + 8 < X_CELL && CELL_STEP > CELL && X_CELL + 4 * CELL_STEP + CELL + 8 < X_TIMES && X_TIMES + 3 * 6.3 * 1.1 + 40 < X_AXIS && ROW > CELL + 8 && rowY(7) + 8 + 4 < rowY(8) + 2 - 8 && rowY(8) + 2 + 40 < 386,
    'the names, the boxes, the counts, and the bars do not touch');
});

test('as shipped the scores of 2,000 resamples of questions make one narrow hill, with an interval from 60.0% to 87.5%', () => {
  const end = drawn(endOf('shipped'));
  const bars = barsOf(end, 0);
  assert.deepEqual(bars.map(([right, height, color]) => [right, color]), trace.histShipped.map((count, right) => [right, count]).filter(([, count]) => count > 0).map(([right]) => [right, RED]), 'a red bar for every count of right answers that came up');
  bars.forEach(([right, height]) => assert.ok(Math.abs(height - (trace.histShipped[right] / MOST) * BAR_MAX) < 1e-4, `the bar of ${right} right answers has the height of its count`));
  assert.deepEqual([bars[0][0], bars.at(-1)[0], bars.reduce((best, bar) => (bar[1] > best[1] ? bar : best))[0], trace.histShipped[30], MOST], [20, 37, 30, 298, 298], 'from 20 to 37 right answers, highest at 30, which is the measured accuracy');
  assert.deepEqual(rangeOf(end, 0), [[0.6, 0.875, RED]], 'the interval under the bars');
  assert.ok(end.written.some((entry) => entry.text === '60.0% to 87.5%: 27.5 points' && entry.x === X_AXIS + AXIS_W && entry.align === 'right' && entry.color === RED) && end.written.some((entry) => entry.text === 'as shipped: questions drawn one by one' && entry.x === X_AXIS && entry.color === RED));
  assert.deepEqual([barsOf(end, 1).length, rangeOf(end, 1).length], [0, 0], 'the bars of the rule come later');
  const growing = beatOf('shipped').start + 0.4 + 1.2;
  assert.ok(near(scene(growing).shippedBars, 0.5));
  barsOf(drawn(growing), 0).forEach(([right, height]) => assert.ok(Math.abs(height - (trace.histShipped[right] / MOST) * BAR_MAX * 0.5) < 1e-4, 'halfway, every bar has half its height'));
  assert.equal(rangeOf(drawn(growing), 0).length, 0, 'the interval comes when the bars are full');
  const line = end.rects.filter((rect) => rect.w === 1 && rect.h > 150).map((rect) => [tidy(rect.x), rect.y, rect.y + rect.h, rect.color]);
  assert.deepEqual(line, [[tidy(scoreX(0.75)), BASE[0] - BAR_MAX - 4, BASE[1], INK]], 'a line at the measured accuracy, through both sets of bars');
  assert.ok(scoreX(LOW) === X_AXIS && near(scoreX(1), X_AXIS + AXIS_W) && scoreX(1) + BAR_W / 2 + 20 < W && scoreX(0.525) - scoreX(0.5) > BAR_W + 2 && barHeight(MOST, MOST) === BAR_MAX && BASE[0] + 12 < BASE[1] - BAR_MAX - 12 - 12
    && X_AXIS + 38 * 6.3 * 1.1 + 20 < X_AXIS + AXIS_W - 27 * 6.3 * 1.1, 'the bars stand apart, the two sets do not touch, and the head of a set does not reach its interval');
});

test('by the rule whole documents are drawn, and the scores of 2,000 such resamples spread from under 30% to 100%', () => {
  const first = drawn(endOf('document'));
  const times = timesDrawn(trace.documentPicks, DOCUMENTS.length);
  assert.deepEqual(times, [2, 1, 2, 0, 2, 1, 0, 0]);
  assert.deepEqual(timesOf(first), times.map((count, row) => [row, `x ${count}`, GREEN]).filter(([row]) => times[row] > 0), 'how often a document was drawn stands behind its row');
  assert.deepEqual(boxesOf(first).map(([row, column, color]) => [row, color]), DOCUMENTS.flatMap(([, results], row) => results.map(() => [row, times[row] > 0 ? GREEN : TRACK])), 'all five boxes of a drawn document are framed in green, and none of the others');
  assert.deepEqual([namesOf(first).map(([, , color]) => color), dotsOf(first).size], [times.map((count) => (count > 0 ? INK : DIM)), 0], 'the documents that were not drawn are grey, and no single question is marked');
  assert.deepEqual(times.reduce((sum, count, row) => sum + count * DOCUMENTS[row][1].reduce((right, result) => right + result, 0), 0), 24);
  assert.ok(first.written.some((entry) => entry.text === 'first resample by document: 24 of 40 right' && entry.x === X_NAME && entry.y === rowY(8) + 2 && entry.color === GREEN));
  assert.deepEqual(timesOf(drawn(beatOf('document').start + 0.4 + 1.2)).map(([row, text]) => [row, text]), [[1, 'x 1'], [2, 'x 1'], [5, 'x 1']], 'after three draws: export, refunds, and audit log, once each');
  const end = drawn(timeline.duration);
  const bars = barsOf(end, 1);
  assert.deepEqual(bars.map(([right, height, color]) => [right, color]), trace.histRuled.map((count, right) => [right, count]).filter(([, count]) => count > 0).map(([right]) => [right, GREEN]));
  bars.forEach(([right, height]) => assert.ok(Math.abs(height - (trace.histRuled[right] / MOST) * BAR_MAX) < 1e-4, `the bar of ${right} right answers has the height of its count`));
  assert.deepEqual([bars[0][0], bars.at(-1)[0], trace.histRuled[40], trace.noWrong, bars.length > barsOf(end, 0).length], [11, 40, 51, 51, true], 'from 11 to 40 right answers: the bar at 100% is the 51 resamples with no wrong answer');
  assert.deepEqual([rangeOf(end, 1), rangeOf(end, 0)], [[[0.475, 1, GREEN]], [[0.6, 0.875, RED]]], 'the interval of the rule is nearly twice as long as the one above it');
  assert.ok(end.written.some((entry) => entry.text === '47.5% to 100.0%: 52.5 points' && entry.align === 'right' && entry.color === GREEN) && end.written.some((entry) => entry.text === 'by the rule: whole documents drawn' && entry.x === X_AXIS && entry.color === GREEN));
  assert.deepEqual(end.written.filter((entry) => entry.y === BASE[1] + 26).map((entry) => [entry.text, tidy(entry.x), entry.color]), [['25%', tidy(scoreX(0.25)), DIM], ['50%', tidy(scoreX(0.5)), DIM], ['75%', tidy(scoreX(0.75)), INK], ['100%', tidy(scoreX(1)), DIM]]);
});

test('the steps come in order: the documents, one resample of questions, all of them, one resample of documents, all of them, and the results', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where = `at ${t.toFixed(2)}`;
    assert.ok(now.rows >= 0 && now.rows <= 8 + 1e-9 && now.questionDraws <= 40 + 1e-9 && now.documentDraws <= 8 + 1e-9 && now.shippedBars <= 1 && now.ruledBars <= 1, where);
    if (now.questionDraws > 0) assert.ok(near(now.rows, 8), where);
    if (now.shippedBars > 0) assert.ok(near(now.questionDraws, 40), where);
    if (now.shippedRange > 0) assert.equal(now.shippedBars, 1, where);
    if (now.documentDraws > 0) assert.equal(now.shippedRange, 1, where);
    if (now.ruledBars > 0) assert.ok(near(now.documentDraws, 8), where);
    if (now.ruledRange > 0) assert.equal(now.ruledBars, 1, where);
    if (now.shippedLine > 0) assert.equal(now.ruledRange, 1, where);
    if (now.ruleLine > 0) assert.equal(now.shippedLine, 1, where);
    if (now.practiceLine > 0) assert.equal(now.ruleLine, 1, where);
  }
  // The dots of the questions and the frames of the documents are never on the screen together.
  for (let t = 0; t <= timeline.duration; t += 0.1) {
    const picture = drawn(t);
    assert.ok(!(dotsOf(picture).size > 0 && timesOf(picture).length > 0) && !(boxesOf(picture).some(([, , color]) => color === RED) && boxesOf(picture).some(([, , color]) => color === GREEN)), `at ${t.toFixed(1)}`);
  }
  const totals = drawn(beatOf('totals').start + 1.2);
  assert.deepEqual(totals.written.filter((entry) => entry.y > 376 && entry.y < 430).map((entry) => entry.color), [RED], 'the result as shipped comes before the result of the rule');
});

test('the final scene holds the documents, both sets of bars, and the three results, and drawScene runs against a bare 2D context at sampled moments', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual([end.rows, end.questionDraws, end.shippedBars, end.shippedRange, end.documentDraws, end.ruledBars, end.ruledRange, end.shippedLine, end.ruleLine, end.practiceLine], [8, 40, 1, 1, 8, 1, 1, 1, 1, 1]);
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    const values = [now.rows, now.questionDraws, now.shippedBars, now.shippedRange, now.documentDraws, now.ruledBars, now.ruledRange, now.shippedLine, now.ruleLine, now.practiceLine];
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
  for (const text of ['an interval around an accuracy: what is drawn again, the questions or the documents?', 'a box is one question, 1 right and 0 wrong; a bar is how many of 2000 resamples came to that accuracy', '8 documents, 5 questions each',
    'as shipped: 75.0%, from 60.0% to 87.5%: every question counted as a piece of evidence of its own', 'by the rule: 75.0%, from 47.5% to 100.0%: 8 documents are drawn, and their questions come with them',
    'practice: documents of different sizes, scored by right answers over questions: 79.2%, from 43.8% to 94.1%', 'a dot: this question was drawn once', 'x 2', 'this document was drawn twice', 'the measured accuracy']) assert.ok(texts.includes(text), text);
  assert.deepEqual(written.filter((entry) => entry.y > 376 && entry.y < 430).map((entry) => [entry.color, entry.x, entry.y]), [[RED, X_NAME, 386], [GREEN, X_NAME, 404], [AMBER, X_NAME, 422]]);
  const key = drawn(timeline.duration);
  assert.deepEqual([key.rects.filter((rect) => rect.y === 447).map((rect) => [rect.color, rect.w, rect.h]), key.rects.filter((rect) => rect.y === 442).map((rect) => [rect.color, rect.w, rect.h]), written.filter((entry) => entry.y === 451).map((entry) => [entry.text, entry.color])],
    [[[RED, 2, 2]], [[INK, 1, 12]], [['a dot: this question was drawn once', DIM], ['x 2', GREEN], ['this document was drawn twice', DIM], ['the measured accuracy', DIM]]], 'the key has one dot, a count of draws, and the line of the measured accuracy');
  assert.deepEqual([boxesOf(key).length, resultsOf(key).length, timesOf(key).length, barsOf(key, 0).length, barsOf(key, 1).length], [40, 40, 5, 18, 29]);
  const picture = (seconds) => { const out = drawn(seconds); return JSON.stringify([out.written, out.rects, out.frames]); };
  assert.equal(picture(timeline.duration), picture(timeline.duration + 60), 'the still picture is the frame the animation rests on');
});
