// The lesson's animation, without a DOM: the same merge, merge_by_max, and
// top as solution.py (and the practice answer's merge_logits), run on the same
// tickets (python/fixtures/tickets.json), recorded as a trace, laid out on a
// reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which the
// Python suite derives from the real functions, so the picture cannot drift.
//
// One honest shortcut: the two thousand random teacher outputs come from
// Python's seeded random generator, which JavaScript cannot replay. The count
// of outputs whose top class changes is carried in tickets.json, pinned by a
// Python test that draws them again.

import { ease, ramp } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

const sum = (values) => values.reduce((total, value) => total + value, 0);

// merge from solution.py: for each student class, the sum of the teacher's probabilities for its intents.
export function merge(fine, classOf) {
  const total = sum(Object.values(fine));
  if (!(Math.abs(total - 1) <= 1e-6)) throw new RangeError(`the teacher's probabilities add up to ${total.toFixed(3)}, not to 1`);
  const merged = {};
  for (const [label, share] of Object.entries(fine)) {
    if (!(label in classOf)) throw new RangeError(`the teacher label ${label} has no student class`);
    const coarse = classOf[label];
    merged[coarse] = (merged[coarse] ?? 0) + share;
  }
  return merged;
}

// merge_by_max from solution.py: what shipped, the largest intent of each class, scaled to add up to one.
export function mergeByMax(fine, classOf) {
  const best = {};
  for (const [label, share] of Object.entries(fine)) {
    const coarse = classOf[label];
    best[coarse] = Math.max(best[coarse] ?? 0, share);
  }
  const total = sum(Object.values(best));
  for (const coarse of Object.keys(best)) best[coarse] /= total;
  return best;
}

// top from solution.py: the class with the largest probability, the first of equals.
export function top(shares) {
  let winner = null;
  for (const [name, share] of Object.entries(shares)) if (winner === null || share > shares[winner]) winner = name;
  return winner;
}

// softmax, add_up, and merge_logits from the practice files.
export function softmax(logits) {
  const total = sum(Object.values(logits).map(Math.exp));
  return Object.fromEntries(Object.entries(logits).map(([name, value]) => [name, Math.exp(value) / total]));
}

export function addUp(logits, classOf) {
  const merged = {};
  for (const [label, logit] of Object.entries(logits)) merged[classOf[label]] = (merged[classOf[label]] ?? 0) + logit;
  return merged;
}

export function mergeLogits(logits, classOf) {
  const sums = {};
  for (const [label, logit] of Object.entries(logits)) {
    if (!(label in classOf)) throw new RangeError(`the teacher label ${label} has no student class`);
    sums[classOf[label]] = (sums[classOf[label]] ?? 0) + Math.exp(logit);
  }
  return Object.fromEntries(Object.entries(sums).map(([coarse, total]) => [coarse, Math.log(total)]));
}

const four = (shares) => Object.values(shares).map((share) => share.toFixed(4));
const zip = (names, values) => Object.fromEntries(names.map((name, index) => [name, values[index]]));

export function buildTrace(data) {
  const { classOf } = data;
  const labels = Object.keys(classOf);
  let wrong = 0;
  let gap = 0;
  const tickets = data.tickets.map(({ text, probabilities }) => {
    const fine = zip(labels, probabilities);
    const added = merge(fine, classOf);
    const shipped = mergeByMax(fine, classOf);
    if (top(added) !== top(shipped)) wrong += 1;
    for (const name of Object.keys(added)) gap = Math.max(gap, Math.abs(shipped[name] - added[name]));
    return { text, fine: probabilities.map((value) => value.toFixed(2)), added: four(added), shipped: four(shipped), topAdded: top(added), topShipped: top(shipped) };
  });
  const logits = zip(labels, data.logits);
  const merged = mergeLogits(logits, classOf);
  return {
    classes: [...new Set(Object.values(classOf))],
    intents: labels.map((name) => ({ name, class: classOf[name] })),
    tickets,
    wrong,
    gap: gap.toFixed(4),
    random: { runs: data.random.runs, flips: data.random.flips, percent: (100 * data.random.flips / data.random.runs).toFixed(1) },
    practice: { logits: four(merged), shares: four(softmax(merged)), addedUp: four(softmax(addUp(logits, classOf))) },
  };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The teacher's nine
// probabilities, what shipped made of them, the sum for the first class, the
// sums for the other two, the two results side by side, all four tickets,
// the random teacher outputs, and the practice.
const DURATION = { intro: 4.0, shipped: 4.6, first: 4.2, rest: 4.2, compare: 4.4, tickets: 4.6, random: 4.2, practice: 4.0 };

const two = (text) => Number(text).toFixed(2);
const thousands = (count) => count.toLocaleString('en-US');
const list = (parts) => (parts.length > 2 ? `${parts.slice(0, -1).join(', ')}, and ${parts.at(-1)}` : parts.join(' and '));

// The ticket where what shipped teaches the right class with a clearly wrong probability: the caption's example.
export function rightClassWrongShare(trace) {
  const { classes } = trace;
  return trace.tickets.findIndex((entry) => entry.topAdded === entry.topShipped && two(entry.added[classes.indexOf(entry.topAdded)]) !== two(entry.shipped[classes.indexOf(entry.topAdded)])
    && Math.abs(Number(entry.added[classes.indexOf(entry.topAdded)]) - Number(entry.shipped[classes.indexOf(entry.topAdded)])) > 0.05);
}

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { classes, intents, tickets, random } = trace;
  const ticket = tickets[0];
  const inClass = (name) => intents.map((intent, index) => ({ ...intent, share: ticket.fine[index] })).filter((intent) => intent.class === name);
  const largest = classes.map((name) => inClass(name).map((intent) => intent.share).sort().at(-1));
  const at = (shares, name) => two(shares[classes.indexOf(name)]);
  const same = tickets[rightClassWrongShare(trace)];
  push('intro', `The teacher's ${intents.length} probabilities for one ticket. Three intents belong to each of the student's classes: ${list(classes)}.`);
  push('shipped', `What shipped took the largest intent of each class, ${list(largest)}, and scaled them to add up to one. That makes ${ticket.topShipped} the top class, with ${at(ticket.shipped, ticket.topShipped)}.`);
  push('first', `Add the probabilities up. ${classes[0][0].toUpperCase()}${classes[0].slice(1)} has three intents that each got about a fifth: ${inClass(classes[0]).map((intent) => intent.share).join(' plus ')} is ${at(ticket.added, classes[0])}.`);
  push('rest', `${classes[1][0].toUpperCase()}${classes[1].slice(1)} adds up to ${at(ticket.added, classes[1])}, and ${classes[2]} to ${at(ticket.added, classes[2])}. The teacher puts most of its weight on ${ticket.topAdded}, spread over three intents.`);
  push('compare', `So the student is taught ${ticket.topAdded} ${at(ticket.added, ticket.topAdded)}, where what shipped taught ${ticket.topShipped} ${at(ticket.shipped, ticket.topShipped)}. The weight of ${ticket.topAdded} was spread, and its largest piece was smaller than the one large piece of ${ticket.topShipped}.`);
  push('tickets', `On the ${tickets.length} tickets, what shipped teaches the wrong class for ${trace.wrong}, and is off by up to ${(100 * Number(trace.gap)).toFixed(1)} points. Where the class is right, the probability can still be wrong: ${at(same.shipped, same.topAdded)} for ${at(same.added, same.topAdded)}.`);
  push('random', `On ${thousands(random.runs)} random teacher outputs, what shipped changes the top class for ${random.flips} of them: ${random.percent}%.`);
  push('practice', 'Practice variation: a teacher that gives logits. Adding logits up would multiply the probabilities, so add up their exponentials, and take the logarithm of each sum.');
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

// How the figure moves: the teacher's bars grow up from the base one after another, each value riding its bar, and
// each group's line grows as its last bar comes in, its class name rising into place. What shipped closes an amber
// outline on the largest bar of each group; the student's labels drop in as its bars grow, and a ring marks the top
// class. Each class is added up with a green ring closing on each of its bars in turn while its sum drops in; then a
// ring marks where the weight went. The comparison lines drop in under rings on the two answers and on the largest
// piece of each class; the tickets rise in, rings marking the wrong classes and the right class with the wrong
// probability; the random count and the practice rise in, and rings mark the parts they name.
export const DROP = 8, CLOSE_IN = 6, RING_CLOSE = 0.3, RING_FADE = 0.4;
const TOP_RING_AT = 3.4, TOP_RING_GONE_AT = 4.1;
const ADD_RING_EACH = 0.3, ADD_RING_HOLD = 0.2;
const MOST_RING_AT = 3.0, MOST_RING_GONE_AT = 3.6;
const COMPARE_RING_AT = 1.1, COMPARE_RING_GAP = 0.4, PIECE_RING_AT = 2.3, COMPARE_RING_GONE_AT = 3.8;
const TICKET_AT = 0.4, TICKET_EACH = 0.6, TICKET_IN = 0.4, TICKET_RING_DELAY = 0.45, SAME_RING_AT = 2.9, TICKET_RING_GONE_AT = 3.8;
const RANDOM_RING_AT = 1.1, RANDOM_RING_GAP = 0.5, RANDOM_RING_GONE_AT = 3.2;
const PRACTICE_RING_AT = 1.4, PRACTICE_RING_GAP = 0.5, PRACTICE_RING_GONE_AT = 2.9;
export const PRACTICE_LINE = 'practice: for a teacher that gives logits, add up their exponentials and take the logarithm of each sum';
export const PRACTICE_STEPS = ['add up their exponentials', 'take the logarithm of each sum'];
export const randomLine = (random) => `${thousands(random.runs)} random teacher outputs: what shipped changes the top class for ${random.flips} of them (${random.percent}%)`;
// When a class is added up: its beat, when its green bar starts to grow, and for how long.
const addWindow = (group) => (group === 0 ? ['first', 0.6, 1.4] : ['rest', 0.5 + (group - 1) * 1.4, 1.0]);

// The drawable state at `elapsed` seconds: which bars are on show, which
// class is being added up, how far the student's bars have grown, and the
// caption.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf(kind) ? 1 : (beatIndex === indexOf(kind) ? ramp(local, from, duration) : 0));
  const ticket = trace.tickets[0];
  const { classes } = trace;
  const fine = trace.intents.map((intent, index) => {
    const group = classes.indexOf(intent.class);
    const inGroup = trace.intents.map((entry, position) => ({ entry, position })).filter(({ entry }) => entry.class === intent.class);
    const largest = inGroup.reduce((best, item) => (Number(ticket.fine[item.position]) > Number(ticket.fine[best.position]) ? item : best)).position === index;
    return { ...intent, share: ticket.fine[index], group, shown: state('intro', 0.3 + index * 0.25, 0.3), picked: largest ? state('shipped', 0.5 + group * 0.6, 0.4) : 0 };
  });
  const added = classes.map((name, group) => state(...addWindow(group)));
  const student = classes.map((name, group) => ({ name, added: ticket.added[group], shipped: ticket.shipped[group], addedGrown: added[group], shippedGrown: state('shipped', 2.4 + group * 0.4, 0.6) }));

  // The rings of this beat, each closing in and then fading before the beat ends.
  const ring = (spec, at, goneAt) => ({ ...spec, close: ramp(local, at, RING_CLOSE), gone: ramp(local, goneAt, RING_FADE) });
  const indicesOf = (group) => fine.map((bar, index) => index).filter((index) => fine[index].group === group);
  const largestOf = (group) => indicesOf(group).reduce((best, index) => (Number(fine[index].share) > Number(fine[best].share) ? index : best));
  const answered = classes.indexOf(ticket.topAdded);
  const shippedTop = classes.indexOf(ticket.topShipped);
  const rings = [];
  if (beat.kind === 'shipped') rings.push(ring({ kind: 'student', group: shippedTop, row: 'shipped', color: 'amber' }, TOP_RING_AT, TOP_RING_GONE_AT));
  if (beat.kind === 'first' || beat.kind === 'rest') {
    classes.forEach((name, group) => {
      const [kind, from, duration] = addWindow(group);
      if (kind === beat.kind) indicesOf(group).forEach((index, k) => rings.push(ring({ kind: 'teacher', index, color: 'green' }, from + k * ADD_RING_EACH, from + duration + ADD_RING_HOLD)));
    });
    if (beat.kind === 'rest') rings.push(ring({ kind: 'student', group: answered, row: 'added', color: 'green' }, MOST_RING_AT, MOST_RING_GONE_AT));
  }
  if (beat.kind === 'compare') {
    rings.push(ring({ kind: 'student', group: answered, row: 'added', color: 'green' }, COMPARE_RING_AT, COMPARE_RING_GONE_AT));
    rings.push(ring({ kind: 'student', group: shippedTop, row: 'shipped', color: 'amber' }, COMPARE_RING_AT + COMPARE_RING_GAP, COMPARE_RING_GONE_AT));
    rings.push(ring({ kind: 'teacher', index: largestOf(answered), color: 'ink' }, PIECE_RING_AT, COMPARE_RING_GONE_AT));
    rings.push(ring({ kind: 'teacher', index: largestOf(shippedTop), color: 'ink' }, PIECE_RING_AT + COMPARE_RING_GAP, COMPARE_RING_GONE_AT));
  }
  if (beat.kind === 'tickets') {
    trace.tickets.forEach((entry, k) => {
      if (entry.topAdded !== entry.topShipped) rings.push(ring({ kind: 'wrong', ticket: k, color: 'red' }, TICKET_AT + k * TICKET_EACH + TICKET_RING_DELAY, TICKET_RING_GONE_AT));
    });
    rings.push(ring({ kind: 'shippedText', ticket: rightClassWrongShare(trace), color: 'amber' }, SAME_RING_AT, TICKET_RING_GONE_AT));
  }
  if (beat.kind === 'random') {
    rings.push(ring({ kind: 'runs', color: 'ink' }, RANDOM_RING_AT, RANDOM_RING_GONE_AT));
    rings.push(ring({ kind: 'flips', color: 'red' }, RANDOM_RING_AT + RANDOM_RING_GAP, RANDOM_RING_GONE_AT));
  }
  if (beat.kind === 'practice') PRACTICE_STEPS.forEach((part, k) => rings.push(ring({ kind: 'practice', part, color: 'amber' }, PRACTICE_RING_AT + k * PRACTICE_RING_GAP, PRACTICE_RING_GONE_AT)));
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, text: ticket.text, fine, student,
    sums: classes.map((name, group) => ({ name, parts: fine.filter((bar) => bar.group === group).map((bar) => bar.share), total: ticket.added[group], alpha: added[group] })),
    compare: { alpha: state('compare', 0.5, 0.5), topAdded: ticket.topAdded, topShipped: ticket.topShipped },
    tickets: trace.tickets.map((entry, index) => ({ ...entry, alpha: state('tickets', TICKET_AT + index * TICKET_EACH, TICKET_IN) })),
    random: { alpha: state('random', 0.5, 0.5), ...trace.random },
    practice: finished ? 1 : state('practice', 0.6, 0.5), classes, rings, finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', LINE = '#232c40', BG = '#0d1119';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c', TINT = '#8696b8';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
const LEFT = 28, GROUP_X = [70, 345, 620], BAR_STEP = 78, BAR_W = 52, BASE = 178, SCALE = 300, PANEL_X = [150, 400, 650];
export const COLOR = { ink: INK, dim: DIM, line: LINE, green: GREEN, amber: AMBER, red: RED, tint: TINT };
export { LEFT, GROUP_X, BAR_STEP, BAR_W, BASE, SCALE, PANEL_X };
export const ROW_Y = { added: 273, shipped: 293 };     // the tops of the student's two bars
export const TICKET_Y = 356, TICKET_PITCH = 16, RANDOM_Y = 436, PRACTICE_Y = 458, COMPARE_Y = 328;
// How far a thing that comes in still is from its place.
const away = (value) => DROP * (1 - ease(value));
// How far a box that closes in still stands outside its place.
const outside = (value) => CLOSE_IN * (1 - ease(value));
const widthOf = (ctx, text) => {
  const measured = ctx.measureText(text);
  return measured && measured.width ? measured.width : text.length * 6.3;
};
export const shippedText = (scene, entry) => `as shipped: ${entry.topShipped} ${two(entry.shipped[scene.classes.indexOf(entry.topShipped)])}`;
const textBox = (ctx, x, y, text) => [x - 4, y - 11, widthOf(ctx, text) + 8, 15];
// The box a ring closes in on: a teacher's bar with its value, a student's bar with its value, or a piece of text.
export function ringBox(ctx, scene, ring) {
  ctx.font = `10.5px ${MONO}`;
  if (ring.kind === 'teacher') {
    const bar = scene.fine[ring.index];
    const x = GROUP_X[bar.group] + (ring.index % 3) * BAR_STEP;
    const height = Math.max(1, Number(bar.share) * SCALE);
    return [x - 4, BASE - height - 18, BAR_W + 8, height + 21];
  }
  if (ring.kind === 'student') {
    const entry = scene.student[ring.group];
    const share = ring.row === 'added' ? entry.added : entry.shipped;
    const width = Math.max(2, Number(share) * 180);
    return [PANEL_X[ring.group] - 3, ROW_Y[ring.row] - 3, width + 8 + widthOf(ctx, two(share)) + 6, 18];
  }
  if (ring.kind === 'wrong') return textBox(ctx, 680, TICKET_Y + ring.ticket * TICKET_PITCH, 'the wrong class');
  if (ring.kind === 'shippedText') return textBox(ctx, 450, TICKET_Y + ring.ticket * TICKET_PITCH, shippedText(scene, scene.tickets[ring.ticket]));
  if (ring.kind === 'runs') return textBox(ctx, LEFT, RANDOM_Y, `${thousands(scene.random.runs)} random teacher outputs`);
  const [line, part, y] = ring.kind === 'flips' ? [randomLine(scene.random), `${scene.random.flips} of them (${scene.random.percent}%)`, RANDOM_Y] : [PRACTICE_LINE, ring.part, PRACTICE_Y];
  const box = textBox(ctx, LEFT + widthOf(ctx, line.slice(0, line.indexOf(part))), y, part);
  return box;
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
  label(ctx, 'nine probabilities from the teacher become three for the student', LEFT, 36, INK, 13);
  label(ctx, `the teacher, for the ticket: ${scene.text}`, LEFT, 58);

  // The teacher's nine probabilities, three intents for each class of the student.
  scene.fine.forEach((bar, index) => {
    if (bar.shown <= 0) return;
    const x = GROUP_X[bar.group] + (index % 3) * BAR_STEP;
    const height = Math.max(1, Number(bar.share) * SCALE * ease(bar.shown));     // the bar grows up from the base
    ctx.globalAlpha = bar.shown;
    ctx.fillStyle = TINT;
    ctx.fillRect(x, BASE - height, BAR_W, height);
    if (bar.picked > 0) {
      const out = outside(bar.picked);     // the amber outline closes in on the largest bar of its group
      ctx.globalAlpha = bar.picked;
      ctx.strokeStyle = AMBER;
      ctx.lineWidth = 2;
      ctx.strokeRect(x - 2 - out, BASE - height - 2 - out, BAR_W + 4 + 2 * out, height + 4 + 2 * out);
      ctx.lineWidth = 1;
    }
    ctx.globalAlpha = 1;
    say(bar.shown, bar.share, x + BAR_W / 2, BASE - height - 6, bar.picked > 0 ? AMBER : INK, 10.5, 'center');
    say(bar.shown, bar.name, x + BAR_W / 2, BASE + 14, DIM, 10.5, 'center');
  });
  scene.classes.forEach((name, group) => {
    const shown = Math.min(...scene.fine.filter((bar) => bar.group === group).map((bar) => bar.shown));
    if (shown <= 0) return;
    const from = GROUP_X[group];
    const to = GROUP_X[group] + 2 * BAR_STEP + BAR_W;
    ctx.globalAlpha = shown;
    ctx.strokeStyle = LINE;
    ctx.beginPath();
    ctx.moveTo(from, BASE + 22.5); ctx.lineTo(from + (to - from) * ease(shown), BASE + 22.5);     // the group's line grows
    ctx.stroke();
    ctx.globalAlpha = 1;
    say(shown, name, (from + to) / 2, BASE + 38 + away(shown), INK, 10.5, 'center');     // the class name rises into place
    const entry = scene.sums[group];
    say(entry.alpha, `${entry.parts.join(' + ')} = ${two(entry.total)}`, (from + to) / 2, BASE + 56 - away(entry.alpha), GREEN, 10.5, 'center');
  });

  // The student's three probabilities: added up, and as shipped.
  const started = scene.student.some((entry) => entry.shippedGrown > 0 || entry.addedGrown > 0);
  if (started) {
    // The labels drop in as the first bar grows: the amber one first, the green one when billing is added up.
    const headIn = scene.student[0].shippedGrown;
    say(headIn, 'the student', LEFT, 262 - away(headIn), DIM);
    if (scene.student.some((entry) => entry.addedGrown > 0)) say(scene.student[0].addedGrown, 'added up', LEFT, 283 - away(scene.student[0].addedGrown), GREEN);
    say(headIn, 'as shipped', LEFT, 303 - away(headIn), AMBER);
  }
  scene.student.forEach((entry, group) => {
    const x = PANEL_X[group];
    if (entry.shippedGrown > 0 || entry.addedGrown > 0) say(entry.shippedGrown, entry.name, x, 262 - away(entry.shippedGrown), INK);
    const bar = (grown, share, y, color) => {
      if (grown <= 0) return;
      const width = Math.max(2, Number(share) * 180 * grown);
      ctx.fillStyle = color;
      ctx.fillRect(x, y, width, 12);
      say(grown, two(share), x + width + 8, y + 10, color);
    };
    bar(entry.addedGrown, entry.added, 273, GREEN);
    bar(entry.shippedGrown, entry.shipped, 293, AMBER);
  });
  const { compare } = scene;
  say(compare.alpha, `the student is taught: ${compare.topAdded}`, LEFT, COMPARE_Y - away(compare.alpha), GREEN);
  say(compare.alpha, `as shipped it was taught: ${compare.topShipped}`, 330, COMPARE_Y - away(compare.alpha), RED);

  // All four tickets.
  scene.tickets.forEach((entry, index) => {
    const y = TICKET_Y + index * TICKET_PITCH + away(entry.alpha);     // each ticket rises into its row
    const wrong = entry.topAdded !== entry.topShipped;
    say(entry.alpha, entry.text, LEFT, y, INK);
    say(entry.alpha, `${entry.topAdded} ${two(entry.added[scene.classes.indexOf(entry.topAdded)])}`, 330, y, GREEN);
    say(entry.alpha, shippedText(scene, entry), 450, y, AMBER);
    if (wrong) say(entry.alpha, 'the wrong class', 680, y, RED);
  });
  const { random } = scene;
  say(random.alpha, randomLine(random), LEFT, RANDOM_Y + away(random.alpha), INK);
  say(scene.practice, PRACTICE_LINE, LEFT, PRACTICE_Y + away(scene.practice), AMBER);
  ctx.globalAlpha = 1;

  // The rings, drawn last so they sit over what they mark.
  const RING_COLOR = { green: GREEN, amber: AMBER, red: RED, ink: INK };
  for (const ring of scene.rings) {
    if (ring.close <= 0 || ring.gone >= 1) continue;
    const [x, y, w, h] = ringBox(ctx, scene, ring);
    const out = outside(ring.close);
    ctx.globalAlpha = 1 - ring.gone;
    ctx.strokeStyle = RING_COLOR[ring.color];
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.rect(x - out, y - out, w + 2 * out, h + 2 * out); ctx.stroke();
    ctx.lineWidth = 1;
    ctx.globalAlpha = 1;
  }
}
