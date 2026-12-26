// The lesson's animation, without a DOM: the same depth_by_character,
// depth_of, and rate as solution.py (and the layer_of of the practice answer
// and of the practice file as shipped), run on the same names
// (python/fixtures/names.json), recorded as a trace, laid out on a
// reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which the
// Python suite derives from the real functions, so the picture cannot drift.

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

const PREFIX = 'encoder.layer.';
export const PLACE = 14;               // the place in a name at which the script that shipped reads one character

// A text that is a whole number, as Python's int reads it here: digits only.
const whole = (text) => /^[0-9]+$/.test(text);

// depth_by_character: what shipped, the number of the layer is the character at place 14 of the name.
export function depthByCharacter(name, layers) {
  if (name.startsWith('embeddings')) return 0;
  if (name.startsWith(PREFIX)) {
    if (!whole(name[PLACE] ?? '')) throw new RangeError(`invalid literal for a whole number: ${name[PLACE] ?? ''}`);
    return Number(name[PLACE]) + 1;
  }
  return layers + 1;
}

// depth_of: 0 for the embeddings, the number of its layer plus 1 for a layer of the encoder, and one more than
// the last layer for the classifier. The number is the third part of the name, read as a whole number.
export function depthOf(name, layers) {
  const parts = name.split('.');
  if (parts[0] === 'embeddings') return 0;
  if (name.startsWith(PREFIX)) {
    if (!whole(parts[2])) throw new RangeError(`invalid literal for a whole number: ${parts[2]}`);
    return Number(parts[2]) + 1;
  }
  if (parts[0] === 'classifier') return layers + 1;
  throw new RangeError(`no rate is known for a parameter named ${name}`);
}

// rate: the base rate at the top, and decay times less for every step down from there.
export const rate = (depth, layers, base, decay) => base * decay ** (layers + 1 - depth);

// layer_of, from the practice answer: the first part of a name that is a whole number, or null.
export function layerOf(name) {
  const part = name.split('.').find(whole);
  return part === undefined ? null : Number(part);
}
// layer_of as the practice file ships: the third part of the name, when that part is a whole number.
export function layerOfShipped(name) {
  const parts = name.split('.');
  return parts.length > 2 && whole(parts[2]) ? Number(parts[2]) : null;
}

const six = (value) => Math.round(value * 1e6) / 1e6;

export function buildTrace(data) {
  const { names, layers, base, decay, practice } = data;
  const rows = [...names].reverse().map((name) => {
    const isLayer = name.startsWith(PREFIX);
    const shipped = depthByCharacter(name, layers);
    const depth = depthOf(name, layers);
    return { name, character: isLayer ? name[PLACE] : null, part: isLayer ? name.split('.')[2] : null, depthShipped: shipped, depth, rateShipped: six(rate(shipped, layers, base, decay)), rate: six(rate(depth, layers, base, decay)) };
  });
  return { layers, base, decay, rows, wrong: rows.filter((row) => row.depthShipped !== row.depth).map((row) => row.part),
    practice: { names: practice, layers: practice.map(layerOf), shipped: practice.map(layerOfShipped) } };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The names, the character that
// shipped reads, its rates, the part that the rule reads, its rates, the two
// results, and the practice variation.
const DURATION = { names: 4.4, character: 4.2, shippedBars: 4.6, part: 4.2, ruleBars: 4.6, totals: 4.2, practice: 4.4 };
const two = (value) => value.toFixed(2);
const listOf = (words) => (words.length > 1 ? `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}` : words.join(''));

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { rows, layers } = trace;
  const wrong = rows.filter((row) => row.depthShipped !== row.depth);
  const numbers = listOf([...trace.wrong].reverse());
  const { practice } = trace;
  const found = (list) => list.filter((layer) => layer !== null).length;
  push('names', `${rows.length} parameters of a model with ${layers} layers, from the classifier at the top down to the embeddings. The number of a layer is in its name.`);
  push('character', `As shipped, the number of a layer is the character at place ${PLACE} of its name. For layers ${numbers} that character is a ${wrong[0].character}, the first of two digits.`);
  push('shippedBars', `So as shipped, layers ${numbers} train at ${two(wrong[0].rateShipped)} millionths, the rate of layer ${wrong[0].depthShipped - 1}, between a classifier at ${two(rows[0].rate)} and a layer below them at ${two(rows[wrong.length + 1].rate)}.`);
  push('part', `By the rule, the name is split at its dots, and the third part is read as a whole number: ${wrong[wrong.length - 1].part} is read as ${Number(wrong[wrong.length - 1].part)}, and not as ${wrong[0].character}.`);
  push('ruleBars', `Now every layer trains at ${trace.decay} times the rate of the layer above it: ${two(rows[0].rate)}, ${two(rows[1].rate)}, ${two(rows[2].rate)}, and so on down to ${two(rows[rows.length - 1].rate)} for the embeddings.`);
  push('totals', `The same names, two ways to read them: as shipped ${wrong.length} of ${layers} layers have the wrong rate, and by the rule none.`);
  push('practice', `Practice variation: other models put the number in another part of the name. The first part that is a whole number finds the layer in ${found(practice.layers)} of ${practice.names.length} names, and the third part alone in ${found(practice.shipped)}.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ramp = (t, from, duration) => clamp01((t - from) / duration);

// The drawable state at `elapsed` seconds: how much of each part is drawn, and the caption.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf(kind) ? 1 : (beatIndex === indexOf(kind) ? ramp(local, from, duration) : 0));
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace,
    // How many names are shown so far, from the top.
    names: state('names', 0.4, 3.0) * trace.rows.length,
    character: state('character', 0.5, 0.6),
    // How far the bars of each way have grown, from nothing to the rate.
    bars: [state('shippedBars', 0.4, 2.2), state('ruleBars', 0.4, 2.2)],
    part: state('part', 0.5, 0.6),
    shippedLine: state('totals', 0.5, 0.5),
    ruleLine: state('totals', 1.4, 0.5),
    practiceLine: state('practice', 0.6, 0.5),
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
export const X_NAME = 28, X_BAR = [262, 560], PER = 2, BAR_H = 9, ROW_TOP = 96, ROW = 20, CHAR = 6.3;
// The red line lies under one character, and the green frame goes around the whole part, with the line inside it.
export const LINE_DROP = 2, LINE_H = 2, FRAME_RISE = 10.5, FRAME_H = 17, FRAME_PAD = 2.5;
export const rowY = (index) => ROW_TOP + index * ROW;
// The width of a text: measured by the canvas where it can measure, and counted in signs where it cannot.
export const widthOf = (ctx, text) => ctx.measureText(text)?.width ?? text.length * CHAR;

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
  const say = (alpha, text, x, y, color, size = 10.5, align = 'left') => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    label(ctx, text, x, y, color, size, align);
    ctx.globalAlpha = 1;
  };
  const { trace } = scene;
  const { rows } = trace;
  label(ctx, 'a learning rate for each layer: lower near the input, and read from the name of the parameter', X_NAME, 30, INK, 13);
  label(ctx, 'a bar is the learning rate of a parameter, in millionths; the classifier at the top trains at the base rate', X_NAME, 50, DIM);
  label(ctx, `as shipped: the character at place ${PLACE}`, X_BAR[0], 76, RED);
  label(ctx, 'by the rule: the third part of the name', X_BAR[1], 76, GREEN);

  rows.forEach((row, index) => {
    const appear = clamp01(scene.names - index);
    if (appear <= 0) return;
    const y = rowY(index);
    ctx.globalAlpha = appear;
    label(ctx, row.name, X_NAME, y, INK);
    ctx.globalAlpha = 1;
    if (row.part !== null) {
      ctx.font = `10.5px ${MONO}`;
      const from = X_NAME + widthOf(ctx, row.name.slice(0, PLACE));
      // What shipped reads: a red line under one character.
      if (scene.character > 0) {
        ctx.globalAlpha = scene.character;
        ctx.fillStyle = RED;
        ctx.fillRect(from, y + LINE_DROP, widthOf(ctx, row.character), LINE_H);
        ctx.globalAlpha = 1;
      }
      // What the rule reads: a green frame around the whole third part.
      if (scene.part > 0) {
        ctx.globalAlpha = scene.part;
        ctx.strokeStyle = GREEN;
        ctx.strokeRect(from - FRAME_PAD, y - FRAME_RISE, widthOf(ctx, row.part) + 2 * FRAME_PAD, FRAME_H);
        ctx.globalAlpha = 1;
      }
    }
    // The two rates: a bar that grows, with its number behind it. A rate that shipped wrong is red.
    [[row.rateShipped, row.depthShipped === row.depth ? DIM : RED], [row.rate, GREEN]].forEach(([value, color], way) => {
      const grown = scene.bars[way];
      if (grown <= 0) return;
      ctx.fillStyle = color;
      ctx.fillRect(X_BAR[way], y - 8, value * PER * grown, BAR_H);
      say(grown, two(value), X_BAR[way] + value * PER * grown + 6, y, color, 9.5);
    });
  });

  const wrong = rows.filter((row) => row.depthShipped !== row.depth);
  const numbers = listOf([...trace.wrong].reverse());
  const found = (list) => list.filter((layer) => layer !== null).length;
  say(scene.shippedLine, `as shipped: layers ${numbers} are read as layer ${wrong[0].depthShipped - 1} and train at ${two(wrong[0].rateShipped)} millionths, where it should be ${listOf([...wrong].reverse().map((row) => two(row.rate)))}`, X_NAME, 386, RED);
  say(scene.ruleLine, `by the rule: every layer trains at ${trace.decay} times the rate of the layer above it`, X_NAME, 404, GREEN);
  say(scene.practiceLine, `practice: the first part that is a whole number finds the layer in ${found(trace.practice.layers)} of ${trace.practice.names.length} names; the third part alone in ${found(trace.practice.shipped)}`, X_NAME, 422, AMBER);

  // The key.
  let x = X_NAME;
  ctx.fillStyle = RED; ctx.fillRect(x, 447, 18, 2);
  label(ctx, 'the character that shipped reads', x + 26, 451);
  x += 270;
  ctx.strokeStyle = GREEN; ctx.strokeRect(x + 0.5, 441.5, 18, 12);
  label(ctx, 'the part that the rule reads', x + 26, 451);
  x += 250;
  label(ctx, 'red: a rate that is not the one of the rule', x, 451, RED);
  ctx.globalAlpha = 1;
}
