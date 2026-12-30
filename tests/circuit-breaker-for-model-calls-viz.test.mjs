// The lesson animation must replay the real circuit breaker: its trace is
// compared with the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, protect, W, H } from '../scenarios/circuit-breaker-for-model-calls/visuals/circuitBreakerModel.js';
import { COLOR, AX0, AY, WY, GW1, BX0, BX1, PX0, PX1, LX, LW, LY0, LY1, xOf } from '../scenarios/circuit-breaker-for-model-calls/visuals/circuitBreakerModel.js';
import { near, motionRecorder } from './helpers/lesson-motion.mjs';

const read = (relative) => JSON.parse(fs.readFileSync(new URL(relative, import.meta.url), 'utf8'));
const data = read('../scenarios/circuit-breaker-for-model-calls/python/fixtures/calls.json');
const expected = read('../scenarios/circuit-breaker-for-model-calls/python/fixtures/expected-trace.json');
const trace = buildTrace(data);
const timeline = buildTimeline(trace, data);
const kinds = timeline.beats.map((beat) => beat.kind);
const STATES = new Set(['closed', 'open', 'half-open']);

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual(trace.records.map((r) => r.action), ['ok', 'failed', 'failed', 'failed', 'skipped', 'skipped', 'trial failed', 'skipped', 'trial ok', 'ok']);
  assert.throws(() => protect(data.calls, 0, 2), /threshold/);
  assert.throws(() => protect(data.calls, 3, 0), /cooldown/);
  assert.throws(() => protect([{ id: 'a', t: 1, provider: 'ok' }, { id: 'b', t: 0.5, provider: 'ok' }], 3, 2), /time order/);
  const opens = [{ id: 'a', t: 0, provider: 'fail' }, { id: 'b', t: 0, provider: 'fail' }, { id: 'c', t: 0, provider: 'fail' }];
  assert.equal(protect([...opens, { id: 'd', t: 2.0, provider: 'ok' }], 3, 2)[3].action, 'trial ok', 'exactly at the end of the cooldown is the trial');
  assert.equal(protect([...opens, { id: 'd', t: 1.999, provider: 'ok' }], 3, 2)[3].action, 'skipped');
  assert.deepEqual(protect(data.calls, 3, 2, 2).map((r) => r.after).slice(8), ['half-open', 'closed'], 'two trial successes to close');
});

test('the timeline is a reading pace and complete: no beat under a second, about half a minute in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 1, `${beat.kind} lasts ${beat.duration} seconds`);
  for (const beat of timeline.beats.filter((b) => b.kind === 'call')) assert.ok(beat.duration >= 2 && beat.duration <= 3, 'a steady beat per call');
  assert.equal(timeline.beats.filter((beat) => beat.kind === 'call').length, 10);
  assert.deepEqual(kinds.filter((kind) => kind !== 'call'), ['intro', 'outro', 'practice-intro', 'practice']);
});

test('captions state the measured states, counts, and cooldowns, and the final scene holds the practice result', () => {
  const captions = timeline.beats.map((beat) => `${beat.caption} ${beat.captionLate || ''}`).join(' ');
  for (const phrase of ['10 provider calls, 7 failures', '7 failures in a row from 0.40 s to 4.00 s',
    'c1 at 0.00 s: closed, the call goes to the provider: ok. Failures in a row: 0.',
    'c2 at 0.40 s: closed, the call goes to the provider: failed. Failures in a row: 1 of 3.',
    'c4 at 1.20 s: failed, 3 of 3 consecutive failures: the breaker opens',
    'c5 at 1.50 s: open for 0.30 s of the 2.00 s cooldown: skipped, the provider is not called',
    'c7 at 3.30 s: 2.10 s since it opened: half-open, one trial call; the provider fails: open again',
    'c8 at 4.00 s: open for 0.70 s of the 2.00 s cooldown: skipped',
    'c9 at 5.40 s: 2.10 s since it opened: half-open, the trial succeeds: closed',
    '7 provider calls instead of 10, 4 failures returned instead of 7, 3 skipped (c5, c6, c8)', 'spared 3 timeouts',
    'c9 at 5.40 s is the first trial success: 1 of 2, the breaker stays half-open; c10 at 5.80 s is the second: trial ok, closed after 2 trial successes']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  const end = sceneAt(timeline, trace, data, timeline.duration);
  assert.equal(end.practice.alpha, 1);
  assert.equal(end.practice.step, 1);
  assert.deepEqual(end.practice.trials, ['c9', 'c10']);
  assert.equal(end.state, 'closed');
  assert.equal(end.failures, 0);
  assert.equal(end.cooldown, null);
  assert.deepEqual(end.counts, { reached: 7, failures: 4, skipped: 3 });
  assert.equal(end.log.length, 10);
  assert.equal(end.finished, true);
  const firstTrial = sceneAt(timeline, trace, data, timeline.beats[kinds.indexOf('practice')].start + 1.0);
  assert.equal(firstTrial.state, 'half-open');
  assert.equal(firstTrial.practice.successes, 1);
});

test('each call beat ends on its record: the badge shows the after state, its chip is placed, the counter is updated', () => {
  for (const beat of timeline.beats.filter((b) => b.kind === 'call')) {
    const record = timeline.details.records[beat.index];
    const scene = sceneAt(timeline, trace, data, beat.start + beat.duration - 0.01);
    assert.equal(scene.state, record.after, `${record.id} after`);
    assert.equal(scene.failures, record.failuresAfter, `${record.id} failures after`);
    assert.equal(scene.chips.filter((chip) => chip.alpha >= 1).length, beat.index + 1, `${record.id} chips`);
    assert.equal(scene.log.length, beat.index + 1);
    assert.equal(scene.counts.reached + scene.counts.skipped, beat.index + 1);
    const middle = sceneAt(timeline, trace, data, beat.start + 0.95);
    assert.equal(middle.state, record.before, `${record.id} before the decision`);
    assert.equal(middle.failures, record.failuresBefore, `${record.id} failures before`);
    if (record.action === 'skipped') { assert.equal(middle.travel, 0); assert.ok(middle.turnedBack >= 1, `${record.id} turned back`); }
    else { assert.equal(middle.turnedBack, 0); assert.ok(middle.travel >= 1, `${record.id} reached the provider`); }
    if (record.before === 'open') assert.ok(Math.abs(middle.cooldown.elapsed - record.sinceOpen) < 1e-9, `${record.id} cooldown elapsed`);
    if (record.after === 'closed') assert.equal(scene.cooldown, null);
  }
  const opened = sceneAt(timeline, trace, data, timeline.beats[1 + 3].start + 2.39);   // c4's beat, after its decision
  assert.equal(opened.state, 'open');
  assert.deepEqual(opened.cooldown, { elapsed: 0, total: 2 });
});

test('every sampled moment is consistent: a valid state, the counter inside the threshold, chips only accumulate, captions present', () => {
  let placed = 0;
  for (let t = 0; t <= timeline.duration; t += 0.25) {
    const scene = sceneAt(timeline, trace, data, t);
    assert.ok(scene.caption.length > 20, `caption at ${t}`);
    assert.ok(STATES.has(scene.state), `state ${scene.state} at ${t}`);
    assert.ok(scene.failures >= 0 && scene.failures <= data.threshold, `failures ${scene.failures} at ${t}`);
    if (scene.cooldown) assert.ok(scene.cooldown.elapsed >= 0 && scene.cooldown.total === data.cooldown);
    const count = scene.chips.filter((chip) => chip.alpha >= 1).length;
    assert.ok(count >= placed, `chips vanished at ${t}`);
    placed = count;
    assert.equal(scene.arrivals.length, 10);
    for (const chip of scene.chips) assert.ok(chip.alpha >= 0 && chip.alpha <= 1);
    assert.ok(scene.travel >= 0 && scene.travel <= 1 && scene.turnedBack >= 0 && scene.turnedBack <= 1);
  }
});

test('drawScene runs against a bare 2D context at sampled moments', () => {
  const calls = new Set();
  const ctx = new Proxy({}, {
    get: (target, key) => (key === 'canvas' ? { width: W, height: H } : (...args) => { calls.add(String(key)); return undefined; }),
    set: () => true,
  });
  for (const t of [0, 1, 2, 3, 3.5, 4.2, 5.5, 8, 10.9, 12.4, 14, 16, 18.5, 20, 23.8, 24.5, 26.5, 27.9, 29, 31, 32.5, timeline.duration]) {
    drawScene(ctx, sceneAt(timeline, trace, data, t));
  }
  for (const needed of ['fillRect', 'fillText', 'stroke', 'fill', 'beginPath', 'arc']) assert.ok(calls.has(needed), needed);
});

// ---------------------------------------------------------------- further inputs

// After each rest the figure protects another script of calls. Each must replay what the Python functions do, its
// captions must state its own calls, times and counts, each call's step must end on its own record (the badge, the
// failure boxes, the cooldown bar, its chip, its log row, the counts), a call that reaches the provider must travel the
// wire while a skipped one is turned back at the breaker, the practice must hold the breaker half-open after the first
// good trial and close it after the second, and every label, chip and row must stay on the canvas and apart.
const alternateTraces = read('../scenarios/circuit-breaker-for-model-calls/python/fixtures/alternate-traces.json');
const alternates = read('../scenarios/circuit-breaker-for-model-calls/python/fixtures/alternate-inputs.json').map((input, index) => {
  const own = buildTrace(input);
  return { data: input, stored: alternateTraces[index], trace: own, timeline: buildTimeline(own, input) };
});
const drawnFor = (run, seconds) => {
  const out = motionRecorder(W, H);
  const ctx = new Proxy(out.ctx, {
    get: (target, key) => (key === 'roundRect' ? (x, y, w, h) => target.rect(x, y, w, h) : target[key]),
    set: (target, key, value) => { target[key] = value; return true; },
  });
  drawScene(ctx, sceneAt(run.timeline, run.trace, run.data, seconds));
  return out;
};
const sceneFor = (run, seconds) => sceneAt(run.timeline, run.trace, run.data, seconds);
const callBeats = (run) => run.timeline.beats.filter((beat) => beat.kind === 'call');
const momentsOfBeat = (beat, every = 0.02) => { const out = []; for (let t = beat.start; t < beat.start + beat.duration - 1e-6; t += every) out.push(t); return out; };
const rising = (values, what) => values.forEach((value, step) => step === 0 || assert.ok(value >= values[step - 1] - 1e-9, `${what} only goes one way`));
const f2 = (x) => x.toFixed(2);
const STATE_COLOR = { closed: COLOR.green, open: COLOR.red, 'half-open': COLOR.amber };
const LESSON_WORDS = /\bc(10|[1-9])\b/;
const FURTHER = [
  ["9 calls arrive over 5.50 seconds: 4 failures in a row from 0.40 s to 2.40 s, successes before and after. The breaker opens after 2 consecutive failures and stays open for a 1.50 s cooldown.",
    "What shipped: every call went to the provider. 9 provider calls, 4 failures, and each failure waited out the full timeout before the gateway answered.",
    "r1 at 0.00 s: closed, the call goes to the provider: ok. Failures in a row: 0.",
    "r2 at 0.40 s: closed, the call goes to the provider: failed. Failures in a row: 1 of 2.",
    "r3 at 0.80 s: failed, 2 of 2 consecutive failures: the breaker opens.",
    "r4 at 1.30 s: open for 0.50 s of the 1.50 s cooldown: skipped, the provider is not called.",
    "r5 at 2.40 s: 1.60 s since it opened: half-open, one trial call; the provider fails: open again.",
    "r6 at 3.00 s: open for 0.60 s of the 1.50 s cooldown: skipped, the provider is not called.",
    "r7 at 4.10 s: 1.70 s since it opened: half-open, the trial succeeds: closed.",
    "r8 at 4.70 s: closed, the call goes to the provider: ok. Failures in a row: 0.",
    "r9 at 5.50 s: closed, the call goes to the provider: ok. Failures in a row: 0.",
    "7 provider calls instead of 9, 3 failures returned instead of 4, 2 skipped (r4, r6): 1 of them would have been answered: the cost of failing fast.",
    "Practice variation: closing takes 2 consecutive trial successes instead of 1, so the first good trial leaves the breaker half-open.",
    "r7 at 4.10 s is the first trial success: 1 of 2, the breaker stays half-open; r8 at 4.70 s is the second: trial ok, closed after 2 trial successes. Provider calls and skips are unchanged: 7 and 2."],
  ["11 calls arrive over 4.20 seconds: 7 failures from 0.40 s to 2.80 s, in runs of 2 and 5, successes before and after. The breaker opens after 3 consecutive failures and stays open for a 1.00 s cooldown.",
    "What shipped: every call went to the provider. 11 provider calls, 7 failures, and each failure waited out the full timeout before the gateway answered.",
    "q1 at 0.00 s: closed, the call goes to the provider: ok. Failures in a row: 0.",
    "q2 at 0.40 s: closed, the call goes to the provider: failed. Failures in a row: 1 of 3.",
    "q3 at 0.80 s: closed, the call goes to the provider: failed. Failures in a row: 2 of 3.",
    "q4 at 1.10 s: closed, the call goes to the provider: ok. Failures in a row: 0.",
    "q5 at 1.50 s: closed, the call goes to the provider: failed. Failures in a row: 1 of 3.",
    "q6 at 1.80 s: closed, the call goes to the provider: failed. Failures in a row: 2 of 3.",
    "q7 at 2.10 s: failed, 3 of 3 consecutive failures: the breaker opens.",
    "q8 at 2.40 s: open for 0.30 s of the 1.00 s cooldown: skipped, the provider is not called.",
    "q9 at 2.80 s: open for 0.70 s of the 1.00 s cooldown: skipped, the provider is not called.",
    "q10 at 3.40 s: 1.30 s since it opened: half-open, the trial succeeds: closed.",
    "q11 at 4.20 s: closed, the call goes to the provider: ok. Failures in a row: 0.",
    "9 provider calls instead of 11, 5 failures returned instead of 7, 2 skipped (q8, q9): every skipped call's script says it would have failed, so the breaker spared 2 timeouts and lost no answer here.",
    "Practice variation: closing takes 2 consecutive trial successes instead of 1, so the first good trial leaves the breaker half-open.",
    "q10 at 3.40 s is the first trial success: 1 of 2, the breaker stays half-open; q11 at 4.20 s is the second: trial ok, closed after 2 trial successes. Provider calls and skips are unchanged: 9 and 2."],
];

test('the further inputs replay what the Python solution does, and their captions state their own calls, times and counts', () => {
  assert.equal(alternates.length, FURTHER.length);
  alternates.forEach((alt, index) => {
    assert.deepEqual(alt.trace, alt.stored);
    assert.equal(callBeats(alt).length, alt.data.calls.length);
    assert.deepEqual(alt.timeline.beats.map((beat) => beat.kind).filter((kind) => kind !== 'call'), ['intro', 'outro', 'practice-intro', 'practice']);
    const captions = alt.timeline.beats.flatMap((beat) => [beat.caption, beat.captionLate].filter(Boolean));
    assert.deepEqual(captions, FURTHER[index], `input ${index + 2}: every caption, in order`);
    assert.ok(!LESSON_WORDS.test(captions.join(' ')), `input ${index + 2} borrows nothing from the lesson's calls`);
    for (const beat of alt.timeline.beats) {
      for (const item of drawnFor(alt, beat.start + beat.duration - 1e-6).texts) assert.ok(!LESSON_WORDS.test(item.text), `input ${index + 2}: "${item.text}" at the end of ${beat.kind}`);
    }
    const end = sceneFor(alt, alt.timeline.duration);
    assert.equal(end.state, 'closed');
    assert.deepEqual(end.practice.trials, alt.stored.practice.trials);
    assert.deepEqual(end.counts, { reached: alt.stored.reached.length, failures: alt.stored.returned_failure.length, skipped: alt.stored.skipped.length });
  });
});

test("each further input: every call's step shows the state before it, then ends on its record: the badge, the failure boxes, the cooldown bar, its chip, its log row and the counts", () => {
  for (const alt of alternates) {
    const { records } = alt.timeline.details;
    callBeats(alt).forEach((beat) => {
      const record = records[beat.index];
      const middle = sceneFor(alt, beat.start + 0.95);
      assert.equal(middle.state, record.before, `${record.id} before the decision`);
      assert.equal(middle.failures, record.failuresBefore, `${record.id} failures before`);
      if (record.action === 'skipped') { assert.equal(middle.travel, 0); assert.ok(middle.turnedBack >= 1, `${record.id} turned back`); }
      else { assert.equal(middle.turnedBack, 0); assert.ok(middle.travel >= 1, `${record.id} reached the provider`); }
      const drawn = drawnFor(alt, beat.start + beat.duration - 1e-6);
      const at = (text) => drawn.texts.find((item) => item.text === text && item.alpha > 0);
      assert.ok(at(record.after) && near(at(record.after).x, (BX0 + BX1) / 2), `${record.id}: the badge reads ${record.after}`);
      assert.ok(drawn.paths.some((item) => item.kind === 'stroke' && item.color === STATE_COLOR[record.after] && near(item.box[0], BX0) && near(item.box[2], BX1)), `${record.id}: the badge is outlined in its state's colour`);
      const boxes = drawn.paths.filter((item) => item.kind === 'fill' && near(item.box[2] - item.box[0], 18) && near(item.box[3] - item.box[1], 12));
      assert.equal(boxes.length, alt.data.threshold, 'one box per failure the breaker tolerates');
      assert.equal(boxes.filter((item) => item.color === COLOR.red).length, record.failuresAfter, `${record.id}: ${record.failuresAfter} boxes filled`);
      assert.ok(at(`failures in a row ${record.failuresAfter} of ${alt.data.threshold}`), `${record.id}: the failure count`);
      const bar = drawn.paths.find((item) => item.kind === 'fill' && near(item.box[0], BX0) && near(item.box[1], WY + 74) && (item.color === COLOR.red || item.color === COLOR.amber));
      if (record.after === 'open') {
        const elapsed = record.t - record.openedAt;
        assert.ok(bar && near(bar.box[2] - bar.box[0], (BX1 - BX0) * Math.min(1, elapsed / alt.data.cooldown), 1e-6), `${record.id}: the cooldown bar shows ${f2(elapsed)} s`);
        assert.ok(at(`cooldown ${f2(elapsed)} / ${f2(alt.data.cooldown)} s`), `${record.id}: the cooldown note`);
      } else assert.ok(!bar && !drawn.texts.some((item) => item.text.startsWith('cooldown')), `${record.id}: no cooldown once closed`);
      records.slice(0, beat.index + 1).forEach((done, row) => {
        const line = at(`${done.id.padEnd(4)} ${done.before.padEnd(10)} ${done.action}`);
        assert.ok(line && near(line.y, LY0 + 44 + row * 26) && near(line.x, LX + 28), `${record.id}: log row ${row + 1} is ${done.id}`);
        const chip = drawn.paths.find((item) => near((item.box[0] + item.box[2]) / 2, xOf(done.t), 1e-6) && near((item.box[1] + item.box[3]) / 2, AY + 52, 1e-6) && item.alpha >= 1);
        const kind = done.action === 'skipped' ? ['stroke', COLOR.red] : ['fill', done.action === 'ok' || done.action === 'trial ok' ? COLOR.green : COLOR.red];
        assert.ok(chip && chip.kind === kind[0] && chip.color === kind[1], `${record.id}: the chip of ${done.id} is ${done.action}`);
      });
      const so = records.slice(0, beat.index + 1);
      assert.ok(at(`provider calls ${so.filter((r) => r.action !== 'skipped').length}, failures returned ${so.filter((r) => r.action === 'failed' || r.action === 'trial failed').length}, skipped ${so.filter((r) => r.action === 'skipped').length}`), `${record.id}: the counts`);
    });
  }
});

test('each further input: a call that reaches the provider travels the wire to it and the provider answers in its colour; a skipped call is turned back at the breaker with a red cross', () => {
  const crossed = (drawn) => drawn.paths.some((item) => item.kind === 'stroke' && item.color === COLOR.red && near(item.box[0], BX0 - 20) && near(item.box[2], BX0 - 8));
  const answered = (drawn, color) => drawn.paths.some((item) => item.kind === 'stroke' && item.color === color && near(item.box[0], PX0) && near(item.box[2], PX1));
  for (const alt of alternates) {
    const { records } = alt.timeline.details;
    callBeats(alt).forEach((beat) => {
      const record = records[beat.index];
      const frames = momentsOfBeat(beat).map((t) => drawnFor(alt, t));
      if (record.action !== 'skipped') {
        const xs = frames.map((drawn) => drawn.paths.find((item) => item.kind === 'fill' && item.color === COLOR.blue && near(item.box[2] - item.box[0], 10) && near((item.box[1] + item.box[3]) / 2, WY))).filter(Boolean).map((item) => (item.box[0] + item.box[2]) / 2);
        rising(xs, `${record.id}'s call`);
        assert.ok(xs.length >= 10 && xs[0] < GW1 + 20 && near(xs.at(-1), PX0), `${record.id} travels from the gateway to the provider`);
        assert.ok(answered(frames.at(-1), record.provider === 'ok' ? COLOR.green : COLOR.red), `${record.id}: the provider answers ${record.provider}`);
        assert.ok(frames.every((drawn) => !crossed(drawn)), `${record.id} is never crossed out`);
      } else {
        const ends = frames.map((drawn) => drawn.paths.find((item) => item.kind === 'stroke' && item.color === COLOR.red && near(item.box[0], GW1) && near(item.box[1], WY) && near(item.box[3], WY))).filter(Boolean).map((item) => item.box[2]);
        rising(ends, `${record.id}'s turn-back`);
        assert.ok(ends.length >= 10 && ends[0] < GW1 + 20 && near(ends.at(-1), BX0), `${record.id} reaches the breaker`);
        assert.ok(crossed(frames.at(-1)), `${record.id} is crossed out at the breaker`);
        assert.ok(frames.every((drawn) => !drawn.paths.some((item) => item.kind === 'fill' && item.color === COLOR.blue && near(item.box[2] - item.box[0], 10))), `${record.id} never travels to the provider`);
        assert.ok(frames.every((drawn) => !answered(drawn, COLOR.green) && !answered(drawn, COLOR.red)), `the provider never answers ${record.id}`);
      }
    });
  }
});

test('each further input: the practice holds the breaker half-open after the first good trial and closes it after the second, and the title states the rule', () => {
  for (const alt of alternates) {
    const practice = alt.timeline.beats.find((beat) => beat.kind === 'practice');
    const [first, second] = alt.stored.practice.trials;
    const early = drawnFor(alt, practice.start + 1.0);
    assert.equal(sceneFor(alt, practice.start + 1.0).state, 'half-open', `after ${first}`);
    assert.ok(early.texts.some((item) => item.text === 'half-open' && near(item.x, (BX0 + BX1) / 2)), 'the badge reads half-open');
    assert.ok(early.texts.some((item) => item.text === `trial successes 1 of ${alt.data.recovery}`), 'one trial success of two');
    const end = drawnFor(alt, alt.timeline.duration);
    assert.equal(sceneFor(alt, alt.timeline.duration).state, 'closed', `after ${second}`);
    assert.ok(end.texts.some((item) => item.text === 'closed' && near(item.x, (BX0 + BX1) / 2)), 'the badge reads closed');
    assert.ok(end.texts.some((item) => item.text.endsWith(`, closes after ${alt.data.recovery} trial successes`)), 'the title states the practice rule');
    for (const record of alt.stored.practice.records) {
      const row = `${record.id.padEnd(4)} ${record.before.padEnd(10)} ${record.action}`;
      assert.ok(end.texts.some((item) => item.text === row), `the practice log holds "${row}"`);
    }
  }
});

test('each further input: every text stays on the canvas, arrival labels at the same height never touch, chips stay apart, and the log fits its panel', () => {
  const width = (item) => item.text.length * 0.6 * Number(/([\d.]+)px/.exec(item.font)[1]);
  for (const alt of alternates) {
    const xs = alt.data.calls.map((call) => xOf(call.t));
    xs.forEach((x, index) => {
      assert.ok(x >= AX0 && x <= xOf(6.5), `${alt.data.calls[index].id} on the axis`);
      if (index) assert.ok(x - xs[index - 1] >= 12, 'neighbouring chips (radius 5) stay apart');
      if (index >= 2) assert.ok(x - xs[index - 2] >= (alt.data.calls[index].id.length + alt.data.calls[index - 2].id.length) * 0.3 * 10.5 + 4, 'labels two apart share a height and never touch');
    });
    assert.ok(LY0 + 44 + (alt.data.calls.length - 1) * 26 + 4 <= LY1, 'the last log row inside the panel');
    for (let t = 0; t <= alt.timeline.duration + 1e-9; t += 0.25) {
      for (const item of drawnFor(alt, Math.min(t, alt.timeline.duration)).texts.filter((each) => each.alpha > 0)) {
        const left = item.align === 'center' ? item.x - width(item) / 2 : item.x;
        assert.ok(left >= 0 && left + width(item) <= W && item.y > 10 && item.y <= H, `"${item.text}" on the canvas at ${t}`);
        if (item.x >= LX) assert.ok(left + width(item) <= LX + LW, `"${item.text}" inside the log panel at ${t}`);
      }
    }
  }
});
