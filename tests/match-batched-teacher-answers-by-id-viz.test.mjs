// The lesson animation must replay the real functions: its trace is compared
// with the fixture the Python suite derives from solution.py and the practice
// files, its timeline must be a reading pace, and its scenes must stay
// consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, batches, teacher, teacherTwice, asShipped, read, readAnswer, byTheRule, wrong, several, listed, byPosition, toldByPosition, parts, X_NOTE, PANEL, BLOCK, CALL, W, H }
  from '../scenarios/match-batched-teacher-answers-by-id/visuals/byIdModel.js';

const from = (relative) => new URL(`../scenarios/match-batched-teacher-answers-by-id/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(from('tickets.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(from('expected-trace.json'), 'utf8'));
const output = fs.readFileSync(from('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(from('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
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
const drawn = (seconds, of = scene) => { const out = recorder(); drawScene(out.ctx, of(seconds)); return out; };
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
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  written.length = 0;
  drawScene(ctx, scene(timeline.duration));
  for (const needs of ['fillRect', 'fillText']) assert.ok(calls.has(needs), needs);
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
