// The lesson animation must replay the real functions: its trace is compared
// with the fixture the Python suite derives from solution.py and the practice
// files, its timeline must be a reading pace, and its scenes must stay
// consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, chances, loss, lossAsShipped, lossOf, knowsNothing, verdictOf, expectedLoss, kept, several, all, three, two, shareWord, instead, beside, unitOf, placeOf, tickStep, columnsOf, X_NOTE, TABLE, AXIS, NOTES, TEXT, W, H }
  from '../scenarios/know-the-loss-a-fresh-model-should-start-from/visuals/firstLossModel.js';

const from = (relative) => new URL(`../scenarios/know-the-loss-a-fresh-model-should-start-from/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(from('batch.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(from('expected-trace.json'), 'utf8'));
const output = fs.readFileSync(from('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(from('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const endOf = (kind) => beatOf(kind).start + beatOf(kind).duration - 0.01;
const INK = '#e9edf6', DIM = '#9aa5bd', TRACK = '#33405c', GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const ROWS = expected.rows;
function seeded(seed) {
  let state = seed;
  return () => { state = (state * 1103515245 + 12345) % 2147483648; return (Math.floor(state / 65536) % 10000 + 0.5) / 10000; };
}
// A context that writes down what is drawn: texts and filled boxes, but for the one box that clears the canvas.
function recorder() {
  const calls = new Set();
  const written = [], rects = [];
  const state = { globalAlpha: 1 };
  const ctx = new Proxy({}, {
    get: (target, name) => (name === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(name));
      if (name === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle, alpha: state.globalAlpha, align: state.textAlign });
      if (name === 'fillRect' && !(args[2] === W && args[3] === H)) rects.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.fillStyle });
      return undefined;
    }),
    set: (target, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written, rects };
}
const drawn = (seconds, of = scene) => { const out = recorder(); drawScene(out.ctx, of(seconds)); return out; };
// Places in the picture, worked out here. A unit of loss is 100 wide and the axis begins at 150, so a loss stands at
// 150 and a hundred times itself. The losses as they shipped are boxes 16 high at 150, laid end to end with one
// point between them; the mean is one bar 16 high at 176. The band of a tenth each way of 1.099 runs from 249 to 271,
// from 144 down to the axis at 200, with an edge of one point on each side. The columns of the table stand over
// the middles of the boxes.
const xOf = (value) => 150 + Math.round(value * 100);
const COLUMNS = [206, 318, 430, 541, 651, 761];
const BOXES = [[151, 110, RED], [262, 112, RED], [375, 111, RED], [487, 108, RED], [596, 110, RED], [707, 109, RED]];
const tableOf = (picture) => picture.written.filter((entry) => entry.align === 'center' && [84, 102, 120].includes(entry.y)).map((entry) => [entry.text, entry.x, entry.y, entry.color]);
const wantedTable = (count) => ROWS.slice(0, count).flatMap((row, place) => [[String(place + 1), COLUMNS[place], 84, DIM], [row.chance.toFixed(3), COLUMNS[place], 102, INK], [row.loss.toFixed(3), COLUMNS[place], 120, INK]]);
const boxesOf = (picture) => picture.rects.filter((rect) => rect.y === 150 && rect.h === 16).map((rect) => [rect.x, rect.w, rect.color]);
const meanOf = (picture) => picture.rects.filter((rect) => rect.y === 176 && rect.h === 16).map((rect) => [rect.x, rect.w, rect.color]);
const bandOf = (picture) => picture.rects.filter((rect) => rect.y === 144 && rect.h === 56).map((rect) => [rect.x, rect.w, rect.color]);
const axisOf = (picture) => picture.rects.filter((rect) => rect.h === 1).map((rect) => [rect.x, rect.y, rect.w, rect.color]);
const ticksOf = (picture) => picture.written.filter((entry) => entry.y === 214).map((entry) => [entry.text, entry.x, entry.color, entry.align]);
const onLine = (picture, y) => picture.written.filter((entry) => entry.y === y && entry.align !== 'center').map((entry) => [entry.text, entry.x, entry.color]);
const results = (picture) => picture.written.filter((entry) => entry.y > 376 && entry.y < 430);
// The right end of a text at 0.6 em a character and a width of 1.1, as the audit of the figure text measures it.
const rightOf = (entry) => { const wide = entry.text.length * 6.3 * 1.1 * (entry.y === 30 ? 13 / 10.5 : 1); return entry.align === 'center' ? entry.x + wide / 2 : entry.x + wide; };
const other = (changes) => { const given = { ...data, ...changes }; const traced = buildTrace(given); const line = buildTimeline(traced); return { given, traced, line, words: line.beats.map((beat) => beat.caption).join(' '), of: (seconds) => sceneAt(line, traced, given, seconds) }; };

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual([trace.classes, trace.tolerance, trace.expected, trace.shipped, trace.rule, trace.rows.map((row) => [row.chance, row.loss]), trace.practice],
    [3, 0.1, 1.098612, { first: 6.65925, times: 6.061511, verdict: 'stop' }, { first: 1.109875, times: 1.010252, verdict: 'go' },
      [[0.328893, 1.112024], [0.323407, 1.128845], [0.325577, 1.122157], [0.33665, 1.088712], [0.328893, 1.112024], [0.334376, 1.09549]],
      { shares: [0.7, 0.2, 0.1], shipped: { first: 0.73918, expected: 1.098612, verdict: 'stop' }, answer: { first: 0.73918, expected: 0.801819, verdict: 'go' } }]);
  // The parts of the port on seeded scores, against the same numbers worked out another way.
  const next = seeded(1411);
  for (let round = 0; round < 300; round += 1) {
    const classes = 2 + Math.floor(next() * 5), count = 1 + Math.floor(next() * 8);
    const batch = Array.from({ length: count }, () => [Array.from({ length: classes }, () => (next() - 0.5) * 8), Math.floor(next() * classes)]);
    const where = `round ${round}`;
    let sum = 0;
    for (const [scores, label] of batch) {
      const powers = scores.map((score) => Math.exp(score)), total = powers.reduce((one, two_) => one + two_, 0);
      const got = chances(scores);
      assert.ok(got.every((chance, place) => Math.abs(chance - powers[place] / total) < 1e-12) && Math.abs(got.reduce((one, two_) => one + two_, 0) - 1) < 1e-12, where);
      assert.ok(Math.abs(loss(scores, label) - (Math.log(total) - scores[label])) < 1e-9 && loss(scores, label) >= 0, where);
      sum += Math.log(total) - scores[label];
    }
    assert.ok(Math.abs(lossAsShipped(batch) - sum) < 1e-9 && Math.abs(lossOf(batch) - sum / count) < 1e-9 && Math.abs(knowsNothing(classes) - Math.log(classes)) < 1e-12, where);
    // The verdict, against the two ends of the band; a first loss too near an end is left out.
    const tolerance = [0.05, 0.1, 0.2][Math.floor(next() * 3)], wanted = Math.log(classes), first = next() * 2 * wanted;
    if (Math.abs(Math.abs(first - wanted) - tolerance * wanted) > 1e-6) assert.equal(verdictOf(first, wanted, tolerance), first > wanted * (1 - tolerance) && first < wanted * (1 + tolerance) ? 'go' : 'stop', where);
    // The answer of the practice variation: the mean loss of a model that gives every class its share.
    const raw = Array.from({ length: classes }, () => next() + 0.01), shares = raw.map((value) => value / raw.reduce((one, two_) => one + two_, 0));
    const weighed = shares.reduce((total, share, place) => total + share * loss(shares.map((value) => Math.log(value)), place), 0);
    assert.ok(Math.abs(expectedLoss(shares) - weighed) < 1e-9 && expectedLoss(shares) <= Math.log(classes) + 1e-12, where);
    const traced = buildTrace({ classes, tolerance, batch, practice: data.practice });
    assert.deepEqual([traced.rows.length, traced.shipped.first, traced.rule.first, traced.shipped.verdict, traced.rule.verdict], [count, kept(sum), kept(sum / count), verdictOf(sum, wanted, tolerance), verdictOf(sum / count, wanted, tolerance)], where);
  }
  assert.deepEqual([chances([0, 0, 0]), chances([1000, 1000]), chances([-1000, 0]).map(kept), kept(loss([9, 0, 0], 0)), kept(loss([9, 0, 0], 1)), verdictOf(1.2, Math.log(3), 0.1), verdictOf(1.21, Math.log(3), 0.1), verdictOf(0.99, Math.log(3), 0.1), verdictOf(0.98, Math.log(3), 0.1),
    kept(expectedLoss([0.7, 0.2, 0.1])), expectedLoss([1, 0]), kept(expectedLoss([0.5, 0.5, 0])), kept(1.23456789), several(1, 'class', 'classes'), several(0, 'class', 'classes'), all(['a']), all(['a', 'b']), all(['a', 'b', 'c']), three(1.0986), two(6.0615),
    [0.05, 0.1, 0.2, 0.25, 0.5, 0.15, 0.3].map(shareWord), [100, 28, 19, 7, 1, 0.05].map(tickStep)],
    [[1 / 3, 1 / 3, 1 / 3], [0.5, 0.5], [0, 1], 0.000247, 9.000247, 'go', 'stop', 'go', 'stop', 0.801819, 0, 0.693147, 1.234568, '1 class', '0 classes', 'a', 'a and b', 'a, b, and c', '1.099', '6.06',
      ['a twentieth', 'a tenth', 'a fifth', 'a quarter', 'half', '15 percent', '30 percent'], [1, 1, 2, 5, 50, 1000]]);
  // Other inputs, on which the words fall another way.
  const sure = data.batch.map(([scores, label]) => [scores.map((score, place) => (place === (label + 1) % 3 ? score + 6 : score)), label]);
  const learned = data.batch.map(([scores, label]) => [scores.map((score, place) => (place === label ? score + 3 : score)), label]);
  const one = other({ batch: data.batch.slice(0, 1) }), none = other({ batch: [] }), ten = other({ classes: 10 }), fifth = other({ tolerance: 0.2 }), odd = other({ tolerance: 0.15 }), high = other({ batch: sure }), low = other({ batch: learned }),
    many = other({ batch: Array.from({ length: 32 }, (unused, place) => data.batch[place % 6]) }), even = other({ practice: { shares: [0.5, 0.5], labels: [0, 1, 0, 1] } }), rare = other({ practice: { shares: [0.99, 0.01], labels: [0, 0, 0, 0, 0, 0, 0, 0, 0, 1] } });
  const end = (some) => drawn(999, some.of);
  assert.deepEqual([one.words.includes('a batch of 1 example. It gives the right class a chance of 0.329, and the example a loss of 1.112.'), one.words.includes('the sum over its 1 example: 1.112.'), one.words.includes('1.112 is 1.01 times that: go.'), one.words.includes('A ratio near the size of the batch'),
    one.words.includes('As a mean over the batch, the first loss is 1.112, 1.01 times 1.099: go.'), one.words.includes('plain gradient step'), boxesOf(end(one)), meanOf(end(one)), onLine(end(one), 140), columnsOf(one.traced), tableOf(end(one)).length],
    [true, true, true, false, true, false, [[151, 110, RED]], [[151, 110, GREEN]], [['1.01 times: go', 267, GREEN]], [206], 3],
    'a batch of one example: its sum is its mean, both are a go, and nothing is said about a sum or about steps');
  assert.deepEqual([none.words.includes('Here the batch is empty, and there is no first loss to look at.'), none.words.includes('As a mean over the batch, the first loss is not there.'), boxesOf(end(none)), meanOf(end(none)), tableOf(end(none)), onLine(end(none), 140), onLine(end(none), 188), onLine(end(none), 84),
    results(end(none)).map((entry) => entry.text)[1], none.traced.rule],
    [true, true, [], [], [], [], [], [], 'with the rule: 0.000 is 0.00 times 1.099, stop; as a mean it is not there', { first: 0, times: 0, verdict: 'stop' }], 'a batch with no example has no table, no bar, and no mean');
  assert.deepEqual([ten.words.includes('gives each of 10 classes the same chance, 1 in 10, and its loss is the logarithm of 10: 2.303.'), ten.words.includes('6.659 is 2.89 times that: stop.'), ten.words.includes('A ratio near the size of the batch'), ten.words.includes('the first loss is 1.110, 0.48 times 2.303: stop.'),
    onLine(end(ten), 188), bandOf(end(ten)), end(ten).written[0].text, fifth.words.includes('A fresh model should start within a fifth of that.'), onLine(end(fifth), 238)[0][0], end(fifth).written.filter((entry) => entry.y === 451)[2].text, bandOf(end(fifth)), onLine(end(fifth), 188)[1],
    odd.words.includes('A fresh model should start within 15 percent of that.'), onLine(end(odd), 238)[0][0]],
    [true, true, false, true, [['with the rule', 28, INK], ['the mean, 1.110: stop', 413, RED]], [[357, 46, TRACK], [357, 1, INK], [402, 1, INK]], '10 classes, and the first loss of a fresh model: is it where it should be?', true,
      '1.099, the logarithm of 3, and a fifth each way: where a fresh model should start', 'within a fifth of a model that knows nothing', [[238, 44, TRACK], [238, 1, INK], [281, 1, INK]], ['the mean, 1.110: go', 292, GREEN], true,
      '1.099, the logarithm of 3, and 15 percent each way: where a fresh model should start'],
    'for ten classes the mean of this batch is far under the band, and its words are red; another tolerance is named in the caption, under the axis, and in the key');
  assert.deepEqual([unitOf(high.traced), high.words.includes('36.100 is 32.86 times that: stop.'), high.words.includes('A ratio near the size of the batch'), onLine(end(high), 140), onLine(end(high), 188)[1], ticksOf(end(high)).map((entry) => entry[0]).join(' '), columnsOf(high.traced),
    low.words.includes('the first loss is 0.096, 0.09 times 1.099: stop.'), onLine(end(low), 188)[1], columnsOf(low.traced), boxesOf(end(low)).map((box) => box[1]), onLine(end(low), 140)],
    [19, true, false, [['32.86 times: stop', 769, RED]], ['the mean, 6.017: stop', 274, RED], '0 2 4 6 8 10 12 14 16 18 20 22 24 26 28 30 32 34 36', [207, 322, 437, 551, 665, 779], true, ['the mean, 0.096: stop', 281, RED], [190, 290, 390, 490, 590, 690], [9, 9, 8, 9, 8, 9],
      [['0.53 times: stop', 214, RED]]],
    'a fresh model that is sure and wrong starts far over the band, the axis gets smaller, and every second number stands under it; one that has learned starts far under the band, and its boxes are too narrow to carry the columns');
  assert.deepEqual([many.words.includes('a batch of 32 examples'), many.words.includes('35.537 is 32.35 times that: stop. A ratio near the size of the batch points at a sum where a mean was meant.'), many.words.includes('A plain gradient step is now 32 times smaller than it was.'), boxesOf(end(many)).length,
    tableOf(end(many)).length, columnsOf(many.traced), onLine(end(many), 84), even.words.includes('For shares of 0.5 and 0.5 that is 0.693, the logarithm of 2, as for classes that are equally common.'), results(end(even)).map((entry) => entry.text)[2],
    rare.words.includes('For shares of 0.99 and 0.01 that is 0.056, and not 0.693.'), results(end(rare)).map((entry) => entry.text)[2], instead(trace.practice)],
    [true, true, true, 32, 18, [190, 290, 390, 490, 590, 690], [['example', 28, DIM], ['and 26 more', 770, DIM]], true, 'practice: shares of 0.5 and 0.5 should start at 0.693, the logarithm of 2, as for classes that are equally common', true,
      'practice: shares of 0.99 and 0.01 should start at 0.056, and not at 0.693', 'and not 1.099'],
    'a batch of 32 has six columns and a count of the rest; for classes that are equally common the practice variation expects the same number as before, and the words say so');
  const seven = other({ batch: [...sure, sure[0]] }), wide = other({ classes: 2000 }), loose = other({ tolerance: 0.6, batch: [[[0.4, 0, 0], 0], [[0.4, 0, 0], 0]] }), single = other({ classes: 1 });
  assert.deepEqual([columnsOf(seven.traced), onLine(end(seven), 84), boxesOf(end(seven)).length, boxesOf(end(seven))[0], unitOf(wide.traced), bandOf(end(wide)), columnsOf(wide.traced), onLine(end(wide), 140), onLine(end(wide), 188)[1],
    wide.words.includes('6.659 is 0.88 times that: stop.'), wide.words.includes('A ratio near the size of the batch')],
    [[190, 290, 390, 490, 590, 690], [['example', 28, DIM], ['and 1 more', 770, DIM]], 7, [151, 95, RED], 83, [[718, 126, TRACK], [718, 1, INK], [843, 1, INK]], [196, 289, 383, 474, 566, 658], [['0.88 times: stop', 709, RED]], ['the mean, 1.110: stop', 252, RED], true, false],
    'seven examples with wide boxes still have six columns at a fixed pitch, so that the count of the rest has room; for 2,000 classes the band lies far to the right, the axis is made smaller to hold it, and the verdict on the mean stands after its bar');
  assert.deepEqual([loose.words.includes('1.701 is 1.55 times that: go.'), loose.words.includes('A ratio near the size of the batch'), loose.words.includes('A fresh model should start within 60 percent of that.'), onLine(end(loose), 140), onLine(end(loose), 188)[1], bandOf(end(loose)),
    single.words.includes('With 1 class there is nothing to tell apart: its chance is 1, and the loss that is expected is the logarithm of 1, which is 0.000. A fresh model should start there.'), single.words.includes('6.659 is over that: stop.'),
    single.words.includes('the first loss is 1.110, over 0.000: stop.'), bandOf(end(single)), onLine(end(single), 140), results(end(single)).map((entry) => entry.text)[1], [single.traced.shipped.times, single.traced.rule.times], beside({ first: 0, times: 0 }, 0),
    beside({ first: 2, times: 0 }, 0), beside({ first: 2, times: 1.82048 }, 1.098612)],
    [true, false, true, [['1.55 times: go', 326, GREEN]], ['the mean, 0.850: go', 336, GREEN], [[194, 132, TRACK], [194, 1, INK], [325, 1, INK]], true, true, true, [], [['stop', 822, RED]], 'with the rule: 6.659 is over 0.000, stop; as a mean it is 1.110, stop', [0, 0], 'the same as', 'over',
      '1.82 times'],
    'with a tolerance of 60 percent a sum of two losses is still a go, and nothing is said about a sum; with one class nothing is expected, no ratio is given, and no band is drawn');
  // A practice batch whose first loss is within a tenth of what is expected, and not within a tenth of itself.
  const near = other({ practice: { shares: [0.7, 0.2, 0.1], labels: [...Array(37).fill(0), ...Array(10).fill(1), ...Array(3).fill(2)] } });
  assert.deepEqual([near.traced.practice.answer, Math.abs(0.801819 - 0.723982) <= 0.1 * 0.801819, Math.abs(0.801819 - 0.723982) <= 0.1 * 0.723982], [{ first: 0.723982, expected: 0.801819, verdict: 'go' }, true, false],
    'the tolerance is a share of the loss that is expected, in the practice variation too');
  for (const some of [one, none, ten, fifth, odd, high, low, many, even, rare, seven, wide, loose, single, near]) {
    assert.ok(!/undefined|null|NaN/.test(some.words), some.words);
    for (let t = 0; t <= some.line.duration; t += 0.7) assert.ok(drawn(t, some.of).written.every((entry) => !/undefined|null|NaN/.test(entry.text) && rightOf(entry) <= W), `at ${t.toFixed(1)}`);
  }
  assert.deepEqual([data.classes, data.tolerance, data.batch.length, data.batch[0], data.practice.shares, data.practice.labels.length], [3, 0.1, 6, [[0.02, -0.01, 0.0], 1], [0.7, 0.2, 0.1], 20], 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['start', 'nothing', 'shipped', 'stop', 'mean', 'why', 'practice']);
  assert.deepEqual([timeline.markers, timeline.duration], [timeline.beats.map((beat) => beat.start), timeline.beats.reduce((sum, beat) => sum + beat.duration, 0)], 'a marker at the start of every beat, the first at zero, and no time after the last beat');
  assert.equal(timeline.markers[0], 0);
});

test('captions state the measured results, in the numbers the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['Orbit fine-tunes a model that sorts tickets into 3 classes. Before any step, the fresh model looks at a batch of 6 examples. It gives the right class a chance between 0.323 and 0.337, and each example a loss between 1.089 and 1.129.',
    'A model that knows nothing gives each of 3 classes the same chance, 1 in 3, and its loss is the logarithm of 3: 1.099. A fresh model should start within a tenth of that.', 'As shipped, the loss of the batch was the sum over its 6 examples: 6.659. It was logged, and the run went on.',
    'With the rule, the first loss is compared with 1.099 before any step. 6.659 is 6.06 times that: stop. A ratio near the size of the batch points at a sum where a mean was meant.',
    'As a mean over the batch, the first loss is 1.110, 1.01 times 1.099: go. A plain gradient step is now 6 times smaller than it was.',
    'The check costs one batch and no step. It also finds a last layer that starts too large, and one that has another number of outputs than there are classes. It does not find labels that were mixed up.',
    'Practice variation: when the classes are not equally common and the last layer starts with their shares, the fresh model should start lower. For shares of 0.7, 0.2, and 0.1 that is 0.802, and not 1.099.']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ['3 classes: a model that knows nothing has a loss of 1.099, the logarithm of 3', 'as shipped, the first loss was logged and the run went on\n  first loss 6.659',
    'with the rule, the first loss is compared with 1.099 before any step\n  first loss 6.659 is 6.06 times 1.099: stop\n  the batch has 6 examples: the loss was their sum, and not their mean\n  as a mean the first loss is 1.110: go\nOK']) assert.ok(output.includes(printed), printed);
  assert.equal(practiceOutput, '3 classes with shares of 0.7, 0.2, and 0.1: knowing only these gives a loss of 0.802\nthe fresh model starts at 0.739: go\nagainst the logarithm of 3, 1.099, the same start would be a stop\nOK\n');
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('the table gives the chance and the loss of each example, and a band marks a tenth each way of a model that knows nothing', () => {
  const early = drawn(0.1);
  assert.deepEqual([early.rects.filter((rect) => rect.y < 430), early.written.filter((entry) => entry.y < 60).map((entry) => [entry.text, entry.x, entry.y, entry.color]), early.written.filter((entry) => entry.y > 60 && entry.y < 430)],
    [[], [['3 classes, and the first loss of a fresh model: is it where it should be?', 28, 30, INK], ['the chance that the fresh model gives to the right class of each example, and the loss of that example', 28, 50, DIM]], []]);
  const some = drawn(beatOf('start').start + 1.3);
  assert.deepEqual([scene(beatOf('start').start + 1.3).rows, tableOf(some), [84, 102, 120].map((y) => onLine(some, y))], [3, wantedTable(3), [[['example', 28, DIM]], [['chance', 28, INK]], [['loss', 28, INK]]]], 'the examples come in one after another');
  const start = drawn(endOf('start'));
  assert.deepEqual([scene(endOf('start')).rows, tableOf(start), bandOf(start), axisOf(start), ticksOf(start), boxesOf(start), ROWS.map((row) => [row.chance.toFixed(3), row.loss.toFixed(3)]), columnsOf(trace)],
    [6, wantedTable(6), [], [], [], [], [['0.329', '1.112'], ['0.323', '1.129'], ['0.326', '1.122'], ['0.337', '1.089'], ['0.329', '1.112'], ['0.334', '1.095']], COLUMNS],
    'six examples: every chance is near one in three, and every loss near 1.1');
  const nothing = drawn(endOf('nothing'));
  assert.deepEqual([bandOf(nothing), axisOf(nothing), ticksOf(nothing), onLine(nothing, 238), tableOf(nothing), boxesOf(nothing), meanOf(nothing), [xOf(trace.expected * 0.9), xOf(trace.expected * 1.1), xOf(trace.expected)]],
    [[[249, 22, TRACK], [249, 1, INK], [270, 1, INK]], [[150, 200, 700, DIM]], [0, 1, 2, 3, 4, 5, 6, 7].map((tick) => [String(tick), 150 + tick * 100, DIM, 'center']),
      [['1.099, the logarithm of 3, and a tenth each way: where a fresh model should start', 28, INK]], wantedTable(6), [], [], [249, 271, 260]],
    'the band runs from 0.989 to 1.208 on an axis from 0 to 7, with an edge on each side');
  assert.deepEqual([onLine(drawn(beatOf('nothing').start + 0.2), 238), bandOf(drawn(beatOf('nothing').start + 0.2)), unitOf(trace), placeOf(trace, 1), placeOf(trace, 6.65925), tickStep(100), TABLE, AXIS],
    [[], [], 100, 250, 816, 1, { left: 190, pitch: 100, head: 84, chance: 102, loss: 120, most: 6, more: 770 }, { left: 150, right: 850, shipped: 150, rule: 176, high: 16, line: 200 }]);
  assert.deepEqual([COLUMNS[5] + 5 * 6.3 * 1.1 / 2 < W, COLUMNS[0] - 5 * 6.3 * 1.1 / 2 > 28 + 7 * 6.3 * 1.1, 120 + 4 < 144, 200 + 14 + 4 < 238 - 9, 850 + 6.3 * 1.1 / 2 < W], [true, true, true, true, true], 'the table stands clear of its row names and of the band, and the numbers under the axis clear of the line below');
});

test('as shipped the losses are laid end to end and run far past the band, and their mean ends inside it', () => {
  const part = drawn(beatOf('shipped').start + 1.3);
  assert.deepEqual([scene(beatOf('shipped').start + 1.3).summed, boxesOf(part), onLine(part, 162), results(part).length], [3, BOXES.slice(0, 3), [['as shipped', 28, INK]], 0], 'the losses come one after another, each where the one before ends');
  const shipped = drawn(endOf('shipped'));
  let total = 0;
  const wanted = ROWS.map((row) => { const begin = xOf(total); total += row.loss; return [begin + 1, xOf(total) - begin - 1, RED]; });
  assert.deepEqual([boxesOf(shipped), wanted, onLine(shipped, 140), meanOf(shipped), results(shipped).map((entry) => [entry.text, entry.color]), results(drawn(beatOf('shipped').start + 2.9)).length, xOf(6.65925), COLUMNS.map((x, place) => Math.abs(x - (BOXES[place][0] + BOXES[place][1] / 2)) <= 1)],
    [BOXES, BOXES, [], [], [['as shipped: a first loss of 6.659 was logged, and the run went on', RED]], 0, 816, [true, true, true, true, true, true]],
    'six boxes whose widths are the six losses: together they end at 6.659, and every column of the table stands over the middle of its box');
  const stop = drawn(endOf('stop'));
  assert.deepEqual([onLine(stop, 140), onLine(drawn(beatOf('stop').start + 0.4), 140), meanOf(stop), results(stop).length], [[['6.06 times: stop', 776, RED]], [], [], 1], 'the verdict on the sum stands at the end of its boxes');
  const growing = drawn(beatOf('mean').start + 0.7);
  assert.deepEqual([meanOf(growing), onLine(growing, 188)], [[[151, 27, GREEN]], [['with the rule', 28, INK]]], 'the bar of the mean grows from the left');
  const mean = drawn(endOf('mean'));
  assert.deepEqual([meanOf(mean), onLine(mean, 188), results(mean).map((entry) => [entry.text, entry.color]), results(drawn(beatOf('mean').start + 2.5)).length, bandOf(mean), xOf(1.109875)],
    [[[151, 110, GREEN]], [['with the rule', 28, INK], ['the mean, 1.110: go', 281, GREEN]], [['as shipped: a first loss of 6.659 was logged, and the run went on', RED], ['with the rule: 6.659 is 6.06 times 1.099, stop; as a mean it is 1.110, go', GREEN]], 1,
      [[249, 22, TRACK], [249, 1, INK], [270, 1, INK]], 261]);
  // The order of drawing: the band lies under the boxes and the bar, and its two edges over them.
  const order = (wanted) => mean.rects.findIndex((rect) => wanted(rect)), lastOrder = (wanted) => mean.rects.length - 1 - [...mean.rects].reverse().findIndex((rect) => wanted(rect));
  assert.deepEqual([order((rect) => rect.color === TRACK && rect.h === 56) < order((rect) => rect.color === RED && rect.y === 150), lastOrder((rect) => rect.color === RED && rect.y === 150) < order((rect) => rect.color === INK && rect.h === 56),
    lastOrder((rect) => rect.color === GREEN && rect.y === 176) < order((rect) => rect.color === INK && rect.h === 56)], [true, true, true], 'the edges of the band are drawn after the boxes and the bar, so that they show over them');
  assert.deepEqual([151 + 110 > 249 && 151 + 110 <= 270, 707 + 109 > 271 + 500, 776 + 16 * 6.3 * 1.1 < W, 281 > 271 && 281 + 19 * 6.3 * 1.1 < 776, 140 + 3 < 150 && 140 - 9 > 120 + 3, 166 < 176 && 192 < 200], [true, true, true, true, true, true],
    'the mean ends between the two edges of the band and the sum more than five units past it; the two verdicts have room, and the rows do not touch');
});

test('three lines say what the check costs and finds, and the practice variation has a line and a result', () => {
  const lines = (seconds) => [266, 284, 302].map((y) => onLine(drawn(seconds), y));
  const first = ['the check costs one batch, and no step', 28, INK], second = ['it also finds a last layer that starts too large, or with another number of outputs than classes', 28, DIM],
    third = ['it does not find labels that were mixed up: the fresh model starts at the same loss with them', 28, DIM];
  assert.deepEqual([lines(endOf('mean')), lines(beatOf('why').start + 1.0), lines(beatOf('why').start + 2.2), lines(endOf('why'))], [[[], [], []], [[first], [], []], [[first], [second], []], [[first], [second], [third]]]);
  assert.deepEqual([onLine(drawn(endOf('why')), 364), onLine(drawn(endOf('practice')), 364), results(drawn(endOf('practice'))).map((entry) => [entry.text, entry.color])[2], results(drawn(beatOf('practice').start + 2.2)).length, NOTES, TEXT],
    [[], [['practice: classes that are not equally common, and a last layer that starts with their shares', 28, AMBER]], ['practice: shares of 0.7, 0.2, and 0.1 should start at 0.802, and not at 1.099', AMBER], 2, { top: 266, row: 18 }, { band: 238, call: 364 }]);
});

test('the steps come in order: the table, the band, the sum, its verdict, the mean, the three lines, and the practice variation', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where = `at ${t.toFixed(2)}`;
    assert.ok(Number.isInteger(now.rows) && Number.isInteger(now.summed) && now.rows >= 0 && now.rows <= 6 && now.summed >= 0 && now.summed <= 6, where);
    if (now.band > 0) assert.equal(now.rows, 6, where);
    if (now.summed > 0) assert.equal(now.band, 1, where);
    if (now.shippedLine > 0) assert.equal(now.summed, 6, where);
    if (now.stop > 0) assert.equal(now.shippedLine, 1, where);
    if (now.mean > 0) assert.equal(now.stop, 1, where);
    if (now.ruleLine > 0) assert.equal(now.mean, 1, where);
    if (now.notes[0] > 0) assert.equal(now.ruleLine, 1, where);
    if (now.notes[1] > 0) assert.equal(now.notes[0], 1, where);
    if (now.notes[2] > 0) assert.equal(now.notes[1], 1, where);
    if (now.practice > 0) assert.equal(now.notes[2], 1, where);
    if (now.practiceLine > 0) assert.equal(now.practice, 1, where);
  }
  assert.deepEqual([scene(beatOf('start').start + 0.3).rows, scene(beatOf('start').start + 0.5).rows, scene(beatOf('shipped').start + 0.3).summed, scene(beatOf('shipped').start + 0.5).summed, scene(beatOf('mean').start + 0.3).mean, scene(beatOf('mean').start + 1.0).mean > 0],
    [0, 1, 0, 1, 0, true], 'the first example and the first box are there as soon as their step begins, and not one step later');
  // At every moment the picture agrees with itself: the table has the examples that the scene has reached, the boxes
  // are those of the losses laid so far, the bar of the mean is as long as the scene says, and each line of text
  // stands with its step.
  for (let t = 0; t <= timeline.duration; t += 0.1) {
    const picture = drawn(t);
    const now = scene(t);
    const where = `at ${t.toFixed(1)}`;
    assert.deepEqual([tableOf(picture), boxesOf(picture), meanOf(picture), bandOf(picture), axisOf(picture), ticksOf(picture).length],
      [wantedTable(now.rows), BOXES.slice(0, now.summed), now.mean > 0 ? [[151, Math.max(1, Math.round(now.mean * 111) - 1), GREEN]] : [], now.band > 0 ? [[249, 22, TRACK], [249, 1, INK], [270, 1, INK]] : [], now.band > 0 ? [[150, 200, 700, DIM]] : [], now.band > 0 ? 8 : 0], where);
    assert.deepEqual([[84, 102, 120].map((y) => onLine(picture, y).length), onLine(picture, 238).length, onLine(picture, 162).length, onLine(picture, 140).length, onLine(picture, 188).length, [266, 284, 302].map((y) => onLine(picture, y).length), onLine(picture, 364).length, results(picture).length],
      [now.rows > 0 ? [1, 1, 1] : [0, 0, 0], now.band > 0 ? 1 : 0, now.summed > 0 ? 1 : 0, now.stop > 0 ? 1 : 0, (now.mean > 0 ? 1 : 0) + (now.ruleLine > 0 ? 1 : 0), now.notes.map((value) => (value > 0 ? 1 : 0)), now.practice > 0 ? 1 : 0,
        (now.shippedLine > 0 ? 1 : 0) + (now.ruleLine > 0 ? 1 : 0) + (now.practiceLine > 0 ? 1 : 0)], where);
    assert.ok(picture.written.every((entry) => rightOf(entry) <= W), where);
    assert.ok(picture.written.filter((entry) => entry.align === 'center' || entry.y === 451 || entry.y < 60 || (entry.x === 28 && [84, 102, 120, 162, 188].includes(entry.y))).every((entry) => entry.alpha === 1), `what does not fade in is drawn in full, ${where}`);
  }
});

test('the final scene holds the table, the band, both bars, and the three results, and drawScene runs against a bare 2D context at sampled moments', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  const fields = (now) => [now.rows, now.band, now.summed, now.shippedLine, now.stop, now.mean, now.ruleLine, ...now.notes, now.practice, now.practiceLine];
  assert.deepEqual(fields(end), [6, 1, 6, 1, 1, 1, 1, 1, 1, 1, 1, 1]);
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
  for (const needs of ['fillRect', 'fillText']) assert.ok(calls.has(needs), needs);
  const said = written.map((entry) => entry.text);
  for (const text of ['3 classes, and the first loss of a fresh model: is it where it should be?', 'the chance that the fresh model gives to the right class of each example, and the loss of that example', 'example', 'chance', 'loss', 'as shipped', 'with the rule', '6.06 times: stop',
    'the mean, 1.110: go', '1.099, the logarithm of 3, and a tenth each way: where a fresh model should start', 'the check costs one batch, and no step', 'it also finds a last layer that starts too large, or with another number of outputs than classes',
    'it does not find labels that were mixed up: the fresh model starts at the same loss with them', 'practice: classes that are not equally common, and a last layer that starts with their shares', 'as shipped: a first loss of 6.659 was logged, and the run went on',
    'with the rule: 6.659 is 6.06 times 1.099, stop; as a mean it is 1.110, go', 'practice: shares of 0.7, 0.2, and 0.1 should start at 0.802, and not at 1.099', 'the loss as it shipped: a sum', 'the loss as a mean', 'within a tenth of a model that knows nothing', 'practice']) assert.ok(said.includes(text), text);
  assert.deepEqual(written.filter((entry) => entry.y > 376 && entry.y < 430).map((entry) => [entry.color, entry.x, entry.y]), [[RED, X_NOTE, 386], [GREEN, X_NOTE, 404], [AMBER, X_NOTE, 422]]);
  const last = drawn(timeline.duration);
  assert.deepEqual([tableOf(last), boxesOf(last), meanOf(last), bandOf(last), axisOf(last), ticksOf(last).length, onLine(last, 140), onLine(last, 188)],
    [wantedTable(6), BOXES, [[151, 110, GREEN]], [[249, 22, TRACK], [249, 1, INK], [270, 1, INK]], [[150, 200, 700, DIM]], 8, [['6.06 times: stop', 776, RED]], [['with the rule', 28, INK], ['the mean, 1.110: go', 281, GREEN]]]);
  assert.deepEqual([last.rects.filter((rect) => rect.y > 430).map((rect) => [rect.x, rect.y, rect.w, rect.h, rect.color]), last.written.filter((entry) => entry.y === 451).map((entry) => [entry.text, entry.x, entry.color])],
    [[[29, 442, 16, 10, RED], [270, 442, 16, 10, GREEN], [438, 442, 16, 10, TRACK], [778, 444, 18, 6, AMBER]],
      [['the loss as it shipped: a sum', 52, DIM], ['the loss as a mean', 293, DIM], ['within a tenth of a model that knows nothing', 461, DIM], ['practice', 803, DIM]]], 'the key');
  assert.deepEqual([last.written.filter((entry) => entry.y < 60).map((entry) => [entry.x, entry.y, entry.color]), last.written.every((entry) => entry.alpha === 1), 803 + 8 * 6.3 * 1.1 < W, 461 + 44 * 6.3 * 1.1 < 778, 293 + 18 * 6.3 * 1.1 < 438, 52 + 29 * 6.3 * 1.1 < 270,
    last.rects.filter((rect) => rect.y < 430).length],
    [[[28, 30, INK], [28, 50, DIM]], true, true, true, true, true, 6 + 1 + 3 + 1]);
  const picture = (seconds) => { const out = drawn(seconds); return JSON.stringify([out.written, out.rects]); };
  assert.equal(picture(timeline.duration), picture(timeline.duration + 60), 'the still picture is the frame the animation rests on');
});
