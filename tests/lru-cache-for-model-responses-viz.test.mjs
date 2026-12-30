// The lesson animation must replay the real cache: its trace is compared with
// the fixture the Python suite derives from solution.py and practice_answer.py,
// its timeline must be a reading pace, and its scenes must stay consistent at
// every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, cachedAnswer, keyFor, W, H } from '../scenarios/lru-cache-for-model-responses/visuals/lruCacheModel.js';

const read = (relative) => JSON.parse(fs.readFileSync(new URL(relative, import.meta.url), 'utf8'));
const data = read('../scenarios/lru-cache-for-model-responses/python/fixtures/requests.json');
const expected = read('../scenarios/lru-cache-for-model-responses/python/fixtures/expected-trace.json');
const trace = buildTrace(data);
const timeline = buildTimeline(trace, data);
const kinds = timeline.beats.map((beat) => beat.kind);

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.equal(keyFor('Rotate  a key?'), 'rotate a key?');
  assert.throws(() => cachedAnswer(new Map(), 'Rotate a key?', 0, () => 'x', { calls: 0, hits: 0, evictions: 0 }), /capacity must be at least 1/);
  assert.deepEqual(trace.steps.map((step) => step.outcome), ['miss', 'miss', 'miss', 'hit', 'hit', 'miss', 'hit', 'hit', 'miss']);
  assert.deepEqual([trace.totals.calls, trace.fifo.calls, trace.no_cache_calls, trace.practice.totals.calls], [5, 7, 9, 6]);
});

test('the timeline is a reading pace and complete: no beat under a second, about half a minute in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 1, `${beat.kind} lasts ${beat.duration} seconds`);
  for (const beat of timeline.beats.filter((b) => b.kind === 'request')) assert.ok(beat.duration >= 2.2 && beat.duration <= 3, 'a steady beat for the repetitive requests');
  assert.equal(kinds.filter((kind) => kind === 'request').length, data.requests.length);
  assert.deepEqual(kinds.filter((kind) => kind !== 'request'), ['intro', 'outro', 'practice-intro', 'practice']);
});

test('captions state the measured outcomes and the final scene holds the practice totals', () => {
  const captions = timeline.beats.map((beat) => `${beat.caption} ${beat.captionLate || ''}`).join(' ');
  for (const phrase of ['9 requests arrive over 46 minutes', '4 distinct questions', 'no cache. Every request was a model call: 9 calls',
    'r1 "Rotate a key?" has key "rotate a key?"', 'the model is called (call 1)', 'r4 "rotate a key?"', 'already cached, so no model call',
    'r6 "Lost key recovery?"', 'the oldest entry "find my invoice?" is evicted', '4 calls, 2 hits, 1 eviction.', 'r9 "Find my invoice?"', '"lost key recovery?" is evicted',
    '5 model calls, 4 hits, 2 evictions for 9 requests', 'First-in-first-out on the same requests: 7 calls', 'r7 and r8 found their answers already evicted',
    'expires after 40 minutes', 'At minute 42, r7 finds "rotate a key?" inserted at minute 0: 42 minutes old', 'r8 at minute 44 finds an entry 29 minutes old, still a hit',
    '6 calls, 3 hits, 1 expired, 2 evictions']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  const end = sceneAt(timeline, trace, data, timeline.duration);
  assert.deepEqual(end.counters, { requests: 9, calls: 6, hits: 3, evictions: 2, expired: 1 });
  assert.deepEqual([...end.slots].sort((a, b) => a.position - b.position).map((slot) => slot.key), expected.practice.steps[6].order);
  assert.equal(end.slots.find((slot) => slot.key === 'rotate a key?').state, 'expired');
  assert.equal(end.bars.cacheCalls, 6);
  assert.equal(end.finished, true);
});

test('at the end of each request beat the shelf holds exactly the recorded order and the counters match', () => {
  for (const beat of timeline.beats.filter((b) => b.kind === 'request')) {
    const scene = sceneAt(timeline, trace, data, beat.start + beat.duration - 0.01);
    const resting = scene.slots.filter((slot) => slot.state !== 'evict');
    assert.deepEqual(resting.sort((a, b) => a.position - b.position).map((slot) => slot.key), beat.step.order, `order after ${beat.step.id}`);
    assert.deepEqual([scene.counters.calls, scene.counters.hits, scene.counters.evictions], [beat.step.calls, beat.step.hits, beat.step.evictions], `counters after ${beat.step.id}`);
    assert.equal(scene.counters.requests, beat.index + 1);
    assert.equal(scene.request.outcome, beat.step.outcome);
    assert.equal(scene.tray.length, beat.step.evictions);
  }
  const outro = timeline.beats.find((beat) => beat.kind === 'outro');
  const atOutro = sceneAt(timeline, trace, data, outro.start + 1.5);
  assert.deepEqual(atOutro.counters, { requests: 9, calls: 5, hits: 4, evictions: 2, expired: null });
  assert.equal(atOutro.bars.fifoAlpha, 1);
});

test('every sampled moment is consistent: never more than three resting slots, counters never fall, captions present', () => {
  let lastCalls = 0;
  let lastRequests = 0;
  const practice = timeline.beats.find((beat) => beat.kind === 'practice');
  for (let t = 0; t <= timeline.duration; t += 0.25) {
    const scene = sceneAt(timeline, trace, data, t);
    assert.ok(scene.caption.length > 20, `caption at ${t}`);
    assert.ok(scene.slots.filter((slot) => slot.state !== 'evict').length <= data.capacity, `slots at ${t}`);
    for (const slot of scene.slots) assert.ok(slot.position >= -1 && slot.position < data.capacity, `slot position at ${t}`);
    if (t < practice.start) {
      assert.ok(scene.counters.calls >= lastCalls, `calls fell at ${t}`);
      assert.ok(scene.counters.requests >= lastRequests, `requests fell at ${t}`);
      lastCalls = scene.counters.calls;
      lastRequests = scene.counters.requests;
    }
    assert.equal(scene.queue.length, data.requests.length);
  }
});

test('drawScene runs against a bare 2D context at sampled moments', () => {
  const calls = new Set();
  const ctx = new Proxy({}, {
    get: (target, key) => (key === 'canvas' ? { width: W, height: H } : (...args) => { calls.add(String(key)); return undefined; }),
    set: () => true,
  });
  for (const t of [0, 1, 2, 3, 3.4, 4.2, 5.5, 8, 10.8, 13.5, 16, 18.4, 20.5, 23, 26, 26.8, 28, 29.4, 30.2, 31.5, timeline.duration]) {
    drawScene(ctx, sceneAt(timeline, trace, data, t));
  }
  for (const needed of ['fillRect', 'fillText', 'stroke', 'fill', 'beginPath', 'setLineDash']) assert.ok(calls.has(needed), needed);
});

// After each rest the figure handles another stream of requests. Each must
// replay what the Python functions do, its captions must state its own
// requests and outcomes, its shelf, counters and tray must match the recorded
// run at the end of every request, and its practice must show the one expiry
// its counters count, on an entry that travels to the recent end.
import { motionRecorder } from './helpers/lesson-motion.mjs';
const alternateTraces = read('../scenarios/lru-cache-for-model-responses/python/fixtures/alternate-traces.json');
const alternates = read('../scenarios/lru-cache-for-model-responses/python/fixtures/alternate-inputs.json').map((input, index) => {
  const own = buildTrace(input);
  return { data: input, stored: alternateTraces[index], trace: own, timeline: buildTimeline(own, input) };
});
const FURTHER = [
  ['9 requests arrive over 42 minutes, 3 distinct questions once case and spacing are normalized. The cache holds 2 answers',
    'Every request was a model call: 9 calls for 3 distinct questions.',
    'r4 "Where are build logs?" has key "where are build logs?": not in the cache, so the model is called (call 3); the cache is over capacity, so the oldest entry "roll back a release?" is evicted. 3 calls, 1 hit, 1 eviction.',
    'r7 "Where are  build logs?" has key "where are build logs?": already cached, so no model call',
    'the oldest entry "why did my deploy fail?" is evicted. 4 calls, 4 hits, 2 evictions.',
    '4 model calls, 5 hits, 2 evictions for 9 requests. No cache: 9 calls. First-in-first-out on the same requests: 6 calls, because r5 and r9 found their answers already evicted',
    'expires after 30 minutes',
    'At minute 31, r5 finds "why did my deploy fail?" inserted at minute 0: 31 minutes old, over the time to live, so it expires and the model is called again. r6 at minute 33 finds an entry 19 minutes old, still a hit. 5 calls, 4 hits, 1 expired, 2 evictions.'],
  ['10 requests arrive over 33 minutes, 4 distinct questions once case and spacing are normalized. The cache holds 3 answers',
    'r6 "Download an  invoice?" has key "download an invoice?": already cached, so no model call',
    'the oldest entry "change my card?" is evicted. 4 calls, 1 hit, 1 eviction.',
    'the oldest entry "add a seat?" is evicted. 5 calls, 3 hits, 2 evictions.',
    'the oldest entry "download an invoice?" is evicted. 6 calls, 4 hits, 3 evictions.',
    '6 model calls, 4 hits, 3 evictions for 10 requests. No cache: 10 calls. First-in-first-out on the same requests: 8 calls, because r6 and r9 found their answers already evicted',
    'expires after 20 minutes',
    'At minute 22, r6 finds "download an invoice?" inserted at minute 0: 22 minutes old, over the time to live, so it expires and the model is called again. r7 at minute 24 finds an entry 15 minutes old, still a hit. 7 calls, 3 hits, 1 expired, 3 evictions.'],
];
const sceneOf = (run, seconds) => sceneAt(run.timeline, run.trace, run.data, seconds);
// The recorder, with rounded rectangles recorded as rectangles.
const drawnFor = (run, seconds) => {
  const out = motionRecorder(W, H);
  const ctx = new Proxy(out.ctx, {
    get: (target, key) => (key === 'roundRect' ? (x, y, w, h) => target.rect(x, y, w, h) : target[key]),
    set: (target, key, value) => { target[key] = value; return true; },
  });
  drawScene(ctx, sceneOf(run, seconds));
  return out;
};

test('the further inputs replay what the Python solution does, and their captions state their own requests and outcomes', () => {
  assert.equal(alternates.length, FURTHER.length);
  alternates.forEach((alt, index) => {
    assert.deepEqual(alt.trace, alt.stored);
    const captions = alt.timeline.beats.map((beat) => `${beat.caption} ${beat.captionLate || ''}`).join(' ');
    for (const phrase of FURTHER[index]) assert.ok(captions.includes(phrase), `input ${index + 2}: ${phrase}`);
    assert.ok(!/rotate a key|list call scope|find my invoice|lost key recovery|expires after 40/i.test(captions), `input ${index + 2} borrows nothing from the lesson's requests`);
    assert.ok(alt.timeline.duration >= 25 && alt.timeline.duration <= 45, `input ${index + 2} lasts about half a minute`);
    assert.equal(alt.timeline.beats.filter((beat) => beat.kind === 'request').length, alt.data.requests.length);
  });
  assert.deepEqual(alternates.map((alt) => alt.trace.steps.map((step) => step.outcome[0]).join('')), ['mmhmhhhmh', 'mmmhmhhmhm']);
  assert.deepEqual(alternates.map((alt) => alt.trace.fifo.outcomes.map((outcome) => outcome[0]).join('')), ['mmhmmhhmm', 'mmmhmmhmmm'], 'first-in-first-out misses r5 and r9, then r6 and r9');
});

test('each further input: at the end of every request the shelf holds the recorded order, the counters and the tray match, and an evicted entry has dropped into the next tray slot', () => {
  for (const alt of alternates) {
    for (const beat of alt.timeline.beats.filter((b) => b.kind === 'request')) {
      const step = beat.step;
      const end = sceneOf(alt, beat.start + beat.duration - 0.01);
      assert.ok(end.slots.every((slot) => slot.state === 'stay' || (slot.state === 'enter' && slot.alpha === 1)), `nothing in flight after ${step.id}`);
      assert.deepEqual([...end.slots].sort((a, b) => a.position - b.position).map((slot) => slot.key), step.order, `order after ${step.id}`);
      assert.deepEqual([end.counters.calls, end.counters.hits, end.counters.evictions, end.counters.requests], [step.calls, step.hits, step.evictions, beat.index + 1], `counters after ${step.id}`);
      assert.equal(end.request.outcome, step.outcome);
      const evictedSoFar = alt.trace.steps.slice(0, beat.index + 1).filter((s) => s.evicted).map((s) => s.evicted);
      assert.deepEqual(end.tray.map((item) => item.key), evictedSoFar, `tray after ${step.id}`);
      if (step.evicted) {
        const before = alt.trace.steps[beat.index - 1].order;
        const positions = [];
        for (let t = beat.start; t < beat.start + beat.duration; t += 0.05) {
          const slot = sceneOf(alt, t).slots.find((s) => s.key === step.evicted && s.state === 'evict');
          if (slot) positions.push([slot.position, slot.drop]);
        }
        assert.ok(positions.length >= 8, `${step.evicted} is seen dropping`);
        const [from, to] = [before.indexOf(step.evicted), evictedSoFar.length - 1];
        positions.forEach(([position, drop], i) => {
          assert.ok(Math.abs(position - (from + (to - from) * drop)) < 1e-9, `${step.evicted} drops straight toward tray slot ${to}`);
          if (i) assert.ok(drop >= positions[i - 1][1], 'and only goes down');
        });
      }
    }
  }
});

test('each further input: the practice replays its one expiry, the expired entry travelling from its slot to the recent end, and the end holds the practice totals', () => {
  for (const alt of alternates) {
    const beat = alt.timeline.beats.find((b) => b.kind === 'practice');
    const steps = alt.trace.practice.steps;
    const expired = steps[beat.expiredIndex];
    const before = steps[beat.expiredIndex - 1].order;
    assert.equal(alt.trace.practice.totals.expired, 1);
    const start = sceneOf(alt, beat.start + 0.01);
    assert.deepEqual([...start.slots].sort((a, b) => a.position - b.position).map((slot) => slot.key), before, 'it starts from the shelf before the expiry');
    const travel = [];
    for (let t = beat.start; t < beat.start + beat.duration; t += 0.05) travel.push(sceneOf(alt, t).slots.find((slot) => slot.key === expired.key).position);
    assert.equal(travel[0], before.indexOf(expired.key));
    assert.ok(travel[0] < before.length - 1, 'the expired entry was not the most recent');
    assert.ok(new Set(travel.map((p) => p.toFixed(2))).size >= 8, 'it is seen travelling');
    travel.forEach((p, i) => i === 0 || assert.ok(p >= travel[i - 1] - 1e-9, 'toward the recent end'));
    const end = sceneOf(alt, alt.timeline.duration);
    assert.deepEqual([...end.slots].sort((a, b) => a.position - b.position).map((slot) => slot.key), expired.order);
    assert.equal(end.slots.find((slot) => slot.key === expired.key).state, 'expired');
    const totals = alt.trace.practice.totals;
    assert.deepEqual(end.counters, { requests: alt.data.requests.length, calls: totals.calls, hits: totals.hits, evictions: totals.evictions, expired: 1 });
    assert.deepEqual([end.bars.cacheCalls, end.bars.cacheLabel], [totals.calls, 'LRU + time to live']);
    assert.deepEqual(end.tray.map((item) => item.key), steps.slice(0, beat.expiredIndex).filter((s) => s.evicted).map((s) => s.evicted));
    const badge = drawnFor(alt, alt.timeline.duration).texts.find((item) => item.text.includes('> time to live'));
    assert.equal(badge.text, `"${expired.key}": inserted at minute ${expired.t - expired.age}, age ${expired.age} > time to live ${alt.data.ttl_minutes}: expired, call the model again`);
    assert.ok(expired.age > alt.data.ttl_minutes && steps[beat.expiredIndex + 1].age <= alt.data.ttl_minutes);
  }
});

test('each further input: every text stays on the canvas, the request line ends before its outcome chip, and the shelf and tray stay left of the counters panel', () => {
  const PANEL = [690, 104, 876, 340];          // the counters panel the model draws, checked below
  const size = (font) => Number(/([\d.]+)px/.exec(font)[1]);
  const edges = (item) => {
    const width = item.text.length * size(item.font) * 0.61;
    if (item.align === 'center') return [item.x - width / 2, item.x + width / 2];
    if (item.align === 'right') return [item.x - width, item.x];
    return [item.x, item.x + width];
  };
  alternates.forEach((alt, number) => {
    for (let t = 0; t <= alt.timeline.duration; t += 0.25) {
      const drawn = drawnFor(alt, t);
      assert.ok(drawn.paths.some((item) => item.kind === 'fill' && item.box.join() === PANEL.join()), 'the counters panel is where this test expects it');
      for (const item of drawn.texts) {
        const [left, right] = edges(item);
        assert.ok(left >= 4 && right <= W - 4, `input ${number + 2} at ${t.toFixed(2)}: "${item.text}" stays on the canvas`);
        if (item.y > PANEL[1] && item.y < PANEL[3] + 4 && left < PANEL[0]) assert.ok(right <= PANEL[0] - 4, `input ${number + 2} at ${t.toFixed(2)}: "${item.text}" ends before the counters panel`);
      }
      const line = drawn.texts.find((item) => /^r\d+ {2}"/.test(item.text));
      if (line && drawn.texts.some((item) => /^(MISS: call|HIT|EXPIRED)$/.test(item.text))) assert.ok(edges(line)[1] <= 564 - 8, `input ${number + 2}: "${line.text}" ends before the outcome chip`);
      for (const item of drawn.paths.filter((p) => p.box[1] < PANEL[3] && p.box[3] > PANEL[1] && p.box[0] < PANEL[0])) assert.ok(item.box[2] <= PANEL[0] - 4, `input ${number + 2} at ${t.toFixed(2)}: a chip ends before the counters panel`);
    }
  });
});
