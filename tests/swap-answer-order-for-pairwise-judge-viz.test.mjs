// The lesson animation must replay the real counts: its trace is compared
// with the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, pick, oneOrder, bothOrders, firstPicks, halfPoints, W, H } from '../scenarios/swap-answer-order-for-pairwise-judge/visuals/judgeOrderModel.js';
import { PASS_X, RESULT_X, TALLY_X, TOP, ROW, BOX_W, BOX_H, TOKEN, COUNT_Y, pickedAt, countAt, resultAt } from '../scenarios/swap-answer-order-for-pairwise-judge/visuals/judgeOrderModel.js';
import { near, frame, momentsOf } from './helpers/lesson-motion.mjs';

const read = (relative) => JSON.parse(fs.readFileSync(new URL(relative, import.meta.url), 'utf8'));
const data = read('../scenarios/swap-answer-order-for-pairwise-judge/python/fixtures/verdicts.json');
const expected = read('../scenarios/swap-answer-order-for-pairwise-judge/python/fixtures/expected-trace.json');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const { verdicts } = data;

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual([pick('AB', 'first'), pick('AB', 'second'), pick('BA', 'first'), pick('BA', 'second')], ['A', 'B', 'B', 'A']);
  for (const verdict of ['tie', 'First', '', null]) assert.throws(() => pick('AB', verdict), /a verdict is first or second/);
  assert.deepEqual(oneOrder(verdicts, 'AB'), { A: 9, B: 3, tie: 0 });
  assert.deepEqual(oneOrder(verdicts, 'BA'), { A: 4, B: 8, tie: 0 });
  assert.deepEqual(bothOrders(verdicts), { A: 4, B: 3, tie: 5 });
  assert.equal(firstPicks(verdicts), 17);
  assert.deepEqual(halfPoints(verdicts), { A: 6.5, B: 5.5 });
  const steady = [['s1', 'first', 'second'], ['s2', 'second', 'first'], ['s3', 'first', 'second']];
  assert.deepEqual([oneOrder(steady, 'AB'), oneOrder(steady, 'BA'), bothOrders(steady)], [{ A: 2, B: 1, tie: 0 }, { A: 2, B: 1, tie: 0 }, { A: 2, B: 1, tie: 0 }], 'a judge that never changes its mind');
  const position = [['p1', 'first', 'first'], ['p2', 'first', 'first']];
  assert.deepEqual([oneOrder(position, 'AB'), oneOrder(position, 'BA'), bothOrders(position)], [{ A: 2, B: 0, tie: 0 }, { A: 0, B: 2, tie: 0 }, { A: 0, B: 0, tie: 2 }], 'a judge that only reads the first answer');
  assert.deepEqual([firstPicks(steady), firstPicks(position), firstPicks([['x', 'second', 'second']])], [3, 4, 0]);
  assert.deepEqual(halfPoints([['x', 'first', 'first']]), { A: 0.5, B: 0.5 });
  assert.throws(() => bothOrders([...verdicts, ['q99', 'first', 'neither']]), /a verdict is first or second/);
  assert.equal(verdicts.length, 12, 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, a little under half a minute in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['intro', 'shipped', 'swap', 'compare', 'bias', 'practice']);
});

test('captions state the measured results', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['12 questions. For each one, a judge read two answers and picked the better one. Prompt A\'s answer was always shown first',
    'What shipped counted that one pass: A wins 9, B wins 3. It looks like a clear lead for A',
    'with B\'s answer shown first. This time the judge picks A 4 times and B 8 times: the lead has changed sides',
    'A prompt wins a question only when the judge picks it in both orders: A 4, B 3. On the other 5 the judge changed its mind with the order, and those are ties',
    'Over all 24 judgments the judge chose the answer it read first 17 times, 70.8%',
    'give each judgment half a point instead, so that no question is thrown away. A gets 6.5 points and B 5.5']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('the first pass appears question by question, then the second pass, then the results', () => {
  for (const [kind, key, waiting] of [['intro', 'first', ['second', 'decided']], ['swap', 'second', ['decided']], ['compare', 'decided', []]]) {
    const beat = beatOf(kind);
    for (let t = beat.start; t < beat.start + beat.duration; t += 0.05) {
      const at = scene(t);
      const alphas = at.rows.map((row) => row[key]);
      for (let index = 1; index < alphas.length; index += 1) assert.ok(alphas[index - 1] >= alphas[index], `${kind}: from the top down at ${t}`);
      for (const later of waiting) assert.ok(at.rows.every((row) => row[later] === 0), `${later} waits for its own step`);
    }
    assert.ok(scene(beat.start + beat.duration - 0.01).rows.every((row) => row[key] === 1));
  }
  const shipped = scene(beatOf('shipped').start + 2);
  assert.deepEqual([shipped.shipped.alpha, shipped.turned.alpha, shipped.both.alpha], [1, 0, 0], 'the count that shipped stands alone before the second pass');
  const swap = beatOf('swap');
  assert.equal(scene(swap.start + 1).turned.alpha, 0, 'the count of the second pass waits for its last question');
  assert.equal(scene(swap.start + swap.duration - 0.01).turned.alpha, 1);
});

test('each row shows the prompt the judge picked in each pass, and the result follows from the two', () => {
  const end = scene(timeline.duration);
  assert.deepEqual(end.rows.map((row) => [row.question, row.aFirst, row.bFirst, row.outcome]), verdicts.map(([question, aFirst, bFirst]) => {
    const once = pick('AB', aFirst);
    const again = pick('BA', bFirst);
    return [question, once, again, once === again ? once : 'tie'];
  }));
  for (const row of end.rows) assert.equal(row.outcome, row.aFirst === row.bFirst ? row.aFirst : 'tie');
  const tally = (key) => end.rows.filter((row) => row.outcome === key).length;
  assert.deepEqual([tally('A'), tally('B'), tally('tie')], [end.both.A, end.both.B, end.both.tie], 'the count is the rows that are drawn');
  assert.deepEqual([end.rows.filter((row) => row.aFirst === 'A').length, end.rows.filter((row) => row.bFirst === 'B').length], [end.shipped.A, end.turned.B]);
  const first = end.rows.filter((row) => row.aFirst === 'A').length + end.rows.filter((row) => row.bFirst === 'B').length;
  assert.deepEqual([first, end.first.picks, end.first.judgments, end.first.percent], [17, 17, 24, '70.8'], 'a first pick is A in the first pass or B in the second');
});

test('the final scene holds every row, four counts, and the practice line', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.ok(end.rows.every((row) => row.first === 1 && row.second === 1 && row.decided === 1));
  assert.deepEqual([end.shipped, end.turned, end.both], [{ A: 9, B: 3, alpha: 1 }, { A: 4, B: 8, alpha: 1 }, { A: 4, B: 3, tie: 5, alpha: 1 }]);
  assert.deepEqual([end.first.alpha, end.practice, end.practiceTrace], [1, 1, { A: '6.5', B: '5.5' }]);
});

test('every sampled moment is consistent: twelve rows, values in range, and steps that only add', () => {
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const at = scene(t);
    assert.ok(at.caption.length > 20, `caption at ${t}`);
    assert.equal(at.rows.length, 12);
    const values = [...at.rows.flatMap((row) => [row.first, row.second, row.decided]), at.shipped.alpha, at.turned.alpha, at.both.alpha, at.first.alpha, at.practice];
    for (const value of values) assert.ok(value >= 0 && value <= 1);
    if (before) values.forEach((value, index) => assert.ok(value >= before[index], `nothing is taken back at ${t}`));
    for (const row of at.rows) {
      if (row.second > 0) assert.equal(row.first, 1);
      if (row.decided > 0) assert.equal(row.second, 1, `a result needs both passes at ${t}`);
    }
    if (at.first.alpha > 0) assert.equal(at.both.alpha, 1, `at ${t}`);
    before = values;
  }
});

test('drawScene runs against a bare 2D context at sampled moments', () => {
  const calls = new Set();
  const ctx = new Proxy({}, {
    get: (target, key) => (key === 'canvas' ? { width: W, height: H } : (...args) => { calls.add(String(key)); return undefined; }),
    set: () => true,
  });
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  drawScene(ctx, scene(timeline.duration));
  for (const needed of ['fillRect', 'fillText', 'strokeRect']) assert.ok(calls.has(needed), needed);
});

// ---------------------------------------------------------------- motion

const drawnAt = (seconds) => frame(W, H, scene, drawScene, seconds);
const closeTo = (one, other) => Math.abs(one - other) < 1e-6;
const TINTS = { '#8696b8': 'A', '#b78cff': 'B' };
const pickOf = (row, pass) => (pass === 0 ? row.aFirst : row.bFirst);
const tokensIn = (drawn) => drawn.rects.filter((rect) => rect.w === TOKEN && rect.h === TOKEN && rect.color in TINTS);
// How far a point is from the straight line through two others.
const offLine = ([x, y], [fx, fy], [tx, ty]) => Math.abs((x - fx) * (ty - fy) - (y - fy) * (tx - fx)) / Math.hypot(tx - fx, ty - fy);

test('in each pass, the box the judge picked fills out of its middle once its pair is on show, question after question', () => {
  for (const [pass, kind] of [[0, 'intro'], [1, 'swap']]) {
    const first = trace.questions.map(() => Infinity);
    const sizes = new Set();
    for (const t of momentsOf(timeline, kind, 0.02)) {
      const now = scene(t);
      const fills = drawnAt(t).rects.filter((rect) => rect.color in TINTS && rect.y < 400 && !(rect.w === TOKEN && rect.h === TOKEN)
        && rect.x >= PASS_X[pass] - 1e-9 && rect.x + rect.w <= PASS_X[pass] + 2 * BOX_W + 6 + 1e-9);
      for (const rect of fills) {
        const index = Math.round((rect.y + rect.h / 2 - BOX_H / 2 - TOP) / ROW);
        const row = now.rows[index];
        const [cx, cy] = pickedAt(pass, pickOf(row, pass), TOP + index * ROW);
        assert.ok(closeTo(rect.x + rect.w / 2, cx) && closeTo(rect.y + rect.h / 2, cy), `${row.question}: only the box picked is filled, out of its middle, at ${t.toFixed(2)}`);
        assert.equal(TINTS[rect.color], pickOf(row, pass), `${row.question}: in the color of the prompt picked`);
        assert.ok(closeTo(rect.w * BOX_H, rect.h * BOX_W) && rect.w <= BOX_W + 1e-9, 'in the shape of its box, and never larger');
        assert.ok((pass === 0 ? row.first : row.second) > 0, `${row.question}: its pair is on show`);
        first[index] = Math.min(first[index], t);
        if (rect.w < BOX_W - 1e-6) sizes.add(rect.w.toFixed(2));
      }
    }
    assert.ok(first.every((moment, index) => index === 0 || moment > first[index - 1]), `pass ${pass + 1}: question after question`);
    assert.ok(sizes.size >= 5, `pass ${pass + 1}: the fills are seen growing: ${sizes.size} sizes`);
  }
});

test('the picks of a pass go to its count, one token from every question, and the count is written once they have arrived', () => {
  for (const [pass, kind, key] of [[0, 'shipped', 'shipped'], [1, 'swap', 'turned']]) {
    const want = trace[key];
    let all = false;
    const seen = new Set();
    for (const t of momentsOf(timeline, kind, 0.02)) {
      const now = scene(t);
      const drawn = drawnAt(t);
      const tokens = tokensIn(drawn);
      for (const rect of tokens) {
        const prompt = TINTS[rect.color];
        const point = [rect.x + TOKEN / 2, rect.y + TOKEN / 2];
        const to = countAt(prompt, pass);
        const from = now.rows.map((row, index) => [row, pickedAt(pass, pickOf(row, pass), TOP + index * ROW)]).filter(([row]) => pickOf(row, pass) === prompt).map(([, at]) => at);
        assert.ok(from.some((at) => offLine(point, at, to) < 1e-6 && point[0] >= at[0] - 1e-9 && point[0] <= to[0] + 1e-9), `a token of ${prompt} keeps to the way from a pick of ${prompt} to its count, at ${t.toFixed(2)}`);
        seen.add(point.map((value) => value.toFixed(1)).join());
      }
      if (tokens.length === trace.questions.length) {
        all = true;
        assert.deepEqual(['A', 'B'].map((prompt) => tokens.filter((rect) => TINTS[rect.color] === prompt).length), [want.A, want.B], `pass ${pass + 1}: one token for every question, by the prompt it picked`);
      }
      const written = drawn.texts.some((entry) => entry.text === `A ${want.A}, B ${want.B}` && near(entry.x, TALLY_X) && near(entry.y, COUNT_Y[pass]));
      if (written) assert.equal(tokens.length, 0, `pass ${pass + 1}: the count is written once every token has arrived, at ${t.toFixed(2)}`);
    }
    assert.ok(all, `pass ${pass + 1}: at one moment every question has a token on its way`);
    assert.ok(seen.size > 30, `pass ${pass + 1}: the tokens are seen moving: ${seen.size} places`);
  }
});

test('the two picks of a question meet at its result, which is written as they meet: one color for a win, two for a tie', () => {
  const seen = new Set();
  const met = trace.questions.map(() => false);
  for (const t of momentsOf(timeline, 'compare', 0.02)) {
    const now = scene(t);
    const drawn = drawnAt(t);
    const tokens = tokensIn(drawn);
    now.rows.forEach((row, index) => {
      const y = TOP + index * ROW;
      const [target] = resultAt(y);
      const mine = tokens.filter((rect) => closeTo(rect.y + TOKEN / 2, y + BOX_H / 2));
      const result = drawn.texts.find((entry) => near(entry.x, RESULT_X) && near(entry.y, y + 13));
      if (mine.length > 0) {
        assert.equal(mine.length, 2, `${row.question}: both picks are on their way together, at ${t.toFixed(2)}`);
        assert.deepEqual(mine.map((rect) => TINTS[rect.color]), [row.aFirst, row.bFirst], `${row.question}: the pick of each pass`);
        mine.forEach((rect, pass) => {
          const x = rect.x + TOKEN / 2;
          assert.ok(x >= pickedAt(pass, pickOf(row, pass), y)[0] - 1e-9 && x <= target + 1e-9, `${row.question}: pass ${pass + 1} keeps between its pick and the result`);
          seen.add(x.toFixed(1));
        });
        met[index] = true;
        if (result) assert.ok(mine.every((rect) => Math.abs(rect.x + TOKEN / 2 - target) < 2), `${row.question}: the result is written only as the picks meet, at ${t.toFixed(2)}`);
      }
      if (result) assert.equal(result.text, row.aFirst === row.bFirst ? `${row.aFirst} wins` : 'tie', `${row.question}: a win when the two picks are one prompt, else a tie`);
    });
  }
  assert.ok(met.every(Boolean), 'the picks of every question meet');
  assert.ok(seen.size > 30, `the picks are seen on their way: ${seen.size} places`);
});

// @@FURTHER@@
// ---------------------------------------------------------- further inputs

// After each rest the figure replays two further sets of verdicts (python/fixtures/alternate-inputs.json), each traced
// by the Python suite (alternate-traces.json). The tests below hold for them, and the lesson's own verdicts draw exactly
// as published.
import { MAX_QUESTIONS, MAX_NAME } from '../scenarios/swap-answer-order-for-pairwise-judge/visuals/judgeOrderModel.js';

const alternateInputs = read('../scenarios/swap-answer-order-for-pairwise-judge/python/fixtures/alternate-inputs.json');
const alternateTraces = read('../scenarios/swap-answer-order-for-pairwise-judge/python/fixtures/alternate-traces.json');
// A further input the model turns away fails the tests of the further inputs, not the loading of this suite.
const runOf = (input, name, stored) => {
  let built;
  try { built = buildTrace(input); } catch (error) { return { label: name, data: input, stored, error }; }
  const laid = buildTimeline(built);
  return { label: name, data: input, trace: built, stored: stored ?? built, timeline: laid, scene: (seconds) => sceneAt(laid, built, input, seconds) };
};
const alternates = alternateInputs.map((input, index) => runOf(input, `input ${index + 2}`, alternateTraces[index]));
const further = () => alternates.map((run) => { assert.equal(run.error, undefined, `${run.label} is drawn`); return run; });
const lessonRun = runOf(data, "the lesson's own verdicts", expected);
const drawnFor = (run, seconds) => frame(W, H, run.scene, drawScene, seconds);
const captionsOf = (run) => run.timeline.beats.map((beat) => beat.caption);
const paceOf = (beat) => beat.caption.length / beat.duration;
const countOf = (list, key) => list.filter((value) => value === key).length;
// The two picks of a question, from its two verdicts alone: for A in both orders, for B in both, for the answer read
// first both times, and for the answer read second both times.
const PICKS = { 'first,second': ['A', 'A'], 'second,first': ['B', 'B'], 'first,first': ['A', 'B'], 'second,second': ['B', 'A'] };
const CELL = 0.6 * 13;    // a character of a count line, 13 px monospace, as the audits measure it

const FURTHER_CAPTIONS = [
  [
    "10 questions. For each one, a judge read two answers and picked the better one. Prompt A's answer was always shown first: it is the box on the left.",
    "What shipped counted that one pass: A wins 7, B wins 3. It looks like a clear lead for A.",
    "Now ask every question again, with B's answer shown first. This time the judge picks A 2 times and B 8 times: the lead has changed sides.",
    "A prompt wins a question only when the judge picks it in both orders: A 1, B 2. On the other 7 the judge changed its mind with the order, and those are ties.",
    "Over all 20 judgments the judge chose the answer it read first 15 times, 75.0%. One pass measured that habit as much as it measured the prompts.",
    "Practice variation: give each judgment half a point instead, so that no question is thrown away. A gets 4.5 points and B 5.5.",
  ],
  [
    "9 questions. For each one, a judge read two answers and picked the better one. Prompt A's answer was always shown first: it is the box on the left.",
    "What shipped counted that one pass: A wins 7, B wins 2. It looks like a clear lead for A.",
    "Now ask every question again, with B's answer shown first. This time the judge picks A 4 times and B 5 times: the lead has changed sides.",
    "A prompt wins a question only when the judge picks it in both orders: A 3, B 1. On the other 5 the judge changed its mind with the order, and those are ties.",
    "Over all 18 judgments the judge chose the answer it read first 12 times, 66.7%. One pass measured that habit as much as it measured the prompts.",
    "Practice variation: give each judgment half a point instead, so that no question is thrown away. A gets 5.5 points and B 3.5.",
  ],
];

// The lesson's own captions and finished picture as published, before the further inputs.
const PUBLISHED = [
  "12 questions. For each one, a judge read two answers and picked the better one. Prompt A's answer was always shown first: it is the box on the left.",
  "What shipped counted that one pass: A wins 9, B wins 3. It looks like a clear lead for A.",
  "Now ask every question again, with B's answer shown first. This time the judge picks A 4 times and B 8 times: the lead has changed sides.",
  "A prompt wins a question only when the judge picks it in both orders: A 4, B 3. On the other 5 the judge changed its mind with the order, and those are ties.",
  "Over all 24 judgments the judge chose the answer it read first 17 times, 70.8%. One pass measured that habit as much as it measured the prompts.",
  "Practice variation: give each judgment half a point instead, so that no question is thrown away. A gets 6.5 points and B 5.5.",
];
const PUBLISHED_TEXTS = [
  ["ask the judge in both orders before believing a win",28,36,"#e9edf6"],
  ["question",28,78,"#9aa5bd"],
  ["A shown first",110,78,"#9aa5bd"],
  ["B shown first",290,78,"#9aa5bd"],
  ["result",470,78,"#9aa5bd"],
  ["q01",28,105,"#e9edf6"],
  ["A",127,105,"#0d1119"],
  ["B",167,105,"#9aa5bd"],
  ["first",194,105,"#9aa5bd"],
  ["B",307,105,"#9aa5bd"],
  ["A",347,105,"#0d1119"],
  ["second",374,105,"#9aa5bd"],
  ["A wins",470,105,"#62d98a"],
  ["q02",28,130,"#e9edf6"],
  ["A",127,130,"#0d1119"],
  ["B",167,130,"#9aa5bd"],
  ["first",194,130,"#9aa5bd"],
  ["B",307,130,"#0d1119"],
  ["A",347,130,"#9aa5bd"],
  ["first",374,130,"#9aa5bd"],
  ["tie",470,130,"#9aa5bd"],
  ["q03",28,155,"#e9edf6"],
  ["A",127,155,"#9aa5bd"],
  ["B",167,155,"#0d1119"],
  ["second",194,155,"#9aa5bd"],
  ["B",307,155,"#0d1119"],
  ["A",347,155,"#9aa5bd"],
  ["first",374,155,"#9aa5bd"],
  ["B wins",470,155,"#62d98a"],
  ["q04",28,180,"#e9edf6"],
  ["A",127,180,"#0d1119"],
  ["B",167,180,"#9aa5bd"],
  ["first",194,180,"#9aa5bd"],
  ["B",307,180,"#9aa5bd"],
  ["A",347,180,"#0d1119"],
  ["second",374,180,"#9aa5bd"],
  ["A wins",470,180,"#62d98a"],
  ["q05",28,205,"#e9edf6"],
  ["A",127,205,"#0d1119"],
  ["B",167,205,"#9aa5bd"],
  ["first",194,205,"#9aa5bd"],
  ["B",307,205,"#0d1119"],
  ["A",347,205,"#9aa5bd"],
  ["first",374,205,"#9aa5bd"],
  ["tie",470,205,"#9aa5bd"],
  ["q06",28,230,"#e9edf6"],
  ["A",127,230,"#0d1119"],
  ["B",167,230,"#9aa5bd"],
  ["first",194,230,"#9aa5bd"],
  ["B",307,230,"#0d1119"],
  ["A",347,230,"#9aa5bd"],
  ["first",374,230,"#9aa5bd"],
  ["tie",470,230,"#9aa5bd"],
  ["q07",28,255,"#e9edf6"],
  ["A",127,255,"#9aa5bd"],
  ["B",167,255,"#0d1119"],
  ["second",194,255,"#9aa5bd"],
  ["B",307,255,"#0d1119"],
  ["A",347,255,"#9aa5bd"],
  ["first",374,255,"#9aa5bd"],
  ["B wins",470,255,"#62d98a"],
  ["q08",28,280,"#e9edf6"],
  ["A",127,280,"#0d1119"],
  ["B",167,280,"#9aa5bd"],
  ["first",194,280,"#9aa5bd"],
  ["B",307,280,"#9aa5bd"],
  ["A",347,280,"#0d1119"],
  ["second",374,280,"#9aa5bd"],
  ["A wins",470,280,"#62d98a"],
  ["q09",28,305,"#e9edf6"],
  ["A",127,305,"#0d1119"],
  ["B",167,305,"#9aa5bd"],
  ["first",194,305,"#9aa5bd"],
  ["B",307,305,"#0d1119"],
  ["A",347,305,"#9aa5bd"],
  ["first",374,305,"#9aa5bd"],
  ["tie",470,305,"#9aa5bd"],
  ["q10",28,330,"#e9edf6"],
  ["A",127,330,"#9aa5bd"],
  ["B",167,330,"#0d1119"],
  ["second",194,330,"#9aa5bd"],
  ["B",307,330,"#0d1119"],
  ["A",347,330,"#9aa5bd"],
  ["first",374,330,"#9aa5bd"],
  ["B wins",470,330,"#62d98a"],
  ["q11",28,355,"#e9edf6"],
  ["A",127,355,"#0d1119"],
  ["B",167,355,"#9aa5bd"],
  ["first",194,355,"#9aa5bd"],
  ["B",307,355,"#9aa5bd"],
  ["A",347,355,"#0d1119"],
  ["second",374,355,"#9aa5bd"],
  ["A wins",470,355,"#62d98a"],
  ["q12",28,380,"#e9edf6"],
  ["A",127,380,"#0d1119"],
  ["B",167,380,"#9aa5bd"],
  ["first",194,380,"#9aa5bd"],
  ["B",307,380,"#0d1119"],
  ["A",347,380,"#9aa5bd"],
  ["first",374,380,"#9aa5bd"],
  ["tie",470,380,"#9aa5bd"],
  ["what shipped: one pass",600,96,"#f0b94b"],
  ["A 9, B 3",600,116,"#f0b94b"],
  ["the other pass alone",600,156,"#9aa5bd"],
  ["A 4, B 8",600,176,"#e9edf6"],
  ["both passes agree",600,216,"#62d98a"],
  ["A 4, B 3, 5 ties",600,236,"#62d98a"],
  ["the first answer was picked",600,276,"#9aa5bd"],
  ["17 of 24 times (70.8%)",600,296,"#e9edf6"],
  ["practice: half a point a judgment",600,336,"#f0b94b"],
  ["A 6.5, B 5.5",600,356,"#f0b94b"],
  ["A",45,439,"#0d1119"],
  ["the answer the judge picked",72,439,"#9aa5bd"],
  ["in each pair of boxes, the left one is the answer the judge read first",300,439,"#9aa5bd"],
  ["a pick that stays on the left in both passes follows the position, not the prompt",28,466,"#9aa5bd"],
];
const PUBLISHED_RECTS = [
  [0,0,900,486,"#0d1119",1],
  [110,92,34,18,"#8696b8",1],
  [150,92,34,18,"#151c2b",1],
  [290,92,34,18,"#151c2b",1],
  [330,92,34,18,"#8696b8",1],
  [110,117,34,18,"#8696b8",1],
  [150,117,34,18,"#151c2b",1],
  [290,117,34,18,"#b78cff",1],
  [330,117,34,18,"#151c2b",1],
  [110,142,34,18,"#151c2b",1],
  [150,142,34,18,"#b78cff",1],
  [290,142,34,18,"#b78cff",1],
  [330,142,34,18,"#151c2b",1],
  [110,167,34,18,"#8696b8",1],
  [150,167,34,18,"#151c2b",1],
  [290,167,34,18,"#151c2b",1],
  [330,167,34,18,"#8696b8",1],
  [110,192,34,18,"#8696b8",1],
  [150,192,34,18,"#151c2b",1],
  [290,192,34,18,"#b78cff",1],
  [330,192,34,18,"#151c2b",1],
  [110,217,34,18,"#8696b8",1],
  [150,217,34,18,"#151c2b",1],
  [290,217,34,18,"#b78cff",1],
  [330,217,34,18,"#151c2b",1],
  [110,242,34,18,"#151c2b",1],
  [150,242,34,18,"#b78cff",1],
  [290,242,34,18,"#b78cff",1],
  [330,242,34,18,"#151c2b",1],
  [110,267,34,18,"#8696b8",1],
  [150,267,34,18,"#151c2b",1],
  [290,267,34,18,"#151c2b",1],
  [330,267,34,18,"#8696b8",1],
  [110,292,34,18,"#8696b8",1],
  [150,292,34,18,"#151c2b",1],
  [290,292,34,18,"#b78cff",1],
  [330,292,34,18,"#151c2b",1],
  [110,317,34,18,"#151c2b",1],
  [150,317,34,18,"#b78cff",1],
  [290,317,34,18,"#b78cff",1],
  [330,317,34,18,"#151c2b",1],
  [110,342,34,18,"#8696b8",1],
  [150,342,34,18,"#151c2b",1],
  [290,342,34,18,"#151c2b",1],
  [330,342,34,18,"#8696b8",1],
  [110,367,34,18,"#8696b8",1],
  [150,367,34,18,"#151c2b",1],
  [290,367,34,18,"#b78cff",1],
  [330,367,34,18,"#151c2b",1],
  [28,426,34,18,"#8696b8",1],
];
const PUBLISHED_STROKES = [
  [110.5,92.5,33,17,"#e9edf6"],
  [150.5,92.5,33,17,"#232c40"],
  [290.5,92.5,33,17,"#232c40"],
  [330.5,92.5,33,17,"#e9edf6"],
  [110.5,117.5,33,17,"#e9edf6"],
  [150.5,117.5,33,17,"#232c40"],
  [290.5,117.5,33,17,"#e9edf6"],
  [330.5,117.5,33,17,"#232c40"],
  [110.5,142.5,33,17,"#232c40"],
  [150.5,142.5,33,17,"#e9edf6"],
  [290.5,142.5,33,17,"#e9edf6"],
  [330.5,142.5,33,17,"#232c40"],
  [110.5,167.5,33,17,"#e9edf6"],
  [150.5,167.5,33,17,"#232c40"],
  [290.5,167.5,33,17,"#232c40"],
  [330.5,167.5,33,17,"#e9edf6"],
  [110.5,192.5,33,17,"#e9edf6"],
  [150.5,192.5,33,17,"#232c40"],
  [290.5,192.5,33,17,"#e9edf6"],
  [330.5,192.5,33,17,"#232c40"],
  [110.5,217.5,33,17,"#e9edf6"],
  [150.5,217.5,33,17,"#232c40"],
  [290.5,217.5,33,17,"#e9edf6"],
  [330.5,217.5,33,17,"#232c40"],
  [110.5,242.5,33,17,"#232c40"],
  [150.5,242.5,33,17,"#e9edf6"],
  [290.5,242.5,33,17,"#e9edf6"],
  [330.5,242.5,33,17,"#232c40"],
  [110.5,267.5,33,17,"#e9edf6"],
  [150.5,267.5,33,17,"#232c40"],
  [290.5,267.5,33,17,"#232c40"],
  [330.5,267.5,33,17,"#e9edf6"],
  [110.5,292.5,33,17,"#e9edf6"],
  [150.5,292.5,33,17,"#232c40"],
  [290.5,292.5,33,17,"#e9edf6"],
  [330.5,292.5,33,17,"#232c40"],
  [110.5,317.5,33,17,"#232c40"],
  [150.5,317.5,33,17,"#e9edf6"],
  [290.5,317.5,33,17,"#e9edf6"],
  [330.5,317.5,33,17,"#232c40"],
  [110.5,342.5,33,17,"#e9edf6"],
  [150.5,342.5,33,17,"#232c40"],
  [290.5,342.5,33,17,"#232c40"],
  [330.5,342.5,33,17,"#e9edf6"],
  [110.5,367.5,33,17,"#e9edf6"],
  [150.5,367.5,33,17,"#232c40"],
  [290.5,367.5,33,17,"#e9edf6"],
  [330.5,367.5,33,17,"#232c40"],
  [28.5,426.5,33,17,"#e9edf6"],
];

test('the further inputs replay what the Python solution does, and every caption is pinned', () => {
  assert.equal(alternates.length, 2);
  for (const run of further()) {
    assert.deepEqual(run.trace, run.stored, `${run.label}: the trace is Python's`);
    // Everything again without the lesson's functions, from the two verdicts of each question.
    const picks = run.data.verdicts.map(([, aFirst, bFirst]) => PICKS[`${aFirst},${bFirst}`]);
    assert.deepEqual(run.trace.questions.map((entry) => [entry.question, entry.aFirst, entry.bFirst, entry.outcome]),
      run.data.verdicts.map(([name], index) => [name, ...picks[index], picks[index][0] === picks[index][1] ? picks[index][0] : 'tie']), `${run.label}: every row`);
    const once = picks.map(([pick]) => pick);
    const again = picks.map(([, pick]) => pick);
    const outcomes = picks.map(([one, other]) => (one === other ? one : 'tie'));
    assert.deepEqual([run.trace.shipped, run.trace.turned], [{ A: countOf(once, 'A'), B: countOf(once, 'B') }, { A: countOf(again, 'A'), B: countOf(again, 'B') }], `${run.label}: one pass and the other`);
    assert.deepEqual(run.trace.both, { A: countOf(outcomes, 'A'), B: countOf(outcomes, 'B'), tie: countOf(outcomes, 'tie') }, `${run.label}: both orders`);
    const firsts = countOf(once, 'A') + countOf(again, 'B');
    assert.deepEqual(run.trace.first, { picks: firsts, judgments: 2 * picks.length, percent: (50 * firsts / picks.length).toFixed(1) }, `${run.label}: the first picks`);
    assert.deepEqual(run.trace.practice, { A: ((countOf(once, 'A') + countOf(again, 'A')) / 2).toFixed(1), B: ((countOf(once, 'B') + countOf(again, 'B')) / 2).toFixed(1) }, `${run.label}: half points`);
  }
  assert.deepEqual(further().map(captionsOf), FURTHER_CAPTIONS);
});

test("the further inputs leave the lesson's own verdicts drawn as published", () => {
  assert.equal(lessonRun.error, undefined);
  assert.deepEqual(captionsOf(lessonRun), PUBLISHED);
  const round = (value) => Math.round(value * 100) / 100;
  const end = drawnFor(lessonRun, lessonRun.timeline.duration);
  assert.deepEqual(end.texts.map((item) => [item.text, round(item.x), round(item.y), item.color]), PUBLISHED_TEXTS);
  assert.deepEqual(end.rects.map((item) => [round(item.x), round(item.y), round(item.w), round(item.h), item.color, round(item.alpha)]), PUBLISHED_RECTS);
  assert.deepEqual(end.strokes.map((item) => [round(item.x), round(item.y), round(item.w), round(item.h), item.color]), PUBLISHED_STROKES);
});

test("the further inputs differ from the lesson's verdicts: each of ten features differs in at least one of them", () => {
  const features = (run) => {
    const kinds = { 'A twice': 0, 'B twice': 0, 'first twice': 0, 'second twice': 0 };
    for (const entry of run.trace.questions) kinds[entry.outcome !== 'tie' ? `${entry.outcome} twice` : (entry.aFirst === 'A' ? 'first twice' : 'second twice')] += 1;
    const lead = (A, B) => (A > B ? 'A' : (B > A ? 'B' : 'even'));
    return {
      questions: run.trace.questions.length,
      ...kinds,
      shipped: `${run.trace.shipped.A} to ${run.trace.shipped.B}`,
      turned: `${run.trace.turned.A} to ${run.trace.turned.B}`,
      winnerInBoth: lead(run.trace.both.A, run.trace.both.B),
      percent: run.trace.first.percent,
      practiceLeader: lead(Number(run.trace.practice.A), Number(run.trace.practice.B)),
    };
  };
  const own = features(lessonRun);
  const others = further().map(features);
  assert.deepEqual(own, { questions: 12, 'A twice': 4, 'B twice': 3, 'first twice': 5, 'second twice': 0, shipped: '9 to 3', turned: '4 to 8', winnerInBoth: 'A', percent: '70.8', practiceLeader: 'A' });
  assert.deepEqual(others, [
    { questions: 10, 'A twice': 1, 'B twice': 2, 'first twice': 6, 'second twice': 1, shipped: '7 to 3', turned: '2 to 8', winnerInBoth: 'B', percent: '75.0', practiceLeader: 'B' },
    { questions: 9, 'A twice': 3, 'B twice': 1, 'first twice': 4, 'second twice': 1, shipped: '7 to 2', turned: '4 to 5', winnerInBoth: 'A', percent: '66.7', practiceLeader: 'A' },
  ]);
  for (const key of Object.keys(own)) assert.ok(others.some((each) => each[key] !== own[key]), `a further input differs in ${key}`);
});

const changed = (input, edit) => { const out = structuredClone(input); edit(out); return out; };
const renamed = (input, index, name) => changed(input, (out) => { out.verdicts[index][0] = name; });
const verdictAt = (input, index, column, value) => changed(input, (out) => { out.verdicts[index][column] = value; });
// Questions decided for A twice a times, for B twice b times, for the first answer t1 times and for the second answer
// t2 times, named q1 on, as the Python suite builds them.
const VERDICT_OF = { AA: ['first', 'second'], BB: ['second', 'first'], AB: ['first', 'first'], BA: ['second', 'second'] };
const pattern = (a, b, t1, t2) => ({ verdicts: [...Array(a).fill('AA'), ...Array(b).fill('BB'), ...Array(t1).fill('AB'), ...Array(t2).fill('BA')]
  .map((kind, index) => [`q${index + 1}`, ...VERDICT_OF[kind]]) });
const [second] = alternateInputs;
// The same cases as the Python suite's limits test, in the same order.
const LIMIT_CASES = [
  ['one question', { verdicts: [['q1', 'first', 'first']] }],
  ['two questions', pattern(0, 0, 2, 0)],
  ['twelve questions, A winning 9 as shipped', data],
  ['thirteen questions', changed(data, (out) => { out.verdicts.push(['q13', 'first', 'first']); })],
  ['verdicts given as text', { verdicts: 'q01 first second' }],
  ['a row of two entries', changed(data, (out) => { out.verdicts[0] = ['q01', 'first']; })],
  ['a row given as text', changed(data, (out) => { out.verdicts[0] = 'q01 first second'; })],
  ['a name of ten characters', renamed(second, 0, 'refund-now')],
  ['a name of eleven characters', renamed(second, 0, 'refund-fast')],
  ['a name with a capital', renamed(second, 0, 'Refund')],
  ['a name with a space', renamed(second, 0, 'refund now')],
  ['a name that ends in a hyphen', renamed(second, 0, 'refund-')],
  ['a name given as a number', renamed(data, 0, 1)],
  ['a verdict of tie', verdictAt(data, 0, 1, 'tie')],
  ['a verdict in capitals', verdictAt(data, 0, 2, 'First')],
  ['a question twice, four rows apart', renamed(second, 4, 'refund')],
  ['as shipped, A wins exactly twice as many as B', pattern(3, 3, 5, 1)],
  ['as shipped, A wins one short of twice as many as B', pattern(3, 3, 4, 1)],
  ['a judge that favors the answer it reads second', pattern(3, 4, 0, 5)],
  ['as shipped, A wins 10', pattern(2, 2, 8, 0)],
  ['the other pass even', pattern(5, 3, 3, 1)],
  ['the other pass one ahead for B', pattern(5, 3, 3, 0)],
  ['the other pass picks A once', pattern(1, 1, 5, 0)],
  ['the other pass never picks A', pattern(0, 2, 5, 0)],
  ['the other pass picks A twice', second],
  ['a percent of 81.25, halfway, which Python writes 81.2 and JavaScript 81.3', pattern(2, 1, 5, 0)],
  ['a percent of 68.18, near a halfway', pattern(3, 2, 5, 1)],
];
// Each case the model turns away, with its reason word for word; every other case fits.
const REFUSALS = {
  "one question":
    "it has 1 question: the figure draws two to twelve, one to a row, as the captions count them in the plural, and in the second pass the pick of a thirteenth would still be filling at 3.82 s, when its token leaves for the count",
  "thirteen questions":
    "it has 13 questions: the figure draws two to twelve, one to a row, as the captions count them in the plural, and in the second pass the pick of a thirteenth would still be filling at 3.82 s, when its token leaves for the count",
  "verdicts given as text":
    "it has 0 questions: the figure draws two to twelve, one to a row, as the captions count them in the plural, and in the second pass the pick of a thirteenth would still be filling at 3.82 s, when its token leaves for the count",
  "a row of two entries":
    "the row [\"q01\",\"first\"] is not a question and its two verdicts",
  "a row given as text":
    "the row \"q01 first second\" is not a question and its two verdicts",
  "a name of eleven characters":
    "the question \"refund-fast\" is not a name of up to ten small letters or digits joined by hyphens: a name is written from 28 px at 6.3 px a letter, and ten end at 91 px, before the boxes of the first pass at 110 px",
  "a name with a capital":
    "the question \"Refund\" is not a name of up to ten small letters or digits joined by hyphens: a name is written from 28 px at 6.3 px a letter, and ten end at 91 px, before the boxes of the first pass at 110 px",
  "a name with a space":
    "the question \"refund now\" is not a name of up to ten small letters or digits joined by hyphens: a name is written from 28 px at 6.3 px a letter, and ten end at 91 px, before the boxes of the first pass at 110 px",
  "a name that ends in a hyphen":
    "the question \"refund-\" is not a name of up to ten small letters or digits joined by hyphens: a name is written from 28 px at 6.3 px a letter, and ten end at 91 px, before the boxes of the first pass at 110 px",
  "a name given as a number":
    "the question 1 is not a name of up to ten small letters or digits joined by hyphens: a name is written from 28 px at 6.3 px a letter, and ten end at 91 px, before the boxes of the first pass at 110 px",
  "a verdict of tie":
    "the question q01 has the verdicts [\"tie\",\"second\"]: a verdict is first or second",
  "a verdict in capitals":
    "the question q01 has the verdicts [\"first\",\"First\"]: a verdict is first or second",
  "a question twice, four rows apart":
    "the question refund is in the verdicts twice: each row is one question, known by its name",
  "as shipped, A wins one short of twice as many as B":
    "as shipped, A wins 7 and B 4: the captions tell of a clear lead for A, the prompt shown first, which takes twice as many wins as B or more",
  "a judge that favors the answer it reads second":
    "as shipped, A wins 3 and B 9: the captions tell of a clear lead for A, the prompt shown first, which takes twice as many wins as B or more",
  "as shipped, A wins 10":
    "as shipped, A wins 10: the tokens of B go to where the letter B is in a count line such as \"A 9, B 3\", and a count of A of two digits moves that letter on",
  "the other pass even":
    "in the other pass the judge picks A 6 times and B 6: the caption says the lead has changed sides",
  "the other pass picks A once":
    "in the other pass the judge picks A once: the caption counts its picks of A in the plural",
  "a percent of 81.25, halfway, which Python writes 81.2 and JavaScript 81.3":
    "the judge chose the answer it read first 13 times in 16, 81.25%, halfway between two tenths, where JavaScript's toFixed and Python's format can round it apart",
};

test('the further inputs: refuseInput() and refuse() turn away verdicts the figure cannot draw truthfully, each limit beside a set that fits at its edge', () => {
  const labels = LIMIT_CASES.map(([label]) => label);
  assert.equal(new Set(labels).size, labels.length, 'every case has a label of its own');
  assert.ok(Object.keys(REFUSALS).every((label) => labels.includes(label)), 'every refusal is a case');
  assert.deepEqual([LIMIT_CASES.length, LIMIT_CASES.filter(([label]) => !(label in REFUSALS)).length], [27, 8]);
  assert.deepEqual(['refund-now', 'refund-fast'].map((name) => name.length), [MAX_NAME, MAX_NAME + 1], 'the names are as long as their labels say');
  for (const [label, input] of LIMIT_CASES) {
    if (label in REFUSALS) {
      assert.throws(() => buildTrace(input), (error) => error.message === `these verdicts cannot be drawn truthfully: ${REFUSALS[label]}`, label);
      continue;
    }
    const run = runOf(input, label);
    assert.equal(run.error, undefined, `${label} fits`);
    for (const beat of run.timeline.beats) assert.ok(paceOf(beat) <= 60, `${label}: ${beat.kind} reads at ${paceOf(beat).toFixed(1)} characters a second`);
  }
  // What the edge of the percent stands on: JavaScript writes 81.25 as 81.3, where Python's format writes 81.2.
  assert.deepEqual([(100 * 13 / 16).toFixed(1), (100 * 15 / 22).toFixed(1)], ['81.3', '68.2']);
  assert.deepEqual([MAX_QUESTIONS, MAX_NAME], [12, 10]);
  // What the limit of twelve questions stands on: in the second pass the twelfth pick is filled before its token
  // leaves for the count, and a thirteenth, drawn past the limits, would send its token while its pick still fills.
  const thirteen = { ...trace, questions: [...trace.questions, { question: 'q13', aFirst: 'A', bFirst: 'B', outcome: 'tie' }] };
  const laid = buildTimeline(thirteen);
  const swapStart = laid.beats.find((beat) => beat.kind === 'swap').start;
  const leaving = (index) => sceneAt(laid, thirteen, data, swapStart + 3.7 + index * 0.01 + 0.005).rows[index];
  assert.deepEqual([leaving(11).counted[1] > 0, leaving(11).picked[1]], [true, 1], 'the twelfth pick is filled as its token leaves');
  assert.ok(leaving(12).counted[1] > 0 && leaving(12).picked[1] < 1, 'a thirteenth token would leave a pick that still fills');
});

test('the further inputs: for every count of two to twelve questions the figure draws, every caption is true and read at sixty characters a second or less, and every token of a count lands on its letter', () => {
  const fits = Array(MAX_QUESTIONS + 1).fill(0);
  const widest = {};
  for (let a = 0; a <= MAX_QUESTIONS; a += 1) {
    for (let b = 0; a + b <= MAX_QUESTIONS; b += 1) {
      for (let t1 = 0; a + b + t1 <= MAX_QUESTIONS; t1 += 1) {
        for (let t2 = 0; a + b + t1 + t2 <= MAX_QUESTIONS; t2 += 1) {
          const n = a + b + t1 + t2;
          if (n < 2) continue;
          const name = `${a} for A, ${b} for B, ${t1} for the first answer, ${t2} for the second`;
          const run = runOf(pattern(a, b, t1, t2), name);
          if (run.error) {
            assert.match(run.error.message, /^these verdicts cannot be drawn truthfully: /, name);
            continue;
          }
          fits[n] += 1;
          const { shipped, turned, both, first } = run.trace;
          // What the captions say: a clear lead for A as shipped, a lead that changes sides, counts in the plural, and
          // a habit of picking the answer read first.
          assert.ok(shipped.A >= 2 * shipped.B && shipped.A > shipped.B, `${name}: a clear lead for A`);
          assert.ok(turned.B > turned.A, `${name}: the lead changes sides`);
          assert.ok(n >= 2 && turned.A !== 1 && turned.B !== 1 && both.tie >= 2 && first.picks >= 2, `${name}: every count in the plural`);
          assert.ok(2 * first.picks > first.judgments, `${name}: the first answer more than half the time`);
          // The share of first picks as Python's format writes it, in whole tenths: to the nearer, and a halfway to even.
          const lower = Math.floor((500 * first.picks) / n);
          const twice = 2 * (500 * first.picks - lower * n);
          const tenths = twice < n || (twice === n && lower % 2 === 0) ? lower : lower + 1;
          assert.equal(first.percent, (tenths / 10).toFixed(1), `${name}: the share written as Python writes it`);
          // A token goes to the middle of its letter in "A 9, B 3", and each count line has its letter B there.
          for (const [pass, count] of [[0, shipped], [1, turned]]) {
            const letterB = TALLY_X + (String(count.A).length + 4.5) * CELL;
            assert.ok(Math.abs(countAt('B', pass)[0] - letterB) < 0.5 && Math.abs(countAt('A', pass)[0] - TALLY_X - CELL / 2) < 0.5, `${name}: the letters of pass ${pass + 1}`);
          }
          // Every caption, word for word: the lead as shipped is A's, and each count is the trace's.
          assert.deepEqual(captionsOf(run), [
            `${n} questions. For each one, a judge read two answers and picked the better one. Prompt A's answer was always shown first: it is the box on the left.`,
            `What shipped counted that one pass: A wins ${shipped.A}, B wins ${shipped.B}. It looks like a clear lead for A.`,
            `Now ask every question again, with B's answer shown first. This time the judge picks A ${turned.A} times and B ${turned.B} times: the lead has changed sides.`,
            `A prompt wins a question only when the judge picks it in both orders: A ${both.A}, B ${both.B}. On the other ${both.tie} the judge changed its mind with the order, and those are ties.`,
            `Over all ${2 * n} judgments the judge chose the answer it read first ${first.picks} times, ${first.percent}%. One pass measured that habit as much as it measured the prompts.`,
            `Practice variation: give each judgment half a point instead, so that no question is thrown away. A gets ${run.trace.practice.A} points and B ${run.trace.practice.B}.`,
          ], name);
          for (const beat of run.timeline.beats) widest[beat.kind] = Math.max(widest[beat.kind] ?? 0, Number(paceOf(beat).toFixed(1)));
        }
      }
    }
  }
  assert.deepEqual(fits, [0, 0, 1, 2, 2, 5, 9, 15, 8, 33, 29, 29, 34], 'as many as the Python suite finds');
  assert.deepEqual(widest, {intro: 35.2, shipped: 21.2, swap: 28.8, compare: 31.6, bias: 34.5, practice: 28.4});
  assert.ok(Object.values(widest).every((pace) => pace <= 60));
});

test("each further input: its timeline is the lesson's, and every text, with the longest names there may be, is on the canvas and clear of the others when a step rests", () => {
  const shape = (run) => run.timeline.beats.map((beat) => [beat.kind, beat.start, beat.duration]);
  for (const run of further()) assert.deepEqual(shape(run), shape(lessonRun), run.label);
  // Twelve questions of ten letters each, on the lesson's own verdicts.
  const widestRun = runOf({ verdicts: data.verdicts.map(([, aFirst, bFirst], index) => [`refund-${String(index + 1).padStart(3, '0')}`, aFirst, bFirst]) }, 'the longest names');
  assert.equal(widestRun.error, undefined);
  assert.ok(widestRun.data.verdicts.every(([name]) => name.length === MAX_NAME));
  // A character of monospace is taken as 0.6 of the font's size, as the audits take it.
  const boxOf = (item) => {
    const size = parseFloat(item.font);
    const width = item.text.length * 0.6 * size;
    const x0 = item.align === 'center' ? item.x - width / 2 : (item.align === 'right' ? item.x - width : item.x);
    return { x0, x1: x0 + width, y0: item.y - 0.78 * size, y1: item.y + 0.22 * size };
  };
  for (const run of [lessonRun, ...further(), widestRun]) {
    for (const beat of run.timeline.beats) {
      const texts = drawnFor(run, beat.start + beat.duration - 1e-3).texts.filter((item) => item.alpha > 0);
      const boxes = texts.map(boxOf);
      boxes.forEach((box, index) => assert.ok(box.x0 >= 0 && box.x1 <= W - 8 && box.y0 >= 0 && box.y1 <= H, `${run.label}, ${beat.kind}: "${texts[index].text}" is on the canvas`));
      boxes.forEach((one, i) => boxes.slice(i + 1).forEach((other, j) => {
        assert.ok(one.x1 <= other.x0 || other.x1 <= one.x0 || one.y1 <= other.y0 || other.y1 <= one.y0, `${run.label}, ${beat.kind}: "${texts[i].text}" and "${texts[i + 1 + j].text}" are apart`);
      }));
    }
    // What the limit of the names stands on: a name ends by 91 px, before the boxes of the first pass at 110 px.
    const end = drawnFor(run, run.timeline.duration);
    for (const [index, entry] of run.trace.questions.entries()) {
      const name = end.texts.find((item) => item.text === entry.question && near(item.x, 28) && near(item.y, TOP + index * ROW + 13));
      assert.ok(name && boxOf(name).x1 <= 28 + MAX_NAME * 6.3 + 1e-9 && 28 + MAX_NAME * 6.3 < PASS_X[0] - 10, `${run.label}: ${entry.question} ends before the boxes`);
    }
    // The last row ends above the key at 426 px.
    assert.ok(TOP + (run.trace.questions.length - 1) * ROW + BOX_H < 426, `${run.label}: the rows end above the key`);
  }
});

test('each further input: every sampled moment is consistent, and the finished picture holds every row, four counts and the practice line', () => {
  for (const run of further()) {
    const n = run.data.verdicts.length;
    let before = null;
    for (let t = 0; t <= run.timeline.duration; t += 0.2) {
      const at = run.scene(t);
      assert.ok(at.caption.length > 20, `${run.label}: a caption at ${t}`);
      assert.equal(at.rows.length, n);
      const values = [...at.rows.flatMap((row) => [row.first, row.second, row.decided]), at.shipped.alpha, at.turned.alpha, at.both.alpha, at.first.alpha, at.practice];
      for (const value of values) assert.ok(value >= 0 && value <= 1, `${run.label}: in range at ${t}`);
      if (before) values.forEach((value, index) => assert.ok(value >= before[index], `${run.label}: nothing is taken back at ${t}`));
      for (const row of at.rows) {
        if (row.second > 0) assert.equal(row.first, 1, `${run.label}: the second pass follows the first at ${t}`);
        if (row.decided > 0) assert.equal(row.second, 1, `${run.label}: a result needs both passes at ${t}`);
      }
      if (at.first.alpha > 0) assert.equal(at.both.alpha, 1, `${run.label}: at ${t}`);
      before = values;
    }
    const end = run.scene(run.timeline.duration);
    assert.equal(end.finished, true);
    assert.ok(end.rows.every((row) => row.first === 1 && row.second === 1 && row.decided === 1));
    assert.deepEqual([end.shipped, end.turned, end.both], [{ ...run.trace.shipped, alpha: 1 }, { ...run.trace.turned, alpha: 1 }, { ...run.trace.both, alpha: 1 }]);
    assert.deepEqual([end.first.alpha, end.practice, end.practiceTrace], [1, 1, run.trace.practice]);
    // The finished picture writes every question, the position picked in each pass, its result, and every count.
    const drawn = drawnFor(run, run.timeline.duration);
    const written = (text, x, y) => drawn.texts.some((item) => item.text === text && near(item.x, x) && near(item.y, y) && item.alpha === 1);
    run.trace.questions.forEach((entry, index) => {
      const y = TOP + index * ROW;
      assert.ok(written(entry.question, 28, y + 13), `${run.label}: ${entry.question}`);
      assert.ok(written(entry.aFirst === 'A' ? 'first' : 'second', PASS_X[0] + 2 * BOX_W + 16, y + 13), `${run.label}: ${entry.question}, the first pass`);
      assert.ok(written(entry.bFirst === 'B' ? 'first' : 'second', PASS_X[1] + 2 * BOX_W + 16, y + 13), `${run.label}: ${entry.question}, the second pass`);
      assert.ok(written(entry.outcome === 'tie' ? 'tie' : `${entry.outcome} wins`, RESULT_X, y + 13), `${run.label}: ${entry.question}, the result`);
    });
    const { shipped, turned, both, first, practice } = run.trace;
    for (const [text, y] of [[`A ${shipped.A}, B ${shipped.B}`, TOP + 24], [`A ${turned.A}, B ${turned.B}`, TOP + 84], [`A ${both.A}, B ${both.B}, ${both.tie} ties`, TOP + 144],
      [`${first.picks} of ${first.judgments} times (${first.percent}%)`, TOP + 204], [`A ${practice.A}, B ${practice.B}`, TOP + 264]]) {
      assert.ok(written(text, TALLY_X, y), `${run.label}: "${text}"`);
    }
  }
});

test('each further input: in each pass, the box the judge picked fills out of its middle once its pair is on show, question after question', () => {
  for (const run of further()) {
    for (const [pass, kind] of [[0, 'intro'], [1, 'swap']]) {
      const seen = run.trace.questions.map(() => Infinity);
      const sizes = new Set();
      for (const t of momentsOf(run.timeline, kind, 0.02)) {
        const now = run.scene(t);
        const fills = drawnFor(run, t).rects.filter((rect) => rect.color in TINTS && rect.y < 400 && !(rect.w === TOKEN && rect.h === TOKEN)
          && rect.x >= PASS_X[pass] - 1e-9 && rect.x + rect.w <= PASS_X[pass] + 2 * BOX_W + 6 + 1e-9);
        for (const rect of fills) {
          const index = Math.round((rect.y + rect.h / 2 - BOX_H / 2 - TOP) / ROW);
          const row = now.rows[index];
          const [cx, cy] = pickedAt(pass, pickOf(row, pass), TOP + index * ROW);
          assert.ok(closeTo(rect.x + rect.w / 2, cx) && closeTo(rect.y + rect.h / 2, cy), `${run.label}, ${row.question}: only the box picked is filled, out of its middle, at ${t.toFixed(2)}`);
          assert.equal(TINTS[rect.color], pickOf(row, pass), `${run.label}, ${row.question}: in the color of the prompt picked`);
          assert.ok(closeTo(rect.w * BOX_H, rect.h * BOX_W) && rect.w <= BOX_W + 1e-9, `${run.label}: in the shape of its box, and never larger`);
          assert.ok((pass === 0 ? row.first : row.second) > 0, `${run.label}, ${row.question}: its pair is on show`);
          seen[index] = Math.min(seen[index], t);
          if (rect.w < BOX_W - 1e-6) sizes.add(rect.w.toFixed(2));
        }
      }
      assert.ok(seen.every((moment, index) => moment < Infinity && (index === 0 || moment > seen[index - 1])), `${run.label}, pass ${pass + 1}: question after question`);
      assert.ok(sizes.size >= 5, `${run.label}, pass ${pass + 1}: the fills are seen growing: ${sizes.size} sizes`);
    }
  }
});

test('each further input: the picks of a pass go to its count, one token from every question, and the count is written once they have arrived', () => {
  for (const run of further()) {
    for (const [pass, kind, key] of [[0, 'shipped', 'shipped'], [1, 'swap', 'turned']]) {
      const want = run.trace[key];
      let all = false;
      const seen = new Set();
      for (const t of momentsOf(run.timeline, kind, 0.02)) {
        const now = run.scene(t);
        const drawn = drawnFor(run, t);
        const tokens = tokensIn(drawn);
        for (const rect of tokens) {
          const prompt = TINTS[rect.color];
          const point = [rect.x + TOKEN / 2, rect.y + TOKEN / 2];
          const to = countAt(prompt, pass);
          const from = now.rows.map((row, index) => [row, pickedAt(pass, pickOf(row, pass), TOP + index * ROW)]).filter(([row]) => pickOf(row, pass) === prompt).map(([, at]) => at);
          assert.ok(from.some((at) => offLine(point, at, to) < 1e-6 && point[0] >= at[0] - 1e-9 && point[0] <= to[0] + 1e-9), `${run.label}: a token of ${prompt} keeps to the way from a pick of ${prompt} to its count, at ${t.toFixed(2)}`);
          seen.add(point.map((value) => value.toFixed(1)).join());
        }
        if (tokens.length === run.trace.questions.length) {
          all = true;
          assert.deepEqual(['A', 'B'].map((prompt) => tokens.filter((rect) => TINTS[rect.color] === prompt).length), [want.A, want.B], `${run.label}, pass ${pass + 1}: one token for every question, by the prompt it picked`);
        }
        const written = drawn.texts.some((entry) => entry.text === `A ${want.A}, B ${want.B}` && near(entry.x, TALLY_X) && near(entry.y, COUNT_Y[pass]));
        if (written) assert.equal(tokens.length, 0, `${run.label}, pass ${pass + 1}: the count is written once every token has arrived, at ${t.toFixed(2)}`);
        // A question sends its token only once its pick is filled.
        for (const row of now.rows) if (row.counted[pass] > 0) assert.equal(row.picked[pass], 1, `${run.label}, ${row.question}: the pick is filled before its token leaves, at ${t.toFixed(2)}`);
      }
      assert.ok(all, `${run.label}, pass ${pass + 1}: at one moment every question has a token on its way`);
      assert.ok(seen.size > 30, `${run.label}, pass ${pass + 1}: the tokens are seen moving: ${seen.size} places`);
    }
  }
});

test('each further input: the two picks of a question meet at its result, which is written as they meet: one color for a win, two for a tie', () => {
  for (const run of further()) {
    const seen = new Set();
    const met = run.trace.questions.map(() => false);
    for (const t of momentsOf(run.timeline, 'compare', 0.02)) {
      const now = run.scene(t);
      const drawn = drawnFor(run, t);
      const tokens = tokensIn(drawn);
      now.rows.forEach((row, index) => {
        const y = TOP + index * ROW;
        const [target] = resultAt(y);
        const mine = tokens.filter((rect) => closeTo(rect.y + TOKEN / 2, y + BOX_H / 2));
        const result = drawn.texts.find((entry) => near(entry.x, RESULT_X) && near(entry.y, y + 13));
        if (mine.length > 0) {
          assert.equal(mine.length, 2, `${run.label}, ${row.question}: both picks are on their way together, at ${t.toFixed(2)}`);
          assert.deepEqual(mine.map((rect) => TINTS[rect.color]), [row.aFirst, row.bFirst], `${run.label}, ${row.question}: the pick of each pass`);
          mine.forEach((rect, pass) => {
            const x = rect.x + TOKEN / 2;
            assert.ok(x >= pickedAt(pass, pickOf(row, pass), y)[0] - 1e-9 && x <= target + 1e-9, `${run.label}, ${row.question}: pass ${pass + 1} keeps between its pick and the result`);
            seen.add(x.toFixed(1));
          });
          met[index] = true;
          if (result) assert.ok(mine.every((rect) => Math.abs(rect.x + TOKEN / 2 - target) < 2), `${run.label}, ${row.question}: the result is written only as the picks meet, at ${t.toFixed(2)}`);
        }
        if (result) assert.equal(result.text, row.aFirst === row.bFirst ? `${row.aFirst} wins` : 'tie', `${run.label}, ${row.question}: a win when the two picks are one prompt, else a tie`);
      });
    }
    assert.ok(met.every(Boolean), `${run.label}: the picks of every question meet`);
    assert.ok(seen.size > 30, `${run.label}: the picks are seen on their way: ${seen.size} places`);
  }
});
