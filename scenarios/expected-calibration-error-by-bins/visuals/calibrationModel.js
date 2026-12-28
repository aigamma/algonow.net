// The lesson's animation, without a DOM: the same bin_index,
// calibration_table, and expected_calibration_error as solution.py (and the
// practice answer's equal_count_ece), run on the same twelve predictions
// (python/fixtures/predictions.json), recorded as a trace, laid out on a
// reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which the
// Python suite derives from the real functions, so the picture cannot drift.

import { ease, lerp, ramp } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

const six = (x) => Number(x.toFixed(6));
const f1 = (x) => x.toFixed(1);
const f3 = (x) => x.toFixed(3);

// bin_index from solution.py: a confidence of exactly 1.0 belongs to the last bin.
export function binIndex(confidence, bins) {
  if (!(confidence >= 0 && confidence <= 1)) throw new Error(`confidence ${confidence} is not between 0 and 1`);
  const position = Number((confidence * bins).toFixed(9));       // 0.29 * 100 is 28.999999999999996 without this
  return Math.min(Math.trunc(position), bins - 1);
}

// calibration_table from solution.py: one row per bin.
export function calibrationTable(predictions, bins) {
  if (bins < 1) throw new Error('bins must be at least 1');
  const counts = Array(bins).fill(0);
  const confidenceSums = Array(bins).fill(0);
  const rightCounts = Array(bins).fill(0);
  for (const [confidence, right] of predictions) {
    const index = binIndex(confidence, bins);
    counts[index] += 1;
    confidenceSums[index] += confidence;
    rightCounts[index] += right ? 1 : 0;
  }
  return counts.map((count, index) => (count === 0 ? { count: 0, confidence: null, accuracy: null }
    : { count, confidence: confidenceSums[index] / count, accuracy: rightCounts[index] / count }));
}

// expected_calibration_error from solution.py.
export function expectedCalibrationError(predictions, bins) {
  if (!predictions.length) throw new Error('no predictions');
  let error = 0;
  for (const row of calibrationTable(predictions, bins)) {
    if (row.count > 0) error += (row.count / predictions.length) * Math.abs(row.confidence - row.accuracy);
  }
  return error;
}

// sorted(predictions) in Python: by confidence, and a wrong prediction before a right one of equal confidence.
const ordered = (predictions) => [...predictions].sort((a, b) => a[0] - b[0] || Number(a[1]) - Number(b[1]));

// equal_count_ece from practice_answer.py.
export function equalCountEce(predictions, bins) {
  if (!predictions.length) throw new Error('no predictions');
  if (bins < 1 || predictions.length % bins !== 0) throw new Error(`${predictions.length} predictions do not split into ${bins} equal bins`);
  const sorted = ordered(predictions);
  const size = sorted.length / bins;
  let error = 0;
  for (let start = 0; start < sorted.length; start += size) {
    const group = sorted.slice(start, start + size);
    error += (group.length / sorted.length) * expectedCalibrationError(group, 1);
  }
  return error;
}

export function buildTrace(data) {
  const { predictions, bins } = data;
  const rows = calibrationTable(predictions, bins).map((row, index) => {
    const entry = { low: six(index / bins), high: six((index + 1) / bins), count: row.count };
    if (row.count > 0) Object.assign(entry, { confidence: six(row.confidence), accuracy: six(row.accuracy), gap: six(Math.abs(row.confidence - row.accuracy)) });
    return entry;
  });
  const everything = calibrationTable(predictions, 1)[0];
  const sorted = ordered(predictions);
  const size = sorted.length / data.practiceBins;
  const groups = [];
  for (let start = 0; start < sorted.length; start += size) {
    const group = sorted.slice(start, start + size);
    const whole = calibrationTable(group, 1)[0];
    groups.push({ confidence: six(whole.confidence), accuracy: six(whole.accuracy), gap: six(expectedCalibrationError(group, 1)) });
  }
  return {
    bins,
    predictions: predictions.map(([confidence, right]) => ({ confidence, right, bin: binIndex(confidence, bins) })),
    rows,
    error: six(expectedCalibrationError(predictions, bins)),
    shipped: { error: six(expectedCalibrationError(predictions, 1)), confidence: six(everything.confidence), accuracy: six(everything.accuracy) },
    practice: { bins: data.practiceBins, groups, error: six(equalCountEce(predictions, data.practiceBins)) },
  };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The predictions, the one-bin
// check that shipped, the bins, each bin's gap, the weighted sum, the
// comparison, and the practice variation.
const DURATION = { intro: 3.8, shipped: 3.8, bins: 3.4, gaps: 4.8, error: 4.0, compare: 3.6, practice: 3.6 };
const DOT_AT = 0.3;             // inside the first beat: the first prediction
const DOT_STEP = 0.24;
const GAP_AT = 0.4;             // inside the gaps beat: the first bin that holds predictions
const GAP_STEP = 1.4;

const listed = (values) => (values.length === 1 ? String(values[0]) : `${values.slice(0, -1).join(', ')} and ${values[values.length - 1]}`);
const range = (row) => `${f1(row.low)} to ${f1(row.high)}`;

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const total = trace.predictions.length;
  const right = trace.predictions.filter((prediction) => prediction.right).length;
  const full = trace.rows.filter((row) => row.count > 0);
  const empty = trace.rows.length - full.length;
  const sure = full.filter((row) => row.confidence > row.accuracy);
  const modest = full.filter((row) => row.confidence < row.accuracy);
  push('intro', `${total} predictions. Each dot sits at its confidence: at the top when the prediction was right, at the bottom when it was wrong. ${right} of the ${total} were right.`);
  push('shipped', `The check that shipped compared two averages. Mean confidence is ${f3(trace.shipped.confidence)} and the share right is ${f3(trace.shipped.accuracy)}, so the gap is ${f3(trace.shipped.error)} and the router was declared calibrated.`);
  push('bins', `Now cut the confidence axis into ${trace.bins} bins and look inside each one. ${empty} are empty. The other ${full.length} hold ${listed([...new Set(full.map((row) => row.count))])} predictions each.`);
  push('gaps', full.map((row, index) => (index === 0 ? `From ${range(row)} the router says ${f3(row.confidence)} and is right ${f3(row.accuracy)} of the time.`
    : `From ${range(row)}: ${f3(row.confidence)} against ${f3(row.accuracy)}.`)).join(' '));
  push('error', `Weight each gap by the share of predictions in its bin: ${listed(full.map((row) => `${row.count}/${total} of ${f3(row.gap)}`))}. The expected calibration error is ${f3(trace.error)}.`);
  push('compare', `One bin says ${f3(trace.shipped.error)} and ${trace.bins} bins say ${f3(trace.error)}. Below ${f1(modest[modest.length - 1].high)} the router is too modest and above ${f1(sure[0].low)} it is too sure, and in one average the two cancel.`);
  push('practice', `Practice variation: cut the sorted predictions into ${trace.practice.bins} bins of ${total / trace.practice.bins} each. The error becomes ${f3(trace.practice.error)}. The number depends on how the bins are cut.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

// The cuts of the practice variation: between the groups of the sorted predictions, half way from the last
// confidence of one group to the first of the next. The equal-width dividers slide there in the last step.
export function practiceCuts(predictions, bins) {
  const sorted = ordered(predictions.map((prediction) => [prediction.confidence, prediction.right]));
  const size = sorted.length / bins;
  const cuts = [];
  for (let start = size; start < sorted.length; start += size) cuts.push(six((sorted[start - 1][0] + sorted[start][0]) / 2));
  return cuts;
}

// The drawable state at `elapsed` seconds: which dots are on show, how much
// of the one-bin check and of each bin is drawn, which results are written,
// and the caption.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const state = (kind, from, duration) => {
    const index = timeline.beats.findIndex((b) => b.kind === kind);
    return beatIndex > index ? 1 : (beatIndex === index ? ramp(local, from, duration) : 0);
  };
  const total = trace.predictions.length;
  const dotsShown = beatIndex > 0 ? total : (local >= DOT_AT ? Math.min(total, Math.floor((local - DOT_AT) / DOT_STEP) + 1) : 0);
  const dividers = state('bins', 0.4, 0.5);
  // Each divider drops from the top of the plot to its foot, one after another.
  const drops = Array.from({ length: trace.bins - 1 }, (_, edge) => state('bins', 0.4 + edge * 0.15, 0.5));
  let order = -1;
  const rows = trace.rows.map((row) => {
    if (row.count === 0) return { ...row, alpha: dividers };
    order += 1;
    // The bar rises to the share right, and then the gap grows between the bar and the diagonal.
    return { ...row, alpha: state('gaps', GAP_AT + order * GAP_STEP, 0.5), rise: state('gaps', GAP_AT + order * GAP_STEP, 0.7), gapGrow: state('gaps', GAP_AT + order * GAP_STEP + 0.4, 0.5),
      weighted: state('error', 1.0 + order * 0.35, 0.5) };
  });
  const cuts = practiceCuts(trace.predictions, trace.practice.bins);
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, total, bins: trace.bins,
    // A prediction appears on the diagonal, at the share right its confidence promises, and moves to the top of the
    // plot when it was right and to the bottom when it was wrong.
    dots: trace.predictions.map((prediction, index) => ({ ...prediction, shown: index < dotsShown, settle: state('intro', DOT_AT + index * DOT_STEP, 0.6) })),
    shipped: trace.shipped, shippedLine: state('shipped', 0.5, 0.5) * (1 - 0.65 * dividers), shippedText: state('shipped', 1.4, 0.4),
    sweep: state('shipped', 0.5, 0.8),
    dividers, drops, rows, errorValue: trace.error, error: state('error', 0.6, 0.5), compare: state('compare', 0.5, 0.5),
    carry: state('compare', 0.9, 0.9),
    practice: finished ? 1 : state('practice', 0.6, 0.5), practiceBins: trace.practice.bins, practiceError: trace.practice.error,
    cuts, groups: trace.practice.groups, shift: state('practice', 0.6, 1.0), groupRise: trace.practice.groups.map((group, index) => state('practice', 1.4 + index * 0.3, 0.6)),
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', LINE = '#232c40', BG = '#0d1119';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c', BAR = '#8696b8';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
const LEFT = 28;
export const PLOT_X = 64, PLOT_Y = 72, PLOT_W = 300, PLOT_H = 250;
export const PANEL_X = 410, TABLE_Y = 150, ROW_H = 22;
export const ECE = { scale: 800, high: 8 };         // the calibration error as a bar: 800 px for an error of 1
const COLUMN = [530, 624, 704, 772];          // right edges of: count, confidence, share right, gap
export const xOf = (confidence) => PLOT_X + confidence * PLOT_W;
export const yOf = (share) => PLOT_Y + (1 - share) * PLOT_H;

function label(ctx, text, x, y, color = DIM, size = 10.5, align = 'left') {
  ctx.font = `${size}px ${MONO}`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function line(ctx, x1, y1, x2, y2, color, width = 1) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  ctx.lineWidth = 1;
}

function drawPlot(ctx, scene) {
  line(ctx, PLOT_X, yOf(0), PLOT_X + PLOT_W, yOf(0), LINE);
  line(ctx, PLOT_X, yOf(0), PLOT_X, yOf(1), LINE);
  label(ctx, 'share right', PLOT_X - 36, PLOT_Y - 14);
  label(ctx, 'confidence', PLOT_X + PLOT_W, yOf(0) + 34, DIM, 10.5, 'right');
  for (let tick = 0; tick <= scene.bins; tick += 1) label(ctx, f1(tick / scene.bins), xOf(tick / scene.bins), yOf(0) + 18, DIM, 10.5, 'center');
  for (const share of [0, 0.5, 1]) label(ctx, f1(share), PLOT_X - 10, yOf(share) + 4, DIM, 10.5, 'right');
  ctx.setLineDash([4, 4]);
  line(ctx, xOf(0), yOf(0), xOf(1), yOf(1), DIM);                 // a calibrated model sits on this line
  ctx.setLineDash([]);
  // The dividers: each drops from the top to the foot of the plot; in the practice step they slide from the equal
  // widths to the cuts between the groups of the sorted predictions, and the dividers to spare fade.
  if (scene.dividers > 0) {
    const shift = ease(scene.shift);
    for (let edge = 1; edge < scene.bins; edge += 1) {
      const target = scene.cuts[edge - 1 - (scene.bins - 1 - scene.cuts.length)];
      const spare = edge - 1 < scene.bins - 1 - scene.cuts.length;
      const alpha = scene.dividers * (spare ? 1 - shift : 1);
      if (alpha <= 0) continue;
      ctx.globalAlpha = alpha;
      const x = xOf(spare ? edge / scene.bins : lerp(edge / scene.bins, target, shift));
      line(ctx, x, yOf(1), x, yOf(1) + (yOf(0) - yOf(1)) * ease(scene.drops[edge - 1]), LINE);
    }
    ctx.globalAlpha = 1;
  }
  const dim = 1 - 0.7 * ease(scene.shift);                           // in the practice step the five bins step back
  for (const row of scene.rows) {
    if (row.count === 0 || row.alpha <= 0) continue;
    const top = yOf(row.accuracy * ease(row.rise));
    ctx.globalAlpha = row.alpha * 0.3 * dim;
    ctx.fillStyle = BAR;
    ctx.fillRect(xOf(row.low) + 2, top, xOf(row.high) - xOf(row.low) - 4, yOf(0) - top);
    ctx.globalAlpha = row.alpha * dim;
    line(ctx, xOf(row.low) + 2, top, xOf(row.high) - 2, top, BAR, 2);
    if (row.gapGrow > 0) {
      const end = lerp(yOf(row.confidence), yOf(row.accuracy), ease(row.gapGrow));
      line(ctx, xOf(row.confidence), yOf(row.confidence), xOf(row.confidence), end, INK, 2);      // the gap
      label(ctx, f3(row.gap), xOf(row.confidence) + 7, (yOf(row.confidence) + yOf(row.accuracy)) / 2 + 4, INK);
    }
    ctx.fillStyle = INK;
    ctx.beginPath(); ctx.arc(xOf(row.confidence), yOf(row.confidence), 3.5, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
  }
  // The practice variation: a bar for each group of the sorted predictions rises to its share right, between its cuts.
  const edges = [0, ...scene.cuts, 1];
  scene.groups.forEach((group, index) => {
    const p = scene.groupRise[index];
    if (p <= 0) return;
    const top = yOf(group.accuracy * ease(p));
    ctx.globalAlpha = 0.16;
    ctx.fillStyle = AMBER;
    ctx.fillRect(xOf(edges[index]) + 3, top, xOf(edges[index + 1]) - xOf(edges[index]) - 6, yOf(0) - top);
    ctx.globalAlpha = 1;
    line(ctx, xOf(edges[index]) + 3, top, xOf(edges[index + 1]) - 3, top, AMBER, 2);
    ctx.fillStyle = AMBER;
    ctx.beginPath(); ctx.arc(xOf(group.confidence), yOf(group.confidence), 3.5, 0, Math.PI * 2); ctx.fill();
  });
  if (scene.shippedLine > 0) {                                     // the one-bin check: two averages
    ctx.globalAlpha = scene.shippedLine;
    line(ctx, xOf(0), yOf(scene.shipped.accuracy), xOf(ease(scene.sweep)), yOf(scene.shipped.accuracy), AMBER, 1.5);
    ctx.strokeStyle = AMBER;
    ctx.lineWidth = 1.5;
    const ring = scene.shipped.confidence * ease(scene.sweep);   // the ring slides up the diagonal to the mean confidence
    ctx.beginPath(); ctx.arc(xOf(ring), yOf(ring), 6, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = 1;
    ctx.globalAlpha = 1;
  }
  for (const dot of scene.dots) {
    if (!dot.shown) continue;
    ctx.fillStyle = dot.right ? GREEN : RED;
    ctx.strokeStyle = BG;
    const y = lerp(yOf(dot.confidence), yOf(dot.right ? 1 : 0), ease(dot.settle));
    ctx.beginPath(); ctx.arc(xOf(dot.confidence), y, 4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
}

export function drawScene(ctx, scene) {
  ctx.globalAlpha = 1;
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = 'alphabetic';
  ctx.lineWidth = 1;
  label(ctx, 'calibration is checked bin by bin: what the model says against how often it is right', LEFT, 36, INK, 13);
  drawPlot(ctx, scene);

  const say = (alpha, text, x, y, color, size = 12, align = 'left') => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    label(ctx, text, x, y, color, size, align);
    ctx.globalAlpha = 1;
  };
  const { shipped } = scene;
  say(scene.shippedText, 'the check that shipped: one bin for everything', PANEL_X, 84, AMBER, 10.5);
  say(scene.shippedText, `mean confidence ${f3(shipped.confidence)}   share right ${f3(shipped.accuracy)}   gap ${f3(shipped.error)}`, PANEL_X, 106, AMBER);

  say(scene.dividers, 'bin', PANEL_X, TABLE_Y, DIM, 10.5);
  say(scene.dividers, 'count', COLUMN[0], TABLE_Y, DIM, 10.5, 'right');
  say(scene.dividers, 'confidence', COLUMN[1], TABLE_Y, DIM, 10.5, 'right');
  say(scene.dividers, 'right', COLUMN[2], TABLE_Y, DIM, 10.5, 'right');
  say(scene.dividers, 'gap', COLUMN[3], TABLE_Y, DIM, 10.5, 'right');
  scene.rows.forEach((row, index) => {
    const y = TABLE_Y + 24 + index * ROW_H;
    say(scene.dividers, range(row), PANEL_X, y, DIM);
    say(scene.dividers, String(row.count), COLUMN[0], y, row.count ? INK : DIM, 12, 'right');
    if (row.count === 0) return;
    say(row.alpha, f3(row.confidence), COLUMN[1], y, INK, 12, 'right');
    say(row.alpha, f3(row.accuracy), COLUMN[2], y, INK, 12, 'right');
    say(row.alpha, f3(row.gap), COLUMN[3], y, INK, 12, 'right');
    say(row.alpha, row.confidence > row.accuracy ? 'too sure' : 'too modest', COLUMN[3] + 14, y, DIM, 10.5);
  });

  const full = scene.rows.filter((row) => row.count > 0);
  const errorY = TABLE_Y + 24 + scene.rows.length * ROW_H + 14;
  say(scene.error, "expected calibration error: each gap weighted by its bin's share", PANEL_X, errorY, GREEN, 10.5);
  say(scene.error, `${full.map((row) => `${row.count}/${scene.total} x ${f3(row.gap)}`).join(' + ')} = ${f3(scene.errorValue)}`, PANEL_X, errorY + 22, GREEN);
  // The error as a bar made of the weighted gaps, one after another; in the comparison it comes down beside the
  // number of the five bins, and the one bin of what shipped is a bar of nothing, a mark.
  const carry = ease(scene.carry);
  let x = lerp(PANEL_X, PANEL_X + 130, carry);
  const barY = lerp(errorY + 32, errorY + 60, carry);
  for (const row of full) {
    if (row.weighted <= 0) continue;
    const wide = (row.count / scene.total) * row.gap * ECE.scale;
    ctx.fillStyle = GREEN;
    ctx.fillRect(x, barY, wide * ease(row.weighted), ECE.high);
    x += wide;
  }
  say(scene.compare, `one bin ${f3(shipped.error)}`, PANEL_X, errorY + 52, AMBER);
  say(scene.compare, `${scene.bins} bins ${f3(scene.errorValue)}`, PANEL_X + 130, errorY + 52, GREEN);
  if (scene.compare > 0) { ctx.globalAlpha = scene.compare; ctx.fillStyle = AMBER; ctx.fillRect(PANEL_X, errorY + 60, 2, ECE.high); ctx.globalAlpha = 1; }
  say(scene.practice, `practice: ${scene.practiceBins} bins of ${scene.total / scene.practiceBins} predictions each give ${f3(scene.practiceError)}; the number depends on how the bins are cut`, LEFT, 396, AMBER, 10.5);

  // The key.
  ctx.fillStyle = GREEN; ctx.beginPath(); ctx.arc(LEFT + 5, 437, 4, 0, Math.PI * 2); ctx.fill();
  label(ctx, 'right: drawn at the top', LEFT + 16, 441);
  ctx.fillStyle = RED; ctx.beginPath(); ctx.arc(233, 437, 4, 0, Math.PI * 2); ctx.fill();
  label(ctx, 'wrong: drawn at the bottom', 244, 441);
  ctx.globalAlpha = 0.3; ctx.fillStyle = BAR; ctx.fillRect(456, 431, 18, 11); ctx.globalAlpha = 1;
  line(ctx, 456, 431, 474, 431, BAR, 2);
  label(ctx, 'the share right in a bin', 482, 441);
  ctx.setLineDash([4, 4]); line(ctx, LEFT, 461, LEFT + 18, 461, DIM); ctx.setLineDash([]);
  label(ctx, 'a calibrated model: share right equals confidence', LEFT + 26, 465);
  line(ctx, 465, 454, 465, 468, INK, 2);
  label(ctx, 'the gap in a bin', 482, 465);
  ctx.globalAlpha = 1;
}
