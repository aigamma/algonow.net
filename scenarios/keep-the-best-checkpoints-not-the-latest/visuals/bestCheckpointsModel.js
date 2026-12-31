// The lesson's animation, without a DOM: the same kept_shipped, kept, run, and
// lowest as solution.py (and the practice answer's kept_usable), run on the
// same checkpoints (python/fixtures/checkpoints.json), recorded as a trace,
// laid out on a reading-pace timeline, and turned into a drawable scene for
// any moment. Tests compare the trace with python/fixtures/expected-trace.json,
// which the Python suite derives from the real functions, so the picture
// cannot drift. After each rest the figure replays two further runs, and
// buildTrace refuses any checkpoints it cannot draw truthfully.

import { ease, lerp, ramp } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

const byLossThenStep = (one, other) => (one.loss - other.loss) || (one.step - other.step);
const inOrder = (steps) => [...steps].sort((one, other) => one - other);

// kept_shipped: the steps of the `keep` latest checkpoints.
export const keptShipped = (onDisk, keep) => onDisk.slice(-keep).map((checkpoint) => checkpoint.step);

// kept: the `keep` lowest losses, the earlier step first of two equal ones, and the latest checkpoint.
export function kept(onDisk, keep) {
  if (keep < 1) throw new RangeError(`keep is ${keep}: there must be room for one checkpoint at least`);
  const steps = new Set([...onDisk].sort(byLossThenStep).slice(0, keep).map((checkpoint) => checkpoint.step));
  if (onDisk.length > 0) steps.add(onDisk[onDisk.length - 1].step);
  return inOrder(steps);
}

// kept_usable from the practice answer: a loss that is not a number is never ranked.
export function keptUsable(onDisk, keep) {
  if (keep < 1) throw new RangeError(`keep is ${keep}: there must be room for one checkpoint at least`);
  const usable = onDisk.filter((checkpoint) => !Number.isNaN(checkpoint.loss));
  const steps = new Set(usable.sort(byLossThenStep).slice(0, keep).map((checkpoint) => checkpoint.step));
  if (onDisk.length > 0) steps.add(onDisk[onDisk.length - 1].step);
  return inOrder(steps);
}

// run: save one checkpoint after another, and after every save delete what the rule does not keep.
export function run(checkpoints, keep, rule) {
  let onDisk = [];
  const history = [];
  for (const checkpoint of checkpoints) {
    onDisk.push(checkpoint);
    const steps = rule(onDisk, keep);
    onDisk = onDisk.filter((saved) => steps.includes(saved.step));
    history.push(steps);
  }
  return history;
}

// lowest: the checkpoint with the lowest loss among the given steps, the earlier one of two equal ones.
export function lowest(checkpoints, steps) {
  let best = null;
  for (const checkpoint of checkpoints) {
    if (steps.includes(checkpoint.step) && (best === null || checkpoint.loss < best.loss)) best = checkpoint;
  }
  return best;
}

// The practice run of the fixture has null where the Python file has a loss that is not a number.
export const practiceRun = (data) => data.practice.run.map((checkpoint) => ({ step: checkpoint.step, loss: checkpoint.loss === null ? NaN : checkpoint.loss }));

// ------------------------------------------------------------------ limits

// The figure draws any run whose steps it can tell truthfully and whose picture fits: the lesson's own and two further
// runs (python/fixtures/alternate-inputs.json), which it replays after each rest. Anything else is refused here, with
// the first limit it breaks, and the Python suite mirrors every limit in the same order.
export const PREFIX = 'these checkpoints cannot be drawn truthfully: ';
export const FIELDS = ['keep', 'checkpoints', 'practice'];
export const FEWEST = 8;                 // four saves while the loss falls, two after it turns, one where the rules part, and one more at least
export const MOST = 10;                  // the chart has room for 10 columns: the tenth stands at 833 px, and an eleventh would stand at 906
export const MOST_STEP = 99999999;       // a step is written on its tile, 60 px wide, 4 px clear of each side: 8 digits take 50.4 px, 9 would take 56.7
export const TURN = 3;                   // the lowest loss is the fourth checkpoint: the first step shows four saves while the loss falls
export const PART = 6;                   // the rules part after the seventh: the third step has that save to itself
export const LONGEST_LINE = 133;         // a line of 133 characters, written from 28 px, ends at 865.9, within the canvas less its margin, 872

const cannotDraw = (reason) => { throw new RangeError(PREFIX + reason); };
const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const keyed = (value, keys) => isRecord(value) && Object.keys(value).length === keys.length && keys.every((name) => Object.hasOwn(value, name));
const shown = (value) => JSON.stringify(value) ?? String(value);
const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;
const wholeStep = (value) => Number.isInteger(value) && value >= 1 && value <= MOST_STEP;

function refuseInput(data) {
  if (!keyed(data, FIELDS)) cannotDraw(`the input holds exactly ${and(FIELDS)}`);
  const { keep, checkpoints, practice } = data;
  if (!(Number.isInteger(keep) && keep >= 1)) cannotDraw(`the keep is ${shown(keep)}: a whole number of 1 or more, as the rule keeps that many of the lowest losses, and the functions refuse fewer`);
  if (!(Array.isArray(checkpoints) && checkpoints.length >= FEWEST && checkpoints.length <= MOST)) {
    cannotDraw(`${Array.isArray(checkpoints) ? `there ${checkpoints.length === 1 ? 'is' : 'are'} ${plural(checkpoints.length, 'checkpoint')}` : `the checkpoints are ${shown(checkpoints)}`}: a list of ${FEWEST} to ${MOST}, as the steps show four saves while the loss falls, two after it turns, one where the rules part and one or more while it keeps rising, and the chart has room for ${MOST} columns: the tenth stands at 833 px, and an eleventh would stand at 906, past the canvas at 900`);
  }
  const odd = checkpoints.findIndex((checkpoint) => !keyed(checkpoint, ['step', 'loss']));
  if (odd >= 0) cannotDraw(`checkpoint ${odd + 1} is ${shown(checkpoints[odd])}: exactly a step and a loss`);
  const unstepped = checkpoints.findIndex(({ step }) => !wholeStep(step));
  if (unstepped >= 0) cannotDraw(`the step of checkpoint ${unstepped + 1} is ${shown(checkpoints[unstepped].step)}: a whole number from 1 to ${MOST_STEP}, as it is written on its tile, 60 px wide, 4 px clear of each side: 8 digits take 50.4 px at 0.6 em of 10.5 px, and 9 would take 56.7`);
  const steps = checkpoints.map(({ step }) => step);
  const apart = steps[1] - steps[0];
  if (!(apart > 0 && steps.every((step, place) => step === steps[0] + place * apart))) {
    cannotDraw(`the steps are ${steps.join(' ')}: they rise by the same amount at every save, as the chart sets the saves the same distance apart`);
  }
  const unwritten = checkpoints.findIndex(({ loss }) => !(typeof loss === 'number' && loss >= FLOOR && loss <= CEILING && Math.round(loss * 100) / 100 === loss));
  if (unwritten >= 0) {
    cannotDraw(`the loss of checkpoint ${unwritten + 1} is ${shown(checkpoints[unwritten].loss)}: a number from 1.00 to 2.00 with at most two decimals, as the chart draws the loss from 1.0 at its foot to 2.0 at its top and writes it with two decimals`);
  }
  if (!keyed(practice, ['keep', 'run'])) cannotDraw(`the practice is ${shown(practice)}: exactly a keep and a run`);
  if (!(Array.isArray(practice.run) && practice.run.every((checkpoint) => keyed(checkpoint, ['step', 'loss'])))) {
    cannotDraw(`the run of the practice is ${shown(practice.run)}: a list of checkpoints, each exactly a step and a loss`);
  }
  const practiceSteps = practice.run.map(({ step }) => step);
  if (!practiceSteps.every((step, place) => wholeStep(step) && (place === 0 || step > practiceSteps[place - 1]))) {
    cannotDraw(`the steps of the practice are ${shown(practiceSteps)}: whole numbers from 1 to ${MOST_STEP} that rise at every save, as each names one checkpoint and the latest is the last`);
  }
  const losses = practice.run.map(({ loss }) => loss);
  if (!(losses.every((loss) => loss === null || typeof loss === 'number') && losses.filter((loss) => loss === null).length === 1)) {
    cannotDraw(`the losses of the practice are ${shown(losses)}: numbers, and null once, as the practice says that one evaluation fails and its loss is not a number`);
  }
  if (!(Number.isInteger(practice.keep) && practice.keep >= 1 && practice.keep <= practice.run.length)) {
    cannotDraw(`the keep of the practice is ${shown(practice.keep)}: a whole number from 1 to ${practice.run.length}, the checkpoints of its run, as room for more keeps the same checkpoints as room for all of them`);
  }
}

// The line of the practice at the foot of the figure, which grows with its steps, written by one function for the
// drawing and for the limit.
export const practiceLineOf = (practice) => `practice: step ${practice.failed.join(' ')} has a loss that is not a number. With room for ${practice.keep}, steps ${practice.kept.join(' ')} stay`;

// The steps tell of a loss that falls at each of the first four saves to the lowest of the run and rises at every save
// after it; of two rules that keep the same checkpoints until the seventh save, where as shipped the best is deleted; of
// two or more steps that stay in the practice; and the line of the practice fits the canvas.
function refuseTrace(trace) {
  const { checkpoints, shipped, best, partedAt, practice } = trace;
  const steps = checkpoints.map(({ step }) => step);
  const turn = steps.indexOf(best.step);
  if (turn !== TURN) {
    cannotDraw(`the lowest loss of the run, ${two(best.loss)}, is that of checkpoint ${turn + 1}, at step ${best.step}: of checkpoint ${TURN + 1}, as the first step shows the loss falling over four saves to it`);
  }
  const rising = checkpoints.findIndex((checkpoint, place) => place > 0 && place <= TURN && checkpoint.loss >= checkpoints[place - 1].loss);
  if (rising >= 0) {
    cannotDraw(`the loss goes from ${two(checkpoints[rising - 1].loss)} to ${two(checkpoints[rising].loss)} at the save at step ${steps[rising]}: it falls at every save to the lowest, as the first step says`);
  }
  const falling = checkpoints.findIndex((checkpoint, place) => place > TURN && checkpoint.loss <= checkpoints[place - 1].loss);
  if (falling >= 0) {
    cannotDraw(`the loss goes from ${two(checkpoints[falling - 1].loss)} to ${two(checkpoints[falling].loss)} at the save at step ${steps[falling]}: it rises at every save after the lowest, as the steps after it say`);
  }
  const parted = steps.indexOf(partedAt);
  if (parted !== PART) {
    cannotDraw(`${partedAt === undefined ? 'the two rules never part' : `the two rules part after the save at step ${partedAt}, checkpoint ${parted + 1}`}: after checkpoint ${PART + 1}, as the first steps show them keeping the same checkpoints and the third has the save at which they part to itself`);
  }
  if (shipped[PART].includes(best.step)) {
    cannotDraw(`as shipped the best checkpoint, step ${best.step}, is still on disk after the save at step ${partedAt}, where the rules part: it is deleted there, as the third step says`);
  }
  if (practice.kept.length < 2) {
    cannotDraw(`with room for ${practice.keep}, only step ${practice.kept[0]} of the practice stays: two or more, as the practice names the steps that stay`);
  }
  const line = practiceLineOf(practice);
  if (line.length > LONGEST_LINE) cannotDraw(`the line of the practice has ${line.length} characters: at most ${LONGEST_LINE}, which written from 28 px end at 865.9, within the canvas less its margin, 872`);
}

export function buildTrace(data) {
  refuseInput(data);
  const trace = traceOf(data);
  refuseTrace(trace);
  return trace;
}

function traceOf(data) {
  const { keep, checkpoints } = data;
  const every = checkpoints.map((checkpoint) => checkpoint.step);
  const old = run(checkpoints, keep, keptShipped);
  const now = run(checkpoints, keep, kept);
  const failed = practiceRun(data);
  return {
    keep,
    checkpoints: checkpoints.map((checkpoint) => ({ step: checkpoint.step, loss: checkpoint.loss })),
    shipped: old,
    rule: now,
    best: lowest(checkpoints, every),
    leftShipped: lowest(checkpoints, old[old.length - 1]),
    leftRule: lowest(checkpoints, now[now.length - 1]),
    partedAt: every[old.findIndex((steps, place) => steps.join(' ') !== now[place].join(' '))],
    practice: {
      keep: data.practice.keep,
      failed: failed.filter((checkpoint) => Number.isNaN(checkpoint.loss)).map((checkpoint) => checkpoint.step),
      kept: keptUsable(failed, data.practice.keep),
      roomy: keptUsable(failed, failed.length),
    },
  };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The run, the saves while the
// loss falls, the two saves after the turn, the save at which the rules
// part, the rest of the run, what is left, and the practice variation.
const DURATION = { intro: 4.0, falling: 5.0, turning: 4.6, parting: 5.0, rising: 4.6, totals: 4.6, practice: 4.6 };

// When each save begins inside its beat, in seconds from the start of the beat.
const SAVES = [['falling', 0.4], ['falling', 1.5], ['falling', 2.6], ['falling', 3.7], ['turning', 0.5], ['turning', 2.3], ['parting', 0.6], ['rising', 0.4], ['rising', 1.7], ['rising', 3.0]];
const SAVE_SECONDS = 0.7;

const and = (words) => (words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`);
const two = (loss) => loss.toFixed(2);

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { checkpoints, keep, shipped, rule, best, leftShipped, leftRule, partedAt, practice } = trace;
  const every = checkpoints.map((checkpoint) => checkpoint.step);
  const turn = every.indexOf(best.step);
  const parted = every.indexOf(partedAt);
  const last = checkpoints.length - 1;
  push('intro', `A fine-tuning run saves a checkpoint after each of its ${checkpoints.length} evaluations, and deletes old ones to save disk.`);
  push('falling', `The loss falls from ${two(checkpoints[0].loss)} to ${two(best.loss)}. As shipped the ${keep} latest checkpoints stay. The rule keeps the ${keep} lowest losses and the latest. So far those are the same: ${and(rule[turn])}.`);
  push('turning', `From step ${best.step} on the loss rises. After step ${every[parted - 1]} both rules still keep the same checkpoints: ${and(rule[parted - 1])}.`);
  push('parting', `After step ${partedAt} they part. As shipped, step ${best.step} is deleted: the lowest loss of the run. The rule keeps ${and(rule[parted].slice(0, -1))}, and ${partedAt} as the latest.`);
  push('rising', `The loss keeps rising. As shipped the disk follows it: ${and(shipped[last])}. With the rule only the latest checkpoint changes.`);
  push('totals', `At the end the lowest loss on disk is ${two(leftShipped.loss)} as shipped, and ${two(leftRule.loss)} with the rule. The rule has ${rule[last].length} checkpoints on disk, where ${shipped[last].length} were.`);
  push('practice', `Practice variation: an evaluation fails, and its loss is not a number. With only the usable losses ranked and room for ${practice.keep}, steps ${and(practice.kept)} stay.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

// The drawable state at `elapsed` seconds: how far every save has come, which
// checkpoints are on disk under either rule, which were deleted, and the caption.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf(kind) ? 1 : (beatIndex === indexOf(kind) ? ramp(local, from, duration) : 0));
  const saved = trace.checkpoints.map((checkpoint, place) => state(SAVES[place][0], SAVES[place][1], SAVE_SECONDS));
  // A checkpoint's tile fades in with the save that puts it on disk and out with the save that deletes it.
  const row = (history) => trace.checkpoints.map((checkpoint) => {
    let on = 0;
    let seen = 0;
    history.forEach((steps, place) => {
      const target = steps.includes(checkpoint.step) ? 1 : 0;
      on += (target - on) * saved[place];
      seen = Math.max(seen, target * saved[place]);
    });
    return { step: checkpoint.step, on, gone: Math.max(0, seen - on) };
  });
  const count = saved.filter((progress) => progress === 1).length;
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, keep: trace.keep, count,
    points: trace.checkpoints.map((checkpoint, place) => ({ ...checkpoint, shown: saved[place] })),
    shipped: row(trace.shipped),
    rule: row(trace.rule),
    best: trace.best, leftShipped: trace.leftShipped, leftRule: trace.leftRule, partedAt: trace.partedAt, practice: trace.practice,
    axes: state('intro', 0.3, 0.6),
    rows: state('intro', 1.8, 0.6),
    ring: state('turning', 0.2, 0.5),
    deleted: state('parting', 1.9, 0.5),
    pick: state('totals', 0.5, 1.2),                     // in the totals, a mark goes to the best checkpoint left on disk each way
    shippedLine: state('parting', 2.6, 0.5),
    leftLine: state('totals', 0.5, 0.5),
    ruleLine: state('totals', 1.7, 0.5),
    practiceLine: state('practice', 0.5, 0.5),
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', CELL = '#151c2b', GRID = '#1d2638';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
export const LEFT = 28, X0 = 176, STEP = 73, TILE = 60, TOP = 62, BOTTOM = 204, FLOOR = 1.0, CEILING = 2.0, SHIPPED_Y = 262, RULE_Y = 300;
export const PICK_Y = 30;                                // below a row, where the mark of the best checkpoint left stands

export const columnX = (place) => X0 + place * STEP;
export const lossY = (loss) => BOTTOM - ((loss - FLOOR) / (CEILING - FLOOR)) * (BOTTOM - TOP);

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
  label(ctx, 'the evaluation loss of a run, and the checkpoints that are left on disk', LEFT, 30, INK, 13);

  // The chart: three levels of loss, and the steps along the bottom.
  if (scene.axes > 0) {
    ctx.globalAlpha = scene.axes;
    for (const level of [1.0, 1.5, 2.0]) {
      ctx.fillStyle = GRID;
      ctx.fillRect(X0 - 34, lossY(level), (columnX(scene.points.length - 1) + 34 - (X0 - 34)) * ease(scene.axes), 1);   // the grid is drawn across
      label(ctx, level.toFixed(1), X0 - 42, lossY(level) + 4, DIM, 10.5, 'right');
    }
    label(ctx, 'loss', LEFT, lossY(2.0) + 4, INK);
    label(ctx, 'step', LEFT, BOTTOM + 26, INK);
    scene.points.forEach((point, place) => label(ctx, String(point.step), columnX(place), BOTTOM + 26, DIM, 10.5, 'center'));
    ctx.globalAlpha = 1;
  }

  // The loss after every save: the line grows from the point before to the new one, and the point rides at its end.
  const tip = (place) => {
    const point = scene.points[place];
    if (place === 0 || point.shown >= 1) return [columnX(place), lossY(point.loss)];
    const before = scene.points[place - 1];
    const q = ease(point.shown);
    return [lerp(columnX(place - 1), columnX(place), q), lerp(lossY(before.loss), lossY(point.loss), q)];
  };
  scene.points.forEach((point, place) => {
    if (place === 0 || point.shown <= 0) return;
    const before = scene.points[place - 1];
    const [x, y] = tip(place);
    ctx.strokeStyle = DIM;
    ctx.beginPath();
    ctx.moveTo(columnX(place - 1), lossY(before.loss));
    ctx.lineTo(x, y);
    ctx.stroke();
  });
  scene.points.forEach((point, place) => {
    if (point.shown <= 0) return;
    const [x, y] = tip(place);
    const lowest = point.step === scene.best.step;
    ctx.globalAlpha = point.shown;
    ctx.fillStyle = BG;
    ctx.fillRect(x - 16, y - 22, 32, 13);
    ctx.fillStyle = lowest && scene.ring > 0 ? GREEN : INK;
    ctx.beginPath();
    ctx.arc(x, y, 3.5, 0, Math.PI * 2);
    ctx.fill();
    label(ctx, point.loss.toFixed(2), x, y - 12, lowest && scene.ring > 0 ? GREEN : INK, 10.5, 'center');
    ctx.globalAlpha = 1;
    if (lowest && scene.ring > 0) {
      ctx.globalAlpha = scene.ring;
      ctx.strokeStyle = GREEN;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, 8 * ease(scene.ring), 0, Math.PI * 2);    // the ring grows around the lowest loss
      ctx.stroke();
      ctx.lineWidth = 1;
      ctx.globalAlpha = 1;
    }
  });

  // What is on disk after the latest save, as shipped and with the rule: a tile under its step.
  say(scene.rows, 'on disk', LEFT, SHIPPED_Y - 10, INK);
  say(scene.rows, 'as shipped', LEFT, SHIPPED_Y + 17, AMBER);
  say(scene.rows, 'with the rule', LEFT, RULE_Y + 17, GREEN);
  const tiles = (row, y, color, marked) => row.forEach((entry, place) => {
    const x = columnX(place) - TILE / 2;
    if (entry.gone > 0) {
      const best = marked && entry.step === scene.best.step && scene.deleted > 0;
      ctx.globalAlpha = entry.gone * (best ? 1 : 0.55);
      ctx.strokeStyle = best ? RED : DIM;
      ctx.lineWidth = best ? 2 : 1;
      ctx.strokeRect(x + 0.5, y + 0.5, TILE - 1, 25);
      ctx.lineWidth = 1;
      ctx.globalAlpha = 1;
      if (best) say(scene.deleted * entry.gone, 'deleted', x + TILE / 2, y + 17, RED, 10.5, 'center');
    }
    if (entry.on > 0) {
      // A checkpoint that is being written drops from its point on the chart into its row; one that is being deleted
      // collapses where it stands, leaving its outline.
      const point = scene.points[place];
      const entering = entry.gone <= 0 && entry.on < 1;
      const leaving = entry.gone > 0;
      const top = entering ? lerp(lossY(point.loss) - 13, y, ease(entry.on)) : y;
      const high = leaving ? 26 * ease(entry.on) : 26;
      const lift = leaving ? (26 - high) / 2 : 0;
      ctx.globalAlpha = entering ? 1 : entry.on;
      ctx.fillStyle = CELL;
      ctx.fillRect(x, top + lift, TILE, high);
      ctx.fillStyle = color;
      ctx.fillRect(x, top + lift, TILE, Math.min(4, high));
      if (!leaving || entry.on > 0.5) label(ctx, String(entry.step), x + TILE / 2, top + 19, INK, 10.5, 'center');
      ctx.globalAlpha = 1;
    }
  });
  tiles(scene.shipped, SHIPPED_Y, AMBER, true);
  tiles(scene.rule, RULE_Y, GREEN, false);
  // The best checkpoint left on disk each way: a mark slides along under its row to it.
  if (scene.pick > 0) {
    const steps = scene.points.map((point) => point.step);
    [[scene.leftShipped.step, SHIPPED_Y, AMBER], [scene.leftRule.step, RULE_Y, GREEN]].forEach(([step, y, color]) => {
      const x = lerp(columnX(0), columnX(steps.indexOf(step)), ease(scene.pick));
      ctx.fillStyle = color;
      ctx.fillRect(x - 10, y + PICK_Y, 20, 3);
    });
  }

  say(scene.shippedLine, `as shipped, step ${scene.best.step} is deleted after the save at step ${scene.partedAt}: it had the lowest loss of the run, ${scene.best.loss.toFixed(2)}`, LEFT, 352, RED);
  say(scene.leftLine, `at the end the lowest loss on disk as shipped is ${scene.leftShipped.loss.toFixed(2)}, at step ${scene.leftShipped.step}`, LEFT, 370, RED);
  say(scene.ruleLine, `with the rule it is ${scene.leftRule.loss.toFixed(2)}, at step ${scene.leftRule.step}: the ${scene.keep} lowest losses and the latest checkpoint are on disk`, LEFT, 388, GREEN);
  say(scene.practiceLine, practiceLineOf(scene.practice), LEFT, 406, AMBER);

  // The key.
  let x = LEFT;
  for (const [color, text] of [[AMBER, 'as shipped'], [GREEN, 'with the rule']]) {
    ctx.fillStyle = color;
    ctx.fillRect(x, 440, 22, 4);
    label(ctx, text, x + 30, 446);
    x += 136;
  }
  ctx.globalAlpha = 0.55; ctx.strokeStyle = DIM; ctx.strokeRect(x + 0.5, 435.5, 21, 13); ctx.globalAlpha = 1;
  label(ctx, 'deleted', x + 30, 446);
  x += 104;
  ctx.strokeStyle = RED; ctx.lineWidth = 2; ctx.strokeRect(x + 1, 435, 21, 14); ctx.lineWidth = 1;
  label(ctx, 'the best checkpoint, deleted', x + 32, 446);
  x += 236;
  ctx.strokeStyle = GREEN; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x + 8, 442, 7, 0, Math.PI * 2); ctx.stroke(); ctx.lineWidth = 1;
  label(ctx, 'the lowest loss of the run', x + 26, 446);
  ctx.globalAlpha = 1;
}
