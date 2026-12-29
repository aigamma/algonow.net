// The lesson animation must replay the real functions: its trace is compared
// with the fixture the Python suite derives from solution.py and the practice
// files, its port of the functions is held against what Python gives for
// other inputs, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, tableOf, sortValue, ranked, firstEpoch, halving, stops, told, joined, shown, epochs, paid, rowY, lossX, PLACES, X_NOTE, ROWS, LINES, ROOM, W, H, STEP_MS, DROP, CLOSE_IN } from '../scenarios/halve-the-field-at-each-rung-of-a-search/visuals/halvingModel.js';
import { near as within, frame } from './helpers/lesson-motion.mjs';

const from = (relative) => new URL(`../scenarios/halve-the-field-at-each-rung-of-a-search/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(from('losses.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(from('expected-trace.json'), 'utf8'));
const python = JSON.parse(fs.readFileSync(from('searches.json'), 'utf8'));
const output = fs.readFileSync(from('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(from('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace, data);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
// The scene without its motion: every part in the place that the fields of the scene give it.
const still = (seconds) => ({ ...scene(seconds), motion: undefined });
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const endOf = (kind) => beatOf(kind).start + beatOf(kind).duration - 0.01;
const at = (kind, seconds) => beatOf(kind).start + seconds;
const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
// A context that writes down what is drawn: texts and filled boxes, and apart from them the boxes that clear the canvas.
function recorder() {
  const calls = new Set();
  const written_ = [], rects = [], clears = [];
  const state = { globalAlpha: 1 };
  const ctx = new Proxy({}, {
    get: (target_, name) => (name === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(name));
      if (name === 'fillText') written_.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle, alpha: state.globalAlpha, align: state.textAlign, font: state.font, base: state.textBaseline });
      if (name === 'fillRect' && args[2] === W && args[3] === H) clears.push([args[0], args[1], state.fillStyle, state.globalAlpha, written_.length + rects.length]);
      if (name === 'fillRect' && !(args[2] === W && args[3] === H)) rects.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.fillStyle, alpha: state.globalAlpha });
      return undefined;
    }),
    set: (target_, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written: written_, rects, clears };
}
const drawn = (seconds, of = scene) => { const out = recorder(); drawScene(out.ctx, of(seconds)); return out; };
// A place in the picture, kept to four decimals.
const four = (value) => (typeof value === 'number' ? Math.round(value * 1e4) / 1e4 : value);
// The lesson, written out here: the eight trials with their loss after 1, 2, 4 and 8 epochs, what is told of each as shipped and with the rule, and the epoch after which the rule stops it.
const OUT = 'stopped after 1';
const TRIALS = [{ trial: 1, losses: ['0.911', '0.834', '0.736', '0.654'], old: OUT, fresh: OUT, far: 1 }, { trial: 2, losses: ['0.817', '0.746', '0.648', '0.550'], old: OUT, fresh: OUT, far: 1 },
  { trial: 3, losses: ['0.712', '0.631', '0.532', '0.457'], old: OUT, fresh: OUT, far: 1 }, { trial: 4, losses: ['0.610', '0.538', '0.475', '0.393'], old: OUT, fresh: OUT, far: 1 },
  { trial: 5, losses: ['0.542', '0.471', '0.403', '0.351'], old: OUT, fresh: 'stopped after 2', far: 2 }, { trial: 6, losses: ['0.456', '0.404', '0.350', '0.345'], old: OUT, fresh: 'the winner', far: 8 },
  { trial: 7, losses: ['0.448', '0.385', '0.375', '0.379'], old: 'the winner', fresh: 'stopped after 4', far: 4 }, { trial: 8, losses: ['0.472', '0.452', '0.447', '0.446'], old: OUT, fresh: 'stopped after 2', far: 2 }];
const RUNGS = [1, 2, 4, 8];
// Places in the picture, worked out apart from the model. A trial has a line: the first at 92 and the others 24 apart, under headings at 72. Its number stands at 28, its losses at 96 and 64 apart, what is told of it as shipped at 450 and with the rule at 640. A box of 6
// stands 12 left of the winner of each search, 7 above its line. Under the lines, at 296 and 316, stand what the rule pays and what a run of every trial to the end gives.
const Y = (place) => 92 + 24 * place;
const X = (rung) => 96 + 64 * rung;
const TITLE = 'the winner ends at 0.379 as shipped, for 15 epochs, and at 0.345 with the rule, for 20 epochs';
const SECOND = 'a line for each trial: its loss after some epochs, bright where a search ranks by it, and how far each search lets it run';
const COST = 'the rule pays 8 x 1 + 4 x 1 + 2 x 2 + 1 x 4 = 20 epochs: a field times the epochs since the rung before';
const FULL = 'every trial to the end: 64 epochs, and the lowest loss is 0.345, of trial 6';
const PRACTICE = 'practice: trial 8 leads after 1 epoch, and 1 of 8 trials reports a loss that is not a number';
const PRACTICE_WIN = 'practice: with such a loss behind every number, the winner is trial 6, with 0.345 at the end, for 20 epochs';
const OLD_LINE = 'as shipped: 15 epochs, and the winner is trial 7, which ends at 0.379';
const NEW_LINE = 'with the rule: 20 epochs, and the winner is trial 6, which ends at 0.345';
const PRACTICE_LINE = 'practice: a loss that is not a number is ranked last';
const textsAt = (picture, y) => picture.written.filter((entry) => entry.y === y).map((entry) => [entry.text, entry.x, entry.color]);
// The texts of the headings, the trials and the two lines under them, and every box above the key of the picture, each with how strongly it is drawn.
const table = (picture) => picture.written.filter((entry) => entry.y > 60 && entry.y < 330).map((entry) => [entry.text, entry.x, entry.y, entry.color, four(entry.alpha)]);
const boxes = (picture) => picture.rects.filter((rect) => rect.y < 430).map((rect) => [rect.x, rect.y, rect.w, rect.h, rect.color, four(rect.alpha)]);
// What the texts must be for a state of the scene, in the order in which they are drawn. A loss after a later rung is bright once that rung is done and the trial was ranked at it; a trial is told with the rule once the rung at which it stopped is done.
const wantedTable = (now) => [['trial', 28, 72, DIM, 1], ['after 1', 96, 72, DIM, 1], ...((now.rest ?? 0) > 0 ? RUNGS.slice(1).map((epoch, place) => [`after ${epoch}`, X(place + 1), 72, DIM, four(now.rest)]) : []),
  ...((now.shipped ?? 0) > 0 ? [['as shipped', 450, 72, DIM, 1]] : []), ...((now.rungs ?? 0) > 0 ? [['with the rule', 640, 72, DIM, 1]] : []),
  ...TRIALS.slice(0, now.rows ?? 0).flatMap((line, place) => [[String(line.trial), 28, Y(place), INK, 1], [line.losses[0], 96, Y(place), INK, 1],
    ...((now.rest ?? 0) > 0 ? RUNGS.slice(1).map((epoch, later) => [line.losses[later + 1], X(later + 1), Y(place), (now.rungs ?? 0) > later + 1 && line.far >= epoch ? INK : DIM, four(now.rest)]) : []),
    ...(place < (now.shipped ?? 0) ? [[line.old, 450, Y(place), line.old === 'the winner' ? RED : DIM, 1]] : []),
    ...((now.rungs ?? 0) > 0 && line.far <= RUNGS[now.rungs - 1] ? [[line.fresh, 640, Y(place), line.fresh === 'the winner' ? GREEN : DIM, 1]] : [])]),
  ...((now.costLine ?? 0) > 0 ? [[COST, 28, 296, GREEN, four(now.costLine)]] : []), ...((now.fullLine ?? 0) > 0 ? [[FULL, 28, 316, INK, four(now.fullLine)]] : [])];
// What the boxes must be: a red box before the winner as shipped, and a green one before the winner of the rule.
const wantedBoxes = (now) => TRIALS.slice(0, now.rows ?? 0).flatMap((line, place) => [...(place < (now.shipped ?? 0) && line.old === 'the winner' ? [[438, Y(place) - 7, 6, 6, RED, 1]] : []),
  ...((now.rungs ?? 0) > 0 && line.far <= RUNGS[now.rungs - 1] && line.fresh === 'the winner' ? [[628, Y(place) - 7, 6, 6, GREEN, 1]] : [])]);
const results = (picture) => picture.written.filter((entry) => entry.y > 376 && entry.y < 430);
// The two ends of a text at 0.6 em a character and a width of 1.1, as the audit of the figure text measures it.
const wideOf = (entry) => [...entry.text].length * 6.3 * 1.1 * (entry.y === 30 ? 13 / 10.5 : 1);
const rightOf = (entry) => entry.x + wideOf(entry);
// No two texts of one line meet.
const meeting = (picture) => {
  const found = [];
  for (const y of new Set(picture.written.map((entry) => entry.y))) {
    const spans = picture.written.filter((entry) => entry.y === y).map((entry) => [entry.x, rightOf(entry), entry.text]).sort((first, second) => first[0] - second[0]);
    for (let place = 1; place < spans.length; place += 1) if (spans[place][0] < spans[place - 1][1]) found.push([y, spans[place - 1][2], spans[place][2]]);
  }
  return found;
};
const other = (changed_) => { const given = { ...data, ...changed_ }; const traced = buildTrace(given); const line = buildTimeline(traced, given); return { given, traced, line, words: line.beats.map((beat) => beat.caption), of: (seconds) => sceneAt(line, traced, given, seconds) }; };
const named = (name, message) => (error) => error.name === name && (message === undefined || error.message === message);
// A value of the Python fixture as the functions read it, and back: no number is null there, and infinity a text.
const read = (value) => (value === null ? NaN : (value === 'inf' ? Infinity : value));
const plain = (value) => (Number.isNaN(value) ? null : (value === Infinity ? 'inf' : value));
const found = ([winner, spent, rungs]) => ({ winner, spent, rungs });
const pairs = (reached) => [...reached].sort((one, another) => one[0] - another[0]);

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual([data.epochs, data.losses.map((row) => row[0]), data.losses.map((row) => row[1].length), data.practice.map((row) => row[1].filter((loss) => loss === null).length), data.practice[7][1][0],
    trace.trials.map((row) => [row.trial, ...RUNGS.map((epoch) => row.losses[epoch - 1].toFixed(3)), ...row.told, row.rule]), trace.shipped, trace.rule, trace.full,
    [trace.practice.winner, trace.practice.spent, trace.practice.rungs, trace.practice.lost, trace.practice.leader, trace.practice.ends, trace.practice.losses === data.practice]],
    [8, [1, 2, 3, 4, 5, 6, 7, 8], Array(8).fill(8), [0, 0, 0, 0, 0, 0, 0, 7], 0.431, TRIALS.map((line) => [line.trial, ...line.losses, line.old, line.fresh, line.far]),
      { winner: 7, spent: 15, rungs: [[1, [7, 6, 8, 5, 4, 3, 2, 1]], [8, [7]]], ends: 0.379 }, { winner: 6, spent: 20, rungs: [[1, [7, 6, 8, 5, 4, 3, 2, 1]], [2, [7, 6, 8, 5]], [4, [6, 7]], [8, [6]]], ends: 0.345 },
      { winner: 6, spent: 64, ends: 0.345, order: [6, 5, 7, 4, 8, 3, 2, 1] }, [6, 20, [[1, [8, 7, 6, 5, 4, 3, 2, 1]], [2, [7, 6, 5, 8]], [4, [6, 7]], [8, [6]]], [8], 8, 0.345, true]]);
  // The lesson once more, by hand: the order of the trials after 1, 2, 4 and 8 epochs, from their losses as they are written above; which trials the rule ranks at each rung; and what both searches pay.
  const order = (trials, rung) => [...trials].sort((one, another) => Number(TRIALS[one - 1].losses[rung]) - Number(TRIALS[another - 1].losses[rung]) || one - another);
  const all = [1, 2, 3, 4, 5, 6, 7, 8];
  const second = order(all, 0).slice(0, 4), third = order(second, 1).slice(0, 2), fourth = order(third, 2).slice(0, 1);
  assert.deepEqual([order(all, 0), order(second, 1), order(third, 2), fourth, order(all, 3), TRIALS.map((line) => (fourth.includes(line.trial) ? 8 : (third.includes(line.trial) ? 4 : (second.includes(line.trial) ? 2 : 1)))), 8 * 1 + 4 * 1 + 2 * 2 + 1 * 4, 8 + 7, 8 * 8,
    order(all, 3).indexOf(7) + 1],
    [[7, 6, 8, 5, 4, 3, 2, 1], [7, 6, 8, 5], [6, 7], [6], [6, 5, 7, 4, 8, 3, 2, 1], TRIALS.map((line) => line.far), 20, 15, 64, 3],
    'trial 7 leads after 1 epoch and after 2, trial 6 after 4, and at the end trial 6 is first, trial 5 second and trial 7 third; the rule ranks 8, 4, 2 and 1 trials and pays 20 epochs');

  // The port of the functions, against what Python gives: for 7 tables made by hand and 37 settings the search as shipped and with the rule, where each trial stops, what is told of it, and the ranking after every epoch; for 5 tables with losses that are not a number the
  // ranking and the search of the practice answer; and what is refused.
  for (const entry of python.searched) {
    const losses = tableOf(entry.losses);
    const before = JSON.stringify(entry.losses);
    const old = firstEpoch(losses, entry.last), fresh = halving(losses, entry.first, entry.last);
    const where_ = `${entry.losses.length} trials, first rung ${entry.first}, last epoch ${entry.last}`;
    assert.deepEqual([found(old), found(fresh), pairs(stops(old[2])), pairs(stops(fresh[2])), entry.losses.map(([trial]) => [trial, told(stops(old[2]), trial, old[0]), told(stops(fresh[2]), trial, fresh[0])]),
      entry.ranked.map(([epoch]) => [epoch, ranked(losses, [...losses.keys()], epoch)])], [entry.shipped, entry.rule, entry.was, entry.now, entry.told, entry.ranked], where_);
    assert.equal(JSON.stringify(entry.losses), before, 'the table is as it was');
  }
  for (const entry of python.practice) {
    const losses = tableOf(entry.losses);
    assert.deepEqual([entry.ranked.map(([epoch]) => [epoch, ranked(losses, [...losses.keys()], epoch, sortValue)]), found(halving(losses, 1, entry.last, sortValue)), entry.values.map(([loss]) => [loss, plain(sortValue(read(loss)))])],
      [entry.ranked, entry.answer, entry.values], JSON.stringify(entry.losses).slice(0, 80));
  }
  for (const entry of python.refused) {
    const losses = tableOf(entry.losses);
    for (const [wanted, run] of [[entry.shipped, () => firstEpoch(losses, entry.last)], [entry.rule, () => halving(losses, entry.first, entry.last)]]) {
      if (wanted.error) assert.throws(run, named(wanted.error, wanted.says), JSON.stringify(entry).slice(0, 120));
      else assert.deepEqual(found(run()), wanted);
    }
  }
  assert.deepEqual([python.searched.length, python.practice.length, python.refused.length, python.refused.map((entry) => [entry.shipped.error ?? 'none', entry.rule.error]), python.practice.flatMap((entry) => entry.values).filter(([loss]) => loss === null).length,
    python.practice.flatMap((entry) => entry.values).filter(([loss]) => loss === 'inf').length],
    [37, 5, 9, [['none', 'ValueError'], ['none', 'ValueError'], ['none', 'ValueError'], ['none', 'ValueError'], ['IndexError', 'IndexError'], ['IndexError', 'IndexError'], ['none', 'IndexError'], ['none', 'IndexError'], ['IndexError', 'IndexError']], 24, 1]);

  // The same functions, against what they must give, worked out by hand.
  const few = tableOf([[4, [0.2, 0.9]], [2, [0.2, 0.1]], [9, [0.1, 0.5]]]);
  const lesson = tableOf(data.losses);
  assert.deepEqual([ranked(few, [4, 2, 9], 1), ranked(few, [4, 2, 9], 2), ranked(few, [9, 4], 1), ranked(few, [], 1), ranked(few, [4, 2, 9], 0), ranked(lesson, [8, 7, 6, 5, 4, 3, 2, 1], 6), ranked(lesson, [7, 5], 6), firstEpoch(few, 2), halving(few, 1, 2), halving(few, 2, 2),
    firstEpoch(lesson, 8), firstEpoch(lesson, 3).slice(0, 2), halving(lesson, 1, 8), halving(lesson, 2, 8), halving(lesson, 3, 8), halving(lesson, 8, 8).slice(0, 2), halving(lesson, 1, 5).slice(1), halving(lesson, 1, 1)],
    [[9, 2, 4], [2, 9, 4], [9, 4], [], [2, 9, 4], [6, 5, 7, 4, 8, 3, 2, 1], [5, 7], [9, 4, [[1, [9, 2, 4]], [2, [9]]]], [9, 4, [[1, [9, 2, 4]], [2, [9]]]], [2, 6, [[2, [2, 9, 4]]]], [7, 15, [[1, [7, 6, 8, 5, 4, 3, 2, 1]], [8, [7]]]], [7, 10],
      [6, 20, [[1, [7, 6, 8, 5, 4, 3, 2, 1]], [2, [7, 6, 8, 5]], [4, [6, 7]], [8, [6]]]], [6, 32, [[2, [7, 6, 8, 5, 4, 3, 2, 1]], [4, [6, 7, 5, 8]], [8, [6, 7]]]], [6, 40, [[3, [6, 7, 5, 8, 4, 3, 2, 1]], [6, [6, 5, 7, 8]], [8, [6, 5]]]], [6, 64],
      [17, [[1, [7, 6, 8, 5, 4, 3, 2, 1]], [2, [7, 6, 8, 5]], [4, [6, 7]], [5, [6]]]], [7, 8, [[1, [7, 6, 8, 5, 4, 3, 2, 1]]]]],
    'the lowest loss comes first and the lower number on a tie, as after 6 epochs for trials 5 and 7; an epoch of 0 reads the last loss, as Python does; with the first rung after 2 epochs the rule pays 8 x 2 + 4 x 2 + 2 x 4 = 32 epochs');
  const sizes = (trials) => halving(tableOf(Array.from({ length: trials }, (unused, place) => [place + 1, Array(8).fill((place + 1) / 10)])), 1, 8)[2].map((rung) => rung[1].length);
  assert.deepEqual([[1, 2, 3, 5, 6, 7, 9].map(sizes), pairs(stops(firstEpoch(lesson, 8)[2])), pairs(stops(halving(lesson, 1, 8)[2])), pairs(stops([])), pairs(stops([[2, [5, 3]], [4, [3]]])), told(new Map([[1, 8], [2, 8]]), 1, 2), told(new Map([[1, 8], [2, 8]]), 2, 2),
    told(new Map(), 3, 3), [NaN, Infinity, -Infinity, 0, 0.345, 1e30].map(sortValue), [...tableOf([[3, [0.5, null, 'inf']], [1, []]])].map(([trial, row]) => [trial, row.map(plain)]), ranked(tableOf([[1, [null]], [2, [1e30]], [3, [0.4]], [4, ['inf']]]), [1, 2, 3, 4], 1, sortValue),
    ranked(tableOf([[1, [0.5]], [2, [0.3]], [3, [0.4]], [4, [0.3]]]), [1, 2, 3, 4], 1, sortValue), halving(tableOf(data.practice), 1, 8, sortValue)],
    [[[1, 1, 1, 1], [2, 1, 1, 1], [3, 1, 1, 1], [5, 2, 1, 1], [6, 3, 1, 1], [7, 3, 1, 1], [9, 4, 2, 1]], [[1, 1], [2, 1], [3, 1], [4, 1], [5, 1], [6, 1], [7, 8], [8, 1]], [[1, 1], [2, 1], [3, 1], [4, 1], [5, 2], [6, 8], [7, 4], [8, 2]], [], [[3, 4], [5, 2]],
      'stopped after 8', 'the winner', 'the winner', [Infinity, Infinity, -Infinity, 0, 0.345, 1e30], [[3, [0.5, null, 'inf']], [1, []]], [3, 2, 1, 4], [2, 4, 3, 1], [6, 20, [[1, [8, 7, 6, 5, 4, 3, 2, 1]], [2, [7, 6, 5, 8]], [4, [6, 7]], [8, [6]]]]],
    'the better half is rounded down and 1 trial at least goes on; a trial stops after the last rung at which it was ranked; a loss that is not a number is ranked by infinity, behind a loss of a million million million million million');
  assert.throws(() => ranked(few, [4, 7], 1), named('KeyError', '7'));
  assert.throws(() => ranked(few, [4], 3), named('IndexError', 'list index out of range'));
  assert.throws(() => ranked(few, [4], -2), named('IndexError', 'list index out of range'));
  assert.throws(() => told(new Map([[1, 8]]), 3, 1), named('KeyError', '3'));
  assert.throws(() => firstEpoch(new Map(), 8), named('IndexError', 'list index out of range'));
  for (const [first, last] of [[0, 8], [9, 8], [-1, 8], [1, 0], [3, 2], [NaN, 8], [undefined, 8]]) assert.throws(() => halving(lesson, first, last), named('ValueError', 'the first rung lies between epoch 1 and the last epoch'), `${first} ${last}`);
  assert.deepEqual([joined([]), joined(['a']), joined(['a', 'b']), joined(['a', 'b', 'c']), shown(null), shown(0.35), shown(0), shown(9.999), shown(0.3456), epochs(1), epochs(0), epochs(20), PLACES, paid(trace.rule.rungs), paid(trace.shipped.rungs), paid([[2, [1, 2, 3]], [4, [1]]]), paid([]),
    [0, 1, 7].map(rowY), [0, 1, 4].map(lossX), X_NOTE, ROWS, LINES, ROOM],
    ['', 'a', 'a and b', 'a, b and c', 'no number', '0.350', '0.000', '9.999', '0.346', '1 epoch', '0 epochs', '20 epochs', ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth'], [[8, 1], [4, 1], [2, 2], [1, 4]], [[8, 1], [1, 7]], [[3, 2], [1, 2]], [],
      [92, 116, 260], [96, 160, 352], 28, { head: 72, top: 92, pitch: 24, loss: 96, wide: 64, shipped: 450, rule: 640, box: 6, boxLeft: 12, boxUp: 7 }, { cost: 296, full: 316 }, { epochs: [2, 16], trials: [2, 8], number: 99, loss: 9.999, places: 3 }]);

  // Inputs that the picture refuses, each with the name of its error. Each is the lesson with one thing changed.
  const ROOM_ = 'a full run of 2 to 16 epochs, and 2 to 8 trials and as many of the practice variation, each with a number from 1 to 99, once, and a loss from 0 to 9.999 with 3 places at most for every epoch';
  const row = (changes, of = 'losses') => ({ [of]: data[of].map((line, place) => (place === 1 ? changes(line) : line)) });
  const loss = (value, of = 'losses') => row(([trial, losses]) => [trial, losses.map((kept, place) => (place === 3 ? value : kept))], of);
  const ninth = [9, [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5]];
  const run = (count) => ({ epochs: count, losses: data.losses.map(([trial]) => [trial, Array(count).fill(0.5)]), practice: data.practice.map(([trial]) => [trial, Array(count).fill(0.5)]) });
  for (const given of [run(1), run(17), run(0), { epochs: 7 }, { epochs: 9 }, { epochs: 8.5 }, { epochs: '8' }, { epochs: undefined }, { epochs: null }, { losses: data.losses.slice(0, 1) }, { losses: [...data.losses, ninth] }, { losses: [] }, { losses: 'none' }, { losses: null },
    { losses: [null, null] }, { losses: ['ab', 'cd'] }, row(([trial, losses]) => [trial]), row(([trial, losses]) => [trial, losses, 3]), row(([trial, losses]) => [1, losses]), row(([trial, losses]) => [0, losses]), row(([trial, losses]) => [100, losses]), row(([trial, losses]) => [2.5, losses]),
    row(([trial, losses]) => ['2', losses]), row(([trial, losses]) => [trial, losses.slice(0, 7)]), row(([trial, losses]) => [trial, [...losses, 0.5]]), row(([trial, losses]) => [trial, 'losses']), row(([trial, losses]) => [trial, 'abcdefgh']), row(([trial, losses]) => [trial, null]), loss(-0.001), loss(10), loss(9.9999), loss(0.1234),
    loss('0.5'), loss(null), loss(NaN), loss(Infinity), loss(undefined), loss('inf'), { practice: data.practice.slice(0, 1) }, { practice: [...data.practice, ninth] }, { practice: [] }, { practice: null }, row(([trial, losses]) => [1, losses], 'practice'),
    row(([trial, losses]) => [trial, losses.slice(0, 7)], 'practice'), row(([trial, losses]) => [100, losses], 'practice'), loss('inf', 'practice'), loss(-1, 'practice'), loss(0.12345, 'practice'), loss(undefined, 'practice'), loss(NaN, 'practice'), { practice: [null, null] }]) {
    assert.throws(() => buildTrace({ ...data, ...given }), named('ValueError', ROOM_), JSON.stringify(given).slice(0, 160));
  }
  assert.deepEqual([buildTrace({ ...data, ...loss(0) }).trials[1].losses[3], buildTrace({ ...data, ...loss(9.999) }).trials[1].losses[3], buildTrace({ ...data, ...loss(null, 'practice') }).practice.lost, buildTrace({ ...data, ...row(([trial, losses]) => [99, losses]) }).trials[1].trial,
    buildTrace({ ...data, ...row(([trial, losses]) => [1, losses], 'practice'), practice: data.practice.map((line, place) => (place === 0 ? [44, line[1]] : line)) }).practice.losses[0][0]], [0, 9.999, [2, 8], 99, 44],
    'a loss of 0 and one of 9.999, a trial with the number 99, and a loss of the practice variation that is no number are inside the room');
  assert.deepEqual([buildTrace(run(2)).rule.rungs.map((rung) => rung[0]), buildTrace(run(16)).rule.rungs.map((rung) => rung[0]), buildTrace(run(16)).rule.spent, buildTrace(run(2)).full.spent], [[1, 2], [1, 2, 4, 8, 16], 28, 16], 'a full run of 2 epochs and one of 16 are inside the room');

  // Other inputs, on which the searches fall another way, and what stands at the edge of the room.
  const small = other({ epochs: 2, losses: [[3, [0.5, 0.2]], [1, [0.4, 0.3]]], practice: [[1, [0.3, 0.3]], [2, [0.4, 0.1]], [5, [0.35, 0.2]]] });
  const held = other({ epochs: 4, losses: [[1, [0.3, 0.25, 0.2, 0.1]], [2, [0.5, 0.4, 0.3, 0.2]], [3, [0.6, 0.5, 0.45, 0.4]]], practice: [[1, [null, null, null, null]], [5, [0.5, null, 0.3, 0.2]], [9, [0.6, 0.5, null, null]]] });
  const late = other({ epochs: 4, losses: [[1, [0.55, 0.5, 0.3, 0.1]], [2, [0.5, 0.45, 0.42, 0.4]], [3, [0.6, 0.5, 0.45, 0.42]], [4, [0.8, 0.75, 0.7, 0.65]]], practice: [[1, [0.5, 0.5, 0.5, 0.5]], [2, [0.6, 0.6, 0.6, 0.6]]] });
  const end = (given_) => drawn(999, given_.of);
  const lines = (given_) => [30, 296, 316, 342, 364, 386, 404, 422].map((y) => textsAt(end(given_), y)[0][0]);
  assert.deepEqual([small.traced.shipped, small.traced.rule, small.traced.full, [small.traced.practice.winner, small.traced.practice.spent, small.traced.practice.lost, small.traced.practice.leader, small.traced.practice.ends], lines(small), small.words, table(end(small)),
    boxes(end(small)), [0.4, 0.5, 1.8, 1.9].map((seconds) => small.of(seconds).rows), [0.4, 0.5, 1.8, 1.9].map((seconds) => small.of(small.line.beats[1].start + seconds).shipped), [0.4, 0.5, 1.8, 1.9].map((seconds) => small.of(small.line.beats[3].start + seconds).rungs),
    [small.of(999).rows, small.of(999).shipped, small.of(999).rungs]],
    [{ winner: 1, spent: 3, rungs: [[1, [1, 3]], [2, [1]]], ends: 0.3 }, { winner: 1, spent: 3, rungs: [[1, [1, 3]], [2, [1]]], ends: 0.3 }, { winner: 3, spent: 4, ends: 0.2, order: [3, 1] }, [1, 4, [], 1, 0.3],
      ['the winner ends at 0.300 as shipped, for 3 epochs, and at 0.300 with the rule, for 3 epochs', 'the rule pays 2 x 1 + 1 x 1 = 3 epochs: a field times the epochs since the rung before', 'every trial to the end: 4 epochs, and the lowest loss is 0.200, of trial 3',
        'practice: trial 1 leads after 1 epoch, and 0 of 3 trials report a loss that is not a number', 'practice: with such a loss behind every number, the winner is trial 1, with 0.300 at the end, for 4 epochs',
        'as shipped: 3 epochs, and the winner is trial 1, which ends at 0.300', 'with the rule: 3 epochs, and the winner is trial 1, which ends at 0.300', PRACTICE_LINE],
      ['2 trials of a search, each with a learning rate of its own. After 1 epoch trial 1 has the lowest loss, 0.400.', 'As shipped every trial runs 1 epoch, and the leader runs on alone to epoch 2: 3 epochs. The winner is trial 1.',
        'Run to the end, trial 1 is second of 2 with 0.300: trial 3 ends lowest, at 0.200. A fast start did not hold.',
        'The rule: after 1 epoch the better half of the field goes on, 1 of 2 trials, and the rest stops. The rungs come after 1 and 2 epochs, and at each one the field is ranked again.',
        'A rung trains only its field, and only the epochs since the rung before: 2 + 1 = 3 epochs. The winner is trial 1, which ends at 0.300.',
        'As shipped: 3 epochs, and a loss of 0.300 at the end. With the rule: 3 epochs and 0.300. The lowest loss of the 2 trials is 0.200, of trial 3: the rule stopped it after 1 epoch.',
        'Practice variation: 0 of 3 trials report a loss that is not a number. Such a loss is ranked behind every number, and the winner is trial 1, for 4 epochs.'],
      [['trial', 28, 72, DIM, 1], ['after 1', 96, 72, DIM, 1], ['after 2', 160, 72, DIM, 1], ['as shipped', 450, 72, DIM, 1], ['with the rule', 640, 72, DIM, 1], ['3', 28, 92, INK, 1], ['0.500', 96, 92, INK, 1], ['0.200', 160, 92, DIM, 1], ['stopped after 1', 450, 92, DIM, 1],
        ['stopped after 1', 640, 92, DIM, 1], ['1', 28, 116, INK, 1], ['0.400', 96, 116, INK, 1], ['0.300', 160, 116, INK, 1], ['the winner', 450, 116, RED, 1], ['the winner', 640, 116, GREEN, 1],
        ['the rule pays 2 x 1 + 1 x 1 = 3 epochs: a field times the epochs since the rung before', 28, 296, GREEN, 1], ['every trial to the end: 4 epochs, and the lowest loss is 0.200, of trial 3', 28, 316, INK, 1]],
      [[438, 109, 6, 6, RED, 1], [628, 109, 6, 6, GREEN, 1]], [0, 1, 1, 2], [0, 1, 1, 2], [0, 1, 1, 2], [2, 2, 2]],
    'two trials: the rule lets the leader after 1 epoch run on alone, as the search that shipped does, and both miss the trial that ends lowest; the loss of that trial after 2 epochs stays dim, since no rung ranked by it; the practice variation has three trials and so pays 3 + 1 epochs');
  assert.deepEqual([held.traced.shipped, held.traced.rule, held.traced.full, [held.traced.practice.winner, held.traced.practice.spent, held.traced.practice.rungs, held.traced.practice.lost, held.traced.practice.leader, held.traced.practice.ends], lines(held).slice(0, 5), held.words[1], held.words[2],
    held.words[3], held.words[5], held.words[6], table(end(held)).filter((entry) => entry[2] === 92), boxes(end(held)), [0.5, 1.3, 1.4, 2.2, 2.3].map((seconds) => held.of(held.line.beats[3].start + seconds).rungs)],
    [{ winner: 1, spent: 6, rungs: [[1, [1, 2, 3]], [4, [1]]], ends: 0.1 }, { winner: 1, spent: 6, rungs: [[1, [1, 2, 3]], [2, [1]], [4, [1]]], ends: 0.1 }, { winner: 1, spent: 12, ends: 0.1, order: [1, 2, 3] }, [5, 6, [[1, [5, 9, 1]], [2, [5]], [4, [5]]], [1, 5, 9], 5, 0.2],
      ['the winner ends at 0.100 as shipped, for 6 epochs, and at 0.100 with the rule, for 6 epochs', 'the rule pays 3 x 1 + 1 x 1 + 1 x 2 = 6 epochs: a field times the epochs since the rung before', 'every trial to the end: 12 epochs, and the lowest loss is 0.100, of trial 1',
        'practice: trial 5 leads after 1 epoch, and 3 of 3 trials report a loss that is not a number', 'practice: with such a loss behind every number, the winner is trial 5, with 0.200 at the end, for 6 epochs'],
      'As shipped every trial runs 1 epoch, and the leader runs on alone to epoch 4: 6 epochs. The winner is trial 1.', 'Run to the end, trial 1 has the lowest loss of the 3, 0.100: here the fast start held.', 'The rule: after 1 epoch the better half of the field goes on, 1 of 3 trials, and the rest stops. The rungs come after 1, 2 and 4 epochs, and at each one the field is ranked again.',
      'As shipped: 6 epochs, and a loss of 0.100 at the end. With the rule: 6 epochs and 0.100. That is the lowest loss of the 3 trials, which a run of every trial to the end finds for 12 epochs.',
      'Practice variation: 3 of 3 trials report a loss that is not a number. Such a loss is ranked behind every number, and the winner is trial 5, for 6 epochs.',
      [['1', 28, 92, INK, 1], ['0.300', 96, 92, INK, 1], ['0.250', 160, 92, INK, 1], ['0.100', 224, 92, INK, 1], ['the winner', 450, 92, RED, 1], ['the winner', 640, 92, GREEN, 1]], [[438, 85, 6, 6, RED, 1], [628, 85, 6, 6, GREEN, 1]], [1, 1, 2, 2, 3]],
    'three trials of which the leader after 1 epoch also ends lowest: of 3 trials 1 goes on, and both searches name it; in the practice variation a trial without any number is ranked last after 1 epoch');
  assert.deepEqual([late.traced.shipped, late.traced.rule, late.traced.full, late.traced.trials.map((row) => [row.trial, row.shipped, row.rule, ...row.told]), [late.traced.practice.winner, late.traced.practice.spent, late.traced.practice.ends], late.words[2], late.words[5],
    table(end(late)).filter((entry) => entry[2] === 92).map((entry) => [entry[0], entry[1], entry[3]]), table(end(late)).filter((entry) => entry[2] === 116).map((entry) => [entry[0], entry[1], entry[3]]), lines(late)[1], lines(late)[2]],
    [{ winner: 2, spent: 7, rungs: [[1, [2, 1, 3, 4]], [4, [2]]], ends: 0.4 }, { winner: 2, spent: 8, rungs: [[1, [2, 1, 3, 4]], [2, [2, 1]], [4, [2]]], ends: 0.4 }, { winner: 1, spent: 16, ends: 0.1, order: [1, 2, 3, 4] },
      [[1, 1, 2, 'stopped after 1', 'stopped after 2'], [2, 4, 4, 'the winner', 'the winner'], [3, 1, 1, 'stopped after 1', 'stopped after 1'], [4, 1, 1, 'stopped after 1', 'stopped after 1']], [1, 5, 0.5],
      'Run to the end, trial 2 is second of 4 with 0.400: trial 1 ends lowest, at 0.100. A fast start did not hold.',
      'As shipped: 7 epochs, and a loss of 0.400 at the end. With the rule: 8 epochs and 0.400. The lowest loss of the 4 trials is 0.100, of trial 1: the rule stopped it after 2 epochs.',
      [['1', 28, INK], ['0.550', 96, INK], ['0.500', 160, INK], ['0.100', 224, DIM], ['stopped after 1', 450, DIM], ['stopped after 2', 640, DIM]], [['2', 28, INK], ['0.500', 96, INK], ['0.450', 160, INK], ['0.400', 224, INK], ['the winner', 450, RED], ['the winner', 640, GREEN]],
      'the rule pays 4 x 1 + 2 x 1 + 1 x 2 = 8 epochs: a field times the epochs since the rung before', 'every trial to the end: 16 epochs, and the lowest loss is 0.100, of trial 1'],
    'a trial that is second after 1 epoch and second of two after 2 is stopped at the second rung, and would have ended lowest: its loss after 2 epochs is bright, since the rule ranked by it, and its loss after 4 is not');
  // What stands at the edge of the room: eight trials with numbers of two digits, a full run of 16 epochs and so five rungs, losses with four signs before the last place, and a practice variation in which no trial has a number after the first epoch.
  const wide = other({ epochs: 16, losses: [0, 1, 2, 3, 4, 5, 6, 7].map((place) => [92 + place, Array.from({ length: 16 }, (unused, epoch) => (place === 7 ? 9.999 : Math.round((9 + (place + 1) / 10 - (epoch + 1) / 100) * 1000) / 1000))]),
    practice: [0, 1, 2, 3, 4, 5, 6, 7].map((place) => [92 + place, [Math.round((9 + (place + 1) / 10) * 1000) / 1000, ...Array(15).fill(null)]]) });
  const lastWide = end(wide);
  assert.deepEqual([wide.traced.shipped, wide.traced.rule.spent, wide.traced.rule.rungs.map((rung) => [rung[0], rung[1].length]), wide.traced.full, [wide.traced.practice.winner, wide.traced.practice.spent, wide.traced.practice.lost.length, wide.traced.practice.ends], lines(wide),
    Math.max(...lastWide.written.map(rightOf)) <= W, Math.round(Math.max(...lastWide.written.map(rightOf))), Math.round(28 + 121 * 6.3 * 1.1), table(lastWide).filter((entry) => entry[2] === 72).map((entry) => [entry[0], entry[1]]),
    table(lastWide).filter((entry) => entry[2] === 260).map((entry) => [entry[0], entry[1], entry[3]]), table(lastWide).filter((entry) => entry[2] === 92).map((entry) => entry[3]), Math.round(352 + 8 * 6.3 * 1.1) < 450 - 12, Math.round(450 + 16 * 6.3 * 1.1) < 640 - 12,
    Math.round(640 + 16 * 6.3 * 1.1) < W, Math.round(28 + 5 * 6.3 * 1.1) < 96, Math.round(96 + 7 * 6.3 * 1.1) < 160],
    [{ winner: 92, spent: 23, rungs: [[1, [92, 93, 94, 95, 96, 97, 98, 99]], [16, [92]]], ends: 8.94 }, 28, [[1, 8], [2, 4], [4, 2], [8, 1], [16, 1]], { winner: 92, spent: 128, ends: 8.94, order: [92, 93, 94, 95, 96, 97, 98, 99] }, [92, 28, 8, null],
      ['the winner ends at 8.940 as shipped, for 23 epochs, and at 8.940 with the rule, for 28 epochs', 'the rule pays 8 x 1 + 4 x 1 + 2 x 2 + 1 x 4 + 1 x 8 = 28 epochs: a field times the epochs since the rung before',
        'every trial to the end: 128 epochs, and the lowest loss is 8.940, of trial 92', 'practice: trial 92 leads after 1 epoch, and 8 of 8 trials report a loss that is not a number',
        'practice: with such a loss behind every number, the winner is trial 92, with no number at the end, for 28 epochs', 'as shipped: 23 epochs, and the winner is trial 92, which ends at 8.940', 'with the rule: 28 epochs, and the winner is trial 92, which ends at 8.940', PRACTICE_LINE],
      true, 867, 867, [['trial', 28], ['after 1', 96], ['after 2', 160], ['after 4', 224], ['after 8', 288], ['after 16', 352], ['as shipped', 450], ['with the rule', 640]],
      [['99', 28, INK], ['9.999', 96, INK], ['9.999', 160, DIM], ['9.999', 224, DIM], ['9.999', 288, DIM], ['9.999', 352, DIM], ['stopped after 1', 450, DIM], ['stopped after 1', 640, DIM]], [INK, INK, INK, INK, INK, INK, RED, GREEN], true, true, true, true, true],
    'numbers of two digits, five rungs and losses of 9.999: every text stays inside the picture, the widest being the line under the heading, which ends at 867; the winner of the practice variation has no number at the end');
  for (const given_ of [small, held, late, wide]) {
    for (let t = 0; t <= 30; t += 0.5) {
      const picture = drawn(t, given_.of);
      assert.ok(picture.written.every((entry) => rightOf(entry) <= W && entry.x >= 0) && picture.rects.every((rect) => rect.x >= 0 && rect.x + rect.w <= W && rect.y >= 60 && rect.y + rect.h <= H), `inside the picture at ${t}`);
      assert.deepEqual(meeting(picture), [], `no two texts meet at ${t}`);
    }
  }
});

test('the timeline is a reading pace: seven beats of three to five seconds, thirty seconds in all', () => {
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['field', 'shipped', 'end', 'rungs', 'cost', 'both', 'practice']);
  assert.deepEqual([timeline.beats.map((beat) => beat.duration), Math.round(timeline.duration * 10)], [[4.2, 4.2, 4.4, 4.4, 4.4, 4.2, 4.2], 300], 'thirty seconds: four beats of 4.2 seconds and three of 4.4');
  assert.deepEqual([timeline.markers, timeline.duration], [timeline.beats.map((beat) => beat.start), timeline.beats.reduce((total, beat) => total + beat.duration, 0)], 'a marker at the start of every beat, the first at zero, and no time after the last beat');
  assert.equal(timeline.markers[0], 0);
});

test('captions state the measured results, in the numbers the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['8 trials of a search, each with a learning rate of its own. After 1 epoch trial 7 has the lowest loss, 0.448.', 'As shipped every trial runs 1 epoch, and the leader runs on alone to epoch 8: 15 epochs. The winner is trial 7.',
    'Run to the end, trial 7 is third of 8 with 0.379: trial 6 ends lowest, at 0.345. A fast start did not hold.',
    'The rule: after 1 epoch the better half of the field goes on, 4 of 8 trials, and the rest stops. The rungs come after 1, 2, 4 and 8 epochs, and at each one the field is ranked again.',
    'A rung trains only its field, and only the epochs since the rung before: 8 + 4 + 4 + 4 = 20 epochs. The winner is trial 6, which ends at 0.345.',
    'As shipped: 15 epochs, and a loss of 0.379 at the end. With the rule: 20 epochs and 0.345. That is the lowest loss of the 8 trials, which a run of every trial to the end finds for 64 epochs.',
    'Practice variation: 1 of 8 trials reports a loss that is not a number. Such a loss is ranked behind every number, and the winner is trial 6, for 20 epochs.']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  assert.deepEqual(timeline.beats.map((beat) => beat.caption.length > 60), Array(7).fill(true));
  const epochsOf = trace.rule.rungs.map((rung) => rung[0]);
  assert.equal(output, `${trace.trials.length} trials: the loss of each after an epoch, and how far a search lets it run\n${'trial'.padStart(5)}${epochsOf.map((epoch) => String(epoch).padStart(7)).join('')}   ${'as shipped'.padEnd(17)}with the rule\n${trace.trials.map((row) => `${
    String(row.trial).padStart(5)}${epochsOf.map((epoch) => row.losses[epoch - 1].toFixed(3).padStart(7)).join('')}   ${row.told[0].padEnd(17)}${row.told[1]}\n`).join('')}\nas shipped: ${trace.shipped.spent} epochs, and the winner is trial ${trace.shipped.winner}, which ends at ${
    trace.shipped.ends.toFixed(3)}\nwith the rule: ${trace.rule.spent} epochs, and the winner is trial ${trace.rule.winner}, which ends at ${trace.rule.ends.toFixed(3)}\nevery trial to the end: ${trace.full.spent} epochs, and the lowest loss is ${trace.full.ends.toFixed(3)}, of trial ${
    trace.full.winner}\nOK\n`);
  for (const printed of ['trial      1      2      4      8   as shipped       with the rule\n', '    5  0.542  0.471  0.403  0.351   stopped after 1  stopped after 2\n', '    6  0.456  0.404  0.350  0.345   stopped after 1  the winner\n',
    '    7  0.448  0.385  0.375  0.379   the winner       stopped after 4\n', `\n${OLD_LINE}\n${NEW_LINE}\n${FULL}\nOK\n`]) assert.ok(output.includes(printed), printed);
  assert.equal(practiceOutput, `trial ${trace.practice.leader} leads after 1 epoch, and from then on its loss is not a number\n${trace.practice.rungs.map(([epoch, field]) => `ranked after epoch ${epoch}: ${field.join(' ')}\n`).join('')}the winner is trial ${trace.practice.winner}, with a loss of ${
    trace.practice.ends.toFixed(3)}, for ${trace.practice.spent} epochs\nOK\n`);
  assert.deepEqual(practiceOutput.split('\n').slice(1, 6), ['ranked after epoch 1: 8 7 6 5 4 3 2 1', 'ranked after epoch 2: 7 6 5 8', 'ranked after epoch 4: 6 7', 'ranked after epoch 8: 6', 'the winner is trial 6, with a loss of 0.345, for 20 epochs']);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('the trials come one after the other with their loss after 1 epoch, then the leader runs on alone as shipped, and run to the end it is third', () => {
  const early = drawn(0.1);
  assert.deepEqual([early.written.map((entry) => [entry.text, entry.x, entry.y, entry.color]).slice(0, 2), table(early), boxes(early), early.written.filter((entry) => entry.y > 80 && entry.y < 430).length],
    [[[TITLE, 28, 30, INK], [SECOND, 28, 50, DIM]], [['trial', 28, 72, DIM, 1], ['after 1', 96, 72, DIM, 1]], [], 0], 'at first the heading is there, and the two headings of the trials');
  const some = drawn(at('field', 1.2), still);
  assert.deepEqual([[0.4, 0.5, 0.8, 0.9, 1.1, 1.2, 2.8, 2.9].map((seconds) => scene(at('field', seconds)).rows), table(some), boxes(some), table(some).slice(2)],
    [[0, 1, 1, 2, 2, 3, 7, 8], wantedTable({ rows: 3 }), [], [['1', 28, 92, INK, 1], ['0.911', 96, 92, INK, 1], ['2', 28, 116, INK, 1], ['0.817', 96, 116, INK, 1], ['3', 28, 140, INK, 1], ['0.712', 96, 140, INK, 1]]],
    'after 1.2 seconds three trials are there, each with its number and its loss after 1 epoch');
  const all = drawn(endOf('field'));
  assert.deepEqual([table(all), boxes(all), table(all).filter((entry) => entry[1] === 96).map((entry) => [entry[0], entry[2]])],
    [wantedTable({ rows: 8 }), [], [['after 1', 72], ['0.911', 92], ['0.817', 116], ['0.712', 140], ['0.610', 164], ['0.542', 188], ['0.456', 212], ['0.448', 236], ['0.472', 260]]]);
  const told_ = drawn(at('shipped', 2.9), still);
  assert.deepEqual([[0.4, 0.5, 0.8, 0.9, 1.1, 1.2, 2.8, 2.9].map((seconds) => scene(at('shipped', seconds)).shipped), table(drawn(at('shipped', 1.2), still)), boxes(drawn(at('shipped', 2.8), still)), table(told_).filter((entry) => entry[1] === 450), boxes(told_)],
    [[0, 1, 1, 2, 2, 3, 7, 8], wantedTable({ rows: 8, shipped: 3 }), [[438, 229, 6, 6, RED, 1]], [['as shipped', 450, 72, DIM, 1], [OUT, 450, 92, DIM, 1], [OUT, 450, 116, DIM, 1], [OUT, 450, 140, DIM, 1], [OUT, 450, 164, DIM, 1], [OUT, 450, 188, DIM, 1], [OUT, 450, 212, DIM, 1],
      ['the winner', 450, 236, RED, 1], [OUT, 450, 260, DIM, 1]], [[438, 229, 6, 6, RED, 1]]],
    'as shipped seven trials stop after 1 epoch, and trial 7, which leads, is the winner, in red with a red box before it');
  const ended = drawn(endOf('end'));
  const state = { rows: 8, shipped: 8 };
  assert.deepEqual([[0.35, 0.65, 0.95].map((seconds) => Math.round(scene(at('end', seconds)).rest * 100)), [1.55, 1.85, 2.15].map((seconds) => Math.round(scene(at('end', seconds)).oldResult * 100)), table(drawn(at('end', 0.65), still)).filter((entry) => entry[4] !== 1).length,
    table(drawn(at('end', 0.65), still)).filter((entry) => entry[2] === 236), table(ended), boxes(ended), results(ended).map((entry) => [entry.text, entry.x, entry.y, entry.color]), Math.round(results(drawn(at('end', 1.85), still))[0].alpha * 100), results(drawn(at('end', 1.5), still)).length,
    table(ended).filter((entry) => entry[1] === 288).map((entry) => [entry[0], entry[3]])],
    [[0, 50, 100], [0, 50, 100], 27, [['7', 28, 236, INK, 1], ['0.448', 96, 236, INK, 1], ['0.385', 160, 236, DIM, 0.5], ['0.375', 224, 236, DIM, 0.5], ['0.379', 288, 236, DIM, 0.5], ['the winner', 450, 236, RED, 1]], wantedTable({ ...state, rest: 1 }), wantedBoxes(state),
      [[OLD_LINE, 28, 386, RED]], 50, 0, [['after 8', DIM], ['0.654', DIM], ['0.550', DIM], ['0.457', DIM], ['0.393', DIM], ['0.351', DIM], ['0.345', DIM], ['0.379', DIM], ['0.446', DIM]]],
    'the losses after 2, 4 and 8 epochs come in dim, three headings and three numbers for each of eight trials: at the end trial 7 has 0.379, above the 0.345 of trial 6 and the 0.351 of trial 5');
  assert.deepEqual([28 + 5 * 6.3 * 1.1 < 96, 96 + 7 * 6.3 * 1.1 < 160, 288 + 7 * 6.3 * 1.1 < 450 - 12, 450 + 15 * 6.3 * 1.1 < 640 - 12, 640 + 15 * 6.3 * 1.1 < W, 450 - 12, 640 - 12, 260 + 3 < 296 - 8, 316 + 3 < 342 - 8, 72 + 3 < 92 - 8, 50 + 3 < 72 - 8],
    [true, true, true, true, true, 438, 628, true, true, true, true], 'every column ends before the next begins, and the two lines under the trials stand between the last trial and the practice variation');
});

test('the rule ranks the field at four rungs and lets the better half go on, the losses that a rung ranks by turn bright, and its winner has the lowest loss at the end', () => {
  const before = { rows: 8, shipped: 8, rest: 1 };
  const first = drawn(at('rungs', 1.1), still);
  assert.deepEqual([[0.4, 0.5, 1.1, 1.2, 1.8, 1.9, 2.4, 2.5].map((seconds) => scene(at('rungs', seconds)).rungs), table(first), boxes(first), table(first).filter((entry) => entry[1] === 640).map((entry) => [entry[0], entry[2]]), table(first).filter((entry) => entry[1] === 160 && entry[3] === INK).length],
    [[0, 1, 1, 2, 2, 3, 3, 4], wantedTable({ ...before, rungs: 1 }), wantedBoxes(before), [['with the rule', 72], [OUT, 92], [OUT, 116], [OUT, 140], [OUT, 164]], 0],
    'after the first rung the four trials with the highest loss after 1 epoch are told as stopped, and no loss after 2 epochs is bright yet');
  const secondRung = drawn(at('rungs', 1.8), still);
  assert.deepEqual([table(secondRung), table(secondRung).filter((entry) => entry[1] === 160 && entry[3] === INK).map((entry) => [entry[0], entry[2]]), table(secondRung).filter((entry) => entry[1] === 640).map((entry) => [entry[0], entry[2]]).slice(5), boxes(secondRung)],
    [wantedTable({ ...before, rungs: 2 }), [['0.471', 188], ['0.404', 212], ['0.385', 236], ['0.452', 260]], [['stopped after 2', 188], ['stopped after 2', 260]], wantedBoxes(before)],
    'at the second rung the losses after 2 epochs of trials 5, 6, 7 and 8 are bright, and trials 5 and 8, the two with the higher ones, are told as stopped');
  const thirdRung = drawn(at('rungs', 2.4), still);
  assert.deepEqual([table(thirdRung), table(thirdRung).filter((entry) => entry[1] === 224 && entry[3] === INK).map((entry) => [entry[0], entry[2]]), table(thirdRung).filter((entry) => entry[1] === 640 && entry[2] === 236), table(thirdRung).filter((entry) => entry[1] === 640 && entry[2] === 212)],
    [wantedTable({ ...before, rungs: 3 }), [['0.350', 212], ['0.375', 236]], [['stopped after 4', 640, 236, DIM, 1]], []], 'at the third rung the losses after 4 epochs of trials 6 and 7 are bright, and trial 7 is told as stopped: trial 6 is not told yet');
  const ranked_ = drawn(endOf('rungs'));
  const done = { ...before, rungs: 4 };
  assert.deepEqual([table(ranked_), boxes(ranked_), table(ranked_).filter((entry) => entry[3] === INK && entry[1] > 96 && entry[1] < 450).map((entry) => [entry[0], entry[1], entry[2]]), table(ranked_).filter((entry) => entry[1] === 640).map((entry) => entry[0])],
    [wantedTable(done), [[628, 205, 6, 6, GREEN, 1], [438, 229, 6, 6, RED, 1]], [['0.471', 160, 188], ['0.404', 160, 212], ['0.350', 224, 212], ['0.345', 288, 212], ['0.385', 160, 236], ['0.375', 224, 236], ['0.452', 160, 260]],
      ['with the rule', OUT, OUT, OUT, OUT, 'stopped after 2', 'the winner', 'stopped after 4', 'stopped after 2']],
    'seven losses after the later rungs are bright, 4 + 2 + 1, and trial 6 is the winner in green, with a green box before it');
  const cost = drawn(endOf('cost'));
  assert.deepEqual([[0.35, 0.65, 0.95].map((seconds) => Math.round(scene(at('cost', seconds)).costLine * 100)), [1.55, 1.85, 2.15].map((seconds) => Math.round(scene(at('cost', seconds)).newResult * 100)), table(drawn(at('cost', 0.65), still)).slice(-1), table(cost), boxes(cost),
    results(cost).map((entry) => [entry.text, entry.x, entry.y, entry.color]), Math.round(results(drawn(at('cost', 1.85), still))[1].alpha * 100), results(drawn(at('cost', 1.5), still)).length],
    [[0, 50, 100], [0, 50, 100], [[COST, 28, 296, GREEN, 0.5]], wantedTable({ ...done, costLine: 1 }), wantedBoxes(done), [[OLD_LINE, 28, 386, RED], [NEW_LINE, 28, 404, GREEN]], 50, 1],
    'under the trials stands what the rule pays: 8 trials for 1 epoch, 4 for 1 more, 2 for 2 more and 1 for 4 more, 20 epochs; then its result comes in green under the one as shipped');
  const both = drawn(endOf('both'));
  assert.deepEqual([[0.35, 0.65, 0.95].map((seconds) => Math.round(scene(at('both', seconds)).fullLine * 100)), table(drawn(at('both', 0.65), still)).slice(-1), table(both), boxes(both), both.written.filter((entry) => entry.color === AMBER).length, results(both).length],
    [[0, 50, 100], [[FULL, 28, 316, INK, 0.5]], wantedTable({ ...done, costLine: 1, fullLine: 1 }), wantedBoxes(done), 0, 2], 'then what a run of every trial to the end gives: 64 epochs for the same trial');
});

test('the practice variation has two lines in amber, with the trial that leads and then has no number and the winner when such a loss is ranked last, and a result', () => {
  const practice = drawn(endOf('practice'));
  const amber = practice.written.filter((entry) => entry.color === AMBER && entry.y < 380).map((entry) => [entry.text, entry.x, entry.y]);
  assert.deepEqual([amber, practice.rects.filter((rect) => rect.color === AMBER && rect.y < 440).length, results(practice).map((entry) => [entry.text, entry.color])[2], results(drawn(at('practice', 2.4), still)).length, drawn(at('practice', 0.35), still).written.filter((entry) => entry.color === AMBER).length,
    drawn(at('practice', 0.65), still).written.filter((entry) => entry.color === AMBER).map((entry) => Math.round(entry.alpha * 100)), Math.round(results(drawn(at('practice', 2.85), still))[2].alpha * 100), [0.35, 0.65, 0.95].map((seconds) => Math.round(scene(at('practice', seconds)).practiceLine * 100)),
    [2.55, 2.85, 3.15].map((seconds) => Math.round(scene(at('practice', seconds)).practiceResult * 100))],
    [[[PRACTICE, 28, 342], [PRACTICE_WIN, 28, 364]], 0, [PRACTICE_LINE, AMBER], 2, 0, [50, 50], 50, [0, 50, 100], [0, 50, 100]], 'trial 8 leads after 1 epoch and then has no number; ranked behind every number it does not go on, and trial 6 wins for 20 epochs');
});

test('the steps come in order: the field, the search as shipped, every trial at the end, the rungs of the rule, what the rule pays, the two results, and the practice variation', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where_ = `at ${t.toFixed(2)}`;
    assert.ok([now.rows, now.shipped].every((value) => Number.isInteger(value) && value >= 0 && value <= 8) && Number.isInteger(now.rungs) && now.rungs >= 0 && now.rungs <= 4, where_);
    assert.ok([now.rest, now.oldResult, now.costLine, now.newResult, now.fullLine, now.practiceLine, now.practiceResult].every((value) => value >= 0 && value <= 1), where_);
    if (now.shipped > 0) assert.equal(now.rows, 8, where_);
    if (now.rest > 0) assert.equal(now.shipped, 8, where_);
    if (now.oldResult > 0) assert.equal(now.rest, 1, where_);
    if (now.rungs > 0) assert.equal(now.oldResult, 1, where_);
    if (now.costLine > 0) assert.equal(now.rungs, 4, where_);
    if (now.newResult > 0) assert.equal(now.costLine, 1, where_);
    if (now.fullLine > 0) assert.equal(now.newResult, 1, where_);
    if (now.practiceLine > 0) assert.equal(now.fullLine, 1, where_);
    if (now.practiceResult > 0) assert.equal(now.practiceLine, 1, where_);
  }
  // Each part comes at its moment and not before: a little before it is not there, and a little after it is.
  for (const [kind, from_, field] of [['field', 0.47, 'rows'], ['shipped', 0.47, 'shipped'], ['end', 0.4, 'rest'], ['end', 1.6, 'oldResult'], ['rungs', 0.47, 'rungs'], ['cost', 0.4, 'costLine'], ['cost', 1.6, 'newResult'], ['both', 0.4, 'fullLine'], ['practice', 0.4, 'practiceLine'],
    ['practice', 2.6, 'practiceResult']]) {
    assert.deepEqual([Number(scene(at(kind, from_ - 0.04))[field]) > 0, Number(scene(at(kind, from_ + 0.05))[field]) > 0], [false, true], field);
  }
  assert.deepEqual([[3.1, 3.2].map((seconds) => scene(at('field', seconds)).rows), [3.1, 3.2].map((seconds) => scene(at('shipped', seconds)).shipped), [3.1, 3.2].map((seconds) => scene(at('rungs', seconds)).rungs)], [[8, 8], [8, 8], [4, 4]],
    'the eight trials, what is told of them as shipped, and the four rungs each take 2.7 seconds to come');
  // At every moment the picture agrees with itself: the trials, their losses, what is told of them, the boxes, the two lines under them, and each line of text.
  for (let t = 0; t <= timeline.duration; t += 0.1) {
    const picture = drawn(t, still);
    const now = scene(t);
    const where_ = `at ${t.toFixed(1)}`;
    assert.deepEqual([table(picture), boxes(picture)], [wantedTable(now), wantedBoxes(now)], where_);
    assert.deepEqual([picture.written.filter((entry) => entry.color === AMBER && entry.y < 380).map((entry) => [entry.y, four(entry.alpha)]), results(picture).map((entry) => [entry.y, four(entry.alpha)])],
      [now.practiceLine > 0 ? [[342, four(now.practiceLine)], [364, four(now.practiceLine)]] : [], [...(now.oldResult > 0 ? [[386, four(now.oldResult)]] : []), ...(now.newResult > 0 ? [[404, four(now.newResult)]] : []), ...(now.practiceResult > 0 ? [[422, four(now.practiceResult)]] : [])]], where_);
    assert.ok(picture.written.every((entry) => rightOf(entry) <= W && entry.x >= 0 && entry.align === 'left'), where_);
    assert.deepEqual(meeting(picture), [], where_);
    assert.ok(picture.written.filter((entry) => entry.y === 451 || entry.y < 60).every((entry) => entry.alpha === 1) && picture.rects.every((rect) => rect.alpha === 1), `what does not fade in is drawn in full, ${where_}`);
  }
});

test('the final scene holds the trials with their losses and what both searches make of them, what the rule pays, the practice variation, and the three results, and drawScene runs against a bare 2D context at sampled moments', () => {
  const end = scene(timeline.duration);
  assert.deepEqual([end.finished, scene(timeline.duration - 0.01).finished, end.t, scene(-5).t, scene(999).t, end.beat, end.beatIndex, scene(0).beat, scene(0).beatIndex, end.caption === timeline.beats[6].caption, end.trace === trace],
    [true, false, timeline.duration, 0, timeline.duration, 'practice', 6, 'field', 0, true, true]);
  assert.deepEqual([kinds.map((kind) => scene(beatOf(kind).start).beat), kinds.map((kind) => scene(beatOf(kind).start).caption === beatOf(kind).caption), W, H, STEP_MS], [kinds, Array(7).fill(true), 900, 486, 50], 'a beat is on from its first moment, with its own caption');
  const fields = (now) => [now.rows, now.shipped, now.rest, now.oldResult, now.rungs, now.costLine, now.newResult, now.fullLine, now.practiceLine, now.practiceResult];
  assert.deepEqual(fields(end), [8, 8, 1, 1, 4, 1, 1, 1, 1, 1]);
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    const values = fields(now);
    if (before) values.forEach((value, index) => assert.ok(Number(value) >= Number(before[index]) - 1e-9, `nothing is taken back at ${t}`));
    assert.ok(now.caption.length > 20);
    before = values;
  }
  const { ctx, calls, written: said } = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, still(t));
  said.length = 0;
  drawScene(ctx, scene(timeline.duration));
  assert.deepEqual([...calls].sort(), ['fillRect', 'fillText']);
  const moving = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.1) drawScene(moving.ctx, scene(t));
  assert.deepEqual([...moving.calls].sort(), ['beginPath', 'fillRect', 'fillText', 'measureText', 'rect', 'stroke'], 'in motion the rings are drawn as paths, their texts measured where the canvas can measure');
  const saidAll = said.map((entry) => entry.text);
  for (const text of [TITLE, SECOND, 'trial', 'after 1', 'after 2', 'after 4', 'after 8', 'as shipped', 'with the rule', ...TRIALS.map((line) => String(line.trial)), ...TRIALS.flatMap((line) => line.losses), ...TRIALS.map((line) => line.old), ...TRIALS.map((line) => line.fresh), COST, FULL,
    PRACTICE, PRACTICE_WIN, OLD_LINE, NEW_LINE, PRACTICE_LINE, 'as shipped: the leader after 1 epoch', 'the rule: the better half at each rung', 'practice']) assert.ok(saidAll.includes(text), text);
  assert.deepEqual(said.filter((entry) => entry.y > 376 && entry.y < 430).map((entry) => [entry.color, entry.x, entry.y]), [[RED, X_NOTE, 386], [GREEN, X_NOTE, 404], [AMBER, X_NOTE, 422]]);
  const last = drawn(timeline.duration);
  // Every text of the last frame: the heading and the line under it; seven headings; seven texts for each of eight trials; the two lines under the trials; two lines of the practice variation, three results, and three labels of the key of the picture. Every box: a
  // red one, a green one, and the three of the key.
  assert.deepEqual([last.written.length, 2 + 7 + 56 + 2 + 2 + 3 + 3, last.rects.length, 1 + 1 + 3], [75, 75, 5, 5]);
  const full = { rows: 8, shipped: 8, rest: 1, rungs: 4, costLine: 1, fullLine: 1 };
  assert.deepEqual([table(last), boxes(last), textsAt(last, 342), textsAt(last, 364)], [wantedTable(full), wantedBoxes(full), [[PRACTICE, 28, AMBER]], [[PRACTICE_WIN, 28, AMBER]]]);
  assert.deepEqual([last.rects.filter((rect) => rect.y > 440).map((rect) => [rect.x, rect.y, rect.w, rect.h, rect.color]), last.written.filter((entry) => entry.y === 451).map((entry) => [entry.text, entry.x, entry.color])],
    [[[30, 446, 18, 2, RED], [330, 446, 18, 2, GREEN], [778, 446, 18, 2, AMBER]], [['as shipped: the leader after 1 epoch', 55, DIM], ['the rule: the better half at each rung', 355, DIM], ['practice', 803, DIM]]], 'the key of the picture');
  assert.deepEqual([last.written.filter((entry) => entry.y < 60).map((entry) => [entry.x, entry.y, entry.color]), last.written.every((entry) => entry.alpha === 1), last.rects.every((rect) => rect.alpha === 1), 803 + 8 * 6.3 * 1.1 < W, 355 + 38 * 6.3 * 1.1 < 778, 55 + 36 * 6.3 * 1.1 < 330,
    last.written.every((entry) => entry.align === 'left')], [[[28, 30, INK], [28, 50, DIM]], true, true, true, true, true, true]);
  assert.deepEqual([last.clears, last.written.every((entry) => entry.font === `${entry.y === 30 ? 13 : 10.5}px ui-monospace, Menlo, Consolas, monospace` && entry.base === 'alphabetic'), drawn(11.2).clears],
    [[[0, 0, BG, 1, 0]], true, [[0, 0, BG, 1, 0]]], 'the canvas is cleared once, before anything is drawn; the heading is larger than every other text');
  const faint = recorder();
  faint.ctx.globalAlpha = 0.3;
  drawScene(faint.ctx, still(5));
  assert.deepEqual([faint.clears, faint.written.length > 5 && faint.written.every((entry) => entry.alpha === 1)], [[[0, 0, BG, 1, 0]], true], 'a context that comes in faint is set right before the canvas is cleared');
  const picture = (seconds) => { const out = drawn(seconds); return JSON.stringify([out.written, out.rects]); };
  assert.equal(picture(timeline.duration), picture(timeline.duration + 60), 'the still picture is the frame the animation rests on');
});

// ---------------------------------------------------------------- motion

const when = (kind, seconds) => beatOf(kind).start + seconds;
const drawnAt = (seconds, of = scene) => frame(W, H, of, drawScene, seconds);
const restingAt = (seconds, of = scene) => frame(W, H, (moment) => ({ ...of(moment), motion: undefined }), drawScene, seconds);
// Every 0.02 s of a step, and its very last moment.
const momentsOf = (beat, of = scene) => {
  const out = [];
  for (let t = beat.start; t < beat.start + beat.duration - 1e-6; t += 0.02) out.push([t, drawnAt(t, of)]);
  out.push([beat.start + beat.duration - 1e-6, drawnAt(beat.start + beat.duration - 1e-6, of)]);
  return out;
};
const oneWay = (values, what) => values.forEach((value, step) => step === 0 || assert.ok(value >= values[step - 1] - 1e-9, `${what} only goes one way`));
const howMany = (values) => new Set(values.map((value) => value.toFixed(2))).size;
// An eased run, sampled every 0.02 s: the steps from one frame to the next rise to one peak and then fall, with no
// jump at either end, and the first and the last step are small beside the largest: it starts slowly and settles
// slowly, which a run at an even pace does not.
const smooth = (values, what) => {
  const steps = values.slice(1).map((value, k) => value - values[k]);
  const peak = steps.indexOf(Math.max(...steps));
  steps.forEach((step, k) => k === 0 || assert.ok(k <= peak ? step >= steps[k - 1] - 1e-9 : step <= steps[k - 1] + 1e-9, `${what} runs smoothly, with no jump`));
  const moving = steps.filter((step) => step > 1e-9);
  assert.ok(moving.length >= 5 && moving[0] < steps[peak] / 2 && moving.at(-1) < steps[peak] / 2, `${what} starts slowly and settles slowly`);
};
// One part through the moments of a step: when it is drawn, and where.
const track = (moments, pick) => moments.map(([t, picture]) => [t, pick(picture)]).filter(([, item]) => item);
// A part that drops (or, with `below`, rises) DROP px into its place and settles there within `soon` seconds of coming
// in, fading in as it comes; gives when it was first drawn.
const settlesOn = (items, rest, what, below = false, soon = 0.4) => {
  const values = items.map(([, item]) => item.y);
  assert.ok(values.length > 0, `${what} is drawn`);
  oneWay(below ? values.map((y) => -y) : values, what);
  assert.ok(howMany(values) >= 5 && within(values[0], rest + (below ? DROP : -DROP), 1) && within(values.at(-1), rest), `${what} comes ${DROP} px into place`);
  smooth(below ? values.map((y) => -y) : values, what);
  assert.ok(items.find(([, item]) => within(item.y, rest))[0] - items[0][0] <= soon, `${what} is in place within ${soon} seconds of coming in`);
  const alphas = items.map(([, item]) => item.alpha);
  oneWay(alphas, `${what}, fading in`);
  assert.ok(alphas[0] < 0.2 && alphas.at(-1) === 1, `${what} fades in as it comes`);
  return items[0][0];
};
// When a part that comes in is first in its place.
const landedOf = (items, rest) => items.find(([, item]) => within(item.y, rest))[0];
// A text anywhere from DROP px above its place (or, with `below`, under it); and a box of 6 before the winner of a
// search, which stands 7 above the line of its trial, anywhere from DROP px above its place.
const textOf = (text, x, y, below = false) => (picture) => picture.texts.find((item) => item.alpha > 0 && item.text === text && within(item.x, x, 1e-6) && (below ? item.y >= y && item.y <= y + DROP : item.y <= y && item.y >= y - DROP));
const boxAt = (x, y, color) => (picture) => picture.rects.find((item) => item.alpha > 0 && item.color === color && item.w === 6 && item.h === 6 && within(item.x, x, 1e-6) && item.y <= y - 7 && item.y >= y - 7 - DROP);
// A ring that closes in on a box from CLOSE_IN px out, in its colour, with an eased run, and fades once it has closed:
// 0.3 seconds to close, 0.05 closed, and 0.4 to fade; gives when it was first drawn.
const closesOn = (moments, color, box, what) => {
  const own = (picture) => picture.paths.find((item) => item.kind === 'stroke' && item.color === color && item.alpha > 0 && within((item.box[0] + item.box[2]) / 2, box[0] + box[2] / 2, 1e-6)
    && within((item.box[1] + item.box[3]) / 2, box[1] + box[3] / 2, 1e-6) && within(item.box[3] - item.box[1] - (item.box[2] - item.box[0]), box[3] - box[2], 1e-6));
  const items = moments.map(([t, picture]) => [t, own(picture)]).filter(([, item]) => item);
  const widths = items.map(([, item]) => item.box[2] - item.box[0]);
  assert.ok(widths.length > 0, `${what} is ringed`);
  oneWay(widths.map((w) => -w), `the ring on ${what}`);
  assert.ok(howMany(widths) >= 5 && within(widths[0], box[2] + 2 * CLOSE_IN, 0.6) && within(widths.at(-1), box[2], 1e-6), `the ring on ${what} is seen closing in`);
  smooth(widths.map((w) => -w), `the ring on ${what}`);
  assert.ok(within(items.find(([, item]) => within(item.box[2] - item.box[0], box[2], 1e-6))[0] - items[0][0], 0.29, 0.03), `the ring on ${what} closes in 0.3 seconds`);
  const alphas = items.filter(([, item]) => within(item.box[2] - item.box[0], box[2], 1e-6)).map(([, item]) => item.alpha);
  oneWay(alphas.map((alpha) => -alpha), `the ring on ${what}, fading`);
  assert.ok(alphas[0] === 1 && alphas.at(-1) < 0.1, `the ring on ${what} fades once it has closed`);
  assert.ok(within(items.at(-1)[0] - items[0][0], 0.73, 0.03), `the ring on ${what} is gone 0.75 seconds after it came`);
  return items[0][0];
};
// The rings drawn in a step, each once, by colour and centre: a centre within half a pixel of one already found is the
// same ring, whatever the rounding of its sides.
const ringsOf = (moments) => {
  const seen = [];
  for (const [, picture] of moments) {
    for (const item of picture.paths) {
      if (item.kind !== 'stroke' || item.alpha <= 0) continue;
      const x = (item.box[0] + item.box[2]) / 2, y = (item.box[1] + item.box[3]) / 2;
      if (!seen.some((one) => one.color === item.color && Math.abs(one.x - x) < 0.5 && Math.abs(one.y - y) < 0.5)) seen.push({ color: item.color, x, y });
    }
  }
  return seen;
};
// Worked out here, where the canvas cannot measure and a sign is 6.3 px wide: the box of a part of a line of text,
// `pad` px out; and of a stretch of a line from `x` to the end of a text at `to`.
const partBox = (x, y, before, text, pad) => [x + before.length * 6.3 - pad, y - 9 - pad, text.length * 6.3 + 2 * pad, 11 + 2 * pad];
const reachBox = (x, y, to, text, pad) => [x - pad, y - 9 - pad, to + text.length * 6.3 - x + 2 * pad, 11 + 2 * pad];
// The trials that each rung of the rule ranks, from the first rung to the last.
const FIELDS = [[7, 6, 8, 5, 4, 3, 2, 1], [7, 6, 8, 5], [6, 7], [6]];

test('in motion each trial drops into its line as it fades in, its number and its loss after 1 epoch together, one every 0.34 seconds; then a white ring closes on trial 7, which leads after 1 epoch, and on its loss', () => {
  const moments = momentsOf(beatOf('field'));
  const gap = 2.7 / 8;
  const came = TRIALS.map((line, place) => {
    const number = settlesOn(track(moments, textOf(String(line.trial), 28, Y(place))), Y(place), `the number of trial ${line.trial}`);
    assert.ok(within(settlesOn(track(moments, textOf(line.losses[0], 96, Y(place))), Y(place), `the loss of trial ${line.trial} after 1 epoch`), number), 'its number and its loss together');
    assert.ok(landedOf(track(moments, textOf(String(line.trial), 28, Y(place))), Y(place)) - number >= gap - 0.05, `trial ${line.trial} takes its whole turn to come in`);
    return number;
  });
  assert.ok(came.every((t, place) => within(t, when('field', 0.47 + gap * place), 0.03)), 'a trial every 0.34 seconds from 0.47');
  const leader = closesOn(moments, INK, reachBox(28, Y(6), 96, '0.448', 4), 'trial 7 and its loss after 1 epoch');
  assert.ok(within(leader, when('field', 3.3), 0.03) && leader > came[7] + gap, 'once every trial stands');
  assert.equal(ringsOf(moments).length, 1, 'one ring in this step');
});

test('in motion what is told of each trial as shipped drops into its line as it fades in, one every 0.34 seconds, with the heading, and the red box with the winner; then a red ring closes on trial 7, which runs on alone, and its box', () => {
  const moments = momentsOf(beatOf('shipped'));
  const gap = 2.7 / 8;
  const came = TRIALS.map((line, place) => {
    const items = track(moments, textOf(line.old, 450, Y(place)));
    const told_ = settlesOn(items, Y(place), `trial ${line.trial} as shipped`);
    assert.ok(landedOf(items, Y(place)) - told_ >= gap - 0.05 && items.every(([, item]) => item.color === (line.old === 'the winner' ? RED : DIM)), `trial ${line.trial} takes its whole turn, in its colour`);
    return told_;
  });
  assert.ok(came.every((t, place) => within(t, when('shipped', 0.47 + gap * place), 0.03)), 'one every 0.34 seconds from 0.47');
  assert.ok(within(settlesOn(track(moments, textOf('as shipped', 450, 72)), 72, 'the heading as shipped'), came[0]), 'the heading with the first');
  assert.ok(within(settlesOn(track(moments, boxAt(438, Y(6), RED)), Y(6) - 7, 'the red box'), came[6]), 'the red box with the winner');
  const winner = closesOn(moments, RED, reachBox(438, Y(6), 450, 'the winner', 3), 'the winner as shipped and its box');
  assert.ok(within(winner, when('shipped', 3.3), 0.03), 'once every trial is told');
  assert.equal(ringsOf(moments).length, 1, 'one ring in this step');
});

test('in motion the losses after 2, 4 and 8 epochs drop in column by column as they fade in, each column with its heading, a quarter of a second apart; the line as shipped rises in; then a red ring closes on where trial 7 ends, and a green ring on where trial 6 ends, lower', () => {
  const moments = momentsOf(beatOf('end'));
  const heads = RUNGS.slice(1).map((epoch, later) => {
    const items = track(moments, textOf(`after ${epoch}`, X(later + 1), 72));
    const head = settlesOn(items, 72, `the heading after ${epoch}`, false, 0.45);
    TRIALS.forEach((line, place) => assert.ok(within(settlesOn(track(moments, textOf(line.losses[later + 1], X(later + 1), Y(place))), Y(place), `the loss of trial ${line.trial} after ${epoch}`, false, 0.45), head), 'the column comes together'));
    assert.ok(landedOf(items, 72) - head >= 0.35, `the column after ${epoch} takes 0.4 seconds to come`);
    return head;
  });
  assert.ok(heads.every((t, k) => within(t, when('end', 0.4 + 0.25 * k), 0.03)), 'a column every quarter of a second from 0.4');
  const line = settlesOn(track(moments, textOf(OLD_LINE, 28, 386, true)), 386, 'the line as shipped', true, 0.6);
  const seventh = closesOn(moments, RED, partBox(288, Y(6), '', '0.379', 2), 'where trial 7 ends');
  const sixth = closesOn(moments, GREEN, partBox(288, Y(5), '', '0.345', 2), 'where trial 6 ends');
  assert.ok(within(line, when('end', 1.6), 0.03) && within(seventh, when('end', 2.3), 0.03) && within(sixth, when('end', 2.9), 0.03), 'the line at 1.6, then trial 7 at 2.3 and trial 6 at 2.9');
  assert.equal(ringsOf(moments).length, 2, 'two rings in this step');
});

test('in motion what the rule tells of the trials drops in rung by rung as it fades in, with its heading: four trials at the first rung, two at the second, one at the third, and the winner with its green box at the last; white rings close on the losses that each rung ranks by as it comes, bright by then; then a green ring on the winner', () => {
  const moments = momentsOf(beatOf('rungs'));
  const gap = 2.7 / 4;
  const came = TRIALS.map((line, place) => {
    const items = track(moments, textOf(line.fresh, 640, Y(place)));
    const told_ = settlesOn(items, Y(place), `trial ${line.trial} with the rule`, false, 0.7);
    assert.ok(within(told_, when('rungs', 0.47 + gap * RUNGS.indexOf(line.far)), 0.03), `trial ${line.trial} at the rung after which it stops`);
    assert.ok(landedOf(items, Y(place)) - told_ >= gap - 0.05 && items.every(([, item]) => item.color === (line.fresh === 'the winner' ? GREEN : DIM)), `trial ${line.trial} takes the whole turn of its rung, in its colour`);
    return told_;
  });
  assert.ok(within(settlesOn(track(moments, textOf('with the rule', 640, 72)), 72, 'the heading with the rule', false, 0.7), came[0]), 'the heading with the first rung');
  assert.ok(within(settlesOn(track(moments, boxAt(628, Y(5), GREEN)), Y(5) - 7, 'the green box', false, 0.7), came[5]), 'the green box with the winner');
  FIELDS.forEach((field, rung) => field.forEach((trial) => {
    const loss = TRIALS[trial - 1].losses[rung];
    const ringed = closesOn(moments, INK, partBox(X(rung), Y(trial - 1), '', loss, 2), `the loss of trial ${trial} after ${RUNGS[rung]}`);
    assert.ok(within(ringed, when('rungs', 0.47 + gap * rung + 0.05), 0.03), `at the rung after ${RUNGS[rung]} epochs`);
    assert.equal(textOf(loss, X(rung), Y(trial - 1))(moments.find(([t]) => t >= ringed)[1]).color, INK, `the loss of trial ${trial} after ${RUNGS[rung]} is bright when it is ringed`);
  }));
  const winner = closesOn(moments, GREEN, reachBox(628, Y(5), 640, 'the winner', 3), 'the winner with the rule and its box');
  assert.ok(within(winner, when('rungs', 3.3), 0.03), 'once the last rung is done');
  assert.equal(ringsOf(moments).length, 8 + 4 + 2 + 1 + 1, 'sixteen rings in this step');
});

test('in motion the line of what the rule pays rises in, and green rings close on what each rung pays, one after another, and then on the sum; the result of the rule rises in, and a green ring closes on its winner and where it ends', () => {
  const moments = momentsOf(beatOf('cost'));
  const line = settlesOn(track(moments, textOf(COST, 28, 296, true)), 296, 'what the rule pays', true, 0.6);
  const terms = ['8 x 1', '4 x 1', '2 x 2', '1 x 4'].map((term, k, all) => closesOn(moments, GREEN, partBox(28, 296, `the rule pays ${all.slice(0, k).map((one) => `${one} + `).join('')}`, term, 2), `the rung that pays ${term}`));
  assert.ok(terms.every((t, k) => within(t, when('cost', 1.0 + 0.3 * k), 0.03)), 'a rung every 0.3 seconds from 1.0');
  const sum = closesOn(moments, GREEN, partBox(28, 296, 'the rule pays 8 x 1 + 4 x 1 + 2 x 2 + 1 x 4 = ', '20 epochs', 2), 'the sum');
  const result = settlesOn(track(moments, textOf(NEW_LINE, 28, 404, true)), 404, 'the result of the rule', true, 0.6);
  const winner = closesOn(moments, GREEN, partBox(28, 404, 'with the rule: 20 epochs, and the winner is ', 'trial 6, which ends at 0.345', 2), 'the winner of the rule and where it ends');
  assert.ok(within(line, when('cost', 0.4), 0.03) && within(sum, when('cost', 2.4), 0.03) && within(result, when('cost', 1.6), 0.03) && within(winner, when('cost', 3.0), 0.03), 'the line at 0.4, the sum at 2.4, the result at 1.6 and its winner at 3.0');
  assert.equal(ringsOf(moments).length, 4 + 1 + 1, 'six rings in this step');
});

test('in motion the line of a run of every trial to the end rises in; then red rings close on what the search as shipped pays and where its winner ends, green rings on the same of the rule, and white rings on the same of a run of every trial to the end', () => {
  const moments = momentsOf(beatOf('both'));
  const line = settlesOn(track(moments, textOf(FULL, 28, 316, true)), 316, 'every trial to the end', true, 0.6);
  const pairs_ = [[RED, 386, 'as shipped: ', '15 epochs', OLD_LINE, '0.379'], [GREEN, 404, 'with the rule: ', '20 epochs', NEW_LINE, '0.345'], [INK, 316, 'every trial to the end: ', '64 epochs', FULL, '0.345, of trial 6']]
    .map(([color, y, before, spent, text, ends]) => [closesOn(moments, color, partBox(28, y, before, spent, 2), `${spent} at ${y}`), closesOn(moments, color, partBox(28, y, text.slice(0, -ends.length), ends, 2), `${ends} at ${y}`)]);
  assert.ok(within(line, when('both', 0.4), 0.03) && pairs_.every((pair, k) => pair.every((t) => within(t, when('both', 1.1 + 0.7 * k), 0.03))), 'the line at 0.4, then each pair together: as shipped at 1.1, the rule at 1.8, every trial to the end at 2.5');
  assert.equal(ringsOf(moments).length, 6, 'six rings in this step');
});

test('in motion the two lines of the practice rise in, and amber rings close on the trial that leads, on its loss that is not a number, and on the winner; then the result of the practice rises in, and an amber ring closes on where such a loss is ranked', () => {
  const moments = momentsOf(beatOf('practice'));
  const lead = settlesOn(track(moments, textOf(PRACTICE, 28, 342, true)), 342, 'the first line of the practice', true, 0.6);
  assert.ok(within(settlesOn(track(moments, textOf(PRACTICE_WIN, 28, 364, true)), 364, 'the second line of the practice', true, 0.6), lead), 'both lines together');
  const leads = closesOn(moments, AMBER, partBox(28, 342, 'practice: ', 'trial 8 leads after 1 epoch', 2), 'the trial that leads');
  const lost = closesOn(moments, AMBER, partBox(28, 342, PRACTICE.slice(0, -'a loss that is not a number'.length), 'a loss that is not a number', 2), 'the loss that is not a number');
  const winner = closesOn(moments, AMBER, partBox(28, 364, 'practice: with such a loss behind every number, ', 'the winner is trial 6', 2), 'the winner of the practice');
  const result = settlesOn(track(moments, textOf(PRACTICE_LINE, 28, 422, true)), 422, 'the result of the practice', true, 0.6);
  const last = closesOn(moments, AMBER, partBox(28, 422, 'practice: a loss that is not a number is ', 'ranked last', 2), 'where such a loss is ranked');
  assert.ok([[lead, 0.4], [leads, 1.0], [lost, 1.6], [winner, 2.2], [result, 2.6], [last, 3.3]].every(([t, seconds]) => within(t, when('practice', seconds), 0.03)), 'the lines at 0.4, the rings at 1.0, 1.6 and 2.2, the result at 2.6 and its ring at 3.3');
  assert.equal(ringsOf(moments).length, 4, 'four rings in this step');
});

test('every step ends on the picture at rest: no ring is left, every part is either not there yet or in place, and the frame is the one drawn without motion', () => {
  assert.deepEqual([DROP, CLOSE_IN], [8, 6], 'a part comes 8 px into its place, and a ring closes in from 6 px out');
  const picture = (out) => JSON.stringify([out.rects, out.strokes, out.texts, out.paths]);
  for (const beat of timeline.beats) {
    const end = beat.start + beat.duration - 1e-6;
    const { motion } = scene(end);
    assert.deepEqual(motion.rings, [], `${beat.kind}: no ring`);
    const values = [...motion.rows, ...motion.told, ...motion.rungs, ...motion.columns, ...Object.values(motion.texts)];
    assert.ok(values.length === 8 + 8 + 4 + 3 + 6 && values.every((value) => value === 0 || value === 1), `${beat.kind}: every part is either not there yet or in place`);
    assert.equal(picture(drawnAt(end)), picture(restingAt(end)), `${beat.kind}: the moving picture ends on the picture at rest`);
  }
});

test('for other searches too every step ends on the picture at rest, and the rings follow the search: two trials, a leader that ends lowest, a trial stopped that would have ended lowest, and five rungs', () => {
  const picture = (out) => JSON.stringify([out.rects, out.strokes, out.texts, out.paths]);
  const small = other({ epochs: 2, losses: [[3, [0.5, 0.2]], [1, [0.4, 0.3]]], practice: [[1, [0.3, 0.3]], [2, [0.4, 0.1]], [5, [0.35, 0.2]]] });
  const held = other({ epochs: 4, losses: [[1, [0.3, 0.25, 0.2, 0.1]], [2, [0.5, 0.4, 0.3, 0.2]], [3, [0.6, 0.5, 0.45, 0.4]]], practice: [[1, [null, null, null, null]], [5, [0.5, null, 0.3, 0.2]], [9, [0.6, 0.5, null, null]]] });
  const late = other({ epochs: 4, losses: [[1, [0.55, 0.5, 0.3, 0.1]], [2, [0.5, 0.45, 0.42, 0.4]], [3, [0.6, 0.5, 0.45, 0.42]], [4, [0.8, 0.75, 0.7, 0.65]]], practice: [[1, [0.5, 0.5, 0.5, 0.5]], [2, [0.6, 0.6, 0.6, 0.6]]] });
  const wide = other({ epochs: 16, losses: [0, 1, 2, 3, 4, 5, 6, 7].map((place) => [92 + place, Array.from({ length: 16 }, (unused, epoch) => (place === 7 ? 9.999 : Math.round((9 + (place + 1) / 10 - (epoch + 1) / 100) * 1000) / 1000))]),
    practice: [0, 1, 2, 3, 4, 5, 6, 7].map((place) => [92 + place, [Math.round((9 + (place + 1) / 10) * 1000) / 1000, ...Array(15).fill(null)]]) });
  for (const some of [small, held, late, wide]) {
    for (const beat of some.line.beats) {
      const end = beat.start + beat.duration - 1e-6;
      assert.deepEqual(some.of(end).motion.rings, [], `${beat.kind}: no ring`);
      assert.equal(picture(drawnAt(end, some.of)), picture(restingAt(end, some.of)), `${beat.kind}: the picture at rest`);
    }
  }
  const beatIn = (some, kind) => some.line.beats.find((beat) => beat.kind === kind);
  // The rings of a step, each inside the picture.
  const count = (some, kind) => {
    const moments = momentsOf(beatIn(some, kind), some.of);
    moments.forEach(([t, frame_]) => frame_.paths.forEach((path) => assert.ok(path.box[0] >= 0 && path.box[2] <= W && path.box[1] >= 60 && path.box[3] <= H, `a ring inside the picture at ${t.toFixed(2)}`)));
    return ringsOf(moments).length;
  };
  const KINDS = ['field', 'shipped', 'end', 'rungs', 'cost', 'both', 'practice'];
  // Two trials, of which the leader after 1 epoch is not the one that ends lowest: two rungs, and two parts of what the rule pays.
  assert.deepEqual(KINDS.map((kind) => count(small, kind)), [1, 1, 2, 2 + 1 + 1, 2 + 1 + 1, 6, 4]);
  const smallEnd = momentsOf(beatIn(small, 'end'), small.of);
  assert.ok(within(closesOn(smallEnd, RED, partBox(160, 116, '', '0.300', 2), 'where trial 1 ends'), beatIn(small, 'end').start + 2.3, 0.03)
    && within(closesOn(smallEnd, GREEN, partBox(160, 92, '', '0.200', 2), 'where trial 3 ends'), beatIn(small, 'end').start + 2.9, 0.03), 'the leader at 2.3 and the lowest at 2.9, in the last column');
  assert.ok(within(settlesOn(track(smallEnd, textOf('after 2', 160, 72)), 72, 'the one column', false, 0.45), beatIn(small, 'end').start + 0.4, 0.03), 'one column, at 0.4');
  const smallCost = momentsOf(beatIn(small, 'cost'), small.of);
  assert.ok(['2 x 1', '1 x 1'].every((term, k, all) => within(closesOn(smallCost, GREEN, partBox(28, 296, `the rule pays ${all.slice(0, k).map((one) => `${one} + `).join('')}`, term, 2), term), beatIn(small, 'cost').start + 1.0 + 0.9 * k, 0.03)),
    'the two parts of what the rule pays at 1.0 and at 1.9');
  // A leader that also ends lowest: one ring at the end, green, as soon as the line as shipped stands; two columns, at 0.4 and 0.9.
  assert.deepEqual(KINDS.map((kind) => count(held, kind)), [1, 1, 1, 3 + 1 + 1 + 1, 3 + 1 + 1, 6, 4]);
  const heldEnd = momentsOf(beatIn(held, 'end'), held.of);
  assert.ok(within(closesOn(heldEnd, GREEN, partBox(224, 92, '', '0.100', 2), 'where the leader ends, lowest'), beatIn(held, 'end').start + 2.3, 0.03), 'at 2.3 seconds, since there is no other trial to ring');
  assert.ok([[2, 160, 0.4], [4, 224, 0.9]].every(([epoch, x, seconds]) => within(settlesOn(track(heldEnd, textOf(`after ${epoch}`, x, 72)), 72, `the column after ${epoch}`, false, 0.45), beatIn(held, 'end').start + seconds, 0.03)), 'two columns, at 0.4 and 0.9');
  // A trial second after 1 epoch that would have ended lowest: three rungs; the leader and the lowest are rung at the end in the column after 4.
  assert.deepEqual(KINDS.map((kind) => count(late, kind)), [1, 1, 2, 4 + 2 + 1 + 1, 3 + 1 + 1, 6, 4]);
  const lateEnd = momentsOf(beatIn(late, 'end'), late.of);
  closesOn(lateEnd, RED, partBox(224, 116, '', '0.400', 2), 'where trial 2 ends');
  closesOn(lateEnd, GREEN, partBox(224, 92, '', '0.100', 2), 'where trial 1 ends');
  const lateRungs = momentsOf(beatIn(late, 'rungs'), late.of);
  assert.ok([[0, 2, 96, 116, '0.500'], [1, 1, 160, 92, '0.500'], [2, 2, 224, 116, '0.400']].every(([rung, trial, x, y, loss]) => within(closesOn(lateRungs, INK, partBox(x, y, '', loss, 2), `trial ${trial} at rung ${rung + 1}`), beatIn(late, 'rungs').start + 0.47 + 0.9 * rung + 0.05, 0.03)),
    'three rungs, 0.9 seconds apart');
  // Five rungs: sixteen losses and the winner; five parts of what the rule pays; four columns, a sixth of a second apart; and the leader ends lowest.
  assert.deepEqual(KINDS.map((kind) => count(wide, kind)), [1, 1, 1, 8 + 4 + 2 + 1 + 1 + 1, 5 + 1 + 1, 6, 4]);
  const wideRungs = momentsOf(beatIn(wide, 'rungs'), wide.of);
  assert.ok([[3, 288, '9.020'], [4, 352, '8.940']].every(([rung, x, loss]) => within(closesOn(wideRungs, INK, partBox(x, 92, '', loss, 2), `trial 92 at rung ${rung + 1}`), beatIn(wide, 'rungs').start + 0.47 + 0.54 * rung + 0.05, 0.03)), 'five rungs, 0.54 seconds apart');
  const wideCost = momentsOf(beatIn(wide, 'cost'), wide.of);
  assert.ok(['8 x 1', '4 x 1', '2 x 2', '1 x 4', '1 x 8'].every((term, k, all) => within(closesOn(wideCost, GREEN, partBox(28, 296, `the rule pays ${all.slice(0, k).map((one) => `${one} + `).join('')}`, term, 2), term), beatIn(wide, 'cost').start + 1.0 + 0.225 * k, 0.03)),
    'five parts of what the rule pays, from 1.0 to 1.9');
  const wideEnd = momentsOf(beatIn(wide, 'end'), wide.of);
  assert.ok([2, 4, 8, 16].every((epoch, k) => within(settlesOn(track(wideEnd, textOf(`after ${epoch}`, 160 + 64 * k, 72)), 72, `the column after ${epoch}`, false, 0.45), beatIn(wide, 'end').start + 0.4 + 0.5 * k / 3, 0.03)), 'four columns, from 0.4 to 0.9');
  assert.ok(within(closesOn(wideEnd, GREEN, partBox(352, 92, '', '8.940', 2), 'where trial 92 ends, lowest'), beatIn(wide, 'end').start + 2.3, 0.03), 'the leader ends lowest');
});
