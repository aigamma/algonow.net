// The lesson's animation, without a DOM: the same targeted, estimate_shipped,
// adapter_size, and count as solution.py (and the rank_of of the practice
// answer), run on the same ten layers (python/fixtures/layers.json), recorded
// as a trace, laid out on a reading-pace timeline, and turned into a drawable
// scene for any moment. Tests compare the trace with
// python/fixtures/expected-trace.json, which the Python suite derives from the
// real functions, so the picture cannot drift.

import { clamp01, ease, ramp } from '../../../src/viz/lessonMotion.js';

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

// How the figure moves: the rows drop into place one after another, and a ring closes on the column of shapes. The
// red estimate grows beside every layer at once, the same length each time, and a ring marks its total. In each
// counting step the green bars grow as before, each value drops in when its bar has arrived, and rings close on the
// rows just counted, one after another. The lines at the bottom rise in; rings mark the two totals and the share of
// the head, and in the practice the rank, the shorter adapter of the head, and the new total.
export const DROP = 8, CLOSE_IN = 6, RING_CLOSE = 0.3, RING_FADE = 0.4;
const ROW_IN = 0.4, VALUE_IN = 0.3;
const SHAPES_RING_AT = 2.5, SHAPES_RING_GONE_AT = 3.4;
const TOTAL_RING_AT = 3.0, TOTAL_RING_GONE_AT = 3.9;
const ROW_RING_AFTER = 0.2, ROW_RING_EACH = 0.25;
const TOTALS_RULE_AT = 1.2, TOTALS_SHIPPED_AT = 1.5, TOTALS_HEAD_AT = 2.3, TOTALS_GONE_AT = 3.6;
const PRACTICE_RANK_AT = 1.3, PRACTICE_HEAD_AT = 1.7, PRACTICE_TOTAL_AT = 2.1, PRACTICE_GONE_AT = 3.2;
// When the green bars of each counting step grow: from, and for how long.
const GROW = { square: [0.5, 1.2], wide: [0.5, 1.4], head: [0.5, 2.2] };
const thousands = (value) => value.toLocaleString('en-US');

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
  const grown = { square: state('square', ...GROW.square), wide: state('wide', ...GROW.wide), head: state('head', ...GROW.head) };
  // Each value drops in once its bar has arrived.
  const valueIn = Object.fromEntries(Object.entries(GROW).map(([step, [from, duration]]) => [step, state(step, from + duration, VALUE_IN)]));

  // The rings of this beat, each closing in and then fading before the beat ends.
  const ring = (spec, at, goneAt) => ({ ...spec, close: ramp(local, at, RING_CLOSE), gone: ramp(local, goneAt, RING_FADE) });
  const headPlace = trace.layers.findIndex((layer) => layer.name === trace.largest.name);
  const rings = [];
  if (beat.kind === 'intro') rings.push(ring({ kind: 'shapes', color: 'ink' }, SHAPES_RING_AT, SHAPES_RING_GONE_AT));
  if (beat.kind === 'shipped') rings.push(ring({ kind: 'part', line: 'shipped', part: `${thousands(trace.shipped.parameters)} parameters`, color: 'red' }, TOTAL_RING_AT, TOTAL_RING_GONE_AT));
  if (beat.kind in GROW) {
    const [from, duration] = GROW[beat.kind];
    const places = trace.layers.map((layer, place) => place).filter((place) => stepOf(trace.layers[place], trace) === beat.kind);
    places.forEach((place, k) => rings.push(ring({ kind: 'row', place, color: beat.kind === 'square' ? 'green' : 'ink' },
      from + duration + ROW_RING_AFTER + k * ROW_RING_EACH, beat.duration - RING_FADE - 0.2)));
  }
  if (beat.kind === 'totals') {
    rings.push(ring({ kind: 'part', line: 'rule', part: `${thousands(trace.rule.parameters)} parameters`, color: 'green' }, TOTALS_RULE_AT, TOTALS_GONE_AT));
    rings.push(ring({ kind: 'part', line: 'shipped', part: `${thousands(trace.shipped.parameters)} parameters`, color: 'red' }, TOTALS_SHIPPED_AT, TOTALS_GONE_AT));
    rings.push(ring({ kind: 'value', place: headPlace, color: 'ink' }, TOTALS_HEAD_AT, TOTALS_GONE_AT));
  }
  if (beat.kind === 'practice') {
    rings.push(ring({ kind: 'part', line: 'practice', part: `a rank of ${trace.practice.rank}`, color: 'amber' }, PRACTICE_RANK_AT, PRACTICE_GONE_AT));
    rings.push(ring({ kind: 'practiceHead', place: headPlace, color: 'amber' }, PRACTICE_HEAD_AT, PRACTICE_GONE_AT));
    rings.push(ring({ kind: 'part', line: 'practice', part: `${thousands(trace.practice.parameters)} parameters`, color: 'amber' }, PRACTICE_TOTAL_AT, PRACTICE_GONE_AT));
  }
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, rank: trace.rank, assumed: trace.assumed, shipped: trace.shipped, rule: trace.rule,
    largest: trace.largest, practice: trace.practice,
    layers: trace.layers.map((layer) => ({ ...layer, counted: layer.adapter === null ? 0 : grown[stepOf(layer, trace)], valueIn: layer.adapter === null ? 0 : valueIn[stepOf(layer, trace)] })),
    listed: state('intro', 0.4, 1.6) * trace.layers.length,
    rowsIn: trace.layers.map((layer, place) => state('intro', 0.4 + (1.6 * place) / trace.layers.length, ROW_IN)),
    rings,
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
export const COLOR = { ink: INK, dim: DIM, green: GREEN, amber: AMBER, red: RED };
export const LINE_Y = { shipped: 352, rule: 370, largest: 388, practice: 406 };
// The lines at the bottom, as drawScene writes them.
export function lineText(scene, which) {
  const { shipped, rule, largest, practice } = scene;
  const count = scene.layers.filter((layer) => layer.adapter !== null).length;
  if (which === 'shipped') return `as shipped, the same ${thousands(scene.assumed)} for each of ${count} layers: ${thousands(shipped.parameters)} parameters, ${shipped.percent.toFixed(2)} percent of the model`;
  if (which === 'rule') return `counted layer by layer: ${thousands(rule.parameters)} parameters, ${rule.percent.toFixed(2)} percent of the model`;
  if (which === 'largest') return `the adapter of the ${largest.name} alone is ${thousands(largest.parameters)}: ${largest.percent} percent of them`;
  return `practice: with a rank of ${practice.rank} for the ${largest.name}, ${thousands(practice.parameters)} parameters, ${practice.percent.toFixed(2)} percent of the model`;
}
// How far a thing that comes in still is from its place.
const away = (value) => DROP * (1 - ease(value));
// How far a box that closes in still stands outside its place.
const outside = (value) => CLOSE_IN * (1 - ease(value));
const textWidth = (ctx, text) => {
  const measured = ctx.measureText(text);
  return measured && measured.width ? measured.width : text.length * 6.3;
};
export const barWidth = (scene, parameters) => BAR_FULL * parameters / scene.largest.parameters;
const textBox = (ctx, x, y, text) => [x - 4, y - 11, textWidth(ctx, text) + 8, 15];
// The box a ring closes in on: the column of shapes, a counted row from its shape to its value, a value, the part of
// the head's bar that a rank of four would keep, or a part of a line at the bottom.
export function ringBox(ctx, scene, ring) {
  ctx.font = `10.5px ${MONO}`;
  if (ring.kind === 'shapes') {
    const widest = Math.max(...scene.layers.map((layer) => textWidth(ctx, `${layer.rows} x ${layer.columns}`)));
    return [SHAPE_X - 6, rowY(0) + 3, widest + 12, rowY(scene.layers.length - 1) + 18 - rowY(0)];
  }
  if (ring.kind === 'row' || ring.kind === 'value') {
    const layer = scene.layers[ring.place];
    const x = BAR_X + barWidth(scene, layer.adapter) + 8;
    if (ring.kind === 'value') return textBox(ctx, x, rowY(ring.place) + 18, thousands(layer.adapter));
    return [SHAPE_X - 4, rowY(ring.place) + 2, x + textWidth(ctx, thousands(layer.adapter)) + 8 - SHAPE_X, 20];
  }
  if (ring.kind === 'practiceHead') return [BAR_X - 3, rowY(ring.place) + 1, barWidth(scene, scene.practice.head) + 6, 20];
  const line = lineText(scene, ring.line);
  return textBox(ctx, LEFT + textWidth(ctx, line.slice(0, line.indexOf(ring.part))), LINE_Y[ring.line], ring.part);
}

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
    const y = rowY(place) - away(scene.rowsIn[place]);     // the row drops into place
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
      ctx.fillRect(BAR_X, y + 4, widthOf(scene.assumed) * ease(scene.estimate), 4);     // the estimate grows, the same for every layer
      ctx.globalAlpha = 1;
    }
    if (layer.counted > 0) {
      ctx.fillStyle = GREEN;
      ctx.fillRect(BAR_X, y + 10, widthOf(layer.adapter) * layer.counted, 8);
      if (layer.counted >= 1) say(layer.valueIn, n(layer.adapter), BAR_X + widthOf(layer.adapter) + 8, y + 18 - away(layer.valueIn), GREEN);
    } else say(scene.estimate, n(scene.assumed), BAR_X + widthOf(scene.assumed) * ease(scene.estimate) + 8, y + 12, RED);
  });

  // The lines at the bottom rise into place.
  say(scene.shippedLine, lineText(scene, 'shipped'), LEFT, LINE_Y.shipped + away(scene.shippedLine), RED);
  say(scene.ruleLine, lineText(scene, 'rule'), LEFT, LINE_Y.rule + away(scene.ruleLine), GREEN);
  say(scene.largestLine, lineText(scene, 'largest'), LEFT, LINE_Y.largest + away(scene.largestLine), INK);
  say(scene.practiceLine, lineText(scene, 'practice'), LEFT, LINE_Y.practice + away(scene.practiceLine), AMBER);

  // The key.
  let x = LEFT;
  ctx.fillStyle = RED; ctx.fillRect(x, 458, 18, 4);
  label(ctx, 'the estimate for a layer', x + 26, 464);
  x += 220;
  ctx.fillStyle = GREEN; ctx.fillRect(x, 456, 18, 8);
  label(ctx, 'its adapter, counted from its shape', x + 26, 464);
  ctx.globalAlpha = 1;

  // The rings, drawn last so they sit over what they mark.
  const RING_COLOR = { green: GREEN, amber: AMBER, red: RED, ink: INK };
  for (const ring of scene.rings) {
    if (ring.close <= 0 || ring.gone >= 1) continue;
    const [rx, ry, rw, rh] = ringBox(ctx, scene, ring);
    const out = outside(ring.close);
    ctx.globalAlpha = 1 - ring.gone;
    ctx.strokeStyle = RING_COLOR[ring.color];
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.rect(rx - out, ry - out, rw + 2 * out, rh + 2 * out); ctx.stroke();
    ctx.lineWidth = 1;
    ctx.globalAlpha = 1;
  }
}
