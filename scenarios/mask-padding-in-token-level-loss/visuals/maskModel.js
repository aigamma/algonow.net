// The lesson's animation, without a DOM: the same pad_batch, masked_mean, and
// diluted_mean as solution.py (and the practice answer's mean_of_row_means),
// run on the same three sequences (python/fixtures/batch.json), recorded as a
// trace, laid out on a reading-pace timeline, and turned into a drawable scene
// for any moment. Tests compare the trace with
// python/fixtures/expected-trace.json, which the Python suite derives from the
// real functions, so the picture cannot drift. After each rest the figure pads
// further batches (python/fixtures/alternate-inputs.json); refuse() turns away
// any batch the captions cannot state truthfully or the canvas has no room for.

import { ease, ramp } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it
export const EM = 0.62;                // a character's width in Apple's monospace, for the limits below

const six = (x) => Number(x.toFixed(6));
const f1 = (x) => x.toFixed(1);
const f2 = (x) => x.toFixed(2);
const f4 = (x) => x.toFixed(4);

// pad_batch from solution.py: the padded rows and a mask of the same shape.
export function padBatch(rows, width, fill) {
  const losses = [];
  const mask = [];
  for (const row of rows) {
    const missing = width - row.length;
    if (missing < 0) throw new Error(`a row of ${row.length} tokens does not fit in a width of ${width}`);
    losses.push([...row, ...Array(missing).fill(fill)]);
    mask.push([...Array(row.length).fill(1), ...Array(missing).fill(0)]);
  }
  return { losses, mask };
}

const sameShape = (losses, mask) => {
  if (losses.length !== mask.length) throw new Error(`zip() argument 2 is ${mask.length < losses.length ? 'shorter' : 'longer'} than argument 1`);
  losses.forEach((row, index) => {
    if (row.length !== mask[index].length) throw new Error(`zip() argument 2 is ${mask[index].length < row.length ? 'shorter' : 'longer'} than argument 1`);
  });
};

// masked_mean from solution.py: the mean loss of a real token, and how many there are.
export function maskedMean(losses, mask) {
  sameShape(losses, mask);
  let total = 0;
  let tokens = 0;
  losses.forEach((row, r) => row.forEach((loss, c) => {
    if (mask[r][c]) { total += loss; tokens += 1; }
  }));
  if (tokens === 0) throw new Error('no real tokens in the batch');
  return { mean: total / tokens, tokens };
}

// diluted_mean from solution.py: what shipped.
export function dilutedMean(losses, mask) {
  sameShape(losses, mask);
  let total = 0;
  let positions = 0;
  losses.forEach((row, r) => row.forEach((loss, c) => { total += loss * mask[r][c]; positions += 1; }));
  return { mean: total / positions, positions };
}

// mean_of_row_means from practice_answer.py: every sequence counts the same.
export function meanOfRowMeans(losses, mask) {
  sameShape(losses, mask);
  let total = 0;
  let rows = 0;
  losses.forEach((row, r) => {
    if (mask[r].reduce((sum, keep) => sum + keep, 0) === 0) return;        // padding only: this row has no mean
    total += maskedMean([row], [mask[r]]).mean;
    rows += 1;
  });
  if (rows === 0) throw new Error('no real tokens in the batch');
  return { mean: total / rows, rows };
}

const add = (values) => values.reduce((sum, value) => sum + value, 0);

export function buildTrace(data) {
  const at = (width) => {
    const { losses, mask } = padBatch(data.sequences, width, data.junk);
    const masked = maskedMean(losses, mask);
    const shipped = dilutedMean(losses, mask);
    return { width, mask, masked: six(masked.mean), tokens: masked.tokens, shipped: six(shipped.mean), positions: shipped.positions };
  };
  const { losses, mask } = padBatch(data.sequences, data.widths[0], data.junk);
  const practice = meanOfRowMeans(losses, mask);
  const trace = {
    rows: data.sequences.map((row) => ({ length: row.length, sum: six(add(row)), mean: six(add(row) / row.length) })),
    total: six(add(data.sequences.map(add))),
    narrow: at(data.widths[0]),
    wide: at(data.widths[1]),
    practice: { rowMeans: losses.map((row, r) => six(maskedMean([row], [mask[r]]).mean)), value: six(practice.mean), rows: practice.rows },
  };
  refuse(trace, data);
  return trace;
}

// The limits a batch must keep to be drawn and told truthfully. Rows: the third row's cells end at 216 and the readouts
// start at 248, so a fourth would run into them. (A row of no tokens never gets here: the masked mean of that row
// alone, taken for the practice's row means, throws first.) The first width is the longest row and some row is shorter,
// so "the short rows are padded" holds; the second width is wider, so what shipped falls, and its last column must stop
// 4 px short of the counts' heading "real" (at 604, 0.62 em): eight columns end at 571, nine at 632. Each loss and the
// padding is a whole number of tenths that prints in three characters (0.0 to 9.9): its cell shows one decimal, and a
// fourth character would meet the mask's digit in the cell's corner. The padding is no real loss, so the fill cannot be
// mistaken for one. The losses add to more than nothing, or what shipped would not fall. Each row's mean is a whole
// number of hundredths, so the practice line adds the very means it shows; its value is then a whole number of
// hundredths over two or three rows, never a tie at four decimals. What shipped and the masked mean are a whole number
// of tenths over a count, and up to 24 only a count of 16 puts one on a tie at four decimals (an odd number of tenths);
// so the masked mean (the same at both widths: the same additions in the same order) and what shipped at the second
// width are checked, and what shipped at the first never can be (its positions, at most 3 times 7, are never 16). The
// masked mean's bar stops 10 px short of the wider batch's bars at 560. Every line of the table then fits: the longest,
// 31 characters at 12 px, ends at 481 in the first column and at 791 in the second, and every caption reads at under
// sixty characters a second.
export function refuse(trace, data) {
  const fail = (why) => { throw new Error(`this input cannot be drawn truthfully: ${why}`); };
  const { rows, narrow, wide } = trace;
  if (rows.length > 3) fail(`${rows.length} sequences; the figure has room for 3 rows above its readouts`);
  const longest = Math.max(...rows.map((row) => row.length));
  if (narrow.width !== longest) fail(`the batch is padded first to ${narrow.width}, not to its longest row of ${longest}; the caption pads only the short rows`);
  if (rows.every((row) => row.length === longest)) fail(`every row has ${longest} ${longest === 1 ? 'token' : 'tokens'}; the caption pads the short rows`);
  if (wide.width <= narrow.width) fail(`the second width, ${wide.width}, is no wider than the first, ${narrow.width}; the caption says what shipped falls`);
  if (GRID_X + (wide.width - 1) * PITCH_X + CELL_W + 4 > INFO_X[0] - 'real'.length * EM * 10.5) fail(`${wide.width} columns would run into the counts beside the grid`);
  const named = [...data.sequences.flatMap((row, r) => row.map((value) => [`a loss in row ${r + 1}`, value])), ['the padding', data.junk]];
  for (const [name, value] of named) if (Math.abs(value * 10 - Math.round(value * 10)) > 1e-9) fail(`${name} is ${value}, not a whole number of tenths; its cell shows one decimal`);
  for (const [name, value] of named) if (f1(value).length > 3) fail(`${name} prints as ${f1(value)}, too wide for its cell beside its mask`);
  data.sequences.forEach((row, r) => { if (row.includes(data.junk)) fail(`the padding, ${f1(data.junk)}, is also a real loss in row ${r + 1}; the fill must not be mistaken for one`); });
  if (trace.total <= 0) fail(`the losses add to ${f2(trace.total)}, so what shipped does not fall when the batch is padded wider`);
  rows.forEach((row, r) => { if (Math.abs(row.mean * 100 - Math.round(row.mean * 100)) > 1e-6) fail(`row ${r + 1}'s mean, ${row.mean}, is not a whole number of hundredths; the practice line adds the means it shows`); });
  for (const [what, value] of [['the masked mean', narrow.masked], [`what shipped at a width of ${wide.width}`, wide.shipped]]) {
    if (Math.abs(((value * 10000) % 1) - 0.5) < 1e-6) fail(`${what}, ${value}, sits on a rounding tie at four decimals`);
  }
  if (TABLE_X[0] + narrow.masked * MEAN_BAR.per > TABLE_X[1] - 10) fail(`the masked mean, ${f4(narrow.masked)}, draws a bar that would reach the wider batch's bars`);
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The sequences, their padding
// and mask, what shipped, the masked mean, the same batch padded wider, the
// comparison, and the practice variation.
const DURATION = { intro: 3.6, pad: 3.6, shipped: 4.0, masked: 4.0, widen: 4.2, compare: 3.4, practice: 3.6 };
const ROW_AT = 0.4;             // inside the first beat: the first sequence
const ROW_STEP = 0.7;

const listed = (values) => `${values.slice(0, -1).join(', ')} and ${values[values.length - 1]}`;

export function buildTimeline(trace, data) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { narrow, wide } = trace;
  const total = f2(trace.total);
  push('intro', `${trace.rows.length} sequences of ${listed(trace.rows.map((row) => row.length))} tokens. At each token there is a loss: how far the student is from the teacher there. The sums are ${listed(trace.rows.map((row) => f2(row.sum)))}.`);
  push('pad', `A batch is a rectangle, so the short rows are padded to a width of ${narrow.width}. A padding position still gets a number, ${f1(data.junk)} here, and it means nothing. The mask is 1 at a real token and 0 at padding.`);
  push('shipped', `What shipped zeroed the padding and then divided by every position: ${total} / ${narrow.positions} = ${f4(narrow.shipped)}.`);
  push('masked', `The masked mean adds the same ${total} and divides by the ${narrow.tokens} real tokens: ${f4(narrow.masked)}. That is the loss of an average token.`);
  push('widen', `Now pad the same sequences to a fixed width of ${wide.width}. What shipped divides by ${wide.positions} positions and falls to ${f4(wide.shipped)}. The masked mean still divides by ${wide.tokens}: ${f4(wide.masked)}.`);
  push('compare', `Nothing about the model changed. Padding alone moved what shipped from ${f4(narrow.shipped)} to ${f4(wide.shipped)}, and the masked mean did not move.`);
  push('practice', `Practice variation: count every sequence the same. The row means are ${listed(trace.practice.rowMeans.map(f2))}, and their mean is ${f4(trace.practice.value)}.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

// The drawable state at `elapsed` seconds: which cells are on show, which of
// them each mean counts, which readouts are written, and the caption.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const state = (kind, from, duration) => {
    const index = timeline.beats.findIndex((b) => b.kind === kind);
    return beatIndex > index ? 1 : (beatIndex === index ? ramp(local, from, duration) : 0);
  };
  const { narrow, wide } = trace;
  const rowsShown = beatIndex > 0 ? trace.rows.length : (local >= ROW_AT ? Math.min(trace.rows.length, Math.floor((local - ROW_AT) / ROW_STEP) + 1) : 0);
  const padAlpha = state('pad', 0.5, 0.5);
  const maskAlpha = state('pad', 1.6, 0.5);
  const wideAlpha = state('widen', 0.4, 0.6);
  const amberNarrow = state('shipped', 0.4, 0.5) * (1 - state('masked', 0.2, 0.4));
  const amberWide = state('widen', 1.2, 0.4) * (1 - state('compare', 0.3, 0.5));
  const green = state('masked', 0.5, 0.5);
  // The counting sweeps: an outline grows on each cell in reading order, every position for what shipped, the real
  // tokens only for the masked mean; and each sequence's cells slide in, the padding from the right.
  let realTurn = 0;
  const rows = trace.rows.map((row, r) => ({
    number: r + 1, length: row.length, sum: row.sum, mean: row.mean, shown: r < rowsShown,
    meanAlpha: finished ? 1 : state('practice', 0.5 + r * 0.4, 0.4),
    cells: wide.mask[r].map((keep, c) => {
      const real = keep === 1;
      const alpha = real ? (r < rowsShown ? 1 : 0) : (c < narrow.width ? padAlpha : wideAlpha);
      const turn = real ? realTurn++ : -1;
      return { value: real ? data.sequences[r][c] : data.junk, real, alpha,
        maskAlpha: real || c < narrow.width ? maskAlpha : 1,
        amber: alpha > 0 ? Math.max(c < narrow.width ? amberNarrow : 0, amberWide) : 0,
        green: real ? green : 0,
        enter: real ? state('intro', ROW_AT + r * ROW_STEP + c * 0.06, 0.4) : alpha,
        amberGrow: c < narrow.width ? state('shipped', 0.4 + (r * narrow.width + c) * 0.04, 0.4) : state('widen', 1.2 + (r * (wide.width - narrow.width) + c - narrow.width) * 0.05, 0.4),
        greenGrow: real ? state('masked', 0.5 + turn * 0.05, 0.4) : 0 };
    }),
  }));
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, rows,
    columns: rowsShown === 0 ? 0 : (wideAlpha > 0 ? wide.width : narrow.width), wideAlpha,
    total: trace.total, narrow, wide,
    readouts: { narrowShipped: state('shipped', 1.4, 0.4), narrowMasked: state('masked', 1.4, 0.4), wideShipped: state('widen', 1.8, 0.4), wideMasked: state('widen', 2.6, 0.4) },
    bars: { narrowShipped: state('shipped', 1.4, 0.8), narrowMasked: state('masked', 1.4, 0.8), wideShipped: state('widen', 1.8, 0.8), wideMasked: state('widen', 2.6, 0.8) },
    compare: state('compare', 0.5, 0.5), practice: finished ? 1 : state('practice', 1.9, 0.5), practiceValue: trace.practice.value, finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', LINE = '#232c40', BG = '#0d1119', CELL = '#151c2b';
const GREEN = '#62d98a', AMBER = '#f0b94b';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
export const LEFT = 28;
export const GRID_X = 88, GRID_Y = 84, CELL_W = 56, CELL_H = 38, PITCH_X = 61, PITCH_Y = 47;
export const INFO_X = [630, 700, 772];            // right edges of: real tokens, sum, mean
export const TABLE_X = [250, 560], TABLE_Y = 256;
export const MEAN_BAR = { per: 200, high: 4, below: 6 };   // a mean as a bar under its line: 200 px for a mean of 1

function label(ctx, text, x, y, color = DIM, size = 10.5, align = 'left') {
  ctx.font = `${size}px ${MONO}`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function drawCell(ctx, x0, y, cell) {
  if (cell.alpha <= 0) return;
  const x = x0 + (cell.real ? -30 : 30) * (1 - ease(cell.enter));   // a real token slides in from the left, padding from the right
  ctx.globalAlpha = cell.alpha;
  if (cell.real) {
    ctx.fillStyle = CELL;
    ctx.fillRect(x, y, CELL_W, CELL_H);
    ctx.strokeStyle = LINE;
    ctx.strokeRect(x + 0.5, y + 0.5, CELL_W - 1, CELL_H - 1);
  } else {
    ctx.setLineDash([3, 3]);
    ctx.strokeStyle = DIM;
    ctx.globalAlpha = cell.alpha * 0.55;
    ctx.strokeRect(x + 0.5, y + 0.5, CELL_W - 1, CELL_H - 1);
    ctx.setLineDash([]);
    ctx.globalAlpha = cell.alpha;
  }
  label(ctx, f1(cell.value), x + CELL_W / 2, y + 23, cell.real ? INK : DIM, 12, 'center');
  if (cell.maskAlpha > 0) {
    ctx.globalAlpha = cell.alpha * cell.maskAlpha;
    label(ctx, cell.real ? '1' : '0', x + CELL_W - 8, y + CELL_H - 7, DIM, 9.5, 'right');
  }
  ctx.lineWidth = 2;
  // An outline grows out of the middle of the cell as the mean counts it.
  const grown = (rx, ry, w, h, grow) => { const g = ease(grow); ctx.strokeRect(rx + (w - w * g) / 2, ry + (h - h * g) / 2, w * g, h * g); };
  if (cell.amber > 0 && cell.amberGrow > 0) {        // counted by what shipped: every position
    ctx.globalAlpha = cell.amber;
    ctx.strokeStyle = AMBER;
    grown(x - 1, y - 1, CELL_W + 2, CELL_H + 2, cell.amberGrow);
  }
  if (cell.green > 0 && cell.greenGrow > 0) {        // counted by the masked mean: real tokens only
    ctx.globalAlpha = cell.green;
    ctx.strokeStyle = GREEN;
    grown(x + 3, y + 3, CELL_W - 6, CELL_H - 6, cell.greenGrow);
  }
  ctx.lineWidth = 1;
  ctx.globalAlpha = 1;
}

export function drawScene(ctx, scene) {
  ctx.globalAlpha = 1;
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = 'alphabetic';
  ctx.lineWidth = 1;
  label(ctx, 'a batch is a rectangle, but only the real tokens count', LEFT, 36, INK, 13);

  // The grid, with its column numbers and the facts of each row at the right.
  if (scene.columns > 0) {
    label(ctx, 'position', LEFT, GRID_Y - 12);
    for (let c = 0; c < scene.wide.width; c += 1) {
      const alpha = c < scene.narrow.width ? 1 : scene.wideAlpha;
      if (alpha <= 0) continue;
      ctx.globalAlpha = alpha;
      label(ctx, String(c + 1), GRID_X + c * PITCH_X + CELL_W / 2, GRID_Y - 12, DIM, 10.5, 'center');
      ctx.globalAlpha = 1;
    }
    label(ctx, 'real', INFO_X[0], GRID_Y - 12, DIM, 10.5, 'right');
    label(ctx, 'sum', INFO_X[1], GRID_Y - 12, DIM, 10.5, 'right');
  }
  scene.rows.forEach((row, r) => {
    const y = GRID_Y + r * PITCH_Y;
    row.cells.forEach((cell, c) => drawCell(ctx, GRID_X + c * PITCH_X, y, cell));
    if (!row.shown) return;
    label(ctx, `row ${row.number}`, LEFT, y + 23, DIM, 12);
    label(ctx, String(row.length), INFO_X[0], y + 23, INK, 12, 'right');
    label(ctx, f2(row.sum), INFO_X[1], y + 23, INK, 12, 'right');
    if (row.meanAlpha > 0) {
      ctx.globalAlpha = row.meanAlpha;
      label(ctx, f2(row.mean), INFO_X[2] + 20 * (1 - ease(row.meanAlpha)), y + 23, AMBER, 12, 'right');
      ctx.globalAlpha = 1;
    }
  });
  if (scene.rows[0].meanAlpha > 0) {
    ctx.globalAlpha = scene.rows[0].meanAlpha;
    label(ctx, 'mean', INFO_X[2], GRID_Y - 12, DIM, 10.5, 'right');
    ctx.globalAlpha = 1;
  }

  // Both means at both widths.
  const say = (alpha, text, x, y, color, size = 12) => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    label(ctx, text, x, y, color, size);
    ctx.globalAlpha = 1;
  };
  const { narrow, wide, readouts } = scene;
  const total = f2(scene.total);
  say(readouts.narrowShipped, `padded to ${narrow.width}`, TABLE_X[0], TABLE_Y, DIM, 10.5);
  say(readouts.wideShipped, `padded to ${wide.width}`, TABLE_X[1], TABLE_Y, DIM, 10.5);
  say(readouts.narrowShipped, 'what shipped', LEFT, TABLE_Y + 24, AMBER);
  say(readouts.narrowShipped, `${total} / ${narrow.positions} positions = ${f4(narrow.shipped)}`, TABLE_X[0], TABLE_Y + 24, AMBER);
  say(readouts.wideShipped, `${total} / ${wide.positions} positions = ${f4(wide.shipped)}`, TABLE_X[1], TABLE_Y + 24, AMBER);
  say(readouts.narrowMasked, 'masked mean', LEFT, TABLE_Y + 48, GREEN);
  say(readouts.narrowMasked, `${total} / ${narrow.tokens} real tokens = ${f4(narrow.masked)}`, TABLE_X[0], TABLE_Y + 48, GREEN);
  say(readouts.wideMasked, `${total} / ${wide.tokens} real tokens = ${f4(wide.masked)}`, TABLE_X[1], TABLE_Y + 48, GREEN);
  // Each mean as a bar under its line, at both widths: padding shortens the bar of what shipped, and not the other.
  [[scene.bars.narrowShipped, narrow.shipped, TABLE_X[0], 24, AMBER], [scene.bars.wideShipped, wide.shipped, TABLE_X[1], 24, AMBER],
    [scene.bars.narrowMasked, narrow.masked, TABLE_X[0], 48, GREEN], [scene.bars.wideMasked, wide.masked, TABLE_X[1], 48, GREEN]].forEach(([p, value, x, offset, color]) => {
    if (p <= 0) return;
    ctx.fillStyle = color;
    ctx.fillRect(x, TABLE_Y + offset + MEAN_BAR.below, value * MEAN_BAR.per * ease(p), MEAN_BAR.high);
  });
  say(scene.compare, `padding alone moved what shipped from ${f4(narrow.shipped)} to ${f4(wide.shipped)}; the masked mean did not move`, LEFT, TABLE_Y + 84, INK, 10.5);
  say(scene.practice, `practice: every sequence counts the same: (${scene.rows.map((row) => f2(row.mean)).join(' + ')}) / ${scene.rows.length} = ${f4(scene.practiceValue)}`, LEFT, TABLE_Y + 108, AMBER, 10.5);

  // The key.
  ctx.fillStyle = CELL; ctx.fillRect(LEFT, 428, 18, 14);
  ctx.strokeStyle = LINE; ctx.strokeRect(LEFT + 0.5, 428.5, 17, 13);
  label(ctx, 'a real token and its loss; the small 1 is its mask', LEFT + 26, 439);
  ctx.setLineDash([3, 3]); ctx.strokeStyle = DIM; ctx.globalAlpha = 0.55; ctx.strokeRect(430.5, 428.5, 17, 13); ctx.setLineDash([]); ctx.globalAlpha = 1;
  label(ctx, 'padding: a number that means nothing; mask 0', 456, 439);
  ctx.lineWidth = 2;
  ctx.strokeStyle = AMBER; ctx.strokeRect(LEFT + 1, 453, 16, 12);
  ctx.strokeStyle = GREEN; ctx.strokeRect(431, 453, 16, 12);
  ctx.lineWidth = 1;
  label(ctx, 'counted by what shipped: every position', LEFT + 26, 463);
  label(ctx, 'counted by the masked mean: real tokens only', 456, 463);
  ctx.globalAlpha = 1;
}
