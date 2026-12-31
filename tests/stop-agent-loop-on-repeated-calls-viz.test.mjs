// The lesson animation must replay the real loops: its trace is compared with
// the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, boxesOf, toolsFor, model, listeningModel, runUntilAnswer, runAgent, runAgentWithWarning, resultsRead, W, H } from '../scenarios/stop-agent-loop-on-repeated-calls/visuals/agentLoopModel.js';
import { DROP, LEFT, LANE_X, PITCH, BOX, BLOCK_Y, COLOR } from '../scenarios/stop-agent-loop-on-repeated-calls/visuals/agentLoopModel.js';
import { near, motionRecorder, momentsOf } from './helpers/lesson-motion.mjs';

const read = (relative) => JSON.parse(fs.readFileSync(new URL(relative, import.meta.url), 'utf8'));
const data = read('../scenarios/stop-agent-loop-on-repeated-calls/python/fixtures/agent.json');
const expected = read('../scenarios/stop-agent-loop-on-repeated-calls/python/fixtures/expected-trace.json');
const trace = buildTrace(data);
const timeline = buildTimeline(trace, data);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const tools = toolsFor(data);
const [ANA, BEN, CY] = data.questions;
// A model that plays back a list of actions, one for every entry there is in the history.
const scripted = (actions) => (question, history) => actions[history.length];
const counting = () => { const log = []; return [{ search: (args) => { log.push(args); return `search says ${JSON.stringify(args)}`; } }, log]; };

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual([tools.find_orders({ email: ANA }), tools.find_orders({ email: 'nobody@example.com' }), tools.get_order({ order: 'A-17' }), tools.get_order({ order: 'A-99' })],
    [['A-17'], [], 'shipped on May 2', 'not found']);
  assert.deepEqual(model(ANA, []), ['call', 'find_orders', { email: ANA }]);
  assert.deepEqual(model('x', [['find_orders', { email: 'x' }, []]]), ['answer', 'There is no order for that address.']);
  const two = [['find_orders', { email: 'x' }, ['B-1', 'B-2']], ['get_order', { order: 'B-1' }, 'not found']];
  assert.deepEqual(model('x', two), ['call', 'get_order', { order: 'B-2' }]);
  assert.deepEqual(model('x', [...two, ['get_order', { order: 'B-2' }, 'not found']]), ['call', 'get_order', { order: 'B-2' }], 'with nothing left to try it asks again');
  // The same arguments in another order are the same call, and no call runs twice.
  const [counted, log] = counting();
  const reordered = runAgent(scripted([['call', 'search', { id: 'a', page: 1 }], ['call', 'search', { page: 1, id: 'a' }], ['answer', 'never reached']]), 'q', counted);
  assert.deepEqual([reordered.stopped, reordered.modelCalls, log.length], ['repeated call', 2, 1]);
  const [other] = counting();
  const different = runAgent(scripted([['call', 'search', { id: 'a' }], ['call', 'search', { id: 'b' }], ['call', 'search', { id: 'a', page: 1 }], ['answer', 'three calls']]), 'q', other);
  assert.deepEqual([different.stopped, different.detail, different.modelCalls], ['answered', 'three calls', 4]);
  assert.deepEqual(data.questions.map((question) => runAgent(model, question, tools).modelCalls), [3, 3, 8]);
  assert.deepEqual(data.questions.map((question) => runUntilAnswer(model, question, tools).modelCalls), [3, 40, 40]);
  assert.deepEqual([runAgent(model, CY, tools, 20).stopped, runAgent(model, CY, tools, 20).modelCalls], ['repeated call', 14]);
  assert.throws(() => runAgent(model, ANA, tools, 0), /max_steps must be at least 1/);
  assert.deepEqual([1, 2, 3, 8, 40].map(resultsRead), [0, 1, 3, 28, 780]);
  // The practice answer: one warning, then a stop.
  const listened = runAgentWithWarning(listeningModel, BEN, tools);
  assert.deepEqual([listened.stopped, listened.detail, listened.modelCalls, listened.history[2][2]], ['answered', 'I could not find order A-99.', 4, 'already called, and the result was: not found']);
  assert.deepEqual(data.questions.map((question) => runAgentWithWarning(model, question, tools).modelCalls), [3, 4, 8]);
  assert.deepEqual(data.questions, ['ana@example.com', 'ben@example.com', 'cy@example.com'], 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty-five seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['intro', 'healthy', 'stuckShipped', 'stuckGuarded', 'wanderShipped', 'wanderGuarded', 'cost', 'practice']);
});

test('captions state the measured results', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['on a scale of model calls that ends at 40',
    'For ana@example.com the model finds the order, reads it, and answers at call 3',
    'For ben@example.com the index lists order A-99, which is gone. The model is told not found and asks again. As shipped that makes 39 calls for the same order, until the gateway cuts it off at call 40',
    'Model call 3 asks for get_order A-99 again. That call is in the set, so the loop stops there',
    'For cy@example.com the index lists 12 orders that are gone, and the model tries them one after another. No call repeats until all 12 have failed',
    'The cap can: the guarded loop stops after 8 model calls, whatever the model does',
    'Together the three questions cost 83 model calls as shipped, and 14 with the guards. A model call reads every result before it: 1,563 results read, against 34',
    'A model that listens to the warning then ends with an answer, at call 4']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('every lane has one box for each model call, and a call that ran before is marked', () => {
  const lanes = trace.questions.map((entry) => [boxesOf(entry.shipped), boxesOf(entry.guarded)]);
  assert.deepEqual(lanes.map(([shipped, guarded]) => [shipped.length, guarded.length]), [[3, 3], [40, 3], [40, 8]]);
  trace.questions.forEach((entry, index) => {
    assert.equal(lanes[index][0].length, entry.shipped.modelCalls);
    assert.equal(lanes[index][1].length, entry.guarded.modelCalls);
  });
  const word = (boxes) => boxes.map((item) => `${item.letter}:${item.kind}`);
  assert.deepEqual(word(lanes[0][0]), ['f:call', 'g:call', 'A:answer']);
  assert.deepEqual(word(lanes[0][1]), word(lanes[0][0]), 'the healthy request is the same in both loops');
  assert.deepEqual(word(lanes[1][0]), ['f:call', 'g:call', ...Array(38).fill('g:repeat')], 'as shipped the same call runs 38 more times');
  assert.deepEqual(word(lanes[1][1]), ['f:call', 'g:call', 'g:refused'], 'the guard refuses the first repeat');
  assert.deepEqual(word(lanes[2][0]), ['f:call', ...Array(12).fill('g:call'), ...Array(27).fill('g:repeat')]);
  assert.deepEqual(word(lanes[2][1]), ['f:call', ...Array(7).fill('g:call')]);
});

test('the boxes of a lane appear one after another, as shipped first, and its outcome is stated when it is complete', () => {
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const at = scene(t);
    const counts = at.questions.flatMap((entry) => [entry.shipped.revealed, entry.guarded.revealed]);
    if (before) counts.forEach((count, index) => assert.ok(count >= before[index], `no box is taken back at ${t}`));
    at.questions.forEach((entry) => {
      for (const run of [entry.shipped, entry.guarded]) {
        assert.ok(run.revealed >= 0 && run.revealed <= run.boxes.length);
        if (run.done > 0) assert.equal(run.revealed, run.boxes.length, `an outcome waits for its last box at ${t}`);
      }
      if (entry.guarded.revealed > 0) assert.equal(entry.shipped.done, 1, `the guarded loop follows the loop that shipped at ${t}`);
    });
    for (let index = 1; index < at.questions.length; index += 1) {
      if (at.questions[index].shipped.revealed > 0) assert.equal(at.questions[index - 1].guarded.done, 1, `one question at a time at ${t}`);
    }
    if (at.cost.alpha > 0) assert.ok(at.questions.every((entry) => entry.guarded.done === 1), `the totals come after the three questions at ${t}`);
    before = counts;
  }
  const stuck = beatOf('stuckShipped');
  const steps = [];
  for (let t = stuck.start; t < stuck.start + stuck.duration; t += 0.02) steps.push(scene(t).questions[1].shipped.revealed);
  assert.ok(steps.every((count, index) => !index || count - steps[index - 1] <= 1), 'the forty boxes come one at a time');
  assert.equal(new Set(steps).size, 41);
  assert.deepEqual(scene(stuck.start + stuck.duration - 0.01).questions[1].guarded.revealed, 0);
});

test('the final scene holds the six lanes, their outcomes, the totals, and the practice line', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual(end.questions.map((entry) => [entry.question, entry.shown, entry.shipped.stopped, entry.shipped.revealed, entry.shipped.done, entry.guarded.stopped, entry.guarded.revealed, entry.guarded.done]),
    [[ANA, 1, 'answered', 3, 1, 'answered', 3, 1], [BEN, 1, 'cut off', 40, 1, 'repeated call', 3, 1], [CY, 1, 'cut off', 40, 1, 'out of steps', 8, 1]]);
  assert.deepEqual(end.questions[1].guarded.detail, { tool: 'get_order', argument: 'A-99' });
  assert.deepEqual(end.cost, { alpha: 1, grown: 1, total: { shipped: 83, guarded: 14, shippedRead: 1563, guardedRead: 34 }, alone: { cap: 19, repeatCheck: 20 } });
  assert.deepEqual([end.hardStop, end.maxSteps], [40, 8]);
  assert.deepEqual([end.practice, end.practiceTrace.listening.stopped, end.practiceTrace.listening.modelCalls, end.practiceTrace.listening.detail, end.practiceTrace.stubborn.stopped, end.practiceTrace.stubborn.modelCalls],
    [1, 'answered', 4, 'I could not find order A-99.', 'repeated call', 4]);
});

test('every sampled moment is consistent: three questions, values in range, and steps that only add', () => {
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const at = scene(t);
    assert.ok(at.caption.length > 20, `caption at ${t}`);
    assert.equal(at.questions.length, 3);
    const values = [...at.questions.flatMap((entry) => [entry.shown, entry.shipped.done, entry.guarded.done]), at.cost.alpha, at.cost.grown, at.practice];
    for (const value of values) assert.ok(value >= 0 && value <= 1);
    if (before) values.forEach((value, index) => assert.ok(value >= before[index], `nothing is taken back at ${t}`));
    if (at.questions.some((entry) => entry.shipped.revealed > 0)) assert.ok(at.questions.every((entry) => entry.shown === 1), `the questions are on show before the first box at ${t}`);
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

const drawnAt = (seconds) => { const out = motionRecorder(W, H); drawScene(out.ctx, scene(seconds)); return out; };
const rising = (values, what) => values.forEach((value, step) => step === 0 || assert.ok(value >= values[step - 1] - 1e-9, `${what} only goes one way`));
const distinct = (values) => new Set(values.map((value) => value.toFixed(2))).size;
const visible = (drawn) => drawn.texts.filter((item) => item.alpha > 0);
// The six lanes: which question, which loop, the top of its boxes, and the step its boxes are made in.
const LANE_BEATS = [['healthy', 'healthy'], ['stuckShipped', 'stuckGuarded'], ['wanderShipped', 'wanderGuarded']];
const lanes = trace.questions.flatMap((entry, index) => [['shipped', 8], ['guarded', 30]].map(([loop, offset], which) => ({
  index, loop, top: BLOCK_Y[index] + offset, beat: LANE_BEATS[index][which], boxes: boxesOf(entry[loop]), run: entry[loop] })));
// Where a box of a lane is drawn at a moment, if it is: a filled box, or the outline of a refused one.
function boxAt(drawn, lane, position) {
  const x = LANE_X + position * PITCH;
  const kind = lane.boxes[position].kind;
  if (kind === 'refused') return drawn.strokes.find((item) => near(item.x, x + 0.5) && near(item.w, BOX - 1) && item.y > lane.top - DROP - 1 && item.y < lane.top + 1);
  return drawn.rects.find((item) => near(item.x, x) && item.w === BOX && item.h === BOX && item.y >= lane.top - DROP - 1e-9 && item.y <= lane.top + 1e-9);
}

test('the three questions drop in, one after another', () => {
  const heights = trace.questions.map(() => []);
  const firsts = trace.questions.map(() => Infinity);
  for (const t of momentsOf(timeline, 'intro', 0.02)) {
    const drawn = drawnAt(t);
    trace.questions.forEach((entry, index) => {
      const item = visible(drawn).find((candidate) => candidate.text === entry.question && near(candidate.x, LEFT));
      if (item) { heights[index].push(item.y); firsts[index] = Math.min(firsts[index], t); }
    });
  }
  heights.forEach((seen, index) => {
    rising(seen, `question ${index + 1}`);
    assert.ok(distinct(seen) >= 5 && near(seen[seen.length - 1], BLOCK_Y[index]), `question ${index + 1} is seen dropping, and rests`);
    if (index) assert.ok(firsts[index] > firsts[index - 1], 'one after another');
  });
});

test('in every lane each box drops into its place as its model call is made, one after another', () => {
  for (const lane of lanes) {
    const heights = lane.boxes.map(() => []);
    const firsts = lane.boxes.map(() => Infinity);
    for (const t of momentsOf(timeline, lane.beat, 0.02)) {
      const drawn = drawnAt(t);
      lane.boxes.forEach((item, position) => {
        const found = boxAt(drawn, lane, position);
        if (!found) return;
        heights[position].push(found.y - (item.kind === 'refused' ? 0.5 : 0));
        firsts[position] = Math.min(firsts[position], t);
      });
    }
    heights.forEach((seen, position) => {
      const what = `${lane.run === trace.questions[lane.index].shipped ? 'as shipped' : 'with guards'} ${trace.questions[lane.index].question}, box ${position + 1}`;
      rising(seen, what);
      assert.ok(distinct(seen) >= 4 && near(seen[seen.length - 1], lane.top), `${what} is seen dropping into its place`);
      if (position) assert.ok(firsts[position] > firsts[position - 1], `${what} comes after the box before it`);
    });
  }
});

test('the guard looks the refused repeat up: a red ring goes from it back to the box of the same call, and fades there', () => {
  const lane = lanes.find((candidate) => candidate.boxes.at(-1).kind === 'refused');
  const refused = lane.boxes.length - 1;
  const twin = lane.run.steps.findIndex((step) => step.tool === lane.run.detail.tool && step.argument === lane.run.detail.argument);
  assert.deepEqual([lane.run.detail, lane.run.steps[twin], twin], [{ tool: 'get_order', argument: 'A-99' }, { tool: 'get_order', argument: 'A-99', result: 'not found' }, 1], 'the call it repeats is the second, get_order A-99');
  const xs = [];
  const alphas = [];
  for (const t of momentsOf(timeline, lane.beat, 0.02)) {
    const rings = drawnAt(t).strokes.filter((item) => item.color === COLOR.red && near(item.w, BOX + 5));
    assert.ok(rings.length <= 1);
    if (!rings.length) continue;
    const [ring] = rings;
    assert.ok(near(ring.y, lane.top - 2.5) && ring.x <= LANE_X + refused * PITCH - 2.5 + 1e-9 && ring.x >= LANE_X + twin * PITCH - 2.5 - 1e-9, 'between the refused box and the box of the same call');
    xs.push(-ring.x);
    alphas.push(ring.alpha);
  }
  rising(xs, 'the ring');
  assert.ok(distinct(xs) >= 5 && near(-xs[xs.length - 1], LANE_X + twin * PITCH - 2.5), 'the ring is seen going back to the box of the same call');
  rising(alphas.map((alpha) => -alpha), 'the ring fading');
  assert.ok(alphas[alphas.length - 1] < 0.5, 'and fades there');
  assert.equal(drawnAt(beatOf(lane.beat).start + beatOf(lane.beat).duration - 0.01).strokes.filter((item) => near(item.w, BOX + 5)).length, 0, 'it is gone by the end of the step');
});

test('the red bar of a cut grows down across its lane once the last box is in, and the outcome drops into place', () => {
  for (const lane of lanes) {
    const end = LANE_X + lane.boxes.length * PITCH;
    const cut = ['cut off', 'out of steps'].includes(lane.run.stopped);
    const heights = [];
    const words = [];
    let lastBox = -Infinity;
    let firstWords = Infinity;
    for (const t of momentsOf(timeline, lane.beat, 0.02)) {
      const drawn = drawnAt(t);
      const at = scene(t).questions[lane.index][lane.loop];
      if (at.revealed < lane.boxes.length || at.drops.at(-1) < 1) lastBox = t;
      const bar = drawn.rects.find((item) => item.color === COLOR.red && item.w === 3 && near(item.x, end - 1) && near(item.y, lane.top - 2));
      if (bar) heights.push(bar.h);
      const said = visible(drawn).find((item) => item.text.startsWith(`${lane.loop}: `) && near(item.y, BLOCK_Y[lane.index], DROP + 1e-6) && item.y <= BLOCK_Y[lane.index] + 1e-9);
      if (said) { words.push(said.y); firstWords = Math.min(firstWords, t); }
    }
    const what = `${lane.loop} ${trace.questions[lane.index].question}`;
    if (cut) {
      rising(heights, `the bar of ${what}`);
      assert.ok(distinct(heights) >= 5 && near(heights[heights.length - 1], BOX + 4), `the bar of ${what} is seen growing across the lane`);
    } else assert.equal(heights.length, 0, `${what} has no cut`);
    assert.ok(firstWords > lastBox, `the outcome of ${what} comes after its last box is in`);
    rising(words, `the outcome of ${what}`);
    assert.ok(distinct(words) >= 5 && near(words[words.length - 1], BLOCK_Y[lane.index]), `the outcome of ${what} drops into place`);
  }
});

test('the cost labels and the guards alone drop in while the bars grow, and the practice line drops in', () => {
  const lines = [
    ['cost', (item) => item.text === 'the three questions together', 302],
    ['cost', (item) => item.text === 'model calls, as shipped', 320],
    ['cost', (item) => item.text === 'model calls with one guard only', 302],
    ['cost', (item) => item.text.startsWith('the cap alone: '), 320],
    ['practice', (item) => item.text.startsWith('practice: warn once'), 410],
  ];
  for (const [kind, which, rest] of lines) {
    const heights = [];
    for (const t of momentsOf(timeline, kind, 0.02)) {
      const item = visible(drawnAt(t)).find(which);
      if (item) heights.push(item.y);
    }
    rising(heights, `${kind}: a line`);
    assert.ok(distinct(heights) >= 5 && near(heights[heights.length - 1], rest), `${kind}: a line drops into place`);
  }
  const widths = [];
  for (const t of momentsOf(timeline, 'cost', 0.02)) {
    const bar = drawnAt(t).rects.find((item) => near(item.x, 210) && near(item.y, 311) && item.color === COLOR.amber);
    if (bar) widths.push(bar.w);
  }
  rising(widths, 'the bar of model calls as shipped');
  assert.ok(distinct(widths) >= 8 && near(widths[widths.length - 1], 332), 'the bar is seen growing to full width');
});

// ---------------------------------------------------------- further inputs

// After each rest the figure replays two further sets of questions (alternate-inputs.json): a gateway that cuts a
// request off at call 25 with a cap of 7, and a gateway at call 35 with a cap of 10. Their traces
// (alternate-traces.json) are what the Python suite derives from the real functions. The tests below hold each to
// what the lesson's own questions are held to, against what is found here apart from the model: the boxes of every
// lane and the arguments of every call, read off the input, and the totals, from the cap, the gateway and the number
// of orders the third question lists.
import { createHash } from 'node:crypto';
import { frame } from './helpers/lesson-motion.mjs';
import { EMAIL_MAX, STEPS_MIN, STEPS_MAX, GATEWAY_MAX } from '../scenarios/stop-agent-loop-on-repeated-calls/visuals/agentLoopModel.js';

const alternateInputs = read('../scenarios/stop-agent-loop-on-repeated-calls/python/fixtures/alternate-inputs.json');
const alternateTraces = read('../scenarios/stop-agent-loop-on-repeated-calls/python/fixtures/alternate-traces.json');
const replayOf = (input, stored, label) => {
  const built = buildTrace(input);
  const laid = buildTimeline(built, input);
  return { label, data: input, trace: built, stored, timeline: laid, at: (seconds) => sceneAt(laid, built, input, seconds) };
};
const lessonReplay = replayOf(data, expected, "the lesson's questions");
const FURTHER_LABELS = ['a gateway at 25 and a cap of 7', 'a gateway at 35 and a cap of 10'];
const further = () => alternateInputs.map((input, index) => replayOf(input, alternateTraces[index], FURTHER_LABELS[index]));
const drawnFor = (replay, seconds) => frame(W, H, replay.at, drawScene, seconds);
// What drawScene leaves on a canvas at a moment. A style read back is the style last set, as on a real canvas: the
// model outlines an answer and a repeat in the color it fills them with, ctx.fillStyle, which the shared recorder
// cannot read back.
const canvasAt = (replay, seconds) => {
  const state = { globalAlpha: 1 };
  const out = { rects: [], strokes: [], texts: [] };
  const methods = {
    fillRect: (x, y, w, h) => out.rects.push({ x, y, w, h, color: state.fillStyle, alpha: state.globalAlpha }),
    strokeRect: (x, y, w, h) => out.strokes.push({ x, y, w, h, color: state.strokeStyle, alpha: state.globalAlpha }),
    fillText: (text, x, y) => out.texts.push({ text: String(text), x, y, color: state.fillStyle, alpha: state.globalAlpha, align: state.textAlign, font: state.font }),
  };
  const ctx = new Proxy({}, {
    get: (target, key) => (key === 'canvas' ? { width: W, height: H } : (Object.hasOwn(state, key) ? state[key] : (methods[key] || (() => undefined)))),
    set: (target, key, value) => { state[key] = value; return true; },
  });
  drawScene(ctx, replay.at(seconds));
  return out;
};
const beatIn = (replay, kind) => replay.timeline.beats.find((beat) => beat.kind === kind);
const BG = '#0d1119';                 // the background, in which the letters of the filled boxes are written
const grouped = (count) => count.toLocaleString('en-US');
const plural = (count, noun) => `${count} ${noun}${count === 1 ? '' : 's'}`;
const pairs = (count) => count * (count - 1) / 2;
const marksOf = (gateway) => [1, ...Array.from({ length: Math.floor(gateway / 5) }, (_, index) => 5 * (index + 1))];

// What an input's three questions come to, read off the input alone: the first lists one order in the store, the
// second one order that is gone, and the third orders that are all gone, so the boxes of each lane, the argument of
// each call and every total follow from the cap, the gateway and the orders the third question lists.
const studyOf = (input) => {
  const { questions, index, orders, maxSteps: cap, hardStop: gateway } = input;
  const [healthy, stuck, wandering] = questions;
  const found = index[healthy][0];
  const gone = index[stuck][0];
  const listed = index[wandering];
  const n = listed.length;
  const fill = (word, count) => Array(count).fill(word);
  return {
    found, gone, listed, n, status: orders[found], answer: `Order ${found}: ${orders[found]}.`,
    lanes: [
      [['f:call', 'g:call', 'A:answer'], ['f:call', 'g:call', 'A:answer']],
      [['f:call', 'g:call', ...fill('g:repeat', gateway - 2)], ['f:call', 'g:call', 'g:refused']],
      [['f:call', ...fill('g:call', n), ...fill('g:repeat', gateway - 1 - n)], ['f:call', ...fill('g:call', cap - 1)]],
    ],
    // The argument of every call that ran, as shipped and with guards: a refused call does not run.
    arguments: [
      [[healthy, found], [healthy, found]],
      [[stuck, ...fill(gone, gateway - 1)], [stuck, gone]],
      [[wandering, ...listed, ...fill(listed[n - 1], gateway - 1 - n)], [wandering, ...listed.slice(0, cap - 1)]],
    ],
    calls: [[3, 3], [gateway, 3], [gateway, cap]],
    total: { shipped: 3 + 2 * gateway, guarded: 6 + cap, shippedRead: 3 + 2 * pairs(gateway), guardedRead: 6 + pairs(cap) },
    alone: { cap: 3 + 2 * cap, repeatCheck: 8 + n },
  };
};

// The eight captions, written here from the input alone.
const captionsFor = (input) => {
  const s = studyOf(input);
  const [healthy, stuck, wandering] = input.questions;
  return [
    `An agent loop: the model picks a tool call, the loop runs it, the result joins the history, and the model is called again. Three questions follow, on a scale of model calls that ends at ${input.hardStop}.`,
    `For ${healthy} the model finds the order, reads it, and answers at call 3. Nothing here needs a guard, and the guarded loop does exactly the same.`,
    `For ${stuck} the index lists order ${s.gone}, which is gone. The model is told not found and asks again. As shipped that makes ${input.hardStop - 1} calls for the same order, until the gateway cuts it off at call ${input.hardStop}.`,
    `The guarded loop keeps a set of the calls it has made. Model call 3 asks for get_order ${s.gone} again. That call is in the set, so the loop stops there.`,
    `For ${wandering} the index lists ${s.n} orders that are gone, and the model tries them one after another. No call repeats until all ${s.n} have failed. As shipped, this request also runs to call ${input.hardStop}.`,
    `A set cannot help while every call is new. The cap can: the guarded loop stops after ${input.maxSteps} model calls, whatever the model does.`,
    `Together the three questions cost ${s.total.shipped} model calls as shipped, and ${s.total.guarded} with the guards. A model call reads every result before it: ${grouped(s.total.shippedRead)} results read, against ${s.total.guardedRead}.`,
    'Practice variation: warn the model once before stopping. A model that listens to the warning then ends with an answer, at call 4.',
  ];
};

// The rows of the totals: what each says, its value, the value of its full bar, its line, and its color.
const costRows = (s) => [
  ['model calls, as shipped', s.total.shipped, s.total.shipped, 320, COLOR.amber], ['model calls, with guards', s.total.guarded, s.total.shipped, 338, COLOR.green],
  ['results read, as shipped', s.total.shippedRead, s.total.shippedRead, 360, COLOR.amber], ['results read, with guards', s.total.guardedRead, s.total.shippedRead, 378, COLOR.green]];

// Every text of the finished picture, written here from the input alone: what it says, where it stands, its color.
const finishedTextsFor = (input) => {
  const s = studyOf(input);
  const { maxSteps: cap, hardStop: gateway } = input;
  const texts = [['one box for each model call: what the loop did with the action the model picked', LEFT, 36, COLOR.ink]];
  const outcomes = [
    ['shipped: answered at call 3', 'guarded: answered at call 3'],
    [`shipped: cut off at call ${gateway}, the same order ${gateway - 1} times`, 'guarded: stopped at call 3, a repeated call'],
    [`shipped: cut off at call ${gateway}, ${s.n} orders and ${plural(gateway - 1 - s.n, 'repeat')}`, `guarded: stopped at call ${cap}, out of steps`],
  ];
  input.questions.forEach((question, index) => {
    const y = BLOCK_Y[index];
    texts.push([question, LEFT, y, COLOR.ink], ['as shipped', LEFT, y + 20, COLOR.amber], ['with guards', LEFT, y + 42, COLOR.green],
      [outcomes[index][0], 150, y, COLOR.amber], [outcomes[index][1], 520, y, COLOR.green]);
    s.lanes[index].forEach((words, which) => words.forEach((word, position) => {
      const [letter, kind] = word.split(':');
      texts.push([letter, LANE_X + position * PITCH + BOX / 2, y + (which ? 30 : 8) + 12, kind === 'call' ? COLOR.dim : (kind === 'refused' ? COLOR.red : BG)]);
    }));
  });
  texts.push([s.answer, LANE_X + 3 * PITCH + 6, BLOCK_Y[0] + 20, COLOR.dim], [s.answer, LANE_X + 3 * PITCH + 6, BLOCK_Y[0] + 42, COLOR.dim],
    ['the loop stops: this call is in the set', LANE_X + 3 * PITCH + 6, BLOCK_Y[1] + 42, COLOR.green],
    [`the loop stops: ${cap} steps are the cap`, LANE_X + cap * PITCH + 10, BLOCK_Y[2] + 42, COLOR.green], ['model call', LEFT, 274, COLOR.dim],
    ...marksOf(gateway).map((call) => [String(call), LANE_X + (call - 1) * PITCH + BOX / 2, 274, COLOR.dim]),
    ['the three questions together', LEFT, 302, COLOR.ink]);
  for (const [text, value, most, y, color] of costRows(s)) texts.push([text, LEFT, y, color], [grouped(value), 218 + Math.max(2, 332 * value / most), y, color]);
  texts.push(['model calls with one guard only', 640, 302, COLOR.ink], [`the cap alone: ${s.alone.cap}`, 640, 320, COLOR.dim],
    [`the repeat check alone: ${s.alone.repeatCheck}`, 640, 338, COLOR.dim], [`both: ${s.total.guarded}`, 640, 356, COLOR.green],
    [`practice: warn once before stopping. A model that listens then answers at call 4: I could not find order ${s.gone}.`, LEFT, 410, COLOR.amber],
    ['f', LEFT + BOX / 2, 442, COLOR.dim], ['find_orders', LEFT + 22, 442, COLOR.dim], ['g', 148, 442, COLOR.dim], ['get_order', 162, 442, COLOR.dim],
    ['A', 248, 442, BG], ['the answer', 262, 442, COLOR.dim], ['g', 354, 442, BG], ['a call that ran before, run again', 368, 442, COLOR.dim],
    ['g', 608, 442, COLOR.red], ['a repeat the guard refused', 622, 442, COLOR.dim],
    ['the cap bounds every request, and the set ends a stuck one long before the cap', LEFT, 468, COLOR.dim]);
  return texts;
};

// Every filled and outlined box of the finished picture, from the input alone: the background, a box for every model
// call (a refused one only outlined), the red bar of every cut, the four bars of the totals, and the key.
const finishedShapesFor = (input) => {
  const s = studyOf(input);
  const rects = [[0, 0, W, H, BG]];
  const strokes = [];
  const fills = { call: COLOR.cell, answer: COLOR.green, repeat: COLOR.red };
  const edges = { call: COLOR.line, answer: COLOR.green, repeat: COLOR.red, refused: COLOR.red };
  const boxed = (x, y, kind) => {
    if (kind !== 'refused') rects.push([x, y, BOX, BOX, fills[kind]]);
    strokes.push([x + 0.5, y + 0.5, BOX - 1, BOX - 1, edges[kind]]);
  };
  s.lanes.forEach((loops, index) => loops.forEach((words, which) => {
    const top = BLOCK_Y[index] + (which ? 30 : 8);
    words.forEach((word, position) => boxed(LANE_X + position * PITCH, top, word.split(':')[1]));
    if ((index > 0 && which === 0) || (index === 2 && which === 1)) rects.push([LANE_X + words.length * PITCH - 1, top - 2, 3, BOX + 4, COLOR.red]);
  }));
  for (const [, value, most, y, color] of costRows(s)) rects.push([210, y - 9, Math.max(2, 332 * value / most), 10, color]);
  [[LEFT, 'call'], [140, 'call'], [240, 'answer'], [346, 'repeat'], [600, 'refused']].forEach(([x, kind]) => boxed(x, 430, kind));
  return { rects, strokes };
};
const byText = (a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] - b[1] || a[2] - b[2]);
const sameTexts = (drawn, wanted, what) => {
  const got = drawn.map((item) => [item.text, item.x, item.y, item.color]).sort(byText);
  const want = [...wanted].sort(byText);
  assert.deepEqual(got.map(([text, , , color]) => [text, color]), want.map(([text, , , color]) => [text, color]), `${what}: the texts and their colors`);
  got.forEach(([text, x, y], index) => assert.ok(near(x, want[index][1], 1e-6) && near(y, want[index][2], 1e-6), `${what}: "${text}" stands at ${want[index][1]}, ${want[index][2]}`));
};
const byPlace = (a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2] || a[3] - b[3] || (a[4] < b[4] ? -1 : a[4] > b[4] ? 1 : 0);
const sameShapes = (drawn, wanted, what) => {
  for (const kind of ['rects', 'strokes']) {
    const got = drawn[kind].map((item) => [item.x, item.y, item.w, item.h, item.color]).sort(byPlace);
    const want = [...wanted[kind]].sort(byPlace);
    assert.equal(got.length, want.length, `${what}: ${want.length} ${kind}`);
    got.forEach((item, index) => assert.ok(item.slice(0, 4).every((value, at) => near(value, want[index][at], 1e-6)) && item[4] === want[index][4],
      `${what}: ${kind} ${JSON.stringify(item)} is ${JSON.stringify(want[index])}`));
  }
};
const sizeOf = (font) => Number(/([0-9.]+)px/.exec(font)[1]);
// A text's box as the audits measure it: 0.6 em a character, from 0.78 of its size above the baseline to 0.22 below.
const boxOf = (item) => {
  const width = item.text.length * 0.6 * sizeOf(item.font);
  const left = item.align === 'center' ? item.x - width / 2 : (item.align === 'right' ? item.x - width : item.x);
  return { text: item.text, left, right: left + width, top: item.y - 0.78 * sizeOf(item.font), bottom: item.y + 0.22 * sizeOf(item.font) };
};
const clear = (a, b) => a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top;
const onCanvas = (box) => box.left >= 0 && box.right <= W && box.top >= 0 && box.bottom <= H;
// At the end of each step every text that is shown keeps on the canvas, and no two touch.
const keepsApart = (replay, what) => {
  for (const beat of replay.timeline.beats) {
    const still = drawnFor(replay, beat.start + beat.duration - 0.01).texts.filter((item) => item.alpha > 0).map(boxOf);
    for (const box of still) assert.ok(onCanvas(box), `${what}, end of ${beat.kind}: "${box.text}" on the canvas`);
    still.forEach((one, index) => still.slice(index + 1).forEach((other) => assert.ok(clear(one, other), `${what}, end of ${beat.kind}: "${one.text}" and "${other.text}" do not touch`)));
  }
};
// Every frame, every 0.1 s, as the list of what drawScene does to the canvas, numbers to six decimals, a style read
// back as the style last set: its digest.
const digestOf = (replay) => {
  const hash = createHash('sha256');
  for (let t = 0; t <= replay.timeline.duration + 1e-9; t += 0.1) {
    const calls = [];
    const state = {};
    const ctx = new Proxy({}, {
      get: (target, key) => (key === 'canvas' ? { width: W, height: H } : (Object.hasOwn(state, key) ? state[key]
        : (...args) => { calls.push(`${String(key)}(${args.map((x) => (typeof x === 'number' ? x.toFixed(6) : JSON.stringify(x))).join(',')})`); })),
      set: (target, key, value) => { state[key] = value; calls.push(`${String(key)}=${JSON.stringify(value)}`); return true; },
    });
    drawScene(ctx, replay.at(t));
    hash.update(`${calls.join(';')}\n`);
  }
  return hash.digest('hex');
};
const lettersOf = (boxes) => boxes.map((item) => `${item.letter}:${item.kind}`);

const PUBLISHED = [
  "An agent loop: the model picks a tool call, the loop runs it, the result joins the history, and the model is called again. Three questions follow, on a scale of model calls that ends at 40.",
  "For ana@example.com the model finds the order, reads it, and answers at call 3. Nothing here needs a guard, and the guarded loop does exactly the same.",
  "For ben@example.com the index lists order A-99, which is gone. The model is told not found and asks again. As shipped that makes 39 calls for the same order, until the gateway cuts it off at call 40.",
  "The guarded loop keeps a set of the calls it has made. Model call 3 asks for get_order A-99 again. That call is in the set, so the loop stops there.",
  "For cy@example.com the index lists 12 orders that are gone, and the model tries them one after another. No call repeats until all 12 have failed. As shipped, this request also runs to call 40.",
  "A set cannot help while every call is new. The cap can: the guarded loop stops after 8 model calls, whatever the model does.",
  "Together the three questions cost 83 model calls as shipped, and 14 with the guards. A model call reads every result before it: 1,563 results read, against 34.",
  "Practice variation: warn the model once before stopping. A model that listens to the warning then ends with an answer, at call 4.",
];
const PUBLISHED_TEXTS = [
  ["one box for each model call: what the loop did with the action the model picked",28,36,"#e9edf6"],
  ["ana@example.com",28,66,"#e9edf6"],
  ["as shipped",28,86,"#f0b94b"],
  ["with guards",28,108,"#62d98a"],
  ["shipped: answered at call 3",150,66,"#f0b94b"],
  ["Order A-17: shipped on May 2.",175,86,"#9aa5bd"],
  ["guarded: answered at call 3",520,66,"#62d98a"],
  ["Order A-17: shipped on May 2.",175,108,"#9aa5bd"],
  ["ben@example.com",28,138,"#e9edf6"],
  ["as shipped",28,158,"#f0b94b"],
  ["with guards",28,180,"#62d98a"],
  ["shipped: cut off at call 40, the same order 39 times",150,138,"#f0b94b"],
  ["guarded: stopped at call 3, a repeated call",520,138,"#62d98a"],
  ["the loop stops: this call is in the set",175,180,"#62d98a"],
  ["cy@example.com",28,210,"#e9edf6"],
  ["as shipped",28,230,"#f0b94b"],
  ["with guards",28,252,"#62d98a"],
  ["shipped: cut off at call 40, 12 orders and 27 repeats",150,210,"#f0b94b"],
  ["guarded: stopped at call 8, out of steps",520,210,"#62d98a"],
  ["the loop stops: 8 steps are the cap",274,252,"#62d98a"],
  ["model call",28,274,"#9aa5bd"],
  ["1",120,274,"#9aa5bd"],
  ["5",196,274,"#9aa5bd"],
  ["10",291,274,"#9aa5bd"],
  ["15",386,274,"#9aa5bd"],
  ["20",481,274,"#9aa5bd"],
  ["25",576,274,"#9aa5bd"],
  ["30",671,274,"#9aa5bd"],
  ["35",766,274,"#9aa5bd"],
  ["40",861,274,"#9aa5bd"],
  ["the three questions together",28,302,"#e9edf6"],
  ["model calls, as shipped",28,320,"#f0b94b"],
  ["83",550,320,"#f0b94b"],
  ["model calls, with guards",28,338,"#62d98a"],
  ["14",274,338,"#62d98a"],
  ["results read, as shipped",28,360,"#f0b94b"],
  ["1,563",550,360,"#f0b94b"],
  ["results read, with guards",28,378,"#62d98a"],
  ["34",225.22,378,"#62d98a"],
  ["model calls with one guard only",640,302,"#e9edf6"],
  ["the cap alone: 19",640,320,"#9aa5bd"],
  ["the repeat check alone: 20",640,338,"#9aa5bd"],
  ["both: 14",640,356,"#62d98a"],
  ["practice: warn once before stopping. A model that listens then answers at call 4: I could not find order A-99.",28,410,"#f0b94b"],
  ["find_orders",50,442,"#9aa5bd"],
  ["get_order",162,442,"#9aa5bd"],
  ["the answer",262,442,"#9aa5bd"],
  ["a call that ran before, run again",368,442,"#9aa5bd"],
  ["a repeat the guard refused",622,442,"#9aa5bd"],
  ["the cap bounds every request, and the set ends a stuck one long before the cap",28,468,"#9aa5bd"],
];
const PUBLISHED_DIGEST = '22481fea59c86a099063b1c3176ea56462b32419eeefaa077f2a5a78c5f0765c';
const FURTHER_CAPTIONS = [
  [
    "An agent loop: the model picks a tool call, the loop runs it, the result joins the history, and the model is called again. Three questions follow, on a scale of model calls that ends at 25.",
    "For eve@example.com the model finds the order, reads it, and answers at call 3. Nothing here needs a guard, and the guarded loop does exactly the same.",
    "For finn@example.com the index lists order C-50, which is gone. The model is told not found and asks again. As shipped that makes 24 calls for the same order, until the gateway cuts it off at call 25.",
    "The guarded loop keeps a set of the calls it has made. Model call 3 asks for get_order C-50 again. That call is in the set, so the loop stops there.",
    "For gus@example.com the index lists 7 orders that are gone, and the model tries them one after another. No call repeats until all 7 have failed. As shipped, this request also runs to call 25.",
    "A set cannot help while every call is new. The cap can: the guarded loop stops after 7 model calls, whatever the model does.",
    "Together the three questions cost 53 model calls as shipped, and 13 with the guards. A model call reads every result before it: 603 results read, against 27.",
    "Practice variation: warn the model once before stopping. A model that listens to the warning then ends with an answer, at call 4.",
  ],
  [
    "An agent loop: the model picks a tool call, the loop runs it, the result joins the history, and the model is called again. Three questions follow, on a scale of model calls that ends at 35.",
    "For hal@example.com the model finds the order, reads it, and answers at call 3. Nothing here needs a guard, and the guarded loop does exactly the same.",
    "For ida@example.com the index lists order E-404, which is gone. The model is told not found and asks again. As shipped that makes 34 calls for the same order, until the gateway cuts it off at call 35.",
    "The guarded loop keeps a set of the calls it has made. Model call 3 asks for get_order E-404 again. That call is in the set, so the loop stops there.",
    "For jo@example.com the index lists 20 orders that are gone, and the model tries them one after another. No call repeats until all 20 have failed. As shipped, this request also runs to call 35.",
    "A set cannot help while every call is new. The cap can: the guarded loop stops after 10 model calls, whatever the model does.",
    "Together the three questions cost 73 model calls as shipped, and 16 with the guards. A model call reads every result before it: 1,193 results read, against 51.",
    "Practice variation: warn the model once before stopping. A model that listens to the warning then ends with an answer, at call 4.",
  ],
];
const REFUSALS = {
  "an input without the cap":
    "the input is an object of exactly orders, index, questions, maxSteps and hardStop",
  "an input with a field more":
    "the input is an object of exactly orders, index, questions, maxSteps and hardStop",
  "an input whose cap is named max_steps":
    "the input is an object of exactly orders, index, questions, maxSteps and hardStop",
  "an input that is a list":
    "the input is an object of exactly orders, index, questions, maxSteps and hardStop",
  "no input at all":
    "the input is an object of exactly orders, index, questions, maxSteps and hardStop",
  "orders that are a list of statuses":
    "the orders are [\"shipped on May 2\",\"refunded on May 9\"]: an object from order numbers, of letters, digits and hyphens, to the status of each",
  "an order number with a space":
    "the orders are {\"A 17\":\"shipped on May 2\",\"A-21\":\"refunded on May 9\"}: an object from order numbers, of letters, digits and hyphens, to the status of each",
  "an empty order number":
    "the orders are {\"\":\"shipped on May 2\",\"A-17\":\"shipped on May 2\",\"A-21\":\"refunded on May 9\"}: an object from order numbers, of letters, digits and hyphens, to the status of each",
  "a status that is not text":
    "the orders are {\"A-17\":17,\"A-21\":\"refunded on May 9\"}: an object from order numbers, of letters, digits and hyphens, to the status of each",
  "an index that is a list":
    "the index is [[\"A-17\"],[\"A-99\"],[\"B-1\",\"B-2\",\"B-3\",\"B-4\",\"B-5\",\"B-6\",\"B-7\",\"B-8\",\"B-9\",\"B-10\",\"B-11\",\"B-12\"]]: an object from email addresses to the lists of order numbers it holds for them",
  "an index that lists an order number with a slash":
    "the index is {\"ana@example.com\":[\"A/17\"],\"ben@example.com\":[\"A-99\"],\"cy@example.com\":[\"B-1\",\"B-2\",\"B-3\",\"B-4\",\"B-5\",\"B-6\",\"B-7\",\"B-8\",\"B-9\",\"B-10\",\"B-11\",\"B-12\"]}: an object from email addresses to the lists of order numbers it holds for them",
  "an index whose orders are one text":
    "the index is {\"ana@example.com\":\"A-17\",\"ben@example.com\":[\"A-99\"],\"cy@example.com\":[\"B-1\",\"B-2\",\"B-3\",\"B-4\",\"B-5\",\"B-6\",\"B-7\",\"B-8\",\"B-9\",\"B-10\",\"B-11\",\"B-12\"]}: an object from email addresses to the lists of order numbers it holds for them",
  "an index that lists numbers":
    "the index is {\"ana@example.com\":[\"A-17\"],\"ben@example.com\":[\"A-99\"],\"cy@example.com\":[1,2,3,4,5,6,7,8,9,10,11,12]}: an object from email addresses to the lists of order numbers it holds for them",
  "questions that are one word of three letters":
    "the questions are \"ana\": three different email addresses that the index lists, each of at most 19 characters, so that it ends short of the outcomes of its lanes at 150 px",
  "two questions":
    "the questions are [\"ana@example.com\",\"ben@example.com\"]: three different email addresses that the index lists, each of at most 19 characters, so that it ends short of the outcomes of its lanes at 150 px",
  "four questions":
    "the questions are [\"ana@example.com\",\"ben@example.com\",\"cy@example.com\",\"dee@example.com\"]: three different email addresses that the index lists, each of at most 19 characters, so that it ends short of the outcomes of its lanes at 150 px",
  "four questions, the fourth asking again what the first asks":
    "the questions are [\"ana@example.com\",\"ben@example.com\",\"cy@example.com\",\"ana@example.com\"]: three different email addresses that the index lists, each of at most 19 characters, so that it ends short of the outcomes of its lanes at 150 px",
  "the same question twice":
    "the questions are [\"ana@example.com\",\"ana@example.com\",\"cy@example.com\"]: three different email addresses that the index lists, each of at most 19 characters, so that it ends short of the outcomes of its lanes at 150 px",
  "a question of twenty characters":
    "the questions are [\"annabell@example.com\",\"ben@example.com\",\"cy@example.com\"]: three different email addresses that the index lists, each of at most 19 characters, so that it ends short of the outcomes of its lanes at 150 px",
  "a question that is not an email address":
    "the questions are [\"ana\",\"ben@example.com\",\"cy@example.com\"]: three different email addresses that the index lists, each of at most 19 characters, so that it ends short of the outcomes of its lanes at 150 px",
  "a question with a space":
    "the questions are [\"ana @example.com\",\"ben@example.com\",\"cy@example.com\"]: three different email addresses that the index lists, each of at most 19 characters, so that it ends short of the outcomes of its lanes at 150 px",
  "a question with two at signs":
    "the questions are [\"ana@b@example.com\",\"ben@example.com\",\"cy@example.com\"]: three different email addresses that the index lists, each of at most 19 characters, so that it ends short of the outcomes of its lanes at 150 px",
  "a question the index does not list":
    "the questions are [\"ana@example.com\",\"ben@example.com\",\"dee@example.com\"]: three different email addresses that the index lists, each of at most 19 characters, so that it ends short of the outcomes of its lanes at 150 px",
  "a question that is not text":
    "the questions are [\"ana@example.com\",\"ben@example.com\",7]: three different email addresses that the index lists, each of at most 19 characters, so that it ends short of the outcomes of its lanes at 150 px",
  "a question in a list of its own":
    "the questions are [[\"ana@example.com\"],\"ben@example.com\",\"cy@example.com\"]: three different email addresses that the index lists, each of at most 19 characters, so that it ends short of the outcomes of its lanes at 150 px",
  "a cap of five":
    "the cap is 5 steps: a whole number from 6, so that the set ends a stuck request at half the cap or sooner, to 27, so that the words of the cap end inside the margin at 872 px",
  "a cap of twenty-eight":
    "the cap is 28 steps: a whole number from 6, so that the set ends a stuck request at half the cap or sooner, to 27, so that the words of the cap end inside the margin at 872 px",
  "a cap that is not whole":
    "the cap is 8.5 steps: a whole number from 6, so that the set ends a stuck request at half the cap or sooner, to 27, so that the words of the cap end inside the margin at 872 px",
  "a cap written as text":
    "the cap is \"8\" steps: a whole number from 6, so that the set ends a stuck request at half the cap or sooner, to 27, so that the words of the cap end inside the margin at 872 px",
  "a cap of true":
    "the cap is true steps: a whole number from 6, so that the set ends a stuck request at half the cap or sooner, to 27, so that the words of the cap end inside the margin at 872 px",
  "a gateway at forty-five":
    "the gateway cuts a request off at call 45: the scale of model calls is marked at every fifth call up to it, and a mark past 40 would stand past the canvas",
  "a gateway at thirty-eight":
    "the gateway cuts a request off at call 38: the scale of model calls is marked at every fifth call up to it, and a mark past 40 would stand past the canvas",
  "a gateway written as text":
    "the gateway cuts a request off at call \"40\": the scale of model calls is marked at every fifth call up to it, and a mark past 40 would stand past the canvas",
  "a gateway that is not whole":
    "the gateway cuts a request off at call 40.5: the scale of model calls is marked at every fifth call up to it, and a mark past 40 would stand past the canvas",
  "a first question with two orders":
    "ana@example.com lists [\"A-17\",\"A-21\"]: the captions say the model finds its one order in the store, reads it, and answers",
  "a first question whose order is gone":
    "ana@example.com lists [\"A-98\"]: the captions say the model finds its one order in the store, reads it, and answers",
  "a first question with no orders":
    "ana@example.com lists []: the captions say the model finds its one order in the store, reads it, and answers",
  "a first question that lists constructor, which the store does not hold":
    "ana@example.com lists [\"constructor\"]: the captions say the model finds its one order in the store, reads it, and answers",
  "a status that says not found":
    "the status of A-17 is \"not found at the depot\": the answer prints it, as printable text with no space around it, and a status that says not found would send the model asking again",
  "a status with a space after it":
    "the status of A-17 is \"shipped on May 2 \": the answer prints it, as printable text with no space around it, and a status that says not found would send the model asking again",
  "an empty status":
    "the status of A-17 is \"\": the answer prints it, as printable text with no space around it, and a status that says not found would send the model asking again",
  "a status on two lines":
    "the status of A-17 is \"shipped on\\nMay 2\": the answer prints it, as printable text with no space around it, and a status that says not found would send the model asking again",
  "a status with a letter outside ASCII":
    "the status of A-17 is \"expédié le 2 mai\": the answer prints it, as printable text with no space around it, and a status that says not found would send the model asking again",
  "a second question with two orders":
    "ben@example.com lists [\"A-99\",\"A-98\"]: the captions say it lists one order, which is gone from the store",
  "a second question whose order is in the store":
    "ben@example.com lists [\"A-21\"]: the captions say it lists one order, which is gone from the store",
  "a second question with no orders":
    "ben@example.com lists []: the captions say it lists one order, which is gone from the store",
  "a third question that lists an order twice":
    "cy@example.com lists [\"B-1\",\"B-2\",\"B-3\",\"B-4\",\"B-5\",\"B-6\",\"B-7\",\"B-8\",\"B-9\",\"B-10\",\"B-11\",\"B-1\"]: the captions say every order it lists is gone, and the model tries each in turn",
  "a third question that lists an order in the store":
    "cy@example.com lists [\"B-1\",\"B-2\",\"B-3\",\"B-4\",\"B-5\",\"B-6\",\"B-7\",\"B-8\",\"B-9\",\"B-10\",\"B-11\",\"A-21\"]: the captions say every order it lists is gone, and the model tries each in turn",
  "a third question two orders short of the cap":
    "cy@example.com lists 6 orders: the guarded loop would stop before its cap of 8, and the captions say the cap stops it while every call is new",
  "a third question with no orders":
    "cy@example.com lists 0 orders: the guarded loop would stop before its cap of 8, and the captions say the cap stops it while every call is new",
  "a third question with one order":
    "cy@example.com lists 1 order: the guarded loop would stop before its cap of 8, and the captions say the cap stops it while every call is new",
  "a third question one order past the gateway":
    "cy@example.com lists 39 orders: as shipped, the loop would not try them all and repeat one before the gateway cuts it off at call 40, as the captions say it does",
  "a gateway at zero":
    "cy@example.com lists 12 orders: as shipped, the loop would not try them all and repeat one before the gateway cuts it off at call 0, as the captions say it does",
  "a gateway at minus five":
    "cy@example.com lists 12 orders: as shipped, the loop would not try them all and repeat one before the gateway cuts it off at call -5, as the captions say it does",
  "an answer one character longer":
    "the answer \"Order A-17: shipped on May 2 from the north depot and left with a neighbour at number 12 after two tries at it.\" would end at 874.3 px, past the margin at 872",
  "a practice line one character longer":
    "the practice line would end at 872.2 px, past the margin at 872",
  "several limits at once":
    "the cap is 5 steps: a whole number from 6, so that the set ends a stuck request at half the cap or sooner, to 27, so that the words of the cap end inside the margin at 872 px",
};

test('the further inputs replay what the Python solution traces, and their lanes, calls and totals are those found apart from the model', () => {
  assert.equal(alternateInputs.length, 2);
  for (const replay of [lessonReplay, ...further()]) {
    assert.deepEqual(replay.trace, replay.stored, `${replay.label}: the trace is the Python suite's`);
    const s = studyOf(replay.data);
    replay.trace.questions.forEach((entry, index) => {
      const runs = [entry.shipped, entry.guarded];
      assert.deepEqual(runs.map((run) => lettersOf(boxesOf(run))), s.lanes[index], `${replay.label}: the boxes of question ${index + 1}`);
      assert.deepEqual(runs.map((run) => run.steps.map((step) => step.argument)), s.arguments[index], `${replay.label}: the calls of question ${index + 1}`);
      assert.deepEqual(runs.map((run) => run.modelCalls), s.calls[index], `${replay.label}: the model calls of question ${index + 1}`);
      // find_orders returns what the index lists, every call of a missing order returns not found, and the call of
      // the order found returns its status
      for (const run of runs) {
        assert.equal(run.steps[0].result, replay.data.index[entry.question].join(', '));
        run.steps.slice(1).forEach((step) => assert.equal(step.result, index ? 'not found' : s.status));
      }
    });
    assert.deepEqual(replay.trace.questions[0].shipped.detail, s.answer);
    assert.deepEqual(replay.trace.total, s.total, `${replay.label}: the totals`);
    assert.deepEqual(replay.trace.alone, s.alone, `${replay.label}: each guard by itself`);
    assert.deepEqual([replay.trace.practice.listening.stopped, replay.trace.practice.listening.modelCalls, replay.trace.practice.listening.detail,
      replay.trace.practice.stubborn.stopped, replay.trace.practice.stubborn.modelCalls], ['answered', 4, `I could not find order ${s.gone}.`, 'repeated call', 4]);
  }
});

test("the further inputs leave the lesson's own figure exactly as published", () => {
  assert.deepEqual(timeline.beats.map((beat) => beat.caption), PUBLISHED);
  const end = drawnFor(lessonReplay, timeline.duration);
  assert.deepEqual(end.texts.filter((item) => !['f', 'g', 'A'].includes(item.text)).map((item) => [item.text, Math.round(item.x * 100) / 100, item.y, item.color]), PUBLISHED_TEXTS);
  assert.equal(digestOf(lessonReplay), PUBLISHED_DIGEST, 'every frame, every 0.1 s, draws what the published model drew');
});

test("each further input is other questions than the lesson's: its addresses, its store, its cap, its gateway and the orders its third question lists", () => {
  const replays = [lessonReplay, ...further()];
  const features = (replay) => [replay.data.questions.join(' '), Object.keys(replay.data.orders).join(' '), replay.data.maxSteps, replay.data.hardStop,
    replay.data.index[replay.data.questions[2]].length, replay.data.index[replay.data.questions[1]][0]];
  const seen = replays.map(features);
  seen.forEach((one, first) => seen.slice(first + 1).forEach((other, offset) => one.forEach((value, which) => assert.notEqual(value, other[which],
    `${replays[first].label} and ${replays[first + 1 + offset].label} differ in feature ${which}`))));
  assert.deepEqual(seen.map(([, , cap, gateway, listed]) => [cap, gateway, listed]), [[8, 40, 12], [7, 25, 7], [10, 35, 20]]);
  // Which guard does more by itself depends on the questions: in the lesson's own the cap, by one model call; in the
  // first further input the repeat check, by two; in the second the cap, by five. Both together beat either.
  assert.deepEqual(replays.map((replay) => [replay.trace.alone.cap, replay.trace.alone.repeatCheck, replay.trace.total.guarded]), [[19, 20, 14], [17, 15, 13], [23, 28, 16]]);
  for (const replay of replays) assert.ok(replay.trace.total.guarded < Math.min(replay.trace.alone.cap, replay.trace.alone.repeatCheck));
});

test('each further input states what was measured in its captions, at a reading pace, and keeps the published steps and their lengths', () => {
  further().forEach((replay, index) => {
    const captions = replay.timeline.beats.map((beat) => beat.caption);
    assert.deepEqual(captions, FURTHER_CAPTIONS[index], replay.label);
    assert.deepEqual(captions, captionsFor(replay.data), `${replay.label}: the captions are those its questions give`);
    for (const beat of replay.timeline.beats) {
      assert.ok(beat.caption.length / beat.duration <= 60, `${replay.label}, ${beat.kind}: ${(beat.caption.length / beat.duration).toFixed(1)} characters a second`);
      assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
    }
    assert.deepEqual(replay.timeline.beats.map((beat) => [beat.kind, beat.start, beat.duration]), timeline.beats.map((beat) => [beat.kind, beat.start, beat.duration]));
    assert.deepEqual([replay.timeline.duration, replay.timeline.markers], [timeline.duration, timeline.markers]);
  });
  assert.deepEqual(timeline.beats.map((beat) => beat.caption), captionsFor(data), "the lesson's own captions are those its questions give");
});

test('each further input: the boxes of a lane appear one after another, as shipped first, an outcome waits for its last box, and every sampled moment is consistent and only adds', () => {
  for (const replay of further()) {
    let before = null;
    let values = null;
    for (let t = 0; t <= replay.timeline.duration; t += 0.05) {
      const at = replay.at(t);
      const what = `${replay.label} at ${t.toFixed(2)} s`;
      assert.ok(at.caption.length > 20 && at.questions.length === 3, what);
      const counts = at.questions.flatMap((entry) => [entry.shipped.revealed, entry.guarded.revealed]);
      if (before) counts.forEach((count, index) => assert.ok(count >= before[index], `${what}: no box is taken back`));
      at.questions.forEach((entry) => {
        for (const run of [entry.shipped, entry.guarded]) {
          assert.ok(run.revealed >= 0 && run.revealed <= run.boxes.length);
          if (run.done > 0) assert.equal(run.revealed, run.boxes.length, `${what}: an outcome waits for its last box`);
        }
        if (entry.guarded.revealed > 0) assert.equal(entry.shipped.done, 1, `${what}: the guarded loop follows the loop that shipped`);
      });
      at.questions.slice(1).forEach((entry, index) => { if (entry.shipped.revealed > 0) assert.equal(at.questions[index].guarded.done, 1, `${what}: one question at a time`); });
      if (at.cost.alpha > 0) assert.ok(at.questions.every((entry) => entry.guarded.done === 1), `${what}: the totals come after the three questions`);
      if (at.questions.some((entry) => entry.shipped.revealed > 0)) assert.ok(at.questions.every((entry) => entry.shown === 1), `${what}: the questions are on show before the first box`);
      const now = [...at.questions.flatMap((entry) => [entry.shown, entry.shipped.done, entry.guarded.done]), at.cost.alpha, at.cost.grown, at.practice];
      now.forEach((value, index) => assert.ok(value >= 0 && value <= 1 && (!values || value >= values[index]), `${what}: nothing is taken back`));
      before = counts;
      values = now;
    }
    // The boxes of the long lanes come one at a time: every count from none to the gateway is seen.
    for (const [kind, which] of [['stuckShipped', 1], ['wanderShipped', 2]]) {
      const beat = beatIn(replay, kind);
      const steps = [];
      for (let t = beat.start; t < beat.start + beat.duration; t += 0.02) steps.push(replay.at(t).questions[which].shipped.revealed);
      assert.ok(steps.every((count, index) => !index || count - steps[index - 1] <= 1), `${replay.label}, ${kind}: the boxes come one at a time`);
      assert.equal(new Set(steps).size, replay.data.hardStop + 1, `${replay.label}, ${kind}: ${replay.data.hardStop + 1} counts`);
      assert.equal(replay.at(beat.start + beat.duration - 0.01).questions[which].guarded.revealed, 0, `${replay.label}, ${kind}: the guarded loop waits`);
    }
  }
});

// The six lanes of a replay: which question, which loop, the top of its boxes, the step its boxes are made in.
const lanesOf = (replay) => replay.trace.questions.flatMap((entry, index) => [['shipped', 8], ['guarded', 30]].map(([loop, offset], which) => ({
  index, loop, top: BLOCK_Y[index] + offset, beat: LANE_BEATS[index][which], boxes: boxesOf(entry[loop]), run: entry[loop] })));

test('each further input drops in its three questions one after another, and in every lane each box into its place as its model call is made', () => {
  for (const replay of further()) {
    const heights = replay.trace.questions.map(() => []);
    const firsts = replay.trace.questions.map(() => Infinity);
    for (const t of momentsOf(replay.timeline, 'intro', 0.02)) {
      const drawn = drawnFor(replay, t);
      replay.trace.questions.forEach((entry, index) => {
        const item = visible(drawn).find((candidate) => candidate.text === entry.question && near(candidate.x, LEFT));
        if (item) { heights[index].push(item.y); firsts[index] = Math.min(firsts[index], t); }
      });
    }
    heights.forEach((seen, index) => {
      rising(seen, `${replay.label}: question ${index + 1}`);
      assert.ok(distinct(seen) >= 5 && near(seen.at(-1), BLOCK_Y[index]), `${replay.label}: question ${index + 1} is seen dropping, and rests`);
      if (index) assert.ok(firsts[index] > firsts[index - 1], 'one after another');
    });
    for (const lane of lanesOf(replay)) {
      const seen = lane.boxes.map(() => []);
      const firstSeen = lane.boxes.map(() => Infinity);
      for (const t of momentsOf(replay.timeline, lane.beat, 0.02)) {
        const drawn = drawnFor(replay, t);
        lane.boxes.forEach((item, position) => {
          const found = boxAt(drawn, lane, position);
          if (!found) return;
          seen[position].push(found.y - (item.kind === 'refused' ? 0.5 : 0));
          firstSeen[position] = Math.min(firstSeen[position], t);
        });
      }
      seen.forEach((ys, position) => {
        const what = `${replay.label}, ${lane.loop} ${replay.trace.questions[lane.index].question}, box ${position + 1}`;
        rising(ys, what);
        assert.ok(distinct(ys) >= 4 && near(ys.at(-1), lane.top), `${what} is seen dropping into its place`);
        if (position) assert.ok(firstSeen[position] > firstSeen[position - 1], `${what} comes after the box before it`);
      });
    }
  }
});

test('each further input: the guard looks the refused repeat up, a red ring goes back to the box of the same call and fades, and the red bar of every cut grows down across its lane before its outcome drops into place', () => {
  for (const replay of further()) {
    const lane = lanesOf(replay).find((candidate) => candidate.boxes.at(-1).kind === 'refused');
    const refused = lane.boxes.length - 1;
    const twin = lane.run.steps.findIndex((step) => step.tool === lane.run.detail.tool && step.argument === lane.run.detail.argument);
    assert.deepEqual([lane.index, lane.loop, refused, twin, lane.run.detail], [1, 'guarded', 2, 1, { tool: 'get_order', argument: studyOf(replay.data).gone }]);
    const xs = [];
    const alphas = [];
    for (const t of momentsOf(replay.timeline, lane.beat, 0.02)) {
      const drawn = drawnFor(replay, t);
      const rings = drawn.strokes.filter((item) => item.color === COLOR.red && near(item.w, BOX + 5));
      assert.ok(rings.length <= 1);
      if (!rings.length) continue;
      // the guard looks up a repeat that has been made: its box is in its place before the ring sets out
      const looked = boxAt(drawn, lane, refused);
      assert.ok(looked && near(looked.y, lane.top + 0.5), `${replay.label}: the ring looks up a repeat that is in its place`);
      const [ring] = rings;
      assert.ok(near(ring.y, lane.top - 2.5) && ring.x <= LANE_X + refused * PITCH - 2.5 + 1e-9 && ring.x >= LANE_X + twin * PITCH - 2.5 - 1e-9, `${replay.label}: the ring keeps between the two boxes`);
      xs.push(-ring.x);
      alphas.push(ring.alpha);
    }
    rising(xs, `${replay.label}: the ring`);
    assert.ok(distinct(xs) >= 5 && near(-xs.at(-1), LANE_X + twin * PITCH - 2.5), `${replay.label}: the ring is seen going back to the box of the same call`);
    rising(alphas.map((alpha) => -alpha), `${replay.label}: the ring fading`);
    assert.ok(alphas.at(-1) < 0.5, `${replay.label}: and fades there`);
    const beat = beatIn(replay, lane.beat);
    assert.equal(drawnFor(replay, beat.start + beat.duration - 0.01).strokes.filter((item) => near(item.w, BOX + 5)).length, 0, `${replay.label}: the ring is gone by the end of the step`);
    for (const each of lanesOf(replay)) {
      const end = LANE_X + each.boxes.length * PITCH;
      const cut = ['cut off', 'out of steps'].includes(each.run.stopped);
      const heights = [];
      const words = [];
      let lastBox = -Infinity;
      let firstWords = Infinity;
      for (const t of momentsOf(replay.timeline, each.beat, 0.02)) {
        const drawn = drawnFor(replay, t);
        const at = replay.at(t).questions[each.index][each.loop];
        if (at.revealed < each.boxes.length || at.drops.at(-1) < 1) lastBox = t;
        const bar = drawn.rects.find((item) => item.color === COLOR.red && item.w === 3 && near(item.x, end - 1) && near(item.y, each.top - 2));
        if (bar) heights.push(bar.h);
        const said = visible(drawn).find((item) => item.text.startsWith(`${each.loop}: `) && near(item.y, BLOCK_Y[each.index], DROP + 1e-6) && item.y <= BLOCK_Y[each.index] + 1e-9);
        if (said) { words.push(said.y); firstWords = Math.min(firstWords, t); }
      }
      const what = `${replay.label}, ${each.loop} ${replay.trace.questions[each.index].question}`;
      if (cut) {
        rising(heights, `the bar of ${what}`);
        assert.ok(distinct(heights) >= 5 && near(heights.at(-1), BOX + 4), `the bar of ${what} is seen growing across the lane`);
      } else assert.equal(heights.length, 0, `${what} has no cut`);
      assert.ok(firstWords > lastBox, `the outcome of ${what} comes after its last box is in`);
      rising(words, `the outcome of ${what}`);
      assert.ok(distinct(words) >= 5 && near(words.at(-1), BLOCK_Y[each.index]), `the outcome of ${what} drops into place`);
    }
  }
});

test('each further input drops in the cost labels and the guards alone while the bars grow, and then the practice line', () => {
  for (const replay of further()) {
    const lines = [
      ['cost', (item) => item.text === 'the three questions together', 302],
      ['cost', (item) => item.text === 'model calls, as shipped', 320],
      ['cost', (item) => item.text === 'model calls with one guard only', 302],
      ['cost', (item) => item.text === `the cap alone: ${replay.trace.alone.cap}`, 320],
      ['practice', (item) => item.text.startsWith('practice: warn once'), 410],
    ];
    for (const [kind, which, rest] of lines) {
      const heights = [];
      for (const t of momentsOf(replay.timeline, kind, 0.02)) {
        const item = visible(drawnFor(replay, t)).find(which);
        if (item) heights.push(item.y);
      }
      rising(heights, `${replay.label}, ${kind}: a line`);
      assert.ok(distinct(heights) >= 5 && near(heights.at(-1), rest), `${replay.label}, ${kind}: a line drops into place`);
    }
    const widths = [];
    for (const t of momentsOf(replay.timeline, 'cost', 0.02)) {
      const bar = drawnFor(replay, t).rects.find((item) => near(item.x, 210) && near(item.y, 311) && item.color === COLOR.amber);
      if (bar) widths.push(bar.w);
    }
    rising(widths, `${replay.label}: the bar of model calls as shipped`);
    assert.ok(distinct(widths) >= 8 && near(widths.at(-1), 332), `${replay.label}: the bar is seen growing to full width`);
  }
});

// Every text of a step comes in by dropping into its place or, a number at the end of a bar, by riding the bar as it
// grows. At every moment of a step a text stands where it rests at the end of the step, or above it by at most the
// drop, and no higher than a moment before, no fainter and no further left; and a text that comes in during the step
// is seen coming in.
const settles = (replay, what) => {
  for (const beat of replay.timeline.beats) {
    const last = beat.start + beat.duration - 0.01;
    const rest = canvasAt(replay, last).texts.filter((item) => item.alpha > 0);
    const before = canvasAt(replay, Math.max(0, beat.start - 0.01)).texts.filter((item) => item.alpha > 0);
    const places = new Map();
    rest.forEach((place, index) => places.set(place.text, [...(places.get(place.text) || []), index]));
    const seen = rest.map(() => []);
    for (let t = beat.start; t < last; t += 0.02) {
      for (const item of canvasAt(replay, t).texts.filter((candidate) => candidate.alpha > 0)) {
        const rides = /^[\d,]+$/.test(item.text);
        const owners = (places.get(item.text) || []).filter((index) => (rides ? item.x <= rest[index].x + 1e-6 : near(item.x, rest[index].x, 1e-6))
          && item.y <= rest[index].y + 1e-6 && item.y >= rest[index].y - DROP - 1e-6);
        assert.equal(owners.length, 1, `${what}, ${beat.kind} at ${t.toFixed(2)} s: "${item.text}" at ${item.x.toFixed(1)}, ${item.y.toFixed(1)} is on its way to one place`);
        seen[owners[0]].push(item);
      }
    }
    rest.forEach((place, index) => {
      const path = seen[index];
      path.forEach((item, at) => {
        if (!at) return;
        const prior = path[at - 1];
        assert.ok(item.y >= prior.y - 1e-9 && item.alpha >= prior.alpha - 1e-9 && item.x >= prior.x - 1e-9, `${what}, ${beat.kind}: "${place.text}" only comes on`);
      });
      const arrives = !before.some((item) => item.text === place.text && near(item.x, place.x, 1e-6) && near(item.y, place.y, 1e-6));
      if (arrives) assert.ok(new Set(path.map((item) => `${item.x.toFixed(3)} ${item.y.toFixed(3)}`)).size >= 3, `${what}, ${beat.kind}: "${place.text}" is seen coming in`);
    });
  }
};

test('each further input: every text comes in by dropping into its place, or by riding its bar as it grows, and rests there', () => {
  for (const replay of [lessonReplay, ...further()]) settles(replay, replay.label);
});

test('each further input finishes on its lanes, their outcomes, its totals and its practice line, every text and box in its place, and its texts on the canvas and apart', () => {
  for (const replay of [lessonReplay, ...further()]) {
    const end = canvasAt(replay, replay.timeline.duration);
    assert.ok([...end.texts, ...end.rects, ...end.strokes].every((item) => item.alpha === 1), `${replay.label}: nothing is left fading`);
    sameTexts(end.texts, finishedTextsFor(replay.data), replay.label);
    sameShapes(end, finishedShapesFor(replay.data), replay.label);
    keepsApart(replay, replay.label);
  }
});

// Inputs at the edges of the limits, as the Python suite's limit_cases() builds them.
const LIMIT_CASES = (() => {
  const own = data;
  const [second, third] = alternateInputs;
  const [ana, ben, cy] = own.questions;
  // A status of 98 characters, to cut at 97 or 98: the answer "Order A-17: ...", then ends at 868 px or at 874.3 px.
  const long = 'shipped on May 2 from the north depot and left with a neighbour at number 12 after two tries at it';
  const but = (base, changes) => ({ ...structuredClone(base), ...structuredClone(changes) });
  // `base`, with the index listing these orders for question `which`.
  const listing = (base, which, orders) => { const changed = structuredClone(base); changed.index[changed.questions[which]] = structuredClone(orders); return changed; };
  // `base`, with question `which` asked by another address, which the index lists in its place.
  const renaming = (base, which, email) => {
    const changed = structuredClone(base);
    const old = changed.questions[which];
    changed.questions[which] = email;
    changed.index = Object.fromEntries(Object.entries(changed.index).map(([key, value]) => [key === old ? email : key, value]));
    return changed;
  };
  // The lesson's questions, with this status for the order the first one finds.
  const stating = (text) => but(own, { orders: { 'A-17': text, 'A-21': 'refunded on May 9' } });
  const renamed = (base, from, to) => Object.fromEntries(Object.entries(structuredClone(base)).map(([key, value]) => [key === from ? to : key, value]));
  const without = (base, name) => Object.fromEntries(Object.entries(structuredClone(base)).filter(([key]) => key !== name));
  const ordersOf = (prefix, count) => Array.from({ length: count }, (_, index) => `${prefix}-${index + 1}`);
  return [
    // Drawn: the lesson's questions, the two further inputs, and inputs at an edge.
    ["the lesson's questions", own],
    ['a gateway at 25 and a cap of 7', second],
    ['a gateway at 35 and a cap of 10', third],
    ['a question of nineteen characters, the longest', renaming(own, 0, 'annabel@example.com')],
    ['a question with a plus and capitals', renaming(own, 0, 'Ana+1@Example.com')],
    ['a cap of six, the least', but(own, { maxSteps: 6 })],
    ['a cap of twenty-seven, the most', listing(but(own, { maxSteps: 27 }), 2, ordersOf('B', 30))],
    ['a gateway at ten, the least', listing(but(own, { maxSteps: 6, hardStop: 10 }), 2, ordersOf('B', 7))],
    ['a third question one order short of the cap', listing(own, 2, ordersOf('B', 7))],
    ['a third question two orders short of the gateway', listing(own, 2, ordersOf('B', 38))],
    ['an answer that ends at 868 px, the longest', stating(long.slice(0, 97))],
    ['a practice line that ends at 865.9 px, the longest', listing(own, 1, [`A-${'9'.repeat(25)}`])],
    ['orders named valueOf, constructor, toString and hasOwnProperty',
      but(own, { orders: { valueOf: 'shipped on May 2', 'A-21': 'refunded on May 9' },
        index: { [ana]: ['valueOf'], [ben]: ['constructor'], [cy]: ['toString', 'hasOwnProperty', ...ordersOf('B', 10)] } })],
    ['an address in the index that no question asks about', but(own, { index: { ...own.index, 'dee@example.com': ['A-21'] } })],
    ["a third question that also lists the second one's order", listing(own, 2, ['A-99', ...ordersOf('B', 11)])],
    ['another order whose status says not found', but(own, { orders: { 'A-17': 'shipped on May 2', 'A-21': 'not found' } })],
    // JSON reads 8.0 as the number 8, so in JavaScript this input is the lesson's; Python reads it as a float.
    ['an input written with whole numbers as 8.0 and 40.0', but(own, { maxSteps: 8.0, hardStop: 40.0 })],
    // Refused, at the first limit each breaks.
    ['an input without the cap', without(own, 'maxSteps')],
    ['an input with a field more', but(own, { seed: 1 })],
    ['an input whose cap is named max_steps', renamed(own, 'maxSteps', 'max_steps')],
    ['an input that is a list', [own.orders, own.index, own.questions, 8, 40]],
    ['no input at all', null],
    ['orders that are a list of statuses', but(own, { orders: ['shipped on May 2', 'refunded on May 9'] })],
    ['an order number with a space', but(own, { orders: { 'A 17': 'shipped on May 2', 'A-21': 'refunded on May 9' } })],
    ['an empty order number', but(own, { orders: { '': 'shipped on May 2', 'A-17': 'shipped on May 2', 'A-21': 'refunded on May 9' } })],
    ['a status that is not text', but(own, { orders: { 'A-17': 17, 'A-21': 'refunded on May 9' } })],
    ['an index that is a list', but(own, { index: [['A-17'], ['A-99'], ordersOf('B', 12)] })],
    ['an index that lists an order number with a slash', listing(own, 0, ['A/17'])],
    ['an index whose orders are one text', listing(own, 0, 'A-17')],
    ['an index that lists numbers', listing(own, 2, Array.from({ length: 12 }, (_, index) => index + 1))],
    ['questions that are one word of three letters', but(own, { questions: 'ana' })],
    ['two questions', but(own, { questions: [ana, ben] })],
    ['four questions', but(own, { questions: [ana, ben, cy, 'dee@example.com'], index: { ...own.index, 'dee@example.com': ['A-21'] } })],
    ['four questions, the fourth asking again what the first asks', but(own, { questions: [ana, ben, cy, ana] })],
    ['the same question twice', but(own, { questions: [ana, ana, cy] })],
    ['a question of twenty characters', renaming(own, 0, 'annabell@example.com')],
    ['a question that is not an email address', renaming(own, 0, 'ana')],
    ['a question with a space', renaming(own, 0, 'ana @example.com')],
    ['a question with two at signs', renaming(own, 0, 'ana@b@example.com')],
    ['a question the index does not list', but(own, { questions: [ana, ben, 'dee@example.com'] })],
    ['a question that is not text', but(own, { questions: [ana, ben, 7] })],
    ['a question in a list of its own', but(own, { questions: [[ana], ben, cy] })],
    ['a cap of five', but(own, { maxSteps: 5 })],
    ['a cap of twenty-eight', listing(but(own, { maxSteps: 28 }), 2, ordersOf('B', 30))],
    ['a cap that is not whole', but(own, { maxSteps: 8.5 })],
    ['a cap written as text', but(own, { maxSteps: '8' })],
    ['a cap of true', but(own, { maxSteps: true })],
    ['a gateway at forty-five', but(own, { hardStop: 45 })],
    ['a gateway at thirty-eight', but(own, { hardStop: 38 })],
    ['a gateway written as text', but(own, { hardStop: '40' })],
    ['a gateway that is not whole', but(own, { hardStop: 40.5 })],
    ['a first question with two orders', listing(own, 0, ['A-17', 'A-21'])],
    ['a first question whose order is gone', listing(own, 0, ['A-98'])],
    ['a first question with no orders', listing(own, 0, [])],
    ['a first question that lists constructor, which the store does not hold', listing(own, 0, ['constructor'])],
    ['a status that says not found', stating('not found at the depot')],
    ['a status with a space after it', stating('shipped on May 2 ')],
    ['an empty status', stating('')],
    ['a status on two lines', stating('shipped on\nMay 2')],
    ['a status with a letter outside ASCII', stating('exp\u00e9di\u00e9 le 2 mai')],
    ['a second question with two orders', listing(own, 1, ['A-99', 'A-98'])],
    ['a second question whose order is in the store', listing(own, 1, ['A-21'])],
    ['a second question with no orders', listing(own, 1, [])],
    ['a third question that lists an order twice', listing(own, 2, [...ordersOf('B', 11), 'B-1'])],
    ['a third question that lists an order in the store', listing(own, 2, [...ordersOf('B', 11), 'A-21'])],
    ['a third question two orders short of the cap', listing(own, 2, ordersOf('B', 6))],
    ['a third question with no orders', listing(own, 2, [])],
    ['a third question with one order', listing(own, 2, ['B-1'])],
    ['a third question one order past the gateway', listing(own, 2, ordersOf('B', 39))],
    ['a gateway at zero', but(own, { hardStop: 0 })],
    ['a gateway at minus five', but(own, { hardStop: -5 })],
    ['an answer one character longer', stating(long.slice(0, 98))],
    ['a practice line one character longer', listing(own, 1, [`A-${'9'.repeat(26)}`])],
    ['several limits at once', listing(but(own, { maxSteps: 5, hardStop: 38 }), 0, [])],
  ];
})();

// The limit each refusal names, from its words: the keys of the Python suite's mirror of the limits.
const KEYS = [
  ['fields', /^the input is an object of exactly orders, index, questions, maxSteps and hardStop$/],
  ['orders', /^the orders are .+: an object from order numbers, of letters, digits and hyphens, to the status of each$/s],
  ['index', /^the index is .+: an object from email addresses to the lists of order numbers it holds for them$/s],
  ['questions', /^the questions are .+: three different email addresses that the index lists, each of at most 19 characters, so that it ends short of the outcomes of its lanes at 150 px$/s],
  ['max steps', /^the cap is .+ steps: a whole number from 6, so that the set ends a stuck request at half the cap or sooner, to 27, so that the words of the cap end inside the margin at 872 px$/s],
  ['hard stop', /^the gateway cuts a request off at call .+: the scale of model calls is marked at every fifth call up to it, and a mark past 40 would stand past the canvas$/s],
  ['healthy', /^\S+ lists .+: the captions say the model finds its one order in the store, reads it, and answers$/s],
  ['status', /^the status of \S+ is .+: the answer prints it, as printable text with no space around it, and a status that says not found would send the model asking again$/s],
  ['stuck', /^\S+ lists .+: the captions say it lists one order, which is gone from the store$/s],
  ['wandering', /^\S+ lists .+: the captions say every order it lists is gone, and the model tries each in turn$/s],
  ['out of steps', /^\S+ lists \d+ orders?: the guarded loop would stop before its cap of \d+, and the captions say the cap stops it while every call is new$/],
  ['repeats', /^\S+ lists \d+ orders?: as shipped, the loop would not try them all and repeat one before the gateway cuts it off at call -?\d+, as the captions say it does$/],
  ['answer width', /^the answer .+ would end at [\d.]+ px, past the margin at 872$/s],
  ['practice width', /^the practice line would end at [\d.]+ px, past the margin at 872$/],
  ['runs', /^the loops end .+: the captions say they end .+$/s],
  ['captions pace', /^a caption would be read at [\d.]+ characters a second, more than the 60 the captions keep to$/],
];
const keyOf = (text) => {
  const found = KEYS.filter(([, pattern]) => pattern.test(text));
  assert.equal(found.length, 1, `one limit names: ${text}`);
  return found[0][0];
};
const PREFIX = 'these questions cannot be drawn truthfully: ';

test('the further inputs are drawn only within the limits: each input at an edge is drawn, or refused with its reason', () => {
  assert.deepEqual([LIMIT_CASES.length, new Set(LIMIT_CASES.map(([name]) => name)).size], [74, 74]);
  const refused = {};
  const drawn = [];
  for (const [name, input] of LIMIT_CASES) {
    let built;
    try { built = buildTrace(input); } catch (error) {
      assert.ok(error instanceof RangeError && error.message.startsWith(PREFIX), `${name}: ${error.message}`);
      refused[name] = error.message.slice(PREFIX.length);
      continue;
    }
    drawn.push(name);
    // An input drawn at an edge says what it holds, has the lanes its orders give, finishes on the texts and boxes
    // its input gives, and keeps every text on the canvas, and apart, at the end of each step.
    const replay = { label: name, data: input, trace: built, timeline: buildTimeline(built, input) };
    replay.at = (seconds) => sceneAt(replay.timeline, built, input, seconds);
    assert.deepEqual(replay.timeline.beats.map((beat) => beat.caption), captionsFor(input), `${name}: the captions say what the input holds`);
    assert.deepEqual(built.questions.map((entry) => [lettersOf(boxesOf(entry.shipped)), lettersOf(boxesOf(entry.guarded))]), studyOf(input).lanes, `${name}: the lanes`);
    const end = canvasAt(replay, replay.timeline.duration);
    sameTexts(end.texts, finishedTextsFor(input), name);
    sameShapes(end, finishedShapesFor(input), name);
    keepsApart(replay, name);
  }
  assert.deepEqual(refused, REFUSALS);
  assert.equal(drawn.length, 17, 'seventeen inputs at an edge are drawn');
  assert.deepEqual(new Set(Object.values(refused).map(keyOf)), new Set(KEYS.map(([key]) => key).filter((key) => key !== 'runs' && key !== 'captions pace')),
    'every limit but two refuses an input first: the two that stand behind the others');
  // The tools look an order up among the store's own, as Python's dict.get does: an order named constructor is gone.
  const named = Object.fromEntries(LIMIT_CASES);
  const odd = buildTrace(named['orders named valueOf, constructor, toString and hasOwnProperty']);
  assert.deepEqual([odd.questions[0].shipped.detail, odd.questions[1].guarded.steps.map((step) => step.result), odd.questions[2].guarded.steps.slice(1, 3).map((step) => step.result)],
    ['Order valueOf: shipped on May 2.', ['constructor', 'not found'], ['not found', 'not found']]);
  assert.equal(tools.get_order({ order: 'constructor' }), 'not found');
  // One repeat, as shipped, is said in the singular.
  assert.ok(drawnFor(replayOf(named['a third question two orders short of the gateway'], null, 'one repeat'), timeline.duration).texts
    .some((item) => item.text === 'shipped: cut off at call 40, 38 orders and 1 repeat'));
});

test('the further inputs: the two limits that stand behind the others refuse nothing that the others let through', () => {
  // An input the other limits let through lists for the first question one order in the store, whose status does not
  // say not found, for the second one order that is gone, and for the third different orders that are all gone, so
  // how its loops end depends only on its cap, its gateway and how many orders the third lists. Every cap from 6 to
  // 27, every gateway up to 40, and every number of orders the limits allow is drawn here, and each ends as the
  // captions say.
  let count = 0;
  for (let cap = STEPS_MIN; cap <= STEPS_MAX; cap += 1) {
    for (let gateway = 5; gateway <= GATEWAY_MAX; gateway += 5) {
      for (let listed = cap - 1; listed <= gateway - 2; listed += 1) {
        const input = { orders: { 'A-17': 'shipped on May 2' }, index: { [ANA]: ['A-17'], [BEN]: ['A-99'], [CY]: Array.from({ length: listed }, (_, index) => `B-${index + 1}`) },
          questions: [ANA, BEN, CY], maxSteps: cap, hardStop: gateway };
        const built = buildTrace(input);
        assert.deepEqual([...built.questions.map((entry) => [entry.shipped.stopped, entry.shipped.modelCalls, entry.guarded.stopped, entry.guarded.modelCalls]), [built.practice.listening.stopped]],
          [['answered', 3, 'answered', 3], ['cut off', gateway, 'repeated call', 3], ['cut off', gateway, 'out of steps', cap], ['answered']], `${cap}, ${gateway}, ${listed}`);
        count += 1;
      }
    }
  }
  assert.equal(count, 1571);
  // The widest values the limits allow, together: three addresses of 19 characters, an order of 27, a cap of 27, a
  // gateway at 40 and 38 orders for the third question. That input is drawn, and no caption of it is read at 48
  // characters a second.
  const widest = { orders: { 'A-17': 'shipped on May 2' },
    index: { 'annabel@example.com': ['A-17'], 'bernadette@acme.org': [`A-${'9'.repeat(25)}`], 'cyprian@example.org': Array.from({ length: 38 }, (_, index) => `B-${index + 1}`) },
    questions: ['annabel@example.com', 'bernadette@acme.org', 'cyprian@example.org'], maxSteps: 27, hardStop: 40 };
  assert.deepEqual(widest.questions.map((question) => question.length), [EMAIL_MAX, EMAIL_MAX, EMAIL_MAX]);
  const laid = buildTimeline(buildTrace(widest), widest);
  const pace = Math.max(...laid.beats.map((beat) => beat.caption.length / beat.duration));
  assert.ok(pace < 48, `${pace.toFixed(2)} characters a second at most`);
});
