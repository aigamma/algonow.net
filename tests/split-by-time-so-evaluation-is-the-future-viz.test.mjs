// The lesson animation must replay the real splits: its trace is compared with
// the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, splitShipped, splitByTime, fromThePast, neverSeen, cutoffFor, pyRound, dayNumber, tileX, W, H } from '../scenarios/split-by-time-so-evaluation-is-the-future/visuals/timeSplitModel.js';
import { DROP, checkX, TILE, TILE_H, TICKETS_Y, SHIPPED_Y, TIME_Y } from '../scenarios/split-by-time-so-evaluation-is-the-future/visuals/timeSplitModel.js';
import { near, frame, momentsOf } from './helpers/lesson-motion.mjs';

const at = (relative) => new URL(`../scenarios/split-by-time-so-evaluation-is-the-future/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(at('tickets.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(at('expected-trace.json'), 'utf8'));
const output = fs.readFileSync(at('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(at('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const { tickets: TICKETS, cutoff: CUTOFF, share: SHARE, shuffled: SHUFFLED } = data;
const EVERY = TICKETS.map((ticket) => ticket.id);
const idsOf = (tickets) => tickets.map((ticket) => ticket.id);
// The split by time made another way: a ticket is for training when the text of its day sorts before the text of the cutoff.
const anotherWay = (tickets, cutoff) => {
  const ordered = [...tickets].sort((one, other) => (`${one.day} ${one.id}` < `${other.day} ${other.id}` ? -1 : 1));
  return [ordered.filter((ticket) => ticket.day < cutoff), ordered.filter((ticket) => ticket.day >= cutoff)];
};
// A context that writes down the text and the rectangles that are drawn, with their color.
function recorder() {
  const calls = new Set();
  const written = [];
  const outlined = [];
  const filled = [];
  const state = {};
  const ctx = new Proxy({}, {
    get: (target, name) => (name === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(name));
      if (name === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle });
      if (name === 'strokeRect') outlined.push({ x: args[0], y: args[1], width: args[2], height: args[3], color: state.strokeStyle });
      if (name === 'fillRect') filled.push({ x: args[0], y: args[1], width: args[2], height: args[3], color: state.fillStyle });
      return undefined;
    }),
    set: (target, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written, outlined, filled };
}

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  for (let place = 1; place < TICKETS.length; place += 1) {
    const cutoff = TICKETS[place].day;
    const [train, evaluation] = splitByTime(TICKETS, cutoff);
    assert.deepEqual([idsOf(train), idsOf(evaluation)], anotherWay(TICKETS, cutoff).map(idsOf), `a cutoff of ${cutoff}`);
    assert.deepEqual([idsOf(train), idsOf(evaluation)], [EVERY.slice(0, place), EVERY.slice(place)]);
    assert.equal(fromThePast(train, evaluation), 0);
  }
  assert.deepEqual(splitByTime([...TICKETS].reverse(), CUTOFF).map(idsOf), splitByTime(TICKETS, CUTOFF).map(idsOf), 'the order of the list does not matter');
  assert.throws(() => splitByTime(TICKETS, '2026-03-02'), /a cutoff of 2026-03-02 leaves 0 tickets for training and 20 for evaluation/);
  assert.throws(() => splitByTime(TICKETS, '2026-03-28'), /leaves 20 tickets for training and 0 for evaluation/);
  const [oldTrain, oldEvaluation] = splitShipped(TICKETS, SHARE, SHUFFLED);
  assert.deepEqual([...idsOf(oldTrain), ...idsOf(oldEvaluation)], SHUFFLED, 'the shuffle of the seed, cut');
  assert.deepEqual([oldTrain.length, fromThePast(oldTrain, oldEvaluation), neverSeen(oldTrain, oldEvaluation)], [15, 5, []]);
  assert.deepEqual([fromThePast([], TICKETS), neverSeen(TICKETS.slice(0, 15), TICKETS.slice(15)), neverSeen(TICKETS.slice(15), TICKETS.slice(0, 15))], [0, ['passkey'], ['billing', 'export']]);
  const run = data.practice.run;
  assert.deepEqual([0.1, 0.25, 0.3, 0.5, 0.6, 0.75, 0.9].map((share) => cutoffFor(run, share)), ['2026-04-06', '2026-04-07', '2026-04-07', '2026-04-08', '2026-04-08', '2026-04-09', '2026-04-10']);
  assert.equal(cutoffFor([...run].reverse(), 0.75), '2026-04-09');
  assert.equal(cutoffFor(TICKETS, SHARE), CUTOFF);
  for (const share of [1, 0.99, 0, 0.01]) assert.throws(() => cutoffFor(run, share), /leaves one side with no ticket/);
  assert.deepEqual([pyRound(2.5), pyRound(3.5), pyRound(2.51), pyRound(15), pyRound(11.88), pyRound(0.12), pyRound(-6)], [2, 4, 3, 15, 12, 0, -6], 'at exactly a half, to the even number, as Python rounds');
  assert.deepEqual([dayNumber('2026-03-09') < dayNumber('2026-03-16'), dayNumber('2026-03-27') < dayNumber('2026-04-01'), TICKETS.length, run.length], [true, true, 20, 12], 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty-one seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['intro', 'shuffle', 'past', 'cutoff', 'future', 'totals', 'practice']);
});

test('captions state the measured results, in the ids the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['20 tickets in order of time, one on every weekday of four weeks. In the last week a new topic begins: passkey',
    'the tickets are shuffled and cut: 15 for training, and t16, t13, t04, t10 and t08 for evaluation',
    'All 5 of them are older than the newest training ticket. And t16, the first passkey ticket, is graded by a router that learned from t17 and t19',
    'a day is chosen: 2026-03-23',
    'Now 0 of 5 evaluation tickets are from the past, and 3 of them have a topic that training has not seen: passkey',
    'Both splits hold back 5 of 20 tickets',
    'With 0.75 of 12 tickets for training, evaluation starts on 2026-04-09, and training gets 8 tickets: a day is never cut in two']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ['as shipped: shuffled with seed 4, then cut', '  evaluation  t16 t13 t04 t10 t08', '  evaluation tickets older than the newest training ticket: 5 of 5',
    '  topics in evaluation that training has not seen: none', 'by time: evaluation starts on 2026-03-23', '  evaluation  t16 t17 t18 t19 t20',
    '  evaluation tickets older than the newest training ticket: 0 of 5', '  topics in evaluation that training has not seen: passkey']) assert.ok(output.includes(printed), printed);
  for (const printed of ['evaluation starts on 2026-04-09', '  train       p01 p02 p03 p04 p05 p06 p07 p08', 'a share of 0.75 of 12 tickets is 9, and training has 8: a day is never cut in two',
    'with a share of 0.5, evaluation starts on 2026-04-08']) assert.ok(practiceOutput.includes(printed), printed);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('the tickets come before the splits, a split before its marks, and what shipped before the rule', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where = `at ${t.toFixed(2)}`;
    for (const row of [now.tickets, now.byTime]) {
      for (let place = 1; place < row.length; place += 1) assert.ok(row[place - 1].shown >= row[place].shown, `a row fills in order of time ${where}`);
    }
    // As shipped, the row fills in the order the shuffle drew the tickets: its training part first, then the tickets held back.
    const drawOrder = [...trace.shipped.train, ...trace.shipped.evaluation].map((id) => now.shipped.find((entry) => entry.id === id).shown);
    for (let rank = 1; rank < drawOrder.length; rank += 1) assert.ok(drawOrder[rank - 1] >= drawOrder[rank], `as shipped, the row fills in the order of the shuffle ${where}`);
    if (now.fresh > 0) assert.ok(now.tickets.every((entry) => entry.shown === 1), `every ticket is on show before the new topic is named ${where}`);
    if (now.shipped[0].shown > 0) assert.equal(now.fresh, 1, where);
    if (now.marked > 0) assert.ok(now.shipped.every((entry) => entry.shown === 1), `the shuffle is complete before it is judged ${where}`);
    if (now.leak > 0) assert.equal(now.marked, 1, where);
    if (now.shippedLine > 0) assert.equal(now.leak, 1, where);
    if (now.line > 0) assert.equal(now.shippedLine, 1, `the cutoff comes after what shipped ${where}`);
    if (now.byTime[0].shown > 0) assert.equal(now.line, 1, `the line is drawn before the tickets take their sides ${where}`);
    if (now.unseen > 0) assert.ok(now.byTime.every((entry) => entry.shown === 1), where);
    if (now.ruleLine > 0) assert.equal(now.unseen, 1, where);
    if (now.totalsLine > 0) assert.equal(now.ruleLine, 1, where);
    if (now.practiceLine > 0) assert.equal(now.totalsLine, 1, where);
  }
  const past = scene(beatOf('past').start + 4.0);
  assert.deepEqual([past.marked, past.leak, past.shippedLine, past.line, past.byTime[0].shown], [1, 1, 1, 0, 0], 'what the shuffle knows of the past has a step to itself');
});

test('the tiles of the two lower rows are the sides the functions give, and red marks exactly the evaluation tickets from the past', () => {
  const end = scene(timeline.duration);
  const [oldTrain, oldEvaluation] = splitShipped(TICKETS, SHARE, SHUFFLED);
  const [train, evaluation] = splitByTime(TICKETS, CUTOFF);
  assert.deepEqual(end.tickets.map((entry) => entry.id), EVERY);
  const side = (row, name) => row.filter((entry) => entry.side === name).map((entry) => entry.id);
  assert.deepEqual([side(end.shipped, 'evaluation'), side(end.shipped, 'train')], [idsOf(oldEvaluation).sort(), idsOf(oldTrain).sort()]);
  assert.deepEqual([side(end.byTime, 'train'), side(end.byTime, 'evaluation')], [idsOf(train), idsOf(evaluation)]);
  assert.deepEqual(end.shipped.filter((entry) => entry.past).map((entry) => entry.id), ['t04', 't08', 't10', 't13', 't16']);
  assert.equal(end.shipped.filter((entry) => entry.past).length, trace.shipped.fromThePast);
  for (const row of [end.tickets, end.shipped, end.byTime]) assert.deepEqual(row.filter((entry) => entry.fresh).map((entry) => entry.id), ['t16', 't17', 't19'], 'the tickets of the new topic');
  const { ctx, written, outlined, filled } = recorder();
  drawScene(ctx, end);
  const red = outlined.filter((rect) => rect.color === '#e2606c' && rect.y < 400);
  assert.deepEqual(red.map((rect) => [rect.x + 2, rect.y + 2]), [3, 7, 9, 12, 15].map((place) => [tileX(place), 170]), 'five red outlines, in the row as shipped, at the places of those five tickets');
  const band = (color, y) => filled.filter((rect) => rect.color === color && rect.y === y && rect.height === 4).map((rect) => EVERY[[...EVERY.keys()].find((place) => tileX(place) === rect.x)]);
  assert.deepEqual(band('#f0b94b', 170), ['t04', 't08', 't10', 't13', 't16'], 'an amber band on the evaluation tickets as shipped');
  assert.deepEqual(band('#62d98a', 252), ['t16', 't17', 't18', 't19', 't20'], 'a green band on the evaluation tickets by time');
  for (const y of [84, 170, 252]) assert.deepEqual(band('#b78cff', y + 34 - 4), ['t16', 't17', 't19'], 'the band of the new topic, in every row');
  const row = (y) => written.filter((entry) => entry.y === y + 21 && entry.x >= tileX(0)).map((entry) => entry.text);
  for (const y of [84, 170, 252]) assert.deepEqual(row(y), EVERY, 'every row has the twenty tickets in order of time');
  assert.deepEqual(filled.filter((rect) => rect.color === '#62d98a' && rect.width === 2).map((rect) => rect.x < tileX(15) && rect.x > tileX(14) + 32), [true], 'the line of the cutoff stands between t15 and t16');
});

test('the final scene holds the three rows, the counts, and the practice line', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual([end.fresh, end.marked, end.leak, end.shippedLine, end.line, end.unseen, end.ruleLine, end.totalsLine, end.practiceLine], [1, 1, 1, 1, 1, 1, 1, 1, 1]);
  assert.ok([...end.tickets, ...end.shipped, ...end.byTime].every((entry) => entry.shown === 1));
  assert.deepEqual([end.counts.shipped.fromThePast, end.counts.shipped.neverSeen, end.counts.byTime.fromThePast, end.counts.byTime.neverSeen], [5, [], 0, ['passkey']]);
  assert.deepEqual(end.newTopic, { topic: 'passkey', tickets: ['t16', 't17', 't19'], evaluationAsShipped: ['t16'], trainingAsShipped: ['t17', 't19'] });
  assert.deepEqual(end.practice, { share: 0.75, tickets: 12, cutoff: '2026-04-09', half: '2026-04-08', train: ['p01', 'p02', 'p03', 'p04', 'p05', 'p06', 'p07', 'p08'], evaluation: ['p09', 'p10', 'p11', 'p12'] });
  assert.equal(end.cutoff, '2026-03-23');
});

test('every sampled moment is consistent: three rows of twenty, values in range, and steps that only add', () => {
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    assert.ok(now.caption.length > 20, `caption at ${t}`);
    assert.deepEqual([now.tickets.length, now.shipped.length, now.byTime.length], [20, 20, 20]);
    const values = [now.fresh, now.marked, now.leak, now.shippedLine, now.line, now.unseen, now.ruleLine, now.totalsLine, now.practiceLine,
      ...now.tickets.map((entry) => entry.shown), ...now.shipped.map((entry) => entry.shown), ...now.byTime.map((entry) => entry.shown)];
    for (const value of values) assert.ok(value >= 0 && value <= 1);
    if (before) values.forEach((value, index) => assert.ok(value >= before[index], `nothing is taken back at ${t}`));
    before = values;
  }
  assert.ok(scene(0).tickets.every((entry) => entry.shown === 0));
});

test('drawScene writes the results into the finished picture, and runs against a bare 2D context at sampled moments', () => {
  const { ctx, calls, written } = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  written.length = 0;
  drawScene(ctx, scene(timeline.duration));
  for (const needed of ['fillRect', 'fillText', 'strokeRect']) assert.ok(calls.has(needed), needed);
  const texts = written.map((entry) => entry.text);
  for (const text of ['tickets', 'as shipped', 'by time', 'week of 2026-03-02', 'week of 2026-03-09', 'week of 2026-03-16', 'week of 2026-03-23',
    'a new topic: passkey', 't16 is graded; t17 and t19 were learned from', 'evaluation starts on 2026-03-23', 'passkey: not in training',
    'as shipped, 5 of 5 evaluation tickets are older than the newest training ticket, and training has seen every topic',
    'by time, 0 of 5 are, and the evaluation set has a topic that training has not seen: passkey',
    'both splits hold back 5 of 20 tickets: t16 t13 t04 t10 t08 as shipped, and t16 t17 t18 t19 t20 by time',
    'practice: with a share of 0.75 of 12 tickets, evaluation starts on 2026-04-09, and training has 8 tickets',
    'evaluation, as shipped', 'evaluation, by time', 'the new topic', 'older than the newest training ticket']) assert.ok(texts.includes(text), text);
  for (const id of EVERY) assert.equal(texts.filter((text) => text === id).length, 3, `${id} is on a tile in each of the three rows`);
});

// ---------------------------------------------------------------- motion

const drawnAt = (seconds) => frame(W, H, scene, drawScene, seconds);
const closeTo = (one, other) => Math.abs(one - other) < 1e-6;
const inStep = (kind, t) => t >= beatOf(kind).start && t < beatOf(kind).start + beatOf(kind).duration;
const placeAt = (x) => [...EVERY.keys()].find((place) => near(x, tileX(place)));
// The id of a ticket on its tile in the row whose top is `top`, wherever the tile stands in its drop.
const tileText = (drawn, id, top) => drawn.texts.filter((entry) => entry.text === id && closeTo(entry.x, tileX(EVERY.indexOf(id)) + TILE / 2) && entry.y >= top + 21 - DROP - 1e-9 && entry.y <= top + 21 + 1e-9);

test('the tickets drop into the top row in order of time, each week label with its first ticket, and the purple bands grow under the new topic', () => {
  const landed = EVERY.map(() => Infinity);
  const heights = EVERY.map(() => new Set());
  const widths = new Set();
  for (const t of momentsOf(timeline, 'intro')) {
    const drawn = drawnAt(t);
    for (const [place, id] of EVERY.entries()) {
      const found = tileText(drawn, id, TICKETS_Y);
      if (found.length === 0) continue;
      assert.equal(found.length, 1, `${id} once in the top row at ${t.toFixed(2)}`);
      const y = found[0].y - 21;
      landed[place] = Math.min(landed[place], t);
      if (y < TICKETS_Y - 1e-6) heights[place].add(y.toFixed(2));
      assert.equal(drawn.rects.filter((rect) => rect.color === '#151c2b' && near(rect.x, tileX(place)) && closeTo(rect.y, y)).length, 1, `${id}: the tile drops with its id at ${t.toFixed(2)}`);
      if (place % 5 === 0) assert.ok(drawn.texts.some((entry) => entry.text === `week of ${TICKETS[place].day}` && near(entry.x, tileX(place)) && closeTo(entry.y, y - 10)), `the week of ${TICKETS[place].day} drops with ${id}`);
    }
    for (const band of drawn.rects.filter((rect) => rect.color === '#b78cff' && rect.h === 4 && rect.y < SHIPPED_Y - 20)) {
      assert.ok(['t16', 't17', 't19'].includes(EVERY[placeAt(band.x)]), `a purple band only under the new topic at ${t.toFixed(2)}`);
      assert.ok(band.w > 0 && band.w <= TILE + 1e-9, 'it grows from the left edge of its tile, and no further than the tile');
      if (band.w < TILE - 1e-6) widths.add(band.w.toFixed(2));
    }
  }
  for (const [place, id] of EVERY.entries()) assert.ok(heights[place].size >= 3, `${id} is seen dropping: ${heights[place].size} heights`);
  assert.ok(landed.every((moment, place) => place === 0 || moment > landed[place - 1]), 'the tickets come in order of time');
  assert.ok(widths.size >= 3, `the purple bands are seen growing: ${widths.size} widths`);
  const rest = drawnAt(beatOf('intro').start + beatOf('intro').duration - 0.01);
  for (const id of EVERY) assert.equal(tileText(rest, id, TICKETS_Y).filter((entry) => near(entry.y, TICKETS_Y + 21)).length, 1, `${id} rests in the top row`);
  assert.deepEqual(rest.rects.filter((rect) => rect.color === '#b78cff' && rect.h === 4 && rect.y < SHIPPED_Y - 20).map((rect) => [EVERY[placeAt(rect.x)], rect.w]), [['t16', TILE], ['t17', TILE], ['t19', TILE]]);
});

test('as shipped, the tickets land in the order the shuffle drew them, and the five held back land last, after a pause at the cut, their amber bands growing', () => {
  const order = [...trace.shipped.train, ...trace.shipped.evaluation];
  const landed = {};
  const widths = new Set();
  for (const t of momentsOf(timeline, 'shuffle', 0.02)) {
    const drawn = drawnAt(t);
    for (const id of EVERY) if (!(id in landed) && tileText(drawn, id, SHIPPED_Y).length > 0) landed[id] = t;
    for (const band of drawn.rects.filter((rect) => rect.color === '#f0b94b' && rect.h === 4 && rect.y > TICKETS_Y + TILE_H && rect.y < TIME_Y - 20)) {
      const id = EVERY[placeAt(band.x)];
      assert.ok(trace.shipped.evaluation.includes(id), `an amber band only on a ticket held back: ${id} at ${t.toFixed(2)}`);
      if (band.w < TILE - 1e-6) widths.add(band.w.toFixed(2));
    }
  }
  const times = order.map((id) => landed[id]);
  assert.ok(times.every((moment, rank) => rank === 0 || moment > times[rank - 1]), `the tickets land in the order of the shuffle, ${order.join(' ')}: ${times.map((moment) => moment.toFixed(2))}`);
  const gaps = times.slice(1).map((moment, rank) => moment - times[rank]);
  const cut = trace.shipped.train.length;
  assert.ok(gaps.every((gap, rank) => rank === cut - 1 || gaps[cut - 1] > gap + 0.2), 'a pause at the cut, before the tickets held back land');
  assert.ok(widths.size >= 3, `the amber bands are seen growing: ${widths.size} widths`);
  const rest = drawnAt(beatOf('shuffle').start + beatOf('shuffle').duration - 0.01);
  for (const id of EVERY) assert.equal(tileText(rest, id, SHIPPED_Y).filter((entry) => near(entry.y, SHIPPED_Y + 21)).length, 1, `${id} rests in the row as shipped`);
});

test('a check runs back in time from the newest training ticket of each split, and grows a red outline around every evaluation ticket it passes', () => {
  assert.deepEqual([EVERY[scene(0).newest.shipped], EVERY[scene(0).newest.byTime]], ['t20', 't15'], 'the newest training ticket: t20 as shipped, t15 by time');
  const places = { past: new Set(), future: new Set() };
  const sizes = new Set();
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const drawn = drawnAt(t);
    const lines = drawn.rects.filter((rect) => rect.color === '#e9edf6' && rect.w === 2 && near(rect.h, TILE_H + 12));
    const red = drawn.strokes.filter((rect) => rect.color === '#e2606c' && rect.y < 400);
    const where = `at ${t.toFixed(2)}`;
    if (!inStep('past', t) && !inStep('future', t)) { assert.equal(lines.length, 0, `no check outside its steps ${where}`); continue; }
    assert.ok(lines.length <= 1, `one check at a time ${where}`);
    const kind = inStep('past', t) ? 'past' : 'future';
    const [top, newest] = kind === 'past' ? [SHIPPED_Y, scene(t).newest.shipped] : [TIME_Y, scene(t).newest.byTime];
    if (lines.length === 1) {
      const middle = lines[0].x + 1;
      assert.ok(near(lines[0].y, top - 6), `the check runs along its own row ${where}`);
      assert.ok(middle <= tileX(newest) - 2 + 1e-9 && middle >= tileX(0) - 3 - 1e-9, `the check keeps between the newest training ticket and the first ticket ${where}`);
      places[kind].add(middle.toFixed(1));
      for (const rect of red.filter((item) => Math.abs(item.y + item.h / 2 - (top + TILE_H / 2)) < TILE_H / 2)) {
        const place = [...EVERY.keys()].find((index) => closeTo(rect.x + rect.w / 2, tileX(index) + TILE / 2));
        assert.ok(place !== undefined && closeTo(rect.y + rect.h / 2, top + TILE_H / 2), `an outline in the row being checked is centred on one of its tiles ${where}`);
        assert.ok(middle <= tileX(place) + TILE / 2 + 1e-9, `${EVERY[place]} is outlined only once the check has passed its middle ${where}`);
        assert.ok(closeTo(rect.w * (TILE_H + 4), rect.h * (TILE + 4)), 'an outline keeps the shape of its tile');
        if (rect.w < TILE + 4 - 1e-6) sizes.add(rect.w.toFixed(2));
      }
    }
    for (const rect of red) assert.ok(rect.y < TIME_Y - 10, `nothing is outlined by time ${where}`);
    for (const rect of red) assert.ok(trace.shipped.evaluation.includes(EVERY[[...EVERY.keys()].find((index) => closeTo(rect.x + rect.w / 2, tileX(index) + TILE / 2))]), `only evaluation tickets are outlined ${where}`);
  }
  assert.ok(places.past.size > 10 && places.future.size > 10, `both checks are seen running: ${places.past.size} and ${places.future.size} places`);
  assert.ok(sizes.size >= 5, `the outlines are seen growing: ${sizes.size} sizes`);
  assert.ok(near(checkX(0, 19), tileX(19) - 2) && near(checkX(1, 19), tileX(0) - 3));
  for (let t = beatOf('future').start; t < beatOf('future').start + beatOf('future').duration; t += 0.05) {
    if (scene(t).unseen > 0) assert.equal(scene(t).checked, 1, `the topic training has not seen is named only after the check at ${t.toFixed(2)}`);
  }
});

test('the line of the cutoff is drawn down from its top, then the tickets by time drop in, in order of time, the green band growing on the five after the line', () => {
  const heights = new Set();
  const landed = EVERY.map(() => Infinity);
  const widths = new Set();
  for (const t of momentsOf(timeline, 'cutoff')) {
    const drawn = drawnAt(t);
    const line = drawn.rects.filter((rect) => rect.color === '#62d98a' && rect.w === 2);
    if (line.length > 0) {
      assert.equal(line.length, 1, 'one line');
      assert.ok(near(line[0].y, TIME_Y - 10) && line[0].h <= TILE_H + 20 + 1e-9, `the line keeps its top, and its length at ${t.toFixed(2)}`);
      if (line[0].h < TILE_H + 20 - 1e-6) heights.add(line[0].h.toFixed(2));
    }
    for (const [place, id] of EVERY.entries()) if (tileText(drawn, id, TIME_Y).length > 0) landed[place] = Math.min(landed[place], t);
    for (const band of drawn.rects.filter((rect) => rect.color === '#62d98a' && rect.h === 4 && rect.y > TIME_Y - 20 && rect.y < TIME_Y + 1)) {
      assert.ok(trace.byTime.evaluation.includes(EVERY[placeAt(band.x)]), `a green band only after the line at ${t.toFixed(2)}`);
      if (band.w < TILE - 1e-6) widths.add(band.w.toFixed(2));
    }
  }
  assert.ok(heights.size >= 3, `the line is seen being drawn: ${heights.size} lengths`);
  assert.ok(landed.every((moment, place) => place === 0 || moment > landed[place - 1]), 'by time, the tickets come in order of time');
  assert.ok(widths.size >= 3, `the green bands are seen growing: ${widths.size} widths`);
  const rest = drawnAt(beatOf('cutoff').start + beatOf('cutoff').duration - 0.01);
  for (const id of EVERY) assert.equal(tileText(rest, id, TIME_Y).filter((entry) => near(entry.y, TIME_Y + 21)).length, 1, `${id} rests in the row by time`);
});
// ---------------------------------------------------------- further inputs

// After each rest the figure replays two further sets of tickets (alternate-inputs.json): a bank's support queue over
// four weeks of May, a1 to d5, where a new topic, outage, begins on the Tuesday of the last week, half the tickets are
// held back, and the split by time starts on the Monday of the third week; then a developer platform's queue from the
// last week of June into July, h01 to h20, where a new topic, webhook, begins on the Monday of the last week with four
// tickets. Their traces (alternate-traces.json) are what the Python suite derives from the real functions. The tests
// below hold each to what the lesson's own tickets are held to, against what is worked out here apart from the model:
// the split by time made by comparing the text of the days, the split that shipped cut from the order the input
// carries where Python's round puts the cut, written out again, and the captions and the texts of the figure written
// from those.
import { createHash } from 'node:crypto';
import { ease, lerp, clamp01, ramp } from '../src/viz/lessonMotion.js';
import { micro } from './helpers/lesson-motion.mjs';
import { PREFIX, FIELDS, COUNT, MONDAYS, RIGHT, LONGEST_LINE, LEFT, WEEK_GAP, REACH, passOf, newTopicLabelOf, unseenLabelOf, leakLabelOf, totalsLineOf }
  from '../scenarios/split-by-time-so-evaluation-is-the-future/visuals/timeSplitModel.js';

const ALTERNATES = JSON.parse(fs.readFileSync(at('alternate-inputs.json'), 'utf8'));
const ALTERNATE_TRACES = JSON.parse(fs.readFileSync(at('alternate-traces.json'), 'utf8'));
const replayOf = (input, stored, label) => {
  const built = buildTrace(input);
  const laid = buildTimeline(built);
  return { label, data: input, trace: built, stored, timeline: laid, at: (seconds) => sceneAt(laid, built, input, seconds) };
};
const lessonReplay = replayOf(data, expected, "the lesson's tickets");
const FURTHER_LABELS = ["the bank's tickets", "the platform's tickets"];
const further = () => ALTERNATES.map((input, index) => replayOf(input, ALTERNATE_TRACES[index], FURTHER_LABELS[index]));
const beatIn = (replay, kind) => replay.timeline.beats.find((beat) => beat.kind === kind);
const drawnFor = (replay, seconds) => frame(W, H, replay.at, drawScene, seconds);
const INK_COLOR = '#e9edf6', DIM_COLOR = '#9aa5bd', BG_COLOR = '#0d1119', CELL_COLOR = '#151c2b';
const GREEN_COLOR = '#62d98a', AMBER_COLOR = '#f0b94b', RED_COLOR = '#e2606c', FRESH_COLOR = '#b78cff';
const TITLE = 'tickets in order of time, and which of them are held back to grade the router';
const joined = (values) => (values.length < 2 ? values.join('') : `${values.slice(0, -1).join(', ')} and ${values.at(-1)}`);
const within = (one, other, tolerance = 1e-6) => Math.abs(one - other) <= tolerance;
const cutoffLineX = (first) => tileX(first) - WEEK_GAP / 2 - 1.5;

// Python's round, written out again: to the nearest whole number, and at exactly a half to the even one.
const halfEven = (value) => {
  const floor = Math.floor(value);
  return value - floor === 0.5 ? (floor % 2 === 0 ? floor : floor + 1) : Math.round(value);
};
// Tickets in order of day and then id, by the text of both.
const byText = (one, other) => (`${one.day} ${one.id}` < `${other.day} ${other.id}` ? -1 : 1);
const topicsOf = (tickets) => new Set(tickets.map((ticket) => ticket.topic));
const unseenOf = (train, evaluation) => [...topicsOf(evaluation)].filter((topic) => !topicsOf(train).has(topic)).sort();
const newestOf = (train) => train.map((ticket) => ticket.day).sort().at(-1);
const olderOf = (train, evaluation) => evaluation.filter((ticket) => ticket.day < newestOf(train)).length;
// Everything the figure shows of a set of tickets, worked out here apart from the model: the split that shipped, cut
// from the order the input carries where Python's round puts the cut; the split by time, made by comparing the text of
// the days (anotherWay, above), each side in order of time; what each evaluation set knows of the past and which of its
// topics training has not seen, found by looking at each ticket; the new topic and its tickets on either side of the
// shuffle; and the practice, whose day is that of the ticket at the place of the share once the tickets are in order.
const worked = (input) => {
  const { tickets, share, seed, cutoff, shuffled, practice } = input;
  const byId = new Map(tickets.map((ticket) => [ticket.id, ticket]));
  const order = shuffled.map((id) => byId.get(id));
  const cut = halfEven(order.length * share);
  const [oldTrain, oldEvaluation] = [order.slice(0, cut), order.slice(cut)];
  const [train, evaluation] = anotherWay(tickets, cutoff);
  const [topic] = unseenOf(train, evaluation);
  const ofTopic = (side) => [...side].sort(byText).filter((ticket) => ticket.topic === topic).map((ticket) => ticket.id);
  const ordered = [...practice.run].sort(byText);
  const dayAt = (part) => ordered[halfEven(ordered.length * part)].day;
  const practiceCutoff = dayAt(practice.share);
  return {
    tickets: tickets.map(({ id, day, topic: about }) => ({ id, day, topic: about })),
    share, seed, cutoff,
    shipped: { train: idsOf(oldTrain), evaluation: idsOf(oldEvaluation), fromThePast: olderOf(oldTrain, oldEvaluation), neverSeen: unseenOf(oldTrain, oldEvaluation) },
    byTime: { train: idsOf(train), evaluation: idsOf(evaluation), fromThePast: olderOf(train, evaluation), neverSeen: unseenOf(train, evaluation) },
    newTopic: { topic, tickets: ofTopic(tickets), evaluationAsShipped: ofTopic(oldEvaluation), trainingAsShipped: ofTopic(oldTrain) },
    practice: { share: practice.share, tickets: ordered.length, cutoff: practiceCutoff, half: dayAt(0.5),
      train: idsOf(ordered.filter((ticket) => ticket.day < practiceCutoff)), evaluation: idsOf(ordered.filter((ticket) => ticket.day >= practiceCutoff)) },
  };
};
const traceHolds = (built, input, label) => assert.deepEqual(built, worked(input), `${label}: the trace is the two splits, worked out another way`);
// The place of the newest training ticket of a split, where its check of the past starts.
const newestPlaceOf = (w, side) => w.tickets.findIndex((ticket) => w[side].train.includes(ticket.id) && ticket.day === newestOf(w.tickets.filter((one) => w[side].train.includes(one.id))));
// The weekday of a day, Monday first, and the days between two days, read by Date here.
const weekday = (day) => (new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7;
const daysApart = (one, other) => (Date.parse(`${other}T00:00:00Z`) - Date.parse(`${one}T00:00:00Z`)) / 86400000;
// What the captions and the lines claim of a set of tickets, held to what is worked out here.
const claimsHold = (input, label) => {
  const w = worked(input);
  const days = w.tickets.map((ticket) => ticket.day);
  const first = w.byTime.train.length;
  // "20 tickets in order of time, one on every weekday of four weeks".
  assert.ok(days.length === COUNT && days.every((day, place) => weekday(day) === place % 5 && (place === 0 || daysApart(days[place - 1], day) === (place % 5 === 0 ? 3 : 1))), `${label}: a ticket on every weekday of four weeks, in order`);
  // "In the last week a new topic begins: passkey": the one topic of the evaluation set by time that training has not
  // seen, whose first ticket is in the last week.
  const begins = w.tickets.findIndex((ticket) => ticket.topic === w.newTopic.topic);
  assert.ok(w.byTime.neverSeen.length === 1 && begins >= 15, `${label}: one new topic, which begins in the last week`);
  // "15 for training, and ... for evaluation", "Both splits hold back 5 of 20 tickets".
  assert.deepEqual([w.shipped.train.length + w.shipped.evaluation.length, w.shipped.evaluation.length], [COUNT, w.byTime.evaluation.length], `${label}: both splits hold back as many`);
  // "All 5 of them are older than the newest training ticket".
  assert.equal(w.shipped.fromThePast, w.shipped.evaluation.length, `${label}: every ticket held back is older than the newest training ticket`);
  // "And t16, the first passkey ticket, is graded by a router that learned from t17 and t19".
  assert.deepEqual([w.newTopic.evaluationAsShipped, w.newTopic.trainingAsShipped], [w.newTopic.tickets.slice(0, 1), w.newTopic.tickets.slice(1)], `${label}: the first ticket of the new topic graded, the later ones learned from`);
  assert.ok(w.newTopic.trainingAsShipped.length >= 2, `${label}: two or more learned from`);
  // "and training has seen every topic".
  assert.deepEqual(w.shipped.neverSeen, [], `${label}: as shipped training has seen every topic it is graded on`);
  // "By time, a day is chosen: 2026-03-23": the Monday of the second, third or fourth week, where the line stands.
  assert.ok(MONDAYS.includes(first) && w.cutoff === days[first] && weekday(w.cutoff) === 0, `${label}: the cutoff is the Monday of a week`);
  // "Now 0 of 5 evaluation tickets are from the past, and 3 of them have a topic that training has not seen".
  assert.deepEqual([w.byTime.fromThePast, w.byTime.evaluation.filter((id) => w.newTopic.tickets.includes(id)).length], [0, w.newTopic.tickets.length], label);
  // "training gets 8 tickets: a day is never cut in two": fewer than the share's count, as the ticket at its place
  // shares its day with the one before it, and two or more.
  const ordered = [...input.practice.run].sort(byText);
  const place = halfEven(ordered.length * input.practice.share);
  assert.ok(place > 0 && place < ordered.length && ordered[place].day === ordered[place - 1].day && w.practice.train.length >= 2 && w.practice.train.length < place,
    `${label}: in the practice training gets fewer than the share's count, and two or more`);
  assert.deepEqual([...w.practice.train, ...w.practice.evaluation], idsOf(ordered), label);
};
// The seven captions, written here from what is worked out.
const captionsFor = (input) => {
  const w = worked(input);
  const ofTopic = w.byTime.evaluation.filter((id) => w.newTopic.tickets.includes(id)).length;
  return [
    `${w.tickets.length} tickets in order of time, one on every weekday of four weeks. In the last week a new topic begins: ${w.newTopic.topic}.`,
    `As shipped, the tickets are shuffled and cut: ${w.shipped.train.length} for training, and ${joined(w.shipped.evaluation)} for evaluation.`,
    `All ${w.shipped.fromThePast} of them are older than the newest training ticket. And ${joined(w.newTopic.evaluationAsShipped)}, the first ${w.newTopic.topic} ticket, is graded by a router that learned from ${joined(w.newTopic.trainingAsShipped)}.`,
    `By time, a day is chosen: ${w.cutoff}. Every ticket from before it is for training, and every ticket of that day and later is for evaluation.`,
    `Now ${w.byTime.fromThePast} of ${w.byTime.evaluation.length} evaluation tickets are from the past, and ${ofTopic} of them have a topic that training has not seen: ${joined(w.byTime.neverSeen)}.`,
    `Both splits hold back ${w.shipped.evaluation.length} of ${w.tickets.length} tickets. Only the split by time asks the router about days it has not seen.`,
    `Practice variation: find the day from a share. With ${w.practice.share} of ${w.practice.tickets} tickets for training, evaluation starts on ${w.practice.cutoff}, and training gets ${w.practice.train.length} tickets: a day is never cut in two.`,
  ];
};
const leakTextOf = (w) => `${joined(w.newTopic.evaluationAsShipped)} is graded; ${joined(w.newTopic.trainingAsShipped)} were learned from`;
const shippedLineOf = (w) => `as shipped, ${w.shipped.fromThePast} of ${w.shipped.evaluation.length} evaluation tickets are older than the newest training ticket, and training has seen every topic`;
const ruleLineOf = (w) => `by time, ${w.byTime.fromThePast} of ${w.byTime.evaluation.length} are, and the evaluation set has a topic that training has not seen: ${w.byTime.neverSeen.join(' ')}`;
const totalsTextOf = (w) => `both splits hold back ${w.byTime.evaluation.length} of ${w.tickets.length} tickets: ${w.shipped.evaluation.join(' ')} as shipped, and ${w.byTime.evaluation.join(' ')} by time`;
const practiceTextOf = (w) => `practice: with a share of ${w.practice.share} of ${w.practice.tickets} tickets, evaluation starts on ${w.practice.cutoff}, and training has ${w.practice.train.length} tickets`;
const KEY_TEXTS = [['evaluation, as shipped', LEFT + 30, 446, DIM_COLOR], ['evaluation, by time', LEFT + 226, 446, DIM_COLOR], ['the new topic', LEFT + 402, 446, DIM_COLOR],
  ['older than the newest training ticket', LEFT + 536, 446, DIM_COLOR]];
// Every text of the finished picture, written here from what is worked out: what it says, where it stands, its colour.
const finishedTextsFor = (input) => {
  const w = worked(input);
  const first = w.byTime.train.length;
  const out = [[TITLE, LEFT, 30, INK_COLOR], ['tickets', LEFT, TICKETS_Y + 21, INK_COLOR]];
  w.tickets.forEach((ticket, place) => {
    if (place % 5 === 0) out.push([`week of ${ticket.day}`, tileX(place), TICKETS_Y - 10, DIM_COLOR]);
    out.push([ticket.id, tileX(place) + TILE / 2, TICKETS_Y + 21, INK_COLOR]);
  });
  out.push([`a new topic: ${w.newTopic.topic}`, tileX(15), TICKETS_Y + TILE_H + 16, FRESH_COLOR], ['as shipped', LEFT, SHIPPED_Y + 21, AMBER_COLOR]);
  w.tickets.forEach((ticket, place) => out.push([ticket.id, tileX(place) + TILE / 2, SHIPPED_Y + 21, w.shipped.evaluation.includes(ticket.id) ? INK_COLOR : DIM_COLOR]));
  out.push([leakTextOf(w), tileX(COUNT - 1) + TILE, SHIPPED_Y + TILE_H + 18, FRESH_COLOR], ['by time', LEFT, TIME_Y + 21, GREEN_COLOR],
    [`evaluation starts on ${w.cutoff}`, cutoffLineX(first) - 8, TIME_Y + TILE_H + 22, GREEN_COLOR]);
  w.tickets.forEach((ticket, place) => out.push([ticket.id, tileX(place) + TILE / 2, TIME_Y + 21, place >= first ? INK_COLOR : DIM_COLOR]));
  out.push([`${w.newTopic.topic}: not in training`, tileX(first), TIME_Y + TILE_H + 22, FRESH_COLOR],
    [shippedLineOf(w), LEFT, 344, RED_COLOR], [ruleLineOf(w), LEFT, 362, GREEN_COLOR], [totalsTextOf(w), LEFT, 380, INK_COLOR], [practiceTextOf(w), LEFT, 398, AMBER_COLOR], ...KEY_TEXTS);
  return out;
};
// Every text of a moment, from its scene, in the order it is drawn: what it says, where, its colour, how solid, how it
// is aligned and its size. A ticket's id rides on its tile as the tile drops into its row, and the first day of a week
// rides above the first ticket of the week.
const textsAt = (now, input) => {
  const w = worked(input);
  const first = w.byTime.train.length;
  const out = [];
  const say = (alpha, text, x, y, color, align = 'left', size = 10.5) => { if (alpha > 0) out.push([text, x, y, color, alpha, align, size]); };
  const topOf = (row, entry) => row - DROP * (1 - ease(entry.shown));
  say(1, TITLE, LEFT, 30, INK_COLOR, 'left', 13);
  say(now.tickets[0].shown, 'tickets', LEFT, TICKETS_Y + 21, INK_COLOR);
  now.tickets.forEach((entry, place) => {
    if (place % 5 === 0) say(entry.shown, `week of ${w.tickets[place].day}`, tileX(place), topOf(TICKETS_Y, entry) - 10, DIM_COLOR);
    say(entry.shown, w.tickets[place].id, tileX(place) + TILE / 2, topOf(TICKETS_Y, entry) + 21, INK_COLOR, 'center');
  });
  say(now.fresh, `a new topic: ${w.newTopic.topic}`, tileX(15), TICKETS_Y + TILE_H + 16, FRESH_COLOR);
  say(Math.max(...now.shipped.map((entry) => entry.shown)), 'as shipped', LEFT, SHIPPED_Y + 21, AMBER_COLOR);
  now.shipped.forEach((entry, place) => say(entry.shown, w.tickets[place].id, tileX(place) + TILE / 2, topOf(SHIPPED_Y, entry) + 21,
    w.shipped.evaluation.includes(w.tickets[place].id) ? INK_COLOR : DIM_COLOR, 'center'));
  say(now.leak, leakTextOf(w), tileX(COUNT - 1) + TILE, SHIPPED_Y + TILE_H + 18, FRESH_COLOR, 'right');
  say(now.line, 'by time', LEFT, TIME_Y + 21, GREEN_COLOR);
  say(now.line, `evaluation starts on ${w.cutoff}`, cutoffLineX(first) - 8, TIME_Y + TILE_H + 22, GREEN_COLOR, 'right');
  now.byTime.forEach((entry, place) => say(entry.shown, w.tickets[place].id, tileX(place) + TILE / 2, topOf(TIME_Y, entry) + 21, place >= first ? INK_COLOR : DIM_COLOR, 'center'));
  say(now.unseen, `${w.newTopic.topic}: not in training`, tileX(first), TIME_Y + TILE_H + 22, FRESH_COLOR);
  say(now.shippedLine, shippedLineOf(w), LEFT, 344, RED_COLOR);
  say(now.ruleLine, ruleLineOf(w), LEFT, 362, GREEN_COLOR);
  say(now.totalsLine, totalsTextOf(w), LEFT, 380, INK_COLOR);
  say(now.practiceLine, practiceTextOf(w), LEFT, 398, AMBER_COLOR);
  for (const [text, x, y, color] of KEY_TEXTS) say(1, text, x, y, color);
  return out;
};
// Every rectangle of a moment but the background, from its scene, in the order it is drawn: each ticket as a tile
// where it stands in its drop, with a band on top in the colour of its side as far as it has grown and one at the foot
// for the new topic; the line of each check of the past while it runs; the line of the cutoff, drawn down from its top;
// and the key.
const rectsAt = (now, input) => {
  const w = worked(input);
  const first = w.byTime.train.length;
  const fresh = new Set(w.newTopic.tickets);
  const out = [];
  const rect = (alpha, x, y, wide, high, color) => out.push([micro(x), micro(y), micro(wide), micro(high), color, micro(alpha)]);
  const tile = (place, row, entry, band, bandWidth, freshWidth, isFresh) => {
    if (entry.shown <= 0) return;
    const top = row - DROP * (1 - ease(entry.shown));
    rect(entry.shown, tileX(place), top, TILE, TILE_H, CELL_COLOR);
    if (band && bandWidth > 0) rect(entry.shown, tileX(place), top, TILE * bandWidth, 4, band);
    if (isFresh && freshWidth > 0) rect(entry.shown, tileX(place), top + TILE_H - 4, TILE * freshWidth, 4, FRESH_COLOR);
  };
  const check = (progress, newest, y) => { if (progress > 0 && progress < 1) rect(1, lerp(tileX(newest) - 2, tileX(0) - 3, progress) - 1, y - 6, 2, TILE_H + 12, INK_COLOR); };
  now.tickets.forEach((entry, place) => tile(place, TICKETS_Y, entry, null, 1, ease(now.fresh), fresh.has(w.tickets[place].id) && now.fresh > 0));
  now.shipped.forEach((entry, place) => tile(place, SHIPPED_Y, entry, w.shipped.evaluation.includes(w.tickets[place].id) ? AMBER_COLOR : null, ease(entry.shown), 1, fresh.has(w.tickets[place].id)));
  check(now.marked, newestPlaceOf(w, 'shipped'), SHIPPED_Y);
  if (now.line > 0) rect(now.line, cutoffLineX(first), TIME_Y - 10, 2, (TILE_H + 20) * ease(now.line), GREEN_COLOR);
  now.byTime.forEach((entry, place) => tile(place, TIME_Y, entry, place >= first ? GREEN_COLOR : null, ease(entry.shown), 1, fresh.has(w.tickets[place].id)));
  check(now.checked, newestPlaceOf(w, 'byTime'), TIME_Y);
  rect(1, LEFT, 440, 22, 4, AMBER_COLOR);
  rect(1, LEFT + 196, 440, 22, 4, GREEN_COLOR);
  rect(1, LEFT + 372, 440, 22, 4, FRESH_COLOR);
  return out;
};
// Every outline of a moment: around each ticket held back as shipped that is older than the newest training ticket, one
// that grows once the check has passed the middle of its tile, keeping the shape of the tile; by time there is none;
// and the one of the key.
const strokesAt = (now, input) => {
  const w = worked(input);
  const newest = newestOf(w.tickets.filter((ticket) => w.shipped.train.includes(ticket.id)));
  const out = [];
  w.tickets.forEach((ticket, place) => {
    if (!(w.shipped.evaluation.includes(ticket.id) && ticket.day < newest) || now.marked <= 0) return;
    const size = now.marked >= 1 ? 1 : ease(clamp01((now.marked - passOf(place, newestPlaceOf(w, 'shipped'))) / REACH));
    const [wide, high] = [(TILE + 4) * size, (TILE_H + 4) * size];
    if (wide < 4 || high < 4) return;
    out.push([micro(tileX(place) + TILE / 2 - wide / 2), micro(SHIPPED_Y + TILE_H / 2 - high / 2), micro(wide), micro(high), RED_COLOR, 1]);
  });
  out.push([LEFT + 505, 435, 21, 14, RED_COLOR, 1]);
  return out;
};
const byTexts = (a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] - b[1] || a[2] - b[2]);
const sameTexts = (drawn, wanted, what) => {
  const got = drawn.map((item) => [item.text, item.x, item.y, item.color, item.alpha]).sort(byTexts);
  const want = wanted.map((item) => [...item, 1]).sort(byTexts);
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
// The marks of a frame as boxes: every tile, band, line and mark of the key, and every outline with the width of its
// line (2 px); but the background.
const marksOf = (drawn) => [
  ...drawn.rects.filter((rect) => rect.color !== BG_COLOR && rect.alpha > 0 && rect.w > 0 && rect.h > 0)
    .map((rect) => ({ what: `a mark at ${rect.x}, ${rect.y}`, left: rect.x, right: rect.x + rect.w, top: rect.y, bottom: rect.y + rect.h })),
  ...drawn.strokes.filter((stroke) => stroke.alpha > 0 && stroke.w > 0).map((stroke) => ({ what: `an outline at ${stroke.x}, ${stroke.y}`,
    left: stroke.x - 1, right: stroke.x + stroke.w + 1, top: stroke.y - 1, bottom: stroke.y + stroke.h + 1 })),
];
// A text written on a tile of its own, or inside the outline around it: centred on it, from its top to its foot within
// it, and 4 px clear of its sides.
const ownMark = (box, mark) => box.align === 'center' && within(box.x, (mark.left + mark.right) / 2, 1e-6) && mark.top <= box.top && box.bottom <= mark.bottom
  && box.left >= mark.left + 4 - 1e-9 && box.right <= mark.right - 4 + 1e-9;
// At the moments given, every text and every mark keeps on the canvas, every text within the right edge of the tiles,
// where the line of the graded ticket ends, and no two texts touch, nor a text a mark but one it is written on. That
// holds where the figure rests, at the end of each step. In motion a ticket drops into its row from 10 px above, past
// the first day of its week, and the line of a check runs over the tiles; so at every moment only the texts that stand
// where the finished picture has them are held apart (settled).
const keepsApart = (replay, what, moments, { settled = false } = {}) => {
  const places = new Set(finishedTextsFor(replay.data).map(([text, x, y]) => `${text}|${micro(x)}|${micro(y)}`));
  for (const moment of moments) {
    const drawn = drawnFor(replay, moment);
    const boxes = drawn.texts.filter((item) => item.alpha > 0).map(textBox);
    const marks = marksOf(drawn);
    for (const box of [...boxes, ...marks]) if (!onCanvas(box)) assert.fail(`${what} at ${moment.toFixed(2)}: ${box.text ?? box.what} on the canvas`);
    for (const box of boxes) if (box.right > RIGHT + 1e-9) assert.fail(`${what} at ${moment.toFixed(2)}: "${box.text}" ends at ${box.right}, past ${RIGHT}`);
    const held = settled ? boxes.filter((box) => places.has(`${box.text}|${micro(box.x)}|${micro(box.y)}`)) : boxes;
    held.forEach((one, index) => held.slice(index + 1).forEach((other) => { if (!clear(one, other)) assert.fail(`${what} at ${moment.toFixed(2)}: "${one.text}" and "${other.text}" touch`); }));
    if (settled) continue;
    for (const box of boxes) {
      for (const mark of marks) if (!ownMark(box, mark) && !clear(box, mark)) assert.fail(`${what} at ${moment.toFixed(2)}: "${box.text}" keeps clear of ${mark.what}`);
    }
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
// The order of the steps at every sampled moment, as the lesson's own tickets are held to it above: the rows fill in
// order of time, and the row as shipped in the order of the shuffle; the tickets before the new topic is named; the
// shuffle complete before it is judged; each mark and line after what it speaks of; and at the end of each step what
// that step has shown.
const orderHolds = (replay) => {
  const { label, timeline: laid, trace: built } = replay;
  for (let t = 0; t <= laid.duration; t += 0.05) {
    const now = replay.at(t);
    const where = `${label} at ${t.toFixed(2)}`;
    for (const row of [now.tickets, now.byTime]) {
      for (let place = 1; place < row.length; place += 1) assert.ok(row[place - 1].shown >= row[place].shown, `a row fills in order of time, ${where}`);
    }
    const drawOrder = [...built.shipped.train, ...built.shipped.evaluation].map((id) => now.shipped.find((entry) => entry.id === id).shown);
    for (let rank = 1; rank < drawOrder.length; rank += 1) assert.ok(drawOrder[rank - 1] >= drawOrder[rank], `as shipped, the row fills in the order of the shuffle, ${where}`);
    if (now.fresh > 0) assert.ok(now.tickets.every((entry) => entry.shown === 1), `every ticket is on show before the new topic is named, ${where}`);
    if (now.shipped.some((entry) => entry.shown > 0)) assert.equal(now.fresh, 1, where);
    if (now.marked > 0) assert.ok(now.shipped.every((entry) => entry.shown === 1), `the shuffle is complete before it is judged, ${where}`);
    if (now.leak > 0) assert.equal(now.marked, 1, where);
    if (now.shippedLine > 0) assert.equal(now.leak, 1, where);
    if (now.line > 0) assert.equal(now.shippedLine, 1, `the cutoff comes after what shipped, ${where}`);
    if (now.byTime.some((entry) => entry.shown > 0)) assert.equal(now.line, 1, `the line is drawn before the tickets take their sides, ${where}`);
    if (now.checked > 0) assert.ok(now.byTime.every((entry) => entry.shown === 1), where);
    if (now.unseen > 0) assert.equal(now.checked, 1, `the topic training has not seen is named after the check, ${where}`);
    if (now.ruleLine > 0) assert.equal(now.unseen, 1, where);
    if (now.totalsLine > 0) assert.equal(now.ruleLine, 1, where);
    if (now.practiceLine > 0) assert.equal(now.totalsLine, 1, where);
  }
  const past = replay.at(beatIn(replay, 'past').start + 4.0);
  assert.deepEqual([past.marked, past.leak, past.shippedLine, past.line, past.byTime[0].shown], [1, 1, 1, 0, 0], `${label}: what the shuffle knows of the past has a step to itself`);
  const all = (row) => row.every((entry) => entry.shown === 1);
  const none = (row) => row.every((entry) => entry.shown === 0);
  assert.deepEqual(laid.beats.map((beat) => {
    const now = replay.at(beat.start + beat.duration - 1e-6);
    return [all(now.tickets), now.fresh, all(now.shipped) ? 'all' : (none(now.shipped) ? 'none' : 'some'), now.marked, now.leak, now.shippedLine, now.line,
      all(now.byTime) ? 'all' : (none(now.byTime) ? 'none' : 'some'), now.checked, now.unseen, now.ruleLine, now.totalsLine, now.practiceLine];
  }), [
    [true, 1, 'none', 0, 0, 0, 0, 'none', 0, 0, 0, 0, 0],
    [true, 1, 'all', 0, 0, 0, 0, 'none', 0, 0, 0, 0, 0],
    [true, 1, 'all', 1, 1, 1, 0, 'none', 0, 0, 0, 0, 0],
    [true, 1, 'all', 1, 1, 1, 1, 'all', 0, 0, 0, 0, 0],
    [true, 1, 'all', 1, 1, 1, 1, 'all', 1, 1, 1, 0, 0],
    [true, 1, 'all', 1, 1, 1, 1, 'all', 1, 1, 1, 1, 0],
    [true, 1, 'all', 1, 1, 1, 1, 'all', 1, 1, 1, 1, 1],
  ], `${label}: what each step has shown at its end`);
};
// The motion, as the lesson's own figure is held to it above: the tickets drop into the top row in order of time, each
// week's first day with its first ticket, and the bands of the new topic grow under its tickets only; as shipped the
// tickets land in the order the shuffle drew them, those held back last after a pause at the cut, their amber bands
// growing; a check runs back in time from the newest training ticket of each split and grows a red outline around
// every evaluation ticket it passes, as shipped only; and the line of the cutoff is drawn down from its top before the
// tickets by time drop in, in order of time, the green band growing on those from the cutoff on.
const motionHolds = (replay) => {
  const { label, timeline: laid, data: input, trace: built } = replay;
  const w = worked(input);
  const every = w.tickets.map((ticket) => ticket.id);
  const first = w.byTime.train.length;
  const placeAt = (x) => [...every.keys()].find((place) => near(x, tileX(place)));
  const tileText = (drawn, id, top) => drawn.texts.filter((entry) => entry.text === id && within(entry.x, tileX(every.indexOf(id)) + TILE / 2) && entry.y >= top + 21 - DROP - 1e-9 && entry.y <= top + 21 + 1e-9);
  const inStep = (kind, t) => t >= beatIn(replay, kind).start && t < beatIn(replay, kind).start + beatIn(replay, kind).duration;
  // The top row.
  const landed = every.map(() => Infinity);
  const heights = every.map(() => new Set());
  const widths = new Set();
  for (const t of momentsOf(laid, 'intro')) {
    const drawn = drawnFor(replay, t);
    for (const [place, id] of every.entries()) {
      const found = tileText(drawn, id, TICKETS_Y);
      if (found.length === 0) continue;
      assert.equal(found.length, 1, `${label}: ${id} once in the top row at ${t.toFixed(2)}`);
      const y = found[0].y - 21;
      landed[place] = Math.min(landed[place], t);
      if (y < TICKETS_Y - 1e-6) heights[place].add(y.toFixed(2));
      assert.equal(drawn.rects.filter((rect) => rect.color === CELL_COLOR && near(rect.x, tileX(place)) && within(rect.y, y)).length, 1, `${label}: ${id}'s tile drops with its id at ${t.toFixed(2)}`);
      if (place % 5 === 0) assert.ok(drawn.texts.some((entry) => entry.text === `week of ${w.tickets[place].day}` && near(entry.x, tileX(place)) && within(entry.y, y - 10)), `${label}: the week of ${w.tickets[place].day} drops with ${id}`);
    }
    for (const band of drawn.rects.filter((rect) => rect.color === FRESH_COLOR && rect.h === 4 && rect.y < SHIPPED_Y - 20)) {
      assert.ok(w.newTopic.tickets.includes(every[placeAt(band.x)]), `${label}: a purple band only under the new topic at ${t.toFixed(2)}`);
      assert.ok(band.w > 0 && band.w <= TILE + 1e-9, label);
      if (band.w < TILE - 1e-6) widths.add(band.w.toFixed(2));
    }
  }
  assert.ok(every.every((id, place) => heights[place].size >= 3), `${label}: every ticket is seen dropping into the top row`);
  assert.ok(landed.every((moment, place) => place === 0 || moment > landed[place - 1]), `${label}: the tickets come in order of time`);
  assert.ok(widths.size >= 3, `${label}: the purple bands are seen growing`);
  const rest = drawnFor(replay, beatIn(replay, 'intro').start + beatIn(replay, 'intro').duration - 0.01);
  assert.deepEqual(rest.rects.filter((rect) => rect.color === FRESH_COLOR && rect.h === 4 && rect.y < SHIPPED_Y - 20).map((rect) => [every[placeAt(rect.x)], rect.w]),
    w.newTopic.tickets.map((id) => [id, TILE]), `${label}: at the end of the step, a full purple band under each ticket of the new topic`);
  // The row as shipped.
  const order = [...built.shipped.train, ...built.shipped.evaluation];
  const arrived = {};
  const amber = new Set();
  for (const t of momentsOf(laid, 'shuffle', 0.02)) {
    const drawn = drawnFor(replay, t);
    for (const id of every) if (!(id in arrived) && tileText(drawn, id, SHIPPED_Y).length > 0) arrived[id] = t;
    for (const band of drawn.rects.filter((rect) => rect.color === AMBER_COLOR && rect.h === 4 && rect.y > TICKETS_Y + TILE_H && rect.y < TIME_Y - 20)) {
      assert.ok(w.shipped.evaluation.includes(every[placeAt(band.x)]), `${label}: an amber band only on a ticket held back at ${t.toFixed(2)}`);
      if (band.w < TILE - 1e-6) amber.add(band.w.toFixed(2));
    }
  }
  const times = order.map((id) => arrived[id]);
  assert.ok(times.every((moment, rank) => rank === 0 || moment > times[rank - 1]), `${label}: the tickets land in the order of the shuffle`);
  const gaps = times.slice(1).map((moment, rank) => moment - times[rank]);
  const cut = w.shipped.train.length;
  assert.ok(gaps.every((gap, rank) => rank === cut - 1 || gaps[cut - 1] > gap + 0.2), `${label}: a pause at the cut, before the tickets held back land`);
  assert.ok(amber.size >= 3, `${label}: the amber bands are seen growing`);
  // The checks of the past.
  assert.deepEqual([replay.at(0).newest.shipped, replay.at(0).newest.byTime], [COUNT - 1, first - 1], `${label}: the newest training ticket, the last ticket as shipped and the one before the cutoff by time`);
  const runs = { past: new Set(), future: new Set() };
  const sizes = new Set();
  for (let t = 0; t <= laid.duration; t += 0.05) {
    const drawn = drawnFor(replay, t);
    const lines = drawn.rects.filter((rect) => rect.color === INK_COLOR && rect.w === 2 && near(rect.h, TILE_H + 12));
    const red = drawn.strokes.filter((rect) => rect.color === RED_COLOR && rect.y < 400);
    const where = `${label} at ${t.toFixed(2)}`;
    for (const rect of red) assert.ok(rect.y < TIME_Y - 10, `nothing is outlined by time, ${where}`);
    for (const rect of red) assert.ok(w.shipped.evaluation.includes(every[[...every.keys()].find((index) => within(rect.x + rect.w / 2, tileX(index) + TILE / 2))]), `only tickets held back are outlined, ${where}`);
    if (!inStep('past', t) && !inStep('future', t)) { assert.equal(lines.length, 0, `no check outside its steps, ${where}`); continue; }
    assert.ok(lines.length <= 1, `one check at a time, ${where}`);
    const kind = inStep('past', t) ? 'past' : 'future';
    const [top, newest] = kind === 'past' ? [SHIPPED_Y, COUNT - 1] : [TIME_Y, first - 1];
    if (lines.length === 1) {
      const middle = lines[0].x + 1;
      assert.ok(near(lines[0].y, top - 6) && middle <= tileX(newest) - 2 + 1e-9 && middle >= tileX(0) - 3 - 1e-9, `the check runs along its own row, from the newest training ticket back, ${where}`);
      runs[kind].add(middle.toFixed(1));
      for (const rect of red.filter((item) => Math.abs(item.y + item.h / 2 - (top + TILE_H / 2)) < TILE_H / 2)) {
        const place = [...every.keys()].find((index) => within(rect.x + rect.w / 2, tileX(index) + TILE / 2));
        assert.ok(place !== undefined && within(rect.y + rect.h / 2, top + TILE_H / 2), `an outline is centred on its tile, ${where}`);
        assert.ok(middle <= tileX(place) + TILE / 2 + 1e-9, `${every[place]} is outlined only once the check has passed its middle, ${where}`);
        assert.ok(within(rect.w * (TILE_H + 4), rect.h * (TILE + 4)), 'an outline keeps the shape of its tile');
        if (rect.w < TILE + 4 - 1e-6) sizes.add(rect.w.toFixed(2));
      }
    }
  }
  assert.ok(runs.past.size > 10 && runs.future.size > 10, `${label}: both checks are seen running`);
  assert.ok(sizes.size >= 5, `${label}: the outlines are seen growing`);
  // The line of the cutoff and the row by time.
  const lengths = new Set();
  const dropped = every.map(() => Infinity);
  const green = new Set();
  for (const t of momentsOf(laid, 'cutoff')) {
    const drawn = drawnFor(replay, t);
    const line = drawn.rects.filter((rect) => rect.color === GREEN_COLOR && rect.w === 2);
    if (line.length > 0) {
      assert.ok(line.length === 1 && near(line[0].x, cutoffLineX(first)) && near(line[0].y, TIME_Y - 10) && line[0].h <= TILE_H + 20 + 1e-9, `${label}: the line keeps its place and its top at ${t.toFixed(2)}`);
      if (line[0].h < TILE_H + 20 - 1e-6) lengths.add(line[0].h.toFixed(2));
    }
    for (const [place, id] of every.entries()) if (tileText(drawn, id, TIME_Y).length > 0) dropped[place] = Math.min(dropped[place], t);
    for (const band of drawn.rects.filter((rect) => rect.color === GREEN_COLOR && rect.h === 4 && rect.y > TIME_Y - 20 && rect.y < TIME_Y + 1)) {
      assert.ok(placeAt(band.x) >= first, `${label}: a green band only from the cutoff on at ${t.toFixed(2)}`);
      if (band.w < TILE - 1e-6) green.add(band.w.toFixed(2));
    }
  }
  assert.ok(lengths.size >= 3, `${label}: the line is seen being drawn`);
  assert.ok(dropped.every((moment, place) => place === 0 || moment > dropped[place - 1]), `${label}: by time, the tickets come in order of time`);
  assert.ok(green.size >= 3, `${label}: the green bands are seen growing`);
};

const PUBLISHED = [
  "20 tickets in order of time, one on every weekday of four weeks. In the last week a new topic begins: passkey.",
  "As shipped, the tickets are shuffled and cut: 15 for training, and t16, t13, t04, t10 and t08 for evaluation.",
  "All 5 of them are older than the newest training ticket. And t16, the first passkey ticket, is graded by a router that learned from t17 and t19.",
  "By time, a day is chosen: 2026-03-23. Every ticket from before it is for training, and every ticket of that day and later is for evaluation.",
  "Now 0 of 5 evaluation tickets are from the past, and 3 of them have a topic that training has not seen: passkey.",
  "Both splits hold back 5 of 20 tickets. Only the split by time asks the router about days it has not seen.",
  "Practice variation: find the day from a share. With 0.75 of 12 tickets for training, evaluation starts on 2026-04-09, and training gets 8 tickets: a day is never cut in two.",
];
const PUBLISHED_TEXTS = [
  ["tickets in order of time, and which of them are held back to grade the router",28,30,"#e9edf6"],
  ["tickets",28,105,"#e9edf6"],
  ["week of 2026-03-02",150,74,"#9aa5bd"],
  ["t01",166,105,"#e9edf6"],
  ["t02",201,105,"#e9edf6"],
  ["t03",236,105,"#e9edf6"],
  ["t04",271,105,"#e9edf6"],
  ["t05",306,105,"#e9edf6"],
  ["week of 2026-03-09",339,74,"#9aa5bd"],
  ["t06",355,105,"#e9edf6"],
  ["t07",390,105,"#e9edf6"],
  ["t08",425,105,"#e9edf6"],
  ["t09",460,105,"#e9edf6"],
  ["t10",495,105,"#e9edf6"],
  ["week of 2026-03-16",528,74,"#9aa5bd"],
  ["t11",544,105,"#e9edf6"],
  ["t12",579,105,"#e9edf6"],
  ["t13",614,105,"#e9edf6"],
  ["t14",649,105,"#e9edf6"],
  ["t15",684,105,"#e9edf6"],
  ["week of 2026-03-23",717,74,"#9aa5bd"],
  ["t16",733,105,"#e9edf6"],
  ["t17",768,105,"#e9edf6"],
  ["t18",803,105,"#e9edf6"],
  ["t19",838,105,"#e9edf6"],
  ["t20",873,105,"#e9edf6"],
  ["a new topic: passkey",717,134,"#b78cff"],
  ["as shipped",28,191,"#f0b94b"],
  ["t01",166,191,"#9aa5bd"],
  ["t02",201,191,"#9aa5bd"],
  ["t03",236,191,"#9aa5bd"],
  ["t04",271,191,"#e9edf6"],
  ["t05",306,191,"#9aa5bd"],
  ["t06",355,191,"#9aa5bd"],
  ["t07",390,191,"#9aa5bd"],
  ["t08",425,191,"#e9edf6"],
  ["t09",460,191,"#9aa5bd"],
  ["t10",495,191,"#e9edf6"],
  ["t11",544,191,"#9aa5bd"],
  ["t12",579,191,"#9aa5bd"],
  ["t13",614,191,"#e9edf6"],
  ["t14",649,191,"#9aa5bd"],
  ["t15",684,191,"#9aa5bd"],
  ["t16",733,191,"#e9edf6"],
  ["t17",768,191,"#9aa5bd"],
  ["t18",803,191,"#9aa5bd"],
  ["t19",838,191,"#9aa5bd"],
  ["t20",873,191,"#9aa5bd"],
  ["t16 is graded; t17 and t19 were learned from",889,222,"#b78cff"],
  ["by time",28,273,"#62d98a"],
  ["evaluation starts on 2026-03-23",700.5,308,"#62d98a"],
  ["t01",166,273,"#9aa5bd"],
  ["t02",201,273,"#9aa5bd"],
  ["t03",236,273,"#9aa5bd"],
  ["t04",271,273,"#9aa5bd"],
  ["t05",306,273,"#9aa5bd"],
  ["t06",355,273,"#9aa5bd"],
  ["t07",390,273,"#9aa5bd"],
  ["t08",425,273,"#9aa5bd"],
  ["t09",460,273,"#9aa5bd"],
  ["t10",495,273,"#9aa5bd"],
  ["t11",544,273,"#9aa5bd"],
  ["t12",579,273,"#9aa5bd"],
  ["t13",614,273,"#9aa5bd"],
  ["t14",649,273,"#9aa5bd"],
  ["t15",684,273,"#9aa5bd"],
  ["t16",733,273,"#e9edf6"],
  ["t17",768,273,"#e9edf6"],
  ["t18",803,273,"#e9edf6"],
  ["t19",838,273,"#e9edf6"],
  ["t20",873,273,"#e9edf6"],
  ["passkey: not in training",717,308,"#b78cff"],
  ["as shipped, 5 of 5 evaluation tickets are older than the newest training ticket, and training has seen every topic",28,344,"#e2606c"],
  ["by time, 0 of 5 are, and the evaluation set has a topic that training has not seen: passkey",28,362,"#62d98a"],
  ["both splits hold back 5 of 20 tickets: t16 t13 t04 t10 t08 as shipped, and t16 t17 t18 t19 t20 by time",28,380,"#e9edf6"],
  ["practice: with a share of 0.75 of 12 tickets, evaluation starts on 2026-04-09, and training has 8 tickets",28,398,"#f0b94b"],
  ["evaluation, as shipped",58,446,"#9aa5bd"],
  ["evaluation, by time",254,446,"#9aa5bd"],
  ["the new topic",430,446,"#9aa5bd"],
  ["older than the newest training ticket",564,446,"#9aa5bd"],
];
const PUBLISHED_DIGEST = 'a7823bc6e08ef1312addd0a715539a503e3f5022f2e9bcdb4906254e1931ca1b';
const FURTHER_CAPTIONS = [
  [
    "20 tickets in order of time, one on every weekday of four weeks. In the last week a new topic begins: outage.",
    "As shipped, the tickets are shuffled and cut: 10 for training, and c5, a5, c1, c3, d2, b1, c2, d4, a3 and a2 for evaluation.",
    "All 10 of them are older than the newest training ticket. And d2, the first outage ticket, is graded by a router that learned from d3 and d5.",
    "By time, a day is chosen: 2026-05-18. Every ticket from before it is for training, and every ticket of that day and later is for evaluation.",
    "Now 0 of 10 evaluation tickets are from the past, and 3 of them have a topic that training has not seen: outage.",
    "Both splits hold back 10 of 20 tickets. Only the split by time asks the router about days it has not seen.",
    "Practice variation: find the day from a share. With 0.6 of 10 tickets for training, evaluation starts on 2026-06-04, and training gets 5 tickets: a day is never cut in two.",
  ],
  [
    "20 tickets in order of time, one on every weekday of four weeks. In the last week a new topic begins: webhook.",
    "As shipped, the tickets are shuffled and cut: 15 for training, and h16, h10, h18, h15 and h05 for evaluation.",
    "All 5 of them are older than the newest training ticket. And h16, the first webhook ticket, is graded by a router that learned from h17, h19 and h20.",
    "By time, a day is chosen: 2026-07-13. Every ticket from before it is for training, and every ticket of that day and later is for evaluation.",
    "Now 0 of 5 evaluation tickets are from the past, and 4 of them have a topic that training has not seen: webhook.",
    "Both splits hold back 5 of 20 tickets. Only the split by time asks the router about days it has not seen.",
    "Practice variation: find the day from a share. With 0.5 of 8 tickets for training, evaluation starts on 2026-07-21, and training gets 2 tickets: a day is never cut in two.",
  ],
];
test('the further inputs replay what the Python solution traces, worked out again apart from the model', () => {
  assert.equal(ALTERNATES.length, 2);
  for (const replay of [lessonReplay, ...further()]) {
    const { label, data: input } = replay;
    assert.deepEqual(replay.trace, replay.stored, `${label}: the trace is the Python suite's`);
    traceHolds(replay.trace, input, label);
    assert.deepEqual(Object.keys(input), FIELDS, label);
    const { tickets, share, cutoff, shuffled } = input;
    for (let place = 1; place < COUNT; place += 1) {
      const [train, evaluation] = splitByTime(tickets, tickets[place].day);
      assert.deepEqual([idsOf(train), idsOf(evaluation)], anotherWay(tickets, tickets[place].day).map(idsOf), `${label}: a cutoff of ${tickets[place].day}`);
      assert.deepEqual([fromThePast(train, evaluation), fromThePast(evaluation, train)], [0, olderOf(evaluation, train)], label);
      assert.deepEqual(neverSeen(train, evaluation), unseenOf(train, evaluation), label);
    }
    const [oldTrain, oldEvaluation] = splitShipped(tickets, share, shuffled);
    assert.deepEqual([[...idsOf(oldTrain), ...idsOf(oldEvaluation)], oldTrain.length], [shuffled, halfEven(COUNT * share)], `${label}: the order of the shuffle, cut where Python's round puts the cut`);
    assert.deepEqual(splitByTime([...tickets].reverse(), cutoff).map(idsOf), splitByTime(tickets, cutoff).map(idsOf), `${label}: the order of the list does not matter`);
    const run = input.practice.run;
    for (let hundredths = 1; hundredths <= 99; hundredths += 1) {
      const place = halfEven(run.length * (hundredths / 100));
      if (place > 0 && place < run.length) assert.equal(cutoffFor(run, hundredths / 100), [...run].sort(byText)[place].day, `${label}: cutoff_for with a share of ${hundredths / 100}`);
      else assert.throws(() => cutoffFor(run, hundredths / 100), /leaves one side with no ticket/, label);
    }
  }
});

test("the further inputs leave the lesson's own figure exactly as published", () => {
  assert.deepEqual(timeline.beats.map((beat) => beat.caption), PUBLISHED);
  const end = frame(W, H, scene, drawScene, timeline.duration);
  assert.deepEqual(end.texts.map((item) => [item.text, Math.round(item.x * 100) / 100, item.y, item.color]), PUBLISHED_TEXTS);
  assert.equal(digestOf(lessonReplay), PUBLISHED_DIGEST, 'every frame, every 0.1 s, draws what the published model drew');
});

test("each further input is another set of tickets than the lesson's, and its captions' claims hold", () => {
  const replays = [lessonReplay, ...further()];
  const features = ({ trace: built }) => [built.cutoff, built.newTopic.topic, built.tickets[0].id, built.shipped.evaluation.join(' '), built.newTopic.trainingAsShipped.join(' '),
    built.practice.share, built.practice.tickets, built.practice.cutoff, built.practice.train.length];
  const seen = replays.map(features);
  seen.forEach((one, first) => seen.slice(first + 1).forEach((other, offset) => one.forEach((value, which) => assert.notEqual(value, other[which],
    `${replays[first].label} and ${replays[first + 1 + offset].label} differ in feature ${which}`))));
  for (const replay of replays) claimsHold(replay.data, replay.label);
  // The lesson's twenty tickets of March; the bank's of May, whose cutoff is the Monday of the third week, with half
  // held back, and whose new topic, outage, has three tickets; the platform's of June and July, whose new topic, webhook,
  // has four.
  assert.deepEqual(replays.map(({ trace: built }) => [built.share, built.cutoff, `${built.tickets[0].id}..${built.tickets.at(-1).id}`, built.newTopic.topic, built.newTopic.tickets.join(' '),
    built.shipped.evaluation.join(' '), built.byTime.evaluation.join(' '), `${built.practice.share} of ${built.practice.tickets}: ${built.practice.cutoff}, ${built.practice.train.length}`]), [
    [0.75, '2026-03-23', 't01..t20', 'passkey', 't16 t17 t19', 't16 t13 t04 t10 t08', 't16 t17 t18 t19 t20', '0.75 of 12: 2026-04-09, 8'],
    [0.5, '2026-05-18', 'a1..d5', 'outage', 'd2 d3 d5', 'c5 a5 c1 c3 d2 b1 c2 d4 a3 a2', 'c1 c2 c3 c4 c5 d1 d2 d3 d4 d5', '0.6 of 10: 2026-06-04, 5'],
    [0.75, '2026-07-13', 'h01..h20', 'webhook', 'h16 h17 h19 h20', 'h16 h10 h18 h15 h05', 'h16 h17 h18 h19 h20', '0.5 of 8: 2026-07-21, 2'],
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

test('each further input: the tickets come before the splits, a split before its marks, and what shipped before the rule', () => {
  for (const replay of further()) orderHolds(replay);
});

test('each further input: the tiles of the two lower rows are the sides the functions give, and red marks exactly the evaluation tickets from the past', () => {
  for (const replay of further()) {
    const { label, data: input } = replay;
    const w = worked(input);
    const every = w.tickets.map((ticket) => ticket.id);
    const first = w.byTime.train.length;
    const end = replay.at(replay.timeline.duration);
    const inTime = (ids) => every.filter((id) => ids.includes(id));
    const side = (row, name) => row.filter((entry) => entry.side === name).map((entry) => entry.id);
    assert.deepEqual(end.tickets.map((entry) => entry.id), every, label);
    assert.deepEqual([side(end.shipped, 'evaluation'), side(end.shipped, 'train')], [inTime(w.shipped.evaluation), inTime(w.shipped.train)], label);
    assert.deepEqual([side(end.byTime, 'train'), side(end.byTime, 'evaluation')], [w.byTime.train, w.byTime.evaluation], label);
    const newest = newestOf(w.tickets.filter((ticket) => w.shipped.train.includes(ticket.id)));
    const older = inTime(w.shipped.evaluation).filter((id) => w.tickets[every.indexOf(id)].day < newest);
    assert.deepEqual([end.shipped.filter((entry) => entry.past).map((entry) => entry.id), end.byTime.filter((entry) => entry.past).map((entry) => entry.id)], [older, []], label);
    for (const row of [end.tickets, end.shipped, end.byTime]) assert.deepEqual(row.filter((entry) => entry.fresh).map((entry) => entry.id), w.newTopic.tickets, `${label}: the tickets of the new topic`);
    const drawn = drawnFor(replay, replay.timeline.duration);
    const placesOf = (ids) => ids.map((id) => every.indexOf(id));
    assert.deepEqual(drawn.strokes.filter((rect) => rect.color === RED_COLOR && rect.y < 400).map((rect) => [rect.x + 2, rect.y + 2]), placesOf(older).map((place) => [tileX(place), SHIPPED_Y]),
      `${label}: a red outline in the row as shipped at the place of each ticket held back`);
    const band = (color, y) => drawn.rects.filter((rect) => rect.color === color && rect.y === y && rect.h === 4).map((rect) => every[[...every.keys()].find((place) => tileX(place) === rect.x)]);
    assert.deepEqual(band(AMBER_COLOR, SHIPPED_Y), inTime(w.shipped.evaluation), `${label}: an amber band on the evaluation tickets as shipped`);
    assert.deepEqual(band(GREEN_COLOR, TIME_Y), w.byTime.evaluation, `${label}: a green band on the evaluation tickets by time`);
    for (const y of [TICKETS_Y, SHIPPED_Y, TIME_Y]) assert.deepEqual(band(FRESH_COLOR, y + TILE_H - 4), w.newTopic.tickets, `${label}: the band of the new topic, in every row`);
    const row = (y) => drawn.texts.filter((entry) => entry.y === y + 21 && entry.x >= tileX(0)).map((entry) => entry.text);
    for (const y of [TICKETS_Y, SHIPPED_Y, TIME_Y]) assert.deepEqual(row(y), every, `${label}: every row has the twenty tickets in order of time`);
    assert.deepEqual(drawn.rects.filter((rect) => rect.color === GREEN_COLOR && rect.w === 2).map((rect) => rect.x > tileX(first - 1) + TILE && rect.x + 2 < tileX(first)), [true],
      `${label}: the line of the cutoff stands between the last ticket before it and the first from it`);
  }
});

test('each further input: the final scene holds the three rows, the counts, and the practice line', () => {
  for (const replay of further()) {
    const { label, data: input } = replay;
    const w = worked(input);
    const end = replay.at(replay.timeline.duration);
    assert.equal(end.finished, true);
    assert.deepEqual([end.fresh, end.marked, end.leak, end.shippedLine, end.line, end.checked, end.unseen, end.ruleLine, end.totalsLine, end.practiceLine], [1, 1, 1, 1, 1, 1, 1, 1, 1, 1], label);
    assert.ok([...end.tickets, ...end.shipped, ...end.byTime].every((entry) => entry.shown === 1), label);
    assert.deepEqual([end.counts.shipped, end.counts.byTime, end.newTopic, end.practice, end.cutoff], [w.shipped, w.byTime, w.newTopic, w.practice, w.cutoff], label);
    assert.deepEqual([end.newest.shipped, end.newest.byTime], [newestPlaceOf(w, 'shipped'), newestPlaceOf(w, 'byTime')], label);
    const drawn = drawnFor(replay, replay.timeline.duration);
    assert.deepEqual(drawn.texts.filter((entry) => [134, 222, 308, 380].includes(entry.y) && entry.color !== GREEN_COLOR).map((entry) => entry.text),
      [newTopicLabelOf(w.newTopic.topic), leakLabelOf(w.newTopic), unseenLabelOf(w.newTopic.topic), totalsLineOf(w.shipped, w.byTime, COUNT)],
      `${label}: the labels of the new topic and the line of the totals, written by the functions the limits measure`);
  }
});

test('each further input: every sampled moment is consistent, three rows of twenty, values in range, and steps that only add', () => {
  for (const replay of further()) {
    let before = null;
    for (let t = 0; t <= replay.timeline.duration + 1e-9; t += 0.05) {
      const now = replay.at(t);
      assert.ok(now.caption.length > 20, replay.label);
      assert.deepEqual([now.tickets.length, now.shipped.length, now.byTime.length], [COUNT, COUNT, COUNT], replay.label);
      const values = [now.fresh, now.marked, now.leak, now.shippedLine, now.line, now.checked, now.unseen, now.ruleLine, now.totalsLine, now.practiceLine,
        ...now.tickets.map((entry) => entry.shown), ...now.shipped.map((entry) => entry.shown), ...now.byTime.map((entry) => entry.shown)];
      for (const value of values) assert.ok(value >= 0 && value <= 1, `${replay.label} at ${t.toFixed(2)}`);
      if (before) values.forEach((value, index) => assert.ok(value >= before[index], `${replay.label}: nothing is taken back at ${t.toFixed(2)}`));
      before = values;
    }
    const start = replay.at(0);
    assert.ok([...start.tickets, ...start.shipped, ...start.byTime].every((entry) => entry.shown === 0), replay.label);
  }
});

test('each further input: the tickets drop into the top row in order of time, land as shipped in the order of the shuffle, the checks run back and grow their outlines, and the line of the cutoff is drawn before the tickets by time drop in', () => {
  for (const replay of further()) motionHolds(replay);
});

// The pace of the figure, which no input changes: every ticket of the top row and of the row by time is as far on
// show at every moment as the lesson's ticket at its place, and every mark and line as far grown as the lesson's; as
// shipped a ticket lands at its place in the order of the shuffle, a tenth of a second after the one before it from
// half a second into the step, each landing in a quarter of a second, and the tickets held back four places later,
// after the pause at the cut. The rule for the row as shipped is checked on the lesson's own tickets first.
const SCALARS = ['beatIndex', 'fresh', 'marked', 'leak', 'shippedLine', 'line', 'checked', 'unseen', 'ruleLine', 'totalsLine', 'practiceLine', 'finished'];
const shippedPace = (replay, t) => {
  const { start, duration } = beatIn(replay, 'shuffle');
  const order = [...replay.trace.shipped.train, ...replay.trace.shipped.evaluation];
  return replay.trace.tickets.map(({ id }) => {
    const rank = order.indexOf(id);
    const slot = rank + (rank >= replay.trace.shipped.train.length ? 4 : 0);
    return t < start ? 0 : (t >= start + duration ? 1 : ramp(t - start, 0.5 + slot * 0.1, 0.25));
  });
};

test("each further input moves at the lesson's pace: every ticket and every mark as far at every moment as the lesson's", () => {
  for (let t = 0; t <= lessonReplay.timeline.duration + 1e-9; t += 0.05) {
    assert.deepEqual(lessonReplay.at(t).shipped.map((entry) => micro(entry.shown)), shippedPace(lessonReplay, t).map(micro), `the lesson's tickets as shipped at ${t.toFixed(2)}`);
  }
  for (const replay of further()) {
    for (let t = 0; t <= replay.timeline.duration + 1e-9; t += 0.05) {
      const mine = replay.at(t);
      const own = lessonReplay.at(t);
      const where = `${replay.label} at ${t.toFixed(2)}`;
      assert.deepEqual(SCALARS.map((name) => mine[name]), SCALARS.map((name) => own[name]), `${where}: every mark and line`);
      assert.deepEqual(mine.tickets.map((entry) => entry.shown), own.tickets.map((entry) => entry.shown), `${where}: the top row`);
      assert.deepEqual(mine.byTime.map((entry) => entry.shown), own.byTime.map((entry) => entry.shown), `${where}: the row by time`);
      assert.deepEqual(mine.shipped.map((entry) => micro(entry.shown)), shippedPace(replay, t).map(micro), `${where}: the row as shipped`);
    }
  }
});

test('each further input: each text is written where its part of the picture stands, as solid as that part, aligned and sized as the lesson writes it', () => {
  for (const replay of further()) {
    for (let t = 0; t <= replay.timeline.duration + 1e-9; t += 0.05) {
      const drawn = drawnFor(replay, t).texts.map((item) => [item.text, micro(item.x), micro(item.y), item.color, micro(item.alpha), item.align, fontSize(item.font)]);
      const wanted = textsAt(replay.at(t), replay.data).map(([text, x, y, color, alpha, align, size]) => [text, micro(x), micro(y), color, micro(alpha), align, size]);
      assert.deepEqual(drawn, wanted, `${replay.label} at ${t.toFixed(2)}`);
    }
  }
});

test('each further input: every tile, band, line and outline stands where its part of the picture is, as far grown and as solid', () => {
  for (const replay of further()) {
    for (let t = 0; t <= replay.timeline.duration + 1e-9; t += 0.05) {
      const drawn = drawnFor(replay, t);
      const now = replay.at(t);
      const where = `${replay.label} at ${t.toFixed(2)}`;
      assert.deepEqual(drawn.rects[0], { x: 0, y: 0, w: W, h: H, color: BG_COLOR, alpha: 1 }, `${where}: the background first`);
      assert.deepEqual(drawn.rects.slice(1).map((rect) => [micro(rect.x), micro(rect.y), micro(rect.w), micro(rect.h), rect.color, micro(rect.alpha)]), rectsAt(now, replay.data), `${where}: the rectangles`);
      assert.deepEqual(drawn.strokes.map((stroke) => [micro(stroke.x), micro(stroke.y), micro(stroke.w), micro(stroke.h), stroke.color, micro(stroke.alpha)]), strokesAt(now, replay.data), `${where}: the outlines`);
      assert.deepEqual(drawn.paths, [], `${where}: no paths`);
    }
  }
});

test('each further input ends on the picture its tickets give, text by text, and keeps every text and mark on the canvas and apart', () => {
  for (const replay of [lessonReplay, ...further()]) {
    sameTexts(drawnFor(replay, replay.timeline.duration).texts, finishedTextsFor(replay.data), replay.label);
    keepsApart(replay, replay.label, everyTenth(replay), { settled: true });
    keepsApart(replay, replay.label, [...stepEnds(replay), replay.timeline.duration]);
    assert.ok(drawnFor(replay, replay.timeline.duration).texts.every((item) => /^[\x20-\x7e]*$/.test(item.text)), `${replay.label}: plain letters and digits only`);
  }
});

// Inputs at the edges of the limits: the same list, under the same names, as the Python suite's. Each is the lesson's
// tickets, the bank's or the platform's with changes, a path and a value each (GONE takes the name away), or
// a whole input. Each is drawn (key null), or refused at the first limit it breaks, with the reason below.
const GONE = '@gone@';
const LIMIT_CASES = [
  {"name": "an input with a further field", "base": "lesson", "changes": [[["note"], "router v2"]], "key": "fields"},
  {"name": "an input without its practice", "base": "lesson", "changes": [[["practice"], "@gone@"]], "key": "fields"},
  {"name": "an input without its shuffled order", "base": "lesson", "changes": [[["shuffled"], "@gone@"]], "key": "fields"},
  {"name": "an input whose tickets are named rows", "base": "lesson", "changes": [[["rows"], [{"id": "t01", "day": "2026-03-02", "topic": "refund"}, {"id": "t02", "day": "2026-03-03", "topic": "login"}, {"id": "t03", "day": "2026-03-04", "topic": "billing"}, {"id": "t04", "day": "2026-03-05", "topic": "refund"}, {"id": "t05", "day": "2026-03-06", "topic": "export"}, {"id": "t06", "day": "2026-03-09", "topic": "login"}, {"id": "t07", "day": "2026-03-10", "topic": "refund"}, {"id": "t08", "day": "2026-03-11", "topic": "billing"}, {"id": "t09", "day": "2026-03-12", "topic": "login"}, {"id": "t10", "day": "2026-03-13", "topic": "refund"}, {"id": "t11", "day": "2026-03-16", "topic": "export"}, {"id": "t12", "day": "2026-03-17", "topic": "billing"}, {"id": "t13", "day": "2026-03-18", "topic": "login"}, {"id": "t14", "day": "2026-03-19", "topic": "refund"}, {"id": "t15", "day": "2026-03-20", "topic": "login"}, {"id": "t16", "day": "2026-03-23", "topic": "passkey"}, {"id": "t17", "day": "2026-03-24", "topic": "passkey"}, {"id": "t18", "day": "2026-03-25", "topic": "login"}, {"id": "t19", "day": "2026-03-26", "topic": "passkey"}, {"id": "t20", "day": "2026-03-27", "topic": "refund"}]], [["tickets"], "@gone@"]], "key": "fields"},
  {"name": "a list for an input", "base": null, "input": [0.75, 4, "2026-03-23", [{"id": "t01", "day": "2026-03-02", "topic": "refund"}, {"id": "t02", "day": "2026-03-03", "topic": "login"}, {"id": "t03", "day": "2026-03-04", "topic": "billing"}, {"id": "t04", "day": "2026-03-05", "topic": "refund"}, {"id": "t05", "day": "2026-03-06", "topic": "export"}, {"id": "t06", "day": "2026-03-09", "topic": "login"}, {"id": "t07", "day": "2026-03-10", "topic": "refund"}, {"id": "t08", "day": "2026-03-11", "topic": "billing"}, {"id": "t09", "day": "2026-03-12", "topic": "login"}, {"id": "t10", "day": "2026-03-13", "topic": "refund"}, {"id": "t11", "day": "2026-03-16", "topic": "export"}, {"id": "t12", "day": "2026-03-17", "topic": "billing"}, {"id": "t13", "day": "2026-03-18", "topic": "login"}, {"id": "t14", "day": "2026-03-19", "topic": "refund"}, {"id": "t15", "day": "2026-03-20", "topic": "login"}, {"id": "t16", "day": "2026-03-23", "topic": "passkey"}, {"id": "t17", "day": "2026-03-24", "topic": "passkey"}, {"id": "t18", "day": "2026-03-25", "topic": "login"}, {"id": "t19", "day": "2026-03-26", "topic": "passkey"}, {"id": "t20", "day": "2026-03-27", "topic": "refund"}], ["t18", "t20", "t11", "t15", "t06", "t19", "t17", "t12", "t05", "t09", "t07", "t01", "t14", "t02", "t03", "t16", "t13", "t04", "t10", "t08"], {"share": 0.75, "run": [{"id": "p01", "day": "2026-04-06"}, {"id": "p02", "day": "2026-04-06"}, {"id": "p03", "day": "2026-04-06"}, {"id": "p04", "day": "2026-04-07"}, {"id": "p05", "day": "2026-04-07"}, {"id": "p06", "day": "2026-04-07"}, {"id": "p07", "day": "2026-04-08"}, {"id": "p08", "day": "2026-04-08"}, {"id": "p09", "day": "2026-04-09"}, {"id": "p10", "day": "2026-04-09"}, {"id": "p11", "day": "2026-04-10"}, {"id": "p12", "day": "2026-04-10"}]}], "key": "fields"},
  {"name": "null for an input", "base": null, "input": null, "key": "fields"},
  {"name": "a text for an input", "base": null, "input": "tickets.json", "key": "fields"},
  {"name": "an empty object for an input", "base": null, "input": {}, "key": "fields"},
  {"name": "a share of 1.5", "base": "lesson", "changes": [[["share"], 1.5]], "key": "share"},
  {"name": "a share of -0.25", "base": "lesson", "changes": [[["share"], -0.25]], "key": "share"},
  {"name": "a share given as text", "base": "lesson", "changes": [[["share"], "0.75"]], "key": "share"},
  {"name": "a share of null", "base": "lesson", "changes": [[["share"], null]], "key": "share"},
  {"name": "a share of true, which Python counts as 1", "base": "lesson", "changes": [[["share"], true]], "key": "share"},
  {"name": "a share of 0.7, which cuts the shuffle after 14", "base": "lesson", "changes": [[["share"], 0.7]], "key": "held back"},
  {"name": "a share of 0.725, whose cut of 14.5 rounds to the even 14", "base": "lesson", "changes": [[["share"], 0.725]], "key": "held back"},
  {"name": "a share of 0.7250000000000001, whose cut rounds up to 15", "base": "lesson", "changes": [[["share"], 0.7250000000000001]], "key": null},
  {"name": "a share of 0.7749999999999999, whose cut rounds down to 15", "base": "lesson", "changes": [[["share"], 0.7749999999999999]], "key": null},
  {"name": "a share of 0.775, whose cut of 15.5 rounds to the even 16", "base": "lesson", "changes": [[["share"], 0.775]], "key": "held back"},
  {"name": "a share of 1, every ticket for training", "base": "lesson", "changes": [[["share"], 1]], "key": "held back"},
  {"name": "a share of 0, no ticket for training", "base": "lesson", "changes": [[["share"], 0]], "key": "held back"},
  {"name": "a share of 0.5 with the cutoff of the fourth week", "base": "lesson", "changes": [[["share"], 0.5]], "key": "held back"},
  {"name": "a seed of -1", "base": "lesson", "changes": [[["seed"], -1]], "key": "seed"},
  {"name": "a seed of 4.5", "base": "lesson", "changes": [[["seed"], 4.5]], "key": "seed"},
  {"name": "a seed given as text", "base": "lesson", "changes": [[["seed"], "4"]], "key": "seed"},
  {"name": "a seed of true", "base": "lesson", "changes": [[["seed"], true]], "key": "seed"},
  {"name": "a seed of null", "base": "lesson", "changes": [[["seed"], null]], "key": "seed"},
  {"name": "a seed of 9007199254740992, past what JavaScript holds exactly", "base": "lesson", "changes": [[["seed"], 9007199254740992]], "key": "seed"},
  {"name": "a seed of 9007199254740991, the largest there can be, with the order the input carries", "base": "lesson", "changes": [[["seed"], 9007199254740991]], "key": null},
  {"name": "a seed of 4.0, which JSON reads as 4", "base": "lesson", "changes": [[["seed"], 4.0]], "key": null},
  {"name": "a seed of 0", "base": "lesson", "changes": [[["seed"], 0]], "key": null},
  {"name": "nineteen tickets", "base": "lesson", "changes": [[["tickets"], [{"id": "t01", "day": "2026-03-02", "topic": "refund"}, {"id": "t02", "day": "2026-03-03", "topic": "login"}, {"id": "t03", "day": "2026-03-04", "topic": "billing"}, {"id": "t04", "day": "2026-03-05", "topic": "refund"}, {"id": "t05", "day": "2026-03-06", "topic": "export"}, {"id": "t06", "day": "2026-03-09", "topic": "login"}, {"id": "t07", "day": "2026-03-10", "topic": "refund"}, {"id": "t08", "day": "2026-03-11", "topic": "billing"}, {"id": "t09", "day": "2026-03-12", "topic": "login"}, {"id": "t10", "day": "2026-03-13", "topic": "refund"}, {"id": "t11", "day": "2026-03-16", "topic": "export"}, {"id": "t12", "day": "2026-03-17", "topic": "billing"}, {"id": "t13", "day": "2026-03-18", "topic": "login"}, {"id": "t14", "day": "2026-03-19", "topic": "refund"}, {"id": "t15", "day": "2026-03-20", "topic": "login"}, {"id": "t16", "day": "2026-03-23", "topic": "passkey"}, {"id": "t17", "day": "2026-03-24", "topic": "passkey"}, {"id": "t18", "day": "2026-03-25", "topic": "login"}, {"id": "t19", "day": "2026-03-26", "topic": "passkey"}]]], "key": "tickets"},
  {"name": "twenty-one tickets", "base": "lesson", "changes": [[["tickets"], [{"id": "t01", "day": "2026-03-02", "topic": "refund"}, {"id": "t02", "day": "2026-03-03", "topic": "login"}, {"id": "t03", "day": "2026-03-04", "topic": "billing"}, {"id": "t04", "day": "2026-03-05", "topic": "refund"}, {"id": "t05", "day": "2026-03-06", "topic": "export"}, {"id": "t06", "day": "2026-03-09", "topic": "login"}, {"id": "t07", "day": "2026-03-10", "topic": "refund"}, {"id": "t08", "day": "2026-03-11", "topic": "billing"}, {"id": "t09", "day": "2026-03-12", "topic": "login"}, {"id": "t10", "day": "2026-03-13", "topic": "refund"}, {"id": "t11", "day": "2026-03-16", "topic": "export"}, {"id": "t12", "day": "2026-03-17", "topic": "billing"}, {"id": "t13", "day": "2026-03-18", "topic": "login"}, {"id": "t14", "day": "2026-03-19", "topic": "refund"}, {"id": "t15", "day": "2026-03-20", "topic": "login"}, {"id": "t16", "day": "2026-03-23", "topic": "passkey"}, {"id": "t17", "day": "2026-03-24", "topic": "passkey"}, {"id": "t18", "day": "2026-03-25", "topic": "login"}, {"id": "t19", "day": "2026-03-26", "topic": "passkey"}, {"id": "t20", "day": "2026-03-27", "topic": "refund"}, {"id": "t21", "day": "2026-03-30", "topic": "login"}]]], "key": "tickets"},
  {"name": "no tickets", "base": "lesson", "changes": [[["tickets"], []]], "key": "tickets"},
  {"name": "one ticket", "base": "lesson", "changes": [[["tickets"], [{"id": "t01", "day": "2026-03-02", "topic": "refund"}]]], "key": "tickets"},
  {"name": "tickets as an object", "base": "lesson", "changes": [[["tickets"], {"t01": "refund"}]], "key": "tickets"},
  {"name": "tickets as null", "base": "lesson", "changes": [[["tickets"], null]], "key": "tickets"},
  {"name": "tickets as a text of twenty characters", "base": "lesson", "changes": [[["tickets"], "t01 t02 t03 t04 t05 "]], "key": "tickets"},
  {"name": "tickets as an object with a length of 20", "base": "lesson", "changes": [[["tickets"], {"length": 20}]], "key": "tickets"},
  {"name": "a ticket without its topic", "base": "lesson", "changes": [[["tickets", 7, "topic"], "@gone@"]], "key": "ticket"},
  {"name": "a ticket with a further field", "base": "lesson", "changes": [[["tickets", 7, "queue"], "tier 2"]], "key": "ticket"},
  {"name": "a ticket that is a list", "base": "lesson", "changes": [[["tickets", 7], ["t08", "2026-03-11", "billing"]]], "key": "ticket"},
  {"name": "a ticket that is null", "base": "lesson", "changes": [[["tickets", 19], null]], "key": "ticket"},
  {"name": "an id of one letter", "base": "lesson", "changes": [[["tickets", 0, "id"], "t"]], "key": "id"},
  {"name": "an id of four characters", "base": "lesson", "changes": [[["tickets", 0, "id"], "t001"]], "key": "id"},
  {"name": "an id that begins with a digit", "base": "lesson", "changes": [[["tickets", 0, "id"], "1t1"]], "key": "id"},
  {"name": "an id without a digit", "base": "lesson", "changes": [[["tickets", 0, "id"], "tab"]], "key": "id"},
  {"name": "an id with a dash", "base": "lesson", "changes": [[["tickets", 0, "id"], "t-1"]], "key": "id"},
  {"name": "an id given as a number", "base": "lesson", "changes": [[["tickets", 0, "id"], 1]], "key": "id"},
  {"name": "an id given as a list", "base": "lesson", "changes": [[["tickets", 0, "id"], ["t01"]]], "key": "id"},
  {"name": "an id with an Arabic-Indic digit", "base": "lesson", "changes": [[["tickets", 0, "id"], "t٣"]], "key": "id"},
  {"name": "an id of two characters", "base": "lesson", "changes": [[["tickets", 0, "id"], "t1"], [["shuffled", 11], "t1"]], "key": null},
  {"name": "an id of two capitals and a digit", "base": "lesson", "changes": [[["tickets", 1, "id"], "TX2"], [["shuffled", 13], "TX2"]], "key": null},
  {"name": "an id given twice", "base": "lesson", "changes": [[["tickets", 1, "id"], "t01"]], "key": "ids"},
  {"name": "two ids given twice, the later of them first", "base": "lesson", "changes": [[["tickets", 3, "id"], "t03"], [["tickets", 4, "id"], "t02"]], "key": "ids"},
  {"name": "a day of 2026-02-30", "base": "lesson", "changes": [[["tickets", 3, "day"], "2026-02-30"]], "key": "day"},
  {"name": "a day of 2100-02-29, which is no leap day", "base": "lesson", "changes": [[["tickets", 3, "day"], "2100-02-29"]], "key": "day"},
  {"name": "a day without its zeros", "base": "lesson", "changes": [[["tickets", 0, "day"], "2026-3-2"]], "key": "day"},
  {"name": "a day without dashes, which Python's date would read", "base": "lesson", "changes": [[["tickets", 0, "day"], "20260302"]], "key": "day"},
  {"name": "a day of the year 0", "base": "lesson", "changes": [[["tickets", 0, "day"], "0000-03-02"]], "key": "day"},
  {"name": "a day with an Arabic-Indic digit", "base": "lesson", "changes": [[["tickets", 0, "day"], "2026-03-0٢"]], "key": "day"},
  {"name": "a day given as a number", "base": "lesson", "changes": [[["tickets", 0, "day"], 20260302]], "key": "day"},
  {"name": "a day given as a list", "base": "lesson", "changes": [[["tickets", 0, "day"], ["2026-03-02"]]], "key": "day"},
  {"name": "a day of 2026-13-02", "base": "lesson", "changes": [[["tickets", 0, "day"], "2026-13-02"]], "key": "day"},
  {"name": "a day of 2026-00-02", "base": "lesson", "changes": [[["tickets", 0, "day"], "2026-00-02"]], "key": "day"},
  {"name": "a day of 2026-03-00", "base": "lesson", "changes": [[["tickets", 0, "day"], "2026-03-00"]], "key": "day"},
  {"name": "a day with a time", "base": "lesson", "changes": [[["tickets", 0, "day"], "2026-03-02T09:00"]], "key": "day"},
  {"name": "tickets from a Tuesday", "base": null, "input": {"share": 0.75, "seed": 4, "cutoff": "2026-03-24", "tickets": [{"id": "t01", "day": "2026-03-03", "topic": "refund"}, {"id": "t02", "day": "2026-03-04", "topic": "login"}, {"id": "t03", "day": "2026-03-05", "topic": "billing"}, {"id": "t04", "day": "2026-03-06", "topic": "refund"}, {"id": "t05", "day": "2026-03-07", "topic": "export"}, {"id": "t06", "day": "2026-03-10", "topic": "login"}, {"id": "t07", "day": "2026-03-11", "topic": "refund"}, {"id": "t08", "day": "2026-03-12", "topic": "billing"}, {"id": "t09", "day": "2026-03-13", "topic": "login"}, {"id": "t10", "day": "2026-03-14", "topic": "refund"}, {"id": "t11", "day": "2026-03-17", "topic": "export"}, {"id": "t12", "day": "2026-03-18", "topic": "billing"}, {"id": "t13", "day": "2026-03-19", "topic": "login"}, {"id": "t14", "day": "2026-03-20", "topic": "refund"}, {"id": "t15", "day": "2026-03-21", "topic": "login"}, {"id": "t16", "day": "2026-03-24", "topic": "passkey"}, {"id": "t17", "day": "2026-03-25", "topic": "passkey"}, {"id": "t18", "day": "2026-03-26", "topic": "login"}, {"id": "t19", "day": "2026-03-27", "topic": "passkey"}, {"id": "t20", "day": "2026-03-28", "topic": "refund"}], "shuffled": ["t18", "t20", "t11", "t15", "t06", "t19", "t17", "t12", "t05", "t09", "t07", "t01", "t14", "t02", "t03", "t16", "t13", "t04", "t10", "t08"], "practice": {"share": 0.75, "run": [{"id": "p01", "day": "2026-04-06"}, {"id": "p02", "day": "2026-04-06"}, {"id": "p03", "day": "2026-04-06"}, {"id": "p04", "day": "2026-04-07"}, {"id": "p05", "day": "2026-04-07"}, {"id": "p06", "day": "2026-04-07"}, {"id": "p07", "day": "2026-04-08"}, {"id": "p08", "day": "2026-04-08"}, {"id": "p09", "day": "2026-04-09"}, {"id": "p10", "day": "2026-04-09"}, {"id": "p11", "day": "2026-04-10"}, {"id": "p12", "day": "2026-04-10"}]}}, "key": "days"},
  {"name": "tickets from a Tuesday of 1965", "base": null, "input": {"share": 0.75, "seed": 4, "cutoff": "1965-03-23", "tickets": [{"id": "t01", "day": "1965-03-02", "topic": "refund"}, {"id": "t02", "day": "1965-03-03", "topic": "login"}, {"id": "t03", "day": "1965-03-04", "topic": "billing"}, {"id": "t04", "day": "1965-03-05", "topic": "refund"}, {"id": "t05", "day": "1965-03-06", "topic": "export"}, {"id": "t06", "day": "1965-03-09", "topic": "login"}, {"id": "t07", "day": "1965-03-10", "topic": "refund"}, {"id": "t08", "day": "1965-03-11", "topic": "billing"}, {"id": "t09", "day": "1965-03-12", "topic": "login"}, {"id": "t10", "day": "1965-03-13", "topic": "refund"}, {"id": "t11", "day": "1965-03-16", "topic": "export"}, {"id": "t12", "day": "1965-03-17", "topic": "billing"}, {"id": "t13", "day": "1965-03-18", "topic": "login"}, {"id": "t14", "day": "1965-03-19", "topic": "refund"}, {"id": "t15", "day": "1965-03-20", "topic": "login"}, {"id": "t16", "day": "1965-03-23", "topic": "passkey"}, {"id": "t17", "day": "1965-03-24", "topic": "passkey"}, {"id": "t18", "day": "1965-03-25", "topic": "login"}, {"id": "t19", "day": "1965-03-26", "topic": "passkey"}, {"id": "t20", "day": "1965-03-27", "topic": "refund"}], "shuffled": ["t18", "t20", "t11", "t15", "t06", "t19", "t17", "t12", "t05", "t09", "t07", "t01", "t14", "t02", "t03", "t16", "t13", "t04", "t10", "t08"], "practice": {"share": 0.75, "run": [{"id": "p01", "day": "2026-04-06"}, {"id": "p02", "day": "2026-04-06"}, {"id": "p03", "day": "2026-04-06"}, {"id": "p04", "day": "2026-04-07"}, {"id": "p05", "day": "2026-04-07"}, {"id": "p06", "day": "2026-04-07"}, {"id": "p07", "day": "2026-04-08"}, {"id": "p08", "day": "2026-04-08"}, {"id": "p09", "day": "2026-04-09"}, {"id": "p10", "day": "2026-04-09"}, {"id": "p11", "day": "2026-04-10"}, {"id": "p12", "day": "2026-04-10"}]}}, "key": "days"},
  {"name": "a ticket on a Saturday", "base": "lesson", "changes": [[["tickets", 4, "day"], "2026-03-07"]], "key": "days"},
  {"name": "two tickets of one day", "base": "lesson", "changes": [[["tickets", 1, "day"], "2026-03-02"]], "key": "days"},
  {"name": "two tickets out of order", "base": "lesson", "changes": [[["tickets", 0, "day"], "2026-03-03"], [["tickets", 1, "day"], "2026-03-02"]], "key": "days"},
  {"name": "a week left out", "base": "lesson", "changes": [[["tickets", 15, "day"], "2026-03-30"], [["tickets", 16, "day"], "2026-03-31"], [["tickets", 17, "day"], "2026-04-01"], [["tickets", 18, "day"], "2026-04-02"], [["tickets", 19, "day"], "2026-04-03"]], "key": "days"},
  {"name": "four weeks across the new year", "base": null, "input": {"share": 0.75, "seed": 4, "cutoff": "2027-01-04", "tickets": [{"id": "t01", "day": "2026-12-14", "topic": "refund"}, {"id": "t02", "day": "2026-12-15", "topic": "login"}, {"id": "t03", "day": "2026-12-16", "topic": "billing"}, {"id": "t04", "day": "2026-12-17", "topic": "refund"}, {"id": "t05", "day": "2026-12-18", "topic": "export"}, {"id": "t06", "day": "2026-12-21", "topic": "login"}, {"id": "t07", "day": "2026-12-22", "topic": "refund"}, {"id": "t08", "day": "2026-12-23", "topic": "billing"}, {"id": "t09", "day": "2026-12-24", "topic": "login"}, {"id": "t10", "day": "2026-12-25", "topic": "refund"}, {"id": "t11", "day": "2026-12-28", "topic": "export"}, {"id": "t12", "day": "2026-12-29", "topic": "billing"}, {"id": "t13", "day": "2026-12-30", "topic": "login"}, {"id": "t14", "day": "2026-12-31", "topic": "refund"}, {"id": "t15", "day": "2027-01-01", "topic": "login"}, {"id": "t16", "day": "2027-01-04", "topic": "passkey"}, {"id": "t17", "day": "2027-01-05", "topic": "passkey"}, {"id": "t18", "day": "2027-01-06", "topic": "login"}, {"id": "t19", "day": "2027-01-07", "topic": "passkey"}, {"id": "t20", "day": "2027-01-08", "topic": "refund"}], "shuffled": ["t18", "t20", "t11", "t15", "t06", "t19", "t17", "t12", "t05", "t09", "t07", "t01", "t14", "t02", "t03", "t16", "t13", "t04", "t10", "t08"], "practice": {"share": 0.75, "run": [{"id": "p01", "day": "2026-04-06"}, {"id": "p02", "day": "2026-04-06"}, {"id": "p03", "day": "2026-04-06"}, {"id": "p04", "day": "2026-04-07"}, {"id": "p05", "day": "2026-04-07"}, {"id": "p06", "day": "2026-04-07"}, {"id": "p07", "day": "2026-04-08"}, {"id": "p08", "day": "2026-04-08"}, {"id": "p09", "day": "2026-04-09"}, {"id": "p10", "day": "2026-04-09"}, {"id": "p11", "day": "2026-04-10"}, {"id": "p12", "day": "2026-04-10"}]}}, "key": null},
  {"name": "four weeks across a leap day", "base": null, "input": {"share": 0.75, "seed": 4, "cutoff": "2028-02-28", "tickets": [{"id": "t01", "day": "2028-02-07", "topic": "refund"}, {"id": "t02", "day": "2028-02-08", "topic": "login"}, {"id": "t03", "day": "2028-02-09", "topic": "billing"}, {"id": "t04", "day": "2028-02-10", "topic": "refund"}, {"id": "t05", "day": "2028-02-11", "topic": "export"}, {"id": "t06", "day": "2028-02-14", "topic": "login"}, {"id": "t07", "day": "2028-02-15", "topic": "refund"}, {"id": "t08", "day": "2028-02-16", "topic": "billing"}, {"id": "t09", "day": "2028-02-17", "topic": "login"}, {"id": "t10", "day": "2028-02-18", "topic": "refund"}, {"id": "t11", "day": "2028-02-21", "topic": "export"}, {"id": "t12", "day": "2028-02-22", "topic": "billing"}, {"id": "t13", "day": "2028-02-23", "topic": "login"}, {"id": "t14", "day": "2028-02-24", "topic": "refund"}, {"id": "t15", "day": "2028-02-25", "topic": "login"}, {"id": "t16", "day": "2028-02-28", "topic": "passkey"}, {"id": "t17", "day": "2028-02-29", "topic": "passkey"}, {"id": "t18", "day": "2028-03-01", "topic": "login"}, {"id": "t19", "day": "2028-03-02", "topic": "passkey"}, {"id": "t20", "day": "2028-03-03", "topic": "refund"}], "shuffled": ["t18", "t20", "t11", "t15", "t06", "t19", "t17", "t12", "t05", "t09", "t07", "t01", "t14", "t02", "t03", "t16", "t13", "t04", "t10", "t08"], "practice": {"share": 0.75, "run": [{"id": "p01", "day": "2026-04-06"}, {"id": "p02", "day": "2026-04-06"}, {"id": "p03", "day": "2026-04-06"}, {"id": "p04", "day": "2026-04-07"}, {"id": "p05", "day": "2026-04-07"}, {"id": "p06", "day": "2026-04-07"}, {"id": "p07", "day": "2026-04-08"}, {"id": "p08", "day": "2026-04-08"}, {"id": "p09", "day": "2026-04-09"}, {"id": "p10", "day": "2026-04-09"}, {"id": "p11", "day": "2026-04-10"}, {"id": "p12", "day": "2026-04-10"}]}}, "key": null},
  {"name": "four weeks from 0001-01-01, the first day there can be", "base": null, "input": {"share": 0.75, "seed": 4, "cutoff": "0001-01-22", "tickets": [{"id": "t01", "day": "0001-01-01", "topic": "refund"}, {"id": "t02", "day": "0001-01-02", "topic": "login"}, {"id": "t03", "day": "0001-01-03", "topic": "billing"}, {"id": "t04", "day": "0001-01-04", "topic": "refund"}, {"id": "t05", "day": "0001-01-05", "topic": "export"}, {"id": "t06", "day": "0001-01-08", "topic": "login"}, {"id": "t07", "day": "0001-01-09", "topic": "refund"}, {"id": "t08", "day": "0001-01-10", "topic": "billing"}, {"id": "t09", "day": "0001-01-11", "topic": "login"}, {"id": "t10", "day": "0001-01-12", "topic": "refund"}, {"id": "t11", "day": "0001-01-15", "topic": "export"}, {"id": "t12", "day": "0001-01-16", "topic": "billing"}, {"id": "t13", "day": "0001-01-17", "topic": "login"}, {"id": "t14", "day": "0001-01-18", "topic": "refund"}, {"id": "t15", "day": "0001-01-19", "topic": "login"}, {"id": "t16", "day": "0001-01-22", "topic": "passkey"}, {"id": "t17", "day": "0001-01-23", "topic": "passkey"}, {"id": "t18", "day": "0001-01-24", "topic": "login"}, {"id": "t19", "day": "0001-01-25", "topic": "passkey"}, {"id": "t20", "day": "0001-01-26", "topic": "refund"}], "shuffled": ["t18", "t20", "t11", "t15", "t06", "t19", "t17", "t12", "t05", "t09", "t07", "t01", "t14", "t02", "t03", "t16", "t13", "t04", "t10", "t08"], "practice": {"share": 0.75, "run": [{"id": "p01", "day": "2026-04-06"}, {"id": "p02", "day": "2026-04-06"}, {"id": "p03", "day": "2026-04-06"}, {"id": "p04", "day": "2026-04-07"}, {"id": "p05", "day": "2026-04-07"}, {"id": "p06", "day": "2026-04-07"}, {"id": "p07", "day": "2026-04-08"}, {"id": "p08", "day": "2026-04-08"}, {"id": "p09", "day": "2026-04-09"}, {"id": "p10", "day": "2026-04-09"}, {"id": "p11", "day": "2026-04-10"}, {"id": "p12", "day": "2026-04-10"}]}}, "key": null},
  {"name": "four weeks to 9999-12-31, the last day there can be", "base": null, "input": {"share": 0.75, "seed": 4, "cutoff": "9999-12-27", "tickets": [{"id": "t01", "day": "9999-12-06", "topic": "refund"}, {"id": "t02", "day": "9999-12-07", "topic": "login"}, {"id": "t03", "day": "9999-12-08", "topic": "billing"}, {"id": "t04", "day": "9999-12-09", "topic": "refund"}, {"id": "t05", "day": "9999-12-10", "topic": "export"}, {"id": "t06", "day": "9999-12-13", "topic": "login"}, {"id": "t07", "day": "9999-12-14", "topic": "refund"}, {"id": "t08", "day": "9999-12-15", "topic": "billing"}, {"id": "t09", "day": "9999-12-16", "topic": "login"}, {"id": "t10", "day": "9999-12-17", "topic": "refund"}, {"id": "t11", "day": "9999-12-20", "topic": "export"}, {"id": "t12", "day": "9999-12-21", "topic": "billing"}, {"id": "t13", "day": "9999-12-22", "topic": "login"}, {"id": "t14", "day": "9999-12-23", "topic": "refund"}, {"id": "t15", "day": "9999-12-24", "topic": "login"}, {"id": "t16", "day": "9999-12-27", "topic": "passkey"}, {"id": "t17", "day": "9999-12-28", "topic": "passkey"}, {"id": "t18", "day": "9999-12-29", "topic": "login"}, {"id": "t19", "day": "9999-12-30", "topic": "passkey"}, {"id": "t20", "day": "9999-12-31", "topic": "refund"}], "shuffled": ["t18", "t20", "t11", "t15", "t06", "t19", "t17", "t12", "t05", "t09", "t07", "t01", "t14", "t02", "t03", "t16", "t13", "t04", "t10", "t08"], "practice": {"share": 0.75, "run": [{"id": "p01", "day": "2026-04-06"}, {"id": "p02", "day": "2026-04-06"}, {"id": "p03", "day": "2026-04-06"}, {"id": "p04", "day": "2026-04-07"}, {"id": "p05", "day": "2026-04-07"}, {"id": "p06", "day": "2026-04-07"}, {"id": "p07", "day": "2026-04-08"}, {"id": "p08", "day": "2026-04-08"}, {"id": "p09", "day": "2026-04-09"}, {"id": "p10", "day": "2026-04-09"}, {"id": "p11", "day": "2026-04-10"}, {"id": "p12", "day": "2026-04-10"}]}}, "key": null},
  {"name": "a topic of one letter", "base": "lesson", "changes": [[["tickets", 2, "topic"], "b"]], "key": "topic"},
  {"name": "a topic with a capital", "base": "lesson", "changes": [[["tickets", 2, "topic"], "Billing"]], "key": "topic"},
  {"name": "a topic of two words", "base": "lesson", "changes": [[["tickets", 2, "topic"], "bill pay"]], "key": "topic"},
  {"name": "a topic with a dash", "base": "lesson", "changes": [[["tickets", 2, "topic"], "bill-pay"]], "key": "topic"},
  {"name": "a topic given as a number", "base": "lesson", "changes": [[["tickets", 2, "topic"], 3]], "key": "topic"},
  {"name": "a topic given as a list", "base": "lesson", "changes": [[["tickets", 2, "topic"], ["billing"]]], "key": "topic"},
  {"name": "an empty topic", "base": "lesson", "changes": [[["tickets", 2, "topic"], ""]], "key": "topic"},
  {"name": "a topic with a letter that is not ASCII", "base": "lesson", "changes": [[["tickets", 2, "topic"], "pässkey"]], "key": "topic"},
  {"name": "a topic of two letters", "base": "lesson", "changes": [[["tickets", 15, "topic"], "sso"], [["tickets", 16, "topic"], "sso"], [["tickets", 18, "topic"], "sso"]], "key": null},
  {"name": "a cutoff on a Tuesday", "base": "lesson", "changes": [[["cutoff"], "2026-03-24"]], "key": "cutoff"},
  {"name": "a cutoff on the first Monday", "base": "lesson", "changes": [[["cutoff"], "2026-03-02"]], "key": "cutoff"},
  {"name": "a cutoff on the Monday after the tickets", "base": "lesson", "changes": [[["cutoff"], "2026-03-30"]], "key": "cutoff"},
  {"name": "a cutoff without dashes", "base": "lesson", "changes": [[["cutoff"], "20260323"]], "key": "cutoff"},
  {"name": "a cutoff of null", "base": "lesson", "changes": [[["cutoff"], null]], "key": "cutoff"},
  {"name": "a cutoff on the Monday of the third week, with the share of the fourth", "base": "lesson", "changes": [[["cutoff"], "2026-03-16"]], "key": "held back"},
  {"name": "a shuffled order without one id", "base": "lesson", "changes": [[["shuffled"], ["t18", "t20", "t11", "t15", "t06", "t19", "t17", "t12", "t05", "t09", "t07", "t01", "t14", "t02", "t03", "t16", "t13", "t04", "t10"]]], "key": "shuffled"},
  {"name": "a shuffled order with an id given twice", "base": "lesson", "changes": [[["shuffled", 0], "t20"]], "key": "shuffled"},
  {"name": "a shuffled order with an id that no ticket has", "base": "lesson", "changes": [[["shuffled", 0], "t21"]], "key": "shuffled"},
  {"name": "a shuffled order of null", "base": "lesson", "changes": [[["shuffled"], null]], "key": "shuffled"},
  {"name": "a shuffled order of numbers", "base": "lesson", "changes": [[["shuffled"], [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20]]], "key": "shuffled"},
  {"name": "a shuffled order of twenty-one ids", "base": "lesson", "changes": [[["shuffled"], ["t18", "t20", "t11", "t15", "t06", "t19", "t17", "t12", "t05", "t09", "t07", "t01", "t14", "t02", "t03", "t16", "t13", "t04", "t10", "t08", "t01"]]], "key": "shuffled"},
  {"name": "a practice without its share", "base": "lesson", "changes": [[["practice", "share"], "@gone@"]], "key": "practice"},
  {"name": "a practice with a further field", "base": "lesson", "changes": [[["practice", "note"], "export"]], "key": "practice"},
  {"name": "a practice of null", "base": "lesson", "changes": [[["practice"], null]], "key": "practice"},
  {"name": "a practice that is a list", "base": "lesson", "changes": [[["practice"], [0.75, [{"id": "p01", "day": "2026-04-06"}, {"id": "p02", "day": "2026-04-06"}, {"id": "p03", "day": "2026-04-06"}, {"id": "p04", "day": "2026-04-07"}, {"id": "p05", "day": "2026-04-07"}, {"id": "p06", "day": "2026-04-07"}, {"id": "p07", "day": "2026-04-08"}, {"id": "p08", "day": "2026-04-08"}, {"id": "p09", "day": "2026-04-09"}, {"id": "p10", "day": "2026-04-09"}, {"id": "p11", "day": "2026-04-10"}, {"id": "p12", "day": "2026-04-10"}]]]], "key": "practice"},
  {"name": "a practice run of one ticket", "base": "lesson", "changes": [[["practice", "run"], [{"id": "p01", "day": "2026-04-06"}]]], "key": "practice run"},
  {"name": "an empty practice run", "base": "lesson", "changes": [[["practice", "run"], []]], "key": "practice run"},
  {"name": "a practice run that is an object", "base": "lesson", "changes": [[["practice", "run"], {"p01": "2026-04-06"}]], "key": "practice run"},
  {"name": "a practice run that is a text", "base": "lesson", "changes": [[["practice", "run"], "p01 p02"]], "key": "practice run"},
  {"name": "a practice ticket with a topic", "base": "lesson", "changes": [[["practice", "run", 3, "topic"], "login"]], "key": "practice run"},
  {"name": "a practice ticket without its day", "base": "lesson", "changes": [[["practice", "run", 3, "day"], "@gone@"]], "key": "practice run"},
  {"name": "a practice ticket that is a text", "base": "lesson", "changes": [[["practice", "run", 3], "p04"]], "key": "practice run"},
  {"name": "a practice id given twice", "base": "lesson", "changes": [[["practice", "run", 1, "id"], "p01"]], "key": "practice ids"},
  {"name": "a practice id with a dash", "base": "lesson", "changes": [[["practice", "run", 1, "id"], "p-2"]], "key": "practice ids"},
  {"name": "a practice id given as a number", "base": "lesson", "changes": [[["practice", "run", 1, "id"], 2]], "key": "practice ids"},
  {"name": "an empty practice id", "base": "lesson", "changes": [[["practice", "run", 1, "id"], ""]], "key": "practice ids"},
  {"name": "a practice id of one letter", "base": "lesson", "changes": [[["practice", "run", 0, "id"], "a"]], "key": null},
  {"name": "practice ids with capitals, which sort before small letters", "base": "lesson", "changes": [[["practice", "run", 8, "id"], "P09"], [["practice", "run", 9, "id"], "Q10"]], "key": null},
  {"name": "a practice day of 2026-04-31", "base": "lesson", "changes": [[["practice", "run", 3, "day"], "2026-04-31"]], "key": "practice days"},
  {"name": "a practice day given as a number", "base": "lesson", "changes": [[["practice", "run", 3, "day"], 20260407]], "key": "practice days"},
  {"name": "a practice day without its zeros", "base": "lesson", "changes": [[["practice", "run", 3, "day"], "2026-4-7"]], "key": "practice days"},
  {"name": "a practice share of 0", "base": "lesson", "changes": [[["practice", "share"], 0]], "key": "practice share"},
  {"name": "a practice share of 1", "base": "lesson", "changes": [[["practice", "share"], 1]], "key": "practice share"},
  {"name": "a practice share of 0.995", "base": "lesson", "changes": [[["practice", "share"], 0.995]], "key": "practice share"},
  {"name": "a practice share of 0.125, with three decimals", "base": "lesson", "changes": [[["practice", "share"], 0.125]], "key": "practice share"},
  {"name": "a practice share given as text", "base": "lesson", "changes": [[["practice", "share"], "0.75"]], "key": "practice share"},
  {"name": "a practice share of true", "base": "lesson", "changes": [[["practice", "share"], true]], "key": "practice share"},
  {"name": "a practice share of 0.99, which gives evaluation no ticket", "base": "lesson", "changes": [[["practice", "share"], 0.99]], "key": "practice place"},
  {"name": "a practice share of 0.04, which gives training no ticket", "base": "lesson", "changes": [[["practice", "share"], 0.04]], "key": "practice place"},
  {"name": "a practice share of 0.96, whose place is past the last ticket", "base": "lesson", "changes": [[["practice", "share"], 0.96]], "key": "practice place"},
  {"name": "a practice share of 0.5, whose place is the first ticket of a day", "base": "lesson", "changes": [[["practice", "share"], 0.5]], "key": "practice day"},
  {"name": "a practice share of 0.25, whose place is the first ticket of a day", "base": "lesson", "changes": [[["practice", "share"], 0.25]], "key": "practice day"},
  {"name": "a practice share of 0.1, whose day gives training no ticket", "base": "lesson", "changes": [[["practice", "share"], 0.1]], "key": "practice day"},
  {"name": "a practice share of 0.15, whose day gives training no ticket", "base": "lesson", "changes": [[["practice", "share"], 0.15]], "key": "practice day"},
  {"name": "a practice share of 0.3", "base": "lesson", "changes": [[["practice", "share"], 0.3]], "key": null},
  {"name": "a practice share of 0.6", "base": "lesson", "changes": [[["practice", "share"], 0.6]], "key": null},
  {"name": "a practice share of 0.95", "base": "lesson", "changes": [[["practice", "share"], 0.95]], "key": null},
  {"name": "a practice share of 0.01 of a hundred tickets", "base": "lesson", "changes": [[["practice"], {"share": 0.01, "run": [{"id": "q000", "day": "2026-04-06"}, {"id": "q001", "day": "2026-04-06"}, {"id": "q002", "day": "2026-04-06"}, {"id": "q003", "day": "2026-04-07"}, {"id": "q004", "day": "2026-04-07"}, {"id": "q005", "day": "2026-04-07"}, {"id": "q006", "day": "2026-04-07"}, {"id": "q007", "day": "2026-04-07"}, {"id": "q008", "day": "2026-04-07"}, {"id": "q009", "day": "2026-04-07"}, {"id": "q010", "day": "2026-04-07"}, {"id": "q011", "day": "2026-04-07"}, {"id": "q012", "day": "2026-04-07"}, {"id": "q013", "day": "2026-04-07"}, {"id": "q014", "day": "2026-04-07"}, {"id": "q015", "day": "2026-04-07"}, {"id": "q016", "day": "2026-04-07"}, {"id": "q017", "day": "2026-04-07"}, {"id": "q018", "day": "2026-04-07"}, {"id": "q019", "day": "2026-04-07"}, {"id": "q020", "day": "2026-04-07"}, {"id": "q021", "day": "2026-04-07"}, {"id": "q022", "day": "2026-04-07"}, {"id": "q023", "day": "2026-04-07"}, {"id": "q024", "day": "2026-04-07"}, {"id": "q025", "day": "2026-04-07"}, {"id": "q026", "day": "2026-04-07"}, {"id": "q027", "day": "2026-04-07"}, {"id": "q028", "day": "2026-04-07"}, {"id": "q029", "day": "2026-04-07"}, {"id": "q030", "day": "2026-04-07"}, {"id": "q031", "day": "2026-04-07"}, {"id": "q032", "day": "2026-04-07"}, {"id": "q033", "day": "2026-04-07"}, {"id": "q034", "day": "2026-04-07"}, {"id": "q035", "day": "2026-04-07"}, {"id": "q036", "day": "2026-04-07"}, {"id": "q037", "day": "2026-04-07"}, {"id": "q038", "day": "2026-04-07"}, {"id": "q039", "day": "2026-04-07"}, {"id": "q040", "day": "2026-04-07"}, {"id": "q041", "day": "2026-04-07"}, {"id": "q042", "day": "2026-04-07"}, {"id": "q043", "day": "2026-04-07"}, {"id": "q044", "day": "2026-04-07"}, {"id": "q045", "day": "2026-04-07"}, {"id": "q046", "day": "2026-04-07"}, {"id": "q047", "day": "2026-04-07"}, {"id": "q048", "day": "2026-04-07"}, {"id": "q049", "day": "2026-04-07"}, {"id": "q050", "day": "2026-04-07"}, {"id": "q051", "day": "2026-04-07"}, {"id": "q052", "day": "2026-04-07"}, {"id": "q053", "day": "2026-04-07"}, {"id": "q054", "day": "2026-04-07"}, {"id": "q055", "day": "2026-04-07"}, {"id": "q056", "day": "2026-04-07"}, {"id": "q057", "day": "2026-04-07"}, {"id": "q058", "day": "2026-04-07"}, {"id": "q059", "day": "2026-04-07"}, {"id": "q060", "day": "2026-04-07"}, {"id": "q061", "day": "2026-04-07"}, {"id": "q062", "day": "2026-04-07"}, {"id": "q063", "day": "2026-04-07"}, {"id": "q064", "day": "2026-04-07"}, {"id": "q065", "day": "2026-04-07"}, {"id": "q066", "day": "2026-04-07"}, {"id": "q067", "day": "2026-04-07"}, {"id": "q068", "day": "2026-04-07"}, {"id": "q069", "day": "2026-04-07"}, {"id": "q070", "day": "2026-04-07"}, {"id": "q071", "day": "2026-04-07"}, {"id": "q072", "day": "2026-04-07"}, {"id": "q073", "day": "2026-04-07"}, {"id": "q074", "day": "2026-04-07"}, {"id": "q075", "day": "2026-04-07"}, {"id": "q076", "day": "2026-04-07"}, {"id": "q077", "day": "2026-04-07"}, {"id": "q078", "day": "2026-04-07"}, {"id": "q079", "day": "2026-04-07"}, {"id": "q080", "day": "2026-04-07"}, {"id": "q081", "day": "2026-04-07"}, {"id": "q082", "day": "2026-04-07"}, {"id": "q083", "day": "2026-04-07"}, {"id": "q084", "day": "2026-04-07"}, {"id": "q085", "day": "2026-04-07"}, {"id": "q086", "day": "2026-04-07"}, {"id": "q087", "day": "2026-04-07"}, {"id": "q088", "day": "2026-04-07"}, {"id": "q089", "day": "2026-04-07"}, {"id": "q090", "day": "2026-04-07"}, {"id": "q091", "day": "2026-04-07"}, {"id": "q092", "day": "2026-04-07"}, {"id": "q093", "day": "2026-04-07"}, {"id": "q094", "day": "2026-04-07"}, {"id": "q095", "day": "2026-04-07"}, {"id": "q096", "day": "2026-04-07"}, {"id": "q097", "day": "2026-04-07"}, {"id": "q098", "day": "2026-04-07"}, {"id": "q099", "day": "2026-04-07"}]}]], "key": "practice day"},
  {"name": "a practice share of 0.03 of a hundred tickets", "base": "lesson", "changes": [[["practice"], {"share": 0.03, "run": [{"id": "q000", "day": "2026-04-06"}, {"id": "q001", "day": "2026-04-06"}, {"id": "q002", "day": "2026-04-07"}, {"id": "q003", "day": "2026-04-07"}, {"id": "q004", "day": "2026-04-07"}, {"id": "q005", "day": "2026-04-07"}, {"id": "q006", "day": "2026-04-07"}, {"id": "q007", "day": "2026-04-07"}, {"id": "q008", "day": "2026-04-07"}, {"id": "q009", "day": "2026-04-07"}, {"id": "q010", "day": "2026-04-07"}, {"id": "q011", "day": "2026-04-07"}, {"id": "q012", "day": "2026-04-07"}, {"id": "q013", "day": "2026-04-07"}, {"id": "q014", "day": "2026-04-07"}, {"id": "q015", "day": "2026-04-07"}, {"id": "q016", "day": "2026-04-07"}, {"id": "q017", "day": "2026-04-07"}, {"id": "q018", "day": "2026-04-07"}, {"id": "q019", "day": "2026-04-07"}, {"id": "q020", "day": "2026-04-07"}, {"id": "q021", "day": "2026-04-07"}, {"id": "q022", "day": "2026-04-07"}, {"id": "q023", "day": "2026-04-07"}, {"id": "q024", "day": "2026-04-07"}, {"id": "q025", "day": "2026-04-07"}, {"id": "q026", "day": "2026-04-07"}, {"id": "q027", "day": "2026-04-07"}, {"id": "q028", "day": "2026-04-07"}, {"id": "q029", "day": "2026-04-07"}, {"id": "q030", "day": "2026-04-07"}, {"id": "q031", "day": "2026-04-07"}, {"id": "q032", "day": "2026-04-07"}, {"id": "q033", "day": "2026-04-07"}, {"id": "q034", "day": "2026-04-07"}, {"id": "q035", "day": "2026-04-07"}, {"id": "q036", "day": "2026-04-07"}, {"id": "q037", "day": "2026-04-07"}, {"id": "q038", "day": "2026-04-07"}, {"id": "q039", "day": "2026-04-07"}, {"id": "q040", "day": "2026-04-07"}, {"id": "q041", "day": "2026-04-07"}, {"id": "q042", "day": "2026-04-07"}, {"id": "q043", "day": "2026-04-07"}, {"id": "q044", "day": "2026-04-07"}, {"id": "q045", "day": "2026-04-07"}, {"id": "q046", "day": "2026-04-07"}, {"id": "q047", "day": "2026-04-07"}, {"id": "q048", "day": "2026-04-07"}, {"id": "q049", "day": "2026-04-07"}, {"id": "q050", "day": "2026-04-07"}, {"id": "q051", "day": "2026-04-07"}, {"id": "q052", "day": "2026-04-07"}, {"id": "q053", "day": "2026-04-07"}, {"id": "q054", "day": "2026-04-07"}, {"id": "q055", "day": "2026-04-07"}, {"id": "q056", "day": "2026-04-07"}, {"id": "q057", "day": "2026-04-07"}, {"id": "q058", "day": "2026-04-07"}, {"id": "q059", "day": "2026-04-07"}, {"id": "q060", "day": "2026-04-07"}, {"id": "q061", "day": "2026-04-07"}, {"id": "q062", "day": "2026-04-07"}, {"id": "q063", "day": "2026-04-07"}, {"id": "q064", "day": "2026-04-07"}, {"id": "q065", "day": "2026-04-07"}, {"id": "q066", "day": "2026-04-07"}, {"id": "q067", "day": "2026-04-07"}, {"id": "q068", "day": "2026-04-07"}, {"id": "q069", "day": "2026-04-07"}, {"id": "q070", "day": "2026-04-07"}, {"id": "q071", "day": "2026-04-07"}, {"id": "q072", "day": "2026-04-07"}, {"id": "q073", "day": "2026-04-07"}, {"id": "q074", "day": "2026-04-07"}, {"id": "q075", "day": "2026-04-07"}, {"id": "q076", "day": "2026-04-07"}, {"id": "q077", "day": "2026-04-07"}, {"id": "q078", "day": "2026-04-07"}, {"id": "q079", "day": "2026-04-07"}, {"id": "q080", "day": "2026-04-07"}, {"id": "q081", "day": "2026-04-07"}, {"id": "q082", "day": "2026-04-07"}, {"id": "q083", "day": "2026-04-07"}, {"id": "q084", "day": "2026-04-07"}, {"id": "q085", "day": "2026-04-07"}, {"id": "q086", "day": "2026-04-07"}, {"id": "q087", "day": "2026-04-07"}, {"id": "q088", "day": "2026-04-07"}, {"id": "q089", "day": "2026-04-07"}, {"id": "q090", "day": "2026-04-07"}, {"id": "q091", "day": "2026-04-07"}, {"id": "q092", "day": "2026-04-07"}, {"id": "q093", "day": "2026-04-07"}, {"id": "q094", "day": "2026-04-07"}, {"id": "q095", "day": "2026-04-07"}, {"id": "q096", "day": "2026-04-07"}, {"id": "q097", "day": "2026-04-07"}, {"id": "q098", "day": "2026-04-07"}, {"id": "q099", "day": "2026-04-07"}]}]], "key": null},
  {"name": "a practice run of four tickets on two days, the fewest there can be", "base": "lesson", "changes": [[["practice"], {"share": 0.75, "run": [{"id": "a", "day": "2026-04-06"}, {"id": "b", "day": "2026-04-06"}, {"id": "c", "day": "2026-04-07"}, {"id": "d", "day": "2026-04-07"}]}]], "key": null},
  {"name": "a practice run of three tickets, where training gets all the tickets before the place", "base": "lesson", "changes": [[["practice"], {"share": 0.67, "run": [{"id": "a", "day": "2026-04-06"}, {"id": "b", "day": "2026-04-06"}, {"id": "c", "day": "2026-04-07"}]}]], "key": "practice day"},
  {"name": "a practice run of three tickets, where training gets one ticket", "base": "lesson", "changes": [[["practice"], {"share": 0.67, "run": [{"id": "a", "day": "2026-04-06"}, {"id": "b", "day": "2026-04-07"}, {"id": "c", "day": "2026-04-07"}]}]], "key": "practice day"},
  {"name": "a practice run of two tickets of one day", "base": "lesson", "changes": [[["practice"], {"share": 0.5, "run": [{"id": "a", "day": "2026-04-06"}, {"id": "b", "day": "2026-04-06"}]}]], "key": "practice day"},
  {"name": "a practice run newest first", "base": "lesson", "changes": [[["practice", "run"], [{"id": "p12", "day": "2026-04-10"}, {"id": "p11", "day": "2026-04-10"}, {"id": "p10", "day": "2026-04-09"}, {"id": "p09", "day": "2026-04-09"}, {"id": "p08", "day": "2026-04-08"}, {"id": "p07", "day": "2026-04-08"}, {"id": "p06", "day": "2026-04-07"}, {"id": "p05", "day": "2026-04-07"}, {"id": "p04", "day": "2026-04-07"}, {"id": "p03", "day": "2026-04-06"}, {"id": "p02", "day": "2026-04-06"}, {"id": "p01", "day": "2026-04-06"}]]], "key": null},
  {"name": "no new topic: the passkey tickets are about login", "base": "lesson", "changes": [[["tickets", 15, "topic"], "login"], [["tickets", 16, "topic"], "login"], [["tickets", 18, "topic"], "login"]], "key": "new topic"},
  {"name": "two new topics: t18 is about sso", "base": "lesson", "changes": [[["tickets", 17, "topic"], "sso"]], "key": "new topic"},
  {"name": "two new topics: t16 is about sso", "base": "lesson", "changes": [[["tickets", 15, "topic"], "sso"]], "key": "new topic"},
  {"name": "the new topic begins in the third week, after its cutoff", "base": "bank", "changes": [[["tickets", 12, "topic"], "outage"]], "key": "begins"},
  {"name": "the new topic begins on the Friday of the third week", "base": "bank", "changes": [[["tickets", 14, "topic"], "outage"]], "key": "begins"},
  {"name": "the new topic of the bank beginning on the last Monday", "base": "bank", "changes": [[["tickets", 15, "topic"], "outage"]], "key": "graded"},
  {"name": "a new topic of 15 letters that begins in the third week, refused at the begins first", "base": "bank", "changes": [[["tickets", 12, "topic"], "outageofthemobi"], [["tickets", 16, "topic"], "outageofthemobi"], [["tickets", 17, "topic"], "outageofthemobi"], [["tickets", 19, "topic"], "outageofthemobi"]], "key": "begins"},
  {"name": "a new topic of 10 letters, the longest with the cutoff of the fourth week", "base": "lesson", "changes": [[["tickets", 15, "topic"], "passkeyapp"], [["tickets", 16, "topic"], "passkeyapp"], [["tickets", 18, "topic"], "passkeyapp"]], "key": null},
  {"name": "a new topic of 11 letters, whose label would end past the tiles", "base": "lesson", "changes": [[["tickets", 15, "topic"], "passkeyapps"], [["tickets", 16, "topic"], "passkeyapps"], [["tickets", 18, "topic"], "passkeyapps"]], "key": "labels"},
  {"name": "a new topic of 14 letters, the longest with the cutoff of the third week", "base": "bank", "changes": [[["tickets", 16, "topic"], "outageofthemob"], [["tickets", 17, "topic"], "outageofthemob"], [["tickets", 19, "topic"], "outageofthemob"]], "key": null},
  {"name": "a new topic of 15 letters, whose label would end past the tiles", "base": "bank", "changes": [[["tickets", 16, "topic"], "outageofthemobi"], [["tickets", 17, "topic"], "outageofthemobi"], [["tickets", 19, "topic"], "outageofthemobi"]], "key": "labels"},
  {"name": "the last ticket held back", "base": "lesson", "changes": [[["shuffled", 1], "t08"], [["shuffled", 19], "t20"]], "key": "past"},
  {"name": "the tickets in order of time as the shuffled order", "base": "lesson", "changes": [[["shuffled"], ["t01", "t02", "t03", "t04", "t05", "t06", "t07", "t08", "t09", "t10", "t11", "t12", "t13", "t14", "t15", "t16", "t17", "t18", "t19", "t20"]]], "key": "past"},
  {"name": "the shuffled order reversed, so the new topic is all in training", "base": "lesson", "changes": [[["shuffled"], ["t20", "t19", "t18", "t17", "t16", "t15", "t14", "t13", "t12", "t11", "t10", "t09", "t08", "t07", "t06", "t05", "t04", "t03", "t02", "t01"]]], "key": "graded"},
  {"name": "a second passkey ticket held back", "base": "lesson", "changes": [[["shuffled", 6], "t13"], [["shuffled", 16], "t17"]], "key": "graded"},
  {"name": "the first passkey ticket in training", "base": "lesson", "changes": [[["shuffled", 15], "t18"], [["shuffled", 0], "t16"]], "key": "graded"},
  {"name": "only one later passkey ticket", "base": "lesson", "changes": [[["tickets", 16, "topic"], "login"]], "key": "learned"},
  {"name": "one passkey ticket alone", "base": "lesson", "changes": [[["tickets", 16, "topic"], "login"], [["tickets", 18, "topic"], "login"]], "key": "learned"},
  {"name": "a topic held back that training has not seen", "base": "lesson", "changes": [[["tickets", 12, "topic"], "sso"]], "key": "seen"},
  {"name": "the lesson's tickets cut on the Monday of the third week, with half for training", "base": "lesson", "changes": [[["cutoff"], "2026-03-16"], [["share"], 0.5]], "key": "line"},
  {"name": "a line of the totals of 136 characters, the longest there can be", "base": "bank", "changes": [[["tickets", 14, "id"], "c5x"], [["shuffled", 10], "c5x"], [["tickets", 10, "id"], "c1x"], [["shuffled", 12], "c1x"], [["tickets", 12, "id"], "c3x"], [["shuffled", 13], "c3x"], [["tickets", 16, "id"], "d2x"], [["shuffled", 14], "d2x"], [["tickets", 11, "id"], "c2x"], [["shuffled", 16], "c2x"], [["tickets", 18, "id"], "d4x"], [["shuffled", 17], "d4x"], [["tickets", 13, "id"], "c4x"], [["shuffled", 6], "c4x"]], "key": null},
  {"name": "a line of the totals of 137 characters, past the tiles", "base": "bank", "changes": [[["tickets", 14, "id"], "c5x"], [["shuffled", 10], "c5x"], [["tickets", 10, "id"], "c1x"], [["shuffled", 12], "c1x"], [["tickets", 12, "id"], "c3x"], [["shuffled", 13], "c3x"], [["tickets", 16, "id"], "d2x"], [["shuffled", 14], "d2x"], [["tickets", 11, "id"], "c2x"], [["shuffled", 16], "c2x"], [["tickets", 18, "id"], "d4x"], [["shuffled", 17], "d4x"], [["tickets", 13, "id"], "c4x"], [["shuffled", 6], "c4x"], [["tickets", 15, "id"], "d1x"], [["shuffled", 5], "d1x"]], "key": "line"},
  {"name": "the cutoff of the second week, which holds back 15 tickets", "base": null, "input": {"share": 0.25, "seed": 4, "cutoff": "2026-03-09", "tickets": [{"id": "t01", "day": "2026-03-02", "topic": "refund"}, {"id": "t02", "day": "2026-03-03", "topic": "login"}, {"id": "t03", "day": "2026-03-04", "topic": "billing"}, {"id": "t04", "day": "2026-03-05", "topic": "refund"}, {"id": "t05", "day": "2026-03-06", "topic": "billing"}, {"id": "t06", "day": "2026-03-09", "topic": "login"}, {"id": "t07", "day": "2026-03-10", "topic": "refund"}, {"id": "t08", "day": "2026-03-11", "topic": "billing"}, {"id": "t09", "day": "2026-03-12", "topic": "login"}, {"id": "t10", "day": "2026-03-13", "topic": "refund"}, {"id": "t11", "day": "2026-03-16", "topic": "billing"}, {"id": "t12", "day": "2026-03-17", "topic": "billing"}, {"id": "t13", "day": "2026-03-18", "topic": "login"}, {"id": "t14", "day": "2026-03-19", "topic": "refund"}, {"id": "t15", "day": "2026-03-20", "topic": "login"}, {"id": "t16", "day": "2026-03-23", "topic": "passkey"}, {"id": "t17", "day": "2026-03-24", "topic": "passkey"}, {"id": "t18", "day": "2026-03-25", "topic": "login"}, {"id": "t19", "day": "2026-03-26", "topic": "passkey"}, {"id": "t20", "day": "2026-03-27", "topic": "refund"}], "shuffled": ["t20", "t17", "t19", "t02", "t03", "t18", "t11", "t15", "t06", "t12", "t05", "t09", "t07", "t01", "t14", "t16", "t13", "t04", "t10", "t08"], "practice": {"share": 0.75, "run": [{"id": "p01", "day": "2026-04-06"}, {"id": "p02", "day": "2026-04-06"}, {"id": "p03", "day": "2026-04-06"}, {"id": "p04", "day": "2026-04-07"}, {"id": "p05", "day": "2026-04-07"}, {"id": "p06", "day": "2026-04-07"}, {"id": "p07", "day": "2026-04-08"}, {"id": "p08", "day": "2026-04-08"}, {"id": "p09", "day": "2026-04-09"}, {"id": "p10", "day": "2026-04-09"}, {"id": "p11", "day": "2026-04-10"}, {"id": "p12", "day": "2026-04-10"}]}}, "key": "line"},
  {"name": "a further field and a share of 2, refused at the fields first", "base": "lesson", "changes": [[["note"], "router v2"], [["share"], 2]], "key": "fields"},
  {"name": "a share of 2 and a seed of -1, refused at the share first", "base": "lesson", "changes": [[["share"], 2], [["seed"], -1]], "key": "share"},
  {"name": "a seed of -1 and nineteen tickets, refused at the seed first", "base": "lesson", "changes": [[["seed"], -1], [["tickets"], [{"id": "t01", "day": "2026-03-02", "topic": "refund"}, {"id": "t02", "day": "2026-03-03", "topic": "login"}, {"id": "t03", "day": "2026-03-04", "topic": "billing"}, {"id": "t04", "day": "2026-03-05", "topic": "refund"}, {"id": "t05", "day": "2026-03-06", "topic": "export"}, {"id": "t06", "day": "2026-03-09", "topic": "login"}, {"id": "t07", "day": "2026-03-10", "topic": "refund"}, {"id": "t08", "day": "2026-03-11", "topic": "billing"}, {"id": "t09", "day": "2026-03-12", "topic": "login"}, {"id": "t10", "day": "2026-03-13", "topic": "refund"}, {"id": "t11", "day": "2026-03-16", "topic": "export"}, {"id": "t12", "day": "2026-03-17", "topic": "billing"}, {"id": "t13", "day": "2026-03-18", "topic": "login"}, {"id": "t14", "day": "2026-03-19", "topic": "refund"}, {"id": "t15", "day": "2026-03-20", "topic": "login"}, {"id": "t16", "day": "2026-03-23", "topic": "passkey"}, {"id": "t17", "day": "2026-03-24", "topic": "passkey"}, {"id": "t18", "day": "2026-03-25", "topic": "login"}, {"id": "t19", "day": "2026-03-26", "topic": "passkey"}]]], "key": "seed"},
  {"name": "nineteen tickets, one of them null, refused at their count first", "base": "lesson", "changes": [[["tickets"], [{"id": "t01", "day": "2026-03-02", "topic": "refund"}, {"id": "t02", "day": "2026-03-03", "topic": "login"}, {"id": "t03", "day": "2026-03-04", "topic": "billing"}, {"id": "t04", "day": "2026-03-05", "topic": "refund"}, {"id": "t05", "day": "2026-03-06", "topic": "export"}, {"id": "t06", "day": "2026-03-09", "topic": "login"}, {"id": "t07", "day": "2026-03-10", "topic": "refund"}, {"id": "t08", "day": "2026-03-11", "topic": "billing"}, {"id": "t09", "day": "2026-03-12", "topic": "login"}, {"id": "t10", "day": "2026-03-13", "topic": "refund"}, {"id": "t11", "day": "2026-03-16", "topic": "export"}, {"id": "t12", "day": "2026-03-17", "topic": "billing"}, {"id": "t13", "day": "2026-03-18", "topic": "login"}, {"id": "t14", "day": "2026-03-19", "topic": "refund"}, {"id": "t15", "day": "2026-03-20", "topic": "login"}, {"id": "t16", "day": "2026-03-23", "topic": "passkey"}, {"id": "t17", "day": "2026-03-24", "topic": "passkey"}, {"id": "t18", "day": "2026-03-25", "topic": "login"}, null]]], "key": "tickets"},
  {"name": "a ticket without its topic and an id of one letter, refused at the ticket first", "base": "lesson", "changes": [[["tickets", 7, "topic"], "@gone@"], [["tickets", 0, "id"], "t"]], "key": "ticket"},
  {"name": "an id of one letter and an id given twice, refused at the id first", "base": "lesson", "changes": [[["tickets", 0, "id"], "t"], [["tickets", 2, "id"], "t02"]], "key": "id"},
  {"name": "an id given twice and a day of 2026-02-30, refused at the ids first", "base": "lesson", "changes": [[["tickets", 1, "id"], "t01"], [["tickets", 3, "day"], "2026-02-30"]], "key": "ids"},
  {"name": "a day of 2026-02-30 and a ticket on a Saturday, refused at the day first", "base": "lesson", "changes": [[["tickets", 3, "day"], "2026-02-30"], [["tickets", 4, "day"], "2026-03-07"]], "key": "day"},
  {"name": "a ticket on a Saturday and a topic of one letter, refused at the days first", "base": "lesson", "changes": [[["tickets", 4, "day"], "2026-03-07"], [["tickets", 2, "topic"], "b"]], "key": "days"},
  {"name": "a topic of one letter and a cutoff on a Tuesday, refused at the topic first", "base": "lesson", "changes": [[["tickets", 2, "topic"], "b"], [["cutoff"], "2026-03-24"]], "key": "topic"},
  {"name": "a cutoff on a Tuesday and an order without one id, refused at the cutoff first", "base": "lesson", "changes": [[["cutoff"], "2026-03-24"], [["shuffled"], ["t18", "t20", "t11", "t15", "t06", "t19", "t17", "t12", "t05", "t09", "t07", "t01", "t14", "t02", "t03", "t16", "t13", "t04", "t10"]]], "key": "cutoff"},
  {"name": "an order without one id and a share of 0.5, refused at the shuffle first", "base": "lesson", "changes": [[["shuffled"], ["t18", "t20", "t11", "t15", "t06", "t19", "t17", "t12", "t05", "t09", "t07", "t01", "t14", "t02", "t03", "t16", "t13", "t04", "t10"]], [["share"], 0.5]], "key": "shuffled"},
  {"name": "a share of 0.5 and a practice without its share, refused at the cut first", "base": "lesson", "changes": [[["share"], 0.5], [["practice", "share"], "@gone@"]], "key": "held back"},
  {"name": "a practice without its share and its run empty, refused at the practice first", "base": "lesson", "changes": [[["practice", "share"], "@gone@"], [["practice", "run"], []]], "key": "practice"},
  {"name": "an empty practice run and a practice share of 0, refused at the run first", "base": "lesson", "changes": [[["practice", "run"], []], [["practice", "share"], 0]], "key": "practice run"},
  {"name": "a practice id given twice and a practice day of 2026-04-31, refused at the ids first", "base": "lesson", "changes": [[["practice", "run", 1, "id"], "p01"], [["practice", "run", 3, "day"], "2026-04-31"]], "key": "practice ids"},
  {"name": "a practice day of 2026-04-31 and a practice share of 0, refused at the days first", "base": "lesson", "changes": [[["practice", "run", 3, "day"], "2026-04-31"], [["practice", "share"], 0]], "key": "practice days"},
  {"name": "a practice share of 0.005, with three decimals, that would also give training no ticket, refused at the share first", "base": "lesson", "changes": [[["practice", "share"], 0.005]], "key": "practice share"},
  {"name": "a practice share of 0.99 and no new topic, refused at the place first", "base": "lesson", "changes": [[["practice", "share"], 0.99], [["tickets", 15, "topic"], "login"], [["tickets", 16, "topic"], "login"], [["tickets", 18, "topic"], "login"]], "key": "practice place"},
  {"name": "a practice share of 0.5 and no new topic, refused at the practice day first", "base": "lesson", "changes": [[["practice", "share"], 0.5], [["tickets", 15, "topic"], "login"], [["tickets", 16, "topic"], "login"], [["tickets", 18, "topic"], "login"]], "key": "practice day"},
  {"name": "two new topics and the last ticket held back, refused at the new topic first", "base": "lesson", "changes": [[["tickets", 17, "topic"], "sso"], [["shuffled", 1], "t08"], [["shuffled", 19], "t20"]], "key": "new topic"},
  {"name": "a new topic of 11 letters and the last ticket held back, refused at the labels first", "base": "lesson", "changes": [[["tickets", 15, "topic"], "passkeyapps"], [["tickets", 16, "topic"], "passkeyapps"], [["tickets", 18, "topic"], "passkeyapps"], [["shuffled", 1], "t08"], [["shuffled", 19], "t20"]], "key": "labels"},
  {"name": "the last ticket held back and a second passkey ticket too, refused at the past first", "base": "lesson", "changes": [[["shuffled", 1], "t08"], [["shuffled", 19], "t20"], [["shuffled", 6], "t13"], [["shuffled", 16], "t17"]], "key": "past"},
  {"name": "a second passkey ticket held back and a topic held back that training has not seen, refused at the graded first", "base": "lesson", "changes": [[["shuffled", 6], "t13"], [["shuffled", 16], "t17"], [["tickets", 3, "topic"], "sso"]], "key": "graded"},
  {"name": "one later passkey ticket and a topic held back that training has not seen, refused at the learned first", "base": "lesson", "changes": [[["tickets", 16, "topic"], "login"], [["tickets", 12, "topic"], "sso"]], "key": "learned"},
  {"name": "a topic held back that training has not seen and a long line, refused at the seen first", "base": "bank", "changes": [[["tickets", 14, "id"], "c5x"], [["shuffled", 10], "c5x"], [["tickets", 10, "id"], "c1x"], [["shuffled", 12], "c1x"], [["tickets", 12, "id"], "c3x"], [["shuffled", 13], "c3x"], [["tickets", 16, "id"], "d2x"], [["shuffled", 14], "d2x"], [["tickets", 11, "id"], "c2x"], [["shuffled", 16], "c2x"], [["tickets", 18, "id"], "d4x"], [["shuffled", 17], "d4x"], [["tickets", 13, "id"], "c4x"], [["shuffled", 6], "c4x"], [["tickets", 15, "id"], "d1x"], [["shuffled", 5], "d1x"], [["tickets", 4, "topic"], "fees"]], "key": "seen"},
  {"name": "the bank with the cutoff of the fourth week", "base": "bank", "changes": [[["cutoff"], "2026-05-25"]], "key": "held back"},
  {"name": "the bank with the cutoff and the share of the fourth week", "base": "bank", "changes": [[["cutoff"], "2026-05-25"], [["share"], 0.75]], "key": "graded"},
  {"name": "the platform with a practice share of 0.75", "base": "platform", "changes": [[["practice", "share"], 0.75]], "key": null},
  {"name": "the platform with its fourth webhook ticket about api", "base": "platform", "changes": [[["tickets", 19, "topic"], "api"]], "key": null},
];
const BASES = { lesson: data, bank: ALTERNATES[0], platform: ALTERNATES[1] };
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
  "an input with a further field": "the input holds exactly share, seed, cutoff, tickets, shuffled and practice",
  "an input without its practice": "the input holds exactly share, seed, cutoff, tickets, shuffled and practice",
  "an input without its shuffled order": "the input holds exactly share, seed, cutoff, tickets, shuffled and practice",
  "an input whose tickets are named rows": "the input holds exactly share, seed, cutoff, tickets, shuffled and practice",
  "a list for an input": "the input holds exactly share, seed, cutoff, tickets, shuffled and practice",
  "null for an input": "the input holds exactly share, seed, cutoff, tickets, shuffled and practice",
  "a text for an input": "the input holds exactly share, seed, cutoff, tickets, shuffled and practice",
  "an empty object for an input": "the input holds exactly share, seed, cutoff, tickets, shuffled and practice",
  "a share of 1.5": "the share is 1.5: a number from 0 to 1, the part of the tickets that the shuffle gives to training",
  "a share of -0.25": "the share is -0.25: a number from 0 to 1, the part of the tickets that the shuffle gives to training",
  "a share given as text": "the share is \"0.75\": a number from 0 to 1, the part of the tickets that the shuffle gives to training",
  "a share of null": "the share is null: a number from 0 to 1, the part of the tickets that the shuffle gives to training",
  "a share of true, which Python counts as 1": "the share is true: a number from 0 to 1, the part of the tickets that the shuffle gives to training",
  "a share of 0.7, which cuts the shuffle after 14": "a share of 0.7 cuts the shuffle after 14 tickets, and the cutoff comes after 15: the same, as both splits hold back as many tickets, as the totals say",
  "a share of 0.725, whose cut of 14.5 rounds to the even 14": "a share of 0.725 cuts the shuffle after 14 tickets, and the cutoff comes after 15: the same, as both splits hold back as many tickets, as the totals say",
  "a share of 0.775, whose cut of 15.5 rounds to the even 16": "a share of 0.775 cuts the shuffle after 16 tickets, and the cutoff comes after 15: the same, as both splits hold back as many tickets, as the totals say",
  "a share of 1, every ticket for training": "a share of 1 cuts the shuffle after 20 tickets, and the cutoff comes after 15: the same, as both splits hold back as many tickets, as the totals say",
  "a share of 0, no ticket for training": "a share of 0 cuts the shuffle after 0 tickets, and the cutoff comes after 15: the same, as both splits hold back as many tickets, as the totals say",
  "a share of 0.5 with the cutoff of the fourth week": "a share of 0.5 cuts the shuffle after 10 tickets, and the cutoff comes after 15: the same, as both splits hold back as many tickets, as the totals say",
  "a seed of -1": "the seed is -1: a whole number from 0 to 9007199254740991, as Python's shuffle takes a whole number and JavaScript holds every whole number up to that one exactly, so the trace records the seed that the shuffle was given",
  "a seed of 4.5": "the seed is 4.5: a whole number from 0 to 9007199254740991, as Python's shuffle takes a whole number and JavaScript holds every whole number up to that one exactly, so the trace records the seed that the shuffle was given",
  "a seed given as text": "the seed is \"4\": a whole number from 0 to 9007199254740991, as Python's shuffle takes a whole number and JavaScript holds every whole number up to that one exactly, so the trace records the seed that the shuffle was given",
  "a seed of true": "the seed is true: a whole number from 0 to 9007199254740991, as Python's shuffle takes a whole number and JavaScript holds every whole number up to that one exactly, so the trace records the seed that the shuffle was given",
  "a seed of null": "the seed is null: a whole number from 0 to 9007199254740991, as Python's shuffle takes a whole number and JavaScript holds every whole number up to that one exactly, so the trace records the seed that the shuffle was given",
  "a seed of 9007199254740992, past what JavaScript holds exactly": "the seed is 9007199254740992: a whole number from 0 to 9007199254740991, as Python's shuffle takes a whole number and JavaScript holds every whole number up to that one exactly, so the trace records the seed that the shuffle was given",
  "nineteen tickets": "there are 19 tickets: a list of 20, one on every weekday of four weeks, as the first step says, and the rows have room for 20 tiles in four weeks of five: the twentieth ends at 889 px, and a twenty-first would start at 906, past the canvas at 900",
  "twenty-one tickets": "there are 21 tickets: a list of 20, one on every weekday of four weeks, as the first step says, and the rows have room for 20 tiles in four weeks of five: the twentieth ends at 889 px, and a twenty-first would start at 906, past the canvas at 900",
  "no tickets": "there are 0 tickets: a list of 20, one on every weekday of four weeks, as the first step says, and the rows have room for 20 tiles in four weeks of five: the twentieth ends at 889 px, and a twenty-first would start at 906, past the canvas at 900",
  "one ticket": "there is 1 ticket: a list of 20, one on every weekday of four weeks, as the first step says, and the rows have room for 20 tiles in four weeks of five: the twentieth ends at 889 px, and a twenty-first would start at 906, past the canvas at 900",
  "tickets as an object": "the tickets are {\"t01\":\"refund\"}: a list of 20, one on every weekday of four weeks, as the first step says, and the rows have room for 20 tiles in four weeks of five: the twentieth ends at 889 px, and a twenty-first would start at 906, past the canvas at 900",
  "tickets as null": "the tickets are null: a list of 20, one on every weekday of four weeks, as the first step says, and the rows have room for 20 tiles in four weeks of five: the twentieth ends at 889 px, and a twenty-first would start at 906, past the canvas at 900",
  "tickets as a text of twenty characters": "the tickets are \"t01 t02 t03 t04 t05 \": a list of 20, one on every weekday of four weeks, as the first step says, and the rows have room for 20 tiles in four weeks of five: the twentieth ends at 889 px, and a twenty-first would start at 906, past the canvas at 900",
  "tickets as an object with a length of 20": "the tickets are {\"length\":20}: a list of 20, one on every weekday of four weeks, as the first step says, and the rows have room for 20 tiles in four weeks of five: the twentieth ends at 889 px, and a twenty-first would start at 906, past the canvas at 900",
  "a ticket without its topic": "ticket 8 is {\"id\":\"t08\",\"day\":\"2026-03-11\"}: exactly an id, a day and a topic",
  "a ticket with a further field": "ticket 8 is {\"id\":\"t08\",\"day\":\"2026-03-11\",\"topic\":\"billing\",\"queue\":\"tier 2\"}: exactly an id, a day and a topic",
  "a ticket that is a list": "ticket 8 is [\"t08\",\"2026-03-11\",\"billing\"]: exactly an id, a day and a topic",
  "a ticket that is null": "ticket 20 is null: exactly an id, a day and a topic",
  "an id of one letter": "the id of ticket 1 is \"t\": 2 or 3 letters and digits that begin with a letter and hold a digit, so that it reads as an id, and it is written on its tile, 32 px wide, 4 px clear of each side: 3 characters take 18.9 px at 0.6 em of 10.5 px, and 4 would take 25.2",
  "an id of four characters": "the id of ticket 1 is \"t001\": 2 or 3 letters and digits that begin with a letter and hold a digit, so that it reads as an id, and it is written on its tile, 32 px wide, 4 px clear of each side: 3 characters take 18.9 px at 0.6 em of 10.5 px, and 4 would take 25.2",
  "an id that begins with a digit": "the id of ticket 1 is \"1t1\": 2 or 3 letters and digits that begin with a letter and hold a digit, so that it reads as an id, and it is written on its tile, 32 px wide, 4 px clear of each side: 3 characters take 18.9 px at 0.6 em of 10.5 px, and 4 would take 25.2",
  "an id without a digit": "the id of ticket 1 is \"tab\": 2 or 3 letters and digits that begin with a letter and hold a digit, so that it reads as an id, and it is written on its tile, 32 px wide, 4 px clear of each side: 3 characters take 18.9 px at 0.6 em of 10.5 px, and 4 would take 25.2",
  "an id with a dash": "the id of ticket 1 is \"t-1\": 2 or 3 letters and digits that begin with a letter and hold a digit, so that it reads as an id, and it is written on its tile, 32 px wide, 4 px clear of each side: 3 characters take 18.9 px at 0.6 em of 10.5 px, and 4 would take 25.2",
  "an id given as a number": "the id of ticket 1 is 1: 2 or 3 letters and digits that begin with a letter and hold a digit, so that it reads as an id, and it is written on its tile, 32 px wide, 4 px clear of each side: 3 characters take 18.9 px at 0.6 em of 10.5 px, and 4 would take 25.2",
  "an id given as a list": "the id of ticket 1 is [\"t01\"]: 2 or 3 letters and digits that begin with a letter and hold a digit, so that it reads as an id, and it is written on its tile, 32 px wide, 4 px clear of each side: 3 characters take 18.9 px at 0.6 em of 10.5 px, and 4 would take 25.2",
  "an id with an Arabic-Indic digit": "the id of ticket 1 is \"t٣\": 2 or 3 letters and digits that begin with a letter and hold a digit, so that it reads as an id, and it is written on its tile, 32 px wide, 4 px clear of each side: 3 characters take 18.9 px at 0.6 em of 10.5 px, and 4 would take 25.2",
  "an id given twice": "the id t01 is given twice: once each, as the figure finds every ticket by its id",
  "two ids given twice, the later of them first": "the id t03 is given twice: once each, as the figure finds every ticket by its id",
  "a day of 2026-02-30": "the day of ticket 4 is \"2026-02-30\": a date written as year, month and day with dashes, as the figure reads every day as one number that rises with time",
  "a day of 2100-02-29, which is no leap day": "the day of ticket 4 is \"2100-02-29\": a date written as year, month and day with dashes, as the figure reads every day as one number that rises with time",
  "a day without its zeros": "the day of ticket 1 is \"2026-3-2\": a date written as year, month and day with dashes, as the figure reads every day as one number that rises with time",
  "a day without dashes, which Python's date would read": "the day of ticket 1 is \"20260302\": a date written as year, month and day with dashes, as the figure reads every day as one number that rises with time",
  "a day of the year 0": "the day of ticket 1 is \"0000-03-02\": a date written as year, month and day with dashes, as the figure reads every day as one number that rises with time",
  "a day with an Arabic-Indic digit": "the day of ticket 1 is \"2026-03-0٢\": a date written as year, month and day with dashes, as the figure reads every day as one number that rises with time",
  "a day given as a number": "the day of ticket 1 is 20260302: a date written as year, month and day with dashes, as the figure reads every day as one number that rises with time",
  "a day given as a list": "the day of ticket 1 is [\"2026-03-02\"]: a date written as year, month and day with dashes, as the figure reads every day as one number that rises with time",
  "a day of 2026-13-02": "the day of ticket 1 is \"2026-13-02\": a date written as year, month and day with dashes, as the figure reads every day as one number that rises with time",
  "a day of 2026-00-02": "the day of ticket 1 is \"2026-00-02\": a date written as year, month and day with dashes, as the figure reads every day as one number that rises with time",
  "a day of 2026-03-00": "the day of ticket 1 is \"2026-03-00\": a date written as year, month and day with dashes, as the figure reads every day as one number that rises with time",
  "a day with a time": "the day of ticket 1 is \"2026-03-02T09:00\": a date written as year, month and day with dashes, as the figure reads every day as one number that rises with time",
  "tickets from a Tuesday": "the days are 2026-03-03 2026-03-04 2026-03-05 2026-03-06 2026-03-07 2026-03-10 2026-03-11 2026-03-12 2026-03-13 2026-03-14 2026-03-17 2026-03-18 2026-03-19 2026-03-20 2026-03-21 2026-03-24 2026-03-25 2026-03-26 2026-03-27 2026-03-28, from a Tuesday: one on every weekday of four weeks from a Monday, in order of time, as the first step says and the rows set them out a week to a group",
  "tickets from a Tuesday of 1965": "the days are 1965-03-02 1965-03-03 1965-03-04 1965-03-05 1965-03-06 1965-03-09 1965-03-10 1965-03-11 1965-03-12 1965-03-13 1965-03-16 1965-03-17 1965-03-18 1965-03-19 1965-03-20 1965-03-23 1965-03-24 1965-03-25 1965-03-26 1965-03-27, from a Tuesday: one on every weekday of four weeks from a Monday, in order of time, as the first step says and the rows set them out a week to a group",
  "a ticket on a Saturday": "the days are 2026-03-02 2026-03-03 2026-03-04 2026-03-05 2026-03-07 2026-03-09 2026-03-10 2026-03-11 2026-03-12 2026-03-13 2026-03-16 2026-03-17 2026-03-18 2026-03-19 2026-03-20 2026-03-23 2026-03-24 2026-03-25 2026-03-26 2026-03-27, from a Monday: one on every weekday of four weeks from a Monday, in order of time, as the first step says and the rows set them out a week to a group",
  "two tickets of one day": "the days are 2026-03-02 2026-03-02 2026-03-04 2026-03-05 2026-03-06 2026-03-09 2026-03-10 2026-03-11 2026-03-12 2026-03-13 2026-03-16 2026-03-17 2026-03-18 2026-03-19 2026-03-20 2026-03-23 2026-03-24 2026-03-25 2026-03-26 2026-03-27, from a Monday: one on every weekday of four weeks from a Monday, in order of time, as the first step says and the rows set them out a week to a group",
  "two tickets out of order": "the days are 2026-03-03 2026-03-02 2026-03-04 2026-03-05 2026-03-06 2026-03-09 2026-03-10 2026-03-11 2026-03-12 2026-03-13 2026-03-16 2026-03-17 2026-03-18 2026-03-19 2026-03-20 2026-03-23 2026-03-24 2026-03-25 2026-03-26 2026-03-27, from a Tuesday: one on every weekday of four weeks from a Monday, in order of time, as the first step says and the rows set them out a week to a group",
  "a week left out": "the days are 2026-03-02 2026-03-03 2026-03-04 2026-03-05 2026-03-06 2026-03-09 2026-03-10 2026-03-11 2026-03-12 2026-03-13 2026-03-16 2026-03-17 2026-03-18 2026-03-19 2026-03-20 2026-03-30 2026-03-31 2026-04-01 2026-04-02 2026-04-03, from a Monday: one on every weekday of four weeks from a Monday, in order of time, as the first step says and the rows set them out a week to a group",
  "a topic of one letter": "the topic of ticket 3 is \"b\": a word of 2 or more lowercase letters, as the captions name the new topic",
  "a topic with a capital": "the topic of ticket 3 is \"Billing\": a word of 2 or more lowercase letters, as the captions name the new topic",
  "a topic of two words": "the topic of ticket 3 is \"bill pay\": a word of 2 or more lowercase letters, as the captions name the new topic",
  "a topic with a dash": "the topic of ticket 3 is \"bill-pay\": a word of 2 or more lowercase letters, as the captions name the new topic",
  "a topic given as a number": "the topic of ticket 3 is 3: a word of 2 or more lowercase letters, as the captions name the new topic",
  "a topic given as a list": "the topic of ticket 3 is [\"billing\"]: a word of 2 or more lowercase letters, as the captions name the new topic",
  "an empty topic": "the topic of ticket 3 is \"\": a word of 2 or more lowercase letters, as the captions name the new topic",
  "a topic with a letter that is not ASCII": "the topic of ticket 3 is \"pässkey\": a word of 2 or more lowercase letters, as the captions name the new topic",
  "a cutoff on a Tuesday": "the cutoff is \"2026-03-24\": the day of the first ticket of the second, third or fourth week, 2026-03-09, 2026-03-16, 2026-03-23, as the line of the cutoff stands in the gap between two weeks and each side has a week at least",
  "a cutoff on the first Monday": "the cutoff is \"2026-03-02\": the day of the first ticket of the second, third or fourth week, 2026-03-09, 2026-03-16, 2026-03-23, as the line of the cutoff stands in the gap between two weeks and each side has a week at least",
  "a cutoff on the Monday after the tickets": "the cutoff is \"2026-03-30\": the day of the first ticket of the second, third or fourth week, 2026-03-09, 2026-03-16, 2026-03-23, as the line of the cutoff stands in the gap between two weeks and each side has a week at least",
  "a cutoff without dashes": "the cutoff is \"20260323\": the day of the first ticket of the second, third or fourth week, 2026-03-09, 2026-03-16, 2026-03-23, as the line of the cutoff stands in the gap between two weeks and each side has a week at least",
  "a cutoff of null": "the cutoff is null: the day of the first ticket of the second, third or fourth week, 2026-03-09, 2026-03-16, 2026-03-23, as the line of the cutoff stands in the gap between two weeks and each side has a week at least",
  "a cutoff on the Monday of the third week, with the share of the fourth": "a share of 0.75 cuts the shuffle after 15 tickets, and the cutoff comes after 10: the same, as both splits hold back as many tickets, as the totals say",
  "a shuffled order without one id": "the shuffled order is [\"t18\",\"t20\",\"t11\",\"t15\",\"t06\",\"t19\",\"t17\",\"t12\",\"t05\",\"t09\",\"t07\",\"t01\",\"t14\",\"t02\",\"t03\",\"t16\",\"t13\",\"t04\",\"t10\"]: the ids of the 20 tickets, each once, in the order the shuffle of the seed gives, which the input carries as a browser cannot make Python's shuffle",
  "a shuffled order with an id given twice": "the shuffled order is [\"t20\",\"t20\",\"t11\",\"t15\",\"t06\",\"t19\",\"t17\",\"t12\",\"t05\",\"t09\",\"t07\",\"t01\",\"t14\",\"t02\",\"t03\",\"t16\",\"t13\",\"t04\",\"t10\",\"t08\"]: the ids of the 20 tickets, each once, in the order the shuffle of the seed gives, which the input carries as a browser cannot make Python's shuffle",
  "a shuffled order with an id that no ticket has": "the shuffled order is [\"t21\",\"t20\",\"t11\",\"t15\",\"t06\",\"t19\",\"t17\",\"t12\",\"t05\",\"t09\",\"t07\",\"t01\",\"t14\",\"t02\",\"t03\",\"t16\",\"t13\",\"t04\",\"t10\",\"t08\"]: the ids of the 20 tickets, each once, in the order the shuffle of the seed gives, which the input carries as a browser cannot make Python's shuffle",
  "a shuffled order of null": "the shuffled order is null: the ids of the 20 tickets, each once, in the order the shuffle of the seed gives, which the input carries as a browser cannot make Python's shuffle",
  "a shuffled order of numbers": "the shuffled order is [1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20]: the ids of the 20 tickets, each once, in the order the shuffle of the seed gives, which the input carries as a browser cannot make Python's shuffle",
  "a shuffled order of twenty-one ids": "the shuffled order is [\"t18\",\"t20\",\"t11\",\"t15\",\"t06\",\"t19\",\"t17\",\"t12\",\"t05\",\"t09\",\"t07\",\"t01\",\"t14\",\"t02\",\"t03\",\"t16\",\"t13\",\"t04\",\"t10\",\"t08\",\"t01\"]: the ids of the 20 tickets, each once, in the order the shuffle of the seed gives, which the input carries as a browser cannot make Python's shuffle",
  "a practice without its share": "the practice is {\"run\":[{\"id\":\"p01\",\"day\":\"2026-04-06\"},{\"id\":\"p02\",\"day\":\"2026-04-06\"},{\"id\":\"p03\",\"day\":\"2026-04-06\"},{\"id\":\"p04\",\"day\":\"2026-04-07\"},{\"id\":\"p05\",\"day\":\"2026-04-07\"},{\"id\":\"p06\",\"day\":\"2026-04-07\"},{\"id\":\"p07\",\"day\":\"2026-04-08\"},{\"id\":\"p08\",\"day\":\"2026-04-08\"},{\"id\":\"p09\",\"day\":\"2026-04-09\"},{\"id\":\"p10\",\"day\":\"2026-04-09\"},{\"id\":\"p11\",\"day\":\"2026-04-10\"},{\"id\":\"p12\",\"day\":\"2026-04-10\"}]}: exactly a share and a run",
  "a practice with a further field": "the practice is {\"share\":0.75,\"run\":[{\"id\":\"p01\",\"day\":\"2026-04-06\"},{\"id\":\"p02\",\"day\":\"2026-04-06\"},{\"id\":\"p03\",\"day\":\"2026-04-06\"},{\"id\":\"p04\",\"day\":\"2026-04-07\"},{\"id\":\"p05\",\"day\":\"2026-04-07\"},{\"id\":\"p06\",\"day\":\"2026-04-07\"},{\"id\":\"p07\",\"day\":\"2026-04-08\"},{\"id\":\"p08\",\"day\":\"2026-04-08\"},{\"id\":\"p09\",\"day\":\"2026-04-09\"},{\"id\":\"p10\",\"day\":\"2026-04-09\"},{\"id\":\"p11\",\"day\":\"2026-04-10\"},{\"id\":\"p12\",\"day\":\"2026-04-10\"}],\"note\":\"export\"}: exactly a share and a run",
  "a practice of null": "the practice is null: exactly a share and a run",
  "a practice that is a list": "the practice is [0.75,[{\"id\":\"p01\",\"day\":\"2026-04-06\"},{\"id\":\"p02\",\"day\":\"2026-04-06\"},{\"id\":\"p03\",\"day\":\"2026-04-06\"},{\"id\":\"p04\",\"day\":\"2026-04-07\"},{\"id\":\"p05\",\"day\":\"2026-04-07\"},{\"id\":\"p06\",\"day\":\"2026-04-07\"},{\"id\":\"p07\",\"day\":\"2026-04-08\"},{\"id\":\"p08\",\"day\":\"2026-04-08\"},{\"id\":\"p09\",\"day\":\"2026-04-09\"},{\"id\":\"p10\",\"day\":\"2026-04-09\"},{\"id\":\"p11\",\"day\":\"2026-04-10\"},{\"id\":\"p12\",\"day\":\"2026-04-10\"}]]: exactly a share and a run",
  "a practice run of one ticket": "the run of the practice is [{\"id\":\"p01\",\"day\":\"2026-04-06\"}]: a list of 2 or more tickets, each exactly an id and a day",
  "an empty practice run": "the run of the practice is []: a list of 2 or more tickets, each exactly an id and a day",
  "a practice run that is an object": "the run of the practice is {\"p01\":\"2026-04-06\"}: a list of 2 or more tickets, each exactly an id and a day",
  "a practice run that is a text": "the run of the practice is \"p01 p02\": a list of 2 or more tickets, each exactly an id and a day",
  "a practice ticket with a topic": "the run of the practice is [{\"id\":\"p01\",\"day\":\"2026-04-06\"},{\"id\":\"p02\",\"day\":\"2026-04-06\"},{\"id\":\"p03\",\"day\":\"2026-04-06\"},{\"id\":\"p04\",\"day\":\"2026-04-07\",\"topic\":\"login\"},{\"id\":\"p05\",\"day\":\"2026-04-07\"},{\"id\":\"p06\",\"day\":\"2026-04-07\"},{\"id\":\"p07\",\"day\":\"2026-04-08\"},{\"id\":\"p08\",\"day\":\"2026-04-08\"},{\"id\":\"p09\",\"day\":\"2026-04-09\"},{\"id\":\"p10\",\"day\":\"2026-04-09\"},{\"id\":\"p11\",\"day\":\"2026-04-10\"},{\"id\":\"p12\",\"day\":\"2026-04-10\"}]: a list of 2 or more tickets, each exactly an id and a day",
  "a practice ticket without its day": "the run of the practice is [{\"id\":\"p01\",\"day\":\"2026-04-06\"},{\"id\":\"p02\",\"day\":\"2026-04-06\"},{\"id\":\"p03\",\"day\":\"2026-04-06\"},{\"id\":\"p04\"},{\"id\":\"p05\",\"day\":\"2026-04-07\"},{\"id\":\"p06\",\"day\":\"2026-04-07\"},{\"id\":\"p07\",\"day\":\"2026-04-08\"},{\"id\":\"p08\",\"day\":\"2026-04-08\"},{\"id\":\"p09\",\"day\":\"2026-04-09\"},{\"id\":\"p10\",\"day\":\"2026-04-09\"},{\"id\":\"p11\",\"day\":\"2026-04-10\"},{\"id\":\"p12\",\"day\":\"2026-04-10\"}]: a list of 2 or more tickets, each exactly an id and a day",
  "a practice ticket that is a text": "the run of the practice is [{\"id\":\"p01\",\"day\":\"2026-04-06\"},{\"id\":\"p02\",\"day\":\"2026-04-06\"},{\"id\":\"p03\",\"day\":\"2026-04-06\"},\"p04\",{\"id\":\"p05\",\"day\":\"2026-04-07\"},{\"id\":\"p06\",\"day\":\"2026-04-07\"},{\"id\":\"p07\",\"day\":\"2026-04-08\"},{\"id\":\"p08\",\"day\":\"2026-04-08\"},{\"id\":\"p09\",\"day\":\"2026-04-09\"},{\"id\":\"p10\",\"day\":\"2026-04-09\"},{\"id\":\"p11\",\"day\":\"2026-04-10\"},{\"id\":\"p12\",\"day\":\"2026-04-10\"}]: a list of 2 or more tickets, each exactly an id and a day",
  "a practice id given twice": "the ids of the practice are [\"p01\",\"p01\",\"p03\",\"p04\",\"p05\",\"p06\",\"p07\",\"p08\",\"p09\",\"p10\",\"p11\",\"p12\"]: letters and digits, none given twice, as the tickets of a day are taken in order of their ids",
  "a practice id with a dash": "the ids of the practice are [\"p01\",\"p-2\",\"p03\",\"p04\",\"p05\",\"p06\",\"p07\",\"p08\",\"p09\",\"p10\",\"p11\",\"p12\"]: letters and digits, none given twice, as the tickets of a day are taken in order of their ids",
  "a practice id given as a number": "the ids of the practice are [\"p01\",2,\"p03\",\"p04\",\"p05\",\"p06\",\"p07\",\"p08\",\"p09\",\"p10\",\"p11\",\"p12\"]: letters and digits, none given twice, as the tickets of a day are taken in order of their ids",
  "an empty practice id": "the ids of the practice are [\"p01\",\"\",\"p03\",\"p04\",\"p05\",\"p06\",\"p07\",\"p08\",\"p09\",\"p10\",\"p11\",\"p12\"]: letters and digits, none given twice, as the tickets of a day are taken in order of their ids",
  "a practice day of 2026-04-31": "the day of practice ticket 4 is \"2026-04-31\": a date written as year, month and day with dashes",
  "a practice day given as a number": "the day of practice ticket 4 is 20260407: a date written as year, month and day with dashes",
  "a practice day without its zeros": "the day of practice ticket 4 is \"2026-4-7\": a date written as year, month and day with dashes",
  "a practice share of 0": "the share of the practice is 0: a number from 0.01 to 0.99 with at most two decimals, as the caption writes it",
  "a practice share of 1": "the share of the practice is 1: a number from 0.01 to 0.99 with at most two decimals, as the caption writes it",
  "a practice share of 0.995": "the share of the practice is 0.995: a number from 0.01 to 0.99 with at most two decimals, as the caption writes it",
  "a practice share of 0.125, with three decimals": "the share of the practice is 0.125: a number from 0.01 to 0.99 with at most two decimals, as the caption writes it",
  "a practice share given as text": "the share of the practice is \"0.75\": a number from 0.01 to 0.99 with at most two decimals, as the caption writes it",
  "a practice share of true": "the share of the practice is true: a number from 0.01 to 0.99 with at most two decimals, as the caption writes it",
  "a practice share of 0.99, which gives evaluation no ticket": "a share of 0.99 of 12 tickets is 12, which leaves one side with no ticket: a place inside the run, as the practice finds the day of the ticket at that place",
  "a practice share of 0.04, which gives training no ticket": "a share of 0.04 of 12 tickets is 0, which leaves one side with no ticket: a place inside the run, as the practice finds the day of the ticket at that place",
  "a practice share of 0.96, whose place is past the last ticket": "a share of 0.96 of 12 tickets is 12, which leaves one side with no ticket: a place inside the run, as the practice finds the day of the ticket at that place",
  "a practice share of 0.5, whose place is the first ticket of a day": "the ticket at the place of the share, p07, is of 2026-04-08, so training gets 6 tickets: fewer than the share's 6, as the caption says that a day is never cut in two, and two or more, as the caption counts them in tickets",
  "a practice share of 0.25, whose place is the first ticket of a day": "the ticket at the place of the share, p04, is of 2026-04-07, so training gets 3 tickets: fewer than the share's 3, as the caption says that a day is never cut in two, and two or more, as the caption counts them in tickets",
  "a practice share of 0.1, whose day gives training no ticket": "the ticket at the place of the share, p02, is of 2026-04-06, so training gets 0 tickets: fewer than the share's 1, as the caption says that a day is never cut in two, and two or more, as the caption counts them in tickets",
  "a practice share of 0.15, whose day gives training no ticket": "the ticket at the place of the share, p03, is of 2026-04-06, so training gets 0 tickets: fewer than the share's 2, as the caption says that a day is never cut in two, and two or more, as the caption counts them in tickets",
  "a practice share of 0.01 of a hundred tickets": "the ticket at the place of the share, q001, is of 2026-04-06, so training gets 0 tickets: fewer than the share's 1, as the caption says that a day is never cut in two, and two or more, as the caption counts them in tickets",
  "a practice run of three tickets, where training gets all the tickets before the place": "the ticket at the place of the share, c, is of 2026-04-07, so training gets 2 tickets: fewer than the share's 2, as the caption says that a day is never cut in two, and two or more, as the caption counts them in tickets",
  "a practice run of three tickets, where training gets one ticket": "the ticket at the place of the share, c, is of 2026-04-07, so training gets 1 ticket: fewer than the share's 2, as the caption says that a day is never cut in two, and two or more, as the caption counts them in tickets",
  "a practice run of two tickets of one day": "the ticket at the place of the share, b, is of 2026-04-06, so training gets 0 tickets: fewer than the share's 1, as the caption says that a day is never cut in two, and two or more, as the caption counts them in tickets",
  "no new topic: the passkey tickets are about login": "by time the evaluation set has 0 topics that training has not seen: exactly one, as the captions name the new topic",
  "two new topics: t18 is about sso": "by time the evaluation set has 2 topics that training has not seen, passkey sso: exactly one, as the captions name the new topic",
  "two new topics: t16 is about sso": "by time the evaluation set has 2 topics that training has not seen, passkey sso: exactly one, as the captions name the new topic",
  "the new topic begins in the third week, after its cutoff": "the new topic, outage, begins with ticket 13, c3, in week 3: in the last week, as the first step says and its label stands under that week",
  "the new topic begins on the Friday of the third week": "the new topic, outage, begins with ticket 15, c5, in week 3: in the last week, as the first step says and its label stands under that week",
  "the new topic of the bank beginning on the last Monday": "as shipped, the tickets of the new topic held back for evaluation are [\"d2\"]: the first of them, d1, alone, as the caption says that it is graded by a router that learned from the later ones",
  "a new topic of 15 letters that begins in the third week, refused at the begins first": "the new topic, outageofthemobi, begins with ticket 13, c3, in week 3: in the last week, as the first step says and its label stands under that week",
  "a new topic of 11 letters, whose label would end past the tiles": "the label \"passkeyapps: not in training\" ends at 893.4 px: within the right edge of the tiles, 889 px, where the line of the graded ticket ends",
  "a new topic of 15 letters, whose label would end past the tiles": "the label \"a new topic: outageofthemobi\" ends at 893.4 px: within the right edge of the tiles, 889 px, where the line of the graded ticket ends",
  "the last ticket held back": "as shipped, 4 of 5 evaluation tickets are older than the newest training ticket: all of them, as the caption says",
  "the tickets in order of time as the shuffled order": "as shipped, 0 of 5 evaluation tickets are older than the newest training ticket: all of them, as the caption says",
  "the shuffled order reversed, so the new topic is all in training": "as shipped, the tickets of the new topic held back for evaluation are []: the first of them, t16, alone, as the caption says that it is graded by a router that learned from the later ones",
  "a second passkey ticket held back": "as shipped, the tickets of the new topic held back for evaluation are [\"t16\",\"t17\"]: the first of them, t16, alone, as the caption says that it is graded by a router that learned from the later ones",
  "the first passkey ticket in training": "as shipped, the tickets of the new topic held back for evaluation are []: the first of them, t16, alone, as the caption says that it is graded by a router that learned from the later ones",
  "only one later passkey ticket": "as shipped, only one ticket of the new topic, t19, is in training: two or more, as the line says that they were learned from",
  "one passkey ticket alone": "as shipped, no ticket of the new topic is in training: two or more, as the line says that they were learned from",
  "a topic held back that training has not seen": "as shipped, training has not seen sso: every topic of the evaluation set, as the line at the foot says",
  "the lesson's tickets cut on the Monday of the third week, with half for training": "the line of the totals has 143 characters: at most 136, which written from 28 px end at 884.8, within the right edge of the tiles, 889",
  "a line of the totals of 137 characters, past the tiles": "the line of the totals has 137 characters: at most 136, which written from 28 px end at 884.8, within the right edge of the tiles, 889",
  "the cutoff of the second week, which holds back 15 tickets": "the line of the totals has 183 characters: at most 136, which written from 28 px end at 884.8, within the right edge of the tiles, 889",
  "a further field and a share of 2, refused at the fields first": "the input holds exactly share, seed, cutoff, tickets, shuffled and practice",
  "a share of 2 and a seed of -1, refused at the share first": "the share is 2: a number from 0 to 1, the part of the tickets that the shuffle gives to training",
  "a seed of -1 and nineteen tickets, refused at the seed first": "the seed is -1: a whole number from 0 to 9007199254740991, as Python's shuffle takes a whole number and JavaScript holds every whole number up to that one exactly, so the trace records the seed that the shuffle was given",
  "nineteen tickets, one of them null, refused at their count first": "there are 19 tickets: a list of 20, one on every weekday of four weeks, as the first step says, and the rows have room for 20 tiles in four weeks of five: the twentieth ends at 889 px, and a twenty-first would start at 906, past the canvas at 900",
  "a ticket without its topic and an id of one letter, refused at the ticket first": "ticket 8 is {\"id\":\"t08\",\"day\":\"2026-03-11\"}: exactly an id, a day and a topic",
  "an id of one letter and an id given twice, refused at the id first": "the id of ticket 1 is \"t\": 2 or 3 letters and digits that begin with a letter and hold a digit, so that it reads as an id, and it is written on its tile, 32 px wide, 4 px clear of each side: 3 characters take 18.9 px at 0.6 em of 10.5 px, and 4 would take 25.2",
  "an id given twice and a day of 2026-02-30, refused at the ids first": "the id t01 is given twice: once each, as the figure finds every ticket by its id",
  "a day of 2026-02-30 and a ticket on a Saturday, refused at the day first": "the day of ticket 4 is \"2026-02-30\": a date written as year, month and day with dashes, as the figure reads every day as one number that rises with time",
  "a ticket on a Saturday and a topic of one letter, refused at the days first": "the days are 2026-03-02 2026-03-03 2026-03-04 2026-03-05 2026-03-07 2026-03-09 2026-03-10 2026-03-11 2026-03-12 2026-03-13 2026-03-16 2026-03-17 2026-03-18 2026-03-19 2026-03-20 2026-03-23 2026-03-24 2026-03-25 2026-03-26 2026-03-27, from a Monday: one on every weekday of four weeks from a Monday, in order of time, as the first step says and the rows set them out a week to a group",
  "a topic of one letter and a cutoff on a Tuesday, refused at the topic first": "the topic of ticket 3 is \"b\": a word of 2 or more lowercase letters, as the captions name the new topic",
  "a cutoff on a Tuesday and an order without one id, refused at the cutoff first": "the cutoff is \"2026-03-24\": the day of the first ticket of the second, third or fourth week, 2026-03-09, 2026-03-16, 2026-03-23, as the line of the cutoff stands in the gap between two weeks and each side has a week at least",
  "an order without one id and a share of 0.5, refused at the shuffle first": "the shuffled order is [\"t18\",\"t20\",\"t11\",\"t15\",\"t06\",\"t19\",\"t17\",\"t12\",\"t05\",\"t09\",\"t07\",\"t01\",\"t14\",\"t02\",\"t03\",\"t16\",\"t13\",\"t04\",\"t10\"]: the ids of the 20 tickets, each once, in the order the shuffle of the seed gives, which the input carries as a browser cannot make Python's shuffle",
  "a share of 0.5 and a practice without its share, refused at the cut first": "a share of 0.5 cuts the shuffle after 10 tickets, and the cutoff comes after 15: the same, as both splits hold back as many tickets, as the totals say",
  "a practice without its share and its run empty, refused at the practice first": "the practice is {\"run\":[]}: exactly a share and a run",
  "an empty practice run and a practice share of 0, refused at the run first": "the run of the practice is []: a list of 2 or more tickets, each exactly an id and a day",
  "a practice id given twice and a practice day of 2026-04-31, refused at the ids first": "the ids of the practice are [\"p01\",\"p01\",\"p03\",\"p04\",\"p05\",\"p06\",\"p07\",\"p08\",\"p09\",\"p10\",\"p11\",\"p12\"]: letters and digits, none given twice, as the tickets of a day are taken in order of their ids",
  "a practice day of 2026-04-31 and a practice share of 0, refused at the days first": "the day of practice ticket 4 is \"2026-04-31\": a date written as year, month and day with dashes",
  "a practice share of 0.005, with three decimals, that would also give training no ticket, refused at the share first": "the share of the practice is 0.005: a number from 0.01 to 0.99 with at most two decimals, as the caption writes it",
  "a practice share of 0.99 and no new topic, refused at the place first": "a share of 0.99 of 12 tickets is 12, which leaves one side with no ticket: a place inside the run, as the practice finds the day of the ticket at that place",
  "a practice share of 0.5 and no new topic, refused at the practice day first": "the ticket at the place of the share, p07, is of 2026-04-08, so training gets 6 tickets: fewer than the share's 6, as the caption says that a day is never cut in two, and two or more, as the caption counts them in tickets",
  "two new topics and the last ticket held back, refused at the new topic first": "by time the evaluation set has 2 topics that training has not seen, passkey sso: exactly one, as the captions name the new topic",
  "a new topic of 11 letters and the last ticket held back, refused at the labels first": "the label \"passkeyapps: not in training\" ends at 893.4 px: within the right edge of the tiles, 889 px, where the line of the graded ticket ends",
  "the last ticket held back and a second passkey ticket too, refused at the past first": "as shipped, 4 of 5 evaluation tickets are older than the newest training ticket: all of them, as the caption says",
  "a second passkey ticket held back and a topic held back that training has not seen, refused at the graded first": "as shipped, the tickets of the new topic held back for evaluation are [\"t16\",\"t17\"]: the first of them, t16, alone, as the caption says that it is graded by a router that learned from the later ones",
  "one later passkey ticket and a topic held back that training has not seen, refused at the learned first": "as shipped, only one ticket of the new topic, t19, is in training: two or more, as the line says that they were learned from",
  "a topic held back that training has not seen and a long line, refused at the seen first": "as shipped, training has not seen fees: every topic of the evaluation set, as the line at the foot says",
  "the bank with the cutoff of the fourth week": "a share of 0.5 cuts the shuffle after 10 tickets, and the cutoff comes after 15: the same, as both splits hold back as many tickets, as the totals say",
  "the bank with the cutoff and the share of the fourth week": "as shipped, the tickets of the new topic held back for evaluation are []: the first of them, d2, alone, as the caption says that it is graded by a router that learned from the later ones",
};
const KEYS = [
  ['fields', /^the input holds exactly /],
  ['share', /^the share is /],
  ['seed', /^the seed is /],
  ['tickets', /^(there (is 1 ticket|are \d+ tickets)|the tickets are .*): a list of 20, /],
  ['ticket', /^ticket \d+ is /],
  ['id', /^the id of ticket \d+ is /],
  ['ids', /^the id \S+ is given twice: /],
  ['day', /^the day of ticket \d+ is /],
  ['days', /^the days are .*, from a [A-Z][a-z]+day: one on every weekday of four weeks from a Monday, /],
  ['topic', /^the topic of ticket \d+ is /],
  ['cutoff', /^the cutoff is .*: the day of the first ticket of the second, third or fourth week, /],
  ['shuffled', /^the shuffled order is /],
  ['held back', /^a share of \S+ cuts the shuffle after \d+ tickets?, and the cutoff comes after \d+: /],
  ['practice', /^the practice is /],
  ['practice run', /^the run of the practice is /],
  ['practice ids', /^the ids of the practice are /],
  ['practice days', /^the day of practice ticket \d+ is /],
  ['practice share', /^the share of the practice is /],
  ['practice place', /^a share of \S+ of \d+ tickets? is \d+, which leaves one side with no ticket: /],
  ['practice day', /^the ticket at the place of the share, \S+, is of \S+, so training gets \d+ tickets?: /],
  ['new topic', /^by time the evaluation set has \d+ topics? that training has not seen/],
  ['begins', /^the new topic, [a-z]+, begins with ticket \d+, \S+, in week \d: /],
  ['labels', /^the label ".*" ends at \d+\.\d px: /],
  ['past', /^as shipped, \d+ of \d+ evaluation tickets are older than the newest training ticket: /],
  ['graded', /^as shipped, the tickets of the new topic held back for evaluation are /],
  ['learned', /^as shipped, (only one ticket of the new topic, \S+, is|no ticket of the new topic is) in training: /],
  ['seen', /^as shipped, training has not seen .*: every topic of the evaluation set, /],
  ['line', /^the line of the totals has \d+ characters: /],
];
const keyOf = (message) => {
  const found = KEYS.filter(([, pattern]) => pattern.test(message));
  assert.equal(found.length, 1, `one limit names: ${message}`);
  return found[0][0];
};

test('the further inputs are drawn only within the limits: each input at an edge is drawn, or refused with its reason', () => {
  assert.equal(PREFIX, 'these tickets cannot be drawn truthfully: ');
  assert.deepEqual([LIMIT_CASES.length, new Set(LIMIT_CASES.map(({ name }) => name)).size], [193, 193]);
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
    // A set of tickets drawn at an edge is traced as it is worked out here, its captions' claims hold and say what
    // those come to, it finishes on the texts that gives, and it keeps every text and mark on the canvas and apart.
    traceHolds(built, input, name);
    claimsHold(input, name);
    const replay = replayOf(input, null, name);
    assert.deepEqual(replay.timeline.beats.map((beat) => beat.caption), captionsFor(input), `${name}: the captions say what the tickets come to`);
    sameTexts(drawnFor(replay, replay.timeline.duration).texts, finishedTextsFor(input), name);
    keepsApart(replay, name, [...stepEnds(replay), replay.timeline.duration]);
  }
  assert.deepEqual(refused, REFUSALS);
  assert.equal(drawn.length, 25, 'Twenty-five inputs at an edge are drawn');
  assert.deepEqual(new Set(Object.values(refused).map(keyOf)), new Set(KEYS.map(([key]) => key)), 'every limit refuses an input first');
  // The rows have room for 20 tiles in four weeks of five: the twentieth ends at 889 px, and a twenty-first would start
  // at 906, past the canvas at 900. An id written on its tile keeps 4 px clear of each side: 3 characters take 18.9 px at
  // 0.6 em of 10.5 px, and 4 would take 25.2. The label of the new topic stands under the last week, at 717 px, and the
  // one by time at the first ticket of evaluation; a topic of 14 letters ends the first at 887.1, and one of 10 the
  // second, with the cutoff of the fourth week. A line of 136 characters written from 28 px ends at 884.8, within 889,
  // and one of 137 at 891.1.
  assert.ok(tileX(COUNT - 1) + TILE === RIGHT && tileX(COUNT) === 906 && tileX(COUNT) > W);
  assert.ok(3 * 0.6 * 10.5 + 2 * 4 <= TILE && 4 * 0.6 * 10.5 + 2 * 4 > TILE);
  assert.ok(within(tileX(15) + (13 + 14) * 0.6 * 10.5, 887.1) && within(tileX(15) + (10 + 17) * 0.6 * 10.5, 887.1) && tileX(15) + (13 + 15) * 0.6 * 10.5 > RIGHT && tileX(15) + (11 + 17) * 0.6 * 10.5 > RIGHT);
  assert.ok(28 + LONGEST_LINE * 0.6 * 10.5 <= RIGHT && 28 + (LONGEST_LINE + 1) * 0.6 * 10.5 > RIGHT);
  assert.deepEqual([COUNT, MONDAYS, RIGHT, LONGEST_LINE], [20, [5, 10, 15], 889, 136]);
  for (const name of ['a share of 0.7250000000000001, whose cut rounds up to 15', 'a share of 0.7749999999999999, whose cut rounds down to 15',
    'a seed of 9007199254740991, the largest there can be, with the order the input carries', 'a seed of 4.0, which JSON reads as 4', 'an id of two characters',
    'four weeks across the new year', 'four weeks across a leap day', 'four weeks from 0001-01-01, the first day there can be', 'four weeks to 9999-12-31, the last day there can be',
    'a topic of two letters', 'a practice share of 0.3', 'a practice share of 0.03 of a hundred tickets', 'a practice run of four tickets on two days, the fewest there can be',
    'a practice run newest first', 'a new topic of 10 letters, the longest with the cutoff of the fourth week', 'a new topic of 14 letters, the longest with the cutoff of the third week',
    'a line of the totals of 136 characters, the longest there can be', 'the platform with its fourth webhook ticket about api']) {
    assert.ok(drawn.includes(name), name);
  }
});

// The sweep of the count tests, the same in both suites: the lesson's four weeks with the cutoff of the second, third
// or fourth week and as many tickets held back by the shuffle, ids of one to four characters, a new topic of one to
// sixteen letters on the last one to five tickets, and every choice of which of those the shuffle holds back, the rest
// of what it holds back being the earliest of the other tickets; and every practice run of two to twelve tickets, one,
// two or three on a day, with every share from 0.01 to 0.99.
const SWEEP_TOPICS = ['refund', 'login', 'billing'];
const idFor = (size, place) => [String.fromCharCode(97 + place), `${'abcd'[Math.floor(place / 5)]}${(place % 5) + 1}`, `t${String(place + 1).padStart(2, '0')}`, `t${String(place + 1).padStart(3, '0')}`][size - 1];
const sweepRun = (week, size, letters, count, held) => {
  const first = 5 * (week - 1);
  const topic = 'abcdefghijklmnop'.slice(0, letters);
  const tickets = data.tickets.map((ticket, place) => ({ id: idFor(size, place), day: ticket.day, topic: place >= 20 - count ? topic : SWEEP_TOPICS[place % 3] }));
  const back = new Set(tickets.filter((ticket, place) => place >= 20 - count && ((held >> (place - 20 + count)) & 1) === 1));
  for (const ticket of tickets) if (back.size < 20 - first && ticket.topic !== topic) back.add(ticket);
  const order = [...tickets.filter((ticket) => !back.has(ticket)), ...tickets.filter((ticket) => back.has(ticket))];
  return { share: first / 20, seed: 4, cutoff: tickets[first].day, tickets, shuffled: order.map((ticket) => ticket.id), practice: structuredClone(data.practice) };
};
const sweepPractice = (count, perDay, hundredths) => ({ ...structuredClone(data), practice: { share: hundredths / 100,
  run: Array.from({ length: count }, (_, place) => ({ id: `p${String(place + 1).padStart(2, '0')}`, day: `2026-04-${String(6 + Math.floor(place / perDay)).padStart(2, '0')}` })) } });
const SWEEP_RUNS = [];
for (const week of [2, 3, 4]) {
  for (let size = 1; size <= 4; size += 1) {
    for (let letters = 1; letters <= 16; letters += 1) {
      for (let count = 1; count <= 5; count += 1) {
        for (let held = 0; held < 2 ** count; held += 1) {
          SWEEP_RUNS.push([`the cutoff of week ${week}, ids of ${size}, a topic of ${letters} letters on the last ${count}, held ${held}`, sweepRun(week, size, letters, count, held)]);
        }
      }
    }
  }
}
const SWEEP_PRACTICES = [];
for (let count = 2; count <= 12; count += 1) {
  for (const perDay of [1, 2, 3]) {
    for (let hundredths = 1; hundredths <= 99; hundredths += 1) SWEEP_PRACTICES.push([`a practice of ${count}, ${perDay} a day, a share of ${hundredths / 100}`, sweepPractice(count, perDay, hundredths)]);
  }
}
// Every set of the lesson's four weeks with the cutoff of the second, third or fourth week, ids of one to four
// characters, a new topic of one to sixteen letters on the last one to five tickets, and every choice of which of those
// the shuffle holds back; and every practice run of two to twelve tickets, one, two or three on a day, with every share
// from 0.01 to 0.99: the model draws exactly those the limits allow, worked out here from the splits and the texts they
// give, and refuses every other. Every caption is read at most at 60 characters a second, and the picture keeps every
// text and mark on the canvas, every text within the right edge of the tiles, and all of them apart.
test('the further inputs: every set the limits allow is drawn at a reading pace and fits the canvas, and every other is refused', () => {
  assert.deepEqual([SWEEP_RUNS.length, SWEEP_PRACTICES.length], [11904, 3267]);
  let allowed = 0;
  let fastest = 0;
  let longest = 0;
  let furthest = 0;
  const allowedOf = (input, what, shaped) => {
    const w = shaped ? worked(input) : null;
    const first = shaped ? w.byTime.train.length : 0;
    const allow = shaped && w.byTime.neverSeen.length === 1 && w.tickets.findIndex((ticket) => ticket.topic === w.newTopic.topic) >= 15 && tileX(15) + `a new topic: ${w.newTopic.topic}`.length * 0.6 * 10.5 <= RIGHT
      && tileX(first) + `${w.newTopic.topic}: not in training`.length * 0.6 * 10.5 <= RIGHT && w.shipped.fromThePast === w.shipped.evaluation.length
      && w.newTopic.evaluationAsShipped.join(' ') === w.newTopic.tickets[0] && w.newTopic.trainingAsShipped.length >= 2 && w.shipped.neverSeen.length === 0
      && totalsTextOf(w).length <= LONGEST_LINE && w.practice.train.length >= 2 && w.practice.train.length < halfEven(w.practice.tickets * w.practice.share);
    if (!allow) {
      assert.throws(() => buildTrace(input), (error) => error instanceof RangeError && error.message.startsWith(PREFIX), `${what}: refused`);
      return null;
    }
    allowed += 1;
    const replay = replayOf(input, null, what);
    traceHolds(replay.trace, input, what);
    assert.deepEqual(replay.timeline.beats.map((beat) => beat.caption), captionsFor(input), what);
    for (const beat of replay.timeline.beats) fastest = Math.max(fastest, beat.caption.length / beat.duration);
    longest = Math.max(longest, totalsTextOf(w).length);
    furthest = Math.max(furthest, tileX(15) + `a new topic: ${w.newTopic.topic}`.length * 0.6 * 10.5, tileX(first) + `${w.newTopic.topic}: not in training`.length * 0.6 * 10.5);
    return replay;
  };
  // A set of the sweep is shaped for the figure when its ids have two or three characters and its topic two letters or
  // more; every other limit is worked out from what the set comes to.
  for (const [what, input] of SWEEP_RUNS) {
    const shaped = input.tickets.every((ticket) => ticket.id.length >= 2 && ticket.id.length <= 3) && input.tickets.at(-1).topic.length >= 2;
    const replay = allowedOf(input, what, shaped);
    if (replay) keepsApart(replay, what, [...stepEnds(replay), replay.timeline.duration]);
  }
  const runs = allowed;
  for (const [what, input] of SWEEP_PRACTICES) {
    const place = halfEven(input.practice.run.length * input.practice.share);
    const replay = allowedOf(input, what, place > 0 && place < input.practice.run.length);
    if (replay) keepsApart(replay, what, [replay.timeline.duration]);
  }
  assert.deepEqual([runs, allowed - runs], [93, 586], 'the counts allowed: of the sets of tickets, and of the practices');
  assert.deepEqual([longest, LONGEST_LINE], [123, 136], 'the longest line of the totals in the sweep, and the limit the edge inputs reach');
  assert.ok(within(furthest, 887.1) && furthest <= RIGHT, `the furthest end of a label of the new topic in the sweep: ${furthest}`);
  assert.ok(fastest <= 60, `the fastest caption is read at ${fastest.toFixed(2)} characters a second`);
});
