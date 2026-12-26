// The lesson animation must replay the real calls: its trace is compared with
// the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, percentile, waitedShipped, waited, replies, work, totalWork, xOf, rowY, CLOCK_END, W, H } from '../scenarios/hedge-a-slow-request-after-a-delay/visuals/hedgedRequestsModel.js';

const at = (relative) => new URL(`../scenarios/hedge-a-slow-request-after-a-delay/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(at('calls.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(at('expected-trace.json'), 'utf8'));
const output = fs.readFileSync(at('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(at('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const { calls: CALLS, timeout: TIMEOUT, share: SHARE } = data;
const FIRSTS = CALLS.map(([first]) => first);
const DELAY = 0.44;
const near = (one, other) => Math.abs(one - other) < 1e-9;
const two = (value) => Math.round(value * 100) / 100;
// The reply another way: the first answer among the events of the call, in the order of the clock.
function replyAnotherWay(first, second, delay) {
  const events = [[first, 'answer']];
  if (first > delay) events.push([delay + second, 'answer']);
  return events.sort((one, other) => one[0] - other[0])[0][0];
}
// A context that writes down the text and the rectangles that are drawn, with their color and how solid they are.
function recorder() {
  const calls = new Set();
  const written = [];
  const rects = [];
  const state = { globalAlpha: 1 };
  const ctx = new Proxy({}, {
    get: (target, name) => (name === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(name));
      if (name === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle });
      if (name === 'fillRect') rects.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.fillStyle, alpha: state.globalAlpha });
      return undefined;
    }),
    set: (target, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written, rects };
}

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual([percentile(FIRSTS, 50), percentile(FIRSTS, SHARE), percentile(FIRSTS, 95), percentile(FIRSTS, 100), percentile(FIRSTS, 0), percentile(FIRSTS, 6)], [0.35, 0.44, 2.4, 5.2, 0.27, 0.28]);
  assert.deepEqual([waitedShipped(2.4, 0.34, 3), waitedShipped(3, 0.34, 3), two(waitedShipped(5.2, 0.41, 3))], [2.4, 3, 3.41]);
  assert.deepEqual([waited(0.31, 0.36, DELAY), two(waited(2.4, 0.34, DELAY)), waited(0.6, 0.5, DELAY), waited(2.4, 0.34, 0), waited(5.2, 6, DELAY)], [0.31, 0.78, 0.6, 0.34, 5.2]);
  for (const [first, second] of CALLS) for (const delay of [0, 0.2, DELAY, 1, 3, 10]) assert.ok(near(waited(first, second, delay), replyAnotherWay(first, second, delay)), `${first} ${second} ${delay}`);
  const [old, oldAttempts] = replies(CALLS, waitedShipped, TIMEOUT);
  const [now, nowAttempts] = replies(CALLS, waited, DELAY);
  assert.deepEqual([oldAttempts, nowAttempts, replies(CALLS, waited, 0)[1], replies([], waited, DELAY)], [21, 22, 40, [[], 0]]);
  assert.deepEqual(old.map(two), [...FIRSTS.slice(0, 13), 3.41, ...FIRSTS.slice(14)]);
  assert.deepEqual(now.map(two), [...FIRSTS.slice(0, 6), 0.78, ...FIRSTS.slice(7, 13), 0.85, ...FIRSTS.slice(14)]);
  assert.deepEqual([two(work(2.4, 0.34, DELAY)), two(work(0.6, 0.5, DELAY)), work(0.31, 0.36, DELAY), work(0.44, 0.31, DELAY), two(totalWork(CALLS, DELAY)), two(totalWork(CALLS, 100))], [1.12, 0.76, 0.31, 0.44, 8.69, 13.91]);
  assert.deepEqual([CALLS.length, CALLS[6], CALLS[13]], [20, [2.4, 0.34], [5.2, 0.41]], 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty-one seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['intro', 'shipped', 'delay', 'hedge', 'tail', 'cost', 'practice']);
});

test('captions state the measured results, in the names the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['20 calls, one line each',
    '18 answer within 0.44 seconds; call 7 takes 2.40, and call 14 takes 5.20',
    'Call 7 waits its 2.40 in full; call 14 is dropped at 3.00 and answered at 3.41',
    'a delay where 90 in a hundred first attempts have answered: 0.44 seconds',
    'call 7 after 0.78 seconds, call 14 after 0.85',
    'the median stays 0.35. The 95th percentile falls from 2.40 to 0.78, and the slowest reply from 3.41 to 0.85',
    'The price is one attempt: 22 for the 20 calls, where the timeout made 21',
    'The 20 calls then cost 8.69 replica seconds, not 14.66']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ['20 calls; 90 in a hundred first attempts answer within 0.44 seconds, and the slowest takes 5.20',
    'as shipped, a timeout of 3.00       0.35    2.40     3.41        21',
    'with the rule, a delay of 0.44      0.35    0.78     0.85        22',
    'call 7: the first attempt takes 2.40; the reply comes after 2.40 as shipped, 0.78 with the rule',
    'call 14: the first attempt takes 5.20; the reply comes after 3.41 as shipped, 0.85 with the rule']) assert.ok(output.includes(printed), printed);
  for (const printed of ['   7    2.40    0.34    0.78   1.12, not 2.74', '20 calls cost 8.69 replica seconds with the losing attempt stopped, and 14.66 with both run to their end',
    'one attempt for each call, and no second one, costs 13.91']) assert.ok(practiceOutput.includes(printed), printed);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('the calls run on one clock first, then what shipped, the delay, and the second attempts', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where = `at ${t.toFixed(2)}`;
    for (const row of now.rows) {
      assert.ok(near(row.grown, Math.min(row.first, now.clock)), `every first attempt is as long as the clock has run ${where}`);
      if (row.dropped > 0 || row.shippedSecond > 0) assert.ok(now.timeoutLine === 1 && row.first > TIMEOUT, `only a call beyond the timeout is dropped, once the timeout is drawn ${where}`);
      if (row.shippedSecond > 0) assert.equal(row.dropped, 1, `the first attempt is dropped before the second one starts ${where}`);
      if (row.shippedMark > 0) assert.ok(row.secondSent && now.rows.every((each) => each.first <= TIMEOUT || each.shippedSecond === 1), `the replies as shipped are marked after the second attempt has answered ${where}`);
      if (row.hedge > 0) assert.ok(now.delayLine === 1 && row.secondSent, `a second attempt starts at the delay, for a call that has no answer by then ${where}`);
      if (row.ruleMark > 0) assert.equal(row.hedge, 1, where);
      if (row.passed > 0) assert.equal(row.ruleMark, 1, `the rest of the first attempt fades after the reply is marked ${where}`);
    }
    if (now.clock > 0) assert.equal(now.axes, 1, `the clock has its axis before it runs ${where}`);
    if (now.timeoutLine > 0) assert.equal(now.clock, CLOCK_END, `the calls have run before the timeout is drawn ${where}`);
    if (now.shippedLine > 0) assert.ok(now.rows.every((row) => !row.secondSent || row.shippedMark === 1), where);
    if (now.delayLine > 0) assert.equal(now.shippedLine, 1, `what shipped is told in full before the rule begins ${where}`);
    if (now.ruleLine > 0) assert.ok(now.rows.every((row) => !row.secondSent || row.passed === 1), where);
    if (now.tailLine > 0) assert.equal(now.ruleLine, 1, where);
    if (now.costLine > 0) assert.equal(now.tailLine, 1, where);
    if (now.practiceLine > 0) assert.equal(now.costLine, 1, where);
  }
  const running = scene(beatOf('intro').start + 2.0);
  assert.ok(running.clock > 2 && running.clock < 3.5, 'half way through the opening the clock is between two and three and a half seconds');
  assert.deepEqual(running.rows.filter((row) => row.grown < row.first).map((row) => row.number), [14], 'and only call 14 is still running');
  const told = scene(beatOf('delay').start + 3.0);
  assert.deepEqual([told.delayLine, told.rows.some((row) => row.hedge > 0)], [1, false], 'the delay has a step to itself');
});

test('every bar is drawn at its seconds, and the marks are those of the functions', () => {
  const end = scene(timeline.duration);
  assert.deepEqual(end.rows.map((row) => [row.number, row.first, row.second]), CALLS.map((call, place) => [place + 1, ...call]));
  const { ctx, rects } = recorder();
  drawScene(ctx, end);
  const inPlot = rects.filter((rect) => rect.y > 40 && rect.y < 304);
  for (const [place, [first]] of CALLS.entries()) {
    const y = rowY(place) - 3;
    const parts = inPlot.filter((rect) => rect.color === '#8696b8' && rect.h === 5 && near(rect.y, y)).sort((one, other) => one.x - other.x);
    assert.ok(near(parts[0].x, xOf(0)), `call ${place + 1} starts at zero`);
    for (let index = 1; index < parts.length; index += 1) assert.ok(near(parts[index].x, parts[index - 1].x + parts[index - 1].w), 'the parts of a first attempt join');
    const last = parts[parts.length - 1];
    assert.ok(near(last.x + last.w, xOf(first)), `call ${place + 1} is as long as its first attempt`);
    const solid = parts.filter((rect) => rect.alpha === 1);
    assert.ok(solid.length === 1 && near(solid[0].x + solid[0].w, xOf(trace.calls[place].rule)), `call ${place + 1} is solid up to its reply with the rule`);
    assert.equal(parts.length, first > DELAY ? 2 : 1, 'one piece for a usual call, and a solid and a faint one for a slow call');
    for (const faint of parts.filter((rect) => rect.alpha < 1)) assert.ok(near(faint.alpha, 0.35), 'what is not waited for is faint');
  }
  const seconds = (color) => inPlot.filter((rect) => rect.color === color && rect.h === 3).map((rect) => [rect.y, rect.x, rect.w]);
  const same = (got, want) => assert.ok(got.length === want.length && got.every((row, index) => row.every((value, place) => near(value, want[index][place]))), JSON.stringify([got, want]));
  same(seconds('#e2606c'), [[rowY(13) + 3, xOf(TIMEOUT), 0.41 * 150]]);
  same(seconds('#62d98a'), [[rowY(6) + 3, xOf(DELAY), 0.34 * 150], [rowY(13) + 3, xOf(DELAY), 0.41 * 150]]);
  const marks = (color) => inPlot.filter((rect) => rect.color === color && rect.w === 2 && rect.h === 12).map((rect) => [rect.y, rect.x]);
  same(marks('#e2606c'), [[rowY(6) - 5, xOf(2.4)], [rowY(13) - 5, xOf(3.41)]]);
  same(marks('#62d98a'), [[rowY(6) - 5, xOf(0.78)], [rowY(13) - 5, xOf(0.85)]]);
  assert.ok(xOf(0.85) < xOf(2.4) && xOf(DELAY) > xOf(Math.max(...FIRSTS.filter((first) => first < 1))) - 1e-9, 'the delay stands at the end of the longest short line');
  assert.ok(CALLS.every(([first], place) => xOf(first) < W - 40 && rowY(place) > 50 && rowY(place) < 300));
  const early = recorder();
  drawScene(early.ctx, scene(beatOf('shipped').start + 0.2));
  const bars = early.rects.filter((rect) => rect.color === '#8696b8' && rect.h === 5 && rect.y < 304);
  assert.equal(bars.length, 20, 'before anything is dropped or passed, every first attempt is one piece');
  assert.ok(bars.every((rect, place) => near(rect.x + rect.w, xOf(CALLS[place][0])) && rect.alpha === 1));
});

test('the final scene holds the calls, both ways of waiting, and the practice line', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual([end.axes, end.timeoutLine, end.delayLine, end.shippedLine, end.ruleLine, end.tailLine, end.costLine, end.practiceLine], Array(8).fill(1));
  assert.equal(end.clock, CLOCK_END);
  for (const row of end.rows) {
    assert.equal(row.grown, row.first);
    assert.deepEqual([row.hedge, row.ruleMark, row.passed, row.shippedMark], Array(4).fill(row.secondSent ? 1 : 0));
    assert.deepEqual([row.dropped, row.shippedSecond], Array(2).fill(row.first > TIMEOUT ? 1 : 0));
  }
  assert.deepEqual(end.rows.filter((row) => row.secondSent).map((row) => [row.number, row.shipped, row.rule]), [[7, 2.4, 0.78], [14, 3.41, 0.85]]);
  assert.deepEqual([end.shipped, end.rule, end.practice, end.delay, end.timeout],
    [{ median: 0.35, p95: 2.4, slowest: 3.41, attempts: 21 }, { median: 0.35, p95: 0.78, slowest: 0.85, attempts: 22 }, { stopped: 8.69, full: 14.66, single: 13.91 }, 0.44, 3]);
});

test('every sampled moment is consistent: twenty rows, values in range, and steps that only add', () => {
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    assert.ok(now.caption.length > 20, `caption at ${t}`);
    assert.equal(now.rows.length, 20);
    const values = [now.axes, now.timeoutLine, now.delayLine, now.shippedLine, now.ruleLine, now.tailLine, now.costLine, now.practiceLine,
      ...now.rows.flatMap((row) => [row.dropped, row.shippedSecond, row.shippedMark, row.hedge, row.ruleMark, row.passed])];
    for (const value of values) assert.ok(value >= 0 && value <= 1);
    assert.ok(now.clock >= 0 && now.clock <= CLOCK_END);
    const all = [...values, now.clock, ...now.rows.map((row) => row.grown)];
    if (before) all.forEach((value, index) => assert.ok(value >= before[index], `nothing is taken back at ${t}`));
    before = all;
  }
  assert.ok(scene(0).rows.every((row) => row.grown === 0));
});

test('drawScene writes the results into the finished picture, and runs against a bare 2D context at sampled moments', () => {
  const { ctx, calls, written } = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  written.length = 0;
  drawScene(ctx, scene(timeline.duration));
  for (const needed of ['fillRect', 'fillText']) assert.ok(calls.has(needed), needed);
  const texts = written.map((entry) => entry.text);
  for (const text of ['call', 'seconds', '0.00', '5.00', 'timeout 3.00', 'delay 0.44',
    'as shipped, a timeout of 3.00: median 0.35, p95 2.40, slowest 3.41, 21 attempts',
    'with the rule, a delay of 0.44: median 0.35, p95 0.78, slowest 0.85, 22 attempts',
    'the median stays 0.35; the 95th percentile falls from 2.40 to 0.78, the slowest reply from 3.41 to 0.85',
    'the price: 1 attempt more, 22 where the timeout made 21',
    'practice: with the losing attempt stopped, 8.69 replica seconds, not 14.66',
    'first attempt', 'second attempt as shipped', 'second attempt with the rule', 'the reply of a slow call']) assert.ok(texts.includes(text), text);
  for (let number = 1; number <= 20; number += 1) assert.equal(texts.filter((text) => text === String(number)).length, 1, `call ${number} is numbered once`);
  const timeoutLabel = written.find((entry) => entry.text === 'timeout 3.00');
  const delayLabel = written.find((entry) => entry.text === 'delay 0.44');
  assert.deepEqual([timeoutLabel.x, delayLabel.x, timeoutLabel.color, delayLabel.color], [xOf(3) + 6, xOf(0.44) + 6, '#e2606c', '#62d98a']);
});
