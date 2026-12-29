// The lesson animation must replay the real serving: its trace is compared
// with the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, firstCome, takeTurns, admitUpTo, serve, waitsOf, meanOf, countOf, batchOf, smallOf, ticksOf, groupsOf, servedIn, waitLines, listOf, toldOf,
  xOf, levelY, tintOf, TINTS, X_NAME, X0, TICK_W, CELL_H, ARRIVE_Y, PANEL_TOP, LEVEL_TOP, LEVEL, W, H, GROW } from '../scenarios/take-turns-between-tenants-in-the-queue/visuals/fairTurnsModel.js';
import { DROP, CLOSE_IN, RING_CLOSE, RING_HOLD, RING_FADE } from '../src/viz/lessonMotion.js';
import { near as within, frame } from './helpers/lesson-motion.mjs';

const at = (relative) => new URL(`../scenarios/take-turns-between-tenants-in-the-queue/python/fixtures/${relative}`, import.meta.url);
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
const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c', SLATE = '#8696b8', VIOLET = '#b78cff', TEAL = '#5fd4d0';
const COLOR = { acme: SLATE, bolt: VIOLET, core: TEAL };
const near = (one, other) => Math.abs(one - other) < 1e-6;
const SHIPPED = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
const FAIR = [0, 3, 5, 6, 7, 8, 9, 10, 1, 2, 4];
const CAPPED = [0, 3, 5, 6, 7, null, null, null, 1, 2, 4];
// The two orders another way. First come, first served: each request is served one tick after the one before it, or in
// the tick it arrives if that is later.
function firstComeByTheClock(requests) {
  let free = 0;
  return requests.map(([arrives]) => { const tick = Math.max(arrives, free); free = tick + 1; return tick; });
}
// By turns: a line for each tenant, and in every tick the tenant with a waiting request that was served longest ago,
// found by sorting on its last tick and then on the number of its first waiting request. A tenant may have `cap` waiting.
function turnsByLines(requests, cap = Infinity) {
  const lines = new Map();
  const last = new Map();
  const servedAt = new Array(requests.length).fill(null);
  const refused = [];
  let arrived = 0;
  let waiting = 0;
  for (let tick = 0; arrived < requests.length || waiting > 0; tick += 1) {
    while (arrived < requests.length && requests[arrived][0] <= tick) {
      const tenant = requests[arrived][1];
      if (!lines.has(tenant)) lines.set(tenant, []);
      if (lines.get(tenant).length < cap) { lines.get(tenant).push(arrived); waiting += 1; } else refused.push(arrived);
      arrived += 1;
    }
    const ready = [...lines.entries()].filter(([, line]) => line.length > 0).sort((one, other) => (last.get(one[0]) ?? -1) - (last.get(other[0]) ?? -1) || one[1][0] - other[1][0]);
    if (ready.length > 0) {
      const [tenant, line] = ready[0];
      servedAt[line.shift()] = tick;
      last.set(tenant, tick);
      waiting -= 1;
    }
  }
  return { servedAt, refused };
}
// Seeded loads for the comparison: a few tenants, some of them with bursts.
function loadOf(seed, ticks, tenants) {
  let state = seed;
  const next = (below) => { state = (state * 1103515245 + 12345) % 2147483648; return Math.floor(state / 65536) % below; };
  const out = [];
  for (let tick = 0; tick < ticks; tick += 1) {
    for (let tenant = 0; tenant < tenants; tenant += 1) {
      const many = next(10) === 0 ? 1 + next(6) : (next(4) === 0 ? 1 : 0);
      for (let copy = 0; copy < many; copy += 1) out.push([tick, `t${tenant}`]);
    }
  }
  return out;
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
// The scene without its motion: every part as the fields of the scene give it, as a reader who has turned motion off
// sees it at every moment, and as every step ends.
const resting = (seconds, of = scene) => ({ ...of(seconds), motion: undefined });
const drawn = (seconds) => { const out = recorder(); drawScene(out.ctx, resting(seconds)); return out; };
// The parts of one picture: the cells of the ticks, the lines of the waits, the marks where a wait starts, and the links
// from a line up to its cell.
const below = (rect, panel) => rect.y > PANEL_TOP[panel] + CELL_H && rect.y < PANEL_TOP[panel] + LEVEL_TOP + 3 * LEVEL;
const cellsOf = (picture, panel) => picture.rects.filter((rect) => rect.h === CELL_H && rect.w === TICK_W - 2 && near(rect.y, PANEL_TOP[panel]));
const linesOf = (picture, panel) => picture.rects.filter((rect) => rect.h === 2 && rect.color === INK && below(rect, panel));
const marksOf = (picture, panel) => picture.rects.filter((rect) => rect.w === 1 && rect.h === 8 && rect.color === INK && below(rect, panel));
const linksOf = (picture, panel) => picture.rects.filter((rect) => rect.w === 1 && rect.color === INK && near(rect.y, PANEL_TOP[panel] + CELL_H));
const summariesOf = (picture) => picture.written.filter((entry) => entry.text.startsWith('mean wait and the longest'));

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual([serve(REQUESTS, firstCome).servedAt, serve(REQUESTS, takeTurns).servedAt, serve(REQUESTS, takeTurns, admitUpTo(5))], [SHIPPED, FAIR, { servedAt: CAPPED, refused: [5, 6, 7] }]);
  const loads = [REQUESTS, [], [[0, 'a']], [[3, 'a'], [3, 'b'], [3, 'a']], [[0, 'a'], [0, 'b'], [0, 'a'], [0, 'b'], [0, 'c']], [[0, 'a'], [0, 'a'], [0, 'a'], [1, 'b'], [1, 'c'], [2, 'b'], [9, 'a'], [9, 'c']],
    loadOf(1, 40, 3), loadOf(2, 60, 5), loadOf(3, 25, 2), loadOf(4, 80, 4)];
  for (const requests of loads) {
    const given = JSON.stringify(requests);
    assert.deepEqual(serve(requests, firstCome).servedAt, firstComeByTheClock(requests));
    assert.deepEqual(serve(requests, takeTurns), turnsByLines(requests));
    for (const cap of [0, 1, 2, 5]) assert.deepEqual(serve(requests, takeTurns, admitUpTo(cap)), turnsByLines(requests, cap), `a tenant may have ${cap} waiting`);
    assert.equal(JSON.stringify(requests), given, 'the requests that are handed in are not changed');
  }
  assert.deepEqual(loads.slice(6).map((requests) => requests.length), [89, 191, 26, 183], 'the seeded loads: more requests than ticks, so the queue fills');
  const waiting = [[0, 'acme', 1], [0, 'acme', 2], [1, 'bolt', 8], [4, 'bolt', 10], [2, 'core', 9]];
  const last = (pairs) => new Map(pairs);
  assert.deepEqual([takeTurns(waiting, last([])), takeTurns(waiting, last([['acme', 0]])), takeTurns(waiting, last([['acme', 0], ['bolt', 1]])), takeTurns(waiting, last([['acme', 3], ['bolt', 1], ['core', 2]])),
    takeTurns(waiting, last([['acme', 3], ['bolt', 4], ['core', 2]])), takeTurns([[0, 'acme', 1]], last([['acme', 5]])), firstCome(waiting, last([['acme', 9]]))], [0, 2, 4, 2, 4, 0, 0]);
  assert.deepEqual([waitsOf(REQUESTS, SHIPPED), waitsOf(REQUESTS, FAIR), waitsOf([], [])], [{ acme: [0, 1, 2, 3, 4, 5, 6, 7], bolt: [7, 6], core: [7] }, { acme: [0, 3, 5, 6, 7, 8, 9, 10], bolt: [0, 0], core: [0] }, {}]);
  assert.deepEqual([REQUESTS, data.cap], [[[0, 'acme'], [0, 'acme'], [0, 'acme'], [0, 'acme'], [0, 'acme'], [0, 'acme'], [0, 'acme'], [0, 'acme'], [1, 'bolt'], [2, 'core'], [4, 'bolt']], 5], 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty-one seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['arrive', 'first', 'firstWaits', 'turns', 'turnWaits', 'totals', 'practice']);
});

test('captions state the measured results, in the names the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['11 requests arrive: 8 of acme at once in the tick 0, a batch job, and then 2 of bolt and 1 of core. One request is served in each tick', 'First come, first served: the 8 requests of acme are served in the ticks 0 to 7',
    'The others wait, in ticks: bolt 7 and 6, and core 7. The tenant that filled the queue, acme, waits a mean of 3.5', 'the tenant that was served longest ago goes first: bolt is served in the tick 1 and core in the tick 2, the ticks in which they arrive',
    'The requests of bolt and core do not wait at all. The batch job pays for it: its last request is served in the tick 10, and not in the tick 7', 'The same 11 ticks both ways, and 48 ticks of waiting in all both ways',
    'a tenant may have 5 requests waiting. Then 3 of the 8 requests of acme are refused, and the last request is served in the tick 7']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ['11 requests of 3 tenants; one request is served in each tick', 'tick  first come  take turns', '1     acme        bolt', '8     bolt        acme', 'acme    8         3.5, 7      6.0, 10',
    'bolt    2         6.5, 7      0.0, 0', 'core    1         7.0, 7      0.0, 0', 'all     11        4.4, 7      4.4, 10']) assert.ok(output.includes(printed), printed);
  for (const printed of ['11 requests; one tenant may have 5 requests waiting', '5        acme    0        7', '6        acme    0        refused', 'refused: 3 of 11; the last request is served in the tick 7']) assert.ok(practiceOutput.includes(printed), printed);
  assert.deepEqual([meanOf([7, 6]), meanOf([0, 1, 2, 3, 4, 5, 6, 7]), countOf(trace, 'acme'), batchOf(trace), smallOf(trace), ticksOf(trace), listOf(['bolt']), listOf(['bolt', 'core']), listOf(['bolt', 'core', 'dart'])],
    ['6.5', '3.5', 8, 'acme', ['bolt', 'core'], 11, 'bolt', 'bolt and core', 'bolt, core, and dart']);
  assert.deepEqual([toldOf(trace, trace.firstCome), toldOf(trace, trace.turns)], ['acme 3.5 and 7, bolt 6.5 and 7, core 7.0 and 7', 'acme 6.0 and 10, bolt 0.0 and 0, core 0.0 and 0']);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('in both pictures every tick is a cell with the tenant whose request is served in it, in the color of that tenant', () => {
  const end = drawn(timeline.duration);
  [[SHIPPED, trace.firstCome], [FAIR, trace.turns]].forEach(([served, result], panel) => {
    const cells = cellsOf(end, panel);
    assert.equal(cells.length, 11, 'eleven ticks, eleven cells');
    served.forEach((tick, number) => {
      const tenant = REQUESTS[number][1];
      assert.equal(servedIn(result, tick), number);
      const found = cells.filter((rect) => near(rect.x, xOf(tick)));
      assert.deepEqual(found.map((rect) => rect.color), [COLOR[tenant]], `the tick ${tick} of picture ${panel} is a cell of ${tenant}`);
      assert.ok(end.written.some((entry) => entry.text === tenant && near(entry.x, xOf(tick) + (TICK_W - 2) / 2) && near(entry.y, PANEL_TOP[panel] + 19) && entry.color === BG && entry.align === 'center'), `the name ${tenant} in the tick ${tick}`);
    });
    const order = [...cells].sort((one, other) => one.x - other.x);
    for (let index = 1; index < order.length; index += 1) assert.ok(order[index - 1].x + order[index - 1].w < order[index].x, 'one request in a tick');
    assert.ok(cells.every((rect) => rect.x >= X0 && rect.x + rect.w <= xOf(11)), 'every cell is inside the picture');
    for (let tick = 0; tick < 11; tick += 1) assert.ok(end.written.some((entry) => entry.text === (tick === 0 ? 'tick 0' : `${tick}`) && near(entry.x, xOf(tick) + TICK_W / 2) && near(entry.y, PANEL_TOP[panel] + CELL_H + 13) && entry.color === DIM), `the tick ${tick} under picture ${panel}`);
  });
  const names = (panel) => [...cellsOf(end, panel)].sort((one, other) => one.x - other.x).map((rect) => Object.keys(COLOR).find((tenant) => COLOR[tenant] === rect.color));
  assert.deepEqual([names(0).join(' '), names(1).join(' ')], ['acme acme acme acme acme acme acme acme bolt core bolt', 'acme bolt core acme bolt acme acme acme acme acme acme'], 'the two columns of the Python output');
  assert.deepEqual([tintOf(trace, 'acme'), tintOf(trace, 'bolt'), tintOf(trace, 'core'), TINTS.length], [SLATE, VIOLET, TEAL, 4]);
  assert.ok(near(xOf(0), X0) && near(xOf(10) - xOf(0), 10 * TICK_W) && xOf(11) <= W - 20 && levelY(0, 2) + 12 < PANEL_TOP[1] - 20 && levelY(1, 1) - levelY(1, 0) === LEVEL && levelY(0, 0) === PANEL_TOP[0] + LEVEL_TOP && levelY(1, 1) + 12 < 372);
  // The arrivals: over the tick in which they arrive, the requests of a tenant.
  assert.deepEqual(groupsOf(trace), [{ tick: 0, tenant: 'acme', count: 8 }, { tick: 1, tenant: 'bolt', count: 1 }, { tick: 2, tenant: 'core', count: 1 }, { tick: 4, tenant: 'bolt', count: 1 }]);
  const arrivals = end.written.filter((entry) => entry.y === ARRIVE_Y && entry.text !== 'arrive');
  assert.deepEqual(arrivals.map((entry) => [entry.text, entry.x, entry.color]), [['8 of acme', xOf(0) + 3, SLATE], ['bolt', xOf(1) + 3, VIOLET], ['core', xOf(2) + 3, TEAL], ['bolt', xOf(4) + 3, VIOLET]]);
  for (const tick of [0, 1, 2, 4]) assert.ok(end.rects.some((rect) => near(rect.x, xOf(tick)) && rect.w === 1 && rect.h === 6 && rect.y === ARRIVE_Y + 4 && rect.color === DIM), `a mark at the tick ${tick}`);
  assert.equal(end.rects.filter((rect) => rect.w === 1 && rect.h === 6 && rect.y === ARRIVE_Y + 4).length, 4);
});

test('a wait is a line from the tick a request arrives to the tick it is served, and no two lines lie over each other', () => {
  const end = drawn(timeline.duration);
  // First come, first served: three requests of the small tenants wait.
  const shipped = waitLines(trace, trace.firstCome);
  assert.deepEqual(shipped, [{ number: 8, tenant: 'bolt', arrives: 1, served: 8, wait: 7, level: 0 }, { number: 9, tenant: 'core', arrives: 2, served: 9, wait: 7, level: 1 }, { number: 10, tenant: 'bolt', arrives: 4, served: 10, wait: 6, level: 2 }]);
  const lines = linesOf(end, 0);
  assert.equal(lines.length, 3, 'one line for each request that waits');
  shipped.forEach((line) => {
    const y = levelY(0, line.level);
    assert.deepEqual(lines.filter((rect) => near(rect.x, xOf(line.arrives)) && near(rect.y, y)).map((rect) => rect.w), [line.wait * TICK_W], `the wait of request ${line.number + 1}: ${line.wait} ticks`);
    assert.ok(marksOf(end, 0).some((rect) => near(rect.x, xOf(line.arrives)) && near(rect.y, y - 3)), `a mark where the wait of request ${line.number + 1} starts`);
    assert.ok(linksOf(end, 0).some((rect) => near(rect.x, xOf(line.served)) && near(rect.y + rect.h, y + 2)), `the line of request ${line.number + 1} leads up to its cell`);
    assert.deepEqual(cellsOf(end, 0).filter((rect) => near(rect.x, xOf(line.served))).map((rect) => rect.color), [COLOR[line.tenant]], 'and that cell is a cell of its tenant');
    assert.ok(end.written.some((entry) => entry.text === `${line.tenant} waits ${line.wait} ticks` && near(entry.x, xOf(line.arrives) - 6) && near(entry.y, y + 4) && entry.align === 'right' && entry.color === INK), `the wait of request ${line.number + 1} in words`);
  });
  shipped.forEach((line) => shipped.forEach((other) => {
    if (line.number >= other.number || line.level !== other.level) return;
    assert.ok(line.served <= other.arrives || other.served <= line.arrives, `the lines of requests ${line.number + 1} and ${other.number + 1} do not lie over each other`);
  }));
  assert.deepEqual([Math.max(...lines.map((rect) => rect.w)), marksOf(end, 0).length, linksOf(end, 0).length], [7 * TICK_W, 3, 3], 'the longest wait is 7 ticks');
  // By turns: no request of the small tenants waits, so there are three marks and no line.
  const fair = waitLines(trace, trace.turns);
  assert.deepEqual(fair.map((line) => [line.number, line.arrives, line.served, line.wait, line.level]), [[8, 1, 1, 0, 0], [9, 2, 2, 0, 0], [10, 4, 4, 0, 0]]);
  assert.deepEqual([linesOf(end, 1).length, linksOf(end, 1).length, marksOf(end, 1).map((rect) => [rect.x, rect.y])], [0, 0, [[xOf(1), levelY(1, 0) - 3], [xOf(2), levelY(1, 0) - 3], [xOf(4), levelY(1, 0) - 3]]]);
  assert.ok(end.written.some((entry) => entry.text === 'bolt and core do not wait: each request is served in the tick it arrives' && near(entry.x, xOf(4) + 8) && near(entry.y, levelY(1, 0) + 4) && entry.color === INK));
  assert.ok(!end.written.some((entry) => / waits \d+ ticks$/.test(entry.text) && entry.y > PANEL_TOP[1]), 'no wait in words under the second picture');
  // What the turns cost the batch job: a mark under the three ticks after the tick 7.
  const later = end.rects.filter((rect) => rect.h === 2 && rect.color === SLATE);
  assert.deepEqual(later.map((rect) => [rect.x, rect.y, rect.w]), [[xOf(8), levelY(1, 1), 3 * TICK_W - 2]]);
  assert.ok(end.written.some((entry) => entry.text === 'the batch job of acme is done 3 ticks later' && near(entry.x, xOf(8) - 8) && near(entry.y, levelY(1, 1) + 4) && entry.align === 'right'));
  assert.deepEqual([8, 9, 10].map((tick) => cellsOf(end, 1).find((rect) => near(rect.x, xOf(tick))).color), [SLATE, SLATE, SLATE], 'the three ticks over the mark are ticks of the batch job');
});

test('the steps come in order: the arrivals, first come first served tick by tick, its waits, and then the turns', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where = `at ${t.toFixed(2)}`;
    if (now.clockFirst > 0) assert.ok(near(now.arrivals, 4), where);
    if (now.waitsFirst > 0) assert.ok(near(now.clockFirst, 11), `the waits are told when the picture has played ${where}`);
    if (now.clockTurns > 0) assert.equal(now.waitsFirst, 1, where);
    if (now.waitsTurns > 0) assert.ok(near(now.clockTurns, 11), where);
    if (now.laterMark > 0) assert.equal(now.waitsTurns, 1, where);
    if (now.shippedLine > 0) assert.equal(now.laterMark, 1, where);
    if (now.ruleLine > 0) assert.equal(now.shippedLine, 1, where);
    if (now.practiceLine > 0) assert.equal(now.ruleLine, 1, where);
  }
  const first = drawn(endOf('arrive'));
  assert.deepEqual([cellsOf(first, 0).length, cellsOf(first, 1).length, first.written.filter((entry) => entry.y === ARRIVE_Y).length, summariesOf(first).length], [0, 0, 5, 0], 'at first only the arrivals');
  // While the first picture plays, no cell is drawn past the tick that its clock has reached.
  const half = beatOf('first').start + 0.5 + 1.65;
  const now = scene(half);
  const playing = drawn(half);
  assert.ok(near(now.clockFirst, 5.5), `the clock stands at ${now.clockFirst}`);
  assert.deepEqual([cellsOf(playing, 0).length, cellsOf(playing, 0).every((rect) => rect.x < xOf(now.clockFirst)), cellsOf(playing, 1).length, linesOf(playing, 0).length, summariesOf(playing).length], [6, true, 0, 0, 0], 'six ticks have started, and nothing is said about the waits yet');
  assert.ok(near(cellsOf(playing, 0).find((rect) => near(rect.x, xOf(5))).alpha, 0.5) && cellsOf(playing, 0).filter((rect) => rect.x < xOf(5)).every((rect) => rect.alpha === 1), 'the cell of the tick 5 is coming in');
  const waited = drawn(endOf('firstWaits'));
  assert.deepEqual([cellsOf(waited, 0).length, linesOf(waited, 0).length, cellsOf(waited, 1).length, summariesOf(waited).map((entry) => entry.color)], [11, 3, 0, [RED]]);
  const turning = drawn(beatOf('turns').start + 0.5 + 1.8);
  assert.ok(near(scene(beatOf('turns').start + 0.5 + 1.8).clockTurns, 5.5));
  assert.deepEqual([cellsOf(turning, 1).length, marksOf(turning, 1).length, turning.rects.filter((rect) => rect.h === 2 && rect.color === SLATE).length, summariesOf(turning).length], [6, 0, 0, 1]);
  const turned = drawn(beatOf('turnWaits').start + 1.5);
  assert.deepEqual([marksOf(turned, 1).length, turned.rects.filter((rect) => rect.h === 2 && rect.color === SLATE).length, summariesOf(turned).map((entry) => entry.color), turned.written.filter((entry) => entry.y > 360 && entry.y < 420).length], [3, 0, [RED, GREEN], 0],
    'the waits by turns come before the mark of the batch job, and before the lines at the bottom');
});

test('the final scene holds both pictures, their waits, and the practice line', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual([end.arrivals, end.clockFirst, end.waitsFirst, end.clockTurns, end.waitsTurns, end.laterMark, end.shippedLine, end.ruleLine, end.practiceLine], [4, 11, 1, 11, 1, 1, 1, 1, 1]);
  assert.deepEqual([end.trace.firstCome.servedAt, end.trace.turns.servedAt, end.trace.tenants, end.trace.practice], [SHIPPED, FAIR, ['acme', 'bolt', 'core'], { cap: 5, servedAt: CAPPED, refused: [5, 6, 7], last: 7 }]);
  const all = (waits) => Object.values(waits).flat().reduce((total, wait) => total + wait, 0);
  assert.deepEqual([all(end.trace.firstCome.waits), all(end.trace.turns.waits)], [48, 48], 'the waiting in all is the same both ways');
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    const values = [now.arrivals, now.clockFirst, now.waitsFirst, now.clockTurns, now.waitsTurns, now.laterMark, now.shippedLine, now.ruleLine, now.practiceLine];
    if (before) values.forEach((value, index) => assert.ok(value >= before[index] - 1e-9, `nothing is taken back at ${t}`));
    assert.ok(now.caption.length > 20);
    before = values;
  }
  assert.deepEqual(JSON.stringify(drawn(timeline.duration).written), JSON.stringify(drawn(timeline.duration + 60).written), 'the still picture is the frame the animation rests on');
});

test('drawScene writes the results into the finished picture, and runs against a bare 2D context at sampled moments', () => {
  const { ctx, calls, written } = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, resting(t));
  written.length = 0;
  drawScene(ctx, resting(timeline.duration));
  for (const needed of ['fillRect', 'fillText']) assert.ok(calls.has(needed), needed);
  const texts = written.map((entry) => entry.text);
  for (const text of ['eleven requests of three tenants, one served in each tick: first come, and by turns', 'a cell is one tick, and the name in it is the tenant whose request is served in that tick', 'arrive', '8 of acme',
    'first come, as shipped', 'by turns', 'tick 0', '10',
    'mean wait and the longest, in ticks: acme 3.5 and 7, bolt 6.5 and 7, core 7.0 and 7', 'mean wait and the longest, in ticks: acme 6.0 and 10, bolt 0.0 and 0, core 0.0 and 0',
    'bolt waits 7 ticks', 'core waits 7 ticks', 'bolt waits 6 ticks', 'bolt and core do not wait: each request is served in the tick it arrives', 'the batch job of acme is done 3 ticks later',
    'as shipped, first come: bolt waits a mean of 6.5 ticks and core 7.0, behind the batch job of acme, which waits 3.5',
    'by turns: bolt waits 0.0 and core waits 0.0; acme waits a mean of 6.0, and its last request is served in the tick 10',
    'practice: at most 5 waiting requests for a tenant; 3 of the 8 of acme are refused, and the last one is served in the tick 7',
    'acme, a batch job', 'a wait: from the tick a request arrives to the tick it is served']) assert.ok(texts.includes(text), text);
  assert.deepEqual([texts.filter((text) => text === 'acme').length, texts.filter((text) => text === 'bolt').length, texts.filter((text) => text === 'core').length, texts.filter((text) => text === 'tick 0').length, texts.filter((text) => /^\d+$/.test(text)).length],
    [16, 2 + 4 + 1, 1 + 2 + 1, 2, 20], 'two pictures: a name in every cell, the arrivals, the key, and the ticks under each picture');
  assert.deepEqual(summariesOf({ written }).map((entry) => [entry.text, entry.color, entry.align, entry.x, entry.y]), [['mean wait and the longest, in ticks: acme 3.5 and 7, bolt 6.5 and 7, core 7.0 and 7', RED, 'right', xOf(11), PANEL_TOP[0] - 10],
    ['mean wait and the longest, in ticks: acme 6.0 and 10, bolt 0.0 and 0, core 0.0 and 0', GREEN, 'right', xOf(11), PANEL_TOP[1] - 10]], 'each picture has its own waits beside it');
  assert.deepEqual(written.filter((entry) => entry.text === 'first come, as shipped' || entry.text === 'by turns').map((entry) => [entry.color, entry.x, entry.y]), [[RED, X_NAME, PANEL_TOP[0] - 10], [GREEN, X_NAME, PANEL_TOP[1] - 10]]);
  assert.deepEqual(written.filter((entry) => entry.y > 360 && entry.y < 420).map((entry) => entry.color), [RED, GREEN, AMBER]);
});

// ---------------------------------------------------------------- motion

const movingAt = (seconds, of = scene) => frame(W, H, of, drawScene, seconds);
const restingAt = (seconds, of = scene) => frame(W, H, (moment) => resting(moment, of), drawScene, seconds);
const when = (kind, local) => beatOf(kind).start + local;
// Every 0.02 s of a step, and its very last moment.
const momentsIn = (beat, of = scene) => {
  const out = [];
  for (let t = beat.start; t < beat.start + beat.duration - 1e-6; t += 0.02) out.push([t, movingAt(t, of)]);
  out.push([beat.start + beat.duration - 1e-6, movingAt(beat.start + beat.duration - 1e-6, of)]);
  return out;
};
const oneWay = (values, what) => values.forEach((value, step) => step === 0 || assert.ok(value >= values[step - 1] - 1e-9, `${what} only goes one way`));
// One part through the moments of a step, where it is drawn.
const track = (moments, pick) => moments.map(([t, picture]) => [t, pick(picture)]).filter(([, item]) => item);
// Values that go one way to `to`, slowly at first and at the end, with no jump, the last of them `soon` seconds after
// the first. Gives when they started.
const eased = (items, values, to, what, soon) => {
  const steps = values.slice(1).map((value, k) => Math.abs(value - values[k])), peak = steps.indexOf(Math.max(...steps));
  steps.forEach((step, k) => k === 0 || assert.ok(k <= peak ? step >= steps[k - 1] - 1e-9 : step <= steps[k - 1] + 1e-9, `${what} moves smoothly, with no jump`));
  assert.ok(steps[0] < steps[peak] / 2, `${what} starts slowly, as an eased run does, and not at an even pace`);
  // The moments are 0.02 s apart: the first and the last may each come up to one of them late.
  assert.ok(within(items[values.findIndex((value) => within(value, to))][0] - items[0][0], soon, 0.03), `${what} takes ${soon} seconds`);
  return items[0][0];
};
// A part that rises DROP px into its place at `y` as it fades in, in `soon` seconds: the time it takes to fade in.
const rises = (items, y, what, soon) => {
  const values = items.map(([, item]) => item.y), alphas = items.map(([, item]) => item.alpha);
  assert.ok(values.length > 0, `${what} is drawn`);
  oneWay(values.map((value) => -value), what);
  oneWay(alphas, `${what}, fading in`);
  assert.ok(alphas[0] < 0.2 && alphas.at(-1) === 1 && new Set(values.map((value) => value.toFixed(2))).size >= 5 && within(values[0], y + DROP, 1) && within(values.at(-1), y), `${what} rises from ${y + DROP} to ${y} as it fades in`);
  return eased(items, values, y, what, soon);
};
// A length that grows from nothing to `size` in `soon` seconds.
const grows = (items, size, what, soon) => {
  const values = items.map(([, value]) => value);
  assert.ok(values.length > 0, `${what} is drawn`);
  oneWay(values, what);
  assert.ok(values[0] < size / 20 && within(values.at(-1), size) && new Set(values.map((value) => value.toFixed(2))).size >= 5, `${what} grows from nothing to ${size}`);
  return eased(items, values, size, what, soon);
};
const textAt = (text, x, y) => (picture) => picture.texts.find((item) => item.alpha > 0 && item.text === text && within(item.x, x) && item.y >= y && item.y <= y + DROP);
// The cell of a tick in one of the two pictures, in the color of its tenant.
const cellAt = (panel, tick, color) => (picture) => picture.rects.find((rect) => rect.alpha > 0 && rect.w === TICK_W - 2 && rect.h === CELL_H && rect.x === xOf(tick) && rect.color === color && rect.y >= PANEL_TOP[panel] && rect.y <= PANEL_TOP[panel] + DROP);
const soonAs = (t, kind, local, of = beatOf) => assert.ok(within(t, of(kind).start + local, 0.03), `at ${local} seconds into ${kind}, not at ${t}`);
// The ring drawn around [x, y, w, h], if one is: a stroke with the middle of that box.
const ringAround = ([x, y, w, h]) => (picture) => picture.paths.find((item) => item.kind === 'stroke' && within(item.box[0] + item.box[2], 2 * x + w) && within(item.box[1] + item.box[3], 2 * y + h));
// Rings [box, moment, colour], each from its moment in the step that begins at `start`: it closes from CLOSE_IN px out in
// RING_CLOSE seconds, holds, fades, and is gone RING_HOLD + RING_FADE seconds after it came; and at every moment there
// are as many rings as come and are not yet gone.
const ringsOn = (moments, expected, start, what) => {
  for (const [[x, y, w, h], local, color] of expected) {
    const from_ = start + local, rings = track(moments, ringAround([x, y, w, h]));
    assert.ok(rings.length > 0 && rings.every(([, item]) => item.color === color), `${what}: a ring of ${color} around ${[x, y, w, h]}`);
    assert.ok(within(rings[0][0], from_, 0.03), `${what}: the ring comes at ${from_}, not at ${rings[0][0]}`);
    for (const [t, item] of rings) {
      const [x0, y0, x1, y1] = item.box, out = x - x0;
      assert.ok(out >= -1e-9 && out <= CLOSE_IN + 1e-9 && within(y0, y - out) && within(x1, x + w + out) && within(y1, y + h + out), `${what}: the ring is around its box at ${t.toFixed(2)}`);
    }
    const outs = rings.map(([, item]) => x - item.box[0]), alphas = rings.map(([, item]) => item.alpha);
    oneWay(outs.map((out) => -out), 'the ring closing in');
    assert.ok(within(outs[0], CLOSE_IN, 0.5) && within(rings.find(([, item]) => within(x - item.box[0], 0))[0] - rings[0][0], RING_CLOSE, 0.03), `${what}: it closes from 6 px out in 0.3 seconds`);
    oneWay(alphas.map((alpha) => -alpha), 'the ring fading');
    const gone = from_ + RING_HOLD + RING_FADE;
    assert.ok(alphas[0] === 1 && rings.at(-1)[0] < gone && rings.at(-1)[0] > gone - 0.03, `${what}: it is gone 0.75 seconds after it came`);
  }
  for (const [t, picture] of moments) {
    const live = expected.map(([, local]) => t - start - local);
    if (live.some((since) => Math.abs(since) < 1e-6 || Math.abs(since - RING_HOLD - RING_FADE) < 1e-6)) continue;
    assert.equal(picture.paths.length, live.filter((since) => since > 0 && since < RING_HOLD + RING_FADE).length, `${what}: as many rings as come and are not gone at ${t.toFixed(2)}`);
  }
};
// The rings of a run, worked out from its trace: one on the cell of each request of a tenant that is not the batch job,
// from the moment the clock of the picture reaches its tick, red in the picture of first come and green by turns.
const ringsOf = (traced, kind) => {
  const [result, span, color, panel] = kind === 'first' ? [traced.firstCome, 3.3, RED, 0] : [traced.turns, 3.6, GREEN, 1];
  return traced.requests.flatMap(([, tenant], number) => (tenant === batchOf(traced) ? [] : [[[xOf(result.servedAt[number]) - 2, PANEL_TOP[panel] - 2, TICK_W + 2, CELL_H + 4], 0.5 + span * result.servedAt[number] / ticksOf(traced), color]]));
};
const rounded = (rings) => rings.map(([box, local, color]) => [box, Math.round(local * 1000) / 1000, color]);
const other = (requests) => { const given = { ...data, requests }; const traced = buildTrace(given); const line = buildTimeline(traced); return { traced, line, of: (seconds) => sceneAt(line, traced, given, seconds) }; };
// A wait in one of the two pictures: its line, the link from its cell, and the mark where it starts.
const lineOf = (panel, line) => (picture) => picture.rects.find((rect) => rect.alpha > 0 && rect.h === 2 && rect.color === INK && rect.x === xOf(line.arrives) && rect.y === levelY(panel, line.level));
const linkOf = (panel, line) => (picture) => picture.rects.find((rect) => rect.alpha > 0 && rect.w === 1 && rect.color === INK && rect.x === xOf(line.served) && rect.y === PANEL_TOP[panel] + CELL_H);
// Each wait of one picture grows from the tick its request arrives to the tick it is served in GROW seconds, from
// half a second into its step, as its link grows down from that cell to meet it.
const waitsGrow = (moments, panel, lines, kind, of = beatOf) => lines.forEach((line) => {
  const y = levelY(panel, line.level), what = `the wait of request ${line.number + 1} in picture ${panel}`;
  if (line.wait === 0) return;
  const widths = track(moments, lineOf(panel, line)), links = track(moments, linkOf(panel, line)), deep = y + 2 - PANEL_TOP[panel] - CELL_H;
  soonAs(grows(widths.map(([t, rect]) => [t, rect.w]), line.wait * TICK_W, what, GROW), kind, 0.5, of);
  soonAs(grows(links.map(([t, rect]) => [t, rect.h]), deep, `${what}: its link`, GROW), kind, 0.5, of);
  widths.forEach(([t, rect], k) => assert.ok(within(links[k][0], t) && within(rect.w / (line.wait * TICK_W), links[k][1].h / deep), `${what}: the line and its link have come as far at ${t.toFixed(2)}, so they meet as they end`));
});
// The marks where the waits start stand still: at every moment of a step each stands where it stands at rest.
const marksStill = (moments) => {
  const marks = (picture) => JSON.stringify(picture.rects.filter((rect) => rect.w === 1 && rect.h === 8).map((rect) => [rect.x, rect.y, rect.alpha]));
  for (const [t, picture] of moments) assert.equal(marks(picture), marks(restingAt(t)), `the marks where the waits start stand still at ${t.toFixed(2)}`);
};
const SUMMARY = ['mean wait and the longest, in ticks: acme 3.5 and 7, bolt 6.5 and 7, core 7.0 and 7', 'mean wait and the longest, in ticks: acme 6.0 and 10, bolt 0.0 and 0, core 0.0 and 0'];
const SHIPPED_LINE = 'as shipped, first come: bolt waits a mean of 6.5 ticks and core 7.0, behind the batch job of acme, which waits 3.5';
const RULE_LINE = 'by turns: bolt waits 0.0 and core waits 0.0; acme waits a mean of 6.0, and its last request is served in the tick 10';
const PRACTICE_LINE = 'practice: at most 5 waiting requests for a tenant; 3 of the 8 of acme are refused, and the last one is served in the tick 7';

test('in motion each group of arrivals rises in over the tick in which it arrives as it fades in, one after another', () => {
  const moments = momentsIn(beatOf('arrive'));
  groupsOf(trace).forEach((group, index) => {
    const text = group.count > 1 ? `${group.count} of ${group.tenant}` : group.tenant, what = `the arrival of ${text} in the tick ${group.tick}`;
    soonAs(rises(track(moments, textAt(text, xOf(group.tick) + 3, ARRIVE_Y)), ARRIVE_Y, what, 0.6), 'arrive', 0.4 + 0.6 * index);
    soonAs(rises(track(moments, (picture) => picture.rects.find((rect) => rect.alpha > 0 && rect.w === 1 && rect.h === 6 && rect.x === xOf(group.tick))), ARRIVE_Y + 4, `${what}: its mark`, 0.6), 'arrive', 0.4 + 0.6 * index);
  });
  assert.ok(moments.every(([, picture]) => picture.paths.length === 0), 'no ring');
});

test('in motion each cell of first come rises in as the clock reaches its tick, and a red ring closes on each cell of bolt and core as it comes, behind the batch job', () => {
  const moments = momentsIn(beatOf('first'));
  SHIPPED.forEach((tick, number) => {
    const tenant = REQUESTS[number][1], what = `the cell of the tick ${tick} of first come`;
    soonAs(rises(track(moments, cellAt(0, tick, COLOR[tenant])), PANEL_TOP[0], what, 0.3), 'first', 0.5 + 0.3 * tick);
    soonAs(rises(track(moments, textAt(tenant, xOf(tick) + (TICK_W - 2) / 2, PANEL_TOP[0] + 19)), PANEL_TOP[0] + 19, `${what}: its name`, 0.3), 'first', 0.5 + 0.3 * tick);
  });
  assert.deepEqual(rounded(ringsOf(trace, 'first')), [[[610, 126, 66, 34], 2.9, RED], [[674, 126, 66, 34], 3.2, RED], [[738, 126, 66, 34], 3.5, RED]], 'around the cells of the ticks 8, 9 and 10, as they come');
  ringsOn(moments, ringsOf(trace, 'first'), beatOf('first').start, 'first come');
});

test('in motion each wait of first come grows from the tick its request arrives to the tick it is served, as its link grows down from that cell to meet it, and the words rise in', () => {
  const moments = momentsIn(beatOf('firstWaits'));
  assert.deepEqual([GROW, waitLines(trace, trace.firstCome).map((line) => [line.wait * TICK_W, levelY(0, line.level) + 2 - PANEL_TOP[0] - CELL_H])], [1, [[448, 28], [448, 40], [384, 52]]], 'three waits of 7, 7 and 6 ticks, and their links');
  waitsGrow(moments, 0, waitLines(trace, trace.firstCome), 'firstWaits');
  marksStill(moments);
  assert.equal(moments.at(-1)[1].rects.filter((rect) => rect.w === 1 && rect.h === 8 && rect.y < 400).length, 3, 'three marks over the key, one where each wait starts');
  soonAs(rises(track(moments, textAt(SUMMARY[0], xOf(11), PANEL_TOP[0] - 10)), PANEL_TOP[0] - 10, 'the waits of first come', 0.6), 'firstWaits', 0.5);
  for (const line of waitLines(trace, trace.firstCome)) soonAs(rises(track(moments, textAt(`${line.tenant} waits ${line.wait} ticks`, xOf(line.arrives) - 6, levelY(0, line.level) + 4)), levelY(0, line.level) + 4, `the words of the wait of request ${line.number + 1}`, 0.6), 'firstWaits', 0.5);
  assert.ok(moments.every(([, picture]) => picture.paths.length === 0), 'no ring');
});

test('in motion each cell by turns rises in as the clock reaches its tick, and a green ring closes on each cell of bolt and core, served in the tick in which it arrives', () => {
  const moments = momentsIn(beatOf('turns'));
  FAIR.forEach((tick, number) => {
    const tenant = REQUESTS[number][1], what = `the cell of the tick ${tick} by turns`;
    soonAs(rises(track(moments, cellAt(1, tick, COLOR[tenant])), PANEL_TOP[1], what, 3.6 / 11), 'turns', 0.5 + 3.6 * tick / 11);
    soonAs(rises(track(moments, textAt(tenant, xOf(tick) + (TICK_W - 2) / 2, PANEL_TOP[1] + 19)), PANEL_TOP[1] + 19, `${what}: its name`, 3.6 / 11), 'turns', 0.5 + 3.6 * tick / 11);
  });
  assert.deepEqual(rounded(ringsOf(trace, 'turns')), [[[162, 260, 66, 34], 0.827, GREEN], [[226, 260, 66, 34], 1.155, GREEN], [[354, 260, 66, 34], 1.809, GREEN]], 'around the cells of the ticks 1, 2 and 4, as they come');
  ringsOn(moments, ringsOf(trace, 'turns'), beatOf('turns').start, 'by turns');
});

test('in motion the waits by turns rise in, and then the mark of the batch job grows over the three ticks that the turns add to it', () => {
  const moments = momentsIn(beatOf('turnWaits'));
  waitsGrow(moments, 1, waitLines(trace, trace.turns), 'turnWaits');
  marksStill(moments);
  assert.equal(moments.at(-1)[1].rects.filter((rect) => rect.w === 1 && rect.h === 8 && rect.y < 400).length, 6, 'three more marks over the key, where the requests by turns arrive and are served');
  soonAs(rises(track(moments, textAt(SUMMARY[1], xOf(11), PANEL_TOP[1] - 10)), PANEL_TOP[1] - 10, 'the waits by turns', 0.6), 'turnWaits', 0.5);
  soonAs(rises(track(moments, textAt('bolt and core do not wait: each request is served in the tick it arrives', xOf(4) + 8, levelY(1, 0) + 4)), levelY(1, 0) + 4, 'the words that bolt and core do not wait', 0.6), 'turnWaits', 0.5);
  const later = track(moments, (picture) => picture.rects.find((rect) => rect.alpha > 0 && rect.h === 2 && rect.color === SLATE && rect.x === xOf(8) && rect.y === levelY(1, 1)));
  soonAs(grows(later.map(([t, rect]) => [t, rect.w]), 3 * TICK_W - 2, 'the mark of the batch job', GROW), 'turnWaits', 1.6);
  soonAs(rises(track(moments, textAt('the batch job of acme is done 3 ticks later', xOf(8) - 8, levelY(1, 1) + 4)), levelY(1, 1) + 4, 'its words', 0.6), 'turnWaits', 1.6);
  assert.ok(moments.every(([, picture]) => picture.paths.length === 0), 'no ring');
});

test('in motion the two results rise in, and the practice line', () => {
  const totals = momentsIn(beatOf('totals')), practice = momentsIn(beatOf('practice'));
  soonAs(rises(track(totals, textAt(SHIPPED_LINE, X_NAME, 372)), 372, 'the result as shipped', 0.5), 'totals', 0.5);
  soonAs(rises(track(totals, textAt(RULE_LINE, X_NAME, 390)), 390, 'the result by turns', 0.5), 'totals', 1.4);
  soonAs(rises(track(practice, textAt(PRACTICE_LINE, X_NAME, 408)), 408, 'the practice line', 0.5), 'practice', 0.6);
  assert.ok([...totals, ...practice].every(([, picture]) => picture.paths.length === 0), 'no ring');
});

test('with motion off nothing moves: every text and box drawn at any moment stands where it stands when one of the steps ends, and only its strength changes', () => {
  const place = { texts: (item) => [item.text, item.x, item.y], rects: (item) => [item.x, item.y, item.w, item.h] };
  const known = Object.fromEntries(Object.keys(place).map((key) => [key, new Set()]));
  for (const beat of timeline.beats) {
    const end = restingAt(beat.start + beat.duration - 1e-6);
    for (const [key, of] of Object.entries(place)) end[key].forEach((item) => known[key].add(JSON.stringify(of(item))));
  }
  for (let t = 0; t <= timeline.duration + 1e-9; t += 0.05) {
    const picture = restingAt(Math.min(t, timeline.duration));
    assert.equal(picture.paths.length, 0, 'no ring');
    for (const [key, of] of Object.entries(place)) {
      for (const item of picture[key]) if (item.alpha > 0) assert.ok(known[key].has(JSON.stringify(of(item))), `${key} at ${t.toFixed(2)} s: ${JSON.stringify(of(item))} stands where it stands when a step ends`);
    }
  }
});

test('every step ends on the picture at rest: every wait and the mark of the batch job have grown or not yet begun, and no ring is left', () => {
  assert.deepEqual([DROP, GROW], [8, 1], 'a part rises 8 px into its place, and a wait grows in 1 second');
  const picture = (out) => JSON.stringify([out.rects, out.strokes, out.texts, out.paths]);
  for (const beat of timeline.beats) {
    const end = beat.start + beat.duration - 1e-6;
    const { motion } = scene(end);
    assert.ok([...motion.grow, motion.later].every((value) => value === 0 || value === 1) && motion.rings.length === 0, `${beat.kind}: every wait has grown or not yet begun`);
    assert.equal(picture(movingAt(end)), picture(restingAt(end)), `${beat.kind}: the moving picture ends on the picture at rest`);
  }
});

test('for other inputs too every step ends on the picture at rest, each wait grows in both pictures, and a ring closes on each cell of a tenant that is not the batch job, as it comes', () => {
  const picture = (out) => JSON.stringify([out.rects, out.strokes, out.texts, out.paths]);
  const cases = [other([[0, 'a'], [0, 'a'], [0, 'a'], [1, 'b'], [1, 'b'], [2, 'c']]), other([[0, 'big'], [0, 'big'], [0, 'big'], [0, 'big'], [0, 'big'], [1, 'one'], [3, 'two'], [3, 'one']]), other([[0, 'a'], [0, 'a'], [1, 'b']])];
  assert.deepEqual(cases.map(({ traced }) => [traced.turns.servedAt, waitLines(traced, traced.turns).map((line) => line.wait)]), [[[0, 3, 5, 1, 4, 2], [0, 3, 0]], [[0, 2, 5, 6, 7, 1, 3, 4], [0, 0, 1]], [[0, 2, 1], [0]]],
    'by turns a request of a small tenant can wait too: the second of b, and the second of one');
  for (const { traced, line, of } of cases) {
    const what = `${traced.requests.length} requests of ${traced.tenants.join(', ')}`, beatIn = (kind) => line.beats.find((beat) => beat.kind === kind);
    for (const beat of line.beats) {
      const end = beat.start + beat.duration - 1e-6;
      assert.equal(picture(movingAt(end, of)), picture(restingAt(end, of)), `${what}, ${beat.kind}: the picture at rest`);
    }
    for (const kind of ['first', 'turns']) ringsOn(momentsIn(beatIn(kind), of), ringsOf(traced, kind), beatIn(kind).start, `${what}, ${kind}`);
    waitsGrow(momentsIn(beatIn('firstWaits'), of), 0, waitLines(traced, traced.firstCome), 'firstWaits', beatIn);
    waitsGrow(momentsIn(beatIn('turnWaits'), of), 1, waitLines(traced, traced.turns), 'turnWaits', beatIn);
  }
});
