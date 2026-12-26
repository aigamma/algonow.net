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

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { classes, intents, tickets, random } = trace;
  const ticket = tickets[0];
  const inClass = (name) => intents.map((intent, index) => ({ ...intent, share: ticket.fine[index] })).filter((intent) => intent.class === name);
  const largest = classes.map((name) => inClass(name).map((intent) => intent.share).sort().at(-1));
  const at = (shares, name) => two(shares[classes.indexOf(name)]);
  const same = tickets.find((entry) => entry.topAdded === entry.topShipped && two(entry.added[classes.indexOf(entry.topAdded)]) !== two(entry.shipped[classes.indexOf(entry.topAdded)])
    && Math.abs(Number(entry.added[classes.indexOf(entry.topAdded)]) - Number(entry.shipped[classes.indexOf(entry.topAdded)])) > 0.05);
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

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ramp = (t, from, duration) => clamp01((t - from) / duration);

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
  const added = classes.map((name, group) => (group === 0 ? state('first', 0.6, 1.4) : state('rest', 0.5 + (group - 1) * 1.4, 1.0)));
  const student = classes.map((name, group) => ({ name, added: ticket.added[group], shipped: ticket.shipped[group], addedGrown: added[group], shippedGrown: state('shipped', 2.4 + group * 0.4, 0.6) }));
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, text: ticket.text, fine, student,
    sums: classes.map((name, group) => ({ name, parts: fine.filter((bar) => bar.group === group).map((bar) => bar.share), total: ticket.added[group], alpha: added[group] })),
    compare: { alpha: state('compare', 0.5, 0.5), topAdded: ticket.topAdded, topShipped: ticket.topShipped },
    tickets: trace.tickets.map((entry, index) => ({ ...entry, alpha: state('tickets', 0.4 + index * 0.6, 0.4) })),
    random: { alpha: state('random', 0.5, 0.5), ...trace.random },
    practice: finished ? 1 : state('practice', 0.6, 0.5), classes, finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', LINE = '#232c40', BG = '#0d1119';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c', TINT = '#8696b8';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
const LEFT = 28, GROUP_X = [70, 345, 620], BAR_STEP = 78, BAR_W = 52, BASE = 178, SCALE = 300, PANEL_X = [150, 400, 650];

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
    const height = Math.max(1, Number(bar.share) * SCALE);
    ctx.globalAlpha = bar.shown;
    ctx.fillStyle = TINT;
    ctx.fillRect(x, BASE - height, BAR_W, height);
    if (bar.picked > 0) {
      ctx.globalAlpha = bar.picked;
      ctx.strokeStyle = AMBER;
      ctx.lineWidth = 2;
      ctx.strokeRect(x - 2, BASE - height - 2, BAR_W + 4, height + 4);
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
    ctx.moveTo(from, BASE + 22.5); ctx.lineTo(to, BASE + 22.5);
    ctx.stroke();
    ctx.globalAlpha = 1;
    say(shown, name, (from + to) / 2, BASE + 38, INK, 10.5, 'center');
    const entry = scene.sums[group];
    say(entry.alpha, `${entry.parts.join(' + ')} = ${two(entry.total)}`, (from + to) / 2, BASE + 56, GREEN, 10.5, 'center');
  });

  // The student's three probabilities: added up, and as shipped.
  const started = scene.student.some((entry) => entry.shippedGrown > 0 || entry.addedGrown > 0);
  if (started) {
    label(ctx, 'the student', LEFT, 262);
    if (scene.student.some((entry) => entry.addedGrown > 0)) label(ctx, 'added up', LEFT, 283, GREEN);
    label(ctx, 'as shipped', LEFT, 303, AMBER);
  }
  scene.student.forEach((entry, group) => {
    const x = PANEL_X[group];
    if (entry.shippedGrown > 0 || entry.addedGrown > 0) label(ctx, entry.name, x, 262, INK);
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
  say(compare.alpha, `the student is taught: ${compare.topAdded}`, LEFT, 328, GREEN);
  say(compare.alpha, `as shipped it was taught: ${compare.topShipped}`, 330, 328, RED);

  // All four tickets.
  scene.tickets.forEach((entry, index) => {
    const y = 356 + index * 16;
    const wrong = entry.topAdded !== entry.topShipped;
    say(entry.alpha, entry.text, LEFT, y, INK);
    say(entry.alpha, `${entry.topAdded} ${two(entry.added[scene.classes.indexOf(entry.topAdded)])}`, 330, y, GREEN);
    say(entry.alpha, `as shipped: ${entry.topShipped} ${two(entry.shipped[scene.classes.indexOf(entry.topShipped)])}`, 450, y, AMBER);
    if (wrong) say(entry.alpha, 'the wrong class', 680, y, RED);
  });
  const { random } = scene;
  say(random.alpha, `${thousands(random.runs)} random teacher outputs: what shipped changes the top class for ${random.flips} of them (${random.percent}%)`, LEFT, 436, INK);
  say(scene.practice, 'practice: for a teacher that gives logits, add up their exponentials and take the logarithm of each sum', LEFT, 458, AMBER);
  ctx.globalAlpha = 1;
}
