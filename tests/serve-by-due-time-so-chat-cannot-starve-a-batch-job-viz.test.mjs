// The lesson animation must replay the real functions: its trace is compared
// with the fixture the Python suite derives from solution.py and the practice
// files, its port of the functions is held against what Python gives for
// other requests, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, levelOf, dueOf, ownDueOf, served, longest, several, joined, jobOf, kindsSaid, waitsSaid, patienceSaid, byLevel, ownSaid, xOf, yOf, X_NOTE, LANES, TICKS, ROOM, W, H, STEP_MS }
  from '../scenarios/serve-by-due-time-so-chat-cannot-starve-a-batch-job/visuals/dueTimeModel.js';

const from = (relative) => new URL(`../scenarios/serve-by-due-time-so-chat-cannot-starve-a-batch-job/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(from('requests.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(from('expected-trace.json'), 'utf8'));
const python = JSON.parse(fs.readFileSync(from('serving.json'), 'utf8'));
const output = fs.readFileSync(from('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(from('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const endOf = (kind) => beatOf(kind).start + beatOf(kind).duration - 0.01;
const at = (kind, seconds) => beatOf(kind).start + seconds;
const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', TRACK = '#33405c', GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
// A context that writes down what is drawn: texts and filled boxes, and apart from them the boxes that clear the canvas.
function recorder() {
  const calls = new Set();
  const written = [], rects = [], clears = [];
  const state = { globalAlpha: 1 };
  const ctx = new Proxy({}, {
    get: (target, name) => (name === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(name));
      if (name === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle, alpha: state.globalAlpha, align: state.textAlign, font: state.font, base: state.textBaseline });
      if (name === 'fillRect' && args[2] === W && args[3] === H) clears.push([args[0], args[1], state.fillStyle, state.globalAlpha, written.length + rects.length]);
      if (name === 'fillRect' && !(args[2] === W && args[3] === H)) rects.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.fillStyle, alpha: state.globalAlpha });
      return undefined;
    }),
    set: (target, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written, rects, clears };
}
const drawn = (seconds, of = scene) => { const out = recorder(); drawScene(out.ctx, of(seconds)); return out; };
// The lesson, written out here: for each request its id, its kind, the second it comes, its seconds of work, its due time, and the second at which it starts as shipped and with the rule.
const ROWS = [['c1', 'chat', 0, 2, 0, 0, 0], ['b1', 'batch', 1, 4, 9, 18, 12], ['c2', 'chat', 2, 2, 2, 2, 2], ['e1', 'embed', 3, 2, 7, 16, 8], ['c3', 'chat', 4, 2, 4, 4, 4], ['c4', 'chat', 6, 2, 6, 6, 6], ['c5', 'chat', 8, 2, 8, 8, 10], ['c6', 'chat', 10, 2, 10, 10, 16],
  ['c7', 'chat', 12, 2, 12, 12, 18], ['c8', 'chat', 14, 2, 14, 14, 20]];
// Places in the picture, worked out here. A lane is 16 high and the first stands at 84; the heads stand at 72. The id of a request begins at 28, its kind at 56 and its due time at 108. The axis begins at 150 and a second is 28 wide, so second 22 stands at 766; a thin line
// stands every five seconds, from 76 to the end of the last lane. A mark 2 wide and 13 high ends where the request comes. As shipped, a line 2 high runs 2 under the top of the lane while the request waits, and a bar 6 high from the top of the lane while it has the slot;
// with the rule both stand 7 lower, and a mark 2 wide and 6 high begins at the due time. The waits stand at 772 and at 850, on the line 10 under the top of the lane.
const X = (second) => 150 + 28 * second;
const Y = (lane) => 84 + 16 * lane;
const TALL = 168;
const AXIS = [0, 5, 10, 15, 20];
const TITLE = 'as shipped b1 waits 17 s; served by due time it waits 11 s';
const SECOND = 'one slot; a request is due at the second it comes plus the patience of its kind, and the earliest due time goes next';
const OLD_WHY = 'as shipped the longest waits are chat 0 s, embed 13 s and batch 17 s: the kind alone decides who is next';
const NEW_WHY = 'with the rule they are chat 6 s, embed 5 s and batch 11 s: a later request goes first only inside the patience';
const LATER = '8 more requests come later: as shipped b1 then waits 33 s, and with the rule 11 s';
const PRACTICE = 'practice: b1 has a patience of its own of 2 s and c4 has a patience of its own of 20 s';
const PRACTICE_WAITS = 'practice: as shipped b1 waits 11 s and c4 waits 0 s; with the answer b1 waits 3 s and c4 waits 14 s';
const OLD_LINE = 'as shipped: the level of the kind is the key, and a wait has no end while requests of kinds before it keep coming';
const NEW_LINE = 'with the rule: the due time is the key, the second a request comes plus the patience of its kind';
const PRACTICE_LINE = 'practice: a patience on the request counts in place of the patience of its kind';
const textsAt = (picture, y) => picture.written.filter((entry) => entry.y === y).map((entry) => [entry.text, entry.x, entry.color]);
// The texts of the lanes, with the heads, and every box above the key: the lines of the axis, the marks, the lines and the bars, and the hand of a clock.
const table = (picture) => picture.written.filter((entry) => entry.y > 60 && entry.y < 250).map((entry) => [entry.text, entry.x, entry.y, entry.color]);
const boxes = (picture) => picture.rects.filter((rect) => rect.y < 430).map((rect) => [rect.x, rect.y, rect.w, rect.h, rect.color]);
// What the lanes must hold for a state of the scene, in the order in which it is drawn.
const wantedTable = (now) => [['request', 28, 72, DIM], ...((now.dues ?? 0) > 0 ? [['due', 108, 72, GREEN]] : []), ...AXIS.map((second) => [`${second} s`, X(second) + 3, 72, DIM]), ...((now.clockOld ?? 0) > 0 ? [['as shipped', 772, 72, RED]] : []),
  ...((now.clockNew ?? 0) > 0 ? [['rule', 850, 72, GREEN]] : []),
  ...ROWS.slice(0, now.lanes ?? 0).flatMap(([id, kind, came, work, due, old, fresh], lane) => [[id, 28, Y(lane) + 10, INK], [kind, 56, Y(lane) + 10, DIM], ...(lane < (now.dues ?? 0) ? [[String(due), 108, Y(lane) + 10, GREEN]] : []),
    ...((now.clockOld ?? 0) > old ? [[`${old - came} s`, 772, Y(lane) + 10, RED]] : []), ...((now.clockNew ?? 0) > fresh ? [[`${fresh - came} s`, 850, Y(lane) + 10, GREEN]] : [])])];
// The line while a request waits and the bar while it has the slot, as far as a clock has come.
const parts = (clock, came, work, start, top, color) => [...(clock > came && start > came ? [[X(came), top + 2, 28 * (Math.min(start, clock) - came), 2, color]] : []), ...(clock > start ? [[X(start), top, 28 * (Math.min(start + work, clock) - start), 6, color]] : [])];
const wantedBoxes = (now) => [...AXIS.map((second) => [X(second), 76, 1, TALL, TRACK]),
  ...ROWS.slice(0, now.lanes ?? 0).flatMap(([id, kind, came, work, due, old, fresh], lane) => [[X(came) - 2, Y(lane), 2, 13, INK], ...(lane < (now.dues ?? 0) ? [[X(due), Y(lane) + 7, 2, 6, GREEN]] : []), ...parts(now.clockOld ?? 0, came, work, old, Y(lane), RED),
    ...parts(now.clockNew ?? 0, came, work, fresh, Y(lane) + 7, GREEN)]),
  ...((now.clockOld ?? 0) > 0 && now.clockOld < 22 ? [[X(now.clockOld), 76, 1, TALL, RED]] : []), ...((now.clockNew ?? 0) > 0 && now.clockNew < 22 ? [[X(now.clockNew), 76, 1, TALL, GREEN]] : [])];
const results = (picture) => picture.written.filter((entry) => entry.y > 376 && entry.y < 430);
const rounded = (list) => list.map((box) => box.map((value) => (typeof value === 'number' ? Math.round(value * 100) / 100 : value)));
// The two ends of a text at 0.6 em a character and a width of 1.1, as the audit of the figure text measures it.
const wideOf = (entry) => [...entry.text].length * 6.3 * 1.1 * (entry.y === 30 ? 13 / 10.5 : 1);
const rightOf = (entry) => entry.x + wideOf(entry);
// No two texts of one line meet.
const meeting = (picture) => {
  const found = [];
  for (const y of new Set(picture.written.map((entry) => entry.y))) {
    const spans = picture.written.filter((entry) => entry.y === y).map((entry) => [entry.x, rightOf(entry), entry.text]).sort((first, second) => first[0] - second[0]);
    for (let place = 1; place < spans.length; place += 1) if (spans[place][0] < spans[place - 1][1]) found.push([y, spans[place - 1][2], spans[place][2]]);
  }
  return found;
};
const other = (changed) => { const given = { ...data, ...changed }; const traced = buildTrace(given); const line = buildTimeline(traced); return { given, traced, line, words: line.beats.map((beat) => beat.caption).join(' '), of: (seconds) => sceneAt(line, traced, given, seconds) }; };
const named = (name, message) => (error) => error.name === name && (message === undefined || error.message === message);
// The starts that the port gives, as pairs in the order of service, or the name of its error, as the fixture has it.
const tried = (run) => { try { return [...run()]; } catch (error) { return { error: error.name }; } };
const said = (run) => { try { return run(); } catch (error) { return `${error.name}: ${error.message}`; } };
const r = (id, came, kind, work, patience) => (patience === undefined ? { id, at: came, kind, work } : { id, at: came, kind, work, patience });
const byKind = levelOf(data.level), byDue = dueOf(data.patience), byOwn = ownDueOf(data.patience);

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual([trace.requests.map((row) => [row.id, row.kind, row.at, row.work, row.due, row.shipped, row.rule]), trace.kinds, trace.order, trace.longest, trace.end, trace.job, trace.more, trace.practice],
    [ROWS, [{ kind: 'chat', level: 0, patience: 0 }, { kind: 'embed', level: 1, patience: 4 }, { kind: 'batch', level: 2, patience: 8 }],
      { shipped: ['c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7', 'c8', 'e1', 'b1'], rule: ['c1', 'c2', 'c3', 'c4', 'e1', 'c5', 'b1', 'c6', 'c7', 'c8'] }, { shipped: { chat: 0, embed: 13, batch: 17 }, rule: { chat: 6, embed: 5, batch: 11 } }, 22, 'b1',
      { count: 8, shipped: 33, rule: 11 }, [{ id: 'b1', patience: 2, shipped: 11, answer: 3 }, { id: 'c4', patience: 20, shipped: 0, answer: 14 }]]);
  // The lesson once more, by hand. A due time is the second a request comes plus the patience of its kind: 1 and 8 for the batch job, 3 and 4 for the embedding job. As shipped the eight chat requests have the slot from second 0 to second 16, then the embedding job
  // for two seconds and the batch job from second 18. With the rule the slot is free at second 8 and the embedding job is due at 7, before the chat request that has just come; at second 12 the batch job is due at 9, before the chat requests of seconds 10 and 12.
  assert.deepEqual([ROWS.map((row) => row[2] + { chat: 0, embed: 4, batch: 8 }[row[1]]), 8 * 2, 16 + 2, 18 - 1, 16 - 3, 8 + 2 + 2, 12 - 1, 8 - 3, [10, 12, 14].map((came, place) => 12 + 4 + 2 * place - came), 16 * 2 + 2 - 1, 0 + 2 + 2 + 4 + 2 + 2 + 2 + 2 + 2 + 2 + 2],
    [ROWS.map((row) => row[4]), 16, 18, 17, 13, 12, 11, 5, [6, 6, 6], 33, 22]);

  // The port of the functions, against what Python gives: the starts as shipped and with the rule for 29 lists of requests made by hand, with the name of the error where there is one; the starts all four ways for 60 seeded lists; and both versions of the practice
  // variation for 11 lists with a patience on some requests.
  for (const [requests, shipped, rule] of python.by_hand) assert.deepEqual([tried(() => served(requests, byKind)), tried(() => served(requests, byDue))], [shipped, rule], JSON.stringify(requests));
  for (const [requests, shipped, rule, starter, answer] of python.seeded) {
    assert.deepEqual([tried(() => served(requests, byKind)), tried(() => served(requests, byDue)), tried(() => served(requests, dueOf(data.practice.patience))), tried(() => served(requests, ownDueOf(data.practice.patience)))], [shipped, rule, starter, answer], JSON.stringify(requests));
  }
  for (const [requests, starter, answer] of python.own) assert.deepEqual([tried(() => served(requests, byDue)), tried(() => served(requests, byOwn))], [starter, answer], JSON.stringify(requests));
  assert.deepEqual([python.by_hand.length, python.seeded.length, python.own.length, python.seeded.filter((row) => JSON.stringify(row[1]) !== JSON.stringify(row[2])).length], [29, 60, 11, 25]);

  // The same functions, against what they must give, worked out by hand, and what their errors say.
  const long = r('long', 0, 'chat', 9), job = r('job', 0, 'batch', 3);
  assert.deepEqual([[...served(data.requests, byKind)], [...served(data.requests, byDue)], data.requests.map(byDue), data.requests.map(byKind), [7, 8, 9].map((came) => [...served([long, job, r('talk', came, 'chat', 1)], byDue)]), [...served([long, job, r('talk', 8, 'chat', 1)], byKind)],
    [...served([], byDue)], [...served([r('late', 5, 'batch', 1)], byKind)], [...served([r('a', 0, 'chat', 0), r('b', 0, 'batch', 0), r('c', 0, 'chat', 2)], byDue)], [...served([r('a', -3, 'batch', 2), r('b', -1, 'chat', 1)], byDue)],
    [...served([r('a', 0, 'chat', 1), r('b', 4, 'batch', 2), r('c', 5, 'chat', 1), r('d', 9, 'embed', 1)], byDue)], [...served([r('7', 0, 'batch', 2), r('3', 0, 'chat', 1)], byKind)]],
    [ROWS.map((row) => [row[0], row[5]]).sort((one, another) => one[1] - another[1]), ROWS.map((row) => [row[0], row[6]]).sort((one, another) => one[1] - another[1]), ROWS.map((row) => row[4]), [0, 2, 0, 1, 0, 0, 0, 0, 0, 0],
      [[['long', 0], ['talk', 9], ['job', 10]], [['long', 0], ['job', 9], ['talk', 12]], [['long', 0], ['job', 9], ['talk', 12]]], [['long', 0], ['talk', 9], ['job', 10]], [], [['late', 5]], [['a', 0], ['c', 0], ['b', 2]], [['b', 0], ['a', 1]],
      [['a', 0], ['b', 4], ['c', 6], ['d', 9]], [['3', 0], ['7', 1]]],
    'a chat request that comes 7 seconds after a batch job goes before it, and one that comes 8 seconds after it, when the job is due, stands behind it; an idle slot waits for the next request, and the starts keep the order of service also for ids that are numbers');
  assert.deepEqual([['chat', 'embed', 'batch', 'voice'].map((kind) => longest(data.requests, served(data.requests, byKind), kind)), ['chat', 'embed', 'batch'].map((kind) => longest(data.requests, served(data.requests, byDue), kind)), longest([], new Map(), 'chat'),
    longest([r('a', 2, 'chat', 1), r('b', 3, 'chat', 1)], new Map([['a', 9], ['b', 4]]), 'chat'), longest([r('a', 2, 'chat', 1), r('b', 3, 'chat', 1)], new Map([['a', 3], ['b', 9]]), 'chat'), byOwn(r('x', 1, 'batch', 1, 2)), byOwn(r('x', 5, 'batch', 1, 0)),
    byOwn(r('x', 4, 'chat', 1, 20)), byOwn(r('x', 3, 'embed', 1)), byOwn(r('x', 2, 'embed', 1, 1.5)), byDue(r('x', 1, 'batch', 1, 2)), data.practice.requests.map(ownDueOf(data.practice.patience))],
    [[0, 13, 17, 0], [6, 5, 11], 0, 7, 6, 3, 5, 24, 7, 3.5, 9, [0, 3, 2, 7, 4, 26, 8, 10, 12, 14]], 'a patience on the request counts in place of that of its kind, also when it is 0 or longer; as the practice file ships it is not looked at');
  assert.deepEqual([said(() => served([r('a', 3, 'chat', 1), r('b', 2, 'chat', 1)], byDue)), said(() => served([r('a', 0, 'chat', 1), r('b', 2, 'chat', 1), r('c', 1, 'batch', 1)], byKind)), said(() => served([r('a', 0, 'chat', 1), r('a', 1, 'batch', 1)], byDue)),
    said(() => served([r('a', 0, 'chat', 4), r('b', 1, 'batch', 1), r('b', 2, 'chat', 1), r('c', 3, 'chat', 1)], byKind)), said(() => served([r('a', 0, 'voice', 1)], byDue)), said(() => served([r('a', 0, 'chat', 1), r('b', 5, 'voice', 1)], byKind)),
    said(() => served([{ id: 'a', kind: 'chat', work: 1 }], byDue)), said(() => served([{ id: 'a', at: 0, work: 1 }], byKind)), said(() => served([{ id: 'a', at: 0, kind: 'chat' }], byDue)), said(() => served([{ at: 0, kind: 'chat', work: 1 }], byDue)),
    said(() => served([r('a', 0, 'constructor', 1)], byKind)), said(() => served([r('a', 0, '__proto__', 1)], byDue)), said(() => byOwn(r('a', 0, 'voice', 1, 3))), said(() => longest([r('a', 2, 'chat', 1)], new Map(), 'chat')),
    said(() => served([r('a', 5, 'chat', 1), { id: 'b', kind: 'chat', work: 1 }], byDue)), said(() => served([r('a', 5, 'chat', 1), r('a', 2, 'chat', 1)], byDue)), said(() => longest([{ id: 'a', at: 2 }], new Map(), 'chat')),
    said(() => byDue({ id: 'x', kind: 'chat', work: 1 })), said(() => byDue({ id: 'x', at: 1, work: 1 })), said(() => byOwn({ id: 'x', kind: 'chat', work: 1, patience: 2 })), said(() => byOwn({ id: 'x', at: 1, work: 1, patience: 2 })), said(() => byKind({ id: 'x', at: 1, work: 1 })),
    said(() => longest([{ at: 2, kind: 'chat' }], new Map(), 'chat')), said(() => longest([{ id: 'a', kind: 'chat' }], new Map([['a', 1]]), 'chat')),
    said(() => served([r('a', 5, 'chat', 1), { id: 'b', kind: 'chat', work: 1 }, r('c', 9, 'chat', 1), r('d', 3, 'chat', 1)], byDue))],
    ['ValueError: b comes before a and stands behind it', 'ValueError: c comes before b and stands behind it', 'ValueError: two requests have the id a', 'ValueError: two requests have the id b', 'KeyError: voice', 'KeyError: voice', 'KeyError: at', 'KeyError: kind',
      'KeyError: work', 'KeyError: id', 'KeyError: constructor', 'KeyError: __proto__', 'KeyError: voice', 'KeyError: a', 'KeyError: at', 'ValueError: a comes before a and stands behind it', 'KeyError: kind', 'KeyError: at', 'KeyError: kind', 'KeyError: at', 'KeyError: kind',
      'KeyError: kind', 'KeyError: id', 'KeyError: at', 'KeyError: at'],
    'requests out of order and two requests with one id are refused, and a kind that the table does not have is a missing key, also when it is the name of something that every object has; a request without an arrival is met before two later ones that are out of order');
  assert.deepEqual([several(1, 'request comes', 'requests come'), several(0, 'request comes', 'requests come'), several(10, 'request comes', 'requests come'), joined([]), joined(['a']), joined(['a', 'b']), joined(['a', 'b', 'c']), kindsSaid(trace), waitsSaid(trace, 'shipped'),
    waitsSaid(trace, 'rule'), patienceSaid(trace), byLevel(trace), ownSaid(trace, 'shipped'), ownSaid(trace, 'answer'), jobOf(trace).id, [0, 1, 22].map(xOf), [0, 1, 10].map(yOf), X_NOTE, LANES, TICKS, ROOM],
    ['1 request comes', '0 requests come', '10 requests come', '', 'a', 'a and b', 'a, b and c', '8 of the kind chat, 1 of the kind embed and 1 of the kind batch', 'chat 0 s, embed 13 s and batch 17 s', 'chat 6 s, embed 5 s and batch 11 s',
      '0 s for chat, 4 s for embed and 8 s for batch', ['chat', 'embed', 'batch'], 'b1 waits 11 s and c4 waits 0 s', 'b1 waits 3 s and c4 waits 14 s', 'b1', [150, 178, 766], [84, 100, 244], 28,
      { head: 72, first: 84, pitch: 16, id: 28, kind: 56, due: 108, axis: 150, second: 28, high: 6, thin: 2, old: 772, fresh: 850, lines: [262, 280, 298] }, [0, 5, 10, 15, 20],
      { requests: 10, id: 3, kinds: 3, kind: 5, end: 22, patience: 99, wait: 999, more: 99, own: 2 }], 'one request comes and several come; the waits of the kinds are said in the order of the table of levels');

  // Inputs that the picture refuses, each with the name of its error.
  const practiced = (requests, patience = data.practice.patience) => ({ practice: { patience, requests } });
  const with_ = (place, changed, list = data.requests) => list.map((request, index) => (index === place ? { ...request, ...changed } : request));
  const without = (place, field) => data.requests.map((request, index) => (index === place ? Object.fromEntries(Object.entries(request).filter(([name]) => name !== field)) : request));
  const KINDS_ = 'one to 3 kinds, each with a name of 5 characters at most';
  const LIST_ = 'one to 10 requests, each with an id of 3 characters at most';
  const MORE_ = 'one to 99 requests that come later';
  const WHOLE_ = 'a request comes at a whole second from 0 on, and has a whole second of work or more';
  const PATIENCE_ = 'a patience is a whole number of seconds from 0 to 99';
  const OWN_ = 'one or two requests of the practice variation carry a patience of their own';
  for (const [changed, name, message] of [[{ level: {} }, 'ValueError', KINDS_], [{ level: { chat: 0, embed: 1, batch: 2, voice: 3 } }, 'ValueError', KINDS_], [{ level: { chat: 0, embeds: 1, batch: 2 } }, 'ValueError', KINDS_], [{ level: { '': 0 } }, 'ValueError', KINDS_],
    [{ requests: [] }, 'ValueError', LIST_], [{ requests: [...data.requests, r('c9', 16, 'chat', 2)] }, 'ValueError', LIST_], [{ requests: with_(0, { id: 'long' }) }, 'ValueError', LIST_], [{ requests: with_(0, { id: '' }) }, 'ValueError', LIST_],
    [practiced([]), 'ValueError', LIST_], [practiced(with_(0, { id: 'four' }, data.practice.requests)), 'ValueError', LIST_], [{ more: [] }, 'ValueError', MORE_], [{ more: Array.from({ length: 100 }, (unused, place) => r(`m${place}`, 30 + place, 'chat', 1)) }, 'ValueError', MORE_],
    [{ requests: with_(1, { at: 1.5 }) }, 'ValueError', WHOLE_], [{ requests: with_(0, { at: -1 }) }, 'ValueError', WHOLE_], [{ requests: with_(1, { work: 0 }) }, 'ValueError', WHOLE_], [{ requests: with_(1, { work: 2.5 }) }, 'ValueError', WHOLE_],
    [{ requests: with_(1, { at: '1' }) }, 'ValueError', WHOLE_], [{ more: [r('m', 30.5, 'chat', 1)] }, 'ValueError', WHOLE_], [{ more: [r('m', 30, 'chat', 0)] }, 'ValueError', WHOLE_], [practiced(with_(2, { work: 1.5 }, data.practice.requests)), 'ValueError', WHOLE_],
    [{ patience: { chat: 0, embed: 4, batch: 100 } }, 'ValueError', PATIENCE_], [{ patience: { chat: -1, embed: 4, batch: 8 } }, 'ValueError', PATIENCE_], [{ patience: { chat: 0, embed: 4.5, batch: 8 } }, 'ValueError', PATIENCE_],
    [practiced(data.practice.requests, { chat: 0, embed: 4, batch: 100 }), 'ValueError', PATIENCE_], [practiced(with_(1, { patience: 100 }, data.practice.requests)), 'ValueError', PATIENCE_], [practiced(with_(1, { patience: -1 }, data.practice.requests)), 'ValueError', PATIENCE_],
    [practiced(with_(5, { patience: 0.5 }, data.practice.requests)), 'ValueError', PATIENCE_], [practiced(data.requests), 'ValueError', OWN_], [practiced(with_(0, { patience: 1 }, data.practice.requests)), 'ValueError', OWN_],
    [{ requests: with_(1, { work: 5 }) }, 'ValueError', 'all the work is done by second 22'], [{ requests: with_(9, { at: 21, work: 2 }) }, 'ValueError', 'all the work is done by second 22'],
    [{ requests: [data.requests[1], data.requests[0], ...data.requests.slice(2)] }, 'ValueError', 'c1 comes before b1 and stands behind it'], [{ requests: with_(2, { id: 'c1' }) }, 'ValueError', 'two requests have the id c1'],
    [{ requests: with_(2, { kind: 'voice' }) }, 'KeyError', 'voice'], [{ more: [r('m', 13, 'chat', 1)] }, 'ValueError', 'm comes before c8 and stands behind it'], [{ more: [r('c8', 20, 'chat', 1)] }, 'ValueError', 'two requests have the id c8'],
    [{ more: [r('m', 20, 'voice', 1)] }, 'KeyError', 'voice'], [{ more: [r('m', 14, 'chat', 983)] }, 'ValueError', 'a wait of 999 seconds at most'], [{ patience: { chat: 0, embed: 4 } }, 'KeyError', 'batch'], [{ requests: without(1, 'work') }, 'KeyError', 'work'],
    [{ requests: without(3, 'id') }, 'KeyError', 'id'], [{ requests: without(0, 'at') }, 'KeyError', 'at'], [{ requests: without(4, 'kind') }, 'KeyError', 'kind'], [practiced(with_(1, { kind: 'voice' }, data.practice.requests)), 'KeyError', 'voice'],
    [practiced([data.practice.requests[1], data.practice.requests[0]]), 'ValueError', 'c1 comes before b1 and stands behind it'],
    [{ patience: { chat: 9, embed: 0, batch: 0 }, requests: [r('a', 0, 'chat', 9), r('c', 1, 'chat', 1)], more: [r('m', 2, 'batch', 995)] }, 'ValueError', 'a wait of 999 seconds at most'],
    [practiced([r('a', 0, 'chat', 1001), r('b', 1, 'batch', 1, 5)]), 'ValueError', 'a wait of 999 seconds at most'], [practiced([r('a', 0, 'chat', 990), r('b', 1, 'chat', 1, 50), r('c', 2, 'batch', 15)]), 'ValueError', 'a wait of 999 seconds at most'],
    [practiced([r('a', 0, 'chat', 990), r('b', 1, 'batch', 1, 0), r('c', 2, 'chat', 15)]), 'ValueError', 'a wait of 999 seconds at most'],
    [{ patience: { chat: 0, embed: 4 }, requests: data.requests.filter((request) => request.kind !== 'batch') }, 'KeyError', 'batch']])
    assert.throws(() => buildTrace({ ...data, ...changed }), named(name, message), JSON.stringify(changed).slice(0, 160));
  const smile = '\u{1f600}'.repeat(3);
  const edge = buildTrace({ ...data, requests: with_(1, { id: smile }), more: [r('m', 14, 'chat', 982)], patience: { chat: 0, embed: 99, batch: 99 }, ...practiced(with_(1, { patience: 99 }, with_(5, { patience: 99 }, data.practice.requests))) });
  assert.deepEqual([edge.job, edge.more, edge.requests[1].due, edge.requests[3].due, edge.order.rule, edge.practice.map((row) => [row.id, row.patience, row.shipped, row.answer]),
    buildTrace({ ...data, more: Array.from({ length: 99 }, (unused, place) => r(`m${place}`, 30 + place, 'chat', 1)) }).more, buildTrace({ ...data, ...practiced([r('a', 0, 'chat', 1000), r('b', 1, 'batch', 1, 5)]) }).practice],
    [smile, { count: 1, shipped: 999, rule: 997 }, 100, 102, ['c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7', 'c8', smile, 'e1'], [['b1', 99, 11, 15], ['c4', 99, 0, 14]], { count: 99, shipped: 17, rule: 11 }, [{ id: 'b', patience: 5, shipped: 999, answer: 999 }]],
    'what is at the edge of the room of the picture is drawn: an id of three characters, also outside the first plane, a patience of 99 seconds, a wait of 999 seconds, and 99 requests that come later. With a patience of 99 seconds for both, the batch job is due at second '
    + '100 and the embedding job at 102, so every chat request goes first and then the batch job: behind a chat request of 982 seconds it waits 997 seconds, and 999 as shipped, where the embedding job goes before it');

  // Other inputs, on which the words fall another way.
  const single = other({ requests: [r('a', 0, 'chat', 3)], more: [r('m', 5, 'chat', 1)] }), held = other({ requests: [r('lng', 0, 'chat', 9), r('job', 0, 'batch', 3)], more: [r('m', 5, 'chat', 1)] }),
    oneKind = other({ level: { chat: 0 }, patience: { chat: 0 }, requests: [r('a', 0, 'chat', 2), r('b', 1, 'chat', 2)], more: [r('m', 9, 'chat', 1)], ...practiced([r('a', 0, 'chat', 2), r('b', 1, 'chat', 2, 5)], { chat: 0 }) }),
    tied = other({ level: { chat: 1, embed: 1, batch: 0 } }), far = other({ requests: [r('a', 0, 'chat', 2), r('z', 20, 'batch', 2)], more: [r('m', 21, 'chat', 1)] }),
    wide = other({ level: { chats: 0, embed: 1, batch: 2 }, patience: { chats: 0, embed: 99, batch: 99 }, requests: data.requests.map((request, place) => ({ ...request, id: `r${String(place).padStart(2, '0')}`, kind: request.kind === 'chat' ? 'chats' : request.kind })),
      more: [{ id: 'm', at: 14, kind: 'chats', work: 982 }], ...practiced(data.practice.requests.map((request, place) => ({ ...request, id: `r${String(place).padStart(2, '0')}`, kind: request.kind === 'chat' ? 'chats' : request.kind,
        ...(Object.hasOwn(request, 'patience') ? { patience: 99 } : {}) })), { chats: 0, embed: 99, batch: 99 }) });
  const end = (given_) => drawn(999, given_.of);
  const title = (given_) => end(given_).written[0].text;
  const told = (given_) => results(end(given_)).map((entry) => entry.text);
  const lines = (given_) => [262, 280, 298, 342, 364].map((y) => textsAt(end(given_), y)[0][0]);
  assert.deepEqual([single.traced.requests, single.traced.longest, single.traced.job, single.traced.more, title(single), lines(single).slice(0, 3), single.words.includes('1 request comes to one model slot: 1 of the kind chat.'), single.words.includes('The order of service is a.'),
    single.words.includes('And when 1 more request comes after these, a waits 0 s as shipped and 0 s with the rule: what comes after its due time cannot hold it up.'), table(end(single)).filter((entry) => entry[2] > 80), rounded(boxes(end(single))).slice(5),
    single.words.includes('which is 0 s for chat, 4 s for embed and 8 s for batch. So a, which comes at second 0, is due at second 0.')],
    [[{ id: 'a', kind: 'chat', at: 0, work: 3, due: 0, shipped: 0, rule: 0 }], { shipped: { chat: 0, embed: 0, batch: 0 }, rule: { chat: 0, embed: 0, batch: 0 } }, 'a', { count: 1, shipped: 0, rule: 0 }, 'as shipped a waits 0 s; served by due time it waits 0 s',
      ['as shipped the longest waits are chat 0 s: the kind alone decides who is next', 'with the rule they are chat 0 s: a later request goes first only inside the patience', '1 more request comes later: as shipped a then waits 0 s, and with the rule 0 s'], true, true, true,
      [['a', 28, 94, INK], ['chat', 56, 94, DIM], ['0', 108, 94, GREEN], ['0 s', 772, 94, RED], ['0 s', 850, 94, GREEN]], [[148, 84, 2, 13, INK], [150, 91, 2, 6, GREEN], [150, 84, 84, 6, RED], [150, 91, 84, 6, GREEN]], true],
    'one request alone does not wait: its lane has a mark, two bars and no line, and a kind that has no request is not named among the requests, while its patience is said with the others');
  assert.deepEqual([held.traced.requests.map((row) => [row.id, row.due, row.shipped, row.rule]), held.traced.job, held.traced.more, title(held), lines(held)[2], held.words.includes('And when 1 more request comes after these, job waits 10 s as shipped and 10 s with the rule.'),
    held.words.includes('cannot hold it up'), held.words.includes('So job, which comes at second 0, is due at second 8.')],
    [[['lng', 0, 0, 0], ['job', 8, 9, 9]], 'job', { count: 1, shipped: 10, rule: 10 }, 'as shipped job waits 9 s; served by due time it waits 9 s', '1 more request comes later: as shipped job then waits 10 s, and with the rule 10 s', true, false, true],
    'a request that comes later and is due before the job does hold it up, and then the caption does not say otherwise');
  assert.deepEqual([oneKind.traced.kinds, oneKind.traced.practice, lines(oneKind), oneKind.words.includes('in the order chat, and inside a kind the request that came first.'), oneKind.words.includes('which is 0 s for chat. So b, which comes at second 1, is due at second 1.'),
    oneKind.words.includes('As shipped it is not looked at: b waits 1 s. When it counts in place of the patience of the kind, b waits 1 s.')],
    [[{ kind: 'chat', level: 0, patience: 0 }], [{ id: 'b', patience: 5, shipped: 1, answer: 1 }], ['as shipped the longest waits are chat 1 s: the kind alone decides who is next', 'with the rule they are chat 1 s: a later request goes first only inside the patience',
      '1 more request comes later: as shipped b then waits 1 s, and with the rule 1 s', 'practice: b has a patience of its own of 5 s', 'practice: as shipped b waits 1 s; with the answer b waits 1 s'], true, true, true],
    'with one kind both ways are the order of arrival, and one request with a patience of its own is named alone');
  assert.deepEqual([byLevel(tied.traced), tied.traced.order.shipped, tied.traced.job, title(tied), tied.words.includes('in the order batch, chat and embed, and inside a kind'), tied.traced.longest.shipped],
    [['batch', 'chat', 'embed'], ['c1', 'b1', 'c2', 'e1', 'c3', 'c4', 'c5', 'c6', 'c7', 'c8'], 'c3', 'as shipped c3 waits 6 s; served by due time it waits 0 s', true, { chat: 6, embed: 5, batch: 1 }],
    'with other levels the batch job goes first as shipped, and two kinds of one level are served as they come: every request from c3 on waits 6 seconds, and of several that wait longest the first is named');
  assert.deepEqual([far.traced.requests.map((row) => [row.id, row.due, row.rule]), table(end(far)).filter((entry) => entry[1] === 108 && entry[2] > 80), rounded(boxes(end(far))).filter((box) => box[2] === 2 && box[4] === GREEN), Math.max(...boxes(end(far)).map((box) => box[0] + box[2]))],
    [[['a', 0, 0], ['z', 28, 20]], [['0', 108, 94, GREEN], ['28', 108, 110, GREEN]], [[150, 91, 2, 6, GREEN]], 766], 'a due time after second 22 is written and has no mark, since the axis ends there');
  const brink = other({ requests: [r('a', 0, 'chat', 2), r('z', 14, 'batch', 2)], more: [r('m', 21, 'chat', 1)] });
  assert.deepEqual([brink.traced.requests.map((row) => row.due), rounded(boxes(end(brink))).filter((box) => box[2] === 2 && box[4] === GREEN)], [[0, 22], [[150, 91, 2, 6, GREEN], [766, 107, 2, 6, GREEN]]], 'a due time at second 22 has its mark, at the end of the axis');
  // On another input the clock runs to the end of its own work: three seconds, of which half are gone 1.5 seconds into the run.
  const half = drawn(4.2 + 1.95, single.of);
  assert.deepEqual([Math.round(single.of(4.2 + 1.95).clockOld * 1000) / 1000, single.traced.end, rounded(boxes(half)).filter((box) => box[4] === RED), table(half).filter((entry) => entry[3] === RED)],
    [1.5, 3, [[150, 84, 42, 6, RED], [192, 76, 1, 24, RED]], [['as shipped', 772, 72, RED], ['0 s', 772, 94, RED]]], 'the bar of the one request is half there, 42 of 84 long, and the hand of the clock stands at second 1.5');
  const halfNew = drawn(17 + 1.95, single.of);
  assert.deepEqual([Math.round(single.of(17 + 1.95).clockNew * 1000) / 1000, rounded(boxes(halfNew)).filter((box) => box[4] === GREEN && !(box[2] === 2 && box[3] === 6)), single.line.beats[4].start],
    [1.5, [[150, 91, 42, 6, GREEN], [192, 76, 1, 24, GREEN]], 17], 'and so does the clock of the rule, in its own step, which begins at second 17');
  // A request that comes at second 0 and waits has no line before a clock runs.
  assert.deepEqual([held.of(3).lanes, held.of(3).clockOld, boxes(drawn(3, held.of)).filter((box) => box[4] === RED || box[4] === GREEN), boxes(drawn(3, held.of)).length], [2, 0, [], 5 + 2],
    'before the shipped clock starts, the two lanes hold a mark each and nothing in red or green');
  for (const given_ of [single, held, oneKind, tied, far, wide]) {
    assert.ok(end(given_).written.every((entry) => rightOf(entry) <= W && entry.x >= 0), `every text of every other input is inside the picture: ${title(given_)}`);
    assert.deepEqual(meeting(end(given_)), [], 'no two texts of a line meet');
    for (const beat of given_.line.beats) assert.ok(/^[A-Z0-9]/.test(beat.caption) && beat.caption.endsWith('.'), beat.caption);
    assert.ok(boxes(end(given_)).filter((box) => box[3] === 6 || (box[3] === 2 && box[1] < 430)).every((box) => box[0] >= 150 && box[0] + box[2] <= 766 + 1e-9), 'no bar and no line is outside the axis');
  }
  assert.deepEqual([title(wide), lines(wide), told(wide).length, Math.round(Math.max(...end(wide).written.map(rightOf))), wide.traced.more, wide.traced.practice.map((row) => [row.id, row.shipped, row.answer])],
    ['as shipped r01 waits 17 s; served by due time it waits 15 s', ['as shipped the longest waits are chats 0 s, embed 13 s and batch 17 s: the kind alone decides who is next', 'with the rule they are chats 0 s, embed 17 s and batch 15 s: a later request goes first only inside the patience',
      '1 more request comes later: as shipped r01 then waits 999 s, and with the rule 997 s', 'practice: r01 has a patience of its own of 99 s and r05 has a patience of its own of 99 s',
      'practice: as shipped r01 waits 15 s and r05 waits 0 s; with the answer r01 waits 5 s and r05 waits 14 s'], 3, Math.round(850 + 4 * 6.3 * 1.1), { count: 1, shipped: 999, rule: 997 }, [['r01', 15, 5], ['r05', 0, 14]]],
    'at the edge of the room, with ids of three characters, kinds of five and a patience of 99 seconds, every text is inside the picture: the last one is a wait of two digits with the rule, which ends at 878. With that patience the batch job goes after the eight chat '
    + 'requests, at second 16, and the embedding job after it: they wait 15 and 17 seconds. In the practice variation the chat request with a patience of its own is due last, so at second 6 the batch job has the slot, after 5 seconds');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['come', 'shipped', 'starved', 'due', 'rule', 'later', 'practice']);
  assert.deepEqual([timeline.beats.map((beat) => beat.duration), Math.round(timeline.duration * 10)], [[4.2, 4.2, 4.4, 4.2, 4.4, 4.4, 4.2], 300], 'thirty seconds: four beats of 4.2 seconds and three of 4.4');
  assert.deepEqual([timeline.markers, timeline.duration], [timeline.beats.map((beat) => beat.start), timeline.beats.reduce((sum, beat) => sum + beat.duration, 0)], 'a marker at the start of every beat, the first at zero, and no time after the last beat');
  assert.equal(timeline.markers[0], 0);
});

test('captions state the measured results, in the numbers the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['10 requests come to one model slot: 8 of the kind chat, 1 of the kind embed and 1 of the kind batch. The slot serves one request at a time, and a request that has the slot keeps it.',
    'As shipped, the kind decides who is next, in the order chat, embed and batch, and inside a kind the request that came first. The order of service is c1, c2, c3, c4, c5, c6, c7, c8, e1 and b1.',
    'So b1 waits 17 s. How long a request has waited counts for nothing as shipped: it waits for as long as requests of the kinds before it keep coming.',
    'The rule gives every request a due time: the second it comes plus the patience of its kind, which is 0 s for chat, 4 s for embed and 8 s for batch. So b1, which comes at second 1, is due at second 9.',
    'The request that is due first goes next, and between equal due times the one that came first. The order of service is c1, c2, c3, c4, e1, c5, b1, c6, c7 and c8, and b1 waits 11 s.',
    'With the rule the longest waits are chat 6 s, embed 5 s and batch 11 s, where they are chat 0 s, embed 13 s and batch 17 s as shipped. And when 8 more requests come after these, b1 waits 33 s as shipped and 11 s with the rule: what comes after its due time cannot hold it up.',
    'Practice variation: a request can carry a patience of its own. As shipped it is not looked at: b1 waits 11 s and c4 waits 0 s. When it counts in place of the patience of the kind, b1 waits 3 s and c4 waits 14 s.']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  assert.deepEqual(timeline.beats.map((beat) => beat.caption.length > 60), Array(7).fill(true));
  const pad = (value, wide) => String(value).padStart(wide);
  assert.equal(output, `${''.padEnd(27)}${'as shipped'.padStart(15)}${'with the rule'.padStart(22)}\nrequest  kind  comes  work   starts  waits    due  starts  waits\n${
    trace.requests.map((row) => `${row.id.padEnd(9)}${row.kind.padEnd(6)}${pad(row.at, 5)}${pad(row.work, 6)}${pad(row.shipped, 9)}${pad(row.shipped - row.at, 7)}${pad(row.due, 7)}${pad(row.rule, 8)}${pad(row.rule - row.at, 7)}\n`).join('')
  }\nas shipped the order is:    ${trace.order.shipped.join(' ')}\nwith the rule the order is: ${trace.order.rule.join(' ')}\nas shipped the longest waits are: ${trace.kinds.map(({ kind }) => `${kind} ${trace.longest.shipped[kind]} s`).join(', ')}\nwith the rule the longest waits are: ${
    trace.kinds.map(({ kind }) => `${kind} ${trace.longest.rule[kind]} s`).join(', ')}\nwith ${trace.more.count} more chat requests the batch job waits ${trace.more.shipped} s as shipped, and ${trace.more.rule} s with the rule\nOK\n`);
  for (const printed of ['b1       batch     1     4       18     17      9      12     11\n', 'as shipped the longest waits are: chat 0 s, embed 13 s, batch 17 s\n', 'with the rule the longest waits are: chat 6 s, embed 5 s, batch 11 s\n',
    'with 8 more chat requests the batch job waits 33 s as shipped, and 11 s with the rule\nOK\n']) assert.ok(output.includes(printed), printed);
  const answered = served(data.practice.requests, ownDueOf(data.practice.patience));
  assert.equal(practiceOutput, `request  kind  comes  own   due  starts  waits\n${data.practice.requests.map((request) => `${request.id.padEnd(9)}${request.kind.padEnd(6)}${pad(request.at, 5)}${pad(request.patience ?? '-', 5)}${pad(ownDueOf(data.practice.patience)(request), 6)}${
    pad(answered.get(request.id), 8)}${pad(answered.get(request.id) - request.at, 7)}\n`).join('')}the batch job b1 waits ${trace.practice[0].answer} s and the chat request c4 ${trace.practice[1].answer} s\nOK\n`);
  assert.equal(practiceOutput.split('\n')[11], 'the batch job b1 waits 3 s and the chat request c4 14 s');
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('the requests come lane by lane with a mark where each comes, and as shipped a red clock runs: a thin line while a request waits and a bar while it has the slot', () => {
  const early = drawn(0.1);
  assert.deepEqual([early.written.filter((entry) => entry.y < 60).map((entry) => [entry.text, entry.x, entry.y, entry.color]), table(early), boxes(early), early.written.filter((entry) => entry.y > 250 && entry.y < 430).length],
    [[[TITLE, 28, 30, INK], [SECOND, 28, 50, DIM]], wantedTable({}), wantedBoxes({}), 0], 'at first the heading, the head of the requests and the axis are there, and no lane');
  assert.deepEqual([table(early), boxes(early)], [[['request', 28, 72, DIM], ['0 s', 153, 72, DIM], ['5 s', 293, 72, DIM], ['10 s', 433, 72, DIM], ['15 s', 573, 72, DIM], ['20 s', 713, 72, DIM]],
    [[150, 76, 1, 168, TRACK], [290, 76, 1, 168, TRACK], [430, 76, 1, 168, TRACK], [570, 76, 1, 168, TRACK], [710, 76, 1, 168, TRACK]]], 'the axis has a thin line every five seconds, 140 apart, with its second beside it');
  assert.deepEqual([[0.35, 0.45, 0.7, 1.0, 2.5, 2.75, 2.85].map((seconds) => scene(seconds).lanes), table(drawn(0.7)), boxes(drawn(0.7))], [[0, 1, 2, 3, 9, 10, 10], wantedTable({ lanes: 2 }), wantedBoxes({ lanes: 2 })],
    'the lanes come one after the other, each with the id and the kind of its request and a mark where it comes');
  const come = drawn(endOf('come'));
  assert.deepEqual([table(come), boxes(come), boxes(come).slice(5).map((box) => [box[0], box[1]]), boxes(come).slice(5).every((box) => box[2] === 2 && box[3] === 13 && box[4] === INK)],
    [wantedTable({ lanes: 10 }), wantedBoxes({ lanes: 10 }), [[148, 84], [176, 100], [204, 116], [232, 132], [260, 148], [316, 164], [372, 180], [428, 196], [484, 212], [540, 228]], true],
    'ten marks: the first ends at 150, where second 0 stands, and each chat request comes 56 further right than the one before it, which is two seconds');
  const running = drawn(at('shipped', 2.0));
  const clock = scene(at('shipped', 2.0)).clockOld;
  assert.deepEqual([Math.round(clock * 1000) / 1000, table(running), boxes(running), rounded(boxes(running)).filter((box) => box[4] === RED), table(running).filter((entry) => entry[3] === RED).map((entry) => [entry[0], entry[2]]),
    [0.4, 0.5, 1.2, 3.4, 3.5].map((seconds) => Math.round(scene(at('shipped', seconds)).clockOld * 1000) / 1000)],
    [11.367, wantedTable({ lanes: 10, clockOld: clock }), wantedBoxes({ lanes: 10, clockOld: clock }), [[150, 84, 56, 6, RED], [178, 102, 290.27, 2, RED], [206, 116, 56, 6, RED], [234, 134, 234.27, 2, RED], [262, 148, 56, 6, RED], [318, 164, 56, 6, RED], [374, 180, 56, 6, RED],
      [430, 196, 38.27, 6, RED], [468.27, 76, 1, 168, RED]], [['as shipped', 72], ['0 s', 94], ['0 s', 126], ['0 s', 158], ['0 s', 174], ['0 s', 190], ['0 s', 206]], [0, 0.367, 5.5, 21.633, 22]],
    'two seconds into the step the clock stands at second 11.4: five chat requests have had the slot and a sixth has it, the batch job has waited from second 1 and the embedding job from second 3, and the two requests of seconds 12 and 14 have yet to come');
  const shipped = drawn(endOf('shipped'));
  assert.deepEqual([table(shipped), boxes(shipped), rounded(boxes(shipped)).filter((box) => box[4] === RED && (box[1] === 100 || box[1] === 102 || box[1] === 132 || box[1] === 134)), table(shipped).filter((entry) => entry[3] === RED).map((entry) => entry[0]),
    boxes(shipped).filter((box) => box[4] === RED && box[3] === 6).map((box) => box[0] + box[2]).sort((one, another) => one - another)],
    [wantedTable({ lanes: 10, clockOld: 22 }), wantedBoxes({ lanes: 10, clockOld: 22 }), [[178, 102, 476, 2, RED], [654, 100, 112, 6, RED], [234, 134, 364, 2, RED], [598, 132, 56, 6, RED]],
      ['as shipped', '0 s', '17 s', '0 s', '13 s', '0 s', '0 s', '0 s', '0 s', '0 s', '0 s'], [206, 262, 318, 374, 430, 486, 542, 598, 654, 766]],
    'as shipped the line of the batch job is 476 long, which is 17 seconds, and its bar stands from second 18 to second 22; the bars end one after the other with no gap, since the slot is never idle');
  const starved = drawn(endOf('starved'));
  assert.deepEqual([textsAt(drawn(at('starved', 0.5)), 262), textsAt(starved, 262), Math.round(drawn(at('starved', 0.85)).written.find((entry) => entry.y === 262).alpha * 100), results(drawn(at('starved', 2.5))).length,
    results(drawn(at('starved', 2.85))).map((entry) => [entry.text, entry.x, entry.y, entry.color, Math.round(entry.alpha * 100)]), results(starved).map((entry) => entry.alpha), textsAt(starved, 280), table(starved), boxes(starved)],
    [[], [[OLD_WHY, 28, RED]], 50, 0, [[OLD_LINE, 28, 386, RED, 50]], [1], [], wantedTable({ lanes: 10, clockOld: 22 }), wantedBoxes({ lanes: 10, clockOld: 22 })], 'a line in red gives the longest wait of each kind as shipped, and then the first result comes');
  assert.deepEqual([28 + 3 * 6.3 * 1.1 < 56, 56 + 5 * 6.3 * 1.1 < 108, 108 + 3 * 6.3 * 1.1 < 148, 713 + 4 * 6.3 * 1.1 < 772, 772 + 10 * 6.3 * 1.1 < 850, 850 + 5 * 6.3 * 1.1 < W, 84 + 16 * 10 < 262 - 8, 298 + 3 < 342 - 8, 150 + 28 * 22, 76 + 168, 7 + 6 <= 13, 13 < 16],
    [true, true, true, true, true, true, true, true, 766, 244, true, true], 'an id of three characters ends before the kind, a kind of five before the due time, and a due time of three digits before the axis; a wait of three digits ends inside the picture; the lanes end above the lines');
});

test('each request gets its due time, and with the rule a green clock runs: the request that is due first has the slot, and the batch job starts at second 12', () => {
  assert.deepEqual([[0.35, 0.45, 1.0, 2.5, 2.75, 2.85].map((seconds) => scene(at('due', seconds)).dues), table(drawn(at('due', 1.0))), boxes(drawn(at('due', 1.0))), table(drawn(at('due', 0.35)))],
    [[0, 1, 3, 9, 10, 10], wantedTable({ lanes: 10, clockOld: 22, dues: 3 }), wantedBoxes({ lanes: 10, clockOld: 22, dues: 3 }), wantedTable({ lanes: 10, clockOld: 22 })], 'the due times come lane by lane, each with a mark on the axis');
  const due = drawn(endOf('due'));
  const full = { lanes: 10, clockOld: 22, dues: 10 };
  assert.deepEqual([table(due), boxes(due), table(due).filter((entry) => entry[1] === 108).map((entry) => entry[0]), boxes(due).filter((box) => box[2] === 2 && box[3] === 6).map((box) => [box[0], box[1], box[4]])],
    [wantedTable(full), wantedBoxes(full), ['due', '0', '9', '2', '7', '4', '6', '8', '10', '12', '14'], [[150, 91, GREEN], [402, 107, GREEN], [206, 123, GREEN], [346, 139, GREEN], [262, 155, GREEN], [318, 171, GREEN], [374, 187, GREEN], [430, 203, GREEN], [486, 219, GREEN], [542, 235, GREEN]]],
    'the batch job is due at second 9 and the embedding job at second 7: their marks stand at 402 and 346, and the mark of a chat request stands where it comes');
  const running = drawn(at('rule', 2.0));
  const clock = scene(at('rule', 2.0)).clockNew;
  assert.deepEqual([Math.round(clock * 1000) / 1000, table(running), boxes(running), rounded(boxes(running)).filter((box) => box[4] === GREEN && !(box[2] === 2 && box[3] === 6)), table(running).filter((entry) => entry[3] === GREEN && entry[1] === 850).map((entry) => [entry[0], entry[2]])],
    [11.367, wantedTable({ ...full, clockNew: clock }), wantedBoxes({ ...full, clockNew: clock }), [[150, 91, 56, 6, GREEN], [178, 109, 290.27, 2, GREEN], [206, 123, 56, 6, GREEN], [234, 141, 140, 2, GREEN], [374, 139, 56, 6, GREEN], [262, 155, 56, 6, GREEN], [318, 171, 56, 6, GREEN],
      [374, 189, 56, 2, GREEN], [430, 187, 38.27, 6, GREEN], [430, 205, 38.27, 2, GREEN], [468.27, 76, 1, 168, GREEN]], [['rule', 72], ['0 s', 94], ['0 s', 126], ['5 s', 142], ['0 s', 158], ['0 s', 174], ['2 s', 190]]],
    'two seconds into the step the green clock stands at second 11.4: the embedding job has had the slot from second 8, after a wait of 5 seconds, the chat request of second 8 has it after a wait of 2, and the batch job and the chat request of second 10 wait');
  const ruled = drawn(endOf('rule'));
  const both = { ...full, clockNew: 22 };
  assert.deepEqual([table(ruled), boxes(ruled), rounded(boxes(ruled)).filter((box) => box[4] === GREEN && (box[1] === 107 || box[1] === 109)), table(ruled).filter((entry) => entry[1] === 850).map((entry) => entry[0]),
    boxes(ruled).filter((box) => box[4] === GREEN && box[3] === 6 && box[2] > 2).map((box) => box[0] + box[2]).sort((one, another) => one - another), boxes(ruled).filter((box) => box[2] === 1 && box[4] !== TRACK).length],
    [wantedTable(both), wantedBoxes(both), [[402, 107, 2, 6, GREEN], [178, 109, 308, 2, GREEN], [486, 107, 112, 6, GREEN]], ['rule', '0 s', '11 s', '0 s', '5 s', '0 s', '0 s', '2 s', '6 s', '6 s', '6 s'], [206, 262, 318, 374, 430, 486, 598, 654, 710, 766], 0],
    'with the rule the line of the batch job is 308 long, which is 11 seconds, and its bar stands from second 12 to second 16; the three chat requests after it wait 6 seconds each; and no hand of a clock is left when both have come to the end');
  const later = drawn(endOf('later'));
  assert.deepEqual([textsAt(drawn(at('later', 0.3)), 280), textsAt(later, 280), Math.round(drawn(at('later', 0.65)).written.find((entry) => entry.y === 280).alpha * 100), textsAt(drawn(at('later', 1.5)), 298), textsAt(later, 298),
    Math.round(drawn(at('later', 1.85)).written.find((entry) => entry.y === 298).alpha * 100), results(drawn(at('later', 2.9))).length, Math.round(results(drawn(at('later', 3.25)))[1].alpha * 100), results(later).map((entry) => [entry.text, entry.x, entry.y, entry.color]),
    later.written.filter((entry) => entry.color === AMBER).length, table(later), boxes(later)],
    [[], [[NEW_WHY, 28, GREEN]], 50, [], [[LATER, 28, DIM]], 50, 1, 50, [[OLD_LINE, 28, 386, RED], [NEW_LINE, 28, 404, GREEN]], 0, wantedTable(both), wantedBoxes(both)],
    'a line in green gives the longest waits with the rule, a line in grey what happens when eight more requests come, and then the second result comes');
});

test('the practice variation has two lines in amber, with the two requests that carry a patience of their own and their waits in both versions, and a result', () => {
  const practice = drawn(endOf('practice'));
  const amber = practice.written.filter((entry) => entry.color === AMBER && entry.y < 380).map((entry) => [entry.text, entry.x, entry.y]);
  assert.deepEqual([amber, practice.rects.filter((rect) => rect.color === AMBER && rect.y < 440).length, results(practice).map((entry) => [entry.text, entry.color])[2], results(drawn(at('practice', 2.4))).length, drawn(at('practice', 0.35)).written.filter((entry) => entry.color === AMBER).length,
    drawn(at('practice', 0.65)).written.filter((entry) => entry.color === AMBER).map((entry) => Math.round(entry.alpha * 100)), Math.round(results(drawn(at('practice', 2.85)))[2].alpha * 100)],
    [[[PRACTICE, 28, 342], [PRACTICE_WAITS, 28, 364]], 0, [PRACTICE_LINE, AMBER], 2, 0, [50, 50], 50], 'with its own patience of 2 seconds the batch job waits 3 seconds where it waits 11 as shipped, and the chat request with a patience of 20 seconds waits 14');
});

test('the steps come in order: the requests, the service as shipped, its longest waits, the due times, the service with the rule, what comes later, and the practice variation', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where_ = `at ${t.toFixed(2)}`;
    assert.ok(Number.isInteger(now.lanes) && now.lanes >= 0 && now.lanes <= 10 && Number.isInteger(now.dues) && now.dues >= 0 && now.dues <= 10 && now.clockOld >= 0 && now.clockOld <= 22 && now.clockNew >= 0 && now.clockNew <= 22, where_);
    assert.ok([now.oldWhy, now.oldLine, now.newWhy, now.later, now.newLine, now.practice, now.practiceLine].every((value) => value >= 0 && value <= 1), where_);
    if (now.clockOld > 0) assert.equal(now.lanes, 10, where_);
    if (now.oldWhy > 0) assert.equal(now.clockOld, 22, where_);
    if (now.oldLine > 0) assert.equal(now.oldWhy, 1, where_);
    if (now.dues > 0) assert.equal(now.oldLine, 1, where_);
    if (now.clockNew > 0) assert.equal(now.dues, 10, where_);
    if (now.newWhy > 0) assert.equal(now.clockNew, 22, where_);
    if (now.later > 0) assert.equal(now.newWhy, 1, where_);
    if (now.newLine > 0) assert.equal(now.later, 1, where_);
    if (now.practice > 0) assert.equal(now.newLine, 1, where_);
    if (now.practiceLine > 0) assert.equal(now.practice, 1, where_);
  }
  // Each part comes at its moment and not before: a little before it is not there, and a little after it is.
  for (const [kind, from_, field] of [['come', 0.4, 'lanes'], ['shipped', 0.45, 'clockOld'], ['starved', 0.6, 'oldWhy'], ['starved', 2.6, 'oldLine'], ['due', 0.4, 'dues'], ['rule', 0.45, 'clockNew'], ['later', 0.4, 'newWhy'], ['later', 1.6, 'later'], ['later', 3.0, 'newLine'],
    ['practice', 0.4, 'practice'], ['practice', 2.6, 'practiceLine']]) {
    assert.deepEqual([Number(scene(at(kind, from_ - 0.05))[field]) > 0, Number(scene(at(kind, from_ + 0.05))[field]) > 0], [false, true], field);
  }
  assert.deepEqual([[2.75, 2.85].map((seconds) => scene(seconds).lanes), [1.95, 3.4, 3.5].map((seconds) => Math.round(scene(at('shipped', seconds)).clockOld * 1000) / 1000), [1.95, 3.4, 3.5].map((seconds) => Math.round(scene(at('rule', seconds)).clockNew * 1000) / 1000),
    [0.85, 1.05, 1.15].map((seconds) => Math.round(scene(at('starved', seconds)).oldWhy * 1000))],
    [[10, 10], [11, 21.633, 22], [11, 21.633, 22], [500, 900, 1000]], 'the last lane comes 2.16 seconds after the first, a clock takes three seconds for the 22 seconds of the requests, and a line fades in over half a second');
  // At every moment the picture agrees with itself: the lanes, the boxes, and each line of text.
  for (let t = 0; t <= timeline.duration; t += 0.1) {
    const picture = drawn(t);
    const now = scene(t);
    const where_ = `at ${t.toFixed(1)}`;
    assert.deepEqual([table(picture), boxes(picture)], [wantedTable(now), wantedBoxes(now)], where_);
    assert.deepEqual([textsAt(picture, 262).length, textsAt(picture, 280).length, textsAt(picture, 298).length, picture.written.filter((entry) => entry.color === AMBER && entry.y < 380).length, results(picture).map((entry) => entry.y)],
      [now.oldWhy > 0 ? 1 : 0, now.newWhy > 0 ? 1 : 0, now.later > 0 ? 1 : 0, now.practice > 0 ? 2 : 0, [...(now.oldLine > 0 ? [386] : []), ...(now.newLine > 0 ? [404] : []), ...(now.practiceLine > 0 ? [422] : [])]], where_);
    assert.ok(picture.written.every((entry) => rightOf(entry) <= W && entry.x >= 0 && entry.align === 'left'), where_);
    assert.deepEqual(meeting(picture), [], where_);
    assert.ok(picture.written.filter((entry) => entry.y === 451 || entry.y < 250).every((entry) => entry.alpha === 1) && picture.rects.every((rect) => rect.alpha === 1), `what does not fade in is drawn in full, ${where_}`);
    assert.ok(boxes(picture).every((box) => box[2] > 0 && box[0] >= 148 && box[0] + box[2] <= 767), `no box is empty or outside the axis, ${where_}`);
  }
});

test('the final scene holds the ten lanes with their marks, lines and bars both ways, the due times, the waits, the three lines, the practice variation, and the three results, and drawScene runs against a bare 2D context at sampled moments', () => {
  const end = scene(timeline.duration);
  assert.deepEqual([end.finished, scene(timeline.duration - 0.01).finished, end.t, scene(-5).t, scene(999).t, end.beat, end.beatIndex, scene(0).beat, scene(0).beatIndex, end.caption === timeline.beats[6].caption, end.trace === trace],
    [true, false, timeline.duration, 0, timeline.duration, 'practice', 6, 'come', 0, true, true]);
  assert.deepEqual([kinds.map((kind) => scene(beatOf(kind).start).beat), kinds.map((kind) => scene(beatOf(kind).start).caption === beatOf(kind).caption), W, H, STEP_MS], [kinds, Array(7).fill(true), 900, 486, 50], 'a beat is on from its first moment, with its own caption');
  const fields = (now) => [now.lanes, now.clockOld, now.oldWhy, now.oldLine, now.dues, now.clockNew, now.newWhy, now.later, now.newLine, now.practice, now.practiceLine];
  assert.deepEqual(fields(end), [10, 22, 1, 1, 10, 22, 1, 1, 1, 1, 1]);
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    const values = fields(now);
    if (before) values.forEach((value, index) => assert.ok(Number(value) >= Number(before[index]) - 1e-9, `nothing is taken back at ${t}`));
    assert.ok(now.caption.length > 20);
    before = values;
  }
  const { ctx, calls, written } = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  written.length = 0;
  drawScene(ctx, scene(timeline.duration));
  assert.deepEqual([...calls].sort(), ['fillRect', 'fillText']);
  const saidAll = written.map((entry) => entry.text);
  for (const text of [TITLE, SECOND, 'request', 'due', '0 s', '5 s', '10 s', '15 s', '20 s', 'as shipped', 'rule', 'c1', 'b1', 'e1', 'c8', 'chat', 'embed', 'batch', '9', '7', '14', '17 s', '13 s', '11 s', '6 s', OLD_WHY, NEW_WHY, LATER, PRACTICE, PRACTICE_WAITS, OLD_LINE, NEW_LINE,
    PRACTICE_LINE, 'as shipped: by the kind', 'the rule: by the due time', 'practice']) assert.ok(saidAll.includes(text), text);
  assert.deepEqual(written.filter((entry) => entry.y > 376 && entry.y < 430).map((entry) => [entry.color, entry.x, entry.y]), [[RED, X_NOTE, 386], [GREEN, X_NOTE, 404], [AMBER, X_NOTE, 422]]);
  const last = drawn(timeline.duration);
  // Every text of the last frame: the heading and the line under it, nine heads with the seconds of the axis, five texts for each of ten requests, three lines, two of the practice variation, three results, and three labels of the key. Every box: five lines of the axis;
  // for each request a mark, a mark of its due time and two bars; a line for the two requests that wait as shipped and for the six that wait with the rule; and the three of the key.
  assert.deepEqual([last.written.length, 2 + 9 + 50 + 3 + 2 + 3 + 3, last.rects.length, 5 + 10 * 4 + 2 + 6 + 3], [72, 72, 56, 56]);
  const full = { lanes: 10, clockOld: 22, dues: 10, clockNew: 22 };
  assert.deepEqual([table(last), boxes(last), textsAt(last, 262), textsAt(last, 280), textsAt(last, 298), textsAt(last, 342), textsAt(last, 364)],
    [wantedTable(full), wantedBoxes(full), [[OLD_WHY, 28, RED]], [[NEW_WHY, 28, GREEN]], [[LATER, 28, DIM]], [[PRACTICE, 28, AMBER]], [[PRACTICE_WAITS, 28, AMBER]]]);
  assert.deepEqual([last.rects.filter((rect) => rect.y > 440).map((rect) => [rect.x, rect.y, rect.w, rect.h, rect.color]), last.written.filter((entry) => entry.y === 451).map((entry) => [entry.text, entry.x, entry.color])],
    [[[30, 446, 18, 2, RED], [330, 446, 18, 2, GREEN], [778, 446, 18, 2, AMBER]], [['as shipped: by the kind', 55, DIM], ['the rule: by the due time', 355, DIM], ['practice', 803, DIM]]], 'the key');
  assert.deepEqual([last.written.filter((entry) => entry.y < 60).map((entry) => [entry.x, entry.y, entry.color]), last.written.every((entry) => entry.alpha === 1), last.rects.every((rect) => rect.alpha === 1), 803 + 8 * 6.3 * 1.1 < W, 355 + 25 * 6.3 * 1.1 < 778, 55 + 23 * 6.3 * 1.1 < 330,
    last.written.every((entry) => entry.align === 'left')], [[[28, 30, INK], [28, 50, DIM]], true, true, true, true, true, true]);
  assert.deepEqual([last.clears, last.written.every((entry) => entry.font === `${entry.y === 30 ? 13 : 10.5}px ui-monospace, Menlo, Consolas, monospace` && entry.base === 'alphabetic'), drawn(11.2).clears],
    [[[0, 0, BG, 1, 0]], true, [[0, 0, BG, 1, 0]]], 'the canvas is cleared once, before anything is drawn; the heading is larger than every other text');
  const faint = recorder();
  faint.ctx.globalAlpha = 0.3;
  drawScene(faint.ctx, scene(5));
  assert.deepEqual([faint.clears, faint.written.length > 5 && faint.written.every((entry) => entry.alpha === 1)], [[[0, 0, BG, 1, 0]], true], 'a context that comes in faint is set right before the canvas is cleared');
  const picture = (seconds) => { const out = drawn(seconds); return JSON.stringify([out.written, out.rects]); };
  assert.equal(picture(timeline.duration), picture(timeline.duration + 60), 'the still picture is the frame the animation rests on');
});
