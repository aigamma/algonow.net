// The lesson animation must replay the real servers: its trace is compared
// with the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import { near as close, micro, frame, momentsOf } from './helpers/lesson-motion.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, pay, handle, handleOnce, run, W, H, TOP, ROW, PAY, SHIPPED_X, KEYED_X, sentAt, shippedAt, keyedAt } from '../scenarios/idempotency-keys-for-retried-tool-calls/visuals/idempotentCallModel.js';

const read = (relative) => JSON.parse(fs.readFileSync(new URL(relative, import.meta.url), 'utf8'));
const data = read('../scenarios/idempotency-keys-for-retried-tool-calls/python/fixtures/refunds.json');
const expected = read('../scenarios/idempotency-keys-for-retried-tool-calls/python/fixtures/expected-trace.json');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const { refunds } = data;
const request = { key: 'refund-T-102', ticket: 'T-102', cents: 4950 };
const cents = (ledger) => ledger.reduce((sum, [, amount]) => sum + amount, 0);

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  let ledger = [];
  assert.equal(pay(ledger, 'T-108', 575), 'refunded 5.75 on T-108');
  assert.deepEqual(ledger, [['T-108', 575]]);
  ledger = [];
  assert.deepEqual([handle(ledger, request), handle(ledger, request)], ['refunded 49.50 on T-102', 'refunded 49.50 on T-102']);
  assert.equal(ledger.length, 2, 'what shipped pays every time it is asked');
  ledger = [];
  const done = new Map();
  assert.deepEqual([handleOnce(ledger, done, { ...request }), handleOnce(ledger, done, { ...request }), handleOnce(ledger, done, { ...request })], Array(3).fill('refunded 49.50 on T-102'));
  assert.deepEqual(ledger, [['T-102', 4950]], 'with a key the server pays once');
  for (const changed of [{ ...request, cents: 9900 }, { ...request, ticket: 'T-999' }, { ...request, note: 'again' }]) {
    assert.throws(() => handleOnce(ledger, done, changed), /key refund-T-102 was first used for another request/);
  }
  assert.equal(ledger.length, 1, 'nothing more was paid');
  const mine = { ...request, key: 'mine' };
  handleOnce(ledger, done, mine);
  mine.cents = 1;
  assert.equal(done.get('mine')[0].cents, 4950, 'the record keeps a copy of the request');
  assert.deepEqual([run(refunds, false).length, cents(run(refunds, false)), run(refunds, true).length, cents(run(refunds, true))], [12, 45925, 8, 27750]);
  assert.deepEqual(run(refunds, true), refunds.map((refund) => [refund.ticket, refund.cents]), 'one payment for each refund, in order');
  assert.deepEqual(run(refunds.map((refund) => ({ ...refund, lost: 5 })), true), run(refunds, true), 'with keys the lost replies change nothing');
  assert.equal(refunds.length, 8, 'the input is not changed');
  assert.deepEqual(refunds.map((refund) => refund.lost), [0, 1, 0, 0, 1, 0, 2, 0]);
});

test('the timeline is a reading pace and complete: no beat under three seconds, a little under half a minute in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['intro', 'retries', 'shipped', 'keys', 'replay', 'practice']);
});

test('captions state the measured results', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['8 refunds to issue through a tool, 277.50 in all',
    'The network lost 4 replies. A client that gets no reply sends the request again: T-102 and T-105 twice, and T-107 three times. That is 12 requests for 8 refunds',
    'What shipped paid on every request: 12 payments, 459.25. It paid T-102 and T-105 twice, and T-107 three times: 181.75 too much',
    'The server pays the first time it sees a key, and keeps its reply under that key',
    'A repeat of a key gets the kept reply again, and no money moves: 8 payments, 277.50, and 4 requests answered from the record',
    'The refund on T-102 then has the key d40ee9aa0bd47b48, whatever the order of its fields']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('each column fills in from the top down, and in the order of the story', () => {
  const columns = [['intro', 'shown'], ['retries', 'sent'], ['shipped', 'paidEvery'], ['keys', 'paidOnce'], ['replay', 'replayed']];
  columns.forEach(([kind, key], place) => {
    const beat = beatOf(kind);
    for (let t = beat.start; t < beat.start + beat.duration; t += 0.05) {
      const at = scene(t);
      const alphas = at.rows.map((row) => row[key]);
      for (let index = 1; index < alphas.length; index += 1) assert.ok(alphas[index - 1] >= alphas[index], `${kind}: from the top down at ${t}`);
      for (const [, later] of columns.slice(place + 1)) assert.ok(at.rows.every((row) => row[later] === 0), `${later} waits for its own step`);
    }
    assert.ok(scene(beat.start + beat.duration - 0.01).rows.every((row) => row[key] === 1));
  });
  const shipped = beatOf('shipped');
  assert.equal(scene(shipped.start + 1).shipped.alpha, 0, 'the total waits for the last row');
  assert.deepEqual([scene(shipped.start + shipped.duration - 0.01).shipped.alpha, scene(shipped.start + shipped.duration - 0.01).keyed.alpha], [1, 0]);
});

test('each row draws one request for each attempt, one payment for each as shipped, and one with a key', () => {
  const end = scene(timeline.duration);
  assert.deepEqual(end.rows.map((row) => [row.ticket, row.amount, row.attempts, row.shipped, row.keyed]),
    refunds.map((refund) => [refund.ticket, (refund.cents / 100).toFixed(2), refund.lost + 1, refund.lost + 1, 1]));
  assert.equal(end.rows.reduce((sum, row) => sum + row.attempts, 0), end.requests);
  assert.equal(end.rows.reduce((sum, row) => sum + row.shipped, 0), end.shipped.payments, 'the payments counted are the payments drawn');
  assert.equal(end.rows.reduce((sum, row) => sum + row.keyed, 0), end.keyed.payments);
  assert.deepEqual(end.rows.filter((row) => row.shipped > 1).map((row) => [row.ticket, row.shipped]), end.shipped.repeats);
});

test('the final scene holds every row, both totals, and the practice line', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.ok(end.rows.every((row) => row.shown === 1 && row.sent === 1 && row.paidEvery === 1 && row.paidOnce === 1 && row.replayed === 1));
  assert.deepEqual(end.shipped, { payments: 12, paid: '459.25', tooMuch: '181.75', repeats: [['T-102', 2], ['T-105', 2], ['T-107', 3]], alpha: 1 });
  assert.deepEqual(end.keyed, { payments: 8, paid: '277.50', tooMuch: '0.00', repeats: [], alpha: 1 });
  assert.deepEqual([end.requests, end.practice, end.practiceTrace], [12, 1, { ticket: 'T-102', key: 'd40ee9aa0bd47b48' }]);
});

test('every sampled moment is consistent: eight rows, values in range, and steps that only add', () => {
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const at = scene(t);
    assert.ok(at.caption.length > 20, `caption at ${t}`);
    assert.equal(at.rows.length, 8);
    const values = [...at.rows.flatMap((row) => [row.shown, row.sent, row.paidEvery, row.paidOnce, row.replayed]), at.shipped.alpha, at.keyed.alpha, at.practice];
    for (const value of values) assert.ok(value >= 0 && value <= 1);
    if (before) values.forEach((value, index) => assert.ok(value >= before[index], `nothing is taken back at ${t}`));
    if (at.rows.some((row) => row.paidOnce > 0)) assert.equal(at.shipped.alpha, 1, `the keys follow what shipped at ${t}`);
    if (at.practice > 0) assert.equal(at.keyed.alpha, 1, `at ${t}`);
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
  for (const needed of ['fillRect', 'fillText', 'strokeRect', 'setLineDash']) assert.ok(calls.has(needed), needed);
});

// ---------------------------------------------------------------- the motion
// Each request slides into the client's column; as shipped every attempt travels on along its row to the server's
// column and is paid; with a key the first attempt travels on and is paid, and each repeat travels on and is
// answered from the record; the payments grow as bars under the totals.
const drawnAt = (seconds) => frame(W, H, scene, drawScene, seconds);
const ROWS = scene(timeline.duration).rows;
const boxesOn = (drawn, y, text) => drawn.texts.filter((entry) => entry.text === text && close(entry.y, y + 13)).map((entry) => micro(entry.x));

test('as shipped every attempt travels on from its request to the server and is paid; with a key only the first is', () => {
  ROWS.forEach((row, index) => {
    const y = TOP + index * ROW;
    for (let attempt = 0; attempt < row.attempts; attempt += 1) {
      for (const [kind, text, to, width] of [['shipped', attempt === 0 ? 'paid' : 'again', shippedAt(attempt), 46], [attempt === 0 ? 'keys' : 'replay', attempt === 0 ? 'paid' : 'kept reply', keyedAt(attempt), attempt === 0 ? 46 : 80]]) {
        const from = sentAt(attempt);
        let seen = 0;
        for (const t of momentsOf(timeline, kind)) for (const x of boxesOn(drawnAt(t), y, text)) if (x > from + width / 2 + 1 && x < to + width / 2 - 1) seen += 1;
        assert.ok(seen > 1, `${row.ticket} attempt ${attempt + 1}: the box ${text} is seen on its way to its column in ${kind}`);
        assert.ok(boxesOn(drawnAt(timeline.duration), y, text).some((x) => close(x, micro(to + width / 2))), `${row.ticket} attempt ${attempt + 1}: ${text} rests in its column`);
      }
    }
    const end = drawnAt(timeline.duration);
    assert.equal(boxesOn(end, y, 'paid').filter((x) => x > KEYED_X).length, 1, `${row.ticket}: one payment with a key`);
    assert.equal(boxesOn(end, y, 'paid').filter((x) => x < KEYED_X).length + boxesOn(end, y, 'again').length, row.attempts, `${row.ticket}: a payment for every attempt as shipped`);
  });
});

test('a box in flight is drawn solid, and fades only where it rests', () => {
  for (const t of momentsOf(timeline, 'shipped')) {
    const now = scene(t);
    const drawn = drawnAt(t);
    now.rows.forEach((row, index) => {
      if (row.travel.paidEvery > 0 && row.travel.paidEvery < 1) {
        const y = TOP + index * ROW;
        for (const entry of drawn.texts.filter((item) => (item.text === 'paid' || item.text === 'again') && close(item.y, y + 13) && item.x < SHIPPED_X + 23 - 1)) assert.equal(entry.alpha, 1, `${row.ticket} at ${t}`);
      }
    });
  }
});

test('the payments grow as bars under the totals: twelve as shipped, eight with a key', () => {
  const bars = (t) => drawnAt(t).rects.filter((rect) => rect.h === PAY.high && (close(rect.x, SHIPPED_X) || close(rect.x, KEYED_X))).map((rect) => [rect.x, micro(rect.w), rect.color]);
  assert.deepEqual(bars(timeline.duration), [[SHIPPED_X, 12 * PAY.per, '#f0b94b'], [KEYED_X, 8 * PAY.per, '#62d98a']]);
  assert.ok(momentsOf(timeline, 'shipped').some((t) => bars(t).some(([, w]) => w > 0 && w < 120)), 'the bar of what shipped is seen growing');
});
