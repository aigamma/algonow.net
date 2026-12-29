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
