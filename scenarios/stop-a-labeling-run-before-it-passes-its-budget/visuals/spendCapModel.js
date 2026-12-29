// The lesson's animation, without a DOM: the same teacher, cost, dollars,
// as_shipped, and by_the_rule as solution.py (and both versions of run of
// the practice variation), run on the same eight tickets
// (python/fixtures/tickets.json), recorded as a trace, laid out on a
// reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which the
// Python suite derives from the real functions, so the picture cannot drift.
// Money is a whole number of millionths of a dollar, as in the file.
import { clamp01, ramp, ease, got, away, ringsFor, drawRings } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// teacher: a stand-in for the call to the teacher. A label, and the tokens that the provider counted.
export const teacher = ([name, tokensIn, tokensOut]) => [`label of ${name}`, tokensIn, tokensOut];
// cost: what a call costs, in millionths of a dollar.
export const cost = (prices, tokensIn, tokensOut) => tokensIn * prices[0] + tokensOut * prices[1];
// dollars: millionths of a dollar as text, with whole numbers only.
export const dollars = (amount) => `$${Math.floor(amount / 1000000)}.${String(amount % 1000000).padStart(6, '0')}`;
// as_shipped: one estimate before the run, from the input alone, and no look at the money after that.
export function asShipped(data) {
  const { tickets, budget, prices } = data;
  const estimate = tickets.reduce((sum, ticket) => sum + ticket[1] * prices[0], 0);
  if (estimate > budget) return { estimate, labeled: 0, spent: 0 };
  let spent = 0;
  for (const ticket of tickets) { const [, tokensIn, tokensOut] = teacher(ticket); spent += cost(prices, tokensIn, tokensOut); }
  return { estimate, labeled: tickets.length, spent };
}
// by_the_rule: the worst case of a call is set aside before the call, and the run stops before the call that could
// pass the budget. Every call that is made is a step: what was spent before it, what was set aside, and what was
// spent after it.
export function byTheRule(data) {
  const { tickets, budget, prices, limit } = data;
  const steps = [];
  let spent = 0;
  for (const ticket of tickets) {
    const worst = cost(prices, ticket[1], limit);
    if (spent + worst > budget) return { labeled: steps.length, spent, stopped: ticket[0], steps };
    const [, tokensIn, tokensOut] = teacher(ticket);
    steps.push({ name: ticket[0], before: spent, set_aside: spent + worst, after: spent + cost(prices, tokensIn, tokensOut) });
    spent += cost(prices, tokensIn, tokensOut);
  }
  return { labeled: steps.length, spent, stopped: null, steps };
}
// run of the practice variation: up to atOnce calls go out together. As the practice file shipped, a call joins the
// group when what is paid plus its own worst case stays within the budget; with the answer, what is promised to the
// calls of the group counts as well.
export function run(data, atOnce, promises) {
  const { tickets, budget, prices, limit } = data;
  let labeled = 0, spent = 0, groups = 0, place = 0;
  while (place < tickets.length) {
    const group = [];
    let promised = 0;
    while (place < tickets.length && group.length < atOnce) {
      const worst = cost(prices, tickets[place][1], limit);
      if (spent + (promises ? promised : 0) + worst > budget) break;
      group.push(tickets[place]);
      promised += worst;
      place += 1;
    }
    if (!group.length) break;
    groups += 1;
    for (const ticket of group) { const [, tokensIn, tokensOut] = teacher(ticket); labeled += 1; spent += cost(prices, tokensIn, tokensOut); }
  }
  return { labeled, spent, groups };
}

export function buildTrace(data) {
  const { budget, prices, limit, tickets } = data;
  const rows = tickets.map((ticket) => ({ name: ticket[0], input: ticket[1] * prices[0], cost: cost(prices, ticket[1], ticket[2]), worst: cost(prices, ticket[1], limit) }));
  return { budget, prices, limit, tickets, rows, shipped: asShipped(data), rule: byTheRule(data), practice: { at_once: data.at_once, shipped: run(data, data.at_once, false), answer: run(data, data.at_once, true) } };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The budget, the estimate, the run as shipped, the first call with the
// rule, the next calls, the stop, and the practice variation.
const DURATION = { start: 4.0, estimate: 4.2, shipped: 4.6, first: 4.4, more: 4.4, stop: 4.2, practice: 4.2 };
export const several = (count, single, many) => (count === 1 ? `1 ${single}` : `${count} ${many}`);
export const all = (names) => (names.length < 3 ? names.join(' and ') : `${names.slice(0, -1).join(', ')}, and ${names[names.length - 1]}`);
const over = (amount, budget) => (amount > budget ? `${dollars(amount - budget)} over the budget` : (amount === budget ? 'the whole budget' : `${dollars(budget - amount)} under the budget`));
const left = (amount, budget) => (amount === budget ? 'nothing is left' : `${dollars(budget - amount)} is left`);

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { budget, prices, limit, tickets, rows, shipped, rule, practice } = trace;
  const count = tickets.length, first = rule.steps[0], later = rule.steps.slice(1);
  const stopped = rows.find((row) => row.name === rule.stopped);
  push('start', `Orbit pays a teacher model to label ${several(count, 'ticket', 'tickets')}, with a budget of ${dollars(budget)}. A million tokens cost $${prices[0]} to read and $${prices[1]} to write, and an answer may be ${several(limit, 'token', 'tokens')} long at the most.`);
  push('estimate', `Before the run, the script that shipped adds up what the input costs: ${dollars(shipped.estimate)}. ${shipped.estimate > budget ? 'That is over the budget, so the run does not begin: no ticket is labeled.' : 'That is within the budget, so the run begins. What the teacher will write is not in the estimate.'}`);
  push('shipped', shipped.estimate > budget
    ? 'As shipped the run is all or nothing: with an estimate over the budget, nothing is spent and nothing is labeled, though some of the tickets would fit.'
    : `Nobody looks at the money again. The run labels ${shipped.labeled} of ${several(count, 'ticket', 'tickets')} for ${dollars(shipped.spent)}: ${over(shipped.spent, budget)}.`);
  const before = `With the rule, the most that a call can cost is set aside before the call: its input and an answer of ${several(limit, 'token', 'tokens')}.`;
  const after = 'After a call, what it really cost is added, and the rest of what was set aside is free again.';
  let firstWords = `${before} Here there is no ticket, so no call is made.`;
  if (first) firstWords = `${before} For ${first.name} that is ${dollars(first.set_aside - first.before)}, within the budget, so the call is made. It costs ${dollars(first.after - first.before)}.`;
  else if (stopped) firstWords = `${before} For ${rule.stopped} that is ${dollars(stopped.worst)}, more than the budget, so no call is made.`;
  push('first', firstWords);
  let moreWords = `${after} Here no call is made, and nothing is spent.`;
  if (later.length) moreWords = `${after} The ${later.length === 1 ? 'call' : 'calls'} of ${all(later.map((step) => step.name))} ${later.length === 1 ? 'is' : 'are'} made the same way, and ${dollars(rule.spent)} is spent.`;
  else if (first) moreWords = `${after} ${dollars(rule.spent)} is spent.`;
  push('more', moreWords);
  push('stop', stopped
    ? `The call of ${rule.stopped} could cost ${dollars(stopped.worst)}, and with it the run could pass the budget. So the run stops before that call: ${rule.labeled} of ${several(count, 'ticket', 'tickets')} labeled for ${dollars(rule.spent)}, and ${left(rule.spent, budget)}.`
    : `No call could pass the budget, so the run goes to the end: ${rule.labeled} of ${several(count, 'ticket', 'tickets')} labeled for ${dollars(rule.spent)}, and ${left(rule.spent, budget)}.`);
  push('practice', `Practice variation: ${several(practice.at_once, 'call goes', 'calls go')} out at once. As the practice file shipped, the calls that are on their way are not counted: ${dollars(practice.shipped.spent)}, ${over(practice.shipped.spent, budget)}. With their worst cases counted: ${dollars(practice.answer.spent)}.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

// How long a part takes to come into its place.
export const COME = 0.4;
// How far a run of calls has come: `count` calls spread over `span` seconds from `from`.
const walk = (local, from, span, count) => (count ? clamp01((local - from) / span) * count : 0);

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
  const part = (kind, from, span, count) => (beatIndex > indexOf(kind) ? count : (beatIndex === indexOf(kind) ? walk(local, from, span, count) : 0));
  const steps = trace.rule.steps.length;
  // The calls of the rule: the first one in a step of its own, the others in the next. A call is first set aside,
  // for the first 0.55 of its time, and then paid.
  const progress = part('first', 0.5, 2.6, Math.min(1, steps)) + part('more', 0.4, 3.0, Math.max(0, steps - 1));
  const paid = Math.min(steps, Math.floor(progress + 1e-9)), within = progress - paid;
  const aside = paid < steps && within > 0 && within < 0.55 ? paid : -1;
  // In motion: how far each call of the run as it shipped has come, the k-th of n in COME seconds from 0.4 + 2.6 k / n
  // seconds into its step, the very moment at which the picture at rest takes it in; how far the worst case of each call
  // of the rule has been set aside, and how far the call has been paid, from the moments at which the picture at rest
  // draws them; how far the names of the estimate and of the rule have come; and the rings.
  const count = trace.shipped.labeled, span = steps > 1 ? 3.0 / (steps - 1) : 0;
  const begun = (k) => (k ? state('more', 0.4 + span * (k - 1), COME) : state('first', 0.5, COME));
  const settled = (k) => (k ? state('more', 0.4 + span * (k - 0.45), COME) : state('first', 0.5 + 0.55 * 2.6, COME));
  // Rings close on the bar of the budget once it stands; on the estimate as its words come; on the call as shipped that
  // passes the budget once it has come, and on all that is past the budget as the result as shipped comes; on what the
  // first call of the rule could cost once it is set aside; and at the stop, on what the call that is not made could cost
  // once it stands, and on all that the rule paid as its result comes.
  const [rings, ring] = ringsFor(beat.kind, local), at = (amount) => placeOf(trace, amount), { budget, rows, shipped, rule } = trace;
  const around = (from, to, y, high) => ({ box: [at(from) - 1, y - 3, at(to) - at(from) + 3, high + 6] });
  let sum = 0;
  const past = rows.findIndex((row) => (sum += row.cost) > budget), before = rows.slice(0, Math.max(0, past)).reduce((total, row) => total + row.cost, 0);
  const stopped = rows.find((row) => row.name === rule.stopped);
  ring({ box: [at(budget) - 4, AXIS.top - 4, 10, AXIS.bottom - AXIS.top + 8] }, INK, 'start', 0.9);
  ring(around(0, shipped.estimate, ROW.estimate, ROW.high), shipped.estimate > budget ? RED : INK, 'estimate', 2.2);
  if (past >= 0 && past < count) ring(around(before, before + rows[past].cost, ROW.shipped, ROW.high), RED, 'shipped', 0.4 + 2.6 * past / count + COME);
  if (shipped.spent > budget) ring(around(budget, shipped.spent, ROW.shipped, ROW.high), RED, 'shipped', 3.4);
  if (steps) ring(around(0, rule.steps[0].set_aside, ROW.rule - 9, 4), INK, 'first', 1.0);
  if (stopped) ring(around(rule.spent, rule.spent + stopped.worst, ROW.rule - 9, 4), RED, 'stop', 1.1);
  if (steps) ring(around(0, rule.spent, ROW.rule, ROW.high), GREEN, 'stop', 2.6);
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace,
    axis: state('start', 0.3, 0.6),
    // The estimate grows to its length, and its words follow.
    estimate: state('estimate', 0.4, 1.4),
    estimateNote: state('estimate', 2.2, 0.5),
    // The calls of the run as it shipped, one after another, and its result.
    shipped: Math.ceil(state('shipped', 0.4, 2.6) * trace.shipped.labeled),
    shippedOn: state('shipped', 0.3, 0.4),
    shippedLine: state('shipped', 3.4, 0.5),
    // The calls of the rule: how many are paid, and the one whose worst case is set aside just now.
    rule: { paid: aside < 0 && within >= 0.55 ? paid + 1 : paid, aside },
    notes: [state('first', 0.3, 0.5), state('first', 2.0, 0.5), state('more', 0.3, 0.5)],
    // The call that is not made: its worst case, and the result of the rule.
    stop: state('stop', 0.5, 0.6),
    ruleLine: state('stop', 2.6, 0.5),
    practice: state('practice', 0.4, 0.5),
    practiceLine: state('practice', 2.6, 0.5),
    motion: { calls: Array.from({ length: count }, (_, k) => state('shipped', 0.4 + 2.6 * k / count, COME)), aside: rule.steps.map((step, k) => begun(k)), paid: rule.steps.map((step, k) => settled(k)),
      named: [state('estimate', 0.4, COME), steps ? state('first', 0.5, COME) : state('stop', 0.5, COME)], rings },
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', TRACK = '#33405c';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
// Money runs from left to right. Three rows: the estimate, the run as it shipped with a segment for every call, and
// the run with the rule, where a thin bar over the row shows what the next call could cost. The words for that bar
// have a place of their own under the row, below the end of the bar of the budget.
export const X_NOTE = 28, AXIS = { left: 150, wide: 700, top: 78, bottom: 228 }, ROW = { estimate: 94, shipped: 144, rule: 204, high: 18 }, NOTES = { top: 272, row: 18 }, TEXT = { aside: 242, call: 364 };
// The amount that the whole width stands for: the most that any row reaches. That is the budget, the estimate, the
// bill of the run as it shipped, or what the call that was not made could have brought the money to.
export const reach = (trace) => Math.max(trace.budget, trace.shipped.spent, trace.shipped.estimate, trace.rule.stopped ? trace.rule.spent + trace.rows.find((row) => row.name === trace.rule.stopped).worst : 0, 1);
// Where an amount of money is, from left to right.
export const placeOf = (trace, amount) => AXIS.left + Math.round((amount / reach(trace)) * AXIS.wide);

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
  // In motion a text rises into its place as it fades in.
  const m = scene.motion;
  const say = (alpha, text, x, y, color, size = 10.5, align = 'left') => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    label_(ctx, text, x, y + (m ? away(alpha) : 0), color, size, align);
    ctx.globalAlpha = 1;
  };
  const bar = (x, y, wide, high, color) => { ctx.fillStyle = color; ctx.fillRect(x, y, wide, high); };
  const { trace } = scene;
  const { budget, limit, tickets, rows, shipped, rule, practice } = trace;
  const count = tickets.length;
  const at = (amount) => placeOf(trace, amount);
  // A call as a segment of money, with its name in it when there is room. In motion it grows from its left as far as
  // `grown` takes it, eased, and its name shows once it reaches past the middle.
  const segment = (from, to, y, color, name, grown = 1) => {
    const far = m ? ease(grown) : 1;
    bar(at(from) + 1, y, Math.max(1, at(to) - at(from) - 1) * far, ROW.high, color);
    if (at(to) - at(from) >= 22 && far > 0.5) {
      ctx.globalAlpha = 2 * far - 1;
      label_(ctx, name, (at(from) + at(to)) / 2, y + 13, color === TRACK ? INK : BG, 10.5, 'center');
      ctx.globalAlpha = 1;
    }
  };
  label_(ctx, `a budget of ${dollars(budget)} for ${several(count, 'ticket', 'tickets')}: when does the run stop?`, X_NOTE, 30, INK, 13);
  label_(ctx, 'money from left to right: a segment for each call, and a bar at the budget', X_NOTE, 50, DIM);

  // The budget. Its words are on the side of the bar that has room for them. In motion the bar grows down from its top
  // as its words rise in.
  if (scene.axis > 0) {
    const words = `budget ${dollars(budget)}`, flip = at(budget) + 8 + words.length * 7 > W - 8;
    bar(at(budget), AXIS.top, 2, (AXIS.bottom - AXIS.top) * (m ? ease(scene.axis) : 1), INK);
    say(m ? scene.axis : 1, words, flip ? at(budget) - 6 : at(budget) + 8, AXIS.top + 8, INK, 10.5, flip ? 'right' : 'left');
  }

  // The estimate of what shipped: the input alone.
  if (scene.estimate > 0) {
    say(m ? m.named[0] : 1, 'the estimate', X_NOTE, ROW.estimate + 13, INK);
    bar(AXIS.left + 1, ROW.estimate, Math.max(1, Math.round((m ? ease(scene.estimate) : scene.estimate) * (at(shipped.estimate) - AXIS.left)) - 1), ROW.high, shipped.estimate > budget ? RED : DIM);
  }
  say(scene.estimateNote, `${dollars(shipped.estimate)}: the input alone`, AXIS.left, ROW.estimate + 32, DIM);

  // The run as it shipped: every call that was made, and red from the call that passes the budget.
  if (scene.shippedOn > 0) say(m ? scene.shippedOn : 1, 'as shipped', X_NOTE, ROW.shipped + 13, INK);
  if (shipped.estimate > budget) say(scene.shippedOn, 'the run does not begin', AXIS.left, ROW.shipped + 13, DIM);
  let spent = 0;
  rows.slice(0, scene.shipped).forEach((row, k) => {
    segment(spent, spent + row.cost, ROW.shipped, spent + row.cost > budget ? RED : TRACK, row.name, got(m?.calls, k));
    spent += row.cost;
  });

  // The run with the rule: the calls that are paid, and over the row what the next call could cost.
  // In motion the thin bar grows from its left as the call begins, and a call that is paid grows from its left.
  if (scene.rule.paid > 0 || scene.rule.aside >= 0 || scene.stop > 0) say(m ? m.named[1] : 1, 'with the rule', X_NOTE, ROW.rule + 13, INK);
  rule.steps.slice(0, scene.rule.paid).forEach((step, k) => segment(step.before, step.after, ROW.rule, GREEN, step.name, got(m?.paid, k)));
  if (scene.rule.aside >= 0) {
    const step = rule.steps[scene.rule.aside], begun = got(m?.aside, scene.rule.aside);
    bar(at(step.before) + 1, ROW.rule - 9, Math.max(1, at(step.set_aside) - at(step.before) - 1) * (m ? ease(begun) : 1), 4, DIM);
    say(begun, `the call of ${step.name} could cost ${dollars(step.set_aside - step.before)}`, AXIS.left, TEXT.aside, DIM);
  }
  const stopped = rows.find((row) => row.name === rule.stopped);
  if (scene.stop > 0 && stopped) {
    bar(at(rule.spent) + 1, ROW.rule - 9, Math.max(1, at(rule.spent + stopped.worst) - at(rule.spent) - 1) * (m ? ease(scene.stop) : 1), 4, RED);
    say(scene.stop, `the call of ${stopped.name} could cost ${dollars(stopped.worst)}: stop`, AXIS.left, TEXT.aside, RED);
  }

  // What the rule does at every call.
  const note = (alpha, row, text, color) => say(alpha, text, X_NOTE, NOTES.top + row * NOTES.row, color);
  note(scene.notes[0], 0, 'before a call: what is spent, and the most that the call can cost, must fit the budget', INK);
  note(scene.notes[1], 1, `the most that a call can cost: its input, and an answer of ${several(limit, 'token', 'tokens')}`, DIM);
  note(scene.notes[2], 2, 'after a call: what it really cost is added, and the rest is free again', DIM);

  // The practice variation.
  say(scene.practice, `practice: ${several(practice.at_once, 'call', 'calls')} at once, and the worst cases of the calls on their way count as spent`, X_NOTE, TEXT.call, AMBER);

  say(scene.shippedLine, shipped.estimate > budget ? 'as shipped: the estimate is over the budget, and no ticket is labeled' : `as shipped: ${shipped.labeled} of ${several(count, 'ticket', 'tickets')} labeled for ${dollars(shipped.spent)}, ${over(shipped.spent, budget)}`, X_NOTE, 386, RED);
  say(scene.ruleLine, `with the rule: ${rule.labeled} of ${several(count, 'ticket', 'tickets')} labeled for ${dollars(rule.spent)}, and ${left(rule.spent, budget)}`, X_NOTE, 404, GREEN);
  say(scene.practiceLine, `practice: ${dollars(practice.shipped.spent)} as the file shipped, and ${dollars(practice.answer.spent)} with the answer`, X_NOTE, 422, AMBER);
  if (m) drawRings(ctx, m.rings, (one) => one.box);

  // The key.
  bar(29, 442, 16, 10, TRACK);
  label_(ctx, 'a call that is paid', 52, 451);
  bar(198, 445, 18, 4, DIM);
  label_(ctx, 'what the next call could cost', 223, 451);
  bar(440, 442, 16, 10, RED);
  label_(ctx, 'past the budget', 463, 451);
  bar(588, 442, 16, 10, GREEN);
  label_(ctx, 'paid with the rule', 611, 451);
  bar(778, 444, 18, 6, AMBER);
  label_(ctx, 'practice', 803, 451);
}
