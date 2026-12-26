// The lesson animation must replay the real loops: its trace is compared with
// the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, boxesOf, toolsFor, model, listeningModel, runUntilAnswer, runAgent, runAgentWithWarning, resultsRead, W, H } from '../scenarios/stop-agent-loop-on-repeated-calls/visuals/agentLoopModel.js';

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
