// The lesson animation must replay the real averages: its trace is compared
// with the fixture the Python suite derives from solution.py,
// practice_answer.py, and starter.py, its timeline must be a reading pace,
// and its scenes must stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, loss, average, asShipped, settled, sinceSettled, update, byHalves, keptUpToDate, three, many, versus, againstBest, view, lowestPoint, ring, geometry, stripX,
  WIDE_BOX, CLOSE_BOX, WIDE_MARGIN, CLOSE_MARGIN, RAYS, CLOSE_RINGS, WIDE_RINGS, X_NOTE, HEAD, X_LEGEND, LEGEND_TOP, LEGEND_ROW, RINGS_NOTE, STRIP_X, STRIP_STEP, STRIP_NUMBERS, STRIP_LOSSES, STRIP_NOTE, W, H } from '../scenarios/average-the-checkpoints-since-the-loss-settled/visuals/settledAverageModel.js';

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
const drawn = (seconds, of = scene) => { const out = recorder(); drawScene(out.ctx, of(seconds)); return out; };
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
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  written.length = 0;
  drawScene(ctx, scene(timeline.duration));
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
