// The lesson's animation, without a DOM: the same ranked, first_epoch,
// halving, stops and told as solution.py (and the sort_value of the practice
// answer), run on the same input (python/fixtures/losses.json), recorded as a
// trace, laid out on a reading-pace timeline, and turned into a drawable
// scene for any moment. Tests compare the trace with
// python/fixtures/expected-trace.json, which the Python suite derives from
// the real functions, so the picture cannot drift.

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// An error with the name that Python gives it.
const named = (name, message) => { const error = new Error(message); error.name = name; return error; };
// An entry of a list as Python reads it: an index below zero counts from the end, and an index outside the list
// is an IndexError.
const at = (list, index) => {
  const place = index < 0 ? index + list.length : index;
  if (place < 0 || place >= list.length) throw named('IndexError', 'list index out of range');
  return list[place];
};
// The row of a trial, or the KeyError that Python gives when the table does not have it.
const rowOf = (losses, trial) => { if (!losses.has(trial)) throw named('KeyError', String(trial)); return losses.get(trial); };
// A table as the functions read it: a row of losses for each trial, in the order of the file.
export const tableOf = (rows) => new Map(rows.map(([trial, row]) => [trial, row.map((loss) => (loss === null ? NaN : (loss === 'inf' ? Infinity : loss)))]));
// sort_value of the practice answer: a loss that is not a number is ranked by infinity, behind every number.
export const sortValue = (loss) => (Number.isNaN(loss) ? Infinity : loss);
// ranked: the trials of a field in the order of their loss after an epoch, the lowest first, and the lower number
// first when two are the same.
export function ranked(losses, field, epoch, value = (loss) => loss) {
  const pairs = field.map((trial) => [value(at(rowOf(losses, trial), epoch - 1)), trial]);
  pairs.sort((one, other) => (one[0] < other[0] ? -1 : (one[0] > other[0] ? 1 : one[1] - other[1])));
  return pairs.map((pair) => pair[1]);
}
// first_epoch, as shipped: every trial runs 1 epoch, and the leader alone runs to the end.
export function firstEpoch(losses, last) {
  const order = ranked(losses, [...losses.keys()], 1);
  return [at(order, 0), order.length + last - 1, [[1, order], [last, order.slice(0, 1)]]];
}
// halving, the rule: at each rung the better half of the field goes on, for twice as long.
export function halving(losses, first, last, value) {
  if (!(first >= 1 && first <= last)) throw named('ValueError', 'the first rung lies between epoch 1 and the last epoch');
  let field = [...losses.keys()];
  let paid = 0;
  let spent = 0;
  const rungs = [];
  for (let epoch = first; ; epoch = Math.min(2 * epoch, last)) {
    spent += field.length * (epoch - paid);
    paid = epoch;
    field = ranked(losses, field, epoch, value);
    rungs.push([epoch, field]);
    if (epoch === last) return [at(field, 0), spent, rungs];
    field = field.slice(0, Math.max(1, Math.floor(field.length / 2)));
  }
}
// stops: for each trial the epoch after which it stopped, the last rung at which it was ranked.
export function stops(rungs) {
  const reached = new Map();
  for (const [epoch, field] of rungs) for (const trial of field) reached.set(trial, epoch);
  return reached;
}
// told: one trial of a search in words.
export function told(reached, trial, winner) {
  if (trial === winner) return 'the winner';
  if (!reached.has(trial)) throw named('KeyError', String(trial));
  return `stopped after ${reached.get(trial)}`;
}

// The room of the picture: a full run of two to sixteen epochs; two to eight trials and as many of the practice
// variation, each with a whole number from 1 to 99, once, and a loss for every epoch; a loss from 0 to 9.999 with
// three places at most, and in the practice variation also no number at all. A loss that is no number of the
// usual kind, a text for one, is not equal to itself rounded, and a number of epochs that is not whole is not
// the length of any row: both are refused without a check of their own.
export const ROOM = { epochs: [2, 16], trials: [2, 8], number: 99, loss: 9.999, places: 3 };
const isLoss = (loss) => loss >= 0 && loss <= ROOM.loss && Math.round(loss * 10 ** ROOM.places) / 10 ** ROOM.places === loss;
const fits = (rows, epochs, none) => Array.isArray(rows) && rows.length >= ROOM.trials[0] && rows.length <= ROOM.trials[1]
  && rows.every((row) => Array.isArray(row) && row.length === 2 && Number.isInteger(row[0]) && row[0] >= 1 && row[0] <= ROOM.number && Array.isArray(row[1]) && row[1].length === epochs && row[1].every((loss) => isLoss(loss) || (none && loss === null))) && new Set(rows.map((row) => row[0])).size === rows.length;

export function buildTrace(data) {
  if (data.epochs < ROOM.epochs[0] || data.epochs > ROOM.epochs[1] || !fits(data.losses, data.epochs, false) || !fits(data.practice, data.epochs, true)) {
    throw named('ValueError', `a full run of ${ROOM.epochs[0]} to ${ROOM.epochs[1]} epochs, and ${ROOM.trials[0]} to ${ROOM.trials[1]} trials and as many of the practice variation, each with a number from 1 to ${ROOM.number}, once, and a loss from 0 to ${
      ROOM.loss} with ${ROOM.places} places at most for every epoch`);
  }
  const last = data.epochs;
  const losses = tableOf(data.losses);
  const [shipped, costShipped, rungsShipped] = firstEpoch(losses, last);
  const [winner, cost, rungs] = halving(losses, 1, last);
  const was = stops(rungsShipped);
  const now = stops(rungs);
  const order = ranked(losses, [...losses.keys()], last);
  const tried = tableOf(data.practice);
  const [practiceWinner, practiceCost, practiceRungs] = halving(tried, 1, last, sortValue);
  const end = at(tried.get(practiceWinner), -1);
  return { epochs: last,
    trials: data.losses.map(([trial, row]) => ({ trial, losses: row, shipped: was.get(trial), rule: now.get(trial), told: [told(was, trial, shipped), told(now, trial, winner)] })),
    shipped: { winner: shipped, spent: costShipped, rungs: rungsShipped, ends: at(losses.get(shipped), -1) },
    rule: { winner, spent: cost, rungs, ends: at(losses.get(winner), -1) },
    full: { winner: order[0], spent: losses.size * last, ends: at(losses.get(order[0]), -1), order },
    practice: { winner: practiceWinner, spent: practiceCost, rungs: practiceRungs, losses: data.practice, lost: data.practice.filter((row) => row[1].includes(null)).map((row) => row[0]), leader: ranked(tried, [...tried.keys()], 1, sortValue)[0],
      ends: Number.isNaN(end) ? null : end } };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The field, the search as shipped, every trial at the end, the rungs
// of the rule, what the rule pays, the two results, and the practice variation.
const DURATION = { field: 4.2, shipped: 4.2, end: 4.4, rungs: 4.4, cost: 4.4, both: 4.2, practice: 4.2 };
// Items in a row: the last after "and", and commas between those before it.
export const joined = (items) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`);
// A loss as it is printed, and a number of epochs in words.
export const shown = (loss) => (loss === null ? 'no number' : loss.toFixed(3));
export const epochs = (count) => `${count} ${count === 1 ? 'epoch' : 'epochs'}`;
// The place of a trial in an order, in a word.
export const PLACES = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth'];
// What each rung of a search pays: its field, and the epochs since the rung before.
export const paid = (rungs) => rungs.map(([epoch, field], place) => [field.length, epoch - (place === 0 ? 0 : rungs[place - 1][0])]);

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const size = trace.trials.length;
  const { shipped, rule, full, practice } = trace;
  const leader = trace.trials.find((row) => row.trial === shipped.winner);
  const place = full.order.indexOf(shipped.winner);
  const sizes = rule.rungs.map((rung) => rung[1].length);
  const lost = practice.lost.length;
  push('field', `${size} trials of a search, each with a learning rate of its own. After 1 epoch trial ${shipped.winner} has the lowest loss, ${shown(leader.losses[0])}.`);
  push('shipped', `As shipped every trial runs 1 epoch, and the leader runs on alone to epoch ${trace.epochs}: ${shipped.spent} epochs. The winner is trial ${shipped.winner}.`);
  push('end', place === 0 ? `Run to the end, trial ${shipped.winner} has the lowest loss of the ${size}, ${shown(shipped.ends)}: here the fast start held.`
    : `Run to the end, trial ${shipped.winner} is ${PLACES[place]} of ${size} with ${shown(shipped.ends)}: trial ${full.winner} ends lowest, at ${shown(full.ends)}. A fast start did not hold.`);
  push('rungs', `The rule: after 1 epoch the better half of the field goes on, ${sizes[1]} of ${size} trials, and the rest stops. The rungs come after ${joined(rule.rungs.map((rung) => String(rung[0])))} epochs, and at each one the field is ranked again.`);
  push('cost', `A rung trains only its field, and only the epochs since the rung before: ${paid(rule.rungs).map(([count, more]) => count * more).join(' + ')} = ${rule.spent} epochs. The winner is trial ${rule.winner}, which ends at ${shown(rule.ends)}.`);
  push('both', `As shipped: ${shipped.spent} epochs, and a loss of ${shown(shipped.ends)} at the end. With the rule: ${rule.spent} epochs and ${shown(rule.ends)}. ${rule.winner === full.winner
    ? `That is the lowest loss of the ${size} trials, which a run of every trial to the end finds for ${full.spent} epochs.`
    : `The lowest loss of the ${size} trials is ${shown(full.ends)}, of trial ${full.winner}: the rule stopped it after ${epochs(trace.trials.find((row) => row.trial === full.winner).rule)}.`}`);
  push('practice', `Practice variation: ${lost} of ${practice.losses.length} trials ${lost === 1 ? 'reports' : 'report'} a loss that is not a number. Such a loss is ranked behind every number, and the winner is trial ${practice.winner}, for ${practice.spent} epochs.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ramp = (t, from, duration) => clamp01((t - from) / duration);

// A line for each trial: its number, its loss after the epoch of each rung of the rule, how far the search that
// shipped lets it run, and how far the rule does. Under the lines stand what the rule pays and what a run of
// every trial to the end gives.
export const X_NOTE = 28;
export const ROWS = { head: 72, top: 92, pitch: 24, loss: 96, wide: 64, shipped: 450, rule: 640, box: 6, boxLeft: 12, boxUp: 7 };
export const LINES = { cost: 296, full: 316 };
export const rowY = (place) => ROWS.top + ROWS.pitch * place;
export const lossX = (rung) => ROWS.loss + ROWS.wide * rung;

// The drawable state at `elapsed` seconds: how many trials are there, how many are told as shipped, how many
// rungs of the rule are done, how much of each fading part is drawn, and the caption.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf_ = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf_(kind) ? 1 : (beatIndex === indexOf_(kind) ? ramp(local, from, duration) : 0));
  const size = trace.trials.length;
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace,
    rows: Math.ceil(state('field', 0.47, 2.7) * size),
    shipped: Math.ceil(state('shipped', 0.47, 2.7) * size),
    rest: state('end', 0.4, 0.5),
    oldResult: state('end', 1.6, 0.5),
    rungs: Math.ceil(state('rungs', 0.47, 2.7) * trace.rule.rungs.length),
    costLine: state('cost', 0.4, 0.5),
    newResult: state('cost', 1.6, 0.5),
    fullLine: state('both', 0.4, 0.5),
    practiceLine: state('practice', 0.4, 0.5),
    practiceResult: state('practice', 2.6, 0.5),
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';

function label_(ctx, text, x, y, color = DIM, size = 10.5) {
  ctx.font = `${size}px ${MONO}`;
  ctx.textAlign = 'left';
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

export function drawScene(ctx, scene) {
  ctx.globalAlpha = 1;
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = 'alphabetic';
  // What fades in: drawn with its share of the full strength, and the strength is set back after it.
  const faded = (alpha, draw) => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    draw();
    ctx.globalAlpha = 1;
  };
  const say = (alpha, text, x, y, color) => faded(alpha, () => label_(ctx, text, x, y, color));
  const bar = (x, y, wide, high, color) => { ctx.fillStyle = color; ctx.fillRect(x, y, wide, high); };
  const { trace } = scene;
  const { shipped, rule, full, practice } = trace;
  const lost = practice.lost.length;
  label_(ctx, `the winner ends at ${shown(shipped.ends)} as shipped, for ${epochs(shipped.spent)}, and at ${shown(rule.ends)} with the rule, for ${epochs(rule.spent)}`, X_NOTE, 30, INK, 13);
  label_(ctx, 'a line for each trial: its loss after some epochs, bright where a search ranks by it, and how far each search lets it run', X_NOTE, 50, DIM);

  // The trials, as far as they have come. The loss after 1 epoch is there from the start, since every search
  // ranks by it; the losses after the later rungs come when every trial is run to the end, and turn bright where
  // a rung of the rule ranks by them. Behind them: how far each search lets the trial run.
  label_(ctx, 'trial', X_NOTE, ROWS.head);
  label_(ctx, 'after 1', lossX(0), ROWS.head);
  faded(scene.rest, () => rule.rungs.slice(1).forEach((rung, place) => label_(ctx, `after ${rung[0]}`, lossX(place + 1), ROWS.head)));
  if (scene.shipped > 0) label_(ctx, 'as shipped', ROWS.shipped, ROWS.head);
  if (scene.rungs > 0) label_(ctx, 'with the rule', ROWS.rule, ROWS.head);
  trace.trials.slice(0, scene.rows).forEach((row, place) => {
    const y = rowY(place);
    label_(ctx, String(row.trial), X_NOTE, y, INK);
    label_(ctx, shown(row.losses[0]), lossX(0), y, INK);
    faded(scene.rest, () => rule.rungs.slice(1).forEach((rung, later) => label_(ctx, shown(row.losses[rung[0] - 1]), lossX(later + 1), y, later + 1 < scene.rungs && row.rule >= rung[0] ? INK : DIM)));
    if (place < scene.shipped) {
      const won = row.trial === shipped.winner;
      label_(ctx, row.told[0], ROWS.shipped, y, won ? RED : DIM);
      if (won) bar(ROWS.shipped - ROWS.boxLeft, y - ROWS.boxUp, ROWS.box, ROWS.box, RED);
    }
    // A trial is told once the rung at which it stopped is done, and the winner at the last rung.
    if (scene.rungs > 0 && row.rule <= rule.rungs[scene.rungs - 1][0]) {
      const won = row.trial === rule.winner;
      label_(ctx, row.told[1], ROWS.rule, y, won ? GREEN : DIM);
      if (won) bar(ROWS.rule - ROWS.boxLeft, y - ROWS.boxUp, ROWS.box, ROWS.box, GREEN);
    }
  });
  // What the rule pays, rung by rung, and what a run of every trial to the end gives.
  say(scene.costLine, `the rule pays ${paid(rule.rungs).map(([count, more]) => `${count} x ${more}`).join(' + ')} = ${epochs(rule.spent)}: a field times the epochs since the rung before`, X_NOTE, LINES.cost, GREEN);
  say(scene.fullLine, `every trial to the end: ${epochs(full.spent)}, and the lowest loss is ${shown(full.ends)}, of trial ${full.winner}`, X_NOTE, LINES.full, INK);

  // The practice variation, and the three results.
  say(scene.practiceLine, `practice: trial ${practice.leader} leads after 1 epoch, and ${lost} of ${practice.losses.length} trials ${lost === 1 ? 'reports' : 'report'} a loss that is not a number`, X_NOTE, 342, AMBER);
  say(scene.practiceLine, `practice: with such a loss behind every number, the winner is trial ${practice.winner}, with ${shown(practice.ends)} at the end, for ${epochs(practice.spent)}`, X_NOTE, 364, AMBER);
  say(scene.oldResult, `as shipped: ${epochs(shipped.spent)}, and the winner is trial ${shipped.winner}, which ends at ${shown(shipped.ends)}`, X_NOTE, 386, RED);
  say(scene.newResult, `with the rule: ${epochs(rule.spent)}, and the winner is trial ${rule.winner}, which ends at ${shown(rule.ends)}`, X_NOTE, 404, GREEN);
  say(scene.practiceResult, 'practice: a loss that is not a number is ranked last', X_NOTE, 422, AMBER);

  // The key.
  bar(30, 446, 18, 2, RED);
  label_(ctx, 'as shipped: the leader after 1 epoch', 55, 451);
  bar(330, 446, 18, 2, GREEN);
  label_(ctx, 'the rule: the better half at each rung', 355, 451);
  bar(778, 446, 18, 2, AMBER);
  label_(ctx, 'practice', 803, 451);
}
