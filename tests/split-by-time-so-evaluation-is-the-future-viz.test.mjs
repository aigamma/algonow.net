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
