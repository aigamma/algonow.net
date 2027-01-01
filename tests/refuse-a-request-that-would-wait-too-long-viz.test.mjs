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

// ---------------------------------------------------------- further inputs

// After each rest the figure replays two further sets of twelve requests (alternate-inputs.json): a faster replica, 1.5
// seconds for each answer, for callers who wait 4.0, with a request every half second; then the lesson's replica, for
// callers who wait 6.0, with a trickle, a burst and a calm that comes one every two seconds, whose last three as shipped
// wait 13 seconds and with the rule 5. Their traces (alternate-traces.json) are what the Python suite derives from the
// real functions. The tests below hold each to what the lesson's own requests are held to, against what is worked out
// here apart from the model: both runs on the clock stepped a quarter of a second at a time, the totals and the practice,
// the captions, and the picture, written again from the published steps.
import { createHash } from 'node:crypto';
import { frame, micro } from './helpers/lesson-motion.mjs';
import { PREFIX, INPUT, COUNT, LONGEST, WORDS, RINGS } from '../scenarios/refuse-a-request-that-would-wait-too-long/visuals/loadSheddingModel.js';

const ALTERNATES = JSON.parse(fs.readFileSync(at('alternate-inputs.json'), 'utf8'));
const ALTERNATE_TRACES = JSON.parse(fs.readFileSync(at('alternate-traces.json'), 'utf8'));
const replayOf = (input, stored, label) => {
  const built = buildTrace(input);
  const laid = buildTimeline(built);
  return { label, data: input, trace: built, stored, timeline: laid, at: (seconds) => sceneAt(laid, built, input, seconds) };
};
const lessonReplay = replayOf(data, expected, "the lesson's requests");
const FURTHER_LABELS = ['the faster replica', 'the burst'];
const further = () => ALTERNATES.map((input, index) => replayOf(input, ALTERNATE_TRACES[index], FURTHER_LABELS[index]));
const drawnFor = (replay, seconds) => frame(W, H, replay.at, drawScene, seconds);
const KINDS = ['intro', 'shipped', 'wasted', 'rule', 'kept', 'free', 'practice'];
const SECONDS = { intro: 4.2, shipped: 5.0, wasted: 4.2, rule: 5.0, kept: 4.4, free: 4.2, practice: 4.4 };
const INK_COLOR = '#e9edf6', DIM_COLOR = '#9aa5bd', BG_COLOR = '#0d1119', GRID_COLOR = '#1d2638', GREEN_COLOR = '#62d98a', AMBER_COLOR = '#f0b94b', RED_COLOR = '#e2606c';
const FILLS = { inTime: '#1f4a36', late: '#5a2630' };
const TITLE = 'one replica, twelve requests: every answer on one clock';
const REFUSED_WORDS = 'refused at the door: ';
// The picture, written here again: the clock 33 px a second from 70 px, its line at 300 with a tick 4 px long and a
// number 16 px under it every two seconds, and the word seconds 32 px under it in the middle; the arrivals' ticks at
// 78, 10 px long from 2 px above, their numbers 6 px above in 9 px, dropping in from 8 px above; the lane of what shipped
// from 118 and the lane of the rule from 214, each 40 px tall, an answer a block from 1 px after its start to 1 px
// before its end, its number in the middle 25 px down; the row of the waits and the hints at 92; the words under what
// shipped 16 px under its lane; the refused list 14 px after the rule's last answer, 16 px into its lane, and the words
// free from under it, 34 px into the lane; the lines under the lanes at 356, 374, 392 and 410; the key at 453.
const xAt = (seconds) => 70 + 33 * seconds;
const ARRIVALS_Y = 78, SHIPPED_TOP = 118, RULE_TOP = 214, LANE_TALL = 40, CLOCK_Y = 300, WAITS_Y = 92;
// A text's width, 0.6 em a character, as a canvas without measureText takes it.
const widthOf = (text, size = 10.5) => text.length * size * 0.6;

// ------------------------------------------------ worked out apart from the model: both runs and the practice

// Both runs on the clock stepped a quarter of a second at a time, with the line kept as a list; the waits, the first
// answer that came too late, the requests refused and those kept after the first refusal; the moments the replica is
// free; and the practice's answers, each the fewest quarter seconds after which a request that arrives then would wait
// no longer than its caller, behind the work the rule accepted before it.
const workedOut = (input) => {
  const { service, patience, arrivals } = input;
  const shipped = stepped(arrivals, service);
  const rule = stepped(arrivals, service, patience);
  const late = shipped.map((moment, place) => moment - arrivals[place] > patience);
  const first = late.indexOf(true);
  const refusedPlaces = rule.flatMap((moment, place) => (moment === null ? [place] : []));
  const hints = refusedPlaces.map((place) => {
    const freeAt = Math.max(0, ...rule.slice(0, place).filter((moment) => moment !== null));
    let wait = 0;
    while (Math.max(arrivals[place] + wait, freeAt) + service - (arrivals[place] + wait) > patience) wait += 0.25;
    return wait;
  });
  const inTimeShipped = late.filter((one) => !one).length;
  return {
    shipped, rule, late, first, refusedPlaces, hints, inTimeShipped,
    inTimeRule: rule.filter((moment, place) => moment !== null && moment - arrivals[place] <= patience).length,
    later: rule.flatMap((moment, place) => (place > first && moment !== null ? [place] : [])),
    busyShipped: Math.max(0, ...shipped),
    busyRule: Math.max(0, ...rule.filter((moment) => moment !== null)),
  };
};
const traceOfWorked = (input, w) => ({
  service: input.service,
  patience: input.patience,
  requests: input.arrivals.map((arrive, place) => ({ arrive, shipped: w.shipped[place], late: w.late[place], rule: w.rule[place] })),
  shipped: { inTime: w.inTimeShipped, late: input.arrivals.length - w.inTimeShipped, busyUntil: w.busyShipped },
  rule: { inTime: w.inTimeRule, refused: w.refusedPlaces.length, busyUntil: w.busyRule },
  practice: { hints: w.hints, early: w.hints.filter((hint) => hint > 1).length, late: w.hints.filter((hint) => hint < 1).length },
});
const traceHolds = (built, input, label) => assert.deepEqual(built, traceOfWorked(input, workedOut(input)), `${label}: the trace is what the quarter-second clock gives`);

// The captions' claims, checked by the model's functions, called as the lesson calls them.
const claimsHold = (input, label) => {
  const w = workedOut(input);
  const { service, patience, arrivals } = input;
  const old = runShipped(arrivals, service);
  const now = run(arrivals, service, patience);
  assert.deepEqual([old, now], [w.shipped, w.rule], `${label}: both runs, as the quarter-second clock gives them`);
  const late = old.map((moment, place) => moment - arrivals[place] > patience);
  assert.deepEqual(late, [...Array(w.first).fill(false), ...Array(12 - w.first).fill(true)], `${label}: the first are answered in time, and every one from the first late one on too late`);
  assert.deepEqual([inTime(arrivals, old, patience), busyUntil(old)], [w.first, w.busyShipped], label);
  assert.ok(w.first >= 2 && 12 - w.first >= 2, `${label}: the captions count the answers in time and those too late in the plural`);
  assert.deepEqual([now.slice(0, w.first), now[w.first]], [old.slice(0, w.first), null], `${label}: the rule answers the requests before the first late one as shipped, and refuses that one`);
  const kept = now.flatMap((moment, place) => (moment === null ? [] : [place]));
  assert.ok(kept.every((place) => now[place] - arrivals[place] <= patience), `${label}: the rule answers every request it keeps in time`);
  assert.equal(inTime(arrivals, now, patience), kept.length, `${label}: no answer comes too late`);
  assert.ok(busyUntil(now) < busyUntil(old), `${label}: the replica is free sooner`);
  const away = refused(arrivals, service, patience);
  assert.deepEqual(away.map(([number]) => number - 1), w.refusedPlaces, `${label}: the practice refuses the requests the rule refuses`);
  const hints = away.map(([, arrive, freeAt]) => retryAfter(arrive, freeAt, service, patience));
  assert.deepEqual(hints, w.hints, `${label}: the practice's answers, counted out a quarter second at a time`);
  assert.ok(new Set(hints).size >= 2, `${label}: the practice caption names two answers at least`);
};

// The captions and the lines under the lanes, written from both runs: what the limits fix is written as it is.
const joined = (items) => (items.length === 1 ? items[0] : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`);
const captionsFor = (input) => {
  const w = workedOut(input);
  const { service, patience, arrivals } = input;
  const gaps = new Set(arrivals.slice(1).map((arrive, place) => arrive - arrivals[place]));
  const pace = gaps.size === 1 ? `, one every ${(arrivals[1] - arrivals[0]).toFixed(1)} seconds` : ` within ${arrivals[11].toFixed(1)} seconds`;
  const hints = [...new Set(w.hints)].sort((a, b) => b - a).map((hint) => hint.toFixed(1));
  return [
    `12 requests arrive${pace}. The replica needs ${service.toFixed(1)} seconds for each, and a caller waits ${patience.toFixed(1)}.`,
    `As shipped every request waits its turn. The first ${w.first} are answered in time. Request ${w.first + 1} is answered at ${w.shipped[w.first].toFixed(1)}, and its caller left at ${(arrivals[w.first] + patience).toFixed(1)}.`,
    `From then on every answer comes too late: ${12 - w.first} answers, ${((12 - w.first) * service).toFixed(1)} seconds of work for nobody, and the replica is busy until ${w.busyShipped.toFixed(1)}.`,
    `The rule looks at the line when a request arrives. Request ${w.first + 1} would be answered ${(w.shipped[w.first] - arrivals[w.first]).toFixed(1)} seconds after it came, so it is refused at the door.`,
    `Requests ${joined(w.later.map((place) => String(place + 1)))} arrive when the wait has come down, and are answered in time: ${12 - w.refusedPlaces.length} of 12 in all, and no answer comes too late.`,
    `The replica is free at ${w.busyRule.toFixed(1)}, ${(w.busyShipped - w.busyRule).toFixed(1)} seconds sooner, and ${w.refusedPlaces.length} callers were told at once.`,
    `Practice variation: tell a refused caller when to come back. The answers are ${joined(hints)} seconds, where the file that shipped said 1.0 every time.`,
  ];
};
const linesUnder = (input, w) => [
  `as shipped: ${w.first} of 12 answered in time, ${12 - w.first} after the caller left, busy until ${w.busyShipped.toFixed(1)}`,
  `with the rule: ${12 - w.refusedPlaces.length} of 12 answered in time, ${w.refusedPlaces.length} refused at the door, busy until ${w.busyRule.toFixed(1)}`,
  `refused when more than ${(input.patience - input.service).toFixed(1)} seconds of work stand before a request: ${input.patience.toFixed(1)} of patience, less ${input.service.toFixed(1)} for its answer`,
  `practice: of the ${w.refusedPlaces.length} refused, ${w.hints.filter((hint) => hint > 1).length} would come back too early after one second, and ${w.hints.filter((hint) => hint < 1).length} later than they had to`,
];

// ------------------------------------------------ the conditions of drawing, worked out here

const isPlain = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const holdsJust = (value, names) => isPlain(value) && JSON.stringify(Object.keys(value).sort()) === JSON.stringify([...names].sort());
// A number of seconds that one decimal writes exactly: a number, not a bool, that doubled is a whole number.
const halfSecond = (value) => typeof value === 'number' && Number.isFinite(2 * value) && Math.round(2 * value) === 2 * value;
// What shipped, worked out a third way, without counting the seconds: a request is answered at the latest of each earlier
// arrival, its own among them, with the answers of every request from that one on, done one after another.
const shippedApart = (arrivals, service) => arrivals.map((_, place) => Math.max(...arrivals.slice(0, place + 1).map((arrive, from) => arrive + (place - from + 1) * service)));
// Each is asked only once those before it hold: what shipped without counting the seconds, and the rule on the
// quarter-second clock once what shipped ends inside the canvas.
const conditionsOf = (input) => {
  const shipped = () => shippedApart(input.arrivals, input.service);
  const late = () => shipped().map((moment, place) => moment - input.arrivals[place] > input.patience);
  const first = () => late().indexOf(true);
  const rule = () => stepped(input.arrivals, input.service, input.patience);
  const later = () => rule().filter((moment, place) => place > first() && moment !== null);
  const w = () => workedOut(input);
  return [
    ['the input is service, patience and arrivals', () => holdsJust(input, ['service', 'patience', 'arrivals'])],
    ['twelve arrivals, as the title counts twelve requests', () => Array.isArray(input.arrivals) && input.arrivals.length === 12],
    ['every number a multiple of half a second, which one decimal writes exactly', () => [input.service, input.patience, ...input.arrivals].every(halfSecond)],
    ['a service time and a patience more than nothing', () => input.service > 0 && input.patience > 0],
    ['request 1 at the start of the clock', () => input.arrivals[0] === 0],
    ['each request later than the one before', () => input.arrivals.every((arrive, place) => place === 0 || arrive > input.arrivals[place - 1])],
    ['as shipped one answer at least after its caller left', () => first() >= 0],
    ['as shipped every answer from the first that came too late on too late', () => late().slice(first()).every(Boolean)],
    ['as shipped two answers at least in time', () => first() >= 2],
    ['as shipped two answers at least too late', () => 12 - first() >= 2],
    ['the ring on the late answers, 6 px outside them and 1.5 px wide, ends inside the canvas', () => xAt(Math.max(...shipped())) + 6 + 0.75 <= 900],
    ['the words answered after the caller left start a character clear of the words answered in time, and end inside the canvas', () => {
      const from = xAt(shipped()[first()] - input.service);
      return from >= 70 + widthOf('answered in time') + widthOf('x') && from + widthOf('answered after the caller left') <= 900;
    }],
    ['two to six answers kept after the first refusal, whose rings close before the rings leave', () => later().length >= 2 && 0.2 + 0.5 * (later().length - 1) + 0.4 <= 3.4],
    ['two requests at least refused, as the caption counts the callers told', () => rule().filter((moment) => moment === null).length >= 2],
    ['two different answers at least in the practice', () => new Set(w().hints).size >= 2],
    ['the refused list and its ring inside the outline of the seconds the replica is free', () => {
      const words = `${REFUSED_WORDS}${w().refusedPlaces.map((place) => place + 1).join(', ')}`;
      return xAt(w().busyRule) + 14 + widthOf(words) + 4 + 6 + 0.75 <= xAt(w().busyShipped) - 1 - 0.75;
    }],
  ];
};
const drawable = (input) => conditionsOf(input).every(([, holds]) => holds());

// ------------------------------------------------ the drawing, written here again from the published steps

const ramp01 = (t, from, duration) => {
  const p = Math.max(0, Math.min(1, (t - from) / duration));
  return p > 1 - 1e-9 ? 1 : (p < 1e-9 ? 0 : p);
};
const easeOf = (p) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
const clampOf = (value) => Math.max(0, Math.min(1, value));
const between = (from, to, p) => from + (to - from) * p;
const fallOf = (p) => 8 * (1 - easeOf(p));
// Where everything stands at a moment, from the published steps alone: the clock draws out in 0.6 s and the arrivals
// come in 2.0 s from 0.5 s, each tick dropping in over 0.35 s as the hand reaches it; what shipped runs its clock in
// 3.8 s from 0.5 s while the first late caller waits, the dashed line falling over 0.3 s once its patience runs out;
// the ring on the late answers closes in 0.4 s from 0.3 s and leaves at 3.4 s; at the door a box walks the arrivals in
// 3.6 s from 0.5 s, moving for the first 0.4 of each turn, and each verdict takes 0.5 s from the box's arrival; the rings
// on the answers kept after the first refusal close 0.5 s apart from 0.2 s, in 0.4 s, and leave at 3.4 s; the outline of
// the seconds the replica is free grows in 0.9 s from 0.9 s, the list is ringed in 0.4 s from 1.9 s, and both leave at
// 3.3 s; and the practice's answers grow group by group, 1.1 s apart from 1.0 s, each in 0.4 s, held 0.85 s and gone in
// 0.2 s. Every text drops or rises 8 px into place as it fades in over 0.5 s.
const pacedOf = (replay, moment) => {
  const starts = [];
  let clock = 0;
  for (const kind of KINDS) { starts.push(clock); clock += SECONDS[kind]; }
  const t = Math.max(0, Math.min(moment, clock));
  let index = starts.findIndex((start, place) => t < start + SECONDS[KINDS[place]]);
  if (index < 0) index = KINDS.length - 1;
  const local = t - starts[index];
  const kind = KINDS[index];
  const of = (step, from, duration) => {
    const at = KINDS.indexOf(step);
    return index > at ? 1 : (index === at ? ramp01(local, from, duration) : 0);
  };
  const w = workedOut(replay.data);
  const { arrivals, patience } = replay.data;
  const arrived = of('intro', 0.5, 2.0) * 12;
  const shippedClock = of('shipped', 0.5, 3.8) * w.busyShipped;
  const seen = of('rule', 0.5, 3.6) * 12;
  let hand = null;
  let caller = null;
  if (kind === 'intro') {
    const at = Math.min(Math.floor(arrived), 11);
    hand = { seconds: arrived >= 12 ? arrivals[11] : between(arrivals[at], at + 1 < 12 ? arrivals[at + 1] : arrivals[at], arrived - at), alpha: Math.min(ramp01(local, 0.2, 0.3), 1 - ramp01(local, 2.8, 0.5)) };
  }
  if (kind === 'shipped') {
    const fade = 1 - ramp01(local, 4.4, 0.5);
    hand = { seconds: shippedClock, alpha: Math.min(ramp01(local, 0.2, 0.3), fade) };
    const from = arrivals[w.first];
    const left = from + patience;
    caller = { number: w.first + 1, from, left, until: Math.min(Math.max(shippedClock, from), left), drop: ramp01(local, 0.5 + (3.8 * left) / w.busyShipped, 0.3), alpha: fade };
  }
  let door = null;
  if (kind === 'rule') {
    const at = Math.min(Math.floor(seen), 11);
    const move = at === 0 ? 1 : easeOf(clampOf((seen - at) / 0.4));
    door = { place: at, seconds: at === 0 ? arrivals[0] : between(arrivals[at - 1], arrivals[at], move), alpha: Math.min(ramp01(local, 0.3, 0.2), 1 - ramp01(local, 4.3, 0.4)) };
  }
  const hintValues = [...new Set(w.hints)].sort((a, b) => b - a);
  return {
    t, index, kind, caption: captionsFor(replay.data)[index], finished: t >= clock, w,
    arrived, shippedClock, seen, hand, caller, door,
    axis: of('intro', 0, 0.6),
    drops: arrivals.map((arrive, place) => of('intro', 0.5 + (2.0 * place) / 12, 0.35)),
    lateRing: kind === 'wasted' ? { close: ramp01(local, 0.3, 0.4), gone: ramp01(local, 3.4, 0.5) } : null,
    verdicts: arrivals.map((arrive, place) => of('rule', 0.5 + (3.6 * (place + 0.4)) / 12, 0.5)),
    keptRings: kind === 'kept' ? w.later.map((place, ring) => ({ place, close: ramp01(local, 0.2 + 0.5 * ring, 0.4), gone: ramp01(local, 3.4, 0.5) })) : [],
    freed: kind === 'free' ? { grow: ramp01(local, 0.9, 0.9), ring: ramp01(local, 1.9, 0.4), gone: ramp01(local, 3.3, 0.5) } : null,
    comeBack: kind === 'practice' ? hintValues.map((hint, group) => ({ hint, grow: ramp01(local, 1.0 + 1.1 * group, 0.4), gone: ramp01(local, 1.0 + 1.1 * group + 0.85, 0.2) })) : null,
    wasted: of('wasted', 0.5, 0.5), freeLabel: of('free', 0.5, 0.5), shippedLine: of('wasted', 1.6, 0.5), ruleLine: of('kept', 1.2, 0.5), practiceLine: of('practice', 0.6, 0.5),
  };
};
const SCENE_KEYS = ['arrived', 'axis', 'beat', 'beatIndex', 'caller', 'caption', 'comeBack', 'door', 'drops', 'finished', 'freeLabel', 'freed', 'hand', 'keptRings', 'lateRing', 'patience',
  'practice', 'practiceLine', 'requests', 'rule', 'ruleLine', 'seen', 'service', 'shipped', 'shippedClock', 'shippedLine', 't', 'verdicts', 'wasted'];
const microAll = (value) => (typeof value === 'number' ? micro(value) : (Array.isArray(value) ? value.map(microAll)
  : (value && typeof value === 'object' ? Object.fromEntries(Object.entries(value).map(([name, one]) => [name, microAll(one)])) : value)));
// The scene the model gives at a moment is where the published steps put everything.
const sceneHolds = (replay, moment) => {
  const paced = pacedOf(replay, moment);
  const now = replay.at(moment);
  const where = `${replay.label} at ${moment.toFixed(2)}`;
  const worked = traceOfWorked(replay.data, paced.w);
  assert.deepEqual(Object.keys(now).sort(), SCENE_KEYS, where);
  assert.deepEqual([now.beatIndex, now.beat, now.caption, now.finished, micro(now.t)], [paced.index, paced.kind, paced.caption, paced.finished, micro(paced.t)], where);
  assert.deepEqual([now.requests, now.service, now.patience, now.shipped, now.rule, now.practice],
    [worked.requests, worked.service, worked.patience, worked.shipped, worked.rule, worked.practice], where);
  assert.deepEqual(microAll([now.arrived, now.shippedClock, now.seen, now.axis, now.wasted, now.freeLabel, now.shippedLine, now.ruleLine, now.practiceLine]),
    microAll([paced.arrived, paced.shippedClock, paced.seen, paced.axis, paced.wasted, paced.freeLabel, paced.shippedLine, paced.ruleLine, paced.practiceLine]), `${where}: how far each part has come`);
  assert.deepEqual(microAll([now.drops, now.verdicts]), microAll([paced.drops, paced.verdicts]), `${where}: every tick and every verdict as far as the published steps put it`);
  assert.deepEqual(microAll([now.hand, now.caller, now.lateRing, now.door, now.keptRings, now.freed, now.comeBack]),
    microAll([paced.hand, paced.caller, paced.lateRing, paced.door, paced.keptRings, paced.freed, paced.comeBack]), `${where}: the hand, the caller, the door, the rings, the outline and the hints`);
  return paced;
};
// Every text the figure writes at a moment: [text, x, y, colour, alpha, align, size].
const textsAt = (replay, paced) => {
  const { w } = paced;
  const { service, arrivals } = replay.data;
  const out = [];
  const add = (text, x, y, color, alpha = 1, size = 10.5, align = 'left') => { if (alpha > 0) out.push([text, x, y, color, alpha, align, size]); };
  add(TITLE, 28, 30, INK_COLOR, 1, 13);
  add('arrivals', 28, 58, DIM_COLOR);
  add('as shipped', 28, 110, RED_COLOR, 1, 12);
  add('with the rule', 28, 206, GREEN_COLOR, 1, 12);
  if (paced.axis > 0) {
    const reach = 70 + (xAt(w.busyShipped) - 70) * easeOf(paced.axis);
    for (let seconds = 0; seconds <= w.busyShipped && xAt(seconds) <= reach + 1e-9; seconds += 2) add(String(seconds), xAt(seconds), CLOCK_Y + 16, DIM_COLOR, 1, 10.5, 'center');
    if (xAt(w.busyShipped / 2) <= reach + 1e-9) add('seconds', xAt(w.busyShipped / 2), CLOCK_Y + 32, INK_COLOR, 1, 10.5, 'center');
  }
  arrivals.forEach((arrive, place) => add(String(place + 1), xAt(arrive), ARRIVALS_Y - fallOf(paced.drops[place]) - 6, DIM_COLOR, clampOf(paced.arrived - place), 9, 'center'));
  // A block's number, once its answer has grown to its end.
  const number = (top, place, from, to, until) => { if (Math.min(to, until) >= to && to > from) add(String(place + 1), xAt((from + to) / 2), top + 25, INK_COLOR, 1, 10.5, 'center'); };
  w.shipped.forEach((moment, place) => number(SHIPPED_TOP, place, moment - service, moment, paced.shippedClock));
  add('answered in time', xAt(0), SHIPPED_TOP + LANE_TALL + 16 - fallOf(paced.wasted), GREEN_COLOR, paced.wasted);
  add('answered after the caller left', xAt(w.shipped[w.first] - service), SHIPPED_TOP + LANE_TALL + 16 - fallOf(paced.wasted), RED_COLOR, paced.wasted);
  const turned = [];
  const flights = [];
  w.rule.forEach((moment, place) => {
    const verdict = paced.verdicts[place];
    if (verdict <= 0) return;
    if (moment === null) { if (verdict >= 1) turned.push(place + 1); else flights.push([place, verdict]); }
    else number(RULE_TOP, place, moment - service, moment, verdict >= 1 ? Infinity : moment - service + service * easeOf(verdict));
  });
  const listFrom = xAt(w.busyRule) + 14;
  add(`${REFUSED_WORDS}${turned.join(', ')}`, listFrom, RULE_TOP + 16, RED_COLOR, turned.length > 0 ? 1 : (flights.length > 0 ? easeOf(flights[0][1]) : 0));
  const numbers = w.refusedPlaces.map((place) => place + 1);
  for (const [place, p] of flights) {
    const k = numbers.indexOf(place + 1);
    const toX = listFrom + widthOf(`${REFUSED_WORDS}${numbers.slice(0, k).map((one) => `${one}, `).join('')}`);
    const fromX = xAt(arrivals[place]) - widthOf(String(place + 1)) / 2;
    add(String(place + 1), between(fromX, toX, easeOf(p)), between(ARRIVALS_Y - 6, RULE_TOP + 16, easeOf(p)), RED_COLOR, Math.min(1, 4 * p));
  }
  add(`free from ${w.busyRule.toFixed(1)} on`, listFrom, RULE_TOP + 34 + fallOf(paced.freeLabel), GREEN_COLOR, paced.freeLabel);
  const lines = linesUnder(replay.data, w);
  add(lines[0], 28, 356 + fallOf(paced.shippedLine), RED_COLOR, paced.shippedLine);
  add(lines[1], 28, 374 + fallOf(paced.ruleLine), GREEN_COLOR, paced.ruleLine);
  add(lines[2], 28, 392 + fallOf(paced.ruleLine), INK_COLOR, paced.ruleLine);
  add(lines[3], 28, 410 + fallOf(paced.practiceLine), AMBER_COLOR, paced.practiceLine);
  if (paced.comeBack) {
    w.refusedPlaces.forEach((place, k) => {
      const hint = w.hints[k];
      const group = paced.comeBack.find((item) => item.hint === hint);
      if (group.grow <= 0 || group.gone >= 1) return;
      add(`${hint.toFixed(1)} s`, xAt(arrivals[place] + hint * easeOf(group.grow)), WAITS_Y + 13, AMBER_COLOR, 1 - group.gone, 10, 'center');
    });
  }
  add('answered while the caller waits', 54, 464, DIM_COLOR);
  add('answered after the caller left', 324, 464, DIM_COLOR);
  return out;
};
// Every rectangle the figure fills at a moment, in the order it fills them: [x, y, w, h, colour, alpha]. The clock's line
// and its ticks as it draws out; each arrival's tick as it drops in; each answer a block as far as it has grown, in red
// when its caller had left and in green when not; each practice answer's end, a tick 8 px tall; and the key's swatches.
const rectsAt = (replay, paced) => {
  const { w } = paced;
  const { service, arrivals } = replay.data;
  const out = [[0, 0, W, H, BG_COLOR, 1]];
  if (paced.axis > 0) {
    const reach = 70 + (xAt(w.busyShipped) - 70) * easeOf(paced.axis);
    out.push([70, CLOCK_Y, reach - 70, 1, GRID_COLOR, 1]);
    for (let seconds = 0; seconds <= w.busyShipped && xAt(seconds) <= reach + 1e-9; seconds += 2) out.push([xAt(seconds), CLOCK_Y, 1, 4, GRID_COLOR, 1]);
  }
  arrivals.forEach((arrive, place) => {
    const shown = clampOf(paced.arrived - place);
    if (shown > 0) out.push([xAt(arrive), ARRIVALS_Y - fallOf(paced.drops[place]) - 2, 1, 10, INK_COLOR, shown]);
  });
  const block = (top, from, to, until, late) => {
    const end = Math.min(to, until);
    if (end > from) out.push([xAt(from) + 1, top, xAt(end) - xAt(from) - 2, LANE_TALL, late ? FILLS.late : FILLS.inTime, 1]);
  };
  w.shipped.forEach((moment, place) => block(SHIPPED_TOP, moment - service, moment, paced.shippedClock, w.late[place]));
  w.rule.forEach((moment, place) => {
    const verdict = paced.verdicts[place];
    if (verdict > 0 && moment !== null) block(RULE_TOP, moment - service, moment, verdict >= 1 ? Infinity : moment - service + service * easeOf(verdict), false);
  });
  if (paced.comeBack) {
    w.refusedPlaces.forEach((place, k) => {
      const hint = w.hints[k];
      const group = paced.comeBack.find((item) => item.hint === hint);
      if (group.grow <= 0 || group.gone >= 1) return;
      out.push([xAt(arrivals[place] + hint * easeOf(group.grow)), WAITS_Y - 4, 1, 8, AMBER_COLOR, 1 - group.gone]);
    });
  }
  out.push([28, 453, 18, 12, FILLS.inTime, 1], [298, 453, 18, 12, FILLS.late, 1]);
  return out;
};
// Every line and outline the figure strokes at a moment, as the box it spans: [left, top, right, bottom, colour, alpha].
// The first late caller's patience along the row of the waits and the dashed line falling where it left, to the foot of
// the lane of what shipped; the ring on the late answers, from 3 px above the lane to 3 px below it, 6 px out as it
// starts; the box at the door, 16 px wide and 29 px tall, from 17 px above the arrivals; the rings on the answers kept;
// the outline of the seconds the replica is free, from 1 px after the rule's last answer, and the ring on the refused
// list, from 4 px before it and 4 px above its lane's text, 17 px tall; each practice answer along the row of the waits;
// and the hand, from 12 px under the arrivals to 2 px above the clock.
const pathsAt = (replay, paced) => {
  const { w } = paced;
  const { service, arrivals } = replay.data;
  const out = [];
  const ring = ([x, y, wide, high], color, close, gone) => {
    if (close <= 0 || gone >= 1) return;
    const away = 6 * (1 - easeOf(close));
    out.push([x - away, y - away, (x - away) + (wide + 2 * away), (y - away) + (high + 2 * away), color, 1 - gone]);
  };
  const caller = paced.caller;
  if (caller && caller.alpha > 0) {
    if (caller.until > caller.from) out.push([xAt(caller.from), WAITS_Y, xAt(caller.until), WAITS_Y, RED_COLOR, caller.alpha]);
    if (caller.drop > 0) out.push([xAt(caller.left), WAITS_Y, xAt(caller.left), WAITS_Y + (SHIPPED_TOP + LANE_TALL - WAITS_Y) * easeOf(caller.drop), RED_COLOR, caller.alpha]);
  }
  if (paced.lateRing) {
    const from = xAt(w.shipped[w.first] - service);
    ring([from, SHIPPED_TOP - 3, xAt(w.busyShipped) - from, LANE_TALL + 6], RED_COLOR, paced.lateRing.close, paced.lateRing.gone);
  }
  if (paced.door && paced.door.alpha > 0) out.push([xAt(paced.door.seconds) - 8, ARRIVALS_Y - 17, (xAt(paced.door.seconds) - 8) + 16, (ARRIVALS_Y - 17) + 29, INK_COLOR, paced.door.alpha]);
  for (const kept of paced.keptRings) {
    const moment = w.rule[kept.place];
    ring([xAt(moment - service), RULE_TOP - 3, xAt(moment) - xAt(moment - service), LANE_TALL + 6], GREEN_COLOR, kept.close, kept.gone);
  }
  if (paced.freed) {
    const from = xAt(w.busyRule) + 1;
    if (paced.freed.grow > 0 && paced.freed.gone < 1) out.push([from, RULE_TOP, from + (xAt(w.busyShipped) - 1 - from) * easeOf(paced.freed.grow), RULE_TOP + LANE_TALL, GREEN_COLOR, 1 - paced.freed.gone]);
    const words = `${REFUSED_WORDS}${w.refusedPlaces.map((place) => place + 1).join(', ')}`;
    ring([xAt(w.busyRule) + 14 - 4, RULE_TOP + 4, widthOf(words) + 8, 17], RED_COLOR, paced.freed.ring, paced.freed.gone);
  }
  if (paced.comeBack) {
    w.refusedPlaces.forEach((place, k) => {
      const hint = w.hints[k];
      const group = paced.comeBack.find((item) => item.hint === hint);
      if (group.grow <= 0 || group.gone >= 1) return;
      out.push([xAt(arrivals[place]), WAITS_Y, xAt(arrivals[place] + hint * easeOf(group.grow)), WAITS_Y, AMBER_COLOR, 1 - group.gone]);
    });
  }
  if (paced.hand && paced.hand.alpha > 0) out.push([xAt(paced.hand.seconds), ARRIVALS_Y + 12, xAt(paced.hand.seconds), CLOCK_Y - 2, DIM_COLOR, paced.hand.alpha]);
  return out;
};

const fontSize = (font) => Number(/([0-9.]+)px/.exec(font)[1]);
// A text's box as the audits measure it: 0.6 em a character, from 0.78 of its size above the baseline to 0.22 below;
// a text aligned in the middle stands half its width either side of its x.
const drawnBox = (item) => {
  const across = item.text.length * 0.6 * fontSize(item.font);
  const left = item.align === 'center' ? item.x - across / 2 : item.x;
  return { text: item.text, left, right: left + across, top: item.y - 0.78 * fontSize(item.font), bottom: item.y + 0.22 * fontSize(item.font) };
};
const clear = (a, b) => a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top;
const inside = (a, b) => a.left >= b.left && a.right <= b.right && a.top >= b.top && a.bottom <= b.bottom;
const onCanvas = (box) => box.left >= 0 && box.right <= W && box.top >= 0 && box.bottom <= H;
// At the moments given, every text keeps on the canvas, and no two texts touch; a text stands inside at most one block
// or swatch, its own, and keeps clear of every other one. That holds where the figure rests, at the end of each step.
const keepsApart = (replay, what, moments) => {
  for (const moment of moments) {
    const drawn = drawnFor(replay, moment);
    const boxes = drawn.texts.filter((item) => item.alpha > 0).map(drawnBox);
    const solids = drawn.rects.slice(1).filter((rect) => rect.alpha > 0).map((rect) => ({ left: rect.x, right: rect.x + rect.w, top: rect.y, bottom: rect.y + rect.h }));
    for (const box of boxes) if (!onCanvas(box)) assert.fail(`${what} at ${moment.toFixed(2)}: "${box.text}" on the canvas`);
    boxes.forEach((one, index) => boxes.slice(index + 1).forEach((other) => { if (!clear(one, other)) assert.fail(`${what} at ${moment.toFixed(2)}: "${one.text}" and "${other.text}" touch`); }));
    for (const box of boxes) {
      const holders = solids.filter((solid) => inside(box, solid) && solid.bottom - solid.top > 1);
      assert.ok(holders.length <= 1, `${what} at ${moment.toFixed(2)}: "${box.text}" stands inside one rectangle at most`);
      for (const solid of solids) if (!holders.includes(solid) && !clear(box, solid)) assert.fail(`${what} at ${moment.toFixed(2)}: "${box.text}" keeps clear of the rectangle at ${micro(solid.left)}, ${micro(solid.top)}`);
    }
  }
};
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
const byTexts = (a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] - b[1] || a[2] - b[2]);
// What drawScene wrote at a moment is what textsAt works out: each text, where it stands, in its colour, as solid,
// aligned and sized as the lesson writes it.
const textsHold = (replay, moment, paced) => {
  const drawn = drawnFor(replay, moment);
  const got = drawn.texts.filter((item) => item.alpha > 0).map((item) => [item.text, micro(item.x), micro(item.y), item.color, micro(item.alpha), item.align, fontSize(item.font)]).sort(byTexts);
  const want = textsAt(replay, paced).map(([text, x, y, color, alpha, align, size]) => [text, micro(x), micro(y), color, micro(alpha), align, size]).sort(byTexts);
  assert.deepEqual(got, want, `${replay.label} at ${moment.toFixed(2)}: the texts`);
};
const shapesHold = (replay, moment, paced) => {
  const drawn = drawnFor(replay, moment);
  const got = drawn.rects.filter((rect) => rect.alpha > 0).map((rect) => [micro(rect.x), micro(rect.y), micro(rect.w), micro(rect.h), rect.color, micro(rect.alpha)]);
  const want = rectsAt(replay, paced).filter((rect) => rect[5] > 0).map(([x, y, wide, high, color, alpha]) => [micro(x), micro(y), micro(wide), micro(high), color, micro(alpha)]);
  assert.deepEqual(got, want, `${replay.label} at ${moment.toFixed(2)}: the rectangles`);
  const lines = drawn.paths.filter((path) => path.alpha > 0).map((path) => [...path.box.map(micro), path.color, micro(path.alpha)]);
  assert.deepEqual(lines, pathsAt(replay, paced).map(([left, top, right, bottom, color, alpha]) => [micro(left), micro(top), micro(right), micro(bottom), color, micro(alpha)]),
    `${replay.label} at ${moment.toFixed(2)}: the lines and outlines`);
};

const PUBLISHED = [
  "12 requests arrive, one every 0.5 seconds. The replica needs 2.0 seconds for each, and a caller waits 5.0.",
  "As shipped every request waits its turn. The first 3 are answered in time. Request 4 is answered at 8.0, and its caller left at 6.5.",
  "From then on every answer comes too late: 9 answers, 18.0 seconds of work for nobody, and the replica is busy until 24.0.",
  "The rule looks at the line when a request arrives. Request 4 would be answered 6.5 seconds after it came, so it is refused at the door.",
  "Requests 7 and 11 arrive when the wait has come down, and are answered in time: 5 of 12 in all, and no answer comes too late.",
  "The replica is free at 10.0, 14.0 seconds sooner, and 7 callers were told at once.",
  "Practice variation: tell a refused caller when to come back. The answers are 1.5, 1.0 and 0.5 seconds, where the file that shipped said 1.0 every time.",
];
const PUBLISHED_TEXTS = [
  ["one replica, twelve requests: every answer on one clock",28,30,"#e9edf6"],
  ["arrivals",28,58,"#9aa5bd"],
  ["as shipped",28,110,"#e2606c"],
  ["with the rule",28,206,"#62d98a"],
  ["0",70,316,"#9aa5bd"],
  ["2",136,316,"#9aa5bd"],
  ["4",202,316,"#9aa5bd"],
  ["6",268,316,"#9aa5bd"],
  ["8",334,316,"#9aa5bd"],
  ["10",400,316,"#9aa5bd"],
  ["12",466,316,"#9aa5bd"],
  ["14",532,316,"#9aa5bd"],
  ["16",598,316,"#9aa5bd"],
  ["18",664,316,"#9aa5bd"],
  ["20",730,316,"#9aa5bd"],
  ["22",796,316,"#9aa5bd"],
  ["24",862,316,"#9aa5bd"],
  ["seconds",466,332,"#e9edf6"],
  ["1",70,72,"#9aa5bd"],
  ["2",86.5,72,"#9aa5bd"],
  ["3",103,72,"#9aa5bd"],
  ["4",119.5,72,"#9aa5bd"],
  ["5",136,72,"#9aa5bd"],
  ["6",152.5,72,"#9aa5bd"],
  ["7",169,72,"#9aa5bd"],
  ["8",185.5,72,"#9aa5bd"],
  ["9",202,72,"#9aa5bd"],
  ["10",218.5,72,"#9aa5bd"],
  ["11",235,72,"#9aa5bd"],
  ["12",251.5,72,"#9aa5bd"],
  ["1",103,143,"#e9edf6"],
  ["2",169,143,"#e9edf6"],
  ["3",235,143,"#e9edf6"],
  ["4",301,143,"#e9edf6"],
  ["5",367,143,"#e9edf6"],
  ["6",433,143,"#e9edf6"],
  ["7",499,143,"#e9edf6"],
  ["8",565,143,"#e9edf6"],
  ["9",631,143,"#e9edf6"],
  ["10",697,143,"#e9edf6"],
  ["11",763,143,"#e9edf6"],
  ["12",829,143,"#e9edf6"],
  ["answered in time",70,174,"#62d98a"],
  ["answered after the caller left",268,174,"#e2606c"],
  ["1",103,239,"#e9edf6"],
  ["2",169,239,"#e9edf6"],
  ["3",235,239,"#e9edf6"],
  ["7",301,239,"#e9edf6"],
  ["11",367,239,"#e9edf6"],
  ["refused at the door: 4, 5, 6, 8, 9, 10, 12",414,230,"#e2606c"],
  ["free from 10.0 on",414,248,"#62d98a"],
  ["as shipped: 3 of 12 answered in time, 9 after the caller left, busy until 24.0",28,356,"#e2606c"],
  ["with the rule: 5 of 12 answered in time, 7 refused at the door, busy until 10.0",28,374,"#62d98a"],
  ["refused when more than 3.0 seconds of work stand before a request: 5.0 of patience, less 2.0 for its answer",28,392,"#e9edf6"],
  ["practice: of the 7 refused, 3 would come back too early after one second, and 2 later than they had to",28,410,"#f0b94b"],
  ["answered while the caller waits",54,464,"#9aa5bd"],
  ["answered after the caller left",324,464,"#9aa5bd"],
];
const PUBLISHED_DIGEST = '5b2af026200e1b8aa073660f55f925be1918a564f6bec501a6ee950ee147db24';
const FURTHER_CAPTIONS = [
  [
    "12 requests arrive, one every 0.5 seconds. The replica needs 1.5 seconds for each, and a caller waits 4.0.",
    "As shipped every request waits its turn. The first 3 are answered in time. Request 4 is answered at 6.0, and its caller left at 5.5.",
    "From then on every answer comes too late: 9 answers, 13.5 seconds of work for nobody, and the replica is busy until 18.0.",
    "The rule looks at the line when a request arrives. Request 4 would be answered 4.5 seconds after it came, so it is refused at the door.",
    "Requests 5, 8 and 11 arrive when the wait has come down, and are answered in time: 6 of 12 in all, and no answer comes too late.",
    "The replica is free at 9.0, 9.0 seconds sooner, and 6 callers were told at once.",
    "Practice variation: tell a refused caller when to come back. The answers are 1.0 and 0.5 seconds, where the file that shipped said 1.0 every time.",
  ],
  [
    "12 requests arrive within 11.0 seconds. The replica needs 2.0 seconds for each, and a caller waits 6.0.",
    "As shipped every request waits its turn. The first 4 are answered in time. Request 5 is answered at 10.0, and its caller left at 9.0.",
    "From then on every answer comes too late: 8 answers, 16.0 seconds of work for nobody, and the replica is busy until 24.0.",
    "The rule looks at the line when a request arrives. Request 5 would be answered 7.0 seconds after it came, so it is refused at the door.",
    "Requests 7, 10, 11 and 12 arrive when the wait has come down, and are answered in time: 8 of 12 in all, and no answer comes too late.",
    "The replica is free at 16.0, 8.0 seconds sooner, and 4 callers were told at once.",
    "Practice variation: tell a refused caller when to come back. The answers are 1.5, 1.0 and 0.5 seconds, where the file that shipped said 1.0 every time.",
  ],
];
test('the further inputs replay what the Python solution traces, worked out again apart from the model', () => {
  assert.equal(ALTERNATES.length, 2);
  traceHolds(lessonReplay.trace, data, "the lesson's requests");
  for (const replay of further()) {
    assert.deepEqual(Object.keys(replay.data), INPUT, replay.label);
    assert.deepEqual(replay.trace, replay.stored, `${replay.label}: the trace is the one the Python suite derives`);
    traceHolds(replay.trace, replay.data, replay.label);
  }
  assert.deepEqual(ALTERNATES, [{ service: 1.5, patience: 4, arrivals: [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5, 5.5] },
    { service: 2, patience: 6, arrivals: [0, 1, 2, 2.5, 3, 3.5, 4, 4.5, 5, 7, 9, 11] }]);
  // For each, the answers as shipped and with the rule, the requests refused and those kept after the first refusal, the
  // moments the replica is free, and the practice: the lesson's, the faster replica's and the burst's.
  assert.deepEqual([lessonReplay, ...further()].map(({ trace: built }) => {
    const first = built.requests.findIndex((request) => request.late);
    return [built.requests.map((request) => request.shipped), built.requests.map((request) => request.rule), built.requests.flatMap((request, place) => (request.rule === null ? [place + 1] : [])),
      built.requests.flatMap((request, place) => (place > first && request.rule !== null ? [place + 1] : [])), built.shipped.busyUntil, built.rule.busyUntil, built.practice];
  }), [
    [[2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24], [2, 4, 6, null, null, null, 8, null, null, null, 10, null], [4, 5, 6, 8, 9, 10, 12], [7, 11], 24, 10,
      { hints: [1.5, 1, 0.5, 1.5, 1, 0.5, 1.5], early: 3, late: 2 }],
    [[1.5, 3, 4.5, 6, 7.5, 9, 10.5, 12, 13.5, 15, 16.5, 18], [1.5, 3, 4.5, null, 6, null, null, 7.5, null, null, 9, null], [4, 6, 7, 9, 10, 12], [5, 8, 11], 18, 9,
      { hints: [0.5, 1, 0.5, 1, 0.5, 1], early: 0, late: 3 }],
    [[2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24], [2, 4, 6, 8, null, null, 10, null, null, 12, 14, 16], [5, 6, 8, 9], [7, 10, 11, 12], 24, 16,
      { hints: [1, 0.5, 1.5, 1], early: 1, late: 1 }],
  ]);
  // The last three of the burst, one every two seconds, as fast as the replica answers: as shipped each waits 13 seconds
  // behind the backlog, and with the rule 5.
  assert.deepEqual(further()[1].trace.requests.slice(-3).map((request) => [request.shipped - request.arrive, request.rule - request.arrive]), [[13, 5], [13, 5], [13, 5]]);
});

test("the further inputs leave the lesson's own figure exactly as published", () => {
  assert.deepEqual(lessonReplay.timeline.beats.map((beat) => beat.caption), PUBLISHED);
  assert.equal(digestOf(lessonReplay), PUBLISHED_DIGEST, "every frame of the lesson's own figure, every 0.1 s");
  const end = drawnFor(lessonReplay, lessonReplay.timeline.duration);
  assert.deepEqual(end.texts.map((item) => [item.text, Math.round(item.x * 100) / 100, item.y, item.color]), PUBLISHED_TEXTS);
});

test("each further input is other requests than the lesson's, and its captions' claims hold", () => {
  const all = [lessonReplay, ...further()];
  for (const replay of all) claimsHold(replay.data, replay.label);
  // The patience, how many are refused, when the replica is free with the rule, and how many answers it keeps after the
  // first refusal: no two inputs share one.
  const features = all.map(({ trace: built }) => {
    const first = built.requests.findIndex((request) => request.late);
    return [built.patience, built.rule.refused, built.rule.busyUntil, built.requests.filter((request, place) => place > first && request.rule !== null).length];
  });
  for (let one = 0; one < all.length; one += 1) {
    for (let other = one + 1; other < all.length; other += 1) {
      features[one].forEach((value, which) => assert.notEqual(value, features[other][which], `each further input is other requests than the lesson's: ${all[one].label}, ${all[other].label}, ${which}`));
    }
  }
});

test('each further input states what was found in its captions, at a reading pace, and keeps the published steps and their lengths', () => {
  assert.deepEqual(further().map((replay) => replay.timeline.beats.map((beat) => beat.caption)), FURTHER_CAPTIONS);
  for (const replay of [lessonReplay, ...further()]) {
    assert.deepEqual(replay.timeline.beats.map((beat) => beat.caption), captionsFor(replay.data), `${replay.label}: the captions, written from both runs`);
    assert.deepEqual(replay.timeline.beats.map((beat) => [beat.kind, beat.duration]), KINDS.map((kind) => [kind, SECONDS[kind]]), replay.label);
    assert.deepEqual(replay.timeline.markers, lessonReplay.timeline.markers, replay.label);
    for (const beat of replay.timeline.beats) {
      assert.ok(beat.caption.length / beat.duration <= 60, `${replay.label}, ${beat.kind}: ${(beat.caption.length / beat.duration).toFixed(1)} characters a second`);
      assert.ok(!/[\u2014\u2013]/.test(beat.caption), `${replay.label}, ${beat.kind}: no dashes`);
    }
  }
});

test("each further input moves at the lesson's pace: the clock, every tick, answer, verdict, ring, outline and hint as far at every moment as the published steps put it", () => {
  for (const replay of [lessonReplay, ...further()]) {
    for (let t = 0; t <= replay.timeline.duration + 1e-9; t += 0.05) sceneHolds(replay, t);
    for (const moment of stepEnds(replay)) sceneHolds(replay, moment);
  }
});

test('each further input: each text is written where its part of the picture stands, as solid as that part, aligned and sized as the lesson writes it', () => {
  for (const replay of [lessonReplay, ...further()]) {
    // Every 0.1 s, and 0.02 s later, where a text that comes on over half a second is at 0.04 of its full alpha.
    for (let t = 0; t <= replay.timeline.duration + 1e-9; t += 0.1) for (const moment of [t, t + 0.02]) textsHold(replay, moment, pacedOf(replay, moment));
    for (const moment of stepEnds(replay)) textsHold(replay, moment, pacedOf(replay, moment));
  }
});

test('each further input: every block, tick, swatch, line, ring and outline is drawn where its part of the picture stands, and as solid', () => {
  for (const replay of [lessonReplay, ...further()]) {
    for (let t = 0; t <= replay.timeline.duration + 1e-9; t += 0.1) for (const moment of [t, t + 0.02]) shapesHold(replay, moment, pacedOf(replay, moment));
    for (const moment of stepEnds(replay)) shapesHold(replay, moment, pacedOf(replay, moment));
  }
});

test('each further input ends on the picture its requests give, and keeps every text on the canvas and apart where it rests', () => {
  for (const replay of [lessonReplay, ...further()]) {
    const end = replay.at(replay.timeline.duration);
    const w = workedOut(replay.data);
    const { service } = replay.data;
    assert.equal(end.finished, true, replay.label);
    assert.deepEqual([end.arrived, end.shippedClock, end.seen, end.axis, end.wasted, end.freeLabel, end.shippedLine, end.ruleLine, end.practiceLine], [12, w.busyShipped, 12, 1, 1, 1, 1, 1, 1], replay.label);
    const drawn = drawnFor(replay, replay.timeline.duration);
    // Each answer, read back: a block in each lane where the run answers, red as shipped when its caller had left, with
    // its number in the middle; and no block with the rule where it refused.
    const blocksIn = (top) => drawn.rects.filter((rect) => rect.y === top && rect.h === LANE_TALL).map((rect) => [micro((rect.x - 1 - 70) / 33), micro((rect.x + rect.w + 1 - 70) / 33), rect.color]);
    assert.deepEqual(blocksIn(SHIPPED_TOP), w.shipped.map((moment, place) => [micro(moment - service), micro(moment), w.late[place] ? FILLS.late : FILLS.inTime]), `${replay.label}: the answers as shipped`);
    assert.deepEqual(blocksIn(RULE_TOP), w.rule.flatMap((moment) => (moment === null ? [] : [[micro(moment - service), micro(moment), FILLS.inTime]])), `${replay.label}: the answers with the rule`);
    const numbersIn = (top) => drawn.texts.filter((item) => item.y === top + 25).map((item) => [item.text, micro(item.x)]);
    assert.deepEqual(numbersIn(SHIPPED_TOP), w.shipped.map((moment, place) => [String(place + 1), micro(xAt(moment - service / 2))]), `${replay.label}: the number of every answer as shipped`);
    assert.deepEqual(numbersIn(RULE_TOP), w.rule.flatMap((moment, place) => (moment === null ? [] : [[String(place + 1), micro(xAt(moment - service / 2))]])), `${replay.label}: the number of every answer with the rule`);
    // The arrivals' ticks and numbers where each request arrives.
    assert.deepEqual(drawn.rects.filter((rect) => rect.y === ARRIVALS_Y - 2 && rect.h === 10).map((rect) => micro((rect.x - 70) / 33)), replay.data.arrivals, `${replay.label}: a tick where each request arrives`);
    // The refused list where the rule's last answer ends, and the words under what shipped where its answers change.
    const texts = drawn.texts.map((item) => [item.text, micro(item.x)]);
    const numbers = w.refusedPlaces.map((place) => place + 1);
    for (const [text, x] of [[`${REFUSED_WORDS}${numbers.join(', ')}`, xAt(w.busyRule) + 14], [`free from ${w.busyRule.toFixed(1)} on`, xAt(w.busyRule) + 14], ['answered in time', 70],
      ['answered after the caller left', xAt(w.shipped[w.first] - service)], ...linesUnder(replay.data, w).map((line) => [line, 28])]) {
      assert.ok(texts.some(([one, at]) => one === text && at === micro(x)), `${replay.label}: "${text}" at ${micro(x)} in the finished picture`);
    }
    assert.deepEqual(drawn.paths, [], `${replay.label}: nothing that moved is left drawn once the figure rests`);
    keepsApart(replay, replay.label, [...stepEnds(replay), replay.timeline.duration]);
  }
});

// Inputs at the edges of the limits: the same list, under the same names, as the Python suite's. Each is the lesson's
// requests, the faster replica's or the burst's with changes, a path and a value each (GONE takes the name away), or a
// whole input.
// Each is drawn (key null), or refused at the first limit it breaks, with the reason below.
const GONE = '@gone@';
const LIMIT_CASES = [
  {"name": "no patience", "base": "lesson", "changes": [[["patience"], "@gone@"]], "key": "input"},
  {"name": "a key the figure does not know", "base": "lesson", "changes": [[["rate"], 2.0]], "key": "input"},
  {"name": "a list in place of the input", "base": null, "input": [2.0, 5.0, [0.0, 0.5, 1.0, 1.5, 2.0, 2.5, 3.0, 3.5, 4.0, 4.5, 5.0, 5.5]], "key": "input"},
  {"name": "nothing in place of the input", "base": null, "input": null, "key": "input"},
  {"name": "eleven arrivals", "base": "lesson", "changes": [[["arrivals"], [0.0, 0.5, 1.0, 1.5, 2.0, 2.5, 3.0, 3.5, 4.0, 4.5, 5.0]]], "key": "count"},
  {"name": "thirteen arrivals", "base": "lesson", "changes": [[["arrivals"], [0.0, 0.5, 1.0, 1.5, 2.0, 2.5, 3.0, 3.5, 4.0, 4.5, 5.0, 5.5, 6.0]]], "key": "count"},
  {"name": "the arrivals written as text", "base": "lesson", "changes": [[["arrivals"], "0.0, 0.5, 1.0"]], "key": "count"},
  {"name": "no list of arrivals", "base": "lesson", "changes": [[["arrivals"], null]], "key": "count"},
  {"name": "a service time of 1.75 seconds", "base": "lesson", "changes": [[["service"], 1.75]], "key": "half"},
  {"name": "a patience of 5.25 seconds", "base": "lesson", "changes": [[["patience"], 5.25]], "key": "half"},
  {"name": "request 5 at 2.25 seconds", "base": "lesson", "changes": [[["arrivals", 4], 2.25]], "key": "half"},
  {"name": "request 2 at a tenth of a second", "base": "lesson", "changes": [[["arrivals", 1], 0.1]], "key": "half"},
  {"name": "the service time written as text", "base": "lesson", "changes": [[["service"], "2.0"]], "key": "half"},
  {"name": "a patience that is true", "base": "lesson", "changes": [[["patience"], true]], "key": "half"},
  {"name": "request 12 at no time", "base": "lesson", "changes": [[["arrivals", 11], null]], "key": "half"},
  {"name": "a service time so large that doubled it is endless", "base": "lesson", "changes": [[["service"], 1e+308]], "key": "half"},
  {"name": "whole seconds written as whole numbers", "base": "lesson", "changes": [[["service"], 2], [["patience"], 5], [["arrivals", 0], 0], [["arrivals", 2], 1], [["arrivals", 4], 2]], "key": null},
  {"name": "no service time at all", "base": "lesson", "changes": [[["service"], 0]], "key": "positive"},
  {"name": "a patience below zero", "base": "lesson", "changes": [[["patience"], -5.0]], "key": "positive"},
  {"name": "request 1 at half a second, every request half a second later", "base": "lesson", "changes": [[["arrivals"], [0.5, 1.0, 1.5, 2.0, 2.5, 3.0, 3.5, 4.0, 4.5, 5.0, 5.5, 6.0]]], "key": "start"},
  {"name": "request 1 before the clock starts", "base": "lesson", "changes": [[["arrivals", 0], -0.5]], "key": "start"},
  {"name": "request 1 at minus zero, which is zero", "base": "lesson", "changes": [[["arrivals", 0], -0.0]], "key": null},
  {"name": "requests 5 and 6 at the same moment", "base": "lesson", "changes": [[["arrivals", 5], 2.0]], "key": "order"},
  {"name": "requests 4 and 5 the other way round", "base": "lesson", "changes": [[["arrivals", 3], 2.0], [["arrivals", 4], 1.5]], "key": "order"},
  {"name": "request 2 at the moment of request 1", "base": "lesson", "changes": [[["arrivals", 1], 0.0]], "key": "order"},
  {"name": "callers who wait 18.5 seconds, as long as the longest wait", "base": "lesson", "changes": [[["patience"], 18.5]], "key": "late"},
  {"name": "callers who wait 100 seconds", "base": "lesson", "changes": [[["patience"], 100.0]], "key": "late"},
  {"name": "request 12 long after the rest", "base": "lesson", "changes": [[["arrivals", 11], 30.0]], "key": "after"},
  {"name": "request 12 at 19.0, answered when its caller's patience runs out", "base": "lesson", "changes": [[["arrivals", 11], 19.0]], "key": "after"},
  {"name": "the burst with its last three after a lull", "base": "burst", "changes": [[["arrivals", 9], 14.0], [["arrivals", 10], 16.0], [["arrivals", 11], 18.0]], "key": "after"},
  {"name": "callers who wait 3.0 seconds", "base": "lesson", "changes": [[["patience"], 3.0]], "key": "intime"},
  {"name": "callers who wait less than one answer takes", "base": "lesson", "changes": [[["patience"], 1.5]], "key": "intime"},
  {"name": "a service time of half the largest number", "base": "lesson", "changes": [[["service"], 8.988465674311579e+307]], "key": "intime"},
  {"name": "callers who wait 18.0 seconds", "base": "lesson", "changes": [[["patience"], 18.0]], "key": "wasted"},
  {"name": "callers who wait 17.0 seconds, as long as request 11 does", "base": "lesson", "changes": [[["patience"], 17.0]], "key": "wasted"},
  {"name": "the lesson's requests after the first two and a half seconds later", "base": "lesson", "changes": [[["arrivals"], [0.0, 3.0, 3.5, 4.0, 4.5, 5.0, 5.5, 6.0, 6.5, 7.0, 7.5, 8.0]]], "key": "clock"},
  {"name": "the lesson's requests after the first two seconds later", "base": "lesson", "changes": [[["arrivals"], [0.0, 2.5, 3.0, 3.5, 4.0, 4.5, 5.0, 5.5, 6.0, 6.5, 7.0, 7.5]]], "key": null},
  {"name": "a service time of 2.5 seconds", "base": "lesson", "changes": [[["service"], 2.5]], "key": "clock"},
  {"name": "the faster replica for callers who wait 3.0 seconds", "base": "faster", "changes": [[["patience"], 3.0]], "key": "words"},
  {"name": "a first late answer that starts at 3.5", "base": null, "input": {"service": 1.5, "patience": 2.0, "arrivals": [0.0, 2.0, 2.5, 3.0, 3.5, 4.5, 5.5, 6.0, 6.5, 7.0, 7.5, 8.5]}, "key": null},
  {"name": "callers who wait 16.5 seconds", "base": "lesson", "changes": [[["patience"], 16.5]], "key": "words"},
  {"name": "a request every two seconds, then four close together from 18.0", "base": null, "input": {"service": 1.5, "patience": 2.0, "arrivals": [0.0, 2.0, 4.0, 6.0, 8.0, 10.0, 12.0, 14.0, 18.0, 18.5, 19.0, 19.5]}, "key": "words"},
  {"name": "a request every two seconds, then four close together from 17.5", "base": null, "input": {"service": 1.5, "patience": 2.0, "arrivals": [0.0, 2.0, 4.0, 6.0, 8.0, 10.0, 12.0, 14.0, 17.5, 18.0, 18.5, 19.0]}, "key": "kept"},
  {"name": "callers who wait 15.0 seconds", "base": "lesson", "changes": [[["patience"], 15.0]], "key": "kept"},
  {"name": "no answer kept after the first refusal", "base": null, "input": {"service": 1.5, "patience": 2.5, "arrivals": [0.0, 1.5, 3.0, 5.0, 7.0, 9.0, 9.5, 12.0, 14.0, 14.5, 15.0, 15.5]}, "key": "kept"},
  {"name": "seven answers kept after the first refusal", "base": null, "input": {"service": 2.0, "patience": 2.5, "arrivals": [0.0, 2.0, 4.0, 5.0, 6.0, 8.0, 10.0, 11.0, 13.0, 15.0, 17.0, 19.0]}, "key": "kept"},
  {"name": "six answers kept after the first refusal", "base": null, "input": {"service": 2.0, "patience": 2.5, "arrivals": [0.0, 2.0, 2.5, 3.5, 4.0, 5.0, 6.0, 7.0, 9.0, 11.0, 13.0, 15.0]}, "key": null},
  {"name": "two answers kept after the first refusal", "base": null, "input": {"service": 2.0, "patience": 2.5, "arrivals": [0.0, 2.0, 4.0, 6.0, 8.0, 8.5, 10.5, 11.0, 11.5, 12.5, 13.0, 13.5]}, "key": null},
  {"name": "one request refused", "base": null, "input": {"service": 2.0, "patience": 3.0, "arrivals": [0.0, 2.0, 4.0, 6.0, 7.0, 9.0, 10.0, 12.0, 14.0, 16.0, 18.0, 19.0]}, "key": "refused"},
  {"name": "two requests refused, with one answer for both", "base": null, "input": {"service": 2.0, "patience": 4.5, "arrivals": [0.0, 2.5, 4.0, 4.5, 5.5, 7.0, 8.5, 10.5, 13.0, 13.5, 16.0, 18.5]}, "key": "hints"},
  {"name": "two requests refused, with a list too long for the seconds saved", "base": null, "input": {"service": 2.0, "patience": 4.0, "arrivals": [0.0, 1.5, 3.0, 5.0, 7.0, 8.0, 8.5, 9.5, 11.5, 13.0, 14.0, 16.0]}, "key": "list"},
  {"name": "three requests refused, with a list too long for the seconds saved", "base": null, "input": {"service": 2.0, "patience": 3.5, "arrivals": [0.0, 2.0, 4.0, 6.5, 7.0, 8.0, 8.5, 11.0, 12.0, 14.0, 14.5, 16.5]}, "key": "list"},
  {"name": "every refused caller told to come back in the same time", "base": null, "input": {"service": 2.0, "patience": 5.0, "arrivals": [0.0, 2.0, 3.0, 4.0, 5.0, 6.0, 8.0, 10.0, 11.0, 12.0, 14.0, 16.0]}, "key": "hints"},
  {"name": "two different answers in the practice", "base": null, "input": {"service": 2.0, "patience": 3.5, "arrivals": [0.0, 0.5, 1.5, 2.0, 3.0, 3.5, 4.0, 5.0, 5.5, 6.0, 7.0, 7.5]}, "key": null},
  {"name": "a refused list 1.9 px too long for the seconds saved", "base": null, "input": {"service": 2.0, "patience": 3.0, "arrivals": [0.0, 1.0, 1.5, 2.5, 3.0, 3.5, 4.0, 4.5, 7.5, 9.0, 10.0, 14.0]}, "key": "list"},
  {"name": "a refused list that fits with 0.5 px to spare", "base": null, "input": {"service": 1.5, "patience": 3.0, "arrivals": [0.0, 1.0, 2.0, 3.0, 3.5, 4.0, 4.5, 5.0, 5.5, 6.0, 6.5, 8.5]}, "key": null},
  {"name": "request 12 at 18.5, kept by the rule at the end of the clock", "base": "lesson", "changes": [[["arrivals", 11], 18.5]], "key": "list"},
  {"name": "callers who wait 6.0 seconds", "base": "lesson", "changes": [[["patience"], 6.0]], "key": null},
  {"name": "callers who wait 10.0 seconds for a burst", "base": null, "input": {"service": 2.0, "patience": 10.0, "arrivals": [0.0, 0.5, 1.0, 1.5, 2.0, 2.5, 3.5, 4.0, 4.5, 5.5, 6.5, 7.5]}, "key": null},
  {"name": "the burst for callers who wait 5.0 seconds", "base": "burst", "changes": [[["patience"], 5.0]], "key": null},
];
const BASES = { lesson: data, faster: ALTERNATES[0], burst: ALTERNATES[1] };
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
  "no patience": "the input holds exactly service, patience and arrivals",
  "a key the figure does not know": "the input holds exactly service, patience and arrivals",
  "a list in place of the input": "the input holds exactly service, patience and arrivals",
  "nothing in place of the input": "the input holds exactly service, patience and arrivals",
  "eleven arrivals": "the arrivals are a list of 11: a list of 12, as the title counts twelve requests",
  "thirteen arrivals": "the arrivals are a list of 13: a list of 12, as the title counts twelve requests",
  "the arrivals written as text": "the arrivals are \"0.0, 0.5, 1.0\": a list of 12, as the title counts twelve requests",
  "no list of arrivals": "the arrivals are null: a list of 12, as the title counts twelve requests",
  "a service time of 1.75 seconds": "the service time is 1.75: a number of seconds that is a multiple of 0.5, as the captions write every moment with one decimal, which states a half second exactly",
  "a patience of 5.25 seconds": "the patience is 5.25: a number of seconds that is a multiple of 0.5, as the captions write every moment with one decimal, which states a half second exactly",
  "request 5 at 2.25 seconds": "the arrival of request 5 is 2.25: a number of seconds that is a multiple of 0.5, as the captions write every moment with one decimal, which states a half second exactly",
  "request 2 at a tenth of a second": "the arrival of request 2 is 0.1: a number of seconds that is a multiple of 0.5, as the captions write every moment with one decimal, which states a half second exactly",
  "the service time written as text": "the service time is \"2.0\": a number of seconds that is a multiple of 0.5, as the captions write every moment with one decimal, which states a half second exactly",
  "a patience that is true": "the patience is true: a number of seconds that is a multiple of 0.5, as the captions write every moment with one decimal, which states a half second exactly",
  "request 12 at no time": "the arrival of request 12 is null: a number of seconds that is a multiple of 0.5, as the captions write every moment with one decimal, which states a half second exactly",
  "a service time so large that doubled it is endless": "the service time is 1e+308: a number of seconds that is a multiple of 0.5, as the captions write every moment with one decimal, which states a half second exactly",
  "no service time at all": "the service time is 0.0 and the patience 5.0: both more than 0, as the replica needs time for every answer and a caller waits for it",
  "a patience below zero": "the service time is 2.0 and the patience -5.0: both more than 0, as the replica needs time for every answer and a caller waits for it",
  "request 1 at half a second, every request half a second later": "request 1 arrives at 0.5: at 0, as the clock and the captions count the seconds from the first request",
  "request 1 before the clock starts": "request 1 arrives at -0.5: at 0, as the clock and the captions count the seconds from the first request",
  "requests 5 and 6 at the same moment": "request 6 arrives at 2.0, and request 5 at 2.0: each later than the one before, as the ticks of the arrivals stand in the order of their numbers",
  "requests 4 and 5 the other way round": "request 5 arrives at 1.5, and request 4 at 2.0: each later than the one before, as the ticks of the arrivals stand in the order of their numbers",
  "request 2 at the moment of request 1": "request 2 arrives at 0.0, and request 1 at 0.0: each later than the one before, as the ticks of the arrivals stand in the order of their numbers",
  "callers who wait 18.5 seconds, as long as the longest wait": "as shipped every request is answered while its caller waits: at least one after, as the captions follow the first request answered too late",
  "callers who wait 100 seconds": "as shipped every request is answered while its caller waits: at least one after, as the captions follow the first request answered too late",
  "request 12 long after the rest": "as shipped request 12 is answered at 32.0, while its caller still waits, after request 4 was answered too late: every answer from then on too late, as the caption says",
  "request 12 at 19.0, answered when its caller's patience runs out": "as shipped request 12 is answered at 24.0, while its caller still waits, after request 4 was answered too late: every answer from then on too late, as the caption says",
  "the burst with its last three after a lull": "as shipped request 10 is answered at 20.0, while its caller still waits, after request 5 was answered too late: every answer from then on too late, as the caption says",
  "callers who wait 3.0 seconds": "as shipped 1 request is answered in time: at least 2, as the caption counts the first ones answered in time",
  "callers who wait less than one answer takes": "as shipped 0 requests are answered in time: at least 2, as the caption counts the first ones answered in time",
  "a service time of half the largest number": "as shipped 0 requests are answered in time: at least 2, as the caption counts the first ones answered in time",
  "callers who wait 18.0 seconds": "as shipped 1 request is answered after the caller left: at least 2, as the caption counts the answers that come too late",
  "callers who wait 17.0 seconds, as long as request 11 does": "as shipped 1 request is answered after the caller left: at least 2, as the caption counts the answers that come too late",
  "the lesson's requests after the first two and a half seconds later": "as shipped the replica is busy until 25.0: at most 24.5, as the clock runs 33 px a second from 70 px, and the ring that closes on the answers nobody waited for, from 6 px outside them, has to end inside the canvas",
  "a service time of 2.5 seconds": "as shipped the replica is busy until 30.0: at most 24.5, as the clock runs 33 px a second from 70 px, and the ring that closes on the answers nobody waited for, from 6 px outside them, has to end inside the canvas",
  "the faster replica for callers who wait 3.0 seconds": "the first answer that came too late, to request 3, starts at 3.0: from 3.5 to 19.0, as the words answered after the caller left are written from there, after the words answered in time and inside the canvas",
  "callers who wait 16.5 seconds": "the first answer that came too late, to request 11, starts at 20.0: from 3.5 to 19.0, as the words answered after the caller left are written from there, after the words answered in time and inside the canvas",
  "a request every two seconds, then four close together from 18.0": "the first answer that came too late, to request 10, starts at 19.5: from 3.5 to 19.0, as the words answered after the caller left are written from there, after the words answered in time and inside the canvas",
  "a request every two seconds, then four close together from 17.5": "with the rule the requests answered after request 10 was refused are 11: 2 to 6, as the caption names them in the plural and a ring closes on each, one after another, before the rings leave",
  "callers who wait 15.0 seconds": "with the rule the requests answered after request 10 was refused are 11: 2 to 6, as the caption names them in the plural and a ring closes on each, one after another, before the rings leave",
  "no answer kept after the first refusal": "with the rule the requests answered after request 11 was refused are none: 2 to 6, as the caption names them in the plural and a ring closes on each, one after another, before the rings leave",
  "seven answers kept after the first refusal": "with the rule the requests answered after request 4 was refused are 5, 6, 7, 9, 10, 11 and 12: 2 to 6, as the caption names them in the plural and a ring closes on each, one after another, before the rings leave",
  "one request refused": "with the rule 1 request is refused at the door: at least 2, as the caption counts the callers told at once",
  "two requests refused, with one answer for both": "the practice tells every refused caller to come back in 0.5 seconds: at least two different answers, as its caption names them in the plural, against the one second the file that shipped said every time",
  "two requests refused, with a list too long for the seconds saved": "the list \"refused at the door: 7, 8\", with the ring that closes on it, ends at 912.25 px: at most 860.25 px, inside the outline of the seconds the replica is free, from 20.0 to 24.0",
  "three requests refused, with a list too long for the seconds saved": "the list \"refused at the door: 6, 7, 11\", with the ring that closes on it, ends at 904.45 px: at most 876.75 px, inside the outline of the seconds the replica is free, from 19.0 to 24.5",
  "every refused caller told to come back in the same time": "the practice tells every refused caller to come back in 1.0 seconds: at least two different answers, as its caption names them in the plural, against the one second the file that shipped said every time",
  "a refused list 1.9 px too long for the seconds saved": "the list \"refused at the door: 3, 4, 6, 7, 8, 11\", with the ring that closes on it, ends at 862.15 px: at most 860.25 px, inside the outline of the seconds the replica is free, from 16.0 to 24.0",
  "request 12 at 18.5, kept by the rule at the end of the clock": "the list \"refused at the door: 4, 5, 6, 8, 9, 10\", with the ring that closes on it, ends at 1010.65 px: at most 860.25 px, inside the outline of the seconds the replica is free, from 20.5 to 24.0",
};
// The limit each reason names: the key of the limit, and the pattern of its reason.
const KEYS = [
  ['input', /^the input holds exactly service, patience and arrivals$/],
  ['count', /^the arrivals are .*: a list of 12, as the title counts twelve requests$/s],
  ['half', /^(the service time|the patience|the arrival of request [0-9]+) is .*: a number of seconds that is a multiple of 0\.5, as the captions write every moment with one decimal, which states a half second exactly$/s],
  ['positive', /^the service time is -?([0-9]+\.[0-9]|[0-9](\.[0-9]+)?e[+-][0-9]+|Infinity) and the patience -?([0-9]+\.[0-9]|[0-9](\.[0-9]+)?e[+-][0-9]+|Infinity): both more than 0, as the replica needs time for every answer and a caller waits for it$/],
  ['start', /^request 1 arrives at -?([0-9]+\.[0-9]|[0-9](\.[0-9]+)?e[+-][0-9]+|Infinity): at 0, as the clock and the captions count the seconds from the first request$/],
  ['order', /^request [0-9]+ arrives at -?([0-9]+\.[0-9]|[0-9](\.[0-9]+)?e[+-][0-9]+|Infinity), and request [0-9]+ at -?([0-9]+\.[0-9]|[0-9](\.[0-9]+)?e[+-][0-9]+|Infinity): each later than the one before, as the ticks of the arrivals stand in the order of their numbers$/],
  ['late', /^as shipped every request is answered while its caller waits: at least one after, as the captions follow the first request answered too late$/],
  ['after', /^as shipped request [0-9]+ is answered at -?([0-9]+\.[0-9]|[0-9](\.[0-9]+)?e[+-][0-9]+|Infinity), while its caller still waits, after request [0-9]+ was answered too late: every answer from then on too late, as the caption says$/],
  ['intime', /^as shipped [0-9]+ requests? (is|are) answered in time: at least 2, as the caption counts the first ones answered in time$/],
  ['wasted', /^as shipped [0-9]+ requests? (is|are) answered after the caller left: at least 2, as the caption counts the answers that come too late$/],
  ['clock', /^as shipped the replica is busy until -?([0-9]+\.[0-9]|[0-9](\.[0-9]+)?e[+-][0-9]+|Infinity): at most 24\.5, as the clock runs 33 px a second from 70 px, and the ring that closes on the answers nobody waited for, from 6 px outside them, has to end inside the canvas$/],
  ['words', /^the first answer that came too late, to request [0-9]+, starts at [0-9]+\.[0-9]: from 3\.5 to 19\.0, as the words answered after the caller left are written from there, after the words answered in time and inside the canvas$/],
  ['kept', /^with the rule the requests answered after request [0-9]+ was refused are ([0-9, and]+|none): 2 to 6, as the caption names them in the plural and a ring closes on each, one after another, before the rings leave$/],
  ['refused', /^with the rule [0-9]+ requests? (is|are) refused at the door: at least 2, as the caption counts the callers told at once$/],
  ['hints', /^the practice tells every refused caller to come back in [0-9]+\.[0-9] seconds: at least two different answers, as its caption names them in the plural, against the one second the file that shipped said every time$/],
  ['list', /^the list "refused at the door: [0-9, ]+", with the ring that closes on it, ends at [0-9.]+ px: at most [0-9.]+ px, inside the outline of the seconds the replica is free, from [0-9]+\.[0-9] to [0-9]+\.[0-9]$/],
];
const keyOf = (message) => {
  const keys = KEYS.filter(([, pattern]) => pattern.test(message)).map(([key]) => key);
  assert.equal(keys.length, 1, `one limit names "${message}"`);
  return keys[0];
};

test('the further inputs are drawn only within the limits: each input at an edge is drawn, or refused with its reason', () => {
  assert.deepEqual(KEYS.map(([key]) => key), ['input', 'count', 'half', 'positive', 'start', 'order', 'late', 'after', 'intime', 'wasted', 'clock', 'words', 'kept', 'refused', 'hints', 'list']);
  assert.equal(PREFIX, 'these requests cannot be drawn truthfully: ');
  assert.deepEqual([INPUT, COUNT, LONGEST, WORDS, RINGS], [['service', 'patience', 'arrivals'], 12, 24.5, [3.5, 19], 6]);
  assert.deepEqual([LIMIT_CASES.length, new Set(LIMIT_CASES.map(({ name }) => name)).size], [60, 60]);
  const refusals = {};
  const drawn = [];
  for (const entry of LIMIT_CASES) {
    const input = inputOf(entry);
    if (entry.key === null) {
      assert.ok(drawable(input), `${entry.name}: every condition holds`);
      const replay = replayOf(input, null, entry.name);
      traceHolds(replay.trace, input, entry.name);
      claimsHold(input, entry.name);
      assert.deepEqual(replay.timeline.beats.map((beat) => beat.caption), captionsFor(input), entry.name);
      drawn.push(replay);
      continue;
    }
    assert.ok(!drawable(input), `${entry.name}: a condition fails`);
    let message = null;
    assert.throws(() => buildTrace(input), (error) => {
      message = error.message;
      return error instanceof RangeError && error.message.startsWith(PREFIX);
    }, `${entry.name}: refused`);
    const reason = message.slice(PREFIX.length);
    assert.equal(keyOf(reason), entry.key, `${entry.name}: refused at ${entry.key}`);
    refusals[entry.name] = reason;
  }
  assert.deepEqual(refusals, REFUSALS);
  assert.equal(drawn.length, 11, 'Eleven inputs at an edge are drawn');
  assert.deepEqual(new Set(Object.values(refusals).map(keyOf)), new Set(KEYS.map(([key]) => key)), 'every limit refuses an input first');
  for (const replay of drawn) {
    for (let t = 0; t <= replay.timeline.duration + 1e-9; t += 0.25) {
      const paced = sceneHolds(replay, t);
      textsHold(replay, t, paced);
      shapesHold(replay, t, paced);
    }
    keepsApart(replay, replay.label, [...stepEnds(replay), replay.timeline.duration]);
  }
  // Where the two languages part, the limits read the input alike: JSON's true is no number to the model, and half the
  // largest double is the largest number that doubles; what shipped, worked out here without counting the seconds,
  // finds the answers of half the largest double too late without a clock that would run longer than any run.
  assert.deepEqual([2 * (Number.MAX_VALUE / 2) === Number.MAX_VALUE, 2 * 1e308, -0 === 0], [true, Infinity, true]);
  const byName = Object.fromEntries(LIMIT_CASES.map((entry) => [entry.name, entry]));
  for (const [name, key] of [['a patience that is true', 'half'], ['whole seconds written as whole numbers', null], ['request 1 at minus zero, which is zero', null],
    ['a service time so large that doubled it is endless', 'half'], ['a service time of half the largest number', 'intime'],
    ["request 12 at 19.0, answered when its caller's patience runs out", 'after'], ['callers who wait 17.0 seconds, as long as request 11 does', 'wasted']]) {
    assert.equal(byName[name].key, key, name);
  }
  // The clock runs 33 px a second from 70 px: the ring on the late answers, 6 px outside them and 1.5 px wide, ends at
  // 885.25 for a clock of 24.5 seconds, and at 901.75 for one of 25. The words answered after the caller left, 30
  // characters of 6.3 px, start at 185.5 from 3.5 seconds, 14.7 px after the words answered in time, and at 169 from 3.0,
  // inside them; they end at 886 from 19.0, and at 902.5 from 19.5. The sixth ring on an answer kept after the first
  // refusal has closed 3.1 seconds into its step, and a seventh would close at 3.6, after the rings leave at 3.4.
  assert.deepEqual([24.5, 25].map((seconds) => micro(xAt(seconds) + 6 + 0.75)), [885.25, 901.75]);
  assert.deepEqual([xAt(3.5), xAt(3.5) - (70 + widthOf('answered in time')), xAt(3), 70 + widthOf('answered in time'), xAt(19) + widthOf('answered after the caller left'),
    xAt(19.5) + widthOf('answered after the caller left')].map(micro), [185.5, 14.7, 169, 170.8, 886, 902.5]);
  assert.deepEqual([6, 7].map((rings) => micro(0.2 + 0.5 * (rings - 1) + 0.4)), [3.1, 3.6]);
});

// The sweep of the count tests, the same in both suites: the lesson's requests for callers who wait 0.5 to 20.0 seconds;
// with a service time of 0.5 to 3.0 seconds; with request 12 at each half second from 6.0 to 30.0; with every request
// after the first 0.0 to 5.0 seconds later; the faster replica for callers who wait 1.5 to 19.0 seconds; the burst for
// callers who wait 2.0 to 20.0 seconds; the burst with its last three 0.5 to 4.0 seconds apart after request 9; and twelve
// requests one every 0.5, 1.0 or 1.5 seconds, 2.0 seconds for each, for callers who wait 2.5 to 8.0 seconds.
const sweepInput = (base, change) => { const input = structuredClone(base); change(input); return input; };
const sweepHalves = (from, to) => Array.from({ length: Math.round((to - from) * 2) + 1 }, (_, index) => from + index / 2);
const SWEEP = [];
for (const patience of sweepHalves(0.5, 20)) {
  SWEEP.push(['patience', `the lesson's requests for callers who wait ${patience.toFixed(1)} seconds`, sweepInput(data, (input) => { input.patience = patience; })]);
}
for (const service of sweepHalves(0.5, 3)) {
  SWEEP.push(['service', `the lesson's requests with a service time of ${service.toFixed(1)} seconds`, sweepInput(data, (input) => { input.service = service; })]);
}
for (const moment of sweepHalves(6, 30)) {
  SWEEP.push(['request 12', `the lesson's request 12 at ${moment.toFixed(1)}`, sweepInput(data, (input) => { input.arrivals[11] = moment; })]);
}
for (const later of sweepHalves(0, 5)) {
  SWEEP.push(['later', `the lesson's requests after the first ${later.toFixed(1)} seconds later`, sweepInput(data, (input) => {
    input.arrivals = input.arrivals.map((arrive, place) => (place === 0 ? arrive : arrive + later));
  })]);
}
for (const patience of sweepHalves(1.5, 19)) {
  SWEEP.push(['faster patience', `the faster replica for callers who wait ${patience.toFixed(1)} seconds`, sweepInput(ALTERNATES[0], (input) => { input.patience = patience; })]);
}
for (const patience of sweepHalves(2, 20)) {
  SWEEP.push(['burst patience', `the burst for callers who wait ${patience.toFixed(1)} seconds`, sweepInput(ALTERNATES[1], (input) => { input.patience = patience; })]);
}
for (const gap of sweepHalves(0.5, 4)) {
  SWEEP.push(['burst calm', `the burst with its last three ${gap.toFixed(1)} seconds apart`, sweepInput(ALTERNATES[1], (input) => {
    input.arrivals = [...input.arrivals.slice(0, 9), 5 + gap, 5 + 2 * gap, 5 + 3 * gap];
  })]);
}
for (const pace of [0.5, 1, 1.5]) {
  for (const patience of sweepHalves(2.5, 8)) {
    SWEEP.push(['paces', `a request every ${pace.toFixed(1)} seconds for callers who wait ${patience.toFixed(1)}`, { service: 2, patience, arrivals: Array.from({ length: 12 }, (_, place) => place * pace) }]);
  }
}
// The lesson's requests for callers who wait 0.5 to 20.0 seconds; with a service time of 0.5 to 3.0 seconds; with
// request 12 at each half second from 6.0 to 30.0; with every request after the first 0.0 to 5.0 seconds later; the
// faster replica for callers who wait 1.5 to 19.0 seconds; the burst for callers who wait 2.0 to 20.0 seconds; the burst
// with its last three 0.5 to 4.0 seconds apart; and twelve requests one every 0.5, 1.0 or 1.5 seconds for callers who
// wait 2.5 to 8.0 seconds: the model draws exactly those every condition holds of, worked out here, and refuses every
// other. Every caption is read at 60 characters a second at most, and the picture keeps every text on the canvas and
// apart where it rests.
test('the further inputs: every set of requests the limits allow is drawn at a reading pace and fits the canvas, and every other is refused', () => {
  const KINDS_SWEPT = ['patience', 'service', 'request 12', 'later', 'faster patience', 'burst patience', 'burst calm', 'paces'];
  const swept = Object.fromEntries(KINDS_SWEPT.map((kind) => [kind, 0]));
  const allowed = Object.fromEntries(KINDS_SWEPT.map((kind) => [kind, 0]));
  let fastest = 0;
  let longest = 0;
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
    for (const line of linesUnder(input, workedOut(input))) longest = Math.max(longest, line.length);
    keepsApart(replay, what, [...stepEnds(replay), replay.timeline.duration]);
  }
  assert.deepEqual(swept, {"patience": 40, "service": 6, "request 12": 49, "later": 11, "faster patience": 36, "burst patience": 37, "burst calm": 8, "paces": 36});
  assert.deepEqual(allowed, {"patience": 12, "service": 1, "request 12": 16, "later": 5, "faster patience": 3, "burst patience": 8, "burst calm": 6, "paces": 9}, 'the counts allowed');
  assert.equal(longest, 108, 'the longest line under the lanes in the sweep');
  assert.ok(fastest <= 60, `the fastest caption is read at ${fastest.toFixed(2)} characters a second`);
});
