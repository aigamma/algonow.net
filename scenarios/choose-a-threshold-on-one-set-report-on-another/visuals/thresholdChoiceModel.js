// The lesson's animation, without a DOM: the same right, accuracy,
// best_threshold, report_shipped, and report as solution.py (and the worth of
// the practice answer), run on the same 24 tickets
// (python/fixtures/tickets.json), recorded as a trace, laid out on a
// reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which the
// Python suite derives from the real functions, so the picture cannot drift.

import { clamp01, ease, ramp } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// right: how many tickets the threshold decides rightly.
export function right(tickets, threshold) {
  let count = 0;
  for (const [score, urgent] of tickets) if ((score >= threshold) === urgent) count += 1;
  return count;
}

// accuracy: the share of right decisions.
export function accuracy(tickets, threshold) {
  if (tickets.length === 0) throw new Error('no tickets to decide on');
  return right(tickets, threshold) / tickets.length;
}

// best_threshold: the candidate with the most right decisions; of two that are equally good, the one that was tried first.
export function bestThreshold(tickets, candidates, worthOf = right) {
  let best = null;
  for (const threshold of candidates) if (best === null || worthOf(tickets, threshold) > worthOf(tickets, best)) best = threshold;
  return best;
}

// report_shipped: chosen on all the tickets, and reported on the same tickets.
export function reportShipped(tickets, candidates) {
  const threshold = bestThreshold(tickets, candidates);
  return [threshold, accuracy(tickets, threshold)];
}

// report: chosen on one part; its accuracy there, and on the part that the choice never saw.
export function report(chooseOn, reportOn, candidates) {
  const threshold = bestThreshold(chooseOn, candidates);
  return [threshold, accuracy(chooseOn, threshold), accuracy(reportOn, threshold)];
}

// worth, from the practice answer: minus the cost of the wrong decisions.
export const worth = (miss, alarm) => (tickets, threshold) => {
  let cost = 0;
  for (const [score, urgent] of tickets) {
    const flagged = score >= threshold;
    if (urgent && !flagged) cost += miss;
    if (flagged && !urgent) cost += alarm;
  }
  return 0 - cost;        // not -cost, which is a negative zero when nothing is wrong
};

const percent = (share) => Math.round(share * 1000) / 10;

export function buildTrace(data) {
  const { candidates, split, tickets, practice } = data;
  const first = tickets.slice(0, split);
  const other = tickets.slice(split);
  const [shippedThreshold, shippedAccuracy] = reportShipped(tickets, candidates);
  const [threshold, seen, unseen] = report(first, other, candidates);
  const wrong = (value) => tickets.map(([score, urgent], place) => ((score >= value) !== urgent ? place : -1)).filter((place) => place >= 0);
  const cost = worth(practice.miss, practice.alarm);
  const chosen = bestThreshold(first, candidates, cost);
  return {
    candidates,
    split,
    tickets: tickets.map(([score, urgent], place) => ({ score, urgent, part: place < split ? 'first' : 'other' })),
    right: { all: candidates.map((value) => right(tickets, value)), first: candidates.map((value) => right(first, value)), other: candidates.map((value) => right(other, value)) },
    shipped: { threshold: shippedThreshold, right: right(tickets, shippedThreshold), percent: percent(shippedAccuracy), wrong: wrong(shippedThreshold) },
    rule: { threshold, seen: right(first, threshold), unseen: right(other, threshold), seenPercent: percent(seen), unseenPercent: percent(unseen), wrong: wrong(threshold) },
    practice: { miss: practice.miss, alarm: practice.alarm, threshold: chosen, cost: -cost(other, chosen), costBefore: -cost(other, threshold) },
  };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The tickets, the nine tries,
// what shipped, the choice on the first part, the report on the other, the
// totals, and the practice variation.
const DURATION = { intro: 4.2, tries: 4.4, shipped: 4.4, choose: 4.4, report: 4.6, totals: 4.4, practice: 4.4 };

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { shipped, rule, practice } = trace;
  const total = trace.tickets.length;
  const urgent = trace.tickets.filter((ticket) => ticket.urgent).length;
  const rest = total - trace.split;
  push('intro', `${total} labeled tickets by their score: ${urgent} urgent, and ${total - urgent} not. The first ${trace.split} are for choosing a threshold, and the other ${rest} for the report.`);
  push('tries', `${trace.candidates.length} thresholds are tried. For each one the right decisions are counted: on all ${total} tickets, on the first ${trace.split}, and on the other ${rest}.`);
  push('shipped', `As shipped, the threshold with the most right decisions on all ${total} is kept, ${shipped.threshold}, and its accuracy on those same tickets is reported: ${shipped.percent} percent.`);
  push('choose', `With the rule, the threshold is chosen on the first ${trace.split} only: ${rule.threshold}, with ${rule.seen} of ${trace.split} right. That is ${rule.seenPercent} percent, on the tickets it was chosen on.`);
  push('report', `The same threshold on the other ${rest}, which the choice never saw: ${rule.unseen} of ${rest} right, ${rule.unseenPercent} percent. That is the number to report.`);
  push('totals', `A threshold looks better on the tickets it was chosen on: ${rule.seenPercent} percent there, and ${rule.unseenPercent} percent on the others. What shipped reported a number of the first kind.`);
  push('practice', `Practice variation: a missed urgent ticket costs ${practice.miss} times a false alarm. Then ${practice.threshold} is chosen, and on the other ${rest} it costs ${practice.cost}, where ${rule.threshold} costs ${practice.costBefore}.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

export const DROP = 8, CLOSE_IN = 6;   // px a part drops (or rises) into place, at full strength; px a ring closes in from
const LAND = 0.35, RING_CLOSE = 0.3, RING_FADE = 0.4;

// The drawable state at `elapsed` seconds: how many tickets are shown, how
// many thresholds have been tried, how far each line has been drawn, and the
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
  const { candidates, shipped, rule } = trace;
  const count = trace.tickets.length;
  const tried = state('tries', 0.5, 2.6) * candidates.length;
  // The cursor of the tries: it steps from each threshold to the next as that one is tried, and fades once all are.
  let cursor = null;
  if (beat.kind === 'tries' && tried > 0) {
    const index = Math.min(Math.floor(tried), candidates.length - 1);
    const glide = index === 0 ? 1 : ease(clamp01((tried - index) / 0.5));
    const x = index === 0 ? xOf(candidates[0]) : xOf(candidates[index - 1]) + (xOf(candidates[index]) - xOf(candidates[index - 1])) * glide;
    const gone = ramp(local, 3.2, 0.4);
    if (gone < 1) cursor = { x, alpha: 1 - gone };
  }
  // A ring closes on a box `at` seconds into the step and fades from `goneAt`: on a count, a row's name, or a score.
  const rings = [];
  const ringOn = (box, color, at, goneAt) => {
    const close = ramp(local, at, RING_CLOSE);
    const gone = ramp(local, goneAt, RING_FADE);
    if (close > 0 && gone < 1) rings.push({ box, color, close, gone });
  };
  const shippedAt = candidates.indexOf(shipped.threshold);
  const ruleAt = candidates.indexOf(rule.threshold);
  if (beat.kind === 'shipped') ringOn(countBox('all', shippedAt, trace.right.all[shippedAt], candidates), RED, 1.4, 2.2);
  if (beat.kind === 'choose') {
    ringOn(partBox(trace.split), GREEN, 1.4, 2.2);
    ringOn(countBox('first', ruleAt, trace.right.first[ruleAt], candidates), GREEN, 2.0, 2.8);
  }
  if (beat.kind === 'report') ringOn(countBox('other', ruleAt, trace.right.other[ruleAt], candidates), GREEN, 2.1, 2.9);
  if (beat.kind === 'totals') {
    ringOn(countBox('first', ruleAt, trace.right.first[ruleAt], candidates), GREEN, 0.5, 1.3);
    ringOn(countBox('other', ruleAt, trace.right.other[ruleAt], candidates), GREEN, 1.3, 2.1);
    ringOn(countBox('all', shippedAt, trace.right.all[shippedAt], candidates), RED, 2.1, 2.9);
  }
  if (beat.kind === 'practice') ringOn(scoreBox(trace.practice.threshold), AMBER, 1.3, 2.3);
  const into = (kind, at, duration) => (beatIndex > indexOf(kind) ? 1 : (beatIndex === indexOf(kind) ? ramp(local, at, duration) : 0));
  const motion = { rings, cursor,
    dots: trace.tickets.map((ticket, place) => into('intro', 0.4 + 1.8 * place / count, LAND)),
    counts: candidates.map((value, index) => into('tries', 0.5 + 2.6 * index / candidates.length, LAND)),
    shippedLine: into('shipped', 0.5, 0.8), chooseLine: into('choose', 0.5, 0.8), reportLine: into('report', 0.5, 0.8), wrong: into('report', 1.5, 0.5),
    texts: { shippedText: into('shipped', 2.2, 0.5), ruleText: into('report', 2.6, 0.5), practiceText: into('practice', 0.6, 0.5) } };
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, candidates: trace.candidates, split: trace.split, tickets: trace.tickets, right: trace.right, motion,
    shipped: trace.shipped, rule: trace.rule, practice: trace.practice,
    shown: state('intro', 0.4, 1.8) * trace.tickets.length,
    tried: state('tries', 0.5, 2.6) * trace.candidates.length,
    shippedLine: state('shipped', 0.5, 0.8),
    shippedText: state('shipped', 2.2, 0.5),
    chooseLine: state('choose', 0.5, 0.8),
    reportLine: state('report', 0.5, 0.8),
    rings: state('report', 1.5, 0.5),
    ruleText: state('report', 2.6, 0.5),
    practiceText: state('practice', 0.6, 0.5),
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', AXIS = '#3a4560';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c', TEAL = '#5fd4d0';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
export const COLOR = { ink: INK, dim: DIM, green: GREEN, red: RED, amber: AMBER };
const away = (value) => DROP * (1 - ease(value));
// How far each part has come into its place: a scene without motion is at rest, which is how every step ends.
const REST = { rings: [], cursor: null, dots: [], counts: [], shippedLine: 1, chooseLine: 1, reportLine: 1, wrong: 1, texts: {} };
const got = (list, key) => (list[key] === undefined ? 1 : list[key]);
// How far down a line is drawn: all the way at rest.
const reach = (fromY, toY, value) => (value === 1 ? toY : fromY + (toY - fromY) * ease(value));
export const X_LABEL = 28, X0 = 170, X1 = 850, ROWS = { first: 104, other: 176 }, TABLE = { all: 252, first: 272, other: 292 };
export const xOf = (score) => X0 + (X1 - X0) * score;
// The boxes the rings close on, at 6.3 px a character: a count in the table under its threshold, the name of the first
// part, and a threshold on the line of scores.
const textWidth = (text) => Math.ceil(String(text).length * 6.3);
export const countBox = (name, index, value, candidates) => [xOf(candidates[index]) - textWidth(value) / 2 - 4, TABLE[name] - 11, textWidth(value) + 8, 15];
export const partBox = (split) => [X_LABEL - 4, ROWS.first - 13, Math.max(textWidth(`the first ${split}:`), textWidth('to choose on')) + 8, 29];
export const scoreBox = (value) => [xOf(value) - textWidth(value) / 2 - 4, ROWS.other + 23, textWidth(value) + 8, 15];

function label(ctx, text, x, y, color = DIM, size = 10.5, align = 'left') {
  ctx.font = `${size}px ${MONO}`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function dot(ctx, x, y, urgent) {
  ctx.beginPath();
  ctx.arc(x, y, 6, 0, Math.PI * 2);
  if (urgent) { ctx.fillStyle = TEAL; ctx.fill(); } else { ctx.strokeStyle = DIM; ctx.lineWidth = 1.5; ctx.stroke(); ctx.lineWidth = 1; }
}

function line(ctx, x, fromY, toY, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, fromY);
  ctx.lineTo(x, toY);
  ctx.stroke();
  ctx.lineWidth = 1;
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
  const { shipped, rule, practice, candidates, split } = scene;
  const m = scene.motion || REST;
  const rest = scene.tickets.length - split;
  label(ctx, '24 tickets by their score, and the threshold that each way chooses', X_LABEL, 30, INK, 13);

  // The two parts, each on its own line of scores.
  for (const [part, words] of [['first', [`the first ${split}:`, 'to choose on']], ['other', [`the other ${rest}:`, 'to report on']]]) {
    const y = ROWS[part];
    label(ctx, words[0], X_LABEL, y - 2, INK);
    label(ctx, words[1], X_LABEL, y + 12, DIM);
    ctx.fillStyle = AXIS;
    ctx.fillRect(X0, y + 14, X1 - X0, 1);
    for (const value of candidates) ctx.fillRect(xOf(value), y + 11, 1, 7);
  }
  candidates.forEach((value) => label(ctx, String(value), xOf(value), ROWS.other + 34, DIM, 10.5, 'center'));
  label(ctx, 'score', X_LABEL, ROWS.other + 34, DIM);

  // The cursor of the tries, under the tickets: a thin dim line at the threshold that is being tried.
  if (m.cursor) {
    ctx.globalAlpha = m.cursor.alpha;
    ctx.strokeStyle = DIM;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(m.cursor.x, ROWS.first - 22);
    ctx.lineTo(m.cursor.x, ROWS.other + 20);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // Each ticket drops onto the line of its part as it comes.
  scene.tickets.forEach((ticket, place) => {
    const appear = clamp01(scene.shown - place);
    if (appear <= 0) return;
    ctx.globalAlpha = appear;
    dot(ctx, xOf(ticket.score), ROWS[ticket.part] - away(got(m.dots, place)), ticket.urgent);
    ctx.globalAlpha = 1;
  });

  // The right decisions of every threshold that has been tried.
  const rowsOfTable = [['all', `right of all ${scene.tickets.length}`], ['first', `of the first ${split}`], ['other', `of the other ${rest}`]];
  if (scene.tried > 0) for (const [name, words] of rowsOfTable) label(ctx, words, X_LABEL, TABLE[name], DIM);
  candidates.forEach((value, index) => {
    const tried = clamp01(scene.tried - index);
    if (tried <= 0) return;
    for (const [name] of rowsOfTable) {
      let color = DIM;
      if (name === 'all' && value === shipped.threshold && scene.shippedLine > 0) color = RED;
      if (name === 'first' && value === rule.threshold && scene.chooseLine > 0) color = GREEN;
      if (name === 'other' && value === rule.threshold && scene.reportLine > 0) color = GREEN;
      say(tried, String(scene.right[name][index]), xOf(value), TABLE[name] - away(got(m.counts, index)), color, 10.5, 'center');
    }
  });

  // The threshold that shipped runs through both parts; the threshold of the rule through the first, and then on into the other.
  // Each line is drawn down from its top as it comes in.
  if (scene.shippedLine > 0) {
    ctx.globalAlpha = scene.shippedLine;
    line(ctx, xOf(shipped.threshold), ROWS.first - 22, reach(ROWS.first - 22, ROWS.other + 20, m.shippedLine), RED);
    ctx.globalAlpha = 1;
  }
  if (scene.chooseLine > 0) {
    ctx.globalAlpha = scene.chooseLine;
    line(ctx, xOf(rule.threshold), ROWS.first - 22, reach(ROWS.first - 22, ROWS.first + 20, m.chooseLine), GREEN);
    ctx.globalAlpha = 1;
  }
  if (scene.reportLine > 0) {
    ctx.globalAlpha = scene.reportLine;
    line(ctx, xOf(rule.threshold), ROWS.first + 20, reach(ROWS.first + 20, ROWS.other + 20, m.reportLine), GREEN);
    ctx.globalAlpha = 1;
  }
  // The tickets of the report part that the chosen threshold decides wrongly: a ring closes on each.
  if (scene.rings > 0) {
    ctx.globalAlpha = scene.rings;
    for (const place of rule.wrong) {
      const ticket = scene.tickets[place];
      if (ticket.part !== 'other') continue;
      ctx.strokeStyle = RED;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(xOf(ticket.score), ROWS.other, 11 + CLOSE_IN * (1 - ease(m.wrong)), 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 1;
    }
    ctx.globalAlpha = 1;
  }

  // The three results, each rising into place.
  say(scene.shippedText, `as shipped, chosen and reported on all ${scene.tickets.length}: threshold ${shipped.threshold}, ${shipped.right} of ${scene.tickets.length} right, ${shipped.percent} percent`, X_LABEL, 334 + away(got(m.texts, 'shippedText')), RED);
  say(scene.ruleText, `with the rule, chosen on the first ${split}: threshold ${rule.threshold}, ${rule.seen} of ${split} there; reported on the other ${rest}: ${rule.unseen} of ${rest}, ${rule.unseenPercent} percent`, X_LABEL, 352 + away(got(m.texts, 'ruleText')), GREEN);
  say(scene.practiceText, `practice: with a miss at ${practice.miss} times a false alarm, ${practice.threshold} is chosen, and costs ${practice.cost} on the other ${rest}, where ${rule.threshold} costs ${practice.costBefore}`, X_LABEL, 370 + away(got(m.texts, 'practiceText')), AMBER);

  // The key.
  let x = X_LABEL;
  dot(ctx, x + 6, 456, true);
  label(ctx, 'urgent', x + 20, 460);
  x += 110;
  dot(ctx, x + 6, 456, false);
  label(ctx, 'not urgent', x + 20, 460);
  x += 140;
  ctx.strokeStyle = RED; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(x + 8, 456, 9, 0, Math.PI * 2); ctx.stroke(); ctx.lineWidth = 1;
  label(ctx, 'decided wrongly by the threshold that was chosen on the other part', x + 26, 460);
  ctx.globalAlpha = 1;

  // The rings of the motion, last: each closes in on its box from CLOSE_IN px out, then fades.
  ctx.lineWidth = 1.5;
  for (const item of m.rings) {
    const out = CLOSE_IN * (1 - ease(item.close));
    const [rx, ry, rw, rh] = item.box;
    ctx.globalAlpha = 1 - item.gone;
    ctx.strokeStyle = item.color;
    ctx.beginPath();
    ctx.rect(rx - out, ry - out, rw + 2 * out, rh + 2 * out);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.lineWidth = 1;
}
