// The lesson animation must replay the real functions: its trace is compared
// with the fixture the Python suite derives from solution.py and the practice
// files, its timeline must be a reading pace, and its scenes must stay
// consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, batches, teacher, teacherTwice, asShipped, read, readAnswer, byTheRule, wrong, several, listed, byPosition, toldByPosition, parts, X_NOTE, PANEL, BLOCK, CALL, W, H,
  DROP, CLOSE_IN, linesOf, widthOf, CHAR } from '../scenarios/match-batched-teacher-answers-by-id/visuals/byIdModel.js';
import { near as within, frame } from './helpers/lesson-motion.mjs';

const from = (relative) => new URL(`../scenarios/match-batched-teacher-answers-by-id/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(from('tickets.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(from('expected-trace.json'), 'utf8'));
const output = fs.readFileSync(from('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(from('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
// The scene without its motion: every part that is there stands in its place, as the still picture draws it.
const still = (seconds) => ({ ...scene(seconds), motion: undefined });
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const endOf = (kind) => beatOf(kind).start + beatOf(kind).duration - 0.01;
const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const SAYS = expected.says, LABELS = expected.labels, TICKETS = expected.tickets;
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
// The picture at rest at a moment, as the still picture draws it: every part that is there in its place, and no ring. The tests at the end of this file hold the motion.
const drawn = (seconds, of = scene) => { const out = recorder(); drawScene(out.ctx, { ...of(seconds), motion: undefined }); return out; };
// Places in the picture, worked out here. The three calls begin at 28, 318, and 608. In a call the id of a ticket
// stands at the left, what the teacher says 34 further, and what the ticket got 96 further. The head of a call
// read by position stands at 74 and its rows from 92 on, 16 apart; read by id the head stands at 206 and the rows
// from 224 on, a line that was left out at 290, and a call that asks again at 306.
const panelX = (place) => 28 + 290 * place;
const rowY = (block, which) => (block === 'shipped' ? 92 : 224) + 16 * which;
const at = (picture, x, y) => picture.written.filter((entry) => entry.x === x && entry.y === y).map((entry) => [entry.text, entry.color]);
const block = (picture, from_, to) => picture.written.filter((entry) => entry.y >= from_ && entry.y <= to).map((entry) => [entry.text, entry.x, entry.y, entry.color]);
const results = (picture) => picture.written.filter((entry) => entry.y > 376 && entry.y < 430);
// What the upper block must show: for every call the head, and for every ticket that has come its id, what the
// teacher says, and, when its row has been read, the line that it got by position.
function wantedShipped(ticketsShown, done) {
  const out = [];
  expected.shipped.calls.forEach((call, place) => {
    const shown = call.asked.filter((name) => TICKETS.findIndex(([other]) => other === name) < ticketsShown);
    if (!shown.length) return;
    out.push([done[place] > 0 ? `call ${place + 1} by position: ${call.lines.length} lines` : `call ${place + 1}`, panelX(place), 74, done[place] > 0 && call.lines.length !== call.asked.length ? RED : DIM]);
    shown.forEach((name, which) => {
      out.push([name, panelX(place), rowY('shipped', which), INK], [SAYS[name], panelX(place) + 34, rowY('shipped', which), DIM]);
      if (which < done[place]) {
        const got = which < call.lines.length ? call.lines[which] : null;
        out.push([got === null ? '(no label)' : got, panelX(place) + 96, rowY('shipped', which), got === SAYS[name] ? INK : RED]);
      }
    });
  });
  return out;
}
// What the lower block must show: the calls of the first round that have come, read by id.
function wantedRuled(callsShown, strays, againShown) {
  const out = [];
  expected.ruled.calls.slice(0, 3).forEach((call, place) => {
    if (place >= callsShown) return;
    out.push([`call ${place + 1} by id: ${call.lines.length} lines`, panelX(place), 206, DIM]);
    call.asked.forEach((name, which) => {
      const line = call.lines.find((one) => one.startsWith(`${name}: `));
      out.push([name, panelX(place), rowY('ruled', which), INK], [SAYS[name], panelX(place) + 34, rowY('ruled', which), DIM], [line ? line.slice(name.length + 2) : 'no line: asked again', panelX(place) + 96, rowY('ruled', which), line ? GREEN : INK]);
    });
    const stray = call.lines.filter((line) => !call.asked.some((name) => line.startsWith(`${name}: `)));
    if (stray.length && strays) out.push([`left out: ${stray.join(' / ')}`, panelX(place), 290, DIM]);
    expected.ruled.calls.slice(3, 3 + againShown).forEach((one, which) => { if (one.asked.some((name) => call.asked.includes(name))) out.push([`call ${4 + which}: ${one.lines.join(' / ')}`, panelX(place), 306, GREEN]); });
  });
  return out;
}
const sorted = (rows) => [...rows].sort((a, b) => (a[2] - b[2]) || (a[1] - b[1]) || (a[0] < b[0] ? -1 : 1));
const other = (changes) => { const given = { ...data, ...changes }; const traced = buildTrace(given); const line = buildTimeline(traced); return { given, traced, line, words: line.beats.map((beat) => beat.caption).join(' '), of: (seconds) => sceneAt(line, traced, given, seconds) }; };

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual([trace.shipped.calls.map((call) => call.lines.length), trace.shipped.wrong, Object.keys(trace.shipped.labels).length, trace.shipped.labels.t09, trace.ruled.calls.map((call) => call.asked.length), trace.ruled.wrong, trace.ruled.counts, trace.ruled.waiting,
    trace.practice.shipped.labels.t03, trace.practice.answer.labels.t03, trace.practice.shipped.wrong, trace.practice.answer.counts],
    [[4, 3, 5], 5, 11, 'Here are the labels:', [4, 4, 4, 1], 0, { calls: 4, asked: 13, strays: 1 }, [], 'billing', 'refund', 1, { calls: 3, asked: 9, strays: 2 }]);
  // The parts of the port, on seeded replies: both readers against readings made another way, and the reading by
  // position against a loop over places.
  const next = seeded(1311);
  const pick = (list) => list[Math.floor(next() * list.length)];
  for (let round = 0; round < 800; round += 1) {
    const batch = TICKETS.slice(0, Math.floor(next() * 9));
    const lines = [];
    const count = Math.floor(next() * (batch.length + 4));
    for (let line = 0; line < count; line += 1) {
      const name = batch.length && next() < 0.8 ? pick(batch)[0] : 'zz', label = next() < 0.85 ? pick(LABELS) : 'unsure';
      lines.push(next() < 0.9 ? `${name}: ${label}` : `${name} ${label}`);
    }
    const names = batch.map(([name]) => name);
    const good = lines.filter((line) => line.includes(': ')).map((line) => line.split(': ')).filter((cut) => cut.length === 2 && names.includes(cut[0]) && LABELS.includes(cut[1]));
    const firstOf = {}, all = {};
    for (const [name, label] of good) { if (!(name in firstOf)) firstOf[name] = label; (all[name] ||= new Set()).add(label); }
    const [found, strays] = read(batch, lines, LABELS), [answer, left] = readAnswer(batch, lines, LABELS);
    assert.deepEqual([found, strays], [firstOf, lines.length - Object.keys(firstOf).length], `read, round ${round}: ${lines.join(' | ')}`);
    assert.deepEqual([answer, lines.length - left], [Object.fromEntries(Object.entries(firstOf).filter(([name]) => all[name].size === 1)), Object.keys(answer).length], `the practice answer, round ${round}: ${lines.join(' | ')}`);
    const plain = lines.map((line) => line.split(' ').pop());
    const shipped = asShipped(batch, 4, (asked, call) => batches(plain, 4)[call] || []);
    assert.deepEqual(shipped.labels, Object.fromEntries(batches(batch, 4).flatMap((asked, call) => asked.map(([name], place) => [name, (batches(plain, 4)[call] || [])[place]]).filter(([, line]) => line !== undefined))), `by position, round ${round}`);
  }
  const ask = (batch, call, withIds) => teacher(data, batch, call, withIds);
  assert.deepEqual([batches([0, 1, 2, 3, 4], 2), batches([], 4), batches([1, 2], 5), teacher(data, TICKETS.slice(4, 8), 1, false), teacher(data, TICKETS.slice(4, 8), 1, true), teacher(data, TICKETS.slice(8), 2, true).slice(0, 2), teacher(data, [TICKETS[5]], 1, true),
    teacher(data, [TICKETS[5]], 3, true), teacher(data, [], 2, true), teacherTwice(data.practice, TICKETS.slice(0, 4), 0), teacherTwice(data.practice, [TICKETS[2]], 2), read(TICKETS.slice(4, 8), ['t07: billing', 'Here are the labels:', 't99: login', 't05: maybe', 't05 billing', 't08: refund', 't08: other', 't01: billing', '', 't06:login'], LABELS),
    readAnswer(TICKETS.slice(0, 4), ['t02: login', 't02: refund', 't02: login', 't03: refund'], LABELS), readAnswer(TICKETS.slice(0, 4), ['t02: login', 't02: login', 't02: maybe'], LABELS), wrong({ t01: 'login', t02: 'login' }, SAYS), wrong({}, SAYS),
    byTheRule(TICKETS, 4, 1, LABELS, ask).waiting, byTheRule([], 4, 3, LABELS, ask).counts],
    [[[0, 1], [2, 3], [4]], [], [[1, 2]], ['billing', 'billing', 'refund'], ['t05: billing', 't07: billing', 't08: refund'], ['Here are the labels:', 't09: login'], [], ['t06: login'], ['Here are the labels:'], ['t01: billing', 't02: login', 't03: billing', 't03: refund', 't04: other'],
      ['t03: refund'], [{ t07: 'billing', t08: 'refund' }, 8], [{ t03: 'refund' }, 3], [{ t02: 'login' }, 2], 1, 0, ['t06'], { calls: 0, asked: 0, strays: 0 }]);
  const second = byPosition(trace.shipped.calls[1], SAYS), third = byPosition(trace.shipped.calls[2], SAYS), part = parts(trace);
  assert.deepEqual([several(1, 'line', 'lines'), several(5, 'line', 'lines'), listed([]), listed(['t06']), listed(['t06', 't07']), listed(['t09', 't10', 't12']), second.rows.map((row) => row.got), second.wrong, second.none, second.lucky, third.wrong, third.none, third.lucky,
    byPosition(trace.shipped.calls[0], SAYS).lucky, part.first, part.missing, part.again.map((call) => call.asked), part.names, part.twice],
    ['1 line', '5 lines', '', 't06', 't06 and t07', 't09, t10, and t12', ['billing', 'billing', 'refund', null], ['t06', 't07'], ['t08'], [], ['t09', 't10', 't12'], [], ['t11'], [], 3, ['t06'], [['t06']], ['t06'], ['t03: billing', 't03: refund']]);
  // Other inputs, on which the words fall another way.
  const clean = other({ skips: {}, preface: {} }), both = other({ skips: { 1: 't06' }, preface: { 1: 'Here are the labels:' } }), head = other({ skips: { 0: 't01' }, preface: {} }), never = other({ skips: { 1: 't06', 3: 't06', 4: 't06' } });
  const two = other({ skips: { 1: 't06', 2: 't12' }, preface: {} }), same = other({ practice: { ...data.practice, twice: { 0: ['t03', 'refund'] } } });
  const end = (some) => drawn(999, some.of);
  assert.deepEqual([clean.traced.shipped.wrong, clean.traced.ruled.counts, clean.words.includes('Call 2: 4 lines for 4 tickets. Read in order, every label lands on its own ticket.'), clean.words.includes('Every ticket has its line. 12 of 12 tickets have a label, and 0 are not what the teacher said.'),
    results(end(clean)).slice(0, 2).map((entry) => entry.text), end(clean).written.filter((entry) => entry.color === RED && entry.y < 376).length, block(end(clean), 290, 306).length],
    [0, { calls: 3, asked: 12, strays: 0 }, true, true, ['by position: 12 of 12 tickets have a label, and 0 of them are not what the teacher said', 'by id: 12 of 12 have a label, 0 are not what the teacher said, 0 tickets were asked again'], 0, 0],
    'a teacher without a fault: both ways read it rightly, nothing above the results is red, nothing is left out, and nothing is asked again');
  assert.deepEqual([both.traced.shipped.calls[1].lines.length, both.traced.shipped.wrong, both.words.includes('Call 2: 4 lines for 4 tickets. t05 and t06 get a line that was not written for them. t07 and t08 are right only by luck.'), at(end(both), panelX(1), 74), at(end(both), panelX(1) + 96, 92),
    both.traced.ruled.wrong, both.traced.ruled.counts],
    [4, 2, true, [['call 2 by position: 4 lines', DIM]], [['Here are the labels:', RED]], 0, { calls: 4, asked: 13, strays: 1 }],
    'a ticket left out and a line that is no answer in one call: the count of lines is right, so nothing looks wrong, and every label has moved; by id the reading is still right');
  assert.deepEqual([head.words.includes('Call 1: 3 lines for 4 tickets. The reply does not say which ticket it left out. t01, t02, and t03 get a line that was not written for them, and t04 gets none.'), at(end(head), panelX(0), 306), at(end(head), panelX(0) + 96, 224),
    two.words.includes('Call 3: 3 lines for 4 tickets. The reply does not say which ticket it left out. t12 gets none.'), two.words.includes('t06 and t12 have no line, and nothing is guessed for them.'), two.traced.ruled.calls[3], at(end(two), panelX(1), 306), at(end(two), panelX(2), 306),
    results(end(two))[1].text],
    [true, [['call 4: t01: login', GREEN]].map(([text, color]) => [text.replace('login', SAYS.t01), color]), [['no line: asked again', INK]], true, true, { asked: ['t06', 't12'], lines: ['t06: login', 't12: other'] }, [['call 4: t06: login / t12: other', GREEN]], [['call 4: t06: login / t12: other', GREEN]],
      'by id: 12 of 12 have a label, 0 are not what the teacher said, 2 tickets were asked again'],
    'the first ticket of a call left out moves all three after it; two tickets of two calls are asked again together, and the call stands under both');
  assert.deepEqual([never.traced.ruled.waiting, never.traced.ruled.counts, never.words.includes('2 more calls ask again for what is missing. 11 of 12 tickets have a label, and 0 are not what the teacher said. t06 is given back without a label.'), at(end(never), panelX(1), 306), at(end(never), panelX(1), 322),
    results(end(never))[1].text, same.traced.practice.shipped.wrong, same.words.includes('Practice variation: no reply here says two things about one ticket, and both versions read the same.'), at(end(same), 28, 364), results(end(same))[2].text],
    [['t06'], { calls: 5, asked: 14, strays: 1 }, true, [['call 4: no line', GREEN]], [['call 5: no line', GREEN]], 'by id: 11 of 12 have a label, 0 are not what the teacher said, 1 ticket was asked again, and t06 was given back', 0, true,
      [['practice: no reply says two things about one ticket', AMBER]], 'practice: an id with two labels: the first is taken as shipped (0 wrong); the answer asks again (0 wrong)'],
    'a ticket that never gets a line is asked three times and given back; a ticket written twice with one label is no conflict');
  for (const some of [clean, both, head, never, two, same]) {
    assert.ok(!/undefined|null|NaN/.test(some.words), some.words);
    for (let t = 0; t <= some.line.duration; t += 1.7) assert.ok(drawn(t, some.of).written.every((entry) => !/undefined|null|NaN/.test(entry.text)));
  }
  assert.deepEqual([data.size, data.rounds, data.tickets.length, data.skips, data.preface, data.practice.twice, data.says.t06], [4, 3, 12, { 1: 't06' }, { 2: 'Here are the labels:' }, { 0: ['t03', 'billing'] }, 'login'], 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['start', 'first', 'second', 'third', 'ids', 'again', 'practice']);
});

test('captions state the measured results, in the numbers the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['Orbit asks its teacher about 12 tickets, 4 in a call, and wants one line for each.', 'Call 1: 4 lines for 4 tickets. Read in order, every label lands on its own ticket.',
    'Call 2: 3 lines for 4 tickets. The reply does not say which ticket it left out. t06 and t07 get a line that was not written for them, and t08 gets none.',
    'Call 3: 5 lines for 4 tickets. The reply does not say which line is no answer. t09, t10, and t12 get a line that was not written for them. t11 is right only by luck.',
    'With the rule every line carries the id of its ticket, and a label is taken by that id. t06 has no line, and nothing is guessed for it.',
    '1 line without an id of the call is left out. 1 more call asks again for what is missing. 12 of 12 tickets have a label, and 0 are not what the teacher said.',
    'one reply says t03: billing, and then t03: refund. As the practice file is written, the first line is taken: 1 wrong. The answer takes neither and asks again: 0 wrong.']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ['as shipped: 3 calls, 11 of 12 tickets have a label, and 5 of the 11 are not what the teacher said', 'the rule: 4 calls, 12 of 12 tickets have a label, and 0 are not what the teacher said', 't06     login             billing               login',
    't08     refund            (no label)            refund', 't09     login             Here are the labels:  login', 'the rule asked 1 ticket again, and left out 1 line that was no answer', 't06: I cannot sign in on my phone\nOK']) assert.ok(output.includes(printed), printed);
  assert.equal(practiceOutput, '8 of 8 tickets have a label, and 0 are not what the teacher said\nt03 was asked again, and has the label refund\n3 calls, 1 ticket asked again\nOK\n');
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('read by position, a reply that is a line short moves every label after the gap, and one with a line too many moves them all', () => {
  const start = drawn(endOf('start'));
  assert.deepEqual(sorted(block(start, 70, 150)), sorted(wantedShipped(12, [0, 0, 0])), 'twelve tickets in three calls, each with what the teacher says about it, and no line of a reply yet');
  assert.deepEqual([at(start, 28, 74), at(start, 28, 92), at(start, 62, 92), at(start, 124, 92), block(start, 200, 330).length], [[['call 1', DIM]], [['t01', INK]], [['billing', DIM]], [], 0]);
  const some = beatOf('start').start + 0.3 + 0.8;
  assert.deepEqual([scene(some).tickets, sorted(block(drawn(some), 70, 150))], [6, sorted(wantedShipped(6, [0, 0, 0]))], 'the tickets come one after another');
  const first = drawn(endOf('first'));
  assert.deepEqual(sorted(block(first, 70, 150)), sorted(wantedShipped(12, [4, 0, 0])), 'the first call: four lines for four tickets');
  assert.deepEqual([at(first, 28, 74), [0, 1, 2, 3].map((which) => at(first, 124, rowY('shipped', which))[0])], [[['call 1 by position: 4 lines', DIM]], [['billing', INK], ['login', INK], ['refund', INK], ['other', INK]]]);
  const half = beatOf('second').start + 0.4 + 0.7;
  assert.deepEqual([scene(half).shipped, sorted(block(drawn(half), 70, 150))], [[4, 2, 0], sorted(wantedShipped(12, [4, 2, 0]))], 'the rows of a call are read one after another');
  const second = drawn(endOf('second'));
  assert.deepEqual(sorted(block(second, 70, 150)), sorted(wantedShipped(12, [4, 4, 0])));
  assert.deepEqual([at(second, 318, 74), [0, 1, 2, 3].map((which) => at(second, 414, rowY('shipped', which))[0]), [0, 1, 2, 3].map((which) => at(second, 352, rowY('shipped', which))[0][0])],
    [[['call 2 by position: 3 lines', RED]], [['billing', INK], ['billing', RED], ['refund', RED], ['(no label)', RED]], ['billing', 'login', 'billing', 'refund']],
    'three lines for four tickets: t06 has the label of t07, t07 the label of t08, and t08 has none');
  const third = drawn(endOf('third'));
  assert.deepEqual(sorted(block(third, 70, 150)), sorted(wantedShipped(12, [4, 4, 4])));
  assert.deepEqual([at(third, 608, 74), [0, 1, 2, 3].map((which) => at(third, 704, rowY('shipped', which))[0]), results(third).map((entry) => [entry.text, entry.color]), results(drawn(beatOf('third').start + 2.6)).length],
    [[['call 3 by position: 5 lines', RED]], [['Here are the labels:', RED], ['login', RED], ['refund', INK], ['refund', RED]], [['by position: 11 of 12 tickets have a label, and 5 of them are not what the teacher said', RED]], 0],
    'five lines for four tickets: the line that is no answer is stored for t09, and t11 is right because t10 has the same label');
  assert.deepEqual([PANEL, BLOCK, CALL, panelX(2) + 96 + 20 * 6.3 * 1.1 < W, 28 + 96 + 20 * 6.3 * 1.1 < panelX(1), 34 + 7 * 6.3 * 1.1 < 96, 92 + 3 * 16 < 206 - 20],
    [{ left: 28, step: 290, says: 34, got: 96 }, { shipped: 74, ruled: 206, row: 16, first: 18, strays: 84, again: 100 }, { y: 364 }, true, true, true, true]);
});

test('read by id, every label lands on its ticket, the ticket without a line is asked again, and the line without an id is left out', () => {
  assert.equal(block(drawn(endOf('third')), 200, 330).length, 0);
  const one = beatOf('ids').start + 0.4 + 0.5;
  assert.deepEqual([scene(one).ruled, sorted(block(drawn(one), 200, 330))], [1, sorted(wantedRuled(1, false, 0))], 'the calls come one after another');
  const ids = drawn(endOf('ids'));
  assert.deepEqual(sorted(block(ids, 200, 330)), sorted(wantedRuled(3, false, 0)), 'three calls read by id: eleven labels in green, each what the teacher says');
  assert.deepEqual([at(ids, 318, 206), [0, 1, 2, 3].map((which) => at(ids, 414, rowY('ruled', which))[0]), [0, 1, 2, 3].map((which) => at(ids, 704, rowY('ruled', which))[0]), at(ids, 608, 206), at(ids, 608, 290), at(ids, 318, 306)],
    [[['call 2 by id: 3 lines', DIM]], [['billing', GREEN], ['no line: asked again', INK], ['billing', GREEN], ['refund', GREEN]], [['login', GREEN], ['refund', GREEN], ['refund', GREEN], ['other', GREEN]], [['call 3 by id: 5 lines', DIM]], [], []],
    't06 has no line and gets no label from this call; in the third call the four labels stand on their own tickets though the reply has five lines');
  const early = beatOf('again').start + 1.0;
  assert.deepEqual([sorted(block(drawn(early), 200, 330)), scene(early).again], [sorted(wantedRuled(3, true, 0)), 0], 'first the line that was left out is named');
  const again = drawn(endOf('again'));
  assert.deepEqual(sorted(block(again, 200, 330)), sorted(wantedRuled(3, true, 1)));
  assert.deepEqual([at(again, 608, 290), at(again, 318, 306), results(again).map((entry) => [entry.text, entry.color])[1], results(drawn(beatOf('again').start + 2.6)).length],
    [[['left out: Here are the labels:', DIM]], [['call 4: t06: login', GREEN]], ['by id: 12 of 12 have a label, 0 are not what the teacher said, 1 ticket was asked again', GREEN], 1],
    'the fourth call asks t06 alone, and stands under the call that left it out');
  assert.deepEqual(sorted(block(again, 70, 150)), sorted(wantedShipped(12, [4, 4, 4])), 'the upper block stays as it was');
});

test('the practice line shows a reply that says two things about one ticket', () => {
  assert.deepEqual([at(drawn(endOf('again')), 28, 364), at(drawn(beatOf('practice').start + 0.3), 28, 364)], [[], []]);
  const practice = drawn(endOf('practice'));
  assert.deepEqual([at(practice, 28, 364), results(practice).map((entry) => [entry.text, entry.color])[2], results(drawn(beatOf('practice').start + 2.4)).length],
    [[['practice: one reply says t03: billing, and then t03: refund', AMBER]], ['practice: an id with two labels: the first is taken as shipped (1 wrong); the answer asks again (0 wrong)', AMBER], 2]);
  assert.deepEqual([expected.practice.shipped.calls[0].lines, expected.practice.shipped.labels.t03, expected.practice.answer.calls.map((call) => call.asked)[2], expected.practice.answer.labels.t03, expected.practice.says.t03],
    [['t01: billing', 't02: login', 't03: billing', 't03: refund', 't04: other'], 'billing', ['t03'], 'refund', 'refund']);
});

test('the steps come in order: the tickets, three calls by position, the calls by id, the call that asks again, and the practice variation', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where = `at ${t.toFixed(2)}`;
    assert.ok([now.tickets, ...now.shipped, now.ruled, now.again].every((count) => Number.isInteger(count) && count >= 0) && now.tickets <= 12 && now.shipped.every((count) => count <= 4) && now.ruled <= 3 && now.again <= 1, where);
    if (now.shipped[0] > 0) assert.equal(now.tickets, 12, where);
    if (now.shipped[1] > 0) assert.equal(now.shipped[0], 4, where);
    if (now.shipped[2] > 0) assert.equal(now.shipped[1], 4, where);
    if (now.shippedLine > 0) assert.equal(now.shipped[2], 4, where);
    if (now.ruled > 0) assert.equal(now.shippedLine, 1, where);
    if (now.strays > 0) assert.equal(now.ruled, 3, where);
    if (now.again > 0) assert.equal(now.strays, 1, where);
    if (now.ruleLine > 0) assert.equal(now.again, 1, where);
    if (now.practice > 0) assert.equal(now.ruleLine, 1, where);
    if (now.practiceLine > 0) assert.equal(now.practice, 1, where);
  }
  // At every moment the picture agrees with itself: both blocks show what the fixture of the Python run says for the
  // parts that the scene counts, and each result stands with its step.
  for (let t = 0; t <= timeline.duration; t += 0.1) {
    const picture = drawn(t);
    const now = scene(t);
    const where = `at ${t.toFixed(1)}`;
    assert.deepEqual(sorted(block(picture, 70, 150)), sorted(wantedShipped(now.tickets, now.shipped)), where);
    assert.deepEqual(sorted(block(picture, 200, 330)), sorted(wantedRuled(now.ruled, now.strays > 0, now.again)), where);
    assert.deepEqual([at(picture, 28, 364).length, results(picture).length], [now.practice > 0 ? 1 : 0, (now.shippedLine > 0 ? 1 : 0) + (now.ruleLine > 0 ? 1 : 0) + (now.practiceLine > 0 ? 1 : 0)], where);
  }
});

test('the final scene holds both blocks, the practice line, and the three results, and drawScene runs against a bare 2D context at sampled moments', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  const fields = (now) => [now.tickets, ...now.shipped, now.shippedLine, now.ruled, now.strays, now.again, now.ruleLine, now.practice, now.practiceLine];
  assert.deepEqual(fields(end), [12, 4, 4, 4, 1, 3, 1, 1, 1, 1, 1]);
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    const values = fields(now);
    if (before) values.forEach((value, index) => assert.ok(value >= before[index] - 1e-9, `nothing is taken back at ${t}`));
    assert.ok(now.caption.length > 20);
    before = values;
  }
  const { ctx, calls, written } = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, still(t));
  written.length = 0;
  drawScene(ctx, still(timeline.duration));
  assert.deepEqual([...calls].sort(), ['fillRect', 'fillText'], 'at rest nothing but boxes and texts');
  const moving = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.05) drawScene(moving.ctx, scene(t));
  assert.deepEqual([...moving.calls].sort(), ['beginPath', 'fillRect', 'fillText', 'measureText', 'rect', 'stroke'], 'in motion the rings are drawn too, each as wide as the canvas measures its text');
  const said = written.map((entry) => entry.text);
  for (const text of ['several tickets in one call: which line of the reply belongs to which ticket?', 'the same replies of the teacher, read by position above and by id below', 'by position: 11 of 12 tickets have a label, and 5 of them are not what the teacher said',
    'by id: 12 of 12 have a label, 0 are not what the teacher said, 1 ticket was asked again', 'practice: an id with two labels: the first is taken as shipped (1 wrong); the answer asks again (0 wrong)', 'what the teacher says', 'not what the teacher said', 'taken by its id',
    'practice: an id twice']) assert.ok(said.includes(text), text);
  assert.deepEqual(written.filter((entry) => entry.y > 376 && entry.y < 430).map((entry) => [entry.color, entry.x, entry.y]), [[RED, X_NOTE, 386], [GREEN, X_NOTE, 404], [AMBER, X_NOTE, 422]]);
  const last = drawn(timeline.duration);
  assert.deepEqual([last.rects.map((rect) => [rect.x, rect.y, rect.w, rect.h, rect.color]), last.written.filter((entry) => entry.y === 451).map((entry) => [entry.text, entry.x, entry.color])],
    [[[29, 444, 18, 6, DIM], [240, 444, 18, 6, RED], [470, 444, 18, 6, GREEN], [640, 444, 18, 6, AMBER]], [['what the teacher says', 54, DIM], ['not what the teacher said', 265, DIM], ['taken by its id', 495, DIM], ['practice: an id twice', 665, DIM]]], 'the key');
  assert.deepEqual([last.written.filter((entry) => entry.y < 60).map((entry) => [entry.x, entry.y, entry.color]), last.written.every((entry) => entry.alpha === 1), 665 + 21 * 6.3 * 1.1 < W, 495 + 15 * 6.3 * 1.1 < 640, 265 + 25 * 6.3 * 1.1 < 470, 54 + 21 * 6.3 * 1.1 < 240,
    last.written.filter((entry) => entry.color === RED && entry.y < 150).length, last.written.filter((entry) => entry.color === GREEN && entry.y > 200 && entry.y < 330).length],
    [[[28, 30, INK], [28, 50, DIM]], true, true, true, true, true, 8, 12], 'in the upper block two heads and six labels are red; in the lower block eleven labels and the fourth call are green');
  const picture = (seconds) => { const out = drawn(seconds); return JSON.stringify([out.written, out.rects]); };
  assert.equal(picture(timeline.duration), picture(timeline.duration + 60), 'the still picture is the frame the animation rests on');
});

// ---------------------------------------------------------------- motion

const drawnAt = (seconds, of = scene) => frame(W, H, of, drawScene, seconds);
const restingAt = (seconds, of = scene) => frame(W, H, (moment) => ({ ...of(moment), motion: undefined }), drawScene, seconds);
// Every 0.02 s of a step, and its very last moment.
const momentsOf = (beat, of = scene) => {
  const out = [];
  for (let t = beat.start; t < beat.start + beat.duration - 1e-6; t += 0.02) out.push([t, drawnAt(t, of)]);
  out.push([beat.start + beat.duration - 1e-6, drawnAt(beat.start + beat.duration - 1e-6, of)]);
  return out;
};
// A moment, counted from the start of a step.
const when = (kind, seconds) => beatOf(kind).start + seconds;
const oneWay = (values, what) => values.forEach((value, step) => step === 0 || assert.ok(value >= values[step - 1] - 1e-9, `${what} only goes one way`));
const howMany = (values) => new Set(values.map((value) => value.toFixed(2))).size;
// An eased run, sampled every 0.02 s: the steps from one frame to the next rise to one peak and then fall, with no
// jump at either end, and the first and the last step are small beside the largest: it starts slowly and settles
// slowly, which a run at an even pace does not.
const smooth = (values, what) => {
  const steps = values.slice(1).map((value, k) => value - values[k]);
  const peak = steps.indexOf(Math.max(...steps));
  steps.forEach((step, k) => k === 0 || assert.ok(k <= peak ? step >= steps[k - 1] - 1e-9 : step <= steps[k - 1] + 1e-9, `${what} runs smoothly, with no jump`));
  const moving = steps.filter((step) => step > 1e-9);
  assert.ok(moving.length >= 5 && moving[0] < steps[peak] / 2 && moving.at(-1) < steps[peak] / 2, `${what} starts slowly and settles slowly`);
};
// One part through the moments of a step: when it is drawn, and how.
const track = (moments, pick) => moments.map(([t, picture]) => [t, pick(picture)]).filter(([, item]) => item);
// Every moment of a part, drawn in one colour.
const inColour = (items, color, what) => { assert.ok(items.length > 0 && items.every(([, item]) => item.color === color), `${what} is drawn in its colour`); return items; };
// A text that rises DROP px into its place (or, with `above`, drops into it) and settles there `soon` seconds after
// coming in, no sooner and no later, fading in as it comes; gives when it was first drawn.
const settlesOn = (items, rest, what, above = false, soon = 0.4) => {
  const values = items.map(([, item]) => item.y);
  assert.ok(values.length > 0, `${what} is drawn`);
  oneWay(above ? values : values.map((y) => -y), what);
  assert.ok(howMany(values) >= 5 && within(values[0], rest + (above ? -DROP : DROP), 1) && within(values.at(-1), rest), `${what} comes ${DROP} px into place`);
  smooth(above ? values : values.map((y) => -y), what);
  assert.ok(within(items.find(([, item]) => within(item.y, rest))[0] - items[0][0], soon, 0.03), `${what} is in place ${soon} seconds after coming in, no sooner and no later`);
  const alphas = items.map(([, item]) => item.alpha);
  oneWay(alphas, `${what}, fading in`);
  assert.ok(alphas[0] < 0.2 && alphas.at(-1) === 1, `${what} fades in as it comes`);
  return items[0][0];
};
// A text anywhere from DROP px under its place (or, with `above`, over it).
const textOf = (text, x, y, above = false) => (picture) => picture.texts.find((item) => item.alpha > 0 && item.text === text && within(item.x, x, 1e-6) && (above ? item.y <= y && item.y >= y - DROP : item.y >= y && item.y <= y + DROP));
// A ring that closes in on its box from CLOSE_IN px out in 0.3 seconds, and then fades in 0.4 more; gives when it came.
const closesOn = (moments, color, box, what) => {
  const own = (picture) => picture.paths.find((item) => item.kind === 'stroke' && item.color === color && item.alpha > 0 && within((item.box[0] + item.box[2]) / 2, box[0] + box[2] / 2, 1e-6)
    && within((item.box[1] + item.box[3]) / 2, box[1] + box[3] / 2, 1e-6) && within(item.box[3] - item.box[1] - (item.box[2] - item.box[0]), box[3] - box[2], 1e-6));
  const items = moments.map(([t, picture]) => [t, own(picture)]).filter(([, item]) => item);
  const widths = items.map(([, item]) => item.box[2] - item.box[0]);
  assert.ok(widths.length > 0, `${what} is ringed`);
  oneWay(widths.map((w) => -w), `the ring on ${what}`);
  assert.ok(howMany(widths) >= 5 && within(widths[0], box[2] + 2 * CLOSE_IN, 0.6) && within(widths.at(-1), box[2], 1e-6), `the ring on ${what} is seen closing in`);
  smooth(widths.map((w) => -w), `the ring on ${what}`);
  assert.ok(within(items.find(([, item]) => within(item.box[2] - item.box[0], box[2], 1e-6))[0] - items[0][0], 0.29, 0.03), `the ring on ${what} closes in 0.3 seconds`);
  const alphas = items.filter(([, item]) => within(item.box[2] - item.box[0], box[2], 1e-6)).map(([, item]) => item.alpha);
  oneWay(alphas.map((alpha) => -alpha), `the ring on ${what}, fading`);
  assert.ok(alphas[0] === 1 && alphas.at(-1) < 0.1, `the ring on ${what} fades once it has closed`);
  assert.ok(within(items.at(-1)[0] - items[0][0], 0.73, 0.03), `the ring on ${what} is gone 0.75 seconds after it came`);
  return items[0][0];
};
// The rings of a step, each counted once: by its colour and its middle.
const ringsOf = (moments) => {
  const seen = [];
  for (const [, picture] of moments) {
    for (const item of picture.paths) {
      if (item.kind !== 'stroke' || item.alpha <= 0) continue;
      const x = (item.box[0] + item.box[2]) / 2, y = (item.box[1] + item.box[3]) / 2;
      if (!seen.some((one) => one.color === item.color && Math.abs(one.x - x) < 0.5 && Math.abs(one.y - y) < 0.5)) seen.push({ color: item.color, x, y });
    }
  }
  return seen;
};
// Worked out here, where the canvas cannot measure and a sign of a 10.5 px text is 6.3 px wide: the box of a part of
// a text, 2 px out, from its top (9 px over its foot) to a little under its foot; and the box of the rows of a call
// read by position, 3 px out, from its first id to the end of the longest of what the teacher says, and from the top
// of its first row to under its last.
const partBox = (x, y, before, text) => [x + [...before].length * 6.3 - 2, y - 9 - 2, [...text].length * 6.3 + 4, 11 + 4];
const rowsBox = (call, rows, longest) => [panelX(call) - 3, 92 - 9 - 3, 34 + [...longest].length * 6.3 + 6, 16 * (rows - 1) + 11 + 6];

test('in motion the tickets come one after another, 0.15 seconds apart: the id of each rises into its row and what the teacher says about it a tenth of a second later, the head of each call drops in with its first ticket, and a white ring closes on the four tickets of each call once they are in', () => {
  const moments = momentsOf(beatOf('start'));
  TICKETS.forEach(([name], place) => {
    const call = Math.floor(place / 4), y = rowY('shipped', place % 4), from = 0.3 + 0.15 * place;
    assert.ok(within(settlesOn(inColour(track(moments, textOf(name, panelX(call), y)), INK, `the id ${name}`), y, `the id ${name}`), when('start', from), 0.03), `${name} comes ${from.toFixed(2)} seconds into the step`);
    assert.ok(within(settlesOn(inColour(track(moments, textOf(SAYS[name], panelX(call) + 34, y)), DIM, `what the teacher says about ${name}`), y, `what the teacher says about ${name}`), when('start', from + 0.1), 0.03), 'a tenth of a second after its id');
  });
  [0, 1, 2].forEach((call) => assert.ok(within(settlesOn(inColour(track(moments, textOf(`call ${call + 1}`, panelX(call), 74, true)), DIM, `the head of call ${call + 1}`), 74, `the head of call ${call + 1}`, true), when('start', 0.3 + 0.6 * call), 0.03), 'with the first ticket of its call'));
  const rung = [['billing', 0], ['billing', 1], ['refund', 2]].map(([longest, call]) => closesOn(moments, INK, rowsBox(call, 4, longest), `the four tickets of call ${call + 1}`));
  assert.ok([1.25, 1.85, 2.45].every((seconds, call) => within(rung[call], when('start', seconds), 0.03)), 'each call once what the teacher says about its last ticket is in');
  assert.ok(moments.every(([, picture]) => picture.texts.every((item) => item.y < 60 || item.y > 440 || (item.y <= 150 && [0, 34].some((dx) => [0, 1, 2].some((call) => within(item.x, panelX(call) + dx, 1e-6)))))),
    'nothing yet of what a ticket got, nor of the calls by id');
  assert.equal(ringsOf(moments).length, 3, 'three rings in this step');
});

// A call read by position, in a step of its own: its head, which now counts its lines, drops in 0.4 seconds into the
// step, where the head as it was stood until then, and the line that each row gets rises in, one row after another
// over `span` seconds; a ring closes on each line that the step points at as it lands, and then on the head.
function readBy(kind, call, head, headColor, span, lines, rings, headRing) {
  const moments = momentsOf(beatOf(kind));
  const x = panelX(call), count = lines.length;
  assert.ok(within(settlesOn(inColour(track(moments, textOf(head, x, 74, true)), headColor, `the head of call ${call + 1} read by position`), 74, `the head of call ${call + 1} read by position`, true), when(kind, 0.4), 0.03), 'the head comes as the call is read');
  assert.ok(within(track(moments, (picture) => picture.texts.find((item) => item.text === `call ${call + 1}` && item.alpha > 0)).at(-1)[0], when(kind, 0.4), 0.03), 'the head as it was stands until then');
  lines.forEach(([text, color], which) => {
    const y = rowY('shipped', which);
    assert.ok(within(settlesOn(inColour(track(moments, textOf(text, x + 96, y)), color, `the line of row ${which + 1} of call ${call + 1}`), y, `the line of row ${which + 1} of call ${call + 1}`), when(kind, 0.4 + span * which / count), 0.03), 'one row after another');
  });
  rings.forEach(([color, which]) => assert.ok(within(closesOn(moments, color, partBox(x + 96, rowY('shipped', which), '', lines[which][0]), `the line of row ${which + 1} of call ${call + 1}`), when(kind, 0.4 + span * which / count + 0.4), 0.03), 'rung as it lands'));
  assert.ok(within(closesOn(moments, headRing, partBox(x, 74, '', head), `the head of call ${call + 1}`), when(kind, 0.4 + span * (count - 1) / count + 0.7), 0.03), 'then the head');
  return moments;
}

test('in motion call 1 is read by position: its head, which now counts its lines, drops in, the line that each ticket gets rises in, one row after another, 0.3 seconds apart, and a white ring closes on each as it lands, since every label lands on its own ticket, and then one on the head', () => {
  const moments = readBy('first', 0, 'call 1 by position: 4 lines', DIM, 1.2, [['billing', INK], ['login', INK], ['refund', INK], ['other', INK]], [[INK, 0], [INK, 1], [INK, 2], [INK, 3]], INK);
  assert.ok(moments.every(([, picture]) => !picture.texts.some((item) => within(item.x, 414, 1e-6) || within(item.x, 704, 1e-6))), 'the other calls are not read yet');
  assert.equal(ringsOf(moments).length, 5, 'five rings in this step');
});

test('in motion call 2 is read by position, 0.4 seconds a row: its head drops in in red, three lines for four tickets, a red ring closes on each line that was not written for its ticket as it lands, and on the ticket that gets none, and then one on the head', () => {
  const moments = readBy('second', 1, 'call 2 by position: 3 lines', RED, 1.6, [['billing', INK], ['billing', RED], ['refund', RED], ['(no label)', RED]], [[RED, 1], [RED, 2], [RED, 3]], RED);
  assert.ok(moments.every(([, picture]) => !picture.texts.some((item) => within(item.x, 704, 1e-6))), 'call 3 is not read yet');
  assert.equal(ringsOf(moments).length, 4, 'four rings in this step');
});

test('in motion call 3 is read by position: its head drops in in red, five lines for four tickets; red rings close on the lines that were not written for their tickets, a white one on the line that is right only by luck, and then one on the head; the result by position rises in, and a red ring closes on how many labels are not what the teacher said', () => {
  const moments = readBy('third', 2, 'call 3 by position: 5 lines', RED, 1.6, [['Here are the labels:', RED], ['login', RED], ['refund', INK], ['refund', RED]], [[RED, 0], [RED, 1], [INK, 2], [RED, 3]], RED);
  const line = 'by position: 11 of 12 tickets have a label, and 5 of them are not what the teacher said';
  assert.ok(within(settlesOn(inColour(track(moments, textOf(line, 28, 386)), RED, 'the result by position'), 386, 'the result by position', false, 0.5), when('third', 2.8), 0.03), 'the result comes once the call is read');
  assert.ok(within(closesOn(moments, RED, partBox(28, 386, 'by position: 11 of 12 tickets have a label, and ', '5 of them are not what the teacher said'), 'how many labels are not what the teacher said'), when('third', 3.4), 0.03), 'and is rung');
  assert.equal(ringsOf(moments).length, 6, 'six rings in this step');
});

test('in motion the calls are read by id, one after another, 0.8 seconds apart: the head of each drops in, its rows rise in a tenth of a second apart, and the label that each row gets by its id rises in after it; a white ring closes on the ticket without a line, and green rings on each label that by position was not what the teacher said, as it lands on its own ticket', () => {
  const moments = momentsOf(beatOf('ids'));
  [['call 1 by id: 4 lines', ['billing', 'login', 'refund', 'other']], ['call 2 by id: 3 lines', ['billing', null, 'billing', 'refund']], ['call 3 by id: 5 lines', ['login', 'refund', 'refund', 'other']]].forEach(([head, labels], call) => {
    const from = 0.4 + 0.8 * call, x = panelX(call);
    assert.ok(within(settlesOn(inColour(track(moments, textOf(head, x, 206, true)), DIM, `the head ${head}`), 206, `the head ${head}`, true), when('ids', from), 0.03), `call ${call + 1} comes ${from.toFixed(1)} seconds into the step`);
    labels.forEach((label, which) => {
      const [name] = TICKETS[4 * call + which], y = rowY('ruled', which), row = from + 0.1 * which;
      assert.ok(within(settlesOn(inColour(track(moments, textOf(name, x, y)), INK, `the id ${name} read by id`), y, `the id ${name} read by id`), when('ids', row), 0.03), 'a tenth of a second after the row before it');
      assert.ok(within(settlesOn(inColour(track(moments, textOf(SAYS[name], x + 34, y)), DIM, `what the teacher says about ${name}, read by id`), y, `what the teacher says about ${name}, read by id`), when('ids', row), 0.03), 'with its id');
      assert.ok(within(settlesOn(inColour(track(moments, textOf(label ?? 'no line: asked again', x + 96, y)), label ? GREEN : INK, `the label of ${name} by id`), y, `the label of ${name} by id`), when('ids', row + 0.15), 0.03), 'after its row');
    });
  });
  const rung = [[INK, 1, 1, 'no line: asked again'], [GREEN, 1, 2, 'billing'], [GREEN, 1, 3, 'refund'], [GREEN, 2, 0, 'login'], [GREEN, 2, 1, 'refund'], [GREEN, 2, 3, 'other']]
    .map(([color, call, which, text]) => [closesOn(moments, color, partBox(panelX(call) + 96, rowY('ruled', which), '', text), `the label of ${TICKETS[4 * call + which][0]} by id`), 0.4 + 0.8 * call + 0.1 * which + 0.55]);
  assert.ok(rung.every(([came, seconds]) => within(came, when('ids', seconds), 0.03)), 'each as it lands');
  assert.equal(ringsOf(moments).length, 6, 'six rings in this step');
});

test('in motion the line without an id rises in under its call as left out, and a white ring closes on it; the call that asks again rises in under the call of its ticket, and a green ring closes on it; the result by id rises in, and green rings close on how many tickets have a label and on how many are not what the teacher said', () => {
  const moments = momentsOf(beatOf('again'));
  assert.ok(within(settlesOn(inColour(track(moments, textOf('left out: Here are the labels:', 608, 290)), DIM, 'the line left out'), 290, 'the line left out', false, 0.5), when('again', 0.3), 0.03), 'first the line left out');
  assert.ok(within(closesOn(moments, INK, partBox(608, 290, 'left out: ', 'Here are the labels:'), 'the line left out'), when('again', 0.9), 0.03), 'rung once it is in');
  assert.ok(within(settlesOn(inColour(track(moments, textOf('call 4: t06: login', 318, 306)), GREEN, 'the call that asks again'), 306, 'the call that asks again'), when('again', 1.2), 0.03), 'then the call that asks again');
  assert.ok(within(closesOn(moments, GREEN, partBox(318, 306, '', 'call 4: t06: login'), 'the call that asks again'), when('again', 1.6), 0.03), 'rung as it lands');
  const line = 'by id: 12 of 12 have a label, 0 are not what the teacher said, 1 ticket was asked again';
  assert.ok(within(settlesOn(inColour(track(moments, textOf(line, 28, 404)), GREEN, 'the result by id'), 404, 'the result by id', false, 0.5), when('again', 2.8), 0.03), 'then the result by id');
  const rung = [['by id: ', '12 of 12 have a label'], ['by id: 12 of 12 have a label, ', '0 are not what the teacher said']].map(([before, text]) => closesOn(moments, GREEN, partBox(28, 404, before, text), text));
  assert.ok(within(rung[0], when('again', 3.3), 0.03) && within(rung[1], when('again', 3.6), 0.03), 'one after the other');
  assert.equal(ringsOf(moments).length, 4, 'four rings in this step');
});

test('in motion the reply of the practice variation rises in, and amber rings close on its two lines for one ticket; the result of the practice variation rises in, and amber rings close on how many labels are wrong each way', () => {
  const moments = momentsOf(beatOf('practice'));
  assert.ok(within(settlesOn(inColour(track(moments, textOf('practice: one reply says t03: billing, and then t03: refund', 28, 364)), AMBER, 'the reply of the practice variation'), 364, 'the reply of the practice variation', false, 0.5), when('practice', 0.4), 0.03), 'first the reply');
  const line = 'practice: an id with two labels: the first is taken as shipped (1 wrong); the answer asks again (0 wrong)';
  assert.ok(within(settlesOn(inColour(track(moments, textOf(line, 28, 422)), AMBER, 'the result of the practice variation'), 422, 'the result of the practice variation', false, 0.5), when('practice', 2.6), 0.03), 'then the result');
  const rung = [[364, 'practice: one reply says ', 't03: billing'], [364, 'practice: one reply says t03: billing, and then ', 't03: refund'], [422, 'practice: an id with two labels: the first is taken as shipped ', '(1 wrong)'],
    [422, 'practice: an id with two labels: the first is taken as shipped (1 wrong); the answer asks again ', '(0 wrong)']].map(([y, before, text]) => closesOn(moments, AMBER, partBox(28, y, before, text), text));
  assert.ok([1.0, 1.4, 3.2, 3.5].every((seconds, k) => within(rung[k], when('practice', seconds), 0.03)), 'one after another');
  assert.equal(ringsOf(moments).length, 4, 'four rings in this step');
});

test('every step ends on the picture at rest: no ring is left, every part is either not there yet or in place, and the frame is the one drawn without motion', () => {
  assert.deepEqual([DROP, CLOSE_IN, CHAR], [8, 6, 6.3], 'a part comes 8 px into its place, a ring closes in from 6 px out, and a sign is counted 6.3 px wide');
  const picture = (out) => JSON.stringify([out.rects, out.strokes, out.texts, out.paths]);
  for (const beat of timeline.beats) {
    const end = beat.start + beat.duration - 1e-6;
    const { motion } = scene(end);
    assert.deepEqual(motion.rings, [], `${beat.kind}: no ring`);
    const values = [...motion.ids, ...motion.says, ...motion.heads, ...motion.read.flatMap((one) => [one.head, ...one.rows]), ...motion.ruled.flatMap((one) => [one.head, ...one.rows, ...one.got]), ...motion.again, ...Object.values(motion.texts)];
    assert.ok(values.length === 12 + 12 + 3 + 15 + 27 + 1 + 5 && values.every((value) => value === 0 || value === 1), `${beat.kind}: every part is either not there yet or in place`);
    assert.equal(picture(drawnAt(end)), picture(restingAt(end)), `${beat.kind}: the moving picture ends on the picture at rest`);
  }
  const lines = linesOf(trace);
  assert.deepEqual([lines, ...Object.values(lines).map((pieces) => pieces.join(''))],
    [{ practice: ['practice: one reply says ', 't03: billing', ', and then ', 't03: refund'], shipped: ['by position: ', '11 of 12 tickets have a label', ', and ', '5 of them are not what the teacher said'],
      rule: ['by id: ', '12 of 12 have a label', ', ', '0 are not what the teacher said', ', 1 ticket was asked again'], practiceResult: ['practice: an id with two labels: the first is taken as shipped ', '(1 wrong)', '; the answer asks again ', '(0 wrong)'] },
    'practice: one reply says t03: billing, and then t03: refund', 'by position: 11 of 12 tickets have a label, and 5 of them are not what the teacher said', 'by id: 12 of 12 have a label, 0 are not what the teacher said, 1 ticket was asked again',
    'practice: an id with two labels: the first is taken as shipped (1 wrong); the answer asks again (0 wrong)'], 'the pieces that the rings point into make up the lines that are drawn');
  assert.deepEqual([widthOf({ measureText: () => ({ width: 42 }) }, 'abc'), widthOf({ measureText: () => undefined }, 'abc')], [42, 3 * 6.3], 'a width where the canvas can measure, and where it cannot');
});

test('for other inputs too every step ends on the picture at rest, and the motion follows the calls: three tickets in a call, a ticket asked again twice, a ticket given back, replies that all come in order, a first line that is no answer but reads as the label of the first ticket, a label by id that is none of the labels, a practice reply that says nothing twice, and a long line that is no answer', () => {
  const picture = (out) => JSON.stringify([out.rects, out.strokes, out.texts, out.paths]);
  const variants = {
    small: other({ size: 3 }),
    twice: other({ skips: { 1: 't06', 3: 't06' } }),
    back: other({ skips: { 1: 't06', 3: 't06', 4: 't06' } }),
    clean: other({ skips: {}, preface: {} }),
    echo: other({ skips: {}, preface: { 1: 'billing' } }),
    typo: other({ says: { ...data.says, t07: 'refnd' } }),
    plain: other({ practice: { ...data.practice, twice: {} } }),
    wide: other({ preface: { 2: `${'x'.repeat(26)}:` } }),
  };
  for (const some of Object.values(variants)) {
    for (const beat of some.line.beats) {
      const end = beat.start + beat.duration - 1e-6;
      assert.deepEqual(some.of(end).motion.rings, [], `${beat.kind}: no ring`);
      assert.equal(picture(drawnAt(end, some.of)), picture(restingAt(end, some.of)), `${beat.kind}: the picture at rest`);
    }
  }
  const beatIn = (some, kind) => some.line.beats.find((beat) => beat.kind === kind);
  const atIn = (some, kind, seconds) => beatIn(some, kind).start + seconds;
  const stepOf = (some, kind) => momentsOf(beatIn(some, kind), some.of);
  // The rings of a step; every ring and text inside the picture as it moves.
  const count = (some, kind) => {
    const moments = stepOf(some, kind);
    moments.forEach(([t, drawnThen]) => {
      drawnThen.paths.forEach((path) => assert.ok(path.box[0] >= 0 && path.box[2] <= W && path.box[1] >= 55 && path.box[3] <= H && path.box.every(Number.isFinite), `a ring inside the picture at ${t.toFixed(2)}`));
      drawnThen.texts.forEach((item) => assert.ok(item.x >= 0 && item.x + [...item.text].length * 6.3 * (item.y === 30 ? 13 / 10.5 : 1) <= W && item.y >= 20 && item.y <= H, `a text inside the picture at ${t.toFixed(2)}`));
    });
    return ringsOf(moments).length;
  };
  assert.deepEqual(Object.fromEntries(Object.entries(variants).map(([name, some]) => [name, kinds.map((kind) => count(some, kind))])), {
    small: [3, 4, 2, 5, 4, 4, 4], twice: [3, 5, 4, 6, 6, 5, 4], back: [3, 5, 4, 6, 6, 5, 4], clean: [3, 5, 5, 6, 0, 2, 4], echo: [3, 5, 4, 6, 3, 3, 4], typo: [3, 5, 4, 6, 6, 5, 4], plain: [3, 5, 4, 6, 6, 4, 2], wide: [3, 5, 4, 6, 6, 4, 4] });
  const { small, twice, back, clean, echo, typo, plain, wide } = variants;
  // Three tickets in a call: the ring on the tickets of call 1 is three rows high and closes once what the teacher
  // says about t03 is in; call 2 is read 1.6 / 3 seconds a row; with four calls in the first round the calls by id
  // come 0.6 seconds apart; and the call that asks again is the fifth.
  assert.ok(within(closesOn(stepOf(small, 'start'), INK, rowsBox(0, 3, 'billing'), 'the three tickets of call 1'), atIn(small, 'start', 0.3 + 0.15 * 2 + 0.5), 0.03)
    && within(settlesOn(track(stepOf(small, 'second'), textOf('(no label)', 318 + 96, rowY('shipped', 2))), rowY('shipped', 2), 'the last row of call 2'), atIn(small, 'second', 0.4 + 1.6 * 2 / 3), 0.03)
    && within(closesOn(stepOf(small, 'second'), RED, partBox(318 + 96, rowY('shipped', 2), '', '(no label)'), 'the ticket of call 2 that gets none'), atIn(small, 'second', 0.4 + 1.6 * 2 / 3 + 0.4), 0.03)
    && within(settlesOn(track(stepOf(small, 'ids'), textOf('call 3 by id: 4 lines', 608, 206, true)), 206, 'the head of call 3 by id', true), atIn(small, 'ids', 0.4 + 2.4 * 2 / 4), 0.03)
    && within(closesOn(stepOf(small, 'again'), GREEN, partBox(318, 306, '', 'call 5: t06: login'), 'the call that asks again'), atIn(small, 'again', 1.6), 0.03), 'three tickets in a call');
  // A ticket asked again twice: the two calls that ask again rise in 0.4 seconds apart, the second under the first,
  // and each is rung as it lands.
  const asked = stepOf(twice, 'again');
  assert.ok(within(settlesOn(track(asked, textOf('call 4: no line', 318, 306)), 306, 'the first call that asks again'), atIn(twice, 'again', 1.2), 0.03)
    && within(settlesOn(track(asked, textOf('call 5: t06: login', 318, 322)), 322, 'the second call that asks again'), atIn(twice, 'again', 1.6), 0.03)
    && within(closesOn(asked, GREEN, partBox(318, 322, '', 'call 5: t06: login'), 'the second call that asks again'), atIn(twice, 'again', 2.0), 0.03), 'a ticket asked again twice');
  // A ticket given back: the result by id names it, and its first ring closes on the eleven tickets that have a label.
  assert.ok(within(closesOn(stepOf(back, 'again'), GREEN, partBox(28, 404, 'by id: ', '11 of 12 have a label'), 'the tickets that have a label'), atIn(back, 'again', 3.3), 0.03), 'a ticket given back');
  // Replies that all come in order: every label of call 2 lands on its own ticket and is rung in white as it lands,
  // and by id nothing is rung, nothing is left out and nothing is asked again.
  const inOrder = stepOf(clean, 'second');
  assert.ok(['billing', 'login', 'billing', 'refund'].every((label, which) => within(closesOn(inOrder, INK, partBox(414, rowY('shipped', which), '', label), `the label of row ${which + 1} of call 2`), atIn(clean, 'second', 0.8 + 0.4 * which), 0.03))
    && within(closesOn(inOrder, INK, partBox(318, 74, '', 'call 2 by position: 4 lines'), 'the head of call 2'), atIn(clean, 'second', 2.3), 0.03), 'replies that all come in order');
  // A first line that is no answer but reads as the label of the first ticket: t05 gets billing, which is right, and
  // every label after it is moved; the call is not in order, so its right label is not rung, and the rings of the
  // step are all red.
  assert.deepEqual(ringsOf(stepOf(echo, 'second')).map((ring) => ring.color), [RED, RED, RED, RED], 'a right label before the labels that are moved is not rung');
  // A label by id that is none of the labels: the line t07: refnd gives t07 no label, so t07 has no line and is
  // rung in white as it lands, then asked again.
  assert.ok(within(settlesOn(inColour(track(stepOf(typo, 'ids'), textOf('no line: asked again', 414, rowY('ruled', 2))), INK, 'the row of t07 by id'), rowY('ruled', 2), 'the row of t07 by id'), atIn(typo, 'ids', 0.4 + 0.8 + 0.2 + 0.15), 0.03)
    && within(closesOn(stepOf(typo, 'ids'), INK, partBox(414, rowY('ruled', 2), '', 'no line: asked again'), 't07, which has no line'), atIn(typo, 'ids', 0.4 + 0.8 + 0.2 + 0.55), 0.03), 'a label by id that is none of the labels');
  // A practice reply that says nothing twice: its one line rises in and is not rung, and the two results are rung.
  const quiet = stepOf(plain, 'practice');
  assert.ok(within(settlesOn(track(quiet, textOf('practice: no reply says two things about one ticket', 28, 364)), 364, 'the practice reply', false, 0.5), atIn(plain, 'practice', 0.4), 0.03)
    && quiet.every(([, drawnThen]) => drawnThen.paths.every((path) => path.box[1] > 364)), 'a practice reply that says nothing twice');
  // A long line that is no answer: it is rung where it stands, in the last column, and inside the picture.
  assert.ok(within(closesOn(stepOf(wide, 'third'), RED, partBox(704, 92, '', `${'x'.repeat(26)}:`), 'the long line that is no answer'), atIn(wide, 'third', 0.8), 0.03)
    && within(closesOn(stepOf(wide, 'again'), INK, partBox(608, 290, 'left out: ', `${'x'.repeat(26)}:`), 'the long line left out'), atIn(wide, 'again', 0.9), 0.03), 'a long line that is no answer');
});
