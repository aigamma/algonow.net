// The lesson animation must replay the real functions: its trace is compared
// with the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes
// must stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, asShipped, stage, byTheRule, table, ceilings, step, percent, points, several, X_NOTE, ROWS, PANEL, STEP_NAME, W, H }
  from '../scenarios/count-which-stage-failed-before-you-fix-one/visuals/stageSplitModel.js';

const at = (relative) => new URL(`../scenarios/count-which-stage-failed-before-you-fix-one/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(at('log.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(at('expected-trace.json'), 'utf8'));
const output = fs.readFileSync(at('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(at('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const endOf = (kind) => beatOf(kind).start + beatOf(kind).duration - 0.01;
const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', TRACK = '#33405c', GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const fine = (value) => Math.round(value * 1000) / 1000;
const LOG = data.log.map(([name, gold, , retrieved, graded]) => [name, gold, retrieved, graded]);
const ROWS_OF = expected.rows;
function seeded(seed) {
  let state = seed;
  return () => { state = (state * 1103515245 + 12345) % 2147483648; return (Math.floor(state / 65536) % 10000 + 0.5) / 10000; };
}
// A context that writes down what is drawn: texts, filled boxes, and outlined boxes.
function recorder() {
  const calls = new Set();
  const written = [], rects = [], boxes = [];
  const state = { globalAlpha: 1 };
  const ctx = new Proxy({}, {
    get: (target, name) => (name === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(name));
      if (name === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle, alpha: state.globalAlpha, align: state.textAlign });
      if (name === 'fillRect' && state.fillStyle !== BG) rects.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.fillStyle });
      if (name === 'strokeRect') boxes.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.strokeStyle, width: state.lineWidth });
      return undefined;
    }),
    set: (target, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written, rects, boxes };
}
const drawn = (seconds, of = scene) => { const out = recorder(); drawScene(out.ctx, of(seconds)); return out; };
// Places in the picture, worked out here. A question stands on a line of its own, 22 units under the one before,
// from 96 on. Its three chunks are boxes of 40 by 13 units, 46 units apart, from 176 on. On the right, a share
// of 1 would be a bar of 240 units, from 600 on.
const rowY = (place) => 96 + 22 * place;
const column = (picture, x) => picture.written.filter((entry) => entry.x === x && entry.y >= 96 && entry.y < 376).map((entry) => [entry.text, entry.y, entry.color]);
const heads = (picture) => picture.written.filter((entry) => entry.y === 74).map((entry) => [entry.text, entry.x, entry.color]);
const chunkBoxes = (picture) => picture.rects.filter((rect) => rect.color === TRACK).map((rect) => [rect.x, rect.y, rect.w, rect.h]);
const chunkTexts = (picture) => picture.written.filter((entry) => entry.x >= 176 && entry.x < 320 && entry.y >= 96 && entry.y < 376).map((entry) => [entry.text, entry.x, entry.y, entry.color]);
const frames = (picture) => picture.boxes.filter((box) => box.y < 430).map((box) => [box.x, box.y, box.w, box.h, box.color, box.width]);
const panel = (picture) => picture.written.filter((entry) => entry.x >= 600 && entry.y < 376).map((entry) => [entry.text, fine(entry.x), entry.y, entry.color]);
const bars = (picture) => picture.rects.filter((rect) => rect.x >= 600 && rect.y < 376).map((rect) => [fine(rect.x), rect.y, fine(rect.w), rect.h, rect.color]);
const results = (picture) => picture.written.filter((entry) => entry.y > 376 && entry.y < 430);
const other = (log) => { const given = { log }; const traced = buildTrace(given); const line = buildTimeline(traced); return { given, traced, line, words: line.beats.map((beat) => beat.caption).join(' '), of: (seconds) => sceneAt(line, traced, given, seconds) }; };

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual([trace.rows.map((row) => row.stage), trace.right, trace.total, trace.failed, trace.counts, trace.ceilings, trace.practice.steps, [trace.practice.candidates, trace.practice.cut, trace.practice.generator]],
    [[null, 'retriever', null, 'generator', 'retriever', null, null, null, 'retriever', null, 'retriever', null], 7, 12, { retriever: 4, generator: 1 }, { foundRight: 6, foundWrong: 1, missedRight: 1, missedWrong: 4 }, { now: 0.583333, retriever: 0.857143, generator: 0.666667 },
      [null, 'cut', null, 'generator', 'candidates', null, null, null, 'cut', null, 'cut', null], [1, 3, 1]]);
  // The parts of the port, on seeded logs: every wrong answer has one stage, the four counts add up, the two
  // ceilings are never under the score of today, and the practice variation only splits what the worked example
  // gives to the retriever.
  const next = seeded(1271);
  for (let round = 0; round < 200; round += 1) {
    const log = Array.from({ length: 1 + Math.floor(next() * 30) }, (_, number) => {
      const candidates = Array.from({ length: 6 }, (__, place) => `c${Math.floor(next() * 9)}x${place}`);
      const gold = next() < 0.75 ? candidates[Math.floor(next() * 6)] : 'elsewhere';
      return [`q${number}`, gold, candidates, candidates.slice(0, 3), next() < 0.6];
    });
    const plain = log.map(([name, gold, , retrieved, graded]) => [name, gold, retrieved, graded]);
    const [right, total] = asShipped(plain), failed = byTheRule(plain), counts = table(plain), [retriever, generator] = ceilings(counts);
    assert.deepEqual([failed.retriever + failed.generator, counts.foundRight + counts.foundWrong + counts.missedRight + counts.missedWrong, counts.foundRight + counts.missedRight, counts.missedWrong, counts.foundWrong], [total - right, total, right, failed.retriever, failed.generator], `the counts, round ${round}`);
    assert.ok(generator >= right / total - 1e-12 && generator <= 1 && (retriever === null ? counts.foundRight + counts.foundWrong === 0 : retriever >= 0 && retriever <= 1), `the ceilings, round ${round}`);
    for (const [, gold, candidates, retrieved, graded] of log) {
      const one = stage(gold, retrieved, graded), two = step(gold, candidates, retrieved, graded);
      assert.ok(one === 'retriever' ? (two === 'cut' || two === 'candidates') : two === one, `the practice variation splits the retriever and nothing else, round ${round}`);
      assert.equal(two === 'cut', !graded && candidates.includes(gold) && !retrieved.includes(gold), `the cut, round ${round}`);
    }
  }
  assert.deepEqual([asShipped(LOG), asShipped([]), stage('c7', ['c1', 'c3', 'c8'], false), stage('c11', ['c11', 'c4', 'c1'], false), stage('c13', ['c2', 'c8', 'c4'], true), stage('c2', ['c5', 'c6', 'c2'], false), stage('c1', ['c11', 'c12'], false), stage('c2', [], false),
    byTheRule([]), table([]), ceilings({ foundRight: 0, foundWrong: 0, missedRight: 1, missedWrong: 3 }), ceilings({ foundRight: 3, foundWrong: 1, missedRight: 0, missedWrong: 4 }), ceilings({ foundRight: 4, foundWrong: 0, missedRight: 0, missedWrong: 0 }),
    step('c7', ['c1', 'c7'], ['c1'], false), step('c9', ['c1', 'c7'], ['c1'], false), step('c1', ['c1', 'c7'], ['c1'], false), step('c9', ['c1', 'c7'], ['c1'], true), percent(0.857143), percent(0.583333), points(0.27381), points(0.083334), several(1, 'failure', 'failures'), several(4, 'failure', 'failures'),
    STEP_NAME],
    [[7, 12], [0, 0], 'retriever', 'generator', null, 'generator', 'retriever', 'retriever', { retriever: 0, generator: 0 }, { foundRight: 0, foundWrong: 0, missedRight: 0, missedWrong: 0 }, [null, 0.25], [0.75, 0.5], [1, 1],
      'cut', 'candidates', 'generator', null, '86%', '58%', '27', '8', '1 failure', '4 failures', { candidates: 'never a candidate', cut: 'lost at the cut' }]);
  // Other logs, on which the words fall another way: every wrong answer with its passage, no passage at all, two
  // questions, and no wrong answer.
  const withAll = other(data.log.map(([name, gold, candidates, retrieved, graded]) => [name, gold, [gold, ...candidates.filter((chunk) => chunk !== gold)].slice(0, 6), [gold, ...retrieved.filter((chunk) => chunk !== gold)].slice(0, 3), graded]));
  const withNone = other(data.log.map(([name, gold, candidates, retrieved, graded]) => [name, gold, candidates.filter((chunk) => chunk !== gold), retrieved.filter((chunk) => chunk !== gold), graded]));
  const two = other(data.log.slice(0, 2)), perfect = other(data.log.filter((record) => record[4]));
  const last = (some) => drawn(999, some.of);
  assert.deepEqual([withAll.traced.failed, withAll.traced.ceilings, withAll.words.includes('For 0 of 5 it was not, so the generator had nothing to answer from. For 5 it was there, and the answer is still wrong.'),
    withAll.words.includes('So a perfect generator could reach 100% at most, 42 points more. A perfect retriever could reach about 58%, 0 points more,'), column(last(withAll), 386).map((entry) => entry[0]), column(last(withAll), 466), frames(last(withAll)).length,
    bars(last(withAll)).filter((bar) => bar[4] === GREEN).map((bar) => [bar[1], bar[2]]), panel(last(withAll)).filter((entry) => entry[0].startsWith('+')).map((entry) => entry[0])],
    [{ retriever: 0, generator: 5 }, { now: 0.583333, retriever: 0.583333, generator: 1 }, true, true, ['generator', 'generator', 'generator', 'generator', 'generator'], [], 12, [[238, 100]], ['+42 points', '+0 points']],
    'every wrong answer with its passage: the generator is named five times, a frame stands in every row, and only the bar of the generator has a green part');
  assert.deepEqual([withNone.traced.failed, withNone.traced.ceilings, withNone.words.includes('So a perfect generator could reach 58% at most, 0 points more. For a perfect retriever there is no estimate, since no passage was retrieved.'), frames(last(withNone)).length,
    panel(last(withNone)).filter((entry) => entry[2] === 280 || entry[0].startsWith('+')).map((entry) => entry[0]), results(last(withNone))[1].text, column(last(withNone), 466).map((entry) => entry[0])],
    [{ retriever: 5, generator: 0 }, { now: 0.583333, retriever: null, generator: 0.583333 }, true, 0, ['+0 points', 'a perfect retriever: no estimate'], 'the rule: 5 of 5 wrong answers had no passage; no estimate for a perfect retriever, a perfect generator at most 0',
      ['never a candidate', 'never a candidate', 'never a candidate', 'never a candidate', 'never a candidate']],
    'no passage at all: no frame, no estimate for a perfect retriever, and every failure is a passage that was never a candidate');
  assert.deepEqual([two.traced.failed, two.words.includes('The evaluation asked 2 questions, and 1 answer was graded right.'), two.words.includes('1 answer is wrong, and nothing says which stage to work on.'), two.words.includes('Of its 1 failure, the passage was a candidate for 1 and was lost at the cut;'),
    last(two).written[0].text, results(last(two))[0].text, results(last(two))[2].text, perfect.traced.failed, last(perfect).written[0].text, column(last(perfect), 386), bars(last(perfect)).filter((bar) => bar[4] === GREEN).length],
    [{ retriever: 1, generator: 0 }, true, true, true, '1 wrong answer: which stage of the pipeline failed?', 'as shipped: 1 of 2 right, 1 wrong answer, and nothing says which stage to work on',
      'practice: of 1 failure of the retriever, 1 lost the passage at the cut to three, and 0 never had it as a candidate', { retriever: 0, generator: 0 }, '0 wrong answers: which stage of the pipeline failed?', [], 0],
    'two questions and no wrong answer: one answer is one answer, and a log without a wrong answer names no stage');
  for (const some of [withAll, withNone, two, perfect]) {
    assert.ok(!/undefined|null|NaN/.test(some.words), some.words);
    for (let t = 0; t <= some.line.duration; t += 1.7) assert.ok(drawn(t, some.of).written.every((entry) => !/undefined|null|NaN/.test(entry.text)));
  }
  assert.deepEqual([data.log.length, data.log[1], data.log[4][2].length], [12, ['q2', 'c7', ['c1', 'c3', 'c8', 'c7', 'c5', 'c14'], ['c1', 'c3', 'c8'], false], 6], 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['start', 'shipped', 'look', 'split', 'table', 'ceilings', 'practice']);
});

test('captions state the measured results, in the numbers the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['The evaluation asked 12 questions, and 7 answers were graded right.', 'the report had that one number: 7 of 12, 58%. 5 answers are wrong, and nothing says which stage to work on.', 'For 7 of 12 questions the passage is among them.',
    'For 4 of 5 it was not, so the generator had nothing to answer from. For 1 it was there, and the answer is still wrong.', 'With the passage, the answer is right for 6 of 7 questions. Without it, for 1 of 5.',
    'So a perfect generator could reach 67% at most, 8 points more. A perfect retriever could reach about 86%, 27 points more, if the generator does as well with the passages that it does not get today.',
    'Of its 4 failures, the passage was a candidate for 3 and was lost at the cut; for 1 it was never a candidate.']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ['question  gold  retrieved      graded  stage that failed', 'q2        c7    c1 c3 c8       wrong   retriever', 'q4        c11   c11 c4 c1      wrong   generator', 'q7        c13   c2 c8 c4       right\n',
    'as shipped: 7 of 12 right, so 5 wrong answers, and nothing says where they went wrong', 'the rule: of 5 wrong answers, 4 had no passage to answer from and 1 had it', 'the passage was retrieved for 7 of 12 questions; right for 6 of 7 with it and 1 of 5 without',
    'a perfect retriever: about 86% right, 27 points more', 'a perfect generator: at most 67% right, 8 points more\nOK']) assert.ok(output.includes(printed), printed);
  assert.ok(practiceOutput.includes('of 5 wrong answers: 1 never a candidate, 3 lost at the cut, 1 with the generator'));
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('the questions come with their grades, and what shipped marks five wrong answers and says no more', () => {
  const start = drawn(endOf('start'));
  assert.deepEqual([column(start, 28), column(start, 326), heads(start), chunkBoxes(start).length, results(start).length],
    [ROWS_OF.map((row, place) => [row.name, rowY(place), DIM]), ROWS_OF.map((row, place) => [row.graded ? 'right' : 'wrong', rowY(place), DIM]), [['question', 28, DIM], ['graded', 326, DIM]], 0, 0],
    'twelve rows, a name and a grade in each, and no grade is red before the report is read');
  const some = beatOf('start').start + 0.3 + 0.8;
  assert.deepEqual([scene(some).rows, column(drawn(some), 28).length, column(drawn(some), 326).length], [6, 6, 6], 'the questions come one after another');
  const shipped = drawn(endOf('shipped'));
  assert.deepEqual([column(shipped, 326), results(shipped).map((entry) => [entry.text, entry.color, entry.x, entry.y]), column(shipped, 386).length, chunkBoxes(shipped).length],
    [ROWS_OF.map((row, place) => [row.graded ? 'right' : 'wrong', rowY(place), row.graded ? DIM : RED]), [['as shipped: 7 of 12 right, 5 wrong answers, and nothing says which stage to work on', RED, 28, 386]], 0, 0],
    'five grades turn red, the one number is written, and no stage is named');
  const early = beatOf('shipped').start + 1.2;
  assert.deepEqual([column(drawn(early), 326).filter((entry) => entry[2] === RED).length, results(drawn(early)).length], [5, 0], 'the wrong answers are marked before the number is written');
  assert.deepEqual([ROWS, rowY(11) + 3 < 376, 28 + 8 * 6.3 * 1.1 < 96, 326 + 5 * 6.3 * 1.1 < 386], [{ head: 74, first: 96, row: 22, gold: 96, chunk: 176, wide: 40, step: 46, grade: 326, stage: 386, practice: 466 }, true, true, true]);
});

test('the log shows what was retrieved, and each wrong answer gets the stage that failed', () => {
  const look = drawn(endOf('look'));
  assert.deepEqual([column(look, 96), chunkBoxes(look), chunkTexts(look), frames(look), heads(look), panel(look), column(look, 386).length],
    [ROWS_OF.map((row, place) => [row.gold, rowY(place), DIM]), ROWS_OF.flatMap((row, place) => [0, 1, 2].map((which) => [176 + 46 * which, rowY(place) - 10, 40, 13])),
      ROWS_OF.flatMap((row, place) => row.retrieved.map((chunk, which) => [chunk, 180 + 46 * which, rowY(place), chunk === row.gold ? INK : DIM])),
      ROWS_OF.flatMap((row, place) => row.retrieved.map((chunk, which) => [chunk, which]).filter(([chunk]) => chunk === row.gold).map(([, which]) => [176 + 46 * which, rowY(place) - 10, 40, 13, INK, 1.5])),
      [['question', 28, DIM], ['graded', 326, DIM], ['answer in', 96, DIM], ['retrieved', 176, DIM]], [['the passage was retrieved for 7 of 12', 600, 96, INK]], 0],
    'three boxes in every row, and a frame around the passage in the seven rows where it was retrieved');
  assert.deepEqual([frames(look).length, ROWS_OF.filter((row) => row.found).map((row) => row.name), ROWS_OF.filter((row) => row.found !== row.retrieved.includes(row.gold)).length], [7, ['q1', 'q3', 'q4', 'q6', 'q8', 'q10', 'q12'], 0]);
  const reading = beatOf('look').start + 0.3 + 1.0;
  assert.deepEqual([scene(reading).looked, chunkBoxes(drawn(reading)).length, frames(drawn(reading)).length, panel(drawn(reading)).length], [6, 18, 0, 0], 'the log is read row by row, and the passage is framed only when every row stands');
  const split = drawn(endOf('split'));
  assert.deepEqual([column(split, 386), heads(split).slice(-1), column(split, 466).length, panel(split).length],
    [ROWS_OF.map((row, place) => [row.stage, rowY(place), GREEN]).filter((entry) => entry[0]), [['stage', 386, GREEN]], 0, 1], 'the retriever for q2, q5, q9, and q11, where no frame stands, and the generator for q4, where one does');
  for (const [place, row] of ROWS_OF.entries()) {
    const framed = frames(split).some((box) => box[1] === rowY(place) - 10), named = column(split, 386).find((entry) => entry[1] === rowY(place));
    assert.equal(named ? named[0] : null, row.graded ? null : (framed ? 'generator' : 'retriever'), `${row.name}: a wrong answer in a row with a frame is the generator's, and one in a row without is the retriever's`);
  }
  const part = beatOf('split').start + 0.4 + 0.9;
  assert.deepEqual([scene(part).stages, column(drawn(part), 386).map((entry) => entry[1])], [3, [rowY(1), rowY(3), rowY(4)]], 'the stages come one wrong answer after another, from the top');
});

test('on the right the counts, and three bars for today and for a perfect version of each stage', () => {
  const counted = drawn(endOf('table'));
  assert.deepEqual([panel(counted), bars(counted).length], [[['the passage was retrieved for 7 of 12', 600, 96, INK], ['with the passage: 6 of 7 right', 600, 118, DIM], ['without it: 1 of 5 right', 600, 140, DIM]], 0], 'the two counts of right answers, with the passage and without it');
  const all = drawn(endOf('ceilings'));
  const now = 0.583333 * 240, generator = (0.666667 - 0.583333) * 240, retriever = (0.857143 - 0.583333) * 240;
  assert.deepEqual([panel(all).slice(3), bars(all), results(all).map((entry) => [entry.text, entry.color])[1]],
    [[['today: 58%', 600, 184, DIM], ['a perfect generator: at most 67%', 600, 232, GREEN], ['+8 points', fine(600 + 0.666667 * 240 + 6), 246, GREEN], ['a perfect retriever: about 86%', 600, 280, GREEN], ['+27 points', fine(600 + 0.857143 * 240 + 6), 294, GREEN]],
      [[600, 190, fine(now), 8, DIM], [600, 238, fine(now), 8, DIM], [fine(600 + now), 238, fine(generator), 8, GREEN], [600, 286, fine(now), 8, DIM], [fine(600 + now), 286, fine(retriever), 8, GREEN]],
      ['the rule: 4 of 5 wrong answers had no passage; a perfect retriever gains about 27 points, a perfect generator at most 8', GREEN]],
    'the grey part of every bar is the score of today; the green part is what a perfect stage could add, and it is three times as long for the retriever');
  assert.ok(retriever > 3 * generator && Math.abs(7 / 12 - 0.583333) < 1e-6 && Math.abs(8 / 12 - 0.666667) < 1e-6 && Math.abs(6 / 7 - 0.857143) < 1e-6, '7 of 12 today, 8 of 12 with a perfect generator, and 6 of 7 with a perfect retriever');
  const growing = beatOf('ceilings').start + 0.4 + 0.6;
  assert.ok(scene(growing).bars > 0.3 && scene(growing).bars < 0.6 && Math.abs(bars(drawn(growing))[0][2] - now * scene(growing).bars) < 0.002 && Math.abs(bars(drawn(growing))[4][2] - retriever * scene(growing).bars) < 0.002
    && panel(drawn(growing)).filter((entry) => entry[0].startsWith('+')).length === 0 && results(drawn(growing)).length === 1, 'the bars grow, and the points are written when the bars are whole');
  assert.deepEqual([panel(drawn(beatOf('ceilings').start + 2.9)).filter((entry) => entry[0].startsWith('+')).length, results(drawn(beatOf('ceilings').start + 2.9)).length], [2, 1], 'the points come before the result of the rule');
  assert.deepEqual([PANEL, 600 + 0.857143 * 240 + 6 + 10 * 6.3 * 1.1 < W, 600 + 37 * 6.3 * 1.1 < W, 466 + 17 * 6.3 * 1.1 < 600], [{ left: 600, first: 96, bars: [184, 232, 280], full: 240 }, true, true, true]);
});

test('the steps come in order: the grades, the one number, the log, the stages, the counts, the bars, and the practice variation', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where = `at ${t.toFixed(2)}`;
    assert.ok([now.rows, now.looked, now.stages, now.steps].every((count) => Number.isInteger(count) && count >= 0) && now.rows <= 12 && now.looked <= 12 && now.stages <= 5 && now.steps <= 4, where);
    if (now.wrongMarks > 0) assert.equal(now.rows, 12, where);
    if (now.shippedLine > 0) assert.equal(now.wrongMarks, 1, where);
    if (now.looked > 0) assert.equal(now.shippedLine, 1, where);
    if (now.found > 0) assert.equal(now.looked, 12, where);
    if (now.stages > 0) assert.equal(now.found, 1, where);
    if (now.counts > 0) assert.equal(now.stages, 5, where);
    if (now.bars > 0) assert.equal(now.counts, 1, where);
    if (now.gains > 0) assert.equal(now.bars, 1, where);
    if (now.ruleLine > 0) assert.equal(now.gains, 1, where);
    if (now.steps > 0) assert.equal(now.ruleLine, 1, where);
    if (now.practiceLine > 0) assert.equal(now.steps, 4, where);
  }
  // At every moment the picture agrees with itself: a grade for every question that has come, three boxes for
  // every row of the log that has been read, a frame only where the passage is, a stage and a step only for a
  // wrong answer that has had its turn, and each result with its step.
  for (let t = 0; t <= timeline.duration; t += 0.1) {
    const picture = drawn(t);
    const now = scene(t);
    const where = `at ${t.toFixed(1)}`;
    assert.deepEqual([column(picture, 28).length, column(picture, 326).length, column(picture, 326).filter((entry) => entry[2] === RED).length], [now.rows, now.rows, now.wrongMarks > 0 ? 5 : 0], where);
    assert.deepEqual([column(picture, 96).length, chunkBoxes(picture).length, frames(picture).length], [now.looked, 3 * now.looked, now.found > 0 ? 7 : 0], where);
    assert.deepEqual([column(picture, 386).length, column(picture, 466).length], [now.stages, now.steps], where);
    assert.deepEqual([panel(picture).filter((entry) => entry[2] < 150).length, bars(picture).length, panel(picture).filter((entry) => entry[0].startsWith('+')).length], [(now.found > 0 ? 1 : 0) + (now.counts > 0 ? 2 : 0), now.bars > 0 ? 5 : 0, now.gains > 0 ? 2 : 0], where);
    assert.equal(results(picture).length, (now.shippedLine > 0 ? 1 : 0) + (now.ruleLine > 0 ? 1 : 0) + (now.practiceLine > 0 ? 1 : 0), where);
    assert.equal(heads(picture).length, (now.rows > 0 ? 2 : 0) + (now.looked > 0 ? 2 : 0) + (now.stages > 0 ? 1 : 0) + (now.steps > 0 ? 1 : 0), where);
  }
});

test('the final scene holds the twelve rows, the counts, the bars, the steps of the practice variation, and the three results, and drawScene runs against a bare 2D context at sampled moments', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  const fields = (now) => [now.rows, now.wrongMarks, now.shippedLine, now.looked, now.found, now.stages, now.counts, now.bars, now.gains, now.ruleLine, now.steps, now.practiceLine];
  assert.deepEqual(fields(end), [12, 1, 1, 12, 1, 5, 1, 1, 1, 1, 4, 1]);
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    const values = fields(now);
    if (before) values.forEach((value, index) => assert.ok(value >= before[index] - 1e-9, `nothing is taken back at ${t}`));
    assert.ok(now.caption.length > 20);
    before = values;
  }
  const { ctx, calls, written } = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  written.length = 0;
  drawScene(ctx, scene(timeline.duration));
  for (const needs of ['fillRect', 'fillText', 'strokeRect']) assert.ok(calls.has(needs), needs);
  const said = written.map((entry) => entry.text);
  for (const text of ['5 wrong answers: which stage of the pipeline failed?', 'a row is a question: the chunk with its answer, the three chunks that were retrieved, and the grade', 'as shipped: 7 of 12 right, 5 wrong answers, and nothing says which stage to work on',
    'the rule: 4 of 5 wrong answers had no passage; a perfect retriever gains about 27 points, a perfect generator at most 8', 'practice: of 4 failures of the retriever, 3 lost the passage at the cut to three, and 1 never had it as a candidate',
    'as shipped: a wrong answer', 'the rule: the stage that failed', 'the passage', 'practice: the step']) assert.ok(said.includes(text), text);
  assert.deepEqual(written.filter((entry) => entry.y > 376 && entry.y < 430).map((entry) => [entry.color, entry.x, entry.y]), [[RED, X_NOTE, 386], [GREEN, X_NOTE, 404], [AMBER, X_NOTE, 422]]);
  const last = drawn(timeline.duration);
  assert.deepEqual([column(last, 466), heads(last).slice(-1)], [[['lost at the cut', rowY(1), AMBER], ['never a candidate', rowY(4), AMBER], ['lost at the cut', rowY(8), AMBER], ['lost at the cut', rowY(10), AMBER]], [['practice: the step', 466, AMBER]]],
    'the four failures of the retriever, each named after the step that lost the passage; the failure of the generator has no step');
  const half = beatOf('practice').start + 0.4 + 0.6;
  assert.deepEqual([scene(half).steps, column(drawn(half), 466).length, results(drawn(half)).length], [2, 2, 2], 'the steps come one after another, and the practice result after the last');
  assert.deepEqual([last.rects.filter((rect) => rect.y > 430).map((rect) => [rect.x, rect.y, rect.w, rect.h, rect.color]), last.boxes.filter((box) => box.y > 430).map((box) => [box.x, box.y, box.w, box.h, box.color, box.width]),
    last.written.filter((entry) => entry.y === 451).map((entry) => [entry.text, entry.x, entry.color])],
    [[[29, 444, 18, 6, RED], [262, 444, 18, 6, GREEN], [672, 444, 18, 6, AMBER]], [[530, 442, 18, 9, INK, 1.5]], [['as shipped: a wrong answer', 54, DIM], ['the rule: the stage that failed', 287, DIM], ['the passage', 555, DIM], ['practice: the step', 697, DIM]]], 'the key');
  assert.deepEqual([last.written.filter((entry) => entry.y < 60).map((entry) => [entry.x, entry.y, entry.color]), last.written.every((entry) => entry.alpha === 1), 697 + 18 * 6.3 * 1.1 < W, 287 + 31 * 6.3 * 1.1 < 530, 54 + 26 * 6.3 * 1.1 < 262], [[[28, 30, INK], [28, 50, DIM]], true, true, true, true]);
  const picture = (seconds) => { const out = drawn(seconds); return JSON.stringify([out.written, out.rects, out.boxes]); };
  assert.equal(picture(timeline.duration), picture(timeline.duration + 60), 'the still picture is the frame the animation rests on');
});
