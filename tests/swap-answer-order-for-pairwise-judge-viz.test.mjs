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
