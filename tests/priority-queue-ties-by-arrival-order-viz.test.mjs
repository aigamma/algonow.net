// The lesson animation must replay the real queue: its trace is compared with
// the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import { near as within, micro, frame, momentsOf } from './helpers/lesson-motion.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, served, key, keyShipped, keyWithPlan, heappush, heappop, less, shownKey, W, H, X0, STEP, TILE, ARRIVED_Y, SHIPPED_Y, RULE_Y, JOIN, SPAN_Y, KIND_COLOR } from '../scenarios/priority-queue-ties-by-arrival-order/visuals/requestQueueModel.js';

const at = (relative) => new URL(`../scenarios/priority-queue-ties-by-arrival-order/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(at('requests.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(at('expected-trace.json'), 'utf8'));
const output = fs.readFileSync(at('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(at('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const { priority: PRIORITY, requests: REQUESTS } = data;
const ARRIVED = REQUESTS.map((request) => request.id);
const ORDER = Object.keys(PRIORITY);
// The order of service made another way: a line of its own for every kind, emptied one after another.
const linedUp = (requests, inside = (names) => names) => ORDER.flatMap((kind) => inside(requests.filter((request) => request.kind === kind).map((request) => request.id)));
const paidFirst = (paid) => (names) => [...names.filter((name) => paid.includes(name)), ...names.filter((name) => !paid.includes(name))];
// A context that writes down the text and the rectangles that are drawn, with their color.
function recorder() {
  const calls = new Set();
  const written = [];
  const outlined = [];
  const state = {};
  const ctx = new Proxy({}, {
    get: (target, name) => (name === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(name));
      if (name === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle });
      if (name === 'strokeRect') outlined.push({ x: args[0], y: args[1], width: args[2], height: args[3], color: state.strokeStyle });
      return undefined;
    }),
    set: (target, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written, outlined };
}

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual(served(REQUESTS, key(PRIORITY)), linedUp(REQUESTS));
  assert.deepEqual(served(REQUESTS, keyShipped(PRIORITY)), linedUp(REQUESTS, (names) => [...names].sort()));
  for (const paid of [data.paid, ['m2c', 'b4q'], [], ARRIVED, ['t1a'], ['zzz']]) assert.deepEqual(served(REQUESTS, keyWithPlan(PRIORITY, paid)), linedUp(REQUESTS, paidFirst(paid)), `paid: ${paid}`);
  assert.deepEqual([key(PRIORITY)(REQUESTS[5], 5), keyShipped(PRIORITY)(REQUESTS[5], 5), keyWithPlan(PRIORITY, data.paid)(REQUESTS[5], 5)], [[0, 5, 'w8n'], [0, 'w8n'], [0, 0, 5, 'w8n']]);
  // The heap of the port hands out its entries smallest first, as a sort does, for keys of every shape here.
  let seed = 12345;
  const random = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  for (let run = 0; run < 200; run += 1) {
    const entries = Array.from({ length: Math.floor(random() * 30) }, (_, place) => [Math.floor(random() * 3), Math.floor(random() * 5), `x${place}`]);
    const heap = [];
    for (const entry of entries) heappush(heap, entry);
    const popped = [];
    while (heap.length) popped.push(heappop(heap));
    assert.deepEqual(popped, [...entries].sort((one, other) => (less(one, other) ? -1 : 1)));
  }
  assert.deepEqual([less([0, 'b4q'], [0, 'm2c']), less([0, 1, 'm2c'], [0, 3, 'b4q']), less([2, 'a'], [0, 'z']), less([0, 'a'], [0, 'a'])], [true, true, false, false]);
  assert.deepEqual([served([], key(PRIORITY)), REQUESTS.length], [[], 8], 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty-four seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['intro', 'keys', 'tie', 'rule', 'ruleServed', 'kinds', 'totals', 'practice']);
});

test('captions state the measured results, in the ids the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['8 requests in the order in which they arrived: 3 chat, 2 embed and 3 batch. Chat is served first, and batch last',
    'The heap hands out the smallest key first: (0, b4q), (0, m2c) and (0, w8n)',
    'so the ids decide: b4q goes before m2c, which came first. 6 of 8 requests are served out of their turn',
    'the number of the arrival stands between the priority and the id: (0, 1, m2c), (0, 3, b4q) and (0, 5, w8n)',
    'the id is never reached. Chat is served m2c, b4q and w8n',
    'The kinds are served in the same order either way: chat, embed and batch',
    '0 requests are out of their turn now, where 6 were',
    'With p3r and w8n on the paid plan, the order is w8n m2c b4q, t1a e5w, p3r k7f d9x']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ['arrived:        k7f m2c d9x b4q t1a w8n p3r e5w', 'as shipped:     b4q m2c w8n e5w t1a d9x k7f p3r', 'with the rule:  m2c b4q w8n t1a e5w k7f d9x p3r',
    'chat   m2c b4q w8n    b4q m2c w8n    m2c b4q w8n', 'batch  k7f d9x p3r    d9x k7f p3r    k7f d9x p3r',
    'served out of their turn inside a kind: 6 of 8 requests as shipped, 0 with the rule']) assert.ok(output.includes(printed), printed);
  for (const printed of ['paid requests:  p3r w8n', 'with the plan:  w8n m2c b4q t1a e5w p3r k7f d9x']) assert.ok(practiceOutput.includes(printed), printed);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('a request is on show before its key, its key before it is served, and one order before the other', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where = `at ${t.toFixed(2)}`;
    for (const name of ['shown', 'keyed', 'ruled']) {
      for (let place = 1; place < now.arrived.length; place += 1) assert.ok(now.arrived[place - 1][name] >= now.arrived[place][name], `${name} in order of arrival ${where}`);
    }
    for (const row of [now.shipped, now.rule]) {
      for (let place = 1; place < row.length; place += 1) assert.ok(row[place - 1].shown >= row[place].shown, `a request is served after the one before it ${where}`);
    }
    if (now.arrived[0].keyed > 0) assert.ok(now.arrived.every((entry) => entry.shown === 1), `every request is on show before a key ${where}`);
    if (now.shipped[0].shown > 0) assert.ok(now.arrived.every((entry) => entry.keyed === 1), `every request has its key before the first one is served ${where}`);
    if (now.marked > 0) assert.ok(now.shipped.every((entry) => entry.shown === 1), `the order as shipped is complete before it is judged ${where}`);
    if (now.shippedLine > 0) assert.equal(now.marked, 1, where);
    if (now.arrived[0].ruled > 0) assert.equal(now.shippedLine, 1, where);
    if (now.rule[0].shown > 0) assert.ok(now.arrived.every((entry) => entry.ruled === 1), where);
    if (now.kindsLine > 0) assert.ok(now.rule.every((entry) => entry.shown === 1), where);
    if (now.ruleLine > 0) assert.equal(now.kindsLine, 1, where);
    if (now.practiceLine > 0) assert.equal(now.ruleLine, 1, where);
  }
  const tie = scene(beatOf('tie').start + 1.5);
  assert.deepEqual([tie.marked, tie.arrived[0].ruled, tie.rule[0].shown], [1, 0, 0], 'the tie that the ids decide has a step to itself');
});

test('the tiles are the orders of the functions, and red marks exactly the requests out of their turn', () => {
  const end = scene(timeline.duration);
  assert.deepEqual(end.arrived.map((entry) => entry.id), ARRIVED);
  assert.deepEqual(end.shipped.map((entry) => entry.id), served(REQUESTS, keyShipped(PRIORITY)));
  assert.deepEqual(end.rule.map((entry) => entry.id), served(REQUESTS, key(PRIORITY)));
  end.arrived.forEach((entry, arrival) => {
    assert.equal(entry.shippedKey, shownKey(keyShipped(PRIORITY)(REQUESTS[arrival], arrival)));
    assert.equal(entry.ruleKey, shownKey(key(PRIORITY)(REQUESTS[arrival], arrival)));
    assert.equal(entry.kind, REQUESTS[arrival].kind);
  });
  const outOfTurn = end.shipped.filter((entry) => !entry.turn).map((entry) => entry.id);
  assert.deepEqual(outOfTurn, ['b4q', 'm2c', 'e5w', 't1a', 'd9x', 'k7f'], 'the two that changed places in chat, in embed, and in batch');
  const { ctx, written, outlined } = recorder();
  drawScene(ctx, end);
  const red = outlined.filter((rect) => rect.color === '#e2606c' && rect.y < 300);
  assert.equal(red.length, 6);
  const X0 = 150;
  assert.deepEqual(red.map((rect) => (rect.x + 2 - X0) / 92), [0, 1, 3, 4, 5, 6], 'at the places of those six requests in the order as shipped');
  const row = (y) => written.filter((entry) => entry.y === y && entry.x >= X0).map((entry) => entry.text);
  assert.deepEqual(row(178 + 20), served(REQUESTS, keyShipped(PRIORITY)));
  assert.deepEqual(row(244 + 20), served(REQUESTS, key(PRIORITY)));
  assert.deepEqual(row(64 + 54), ARRIVED.map((id, arrival) => `(${PRIORITY[REQUESTS[arrival].kind]}, ${id})`));
  assert.deepEqual(row(64 + 72), ARRIVED.map((id, arrival) => `(${PRIORITY[REQUESTS[arrival].kind]}, ${arrival}, ${id})`));
});

test('the final scene holds the three rows, the counts, and the practice line', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual([end.outOfTurn, end.marked, end.shippedLine, end.kindsLine, end.ruleLine, end.practiceLine], [6, 1, 1, 1, 1, 1]);
  assert.ok(end.arrived.every((entry) => entry.shown === 1 && entry.keyed === 1 && entry.ruled === 1));
  assert.ok([...end.shipped, ...end.rule].every((entry) => entry.shown === 1));
  assert.deepEqual(end.kinds.map((entry) => [entry.kind, entry.arrived.join(' '), entry.shipped.join(' '), entry.rule.join(' ')]),
    [['chat', 'm2c b4q w8n', 'b4q m2c w8n', 'm2c b4q w8n'], ['embed', 't1a e5w', 'e5w t1a', 't1a e5w'], ['batch', 'k7f d9x p3r', 'd9x k7f p3r', 'k7f d9x p3r']]);
  assert.deepEqual(end.practice, { paid: ['p3r', 'w8n'], order: ['w8n', 'm2c', 'b4q', 't1a', 'e5w', 'p3r', 'k7f', 'd9x'] });
});

test('every sampled moment is consistent: three rows of eight, values in range, and steps that only add', () => {
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    assert.ok(now.caption.length > 20, `caption at ${t}`);
    assert.deepEqual([now.arrived.length, now.shipped.length, now.rule.length], [8, 8, 8]);
    const values = [now.marked, now.shippedLine, now.kindsLine, now.ruleLine, now.practiceLine, ...now.arrived.flatMap((entry) => [entry.shown, entry.keyed, entry.ruled]),
      ...now.shipped.map((entry) => entry.shown), ...now.rule.map((entry) => entry.shown)];
    for (const value of values) assert.ok(value >= 0 && value <= 1);
    if (before) values.forEach((value, index) => assert.ok(value >= before[index], `nothing is taken back at ${t}`));
    before = values;
  }
  assert.ok(scene(0).arrived.every((entry) => entry.shown === 0));
});

test('drawScene writes the orders into the finished picture, and runs against a bare 2D context at sampled moments', () => {
  const { ctx, calls, written } = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  written.length = 0;
  drawScene(ctx, scene(timeline.duration));
  for (const needed of ['fillRect', 'fillText', 'strokeRect']) assert.ok(calls.has(needed), needed);
  const texts = written.map((entry) => entry.text);
  for (const text of ['arrived', 'key as shipped', 'key with the rule', 'as shipped', 'with the rule',
    'as shipped, 6 of 8 requests are served out of their turn: chat came m2c b4q w8n, and is served b4q m2c w8n',
    'either way the kinds are served in the order chat, embed, batch',
    'with the rule, 0 requests are out of their turn: chat m2c b4q w8n, embed t1a e5w, batch k7f d9x p3r',
    'practice: with p3r and w8n on the paid plan, the order is w8n m2c b4q t1a e5w p3r k7f d9x',
    'served out of its turn inside its kind']) assert.ok(texts.includes(text), text);
  for (const id of ARRIVED) assert.equal(texts.filter((text) => text === id).length, 3, `${id} is on a tile in each of the three rows`);
  assert.deepEqual(['chat', 'embed', 'batch'].map((kind) => texts.filter((text) => text === kind).length), [3 + 1, 2 + 1, 3 + 1], 'the kind under every request, and once in the key');
});

// ---------------------------------------------------------------- the motion
// Each request joins the line from the right; each one the heap hands out travels in a straight line from where it
// arrived to its turn; the key with the rule drops out of the key that shipped; the red outlines grow out of the
// tiles they mark; and under each kind a line is drawn across its places, the same in both orders.
const drawnAt = (seconds) => frame(W, H, scene, drawScene, seconds);
const END = scene(timeline.duration);
const CELL = '#151c2b', GREEN = '#62d98a', RED = '#e2606c';
const idAt = (drawn, rect) => drawn.texts.find((text) => within(text.x, rect.x + TILE / 2) && within(text.y, rect.y + 20) && ARRIVED.includes(text.text));

test('each request joins the line from the right', () => {
  let joining = 0;
  for (const t of momentsOf(timeline, 'intro')) {
    for (const rect of drawnAt(t).rects.filter((item) => item.color === CELL && item.h === 80)) {
      const place = ARRIVED.indexOf(idAt(drawnAt(t), rect).text);
      assert.ok(rect.x >= X0 + place * STEP - 1e-9 && rect.x <= X0 + place * STEP + JOIN + 1e-9, `${ARRIVED[place]} comes in from the right of its place (${t})`);
      if (rect.x > X0 + place * STEP + 1) joining += 1;
    }
  }
  assert.ok(joining > 5, 'the requests are seen joining the line');
});

test('each request the heap hands out travels in a straight line from where it arrived to its turn', () => {
  for (const [kind, order, top] of [['keys', END.shipped, SHIPPED_Y], ['ruleServed', END.rule, RULE_Y]]) {
    let flying = 0;
    for (const t of momentsOf(timeline, kind)) {
      const drawn = drawnAt(t);
      for (const rect of drawn.rects.filter((item) => item.color === CELL && item.h === 30 && item.y > ARRIVED_Y - 1e-9 && item.y <= top + 1e-9)) {
        const id = idAt(drawn, rect);
        if (!id || (rect.y > SHIPPED_Y + 1 && top === SHIPPED_Y)) continue;
        if (top === RULE_Y && within(rect.y, SHIPPED_Y)) continue;          // a tile at rest in the order as shipped
        const [from, to] = [[X0 + ARRIVED.indexOf(id.text) * STEP, ARRIVED_Y], [X0 + order.findIndex((entry) => entry.id === id.text) * STEP, top]];
        const cross = (to[0] - from[0]) * (rect.y - from[1]) - (to[1] - from[1]) * (rect.x - from[0]);
        assert.ok(Math.abs(cross) < 1e-6 * Math.hypot(to[0] - from[0], to[1] - from[1]) * 100, `${id.text} keeps to the straight way from its arrival to its turn (${kind}, ${t})`);
        if (rect.y < top - 1) flying += 1;
      }
    }
    assert.ok(flying > 5, `${kind}: the requests are seen travelling to their turns`);
  }
  const end = drawnAt(timeline.duration);
  assert.deepEqual(end.rects.filter((item) => item.color === CELL && item.h === 30).map((rect) => [rect.x, rect.y]),
    [...END.shipped.map((entry, place) => [X0 + place * STEP, SHIPPED_Y]), ...END.rule.map((entry, place) => [X0 + place * STEP, RULE_Y])]);
});

test('the key with the rule drops out of the key that shipped', () => {
  let dropping = 0;
  for (const t of momentsOf(timeline, 'rule')) {
    for (const text of drawnAt(t).texts.filter((item) => item.color === GREEN && item.text.startsWith('('))) {
      assert.ok(text.y >= ARRIVED_Y + 54 - 1e-9 && text.y <= ARRIVED_Y + 72 + 1e-9, `between the two keys (${t})`);
      if (text.y < ARRIVED_Y + 71) dropping += 1;
    }
  }
  assert.ok(dropping > 3, 'the keys are seen dropping');
});

test('the red outlines grow out of the tiles they mark, and a line is drawn across the places of each kind', () => {
  const outlines = (t) => drawnAt(t).strokes.filter((entry) => entry.color === RED && entry.y < 300);
  for (const entry of outlines(timeline.duration)) assert.deepEqual([micro(entry.w), micro(entry.h)], [TILE + 4, 34]);
  let growing = 0;
  for (const t of momentsOf(timeline, 'tie')) for (const entry of outlines(t)) {
    const place = Math.round((entry.x + entry.w / 2 - X0 - TILE / 2) / STEP);
    assert.ok(within(entry.x + entry.w / 2, X0 + place * STEP + TILE / 2, 1e-6) && within(entry.y + entry.h / 2, SHIPPED_Y + 15, 1e-6), `centred on its tile (${t})`);
    assert.equal(END.shipped[place].turn, false, 'only on a request out of its turn');
    if (entry.w < TILE + 3) growing += 1;
  }
  assert.ok(growing > 3, 'the outlines are seen growing');
  const spans = (t) => drawnAt(t).rects.filter((rect) => rect.y === SPAN_Y && rect.h === 2);
  assert.deepEqual(spans(timeline.duration).map((rect) => [rect.color, rect.x, rect.w]), END.kinds.map((entry) => {
    const first = END.rule.findIndex((item) => item.id === entry.rule[0]);
    assert.deepEqual(END.shipped.slice(first, first + entry.rule.length).map((item) => item.kind), entry.rule.map(() => entry.kind), `${entry.kind} has the same places as shipped`);
    return [KIND_COLOR[entry.kind], X0 + first * STEP, (entry.rule.length - 1) * STEP + TILE];
  }));
  assert.ok(momentsOf(timeline, 'kinds').some((t) => spans(t).some((rect) => rect.w > 1 && rect.w < 2 * STEP)), 'a line is seen being drawn across');
});
// ---------------------------------------------------------- further inputs

// After each rest the figure replays two further bursts of requests (alternate-inputs.json): seven requests that a
// gateway numbers r7 to r13, whose ids are compared as text, so that as shipped r11 goes before r8 and r9, and r13
// before r7; then eight requests where the first chat request, x2f, has the largest id of its kind and waits for three
// that came after it. Their traces (alternate-traces.json) are what the Python suite derives from the real functions.
// The tests below hold each to what the lesson's own requests are held to, against what is worked out here apart from
// the model: the orders made with a line of its own for every kind and no heap, the turns counted request by request,
// and the captions and the texts of the figure written from those.
import { createHash } from 'node:crypto';
import { ease, lerp } from '../src/viz/lessonMotion.js';
import { PREFIX, LEFT, GATEWAY, MOST_REQUESTS, LEAST_CHAT, LONGEST_LINE }
  from '../scenarios/priority-queue-ties-by-arrival-order/visuals/requestQueueModel.js';

const ALTERNATES = JSON.parse(fs.readFileSync(at('alternate-inputs.json'), 'utf8'));
const ALTERNATE_TRACES = JSON.parse(fs.readFileSync(at('alternate-traces.json'), 'utf8'));
const replayOf = (input, stored, label) => {
  const built = buildTrace(input);
  const laid = buildTimeline(built);
  return { label, data: input, trace: built, stored, timeline: laid, at: (seconds) => sceneAt(laid, built, input, seconds) };
};
const lessonReplay = replayOf(data, expected, "the lesson's requests");
const FURTHER_LABELS = ['the numbered requests', 'the busier burst'];
const further = () => ALTERNATES.map((input, index) => replayOf(input, ALTERNATE_TRACES[index], FURTHER_LABELS[index]));
const beatIn = (replay, kind) => replay.timeline.beats.find((beat) => beat.kind === kind);
const drawnFor = (replay, seconds) => frame(W, H, replay.at, drawScene, seconds);
const INK_COLOR = '#e9edf6', DIM_COLOR = '#9aa5bd', BG_COLOR = '#0d1119', AMBER_COLOR = '#f0b94b';
const COLOR_OF = { chat: '#5fd4d0', embed: '#b78cff', batch: '#8696b8' };
const TITLE = 'a queue with priorities, and what decides between two requests of one priority';
const KINDS = ['chat', 'embed', 'batch'];
const joined = (words) => (words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`);
const capital = (word) => word[0].toUpperCase() + word.slice(1);
const tileX = (place) => X0 + place * STEP;

// Everything the figure shows of an input, worked out here with no heap: the order of service as a line for every
// kind, emptied one after another (linedUp, above), with the ids of a line sorted as text as shipped and in order of
// arrival with the rule; the turns counted request by request; and the practice, the paid requests of a line first.
const worked = (input) => {
  const { priority, requests, paid } = input;
  const kindOf = Object.fromEntries(requests.map((request) => [request.id, request.kind]));
  const ofKind = (order, kind) => order.filter((id) => kindOf[id] === kind);
  const arrivedIds = requests.map((request) => request.id);
  const shipped = linedUp(requests, (names) => [...names].sort());
  const rule = linedUp(requests);
  const kindsOf = KINDS.map((kind) => ({ kind, priority: priority[kind], arrived: ofKind(arrivedIds, kind), shipped: ofKind(shipped, kind), rule: ofKind(rule, kind) }));
  let outOfTurn = 0;
  for (const entry of kindsOf) entry.arrived.forEach((id, place) => { outOfTurn += entry.shipped[place] === id ? 0 : 1; });
  return { arrived: requests.map(({ id, kind }) => ({ id, kind })), shipped, rule, kinds: kindsOf, outOfTurn,
    practice: { paid: [...paid].sort(), order: linedUp(requests, paidFirst(paid)) } };
};
const traceHolds = (built, input, label) => assert.deepEqual(built, worked(input), `${label}: the trace is the orders made with a line for every kind`);
// The ids of the requests served in their turn as shipped: the same place among their kind as they came.
const inTurn = (w) => new Set(w.kinds.flatMap((entry) => entry.arrived.filter((id, place) => entry.shipped[place] === id)));
// What the captions claim of an input, held to the orders worked out here.
const claimsHold = (input, label) => {
  const w = worked(input);
  const [chat, embed, batch] = w.kinds;
  const kindOf = Object.fromEntries(w.arrived.map(({ id, kind }) => [id, kind]));
  const kindsAt = (order) => order.map((id) => kindOf[id]);
  const places = KINDS.flatMap((kind) => w.arrived.filter((entry) => entry.kind === kind).map(() => kind));
  // "8 requests in the order in which they arrived: 3 chat, 2 embed and 3 batch": three chat requests at least, whose
  // keys a step writes, and one of each other kind at least.
  assert.ok(chat.arrived.length >= 3 && embed.arrived.length >= 1 && batch.arrived.length >= 1, `${label}: three chat requests, and every kind`);
  // "Chat is served first, and batch last", "The kinds are served in the same order either way": in both orders and in
  // the practice every chat request comes before every embed request, and every embed request before every batch one.
  assert.deepEqual([kindsAt(w.shipped), kindsAt(w.rule), kindsAt(w.practice.order)], [places, places, places], `${label}: chat first and batch last, in every order`);
  // "The heap hands out the smallest key first: (0, b4q), (0, m2c) and (0, w8n)": the first three as shipped are the
  // three chat requests with the smallest ids.
  assert.deepEqual(w.shipped.slice(0, 3), [...chat.arrived].sort().slice(0, 3), `${label}: the three smallest keys`);
  // "so the ids decide: b4q goes before m2c, which came first": the chat request with the smallest id came after another.
  assert.ok(chat.arrived.indexOf(chat.shipped[0]) > 0, `${label}: the ids put a later request first`);
  // "6 of 8 requests are served out of their turn", "Only the order inside a kind has changed": two or more.
  assert.ok(w.outOfTurn >= 2 && w.outOfTurn <= w.arrived.length && inTurn(w).size === w.arrived.length - w.outOfTurn, `${label}: requests out of their turn`);
  // "Chat is served m2c, b4q and w8n", "0 requests are out of their turn now": with the rule every kind is served in the
  // order in which its requests came.
  for (const entry of w.kinds) assert.deepEqual(entry.rule, entry.arrived, `${label}: ${entry.kind}, first come, first served`);
  // "paid requests go first inside their kind": in the practice every kind serves its paid requests first, and each of
  // the two groups in the order in which it came.
  for (const entry of w.kinds) {
    const paid = entry.arrived.filter((id) => input.paid.includes(id));
    assert.deepEqual(w.practice.order.filter((id) => kindOf[id] === entry.kind), [...paid, ...entry.arrived.filter((id) => !paid.includes(id))], `${label}: ${entry.kind} in the practice`);
  }
};
// The eight captions, written here from what is worked out.
const captionsFor = (input) => {
  const w = worked(input);
  const [chat] = w.kinds;
  const arrival = (id) => w.arrived.findIndex((entry) => entry.id === id);
  const grouped = w.kinds.map((entry) => w.practice.order.filter((id) => entry.arrived.includes(id)).join(' ')).join(', ');
  return [
    `${w.arrived.length} requests in the order in which they arrived: ${joined(w.kinds.map((entry) => `${entry.arrived.length} ${entry.kind}`))}. ${capital(chat.kind)} is served first, and ${w.kinds.at(-1).kind} last.`,
    `As shipped, the key of a request is its priority and its id. The heap hands out the smallest key first: ${joined(w.shipped.slice(0, 3).map((id) => `(${chat.priority}, ${id})`))}.`,
    `Inside ${chat.kind} the priorities are equal, so the ids decide: ${chat.shipped[0]} goes before ${chat.arrived[0]}, which came first. ${w.outOfTurn} of ${w.arrived.length} requests are served out of their turn.`,
    `With the rule, the number of the arrival stands between the priority and the id: ${joined(chat.arrived.map((id) => `(${chat.priority}, ${arrival(id)}, ${id})`))}.`,
    `Now a tie is decided by who came first, and the id is never reached. ${capital(chat.kind)} is served ${joined(chat.rule)}.`,
    `The kinds are served in the same order either way: ${joined(w.kinds.map((entry) => entry.kind))}. Only the order inside a kind has changed.`,
    `0 requests are out of their turn now, where ${w.outOfTurn} were.`,
    `Practice variation: paid requests go first inside their kind. With ${joined(w.practice.paid)} on the paid plan, the order is ${grouped}.`,
  ];
};
const keyAsShipped = (input, place) => `(${input.priority[input.requests[place].kind]}, ${input.requests[place].id})`;
const keyWithRule = (input, place) => `(${input.priority[input.requests[place].kind]}, ${place}, ${input.requests[place].id})`;
const shippedLine = (w) => `as shipped, ${w.outOfTurn} of ${w.arrived.length} requests are served out of their turn: ${w.kinds[0].kind} came ${w.kinds[0].arrived.join(' ')}, and is served ${w.kinds[0].shipped.join(' ')}`;
const KINDS_LINE = 'either way the kinds are served in the order chat, embed, batch';
const ruleLine = (w) => `with the rule, 0 requests are out of their turn: ${w.kinds.map((entry) => `${entry.kind} ${entry.rule.join(' ')}`).join(', ')}`;
const practiceLine = (w) => `practice: with ${w.practice.paid.join(' and ')} on the paid plan, the order is ${w.practice.order.join(' ')}`;
const KEY_TEXTS = [['chat', LEFT + 30, 402, DIM_COLOR], ['embed', LEFT + 130, 402, DIM_COLOR], ['batch', LEFT + 230, 402, DIM_COLOR], ['served out of its turn inside its kind', LEFT + 332, 402, DIM_COLOR]];
// Every text of the finished picture, written here from what is worked out: what it says, where it stands, its colour.
const finishedTextsFor = (input) => {
  const w = worked(input);
  const out = [[TITLE, LEFT, 30, INK_COLOR], ['arrived', LEFT, ARRIVED_Y + 20, INK_COLOR], ['key as shipped', LEFT, ARRIVED_Y + 54, AMBER_COLOR], ['key with the rule', LEFT, ARRIVED_Y + 72, GREEN]];
  input.requests.forEach((request, place) => out.push([request.id, tileX(place) + TILE / 2, ARRIVED_Y + 20, INK_COLOR], [request.kind, tileX(place) + TILE / 2, ARRIVED_Y + 36, COLOR_OF[request.kind]],
    [keyAsShipped(input, place), tileX(place) + TILE / 2, ARRIVED_Y + 54, AMBER_COLOR], [keyWithRule(input, place), tileX(place) + TILE / 2, ARRIVED_Y + 72, GREEN]));
  out.push(['as shipped', LEFT, SHIPPED_Y + 20, AMBER_COLOR], ...w.shipped.map((id, place) => [id, tileX(place) + TILE / 2, SHIPPED_Y + 20, INK_COLOR]));
  out.push(['with the rule', LEFT, RULE_Y + 20, GREEN], ...w.rule.map((id, place) => [id, tileX(place) + TILE / 2, RULE_Y + 20, INK_COLOR]));
  out.push([shippedLine(w), LEFT, 306, RED], [KINDS_LINE, LEFT, 324, INK_COLOR], [ruleLine(w), LEFT, 342, GREEN], [practiceLine(w), LEFT, 360, AMBER_COLOR], ...KEY_TEXTS);
  return out;
};
// Where a request the heap hands out stands on its way from where it arrived to its turn, as far as it has come.
const flightOf = (input, id, place, top, fly) => {
  const arrival = input.requests.findIndex((request) => request.id === id);
  return [lerp(tileX(arrival), tileX(place), ease(fly)), lerp(ARRIVED_Y, top, ease(fly))];
};
// Every text of a moment, from its scene, in the order it is drawn: what it says, where, its colour and how solid.
const textsAt = (now, input) => {
  const w = worked(input);
  const out = [];
  const say = (alpha, text, x, y, color) => { if (alpha > 0) out.push([text, x, y, color, alpha]); };
  say(1, TITLE, LEFT, 30, INK_COLOR);
  say(now.arrived[0].shown, 'arrived', LEFT, ARRIVED_Y + 20, INK_COLOR);
  say(now.arrived[0].keyed, 'key as shipped', LEFT, ARRIVED_Y + 54, AMBER_COLOR);
  say(now.arrived[0].ruled, 'key with the rule', LEFT, ARRIVED_Y + 72, GREEN);
  input.requests.forEach((request, place) => {
    const entry = now.arrived[place];
    const x = tileX(place) + JOIN * (1 - ease(now.arrive[place])) + TILE / 2;
    say(entry.shown, request.id, x, ARRIVED_Y + 20, INK_COLOR);
    say(entry.shown, request.kind, x, ARRIVED_Y + 36, COLOR_OF[request.kind]);
    say(entry.keyed, keyAsShipped(input, place), x, ARRIVED_Y + 54, AMBER_COLOR);
    say(entry.ruled, keyWithRule(input, place), x, ARRIVED_Y + 54 + 18 * ease(entry.ruled), GREEN);
  });
  say(now.shipped[0].shown, 'as shipped', LEFT, SHIPPED_Y + 20, AMBER_COLOR);
  w.shipped.forEach((id, place) => { const [x, y] = flightOf(input, id, place, SHIPPED_Y, now.flights.shipped[place]); say(now.shipped[place].shown, id, x + TILE / 2, y + 20, INK_COLOR); });
  say(now.rule[0].shown, 'with the rule', LEFT, RULE_Y + 20, GREEN);
  w.rule.forEach((id, place) => { const [x, y] = flightOf(input, id, place, RULE_Y, now.flights.rule[place]); say(now.rule[place].shown, id, x + TILE / 2, y + 20, INK_COLOR); });
  say(now.shippedLine, shippedLine(w), LEFT, 306, RED);
  say(now.kindsLine, KINDS_LINE, LEFT, 324, INK_COLOR);
  say(now.ruleLine, ruleLine(w), LEFT, 342, GREEN);
  say(now.practiceLine, practiceLine(w), LEFT, 360, AMBER_COLOR);
  for (const [text, x, y, color] of KEY_TEXTS) say(1, text, x, y, color);
  return out;
};
// Every rectangle of a moment but the background, from its scene, in the order it is drawn: each request as a tile
// with a band in the colour of its kind, where it stands on its way and as solid as it is on show; the line under each
// kind, drawn across from the left as far as it has grown; and the key.
const rectsAt = (now, input) => {
  const w = worked(input);
  const kindOf = Object.fromEntries(input.requests.map((request) => [request.id, request.kind]));
  const out = [];
  const rect = (alpha, x, y, wide, high, color) => { if (alpha > 0) out.push([micro(x), micro(y), micro(wide), high, color, micro(alpha)]); };
  const tileOf = (alpha, x, y, high, kind) => { rect(alpha, x, y, TILE, high, CELL); rect(alpha, x, y, TILE, 4, COLOR_OF[kind]); };
  input.requests.forEach((request, place) => tileOf(now.arrived[place].shown, tileX(place) + JOIN * (1 - ease(now.arrive[place])), ARRIVED_Y, 80, request.kind));
  w.shipped.forEach((id, place) => { const [x, y] = flightOf(input, id, place, SHIPPED_Y, now.flights.shipped[place]); tileOf(now.shipped[place].shown, x, y, 30, kindOf[id]); });
  w.kinds.forEach((entry, index) => {
    const drawn = now.spans[index].drawn;
    if (drawn > 0) rect(1, tileX(w.rule.indexOf(entry.rule[0])), SPAN_Y, ((entry.rule.length - 1) * STEP + TILE) * ease(drawn), 2, COLOR_OF[entry.kind]);
  });
  w.rule.forEach((id, place) => { const [x, y] = flightOf(input, id, place, RULE_Y, now.flights.rule[place]); tileOf(now.rule[place].shown, x, y, 30, kindOf[id]); });
  KINDS.forEach((kind, index) => rect(1, LEFT + index * 100, 396, 22, 4, COLOR_OF[kind]));
  return out;
};
// Every outline of a moment: a red one grown out of the middle of the tile of each request served out of its turn as
// shipped, as far and as solid as the marking has come, and the red one of the key.
const strokesAt = (now, input) => {
  const w = worked(input);
  const out = [];
  if (now.marked > 0) {
    const turns = inTurn(w);
    const grow = ease(now.marked);
    w.shipped.forEach((id, place) => {
      if (!turns.has(id)) out.push([micro(tileX(place) - 2 + (TILE + 4) * (1 - grow) / 2), micro(SHIPPED_Y - 2 + 34 * (1 - grow) / 2), micro((TILE + 4) * grow), micro(34 * grow), RED, micro(now.marked)]);
    });
  }
  out.push([LEFT + 301, 391, 22, 14, RED, 1]);
  return out;
};
const byText = (a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] - b[1] || a[2] - b[2]);
const sameTexts = (drawn, wanted, what) => {
  const got = drawn.map((item) => [item.text, item.x, item.y, item.color, item.alpha]).sort(byText);
  const want = wanted.map((item) => [...item, 1]).sort(byText);
  assert.deepEqual(got.map(([text, , , color, alpha]) => [text, color, alpha]), want.map(([text, , , color, alpha]) => [text, color, alpha]), `${what}: the texts, their colours, how solid`);
  got.forEach(([text, x, y], index) => assert.ok(within(x, want[index][1]) && within(y, want[index][2]), `${what}: "${text}" stands at ${want[index][1]}, ${want[index][2]}`));
};
const fontSize = (font) => Number(/([0-9.]+)px/.exec(font)[1]);
// A text's box as the audits measure it: 0.6 em a character, from 0.78 of its size above the baseline to 0.22 below.
const textBox = (item) => {
  const across = item.text.length * 0.6 * fontSize(item.font);
  const left = item.align === 'center' ? item.x - across / 2 : (item.align === 'right' ? item.x - across : item.x);
  return { text: item.text, x: item.x, y: item.y, align: item.align, left, right: left + across, top: item.y - 0.78 * fontSize(item.font), bottom: item.y + 0.22 * fontSize(item.font) };
};
const clear = (a, b) => a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top;
const onCanvas = (box) => box.left >= 0 && box.right <= W && box.top >= 0 && box.bottom <= H;
// The marks of a frame as boxes: every tile, band and line, and every outline with the width of its line (2 px), but
// the background.
const marksOf = (drawn) => [
  ...drawn.rects.filter((rect) => !(rect.color === BG_COLOR && rect.w === W && rect.h === H) && rect.alpha > 0 && rect.w > 0)
    .map((rect) => ({ what: `a mark at ${rect.x}, ${rect.y}`, left: rect.x, right: rect.x + rect.w, top: rect.y, bottom: rect.y + rect.h })),
  ...drawn.strokes.filter((stroke) => stroke.alpha > 0 && stroke.w > 0).map((stroke) => ({ what: `an outline at ${stroke.x}, ${stroke.y}`,
    left: stroke.x - 1, right: stroke.x + stroke.w + 1, top: stroke.y - 1, bottom: stroke.y + stroke.h + 1 })),
];
// A text written on a tile of its own, or inside the outline around it: centred on it, and from its top to its foot
// within it. A key under a request may reach a little past the sides of its tile.
const ownMark = (box, mark) => box.align === 'center' && within(box.x, (mark.left + mark.right) / 2, 1e-6) && mark.top <= box.top && box.bottom <= mark.bottom;
// At the moments given, every text and every mark keeps on the canvas, every text within the canvas less its margin,
// and no two texts touch, nor a text a mark but one it is written on. That holds where the figure rests, at the end of
// each step. In motion a request the heap hands out carries its id across the texts of the rows it passes, and the key
// with the rule drops out of the key that shipped; so at every moment only the texts that stand where the finished
// picture has them are held apart (settled).
const keepsApart = (replay, what, moments, { settled = false } = {}) => {
  const places = new Set(finishedTextsFor(replay.data).map(([text, x, y]) => `${text}|${micro(x)}|${micro(y)}`));
  for (const moment of moments) {
    const drawn = drawnFor(replay, moment);
    const boxes = drawn.texts.filter((item) => item.alpha > 0).map(textBox);
    const marks = marksOf(drawn);
    for (const box of [...boxes, ...marks]) if (!onCanvas(box)) assert.fail(`${what} at ${moment.toFixed(2)}: ${box.text ?? box.what} on the canvas`);
    for (const box of boxes) if (box.right > W - LEFT + 1e-9) assert.fail(`${what} at ${moment.toFixed(2)}: "${box.text}" ends at ${box.right}, past ${W - LEFT}`);
    const held = settled ? boxes.filter((box) => places.has(`${box.text}|${micro(box.x)}|${micro(box.y)}`)) : boxes;
    held.forEach((one, index) => held.slice(index + 1).forEach((other) => { if (!clear(one, other)) assert.fail(`${what} at ${moment.toFixed(2)}: "${one.text}" and "${other.text}" touch`); }));
    if (settled) continue;
    for (const box of boxes) for (const mark of marks) if (!ownMark(box, mark) && !clear(box, mark)) assert.fail(`${what} at ${moment.toFixed(2)}: "${box.text}" keeps clear of ${mark.what}`);
  }
};
const everyTenth = (replay) => Array.from({ length: Math.floor(replay.timeline.duration * 10) + 1 }, (_, step) => Math.min(step / 10, replay.timeline.duration));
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
// The order of the steps at every sampled moment, as the lesson's own requests are held to it above: the requests come
// in order of arrival, each joining the line from the right; every key waits for every request, and every order for
// every key; a request is served after the one before it, sets off after it, and travels once it is on show; the order
// as shipped is complete before it is judged; and each line waits for the one before it.
const STAGGERED = {
  'the requests on show': (now) => now.arrived.map((entry) => entry.shown), 'the requests joining the line': (now) => now.arrive,
  'the keys as shipped': (now) => now.arrived.map((entry) => entry.keyed), 'the keys with the rule': (now) => now.arrived.map((entry) => entry.ruled),
  'the order as shipped': (now) => now.shipped.map((entry) => entry.shown), 'the flights as shipped': (now) => now.flights.shipped,
  'the order with the rule': (now) => now.rule.map((entry) => entry.shown), 'the flights with the rule': (now) => now.flights.rule,
  'the lines under the kinds': (now) => now.spans.map((span) => span.drawn),
};
const orderHolds = (replay) => {
  const { label, timeline: laid } = replay;
  const apart = new Set();
  for (let t = 0; t <= laid.duration; t += 0.05) {
    const now = replay.at(t);
    const where = `${label} at ${t.toFixed(2)}`;
    for (const [name, valuesOf] of Object.entries(STAGGERED)) {
      const values = valuesOf(now);
      if (values[0] === 1 && values.at(-1) === 0) apart.add(name);
    }
    for (const name of ['shown', 'keyed', 'ruled']) {
      for (let place = 1; place < now.arrived.length; place += 1) assert.ok(now.arrived[place - 1][name] >= now.arrived[place][name], `${name} in order of arrival, ${where}`);
    }
    for (let place = 1; place < now.arrive.length; place += 1) assert.ok(now.arrive[place - 1] >= now.arrive[place], `each request joins after the one before it, ${where}`);
    now.arrived.forEach((entry, place) => assert.ok(now.arrive[place] <= 0 || entry.shown > 0, `a request joins once it is on show, ${where}`));
    for (const [row, flights] of [[now.shipped, now.flights.shipped], [now.rule, now.flights.rule]]) {
      for (let place = 1; place < row.length; place += 1) {
        assert.ok(row[place - 1].shown >= row[place].shown, `a request is served after the one before it, ${where}`);
        assert.ok(flights[place - 1] >= flights[place], `and sets off after it, ${where}`);
      }
      row.forEach((entry, place) => assert.ok(flights[place] <= 0 || entry.shown > 0, `a request travels once it is on show, ${where}`));
    }
    if (now.arrived[0].keyed > 0) assert.ok(now.arrived.every((entry, place) => entry.shown === 1 && now.arrive[place] === 1), `every request is in line before a key, ${where}`);
    if (now.shipped[0].shown > 0) assert.ok(now.arrived.every((entry) => entry.keyed === 1), `every request has its key before the first one is served, ${where}`);
    if (now.marked > 0) assert.ok(now.shipped.every((entry, place) => entry.shown === 1 && now.flights.shipped[place] === 1), `the order as shipped is complete before it is judged, ${where}`);
    if (now.shippedLine > 0) assert.equal(now.marked, 1, where);
    if (now.arrived[0].ruled > 0) assert.equal(now.shippedLine, 1, where);
    if (now.rule[0].shown > 0) assert.ok(now.arrived.every((entry) => entry.ruled === 1), where);
    if (now.spans.some((span) => span.drawn > 0)) assert.ok(now.rule.every((entry, place) => entry.shown === 1 && now.flights.rule[place] === 1), `the lines under the kinds wait for the order with the rule, ${where}`);
    for (let index = 1; index < now.spans.length; index += 1) assert.ok(now.spans[index - 1].drawn >= now.spans[index].drawn, `the lines under the kinds one after another, ${where}`);
    if (now.kindsLine > 0) assert.ok(now.rule.every((entry) => entry.shown === 1), where);
    if (now.ruleLine > 0) assert.ok(now.kindsLine === 1 && now.spans.every((span) => span.drawn === 1), where);
    if (now.practiceLine > 0) assert.equal(now.ruleLine, 1, where);
  }
  // One after another: in each of them the first is complete at a moment when the last has not begun.
  assert.deepEqual(Object.keys(STAGGERED).filter((name) => !apart.has(name)), [], `${label}: one after another`);
  const tie = replay.at(beatIn(replay, 'tie').start + 1.5);
  assert.deepEqual([tie.marked, tie.arrived[0].ruled, tie.rule[0].shown], [1, 0, 0], `${label}: the tie that the ids decide has a step to itself`);
};
// The motion, as the lesson's own figure is held to it above: each request joins the line from the right of its place
// and only moves left; each one the heap hands out travels in a straight line from where it arrived to its turn, only
// forward, and ends there; the key with the rule drops straight down out of the key that shipped; the red outlines
// grow out of the middle of the tiles of exactly the requests out of their turn; and under each kind a line is drawn
// across its places, which are the same in both orders.
const motionHolds = (replay) => {
  const { label, timeline: laid, data: input } = replay;
  const w = worked(input);
  const ids = input.requests.map((request) => request.id);
  const idOn = (drawn, rect) => drawn.texts.find((text) => within(text.x, rect.x + TILE / 2) && within(text.y, rect.y + 20) && ids.includes(text.text));
  let joining = 0;
  const lastX = new Map();
  for (const t of momentsOf(laid, 'intro')) {
    const drawn = drawnFor(replay, t);
    for (const rect of drawn.rects.filter((item) => item.color === CELL && item.h === 80)) {
      const id = idOn(drawn, rect);
      assert.ok(id, `${label}: a request's id is on its tile (${t})`);
      const place = ids.indexOf(id.text);
      assert.ok(rect.x >= tileX(place) - 1e-9 && rect.x <= tileX(place) + JOIN + 1e-9, `${label}: ${id.text} comes in from the right of its place (${t})`);
      assert.ok(rect.x <= (lastX.get(place) ?? Infinity) + 1e-9, `${label}: ${id.text} only moves left (${t})`);
      lastX.set(place, rect.x);
      if (rect.x > tileX(place) + 1) joining += 1;
    }
  }
  assert.deepEqual([...lastX.entries()].sort(([a], [b]) => a - b), ids.map((id, place) => [place, tileX(place)]), `${label}: every request ends in its place in line`);
  assert.ok(joining > 5, `${label}: the requests are seen joining the line`);
  for (const [kind, order, top] of [['keys', w.shipped, SHIPPED_Y], ['ruleServed', w.rule, RULE_Y]]) {
    let flying = 0;
    const progress = new Map();
    for (const t of momentsOf(laid, kind)) {
      const drawn = drawnFor(replay, t);
      for (const rect of drawn.rects.filter((item) => item.color === CELL && item.h === 30)) {
        const id = idOn(drawn, rect);
        assert.ok(id, `${label}: a request's id is on its tile (${kind}, ${t})`);
        if (top === RULE_Y && within(rect.x, tileX(w.shipped.indexOf(id.text))) && within(rect.y, SHIPPED_Y)) continue;     // at rest in the order as shipped
        const [from, to] = [[tileX(ids.indexOf(id.text)), ARRIVED_Y], [tileX(order.indexOf(id.text)), top]];
        const share = (rect.y - from[1]) / (to[1] - from[1]);
        assert.ok(share >= -1e-9 && share <= 1 + 1e-9 && within(rect.x, lerp(from[0], to[0], share), 1e-6), `${label}: ${id.text} keeps to the straight way from its arrival to its turn (${kind}, ${t})`);
        assert.ok(share >= (progress.get(id.text) ?? 0) - 1e-9, `${label}: ${id.text} only goes forward (${kind}, ${t})`);
        progress.set(id.text, share);
        if (share < 1 - 1e-6) flying += 1;
      }
    }
    assert.equal(progress.size, ids.length, `${label}: every request is seen on its way (${kind})`);
    assert.ok([...progress.values()].every((share) => within(share, 1, 1e-9)), `${label}: every request ends at its turn (${kind})`);
    assert.ok(flying > 5, `${label}: the requests are seen travelling to their turns (${kind})`);
  }
  let dropping = 0;
  const lastY = new Map();
  for (const t of momentsOf(laid, 'rule')) {
    for (const text of drawnFor(replay, t).texts.filter((item) => item.color === GREEN && item.text.startsWith('('))) {
      const place = input.requests.findIndex((request, index) => text.text === keyWithRule(input, index));
      assert.ok(place >= 0 && within(text.x, tileX(place) + TILE / 2), `${label}: the key ${text.text} under its request (${t})`);
      assert.ok(text.y >= ARRIVED_Y + 54 - 1e-9 && text.y <= ARRIVED_Y + 72 + 1e-9 && text.y >= (lastY.get(place) ?? -Infinity) - 1e-9, `${label}: ${text.text} drops from the key that shipped to its place, and only down (${t})`);
      lastY.set(place, text.y);
      if (text.y < ARRIVED_Y + 72 - 1) dropping += 1;
    }
  }
  assert.equal(lastY.size, ids.length, `${label}: every key with the rule is seen`);
  assert.ok(dropping > 3, `${label}: the keys are seen dropping`);
  const turns = inTurn(w);
  const out = w.shipped.map((id, place) => (turns.has(id) ? -1 : place)).filter((place) => place >= 0);
  const outlines = (t) => drawnFor(replay, t).strokes.filter((entry) => entry.color === RED && entry.y < 300);
  let growing = 0;
  const lastW = new Map();
  for (const t of momentsOf(laid, 'tie')) {
    for (const entry of outlines(t)) {
      const place = Math.round((entry.x + entry.w / 2 - X0 - TILE / 2) / STEP);
      assert.ok(within(entry.x + entry.w / 2, tileX(place) + TILE / 2, 1e-6) && within(entry.y + entry.h / 2, SHIPPED_Y + 15, 1e-6), `${label}: centred on its tile (${t})`);
      assert.ok(out.includes(place) && entry.w >= (lastW.get(place) ?? 0) - 1e-9, `${label}: grown only around a request out of its turn (${t})`);
      lastW.set(place, entry.w);
      if (entry.w < TILE + 3) growing += 1;
    }
  }
  assert.deepEqual([...lastW.keys()].sort((a, b) => a - b), out, `${label}: every request out of its turn is marked`);
  assert.ok(growing > 3, `${label}: the outlines are seen growing`);
  assert.deepEqual(outlines(laid.duration).map((entry) => [micro(entry.x), micro(entry.y), micro(entry.w), micro(entry.h)]), out.map((place) => [tileX(place) - 2, SHIPPED_Y - 2, TILE + 4, 34]), `${label}: the outlines at the end`);
  const spans = (t) => drawnFor(replay, t).rects.filter((rect) => rect.y === SPAN_Y && rect.h === 2);
  const kindOf = Object.fromEntries(input.requests.map((request) => [request.id, request.kind]));
  assert.deepEqual(spans(laid.duration).map((rect) => [rect.color, rect.x, rect.w]), w.kinds.map((entry) => {
    const first = w.rule.indexOf(entry.rule[0]);
    assert.deepEqual(w.shipped.slice(first, first + entry.rule.length).map((id) => kindOf[id]), entry.rule.map(() => entry.kind), `${label}: ${entry.kind} has the same places as shipped`);
    return [COLOR_OF[entry.kind], tileX(first), (entry.rule.length - 1) * STEP + TILE];
  }), `${label}: a line under each kind, across its places`);
  let before = new Map();
  let drawing = 0;
  for (const t of momentsOf(laid, 'kinds')) {
    const widths = new Map(spans(t).map((rect) => [rect.color, rect.w]));
    for (const [color, wide] of widths) {
      assert.ok(wide >= (before.get(color) ?? 0) - 1e-9, `${label}: a line only grows (${t})`);
      if (wide > 1 && wide < (w.kinds.find((entry) => COLOR_OF[entry.kind] === color).rule.length - 1) * STEP + TILE - 1) drawing += 1;
    }
    before = widths;
  }
  assert.ok(drawing > 3, `${label}: the lines are seen being drawn across`);
};

const PUBLISHED = [
  "8 requests in the order in which they arrived: 3 chat, 2 embed and 3 batch. Chat is served first, and batch last.",
  "As shipped, the key of a request is its priority and its id. The heap hands out the smallest key first: (0, b4q), (0, m2c) and (0, w8n).",
  "Inside chat the priorities are equal, so the ids decide: b4q goes before m2c, which came first. 6 of 8 requests are served out of their turn.",
  "With the rule, the number of the arrival stands between the priority and the id: (0, 1, m2c), (0, 3, b4q) and (0, 5, w8n).",
  "Now a tie is decided by who came first, and the id is never reached. Chat is served m2c, b4q and w8n.",
  "The kinds are served in the same order either way: chat, embed and batch. Only the order inside a kind has changed.",
  "0 requests are out of their turn now, where 6 were.",
  "Practice variation: paid requests go first inside their kind. With p3r and w8n on the paid plan, the order is w8n m2c b4q, t1a e5w, p3r k7f d9x.",
];
const PUBLISHED_TEXTS = [
  ["a queue with priorities, and what decides between two requests of one priority",28,30,"#e9edf6"],
  ["arrived",28,84,"#e9edf6"],
  ["key as shipped",28,118,"#f0b94b"],
  ["key with the rule",28,136,"#62d98a"],
  ["k7f",192,84,"#e9edf6"],
  ["batch",192,100,"#8696b8"],
  ["(2, k7f)",192,118,"#f0b94b"],
  ["(2, 0, k7f)",192,136,"#62d98a"],
  ["m2c",284,84,"#e9edf6"],
  ["chat",284,100,"#5fd4d0"],
  ["(0, m2c)",284,118,"#f0b94b"],
  ["(0, 1, m2c)",284,136,"#62d98a"],
  ["d9x",376,84,"#e9edf6"],
  ["batch",376,100,"#8696b8"],
  ["(2, d9x)",376,118,"#f0b94b"],
  ["(2, 2, d9x)",376,136,"#62d98a"],
  ["b4q",468,84,"#e9edf6"],
  ["chat",468,100,"#5fd4d0"],
  ["(0, b4q)",468,118,"#f0b94b"],
  ["(0, 3, b4q)",468,136,"#62d98a"],
  ["t1a",560,84,"#e9edf6"],
  ["embed",560,100,"#b78cff"],
  ["(1, t1a)",560,118,"#f0b94b"],
  ["(1, 4, t1a)",560,136,"#62d98a"],
  ["w8n",652,84,"#e9edf6"],
  ["chat",652,100,"#5fd4d0"],
  ["(0, w8n)",652,118,"#f0b94b"],
  ["(0, 5, w8n)",652,136,"#62d98a"],
  ["p3r",744,84,"#e9edf6"],
  ["batch",744,100,"#8696b8"],
  ["(2, p3r)",744,118,"#f0b94b"],
  ["(2, 6, p3r)",744,136,"#62d98a"],
  ["e5w",836,84,"#e9edf6"],
  ["embed",836,100,"#b78cff"],
  ["(1, e5w)",836,118,"#f0b94b"],
  ["(1, 7, e5w)",836,136,"#62d98a"],
  ["as shipped",28,198,"#f0b94b"],
  ["b4q",192,198,"#e9edf6"],
  ["m2c",284,198,"#e9edf6"],
  ["w8n",376,198,"#e9edf6"],
  ["e5w",468,198,"#e9edf6"],
  ["t1a",560,198,"#e9edf6"],
  ["d9x",652,198,"#e9edf6"],
  ["k7f",744,198,"#e9edf6"],
  ["p3r",836,198,"#e9edf6"],
  ["with the rule",28,264,"#62d98a"],
  ["m2c",192,264,"#e9edf6"],
  ["b4q",284,264,"#e9edf6"],
  ["w8n",376,264,"#e9edf6"],
  ["t1a",468,264,"#e9edf6"],
  ["e5w",560,264,"#e9edf6"],
  ["k7f",652,264,"#e9edf6"],
  ["d9x",744,264,"#e9edf6"],
  ["p3r",836,264,"#e9edf6"],
  ["as shipped, 6 of 8 requests are served out of their turn: chat came m2c b4q w8n, and is served b4q m2c w8n",28,306,"#e2606c"],
  ["either way the kinds are served in the order chat, embed, batch",28,324,"#e9edf6"],
  ["with the rule, 0 requests are out of their turn: chat m2c b4q w8n, embed t1a e5w, batch k7f d9x p3r",28,342,"#62d98a"],
  ["practice: with p3r and w8n on the paid plan, the order is w8n m2c b4q t1a e5w p3r k7f d9x",28,360,"#f0b94b"],
  ["chat",58,402,"#9aa5bd"],
  ["embed",158,402,"#9aa5bd"],
  ["batch",258,402,"#9aa5bd"],
  ["served out of its turn inside its kind",360,402,"#9aa5bd"],
];
const PUBLISHED_DIGEST = '6e7158fa19990b7c223cace68ae31b499f333764ec242b9d2ad08d0124d59a83';
const FURTHER_CAPTIONS = [
  [
    "7 requests in the order in which they arrived: 3 chat, 2 embed and 2 batch. Chat is served first, and batch last.",
    "As shipped, the key of a request is its priority and its id. The heap hands out the smallest key first: (0, r11), (0, r8) and (0, r9).",
    "Inside chat the priorities are equal, so the ids decide: r11 goes before r8, which came first. 5 of 7 requests are served out of their turn.",
    "With the rule, the number of the arrival stands between the priority and the id: (0, 1, r8), (0, 2, r9) and (0, 4, r11).",
    "Now a tie is decided by who came first, and the id is never reached. Chat is served r8, r9 and r11.",
    "The kinds are served in the same order either way: chat, embed and batch. Only the order inside a kind has changed.",
    "0 requests are out of their turn now, where 5 were.",
    "Practice variation: paid requests go first inside their kind. With r12 on the paid plan, the order is r8 r9 r11, r12 r10, r7 r13.",
  ],
  [
    "8 requests in the order in which they arrived: 4 chat, 2 embed and 2 batch. Chat is served first, and batch last.",
    "As shipped, the key of a request is its priority and its id. The heap hands out the smallest key first: (0, c8a), (0, h1q) and (0, m5d).",
    "Inside chat the priorities are equal, so the ids decide: c8a goes before x2f, which came first. 7 of 8 requests are served out of their turn.",
    "With the rule, the number of the arrival stands between the priority and the id: (0, 0, x2f), (0, 2, c8a), (0, 4, m5d) and (0, 7, h1q).",
    "Now a tie is decided by who came first, and the id is never reached. Chat is served x2f, c8a, m5d and h1q.",
    "The kinds are served in the same order either way: chat, embed and batch. Only the order inside a kind has changed.",
    "0 requests are out of their turn now, where 7 were.",
    "Practice variation: paid requests go first inside their kind. With h1q and m5d on the paid plan, the order is m5d h1q x2f c8a, v4k d7n, q6r j3t.",
  ],
];
test('the further inputs replay what the Python solution traces, worked out again apart from the model', () => {
  assert.equal(ALTERNATES.length, 2);
  for (const replay of [lessonReplay, ...further()]) {
    assert.deepEqual(replay.trace, replay.stored, `${replay.label}: the trace is the Python suite's`);
    traceHolds(replay.trace, replay.data, replay.label);
    const { priority, requests, paid } = replay.data;
    assert.deepEqual([Object.keys(replay.data), priority], [['priority', 'requests', 'paid'], { chat: 0, embed: 1, batch: 2 }], replay.label);
    assert.deepEqual(served(requests, keyShipped(priority)), replay.trace.shipped, `${replay.label}: as shipped, the heap of the port`);
    assert.deepEqual(served(requests, key(priority)), replay.trace.rule, `${replay.label}: with the rule`);
    assert.deepEqual(served(requests, keyWithPlan(priority, paid)), replay.trace.practice.order, `${replay.label}: with the plan`);
    assert.deepEqual(requests.map((request, arrival) => key(priority)(request, arrival)), requests.map((request, arrival) => [priority[request.kind], arrival, request.id]), replay.label);
  }
});

test("the further inputs leave the lesson's own figure exactly as published", () => {
  assert.deepEqual(timeline.beats.map((beat) => beat.caption), PUBLISHED);
  const end = frame(W, H, scene, drawScene, timeline.duration);
  assert.deepEqual(end.texts.map((item) => [item.text, Math.round(item.x * 100) / 100, item.y, item.color]), PUBLISHED_TEXTS);
  assert.equal(digestOf(lessonReplay), PUBLISHED_DIGEST, 'every frame, every 0.1 s, draws what the published model drew');
});

test("each further input is other requests than the lesson's, and its captions' claims hold", () => {
  const replays = [lessonReplay, ...further()];
  const features = ({ data: input, trace: built }) => [input.requests.map((request) => request.id).join(' '), input.requests.map((request) => request.kind).join(' '), built.shipped.join(' '),
    built.rule.join(' '), built.practice.order.join(' '), built.practice.paid.join(' '), built.kinds[0].shipped[0], built.kinds[0].arrived.join(' ')];
  const seen = replays.map(features);
  seen.forEach((one, first) => seen.slice(first + 1).forEach((other, offset) => one.forEach((value, which) => assert.notEqual(value, other[which],
    `${replays[first].label} and ${replays[first + 1 + offset].label} differ in feature ${which}`))));
  assert.deepEqual(replays.map(({ trace: built }) => built.outOfTurn), [6, 5, 7], 'six, five and seven requests out of their turn as shipped');
  for (const replay of replays) claimsHold(replay.data, replay.label);
  // The lesson's eight requests; the numbered seven, where r11 goes before r8 and r9 as text, r13 before r7, and r10
  // and r12 of embed keep their turn; the busier eight, where x2f came first of chat and goes last, and only m5d keeps
  // its turn, and the two paid chat requests go first in the order they came.
  assert.deepEqual(replays.map(({ trace: built }) => [built.arrived.length, built.kinds.map((entry) => `${entry.kind} ${entry.arrived.join(' ')} | ${entry.shipped.join(' ')}`),
    built.shipped.join(' '), built.rule.join(' '), [...inTurn(built)].join(' '), `${built.practice.paid.join(' ')}: ${built.practice.order.join(' ')}`]), [
    [8, ['chat m2c b4q w8n | b4q m2c w8n', 'embed t1a e5w | e5w t1a', 'batch k7f d9x p3r | d9x k7f p3r'], 'b4q m2c w8n e5w t1a d9x k7f p3r', 'm2c b4q w8n t1a e5w k7f d9x p3r', 'w8n p3r', 'p3r w8n: w8n m2c b4q t1a e5w p3r k7f d9x'],
    [7, ['chat r8 r9 r11 | r11 r8 r9', 'embed r10 r12 | r10 r12', 'batch r7 r13 | r13 r7'], 'r11 r8 r9 r10 r12 r13 r7', 'r8 r9 r11 r10 r12 r7 r13', 'r10 r12', 'r12: r8 r9 r11 r12 r10 r7 r13'],
    [8, ['chat x2f c8a m5d h1q | c8a h1q m5d x2f', 'embed v4k d7n | d7n v4k', 'batch q6r j3t | j3t q6r'], 'c8a h1q m5d x2f d7n v4k j3t q6r', 'x2f c8a m5d h1q v4k d7n q6r j3t', 'm5d', 'h1q m5d: m5d h1q x2f c8a v4k d7n q6r j3t'],
  ]);
});

test('each further input states what was found in its captions, at a reading pace, and keeps the published steps and their lengths', () => {
  further().forEach((replay, index) => {
    const captions = replay.timeline.beats.map((beat) => beat.caption);
    assert.deepEqual(captions, FURTHER_CAPTIONS[index], `${replay.label}: the captions, pinned`);
    assert.deepEqual(captions, captionsFor(replay.data), `${replay.label}: the captions, written from what is worked out`);
    for (const beat of replay.timeline.beats) {
      assert.ok(beat.caption.length / beat.duration <= 60, `${replay.label}, ${beat.kind}: ${(beat.caption.length / beat.duration).toFixed(1)} characters a second`);
      assert.ok(!/[\u2014\u2013]/.test(beat.caption), `${replay.label}: no dashes`);
    }
    assert.deepEqual(replay.timeline.beats.map((beat) => [beat.kind, beat.start, beat.duration]), timeline.beats.map((beat) => [beat.kind, beat.start, beat.duration]), `${replay.label}: the published steps`);
    assert.deepEqual([replay.timeline.duration, replay.timeline.markers], [timeline.duration, timeline.markers], replay.label);
  });
  assert.deepEqual(captionsFor(data), PUBLISHED, "the lesson's own captions, written the same way");
});

test('each further input: the requests come in order of arrival, a key waits for every request, and an order for every key', () => {
  for (const replay of further()) orderHolds(replay);
});

test('each further input: each request joins the line from the right, travels straight to its turn, has its key with the rule drop out of the key that shipped, is marked when out of its turn, and every kind gets its line', () => {
  for (const replay of further()) motionHolds(replay);
});

test('each further input: the tiles are the orders of the functions, the keys are their keys, and red marks exactly the requests out of their turn', () => {
  for (const replay of further()) {
    const { label, data: input } = replay;
    const { priority, requests } = input;
    const end = replay.at(replay.timeline.duration);
    assert.deepEqual(end.arrived.map((entry) => [entry.id, entry.kind]), requests.map((request) => [request.id, request.kind]), label);
    assert.deepEqual(end.shipped.map((entry) => entry.id), linedUp(requests, (names) => [...names].sort()), `${label}: as shipped, a kind in the order of its ids`);
    assert.deepEqual(end.rule.map((entry) => entry.id), linedUp(requests), `${label}: with the rule, a kind in the order it came`);
    end.arrived.forEach((entry, arrival) => {
      assert.equal(entry.shippedKey, `(${priority[requests[arrival].kind]}, ${requests[arrival].id})`, label);
      assert.equal(entry.ruleKey, `(${priority[requests[arrival].kind]}, ${arrival}, ${requests[arrival].id})`, label);
    });
    const turns = inTurn(worked(input));
    assert.deepEqual(end.shipped.map((entry) => entry.turn), end.shipped.map((entry) => turns.has(entry.id)), `${label}: in turn or not`);
    const drawn = drawnFor(replay, replay.timeline.duration);
    const red = drawn.strokes.filter((rect) => rect.color === RED && rect.y < 300);
    assert.deepEqual(red.map((rect) => (rect.x + 2 - X0) / STEP), end.shipped.map((entry, place) => (entry.turn ? -1 : place)).filter((place) => place >= 0), `${label}: an outline at the place of every request out of its turn`);
    const row = (y) => drawn.texts.filter((entry) => entry.y === y && entry.x >= X0).map((entry) => entry.text);
    assert.deepEqual(row(SHIPPED_Y + 20), end.shipped.map((entry) => entry.id), label);
    assert.deepEqual(row(RULE_Y + 20), end.rule.map((entry) => entry.id), label);
    assert.deepEqual(row(ARRIVED_Y + 54), requests.map((request) => `(${priority[request.kind]}, ${request.id})`), label);
    assert.deepEqual(row(ARRIVED_Y + 72), requests.map((request, arrival) => `(${priority[request.kind]}, ${arrival}, ${request.id})`), label);
    const texts = drawn.texts.map((entry) => entry.text);
    for (const request of requests) assert.equal(texts.filter((text) => text === request.id).length, 3, `${label}: ${request.id} is on a tile in each of the three rows`);
    assert.deepEqual(KINDS.map((kind) => texts.filter((text) => text === kind).length), KINDS.map((kind) => requests.filter((request) => request.kind === kind).length + 1), `${label}: the kind under every request, and once in the key`);
  }
});

test('each further input: every sampled moment has three rows of a tile for each request, values in range, and steps that only add', () => {
  for (const replay of further()) {
    const count = replay.data.requests.length;
    let before = null;
    for (let t = 0; t <= replay.timeline.duration + 1e-9; t += 0.05) {
      const now = replay.at(t);
      assert.deepEqual([now.arrived.length, now.shipped.length, now.rule.length, now.arrive.length, now.flights.shipped.length, now.flights.rule.length, now.spans.length], [count, count, count, count, count, count, 3], replay.label);
      assert.ok(now.caption.length > 20, replay.label);
      const values = [now.marked, now.shippedLine, now.kindsLine, now.ruleLine, now.practiceLine, ...now.arrived.flatMap((entry) => [entry.shown, entry.keyed, entry.ruled]), ...now.arrive,
        ...now.shipped.map((entry) => entry.shown), ...now.rule.map((entry) => entry.shown), ...now.flights.shipped, ...now.flights.rule, ...now.spans.map((span) => span.drawn)];
      for (const value of values) assert.ok(value >= 0 && value <= 1, `${replay.label} at ${t.toFixed(2)}`);
      if (before) values.forEach((value, index) => assert.ok(value >= before[index], `${replay.label}: nothing is taken back at ${t.toFixed(2)}`));
      before = values;
    }
    assert.ok(replay.at(0).arrived.every((entry) => entry.shown === 0), replay.label);
    const end = replay.at(replay.timeline.duration);
    assert.equal(end.finished, true);
    assert.deepEqual([end.marked, end.shippedLine, end.kindsLine, end.ruleLine, end.practiceLine], [1, 1, 1, 1, 1], replay.label);
    assert.ok([...end.arrived.flatMap((entry) => [entry.shown, entry.keyed, entry.ruled]), ...end.shipped.map((entry) => entry.shown), ...end.rule.map((entry) => entry.shown), ...end.spans.map((span) => span.drawn)].every((value) => value === 1), replay.label);
  }
});

test('each further input: each text is written where its part of the picture stands, as solid as that part', () => {
  for (const replay of further()) {
    for (let t = 0; t <= replay.timeline.duration + 1e-9; t += 0.05) {
      const drawn = drawnFor(replay, t).texts.map((item) => [item.text, micro(item.x), micro(item.y), item.color, micro(item.alpha)]);
      const wanted = textsAt(replay.at(t), replay.data).map(([text, x, y, color, alpha]) => [text, micro(x), micro(y), color, micro(alpha)]);
      assert.deepEqual(drawn, wanted, `${replay.label} at ${t.toFixed(2)}`);
    }
  }
});

test('each further input: every tile, outline and line stands where its part of the picture is, as far grown and as solid, in the colour of its kind', () => {
  for (const replay of further()) {
    for (let t = 0; t <= replay.timeline.duration + 1e-9; t += 0.05) {
      const drawn = drawnFor(replay, t);
      const now = replay.at(t);
      const where = `${replay.label} at ${t.toFixed(2)}`;
      assert.deepEqual(drawn.rects[0], { x: 0, y: 0, w: W, h: H, color: BG_COLOR, alpha: 1 }, `${where}: the background first`);
      assert.deepEqual(drawn.rects.slice(1).map((rect) => [micro(rect.x), micro(rect.y), micro(rect.w), rect.h, rect.color, micro(rect.alpha)]), rectsAt(now, replay.data), `${where}: the tiles and lines`);
      assert.deepEqual(drawn.strokes.map((stroke) => [micro(stroke.x), micro(stroke.y), micro(stroke.w), micro(stroke.h), stroke.color, micro(stroke.alpha)]), strokesAt(now, replay.data), `${where}: the outlines`);
      assert.equal(drawn.paths.length, 0, where);
    }
  }
});

test('each further input ends on the picture its requests give, text by text, and keeps every text and mark on the canvas and apart', () => {
  for (const replay of [lessonReplay, ...further()]) {
    sameTexts(drawnFor(replay, replay.timeline.duration).texts, finishedTextsFor(replay.data), replay.label);
    keepsApart(replay, replay.label, everyTenth(replay), { settled: true });
    keepsApart(replay, replay.label, [...stepEnds(replay), replay.timeline.duration]);
    assert.ok(drawnFor(replay, replay.timeline.duration).texts.every((item) => /^[\x20-\x7e]*$/.test(item.text)), `${replay.label}: plain letters and digits only`);
  }
});

// Inputs at the edges of the limits: the same list, under the same names, as the Python suite's. Each is the lesson's
// requests, the numbered burst or the busier one with changes, a path and a value each (GONE takes the name away), or
// a whole input. Each is drawn (key null), or refused at the first limit it breaks, with the reason below.
const GONE = '@gone@';
const LIMIT_CASES = [
  {"name": "an input with a further field", "base": "lesson", "changes": [[["note"], "staging"]], "key": "fields"},
  {"name": "an input without its paid requests", "base": "lesson", "changes": [[["paid"], "@gone@"]], "key": "fields"},
  {"name": "an input whose requests are named jobs", "base": "lesson", "changes": [[["jobs"], [{"id": "k7f", "kind": "batch"}, {"id": "m2c", "kind": "chat"}, {"id": "d9x", "kind": "batch"}, {"id": "b4q", "kind": "chat"}, {"id": "t1a", "kind": "embed"}, {"id": "w8n", "kind": "chat"}, {"id": "p3r", "kind": "batch"}, {"id": "e5w", "kind": "embed"}]], [["requests"], "@gone@"]], "key": "fields"},
  {"name": "a list for an input", "base": null, "input": [{"chat": 0, "embed": 1, "batch": 2}, [{"id": "k7f", "kind": "batch"}, {"id": "m2c", "kind": "chat"}, {"id": "d9x", "kind": "batch"}, {"id": "b4q", "kind": "chat"}, {"id": "t1a", "kind": "embed"}, {"id": "w8n", "kind": "chat"}, {"id": "p3r", "kind": "batch"}, {"id": "e5w", "kind": "embed"}], ["p3r", "w8n"]], "key": "fields"},
  {"name": "null for an input", "base": null, "input": null, "key": "fields"},
  {"name": "a text for an input", "base": null, "input": "requests.json", "key": "fields"},
  {"name": "an empty object for an input", "base": null, "input": {}, "key": "fields"},
  {"name": "the priorities in another order", "base": "lesson", "changes": [[["priority"], {"embed": 1, "chat": 0, "batch": 2}]], "key": "priority"},
  {"name": "chat after embed", "base": "lesson", "changes": [[["priority"], {"chat": 1, "embed": 0, "batch": 2}]], "key": "priority"},
  {"name": "a fourth kind", "base": "lesson", "changes": [[["priority"], {"chat": 0, "embed": 1, "batch": 2, "audio": 3}]], "key": "priority"},
  {"name": "priorities without batch", "base": "lesson", "changes": [[["priority"], {"chat": 0, "embed": 1}]], "key": "priority"},
  {"name": "a priority of true for embed, which Python counts as 1", "base": "lesson", "changes": [[["priority", "embed"], true]], "key": "priority"},
  {"name": "a priority of 0 as text for chat", "base": "lesson", "changes": [[["priority", "chat"], "0"]], "key": "priority"},
  {"name": "a priority of 2.0000000000000004 for batch", "base": "lesson", "changes": [[["priority", "batch"], 2.0000000000000004]], "key": "priority"},
  {"name": "a priority of null for batch", "base": "lesson", "changes": [[["priority", "batch"], null]], "key": "priority"},
  {"name": "priorities as a list", "base": "lesson", "changes": [[["priority"], [0, 1, 2]]], "key": "priority"},
  {"name": "priorities as null", "base": "lesson", "changes": [[["priority"], null]], "key": "priority"},
  {"name": "priorities as null and requests as null, refused at the priorities first", "base": "lesson", "changes": [[["priority"], null], [["requests"], null]], "key": "priority"},
  {"name": "a priority of 1.0 for embed, which JSON reads as 1", "base": "lesson", "changes": [[["priority", "embed"], 1.0]], "key": null},
  {"name": "a priority of -0.0 for chat, which is 0 in both languages", "base": "lesson", "changes": [[["priority", "chat"], -0.0]], "key": null},
  {"name": "nine requests, one more than a row has room for", "base": "lesson", "changes": [[["requests"], [{"id": "k7f", "kind": "batch"}, {"id": "m2c", "kind": "chat"}, {"id": "d9x", "kind": "batch"}, {"id": "b4q", "kind": "chat"}, {"id": "t1a", "kind": "embed"}, {"id": "w8n", "kind": "chat"}, {"id": "p3r", "kind": "batch"}, {"id": "e5w", "kind": "embed"}, {"id": "z1z", "kind": "batch"}]]], "key": "requests"},
  {"name": "requests as an object", "base": "lesson", "changes": [[["requests"], {"0": {"id": "k7f", "kind": "batch"}}]], "key": "requests"},
  {"name": "requests as null", "base": "lesson", "changes": [[["requests"], null]], "key": "requests"},
  {"name": "requests as a text", "base": "lesson", "changes": [[["requests"], "k7f m2c"]], "key": "requests"},
  {"name": "no requests, so no paid request is among them", "base": "lesson", "changes": [[["requests"], []]], "key": "paid"},
  {"name": "five requests, the fewest there can be", "base": null, "input": {"priority": {"chat": 0, "embed": 1, "batch": 2}, "requests": [{"id": "n4c", "kind": "chat"}, {"id": "e2m", "kind": "embed"}, {"id": "k9c", "kind": "chat"}, {"id": "b1t", "kind": "batch"}, {"id": "c3c", "kind": "chat"}], "paid": ["e2m"]}, "key": null},
  {"name": "eight requests, six of them chat", "base": null, "input": {"priority": {"chat": 0, "embed": 1, "batch": 2}, "requests": [{"id": "s6a", "kind": "chat"}, {"id": "b2b", "kind": "batch"}, {"id": "q5a", "kind": "chat"}, {"id": "e1e", "kind": "embed"}, {"id": "m4a", "kind": "chat"}, {"id": "k3a", "kind": "chat"}, {"id": "g2a", "kind": "chat"}, {"id": "d1a", "kind": "chat"}], "paid": ["d1a"]}, "key": null},
  {"name": "a request without its kind", "base": "lesson", "changes": [[["requests", 2], {"id": "d9x"}]], "key": "request"},
  {"name": "a request with a further field", "base": "lesson", "changes": [[["requests", 2], {"id": "d9x", "kind": "batch", "tokens": 900}]], "key": "request"},
  {"name": "a request as a list", "base": "lesson", "changes": [[["requests", 2], ["d9x", "batch"]]], "key": "request"},
  {"name": "a request as a text", "base": "lesson", "changes": [[["requests", 2], "d9x"]], "key": "request"},
  {"name": "a request as null", "base": "lesson", "changes": [[["requests", 7], null]], "key": "request"},
  {"name": "an id of seven characters, one more than a key keeps clear of the next", "base": "lesson", "changes": [[["requests", 0, "id"], "k7f2a9q"]], "key": "id"},
  {"name": "an id of six characters, the most there can be", "base": "lesson", "changes": [[["requests", 0, "id"], "k7f2a9"]], "key": null},
  {"name": "ids of six characters under neighbouring requests", "base": "lesson", "changes": [[["requests", 2, "id"], "d9xa2b"], [["requests", 3, "id"], "b4qa2b"]], "key": null},
  {"name": "an id of one letter", "base": "lesson", "changes": [[["requests", 0, "id"], "k"]], "key": "id"},
  {"name": "an id that is a word, chat, with no digit in it", "base": "lesson", "changes": [[["requests", 0, "id"], "chat"]], "key": "id"},
  {"name": "an id that begins with a digit", "base": "lesson", "changes": [[["requests", 0, "id"], "7kf"]], "key": "id"},
  {"name": "an id of digits alone", "base": "lesson", "changes": [[["requests", 0, "id"], "707"]], "key": "id"},
  {"name": "an id with a hyphen", "base": "lesson", "changes": [[["requests", 0, "id"], "k-7f"]], "key": "id"},
  {"name": "an id with a newline at its end", "base": "lesson", "changes": [[["requests", 0, "id"], "k7f\n"]], "key": "id"},
  {"name": "an id beyond ASCII", "base": "lesson", "changes": [[["requests", 0, "id"], "k7é"]], "key": "id"},
  {"name": "an id that is a number", "base": "lesson", "changes": [[["requests", 0, "id"], 7]], "key": "id"},
  {"name": "an id of null", "base": "lesson", "changes": [[["requests", 0, "id"], null]], "key": "id"},
  {"name": "an id that is a list of one text", "base": "lesson", "changes": [[["requests", 0, "id"], ["k7f"]]], "key": "id"},
  {"name": "an id of null with a kind of null, refused at the id first", "base": "lesson", "changes": [[["requests", 1], {"id": null, "kind": null}]], "key": "id"},
  {"name": "an id of seven characters under the last request, refused at the id before its key", "base": "lesson", "changes": [[["requests", 7, "id"], "e5wxyzq"]], "key": "id"},
  {"name": "an id in capitals, which sorts before every small letter", "base": "lesson", "changes": [[["requests", 0, "id"], "K7F"]], "key": null},
  {"name": "a chat id in capitals that the ids put first", "base": "lesson", "changes": [[["requests", 5, "id"], "W8N"], [["paid"], ["W8N", "p3r"]]], "key": null},
  {"name": "a kind the gateway has no priority for", "base": "lesson", "changes": [[["requests", 0, "kind"], "audio"]], "key": "kind"},
  {"name": "a kind in capitals", "base": "lesson", "changes": [[["requests", 1, "kind"], "Chat"]], "key": "kind"},
  {"name": "a kind with a space at its end", "base": "lesson", "changes": [[["requests", 1, "kind"], "chat "]], "key": "kind"},
  {"name": "a kind of null", "base": "lesson", "changes": [[["requests", 1, "kind"], null]], "key": "kind"},
  {"name": "a kind that is a priority", "base": "lesson", "changes": [[["requests", 1, "kind"], 0]], "key": "kind"},
  {"name": "a last id of four characters, whose key with the rule would end past the margin", "base": "lesson", "changes": [[["requests", 7, "id"], "e5wq"]], "key": "key"},
  {"name": "a last id of three characters, whose key with the rule ends at 870.65 px", "base": "lesson", "changes": [[["requests", 7, "id"], "z9z"]], "key": null},
  {"name": "seven requests with a last id of six characters", "base": "numbered", "changes": [[["requests", 6, "id"], "r13abc"]], "key": null},
  {"name": "eight requests with ids of four characters", "base": "busier", "changes": [[["requests", 0, "id"], "x2fa"], [["requests", 1, "id"], "q6ra"], [["requests", 2, "id"], "c8aa"], [["requests", 3, "id"], "v4ka"], [["requests", 4, "id"], "m5da"], [["requests", 5, "id"], "j3ta"], [["requests", 6, "id"], "d7na"], [["requests", 7, "id"], "h1qa"], [["paid"], ["h1qa", "m5da"]]], "key": "key"},
  {"name": "an id of four characters given twice, the second under the last request, refused at its key first", "base": "lesson", "changes": [[["requests", 6, "id"], "p3rq"], [["requests", 7, "id"], "p3rq"], [["paid"], ["w8n"]]], "key": "key"},
  {"name": "an id given twice", "base": "lesson", "changes": [[["requests", 2, "id"], "k7f"]], "key": "same id"},
  {"name": "an id given twice, in two kinds", "base": "lesson", "changes": [[["requests", 7, "id"], "m2c"]], "key": "same id"},
  {"name": "an id given twice and a paid id that is no request, refused at the id first", "base": "lesson", "changes": [[["requests", 2, "id"], "k7f"], [["paid"], ["zz9"]]], "key": "same id"},
  {"name": "two ids that differ only in capitals", "base": "lesson", "changes": [[["requests", 0, "id"], "M2C"]], "key": null},
  {"name": "no paid requests", "base": "lesson", "changes": [[["paid"], []]], "key": "paid"},
  {"name": "a paid id that is no request", "base": "lesson", "changes": [[["paid"], ["p3r", "zz9"]]], "key": "paid"},
  {"name": "a paid id given twice", "base": "lesson", "changes": [[["paid"], ["p3r", "p3r"]]], "key": "paid"},
  {"name": "paid requests as a text", "base": "lesson", "changes": [[["paid"], "w8n"]], "key": "paid"},
  {"name": "paid requests as null", "base": "lesson", "changes": [[["paid"], null]], "key": "paid"},
  {"name": "paid requests as an object", "base": "lesson", "changes": [[["paid"], {"w8n": true}]], "key": "paid"},
  {"name": "a paid id that is a number", "base": "lesson", "changes": [[["paid"], ["p3r", 8]]], "key": "paid"},
  {"name": "a paid id in other capitals", "base": "lesson", "changes": [[["paid"], ["p3r", "W8N"]]], "key": "paid"},
  {"name": "paid ids out of order, which the figure sorts", "base": "lesson", "changes": [[["paid"], ["w8n", "p3r"]]], "key": null},
  {"name": "one paid request, already first in its kind", "base": "lesson", "changes": [[["paid"], ["m2c"]]], "key": null},
  {"name": "every request of the numbered burst paid", "base": "numbered", "changes": [[["paid"], ["r7", "r8", "r9", "r10", "r11", "r12", "r13"]]], "key": null},
  {"name": "two chat requests", "base": "lesson", "changes": [[["requests", 5, "kind"], "embed"]], "key": "chat"},
  {"name": "one chat request", "base": "lesson", "changes": [[["requests", 1, "kind"], "embed"], [["requests", 3, "kind"], "batch"]], "key": "chat"},
  {"name": "two chat requests and no embed request, refused at chat first", "base": "lesson", "changes": [[["requests", 5, "kind"], "batch"], [["requests", 4, "kind"], "batch"], [["requests", 7, "kind"], "batch"]], "key": "chat"},
  {"name": "no chat requests", "base": "lesson", "changes": [[["requests", 1, "kind"], "embed"], [["requests", 3, "kind"], "embed"], [["requests", 5, "kind"], "batch"]], "key": "chat"},
  {"name": "no embed requests", "base": "lesson", "changes": [[["requests", 4, "kind"], "chat"], [["requests", 7, "kind"], "batch"]], "key": "kinds"},
  {"name": "no batch requests", "base": "lesson", "changes": [[["requests", 0, "kind"], "embed"], [["requests", 2, "kind"], "chat"], [["requests", 6, "kind"], "embed"]], "key": "kinds"},
  {"name": "no embed requests and the first chat request with the smallest id, refused at the kinds first", "base": "lesson", "changes": [[["requests", 1, "id"], "a1a"], [["requests", 4, "kind"], "batch"], [["requests", 7, "kind"], "batch"]], "key": "kinds"},
  {"name": "one embed request", "base": "lesson", "changes": [[["requests", 7, "kind"], "batch"]], "key": null},
  {"name": "the first chat request with the smallest id", "base": "lesson", "changes": [[["requests", 1, "id"], "a1a"]], "key": "tie"},
  {"name": "chat ids in the order of arrival", "base": "busier", "changes": [[["requests", 0, "id"], "a1f"], [["requests", 2, "id"], "b8a"], [["requests", 4, "id"], "c5d"], [["requests", 7, "id"], "d1q"], [["paid"], ["c5d", "d1q"]]], "key": "tie"},
  {"name": "the numbered burst with r8 numbered r08, which sorts first", "base": "numbered", "changes": [[["requests", 1, "id"], "r08"]], "key": "tie"},
  {"name": "every request paid and the first chat request with the smallest id, refused at the tie first", "base": "lesson", "changes": [[["requests", 1, "id"], "a1a"], [["paid"], ["a1a", "b4q", "d9x", "e5w", "k7f", "p3r", "t1a", "w8n"]]], "key": "tie"},
  {"name": "chat in order but for its first two", "base": "busier", "changes": [[["requests", 0, "id"], "b2f"], [["requests", 2, "id"], "a8a"], [["requests", 4, "id"], "m5d"], [["requests", 7, "id"], "n1q"], [["paid"], ["m5d", "n1q"]]], "key": null},
  {"name": "a line as shipped of 132 characters, the longest there can be", "base": null, "input": {"priority": {"chat": 0, "embed": 1, "batch": 2}, "requests": [{"id": "z0", "kind": "chat"}, {"id": "e1m", "kind": "embed"}, {"id": "y1qq", "kind": "chat"}, {"id": "b2t", "kind": "batch"}, {"id": "x2qq", "kind": "chat"}, {"id": "w3q", "kind": "chat"}, {"id": "v4q", "kind": "chat"}, {"id": "u5q", "kind": "chat"}], "paid": ["z0"]}, "key": null},
  {"name": "a line as shipped of 134 characters, past the margin", "base": null, "input": {"priority": {"chat": 0, "embed": 1, "batch": 2}, "requests": [{"id": "z0", "kind": "chat"}, {"id": "e1m", "kind": "embed"}, {"id": "y1qq", "kind": "chat"}, {"id": "b2t", "kind": "batch"}, {"id": "x2qq", "kind": "chat"}, {"id": "w3qq", "kind": "chat"}, {"id": "v4q", "kind": "chat"}, {"id": "u5q", "kind": "chat"}], "paid": ["z0"]}, "key": "line"},
  {"name": "every request of the lesson paid", "base": "lesson", "changes": [[["paid"], ["b4q", "d9x", "e5w", "k7f", "m2c", "p3r", "t1a", "w8n"]]], "key": "line"},
  {"name": "a line of the practice of 133 characters, the longest there can be", "base": null, "input": {"priority": {"chat": 0, "embed": 1, "batch": 2}, "requests": [{"id": "k7", "kind": "batch"}, {"id": "m2", "kind": "chat"}, {"id": "d9x", "kind": "batch"}, {"id": "b4q", "kind": "chat"}, {"id": "t1a", "kind": "embed"}, {"id": "w8n", "kind": "chat"}, {"id": "p3r", "kind": "batch"}, {"id": "e5w", "kind": "embed"}], "paid": ["b4q", "d9x", "e5w", "k7", "m2", "p3r", "t1a", "w8n"]}, "key": null},
  {"name": "a line of the practice of 134 characters, past the margin", "base": null, "input": {"priority": {"chat": 0, "embed": 1, "batch": 2}, "requests": [{"id": "k7", "kind": "batch"}, {"id": "m2cccc", "kind": "chat"}, {"id": "d9x", "kind": "batch"}, {"id": "b4q", "kind": "chat"}, {"id": "t1a", "kind": "embed"}, {"id": "w8n", "kind": "chat"}, {"id": "p3r", "kind": "batch"}, {"id": "e5w", "kind": "embed"}], "paid": ["b4q", "d9x", "e5w", "m2cccc", "p3r", "t1a", "w8n"]}, "key": "line"},
];
const BASES = { lesson: data, numbered: ALTERNATES[0], busier: ALTERNATES[1] };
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
  "an input with a further field": "the input holds exactly priority, requests and paid",
  "an input without its paid requests": "the input holds exactly priority, requests and paid",
  "an input whose requests are named jobs": "the input holds exactly priority, requests and paid",
  "a list for an input": "the input holds exactly priority, requests and paid",
  "null for an input": "the input holds exactly priority, requests and paid",
  "a text for an input": "the input holds exactly priority, requests and paid",
  "an empty object for an input": "the input holds exactly priority, requests and paid",
  "the priorities in another order": "the priorities are {\"embed\":1,\"chat\":0,\"batch\":2}: exactly chat 0, embed 1 and batch 2, in that order, the priorities of the gateway that the lesson's functions read, which the captions name in the order of service and the figure colours kind by kind",
  "chat after embed": "the priorities are {\"chat\":1,\"embed\":0,\"batch\":2}: exactly chat 0, embed 1 and batch 2, in that order, the priorities of the gateway that the lesson's functions read, which the captions name in the order of service and the figure colours kind by kind",
  "a fourth kind": "the priorities are {\"chat\":0,\"embed\":1,\"batch\":2,\"audio\":3}: exactly chat 0, embed 1 and batch 2, in that order, the priorities of the gateway that the lesson's functions read, which the captions name in the order of service and the figure colours kind by kind",
  "priorities without batch": "the priorities are {\"chat\":0,\"embed\":1}: exactly chat 0, embed 1 and batch 2, in that order, the priorities of the gateway that the lesson's functions read, which the captions name in the order of service and the figure colours kind by kind",
  "a priority of true for embed, which Python counts as 1": "the priorities are {\"chat\":0,\"embed\":true,\"batch\":2}: exactly chat 0, embed 1 and batch 2, in that order, the priorities of the gateway that the lesson's functions read, which the captions name in the order of service and the figure colours kind by kind",
  "a priority of 0 as text for chat": "the priorities are {\"chat\":\"0\",\"embed\":1,\"batch\":2}: exactly chat 0, embed 1 and batch 2, in that order, the priorities of the gateway that the lesson's functions read, which the captions name in the order of service and the figure colours kind by kind",
  "a priority of 2.0000000000000004 for batch": "the priorities are {\"chat\":0,\"embed\":1,\"batch\":2.0000000000000004}: exactly chat 0, embed 1 and batch 2, in that order, the priorities of the gateway that the lesson's functions read, which the captions name in the order of service and the figure colours kind by kind",
  "a priority of null for batch": "the priorities are {\"chat\":0,\"embed\":1,\"batch\":null}: exactly chat 0, embed 1 and batch 2, in that order, the priorities of the gateway that the lesson's functions read, which the captions name in the order of service and the figure colours kind by kind",
  "priorities as a list": "the priorities are [0,1,2]: exactly chat 0, embed 1 and batch 2, in that order, the priorities of the gateway that the lesson's functions read, which the captions name in the order of service and the figure colours kind by kind",
  "priorities as null": "the priorities are null: exactly chat 0, embed 1 and batch 2, in that order, the priorities of the gateway that the lesson's functions read, which the captions name in the order of service and the figure colours kind by kind",
  "priorities as null and requests as null, refused at the priorities first": "the priorities are null: exactly chat 0, embed 1 and batch 2, in that order, the priorities of the gateway that the lesson's functions read, which the captions name in the order of service and the figure colours kind by kind",
  "nine requests, one more than a row has room for": "there are 9 requests: a list of at most 8, as a row has room for 8 tiles: the eighth runs from 794 to 878 px, and a ninth would run from 886 past the edge of the canvas at 900",
  "requests as an object": "the requests are {\"0\":{\"id\":\"k7f\",\"kind\":\"batch\"}}: a list of at most 8, as a row has room for 8 tiles: the eighth runs from 794 to 878 px, and a ninth would run from 886 past the edge of the canvas at 900",
  "requests as null": "the requests are null: a list of at most 8, as a row has room for 8 tiles: the eighth runs from 794 to 878 px, and a ninth would run from 886 past the edge of the canvas at 900",
  "requests as a text": "the requests are \"k7f m2c\": a list of at most 8, as a row has room for 8 tiles: the eighth runs from 794 to 878 px, and a ninth would run from 886 past the edge of the canvas at 900",
  "no requests, so no paid request is among them": "the paid requests are [\"p3r\",\"w8n\"]: a list of the ids of one or more of the requests, none given twice, as the last step names them and serves them first inside their kind",
  "a request without its kind": "request 3 is {\"id\":\"d9x\"}: exactly an id and a kind",
  "a request with a further field": "request 3 is {\"id\":\"d9x\",\"kind\":\"batch\",\"tokens\":900}: exactly an id and a kind",
  "a request as a list": "request 3 is [\"d9x\",\"batch\"]: exactly an id and a kind",
  "a request as a text": "request 3 is \"d9x\": exactly an id and a kind",
  "a request as null": "request 8 is null: exactly an id and a kind",
  "an id of seven characters, one more than a key keeps clear of the next": "the id of request 1 is \"k7f2a9q\": 2 to 6 letters and digits that begin with a letter and hold a digit, so that it reads as an id and not as a word or a number, and its key with the rule, at most 14 characters, keeps clear of the key beside it",
  "an id of one letter": "the id of request 1 is \"k\": 2 to 6 letters and digits that begin with a letter and hold a digit, so that it reads as an id and not as a word or a number, and its key with the rule, at most 14 characters, keeps clear of the key beside it",
  "an id that is a word, chat, with no digit in it": "the id of request 1 is \"chat\": 2 to 6 letters and digits that begin with a letter and hold a digit, so that it reads as an id and not as a word or a number, and its key with the rule, at most 14 characters, keeps clear of the key beside it",
  "an id that begins with a digit": "the id of request 1 is \"7kf\": 2 to 6 letters and digits that begin with a letter and hold a digit, so that it reads as an id and not as a word or a number, and its key with the rule, at most 14 characters, keeps clear of the key beside it",
  "an id of digits alone": "the id of request 1 is \"707\": 2 to 6 letters and digits that begin with a letter and hold a digit, so that it reads as an id and not as a word or a number, and its key with the rule, at most 14 characters, keeps clear of the key beside it",
  "an id with a hyphen": "the id of request 1 is \"k-7f\": 2 to 6 letters and digits that begin with a letter and hold a digit, so that it reads as an id and not as a word or a number, and its key with the rule, at most 14 characters, keeps clear of the key beside it",
  "an id with a newline at its end": "the id of request 1 is \"k7f\\n\": 2 to 6 letters and digits that begin with a letter and hold a digit, so that it reads as an id and not as a word or a number, and its key with the rule, at most 14 characters, keeps clear of the key beside it",
  "an id beyond ASCII": "the id of request 1 is \"k7é\": 2 to 6 letters and digits that begin with a letter and hold a digit, so that it reads as an id and not as a word or a number, and its key with the rule, at most 14 characters, keeps clear of the key beside it",
  "an id that is a number": "the id of request 1 is 7: 2 to 6 letters and digits that begin with a letter and hold a digit, so that it reads as an id and not as a word or a number, and its key with the rule, at most 14 characters, keeps clear of the key beside it",
  "an id of null": "the id of request 1 is null: 2 to 6 letters and digits that begin with a letter and hold a digit, so that it reads as an id and not as a word or a number, and its key with the rule, at most 14 characters, keeps clear of the key beside it",
  "an id that is a list of one text": "the id of request 1 is [\"k7f\"]: 2 to 6 letters and digits that begin with a letter and hold a digit, so that it reads as an id and not as a word or a number, and its key with the rule, at most 14 characters, keeps clear of the key beside it",
  "an id of null with a kind of null, refused at the id first": "the id of request 2 is null: 2 to 6 letters and digits that begin with a letter and hold a digit, so that it reads as an id and not as a word or a number, and its key with the rule, at most 14 characters, keeps clear of the key beside it",
  "an id of seven characters under the last request, refused at the id before its key": "the id of request 8 is \"e5wxyzq\": 2 to 6 letters and digits that begin with a letter and hold a digit, so that it reads as an id and not as a word or a number, and its key with the rule, at most 14 characters, keeps clear of the key beside it",
  "a kind the gateway has no priority for": "the kind of request 1 is \"audio\": chat, embed or batch, the kinds of the gateway",
  "a kind in capitals": "the kind of request 2 is \"Chat\": chat, embed or batch, the kinds of the gateway",
  "a kind with a space at its end": "the kind of request 2 is \"chat \": chat, embed or batch, the kinds of the gateway",
  "a kind of null": "the kind of request 2 is null: chat, embed or batch, the kinds of the gateway",
  "a kind that is a priority": "the kind of request 2 is 0: chat, embed or batch, the kinds of the gateway",
  "a last id of four characters, whose key with the rule would end past the margin": "the key with the rule under request 8, (1, 7, e5wq), would end at 873.8 px: within 872, the canvas less its margin, as it is written centred under its request",
  "eight requests with ids of four characters": "the key with the rule under request 8, (0, 7, h1qa), would end at 873.8 px: within 872, the canvas less its margin, as it is written centred under its request",
  "an id of four characters given twice, the second under the last request, refused at its key first": "the key with the rule under request 8, (1, 7, p3rq), would end at 873.8 px: within 872, the canvas less its margin, as it is written centred under its request",
  "an id given twice": "the id k7f is given twice: once, as the figure finds each request by its id",
  "an id given twice, in two kinds": "the id m2c is given twice: once, as the figure finds each request by its id",
  "an id given twice and a paid id that is no request, refused at the id first": "the id k7f is given twice: once, as the figure finds each request by its id",
  "no paid requests": "the paid requests are []: a list of the ids of one or more of the requests, none given twice, as the last step names them and serves them first inside their kind",
  "a paid id that is no request": "the paid requests are [\"p3r\",\"zz9\"]: a list of the ids of one or more of the requests, none given twice, as the last step names them and serves them first inside their kind",
  "a paid id given twice": "the paid requests are [\"p3r\",\"p3r\"]: a list of the ids of one or more of the requests, none given twice, as the last step names them and serves them first inside their kind",
  "paid requests as a text": "the paid requests are \"w8n\": a list of the ids of one or more of the requests, none given twice, as the last step names them and serves them first inside their kind",
  "paid requests as null": "the paid requests are null: a list of the ids of one or more of the requests, none given twice, as the last step names them and serves them first inside their kind",
  "paid requests as an object": "the paid requests are {\"w8n\":true}: a list of the ids of one or more of the requests, none given twice, as the last step names them and serves them first inside their kind",
  "a paid id that is a number": "the paid requests are [\"p3r\",8]: a list of the ids of one or more of the requests, none given twice, as the last step names them and serves them first inside their kind",
  "a paid id in other capitals": "the paid requests are [\"p3r\",\"W8N\"]: a list of the ids of one or more of the requests, none given twice, as the last step names them and serves them first inside their kind",
  "two chat requests": "there are 2 chat requests: 3 at least, as a step writes the first three keys the heap hands out as shipped with the priority of chat",
  "one chat request": "there is 1 chat request: 3 at least, as a step writes the first three keys the heap hands out as shipped with the priority of chat",
  "two chat requests and no embed request, refused at chat first": "there are 2 chat requests: 3 at least, as a step writes the first three keys the heap hands out as shipped with the priority of chat",
  "no chat requests": "there are 0 chat requests: 3 at least, as a step writes the first three keys the heap hands out as shipped with the priority of chat",
  "no embed requests": "there are no embed requests: one at least, as every kind has its places in both orders, a line drawn under them, and its requests in the practice",
  "no batch requests": "there are no batch requests: one at least, as every kind has its places in both orders, a line drawn under them, and its requests in the practice",
  "no embed requests and the first chat request with the smallest id, refused at the kinds first": "there are no embed requests: one at least, as every kind has its places in both orders, a line drawn under them, and its requests in the practice",
  "the first chat request with the smallest id": "as shipped the first chat request served, a1a, is the first that came: another, as a step says that the ids decide and put a request before the one that came first",
  "chat ids in the order of arrival": "as shipped the first chat request served, a1f, is the first that came: another, as a step says that the ids decide and put a request before the one that came first",
  "the numbered burst with r8 numbered r08, which sorts first": "as shipped the first chat request served, r08, is the first that came: another, as a step says that the ids decide and put a request before the one that came first",
  "every request paid and the first chat request with the smallest id, refused at the tie first": "as shipped the first chat request served, a1a, is the first that came: another, as a step says that the ids decide and put a request before the one that came first",
  "a line as shipped of 134 characters, past the margin": "the line as shipped has 134 characters: at most 133, which written from 28 px end at 865.9, within the canvas less its margin, 872",
  "every request of the lesson paid": "the line of the practice has 137 characters: at most 133, which written from 28 px end at 865.9, within the canvas less its margin, 872",
  "a line of the practice of 134 characters, past the margin": "the line of the practice has 134 characters: at most 133, which written from 28 px end at 865.9, within the canvas less its margin, 872",
};
const KEYS = [
  ['fields', /^the input holds exactly /],
  ['priority', /^the priorities are /],
  ['requests', /^(there are \d+ requests?|the requests are .*): a list of at most 8, /],
  ['request', /^request \d+ is /],
  ['id', /^the id of request \d+ is /],
  ['kind', /^the kind of request \d+ is /],
  ['key', /^the key with the rule under request \d+, \(\d, \d, [A-Za-z0-9]+\), would end at [0-9.]+ px: /],
  ['same id', /^the id [A-Za-z0-9]+ is given twice: /],
  ['paid', /^the paid requests are /],
  ['chat', /^there (is|are) \d+ chat requests?: /],
  ['kinds', /^there are no (embed|batch) requests: /],
  ['tie', /^as shipped the first chat request served, [A-Za-z0-9]+, is the first that came: /],
  ['line', /^the line (as shipped|of the practice) has \d+ characters: /],
];
const keyOf = (message) => {
  const found = KEYS.filter(([, pattern]) => pattern.test(message));
  assert.equal(found.length, 1, `one limit names: ${message}`);
  return found[0][0];
};

test('the further inputs are drawn only within the limits: each input at an edge is drawn, or refused with its reason', () => {
  assert.equal(PREFIX, 'these requests cannot be drawn truthfully: ');
  assert.deepEqual([LIMIT_CASES.length, new Set(LIMIT_CASES.map(({ name }) => name)).size], [92, 92]);
  const refused = {};
  const drawn = [];
  for (const entry of LIMIT_CASES) {
    const { name } = entry;
    const input = inputOf(entry);
    let built;
    try { built = buildTrace(input); } catch (error) {
      assert.ok(error instanceof RangeError && error.message.startsWith(PREFIX), `${name}: ${error.message}`);
      refused[name] = error.message.slice(PREFIX.length);
      assert.equal(keyOf(refused[name]), entry.key, `${name}: refused at ${entry.key}`);
      continue;
    }
    assert.equal(entry.key, null, `${name} is drawn`);
    drawn.push(name);
    // Requests drawn at an edge are traced as they are worked out here, their captions' claims hold and say what those
    // come to, they finish on the texts that gives, and they keep every text and mark on the canvas and apart.
    traceHolds(built, input, name);
    claimsHold(input, name);
    const replay = replayOf(input, null, name);
    assert.deepEqual(replay.timeline.beats.map((beat) => beat.caption), captionsFor(input), `${name}: the captions say what the requests come to`);
    sameTexts(drawnFor(replay, replay.timeline.duration).texts, finishedTextsFor(input), name);
    keepsApart(replay, name, [...stepEnds(replay), replay.timeline.duration]);
  }
  assert.deepEqual(refused, REFUSALS);
  assert.equal(drawn.length, 18, 'Eighteen inputs at an edge are drawn');
  assert.deepEqual(new Set(Object.values(refused).map(keyOf)), new Set(KEYS.map(([key]) => key)), 'every limit refuses an input first');
  // A row has room for 8 tiles: the eighth runs from 794 to 878 px, and a ninth would run from 886 past the canvas at
  // 900. A key with the rule has 8 characters and the id: one of 14, 88.2 px at 0.6 em of 10.5 px, keeps clear of the
  // key beside it, 92 px along, and one of 15 would not. A line of 133 characters written from 28 px ends at 865.9,
  // within 872, and one of 134 at 872.2. The steps write the first three keys as shipped with the priority of chat.
  assert.ok(X0 + (MOST_REQUESTS - 1) * STEP === 794 && X0 + (MOST_REQUESTS - 1) * STEP + TILE === 878 && X0 + MOST_REQUESTS * STEP === 886 && X0 + MOST_REQUESTS * STEP + TILE > W);
  assert.ok(14 * 0.6 * 10.5 < STEP && 15 * 0.6 * 10.5 > STEP);
  // Under the last of eight requests a key with the rule is centred at 836 px: one of 11 characters, an id of three,
  // ends at 870.65, and one of 12 at 873.8, past the margin.
  assert.ok(X0 + 7 * STEP + TILE / 2 === 836 && 836 + 11 * 0.6 * 10.5 / 2 <= W - LEFT && 836 + 12 * 0.6 * 10.5 / 2 > W - LEFT);
  assert.ok(28 + LONGEST_LINE * 0.6 * 10.5 <= W - LEFT && 28 + (LONGEST_LINE + 1) * 0.6 * 10.5 > W - LEFT);
  assert.deepEqual([GATEWAY, LEAST_CHAT, LONGEST_LINE], [{ chat: 0, embed: 1, batch: 2 }, 3, 133]);
  for (const name of ['a priority of 1.0 for embed, which JSON reads as 1', 'a priority of -0.0 for chat, which is 0 in both languages', 'five requests, the fewest there can be',
    'eight requests, six of them chat', 'an id of six characters, the most there can be', 'ids of six characters under neighbouring requests',
    'an id in capitals, which sorts before every small letter', 'a chat id in capitals that the ids put first', 'two ids that differ only in capitals',
    'paid ids out of order, which the figure sorts', 'one paid request, already first in its kind', 'every request of the numbered burst paid', 'one embed request',
    'chat in order but for its first two', 'a line as shipped of 132 characters, the longest there can be', 'a line of the practice of 133 characters, the longest there can be',
    'a last id of three characters, whose key with the rule ends at 870.65 px', 'seven requests with a last id of six characters']) {
    assert.ok(drawn.includes(name), name);
  }
});

// Every split of up to nine requests among the three kinds, with ids of every length from one character to seven and
// every number of paid requests from none to one more than there are requests: the model draws exactly those the limits
// allow, worked out here from the counts and the lines they give, and refuses every other. The steps and the picture
// depend on how many requests there are of each kind, how long their ids are and how many are paid, so each such count
// is drawn once, the requests of the kinds taking turns as they come, the ids of chat falling so that the last to come
// is the smallest, and the last to come paid: every caption is read at most at 60 characters a second, and the picture
// keeps every text and mark on the canvas, every text within its margin, and all of them apart.
test('the further inputs: every count the limits allow is drawn at a reading pace and fits the canvas, and every other is refused', () => {
  const idOf = (letter, rank, length) => (length === 1 ? letter : `${letter}${rank}${'q'.repeat(Math.max(0, length - 2))}`);
  const inputFor = (counts, length, paidCount) => {
    const lines = Object.fromEntries([['chat', 'c'], ['embed', 'e'], ['batch', 'b']].map(([kind, letter]) => [kind,
      Array.from({ length: counts[kind] }, (_, rank) => ({ id: idOf(letter, counts[kind] - 1 - rank, length), kind }))]));
    const requests = [];
    while (KINDS.some((kind) => lines[kind].length)) for (const kind of KINDS) if (lines[kind].length) requests.push(lines[kind].shift());
    const ids = requests.map((request) => request.id);
    const paid = paidCount === 0 ? [] : (paidCount <= ids.length ? ids.slice(ids.length - paidCount) : [...ids, 'zz9']);
    return { priority: { chat: 0, embed: 1, batch: 2 }, requests, paid };
  };
  let allowed = 0;
  let fastest = 0;
  let longest = [0, 0];
  for (let count = 0; count <= 9; count += 1) {
    for (let chat = 0; chat <= count; chat += 1) {
      for (let embed = 0; embed <= count - chat; embed += 1) {
        const counts = { chat, embed, batch: count - chat - embed };
        for (let length = 1; length <= 7; length += 1) {
          for (let paidCount = 0; paidCount <= count + 1; paidCount += 1) {
            const input = inputFor(counts, length, paidCount);
            const shaped = count <= 8 && length >= 2 && length <= 6 && paidCount >= 1 && paidCount <= count && chat >= 3 && embed >= 1 && counts.batch >= 1;
            const w = shaped ? worked(input) : null;
            const keysFit = shaped && input.requests.every((request, place) => tileX(place) + TILE / 2 + keyWithRule(input, place).length * 0.6 * 10.5 / 2 <= W - LEFT);
            const allow = keysFit && shippedLine(w).length <= 133 && practiceLine(w).length <= 133;
            const what = `${chat} chat, ${embed} embed and ${counts.batch} batch, ids of ${length}, ${paidCount} paid`;
            if (!allow) {
              assert.throws(() => buildTrace(input), (error) => error instanceof RangeError && error.message.startsWith(PREFIX), `${what}: refused`);
              continue;
            }
            allowed += 1;
            const replay = replayOf(input, null, what);
            traceHolds(replay.trace, input, what);
            assert.deepEqual(replay.timeline.beats.map((beat) => beat.caption), captionsFor(input), what);
            for (const beat of replay.timeline.beats) fastest = Math.max(fastest, beat.caption.length / beat.duration);
            longest = [Math.max(longest[0], shippedLine(w).length), Math.max(longest[1], practiceLine(w).length)];
            keepsApart(replay, what, [...stepEnds(replay), replay.timeline.duration]);
          }
        }
      }
    }
  }
  assert.equal(allowed, 406, 'four hundred and six counts are allowed');
  assert.deepEqual(longest, [132, 133], 'the longest lines, as shipped and of the practice, reach their limits');
  assert.ok(fastest <= 60, `the fastest caption is read at ${fastest.toFixed(2)} characters a second`);
});
