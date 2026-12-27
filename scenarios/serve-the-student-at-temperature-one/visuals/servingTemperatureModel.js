// The lesson's animation, without a DOM: the same softmax, as_shipped,
// by_the_rule, and answer as solution.py (and the softmax of the practice
// answer, which takes its temperature by name only), run on the same scores
// (python/fixtures/scores.json), recorded as a trace, laid out on a
// reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which the
// Python suite derives from the real functions, so the picture cannot drift.

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// softmax: scores to shares that add up to one. A temperature above one flattens the shares.
export function softmax(scores, temperature = 1) {
  const top = Math.max(...scores);
  const weights = scores.map((score) => Math.exp((score - top) / temperature));
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  return weights.map((weight) => weight / total);
}

// as_shipped: the softmax of the training code, at its temperature.
export const asShipped = (scores, trainedAt) => softmax(scores, trainedAt);
// by_the_rule: at serving a plain softmax.
export const byTheRule = (scores) => softmax(scores);

// answer: the label of the student, how sure it is, and whether it answers alone.
export function answer(shares, least, labels) {
  const best = shares.indexOf(Math.max(...shares));
  return { label: labels[best], sure: shares[best], alone: shares[best] >= least };
}

// The softmax of the practice answer: the temperature can only be handed over by its name. Here a name is a key
// of the second argument; a bare number in its place is refused.
export function softmaxByName(scores, named = {}) {
  if (typeof named !== 'object' || named === null) throw new TypeError('the temperature has to be handed over by its name');
  if (Object.keys(named).some((key) => key !== 'temperature')) throw new TypeError('softmax knows no such name');
  return softmax(scores, named.temperature ?? 1);
}
// The training code of the practice answer names the temperature.
export const softened = (scores, trainedAt) => softmaxByName(scores, { temperature: trainedAt });

const six = (value) => Math.round(value * 1e6) / 1e6;

export function buildTrace(data) {
  const { trainedAt, least, labels } = data;
  const way = (shares) => { const said = answer(shares, least, labels); return { shares: shares.map(six), label: said.label, sure: six(said.sure), alone: said.alone }; };
  const tickets = Object.entries(data.scores).map(([name, scores]) => ({ name, scores, shipped: way(asShipped(scores, trainedAt)), rule: way(byTheRule(scores)) }));
  const scores = data.practice.scores;
  return { trainedAt, least, labels, tickets,
    aloneShipped: tickets.filter((ticket) => ticket.shipped.alone).length, aloneRule: tickets.filter((ticket) => ticket.rule.alone).length,
    same: tickets.filter((ticket) => ticket.shipped.label === ticket.rule.label).length, highest: Math.max(...tickets.map((ticket) => ticket.shipped.sure)),
    practice: { scores, byName: softmaxByName(scores, { temperature: trainedAt }).map(six), plain: softmaxByName(scores).map(six), trained: softened(scores, trainedAt).map(six) } };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The shares of one ticket, the
// same shares flattened by the temperature of training, six tickets as
// shipped, the labels that stay the same, the six tickets with the rule, the
// lead that a label needs, and the practice variation.
const DURATION = { start: 4.2, soft: 4.4, shipped: 4.6, same: 4.2, rule: 4.6, lead: 4.2, practice: 4.4 };
export const two = (value) => value.toFixed(2);
export const one = (value) => value.toFixed(1);
// A temperature in words: 4, or 2.5.
export const whole = (value) => String(value);
// The lead over every other label that gives a label a share of at least `least`, at a temperature.
export const leadFor = (least, labels, temperature) => temperature * Math.log((labels - 1) * least / (1 - least));
// The lead of the largest score of a ticket over the next one.
export function leadOf(scores) {
  const sorted = [...scores].sort((first, second) => second - first);
  return sorted[0] - sorted[1];
}
export const several = (count, single, many) => (count === 1 ? `1 ${single}` : `${count} ${many}`);

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { tickets, trainedAt, least, labels } = trace;
  const first = tickets[0];
  const count = tickets.length;
  const largest = Math.max(...tickets.map((ticket) => leadOf(ticket.scores)));
  push('start', `A student gives every label a score. A softmax turns the scores into shares that add up to one: for ticket ${first.name} that is ${two(first.rule.sure)} for ${first.rule.label}. The largest share is how sure the student is.`);
  push('soft', `During distillation the scores are divided by a temperature of ${whole(trainedAt)} first. That flattens the shares, to ${two(first.shipped.sure)} for ${first.shipped.label} here, so that the student also learns which wrong labels the teacher found nearly right.`);
  push('shipped', `As shipped, the serving code used the same function, temperature and all. The highest confidence of the ${count} tickets is ${two(trace.highest)}. ${trace.aloneShipped === 0 ? `No ticket reaches the threshold of ${two(least)}, so the student asks the large model every time.` : `Only ${trace.aloneShipped} of ${count} reach the threshold of ${two(least)}.`}`);
  push('same', `The label is the same for ${trace.same} of ${count}, because the largest score stays the largest at any temperature. So accuracy does not show the mistake. Only how sure the student is has changed.`);
  push('rule', `With the rule the student is served with a plain softmax. Now ${trace.aloneRule} of ${count} tickets are at least ${two(least)} sure and are answered alone, and ${several(count - trace.aloneRule, 'ticket still goes', 'tickets still go')} to the large model.`);
  // What the step about the lead explains: why none passed as shipped, why fewer did, or only how far a label has to lead.
  const why = trace.aloneShipped === 0 ? 'Why no ticket could pass' : (trace.aloneShipped < trace.aloneRule ? 'Why fewer tickets pass as shipped' : 'How far a label has to lead');
  push('lead', `${why}: for a share of ${two(least)}, a label has to lead the ${labels.length - 1 === 1 ? 'other' : `${labels.length - 1} others`} by ${one(leadFor(least, labels.length, 1))} at a temperature of 1, and by ${one(leadFor(least, labels.length, trainedAt))} at ${whole(trainedAt)}. The largest lead among these tickets is ${one(largest)}.`);
  push('practice', `Practice variation: the temperature can only be handed over by its name. A call that passes ${one(trainedAt)} without the name is refused, so a temperature cannot get into the serving code by accident.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ramp = (t, from, duration) => clamp01((t - from) / duration);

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
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace,
    // The left picture: the plain shares of the first ticket, and then the flattened ones.
    plain: state('start', 0.5, 1.2),
    soft: state('soft', 0.5, 1.2),
    // The right picture: its frame with the threshold, the bars as shipped, and their result line.
    tickets: state('shipped', 0.2, 0.4),
    shippedBars: state('shipped', 0.7, 1.6),
    shippedLine: state('shipped', 3.2, 0.5),
    // The note that the labels are the same.
    sameNote: state('same', 0.5, 0.5),
    // The bars with the rule, and their result line.
    ruleBars: state('rule', 0.5, 1.6),
    ruleLine: state('rule', 3.2, 0.5),
    // The note about the lead that a label needs.
    leadNote: state('lead', 0.5, 0.5),
    // The practice variation.
    practiceNote: state('practice', 0.5, 0.5),
    practiceLine: state('practice', 1.6, 0.5),
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', TRACK = '#33405c';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
// On the left the shares of one ticket, label by label; on the right how sure the student is of every ticket.
export const X_NOTE = 28, HEAD = 72, X_ONE = 28, ONE_BAR = 124, ONE_WIDE = 170, ONE_TOP = 106, ONE_GAP = 44, BAR_HIGH = 8;
export const X_ALL = 370, ALL_LABEL = 398, ALL_BAR = 462, ALL_WIDE = 300, ALL_TOP = 104, ALL_GAP = 25, X_SURE = 770, X_SAID = 808, AXIS_Y = 260;
export const NOTE_SAME = 290, NOTE_LEAD = 308, NOTE_PRACTICE = 330;
export const oneY = (place) => ONE_TOP + place * ONE_GAP;
export const allY = (place) => ALL_TOP + place * ALL_GAP;

function label_(ctx, text, x, y, color = DIM, size = 10.5, align = 'left') {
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
  const say = (alpha, text, x, y, color, size = 10.5, align = 'left') => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    label_(ctx, text, x, y, color, size, align);
    ctx.globalAlpha = 1;
  };
  const { trace } = scene;
  const { tickets, trainedAt, least, labels, practice } = trace;
  const first = tickets[0];
  const count = tickets.length;
  label_(ctx, 'a distilled student: the temperature is for training, not for serving', X_NOTE, 30, INK, 13);
  label_(ctx, 'a bar is a share of the softmax; the largest share of a ticket is how sure the student is of its label', X_NOTE, 50, DIM);

  // The left picture: one ticket, label by label. For each label its score, its share at a temperature of one, and
  // under it its share at the temperature of training.
  if (scene.plain > 0) {
    say(Math.min(1, scene.plain * 3), `ticket ${first.name}: a score for each label`, X_ONE, HEAD, DIM);
    labels.forEach((name, place) => {
      const y = oneY(place);
      say(Math.min(1, scene.plain * 3), name, X_ONE, y + 4, INK);
      say(Math.min(1, scene.plain * 3), one(first.scores[place]), ONE_BAR - 8, y + 4, DIM, 10.5, 'right');
      ctx.fillStyle = TRACK;
      ctx.fillRect(ONE_BAR, y - BAR_HIGH - 1, ONE_WIDE, 2 * BAR_HIGH + 2);
      ctx.fillStyle = GREEN;
      ctx.fillRect(ONE_BAR, y - BAR_HIGH - 1, first.rule.shares[place] * ONE_WIDE * scene.plain, BAR_HIGH);
      say(scene.plain >= 1 ? 1 : 0, two(first.rule.shares[place]), ONE_BAR + ONE_WIDE + 8, y - 1, GREEN);
      if (scene.soft > 0) {
        ctx.fillStyle = RED;
        ctx.fillRect(ONE_BAR, y + 1, first.shipped.shares[place] * ONE_WIDE * scene.soft, BAR_HIGH);
        say(scene.soft >= 1 ? 1 : 0, two(first.shipped.shares[place]), ONE_BAR + ONE_WIDE + 8, y + 10, RED);
      }
    });
    say(scene.plain >= 1 ? 1 : 0, 'at a temperature of 1', ONE_BAR, oneY(labels.length - 1) + 34, GREEN);
    say(scene.soft >= 1 ? 1 : 0, `at ${whole(trainedAt)}: the scores are divided by ${whole(trainedAt)} first`, ONE_BAR, oneY(labels.length - 1) + 50, RED);
  }

  // The right picture: every ticket with its label, and how sure the student is of it as shipped and with the rule,
  // against the threshold.
  if (scene.tickets > 0) {
    ctx.globalAlpha = scene.tickets;
    label_(ctx, `${count} tickets: how sure the student is of its label`, X_ALL, HEAD, DIM);
    tickets.forEach((ticket, place) => {
      const y = allY(place);
      label_(ctx, ticket.name, X_ALL, y + 4, DIM);
      label_(ctx, ticket.rule.label, ALL_LABEL, y + 4, INK);
      ctx.fillStyle = TRACK;
      ctx.fillRect(ALL_BAR, y - BAR_HIGH, ALL_WIDE, 2 * BAR_HIGH);
    });
    const lineX = ALL_BAR + least * ALL_WIDE;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(lineX, allY(0) - BAR_HIGH - 6);
    ctx.lineTo(lineX, allY(count - 1) + BAR_HIGH + 6);
    ctx.stroke();
    label_(ctx, `threshold ${two(least)}`, lineX, allY(0) - BAR_HIGH - 10, INK, 10.5, 'center');
    label_(ctx, '0', ALL_BAR, AXIS_Y, DIM, 10.5, 'center');
    label_(ctx, '1', ALL_BAR + ALL_WIDE, AXIS_Y, DIM, 10.5, 'center');
    ctx.globalAlpha = 1;
    tickets.forEach((ticket, place) => {
      const y = allY(place);
      if (scene.shippedBars > 0) {
        ctx.fillStyle = RED;
        ctx.fillRect(ALL_BAR, y - BAR_HIGH, ticket.shipped.sure * ALL_WIDE * scene.shippedBars, BAR_HIGH - 1);
        say(scene.shippedBars >= 1 ? 1 : 0, two(ticket.shipped.sure), X_SURE, y - 1, RED);
      }
      if (scene.ruleBars > 0) {
        ctx.fillStyle = GREEN;
        ctx.fillRect(ALL_BAR, y + 1, ticket.rule.sure * ALL_WIDE * scene.ruleBars, BAR_HIGH - 1);
        say(scene.ruleBars >= 1 ? 1 : 0, two(ticket.rule.sure), X_SURE, y + 9, GREEN);
        say(scene.ruleBars >= 1 ? 1 : 0, ticket.rule.alone ? 'alone' : 'asks', X_SAID, y + 9, ticket.rule.alone ? GREEN : DIM);
      }
      if (scene.shippedBars >= 1) label_(ctx, ticket.shipped.alone ? 'alone' : 'asks', X_SAID, y - 1, ticket.shipped.alone ? RED : DIM);
    });
  }

  const largest = Math.max(...tickets.map((ticket) => leadOf(ticket.scores)));
  say(scene.sameNote, `the label is the same for ${trace.same} of ${count}: the largest score stays the largest at any temperature`, X_NOTE, NOTE_SAME, INK);
  say(scene.leadNote, `for a share of ${two(least)} a label has to lead by ${one(leadFor(least, labels.length, 1))} at a temperature of 1, and by ${one(leadFor(least, labels.length, trainedAt))} at ${whole(trainedAt)}; the largest lead here is ${one(largest)}`, X_NOTE, NOTE_LEAD, INK);
  say(scene.practiceNote, `softmax(scores, ${one(trainedAt)}) is refused: the temperature has to be handed over by its name`, X_NOTE, NOTE_PRACTICE, AMBER);

  say(scene.shippedLine, `as shipped: ${trace.aloneShipped} of ${count} tickets are answered alone; the highest confidence is ${two(trace.highest)}, and the threshold is ${two(least)}`, X_NOTE, 386, RED);
  say(scene.ruleLine, `with the rule: ${trace.aloneRule} of ${count} tickets are answered alone, and the label is the same for ${trace.same} of ${count}`, X_NOTE, 404, GREEN);
  say(scene.practiceLine, `practice: by its name, at ${one(trainedAt)}, the shares are ${practice.byName.map(two).join(' and ')}; with no temperature, ${practice.plain.map(two).join(' and ')}`, X_NOTE, 422, AMBER);

  // The key.
  ctx.fillStyle = GREEN;
  ctx.fillRect(28, 443, 18, 8);
  label_(ctx, 'served at a temperature of 1', 54, 451);
  ctx.fillStyle = RED;
  ctx.fillRect(264, 443, 18, 8);
  label_(ctx, `served at ${whole(trainedAt)}, as shipped`, 290, 451);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(470, 441);
  ctx.lineTo(470, 453);
  ctx.stroke();
  label_(ctx, 'the threshold', 480, 451);
  ctx.fillStyle = AMBER;
  ctx.fillRect(600, 443, 18, 8);
  label_(ctx, 'practice: by its name only', 626, 451);
}
