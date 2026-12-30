// The lesson animation must replay the real batcher: its trace is compared
// with the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, batchRequests, busiestWindow, W, H } from '../scenarios/dynamic-batching-by-size-or-deadline/visuals/dynamicBatcherModel.js';
import { COLOR, AY, TX, TW, TY, TH, SLOT_X, SLOT_PITCH, BOX_W, BOX_H, BOX_Y, CX, CW, CY, ROW_Y, ROW_PITCH, COL_BOX_W, COL_BOX_H, COL_GAP, COL_X, BUDGET_W, WX, WY, xOf } from '../scenarios/dynamic-batching-by-size-or-deadline/visuals/dynamicBatcherModel.js';
import { near, motionRecorder } from './helpers/lesson-motion.mjs';

const read = (relative) => JSON.parse(fs.readFileSync(new URL(relative, import.meta.url), 'utf8'));
const data = read('../scenarios/dynamic-batching-by-size-or-deadline/python/fixtures/arrivals.json');
const expected = read('../scenarios/dynamic-batching-by-size-or-deadline/python/fixtures/expected-trace.json');
const trace = buildTrace(data);
const timeline = buildTimeline(trace, data);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual(trace.batches.map((r) => r.reason), ['full', 'deadline', 'deadline']);
  assert.deepEqual(trace.practice.batches.map((r) => r.reason), ['tokens', 'deadline', 'tokens', 'deadline']);
  assert.throws(() => batchRequests(data.requests, 0, 1), /max_batch/);
  assert.throws(() => batchRequests(data.requests, 4, 0), /max_wait/);
  assert.throws(() => batchRequests([{ id: 'a', t: 1 }, { id: 'b', t: 0.5 }], 4, 1), /time order/);
  assert.throws(() => batchRequests([{ id: 'big', t: 0, tokens: 600 }], 4, 1, 500), /600 tokens/);
  assert.deepEqual(batchRequests([{ id: 'a', t: 0 }, { id: 'b', t: 1.0 }], 4, 1).map((r) => r.ids), [['a'], ['b']], 'an arrival at the deadline finds the batch sent');
  assert.deepEqual(batchRequests([{ id: 'a', t: 0 }, { id: 'b', t: 0.999 }], 4, 1).map((r) => r.ids), [['a', 'b']], 'a hair earlier it joins');
  assert.equal(busiestWindow([0, 0.1, 0.3, 0.4, 0.5, 0.9, 1.7, 2.0, 2.2], 1.0), 6);
  assert.equal(busiestWindow([0.4, 1.5, 2.7], 1.0), 1);
});

test('the timeline is a reading pace and complete: no beat under a second, about half a minute in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 1, `${beat.kind} lasts ${beat.duration} seconds`);
  for (const beat of timeline.beats.filter((b) => b.kind === 'request')) assert.ok(beat.duration >= 2 && beat.duration <= 3, 'a steady beat per arrival');
  assert.equal(timeline.beats.filter((beat) => beat.kind === 'request').length, 9);
  assert.deepEqual(kinds.filter((kind) => kind !== 'request'), ['intro', 'final', 'outro', 'practice-intro', 'practice']);
  const flushes = timeline.beats.filter((b) => b.kind === 'request').map((b) => [b.pre, b.post]);
  assert.deepEqual(flushes, [[null, null], [null, null], [null, null], [null, 0], [null, null], [null, null], [1, null], [null, null], [null, null]]);
  assert.equal(timeline.beats.find((b) => b.kind === 'final').flush, 2);
});

test('captions state the measured joins, flushes, waits, and counts, and the final scene holds the practice result', () => {
  const captions = timeline.beats.map((beat) => `${beat.caption} ${beat.captionLate || ''}`).join(' ');
  for (const phrase of ['9 calls for 9 requests, 6 of them inside one second', 'r1 at 0.00 s starts batch 1; its deadline is 1.00 s',
    'r2 at 0.10 s joins: 2 pending, the oldest (r1) has waited 0.10 s of 1.00', 'r4 at 0.40 s joins: 4 pending, the cap. Batch 1 (r1, r2, r3, r4) is sent at 0.40 s, full. Waits 0.40, 0.30, 0.10, 0.00',
    'r5 at 0.50 s starts batch 2; its deadline is 1.50 s', '1.70 s: the oldest pending, r5, has waited 1.00 s: batch 2 (r5, r6) went at 1.50 s by deadline. r7 starts batch 3; its deadline is 2.70 s',
    "r7's deadline passes at 2.70 s: batch 3 (r7, r8, r9) is sent by deadline. Waits 1.00, 0.70, 0.50",
    '3 model calls instead of 9 (full, deadline, deadline). Longest wait 1.00 s, the cap; average wait 0.51 s', 'the busiest second carried 6 calls; batched, 1',
    'r4 (100) would push r1, r2, r3 (500) to 600, so batch 1 goes at 0.40 s for tokens', 'r9 (60) would push r7, r8 (490) to 550, so batch 3 goes at 2.20 s for tokens',
    '4 model calls: tokens, deadline, tokens, deadline; longest wait still 1.00 s, average 0.54 s']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  const end = scene(timeline.duration);
  assert.equal(end.practice.alpha, 1);
  assert.equal(end.practice.batches.length, 4);
  assert.deepEqual(end.practice.batches.map((r) => r.tokens), [500, 450, 490, 60]);
  assert.equal(end.practice.waits.length, 9);
  assert.deepEqual(end.counts, { sent: 3, requests: 9 });
  assert.equal(end.tray.length, 0);
  assert.equal(end.moving, null);
  assert.equal(end.simTime, expected.batches[2].at);
  assert.equal(end.finished, true);
});

test('each arrival beat ends on its state: the pending count, the batches sent, and the clock at the arrival', () => {
  const pendingAfter = [1, 2, 3, 0, 1, 2, 1, 2, 3];
  const sentAfter = [0, 0, 0, 1, 1, 1, 2, 2, 2];
  for (const beat of timeline.beats.filter((b) => b.kind === 'request')) {
    const end = scene(beat.start + beat.duration - 0.01);
    assert.equal(end.tray.length, pendingAfter[beat.index], `${data.requests[beat.index].id} pending`);
    assert.equal(end.sent.length, sentAfter[beat.index], `${data.requests[beat.index].id} sent`);
    assert.equal(end.moving, null, 'nothing is still sliding at the end of a beat');
    assert.ok(Math.abs(end.simTime - data.requests[beat.index].t) < 1e-9, 'the clock has reached the arrival');
    assert.equal(end.tray.every((entry) => entry.alpha === 1), true);
    if (end.tray.length) {
      assert.equal(end.deadline.oldestId, end.tray[0].id);
      assert.ok(Math.abs(end.deadline.waited - (end.simTime - end.tray[0].t)) < 1e-9, 'the bar shows the oldest request\'s wait so far');
    }
    const early = scene(beat.start + 0.1);
    assert.ok(early.simTime < data.requests[beat.index].t || beat.index === 0, 'the clock is still advancing early in the beat');
  }
  const afterFinal = timeline.beats.find((b) => b.kind === 'final');
  const end = scene(afterFinal.start + afterFinal.duration - 0.01);
  assert.equal(end.tray.length, 0);
  assert.equal(end.sent.length, 3);
  assert.deepEqual(end.waits.map((w) => w.wait), expected.waits.map((w) => w.wait));
});

test('the deadline bar fills to the cap before a deadline batch slides out, and the clock never runs backwards', () => {
  const r7 = timeline.beats.find((b) => b.kind === 'request' && b.index === 6);
  const beforeFlush = scene(r7.start + 0.49);
  assert.deepEqual(beforeFlush.tray.map((e) => e.id), ['r5', 'r6']);
  assert.ok(beforeFlush.deadline.progress > 0.999, `bar ${beforeFlush.deadline.progress}`);
  assert.equal(beforeFlush.deadline.oldestId, 'r5');
  const sliding = scene(r7.start + 0.8);
  assert.equal(sliding.moving.index, 1);
  assert.deepEqual(sliding.moving.ids, ['r5', 'r6']);
  assert.equal(sliding.tray.length, 0);
  let last = -1;
  for (let t = 0; t <= timeline.duration; t += 0.25) {
    const s = scene(t);
    assert.ok(s.simTime >= last - 1e-9, `clock went back at ${t}`);
    last = s.simTime;
  }
});

test('every sampled moment is consistent: the tray never exceeds the cap, batches only accumulate, every id is in one place', () => {
  let sent = 0;
  for (let t = 0; t <= timeline.duration; t += 0.25) {
    const s = scene(t);
    assert.ok(s.caption.length > 20, `caption at ${t}`);
    assert.ok(s.tray.length <= data.max_batch, `tray ${s.tray.length} at ${t}`);
    assert.ok(s.sent.length >= sent, `batches vanished at ${t}`);
    sent = s.sent.length;
    const places = [...s.tray.map((e) => e.id), ...(s.moving ? s.moving.ids : []), ...s.sent.flatMap((r) => r.ids)];
    assert.equal(new Set(places).size, places.length, `an id is in two places at ${t}`);
    assert.ok(places.length <= data.requests.length);
    if (s.deadline) assert.ok(s.deadline.progress >= 0 && s.deadline.progress <= 1 && s.deadline.waited <= data.max_wait + 1e-9);
    assert.equal(s.arrivals.length, 9);
    for (const entry of s.tray) assert.ok(entry.alpha > 0 && entry.alpha <= 1);
    assert.equal(s.waits.length, s.sent.reduce((n, r) => n + r.ids.length, 0));
  }
});

test('drawScene runs against a bare 2D context at sampled moments', () => {
  const calls = new Set();
  const ctx = new Proxy({}, {
    get: (target, key) => (key === 'canvas' ? { width: W, height: H } : (...args) => { calls.add(String(key)); return undefined; }),
    set: () => true,
  });
  for (const t of [0, 1, 2, 3, 3.6, 4.4, 5.5, 8, 9.4, 10.2, 12, 16, 17.5, 17.9, 18.6, 20, 24.6, 25.2, 26.5, 28, 29.5, 30.5, 31.6, 33, timeline.duration]) {
    drawScene(ctx, scene(t));
  }
  for (const needed of ['fillRect', 'fillText', 'stroke', 'fill', 'beginPath', 'setLineDash']) assert.ok(calls.has(needed), needed);
});

// ---------------------------------------------------------------- further inputs

// After each rest the figure batches another set of arrivals. Each must replay what the Python functions do, its
// captions must state its own arrivals, batches and waits, each arrival's step must end on its own state (the tray,
// the deadline bar and note, the clock, the batches sent, the waits), every batch must be seen sliding from the tray
// to its row, the practice must draw token widths against the budget, and every text must stay on the canvas and apart.
const alternateTraces = read('../scenarios/dynamic-batching-by-size-or-deadline/python/fixtures/alternate-traces.json');
const alternates = read('../scenarios/dynamic-batching-by-size-or-deadline/python/fixtures/alternate-inputs.json').map((input, index) => {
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
const requestBeats = (run) => run.timeline.beats.filter((beat) => beat.kind === 'request');
const f2 = (x) => x.toFixed(2);
const REASON_COLOR = { full: COLOR.blue, deadline: COLOR.amber, tokens: COLOR.ink };
const LESSON_WORDS = /\br[1-9]\b/;
const textAt = (drawn, text, x, y) => drawn.texts.some((item) => item.text === text && item.alpha > 0.999 && near(item.x, x, 1e-6) && near(item.y, y, 1e-6));
// The batches sent by the end of arrival i, read from the batch records alone: a full batch leaves with its last
// member, a deadline batch with the arrival after its last member (or once the arrivals end).
const sentBy = (run, i) => {
  const indexOf = (id) => run.data.requests.findIndex((request) => request.id === id);
  return run.stored.batches.filter((record) => (record.reason === 'full' ? indexOf(record.ids.at(-1)) <= i : indexOf(record.ids.at(-1)) + 1 <= i));
};
const FURTHER = [
  ["9 requests arrive within 2.30 seconds: three inside the first half second, three more at 0.50, 0.70, and 0.80, two more at 1.30 and 1.70, a late one at 2.30. A batch is sent when it holds 3 requests or when its oldest request has waited 0.80 s, whichever comes first.",
    "What shipped: one model call per request, 9 calls for 9 requests, 6 of them inside one second.",
    "q1 at 0.00 s starts batch 1; its deadline is 0.80 s.",
    "q2 at 0.10 s joins: 2 pending, the oldest (q1) has waited 0.10 s of 0.80.",
    "q3 at 0.30 s joins: 3 pending, the cap. Batch 1 (q1, q2, q3) is sent at 0.30 s, full. Waits 0.30, 0.20, 0.00.",
    "q4 at 0.50 s starts batch 2; its deadline is 1.30 s.",
    "q5 at 0.70 s joins: 2 pending, the oldest (q4) has waited 0.20 s of 0.80.",
    "q6 at 0.80 s joins: 3 pending, the cap. Batch 2 (q4, q5, q6) is sent at 0.80 s, full. Waits 0.30, 0.10, 0.00.",
    "q7 at 1.30 s starts batch 3; its deadline is 2.10 s.",
    "q8 at 1.70 s joins: 2 pending, the oldest (q7) has waited 0.40 s of 0.80.",
    "2.30 s: the oldest pending, q7, has waited 0.80 s: batch 3 (q7, q8) went at 2.10 s by deadline. q9 starts batch 4; its deadline is 3.10 s.",
    "No more arrivals. q9's deadline passes at 3.10 s: batch 4 (q9) is sent by deadline. Waits 0.80.",
    "4 model calls instead of 9 (full, full, deadline, deadline). Longest wait 0.80 s, the cap; average wait 0.32 s. Shipped, the busiest second carried 6 calls; batched, 2.",
    "Practice variation: a token budget of 300 per batch, checked before a request joins; a request larger than the budget is rejected.",
    "Box widths show tokens. q6 (80) would push q4, q5 (240) to 320, so batch 2 goes at 0.80 s for tokens. 4 model calls: full, tokens, deadline, deadline; longest wait still 0.80 s, average 0.33 s."],
  ["9 requests arrive within 2.30 seconds: three inside the first half second, four more at 0.80, 1.00, 1.20, and 1.30, two late ones at 2.00 and 2.30. A batch is sent when it holds 5 requests or when its oldest request has waited 0.60 s, whichever comes first.",
    "What shipped: one model call per request, 9 calls for 9 requests, 5 of them inside one second.",
    "p1 at 0.00 s starts batch 1; its deadline is 0.60 s.",
    "p2 at 0.20 s joins: 2 pending, the oldest (p1) has waited 0.20 s of 0.60.",
    "p3 at 0.40 s joins: 3 pending, the oldest (p1) has waited 0.40 s of 0.60.",
    "0.80 s: the oldest pending, p1, has waited 0.60 s: batch 1 (p1, p2, p3) went at 0.60 s by deadline. p4 starts batch 2; its deadline is 1.40 s.",
    "p5 at 1.00 s joins: 2 pending, the oldest (p4) has waited 0.20 s of 0.60.",
    "p6 at 1.20 s joins: 3 pending, the oldest (p4) has waited 0.40 s of 0.60.",
    "p7 at 1.30 s joins: 4 pending, the oldest (p4) has waited 0.50 s of 0.60.",
    "2.00 s: the oldest pending, p4, has waited 0.60 s: batch 2 (p4, p5, p6, p7) went at 1.40 s by deadline. p8 starts batch 3; its deadline is 2.60 s.",
    "p9 at 2.30 s joins: 2 pending, the oldest (p8) has waited 0.30 s of 0.60.",
    "No more arrivals. p8's deadline passes at 2.60 s: batch 3 (p8, p9) is sent by deadline. Waits 0.60, 0.30.",
    "3 model calls instead of 9 (deadline, deadline, deadline). Longest wait 0.60 s, the cap; average wait 0.38 s. Shipped, the busiest second carried 5 calls; batched, 2.",
    "Practice variation: a token budget of 400 per batch, checked before a request joins; a request larger than the budget is rejected.",
    "Box widths show tokens. p6 (100) would push p4, p5 (330) to 430, so batch 2 goes at 1.20 s for tokens. 4 model calls: deadline, tokens, deadline, deadline; longest wait still 0.60 s, average 0.42 s."],
];

test('the further inputs replay what the Python solution does, and their captions state their own arrivals, batches and waits', () => {
  assert.equal(alternates.length, FURTHER.length);
  alternates.forEach((alt, index) => {
    assert.deepEqual(alt.trace, alt.stored);
    assert.equal(requestBeats(alt).length, alt.data.requests.length);
    assert.deepEqual(alt.timeline.beats.map((beat) => beat.kind).filter((kind) => kind !== 'request'), ['intro', 'final', 'outro', 'practice-intro', 'practice']);
    const captions = alt.timeline.beats.flatMap((beat) => [beat.caption, beat.captionLate].filter(Boolean));
    assert.deepEqual(captions, FURTHER[index], `input ${index + 2}: every caption, in order`);
    assert.ok(!LESSON_WORDS.test(captions.join(' ')), `input ${index + 2} borrows nothing from the lesson's requests`);
    for (const beat of alt.timeline.beats) {
      for (const item of drawnFor(alt, beat.start + beat.duration - 1e-6).texts) assert.ok(!LESSON_WORDS.test(item.text), `input ${index + 2}: "${item.text}" at the end of ${beat.kind}`);
    }
    const end = sceneFor(alt, alt.timeline.duration);
    assert.equal(end.tray.length, 0);
    assert.equal(end.moving, null);
    assert.deepEqual(end.counts, { sent: alt.stored.batches.length, requests: alt.data.requests.length });
    assert.equal(end.simTime, alt.stored.batches.at(-1).at);
  });
});

test("each further input: every arrival's step ends on its state: the tray's boxes and count, the deadline bar and note, the clock, the batches sent with their reasons and members, and the waits", () => {
  for (const alt of alternates) {
    const { requests, max_batch: cap, max_wait: wait } = alt.data;
    requestBeats(alt).forEach((beat) => {
      const request = requests[beat.index];
      const sent = sentBy(alt, beat.index);
      const gone = new Set(sent.flatMap((record) => record.ids));
      const pending = requests.slice(0, beat.index + 1).filter((each) => !gone.has(each.id));
      assert.ok(pending.length < cap, 'a full tray is sent at once');
      const drawn = drawnFor(alt, beat.start + beat.duration - 1e-6);
      pending.forEach((each, slot) => assert.ok(textAt(drawn, each.id, SLOT_X + slot * SLOT_PITCH + BOX_W / 2, BOX_Y + BOX_H / 2 + 4), `${request.id}: ${each.id} waits in slot ${slot + 1}`));
      assert.equal(drawn.paths.filter((item) => item.kind === 'fill' && item.color === COLOR.blue && near(item.box[1], BOX_Y) && near(item.box[3] - item.box[1], BOX_H)).length, pending.length, `${request.id}: ${pending.length} boxes in the tray`);
      assert.ok(textAt(drawn, pending.length ? `pending: ${pending.length} of ${cap}` : 'pending: empty', TX + 14, TY + 18), `${request.id}: the tray's count`);
      const bar = drawn.rects.find((item) => item.color === COLOR.amber && near(item.y, TY + TH - 16));
      if (pending.length) {
        const waited = request.t - pending[0].t;
        assert.ok(textAt(drawn, `oldest ${pending[0].id} waited ${f2(waited)} s of ${f2(wait)}; deadline ${f2(pending[0].t + wait)} s`, TX + TW - 14, TY + 18), `${request.id}: the deadline note`);
        assert.ok(bar && near(bar.w, (TW - 28) * waited / wait, 1e-6), `${request.id}: the deadline bar shows ${f2(waited)} s of ${f2(wait)}`);
      } else assert.ok(!bar, `${request.id}: no deadline bar over an empty tray`);
      assert.ok(drawn.texts.some((item) => item.text === `now ${f2(request.t)} s` && item.alpha > 0.999), `${request.id}: the clock reads its arrival`);
      const clock = drawn.paths.find((item) => item.kind === 'stroke' && item.color === COLOR.amber && near(item.box[1], AY - 4) && near(item.box[3], AY + 10));
      assert.ok(clock && near(clock.box[0], xOf(request.t), 1e-6), `${request.id}: the clock mark at its arrival`);
      sent.forEach((record) => {
        const k = alt.stored.batches.indexOf(record);
        const y = ROW_Y + k * ROW_PITCH;
        assert.ok(textAt(drawn, `batch ${k + 1}  ${f2(record.at)} s`, COL_X, y), `${request.id}: batch ${k + 1}'s row`);
        assert.ok(drawn.texts.some((item) => item.text === record.reason && near(item.x, COL_X + 134) && near(item.y, y) && item.color === REASON_COLOR[record.reason]), `${request.id}: batch ${k + 1} went ${record.reason}`);
        record.ids.forEach((id, slot) => assert.ok(textAt(drawn, id, COL_X + slot * (COL_BOX_W + COL_GAP) + COL_BOX_W / 2, y + 8 + COL_BOX_H / 2 + 4), `${request.id}: ${id} rides in batch ${k + 1}`));
      });
      assert.equal(drawn.texts.filter((item) => item.text.startsWith('batch ') && item.alpha > 0.999).length, sent.length, `${request.id}: ${sent.length} batches in the column`);
      const answered = sent.flatMap((record) => record.ids.map((id) => [id, record.at - requests.find((each) => each.id === id).t]));
      answered.forEach(([id, waitedFor], index) => assert.ok(textAt(drawn, `${id} waited ${f2(waitedFor)}`, WX + Math.floor(index / 3) * 165, WY + 22 + (index % 3) * 20), `${request.id}: ${id}'s wait`));
      assert.ok(textAt(drawn, answered.length ? `waits (s): ${answered.length} of ${requests.length} requests answered` : 'waits (s)', WX, WY), `${request.id}: the waits header`);
    });
  }
});

test('each further input: every batch slides from the tray to its row along straight lines, its boxes shrinking, and a deadline batch leaves only once its bar is full', () => {
  for (const alt of alternates) {
    const flushes = [];
    for (const beat of alt.timeline.beats) {
      if (beat.kind === 'request' && beat.pre !== null) flushes.push({ beat, batch: beat.pre, from: 0.5 });
      if (beat.kind === 'request' && beat.post !== null) flushes.push({ beat, batch: beat.post, from: 1.5 });
      if (beat.kind === 'final' && beat.flush !== null) flushes.push({ beat, batch: beat.flush, from: 0.5 });
    }
    assert.deepEqual(flushes.map((each) => each.batch), alt.stored.batches.map((_, index) => index), 'every batch is seen leaving, in order');
    for (const { beat, batch, from } of flushes) {
      const record = alt.stored.batches[batch];
      const row = ROW_Y + batch * ROW_PITCH;
      if (record.reason === 'deadline') {
        const ready = drawnFor(alt, beat.start + from);
        const bar = ready.rects.find((item) => item.color === COLOR.amber && near(item.y, TY + TH - 16));
        assert.ok(bar && near(bar.w, TW - 28, 1e-3), `batch ${batch + 1}: the bar is full when it leaves`);
        assert.ok(ready.texts.some((item) => item.text.startsWith(`oldest ${record.ids[0]} waited ${f2(alt.data.max_wait)} s`)), `batch ${batch + 1}: its oldest has waited the cap`);
      }
      const frames = [];
      for (let t = beat.start + from - 0.1; t <= beat.start + from + 0.7; t += 0.02) frames.push(drawnFor(alt, t));
      record.ids.forEach((id, slot) => {
        const start = [SLOT_X + slot * SLOT_PITCH + BOX_W / 2, BOX_Y + BOX_H / 2 + 4];
        const end = [COL_X + slot * (COL_BOX_W + COL_GAP) + COL_BOX_W / 2, row + 8 + COL_BOX_H / 2 + 4];
        const along = [];
        const widths = [];
        for (const drawn of frames) {
          const label = drawn.texts.find((item) => item.text === id && item.y > AY + 20 && item.alpha > 0.999);
          assert.ok(label, `${id} is always in the tray, on its way, or in its row`);
          const share = ((label.x - start[0]) * (end[0] - start[0]) + (label.y - start[1]) * (end[1] - start[1])) / ((end[0] - start[0]) ** 2 + (end[1] - start[1]) ** 2);
          assert.ok(near(label.x, start[0] + share * (end[0] - start[0]), 1e-6) && near(label.y, start[1] + share * (end[1] - start[1]), 1e-6), `${id} keeps to a straight line`);
          along.push(share);
          const box = drawn.paths.find((item) => item.kind === 'fill' && item.color === COLOR.blue && near((item.box[0] + item.box[2]) / 2, label.x, 1e-6) && near((item.box[1] + item.box[3]) / 2, label.y - 4, 1e-6));
          widths.push(box.box[2] - box.box[0]);
        }
        along.forEach((share, step) => step === 0 || assert.ok(share >= along[step - 1] - 1e-9, `${id} never slides back`));
        widths.forEach((width, step) => step === 0 || assert.ok(width <= widths[step - 1] + 1e-9, `${id}'s box never grows`));
        assert.ok(near(along[0], 0, 1e-9) && near(along.at(-1), 1, 1e-9) && new Set(along.map((share) => share.toFixed(3))).size >= 8, `${id} is seen sliding from slot ${slot + 1} to batch ${batch + 1}'s row`);
        assert.ok(near(widths[0], BOX_W) && near(widths.at(-1), COL_BOX_W), `${id}'s box shrinks from the tray's size to the column's`);
      });
    }
  }
});

test('each further input: the practice column draws each batch with box widths in proportion to its tokens against the dashed budget, and the waits become the practice waits', () => {
  for (const alt of alternates) {
    const budget = alt.data.max_tokens;
    const tokensOf = Object.fromEntries(alt.data.requests.map((request) => [request.id, request.tokens]));
    const end = drawnFor(alt, alt.timeline.duration);
    assert.ok(textAt(end, `model calls (budget ${budget} tokens)`, CX + 12, CY + 20), 'the column header names the budget');
    const { batches } = alt.stored.practice;
    batches.forEach((record, k) => {
      const y = ROW_Y + k * ROW_PITCH;
      assert.ok(textAt(end, `batch ${k + 1}  ${f2(record.at)} s`, COL_X, y), `practice batch ${k + 1}'s row`);
      assert.ok(end.texts.some((item) => item.text === record.reason && near(item.x, COL_X + 134) && near(item.y, y) && item.color === REASON_COLOR[record.reason]), `practice batch ${k + 1} went ${record.reason}`);
      assert.equal(record.tokens, record.ids.reduce((sum, id) => sum + tokensOf[id], 0));
      assert.ok(textAt(end, `${record.tokens} tok`, COL_X + 218, y), `practice batch ${k + 1} carries ${record.tokens} tokens`);
      if (record.reason === 'tokens') {
        const next = alt.data.requests[alt.data.requests.findIndex((request) => request.id === record.ids.at(-1)) + 1];
        assert.ok(record.tokens + next.tokens > budget, `${next.id} would push practice batch ${k + 1} past the budget`);
      }
      let x = COL_X;
      for (const id of record.ids) {
        const w = (tokensOf[id] / budget) * BUDGET_W;
        const box = end.paths.find((item) => item.kind === 'fill' && item.color === COLOR.blue && near(item.box[0], x, 1e-6) && near(item.box[1], y + 8, 1e-6));
        assert.ok(box && near(box.box[2] - box.box[0], w, 1e-6), `${id}'s box is ${w.toFixed(1)} wide, its ${tokensOf[id]} tokens`);
        assert.ok(textAt(end, id, x + w / 2, y + 8 + COL_BOX_H / 2 + 4), `${id} labels its box`);
        assert.ok(w >= id.length * 0.6 * 11 + 4, `${id}'s box holds its label`);
        x += w;
      }
      assert.ok(x <= COL_X + BUDGET_W + 1e-6, `practice batch ${k + 1} stays inside the budget line`);
    });
    const line = end.paths.find((item) => item.kind === 'stroke' && item.color === COLOR.amber && near(item.box[0], COL_X + BUDGET_W) && near(item.box[2], COL_X + BUDGET_W));
    assert.ok(line && near(line.box[1], ROW_Y - 8) && near(line.box[3], ROW_Y + batches.length * ROW_PITCH - 24), 'the dashed budget line spans the rows');
    assert.ok(textAt(end, `${budget}`, COL_X + BUDGET_W, ROW_Y + batches.length * ROW_PITCH - 10), 'the budget line is labelled');
    alt.stored.practice.waits.forEach((entry, index) => assert.ok(textAt(end, `${entry.id} waited ${f2(entry.wait)}`, WX + Math.floor(index / 3) * 165, WY + 22 + (index % 3) * 20), `${entry.id}'s practice wait`));
    assert.ok(textAt(end, `waits (s): ${alt.data.requests.length} of ${alt.data.requests.length} requests answered`, WX, WY), 'every request answered');
    assert.ok(!end.texts.some((item) => item.text.startsWith('pending') || item.text.startsWith('now ')), 'the tray and the clock have faded');
  }
});

test('each further input: every text stays on the canvas and inside its panel, the tray header clears the deadline note, arrival labels at one height never touch, and the column and the waits fit', () => {
  const width = (item) => item.text.length * 0.6 * Number(/([\d.]+)px/.exec(item.font)[1]);
  const left = (item) => (item.align === 'center' ? item.x - width(item) / 2 : item.align === 'right' ? item.x - width(item) : item.x);
  for (const alt of alternates) {
    const xs = alt.data.requests.map((request) => xOf(request.t));
    xs.forEach((x, index) => {
      if (index >= 2) assert.ok(x - xs[index - 2] >= (alt.data.requests[index].id.length + alt.data.requests[index - 2].id.length) * 0.3 * 10.5 + 4, 'labels two apart share a height and never touch');
    });
    for (let t = 0; t <= alt.timeline.duration + 1e-9; t += 0.25) {
      const drawn = drawnFor(alt, Math.min(t, alt.timeline.duration));
      const texts = drawn.texts.filter((each) => each.alpha > 0);
      for (const item of texts) {
        assert.ok(left(item) >= 0 && left(item) + width(item) <= W && item.y > 10 && item.y <= H, `"${item.text}" on the canvas at ${t}`);
        if (item.x >= CX) assert.ok(left(item) + width(item) <= CX + CW, `"${item.text}" inside the column at ${t}`);
        else if (/^(waits \(s\)|\S+ waited )/.test(item.text)) assert.ok(left(item) + width(item) <= CX - 8, `"${item.text}" clear of the column at ${t}`);
      }
      const header = texts.find((item) => near(item.y, TY + 18) && near(item.x, TX + 14));
      const note = texts.find((item) => near(item.y, TY + 18) && item.align === 'right');
      if (header && note) assert.ok(left(header) + width(header) + 8 <= left(note), `the tray header clears the deadline note at ${t}`);
      for (const item of drawn.paths.filter((each) => each.kind === 'fill' && each.color === COLOR.blue && each.alpha > 0)) assert.ok(item.box[3] <= H - 26 + 1e-6, `a box below the column at ${t}`);
    }
  }
});
