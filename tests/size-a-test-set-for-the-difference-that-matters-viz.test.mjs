// The lesson animation must replay the real functions: its trace is compared
// with the fixture the Python suite derives from solution.py,
// practice_answer.py, and starter.py, its timeline must be a reading pace,
// and its scenes must stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, tally, interval, asShipped, verdict, needed, visible, neededApart, points, whole, percent, several, lead, pilotX, pilotY, scaleX, chartX, chartY,
  NEW, OLD, UNSURE, X_NOTE, PILOT, X_PILOT_NOTE, SCALE, TICKS, ROW_FIRST, ROW_SECOND, AXIS, CHART, X_CHART_TITLE, W, H } from '../scenarios/size-a-test-set-for-the-difference-that-matters/visuals/comparisonSizeModel.js';

const at = (relative) => new URL(`../scenarios/size-a-test-set-for-the-difference-that-matters/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(at('comparison.json'), 'utf8'));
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
const FAR = 2.8;
// The range another way: one number for every question, 1 where only the new prompt was right, -1 where only the
// old one was, and 0 where the two agree; their mean, and 1.96 times its standard error.
function rangeAnother(won, lost, questions) {
  const each = [...Array(won).fill(1), ...Array(lost).fill(-1), ...Array(questions - won - lost).fill(0)];
  const mean = each.reduce((sum, value) => sum + value, 0) / questions;
  const error = Math.sqrt(each.reduce((sum, value) => sum + (value - mean) ** 2, 0) / questions) / Math.sqrt(questions);
  return [mean, mean - 1.96 * error, mean + 1.96 * error];
}
// The trace keeps six decimals of a range, and the picture is drawn from the trace.
const kept = (values) => values.map((value) => Math.round(value * 1e6) / 1e6);
// The smallest number of questions that puts a difference so many standard errors from zero, found by trying.
function smallest(spread, difference, far) {
  const reach = (questions) => Math.abs(difference) / Math.sqrt(spread / questions);
  let high = 1;
  while (reach(high) < far) high *= 2;
  let low = Math.floor(high / 2);
  while (high - low > 1) { const middle = Math.floor((low + high) / 2); if (reach(middle) < far) low = middle; else high = middle; }
  return high;
}
function seeded(seed) {
  let state = seed;
  return () => { state = (state * 1103515245 + 12345) % 2147483648; return (Math.floor(state / 65536) % 10000 + 0.5) / 10000; };
}
// A context that writes down what is drawn: texts, filled boxes, filled circles, and lines with every place on them.
function recorder() {
  const calls = new Set();
  const written = [], rects = [], discs = [], lines = [];
  const state = { globalAlpha: 1 };
  let places = [], arcs = [];
  const ctx = new Proxy({}, {
    get: (target, name) => (name === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(name));
      if (name === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle, alpha: state.globalAlpha, align: state.textAlign });
      if (name === 'fillRect' && state.fillStyle !== BG) rects.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.fillStyle });
      if (name === 'beginPath') { places = []; arcs = []; }
      if (name === 'moveTo' || name === 'lineTo') places.push([args[0], args[1]]);
      if (name === 'arc') arcs.push({ x: args[0], y: args[1], r: args[2] });
      if (name === 'fill') for (const arc of arcs) discs.push({ ...arc, color: state.fillStyle });
      if (name === 'stroke' && places.length > 1) lines.push({ from: places[0], to: places[places.length - 1], places: [...places], color: state.strokeStyle, width: state.lineWidth });
      return undefined;
    }),
    set: (target, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written, rects, discs, lines };
}
const drawn = (seconds, of = scene) => { const out = recorder(); drawScene(out.ctx, of(seconds)); return out; };
// Places in the picture, worked out here. The scale of the ranges runs from 56 to 396 for -8 to 8 points. The chart
// runs from 500 to 850 for 0 to 3,200 questions, and from 320 up to 84 for 0 to 10 points.
const onScale = (value) => 56 + (value + 0.08) / 0.16 * 340;
const inChart = (questions, value) => [500 + questions / 3200 * 350, 320 - value / 0.10 * 236];
const squares = (picture) => picture.rects.filter((rect) => rect.w === 13 && rect.h === 13).map((rect) => [rect.x, rect.y, rect.color]);
const dashes = (picture) => picture.rects.filter((rect) => rect.w === 4 && rect.h === 1).map((rect) => [rect.x, fine(rect.y), rect.color]);
const texts = (picture, test_) => picture.written.filter(test_).map((entry) => [entry.text, fine(entry.x), fine(entry.y), entry.color, entry.align]);
const left = (entry) => entry.x < 460 && entry.y > 60 && entry.y < 376;
const right = (entry) => entry.x >= 460 && entry.y > 60 && entry.y < 376;
const results = (picture) => picture.written.filter((entry) => entry.y > 376 && entry.y < 430);
// The lines of one row of the scale: the short line at zero, and the range with its two ends.
const rowLines = (picture, y) => picture.lines.filter((line) => line.from[0] < 460 && Math.abs((line.from[1] + line.to[1]) / 2 - y) < 1).map((line) => [line.from.map(fine), line.to.map(fine), line.color, line.width]);
const rowDots = (picture) => picture.discs.filter((disc) => disc.x < 460 && disc.y < 376).map((disc) => [fine(disc.x), disc.y, disc.r, disc.color]);
const marks = (picture) => picture.discs.filter((disc) => disc.x >= 460 && disc.y < 376).map((disc) => [fine(disc.x), fine(disc.y), disc.r, disc.color]);
const curves = (picture, color) => picture.lines.filter((line) => line.color === color && line.width === 1.5 && line.from[0] >= 460 && line.from[1] < 376).map((line) => line.places.map(([x, y]) => [fine(x), fine(y)]));
const drops = (picture) => picture.lines.filter((line) => line.width === 1 && line.from[0] > 500 && line.from[0] === line.to[0] && line.from[1] < 376).map((line) => [line.from.map(fine), line.to.map(fine), line.color]);
const other = (changes) => { const given = { ...data, ...changes }; const traced = buildTrace(given); const line = buildTimeline(traced); return { given, traced, line, words: line.beats.map((beat) => beat.caption).join(' '), of: (seconds) => sceneAt(line, traced, given, seconds) }; };

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual([{ ...trace.pilot, marks: trace.pilot.marks.length }, trace.needed, trace.comparisons, trace.curve[0], trace.curve[trace.curve.length - 1], trace.curve.length, trace.practice.each, trace.practice.curve[0], trace.practice.curve.slice(-2), trace.practice.curve.length],
    [{ marks: 40, won: 5, lost: 3, questions: 40, disagree: 0.2 }, 1735,
      [{ name: 'shipped', won: 21, lost: 18, questions: 200, difference: 0.015, low: -0.046166, high: 0.076166, visible: 0.086858, asShipped: NEW, verdict: UNSURE },
        { name: 'run again', won: 207, lost: 151, questions: 1735, difference: 0.032277, low: 0.010956, high: 0.053597, visible: 0.029995, asShipped: NEW, verdict: NEW }],
      [200, 0.086858], [3200, 0.022109], 31, 2623, [197, 0.1], [[2623, 0.03], [3139, 0.0275]], 30]);
  // On seeded numbers: the count of the marks, the range, the verdicts, and both numbers of questions are those of
  // a version worked out another way; needed and visible undo each other.
  const next = seeded(1217);
  for (let round = 0; round < 120; round += 1) {
    const questions = 1 + Math.floor(next() * 400);
    const won = Math.floor(next() * (questions + 1));
    const lost = Math.floor(next() * (questions - won + 1));
    const mine = interval(won, lost, questions);
    const [mean, low, high] = rangeAnother(won, lost, questions);
    assert.ok(Math.abs(mine.difference - mean) < 1e-9 && Math.abs(mine.low - low) < 1e-9 && Math.abs(mine.high - high) < 1e-9, `the range, round ${round}`);
    if (Math.min(Math.abs(low), Math.abs(high)) > 1e-9) assert.equal(verdict(won, lost, questions), low > 0 ? NEW : (high < 0 ? OLD : UNSURE), `the verdict, round ${round}`);
    assert.equal(asShipped(won, lost), won > lost ? NEW : (won < lost ? OLD : 'a tie'));
    const some = Array.from({ length: Math.floor(next() * 50) }, () => ['11', '00', '01', '10'][Math.floor(next() * 4)]);
    assert.deepEqual(tally(some), { won: some.filter((pair) => pair === '01').length, lost: some.filter((pair) => pair === '10').length, questions: some.length }, `the count, round ${round}`);
    const disagree = Math.round((0.02 + 0.48 * next()) * 1000) / 1000;
    const difference = Math.round((0.005 + (disagree - 0.005) * next()) * 1000) / 1000;
    const size = needed(disagree, difference, FAR);
    assert.equal(size, smallest(disagree - difference ** 2, difference, FAR), `needed, round ${round}: ${disagree} and ${difference}`);
    assert.ok(visible(disagree, size, FAR) <= difference && difference < visible(disagree, size - 1, FAR), `with one question fewer the difference cannot be shown, round ${round}`);
    const shareOld = Math.round((0.05 + 0.9 * next()) * 1000) / 1000, shareNew = Math.round((0.05 + 0.9 * next()) * 1000) / 1000;
    if (Math.abs(shareNew - shareOld) > 0.004) assert.equal(neededApart(shareOld, shareNew, FAR), smallest(shareOld * (1 - shareOld) + shareNew * (1 - shareNew), shareNew - shareOld, FAR), `needed apart, round ${round}`);
  }
  assert.deepEqual([tally(data.pilot), needed(0.2, 0.03, FAR), needed(0.2, 0.05, FAR), needed(0.2, 0.01, FAR), needed(0.2, -0.03, FAR), fine(100 * visible(0.2, 200, FAR)), fine(100 * visible(0.2, 1735, FAR)), neededApart(0.45, 0.55, FAR), neededApart(0.8, 0.83, FAR), neededApart(0.83, 0.8, FAR), neededApart(0.8, 0.8, FAR),
    verdict(21, 18, 200), verdict(26, 14, 200), verdict(27, 13, 200), verdict(13, 27, 200), verdict(0, 0, 50), asShipped(21, 18), asShipped(18, 21), asShipped(7, 7), interval(0, 0, 50), interval(10, 0, 10)],
    [{ won: 5, lost: 3, questions: 40 }, 1735, 620, 15673, 1735, 8.686, 2.999, 389, 2623, 2623, null, UNSURE, UNSURE, NEW, OLD, UNSURE, NEW, OLD, 'a tie', { difference: 0, low: 0, high: 0 }, { difference: 1, low: 1, high: 1 }]);
  assert.deepEqual([points(0.015), points(-0.046166), points(0.029995), whole(200), whole(1735), whole(15673), whole(1234567), percent(0.2), percent(0.03), several(1, 'question', 'questions'), several(1735, 'question', 'questions'),
    lead({ won: 21, lost: 18 }), lead({ won: 18, lost: 21 }), lead({ won: 7, lost: 7 })],
    ['1.5', '-4.6', '3.0', '200', '1,735', '15,673', '1,234,567', '20', '3', '1 question', '1,735 questions', 'the new prompt is ahead by 3', 'the old prompt is ahead by 3', 'the two prompts are level']);
  // Other numbers, on which the words fall another way: the old prompt ahead, a tie, a first comparison that is
  // clear of zero, a second one that still cannot tell or names the old prompt, another pilot, another difference
  // that matters, and a practice variation with two equal shares.
  const behind = other({ comparisons: [['shipped', 18, 21, 200], data.comparisons[1]] });
  const level = other({ comparisons: [['shipped', 20, 20, 200], data.comparisons[1]] });
  const clear = other({ comparisons: [['shipped', 60, 20, 200], data.comparisons[1]] });
  const still = other({ comparisons: [data.comparisons[0], ['run again', 190, 165, 1735]] });
  const worse = other({ comparisons: [data.comparisons[0], ['run again', 151, 207, 1735]] });
  const agreeing = other({ pilot: data.pilot.map((pair, place) => (place > 17 && (pair === '01' || pair === '10') ? '11' : pair)) });
  const larger = other({ matters: 0.05 });
  const equal = other({ practice: { ...data.practice, shareNew: 0.8 } });
  assert.deepEqual([behind.words.includes('on 200 questions the old prompt is ahead by 3, 1.5 points. As shipped, whoever is ahead is the better prompt: the old prompt is better.'), behind.words.includes('from -7.6 to 4.6 points. That range holds zero'), behind.traced.comparisons[0].asShipped, behind.traced.comparisons[0].verdict,
    results(drawn(999, behind.of))[0].text, texts(drawn(999, behind.of), (entry) => entry.y === 192)[0][0]],
    [true, true, OLD, UNSURE, 'as shipped: the old prompt is better, for a lead of 3 on 200 questions, which can show 8.7 points or more', 'shipped: 200 questions, the old prompt is ahead by 3'], 'the old prompt ahead');
  assert.deepEqual([level.words.includes('on 200 questions the two prompts are level. As shipped, whoever is ahead is the better prompt: a tie.'), results(drawn(999, level.of))[0].text], [true, 'as shipped: a tie, for a lead of 0 on 200 questions, which can show 8.7 points or more'], 'a tie');
  assert.deepEqual([clear.words.includes('That range is clear of zero, so with the rule too the new prompt is better.'), clear.traced.comparisons[0].verdict, texts(drawn(999, clear.of), (entry) => entry.y === 244)[0][0], rowLines(drawn(999, clear.of), 206)[1][1][0]], [true, NEW, 'with the rule: the new prompt is better', 396],
    'a first comparison that is clear of zero; a range that leaves the scale is cut off at its end');
  assert.deepEqual([still.words.includes('the new prompt is ahead by 25: 1.4 points, and the range runs from -0.7 to 3.6. It still holds zero: cannot tell.'), results(drawn(999, still.of))[1].text, texts(drawn(999, still.of), (entry) => entry.y === 306)[0][0]],
    [true, 'with the rule: 1,735 questions for 3 points; on 1,735 the range is -0.7 to 3.6: cannot tell', 'with the rule: cannot tell'], 'a second comparison that still cannot tell');
  assert.deepEqual([worse.words.includes('the old prompt is ahead by 56: -3.2 points, and the range runs from -5.4 to -1.1. It is clear of zero: the old prompt is better.'), worse.traced.comparisons[1].asShipped], [true, OLD], 'a second comparison that names the old prompt');
  assert.deepEqual([agreeing.traced.pilot.won + agreeing.traced.pilot.lost, agreeing.traced.needed, agreeing.words.includes('On 4 of them only one of the two was right, so the prompts disagree on 10 percent of the questions.'), agreeing.words.includes('that takes 864 questions.'),
    squares(drawn(999, agreeing.of)).filter((square) => square[2] === INK).length, results(drawn(999, agreeing.of))[1].text.startsWith('with the rule: 864 questions for 3 points;'), fine(100 * agreeing.traced.comparisons[0].visible)],
    [4, 864, true, true, 4, true, 6.142], 'prompts that agree more need fewer questions');
  assert.deepEqual([larger.traced.needed, larger.words.includes('before anything is compared: 5 points.'), larger.words.includes('that takes 620 questions.'), texts(drawn(999, larger.of), (entry) => entry.color === INK && entry.x === 508)[0], marks(drawn(999, larger.of))[1].slice(0, 2), drops(drawn(999, larger.of))[0][2], texts(drawn(999, larger.of), (entry) => right(entry) && entry.color === GREEN)[0][0]],
    [620, true, true, ['what matters: 5 points', 508, fine(inChart(0, 0.05)[1] + 16), INK, 'left'], inChart(620, 0.05).map(fine), GREEN, '620'], 'a larger difference that matters');
  assert.deepEqual([equal.traced.practice.each, equal.words.includes('80 and 80 percent right, have no difference to see.'), marks(drawn(999, equal.of)).filter((mark) => mark[3] === AMBER).length, results(drawn(999, equal.of))[2].text], [null, true, 0, 'practice: two prompts with the same share have no difference to see'],
    'two equal shares have no number of questions');
  for (const some of [behind, level, clear, still, worse, agreeing, larger, equal]) {
    assert.ok(!/undefined|NaN/.test(some.words) && (some === equal || !/null/.test(some.words)), some.words);
    for (let t = 0; t <= some.line.duration; t += 1.7) assert.ok(drawn(t, some.of).written.every((entry) => !/undefined|null|NaN/.test(entry.text)));
  }
  assert.deepEqual([data.matters, data.far, data.pilot.length, data.comparisons, data.sizes.length, data.practice.shareOld, data.practice.shareNew, data.practice.differences.length], [0.03, 2.8, 40, [['shipped', 21, 18, 200], ['run again', 207, 151, 1735]], 31, 0.8, 0.83, 30], 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['start', 'shipped', 'range', 'curve', 'rule', 'again', 'practice']);
});

test('captions state the measured results, in the numbers the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['The pilot: 40 questions, each answered by both prompts. On 8 of them only one of the two was right, so the prompts disagree on 20 percent of the questions.',
    'on 200 questions the new prompt is ahead by 3, 1.5 points. As shipped, whoever is ahead is the better prompt: the new prompt is better.', 'from -4.6 to 7.6 points. That range holds zero, so with the rule this comparison cannot tell.',
    '8.7 points with 200 questions, falling to 2.2 with 3,200. The comparison that shipped, with 200 questions, could show 8.7 points or more.', 'before anything is compared: 3 points. Where the prompts disagree on 20 percent of the questions, that takes 1,735 questions.',
    'Run again on 1,735 questions, the new prompt is ahead by 56: 3.2 points, and the range runs from 1.1 to 5.4. It is clear of zero: the new prompt is better.', '80 and 83 percent right, need 2,623 questions each.']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ['the pilot: 40 questions, and the two prompts disagree on 8 of them: 20 percent', 'to see a difference of 3 points there, a comparison needs 1,735 questions',
    'shipped: 200 questions, the new prompt ahead by 3: 1.5 points, could well be -4.6 to 7.6', '  200 questions can show 8.7 points or more', '  as shipped: the new prompt is better\n  with the rule: cannot tell',
    'run again: 1,735 questions, the new prompt ahead by 56: 3.2 points, could well be 1.1 to 5.4', '  1,735 questions can show 3.0 points or more', '  with the rule: the new prompt is better\nOK']) assert.ok(output.includes(printed), printed);
  for (const printed of ['two prompts on different questions, 80 and 83 percent right: 2,623 questions for each', 'on the same questions, where they disagree on 20 percent: 1,735 questions for both']) assert.ok(practiceOutput.includes(printed), printed);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('the pilot is a square for every question, bright where only one of the two prompts was right', () => {
  const start = drawn(endOf('start'));
  assert.deepEqual([squares(start), texts(start, left)],
    [data.pilot.map((pair, place) => [36 + (place % 10) * 16, 84 + Math.floor(place / 10) * 16, pair === '01' || pair === '10' ? INK : TRACK]),
      [['the pilot: 40 questions, each answered by both prompts', 36, 76, DIM, 'left'], ['the prompts disagree on 8 of 40:', 212, 104, INK, 'left'], ['20 percent', 212, 120, INK, 'left']]], 'forty squares in four rows of ten, eight of them bright');
  assert.deepEqual([squares(start).filter((square) => square[2] === INK).length, data.pilot.filter((pair) => pair[0] !== pair[1]).length, start.lines.filter((line) => line.from[1] < 430).length, start.discs.filter((disc) => disc.y < 430).length, texts(start, right).length, results(start).length], [8, 8, 0, 0, 0, 0],
    'a bright square for each question on which the marks of the two prompts differ, and nothing else yet');
  const local = 0.4 + 0.78;
  const half = drawn(local);
  assert.deepEqual([scene(local).squares, squares(half).length, squares(half), texts(half, left).length, scene(0.2).squares, squares(drawn(0.2)).length, drawn(0.2).written.filter((entry) => entry.y > 60 && entry.y < 430).length], [20, 20, squares(start).slice(0, 20), 1, 0, 0, 0],
    'the squares come one after another, in the order of the questions, and the count waits for the last one');
  assert.deepEqual([PILOT, X_PILOT_NOTE, pilotX(0), pilotY(0), pilotX(39), pilotY(39), pilotX(10), pilotY(10), X_PILOT_NOTE > pilotX(9) + PILOT.cell], [{ left: 36, top: 84, cell: 13, step: 16, columns: 10 }, 212, 36, 84, 180, 132, 36, 100, true]);
});

test('a comparison is a dot at its difference, and its range grows from the dot to both of its ends', () => {
  const shipped = drawn(endOf('shipped'));
  assert.deepEqual([texts(shipped, (entry) => left(entry) && entry.y > 160), rowLines(shipped, 206), rowDots(shipped), shipped.lines.filter((line) => line.color === TRACK).map((line) => [line.from, line.to, line.width])],
    [[['the difference between the two prompts, in points', 36, 172, DIM, 'left'], ...[-8, -4, 0, 4, 8].map((tick) => [String(tick), fine(onScale(tick / 100)), 336, DIM, 'center']), ['shipped: 200 questions, the new prompt is ahead by 3', 36, 192, INK, 'left'], ['as shipped: the new prompt is better', 36, 228, RED, 'left']],
      [[[226, 194], [226, 218], DIM, 1]], [[fine(onScale(3 / 200)), 206, 4, INK]], [[[56, 320], [396, 320], 1]]], 'a dot at 1.5 points, a short line at zero, and what shipped says in red; no range yet');
  assert.deepEqual([fine(onScale(0)), fine(onScale(-0.08)), fine(onScale(0.08)), fine(onScale(3 / 200))], [226, 56, 396, 257.875]);
  const [mean, low, high] = kept(rangeAnother(21, 18, 200));
  const range = drawn(endOf('range'));
  assert.deepEqual([rowLines(range, 206), rowDots(range), texts(range, (entry) => left(entry) && entry.y > 200 && entry.y < 260)],
    [[[[226, 194], [226, 218], DIM, 1], [[fine(onScale(low)), 206], [fine(onScale(high)), 206], INK, 1.5], [[fine(onScale(low)), 201], [fine(onScale(low)), 211], INK, 1.5], [[fine(onScale(high)), 201], [fine(onScale(high)), 211], INK, 1.5]], [[fine(onScale(mean)), 206, 4, INK]],
      [['as shipped: the new prompt is better', 36, 228, RED, 'left'], ['with the rule: cannot tell', 36, 244, GREEN, 'left']]], 'the range with its two ends, and under it the verdict of the rule in green');
  assert.ok(onScale(low) < 226 && onScale(high) > 226 && low === -0.046166 && high === 0.076166, 'the range of the comparison that shipped reaches across zero');
  const moment = beatOf('range').start + 0.4 + 0.63;
  const grown = scene(moment).shippedRange;
  const growing = rowLines(drawn(moment), 206)[1];
  assert.ok(grown > 0.3 && grown < 0.7 && Math.abs(growing[0][0] - (onScale(mean) + (onScale(low) - onScale(mean)) * grown)) < 0.002 && Math.abs(growing[1][0] - (onScale(mean) + (onScale(high) - onScale(mean)) * grown)) < 0.002, 'on the way, both ends are the same part of their way from the dot');
  assert.deepEqual([texts(drawn(moment), (entry) => entry.color === GREEN && entry.y < 376).length, rowLines(drawn(endOf('rule')), 284).length, rowDots(drawn(endOf('rule'))).length], [0, 0, 1], 'the rule speaks once the range stands, and the second comparison waits for its step');
  const again = drawn(endOf('again'));
  const [mean2, low2, high2] = kept(rangeAnother(207, 151, 1735));
  assert.deepEqual([rowLines(again, 284), rowDots(again), texts(again, (entry) => left(entry) && entry.y > 260 && entry.y < 330)],
    [[[[226, 272], [226, 296], DIM, 1], [[fine(onScale(low2)), 284], [fine(onScale(high2)), 284], INK, 1.5], [[fine(onScale(low2)), 279], [fine(onScale(low2)), 289], INK, 1.5], [[fine(onScale(high2)), 279], [fine(onScale(high2)), 289], INK, 1.5]],
      [[fine(onScale(mean)), 206, 4, INK], [fine(onScale(mean2)), 284, 4, INK]], [['run again: 1,735 questions, the new prompt is ahead by 56', 36, 270, INK, 'left'], ['with the rule: the new prompt is better', 36, 306, GREEN, 'left']]], 'the second range lies to the right of zero');
  assert.ok(onScale(low2) > 226 && high2 - low2 < (high - low) / 2.8, 'with 1,735 questions the range is clear of zero, and under half as wide');
  const half = beatOf('again').start + 1.0 + 0.6;
  assert.ok(scene(half).againRange > 0.3 && scene(half).againRange < 0.7 && Math.abs(rowLines(drawn(half), 284)[1][1][0] - (onScale(mean2) + (onScale(high2) - onScale(mean2)) * scene(half).againRange)) < 0.002, 'the second range grows too');
  assert.deepEqual([SCALE, TICKS, ROW_FIRST, ROW_SECOND, AXIS, scaleX(0), scaleX(0.5), scaleX(-0.5), fine(scaleX(0.015))], [{ left: 56, right: 396, most: 0.08 }, [-0.08, -0.04, 0, 0.04, 0.08], 206, 284, 320, 226, 396, 56, 257.875]);
});

test('the chart gives the smallest difference that each number of questions can show, with a line at the difference that matters', () => {
  const curve = drawn(endOf('curve'));
  assert.deepEqual([texts(curve, right), curve.lines.filter((line) => line.color === TRACK && line.from[0] >= 460).map((line) => [line.from, line.to, line.width]), curves(curve, INK), marks(curve), drops(curve), dashes(curve), results(curve).map((entry) => [entry.text, entry.color])],
    [[['the smallest difference a comparison can show, in points', 470, 76, DIM, 'left'], ['0', 492, 324, DIM, 'right'], ['5', 492, 206, DIM, 'right'], ['10', 492, 88, DIM, 'right'], ...[0, 800, 1600, 2400, 3200].map((count) => [whole(count), fine(inChart(count, 0)[0]), 336, DIM, 'center']),
      ['questions', 675, 352, DIM, 'center'], ['200 questions: 8.7 points', fine(inChart(200, 0)[0] + 18), fine(inChart(0, kept([Math.sqrt(FAR * FAR * 0.2 / (200 + FAR * FAR))])[0])[1] - 3), RED, 'left']],
    [[[500, 84], [500, 320], 1], [[500, 320], [850, 320], 1]], [data.sizes.map((size) => inChart(size, kept([Math.sqrt(FAR * FAR * 0.2 / (size + FAR * FAR))])[0]).map(fine))],
    [[...inChart(200, 0.086858).map(fine), 4, RED]], [], [], [['as shipped: the new prompt is better, for a lead of 3 on 200 questions, which can show 8.7 points or more', RED]]], 'the curve through 31 places, and a red mark where the comparison that shipped lies on it');
  assert.deepEqual([texts(drawn(endOf('range')), right).length, drawn(endOf('range')).lines.filter((line) => line.from[0] >= 460 && line.from[1] < 376).length], [0, 0], 'the chart waits for its own step');
  const places = curves(curve, INK)[0];
  assert.ok(places.every(([x, y], index) => index === 0 || (x > places[index - 1][0] && y > places[index - 1][1])) && places[0][1] < 120 && places[30][1] > 260, 'the curve falls from left to right: more questions show smaller differences');
  const local = beatOf('curve').start + 0.9 + 0.9;
  assert.deepEqual([curves(drawn(local), INK)[0].length, curves(drawn(local), INK)[0], Math.ceil(scene(local).curve * 31), marks(drawn(local)).length, curves(drawn(beatOf('curve').start + 0.5), INK).length], [16, places.slice(0, 16), 16, 0, 0], 'the curve is drawn from the left, and its mark waits for it');
  const rule = drawn(endOf('rule'));
  const meets = inChart(1735, 0.03).map(fine);
  assert.deepEqual([dashes(rule), texts(rule, (entry) => right(entry) && entry.color !== DIM && entry.color !== RED), marks(rule), drops(rule)],
    [Array.from({ length: 44 }, (_, index) => [500 + 8 * index, fine(meets[1] - 0.5), INK]), [['what matters: 3 points', 508, fine(meets[1] + 16), INK, 'left'], ['1,735', fine(meets[0] + 7), fine(meets[1] + 24), GREEN, 'left']],
      [[...inChart(200, 0.086858).map(fine), 4, RED], [...meets, 4, GREEN]], [[meets, [meets[0], 320], GREEN]]], 'a dotted line at 3 points, and a green mark with a line down to 1,735 questions');
  assert.ok(Math.abs(inChart(1735, Math.sqrt(FAR * FAR * 0.2 / (1735 + FAR * FAR)))[1] - meets[1]) < 0.02 && inChart(1734, Math.sqrt(FAR * FAR * 0.2 / (1734 + FAR * FAR)))[1] < inChart(0, 0.03)[1], 'the green mark lies on the curve: with 1,735 questions the curve is at 3 points, and with one fewer it is still above');
  const dotted = beatOf('rule').start + 0.4 + 0.4;
  assert.deepEqual([dashes(drawn(dotted)).length, Math.ceil(scene(dotted).target * 350 / 8), drawn(dotted).written.filter((entry) => entry.text.startsWith('what matters')).length, marks(drawn(dotted)).length], [22, 22, 0, 1], 'the dotted line is drawn from the left, and its words come when it is whole');
  const practice = drawn(endOf('practice'));
  const each = inChart(2623, 0.03).map(fine);
  assert.deepEqual([curves(practice, AMBER), marks(practice).slice(2), drops(practice).slice(1), texts(practice, (entry) => right(entry) && entry.color === AMBER), curves(drawn(endOf('again')), AMBER).length],
    [[expected.practice.curve.map(([questions, difference]) => inChart(questions, difference).map(fine))], [[...each, 4, AMBER]], [[each, [each[0], 320], AMBER]], [['2,623 each', fine(each[0] + 7), fine(each[1] - 8), AMBER, 'left']], 0],
    'the curve of the practice variation, and its mark at 3 points and 2,623 questions');
  const amber = curves(practice, AMBER)[0];
  assert.ok(amber.length === 30 && expected.practice.curve.every(([questions, difference]) => difference > Math.sqrt(FAR * FAR * 0.2 / (questions + FAR * FAR))) && each[0] > meets[0], 'the curve of the practice variation lies above the other at every place: different questions show less');
  const partly = beatOf('practice').start + 0.4 + 0.8;
  assert.deepEqual([curves(drawn(partly), AMBER)[0].length, marks(drawn(partly)).length], [15, 2], 'the second curve is drawn from the left too');
  assert.deepEqual([CHART, X_CHART_TITLE, chartX(0, 3200), chartX(3200, 3200), chartX(9999, 3200), chartY(0), chartY(0.10), chartY(0.5), inChart(1600, 0.05), [chartX(1600, 3200), chartY(0.05)]], [{ left: 500, right: 850, top: 84, bottom: 320, most: 0.10 }, 470, 500, 850, 850, 320, 84, 84, [675, 202], [675, 202]]);
});

test('the steps come in order: the pilot, what shipped, its range, the curve, the rule, the second comparison, and the practice variation', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where = `at ${t.toFixed(2)}`;
    assert.ok(Number.isInteger(now.squares) && now.squares >= 0 && now.squares <= 40, where);
    if (now.pilotNote > 0) assert.equal(now.squares, 40, where);
    if (now.scale > 0) assert.equal(now.pilotNote, 1, where);
    if (now.shippedDot > 0) assert.equal(now.scale, 1, where);
    if (now.shippedSaid > 0) assert.equal(now.shippedDot, 1, where);
    if (now.shippedRange > 0) assert.equal(now.shippedSaid, 1, where);
    if (now.ruleSaid > 0) assert.equal(now.shippedRange, 1, where);
    if (now.chart > 0) assert.equal(now.ruleSaid, 1, where);
    if (now.curve > 0) assert.equal(now.chart, 1, where);
    if (now.shippedMark > 0) assert.equal(now.curve, 1, where);
    if (now.shippedLine > 0) assert.equal(now.shippedMark, 1, where);
    if (now.target > 0) assert.equal(now.shippedLine, 1, where);
    if (now.ruleMark > 0) assert.equal(now.target, 1, where);
    if (now.againDot > 0) assert.equal(now.ruleMark, 1, where);
    if (now.againRange > 0) assert.equal(now.againDot, 1, where);
    if (now.againSaid > 0) assert.equal(now.againRange, 1, where);
    if (now.ruleLine > 0) assert.equal(now.againSaid, 1, where);
    if (now.practiceCurve > 0) assert.equal(now.ruleLine, 1, where);
    if (now.practiceMark > 0) assert.equal(now.practiceCurve, 1, where);
    if (now.practiceLine > 0) assert.equal(now.practiceMark, 1, where);
  }
  // At every moment the picture agrees with itself: a square for every question that has come, a dot for every
  // comparison that has, a range only around a dot, and each mark only with its step.
  for (let t = 0; t <= timeline.duration; t += 0.1) {
    const picture = drawn(t);
    const now = scene(t);
    const where = `at ${t.toFixed(1)}`;
    assert.equal(squares(picture).length, now.squares, where);
    assert.equal(rowDots(picture).length, (now.shippedDot > 0 ? 1 : 0) + (now.againDot > 0 ? 1 : 0), where);
    assert.deepEqual([rowLines(picture, 206).length, rowLines(picture, 284).length], [now.shippedDot > 0 ? (now.shippedRange > 0 ? 4 : 1) : 0, now.againDot > 0 ? (now.againRange > 0 ? 4 : 1) : 0], where);
    assert.deepEqual([curves(picture, INK).length, curves(picture, AMBER).length], [now.curve > 0 ? 1 : 0, now.practiceCurve > 0 ? 1 : 0], where);
    assert.deepEqual(marks(picture).map((mark) => mark[3]), [...(now.shippedMark > 0 ? [RED] : []), ...(now.ruleMark > 0 ? [GREEN] : []), ...(now.practiceMark > 0 ? [AMBER] : [])], where);
    assert.equal(drops(picture).length, (now.ruleMark > 0 ? 1 : 0) + (now.practiceMark > 0 ? 1 : 0), where);
    assert.equal(dashes(picture).length, Math.ceil(now.target * 350 / 8), where);
    assert.deepEqual(picture.written.filter((entry) => entry.y < 376 && entry.x < 460 && (entry.color === RED || entry.color === GREEN)).map((entry) => entry.color), [...(now.shippedSaid > 0 ? [RED] : []), ...(now.ruleSaid > 0 ? [GREEN] : []), ...(now.againSaid > 0 ? [GREEN] : [])], where);
    assert.equal(results(picture).length, (now.shippedLine > 0 ? 1 : 0) + (now.ruleLine > 0 ? 1 : 0) + (now.practiceLine > 0 ? 1 : 0), where);
  }
  assert.deepEqual([results(drawn(endOf('rule'))).map((entry) => entry.color), results(drawn(endOf('again'))).map((entry) => entry.color), results(drawn(endOf('range'))).length], [[RED], [RED, GREEN], 0], 'the result as shipped comes before the result of the rule, and the practice variation waits for its own step');
});

test('the final scene holds the pilot, both ranges, both curves, and the three results, and drawScene runs against a bare 2D context at sampled moments', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  const fields = (now) => [now.squares, now.pilotNote, now.scale, now.shippedDot, now.shippedSaid, now.shippedRange, now.ruleSaid, now.chart, now.curve, now.shippedMark, now.shippedLine, now.target, now.ruleMark, now.againDot, now.againRange, now.againSaid, now.ruleLine, now.practiceCurve, now.practiceMark, now.practiceLine];
  assert.deepEqual(fields(end), [40, ...Array(19).fill(1)]);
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
  for (const needs of ['fillRect', 'fillText', 'stroke', 'moveTo', 'lineTo', 'arc', 'fill']) assert.ok(calls.has(needs), needs);
  const said = written.map((entry) => entry.text);
  for (const text of ['how many questions a comparison of two prompts needs', 'a bar is the range in which the true difference could well lie; a winner is named only when it is clear of zero',
    'as shipped: the new prompt is better, for a lead of 3 on 200 questions, which can show 8.7 points or more', 'with the rule: 1,735 questions for 3 points; on 1,735 the range is 1.1 to 5.4: the new prompt is better',
    'practice: on different questions, 2,623 for each prompt, where 1,735 are enough for both on the same questions', 'a question on which the prompts disagree', 'a range', 'as shipped', 'the rule', 'practice: different questions']) assert.ok(said.includes(text), text);
  assert.deepEqual(written.filter((entry) => entry.y > 376 && entry.y < 430).map((entry) => [entry.color, entry.x, entry.y]), [[RED, X_NOTE, 386], [GREEN, X_NOTE, 404], [AMBER, X_NOTE, 422]]);
  const last = drawn(timeline.duration);
  assert.deepEqual([last.rects.filter((rect) => rect.y > 430).map((rect) => [rect.x, rect.y, rect.w, rect.h, rect.color]), last.discs.filter((disc) => disc.y > 430).map((disc) => [disc.x, disc.y, disc.r, disc.color]), last.lines.filter((line) => line.from[1] > 430).map((line) => [line.from, line.to, line.color, line.width]),
    last.written.filter((entry) => entry.y === 451).map((entry) => [entry.text, entry.x, entry.color])],
    [[[29, 441, 11, 11, INK]], [[357, 447, 3, INK], [449, 447, 4, RED], [563, 447, 4, GREEN]], [[[346, 447], [368, 447], INK, 1.5], [[346, 443], [346, 451], INK, 1.5], [[368, 443], [368, 451], INK, 1.5], [[654, 447], [672, 447], AMBER, 1.5]],
      [['a question on which the prompts disagree', 48, DIM], ['a range', 376, DIM], ['as shipped', 460, DIM], ['the rule', 574, DIM], ['practice: different questions', 680, DIM]]], 'the key');
  assert.deepEqual([last.written.filter((entry) => entry.y < 60).map((entry) => [entry.text.length, entry.x, entry.y, entry.color]), last.written.every((entry) => entry.alpha === 1), 680 + 29 * 6.3 * 1.1 < W, X_NOTE + 111 * 6.3 * 1.1 < W], [[[52, 28, 30, INK], [111, 28, 50, DIM]], true, true, true]);
  const picture = (seconds) => { const out = drawn(seconds); return JSON.stringify([out.written, out.rects, out.discs, out.lines]); };
  assert.equal(picture(timeline.duration), picture(timeline.duration + 60), 'the still picture is the frame the animation rests on');
});
