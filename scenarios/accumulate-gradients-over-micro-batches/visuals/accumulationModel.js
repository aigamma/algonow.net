// The lesson's animation, without a DOM: the same gradient_sum, train_epoch,
// and shipped_epoch as solution.py (and the practice answer's trigger on
// examples waiting), run on the same ten examples
// (python/fixtures/batches.json), recorded as a trace, laid out on a
// reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which the
// Python suite derives from the real functions, so the picture cannot drift.
// After each rest the figure replays two further inputs
// (python/fixtures/alternate-inputs.json), whose traces the Python suite derives
// the same way; refuse() turns away any input whose captions the figure could
// not state truthfully, or that the canvas has no room for.

import { ease, lerp, ramp } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// Six decimals the way Python's round() gives them: a value that sits exactly
// halfway (2.3203125 does) goes to the even neighbour, where toFixed goes up.
export function six(x) {
  const scaled = x * 1e6;
  const floor = Math.floor(scaled);
  const rest = scaled - floor;
  let whole = Math.round(scaled);
  if (Math.abs(rest - 0.5) < 1e-9) whole = floor % 2 === 0 ? floor : floor + 1;
  return whole / 1e6;
}
const f4 = (x) => x.toFixed(4);
// A gradient sum as written: -15.0 when it is whole, -5.4375 when it is not.
const tidy = (x) => (Number.isInteger(x) ? x.toFixed(1) : x.toFixed(4));
const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const ordinal = (n) => `${n}${({ 1: 'st', 2: 'nd', 3: 'rd' })[n] || 'th'}`;
const listOf = (items) => (items.length === 1 ? String(items[0]) : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`);

// gradient_sum from solution.py: prediction = weight * x, squared error.
export function gradientSum(weight, batch) {
  let total = 0;
  for (const [x, y] of batch) total += (weight * x - y) * x;
  return total;
}

// train_epoch from solution.py. `due` decides when to update: every
// `accumulate`-th micro-batch in the worked example, at least `accumulate`
// examples waiting in the practice answer; the last micro-batch always updates.
function runEpoch(weight, batches, learningRate, accumulate, due) {
  if (accumulate < 1) throw new Error(`accumulate must be at least 1, got ${accumulate}`);
  let held = 0;
  let seen = 0;
  const updates = [];
  batches.forEach((batch, index) => {
    const step = index + 1;
    if (!batch.length) throw new Error(`micro-batch ${step} is empty`);
    held += gradientSum(weight, batch);
    seen += batch.length;
    if (due(step, seen) || step === batches.length) {
      const gradient = held / seen;
      weight -= learningRate * gradient;
      updates.push({ step, examples: seen, gradient, weight });
      held = 0;
      seen = 0;
    }
  });
  return { weight, updates };
}
export const trainEpoch = (weight, batches, learningRate, accumulate) =>
  runEpoch(weight, batches, learningRate, accumulate, (step) => step % accumulate === 0);
export const trainEpochByExamples = (weight, batches, learningRate, minExamples) =>
  runEpoch(weight, batches, learningRate, minExamples, (step, seen) => seen >= minExamples);

// shipped_epoch from solution.py: the sum of the micro-batch gradients, never
// divided, and nothing for a micro-batch still held at the end.
export function shippedEpoch(weight, batches, learningRate, accumulate) {
  let held = 0;
  const updates = [];
  batches.forEach((batch, index) => {
    const step = index + 1;
    held += gradientSum(weight, batch) / batch.length;
    if (step % accumulate === 0) {
      weight -= learningRate * held;
      updates.push({ step, weight });
      held = 0;
    }
  });
  return { weight, updates };
}

function threeEpochs(epoch, batches, learningRate, accumulate) {
  let weight = 0;
  const weights = [];
  for (let number = 0; number < 3; number += 1) {
    const result = epoch(weight, batches, learningRate, accumulate);
    weight = result.weight;
    for (const update of result.updates) weights.push(update.weight);
  }
  return weights;
}

// The large batches the accumulated loop stands in for: each run of `accumulate`
// micro-batches joined into one, the last run perhaps shorter.
function bigBatches(microBatches, accumulate) {
  if (!(accumulate >= 1)) throw new Error(`accumulate must be at least 1, got ${accumulate}`);
  const out = [];
  for (let start = 0; start < microBatches.length; start += accumulate) out.push(microBatches.slice(start, start + accumulate).flat());
  return out;
}

export function buildTrace(data) {
  const { learningRate, accumulate, microBatches, ragged, minExamples } = data;
  const first = trainEpoch(0, microBatches, learningRate, accumulate);
  const after = new Map(first.updates.map((update) => [update.step, update.weight]));
  const contributions = [];
  let at = 0;
  microBatches.forEach((batch, index) => {
    const step = index + 1;
    contributions.push({ step, weight: six(at), sum: six(gradientSum(at, batch)), examples: batch.length });
    if (after.has(step)) at = after.get(step);
  });
  const records = (updates) => updates.map((u) => ({ step: u.step, examples: u.examples, gradient: six(u.gradient), weight: six(u.weight) }));
  const big = bigBatches(microBatches, accumulate);
  const practice = trainEpochByExamples(0, ragged, learningRate, minExamples);
  const trace = {
    learningRate,
    accumulate,
    contributions,
    updates: records(first.updates),
    accumulated: threeEpochs(trainEpoch, microBatches, learningRate, accumulate).map(six),
    direct: threeEpochs(trainEpoch, big, learningRate, 1).map(six),
    shipped: threeEpochs(shippedEpoch, microBatches, learningRate, accumulate).map(six),
    practice: { sizes: ragged.map((batch) => batch.length), minExamples, updates: records(practice.updates), weight: six(practice.weight) },
  };
  refuse(trace, data);
  return trace;
}

// ----------------------------------------------------------------- refusals

// What a text may take of a micro-batch card, at the layout's 0.6 em: its inner
// width with room to spare for a wider monospace (Apple's run about 0.617 em).
const CARD_ROOM = 136;
// The examples in each large batch, as the caption and the row name them.
const bigSizes = (trace) => {
  const sizes = [];
  for (let start = 0; start < trace.contributions.length; start += trace.accumulate) {
    sizes.push(trace.contributions.slice(start, start + trace.accumulate).reduce((sum, entry) => sum + entry.examples, 0));
  }
  return sizes;
};
// How many micro-batches come after the last full group: what shipped never uses them.
const leftoverOf = (trace) => trace.contributions.length % trace.accumulate;
const bigLabel = (sizes) => (sizes.length === 1 ? `a batch of ${sizes[0]}` : `batches ${sizes.join(', ')}`);
const practiceLine = (p) => `practice: micro-batches of ${p.sizes.join(', ')}; update at ${p.minExamples} examples or more: ${p.updates.map((u) => `${u.examples} examples, weight ${f4(u.weight)}`).join('; ')}`;

// The captions and the canvas are written for inputs like the lesson's: two to
// five micro-batches of one size, two or more of them to an update, examples of
// y near 3x, a loop that shipped which lands further out each time, and numbers
// short enough for their places. Anything else is turned away before it is drawn.
// The rows of weights need no rule of their own: a row label that fits allows at
// most two large batches, so at most six weights, each on the line and so at most
// seven characters long.
export function refuse(trace, data) {
  const batches = data.microBatches;
  const n = batches.length;
  const { accumulate } = trace;
  if (n < 2 || n > 5) throw new Error(`${n} micro-batches; the row has room for two to five cards`);
  const per = batches[0].length;
  batches.forEach((batch, index) => {
    if (batch.length !== per) throw new Error(`micro-batch ${index + 1} holds ${batch.length} examples, not ${per}; the intro says micro-batches of ${per}`);
  });
  if (accumulate < 2) throw new Error(`accumulate ${accumulate}; the first micro-batch's caption says it waits for an update`);
  if (accumulate > n) throw new Error(`accumulate ${accumulate} with ${n} micro-batches; what shipped would never step`);
  const label = bigLabel(bigSizes(trace));
  if (6.3 * label.length > 78) throw new Error(`the row label ${label} would run into its weights`);
  batches.forEach((batch, index) => {
    const line = batch.map(([x, y]) => `(${x}, ${y})`).join(' ');
    if (7.2 * line.length > CARD_ROOM) throw new Error(`micro-batch ${index + 1}'s examples ${line} would run past its card`);
    const sum = `gradient sum ${tidy(trace.contributions[index].sum)}`;
    if (6.3 * sum.length > CARD_ROOM) throw new Error(`micro-batch ${index + 1}'s ${sum} would run past its card`);
  });
  let xy = 0;
  let xx = 0;
  for (const batch of batches) for (const [x, y] of batch) { xy += x * y; xx += x * x; }
  if (Math.abs(xy / xx - SMALLEST) > 0.2) throw new Error(`the error is smallest at ${f4(xy / xx)}, not near ${SMALLEST}, where the dashed mark says`);
  for (const weight of trace.accumulated) {
    if (weight < AXIS.low || weight > AXIS.high) throw new Error(`the weight ${f4(weight)} is off the line, which runs from ${AXIS.low} to ${AXIS.high}`);
    if (xOf(weight) + 10 + 6.6 * f4(weight).length > W - 8) throw new Error(`the weight ${f4(weight)} would print past the right edge`);
  }
  trace.shipped.forEach((weight, index) => {
    if (weight < AXIS.low || weight > AXIS.high) throw new Error(`what shipped lands on ${f4(weight)}, off the line, which runs from ${AXIS.low} to ${AXIS.high}`);
    const before = trace.shipped[index - 1];
    if (index > 0 && Math.abs(weight - SMALLEST) <= Math.abs(before - SMALLEST)) {
      throw new Error(`what shipped goes from ${f4(before)} to ${f4(weight)}, no further from ${SMALLEST}; the caption says further out each time`);
    }
  });
  const landings = trace.shipped.map((weight, index) => ({ weight, x: xOf(weight), half: 3.3 * `${index + 1}: ${signed(weight, 2)}`.length }))
    .sort((a, b) => a.x - b.x);
  landings.forEach((one, index) => {
    const next = landings[index + 1];
    if (next && next.x - one.x < one.half + next.half + 4) {
      throw new Error(`what shipped's landings at ${signed(one.weight, 2)} and ${signed(next.weight, 2)} would print on top of each other`);
    }
  });
  const p = trace.practice;
  if (p.updates.length < 2) throw new Error(`the practice updates ${p.updates.length === 1 ? 'once' : 'never'}; its caption says the updates`);
  const line = practiceLine(p);
  if (6.3 * line.length > W - LEFT - 32) throw new Error(`the practice line, ${line.length} characters, would run past the canvas`);
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The first micro-batch is walked
// slowly, one that only adds to the running total goes quicker, an update (the
// lesson's fourth and fifth micro-batches) gets the most time, and then the three
// loops are compared.
const INTRO = 3.2;
const FIRST = 2.6;
const ADD = 1.8;
const UPDATE = 3.6;
const EPOCHS = 3.4;
const SHIPPED = 4.4;
const PRACTICE = 3.4;
const SUM_AT = 0.95;            // inside a micro-batch beat: its gradient sum lands in the box and is added
const UPDATE_AT = 1.5;          // inside an update beat: the mean is taken and the weight moves
const MOVE = 0.8;

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const add = (beat, duration) => { beats.push({ ...beat, start: t, duration }); t += duration; };
  const { contributions, updates, accumulate, learningRate } = trace;
  const total = contributions.reduce((sum, c) => sum + c.examples, 0);
  const per = contributions[0].examples;
  add({ kind: 'intro',
    caption: `${total} examples in ${contributions.length} micro-batches of ${per}. The recipe wants batches of ${per * accumulate}, so ${accumulate} micro-batches should count as one update. One weight stands in for the model, and it starts at 0.` }, INTRO);
  let held = 0;
  let seen = 0;
  let before = 0;
  contributions.forEach((entry, index) => {
    held += entry.sum;
    seen += entry.examples;
    const update = updates.find((candidate) => candidate.step === entry.step);
    const head = `Micro-batch ${entry.step} at weight ${f4(entry.weight)}: gradient sum ${tidy(entry.sum)}.`;
    if (update) {
      const why = entry.step % accumulate === 0 ? `Step ${entry.step} is a multiple of ${accumulate}, so update` : 'It is the last micro-batch, so it updates with what is waiting';
      add({ kind: 'batch', label: String(entry.step), index, update: true, held, seen,
        caption: `${head} Held ${tidy(held)} from ${seen} examples. ${why}: mean ${tidy(held)} / ${seen} = ${f4(update.gradient)}, weight ${f4(before)} - ${learningRate} x ${f4(update.gradient)} = ${f4(update.weight)}.` }, UPDATE);
      before = update.weight;
      held = 0;
      seen = 0;
    } else {
      add({ kind: 'batch', label: String(entry.step), index, update: false, held, seen,
        caption: `${head} Held ${tidy(held)} from ${seen} examples${index === 0 ? '. No update yet: the weight stays where it is' : ''}.` }, index === 0 ? FIRST : ADD);
    }
  });
  const later = trace.accumulated.slice(updates.length);
  const sizes = bigSizes(trace);
  const big = sizes.length === 1 ? `one batch of ${sizes[0]}` : `batches of ${listOf(sizes)}`;
  add({ kind: 'epochs',
    caption: `Two more epochs: ${later.map(f4).join(', ')}. Training on ${big} directly gives the same ${trace.accumulated.length} weights.` }, EPOCHS);
  const shipped = trace.shipped;
  const left = leftoverOf(trace);
  const unused = left === 1 ? `It also never uses micro-batch ${contributions.length}.`
    : left > 1 ? `It also never uses micro-batches ${listOf(contributions.slice(-left).map((entry) => entry.step))}.`
      : 'Nothing is left over here, so it uses every micro-batch, and the step alone is wrong.';
  add({ kind: 'shipped',
    caption: `What shipped adds the ${accumulate} gradients and never divides: its first step lands on ${f4(shipped[0])}, ${accumulate} times too far. Then ${shipped.slice(1).map(f4).join(', then ')}, further out each time. ${unused}` }, SHIPPED);
  const p = trace.practice;
  add({ kind: 'practice',
    caption: `Practice variation: micro-batches of ${p.sizes.join(', ')} examples, updating when at least ${p.minExamples} are waiting. The updates use ${listOf(p.updates.map((u) => u.examples))} examples, and the weight goes to ${p.updates.map((u) => f4(u.weight)).join(', then ')}.` }, PRACTICE);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

// How the figure moves: the cards drop in from left to right, then the box, and the weight line draws itself
// across, each tick dropping in as the line passes it and the dashed mark coming down at three; for each
// micro-batch an amber outline closes in on its card, its gradient sum drops onto it, and a copy flies down into the
// box, landing as the held sum and the count change and drop into place; on an update the mean and the step drop
// in, the marker slides along the line, and the box empties as it arrives; in the later epochs the marker glides
// from weight to weight; what shipped sends a red marker jumping from weight to weight below the line; every note
// drops in.
export const DROP = 8, CLOSE_IN = 6;
const OUTLINE_FOR = 0.3, WRITE_AT = 0.2, WRITE_FOR = 0.3, CHANGE_FOR = 0.3, LINES_FOR = 0.3, LINES_STEP = 0.15;
const BOX_AT = 1.2, BOX_FOR = 0.4, AXIS_AT = 1.8, AXIS_FOR = 0.9, DASH_AT = 2.6, DASH_FOR = 0.4, TICK_FOR = 0.12;
const GLIDE_AT = 0.3, GLIDE_FOR = 2.0, HOP_AT = 0.5, HOP_FOR = 2.4;

// The drawable state at `elapsed` seconds: which micro-batches have been added,
// what is held and how many examples stand behind it, the weight on its line,
// the rows of the comparison, and the caption.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const batchBeats = timeline.beats.map((b, at) => ({ ...b, at })).filter((b) => b.kind === 'batch');
  const indexOf = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (index, from, duration) => (beatIndex > index ? 1 : (beatIndex === index ? ramp(local, from, duration) : 0));
  const intro = beat.kind === 'intro';

  // The micro-batch cards: each drops in, and in its own beat an outline closes in on it and its gradient sum
  // drops onto it.
  const cards = data.microBatches.map((examples, index) => {
    const own = batchBeats[index];
    const active = beatIndex === own.at;
    const added = beatIndex > own.at || (active && local >= SUM_AT);
    return { step: index + 1, examples, alpha: intro ? ramp(local, 0.2 + index * 0.3, 0.4) : 1,
      active, added, sum: trace.contributions[index].sum, weight: trace.contributions[index].weight,
      outline: active ? ramp(local, 0, OUTLINE_FOR) : 0,
      written: beatIndex > own.at ? 1 : (active ? ramp(local, WRITE_AT, WRITE_FOR) : 0) };
  });

  // What is held, and the weight: both follow the micro-batch beats.
  let held = 0;
  let seen = 0;
  let weight = 0;
  let move = null;
  let heldIn = 1;               // how far the held sum and the count have dropped into place since they last changed
  let flight = null;            // the gradient sum of the card in hand, on its way down into the box
  const reached = [];           // the accumulated loop's weights drawn so far
  for (const own of batchBeats) {
    const entry = trace.contributions[own.index];
    const update = own.update ? trace.updates.find((candidate) => candidate.step === entry.step) : null;
    if (beatIndex > own.at) {
      if (update) { held = 0; seen = 0; weight = update.weight; reached.push(update.weight); } else { held = own.held; seen = own.seen; }
    } else if (beatIndex === own.at) {
      const leaves = WRITE_AT + WRITE_FOR;
      if (local > leaves && local < SUM_AT) flight = { index: own.index, text: tidy(entry.sum), p: ramp(local, leaves, SUM_AT - leaves) };
      if (local >= SUM_AT) { held = own.held; seen = own.seen; heldIn = ramp(local, SUM_AT, CHANGE_FOR); }
      if (update && local >= UPDATE_AT) {
        const progress = ease(ramp(local, UPDATE_AT, MOVE));
        move = { from: weight, to: update.weight, progress, gradient: update.gradient, held: own.held, seen: own.seen,
          lines: [ramp(local, UPDATE_AT, LINES_FOR), ramp(local, UPDATE_AT + LINES_STEP, LINES_FOR)] };
        weight += (update.weight - weight) * progress;
        if (progress >= 1) { held = 0; seen = 0; reached.push(update.weight); heldIn = ramp(local, UPDATE_AT + MOVE, CHANGE_FOR); }
      }
    }
  }
  const epochsIndex = indexOf('epochs');
  const shippedIndex = indexOf('shipped');
  const practiceIndex = indexOf('practice');
  // The later epochs: the marker glides from weight to weight, and each weight joins the row as the marker reaches it.
  const later = trace.accumulated.slice(trace.updates.length);
  const legs = beatIndex > epochsIndex ? later.length : (beatIndex === epochsIndex ? ramp(local, GLIDE_AT, GLIDE_FOR) * later.length : 0);
  const laterShown = Math.min(later.length, Math.floor(legs + 1e-9));
  for (let index = 0; index < laterShown; index += 1) reached.push(later[index]);
  if (laterShown > 0) weight = later[laterShown - 1];
  const glide = laterShown < later.length && legs - laterShown > 0 ? { from: weight, to: later[laterShown], p: legs - laterShown } : null;
  // What shipped: a red marker jumps from weight to weight, and each weight is written down as it lands.
  const hops = beatIndex > shippedIndex ? trace.shipped.length : (beatIndex === shippedIndex ? ramp(local, HOP_AT, HOP_FOR) * trace.shipped.length : 0);
  const shippedShown = Math.min(trace.shipped.length, Math.floor(hops + 1e-9));
  const hop = shippedShown < trace.shipped.length && hops - shippedShown > 0
    ? { from: shippedShown ? trace.shipped[shippedShown - 1] : 0, to: trace.shipped[shippedShown], p: hops - shippedShown } : null;

  return { t, beatIndex, beat: beat.kind, caption: beat.caption, learningRate: trace.learningRate, accumulate: trace.accumulate,
    cards, held, seen, weight, move, reached, direct: state(epochsIndex, 2.4, 0.5),
    shipped: trace.shipped.slice(0, shippedShown), shippedAll: trace.shipped, shippedNote: state(shippedIndex, 3.4, 0.5),
    practice: finished ? 1 : state(practiceIndex, 0.6, 0.5), practiceRun: trace.practice, accumulated: trace.accumulated, big: bigSizes(trace), leftover: leftoverOf(trace), finished,
    heldIn, flight, glide, hop,
    box: intro ? ramp(local, BOX_AT, BOX_FOR) : 1, axis: intro ? ease(ramp(local, AXIS_AT, AXIS_FOR)) : 1, dash: intro ? ramp(local, DASH_AT, DASH_FOR) : 1 };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', LINE = '#232c40', BG = '#0d1119', PANEL = '#141b2b';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
export const COLOR = { ink: INK, dim: DIM, line: LINE, panel: PANEL, green: GREEN, amber: AMBER, red: RED };
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
const LEFT = 28;
export const CARD_Y = 58, CARD_W = 156, CARD_H = 66, CARD_GAP = 16;
export const HELD = { x: LEFT, y: 146, w: 392, h: 96 };
const ROWS = { x: 448, y: 146 };
export const AXIS = { x0: 70, x1: 850, y: 338, low: -5, high: 14 };
export const xOf = (weight) => AXIS.x0 + ((weight - AXIS.low) / (AXIS.high - AXIS.low)) * (AXIS.x1 - AXIS.x0);
const signed = (value, digits) => value.toFixed(digits);
export const TICKS = [-5, 0, 3, 5, 10, 14];
// Where the error is smallest for examples of y near 3x: the dashed mark.
export const SMALLEST = 3;
// How far a tick (or the marker at a weight) has dropped in, once the line has been drawn `axis` of the way across.
export const tickIn = (axis, weight) => ramp(axis, ((weight - AXIS.low) / (AXIS.high - AXIS.low)) * (1 - TICK_FOR), TICK_FOR);
// Where a card's gradient sum flies, in a straight line: from its number on the card to the held sum's number in
// the box, a drop above its line, where the new sum then drops into place. `width` measures a text at a font size;
// the figure measures with the canvas, and the tests count 0.6 em a character.
export function flightPath(index, width = (text, size) => text.length * size * 0.6) {
  const x = LEFT + index * (CARD_W + CARD_GAP);
  return { from: { x: x + 10 + width('gradient sum ', 10.5), y: CARD_Y + 56 },
    to: { x: HELD.x + 12 + width('held  ', 12), y: HELD.y + 42 - DROP } };
}

function drawCards(ctx, scene) {
  scene.cards.forEach((card, index) => {
    if (card.alpha <= 0) return;
    const x = LEFT + index * (CARD_W + CARD_GAP);
    const y = CARD_Y - DROP * (1 - ease(card.alpha));
    ctx.globalAlpha = card.alpha;
    ctx.fillStyle = PANEL;
    ctx.fillRect(x, y, CARD_W, CARD_H);
    ctx.strokeStyle = LINE;
    ctx.strokeRect(x, y, CARD_W, CARD_H);
    // The micro-batch in hand: an amber outline closes in on its card.
    if (card.active && card.outline > 0) {
      const out = CLOSE_IN * (1 - ease(card.outline));
      ctx.globalAlpha = card.alpha * card.outline;
      ctx.strokeStyle = AMBER;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x - out, y - out, CARD_W + 2 * out, CARD_H + 2 * out);
      ctx.lineWidth = 1;
      ctx.globalAlpha = card.alpha;
    }
    ctx.textAlign = 'left';
    ctx.font = `10.5px ${MONO}`;
    ctx.fillStyle = card.active ? AMBER : DIM;
    ctx.fillText(`micro-batch ${card.step}`, x + 10, y + 18);
    ctx.font = `12px ${MONO}`;
    ctx.fillStyle = INK;
    ctx.fillText(card.examples.map(([a, b]) => `(${a}, ${b})`).join(' '), x + 10, y + 38);
    if (card.written > 0) {
      ctx.globalAlpha = card.alpha * card.written;
      ctx.font = `10.5px ${MONO}`;
      ctx.fillStyle = DIM;
      ctx.fillText(`gradient sum ${tidy(card.sum)}`, x + 10, y + 56 - DROP * (1 - ease(card.written)));
    }
    ctx.globalAlpha = 1;
  });
}

function drawHeld(ctx, scene) {
  if (scene.box <= 0) return;
  const { x, w, h } = HELD;
  const y = HELD.y - DROP * (1 - ease(scene.box));
  ctx.globalAlpha = scene.box;
  ctx.fillStyle = PANEL;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = scene.move && scene.move.progress < 1 ? GREEN : LINE;
  ctx.strokeRect(x, y, w, h);
  ctx.textAlign = 'left';
  ctx.font = `10.5px ${MONO}`;
  ctx.fillStyle = DIM;
  ctx.fillText('waiting for an update', x + 12, y + 20);
  // The held sum and the count drop into place whenever they change.
  const line = y + 42 - DROP * (1 - ease(scene.heldIn));
  ctx.font = `12px ${MONO}`;
  ctx.fillStyle = INK;
  ctx.fillText(`held  ${tidy(scene.held)}`, x + 12, line);
  ctx.fillText(`seen  ${scene.seen} examples`, x + 150, line);
  if (scene.move) {
    const [mean, step] = scene.move.lines;
    ctx.fillStyle = GREEN;
    if (mean > 0) {
      ctx.globalAlpha = mean;
      ctx.fillText(`mean ${tidy(scene.move.held)} / ${scene.move.seen} = ${signed(scene.move.gradient, 4)}`, x + 12, y + 64 - DROP * (1 - ease(mean)));
    }
    if (step > 0) {
      ctx.globalAlpha = step;
      ctx.fillText(`weight ${f4(scene.move.from)} - ${scene.learningRate} x ${signed(scene.move.gradient, 4)} = ${f4(scene.move.to)}`, x + 12, y + 84 - DROP * (1 - ease(step)));
    }
  } else {
    ctx.font = `10.5px ${MONO}`;
    ctx.fillStyle = DIM;
    ctx.fillText(`update on every ${ordinal(scene.accumulate)} micro-batch, and on the last one`, x + 12, y + 64);
    ctx.fillText('the mean is the held sum over the examples seen', x + 12, y + 82);
  }
  ctx.globalAlpha = 1;
}

function drawRows(ctx, scene) {
  const { x, y } = ROWS;
  ctx.textAlign = 'left';
  ctx.font = `10.5px ${MONO}`;
  ctx.fillStyle = DIM;
  ctx.fillText('weight after each update, three epochs', x, y + 20);
  const row = (offset, color, label, values, alpha) => {
    if (alpha <= 0) return;
    const at = y + offset - DROP * (1 - ease(alpha));
    ctx.globalAlpha = alpha;
    ctx.font = `10.5px ${MONO}`;
    ctx.fillStyle = DIM;
    ctx.fillText(label, x, at);
    ctx.font = `11px ${MONO}`;
    ctx.fillStyle = color;
    ctx.fillText(values, x + 84, at);
    ctx.globalAlpha = 1;
  };
  row(42, GREEN, 'accumulated', scene.reached.map(f4).join(' '), scene.reached.length ? 1 : 0);
  row(62, DIM, bigLabel(scene.big), `the same ${WORDS[scene.accumulated.length]} weights`, scene.direct);
  row(82, RED, 'what shipped', scene.shipped.map((value) => signed(value, 4)).join(' '), scene.shipped.length ? 1 : 0);
}

function drawAxis(ctx, scene) {
  const { x0, x1, y } = AXIS;
  // The line draws itself across from the left, and each tick drops in as the line passes it.
  if (scene.axis > 0) {
    ctx.strokeStyle = LINE;
    ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x0 + (x1 - x0) * scene.axis, y); ctx.stroke();
  }
  ctx.font = `10.5px ${MONO}`;
  ctx.textAlign = 'center';
  for (const tick of TICKS) {
    const shown = tickIn(scene.axis, tick);
    if (shown <= 0) continue;
    const fall = DROP * (1 - ease(shown));
    ctx.globalAlpha = shown;
    ctx.strokeStyle = LINE;
    ctx.beginPath(); ctx.moveTo(xOf(tick), y - 4 - fall); ctx.lineTo(xOf(tick), y + 4 - fall); ctx.stroke();
    ctx.fillStyle = DIM;
    ctx.fillText(String(tick), xOf(tick), y + 18 - fall);
  }
  const titled = tickIn(scene.axis, AXIS.low);
  if (titled > 0) {
    ctx.globalAlpha = titled;
    ctx.textAlign = 'left';
    ctx.fillStyle = DIM;
    ctx.fillText('the weight', LEFT, y - 62 - DROP * (1 - ease(titled)));
  }
  // Where the error is smallest: y = 3x, near 3. A short mark, kept clear of
  // the tick label below it and of the marker's own number above it; it comes down once the line is drawn.
  if (scene.dash > 0) {
    ctx.globalAlpha = scene.dash;
    ctx.textAlign = 'right';
    ctx.fillStyle = DIM;
    ctx.fillText(`dashed mark: near ${SMALLEST} the error is smallest`, x1, y - 62 - DROP * (1 - ease(scene.dash)));
    ctx.strokeStyle = DIM;
    ctx.setLineDash([3, 3]);
    ctx.beginPath(); ctx.moveTo(xOf(SMALLEST), y - 15); ctx.lineTo(xOf(SMALLEST), y - 15 + 20 * ease(scene.dash)); ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.globalAlpha = 1;

  // The accumulated loop, above the line: the marker drops in as the line reaches zero, slides on an update, and
  // glides from weight to weight in the later epochs.
  const up = y - 22;
  const marked = tickIn(scene.axis, 0);
  if (marked > 0) {
    const fall = DROP * (1 - ease(marked));
    const at = scene.glide ? lerp(scene.glide.from, scene.glide.to, ease(scene.glide.p)) : scene.weight;
    ctx.globalAlpha = marked;
    ctx.strokeStyle = GREEN;
    ctx.fillStyle = GREEN;
    const points = [0, ...scene.reached];
    ctx.beginPath(); ctx.moveTo(xOf(0), up - fall);
    for (const point of points.slice(1)) ctx.lineTo(xOf(point), up - fall);
    if ((scene.move && scene.move.progress < 1) || scene.glide) ctx.lineTo(xOf(at), up - fall);
    ctx.stroke();
    for (const point of points) ctx.fillRect(xOf(point) - 2, up - 2 - fall, 4, 4);
    ctx.beginPath(); ctx.arc(xOf(at), up - fall, 5, 0, Math.PI * 2); ctx.fill();
    ctx.textAlign = 'left';
    ctx.font = `11px ${MONO}`;
    ctx.fillText(f4(at), xOf(at) + 10, up + 4 - fall);
    ctx.globalAlpha = 1;
  }

  // What shipped, below the line: a red marker jumps from weight to weight, and each landing is written down.
  if (scene.shipped.length || scene.hop) {
    const down = y + 40;
    const at = scene.hop ? lerp(scene.hop.from, scene.hop.to, ease(scene.hop.p)) : null;
    ctx.strokeStyle = RED;
    ctx.fillStyle = RED;
    ctx.textAlign = 'center';
    ctx.font = `11px ${MONO}`;
    const jumps = [0, ...scene.shipped];
    ctx.beginPath(); ctx.moveTo(xOf(0), down);
    for (const point of jumps.slice(1)) ctx.lineTo(xOf(point), down);
    if (at !== null) ctx.lineTo(xOf(at), down);
    ctx.stroke();
    jumps.forEach((point, index) => {
      ctx.fillRect(xOf(point) - 2, down - 2, 4, 4);
      if (index > 0) ctx.fillText(`${index}: ${signed(point, 2)}`, xOf(point), down + 16);
    });
    if (at !== null) { ctx.beginPath(); ctx.arc(xOf(at), down, 4, 0, Math.PI * 2); ctx.fill(); }
  }
}

// The gradient sum of the card in hand, on its way down into the box.
function drawFlight(ctx, scene) {
  if (!scene.flight) return;
  const width = (text, size) => {
    ctx.font = `${size}px ${MONO}`;
    const measured = ctx.measureText(text);
    return measured && measured.width > 0 ? measured.width : text.length * size * 0.6;
  };
  const { from, to } = flightPath(scene.flight.index, width);
  const p = ease(scene.flight.p);
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
  ctx.font = `${lerp(10.5, 12, p).toFixed(2)}px ${MONO}`;
  ctx.fillStyle = INK;
  ctx.fillText(scene.flight.text, lerp(from.x, to.x, p), lerp(from.y, to.y, p));
}

export function drawScene(ctx, scene) {
  ctx.globalAlpha = 1;
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.lineWidth = 1;
  ctx.font = `13px ${MONO}`;
  ctx.fillStyle = INK;
  ctx.fillText('gradient accumulation: add up the micro-batches, divide by the examples, then update', LEFT, 36);
  drawCards(ctx, scene);
  drawHeld(ctx, scene);
  drawRows(ctx, scene);
  drawAxis(ctx, scene);
  drawFlight(ctx, scene);
  ctx.textAlign = 'left';
  if (scene.shippedNote > 0) {
    ctx.globalAlpha = scene.shippedNote;
    ctx.font = `10.5px ${MONO}`;
    ctx.fillStyle = RED;
    const tail = scene.leftover === 1 ? ', and no update for the last micro-batch'
      : scene.leftover > 1 ? `, and no update for the last ${WORDS[scene.leftover]} micro-batches` : '';
    ctx.fillText(`what shipped: the sum of ${scene.accumulate} gradients, never divided${tail}`, LEFT, 418 - DROP * (1 - ease(scene.shippedNote)));
    ctx.globalAlpha = 1;
  }
  if (scene.practice > 0) {
    const p = scene.practiceRun;
    ctx.globalAlpha = scene.practice;
    ctx.font = `10.5px ${MONO}`;
    ctx.fillStyle = AMBER;
    ctx.fillText(practiceLine(p), LEFT, 438 - DROP * (1 - ease(scene.practice)));
    ctx.globalAlpha = 1;
  }
  // The key.
  ctx.font = `10.5px ${MONO}`;
  ctx.fillStyle = AMBER; ctx.fillRect(LEFT, 458, 10, 10);
  ctx.fillStyle = DIM; ctx.fillText('the micro-batch in hand', LEFT + 16, 467);
  ctx.fillStyle = GREEN; ctx.fillRect(220, 458, 10, 10);
  ctx.fillStyle = DIM; ctx.fillText('accumulated (this lesson)', 236, 467);
  ctx.fillStyle = RED; ctx.fillRect(430, 458, 10, 10);
  ctx.fillStyle = DIM; ctx.fillText('what shipped', 446, 467);
  ctx.globalAlpha = 1;
}
