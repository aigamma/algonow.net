// The lesson's animation, without a DOM: the same softmax, target, loss,
// saying and trained as solution.py (and both versions of target of the
// practice variation), run on the same input (python/fixtures/targets.json),
// recorded as a trace, laid out on a reading-pace timeline, and turned into
// a drawable scene for any moment. Tests compare the trace with
// python/fixtures/expected-trace.json, which the Python suite derives from
// the real functions, so the picture cannot drift.

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// An error with the name that Python gives it.
const named = (name, message) => { const error = new Error(message); error.name = name; return error; };
const sum = (values) => values.reduce((total, value) => total + value, 0);
// softmax: scores into shares that add up to one. The largest score is taken off first, so that no number is
// raised out of reach.
export function softmax(scores) {
  if (scores.length === 0) throw named('ValueError', 'no score');
  const top = Math.max(...scores);
  const raised = scores.map((score) => Math.exp(score - top));
  const total = sum(raised);
  return raised.map((value) => value / total);
}
// target: what the model is trained to say for one example. All on the label as shipped, and with a soft share
// spread over all classes.
export function target(label, classes, soft = 0) {
  if (!(label >= 0 && label < classes)) throw named('ValueError', `label ${label} is none of ${classes} classes`);
  if (!(soft >= 0 && soft <= 1)) throw named('ValueError', `a soft share of ${soft} is no share`);
  const wanted = Array(classes).fill(soft / classes);
  wanted[label] += 1 - soft;
  return wanted;
}
// loss: the cross entropy of what is said against what is wanted. A class that is not wanted adds nothing; the
// two lists have one length, and the logarithm refuses a share of nothing.
export function loss(said, wanted) {
  if (said.length !== wanted.length) throw named('ValueError', 'what is said and what is wanted have other lengths');
  let total = 0;
  for (let place = 0; place < said.length; place += 1) {
    if (wanted[place] > 0) {
      if (!(said[place] > 0)) throw named('ValueError', 'no logarithm of nothing');
      total -= wanted[place] * Math.log(said[place]);
    }
  }
  return total;
}
// saying: a model that puts a share on the label and the rest evenly on the other classes. As in Python, one
// class alone leaves nothing to divide by, and a label below zero counts from the end.
export function saying(sure, label, classes) {
  if (classes === 1) throw named('ZeroDivisionError', 'one class has no other');
  const said = Array(classes).fill((1 - sure) / (classes - 1));
  if (!(label >= -classes && label < classes)) throw named('IndexError', `no place ${label} among ${classes}`);
  said[label < 0 ? label + classes : label] = sure;
  return said;
}
// trained: the scores of one example after so many steps of training from scores of zero. Each score moves by
// what the model says less what is wanted.
export function trained(wanted, steps, rate) {
  const scores = Array(wanted.length).fill(0);
  for (let step = 0; step < steps; step += 1) {
    const said = softmax(scores);
    wanted.forEach((want, place) => { scores[place] -= rate * (said[place] - want); });
  }
  return scores;
}
// target as the practice variation ships it: the soft share is spread evenly, however many tickets a class has.
export const evenTarget = (label, counts, soft = 0) => target(label, counts.length, soft);
// target as the answer of the practice variation has it: the soft share is spread by the share of each class
// among the tickets.
export function shareTarget(label, counts, soft = 0) {
  if (!(label >= 0 && label < counts.length)) throw named('ValueError', `label ${label} is none of ${counts.length} classes`);
  if (!(soft >= 0 && soft <= 1)) throw named('ValueError', `a soft share of ${soft} is no share`);
  const total = sum(counts);
  if (total <= 0) throw named('ValueError', 'no class has a ticket');
  const wanted = counts.map((count) => soft * count / total);
  wanted[label] += 1 - soft;
  return wanted;
}
// mean_target: what the targets of all tickets say on average, class by class, with one of the two targets.
export function meanTarget(counts, soft, targetOf) {
  const mean = Array(counts.length).fill(0);
  counts.forEach((count, label) => {
    targetOf(label, counts, soft).forEach((want, place) => {
      if (sum(counts) === 0) throw named('ZeroDivisionError', 'no ticket to divide by');
      mean[place] += want * count / sum(counts);
    });
  });
  return mean;
}
// A number kept to nine digits.
export const nine = (value) => Number(value.toPrecision(9));
const lengthOf = (text) => [...text].length;

// The room of the picture: two to four classes with names of eight characters, a soft share from 0.01 to 0.15, six
// shares in the table, four numbers of steps up to 99,999 that leave the scores no more than 10 apart, a step of
// training of one at most, 101 gaps up to 10, and 99,999 tickets of a class.
export const ROOM = { classes: 4, name: 8, soft: [0.01, 0.15], sure: 6, steps: 4, count: 99999, rate: 1, gaps: 101, gap: 10 };

export function buildTrace(data) {
  const { classes, soft, sure, steps, rate, gaps, practice } = data;
  if (classes.length < 2 || classes.length > ROOM.classes || classes.some((name) => lengthOf(name) === 0 || lengthOf(name) > ROOM.name)) throw named('ValueError', `two to ${ROOM.classes} classes, each with a name of ${ROOM.name} characters at most`);
  if (!(typeof soft === 'number' && soft >= ROOM.soft[0] && soft <= ROOM.soft[1])) throw named('ValueError', `a soft share from ${ROOM.soft[0]} to ${ROOM.soft[1]}`);
  if (sure.length < 1 || sure.length > ROOM.sure || sure.some((share) => !(share > 0 && share < 1))) throw named('ValueError', `one to ${ROOM.sure} shares between nothing and all`);
  if (steps.length < 1 || steps.length > ROOM.steps || steps.some((count, place) => !Number.isInteger(count) || count < 1 || count > ROOM.count || (place > 0 && count <= steps[place - 1]))) {
    throw named('ValueError', `one to ${ROOM.steps} numbers of steps, each a whole number up to ${ROOM.count} and larger than the one before`);
  }
  if (!(typeof rate === 'number' && rate > 0 && rate <= ROOM.rate)) throw named('ValueError', `a step of training above nothing and of ${ROOM.rate} at most`);
  if (gaps.length < 2 || gaps.length > ROOM.gaps || gaps[0] !== 0 || gaps.some((gap, place) => !(gap <= ROOM.gap) || (place > 0 && !(gap > gaps[place - 1])))) throw named('ValueError', `two to ${ROOM.gaps} gaps that grow from 0 to ${ROOM.gap} at most`);
  const tickets = practice.tickets;
  if (tickets.length !== classes.length || tickets.some((count) => !Number.isInteger(count) || count < 0 || count > ROOM.count)) throw named('ValueError', `a whole number of tickets for each class, ${ROOM.count} at most`);

  const hard = target(0, classes.length);
  const softened = target(0, classes.length, soft);
  const others = Array(classes.length - 1).fill(0);
  const table = sure.map((share) => { const said = saying(share, 0, classes.length); return { sure: share, shipped: nine(loss(said, hard)), rule: nine(loss(said, softened)) }; });
  const curve = gaps.map((gap) => { const said = softmax([gap, ...others]); return { gap, shipped: nine(loss(said, hard)), rule: nine(loss(said, softened)) }; });
  const stepped = steps.map((count) => {
    const old = trained(hard, count, rate);
    const fresh = trained(softened, count, rate);
    return { steps: count, shipped: nine(softmax(old)[0]), rule: nine(softmax(fresh)[0]), gaps: { shipped: nine(old[0] - old[1]), rule: nine(fresh[0] - fresh[1]) } };
  });
  if (stepped.some((row) => row.gaps.shipped > ROOM.gap || row.gaps.rule > ROOM.gap)) throw named('ValueError', `a gap of ${ROOM.gap} at most between the scores after the last number of steps`);
  const last = tickets.length - 1;
  const practiced = { tickets, shares: tickets.map((count) => nine(count / sum(tickets))), shipped: meanTarget(tickets, practice.soft, evenTarget).map(nine), answer: meanTarget(tickets, practice.soft, shareTarget).map(nine),
    first: nine(shareTarget(0, tickets, practice.soft)[0]), last: nine(shareTarget(last, tickets, practice.soft)[last]) };
  return { classes, soft, targets: { shipped: hard, rule: softened.map(nine) }, table, lowest: nine(softened[0]), gap: nine(Math.log(softened[0] / softened[1])), curve, steps: stepped, practice: practiced };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The target as shipped, the loss against it, where training goes
// with it, the softened target and its loss, where training comes to rest, the two side by side, and the practice
// variation.
const DURATION = { target: 4.2, hard: 4.2, slide: 4.4, soft: 4.4, rest: 4.4, both: 4.2, practice: 4.2 };
// Items in a row: the last after "and", and commas between those before it.
export const joined = (items) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`);
// A share as the lesson prints it: 92.5% in the table of losses, and 92.50% after some steps.
export const percent = (share, places = 1) => `${(share * 100).toFixed(places)}%`;
// A count with a comma before its thousands: 3,000.
export const counted = (count) => (count < 1000 ? String(count) : `${Math.floor(count / 1000)},${String(count % 1000).padStart(3, '0')}`);
// The classes that are not the label, in words.
export const othersSaid = (trace) => (trace.classes.length === 2 ? 'the other class' : `each of the ${trace.classes.length - 1} other classes`);
// A target in words: 0.925 on the label, 0.025 on each other class.
export const targetSaid = (wanted) => `${wanted[0].toFixed(3)} on the label, ${wanted[1].toFixed(3)} on ${wanted.length === 2 ? 'the other class' : 'each other class'}`;
// The losses of the table one way, in words: 0.3567 at 70.0%, 0.1625 at 85.0% and 0.0780 at 92.5%.
export const lossesSaid = (trace, way) => joined(trace.table.map((row) => `${row[way].toFixed(4)} at ${percent(row.sure)}`));
// How sure the model is after each number of steps one way, in words.
export const stepsSaid = (trace, way) => joined(trace.steps.map((row, place) => `after ${counted(row.steps)} ${row.steps === 1 ? 'step' : 'steps'} ${place === 0 ? 'the model is ' : ''}${percent(row[way], 2)}${place === 0 ? ' sure' : ''}`));

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const label = trace.classes[0];
  const rare = trace.classes.length - 1;
  push('target', `A ticket of the class ${label}. As shipped its target is all on the label: 1 for ${label}, and 0 for ${othersSaid(trace)}. The loss says how far what the model says is from the target.`);
  push('hard', `As shipped the loss is lower the surer the model is of the label: ${lossesSaid(trace, 'shipped')}. It has no lowest point.`);
  push('slide', `So training has no place to stop: ${stepsSaid(trace, 'shipped')}.`);
  push('soft', `The rule leaves a share of ${trace.soft} of the target for all the classes: ${targetSaid(trace.targets.rule)}. Against it the loss is lowest when the model is ${percent(trace.lowest)} sure: ${lossesSaid(trace, 'rule')}.`);
  push('rest', `There training comes to rest: ${stepsSaid(trace, 'rule')}.`);
  push('both', `As shipped a longer run always ends surer, whatever is true of the tickets. With a softened target the model is trained to be ${percent(trace.lowest)} sure and no more, however long the run.`);
  push('practice', `Practice variation: the classes are not equally common. The class ${trace.classes[rare]} is ${percent(trace.practice.shares[rare])} of ${counted(sum(trace.practice.tickets))} tickets. Spread evenly, the soft share makes the targets say ${
    percent(trace.practice.shipped[rare])} for it on average; spread by the share of each class, ${percent(trace.practice.answer[rare])}.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ramp = (t, from, duration) => clamp01((t - from) / duration);

// The loss of one ticket against the gap between the score of its label and the other scores: an axis of gaps
// from 0 to 10 with how sure the model is at each, a line of dots for the loss as shipped and one for the softened
// loss, and a mark that slides along each as training goes on. Under it a table of how sure the model is after
// each number of steps.
export const X_NOTE = 28;
export const PLOT = { left: 80, right: 820, top: 72, bottom: 226, gaps: 10, losses: 1.4, dot: 2, mark: 7, foot: 3, ticks: [0, 2, 4, 6, 8, 10], heights: [0, 0.5, 1], said: 420 };
export const TABLE = { head: 270, old: 286, fresh: 302, columns: [250, 330, 410, 490] };
export const xOf = (gap) => PLOT.left + (PLOT.right - PLOT.left) * gap / PLOT.gaps;
export const yOf = (height) => PLOT.bottom - (PLOT.bottom - PLOT.top) * height / PLOT.losses;
// Where a mark stands when it has gone so far through the numbers of steps: it slides from the gap of one number
// of steps to that of the next, and starts at a gap of nothing.
export const gapAt = (trace, way, gone) => {
  const stops = [0, ...trace.steps.map((row) => row.gaps[way])];
  const place = Math.min(Math.floor(gone), stops.length - 2);
  return stops[place] + (stops[place + 1] - stops[place]) * (gone - place);
};
// The loss at a gap against one of the two targets.
export const lossAt = (trace, way, gap) => loss(softmax([gap, ...Array(trace.classes.length - 1).fill(0)]), way === 'shipped' ? trace.targets.shipped : target(0, trace.classes.length, trace.soft));

// The drawable state at `elapsed` seconds: how many dots of each line are there, how far each mark has gone, how
// much of each fading part is drawn, and the caption.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf_ = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf_(kind) ? 1 : (beatIndex === indexOf_(kind) ? ramp(local, from, duration) : 0));
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace,
    targetOld: state('target', 0.6, 0.5),
    oldDots: Math.ceil(state('hard', 0.4, 2.6) * trace.curve.length),
    oldGone: state('slide', 0.45, 3.2) * trace.steps.length,
    targetNew: state('soft', 0.4, 0.5),
    newDots: Math.ceil(state('soft', 1.0, 2.2) * trace.curve.length),
    lowest: state('soft', 3.5, 0.5),
    newGone: state('rest', 0.45, 3.2) * trace.steps.length,
    oldLine: state('both', 0.4, 0.5),
    newLine: state('both', 2.0, 0.5),
    practice: state('practice', 0.4, 0.5),
    practiceLine: state('practice', 2.6, 0.5),
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', TRACK = '#33405c';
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
  const say = (alpha, text, x, y, color) => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    label_(ctx, text, x, y, color);
    ctx.globalAlpha = 1;
  };
  const bar = (x, y, wide, high, color) => { ctx.fillStyle = color; ctx.fillRect(x, y, wide, high); };
  const { trace } = scene;
  const end = trace.steps[trace.steps.length - 1];
  const rare = trace.classes.length - 1;
  label_(ctx, `after ${counted(end.steps)} ${end.steps === 1 ? 'step' : 'steps'} the model is ${percent(end.shipped, 2)} sure as shipped, and ${percent(end.rule, 2)} with a softened target`, X_NOTE, 30, INK, 13);
  label_(ctx, 'the loss of one ticket, by how far the score of its label stands above the others; softened, it has a lowest point', X_NOTE, 50, DIM);

  // The two axes: the loss upwards, and along the bottom the gap between the scores, told by how sure the model is.
  bar(PLOT.left, PLOT.top, 1, PLOT.bottom - PLOT.top, TRACK);
  bar(PLOT.left, PLOT.bottom, PLOT.right - PLOT.left, 1, TRACK);
  label_(ctx, 'loss', X_NOTE, PLOT.top + 8);
  for (const height of PLOT.heights) {
    bar(PLOT.left - 4, yOf(height), 4, 1, TRACK);
    label_(ctx, height.toFixed(1), PLOT.left - 26, yOf(height) + 4);
  }
  label_(ctx, 'sure:', X_NOTE, PLOT.bottom + 14);
  for (const gap of PLOT.ticks) {
    bar(xOf(gap), PLOT.bottom, 1, 4, TRACK);
    label_(ctx, percent(softmax([gap, ...Array(rare).fill(0)])[0], 2), xOf(gap) - 14, PLOT.bottom + 14);
  }

  // The two targets in words, and the two lines of dots as far as each has come.
  say(scene.targetOld, `target as shipped: ${targetSaid(trace.targets.shipped)}`, PLOT.said, PLOT.top + 14, RED);
  say(scene.targetNew, `target, softened: ${targetSaid(trace.targets.rule)}`, PLOT.said, PLOT.top + 30, GREEN);
  [['shipped', scene.oldDots, RED], ['rule', scene.newDots, GREEN]].forEach(([way, dots, color]) => {
    trace.curve.slice(0, dots).forEach((row) => bar(xOf(row.gap) - PLOT.dot / 2, yOf(row[way]) - PLOT.dot / 2, PLOT.dot, PLOT.dot, color));
  });
  if (scene.lowest > 0) {
    ctx.globalAlpha = scene.lowest;
    bar(xOf(trace.gap), yOf(lossAt(trace, 'rule', trace.gap)), 1, PLOT.bottom - yOf(lossAt(trace, 'rule', trace.gap)), GREEN);
    label_(ctx, `lowest at ${percent(trace.lowest)}`, xOf(trace.gap) + 6, PLOT.bottom - 20, GREEN);
    ctx.globalAlpha = 1;
  }

  // The mark of each way where training stands, a small mark at every number of steps it has passed, and the table.
  [['shipped', scene.oldGone, RED, TABLE.old, 'as shipped, sure of the label'], ['rule', scene.newGone, GREEN, TABLE.fresh, 'softened, sure of the label']].forEach(([way, gone, color, y, name]) => {
    if (!(gone > 0)) return;
    const reached = Math.floor(gone);
    trace.steps.slice(0, reached).forEach((row, place) => {
      bar(xOf(row.gaps[way]) - PLOT.foot / 2, yOf(lossAt(trace, way, row.gaps[way])) - PLOT.foot / 2, PLOT.foot, PLOT.foot, INK);
      label_(ctx, percent(row[way], 2), TABLE.columns[place], y, color);
    });
    const gap = gapAt(trace, way, gone);
    bar(xOf(gap) - PLOT.mark / 2, yOf(lossAt(trace, way, gap)) - PLOT.mark / 2, PLOT.mark, PLOT.mark, color);
    label_(ctx, name, X_NOTE, y, color);
  });
  if (scene.oldGone > 0) {
    label_(ctx, 'steps of training', X_NOTE, TABLE.head);
    trace.steps.forEach((row, place) => label_(ctx, counted(row.steps), TABLE.columns[place], TABLE.head));
  }

  // The practice variation, and the three results.
  say(scene.practice, `practice: ${trace.classes[rare]} is ${percent(trace.practice.shares[rare])} of ${counted(sum(trace.practice.tickets))} tickets; spread evenly, the targets give it ${percent(trace.practice.shipped[rare])} on average`, X_NOTE, 342, AMBER);
  say(scene.practice, `practice: spread by the share of each class they give it ${percent(trace.practice.answer[rare])}, and a ticket of the class ${trace.classes[0]} has a target of ${trace.practice.first.toFixed(3)}`, X_NOTE, 364, AMBER);
  say(scene.oldLine, 'as shipped: the loss rewards every step towards being sure, so a long run ends sure of everything', X_NOTE, 386, RED);
  say(scene.newLine, 'with the rule: the loss is lowest at the target, and training comes to rest there', X_NOTE, 404, GREEN);
  say(scene.practiceLine, 'practice: the soft share is spread by the share of each class among the tickets', X_NOTE, 422, AMBER);

  // The key.
  bar(30, 446, 18, 2, RED);
  label_(ctx, 'as shipped: all on the label', 55, 451);
  bar(330, 446, 18, 2, GREEN);
  label_(ctx, 'the rule: a soft share for all classes', 355, 451);
  bar(778, 446, 18, 2, AMBER);
  label_(ctx, 'practice', 803, 451);
}
