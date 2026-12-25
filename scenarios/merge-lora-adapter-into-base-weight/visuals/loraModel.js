// The lesson's animation, without a DOM: the same matmul, apply, merge, and
// adapter_forward as solution.py (and the practice answer's unmerge), run on
// the same matrices (python/fixtures/matrices.json), recorded as a trace, laid
// out on a reading-pace timeline, and turned into a drawable scene for any
// moment. Tests compare the trace with python/fixtures/expected-trace.json,
// which the Python suite derives from the real functions, so the picture
// cannot drift.

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

const f2 = (x) => x.toFixed(2);
// A number the way Python prints a float: 11.0, -0.5, -0.75.
const py = (x) => (Number.isInteger(x) ? x.toFixed(1) : String(x));
const pyList = (values) => values.map(py).join(', ');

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
  return {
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
    caption: `What shipped added B A without the scale and gives ${pyList(trace.shipped)}. With a scale of ${py(trace.scale)}, leaving it out applies ${trace.scale === 2 ? 'half' : `1 part in ${py(trace.scale)}`} of the adapter, so the served model is not the one that was evaluated.` }, SHIPPED);
  add({ kind: 'counts',
    caption: `An adapter whose B is all zeros changes nothing, which is how training starts. At 4096 by 4096 and rank 8 the adapter trains ${trace.counts.realAdapter} numbers and the weight has ${trace.counts.realWeight}; at ${shape(weight)} it trains ${trace.counts.adapter} against ${trace.counts.weight}.` }, COUNTS);
  add({ kind: 'practice',
    caption: `Practice variation: take the adapter back out, merged - ${py(trace.scale)} B A, so another adapter can be merged in its place. On these numbers W comes back exactly.` }, PRACTICE);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ramp = (t, from, duration) => clamp01((t - from) / duration);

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

  let rows = 0;                 // rows of the merged weight written so far
  if (beat.kind === 'add') rows = local < ROW_AT ? 0 : Math.min(trace.merged.length, Math.floor((local - ROW_AT) / ROW_STEP) + 1);
  else if (beatIndex > indexOf('add')) rows = trace.merged.length;

  return { t, beatIndex, beat: beat.kind, caption: beat.caption, data, trace,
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
const LEFT = 28;
const CELL_W = 46, CELL_H = 28;
const TOP_Y = 96, LOW_Y = 262;
const B_X = 60, A_X = 196, BA_X = 386;                 // the product row
const W_X = 60, DELTA_X = 266, MERGED_X = 472;         // the sum row
const PANEL_X = 650;

// One matrix as a grid. `shown` limits how many cells (in reading order) carry
// their numbers; a lit row or column marks what the cell in hand is made from.
function drawMatrix(ctx, x, y, matrix, options = {}) {
  const { shown = Infinity, litRow = null, litColumn = null, litCell = null, color = INK, alpha = 1 } = options;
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
  const offsetA = ((data.B.length - data.A.length) * CELL_H) / 2;
  label(ctx, `B  ${data.B.length}x${data.B[0].length}`, B_X, TOP_Y - 10);
  label(ctx, `A  ${data.A.length}x${data.A[0].length}`, A_X, TOP_Y - 10);
  label(ctx, `B A  ${trace.product.length}x${trace.product[0].length}`, BA_X, TOP_Y - 10);
  drawMatrix(ctx, B_X, TOP_Y, data.B, { litRow: scene.focus ? scene.focus.row : null, alpha: scene.fade });
  drawMatrix(ctx, A_X, TOP_Y + offsetA, data.A, { litColumn: scene.focus ? scene.focus.column : null, alpha: scene.fade });
  drawMatrix(ctx, BA_X, TOP_Y, trace.product, { shown: scene.filled, litCell: scene.focus, alpha: scene.fade });
  label(ctx, 'x', A_X - 26, TOP_Y + 46, DIM, 13);
  label(ctx, '=', BA_X - 34, TOP_Y + 46, DIM, 13);
  label(ctx, 'a cell of B A: one row of B times one column of A', B_X, TOP_Y + data.B.length * CELL_H + 22);

  // The sum row: W plus the scaled product is the merged weight.
  if (scene.lower > 0) {
    const columns = trace.merged[0].length;
    label(ctx, `W  ${data.W.length}x${data.W[0].length}, frozen`, W_X, LOW_Y - 10);
    label(ctx, `${py(trace.scale)} x B A`, DELTA_X, LOW_Y - 10);
    label(ctx, 'merged weight', MERGED_X, LOW_Y - 10);
    drawMatrix(ctx, W_X, LOW_Y, data.W, { alpha: scene.lower });
    drawMatrix(ctx, DELTA_X, LOW_Y, trace.delta, { alpha: scene.lower });
    drawMatrix(ctx, MERGED_X, LOW_Y, trace.merged, { shown: scene.rows * columns, color: GREEN, alpha: scene.lower });
    ctx.globalAlpha = scene.lower;
    label(ctx, '+', DELTA_X - 34, LOW_Y + 46, DIM, 13);
    label(ctx, '=', MERGED_X - 34, LOW_Y + 46, DIM, 13);
    ctx.globalAlpha = 1;
  }

  // The outputs, three ways.
  const line = (alpha, y, color, title, text) => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    label(ctx, title, PANEL_X, y);
    label(ctx, text, PANEL_X, y + 17, color, 12);
    ctx.globalAlpha = 1;
  };
  label(ctx, `outputs for x = ${pyList(trace.x)}`, PANEL_X, TOP_Y - 10, INK, 12);
  line(scene.trained, TOP_Y + 20, INK, 'the adapter during training', pyList(trace.trained));
  line(scene.served, TOP_Y + 64, GREEN, 'the merged weight', pyList(trace.served));
  line(scene.shipped, TOP_Y + 108, RED, 'what shipped: W + B A', pyList(trace.shipped));
  line(scene.counts, LOW_Y + 6, INK, 'with B all zeros', 'the merged weight is W');
  line(scene.counts, LOW_Y + 50, INK, 'trained at 4096x4096, rank 8', `${trace.counts.realAdapter} of ${trace.counts.realWeight}`);
  if (scene.practice > 0) {
    ctx.globalAlpha = scene.practice;
    label(ctx, `practice: merged - ${py(trace.scale)} x B A gives W back, to switch adapters`, LEFT, 418, AMBER);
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
