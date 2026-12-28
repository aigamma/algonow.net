// The lesson animation must replay the real join: its trace is compared with
// the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import { near as close, micro, frame, momentsOf } from './helpers/lesson-motion.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, joinWithReport, joinSilently, joinWithCleanIds, W, H, TICKET, LABEL, ticketPoint, labelPoint } from '../scenarios/join-labels-with-orphan-report/visuals/labelJoinModel.js';

const read = (relative) => JSON.parse(fs.readFileSync(new URL(relative, import.meta.url), 'utf8'));
const data = read('../scenarios/join-labels-with-orphan-report/python/fixtures/tables.json');
const expected = read('../scenarios/join-labels-with-orphan-report/python/fixtures/expected-trace.json');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const { tickets, labels } = data;
const pairs = (rows) => rows.map(([id, , given]) => `${id} ${given}`);

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  const { rows, report } = joinWithReport(tickets, labels);
  assert.deepEqual(pairs(rows), ['t1 billing', 't2 account', 't3 outage']);
  assert.deepEqual(report, { unlabeled: ['t5', 't6'], orphans: ['T5', 't7'], agreeing: ['t3'], conflicts: { t4: ['billing', 'account'] } });
  assert.deepEqual(pairs(joinSilently(tickets, labels)), ['t1 billing', 't2 account', 't3 outage', 't4 account']);
  assert.deepEqual(pairs(joinSilently(tickets, [...labels].reverse())), ['t1 billing', 't2 account', 't3 outage', 't4 billing'], 'the other order gives t4 the other label');
  assert.deepEqual(joinWithReport(tickets, [...labels].reverse()).rows, rows, 'the reported join does not depend on the order');
  const many = joinWithReport([['a', 'one'], ['b', 'two']], [['a', 'x'], ['a', 'x'], ['a', 'x'], ['b', 'y'], ['b', 'y'], ['b', 'z']]);
  assert.deepEqual([many.rows, many.report.agreeing, many.report.conflicts], [[['a', 'one', 'x']], ['a'], { b: ['y', 'y', 'z'] }]);
  assert.deepEqual(joinWithReport([], labels).report.orphans, ['T5', 't1', 't2', 't3', 't4', 't7'], 'an orphan id is listed once, in sorted order');
  assert.deepEqual(joinWithReport(tickets, []).report.unlabeled, ['t1', 't2', 't3', 't4', 't5', 't6']);
  const clean = joinWithCleanIds(tickets, labels);
  assert.deepEqual(pairs(clean.rows), ['t1 billing', 't2 account', 't3 outage', 't5 account']);
  assert.deepEqual([clean.report.unlabeled, clean.report.orphans], [['t6'], ['t7']]);
  assert.deepEqual(joinWithCleanIds([[' a1', 'one']], [['A1 ', 'billing']]).rows, [['a1', 'one', 'billing']]);
  assert.throws(() => joinWithReport([...tickets, ['t2', 'again']], labels), /ticket t2 appears twice/);
  assert.throws(() => joinWithCleanIds([['a1', 'one'], ['A1', 'two']], []), /ticket a1 appears twice/);
  assert.deepEqual([tickets.length, labels.length], [6, 8], 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, a little under half a minute in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['intro', 'shipped', 'group', 'join', 'conflict', 'missing', 'account', 'practice']);
});

test('captions state the measured results', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['6 tickets on the left, and 8 label rows from the vendor on the right',
    'a repeated id kept only its last row. It joined 4 tickets, t4 with the label account, and said nothing else',
    't3 and t4 have two rows each. T5 and t7 point at no ticket',
    't1 and t2 have one label each and are joined. The two labels of t3 agree, so it is joined once',
    'The two labels of t4 disagree: billing and account. It is held back for a person to decide',
    't5 and t6 have no label. T5 and t7 have no ticket. The report lists all 4, which puts t5 next to T5',
    '3 joined, 2 without a label and 1 in conflict make 6 tickets. 4 used, 2 in conflict and 2 without a ticket make 8 label rows',
    'strip and lowercase every id before joining. T5 then joins t5, and 4 rows are joined']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('the two tables appear row by row, tickets first', () => {
  const intro = beatOf('intro');
  let previous = [0, 0];
  for (let t = intro.start; t < intro.start + intro.duration; t += 0.05) {
    const at = scene(t);
    const shown = [at.tickets.filter((row) => row.shown).length, at.labels.filter((row) => row.shown).length];
    assert.ok(shown[0] >= previous[0] && shown[0] - previous[0] <= 1 && shown[1] >= previous[1] && shown[1] - previous[1] <= 1, `at ${t}`);
    if (shown[1] > 0) assert.equal(shown[0], 6, 'the label rows follow the tickets');
    assert.ok(at.links.every((link) => link.shipped === 0 && link.candidate === 0 && link.decided === 0), 'no link yet');
    previous = shown;
  }
  assert.deepEqual(previous, [6, 8]);
  assert.deepEqual(scene(0).tickets.map((row) => [row.id, row.text]), tickets);
  assert.deepEqual(scene(0).labels.map((row) => [row.id, row.label]), labels);
});

test('what shipped links each ticket to the last row that carries its id, and nothing else', () => {
  const during = scene(beatOf('shipped').start + 3.5);
  assert.deepEqual(during.links.filter((link) => link.shipped === 1).map((link) => [during.tickets[link.ticket].id, link.label]), [['t1', 0], ['t2', 1], ['t3', 4], ['t4', 7]]);
  assert.equal(during.shippedLine, 1);
  assert.ok(during.links.every((link) => link.candidate === 0 && link.decided === 0));
  assert.ok([...during.tickets, ...during.labels].every((row) => row.decided === 0), 'nothing is reported');
  const after = scene(beatOf('group').start + 2);
  assert.ok(after.links.every((link) => link.shipped === 0), 'its links leave when the grouping starts');
  assert.equal(after.links.length, 6, 'one link for every label row that has a ticket');
  assert.ok(after.links.every((link) => link.candidate === 1));
  assert.equal(after.shippedLine, 1, 'its summary stays written');
});

test('the rows are decided in the order they are explained: joined, in conflict, without a partner', () => {
  const decidedIds = (at) => [...at.tickets, ...at.labels].filter((row) => row.decided === 1).map((row) => row.id).join(' ');
  assert.equal(decidedIds(scene(beatOf('join').start + 0.3)), '');
  assert.equal(decidedIds(scene(beatOf('join').start + 2)), 't1 t2 t3 t1 t2 t3 t3');
  assert.equal(decidedIds(scene(beatOf('conflict').start + 2)), 't1 t2 t3 t4 t1 t2 t3 t4 t3 t4');
  assert.equal(decidedIds(scene(beatOf('missing').start + 2)), 't1 t2 t3 t4 t5 t6 t1 t2 t3 t4 t3 T5 t7 t4');
  const joined = scene(beatOf('join').start + 2);
  assert.deepEqual(joined.links.filter((link) => link.decided === 1).map((link) => [link.status, link.label]), [['used', 0], ['used', 1], ['used', 2], ['used', 4]]);
  assert.deepEqual([joined.results.joined, joined.results.conflict, joined.results.missing, joined.results.account], [1, 0, 0, 0]);
  const conflicted = scene(beatOf('conflict').start + 2);
  assert.deepEqual(conflicted.links.filter((link) => link.status === 'conflict').map((link) => [link.decided, link.label]), [[1, 3], [1, 7]]);
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const { results, practice } = scene(t);
    if (results.conflict > 0) assert.equal(results.joined, 1, `at ${t}`);
    if (results.missing > 0) assert.equal(results.conflict, 1, `at ${t}`);
    if (results.account > 0) assert.equal(results.missing, 1, `at ${t}`);
    if (practice > 0) assert.equal(results.account, 1, `at ${t}`);
  }
});

test('the final scene holds every decision, the report, the accounting, and the practice line', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual(end.tickets.map((row) => [row.id, row.status, row.decided]), [['t1', 'joined', 1], ['t2', 'joined', 1], ['t3', 'joined', 1], ['t4', 'conflict', 1], ['t5', 'unlabeled', 1], ['t6', 'unlabeled', 1]]);
  assert.deepEqual(end.labels.map((row) => row.status), ['used', 'used', 'used', 'conflict', 'used', 'orphan', 'orphan', 'conflict']);
  assert.ok(end.labels.every((row) => row.decided === 1) && end.links.every((link) => link.decided === 1 && link.shipped === 0));
  assert.deepEqual(end.results, { joined: 1, conflict: 1, missing: 1, account: 1 });
  assert.deepEqual([end.shippedLine, end.practice], [1, 1]);
  assert.deepEqual(end.report, expected.report);
  assert.deepEqual(pairs(end.practiceTrace.rows), ['t1 billing', 't2 account', 't3 outage', 't5 account']);
  const statuses = (status) => end.labels.filter((row) => row.status === status).length;
  assert.deepEqual([statuses('used'), statuses('conflict'), statuses('orphan')], [4, 2, 2], 'the accounting of the label rows');
});

test('every sampled moment is consistent: six tickets, eight label rows, values in range', () => {
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const at = scene(t);
    assert.ok(at.caption.length > 20, `caption at ${t}`);
    assert.deepEqual([at.tickets.length, at.labels.length, at.links.length], [6, 8, 6]);
    for (const link of at.links) {
      for (const value of [link.shipped, link.candidate, link.decided]) assert.ok(value >= 0 && value <= 1);
      assert.equal(at.tickets[link.ticket].id, at.labels[link.label].id, 'a link joins a ticket and a label row with the same id');
    }
    for (const value of [...Object.values(at.results), at.shippedLine, at.practice]) assert.ok(value >= 0 && value <= 1);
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
  for (const needed of ['fillRect', 'fillText', 'strokeRect', 'lineTo', 'setLineDash']) assert.ok(calls.has(needed), needed);
});

// ---------------------------------------------------------------- the motion
// Every line is drawn out from where it starts: what shipped from the ticket to the row it takes, the grey and the
// decided lines from the label row to its ticket. The outline of a row with no partner grows out of its middle, and
// the rows slide in from their own sides.
const drawnAt = (seconds) => frame(W, H, scene, drawScene, seconds);
const END = scene(timeline.duration);
const segments = (drawn, color) => drawn.paths.filter((path) => path.kind === 'stroke' && path.color === color && path.box[0] > TICKET.x + TICKET.w - 1 && path.box[2] < LABEL.x + 1 && path.box[3] < 420).map((path) => path.box);

test('every line grows from its own end: the grey and the decided ones from the label row, what shipped from the ticket', () => {
  const ends = END.links.map((link) => ({ link, ticket: ticketPoint(link.ticket), label: labelPoint(link.label) }));
  const onLine = ([x0, y0, x1, y1], { ticket, label }) => {
    const [ax, ay, bx, by] = [ticket[0] + 2, ticket[1], label[0] - 2, label[1]];
    const at = (x) => ay + (by - ay) * ((x - ax) / (bx - ax));
    return [[x0, y0], [x1, y1], [x0, y1], [x1, y0]].filter(([x, y]) => close(y, at(x), 1e-6)).length >= 2;
  };
  for (const [kinds, color, fromTicket] of [[['group'], '#9aa5bd', false], [['join', 'conflict'], '#62d98a', false], [['conflict'], '#e2606c', false], [['shipped'], '#f0b94b', true]]) {
    let partial = 0;
    for (const kind of kinds) for (const t of momentsOf(timeline, kind)) for (const box of segments(drawnAt(t), color)) {
      const owner = ends.find((end) => onLine(box, end));
      assert.ok(owner, `a ${color} line at ${t} lies on the way between a ticket and its label row`);
      const anchor = fromTicket ? owner.ticket[0] + 2 : owner.label[0] - 2;
      assert.ok(close(fromTicket ? box[0] : box[2], anchor, 1e-6), `and starts at its ${fromTicket ? 'ticket' : 'label row'} at ${t}`);
      if (box[2] - box[0] < owner.label[0] - owner.ticket[0] - 6) partial += 1;
    }
    assert.ok(partial > 0, `a ${color} line is seen half drawn`);
  }
});

test('at the end the joined rows have green lines, the two rows of t4 red ones, and what shipped has left', () => {
  const end = drawnAt(timeline.duration);
  const green = segments(end, '#62d98a').length;
  const red = segments(end, '#e2606c').length;
  assert.deepEqual([green, red, segments(end, '#f0b94b').length], [END.links.filter((link) => link.status === 'joined' || link.status === 'used').length, 2, 0]);
  assert.deepEqual(END.links.filter((link) => link.status === 'conflict').map((link) => END.labels[link.label].id), ['t4', 't4']);
});

test('the outline of a row with no partner grows out of the middle of the row', () => {
  const alone = (t) => drawnAt(t).strokes.filter((entry) => entry.color === '#f0b94b' && entry.y > 70 && entry.y < 330).map((entry) => [micro(entry.x + entry.w / 2), micro(entry.y + entry.h / 2), micro(entry.w)]);
  const middles = [...END.tickets.map((row, index) => [row, TICKET, index]), ...END.labels.map((row, index) => [row, LABEL, index])]
    .filter(([row]) => row.status === 'unlabeled' || row.status === 'orphan')
    .map(([, spec, index]) => [micro(spec.x + spec.w / 2), micro(spec.y + index * spec.pitch + spec.h / 2), spec.w - 1]);
  assert.equal(middles.length, 4, 't5 and t6, T5 and t7');
  let seenHalf = false;
  for (const t of momentsOf(timeline, 'missing')) for (const [x, y, w] of alone(t)) {
    const middle = middles.find(([mx, my]) => close(x, mx) && close(y, my));
    assert.ok(middle, `an outline at ${t} is centred on a row with no partner`);
    if (w < middle[2] - 1) seenHalf = true;
  }
  assert.ok(seenHalf, 'an outline is seen growing');
  assert.deepEqual(alone(timeline.duration).sort(), middles.map(([x, y, w]) => [x, y, w]).sort());
});

test('the tickets slide in from the left and the label rows from the right', () => {
  const slid = { tickets: false, labels: false };
  for (const t of momentsOf(timeline, 'intro')) for (const rect of drawnAt(t).rects.filter((item) => item.color === '#151c2b')) {
    if (rect.w === TICKET.w && rect.x < TICKET.x - 1) slid.tickets = true;
    if (rect.w === LABEL.w && rect.x > LABEL.x + 1) slid.labels = true;
    assert.ok(rect.w !== TICKET.w || (rect.x <= TICKET.x + 1e-9 && rect.x >= TICKET.x - 24 - 1e-9), 'a ticket comes from the left');
    assert.ok(rect.w !== LABEL.w || (rect.x >= LABEL.x - 1e-9 && rect.x <= LABEL.x + 24 + 1e-9), 'a label row comes from the right');
  }
  assert.deepEqual(slid, { tickets: true, labels: true });
});
