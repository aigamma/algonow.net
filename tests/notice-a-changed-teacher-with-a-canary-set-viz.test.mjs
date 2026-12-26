// The lesson animation must replay the real counts and decisions: its trace is
// compared with the fixture the Python suite derives from solution.py,
// practice_answer.py, and starter.py, its timeline must be a reading pace, and
// its scenes must stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, sameName, same, goesOn, moved, movedShipped, rowY, cellX, stopY,
  X_DAY, X_CELL, CELL_W, CELL_H, CELL_STEP, X_SAME, X_SHIPPED, X_RULED, START_Y, PART_TOP, ROW, W, H } from '../scenarios/notice-a-changed-teacher-with-a-canary-set/visuals/canarySetModel.js';

const at = (relative) => new URL(`../scenarios/notice-a-changed-teacher-with-a-canary-set/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(at('canary.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(at('expected-trace.json'), 'utf8'));
const output = fs.readFileSync(at('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(at('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const endOf = (kind) => beatOf(kind).start + beatOf(kind).duration - 0.01;
const CANARY = data.canary;
const DAYS = data.parts.map(([day]) => day);
const LABELS = data.parts.map(([, , labels]) => labels);
const LIMIT = data.limit;
const INK = '#e9edf6', DIM = '#9aa5bd', GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const near = (one, other) => Math.abs(one - other) < 1e-6;
const tidy = (value) => Math.round(value * 1e6) / 1e6;
const DIFFERS = [[], [5], [0, 3, 6, 9], [0, 2, 3, 6]];
// The count of same labels another way: a loop over the places.
function sameAnother(before, now) {
  let count = 0;
  for (let place = 0; place < before.length; place += 1) if (before[place] === now[place]) count += 1;
  return count;
}
// The pairs that changed another way: a plain object keyed by a text, turned back into triples.
function movedAnother(before, now) {
  const counts = {};
  const order = [];
  before.forEach((old, place) => {
    if (old === now[place]) return;
    const key = `${old}>${now[place]}`;
    if (!(key in counts)) { counts[key] = 0; order.push(key); }
    counts[key] += 1;
  });
  return order.map((key) => [...key.split('>'), counts[key]]);
}
// Seeded pairs of label lists of the same length.
function listsOf(seed, count) {
  let state = seed;
  const next = (below) => { state = (state * 1103515245 + 12345) % 2147483648; return Math.floor(state / 65536) % below; };
  const kindsOf = ['refund', 'billing', 'login', 'order'];
  return Array.from({ length: count }, () => {
    const size = 1 + next(14);
    const before = Array.from({ length: size }, () => kindsOf[next(4)]);
    return [before, before.map((label) => (next(4) === 0 ? kindsOf[next(4)] : label))];
  });
}
// A context that writes down the text, the rectangles, and the frames that are drawn, with their color.
function recorder() {
  const calls = new Set();
  const written = [];
  const rects = [];
  const frames = [];
  const state = { globalAlpha: 1 };
  const ctx = new Proxy({}, {
    get: (target, name) => (name === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(name));
      if (name === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle, alpha: state.globalAlpha, align: state.textAlign });
      if (name === 'fillRect') rects.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.fillStyle, alpha: state.globalAlpha });
      if (name === 'strokeRect') frames.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.strokeStyle, alpha: state.globalAlpha });
      return undefined;
    }),
    set: (target, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written, rects, frames };
}
const drawn = (seconds) => { const out = recorder(); drawScene(out.ctx, scene(seconds)); return out; };
// The parts of the picture: a row is -1 for the labels of the start and 0 to 3 for the four days; a place is the canary ticket.
const rowOf = (y) => (near(y, START_Y) ? -1 : Math.round((y - PART_TOP) / ROW));
const onRow = (y) => near(y, START_Y) || (near((y - PART_TOP) / ROW, Math.round((y - PART_TOP) / ROW)) && rowOf(y) >= 0 && rowOf(y) < DAYS.length);
const placeOf = (x) => tidy((x - X_CELL) / CELL_STEP);
const byRow = (one, other) => one[0] - other[0] || one[1] - other[1];
const boxesOf = (picture) => picture.frames.filter((frame) => frame.w === CELL_W && frame.h === CELL_H && onRow(frame.y + 15.5)).map((frame) => [rowOf(frame.y + 15.5), placeOf(frame.x - 0.5), frame.color]).sort(byRow);
const labelsOf = (picture) => picture.written.filter((entry) => entry.align === 'center' && onRow(entry.y)).map((entry) => [rowOf(entry.y), placeOf(entry.x - CELL_W / 2), entry.text, entry.color]).sort(byRow);
const columnOf = (picture, x) => picture.written.filter((entry) => entry.x === x && onRow(entry.y) && entry.align !== 'center').map((entry) => [rowOf(entry.y), entry.text, entry.color]).sort(byRow);
const stopLinesOf = (picture) => picture.rects.filter((rect) => rect.h === 2 && rect.w > 100).map((rect) => [rect.x, rect.y, rect.w, rect.color]);
const dayRows = (list) => list.filter(([row]) => row >= 0);

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual([LABELS.map((labels) => same(CANARY, labels)), LABELS.map((labels) => goesOn(CANARY, labels, LIMIT)), data.parts.map(([, name]) => sameName(name, data.name)), trace.rows.map((row) => row.differs)],
    [[10, 9, 6, 6], [true, true, false, false], [true, true, true, true], DIFFERS]);
  assert.deepEqual([trace.stopped, trace.ran, trace.late, trace.practice], ['wednesday', 2, 2, { changed: 4, moved: [['refund', 'billing', 3], ['login', 'order', 1]], shipped: [['refund', 3], ['login', 1]] }]);
  for (const [before, now] of [...LABELS.map((labels) => [CANARY, labels]), ...listsOf(41, 500)]) {
    const count = sameAnother(before, now);
    assert.deepEqual([same(before, now), same(now, before), moved(before, now), moved(before, now).reduce((sum, pair) => sum + pair[2], 0)], [count, count, movedAnother(before, now), before.length - count], JSON.stringify([before, now]));
    for (const limit of [0, 0.5, 0.8, 1]) assert.equal(goesOn(before, now, limit), count >= limit * before.length - 1e-12, `${count} of ${before.length} against ${limit}`);
    assert.deepEqual(movedShipped(before, now).reduce((sum, entry) => sum + entry[1], 0), before.length - count);
  }
  assert.deepEqual([goesOn(['a', 'b', 'c', 'd', 'e'], ['a', 'b', 'c', 'd', 'x'], 0.8), goesOn(CANARY, [...CANARY.slice(0, 8), 'x', 'x'], 0.8), goesOn(CANARY, [...CANARY.slice(0, 7), 'x', 'x', 'x'], 0.8), same([], []), sameName('teacher-large-2', 'teacher-large'), sameName('Teacher-large', 'teacher-large')],
    [true, true, false, 0, false, false], 'exactly at the limit the run goes on: 4 of 5, and 8 of 10');
  assert.throws(() => same(CANARY, CANARY.slice(0, 9)), RangeError, 'a list with a label missing is refused');
  assert.throws(() => moved(CANARY.slice(0, 9), CANARY), RangeError);
  assert.throws(() => goesOn([], [], LIMIT), /the canary set is empty/);
  assert.deepEqual([moved(['refund', 'refund'], ['billing', 'order']), moved(['refund', 'login'], ['refund', 'order']), movedShipped(['refund', 'refund'], ['billing', 'order'])], [[['refund', 'billing', 1], ['refund', 'order', 1]], [['login', 'order', 1]], [['refund', 2]]]);
  assert.deepEqual([CANARY, DAYS, data.name, LIMIT, LABELS.map((labels) => labels.length), data.practice.today], [['refund', 'billing', 'login', 'refund', 'order', 'login', 'refund', 'billing', 'order', 'refund'], ['monday', 'tuesday', 'wednesday', 'thursday'], 'teacher-large', 0.8, [10, 10, 10, 10], LABELS[3]],
    'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['start', 'shipped', 'labels', 'counts', 'decide', 'totals', 'practice']);
});

test('captions state the measured results, in the names the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['10 canary tickets, with the labels that the teacher gave them at the start', 'the script checks the name of the teacher before each part. It is teacher-large on all 4 days, so every part runs',
    'On tuesday 1, on wednesday 4, and on thursday 4 of the labels differ from the start', 'Count the labels that are the same as at the start: 10, 9, 6, and 6 of 10',
    'The run goes on when at least 0.8 of the labels are the same. It stops before wednesday: 6 of 10 is under the limit', 'as shipped 4 of 4 parts run, 2 of them after the canary fell under the limit. By the rule the run stops after 2 of 4 parts',
    'refund became billing for 3, and login became order for 1']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ['10 canary tickets, labeled again before each part of the run; the run goes on when at least 0.8 of the labels are the same', 'monday     teacher-large  go          10 of 10     go', 'tuesday    teacher-large  go          9 of 10      go',
    'wednesday  teacher-large  go          6 of 10      stop', 'thursday   teacher-large  go          6 of 10      stop', 'as shipped: 4 of 4 parts run, 2 of them after the canary fell under the limit', 'by the rule: the run stops before wednesday, after 2 of 4 parts']) assert.ok(output.includes(printed), printed);
  for (const printed of ['10 canary tickets, 4 of them with another label than at the start', 'refund   billing  3', 'login    order    1']) assert.ok(practiceOutput.includes(printed), printed);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('the labels of the start are a row of ten boxes, and each day has a row under it with a red box where a label is another one', () => {
  const start = drawn(endOf('start'));
  assert.deepEqual([boxesOf(start), labelsOf(start)], [CANARY.map((label, place) => [-1, place, DIM]), CANARY.map((label, place) => [-1, place, label, INK])], 'the ten labels of the start, in the order of the tickets');
  assert.ok(start.written.some((entry) => entry.text === 'at the start' && entry.x === X_DAY && entry.y === START_Y && entry.color === INK));
  assert.deepEqual(start.written.filter((entry) => entry.y === 88 && entry.align === 'center').map((entry) => [entry.text, entry.x]), CANARY.map((label, place) => [String(place + 1), cellX(place) + CELL_W / 2]), 'the tickets are numbered over their columns');
  assert.deepEqual(labelsOf(drawn(beatOf('start').start + 0.4 + 1.17)).map(([, place]) => place), [0, 1, 2, 3, 4], 'the labels of the start come in from the left');
  const filled = drawn(endOf('labels'));
  assert.deepEqual(dayRows(labelsOf(filled)), LABELS.flatMap((labels, row) => labels.map((label, place) => [row, place, label, label === CANARY[place] ? DIM : RED])), 'each day has the ten labels that the teacher gave that day, red where they are another label than at the start');
  assert.deepEqual(dayRows(boxesOf(filled)), LABELS.flatMap((labels, row) => labels.map((label, place) => [row, place, label === CANARY[place] ? DIM : RED])), 'and the box of such a label is red too');
  assert.deepEqual([0, 1, 2, 3].map((row) => dayRows(labelsOf(filled)).filter(([at, , , color]) => at === row && color === RED).map(([, place]) => place)), DIFFERS, 'none on monday, ticket 6 on tuesday, the four refund tickets on wednesday, and four tickets on thursday');
  assert.deepEqual(DIFFERS[2].map((place) => [CANARY[place], LABELS[2][place]]), [['refund', 'billing'], ['refund', 'billing'], ['refund', 'billing'], ['refund', 'billing']]);
  const half = drawn(beatOf('labels').start + 0.4 + 1.6);
  assert.ok(scene(beatOf('labels').start + 0.4 + 1.6).labels > 18 && scene(beatOf('labels').start + 0.4 + 1.6).labels < 20);
  assert.deepEqual([...new Set(dayRows(labelsOf(half)).map(([row]) => row))], [0, 1], 'the days fill in reading order: monday and tuesday first');
  assert.ok(X_DAY + 12 * 6.3 * 1.1 + 8 < X_CELL && CELL_STEP > CELL_W && CELL_W > 7 * 6.3 * 1.1 + 6 && cellX(9) + CELL_W + 8 < X_SAME && rowY(0) - 15.5 > START_Y + CELL_H - 15.5 + 20 && ROW > CELL_H + 16 && rowY(3) + 8 + 12 < 386 - 12 && cellX(1) - cellX(0) === CELL_STEP,
    'a label fits in its box, the boxes end before the counts begin, and the row of the start stands apart from the days');
});

test('as shipped every day says go, because the name is the same, and it is red on the two days on which the canary is under the limit', () => {
  const checked = drawn(endOf('shipped'));
  assert.deepEqual(columnOf(checked, X_DAY).filter(([row]) => row >= 0), DAYS.map((day, row) => [row, day, INK]));
  assert.deepEqual(columnOf(checked, X_SHIPPED), [[0, 'go', DIM], [1, 'go', DIM], [2, 'go', RED], [3, 'go', RED]], 'go on all four days: grey where the rule agrees, and red where the canary is under the limit');
  assert.deepEqual([dayRows(labelsOf(checked)).length, columnOf(checked, X_SAME).length, columnOf(checked, X_RULED).length, stopLinesOf(checked).length], [0, 0, 0, 0], 'the labels of the days are not looked at');
  assert.deepEqual([trace.rows.every((row) => row.name === trace.name && row.shipped), columnOf(checked, X_SHIPPED).filter(([, , color]) => color === RED).length, trace.late], [true, 2, 2]);
  assert.deepEqual(columnOf(drawn(beatOf('shipped').start + 0.4 + 0.6), X_DAY).filter(([row]) => row >= 0).map(([row]) => row), [0, 1], 'the days come in one after another');
  assert.ok(checked.written.some((entry) => entry.text === 'shipped' && entry.x === X_SHIPPED && entry.y === 88 && entry.color === RED) && checked.written.some((entry) => entry.text === 'rule' && entry.x === X_RULED && entry.y === 88 && entry.color === GREEN)
    && checked.written.some((entry) => entry.text === 'same' && entry.x === X_SAME && entry.y === 88));
  assert.ok(X_SAME + 8 * 6.3 * 1.1 + 6 < X_SHIPPED && X_SHIPPED + 7 * 6.3 * 1.1 + 6 < X_RULED && X_RULED + 4 * 6.3 * 1.1 + 10 < W, 'the three columns at the right do not touch');
});

test('by the rule the count of same labels decides: go, go, stop, stop, with a green line above wednesday', () => {
  const counted = drawn(endOf('counts'));
  assert.deepEqual(columnOf(counted, X_SAME), [[0, '10 of 10', DIM], [1, '9 of 10', DIM], [2, '6 of 10', INK], [3, '6 of 10', INK]]);
  assert.deepEqual(columnOf(counted, X_SAME).map(([row, text]) => Number(text.split(' ')[0])), [0, 1, 2, 3].map((row) => 10 - dayRows(labelsOf(counted)).filter(([at, , , color]) => at === row && color === RED).length), 'the count of a day is ten less its red boxes');
  assert.deepEqual([columnOf(counted, X_RULED).length, stopLinesOf(counted).length], [0, 0]);
  const decided = drawn(endOf('decide'));
  assert.deepEqual(columnOf(decided, X_RULED), [[0, 'go', GREEN], [1, 'go', GREEN], [2, 'stop', GREEN], [3, 'stop', GREEN]]);
  assert.deepEqual(columnOf(decided, X_RULED).map(([row, text]) => text === 'go'), columnOf(decided, X_SAME).map(([row, text]) => Number(text.split(' ')[0]) / 10 >= LIMIT), 'a day goes on when its count reaches the limit');
  assert.deepEqual(stopLinesOf(decided), [[X_DAY, stopY(2), W - 2 * X_DAY, GREEN]], 'one green line, across the picture, above the row of wednesday');
  assert.ok(rowY(1) - 15.5 + CELL_H + 3 < stopY(2) && stopY(2) + 2 + 3 < rowY(2) - 15.5 && trace.ran === 2 && DAYS[trace.ran] === trace.stopped, 'the line lies in the gap between the boxes of tuesday and of wednesday');
  assert.deepEqual(columnOf(drawn(beatOf('decide').start + 0.4 + 0.9), X_RULED).map(([row]) => row), [0, 1], 'the decisions come day by day, and the line comes after them');
  assert.equal(stopLinesOf(drawn(beatOf('decide').start + 0.4 + 0.9)).length, 0);
});

test('the steps come in order: the labels of the start, the check that shipped, the labels of the days, the counts, the decisions, and the results', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where = `at ${t.toFixed(2)}`;
    assert.ok(now.kept >= 0 && now.kept <= 10 + 1e-9 && now.labels <= 40 + 1e-9 && now.days <= 4 + 1e-9 && now.counts <= 4 + 1e-9 && now.decided <= 4 + 1e-9, where);
    if (now.days > 0) assert.ok(near(now.kept, 10), where);
    if (now.shippedGo > 0) assert.ok(near(now.days, 4), where);
    if (now.labels > 0) assert.ok(near(now.shippedGo, 4), where);
    if (now.counts > 0) assert.ok(near(now.labels, 40), where);
    if (now.decided > 0) assert.ok(near(now.counts, 4), where);
    if (now.stopLine > 0) assert.ok(near(now.decided, 4), where);
    if (now.shippedLine > 0) assert.equal(now.stopLine, 1, where);
    if (now.ruleLine > 0) assert.equal(now.shippedLine, 1, where);
    if (now.practiceLine > 0) assert.equal(now.ruleLine, 1, where);
  }
  // A count is shown only for a day whose ten labels are all on the screen.
  for (let t = beatOf('labels').start; t <= endOf('decide'); t += 0.1) {
    const picture = drawn(t);
    for (const [row] of columnOf(picture, X_SAME)) assert.equal(dayRows(labelsOf(picture)).filter(([at]) => at === row).length, 10, `at ${t.toFixed(1)}`);
  }
  const totals = drawn(beatOf('totals').start + 1.2);
  assert.deepEqual(totals.written.filter((entry) => entry.y > 376 && entry.y < 430).map((entry) => entry.color), [RED], 'the result as shipped comes before the result of the rule');
});

test('the final scene holds the five rows and the three results, and drawScene runs against a bare 2D context at sampled moments', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual([end.kept, end.days, end.shippedGo, end.labels, end.counts, end.decided, end.stopLine, end.shippedLine, end.ruleLine, end.practiceLine], [10, 4, 4, 40, 4, 4, 1, 1, 1, 1]);
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    const values = [now.kept, now.days, now.shippedGo, now.labels, now.counts, now.decided, now.stopLine, now.shippedLine, now.ruleLine, now.practiceLine];
    if (before) values.forEach((value, index) => assert.ok(value >= before[index] - 1e-9, `nothing is taken back at ${t}`));
    assert.ok(now.caption.length > 20);
    before = values;
  }
  const { ctx, calls, written } = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  written.length = 0;
  drawScene(ctx, scene(timeline.duration));
  for (const needed of ['fillRect', 'fillText', 'strokeRect']) assert.ok(calls.has(needed), needed);
  const texts = written.map((entry) => entry.text);
  for (const text of ['ten canary tickets, labeled again before each part of the run: is it still the same teacher?', 'a box is the label that the teacher gives one canary ticket; a red box is another label than at the start',
    'as shipped: the name is teacher-large on all 4 days, so 4 of 4 parts run, 2 of them after the canary fell under the limit', 'by the rule: the run goes on when at least 0.8 of the labels are the same; it stops before wednesday, after 2 of 4 parts',
    'practice: what changed, by pairs: refund became billing for 3, and login became order for 1', 'the same label as at the start', 'another label than at the start', 'where the run stops by the rule', 'ticket']) assert.ok(texts.includes(text), text);
  assert.deepEqual(written.filter((entry) => entry.y > 376 && entry.y < 430).map((entry) => [entry.color, entry.x, entry.y]), [[RED, X_DAY, 386], [GREEN, X_DAY, 404], [AMBER, X_DAY, 422]]);
  const key = drawn(timeline.duration);
  assert.deepEqual([key.frames.filter((frame) => frame.y === 441.5).map((frame) => [frame.color, frame.w, frame.h]), key.rects.filter((rect) => rect.y === 447).map((rect) => [rect.color, rect.w, rect.h]), written.filter((entry) => entry.y === 451).map((entry) => entry.color)],
    [[[DIM, 18, 12], [RED, 18, 12]], [[GREEN, 18, 2]], [DIM, RED, GREEN]], 'the key has a grey box, a red box, and the green line');
  assert.deepEqual([boxesOf(key).length, labelsOf(key).length, stopLinesOf(key).length, columnOf(key, X_SAME).length, columnOf(key, X_SHIPPED).length, columnOf(key, X_RULED).length], [50, 50, 1, 4, 4, 4]);
  const picture = (seconds) => { const out = drawn(seconds); return JSON.stringify([out.written, out.rects, out.frames]); };
  assert.equal(picture(timeline.duration), picture(timeline.duration + 60), 'the still picture is the frame the animation rests on');
});
