// The lesson animation must replay the real batching: its trace is compared
// with the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, cut, batchesInFileOrder, batchesByLength, widthOf, paddingReport, batchesInBuckets, W, H } from '../scenarios/batch-by-length-to-cut-padding/visuals/lengthBatchModel.js';
import { DROP, PANEL_X, BAR_FROM, PX, BAR_H, TOTALS_Y, CHAR, COLOR, rowY } from '../scenarios/batch-by-length-to-cut-padding/visuals/lengthBatchModel.js';
import { near, motionRecorder, momentsOf } from './helpers/lesson-motion.mjs';

const read = (relative) => JSON.parse(fs.readFileSync(new URL(relative, import.meta.url), 'utf8'));
const data = read('../scenarios/batch-by-length-to-cut-padding/python/fixtures/examples.json');
const expected = read('../scenarios/batch-by-length-to-cut-padding/python/fixtures/expected-trace.json');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const { lengths, size } = data;

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual(batchesInFileOrder(lengths, size), [[0, 1, 2, 3], [4, 5, 6, 7], [8, 9, 10, 11]]);
  assert.deepEqual(batchesByLength(lengths, size), [[2, 7, 10, 0], [5, 6, 3, 9], [8, 1, 11, 4]]);
  assert.deepEqual(paddingReport(batchesInFileOrder(lengths, size), lengths), { positions: 596, real: 340, padding: 256 });
  assert.deepEqual(paddingReport(batchesByLength(lengths, size), lengths), { positions: 384, real: 340, padding: 44 });
  assert.deepEqual(cut([5, 6, 7, 8, 9], 2), [[5, 6], [7, 8], [9]], 'the last batch is shorter');
  assert.deepEqual(cut([], 4), []);
  assert.throws(() => cut([1, 2], 0), /batch size must be at least 1, got 0/);
  assert.throws(() => cut([1, 2], -1), /batch size must be at least 1, got -1/);
  assert.deepEqual(batchesByLength([5, 3, 5, 3, 5], 2), [[1, 3], [0, 2], [4]], 'examples of equal length stay in file order');
  assert.equal(widthOf([2, 4, 7], lengths), 51);
  assert.deepEqual(paddingReport([[4, 2]], lengths), { positions: 102, real: 60, padding: 42 });
  assert.deepEqual(paddingReport(batchesByLength([10, 10, 1], 2), [10, 10, 1]), { positions: 30, real: 21, padding: 9 }, 'with a leftover batch the sort can pad more');
  assert.deepEqual(paddingReport(batchesInFileOrder([10, 10, 1], 2), [10, 10, 1]), { positions: 21, real: 21, padding: 0 });
  const { perBucket, shuffled } = data.practice;
  assert.deepEqual(batchesInBuckets(lengths, size, perBucket, shuffled), [[7, 10, 0, 5], [6, 3, 8, 11], [2, 9, 1, 4]]);
  assert.deepEqual(batchesInBuckets(lengths, size, 3, shuffled), batchesByLength(lengths, size), 'one bucket of everything is the full sort');
  assert.deepEqual(batchesInBuckets(lengths, size, 1, shuffled).map((batch) => [...batch].sort((a, b) => a - b)), cut(shuffled, size).map((batch) => [...batch].sort((a, b) => a - b)));
  assert.deepEqual(data.lengths, [12, 48, 9, 30, 51, 14, 27, 10, 45, 33, 11, 50], 'the input is not changed');
  assert.deepEqual(data.practice.shuffled, [7, 11, 0, 8, 5, 6, 3, 10, 4, 1, 9, 2]);
});

test('the timeline is a reading pace and complete: no beat under three seconds, about half a minute in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['intro', 'shipped', 'shippedTotal', 'sort', 'cut', 'totals', 'practice']);
});

test('captions state the measured results', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['12 training examples in file order, from 9 to 51 tokens',
    'What shipped cut the file into batches of 4 as it came', 'costs padding: 93, 102 and 61 positions',
    'That is 596 positions for 340 real tokens. 256 of them are padding: 43.0% of what the model processes',
    'sort the indexes by length, shortest first: 2, 7, 10, 0, 5, 6, 3, 9, 8, 1, 11, 4', 'The indexes are sorted, not the lengths',
    'Cut that order into batches of 4', 'the padding is 6, 28 and 10 positions',
    '384 positions for the same 340 real tokens. 44 are padding: 11.5%. The model processes 212 fewer positions',
    'sort only inside buckets of 2 batches, so the batches change with the seed. With seed 1 that pads 120 positions, between the 44 of the full sort and the 256 of file order']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('the bars of the file appear one at a time, and then each batch is padded in turn', () => {
  const intro = beatOf('intro');
  let previous = 0;
  for (let t = intro.start; t < intro.start + intro.duration; t += 0.05) {
    const at = scene(t);
    const shown = at.shipped.rows.filter((row) => row.shown).length;
    assert.ok(shown >= previous && shown - previous <= 1, `at ${t}`);
    assert.deepEqual(at.shipped.rows.filter((row) => row.shown).map((row) => row.index), [...Array(shown).keys()], 'in file order');
    assert.ok(at.shipped.batches.every((batch) => batch.alpha === 0) && at.sorted.rows.every((row) => !row.shown), 'nothing is padded or sorted yet');
    previous = shown;
  }
  assert.equal(previous, 12);
  const shipped = beatOf('shipped');
  for (let t = shipped.start; t < shipped.start + shipped.duration; t += 0.05) {
    const alphas = scene(t).shipped.batches.map((batch) => batch.alpha);
    for (let index = 1; index < alphas.length; index += 1) assert.ok(alphas[index - 1] >= alphas[index], `in order at ${t}`);
    assert.equal(scene(t).shipped.totalsAlpha, 0, 'the total waits for its own step');
  }
  const done = scene(shipped.start + shipped.duration - 0.01);
  assert.deepEqual(done.shipped.batches.map((batch) => [batch.size, batch.width, batch.padding, batch.alpha]), [[4, 48, 93, 1], [4, 51, 102, 1], [4, 50, 61, 1]]);
  assert.equal(scene(beatOf('shippedTotal').start + 2).shipped.totalsAlpha, 1);
});

test('the sort sets the bars down shortest first, marking the one it is placing', () => {
  const sort = beatOf('sort');
  let previous = 0;
  const placed = [];
  for (let t = sort.start; t < sort.start + sort.duration; t += 0.05) {
    const at = scene(t);
    const shown = at.sorted.rows.filter((row) => row.shown);
    assert.ok(shown.length >= previous && shown.length - previous <= 1, `at ${t}`);
    assert.deepEqual(shown.map((row) => row.length), [...shown.map((row) => row.length)].sort((a, b) => a - b), 'shortest first');
    const marked = at.sorted.rows.filter((row) => row.placing);
    assert.ok(marked.length <= 1);
    if (marked.length) {
      assert.equal(marked[0].index, shown[shown.length - 1].index, 'the bar being placed is the last one set down');
      assert.deepEqual(at.shipped.rows.filter((row) => row.placing).map((row) => row.index), [marked[0].index], 'and it is marked in the file as well');
      if (placed[placed.length - 1] !== marked[0].index) placed.push(marked[0].index);
    }
    assert.ok(at.sorted.batches.every((batch) => batch.alpha === 0), 'the cut waits for its own step');
    previous = shown.length;
  }
  assert.equal(previous, 12);
  assert.deepEqual(placed, trace.sorted.order, 'every example is placed once, in sorted order');
  assert.ok(scene(sort.start + sort.duration - 0.01).sorted.rows.every((row) => !row.placing), 'nothing is marked once the sort is done');
  const cutBeat = beatOf('cut');
  const done = scene(cutBeat.start + cutBeat.duration - 0.01);
  assert.deepEqual(done.sorted.batches.map((batch) => [batch.size, batch.width, batch.padding, batch.alpha]), [[4, 12, 6, 1], [4, 33, 28, 1], [4, 51, 10, 1]]);
  assert.equal(done.sorted.totalsAlpha, 0);
});

test('each row sits in its batch, and each batch is as wide as its longest row', () => {
  const end = scene(timeline.duration);
  for (const panel of [end.shipped, end.sorted]) {
    assert.deepEqual(panel.rows.map((row) => [row.batch, row.row]), [...Array(12).keys()].map((place) => [Math.floor(place / 4), place % 4]));
    assert.deepEqual(panel.rows.map((row) => row.length), panel.rows.map((row) => lengths[row.index]));
    assert.deepEqual([...panel.rows.map((row) => row.index)].sort((a, b) => a - b), [...Array(12).keys()], 'every example is drawn exactly once');
    panel.batches.forEach((batch, number) => {
      const rows = panel.rows.filter((row) => row.batch === number);
      assert.equal(batch.width, Math.max(...rows.map((row) => row.length)));
      assert.equal(batch.padding, rows.reduce((sum, row) => sum + batch.width - row.length, 0), 'the padding drawn is the padding counted');
    });
    assert.equal(panel.batches.reduce((sum, batch) => sum + batch.padding, 0), panel.paddingTotal);
  }
});

test('the final scene holds both panels, the totals, and the practice line', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.ok([end.shipped, end.sorted].every((panel) => panel.rows.every((row) => row.shown && !row.placing) && panel.batches.every((batch) => batch.alpha === 1) && panel.totalsAlpha === 1));
  assert.deepEqual([end.shipped.positions, end.shipped.paddingTotal, end.shipped.percent], [596, 256, '43.0']);
  assert.deepEqual([end.sorted.positions, end.sorted.paddingTotal, end.sorted.percent, end.sorted.real], [384, 44, '11.5', 340]);
  assert.deepEqual([end.saved, end.practice], [212, 1]);
  assert.deepEqual([end.practiceTrace.perBucket, end.practiceTrace.seed, end.practiceTrace.paddingTotal], [2, 1, 120]);
});

test('every sampled moment is consistent: twelve rows a panel, values in range, and steps that only add', () => {
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const at = scene(t);
    assert.ok(at.caption.length > 20, `caption at ${t}`);
    const values = [];
    for (const panel of [at.shipped, at.sorted]) {
      assert.equal(panel.rows.length, 12);
      values.push(panel.rows.filter((row) => row.shown).length / 12, ...panel.batches.map((batch) => batch.alpha), panel.totalsAlpha);
    }
    values.push(at.practice);
    for (const value of values) assert.ok(value >= 0 && value <= 1);
    if (before) values.forEach((value, index) => assert.ok(value >= before[index], `nothing is taken back at ${t}`));
    if (at.sorted.rows.some((row) => row.shown)) assert.equal(at.shipped.totalsAlpha, 1, `the sort follows the total of what shipped at ${t}`);
    if (at.practice > 0) assert.equal(at.sorted.totalsAlpha, 1, `at ${t}`);
    before = values;
  }
});

test('drawScene runs against a bare 2D context at sampled moments', () => {
  const calls = new Set();
  const ctx = new Proxy({}, {
    get: (target, key) => (key === 'canvas' ? { width: W, height: H } : (...args) => { calls.add(String(key)); return undefined; }),
    set: () => true,
  });
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  drawScene(ctx, scene(timeline.duration));
  for (const needed of ['fillRect', 'fillText', 'strokeRect']) assert.ok(calls.has(needed), needed);
});

// ---------------------------------------------------------------- motion

const drawnAt = (seconds) => { const out = motionRecorder(W, H); drawScene(out.ctx, scene(seconds)); return out; };
const rising = (values, what) => values.forEach((value, step) => step === 0 || assert.ok(value >= values[step - 1] - 1e-9, `${what} only goes one way`));
const distinct = (values) => new Set(values.map((value) => value.toFixed(2))).size;
const visible = (drawn) => drawn.texts.filter((item) => item.alpha > 0);
// Where an example stands in a list of batches: its batch, and its row in that batch.
const placeOf = (batches, index) => { const place = batches.flat().indexOf(index); return { batch: Math.floor(place / size), row: place % size }; };
const boxOf = (number, count) => ({ top: rowY(number, 0, size) - 3, bottom: rowY(number, count - 1, size) + BAR_H + 3 });

test('in the file each bar grows to its length, one after another', () => {
  const widths = lengths.map(() => []);
  const firsts = lengths.map(() => Infinity);
  for (const t of momentsOf(timeline, 'intro', 0.02)) {
    const drawn = drawnAt(t);
    lengths.forEach((length, index) => {
      const { batch, row } = placeOf(trace.shipped.batches, index);
      const bar = drawn.rects.find((item) => item.color === COLOR.tint && item.h === BAR_H && near(item.x, PANEL_X.shipped + BAR_FROM) && near(item.y, rowY(batch, row, size)));
      if (bar) { widths[index].push(bar.w); firsts[index] = Math.min(firsts[index], t); }
    });
  }
  widths.forEach((seen, index) => {
    rising(seen, `bar ${index}`);
    assert.ok(distinct(seen) >= 4 && near(seen[0], 0, 1) && near(seen[seen.length - 1], lengths[index] * PX), `bar ${index} is seen growing from nothing to its length`);
    if (index) assert.ok(firsts[index] > firsts[index - 1], `bar ${index} starts after bar ${index - 1}`);
  });
});

test('each batch is boxed out from its longest example, and then the padding of each row grows out to the width of the batch', () => {
  for (const [kind, key, color] of [['shipped', 'shipped', COLOR.amber], ['cut', 'sorted', COLOR.green]]) {
    const x = PANEL_X[key] + BAR_FROM;
    trace[key].batches.forEach((batch, number) => {
      const width = trace[key].widths[number];
      const longest = batch.findIndex((index) => lengths[index] === width);
      const { top, bottom } = boxOf(number, batch.length);
      const what = `${kind}, batch ${number + 1}`;
      const heights = [];
      const tops = [];
      const fills = batch.map(() => []);
      const labels = [];
      let boxFrom = Infinity;
      let fillFrom = Infinity;
      for (const t of momentsOf(timeline, kind, 0.02)) {
        const drawn = drawnAt(t);
        const box = drawn.strokes.find((item) => item.color === color && near(item.x, x - 2.5) && near(item.w, width * PX + 5));
        if (box) { heights.push(box.h); tops.push(box.y); boxFrom = Math.min(boxFrom, t); }
        batch.forEach((index, row) => {
          if (lengths[index] === width) return;
          const pad = drawn.rects.find((item) => item.color === color && item.h === BAR_H && near(item.x, x + lengths[index] * PX) && near(item.y, rowY(number, row, size)));
          if (!pad) return;
          fills[row].push(pad.w);
          if (pad.w > 1e-6) fillFrom = Math.min(fillFrom, t);
        });
        const said = visible(drawn).find((item) => item.text === `pad ${trace[key].padding[number]}` && item.color === color);
        if (said) labels.push(said.y);
      }
      assert.ok(near(tops[0], rowY(number, longest, size) - 2.5, 1.5) && near(heights[0], BAR_H + 5, 1.5), `${what}: the box starts around the longest example, row ${longest + 1}`);
      rising(heights, `${what}: the box`);
      assert.ok(distinct(heights) >= 5 && near(heights[heights.length - 1], bottom - top - 1) && near(tops[tops.length - 1], top + 0.5), `${what}: the box is seen stretching over the batch`);
      assert.ok(fillFrom > boxFrom, `${what}: the padding grows once the box is there`);
      fills.forEach((seen, row) => {
        if (lengths[batch[row]] === width) return assert.equal(seen.length, 0);
        rising(seen, `${what}, row ${row + 1}: the padding`);
        assert.ok(distinct(seen) >= 4 && near(seen[seen.length - 1], (width - lengths[batch[row]]) * PX), `${what}, row ${row + 1}: the padding is seen growing to the width of the batch`);
      });
      rising(labels, `${what}: the padding stated`);
      assert.ok(distinct(labels) >= 5 && near(labels[labels.length - 1], (top + bottom) / 2 + 4), `${what}: the padding is stated, dropping into place`);
    });
  }
});

test('the padding of each batch travels into the total under its panel, and the total drops in once it is all there', () => {
  for (const [kind, key, color] of [['shippedTotal', 'shipped', COLOR.amber], ['totals', 'sorted', COLOR.green]]) {
    const side = trace[key];
    const toX = PANEL_X[key] + `${side.positions} positions, `.length * CHAR;
    const line = `${side.positions} positions, ${side.paddingTotal} padding (${side.percent}%)`;
    const shares = side.padding.map(() => []);
    const firsts = side.padding.map(() => Infinity);
    const ys = [];
    let lastFlight = -Infinity;
    let firstLine = Infinity;
    for (const t of momentsOf(timeline, kind, 0.02)) {
      const drawn = drawnAt(t);
      side.padding.forEach((value, number) => {
        const { top, bottom } = boxOf(number, side.batches[number].length);
        const fromX = PANEL_X[key] + BAR_FROM + side.widths[number] * PX + 10 + 4 * CHAR;
        const fromY = (top + bottom) / 2 + 4;
        const copy = visible(drawn).find((item) => item.text === String(value) && item.color === color);
        if (!copy) return;
        const share = (copy.x - fromX) / (toX - fromX);
        assert.ok(near(copy.y, fromY + (TOTALS_Y - fromY) * share, 1e-6), `${kind}: the padding ${value} travels in a straight line`);
        shares[number].push(share);
        firsts[number] = Math.min(firsts[number], t);
        lastFlight = Math.max(lastFlight, t);
      });
      const total = visible(drawn).find((item) => item.text === line);
      if (total) { ys.push(total.y); firstLine = Math.min(firstLine, t); }
    }
    shares.forEach((seen, number) => {
      rising(seen, `${kind}: the padding ${side.padding[number]}`);
      assert.ok(distinct(seen) >= 5 && seen[seen.length - 1] > 0.95, `${kind}: the padding ${side.padding[number]} is seen going all the way into the total`);
      if (number) assert.ok(firsts[number] > firsts[number - 1], `${kind}: one batch after another`);
    });
    assert.ok(firstLine > lastFlight, `${kind}: the total comes once all the padding is in`);
    rising(ys, `${kind}: the total`);
    assert.ok(distinct(ys) >= 5 && near(ys[ys.length - 1], TOTALS_Y), `${kind}: the total drops into place`);
  }
  const saved = [];
  for (const t of momentsOf(timeline, 'totals', 0.02)) {
    const item = visible(drawnAt(t)).find((candidate) => candidate.text.startsWith('the same 340 real tokens'));
    if (item) saved.push(item.y);
  }
  rising(saved, 'the line of what is saved');
  assert.ok(distinct(saved) >= 5 && near(saved[saved.length - 1], 392), 'the line of what is saved drops into place');
});

test('in the sort each bar travels from where its example stands in the file to its place in the sorted order, one after another', () => {
  const fromX = PANEL_X.shipped + BAR_FROM;
  const toX = PANEL_X.sorted + BAR_FROM;
  let before = -Infinity;
  trace.sorted.order.forEach((index) => {
    const from = placeOf(trace.shipped.batches, index);
    const to = placeOf(trace.sorted.batches, index);
    const [y0, y1] = [rowY(from.batch, from.row, size), rowY(to.batch, to.row, size)];
    const shares = [];
    let first = Infinity;
    let landed = Infinity;
    for (const t of momentsOf(timeline, 'sort', 0.02)) {
      const drawn = drawnAt(t);
      for (const bar of drawn.rects.filter((item) => item.color === COLOR.tint && item.h === BAR_H && near(item.w, lengths[index] * PX) && item.x > fromX + 1e-6)) {
        const share = (bar.x - fromX) / (toX - fromX);
        assert.ok(near(bar.y, y0 + (y1 - y0) * share, 1e-6), `example ${index} travels in a straight line`);
        if (share >= 1 - 1e-9) { landed = Math.min(landed, t); continue; }
        shares.push(share);
        first = Math.min(first, t);
        assert.ok(drawn.strokes.some((item) => item.color === COLOR.ink && near(item.x, fromX - 0.5) && near(item.y, y0 - 0.5)), `example ${index} is outlined in the file while it travels`);
      }
    }
    rising(shares, `example ${index}`);
    assert.ok(distinct(shares) >= 5 && landed > first && first > before, `example ${index} is seen travelling to its place after the example before it`);
    before = first;
  });
});

test('the practice line drops into place', () => {
  const heights = [];
  for (const t of momentsOf(timeline, 'practice', 0.02)) {
    const item = visible(drawnAt(t)).find((candidate) => candidate.text.startsWith('practice: shuffle'));
    if (item) heights.push(item.y);
  }
  rising(heights, 'the practice line');
  assert.ok(distinct(heights) >= 5 && near(heights[heights.length - 1], 414) && near(heights[0], 414 - DROP, 1), 'the practice line is seen dropping into place');
});

// @@FURTHER@@
// ------------------------------------------------------------------ further inputs
// After each rest the figure replays two further files of lengths, each traced by the Python solution in
// alternate-traces.json: twelve examples in batches of five, where the last batch holds the two left over, then nine
// in batches of three, two of them 31 tokens long, which the sort keeps in file order. Each must replay its stored
// trace; its captions must say what its lengths give; its bars must grow, be boxed and padded, be sorted and summed as
// the lesson's are, in its own rows; and every text must stay on the canvas and apart from the others.
import { EM, ROWS_TO, ROOM, tiesOf } from '../scenarios/batch-by-length-to-cut-padding/visuals/lengthBatchModel.js';

const alternateTraces = read('../scenarios/batch-by-length-to-cut-padding/python/fixtures/alternate-traces.json');
// A further input the model refuses fails the further tests one by one and leaves the lesson's own to run.
const runOf = (input, label, stored) => {
  try {
    const own = buildTrace(input);
    return { label, data: input, stored, trace: own, timeline: buildTimeline(own) };
  } catch (error) {
    return { label, data: input, stored, error, trace: null, timeline: { beats: [], markers: [], duration: 0 } };
  }
};
const alternates = read('../scenarios/batch-by-length-to-cut-padding/python/fixtures/alternate-inputs.json')
  .map((input, index) => runOf(input, `input ${index + 2}`, alternateTraces[index]));
const lessonRun = { label: 'the lesson', data, stored: expected, trace, timeline };
const sceneFor = (run, seconds) => sceneAt(run.timeline, run.trace, run.data, seconds);
const drawnFor = (run, seconds) => { const out = motionRecorder(W, H); drawScene(out.ctx, sceneFor(run, seconds)); return out; };
const beatIn = (run, kind) => run.timeline.beats.find((beat) => beat.kind === kind);
// The layout, written out here rather than taken from the model, so that a change to the model's numbers cannot move
// what these tests expect along with it.
const LAYOUT = { rowY: (batch, row, count) => 92 + (batch * count + row) * 20 + batch * 12, px: 5.8, barFrom: 26, barH: 13, panel: { shipped: 28, sorted: 468 }, bg: '#0d1119' };
const tenth = (value) => Math.round(value * 10) / 10;

// The captions a file of lengths gives, written again from the trace of the Python solution alone, without the
// model's trace, timeline or scene.
const inWords = (values) => (values.length === 1 ? `${values[0]}` : `${values.slice(0, -1).join(', ')} and ${values[values.length - 1]}`);
const captionsFrom = (stored) => {
  const { lengths: tokens, size: per, shipped, sorted: ordered, practice } = stored;
  const over = (side) => (side.batches[side.batches.length - 1].length < per ? `, and the last batch holds the ${side.batches[side.batches.length - 1].length} left over` : '');
  const pairs = tokens.flatMap((length, index) => (tokens.indexOf(length) < index ? [[tokens.indexOf(length), index]] : []));
  const pair = pairs.length ? ` Examples ${pairs[0][0]} and ${pairs[0][1]} are both ${tokens[pairs[0][0]]} tokens long, so they keep their order from the file.` : '';
  return [
    `${tokens.length} training examples in file order, from ${Math.min(...tokens)} to ${Math.max(...tokens)} tokens. Each bar is one example: its index is on the left, and its length is its number of tokens.`,
    `What shipped cut the file into batches of ${per} as it came${over(shipped)}. A batch is padded to its longest example, so a short example beside a long one costs padding: ${inWords(shipped.padding)} positions.`,
    `That is ${shipped.positions} positions for ${shipped.real} real tokens. ${shipped.paddingTotal} of them are padding: ${shipped.percent}% of what the model processes.`,
    `Now sort the indexes by length, shortest first: ${ordered.order.join(', ')}.${pair} The indexes are sorted, not the lengths, so every bar still says which example it is.`,
    `Cut that order into batches of ${per}${over(ordered)}. Examples of similar length now share a batch, and the padding is ${inWords(ordered.padding)} positions.`,
    `${ordered.positions} positions for the same ${ordered.real} real tokens. ${ordered.paddingTotal} are padding: ${ordered.percent}%. The model processes ${stored.saved} fewer positions for the same examples.`,
    `Practice variation: shuffle first, then sort only inside buckets of ${practice.perBucket} batches, so the batches change with the seed. With seed ${practice.seed} that pads ${practice.paddingTotal} positions, between the ${ordered.paddingTotal} of the full sort and the ${shipped.paddingTotal} of file order.`,
  ];
};
// The lesson's own captions as published before the further inputs.
const PUBLISHED = [
  '12 training examples in file order, from 9 to 51 tokens. Each bar is one example: its index is on the left, and its length is its number of tokens.',
  'What shipped cut the file into batches of 4 as it came. A batch is padded to its longest example, so a short example beside a long one costs padding: 93, 102 and 61 positions.',
  'That is 596 positions for 340 real tokens. 256 of them are padding: 43.0% of what the model processes.',
  'Now sort the indexes by length, shortest first: 2, 7, 10, 0, 5, 6, 3, 9, 8, 1, 11, 4. The indexes are sorted, not the lengths, so every bar still says which example it is.',
  'Cut that order into batches of 4. Examples of similar length now share a batch, and the padding is 6, 28 and 10 positions.',
  '384 positions for the same 340 real tokens. 44 are padding: 11.5%. The model processes 212 fewer positions for the same examples.',
  'Practice variation: shuffle first, then sort only inside buckets of 2 batches, so the batches change with the seed. With seed 1 that pads 120 positions, between the 44 of the full sort and the 256 of file order.',
];
// Every text of a finished picture below the panel heads and above the key, in the order it is drawn, as
// [text, x, y, color], written again from the trace of the Python solution: in each panel the padding of each batch,
// then each row's index and its count of tokens; then the totals and the practice line.
const restingFrom = (stored) => {
  const out = [];
  for (const [key, color] of [['shipped', COLOR.amber], ['sorted', COLOR.green]]) {
    const side = stored[key];
    const barX = LAYOUT.panel[key] + LAYOUT.barFrom;
    side.batches.forEach((batch, number) => {
      const top = LAYOUT.rowY(number, 0, stored.size) - 3;
      const bottom = LAYOUT.rowY(number, batch.length - 1, stored.size) + LAYOUT.barH + 3;
      out.push([`pad ${side.padding[number]}`, tenth(barX + side.widths[number] * LAYOUT.px + 10), (top + bottom) / 2 + 4, color]);
    });
    side.batches.forEach((batch, number) => batch.forEach((index, row) => {
      const y = LAYOUT.rowY(number, row, stored.size);
      out.push([String(index), LAYOUT.panel[key] + 18, y + 11, COLOR.dim], [String(stored.lengths[index]), barX + 5, y + 10.5, LAYOUT.bg]);
    }));
  }
  const { shipped, sorted: ordered, practice } = stored;
  out.push([`${shipped.positions} positions, ${shipped.paddingTotal} padding (${shipped.percent}%)`, 28, 374, COLOR.amber],
    [`${ordered.positions} positions, ${ordered.paddingTotal} padding (${ordered.percent}%)`, 468, 374, COLOR.green],
    [`the same ${ordered.real} real tokens, ${stored.saved} fewer positions`, 468, 392, COLOR.green],
    [`practice: shuffle, then sort inside buckets of ${practice.perBucket} batches: ${practice.paddingTotal} padding with seed ${practice.seed}`, 28, 414, COLOR.amber]);
  return out;
};
const restingTexts = (run) => drawnFor(run, run.timeline.duration).texts.filter((item) => item.y > 80 && item.y < 420)
  .map((item) => { assert.equal(item.alpha, 1, `${run.label}: ${item.text} rests at full strength`); return [item.text, tenth(item.x), item.y, item.color]; });
// Where each panel states the padding of each batch, as [text, x, y]: written out, for every input.
const PAD_LABELS = [
  [['pad 93', 342.4, 132.5], ['pad 102', 359.8, 224.5], ['pad 61', 354, 316.5], ['pad 6', 573.6, 132.5], ['pad 28', 695.4, 224.5], ['pad 10', 799.8, 316.5]],
  [['pad 84', 301.8, 142.5], ['pad 109', 371.4, 254.5], ['pad 8', 255.4, 336.5], ['pad 38', 631.6, 142.5], ['pad 41', 741.8, 254.5], ['pad 7', 811.4, 336.5]],
  [['pad 62', 319.2, 122.5], ['pad 56', 354, 194.5], ['pad 25', 296, 266.5], ['pad 18', 614.2, 122.5], ['pad 7', 683.8, 194.5], ['pad 16', 794, 266.5]],
];

test('the further inputs replay what the Python solution does, and their captions say what each file gives', () => {
  assert.equal(alternates.length, 2);
  for (const run of alternates) {
    assert.equal(run.error, undefined, `${run.label}: ${run.error && run.error.message}`);
    assert.deepEqual(run.trace, run.stored, run.label);
    assert.deepEqual(run.timeline.beats.map((beat) => beat.caption), captionsFrom(run.stored), `${run.label}: Python's trace alone gives the captions`);
  }
  assert.deepEqual(alternates.map((run) => run.timeline.beats.map((beat) => beat.caption)), [[
    '12 training examples in file order, from 8 to 53 tokens. Each bar is one example: its index is on the left, and its length is its number of tokens.',
    'What shipped cut the file into batches of 5 as it came, and the last batch holds the 2 left over. A batch is padded to its longest example, so a short example beside a long one costs padding: 84, 109 and 8 positions.',
    'That is 536 positions for 335 real tokens. 201 of them are padding: 37.5% of what the model processes.',
    'Now sort the indexes by length, shortest first: 2, 6, 0, 9, 4, 11, 7, 10, 3, 1, 8, 5. The indexes are sorted, not the lengths, so every bar still says which example it is.',
    'Cut that order into batches of 5, and the last batch holds the 2 left over. Examples of similar length now share a batch, and the padding is 38, 41 and 7 positions.',
    '421 positions for the same 335 real tokens. 86 are padding: 20.4%. The model processes 115 fewer positions for the same examples.',
    'Practice variation: shuffle first, then sort only inside buckets of 2 batches, so the batches change with the seed. With seed 3 that pads 127 positions, between the 86 of the full sort and the 201 of file order.',
  ], [
    '9 training examples in file order, from 7 to 50 tokens. Each bar is one example: its index is on the left, and its length is its number of tokens.',
    'What shipped cut the file into batches of 3 as it came. A batch is padded to its longest example, so a short example beside a long one costs padding: 62, 56 and 25 positions.',
    'That is 402 positions for 259 real tokens. 143 of them are padding: 35.6% of what the model processes.',
    'Now sort the indexes by length, shortest first: 2, 5, 0, 7, 3, 6, 8, 1, 4. Examples 3 and 6 are both 31 tokens long, so they keep their order from the file. The indexes are sorted, not the lengths, so every bar still says which example it is.',
    'Cut that order into batches of 3. Examples of similar length now share a batch, and the padding is 18, 7 and 16 positions.',
    '300 positions for the same 259 real tokens. 41 are padding: 13.7%. The model processes 102 fewer positions for the same examples.',
    'Practice variation: shuffle first, then sort only inside buckets of 2 batches, so the batches change with the seed. With seed 8 that pads 83 positions, between the 41 of the full sort and the 143 of file order.',
  ]]);
  // The practice of each replays the order Python's seeded shuffle gives, which the Python suite pins.
  assert.deepEqual(alternates.map((run) => run.data.practice.shuffled), [[1, 7, 10, 0, 6, 11, 4, 5, 2, 8, 9, 3], [4, 2, 6, 0, 7, 1, 8, 5, 3]]);
});

test("the further inputs leave the lesson's own captions and finished picture as it published them", () => {
  assert.deepEqual(timeline.beats.map((beat) => beat.caption), PUBLISHED);
  assert.deepEqual(captionsFrom(expected), PUBLISHED, "and Python's trace alone gives them");
  for (const run of [lessonRun, ...alternates]) assert.deepEqual(restingTexts(run), restingFrom(run.stored), `${run.label}: the finished picture is Python's trace`);
  assert.deepEqual([lessonRun, ...alternates].map((run) => restingTexts(run).filter((item) => item[0].startsWith('pad ')).map(([text, x, y]) => [text, x, y])), PAD_LABELS);
});

test("the further inputs differ from the lesson's own wherever a caption or a picture could slide back to it", () => {
  const longestRows = (side, tokens) => side.batches.map((batch, number) => batch.findIndex((index) => tokens[index] === side.widths[number]));
  const featuresOf = (run) => [run.trace.lengths.length, run.trace.size, run.trace.shipped.batches.map((batch) => batch.length), tiesOf(run.trace.lengths),
    run.trace.practice.seed, longestRows(run.trace.shipped, run.trace.lengths), longestRows(run.trace.sorted, run.trace.lengths), run.trace.saved];
  const [own, ...others] = [lessonRun, ...alternates].map(featuresOf);
  assert.deepEqual(own, [12, 4, [4, 4, 4], [], 1, [1, 0, 3], [3, 3, 3], 212]);
  assert.deepEqual(others, [
    [12, 5, [5, 5, 2], [], 3, [1, 0, 0], [4, 4, 1], 115],
    [9, 3, [3, 3, 3], [[3, 6]], 8, [1, 1, 2], [2, 1, 2], 102],
  ]);
  // How many examples, the batch size, the batches, the pair of the same length, the seed, the row each box starts
  // around in either panel, and the positions saved: each differs from the lesson's in at least one further input, so
  // a caption or a box that slid back to the lesson's own would show. Input 2 leaves two examples over for a shorter
  // last batch; input 3 has a pair of the same length, and its middle sorted box starts around the first of the pair,
  // in its second row, where every sorted box of the lesson's starts in its last.
  own.forEach((value, index) => assert.ok(others.some((features) => JSON.stringify(features[index]) !== JSON.stringify(value)), `feature ${index}`));
});

const refusal = (input) => { try { buildTrace(input); return null; } catch (error) { return error.message; } };
const because = (why) => `these lengths cannot be drawn truthfully: ${why}`;
const throws = (input, why, what) => assert.equal(refusal(input), because(why), what);
const fits = (input, what) => assert.equal(refusal(input), null, what);
// A copy of an input with some of its values changed. An order given is the one random.Random(seed).shuffle gives
// for that seed and count, as the Python suite's copy of these cases checks.
const edit = (input, { at = {}, lengths: tokens, size: per, perBucket, seed, order } = {}) => {
  const out = structuredClone(input);
  if (tokens) out.lengths = [...tokens];
  for (const [index, value] of Object.entries(at)) out.lengths[Number(index)] = value;
  if (per !== undefined) out.size = per;
  if (perBucket !== undefined) out.practice.perBucket = perBucket;
  if (seed !== undefined) out.practice.seed = seed;
  if (order) out.practice.shuffled = [...order];
  return out;
};
const [second, third] = alternates.map((run) => run.data);
const S8 = third.practice.shuffled;
// Twelve examples with a pair at indexes 10 and 11 and the longest seed a safe whole number can have: the longest
// captions the limits allow.
const LONGEST = edit(data, { at: { 10: 50, 11: 50 }, seed: -(2 ** 53 - 1), order: [7, 4, 11, 10, 5, 6, 0, 2, 9, 3, 8, 1] });
const EDGES = [
  ['a length of 3', edit(third, { at: { 2: 3 } })],
  ['the widest that fits in file order, 457.6 px', edit(second, { at: { 5: 60 } })],
  ['the widest that fits sorted, 891.1 px', edit(third, { at: { 4: 60 } })],
  ['the largest seed both languages write alike', edit(third, { seed: 2 ** 53 - 1, order: [4, 2, 7, 0, 5, 8, 6, 3, 1] })],
  ['a practice one under file order', edit(second, { lengths: [25, 11, 14, 17, 22, 53, 46, 33, 36, 41, 8, 29], seed: 95, order: [3, 5, 9, 4, 6, 1, 0, 7, 2, 10, 11, 8] })],
  ['a practice one over the full sort', edit(second, { lengths: [28, 6, 41, 44, 13, 46, 22, 18, 9, 25, 54, 22], seed: 92, order: [1, 2, 7, 3, 0, 5, 11, 4, 10, 9, 8, 6] })],
  ['a sort that saves 4 positions', edit(second, { lengths: [45, 47, 49, 40, 22, 25, 14, 15, 43, 42], size: 4, seed: 58, order: [2, 4, 7, 0, 1, 6, 5, 8, 3, 9] })],
  ['the longest captions', LONGEST],
];

test('the further inputs: refuse() turns away lengths the captions cannot state truthfully or the canvas has no room for, each limit at its edge', () => {
  for (const run of [lessonRun, ...alternates]) fits(run.data, run.label);
  for (const [label, input] of EDGES) fits(input, label);
  // Whole lengths of at least 3 tokens, and a whole batch size.
  throws(edit(third, { at: { 2: 2 } }), 'example 2 has 2 tokens: the figure draws whole tokens, at least 3, so that the count fits inside its bar');
  throws(edit(second, { at: { 0: 14.5 } }), 'example 0 has 14.5 tokens: the figure draws whole tokens, at least 3, so that the count fits inside its bar');
  throws(edit(third, { size: 2.5 }), 'the batch size 2.5 is not a whole number');
  // Three batches each way.
  throws(edit(second, { size: 3 }), 'these lengths make 4 batches of 3: the figure draws three each way, as many as its steps have time to pad');
  throws(edit(second, { size: 6 }), 'these lengths make 2 batches of 6: the figure draws three each way, so that the practice has a second bucket');
  throws(edit(third, { size: 9 }), 'these lengths make 1 batch of 9: the figure draws three each way, so that the practice has a second bucket');
  // Buckets of two whole batches or more, a seed both languages write alike, and an order of every example once.
  throws(edit(third, { perBucket: 1 }), 'the practice sorts inside buckets of 1 batch: a bucket must hold two whole batches or more, or the practice only shuffles');
  throws(edit(third, { perBucket: 2.5 }), 'the practice sorts inside buckets of 2.5 batches: a bucket must hold two whole batches or more, or the practice only shuffles');
  assert.throws(() => buildTrace(edit(third, { perBucket: 0 })), /^RangeError: batch size must be at least 1, got 0$/, 'cut refuses buckets of nothing, as solution.py does');
  throws(edit(third, { seed: 1.5 }), 'the seed 1.5 is not a whole number that Python and JavaScript write alike');
  throws(edit(third, { seed: 2 ** 53 }), 'the seed 9007199254740992 is not a whole number that Python and JavaScript write alike');
  throws(edit(third, { order: [S8[0], S8[0], ...S8.slice(2)] }), 'the shuffled order is not an order of the 9 examples, each once');
  throws(edit(third, { order: S8.filter((index) => index !== 8) }), 'the shuffled order is not an order of the 9 examples, each once', 'the last example missing: every index left is in its place once sorted');
  // Padding in every batch, either way.
  throws(edit(third, { size: 4 }), 'batch 3 in file order needs no padding: the figure shows each batch being padded');
  throws(edit(third, { at: { 7: 31 } }), 'batch 2 sorted by length needs no padding: the figure shows each batch being padded');
  // A sort that saves positions, and a practice between the full sort and file order.
  throws(edit(third, { lengths: [...third.lengths].sort((a, b) => a - b) }), 'sorted by length the model processes 300 positions, and in file order 300: the captions say it processes fewer');
  throws(edit(second, { lengths: [9, 13, 15, 29, 44, 53, 54, 56, 44, 33], size: 4, seed: 0, order: [7, 8, 1, 5, 3, 4, 2, 0, 9, 6] }), 'sorted by length the model processes 440 positions, and in file order 428: the captions say it processes fewer');
  throws(edit(second, { lengths: [6, 26, 34, 37, 45, 45, 47, 55, 22, 9, 8], size: 4, seed: 55, order: [9, 7, 5, 8, 10, 0, 6, 4, 2, 3, 1] }), 'with seed 55 the practice pads 85, the full sort 99 and file order 100: the captions say between them', 'a sort that saves 1 position, and a practice that pads less than it');
  throws(edit(third, { perBucket: 3 }), 'with seed 8 the practice pads 41, the full sort 41 and file order 143: the captions say between them', 'one bucket of all three batches is the full sort');
  throws(edit(second, { seed: 34, order: [10, 4, 1, 6, 2, 7, 11, 3, 0, 9, 5, 8] }), 'with seed 34 the practice pads 86, the full sort 86 and file order 201: the captions say between them');
  throws(edit(second, { lengths: [8, 11, 14, 17, 22, 41, 29, 36, 46, 25, 53, 33], seed: 38, order: [7, 4, 0, 9, 3, 5, 2, 8, 1, 11, 6, 10] }), 'with seed 38 the practice pads 111, the full sort 86 and file order 111: the captions say between them');
  throws(edit(third, { lengths: [13, 24, 19, 7, 31, 31, 40, 44, 50], seed: 5, order: [2, 3, 1, 0, 8, 7, 6, 5, 4] }), 'with seed 5 the practice pads 68, the full sort 41 and file order 56: the captions say between them');
  // One pair of the same length at most.
  throws(edit(third, { at: { 0: 13 } }), '4 examples share their length with another: the captions name one pair of the same length, and no more');
  throws(edit(second, { at: { 6: 22, 9: 22 } }), '3 examples share their length with another: the captions name one pair of the same length, and no more');
  // No percent halfway between two tenths, on any side.
  throws(edit(third, { lengths: [9, 34, 23, 16, 53, 34, 24, 30, 41], seed: 96, order: [2, 6, 4, 0, 1, 3, 7, 8, 5] }), 'in file order 120 of 384 positions are padding, exactly 31.25%: halfway between two tenths, which JavaScript and Python round apart');
  throws(edit(third, { at: { 8: 15 } }), 'sorted by length 54 of 288 positions are padding, exactly 18.75%: halfway between two tenths, which JavaScript and Python round apart');
  throws(edit(third, { lengths: [32, 39, 7, 44, 30, 49, 45, 19, 47], seed: 29, order: [3, 7, 0, 6, 5, 4, 2, 1, 8] }), 'in the practice 72 of 384 positions are padding, exactly 18.75%: halfway between two tenths, which JavaScript and Python round apart');
  // Room for the rows, and for each label of padding.
  throws(edit(second, { lengths: [...second.lengths, 30], order: [12, 11, 1, 6, 0, 4, 10, 7, 5, 2, 8, 9, 3] }), `the rows reach 372 px: the totals under the panels need them to end by ${ROWS_TO}`);
  throws(edit(second, { at: { 5: 61 } }), `the padding of batch 2 in file order is stated out to 463.4 px: the labels end by ${ROOM.shipped}, clear of the sorted panel at 468`);
  throws(edit(third, { at: { 4: 61 } }), `the padding of batch 3 sorted by length is stated out to 896.9 px: the labels end by ${ROOM.sorted}, clear of the edge at 900`);
  assert.deepEqual([ROWS_TO, ROOM.shipped, ROOM.sorted, EM], [352, 460, 892, 0.62]);
});

// Text boxes as drawn, measured at 0.62 em a character, and the tests that find texts touching or off the canvas.
const textBoxes = (drawn) => drawn.texts.filter((item) => item.alpha >= 0.6).map((item) => {
  const px = Number(/([\d.]+)px/.exec(item.font)[1]);
  const width = item.text.length * 0.62 * px;
  const left = item.align === 'center' ? item.x - width / 2 : item.align === 'right' ? item.x - width : item.x;
  return { text: item.text, left, right: left + width, top: item.y - 0.78 * px, bottom: item.y + 0.22 * px };
});
const touching = (drawn) => {
  const all = textBoxes(drawn);
  return all.flatMap((one, index) => all.slice(index + 1)
    .filter((other) => Math.min(one.right, other.right) > Math.max(one.left, other.left) + 1e-9 && Math.min(one.bottom, other.bottom) > Math.max(one.top, other.top) + 1e-9)
    .map((other) => `${one.text} / ${other.text}`));
};
const offCanvas = (drawn) => textBoxes(drawn).filter((item) => item.left < -1e-9 || item.right > W + 1e-9 || item.top < 0 || item.bottom > H).map((item) => item.text);
const restingMoments = (run) => [...run.timeline.beats.map((beat) => beat.start + beat.duration - 0.01), run.timeline.duration];

test("each further input: its timeline is the lesson's, every caption the limits allow reads at sixty characters a second or less, and every text stays on the canvas and apart from the others", () => {
  for (const run of alternates) {
    assert.deepEqual(run.timeline.beats.map((beat) => [beat.kind, beat.start, beat.duration]), timeline.beats.map((beat) => [beat.kind, beat.start, beat.duration]), run.label);
    assert.deepEqual(run.timeline.markers, timeline.markers, run.label);
    assert.equal(run.timeline.duration, timeline.duration, run.label);
  }
  const edges = EDGES.map(([label, input]) => runOf(input, label));
  let fastest = ['', '', 0];
  for (const run of [lessonRun, ...alternates, ...edges]) {
    assert.equal(run.error, undefined, `${run.label}: ${run.error && run.error.message}`);
    for (const beat of run.timeline.beats) {
      const pace = beat.caption.length / beat.duration;
      assert.ok(pace <= 60, `${run.label}, ${beat.kind}: ${pace.toFixed(1)} characters a second`);
      if (pace > fastest[2]) fastest = [run.label, beat.kind, pace];
    }
    for (const t of restingMoments(run)) {
      const drawn = drawnFor(run, t);
      assert.deepEqual(offCanvas(drawn), [], `${run.label} at ${t.toFixed(2)}`);
      assert.deepEqual(touching(drawn), [], `${run.label} at ${t.toFixed(2)}`);
    }
  }
  // The sort of twelve examples with a pair at indexes 10 and 11 is the longest caption a step can have under the
  // limits, 255 characters in five seconds; the seed of sixteen digits and a sign leaves the practice at 226.
  assert.deepEqual([fastest[0], fastest[1], Math.round(fastest[2])], ['the longest captions', 'sort', 51]);
  assert.deepEqual(buildTimeline(buildTrace(LONGEST)).beats.map((beat) => beat.caption.length), [147, 175, 102, 255, 122, 129, 226]);
});

test('each further input: every sampled moment is consistent, the rows of the file appear one at a time, and the sort sets them down shortest first, a pair of the same length in file order', () => {
  for (const run of alternates) {
    const count = run.trace.lengths.length;
    let before = null;
    let shownBefore = 0;
    let sortedBefore = 0;
    const placed = [];
    for (let t = 0; t <= run.timeline.duration; t += 0.05) {
      const at = sceneFor(run, t);
      const values = [];
      for (const panel of [at.shipped, at.sorted]) {
        assert.equal(panel.rows.length, count, `${run.label}: a row for every example`);
        values.push(panel.rows.filter((row) => row.shown).length / count, ...panel.batches.map((batch) => batch.alpha), panel.totalsAlpha);
      }
      values.push(at.practice);
      for (const value of values) assert.ok(value >= 0 && value <= 1, `${run.label} at ${t.toFixed(2)}`);
      if (before) values.forEach((value, index) => assert.ok(value >= before[index], `${run.label}: nothing is taken back at ${t.toFixed(2)}`));
      before = values;
      const shown = at.shipped.rows.filter((row) => row.shown);
      assert.ok(shown.length - shownBefore <= 1, `${run.label}: one row of the file at a time`);
      assert.deepEqual(shown.map((row) => row.index), [...Array(shown.length).keys()], `${run.label}: in file order`);
      shownBefore = shown.length;
      const sortedShown = at.sorted.rows.filter((row) => row.shown);
      assert.ok(sortedShown.length - sortedBefore <= 1, `${run.label}: one sorted row at a time`);
      assert.deepEqual(sortedShown.map((row) => row.length), [...sortedShown.map((row) => row.length)].sort((a, b) => a - b), `${run.label}: shortest first`);
      sortedBefore = sortedShown.length;
      const marked = at.sorted.rows.filter((row) => row.placing);
      assert.ok(marked.length <= 1);
      if (marked.length) {
        assert.deepEqual(at.shipped.rows.filter((row) => row.placing).map((row) => row.index), [marked[0].index], `${run.label}: the example being placed is marked in the file as well`);
        if (placed[placed.length - 1] !== marked[0].index) placed.push(marked[0].index);
      }
      if (sortedShown.length) assert.equal(at.shipped.totalsAlpha, 1, `${run.label}: the sort follows the total of what shipped`);
    }
    assert.deepEqual(placed, run.stored.sorted.order, `${run.label}: every example is placed once, in sorted order`);
  }
  // Examples 3 and 6 of input 3 are both 31 tokens long: 3 is placed first, as it stands first in the file.
  const order = alternates[1].stored.sorted.order;
  assert.ok(order.indexOf(3) === order.indexOf(6) - 1);
});

test('each further input: in the file each bar grows to its length, one after another', () => {
  for (const run of alternates) {
    const tokens = run.trace.lengths;
    const per = run.trace.size;
    const widths = tokens.map(() => []);
    const firsts = tokens.map(() => Infinity);
    for (const t of momentsOf(run.timeline, 'intro', 0.02)) {
      const drawn = drawnFor(run, t);
      tokens.forEach((length, index) => {
        const y = LAYOUT.rowY(Math.floor(index / per), index % per, per);
        const bar = drawn.rects.find((item) => item.color === COLOR.tint && item.h === LAYOUT.barH && near(item.x, LAYOUT.panel.shipped + LAYOUT.barFrom) && near(item.y, y));
        if (bar) { widths[index].push(bar.w); firsts[index] = Math.min(firsts[index], t); }
      });
    }
    widths.forEach((seen, index) => {
      rising(seen, `${run.label}, bar ${index}`);
      assert.ok(distinct(seen) >= 4 && near(seen[0], 0, 1) && near(seen[seen.length - 1], tokens[index] * LAYOUT.px), `${run.label}: bar ${index} is seen growing from nothing to its length`);
      if (index) assert.ok(firsts[index] > firsts[index - 1] + 0.2, `${run.label}: bar ${index} starts well after bar ${index - 1}`);
    });
  }
});

test('each further input: each batch is boxed out from its longest example, the first of them where two tie, and then the padding of each row grows out to the width of the batch', () => {
  for (const run of alternates) {
    const tokens = run.trace.lengths;
    const per = run.trace.size;
    for (const [kind, key, color] of [['shipped', 'shipped', COLOR.amber], ['cut', 'sorted', COLOR.green]]) {
      const x = LAYOUT.panel[key] + LAYOUT.barFrom;
      const side = run.stored[key];
      const boxed = [];
      side.batches.forEach((batch, number) => {
        const width = side.widths[number];
        const longest = batch.findIndex((index) => tokens[index] === width);
        const top = LAYOUT.rowY(number, 0, per) - 3;
        const bottom = LAYOUT.rowY(number, batch.length - 1, per) + LAYOUT.barH + 3;
        const what = `${run.label}, ${kind}, batch ${number + 1}`;
        const heights = [];
        const tops = [];
        const fills = batch.map(() => []);
        const labels = [];
        let boxFrom = Infinity;
        let fillFrom = Infinity;
        for (const t of momentsOf(run.timeline, kind, 0.02)) {
          const drawn = drawnFor(run, t);
          const box = drawn.strokes.find((item) => item.color === color && near(item.x, x - 2.5) && near(item.w, width * LAYOUT.px + 5) && item.y >= top - 1e-6 && item.y + item.h <= bottom + 1e-6);
          if (box) { heights.push(box.h); tops.push(box.y); boxFrom = Math.min(boxFrom, t); }
          batch.forEach((index, row) => {
            if (tokens[index] === width) return;
            const pad = drawn.rects.find((item) => item.color === color && item.h === LAYOUT.barH && near(item.x, x + tokens[index] * LAYOUT.px) && near(item.y, LAYOUT.rowY(number, row, per)));
            if (!pad) return;
            fills[row].push(pad.w);
            if (pad.w > 1e-6) fillFrom = Math.min(fillFrom, t);
          });
          const stated = visible(drawn).find((item) => item.text === `pad ${side.padding[number]}` && item.color === color);
          if (stated) labels.push(stated.y);
        }
        assert.ok(near(tops[0], LAYOUT.rowY(number, longest, per) - 2.5, 1.5) && near(heights[0], LAYOUT.barH + 5, 1.5), `${what}: the box starts around the longest example, row ${longest + 1}`);
        rising(heights, `${what}: the box`);
        assert.ok(distinct(heights) >= 5 && near(heights[heights.length - 1], bottom - top - 1) && near(tops[tops.length - 1], top + 0.5), `${what}: the box is seen stretching over the batch`);
        assert.ok(fillFrom > boxFrom, `${what}: the padding grows once the box is there`);
        fills.forEach((seen, row) => {
          if (tokens[batch[row]] === width) return assert.equal(seen.length, 0);
          rising(seen, `${what}, row ${row + 1}: the padding`);
          assert.ok(distinct(seen) >= 4 && near(seen[seen.length - 1], (width - tokens[batch[row]]) * LAYOUT.px), `${what}, row ${row + 1}: the padding is seen growing to the width of the batch`);
        });
        rising(labels, `${what}: the padding stated`);
        assert.ok(distinct(labels) >= 5 && near(labels[labels.length - 1], (top + bottom) / 2 + 4), `${what}: the padding is stated, dropping into place`);
        boxed.push(boxFrom);
      });
      boxed.forEach((start, number) => number && assert.ok(start > boxed[number - 1] + 0.8, `${run.label}, ${kind}: batch ${number + 1} is boxed well after batch ${number}`));
    }
  }
});

test('each further input: the padding of each batch travels into the total under its panel, and the total drops in once it is all there', () => {
  for (const run of alternates) {
    for (const [kind, key, color] of [['shippedTotal', 'shipped', COLOR.amber], ['totals', 'sorted', COLOR.green]]) {
      const side = run.stored[key];
      assert.equal(new Set(side.padding).size, side.padding.length, `${run.label}, ${kind}: each batch pads a different count, so each can be followed`);
      const toX = LAYOUT.panel[key] + `${side.positions} positions, `.length * 6.3;
      const line = `${side.positions} positions, ${side.paddingTotal} padding (${side.percent}%)`;
      const shares = side.padding.map(() => []);
      const firsts = side.padding.map(() => Infinity);
      const ys = [];
      let lastFlight = -Infinity;
      let firstLine = Infinity;
      for (const t of momentsOf(run.timeline, kind, 0.02)) {
        const drawn = drawnFor(run, t);
        side.padding.forEach((value, number) => {
          const top = LAYOUT.rowY(number, 0, run.trace.size) - 3;
          const bottom = LAYOUT.rowY(number, side.batches[number].length - 1, run.trace.size) + LAYOUT.barH + 3;
          const fromX = LAYOUT.panel[key] + LAYOUT.barFrom + side.widths[number] * LAYOUT.px + 10 + 4 * 6.3;
          const fromY = (top + bottom) / 2 + 4;
          const copy = visible(drawn).find((item) => item.text === String(value) && item.color === color);
          if (!copy) return;
          const share = (copy.x - fromX) / (toX - fromX);
          assert.ok(near(copy.y, fromY + (374 - fromY) * share, 1e-6), `${run.label}, ${kind}: the padding ${value} travels in a straight line`);
          shares[number].push(share);
          firsts[number] = Math.min(firsts[number], t);
          lastFlight = Math.max(lastFlight, t);
        });
        const total = visible(drawn).find((item) => item.text === line);
        if (total) { ys.push(total.y); firstLine = Math.min(firstLine, t); }
      }
      shares.forEach((seen, number) => {
        rising(seen, `${run.label}, ${kind}: the padding ${side.padding[number]}`);
        assert.ok(distinct(seen) >= 5 && seen[seen.length - 1] > 0.95, `${run.label}, ${kind}: the padding ${side.padding[number]} is seen going all the way into the total`);
        if (number) assert.ok(firsts[number] > firsts[number - 1] + 0.1, `${run.label}, ${kind}: one batch after another`);
      });
      assert.ok(firstLine > lastFlight, `${run.label}, ${kind}: the total comes once all the padding is in`);
      rising(ys, `${run.label}, ${kind}: the total`);
      assert.ok(distinct(ys) >= 5 && near(ys[ys.length - 1], 374), `${run.label}, ${kind}: the total drops into place`);
    }
    const saved = [];
    for (const t of momentsOf(run.timeline, 'totals', 0.02)) {
      const item = visible(drawnFor(run, t)).find((candidate) => candidate.text === `the same ${run.stored.sorted.real} real tokens, ${run.stored.saved} fewer positions`);
      if (item) saved.push(item.y);
    }
    rising(saved, `${run.label}: the line of what is saved`);
    assert.ok(distinct(saved) >= 5 && near(saved[saved.length - 1], 392), `${run.label}: the line of what is saved drops into place`);
  }
});

test('each further input: in the sort each bar travels from where its example stands in the file to its place in the sorted order, one after another', () => {
  for (const run of alternates) {
    const tokens = run.trace.lengths;
    const per = run.trace.size;
    const placeIn = (batches, index) => { const place = batches.flat().indexOf(index); return { batch: Math.floor(place / per), row: place % per }; };
    const [fromX, toX] = [LAYOUT.panel.shipped, LAYOUT.panel.sorted];
    const shares = new Map();
    const firsts = new Map();
    for (const t of momentsOf(run.timeline, 'sort', 0.02)) {
      const drawn = drawnFor(run, t);
      // A row on its way: its index stands 18 px into the row, between the file's column and the sorted one.
      for (const label of drawn.texts.filter((item) => item.align === 'right' && item.x > fromX + 18 + 1e-6 && item.x < toX + 18 - 1e-6)) {
        const index = Number(label.text);
        const [from, to] = [placeIn(run.stored.shipped.batches, index), placeIn(run.stored.sorted.batches, index)];
        const [y0, y1] = [LAYOUT.rowY(from.batch, from.row, per), LAYOUT.rowY(to.batch, to.row, per)];
        const rx = label.x - 18;
        const share = (rx - fromX) / (toX - fromX);
        assert.ok(near(label.y - 11, y0 + (y1 - y0) * share, 1e-6), `${run.label}: example ${index} travels in a straight line`);
        const bar = drawn.rects.find((item) => item.color === COLOR.tint && item.h === LAYOUT.barH && near(item.x, rx + LAYOUT.barFrom) && near(item.y, label.y - 11));
        assert.ok(bar && near(bar.w, tokens[index] * LAYOUT.px), `${run.label}: example ${index} travels with its bar of ${tokens[index]} tokens`);
        assert.equal(label.color, COLOR.ink, `${run.label}: example ${index} is marked while it travels`);
        assert.ok(drawn.strokes.some((item) => item.color === COLOR.ink && near(item.x, fromX + LAYOUT.barFrom - 0.5) && near(item.y, y0 - 0.5)), `${run.label}: example ${index} is outlined in the file while it travels`);
        if (!shares.has(index)) { shares.set(index, []); firsts.set(index, t); }
        shares.get(index).push(share);
      }
    }
    assert.deepEqual([...firsts.keys()], run.stored.sorted.order, `${run.label}: every example travels, in sorted order`);
    run.stored.sorted.order.forEach((index, place) => {
      rising(shares.get(index), `${run.label}, example ${index}`);
      assert.ok(distinct(shares.get(index)) >= 5, `${run.label}: example ${index} is seen on its way`);
      if (place) assert.ok(firsts.get(index) > firsts.get(run.stored.sorted.order[place - 1]) + 0.25, `${run.label}: example ${index} sets off well after the one before it`);
    });
  }
});

test('each further input: the practice line drops into place, and the finished picture holds both panels as the Python solution batched them', () => {
  for (const run of alternates) {
    const heights = [];
    for (const t of momentsOf(run.timeline, 'practice', 0.02)) {
      const item = visible(drawnFor(run, t)).find((candidate) => candidate.text.startsWith('practice: shuffle'));
      if (item) heights.push(item.y);
    }
    rising(heights, `${run.label}: the practice line`);
    assert.ok(distinct(heights) >= 5 && near(heights[heights.length - 1], 414) && near(heights[0], 414 - DROP, 1), `${run.label}: the practice line is seen dropping into place`);
    const end = sceneFor(run, run.timeline.duration);
    assert.equal(end.finished, true);
    for (const key of ['shipped', 'sorted']) {
      const panel = end[key];
      const side = run.stored[key];
      assert.deepEqual(panel.rows.map((row) => row.index), side.batches.flat(), `${run.label}, ${key}`);
      assert.deepEqual(panel.rows.map((row) => [row.batch, row.row, row.length]), side.batches.flatMap((batch, number) => batch.map((index, row) => [number, row, run.data.lengths[index]])), `${run.label}, ${key}`);
      assert.ok(panel.rows.every((row) => row.shown && !row.placing) && panel.batches.every((batch) => batch.alpha === 1) && panel.totalsAlpha === 1, `${run.label}, ${key}`);
      assert.deepEqual(panel.batches.map((batch) => [batch.size, batch.width, batch.padding]), side.batches.map((batch, number) => [batch.length, side.widths[number], side.padding[number]]), `${run.label}, ${key}`);
    }
    assert.deepEqual([end.saved, end.practiceTrace.paddingTotal, end.practiceTrace.seed], [run.stored.saved, run.stored.practice.paddingTotal, run.stored.practice.seed]);
  }
});
