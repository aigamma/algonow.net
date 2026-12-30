// The lesson animation must replay the real retry loop: its trace is compared
// with the fixture the Python suite derives from solution.py and the practice
// answer, its timeline must be a reading pace, and its scenes must stay
// consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, py, W, H } from '../scenarios/retry-with-backoff/visuals/retryBackoffModel.js';
import { DROP, CLOSE_IN, COLOR, LANE_Y, GHOST_Y, xOf, outcomeLabel, outcomeDrop } from '../scenarios/retry-with-backoff/visuals/retryBackoffModel.js';
import { near as within, motionRecorder } from './helpers/lesson-motion.mjs';

const read = (relative) => JSON.parse(fs.readFileSync(new URL(relative, import.meta.url), 'utf8'));
const data = read('../scenarios/retry-with-backoff/python/fixtures/scripts.json');
const expected = read('../scenarios/retry-with-backoff/python/fixtures/expected-trace.json');
const alternates = read('../scenarios/retry-with-backoff/python/fixtures/alternate-inputs.json');
const trace = buildTrace(data);
const timeline = buildTimeline(trace, data);

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.equal(py(1), '1.0');
  assert.equal(py(0.5), '0.5');
  assert.equal(py(3.5), '3.5');
});

test('the timeline is a reading pace and complete: no beat under a second, about half a minute in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 1, `${beat.kind} lasts ${beat.duration} seconds`);
  const attempts = timeline.beats.filter((b) => b.kind === 'attempt');
  for (const beat of attempts) assert.ok(beat.duration >= 2 && beat.duration <= 3, 'two to three seconds per attempt');
  assert.equal(attempts.length, 8, 'three, four, and one attempts');
  assert.deepEqual(attempts.map((b) => b.lane), [0, 0, 0, 1, 1, 1, 1, 2]);
  assert.equal(timeline.beats.filter((b) => b.kind === 'budget').length, 1);
});

test('captions state the measured waits, the cap, the untouched error, and the budget arithmetic', () => {
  const captions = timeline.beats.map((beat) => `${beat.caption} ${beat.captionLate || ''}`).join(' ');
  for (const phrase of ['0.5 × 1 = 0.5 s', '0.5 × 2 = 1.0 s', '0.5 × 4 = 2.0 s', 'after 1.5 s of waiting over 3 attempts',
    'gave up after 4 attempts, 3.5 s waited', 'not retried, raised at once', '4 calls in the same instant',
    '0.5 + 1.0 + 2.0 = 3.5 s would exceed the budget of 3.0 s: give up after attempt 3', '1.5 s waited over 3 attempts']) {
    assert.ok(captions.includes(phrase), phrase);
  }
});

test('the final scene shows every attempt, the budget cut on the second lane, and no ghost', () => {
  const end = sceneAt(timeline, trace, data, timeline.duration);
  assert.deepEqual(end.lanes.map((lane) => lane.attempts.length), [3, 4, 1]);
  for (const lane of end.lanes) for (const a of lane.attempts) { assert.equal(a.alpha, 1); if (a.wait !== null) assert.equal(a.bracket, 1); }
  assert.deepEqual(end.lanes[1].attempts.map((a) => a.cut), [false, false, true, true], 'attempts three and four are cut by the budget');
  assert.deepEqual(end.lanes[1].attempts.map((a) => a.at), [0, 0.5, 1.5, 3.5]);
  assert.equal(end.shipped, 0);
  assert.equal(end.budget.alpha, 1);
  assert.equal(end.budget.at, 3);
  assert.equal(end.finished, true);
});

test('every sampled moment is consistent: attempts appear in order, brackets never exceed their waits', () => {
  let sawShipped = false;
  for (let t = 0; t <= timeline.duration; t += 0.25) {
    const scene = sceneAt(timeline, trace, data, t);
    assert.ok(scene.caption.length > 20, `caption at ${t}`);
    if (scene.shipped > 0.99) sawShipped = true;
    for (const lane of scene.lanes) {
      let previous = 1;
      for (const a of lane.attempts) {
        assert.ok(a.alpha >= 0 && a.alpha <= 1 && a.bracket >= 0 && a.bracket <= 1);
        assert.ok(a.at >= 0 && a.at <= 4, 'every attempt starts within the four-second axis');
        assert.ok(a.alpha <= previous + 1e-9, `attempt ${a.attempt} visible before its predecessor at ${t}`);
        previous = a.alpha;
      }
    }
  }
  assert.ok(sawShipped, 'the tight loop that shipped must be shown');
});

test('drawScene runs against a bare 2D context at sampled moments', () => {
  const calls = new Set();
  const ctx = new Proxy({}, {
    get: (target, key) => (key === 'canvas' ? { width: W, height: H } : (...args) => { calls.add(String(key)); return undefined; }),
    set: () => true,
  });
  for (const t of [0, 1, 2, 3, 3.5, 4.5, 6, 8.5, 12, 15, 18.5, 20, 22, 24, 26, 28, timeline.duration]) {
    drawScene(ctx, sceneAt(timeline, trace, data, t));
  }
  for (const needed of ['fillRect', 'fillText', 'stroke', 'fill', 'beginPath', 'arc', 'setLineDash']) assert.ok(calls.has(needed), needed);
});

// ---------------------------------------------------------------- motion

// The recorder of the moving figures, measuring text as the QA recorder does (six pixels a character).
const measureText = (text) => ({ width: String(text).length * 6 });
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const drawnAt = (seconds) => {
  const out = motionRecorder(W, H);
  const ctx = new Proxy(out.ctx, { get: (target, key) => (key === 'measureText' ? measureText : target[key]), set: (target, key, value) => { target[key] = value; return true; } });
  const now = scene(seconds);
  drawScene(ctx, now);
  return { ...out, scene: now };
};
const rising = (values, what) => values.forEach((value, step) => step === 0 || assert.ok(value >= values[step - 1] - 1e-9, `${what} only goes one way`));
const distinct = (values) => new Set(values.map((value) => value.toFixed(2))).size;
// Every 0.02 s of a step, and its very last moment.
const framesIn = (beat) => {
  const out = [];
  for (let t = beat.start; t < beat.start + beat.duration - 1e-6; t += 0.02) out.push([t, drawnAt(t)]);
  out.push([beat.start + beat.duration - 1e-6, drawnAt(beat.start + beat.duration - 1e-6)]);
  return out;
};
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
// A text that drops (or, with `below`, rises) DROP px into its place and settles there; gives when it was first seen.
const comesIn = (frames, find, rest, what, below = false) => {
  const items = frames.map(([t, drawn]) => [t, drawn.texts.find((item) => item.alpha > 0 && find(item))]).filter(([, item]) => item);
  const values = items.map(([, item]) => item.y);
  assert.ok(values.length > 0, `${what} is drawn`);
  rising(below ? values.map((y) => -y) : values, what);
  assert.ok(distinct(values) >= 5 && within(values[0], rest + (below ? DROP : -DROP), 1) && within(values[values.length - 1], rest, 1e-9), `${what} comes ${DROP} px into place`);
  return items[0][0];
};
// A ring path that closes in on its box from CLOSE_IN px out, in its colour; gives when it was first seen.
const ringCloses = (frames, color, box, what) => {
  const own = (drawn) => drawn.paths.find((item) => item.kind === 'stroke' && item.color === color && item.alpha > 0 && within((item.box[0] + item.box[2]) / 2, box[0] + box[2] / 2, 1e-6) && within((item.box[1] + item.box[3]) / 2, box[1] + box[3] / 2, 1e-6) && within(item.box[3] - item.box[1] - (item.box[2] - item.box[0]), box[3] - box[2], 1e-6));
  const widths = frames.map(([, drawn]) => own(drawn)).filter(Boolean).map((item) => item.box[2] - item.box[0]);
  assert.ok(widths.length > 0, `${what} is ringed`);
  rising(widths.map((w) => -w), `the ring on ${what}`);
  assert.ok(distinct(widths) >= 5 && within(widths[0], box[2] + 2 * CLOSE_IN, 0.6) && within(widths[widths.length - 1], box[2], 1e-9), `the ring on ${what} is seen closing in`);
  return frames.find(([, drawn]) => own(drawn))[0];
};
const centred = (text, x, y) => [x - (text.length * 6) / 2 - 4, y - 11, text.length * 6 + 8, 15];
const colorOf = (outcome) => (outcome === 'ok' ? COLOR.green : outcome === 'rate limited' ? COLOR.amber : COLOR.red);
const attemptBeats = timeline.beats.filter((beat) => beat.kind === 'attempt');
const endScene = scene(timeline.duration);
const outcomeBox = (lane, index) => {
  const a = endScene.lanes[lane].attempts[index];
  return centred(outcomeLabel(endScene.lanes[lane], a), xOf(a.at), LANE_Y[lane] + (a.wait !== null ? 42 : 31));
};

test('the lanes drop into place one after another, and the four calls that shipped drop onto the same instant one after another', () => {
  const frames = framesIn(beatOf('intro'));
  const lanes = ['Script 1', 'Script 2', 'Script 3'].map((name, lane) => comesIn(frames, (item) => item.text === name && within(item.x, 40), LANE_Y[lane] - 12, `the lane of ${name}`));
  rising(lanes, 'one lane after another');
  assert.equal(distinct(lanes), 3);
  const dots = [0, 1, 2, 3].map((n) => {
    const rest = GHOST_Y - 16 + n * 10;
    const own = (drawn) => drawn.paths.find((item) => item.kind === 'fill' && item.color === COLOR.red && within(item.box[2] - item.box[0], 9, 1e-9) && within((item.box[0] + item.box[2]) / 2, xOf(0), 1e-9) && (item.box[1] + item.box[3]) / 2 >= rest - DROP - 1e-9 && (item.box[1] + item.box[3]) / 2 <= rest + 1e-9);
    const seen = frames.map(([t, drawn]) => [t, own(drawn)]).filter(([, item]) => item);
    const ys = seen.map(([, item]) => (item.box[1] + item.box[3]) / 2);
    rising(ys, `call ${n + 1} that shipped`);
    assert.ok(distinct(ys) >= 5 && within(ys[0], rest - DROP, 1) && within(ys.at(-1), rest, 1e-9), `call ${n + 1} drops onto 0 s`);
    return seen[0][0];
  });
  rising(dots, 'one call after another');
  assert.equal(distinct(dots), 4);
  comesIn(frames, (item) => item.text === '4 calls at 0 s, then nothing', GHOST_Y + 4, 'the line of what shipped');
  assert.ok(dots[0] > lanes[2], 'what shipped comes after the lanes');
});

test("each attempt's dot grows where it starts, its name drops in, its outcome rises in, and the length of its wait rises in once its bracket is whole", () => {
  for (const beat of attemptBeats) {
    const frames = framesIn(beat);
    const run = trace.runs[beat.lane];
    const a = run.attempts[beat.index];
    const y = LANE_Y[beat.lane];
    const x = xOf(a.at);
    const radii = frames.map(([, drawn]) => drawn.paths.find((item) => item.kind === 'fill' && item.color === colorOf(a.outcome) && within((item.box[0] + item.box[2]) / 2, x, 1e-9) && within((item.box[1] + item.box[3]) / 2, y, 1e-9))).filter(Boolean).map((item) => (item.box[2] - item.box[0]) / 2);
    rising(radii, `the dot of ${run.name} attempt ${a.attempt}`);
    assert.ok(distinct(radii) >= 5 && within(radii.at(-1), 8, 1e-9), `the dot of ${run.name} attempt ${a.attempt} grows`);
    comesIn(frames, (item) => item.text === `attempt ${a.attempt}` && within(item.x, x, 1e-9) && item.y < y && item.y > y - 34, y - 14, `the name of ${run.name} attempt ${a.attempt}`);
    const label = outcomeLabel(scene(beat.start + beat.duration - 1e-6).lanes[beat.lane], scene(beat.start + beat.duration - 1e-6).lanes[beat.lane].attempts[beat.index]);
    comesIn(frames, (item) => item.text === label && within(item.x, x, 1e-9) && item.y > y && item.y < y + 60, y + (a.wait !== null ? 42 : 31), `the outcome of ${run.name} attempt ${a.attempt}`, true);
    if (a.wait === null) continue;
    const ends = frames.map(([t, drawn]) => [t, drawn.paths.find((item) => item.kind === 'stroke' && item.color === COLOR.blue && within(item.box[1], y + 18, 1e-9) && within(item.box[3], y + 18, 1e-9) && within(item.box[0], x + 8, 1e-9))]).filter(([, item]) => item);
    rising(ends.map(([, item]) => item.box[2]), `the bracket after ${run.name} attempt ${a.attempt}`);
    assert.ok(within(ends.at(-1)[1].box[2], xOf(a.at + a.wait) - 2, 1e-9), `the bracket after ${run.name} attempt ${a.attempt} reaches the next attempt`);
    const whole = ends.find(([, item]) => within(item.box[2], xOf(a.at + a.wait) - 2, 1e-9))[0];
    const wait = comesIn(frames, (item) => item.text === `${py(a.wait)} s` && within(item.x, (x + xOf(a.at + a.wait)) / 2, 1e-9) && item.y > y, y + 31, `the wait after ${run.name} attempt ${a.attempt}`, true);
    assert.ok(wait >= whole - 1e-9, 'the length of a wait comes when its bracket is whole');
  }
});

test('a ring closes on the outcome that ends each script: the answer in green, the cap and the ValueError in red', () => {
  const ends = attemptBeats.filter((beat) => trace.runs[beat.lane].attempts[beat.index].wait === null);
  assert.deepEqual(ends.map((beat) => [beat.lane, beat.index]), [[0, 2], [1, 3], [2, 0]]);
  const colors = [COLOR.green, COLOR.red, COLOR.red];
  ends.forEach((beat, k) => {
    const lane = scene(beat.start + beat.duration - 1e-6).lanes[beat.lane];
    const a = lane.attempts[beat.index];
    const label = outcomeLabel(lane, a);
    assert.equal(label, ['ok', 'timeout: gave up', 'ValueError, not retried'][k]);
    ringCloses(framesIn(beat), colors[k], centred(label, xOf(a.at), LANE_Y[beat.lane] + 31), `"${label}"`);
  });
});

test('in the outro a ring closes on each lane in turn, as the caption reads its total wait', () => {
  const frames = framesIn(beatOf('outro'));
  const order = [COLOR.green, COLOR.red, COLOR.red].map((color, lane) => ringCloses(frames, color, [25, LANE_Y[lane] - 37, W - 50, 83], `lane ${lane + 1}`));
  rising(order, 'one lane after another');
  assert.equal(distinct(order), 3);
});

test('the budget line grows down the second lane under its label; the cut reddens the third wait from left to right while the crosses grow and never made drops in; rings add up the waits against the budget', () => {
  const intro = framesIn(beatOf('budget-intro'));
  const y = LANE_Y[1];
  const reach = intro.map(([, drawn]) => drawn.paths.find((item) => item.kind === 'stroke' && item.color === COLOR.amber && within(item.box[0], xOf(3), 1e-9) && within(item.box[1], y - 34, 1e-9))).filter(Boolean).map((item) => item.box[3]);
  rising(reach, 'the budget line');
  assert.ok(distinct(reach) >= 5 && within(reach.at(-1), y + 34, 1e-9), 'the budget line grows down the lane');
  comesIn(intro, (item) => item.text === 'budget 3.0 s', y - 40, 'the label of the budget');
  const frames = framesIn(beatOf('budget'));
  const red = frames.map(([, drawn]) => drawn.paths.find((item) => item.kind === 'stroke' && item.color === COLOR.red && within(item.box[1], y + 18, 1e-9) && within(item.box[3], y + 18, 1e-9) && within(item.box[0], xOf(1.5) + 8, 1e-9))).filter(Boolean).map((item) => item.box[2]);
  rising(red, 'the red of the cut');
  assert.ok(distinct(red) >= 5 && within(red.at(-1), xOf(3.5) - 2, 1e-9), 'the cut reddens the whole third wait');
  for (const at of [1.5, 3.5]) {
    const arms = frames.map(([, drawn]) => drawn.paths.find((item) => item.kind === 'stroke' && item.color === COLOR.red && within((item.box[0] + item.box[2]) / 2, xOf(at), 1e-9) && within((item.box[1] + item.box[3]) / 2, y, 1e-9) && item.box[2] - item.box[0] > 0 && item.box[3] - item.box[1] > 0 && within(item.box[2] - item.box[0], item.box[3] - item.box[1], 1e-9))).filter(Boolean).map((item) => item.box[2] - item.box[0]);
    rising(arms, `the cross at ${at} s`);
    assert.ok(distinct(arms) >= 5 && within(arms.at(-1), 22, 1e-9), `the cross at ${at} s grows`);
  }
  comesIn(frames, (item) => item.text === 'never made' && within(item.x, xOf(3.5), 1e-9), y + 31, 'never made');
  const sums = [[COLOR.blue, '0.5 s', 0, 0.5], [COLOR.blue, '1.0 s', 0.5, 1.5], [COLOR.red, '2.0 s', 1.5, 3.5]].map(([color, text, from, to]) => ringCloses(frames, color, centred(text, (xOf(from) + xOf(to)) / 2, y + 31), `the wait of ${text}`));
  const budget = ringCloses(frames, COLOR.amber, centred('budget 3.0 s', xOf(3), y - 40), 'the budget');
  rising([...sums, budget], 'the waits one after another, then the budget');
  assert.equal(distinct([...sums, budget]), 4);
});

test('at the end a red ring closes on the attempt the budget saves', () => {
  ringCloses(framesIn(beatOf('final')), COLOR.red, outcomeBox(1, 3), 'never made');
  assert.equal(outcomeLabel(endScene.lanes[1], endScene.lanes[1].attempts[3]), 'never made');
});

test('every step ends on its own picture: no ring, every dot, cross, bracket and text in place', () => {
  const rests = [36, 70, GHOST_Y - 8, GHOST_Y + 8, GHOST_Y + 4, LANE_Y[1] - 40, ...LANE_Y.flatMap((y) => [y - 12, y + 4, y - 14, y + 31, y + 42])];
  for (const beat of timeline.beats) {
    const drawn = drawnAt(beat.start + beat.duration - 1e-6);
    const boxes = drawn.paths.filter((item) => item.kind === 'stroke' && item.alpha > 0 && item.box[2] - item.box[0] > 0 && item.box[3] - item.box[1] > 0);
    for (const item of boxes) assert.ok(within(item.box[2] - item.box[0], 22, 1e-9) && within(item.box[3] - item.box[1], 22, 1e-9), `only whole crosses, no ring, at the end of ${beat.kind}`);
    for (const item of drawn.texts) assert.ok(rests.some((y) => within(item.y, y, 1e-9)), `"${item.text}" in place at the end of ${beat.kind}`);
    for (const dot of drawn.paths.filter((item) => item.kind === 'fill')) {
      const r = (dot.box[2] - dot.box[0]) / 2;
      assert.ok([4.5, 7, 8].some((size) => within(r, size, 1e-9)), `a dot at its own size at the end of ${beat.kind}`);
    }
    const red = drawn.paths.filter((item) => item.kind === 'stroke' && item.color === COLOR.red && within(item.box[1], LANE_Y[1] + 18, 1e-9) && within(item.box[3], LANE_Y[1] + 18, 1e-9));
    for (const line of red) assert.ok(within(line.box[2], xOf(3.5) - 2, 1e-9), `the cut wait whole at the end of ${beat.kind}`);
  }
});

// After each rest the figure plays another three scripts with their own cap,
// first wait and budget. Each must replay what the Python functions do, and
// every caption and label must state that input's own attempts and waits.
const FURTHER = [
  { phrases: ['3 attempts at most, a first wait of 1.0 s', 'On script 2, which never recovers, it made 3 calls in the same instant',
    'Script 1: attempt 1 at 0.0 s: rate limited (429 too many requests). Wait 1.0 × 1 = 1.0 s before attempt 2.',
    'Script 2: attempt 2 at 1.0 s: rate limited (429 too many requests). Wait 1.0 × 2 = 2.0 s before attempt 3.',
    'gave up after 3 attempts, 3.0 s waited', 'Script 3: attempt 2 at 1.0 s: invalid request (prompt is empty).',
    'Total waits: 1.0 s to recover, 3.0 s before giving up, 1.0 s before the invalid request.', 'a wait budget of 2.5 s in all, on script 2.',
    '1.0 + 2.0 = 3.0 s would exceed the budget of 2.5 s: give up after attempt 2.',
    'With the budget the second wait is never taken: 1.0 s waited over 2 attempts. Without it, 3.0 s over 3.'],
    labels: [['rate limited', 'ok'], ['timeout', 'rate limited', 'never made'], ['timeout', 'ValueError, not retried']], cut: [false, true, true], budget: 2.5 },
  { phrases: ['4 attempts at most, a first wait of 0.5 s', 'On the all-timeout script it made 4 calls in the same instant',
    'Script 1: attempt 4 at 3.5 s: ok. The answer comes back after 3.5 s of waiting over 4 attempts.',
    'Script 3: attempt 3 at 1.5 s: invalid request (prompt is empty).',
    'Total waits: 3.5 s to recover, 3.5 s before giving up, 1.5 s before the invalid request.', 'a wait budget of 2.0 s in all, on the all-timeout script.',
    '0.5 + 1.0 + 2.0 = 3.5 s would exceed the budget of 2.0 s: give up after attempt 3.',
    'With the budget the third wait is never taken: 1.5 s waited over 3 attempts. Without it, 3.5 s over 4.'],
    labels: [['timeout', 'timeout', 'rate limited', 'ok'], ['timeout', 'timeout', 'timeout', 'never made'], ['timeout', 'timeout', 'ValueError, not retried']], cut: [false, false, true, true], budget: 2 },
];

test('the further inputs replay what the Python functions do, and their captions and labels state their own attempts and waits', () => {
  assert.equal(alternates.length, FURTHER.length);
  alternates.forEach(({ input, trace: stored }, index) => {
    const own = buildTrace(input);
    assert.deepEqual(own, stored);
    const line = buildTimeline(own, input);
    const captions = line.beats.map((beat) => `${beat.caption} ${beat.captionLate || ''}`).join(' ');
    for (const phrase of FURTHER[index].phrases) assert.ok(captions.includes(phrase), `input ${index + 2}: ${phrase}`);
    const end = sceneAt(line, own, input, line.duration);
    assert.deepEqual(end.lanes.map((lane) => lane.attempts.map((a) => outcomeLabel(lane, a))), FURTHER[index].labels, `input ${index + 2}: labels at rest`);
    assert.deepEqual(end.lanes[1].attempts.map((a) => a.cut), FURTHER[index].cut, `input ${index + 2}: the budget cuts the wait after the second-to-last attempt`);
    assert.equal(end.budget.at, FURTHER[index].budget);
    for (const lane of end.lanes) for (const a of lane.attempts) assert.ok(a.at <= 4 && (a.wait === null || a.at + a.wait <= 4), `input ${index + 2}: within the axis`);
  });
});

test('a ValueError that follows a retry is written under the wait before it, and the lesson\'s own single ValueError stays where it was', () => {
  const ownEnd = endScene.lanes[2];
  assert.equal(outcomeDrop(ownEnd, ownEnd.attempts[0]), 31);
  for (const { input, trace: stored } of alternates) {
    const line = buildTimeline(stored, input);
    const lane = sceneAt(line, stored, input, line.duration).lanes[2];
    const last = lane.attempts[lane.attempts.length - 1];
    assert.equal(outcomeLabel(lane, last), 'ValueError, not retried');
    assert.equal(outcomeDrop(lane, last), 42, 'below the length of the wait before it');
    for (const a of lane.attempts.slice(0, -1)) assert.equal(outcomeLabel(lane, a), a.outcome, 'an earlier retry keeps its own outcome');
  }
});
