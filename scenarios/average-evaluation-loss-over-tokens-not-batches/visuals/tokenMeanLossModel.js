// The lesson's animation, without a DOM: the same batched, loss_shipped, and
// loss_by_tokens as solution.py (and the two perplexities of the practice
// answer), run on the same ten examples (python/fixtures/examples.json),
// recorded as a trace, laid out on a reading-pace timeline, and turned into a
// drawable scene for any moment. Tests compare the trace with
// python/fixtures/expected-trace.json, which the Python suite derives from the
// real functions, so the picture cannot drift. After each rest the figure
// replays two further sets of examples, and buildTrace refuses any examples it
// cannot draw truthfully.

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

// ------------------------------------------------------------------ limits

// The figure draws any examples whose steps it can tell truthfully and whose picture fits: the lesson's own and two
// further sets (python/fixtures/alternate-inputs.json), which it replays after each rest. Anything else is refused here,
// with the first limit it breaks, and the Python suite mirrors every limit in the same order.
export const PREFIX = 'these examples cannot be drawn truthfully: ';
export const FIELDS = ['sizes', 'examples'];
export const SIZES = [1, 4, 10];         // the steps show batches of 4, of 1 and one batch of 10, and the table a row for each
export const EXAMPLES = 10;              // the title counts ten examples
export const HIGHEST = 3.3;              // the edges between batches are drawn from 3.30 down to the axis
export const CHAR = 6.3;                 // a character of the 10.5 px text, 0.6 em, as the audits measure it
export const ASCENT = 8.19;              // a text reaches 0.78 of its size above its baseline
export const DESCENT = 2.31;             // and 0.22 below it
export const GAP = 1;                    // the least space between a text and another text, a line, or the side of its column
// Where the names in the margin may end: 28 px from the right edge, as the figure starts 28 px from the left.
export const RIGHT = 872;

const cannotDraw = (reason) => { throw new RangeError(PREFIX + reason); };
const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const keyed = (value, keys) => isRecord(value) && Object.keys(value).length === keys.length && keys.every((name) => Object.hasOwn(value, name));
const shown = (value) => (typeof value === 'number' ? String(value) : (JSON.stringify(value) ?? String(value)));
const isNumber = (value) => typeof value === 'number' && Number.isFinite(value);
const counted = (count, one, many) => `${count} ${count === 1 ? one : many}`;
const writes = (value, places) => Number(value.toFixed(places)) === value;   // the number is exactly what its text with so many decimals says
const bySize = (trace, size) => trace.sizes.find((each) => each.size === size);
// An example is its tokens, a whole number from 1, and the mean loss of a token in it, above 0 and at most 3.30, written
// with two decimals.
const isExample = (example) => Array.isArray(example) && example.length === 2 && Number.isInteger(example[0]) && example[0] >= 1
  && isNumber(example[1]) && writes(example[1], 2) && example[1] > 0 && example[1] <= HIGHEST;

function refuseInput(data) {
  if (!keyed(data, FIELDS)) cannotDraw('the input holds exactly sizes and examples');
  const { sizes, examples } = data;
  if (!(Array.isArray(sizes) && sizes.length === SIZES.length && SIZES.every((size, place) => sizes[place] === size))) {
    cannotDraw(`the batch sizes are ${shown(sizes)}: 1, 4 and 10, in that order, as the steps show batches of 4, of 1 and one batch of 10, and the table writes a row for each`);
  }
  if (!Array.isArray(examples)) cannotDraw(`the examples are ${shown(examples)}: a list of ${EXAMPLES}, as the title counts ten`);
  if (examples.length !== EXAMPLES) cannotDraw(`the list holds ${counted(examples.length, 'example', 'examples')}: ${EXAMPLES}, as the title counts ten`);
  const odd = examples.findIndex((example) => !isExample(example));
  if (odd >= 0) {
    cannotDraw(`example ${odd + 1} is ${shown(examples[odd])}: a pair of its tokens, a whole number from 1, and the mean loss of a token in it, above 0 and at most 3.30 written with two decimals, as the lesson writes a loss with two decimals and the edges between batches are drawn from 3.30 down to the axis, over every column`);
  }
  const place = examples.findIndex((example, index) => index > 0 && !(example[0] > examples[index - 1][0] && example[1] < examples[index - 1][1]));
  if (place > 0) {
    const [[tokens, loss], [before, above]] = [examples[place], examples[place - 1]];
    cannotDraw(`example ${place + 1} has ${tokens} tokens at ${loss.toFixed(2)}, after ${before} tokens at ${above.toFixed(2)}: more tokens and a lower loss than the one before it, as the caption says that the examples come in the order of the loader, shortest first, and that the short ones are the high ones`);
  }
}

// What the captions say of the examples holds, and the picture keeps its numbers inside their columns and apart.
function refuseTrace(trace, data) {
  const four = (value) => value.toFixed(4);
  const main = bySize(trace, 4);
  const name = textBox(`as shipped ${four(bySize(trace, 1).shipped)}`, xOf(trace.tokens) + 8, 0);
  if (!(name.right <= RIGHT)) {
    cannotDraw(`the ${trace.tokens} tokens make the plot ${trace.tokens} px wide, and the name of what shipped, 8 px right of it, would end at ${name.right.toFixed(1)} px: within ${RIGHT}, 28 px from the right edge, as the figure starts 28 px from the left`);
  }
  const tie = halfwayOf(data.examples);
  if (tie) cannotDraw(tie);
  if (!(main.shipped > trace.byTokens)) {
    cannotDraw(`in batches of 4 what shipped is ${four(main.shipped)} and the mean loss of a token ${four(trace.byTokens)}: what shipped higher, as its line then stays above the line of the rule on every step, and the name above the one keeps apart from the name under the other`);
  }
  for (const size of [SIZES[1], SIZES[2]]) {
    const row = bySize(trace, size);
    batched(data.examples, size).forEach(([, loss], place) => {
      const kept = row.batches[place].loss;
      if (kept.toFixed(2) !== loss.toFixed(2)) {
        cannotDraw(`${size === SIZES[2] ? `the one batch of ${size}` : `batch ${place + 1} of ${size}`} has a mean loss of ${shown(loss)}, which is ${loss.toFixed(2)} with two decimals, but the four the trace keeps, ${four(kept)}, read ${kept.toFixed(2)}: the same, as the caption and the column write the loss of a batch with two decimals from those four`);
      }
    });
  }
  const clash = clashOf(trace);
  if (clash) cannotDraw(clash);
}

// The first mean the figure writes that falls exactly halfway between the two numbers it could be written as: the loss of
// a batch of 4 or of the one batch of 10, between two hundredths, as its column and the caption write it, or between two
// ten-thousandths, as the trace keeps it; and what shipped in batches of 4, between two ten-thousandths. Worked out in
// whole numbers: a batch's tokens times its losses in hundredths, summed, over its tokens, is its mean in hundredths, so
// a mean of h hundredths falls halfway between two of p decimals when 2 x 10^(p - 2) x h is an odd whole number. (The
// mean of the examples, what shipped in batches of 1, has at most three decimals, and the rest the figure writes is one
// of these or follows from them.) Away from halfway, every rounding of the figure comes out as the exact mean's.
function halfwayOf(examples) {
  const exact = (size) => {
    const batches = [];
    for (let start = 0; start < examples.length; start += size) {
      let tokens = 0;
      let summed = 0;
      for (const [count, loss] of examples.slice(start, start + size)) {
        tokens += count;
        summed += count * Math.round(loss * 100);
      }
      batches.push({ tokens, summed });
    }
    return batches;
  };
  const halfway = (over, under, places) => {   // the mean over / under hundredths, at `places` decimals
    const twice = 2 * over * 10 ** (places - 2);
    return twice % under === 0 && (twice / under) % 2 === 1;
  };
  const between = (over, under, places) => {
    const low = (2 * over * 10 ** (places - 2) / under - 1) / 2;
    return `${(low / 10 ** places).toFixed(places)} and ${((low + 1) / 10 ** places).toFixed(places)}`;
  };
  for (const size of [SIZES[1], SIZES[2]]) {
    for (const [place, { tokens, summed }] of exact(size).entries()) {
      const which = size === SIZES[2] ? `the one batch of ${size}` : `batch ${place + 1} of ${size}`;
      for (const [places, how] of [[2, 'as its column and the caption write it with two decimals'], [4, 'as the trace keeps it with four decimals']]) {
        if (halfway(summed, tokens, places)) {
          return `${which} has ${tokens} tokens at a summed loss of ${(summed / 100).toFixed(2)}, a mean of exactly ${(summed / tokens / 100).toFixed(places + 1)}, halfway between ${between(summed, tokens, places)}: not halfway, ${how}, where the two roundings of the figure could part`;
        }
      }
    }
  }
  const [one, two, three] = exact(SIZES[1]);
  const over = one.summed * two.tokens * three.tokens + two.summed * one.tokens * three.tokens + three.summed * one.tokens * two.tokens;
  const under = 3 * one.tokens * two.tokens * three.tokens;
  if (halfway(over, under, 4)) {
    return `in batches of 4 what shipped is exactly ${(over / under / 100).toFixed(5)}, the mean of the three batch means, halfway between ${between(over, under, 4)}: not halfway, as the table and the caption write it with four decimals, where the two roundings of the figure could part`;
  }
  return null;
}

// The box of a text of 10.5 px, measured as the audits measure text.
export const textBox = (text, x, y, align = 'left') => {
  const width = text.length * CHAR;
  const left = align === 'center' ? x - width / 2 : (align === 'right' ? x - width : x);
  return { left, right: left + width, top: y - ASCENT, bottom: y + DESCENT };
};
// How far apart two boxes stand: less than 0 when they overlap.
export const apart = (one, other) => Math.max(other.left - one.right, one.left - other.right, other.top - one.bottom, one.top - other.bottom);

// The columns of the batches of 4 and of the one batch of 10, where the drawing puts them, each with the room inside it
// (inside the seams of 2 px between batches, under the line of its top, down to the axis), its loss written 30 px below
// its top and its tokens under the axis; and the lines of what shipped and of the rule across the batches of 4.
export function pictureOf(trace) {
  const columnsOf = (size) => {
    const { batches } = bySize(trace, size);
    let from = 0;
    return batches.map((batch, place) => {
      const [left, right, middle] = [xOf(from), xOf(from + batch.tokens), xOf(from + batch.tokens / 2)];
      from += batch.tokens;
      const text = batch.loss.toFixed(2);
      return {
        size, number: place + 1,
        inside: { left: place === 0 ? left : left + 1, right: place === batches.length - 1 ? right : right - 1, top: yOf(batch.loss) + 2, bottom: PLOT_BOTTOM },
        loss: { what: `the loss of ${size === SIZES[2] ? `the one batch of ${size}` : `batch ${place + 1} of ${size}`}, ${text}`, ...textBox(text, middle, yOf(batch.loss) + 30, 'center') },
        tokens: { what: `the tokens of batch ${place + 1} of ${size}, ${batch.tokens}`, ...textBox(`${batch.tokens} tokens`, middle, PLOT_BOTTOM + 16, 'center') },
      };
    });
  };
  const { shipped } = bySize(trace, SIZES[1]);
  const lines = [
    { what: `the line of what shipped, at ${shipped.toFixed(4)}`, left: PLOT_X, right: xOf(trace.tokens), top: yOf(shipped) - 1, bottom: yOf(shipped) + 1 },
    { what: `the line of the rule, at ${trace.byTokens.toFixed(4)}`, left: PLOT_X, right: xOf(trace.tokens), top: yOf(trace.byTokens), bottom: yOf(trace.byTokens) + 2 },
  ];
  return { columns: [...columnsOf(SIZES[1]), ...columnsOf(SIZES[2])], lines };
}

// The first number of the picture that stands less than GAP inside its column, or from another text or a line. A loss
// stands 30 px below the top of its column, so only the sides and the axis can come near it. The tokens under the batches
// of 4 are centered on them, and the lines of what shipped and of the rule run across the batches of 4 while their losses
// are written; with one batch of 10 both lines stand at its top, 30 px above its loss.
function clashOf(trace) {
  const { columns, lines } = pictureOf(trace);
  for (const { loss, inside } of columns) {
    for (const [side, room] of [['the left side of its column', loss.left - inside.left], ['the right side of its column', inside.right - loss.right], ['the axis under it', inside.bottom - loss.bottom]]) {
      if (room < GAP) return `${loss.what} stands ${room.toFixed(1)} px from ${side}: at least ${GAP} px inside its column, as the loss of each batch is written inside the column of the batch`;
    }
  }
  const fours = columns.filter((column) => column.size === SIZES[1]);
  for (const [place, column] of fours.entries()) {
    for (const other of fours.slice(place + 1)) {
      if (apart(column.tokens, other.tokens) < GAP) return `${column.tokens.what}, and ${other.tokens.what}, come within ${GAP} px of each other under the axis: apart, as each names the batch above it`;
    }
  }
  for (const line of lines) {
    for (const { loss } of fours) {
      if (apart(line, loss) < GAP) return `${line.what} comes within ${GAP} px of ${loss.what}: clear of it, as a line through a number would strike it out`;
    }
  }
  return null;
}

export function buildTrace(data) {
  refuseInput(data);
  const trace = traceOf(data);
  refuseTrace(trace, data);
  return trace;
}

function traceOf(data) {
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
