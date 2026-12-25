// The lesson's animation, without a DOM: the same early_stopping and
// last_checkpoint as solution.py (and the practice answer's
// early_stopping_min_delta), run on the same ten losses
// (python/fixtures/losses.json), recorded as a trace, laid out on a
// reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which the
// Python suite derives from the real functions, so the picture cannot drift.

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

const f2 = (x) => x.toFixed(2);

// early_stopping_min_delta from practice_answer.py; with a min_delta of 0 it is early_stopping from solution.py.
export function earlyStoppingMinDelta(losses, patience, minDelta) {
  if (patience < 1) throw new Error('patience must be at least 1');
  if (minDelta < 0) throw new Error('min_delta must not be negative');
  let bestLoss = Infinity;
  let bestEpoch = 0;
  let waited = 0;
  let epochsRun = 0;
  for (const loss of losses) {
    epochsRun += 1;
    if (loss < bestLoss - minDelta) {
      bestLoss = loss;
      bestEpoch = epochsRun;
      waited = 0;
    } else {
      waited += 1;
      if (waited >= patience) break;
    }
  }
  if (bestEpoch === 0) throw new Error('no epoch set a best loss');
  return { keep: bestEpoch, loss: bestLoss, epochs_run: epochsRun };
}

// early_stopping from solution.py.
export const earlyStopping = (losses, patience) => earlyStoppingMinDelta(losses, patience, 0);

// last_checkpoint from solution.py: what shipped.
export const lastCheckpoint = (losses) => ({ keep: losses.length, loss: losses[losses.length - 1], epochs_run: losses.length });

export function buildTrace(data) {
  const { losses, patience } = data;
  const chosen = earlyStopping(losses, patience);
  const epochs = [];
  for (let count = 1; count <= chosen.epochs_run; count += 1) {
    const soFar = earlyStopping(losses.slice(0, count), patience);
    epochs.push({ epoch: count, loss: losses[count - 1], best: soFar.keep, newBest: soFar.keep === count, waited: count - soFar.keep });
  }
  return {
    losses,
    patience,
    epochs,
    chosen,
    shipped: lastCheckpoint(losses),
    table: data.table.map((value) => ({ patience: value, ...earlyStopping(losses, value) })),
    practice: { losses: data.practice.losses, minDelta: data.practice.minDelta, plain: earlyStopping(data.practice.losses, patience),
      withDelta: earlyStoppingMinDelta(data.practice.losses, patience, data.practice.minDelta) },
  };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The curve and what shipped,
// then the walk in three parts (up to the first epoch that is not a new best,
// on to the last new best, and through the wait), the comparison, and the
// practice variation.
const DURATION = { intro: 3.4, shipped: 4.2, first: 4.0, recover: 3.4, wait: 4.0, compare: 3.4, practice: 3.6 };
const DRAW_AT = 0.4, DRAW_STEP = 0.3;           // shipped: the curve is drawn epoch by epoch
const WALK_AT = 0.5;                            // inside a walk beat: its first epoch

const listed = (values) => (values.length === 1 ? String(values[0]) : `${values.slice(0, -1).join(', ')} and ${values[values.length - 1]}`);

// The three parts of the walk, as lists of epoch numbers.
function walkParts(trace) {
  const firstMiss = trace.epochs.find((step) => !step.newBest).epoch;
  const numbers = (from, to) => trace.epochs.filter((step) => step.epoch > from && step.epoch <= to).map((step) => step.epoch);
  return { first: numbers(0, firstMiss), recover: numbers(firstMiss, trace.chosen.keep), wait: numbers(trace.chosen.keep, trace.chosen.epochs_run) };
}

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { losses, patience, chosen, shipped, epochs } = trace;
  const parts = walkParts(trace);
  const lossOf = (epoch) => f2(losses[epoch - 1]);
  const miss = epochs[parts.first[parts.first.length - 1] - 1];
  const hasty = trace.table.find((row) => row.patience === 1);
  const unrun = losses.map((loss, index) => index + 1).slice(chosen.epochs_run);
  const { practice } = trace;
  push('intro', `Validation loss after each of ${losses.length} epochs. Lower is better. The run that shipped trained for all ${losses.length} and deployed the last checkpoint.`);
  push('shipped', `The last epoch has a loss of ${f2(shipped.loss)}. The lowest loss of the run, ${f2(chosen.loss)}, came at epoch ${chosen.keep}, and every later epoch is worse.`);
  push('first', `Now walk the epochs with a patience of ${patience}. Epochs ${listed(parts.first.slice(0, -1))} each set a new best. Epoch ${miss.epoch} does not beat ${lossOf(miss.best)}, so the count of epochs without a new best goes to ${miss.waited}.`);
  push('recover', `Epoch ${parts.recover[0]} reaches ${lossOf(parts.recover[0])}, a new best, and the count returns to 0. Epoch ${chosen.keep} reaches ${f2(chosen.loss)}. A patience of 1 would have stopped at epoch ${hasty.epochs_run} and seen neither.`);
  push('wait', `Epochs ${listed(parts.wait)} do not beat ${f2(chosen.loss)}. The count reaches ${patience}, and training stops. Epochs ${listed(unrun)} are never run.`);
  push('compare', `Keep the checkpoint of epoch ${chosen.keep}, not the last one: a loss of ${f2(chosen.loss)} after ${chosen.epochs_run} epochs, where what shipped kept ${f2(shipped.loss)} after ${shipped.epochs_run}.`);
  push('practice', `Practice variation: on a plateau the loss falls by a hair every epoch, so patience alone never stops. Ask a new best to improve by at least ${practice.minDelta}, and it stops after ${practice.withDelta.epochs_run} epochs, not ${practice.plain.epochs_run}.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ramp = (t, from, duration) => clamp01((t - from) / duration);

// The drawable state at `elapsed` seconds: how much of the curve is drawn,
// how far the walk has come, its best epoch and its count, and the caption.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf(kind) ? 1 : (beatIndex === indexOf(kind) ? ramp(local, from, duration) : 0));
  const { losses, chosen } = trace;
  const parts = walkParts(trace);
  const drawn = beatIndex > indexOf('shipped') ? losses.length
    : (beatIndex === indexOf('shipped') && local >= DRAW_AT ? Math.min(losses.length, Math.floor((local - DRAW_AT) / DRAW_STEP) + 1) : 0);
  // How many epochs the walk has run: each part spreads its epochs over the beat, the first at WALK_AT.
  let walked = 0;
  for (const kind of ['first', 'recover', 'wait']) {
    const count = parts[kind].length;
    const step = (DURATION[kind] - WALK_AT - 1.2) / Math.max(1, count - 1);
    if (beatIndex > indexOf(kind)) walked += count;
    else if (beatIndex === indexOf(kind) && local >= WALK_AT) walked += Math.min(count, Math.floor((local - WALK_AT) / step) + 1);
  }
  const walking = beatIndex >= indexOf('first');
  const step = walked > 0 ? trace.epochs[walked - 1] : null;
  const stopped = walked === chosen.epochs_run ? state('wait', DURATION.wait - 1.0, 0.4) : 0;
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, patience: trace.patience,
    points: losses.map((loss, index) => ({ epoch: index + 1, loss, shown: index < drawn, run: !walking || index < walked,
      best: walking && step !== null && step.best === index + 1, current: walking && index + 1 === walked && stopped === 0 && ['first', 'recover', 'wait'].includes(beat.kind) })),
    walking, walked, best: step ? step.best : 0, bestLoss: step ? losses[step.best - 1] : null, waited: step ? step.waited : 0,
    stopped, stopEpoch: chosen.epochs_run, shippedMark: state('shipped', DRAW_AT + losses.length * DRAW_STEP, 0.4), shipped: trace.shipped, chosen,
    table: state('compare', 0.5, 0.5), tableRows: trace.table, practice: finished ? 1 : state('practice', 0.6, 0.5), practiceTrace: trace.practice, finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', LINE = '#232c40', BG = '#0d1119';
const GREEN = '#62d98a', AMBER = '#f0b94b';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
const LEFT = 28;
const X0 = 92, X_STEP = 50, Y_TOP = 84, Y_BOTTOM = 296, LOSS_TOP = 1.0, LOSS_BOTTOM = 0.5;
const PANEL_X = 596;
const xOf = (epoch) => X0 + (epoch - 1) * X_STEP;
const yOf = (loss) => Y_BOTTOM - ((loss - LOSS_BOTTOM) / (LOSS_TOP - LOSS_BOTTOM)) * (Y_BOTTOM - Y_TOP);

function label(ctx, text, x, y, color = DIM, size = 10.5, align = 'left') {
  ctx.font = `${size}px ${MONO}`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function ring(ctx, x, y, radius, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(x, y, radius, 0, Math.PI * 2); ctx.stroke();
  ctx.lineWidth = 1;
}

function drawChart(ctx, scene) {
  const last = scene.points.length;
  ctx.strokeStyle = LINE;
  ctx.beginPath(); ctx.moveTo(xOf(1) - 22, Y_BOTTOM); ctx.lineTo(xOf(last) + 22, Y_BOTTOM); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(xOf(1) - 22, Y_BOTTOM); ctx.lineTo(xOf(1) - 22, Y_TOP - 8); ctx.stroke();
  label(ctx, 'validation loss', LEFT, Y_TOP - 22);
  for (const loss of [0.5, 0.75, 1.0]) label(ctx, f2(loss), xOf(1) - 30, yOf(loss) + 4, DIM, 10.5, 'right');
  for (const point of scene.points) label(ctx, String(point.epoch), xOf(point.epoch), Y_BOTTOM + 18, DIM, 10.5, 'center');
  label(ctx, 'epoch', xOf(last) + 22, Y_BOTTOM + 36, DIM, 10.5, 'right');

  const shown = scene.points.filter((point) => point.shown);
  for (let index = 1; index < shown.length; index += 1) {
    ctx.globalAlpha = shown[index].run ? 1 : 0.3;
    ctx.strokeStyle = DIM;
    ctx.beginPath(); ctx.moveTo(xOf(shown[index - 1].epoch), yOf(shown[index - 1].loss)); ctx.lineTo(xOf(shown[index].epoch), yOf(shown[index].loss)); ctx.stroke();
  }
  for (const point of shown) {
    ctx.globalAlpha = point.run ? 1 : 0.3;
    ctx.fillStyle = INK;
    ctx.beginPath(); ctx.arc(xOf(point.epoch), yOf(point.loss), point.current ? 5 : 4, 0, Math.PI * 2); ctx.fill();
    label(ctx, f2(point.loss), xOf(point.epoch), yOf(point.loss) - 12, point.best ? GREEN : INK, 10.5, 'center');
    ctx.globalAlpha = 1;
    if (point.best) ring(ctx, xOf(point.epoch), yOf(point.loss), 9, GREEN);
  }
  ctx.globalAlpha = 1;
  if (scene.shippedMark > 0) {
    const kept = scene.points[scene.shipped.keep - 1];
    ctx.globalAlpha = scene.shippedMark;
    ring(ctx, xOf(kept.epoch), yOf(kept.loss), 9, AMBER);
    ctx.globalAlpha = 1;
  }
  if (scene.stopped > 0) {
    const x = xOf(scene.stopEpoch) + X_STEP / 2;
    ctx.globalAlpha = scene.stopped;
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = INK;
    ctx.beginPath(); ctx.moveTo(x, Y_TOP - 8); ctx.lineTo(x, Y_BOTTOM); ctx.stroke();
    ctx.setLineDash([]);
    label(ctx, 'stopped here', x + 8, Y_TOP + 2, INK);
    label(ctx, 'never run', x + 8, Y_TOP + 18, DIM);
    ctx.globalAlpha = 1;
  }
}

export function drawScene(ctx, scene) {
  ctx.globalAlpha = 1;
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = 'alphabetic';
  ctx.lineWidth = 1;
  label(ctx, 'stop when no epoch has set a new best for a while, and keep the best one', LEFT, 36, INK, 13);
  drawChart(ctx, scene);

  // The state of the walk.
  if (scene.walking) {
    label(ctx, `patience ${scene.patience}`, PANEL_X, 84, INK, 12);
    label(ctx, 'best so far', PANEL_X, 112);
    label(ctx, scene.best ? `epoch ${scene.best}: ${f2(scene.bestLoss)}` : 'none yet', PANEL_X, 132, scene.best ? GREEN : DIM, 12);
    label(ctx, 'epochs without a new best', PANEL_X, 162);
    for (let pip = 0; pip < scene.patience; pip += 1) {
      ctx.beginPath(); ctx.arc(PANEL_X + 7 + pip * 20, 178, 6, 0, Math.PI * 2);
      if (pip < scene.waited) { ctx.fillStyle = INK; ctx.fill(); } else { ctx.strokeStyle = DIM; ctx.stroke(); }
    }
    label(ctx, `${scene.waited} of ${scene.patience}`, PANEL_X + scene.patience * 20 + 10, 182, INK, 12);
  }
  const say = (alpha, text, x, y, color, size = 12, align = 'left') => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    label(ctx, text, x, y, color, size, align);
    ctx.globalAlpha = 1;
  };
  say(scene.stopped, `training stops after epoch ${scene.stopEpoch}`, PANEL_X, 210, INK);

  // Every patience of the table, and what shipped.
  const tableY = 246;
  say(scene.table, 'patience', PANEL_X, tableY, DIM, 10.5);
  say(scene.table, 'epochs', PANEL_X + 128, tableY, DIM, 10.5, 'right');
  say(scene.table, 'keeps', PANEL_X + 148, tableY, DIM, 10.5);
  say(scene.table, 'loss', PANEL_X + 268, tableY, DIM, 10.5, 'right');
  const rows = [...scene.tableRows.map((row) => ({ name: String(row.patience), ...row, color: row.patience === scene.patience ? GREEN : INK })),
    { name: 'none (shipped)', ...scene.shipped, color: AMBER }];
  rows.forEach((row, index) => {
    const y = tableY + 22 + index * 20;
    say(scene.table, row.name, PANEL_X, y, row.color);
    say(scene.table, String(row.epochs_run), PANEL_X + 128, y, row.color, 12, 'right');
    say(scene.table, `epoch ${row.keep}`, PANEL_X + 148, y, row.color);
    say(scene.table, f2(row.loss), PANEL_X + 268, y, row.color, 12, 'right');
  });

  const { practiceTrace } = scene;
  say(scene.practice, `practice: on a plateau of tiny gains, patience ${scene.patience} alone runs all ${practiceTrace.plain.epochs_run} epochs`, LEFT, 372, AMBER, 10.5);
  say(scene.practice, `asking a new best to improve by at least ${practiceTrace.minDelta} stops it after ${practiceTrace.withDelta.epochs_run} and keeps epoch ${practiceTrace.withDelta.keep}`, LEFT, 392, AMBER, 10.5);

  // The key.
  ring(ctx, LEFT + 8, 437, 7, GREEN);
  label(ctx, 'the best epoch so far: the checkpoint to keep', LEFT + 24, 441);
  ring(ctx, 464, 437, 7, AMBER);
  label(ctx, 'the last epoch: what shipped kept', 480, 441);
  ctx.globalAlpha = 0.3; ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(LEFT + 8, 461, 4, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
  label(ctx, 'an epoch the walk has not run', LEFT + 24, 465);
  ctx.setLineDash([4, 4]); ctx.strokeStyle = INK; ctx.beginPath(); ctx.moveTo(464, 453); ctx.lineTo(464, 469); ctx.stroke(); ctx.setLineDash([]);
  label(ctx, 'where training stops', 480, 465);
  ctx.globalAlpha = 1;
}
