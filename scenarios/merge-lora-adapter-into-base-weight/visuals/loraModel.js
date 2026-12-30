// The lesson's animation, without a DOM: the same matmul, apply, merge, and
// adapter_forward as solution.py (and the practice answer's unmerge), run on
// the same matrices (python/fixtures/matrices.json), recorded as a trace, laid
// out on a reading-pace timeline, and turned into a drawable scene for any
// moment. Tests compare the trace with python/fixtures/expected-trace.json,
// which the Python suite derives from the real functions, so the picture
// cannot drift. After each rest the figure replays further inputs
// (python/fixtures/alternate-inputs.json), whose traces the Python suite
// derives the same way (alternate-traces.json); refuse() turns away any input
// the captions could not state truthfully or the canvas has no room for.

import { clamp01, ease, lerp, ramp } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

const f2 = (x) => x.toFixed(2);
// A number the way Python prints a float: 11.0, -0.5, -0.75.
const py = (x) => (Number.isInteger(x) ? x.toFixed(1) : String(x));
const pyList = (values) => values.map(py).join(', ');
// What the merge that shipped applies of the adapter when it leaves out the scale: one part in the scale. A scale of
// 1.0 would make what shipped right, and the captions name these three.
const PART = { 0.5: 'twice', 2: 'half of', 4: 'a quarter of' };
export const EM = 0.62;                // a character of the monospace, in em, with room for Apple's (about 0.617)

// matmul from solution.py.
export function matmul(left, right) {
  if (left[0].length !== right.length) throw new Error(`cannot multiply ${left.length}x${left[0].length} by ${right.length}x${right[0].length}`);
  return left.map((row) => right[0].map((unused, j) => {
    let total = 0;
    for (let k = 0; k < right.length; k += 1) total += row[k] * right[k][j];
    return total;
  }));
}

// apply from solution.py: a matrix times a vector.
export function apply(matrix, vector) {
  return matrix.map((row) => {
    if (row.length !== vector.length) throw new Error(`zip() argument 2 is ${vector.length < row.length ? 'shorter' : 'longer'} than argument 1`);
    let total = 0;
    row.forEach((weight, index) => { total += weight * vector[index]; });
    return total;
  });
}

// merge from solution.py: W + (alpha / r) B A, as a new matrix.
export function merge(weight, loraB, loraA, alpha) {
  const rank = loraA.length;
  const delta = matmul(loraB, loraA);
  if (delta.length !== weight.length || delta[0].length !== weight[0].length) {
    throw new Error(`the adapter is ${delta.length}x${delta[0].length} and the weight is ${weight.length}x${weight[0].length}`);
  }
  const scale = alpha / rank;
  return weight.map((row, i) => row.map((value, j) => value + scale * delta[i][j]));
}

// adapter_forward from solution.py: W x + (alpha / r) B (A x).
export function adapterForward(weight, loraB, loraA, alpha, vector) {
  const base = apply(weight, vector);
  const up = apply(loraB, apply(loraA, vector));
  const scale = alpha / loraA.length;
  return base.map((value, index) => value + scale * up[index]);
}

export function buildTrace(data) {
  const { W: weight, A: a, B: b, alpha, x } = data;
  const rank = a.length;
  const scale = alpha / rank;
  const product = matmul(b, a);
  const merged = merge(weight, b, a, alpha);
  const low = apply(a, x);
  const trace = {
    rank, alpha, scale, product,
    delta: product.map((row) => row.map((value) => scale * value)),
    merged,
    x, base: apply(weight, x), low, up: apply(b, low),
    trained: adapterForward(weight, b, a, alpha, x),
    served: apply(merged, x),
    shipped: apply(merge(weight, b, a, rank), x),
    counts: { adapter: rank * (weight.length + weight[0].length), weight: weight.length * weight[0].length, realAdapter: 8 * (4096 + 4096), realWeight: 4096 * 4096 },
    practice: { recovered: merge(merged, b, a, -alpha) },
  };
  refuse(trace, data);
  return trace;
}

// The inputs the figure can draw truthfully, and only those: a weight of 2 or 3 rows by 2 or 3 columns, with 6 cells
// or more for the product's step; a rank of 1 or 2, so B stands clear of the sign after it; a scale whose part the
// caption can name; every number a whole number of quarters, so floats hold every value exactly (the merged weight
// then gives the adapter's outputs exactly, and W comes back exactly) and two decimals print it exactly; every number
// in a cell no wider than the cell; what shipped giving other outputs than were evaluated; and the lines on the right
// inside the canvas.
export function refuse(trace, data) {
  const fail = (why) => { throw new Error(`this input cannot be drawn truthfully: ${why}`); };
  const rows = data.W.length;
  const columns = data.W[0].length;
  if (![2, 3].includes(rows) || ![2, 3].includes(columns) || rows * columns < 6) fail(`the weight is ${rows}x${columns}; the figure has room for 2 or 3 rows and columns, with 6 cells or more`);
  if (![1, 2].includes(trace.rank)) fail(`an adapter of rank ${trace.rank}; B has room for 1 or 2 columns`);
  if (!PART[trace.scale]) fail(`a scale of ${py(trace.scale)}; the caption names what leaving it out applies at 0.5, 2.0 and 4.0`);
  const cells = [['W', data.W], ['B', data.B], ['A', data.A], ['B A', trace.product], [`${py(trace.scale)} x B A`, trace.delta], ['the merged weight', trace.merged]];
  for (const [name, matrix] of [...cells, ['x', [trace.x]]]) {
    for (const value of matrix.flat()) if (!Number.isInteger(value * 4)) fail(`${name} holds ${value}, not a whole number of quarters`);
  }
  for (const [name, matrix] of cells) {
    for (const value of matrix.flat()) if (f2(value).length * EM * 11 > CELL_W - 4) fail(`${name} holds ${f2(value)}, wider than its cell`);
  }
  if (trace.shipped.every((value, i) => value === trace.served[i])) fail(`for x = ${pyList(trace.x)} what shipped gives the outputs that were evaluated; the caption says it does not`);
  for (const text of [`outputs for x = ${pyList(trace.x)}`, pyList(trace.trained), pyList(trace.shipped)]) {
    if (text.length * EM * 12 > W - 8 - PANEL_X) fail(`the line "${text}", ${text.length} characters, would run past the canvas`);
  }
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The first cell of the product
// is worked slowly, the other eight follow quickly, the product is scaled and
// added to the weight, and the outputs are compared three ways.
const INTRO = 3.4;
const FIRST_CELL = 3.8;
const CELL_AT = 0.4;             // inside the rest-of-the-cells beat: the second cell
const CELL_STEP = 0.45;
const CELLS_TAIL = 0.9;
const ADD = 3.8;
const ROW_AT = 0.5;              // inside the add beat: the first row of the merged weight
const ROW_STEP = 0.8;
const FORWARD = 3.8;
const SHIPPED = 3.6;
const COUNTS = 3.4;
const PRACTICE = 3.2;

export function buildTimeline(trace, data) {
  const beats = [];
  let t = 0;
  const add = (beat, duration) => { beats.push({ ...beat, start: t, duration }); t += duration; };
  const { W: weight, A: a, B: b } = data;
  const shape = (matrix) => `${matrix.length} by ${matrix[0].length}`;
  const cells = trace.product.length * trace.product[0].length;
  add({ kind: 'intro',
    caption: `A frozen ${shape(weight)} weight W and an adapter of rank ${trace.rank}: B is ${shape(b)} and A is ${shape(a)}. Training computes W x + (alpha / r) B (A x). With alpha ${py(trace.alpha)} and rank ${trace.rank} the scale is ${py(trace.scale)}.` }, INTRO);
  const terms = a.map((row, k) => `${f2(b[0][k])} x ${f2(row[0])}`).join(' + ');
  add({ kind: 'cell',
    caption: `The first cell of B A is row 1 of B times column 1 of A: ${terms} = ${f2(trace.product[0][0])}.` }, FIRST_CELL);
  const last = trace.product[trace.product.length - 1];
  add({ kind: 'cells',
    caption: `The other ${cells - 1} cells the same way, each one row of B times one column of A. The last row comes out as ${last.map(f2).join(', ')}.` },
  CELL_AT + (cells - 1) * CELL_STEP + CELLS_TAIL);
  const bottom = weight.length - 1;
  const sums = weight[bottom].map((value, j) => `${f2(value)} ${trace.delta[bottom][j] < 0 ? '-' : '+'} ${f2(Math.abs(trace.delta[bottom][j]))}`).join(', ');
  add({ kind: 'add',
    caption: `Scale B A by ${py(trace.scale)} and add it to W, cell by cell. The last row is ${sums}: ${trace.merged[bottom].map(f2).join(', ')}. The result is a new matrix, and W is untouched.` }, ADD);
  add({ kind: 'forward',
    caption: `For x = ${pyList(trace.x)}, the adapter gave ${pyList(trace.trained)} during training. The merged weight gives ${pyList(trace.served)}: the same outputs, with no adapter left to run.` }, FORWARD);
  add({ kind: 'shipped',
    caption: `What shipped added B A without the scale and gives ${pyList(trace.shipped)}. With a scale of ${py(trace.scale)}, leaving it out applies ${PART[trace.scale]} the adapter, so the served model is not the one that was evaluated.` }, SHIPPED);
  add({ kind: 'counts',
    caption: `An adapter whose B is all zeros changes nothing, which is how training starts. At 4096 by 4096 and rank 8 the adapter trains ${trace.counts.realAdapter} numbers and the weight has ${trace.counts.realWeight}; at ${shape(weight)} it trains ${trace.counts.adapter} against ${trace.counts.weight}.` }, COUNTS);
  add({ kind: 'practice',
    caption: `Practice variation: take the adapter back out, merged - ${py(trace.scale)} B A, so another adapter can be merged in its place. On these numbers W comes back exactly.` }, PRACTICE);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

// Motion, in seconds from the start of a beat. The grids drop in, one after another. For the first cell of the
// product, the row of B and the column of A light up from their starts, a token from each of their numbers travels
// to the cell, and then it is written. Each later cell: the light slides from the cell before, the tokens travel,
// and the cell is written as they arrive. A copy of B A comes down to be scaled, a token from each number of W and
// of the scaled product travels across into each row of the merged weight, and the merged weight's outputs travel
// to the list on the right.
const GRID_AT = 0.2, GRID_STEP = 0.5, GRID_FOR = 0.6;
const LIGHT_AT = 0.2, LIGHT_FOR = 0.6, FIRST_SEND = 1.0, FIRST_FOR = 1.3;
const SLIDE_FOR = 0.15, SEND_AT = 0.15, SEND_FOR = 0.25;      // the tokens leave once the light has arrived
const DESCEND_FOR = 0.5, ROW_SEND_FOR = 0.45, SERVE_AT = 1.0, SERVE_FOR = 0.65;
export const DROP = 8, TOKEN = 8;

// The drawable state at `elapsed` seconds: how many cells of the product are
// filled in and which one is in hand, how many rows of the merged weight are
// written, which output lines are shown, and the caption.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf(kind) ? 1 : (beatIndex === indexOf(kind) ? ramp(local, from, duration) : 0));
  const columns = trace.product[0].length;
  const cells = trace.product.length * columns;

  let filled = 0;               // cells of B A written so far, in reading order
  let inHand = null;            // the cell being computed: its row of B and column of A are lit
  if (beat.kind === 'cell') {
    inHand = 0;
    filled = local >= 2.4 ? 1 : 0;
  } else if (beat.kind === 'cells') {
    const reached = local < CELL_AT ? 0 : Math.min(cells - 1, Math.floor((local - CELL_AT) / CELL_STEP) + 1);
    filled = 1 + reached;
    inHand = reached > 0 && reached < cells - 1 ? reached : (reached === cells - 1 && local < CELL_AT + (cells - 1) * CELL_STEP + 0.3 ? cells - 1 : null);
  } else if (beatIndex > indexOf('cells')) {
    filled = cells;
  }
  const focus = inHand === null ? null : { row: Math.floor(inHand / columns), column: inHand % columns };
  // Where the light stands, and the tokens of the cell in hand on their way to it. A cell's number is drawn once
  // its tokens have arrived: `written` counts the cells drawn with their numbers.
  let light = null;
  let sending = null;
  let written = filled;
  if (beat.kind === 'cell') {
    light = { row: 0, column: 0, grow: ramp(local, LIGHT_AT, LIGHT_FOR) };
    sending = { cell: 0, sent: ramp(local, FIRST_SEND, FIRST_FOR) };
  } else if (beat.kind === 'cells' && focus) {
    const begins = CELL_AT + (inHand - 1) * CELL_STEP;
    const before = { row: Math.floor((inHand - 1) / columns), column: (inHand - 1) % columns };
    const p = ease(ramp(local, begins, SLIDE_FOR));
    light = { row: lerp(before.row, focus.row, p), column: lerp(before.column, focus.column, p), grow: 1 };
    sending = { cell: inHand, sent: ramp(local, begins + SEND_AT, SEND_FOR) };
    if (sending.sent < 1) written = filled - 1;
  }

  let rows = 0;                 // rows of the merged weight written so far
  if (beat.kind === 'add') rows = local < ROW_AT ? 0 : Math.min(trace.merged.length, Math.floor((local - ROW_AT) / ROW_STEP) + 1);
  else if (beatIndex > indexOf('add')) rows = trace.merged.length;

  const after = (kind) => beatIndex > indexOf(kind);
  const grids = [0, 1, 2].map((g) => (beat.kind === 'intro' ? ramp(local, GRID_AT + g * GRID_STEP, GRID_FOR) : 1));
  const descend = beat.kind === 'add' ? ramp(local, 0, DESCEND_FOR) : (after('add') ? 1 : 0);
  const rowSends = trace.merged.map((unused, i) => (beat.kind === 'add' ? ramp(local, ROW_AT + i * ROW_STEP, ROW_SEND_FOR) : (after('add') ? 1 : 0)));
  const rowsWritten = rowSends.filter((sent) => sent >= 1).length;
  const serve = beat.kind === 'forward' ? ramp(local, SERVE_AT, SERVE_FOR) : (after('forward') ? 1 : 0);

  return { t, beatIndex, beat: beat.kind, caption: beat.caption, data, trace,
    grids, light, sending, written, descend, rowSends, rowsWritten, serve,
    fade: beat.kind === 'intro' ? ramp(local, 0.2, 0.8) : 1, filled, focus, rows,
    lower: beatIndex >= indexOf('add') ? (beat.kind === 'add' ? ramp(local, 0, 0.4) : 1) : 0,
    trained: state('forward', 0.5, 0.4), served: state('forward', 1.7, 0.4),
    shipped: state('shipped', 0.6, 0.4), counts: state('counts', 0.5, 0.4),
    practice: finished ? 1 : state('practice', 0.6, 0.5), finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', LINE = '#232c40', BG = '#0d1119';
const BLUE = '#5da2ff', GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
export const LEFT = 28;
export const CELL_W = 46, CELL_H = 28;
export const TOP_Y = 96, LOW_Y = 262;
export const B_X = 60, A_X = 196, BA_X = 386;          // the product row
export const W_X = 60, DELTA_X = 266, MERGED_X = 472;  // the sum row
export const PANEL_X = 650;
export const CHAR = 7.2;                               // one character of the 12 px lines on the right
export const COLOR = { ink: INK, line: LINE, blue: BLUE, green: GREEN, amber: AMBER, red: RED };
// Where things stand: the middle of a cell of a grid, how far A sits below B, the place a token of an output
// leaves the merged weight from, and the middle of each number of the served output line.
export const cellCenter = (x, y, i, j) => [x + j * CELL_W + CELL_W / 2, y + i * CELL_H + CELL_H / 2];
export const offsetOfA = (data) => ((data.B.length - data.A.length) * CELL_H) / 2;
export const servedFrom = (trace, i) => [MERGED_X + trace.merged[0].length * CELL_W + 8, LOW_Y + i * CELL_H + CELL_H / 2];
export function servedTargets(trace) {
  let at = 0;
  return trace.served.map((value) => {
    const text = py(value);
    const middle = PANEL_X + (at + text.length / 2) * CHAR;
    at += text.length + 2;
    return [middle, TOP_Y + 64 + 13];
  });
}
const drop = (p) => DROP * (1 - ease(p));
const signY = (top, rows) => top + (rows * CELL_H) / 2 + 4;   // a 13 px sign's baseline, level with a grid's middle

// One matrix as a grid. `shown` limits how many cells (in reading order) carry
// their numbers; a lit row or column marks what the cell in hand is made from.
function drawMatrix(ctx, x, y, matrix, options = {}) {
  const { shown = Infinity, litRow = null, litColumn = null, litCell = null, color = INK, alpha = 1 } = options;
  if (alpha <= 0) return;
  const columns = matrix[0].length;
  matrix.forEach((row, i) => row.forEach((value, j) => {
    const cx = x + j * CELL_W;
    const cy = y + i * CELL_H;
    ctx.globalAlpha = alpha;
    if (litRow === i || litColumn === j) {
      ctx.fillStyle = litRow === i ? BLUE : AMBER;
      ctx.globalAlpha = alpha * 0.22;
      ctx.fillRect(cx, cy, CELL_W, CELL_H);
      ctx.globalAlpha = alpha;
    }
    ctx.strokeStyle = litCell && litCell.row === i && litCell.column === j ? INK : LINE;
    ctx.strokeRect(cx + 0.5, cy + 0.5, CELL_W - 1, CELL_H - 1);
    if (i * columns + j < shown) {
      ctx.font = `11px ${MONO}`;
      ctx.textAlign = 'center';
      ctx.fillStyle = color;
      ctx.fillText(f2(value), cx + CELL_W / 2, cy + 18);
    }
  }));
  ctx.globalAlpha = 1;
}

function label(ctx, text, x, y, color = DIM, size = 10.5) {
  ctx.font = `${size}px ${MONO}`;
  ctx.textAlign = 'left';
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

export function drawScene(ctx, scene) {
  const { data, trace } = scene;
  ctx.globalAlpha = 1;
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = 'alphabetic';
  ctx.lineWidth = 1;
  label(ctx, 'merge a low-rank adapter: W + (alpha / r) B A', LEFT, 36, INK, 13);

  // The product row: B times A is B A.
  const offsetA = offsetOfA(data);
  label(ctx, `B  ${data.B.length}x${data.B[0].length}`, B_X, TOP_Y - 10);
  label(ctx, `A  ${data.A.length}x${data.A[0].length}`, A_X, TOP_Y - 10);
  label(ctx, `B A  ${trace.product.length}x${trace.product[0].length}`, BA_X, TOP_Y - 10);
  // The light: the row of B in hand in blue and the column of A in amber. For the first cell they light up from
  // their starts; after that they slide from the cell before to the cell in hand.
  if (scene.light && scene.light.grow > 0) {
    const { row, column, grow } = scene.light;
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = BLUE;
    ctx.fillRect(B_X, TOP_Y + row * CELL_H, data.B[0].length * CELL_W * ease(grow), CELL_H);
    ctx.fillStyle = AMBER;
    ctx.fillRect(A_X + column * CELL_W, TOP_Y + offsetA, CELL_W, data.A.length * CELL_H * ease(grow));
    ctx.globalAlpha = 1;
  }
  const [gridB, gridA, gridBA] = scene.grids;
  drawMatrix(ctx, B_X, TOP_Y - drop(gridB), data.B, { alpha: gridB });
  drawMatrix(ctx, A_X, TOP_Y + offsetA - drop(gridA), data.A, { alpha: gridA });
  drawMatrix(ctx, BA_X, TOP_Y - drop(gridBA), trace.product, { shown: scene.written, litCell: scene.focus, alpha: gridBA });
  // A token from each number of the row of B and of the column of A travels to the cell in hand.
  if (scene.sending && scene.sending.sent > 0 && scene.sending.sent < 1) {
    const { cell, sent } = scene.sending;
    const columns = trace.product[0].length;
    const to = cellCenter(BA_X, TOP_Y, Math.floor(cell / columns), cell % columns);
    const e = ease(sent);
    data.A.forEach((unused, k) => {
      for (const [from, color] of [[cellCenter(B_X, TOP_Y, Math.floor(cell / columns), k), BLUE], [cellCenter(A_X, TOP_Y + offsetA, k, cell % columns), AMBER]]) {
        ctx.fillStyle = color;
        ctx.fillRect(lerp(from[0], to[0], e) - TOKEN / 2, lerp(from[1], to[1], e) - TOKEN / 2, TOKEN, TOKEN);
      }
    });
  }
  label(ctx, 'x', A_X - 26, signY(TOP_Y, data.B.length), DIM, 13);
  label(ctx, '=', BA_X - 34, signY(TOP_Y, data.B.length), DIM, 13);
  label(ctx, 'a cell of B A: one row of B times one column of A', B_X, TOP_Y + data.B.length * CELL_H + 22);

  // The sum row: W plus the scaled product is the merged weight.
  if (scene.lower > 0) {
    const columns = trace.merged[0].length;
    label(ctx, `W  ${data.W.length}x${data.W[0].length}, frozen`, W_X, LOW_Y - 10);
    label(ctx, `${py(trace.scale)} x B A`, DELTA_X, LOW_Y - 10);
    label(ctx, 'merged weight', MERGED_X, LOW_Y - 10);
    const fall = drop(scene.lower);
    drawMatrix(ctx, W_X, LOW_Y - fall, data.W, { alpha: scene.lower });
    // The scaled product: a copy of B A comes down from the top row, and is scaled as it lands.
    const e = ease(scene.descend);
    drawMatrix(ctx, lerp(BA_X, DELTA_X, e), lerp(TOP_Y, LOW_Y, e), scene.descend < 1 ? trace.product : trace.delta);
    drawMatrix(ctx, MERGED_X, LOW_Y - fall, trace.merged, { shown: scene.rowsWritten * columns, color: GREEN, alpha: scene.lower });
    ctx.globalAlpha = scene.lower;
    label(ctx, '+', DELTA_X - 34, signY(LOW_Y, data.W.length), DIM, 13);
    label(ctx, '=', MERGED_X - 34, signY(LOW_Y, data.W.length), DIM, 13);
    ctx.globalAlpha = 1;
    // Each row of the merged weight: a token from each number of W and of the scaled product travels across into
    // it, and the two meet at the cell they add up to.
    scene.rowSends.forEach((sent, i) => {
      if (!(sent > 0 && sent < 1)) return;
      const p = ease(sent);
      for (let j = 0; j < columns; j += 1) {
        const to = cellCenter(MERGED_X, LOW_Y, i, j);
        for (const x of [W_X, DELTA_X]) {
          const from = cellCenter(x, LOW_Y, i, j);
          ctx.fillStyle = GREEN;
          ctx.fillRect(lerp(from[0], to[0], p) - TOKEN / 2, lerp(from[1], to[1], p) - TOKEN / 2, TOKEN, TOKEN);
        }
      }
    });
  }

  // The outputs, three ways.
  const line = (alpha, y, color, title, text) => {
    if (alpha <= 0) return;
    const fall = drop(alpha);                                   // each line drops into its place
    ctx.globalAlpha = alpha;
    label(ctx, title, PANEL_X, y - fall);
    label(ctx, text, PANEL_X, y + 17 - fall, color, 12);
    ctx.globalAlpha = 1;
  };
  // A token from each row of the merged weight travels to its number in the output of the merged weight.
  if (scene.serve > 0 && scene.serve < 1) {
    const e = ease(scene.serve);
    servedTargets(trace).forEach((to, i) => {
      const from = servedFrom(trace, i);
      ctx.fillStyle = GREEN;
      ctx.fillRect(lerp(from[0], to[0], e) - TOKEN / 2, lerp(from[1], to[1], e) - TOKEN / 2, TOKEN, TOKEN);
    });
  }
  label(ctx, `outputs for x = ${pyList(trace.x)}`, PANEL_X, TOP_Y - 10, INK, 12);
  line(scene.trained, TOP_Y + 20, INK, 'the adapter during training', pyList(trace.trained));
  line(scene.served, TOP_Y + 64, GREEN, 'the merged weight', pyList(trace.served));
  line(scene.shipped, TOP_Y + 108, RED, 'what shipped: W + B A', pyList(trace.shipped));
  line(scene.counts, LOW_Y + 6, INK, 'with B all zeros', 'the merged weight is W');
  line(scene.counts, LOW_Y + 50, INK, 'trained at 4096x4096, rank 8', `${trace.counts.realAdapter} of ${trace.counts.realWeight}`);
  if (scene.practice > 0) {
    ctx.globalAlpha = scene.practice;
    label(ctx, `practice: merged - ${py(trace.scale)} x B A gives W back, to switch adapters`, LEFT, 418 - drop(scene.practice), AMBER);
    ctx.globalAlpha = 1;
  }
  // The key.
  ctx.fillStyle = BLUE; ctx.fillRect(LEFT, 458, 10, 10);
  label(ctx, 'the row of B in hand', LEFT + 16, 467);
  ctx.fillStyle = AMBER; ctx.fillRect(196, 458, 10, 10);
  label(ctx, 'the column of A in hand', 212, 467);
  ctx.fillStyle = GREEN; ctx.fillRect(388, 458, 10, 10);
  label(ctx, 'the merged weight and its outputs', 404, 467);
  ctx.fillStyle = RED; ctx.fillRect(640, 458, 10, 10);
  label(ctx, 'what shipped', 656, 467);
  ctx.globalAlpha = 1;
}
