// The lesson's animation, without a DOM: the same gradient_sum, train_epoch,
// and shipped_epoch as solution.py (and the practice answer's trigger on
// examples waiting), run on the same ten examples
// (python/fixtures/batches.json), recorded as a trace, laid out on a
// reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which the
// Python suite derives from the real functions, so the picture cannot drift.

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
  const big = [microBatches.slice(0, accumulate).flat(), ...microBatches.slice(accumulate)];
  const practice = trainEpochByExamples(0, ragged, learningRate, minExamples);
  return {
    learningRate,
    accumulate,
    contributions,
    updates: records(first.updates),
    accumulated: threeEpochs(trainEpoch, microBatches, learningRate, accumulate).map(six),
    direct: threeEpochs(trainEpoch, big, learningRate, 1).map(six),
    shipped: threeEpochs(shippedEpoch, microBatches, learningRate, accumulate).map(six),
    practice: { sizes: ragged.map((batch) => batch.length), minExamples, updates: records(practice.updates), weight: six(practice.weight) },
  };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The first micro-batch is walked
// slowly, the next two only add to the running total, the fourth triggers the
// update, the fifth is the leftover, and then the three loops are compared.
const INTRO = 3.2;
const FIRST = 2.6;
const ADD = 1.8;
const UPDATE = 3.6;
const EPOCHS = 3.4;
const SHIPPED = 4.4;
const PRACTICE = 3.4;
const SUM_AT = 0.4;             // inside a micro-batch beat: its gradient sum is written and added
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
  add({ kind: 'epochs',
    caption: `Two more epochs: ${later.map(f4).join(', ')}. Training on batches of ${per * accumulate} and ${total - per * accumulate} directly gives the same ${trace.accumulated.length} weights.` }, EPOCHS);
  const shipped = trace.shipped;
  add({ kind: 'shipped',
    caption: `What shipped adds the ${accumulate} gradients and never divides: its first step lands on ${f4(shipped[0])}, ${accumulate} times too far. Then ${shipped.slice(1).map(f4).join(', then ')}, further out each time. It also never uses micro-batch ${contributions.length}.` }, SHIPPED);
  const p = trace.practice;
  add({ kind: 'practice',
    caption: `Practice variation: micro-batches of ${p.sizes.join(', ')} examples, updating when at least ${p.minExamples} are waiting. The updates use ${p.updates.map((u) => u.examples).join(' and ')} examples, and the weight goes to ${p.updates.map((u) => f4(u.weight)).join(', then ')}.` }, PRACTICE);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

const easeInOut = (p) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ramp = (t, from, duration) => clamp01((t - from) / duration);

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

  // The micro-batch cards.
  const cards = data.microBatches.map((examples, index) => {
    const own = batchBeats[index];
    const added = beatIndex > own.at || (beatIndex === own.at && local >= SUM_AT);
    return { step: index + 1, examples, alpha: beat.kind === 'intro' ? ramp(local, 0.2 + index * 0.3, 0.4) : 1,
      active: beatIndex === own.at, added, sum: trace.contributions[index].sum, weight: trace.contributions[index].weight };
  });

  // What is held, and the weight: both follow the micro-batch beats.
  let held = 0;
  let seen = 0;
  let weight = 0;
  let move = null;
  const reached = [];           // the accumulated loop's weights drawn so far
  for (const own of batchBeats) {
    const entry = trace.contributions[own.index];
    const update = own.update ? trace.updates.find((candidate) => candidate.step === entry.step) : null;
    if (beatIndex > own.at) {
      if (update) { held = 0; seen = 0; weight = update.weight; reached.push(update.weight); } else { held = own.held; seen = own.seen; }
    } else if (beatIndex === own.at) {
      if (local >= SUM_AT) { held = own.held; seen = own.seen; }
      if (update && local >= UPDATE_AT) {
        const progress = easeInOut(ramp(local, UPDATE_AT, MOVE));
        move = { from: weight, to: update.weight, progress, gradient: update.gradient, held: own.held, seen: own.seen };
        weight += (update.weight - weight) * progress;
        if (progress >= 1) { held = 0; seen = 0; reached.push(update.weight); }
      }
    }
  }
  const epochsIndex = indexOf('epochs');
  const shippedIndex = indexOf('shipped');
  const practiceIndex = indexOf('practice');
  const later = trace.accumulated.slice(trace.updates.length);
  const laterShown = beatIndex > epochsIndex ? later.length : (beatIndex === epochsIndex ? Math.min(later.length, Math.floor(ramp(local, 0.3, 2.0) * later.length + 1e-9)) : 0);
  for (let index = 0; index < laterShown; index += 1) reached.push(later[index]);
  if (laterShown > 0) weight = later[laterShown - 1];
  const shippedShown = beatIndex > shippedIndex ? trace.shipped.length
    : (beatIndex === shippedIndex ? Math.min(trace.shipped.length, Math.floor(ramp(local, 0.5, 2.4) * trace.shipped.length + 1e-9)) : 0);

  return { t, beatIndex, beat: beat.kind, caption: beat.caption, learningRate: trace.learningRate, accumulate: trace.accumulate,
    cards, held, seen, weight, move, reached, direct: state(epochsIndex, 2.4, 0.5),
    shipped: trace.shipped.slice(0, shippedShown), shippedAll: trace.shipped, shippedNote: state(shippedIndex, 3.4, 0.5),
    practice: finished ? 1 : state(practiceIndex, 0.6, 0.5), practiceRun: trace.practice, accumulated: trace.accumulated, finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', LINE = '#232c40', BG = '#0d1119', PANEL = '#141b2b';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
const LEFT = 28;
const CARD_Y = 58, CARD_W = 156, CARD_H = 66, CARD_GAP = 16;
const HELD = { x: LEFT, y: 146, w: 392, h: 96 };
const ROWS = { x: 448, y: 146 };
export const AXIS = { x0: 70, x1: 850, y: 338, low: -5, high: 14 };
const xOf = (weight) => AXIS.x0 + ((weight - AXIS.low) / (AXIS.high - AXIS.low)) * (AXIS.x1 - AXIS.x0);
const signed = (value, digits) => value.toFixed(digits);

function drawCards(ctx, scene) {
  scene.cards.forEach((card, index) => {
    if (card.alpha <= 0) return;
    const x = LEFT + index * (CARD_W + CARD_GAP);
    ctx.globalAlpha = card.alpha;
    ctx.fillStyle = PANEL;
    ctx.fillRect(x, CARD_Y, CARD_W, CARD_H);
    ctx.strokeStyle = card.active ? AMBER : LINE;
    ctx.lineWidth = card.active ? 1.5 : 1;
    ctx.strokeRect(x, CARD_Y, CARD_W, CARD_H);
    ctx.lineWidth = 1;
    ctx.textAlign = 'left';
    ctx.font = `10.5px ${MONO}`;
    ctx.fillStyle = card.active ? AMBER : DIM;
    ctx.fillText(`micro-batch ${card.step}`, x + 10, CARD_Y + 18);
    ctx.font = `12px ${MONO}`;
    ctx.fillStyle = INK;
    ctx.fillText(card.examples.map(([a, b]) => `(${a}, ${b})`).join(' '), x + 10, CARD_Y + 38);
    if (card.added) {
      ctx.font = `10.5px ${MONO}`;
      ctx.fillStyle = DIM;
      ctx.fillText(`gradient sum ${tidy(card.sum)}`, x + 10, CARD_Y + 56);
    }
    ctx.globalAlpha = 1;
  });
}

function drawHeld(ctx, scene) {
  const { x, y, w, h } = HELD;
  ctx.fillStyle = PANEL;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = scene.move && scene.move.progress < 1 ? GREEN : LINE;
  ctx.strokeRect(x, y, w, h);
  ctx.textAlign = 'left';
  ctx.font = `10.5px ${MONO}`;
  ctx.fillStyle = DIM;
  ctx.fillText('waiting for an update', x + 12, y + 20);
  ctx.font = `12px ${MONO}`;
  ctx.fillStyle = INK;
  ctx.fillText(`held  ${tidy(scene.held)}`, x + 12, y + 42);
  ctx.fillText(`seen  ${scene.seen} examples`, x + 150, y + 42);
  if (scene.move) {
    ctx.fillStyle = GREEN;
    ctx.fillText(`mean ${tidy(scene.move.held)} / ${scene.move.seen} = ${signed(scene.move.gradient, 4)}`, x + 12, y + 64);
    ctx.fillText(`weight ${f4(scene.move.from)} - ${scene.learningRate} x ${signed(scene.move.gradient, 4)} = ${f4(scene.move.to)}`, x + 12, y + 84);
  } else {
    ctx.font = `10.5px ${MONO}`;
    ctx.fillStyle = DIM;
    ctx.fillText(`update on every ${scene.accumulate}th micro-batch, and on the last one`, x + 12, y + 64);
    ctx.fillText('the mean is the held sum over the examples seen', x + 12, y + 82);
  }
}

function drawRows(ctx, scene) {
  const { x, y } = ROWS;
  ctx.textAlign = 'left';
  ctx.font = `10.5px ${MONO}`;
  ctx.fillStyle = DIM;
  ctx.fillText('weight after each update, three epochs', x, y + 20);
  const row = (offset, color, label, values, alpha) => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    ctx.font = `10.5px ${MONO}`;
    ctx.fillStyle = DIM;
    ctx.fillText(label, x, y + offset);
    ctx.font = `11px ${MONO}`;
    ctx.fillStyle = color;
    ctx.fillText(values, x + 84, y + offset);
    ctx.globalAlpha = 1;
  };
  row(42, GREEN, 'accumulated', scene.reached.map(f4).join(' '), scene.reached.length ? 1 : 0);
  row(62, DIM, 'batches 8, 2', 'the same six weights', scene.direct);
  row(82, RED, 'what shipped', scene.shipped.map((value) => signed(value, 4)).join(' '), scene.shipped.length ? 1 : 0);
}

function drawAxis(ctx, scene) {
  const { x0, x1, y } = AXIS;
  ctx.strokeStyle = LINE;
  ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke();
  ctx.font = `10.5px ${MONO}`;
  ctx.textAlign = 'center';
  for (const tick of [-5, 0, 3, 5, 10, 14]) {
    ctx.strokeStyle = LINE;
    ctx.beginPath(); ctx.moveTo(xOf(tick), y - 4); ctx.lineTo(xOf(tick), y + 4); ctx.stroke();
    ctx.fillStyle = DIM;
    ctx.fillText(String(tick), xOf(tick), y + 18);
  }
  ctx.textAlign = 'left';
  ctx.fillStyle = DIM;
  ctx.fillText('the weight', LEFT, y - 62);
  ctx.textAlign = 'right';
  ctx.fillText('dashed mark: near 3 the error is smallest', x1, y - 62);
  // Where the error is smallest: y = 3x, near 3. A short mark, kept clear of
  // the tick label below it and of the marker's own number above it.
  ctx.strokeStyle = DIM;
  ctx.setLineDash([3, 3]);
  ctx.beginPath(); ctx.moveTo(xOf(3), y - 15); ctx.lineTo(xOf(3), y + 5); ctx.stroke();
  ctx.setLineDash([]);

  // The accumulated loop, above the line.
  const up = y - 22;
  ctx.strokeStyle = GREEN;
  ctx.fillStyle = GREEN;
  const points = [0, ...scene.reached];
  ctx.beginPath(); ctx.moveTo(xOf(0), up);
  for (const point of points.slice(1)) ctx.lineTo(xOf(point), up);
  if (scene.move && scene.move.progress < 1) ctx.lineTo(xOf(scene.weight), up);
  ctx.stroke();
  for (const point of points) ctx.fillRect(xOf(point) - 2, up - 2, 4, 4);
  ctx.beginPath(); ctx.arc(xOf(scene.weight), up, 5, 0, Math.PI * 2); ctx.fill();
  ctx.textAlign = 'left';
  ctx.font = `11px ${MONO}`;
  ctx.fillText(f4(scene.weight), xOf(scene.weight) + 10, up + 4);
  ctx.textAlign = 'center';

  // What shipped, below the line.
  if (scene.shipped.length) {
    const down = y + 40;
    ctx.strokeStyle = RED;
    ctx.fillStyle = RED;
    const jumps = [0, ...scene.shipped];
    ctx.beginPath(); ctx.moveTo(xOf(0), down);
    for (const point of jumps.slice(1)) ctx.lineTo(xOf(point), down);
    ctx.stroke();
    jumps.forEach((point, index) => {
      ctx.fillRect(xOf(point) - 2, down - 2, 4, 4);
      if (index > 0) ctx.fillText(`${index}: ${signed(point, 2)}`, xOf(point), down + 16);
    });
  }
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
  ctx.textAlign = 'left';
  if (scene.shippedNote > 0) {
    ctx.globalAlpha = scene.shippedNote;
    ctx.font = `10.5px ${MONO}`;
    ctx.fillStyle = RED;
    ctx.fillText(`what shipped: the sum of ${scene.accumulate} gradients, never divided, and no update for the last micro-batch`, LEFT, 418);
    ctx.globalAlpha = 1;
  }
  if (scene.practice > 0) {
    const p = scene.practiceRun;
    ctx.globalAlpha = scene.practice;
    ctx.font = `10.5px ${MONO}`;
    ctx.fillStyle = AMBER;
    ctx.fillText(`practice: micro-batches of ${p.sizes.join(', ')}; update at ${p.minExamples} examples or more: ${p.updates.map((u) => `${u.examples} examples, weight ${f4(u.weight)}`).join('; ')}`, LEFT, 438);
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
