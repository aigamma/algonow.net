// The lesson's animation, without a DOM: the same targeted, estimate_shipped,
// adapter_size, and count as solution.py (and the rank_of of the practice
// answer), run on the same ten layers (python/fixtures/layers.json), recorded
// as a trace, laid out on a reading-pace timeline, and turned into a drawable
// scene for any moment. Tests compare the trace with
// python/fixtures/expected-trace.json, which the Python suite derives from the
// real functions, so the picture cannot drift.

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// targeted: the kind of a layer is the last part of its name.
export const targeted = (name, targets) => targets.includes(name.split('.').pop());

// estimate_shipped: two times the rank times the hidden width for each layer that gets an adapter.
export function estimateShipped(layers, targets, rank, hidden) {
  let count = 0;
  for (const [name] of layers) if (targeted(name, targets)) count += 1;
  return 2 * rank * hidden * count;
}

// adapter_size: a matrix of rank by columns, and one of rows by rank.
export const adapterSize = (rows, columns, rank) => rank * (rows + columns);

// rank_of, from the practice answer: the rank that is set for the kind of a layer, and the default when none is.
export const rankOf = (name, ranks, fallback) => (name.split('.').pop() in ranks ? ranks[name.split('.').pop()] : fallback);

// count: the parameters of the model, of its adapters, and the size of each adapter by the name of its layer.
export function count(layers, targets, rank, ranks = {}) {
  let base = 0;
  let adapters = 0;
  const sizes = {};
  for (const [name, rows, columns] of layers) {
    base += rows * columns;
    if (targeted(name, targets)) {
      sizes[name] = adapterSize(rows, columns, rankOf(name, ranks, rank));
      adapters += sizes[name];
    }
  }
  return [base, adapters, sizes];
}

const rounded = (value, places) => Math.round(value * 10 ** places) / 10 ** places;

export function buildTrace(data) {
  const { rank, hidden, targets, layers, practice } = data;
  const [base, adapters, sizes] = count(layers, targets, rank);
  const guess = estimateShipped(layers, targets, rank, hidden);
  const [, practiceAdapters, practiceSizes] = count(layers, targets, rank, practice.ranks);
  const largest = Object.keys(sizes).reduce((best, name) => (sizes[name] > sizes[best] ? name : best));
  return {
    rank,
    hidden,
    layers: layers.map(([name, rows, columns]) => ({ name, rows, columns, adapter: name in sizes ? sizes[name] : null })),
    base,
    assumed: 2 * rank * hidden,
    shipped: { parameters: guess, percent: rounded(100 * guess / base, 2) },
    rule: { parameters: adapters, percent: rounded(100 * adapters / base, 2) },
    largest: { name: largest, parameters: sizes[largest], percent: Math.round(100 * sizes[largest] / adapters) },
    practice: { rank: practice.ranks.head, head: practiceSizes.head, parameters: practiceAdapters, percent: rounded(100 * practiceAdapters / base, 2) },
  };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The layers, the estimate that
// shipped, the square layers, the wide ones, the head, the totals, and the
// practice variation.
const DURATION = { intro: 4.2, shipped: 4.4, square: 4.2, wide: 4.4, head: 4.6, totals: 4.4, practice: 4.4 };

// Which step shows the counted adapter of a layer: square layers first, then the other layers of the blocks, then the largest.
export function stepOf(layer, trace) {
  if (layer.adapter === null) return null;
  if (layer.name === trace.largest.name) return 'head';
  return layer.adapter === trace.assumed ? 'square' : 'wide';
}

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const n = (value) => value.toLocaleString('en-US');
  const withAdapter = trace.layers.filter((layer) => layer.adapter !== null);
  const square = withAdapter.filter((layer) => stepOf(layer, trace) === 'square');
  const wide = withAdapter.filter((layer) => stepOf(layer, trace) === 'wide');
  const head = trace.layers.find((layer) => layer.name === trace.largest.name);
  push('intro', `${trace.layers.length} layers of a small model, each with its shape. An adapter of rank ${trace.rank} adds ${trace.rank} times its rows and columns together.`);
  push('shipped', `As shipped, the plan took 2 times the rank times the hidden width, ${n(trace.assumed)}, for each of the ${withAdapter.length} layers: ${n(trace.shipped.parameters)} in all.`);
  push('square', `For the ${square.length} square layers, ${square[0].rows} by ${square[0].columns}, that is exactly right: ${n(square[0].adapter)} each.`);
  push('wide', `The ${wide.length} layers of ${wide[0].rows} by ${wide[0].columns}, or the other way round, have adapters of ${n(wide[0].adapter)}: two and a half times the estimate.`);
  push('head', `The ${head.name} is ${n(head.rows)} by ${head.columns}. Its adapter has ${n(head.adapter)} parameters, about ${Math.round(head.adapter / trace.assumed)} times the estimate for a layer.`);
  push('totals', `Counted layer by layer: ${n(trace.rule.parameters)} parameters to train, ${trace.rule.percent.toFixed(2)} percent of the model, where the plan said ${n(trace.shipped.parameters)} and ${trace.shipped.percent.toFixed(2)} percent.`);
  push('practice', `Practice variation: a rank of ${trace.practice.rank} for the ${head.name}. Its adapter shrinks to ${n(trace.practice.head)} parameters, and all adapters together to ${n(trace.practice.parameters)}.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ramp = (t, from, duration) => clamp01((t - from) / duration);

// The drawable state at `elapsed` seconds: how many layers are listed, how far each bar has grown, and the caption.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf(kind) ? 1 : (beatIndex === indexOf(kind) ? ramp(local, from, duration) : 0));
  const grown = { square: state('square', 0.5, 1.2), wide: state('wide', 0.5, 1.4), head: state('head', 0.5, 2.2) };
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, rank: trace.rank, assumed: trace.assumed, shipped: trace.shipped, rule: trace.rule,
    largest: trace.largest, practice: trace.practice,
    layers: trace.layers.map((layer) => ({ ...layer, counted: layer.adapter === null ? 0 : grown[stepOf(layer, trace)] })),
    listed: state('intro', 0.4, 1.6) * trace.layers.length,
    estimate: state('shipped', 0.5, 1.2),
    shippedLine: state('shipped', 2.4, 0.5),
    ruleLine: state('totals', 0.6, 0.5),
    largestLine: state('totals', 1.6, 0.5),
    practiceLine: state('practice', 0.6, 0.5),
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
export const LEFT = 28, SHAPE_X = 150, BAR_X = 270, BAR_FULL = 520, ROW_TOP = 82, ROW = 24;
export const rowY = (place) => ROW_TOP + place * ROW;

function label(ctx, text, x, y, color = DIM, size = 10.5, align = 'left') {
  ctx.font = `${size}px ${MONO}`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

export function drawScene(ctx, scene) {
  ctx.globalAlpha = 1;
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = 'alphabetic';
  ctx.lineWidth = 1;
  const n = (value) => value.toLocaleString('en-US');
  const say = (alpha, text, x, y, color, size = 10.5, align = 'left') => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    label(ctx, text, x, y, color, size, align);
    ctx.globalAlpha = 1;
  };
  const widthOf = (parameters) => BAR_FULL * parameters / scene.largest.parameters;
  label(ctx, 'ten layers, and the adapter that each one gets: estimated, and counted', LEFT, 30, INK, 13);
  label(ctx, 'layer', LEFT, 68, DIM);
  label(ctx, 'rows x columns', SHAPE_X, 68, DIM);
  label(ctx, 'parameters of its adapter', BAR_X, 68, DIM);

  scene.layers.forEach((layer, place) => {
    const shown = clamp01(scene.listed - place);
    if (shown <= 0) return;
    const y = rowY(place);
    ctx.globalAlpha = shown;
    label(ctx, layer.name, LEFT, y + 15, INK);
    label(ctx, `${layer.rows} x ${layer.columns}`, SHAPE_X, y + 15, DIM);
    ctx.globalAlpha = 1;
    if (layer.adapter === null) {
      say(shown, 'no adapter', BAR_X, y + 15, DIM);
      return;
    }
    // The estimate: the same for every layer. The count: from the shape of this one.
    if (scene.estimate > 0) {
      ctx.globalAlpha = scene.estimate;
      ctx.fillStyle = RED;
      ctx.fillRect(BAR_X, y + 4, widthOf(scene.assumed), 4);
      ctx.globalAlpha = 1;
    }
    if (layer.counted > 0) {
      ctx.fillStyle = GREEN;
      ctx.fillRect(BAR_X, y + 10, widthOf(layer.adapter) * layer.counted, 8);
      if (layer.counted >= 1) label(ctx, n(layer.adapter), BAR_X + widthOf(layer.adapter) + 8, y + 18, GREEN);
    } else say(scene.estimate, n(scene.assumed), BAR_X + widthOf(scene.assumed) + 8, y + 12, RED);
  });

  const { shipped, rule, largest, practice } = scene;
  const count = scene.layers.filter((layer) => layer.adapter !== null).length;
  say(scene.shippedLine, `as shipped, the same ${n(scene.assumed)} for each of ${count} layers: ${n(shipped.parameters)} parameters, ${shipped.percent.toFixed(2)} percent of the model`, LEFT, 352, RED);
  say(scene.ruleLine, `counted layer by layer: ${n(rule.parameters)} parameters, ${rule.percent.toFixed(2)} percent of the model`, LEFT, 370, GREEN);
  say(scene.largestLine, `the adapter of the ${largest.name} alone is ${n(largest.parameters)}: ${largest.percent} percent of them`, LEFT, 388, INK);
  say(scene.practiceLine, `practice: with a rank of ${practice.rank} for the ${largest.name}, ${n(practice.parameters)} parameters, ${practice.percent.toFixed(2)} percent of the model`, LEFT, 406, AMBER);

  // The key.
  let x = LEFT;
  ctx.fillStyle = RED; ctx.fillRect(x, 458, 18, 4);
  label(ctx, 'the estimate for a layer', x + 26, 464);
  x += 220;
  ctx.fillStyle = GREEN; ctx.fillRect(x, 456, 18, 8);
  label(ctx, 'its adapter, counted from its shape', x + 26, 464);
  ctx.globalAlpha = 1;
}
