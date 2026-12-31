// The lesson's animation, without a DOM: the same groups, optimizer_steps,
// shipped_steps, and learning_rate as solution.py (and the practice answer's
// optimizer_steps_dropping), run on the same run (python/fixtures/run.json),
// recorded as a trace, laid out on a reading-pace timeline, and turned into a
// drawable scene for any moment. Tests compare the trace with
// python/fixtures/expected-trace.json, which the Python suite derives from the
// real functions, so the picture cannot drift. After each rest the figure
// replays a further run (python/fixtures/alternate-inputs.json, whose traces
// the Python suite derives in alternate-traces.json), and it refuses a run it
// cannot draw truthfully with the first limit that run breaks.

import { ease, ramp } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// groups from solution.py: how many groups of `size` hold `items`, when the last group may be short.
export function groups(items, size) {
  if (items < 0 || size < 1) throw new RangeError(`cannot put ${items} items into groups of ${size}`);
  const full = Math.floor(items / size);
  return items % size ? full + 1 : full;
}

// optimizer_steps from solution.py: a short last micro-batch counts, and so does what is left over at the end of an epoch.
export function optimizerSteps(examples, batchSize, accumulate, epochs) {
  if (examples < 1 || epochs < 1) throw new RangeError('a run needs at least 1 example and 1 epoch');
  return groups(groups(examples, batchSize), accumulate) * epochs;
}

// shipped_steps from solution.py: micro-batches, rounded down, with no thought for the accumulation.
export const shippedSteps = (examples, batchSize, epochs) => Math.floor(examples * epochs / batchSize);

// optimizer_steps_dropping from practice_answer.py: a loop that drops what is left over.
export function optimizerStepsDropping(examples, batchSize, accumulate, epochs) {
  if (examples < 1 || epochs < 1) throw new RangeError('a run needs at least 1 example and 1 epoch');
  return Math.floor(Math.floor(examples / batchSize) / accumulate) * epochs;
}

// learning_rate from solution.py: the share of the peak at a step, a straight climb and then half a cosine wave.
export function learningRate(step, total, warmup) {
  if (!(step >= 0 && step < total)) throw new RangeError(`the schedule has ${total} steps, and step ${step} is not one of them`);
  if (step < warmup) return (step + 1) / warmup;
  return 0.5 * (1 + Math.cos(Math.PI * (step - warmup) / (total - warmup)));
}

export function buildTrace(data) {
  refuseInput(data);
  const { examples, batchSize, accumulate, epochs, warmupShare, samples } = data;
  const batches = groups(examples, batchSize);
  const steps = optimizerSteps(examples, batchSize, accumulate, epochs);
  const count = { batches, lastBatch: examples % batchSize, inEpoch: groups(batches, accumulate), lastGroup: batches % accumulate, steps };
  refuseCount(data, count);
  // Each schedule as the trace prints it, and the numbers it prints from, which the limits check for rounding.
  const exact = {};
  const schedule = (name, total) => {
    const warmup = Math.round(warmupShare * total);
    const rates = Array.from({ length: steps }, (_, step) => learningRate(step, total, warmup));
    const mean = rates.reduce((sum, rate) => sum + rate, 0) / steps;
    exact[name] = { tenth: warmupShare * total, share: warmup / steps, last: rates.at(-1), mean, samples: samples.map((step) => [step, rates[step]]) };
    return { steps: total, warmup, warmupShare: (warmup / steps).toFixed(4), last: rates.at(-1).toFixed(4), mean: mean.toFixed(4),
      samples: Object.fromEntries(samples.map((step) => [String(step), rates[step].toFixed(4)])) };
  };
  const trace = {
    run: { examples, batchSize, accumulate, epochs },
    count,
    shipped: schedule('shipped', shippedSteps(examples, batchSize, epochs)),
    counted: schedule('counted', steps),
    practice: { dropping: optimizerStepsDropping(examples, batchSize, accumulate, epochs), tiny: optimizerStepsDropping(30, batchSize, accumulate, 2) },
  };
  refuseRun(trace, exact);
  refusePace(trace);
  return trace;
}

// ------------------------------------------------------------------ limits

// The runs the figure can draw truthfully. Any other is refused with the
// first limit it breaks, in words that say what would go wrong.
export const PREFIX = 'this run cannot be drawn truthfully: ';
export const EXAMPLES_MAX = 99999;    // "99,999 examples in micro-batches of 999:" ends at 280 px, short of its division at 290
export const BATCH_MAX = 999;         // the captions write the size of a micro-batch without a comma
export const ACCUMULATE_MAX = 8;      // the words for the part of the schedule that ran end at an eighth
export const EPOCHS_MIN = 2;          // the captions count the epochs in the plural
export const EPOCHS_MAX = 9;          // the schedule that shipped has at most 299,997 steps, a point at every third of them drawn in each frame
export const FRACTION = { 3: 'a third', 4: 'a quarter', 5: 'a fifth', 6: 'a sixth', 7: 'a seventh', 8: 'an eighth' };
const FIELDS = ['examples', 'batchSize', 'accumulate', 'epochs', 'warmupShare', 'samples'];
const why = (reason) => { throw new RangeError(PREFIX + reason); };
const shown = (value) => JSON.stringify(value) ?? String(value);
const plural = (count, noun) => `${thousands(count)} ${count === 1 ? noun : `${noun}s`}`;
const isObject = (value) => typeof value === 'object' && value !== null && !Array.isArray(value);
const whole = (value, low, high) => Number.isInteger(value) && value >= low && value <= high;

// A number that JavaScript and Python print apart at `digits` decimals, or may. Exactly halfway, after an even digit,
// toFixed and Math.round round up and Python rounds to the even digit. A number computed with a cosine, or as the mean
// of the rates of a run, can also come out a little apart in the two, and print the other way when it lies that near
// halfway: `near` is how near, in digits after its last decimal. A cosine one bit apart moves a rate less than a ten
// billionth of its last decimal (10), and the rates of up to 99,999 steps summed in order rather than as Python sums
// them move their mean less than a millionth (6). A rate of the warmup is one division, the same in both, and is held
// only to the exact halfway. toFixed(70) writes a double's exact value.
export function printsApart(value, digits, near = 0) {
  const exact = value.toFixed(70);
  const point = exact.indexOf('.');
  const before = digits ? exact[point + digits] : exact[point - 1];
  const rest = exact.slice(point + 1 + digits);
  if (/^50*$/.test(rest)) return Number(before) % 2 === 0;
  return near > 0 && (rest.startsWith(`5${'0'.repeat(near - 1)}`) || rest.startsWith(`4${'9'.repeat(near - 1)}`));
}
export const NEAR_COSINE = 10, NEAR_MEAN = 6;

function refuseInput(data) {
  if (!(isObject(data) && Object.keys(data).length === FIELDS.length && FIELDS.every((name) => Object.hasOwn(data, name)))) {
    why('the input is an object of exactly examples, batchSize, accumulate, epochs, warmupShare and samples');
  }
  const { examples, batchSize, accumulate, epochs, warmupShare, samples } = data;
  if (!whole(examples, 1, EXAMPLES_MAX)) why(`the run has ${shown(examples)} examples: a whole number from 1 to 99,999, so that the first line of the count ends short of its division at 290 px`);
  if (!whole(batchSize, 1, BATCH_MAX)) why(`a micro-batch holds ${shown(batchSize)} examples: a whole number from 1 to 999, which the captions write without a comma`);
  if (!whole(accumulate, 1, ACCUMULATE_MAX)) why(`gradients are accumulated over ${shown(accumulate)} micro-batches: a whole number from 1 to 8, as the words for the part of the schedule that ran end at an eighth`);
  if (!whole(epochs, EPOCHS_MIN, EPOCHS_MAX)) why(`the number of epochs is ${shown(epochs)}: a whole number from 2, as the captions count them in the plural, to 9, so that the schedule that shipped has at most 299,997 steps to draw`);
  if (warmupShare !== 0.1) why(`the warmup share is ${shown(warmupShare)}: the figure draws the lesson's schedules, which warm up for a tenth of their steps, 0.1`);
  const steps = optimizerSteps(examples, batchSize, accumulate, epochs);
  if (!(Array.isArray(samples) && samples.length > 0 && samples.every((step, index) => Number.isInteger(step) && step >= 0 && (index === 0 || step > samples[index - 1])) && samples.at(-1) < steps)) {
    why(`the samples are ${shown(samples)}: steps of the run's ${thousands(steps)}, whole numbers from 0, one or more, in increasing order`);
  }
}

// The count, before any schedule: once it passes, the run has at least two full groups of three micro-batches or more
// and two micro-batches over, so the schedule that shipped is more than twice as long as the run and holds its steps.
function refuseCount(data, count) {
  const { examples, batchSize, accumulate } = data;
  if (count.lastBatch < 2) why(`${thousands(examples)} examples in micro-batches of ${batchSize} leave ${plural(count.lastBatch, 'example')} over: the caption says two or more are left for one more micro-batch`);
  if (count.batches - 1 < 2) why(`${thousands(examples)} examples make ${count.batches - 1} full ${count.batches - 1 === 1 ? 'micro-batch' : 'micro-batches'} of ${batchSize}: the caption counts the full micro-batches in the plural, two or more`);
  if (count.lastGroup < 2) why(`${thousands(count.batches)} micro-batches in groups of ${accumulate} leave ${count.lastGroup} over: the caption says two or more are left for one more step`);
  if (count.inEpoch - 1 < 2) why(`${thousands(count.batches)} micro-batches make ${count.inEpoch - 1} full ${count.inEpoch - 1 === 1 ? 'group' : 'groups'} of ${accumulate}: the caption counts the full groups in the plural, two or more`);
}

function refuseRun(trace, exact) {
  const { run, count, shipped, counted, practice } = trace;
  // Within half a point of a fraction 1/n, in whole numbers, so that a part exactly half a point away is let through.
  const named = Math.round(shipped.steps / count.steps);
  if (!(Object.hasOwn(FRACTION, named) && 200 * Math.abs(named * count.steps - shipped.steps) <= named * shipped.steps)) {
    const part = count.steps / shipped.steps;
    why(`the run takes ${thousands(count.steps)} steps of the ${thousands(shipped.steps)} that shipped, ${(100 * part).toFixed(2)}%: the caption names the part of the schedule that ran as a third, a quarter, a fifth, a sixth, a seventh or an eighth, to within half a point`);
  }
  if (percent(counted.last) !== '0.0%') why(`the schedule built from the count ends at ${percent(counted.last)} of the peak at the last step: the caption says the learning rate comes down to zero there`);
  if (practice.tiny !== 0) {
    why(`a loop that drops what is left over takes ${plural(practice.tiny, 'step')} on the practice's 30 examples, in 2 epochs of micro-batches of ${run.batchSize} and ${run.accumulate} for a step: the caption names no epochs, and is true of every number of them only when the loop takes none`);
  }
  const ties = [];
  for (const [name, schedule, key] of [['that shipped', shipped, 'shipped'], ['built from the count', counted, 'counted']]) {
    const values = exact[key];
    ties.push([`a tenth of the ${thousands(schedule.steps)} steps of the schedule ${name}`, values.tenth, 0],
      [`the share of the run that the schedule ${name} warms up`, values.share, 4], [`the rate of the schedule ${name} at the last step`, values.last, 4, NEAR_COSINE],
      [`the mean rate of the schedule ${name}`, values.mean, 4, NEAR_MEAN], ...values.samples.map(([step, rate]) => [`the rate of the schedule ${name} at step ${step}`, rate, 4, step < schedule.warmup ? 0 : NEAR_COSINE]));
  }
  for (const [name, schedule] of [['that shipped', shipped], ['built from the count', counted]]) {
    ties.push([`in percent, the share of the run that the schedule ${name} warms up`, 100 * Number(schedule.warmupShare), 0],
      [`in percent, the rate of the schedule ${name} at the last step`, 100 * Number(schedule.last), 1], [`in percent, the mean rate of the schedule ${name}`, 100 * Number(schedule.mean), 1]);
  }
  const tie = ties.find(([, value, digits, near]) => printsApart(value, digits, near));
  if (tie) {
    const [what, value, digits, near] = tie;
    const between = digits ? `numbers of ${plural(digits, 'decimal')}` : 'whole numbers';
    if (printsApart(value, digits)) why(`${what} is ${value} exactly, halfway between two ${between}: JavaScript rounds it up and Python to the even digit, so the two would print it apart`);
    why(`${what} is ${value}, so near halfway between two ${between} that ${near === NEAR_MEAN ? 'a sum taken in another order, as Python takes it,' : 'a cosine one bit apart'} could print it the other way`);
  }
}

// With the widest numbers the limits allow, no caption comes near 60 characters a second, so this check refuses
// nothing that the limits above let through and stands behind them.
function refusePace(trace) {
  const fastest = Math.max(...buildTimeline(trace).beats.map((beat) => beat.caption.length / beat.duration));
  if (fastest > 60) why(`a caption would be read at ${fastest.toFixed(1)} characters a second, more than the 60 the captions keep to`);
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The run, its micro-batches,
// its optimizer steps, the schedule that shipped, where the run ended on it,
// the schedule built from the count, the mean rate, and the practice.
const DURATION = { intro: 4.0, batches: 4.2, steps: 4.4, shipped: 4.6, cut: 4.6, counted: 4.4, mean: 4.2, practice: 4.0 };

const thousands = (count) => count.toLocaleString('en-US');
export const percent = (text, digits = 1) => `${(100 * Number(text)).toFixed(digits)}%`;

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { run, count, shipped, counted, practice } = trace;
  push('intro', `A run: ${thousands(run.examples)} examples, micro-batches of ${run.batchSize}, gradients accumulated over ${run.accumulate} micro-batches, ${run.epochs} epochs. The schedule has to be told how many steps the optimizer will take.`);
  push('batches', `First the micro-batches. ${thousands(run.examples)} examples fill ${thousands(count.batches - 1)} micro-batches of ${run.batchSize}, and ${count.lastBatch} examples are left for one more: ${thousands(count.batches)} in an epoch.`);
  push('steps', `The optimizer steps once for every ${run.accumulate} micro-batches. ${thousands(count.batches)} make ${thousands(count.inEpoch - 1)} full groups, and ${count.lastGroup} are left for one more step: ${thousands(count.inEpoch)} in an epoch, and ${thousands(count.steps)} in ${run.epochs} epochs.`);
  push('shipped', `What shipped divided examples times epochs by the batch size: ${thousands(shipped.steps)}. That counts micro-batches, not steps. Its schedule warms up for ${thousands(shipped.warmup)} steps and then falls slowly to zero at step ${thousands(shipped.steps)}.`);
  push('cut', `But the run has ${thousands(count.steps)} steps, and training ends here, with the schedule ${FRACTION[Math.round(shipped.steps / count.steps)]} done. Warmup took ${percent(shipped.warmupShare, 0)} of the run, and the last step runs at ${percent(shipped.last)} of the peak.`);
  push('counted', `With the right count the schedule fits the run: warmup for ${thousands(counted.warmup)} steps, and the learning rate comes down to zero at the last step.`);
  push('mean', `Over the whole run the model trained at ${percent(shipped.mean)} of the peak rate on average. The schedule was designed for ${percent(counted.mean)}.`);
  push('practice', `Practice variation: count for a loop that drops what is left over. It takes ${thousands(practice.dropping)} steps here, and on 30 examples it takes ${practice.tiny === 0 ? 'none' : practice.tiny}.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

// How the figure moves: the lines of the count drop in, and rings mark the short groups that still count and what
// each line comes to. The axes of the chart grow in the first step. A pen leads each curve as it is drawn, and a ring
// closes on its peak as the warmup ends. The cut grows the white line down and the shading across the steps that
// ran; the dots grow, their labels drop in, the lines under the chart rise in, and rings mark the numbers they
// state. Two mean lines grow across the steps that ran, at the mean rate of each schedule, while rings mark them.
export const DROP = 8, CLOSE_IN = 6, RING_CLOSE = 0.3, RING_FADE = 0.4;
const AXES_AT = 2.2, AXES_GROW = 1.0;
const MEAN_GROW = 0.6;

// The drawable state at `elapsed` seconds: which lines of the count are on
// show, how far each schedule has been drawn, whether the end of the run is
// marked, and the caption.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf(kind) ? 1 : (beatIndex === indexOf(kind) ? ramp(local, from, duration) : 0));
  // The rings of this beat, each closing in and then fading before the beat ends.
  const ring = (spec, at, goneAt) => ({ ...spec, close: ramp(local, at, RING_CLOSE), gone: ramp(local, goneAt, RING_FADE) });
  const { count, shipped, counted, practice } = trace;
  const rings = [];
  const meanLines = [];
  if (beat.kind === 'batches') {
    rings.push(ring({ kind: 'text', line: 'found0a', part: `one of ${count.lastBatch}`, color: 'ink' }, 1.4, 3.4));
    rings.push(ring({ kind: 'text', line: 'found0b', part: thousands(count.batches), color: 'green' }, 1.9, 3.4));
  }
  if (beat.kind === 'steps') {
    rings.push(ring({ kind: 'text', line: 'found1a', part: `one of ${count.lastGroup}`, color: 'ink' }, 1.4, 3.8));
    rings.push(ring({ kind: 'text', line: 'found2', part: `${thousands(count.steps)} optimizer steps`, color: 'green' }, 3.0, 3.8));
  }
  if (beat.kind === 'shipped') {
    rings.push(ring({ kind: 'point', step: shipped.warmup, rate: 1, color: 'amber' }, 0.9, 2.0));
    rings.push(ring({ kind: 'text', line: 'scale', part: `step ${thousands(shipped.steps)}`, color: 'amber' }, 3.6, 3.9));
  }
  if (beat.kind === 'cut') {
    rings.push(ring({ kind: 'text', line: 'shippedLine', part: `(${percent(shipped.warmupShare, 0)})`, color: 'amber' }, 2.6, 3.8));
    rings.push(ring({ kind: 'text', line: 'shippedLine', part: `${percent(shipped.last)} of the peak`, color: 'amber' }, 3.0, 3.8));
  }
  if (beat.kind === 'counted') rings.push(ring({ kind: 'point', step: counted.warmup, rate: 1, color: 'green' }, 0.85, 1.9));
  if (beat.kind === 'mean') {
    meanLines.push({ rate: Number(shipped.mean), color: 'amber', grow: ramp(local, 1.2, MEAN_GROW), gone: ramp(local, 3.0, RING_FADE) });
    meanLines.push({ rate: Number(counted.mean), color: 'green', grow: ramp(local, 1.6, MEAN_GROW), gone: ramp(local, 3.0, RING_FADE) });
    rings.push(ring({ kind: 'text', line: 'meanLine', part: `${percent(shipped.mean)} of the peak as shipped`, color: 'amber' }, 1.2, 3.0));
    rings.push(ring({ kind: 'text', line: 'meanLine', part: `${percent(counted.mean)} as the schedule was designed`, color: 'green' }, 1.6, 3.0));
  }
  if (beat.kind === 'practice') {
    rings.push(ring({ kind: 'text', line: 'practiceLine', part: `${thousands(practice.dropping)} steps`, color: 'amber' }, 1.4, 2.9));
    rings.push(ring({ kind: 'text', line: 'practiceLine', part: practice.tiny === 0 ? 'none at all' : String(practice.tiny), color: 'amber' }, 1.8, 2.9));
  }
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace, rings, meanLines,
    axes: state('intro', AXES_AT, AXES_GROW),
    asked: [state('intro', 0.4, 0.4), state('intro', 1.0, 0.4), state('intro', 1.6, 0.4)],
    found: [state('batches', 0.6, 0.5), state('steps', 0.6, 0.5), state('steps', 2.2, 0.5)],
    shipped: { drawn: state('shipped', 0.5, 3.0), end: state('cut', 1.2, 0.5), line: state('cut', 1.9, 0.5) },
    cut: state('cut', 0.4, 0.5),
    counted: { drawn: state('counted', 0.5, 2.4), end: state('counted', 3.0, 0.4), line: state('counted', 3.3, 0.4) },
    mean: state('mean', 0.5, 0.5),
    practice: finished ? 1 : state('practice', 0.6, 0.5), finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', LINE = '#232c40', BG = '#0d1119', CELL = '#151c2b';
const GREEN = '#62d98a', AMBER = '#f0b94b';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
const LEFT = 28, PLOT_X = 70, PLOT_END = 860, PLOT_TOP = 150, PLOT_BASE = 330;
export const COLOR = { ink: INK, dim: DIM, line: LINE, cell: CELL, green: GREEN, amber: AMBER };
export { LEFT, PLOT_X, PLOT_END, PLOT_TOP, PLOT_BASE };
export const xAt = (trace, step) => PLOT_X + step / trace.shipped.steps * (PLOT_END - PLOT_X);
export const yAt = (rate) => PLOT_BASE - rate * (PLOT_BASE - PLOT_TOP);
// Every line of text that a ring can mark, as drawScene writes it: its words, where, and how it is aligned.
export function linesOf(trace) {
  const { run, count, shipped, counted, practice } = trace;
  return {
    asked0: { text: `${thousands(run.examples)} examples in micro-batches of ${run.batchSize}:`, x: LEFT, y: 64, color: INK },
    found0a: { text: `${thousands(count.batches - 1)} full, and one of ${count.lastBatch}`, x: 290, y: 64, color: DIM },
    found0b: { text: `= ${thousands(count.batches)} micro-batches in an epoch`, x: 500, y: 64, color: INK },
    asked1: { text: `${thousands(count.batches)} micro-batches, ${run.accumulate} for a step:`, x: LEFT, y: 82, color: INK },
    found1a: { text: `${thousands(count.inEpoch - 1)} full groups, and one of ${count.lastGroup}`, x: 290, y: 82, color: DIM },
    found1b: { text: `= ${thousands(count.inEpoch)} optimizer steps in an epoch`, x: 500, y: 82, color: INK },
    asked2: { text: `${thousands(count.inEpoch)} steps in an epoch, ${run.epochs} epochs:`, x: LEFT, y: 100, color: INK },
    found2: { text: `= ${thousands(count.steps)} optimizer steps in the run`, x: 500, y: 100, color: GREEN },
    scale: { text: `step ${thousands(shipped.steps)}`, x: PLOT_END, y: PLOT_BASE + 18, color: AMBER, align: 'right' },
    shippedLine: { text: `as shipped, for ${thousands(shipped.steps)} steps: warmup is ${thousands(shipped.warmup)} of the ${thousands(count.steps)} steps that ran (${percent(shipped.warmupShare, 0)}), and the last step runs at ${percent(shipped.last)} of the peak`, x: LEFT, y: 372, color: AMBER },
    countedLine: { text: `with the count, for ${thousands(counted.steps)} steps: warmup is ${thousands(counted.warmup)} steps (${percent(counted.warmupShare, 0)}), and the last step runs at ${percent(counted.last)} of the peak`, x: LEFT, y: 390, color: GREEN },
    meanLine: { text: `mean learning rate over the run: ${percent(shipped.mean)} of the peak as shipped, ${percent(counted.mean)} as the schedule was designed`, x: LEFT, y: 408, color: INK },
    practiceLine: { text: `practice: a loop that drops what is left over takes ${thousands(practice.dropping)} steps, and ${practice.tiny === 0 ? 'none at all' : practice.tiny} on 30 examples`, x: LEFT, y: 432, color: AMBER },
  };
}
// How far a thing that comes in still is from its place.
const away = (value) => DROP * (1 - ease(value));
// How far a box that closes in still stands outside its place.
const outside = (value) => CLOSE_IN * (1 - ease(value));
const textWidth = (ctx, text) => {
  const measured = ctx.measureText(text);
  return measured && measured.width ? measured.width : text.length * 6.3;
};
// The box a ring closes in on: a point of a curve, or a part of a line of text.
export function ringBox(ctx, scene, ring) {
  if (ring.kind === 'point') return [xAt(scene.trace, ring.step) - 6, yAt(ring.rate) - 6, 12, 12];
  ctx.font = `10.5px ${MONO}`;
  const line = linesOf(scene.trace)[ring.line];
  const left = line.align === 'right' ? line.x - textWidth(ctx, line.text) : line.x;
  return [left + textWidth(ctx, line.text.slice(0, line.text.indexOf(ring.part))) - 4, line.y - 11, textWidth(ctx, ring.part) + 8, 15];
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
  const say = (alpha, text, x, y, color, size = 10.5, align = 'left') => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    label(ctx, text, x, y, color, size, align);
    ctx.globalAlpha = 1;
  };
  const { count, shipped, counted } = scene.trace;
  const xOf = (step) => xAt(scene.trace, step);
  const yOf = yAt;
  const lines = linesOf(scene.trace);
  // A line of text that drops into place (or, with `below`, rises) as it comes in.
  const write = (alpha, name, below = false) => {
    const line = lines[name];
    say(alpha, line.text, line.x, line.y + (below ? away(alpha) : -away(alpha)), line.color, 10.5, line.align || 'left');
  };
  label(ctx, 'a schedule has to end where the run ends: at its last optimizer step', LEFT, 36, INK, 13);

  // The count, in three lines: what is asked, how it divides, and what comes out.
  write(scene.asked[0], 'asked0');
  write(scene.found[0], 'found0a');
  write(scene.found[0], 'found0b');
  write(scene.asked[1], 'asked1');
  write(scene.found[1], 'found1a');
  write(scene.found[1], 'found1b');
  write(scene.asked[2], 'asked2');
  write(scene.found[2], 'found2');

  // The chart: the share of the peak learning rate, over optimizer steps.
  if (scene.cut > 0) {
    ctx.globalAlpha = scene.cut;
    ctx.fillStyle = CELL;
    ctx.fillRect(PLOT_X, PLOT_TOP - 14, (xOf(count.steps) - PLOT_X) * ease(scene.cut), PLOT_BASE - PLOT_TOP + 14);     // the shading grows across the steps that ran
    ctx.globalAlpha = 1;
  }
  if (scene.axes > 0) {
    // The axes grow out of the corner in the first step.
    const grow = ease(scene.axes);
    ctx.strokeStyle = LINE;
    ctx.beginPath();
    ctx.moveTo(PLOT_X + 0.5, PLOT_BASE + 0.5 + (PLOT_TOP - 14 - PLOT_BASE - 0.5) * grow); ctx.lineTo(PLOT_X + 0.5, PLOT_BASE + 0.5);
    ctx.lineTo(PLOT_X + 0.5 + (PLOT_END - PLOT_X - 0.5) * grow, PLOT_BASE + 0.5);
    ctx.stroke();
    say(scene.axes, 'peak', PLOT_X - 8, PLOT_TOP + 4 - away(scene.axes), DIM, 10.5, 'right');
    say(scene.axes, 'half', PLOT_X - 8, yOf(0.5) + 4 - away(scene.axes), DIM, 10.5, 'right');
    say(scene.axes, '0', PLOT_X - 8, PLOT_BASE + 4 - away(scene.axes), DIM, 10.5, 'right');
    say(scene.axes, 'optimizer step 0', PLOT_X, PLOT_BASE + 18 - away(scene.axes), DIM);
  }
  const curve = (total, warmup, upTo, color, alpha) => {
    if (upTo <= 0 || alpha <= 0) return;
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let step = 0; step < upTo; step += 3) {
      const x = xOf(step);
      const y = yOf(learningRate(Math.min(step, total - 1), total, warmup));
      if (step) ctx.lineTo(x, y); else ctx.moveTo(x, y);
    }
    ctx.lineTo(xOf(upTo - 1), yOf(learningRate(upTo - 1, total, warmup)));
    ctx.stroke();
    ctx.lineWidth = 1;
    ctx.globalAlpha = 1;
  };
  // A pen leads a curve while it is drawn: a dot at its newest point.
  const pen = (total, warmup, upTo, drawn, color) => {
    if (!(drawn > 0 && drawn < 1) || upTo < 1) return;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(xOf(upTo - 1), yOf(learningRate(upTo - 1, total, warmup)), 3.5, 0, Math.PI * 2);
    ctx.fill();
  };
  // The schedule that shipped: bright over the steps that ran, and faint beyond them once the end of the run is marked.
  const reached = Math.round(shipped.steps * scene.shipped.drawn);
  curve(shipped.steps, shipped.warmup, reached, AMBER, 1 - 0.65 * scene.cut);
  curve(shipped.steps, shipped.warmup, Math.min(reached, count.steps), AMBER, scene.cut);
  pen(shipped.steps, shipped.warmup, reached, scene.shipped.drawn, AMBER);
  write(scene.shipped.drawn, 'scale');
  say(scene.cut, 'this part of the schedule never ran', 470, yOf(0.55) - away(scene.cut), DIM);

  if (scene.cut > 0) {
    const x = Math.round(xOf(count.steps)) + 0.5;
    ctx.globalAlpha = scene.cut;
    ctx.strokeStyle = INK;
    ctx.beginPath();
    ctx.moveTo(x, PLOT_TOP - 14); ctx.lineTo(x, PLOT_TOP - 14 + (PLOT_BASE + 20 - PLOT_TOP) * ease(scene.cut));     // the end of the run is drawn down the chart
    ctx.stroke();
    ctx.globalAlpha = 1;
    say(scene.cut, `the run ends at step ${thousands(count.steps)}`, x + 8, PLOT_TOP - 6 - away(scene.cut), INK);
  }
  const dot = (alpha, rate, color, text, dy) => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(xOf(count.steps - 1), yOf(rate), 4 * ease(alpha), 0, Math.PI * 2);     // the dot grows on the last step
    ctx.fill();
    ctx.globalAlpha = 1;
    say(alpha, text, xOf(count.steps) + 10, yOf(rate) + dy - away(alpha), color);
  };
  dot(scene.shipped.end, Number(shipped.last), AMBER, `${percent(shipped.last)} of the peak at the last step`, 18);
  const countedUpTo = Math.round(counted.steps * scene.counted.drawn);
  curve(counted.steps, counted.warmup, countedUpTo, GREEN, 1);
  pen(counted.steps, counted.warmup, countedUpTo, scene.counted.drawn, GREEN);
  dot(scene.counted.end, Number(counted.last), GREEN, `${percent(counted.last)} of the peak at the last step`, -6);

  // The mean rate of each schedule over the steps that ran, grown across them for a moment.
  for (const mean of scene.meanLines) {
    if (mean.grow <= 0 || mean.gone >= 1) continue;
    ctx.globalAlpha = 1 - mean.gone;
    ctx.strokeStyle = mean.color === 'amber' ? AMBER : GREEN;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(xOf(0), yOf(mean.rate)); ctx.lineTo(xOf(0) + (xOf(count.steps - 1) - xOf(0)) * ease(mean.grow), yOf(mean.rate));
    ctx.stroke();
    ctx.lineWidth = 1;
    ctx.globalAlpha = 1;
  }

  // What each schedule did to the run: the lines rise into place.
  write(scene.shipped.line, 'shippedLine', true);
  write(scene.counted.line, 'countedLine', true);
  write(scene.mean, 'meanLine', true);
  write(scene.practice, 'practiceLine', true);

  // The key.
  ctx.fillStyle = AMBER; ctx.fillRect(LEFT, 455, 21, 3);
  label(ctx, 'the schedule that shipped', LEFT + 30, 462);
  ctx.fillStyle = GREEN; ctx.fillRect(250, 455, 21, 3);
  label(ctx, 'the schedule built from the count', 280, 462);
  ctx.fillStyle = CELL; ctx.fillRect(540, 450, 21, 13);
  ctx.strokeStyle = LINE; ctx.strokeRect(540.5, 450.5, 20, 12);
  label(ctx, 'the optimizer steps that ran', 570, 462);
  ctx.globalAlpha = 1;

  // The rings, drawn last so they sit over what they mark.
  const RING_COLOR = { green: GREEN, amber: AMBER, ink: INK };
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
