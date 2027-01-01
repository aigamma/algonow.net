// The lesson animation must replay the real calls: its trace is compared with
// the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, percentile, waitedShipped, waited, replies, work, totalWork, xOf, rowY, CLOCK_END, W, H } from '../scenarios/hedge-a-slow-request-after-a-delay/visuals/hedgedRequestsModel.js';
import { DROP, CLOSE_IN, COLOR, ROW_TOP, AXIS_Y, spanBox, markBox } from '../scenarios/hedge-a-slow-request-after-a-delay/visuals/hedgedRequestsModel.js';
import { near as within, motionRecorder } from './helpers/lesson-motion.mjs';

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

// ---------------------------------------------------------------- motion

// The recorder of the moving figures, measuring text as the QA recorder does (six pixels a character).
const measureText = (text) => ({ width: String(text).length * 6 });
const drawnAt = (seconds) => {
  const out = motionRecorder(W, H);
  const ctx = new Proxy(out.ctx, { get: (target, key) => (key === 'measureText' ? measureText : target[key]), set: (target, key, value) => { target[key] = value; return true; } });
  drawScene(ctx, scene(seconds));
  return out;
};
const rising = (values, what) => values.forEach((value, step) => step === 0 || assert.ok(value >= values[step - 1] - 1e-9, `${what} only goes one way`));
const distinct = (values) => new Set(values.map((value) => value.toFixed(2))).size;
// Every 0.02 s of a step, and its very last moment.
const framesIn = (beat) => {
  const out = [];
  for (let t = beat.start; t < beat.start + beat.duration - 1e-6; t += 0.02) out.push([t, drawnAt(t)]);
  out.push([beat.start + beat.duration - 1e-6, drawnAt(beat.start + beat.duration - 1e-6)]);
  return out;
};
// A text that drops (or, with `below`, rises) DROP px into its place and settles there; gives when it was first seen.
const comesIn = (frames, find, rest, what, below = false) => {
  const items = frames.map(([t, drawn]) => [t, drawn.texts.find((item) => item.alpha > 0 && find(item))]).filter(([, item]) => item);
  const values = items.map(([, item]) => item.y);
  assert.ok(values.length > 0, `${what} is drawn`);
  rising(below ? values.map((y) => -y) : values, what);
  assert.ok(distinct(values) >= 5 && within(values[0], rest + (below ? DROP : -DROP), 1) && within(values[values.length - 1], rest), `${what} comes ${DROP} px into place`);
  return items[0][0];
};
// A ring path that closes in on its box from CLOSE_IN px out, in its colour; gives when it was first seen.
const ringCloses = (frames, color, box, what) => {
  const own = (drawn) => drawn.paths.find((item) => item.kind === 'stroke' && item.color === color && item.alpha > 0 && within((item.box[0] + item.box[2]) / 2, box[0] + box[2] / 2, 1e-6) && within((item.box[1] + item.box[3]) / 2, box[1] + box[3] / 2, 1e-6) && within(item.box[3] - item.box[1] - (item.box[2] - item.box[0]), box[3] - box[2], 1e-6));
  const widths = frames.map(([, drawn]) => own(drawn)).filter(Boolean).map((item) => item.box[2] - item.box[0]);
  assert.ok(widths.length > 0, `${what} is ringed`);
  rising(widths.map((w) => -w), `the ring on ${what}`);
  assert.ok(distinct(widths) >= 5 && within(widths[0], box[2] + 2 * CLOSE_IN, 0.6) && within(widths[widths.length - 1], box[2]), `the ring on ${what} is seen closing in`);
  return frames.find(([, drawn]) => own(drawn))[0];
};
// A reply mark (2 px wide) in a colour on a call's row: it grows from its middle to 12 px.
const markGrows = (frames, color, place, seconds, what) => {
  const marks = frames.map(([, drawn]) => drawn.rects.find((item) => item.color === color && item.w === 2 && within(item.x, xOf(seconds)) && item.y < AXIS_Y)).filter(Boolean);
  rising(marks.map((item) => item.h), what);
  assert.ok(distinct(marks.map((item) => item.h)) >= 5 && within(marks.at(-1).h, 12) && marks.every((item) => Math.abs(item.y + item.h / 2 - (rowY(place) + 1)) < 1e-9), `${what} grows from its middle to 12 px`);
};
const slowCalls = trace.slow.map((number) => [number - 1, trace.calls[number - 1], number]);

test('once the clock has drawn every call, rings close on the two slow calls, one after the other', () => {
  const frames = framesIn(beatOf('intro'));
  const ringed = slowCalls.map(([place, call, number]) => ringCloses(frames, COLOR.ink, spanBox(place, 0, call.first), `call ${number}`));
  rising(ringed, 'call 7, then call 14');
  assert.equal(distinct(ringed), 2);
  assert.ok(scene(ringed[0]).rows.every((row) => row.grown === row.first), 'every call is drawn in full first');
});

test('as shipped: the timeout line is drawn down as its label drops in, rings close on the call waited for in full and then on the part of the other that is dropped, the reply marks grow, and the numbers rise in', () => {
  const frames = framesIn(beatOf('shipped'));
  const lows = frames.map(([, drawn]) => drawn.rects.filter((item) => item.color === COLOR.red && item.w === 1 && within(item.x, xOf(TIMEOUT)))).filter((dashes) => dashes.length).map((dashes) => Math.max(...dashes.map((item) => item.y + item.h)));
  rising(lows, 'the timeout line');
  assert.ok(distinct(lows) >= 5 && lows[0] < ROW_TOP + 40 && within(lows.at(-1), AXIS_Y - 4), 'the timeout line is seen drawn down to the axis');
  comesIn(frames, (item) => item.text === `timeout ${TIMEOUT.toFixed(2)}`, ROW_TOP - 12, 'the timeout label');
  const [[seven, waitedCall], [fourteen, droppedCall]] = slowCalls;
  assert.ok(waitedCall.first <= TIMEOUT && droppedCall.first > TIMEOUT);
  const full = ringCloses(frames, COLOR.red, spanBox(seven, 0, waitedCall.first), 'call 7, waited for in full');
  const dropped = ringCloses(frames, COLOR.red, spanBox(fourteen, TIMEOUT, droppedCall.first), 'the part of call 14 that is dropped');
  assert.ok(full < dropped, 'the call waited for, then the call dropped');
  for (const [place, call, number] of slowCalls) markGrows(frames, COLOR.red, place, call.shipped, `the reply as shipped of call ${number}`);
  comesIn(frames, (item) => item.text.startsWith('as shipped, a timeout of'), 352, 'the numbers as shipped', true);
});

test('a green line sweeps out to the delay counting the first attempts that have answered, 18 of 20 at 0.44, and then the dotted delay line is drawn down as its label drops in', () => {
  const frames = framesIn(beatOf('delay'));
  const sweeps = frames.map(([t, drawn]) => [t, drawn.rects.find((item) => item.color === COLOR.green && item.w === 1 && within(item.h, AXIS_Y - ROW_TOP + 8)), drawn.texts.find((item) => item.text.endsWith(' answered'))]).filter(([, line]) => line);
  rising(sweeps.map(([, line]) => line.x), 'the sweep');
  assert.ok(distinct(sweeps.map(([, line]) => line.x)) >= 5 && within(sweeps.at(-1)[1].x, xOf(DELAY)), 'the sweep is seen going out to the delay');
  for (const [, line, count] of sweeps) {
    const seconds = (line.x - xOf(0)) / (xOf(1) - xOf(0));
    assert.equal(count.text, `${FIRSTS.filter((first) => first <= seconds + 1e-9).length} of ${FIRSTS.length} answered`, 'the count is of the first attempts that have answered by the line');
    assert.ok(within(count.x, line.x + 6));
  }
  assert.equal(sweeps.at(-1)[2].text, '18 of 20 answered');
  assert.equal(Math.ceil(SHARE * FIRSTS.length / 100), 18, 'the 18th answer of 20 is where 90 in a hundred have answered');
  const dashed = frames.find(([, drawn]) => drawn.rects.some((item) => item.color === COLOR.green && item.w === 1 && item.h <= 4))[0];
  assert.ok(dashed > sweeps.at(-1)[0], 'the dotted line comes once the sweep has made its count');
  comesIn(frames, (item) => item.text === `delay ${DELAY.toFixed(2)}`, ROW_TOP - 12, 'the delay label');
});

test('with the rule each green reply mark grows from its middle under a ring, call 7 then call 14, and the numbers with the rule rise in', () => {
  const frames = framesIn(beatOf('hedge'));
  const ringed = slowCalls.map(([place, call, number]) => {
    markGrows(frames, COLOR.green, place, call.rule, `the reply with the rule of call ${number}`);
    return ringCloses(frames, COLOR.green, markBox(place, call.rule), `the reply with the rule of call ${number}`);
  });
  rising(ringed, 'call 7, then call 14');
  assert.equal(distinct(ringed), 2);
  comesIn(frames, (item) => item.text.startsWith('with the rule, a delay of'), 370, 'the numbers with the rule', true);
});

test('the p95 and the slowest reply are calls 7 and 14: each reply slides from where it came as shipped to where it comes with the rule, under a ring, as the line saying so rises in', () => {
  const frames = framesIn(beatOf('tail'));
  comesIn(frames, (item) => item.text.startsWith('the median stays'), 388, 'the tail line', true);
  const sorted = (key) => trace.calls.map((call) => call[key]).sort((one, other) => one - other);
  assert.deepEqual([sorted('shipped')[18], sorted('shipped')[19], sorted('rule')[18], sorted('rule')[19]], [trace.calls[6].shipped, trace.calls[13].shipped, trace.calls[6].rule, trace.calls[13].rule], 'the 19th and 20th replies are those of calls 7 and 14, both ways');
  assert.deepEqual([trace.shipped.p95, trace.shipped.slowest, trace.rule.p95, trace.rule.slowest], [2.4, 3.41, 0.78, 0.85]);
  let previous = 0;
  for (const [place, call, number] of slowCalls) {
    const xs = frames.map(([, drawn]) => drawn.rects.find((item) => item.color === COLOR.ink && item.w === 2 && item.h === 12 && within(item.y, rowY(place) - 5))).filter(Boolean).map((item) => item.x);
    rising(xs.map((x) => -x), `the reply of call ${number}`);
    assert.ok(distinct(xs) >= 5 && xs[0] > xOf(call.shipped) - 30 && xs.at(-1) < xOf(call.rule) + 30, `the reply of call ${number} is seen sliding from ${call.shipped} to ${call.rule}`);
    const ringed = ringCloses(frames, COLOR.green, markBox(place, call.rule), `the reply with the rule of call ${number}`);
    assert.ok(ringed > previous, 'call 7, then call 14');
    previous = ringed;
  }
});

test('the price: a ring on the one second attempt the timeout made, then on the two the rule makes, as the line saying so rises in', () => {
  const frames = framesIn(beatOf('cost'));
  comesIn(frames, (item) => item.text.startsWith('the price:'), 406, 'the price line', true);
  const [, [fourteen, droppedCall]] = slowCalls;
  const red = ringCloses(frames, COLOR.red, spanBox(fourteen, TIMEOUT, TIMEOUT + droppedCall.second, 0, 9), 'the second attempt as shipped');
  const green = slowCalls.map(([place, call, number]) => ringCloses(frames, COLOR.green, spanBox(place, DELAY, DELAY + call.second, 0, 9), `the second attempt with the rule of call ${number}`));
  rising([red, ...green], 'the one attempt as shipped, then the two with the rule');
  assert.equal(distinct([red, ...green]), 3);
  assert.deepEqual([trace.shipped.attempts - CALLS.length, trace.rule.attempts - CALLS.length], [1, 2]);
});

test('the practice rings what each losing attempt would have gone on to run, which adds up to the replica seconds saved, as the line saying so rises in', () => {
  const frames = framesIn(beatOf('practice'));
  comesIn(frames, (item) => item.text.startsWith('practice:'), 424, 'the practice line', true);
  const ringed = slowCalls.map(([place, call, number]) => ringCloses(frames, COLOR.amber, spanBox(place, call.rule, call.first), `what the losing attempt of call ${number} would have run`));
  rising(ringed, 'call 7, then call 14');
  assert.equal(distinct(ringed), 2);
  const saved = slowCalls.reduce((sum, [, call]) => sum + call.first - call.rule, 0);
  assert.ok(Math.abs(saved - (trace.practice.full - trace.practice.stopped)) < 1e-9, `the ringed lengths add up to ${saved}, the replica seconds saved`);
});

test('every step ends on its own picture: no ring, no sweep or count, no sliding reply, every reply mark whole and every text at rest', () => {
  const rests = new Set([30, ROW_TOP - 12, AXIS_Y + 16, 352, 370, 388, 406, 424, 464, ...CALLS.map((call, place) => rowY(place) + 4)].map((y) => y.toFixed(6)));
  for (const beat of timeline.beats) {
    const drawn = drawnAt(beat.start + beat.duration - 1e-6);
    assert.equal(drawn.paths.length, 0, `no ring at the end of ${beat.kind}`);
    assert.ok(!drawn.texts.some((item) => item.text.endsWith(' answered')) && !drawn.rects.some((item) => item.w === 1 && item.h > 4 && item.y < AXIS_Y), `no sweep at the end of ${beat.kind}`);
    assert.ok(!drawn.rects.some((item) => item.color === COLOR.ink && item.w === 2), `no sliding reply at the end of ${beat.kind}`);
    for (const item of drawn.rects.filter((rect) => rect.w === 2 && rect.y < AXIS_Y)) assert.ok(within(item.h, 12), `reply marks whole at the end of ${beat.kind}`);
    for (const item of drawn.texts) assert.ok(rests.has(item.y.toFixed(6)), `"${item.text}" in place at the end of ${beat.kind}`);
  }
});
// ---------------------------------------------------------- further inputs

// After each rest the figure replays two further sets of twenty calls (alternate-inputs.json): a retrieval service that
// asks one shard of a vector index for the nearest chunks of each query, whose calls 4 and 17 are slow, with a timeout of
// 3.50 seconds; then a transcription service that sends each voice note to one replica of a speech model, whose calls 11
// and 12 are slow, on neighboring lines, with a timeout of 2.50. Their traces (alternate-traces.json) are what the Python
// suite derives from the real functions. The tests below hold each to what the lesson's own calls are held to, against
// what is worked out here apart from the model: every second in whole hundredths, the delay where the share of first
// attempts has answered, the slow calls, each reply as shipped and with the rule, the median, the tail and the attempts
// both ways, the replica seconds of the practice, and the captions and the texts of the figure written from them.
import { createHash } from 'node:crypto';
import { ease, ramp } from '../src/viz/lessonMotion.js';
import { frame, micro } from './helpers/lesson-motion.mjs';
import { PREFIX, FIELDS, CALLS as COUNT, SLOW, CHAR, ASCENT, DESCENT, GAP, MARK, DOTTED, RIGHT, LEFT, X0, PER_SECOND, ROW_STEP, pictureOf, textBox, apart }
  from '../scenarios/hedge-a-slow-request-after-a-delay/visuals/hedgedRequestsModel.js';

const ALTERNATES = JSON.parse(fs.readFileSync(at('alternate-inputs.json'), 'utf8'));
const ALTERNATE_TRACES = JSON.parse(fs.readFileSync(at('alternate-traces.json'), 'utf8'));
const replayOf = (input, stored, label) => {
  const built = buildTrace(input);
  const laid = buildTimeline(built);
  return { label, data: input, trace: built, stored, timeline: laid, at: (seconds) => sceneAt(laid, built, input, seconds) };
};
const lessonReplay = replayOf(data, expected, "the lesson's calls");
const FURTHER_LABELS = ['the index shard', 'the voice notes'];
const further = () => ALTERNATES.map((input, index) => replayOf(input, ALTERNATE_TRACES[index], FURTHER_LABELS[index]));
const beatIn = (replay, kind) => replay.timeline.beats.find((beat) => beat.kind === kind);
const drawnFor = (replay, seconds) => frame(W, H, replay.at, drawScene, seconds);
const KINDS = ['intro', 'shipped', 'delay', 'hedge', 'tail', 'cost', 'practice'];
const INK_COLOR = '#e9edf6', DIM_COLOR = '#9aa5bd', BG_COLOR = '#0d1119', GRID_COLOR = '#1d2638';
const GREEN_COLOR = '#62d98a', AMBER_COLOR = '#f0b94b', RED_COLOR = '#e2606c', BAR_COLOR = '#8696b8';
const TITLE = 'twenty calls on one clock: as shipped, and with a second attempt after a delay';
const KEY_TEXTS = [['first attempt', LEFT + 26], ['second attempt as shipped', LEFT + 176], ['second attempt with the rule', LEFT + 402], ['the reply of a slow call', LEFT + 642]];
const LINE_KINDS = ['shipped', 'rule', 'tail', 'cost', 'practice'];
const close = (one, other, tolerance = 1e-6) => Math.abs(one - other) <= tolerance;

// Seconds as the whole number of hundredths their writing names: 2.4 is 240 hundredths, and 0.05 is 5. The limits hold
// each to two decimals, so its shortest writing has no more; from 1e21 up, where that writing has an exponent, every
// double is a whole number. Such seconds are written back from their hundredths with no rounding at all.
const hundredthsOf = (value) => {
  if (value >= 1e21) return value * 100;
  const [whole, part = ''] = String(value).split('.');
  return Number(whole) * 100 + Number(part.padEnd(2, '0'));
};
const writtenOf = (units) => `${Math.floor(units / 100)}.${String(units % 100).padStart(2, '0')}`;
const inSeconds = (units) => units / 100;
// The smallest of the values with at least `share` in a hundred of them at or below it, found by counting.
const rankOf = (values, share) => [...values].sort((one, other) => one - other).find((value, _, sorted) => sorted.filter((other) => other <= value).length * 100 >= share * sorted.length);
// Everything the figure shows of a set of calls, worked out here apart from the model, in whole hundredths: the delay,
// where `share` in a hundred first attempts have answered; the calls slower than it; each reply as shipped (the first
// attempt if it ends by the timeout, or else the timeout and a second attempt) and with the rule (the first attempt if it
// ends by the delay, or else whichever of it and a second attempt sent at the delay answers first); the median, the 95th
// percentile, the slowest reply and the attempts both ways; and the replica seconds of the practice: with the losing
// attempt stopped at the reply, with both run to their end, and with one attempt for each call.
const workedOut = (input) => {
  const timeout = hundredthsOf(input.timeout);
  const calls = input.calls.map(([first, second], place) => ({ number: place + 1, place, first: hundredthsOf(first), second: hundredthsOf(second) }));
  const delay = rankOf(calls.map((call) => call.first), input.share);
  const shippedOf = (call) => (call.first <= timeout ? call.first : timeout + call.second);
  const ruleOf = (call) => (call.first <= delay ? call.first : Math.min(call.first, delay + call.second));
  const numbersOf = (replies, attempts) => ({ median: rankOf(replies, 50), p95: rankOf(replies, 95), slowest: Math.max(...replies), attempts });
  const slow = calls.filter((call) => call.first > delay);
  return {
    timeout, share: input.share, delay, calls, slow, usual: calls.length - slow.length, shippedOf, ruleOf,
    shipped: numbersOf(calls.map(shippedOf), calls.length + calls.filter((call) => call.first > timeout).length),
    rule: numbersOf(calls.map(ruleOf), calls.length + slow.length),
    practice: {
      stopped: calls.reduce((sum, call) => sum + (call.first <= delay ? call.first : 2 * ruleOf(call) - delay), 0),
      full: calls.reduce((sum, call) => sum + call.first + (call.first > delay ? call.second : 0), 0),
      single: calls.reduce((sum, call) => sum + call.first, 0),
    },
  };
};
const numbersIn = (set) => ({ median: inSeconds(set.median), p95: inSeconds(set.p95), slowest: inSeconds(set.slowest), attempts: set.attempts });
const traceHolds = (built, input, label) => {
  const w = workedOut(input);
  assert.deepEqual(built, {
    timeout: input.timeout, share: input.share, delay: inSeconds(w.delay),
    calls: w.calls.map((call) => ({ first: inSeconds(call.first), second: inSeconds(call.second), secondSent: call.first > w.delay, shipped: inSeconds(w.shippedOf(call)), rule: inSeconds(w.ruleOf(call)) })),
    slow: w.slow.map((call) => call.number),
    shipped: numbersIn(w.shipped), rule: numbersIn(w.rule),
    practice: { stopped: inSeconds(w.practice.stopped), full: inSeconds(w.practice.full), single: inSeconds(w.practice.single) },
  }, `${label}: the trace, worked out again in whole hundredths`);
};

// The clock, written here again: 150 px a second from 62 px, as the model reckons it from the seconds, and the line of
// each call 12.4 px below the one before, from 60 px; the clock runs to 5.40.
const xAt = (units) => 62 + (units / 100) * 150;
const lineAt = (place) => 60 + place * 12.4;
const CLOCK = 540;
// The box a ring closes on: around the seconds `from` to `to` of a call's line, from `top` to `bottom` px about it; and
// around a reply at `seconds`.
const spanAt = (place, from, to, top = -6, bottom = 5) => [62 + from * 150 - 3, lineAt(place) + top, (62 + to * 150) - (62 + from * 150) + 6, bottom - top];
const markAt = (place, seconds) => [62 + seconds * 150 - 3, lineAt(place) - 8, 8, 18];
// A text of 10.5 px as the audits measure it: 6.3 px a character, from 8.19 px above its baseline to 2.31 below.
const boxAt = (text, x, y, align = 'left') => {
  const across = text.length * 6.3;
  const left = align === 'center' ? x - across / 2 : (align === 'right' ? x - across : x);
  return { text, left, right: left + across, top: y - 8.19, bottom: y + 2.31 };
};
// How far apart two boxes stand, across or up and down, whichever is more: below 0 when they overlap.
const gapOf = (one, other) => Math.max(other.left - one.right, one.left - other.right, other.top - one.bottom, one.top - other.bottom);
// The labels and marks whose places the calls decide, worked out here: the labels of the timeout and of the delay and the
// count of the sweep at rest, 6 px right of their dotted lines and 12 px above the first call; each reply of a slow call,
// as shipped and with the rule, 2 px wide from 5 px above its line to 7 below; and the dotted lines, 1 px wide, from 8 px
// above the first call down to the clock.
const pictureFor = (input, w) => {
  const label = (text, units) => boxAt(text, xAt(units) + 6, 48);
  const labels = { timeout: label(`timeout ${writtenOf(w.timeout)}`, w.timeout), delay: label(`delay ${writtenOf(w.delay)}`, w.delay), count: label(`${w.usual} of ${w.calls.length} answered`, w.delay) };
  const marks = w.slow.flatMap((call) => [w.shippedOf(call), w.ruleOf(call)].map((units) => ({ number: call.number, left: xAt(units), right: xAt(units) + 2, top: lineAt(call.place) - 5, bottom: lineAt(call.place) + 7 })));
  const lines = [w.timeout, w.delay].map((units) => ({ left: xAt(units), right: xAt(units) + 1, top: 52, bottom: 308 }));
  return { labels, marks, lines };
};
// What must hold for the figure to draw a set of calls, each with what depends on it, worked out here from what
// workedOut finds and from the picture that gives; each asked once those before it hold.
const conditionsOf = (input) => {
  const record = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
  const written = (value) => typeof value === 'number' && Number.isFinite(value) && (value >= 1e21 || /^\d+(\.\d{1,2})?$/.test(String(value)));
  let found = null;
  const w = () => (found ??= workedOut(input));
  const picture = () => pictureFor(input, w());
  return [
    ['exactly a timeout, a share and the calls', () => record(input) && Object.keys(input).length === 3 && FIELDS.every((name) => Object.hasOwn(input, name))],
    ['a timeout above 0 written with two decimals, as the captions write it, its label ending within 872 px, 28 px from the right edge', () => written(input.timeout) && input.timeout > 0
      && boxAt(`timeout ${writtenOf(hundredthsOf(input.timeout))}`, xAt(hundredthsOf(input.timeout)) + 6, 48).right <= 872],
    ['a share that is a whole number from 1 to 99', () => Number.isInteger(input.share) && input.share >= 1 && input.share <= 99],
    ['twenty calls, as the title counts them', () => Array.isArray(input.calls) && input.calls.length === 20],
    ['each call a pair of seconds above 0 written with two decimals, its first attempt ending by 5.40, where the clock ends', () => input.calls.every((call) => Array.isArray(call)
      && call.length === 2 && call.every((seconds) => written(seconds) && seconds > 0) && hundredthsOf(call[0]) <= CLOCK)],
    ['two calls slower than the delay, as the captions follow two', () => w().slow.length === 2],
    ['as many in a hundred first attempts answered by the delay as the share, as the caption says', () => w().usual * 100 === input.share * w().calls.length],
    ['the first of the two slow calls ends by the timeout and the later goes on past it, as the caption says', () => w().slow[0].first <= w().timeout && w().slow[1].first > w().timeout],
    ['a second attempt sent at the delay answers each slow call before its first attempt', () => w().slow.every((call) => w().delay + call.second < call.first)],
    ['with the rule the first of the two is answered no later than the other', () => w().ruleOf(w().slow[0]) <= w().ruleOf(w().slow[1])],
    ['with the rule the later slow call is answered by the timeout, where its line stays solid', () => w().ruleOf(w().slow[1]) <= w().timeout],
    ['as shipped the later slow call is answered by 5.40, where the clock ends', () => w().timeout + w().slow[1].second <= CLOCK],
    ['the count of the sweep at the delay at least 1 px clear of the label of the timeout', () => gapOf(picture().labels.count, picture().labels.timeout) >= 1],
    ['every reply of a slow call at least 1 px clear of both dotted lines', () => picture().marks.every((mark) => picture().lines.every((line) => gapOf(mark, line) >= 1))],
    ['every two replies of the slow calls at least 1 px apart', () => picture().marks.every((mark, place) => picture().marks.slice(place + 1).every((other) => gapOf(mark, other) >= 1))],
  ];
};
const drawable = (input) => conditionsOf(input).every(([, holds]) => holds());
// Every condition holds, and what the captions go on to say follows from them: the usual calls answer by the delay and
// are not touched, so the median stays; the 95th percentile and the slowest reply are the two slow calls both ways, and
// each falls; only the later slow call is dropped as shipped, so the price of the rule is one attempt; the first slow
// call is waited for in full, and a second attempt answers each; and stopping the losing attempt saves replica seconds.
const claimsHold = (input, label) => {
  for (const [claim, holds] of conditionsOf(input)) assert.ok(holds(), `${label}: ${claim}`);
  const w = workedOut(input);
  const [one, other] = w.slow;
  assert.ok(w.calls.filter((call) => call.first <= w.delay).every((call) => w.shippedOf(call) === call.first && w.ruleOf(call) === call.first), `${label}: the usual calls are not touched`);
  assert.equal(w.shipped.median, w.rule.median, `${label}: the median stays`);
  assert.deepEqual([w.shipped.p95, w.shipped.slowest, w.rule.p95, w.rule.slowest], [w.shippedOf(one), w.shippedOf(other), w.ruleOf(one), w.ruleOf(other)], `${label}: the tail is the two slow calls, both ways`);
  assert.ok(w.rule.p95 < w.shipped.p95 && w.rule.slowest < w.shipped.slowest, `${label}: the tail falls`);
  assert.deepEqual(w.calls.filter((call) => call.first > w.timeout).map((call) => call.number), [other.number], `${label}: only call ${other.number} is dropped as shipped`);
  assert.equal(w.rule.attempts - w.shipped.attempts, 1, `${label}: the price is one attempt`);
  assert.deepEqual([w.shippedOf(one), w.ruleOf(one), w.ruleOf(other)], [one.first, w.delay + one.second, w.delay + other.second], `${label}: call ${one.number} is waited for in full, and a second attempt answers each`);
  assert.ok(w.practice.stopped < w.practice.full, `${label}: stopping the attempt that lost saves replica seconds`);
};
// The seven captions, written here from what is worked out.
const captionsFor = (input) => {
  const w = workedOut(input);
  const [one, other] = w.slow;
  const s = writtenOf;
  return [
    `${w.calls.length} calls, one line each, as long as the first attempt takes. ${w.usual} answer within ${s(w.delay)} seconds; call ${one.number} takes ${s(one.first)}, and call ${other.number} takes ${s(other.first)}.`,
    `As shipped, a call waits up to ${s(w.timeout)} seconds and then asks again. Call ${one.number} waits its ${s(w.shippedOf(one))} in full; call ${other.number} is dropped at ${s(w.timeout)} and answered at ${s(w.shippedOf(other))}.`,
    `The rule sets a delay where ${w.share} in a hundred first attempts have answered: ${s(w.delay)} seconds.`,
    `A call without an answer by then asks a second replica, and takes the answer that comes first: call ${one.number} after ${s(w.ruleOf(one))} seconds, call ${other.number} after ${s(w.ruleOf(other))}.`,
    `The usual call is not touched: the median stays ${s(w.rule.median)}. The 95th percentile falls from ${s(w.shipped.p95)} to ${s(w.rule.p95)}, and the slowest reply from ${s(w.shipped.slowest)} to ${s(w.rule.slowest)}.`,
    `The price is one attempt: ${w.rule.attempts} for the ${w.calls.length} calls, where the timeout made ${w.shipped.attempts}.`,
    `Practice variation: stop the attempt that lost. The ${w.calls.length} calls then cost ${s(w.practice.stopped)} replica seconds, not ${s(w.practice.full)}.`,
  ];
};
// The five lines at the foot, written here from what is worked out, each with where it rests and its colour.
const footOf = (w) => {
  const s = writtenOf;
  return [
    [`as shipped, a timeout of ${s(w.timeout)}: median ${s(w.shipped.median)}, p95 ${s(w.shipped.p95)}, slowest ${s(w.shipped.slowest)}, ${w.shipped.attempts} attempts`, 352, RED_COLOR],
    [`with the rule, a delay of ${s(w.delay)}: median ${s(w.rule.median)}, p95 ${s(w.rule.p95)}, slowest ${s(w.rule.slowest)}, ${w.rule.attempts} attempts`, 370, GREEN_COLOR],
    [`the median stays ${s(w.rule.median)}; the 95th percentile falls from ${s(w.shipped.p95)} to ${s(w.rule.p95)}, the slowest reply from ${s(w.shipped.slowest)} to ${s(w.rule.slowest)}`, 388, INK_COLOR],
    [`the price: ${w.rule.attempts - w.shipped.attempts} attempt more, ${w.rule.attempts} where the timeout made ${w.shipped.attempts}`, 406, INK_COLOR],
    [`practice: with the losing attempt stopped, ${s(w.practice.stopped)} replica seconds, not ${s(w.practice.full)}`, 424, AMBER_COLOR],
  ];
};
// Every text of the finished picture, written here from what is worked out: what it says, where it stands, its colour.
const finishedTextsFor = (replay) => {
  const w = workedOut(replay.data);
  const out = [[TITLE, LEFT, 30, INK_COLOR]];
  for (const second of [0, 1, 2, 3, 4, 5]) out.push([`${second}.00`, xAt(second * 100), 324, DIM_COLOR]);
  out.push(['seconds', xAt(CLOCK) + 10, 324, INK_COLOR], ['call', 52, 48, INK_COLOR]);
  for (const call of w.calls) out.push([String(call.number), 52, lineAt(call.place) + 4, DIM_COLOR]);
  out.push([`timeout ${writtenOf(w.timeout)}`, xAt(w.timeout) + 6, 48, RED_COLOR], [`delay ${writtenOf(w.delay)}`, xAt(w.delay) + 6, 48, GREEN_COLOR]);
  out.push(...footOf(w).map(([text, y, color]) => [text, LEFT, y, color]), ...KEY_TEXTS.map(([text, x]) => [text, x, 464, DIM_COLOR]));
  return out;
};
const away = (value) => 8 * (1 - ease(value));
// Every text of a moment, from its scene, in the order it is drawn: what it says, where, its colour, how solid, how it is
// aligned and its size. The labels of the dotted lines drop 8 px into place and each line at the foot rises 8 px into its
// own; the count moves with the sweep, counting the first attempts that have answered by it.
const textsAt = (now, replay) => {
  const w = workedOut(replay.data);
  const out = [];
  const say = (alpha, text, x, y, color, align = 'left', size = 10.5) => { if (alpha > 0) out.push([text, x, y, color, alpha, align, size]); };
  say(1, TITLE, LEFT, 30, INK_COLOR, 'left', 13);
  if (now.axes > 0) {
    for (const second of [0, 1, 2, 3, 4, 5]) say(now.axes, `${second}.00`, xAt(second * 100), 324, DIM_COLOR, 'center');
    say(now.axes, 'seconds', xAt(CLOCK) + 10, 324, INK_COLOR, 'right');
    say(now.axes, 'call', 52, 48, INK_COLOR, 'right');
    for (const call of w.calls) say(now.axes, String(call.number), 52, lineAt(call.place) + 4, DIM_COLOR, 'right', 9.5);
  }
  say(now.timeoutLine, `timeout ${writtenOf(w.timeout)}`, xAt(w.timeout) + 6, 48 - away(now.timeoutLine), RED_COLOR);
  say(now.delayLine, `delay ${writtenOf(w.delay)}`, xAt(w.delay) + 6, 48 - away(now.delayLine), GREEN_COLOR);
  if (now.sweep && now.sweep.seconds > 0 && now.sweep.alpha > 0) {
    const answered = w.calls.filter((call) => inSeconds(call.first) <= now.sweep.seconds).length;
    say(now.sweep.alpha, `${answered} of ${w.calls.length} answered`, 62 + now.sweep.seconds * 150 + 6, 48, GREEN_COLOR);
  }
  footOf(w).forEach(([text, y, color], index) => {
    const alpha = [now.shippedLine, now.ruleLine, now.tailLine, now.costLine, now.practiceLine][index];
    say(alpha, text, LEFT, y + away(alpha), color);
  });
  for (const [text, x] of KEY_TEXTS) say(1, text, x, 464, DIM_COLOR);
  return out;
};
// Every rectangle of a moment but the background, from its scene, in the order it is drawn: the clock's axis and its
// ticks; each dotted line drawn down from the top in dashes of 4 px every 8; for each call its first attempt, solid up
// to its reply with the rule and faint beyond it once that reply is known, and faint beyond the timeout once it is
// dropped there, then its second attempts growing from the timeout and from the delay, and its replies growing from their
// middles; the sweep and each reply sliding to where the rule puts it; and the marks of the key.
const rectsAt = (now, replay) => {
  const w = workedOut(replay.data);
  const out = [];
  const rect = (alpha, x, y, wide, high, color) => out.push([micro(x), micro(y), micro(wide), micro(high), color, micro(alpha)]);
  const at = (seconds) => 62 + seconds * 150;
  if (now.axes > 0) {
    rect(now.axes, 62, 308, xAt(CLOCK) - 62, 1, GRID_COLOR);
    for (const second of [0, 1, 2, 3, 4, 5]) rect(now.axes, xAt(second * 100), 308, 1, 4, GRID_COLOR);
  }
  const dashed = (shown, units, color) => {
    if (shown <= 0) return;
    const end = 52 + 256 * ease(shown);
    for (let y = 52; y < end; y += 8) rect(1, xAt(units), y, 1, Math.min(4, end - y), color);
  };
  dashed(now.timeoutLine, w.timeout, RED_COLOR);
  dashed(now.delayLine, w.delay, GREEN_COLOR);
  const [timeout, delay] = [inSeconds(w.timeout), inSeconds(w.delay)];
  for (const call of w.calls) {
    const row = now.rows[call.place];
    const y = lineAt(call.place);
    const [first, second, rule, beyond] = [inSeconds(call.first), inSeconds(call.second), inSeconds(w.ruleOf(call)), call.first > w.timeout];
    const pieces = [[0, Math.min(row.grown, rule), 1], [rule, Math.min(row.grown, beyond ? timeout : first), 1 - 0.65 * row.passed],
      [timeout, beyond ? row.grown : 0, 1 - 0.65 * Math.max(row.passed, row.dropped)]];
    const joined = [];
    for (const [from, to, alpha] of pieces) {
      if (to <= from) continue;
      const last = joined.at(-1);
      if (last && last[1] === from && last[2] === alpha) last[1] = to;
      else joined.push([from, to, alpha]);
    }
    for (const [from, to, alpha] of joined) rect(alpha, at(from), y - 3, at(to) - at(from), 5, BAR_COLOR);
    if (row.shippedSecond > 0) rect(1, at(timeout), y + 3, at(timeout + second * row.shippedSecond) - at(timeout), 3, RED_COLOR);
    if (row.hedge > 0) rect(1, at(delay), y + 3, at(delay + second * row.hedge) - at(delay), 3, GREEN_COLOR);
    for (const [show, units, color] of [[row.shippedMark, w.shippedOf(call), RED_COLOR], [row.ruleMark, w.ruleOf(call), GREEN_COLOR]]) {
      if (show > 0) rect(show, xAt(units), y - 5 + 6 * (1 - ease(show)), 2, 12 * ease(show), color);
    }
  }
  if (now.sweep && now.sweep.seconds > 0 && now.sweep.alpha > 0) rect(now.sweep.alpha, at(now.sweep.seconds), 52, 1, 256, GREEN_COLOR);
  for (const slider of now.sliders) rect(1, at(slider.seconds), lineAt(slider.place) - 5, 2, 12, INK_COLOR);
  rect(1, LEFT, 456, 18, 5, BAR_COLOR);
  rect(1, LEFT + 150, 458, 18, 3, RED_COLOR);
  rect(1, LEFT + 376, 458, 18, 3, GREEN_COLOR);
  rect(1, LEFT + 622, 453, 2, 12, RED_COLOR);
  rect(1, LEFT + 630, 453, 2, 12, GREEN_COLOR);
  return out;
};
// Every path of a moment, in the order it is drawn, as the box of its points: the rings, last, each closing in from
// 6 px out on its box and then fading.
const pathsAt = (now) => now.rings.filter((ringed) => ringed.close > 0 && ringed.gone < 1).map(({ box: [x, y, wide, high], color, close: closing, gone }) => {
  const out = 6 * (1 - ease(closing));
  return ['stroke', micro(x - out), micro(y - out), micro(x + wide + out), micro(y + high + out), color, micro(1 - gone)];
});
const byTexts = (a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] - b[1] || a[2] - b[2]);
const sameTexts = (drawn, wanted, what) => {
  const got = drawn.map((item) => [item.text, item.x, item.y, item.color, item.alpha]).sort(byTexts);
  const want = wanted.map((item) => [...item, 1]).sort(byTexts);
  assert.deepEqual(got.map(([text, , , color, alpha]) => [text, color, alpha]), want.map(([text, , , color, alpha]) => [text, color, alpha]), `${what}: the texts, their colours, how solid`);
  got.forEach(([text, x, y], index) => assert.ok(close(x, want[index][1]) && close(y, want[index][2]), `${what}: "${text}" stands at ${want[index][1]}, ${want[index][2]}`));
};
const fontSize = (font) => Number(/([0-9.]+)px/.exec(font)[1]);
// A text's box as the audits measure it: 0.6 em a character, from 0.78 of its size above the baseline to 0.22 below.
const drawnBox = (item) => {
  const across = item.text.length * 0.6 * fontSize(item.font);
  const left = item.align === 'center' ? item.x - across / 2 : (item.align === 'right' ? item.x - across : item.x);
  return { text: item.text, x: item.x, y: item.y, left, right: left + across, top: item.y - 0.78 * fontSize(item.font), bottom: item.y + 0.22 * fontSize(item.font) };
};
const clear = (a, b) => a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top;
const onCanvas = (box) => box.left >= 0 && box.right <= W && box.top >= 0 && box.bottom <= H;
// The moment the sweep rests at the delay with its count, before it fades.
const countAtRest = (replay) => beatIn(replay, 'delay').start + 1.25;
// At the moments given, every text, mark and ring keeps on the canvas, every text within 882 px (the label of the
// seconds, 10 px past the end of the clock, ends there, as published; the label of the timeout is held within 872 by
// its limit), no two texts touch, and no text touches a mark. That holds where the figure rests, at the end of each step,
// and where the sweep rests at the delay with its count. In motion the labels of the dotted lines drop into place and the
// lines at the foot rise into theirs; so at every moment only the texts that stand where the finished picture has them
// are held apart (settled).
const keepsApart = (replay, what, moments, { settled = false } = {}) => {
  const places = new Set(finishedTextsFor(replay).map(([text, x, y]) => `${text}|${micro(x)}|${micro(y)}`));
  for (const moment of moments) {
    const drawn = drawnFor(replay, moment);
    const boxes = drawn.texts.filter((item) => item.alpha > 0).map(drawnBox);
    const marks = drawn.rects.filter((rect) => rect.color !== BG_COLOR && rect.color !== GRID_COLOR && rect.alpha > 0 && rect.w > 0 && rect.h > 0)
      .map((rect) => ({ what: `a mark at ${rect.x}, ${rect.y}`, left: rect.x, right: rect.x + rect.w, top: rect.y, bottom: rect.y + rect.h }));
    const paths = drawn.paths.filter((item) => item.alpha > 0).map((item) => ({ what: `a ring at ${item.box[0]}, ${item.box[1]}`, left: item.box[0] - 1, right: item.box[2] + 1, top: item.box[1] - 1, bottom: item.box[3] + 1 }));
    for (const box of [...boxes, ...marks, ...paths]) if (!onCanvas(box)) assert.fail(`${what} at ${moment.toFixed(2)}: ${box.text ?? box.what} on the canvas`);
    for (const box of boxes) if (box.right > W - 18 + 1e-9) assert.fail(`${what} at ${moment.toFixed(2)}: "${box.text}" ends at ${box.right}, past ${W - 18}`);
    const held = settled ? boxes.filter((box) => places.has(`${box.text}|${micro(box.x)}|${micro(box.y)}`)) : boxes;
    held.forEach((one, index) => held.slice(index + 1).forEach((other) => { if (!clear(one, other)) assert.fail(`${what} at ${moment.toFixed(2)}: "${one.text}" and "${other.text}" touch`); }));
    if (settled) continue;
    for (const box of boxes) for (const mark of marks) if (!clear(box, mark)) assert.fail(`${what} at ${moment.toFixed(2)}: "${box.text}" keeps clear of ${mark.what}`);
    for (const box of boxes) for (const ringed of paths) if (!clear(box, ringed)) assert.fail(`${what} at ${moment.toFixed(2)}: "${box.text}" keeps clear of ${ringed.what}`);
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
      get: (target, name) => (name === 'canvas' ? { width: W, height: H }
        : (Object.hasOwn(state, name) ? state[name] : (...args) => { calls.push(`${String(name)}(${args.map((x) => (typeof x === 'number' ? x.toFixed(6) : JSON.stringify(x))).join(',')})`); })),
      set: (target, name, value) => { state[name] = value; calls.push(`${String(name)}=${JSON.stringify(value)}`); return true; },
    });
    drawScene(ctx, replay.at(t));
    hash.update(`${calls.join(';')}\n`);
  }
  return hash.digest('hex');
};
// The order of the steps at every sampled moment, as the lesson's own calls are held to it above: the calls run on one
// clock once its axis is there; then the timeout is drawn, the call beyond it is dropped and asks again, and both slow
// calls are answered; the sweep, the delay, the second attempts at the delay, the replies with the rule and the rest of
// the first attempts fading; the tail sliding; and each line after the one above it. And at the end of each step what
// that step has shown.
const orderHolds = (replay) => {
  const { label, data: input, timeline: laid } = replay;
  const w = workedOut(input);
  const timeout = inSeconds(w.timeout);
  for (let t = 0; t <= laid.duration + 1e-9; t += 0.05) {
    const now = replay.at(t);
    const where = `${label} at ${t.toFixed(2)}`;
    for (const row of now.rows) {
      assert.ok(near(row.grown, Math.min(row.first, now.clock)), `every first attempt is as long as the clock has run, ${where}`);
      if (row.dropped > 0 || row.shippedSecond > 0) assert.ok(now.timeoutLine === 1 && row.first > timeout, `only a call beyond the timeout is dropped, once the timeout is drawn, ${where}`);
      if (row.shippedSecond > 0) assert.equal(row.dropped, 1, `the first attempt is dropped before the second one starts, ${where}`);
      if (row.shippedMark > 0) assert.ok(row.secondSent && now.rows.every((each) => each.first <= timeout || each.shippedSecond === 1), `the replies as shipped are marked after the second attempt has answered, ${where}`);
      if (row.hedge > 0) assert.ok(now.delayLine === 1 && row.secondSent, `a second attempt starts at the delay, for a call that has no answer by then, ${where}`);
      if (row.ruleMark > 0) assert.equal(row.hedge, 1, where);
      if (row.passed > 0) assert.equal(row.ruleMark, 1, `the rest of the first attempt fades after the reply is marked, ${where}`);
    }
    if (now.clock > 0) assert.equal(now.axes, 1, `the clock has its axis before it runs, ${where}`);
    if (now.timeoutLine > 0) assert.equal(now.clock, CLOCK_END, `the calls have run before the timeout is drawn, ${where}`);
    if (now.shippedLine > 0) assert.ok(now.rows.every((row) => !row.secondSent || row.shippedMark === 1), where);
    if (now.sweep) assert.equal(now.shippedLine, 1, `the sweep comes once what shipped is told, ${where}`);
    if (now.delayLine > 0) assert.equal(now.shippedLine, 1, `what shipped is told in full before the rule begins, ${where}`);
    if (now.ruleLine > 0) assert.ok(now.rows.every((row) => !row.secondSent || row.passed === 1), where);
    if (now.tailLine > 0) assert.equal(now.ruleLine, 1, where);
    if (now.sliders.length) assert.equal(now.ruleLine, 1, `the replies slide once both are marked with the rule, ${where}`);
    if (now.costLine > 0) assert.equal(now.tailLine, 1, where);
    if (now.practiceLine > 0) assert.equal(now.costLine, 1, where);
  }
  const running = replay.at(beatIn(replay, 'intro').start + 2.0);
  assert.ok(running.clock > 2 && running.clock < 3.5, `${label}: half way through the opening the clock is between two and three and a half seconds`);
  assert.deepEqual(running.rows.filter((row) => row.grown < row.first).map((row) => row.number), w.calls.filter((call) => inSeconds(call.first) > running.clock).map((call) => call.number),
    `${label}: and only the calls longer than that are still running`);
  const told = replay.at(beatIn(replay, 'delay').start + 3.0);
  assert.deepEqual([told.delayLine, told.rows.some((row) => row.hedge > 0)], [1, false], `${label}: the delay has a step to itself`);
  const some = (values) => (values.every((value) => value === 1) ? 'all' : (values.every((value) => value === 0) ? 'none' : 'some'));
  assert.deepEqual(laid.beats.map((beat) => {
    const now = replay.at(beat.start + beat.duration - 1e-6);
    const dropped = now.rows.filter((row) => row.first > timeout);
    const sent = now.rows.filter((row) => row.secondSent);
    return [now.clock === CLOCK_END, now.axes, now.timeoutLine, some(dropped.map((row) => row.dropped)), some(dropped.map((row) => row.shippedSecond)), some(sent.map((row) => row.shippedMark)),
      now.shippedLine, now.sweep === null ? 'no sweep' : now.sweep.alpha, now.delayLine, some(sent.map((row) => row.hedge)), some(sent.map((row) => row.ruleMark)), some(sent.map((row) => row.passed)),
      now.ruleLine, now.tailLine, now.sliders.length, now.costLine, now.practiceLine, now.rings.filter((ringed) => ringed.close > 0 && ringed.gone < 1).length];
  }), [
    [true, 1, 0, 'none', 'none', 'none', 0, 'no sweep', 0, 'none', 'none', 'none', 0, 0, 0, 0, 0, 0],
    [true, 1, 1, 'all', 'all', 'all', 1, 'no sweep', 0, 'none', 'none', 'none', 0, 0, 0, 0, 0, 0],
    [true, 1, 1, 'all', 'all', 'all', 1, 0, 1, 'none', 'none', 'none', 0, 0, 0, 0, 0, 0],
    [true, 1, 1, 'all', 'all', 'all', 1, 'no sweep', 1, 'all', 'all', 'all', 1, 0, 0, 0, 0, 0],
    [true, 1, 1, 'all', 'all', 'all', 1, 'no sweep', 1, 'all', 'all', 'all', 1, 1, 0, 0, 0, 0],
    [true, 1, 1, 'all', 'all', 'all', 1, 'no sweep', 1, 'all', 'all', 'all', 1, 1, 0, 1, 0, 0],
    [true, 1, 1, 'all', 'all', 'all', 1, 'no sweep', 1, 'all', 'all', 'all', 1, 1, 0, 1, 1, 0],
  ], `${label}: what each step has shown at its end`);
};
// The frames of a step of a replay every 0.02 s, and its very last moment.
const framesFor = (replay, kind) => {
  const beat = beatIn(replay, kind);
  const out = [];
  for (let t = beat.start; t < beat.start + beat.duration - 1e-6; t += 0.02) out.push([t, drawnFor(replay, t)]);
  out.push([beat.start + beat.duration - 1e-6, drawnFor(replay, beat.start + beat.duration - 1e-6)]);
  return out;
};
// A reply mark (2 px wide) in a colour on a call's line: it grows from its middle to 12 px.
const growsOn = (frames, color, place, seconds, what) => {
  const marks = frames.map(([, drawn]) => drawn.rects.find((item) => item.color === color && item.w === 2 && within(item.x, 62 + seconds * 150) && Math.abs(item.y + item.h / 2 - (lineAt(place) + 1)) < 1e-6 && item.y < AXIS_Y)).filter(Boolean);
  rising(marks.map((item) => item.h), what);
  assert.ok(distinct(marks.map((item) => item.h)) >= 5 && within(marks.at(-1).h, 12), `${what} grows from its middle to 12 px`);
};
// The motion, as the lesson's own figure is held to it above: once the clock has drawn every call, rings close on the two
// slow calls; as shipped, the timeout line is drawn down as its label drops in, rings close on the call waited for in full
// and then on the part of the other that is dropped, and the replies grow; a line sweeps out to the delay counting the
// first attempts that have answered, and the delay line is drawn down; the replies with the rule grow under rings; each
// slides from where it came as shipped to where it comes with the rule; rings close on the one second attempt the
// timeout made and then on the two the rule makes; the practice rings what each losing attempt would have gone on to run;
// and each line at the foot rises into place in its own step.
const motionHolds = (replay) => {
  const { label, data: input } = replay;
  const w = workedOut(input);
  const [timeout, delay] = [inSeconds(w.timeout), inSeconds(w.delay)];
  const slowOnes = w.slow.map((call) => [call.place, { first: inSeconds(call.first), second: inSeconds(call.second), shipped: inSeconds(w.shippedOf(call)), rule: inSeconds(w.ruleOf(call)) }, call.number]);
  const [[onePlace, one, oneNumber], [otherPlace, other, otherNumber]] = slowOnes;
  let frames = framesFor(replay, 'intro');
  const opened = slowOnes.map(([place, call, number]) => ringCloses(frames, COLOR.ink, spanAt(place, 0, call.first), `${label}: call ${number}`));
  rising(opened, `${label}: call ${oneNumber}, then call ${otherNumber}`);
  assert.equal(distinct(opened), 2, label);
  assert.ok(replay.at(opened[0]).rows.every((row) => row.grown === row.first), `${label}: every call is drawn in full first`);

  frames = framesFor(replay, 'shipped');
  const lows = frames.map(([, drawn]) => drawn.rects.filter((item) => item.color === COLOR.red && item.w === 1 && item.h <= 4 && Number.isInteger((item.y - 52) / 8) && within(item.x, xOf(timeout))))
    .filter((dashes) => dashes.length).map((dashes) => Math.max(...dashes.map((item) => item.y + item.h)));
  rising(lows, `${label}: the timeout line`);
  assert.ok(distinct(lows) >= 5 && lows[0] < ROW_TOP + 40 && within(lows.at(-1), AXIS_Y - 4), `${label}: the timeout line is seen drawn down to the axis`);
  comesIn(frames, (item) => item.text === `timeout ${writtenOf(w.timeout)}`, ROW_TOP - 12, `${label}: the timeout label`);
  assert.ok(one.first <= timeout && other.first > timeout, label);
  const full = ringCloses(frames, COLOR.red, spanAt(onePlace, 0, one.first), `${label}: call ${oneNumber}, waited for in full`);
  const cut = ringCloses(frames, COLOR.red, spanAt(otherPlace, timeout, other.first), `${label}: the part of call ${otherNumber} that is dropped`);
  assert.ok(full < cut, `${label}: the call waited for, then the call dropped`);
  for (const [place, call, number] of slowOnes) growsOn(frames, COLOR.red, place, call.shipped, `${label}: the reply as shipped of call ${number}`);
  comesIn(frames, (item) => item.text.startsWith('as shipped, a timeout of'), 352, `${label}: the numbers as shipped`, true);

  frames = framesFor(replay, 'delay');
  const sweeps = frames.map(([t, drawn]) => [t, drawn.rects.find((item) => item.color === COLOR.green && item.w === 1 && within(item.h, AXIS_Y - ROW_TOP + 8)), drawn.texts.find((item) => item.text.endsWith(' answered'))])
    .filter(([, line]) => line);
  rising(sweeps.map(([, line]) => line.x), `${label}: the sweep`);
  assert.ok(distinct(sweeps.map(([, line]) => line.x)) >= 5 && within(sweeps.at(-1)[1].x, xOf(delay)), `${label}: the sweep is seen going out to the delay`);
  const firsts = w.calls.map((call) => inSeconds(call.first));
  for (const [, line, count] of sweeps) {
    const seconds = (line.x - xOf(0)) / (xOf(1) - xOf(0));
    assert.equal(count.text, `${firsts.filter((first) => first <= seconds + 1e-9).length} of ${firsts.length} answered`, `${label}: the count is of the first attempts that have answered by the line`);
    assert.ok(within(count.x, line.x + 6), label);
  }
  assert.equal(sweeps.at(-1)[2].text, `${w.usual} of ${w.calls.length} answered`, label);
  assert.equal(Math.ceil(w.share * w.calls.length / 100), w.usual, `${label}: the ${w.usual}th answer of ${w.calls.length} is where ${w.share} in a hundred have answered`);
  const dashed = frames.find(([, drawn]) => drawn.rects.some((item) => item.color === COLOR.green && item.w === 1 && item.h <= 4))[0];
  assert.ok(dashed > sweeps.at(-1)[0], `${label}: the dotted line comes once the sweep has made its count`);
  comesIn(frames, (item) => item.text === `delay ${writtenOf(w.delay)}`, ROW_TOP - 12, `${label}: the delay label`);

  frames = framesFor(replay, 'hedge');
  const marked = slowOnes.map(([place, call, number]) => {
    growsOn(frames, COLOR.green, place, call.rule, `${label}: the reply with the rule of call ${number}`);
    return ringCloses(frames, COLOR.green, markAt(place, call.rule), `${label}: the reply with the rule of call ${number}`);
  });
  rising(marked, `${label}: call ${oneNumber}, then call ${otherNumber}`);
  assert.equal(distinct(marked), 2, label);
  comesIn(frames, (item) => item.text.startsWith('with the rule, a delay of'), 370, `${label}: the numbers with the rule`, true);

  frames = framesFor(replay, 'tail');
  comesIn(frames, (item) => item.text.startsWith('the median stays'), 388, `${label}: the tail line`, true);
  let previous = 0;
  for (const [place, call, number] of slowOnes) {
    const xs = frames.map(([, drawn]) => drawn.rects.find((item) => item.color === COLOR.ink && item.w === 2 && item.h === 12 && within(item.y, lineAt(place) - 5, 1e-6))).filter(Boolean).map((item) => item.x);
    rising(xs.map((x) => -x), `${label}: the reply of call ${number}`);
    assert.ok(distinct(xs) >= 5 && close(xs[0], xOf(call.shipped), 1) && close(xs.at(-1), xOf(call.rule), 1), `${label}: the reply of call ${number} is seen sliding from ${call.shipped} to ${call.rule}`);
    const ringed = ringCloses(frames, COLOR.green, markAt(place, call.rule), `${label}: the reply with the rule of call ${number}`);
    assert.ok(ringed > previous, `${label}: call ${oneNumber}, then call ${otherNumber}`);
    previous = ringed;
  }

  frames = framesFor(replay, 'cost');
  comesIn(frames, (item) => item.text.startsWith('the price:'), 406, `${label}: the price line`, true);
  const red = ringCloses(frames, COLOR.red, spanAt(otherPlace, timeout, timeout + other.second, 0, 9), `${label}: the second attempt as shipped`);
  const green = slowOnes.map(([place, call, number]) => ringCloses(frames, COLOR.green, spanAt(place, delay, delay + call.second, 0, 9), `${label}: the second attempt with the rule of call ${number}`));
  rising([red, ...green], `${label}: the one attempt as shipped, then the two with the rule`);
  assert.equal(distinct([red, ...green]), 3, label);

  frames = framesFor(replay, 'practice');
  comesIn(frames, (item) => item.text.startsWith('practice:'), 424, `${label}: the practice line`, true);
  const lost = slowOnes.map(([place, call, number]) => ringCloses(frames, COLOR.amber, spanAt(place, call.rule, call.first), `${label}: what the losing attempt of call ${number} would have run`));
  rising(lost, `${label}: call ${oneNumber}, then call ${otherNumber}`);
  assert.equal(distinct(lost), 2, label);
  assert.equal(w.slow.reduce((sum, call) => sum + call.first - w.ruleOf(call), 0), w.practice.full - w.practice.stopped, `${label}: the ringed lengths add up to the replica seconds saved`);
};
// The pace of the figure, which no input changes, written out again from the published steps, with every place worked
// out here: the axes come in from 0.1 s into the first step in 0.4 s, the clock runs from half a second in 3 s, and rings
// close on the slow calls at 3.5 s, 0.1 s apart; as shipped, the timeout line is drawn down from 0.4 s in half a second,
// the call beyond it is dropped at 1.2 s in 0.6 s and asks again at 1.8 s in 0.9 s, red rings close on the call waited for
// at 0.95 s and on the dropped part at 1.3 s, the replies are marked at 2.8 s in 0.4 s, and the line as shipped rises at
// 3.4 s; the sweep goes out from 0.3 s in 0.9 s and fades at 1.3 s in 0.3 s, and the delay line is drawn down at 1.6 s;
// the second attempts grow at 0.6 s in 1.4 s, the replies are marked at 2.2 s under rings at 2.4 s, 0.15 s apart, the rest
// of the first attempts fades at 2.6 s, and the line of the rule rises at 3.4 s; the replies slide at 1 s, 0.8 s apart,
// each in 0.8 s, under rings at 1.7 s; the rings of the price close at 1.1 s and then at 1.6 s, 0.2 s apart, and those of
// the practice at 1.2 s, 0.25 s apart; every ring closes in 0.3 s and fades in 0.4 s; and the lines of the tail, the
// price and the practice rise half a second into their steps, each line in half a second.
const pacedOf = (replay, moment) => {
  const { timeline: laid, data: input } = replay;
  const w = workedOut(input);
  const t = Math.max(0, Math.min(moment, laid.duration));
  let index = laid.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (index < 0) index = laid.beats.length - 1;
  const local = t - laid.beats[index].start;
  const kind = KINDS[index];
  const step = (name, from, duration) => { const place = KINDS.indexOf(name); return index > place ? 1 : (index === place ? ramp(local, from, duration) : 0); };
  const [timeout, delay] = [inSeconds(w.timeout), inSeconds(w.delay)];
  const rings = [];
  const ring = (box, color, from, goneAt) => rings.push({ box, color, close: ramp(local, from, 0.3), gone: ramp(local, goneAt, 0.4) });
  const secondsOf = (call) => ({ first: inSeconds(call.first), second: inSeconds(call.second), shipped: inSeconds(w.shippedOf(call)), rule: inSeconds(w.ruleOf(call)) });
  const slowOnes = w.slow.map((call) => [call, secondsOf(call)]);
  let sweep = null;
  const sliders = [];
  if (kind === 'intro') slowOnes.forEach(([call, s], k) => ring(spanAt(call.place, 0, s.first), INK_COLOR, 3.5 + k * 0.1, 3.8 + k * 0.1));
  if (kind === 'shipped') slowOnes.forEach(([call, s]) => (call.first <= w.timeout ? ring(spanAt(call.place, 0, s.first), RED_COLOR, 0.95, 1.5) : ring(spanAt(call.place, timeout, s.first), RED_COLOR, 1.3, 1.9)));
  if (kind === 'delay') {
    const seconds = delay * ease(ramp(local, 0.3, 0.9));
    sweep = { seconds, alpha: 1 - ramp(local, 1.3, 0.3), answered: w.calls.filter((call) => inSeconds(call.first) <= seconds).length };
  }
  if (kind === 'hedge') slowOnes.forEach(([call, s], k) => ring(markAt(call.place, s.rule), GREEN_COLOR, 2.4 + k * 0.15, 3 + k * 0.15));
  if (kind === 'tail') {
    slowOnes.forEach(([call, s], k) => {
      const p = ramp(local, 1 + k * 0.8, 0.8);
      if (p > 0 && p < 1) sliders.push({ place: call.place, seconds: s.shipped + (s.rule - s.shipped) * ease(p) });
      ring(markAt(call.place, s.rule), GREEN_COLOR, 1.7 + k * 0.8, 2.2 + k * 0.8);
    });
  }
  if (kind === 'cost') {
    slowOnes.forEach(([call, s]) => { if (call.first > w.timeout) ring(spanAt(call.place, timeout, timeout + s.second, 0, 9), RED_COLOR, 1.1, 1.6); });
    slowOnes.forEach(([call, s], k) => ring(spanAt(call.place, delay, delay + s.second, 0, 9), GREEN_COLOR, 1.6 + k * 0.2, 2.3 + k * 0.2));
  }
  if (kind === 'practice') slowOnes.forEach(([call, s], k) => ring(spanAt(call.place, s.rule, s.first), AMBER_COLOR, 1.2 + k * 0.25, 2 + k * 0.25));
  const clock = step('intro', 0.5, 3.0) * 5.4;
  return {
    t, beatIndex: index, beat: kind, caption: captionsFor(input)[index], timeout: input.timeout, delay, share: input.share,
    shipped: numbersIn(w.shipped), rule: numbersIn(w.rule), practice: { stopped: inSeconds(w.practice.stopped), full: inSeconds(w.practice.full), single: inSeconds(w.practice.single) },
    clock, rings, sweep, sliders,
    rows: w.calls.map((call) => {
      const [beyond, sent] = [call.first > w.timeout, call.first > w.delay];
      return { number: call.number, ...secondsOf(call), secondSent: sent, grown: Math.min(inSeconds(call.first), clock),
        dropped: beyond ? step('shipped', 1.2, 0.6) : 0, shippedSecond: beyond ? step('shipped', 1.8, 0.9) : 0, shippedMark: sent ? step('shipped', 2.8, 0.4) : 0,
        hedge: sent ? step('hedge', 0.6, 1.4) : 0, ruleMark: sent ? step('hedge', 2.2, 0.4) : 0, passed: sent ? step('hedge', 2.6, 0.6) : 0 };
    }),
    axes: step('intro', 0.1, 0.4), timeoutLine: step('shipped', 0.4, 0.5), delayLine: step('delay', 1.6, 0.5), shippedLine: step('shipped', 3.4, 0.5), ruleLine: step('hedge', 3.4, 0.5),
    tailLine: step('tail', 0.5, 0.5), costLine: step('cost', 0.5, 0.5), practiceLine: step('practice', 0.5, 0.5), finished: t >= laid.duration,
  };
};
const microAll = (value) => (Array.isArray(value) ? value.map(microAll) : (typeof value === 'number' ? micro(value)
  : (value && typeof value === 'object' ? Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, microAll(inner)])) : value)));

const PUBLISHED = [
  "20 calls, one line each, as long as the first attempt takes. 18 answer within 0.44 seconds; call 7 takes 2.40, and call 14 takes 5.20.",
  "As shipped, a call waits up to 3.00 seconds and then asks again. Call 7 waits its 2.40 in full; call 14 is dropped at 3.00 and answered at 3.41.",
  "The rule sets a delay where 90 in a hundred first attempts have answered: 0.44 seconds.",
  "A call without an answer by then asks a second replica, and takes the answer that comes first: call 7 after 0.78 seconds, call 14 after 0.85.",
  "The usual call is not touched: the median stays 0.35. The 95th percentile falls from 2.40 to 0.78, and the slowest reply from 3.41 to 0.85.",
  "The price is one attempt: 22 for the 20 calls, where the timeout made 21.",
  "Practice variation: stop the attempt that lost. The 20 calls then cost 8.69 replica seconds, not 14.66.",
];
const PUBLISHED_TEXTS = [
  ["twenty calls on one clock: as shipped, and with a second attempt after a delay",28,30,"#e9edf6"],
  ["0.00",62,324,"#9aa5bd"],
  ["1.00",212,324,"#9aa5bd"],
  ["2.00",362,324,"#9aa5bd"],
  ["3.00",512,324,"#9aa5bd"],
  ["4.00",662,324,"#9aa5bd"],
  ["5.00",812,324,"#9aa5bd"],
  ["seconds",882,324,"#e9edf6"],
  ["call",52,48,"#e9edf6"],
  ["1",52,64,"#9aa5bd"],
  ["2",52,76.4,"#9aa5bd"],
  ["3",52,88.8,"#9aa5bd"],
  ["4",52,101.2,"#9aa5bd"],
  ["5",52,113.6,"#9aa5bd"],
  ["6",52,126,"#9aa5bd"],
  ["7",52,138.4,"#9aa5bd"],
  ["8",52,150.8,"#9aa5bd"],
  ["9",52,163.2,"#9aa5bd"],
  ["10",52,175.60000000000002,"#9aa5bd"],
  ["11",52,188,"#9aa5bd"],
  ["12",52,200.4,"#9aa5bd"],
  ["13",52,212.8,"#9aa5bd"],
  ["14",52,225.20000000000002,"#9aa5bd"],
  ["15",52,237.6,"#9aa5bd"],
  ["16",52,250,"#9aa5bd"],
  ["17",52,262.4,"#9aa5bd"],
  ["18",52,274.8,"#9aa5bd"],
  ["19",52,287.20000000000005,"#9aa5bd"],
  ["20",52,299.6,"#9aa5bd"],
  ["timeout 3.00",518,48,"#e2606c"],
  ["delay 0.44",134,48,"#62d98a"],
  ["as shipped, a timeout of 3.00: median 0.35, p95 2.40, slowest 3.41, 21 attempts",28,352,"#e2606c"],
  ["with the rule, a delay of 0.44: median 0.35, p95 0.78, slowest 0.85, 22 attempts",28,370,"#62d98a"],
  ["the median stays 0.35; the 95th percentile falls from 2.40 to 0.78, the slowest reply from 3.41 to 0.85",28,388,"#e9edf6"],
  ["the price: 1 attempt more, 22 where the timeout made 21",28,406,"#e9edf6"],
  ["practice: with the losing attempt stopped, 8.69 replica seconds, not 14.66",28,424,"#f0b94b"],
  ["first attempt",54,464,"#9aa5bd"],
  ["second attempt as shipped",204,464,"#9aa5bd"],
  ["second attempt with the rule",430,464,"#9aa5bd"],
  ["the reply of a slow call",670,464,"#9aa5bd"],
];
const PUBLISHED_DIGEST = 'abc7136868dd5bbd4a0f299968ecce1b57f3dd7effdce4cdd3946048b1fca2cf';
const FURTHER_CAPTIONS = [
  [
    "20 calls, one line each, as long as the first attempt takes. 18 answer within 0.96 seconds; call 4 takes 2.85, and call 17 takes 5.05.",
    "As shipped, a call waits up to 3.50 seconds and then asks again. Call 4 waits its 2.85 in full; call 17 is dropped at 3.50 and answered at 4.24.",
    "The rule sets a delay where 90 in a hundred first attempts have answered: 0.96 seconds.",
    "A call without an answer by then asks a second replica, and takes the answer that comes first: call 4 after 1.57 seconds, call 17 after 1.70.",
    "The usual call is not touched: the median stays 0.72. The 95th percentile falls from 2.85 to 1.57, and the slowest reply from 4.24 to 1.70.",
    "The price is one attempt: 22 for the 20 calls, where the timeout made 21.",
    "Practice variation: stop the attempt that lost. The 20 calls then cost 17.67 replica seconds, not 22.30.",
  ],
  [
    "20 calls, one line each, as long as the first attempt takes. 18 answer within 0.58 seconds; call 11 takes 2.20, and call 12 takes 4.80.",
    "As shipped, a call waits up to 2.50 seconds and then asks again. Call 11 waits its 2.20 in full; call 12 is dropped at 2.50 and answered at 2.97.",
    "The rule sets a delay where 90 in a hundred first attempts have answered: 0.58 seconds.",
    "A call without an answer by then asks a second replica, and takes the answer that comes first: call 11 after 0.91 seconds, call 12 after 1.05.",
    "The usual call is not touched: the median stays 0.39. The 95th percentile falls from 2.20 to 0.91, and the slowest reply from 2.97 to 1.05.",
    "The price is one attempt: 22 for the 20 calls, where the timeout made 21.",
    "Practice variation: stop the attempt that lost. The 20 calls then cost 9.79 replica seconds, not 14.83.",
  ],
];
test('the further inputs replay what the Python solution traces, worked out again apart from the model', () => {
  assert.equal(ALTERNATES.length, 2);
  for (const replay of [lessonReplay, ...further()]) {
    const { label, data: input, trace: built } = replay;
    const before = structuredClone(input);
    assert.deepEqual(built, replay.stored, `${label}: the trace is the Python suite's`);
    traceHolds(built, input, label);
    assert.deepEqual(Object.keys(input), FIELDS, label);
    // The functions the figure runs, as the lesson runs them: the delay is the nearest rank of the first attempts at the
    // share, found again by counting; each reply is the first answer among the events of its call, or what the timeout
    // gives; the attempts count a second one for each call past the limit; and the practice stops the losing attempt.
    const { calls, timeout, share } = input;
    const firsts = calls.map(([first]) => first);
    const delay = percentile(firsts, share);
    assert.deepEqual([delay, percentile(firsts, 50), percentile(firsts, 95), percentile(firsts, 100)], [rankOf(firsts, share), rankOf(firsts, 50), rankOf(firsts, 95), Math.max(...firsts)], label);
    const [old, oldAttempts] = replies(calls, waitedShipped, timeout);
    const [now, nowAttempts] = replies(calls, waited, delay);
    calls.forEach(([first, second], place) => {
      assert.ok(near(now[place], replyAnotherWay(first, second, delay)) && near(old[place], first <= timeout ? first : timeout + second), `${label}: call ${place + 1}, both ways`);
      assert.ok(near(work(first, second, delay), first <= delay ? first : 2 * replyAnotherWay(first, second, delay) - delay), `${label}: the replica seconds of call ${place + 1}`);
    });
    assert.deepEqual([oldAttempts, nowAttempts], [21, 22], label);
    assert.ok(near(totalWork(calls, delay), calls.reduce((sum, [first, second]) => sum + work(first, second, delay), 0)), label);
    assert.deepEqual(input, before, `${label}: the input is not changed`);
  }
});

test("the further inputs leave the lesson's own figure exactly as published", () => {
  assert.deepEqual(timeline.beats.map((beat) => beat.caption), PUBLISHED);
  const end = frame(W, H, scene, drawScene, timeline.duration);
  assert.deepEqual(end.texts.map((item) => [item.text, Math.round(item.x * 100) / 100, item.y, item.color]), PUBLISHED_TEXTS);
  assert.equal(digestOf(lessonReplay), PUBLISHED_DIGEST, 'every frame, every 0.1 s, draws what the published model drew');
});

test("each further input is another set of calls than the lesson's, and its captions' claims hold", () => {
  const replays = [lessonReplay, ...further()];
  const features = ({ trace: built }) => [built.timeout, built.delay, built.slow.join(' '), built.calls[built.slow[0] - 1].first, built.calls[built.slow[1] - 1].first,
    built.shipped.median, built.shipped.p95, built.shipped.slowest, built.rule.p95, built.rule.slowest, built.practice.stopped, built.practice.full];
  const seen = replays.map(features);
  seen.forEach((one, first) => seen.slice(first + 1).forEach((other, offset) => one.forEach((value, which) => assert.notEqual(value, other[which],
    `${replays[first].label} and ${replays[first + 1 + offset].label} differ in feature ${which}`))));
  for (const replay of replays) claimsHold(replay.data, replay.label);
  // The lesson's calls 7 and 14, far apart; the index shard's calls 4 and 17; and the voice notes' calls 11 and 12, on
  // neighboring lines.
  assert.deepEqual(replays.map(({ trace: built }) => [built.timeout, built.delay, built.slow, built.shipped, built.rule, built.practice]), [
    [3, 0.44, [7, 14], { median: 0.35, p95: 2.4, slowest: 3.41, attempts: 21 }, { median: 0.35, p95: 0.78, slowest: 0.85, attempts: 22 }, { stopped: 8.69, full: 14.66, single: 13.91 }],
    [3.5, 0.96, [4, 17], { median: 0.72, p95: 2.85, slowest: 4.24, attempts: 21 }, { median: 0.72, p95: 1.57, slowest: 1.7, attempts: 22 }, { stopped: 17.67, full: 22.3, single: 20.95 }],
    [2.5, 0.58, [11, 12], { median: 0.39, p95: 2.2, slowest: 2.97, attempts: 21 }, { median: 0.39, p95: 0.91, slowest: 1.05, attempts: 22 }, { stopped: 9.79, full: 14.83, single: 14.03 }],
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
  assert.deepEqual(captionsFor(data), PUBLISHED, "the lesson's own captions, written the same way");
});

test('each further input: the calls run on one clock first, then what shipped, the delay, and the second attempts', () => {
  for (const replay of [lessonReplay, ...further()]) orderHolds(replay);
});

test('each further input: every bar is drawn at its seconds, and the marks and labels are those the functions give', () => {
  for (const replay of further()) {
    const { label, data: input } = replay;
    const w = workedOut(input);
    const end = replay.at(replay.timeline.duration);
    assert.deepEqual(end.rows.map((row) => [row.number, row.first, row.second]), input.calls.map((call, place) => [place + 1, ...call]), label);
    const { ctx, rects } = recorder();
    drawScene(ctx, end);
    const inPlot = rects.filter((rect) => rect.y > 40 && rect.y < 304);
    for (const call of w.calls) {
      const parts = inPlot.filter((rect) => rect.color === BAR_COLOR && rect.h === 5 && close(rect.y, lineAt(call.place) - 3, 1e-9)).sort((one, other) => one.x - other.x);
      assert.ok(close(parts[0].x, 62, 1e-9), `${label}: call ${call.number} starts at zero`);
      for (let index = 1; index < parts.length; index += 1) assert.ok(close(parts[index].x, parts[index - 1].x + parts[index - 1].w, 1e-9), `${label}: the parts of a first attempt join`);
      assert.ok(close(parts.at(-1).x + parts.at(-1).w, xAt(call.first), 1e-9), `${label}: call ${call.number} is as long as its first attempt`);
      const solid = parts.filter((rect) => rect.alpha === 1);
      assert.ok(solid.length === 1 && close(solid[0].x + solid[0].w, xAt(w.ruleOf(call)), 1e-9), `${label}: call ${call.number} is solid up to its reply with the rule`);
      assert.equal(parts.length, call.first > w.delay ? 2 : 1, `${label}: one piece for a usual call, and a solid and a faint one for a slow call`);
      for (const faint of parts.filter((rect) => rect.alpha < 1)) assert.ok(close(faint.alpha, 0.35, 1e-9), `${label}: what is not waited for is faint`);
    }
    const [, other] = w.slow;
    const seconds = (color) => inPlot.filter((rect) => rect.color === color && rect.h === 3).map((rect) => [rect.y, rect.x, rect.w].map(micro));
    assert.deepEqual(seconds(RED_COLOR), [[lineAt(other.place) + 3, xAt(w.timeout), xAt(w.timeout + other.second) - xAt(w.timeout)].map(micro)], `${label}: one second attempt as shipped, from the timeout`);
    assert.deepEqual(seconds(GREEN_COLOR), w.slow.map((call) => [lineAt(call.place) + 3, xAt(w.delay), xAt(w.delay + call.second) - xAt(w.delay)].map(micro)), `${label}: two with the rule, from the delay`);
    const marks = (color) => inPlot.filter((rect) => rect.color === color && rect.w === 2 && rect.h === 12).map((rect) => [rect.y, rect.x].map(micro));
    assert.deepEqual(marks(RED_COLOR), w.slow.map((call) => [lineAt(call.place) - 5, xAt(w.shippedOf(call))].map(micro)), `${label}: the replies as shipped`);
    assert.deepEqual(marks(GREEN_COLOR), w.slow.map((call) => [lineAt(call.place) - 5, xAt(w.ruleOf(call))].map(micro)), `${label}: the replies with the rule`);
    // The limits measure the picture that is drawn: the model's own picture of the trace, which its limits read, is the
    // one worked out here, box by box, and each box stands where the drawing puts its part.
    const seen = pictureOf(replay.trace);
    const want = pictureFor(input, w);
    const boxOf = (box) => [box.left, box.right, box.top, box.bottom].map(micro);
    for (const name of ['timeout', 'delay', 'count']) assert.deepEqual(boxOf(seen.labels[name]), boxOf(want.labels[name]), `${label}: the box of the ${name}`);
    assert.deepEqual(seen.marks.map((mark) => [mark.number, ...boxOf(mark)]), want.marks.map((mark) => [mark.number, ...boxOf(mark)]), `${label}: the box of each reply`);
    assert.deepEqual(seen.lines.map(boxOf), want.lines.map(boxOf), `${label}: the dotted lines`);
    const finished = drawnFor(replay, replay.timeline.duration);
    const resting = drawnFor(replay, countAtRest(replay));
    const textOf = (drawn, text) => drawn.texts.find((item) => item.text === text && item.alpha === 1);
    assert.deepEqual(boxOf(drawnBox(textOf(finished, `timeout ${writtenOf(w.timeout)}`))), boxOf(want.labels.timeout), `${label}: the label of the timeout where it is written`);
    assert.deepEqual(boxOf(drawnBox(textOf(finished, `delay ${writtenOf(w.delay)}`))), boxOf(want.labels.delay), `${label}: the label of the delay where it is written`);
    assert.deepEqual(boxOf(drawnBox(textOf(resting, `${w.usual} of ${w.calls.length} answered`))), boxOf(want.labels.count), `${label}: the count where the sweep rests at the delay`);
    const drawnMarks = finished.rects.filter((rect) => (rect.color === RED_COLOR || rect.color === GREEN_COLOR) && rect.w === 2 && rect.h === 12 && rect.y < AXIS_Y)
      .map((rect) => ({ left: rect.x, right: rect.x + rect.w, top: rect.y, bottom: rect.y + rect.h }));
    assert.deepEqual(new Set(drawnMarks.map(boxOf).map(String)), new Set(want.marks.map(boxOf).map(String)), `${label}: each reply where it is drawn`);
    for (const [line, color] of [[want.lines[0], RED_COLOR], [want.lines[1], GREEN_COLOR]]) {
      const dashes = finished.rects.filter((rect) => rect.color === color && rect.w === 1 && rect.h === 4);
      assert.ok(dashes.length === 32 && dashes.every((rect) => close(rect.x, line.left, 1e-9) && rect.y >= line.top && rect.y + rect.h <= line.bottom), `${label}: the dotted line within its box`);
    }
    // And the model measures a text and tells two boxes apart as the audits do.
    assert.deepEqual(boxOf(textBox('18 of 20 answered', 134, 48)), boxOf(boxAt('18 of 20 answered', 134, 48)));
    assert.deepEqual([apart(want.labels.count, want.labels.timeout), apart(want.marks[0], want.lines[0])], [gapOf(want.labels.count, want.labels.timeout), gapOf(want.marks[0], want.lines[0])]);
  }
});

test('each further input: the final scene holds the calls, both ways of waiting, and the practice line', () => {
  for (const replay of further()) {
    const { label, data: input } = replay;
    const w = workedOut(input);
    const end = replay.at(replay.timeline.duration);
    assert.equal(end.finished, true, label);
    assert.deepEqual([end.axes, end.timeoutLine, end.delayLine, end.shippedLine, end.ruleLine, end.tailLine, end.costLine, end.practiceLine], Array(8).fill(1), label);
    assert.equal(end.clock, CLOCK_END, label);
    for (const row of end.rows) {
      assert.equal(row.grown, row.first, label);
      assert.deepEqual([row.hedge, row.ruleMark, row.passed, row.shippedMark], Array(4).fill(row.secondSent ? 1 : 0), label);
      assert.deepEqual([row.dropped, row.shippedSecond], Array(2).fill(row.first > inSeconds(w.timeout) ? 1 : 0), label);
    }
    assert.deepEqual(end.rows.filter((row) => row.secondSent).map((row) => [row.number, row.shipped, row.rule]), w.slow.map((call) => [call.number, inSeconds(w.shippedOf(call)), inSeconds(w.ruleOf(call))]), label);
    assert.deepEqual([end.shipped, end.rule, end.practice, end.delay, end.timeout],
      [numbersIn(w.shipped), numbersIn(w.rule), { stopped: inSeconds(w.practice.stopped), full: inSeconds(w.practice.full), single: inSeconds(w.practice.single) }, inSeconds(w.delay), input.timeout], label);
    const lines = drawnFor(replay, replay.timeline.duration).texts.filter((item) => [352, 370, 388, 406, 424].includes(item.y)).map((item) => item.text);
    assert.deepEqual(lines, footOf(w).map(([text]) => text), `${label}: the lines at the foot`);
  }
});

test('each further input: every sampled moment is consistent: twenty rows, values in range, and steps that only add', () => {
  for (const replay of further()) {
    let before = null;
    for (let t = 0; t <= replay.timeline.duration + 1e-9; t += 0.05) {
      const now = replay.at(t);
      assert.ok(now.caption.length > 20, replay.label);
      assert.equal(now.rows.length, 20, replay.label);
      const values = [now.axes, now.timeoutLine, now.delayLine, now.shippedLine, now.ruleLine, now.tailLine, now.costLine, now.practiceLine,
        ...now.rows.flatMap((row) => [row.dropped, row.shippedSecond, row.shippedMark, row.hedge, row.ruleMark, row.passed])];
      for (const value of values) assert.ok(value >= 0 && value <= 1, `${replay.label} at ${t.toFixed(2)}`);
      assert.ok(now.clock >= 0 && now.clock <= CLOCK_END, replay.label);
      const all = [...values, now.clock, ...now.rows.map((row) => row.grown)];
      if (before) all.forEach((value, index) => assert.ok(value >= before[index], `${replay.label}: nothing is taken back at ${t.toFixed(2)}`));
      before = all;
    }
    assert.ok(replay.at(0).rows.every((row) => row.grown === 0), replay.label);
    // A moment before the start is the start, and one past the end is the end, as the player asks for both.
    assert.deepEqual(microAll(replay.at(-2)), microAll(replay.at(0)), `${replay.label}: before the start`);
    assert.deepEqual(microAll(replay.at(replay.timeline.duration + 7)), microAll(replay.at(replay.timeline.duration)), `${replay.label}: past the end`);
  }
});

test('each further input: rings close on the slow calls, the lines are drawn down, the sweep counts out to the delay, the replies grow and slide, and the lines rise in', () => {
  for (const replay of further()) motionHolds(replay);
});

test("each further input moves at the lesson's pace: every bar, line, mark and ring as far at every moment as the published steps put it", () => {
  for (const replay of [lessonReplay, ...further()]) {
    // Every 0.05 s, and the very start of each step, where a moment belongs to the step that begins there.
    const moments = [...Array.from({ length: Math.floor(replay.timeline.duration / 0.05 + 1e-9) + 1 }, (_, step) => step * 0.05),
      ...replay.timeline.beats.map((beat) => beat.start), replay.timeline.duration];
    for (const t of moments) assert.deepEqual(microAll(replay.at(t)), microAll(pacedOf(replay, t)), `${replay.label} at ${t.toFixed(2)}`);
  }
});

test('each further input: each text is written where its part of the picture stands, as solid as that part, aligned and sized as the lesson writes it', () => {
  for (const replay of [lessonReplay, ...further()]) {
    for (let t = 0; t <= replay.timeline.duration + 1e-9; t += 0.05) {
      const drawn = drawnFor(replay, t).texts.map((item) => [item.text, micro(item.x), micro(item.y), item.color, micro(item.alpha), item.align, fontSize(item.font)]);
      const wanted = textsAt(replay.at(t), replay).map(([text, x, y, color, alpha, align, size]) => [text, micro(x), micro(y), color, micro(alpha), align, size]);
      assert.deepEqual(drawn, wanted, `${replay.label} at ${t.toFixed(2)}`);
    }
  }
});

test('each further input: every bar, line, mark and ring stands where its part of the picture is, as far on show and as solid', () => {
  for (const replay of [lessonReplay, ...further()]) {
    for (let t = 0; t <= replay.timeline.duration + 1e-9; t += 0.05) {
      const drawn = drawnFor(replay, t);
      const now = replay.at(t);
      const where = `${replay.label} at ${t.toFixed(2)}`;
      assert.deepEqual(drawn.rects[0], { x: 0, y: 0, w: W, h: H, color: BG_COLOR, alpha: 1 }, `${where}: the background first`);
      assert.deepEqual(drawn.rects.slice(1).map((rect) => [micro(rect.x), micro(rect.y), micro(rect.w), micro(rect.h), rect.color, micro(rect.alpha)]), rectsAt(now, replay), `${where}: the rectangles`);
      assert.deepEqual(drawn.paths.map((item) => [item.kind, ...item.box.map(micro), item.color, micro(item.alpha)]), pathsAt(now), `${where}: the rings`);
      assert.deepEqual(drawn.strokes, [], `${where}: no outlines`);
    }
  }
});

test('each further input ends on the picture its calls give, text by text, and keeps every text and mark on the canvas and apart', () => {
  for (const replay of [lessonReplay, ...further()]) {
    const { label } = replay;
    const w = workedOut(replay.data);
    sameTexts(drawnFor(replay, replay.timeline.duration).texts, finishedTextsFor(replay), label);
    keepsApart(replay, label, everyTenth(replay), { settled: true });
    keepsApart(replay, label, [...stepEnds(replay), replay.timeline.duration, countAtRest(replay)]);
    // Every step ends on its own picture: no ring, no sweep or count, no sliding reply, every reply mark whole and every
    // text at rest.
    const rests = new Set([30, 48, 324, 352, 370, 388, 406, 424, 464, ...w.calls.map((call) => lineAt(call.place) + 4)].map((y) => y.toFixed(6)));
    for (const beat of replay.timeline.beats) {
      const drawn = drawnFor(replay, beat.start + beat.duration - 1e-6);
      assert.equal(drawn.paths.length, 0, `${label}: no ring at the end of ${beat.kind}`);
      assert.ok(!drawn.texts.some((item) => item.text.endsWith(' answered')) && !drawn.rects.some((item) => item.w === 1 && item.h > 4 && item.y < AXIS_Y), `${label}: no sweep at the end of ${beat.kind}`);
      assert.ok(!drawn.rects.some((item) => item.color === INK_COLOR && item.w === 2), `${label}: no sliding reply at the end of ${beat.kind}`);
      for (const item of drawn.rects.filter((rect) => rect.w === 2 && rect.y < AXIS_Y)) assert.ok(close(item.h, 12, 1e-9), `${label}: reply marks whole at the end of ${beat.kind}`);
      for (const item of drawn.texts) assert.ok(rests.has(item.y.toFixed(6)), `${label}: "${item.text}" in place at the end of ${beat.kind}`);
    }
    assert.ok(drawnFor(replay, replay.timeline.duration).texts.every((item) => /^[\x20-\x7e]*$/.test(item.text)), `${label}: plain letters and digits only`);
  }
});

// Inputs at the edges of the limits: the same list, under the same names, as the Python suite's. Each is the lesson's
// calls, the index shard's or the voice notes' with changes, a path and a value each (GONE takes the name away), or a
// whole input. Each is drawn (key null), or refused at the first limit it breaks, with the reason below.
const GONE = '@gone@';
const LIMIT_CASES = [
  {"name": "an input without its timeout", "base": "lesson", "changes": [[["timeout"], "@gone@"]], "key": "fields"},
  {"name": "an input without its share", "base": "lesson", "changes": [[["share"], "@gone@"]], "key": "fields"},
  {"name": "an input without its calls", "base": "lesson", "changes": [[["calls"], "@gone@"]], "key": "fields"},
  {"name": "an input with a further field", "base": "lesson", "changes": [[["seed"], 1]], "key": "fields"},
  {"name": "an input with a delay in place of its share", "base": "lesson", "changes": [[["share"], "@gone@"], [["delay"], 0.44]], "key": "fields"},
  {"name": "an input that is a list", "base": null, "input": [], "key": "fields"},
  {"name": "an input that is null", "base": null, "input": null, "key": "fields"},
  {"name": "an input that is a number", "base": null, "input": 3.0, "key": "fields"},
  {"name": "an input that is text", "base": null, "input": "calls", "key": "fields"},
  {"name": "an input without its share and with a timeout of text, refused at the fields first", "base": "lesson", "changes": [[["share"], "@gone@"], [["timeout"], "3.00"]], "key": "fields"},
  {"name": "a timeout of 3.005", "base": "lesson", "changes": [[["timeout"], 3.005]], "key": "timeout"},
  {"name": "a timeout of the double after 3.0", "base": "lesson", "changes": [[["timeout"], 3.0000000000000004]], "key": "timeout"},
  {"name": "a timeout of text", "base": "lesson", "changes": [[["timeout"], "3.00"]], "key": "timeout"},
  {"name": "a timeout of true", "base": "lesson", "changes": [[["timeout"], true]], "key": "timeout"},
  {"name": "a timeout of null", "base": "lesson", "changes": [[["timeout"], null]], "key": "timeout"},
  {"name": "a timeout too large for a double", "base": "lesson", "changes": [[["timeout"], 10000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000]], "key": "timeout"},
  {"name": "a timeout of 0", "base": "lesson", "changes": [[["timeout"], 0]], "key": "timeout"},
  {"name": "a timeout of minus zero", "base": "lesson", "changes": [[["timeout"], -0.0]], "key": "timeout"},
  {"name": "a timeout of -3.0", "base": "lesson", "changes": [[["timeout"], -3.0]], "key": "timeout"},
  {"name": "a timeout of 4.86, whose label would end past 872 px", "base": "lesson", "changes": [[["timeout"], 4.86]], "key": "timeout"},
  {"name": "a timeout of 10.5", "base": "lesson", "changes": [[["timeout"], 10.5]], "key": "timeout"},
  {"name": "a timeout of 4.85, whose label ends at 871.1 px", "base": "lesson", "changes": [[["timeout"], 4.85]], "key": null},
  {"name": "a timeout of 3, a whole number", "base": "lesson", "changes": [[["timeout"], 3]], "key": null},
  {"name": "a timeout of 4.86 and a share of 0, refused at the timeout first", "base": "lesson", "changes": [[["timeout"], 4.86], [["share"], 0]], "key": "timeout"},
  {"name": "a share of 0", "base": "lesson", "changes": [[["share"], 0]], "key": "share"},
  {"name": "a share of 100", "base": "lesson", "changes": [[["share"], 100]], "key": "share"},
  {"name": "a share of 90.5", "base": "lesson", "changes": [[["share"], 90.5]], "key": "share"},
  {"name": "a share of text", "base": "lesson", "changes": [[["share"], "90"]], "key": "share"},
  {"name": "a share of true", "base": "lesson", "changes": [[["share"], true]], "key": "share"},
  {"name": "a share of null", "base": "lesson", "changes": [[["share"], null]], "key": "share"},
  {"name": "a share too large for a double", "base": "lesson", "changes": [[["share"], 10000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000]], "key": "share"},
  {"name": "a share of -90", "base": "lesson", "changes": [[["share"], -90]], "key": "share"},
  {"name": "a share of 90.0, written with a decimal", "base": "lesson", "changes": [[["share"], 90.0]], "key": null},
  {"name": "a share of 1, whose delay is the quickest call, with nineteen slow", "base": "lesson", "changes": [[["share"], 1]], "key": "slow"},
  {"name": "a share of 99, whose delay is the slowest call, with none slow", "base": "lesson", "changes": [[["share"], 99]], "key": "slow"},
  {"name": "a share of 85, whose delay leaves three calls slow", "base": "lesson", "changes": [[["share"], 85]], "key": "slow"},
  {"name": "a share of 91, whose delay leaves one call slow", "base": "lesson", "changes": [[["share"], 91]], "key": "slow"},
  {"name": "a share of 86, which sets the same delay", "base": "lesson", "changes": [[["share"], 86]], "key": "answered"},
  {"name": "a share of 89, which sets the same delay", "base": "lesson", "changes": [[["share"], 89]], "key": "answered"},
  {"name": "a share of 0 and nineteen calls, refused at the share first", "base": "lesson", "changes": [[["share"], 0], [["calls"], [[0.31, 0.36], [0.42, 0.29], [0.28, 0.33], [0.35, 0.41], [0.39, 0.3], [0.33, 0.38], [2.4, 0.34], [0.3, 0.35], [0.44, 0.31], [0.37, 0.4], [0.29, 0.32], [0.36, 0.37], [0.41, 0.28], [5.2, 0.41], [0.32, 0.36], [0.38, 0.3], [0.34, 0.43], [0.27, 0.35], [0.4, 0.33]]]], "key": "share"},
  {"name": "calls that are a record", "base": "lesson", "changes": [[["calls"], {"1": [0.31, 0.36]}]], "key": "calls"},
  {"name": "calls that are null", "base": "lesson", "changes": [[["calls"], null]], "key": "calls"},
  {"name": "calls that are text", "base": "lesson", "changes": [[["calls"], "0.31 0.36"]], "key": "calls"},
  {"name": "nineteen calls", "base": "lesson", "changes": [[["calls"], [[0.31, 0.36], [0.42, 0.29], [0.28, 0.33], [0.35, 0.41], [0.39, 0.3], [0.33, 0.38], [2.4, 0.34], [0.3, 0.35], [0.44, 0.31], [0.37, 0.4], [0.29, 0.32], [0.36, 0.37], [0.41, 0.28], [5.2, 0.41], [0.32, 0.36], [0.38, 0.3], [0.34, 0.43], [0.27, 0.35], [0.4, 0.33]]]], "key": "calls"},
  {"name": "twenty-one calls", "base": "lesson", "changes": [[["calls"], [[0.31, 0.36], [0.42, 0.29], [0.28, 0.33], [0.35, 0.41], [0.39, 0.3], [0.33, 0.38], [2.4, 0.34], [0.3, 0.35], [0.44, 0.31], [0.37, 0.4], [0.29, 0.32], [0.36, 0.37], [0.41, 0.28], [5.2, 0.41], [0.32, 0.36], [0.38, 0.3], [0.34, 0.43], [0.27, 0.35], [0.4, 0.33], [0.35, 0.31], [0.33, 0.35]]]], "key": "calls"},
  {"name": "no calls", "base": "lesson", "changes": [[["calls"], []]], "key": "calls"},
  {"name": "one call", "base": "lesson", "changes": [[["calls"], [[0.31, 0.36]]]], "key": "calls"},
  {"name": "nineteen calls, one of them null, refused at the count first", "base": "lesson", "changes": [[["calls"], [[0.31, 0.36], [0.42, 0.29], [0.28, 0.33], [0.35, 0.41], [0.39, 0.3], [0.33, 0.38], [2.4, 0.34], [0.3, 0.35], [0.44, 0.31], [0.37, 0.4], [0.29, 0.32], [0.36, 0.37], [0.41, 0.28], [5.2, 0.41], [0.32, 0.36], [0.38, 0.3], [0.34, 0.43], [0.27, 0.35], null]]], "key": "calls"},
  {"name": "a call of one number", "base": "lesson", "changes": [[["calls", 2], [0.28]]], "key": "call"},
  {"name": "a call of three numbers", "base": "lesson", "changes": [[["calls", 2], [0.28, 0.33, 0.3]]], "key": "call"},
  {"name": "a call that is a number", "base": "lesson", "changes": [[["calls", 2], 0.28]], "key": "call"},
  {"name": "a call that is null", "base": "lesson", "changes": [[["calls", 2], null]], "key": "call"},
  {"name": "a call that is a record", "base": "lesson", "changes": [[["calls", 2], {"first": 0.28, "second": 0.33}]], "key": "call"},
  {"name": "a first attempt of 0.285", "base": "lesson", "changes": [[["calls", 2, 0], 0.285]], "key": "call"},
  {"name": "a second attempt of 0.335", "base": "lesson", "changes": [[["calls", 2, 1], 0.335]], "key": "call"},
  {"name": "a first attempt of the double after 0.28", "base": "lesson", "changes": [[["calls", 2, 0], 0.2800000000000001]], "key": "call"},
  {"name": "a first attempt of 0", "base": "lesson", "changes": [[["calls", 2, 0], 0]], "key": "call"},
  {"name": "a second attempt of 0", "base": "lesson", "changes": [[["calls", 2, 1], 0]], "key": "call"},
  {"name": "a first attempt of -0.28", "base": "lesson", "changes": [[["calls", 2, 0], -0.28]], "key": "call"},
  {"name": "a first attempt of text", "base": "lesson", "changes": [[["calls", 2, 0], "0.28"]], "key": "call"},
  {"name": "a second attempt of true", "base": "lesson", "changes": [[["calls", 2, 1], true]], "key": "call"},
  {"name": "a first attempt too long for a double", "base": "lesson", "changes": [[["calls", 2, 0], 10000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000]], "key": "call"},
  {"name": "a second attempt too long for a double", "base": "lesson", "changes": [[["calls", 2, 1], 10000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000]], "key": "call"},
  {"name": "a first attempt of 5.41 for call 14, past the end of the clock", "base": "lesson", "changes": [[["calls", 13, 0], 5.41]], "key": "call"},
  {"name": "a first attempt of 5.40 for call 14, where the clock ends", "base": "lesson", "changes": [[["calls", 13, 0], 5.4]], "key": null},
  {"name": "a second attempt of 9.99 for call 1, which is never sent", "base": "lesson", "changes": [[["calls", 0, 1], 9.99]], "key": null},
  {"name": "a first attempt of 0.01 for call 1", "base": "lesson", "changes": [[["calls", 0, 0], 0.01]], "key": null},
  {"name": "a call of one number and another of text, refused at the earlier", "base": "lesson", "changes": [[["calls", 2], [0.28]], [["calls", 0, 0], "0.31"]], "key": "call"},
  {"name": "a call of one number in twenty-one calls, refused at the count first", "base": "lesson", "changes": [[["calls"], [[0.31, 0.36], [0.42, 0.29], [0.28], [0.35, 0.41], [0.39, 0.3], [0.33, 0.38], [2.4, 0.34], [0.3, 0.35], [0.44, 0.31], [0.37, 0.4], [0.29, 0.32], [0.36, 0.37], [0.41, 0.28], [5.2, 0.41], [0.32, 0.36], [0.38, 0.3], [0.34, 0.43], [0.27, 0.35], [0.4, 0.33], [0.35, 0.31], [0.33, 0.35]]]], "key": "calls"},
  {"name": "call 7 at 0.44, as long as call 9, with one call slow", "base": "lesson", "changes": [[["calls", 6, 0], 0.44]], "key": "slow"},
  {"name": "calls 7 and 14 at 0.44, with none slow", "base": "lesson", "changes": [[["calls", 6, 0], 0.44], [["calls", 13, 0], 0.44]], "key": "slow"},
  {"name": "twenty calls that each take 0.40", "base": null, "input": {"timeout": 3.0, "share": 90, "calls": [[0.4, 0.3], [0.4, 0.3], [0.4, 0.3], [0.4, 0.3], [0.4, 0.3], [0.4, 0.3], [0.4, 0.3], [0.4, 0.3], [0.4, 0.3], [0.4, 0.3], [0.4, 0.3], [0.4, 0.3], [0.4, 0.3], [0.4, 0.3], [0.4, 0.3], [0.4, 0.3], [0.4, 0.3], [0.4, 0.3], [0.4, 0.3], [0.4, 0.3]]}, "key": "slow"},
  {"name": "call 7 at 0.44 and a share of 86, refused at the slow calls first", "base": "lesson", "changes": [[["calls", 6, 0], 0.44], [["share"], 86]], "key": "slow"},
  {"name": "a share of 86 and a timeout of 2.00, refused at the share of the answered first", "base": "lesson", "changes": [[["share"], 86], [["timeout"], 2.0]], "key": "answered"},
  {"name": "a timeout of 2.39, below call 7", "base": "lesson", "changes": [[["timeout"], 2.39]], "key": "dropped"},
  {"name": "a timeout of 2.00, below both slow calls", "base": "lesson", "changes": [[["timeout"], 2.0]], "key": "dropped"},
  {"name": "a timeout of 0.01", "base": "lesson", "changes": [[["timeout"], 0.01]], "key": "dropped"},
  {"name": "the lesson's calls in the reverse order, call 7 the one beyond the timeout", "base": "lesson", "changes": [[["calls"], [[0.35, 0.31], [0.4, 0.33], [0.27, 0.35], [0.34, 0.43], [0.38, 0.3], [0.32, 0.36], [5.2, 0.41], [0.41, 0.28], [0.36, 0.37], [0.29, 0.32], [0.37, 0.4], [0.44, 0.31], [0.3, 0.35], [2.4, 0.34], [0.33, 0.38], [0.39, 0.3], [0.35, 0.41], [0.28, 0.33], [0.42, 0.29], [0.31, 0.36]]]], "key": "dropped"},
  {"name": "the index shard's calls in the reverse order", "base": "shard", "changes": [[["calls"], [[0.85, 0.62], [0.63, 0.69], [0.72, 0.65], [5.05, 0.74], [0.91, 0.71], [0.55, 0.68], [0.79, 0.6], [0.67, 0.75], [0.96, 0.63], [0.61, 0.72], [0.88, 0.67], [0.74, 0.59], [0.52, 0.7], [0.83, 0.64], [0.69, 0.73], [0.77, 0.69], [2.85, 0.61], [0.58, 0.62], [0.71, 0.66], [0.64, 0.58]]]], "key": "dropped"},
  {"name": "calls 7 and 14 swapped", "base": "lesson", "changes": [[["calls"], [[0.31, 0.36], [0.42, 0.29], [0.28, 0.33], [0.35, 0.41], [0.39, 0.3], [0.33, 0.38], [5.2, 0.41], [0.3, 0.35], [0.44, 0.31], [0.37, 0.4], [0.29, 0.32], [0.36, 0.37], [0.41, 0.28], [2.4, 0.34], [0.32, 0.36], [0.38, 0.3], [0.34, 0.43], [0.27, 0.35], [0.4, 0.33], [0.35, 0.31]]]], "key": "dropped"},
  {"name": "a timeout of 4.80 for the voice notes, as long as call 12, with both slow calls within it", "base": "notes", "changes": [[["timeout"], 4.8]], "key": "dropped"},
  {"name": "a timeout of 4.79 for the voice notes, 0.01 below call 12", "base": "notes", "changes": [[["timeout"], 4.79]], "key": null},
  {"name": "a timeout of 2.39 and a second attempt of 1.96 for call 7, refused at the timeout's calls first", "base": "lesson", "changes": [[["timeout"], 2.39], [["calls", 6, 1], 1.96]], "key": "dropped"},
  {"name": "a second attempt of 1.96 for call 7, answering at 2.40 with its first", "base": "lesson", "changes": [[["calls", 6, 1], 1.96]], "key": "second"},
  {"name": "a second attempt of 4.76 for call 14, answering at 5.20 with its first", "base": "lesson", "changes": [[["calls", 13, 1], 4.76]], "key": "second"},
  {"name": "a second attempt of 4.22 for call 12 of the voice notes, answering at 4.80 with its first", "base": "notes", "changes": [[["calls", 11, 1], 4.22]], "key": "second"},
  {"name": "a second attempt of 4.21 for call 12 of the voice notes, answering at 4.79, after the timeout", "base": "notes", "changes": [[["calls", 11, 1], 4.21]], "key": "solid"},
  {"name": "a second attempt of 1.89 for call 4 of the index shard, refused at the second attempt before the order", "base": "shard", "changes": [[["calls", 3, 1], 1.89]], "key": "second"},
  {"name": "second attempts of 1.89 for calls 4 and 17 of the index shard, call 4 answering with its first", "base": "shard", "changes": [[["calls", 3, 1], 1.89], [["calls", 16, 1], 1.89]], "key": "second"},
  {"name": "second attempts of 1.88 for calls 4 and 17 of the index shard, call 4 answering 0.01 before its first", "base": "shard", "changes": [[["calls", 3, 1], 1.88], [["calls", 16, 1], 1.88]], "key": "marks"},
  {"name": "second attempts of 1.87 for calls 4 and 17 of the index shard, call 4 answering 0.02 before its first", "base": "shard", "changes": [[["calls", 3, 1], 1.87], [["calls", 16, 1], 1.87]], "key": null},
  {"name": "a second attempt of 0.42 for call 7, answering after call 14", "base": "lesson", "changes": [[["calls", 6, 1], 0.42]], "key": "order"},
  {"name": "a second attempt of 0.41 for call 7, answering with call 14", "base": "lesson", "changes": [[["calls", 6, 1], 0.41]], "key": null},
  {"name": "a second attempt of 0.48 for call 11 of the voice notes, answering after call 12", "base": "notes", "changes": [[["calls", 10, 1], 0.48]], "key": "order"},
  {"name": "a second attempt of 0.47 for call 11 of the voice notes, answering with call 12 on the next line", "base": "notes", "changes": [[["calls", 10, 1], 0.47]], "key": "marks"},
  {"name": "a second attempt of 0.46 for call 11 of the voice notes, answering 0.01 before call 12 on the next line", "base": "notes", "changes": [[["calls", 10, 1], 0.46]], "key": "marks"},
  {"name": "a second attempt of 0.45 for call 11 of the voice notes, answering 0.02 before call 12 on the next line", "base": "notes", "changes": [[["calls", 10, 1], 0.45]], "key": null},
  {"name": "a second attempt of 2.57 for call 14, answering at 3.01, after the timeout and off the clock as shipped, refused at the timeout first", "base": "lesson", "changes": [[["calls", 13, 1], 2.57]], "key": "solid"},
  {"name": "a timeout of 2.90 and a second attempt of 2.47 for call 14, answering at 2.91", "base": "lesson", "changes": [[["timeout"], 2.9], [["calls", 13, 1], 2.47]], "key": "solid"},
  {"name": "a timeout of 2.90 and a second attempt of 2.46 for call 14, answering at the timeout", "base": "lesson", "changes": [[["timeout"], 2.9], [["calls", 13, 1], 2.46]], "key": "mark-line"},
  {"name": "a timeout of 2.90 and a second attempt of 2.45 for call 14, answering 0.01 before the timeout", "base": "lesson", "changes": [[["timeout"], 2.9], [["calls", 13, 1], 2.45]], "key": "mark-line"},
  {"name": "a timeout of 2.90 and a second attempt of 2.44 for call 14, answering 0.02 before the timeout", "base": "lesson", "changes": [[["timeout"], 2.9], [["calls", 13, 1], 2.44]], "key": null},
  {"name": "a second attempt of 2.40 for call 14, answered as shipped at 5.40, where the clock ends", "base": "lesson", "changes": [[["calls", 13, 1], 2.4]], "key": null},
  {"name": "a second attempt of 2.41 for call 14, answered as shipped at 5.41", "base": "lesson", "changes": [[["calls", 13, 1], 2.41]], "key": "clock"},
  {"name": "a timeout of 4.85 for the index shard, call 17 answered as shipped at 5.59", "base": "shard", "changes": [[["timeout"], 4.85]], "key": "clock"},
  {"name": "eighteen calls of 4.10 and a timeout of 4.80, call 9 answered off the clock, refused there before the count meets the label of the timeout", "base": null, "input": {"timeout": 4.8, "share": 90, "calls": [[4.1, 0.3], [4.1, 0.3], [4.5, 0.3], [4.1, 0.3], [4.1, 0.3], [4.1, 0.3], [4.1, 0.3], [4.1, 0.3], [5.3, 0.65], [4.1, 0.3], [4.1, 0.3], [4.1, 0.3], [4.1, 0.3], [4.1, 0.3], [4.1, 0.3], [4.1, 0.3], [4.1, 0.3], [4.1, 0.3], [4.1, 0.3], [4.1, 0.3]]}, "key": "clock"},
  {"name": "call 7 at 1.00 and a timeout of 1.16, whose label the count comes within 0.9 px of", "base": "lesson", "changes": [[["calls", 6, 0], 1.0], [["timeout"], 1.16]], "key": "count"},
  {"name": "call 7 at 1.00 and a timeout of 1.17, whose label stands 2.4 px clear of the count", "base": "lesson", "changes": [[["calls", 6, 0], 1.0], [["timeout"], 1.17]], "key": null},
  {"name": "call 7 at 1.16 and a timeout of 1.16, refused at the count before the reply on the dotted line", "base": "lesson", "changes": [[["calls", 6, 0], 1.16], [["timeout"], 1.16]], "key": "count"},
  {"name": "a timeout of 2.40, on which call 7 is answered as shipped", "base": "lesson", "changes": [[["timeout"], 2.4]], "key": "mark-line"},
  {"name": "a timeout of 2.41, 0.01 after call 7 is answered as shipped", "base": "lesson", "changes": [[["timeout"], 2.41]], "key": "mark-line"},
  {"name": "a timeout of 2.42, 0.02 after call 7 is answered as shipped", "base": "lesson", "changes": [[["timeout"], 2.42]], "key": null},
  {"name": "a second attempt of 0.01 for call 7, answering 0.01 after the delay", "base": "lesson", "changes": [[["calls", 6, 1], 0.01]], "key": "mark-line"},
  {"name": "a second attempt of 0.02 for call 7, answering 0.02 after the delay", "base": "lesson", "changes": [[["calls", 6, 1], 0.02]], "key": null},
  {"name": "second attempts of 0.01 for calls 7 and 14", "base": "lesson", "changes": [[["calls", 6, 1], 0.01], [["calls", 13, 1], 0.01]], "key": "mark-line"},
  {"name": "second attempts of 0.02 for calls 7 and 14, call 14 answered as shipped 0.02 after the timeout", "base": "lesson", "changes": [[["calls", 6, 1], 0.02], [["calls", 13, 1], 0.02]], "key": null},
  {"name": "a timeout of 2.40 and second attempts of 1.95 for calls 7 and 14, refused at the dotted line before the replies of call 7 meet", "base": "lesson", "changes": [[["timeout"], 2.4], [["calls", 6, 1], 1.95], [["calls", 13, 1], 1.95]], "key": "mark-line"},
  {"name": "the slow calls 7 and 8, on neighboring lines", "base": "lesson", "changes": [[["calls", 7], [5.2, 0.41]], [["calls", 13], [0.3, 0.35]]], "key": null},
  {"name": "the slow calls 7 and 8, answered together with the rule on neighboring lines", "base": "lesson", "changes": [[["calls", 7], [5.2, 0.41]], [["calls", 13], [0.3, 0.35]], [["calls", 7, 1], 0.34]], "key": "marks"},
  {"name": "the slow calls 7 and 8, call 8 answered 0.01 after call 7 with the rule", "base": "lesson", "changes": [[["calls", 7], [5.2, 0.41]], [["calls", 13], [0.3, 0.35]], [["calls", 7, 1], 0.35]], "key": "marks"},
  {"name": "the slow calls 7 and 8, call 8 answered 0.02 after call 7 with the rule", "base": "lesson", "changes": [[["calls", 7], [5.2, 0.41]], [["calls", 13], [0.3, 0.35]], [["calls", 7, 1], 0.36]], "key": null},
  {"name": "a second attempt of 1.60 for call 12 of the voice notes, answering 0.02 before call 11 as shipped, on the line above", "base": "notes", "changes": [[["calls", 11, 1], 1.6]], "key": null},
  {"name": "a second attempt of 1.61 for call 12 of the voice notes, answering 0.01 before call 11 as shipped", "base": "notes", "changes": [[["calls", 11, 1], 1.61]], "key": "marks"},
  {"name": "a second attempt of 1.62 for call 12 of the voice notes, answering with call 11 as shipped", "base": "notes", "changes": [[["calls", 11, 1], 1.62]], "key": "marks"},
  {"name": "a second attempt of 1.63 for call 12 of the voice notes, answering 0.01 after call 11 as shipped", "base": "notes", "changes": [[["calls", 11, 1], 1.63]], "key": "marks"},
  {"name": "a second attempt of 1.64 for call 12 of the voice notes, answering 0.02 after call 11 as shipped", "base": "notes", "changes": [[["calls", 11, 1], 1.64]], "key": null},
];
const BASES = { lesson: data, shard: ALTERNATES[0], notes: ALTERNATES[1] };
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
  "an input without its timeout": "the input holds exactly timeout, share and calls",
  "an input without its share": "the input holds exactly timeout, share and calls",
  "an input without its calls": "the input holds exactly timeout, share and calls",
  "an input with a further field": "the input holds exactly timeout, share and calls",
  "an input with a delay in place of its share": "the input holds exactly timeout, share and calls",
  "an input that is a list": "the input holds exactly timeout, share and calls",
  "an input that is null": "the input holds exactly timeout, share and calls",
  "an input that is a number": "the input holds exactly timeout, share and calls",
  "an input that is text": "the input holds exactly timeout, share and calls",
  "an input without its share and with a timeout of text, refused at the fields first": "the input holds exactly timeout, share and calls",
  "a timeout of 3.005": "the timeout is 3.005: a number from 0.01 to 4.85 written with two decimals, as the captions write it with two decimals, and its label, 6 px right of its dotted line, ends within 872 px, 28 px from the right edge: at 4.85 it ends at 871.1",
  "a timeout of the double after 3.0": "the timeout is 3.0000000000000004: a number from 0.01 to 4.85 written with two decimals, as the captions write it with two decimals, and its label, 6 px right of its dotted line, ends within 872 px, 28 px from the right edge: at 4.85 it ends at 871.1",
  "a timeout of text": "the timeout is \"3.00\": a number from 0.01 to 4.85 written with two decimals, as the captions write it with two decimals, and its label, 6 px right of its dotted line, ends within 872 px, 28 px from the right edge: at 4.85 it ends at 871.1",
  "a timeout of true": "the timeout is true: a number from 0.01 to 4.85 written with two decimals, as the captions write it with two decimals, and its label, 6 px right of its dotted line, ends within 872 px, 28 px from the right edge: at 4.85 it ends at 871.1",
  "a timeout of null": "the timeout is null: a number from 0.01 to 4.85 written with two decimals, as the captions write it with two decimals, and its label, 6 px right of its dotted line, ends within 872 px, 28 px from the right edge: at 4.85 it ends at 871.1",
  "a timeout too large for a double": "the timeout is Infinity: a number from 0.01 to 4.85 written with two decimals, as the captions write it with two decimals, and its label, 6 px right of its dotted line, ends within 872 px, 28 px from the right edge: at 4.85 it ends at 871.1",
  "a timeout of 0": "the timeout is 0: a number from 0.01 to 4.85 written with two decimals, as the captions write it with two decimals, and its label, 6 px right of its dotted line, ends within 872 px, 28 px from the right edge: at 4.85 it ends at 871.1",
  "a timeout of minus zero": "the timeout is 0: a number from 0.01 to 4.85 written with two decimals, as the captions write it with two decimals, and its label, 6 px right of its dotted line, ends within 872 px, 28 px from the right edge: at 4.85 it ends at 871.1",
  "a timeout of -3.0": "the timeout is -3: a number from 0.01 to 4.85 written with two decimals, as the captions write it with two decimals, and its label, 6 px right of its dotted line, ends within 872 px, 28 px from the right edge: at 4.85 it ends at 871.1",
  "a timeout of 4.86, whose label would end past 872 px": "the timeout is 4.86: a number from 0.01 to 4.85 written with two decimals, as the captions write it with two decimals, and its label, 6 px right of its dotted line, ends within 872 px, 28 px from the right edge: at 4.85 it ends at 871.1",
  "a timeout of 10.5": "the timeout is 10.5: a number from 0.01 to 4.85 written with two decimals, as the captions write it with two decimals, and its label, 6 px right of its dotted line, ends within 872 px, 28 px from the right edge: at 4.85 it ends at 871.1",
  "a timeout of 4.86 and a share of 0, refused at the timeout first": "the timeout is 4.86: a number from 0.01 to 4.85 written with two decimals, as the captions write it with two decimals, and its label, 6 px right of its dotted line, ends within 872 px, 28 px from the right edge: at 4.85 it ends at 871.1",
  "a share of 0": "the share is 0: a whole number from 1 to 99, as the caption says that the rule sets the delay where so many in a hundred first attempts have answered",
  "a share of 100": "the share is 100: a whole number from 1 to 99, as the caption says that the rule sets the delay where so many in a hundred first attempts have answered",
  "a share of 90.5": "the share is 90.5: a whole number from 1 to 99, as the caption says that the rule sets the delay where so many in a hundred first attempts have answered",
  "a share of text": "the share is \"90\": a whole number from 1 to 99, as the caption says that the rule sets the delay where so many in a hundred first attempts have answered",
  "a share of true": "the share is true: a whole number from 1 to 99, as the caption says that the rule sets the delay where so many in a hundred first attempts have answered",
  "a share of null": "the share is null: a whole number from 1 to 99, as the caption says that the rule sets the delay where so many in a hundred first attempts have answered",
  "a share too large for a double": "the share is Infinity: a whole number from 1 to 99, as the caption says that the rule sets the delay where so many in a hundred first attempts have answered",
  "a share of -90": "the share is -90: a whole number from 1 to 99, as the caption says that the rule sets the delay where so many in a hundred first attempts have answered",
  "a share of 1, whose delay is the quickest call, with nineteen slow": "19 calls take longer than the delay, 0.27 seconds: 2, as the captions follow two slow calls",
  "a share of 99, whose delay is the slowest call, with none slow": "0 calls take longer than the delay, 5.20 seconds: 2, as the captions follow two slow calls",
  "a share of 85, whose delay leaves three calls slow": "3 calls take longer than the delay, 0.42 seconds: 2, as the captions follow two slow calls",
  "a share of 91, whose delay leaves one call slow": "1 call takes longer than the delay, 2.40 seconds: 2, as the captions follow two slow calls",
  "a share of 86, which sets the same delay": "18 of the 20 first attempts have answered by the delay, 0.44 seconds, 90 in a hundred: the share, 86 in a hundred, as the caption says that the rule sets the delay where 86 in a hundred first attempts have answered",
  "a share of 89, which sets the same delay": "18 of the 20 first attempts have answered by the delay, 0.44 seconds, 90 in a hundred: the share, 89 in a hundred, as the caption says that the rule sets the delay where 89 in a hundred first attempts have answered",
  "a share of 0 and nineteen calls, refused at the share first": "the share is 0: a whole number from 1 to 99, as the caption says that the rule sets the delay where so many in a hundred first attempts have answered",
  "calls that are a record": "the calls are {\"1\":[0.31,0.36]}: a list of 20, as the title counts twenty",
  "calls that are null": "the calls are null: a list of 20, as the title counts twenty",
  "calls that are text": "the calls are \"0.31 0.36\": a list of 20, as the title counts twenty",
  "nineteen calls": "the list holds 19 calls: 20, as the title counts twenty",
  "twenty-one calls": "the list holds 21 calls: 20, as the title counts twenty",
  "no calls": "the list holds 0 calls: 20, as the title counts twenty",
  "one call": "the list holds 1 call: 20, as the title counts twenty",
  "nineteen calls, one of them null, refused at the count first": "the list holds 19 calls: 20, as the title counts twenty",
  "a call of one number": "call 3 is [0.28]: a pair of seconds, each above 0 and written with two decimals, as the figure writes seconds with two, the first attempt's at most 5.40, as its line ends on the clock, which runs to 5.40",
  "a call of three numbers": "call 3 is [0.28,0.33,0.3]: a pair of seconds, each above 0 and written with two decimals, as the figure writes seconds with two, the first attempt's at most 5.40, as its line ends on the clock, which runs to 5.40",
  "a call that is a number": "call 3 is 0.28: a pair of seconds, each above 0 and written with two decimals, as the figure writes seconds with two, the first attempt's at most 5.40, as its line ends on the clock, which runs to 5.40",
  "a call that is null": "call 3 is null: a pair of seconds, each above 0 and written with two decimals, as the figure writes seconds with two, the first attempt's at most 5.40, as its line ends on the clock, which runs to 5.40",
  "a call that is a record": "call 3 is {\"first\":0.28,\"second\":0.33}: a pair of seconds, each above 0 and written with two decimals, as the figure writes seconds with two, the first attempt's at most 5.40, as its line ends on the clock, which runs to 5.40",
  "a first attempt of 0.285": "call 3 is [0.285,0.33]: a pair of seconds, each above 0 and written with two decimals, as the figure writes seconds with two, the first attempt's at most 5.40, as its line ends on the clock, which runs to 5.40",
  "a second attempt of 0.335": "call 3 is [0.28,0.335]: a pair of seconds, each above 0 and written with two decimals, as the figure writes seconds with two, the first attempt's at most 5.40, as its line ends on the clock, which runs to 5.40",
  "a first attempt of the double after 0.28": "call 3 is [0.2800000000000001,0.33]: a pair of seconds, each above 0 and written with two decimals, as the figure writes seconds with two, the first attempt's at most 5.40, as its line ends on the clock, which runs to 5.40",
  "a first attempt of 0": "call 3 is [0,0.33]: a pair of seconds, each above 0 and written with two decimals, as the figure writes seconds with two, the first attempt's at most 5.40, as its line ends on the clock, which runs to 5.40",
  "a second attempt of 0": "call 3 is [0.28,0]: a pair of seconds, each above 0 and written with two decimals, as the figure writes seconds with two, the first attempt's at most 5.40, as its line ends on the clock, which runs to 5.40",
  "a first attempt of -0.28": "call 3 is [-0.28,0.33]: a pair of seconds, each above 0 and written with two decimals, as the figure writes seconds with two, the first attempt's at most 5.40, as its line ends on the clock, which runs to 5.40",
  "a first attempt of text": "call 3 is [\"0.28\",0.33]: a pair of seconds, each above 0 and written with two decimals, as the figure writes seconds with two, the first attempt's at most 5.40, as its line ends on the clock, which runs to 5.40",
  "a second attempt of true": "call 3 is [0.28,true]: a pair of seconds, each above 0 and written with two decimals, as the figure writes seconds with two, the first attempt's at most 5.40, as its line ends on the clock, which runs to 5.40",
  "a first attempt too long for a double": "call 3 is [null,0.33]: a pair of seconds, each above 0 and written with two decimals, as the figure writes seconds with two, the first attempt's at most 5.40, as its line ends on the clock, which runs to 5.40",
  "a second attempt too long for a double": "call 3 is [0.28,null]: a pair of seconds, each above 0 and written with two decimals, as the figure writes seconds with two, the first attempt's at most 5.40, as its line ends on the clock, which runs to 5.40",
  "a first attempt of 5.41 for call 14, past the end of the clock": "call 14 is [5.41,0.41]: a pair of seconds, each above 0 and written with two decimals, as the figure writes seconds with two, the first attempt's at most 5.40, as its line ends on the clock, which runs to 5.40",
  "a call of one number and another of text, refused at the earlier": "call 1 is [\"0.31\",0.36]: a pair of seconds, each above 0 and written with two decimals, as the figure writes seconds with two, the first attempt's at most 5.40, as its line ends on the clock, which runs to 5.40",
  "a call of one number in twenty-one calls, refused at the count first": "the list holds 21 calls: 20, as the title counts twenty",
  "call 7 at 0.44, as long as call 9, with one call slow": "1 call takes longer than the delay, 0.44 seconds: 2, as the captions follow two slow calls",
  "calls 7 and 14 at 0.44, with none slow": "0 calls take longer than the delay, 0.44 seconds: 2, as the captions follow two slow calls",
  "twenty calls that each take 0.40": "0 calls take longer than the delay, 0.40 seconds: 2, as the captions follow two slow calls",
  "call 7 at 0.44 and a share of 86, refused at the slow calls first": "1 call takes longer than the delay, 0.44 seconds: 2, as the captions follow two slow calls",
  "a share of 86 and a timeout of 2.00, refused at the share of the answered first": "18 of the 20 first attempts have answered by the delay, 0.44 seconds, 90 in a hundred: the share, 86 in a hundred, as the caption says that the rule sets the delay where 86 in a hundred first attempts have answered",
  "a timeout of 2.39, below call 7": "call 7 takes 2.40 seconds and call 14 5.20, with a timeout of 2.39: the first of the two within the timeout and the later beyond it, as the caption says that call 7 is waited for in full and call 14 is dropped at the timeout",
  "a timeout of 2.00, below both slow calls": "call 7 takes 2.40 seconds and call 14 5.20, with a timeout of 2.00: the first of the two within the timeout and the later beyond it, as the caption says that call 7 is waited for in full and call 14 is dropped at the timeout",
  "a timeout of 0.01": "call 7 takes 2.40 seconds and call 14 5.20, with a timeout of 0.01: the first of the two within the timeout and the later beyond it, as the caption says that call 7 is waited for in full and call 14 is dropped at the timeout",
  "the lesson's calls in the reverse order, call 7 the one beyond the timeout": "call 7 takes 5.20 seconds and call 14 2.40, with a timeout of 3.00: the first of the two within the timeout and the later beyond it, as the caption says that call 7 is waited for in full and call 14 is dropped at the timeout",
  "the index shard's calls in the reverse order": "call 4 takes 5.05 seconds and call 17 2.85, with a timeout of 3.50: the first of the two within the timeout and the later beyond it, as the caption says that call 4 is waited for in full and call 17 is dropped at the timeout",
  "calls 7 and 14 swapped": "call 7 takes 5.20 seconds and call 14 2.40, with a timeout of 3.00: the first of the two within the timeout and the later beyond it, as the caption says that call 7 is waited for in full and call 14 is dropped at the timeout",
  "a timeout of 4.80 for the voice notes, as long as call 12, with both slow calls within it": "call 11 takes 2.20 seconds and call 12 4.80, with a timeout of 4.80: the first of the two within the timeout and the later beyond it, as the caption says that call 11 is waited for in full and call 12 is dropped at the timeout",
  "a timeout of 2.39 and a second attempt of 1.96 for call 7, refused at the timeout's calls first": "call 7 takes 2.40 seconds and call 14 5.20, with a timeout of 2.39: the first of the two within the timeout and the later beyond it, as the caption says that call 7 is waited for in full and call 14 is dropped at the timeout",
  "a second attempt of 1.96 for call 7, answering at 2.40 with its first": "a second attempt for call 7, sent at the delay, 0.44, would answer at 2.40, not before its first attempt, at 2.40: before it, as the caption says that the call takes the answer that comes first, the second one, and the practice stops the first attempt, which lost",
  "a second attempt of 4.76 for call 14, answering at 5.20 with its first": "a second attempt for call 14, sent at the delay, 0.44, would answer at 5.20, not before its first attempt, at 5.20: before it, as the caption says that the call takes the answer that comes first, the second one, and the practice stops the first attempt, which lost",
  "a second attempt of 4.22 for call 12 of the voice notes, answering at 4.80 with its first": "a second attempt for call 12, sent at the delay, 0.58, would answer at 4.80, not before its first attempt, at 4.80: before it, as the caption says that the call takes the answer that comes first, the second one, and the practice stops the first attempt, which lost",
  "a second attempt of 4.21 for call 12 of the voice notes, answering at 4.79, after the timeout": "with the rule call 12 is answered at 4.79, after the timeout, 2.50: by it, as its line is solid up to that reply and fades beyond the timeout, where the attempt that shipped is dropped",
  "a second attempt of 1.89 for call 4 of the index shard, refused at the second attempt before the order": "a second attempt for call 4, sent at the delay, 0.96, would answer at 2.85, not before its first attempt, at 2.85: before it, as the caption says that the call takes the answer that comes first, the second one, and the practice stops the first attempt, which lost",
  "second attempts of 1.89 for calls 4 and 17 of the index shard, call 4 answering with its first": "a second attempt for call 4, sent at the delay, 0.96, would answer at 2.85, not before its first attempt, at 2.85: before it, as the caption says that the call takes the answer that comes first, the second one, and the practice stops the first attempt, which lost",
  "second attempts of 1.88 for calls 4 and 17 of the index shard, call 4 answering 0.01 before its first": "the reply of call 4 as shipped and the reply of call 4 with the rule come within 1 px of each other: apart, as each reply is seen on its own",
  "a second attempt of 0.42 for call 7, answering after call 14": "with the rule call 7 is answered at 0.86 and call 14 at 0.85: call 7 no later, as the figure slides the reply of call 7 to the 95th percentile and that of call 14 to the slowest",
  "a second attempt of 0.48 for call 11 of the voice notes, answering after call 12": "with the rule call 11 is answered at 1.06 and call 12 at 1.05: call 11 no later, as the figure slides the reply of call 11 to the 95th percentile and that of call 12 to the slowest",
  "a second attempt of 0.47 for call 11 of the voice notes, answering with call 12 on the next line": "the reply of call 11 with the rule and the reply of call 12 with the rule come within 1 px of each other: apart, as each reply is seen on its own",
  "a second attempt of 0.46 for call 11 of the voice notes, answering 0.01 before call 12 on the next line": "the reply of call 11 with the rule and the reply of call 12 with the rule come within 1 px of each other: apart, as each reply is seen on its own",
  "a second attempt of 2.57 for call 14, answering at 3.01, after the timeout and off the clock as shipped, refused at the timeout first": "with the rule call 14 is answered at 3.01, after the timeout, 3.00: by it, as its line is solid up to that reply and fades beyond the timeout, where the attempt that shipped is dropped",
  "a timeout of 2.90 and a second attempt of 2.47 for call 14, answering at 2.91": "with the rule call 14 is answered at 2.91, after the timeout, 2.90: by it, as its line is solid up to that reply and fades beyond the timeout, where the attempt that shipped is dropped",
  "a timeout of 2.90 and a second attempt of 2.46 for call 14, answering at the timeout": "the reply of call 14 with the rule comes within 1 px of the dotted line of the timeout: clear of it, as a reply is seen apart from the line",
  "a timeout of 2.90 and a second attempt of 2.45 for call 14, answering 0.01 before the timeout": "the reply of call 14 with the rule comes within 1 px of the dotted line of the timeout: clear of it, as a reply is seen apart from the line",
  "a second attempt of 2.41 for call 14, answered as shipped at 5.41": "as shipped call 14 is answered at 5.41, the timeout and 2.41 more: by 5.40, as its second attempt and its reply are drawn on the clock, which runs to 5.40",
  "a timeout of 4.85 for the index shard, call 17 answered as shipped at 5.59": "as shipped call 17 is answered at 5.59, the timeout and 0.74 more: by 5.40, as its second attempt and its reply are drawn on the clock, which runs to 5.40",
  "eighteen calls of 4.10 and a timeout of 4.80, call 9 answered off the clock, refused there before the count meets the label of the timeout": "as shipped call 9 is answered at 5.45, the timeout and 0.65 more: by 5.40, as its second attempt and its reply are drawn on the clock, which runs to 5.40",
  "call 7 at 1.00 and a timeout of 1.16, whose label the count comes within 0.9 px of": "the count of the sweep at the delay, 18 of 20 answered comes within 1 px of the label of the timeout: clear of it, as the count stands beside that label while the sweep rests at the delay",
  "call 7 at 1.16 and a timeout of 1.16, refused at the count before the reply on the dotted line": "the count of the sweep at the delay, 18 of 20 answered comes within 1 px of the label of the timeout: clear of it, as the count stands beside that label while the sweep rests at the delay",
  "a timeout of 2.40, on which call 7 is answered as shipped": "the reply of call 7 as shipped comes within 1 px of the dotted line of the timeout: clear of it, as a reply is seen apart from the line",
  "a timeout of 2.41, 0.01 after call 7 is answered as shipped": "the reply of call 7 as shipped comes within 1 px of the dotted line of the timeout: clear of it, as a reply is seen apart from the line",
  "a second attempt of 0.01 for call 7, answering 0.01 after the delay": "the reply of call 7 with the rule comes within 1 px of the dotted line of the delay: clear of it, as a reply is seen apart from the line",
  "second attempts of 0.01 for calls 7 and 14": "the reply of call 7 with the rule comes within 1 px of the dotted line of the delay: clear of it, as a reply is seen apart from the line",
  "a timeout of 2.40 and second attempts of 1.95 for calls 7 and 14, refused at the dotted line before the replies of call 7 meet": "the reply of call 7 as shipped comes within 1 px of the dotted line of the timeout: clear of it, as a reply is seen apart from the line",
  "the slow calls 7 and 8, answered together with the rule on neighboring lines": "the reply of call 7 with the rule and the reply of call 8 with the rule come within 1 px of each other: apart, as each reply is seen on its own",
  "the slow calls 7 and 8, call 8 answered 0.01 after call 7 with the rule": "the reply of call 7 with the rule and the reply of call 8 with the rule come within 1 px of each other: apart, as each reply is seen on its own",
  "a second attempt of 1.61 for call 12 of the voice notes, answering 0.01 before call 11 as shipped": "the reply of call 11 as shipped and the reply of call 12 with the rule come within 1 px of each other: apart, as each reply is seen on its own",
  "a second attempt of 1.62 for call 12 of the voice notes, answering with call 11 as shipped": "the reply of call 11 as shipped and the reply of call 12 with the rule come within 1 px of each other: apart, as each reply is seen on its own",
  "a second attempt of 1.63 for call 12 of the voice notes, answering 0.01 after call 11 as shipped": "the reply of call 11 as shipped and the reply of call 12 with the rule come within 1 px of each other: apart, as each reply is seen on its own",
};
const KEYS = [
  ['fields', /^the input holds exactly /],
  ['timeout', /^the timeout is /],
  ['share', /^the share is /],
  ['calls', /^(the calls are |the list holds \d+ calls?: )/],
  ['call', /^call \d+ is /],
  ['slow', /^\d+ calls? takes? longer than the delay, /],
  ['answered', /^\d+ of the \d+ first attempts have answered by the delay, /],
  ['dropped', /^call \d+ takes [\d.]+ seconds and call \d+ [\d.]+, with a timeout of /],
  ['second', /^a second attempt for call \d+, sent at the delay, /],
  ['order', /^with the rule call \d+ is answered at [\d.]+ and call \d+ at /],
  ['solid', /^with the rule call \d+ is answered at [\d.]+, after the timeout, /],
  ['clock', /^as shipped call \d+ is answered at /],
  ['count', /^the count of the sweep at the delay, /],
  ['mark-line', /^the reply of call \d+ (as shipped|with the rule) comes within 1 px of the dotted line of the (timeout|delay): /],
  ['marks', /^the reply of call \d+ (as shipped|with the rule) and the reply of call \d+ (as shipped|with the rule) come within 1 px of each other: /],
];
const keyOf = (message) => {
  const found = KEYS.filter(([, pattern]) => pattern.test(message));
  assert.equal(found.length, 1, `one limit names: ${message}`);
  return found[0][0];
};

test('the further inputs are drawn only within the limits: each input at an edge is drawn, or refused with its reason', () => {
  assert.equal(PREFIX, 'these calls cannot be drawn truthfully: ');
  assert.deepEqual([LIMIT_CASES.length, new Set(LIMIT_CASES.map(({ name }) => name)).size], [126, 126]);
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
      assert.equal(drawable(input), false, `${name}: a condition worked out here fails too`);
      continue;
    }
    assert.equal(entry.key, null, `${name} is drawn`);
    drawn.push(name);
    // Calls drawn at an edge are traced as they are worked out here, every condition holds of them, their captions say
    // what those come to, they finish on the texts that gives, keep every text and mark on the canvas and apart, and at
    // every quarter second their bars, marks and rings are those their steps call for.
    traceHolds(built, input, name);
    claimsHold(input, name);
    const replay = replayOf(input, null, name);
    assert.deepEqual(replay.timeline.beats.map((beat) => beat.caption), captionsFor(input), `${name}: the captions say what the calls come to`);
    sameTexts(drawnFor(replay, replay.timeline.duration).texts, finishedTextsFor(replay), name);
    keepsApart(replay, name, [...stepEnds(replay), replay.timeline.duration, countAtRest(replay)]);
    for (let t = 0; t <= replay.timeline.duration + 1e-9; t += 0.25) {
      const frameNow = drawnFor(replay, t);
      const now = replay.at(t);
      assert.deepEqual(frameNow.rects.slice(1).map((rect) => [micro(rect.x), micro(rect.y), micro(rect.w), micro(rect.h), rect.color, micro(rect.alpha)]), rectsAt(now, replay), `${name} at ${t.toFixed(2)}: the rectangles`);
      assert.deepEqual(frameNow.paths.map((item) => [item.kind, ...item.box.map(micro), item.color, micro(item.alpha)]), pathsAt(now), `${name} at ${t.toFixed(2)}: the rings`);
      assert.deepEqual(microAll(now), microAll(pacedOf(replay, t)), `${name} at ${t.toFixed(2)}: the pace`);
    }
  }
  assert.deepEqual(refused, REFUSALS);
  assert.equal(drawn.length, 20, 'Twenty inputs at an edge are drawn');
  assert.deepEqual(new Set(Object.values(refused).map(keyOf)), new Set(KEYS.map(([key]) => key)), 'every limit refuses an input first');
  // The clock runs from 0.00 at 62 px to 5.40 at 872, 150 px a second, and the calls' lines from 60 px, 12.4 px apart. The
  // label of the timeout, 12 characters, ends at 871.1 for a timeout of 4.85 but at 872.6 for 4.86. The count at the
  // delay, 17 characters, is 107.1 px long, so the label of the timeout stands 2.4 px clear of it 0.73 seconds after the
  // delay, and 0.9 px from it 0.72 after. A reply is marked 2 px wide and 12 tall, from 5 px above its call's line, so the
  // replies of two calls on neighboring lines stand 0.4 px apart up and down, and are held apart across: a reply 0.02
  // seconds from another, 3 px along the clock, stands 1 px clear of it, and one 0.01 seconds away overlaps it. The
  // longest line at the foot, of the tail, has 103 characters, which end at 676.9, as every number it writes is under
  // ten seconds.
  assert.deepEqual([COUNT, SLOW, CHAR, ASCENT, DESCENT, GAP, MARK, DOTTED, RIGHT, LEFT, X0, PER_SECOND, ROW_STEP], [20, 2, 6.3, 8.19, 2.31, 1, 2, 1, 872, 28, 62, 150, 12.4]);
  assert.ok(close(xAt(CLOCK), 872) && close(xOf(CLOCK_END), 872) && close(lineAt(19), rowY(19)));
  assert.deepEqual([micro(xAt(485) + 6 + 12 * 6.3), micro(xAt(486) + 6 + 12 * 6.3)], [871.1, 872.6]);
  assert.deepEqual([micro((xAt(44 + 73) + 6) - (xAt(44) + 6 + 17 * 6.3)), micro((xAt(44 + 72) + 6) - (xAt(44) + 6 + 17 * 6.3))], [2.4, 0.9]);
  assert.deepEqual([micro(lineAt(1) - 5 - (lineAt(0) + 7)), micro(xAt(2) - (xAt(0) + 2)), micro(xAt(1) - (xAt(0) + 2))], [0.4, 1, -0.5]);
  const longest = 'the median stays 0.00; the 95th percentile falls from 0.00 to 0.00, the slowest reply from 0.00 to 0.00';
  assert.deepEqual([longest.length, micro(LEFT + longest.length * CHAR)], [103, 676.9]);
});

// The sweep of the count tests, the same in both suites: the lesson's twenty calls with every timeout from 0.01 to 4.90
// seconds in hundredths; with the first attempts of calls 7 and 14 each from 0.45 to 5.40 in steps of 0.15; with the
// second attempts of calls 7 and 14 each from 0.01 to 2.41 in steps of 0.08; with the two slow calls, of 2.40 and 5.20,
// at every pair of places in either order, the eighteen others keeping their order; and with every share from 1 to 99.
const SWEEP_CALLS = [[0.31, 0.36], [0.42, 0.29], [0.28, 0.33], [0.35, 0.41], [0.39, 0.3], [0.33, 0.38], [2.4, 0.34], [0.3, 0.35], [0.44, 0.31], [0.37, 0.4],
  [0.29, 0.32], [0.36, 0.37], [0.41, 0.28], [5.2, 0.41], [0.32, 0.36], [0.38, 0.3], [0.34, 0.43], [0.27, 0.35], [0.4, 0.33], [0.35, 0.31]];
const sweepInput = (timeout, share, calls) => ({ timeout, share, calls: calls.map((call) => [...call]) });
const sweepWith = (seven, fourteen) => SWEEP_CALLS.map((call, place) => (place === 6 ? seven(call) : (place === 13 ? fourteen(call) : call)));
const SWEEP_USUAL = SWEEP_CALLS.filter(([first]) => first < 1);
const SWEEP = [];
for (let t = 1; t <= 490; t += 1) SWEEP.push(['timeouts', `a timeout of ${(t / 100).toFixed(2)}`, sweepInput(t / 100, 90, SWEEP_CALLS)]);
for (let a = 45; a <= 540; a += 15) {
  for (let b = 45; b <= 540; b += 15) {
    SWEEP.push(['firsts', `calls 7 and 14 at ${(a / 100).toFixed(2)} and ${(b / 100).toFixed(2)}`, sweepInput(3, 90, sweepWith(([, second]) => [a / 100, second], ([, second]) => [b / 100, second]))]);
  }
}
for (let a = 1; a <= 241; a += 8) {
  for (let b = 1; b <= 241; b += 8) {
    SWEEP.push(['seconds', `second attempts of ${(a / 100).toFixed(2)} and ${(b / 100).toFixed(2)} for calls 7 and 14`, sweepInput(3, 90, sweepWith(([first]) => [first, a / 100], ([first]) => [first, b / 100]))]);
  }
}
for (let one = 0; one < 20; one += 1) {
  for (let other = one + 1; other < 20; other += 1) {
    for (const [early, late] of [[[2.4, 0.34], [5.2, 0.41]], [[5.2, 0.41], [2.4, 0.34]]]) {
      let next = 0;
      const calls = Array.from({ length: 20 }, (_, place) => (place === one ? early : (place === other ? late : SWEEP_USUAL[next++])));
      SWEEP.push(['places', `calls ${one + 1} and ${other + 1} at ${early[0].toFixed(2)} and ${late[0].toFixed(2)}`, sweepInput(3, 90, calls)]);
    }
  }
}
for (let share = 1; share <= 99; share += 1) SWEEP.push(['shares', `a share of ${share}`, sweepInput(3, share, SWEEP_CALLS)]);
// Every timeout from 0.01 to 4.90 for the lesson's calls; the first attempts of calls 7 and 14 each from 0.45 to 5.40 in
// steps of 0.15, and their second attempts each from 0.01 to 2.41 in steps of 0.08; the two slow calls at every pair of
// places, in either order; and every share from 1 to 99: the model draws exactly those every condition holds of, worked
// out here, and refuses every other. Every caption is read at 60 characters a second at most, and the picture keeps
// every text and mark on the canvas and apart.
test('the further inputs: every set of calls the limits allow is drawn at a reading pace and fits the canvas, and every other is refused', () => {
  const KINDS_SWEPT = ['timeouts', 'firsts', 'seconds', 'places', 'shares'];
  const swept = Object.fromEntries(KINDS_SWEPT.map((kind) => [kind, 0]));
  const allowed = Object.fromEntries(KINDS_SWEPT.map((kind) => [kind, 0]));
  const longest = { shipped: 0, rule: 0, tail: 0, cost: 0, practice: 0 };
  let fastest = 0;
  for (const [kind, what, input] of SWEEP) {
    swept[kind] += 1;
    if (!drawable(input)) {
      assert.throws(() => buildTrace(input), (error) => error instanceof RangeError && error.message.startsWith(PREFIX), `${what}: refused`);
      continue;
    }
    allowed[kind] += 1;
    const replay = replayOf(input, null, what);
    traceHolds(replay.trace, input, what);
    claimsHold(input, what);
    assert.deepEqual(replay.timeline.beats.map((beat) => beat.caption), captionsFor(input), what);
    for (const beat of replay.timeline.beats) fastest = Math.max(fastest, beat.caption.length / beat.duration);
    footOf(workedOut(input)).forEach(([text], index) => { longest[LINE_KINDS[index]] = Math.max(longest[LINE_KINDS[index]], text.length); });
    keepsApart(replay, what, [...stepEnds(replay), replay.timeline.duration, countAtRest(replay)]);
  }
  assert.deepEqual(swept, { timeouts: 490, firsts: 1156, seconds: 961, places: 380, shares: 99 });
  assert.deepEqual(allowed, { timeouts: 244, firsts: 224, seconds: 420, places: 190, shares: 1 }, 'the counts allowed');
  assert.deepEqual(longest, { shipped: 79, rule: 80, tail: 103, cost: 55, practice: 75 }, 'the longest lines at the foot in the sweep');
  assert.ok(fastest <= 60, `the fastest caption is read at ${fastest.toFixed(2)} characters a second`);
});
