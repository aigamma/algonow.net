// The lesson's animation, without a DOM: the same batched, loss_shipped, and
// loss_by_tokens as solution.py (and the two perplexities of the practice
// answer), run on the same ten examples (python/fixtures/examples.json),
// recorded as a trace, laid out on a reading-pace timeline, and turned into a
// drawable scene for any moment. Tests compare the trace with
// python/fixtures/expected-trace.json, which the Python suite derives from the
// real functions, so the picture cannot drift.

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// batched: for each batch of `size` examples, its tokens and the mean loss of a token in it.
export function batched(examples, size) {
  const batches = [];
  for (let start = 0; start < examples.length; start += size) {
    let tokens = 0;
    let total = 0;
    for (const [count, loss] of examples.slice(start, start + size)) {
      tokens += count;
      total += count * loss;
    }
    batches.push([tokens, total / tokens]);
  }
  return batches;
}

// loss_shipped: the mean of the batch means. Every batch counts once.
export function lossShipped(batches) {
  let total = 0;
  for (const [, loss] of batches) total += loss;
  return total / batches.length;
}

// loss_by_tokens: the mean loss of a token. Every batch counts by its tokens.
export function lossByTokens(batches) {
  let total = 0;
  let tokens = 0;
  for (const [count, loss] of batches) {
    total += count * loss;
    tokens += count;
  }
  if (tokens === 0) throw new Error('no tokens to average over');
  return total / tokens;
}

// perplexity_shipped, from the practice file: the mean of the perplexities of the batches.
export function perplexityShipped(batches) {
  let total = 0;
  for (const [, loss] of batches) total += Math.exp(loss);
  return total / batches.length;
}

// perplexity, from the practice answer: the exponential of the mean loss of a token.
export function perplexity(batches) {
  let total = 0;
  let tokens = 0;
  for (const [count, loss] of batches) {
    total += count * loss;
    tokens += count;
  }
  return Math.exp(total / tokens);
}

const rounded = (value, places) => Math.round(value * 10 ** places) / 10 ** places;

export function buildTrace(data) {
  const { sizes, examples } = data;
  const old = [];
  const now = [];
  const rows = sizes.map((size) => {
    const batches = batched(examples, size);
    old.push(lossShipped(batches));
    now.push(lossByTokens(batches));
    return { size, batches: batches.map(([tokens, loss]) => ({ tokens, loss: rounded(loss, 4) })),
      shipped: rounded(old[old.length - 1], 4), byTokens: rounded(now[now.length - 1], 4),
      perplexityShipped: rounded(perplexityShipped(batches), 2), perplexity: rounded(perplexity(batches), 2) };
  });
  let tokens = 0;
  for (const [count] of examples) tokens += count;
  return {
    examples: examples.map(([count, loss]) => ({ tokens: count, loss })),
    tokens,
    byTokens: rounded(lossByTokens(examples), 4),
    sizes: rows,
    spread: { shipped: rounded(Math.max(...old) - Math.min(...old), 4), byTokens: rounded(Math.max(...now) - Math.min(...now), 4) },
  };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The examples, batches of four,
// what shipped, the rule, batches of one, one batch for everything, and the
// practice variation, for which the picture returns to batches of four.
const DURATION = { intro: 4.4, batches: 4.4, shipped: 4.4, rule: 4.6, ones: 4.4, whole: 4.2, practice: 4.4 };
// The batch size that is on show in each step.
export const STAGE = { intro: 1, batches: 4, shipped: 4, rule: 4, ones: 1, whole: 10, practice: 4 };

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const two = (value) => value.toFixed(2);
  const four = (value) => value.toFixed(4);
  const row = (size) => trace.sizes.find((each) => each.size === size);
  const main = row(STAGE.batches);
  const list = main.batches.map((batch) => `${two(batch.loss)} for ${batch.tokens} tokens`);
  push('intro', `${trace.examples.length} examples in the order of the loader. Each is as wide as its tokens and as high as its mean loss: the short ones are the high ones.`);
  push('batches', `In batches of ${main.size} the model reports one mean loss for a batch: ${list.slice(0, -1).join(', ')}, and ${list[list.length - 1]}.`);
  push('shipped', `As shipped, the ${main.batches.length} means are averaged and each counts once: ${four(main.shipped)}. The narrow batch weighs as much as the wide one.`);
  push('rule', `By tokens, each batch counts by its width: the summed loss over the ${trace.tokens} tokens is ${four(main.byTokens)}, the mean loss of a token.`);
  push('ones', `With batches of ${row(STAGE.ones).size}, what shipped is the mean of the examples: ${four(row(STAGE.ones).shipped)}. By tokens it is still ${four(row(STAGE.ones).byTokens)}.`);
  push('whole', `With one batch of ${row(STAGE.whole).size} the two agree: ${four(row(STAGE.whole).shipped)}. As shipped, the loss moved by ${four(trace.spread.shipped)} with the batch size.`);
  push('practice', `Practice variation: perplexity. As a mean of the perplexities of the batches of ${main.size} it is ${two(main.perplexityShipped)}; from the mean loss of a token it is ${two(main.perplexity)}, for every batch size.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ramp = (t, from, duration) => clamp01((t - from) / duration);
const lerp = (from, to, part) => from + (to - from) * part;

// For every example, the mean loss of the batch that holds it when the batches have `size` examples.
export function heightsFor(data, size) {
  const heights = [];
  let start = 0;
  for (const [, loss] of batched(data.examples, size)) {
    for (let place = start; place < Math.min(start + size, data.examples.length); place += 1) heights.push(loss);
    start += size;
  }
  return heights;
}

// The drawable state at `elapsed` seconds: how high every column stands, where the two lines are, and the caption.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf(kind) ? 1 : (beatIndex === indexOf(kind) ? ramp(local, from, duration) : 0));
  const size = STAGE[beat.kind];
  const before = beatIndex > 0 ? STAGE[timeline.beats[beatIndex - 1].kind] : null;
  const moved = before === null ? ramp(local, 0.4, 1.2) : (before === size ? 1 : ramp(local, 0.5, 1.4));
  const target = heightsFor(data, size);
  const source = before === null ? target.map(() => 0) : heightsFor(data, before);
  const row = (which) => trace.sizes.find((each) => each.size === which);
  const labels = {};
  for (const each of trace.sizes) labels[each.size] = 0;
  if (before === size) labels[size] = 1;
  else {
    if (before !== null) labels[before] = 1 - ramp(local, 0.1, 0.4);
    labels[size] = ramp(local, 1.9, 0.4);
  }
  let x = 0;
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, size, tokens: trace.tokens, byTokens: trace.byTokens, spread: trace.spread, sizes: trace.sizes,
    columns: trace.examples.map((example, place) => { const from = x; x += example.tokens; return { from, tokens: example.tokens, loss: example.loss, height: lerp(source[place], target[place], moved) }; }),
    edges: batched(data.examples, size).map(([tokens]) => tokens),
    moved,
    labels,
    axes: state('intro', 0.1, 0.4),
    red: state('shipped', 0.5, 0.6),
    redAt: before === null || beatIndex <= indexOf('shipped') ? row(STAGE.shipped).shipped : lerp(row(before).shipped, row(size).shipped, moved),
    green: state('rule', 0.5, 0.6),
    header: state('shipped', 1.2, 0.4),
    cells: { [`${STAGE.shipped}:shipped`]: state('shipped', 1.6, 0.5), [`${STAGE.rule}:byTokens`]: state('rule', 1.6, 0.5),
      [`${STAGE.ones}:shipped`]: state('ones', 2.3, 0.5), [`${STAGE.ones}:byTokens`]: state('ones', 2.3, 0.5),
      [`${STAGE.whole}:shipped`]: state('whole', 2.3, 0.5), [`${STAGE.whole}:byTokens`]: state('whole', 2.3, 0.5) },
    spreadLine: state('whole', 3.0, 0.5),
    practiceLine: state('practice', 2.3, 0.5),
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', GRID = '#1d2638';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c', BAR = '#8696b8', FILL = '#232d45';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
export const LEFT = 28, PLOT_X = 76, PER_TOKEN = 1, PLOT_BOTTOM = 296, PER_LOSS = 70;

export const xOf = (tokens) => PLOT_X + tokens * PER_TOKEN;
export const yOf = (loss) => PLOT_BOTTOM - loss * PER_LOSS;

// Neighboring columns that stand equally high, joined into one bar each.
export function barsOf(columns) {
  const bars = [];
  for (const column of columns) {
    const last = bars[bars.length - 1];
    if (last && Math.abs(last.height - column.height) < 1e-9) last.tokens += column.tokens;
    else bars.push({ from: column.from, tokens: column.tokens, height: column.height });
  }
  return bars;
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
  const two = (value) => value.toFixed(2);
  const four = (value) => value.toFixed(4);
  const say = (alpha, text, x, y, color, size = 10.5, align = 'left') => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    label(ctx, text, x, y, color, size, align);
    ctx.globalAlpha = 1;
  };
  label(ctx, 'ten examples in batches: as wide as their tokens, as high as their mean loss', LEFT, 30, INK, 13);

  // The axes: the mean loss of a token upward, the tokens of the set to the right.
  if (scene.axes > 0) {
    ctx.globalAlpha = scene.axes;
    for (const loss of [0, 1, 2, 3]) {
      ctx.fillStyle = GRID;
      ctx.fillRect(PLOT_X, yOf(loss), xOf(scene.tokens) - PLOT_X, 1);
      label(ctx, String(loss), PLOT_X - 10, yOf(loss) + 4, DIM, 10.5, 'right');
    }
    label(ctx, 'mean loss of a token', LEFT, 58, INK);
    ctx.globalAlpha = 1;
  }

  // One column for each example, at the height of the batch that holds it. Neighbors that stand
  // equally high are drawn as one bar, so that a batch at rest shows no seam.
  for (const bar of barsOf(scene.columns)) {
    if (bar.height <= 0) continue;
    ctx.fillStyle = FILL;
    ctx.fillRect(xOf(bar.from), yOf(bar.height), bar.tokens * PER_TOKEN, bar.height * PER_LOSS);
    ctx.fillStyle = BAR;
    ctx.fillRect(xOf(bar.from), yOf(bar.height), bar.tokens * PER_TOKEN, 2);
  }
  // A thin line where one batch ends and the next begins.
  let edge = 0;
  for (const tokens of scene.edges.slice(0, -1)) {
    edge += tokens;
    ctx.globalAlpha = scene.moved;
    ctx.fillStyle = BG;
    ctx.fillRect(xOf(edge) - 1, yOf(3.3), 2, 3.3 * PER_LOSS);
    ctx.globalAlpha = 1;
  }

  // What each batch reports: its mean loss inside the column, its tokens under it.
  for (const row of scene.sizes) {
    const alpha = scene.labels[row.size];
    if (alpha <= 0) continue;
    if (row.batches.length > 5) {
      say(alpha, `${row.batches.length} batches of ${row.size} example: ${row.batches[0].tokens} to ${row.batches[row.batches.length - 1].tokens} tokens`, xOf(scene.tokens / 2), PLOT_BOTTOM + 16, DIM, 10.5, 'center');
      continue;
    }
    let from = 0;
    for (const batch of row.batches) {
      const middle = xOf(from + batch.tokens / 2);
      say(alpha, two(batch.loss), middle, yOf(batch.loss) + 30, INK, 10.5, 'center');
      say(alpha, `${batch.tokens} tokens`, middle, PLOT_BOTTOM + 16, DIM, 10.5, 'center');
      from += batch.tokens;
    }
  }

  // The two averages: a line across the plot for each, named in the margin: what shipped above its
  // line and the rule under its own, so that the names do not meet when the lines do. The number of
  // what shipped is written when its line has come to rest.
  const margin = xOf(scene.tokens) + 8;
  if (scene.red > 0) {
    ctx.globalAlpha = scene.red;
    ctx.fillStyle = RED;
    for (let x = PLOT_X; x < xOf(scene.tokens); x += 10) ctx.fillRect(x, yOf(scene.redAt) - 1, 6, 2);
    ctx.globalAlpha = 1;
    say(scene.red, scene.moved < 1 ? 'as shipped' : `as shipped ${four(scene.redAt)}`, margin, yOf(scene.redAt) - 4, RED);
  }
  if (scene.green > 0) {
    ctx.globalAlpha = scene.green;
    ctx.fillStyle = GREEN;
    ctx.fillRect(PLOT_X, yOf(scene.byTokens), xOf(scene.tokens) - PLOT_X, 2);
    ctx.globalAlpha = 1;
    say(scene.green, `by tokens ${four(scene.byTokens)}`, margin, yOf(scene.byTokens) + 13, GREEN);
  }

  // The table that the solution prints.
  const columns = { size: LEFT + 76, shipped: LEFT + 196, byTokens: LEFT + 306 };
  say(scene.header, 'batch size', columns.size, 338, DIM, 10.5, 'right');
  say(scene.header, 'as shipped', columns.shipped, 338, DIM, 10.5, 'right');
  say(scene.header, 'by tokens', columns.byTokens, 338, DIM, 10.5, 'right');
  scene.sizes.forEach((row, place) => {
    const y = 354 + place * 16;
    const shipped = scene.cells[`${row.size}:shipped`] || 0;
    const byTokens = scene.cells[`${row.size}:byTokens`] || 0;
    say(Math.max(shipped, byTokens), String(row.size), columns.size, y, INK, 10.5, 'right');
    say(shipped, four(row.shipped), columns.shipped, y, RED, 10.5, 'right');
    say(byTokens, four(row.byTokens), columns.byTokens, y, GREEN, 10.5, 'right');
  });
  say(scene.spreadLine, `as shipped the loss moves by ${four(scene.spread.shipped)} with the batch size; by tokens it moves by ${four(scene.spread.byTokens)}`, LEFT, 412, INK);
  const main = scene.sizes.find((row) => row.size === STAGE.practice);
  say(scene.practiceLine, `practice: perplexity ${two(main.perplexityShipped)} as a mean over the batches of ${main.size}, ${two(main.perplexity)} from the mean loss of a token`, LEFT, 430, AMBER);

  // The key.
  let x = LEFT;
  ctx.fillStyle = FILL; ctx.fillRect(x, 453, 18, 12);
  ctx.fillStyle = BAR; ctx.fillRect(x, 453, 18, 2);
  label(ctx, 'a batch, and the mean loss it reports', x + 26, 464);
  x += 300;
  ctx.fillStyle = RED;
  for (let dash = 0; dash < 20; dash += 10) ctx.fillRect(x + dash, 459, 6, 2);
  label(ctx, 'the mean of the batch means', x + 28, 464);
  x += 240;
  ctx.fillStyle = GREEN; ctx.fillRect(x, 459, 18, 2);
  label(ctx, 'the mean loss of a token', x + 26, 464);
  ctx.globalAlpha = 1;
}
