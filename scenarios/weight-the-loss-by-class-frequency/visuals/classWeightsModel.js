// The lesson's animation, without a DOM: the same cross_entropy, class_weights,
// loss_weighted, best_constant, and flags as solution.py (and the class_weights
// of the practice answer, with its power), run on the same twenty tickets
// (python/fixtures/tickets.json), recorded as a trace, laid out on a
// reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which the
// Python suite derives from the real functions, so the picture cannot drift.

import { clamp01, ramp, ease, got, away, ringsFor, drawRings } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// cross_entropy: minus the logarithm of the chance that the model gave to the true label.
export const crossEntropy = (label, chance) => (label === 1 ? -Math.log(chance) : -Math.log(1 - chance));

// class_weights: the number of tickets, divided by the number of classes times the count of the class, raised to a power (1 in the worked example).
export function classWeights(labels, power = 1) {
  const counts = new Map();
  for (const label of labels) counts.set(label, (counts.get(label) || 0) + 1);
  const weights = {};
  for (const [label, count] of counts) weights[label] = (labels.length / (counts.size * count)) ** power;
  return weights;
}

// loss_weighted: each loss times the weight of its class, over the sum of those weights. With a weight of 1 for both classes it is the plain mean.
export function lossWeighted(labels, chances, weights) {
  let total = 0;
  let weightSum = 0;
  labels.forEach((label, place) => {
    total += weights[label] * crossEntropy(label, chances[place]);
    weightSum += weights[label];
  });
  return total / weightSum;
}

// best_constant: the one chance that does best when every ticket gets it.
export function bestConstant(labels, weights) {
  let ones = 0;
  let everything = 0;
  for (const label of labels) {
    everything += weights[label];
    if (label === 1) ones += weights[label];
  }
  return ones / everything;
}

// flags: how many tickets a checkpoint flags at the threshold, how many of those need a person, and how many do not.
export function flags(labels, chances, threshold) {
  let found = 0;
  let falseAlarms = 0;
  labels.forEach((label, place) => {
    if (chances[place] >= threshold) {
      if (label === 1) found += 1;
      else falseAlarms += 1;
    }
  });
  return [found + falseAlarms, found, falseAlarms];
}

const round6 = (value) => Math.round(value * 1e6) / 1e6;
const PLAIN = { 0: 1, 1: 1 };
const lowest = (losses) => Object.keys(losses).reduce((best, name) => (losses[name] < losses[best] ? name : best));

export function buildTrace(data) {
  const { threshold, tickets, powers } = data;
  const labels = tickets.map(([, label]) => label);
  const early = tickets.map(([, , chance]) => chance);
  const late = tickets.map(([, , , chance]) => chance);
  const weights = classWeights(labels);
  const byClass = (chances, label) => round6(labels.reduce((sum, own, place) => (own === label ? sum + crossEntropy(own, chances[place]) : sum), 0));
  const checkpoints = [['step 300', early], ['step 500', late]].map(([name, chances]) => {
    const [flagged, found, falseAlarms] = flags(labels, chances, threshold);
    return { name, nobody: byClass(chances, 0), person: byClass(chances, 1), plain: round6(lossWeighted(labels, chances, PLAIN)), weighted: round6(lossWeighted(labels, chances, weights)), flagged, found, falseAlarms };
  });
  const practice = powers.map((power) => {
    const raised = classWeights(labels, power);
    const losses = { 'step 300': lossWeighted(labels, early, raised), 'step 500': lossWeighted(labels, late, raised) };
    return { power, nobody: round6(raised[0]), person: round6(raised[1]), best: round6(bestConstant(labels, raised)), early: round6(losses['step 300']), late: round6(losses['step 500']), kept: lowest(losses) };
  });
  return {
    threshold,
    tickets: tickets.map(([ticket, label, first, second]) => ({ ticket, label, early: first, late: second })),
    weights: { nobody: round6(weights[0]), person: round6(weights[1]) },
    checkpoints,
    keptShipped: lowest(Object.fromEntries(checkpoints.map((row) => [row.name, row.plain]))),
    keptWeighted: lowest(Object.fromEntries(checkpoints.map((row) => [row.name, row.weighted]))),
    best: { plain: round6(bestConstant(labels, PLAIN)), weighted: round6(bestConstant(labels, weights)) },
    practice,
  };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The tickets at step 300, at
// step 500, the plain loss, the weights, the weighted loss, the totals, and
// the practice variation.
const DURATION = { intro: 4.4, late: 4.4, shipped: 4.6, weights: 4.2, rule: 4.6, totals: 4.4, practice: 4.4 };

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const total = trace.tickets.length;
  const need = trace.tickets.filter((row) => row.label === 1).length;
  const [first, second] = trace.checkpoints;
  const earlyChances = trace.tickets.map((row) => row.early);
  const half = trace.practice.find((row) => row.power === 0.5);
  push('intro', `${total} tickets, ${need} of which need a person. At step 300 every ticket gets a chance between ${Math.min(...earlyChances).toFixed(2)} and ${Math.max(...earlyChances).toFixed(2)}.`);
  push('late', `At step 500, ${second.flagged} tickets are at ${trace.threshold} or above: the ${second.found} that need a person, and ${second.falseAlarms} that do not.`);
  push('shipped', `The plain loss counts every ticket alike, so ${total - need} tickets outweigh ${need}. Step 300 has ${first.plain.toFixed(3)} and step 500 has ${second.plain.toFixed(3)}: ${trace.keptShipped} is kept.`);
  push('weights', `The weights: ${trace.weights.nobody.toFixed(2)} for each of the ${total - need} tickets, and ${trace.weights.person.toFixed(2)} for each of the ${need}. Each class now weighs ${(trace.weights.person * need).toFixed(1)} in all.`);
  push('rule', `With the weights, step 300 has ${first.weighted.toFixed(3)} and step 500 has ${second.weighted.toFixed(3)}: ${trace.keptWeighted} is kept, and it finds ${second.found} of ${need}.`);
  push('totals', `One chance for every ticket does best at ${trace.best.plain.toFixed(2)} by the plain loss, and at ${trace.best.weighted.toFixed(2)} by the weighted loss. The weights change what the model is asked for.`);
  push('practice', `Practice variation: the weights raised to a power. With one half they are ${half.nobody.toFixed(2)} and ${half.person.toFixed(2)}, and ${half.kept} is still kept.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

// In motion a dot glides to its chance in GLIDE seconds, from the moment it starts to fade in.
export const GLIDE = 0.6;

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
  const count = trace.tickets.length;
  // In motion: a white ring on each dot that step 500 flags as the threshold comes, and a ring on the number of each loss
  // that is kept, red for the plain loss and green for the weighted one, as its line comes.
  const [rings, ring] = ringsFor(beat.kind, local);
  trace.tickets.forEach((row, place) => { if (row.late >= trace.threshold) ring({ box: [xOf(place) - 9, yOf(row.late) - 9, 18, 18] }, INK, 'late', 3.25); });
  const end = (row, weights) => X_BAR + (weights.nobody * row.nobody + weights.person * row.person) * SCALE;
  trace.checkpoints.forEach((row, k) => {
    if (row.name === trace.keptShipped) ring({ box: [end(row, { nobody: 1, person: 1 }) + 4, BAR_ROWS[k] - 1, 78, 17] }, RED, 'shipped', 3.2);
    if (row.name === trace.keptWeighted) ring({ box: [end(row, trace.weights) + 4, BAR_ROWS[k + 2] - 1, 78, 17] }, GREEN, 'rule', 3.2);
  });
  const glides = (kind) => trace.tickets.map((row, k) => state(kind, 0.5 + 2 * k / count, GLIDE));
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, threshold: trace.threshold, tickets: trace.tickets, weights: trace.weights, checkpoints: trace.checkpoints,
    keptShipped: trace.keptShipped, keptWeighted: trace.keptWeighted, best: trace.best, practice: trace.practice,
    earlyDots: state('intro', 0.5, 2.0) * count,
    lateDots: state('late', 0.5, 2.0) * count,
    thresholdLine: state('late', 2.6, 0.6),
    plainBars: state('shipped', 0.6, 1.6) * 2,
    shippedLine: state('shipped', 3.2, 0.5),
    weightsLine: state('weights', 0.6, 0.6),
    weightedBars: state('rule', 0.6, 1.6) * 2,
    ruleLine: state('rule', 3.2, 0.5),
    practiceLine: state('practice', 0.6, 0.5),
    finished,
    motion: { rings, early: glides('intro'), late: glides('late') } };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c', NOBODY = '#8696b8', PERSON = '#b78cff';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
export const X_LABEL = 28, X0 = 120, PITCH = 38, Y_ZERO = 200, Y_ONE = 70, X_NAME = 118, X_BAR = 190, SCALE = 30, BAR_ROWS = [246, 264, 308, 326];
export const xOf = (place) => X0 + place * PITCH;
export const yOf = (chance) => Y_ZERO - chance * (Y_ZERO - Y_ONE);

function label(ctx, text, x, y, color = DIM, size = 10.5, align = 'left') {
  ctx.font = `${size}px ${MONO}`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function dot(ctx, x, y, radius, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
}

export function drawScene(ctx, scene) {
  ctx.globalAlpha = 1;
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = 'alphabetic';
  ctx.lineWidth = 1;
  const m = scene.motion;
  // In motion a text that fades in rises into its place as it does.
  const up = (alpha) => (m ? away(alpha) : 0);
  const say = (alpha, text, x, y, color, size = 10.5, align = 'left') => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    label(ctx, text, x, y + up(alpha), color, size, align);
    ctx.globalAlpha = 1;
  };
  const total = scene.tickets.length;
  const need = scene.tickets.filter((row) => row.label === 1).length;
  label(ctx, 'twenty tickets, two checkpoints, and two ways to add up the loss', X_LABEL, 30, INK, 13);
  label(ctx, 'the chance of "needs a person" that each checkpoint gives to each ticket', X_LABEL, 54, DIM);
  for (const mark of [0, 0.5, 1]) label(ctx, `${mark}`, X0 - 22, yOf(mark) + 3, DIM, 9, 'right');
  ctx.fillStyle = '#1b2233';
  ctx.fillRect(X0 - 16, Y_ZERO, (total - 1) * PITCH + 32, 1);

  scene.tickets.forEach((row, place) => {
    const x = xOf(place);
    // A ticket that needs a person stands in a band of its own.
    if (row.label === 1) {
      ctx.globalAlpha = 0.16;
      ctx.fillStyle = PERSON;
      ctx.fillRect(x - 13, Y_ONE - 6, 26, Y_ZERO - Y_ONE + 12);
      ctx.globalAlpha = 1;
      label(ctx, 'needs a person', x, 230, PERSON, 9, 'center');
    }
    label(ctx, row.ticket, x, 216, row.label === 1 ? INK : DIM, 9, 'center');
    const early = clamp01(scene.earlyDots - place);
    if (early > 0) {
      ctx.globalAlpha = early;
      // In motion the dot of step 300 goes up from the zero line to its chance.
      dot(ctx, x, yOf(row.early * ease(got(m?.early, place))), 4, DIM);
      ctx.globalAlpha = 1;
    }
    const late = clamp01(scene.lateDots - place);
    if (late > 0) {
      ctx.globalAlpha = late;
      // In motion the dot of step 500 goes from the chance of step 300 to its own.
      dot(ctx, x, yOf(row.late - (row.late - row.early) * (1 - ease(got(m?.late, place)))), 5, INK);
      ctx.globalAlpha = 1;
    }
  });

  // The threshold: a ticket at or above this line is flagged.
  if (scene.thresholdLine > 0) {
    ctx.globalAlpha = scene.thresholdLine;
    ctx.fillStyle = DIM;
    // In motion the threshold grows across the chart.
    ctx.fillRect(X0 - 16, yOf(scene.threshold), ((total - 1) * PITCH + 32) * ease(m ? scene.thresholdLine : 1), 1);
    label(ctx, 'flagged at this line or above', X0 - 10, yOf(scene.threshold) + 12 + up(scene.thresholdLine), DIM, 9);
    ctx.globalAlpha = 1;
  }

  // Each loss of each checkpoint as a bar of two parts: what the tickets that need nobody add, and what the tickets that need a person add.
  const bars = [
    { group: 'plain loss', row: scene.checkpoints[0], weights: { nobody: 1, person: 1 }, value: scene.checkpoints[0].plain, kept: scene.keptShipped, color: RED, shown: clamp01(scene.plainBars) },
    { group: '', row: scene.checkpoints[1], weights: { nobody: 1, person: 1 }, value: scene.checkpoints[1].plain, kept: scene.keptShipped, color: RED, shown: clamp01(scene.plainBars - 1) },
    { group: 'weighted loss', row: scene.checkpoints[0], weights: scene.weights, value: scene.checkpoints[0].weighted, kept: scene.keptWeighted, color: GREEN, shown: clamp01(scene.weightedBars) },
    { group: '', row: scene.checkpoints[1], weights: scene.weights, value: scene.checkpoints[1].weighted, kept: scene.keptWeighted, color: GREEN, shown: clamp01(scene.weightedBars - 1) },
  ];
  bars.forEach((bar, place) => {
    if (bar.shown <= 0) return;
    const y = BAR_ROWS[place];
    ctx.globalAlpha = bar.shown;
    const rise = y + 11 + up(bar.shown);
    if (bar.group !== '') label(ctx, bar.group, X_LABEL, rise, DIM);
    label(ctx, bar.row.name, X_NAME, rise, INK);
    // In motion the bar grows from its start, the part of the tickets that need nobody first, with its number at its end.
    const missing = (1 - ease(m ? bar.shown : 1)) * (bar.weights.nobody * bar.row.nobody + bar.weights.person * bar.row.person) * SCALE;
    const nobody = bar.weights.nobody * bar.row.nobody * SCALE - Math.max(0, missing - bar.weights.person * bar.row.person * SCALE);
    const person = Math.max(0, bar.weights.person * bar.row.person * SCALE - missing);
    ctx.fillStyle = NOBODY;
    ctx.fillRect(X_BAR, y, nobody, 14);
    ctx.fillStyle = PERSON;
    ctx.fillRect(X_BAR + nobody, y, person, 14);
    const kept = bar.row.name === bar.kept;
    label(ctx, kept ? `${bar.value.toFixed(3)}  kept` : bar.value.toFixed(3), X_BAR + nobody + person + 8, rise, kept ? bar.color : DIM);
    ctx.globalAlpha = 1;
  });
  say(scene.weightsLine, `the weights: ${scene.weights.nobody.toFixed(2)} for each of the ${total - need} tickets that need nobody, and ${scene.weights.person.toFixed(2)} for each of the ${need} that need a person`, X_LABEL, 296, INK);

  const [first, second] = scene.checkpoints;
  const half = scene.practice.find((row) => row.power === 0.5);
  say(scene.shippedLine, `as shipped, the plain loss keeps ${scene.keptShipped}, which flags ${first.flagged} tickets and finds ${first.found} of ${need}`, X_LABEL, 366, RED);
  say(scene.ruleLine, `with the weights, the loss keeps ${scene.keptWeighted}, which finds ${second.found} of ${need} and raises ${second.falseAlarms} false alarms`, X_LABEL, 384, GREEN);
  say(scene.practiceLine, `practice: with a power of 0.5 the weights are ${half.nobody.toFixed(2)} and ${half.person.toFixed(2)}, one chance does best at ${half.best.toFixed(2)}, and ${half.kept} is kept`, X_LABEL, 402, AMBER);

  // The key.
  let x = X_LABEL;
  dot(ctx, x + 5, 446, 4, DIM);
  label(ctx, 'step 300', x + 16, 450);
  x += 96;
  dot(ctx, x + 5, 446, 5, INK);
  label(ctx, 'step 500', x + 16, 450);
  x += 100;
  ctx.fillStyle = NOBODY; ctx.fillRect(x, 440, 22, 12);
  label(ctx, `the loss of the ${total - need} that need nobody`, x + 30, 450);
  x += 290;
  ctx.fillStyle = PERSON; ctx.fillRect(x, 440, 22, 12);
  label(ctx, `the loss of the ${need} that need a person`, x + 30, 450);
  ctx.globalAlpha = 1;
  if (m) drawRings(ctx, m.rings, (one) => one.box);
}
