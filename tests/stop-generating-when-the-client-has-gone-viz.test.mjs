// The lesson animation must replay the real functions: its trace is compared
// with the fixture the Python suite derives from solution.py and the practice
// files, its timeline must be a reading pace, and its scenes must stay
// consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, connected, asShipped, byTheRule, unread, sharedFirst, sharedAll, listed, several, followed, X_NOTE, ROWS, SLOT, CALL, W, H }
  from '../scenarios/stop-generating-when-the-client-has-gone/visuals/goneClientModel.js';

const at = (relative) => new URL(`../scenarios/stop-generating-when-the-client-has-gone/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(at('requests.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(at('expected-trace.json'), 'utf8'));
const output = fs.readFileSync(at('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(at('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const endOf = (kind) => beatOf(kind).start + beatOf(kind).duration - 0.01;
const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', TRACK = '#33405c', GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const fine = (value) => Math.round(value * 1000) / 1000;
const ROWS_OF = expected.requests;
function seeded(seed) {
  let state = seed;
  return () => { state = (state * 1103515245 + 12345) % 2147483648; return (Math.floor(state / 65536) % 10000 + 0.5) / 10000; };
}
// A context that writes down what is drawn: texts and filled boxes.
function recorder() {
  const calls = new Set();
  const written = [], rects = [];
  const state = { globalAlpha: 1 };
  const ctx = new Proxy({}, {
    get: (target, name) => (name === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(name));
      if (name === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle, alpha: state.globalAlpha, align: state.textAlign });
      if (name === 'fillRect' && state.fillStyle !== BG) rects.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.fillStyle });
      return undefined;
    }),
    set: (target, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written, rects };
}
const drawn = (seconds, of = scene) => { const out = recorder(); drawScene(out.ctx, of(seconds)); return out; };
// Places in the picture, worked out here. A request stands on a line of its own, 21 units under the one before,
// from 86 on. A token is 2.2 units wide, from 120 on. The upper bar of a row, 10 units over the line, is what
// shipped, and the lower one, 3 units over the line, is the rule. In the bars of the one slot a token is 0.7
// units wide, from 28 on.
const rowY = (place) => 86 + 21 * place;
const tokenX = (tokens) => fine(120 + 2.2 * tokens);
const inRows = (rect) => rect.y < 260 && rect.x >= 119;
const upper = (picture, color) => picture.rects.filter((rect) => inRows(rect) && rect.h === 5 && rect.color === color && (rect.y - 76) % 21 === 0).map((rect) => [fine(rect.x), rect.y, fine(rect.w)]);
const lower = (picture, color) => picture.rects.filter((rect) => inRows(rect) && rect.h === 5 && rect.color === color && (rect.y - 83) % 21 === 0).map((rect) => [fine(rect.x), rect.y, fine(rect.w)]);
const tracks = (picture) => picture.rects.filter((rect) => inRows(rect) && rect.color === TRACK).map((rect) => [rect.x, rect.y, fine(rect.w), rect.h]);
const marks = (picture) => picture.rects.filter((rect) => inRows(rect) && rect.color === INK && rect.h === 16).map((rect) => [fine(rect.x), rect.y, rect.w]);
const ticks = (picture) => picture.rects.filter((rect) => inRows(rect) && rect.color === INK && rect.h === 4).map((rect) => [fine(rect.x), rect.y, rect.w]);
const column = (picture, x) => picture.written.filter((entry) => entry.x === x && entry.y >= 86 && entry.y < 260).map((entry) => [entry.text, entry.y, entry.color]);
const heads = (picture) => picture.written.filter((entry) => entry.y === 66).map((entry) => [entry.text, entry.x, entry.color]);
const slotBars = (picture, y) => picture.rects.filter((rect) => rect.y === y && rect.h === 8).map((rect) => [fine(rect.x), fine(rect.w), rect.color]);
const slotNotes = (picture) => picture.written.filter((entry) => entry.y > 260 && entry.y < 320).map((entry) => [entry.text, entry.x, entry.y, entry.color]);
const callParts = (picture) => picture.rects.filter((rect) => rect.y > 330 && rect.y < 360).map((rect) => [fine(rect.x), rect.y, fine(rect.w), rect.h, rect.color]);
const callNotes = (picture) => picture.written.filter((entry) => entry.y === 344).map((entry) => [entry.text, entry.x, entry.color]);
const results = (picture) => picture.written.filter((entry) => entry.y > 376 && entry.y < 430);
const other = (changes) => { const given = { ...data, ...changes }; const traced = buildTrace(given); const line = buildTimeline(traced); return { given, traced, line, words: line.beats.map((beat) => beat.caption).join(' '), of: (seconds) => sceneAt(line, traced, given, seconds) }; };
const LEAVERS = ROWS_OF.map((row, place) => [row, place]).filter(([row]) => row.leaves !== null);

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual([trace.every, trace.requests.map((row) => row.ruled), trace.requests[1].looks, trace.requests[3].looks, trace.made, trace.unread, trace.lastStart, trace.practice.calls.map((call) => [call.first, call.all])],
    [8, [120, 32, 80, 0, 104, 60, 48, 100], [0, 8, 16, 24, 32], [0], { shipped: 1140, ruled: 544 }, { shipped: 605, ruled: 9 }, { shipped: 1040, ruled: 444 }, [[32, 200], [32, 104], [32, 32]]]);
  // The parts of the port, against a version without a loop, on seeded cases: the first look at or after the
  // moment the client leaves ends the answer, if it comes before the answer is done; and a call with several
  // callers ends as a call whose one client leaves when the last of them does.
  const next = seeded(1283);
  const plain = (length, leaves, every) => { if (leaves === null) return length; const look = Math.ceil(leaves / every) * every; return look < length ? look : length; };
  for (let round = 0; round < 400; round += 1) {
    const length = Math.floor(next() * 300), every = 1 + Math.floor(next() * 30), leaves = next() < 0.3 ? null : Math.floor(next() * 350);
    const { made, looks } = byTheRule(length, leaves, every);
    assert.deepEqual([made, asShipped(length), unread(made, leaves) < every, looks.every((look, place) => look === place * every), unread(asShipped(length), leaves)], [plain(length, leaves, every), length, true, true, leaves === null ? 0 : Math.max(0, length - leaves)], `round ${round}`);
    const callers = Array.from({ length: Math.floor(next() * 4) }, () => (next() < 0.2 ? null : Math.floor(next() * 350)));
    const last = callers.length === 0 ? 0 : (callers.includes(null) ? null : Math.max(...callers));
    assert.equal(sharedAll(length, callers, every), callers.length === 0 ? 0 : plain(length, last, every), `callers, round ${round}`);
    if (callers.length) assert.equal(sharedFirst(length, callers, every), plain(length, callers[0], every), `first caller, round ${round}`);
  }
  assert.deepEqual([connected(null, 0), connected(30, 29), connected(30, 30), connected(0, 0), byTheRule(200, 30, 8).made, byTheRule(160, 0, 8), byTheRule(160, 1, 8).made, byTheRule(200, 32, 8).made, byTheRule(100, 97, 8).made, byTheRule(50, 10, 64).made, byTheRule(0, null, 8),
    unread(200, 30), unread(32, 30), unread(20, 30), unread(120, null), sharedAll(200, [30, null], 8), sharedAll(200, [null, 30], 8), sharedAll(200, [30, 100], 8), sharedAll(200, [], 8), sharedFirst(200, [30, null], 8),
    listed([0]), listed([0, 8]), listed([0, 8, 16]), several(1, 'answer', 'answers'), several(8, 'answer', 'answers'), followed(trace).reading.name, followed(trace).waiting.name, followed(trace).longest],
    [true, true, false, false, 32, { made: 0, looks: [0] }, 8, 32, 100, 50, { made: 0, looks: [] }, 170, 2, 0, 0, 200, 200, 104, 0, 32, '0', '0 and 8', '0, 8, and 16', '1 answer', '8 answers', 'r2', 'r4', 240]);
  // Other inputs, on which the words fall another way: no client leaves, a longer and a shorter stretch between
  // two looks, two requests, and another first call of the practice variation.
  const stay = other({ requests: data.requests.map(([name, length]) => [name, length, null]) }), wide = other({ every: 16 }), each = other({ every: 1 });
  const two = other({ requests: [['a', 50, 4], ['b', 20, null]] }), swapped = other({ shared: [[30, 100], [30, null], [30]] });
  const last = (some) => drawn(999, some.of);
  assert.deepEqual([stay.traced.made, stay.traced.unread, followed(stay.traced).reading, stay.words.includes('Here no client leaves.'), stay.words.includes('Here every client stays while it reads, so no look stops an answer.'),
    stay.words.includes('The first look comes before the first token, so an answer that nobody waits for is never started.'), upper(last(stay), RED).length + lower(last(stay), RED).length, marks(last(stay)).length, ticks(last(stay)).length, column(last(stay), 670).length,
    lower(last(stay), GREEN).map((bar) => bar[2]), slotBars(last(stay), 274).map((bar) => bar[1]).join() === slotBars(last(stay), 306).map((bar) => bar[1]).join()],
    [{ shipped: 1140, ruled: 1140 }, { shipped: 0, ruled: 0 }, null, true, true, true, 0, 0, 0, 0, ROWS_OF.map((row) => fine(row.length * 2.2)), true],
    'no client leaves: nothing is red, no mark and no look is drawn, and the slot works the same way both times');
  assert.deepEqual([wide.traced.made, wide.traced.unread, wide.traced.requests.map((row) => row.ruled), wide.words.includes('The rule looks at the connection every 16 tokens. For r2, whose client leaves after 30 tokens, the looks at 0 and 16 find it there. The look at 32 finds it gone,'),
    ticks(last(wide)).map((tick) => tick[0]), results(last(wide))[1].text, each.traced.made, each.traced.unread, each.words.includes('The rule looks at the connection at every token. For r2, whose client leaves after 30 tokens, the first 30 looks find it there. The look at 30 finds it gone,'),
    ticks(last(each)).length, lower(last(each), RED).length, results(last(each))[1].text],
    [{ shipped: 1140, ruled: 552 }, { shipped: 605, ruled: 17 }, [120, 32, 80, 0, 112, 60, 48, 100], true, [tokenX(0) - 1, tokenX(16) - 1, tokenX(32) - 1].map(fine), 'with the rule: 552 tokens made, 17 of them unread, with a look every 16 tokens and one before the first',
      { shipped: 1140, ruled: 535 }, { shipped: 605, ruled: 0 }, true, 31, 0, 'with the rule: 535 tokens made, 0 of them unread, with a look at every token and one before the first'],
    'a look every 16 tokens leaves 17 unread, and a look at every token leaves none and no red under any bar');
  assert.deepEqual([two.traced.made, two.traced.lastStart, two.words.includes("Orbit's server streams 2 answers, one after another on one model slot. A mark shows where a client leaves: 1 of the 2 does."),
    two.words.includes('For a, whose client leaves after 4 tokens, the look at 0 finds it there. The look at 8 finds it gone,'), column(last(two), 28).map((entry) => entry[0]), swapped.words.includes('Here one leaves after 30 tokens and one after 100, and the answer runs to 104.'),
    callParts(last(swapped)).filter((part) => part[4] === INK).map((part) => part[0]), callNotes(last(swapped))[1][0]],
    [{ shipped: 70, ruled: 28 }, { shipped: 50, ruled: 8 }, true, true, ['a: 50', 'b: 20'], true, [fine(300 + 30 * 1.5 - 1), fine(300 + 100 * 1.5 - 1)], 'first caller only: 32; the last: 104'],
    'two requests, and a practice call whose two callers both leave: one of two does, and the call has two marks');
  const waitingFirst = other({ requests: [['w', 100, 0], ['x', 100, 20]] });
  assert.deepEqual([followed(waitingFirst.traced).reading.name, followed(waitingFirst.traced).waiting.name, waitingFirst.words.includes('For x, whose client leaves after 20 tokens, the looks at 0, 8, and 16 find it there. The look at 24 finds it gone,'), waitingFirst.traced.requests.map((row) => row.ruled)],
    ['x', 'w', true, [0, 24]], 'a client that left while it waited comes first: the looks are still shown on the answer of the client that leaves while it reads');
  for (const some of [stay, wide, each, two, swapped, waitingFirst]) {
    assert.ok(!/undefined|null|NaN/.test(some.words), some.words);
    for (let t = 0; t <= some.line.duration; t += 1.7) assert.ok(drawn(t, some.of).written.every((entry) => !/undefined|null|NaN/.test(entry.text)));
  }
  assert.deepEqual([data.every, data.requests.length, data.requests[1], data.shared], [8, 8, ['r2', 200, 30], [[30, null], [30, 100], [30]]], 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['start', 'shipped', 'looks', 'rule', 'first', 'slot', 'practice']);
});

test('captions state the measured results, in the numbers the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ["Orbit's server streams 8 answers, one after another on one model slot. A mark shows where a client leaves: 4 of the 8 do, and one of them left while its request waited.", 'The red part of a bar was made after the client had left: 605 of 1140 tokens.',
    'The rule looks at the connection every 8 tokens. For r2, whose client leaves after 30 tokens, the looks at 0, 8, 16, and 24 find it there. The look at 32 finds it gone, and the answer stops.', '544 tokens in all, 9 of them unread.',
    'r4 left while it waited, so nothing is made for it at all, where what shipped made 160 tokens.', 'As shipped it works through 1140 tokens, and the last request starts after 1040. With the rule the last request starts after 444.',
    'Here one leaves after 30 tokens and one stays, and the answer runs to 200. A look at the first caller only would stop it at 32.']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ['request  answer  client   as shipped      with the rule', 'r2          200  30        200     170      32       2', 'r4          160  0         160     160       0       0', 'r5          240  100       240     140     104       4',
    'r7          180  45        180     135      48       3', 'r8          100  stays     100       0     100       0', 'as shipped: 1140 tokens made, 605 of them unread; the last request starts after 1040', 'the rule: 544 tokens made, 9 of them unread; the last request starts after 444\nOK']) assert.ok(output.includes(printed), printed);
  for (const printed of ['two callers, one leaves after 30 tokens and one stays: 200 tokens', 'two callers, who leave after 30 and after 100 tokens: 104 tokens', 'one caller, who leaves after 30 tokens: 32 tokens']) assert.ok(practiceOutput.includes(printed), printed);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('as shipped every bar grows to the end of its answer, and what lies after the mark is red', () => {
  const start = drawn(endOf('start'));
  assert.deepEqual([column(start, 28), tracks(start), marks(start), heads(start), upper(start, DIM).length + upper(start, RED).length + lower(start, GREEN).length],
    [ROWS_OF.map((row, place) => [`${row.name}: ${row.length}`, rowY(place), DIM]), ROWS_OF.map((row, place) => [120, rowY(place) - 10, fine(row.length * 2.2), 12]), LEAVERS.map(([row, place]) => [fine(tokenX(row.leaves) - 1), rowY(place) - 12, 2]), [['answer', 28, DIM]], 0],
    'eight rows, each with a track as long as its answer, and a mark where a client leaves: after 30, 0, 100, and 45 tokens');
  const some = beatOf('start').start + 0.3 + 0.7;
  assert.deepEqual([scene(some).rows, column(drawn(some), 28).length, tracks(drawn(some)).length], [4, 4, 4], 'the requests come one after another');
  const growing = beatOf('shipped').start + 0.3 + 0.8;
  const fill = scene(growing).shippedFill * 240;
  assert.ok(fill > 90 && fill < 120 && column(drawn(growing), 670).length === 0, 'the bars are growing, and nothing is counted yet');
  assert.deepEqual([upper(drawn(growing), DIM), upper(drawn(growing), RED)],
    [ROWS_OF.map((row, place) => [120, rowY(place) - 10, fine(Math.min(row.length, fill, row.leaves === null ? Infinity : row.leaves) * 2.2)]).filter((bar) => bar[2] > 0),
      LEAVERS.filter(([row]) => Math.min(row.length, fill) > row.leaves).map(([row, place]) => [tokenX(row.leaves), rowY(place) - 10, fine((Math.min(row.length, fill) - row.leaves) * 2.2)])],
    'every bar grows token by token, grey up to the mark and red after it');
  const shipped = drawn(endOf('shipped'));
  assert.deepEqual([upper(shipped, DIM), upper(shipped, RED), column(shipped, 670), heads(shipped), results(shipped).map((entry) => [entry.text, entry.color]), lower(shipped, GREEN).length],
    [ROWS_OF.map((row, place) => [120, rowY(place) - 10, fine((row.leaves === null ? row.length : row.leaves) * 2.2)]).filter((bar) => bar[2] > 0), LEAVERS.map(([row, place]) => [tokenX(row.leaves), rowY(place) - 10, fine((row.length - row.leaves) * 2.2)]),
      LEAVERS.map(([row, place]) => [`${row.shippedUnread} unread`, rowY(place), RED]), [['answer', 28, DIM], ['as shipped', 670, RED]], [['as shipped: 1140 tokens made, 605 of them after the client had left', RED]], 0],
    'four bars are red from the mark to the end of the answer: 170, 160, 140, and 135 tokens that nobody read');
  assert.deepEqual([ROWS, rowY(7) + 6 < 260, tokenX(240) < 670, 28 + 7 * 6.3 * 1.1 < 120, 770 + 13 * 6.3 * 1.1 < W], [{ head: 66, first: 86, row: 21, left: 120, token: 2.2, shipped: 670, ruled: 770 }, true, true, true, true]);
});

test('the rule looks every 8 tokens, and the bar under the first stops at the look that finds the client gone', () => {
  const r2 = ROWS_OF[1];
  for (const [count, wanted] of [[1, 0], [2, 8], [3, 16], [4, 24], [5, 32]]) {
    const moment = beatOf('looks').start + 0.4 + 2.4 * (count - 0.5) / 5;
    const picture = drawn(moment);
    assert.deepEqual([scene(moment).looks, ticks(picture), lower(picture, GREEN), lower(picture, RED), column(picture, 28)[1]],
      [count, r2.looks.slice(0, count).map((look) => [fine(tokenX(look) - 1), rowY(1) + 3, 2]), wanted > 0 ? [[120, rowY(1) - 3, fine(Math.min(wanted, 30) * 2.2)]] : [], wanted > 30 ? [[tokenX(30), rowY(1) - 3, fine(2 * 2.2)]] : [], ['r2: 200', rowY(1), INK]],
      `look ${count}: the bar of r2 has reached ${wanted} tokens, and only the tokens after the mark at 30 are red`);
  }
  const rule = drawn(endOf('rule'));
  assert.deepEqual([lower(rule, GREEN), lower(rule, RED), column(rule, 770), heads(rule).slice(-1), ticks(rule).length, results(rule).length],
    [ROWS_OF.map((row, place) => [120, rowY(place) - 3, fine((row.ruled - row.ruledUnread) * 2.2)]).filter((bar) => bar[2] > 0), LEAVERS.filter(([row]) => row.ruledUnread > 0).map(([row, place]) => [tokenX(row.leaves), rowY(place) - 3, fine(row.ruledUnread * 2.2)]),
      LEAVERS.map(([row, place]) => [`${row.ruledUnread} unread`, rowY(place), GREEN]), [['the rule', 770, GREEN]], 5, 1],
    'with the rule the green bars of r2, r5, and r7 end at the mark, with 2, 4, and 3 red tokens after it, and r4 has no bar at all');
  const part = beatOf('rule').start + 0.3 + 0.4;
  const fill = scene(part).ruleFill * 240;
  assert.ok(fill > 50 && fill < 70 && column(drawn(part), 770).length === 0 && Math.abs(lower(drawn(part), GREEN)[0][2] - fill * 2.2) < 0.002 && lower(drawn(part), GREEN).find((bar) => bar[1] === rowY(1) - 3)[2] === fine(30 * 2.2),
    'the bars of the rule grow like the ones above, and the bar of r2 stays where its last look left it');
  const first = drawn(endOf('first'));
  assert.deepEqual([column(first, 770), column(drawn(beatOf('first').start + 0.3), 770)[1], lower(first, GREEN).some((bar) => bar[1] === rowY(3) - 3), upper(first, RED).find((bar) => bar[1] === rowY(3) - 10)],
    [LEAVERS.map(([row, place]) => [row.leaves === 0 ? 'never started' : `${row.ruledUnread} unread`, rowY(place), GREEN]), ['0 unread', rowY(3), GREEN], false, [120, rowY(3) - 10, fine(160 * 2.2)]],
    'r4 left while it waited: its whole bar as shipped is red, it has no bar with the rule, and its note says that it was never started');
});

test('the one slot shows all answers end to end both ways, and the practice variation one call with two callers', () => {
  const slot = drawn(endOf('slot'));
  const wanted = (startKey, madeKey, lostKey, color) => ROWS_OF.filter((row) => row[madeKey] > 0).flatMap((row) => [[fine(28 + row[startKey] * 0.7), fine(Math.max(0, (row[madeKey] - row[lostKey]) * 0.7 - 1)), color],
    ...(row[lostKey] > 0 ? [[fine(28 + (row[startKey] + row[madeKey] - row[lostKey]) * 0.7), fine(Math.max(1, row[lostKey] * 0.7 - 1)), RED]] : [])]);
  assert.deepEqual([slotBars(slot, 274), slotBars(slot, 306), slotNotes(slot), results(slot).map((entry) => [entry.text, entry.color])[1]],
    [wanted('shippedStart', 'shipped', 'shippedUnread', DIM), wanted('ruledStart', 'ruled', 'ruledUnread', GREEN),
      [['one slot, as shipped: 1140 tokens of work, and the last request starts after 1040', 28, 268, RED], ['one slot, with the rule: 544 tokens of work, and the last request starts after 444', 28, 300, GREEN]],
      ['with the rule: 544 tokens made, 9 of them unread, with a look every 8 tokens and one before the first', GREEN]],
    'as shipped the slot works through eight answers, four of them partly or wholly red; with the rule through seven, and the last begins far to the left of where it began');
  const ends = (bars) => Math.max(...bars.map((bar) => bar[0] + bar[1]));
  assert.ok(Math.abs(ends(slotBars(slot, 274)) - (28 + 1140 * 0.7 - 1)) < 0.01 && Math.abs(ends(slotBars(slot, 306)) - (28 + 544 * 0.7 - 1)) < 0.01 && slotBars(slot, 306).filter((bar) => bar[2] !== RED).length === 7 && 28 + 1140 * 0.7 < W,
    'the upper bar is 1,140 tokens long and the lower one 544');
  const growing = beatOf('slot').start + 0.4 + 0.6;
  assert.ok(scene(growing).slot > 0.3 && scene(growing).slot < 0.5 && Math.abs(ends(slotBars(drawn(growing), 274)) - (28 + 1140 * 0.7 * scene(growing).slot - 1)) < 0.01 && results(drawn(growing)).length === 1 && slotBars(drawn(endOf('first')), 274).length === 0,
    'the two bars of the slot grow together, and the result of the rule comes when they are whole');
  const practice = drawn(endOf('practice'));
  assert.deepEqual([callParts(practice), callNotes(practice), results(practice).map((entry) => [entry.text, entry.color])[2], callParts(drawn(endOf('slot'))).length],
    [[[300, 336, 300, 12, TRACK], [300, 336, 48, 5, RED], [300, 343, 300, 5, AMBER], [fine(300 + 30 * 1.5 - 1), 334, 2, 16, INK]], [['practice: one answer, two callers', 28, AMBER], ['first caller only: 32; the last: 200', 616, AMBER]],
      ['practice: a call with several callers stops when the last has left, at 200, 104, 32 tokens for the three calls of the file', AMBER], 0],
    'one answer of 200 tokens: a look at the first caller only stops it at 32, in red, and the answer of the practice variation runs to the end, since one caller stays');
  const half = beatOf('practice').start + 0.4 + 0.6;
  assert.ok(scene(half).practice > 0.3 && scene(half).practice < 0.5 && Math.abs(callParts(drawn(half))[2][2] - 300 * scene(half).practice) < 0.002 && callNotes(drawn(half)).length === 1 && results(drawn(half)).length === 2, 'the bars of the call grow, and its numbers are written when they are whole');
  assert.deepEqual([SLOT, CALL, 616 + 36 * 6.3 * 1.1 < W, 300 + 200 * 1.5 < 616], [{ shipped: 274, ruled: 306, token: 0.7 }, { y: 344, left: 300, token: 1.5, note: 616 }, true, true]);
});

test('the steps come in order: the requests, what shipped, the looks, the rule, the look before the first token, the slot, and the practice variation', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where = `at ${t.toFixed(2)}`;
    assert.ok([now.rows, now.looks].every((count) => Number.isInteger(count) && count >= 0) && now.rows <= 8 && now.looks <= 5, where);
    if (now.shippedFill > 0) assert.equal(now.rows, 8, where);
    if (now.shippedNotes > 0) assert.equal(now.shippedFill, 1, where);
    if (now.shippedLine > 0) assert.equal(now.shippedNotes, 1, where);
    if (now.looks > 0) assert.equal(now.shippedLine, 1, where);
    if (now.ruleFill > 0) assert.equal(now.looks, 5, where);
    if (now.ruleNotes > 0) assert.equal(now.ruleFill, 1, where);
    if (now.first > 0) assert.equal(now.ruleNotes, 1, where);
    if (now.slot > 0) assert.equal(now.first, 1, where);
    if (now.ruleLine > 0) assert.equal(now.slot, 1, where);
    if (now.practice > 0) assert.equal(now.ruleLine, 1, where);
    if (now.practiceLine > 0) assert.equal(now.practice, 1, where);
  }
  // At every moment the picture agrees with itself: a track and a name for every request that has come, a mark for
  // every client that leaves, no token of the rule before the looks begin, a note only when its bars are whole,
  // and each result with its step.
  for (let t = 0; t <= timeline.duration; t += 0.1) {
    const picture = drawn(t);
    const now = scene(t);
    const where = `at ${t.toFixed(1)}`;
    assert.deepEqual([column(picture, 28).length, tracks(picture).length, marks(picture).length], [now.rows, now.rows, LEAVERS.filter(([, place]) => place < now.rows).length], where);
    assert.deepEqual([column(picture, 670).length, column(picture, 770).length, ticks(picture).length], [now.shippedNotes > 0 ? 4 : 0, now.ruleNotes > 0 ? 4 : 0, now.looks], where);
    if (now.looks === 0) assert.equal(lower(picture, GREEN).length + lower(picture, RED).length, 0, where);
    assert.deepEqual([slotBars(picture, 274).length > 0, slotBars(picture, 306).length > 0, callParts(picture).length > 0], [now.slot > 0, now.slot > 0, now.practice > 0], where);
    assert.equal(results(picture).length, (now.shippedLine > 0 ? 1 : 0) + (now.ruleLine > 0 ? 1 : 0) + (now.practiceLine > 0 ? 1 : 0), where);
    assert.equal(column(picture, 770).filter((entry) => entry[0] === 'never started').length, now.first > 0 ? 1 : 0, where);
  }
});

test('the final scene holds the eight answers both ways, the one slot, the practice call, and the three results, and drawScene runs against a bare 2D context at sampled moments', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  const fields = (now) => [now.rows, now.shippedFill, now.shippedNotes, now.shippedLine, now.looks, now.ruleFill, now.ruleNotes, now.first, now.slot, now.ruleLine, now.practice, now.practiceLine];
  assert.deepEqual(fields(end), [8, 1, 1, 1, 5, 1, 1, 1, 1, 1, 1, 1]);
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    const values = fields(now);
    if (before) values.forEach((value, index) => assert.ok(value >= before[index] - 1e-9, `nothing is taken back at ${t}`));
    assert.ok(now.caption.length > 20);
    before = values;
  }
  const { ctx, calls, written } = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  written.length = 0;
  drawScene(ctx, scene(timeline.duration));
  for (const needs of ['fillRect', 'fillText']) assert.ok(calls.has(needs), needs);
  const said = written.map((entry) => entry.text);
  for (const text of ['a client leaves in the middle of an answer: what does the server go on making?', 'a bar is an answer, token by token: above as shipped, below with the rule; red was made for nobody', 'as shipped: 1140 tokens made, 605 of them after the client had left',
    'with the rule: 544 tokens made, 9 of them unread, with a look every 8 tokens and one before the first', 'practice: a call with several callers stops when the last has left, at 200, 104, 32 tokens for the three calls of the file',
    'tokens that were read', 'tokens made for nobody', 'the rule', 'the client leaves', 'practice']) assert.ok(said.includes(text), text);
  assert.deepEqual(written.filter((entry) => entry.y > 376 && entry.y < 430).map((entry) => [entry.color, entry.x, entry.y]), [[RED, X_NOTE, 386], [GREEN, X_NOTE, 404], [AMBER, X_NOTE, 422]]);
  const last = drawn(timeline.duration);
  assert.deepEqual([last.rects.filter((rect) => rect.y > 430).map((rect) => [rect.x, rect.y, rect.w, rect.h, rect.color]), last.written.filter((entry) => entry.y === 451).map((entry) => [entry.text, entry.x, entry.color])],
    [[[29, 444, 18, 6, DIM], [226, 444, 18, 6, RED], [430, 444, 18, 6, GREEN], [544, 442, 2, 10, INK], [700, 444, 18, 6, AMBER]], [['tokens that were read', 54, DIM], ['tokens made for nobody', 251, DIM], ['the rule', 455, DIM], ['the client leaves', 554, DIM], ['practice', 725, DIM]]], 'the key');
  assert.deepEqual([last.written.filter((entry) => entry.y < 60).map((entry) => [entry.x, entry.y, entry.color]), last.written.every((entry) => entry.alpha === 1), 725 + 8 * 6.3 * 1.1 < W, 554 + 17 * 6.3 * 1.1 < 700, 251 + 22 * 6.3 * 1.1 < 430], [[[28, 30, INK], [28, 50, DIM]], true, true, true, true]);
  const picture = (seconds) => { const out = drawn(seconds); return JSON.stringify([out.written, out.rects]); };
  assert.equal(picture(timeline.duration), picture(timeline.duration + 60), 'the still picture is the frame the animation rests on');
});
