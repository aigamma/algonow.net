// The lesson animation must replay the real functions: its trace is compared
// with the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes
// must stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, asShipped, stage, byTheRule, table, ceilings, step, percent, points, several, X_NOTE, ROWS, PANEL, STEP_NAME, W, H }
  from '../scenarios/count-which-stage-failed-before-you-fix-one/visuals/stageSplitModel.js';
import { DROP, ease } from '../src/viz/lessonMotion.js';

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
// A context that writes down what is drawn: texts, filled boxes, and outlined boxes, with the strength each is drawn at,
// and apart from them the rings that close on what a step points at.
function recorder() {
  const calls = new Set();
  const written = [], rects = [], boxes = [], strokes = [];
  const state = { globalAlpha: 1 };
  const ctx = new Proxy({}, {
    get: (target, name) => (name === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(name));
      if (name === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle, alpha: state.globalAlpha, align: state.textAlign });
      if (name === 'fillRect' && state.fillStyle !== BG) rects.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.fillStyle, alpha: state.globalAlpha });
      if (name === 'strokeRect') boxes.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.strokeStyle, width: state.lineWidth, alpha: state.globalAlpha });
      if (name === 'rect') strokes.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.strokeStyle, alpha: state.globalAlpha, width: state.lineWidth });
      return undefined;
    }),
    set: (target, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written, rects, boxes, strokes };
}
// The scene without its motion: the picture at rest, which the figure draws for a reader who has turned motion off, and on which every step starts and ends.
const resting = (seconds, of = scene) => ({ ...of(seconds), motion: undefined });
const drawn = (seconds, of = scene) => { const out = recorder(); drawScene(out.ctx, resting(seconds, of)); return out; };
const moving = (seconds, of = scene) => { const out = recorder(); drawScene(out.ctx, of(seconds)); return out; };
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

// ------------------------------------------------------------------ the motion
// The motion, worked out here from the steps and from the moments at which the parts come, and not from the model: a part that starts `from` seconds into
// the step of `kind` and lasts `long` seconds has not come before that step, has come all the way after it, and in it has come this far; a progress within
// a billionth of its start or of its end is that start or that end. A part comes in 0.4 seconds, DROP px into its place as it fades in; a ring closes from
// 6 px out in 0.3 seconds, holds, and fades in 0.4 seconds from 0.35 seconds after it came.
const four = (value) => (typeof value === 'number' ? Math.round(value * 1e4) / 1e4 : value);
const when = (kind, seconds) => beatOf(kind).start + seconds;
const snapped = (p) => (p > 1 - 1e-9 ? 1 : (p < 1e-9 ? 0 : p));
const stepAt = (line, t) => { const found = line.beats.findIndex((beat) => t < beat.start + beat.duration); return found < 0 ? line.beats.length - 1 : found; };
const progressOf = (line, t, kind, from, long) => {
  const now = stepAt(line, t), of = line.beats.findIndex((beat) => beat.kind === kind);
  return now === of ? snapped(Math.max(0, Math.min(1, ((t - line.beats[of].start) - from) / long))) : (now > of ? 1 : 0);
};
const ringAt = (line, t, kind, start, [x, y, wide, high], color) => {
  const of = line.beats.findIndex((beat) => beat.kind === kind);
  if (stepAt(line, t) !== of) return [];
  const local = t - line.beats[of].start, close = snapped(Math.max(0, Math.min(1, (local - start) / 0.3))), gone = snapped(Math.max(0, Math.min(1, (local - (start + 0.35)) / 0.4)));
  const out = 6 * (1 - ease(close));
  return close > 0 && gone < 1 ? [[x - out, y - out, wide + 2 * out, high + 2 * out, color, 1 - gone, 1.5]] : [];
};
// The picture in motion at t, worked out here from the picture at rest at t. Every text between the heading and the key is where the picture at rest puts
// it, DROP px lower as far as it has yet to fade in. A text that the picture at rest draws whole fades in as its part comes: the k-th of n questions, with
// its grade, from 0.3 + 1.8 k / n seconds into the first step; the k-th row of the log from 0.3 + 2.2 k / n into the step of the log; the stage of the
// k-th of w wrong answers from 0.4 + 2.0 k / w into the split; the step of the k-th of r failures of the retriever from 0.4 + 1.4 k / r into the practice
// variation; and the head of a column with its first row. The three boxes of a row of the log are laid from the left as far as the ease of its row takes
// the 132 units from the left of the first to the right of the third, and a retrieved chunk fades in as its box is laid. A frame around the passage
// closes in from 6 px out in 0.3 seconds from 2.9 seconds into the step of the log, and the bars grow with the ease of their growth. The rings close on
// the five wrong grades as they turn red; on the three chunks of a wrong answer once its stage has come; on the bar of a perfect generator as its points
// come; and on the bar of a perfect retriever, where there is one and it is not estimated under today, as the result of the rule comes.
function inMotion(c, t) {
  const come = (kind, from, long) => progressOf(c.line, t, kind, from, long), still = drawn(t, c.of), { rows, total, right, failed } = c.trace, { now, retriever, generator } = c.trace.ceilings;
  const wrong = total - right, placeOf = (y) => (y - 96) / 22, before = (place, test_) => rows.slice(0, place).filter(test_).length;
  const row = (place) => come('start', 0.3 + 1.8 * place / total, 0.4), log = (place) => come('look', 0.3 + 2.2 * place / total, 0.4), laid = (place) => 176 + 132 * ease(log(place));
  const alphaOf = ({ x, y, alpha }) => {
    if (y === 74) return x === 28 || x === 326 ? row(0) : (x === 96 || x === 176 ? log(0) : come(x === 386 ? 'split' : 'practice', 0.4, 0.4));
    if (y < 96 || y >= 376 || x >= 600) return alpha;
    const place = placeOf(y);
    if (x === 28 || x === 326) return row(place);
    if (x === 96) return log(place);
    if (x === 386) return come('split', 0.4 + 2.0 * before(place, (one) => one.stage) / wrong, 0.4);
    if (x === 466) return come('practice', 0.4 + 1.4 * before(place, (one) => one.stage === 'retriever') / failed.retriever, 0.4);
    return Math.max(0, Math.min(1, (laid(place) - (x - 4)) / 40));
  };
  const texts = still.written.filter((entry) => entry.y > 60 && entry.y < 440).map((entry) => [entry, alphaOf(entry)]).filter(([, alpha]) => alpha > 0)
    .map(([entry, alpha]) => [entry.text, entry.x, entry.y + DROP * (1 - ease(alpha)), entry.color, alpha, entry.align]);
  const grown = ease(come('ceilings', 0.4, 1.4)), rects = [];
  for (const rect of still.rects.filter((one) => one.y < 430)) {
    if (rect.color !== TRACK) rects.push([rect.x, rect.y, (rect.color === DIM ? now : (rect.y === 238 ? generator : retriever) - now) * 240 * grown, rect.h, rect.color, 1]);
    else if (laid(placeOf(rect.y + 10)) > rect.x) rects.push([rect.x, rect.y, Math.min(40, laid(placeOf(rect.y + 10)) - rect.x), rect.h, rect.color, 1]);
  }
  const out = 6 * (1 - ease(come('look', 2.9, 0.3)));
  const boxes = still.boxes.filter((box) => box.y < 430).map((box) => [box.x - out, box.y - out, box.w + 2 * out, box.h + 2 * out, box.color, box.width, 1]);
  const rings = [];
  rows.forEach((one, place) => { if (one.stage) rings.push(...ringAt(c.line, t, 'shipped', 0.4, [323, 96 + 22 * place - 11, 38, 15], RED)); });
  rows.forEach((one, place) => { if (one.stage) rings.push(...ringAt(c.line, t, 'split', 0.4 + 2.0 * before(place, (other_) => other_.stage) / wrong + 0.4, [173, 96 + 22 * place - 13, 138, 19], GREEN)); });
  rings.push(...ringAt(c.line, t, 'ceilings', 2.2, [598, 236, Math.max(generator, now) * 240 + 4, 12], GREEN));
  if (retriever !== null && Math.round((now - retriever) * 100) <= 0) rings.push(...ringAt(c.line, t, 'ceilings', 3.0, [598, 284, Math.max(retriever, now) * 240 + 4, 12], GREEN));
  return [texts, rects, boxes, rings].map((list) => list.map((entry) => entry.map(four)));
}
// What the figure draws in motion at t, in the same form; and parts of it.
const seen = (c, t) => {
  const out = moving(t, c.of);
  return [out.written.filter((entry) => entry.y > 60 && entry.y < 440).map((entry) => [entry.text, entry.x, entry.y, entry.color, entry.alpha, entry.align]), out.rects.filter((rect) => rect.y < 430).map((rect) => [rect.x, rect.y, rect.w, rect.h, rect.color, rect.alpha]),
    out.boxes.filter((box) => box.y < 430).map((box) => [box.x, box.y, box.w, box.h, box.color, box.width, box.alpha]), out.strokes.map((ring) => [ring.x, ring.y, ring.w, ring.h, ring.color, ring.alpha, ring.width])]
    .map((list) => list.map((entry) => entry.map(four)));
};
const sayAt = (picture, text) => picture.written.filter((entry) => entry.text === text).map((entry) => [entry.x, entry.y, entry.color, entry.alpha].map(four));
const ringsOf = (picture) => picture.strokes.map((ring) => [ring.x, ring.y, ring.w, ring.h, ring.color, ring.alpha, ring.width].map(four));
// The lesson, and six other runs: every passage retrieved, so that every wrong answer is the generator's and no failure is the retriever's; no passage
// retrieved, so that no frame stands, a row that held its passage has two chunks, and there is no estimate for a perfect retriever; the grades turned so
// that an answer is right only where its passage was not retrieved, so that a perfect retriever would reach less than today; the first seven questions;
// the first two; and the right answers alone, so that no answer is wrong.
const otherRun = (log) => { const given = { log }, traced = buildTrace(given), line = buildTimeline(traced); return { trace: traced, line, of: (seconds) => sceneAt(line, traced, given, seconds) }; };
const LESSON = { trace, line: timeline, of: scene };
const RUNS = {
  'every passage retrieved': otherRun(data.log.map(([name, gold, candidates, retrieved, graded]) => [name, gold, [gold, ...candidates.filter((chunk) => chunk !== gold)].slice(0, 6), [gold, ...retrieved.filter((chunk) => chunk !== gold)].slice(0, 3), graded])),
  'no passage retrieved': otherRun(data.log.map(([name, gold, candidates, retrieved, graded]) => [name, gold, candidates.filter((chunk) => chunk !== gold), retrieved.filter((chunk) => chunk !== gold), graded])),
  'right only without the passage': otherRun(data.log.map(([name, gold, candidates, retrieved]) => [name, gold, candidates, retrieved, !retrieved.includes(gold)])),
  'the first seven questions': otherRun(data.log.slice(0, 7)),
  'the first two questions': otherRun(data.log.slice(0, 2)),
  'the right answers alone': otherRun(data.log.filter((record) => record[4])),
};

test('in motion the questions rise in one after another as they fade in, and red rings close on the five wrong grades as they turn red', () => {
  const half = moving(when('start', 0.5));
  assert.deepEqual([sayAt(half, 'q1'), sayAt(half, 'q2'), sayAt(half, 'q3'), sayAt(half, 'question'), sayAt(half, 'graded'), ringsOf(moving(when('shipped', 0.3))), ringsOf(moving(when('shipped', 0.55))), ringsOf(moving(when('shipped', 0.95))), ringsOf(moving(when('shipped', 1.2)))],
    [[[28, 100, DIM, 0.5]], [[28, 125.9375, DIM, 0.125]], [], [[28, 78, DIM, 0.5]], [[326, 78, DIM, 0.5]], [], [104, 148, 170, 258, 302].map((y) => [320, y, 44, 21, RED, 1, 1.5]), [107, 151, 173, 261, 305].map((y) => [323, y, 38, 15, RED, 0.5, 1.5]), []]);
});

test('in motion the three chunks of a row of the log are laid from the left as its words rise in, and the frames close in on the passage', () => {
  const laying = moving(when('look', 0.5)), framed = moving(when('look', 3.05));
  assert.deepEqual([chunkBoxes(laying).filter((box) => box[1] === 86), sayAt(laying, 'c4'), sayAt(laying, 'c9'), sayAt(laying, 'c2'), sayAt(laying, 'answer in'), frames(framed).map((box) => box.map(four)), sayAt(framed, 'the passage was retrieved for 7 of 12'), frames(moving(when('look', 3.2))).map((box) => box.slice(2, 4))],
    [[[176, 86, 40, 13], [222, 86, 20, 13]], [[96, 100, DIM, 0.5], [180, 96, DIM, 1]], [[226, 100, DIM, 0.5]], [], [[96, 78, DIM, 0.5]], [[173, 83], [219, 127], [173, 149], [173, 193], [219, 237], [173, 281], [219, 325]].map(([x, y]) => [x, y, 46, 19, INK, 1.5]),
      [[600, 103.136, INK, 0.3]], Array.from({ length: 7 }, () => [40, 13])]);
});

test('in motion the stage of each wrong answer rises in, one after another, and a green ring closes on its three chunks once it has come', () => {
  const first = moving(when('split', 0.6)), ringed = moving(when('split', 0.95));
  assert.deepEqual([sayAt(first, 'retriever'), sayAt(first, 'stage'), sayAt(first, 'generator'), ringsOf(first), ringsOf(ringed), sayAt(ringed, 'generator'), ringsOf(moving(when('split', 1.35)))],
    [[[386, 122, GREEN, 0.5]], [[386, 78, GREEN, 0.5]], [], [], [[170, 102, 144, 25, GREEN, 1, 1.5]], [[386, 168.3125, GREEN, 0.375]], [[173, 105, 138, 19, GREEN, 0.5, 1.5], [170, 146, 144, 25, GREEN, 1, 1.5]]]);
});

test('in motion the counts rise in, the bars grow eased, and green rings close on the bar of a perfect generator as its points come and on the bar of a perfect retriever as the result of the rule comes', () => {
  const counted = moving(when('table', 0.7)), growing = moving(when('ceilings', 0.75)), points_ = moving(when('ceilings', 2.35)), ruled = moving(when('ceilings', 3.15));
  assert.deepEqual([sayAt(counted, 'with the passage: 6 of 7 right'), sayAt(counted, 'without it: 1 of 5 right'), bars(growing), sayAt(growing, 'today: 58%'), ringsOf(growing), ringsOf(points_), sayAt(points_, '+8 points'), ringsOf(ruled),
    sayAt(ruled, 'the rule: 4 of 5 wrong answers had no passage; a perfect retriever gains about 27 points, a perfect generator at most 8')],
    [[[600, 122, DIM, 0.5]], [[600, 144, DIM, 0.5]], [[600, 190, 8.75, 8, DIM], [600, 238, 8.75, 8, DIM], [740, 238, 1.25, 8, GREEN], [600, 286, 8.75, 8, DIM], [740, 286, 4.107, 8, GREEN]], [[600, 191.5, DIM, 0.25]], [], [[595, 233, 170.0001, 18, GREEN, 1, 1.5]], [[766.0001, 253.136, GREEN, 0.3]],
      [[595, 281, 215.7143, 18, GREEN, 1, 1.5]], [[28, 411.136, GREEN, 0.3]]]);
});

test('in motion the step of the practice variation that lost the passage rises in, one failure of the retriever after another', () => {
  const first = moving(when('practice', 0.6)), second = moving(when('practice', 0.95));
  assert.deepEqual([sayAt(first, 'lost at the cut'), sayAt(first, 'practice: the step'), sayAt(first, 'never a candidate'), sayAt(second, 'lost at the cut'), sayAt(second, 'never a candidate')],
    [[[466, 122, AMBER, 0.5]], [[466, 78, AMBER, 0.5], [697, 451, DIM, 1]], [], [[466, 118, AMBER, 1]], [[466, 188, AMBER, 0.5]]]);
});

test('in motion every text, box, frame, and ring is where it is worked out here, every 0.02 s of the lesson and every 0.05 s of six other runs', () => {
  assert.deepEqual(Object.values(RUNS).map((c) => [c.trace.total, c.trace.right, c.trace.failed, c.trace.ceilings]),
    [[12, 7, { retriever: 0, generator: 5 }, { now: 0.583333, retriever: 0.583333, generator: 1 }], [12, 7, { retriever: 5, generator: 0 }, { now: 0.583333, retriever: null, generator: 0.583333 }], [12, 5, { retriever: 0, generator: 7 }, { now: 0.416667, retriever: 0, generator: 1 }],
      [7, 4, { retriever: 2, generator: 1 }, { now: 0.571429, retriever: 0.75, generator: 0.714286 }], [2, 1, { retriever: 1, generator: 0 }, { now: 0.5, retriever: 1, generator: 0.5 }], [7, 7, { retriever: 0, generator: 0 }, { now: 1, retriever: 1, generator: 1 }]]);
  let samples = 0, ringed = 0, laying = 0;
  for (const [name, c, every] of [['the lesson', LESSON, 0.02], ...Object.entries(RUNS).map(([name_, run]) => [name_, run, 0.05])]) {
    for (let i = 0; i * every <= c.line.duration + 1e-9; i += 1) {
      const t = Math.min(i * every, c.line.duration), wanted = inMotion(c, t);
      assert.deepEqual(seen(c, t), wanted, `${name} at ${t}`);
      samples += 1;
      ringed += wanted[3].length > 0 ? 1 : 0;
      laying += wanted[1].some((rect) => rect[4] === TRACK && rect[2] < 40) ? 1 : 0;
    }
  }
  assert.deepEqual([samples, ringed > 300, laying > 200], [1521 + 6 * 609, true, true], `${samples} moments, ${ringed} with a ring and ${laying} with a row of the log being laid`);
});

test('a perfect retriever estimated under today has its note and its points written in dim ink, the points as how far under today it is, and no ring on its bar', () => {
  const c = RUNS['right only without the passage'], end = drawn(999, c.of), ceilings = c.line.beats.find((beat) => beat.kind === 'ceilings');
  const panelOf = (picture) => picture.written.filter((entry) => entry.x >= 600 && entry.y > 160 && entry.y < 300).map((entry) => [entry.text, four(entry.x), entry.y, entry.color]);
  assert.deepEqual([ceilings.caption, panelOf(end), end.written.find((entry) => entry.y === 404).text,
    [2.4, 3.0, 3.15, 3.3, 3.6, 4.0].map((s) => ringsOf(moving(ceilings.start + s, c.of)).filter((ring) => ring[1] > 260).length)],
    ['So a perfect generator could reach 100% at most, 58 points more. A perfect retriever could reach about 0%, 42 points less, if the generator does as well with the passages that it does not get today.',
      [['today: 42%', 600, 184, DIM], ['a perfect generator: at most 100%', 600, 232, GREEN], ['+58 points', 846, 246, GREEN], ['a perfect retriever: about 0%', 600, 280, DIM], ['-42 points', 706.0001, 294, DIM]],
      'the rule: 0 of 7 wrong answers had no passage; a perfect retriever about 42 points lower, a perfect generator at most 58', [0, 0, 0, 0, 0, 0]]);
  assert.ok(ringsOf(moving(ceilings.start + 2.4, c.of)).length === 1 && ringsOf(moving(when('ceilings', 3.15))).some((ring) => ring[1] > 260), 'the bar of the generator is still ringed, and in the lesson so is that of the retriever');
});

test('every step starts and ends on the picture at rest, for the lesson and for the other runs; and at rest every text stands in its place, every box is whole, and no ring is drawn', () => {
  for (const c of [LESSON, ...Object.values(RUNS)]) {
    for (const t of [...c.line.beats.flatMap((beat) => [beat.start, beat.start + beat.duration - 0.001]), c.line.duration]) {
      const now = moving(t, c.of), still = drawn(t, c.of);
      assert.deepEqual([now.written, now.rects, now.boxes, now.strokes], [still.written, still.rects, still.boxes, []], `at ${t}`);
    }
  }
  const places = new Set([30, 50, 74, ...ROWS_OF.map((row, place) => rowY(place)), 232, 246, 280, 386, 404, 422, 451]);
  for (let i = 0; i * 0.05 <= timeline.duration; i += 1) {
    const still = drawn(i * 0.05);
    assert.deepEqual([still.calls.has('rect'), still.written.every((entry) => places.has(entry.y)), chunkBoxes(still).every(([, , w, h]) => w === 40 && h === 13), frames(still).every(([, , w, h]) => w === 40 && h === 13)], [false, true, true, true], `at ${i * 0.05}`);
  }
  const rows = drawn(when('start', 0.5)), log = drawn(when('look', 0.5));
  assert.deepEqual([sayAt(rows, 'q1'), sayAt(rows, 'q2'), sayAt(rows, 'question'), chunkBoxes(log).filter((box) => box[1] === 86), sayAt(log, 'c2'), frames(drawn(when('look', 3.05))), sayAt(drawn(when('split', 0.6)), 'retriever'), bars(drawn(when('ceilings', 0.75))).map((bar) => bar[2]),
    sayAt(drawn(when('practice', 0.6)), 'lost at the cut')],
    [[[28, 96, DIM, 1]], [[28, 118, DIM, 1]], [[28, 74, DIM, 1]], [[176, 86, 40, 13], [222, 86, 40, 13], [268, 86, 40, 13]], [[272, 96, DIM, 1]], [[176, 86], [222, 130], [176, 152], [176, 196], [222, 240], [176, 284], [222, 328]].map(([x, y]) => [x, y, 40, 13, INK, 1.5]),
      [[386, 118, GREEN, 1]], [35, 35, 5, 35, 16.429], [[466, 118, AMBER, 1]]], 'at rest a question, a row of the log, a frame, a stage, and a step stand whole as they come, and the bars grow at an even pace');
});
