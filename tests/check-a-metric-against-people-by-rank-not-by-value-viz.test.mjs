// The lesson animation must replay the real numbers: its trace is compared
// with the fixture the Python suite derives from solution.py,
// practice_answer.py, and starter.py, its timeline must be a reading pace,
// and its scenes must stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, mean, correlation, ranks, byRank, lowest, fitLine, tiesOf, two, valueX, valueY, rankX, rankY, eased,
  LEFT, RIGHT, X_NOTE, DOT, METRIC_HIGH, POINTS_LOW, POINTS_HIGH, W, H } from '../scenarios/check-a-metric-against-people-by-rank-not-by-value/visuals/rankAgreementModel.js';

const at = (relative) => new URL(`../scenarios/check-a-metric-against-people-by-rank-not-by-value/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(at('scores.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(at('expected-trace.json'), 'utf8'));
const output = fs.readFileSync(at('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(at('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const endOf = (kind) => beatOf(kind).start + beatOf(kind).duration - 0.01;
const NAMES = data.scores.map(([name]) => name);
const METRIC = data.scores.map(([, score]) => score);
const PEOPLE = data.scores.map(([, , points]) => points);
const COUNT = NAMES.length;
const INK = '#e9edf6', DIM = '#9aa5bd', TRACK = '#33405c', GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const near = (first, second) => Math.abs(first - second) < 1e-6;
const fine = (value) => Math.round(value * 1000) / 1000;
const point = ([px, py]) => [fine(px), fine(py)];
// The rank of a value from its definition: the number of values that are smaller, and then the middle of the places
// that it and its equals take up.
const ranksAnother = (values) => values.map((value) => values.filter((other) => other < value).length + (values.filter((other) => other === value).length + 1) / 2);
// The correlation another way: from the sums of the values, of their squares, and of their products.
function correlationAnother(xs, ys) {
  const n = xs.length;
  const sum = (values) => values.reduce((total, value) => total + value, 0);
  const top = n * sum(xs.map((x, place) => x * ys[place])) - sum(xs) * sum(ys);
  const under = (n * sum(xs.map((x) => x * x)) - sum(xs) ** 2) * (n * sum(ys.map((y) => y * y)) - sum(ys) ** 2);
  return under === 0 ? null : top / Math.sqrt(under);
}
// The line that fits best, another way: the height at each end from the slope and the height where it meets zero.
function fitAnother(xs, ys, from, to) {
  const n = xs.length;
  const sum = (values) => values.reduce((total, value) => total + value, 0);
  const slope = (n * sum(xs.map((x, place) => x * ys[place])) - sum(xs) * sum(ys)) / (n * sum(xs.map((x) => x * x)) - sum(xs) ** 2);
  const start = (sum(ys) - slope * sum(xs)) / n;
  return [[from, start + slope * from], [to, start + slope * to]];
}
// Seeded pairs of lists of whole numbers that often repeat.
function listsOf(seed, count) {
  let state = seed;
  const next = (below) => { state = (state * 1103515245 + 12345) % 2147483648; return Math.floor(state / 65536) % below; };
  return Array.from({ length: count }, () => { const size = 2 + next(13); return [Array.from({ length: size }, () => [1, 2, 2, 3, 5, 8, next(101)][next(7)]), Array.from({ length: size }, () => [3, 4, 4, 5, 1 + next(15)][next(5)])]; });
}
// A context that writes down what is drawn: texts, rectangles, dots, rings, and lines, with their color.
function recorder() {
  const calls = new Set();
  const written = [];
  const dots = [];
  const rings = [];
  const lines = [];
  const state = { globalAlpha: 1 };
  let arc = null;
  let path = [];
  const ctx = new Proxy({}, {
    get: (target, name) => (name === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(name));
      if (name === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle, alpha: state.globalAlpha, align: state.textAlign });
      if (name === 'beginPath') { arc = null; path = []; }
      if (name === 'arc') arc = { x: args[0], y: args[1], r: args[2] };
      if (name === 'moveTo' || name === 'lineTo') path.push([args[0], args[1]]);
      if (name === 'fill' && arc) dots.push({ ...arc, color: state.fillStyle, alpha: state.globalAlpha });
      if (name === 'stroke' && arc) rings.push({ ...arc, color: state.strokeStyle, alpha: state.globalAlpha });
      if (name === 'stroke' && !arc && path.length === 2) lines.push({ from: path[0], to: path[1], color: state.strokeStyle, width: state.lineWidth, alpha: state.globalAlpha });
      return undefined;
    }),
    set: (target, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written, dots, rings, lines };
}
const drawn = (seconds) => { const out = recorder(); drawScene(out.ctx, scene(seconds)); return out; };
// Where a summary stands in each picture, worked out here from the scales: 3.3 units for a point of the metric,
// 19 for a point of the raters, 30 for a rank across, and 228 over 11 for a rank up.
const VALUE_AT = NAMES.map((name, place) => [70 + METRIC[place] * 3.3, 340 - (PEOPLE[place] - 3) * 19]);
const RANK_AT = NAMES.map((name, place) => [520 + (ranksAnother(METRIC)[place] - 1) * 30, 340 - (ranksAnother(PEOPLE)[place] - 1) * 228 / 11]);
const plotDots = (picture) => picture.dots.filter((dot) => dot.y < 376);
const leftDots = (picture) => plotDots(picture).filter((dot) => dot.x < 450);
const rightDots = (picture) => plotDots(picture).filter((dot) => dot.x >= 450);
const plotLines = (picture, color) => picture.lines.filter((line) => line.color === color && line.from[1] < 376);
const ringsOf = (picture, color) => picture.rings.filter((ring) => ring.color === color && ring.y < 376);
const results = (picture) => picture.written.filter((entry) => entry.y > 376 && entry.y < 430);

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual([trace.rows.map((row) => row.metricRank), trace.rows.map((row) => row.peopleRank), fine(trace.shipped), fine(trace.ruled), trace.practice.values.map((value) => (typeof value === 'number' ? fine(value) : value)), trace.practice.ranks.map((value) => (typeof value === 'number' ? fine(value) : value))],
    [[6, 10, 3, 12, 8, 2, 9, 4, 11, 7, 5, 1], [3, 6, 10, 6, 12, 10, 10, 6, 6, 2, 6, 1], 0.821, 0.102, [0.821, -0.096, 's12'], [0.102, -0.183, 's12']]);
  for (const [xs, ys] of [[METRIC, PEOPLE], ...listsOf(109, 500)]) {
    assert.deepEqual(ranks(xs), ranksAnother(xs), `ranks of ${xs}`);
    assert.equal(ranks(xs).reduce((total, rank) => total + rank, 0), xs.length * (xs.length + 1) / 2, 'the ranks add up to the same sum, ties or not');
    const [ours, theirs, ranked] = [correlation(xs, ys), correlationAnother(xs, ys), byRank(xs, ys)];
    assert.equal(ours === null, theirs === null, `${xs} ${ys}`);
    if (ours !== null) {
      assert.ok(near(ours, theirs) && ours >= -1 - 1e-9 && ours <= 1 + 1e-9, `${xs} ${ys}: ${ours} and ${theirs}`);
      assert.ok(near(ranked, correlationAnother(ranksAnother(xs), ranksAnother(ys))) && near(ranked, byRank(xs.map((x) => x ** 3), ys.map((y) => 2 ** y))), 'the correlation of the ranks, which a change of scale that keeps the order leaves as it is');
      const [from, to] = fitLine(xs, ys, 0, 100);
      const [wantFrom, wantTo] = fitAnother(xs, ys, 0, 100);
      assert.ok(near(from[1], wantFrom[1]) && near(to[1], wantTo[1]) && near(from[1] + (to[1] - from[1]) * mean(xs) / 100, mean(ys)), 'the line that fits best goes through the middle of the cloud');
    }
    for (const measure of [correlation, byRank]) {
      const left = xs.map((unused, place) => [measure(xs.filter((x, other) => other !== place), ys.filter((y, other) => other !== place)), place]).filter(([result]) => result !== null);
      const want = left.length === 0 ? [null, null] : left.reduce((best, item) => (item[0] < best[0] ? item : best));
      assert.deepEqual(lowest(xs, ys, measure), want, `one left out of ${xs} ${ys}`);
    }
  }
  assert.deepEqual([ranks([10, 30, 20]), ranks([10, 20, 20, 30]), ranks([7, 7, 7]), ranks([]), fine(correlation([1, 2, 3], [10, 20, 30])), fine(correlation([1, 2, 3, 4], [1, 2, 4, 50])), fine(byRank([1, 2, 3, 4], [1, 2, 4, 50])), correlation([5, 5, 5], [1, 2, 3]), lowest([1, 1], [1, 2], correlation)],
    [[1, 3, 2], [1, 2.5, 2.5, 4], [2, 2, 2], [], 1, 0.806, 1, null, [null, null]], 'equal values share a rank; by rank a curve is a line; a list that does not vary gives no result');
  assert.deepEqual([tiesOf(PEOPLE), tiesOf(METRIC), tiesOf([4, 4, 9, 9, 9, 1])], [[[12, 5, 6], [13, 3, 10]], [], [[9, 3, 5], [4, 2, 2.5]]], 'the values that several summaries share, with how many share them and the rank that they get');
  assert.deepEqual([COUNT, data.scores[11], Math.min(...METRIC.slice(0, 11)), Math.max(...PEOPLE), [two(0.8207), two(-0.0961), two(0.1)]], [12, ['s12', 4, 3], 58, 14, ['0.82', '-0.10', '0.10']], 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty-one seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['values', 'shipped', 'ranks', 'ties', 'ruled', 'totals', 'practice']);
});

test('captions state the measured results, in the names the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['12 summaries. Across: the score of the metric, from 0 to 100. Up: the points of three raters, from 3 to 15. 11 lie in a cloud, and s12, an empty summary, lies far out at the bottom left',
    'As shipped: the correlation of the values is 0.82. The line that fits best runs from the empty summary up to the cloud: one summary decides it', 'each value is replaced by its rank: 1 for the smallest. The empty summary is rank 1 both ways',
    'Equal values share the mean of the ranks that they take up: 5 summaries have 12 points and take up the ranks 4 to 8, so each gets 6', 'The correlation of the ranks is 0.10: by rank the metric says next to nothing about what people think',
    'The same 12 summaries, compared two ways: 0.82 by value and 0.10 by rank', 'Without s12 the correlation of the values falls from 0.82 to -0.10, and that of the ranks goes from 0.10 to -0.18']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ['12 summaries: the score of the metric, and the points of three raters', 's02      84      12      10.0            6.0', 's05      77      14      8.0             12.0', 's12      4       3       1.0             1.0',
    'as shipped: the correlation of the values: 0.82', 'by the rule: the correlation of the ranks: 0.10']) assert.ok(output.includes(printed), printed);
  for (const printed of ['the correlation of the values: 0.82 with all 12 summaries, and -0.10 without s12', 'the correlation of the ranks: 0.10 with all 12 summaries, and -0.18 without s12']) assert.ok(practiceOutput.includes(printed), printed);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('every summary is a dot at its values: the score of the metric across, and the points of the raters up', () => {
  const start = drawn(endOf('values'));
  assert.deepEqual(leftDots(start).map((dot) => [fine(dot.x), fine(dot.y), dot.r, dot.color]), VALUE_AT.map(([x, y]) => [fine(x), fine(y), DOT, INK]), 'twelve dots, each where its two values put it');
  assert.deepEqual([rightDots(start).length, start.written.filter((entry) => entry.text === 's12: empty').map((entry) => [fine(entry.x), fine(entry.y), entry.color]), start.written.filter((entry) => entry.y === 84).map((entry) => [entry.text, entry.x, entry.color])],
    [0, [[fine(VALUE_AT[11][0] + 10), fine(VALUE_AT[11][1] - 8), DIM]], [['the values: metric across, points up', LEFT.x, DIM], ['the ranks: by metric across, by people up', RIGHT.x, DIM]]], 'the summary far out is named, and both pictures have their names');
  assert.deepEqual([valueX(0), valueX(100), valueY(3), valueY(15), rankX(1, 12), rankX(12, 12), rankY(1, 12), rankY(12, 12), METRIC_HIGH, POINTS_LOW, POINTS_HIGH], [LEFT.x, LEFT.right, LEFT.bottom, LEFT.top, RIGHT.x, RIGHT.right, RIGHT.bottom, RIGHT.top, 100, 3, 15]);
  assert.deepEqual(start.written.filter((entry) => /^\d+$/.test(entry.text) && entry.y < 376).map((entry) => [entry.text, fine(entry.x), fine(entry.y), entry.align]), [['0', 70, 364, 'center'], ['50', 235, 364, 'center'], ['100', 400, 364, 'center'], ['3', 52, 344, 'right'], ['9', 52, 230, 'right'], ['15', 52, 116, 'right'],
    ['1', 520, 364, 'center'], ['1', 502, 344, 'right'], ['6', 670, 364, 'center'], ['6', 502, fine(340 - 5 * 228 / 11 + 4), 'right'], ['12', 850, 364, 'center'], ['12', 502, 116, 'right']], 'a few numbers along each axis');
  assert.deepEqual(start.lines.filter((line) => line.color === TRACK).map((line) => [point(line.from), point(line.to)]), [[[58, 348], [408, 348]], [[58, 104], [58, 348]], [[508, 348], [858, 348]], [[508, 104], [508, 348]]], 'an axis under and beside each picture');
  assert.deepEqual([plotLines(start, RED).length, plotLines(start, GREEN).length, ringsOf(start, DIM).length, ringsOf(start, AMBER).length], [0, 0, 0, 0], 'nothing is measured yet');
  const some = drawn(beatOf('values').start + 0.4 + 1.17);
  assert.deepEqual([leftDots(some).length, fine(leftDots(some).at(-1).alpha)], [5, 0.68], 'the summaries come in one after another');
  const far = VALUE_AT[11];
  const others = VALUE_AT.slice(0, 11);
  assert.ok(Math.min(...others.map(([x]) => x)) - far[0] > 150 && far[1] - Math.max(...others.map(([, y]) => y)) > 100 && LEFT.right + 60 < RIGHT.x && RIGHT.right + DOT + 12 < W && LEFT.bottom + 30 < 376,
    'the empty summary lies far from the cloud both ways, and the two pictures stand clear of each other');
});

test('as shipped a red line fits the values, and it runs from the summary far out up to the cloud', () => {
  const [from, to] = fitAnother(METRIC, PEOPLE, 0, 100);
  const ends = [[70 + from[0] * 3.3, 340 - (from[1] - 3) * 19], [70 + to[0] * 3.3, 340 - (to[1] - 3) * 19]];
  const half = drawn(beatOf('shipped').start + 0.5 + 0.8);
  assert.deepEqual(plotLines(half, RED).map((line) => [point(line.from), point(line.to), line.width]), [[point(ends[0]), point([(ends[0][0] + ends[1][0]) / 2, (ends[0][1] + ends[1][1]) / 2]), 1.5]], 'the line grows from the left');
  assert.equal(half.written.filter((entry) => entry.color === RED).length, 0, 'its number waits until it is drawn');
  const end = drawn(endOf('shipped'));
  assert.deepEqual(plotLines(end, RED).map((line) => [point(line.from), point(line.to), line.width]), [[point(ends[0]), point(ends[1]), 1.5]], 'the straight line that fits the twelve dots best, from a score of 0 to a score of 100');
  assert.deepEqual(end.written.filter((entry) => entry.color === RED).map((entry) => [entry.text, entry.x, entry.y, entry.align]), [['correlation 0.82', LEFT.right, LEFT.bottom - 10, 'right']]);
  assert.deepEqual([fine(from[1]), fine(to[1]), to[1] - from[1] > 9, fine(correlationAnother(METRIC, PEOPLE)), fine(correlationAnother(METRIC.slice(0, 11), PEOPLE.slice(0, 11)))], [4.36, 14.649, true, 0.821, -0.096],
    'the line rises by more than 10 points of the raters across the picture, and without the summary far out there is no rise at all');
  assert.deepEqual([leftDots(end).length, rightDots(end).length, plotLines(end, GREEN).length], [12, 0, 0]);
});

test('by the rule every summary moves to its two ranks, equal values share a rank, and a green line fits the ranks', () => {
  const amount = eased(0.5);
  const moving = drawn(beatOf('ranks').start + 0.5 + 1.2);
  assert.deepEqual([leftDots(moving).length + rightDots(moving).length, plotDots(moving).slice(12).map((dot) => [fine(dot.x), fine(dot.y)])], [24, VALUE_AT.map(([x, y], place) => [fine(x + (RANK_AT[place][0] - x) * amount), fine(y + (RANK_AT[place][1] - y) * amount)])],
    'halfway, every summary is halfway between its values and its ranks, and the dots of the values stay');
  assert.deepEqual([eased(0), eased(1), amount, eased(0.25) < 0.25, eased(0.75) > 0.75], [0, 1, 0.5, true, true], 'the move is slow at both ends');
  assert.deepEqual([moving.written.filter((entry) => entry.text === 's12').length, moving.written.filter((entry) => entry.text === 's12: empty').length], [0, 1], 'the name of the empty summary is written again when it has come to rest, and does not cross the picture');
  const there = drawn(endOf('ranks'));
  assert.deepEqual(rightDots(there).map((dot) => [fine(dot.x), fine(dot.y), dot.r, dot.color]), RANK_AT.map(([x, y]) => [fine(x), fine(y), DOT, INK]), 'each dot at its rank by the metric across and its rank by the people up');
  assert.deepEqual([there.written.filter((entry) => entry.text === 's12').map((entry) => [fine(entry.x), fine(entry.y)]), fine(RANK_AT[11][0]), fine(RANK_AT[11][1]), Math.min(...RANK_AT.slice(0, 11).map(([x]) => x)) - RANK_AT[11][0], ringsOf(there, DIM).length], [[[530, 332]], 520, 340, 30, 0],
    'the empty summary stands at rank 1 both ways, one step from the next one, and no longer far out');
  const ties = drawn(endOf('ties'));
  const shared = NAMES.map((name, place) => place).filter((place) => PEOPLE.filter((points) => points === PEOPLE[place]).length > 1);
  assert.deepEqual(ringsOf(ties, DIM).map((ring) => [fine(ring.x), fine(ring.y), ring.r]), shared.map((place) => [fine(RANK_AT[place][0]), fine(RANK_AT[place][1]), DOT + 4]), 'a ring around every summary that shares its rank by the people');
  assert.deepEqual([shared.length, new Set(shared.map((place) => fine(RANK_AT[place][1]))).size, ties.written.filter((entry) => entry.y === 102).map((entry) => [entry.text, entry.x, entry.color])], [8, 2, [['5 share rank 6, 3 share rank 10', RIGHT.x, DIM]]], 'eight summaries on two heights');
  const [from, to] = fitAnother(ranksAnother(METRIC), ranksAnother(PEOPLE), 1, 12);
  const ends = [[520 + (from[0] - 1) * 30, 340 - (from[1] - 1) * 228 / 11], [520 + (to[0] - 1) * 30, 340 - (to[1] - 1) * 228 / 11]];
  const end = drawn(endOf('ruled'));
  assert.deepEqual(plotLines(end, GREEN).map((line) => [point(line.from), point(line.to), line.width]), [[point(ends[0]), point(ends[1]), 1.5]], 'the straight line that fits the ranks best, from rank 1 to rank 12');
  assert.deepEqual([end.written.filter((entry) => entry.color === GREEN).map((entry) => [entry.text, entry.x, entry.y, entry.align]), fine(to[1] - from[1]), fine(correlationAnother(ranksAnother(METRIC), ranksAnother(PEOPLE)))], [[['correlation 0.10', RIGHT.right, RIGHT.bottom - 10, 'right']], 1.077, 0.102],
    'the line rises by one rank across the whole picture: nearly level');
  const half = drawn(beatOf('ruled').start + 0.5 + 0.8);
  assert.deepEqual([plotLines(half, GREEN).map((line) => point(line.to)), half.written.filter((entry) => entry.color === GREEN).length], [[point([(ends[0][0] + ends[1][0]) / 2, (ends[0][1] + ends[1][1]) / 2])], 0]);
});

test('the steps come in order: the values, the line that shipped, the move to the ranks, the shared ranks, the line of the rule, and the results', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where = `at ${t.toFixed(2)}`;
    assert.ok(now.dots >= 0 && now.dots <= 12 + 1e-9, where);
    if (now.line > 0) assert.ok(near(now.dots, 12), where);
    if (now.shippedNumber > 0) assert.equal(now.line, 1, where);
    if (now.move > 0) assert.equal(now.shippedNumber, 1, where);
    if (now.ties > 0) assert.equal(now.move, 1, where);
    if (now.rankLine > 0) assert.equal(now.ties, 1, where);
    if (now.ruledNumber > 0) assert.equal(now.rankLine, 1, where);
    if (now.shippedLine > 0) assert.equal(now.ruledNumber, 1, where);
    if (now.ruleLine > 0) assert.equal(now.shippedLine, 1, where);
    if (now.practiceLine > 0) assert.equal(now.ruleLine, 1, where);
  }
  // No line is drawn through dots that are not all there, and nothing is ringed before the dots have come to rest.
  for (let t = 0; t <= timeline.duration; t += 0.1) {
    const picture = drawn(t);
    const where = `at ${t.toFixed(1)}`;
    if (plotLines(picture, RED).length > 0) assert.equal(leftDots(picture).filter((dot) => dot.alpha === 1).length >= 12, true, where);
    const rested = RANK_AT.every(([x, y]) => rightDots(picture).some((dot) => near(dot.x, x) && near(dot.y, y)));
    if (plotLines(picture, GREEN).length > 0 || ringsOf(picture, DIM).length > 0) assert.ok(rested, where);
    assert.equal(picture.written.some((entry) => entry.text === 'correlation 0.10'), plotLines(picture, GREEN).some((line) => near(line.to[0], RIGHT.right)) && scene(t).ruledNumber > 0, where);
    assert.equal(ringsOf(picture, AMBER).length > 0, results(picture).some((entry) => entry.color === AMBER), where);
  }
  const totals = drawn(beatOf('totals').start + 1.2);
  assert.deepEqual(results(totals).map((entry) => entry.color), [RED], 'the result as shipped comes before the result of the rule');
  assert.deepEqual([results(drawn(endOf('ruled'))).length, results(drawn(endOf('totals'))).map((entry) => entry.color)], [0, [RED, GREEN]], 'no result stands there before the line of the rule is drawn, and the practice variation waits for its own step');
});

test('the final scene holds both pictures with their lines and the three results, and drawScene runs against a bare 2D context at sampled moments', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual([end.dots, end.line, end.shippedNumber, end.move, end.ties, end.rankLine, end.ruledNumber, end.shippedLine, end.ruleLine, end.practiceLine], [12, 1, 1, 1, 1, 1, 1, 1, 1, 1]);
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    const values = [now.dots, now.line, now.shippedNumber, now.move, now.ties, now.rankLine, now.ruledNumber, now.shippedLine, now.ruleLine, now.practiceLine];
    if (before) values.forEach((value, index) => assert.ok(value >= before[index] - 1e-9, `nothing is taken back at ${t}`));
    assert.ok(now.caption.length > 20);
    before = values;
  }
  const { ctx, calls, written } = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  written.length = 0;
  drawScene(ctx, scene(timeline.duration));
  for (const needed of ['fillRect', 'fillText', 'arc', 'fill', 'stroke', 'moveTo', 'lineTo']) assert.ok(calls.has(needed), needed);
  const texts = written.map((entry) => entry.text);
  for (const text of ['does the metric agree with people? the same summaries by their values, and by their ranks', 'a dot is a summary; a line is the straight line that fits the dots of its picture best',
    'as shipped: the correlation of the values is 0.82: the metric looks as if it agrees with people', 'by the rule: the correlation of the ranks is 0.10: it says next to nothing about what people think',
    'practice: with s12 left out, the correlation of the values is -0.10, and that of the ranks -0.18', 'correlation 0.82', 'correlation 0.10', '5 share rank 6, 3 share rank 10', 'a summary', 'as shipped: fits the values', 'by the rule: fits the ranks', 'shares its rank', 'practice: left out']) assert.ok(texts.includes(text), text);
  assert.deepEqual(written.filter((entry) => entry.y > 376 && entry.y < 430).map((entry) => [entry.color, entry.x, entry.y]), [[RED, X_NOTE, 386], [GREEN, X_NOTE, 404], [AMBER, X_NOTE, 422]]);
  const last = drawn(timeline.duration);
  assert.deepEqual(ringsOf(last, AMBER).map((ring) => [fine(ring.x), fine(ring.y), ring.r]), [[fine(VALUE_AT[11][0]), fine(VALUE_AT[11][1]), DOT + 7], [fine(RANK_AT[11][0]), fine(RANK_AT[11][1]), DOT + 7]], 'an amber ring around the summary that is left out, in both pictures');
  assert.deepEqual([last.dots.filter((dot) => dot.y > 400).map((dot) => [dot.color, dot.r]), last.lines.filter((line) => line.from[1] > 400).map((line) => [line.color, line.width]), last.rings.filter((ring) => ring.y > 400).map((ring) => [ring.color, ring.r]), last.written.filter((entry) => entry.y === 451).map((entry) => [entry.text, entry.color])],
    [[[INK, DOT]], [[RED, 1.5], [GREEN, 1.5]], [[DIM, DOT + 2], [AMBER, DOT + 2]], [['a summary', DIM], ['as shipped: fits the values', DIM], ['by the rule: fits the ranks', DIM], ['shares its rank', DIM], ['practice: left out', DIM]]], 'the key names a dot, the two lines, and the two rings');
  assert.deepEqual([leftDots(last).length, rightDots(last).length, plotLines(last, RED).length, plotLines(last, GREEN).length, ringsOf(last, DIM).length, written.filter((entry) => entry.color === AMBER).length], [12, 12, 1, 1, 8, 1]);
  const picture = (seconds) => { const out = drawn(seconds); return JSON.stringify([out.written, out.dots, out.rings, out.lines]); };
  assert.equal(picture(timeline.duration), picture(timeline.duration + 60), 'the still picture is the frame the animation rests on');
});
