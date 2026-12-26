// The lesson's animation, without a DOM: the same groups, optimizer_steps,
// shipped_steps, and learning_rate as solution.py (and the practice answer's
// optimizer_steps_dropping), run on the same run (python/fixtures/run.json),
// recorded as a trace, laid out on a reading-pace timeline, and turned into a
// drawable scene for any moment. Tests compare the trace with
// python/fixtures/expected-trace.json, which the Python suite derives from the
// real functions, so the picture cannot drift.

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
  const { examples, batchSize, accumulate, epochs, warmupShare, samples } = data;
  const batches = groups(examples, batchSize);
  const steps = optimizerSteps(examples, batchSize, accumulate, epochs);
  const schedule = (total) => {
    const warmup = Math.round(warmupShare * total);
    const rates = Array.from({ length: steps }, (_, step) => learningRate(step, total, warmup));
    return { steps: total, warmup, warmupShare: (warmup / steps).toFixed(4), last: rates.at(-1).toFixed(4), mean: (rates.reduce((sum, rate) => sum + rate, 0) / steps).toFixed(4),
      samples: Object.fromEntries(samples.map((step) => [String(step), rates[step].toFixed(4)])) };
  };
  return {
    run: { examples, batchSize, accumulate, epochs },
    count: { batches, lastBatch: examples % batchSize, inEpoch: groups(batches, accumulate), lastGroup: batches % accumulate, steps },
    shipped: schedule(shippedSteps(examples, batchSize, epochs)),
    counted: schedule(steps),
    practice: { dropping: optimizerStepsDropping(examples, batchSize, accumulate, epochs), tiny: optimizerStepsDropping(30, batchSize, accumulate, 2) },
  };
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
  push('steps', `The optimizer steps once for every ${run.accumulate} micro-batches. ${thousands(count.batches)} make ${count.inEpoch - 1} full groups, and ${count.lastGroup} are left for one more step: ${count.inEpoch} in an epoch, and ${count.steps} in ${run.epochs} epochs.`);
  push('shipped', `What shipped divided examples times epochs by the batch size: ${thousands(shipped.steps)}. That counts micro-batches, not steps. Its schedule warms up for ${shipped.warmup} steps and then falls slowly to zero at step ${thousands(shipped.steps)}.`);
  push('cut', `But the run has ${count.steps} steps, and training ends here, with the schedule a quarter done. Warmup took ${percent(shipped.warmupShare, 0)} of the run, and the last step runs at ${percent(shipped.last)} of the peak.`);
  push('counted', `With the right count the schedule fits the run: warmup for ${counted.warmup} steps, and the learning rate comes down to zero at the last step.`);
  push('mean', `Over the whole run the model trained at ${percent(shipped.mean)} of the peak rate on average. The schedule was designed for ${percent(counted.mean)}.`);
  push('practice', `Practice variation: count for a loop that drops what is left over. It takes ${practice.dropping} steps here, and on 30 examples it takes ${practice.tiny === 0 ? 'none' : practice.tiny}.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ramp = (t, from, duration) => clamp01((t - from) / duration);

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
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace,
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
  const { run, count, shipped, counted, practice } = scene.trace;
  const xOf = (step) => PLOT_X + step / shipped.steps * (PLOT_END - PLOT_X);
  const yOf = (rate) => PLOT_BASE - rate * (PLOT_BASE - PLOT_TOP);
  label(ctx, 'a schedule has to end where the run ends: at its last optimizer step', LEFT, 36, INK, 13);

  // The count, in three lines: what is asked, how it divides, and what comes out.
  say(scene.asked[0], `${thousands(run.examples)} examples in micro-batches of ${run.batchSize}:`, LEFT, 64, INK);
  say(scene.found[0], `${thousands(count.batches - 1)} full, and one of ${count.lastBatch}`, 290, 64, DIM);
  say(scene.found[0], `= ${thousands(count.batches)} micro-batches in an epoch`, 500, 64, INK);
  say(scene.asked[1], `${thousands(count.batches)} micro-batches, ${run.accumulate} for a step:`, LEFT, 82, INK);
  say(scene.found[1], `${count.inEpoch - 1} full groups, and one of ${count.lastGroup}`, 290, 82, DIM);
  say(scene.found[1], `= ${count.inEpoch} optimizer steps in an epoch`, 500, 82, INK);
  say(scene.asked[2], `${count.inEpoch} steps in an epoch, ${run.epochs} epochs:`, LEFT, 100, INK);
  say(scene.found[2], `= ${count.steps} optimizer steps in the run`, 500, 100, GREEN);

  // The chart: the share of the peak learning rate, over optimizer steps.
  if (scene.cut > 0) {
    ctx.globalAlpha = scene.cut;
    ctx.fillStyle = CELL;
    ctx.fillRect(PLOT_X, PLOT_TOP - 14, xOf(count.steps) - PLOT_X, PLOT_BASE - PLOT_TOP + 14);
    ctx.globalAlpha = 1;
  }
  ctx.strokeStyle = LINE;
  ctx.beginPath();
  ctx.moveTo(PLOT_X + 0.5, PLOT_TOP - 14); ctx.lineTo(PLOT_X + 0.5, PLOT_BASE + 0.5); ctx.lineTo(PLOT_END, PLOT_BASE + 0.5);
  ctx.stroke();
  label(ctx, 'peak', PLOT_X - 8, PLOT_TOP + 4, DIM, 10.5, 'right');
  label(ctx, 'half', PLOT_X - 8, yOf(0.5) + 4, DIM, 10.5, 'right');
  label(ctx, '0', PLOT_X - 8, PLOT_BASE + 4, DIM, 10.5, 'right');
  label(ctx, 'optimizer step 0', PLOT_X, PLOT_BASE + 18, DIM);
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
  // The schedule that shipped: bright over the steps that ran, and faint beyond them once the end of the run is marked.
  const reached = Math.round(shipped.steps * scene.shipped.drawn);
  curve(shipped.steps, shipped.warmup, reached, AMBER, 1 - 0.65 * scene.cut);
  curve(shipped.steps, shipped.warmup, Math.min(reached, count.steps), AMBER, scene.cut);
  say(scene.shipped.drawn, `step ${thousands(shipped.steps)}`, PLOT_END, PLOT_BASE + 18, AMBER, 10.5, 'right');
  say(scene.cut, 'this part of the schedule never ran', 470, yOf(0.55), DIM);

  if (scene.cut > 0) {
    const x = Math.round(xOf(count.steps)) + 0.5;
    ctx.globalAlpha = scene.cut;
    ctx.strokeStyle = INK;
    ctx.beginPath();
    ctx.moveTo(x, PLOT_TOP - 14); ctx.lineTo(x, PLOT_BASE + 6);
    ctx.stroke();
    ctx.globalAlpha = 1;
    say(scene.cut, `the run ends at step ${count.steps}`, x + 8, PLOT_TOP - 6, INK);
  }
  const dot = (alpha, rate, color, text, dy) => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(xOf(count.steps - 1), yOf(rate), 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    say(alpha, text, xOf(count.steps) + 10, yOf(rate) + dy, color);
  };
  dot(scene.shipped.end, Number(shipped.last), AMBER, `${percent(shipped.last)} of the peak at the last step`, 18);
  curve(counted.steps, counted.warmup, Math.round(counted.steps * scene.counted.drawn), GREEN, 1);
  dot(scene.counted.end, Number(counted.last), GREEN, `${percent(counted.last)} of the peak at the last step`, -6);

  // What each schedule did to the run.
  say(scene.shipped.line, `as shipped, for ${thousands(shipped.steps)} steps: warmup is ${shipped.warmup} of the ${count.steps} steps that ran (${percent(shipped.warmupShare, 0)}), and the last step runs at ${percent(shipped.last)} of the peak`, LEFT, 372, AMBER);
  say(scene.counted.line, `with the count, for ${counted.steps} steps: warmup is ${counted.warmup} steps (${percent(counted.warmupShare, 0)}), and the last step runs at ${percent(counted.last)} of the peak`, LEFT, 390, GREEN);
  say(scene.mean, `mean learning rate over the run: ${percent(shipped.mean)} of the peak as shipped, ${percent(counted.mean)} as the schedule was designed`, LEFT, 408, INK);
  say(scene.practice, `practice: a loop that drops what is left over takes ${practice.dropping} steps, and ${practice.tiny === 0 ? 'none at all' : practice.tiny} on 30 examples`, LEFT, 432, AMBER);

  // The key.
  ctx.fillStyle = AMBER; ctx.fillRect(LEFT, 455, 21, 3);
  label(ctx, 'the schedule that shipped', LEFT + 30, 462);
  ctx.fillStyle = GREEN; ctx.fillRect(250, 455, 21, 3);
  label(ctx, 'the schedule built from the count', 280, 462);
  ctx.fillStyle = CELL; ctx.fillRect(540, 450, 21, 13);
  ctx.strokeStyle = LINE; ctx.strokeRect(540.5, 450.5, 20, 12);
  label(ctx, 'the optimizer steps that ran', 570, 462);
  ctx.globalAlpha = 1;
}
