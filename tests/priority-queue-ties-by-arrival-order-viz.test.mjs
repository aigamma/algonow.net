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
