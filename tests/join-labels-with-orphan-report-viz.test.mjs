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

// @@FURTHER@@
// ------------------------------------------------------------------ further inputs
// After each rest the figure replays two further pairs of tables, each traced by the Python solution in
// alternate-traces.json: six tickets and seven label rows, where one ticket is labeled once and the exported ticket T23
// has no label because its label row says t23; then five tickets and eight label rows, where the label row T42 points
// at ticket t42 and two more label rows have no ticket. Each must replay its stored trace; its captions must say what
// its tables give; its rows, lines and outlines must move and stand as the lesson's do, at its own places; and every
// text must stay on the canvas and apart from the others.
import { motionRecorder } from './helpers/lesson-motion.mjs';
import { EM, PACE, LEFT, wide, practiceLines } from '../scenarios/join-labels-with-orphan-report/visuals/labelJoinModel.js';

const alternateTraces = read('../scenarios/join-labels-with-orphan-report/python/fixtures/alternate-traces.json');
// A further input the model refuses fails the further tests one by one and leaves the lesson's own to run.
const runOf = (input, label, stored) => {
  try {
    const own = buildTrace(input);
    return { label, data: input, stored, trace: own, timeline: buildTimeline(own) };
  } catch (error) {
    return { label, data: input, stored, error, trace: null, timeline: { beats: [], markers: [], duration: 0 } };
  }
};
const alternates = read('../scenarios/join-labels-with-orphan-report/python/fixtures/alternate-inputs.json')
  .map((input, index) => runOf(input, `input ${index + 2}`, alternateTraces[index]));
const lessonRun = { label: 'the lesson', data, stored: expected, trace, timeline };
const everyRun = [lessonRun, ...alternates];
const sceneFor = (run, seconds) => sceneAt(run.timeline, run.trace, run.data, seconds);
const drawnFor = (run, seconds) => { const out = motionRecorder(W, H); drawScene(out.ctx, sceneFor(run, seconds)); return out; };
const beatIn = (run, kind) => run.timeline.beats.find((beat) => beat.kind === kind);
const COLOR = { ink: '#e9edf6', dim: '#9aa5bd', green: '#62d98a', amber: '#f0b94b', red: '#e2606c', cell: '#151c2b' };

// The captions a pair of tables gives, written again from the tables alone, without the model's join, trace or
// timeline: each ticket's labels found by scanning every label row, and the practice the same with every id cleaned.
const say = (values) => (values.length === 1 ? `${values[0]}` : `${values.slice(0, -1).join(', ')} and ${values[values.length - 1]}`);
const lower = (id) => id.trim().toLowerCase();
const captionsFrom = (input) => {
  const { tickets: ticketRows, labels: labelRows } = input;
  const ids = ticketRows.map(([id]) => id);
  const given = (id) => labelRows.filter(([labelId]) => labelId === id).map(([, label]) => label);
  const once = ids.filter((id) => given(id).length === 1);
  const agree = ids.filter((id) => given(id).length > 1 && new Set(given(id)).size === 1);
  const disagree = ids.filter((id) => new Set(given(id)).size > 1);
  const bare = ids.filter((id) => given(id).length === 0);
  const homeless = [...new Set(labelRows.map(([id]) => id).filter((id) => !ids.includes(id)))].sort();
  const [contested] = disagree;
  const later = given(contested).at(-1);
  const rowsWith = (chosen) => labelRows.filter(([id]) => chosen.includes(id)).length;
  const cleanGiven = (id) => labelRows.filter(([labelId]) => lower(labelId) === id).map(([, label]) => label);
  const cleanJoined = ids.map(lower).filter((id) => cleanGiven(id).length > 0 && new Set(cleanGiven(id)).size === 1).length;
  return [
    `${ticketRows.length} tickets on the left, and ${labelRows.length} label rows from the vendor on the right. A label row points at a ticket by its id.`,
    `What shipped made a dictionary of the label rows, so a repeated id kept only its last row. It joined ${ids.length - bare.length} tickets, ${contested} with the label ${later}, and said nothing else.`,
    `Now group the label rows by id first. ${say(ids.filter((id) => given(id).length > 1))} have two rows each. ${say(homeless)} point at no ticket.`,
    `${say(once)} ${once.length === 1 ? 'has one label and is' : 'have one label each and are'} joined. The two labels of ${say(agree)} agree, so it is joined once.`,
    `The two labels of ${contested} disagree: ${say(given(contested))}. It is held back for a person to decide, and not joined by the order of the file.`,
    `${say(bare)} have no label. ${say(homeless)} have no ticket. The report lists all ${bare.length + homeless.length}, which puts ${bare[0]} next to ${homeless[0]}.`,
    `Every row is accounted for. ${once.length + agree.length} joined, ${bare.length} without a label and ${disagree.length} in conflict make ${ticketRows.length} tickets. ${rowsWith([...once, ...agree])} used, ${rowsWith(disagree)} in conflict and ${rowsWith(homeless)} without a ticket make ${labelRows.length} label rows.`,
    `Practice variation: strip and lowercase every id before joining. ${homeless[0]} then joins ${bare[0]}, and ${cleanJoined} rows are joined.`,
  ];
};
const refusal = (input) => { try { buildTrace(input); return null; } catch (error) { return error.message; } };
const because = (why) => `this input cannot be drawn truthfully: ${why}`;
const throws = (input, why, what) => assert.equal(refusal(input), because(why), what);
const fits = (input, what) => assert.equal(refusal(input), null, what);
const edit = (input, { tickets: ticketRows, labels: labelRows } = {}) => {
  const out = structuredClone(input);
  if (ticketRows) out.tickets = ticketRows;
  if (labelRows) out.labels = labelRows;
  return out;
};
const renamed = (rows, from, to) => rows.map(([id, value]) => [id === from ? to : id, value]);
const without = (rows, index) => rows.filter((row, at) => at !== index);
const [second, third] = alternates.map((run) => run.data);
// The lesson's own captions as published before the further inputs.
const PUBLISHED = [
  '6 tickets on the left, and 8 label rows from the vendor on the right. A label row points at a ticket by its id.',
  'What shipped made a dictionary of the label rows, so a repeated id kept only its last row. It joined 4 tickets, t4 with the label account, and said nothing else.',
  'Now group the label rows by id first. t3 and t4 have two rows each. T5 and t7 point at no ticket.',
  't1 and t2 have one label each and are joined. The two labels of t3 agree, so it is joined once.',
  'The two labels of t4 disagree: billing and account. It is held back for a person to decide, and not joined by the order of the file.',
  't5 and t6 have no label. T5 and t7 have no ticket. The report lists all 4, which puts t5 next to T5.',
  'Every row is accounted for. 3 joined, 2 without a label and 1 in conflict make 6 tickets. 4 used, 2 in conflict and 2 without a ticket make 8 label rows.',
  'Practice variation: strip and lowercase every id before joining. T5 then joins t5, and 4 rows are joined.',
];

test('the further inputs replay what the Python solution does, and their captions say what each pair of tables gives', () => {
  assert.equal(alternates.length, 2);
  for (const run of alternates) {
    assert.equal(run.error, undefined, `${run.label} is drawn`);
    assert.deepEqual(run.trace, run.stored, `${run.label}: the trace the lesson's Python wrote`);
  }
  for (const run of everyRun) assert.deepEqual(run.timeline.beats.map((beat) => beat.caption), captionsFrom(run.data), `${run.label}: the captions its tables give`);
  assert.deepEqual(alternates.map((run) => run.timeline.beats.map((beat) => beat.caption)), [[
    '6 tickets on the left, and 7 label rows from the vendor on the right. A label row points at a ticket by its id.',
    'What shipped made a dictionary of the label rows, so a repeated id kept only its last row. It joined 3 tickets, t21 with the label shipping, and said nothing else.',
    'Now group the label rows by id first. t21 and t24 have two rows each. t23 and t29 point at no ticket.',
    't22 has one label and is joined. The two labels of t24 agree, so it is joined once.',
    'The two labels of t21 disagree: returns and shipping. It is held back for a person to decide, and not joined by the order of the file.',
    'T23, t25 and t26 have no label. t23 and t29 have no ticket. The report lists all 5, which puts T23 next to t23.',
    'Every row is accounted for. 2 joined, 3 without a label and 1 in conflict make 6 tickets. 3 used, 2 in conflict and 2 without a ticket make 7 label rows.',
    'Practice variation: strip and lowercase every id before joining. t23 then joins T23, and 3 rows are joined.',
  ], [
    '5 tickets on the left, and 8 label rows from the vendor on the right. A label row points at a ticket by its id.',
    'What shipped made a dictionary of the label rows, so a repeated id kept only its last row. It joined 3 tickets, t43 with the label bug, and said nothing else.',
    'Now group the label rows by id first. t41 and t43 have two rows each. T42, t47 and t48 point at no ticket.',
    't44 has one label and is joined. The two labels of t41 agree, so it is joined once.',
    'The two labels of t43 disagree: outage and bug. It is held back for a person to decide, and not joined by the order of the file.',
    't42 and t45 have no label. T42, t47 and t48 have no ticket. The report lists all 5, which puts t42 next to T42.',
    'Every row is accounted for. 2 joined, 2 without a label and 1 in conflict make 5 tickets. 3 used, 2 in conflict and 3 without a ticket make 8 label rows.',
    'Practice variation: strip and lowercase every id before joining. T42 then joins t42, and 3 rows are joined.',
  ]]);
  assert.deepEqual(alternates.map((run) => practiceLines(run.trace.practice)), [
    ['practice: with the ids stripped and lowercased first, 3 rows are joined: t22 t23 t24', 'only t25 and t26 have no label then, and only t29 has no ticket'],
    ['practice: with the ids stripped and lowercased first, 3 rows are joined: t41 t42 t44', 'only t45 has no label then, and only t47 and t48 have no ticket'],
  ]);
});

test("the lesson's own captions and practice lines are word for word the ones it published before the further inputs", () => {
  assert.deepEqual(timeline.beats.map((beat) => beat.caption), PUBLISHED);
  assert.deepEqual(practiceLines(trace.practice), ['practice: with the ids stripped and lowercased first, 4 rows are joined: t1 t2 t3 t5',
    'only t6 has no label then, and only t7 has no ticket']);
});

test("the further inputs differ from the lesson's own wherever a caption or a picture could slide back to it", () => {
  // Tickets, label rows, tickets labeled once, without a label and ids without a ticket; the side the id written two
  // ways sits on, and where; the rows what shipped and the practice join; the places of the tickets labeled twice; and
  // the label row that what shipped took for the conflict.
  const shape = (run) => {
    const { tickets: ticketRows, labels: labelRows, rows, report } = run.trace;
    const messy = [...ticketRows, ...labelRows].findIndex((row) => row.id !== lower(row.id));
    const [contested] = Object.keys(report.conflicts);
    return [ticketRows.length, labelRows.length, rows.length - 1, report.unlabeled.length, report.orphans.length,
      messy < ticketRows.length ? `ticket ${messy + 1}` : `label row ${messy - ticketRows.length + 1}`, run.trace.shipped.rows.length,
      run.trace.practice.rows.length, ticketRows.findIndex((row) => row.id === report.agreeing[0]) + 1, ticketRows.findIndex((row) => row.id === contested) + 1,
      run.trace.shipped.winners[contested] + 1];
  };
  assert.deepEqual(everyRun.map(shape), [
    [6, 8, 2, 2, 2, 'label row 6', 4, 4, 3, 4, 8],
    [6, 7, 1, 3, 2, 'ticket 3', 3, 3, 4, 1, 5],
    [5, 8, 1, 2, 3, 'label row 2', 3, 3, 1, 3, 8],
  ]);
  assert.equal(new Set(everyRun.flatMap((run) => run.data.tickets.map(([id]) => id))).size, 17, 'no ticket id is shared between inputs');
  assert.equal(new Set(everyRun.flatMap((run) => run.data.tickets.map(([, text]) => text))).size, 17, 'nor a ticket text');
  assert.deepEqual(everyRun.map((run) => run.trace.report.conflicts[Object.keys(run.trace.report.conflicts)[0]]), [['billing', 'account'], ['returns', 'shipping'], ['outage', 'bug']]);
});

// Text boxes as drawn, measured at 0.62 em a character, and the tests that find texts touching or off the canvas.
const textBoxes = (drawn) => drawn.texts.filter((item) => item.alpha >= 0.6).map((item) => {
  const size = Number(/([\d.]+)px/.exec(item.font)[1]);
  const width = item.text.length * EM * size;
  const left = item.align === 'center' ? item.x - width / 2 : item.align === 'right' ? item.x - width : item.x;
  return { text: item.text, left, right: left + width, top: item.y - 0.78 * size, bottom: item.y + 0.22 * size };
});
const touching = (drawn) => {
  const all = textBoxes(drawn);
  return all.flatMap((one, index) => all.slice(index + 1)
    .filter((other) => Math.min(one.right, other.right) > Math.max(one.left, other.left) + 1e-9 && Math.min(one.bottom, other.bottom) > Math.max(one.top, other.top) + 1e-9)
    .map((other) => `${one.text} / ${other.text}`));
};
const offCanvas = (drawn) => textBoxes(drawn).filter((item) => item.left < -1e-9 || item.right > W + 1e-9 || item.top < 0 || item.bottom > H).map((item) => item.text);
const restingMoments = (run) => [...run.timeline.beats.map((beat) => beat.start + beat.duration - 0.01), run.timeline.duration];

// Every shape of table the limits allow: one or two tickets labeled once, two or three tickets without a label and two
// or three ids without a ticket, within 6 tickets and 8 label rows. Each is built with the longest ids, ticket texts and
// labels the limits allow, the labels that disagree as long together as the panel allows, the later of them the longer.
const shapes = [[1, 2, 2], [1, 2, 3], [1, 3, 2], [1, 3, 3], [2, 2, 2]];
const shapeInput = ([once, bare, homeless]) => {
  const ticketRows = [];
  const labelRows = [];
  const text = (n) => `ticket text number ${n}`.padEnd(26, 'x');
  for (let n = 1; n <= once; n += 1) { ticketRows.push([`k0${n}`, text(n)]); labelRows.push([`k0${n}`, 'y'.repeat(18)]); }
  ticketRows.push(['k10', text(10)]); labelRows.push(['k10', 'a'.repeat(18)], ['k10', 'a'.repeat(18)]);
  ticketRows.push(['k20', text(20)]); labelRows.push(['k20', 'b'.repeat(15)], ['k20', 'c'.repeat(18)]);
  for (let n = 1; n <= bare; n += 1) ticketRows.push([`k3${n}`, text(30 + n)]);
  labelRows.push(['K31', 'd'.repeat(18)]);
  for (let n = 2; n <= homeless; n += 1) labelRows.push([`k9${n}`, 'e'.repeat(18)]);
  return { tickets: ticketRows, labels: labelRows };
};

test("each further input: its timeline is the lesson's, and every caption of every shape the limits allow reads at sixty characters a second or less, with every text on the canvas and apart", () => {
  for (const run of alternates) {
    assert.deepEqual(run.timeline.beats.map((beat) => [beat.kind, beat.start, beat.duration]), timeline.beats.map((beat) => [beat.kind, beat.start, beat.duration]), run.label);
    assert.equal(run.timeline.duration, timeline.duration);
  }
  assert.equal(PACE, 60);
  let fastest = { pace: 0 };
  for (const counts of shapes) {
    const input = shapeInput(counts);
    fits(input, `${counts}`);
    const built = buildTrace(input);
    assert.deepEqual([built.rows.length - 1, built.report.unlabeled.length, built.report.orphans.length], counts);
    assert.ok(built.tickets.length <= 6 && built.labels.length <= 8);
    const run = { label: `${counts}`, data: input, trace: built, timeline: buildTimeline(built) };
    for (const beat of run.timeline.beats) {
      const pace = beat.caption.length / beat.duration;
      assert.ok(pace <= PACE, `${counts} ${beat.kind}: ${pace}`);
      if (pace > fastest.pace) fastest = { pace, kind: beat.kind, counts };
    }
    for (const t of restingMoments(run)) {
      const drawn = drawnFor(run, t);
      assert.deepEqual(offCanvas(drawn), [], `${counts} at ${t.toFixed(2)}`);
      assert.deepEqual(touching(drawn), [], `${counts} at ${t.toFixed(2)}`);
    }
  }
  assert.deepEqual([fastest.kind, fastest.pace.toFixed(1)], ['account', '47.8'], 'the accounting is the fastest');
  const conflictPace = Math.max(...shapes.map((counts) => { const beat = buildTimeline(buildTrace(shapeInput(counts))).beats.find((item) => item.kind === 'conflict'); return beat.caption.length / beat.duration; }));
  assert.equal(conflictPace.toFixed(1), '47.5', 'then the conflict, with labels of 15 and 18 characters');
  for (const run of everyRun) for (const beat of run.timeline.beats) assert.ok(beat.caption.length / beat.duration <= PACE, `${run.label} ${beat.kind}`);
});

test('the further inputs: refuse() turns away tables the captions cannot state truthfully or the canvas has no room for, each limit at its edge', () => {
  for (const run of everyRun) fits(run.data, run.label);
  const idRule = (id) => `the id ${JSON.stringify(id)} is not a letter and up to two more letters or digits: a longer one crowds its row's text, and a space in it would not be seen`;
  // Room: 6 tickets, 8 label rows.
  throws(edit(data, { tickets: [...tickets, ['t8', 'lost my receipt']] }), '7 tickets: the ticket column has room for 6');
  fits(edit(third, { tickets: [...third.tickets, ['t46', 'lost my receipt']] }));
  throws(edit(data, { labels: [...labels, ['t9', 'billing']] }), '9 label rows: the label column has room for 8, above the line of what shipped');
  fits(edit(second, { labels: [...second.labels, ['t9', 'bug']] }), 't9 sorts after t23');
  // Ids: a letter and up to two more letters or digits.
  throws(edit(data, { tickets: renamed(tickets, 't6', 't600') }), idRule('t600'));
  fits(edit(data, { tickets: renamed(tickets, 't6', 't60') }));
  throws(edit(data, { tickets: renamed(tickets, 't6', '6t') }), idRule('6t'));
  throws(edit(data, { tickets: renamed(tickets, 't6', 't 6') }), idRule('t 6'));
  throws(edit(data, { tickets: renamed(tickets, 't6', ' t6') }), idRule(' t6'));
  // Texts: printable ASCII, inside their rows.
  throws(edit(data, { tickets: tickets.map(([id, text]) => [id, id === 't6' ? 'caf\u00e9 is closed' : text]) }), '"caf\u00e9 is closed" is not printable ASCII');
  throws(edit(data, { tickets: tickets.map(([id, text]) => [id, id === 't6' ? 'x'.repeat(27) : text]) }), 'the text of ticket t6 runs out of its row');
  fits(edit(data, { tickets: tickets.map(([id, text]) => [id, id === 't6' ? 'x'.repeat(26) : text]) }));
  throws(edit(data, { labels: labels.map(([id, label]) => [id, id === 't7' ? 'x'.repeat(19) : label]) }), `the label ${'x'.repeat(19)} runs out of its row`);
  fits(edit(data, { labels: labels.map(([id, label]) => [id, id === 't7' ? 'x'.repeat(18) : label]) }));
  // One ticket labeled twice alike, one labeled twice differently, and one or more labeled once.
  throws(edit(data, { labels: without(labels, 4) }), '0 tickets are labeled twice alike: the captions follow one');
  throws(edit(second, { labels: [...second.labels, ['t22', 'shipping']] }), '2 tickets are labeled twice alike: the captions follow one');
  throws(edit(second, { labels: [...second.labels, ['t24', 'bug']] }), 'ticket t24 has 3 label rows that agree: the captions say two');
  throws(edit(data, { labels: without(labels, 7) }), '0 tickets have labels that disagree: the captions follow one');
  throws(edit(second, { labels: [...second.labels, ['t22', 'returns']] }), '2 tickets have labels that disagree: the captions follow one');
  throws(edit(second, { labels: [...second.labels, ['t21', 'returns']] }), 'ticket t21 has 3 label rows that disagree: the captions say two');
  throws(edit(third, { labels: third.labels.filter(([id]) => id !== 't44') }), 'no ticket is labeled once: the join step starts with one');
  // Without a partner: an id with no ticket listed once, at least two of each kind, the first of each one id.
  throws(edit(second, { labels: [...second.labels, ['t29', 'bug']] }), 'the id t29 has 2 label rows and no ticket: the grouping says only t21 and t24 have two rows');
  fits(edit(second, { labels: [...second.labels, ['t28', 'bug']] }));
  throws(edit(data, { tickets: tickets.slice(0, 5) }), 'fewer than two tickets have no label: the practice line names those still without one');
  throws(edit(data, { labels: labels.filter(([id]) => id !== 't7') }), 'fewer than two label rows have no ticket: the practice line names those still without one');
  throws(edit(second, { labels: [...second.labels, ['t20', 'bug']] }), 't20, first of the ids without a ticket, is not ticket T23, first without a label, written another way: the captions put the two next to each other, and the practice joins them');
  throws(edit(data, { labels: renamed(labels, 'T5', 'T6') }), 'T6, first of the ids without a ticket, is not ticket t5, first without a label, written another way: the captions put the two next to each other, and the practice joins them');
  throws(edit(data, { labels: renamed(labels, 't7', 'T7') }), '2 of the ids written are not lowercase: the practice says only T5 and t5 meet once the ids are cleaned');
  fits(edit(data, { labels: renamed(labels, 't7', 'a7') }), 'an uppercase id sorts first');
  // The labels that disagree, written in the panel.
  const longer = (size) => edit(data, { labels: labels.map(([id, label]) => [id, id === 't4' ? { billing: 'x'.repeat(18), account: 'y'.repeat(size) }[label] : label]) });
  throws(longer(16), `the labels ${'x'.repeat(18)}, ${'y'.repeat(16)} run off the canvas`);
  fits(longer(15));
  assert.throws(() => buildTrace(edit(data, { tickets: [...tickets, ['t2', 'again']] })), /ticket t2 appears twice/, "the solution's own refusal");
});

test('each further input: its tables appear row by row, tickets first, each sliding in from its own side and saying its own id and text', () => {
  for (const run of alternates) {
    const intro = beatIn(run, 'intro');
    let previous = [0, 0];
    for (let t = intro.start; t < intro.start + intro.duration; t += 0.05) {
      const at = sceneFor(run, t);
      const shown = [at.tickets.filter((row) => row.shown).length, at.labels.filter((row) => row.shown).length];
      assert.ok(shown[0] >= previous[0] && shown[0] - previous[0] <= 1 && shown[1] >= previous[1] && shown[1] - previous[1] <= 1, `${run.label} at ${t}`);
      if (shown[1] > 0) assert.equal(shown[0], run.data.tickets.length, `${run.label}: the label rows follow the tickets`);
      assert.ok(at.links.every((link) => link.shipped === 0 && link.candidate === 0 && link.decided === 0), 'no link yet');
      previous = shown;
    }
    assert.deepEqual(previous, [run.data.tickets.length, run.data.labels.length], run.label);
    const slid = { tickets: false, labels: false };
    for (const t of momentsOf(run.timeline, 'intro')) for (const rect of drawnFor(run, t).rects.filter((item) => item.color === COLOR.cell)) {
      if (rect.w === TICKET.w && rect.x < TICKET.x - 1) slid.tickets = true;
      if (rect.w === LABEL.w && rect.x > LABEL.x + 1) slid.labels = true;
      assert.ok(rect.w !== TICKET.w || (rect.x <= TICKET.x + 1e-9 && rect.x >= TICKET.x - 24 - 1e-9), 'a ticket comes from the left');
      assert.ok(rect.w !== LABEL.w || (rect.x >= LABEL.x - 1e-9 && rect.x <= LABEL.x + 24 + 1e-9), 'a label row comes from the right');
    }
    assert.deepEqual(slid, { tickets: true, labels: true }, run.label);
    const said = drawnFor(run, run.timeline.duration).texts;
    const at = (text, x, y) => said.some((item) => item.text === text && close(item.x, x) && close(item.y, y));
    run.data.tickets.forEach(([id, text], index) => {
      const y = TICKET.y + index * TICKET.pitch + TICKET.h / 2 + 4;
      assert.ok(at(id, TICKET.x + 8, y) && at(text, TICKET.x + 40, y), `${run.label}: ticket ${id} in its row`);
    });
    run.data.labels.forEach(([id, label], index) => {
      const y = LABEL.y + index * LABEL.pitch + LABEL.h / 2 + 4;
      assert.ok(at(id, LABEL.x + 8, y) && at(label, LABEL.x + 40, y), `${run.label}: label row ${id} in its row`);
    });
  }
});

// A frame's outlines, each with whether a line dash was set when it was drawn.
const dashedOutlines = (run, seconds) => {
  const out = motionRecorder(W, H);
  let dash = [];
  const ctx = new Proxy(out.ctx, {
    get: (target, key) => {
      if (key === 'setLineDash') return (value) => { dash = value; };
      if (key === 'strokeRect') return (...args) => { target.strokeRect(...args); out.strokes[out.strokes.length - 1].dashed = dash.length > 0; };
      return target[key];
    },
    set: (target, key, value) => { target[key] = value; return true; },
  });
  drawScene(ctx, sceneFor(run, seconds));
  return out.strokes;
};
const ends = (run) => sceneFor(run, run.timeline.duration).links.map((link) => ({ link, ticket: ticketPoint(link.ticket), label: labelPoint(link.label) }));
const onLine = ([x0, y0, x1, y1], { ticket, label }) => {
  const [ax, ay, bx, by] = [ticket[0] + 2, ticket[1], label[0] - 2, label[1]];
  const at = (x) => ay + (by - ay) * ((x - ax) / (bx - ax));
  return [[x0, y0], [x1, y1], [x0, y1], [x1, y0]].filter(([x, y]) => close(y, at(x), 1e-6)).length >= 2;
};

test('each further input: what shipped links each ticket to the last row that carries its id, one after another from the ticket, and leaves when the grouping starts', () => {
  for (const run of alternates) {
    const during = sceneFor(run, beatIn(run, 'shipped').start + 3.5);
    const lastRow = (id) => run.data.labels.map(([labelId]) => labelId).lastIndexOf(id);
    const shippedIds = run.trace.shipped.rows.map(([id]) => id);
    const byRow = (pairs) => pairs.sort((one, other) => one[1] - other[1]);
    assert.deepEqual(byRow(during.links.filter((link) => link.shipped === 1).map((link) => [during.tickets[link.ticket].id, link.label])), byRow(shippedIds.map((id) => [id, lastRow(id)])), run.label);
    assert.ok(during.links.every((link) => link.candidate === 0 && link.decided === 0));
    assert.ok([...during.tickets, ...during.labels].every((row) => row.decided === 0), 'nothing is reported');
    const reached = new Map();
    let partial = 0;
    for (const t of momentsOf(run.timeline, 'shipped', 0.02)) {
      for (const box of segments(drawnFor(run, t), COLOR.amber)) {
        const owner = ends(run).find((end) => onLine(box, end));
        assert.ok(owner, `${run.label}: an amber line at ${t.toFixed(2)} lies between a ticket and its label row`);
        assert.ok(close(box[0], owner.ticket[0] + 2, 1e-6), `${run.label}: and starts at its ticket`);
        if (box[2] - box[0] < owner.label[0] - owner.ticket[0] - 6) partial += 1;
        else if (!reached.has(owner.link.label)) reached.set(owner.link.label, t);
      }
    }
    assert.ok(partial > 0, `${run.label}: a line of what shipped is seen half drawn`);
    assert.deepEqual([...reached.keys()], shippedIds.map(lastRow), `${run.label}: one after another, in the order of the tickets`);
    const after = sceneFor(run, beatIn(run, 'group').start + 2);
    assert.ok(after.links.every((link) => link.shipped === 0 && link.candidate === 1), `${run.label}: its links leave when the grouping starts`);
    assert.equal(after.links.length, run.data.labels.filter(([id]) => run.data.tickets.some(([ticketId]) => ticketId === id)).length, 'one link for every label row that has a ticket');
    assert.equal(after.shippedLine, 1, 'its summary stays written');
  }
});

test('each further input: the grey and the decided lines grow from the label row, decided in the order they are explained, and the outline of a row with no partner grows from its middle', () => {
  for (const run of alternates) {
    for (const [kindsOf, color] of [[['group'], COLOR.dim], [['join', 'conflict'], COLOR.green], [['conflict'], COLOR.red]]) {
      let partial = 0;
      for (const kind of kindsOf) for (const t of momentsOf(run.timeline, kind)) for (const box of segments(drawnFor(run, t), color)) {
        const owner = ends(run).find((end) => onLine(box, end));
        assert.ok(owner, `${run.label}: a ${color} line at ${t} lies between a ticket and its label row`);
        assert.ok(close(box[2], owner.label[0] - 2, 1e-6), `${run.label}: and starts at its label row at ${t}`);
        if (box[2] - box[0] < owner.label[0] - owner.ticket[0] - 6) partial += 1;
      }
      assert.ok(partial > 0, `${run.label}: a ${color} line is seen half drawn`);
    }
    const decidedIds = (at) => [...at.tickets, ...at.labels].filter((row) => row.decided === 1).map((row) => row.id).join(' ');
    const order = (statuses) => [...run.trace.tickets, ...run.trace.labels].filter((row) => statuses.includes(row.status)).map((row) => row.id).join(' ');
    assert.equal(decidedIds(sceneFor(run, beatIn(run, 'join').start + 0.3)), '');
    assert.equal(decidedIds(sceneFor(run, beatIn(run, 'join').start + 2)), order(['joined', 'used']), run.label);
    assert.equal(decidedIds(sceneFor(run, beatIn(run, 'conflict').start + 2)), order(['joined', 'used', 'conflict']), run.label);
    assert.equal(decidedIds(sceneFor(run, beatIn(run, 'missing').start + 2)), order(['joined', 'used', 'conflict', 'unlabeled', 'orphan']), run.label);
    for (let t = 0; t <= run.timeline.duration; t += 0.05) {
      const { results, practice } = sceneFor(run, t);
      if (results.conflict > 0) assert.equal(results.joined, 1, `${run.label} at ${t}`);
      if (results.missing > 0) assert.equal(results.conflict, 1, `${run.label} at ${t}`);
      if (results.account > 0) assert.equal(results.missing, 1, `${run.label} at ${t}`);
      if (practice > 0) assert.equal(results.account, 1, `${run.label} at ${t}`);
    }
    const alone = (t) => drawnFor(run, t).strokes.filter((entry) => entry.color === COLOR.amber && entry.y > 70 && entry.y < 330).map((entry) => [micro(entry.x + entry.w / 2), micro(entry.y + entry.h / 2), micro(entry.w)]);
    const middles = [...run.trace.tickets.map((row, index) => [row, TICKET, index]), ...run.trace.labels.map((row, index) => [row, LABEL, index])]
      .filter(([row]) => row.status === 'unlabeled' || row.status === 'orphan')
      .map(([, spec, index]) => [micro(spec.x + spec.w / 2), micro(spec.y + index * spec.pitch + spec.h / 2), spec.w - 1]);
    assert.equal(middles.length, run.trace.report.unlabeled.length + run.trace.report.orphans.length, run.label);
    let seenHalf = false;
    for (const t of momentsOf(run.timeline, 'missing')) for (const [x, y, w] of alone(t)) {
      const middle = middles.find(([mx, my]) => close(x, mx) && close(y, my));
      assert.ok(middle, `${run.label}: an outline at ${t} is centred on a row with no partner`);
      if (w < middle[2] - 1) seenHalf = true;
    }
    assert.ok(seenHalf, `${run.label}: an outline is seen growing`);
    assert.deepEqual(alone(run.timeline.duration).sort(), middles.sort(), run.label);
    // At the end the outline of every row with no partner is dashed, as in the key, and every other outline solid.
    const outlines = dashedOutlines(run, run.timeline.duration).filter((entry) => entry.y > 70 && entry.y < 330 && entry.color !== '#232c40');
    const isAlone = ([x, y]) => middles.some(([mx, my]) => close(x, mx) && close(y, my));
    assert.deepEqual(outlines.map((entry) => [isAlone([micro(entry.x + entry.w / 2), micro(entry.y + entry.h / 2)]), entry.dashed]).sort(),
      [...run.trace.tickets, ...run.trace.labels].map((row) => [row.status === 'unlabeled' || row.status === 'orphan', row.status === 'unlabeled' || row.status === 'orphan']).sort(), run.label);
  }
});

test('each further input: the final scene holds every decision, its own report, its accounting, what shipped and its practice lines', () => {
  for (const run of alternates) {
    const end = sceneFor(run, run.timeline.duration);
    assert.equal(end.finished, true);
    assert.ok([...end.tickets, ...end.labels].every((row) => row.decided === 1) && end.links.every((link) => link.decided === 1 && link.shipped === 0));
    assert.deepEqual(end.results, { joined: 1, conflict: 1, missing: 1, account: 1 });
    assert.deepEqual([end.shippedLine, end.practice], [1, 1]);
    const drawn = drawnFor(run, run.timeline.duration);
    // The panel, each line where the lesson's stands: the joined rows one under another and the agreeing id just under
    // them, the conflict, the rows without a partner and the accounting at their own heights.
    const said = (color) => drawn.texts.filter((item) => item.color === color && item.alpha === 1 && item.x >= 640).map((item) => [item.text, item.y]);
    const { rows, report } = run.trace;
    const [contested] = Object.keys(report.conflicts);
    const statuses = (status) => run.trace.labels.filter((row) => row.status === status).length;
    assert.deepEqual(said(COLOR.green), [[`joined: ${rows.length} rows`, 88]], run.label);
    assert.deepEqual(said(COLOR.ink), [...rows.map(([id, , given], index) => [`${id}  ${given}`, 108 + index * 18]),
      [`tickets: ${rows.length} + ${report.unlabeled.length} + 1 = ${run.data.tickets.length}`, 290],
      [`label rows: ${statuses('used')} + ${statuses('conflict')} + ${statuses('orphan')} = ${run.data.labels.length}`, 308]], run.label);
    assert.deepEqual(said(COLOR.red), [[`labels disagree: ${contested}`, 200], [report.conflicts[contested].join(', '), 218]], run.label);
    assert.deepEqual(said(COLOR.amber), [[`no label for the ticket: ${report.unlabeled.join(' ')}`, 244], [`no ticket for the label: ${report.orphans.join(' ')}`, 262]], run.label);
    assert.ok(said(COLOR.dim).some(([text, y]) => text === `labeled twice, the same: ${report.agreeing[0]}` && y === 108 + rows.length * 18 + 4), run.label);
    const bottom = drawn.texts.filter((item) => item.color === COLOR.amber && item.x === LEFT && item.y > 330 && item.y < 400).map((item) => item.text);
    const shippedConflict = run.trace.shipped.rows.find(([id]) => id === contested);
    assert.deepEqual(bottom, [`what shipped: ${run.trace.shipped.rows.length} rows, with ${contested} as ${shippedConflict[2]} by its later row, and no report at all`, ...practiceLines(run.trace.practice)], run.label);
    assert.deepEqual([segments(drawn, COLOR.green).length, segments(drawn, COLOR.red).length, segments(drawn, COLOR.amber).length], [statuses('used'), 2, 0], run.label);
  }
});

test('each further input: every sampled moment is consistent, its rows and links in place and every value in range', () => {
  for (const run of alternates) {
    for (let t = 0; t <= run.timeline.duration; t += 0.2) {
      const at = sceneFor(run, t);
      assert.ok(at.caption.length > 20, `caption at ${t}`);
      assert.deepEqual([at.tickets.length, at.labels.length], [run.data.tickets.length, run.data.labels.length]);
      for (const link of at.links) {
        for (const value of [link.shipped, link.candidate, link.decided]) assert.ok(value >= 0 && value <= 1);
        assert.equal(at.tickets[link.ticket].id, at.labels[link.label].id, 'a link joins a ticket and a label row with the same id');
      }
      for (const value of [...Object.values(at.results), at.shippedLine, at.practice]) assert.ok(value >= 0 && value <= 1);
    }
  }
});

test("the layout detectors, proven on made-up texts, find nothing in the lesson's own frames at the end of any step", () => {
  assert.equal(EM, 0.62, 'texts are measured at 0.62 em a character');
  assert.ok(close(wide('abcd'), 4 * 10.5 * 0.62));
  const made = (texts) => ({ texts: texts.map(([text, x, y, align = 'left', alpha = 1]) => ({ text, x, y, align, alpha, font: '10.5px ui-monospace' })) });
  assert.deepEqual(touching(made([['t21', 100, 100], ['refund', 110, 104]])), ['t21 / refund']);
  assert.deepEqual(touching(made([['t21', 100, 100], ['refund', 110, 104, 'left', 0.5]])), [], 'a faint text is left out');
  assert.deepEqual(touching(made([['abc', 0, 100], ['def', 3 * EM * 10.5 + 0.01, 100]])), [], 'side by side');
  assert.deepEqual(offCanvas(made([['far right', W - 10, 100], ['top', 10, 5]])), ['far right', 'top']);
  // A row's id and its text, drawn where they are: an id of five characters would touch the text.
  const row = (id) => ({ texts: [{ text: id, x: TICKET.x + 8, y: 100, align: 'left', alpha: 1, font: '12px ui-monospace' }, { text: 'refund', x: TICKET.x + 40, y: 100, align: 'left', alpha: 1, font: '10.5px ui-monospace' }] });
  assert.deepEqual(touching(row('t21')), []);
  assert.deepEqual(touching(row('t2100')), ['t2100 / refund']);
  for (const t of restingMoments(lessonRun)) {
    const drawn = drawnFor(lessonRun, t);
    assert.deepEqual(touching(drawn), [], `at ${t.toFixed(2)}`);
    assert.deepEqual(offCanvas(drawn), [], `at ${t.toFixed(2)}`);
  }
});

test('each further input: at the end of every step no text touches another and every text is on the canvas', () => {
  for (const run of alternates) {
    for (const t of restingMoments(run)) {
      const drawn = drawnFor(run, t);
      assert.deepEqual(touching(drawn), [], `${run.label} at ${t.toFixed(2)}`);
      assert.deepEqual(offCanvas(drawn), [], `${run.label} at ${t.toFixed(2)}`);
    }
  }
});
