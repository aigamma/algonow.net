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

// @@FURTHER@@
// ---------------------------------------------------------- further inputs

// After each rest the figure replays two further sets of refunds (python/fixtures/alternate-inputs.json), each traced
// by the Python suite (alternate-traces.json). The tests below hold for them, and the lesson's own refunds draw exactly
// as published.
import { createHash } from 'node:crypto';
import { ease, lerp } from '../src/viz/lessonMotion.js';
import { MAX_REFUNDS, MAX_CENTS, MAX_REQUESTS, LEFT, SENT_X, BOX_H } from '../scenarios/idempotency-keys-for-retried-tool-calls/visuals/idempotentCallModel.js';

const alternateInputs = read('../scenarios/idempotency-keys-for-retried-tool-calls/python/fixtures/alternate-inputs.json');
const alternateTraces = read('../scenarios/idempotency-keys-for-retried-tool-calls/python/fixtures/alternate-traces.json');
// A further input the model turns away fails the tests of the further inputs, not the loading of this suite.
const replayOf = (input, name, stored) => {
  let built;
  try { built = buildTrace(input); } catch (error) { return { label: name, data: input, stored, error }; }
  const laid = buildTimeline(built);
  return { label: name, data: input, trace: built, stored: stored ?? built, timeline: laid, scene: (seconds) => sceneAt(laid, built, input, seconds) };
};
const alternates = alternateInputs.map((input, index) => replayOf(input, `input ${index + 2}`, alternateTraces[index]));
const further = () => alternates.map((replay) => { assert.equal(replay.error, undefined, `${replay.label} is drawn`); return replay; });
const lessonReplay = replayOf(data, "the lesson's own refunds", expected);
const drawnFor = (replay, seconds) => frame(W, H, replay.scene, drawScene, seconds);
const captionsOf = (replay) => replay.timeline.beats.map((beat) => beat.caption);
const paceOf = (beat) => beat.caption.length / beat.duration;
const dollars = (amount) => (amount / 100).toFixed(2);
const AMBER = '#f0b94b', GREEN = '#62d98a', RED = '#e2606c', INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119';
const CHAR = 0.6 * 10.5;   // a character of the rows and totals, 10.5 px monospace, as the audits measure it
// The key of the practice line without the lesson's code: sha256 of the request in sorted order, as Python's
// json.dumps(sort_keys=True) writes it, cut to sixteen digits.
const keyOf = (ticket, amount) => createHash('sha256').update(`{"cents": ${amount}, "ticket": ${JSON.stringify(ticket)}}`).digest('hex').slice(0, 16);
// Where the boxes of an attempt are written, and in which colors: the request the client sent, what shipped paid, and
// what the key gave.
const sentBox = (attempt, attempts) => (attempt === attempts - 1 ? ['reply', INK] : ['lost', RED]);
const shippedBox = (attempt) => (attempt === 0 ? ['paid', AMBER] : ['again', BG]);
const keyedBox = (attempt) => (attempt === 0 ? ['paid', GREEN, 46] : ['kept reply', INK, 80]);

const FURTHER_CAPTIONS = [
  [
    "6 refunds to issue through a tool, 185.98 in all. Every request goes over a network, and the server does its work before it replies.",
    "The network lost 5 replies. A client that gets no reply sends the request again: A-21 twice, and A-17 and A-20 three times. That is 11 requests for 6 refunds.",
    "What shipped paid on every request: 11 payments, 273.94. It paid A-21 twice, and A-17 and A-20 three times: 87.96 too much.",
    "Now every refund carries a key, the same on every attempt. The server pays the first time it sees a key, and keeps its reply under that key.",
    "A repeat of a key gets the kept reply again, and no money moves: 6 payments, 185.98, and 5 requests answered from the record.",
    "Practice variation: make the key from the request itself, as a hash of its content. The refund on A-17 then has the key f41e717253202b8c, whatever the order of its fields.",
  ],
  [
    "5 refunds to issue through a tool, 263.99 in all. Every request goes over a network, and the server does its work before it replies.",
    "The network lost 2 replies. A client that gets no reply sends the request again: C-304 three times. That is 7 requests for 5 refunds.",
    "What shipped paid on every request: 7 payments, 313.99. It paid C-304 three times: 50.00 too much.",
    "Now every refund carries a key, the same on every attempt. The server pays the first time it sees a key, and keeps its reply under that key.",
    "A repeat of a key gets the kept reply again, and no money moves: 5 payments, 263.99, and 2 requests answered from the record.",
    "Practice variation: make the key from the request itself, as a hash of its content. The refund on C-305 then has the key 61182849154cfb76, whatever the order of its fields.",
  ],
];

// The lesson's own captions and finished picture as published, before the further inputs.
const PUBLISHED = [
  "8 refunds to issue through a tool, 277.50 in all. Every request goes over a network, and the server does its work before it replies.",
  "The network lost 4 replies. A client that gets no reply sends the request again: T-102 and T-105 twice, and T-107 three times. That is 12 requests for 8 refunds.",
  "What shipped paid on every request: 12 payments, 459.25. It paid T-102 and T-105 twice, and T-107 three times: 181.75 too much.",
  "Now every refund carries a key, the same on every attempt. The server pays the first time it sees a key, and keeps its reply under that key.",
  "A repeat of a key gets the kept reply again, and no money moves: 8 payments, 277.50, and 4 requests answered from the record.",
  "Practice variation: make the key from the request itself, as a hash of its content. The refund on T-102 then has the key d40ee9aa0bd47b48, whatever the order of its fields.",
];
const PUBLISHED_TEXTS = [
  ["send a key with every attempt, and the server acts once",28,36,"#e9edf6"],
  ["refund",28,82,"#9aa5bd"],
  ["requests the client sent",170,82,"#9aa5bd"],
  ["what shipped paid",400,82,"#9aa5bd"],
  ["with a key",590,82,"#9aa5bd"],
  ["T-101",28,109,"#e9edf6"],
  ["20.00",136,109,"#9aa5bd"],
  ["reply",198,109,"#e9edf6"],
  ["paid",423,109,"#f0b94b"],
  ["paid",613,109,"#62d98a"],
  ["T-102",28,139,"#e9edf6"],
  ["49.50",136,139,"#9aa5bd"],
  ["lost",198,139,"#e2606c"],
  ["paid",423,139,"#f0b94b"],
  ["paid",613,139,"#62d98a"],
  ["reply",260,139,"#e9edf6"],
  ["again",475,139,"#0d1119"],
  ["kept reply",682,139,"#e9edf6"],
  ["T-103",28,169,"#e9edf6"],
  ["15.00",136,169,"#9aa5bd"],
  ["reply",198,169,"#e9edf6"],
  ["paid",423,169,"#f0b94b"],
  ["paid",613,169,"#62d98a"],
  ["T-104",28,199,"#e9edf6"],
  ["80.00",136,199,"#9aa5bd"],
  ["reply",198,199,"#e9edf6"],
  ["paid",423,199,"#f0b94b"],
  ["paid",613,199,"#62d98a"],
  ["T-105",28,229,"#e9edf6"],
  ["12.25",136,229,"#9aa5bd"],
  ["lost",198,229,"#e2606c"],
  ["paid",423,229,"#f0b94b"],
  ["paid",613,229,"#62d98a"],
  ["reply",260,229,"#e9edf6"],
  ["again",475,229,"#0d1119"],
  ["kept reply",682,229,"#e9edf6"],
  ["T-106",28,259,"#e9edf6"],
  ["35.00",136,259,"#9aa5bd"],
  ["reply",198,259,"#e9edf6"],
  ["paid",423,259,"#f0b94b"],
  ["paid",613,259,"#62d98a"],
  ["T-107",28,289,"#e9edf6"],
  ["60.00",136,289,"#9aa5bd"],
  ["lost",198,289,"#e2606c"],
  ["paid",423,289,"#f0b94b"],
  ["paid",613,289,"#62d98a"],
  ["lost",260,289,"#e2606c"],
  ["again",475,289,"#0d1119"],
  ["kept reply",682,289,"#e9edf6"],
  ["reply",322,289,"#e9edf6"],
  ["again",527,289,"#0d1119"],
  ["kept reply",768,289,"#e9edf6"],
  ["T-108",28,319,"#e9edf6"],
  ["5.75",136,319,"#9aa5bd"],
  ["reply",198,319,"#e9edf6"],
  ["paid",423,319,"#f0b94b"],
  ["paid",613,319,"#62d98a"],
  ["12 payments, 459.25",400,350,"#f0b94b"],
  ["181.75 too much",400,368,"#e2606c"],
  ["8 payments, 277.50",590,350,"#62d98a"],
  ["4 answered from the record",590,368,"#62d98a"],
  ["practice: a key made from the content of the request, such as d40ee9aa0bd47b48 for T-102",28,396,"#f0b94b"],
  ["a reply the network lost",58,445,"#9aa5bd"],
  ["the same refund, paid again",330,445,"#9aa5bd"],
  ["a repeat, answered from the record",620,445,"#9aa5bd"],
  ["the server does the work before it replies, so a lost reply does not mean that nothing happened",28,470,"#9aa5bd"],
];
const PUBLISHED_RECTS = [
  [0,0,900,486,"#0d1119",1],
  [170,96,56,18,"#151c2b",1],
  [400,96,46,18,"#151c2b",1],
  [590,96,46,18,"#151c2b",1],
  [170,126,56,18,"#151c2b",1],
  [400,126,46,18,"#151c2b",1],
  [590,126,46,18,"#151c2b",1],
  [232,126,56,18,"#151c2b",1],
  [452,126,46,18,"#e2606c",1],
  [642,126,80,18,"#151c2b",1],
  [170,156,56,18,"#151c2b",1],
  [400,156,46,18,"#151c2b",1],
  [590,156,46,18,"#151c2b",1],
  [170,186,56,18,"#151c2b",1],
  [400,186,46,18,"#151c2b",1],
  [590,186,46,18,"#151c2b",1],
  [170,216,56,18,"#151c2b",1],
  [400,216,46,18,"#151c2b",1],
  [590,216,46,18,"#151c2b",1],
  [232,216,56,18,"#151c2b",1],
  [452,216,46,18,"#e2606c",1],
  [642,216,80,18,"#151c2b",1],
  [170,246,56,18,"#151c2b",1],
  [400,246,46,18,"#151c2b",1],
  [590,246,46,18,"#151c2b",1],
  [170,276,56,18,"#151c2b",1],
  [400,276,46,18,"#151c2b",1],
  [590,276,46,18,"#151c2b",1],
  [232,276,56,18,"#151c2b",1],
  [452,276,46,18,"#e2606c",1],
  [642,276,80,18,"#151c2b",1],
  [294,276,56,18,"#151c2b",1],
  [504,276,46,18,"#e2606c",1],
  [728,276,80,18,"#151c2b",1],
  [170,306,56,18,"#151c2b",1],
  [400,306,46,18,"#151c2b",1],
  [590,306,46,18,"#151c2b",1],
  [400,374,120,6,"#f0b94b",1],
  [590,374,80,6,"#62d98a",1],
  [300,434,22,13,"#e2606c",1],
];
const PUBLISHED_STROKES = [
  [170.5,96.5,55,17,"#232c40"],
  [400.5,96.5,45,17,"#f0b94b"],
  [590.5,96.5,45,17,"#62d98a"],
  [170.5,126.5,55,17,"#e2606c"],
  [400.5,126.5,45,17,"#f0b94b"],
  [590.5,126.5,45,17,"#62d98a"],
  [232.5,126.5,55,17,"#232c40"],
  [452.5,126.5,45,17,"#e2606c"],
  [642.5,126.5,79,17,"#9aa5bd"],
  [170.5,156.5,55,17,"#232c40"],
  [400.5,156.5,45,17,"#f0b94b"],
  [590.5,156.5,45,17,"#62d98a"],
  [170.5,186.5,55,17,"#232c40"],
  [400.5,186.5,45,17,"#f0b94b"],
  [590.5,186.5,45,17,"#62d98a"],
  [170.5,216.5,55,17,"#e2606c"],
  [400.5,216.5,45,17,"#f0b94b"],
  [590.5,216.5,45,17,"#62d98a"],
  [232.5,216.5,55,17,"#232c40"],
  [452.5,216.5,45,17,"#e2606c"],
  [642.5,216.5,79,17,"#9aa5bd"],
  [170.5,246.5,55,17,"#232c40"],
  [400.5,246.5,45,17,"#f0b94b"],
  [590.5,246.5,45,17,"#62d98a"],
  [170.5,276.5,55,17,"#e2606c"],
  [400.5,276.5,45,17,"#f0b94b"],
  [590.5,276.5,45,17,"#62d98a"],
  [232.5,276.5,55,17,"#e2606c"],
  [452.5,276.5,45,17,"#e2606c"],
  [642.5,276.5,79,17,"#9aa5bd"],
  [294.5,276.5,55,17,"#232c40"],
  [504.5,276.5,45,17,"#e2606c"],
  [728.5,276.5,79,17,"#9aa5bd"],
  [170.5,306.5,55,17,"#232c40"],
  [400.5,306.5,45,17,"#f0b94b"],
  [590.5,306.5,45,17,"#62d98a"],
  [28.5,434.5,21,12,"#e2606c"],
  [590.5,434.5,21,12,"#9aa5bd"],
];

test('the further inputs replay what the Python solution does, and every caption is pinned', () => {
  assert.equal(alternates.length, 2);
  for (const replay of [lessonReplay, ...further()]) {
    assert.deepEqual(replay.trace, replay.stored, `${replay.label}: the trace is Python's`);
    // Everything again without the lesson's functions, from the refunds alone: as shipped a refund is paid once for
    // every attempt, and with a key once.
    const given = replay.data.refunds;
    const owed = given.reduce((sum, refund) => sum + refund.cents, 0);
    const paid = given.reduce((sum, refund) => sum + refund.cents * (refund.lost + 1), 0);
    const requests = given.reduce((sum, refund) => sum + refund.lost + 1, 0);
    assert.deepEqual(replay.trace.refunds, given.map((refund) => ({ ticket: refund.ticket, amount: dollars(refund.cents), attempts: refund.lost + 1, shipped: refund.lost + 1, keyed: 1 })), `${replay.label}: every row`);
    assert.deepEqual([replay.trace.owed, replay.trace.requests, replay.trace.lost], [dollars(owed), requests, requests - given.length], `${replay.label}: owed and sent`);
    const repeats = given.filter((refund) => refund.lost > 0).map((refund) => [refund.ticket, refund.lost + 1]).sort(([a], [b]) => (a < b ? -1 : 1));
    assert.deepEqual(replay.trace.shipped, { payments: requests, paid: dollars(paid), tooMuch: dollars(paid - owed), repeats }, `${replay.label}: what shipped paid`);
    assert.deepEqual(replay.trace.keyed, { payments: given.length, paid: dollars(owed), tooMuch: '0.00', repeats: [] }, `${replay.label}: what the keys paid`);
    const { ticket } = replay.data.practice;
    assert.equal(replay.trace.practice.key, keyOf(ticket, given.find((refund) => refund.ticket === ticket).cents), `${replay.label}: the key of the practice line is sha256 of its request`);
  }
  assert.deepEqual(further().map(captionsOf), FURTHER_CAPTIONS);
});

test("the further inputs leave the lesson's own refunds drawn as published", () => {
  assert.equal(lessonReplay.error, undefined);
  assert.deepEqual(captionsOf(lessonReplay), PUBLISHED);
  const round = (value) => Math.round(value * 100) / 100;
  const end = drawnFor(lessonReplay, lessonReplay.timeline.duration);
  assert.deepEqual(end.texts.map((item) => [item.text, round(item.x), round(item.y), item.color]), PUBLISHED_TEXTS);
  assert.deepEqual(end.rects.map((item) => [round(item.x), round(item.y), round(item.w), round(item.h), item.color, round(item.alpha)]), PUBLISHED_RECTS);
  assert.deepEqual(end.strokes.map((item) => [round(item.x), round(item.y), round(item.w), round(item.h), item.color]), PUBLISHED_STROKES);
});

test("the further inputs differ from the lesson's refunds: each of twelve features differs in at least one of them", () => {
  const features = (replay) => {
    const rows = replay.trace.refunds;
    const practiceRow = rows.findIndex((row) => row.ticket === replay.trace.practice.ticket);
    return {
      refunds: rows.length,
      lost: replay.trace.lost,
      requests: replay.trace.requests,
      once: rows.filter((row) => row.attempts === 1).length,
      twice: rows.filter((row) => row.attempts === 2).length,
      threeTimes: rows.filter((row) => row.attempts === 3).length,
      owed: replay.trace.owed,
      paid: replay.trace.shipped.paid,
      tooMuch: replay.trace.shipped.tooMuch,
      firstResent: rows[0].attempts > 1,
      practiceRow: practiceRow + 1,
      practiceSent: rows[practiceRow].attempts,
    };
  };
  const own = features(lessonReplay);
  const others = further().map(features);
  assert.deepEqual(own, { refunds: 8, lost: 4, requests: 12, once: 5, twice: 2, threeTimes: 1, owed: '277.50', paid: '459.25', tooMuch: '181.75', firstResent: false, practiceRow: 2, practiceSent: 2 });
  assert.deepEqual(others, [
    { refunds: 6, lost: 5, requests: 11, once: 3, twice: 1, threeTimes: 2, owed: '185.98', paid: '273.94', tooMuch: '87.96', firstResent: true, practiceRow: 1, practiceSent: 3 },
    { refunds: 5, lost: 2, requests: 7, once: 4, twice: 0, threeTimes: 1, owed: '263.99', paid: '313.99', tooMuch: '50.00', firstResent: false, practiceRow: 5, practiceSent: 1 },
  ]);
  for (const key of Object.keys(own)) assert.ok(others.some((each) => each[key] !== own[key]), `a further input differs in ${key}`);
});

const changed = (input, edit) => { const out = structuredClone(input); edit(out); return out; };
const field = (input, index, name, value) => changed(input, (out) => { out.refunds[index][name] = value; });
// Refunds made from rows of a ticket, an amount in cents and a count of lost replies, with the practice line on the
// first of them, as the Python suite makes them.
const made = (...rows) => {
  const given = rows.map(([ticket, amount, lost]) => ({ ticket, cents: amount, lost }));
  return { refunds: given, practice: { ticket: given[0].ticket, key: keyOf(given[0].ticket, given[0].cents) } };
};
const [second, third] = alternateInputs;
const eighteen = made(...[1, 2, 3, 4, 5, 6, 7, 8].map((index) => [`R-${index}`, 1000 + index, index <= 5 ? 2 : 0]));
const nineteen = made(...[1, 2, 3, 4, 5, 6, 7, 8].map((index) => [`R-${index}`, 1000 + index, index <= 5 ? 2 : (index === 6 ? 1 : 0)]));
// The same cases as the Python suite's limits test, in the same order.
const LIMIT_CASES = [
  ['one refund', made(['T-1', 100, 2])],
  ['two refunds', made(['T-1', 100, 1], ['T-2', 200, 1])],
  ["eight refunds, the lesson's own", { refunds: data.refunds, practice: { ticket: 'T-102', key: 'd40ee9aa0bd47b48' } }],
  ['nine refunds', changed({ refunds: data.refunds, practice: data.practice }, (out) => { out.refunds.push({ ticket: 'T-109', cents: 900, lost: 0 }); })],
  ['refunds given as text', { refunds: 'T-101 2000 0', practice: data.practice }],
  ['a refund without its lost', changed(second, (out) => { delete out.refunds[1].lost; })],
  ['a refund with a note', field(second, 1, 'note', 'late')],
  ['a refund given as text', changed(second, (out) => { out.refunds[1] = 'A-18 450 0'; })],
  ['a ticket of eight characters', field(second, 1, 'ticket', 'ACME-180')],
  ['a ticket of nine characters', field(second, 1, 'ticket', 'ACME-1800')],
  ['a ticket with a space', field(second, 1, 'ticket', 'A 18')],
  ['an empty ticket', field(second, 1, 'ticket', '')],
  ['a ticket given as a number', field(second, 1, 'ticket', 18)],
  ['a refund of 99999.99', field(second, 1, 'cents', 9999999)],
  ['a refund of 100000.00', field(second, 1, 'cents', 10000000)],
  ['a refund of one cent', field(second, 1, 'cents', 1)],
  ['a refund of nothing', field(second, 1, 'cents', 0)],
  ['a refund in dollars, 4.50', field(second, 1, 'cents', 4.5)],
  ['cents given as text', field(second, 1, 'cents', '450')],
  ['cents of true', field(second, 1, 'cents', true)],
  ['a ticket with a space and a refund of nothing', field(field(second, 1, 'ticket', 'A 18'), 2, 'cents', 0)],
  ['a refund lost three times', field(second, 1, 'lost', 3)],
  ['a lost of -1', field(second, 1, 'lost', -1)],
  ['a lost of 1.5', field(second, 1, 'lost', 1.5)],
  ['an empty ticket and a lost given as text', field(field(second, 1, 'ticket', ''), 2, 'lost', '0')],
  ['a ticket twice, three rows apart', field(second, 3, 'ticket', 'A-17')],
  ['one reply lost', made(['C-301', 1500, 0], ['C-302', 2500, 1], ['C-303', 9900, 0])],
  ['no reply lost', made(['C-301', 1500, 0], ['C-302', 2500, 0], ['C-303', 9900, 0])],
  ['two replies lost, on one refund', third],
  ['eighteen requests', eighteen],
  ['nineteen requests', nineteen],
  ['a practice ticket that is not a refund', changed(second, (out) => { out.practice.ticket = 'A-99'; })],
  ['a practice key of fifteen digits', changed(second, (out) => { out.practice.key = out.practice.key.slice(0, 15); })],
  ['a practice key in capitals', changed(second, (out) => { out.practice.key = out.practice.key.toUpperCase(); })],
  ['no practice', changed(second, (out) => { delete out.practice; })],
];
// Each case the model turns away, with its reason word for word; every other case fits.
const REFUSALS = {
  "one refund":
    "it has 1 refund: the figure draws two to eight, one to a row, as the captions count them in the plural, and with a ninth the bar of the payments made with keys would finish growing at 4.64 s, after its step of 4.6 s ends",
  "nine refunds":
    "it has 9 refunds: the figure draws two to eight, one to a row, as the captions count them in the plural, and with a ninth the bar of the payments made with keys would finish growing at 4.64 s, after its step of 4.6 s ends",
  "refunds given as text":
    "it has 0 refunds: the figure draws two to eight, one to a row, as the captions count them in the plural, and with a ninth the bar of the payments made with keys would finish growing at 4.64 s, after its step of 4.6 s ends",
  "a refund without its lost":
    "the refund {\"ticket\":\"A-18\",\"cents\":450} is not a ticket, an amount in cents and a count of lost replies",
  "a refund with a note":
    "the refund {\"ticket\":\"A-18\",\"cents\":450,\"lost\":0,\"note\":\"late\"} is not a ticket, an amount in cents and a count of lost replies",
  "a refund given as text":
    "the refund \"A-18 450 0\" is not a ticket, an amount in cents and a count of lost replies",
  "a ticket of nine characters":
    "the ticket \"ACME-1800\" is not one of one to eight letters, digits or hyphens: the captions list the tickets between commas and spaces, and a ticket is written from 28 px at 6.3 px a character, so that eight end at 78 px, more than a character's width before the widest amount starts at 86 px",
  "a ticket with a space":
    "the ticket \"A 18\" is not one of one to eight letters, digits or hyphens: the captions list the tickets between commas and spaces, and a ticket is written from 28 px at 6.3 px a character, so that eight end at 78 px, more than a character's width before the widest amount starts at 86 px",
  "an empty ticket":
    "the ticket \"\" is not one of one to eight letters, digits or hyphens: the captions list the tickets between commas and spaces, and a ticket is written from 28 px at 6.3 px a character, so that eight end at 78 px, more than a character's width before the widest amount starts at 86 px",
  "a ticket given as a number":
    "the ticket 18 is not one of one to eight letters, digits or hyphens: the captions list the tickets between commas and spaces, and a ticket is written from 28 px at 6.3 px a character, so that eight end at 78 px, more than a character's width before the widest amount starts at 86 px",
  "a refund of 100000.00":
    "the refund on A-18 is 10000000 cents: an amount is a whole number of cents from 1 to 9999999: a refund pays at least a cent, and 99999.99, right-aligned at 136 px, starts at 86 px, more than a character's width after a ticket of eight ends at 78 px, where 100000.00 would start at 79 px, touching it",
  "a refund of nothing":
    "the refund on A-18 is 0 cents: an amount is a whole number of cents from 1 to 9999999: a refund pays at least a cent, and 99999.99, right-aligned at 136 px, starts at 86 px, more than a character's width after a ticket of eight ends at 78 px, where 100000.00 would start at 79 px, touching it",
  "a refund in dollars, 4.50":
    "the refund on A-18 is 4.5 cents: an amount is a whole number of cents from 1 to 9999999: a refund pays at least a cent, and 99999.99, right-aligned at 136 px, starts at 86 px, more than a character's width after a ticket of eight ends at 78 px, where 100000.00 would start at 79 px, touching it",
  "cents given as text":
    "the refund on A-18 is \"450\" cents: an amount is a whole number of cents from 1 to 9999999: a refund pays at least a cent, and 99999.99, right-aligned at 136 px, starts at 86 px, more than a character's width after a ticket of eight ends at 78 px, where 100000.00 would start at 79 px, touching it",
  "cents of true":
    "the refund on A-18 is true cents: an amount is a whole number of cents from 1 to 9999999: a refund pays at least a cent, and 99999.99, right-aligned at 136 px, starts at 86 px, more than a character's width after a ticket of eight ends at 78 px, where 100000.00 would start at 79 px, touching it",
  "a ticket with a space and a refund of nothing":
    "the ticket \"A 18\" is not one of one to eight letters, digits or hyphens: the captions list the tickets between commas and spaces, and a ticket is written from 28 px at 6.3 px a character, so that eight end at 78 px, more than a character's width before the widest amount starts at 86 px",
  "a refund lost three times":
    "the refund on A-18 lost 3 replies: a refund loses none, one or two, as its requests stand 62 px apart from 170 px, and a fourth would end at 412 px, past the column of what shipped at 400 px",
  "a lost of -1":
    "the refund on A-18 lost -1 replies: a refund loses none, one or two, as its requests stand 62 px apart from 170 px, and a fourth would end at 412 px, past the column of what shipped at 400 px",
  "a lost of 1.5":
    "the refund on A-18 lost 1.5 replies: a refund loses none, one or two, as its requests stand 62 px apart from 170 px, and a fourth would end at 412 px, past the column of what shipped at 400 px",
  "an empty ticket and a lost given as text":
    "the ticket \"\" is not one of one to eight letters, digits or hyphens: the captions list the tickets between commas and spaces, and a ticket is written from 28 px at 6.3 px a character, so that eight end at 78 px, more than a character's width before the widest amount starts at 86 px",
  "a ticket twice, three rows apart":
    "the ticket A-17 is in the refunds twice: its requests would share a key, and a row counts the payments on its ticket",
  "one reply lost":
    "the network lost 1 reply: the captions tell of replies lost, in the plural, and of requests sent again",
  "no reply lost":
    "the network lost 0 replies: the captions tell of replies lost, in the plural, and of requests sent again",
  "nineteen requests":
    "the client sends 19 requests: as a bar of 10 px a payment from 400 px, more than 18 end past 580 px, less than 10 px before the bar of the payments with keys at 590 px",
  "a practice ticket that is not a refund":
    "the practice line needs the ticket of one of these refunds and its key, of sixteen lowercase hexadecimal digits",
  "a practice key of fifteen digits":
    "the practice line needs the ticket of one of these refunds and its key, of sixteen lowercase hexadecimal digits",
  "a practice key in capitals":
    "the practice line needs the ticket of one of these refunds and its key, of sixteen lowercase hexadecimal digits",
  "no practice":
    "the practice line needs the ticket of one of these refunds and its key, of sixteen lowercase hexadecimal digits",
};
// Eight tickets of eight characters, every refund sent again, two of them three times, so that 18 requests go out, each
// refund of 99999.99: the widest captions and totals the limits allow. The Python suite pins the same paces.
const widestReplay = replayOf(made(...[1, 2, 3, 4, 5, 6, 7, 8].map((index) => [`TICKET-${index}`, MAX_CENTS, index > 6 ? 2 : 1])), 'the widest refunds');

test('the further inputs: refuseInput() and refuse() turn away refunds the figure cannot draw truthfully, each limit beside a set that fits at its edge', () => {
  const labels = LIMIT_CASES.map(([label]) => label);
  assert.equal(new Set(labels).size, labels.length, 'every case has a label of its own');
  assert.ok(Object.keys(REFUSALS).every((label) => labels.includes(label)), 'every refusal is a case');
  assert.deepEqual([LIMIT_CASES.length, LIMIT_CASES.filter(([label]) => !(label in REFUSALS)).length], [35, 7]);
  assert.deepEqual([...['ACME-180', 'ACME-1800'].map((name) => name.length), ...[eighteen, nineteen].map((input) => input.refunds.reduce((sum, refund) => sum + refund.lost + 1, 0))], [8, 9, 18, 19], 'the cases are as their labels say');
  for (const [label, input] of LIMIT_CASES) {
    if (label in REFUSALS) {
      assert.throws(() => buildTrace(input), (error) => error.message === `these refunds cannot be drawn truthfully: ${REFUSALS[label]}`, label);
      continue;
    }
    const replay = replayOf(input, label);
    assert.equal(replay.error, undefined, `${label} fits`);
    for (const beat of replay.timeline.beats) assert.ok(paceOf(beat) <= 60, `${label}: ${beat.kind} reads at ${paceOf(beat).toFixed(1)} characters a second`);
  }
  assert.deepEqual([MAX_REFUNDS, MAX_CENTS, MAX_REQUESTS], [8, 9999999, 18]);
  assert.equal(widestReplay.error, undefined);
  assert.deepEqual(widestReplay.timeline.beats.map((beat) => Number(paceOf(beat).toFixed(1))), [33.8, 46.7, 40.8, 29.2, 28, 39.8]);
  // What the limit of eight refunds stands on: the bar of the payments with keys is full before its step ends, and with a
  // ninth row, drawn past the limits, it would still be growing when the step ends.
  const nine = { ...trace, refunds: [...trace.refunds, { ticket: 'T-109', amount: '9.00', attempts: 1, shipped: 1, keyed: 1 }] };
  const barAtEnd = (shown, scenes) => { const step = shown.timeline.beats.find((beat) => beat.kind === 'replay'); return scenes(step.start + step.duration - 1e-3).payBars[1]; };
  const nineTimeline = buildTimeline(nine);
  assert.equal(barAtEnd(lessonReplay, lessonReplay.scene), 1, 'with eight refunds the bar is full as its step ends');
  assert.ok(barAtEnd({ timeline: nineTimeline }, (seconds) => sceneAt(nineTimeline, nine, data, seconds)) < 1, 'with nine it would still be growing');
  // What the limit of 99999.99 stands on: right-aligned at 136 px it starts more than a character after a ticket of eight
  // ends, and 100000.00 would start less than a character after it.
  const ticketEnd = LEFT + 8 * CHAR;
  assert.ok(LEFT + 108 - '99999.99'.length * CHAR - ticketEnd > CHAR && LEFT + 108 - '100000.00'.length * CHAR - ticketEnd < CHAR);
  // What the limits of the requests stand on: three attempts end at 350 px, before the column of what shipped, where a
  // fourth would end at 412 px; eighteen payments end at 580 px, ten before the bar of the payments with keys.
  assert.deepEqual([sentAt(2) + 56, sentAt(3) + 56, SHIPPED_X + MAX_REQUESTS * PAY.per, KEYED_X], [350, 412, 580, 590]);
});

// The captions, written again without the model's code, from the refunds alone.
const namesOf = (list) => (list.length === 1 ? list[0] : `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}`);
const sentAgain = (pairs) => [[2, 'twice'], [3, 'three times']].map(([count, word]) => [pairs.filter(([, each]) => each === count).map(([ticket]) => ticket), word])
  .filter(([tickets]) => tickets.length > 0).map(([tickets, word]) => `${namesOf(tickets)} ${word}`).join(', and ');
const captionsFor = (input) => {
  const given = input.refunds;
  const owed = dollars(given.reduce((sum, refund) => sum + refund.cents, 0));
  const lost = given.reduce((sum, refund) => sum + refund.lost, 0);
  const requests = given.length + lost;
  const paid = dollars(given.reduce((sum, refund) => sum + refund.cents * (refund.lost + 1), 0));
  const tooMuch = dollars(given.reduce((sum, refund) => sum + refund.cents * refund.lost, 0));
  const resent = given.filter((refund) => refund.lost > 0).map((refund) => [refund.ticket, refund.lost + 1]);
  const sorted = [...resent].sort(([a], [b]) => (a < b ? -1 : 1));
  return [
    `${given.length} refunds to issue through a tool, ${owed} in all. Every request goes over a network, and the server does its work before it replies.`,
    `The network lost ${lost} replies. A client that gets no reply sends the request again: ${sentAgain(resent)}. That is ${requests} requests for ${given.length} refunds.`,
    `What shipped paid on every request: ${requests} payments, ${paid}. It paid ${sentAgain(sorted)}: ${tooMuch} too much.`,
    'Now every refund carries a key, the same on every attempt. The server pays the first time it sees a key, and keeps its reply under that key.',
    `A repeat of a key gets the kept reply again, and no money moves: ${given.length} payments, ${owed}, and ${lost} requests answered from the record.`,
    `Practice variation: make the key from the request itself, as a hash of its content. The refund on ${input.practice.ticket} then has the key ${input.practice.key}, whatever the order of its fields.`,
  ];
};

test('the further inputs: for every pattern of lost replies on two to eight refunds, the figure draws exactly what fits, and every caption it draws is true word for word', () => {
  const fits = [];
  for (let n = 2; n <= MAX_REFUNDS; n += 1) {
    let count = 0;
    for (let pattern = 0; pattern < 3 ** n; pattern += 1) {
      // The tickets run backwards, R-n first, so that the captions that list them in the order sent and in the order of
      // their names differ.
      const losts = Array.from({ length: n }, (_, index) => Math.floor(pattern / 3 ** index) % 3);
      const input = made(...losts.map((lost, index) => [`R-${n - index}`, 100 * (index + 1) + 7 * index, lost]));
      const total = losts.reduce((sum, lost) => sum + lost, 0);
      const name = `${n} refunds losing ${losts.join(', ')}`;
      const replay = replayOf(input, name);
      const fitsHere = total >= 2 && n + total <= MAX_REQUESTS;
      if (!fitsHere) {
        assert.match(replay.error?.message ?? '', /^these refunds cannot be drawn truthfully: the (network lost|client sends)/, name);
        continue;
      }
      assert.equal(replay.error, undefined, name);
      count += 1;
      assert.deepEqual(captionsOf(replay), captionsFor(input), name);
      // The bars end before the column with a key, and each row's requests before the column of what shipped.
      assert.ok(SHIPPED_X + replay.trace.shipped.payments * PAY.per <= KEYED_X - 10 && replay.trace.refunds.every((row) => sentAt(row.attempts - 1) + 56 < SHIPPED_X), name);
    }
    fits.push(count);
  }
  assert.deepEqual(fits, [6, 23, 76, 237, 722, 2143, 5625], 'as many as the Python suite finds');
});

// A character of monospace is taken as 0.6 of the font's size, as the audits take it.
const boxOf = (item) => {
  const size = parseFloat(item.font);
  const width = item.text.length * 0.6 * size;
  const x0 = item.align === 'center' ? item.x - width / 2 : (item.align === 'right' ? item.x - width : item.x);
  return { x0, x1: x0 + width, y0: item.y - 0.78 * size, y1: item.y + 0.22 * size };
};

test("each further input: its timeline is the lesson's, and every text, with the widest refunds there may be, is on the canvas and clear of the others when a step rests", () => {
  const shape = (replay) => replay.timeline.beats.map((beat) => [beat.kind, beat.start, beat.duration]);
  for (const replay of [...further(), widestReplay]) assert.deepEqual(shape(replay), shape(lessonReplay), replay.label);
  for (const replay of [lessonReplay, ...further(), widestReplay]) {
    for (const beat of replay.timeline.beats) {
      const drawn = drawnFor(replay, beat.start + beat.duration - 1e-3);
      const texts = drawn.texts.filter((item) => item.alpha > 0);
      const boxes = texts.map(boxOf);
      boxes.forEach((box, index) => assert.ok(box.x0 >= 0 && box.x1 <= W - 8 && box.y0 >= 0 && box.y1 <= H, `${replay.label}, ${beat.kind}: "${texts[index].text}" is on the canvas`));
      boxes.forEach((one, i) => boxes.slice(i + 1).forEach((other, j) => {
        assert.ok(one.x1 <= other.x0 || other.x1 <= one.x0 || one.y1 <= other.y0 || other.y1 <= one.y0, `${replay.label}, ${beat.kind}: "${texts[i].text}" and "${texts[i + 1 + j].text}" are apart`);
      }));
      // The bars keep apart, and each starts below the totals over it.
      const bars = drawn.rects.filter((rect) => rect.h === PAY.high);
      if (bars.length === 2) assert.ok(bars[0].x + bars[0].w <= bars[1].x - 10, `${replay.label}, ${beat.kind}: the bars are apart`);
    }
    // A ticket ends more than a character's width before its amount starts.
    const end = drawnFor(replay, replay.timeline.duration);
    replay.trace.refunds.forEach((row, index) => {
      const y = TOP + index * ROW + 13;
      const ticket = end.texts.find((item) => item.text === row.ticket && close(item.x, LEFT) && close(item.y, y));
      const amount = end.texts.find((item) => item.text === row.amount && close(item.x, LEFT + 108) && close(item.y, y) && item.align === 'right');
      assert.ok(ticket && amount && boxOf(amount).x0 - boxOf(ticket).x1 > CHAR, `${replay.label}: ${row.ticket} and ${row.amount} are apart`);
    });
  }
  // The totals of what shipped end by 545 px with the widest refunds, before the column with a key.
  const end = drawnFor(widestReplay, widestReplay.timeline.duration);
  const totals = end.texts.filter((item) => close(item.x, SHIPPED_X) && item.y > TOP + 8 * ROW);
  assert.deepEqual(totals.map((item) => item.text), ['18 payments, 1799999.82', '999999.90 too much']);
  assert.ok(totals.every((item) => boxOf(item).x1 <= 545 && 545 < KEYED_X));
});

test('each further input: every sampled moment is consistent, and the finished picture holds every row, both totals, both bars and the practice line', () => {
  for (const replay of further()) {
    const n = replay.data.refunds.length;
    let before = null;
    for (let t = 0; t <= replay.timeline.duration; t += 0.2) {
      const at = replay.scene(t);
      assert.ok(at.caption.length > 20, `${replay.label}: a caption at ${t}`);
      assert.equal(at.rows.length, n);
      const values = [...at.rows.flatMap((row) => [row.shown, row.sent, row.paidEvery, row.paidOnce, row.replayed]), at.shipped.alpha, at.keyed.alpha, at.practice];
      for (const value of values) assert.ok(value >= 0 && value <= 1, `${replay.label}: in range at ${t}`);
      if (before) values.forEach((value, index) => assert.ok(value >= before[index], `${replay.label}: nothing is taken back at ${t}`));
      if (at.rows.some((row) => row.paidOnce > 0)) assert.equal(at.shipped.alpha, 1, `${replay.label}: the keys follow what shipped at ${t}`);
      if (at.practice > 0) assert.equal(at.keyed.alpha, 1, `${replay.label}: at ${t}`);
      before = values;
    }
    const final = replay.scene(replay.timeline.duration);
    assert.equal(final.finished, true);
    assert.ok(final.rows.every((row) => row.shown === 1 && row.sent === 1 && row.paidEvery === 1 && row.paidOnce === 1 && row.replayed === 1));
    assert.deepEqual([final.shipped, final.keyed], [{ ...replay.trace.shipped, alpha: 1 }, { ...replay.trace.keyed, alpha: 1 }]);
    assert.deepEqual([final.requests, final.practice, final.practiceTrace], [replay.trace.requests, 1, replay.trace.practice]);
    // The finished picture writes every ticket and amount, a box for every attempt in each column, both totals, the
    // practice line, and nothing else on a row.
    const drawn = drawnFor(replay, replay.timeline.duration);
    const written = (text, x, y, color) => drawn.texts.some((item) => item.text === text && close(item.x, x) && close(item.y, y) && item.color === color && item.alpha === 1);
    replay.trace.refunds.forEach((row, index) => {
      const y = TOP + index * ROW + 13;
      assert.ok(written(row.ticket, LEFT, y, INK) && written(row.amount, LEFT + 108, y, DIM), `${replay.label}: ${row.ticket} and its amount`);
      for (let attempt = 0; attempt < row.attempts; attempt += 1) {
        const [sent, sentColor] = sentBox(attempt, row.attempts);
        const [shipped, shippedColor] = shippedBox(attempt);
        const [keyed, keyedColor, keyedWidth] = keyedBox(attempt);
        assert.ok(written(sent, sentAt(attempt) + 28, y, sentColor), `${replay.label}: ${row.ticket}, request ${attempt + 1}`);
        assert.ok(written(shipped, shippedAt(attempt) + 23, y, shippedColor), `${replay.label}: ${row.ticket}, payment ${attempt + 1} as shipped`);
        assert.ok(written(keyed, keyedAt(attempt) + keyedWidth / 2, y, keyedColor), `${replay.label}: ${row.ticket}, attempt ${attempt + 1} with a key`);
      }
      assert.equal(drawn.texts.filter((item) => close(item.y, y)).length, 2 + 3 * row.attempts, `${replay.label}: ${row.ticket} draws nothing more`);
    });
    const base = TOP + n * ROW + 14;
    const { shipped, keyed, requests, practice } = replay.trace;
    for (const [text, x, y, color] of [[`${shipped.payments} payments, ${shipped.paid}`, SHIPPED_X, base, AMBER], [`${shipped.tooMuch} too much`, SHIPPED_X, base + 18, RED],
      [`${keyed.payments} payments, ${keyed.paid}`, KEYED_X, base, GREEN], [`${requests - keyed.payments} answered from the record`, KEYED_X, base + 18, GREEN],
      [`practice: a key made from the content of the request, such as ${practice.key} for ${practice.ticket}`, LEFT, base + 46, AMBER]]) {
      assert.ok(written(text, x, y, color), `${replay.label}: "${text}"`);
    }
    const bars = drawn.rects.filter((rect) => rect.h === PAY.high).map((rect) => [rect.x, micro(rect.w), rect.y, rect.color]);
    assert.deepEqual(bars, [[SHIPPED_X, shipped.payments * PAY.per, base + 24, AMBER], [KEYED_X, keyed.payments * PAY.per, base + 24, GREEN]], `${replay.label}: a bar of ${PAY.per} px for each payment`);
  }
});

test('each further input: each column fills in from the top down, and in the order of the story', () => {
  const columns = [['intro', 'shown'], ['retries', 'sent'], ['shipped', 'paidEvery'], ['keys', 'paidOnce'], ['replay', 'replayed']];
  for (const replay of further()) {
    const beatIn = (kind) => replay.timeline.beats.find((beat) => beat.kind === kind);
    columns.forEach(([kind, key], place) => {
      const beat = beatIn(kind);
      for (let t = beat.start; t < beat.start + beat.duration; t += 0.05) {
        const at = replay.scene(t);
        const alphas = at.rows.map((row) => row[key]);
        for (let index = 1; index < alphas.length; index += 1) assert.ok(alphas[index - 1] >= alphas[index], `${replay.label}, ${kind}: from the top down at ${t}`);
        for (const [, later] of columns.slice(place + 1)) assert.ok(at.rows.every((row) => row[later] === 0), `${replay.label}: ${later} waits for its own step`);
      }
      assert.ok(replay.scene(beat.start + beat.duration - 0.01).rows.every((row) => row[key] === 1), `${replay.label}: ${kind} fills every row`);
    });
    const shippedBeat = beatIn('shipped');
    const last = replay.data.refunds.length - 1;
    for (const t of momentsOf(replay.timeline, 'shipped', 0.02)) {
      const at = replay.scene(t);
      if (at.rows[last].paidEvery < 1) assert.equal(at.shipped.alpha, 0, `${replay.label}: the total waits for the last row, at ${t.toFixed(2)}`);
    }
    const late = replay.scene(shippedBeat.start + shippedBeat.duration - 0.01);
    assert.deepEqual([late.shipped.alpha, late.keyed.alpha], [1, 0]);
  }
});

const textsOn = (drawn, y, text, color) => drawn.texts.filter((entry) => entry.text === text && entry.color === color && close(entry.y, y + 13));

test('each further input: every request slides in, as shipped every attempt travels on to the server and is paid, and with a key only the first is', () => {
  for (const replay of further()) {
    const drawnAtTime = (seconds) => drawnFor(replay, seconds);
    const end = drawnAtTime(replay.timeline.duration);
    replay.trace.refunds.forEach((row, index) => {
      const y = TOP + index * ROW;
      for (let attempt = 0; attempt < row.attempts; attempt += 1) {
        const [sent, sentColor] = sentBox(attempt, row.attempts);
        const [shipped, shippedColor] = shippedBox(attempt);
        const [keyed, keyedColor, keyedWidth] = keyedBox(attempt);
        for (const [kind, text, color, from, to, width] of [['retries', sent, sentColor, sentAt(attempt) - 30, sentAt(attempt), 56], ['shipped', shipped, shippedColor, sentAt(attempt), shippedAt(attempt), 46],
          [attempt === 0 ? 'keys' : 'replay', keyed, keyedColor, sentAt(attempt), keyedAt(attempt), keyedWidth]]) {
          const places = new Set();
          for (const t of momentsOf(replay.timeline, kind, 0.02)) {
            for (const entry of textsOn(drawnAtTime(t), y, text, color)) if (entry.x > from + width / 2 + 1 && entry.x < to + width / 2 - 1) places.add(micro(entry.x));
          }
          assert.ok(places.size >= 3, `${replay.label}, ${row.ticket} attempt ${attempt + 1}: the box ${text} is seen at ${places.size} places on its way to its column in ${kind}`);
          assert.ok(textsOn(end, y, text, color).some((entry) => close(entry.x, micro(to + width / 2))), `${replay.label}, ${row.ticket} attempt ${attempt + 1}: ${text} rests in its column`);
        }
      }
    });
  }
});

test('each further input: a box in flight is drawn solid, at its place on the way along its row', () => {
  for (const replay of further()) {
    const attemptsOf = (row) => Array.from({ length: row.attempts }, (_, attempt) => attempt);
    for (const [kind, travel, boxesOf] of [
      ['retries', 'sent', (row) => attemptsOf(row).map((attempt) => [attempt, sentAt(attempt) - 30, sentAt(attempt), 56, ...sentBox(attempt, row.attempts)])],
      ['shipped', 'paidEvery', (row) => attemptsOf(row).map((attempt) => [attempt, sentAt(attempt), shippedAt(attempt), 46, ...shippedBox(attempt)])],
      ['keys', 'paidOnce', () => [[0, sentAt(0), keyedAt(0), ...keyedBox(0).slice(2), ...keyedBox(0).slice(0, 2)]]],
      ['replay', 'replayed', (row) => attemptsOf(row).slice(1).map((attempt) => [attempt, sentAt(attempt), keyedAt(attempt), ...keyedBox(attempt).slice(2), ...keyedBox(attempt).slice(0, 2)])],
    ]) {
      let inFlight = 0;
      for (const t of momentsOf(replay.timeline, kind, 0.02)) {
        const now = replay.scene(t);
        const drawn = drawnFor(replay, t);
        now.rows.forEach((row, index) => {
          const p = row.travel[travel];
          if (!(p > 0 && p < 1 && row[travel] > 0)) return;
          const y = TOP + index * ROW + 13;
          for (const [attempt, from, to, width, text, color] of boxesOf(row)) {
            const x = lerp(from, to, ease(p)) + width / 2;
            const entry = drawn.texts.find((item) => item.text === text && item.color === color && close(item.x, x) && close(item.y, y));
            assert.ok(entry, `${replay.label}, ${row.ticket}: "${text}" of attempt ${attempt + 1} is on its way at ${t.toFixed(2)}`);
            assert.equal(entry.alpha, 1, `${replay.label}, ${row.ticket}: "${text}" of attempt ${attempt + 1} is drawn solid in flight at ${t.toFixed(2)}`);
            inFlight += 1;
          }
        });
      }
      assert.ok(inFlight > 5, `${replay.label}, ${kind}: boxes are seen in flight: ${inFlight}`);
    }
  }
});

test('each further input: the payments grow as bars under the totals within their steps, one payment for each request as shipped and one for each refund with a key', () => {
  for (const replay of further()) {
    const bars = (t) => drawnFor(replay, t).rects.filter((rect) => rect.h === PAY.high && (close(rect.x, SHIPPED_X) || close(rect.x, KEYED_X))).map((rect) => [rect.x, micro(rect.w), rect.color]);
    assert.deepEqual(bars(replay.timeline.duration), [[SHIPPED_X, replay.trace.requests * PAY.per, AMBER], [KEYED_X, replay.data.refunds.length * PAY.per, GREEN]]);
    for (const [kind, side, full] of [['shipped', 0, replay.trace.requests * PAY.per], ['replay', 1, replay.data.refunds.length * PAY.per]]) {
      const widths = new Set();
      for (const t of momentsOf(replay.timeline, kind, 0.02)) {
        const bar = bars(t)[side];
        if (bar && bar[1] > 0 && bar[1] < full) widths.add(bar[1]);
      }
      assert.ok(widths.size >= 5, `${replay.label}: the bar of ${kind === 'shipped' ? 'what shipped' : 'the keys'} is seen growing: ${widths.size} widths`);
      const step = replay.timeline.beats.find((beat) => beat.kind === kind);
      assert.equal(bars(step.start + step.duration - 1e-3)[side][1], full, `${replay.label}: the bar of ${kind === 'shipped' ? 'what shipped' : 'the keys'} is full before its step ends`);
    }
  }
});
