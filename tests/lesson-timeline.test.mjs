// The clock of a worked lesson's figure (src/viz/lessonTimeline.js): a run
// plays one input to its end and rests, and the run after the rest plays the
// next input, the lesson's own input coming round again after the last.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { requestedInput, requestedSeconds, tickTimeline } from '../src/viz/lessonTimeline.js';

const input = (duration) => ({ timeline: { duration, beats: [], markers: [0] }, sceneAt: () => ({}) });
const STEP_MS = 125;                              // an eighth of a second, exact in binary
const HOLD = 5;                                     // ticks of rest, for the test
const hold = () => HOLD;
const fresh = (instance = 0) => ({ elapsed: 0, paused: false, rest: 0, stopAtRest: false, instance });

// Ticks until the input on show changes (or a limit), counting them.
function untilNext(st, inputs) {
  const was = st.instance;
  let ticks = 0;
  while (st.instance === was && ticks < 10000) { assert.equal(tickTimeline(st, inputs, STEP_MS, hold), true); ticks += 1; }
  return ticks;
}

test('each run plays one input to its end, rests, and the next run plays the next input', () => {
  const inputs = [input(2), input(3), input(1)];
  const st = fresh();
  // Two seconds at an eighth of a second a tick, then the rest.
  assert.equal(untilNext(st, inputs), 16 + HOLD);
  assert.deepEqual([st.instance, st.elapsed, st.rest], [1, 0, 0]);
  assert.equal(untilNext(st, inputs), 24 + HOLD);
  assert.equal(st.instance, 2);
  assert.equal(untilNext(st, inputs), 8 + HOLD);
  assert.equal(st.instance, 0, "after the last input the lesson's own comes round again");
});

test('a run rests on its finished picture for the whole rest', () => {
  const inputs = [input(1), input(1)];
  const st = fresh();
  for (let i = 0; i < 8; i += 1) tickTimeline(st, inputs, STEP_MS, hold);
  assert.equal(st.elapsed, 1);
  for (let i = 0; i < HOLD - 1; i += 1) {
    tickTimeline(st, inputs, STEP_MS, hold);
    assert.deepEqual([st.instance, st.elapsed], [0, 1], `rest tick ${i + 1}`);
  }
  tickTimeline(st, inputs, STEP_MS, hold);
  assert.deepEqual([st.instance, st.elapsed], [1, 0]);
});

test('with one input every run replays it', () => {
  const inputs = [input(2)];
  const st = fresh();
  assert.equal(untilNext(st, inputs), 10000, 'the input never changes');
  const again = fresh();
  for (let i = 0; i < 16 + HOLD; i += 1) tickTimeline(again, inputs, STEP_MS, hold);
  assert.deepEqual([again.instance, again.elapsed], [0, 0], 'back to its first second after the rest');
});

test('a paused figure holds, and the still setting paints the finished picture of its input once', () => {
  const inputs = [input(2), input(2)];
  const paused = { ...fresh(), paused: true, elapsed: 0.5 };
  for (let i = 0; i < 100; i += 1) assert.equal(tickTimeline(paused, inputs, STEP_MS, hold), true);
  assert.deepEqual([paused.elapsed, paused.instance], [0.5, 0]);
  const still = { ...fresh(1), stopAtRest: true };
  let ticks = 0;
  while (tickTimeline(still, inputs, STEP_MS, hold)) ticks += 1;
  assert.deepEqual([ticks, still.elapsed, still.instance], [16, 2, 1], 'it runs to its end and stops there, on the input it was given');
  assert.equal(tickTimeline({ ...still, paused: true }, inputs, STEP_MS, hold), false);
});

test('a link picks an input counted from one, and a second to pause at', () => {
  assert.equal(requestedInput('?viz-i=2', 3), 1);
  assert.equal(requestedInput('#visual?viz-t=4&viz-i=3', 3), 2);
  for (const link of ['', '?viz-i=0', '?viz-i=4', '?viz-i=x', '#viz-t=3', undefined]) assert.equal(requestedInput(link, 3), 0, String(link));
  assert.equal(requestedInput('?viz-i=2', 1), 0, "a figure with one input shows it whatever the link");
  assert.equal(requestedSeconds('?viz-t=12.5#visual'), 12.5);
  assert.equal(requestedSeconds('#viz-i=2?viz-t=0'), 0);
  assert.equal(requestedSeconds('?viz-i=2'), null);
});
