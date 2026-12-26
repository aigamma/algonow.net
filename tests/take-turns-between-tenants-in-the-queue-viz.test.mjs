// The lesson animation must replay the real serving: its trace is compared
// with the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, firstCome, takeTurns, admitUpTo, serve, waitsOf, meanOf, countOf, batchOf, smallOf, ticksOf, groupsOf, servedIn, waitLines, listOf, toldOf,
  xOf, levelY, tintOf, TINTS, X_NAME, X0, TICK_W, CELL_H, ARRIVE_Y, PANEL_TOP, LEVEL_TOP, LEVEL, W, H } from '../scenarios/take-turns-between-tenants-in-the-queue/visuals/fairTurnsModel.js';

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
const drawn = (seconds) => { const out = recorder(); drawScene(out.ctx, scene(seconds)); return out; };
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
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  written.length = 0;
  drawScene(ctx, scene(timeline.duration));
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
