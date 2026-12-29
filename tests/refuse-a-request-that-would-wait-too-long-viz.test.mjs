// The lesson animation must replay the real runs: its trace is compared with
// the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, runShipped, run, inTime, busyUntil, refused, retryAfter, FILL, LANE, LANE_HEIGHT, xOf, W, H } from '../scenarios/refuse-a-request-that-would-wait-too-long/visuals/loadSheddingModel.js';
import { DROP, CLOSE_IN, COLOR, ARRIVE_Y, AXIS_Y, X0, WAIT_Y, HAND_TOP, HAND_BOTTOM, listText, listLeft, listSpot, lateBox, answerBox, listBox, doorBox, doorAt } from '../scenarios/refuse-a-request-that-would-wait-too-long/visuals/loadSheddingModel.js';
import { motionRecorder } from './helpers/lesson-motion.mjs';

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

// ---------------------------------------------------------------- motion

const within = (one, other, tolerance) => Math.abs(one - other) < tolerance;
const drawnAt = (seconds) => { const out = motionRecorder(W, H); drawScene(out.ctx, scene(seconds)); return out; };
const rising = (values, what) => values.forEach((value, step) => step === 0 || assert.ok(value >= values[step - 1] - 1e-9, `${what} only goes one way`));
const distinct = (values) => new Set(values.map((value) => value.toFixed(2))).size;
const momentsIn = (beat) => { const out = []; for (let t = beat.start; t < beat.start + beat.duration - 1e-6; t += 0.02) out.push(t); return out; };
const framesOf = (kind) => momentsIn(beatOf(kind)).map((t) => [t, drawnAt(t)]);
const centred = (item, box) => within((item.box[0] + item.box[2]) / 2, box[0] + box[2] / 2, 1e-6) && within((item.box[1] + item.box[3]) / 2, box[1] + box[3] / 2, 1e-6);
const strokes = (drawn, color) => drawn.paths.filter((item) => item.kind === 'stroke' && item.color === color && item.alpha > 0);
const closesIn = (frames, color, box, what) => {
  const widths = frames.map(([, drawn]) => strokes(drawn, color).find((item) => centred(item, box))).filter(Boolean).map((item) => item.box[2] - item.box[0]);
  rising(widths.map((w) => -w), what);
  assert.ok(distinct(widths) >= 5 && within(widths[0], box[2] + 2 * CLOSE_IN, 0.6) && within(widths[widths.length - 1], box[2], 1e-9), `${what} is seen closing in`);
  return frames.find(([, drawn]) => strokes(drawn, color).some((item) => centred(item, box)))[0];
};
const textYs = (frames, match) => frames.map(([, drawn]) => drawn.texts.find((item) => match(item) && item.alpha > 0)).filter(Boolean).map((item) => item.y);
const comesIn = (ys, rest, from, what) => {
  rising(from < rest ? ys : ys.map((y) => -y), what);
  assert.ok(distinct(ys) >= 5 && within(ys[0], from, 1) && within(ys[ys.length - 1], rest, 1e-9), `${what} comes ${DROP} px into place`);
};
const handOf = (drawn) => strokes(drawn, COLOR.dim).find((item) => item.box[0] === item.box[2] && within(item.box[1], HAND_TOP, 1e-9) && within(item.box[3], HAND_BOTTOM, 1e-9));
const NUMBERS = RULE.map((moment, place) => (moment === null ? place + 1 : 0)).filter((number) => number > 0);

test('the clock draws out from the left, then the hand sweeps the arrivals and each tick drops in as the hand reaches it, in arrival order', () => {
  const frames = framesOf('intro');
  const reach = frames.map(([, drawn]) => drawn.rects.find((rect) => rect.y === AXIS_Y && rect.h === 1 && rect.x === X0)).filter(Boolean).map((rect) => rect.w);
  rising(reach, 'the clock');
  assert.ok(distinct(reach) >= 5 && reach[0] < 0.1 * (xOf(24) - X0) && within(reach[reach.length - 1], xOf(24) - X0, 1e-9), 'the clock is seen drawing out');
  const hands = frames.map(([t, drawn]) => [t, handOf(drawn)]).filter(([, hand]) => hand);
  rising(hands.map(([, hand]) => hand.box[0]), 'the hand');
  assert.ok(within(hands[0][1].box[0], xOf(ARRIVALS[0]), 1e-9) && within(hands[hands.length - 1][1].box[0], xOf(ARRIVALS[11]), 1e-9) && distinct(hands.map(([, hand]) => hand.box[0])) >= 12, 'the hand sweeps from the first arrival to the last');
  const firsts = ARRIVALS.map((arrive, place) => {
    const seen = frames.map(([t, drawn]) => [t, drawn, drawn.rects.find((rect) => rect.w === 1 && rect.h === 10 && within(rect.x, xOf(arrive), 1e-9) && rect.alpha > 0)]).filter(([, , tick]) => tick);
    comesIn(seen.map(([, , tick]) => tick.y), ARRIVE_Y - 2, ARRIVE_Y - 2 - DROP, `the tick of request ${place + 1}`);
    const hand = handOf(seen[0][1]);
    assert.ok(hand && within(hand.box[0], xOf(arrive), 2.5), `the hand is at request ${place + 1} as its tick drops in`);
    return seen[0][0];
  });
  rising(firsts, 'the ticks come in arrival order');
  assert.equal(distinct(firsts), 12, 'one after another');
  assert.ok(!handOf(drawnAt(endOf('intro'))), 'the hand leaves before the step ends');
});

test('as shipped the hand rides the edge of the answers, and the first late caller waits out its patience, then leaves before its answer: a dashed line falls where it left', () => {
  const frames = framesOf('shipped');
  const first = trace.requests.findIndex((request) => request.late);
  const from = ARRIVALS[first];
  const left = from + PATIENCE;
  assert.deepEqual([first + 1, from, left, SHIPPED[first]], [4, 1.5, 6.5, 8], 'request 4 is answered at 8.0, after its caller left at 6.5');
  let drawnOnce = false;
  let fell = [];
  let lastWait = -Infinity;
  for (const [t, drawn] of frames) {
    const now = scene(t);
    const hand = handOf(drawn);
    const answers = blocksOf(drawn, LANE.shipped);
    if (hand && now.shippedClock > 0 && now.shippedClock < 24 && answers.length) {
      assert.ok(within(hand.box[0], xOf(now.shippedClock), 1e-9) && within(xOf(answers[answers.length - 1].to), hand.box[0], 1e-6), `the hand stands at the edge of the answers at ${t.toFixed(2)}`);
      drawnOnce = true;
    }
    const wait = strokes(drawn, COLOR.red).find((item) => item.box[1] === WAIT_Y && item.box[3] === WAIT_Y);
    if (wait) {
      assert.ok(within(wait.box[0], xOf(from), 1e-9) && wait.box[2] <= xOf(left) + 1e-9 && wait.box[2] >= lastWait - 1e-9, `the wait runs from the arrival of request 4 and stops at ${left}`);
      assert.ok(within(wait.box[2], Math.min(xOf(now.shippedClock), xOf(left)), 1e-6), 'the wait grows with the clock');
      lastWait = wait.box[2];
    }
    const drop = strokes(drawn, COLOR.red).find((item) => item.box[0] === item.box[2] && within(item.box[0], xOf(left), 1e-9) && item.box[1] === WAIT_Y);
    if (drop) {
      assert.ok(now.shippedClock >= left - 1e-9, 'the caller leaves only once the clock has reached its patience');
      fell.push(drop.box[3]);
    }
  }
  assert.ok(drawnOnce && within(lastWait, xOf(left), 1e-9), 'the hand rides the answers and the wait runs its whole patience');
  rising(fell, 'the dashed line');
  assert.ok(distinct(fell) >= 5 && within(fell[fell.length - 1], LANE.shipped + LANE_HEIGHT, 1e-9), 'the dashed line falls to the bottom of the row');
  assert.equal(blocksOf(drawnAt(endOf('shipped')), LANE.shipped)[first].color, FILL.late, 'the answer of request 4 is late');
  const end = drawnAt(endOf('shipped'));
  assert.ok(!handOf(end) && strokes(end, COLOR.red).length === 0, 'the hand, the wait and the dashed line leave before the step ends');
});

test('the words under what shipped drop in, a red ring closes in on the nine answers nobody waited for, and the totals rise in', () => {
  const frames = framesOf('wasted');
  const rest = LANE.shipped + LANE_HEIGHT + 16;
  comesIn(textYs(frames, (item) => item.text === 'answered in time'), rest, rest - DROP, 'the words answered in time');
  comesIn(textYs(frames, (item) => item.text === 'answered after the caller left' && item.y < 300), rest, rest - DROP, 'the words answered after the caller left');   // the key below says it too
  const box = lateBox(scene(endOf('wasted')));
  closesIn(frames, COLOR.red, box, 'the ring on the late answers');
  const late = blocksOf(drawnAt(endOf('wasted')), LANE.shipped).filter((block) => block.color === FILL.late);
  assert.equal(late.length, 9);
  for (const block of blocksOf(drawnAt(endOf('wasted')), LANE.shipped)) {
    const inside = xOf(block.from) + 1 > box[0] && xOf(block.to) - 1 < box[0] + box[2];
    assert.equal(inside, block.color === FILL.late, 'the ring holds the late answers and no others');
  }
  comesIn(textYs(frames, (item) => item.text.startsWith('as shipped: ')), 356, 356 + DROP, 'the totals of what shipped');
  assert.equal(strokes(drawnAt(endOf('wasted')), COLOR.red).length, 0, 'the ring leaves before the step ends');
});

test('at the door a box walks the arrivals in order; once it reaches a request, its answer grows from its start or its number flies from its tick to its place in the list, which grows only as each lands', () => {
  const beat = beatOf('rule');
  const frames = framesOf('rule');
  const doors = frames.map(([t, drawn]) => [t, strokes(drawn, COLOR.ink).find((item) => within(item.box[2] - item.box[0], 16, 1e-9) && within(item.box[3] - item.box[1], 29, 1e-9))]).filter(([, door]) => door);
  const centres = doors.map(([, door]) => (door.box[0] + door.box[2]) / 2);
  rising(centres, 'the door');
  const rests = ARRIVALS.map((arrive) => doors.find(([, door]) => centred(door, doorBox(arrive))));
  rests.forEach((rest, place) => assert.ok(rest, `the door rests on request ${place + 1}`));
  rising(rests.map(([t]) => t), 'the door takes the arrivals in order');
  ARRIVALS.forEach((arrive, place) => {
    const reached = beat.start + doorAt(place, ARRIVALS.length);
    if (RULE[place] !== null) {
      const widths = frames.map(([t, drawn]) => [t, blocksOf(drawn, LANE.rule).find((block) => within(block.from, RULE[place] - SERVICE, 1e-6))]).filter(([, block]) => block);
      assert.ok(widths[0][0] >= reached - 1e-9, `the answer of request ${place + 1} grows only once the door reaches it`);
      const ends = widths.map(([, block]) => block.to);
      rising(ends, `the answer of request ${place + 1}`);
      assert.ok(distinct(ends) >= 5 && within(ends[ends.length - 1], RULE[place], 1e-6), `the answer of request ${place + 1} grows from its start to its end`);
    } else {
      const number = String(place + 1);
      const flying = frames.map(([t, drawn]) => [t, drawn.texts.find((item) => item.text === number && item.color === COLOR.red && item.alpha > 0)]).filter(([, item]) => item);
      assert.ok(flying[0][0] >= reached - 1e-9, `request ${place + 1} is refused only once the door reaches it`);
      const start = [xOf(arrive) - number.length * 10.5 * 0.6 / 2, ARRIVE_Y - 6];
      const target = [listSpot({}, trace.rule, NUMBERS, NUMBERS.indexOf(place + 1)), LANE.rule + 16];
      for (const [, item] of flying) {
        const cross = (item.x - start[0]) * (target[1] - start[1]) - (item.y - start[1]) * (target[0] - start[0]);
        assert.ok(Math.abs(cross) < 1e-6, `request ${place + 1} flies on the straight way to the list`);
      }
      rising(flying.map(([, item]) => item.y), `the flight of request ${place + 1}`);
      const last = flying[flying.length - 1][1];
      assert.ok(distinct(flying.map(([, item]) => item.y)) >= 5 && within(last.x, target[0], 0.5) && within(last.y, target[1], 0.5), `request ${place + 1} lands on its place in the list`);
      const landed = flying[flying.length - 1][0] + 0.02;
      const list = drawnAt(landed).texts.find((item) => item.text.startsWith('refused at the door: '));
      assert.ok(list.text.split(': ')[1].split(', ').includes(number), `request ${place + 1} is in the list once it lands`);
      for (const [t] of flying) {
        const shown = drawnAt(t).texts.find((item) => item.text.startsWith('refused at the door: ') && item.alpha > 0);
        assert.ok(!shown || !shown.text.split(': ')[1].split(', ').includes(number), `request ${place + 1} is not in the list while it flies`);
      }
    }
  });
  for (const [, drawn] of frames) {
    const list = drawn.texts.find((item) => item.text.startsWith('refused at the door: ') && item.alpha > 0);
    if (!list) continue;
    const listed = list.text.slice('refused at the door: '.length);
    assert.equal(list.text, listText(listed ? NUMBERS.slice(0, listed.split(', ').length) : []), 'the list grows in arrival order');
    assert.ok(within(list.x, listLeft(trace.rule), 1e-9));
  }
  const end = drawnAt(endOf('rule'));
  assert.equal(strokes(end, COLOR.ink).length, 0, 'the door leaves before the step ends');
  assert.ok(end.texts.some((item) => item.text === listText(NUMBERS)) && !end.texts.some((item) => /^\d+$/.test(item.text) && item.color === COLOR.red), 'every refused number has landed');
});

test('rings close on the answers kept after the wait came down, 7 then 11, and the lines of the rule rise in', () => {
  const frames = framesOf('kept');
  const at = scene(endOf('kept'));
  const kept = [6, 10];
  const firsts = kept.map((place) => closesIn(frames, COLOR.green, answerBox(at, place), `the ring on the answer of request ${place + 1}`));
  rising(firsts, 'one after another');
  assert.ok(firsts[0] < firsts[1]);
  for (const place of [0, 1, 2]) assert.ok(frames.every(([, drawn]) => !strokes(drawn, COLOR.green).some((item) => centred(item, answerBox(at, place)))), `request ${place + 1} came before the wait`);
  comesIn(textYs(frames, (item) => item.text.startsWith('with the rule: ')), 374, 374 + DROP, 'the totals of the rule');
  comesIn(textYs(frames, (item) => item.text.startsWith('refused when more than')), 392, 392 + DROP, 'the test of the rule');
  assert.equal(strokes(drawnAt(endOf('kept')), COLOR.green).length, 0, 'the rings leave before the step ends');
});

test('the seconds the replica is free are outlined as the outline grows from 10 to 24, the refused list is ringed, and the words free from 10.0 on rise in', () => {
  const frames = framesOf('free');
  comesIn(textYs(frames, (item) => item.text === 'free from 10.0 on'), LANE.rule + 34, LANE.rule + 34 + DROP, 'the words free from 10.0 on');
  const outlines = frames.map(([, drawn]) => strokes(drawn, COLOR.green).find((item) => within(item.box[0], xOf(10) + 1, 1e-9) && within(item.box[1], LANE.rule, 1e-9) && within(item.box[3], LANE.rule + LANE_HEIGHT, 1e-9))).filter(Boolean);
  const reach = outlines.map((item) => item.box[2]);
  rising(reach, 'the outline');
  assert.ok(distinct(reach) >= 5 && within(reach[reach.length - 1], xOf(24) - 1, 1e-6), 'the outline grows over the seconds from 10 to 24');
  closesIn(frames, COLOR.red, listBox({}, scene(endOf('free')), NUMBERS), 'the ring on the refused list');
  const end = drawnAt(endOf('free'));
  assert.ok(strokes(end, COLOR.green).length === 0 && strokes(end, COLOR.red).length === 0, 'the outline and the ring leave before the step ends');
});

test("in the practice each refused caller's hint grows from its arrival to the moment it should come back, group by group in the caption's order, its value riding its end", () => {
  const frames = framesOf('practice');
  comesIn(textYs(frames, (item) => item.text.startsWith('practice: ')), 410, 410 + DROP, 'the practice line');
  const hints = trace.practice.hints;
  assert.deepEqual(NUMBERS.map((number, k) => ARRIVALS[number - 1] + hints[k]), [3, 3, 3, 5, 5, 5, 7], 'the callers would come back at 3, 5 and 7 seconds');
  const firsts = NUMBERS.map((number, k) => {
    const from = xOf(ARRIVALS[number - 1]);
    const seen = frames.map(([t, drawn]) => [t, drawn, strokes(drawn, COLOR.amber).find((item) => item.box[1] === WAIT_Y && item.box[3] === WAIT_Y && within(item.box[0], from, 1e-9))]).filter(([, , line]) => line);
    const ends = seen.map(([, , line]) => line.box[2]);
    rising(ends, `the hint of request ${number}`);
    assert.ok(distinct(ends) >= 5 && within(ends[ends.length - 1], xOf(ARRIVALS[number - 1] + hints[k]), 1e-6), `the hint of request ${number} reaches ${hints[k]} seconds after its arrival`);
    for (const [, drawn, line] of seen) {
      assert.ok(drawn.texts.some((item) => item.text === `${hints[k].toFixed(1)} s` && item.color === COLOR.amber && within(item.x, line.box[2], 1e-9)), `the value of the hint of request ${number} rides its end`);
    }
    return [hints[k], seen[0][0], seen[seen.length - 1][0]];
  });
  const groups = [...new Set(hints)].sort((a, b) => b - a);
  assert.deepEqual(groups, [1.5, 1, 0.5]);
  const spans = groups.map((hint) => {
    const members = firsts.filter(([value]) => value === hint);
    assert.equal(new Set(members.map(([, start]) => start.toFixed(2))).size, 1, `the hints of ${hint} seconds grow together`);
    return [Math.min(...members.map(([, start]) => start)), Math.max(...members.map(([, , stop]) => stop))];
  });
  spans.forEach((span, index) => index === 0 || assert.ok(span[0] > spans[index - 1][1], 'one group is gone before the next grows'));
  const end = drawnAt(endOf('practice'));
  assert.ok(strokes(end, COLOR.amber).length === 0 && !end.texts.some((item) => / s$/.test(item.text) && item.color === COLOR.amber), 'the hints leave before the step ends');
});

test('every step ends on its own picture: nothing that moved is left drawn', () => {
  for (const beat of timeline.beats) {
    for (const drawn of [drawnAt(beat.start + beat.duration - 1e-6), drawnAt(beat.start + 1e-6)]) {
      assert.equal(drawn.paths.filter((item) => item.kind === 'stroke' && item.alpha > 0).length, 0, `no hand, ring, door, outline or hint at the edge of ${beat.kind}`);
      assert.ok(!drawn.texts.some((item) => /^\d+$/.test(item.text) && item.color === COLOR.red), `no number in flight at the edge of ${beat.kind}`);
    }
  }
});
