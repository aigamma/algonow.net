// The lesson animation must replay the real serving: its trace is compared
// with the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, inTurn, firstFree, serve, waitLevels, xOf, laneY,
  X_NAME, X0, PX, ARRIVE_Y, PANEL_TOP, LANE, BAR, LEVEL_TOP, LEVEL, LONG, SPAN, W, H } from '../scenarios/one-queue-in-front-of-all-replicas/visuals/oneQueueModel.js';

const at = (relative) => new URL(`../scenarios/one-queue-in-front-of-all-replicas/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(at('requests.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(at('expected-trace.json'), 'utf8'));
const output = fs.readFileSync(at('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(at('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const endOf = (kind) => beatOf(kind).start + beatOf(kind).duration - 0.01;
const REQUESTS = data.requests;
const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c', SLATE = '#8696b8', VIOLET = '#b78cff';
const near = (one, other) => Math.abs(one - other) < 1e-6;
const SHIPPED = [[0, 0], [1, 0], [2, 0], [0, 24], [1, 0], [2, 0], [0, 21], [1, 0], [2, 24], [0, 18], [1, 0], [2, 21]];
const QUEUED = [[0, 0], [1, 0], [2, 0], [1, 0], [2, 0], [1, 0], [2, 0], [2, 1], [2, 2], [2, 3], [2, 4], [2, 5]];
const LATE = [[0, 0], [1, 0], [1, 1], [1, 2], [1, 3], [2, 2], [1, 2], [1, 3], [1, 4], [1, 5], [1, 6], [1, 7]];
// One queue another way: a clock ticks through the seconds, and the first request in line goes to the replica that has been
// free longest. Nothing here looks ahead.
function queueByTheClock(requests, readyAt) {
  const freeFrom = [...readyAt];
  const line = [];
  const served = new Array(requests.length).fill(null);
  let arrived = 0;
  let done = 0;
  for (let clock = 0; done < requests.length; clock += 1) {
    while (arrived < requests.length && requests[arrived][0] <= clock) { line.push(arrived); arrived += 1; }
    while (line.length > 0) {
      const free = freeFrom.map((second, replica) => [second, replica]).filter(([second]) => second <= clock).sort((one, other) => one[0] - other[0] || one[1] - other[1]);
      if (free.length === 0) break;
      const number = line.shift();
      served[number] = [free[0][1], clock - requests[number][0]];
      freeFrom[free[0][1]] = clock + requests[number][1];
      done += 1;
    }
  }
  return served;
}
// A context that writes down the text and the rectangles that are drawn, with their color.
function recorder() {
  const calls = new Set();
  const written = [];
  const rects = [];
  const state = { globalAlpha: 1 };
  const ctx = new Proxy({}, {
    get: (target, name) => (name === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(name));
      if (name === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle, alpha: state.globalAlpha, align: state.textAlign });
      if (name === 'fillRect') rects.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.fillStyle, alpha: state.globalAlpha });
      return undefined;
    }),
    set: (target, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written, rects };
}
const drawn = (seconds) => { const out = recorder(); drawScene(out.ctx, scene(seconds)); return out; };
// The parts of one picture: the bars of the work, the lines of the waits, and the links from a line up to its bar.
const inPanel = (rect, panel) => rect.y >= PANEL_TOP[panel] - 1 && rect.y < PANEL_TOP[panel] + 3 * LANE - 6;
const barsOf = (picture, panel) => picture.rects.filter((rect) => rect.h === BAR && (rect.color === SLATE || rect.color === VIOLET) && inPanel(rect, panel));
const linesOf = (picture, panel) => picture.rects.filter((rect) => rect.h === 2 && rect.color === INK && inPanel(rect, panel));
// A link starts at the bottom of a bar; the small mark at the start of a wait line does not.
const linksOf = (picture, panel) => picture.rects.filter((rect) => rect.w === 1 && rect.color === INK && inPanel(rect, panel) && near((rect.y - PANEL_TOP[panel]) % LANE, BAR));

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual([serve(REQUESTS, [0, 0, 0], inTurn), serve(REQUESTS, [0, 0, 0], firstFree), serve(REQUESTS, [0, 0, 12], firstFree)], [SHIPPED, QUEUED, LATE]);
  for (const readyAt of [[0, 0, 0], [0, 0, 12], [12, 0, 0], [0, 12, 0], [5, 5, 5], [0], [0, 0], [3, 0], [0, 0, 0, 0], [0, 0, 0, 100]]) {
    const given = [...readyAt];
    assert.deepEqual(serve(REQUESTS, given, firstFree), queueByTheClock(REQUESTS, readyAt), `ready at ${readyAt}`);
    assert.deepEqual(given, readyAt, 'the list that is handed in is not changed');
  }
  assert.deepEqual([[0, 1, 2, 3, 4, 5, 6].map((turn) => inTurn(turn, [0, 0, 0])), inTurn(3, [99, 0, 0]), firstFree(0, [30, 5, 7]), firstFree(0, [5, 5, 5]), firstFree(9, [9, 4, 4]), firstFree(0, [8])], [[0, 1, 2, 0, 1, 2, 0], 0, 1, 0, 1, 0]);
  assert.deepEqual([serve([], [0, 0, 0], firstFree), serve([[0, 4], [0, 4], [0, 4], [0, 4]], [0, 0], firstFree), serve([[0, 30], [0, 30], [0, 30], [1, 3]], [0, 0, 0], firstFree).map(([, wait]) => wait)], [[], [[0, 0], [1, 0], [0, 4], [1, 4]], [0, 0, 0, 29]]);
  assert.deepEqual([REQUESTS, data.replicas, data.readyAt], [[[0, 30], [2, 3], [4, 3], [6, 3], [8, 3], [10, 30], [12, 3], [14, 3], [16, 3], [18, 3], [20, 3], [22, 3]], 3, [0, 0, 12]], 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty-one seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['intro', 'turn', 'turnWaits', 'queue', 'queueWaits', 'totals', 'practice']);
});

test('captions state the measured results, in the names the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['12 requests arrive, one every 2 seconds. 10 need 3 seconds of work, and 2 are long generations of 30 seconds', 'In turn: request 4 goes to replica 0, which is 6 seconds into a long one. It waits 24 seconds, while replica 1 stands idle',
    'In turn 5 requests wait 18 seconds or more: 108 seconds in all, a mean of 9.00', 'From one queue, each request goes to the replica that is free first. Request 4 goes to replica 1, and does not wait',
    'waits of 1 to 5 seconds, 15 seconds in all, a mean of 1.25', 'the longest wait falls from 24 seconds to 5', 'the third replica is ready only at the second 12. Then the mean wait is 2.92 seconds, and the longest 7']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ['12 requests, 3 replicas; a replica works on one request at a time', '4        6        3      replica 0, waits 24   replica 1, waits 0', '12       22       3      replica 2, waits 21   replica 2, waits 5',
    'in turn    9.00       24            108 seconds', 'one queue  1.25       5             15 seconds']) assert.ok(output.includes(printed), printed);
  for (const printed of ['12 requests, 3 replicas that are ready at the seconds [0, 0, 12]', '3        4        3      replica 2, waits 0        replica 1, waits 1', 'the third ready at 12     2.92       7']) assert.ok(practiceOutput.includes(printed), printed);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('in both pictures every request is a bar from the start to the end of its work, on the row of its replica, with its number', () => {
  const end = drawn(timeline.duration);
  [[SHIPPED, trace.inTurn], [QUEUED, trace.oneQueue]].forEach(([served, result], panel) => {
    const bars = barsOf(end, panel);
    assert.equal(bars.length, 12, 'twelve requests, twelve bars');
    served.forEach(([replica, wait], number) => {
      const [arrives, needs] = REQUESTS[number];
      const found = bars.filter((rect) => near(rect.x, xOf(arrives + wait)) && near(rect.y, laneY(panel, replica)));
      assert.deepEqual(found.map((rect) => [rect.w, rect.color]), [[needs * PX - 1, needs >= LONG ? VIOLET : SLATE]], `request ${number + 1} in picture ${panel}`);
      assert.deepEqual([result.rows[number].start, result.rows[number].end], [arrives + wait, arrives + wait + needs]);
      assert.ok(end.written.some((entry) => entry.text === `${number + 1}` && near(entry.x, xOf(arrives + wait) + needs * PX / 2) && near(entry.y, laneY(panel, replica) + 11) && entry.color === BG), `the number of request ${number + 1} in its bar`);
    });
    for (let replica = 0; replica < 3; replica += 1) {
      const mine = bars.filter((rect) => near(rect.y, laneY(panel, replica))).sort((one, other) => one.x - other.x);
      for (let index = 1; index < mine.length; index += 1) assert.ok(mine[index - 1].x + mine[index - 1].w < mine[index].x, 'a replica works on one request at a time');
      assert.ok(end.written.some((entry) => entry.text === `replica ${replica}` && entry.x === X_NAME && near(entry.y, laneY(panel, replica) + 11)));
    }
    assert.ok(bars.every((rect) => rect.x >= X0 && rect.x + rect.w <= xOf(SPAN)), 'every bar is inside the picture');
  });
  assert.deepEqual([barsOf(end, 0).filter((rect) => near(rect.y, laneY(0, 1))).length, barsOf(end, 1).filter((rect) => near(rect.y, laneY(1, 2))).length, barsOf(end, 0).filter((rect) => rect.color === VIOLET).length], [4, 8, 2],
    'in turn replica 1 gets four short requests; from one queue replica 2 takes eight; two requests are long');
  assert.ok(near(xOf(0), X0) && near(xOf(10) - xOf(0), 10 * PX) && xOf(SPAN) <= W - 20 && laneY(0, 3) < PANEL_TOP[1] - 20 && laneY(1, 0) - laneY(0, 0) === PANEL_TOP[1] - PANEL_TOP[0] && laneY(0, 1) - laneY(0, 0) === LANE);
  REQUESTS.forEach(([arrives], number) => {
    assert.ok(end.written.some((entry) => entry.text === `${number + 1}` && near(entry.x, xOf(arrives)) && entry.y === ARRIVE_Y), `request ${number + 1} at the second it arrives`);
    assert.ok(end.rects.some((rect) => near(rect.x, xOf(arrives)) && rect.w === 1 && rect.h === 6 && rect.y === ARRIVE_Y + 4 && rect.color === DIM));
  });
});

test('a wait is a line from the second a request arrives to the start of its work, and no two lines of one replica lie over each other', () => {
  const end = drawn(timeline.duration);
  [[SHIPPED, trace.inTurn, 5], [QUEUED, trace.oneQueue, 5]].forEach(([served, result, waiting], panel) => {
    const levels = waitLevels(result.rows, REQUESTS);
    const lines = linesOf(end, panel);
    assert.equal(lines.length, waiting, 'one line for each request that waits');
    served.forEach(([replica, wait], number) => {
      const [arrives] = REQUESTS[number];
      if (wait === 0) { assert.equal(levels[number], -1); return; }
      const y = laneY(panel, replica) + LEVEL_TOP + levels[number] * LEVEL;
      const found = lines.filter((rect) => near(rect.x, xOf(arrives)) && near(rect.y, y));
      assert.deepEqual(found.map((rect) => rect.w), [wait * PX], `the wait of request ${number + 1}: ${wait} seconds`);
      assert.ok(linksOf(end, panel).some((rect) => near(rect.x, xOf(arrives + wait)) && near(rect.y, laneY(panel, replica) + BAR) && near(rect.y + rect.h, y + 2)), `the line of request ${number + 1} leads up to its bar`);
      assert.ok(y + 2 <= laneY(panel, replica) + LANE - 4 && y >= laneY(panel, replica) + BAR + 2, 'the line stays between its row and the next');
    });
    // No two lines of one replica and one level overlap in time.
    served.forEach(([replica, wait], number) => served.forEach(([other, otherWait], otherNumber) => {
      if (number >= otherNumber || wait === 0 || otherWait === 0 || replica !== other || levels[number] !== levels[otherNumber]) return;
      const [from, to] = [REQUESTS[number][0], REQUESTS[number][0] + wait];
      const [otherFrom, otherTo] = [REQUESTS[otherNumber][0], REQUESTS[otherNumber][0] + otherWait];
      assert.ok(to <= otherFrom || otherTo <= from, `the lines of requests ${number + 1} and ${otherNumber + 1} do not lie over each other`);
    }));
    assert.ok(Math.max(...levels) <= 2);
  });
  assert.deepEqual([waitLevels(trace.inTurn.rows, REQUESTS), waitLevels(trace.oneQueue.rows, REQUESTS)], [[-1, -1, -1, 0, -1, -1, 1, -1, 0, 2, -1, 1], [-1, -1, -1, -1, -1, -1, -1, 0, 0, 0, 1, 0]]);
  const widest = (panel) => Math.max(...linesOf(end, panel).map((rect) => rect.w));
  assert.deepEqual([widest(0), widest(1)], [24 * PX, 5 * PX], 'the longest wait is 24 seconds in turn, and 5 from one queue');
});

test('the steps come in order: the arrivals, the replicas in turn second by second, its totals, and then one queue', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where = `at ${t.toFixed(2)}`;
    if (now.clockTurn > 0) assert.ok(near(now.arrivals, 12), where);
    if (now.totalsTurn > 0) assert.ok(near(now.clockTurn, SPAN), `the totals are told when the picture has played ${where}`);
    if (now.clockQueue > 0) assert.equal(now.totalsTurn, 1, where);
    if (now.totalsQueue > 0) assert.ok(near(now.clockQueue, SPAN), where);
    if (now.shippedLine > 0) assert.equal(now.totalsQueue, 1, where);
    if (now.ruleLine > 0) assert.equal(now.shippedLine, 1, where);
    if (now.practiceLine > 0) assert.equal(now.ruleLine, 1, where);
  }
  const first = drawn(endOf('intro'));
  assert.deepEqual([barsOf(first, 0).length, barsOf(first, 1).length, first.written.filter((entry) => entry.y === ARRIVE_Y && /^\d+$/.test(entry.text)).length], [0, 0, 12], 'at first only the arrivals');
  // While the first picture plays, nothing is drawn past the second that its clock has reached.
  const half = beatOf('turn').start + 0.5 + 1.8;
  const now = scene(half);
  const playing = drawn(half);
  assert.ok(near(now.clockTurn, SPAN / 2), `the clock stands at ${now.clockTurn}`);
  assert.ok(barsOf(playing, 0).length > 0 && barsOf(playing, 0).every((rect) => rect.x + rect.w <= xOf(now.clockTurn) + 1e-6) && linesOf(playing, 0).every((rect) => rect.x + rect.w <= xOf(now.clockTurn) + 1e-6), 'no bar and no line runs ahead of the clock');
  assert.deepEqual([barsOf(playing, 0).length, linesOf(playing, 0).length, barsOf(playing, 1).length, playing.written.some((entry) => entry.text.startsWith('mean wait'))], [7, 5, 0, false], 'seven requests have started by the second 24, and five wait');
  assert.ok(playing.rects.some((rect) => rect.w === 1 && rect.color === DIM && rect.h > 50 && near(rect.x, xOf(now.clockTurn))), 'a thin line stands at the clock');
  const turned = drawn(endOf('turnWaits'));
  assert.deepEqual([barsOf(turned, 0).length, barsOf(turned, 1).length, turned.written.filter((entry) => entry.text.startsWith('mean wait')).map((entry) => entry.color)], [12, 0, [RED]]);
  assert.ok(!drawn(timeline.duration).rects.some((rect) => rect.w === 1 && rect.color === DIM && rect.h > 50), 'no clock line in the finished picture');
});

test('the final scene holds both pictures, their totals, and the practice line', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual([end.arrivals, end.clockTurn, end.totalsTurn, end.clockQueue, end.totalsQueue, end.shippedLine, end.ruleLine, end.practiceLine], [12, SPAN, 1, SPAN, 1, 1, 1, 1]);
  assert.deepEqual([end.trace.inTurn.totals, end.trace.oneQueue.totals, end.trace.practice.totals, end.trace.practice.readyAt], [{ mean: 9, longest: 24, sum: 108 }, { mean: 1.25, longest: 5, sum: 15 }, { mean: 2.916667, longest: 7, sum: 35 }, [0, 0, 12]]);
  assert.ok(Math.max(...end.trace.inTurn.rows.map((row) => row.end), ...end.trace.oneQueue.rows.map((row) => row.end)) <= SPAN, 'the picture shows every second of both runs');
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    const values = [now.arrivals, now.clockTurn, now.totalsTurn, now.clockQueue, now.totalsQueue, now.shippedLine, now.ruleLine, now.practiceLine];
    if (before) values.forEach((value, index) => assert.ok(value >= before[index] - 1e-9, `nothing is taken back at ${t}`));
    assert.ok(now.caption.length > 20);
    before = values;
  }
});

test('drawScene writes the results into the finished picture, and runs against a bare 2D context at sampled moments', () => {
  const { ctx, calls, written } = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  written.length = 0;
  drawScene(ctx, scene(timeline.duration));
  for (const needed of ['fillRect', 'fillText']) assert.ok(calls.has(needed), needed);
  const texts = written.map((entry) => entry.text);
  for (const text of ['twelve requests, three replicas: in turn, and from one queue', 'arrive', 'in turn, as shipped', 'one queue', 'replica 0', 'replica 1', 'replica 2', '0 s', '10', '20', '30', '40',
    'mean wait 9.00 s, longest 24 s, 108 s in all', 'mean wait 1.25 s, longest 5 s, 15 s in all',
    'as shipped, in turn: a mean wait of 9.00 seconds, and the longest 24, beside an idle replica',
    'one queue: a mean wait of 1.25 seconds, and the longest 5; a request waits only when every replica is at work',
    'practice: with the third replica ready only at the second 12, the mean wait is 2.92 seconds and the longest 7',
    'the work on a short request', 'a long generation', 'a wait, from the arrival to the start of the work']) assert.ok(texts.includes(text), text);
  assert.deepEqual([texts.filter((text) => text === 'replica 1').length, texts.filter((text) => text === '0 s').length, texts.filter((text) => /^\d+$/.test(text)).length], [2, 2, 12 + 24 + 2 * 4],
    'two pictures: the arrivals, a number in every bar, and the seconds under each picture');
  assert.deepEqual(written.filter((entry) => entry.text.startsWith('mean wait')).map((entry) => [entry.color, entry.align]), [[RED, 'right'], [GREEN, 'right']]);
  assert.deepEqual(written.filter((entry) => entry.y > 380 && entry.y < 440).map((entry) => entry.color), [RED, GREEN, AMBER]);
});
