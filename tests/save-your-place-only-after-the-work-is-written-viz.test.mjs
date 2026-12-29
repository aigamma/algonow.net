// The lesson animation must replay the real functions: its trace is compared
// with the fixture the Python suite derives from solution.py,
// practice_answer.py, and starter.py, its timeline must be a reading pace,
// and its scenes must stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, alive, asShipped, byTheRule, untilDone, lost, writeAll, writeOnce, intoAList, several, listed, after, cellX, placeX,
  X_NOTE, CELL, ROWS, MOMENTS, LIST, W, H, ACT } from '../scenarios/save-your-place-only-after-the-work-is-written/visuals/streamPlaceModel.js';
import { DROP, CLOSE_IN, RING_CLOSE, RING_HOLD, RING_FADE } from '../src/viz/lessonMotion.js';
import { near as within, frame } from './helpers/lesson-motion.mjs';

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
// The scene without its motion: every part as the fields of the scene give it, as a reader who has turned motion off
// sees it at every moment, and as every step ends.
const resting = (seconds, of = scene) => ({ ...of(seconds), motion: undefined });
const drawn = (seconds, of = scene) => { const out = recorder(); drawScene(out.ctx, resting(seconds, of)); return out; };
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
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, resting(t));
  written.length = 0;
  drawScene(ctx, resting(timeline.duration));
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

// ---------------------------------------------------------------- motion

const movingAt = (seconds, of = scene) => frame(W, H, of, drawScene, seconds);
const restingAt = (seconds, of = scene) => frame(W, H, (moment) => resting(moment, of), drawScene, seconds);
const when = (kind, local, line = timeline) => line.beats.find((beat) => beat.kind === kind).start + local;
// Every 0.02 s of a step, and its very last moment: the picture in motion and the picture at rest.
const momentsIn = (beat, of = scene) => {
  const out = [];
  const add = (t) => out.push([t, movingAt(t, of), restingAt(t, of)]);
  for (let t = beat.start; t < beat.start + beat.duration - 1e-6; t += 0.02) add(t);
  add(beat.start + beat.duration - 1e-6);
  return out;
};
const oneWay = (values, what) => values.forEach((value, step) => step === 0 || assert.ok(value >= values[step - 1] - 1e-9, `${what} only goes one way`));
// One part through the moments of a step, where it is drawn.
const track = (moments, pick) => moments.map(([t, picture]) => [t, pick(picture)]).filter(([, item]) => item !== undefined);
// Values that go one way to `to`, slowly at first and at the end, with no jump, the last of them `soon` seconds after
// the first. Gives when they started.
const eased = (items, values, to, what, soon) => {
  const steps = values.slice(1).map((value, k) => Math.abs(value - values[k])), peak = steps.indexOf(Math.max(...steps));
  steps.forEach((step, k) => k === 0 || assert.ok(k <= peak ? step >= steps[k - 1] - 1e-9 : step <= steps[k - 1] + 1e-9, `${what} moves smoothly, with no jump`));
  assert.ok(steps[0] < steps[peak] / 2, `${what} starts slowly, as an eased run does, and not at an even pace`);
  // The moments are 0.02 s apart: the first and the last may each come up to one of them late.
  assert.ok(within(items[values.findIndex((value) => within(value, to))][0] - items[0][0], soon, 0.03), `${what} takes ${soon} seconds`);
  return items[0][0];
};
// A text that rises DROP px into its place at `y` as it fades in, in `soon` seconds. Gives when it came.
const rises = (items, y, what, soon) => {
  const values = items.map(([, item]) => item.y), alphas = items.map(([, item]) => item.alpha);
  assert.ok(values.length > 0, `${what} is drawn`);
  oneWay(values.map((value) => -value), what);
  oneWay(alphas, `${what}, fading in`);
  assert.ok(alphas[0] < 0.2 && alphas.at(-1) === 1 && new Set(values.map((value) => value.toFixed(2))).size >= 5 && within(values[0], y + DROP, 1) && within(values.at(-1), y), `${what} rises from ${y + DROP} to ${y} as it fades in`);
  return eased(items, values, y, what, soon);
};
// A value that goes one way from `from` to `to` in `soon` seconds, eased (a width that grows, a place that glides).
// An eased run barely moves in its first 0.02 s: the first moment at which it is drawn is within 1 px of its start.
// Gives when it started.
const goes = (items, from, to, what, soon) => {
  const values = items.map(([, value]) => value), sign = to >= from ? 1 : -1;
  assert.ok(values.length > 0, `${what} is drawn`);
  oneWay(values.map((value) => sign * value), what);
  assert.ok(Math.abs(values[0] - from) < 1 && within(values.at(-1), to) && new Set(values.map((value) => value.toFixed(2))).size >= 5, `${what} goes from ${from} to ${to}, not from ${values[0]}`);
  return eased(items, values.map((value) => sign * value), sign * to, what, soon);
};
const textAt = (text, x, y) => (picture) => picture.texts.find((item) => item.alpha > 0 && item.text === text && within(item.x, x) && item.y >= y - 1e-9 && item.y <= y + DROP + 1e-9);
const soonAs = (t, kind, local, line = timeline) => assert.ok(within(t, when(kind, local, line), 0.03), `at ${local} seconds into ${kind}, not at ${t}`);
// Whatever does not move in a step is drawn as at rest: every text, box and path for which `moves` is false.
const still = (moments, moves = () => false) => {
  const kept = (picture) => JSON.stringify(['texts', 'rects', 'strokes', 'paths'].map((kind) => picture[kind].filter((item) => !moves(item, kind))));
  for (const [t, moving, rest] of moments) assert.equal(kept(moving), kept(rest), `what does not move is drawn as at rest at ${t.toFixed(2)}`);
};
// A ring is a stroked rectangle; the lines of the picture (the place, a kill, and those of the key) stand upright.
const isRing = (item, kind) => kind === 'paths' && item.kind === 'stroke' && item.box[2] - item.box[0] > 1;
const ringPaths = (picture) => picture.paths.filter((item) => isRing(item, 'paths'));
// The ring drawn around [x, y, w, h], if one is: a ring with the middle of that box.
const ringAround = ([x, y, w, h]) => (picture) => ringPaths(picture).find((item) => within(item.box[0] + item.box[2], 2 * x + w) && within(item.box[1] + item.box[3], 2 * y + h));
// Rings [box, moment, colour], each from its moment in the step that begins at `start`: it closes from CLOSE_IN px out in
// RING_CLOSE seconds, holds, fades, and is gone RING_HOLD + RING_FADE seconds after it came; and at every moment there
// are as many rings as have come and are not yet gone.
const ringsOn = (moments, expected_, start, what) => {
  for (const [[x, y, w, h], local, color] of expected_) {
    const from_ = start + local, rings = track(moments, ringAround([x, y, w, h]));
    assert.ok(rings.length > 0 && rings.every(([, item]) => item.color === color), `${what}: a ring of ${color} around ${[x, y, w, h]}`);
    assert.ok(within(rings[0][0], from_, 0.03), `${what}: the ring comes at ${from_}, not at ${rings[0][0]}`);
    for (const [t, item] of rings) {
      const [x0, y0, x1, y1] = item.box, out = x - x0;
      assert.ok(out >= -1e-9 && out <= CLOSE_IN + 1e-9 && within(y0, y - out) && within(x1, x + w + out) && within(y1, y + h + out), `${what}: the ring is around its box at ${t.toFixed(2)}`);
    }
    const outs = rings.map(([, item]) => x - item.box[0]), alphas = rings.map(([, item]) => item.alpha);
    oneWay(outs.map((out) => -out), 'the ring closing in');
    assert.ok(within(outs[0], CLOSE_IN, 0.5) && within(rings.find(([, item]) => within(x - item.box[0], 0))[0] - rings[0][0], RING_CLOSE, 0.03), `${what}: it closes from 6 px out in 0.3 seconds`);
    oneWay(alphas.map((alpha) => -alpha), 'the ring fading');
    const gone = from_ + RING_HOLD + RING_FADE;
    assert.ok(alphas[0] === 1 && rings.at(-1)[0] < gone && rings.at(-1)[0] > gone - 0.03, `${what}: it is gone 0.75 seconds after it came`);
  }
  for (const [t, picture] of moments) {
    const live = expected_.map(([, local]) => t - start - local);
    if (live.some((since) => Math.abs(since) < 1e-6 || Math.abs(since - RING_HOLD - RING_FADE) < 1e-6)) continue;
    assert.equal(ringPaths(picture).length, live.filter((since) => since > 0 && since < RING_HOLD + RING_FADE).length, `${what}: as many rings as have come and are not gone at ${t.toFixed(2)}`);
  }
};
// The rings of a step, worked out apart from the model from the actions and the moments of the trace, each around a box
// or a run of boxes, 2 px out: red, 3.5 seconds into the first run as shipped, on the events that the place it saved is
// past but that it never wrote; white, 3.5 seconds into the first run with the rule, on the events that it wrote past
// the place it saved; white on each moment at which a kill as shipped loses nothing, the i-th of n at 0.4 + 2.4 i / n
// seconds into the step of the moments; and amber on each second copy in the list of the practice, the p-th of n at
// 0.4 + 2.2 p / n seconds.
const ringsOf = (traced, kind) => {
  const { size, events } = traced, ids = events.map(([key]) => key);
  const xAt = (place) => 132 + 42 * place + 12 * Math.floor(place / size);
  const span = (from, to, row) => [xAt(from) - 2, row - 2, xAt(to - 1) + 38 - xAt(from) + 4, 26];
  // After the first run of a job: the place it saved, and the place after the last event that it wrote.
  const firstRun = (result) => {
    let place = 0, next = 0;
    for (const [what, value] of result.runs[0].actions) if (what === 'place') place = value; else next = ids.indexOf(value) + 1;
    return { place, next, killed: result.runs[0].killed };
  };
  if (kind === 'shipped') { const { place, next, killed } = firstRun(traced.shipped); return killed && next < place ? [[span(next, place, 132), 3.5, RED]] : []; }
  if (kind === 'rule') { const { place, next, killed } = firstRun(traced.ruled); return killed && place < next ? [[span(place, next, 214), 3.5, INK]] : []; }
  if (kind === 'moments') return traced.moments.shipped.flatMap((count, i, all) => (count === 0 ? [[[132 + 16 * i - 2, 290, 16, 16], 0.4 + 2.4 * i / all.length, INK]] : []));
  if (kind === 'practice') return traced.practice.list.flatMap((key, p, all) => (all.slice(0, p).includes(key) ? [[[132 + 28 * p - 2, 338, 30, 22], 0.4 + 2.2 * p / all.length, AMBER]] : []));
  return [];
};
const LINES = { shipped: 'as shipped: 13 of 16 events are in the store, e6, e7, and e8 are lost, and the place says 16', rule: 'with the rule: 16 of 16 events are in the store, after 18 writes: e5 and e6 were written twice, under their own keys',
  practice: 'practice: in a list a repeat is a second copy, 18 events for 16; an append that skips a known id keeps 16' };
const band = (item, y) => item.y >= y - 1e-9 && item.y <= y + DROP + 1e-9;
// Each action of a run with its moment: the k-th of n actions of a run at from + over k / n seconds into its step.
const scheduled = (run, from, over) => run.actions.map((act, k) => [act, from + over * k / run.actions.length]);
// An upright line of a colour from `top` down: the place under a store (25 px under its row), or a kill (6 px over it).
const lineAt = (picture, color, top) => picture.paths.find((item) => item.kind === 'stroke' && item.color === color && item.box[0] === item.box[2] && within(item.box[1], top));
// An event that is written glides down from the stream into the store at `row` in ACT seconds as it fades in, its box
// with its id, 15 px under its top. Written a second time, a copy of it glides down onto its box, which stays.
const glides = (moments, key, place, row, again, kind, local, line = timeline) => {
  const labels = (picture) => picture.texts.filter((item) => item.text === key && item.color === INK && item.x === across(place) + 19 && item.alpha > 0 && !(row === 214 && item.y === 147));
  const moving = (picture) => labels(picture).find((item) => item.y < row + 15 - 1e-9);
  const items = track(moments, moving);
  assert.ok(items.length > 0, `${key} glides into the store at ${row}`);
  const landed = moments.find(([t, picture]) => t > items.at(-1)[0] && !moving(picture));
  items.push([landed[0], labels(landed[1]).find((item) => item.y === row + 15)]);
  soonAs(goes(items.map(([t, item]) => [t, item.y]), 91, row + 15, `${key} gliding into the store at ${row}`, ACT), kind, local, line);
  oneWay(items.map(([, item]) => item.alpha), `${key}, fading in`);
  assert.ok(items[0][1].alpha < 0.2 && items.at(-1)[1].alpha === 1, `${key} fades in as it glides`);
  // It fades in at an even pace over the ACT seconds of its glide: as solid as the glide is far along in time.
  for (const [t, item] of items) assert.ok(within(item.alpha, Math.min(1, (t - when(kind, local, line)) / ACT), 1e-6), `${key} is as solid as its glide is far along at ${t.toFixed(2)}`);
  for (const [t, picture] of moments) {
    const item = moving(picture);
    if (item) assert.ok(picture.rects.some((rect) => rect.color === TRACK && rect.w === 38 && rect.h === 22 && rect.x === across(place) && within(rect.y, item.y - 15, 1e-6) && rect.alpha === item.alpha), `${key}: its box glides with its id at ${t.toFixed(2)}`);
  }
  const before = moments.filter(([t]) => t < items[0][0]), during = moments.filter(([t]) => t >= items[0][0] && t <= landed[0]);
  if (again) assert.ok(during.every(([, picture]) => labels(picture).some((item) => item.y === row + 15 && item.alpha === 1)), `${key}: its box stays in the store while a copy of it glides down`);
  else assert.ok(before.every(([, picture]) => labels(picture).length === 0), `${key}: not in the store before it is written`);
};
// The place under a store glides from where the save before it put it to where this save puts it, in ACT seconds
// from the save, and its words go with it and say the new place.
const saves = (moments, row, color, fromPlace, toPlace, kind, local, line = timeline) => {
  const start = when(kind, local, line), during = moments.filter(([t]) => t >= start - 1e-9 && t <= start + ACT + 0.05);
  soonAs(goes(track(during, (picture) => lineAt(picture, color, row + 25)?.box[0]), between(fromPlace), between(toPlace), `the place under ${row} gliding from ${fromPlace} to ${toPlace}`, ACT), kind, local, line);
  for (const [t, picture] of during) {
    const mark = lineAt(picture, color, row + 25), words = picture.texts.find((item) => item.text.startsWith('place') && item.color === color && item.alpha > 0);
    if (mark && mark.alpha > 0) assert.ok(words && within(words.x, mark.box[0]) && words.alpha === mark.alpha && band(words, row + 48), `the words of the place go with it at ${t.toFixed(2)}`);
    if (t > start + 0.001) assert.equal(words.text, `place ${toPlace}`, `the words say the new place at ${t.toFixed(2)}`);
  }
};
// The place comes in with the first action of a job: its line fades in, and its words rise in, ACT seconds from `local`.
const comes = (moments, row, color, kind, local) => {
  const marks = track(moments, (picture) => lineAt(picture, color, row + 25)), alphas = marks.map(([, item]) => item.alpha);
  oneWay(alphas, 'the place fading in');
  assert.ok(alphas.find((alpha) => alpha > 0) < 0.2 && alphas.at(-1) === 1, 'the place fades in');
  const words = track(moments, (picture) => picture.texts.find((item) => item.text.startsWith('place') && item.color === color && item.alpha > 0));
  soonAs(rises(words, row + 48, `the words of the place under ${row}`, ACT), kind, local);
  for (const [t, picture] of moments) {
    const mark = lineAt(picture, color, row + 25), item = picture.texts.find((one) => one.text.startsWith('place') && one.color === color && one.alpha > 0);
    if (item) assert.ok(within(item.x, mark.box[0]) && item.alpha === mark.alpha, `the words of the place stand on its line at ${t.toFixed(2)}`);
  }
};
// A kill grows down from 6 px over the store to 2 px under it as it fades in, in 0.5 seconds from 3.4 seconds.
const cuts = (moments, row, x, kind) => {
  const items = track(moments, (picture) => lineAt(picture, RED, row - 6));
  assert.ok(items.length > 0 && items.every(([, item]) => item.box[0] === x), `the kill under ${row} stands at ${x}`);
  soonAs(goes(items.map(([t, item]) => [t, item.box[3]]), row - 6, row + 24, `the kill under ${row} growing down`, 0.5), kind, 3.4);
  oneWay(items.map(([, item]) => item.alpha), 'the kill fading in');
};
const written = (item, kind, rows) => kind === 'rects' && item.color === TRACK && item.w === 38 && !rows.includes(item.y);
const moved = (row) => (item, kind) => isRing(item, kind) || (kind === 'paths' && item.box[1] < 430 && (row === 132 ? item.box[1] < 200 : item.box[1] > 200))
  || written(item, kind, row === 132 ? [214] : [132]) || (kind === 'texts' && ((item.color === INK && item.align === 'center' && item.y >= 91 - 1e-9 && item.y <= row + 15 + 1e-9 && !(row === 214 && item.y === 147))
    || (item.text.startsWith('place') && (row === 132 ? item.y < 200 : item.y > 200)) || (item.text.startsWith('killed') && (row === 132 ? item.y < 120 : item.y > 180))));

test('in motion the stream and the two empty stores rise into place as they fade in, with their names and the ids of the events', () => {
  assert.deepEqual([ACT, DROP, CLOSE_IN, RING_CLOSE, RING_HOLD + RING_FADE], [0.3, 8, 6, 0.3, 0.75],
    'an action moves in 0.3 seconds; a text rises 8 px; a ring closes from 6 px out in 0.3 seconds and is gone after 0.75');
  const moments = momentsIn(beatOf('start'));
  for (const [text, y] of [['the stream', 91], ['as shipped', 147], ['the rule', 229]]) soonAs(rises(track(moments, textAt(text, 28, y)), y, text, 0.6), 'start', 0.3);
  IDS.forEach((key, place) => soonAs(rises(track(moments, textAt(key, across(place) + 19, 91)), 91, `the id ${key}`, 0.6), 'start', 0.3));
  for (const [t, picture] of moments) {
    const name = textAt('the stream', 28, 91)(picture), boxes = picture.strokes.filter((item) => item.w === 37 && item.h === 21);
    if (name) assert.ok(boxes.length === 48 && [[76, DIM], [132, TRACK], [214, TRACK]].every(([row, color]) => IDS.every((key, place) => boxes.some((item) => item.x === across(place) + 0.5 && within(item.y, row + 0.5 + name.y - 91, 1e-6) && item.color === color && item.alpha === name.alpha))),
      `the boxes of the three rows rise with the names at ${t.toFixed(2)}`);
  }
  assert.ok(moments.every(([, picture]) => ringPaths(picture).length === 0) && ringsOf(trace, 'start').length === 0, 'no ring while the stream comes in');
  still(moments, (item, kind) => (kind === 'strokes' && item.w === 37 && item.h === 21) || (kind === 'texts' && [91, 147, 229].some((y) => band(item, y))));
});

test('in motion each write as shipped glides down from the stream into the store as it fades in, the place comes in with the first save and glides to where each save puts it, the kill grows down, and a red ring closes on the events that the place is past but that were never written', () => {
  const moments = momentsIn(beatOf('shipped'));
  let before = 0;
  for (const [[what, value], local] of scheduled(trace.shipped.runs[0], 0.4, 2.8)) {
    if (what === 'write') glides(moments, value, IDS.indexOf(value), 132, false, 'shipped', local);
    else { saves(moments, 132, RED, before, value, 'shipped', local); before = value; }
  }
  comes(moments, 132, RED, 'shipped', 0.4);
  cuts(moments, 132, between(5), 'shipped');
  soonAs(rises(track(moments, textAt('killed after 7 actions', between(5), 110)), 110, 'killed after 7 actions', 0.5), 'shipped', 3.4);
  const red = ringsOf(trace, 'shipped');
  assert.deepEqual(red, [[[352, 130, 126, 26], 3.5, RED]], 'e6, e7, and e8, which the place 8 is past and which were never written');
  ringsOn(moments, red, beatOf('shipped').start, 'the place as shipped');
  still(moments, moved(132));
});

test('in motion the second run as shipped writes the rest as each event glides down, the place glides on from 8, the events that were lost rise in, in red, and the line as shipped rises in', () => {
  const moments = momentsIn(beatOf('again'));
  let before = 8;
  for (const [[what, value], local] of scheduled(trace.shipped.runs[1], 0.6, 2.6)) {
    if (what === 'write') glides(moments, value, IDS.indexOf(value), 132, false, 'again', local);
    else { saves(moments, 132, RED, before, value, 'again', local); before = value; }
  }
  for (const key of expected.shipped.lost) {
    const place = IDS.indexOf(key), items = track(moments, textAt(key, across(place) + 19, 147));
    soonAs(rises(items, 147, `${key}, lost`, 0.5), 'again', 3.4);
    for (const [t, picture] of moments) {
      const item = textAt(key, across(place) + 19, 147)(picture);
      if (item && item.color === RED) assert.ok(picture.strokes.some((one) => one.color === RED && one.x === across(place) + 0.5 && within(one.y, item.y - 15 + 0.5, 1e-6) && one.alpha === item.alpha), `the box of ${key} rises with its id at ${t.toFixed(2)}`);
    }
  }
  soonAs(rises(track(moments, textAt(LINES.shipped, 28, 386)), 386, 'the line as shipped', 0.5), 'again', 3.9);
  assert.ok(moments.every(([, picture]) => ringPaths(picture).length === 0) && ringsOf(trace, 'again').length === 0, 'no ring in the second run as shipped');
  const lost = moved(132);
  still(moments, (item, kind) => lost(item, kind) || (kind === 'strokes' && item.color === RED && item.w === 37) || (kind === 'texts' && ((item.color === RED && band(item, 147)) || band(item, 386))));
});

test('in motion each write with the rule glides down from the stream into its store, the place comes in at 0 with the first write and glides to 4 with the save, the kill grows down, and a white ring closes on e5 and e6, which the run wrote past its place', () => {
  const moments = momentsIn(beatOf('rule'));
  let before = 0;
  for (const [[what, value], local] of scheduled(trace.ruled.runs[0], 0.4, 2.8)) {
    if (what === 'write') glides(moments, value, IDS.indexOf(value), 214, false, 'rule', local);
    else { saves(moments, 214, GREEN, before, value, 'rule', local); before = value; }
  }
  comes(moments, 214, GREEN, 'rule', 0.4);
  assert.ok(moments.every(([t, picture]) => t > when('rule', 0.4 + 2.8 * 4 / 7) || !lineAt(picture, GREEN, 239) || lineAt(picture, GREEN, 239).box[0] === between(0)), 'the place stands at 0 until the save');
  cuts(moments, 214, between(6), 'rule');
  soonAs(rises(track(moments, textAt('killed after 7 actions', between(6), 192)), 192, 'killed after 7 actions', 0.5), 'rule', 3.4);
  const white = ringsOf(trace, 'rule');
  assert.deepEqual(white, [[[310, 212, 84, 26], 3.5, INK]], 'e5 and e6, which the run wrote past the place 4');
  ringsOn(moments, white, beatOf('rule').start, 'the place with the rule');
  still(moments, moved(214));
});

test('in motion the second run with the rule writes e5 and e6 again, as a copy of each glides down onto its box and its count rises in, writes the rest, the place glides on from 4, and the line of the rule rises in', () => {
  const moments = momentsIn(beatOf('repeat'));
  const first = new Set(trace.ruled.runs[0].actions.filter(([what]) => what === 'write').map(([, key]) => key));
  let before = 4, again = 0;
  for (const [[what, value], local] of scheduled(trace.ruled.runs[1], 0.6, 2.8)) {
    if (what === 'write') {
      glides(moments, value, IDS.indexOf(value), 214, first.has(value), 'repeat', local);
      if (first.has(value)) { soonAs(rises(track(moments, textAt('2 times', across(IDS.indexOf(value)) + 19, 209)), 209, `2 times over ${value}`, ACT), 'repeat', local); again += 1; }
    } else { saves(moments, 214, GREEN, before, value, 'repeat', local); before = value; }
  }
  assert.equal(again, 2, 'e5 and e6 are written again');
  soonAs(rises(track(moments, textAt(LINES.rule, 28, 404)), 404, 'the line of the rule', 0.5), 'repeat', 3.8);
  assert.ok(moments.every(([, picture]) => ringPaths(picture).length === 0) && ringsOf(trace, 'repeat').length === 0, 'no ring in the second run with the rule');
  const run = moved(214);
  still(moments, (item, kind) => run(item, kind) || (kind === 'texts' && (item.text === '2 times' || band(item, 404))));
});

test('in motion the squares of each moment grow from their middle, one after another, the words rise in with the first, a white ring closes on each moment at which a kill as shipped loses nothing as its square comes, and the counts rise in', () => {
  const moments = momentsIn(beatOf('moments'));
  const square = (i, y) => (picture) => picture.rects.find((rect) => rect.w === rect.h && rect.w <= 12 && within(rect.x + rect.w / 2, 132 + 16 * i + 6) && within(rect.y + rect.h / 2, y + 6));
  expected.moments.shipped.forEach((count, i, all) => {
    soonAs(goes(track(moments, (picture) => square(i, 292)(picture)?.w), 0, 12, `the square of moment ${i + 1} as shipped`, ACT), 'moments', 0.4 + 2.4 * i / all.length);
    for (const [t, picture] of moments) {
      const one = square(i, 292)(picture), two = square(i, 308)(picture);
      assert.ok(Boolean(one) === Boolean(two) && (!one || (one.w === two.w && one.color === (count > 0 ? RED : TRACK) && two.color === GREEN)), `the two squares of moment ${i + 1} grow together at ${t.toFixed(2)}`);
    }
  });
  for (const [text, y] of [['killed once, after each number of actions:', 284], ['as shipped', 302], ['the rule', 318]]) soonAs(rises(track(moments, textAt(text, 28, y)), y, text, ACT), 'moments', 0.4);
  const harmless = ringsOf(trace, 'moments');
  assert.deepEqual(harmless.map(([box, local, color]) => [box, Math.round(local * 1000) / 1000, color]), [[[194, 290, 16, 16], 0.905, INK], [[274, 290, 16, 16], 1.537, INK], [[354, 290, 16, 16], 2.168, INK]], 'the kills after 5, 10, and 15 actions, between two batches');
  ringsOn(moments, harmless, beatOf('moments').start, 'the harmless moments');
  for (const [text, y] of [['events are lost at 16 of 19 moments', 302], ['events are lost at none', 318]]) soonAs(rises(track(moments, textAt(text, 448, y)), y, text, 0.5), 'moments', 3.0);
  still(moments, (item, kind) => isRing(item, kind) || (kind === 'rects' && item.w === item.h && item.w <= 12) || (kind === 'texts' && item.y > 276 && item.y < 330));
});

test('in motion each cell of the list rises into place as it fades in, one after another, the words rise in with the first, an amber ring closes on each second copy as it comes, and the line of the practice rises in', () => {
  const moments = momentsIn(beatOf('practice'));
  expected.practice.list.forEach((key, p, all) => {
    const x = 132 + 28 * p, items = track(moments, textAt(key, x + 13, 353));
    soonAs(rises(items, 353, `cell ${p + 1}, ${key}`, ACT), 'practice', 0.4 + 2.2 * p / all.length);
    for (const [t, picture] of moments) {
      const item = textAt(key, x + 13, 353)(picture);
      if (item) assert.ok(picture.strokes.some((one) => one.x === x + 0.5 && within(one.y, item.y - 13 + 0.5, 1e-6) && one.w === 25 && one.alpha === item.alpha && one.color === (all.indexOf(key) === p ? TRACK : AMBER)), `the box of cell ${p + 1} rises with its id at ${t.toFixed(2)}`);
    }
  });
  soonAs(rises(track(moments, textAt('a list', 28, 353)), 353, 'a list', ACT), 'practice', 0.4);
  const copies = ringsOf(trace, 'practice');
  assert.deepEqual(copies.map(([box, local, color]) => [box, Math.round(local * 1000) / 1000, color]), [[[298, 338, 30, 22], 1.133, AMBER], [[326, 338, 30, 22], 1.256, AMBER]], 'the second copies of e5 and e6');
  ringsOn(moments, copies, beatOf('practice').start, 'the practice');
  soonAs(rises(track(moments, textAt(LINES.practice, 28, 422)), 422, 'the line of the practice', 0.5), 'practice', 3.0);
  still(moments, (item, kind) => isRing(item, kind) || (kind === 'strokes' && item.w === 25) || (kind === 'texts' && (band(item, 353) || band(item, 422))));
});

test('with motion off nothing moves: every box stands whole at its place in a row, every line under a store stands at a place, every kill is whole, every square is whole, every text stands on a line where texts stand when a step ends, and no ring is drawn', () => {
  const lines = new Set();
  for (const beat of timeline.beats) restingAt(beat.start + beat.duration - 1e-6).texts.forEach((item) => lines.add(item.y));
  const xs = new Set(IDS.map((key, place) => across(place))), marks = new Set([0, 4, 8, 12, 16].map(between));
  for (let t = 0; t <= timeline.duration + 1e-9; t += 0.05) {
    const picture = restingAt(Math.min(t, timeline.duration)), where = `at ${t.toFixed(2)} s`;
    assert.equal(ringPaths(picture).length, 0, `no ring ${where}`);
    for (const rect of picture.rects.filter((one) => one.w === 38)) assert.ok(xs.has(rect.x) && [132, 214].includes(rect.y) && rect.alpha === 1, `a whole box in a store ${where}`);
    for (const one of picture.strokes.filter((item) => item.w === 37)) assert.ok(xs.has(one.x - 0.5) && [76.5, 132.5, 214.5].includes(one.y), `a box at its place in a row ${where}`);
    for (const one of picture.strokes.filter((item) => item.w === 25)) assert.ok(one.y === 340.5 && one.alpha === 1, `a cell of the list at its place ${where}`);
    for (const rect of picture.rects.filter((one) => one.w === one.h && one.w <= 12)) assert.equal(rect.w, 12, `a whole square ${where}`);
    for (const item of picture.paths.filter((one) => one.kind === 'stroke' && one.box[0] === one.box[2] && one.box[1] < 430)) {
      if (within(item.box[1], 157) || within(item.box[1], 239)) assert.ok(marks.has(item.box[0]) && item.alpha === 1, `the place stands between two events ${where}`);
      else assert.ok(within(item.box[3] - item.box[1], 30), `a whole kill ${where}`);
    }
    for (const item of picture.texts) if (item.alpha > 0) assert.ok(lines.has(item.y), `${item.text} stands on a line where texts stand when a step ends ${where}`);
  }
});

test('every step ends on the picture at rest, with no ring left; and for other inputs too, with the rings that their trace gives, and each part paced by their own actions, moments, and cells', () => {
  const picture = (out) => JSON.stringify([out.rects, out.strokes, out.texts, out.paths]);
  for (const beat of timeline.beats) {
    const end = beat.start + beat.duration - 1e-6;
    assert.deepEqual(scene(end).motion.rings, [], `${beat.kind}: no ring is left`);
    assert.equal(picture(movingAt(end)), picture(restingAt(end)), `${beat.kind}: the moving picture ends on the picture at rest`);
  }
  const inputs = { clean: other({ killedAfter: 5 }), single: other({ killedAfter: 9 }), first: other({ killedAfter: 1 }), wide: other({ size: 8 }), whole: other({ killedAfter: 99 }) };
  const counts = { base: timeline.beats.map((beat) => ringsOf(trace, beat.kind).length) };
  for (const [label, some] of Object.entries(inputs)) {
    counts[label] = [];
    for (const beat of some.line.beats) {
      const end = beat.start + beat.duration - 1e-6;
      assert.equal(picture(frame(W, H, some.of, drawScene, end)), picture(frame(W, H, (moment) => resting(moment, some.of), drawScene, end)), `${label}, ${beat.kind}: the picture at rest`);
      const expected_ = ringsOf(some.traced, beat.kind);
      counts[label].push(expected_.length);
      if (expected_.length > 0) ringsOn(momentsIn(beat, some.of), expected_, beat.start, `${label}, ${beat.kind}`);
      else for (let t = beat.start; t < end; t += 0.05) assert.equal(ringPaths(frame(W, H, some.of, drawScene, t)).length, 0, `${label}, ${beat.kind}: no ring at ${t.toFixed(2)}`);
    }
  }
  assert.deepEqual(counts, { base: [0, 1, 0, 1, 0, 3, 2], clean: [0, 0, 0, 0, 0, 3, 0], single: [0, 1, 0, 1, 0, 3, 4], first: [0, 1, 0, 1, 0, 3, 1], wide: [0, 1, 0, 1, 0, 1, 7], whole: [0, 0, 0, 0, 0, 3, 0] }, 'rings in each step: the events that the place as shipped is past, those that the rule wrote past its place, the harmless moments, and the second copies');
  // Nine actions in the first run: each write and save of it paced by nine; seventeen moments; and twenty cells.
  const { single, wide } = inputs;
  const shippedOfSingle = momentsIn(single.line.beats[1], single.of);
  let before = 0;
  for (const [[what, value], local] of scheduled(single.traced.shipped.runs[0], 0.4, 2.8)) {
    if (what === 'write') glides(shippedOfSingle, value, IDS.indexOf(value), 132, false, 'shipped', local, single.line);
    else { saves(shippedOfSingle, 132, RED, before, value, 'shipped', local, single.line); before = value; }
  }
  const repeatOfSingle = momentsIn(single.line.beats[4], single.of), once = new Set(single.traced.ruled.runs[0].actions.filter(([what]) => what === 'write').map(([, key]) => key));
  for (const [[what, value], local] of scheduled(single.traced.ruled.runs[1], 0.6, 2.8)) if (what === 'write') glides(repeatOfSingle, value, IDS.indexOf(value), 214, once.has(value), 'repeat', local, single.line);
  const momentsOfWide = momentsIn(wide.line.beats[5], wide.of);
  wide.traced.moments.shipped.forEach((count, i, all) => soonAs(goes(track(momentsOfWide, (shot) => shot.rects.find((rect) => rect.w === rect.h && rect.w <= 12 && within(rect.x + rect.w / 2, 132 + 16 * i + 6) && within(rect.y + rect.h / 2, 298))?.w), 0, 12, `moment ${i + 1} of seventeen`, ACT), 'moments', 0.4 + 2.4 * i / all.length, wide.line));
  const practiceOfSingle = momentsIn(single.line.beats[6], single.of);
  single.traced.practice.list.forEach((key, p, all) => soonAs(rises(track(practiceOfSingle, textAt(key, 132 + 28 * p + 13, 353)), 353, `cell ${p + 1} of ${all.length}`, ACT), 'practice', 0.4 + 2.2 * p / all.length, single.line));
});
