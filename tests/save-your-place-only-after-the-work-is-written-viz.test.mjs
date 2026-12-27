// The lesson animation must replay the real functions: its trace is compared
// with the fixture the Python suite derives from solution.py,
// practice_answer.py, and starter.py, its timeline must be a reading pace,
// and its scenes must stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, alive, asShipped, byTheRule, untilDone, lost, writeAll, writeOnce, intoAList, several, listed, after, cellX, placeX,
  X_NOTE, CELL, ROWS, MOMENTS, LIST, W, H } from '../scenarios/save-your-place-only-after-the-work-is-written/visuals/streamPlaceModel.js';

const at = (relative) => new URL(`../scenarios/save-your-place-only-after-the-work-is-written/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(at('stream.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(at('expected-trace.json'), 'utf8'));
const output = fs.readFileSync(at('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(at('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const endOf = (kind) => beatOf(kind).start + beatOf(kind).duration - 0.01;
const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', TRACK = '#33405c', GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const IDS = data.events.map(([key]) => key);
// A job another way: every action of a job that is never killed, as a list; a run does the actions that follow
// the place it finds, as many as it has fuel for, and the next run begins again at the batch of the saved place.
function actionsOf(events, size, placeFirst) {
  const out = [];
  for (let start = 0; start < events.length; start += size) {
    const batch = events.slice(start, start + size);
    const writes = batch.map(([key]) => ['write', key]);
    const save = [['place', start + batch.length]];
    out.push(...(placeFirst ? [...save, ...writes] : [...writes, ...save]));
  }
  return out;
}
function playedAnother(events, size, placeFirst, kills) {
  let place = 0, writes = 0;
  const stored = new Set();
  const runs = [];
  for (let fuel of [...kills, -1]) {
    const from = place;
    const todo = actionsOf(events.slice(place), size, placeFirst);
    const done = [];
    let finished = true;
    for (const [kind, value] of todo) {
      if (fuel === 0) { finished = false; break; }
      fuel -= 1;
      if (kind === 'place') { place = from + value; done.push(['place', place]); } else { stored.add(value); writes += 1; done.push(['write', value]); }
    }
    runs.push({ from, killed: !finished, actions: done });
    if (finished) break;
  }
  return { runs, place, stored: events.map(([key]) => key).filter((key) => stored.has(key)), writes };
}
function seeded(seed) {
  let state = seed;
  return () => { state = (state * 1103515245 + 12345) % 2147483648; return (Math.floor(state / 65536) % 10000 + 0.5) / 10000; };
}
// A context that writes down what is drawn: texts, filled boxes, outlined boxes, and lines.
function recorder() {
  const calls = new Set();
  const written = [], rects = [], boxes = [], lines = [];
  const state = { globalAlpha: 1 };
  let places = [];
  const ctx = new Proxy({}, {
    get: (target, name) => (name === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(name));
      if (name === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle, alpha: state.globalAlpha, align: state.textAlign });
      if (name === 'fillRect' && state.fillStyle !== BG) rects.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.fillStyle });
      if (name === 'strokeRect') boxes.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.strokeStyle, width: state.lineWidth });
      if (name === 'beginPath') places = [];
      if (name === 'moveTo' || name === 'lineTo') places.push([args[0], args[1]]);
      if (name === 'stroke' && places.length > 1) lines.push({ from: places[0], to: places[places.length - 1], color: state.strokeStyle, width: state.lineWidth });
      return undefined;
    }),
    set: (target, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written, rects, boxes, lines };
}
const drawn = (seconds, of = scene) => { const out = recorder(); drawScene(out.ctx, of(seconds)); return out; };
// Places in the picture, worked out here: the box of an event is 38 wide and 22 high; a box begins 42 units after
// the one before it, and 12 more where a new batch of four begins; the rows stand at 76, 132, and 214.
const across = (place) => 132 + 42 * place + 12 * Math.floor(place / 4);
const between = (place) => (place >= 16 ? across(15) + 38 + 6 : across(place) - (place > 0 && place % 4 === 0 ? 8 : 2));
const filled = (picture, row) => picture.rects.filter((rect) => rect.y === row && rect.w === 38 && rect.h === 22).map((rect) => [rect.x, rect.color]);
const outlined = (picture, row, color) => picture.boxes.filter((box) => box.y === row + 0.5 && box.color === color).map((box) => [box.x - 0.5, box.w + 1, box.h + 1]);
const marker = (picture, row, color) => picture.lines.filter((line) => line.color === color && line.width === 2 && line.from[1] === row + 25).map((line) => [line.from[0], line.to[0], line.to[1]]);
const kill = (picture, row) => picture.lines.filter((line) => line.color === RED && line.width === 2 && line.from[1] === row - 6).map((line) => [line.from[0], line.to[0], line.to[1]]);
const texts = (picture, test_) => picture.written.filter(test_).map((entry) => [entry.text, entry.x, entry.y, entry.color, entry.align]);
const inRow = (row) => (entry) => entry.y > row - 30 && entry.y < row + 52 && entry.x > 100;
const results = (picture) => picture.written.filter((entry) => entry.y > 376 && entry.y < 430);
const squares = (picture, y) => picture.rects.filter((rect) => rect.y === y && rect.w === 12 && rect.h === 12).map((rect) => [rect.x, rect.color]);
const listBoxes = (picture) => picture.boxes.filter((box) => box.y === 340.5).map((box) => [box.x - 0.5, box.w + 1, box.h + 1, box.color]);
const other = (changes) => { const given = { ...data, ...changes }; const traced = buildTrace(given); const line = buildTimeline(traced); return { given, traced, line, words: line.beats.map((beat) => beat.caption).join(' '), of: (seconds) => sceneAt(line, traced, given, seconds) }; };

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual([trace.shipped.runs.map((run) => [run.from, run.killed, run.actions.length]), trace.shipped.runs[0].actions, trace.shipped.lost, trace.shipped.place, trace.shipped.writes, trace.ruled.runs.map((run) => [run.from, run.killed, run.actions.length]),
    trace.ruled.runs[0].actions, trace.ruled.lost, trace.ruled.writes, trace.moments.shipped, trace.moments.ruled.every((count) => count === 0), trace.practice],
    [[[0, true, 7], [8, false, 10]], [['place', 4], ['write', 'e1'], ['write', 'e2'], ['write', 'e3'], ['write', 'e4'], ['place', 8], ['write', 'e5']], ['e6', 'e7', 'e8'], 16, 13, [[0, true, 7], [4, false, 15]],
      [['write', 'e1'], ['write', 'e2'], ['write', 'e3'], ['write', 'e4'], ['place', 4], ['write', 'e5'], ['write', 'e6']], [], 18, [4, 3, 2, 1, 0, 4, 3, 2, 1, 0, 4, 3, 2, 1, 0, 4, 3, 2, 1], true,
      { shipped: 18, answer: 16, twice: ['e5', 'e6'], list: [...IDS.slice(0, 6), ...IDS.slice(4)] }]);
  // With seeded kills: both jobs do exactly the actions of jobs played another way; the rule never loses an event,
  // and after none of its kills is an event before the saved place missing; a list gets second copies with the
  // write that shipped and none with the write of the practice answer.
  const next = seeded(1244);
  for (let round = 0; round < 120; round += 1) {
    const kills = Array.from({ length: Math.floor(next() * 6) }, () => Math.floor(next() * 12));
    const size = 1 + Math.floor(next() * 6);
    const events = data.events.slice(0, Math.floor(next() * 17));
    for (const [job, placeFirst] of [[asShipped, true], [byTheRule, false]]) {
      const mine = untilDone(job, events, kills, size);
      const wanted = playedAnother(events, size, placeFirst, kills);
      assert.deepEqual([mine.runs, mine.place, events.map(([key]) => key).filter((key) => mine.store.has(key)), mine.writes], [wanted.runs, wanted.place, wanted.stored, wanted.writes], `round ${round}: batches of ${size}, killed after ${kills}`);
    }
    const ruled = untilDone(byTheRule, events, kills, size);
    assert.deepEqual(lost(events, ruled.store), [], `the rule loses nothing, round ${round}`);
    let place = 0;
    const stored = new Set();
    for (const run of ruled.runs) {
      for (const [kind, value] of run.actions) { if (kind === 'place') place = value; else stored.add(value); }
      assert.ok(events.slice(0, place).every(([key]) => stored.has(key)), 'after a run of the rule, every event before the saved place is in the store');
    }
    assert.deepEqual(intoAList(writeOnce, events, kills, size), events, `a list with the write of the practice answer, round ${round}`);
    assert.equal(intoAList(writeAll, events, kills, size).length, ruled.writes, 'a list with the write that shipped holds every write of the rule');
  }
  const state = { place: 0, store: new Map(), writes: 0, fuel: 2 };
  const sink = [];
  writeOnce(sink, [['e1', 'first'], ['e1', 'second'], ['e2', 'first']]);
  writeOnce(sink, [['e1', 'third'], ['e3', 'x']]);
  assert.deepEqual([[alive(state), alive(state), alive(state), alive(state)], state.fuel, sink, several(1, 'action', 'actions'), several(7, 'action', 'actions'), listed([]), listed(['e8']), listed(['e5', 'e6']), listed(['e6', 'e7', 'e8']),
    [...after(trace.shipped, 7, 0).times.keys()], after(trace.shipped, 7, 0).place, after(trace.shipped, 1, 0).place, after(trace.ruled, 7, 3).times.get('e5'), after(trace.ruled, 7, 0).place, after(trace.ruled, 0, 0).place],
    [[true, true, false, false], 0, [['e1', 'first'], ['e2', 'first'], ['e3', 'x']], '1 action', '7 actions', 'none', 'e8', 'e5 and e6', 'e6, e7, and e8', ['e1', 'e2', 'e3', 'e4', 'e5'], 8, 4, 2, 4, 0]);
  // Other inputs, on which the words fall another way: a kill between two batches, a kill that loses one event, a
  // kill after the first action, and batches of eight.
  const clean = other({ killedAfter: 5 });
  const single = other({ killedAfter: 9 });
  const first = other({ killedAfter: 1 });
  const wide = other({ size: 8 });
  assert.deepEqual([clean.traced.shipped.lost, clean.traced.ruled.writes, clean.words.includes('The next run starts at 4 and writes the rest. Nothing is lost this time: the kill came between two batches.'), clean.words.includes('The next run starts at 4, and nothing is written twice. The store holds all 16 events, after 16 writes.'),
    results(drawn(999, clean.of)).map((entry) => entry.text).slice(0, 2), outlined(drawn(999, clean.of), 132, RED).length, texts(drawn(999, clean.of), (entry) => entry.text.endsWith('times')).length],
    [[], 16, true, true, ['as shipped: 16 of 16 events are in the store, and none is lost, and the place says 16', 'with the rule: 16 of 16 events are in the store, after 16 writes'], 0, 0], 'a kill between two batches loses nothing and repeats nothing, in either order');
  assert.deepEqual([single.traced.shipped.lost, single.words.includes('e8 is never written.'), single.words.includes('so e5, e6, e7, and e8 are written a second time, under their own keys.'), results(drawn(999, single.of))[0].text, single.traced.ruled.writes],
    [['e8'], true, true, 'as shipped: 15 of 16 events are in the store, e8 is lost, and the place says 16', 20], 'a kill before the last event of a batch loses one event as shipped, and repeats the whole batch with the rule');
  assert.deepEqual([first.traced.shipped.lost, first.words.includes('killed after 1 action: the place says 4, and 0 events are in the store.'), first.words.includes('Killed after 1 action: 1 event is in the store, and the place says 0.'), first.words.includes('so e1 is written a second time, under its own key.'),
    results(drawn(999, first.of))[1].text, kill(drawn(999, first.of), 132), texts(drawn(999, first.of), (entry) => entry.text.startsWith('killed after')).map((entry) => entry[0])],
    [['e1', 'e2', 'e3', 'e4'], true, true, true, 'with the rule: 16 of 16 events are in the store, after 17 writes: e1 was written twice, under its own key', [[130, 130, 156]], ['killed after 1 action', 'killed after 1 action']],
    'a kill after the first action: as shipped the whole first batch is lost, and no event is written when the job dies');
  assert.deepEqual([wide.traced.shipped.lost, wide.traced.moments.shipped.length, wide.traced.moments.shipped.filter((count) => count > 0).length, squares(drawn(999, wide.of), 292).length, outlined(drawn(999, wide.of), 76, DIM)[8][0], wide.words.includes('read in batches of 8.'), wide.words.includes('at each of 17 moments in turn: as shipped the job loses events at 16 of them')],
    [['e7', 'e8'], 17, 16, 17, 132 + 42 * 8 + 12, true, true], 'batches of eight: one wider gap in the middle, and 17 moments');
  for (const some of [clean, single, first, wide]) {
    assert.ok(!/undefined|null|NaN/.test(some.words), some.words);
    for (let t = 0; t <= some.line.duration; t += 1.7) assert.ok(drawn(t, some.of).written.every((entry) => !/undefined|null|NaN/.test(entry.text)));
  }
  assert.deepEqual([data.size, data.killedAfter, data.events.length, data.events[0], data.events[15]], [4, 7, 16, ['e1', 'login fails'], ['e16', 'report has two totals']], 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['start', 'shipped', 'again', 'rule', 'repeat', 'moments', 'practice']);
});

test('captions state the measured results, in the numbers the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['The stream: 16 events, read in batches of 4.', 'The first run is killed after 7 actions: the place says 8, and 5 events are in the store.', 'The next run starts at 8 and writes the rest. e6, e7, and e8 are never written. The place says 16, and nothing failed.',
    'Killed after 7 actions: 6 events are in the store, and the place says 4.', 'The next run starts at 4, so e5 and e6 are written a second time, under their own keys. The store holds all 16 events, after 18 writes.',
    'at each of 19 moments in turn: as shipped the job loses events at 16 of them, and with the rule at none.', '18 events in the list for 16 in the stream. An append that skips an id it already has keeps 16.']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ['16 events in batches of 4; the first run is killed after 7 actions, and the job is started again', '  13 of 16 events are in the store; lost: e6, e7, e8', '  the place says 16: nothing is left to do, and nothing failed',
    '  16 of 16 events are in the store; 18 writes, so 2 events were written twice, each under its own key', 'killed once, at each of 19 moments in turn: as shipped loses events at 16 of them, the rule at none\nOK']) assert.ok(output.includes(printed), printed);
  for (const printed of ['batches of 4, a kill, and a new start: 18 events were handed to write', '16 events are in the list, with 16 different ids']) assert.ok(practiceOutput.includes(printed), printed);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('as shipped the place runs ahead of the events that are written, and the rest of a batch is lost', () => {
  const start = drawn(endOf('start'));
  assert.deepEqual([outlined(start, 76, DIM), outlined(start, 132, TRACK), outlined(start, 214, TRACK), texts(start, (entry) => entry.y > 60 && entry.y < 376), start.rects.filter((rect) => rect.y < 430).length, start.lines.filter((line) => line.from[1] < 430).length],
    [IDS.map((key, place) => [across(place), 38, 22]), IDS.map((key, place) => [across(place), 38, 22]), IDS.map((key, place) => [across(place), 38, 22]),
      [['the stream', 28, 91, DIM, 'left'], ['as shipped', 28, 147, RED, 'left'], ['the rule', 28, 229, GREEN, 'left'], ...IDS.map((key, place) => [key, across(place) + 19, 91, DIM, 'center'])], 0, 0],
    'three rows of sixteen boxes in four batches, the ids in the stream, and nothing written yet');
  assert.deepEqual([across(0), across(3), across(4), across(15), across(4) - across(3), across(3) - across(2)], [132, 258, 312, 798, 54, 42], 'a wider gap where a batch begins');
  // After each action of the first run: the events that are written, and the place that is saved.
  const steps = [[1, 0, 4], [2, 1, 4], [5, 4, 4], [6, 4, 8], [7, 5, 8]];
  for (const [actions, written, place] of steps) {
    const moment = beatOf('shipped').start + 0.4 + 2.8 * (actions - 0.5) / 7;
    const picture = drawn(moment);
    assert.deepEqual([scene(moment).shippedFirst, filled(picture, 132), marker(picture, 132, RED), texts(picture, (entry) => entry.text.startsWith('place')).map((entry) => entry.slice(0, 4))],
      [actions, IDS.slice(0, written).map((key, index) => [across(index), TRACK]), [[between(place), between(place), 167]], [[`place ${place}`, between(place), 180, RED]]], `after ${actions} actions as shipped`);
  }
  assert.deepEqual([between(0), between(4), between(8), between(5), between(16)], [130, 304, 484, 352, 842], 'the place between two batches stands in the middle of the wider gap');
  const killed = drawn(endOf('shipped'));
  assert.deepEqual([kill(killed, 132), texts(killed, (entry) => entry.text.startsWith('killed')), filled(killed, 132).length, marker(killed, 132, RED)[0][0] > kill(killed, 132)[0][0], kill(drawn(beatOf('shipped').start + 3.3), 132).length],
    [[[between(5), between(5), 156]], [['killed after 7 actions', between(5), 110, RED, 'center']], 5, true, 0], 'the job is killed before it can write e6, and the place it has saved lies three events further on');
  const again = drawn(endOf('again'));
  assert.deepEqual([filled(again, 132).map(([x]) => x), outlined(again, 132, RED), texts(again, (entry) => inRow(132)(entry) && entry.color === RED && /^e\d+$/.test(entry.text)), marker(again, 132, RED), results(again).map((entry) => [entry.text, entry.color])],
    [[0, 1, 2, 3, 4, 8, 9, 10, 11, 12, 13, 14, 15].map(across), [5, 6, 7].map((place) => [across(place), 38, 22]), [5, 6, 7].map((place) => [IDS[place], across(place) + 19, 147, RED, 'center']), [[842, 842, 167]],
      [['as shipped: 13 of 16 events are in the store, e6, e7, and e8 are lost, and the place says 16', RED]]],
    'the second run fills the last two batches; e6, e7, and e8 stay empty and are marked in red, and the place says 16');
  assert.deepEqual(texts(again, (entry) => entry.y === 147 && entry.x > 100 && entry.color !== RED), [0, 1, 2, 3, 4, 8, 9, 10, 11, 12, 13, 14, 15].map((place) => [IDS[place], across(place) + 19, 147, INK, 'center']), 'a filled box carries the id of its event, in bright letters');
  const during = beatOf('again').start + 0.6 + 2.6 * 4.5 / 10;
  assert.deepEqual([scene(during).shippedSecond, filled(drawn(during), 132).length, marker(drawn(during), 132, RED)[0][0], outlined(drawn(during), 132, RED).length], [5, 9, between(12), 0], 'the second run begins at 8: the place says 12, and four events of the third batch are written');
  assert.deepEqual([CELL, ROWS, cellX(5, 4), cellX(8, 8), placeX(8, 4, 16), placeX(5, 4, 16), placeX(16, 4, 16), placeX(0, 4, 16)], [{ left: 132, wide: 38, step: 42, between: 12, high: 22 }, { stream: 76, shipped: 132, ruled: 214 }, across(5), 132 + 8 * 42 + 12, 484, 352, 842, 130]);
});

test('with the rule the events that are written run ahead of the place, and a kill repeats some of them', () => {
  const steps = [[1, 1, 0], [4, 4, 0], [5, 4, 4], [6, 5, 4], [7, 6, 4]];
  for (const [actions, written, place] of steps) {
    const moment = beatOf('rule').start + 0.4 + 2.8 * (actions - 0.5) / 7;
    const picture = drawn(moment);
    assert.deepEqual([scene(moment).ruleFirst, filled(picture, 214), marker(picture, 214, GREEN), texts(picture, (entry) => entry.text.startsWith('place') && entry.color === GREEN).map((entry) => entry.slice(0, 3))],
      [actions, IDS.slice(0, written).map((key, index) => [across(index), TRACK]), [[between(place), between(place), 249]], [[`place ${place}`, between(place), 262]]], `after ${actions} actions with the rule`);
  }
  const killed = drawn(endOf('rule'));
  assert.deepEqual([kill(killed, 214), texts(killed, (entry) => entry.text.startsWith('killed') && entry.y > 160), filled(killed, 214).length, marker(killed, 214, GREEN)[0][0] < kill(killed, 214)[0][0], filled(killed, 132).length],
    [[[between(6), between(6), 238]], [['killed after 7 actions', between(6), 192, RED, 'center']], 6, true, 13], 'the job is killed before it can write e7, and the place it has saved lies two events back');
  const repeat = drawn(endOf('repeat'));
  assert.deepEqual([filled(repeat, 214).map(([x]) => x), texts(repeat, (entry) => entry.text.endsWith('times')), outlined(repeat, 214, RED).length, marker(repeat, 214, GREEN), results(repeat).map((entry) => [entry.text, entry.color])[1]],
    [IDS.map((key, place) => across(place)), [4, 5].map((place) => ['2 times', across(place) + 19, 209, INK, 'center']), 0, [[842, 842, 249]], ['with the rule: 16 of 16 events are in the store, after 18 writes: e5 and e6 were written twice, under their own keys', GREEN]],
    'every box is filled; over e5 and e6 stands that they were written 2 times; nothing is red');
  const during = beatOf('repeat').start + 0.6 + 2.8 * 1.5 / 15;
  assert.deepEqual([scene(during).ruleSecond, filled(drawn(during), 214).length, texts(drawn(during), (entry) => entry.text.endsWith('times')).length, marker(drawn(during), 214, GREEN)[0][0]], [2, 6, 2, between(4)], 'the second run begins at 4 and writes e5 and e6 again: no new box, and the place still says 4');
  // At every moment: with the rule no event before the saved place is missing; as shipped there are moments at
  // which one is.
  let ahead = 0;
  for (let t = 0; t <= timeline.duration; t += 0.1) {
    const picture = drawn(t);
    for (const [row, color] of [[132, RED], [214, GREEN]]) {
      const line = marker(picture, row, color);
      if (line.length === 0) continue;
      const place = [0, 4, 8, 12, 16].find((value) => between(value) === line[0][0]);
      const xs = new Set(filled(picture, row).map(([x]) => x));
      const holes = IDS.slice(0, place).filter((key, index) => !xs.has(across(index))).length;
      if (row === 214) assert.equal(holes, 0, `with the rule, at ${t.toFixed(1)}`);
      else ahead += holes > 0 ? 1 : 0;
    }
  }
  assert.ok(ahead > 100, `as shipped the place is ahead of the store at ${ahead} of the sampled moments`);
});

test('a kill at every moment is a square, and the list of the practice variation holds two second copies', () => {
  const moments = drawn(endOf('moments'));
  assert.deepEqual([squares(moments, 292), squares(moments, 308), texts(moments, (entry) => entry.y > 276 && entry.y < 330), squares(drawn(endOf('repeat')), 292).length],
    [expected.moments.shipped.map((count, moment) => [132 + 16 * moment, count > 0 ? RED : TRACK]), expected.moments.ruled.map((count, moment) => [132 + 16 * moment, GREEN]),
      [['killed once, after each number of actions:', 28, 284, DIM, 'left'], ['as shipped', 28, 302, RED, 'left'], ['the rule', 28, 318, GREEN, 'left'], ['events are lost at 16 of 19 moments', 132 + 19 * 16 + 12, 302, RED, 'left'], ['events are lost at none', 132 + 19 * 16 + 12, 318, GREEN, 'left']], 0],
    '19 squares for what shipped, red at the 16 moments that lose events, and 19 green ones for the rule');
  assert.deepEqual([squares(moments, 292).filter(([, color]) => color === TRACK).map(([x]) => (x - 132) / 16 + 1), expected.moments.shipped.filter((count) => count > 0).length], [[5, 10, 15], 16], 'the three moments that are harmless as shipped are the ones between two batches: after 5, 10, and 15 actions');
  const some = beatOf('moments').start + 0.4 + 1.2;
  assert.deepEqual([scene(some).moments, squares(drawn(some), 292).length, squares(drawn(some), 308).length, drawn(some).written.filter((entry) => entry.text.startsWith('events are lost')).length], [10, 10, 10, 0], 'the squares come one after another, and the count after the last');
  const practice = drawn(endOf('practice'));
  assert.deepEqual([listBoxes(practice), texts(practice, (entry) => entry.y === 353), results(practice).map((entry) => [entry.text, entry.color])[2], listBoxes(drawn(endOf('moments'))).length],
    [expected.practice.list.map((key, place) => [132 + 28 * place, 26, 18, place === 6 || place === 7 ? AMBER : TRACK]), [['a list', 28, 353, AMBER, 'left'], ...expected.practice.list.map((key, place) => [key, 132 + 28 * place + 13, 353, place === 6 || place === 7 ? AMBER : DIM, 'center'])],
      ['practice: in a list a repeat is a second copy, 18 events for 16; an append that skips a known id keeps 16', AMBER], 0],
    '18 boxes in the list: e5 and e6 stand in it a second time, in amber');
  const part = beatOf('practice').start + 0.4 + 0.9;
  assert.deepEqual([scene(part).practiceCells, listBoxes(drawn(part)).length, listBoxes(drawn(part)).filter((box) => box[3] === AMBER).length, results(drawn(part)).length], [8, 8, 2, 2], 'the list fills from the left, and its result comes when it is whole');
  assert.deepEqual([MOMENTS, LIST, 132 + 18 * 28 < W, 132 + 19 * 16 + 12 + 35 * 6.3 * 1.1 < W], [{ left: 132, top: 292, side: 12, step: 16 }, { left: 132, top: 340, wide: 26, step: 28, high: 18 }, true, true]);
});

test('the steps come in order: the stream, the first run as shipped, its second run, the first run with the rule, its second run, and the moments', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where = `at ${t.toFixed(2)}`;
    assert.ok([now.shippedFirst, now.shippedSecond, now.ruleFirst, now.ruleSecond, now.moments, now.practiceCells].every((count) => Number.isInteger(count) && count >= 0), where);
    assert.ok(now.shippedFirst <= 7 && now.shippedSecond <= 10 && now.ruleFirst <= 7 && now.ruleSecond <= 15 && now.moments <= 19 && now.practiceCells <= 18, where);
    if (now.shippedFirst > 0) assert.equal(now.stream, 1, where);
    if (now.shippedKill > 0) assert.equal(now.shippedFirst, 7, where);
    if (now.shippedSecond > 0) assert.equal(now.shippedKill, 1, where);
    if (now.shippedLost > 0) assert.equal(now.shippedSecond, 10, where);
    if (now.shippedLine > 0) assert.equal(now.shippedLost, 1, where);
    if (now.ruleFirst > 0) assert.equal(now.shippedLine, 1, where);
    if (now.ruleKill > 0) assert.equal(now.ruleFirst, 7, where);
    if (now.ruleSecond > 0) assert.equal(now.ruleKill, 1, where);
    if (now.ruleLine > 0) assert.equal(now.ruleSecond, 15, where);
    if (now.moments > 0) assert.equal(now.ruleLine, 1, where);
    if (now.momentsNote > 0) assert.equal(now.moments, 19, where);
    if (now.practiceCells > 0) assert.equal(now.momentsNote, 1, where);
    if (now.practiceLine > 0) assert.equal(now.practiceCells, 18, where);
  }
  // At every moment the picture agrees with itself: a filled box for every event that the actions so far have
  // written, a place only for a job that has acted, a kill only for a run that has been killed, and each mark only
  // with its step.
  for (let t = 0; t <= timeline.duration; t += 0.1) {
    const picture = drawn(t);
    const now = scene(t);
    const where = `at ${t.toFixed(1)}`;
    assert.deepEqual([filled(picture, 132).length, filled(picture, 214).length], [after(trace.shipped, now.shippedFirst, now.shippedSecond).times.size, after(trace.ruled, now.ruleFirst, now.ruleSecond).times.size], where);
    assert.deepEqual([marker(picture, 132, RED).length, marker(picture, 214, GREEN).length], [now.shippedFirst > 0 ? 1 : 0, now.ruleFirst > 0 ? 1 : 0], where);
    assert.deepEqual([kill(picture, 132).length, kill(picture, 214).length], [now.shippedKill > 0 ? 1 : 0, now.ruleKill > 0 ? 1 : 0], where);
    assert.equal(outlined(picture, 132, RED).length, now.shippedLost > 0 ? 3 : 0, where);
    assert.deepEqual([squares(picture, 292).length, squares(picture, 308).length, listBoxes(picture).length], [now.moments, now.moments, now.practiceCells], where);
    assert.equal(results(picture).length, (now.shippedLine > 0 ? 1 : 0) + (now.ruleLine > 0 ? 1 : 0) + (now.practiceLine > 0 ? 1 : 0), where);
  }
  assert.deepEqual([results(drawn(endOf('rule'))).map((entry) => entry.color), results(drawn(endOf('moments'))).map((entry) => entry.color), results(drawn(endOf('shipped'))).length], [[RED], [RED, GREEN], 0], 'the result as shipped comes before the result of the rule, and the practice variation waits for its own step');
});

test('the final scene holds the stream, both stores, the moments, the list, and the three results, and drawScene runs against a bare 2D context at sampled moments', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  const fields = (now) => [now.stream, now.shippedFirst, now.shippedKill, now.shippedSecond, now.shippedLost, now.shippedLine, now.ruleFirst, now.ruleKill, now.ruleSecond, now.ruleLine, now.moments, now.momentsNote, now.practiceCells, now.practiceLine];
  assert.deepEqual(fields(end), [1, 7, 1, 10, 1, 1, 7, 1, 15, 1, 19, 1, 18, 1]);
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
  for (const needs of ['fillRect', 'fillText', 'strokeRect', 'stroke', 'moveTo', 'lineTo']) assert.ok(calls.has(needs), needs);
  const said = written.map((entry) => entry.text);
  for (const text of ['a job reads a stream, writes to a store, and saves its place: which comes first?', 'a box is an event; a filled box is in the store; the short line under a row is the place that is saved',
    'as shipped: 13 of 16 events are in the store, e6, e7, and e8 are lost, and the place says 16', 'with the rule: 16 of 16 events are in the store, after 18 writes: e5 and e6 were written twice, under their own keys',
    'practice: in a list a repeat is a second copy, 18 events for 16; an append that skips a known id keeps 16', 'an event in the store', 'an event that was lost', 'the place that is saved', 'a kill', 'practice: a second copy']) assert.ok(said.includes(text), text);
  assert.deepEqual(written.filter((entry) => entry.y > 376 && entry.y < 430).map((entry) => [entry.color, entry.x, entry.y]), [[RED, X_NOTE, 386], [GREEN, X_NOTE, 404], [AMBER, X_NOTE, 422]]);
  const last = drawn(timeline.duration);
  assert.deepEqual([last.rects.filter((rect) => rect.y > 430).map((rect) => [rect.x, rect.y, rect.w, rect.h, rect.color]), last.boxes.filter((box) => box.y > 430).map((box) => [box.x, box.y, box.w, box.h, box.color]), last.lines.filter((line) => line.from[1] > 430).map((line) => [line.from, line.to, line.color, line.width]),
    last.written.filter((entry) => entry.y === 451).map((entry) => [entry.text, entry.x, entry.color])],
    [[[29, 441, 16, 11, TRACK]], [[210.5, 441.5, 15, 10, RED], [662.5, 441.5, 15, 10, AMBER]], [[[404, 441], [404, 452], INK, 2], [[590, 441], [590, 452], RED, 2]],
      [['an event in the store', 52, DIM], ['an event that was lost', 233, DIM], ['the place that is saved', 413, DIM], ['a kill', 599, DIM], ['practice: a second copy', 685, DIM]]], 'the key');
  assert.deepEqual([last.written.filter((entry) => entry.y < 60).map((entry) => [entry.x, entry.y, entry.color]), last.written.every((entry) => entry.alpha === 1), 685 + 23 * 6.3 * 1.1 < W, 842 + 4 * 6.3 * 1.1 < W], [[[28, 30, INK], [28, 50, DIM]], true, true, true]);
  const picture = (seconds) => { const out = drawn(seconds); return JSON.stringify([out.written, out.rects, out.boxes, out.lines]); };
  assert.equal(picture(timeline.duration), picture(timeline.duration + 60), 'the still picture is the frame the animation rests on');
});
