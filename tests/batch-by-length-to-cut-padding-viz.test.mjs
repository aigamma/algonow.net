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
