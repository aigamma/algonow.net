// The lesson animation must replay the real averaging: its trace is compared
// with the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, averageRows, topLabel, vote, ticketKind, ticketMoments, W, H } from '../scenarios/average-teacher-ensemble-soft-labels/visuals/ensembleModel.js';
import { DROP, FLYING, COLOR, LEFT, MX, MY, CELL_W, CELL_H, AVERAGE_GAP, SAYS_X, TABLE_X, TABLE_Y, TABLE_PITCH } from '../scenarios/average-teacher-ensemble-soft-labels/visuals/ensembleModel.js';
import { near, motionRecorder } from './helpers/lesson-motion.mjs';

const read = (relative) => JSON.parse(fs.readFileSync(new URL(relative, import.meta.url), 'utf8'));
const data = read('../scenarios/average-teacher-ensemble-soft-labels/python/fixtures/tickets.json');
const expected = read('../scenarios/average-teacher-ensemble-soft-labels/python/fixtures/expected-trace.json');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind, label) => timeline.beats.find((beat) => beat.kind === kind && (label === undefined || beat.label === label));
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-12, `${a} != ${b}`);
const LABELS = data.labels;

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  const fourth = data.tickets[3].teachers;
  const averaged = averageRows(fourth);
  close(averaged[0], 1 / 3);
  close(averaged[1], 1.7 / 3);
  close(averaged[2], 0.1);
  assert.equal(topLabel(averaged, LABELS), 'cancel');
  assert.equal(vote(fourth, LABELS), 'refund');
  const weighted = averageRows(fourth, [3, 1, 1]);
  close(weighted[0], 0.22);
  close(weighted[1], 0.7);
  close(weighted[2], 0.08);
  assert.deepEqual(averageRows([[0.2, 0.3, 0.5]]), [0.2, 0.3, 0.5]);
  assert.equal(topLabel([0.4, 0.4, 0.2], LABELS), 'refund', 'the earliest label wins a tie');
  assert.equal(vote([[0.8, 0.1, 0.1], [0.1, 0.8, 0.1], [0.1, 0.1, 0.8]], LABELS), 'refund', 'one vote each: the earliest label');
  assert.throws(() => averageRows([]), /no rows to average/);
  assert.throws(() => averageRows([[0.5, 0.5], [0.2, 0.3, 0.5]]), /zip\(\) argument 2 is longer than argument 1/);
  assert.throws(() => averageRows([[2.1, 0.9, 0.6], [0.2, 0.3, 0.5]]), /a row must sum to 1, got 3\.60/);
  assert.throws(() => averageRows(fourth, [3, 1]), /shorter/);
  assert.throws(() => averageRows(fourth, [0, 0, 0]), /weights must sum to more than 0/);
  assert.deepEqual(trace.tickets.map(ticketKind), ['agree', 'alone', 'alone', 'rescued', 'agree', 'shared']);
  assert.equal(data.tickets.length, 6, 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under two seconds, about half a minute in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 2 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['intro', 'ticket', 'ticket', 'ticket', 'ticket', 'ticket', 'ticket', 'tally', 'practice']);
  const tickets = timeline.beats.filter((beat) => beat.kind === 'ticket');
  assert.deepEqual(tickets.map((beat) => beat.label), ['t1', 't2', 't3', 't4', 't5', 't6']);
  assert.deepEqual(tickets.map((beat) => beat.slow), [true, false, false, false, false, false], 'only the first ticket walks its columns slowly');
  for (const beat of tickets) assert.ok(ticketMoments(beat, 3).tableAt + 0.3 + 0.1 <= beat.duration, `${beat.label}: its results line is written before the beat ends`);
  assert.ok(beatOf('ticket', 't4').duration > beatOf('ticket', 't5').duration, 'the ticket that separates the vote from the average gets more time than one where everyone agrees');
});

test('captions state the measured rows, labels, and counts', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['6 support tickets and 3 teachers',
    'What shipped trained the student on teacher a alone',
    't1, gold refund. Walk the columns, one class at a time: refund 0.80, 0.70, 0.90 gives 0.80; cancel 0.15, 0.20, 0.05 gives 0.13; upgrade 0.05, 0.10, 0.05 gives 0.07',
    't2, gold cancel. Teacher a says refund, alone. The average is 0.30 0.60 0.10: cancel. A mistake only one teacher makes is outvoted',
    't3, gold upgrade. Teacher c says cancel, alone. The average is 0.08 0.28 0.63: upgrade.',
    't4, gold cancel. Teachers b and c lean refund at 0.50 and 0.45, so a vote says refund. Teacher a is sure of cancel at 0.90, and the average says cancel: 0.57 against 0.33',
    't5, gold refund. Everyone agrees, and the average is 0.73 0.18 0.08',
    't6, gold upgrade. Teachers a and b are sure of cancel, at 0.80 and 0.75. The average says cancel at 0.62: a mistake the teachers share survives the average',
    'Right answers out of 6: each teacher alone 4, 4, 4; a vote of top labels 4; the averaged rows 5',
    'Practice variation: weights 3, 1, 1 make teacher a count 3 times. Still 5 of 6. Where a is right, t4 moves from 0.57 to 0.70 on cancel. Where a is wrong, t2 moves from 0.60 to 0.50 on cancel']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  assert.equal(captions.split('A mistake only one teacher makes is outvoted').length, 2, 'said once');
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('the first ticket averages its columns one at a time, in label order, before any verdict', () => {
  const beat = beatOf('ticket', 't1');
  const { step, sweepEnd, verdictAt } = ticketMoments(beat, 3);
  assert.equal(step, 0.8);
  const seen = [];
  let previous = [0, 0, 0];
  for (let t = beat.start; t < beat.start + beat.duration; t += 0.05) {
    const at = scene(t);
    assert.equal(at.ticket.id, 't1');
    at.columns.forEach((done, column) => {
      assert.ok(done >= previous[column], 'an averaged column stays averaged');
      if (done && column > 0) assert.equal(at.columns[column - 1], 1, 'columns are averaged left to right');
    });
    previous = at.columns;
    if (at.focusColumn !== null) {
      if (seen[seen.length - 1] !== at.focusColumn) seen.push(at.focusColumn);
      assert.equal(at.columns[at.focusColumn], 0, 'the column in hand has no mean written yet');
      assert.equal(at.verdict, 0, 'no verdict while a column is in hand');
    }
    if (at.verdict > 0) assert.deepEqual(at.columns, [1, 1, 1], 'the verdicts wait for the last column');
  }
  assert.deepEqual(seen, [0, 1, 2]);
  assert.equal(scene(beat.start + sweepEnd - 0.01).verdict, 0);
  assert.equal(scene(beat.start + verdictAt + 0.31).verdict, 1);
});

test('every ticket beat shows its own ticket, and its results line only after its verdicts', () => {
  trace.tickets.forEach((ticket, index) => {
    const beat = beatOf('ticket', ticket.id);
    const start = scene(beat.start + 0.05);
    assert.equal(start.ticket.id, ticket.id);
    assert.deepEqual(start.ticket.rows, data.tickets[index].teachers, 'the rows on show are the ticket\'s own');
    assert.deepEqual(start.columns, [0, 0, 0]);
    assert.equal(start.results[index].alpha, 0);
    for (let t = beat.start; t < beat.start + beat.duration; t += 0.05) {
      const at = scene(t);
      if (at.results[index].alpha > 0) assert.equal(at.verdict, 1, 'the results line follows the verdicts');
      at.results.forEach((result, other) => {
        if (other < index) assert.equal(result.alpha, 1, 'earlier tickets stay in the results');
        if (other > index) assert.equal(result.alpha, 0, 'later tickets are not shown early');
      });
      assert.equal(at.tally, 0);
    }
    const end = scene(beat.start + beat.duration - 0.01);
    assert.equal(end.results[index].alpha, 1);
    assert.deepEqual([end.results[index].gold, end.results[index].vote, end.results[index].top], [ticket.gold, ticket.vote, ticket.top]);
    assert.deepEqual(end.ticket.averaged, expected.tickets[index].averaged);
  });
});

test('the tally waits for all six tickets, and the final scene holds every result and the practice line', () => {
  const tally = beatOf('tally');
  assert.equal(scene(tally.start).tally, 0);
  assert.ok(scene(tally.start).results.every((result) => result.alpha === 1));
  assert.equal(scene(tally.start + tally.duration - 0.01).tally, 1);
  const practice = beatOf('practice');
  assert.equal(scene(practice.start).practice, 0);
  assert.deepEqual([practice.helped, practice.hurt], ['t4', 't2']);
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual([end.tally, end.practice, end.verdict, end.fade], [1, 1, 1, 1]);
  assert.deepEqual(end.columns, [1, 1, 1]);
  assert.equal(end.focusColumn, null);
  assert.equal(end.ticket.id, 't6', 'the last ticket stays on show');
  assert.deepEqual(end.right, expected.right);
  assert.deepEqual(end.results.map((result) => [result.id, result.vote, result.top]), expected.tickets.map((ticket) => [ticket.id, ticket.vote, ticket.top]));
  assert.deepEqual(end.practiceTickets, { helped: 't4', hurt: 't2' });
});

test('every sampled moment is consistent: a real ticket on show, values in range', () => {
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const at = scene(t);
    assert.ok(at.caption.length > 20, `caption at ${t}`);
    assert.ok(at.ticket.index >= 0 && at.ticket.index < 6);
    assert.deepEqual(at.ticket.rows, data.tickets[at.ticket.index].teachers);
    assert.equal(at.results.length, 6);
    for (const value of [at.fade, at.verdict, at.tally, at.practice, ...at.columns, ...at.results.map((result) => result.alpha)]) assert.ok(value >= 0 && value <= 1);
    assert.ok(at.focusColumn === null || (at.focusColumn >= 0 && at.focusColumn < 3));
    if (at.tally > 0) assert.ok(at.results.every((result) => result.alpha === 1), 'the counts appear after every ticket');
    if (at.practice > 0 && !at.finished) assert.equal(at.tally, 1);
    if (at.beat === 'intro') {
      assert.equal(at.ticket.id, 't1');
      assert.deepEqual(at.columns, [0, 0, 0]);
      assert.ok(at.results.every((result) => result.alpha === 0));
    }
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
  for (const needed of ['fillRect', 'fillText', 'strokeRect']) assert.ok(calls.has(needed), needed);
});

// ---------------------------------------------------------------- motion

const drawnAt = (seconds) => { const out = motionRecorder(W, H); drawScene(out.ctx, scene(seconds)); return out; };
const rising = (values, what) => values.forEach((value, step) => step === 0 || assert.ok(value >= values[step - 1] - 1e-9, `${what} only goes one way`));
const distinct = (values) => new Set(values.map((value) => value.toFixed(2))).size;
const span = (from, to, every = 0.02) => { const out = []; for (let t = from; t <= to + 1e-9; t += every) out.push(t); return out; };
const momentsIn = (beat) => span(beat.start, beat.start + beat.duration - 1e-6);
const f2 = (x) => x.toFixed(2);
const AVERAGE_Y = MY + 3 * CELL_H + AVERAGE_GAP;
const centerX = (column) => MX + column * CELL_W + CELL_W / 2;
const barAt = (drawn, x, y) => drawn.rects.find((item) => (item.color === COLOR.bar || item.color === COLOR.barTop) && item.alpha > 0 && near(item.x, x + 4) && near(item.y, y + CELL_H - 10));
const ticketBeats = timeline.beats.filter((beat) => beat.kind === 'ticket');
const starredOf = (label, gold) => (label === gold ? label : `${label}*`);

test("the bars of every ticket's cells grow as the ticket comes on show, one cell after another", () => {
  for (const beat of [beatOf('intro'), ...ticketBeats]) {
    const ticket = trace.tickets[beat.kind === 'intro' ? 0 : beat.index];
    const widths = ticket.rows.map((values) => values.map(() => []));
    const firsts = [];
    for (const t of momentsIn(beat)) {
      const drawn = drawnAt(t);
      ticket.rows.forEach((values, row) => values.forEach((value, column) => {
        const bar = barAt(drawn, MX + column * CELL_W, MY + row * CELL_H);
        if (!bar || bar.w <= 0) return;
        if (!widths[row][column].length) firsts.push(row * 3 + column);
        widths[row][column].push(bar.w);
      }));
    }
    ticket.rows.forEach((values, row) => values.forEach((value, column) => {
      const seen = widths[row][column];
      rising(seen, `${ticket.id}'s bar of teacher ${row} for ${LABELS[column]}`);
      assert.ok(distinct(seen) >= 5 && near(seen[seen.length - 1], (CELL_W - 8) * value), `${ticket.id}: the bar of ${f2(value)} is seen growing to its length`);
    }));
    assert.deepEqual(firsts, [0, 1, 2, 3, 4, 5, 6, 7, 8], `${ticket.id}: the bars start growing one cell after another, row by row`);
  }
});

test('the amber band grows down over the first column, then slides on to each next one', () => {
  const full = AVERAGE_Y + CELL_H - MY + 22;
  for (const label of ['t1', 't4']) {
    const xs = [];
    const heights = [];
    for (const t of momentsIn(beatOf('ticket', label))) {
      const band = drawnAt(t).rects.find((item) => item.color === COLOR.amber && near(item.alpha, 0.16));
      if (!band) continue;
      xs.push(band.x);
      if (near(band.x, MX)) heights.push(band.h);
      else assert.ok(near(band.h, full), 'the band covers the whole column once it slides');
    }
    rising(xs, `${label}'s band`);
    rising(heights, `${label}'s band over the first column`);
    assert.ok(distinct(heights) >= (label === 't1' ? 5 : 3) && near(heights[heights.length - 1], full), `${label}: the band is seen growing down the first column`);
    assert.ok(near(xs[0], MX) && near(xs[xs.length - 1], MX + 2 * CELL_W) && distinct(xs) >= (label === 't1' ? 10 : 5), `${label}: the band is seen sliding from the first column to the last`);
  }
});

test('the three values of the column in hand travel straight down into the averaged row, and its mean is written as they arrive', () => {
  for (const label of ['t1', 't4']) {
    const beat = beatOf('ticket', label);
    const ticket = trace.tickets[beat.index];
    const { step } = ticketMoments(beat, 3);
    for (let column = 0; column < 3; column += 1) {
      const shares = [];
      let writtenAfter = null;
      for (const t of momentsIn(beat)) {
        if (t - beat.start < 0.5 + column * step - 1e-9) continue;
        const drawn = drawnAt(t);
        const copies = drawn.texts.filter((item) => near(item.alpha, FLYING) && near(item.x, centerX(column))).sort((one, other) => one.y - other.y);
        const mean = drawn.texts.find((item) => item.text === f2(ticket.averaged[column]) && near(item.x, centerX(column)) && near(item.y, AVERAGE_Y + 24) && item.alpha === 1);
        if (copies.length) {
          assert.equal(copies.length, 3, 'one value from each teacher');
          assert.ok(!mean, 'the mean is not written while its values are on their way');
          assert.deepEqual(copies.map((copy) => copy.text).sort(), ticket.rows.map((values) => f2(values[column])).sort(), "the column's own values");
          const share = (copies[0].y - (MY + 24)) / (AVERAGE_Y - MY);
          if (!near(copies[0].y, copies[2].y)) copies.forEach((copy, row) => {
            assert.equal(copy.text, f2(ticket.rows[row][column]), `teacher ${row}'s value`);
            assert.ok(near(copy.y, MY + row * CELL_H + 24 + (AVERAGE_Y - MY - row * CELL_H) * share, 1e-6), 'the three keep to the same share of their ways, straight down');
          });
          shares.push(share);
        }
        if (mean && writtenAfter === null) writtenAfter = shares.length ? shares[shares.length - 1] : -1;
      }
      rising(shares, `${label}'s ${LABELS[column]} values`);
      assert.ok(distinct(shares) >= (label === 't1' ? 10 : 4) && shares[0] < 0.2, `${label}: the ${LABELS[column]} values are seen travelling down`);
      assert.ok(writtenAfter > 0.9, `${label}: the ${LABELS[column]} mean is written as its values arrive`);
    }
  }
});

test("each mean's bar grows once the mean is written", () => {
  for (const label of ['t1', 't4']) {
    const ticket = trace.tickets[beatOf('ticket', label).index];
    const widths = [[], [], []];
    for (const t of momentsIn(beatOf('ticket', label))) {
      const drawn = drawnAt(t);
      for (let column = 0; column < 3; column += 1) {
        const bar = barAt(drawn, MX + column * CELL_W, AVERAGE_Y);
        if (bar && bar.w > 0) widths[column].push(bar.w);
      }
    }
    widths.forEach((seen, column) => {
      rising(seen, `${label}'s ${LABELS[column]} mean bar`);
      assert.ok(distinct(seen) >= 5 && near(seen[seen.length - 1], (CELL_W - 8) * ticket.averaged[column], 1e-6), `${label}: the ${LABELS[column]} mean's bar is seen growing`);
    });
  }
});

test("the verdicts and the vote drop in beside the table, and each ticket's results line drops into place", () => {
  trace.tickets.forEach((ticket, index) => {
    const beat = beatOf('ticket', ticket.id);
    const places = [
      ...ticket.tops.map((top, row) => [starredOf(top, ticket.gold), SAYS_X, MY + row * CELL_H + 27]),
      [starredOf(ticket.top, ticket.gold), SAYS_X, AVERAGE_Y + 27],
      [starredOf(ticket.vote, ticket.gold), LEFT + 232, AVERAGE_Y + CELL_H + 30],
      [ticket.id, TABLE_X, TABLE_Y + 16 + index * TABLE_PITCH],
    ];
    for (const [text, x, rest] of places) {
      const ys = [];
      for (const t of momentsIn(beat)) {
        const item = drawnAt(t).texts.find((each) => each.text === text && near(each.x, x) && each.alpha > 0 && each.y <= rest + 1e-9 && each.y >= rest - DROP - 1e-9);
        if (item) ys.push(item.y);
      }
      rising(ys, `${ticket.id}: ${text}`);
      assert.ok(distinct(ys) >= 5 && near(ys[ys.length - 1], rest), `${ticket.id}: "${text}" drops into place`);
    }
  });
});

test('the counts drop in one after another, in the order the narration names them, and so do the practice lines', () => {
  for (const [kind, prefixes] of [['tally', ['each teacher alone', 'a vote of top labels', 'the averaged rows']], ['practice', ['practice: weights 3 1 1', 'where a is right', 'where a is wrong']]]) {
    const firsts = [];
    for (const prefix of prefixes) {
      const ys = [];
      let first = null;
      for (const t of momentsIn(beatOf(kind))) {
        const item = drawnAt(t).texts.find((each) => each.alpha > 0 && each.text.startsWith(prefix));
        if (item) { ys.push(item.y); first ??= t; }
      }
      rising(ys, prefix);
      assert.ok(distinct(ys) >= 5, `"${prefix}" is seen dropping into place`);
      firsts.push(first);
    }
    rising(firsts, `the order the ${kind} lines come in`);
    assert.ok(firsts[0] < firsts[1] && firsts[1] < firsts[2], `the ${kind} lines come in one after another`);
  }
});

// ------------------------------------------------------------------ further inputs
// After each rest the figure averages two further sets of tickets, each traced by the Python solution in
// alternate-traces.json: five billing, login and outage tickets with weights 2, 1, 1, where teacher c rescues a ticket
// that teacher a gets wrong with b, b and c share a mistake while a is right, and so the practice follows only the
// ticket a gets wrong alone; then six bug, feature and question tickets, where on one the teachers split three ways, so
// a vote falls to the earliest label while the average weighs how sure each one is. Each must replay its stored trace;
// its captions must state its own rows, labels and counts; its bars, band, values, verdicts, results and counts must
// move as the lesson's do, at its own places; and every text must stay on the canvas and apart from the others.
import { helpedTicket, hurtTicket, TABLE_COLUMNS } from '../scenarios/average-teacher-ensemble-soft-labels/visuals/ensembleModel.js';

const alternateTraces = read('../scenarios/average-teacher-ensemble-soft-labels/python/fixtures/alternate-traces.json');
// A further input the model refuses fails the further tests one by one and leaves the lesson's own to run.
const timelineOf = (trace) => { try { return buildTimeline(trace); } catch (error) { return { error, beats: [], markers: [], duration: 0 }; } };
const alternates = read('../scenarios/average-teacher-ensemble-soft-labels/python/fixtures/alternate-inputs.json').map((input, index) => {
  const own = buildTrace(input);
  return { label: `input ${index + 2}`, data: input, stored: alternateTraces[index], trace: own, timeline: timelineOf(own) };
});
const lessonRun = { label: 'the lesson', data, stored: expected, trace, timeline };
const sceneFor = (run, seconds) => sceneAt(run.timeline, run.trace, run.data, seconds);
const drawnFor = (run, seconds) => { const out = motionRecorder(W, H); drawScene(out.ctx, sceneFor(run, seconds)); return out; };
const beatIn = (run, kind, label) => run.timeline.beats.find((beat) => beat.kind === kind && (label === undefined || beat.label === label));
const ticketBeatsOf = (run) => run.timeline.beats.filter((beat) => beat.kind === 'ticket');
const listOf = (items) => (items.length === 1 ? items[0] : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`);
// A set of tickets read again from the input alone, without the model: each row's top label, the vote, the column
// means and their top label, the practice's weighted means, each ticket's kind, and the counts.
const readTickets = (input) => {
  const { labels, teachers, weights } = input;
  const topOf = (values) => labels[values.indexOf(Math.max(...values))];
  const meanOf = (rows, by) => labels.map((label, column) => rows.reduce((sum, row, r) => sum + row[column] * by[r], 0) / by.reduce((sum, weight) => sum + weight, 0));
  const tickets = input.tickets.map((ticket) => {
    const rows = ticket.teachers;
    const tops = rows.map(topOf);
    const counts = labels.map((label) => tops.filter((top) => top === label).length);
    const mean = meanOf(rows, rows.map(() => 1));
    const weighted = meanOf(rows, weights);
    const wrong = teachers.filter((name, r) => tops[r] !== ticket.gold);
    const top = topOf(mean);
    let kind = 'agree';
    if (wrong.length === 1) kind = 'alone';
    else if (wrong.length > 1) kind = new Set(wrong.map((name) => tops[teachers.indexOf(name)])).size > 1 ? 'split' : (top === ticket.gold ? 'rescued' : 'shared');
    return { id: ticket.id, gold: ticket.gold, rows, tops, vote: labels[counts.indexOf(Math.max(...counts))], mean, top, weighted, weightedTop: topOf(weighted), wrong, kind };
  });
  const right = Object.fromEntries(teachers.map((name, r) => [name, tickets.filter((ticket) => ticket.tops[r] === ticket.gold).length]));
  right.vote = tickets.filter((ticket) => ticket.vote === ticket.gold).length;
  right.average = tickets.filter((ticket) => ticket.top === ticket.gold).length;
  right.weighted = tickets.filter((ticket) => ticket.weightedTop === ticket.gold).length;
  return { labels, teachers, weights, tickets, right };
};
// The captions the narration's rules give a set of tickets, written from readTickets alone.
const captionsFrom = (input) => {
  const { labels, teachers, weights, tickets, right } = readTickets(input);
  const at = (values) => values.map(f2).join(' ');
  const firstAlone = tickets.findIndex((ticket, index) => index > 0 && ticket.kind === 'alone');
  const out = [`${tickets.length} support tickets and ${teachers.length} teachers. For each ticket every teacher gives a row of ${labels.length} probabilities: ${listOf(labels)}. What shipped trained the student on teacher ${teachers[0]} alone.`];
  tickets.forEach((ticket, index) => {
    const head = `${ticket.id}, gold ${ticket.gold}.`;
    const gold = labels.indexOf(ticket.gold);
    if (index === 0) {
      out.push(`${head} Walk the columns, one class at a time: ${labels.map((label, column) => `${label} ${ticket.rows.map((row) => f2(row[column])).join(', ')} gives ${f2(ticket.mean[column])}`).join('; ')}. Every teacher and the average say ${ticket.top}.`);
    } else if (ticket.kind === 'agree') {
      out.push(`${head} Everyone agrees, and the average is ${at(ticket.mean)}.`);
    } else if (ticket.kind === 'alone') {
      out.push(`${head} Teacher ${ticket.wrong[0]} says ${ticket.tops[teachers.indexOf(ticket.wrong[0])]}, alone. The average is ${at(ticket.mean)}: ${ticket.top}.${index === firstAlone ? ' A mistake only one teacher makes is outvoted.' : ''}`);
    } else if (ticket.kind === 'split') {
      const others = labels.filter((label) => label !== ticket.top).map((label) => f2(ticket.mean[labels.indexOf(label)]));
      out.push(`${head} Teachers ${listOf(teachers)} split three ways, ${listOf(ticket.tops)}, so a vote falls to the earliest label, ${ticket.vote}. The average weighs how sure each one is and says ${ticket.top} at ${f2(ticket.mean[labels.indexOf(ticket.top)])}, against ${listOf(others)}.`);
    } else {
      const said = ticket.tops[teachers.indexOf(ticket.wrong[0])];
      const column = labels.indexOf(said);
      const their = listOf(ticket.wrong.map((name) => f2(ticket.rows[teachers.indexOf(name)][column])));
      if (ticket.kind === 'rescued') {
        const sure = teachers.find((name, r) => ticket.tops[r] === ticket.gold);
        out.push(`${head} Teachers ${listOf(ticket.wrong)} lean ${said} at ${their}, so a vote says ${ticket.vote}. Teacher ${sure} is sure of ${ticket.gold} at ${f2(ticket.rows[teachers.indexOf(sure)][gold])}, and the average says ${ticket.top}: ${f2(ticket.mean[gold])} against ${f2(ticket.mean[column])}.`);
      } else {
        out.push(`${head} Teachers ${listOf(ticket.wrong)} are sure of ${said}, at ${their}. The average says ${ticket.top} at ${f2(ticket.mean[column])}: a mistake the teachers share survives the average.`);
      }
    }
  });
  out.push(`Right answers out of ${tickets.length}: each teacher alone ${teachers.map((name) => right[name]).join(', ')}; a vote of top labels ${right.vote}; the averaged rows ${right.average}.`);
  const helped = tickets.find((ticket) => ticket.kind === 'rescued' && ticket.tops[0] === ticket.gold);
  const hurt = tickets.find((ticket) => ticket.kind === 'alone' && ticket.tops[0] !== ticket.gold);
  const move = (ticket) => `${ticket.id} moves from ${f2(ticket.mean[labels.indexOf(ticket.gold)])} to ${f2(ticket.weighted[labels.indexOf(ticket.gold)])} on ${ticket.gold}`;
  out.push(`Practice variation: weights ${weights.join(', ')} make teacher ${teachers[0]} count ${weights[0]} times. Still ${right.weighted} of ${tickets.length}.${helped ? ` Where ${teachers[0]} is right, ${move(helped)}.` : ''}${hurt ? ` Where ${teachers[0]} is wrong, ${move(hurt)}.` : ''}`);
  return out;
};
// Every caption of every input, the lesson's first, as the figure states them.
const CAPTIONS = [
  [
    "6 support tickets and 3 teachers. For each ticket every teacher gives a row of 3 probabilities: refund, cancel and upgrade. What shipped trained the student on teacher a alone.",
    "t1, gold refund. Walk the columns, one class at a time: refund 0.80, 0.70, 0.90 gives 0.80; cancel 0.15, 0.20, 0.05 gives 0.13; upgrade 0.05, 0.10, 0.05 gives 0.07. Every teacher and the average say refund.",
    "t2, gold cancel. Teacher a says refund, alone. The average is 0.30 0.60 0.10: cancel. A mistake only one teacher makes is outvoted.",
    "t3, gold upgrade. Teacher c says cancel, alone. The average is 0.08 0.28 0.63: upgrade.",
    "t4, gold cancel. Teachers b and c lean refund at 0.50 and 0.45, so a vote says refund. Teacher a is sure of cancel at 0.90, and the average says cancel: 0.57 against 0.33.",
    "t5, gold refund. Everyone agrees, and the average is 0.73 0.18 0.08.",
    "t6, gold upgrade. Teachers a and b are sure of cancel, at 0.80 and 0.75. The average says cancel at 0.62: a mistake the teachers share survives the average.",
    "Right answers out of 6: each teacher alone 4, 4, 4; a vote of top labels 4; the averaged rows 5.",
    "Practice variation: weights 3, 1, 1 make teacher a count 3 times. Still 5 of 6. Where a is right, t4 moves from 0.57 to 0.70 on cancel. Where a is wrong, t2 moves from 0.60 to 0.50 on cancel."],
  [
    "5 support tickets and 3 teachers. For each ticket every teacher gives a row of 3 probabilities: billing, login and outage. What shipped trained the student on teacher a alone.",
    "t1, gold billing. Walk the columns, one class at a time: billing 0.75, 0.65, 0.80 gives 0.73; login 0.15, 0.20, 0.10 gives 0.15; outage 0.10, 0.15, 0.10 gives 0.12. Every teacher and the average say billing.",
    "t2, gold login. Teachers a and b lean billing at 0.50 and 0.45, so a vote says billing. Teacher c is sure of login at 0.90, and the average says login: 0.55 against 0.33.",
    "t3, gold outage. Teacher c says login, alone. The average is 0.12 0.28 0.60: outage. A mistake only one teacher makes is outvoted.",
    "t4, gold billing. Teachers b and c are sure of login, at 0.85 and 0.80. The average says login at 0.68: a mistake the teachers share survives the average.",
    "t5, gold outage. Teacher a says billing, alone. The average is 0.30 0.08 0.62: outage.",
    "Right answers out of 5: each teacher alone 3, 3, 3; a vote of top labels 3; the averaged rows 4.",
    "Practice variation: weights 2, 1, 1 make teacher a count 2 times. Still 4 of 5. Where a is wrong, t5 moves from 0.62 to 0.55 on outage."],
  [
    "6 support tickets and 3 teachers. For each ticket every teacher gives a row of 3 probabilities: bug, feature and question. What shipped trained the student on teacher a alone.",
    "t1, gold bug. Walk the columns, one class at a time: bug 0.70, 0.85, 0.60 gives 0.72; feature 0.20, 0.10, 0.25 gives 0.18; question 0.10, 0.05, 0.15 gives 0.10. Every teacher and the average say bug.",
    "t2, gold question. Teachers a, b and c split three ways, bug, feature and question, so a vote falls to the earliest label, bug. The average weighs how sure each one is and says question at 0.45, against 0.23 and 0.32.",
    "t3, gold feature. Teacher a says bug, alone. The average is 0.30 0.58 0.12: feature. A mistake only one teacher makes is outvoted.",
    "t4, gold question. Teachers b and c lean feature at 0.55 and 0.50, so a vote says feature. Teacher a is sure of question at 0.85, and the average says question: 0.52 against 0.38.",
    "t5, gold feature. Everyone agrees, and the average is 0.12 0.78 0.10.",
    "t6, gold bug. Teachers a and c are sure of question, at 0.75 and 0.70. The average says question at 0.58: a mistake the teachers share survives the average.",
    "Right answers out of 6: each teacher alone 3, 4, 4; a vote of top labels 3; the averaged rows 5.",
    "Practice variation: weights 3, 1, 1 make teacher a count 3 times. Still 5 of 6. Where a is right, t4 moves from 0.52 to 0.65 on question. Where a is wrong, t3 moves from 0.58 to 0.47 on feature."],
];
// The lesson's own captions as published before the further inputs.
const PUBLISHED = [
    "6 support tickets and 3 teachers. For each ticket every teacher gives a row of 3 probabilities: refund, cancel and upgrade. What shipped trained the student on teacher a alone.",
    "t1, gold refund. Walk the columns, one class at a time: refund 0.80, 0.70, 0.90 gives 0.80; cancel 0.15, 0.20, 0.05 gives 0.13; upgrade 0.05, 0.10, 0.05 gives 0.07. Every teacher and the average say refund.",
    "t2, gold cancel. Teacher a says refund, alone. The average is 0.30 0.60 0.10: cancel. A mistake only one teacher makes is outvoted.",
    "t3, gold upgrade. Teacher c says cancel, alone. The average is 0.08 0.28 0.63: upgrade.",
    "t4, gold cancel. Teachers b and c lean refund at 0.50 and 0.45, so a vote says refund. Teacher a is sure of cancel at 0.90, and the average says cancel: 0.57 against 0.33.",
    "t5, gold refund. Everyone agrees, and the average is 0.73 0.18 0.08.",
    "t6, gold upgrade. Teachers a and b are sure of cancel, at 0.80 and 0.75. The average says cancel at 0.62: a mistake the teachers share survives the average.",
    "Right answers out of 6: each teacher alone 4, 4, 4; a vote of top labels 4; the averaged rows 5.",
    "Practice variation: weights 3, 1, 1 make teacher a count 3 times. Still 5 of 6. Where a is right, t4 moves from 0.57 to 0.70 on cancel. Where a is wrong, t2 moves from 0.60 to 0.50 on cancel."];

test('the further inputs replay what the Python solution does, and their captions state their own rows, labels and counts', () => {
  assert.equal(alternates.length, 2);
  assert.deepEqual(CAPTIONS[0], PUBLISHED, "the lesson's own captions are as published");
  assert.deepEqual(timeline.beats.map((beat) => beat.caption), PUBLISHED);
  assert.deepEqual(captionsFrom(data), PUBLISHED, 'the rules the further captions are read by give the lesson its own');
  alternates.forEach((run, index) => {
    assert.ok(!run.timeline.error, `${run.label}: ${run.timeline.error}`);
    assert.deepEqual(run.trace, run.stored, `${run.label}: the trace is the one the Python solution derives`);
    assert.deepEqual(run.timeline.beats.map((beat) => beat.caption), CAPTIONS[index + 1], `${run.label}: its captions`);
    assert.deepEqual(captionsFrom(run.data), CAPTIONS[index + 1], `${run.label}: its captions say what its tickets say`);
    assert.notDeepEqual(run.data.labels, data.labels, `${run.label}: tickets of its own`);
  });
  const [second, third] = alternates;
  assert.deepEqual(trace.tickets.map(ticketKind), ['agree', 'alone', 'alone', 'rescued', 'agree', 'shared'], 'the lesson has no split');
  assert.deepEqual(second.trace.tickets.map(ticketKind), ['agree', 'rescued', 'alone', 'shared', 'alone']);
  assert.deepEqual(third.trace.tickets.map(ticketKind), ['agree', 'split', 'alone', 'rescued', 'agree', 'shared']);
  // What the lesson's own tickets cannot show: a rescue by a teacher other than a while a is wrong, and a practice
  // that follows only a ticket where a is wrong; and a three-way split, where the vote falls to the earliest label.
  const said = (run) => run.timeline.beats.map((beat) => beat.caption).join(' ');
  assert.ok(said(second).includes('t2, gold login. Teachers a and b lean billing at 0.50 and 0.45, so a vote says billing. Teacher c is sure of login at 0.90, and the average says login: 0.55 against 0.33.'));
  assert.ok(said(second).includes('t4, gold billing. Teachers b and c are sure of login, at 0.85 and 0.80. The average says login at 0.68: a mistake the teachers share survives the average.'));
  assert.ok(said(second).endsWith('Practice variation: weights 2, 1, 1 make teacher a count 2 times. Still 4 of 5. Where a is wrong, t5 moves from 0.62 to 0.55 on outage.'));
  assert.ok(!said(second).includes('Where a is right'), 'there is no rescue by teacher a to follow');
  assert.ok(said(third).includes('t2, gold question. Teachers a, b and c split three ways, bug, feature and question, so a vote falls to the earliest label, bug. The average weighs how sure each one is and says question at 0.45, against 0.23 and 0.32.'));
  assert.ok(said(third).endsWith('Still 5 of 6. Where a is right, t4 moves from 0.52 to 0.65 on question. Where a is wrong, t3 moves from 0.58 to 0.47 on feature.'));
  assert.deepEqual([second, third].map((run) => [beatIn(run, 'practice').helped, beatIn(run, 'practice').hurt]), [[null, 't5'], ['t4', 't3']]);
  assert.deepEqual([second, third].map((run) => [helpedTicket(run.trace)?.id ?? null, hurtTicket(run.trace)?.id ?? null]), [[null, 't5'], ['t4', 't3']]);
  assert.deepEqual([second.trace.right, third.trace.right], [{ a: 3, b: 3, c: 3, vote: 3, average: 4, weighted: 4 }, { a: 3, b: 4, c: 4, vote: 3, average: 5, weighted: 5 }]);
});

test('each further input: the captions refuse what they cannot state truthfully, and the canvas what it has no room for', () => {
  const [second, third] = alternates.map((run) => run.data);
  const refusal = (input) => { try { buildTimeline(buildTrace(input)); return null; } catch (error) { return error.message; } };
  const throws = (input, pattern, what) => { const message = refusal(input); assert.ok(message !== null && pattern.test(message), `${what}: ${message}`); };
  const fits = (input, what) => assert.equal(refusal(input), null, what);
  const edit = (input, change) => { const out = JSON.parse(JSON.stringify(input)); change(out); return out; };
  const rowsOf = (input, id, rows) => edit(input, (out) => { out.tickets.find((ticket) => ticket.id === id).teachers = rows; });
  const rowOf = (input, id, teacher, row) => edit(input, (out) => { out.tickets.find((ticket) => ticket.id === id).teachers[teacher] = row; });
  const label = (input, from, to) => edit(input, (out) => { out.labels = out.labels.map((one) => (one === from ? to : one)); out.tickets.forEach((ticket) => { if (ticket.gold === from) ticket.gold = to; }); });
  fits(second, 'input 2');
  fits(third, 'input 3');
  // Three cells to a row, three teachers to the vote, two to six lines of results above the key.
  throws(edit(third, (out) => { out.labels.push('other'); out.tickets.forEach((ticket) => ticket.teachers.forEach((row) => row.push(0))); }), /^4 labels; each row has room for three cells$/, 'four labels');
  throws(edit(third, (out) => { out.teachers.push('d'); out.weights.push(1); out.tickets.forEach((ticket) => ticket.teachers.push([...ticket.teachers[2]])); }), /^4 teachers; the vote line names three top labels$/, 'four teachers');
  throws(edit(third, (out) => { out.tickets.push({ ...out.tickets[4], id: 't7' }); }), /^7 tickets; the results have room for two to six lines above the key$/, 'seven tickets');
  throws(edit(second, (out) => { out.tickets = out.tickets.slice(0, 1); }), /^1 tickets;/, 'one ticket');
  // Names that fit their places, with room to spare for a wider monospace.
  fits(label(third, 'question', 'questions'), 'a label of nine characters');
  throws(label(third, 'question', 'questionss'), /^the label questionss would crowd the next column of the results$/, 'a label of ten');
  fits(edit(third, (out) => { out.teachers[2] = 'carlos'; }), 'a teacher of six characters');
  throws(edit(third, (out) => { out.teachers[2] = 'charlie'; }), /^teacher charlie would run past the left of its row$/, 'a teacher of seven');
  fits(edit(third, (out) => { out.tickets[5].id = 't6abc'; }), 'an id of five characters');
  throws(edit(third, (out) => { out.tickets[5].id = 't6abcd'; }), /^the ticket t6abcd would crowd its gold label$/, 'an id of six');
  // The practice's weights: the first above one, the others one, short enough to clear their score.
  throws(edit(second, (out) => { out.weights = [1, 1, 1]; }), /^weights 1, 1, 1; the practice says teacher a counts 1 times as much as each other teacher$/, 'equal weights');
  throws(edit(second, (out) => { out.weights = [2, 1, 2]; }), /^weights 2, 1, 2;/, 'a third weight');
  fits(edit(third, (out) => { out.weights = [2.5, 1, 1]; }), 'weights of 25 characters with their heading');
  throws(edit(third, (out) => { out.weights = [2.25, 1, 1]; }), /^the weights 2\.25 1 1 would crowd their score$/, 'weights of 26');
  // One top to every row and to every average as printed, so each verdict names one label.
  throws(rowOf(third, 't5', 1, [0.40, 0.40, 0.20]), /^t5: teacher b's row ties at its top; its verdict names one label$/, 'a row that ties');
  throws(rowsOf(third, 't5', [[0.10, 0.46, 0.44], [0.10, 0.44, 0.46], [0.10, 0.46, 0.44]]), /^t5: the average prints 0\.45 for two labels; the caption names one top$/, 'an average of 0.4533 and 0.4467, which both print 0.45');
  // The first ticket's caption says every teacher and the average say one label.
  throws(edit(third, (out) => { out.tickets.reverse(); }), /^t6 comes first; its caption says every teacher and the average say one label$/, 'a first ticket where teachers differ');
  // A lone mistake is outvoted; never every teacher wrong.
  throws(rowsOf(second, 't3', [[0.10, 0.40, 0.50], [0.10, 0.40, 0.50], [0.05, 0.90, 0.05]]), /^t3: teacher c's mistake is not outvoted; the caption says a mistake only one teacher makes is outvoted$/, 'a lone mistake that wins');
  throws(rowsOf(second, 't3', [[0.10, 0.60, 0.30], [0.15, 0.60, 0.25], [0.10, 0.55, 0.35]]), /^every teacher is wrong on t3; the captions have no words for it$/, 'every teacher wrong');
  // Two teachers that lean, against one that is sure; or two that are sure, and carry the average with them.
  fits(rowOf(third, 't4', 1, [0.05, 0.60, 0.35]), 'a teacher leaning at 0.60');
  throws(rowOf(third, 't4', 1, [0.04, 0.61, 0.35]), /^t4: teacher b gives feature 0\.61; the caption says it leans$/, 'leaning at 0.61');
  fits(rowOf(third, 't4', 0, [0.10, 0.15, 0.75]), 'a teacher sure at 0.75');
  throws(rowOf(third, 't4', 0, [0.10, 0.16, 0.74]), /^t4: teacher a gives question 0\.74; the caption says it is sure$/, 'sure at 0.74');
  throws(rowOf(third, 't6', 2, [0.26, 0.05, 0.69]), /^t6: teacher c gives question 0\.69; the caption says it is sure$/, 'sharing a mistake at 0.69');
  throws(rowsOf(third, 't6', [[0.30, 0.34, 0.36], [0.51, 0.49, 0.00], [0.30, 0.34, 0.36]]), /^t6: the average says feature, not question; the caption says the mistake the teachers share survives$/, 'an average that makes a third mistake');
  // The averaged rows score the most, and the weights leave the score and show their moves.
  throws(edit(second, (out) => { out.tickets.splice(1, 1); }), /^the averaged rows score 3, not the most; the tally draws them green$/, 'no ticket rescued');
  throws(edit(second, (out) => { out.weights = [10, 1, 1]; }), /^the weights take the averaged rows from 4 to 2; the practice says still$/, 'weights that change the score');
  throws(edit(rowsOf(second, 't5', [[0.55, 0.10, 0.35], [0.20, 0.30, 0.50], [0.20, 0.30, 0.50]]), (out) => { out.weights = [1.1, 1, 1]; }), /^t5 prints 0\.45 before and after the weights; the practice says it moves$/, 'a move too small to print');
});

test('each further input: its timeline is a reading pace with a beat for every ticket, and a split as long as a rescue', () => {
  const own = Object.fromEntries(ticketBeats.slice(1).map((beat) => [ticketKind(trace.tickets[beat.index]), beat.duration]));
  for (const run of alternates) {
    const { beats, duration, markers } = run.timeline;
    assert.ok(duration >= 25 && duration <= 45, `${run.label}: duration ${duration}`);
    for (let index = 1; index < markers.length; index += 1) assert.ok(markers[index] > markers[index - 1]);
    for (const beat of beats) assert.ok(beat.duration >= 2 && beat.duration <= 5, `${run.label}: ${beat.kind} lasts ${beat.duration} seconds`);
    assert.deepEqual(beats.map((beat) => beat.kind), ['intro', ...run.data.tickets.map(() => 'ticket'), 'tally', 'practice']);
    const tickets = ticketBeatsOf(run);
    assert.deepEqual(tickets.map((beat) => beat.label), run.data.tickets.map((ticket) => ticket.id));
    assert.deepEqual(tickets.map((beat) => beat.slow), tickets.map((beat, index) => index === 0), 'only the first ticket walks its columns slowly');
    assert.equal(tickets[0].duration, ticketBeats[0].duration);
    for (const beat of tickets) assert.ok(ticketMoments(beat, 3).tableAt + 0.3 + 0.1 <= beat.duration, `${run.label} ${beat.label}: its results line is written before the beat ends`);
    for (const beat of tickets.slice(1)) {
      const kind = ticketKind(run.trace.tickets[beat.index]);
      assert.equal(beat.duration, own[kind === 'split' ? 'rescued' : kind], `${run.label} ${beat.label}: a ${kind} ticket lasts as long as the lesson's ${kind === 'split' ? 'rescue' : kind}`);
    }
    assert.ok(Math.abs(duration - beats.reduce((sum, beat) => sum + beat.duration, 0)) < 1e-9);
  }
});

test('each further input: the first ticket averages its columns one at a time, in label order, before any verdict', () => {
  for (const run of alternates) {
    const beat = ticketBeatsOf(run)[0];
    const { step, sweepEnd, verdictAt } = ticketMoments(beat, 3);
    assert.equal(step, 0.8);
    const seen = [];
    let previous = [0, 0, 0];
    for (let t = beat.start; t < beat.start + beat.duration; t += 0.05) {
      const at = sceneFor(run, t);
      assert.equal(at.ticket.id, run.data.tickets[0].id);
      at.columns.forEach((done, column) => {
        assert.ok(done >= previous[column], 'an averaged column stays averaged');
        if (done && column > 0) assert.equal(at.columns[column - 1], 1, 'columns are averaged left to right');
      });
      previous = at.columns;
      if (at.focusColumn !== null) {
        if (seen[seen.length - 1] !== at.focusColumn) seen.push(at.focusColumn);
        assert.equal(at.columns[at.focusColumn], 0, 'the column in hand has no mean written yet');
        assert.equal(at.verdict, 0, 'no verdict while a column is in hand');
      }
      if (at.verdict > 0) assert.deepEqual(at.columns, [1, 1, 1], 'the verdicts wait for the last column');
    }
    assert.deepEqual(seen, [0, 1, 2], run.label);
    assert.equal(sceneFor(run, beat.start + sweepEnd - 0.01).verdict, 0);
    assert.equal(sceneFor(run, beat.start + verdictAt + 0.31).verdict, 1);
  }
});

test('each further input: every ticket beat shows its own ticket, and its results line only after its verdicts', () => {
  for (const run of alternates) {
    run.trace.tickets.forEach((ticket, index) => {
      const beat = beatIn(run, 'ticket', ticket.id);
      const start = sceneFor(run, beat.start + 0.05);
      assert.equal(start.ticket.id, ticket.id);
      assert.deepEqual(start.ticket.rows, run.data.tickets[index].teachers, "the rows on show are the ticket's own");
      assert.deepEqual(start.columns, [0, 0, 0]);
      assert.equal(start.results[index].alpha, 0);
      for (let t = beat.start; t < beat.start + beat.duration; t += 0.05) {
        const at = sceneFor(run, t);
        if (at.results[index].alpha > 0) assert.equal(at.verdict, 1, 'the results line follows the verdicts');
        at.results.forEach((result, other) => {
          if (other < index) assert.equal(result.alpha, 1, 'earlier tickets stay in the results');
          if (other > index) assert.equal(result.alpha, 0, 'later tickets are not shown early');
        });
        assert.equal(at.tally, 0);
      }
      const end = sceneFor(run, beat.start + beat.duration - 0.01);
      assert.equal(end.results[index].alpha, 1);
      assert.deepEqual([end.results[index].gold, end.results[index].vote, end.results[index].top], [ticket.gold, ticket.vote, ticket.top]);
      assert.deepEqual(end.ticket.averaged, run.stored.tickets[index].averaged);
    });
  }
});

test('each further input: the tally waits for every ticket, and the final scene holds every result and the practice line', () => {
  for (const run of alternates) {
    const tally = beatIn(run, 'tally');
    assert.equal(sceneFor(run, tally.start).tally, 0);
    assert.ok(sceneFor(run, tally.start).results.every((result) => result.alpha === 1));
    assert.equal(sceneFor(run, tally.start + tally.duration - 0.01).tally, 1);
    const practice = beatIn(run, 'practice');
    assert.equal(sceneFor(run, practice.start).practice, 0);
    const end = sceneFor(run, run.timeline.duration);
    assert.equal(end.finished, true);
    assert.deepEqual([end.tally, end.practice, end.verdict, end.fade], [1, 1, 1, 1]);
    assert.deepEqual(end.columns, [1, 1, 1]);
    assert.equal(end.focusColumn, null);
    assert.equal(end.ticket.id, run.data.tickets.at(-1).id, 'the last ticket stays on show');
    assert.deepEqual(end.right, run.stored.right);
    assert.deepEqual(end.results.map((result) => [result.id, result.vote, result.top]), run.stored.tickets.map((ticket) => [ticket.id, ticket.vote, ticket.top]));
    assert.deepEqual(end.practiceTickets, { helped: practice.helped, hurt: practice.hurt });
  }
});

test('each further input: every sampled moment is consistent: a real ticket on show, values in range', () => {
  for (const run of alternates) {
    const count = run.data.tickets.length;
    for (let t = 0; t <= run.timeline.duration; t += 0.2) {
      const at = sceneFor(run, t);
      assert.ok(at.caption.length > 20, `${run.label}: caption at ${t}`);
      assert.ok(at.ticket.index >= 0 && at.ticket.index < count);
      assert.deepEqual(at.ticket.rows, run.data.tickets[at.ticket.index].teachers);
      assert.equal(at.results.length, count);
      for (const value of [at.fade, at.verdict, at.tally, at.practice, ...at.columns, ...at.results.map((result) => result.alpha)]) assert.ok(value >= 0 && value <= 1);
      assert.ok(at.focusColumn === null || (at.focusColumn >= 0 && at.focusColumn < 3));
      if (at.tally > 0) assert.ok(at.results.every((result) => result.alpha === 1), 'the counts appear after every ticket');
      if (at.practice > 0 && !at.finished) assert.equal(at.tally, 1);
      if (at.beat === 'intro') {
        assert.equal(at.ticket.index, 0);
        assert.deepEqual(at.columns, [0, 0, 0]);
        assert.ok(at.results.every((result) => result.alpha === 0));
      }
    }
  }
});

test("each further input: the bars of every ticket's cells grow as the ticket comes on show, one cell after another, the largest of each row lighter", () => {
  for (const run of alternates) {
    for (const beat of [beatIn(run, 'intro'), ...ticketBeatsOf(run)]) {
      const ticket = run.trace.tickets[beat.kind === 'intro' ? 0 : beat.index];
      const widths = ticket.rows.map((values) => values.map(() => []));
      const firsts = [];
      for (const t of momentsIn(beat)) {
        const drawn = drawnFor(run, t);
        ticket.rows.forEach((values, row) => values.forEach((value, column) => {
          const bar = barAt(drawn, MX + column * CELL_W, MY + row * CELL_H);
          if (!bar || bar.w <= 0) return;
          if (!widths[row][column].length) firsts.push(row * 3 + column);
          widths[row][column].push(bar.w);
        }));
      }
      ticket.rows.forEach((values, row) => values.forEach((value, column) => {
        const seen = widths[row][column];
        rising(seen, `${run.label} ${ticket.id}'s bar of teacher ${row} for ${run.data.labels[column]}`);
        assert.ok(distinct(seen) >= 5 && near(seen[seen.length - 1], (CELL_W - 8) * value), `${run.label} ${ticket.id}: the bar of ${f2(value)} is seen growing to its length`);
      }));
      assert.deepEqual(firsts, [0, 1, 2, 3, 4, 5, 6, 7, 8], `${run.label} ${ticket.id}: the bars start growing one cell after another, row by row`);
      const end = drawnFor(run, beat.start + beat.duration - 0.01);
      ticket.rows.forEach((values, row) => values.forEach((value, column) => {
        assert.equal(barAt(end, MX + column * CELL_W, MY + row * CELL_H).color, column === values.indexOf(Math.max(...values)) ? COLOR.barTop : COLOR.bar, `${run.label} ${ticket.id}: teacher ${row}'s largest is lighter`);
      }));
    }
  }
});

test('each further input: the amber band grows down over the first column, then slides on to each next one', () => {
  const full = AVERAGE_Y + CELL_H - MY + 22;
  for (const run of alternates) {
    for (const beat of ticketBeatsOf(run)) {
      const xs = [];
      const heights = [];
      for (const t of momentsIn(beat)) {
        const band = drawnFor(run, t).rects.find((item) => item.color === COLOR.amber && near(item.alpha, 0.16));
        if (!band) continue;
        xs.push(band.x);
        if (near(band.x, MX)) heights.push(band.h);
        else assert.ok(near(band.h, full), 'the band covers the whole column once it slides');
      }
      rising(xs, `${run.label} ${beat.label}'s band`);
      rising(heights, `${run.label} ${beat.label}'s band over the first column`);
      assert.ok(distinct(heights) >= (beat.slow ? 5 : 3) && near(heights[heights.length - 1], full), `${run.label} ${beat.label}: the band is seen growing down the first column`);
      assert.ok(near(xs[0], MX) && near(xs[xs.length - 1], MX + 2 * CELL_W) && distinct(xs) >= (beat.slow ? 10 : 5), `${run.label} ${beat.label}: the band is seen sliding from the first column to the last`);
    }
  }
});

test('each further input: the three values of the column in hand travel straight down into the averaged row, and its mean is written as they arrive', () => {
  for (const run of alternates) {
    for (const beat of ticketBeatsOf(run)) {
      const ticket = run.trace.tickets[beat.index];
      const { step } = ticketMoments(beat, 3);
      for (let column = 0; column < 3; column += 1) {
        const shares = [];
        let writtenAfter = null;
        for (const t of momentsIn(beat)) {
          if (t - beat.start < 0.5 + column * step - 1e-9) continue;
          const drawn = drawnFor(run, t);
          const copies = drawn.texts.filter((item) => near(item.alpha, FLYING) && near(item.x, centerX(column))).sort((one, other) => one.y - other.y);
          const mean = drawn.texts.find((item) => item.text === f2(ticket.averaged[column]) && near(item.x, centerX(column)) && near(item.y, AVERAGE_Y + 24) && item.alpha === 1);
          if (copies.length) {
            assert.equal(copies.length, 3, 'one value from each teacher');
            assert.ok(!mean, 'the mean is not written while its values are on their way');
            assert.deepEqual(copies.map((copy) => copy.text).sort(), ticket.rows.map((values) => f2(values[column])).sort(), "the column's own values");
            const share = (copies[0].y - (MY + 24)) / (AVERAGE_Y - MY);
            if (!near(copies[0].y, copies[2].y)) copies.forEach((copy, row) => {
              assert.equal(copy.text, f2(ticket.rows[row][column]), `teacher ${row}'s value`);
              assert.ok(near(copy.y, MY + row * CELL_H + 24 + (AVERAGE_Y - MY - row * CELL_H) * share, 1e-6), 'the three keep to the same share of their ways, straight down');
            });
            shares.push(share);
          }
          if (mean && writtenAfter === null) writtenAfter = shares.length ? shares[shares.length - 1] : -1;
        }
        rising(shares, `${run.label} ${ticket.id}'s ${run.data.labels[column]} values`);
        assert.ok(distinct(shares) >= (beat.slow ? 10 : 4) && shares[0] < 0.2, `${run.label} ${ticket.id}: the ${run.data.labels[column]} values are seen travelling down`);
        assert.ok(writtenAfter > 0.9, `${run.label} ${ticket.id}: the ${run.data.labels[column]} mean is written as its values arrive`);
      }
    }
  }
});

test("each further input: each mean's bar grows once the mean is written, and the average's largest is lighter once all three are in", () => {
  for (const run of alternates) {
    for (const beat of ticketBeatsOf(run)) {
      const ticket = run.trace.tickets[beat.index];
      const widths = [[], [], []];
      for (const t of momentsIn(beat)) {
        const drawn = drawnFor(run, t);
        for (let column = 0; column < 3; column += 1) {
          const bar = barAt(drawn, MX + column * CELL_W, AVERAGE_Y);
          if (bar && bar.w > 0) widths[column].push(bar.w);
          if (bar && bar.color === COLOR.barTop) assert.ok(sceneFor(run, t).columns.every((done) => done === 1), `${run.label} ${ticket.id}: the average's largest is lighter only once every column is in`);
        }
      }
      widths.forEach((seen, column) => {
        rising(seen, `${run.label} ${ticket.id}'s ${run.data.labels[column]} mean bar`);
        assert.ok(distinct(seen) >= 5 && near(seen[seen.length - 1], (CELL_W - 8) * ticket.averaged[column], 1e-6), `${run.label} ${ticket.id}: the ${run.data.labels[column]} mean's bar is seen growing`);
      });
      const end = drawnFor(run, beat.start + beat.duration - 0.01);
      const best = ticket.averaged.indexOf(Math.max(...ticket.averaged));
      for (let column = 0; column < 3; column += 1) assert.equal(barAt(end, MX + column * CELL_W, AVERAGE_Y).color, column === best ? COLOR.barTop : COLOR.bar, `${run.label} ${ticket.id}: the average's largest is lighter`);
    }
  }
});

test("each further input: the verdicts and the vote drop in beside the table, green where they say the gold label and red where not, and each ticket's results line drops into place", () => {
  for (const run of alternates) {
    run.trace.tickets.forEach((ticket, index) => {
      const beat = beatIn(run, 'ticket', ticket.id);
      const line = TABLE_Y + 16 + index * TABLE_PITCH;
      const places = [
        ...ticket.tops.map((top, row) => [top, SAYS_X, MY + row * CELL_H + 27]),
        [ticket.top, SAYS_X, AVERAGE_Y + 27],
        [ticket.vote, LEFT + 232, AVERAGE_Y + CELL_H + 30],
        [ticket.vote, TABLE_X + TABLE_COLUMNS[2], line],
        [ticket.top, TABLE_X + TABLE_COLUMNS[3], line],
      ];
      for (const [said, x, rest] of places) {
        const text = starredOf(said, ticket.gold);
        const ys = [];
        let last = null;
        for (const t of momentsIn(beat)) {
          const item = drawnFor(run, t).texts.find((each) => each.text === text && near(each.x, x) && each.alpha > 0 && each.y <= rest + 1e-9 && each.y >= rest - DROP - 1e-9);
          if (item) { ys.push(item.y); last = item; }
        }
        rising(ys, `${run.label} ${ticket.id}: ${text}`);
        assert.ok(distinct(ys) >= 5 && near(ys[ys.length - 1], rest), `${run.label} ${ticket.id}: "${text}" drops into place`);
        assert.equal(last.color, said === ticket.gold ? COLOR.green : COLOR.red, `${run.label} ${ticket.id}: "${text}" in its color`);
      }
      const end = drawnFor(run, beat.start + beat.duration - 0.01);
      for (const [text, column] of [[ticket.id, 0], [ticket.gold, 1]]) {
        assert.ok(end.texts.some((each) => each.text === text && near(each.x, TABLE_X + TABLE_COLUMNS[column]) && near(each.y, line) && each.alpha === 1), `${run.label}: "${text}" in its results line`);
      }
    });
  }
});

test('each further input: the counts drop in one after another, and so do the practice lines, each to its own place, with no line for a ticket the practice cannot follow', () => {
  for (const run of alternates) {
    const { teachers, right, weights, labels, tickets } = run.trace;
    const y = TABLE_Y + 16 + tickets.length * TABLE_PITCH + 14;
    const practice = beatIn(run, 'practice');
    const find = (id) => tickets.find((ticket) => ticket.id === id);
    const move = (ticket) => `${ticket.id} ${f2(ticket.averaged[labels.indexOf(ticket.gold)])} to ${f2(ticket.weighted[labels.indexOf(ticket.gold)])}`;
    const lines = {
      tally: [['each teacher alone', 20, teachers.map((name) => right[name]).join('  ')], ['a vote of top labels', 40, String(right.vote)], ['the averaged rows', 60, String(right.average)]],
      practice: [[`practice: weights ${weights.join(' ')}`, 88, `${right.weighted} of ${tickets.length}`]],
    };
    if (practice.helped) lines.practice.push([`where ${teachers[0]} is right`, 108, move(find(practice.helped))]);
    if (practice.hurt) lines.practice.push([`where ${teachers[0]} is wrong`, practice.helped ? 128 : 108, move(find(practice.hurt))]);
    for (const [kind, list] of Object.entries(lines)) {
      const firsts = [];
      for (const [label, offset, value] of list) {
        const ys = [];
        let first = null;
        for (const t of momentsIn(beatIn(run, kind))) {
          const drawn = drawnFor(run, t);
          const item = drawn.texts.find((each) => each.alpha > 0 && each.text === label);
          if (!item) continue;
          ys.push(item.y);
          first ??= t;
          assert.ok(drawn.texts.some((each) => each.text === value && near(each.x, TABLE_X + 170) && near(each.y, item.y)), `${run.label}: "${value}" beside "${label}"`);
        }
        rising(ys, `${run.label}: ${label}`);
        assert.ok(distinct(ys) >= 5 && near(ys[ys.length - 1], y + offset), `${run.label}: "${label}" drops to its place`);
        firsts.push(first);
      }
      for (let index = 1; index < firsts.length; index += 1) assert.ok(firsts[index] > firsts[index - 1], `${run.label}: the ${kind} lines come in one after another`);
    }
    const finished = drawnFor(run, run.timeline.duration);
    assert.deepEqual(finished.texts.filter((item) => near(item.x, TABLE_X) && item.y > y + 70).map((item) => item.text), lines.practice.map(([label]) => label), `${run.label}: the practice lines and no others`);
    assert.equal(finished.texts.find((item) => item.text === String(right.average) && near(item.y, y + 60)).color, COLOR.green, `${run.label}: the averaged rows' count in green`);
  }
});

// ---------------------------------------------------------------- layout
const boxOf = (item) => {
  const size = Number(/(\d+(?:\.\d+)?)px/.exec(item.font)[1]);
  const w = 0.6 * size * item.text.length;
  const x0 = item.align === 'center' ? item.x - w / 2 : item.align === 'right' ? item.x - w : item.x;
  return [x0, item.y - 0.78 * size, x0 + w, item.y + 0.22 * size];
};
const meets = (a, b) => Math.min(a[2], b[2]) > Math.max(a[0], b[0]) && Math.min(a[3], b[3]) > Math.max(a[1], b[1]);
const outside = (box) => box[0] < 0 || box[1] < 0 || box[2] > W || box[3] > H;
// One frame by the site's every-frame audit (scripts/qa/lesson-text-frames.mjs): a text of alpha 0.3 or more past an
// edge, or two of alpha 0.6 or more sharing a quarter of the smaller one's box.
const crowdedIn = (drawn) => {
  const texts = drawn.texts.filter((item) => item.text.trim()).map((item) => ({ item, box: boxOf(item) }));
  const out = texts.filter(({ item, box }) => item.alpha >= 0.3 && outside(box)).map(({ item }) => `"${item.text}" leaves the canvas`);
  const solid = texts.filter(({ item }) => item.alpha >= 0.6);
  solid.forEach(({ item, box }, i) => solid.slice(i + 1).forEach((other) => {
    const w = Math.min(box[2], other.box[2]) - Math.max(box[0], other.box[0]);
    const h = Math.min(box[3], other.box[3]) - Math.max(box[1], other.box[1]);
    const smaller = Math.min((box[2] - box[0]) * (box[3] - box[1]), (other.box[2] - other.box[0]) * (other.box[3] - other.box[1]));
    if (w > 0 && h > 0 && (w * h) / smaller >= 0.25) out.push(`"${item.text}" overlaps "${other.item.text}"`);
  }));
  return out;
};
// By the site's rule a text past an edge counts at once, and an overlap once it adds up to a second and a half of
// tenths or is there on a frame a reader rests on (the start of a step, the finished picture).
const lastingIn = (run) => {
  const resting = new Set([...run.timeline.markers, run.timeline.duration]);
  const times = [...resting];
  for (let t = 0; t < run.timeline.duration; t += 0.1) times.push(t);
  const seen = new Map();
  for (const t of times) {
    for (const finding of crowdedIn(drawnFor(run, t))) {
      const entry = seen.get(finding) || { frames: 0, resting: false };
      entry.frames += 1;
      entry.resting = entry.resting || resting.has(t);
      seen.set(finding, entry);
    }
  }
  return [...seen].filter(([finding, entry]) => finding.endsWith('leaves the canvas') || entry.frames * 0.1 >= 1.5 || entry.resting).map(([finding]) => finding);
};
// On the frames a reader rests on, strictly: any visible text past an edge, and any two visible texts that meet at all.
const strictIn = (drawn) => {
  const texts = drawn.texts.filter((item) => item.alpha > 0 && item.text.trim()).map((item) => ({ item, box: boxOf(item) }));
  const out = texts.filter(({ box }) => outside(box)).map(({ item }) => `"${item.text}" leaves the canvas`);
  texts.forEach(({ item, box }, i) => texts.slice(i + 1).forEach((other) => { if (meets(box, other.box)) out.push(`"${item.text}" meets "${other.item.text}"`); }));
  return out;
};
const restingOf = (run) => [...new Set([...run.timeline.beats.flatMap((beat) => [beat.start, beat.start + beat.duration - 0.01]), run.timeline.duration])];

test("the layout detectors, pointed at the lesson's own frames, find nothing lasting and nothing touching at rest, and do fire where texts meet", () => {
  assert.deepEqual(lastingIn(lessonRun), []);
  for (const t of restingOf(lessonRun)) assert.deepEqual(strictIn(drawnFor(lessonRun, t)), [], `at ${t.toFixed(2)}`);
  const finished = drawnFor(lessonRun, lessonRun.timeline.duration);
  assert.deepEqual(strictIn(finished), []);
  assert.deepEqual(crowdedIn(finished), []);
  // A vote of eleven characters with its star would run from the vote column into the average beside it, as a label
  // longer than the model allows would; the strict detector finds the touch.
  const vote = finished.texts.find((item) => item.text === 'cancel*' && near(item.x, TABLE_X + TABLE_COLUMNS[2]));
  assert.deepEqual(strictIn({ texts: finished.texts.map((item) => (item === vote ? { ...item, text: 'cancellatio*' } : item)) }), ['"cancellatio*" meets "cancel*"']);
  // And by the site's rule: a copy of the heading's "average" drawn 2 px to the right overlaps it, and one drawn at the
  // right edge leaves the canvas.
  const heading = finished.texts.find((item) => item.text === 'average' && near(item.x, TABLE_X + TABLE_COLUMNS[3]));
  assert.deepEqual(crowdedIn({ texts: [...finished.texts, { ...heading, x: heading.x + 2 }] }), ['"average" overlaps "average"']);
  assert.deepEqual(crowdedIn({ texts: [...finished.texts, { ...heading, x: W - 5 }] }), ['"average" leaves the canvas']);
});

test("each further input: every text stays on the canvas and apart from the others, by the site's rule in motion and strictly at rest", () => {
  for (const run of alternates) {
    assert.deepEqual(lastingIn(run), [], `${run.label}: nothing lasting by the site's rule`);
    for (const t of restingOf(run)) assert.deepEqual(strictIn(drawnFor(run, t)), [], `${run.label}: nothing touching at ${t.toFixed(2)}`);
  }
});
