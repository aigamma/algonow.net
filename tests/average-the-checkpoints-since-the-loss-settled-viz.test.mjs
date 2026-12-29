// The lesson animation must replay the real averages: its trace is compared
// with the fixture the Python suite derives from solution.py,
// practice_answer.py, and starter.py, its timeline must be a reading pace,
// and its scenes must stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, loss, average, asShipped, settled, sinceSettled, update, byHalves, keptUpToDate, three, many, versus, againstBest, view, lowestPoint, ring, geometry, stripX,
  WIDE_BOX, CLOSE_BOX, WIDE_MARGIN, CLOSE_MARGIN, RAYS, CLOSE_RINGS, WIDE_RINGS, X_NOTE, HEAD, X_LEGEND, LEGEND_TOP, LEGEND_ROW, RINGS_NOTE, STRIP_X, STRIP_STEP, STRIP_NUMBERS, STRIP_LOSSES, STRIP_NOTE, W, H } from '../scenarios/average-the-checkpoints-since-the-loss-settled/visuals/settledAverageModel.js';
import { DROP, ease } from '../src/viz/lessonMotion.js';
import { near as within } from './helpers/lesson-motion.mjs';

const at = (relative) => new URL(`../scenarios/average-the-checkpoints-since-the-loss-settled/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(at('run.json'), 'utf8'));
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
const two = (value) => Math.round(value * 100) / 100;
const N = data.checkpoints.length;
// The loss another way: for each row the score of its right answer, and a form of the same quantity that stays exact for a score of any size.
const lossAnother = (weights, rows) => rows.reduce((total, [first, second, answer]) => { const right = (answer === 1 ? 1 : -1) * (weights[0] * first + weights[1] * second); return total + Math.log1p(Math.exp(-Math.abs(right))) + Math.max(-right, 0); }, 0) / rows.length;
// The mean of checkpoints another way: place by place, a share of each at a time.
const averageAnother = (checkpoints) => { const mean = checkpoints[0].map(() => 0); for (const checkpoint of checkpoints) checkpoint.forEach((value, place) => { mean[place] += value / checkpoints.length; }); return mean; };
// A view worked out here: the points in the middle of a box, one scale along both axes, and a margin around them.
function viewOf(points, box, margin) {
  const xs = points.map((point) => point[0]), ys = points.map((point) => point[1]);
  const lowX = Math.min(...xs), highX = Math.max(...xs), lowY = Math.min(...ys), highY = Math.max(...ys);
  const scale = Math.min(box.width / (Math.max(highX - lowX, 0.5) * (1 + 2 * margin)), box.height / (Math.max(highY - lowY, 0.5) * (1 + 2 * margin)));
  const middle = [(lowX + highX) / 2, (lowY + highY) / 2];
  return { scale, middle, x: (value) => box.left + box.width / 2 + (value - middle[0]) * scale, y: (value) => box.top + box.height / 2 - (value - middle[1]) * scale,
    back: (px, py) => [middle[0] + (px - box.left - box.width / 2) / scale, middle[1] - (py - box.top - box.height / 2) / scale],
    holds: (px, py) => px >= box.left && px <= box.left + box.width && py >= box.top && py <= box.top + box.height };
}
const BOX_WIDE = { left: 28, top: 82, width: 402, height: 210 }, BOX_CLOSE = { left: 470, top: 82, width: 260, height: 210 };
const SINCE = data.checkpoints.slice(4);
const MEAN = averageAnother(SINCE), EVERY = averageAnother(data.checkpoints);
const HALVES = SINCE.reduce((mean, checkpoint, count) => (count === 0 ? [...checkpoint] : mean.map((old, place) => (old + checkpoint[place]) / 2)), []);
const wide = viewOf(data.checkpoints, BOX_WIDE, 0.1);
const close = viewOf([...SINCE, MEAN, HALVES], BOX_CLOSE, 0.35);
const spot = (look, point) => [two(look.x(point[0])), two(look.y(point[1]))];
function seeded(seed) {
  let state = seed;
  return () => { state = (state * 1103515245 + 12345) % 2147483648; return (Math.floor(state / 65536) % 10000 + 0.5) / 10000; };
}
// A context that writes down what is drawn: texts, filled and outlined boxes, filled and outlined circles, and lines.
function recorder() {
  const calls = new Set();
  const written = [], rects = [], boxes = [], discs = [], circles = [], lines = [];
  const state = { globalAlpha: 1 };
  let segments = [], pen = null, arcs = [];
  const ctx = new Proxy({}, {
    get: (target, name) => (name === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(name));
      if (name === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle, alpha: state.globalAlpha, align: state.textAlign });
      if (name === 'fillRect' && state.fillStyle !== BG) rects.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.fillStyle });
      if (name === 'strokeRect') boxes.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.strokeStyle, width: state.lineWidth });
      if (name === 'beginPath') { segments = []; pen = null; arcs = []; }
      if (name === 'moveTo') pen = [args[0], args[1]];
      if (name === 'lineTo') { segments.push([pen, [args[0], args[1]]]); pen = [args[0], args[1]]; }
      if (name === 'arc') arcs.push({ x: args[0], y: args[1], r: args[2] });
      if (name === 'fill') for (const arc of arcs) discs.push({ ...arc, color: state.fillStyle, alpha: state.globalAlpha });
      if (name === 'stroke') {
        for (const arc of arcs) circles.push({ ...arc, color: state.strokeStyle, width: state.lineWidth, alpha: state.globalAlpha });
        if (segments.length > 0) lines.push({ segments, color: state.strokeStyle, width: state.lineWidth, alpha: state.globalAlpha });
      }
      return undefined;
    }),
    set: (target, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written, rects, boxes, discs, circles, lines };
}
// The scene without its motion: every part as the fields of the scene give it, as a reader who has turned motion off
// sees it at every moment, and as every step ends.
const resting = (seconds, of = scene) => ({ ...of(seconds), motion: undefined });
const drawn = (seconds, of = scene) => { const out = recorder(); drawScene(out.ctx, resting(seconds, of)); return out; };
// What stands in the two pictures, without the key at the bottom.
const inPictures = (list) => list.filter((item) => item.y < 300);
const discsOf = (picture, color) => inPictures(picture.discs).filter((disc) => disc.color === color).map((disc) => [two(disc.x), two(disc.y), disc.r]);
const circlesOf = (picture, color) => inPictures(picture.circles).filter((one) => one.color === color).map((one) => [two(one.x), two(one.y), one.r, one.width]);
const legend = (picture) => picture.written.filter((entry) => entry.x === 746).map((entry) => [entry.text, entry.y, entry.color]);
const results = (picture) => picture.written.filter((entry) => entry.y > 376 && entry.y < 430);
const strip = (picture, y) => picture.written.filter((entry) => entry.y === y && entry.align === 'center').map((entry) => [entry.text, entry.x, entry.color]);
const other = (checkpoints, first = 0) => { const given = { ...data, checkpoints, practice: { first } }; const traced = buildTrace(given); const line = buildTimeline(traced); return { given, traced, line, words: line.beats.map((beat) => beat.caption).join(' '), of: (seconds) => sceneAt(line, traced, given, seconds) }; };

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual([trace.first, trace.best, trace.count, trace.rows, trace.last.loss, trace.shipped, trace.rule, trace.lowest, trace.limit, trace.practice.running, trace.practice.halves],
    [4, 5, 12, 16, 0.343242, { weights: [0.816667, -0.9125], loss: 0.428575 }, { weights: [2.23625, -1.63375], loss: 0.322668 }, 0.326787, 0.359466, { weights: [2.23625, -1.63375], loss: 0.322668 }, { weights: [2.294375, -1.851094], loss: 0.325665 }]);
  for (const weights of [...data.checkpoints, [0, 0], [0.3, -4]]) assert.ok(Math.abs(loss(weights, data.rows) - lossAnother(weights, data.rows)) < 1e-12, `the loss of ${weights}`);
  assert.ok(Math.abs(loss([0, 0], data.rows) - Math.log(2)) < 1e-15, 'weights of zero give every answer a half');
  const next = seeded(1173);
  for (let round = 0; round < 200; round += 1) {
    const manyOf = 1 + Math.floor(next() * 9), wideOf = 1 + Math.floor(next() * 6);
    const checkpoints = Array.from({ length: manyOf }, () => Array.from({ length: wideOf }, () => Math.round((8 * next() - 4) * 1000) / 1000));
    const got = average(checkpoints), want = averageAnother(checkpoints);
    assert.ok(got.length === wideOf && got.every((value, place) => Math.abs(value - want[place]) < 1e-12), `round ${round}`);
    const running = keptUpToDate(checkpoints, update);
    assert.ok(running.every((value, place) => Math.abs(value - want[place]) < 1e-9), `a mean and a count give the average, round ${round}`);
  }
  for (const bad of [[[1, 2], [3]], [[1], [2, 3]], [[1, 2], [3, 4], []]]) assert.throws(() => average(bad), RangeError);
  const losses = data.checkpoints.map((weights) => loss(weights, data.rows));
  assert.deepEqual([settled(losses, 0.1), settled([3, 2, 1, 1.05, 1.2], 0.1), settled([1, 1.25, 1], 0), settled([1.5, 1], 0.5), settled([1.5000001, 1], 0.5), settled([2], 0.5), [0, 0.01, 0.05, 0.3, 0.36, 0.4, 0.6, 5.9, 19.2].map((share) => settled(losses, share))],
    [4, 2, 0, 0, 1, 0, [5, 5, 4, 4, 4, 3, 2, 1, 0]], 'a loss of exactly the limit counts as settled');
  assert.deepEqual([sinceSettled(data.checkpoints, losses, 0.1).first, sinceSettled(data.checkpoints, losses, 0.1).mean.map((value) => Math.round(value * 1e5) / 1e5), asShipped(data.checkpoints).map((value) => Math.round(value * 1e4) / 1e4),
    update([], 0, [4, -2]), update([4, -2], 1, [2, 0]), update([3, -1], 2, [0, 5]), byHalves([], 0, [4, -2]), byHalves([3, -1], 2, [0, 5]), keptUpToDate([[1], [2], [4], [8]], byHalves), keptUpToDate([[1], [2], [4], [8]], update)],
    [4, [2.23625, -1.63375], [0.8167, -0.9125], [4, -2], [3, -1], [2, 1], [4, -2], [1.5, 2], [5.375], [3.75]]);
  const first = [4, -2];
  assert.ok(update([], 0, first) !== first && byHalves([], 0, first) !== first, 'the first mean is a copy of the first checkpoint');
  assert.deepEqual([three(0.343242), three(6.585053), many(1), many(12), versus(0.428575, 0.343242), versus(0.322668, 0.343242), versus(0.3433, 0.343242), versus(0.343242, 0.343242), againstBest(trace)],
    ['0.343', '6.585', '1 checkpoint', '12 checkpoints', '25 percent higher than', '6 percent lower than', 'about the same as', 'about the same as', 'lower than every single checkpoint']);
  // Other runs, on which the words fall another way: one that has settled from its first checkpoint on, one with a
  // fall of a single checkpoint whose average is as good as its best checkpoint, one whose best checkpoint alone is
  // better than its average, and one with a single checkpoint.
  const atOnce = other(data.checkpoints.slice(4));
  const oneFalls = other([[-3, 2], [2.37, -1.67], [1.3, -1.9], [3.2, -1.2]], 1);
  const oneAlone = other([[2, -1.2], [2.6, -2], [1.2, -2.3]]);
  const single = other([[2, -1.5]]);
  assert.deepEqual([atOnce.traced.first, atOnce.traced.shipped, atOnce.words.includes('8 checkpoints of one run. From the first one on, the loss does not fall: it wanders between 0.327 and 0.349'),
    atOnce.words.includes('Here no checkpoint was saved while the loss was still falling, so nothing pulls the average away: 0.323, 6 percent lower than the last checkpoint.'), atOnce.line.beats[4].caption.endsWith(': checkpoint 1, with 0.332.'), atOnce.words.includes('which is too high')],
    [0, atOnce.traced.rule, true, true, true, false], 'when the loss has settled from the start, the rule and what shipped are one average');
  assert.deepEqual([oneFalls.traced.first, oneFalls.traced.best, againstBest(oneFalls.traced), oneFalls.words.includes('4 checkpoints of one run. The first one was saved while the loss was still falling: 3.043. Then it wanders between 0.322 and 0.429'),
    oneFalls.words.includes('The first one was saved while the loss was still falling, far from the rest, and it pulls the average away from the others: 0.406, 5 percent higher than the last checkpoint.'),
    oneFalls.words.includes('The average lies in the middle of them: 0.322, as good as the best single one, checkpoint 2.'), oneFalls.words.includes('Checkpoint 1 has 3.043, which is too high.')], [1, 1, 'as good as the best single one, checkpoint 2', true, true, true, true]);
  assert.deepEqual([oneAlone.traced.first, againstBest(oneAlone.traced), oneAlone.words.includes('0.342, 34 percent lower than the last checkpoint.'), oneAlone.words.includes('The average lies in the middle of them: 0.342, and checkpoint 2 alone has 0.325, which is lower.')],
    [0, 'checkpoint 2 alone has 0.325', true, true]);
  assert.deepEqual([single.traced.first, single.traced.rule, single.words.includes('1 checkpoint of one run.'), single.words.includes('0.326, about the same as the last checkpoint.')], [0, single.traced.last, true, true]);
  for (const one of [atOnce, oneFalls, oneAlone, single]) {
    assert.ok(!/undefined|null|NaN/.test(one.words), one.words);
    const picture = drawn(999, one.of);
    assert.ok(picture.written.every((entry) => !/undefined|null|NaN/.test(entry.text)) && picture.discs.every((disc) => Number.isFinite(disc.x) && Number.isFinite(disc.y)));
    assert.equal(picture.written.filter((entry) => entry.text === 'the fall').length, one.traced.first > 0 ? 1 : 0);
  }
  assert.deepEqual(results(drawn(999, oneFalls.of)).map((entry) => entry.text).slice(0, 2), ['as shipped: the average of all 4 checkpoints, loss 0.406: 5 percent higher than the last checkpoint', 'with the rule: the average of checkpoints 2 to 4, loss 0.322: as good as the best single one, checkpoint 2']);
  assert.deepEqual(results(drawn(999, oneAlone.of)).map((entry) => entry.text).slice(0, 2), ['as shipped: the average of all 3 checkpoints, loss 0.342: 34 percent lower than the last checkpoint', 'with the rule: the average of checkpoints 1 to 3, loss 0.342: checkpoint 2 alone has 0.325']);
  assert.deepEqual([data.checkpoints.length, data.rows.length, data.within, data.checkpoints[0], data.checkpoints[11], data.rows[0], data.practice], [12, 16, 0.1, [-7.21, 3.01], [2.07, -1.99], [1.8, 0.5, 1], { first: 4 }], 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['start', 'path', 'last', 'shipped', 'settled', 'rule', 'practice']);
});

test('captions state the measured results, in the numbers the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['The rings are lines of equal loss on the 16 rows', '12 checkpoints of one run. The loss falls over the first 4, from 6.585 to 0.445. Then it wanders between 0.327 and 0.349', 'The last checkpoint is the one that would ship: 0.343.',
    'The first 4 were saved while the loss was still falling, far from the rest, and they pull the average away from the others: 0.429, 25 percent higher than the last checkpoint.',
    'within 10 percent of the lowest loss of the run, 0.327: checkpoint 5, with 0.332. Checkpoint 4 has 0.445, which is too high.', 'number by number: 8 of 12. The average lies in the middle of them: 0.323, lower than every single checkpoint. The best single one, checkpoint 6, has 0.327.',
    'It is the same point: 0.323. By halves, the newest checkpoint counts for a half, so the point stays near the last checkpoint: 0.326.']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ['12 checkpoints of one run, and the loss of each on 16 rows', '           1  [-7.21,  3.01]   6.585', '           4  [ 0.94, -1.48]   0.445', '           5  [ 1.81, -1.39]   0.332', '           6  [ 2.19, -1.31]   0.327', '           7  [ 2.58, -1.14]   0.349',
    'the last checkpoint: loss 0.343', 'as shipped, the average of all 12: [0.82, -0.91], loss 0.429: 25 percent higher than the last', 'the loss settled at checkpoint 5: within 10 percent of the lowest, 0.327',
    'with the rule, the average of checkpoints 5 to 12: [2.24, -1.63], loss 0.323: the lowest of all']) assert.ok(output.includes(printed), printed);
  for (const printed of ['kept up to date over checkpoints 5 to 12: [2.24, -1.63], loss 0.323', 'by halves, the newest checkpoint counts for a half: [2.29, -1.85], loss 0.326']) assert.ok(practiceOutput.includes(printed), printed);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('the two pictures show the run as points, with rings of equal loss around the lowest point', () => {
  const geo = geometry(data, trace);
  assert.deepEqual([WIDE_BOX, CLOSE_BOX, WIDE_MARGIN, CLOSE_MARGIN, RAYS, CLOSE_RINGS, WIDE_RINGS, two(geo.wide.scale), two(wide.scale), two(402 / (10.04 * 1.2)), two(geo.close.scale), two(close.scale), two(210 / (0.85 * 1.7))],
    [BOX_WIDE, BOX_CLOSE, 0.1, 0.35, 72, [1.01, 1.025, 1.055], [1.5, 3, 6, 12], 33.37, 33.37, 33.37, 145.33, 145.33, 145.33], 'the left picture is as wide as the run, and the right one as high as the checkpoints since the loss settled');
  const look = view([[0, 0], [4, 1]], { left: 10, top: 20, width: 200, height: 100 }, 0.25);
  assert.deepEqual([look.scale, look.x(2), look.y(0.5), look.x(4), look.y(1), look.holds(110, 70), look.holds(9, 70), look.holds(110, 121), view([[1, 1]], { left: 0, top: 0, width: 100, height: 100 }, 0).scale], [200 / 6, 110, 70, 110 + 2 * 200 / 6, 70 - 0.5 * 200 / 6, true, false, false, 200],
    'one scale along both axes, the points in the middle; a single point gets a span of a half');
  // The lowest point of the loss on the rows: no step in any direction makes the loss smaller.
  const low = lowestPoint(data.rows, trace.rule.weights);
  const base = lossAnother(low, data.rows);
  for (const [stepX, stepY] of [[1e-4, 0], [-1e-4, 0], [0, 1e-4], [0, -1e-4], [7e-5, 7e-5], [7e-5, -7e-5]]) assert.ok(lossAnother([low[0] + stepX, low[1] + stepY], data.rows) > base, 'the lowest point');
  assert.deepEqual([low.map(two), Math.round(base * 1e6) / 1e6, base < trace.rule.loss, lowestPoint(data.rows, [0, 0]).map(two), geo.low.map(two)], [[2.37, -1.67], 0.322003, true, [2.37, -1.67], [2.37, -1.67]], 'the average since the loss settled lies next to it');
  // Every point of a ring has the loss of its level, and a ring of a higher level lies outside one of a lower level.
  const levels = [...CLOSE_RINGS, ...WIDE_RINGS].map((times) => base * times);
  [...geo.closeRings, ...geo.wideRings].forEach((one, place) => {
    assert.ok(Math.abs(one.level - levels[place]) < 1e-12 && one.points.length === 72);
    for (const point of one.points) if (point) assert.ok(Math.abs(lossAnother(point, data.rows) - one.level) < 1e-7, `a point of the ring of ${one.level}`);
  });
  const far = (one, ray) => (one.points[ray] ? Math.hypot(one.points[ray][0] - low[0], one.points[ray][1] - low[1]) : Infinity);
  for (let ray = 0; ray < 72; ray += 1) for (const rings of [geo.closeRings, geo.wideRings]) for (let place = 1; place < rings.length; place += 1) assert.ok(far(rings[place], ray) > far(rings[place - 1], ray), `ray ${ray}`);
  assert.deepEqual([geo.closeRings.map((one) => one.points.filter((point) => !point).length), geo.wideRings.map((one) => one.points.filter((point) => !point).length), ring(data.rows, low, base * 1.01).length, ring(data.rows, low, base * 0.99).filter(Boolean).map((point) => point.map(two))],
    [[0, 0, 0], [0, 0, 0, 8], 72, Array(72).fill([2.37, -1.67])], 'the valley is open on one side for the highest level; a level under the lowest loss gives the lowest point itself');
  const start = drawn(endOf('start'));
  assert.deepEqual([start.boxes.map((box) => [two(box.x), two(box.y), two(box.w), two(box.h), box.color, box.width]), start.written.filter((entry) => entry.y === HEAD || entry.y === RINGS_NOTE).map((entry) => [entry.text, entry.x, entry.y, entry.color])],
    [[[28.5, 82.5, 401, 209, TRACK, 1], [470.5, 82.5, 259, 209, TRACK, 1], [two(wide.x(close.middle[0]) - 130 / close.scale * wide.scale), two(wide.y(close.middle[1]) - 105 / close.scale * wide.scale), two(260 / close.scale * wide.scale), two(210 / close.scale * wide.scale), DIM, 1]],
      [['the whole run: 12 checkpoints', 28, 72, DIM], ['close-up of the small frame', 470, 72, DIM], ['rings: loss 0.325, 0.330, 0.340', 470, 308, DIM]]], 'two frames, and in the left one the small frame that the right one shows');
  assert.deepEqual([start.lines.length, start.lines.every((line) => line.color === TRACK && line.width === 1), inPictures(start.discs).length, start.written.filter((entry) => entry.y === 326 || entry.y === 342).length], [7, true, 0, 0], 'seven rings, and no checkpoint yet');
  start.lines.forEach((line, place) => {
    const [look, level, box] = place < 4 ? [wide, levels[3 + place], BOX_WIDE] : [close, levels[place - 4], BOX_CLOSE];
    assert.ok(line.segments.length >= 6, `ring ${place} is drawn`);
    for (const [from, to] of line.segments) for (const [px, py] of [from, to]) {
      assert.ok(px >= box.left && px <= box.left + box.width && py >= box.top && py <= box.top + box.height, 'a ring stays inside its frame');
      assert.ok(Math.abs(lossAnother(look.back(px, py), data.rows) - level) < 1e-6, `ring ${place} is drawn where the loss has its level`);
    }
  });
  assert.equal(start.lines[4].segments.length, 72, 'the smallest ring of the close-up is whole');
  // The checkpoints come one after another, joined by a line, with their number and their loss in the row below.
  const local = 0.4 + 1.6;
  const half = drawn(beatOf('path').start + local);
  const shown = Math.ceil(Math.max(0, Math.min(1, (local - 0.4) / 3.4)) * N);
  assert.deepEqual([shown, discsOf(half, INK).length, strip(half, 342).length, half.lines.length], [6, 6 + 2, 6, 7 + 2], 'six checkpoints in the left picture, and the fifth and the sixth in the close-up');
  const path = drawn(endOf('path'));
  assert.deepEqual(discsOf(path, INK), [...data.checkpoints.map((weights) => [...spot(wide, weights), 2.5]), ...SINCE.map((weights) => [...spot(close, weights), 3.5])], 'twelve points in the left picture, and the eight since the loss settled in the close-up');
  assert.deepEqual([path.lines[7].segments.map(([from, to]) => [from.map(two), to.map(two)]), path.lines[8].segments.map(([from, to]) => [from.map(two), to.map(two)]), path.lines[7].color, path.lines[8].width],
    [data.checkpoints.slice(1).map((weights, place) => [spot(wide, data.checkpoints[place]), spot(wide, weights)]), SINCE.slice(1).map((weights, place) => [spot(close, SINCE[place]), spot(close, weights)]), TRACK, 1], 'a line from each checkpoint to the next; the line from the fourth leaves the close-up out');
  assert.deepEqual([strip(path, 326), strip(path, 342), path.written.filter((entry) => entry.x === X_NOTE && (entry.y === 326 || entry.y === 342)).map((entry) => entry.text)],
    [data.checkpoints.map((weights, place) => [String(place + 1), 150 + place * 58, DIM]), ['6.585', '2.244', '0.518', '0.445', '0.332', '0.327', '0.349', '0.344', '0.328', '0.329', '0.334', '0.343'].map((text, place) => [text, 150 + place * 58, INK]), ['checkpoint', 'loss']]);
  const numbers = path.written.filter((entry) => entry.y < 300 && entry.y > 80 && entry.align === 'center').map((entry) => [entry.text, two(entry.x), two(entry.y), entry.color]);
  const away = (weights) => { const dx = weights[0] - MEAN[0], dy = -(weights[1] - MEAN[1]); const length = Math.hypot(dx, dy); return [two(close.x(weights[0]) + 12 * dx / length), two(close.y(weights[1]) + 12 * dy / length + 4)]; };
  assert.deepEqual(numbers.slice().sort((one, two_) => Number(one[0]) - Number(two_[0])), [...data.checkpoints.slice(0, 4).map((weights, place) => [String(place + 1), two(wide.x(weights[0])), two(wide.y(weights[1]) - 7), DIM]), ...SINCE.map((weights, place) => [String(place + 5), ...away(weights), DIM])],
    'the checkpoints of the fall carry their number in the left picture, and the others in the close-up, on the side that looks away from the average');
  assert.deepEqual([STRIP_X, STRIP_STEP, STRIP_NUMBERS, STRIP_LOSSES, STRIP_NOTE, stripX(11), stripX(11) + 2.5 * 6.3 * 1.1 < W], [150, 58, 326, 342, 362, 788, true]);
});

test('the last checkpoint, and the average of all, pulled away by the checkpoints of the fall', () => {
  const last = drawn(endOf('last'));
  assert.deepEqual([circlesOf(last, INK), legend(last), discsOf(last, RED).length], [[[...spot(wide, data.checkpoints[11]), 5.5, 1.5], [...spot(close, data.checkpoints[11]), 7, 1.5]], [['last: 0.343', 110, INK]], 0], 'a circle around the last checkpoint in both pictures');
  const shipped = drawn(endOf('shipped'));
  assert.deepEqual([discsOf(shipped, RED), close.holds(close.x(EVERY[0]), close.y(EVERY[1])), legend(shipped), shipped.written.filter((entry) => entry.align === 'right' && entry.color === RED).map((entry) => [entry.text, two(entry.x), two(entry.y)])],
    [[[...spot(wide, EVERY), 4.5]], false, [['last: 0.343', 110, INK], ['of all: 0.429', 128, RED]], [['average of all 12: 0.429', two(wide.x(EVERY[0]) - 9), two(wide.y(EVERY[1]) + 4)]]], 'the average of all stands in the left picture, outside the small frame, and so not in the close-up');
  const small = shipped.boxes[2];
  assert.ok(wide.x(EVERY[0]) < small.x && lossAnother(EVERY, data.rows) > lossAnother(data.checkpoints[11], data.rows), 'it lies left of the small frame, toward the start of the run, and its loss is higher than that of the last checkpoint');
  assert.deepEqual([results(drawn(beatOf('shipped').start + 2.3)).length, results(shipped).map((entry) => [entry.text, entry.color])], [0, [['as shipped: the average of all 12 checkpoints, loss 0.429: 25 percent higher than the last checkpoint', RED]]]);
  assert.deepEqual([X_LEGEND, LEGEND_TOP, LEGEND_ROW, X_LEGEND + 20 * 6.3 * 1.1 < W], [746, 110, 18, true]);
});

test('the place at which the loss settled, and the average of the checkpoints since then', () => {
  const before = drawn(endOf('shipped'));
  const settledAt = drawn(endOf('settled'));
  assert.deepEqual([discsOf(before, INK).length, circlesOf(before, DIM).length, discsOf(settledAt, INK), circlesOf(settledAt, DIM)],
    [20, 0, [...SINCE.map((weights) => [...spot(wide, weights), 2.5]), ...SINCE.map((weights) => [...spot(close, weights), 3.5])], data.checkpoints.slice(0, 4).map((weights) => [...spot(wide, weights), 2.5, 1])], 'the four checkpoints of the fall turn hollow');
  assert.deepEqual([strip(settledAt, 342).map((entry) => entry[2]), strip(settledAt, 326).every((entry) => entry[2] === DIM)], [[DIM, DIM, DIM, DIM, INK, INK, INK, INK, INK, INK, INK, INK], true], 'and their losses dim');
  const mark = settledAt.lines.filter((line) => line.color === GREEN);
  assert.deepEqual([mark.map((line) => [line.segments, line.width]), settledAt.written.filter((entry) => entry.y === 362).map((entry) => [entry.text, entry.x, entry.color, entry.align])],
    [[[[[[353, 314], [353, 350]], [[353, 350], [817, 350]]], 1.5]], [['settled: within 10 percent of the lowest, 0.327', 353, GREEN, 'left'], ['the fall', 343, DIM, 'right']]], 'a mark before the fifth checkpoint, and a line under the eight since then');
  assert.ok(expected.checkpoints[3].loss > expected.limit && expected.checkpoints[4].loss <= expected.limit && Math.abs(expected.limit - expected.lowest * 1.1) < 1e-6, 'the fourth checkpoint is over the limit, and the fifth is not');
  assert.deepEqual([discsOf(settledAt, GREEN).length, drawn(endOf('shipped')).lines.filter((line) => line.color === GREEN).length], [0, 0]);
  const rule = drawn(endOf('rule'));
  assert.deepEqual([discsOf(rule, GREEN), legend(rule).slice(2), results(rule).map((entry) => [entry.text, entry.color]).slice(1)],
    [[[...spot(wide, MEAN), 4], [...spot(close, MEAN), 5]], [['since settled: 0.323', 146, GREEN], ['best single: 0.327', 164, DIM]], [['with the rule: the average of checkpoints 5 to 12, loss 0.323: lower than every single checkpoint', GREEN]]], 'the average since the loss settled, in both pictures');
  // The average lies inside the smallest ring, and every single checkpoint outside it.
  const smallest = geometry(data, trace).closeRings[0].level;
  assert.ok(lossAnother(MEAN, data.rows) < smallest && data.checkpoints.every((weights) => lossAnother(weights, data.rows) > smallest), 'the average is inside the smallest ring, and no checkpoint is');
  assert.ok(SINCE.every((weights) => close.holds(close.x(weights[0]), close.y(weights[1]))) && close.holds(close.x(MEAN[0]), close.y(MEAN[1])) && !close.holds(close.x(data.checkpoints[3][0]), close.y(data.checkpoints[3][1])), 'the close-up holds the eight and their average, and not the fourth checkpoint');
});

test('the steps come in order: the run, the last checkpoint, the average of all, where the loss settled, and the average since then', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where = `at ${t.toFixed(2)}`;
    assert.ok(Number.isInteger(now.points) && now.points >= 0 && now.points <= N, where);
    if (now.points > 0) assert.equal(now.rings, 1, where);
    if (now.lastMark > 0) assert.equal(now.points, N, where);
    if (now.shippedDot > 0) assert.equal(now.lastMark, 1, where);
    if (now.shippedLine > 0) assert.equal(now.shippedDot, 1, where);
    if (now.settledMark > 0) assert.equal(now.shippedLine, 1, where);
    if (now.ruleDot > 0) assert.equal(now.settledMark, 1, where);
    if (now.ruleLine > 0) assert.equal(now.ruleDot, 1, where);
    if (now.practiceDot > 0) assert.equal(now.ruleLine, 1, where);
    if (now.practiceLine > 0) assert.equal(now.practiceDot, 1, where);
  }
  // At every moment the picture agrees with itself: a number and a loss for every checkpoint that is shown, a point
  // for each in the left picture, and each mark only with its step.
  for (let t = 0; t <= timeline.duration; t += 0.1) {
    const picture = drawn(t);
    const now = scene(t);
    const where = `at ${t.toFixed(1)}`;
    const fallen = now.settledMark > 0 ? 4 : 0;
    assert.deepEqual([strip(picture, 326).length, strip(picture, 342).length], [now.points, now.points], where);
    assert.equal(discsOf(picture, INK).length, now.points - fallen + Math.max(0, now.points - 4), where);
    assert.equal(circlesOf(picture, DIM).length, fallen, where);
    assert.equal(circlesOf(picture, INK).length, now.lastMark > 0 ? 2 : 0, where);
    assert.equal(discsOf(picture, RED).length, now.shippedDot > 0 ? 1 : 0, where);
    assert.equal(discsOf(picture, GREEN).length, now.ruleDot > 0 ? 2 : 0, where);
    assert.deepEqual([discsOf(picture, AMBER).length, circlesOf(picture, AMBER).length], now.practiceDot > 0 ? [1, 1] : [0, 0], where);
    assert.equal(legend(picture).length, (now.lastMark > 0 ? 1 : 0) + (now.shippedDot > 0 ? 1 : 0) + (now.ruleDot > 0 ? 2 : 0) + (now.practiceDot > 0 ? 1 : 0), where);
    assert.equal(results(picture).length, (now.shippedLine > 0 ? 1 : 0) + (now.ruleLine > 0 ? 1 : 0) + (now.practiceLine > 0 ? 1 : 0), where);
  }
  assert.deepEqual([results(drawn(endOf('settled'))).map((entry) => entry.color), results(drawn(endOf('rule'))).map((entry) => entry.color)], [[RED], [RED, GREEN]], 'the result as shipped comes before the result of the rule, and the practice variation waits for its own step');
});

test('the final scene holds both pictures, both averages, and the three results, and drawScene runs against a bare 2D context at sampled moments', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual([end.rings, end.points, end.lastMark, end.shippedDot, end.shippedLine, end.settledMark, end.ruleDot, end.ruleLine, end.practiceDot, end.practiceLine], [1, 12, 1, 1, 1, 1, 1, 1, 1, 1]);
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    const values = [now.rings, now.points, now.lastMark, now.shippedDot, now.shippedLine, now.settledMark, now.ruleDot, now.ruleLine, now.practiceDot, now.practiceLine];
    if (before) values.forEach((value, index) => assert.ok(value >= before[index] - 1e-9, `nothing is taken back at ${t}`));
    assert.ok(now.caption.length > 20);
    before = values;
  }
  const { ctx, calls, written } = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, resting(t));
  written.length = 0;
  drawScene(ctx, resting(timeline.duration));
  for (const needs of ['fillRect', 'fillText', 'strokeRect', 'stroke', 'moveTo', 'lineTo', 'arc', 'fill']) assert.ok(calls.has(needs), needs);
  const texts = written.map((entry) => entry.text);
  for (const text of ['an average of checkpoints: only of those since the loss settled', 'a checkpoint is a point, its two weights; the rings are lines of equal loss on the rows',
    'as shipped: the average of all 12 checkpoints, loss 0.429: 25 percent higher than the last checkpoint', 'with the rule: the average of checkpoints 5 to 12, loss 0.323: lower than every single checkpoint',
    'practice: a mean and a count give the same average, 0.323; by halves the newest counts for a half: 0.326', 'a checkpoint', 'the average of all', 'the average since the loss settled', 'practice: by halves']) assert.ok(texts.includes(text), text);
  assert.deepEqual(written.filter((entry) => entry.y > 376 && entry.y < 430).map((entry) => [entry.color, entry.x, entry.y]), [[RED, X_NOTE, 386], [GREEN, X_NOTE, 404], [AMBER, X_NOTE, 422]]);
  const last = drawn(timeline.duration);
  assert.deepEqual([discsOf(last, AMBER), circlesOf(last, AMBER), legend(last)],
    [[[...spot(close, HALVES), 4]], [[...spot(close, MEAN), 9, 1.5]], [['last: 0.343', 110, INK], ['of all: 0.429', 128, RED], ['since settled: 0.323', 146, GREEN], ['best single: 0.327', 164, DIM], ['by halves: 0.326', 182, AMBER]]],
    'the practice variation: by halves the point stays near the last checkpoint, and the mean that is kept up to date is the average');
  const distance = (one, two_) => Math.hypot(one[0] - two_[0], one[1] - two_[1]);
  assert.ok(distance(HALVES, data.checkpoints[11]) < distance(MEAN, data.checkpoints[11]) && lossAnother(HALVES, data.rows) > lossAnother(MEAN, data.rows), 'by halves the point is nearer to the last checkpoint than the average is, and its loss is higher');
  assert.deepEqual([last.discs.filter((disc) => disc.y > 430).map((disc) => [disc.x, disc.y, disc.r, disc.color]), last.written.filter((entry) => entry.y === 451).map((entry) => [entry.text, entry.x, entry.color])],
    [[[34, 447, 3, INK], [164, 447, 4.5, RED], [334, 447, 4.5, GREEN], [604, 447, 4, AMBER]], [['a checkpoint', 46, DIM], ['the average of all', 176, DIM], ['the average since the loss settled', 346, DIM], ['practice: by halves', 616, DIM]]], 'the key');
  const picture = (seconds) => { const out = drawn(seconds); return JSON.stringify([out.written, out.rects, out.boxes, out.discs, out.circles, out.lines]); };
  assert.equal(picture(timeline.duration), picture(timeline.duration + 60), 'the still picture is the frame the animation rests on');
});

// ---------------------------------------------------------------- motion

const moving = (seconds, of = scene) => { const out = recorder(); drawScene(out.ctx, of(seconds)); return out; };
const pictureOf = (out) => JSON.stringify([out.written, out.rects, out.boxes, out.discs, out.circles, out.lines]);
const when = (kind, local, line = timeline) => line.beats.find((beat) => beat.kind === kind).start + local;
const beatIn = (kind, line) => line.beats.find((beat) => beat.kind === kind);
// How far a motion that begins at `start` and lasts `long` seconds has come at `t`.
const progress = (t, start, long) => { const p = Math.max(0, Math.min(1, (t - start) / long)); return p < 1e-9 ? 0 : (p > 1 - 1e-9 ? 1 : p); };
// How far a text or a circle still is from its place: DROP px, eased, at progress p.
const lowered = (p) => DROP * (1 - ease(p));
const near3 = (one, other_) => within(one, other_, 1e-3);
const samePoint = ([x, y], [x2, y2]) => near3(x, x2) && near3(y, y2);
const sameSegments = (got, want) => got.length === want.length && got.every(([from, to], k) => samePoint(from, want[k][0]) && samePoint(to, want[k][1]));
const band = (entry, y) => entry.y >= y - 1e-9 && entry.y <= y + DROP + 1e-9;
// Every 0.02 s of a step, and its very last moment: the picture in motion and the picture at rest.
function momentsIn(beat, of = scene) {
  const out = [];
  const add = (t) => out.push([t, moving(t, of), drawn(t, of)]);
  for (let t = beat.start; t < beat.start + beat.duration - 1e-6; t += 0.02) add(t);
  add(beat.start + beat.duration - 1e-6);
  return out;
}
// A place on a way through some points at progress p, eased along the whole of the way, worked out here.
function alongWay(points, p) {
  const lengths = points.slice(1).map((point, k) => Math.hypot(point[0] - points[k][0], point[1] - points[k][1]));
  let left = ease(p) * lengths.reduce((sum, one) => sum + one, 0);
  for (let k = 0; k < lengths.length; k += 1) {
    if (left <= lengths[k] || k === lengths.length - 1) {
      const share = lengths[k] ? Math.min(1, left / lengths[k]) : 1;
      return [points[k][0] + (points[k + 1][0] - points[k][0]) * share, points[k][1] + (points[k + 1][1] - points[k][1]) * share];
    }
    left -= lengths[k];
  }
  return points[points.length - 1];
}
// A text that rises DROP px into its place as it fades in: at progress q it stands lowered(q) px under its place, as
// solid as q; before it comes it is not drawn.
function rises(picture, text, x, y, q, where) {
  const found = picture.written.filter((entry) => entry.text === text && near3(entry.x, x) && entry.y >= y - 1e-3 && entry.y <= y + DROP + 1e-3);
  if (q === 0) return assert.equal(found.length, 0, `${where}: ${text} is not drawn yet`);
  assert.ok(found.length === 1 && near3(found[0].y, y + lowered(q)) && within(found[0].alpha, q), `${where}: ${text} at ${JSON.stringify(found.map((entry) => [entry.y, entry.alpha]))}, not ${y + lowered(q)} as solid as ${q}`);
}
// An input, its trace and timeline, and what the motion of its picture must show, worked out here: the two views, the
// lowest point, and the way of each average, which is the mean of its first checkpoint, of its first two, and so on
// (by halves for the practice).
function caseOf(given) {
  const traced = buildTrace(given), line = buildTimeline(traced), of = (seconds) => sceneAt(line, traced, given, seconds);
  const all = given.checkpoints, since = all.slice(traced.first), tail = all.slice(given.practice.first);
  const prefix = (list) => list.map((_, n) => averageAnother(list.slice(0, n + 1)));
  const halves = tail.reduce((list, point, n) => [...list, n === 0 ? [...point] : list[n - 1].map((old, place) => (old + point[place]) / 2)], []);
  return { given, traced, line, of, all, first: traced.first, low: lowestPoint(given.rows, traced.rule.weights), running: averageAnother(tail), mean: averageAnother(since),
    wide: viewOf(all, BOX_WIDE, 0.1), close: viewOf([...since, averageAnother(since), halves[halves.length - 1]], BOX_CLOSE, 0.35), ways: [prefix(all), prefix(since), halves] };
}
const base = caseOf(data);
const others = { atOnce: caseOf({ ...data, checkpoints: data.checkpoints.slice(4), practice: { first: 0 } }), oneFalls: caseOf({ ...data, checkpoints: [[-3, 2], [2.37, -1.67], [1.3, -1.9], [3.2, -1.2]], practice: { first: 1 } }),
  oneAlone: caseOf({ ...data, checkpoints: [[2, -1.2], [2.6, -2], [1.2, -2.3]], practice: { first: 0 } }), single: caseOf({ ...data, checkpoints: [[2, -1.5]], practice: { first: 0 } }) };

// The first step: each ring grows out of the lowest point, ring k of each picture in 0.8 seconds from 0.4 + 0.3 k
// seconds, every ring as solid as the frames, which fade in from 0.4 in 0.8 seconds, and the words over the frames
// rise in with them.
function ringsGrow(c) {
  const geo = geometry(c.given, c.traced);
  for (const [t, picture, rest] of momentsIn(beatIn('start', c.line), c.of)) {
    const want = [], frames = progress(t, when('start', 0.4, c.line), 0.8), where = `at ${t.toFixed(2)}`;
    for (const [look, rings] of [[c.wide, geo.wideRings], [c.close, geo.closeRings]]) {
      rings.forEach((one, k) => {
        const grown = ease(progress(t, when('start', 0.4 + 0.3 * k, c.line), 0.8));
        if (grown === 0) return;
        const scaled = (point) => (grown < 1 ? [c.low[0] + (point[0] - c.low[0]) * grown, c.low[1] + (point[1] - c.low[1]) * grown] : point);
        const segments = [];
        one.points.forEach((point, ray) => {
          const next = one.points[(ray + 1) % RAYS];
          if (!point || !next) return;
          const ends = [scaled(point), scaled(next)].map(([x, y]) => [look.x(x), look.y(y)]);
          if (ends.every(([x, y]) => look.holds(x, y))) segments.push(ends);
        });
        if (segments.length) want.push(segments);
      });
    }
    assert.ok(picture.lines.length === want.length && picture.lines.every((one, k) => sameSegments(one.segments, want[k]) && one.color === TRACK && within(one.alpha, frames)), `${where}: the rings grow out of the lowest point`);
    assert.equal(JSON.stringify(picture.boxes), JSON.stringify(rest.boxes), `${where}: the frames stand as at rest`);
    for (const [text, x, y] of [[`the whole run: ${many(c.all.length)}`, WIDE_BOX.left, HEAD], ['close-up of the small frame', CLOSE_BOX.left, HEAD], [`rings: loss ${geo.closeRings.map((one) => three(one.level)).join(', ')}`, CLOSE_BOX.left, RINGS_NOTE]]) {
      rises(picture, text, x, y, frames, where);
    }
  }
}
// The run: checkpoint k glides, eased, from checkpoint k - 1 to its place in 3.4 / n seconds from 0.4 + 3.4 k / n
// seconds into the step, its line growing behind it in each picture that holds both ends, and the first grows from
// its middle; its number in the picture and in the row of losses, and its loss, rise in as it comes.
function pathGlides(c) {
  const n = c.all.length, long = 3.4 / n, starts = c.all.map((_, k) => when('path', 0.4 + 3.4 * k / n, c.line));
  const rings = drawn(when('path', 0, c.line) - 1e-6, c.of).lines.length;
  for (const [t, picture] of momentsIn(beatIn('path', c.line), c.of)) {
    if (starts.some((start) => Math.abs(t - start) < 1e-6)) continue;
    const shown = starts.filter((start) => t > start).length, q = (k) => progress(t, starts[k], long), where = `at ${t.toFixed(2)}`;
    const placeOf = (k) => { const e = ease(q(k)), from = c.all[Math.max(k - 1, 0)], to = c.all[k]; return e < 1 ? [from[0] + (to[0] - from[0]) * e, from[1] + (to[1] - from[1]) * e] : to; };
    const discs = [], lines = [];
    for (const look of [c.wide, c.close]) {
      const segments = [];
      for (let k = 1; k < shown; k += 1) {
        const from = [look.x(c.all[k - 1][0]), look.y(c.all[k - 1][1])], to = [look.x(placeOf(k)[0]), look.y(placeOf(k)[1])];
        if (look.holds(...from) && look.holds(...to)) segments.push([from, to]);
      }
      if (segments.length) lines.push(segments);
      for (let k = 0; k < shown; k += 1) {
        const x = look.x(placeOf(k)[0]), y = look.y(placeOf(k)[1]);
        if (look.holds(x, y)) discs.push([x, y, (look === c.close ? 3.5 : 2.5) * (k ? 1 : ease(q(0)))]);
      }
    }
    const gotDiscs = inPictures(picture.discs).filter((disc) => disc.color === INK), gotLines = picture.lines.slice(rings);
    assert.ok(gotDiscs.length === discs.length && gotDiscs.every((disc, k) => samePoint([disc.x, disc.y], discs[k]) && within(disc.r, discs[k][2])), `${where}: each checkpoint glides from the one before it`);
    assert.ok(gotLines.length === lines.length && gotLines.every((one, k) => sameSegments(one.segments, lines[k])), `${where}: its line grows behind it`);
    for (let k = 0; k < n; k += 1) {
      const qk = k < shown ? q(k) : 0, point = c.all[k];
      rises(picture, String(k + 1), stripX(k), STRIP_NUMBERS, qk, where);
      rises(picture, three(c.traced.checkpoints[k].loss), stripX(k), STRIP_LOSSES, qk, where);
      if (k < c.first) rises(picture, String(k + 1), c.wide.x(point[0]), c.wide.y(point[1]) - 7, qk, where);
      else if (c.close.holds(c.close.x(point[0]), c.close.y(point[1]))) {
        const dx = point[0] - c.mean[0], dy = -(point[1] - c.mean[1]), length = Math.hypot(dx, dy) || 1;
        rises(picture, String(k + 1), c.close.x(point[0]) + 12 * dx / length, c.close.y(point[1]) + 12 * dy / length + 4, qk, where);
      }
    }
    rises(picture, 'checkpoint', X_NOTE, STRIP_NUMBERS, shown ? q(0) : 0, where);
    rises(picture, 'loss', X_NOTE, STRIP_LOSSES, shown ? q(0) : 0, where);
  }
}
// The circle around the last checkpoint closes in from DROP px out as it fades in, in 0.6 seconds from 0.4 into its
// step, in both pictures, and its loss rises into the legend; the circle around the mean that is kept up to date does
// the same in the close-up, from 0.5 into the practice.
function circlesClose(c) {
  const last = c.all[c.all.length - 1];
  for (const [kind, from, color, list] of [['last', 0.4, INK, [[c.wide, 5.5, last], [c.close, 7, last]]], ['practice', 0.5, AMBER, [[c.close, 9, c.running]]]]) {
    for (const [t, picture] of momentsIn(beatIn(kind, c.line), c.of)) {
      const fade = progress(t, when(kind, from, c.line), 0.6), where = `${kind} at ${t.toFixed(2)}`;
      const want = fade > 0 ? list.map(([look, r, point]) => [look, look.x(point[0]), look.y(point[1]), r + lowered(fade)]).filter(([look, x, y]) => look.holds(x, y)) : [];
      const got = inPictures(picture.circles).filter((one) => one.color === color);
      assert.ok(got.length === want.length && got.every((one, k) => samePoint([one.x, one.y], want[k].slice(1)) && within(one.r, want[k][3]) && within(one.alpha, fade) && one.width === 1.5), `${where}: the circle closes in, ${JSON.stringify(got)}`);
      if (kind === 'last') rises(picture, `last: ${three(c.traced.last.loss)}`, X_LEGEND, LEGEND_TOP, fade, where);
    }
  }
}
// Each average glides along its way, eased along the whole of it, from 0.5 seconds into its step: the average of all
// and the average since the loss settled in 1.8 seconds, in both pictures, and the point by halves in 1.0 seconds, in
// the close-up; each as solid as its fade in 0.6 seconds from 0.5. Its words come as it arrives, and its result line
// rises in later.
function averagesGlide(c) {
  const [shippedTo, ruleTo, halvesTo] = c.ways.map((way) => way[way.length - 1]), say3 = (key) => three(c.traced[key].loss);
  const steps = [['shipped', 0, RED, 4.5, 4.5, 1.8, [[`average of all ${c.all.length}: ${say3('shipped')}`, c.wide.x(shippedTo[0]) - 9, c.wide.y(shippedTo[1]) + 4], [`of all: ${say3('shipped')}`, X_LEGEND, LEGEND_TOP + LEGEND_ROW]], 386, 2.4],
    ['rule', 1, GREEN, 4, 5, 1.8, [[`since settled: ${say3('rule')}`, X_LEGEND, LEGEND_TOP + 2 * LEGEND_ROW], [`best single: ${three(c.traced.lowest)}`, X_LEGEND, LEGEND_TOP + 3 * LEGEND_ROW]], 404, 2.4],
    ['practice', 2, AMBER, 0, 4, 1.0, [[`by halves: ${three(c.traced.practice.halves.loss)}`, X_LEGEND, LEGEND_TOP + 4 * LEGEND_ROW]], 422, 1.6]];
  for (const [kind, way, color, rWide, rClose, long, words, lineY, lineAt] of steps) {
    const beat = beatIn(kind, c.line), start = when(kind, 0.5, c.line), said = drawn(beat.start + beat.duration - 1e-6, c.of).written.find((entry) => entry.y === lineY).text;
    for (const [t, picture] of momentsIn(beat, c.of)) {
      if (Math.abs(t - start) < 1e-6) continue;
      const p = progress(t, start, long), fade = progress(t, start, 0.6), point = alongWay(c.ways[way], p), where = `${kind} at ${t.toFixed(2)}`, want = [];
      if (fade > 0) for (const [look, r] of [[c.wide, rWide], [c.close, rClose]]) { const x = look.x(point[0]), y = look.y(point[1]); if (r && look.holds(x, y)) want.push([x, y, r]); }
      const got = inPictures(picture.discs).filter((disc) => disc.color === color);
      assert.ok(got.length === want.length && got.every((disc, k) => samePoint([disc.x, disc.y], want[k]) && disc.r === want[k][2] && within(disc.alpha, fade)), `${where}: the average glides along its way, ${JSON.stringify(got)} ${JSON.stringify(want)}`);
      for (const [text, x, y] of words) rises(picture, text, x, y, p, where);
      rises(picture, said, X_NOTE, lineY, progress(t, when(kind, lineAt, c.line), 0.5), where);
    }
    assert.deepEqual(alongWay(c.ways[way], 1).map((value) => Math.round(value * 1e5) / 1e5), [shippedTo, ruleTo, halvesTo][way].map((value) => Math.round(value * 1e5) / 1e5), `${kind}: the way ends at the average`);
  }
}
// The mark of the place where the loss settled is drawn as one line, eased along its length in 1.2 seconds from 0.5
// seconds into its step: down 36 px before the first checkpoint since then, and along the losses to the last; it is
// as solid as its fade in 0.6 seconds from 0.5, and each checkpoint of the fall empties into its ring as it fades in.
function markDrawn(c) {
  const markX = stripX(c.first) - STRIP_STEP / 2, endX = stripX(c.all.length - 1) + STRIP_STEP / 2, start = when('settled', 0.5, c.line);
  for (const [t, picture] of momentsIn(beatIn('settled', c.line), c.of)) {
    const fade = progress(t, start, 0.6), d = ease(progress(t, start, 1.2)) * (36 + endX - markX), where = `at ${t.toFixed(2)}`;
    const tip = d <= 36 ? [markX, STRIP_NUMBERS - 12 + d] : [markX + d - 36, STRIP_LOSSES + 8];
    const green = picture.lines.filter((one) => one.color === GREEN);
    rises(picture, `settled: within 10 percent of the lowest, ${three(c.traced.lowest)}`, markX, STRIP_NOTE, fade, where);
    if (c.first > 0) rises(picture, 'the fall', markX - 10, STRIP_NOTE, fade, where);
    if (fade === 0) { assert.equal(green.length, 0, where); continue; }
    assert.ok(green.length === 1 && sameSegments(green[0].segments, [[[markX, STRIP_NUMBERS - 12], [markX, tip[1]]], [[markX, tip[1]], tip]]) && within(green[0].alpha, fade) && green[0].width === 1.5, `${where}: the mark is drawn as far as ${tip}`);
    const dots = [], rings = [];
    for (const look of [c.wide, c.close]) {
      c.all.forEach((point, k) => {
        const x = look.x(point[0]), y = look.y(point[1]), r = look === c.close ? 3.5 : 2.5;
        if (!look.holds(x, y)) return;
        if (k >= c.first) dots.push([x, y, r]);
        else { rings.push([x, y, r]); if (fade < 1) dots.push([x, y, r * (1 - ease(fade))]); }
      });
    }
    const gotDots = inPictures(picture.discs).filter((disc) => disc.color === INK), gotRings = inPictures(picture.circles).filter((one) => one.color === DIM);
    assert.ok(gotDots.length === dots.length && gotDots.every((disc, k) => samePoint([disc.x, disc.y], dots[k]) && within(disc.r, dots[k][2])), `${where}: the checkpoints of the fall empty`);
    assert.ok(gotRings.length === rings.length && gotRings.every((one, k) => samePoint([one.x, one.y], rings[k]) && one.r === rings[k][2] && one.width === 1), `${where}: into their rings`);
  }
}

test('in motion the frames fade in, the rings of each picture grow out of the lowest point one after another, the smallest first, and the words over the frames rise in with their fade', () => {
  assert.equal(DROP, 8, 'a text rises 8 px, and a circle closes in from 8 px out');
  ringsGrow(base);
  const geo = geometry(data, trace), shot = (seconds) => moving(when('start', seconds)).lines;
  assert.deepEqual([shot(0.4).length, shot(0.6).length, shot(0.9).length, shot(1.2).length, shot(1.5).length, shot(2.2).length], [0, 2, 4, 6, 7, 7], 'ring k of each picture comes 0.3 seconds after ring k - 1');
  const size = (one) => Math.max(...one.segments.flat().map(([x]) => x)) - Math.min(...one.segments.flat().map(([x]) => x));
  const sizes = [0.5, 0.7, 0.9, 1.1].map((seconds) => size(shot(seconds)[0]));
  assert.ok(sizes.every((one, k) => k === 0 || one > sizes[k - 1]) && near3(geo.low[0], lowestPoint(data.rows, [0, 0])[0]), `the smallest ring of the left picture grows: ${sizes}`);
});

test('in motion each checkpoint glides from the one before it to its place, eased, as the next one waits, its line growing behind it; the first grows from its middle; and its number and its loss rise in as it comes', () => {
  pathGlides(base);
  const glide = (seconds) => inPictures(moving(when('path', seconds)).discs).filter((disc) => disc.color === INK).map((disc) => [two(disc.x), two(disc.y), disc.r]);
  const four = 0.4 + 3.4 * 3 / 12;
  assert.deepEqual([glide(four + 0.0001)[3], glide(four + 3.4 / 12 + 0.0001)[3], glide(0.45)[0][2] < 2.5, glide(0.4 + 3.4 / 12)[0]], [[...spot(wide, data.checkpoints[2]), 2.5], [...spot(wide, data.checkpoints[3]), 2.5], true, [...spot(wide, data.checkpoints[0]), 2.5]],
    'checkpoint 4 starts at checkpoint 3 and is at its place when checkpoint 5 starts; the first grows to 2.5 px');
});

test('in motion the circle around the last checkpoint and the circle around the mean that is kept up to date close in from 8 px out as they fade in, and the last loss rises into the legend', () => {
  circlesClose(base);
  const ring = (kind, seconds, color) => inPictures(moving(when(kind, seconds)).circles).filter((one) => one.color === color).map((one) => two(one.r));
  assert.deepEqual([ring('last', 0.4, INK), ring('last', 0.7, INK), ring('last', 1.0, INK), ring('practice', 0.8, AMBER), ring('practice', 1.1, AMBER)], [[], [9.5, 11], [5.5, 7], [13], [9]], 'from 8 px out to their places');
});

test('in motion each average glides along the means of its first one, two, three, and more checkpoints, eased along the whole way, as it fades in, and its words rise in as it arrives: the average of all from checkpoint 1, pulled away from the others; the average since the loss settled from checkpoint 5, into the middle of them; and the point by halves from checkpoint 5, after the newest', () => {
  averagesGlide(base);
  const red = (seconds) => inPictures(moving(when('shipped', seconds)).discs).filter((disc) => disc.color === RED).map((disc) => [two(disc.x), two(disc.y)]);
  const green = (seconds) => inPictures(moving(when('rule', seconds)).discs).filter((disc) => disc.color === GREEN).map((disc) => [two(disc.x), two(disc.y)]);
  const amber = (seconds) => inPictures(moving(when('practice', seconds)).discs).filter((disc) => disc.color === AMBER).map((disc) => [two(disc.x), two(disc.y)]);
  assert.deepEqual([red(0.5001), red(2.3), green(0.5001), green(2.3), amber(0.5001), amber(1.5)], [[spot(wide, data.checkpoints[0])], [spot(wide, EVERY)], [spot(wide, SINCE[0]), spot(close, SINCE[0])], [spot(wide, MEAN), spot(close, MEAN)], [spot(close, SINCE[0])], [spot(close, HALVES)]],
    'the average of all starts at checkpoint 1, the other two at checkpoint 5, and each ends at its average');
  const xs = [0.6, 0.9, 1.2, 1.5, 1.8, 2.1].map((seconds) => red(seconds)[0][0]);
  assert.ok(xs.every((x, k) => k === 0 || x > xs[k - 1]) && xs[5] < wide.x(EVERY[0]), `the average of all moves toward the others and stops short of them: ${xs}`);
});

test('in motion the mark of the place where the loss settled is drawn as one line, down before checkpoint 5 and along the losses since then, and the checkpoints of the fall empty into rings as it fades in', () => {
  markDrawn(base);
  const mark = (seconds) => moving(when('settled', seconds)).lines.filter((one) => one.color === GREEN).map((one) => one.segments[1][1].map(two));
  assert.deepEqual([mark(0.5), mark(0.8)[0][0], mark(1.7), mark(2.5)], [[], 353, [[817, 350]], [[817, 350]]], 'it starts down from 353 and ends at 817');
});

test('in each step whatever does not move is drawn as at rest', () => {
  const rings = drawn(endOf('start')).lines.length;
  const moves = { start: (list, item) => list === 'lines' || (list === 'written' && (band(item, HEAD) || band(item, RINGS_NOTE))),
    path: (list, item, k) => (list === 'discs' && item.y < 300) || (list === 'lines' && k >= rings) || (list === 'written' && ((item.y > 80 && item.y < 300) || band(item, STRIP_NUMBERS) || band(item, STRIP_LOSSES))),
    last: (list, item) => (list === 'circles' && item.color === INK) || (list === 'written' && item.x === X_LEGEND),
    shipped: (list, item) => (list === 'discs' && item.color === RED && item.y < 300) || (list === 'written' && item.color === RED),
    settled: (list, item) => (list === 'discs' && item.color === INK && item.y < 300) || (list === 'lines' && item.color === GREEN) || (list === 'written' && band(item, STRIP_NOTE)),
    rule: (list, item) => (list === 'discs' && item.color === GREEN && item.y < 300) || (list === 'written' && (item.x === X_LEGEND || band(item, 404))),
    practice: (list, item) => (['discs', 'circles'].includes(list) && item.color === AMBER && item.y < 300) || (list === 'written' && (item.x === X_LEGEND || band(item, 422))) };
  for (const beat of timeline.beats) {
    for (const [t, picture, rest] of momentsIn(beat)) {
      const kept = (shot) => JSON.stringify(['written', 'rects', 'boxes', 'discs', 'circles', 'lines'].map((list) => shot[list].filter((item, k) => !moves[beat.kind](list, item, k))));
      assert.equal(kept(picture), kept(rest), `${beat.kind} at ${t.toFixed(2)}: what does not move is drawn as at rest`);
    }
  }
});

test('with motion off nothing moves: every ring, checkpoint, circle, line, and text stands at every moment where it stands when some step ends, whole', () => {
  // Each item, and each piece of a line, by where it stands.
  const keysOf = { discs: (item) => [[two(item.x), two(item.y), item.r, item.color]], circles: (item) => [[two(item.x), two(item.y), item.r, item.color]], lines: (item) => item.segments.map(([from, to]) => [...from, ...to].map(two).concat(item.color, item.width)),
    written: (item) => [[item.text, two(item.x), two(item.y)]] };
  const ends = Object.fromEntries(Object.keys(keysOf).map((list) => [list, new Set()]));
  for (const beat of timeline.beats) { const shot = drawn(beat.start + beat.duration - 1e-6); for (const list of Object.keys(keysOf)) for (const item of shot[list]) for (const key of keysOf[list](item)) ends[list].add(JSON.stringify(key)); }
  for (let t = 0; t <= timeline.duration + 1e-9; t += 0.05) {
    const shot = drawn(Math.min(t, timeline.duration));
    for (const list of Object.keys(keysOf)) for (const item of shot[list]) for (const key of keysOf[list](item)) assert.ok(ends[list].has(JSON.stringify(key)), `${list} at ${t.toFixed(2)}: ${JSON.stringify(key).slice(0, 120)}`);
  }
});

test('every step ends on the picture at rest; and for other runs too, with every part moving as its own trace says', () => {
  for (const c of [base, ...Object.values(others)]) {
    for (const beat of c.line.beats) {
      const end = beat.start + beat.duration - 1e-6;
      assert.equal(pictureOf(moving(end, c.of)), pictureOf(drawn(end, c.of)), `${beat.kind}: the moving picture ends on the picture at rest`);
    }
  }
  for (const [label, c] of Object.entries(others)) {
    for (const check of [ringsGrow, pathGlides, circlesClose, averagesGlide, markDrawn]) {
      try { check(c); } catch (problem) { problem.message = `${label}: ${problem.message}`; throw problem; }
    }
  }
  assert.deepEqual(Object.values(others).map((c) => [c.first, c.all.length, c.ways.map((way) => way.length)]), [[0, 8, [8, 8, 8]], [1, 4, [4, 3, 3]], [0, 3, [3, 3, 3]], [0, 1, [1, 1, 1]]],
    'a run that has settled from the start, one with a fall of a single checkpoint, one whose best checkpoint alone is better than its average, and a single checkpoint');
});
