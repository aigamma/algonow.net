// The lesson animation must replay the real runs: its trace is compared with
// the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, runShipped, run, inTime, busyUntil, refused, retryAfter, FILL, LANE, LANE_HEIGHT, xOf, W, H } from '../scenarios/refuse-a-request-that-would-wait-too-long/visuals/loadSheddingModel.js';

const at = (relative) => new URL(`../scenarios/refuse-a-request-that-would-wait-too-long/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(at('arrivals.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(at('expected-trace.json'), 'utf8'));
const output = fs.readFileSync(at('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(at('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const endOf = (kind) => beatOf(kind).start + beatOf(kind).duration - 0.01;
const { arrivals: ARRIVALS, service: SERVICE, patience: PATIENCE } = data;
const SHIPPED = [2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24];
const RULE = [2, 4, 6, null, null, null, 8, null, null, null, 10, null];
const near = (one, other) => Math.abs(one - other) < 1e-9;
// The same replica another way: a clock stepped a quarter of a second at a time, with the line kept as a list.
function stepped(arrivals, service, patience = null) {
  const answered = arrivals.map(() => null);
  const waiting = [];
  let serving = null;
  let left = 0;
  let coming = 0;
  for (let tick = 0; coming < arrivals.length || waiting.length > 0 || serving !== null; tick += 1) {
    const now = tick * 0.25;
    if (serving !== null && left <= 0) { answered[serving] = now; serving = null; }
    while (coming < arrivals.length && arrivals[coming] <= now) {
      const ahead = (serving !== null ? left : 0) + service * waiting.length;
      if (patience === null || ahead + service <= patience) waiting.push(coming);
      coming += 1;
    }
    if (serving === null && waiting.length > 0) { serving = waiting.shift(); left = service; }
    if (serving !== null) left -= 0.25;
  }
  return answered;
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
      if (name === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle, alpha: state.globalAlpha });
      if (name === 'fillRect') rects.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.fillStyle, alpha: state.globalAlpha });
      return undefined;
    }),
    set: (target, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written, rects };
}
// The blocks of one row, read back from what was drawn: from, to, and color, in order of time.
const blocksOf = (drawn, lane) => drawn.rects.filter((rect) => rect.y === lane && rect.h === LANE_HEIGHT)
  .map((rect) => ({ from: (rect.x - 1 - xOf(0)) / (xOf(1) - xOf(0)), to: (rect.x + rect.w + 1 - xOf(0)) / (xOf(1) - xOf(0)), color: rect.color })).sort((one, other) => one.from - other.from);

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual([runShipped(ARRIVALS, SERVICE), run(ARRIVALS, SERVICE, PATIENCE)], [SHIPPED, RULE]);
  for (const arrivals of [ARRIVALS, [0, 0, 0, 0], [0, 10, 10.25, 10.5, 11, 14], [0.5, 0.5, 2.5, 4.5, 4.75, 5, 9], [3], []]) {
    for (const [service, patience] of [[2, 5], [2, 2], [1, 5], [0.5, 0.75], [3, 4]]) {
      assert.deepEqual(runShipped(arrivals, service), stepped(arrivals, service), `as shipped: ${arrivals} with ${service}`);
      assert.deepEqual(run(arrivals, service, patience), stepped(arrivals, service, patience), `the rule: ${arrivals} with ${service} and ${patience}`);
    }
  }
  assert.deepEqual([run([0, 0, 1], 2, 5), run([0, 0, 1], 2, 4.75), run(ARRIVALS, SERVICE, 1.5)], [[2, 4, 6], [2, 4, null], ARRIVALS.map(() => null)], 'an answer at the very moment the caller would leave still counts');
  assert.deepEqual([inTime(ARRIVALS, SHIPPED, PATIENCE), inTime(ARRIVALS, RULE, PATIENCE), busyUntil(SHIPPED), busyUntil(RULE), busyUntil([])], [3, 5, 24, 10, 0]);
  assert.deepEqual(refused(ARRIVALS, SERVICE, PATIENCE), [[4, 1.5, 6], [5, 2, 6], [6, 2.5, 6], [8, 3.5, 8], [9, 4, 8], [10, 4.5, 8], [12, 5.5, 10]]);
  assert.deepEqual(refused(ARRIVALS, SERVICE, PATIENCE).map(([, arrive, freeAt]) => retryAfter(arrive, freeAt, SERVICE, PATIENCE)), [1.5, 1, 0.5, 1.5, 1, 0.5, 1.5]);
  assert.deepEqual([retryAfter(0, 0, 2, 5), retryAfter(9, 6, 2, 5), retryAfter(0, 6, 2, 2)], [0, 0, 6]);
  assert.deepEqual([ARRIVALS.length, ARRIVALS[11]], [12, 5.5], 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty-one seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['intro', 'shipped', 'wasted', 'rule', 'kept', 'free', 'practice']);
});

test('captions state the measured results, in the names the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['12 requests arrive, one every 0.5 seconds. The replica needs 2.0 seconds for each, and a caller waits 5.0',
    'The first 3 are answered in time. Request 4 is answered at 8.0, and its caller left at 6.5',
    '9 answers, 18.0 seconds of work for nobody, and the replica is busy until 24.0',
    'Request 4 would be answered 6.5 seconds after it came, so it is refused at the door',
    'Requests 7 and 11 arrive when the wait has come down, and are answered in time: 5 of 12 in all',
    'The replica is free at 10.0, 14.0 seconds sooner, and 7 callers were told at once',
    'The answers are 1.5, 1.0 and 0.5 seconds']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ['12 requests, one every 0.5 seconds; one takes 2.0 seconds, and a caller waits 5.0',
    '      4      1.5   answered at  8.0, too late  refused at 1.5',
    '      7      3.0   answered at 14.0, too late  answered at  8.0',
    'as shipped:    3 of 12 answered in time, 9 answered after the caller left, busy until 24.0',
    'with the rule: 5 of 12 answered in time, 7 refused at the door, busy until 10.0']) assert.ok(output.includes(printed), printed);
  for (const printed of ['      4      1.5         6.0           1.5', 'told one second, 3 of the 7 would have come back too early, and 2 later than they had to']) assert.ok(practiceOutput.includes(printed), printed);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('each row shows the answers of its run at the seconds the functions give', () => {
  const end = recorder();
  drawScene(end.ctx, scene(timeline.duration));
  const shipped = blocksOf(end, LANE.shipped);
  assert.equal(shipped.length, 12);
  shipped.forEach((block, place) => {
    assert.ok(near(block.to, SHIPPED[place]) && near(block.from, SHIPPED[place] - SERVICE), `as shipped, request ${place + 1} is answered from ${SHIPPED[place] - SERVICE} to ${SHIPPED[place]}`);
    assert.equal(block.color, SHIPPED[place] - ARRIVALS[place] > PATIENCE ? FILL.late : FILL.inTime);
  });
  assert.deepEqual(shipped.map((block) => block.color === FILL.late), [false, false, false, true, true, true, true, true, true, true, true, true]);
  const kept = RULE.filter((moment) => moment !== null);
  const rule = blocksOf(end, LANE.rule);
  assert.equal(rule.length, 5);
  rule.forEach((block, place) => {
    assert.ok(near(block.to, kept[place]) && near(block.from, kept[place] - SERVICE), `with the rule, a block ends at ${kept[place]}`);
    assert.equal(block.color, FILL.inTime, 'with the rule every answer is in time');
  });
  const numbers = (lane) => end.written.filter((entry) => near(entry.y, lane + 25)).map((entry) => Number(entry.text));
  assert.deepEqual([numbers(LANE.shipped), numbers(LANE.rule)], [[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], [1, 2, 3, 7, 11]]);
  assert.ok(end.written.some((entry) => entry.text === 'refused at the door: 4, 5, 6, 8, 9, 10, 12' && entry.color === '#e2606c'));
  const ticks = end.rects.filter((rect) => rect.w === 1 && rect.h === 10);
  assert.deepEqual(ticks.map((rect) => rect.x), ARRIVALS.map((arrive) => xOf(arrive)), 'a tick stands at every arrival');
});

test('the clock of what shipped runs first, and the rule takes the arrivals in order', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where = `at ${t.toFixed(2)}`;
    if (now.shippedClock > 0) assert.ok(near(now.arrived, 12), `every arrival is marked before the replica starts ${where}`);
    if (now.wasted > 0) assert.ok(near(now.shippedClock, 24), where);
    if (now.shippedLine > 0) assert.equal(now.wasted, 1, where);
    if (now.seen > 0) assert.equal(now.shippedLine, 1, `what shipped is told in full before the rule begins ${where}`);
    if (now.ruleLine > 0) assert.ok(near(now.seen, 12), where);
    if (now.freeLabel > 0) assert.equal(now.ruleLine, 1, where);
    if (now.practiceLine > 0) assert.equal(now.freeLabel, 1, where);
  }
  const running = recorder();
  drawScene(running.ctx, scene(beatOf('shipped').start + 2.0));
  const drawn = blocksOf(running, LANE.shipped);
  assert.ok(drawn.length >= 3 && drawn.length < 12, 'half way through, some answers are given and some are not');
  assert.ok(drawn.slice(0, -1).every((block, place) => near(block.to, SHIPPED[place])), 'the answers are given one after another');
  const walking = recorder();
  drawScene(walking.ctx, scene(beatOf('rule').start + 2.3));
  const list = walking.written.find((entry) => entry.text.startsWith('refused at the door: '));
  const turned = list.text.replace('refused at the door: ', '').split(', ').map(Number);
  assert.ok(turned.length >= 1 && turned.length < 7, 'half way through the walk, some requests are refused and some are still to come');
  assert.deepEqual(turned, [4, 5, 6, 8, 9, 10, 12].slice(0, turned.length), 'they are refused in the order they arrive');
  assert.ok(blocksOf(walking, LANE.rule).length >= 3);
});

test('the final scene holds both runs, the totals, and the practice line', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual([end.wasted, end.freeLabel, end.shippedLine, end.ruleLine, end.practiceLine], Array(5).fill(1));
  assert.deepEqual([end.arrived, end.shippedClock, end.seen], [12, 24, 12]);
  assert.deepEqual([end.shipped, end.rule, end.practice], [{ inTime: 3, late: 9, busyUntil: 24 }, { inTime: 5, refused: 7, busyUntil: 10 }, { hints: [1.5, 1, 0.5, 1.5, 1, 0.5, 1.5], early: 3, late: 2 }]);
  assert.deepEqual(end.requests.map((request) => [request.shipped, request.late, request.rule]), SHIPPED.map((moment, place) => [moment, place > 2, RULE[place]]));
});

test('every sampled moment is consistent: twelve requests, values in range, and steps that only add', () => {
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    assert.ok(now.caption.length > 20, `caption at ${t}`);
    assert.equal(now.requests.length, 12);
    const values = [now.arrived, now.shippedClock, now.wasted, now.seen, now.freeLabel, now.shippedLine, now.ruleLine, now.practiceLine];
    for (const value of [now.wasted, now.freeLabel, now.shippedLine, now.ruleLine, now.practiceLine]) assert.ok(value >= 0 && value <= 1);
    assert.ok(now.arrived >= 0 && now.arrived <= 12 && now.shippedClock >= 0 && now.shippedClock <= 24 && now.seen >= 0 && now.seen <= 12);
    if (before) values.forEach((value, index) => assert.ok(value >= before[index] - 1e-9, `nothing is taken back at ${t}`));
    before = values;
  }
  assert.deepEqual([scene(0).arrived, scene(0).shippedClock, scene(0).seen], [0, 0, 0]);
});

test('drawScene writes the results into the finished picture, and runs against a bare 2D context at sampled moments', () => {
  const { ctx, calls, written } = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  written.length = 0;
  drawScene(ctx, scene(timeline.duration));
  for (const needed of ['fillRect', 'fillText']) assert.ok(calls.has(needed), needed);
  const texts = written.map((entry) => entry.text);
  for (const text of ['arrivals', 'as shipped', 'with the rule', 'seconds', '0', '24', 'answered in time', 'answered after the caller left', 'free from 10.0 on',
    'as shipped: 3 of 12 answered in time, 9 after the caller left, busy until 24.0',
    'with the rule: 5 of 12 answered in time, 7 refused at the door, busy until 10.0',
    'refused when more than 3.0 seconds of work stand before a request: 5.0 of patience, less 2.0 for its answer',
    'practice: of the 7 refused, 3 would come back too early after one second, and 2 later than they had to',
    'answered while the caller waits']) assert.ok(texts.includes(text), text);
  assert.deepEqual(written.filter((entry) => entry.text === 'as shipped' || entry.text === 'with the rule').map((entry) => entry.color), ['#e2606c', '#62d98a']);
  const late = written.find((entry) => entry.text === 'answered after the caller left' && entry.y < 300);
  assert.equal(late.x, xOf(6), 'the words stand under the first answer that came too late');
});
