// The lesson's animation, without a DOM: the same cut, batches_in_file_order,
// batches_by_length, width_of, and padding_report as solution.py (and the
// practice answer's batches_in_buckets), run on the same twelve lengths
// (python/fixtures/examples.json), recorded as a trace, laid out on a
// reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which the
// Python suite derives from the real functions, so the picture cannot drift.
// One honest shortcut: the shuffled order of the practice variation comes from
// the fixture, where a Python test pins it to random.Random(seed).shuffle (the
// standard library's generator is not reimplemented here).

import { ease, lerp, ramp } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// cut from solution.py: a list of indexes in batches of `size`, the last one shorter if need be.
export function cut(order, size) {
  if (size < 1) throw new RangeError(`batch size must be at least 1, got ${size}`);
  const batches = [];
  for (let start = 0; start < order.length; start += size) batches.push(order.slice(start, start + size));
  return batches;
}

const indexes = (lengths) => lengths.map((_, index) => index);

// batches_in_file_order from solution.py: what shipped.
export const batchesInFileOrder = (lengths, size) => cut(indexes(lengths), size);

// batches_by_length from solution.py. Array.prototype.sort is stable, like Python's sorted, so
// examples of equal length stay in file order.
export const batchesByLength = (lengths, size) => cut(indexes(lengths).sort((a, b) => lengths[a] - lengths[b]), size);

// width_of from solution.py: the longest example of a batch.
export const widthOf = (batch, lengths) => Math.max(...batch.map((index) => lengths[index]));

// padding_report from solution.py: token positions processed, real tokens, and padding.
export function paddingReport(batches, lengths) {
  let positions = 0;
  let real = 0;
  for (const batch of batches) {
    positions += batch.length * widthOf(batch, lengths);
    for (const index of batch) real += lengths[index];
  }
  return { positions, real, padding: positions - real };
}

// batches_in_buckets from practice_answer.py, given the order its seeded shuffle produced.
export function batchesInBuckets(lengths, size, perBucket, shuffled) {
  const batches = [];
  for (const bucket of cut(shuffled, size * perBucket)) batches.push(...cut([...bucket].sort((a, b) => lengths[a] - lengths[b]), size));
  return batches;
}

export function buildTrace(data) {
  const { lengths, size } = data;
  const side = (batches) => {
    const report = paddingReport(batches, lengths);
    return { batches, widths: batches.map((batch) => widthOf(batch, lengths)), padding: batches.map((batch) => paddingReport([batch], lengths).padding),
      positions: report.positions, real: report.real, paddingTotal: report.padding, percent: (100 * report.padding / report.positions).toFixed(1) };
  };
  const shipped = side(batchesInFileOrder(lengths, size));
  const byLength = side(batchesByLength(lengths, size));
  const { perBucket, seed, shuffled } = data.practice;
  return {
    lengths,
    size,
    shipped,
    sorted: { ...byLength, order: byLength.batches.flat() },
    saved: shipped.positions - byLength.positions,
    practice: { ...side(batchesInBuckets(lengths, size, perBucket, shuffled)), perBucket, seed, shuffled },
  };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The examples in file order,
// the batches that shipped and their padding, its total, the sort, the cut
// into batches, the totals side by side, and the practice variation.
const DURATION = { intro: 4.0, shipped: 5.0, shippedTotal: 3.6, sort: 5.0, cut: 4.4, totals: 4.2, practice: 4.8 };

const listed = (values) => (values.length === 1 ? String(values[0]) : `${values.slice(0, -1).join(', ')} and ${values[values.length - 1]}`);

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { lengths, size, shipped, sorted, practice } = trace;
  push('intro', `${lengths.length} training examples in file order, from ${Math.min(...lengths)} to ${Math.max(...lengths)} tokens. Each bar is one example: its index is on the left, and its length is its number of tokens.`);
  push('shipped', `What shipped cut the file into batches of ${size} as it came. A batch is padded to its longest example, so a short example beside a long one costs padding: ${listed(shipped.padding)} positions.`);
  push('shippedTotal', `That is ${shipped.positions} positions for ${shipped.real} real tokens. ${shipped.paddingTotal} of them are padding: ${shipped.percent}% of what the model processes.`);
  push('sort', `Now sort the indexes by length, shortest first: ${sorted.order.join(', ')}. The indexes are sorted, not the lengths, so every bar still says which example it is.`);
  push('cut', `Cut that order into batches of ${size}. Examples of similar length now share a batch, and the padding is ${listed(sorted.padding)} positions.`);
  push('totals', `${sorted.positions} positions for the same ${sorted.real} real tokens. ${sorted.paddingTotal} are padding: ${sorted.percent}%. The model processes ${trace.saved} fewer positions for the same examples.`);
  push('practice', `Practice variation: shuffle first, then sort only inside buckets of ${practice.perBucket} batches, so the batches change with the seed. With seed ${practice.seed} that pads ${practice.paddingTotal} positions, between the ${sorted.paddingTotal} of the full sort and the ${shipped.paddingTotal} of file order.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

const INTRO_FROM = 0.3, INTRO_EVERY = 0.24;       // the bars of the file, one at a time
const SORT_FROM = 0.5, SORT_EVERY = 0.32;         // the bars of the sorted order, one at a time
// Motion, in seconds: a bar of the file grows to its length; in the sort each bar travels from where its example
// stands in the file to its place in the sorted order; a batch is boxed out from its longest example, and then the
// padding of each row grows out to the width of the batch; the padding of each batch travels into the total under
// its panel before that total drops in; the lines of text drop into place.
const BAR_FOR = 0.35, FLY_FOR = 0.3, STRETCH_FOR = 0.45, FILL_AFTER = 0.35, FILL_FOR = 0.55;
const SUM_AT = 0.3, SUM_STEP = 0.15, SUM_FOR = 0.7, TOTAL_AT = 1.3;
export const DROP = 8;

// The drawable state at `elapsed` seconds: which bars are on show in each
// panel, which batches have been padded, the totals, and the caption.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf(kind) ? 1 : (beatIndex === indexOf(kind) ? ramp(local, from, duration) : 0));
  const count = (kind, from, every, total) => (beatIndex > indexOf(kind) ? total : (beatIndex === indexOf(kind) && local >= from ? Math.min(total, Math.floor((local - from) / every) + 1) : 0));
  const { lengths, size } = trace;

  const fileShown = count('intro', INTRO_FROM, INTRO_EVERY, lengths.length);
  const sortedShown = count('sort', SORT_FROM, SORT_EVERY, lengths.length);
  // The example the sort is placing right now: marked in both panels.
  const placing = beat.kind === 'sort' && sortedShown > 0 && sortedShown <= lengths.length && local < SORT_FROM + lengths.length * SORT_EVERY ? trace.sorted.order[sortedShown - 1] : null;
  // Each row also carries how far its bar has grown, how far it has travelled, and where its example stands in the file.
  const panel = (side, shown, paddedIn, from, every, totalsIn, motion) => ({
    rows: side.batches.flat().map((index, place) => ({ index, length: lengths[index], batch: Math.floor(place / size), row: place % size, shown: place < shown, placing: index === placing, ...motion(index, place) })),
    batches: side.batches.map((batch, number) => ({ size: batch.length, width: side.widths[number], padding: side.padding[number], alpha: state(paddedIn, from + number * every, 0.5),
      longest: batch.findIndex((index) => lengths[index] === side.widths[number]),
      stretch: state(paddedIn, from + number * every, STRETCH_FOR), fill: state(paddedIn, from + number * every + FILL_AFTER, FILL_FOR) })),
    positions: side.positions, real: side.real, paddingTotal: side.paddingTotal, percent: side.percent, totalsAlpha: state(totalsIn, TOTAL_AT, 0.5),
    sums: side.padding.map((value, number) => ({ value, p: state(totalsIn, SUM_AT + number * SUM_STEP, SUM_FOR) })),
  });
  const filePlaces = trace.shipped.batches.flat();
  const inFile = (place) => ({ fromBatch: Math.floor(place / size), fromRow: place % size });
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, size,
    shipped: panel(trace.shipped, fileShown, 'shipped', 0.5, 1.2, 'shippedTotal',
      (index, place) => ({ grow: state('intro', INTRO_FROM + place * INTRO_EVERY, BAR_FOR), fly: 1, ...inFile(place) })),
    sorted: panel(trace.sorted, sortedShown, 'cut', 0.5, 1.1, 'totals',
      (index, place) => ({ grow: 1, fly: state('sort', SORT_FROM + place * SORT_EVERY, FLY_FOR), ...inFile(filePlaces.indexOf(index)) })),
    saved: trace.saved, practice: finished ? 1 : state('practice', 0.6, 0.5), practiceTrace: trace.practice, finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119';
const GREEN = '#62d98a', AMBER = '#f0b94b', TINT = '#8696b8';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
export const LEFT = 28;
export const PANEL_X = { shipped: 28, sorted: 468 };
export const BAR_FROM = 26;            // the bars start this far into a panel, after the index
export const PX = 5.8;                 // pixels for one token
export const ROW_Y = 92, ROW_H = 20, BAR_H = 13, BATCH_GAP = 12;
export const TOTALS_Y = 374, CHAR = 6.3;   // the totals line, and the width of a character of 10.5 px text
export const COLOR = { ink: INK, dim: DIM, green: GREEN, amber: AMBER, tint: TINT };

export const rowY = (batch, row, size) => ROW_Y + (batch * size + row) * ROW_H + batch * BATCH_GAP;

function label(ctx, text, x, y, color = DIM, size = 10.5, align = 'left') {
  ctx.font = `${size}px ${MONO}`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

const fall = (alpha) => DROP * (1 - ease(alpha));
// The top and bottom of the box of a batch, and where its padding is stated.
const boxOf = (number, count, size) => ({ top: rowY(number, 0, size) - 3, bottom: rowY(number, count - 1, size) + BAR_H + 3 });

// `fromX` is the panel a row travels from: the file, for the rows of the sorted order.
function drawPanel(ctx, panel, x, color, size, fromX) {
  const barX = x + BAR_FROM;
  panel.batches.forEach((batch, number) => {
    if (batch.alpha <= 0) return;
    const { top, bottom } = boxOf(number, batch.size, size);
    // The box starts around the longest example of the batch and stretches over the batch: it is boxed out to it.
    const longest = rowY(number, batch.longest, size);
    const stretch = ease(batch.stretch);
    const boxTop = lerp(longest - 3, top, stretch);
    const boxBottom = lerp(longest + BAR_H + 3, bottom, stretch);
    // Then the padding of each row grows out from the end of its example to the width of the batch.
    ctx.globalAlpha = 0.3 * batch.alpha;
    ctx.fillStyle = color;
    for (const row of panel.rows.filter((each) => each.batch === number)) {
      ctx.fillRect(barX + row.length * PX, rowY(number, row.row, size), (batch.width - row.length) * PX * ease(batch.fill), BAR_H);
    }
    ctx.globalAlpha = batch.alpha;
    ctx.strokeStyle = color;
    ctx.strokeRect(barX - 2.5, boxTop + 0.5, batch.width * PX + 5, boxBottom - boxTop - 1);
    if (batch.fill > 0) {
      ctx.globalAlpha = batch.fill;
      label(ctx, `pad ${batch.padding}`, barX + batch.width * PX + 10, (top + bottom) / 2 + 4 - fall(batch.fill), color);
    }
    ctx.globalAlpha = 1;
  });
  for (const row of panel.rows) {
    if (!row.shown) continue;
    // A row of the sorted order travels from where its example stands in the file; a bar of the file grows to its length.
    const travel = ease(row.fly);
    const rx = lerp(fromX, x, travel);
    const y = lerp(rowY(row.fromBatch, row.fromRow, size), rowY(row.batch, row.row, size), travel);
    const bx = rx + BAR_FROM;
    label(ctx, String(row.index), rx + 18, y + 11, row.placing ? INK : DIM, 10.5, 'right');
    ctx.fillStyle = TINT;
    ctx.fillRect(bx, y, row.length * PX * ease(row.grow), BAR_H);
    if (row.placing) { ctx.strokeStyle = INK; ctx.strokeRect(bx - 0.5, y - 0.5, row.length * PX + 1, BAR_H + 1); }
    label(ctx, String(row.length), bx + 5, y + 10.5, BG, 10.5);
  }
  // The padding of each batch travels into the total under the panel.
  const toX = x + `${panel.positions} positions, `.length * CHAR;
  panel.sums.forEach((sum, number) => {
    if (sum.p <= 0 || sum.p >= 1) return;
    const batch = panel.batches[number];
    const { top, bottom } = boxOf(number, batch.size, size);
    const travel = ease(sum.p);
    label(ctx, String(sum.value), lerp(barX + batch.width * PX + 10 + 'pad '.length * CHAR, toX, travel), lerp((top + bottom) / 2 + 4, TOTALS_Y, travel), color);
  });
}

export function drawScene(ctx, scene) {
  ctx.globalAlpha = 1;
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = 'alphabetic';
  ctx.lineWidth = 1;
  label(ctx, 'batch examples of similar length together, and pad less', LEFT, 36, INK, 13);
  label(ctx, 'what shipped: batches in file order', PANEL_X.shipped, 70);
  label(ctx, 'this lesson: sorted by length first', PANEL_X.sorted, 70);
  drawPanel(ctx, scene.shipped, PANEL_X.shipped, AMBER, scene.size, PANEL_X.shipped);
  drawPanel(ctx, scene.sorted, PANEL_X.sorted, GREEN, scene.size, PANEL_X.shipped);

  const say = (alpha, text, x, y, color) => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    label(ctx, text, x, y, color);
    ctx.globalAlpha = 1;
  };
  const { shipped, sorted } = scene;
  say(shipped.totalsAlpha, `${shipped.positions} positions, ${shipped.paddingTotal} padding (${shipped.percent}%)`, PANEL_X.shipped, TOTALS_Y - fall(shipped.totalsAlpha), AMBER);
  say(sorted.totalsAlpha, `${sorted.positions} positions, ${sorted.paddingTotal} padding (${sorted.percent}%)`, PANEL_X.sorted, TOTALS_Y - fall(sorted.totalsAlpha), GREEN);
  say(sorted.totalsAlpha, `the same ${sorted.real} real tokens, ${scene.saved} fewer positions`, PANEL_X.sorted, 392 - fall(sorted.totalsAlpha), GREEN);
  const practice = scene.practiceTrace;
  say(scene.practice, `practice: shuffle, then sort inside buckets of ${practice.perBucket} batches: ${practice.paddingTotal} padding with seed ${practice.seed}`, LEFT, 414 - fall(scene.practice), AMBER);

  // The key.
  ctx.fillStyle = TINT; ctx.fillRect(LEFT, 434, 26, 11);
  label(ctx, 'an example: its index, and its tokens in the bar', LEFT + 34, 444);
  ctx.globalAlpha = 0.3; ctx.fillStyle = AMBER; ctx.fillRect(388, 434, 26, 11); ctx.fillStyle = GREEN; ctx.fillRect(594, 434, 26, 11); ctx.globalAlpha = 1;
  ctx.strokeStyle = AMBER; ctx.strokeRect(388.5, 434.5, 25, 10);
  ctx.strokeStyle = GREEN; ctx.strokeRect(594.5, 434.5, 25, 10);
  label(ctx, 'padding in file order', 422, 444);
  label(ctx, 'padding after sorting', 628, 444);
  label(ctx, 'every example of a batch is padded to the longest example in that batch', LEFT, 468);
  ctx.globalAlpha = 1;
}
