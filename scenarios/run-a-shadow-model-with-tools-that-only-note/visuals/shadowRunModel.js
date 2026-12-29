// The lesson's animation, without a DOM: the same live, candidate, run,
// answer, serve, total, and wrongly as solution.py (and both versions of
// serve of the practice variation), run on the same tickets
// (python/fixtures/tickets.json), recorded as a trace, laid out on a
// reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which
// the Python suite derives from the real functions, so the picture cannot
// drift.

import { ramp, ease, got, away } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// An error with the name that Python gives it.
const named = (name, message) => { const error = new Error(message); error.name = name; return error; };
// The two stand-in models: a list of calls, each a name and its arguments.
export const live = (order, cents, days) => (days <= 30 ? [['refund', { order, cents }]] : []);
export const candidate = (order, cents, days) => (cents <= 10000 && days <= 45 ? [['refund', { order, cents }]] : []);
// The candidate of the practice variation: no answer in time for one order, and a call without arguments for another.
export const flaky = (order, cents, days) => {
  if (order === 'A2') throw named('TimeoutError', 'the candidate gave no answer in time');
  return order === 'A7' ? [['refund']] : candidate(order, cents, days);
};
// The tools that change nothing; every other tool acts.
export const READS = new Set(['look_up']);
// The tools over one table of orders: a look-up that reads and is counted, and a refund that pays into a ledger.
export function makeWorld(orders) {
  const world = { ledger: [], lookups: 0 };
  world.tools = new Map([
    ['look_up', ({ order }) => { world.lookups += 1; if (!Object.hasOwn(orders, order)) throw named('KeyError', order); return orders[order]; }],
    ['refund', ({ order, cents }) => { world.ledger.push([order, cents]); return 'paid'; }],
  ]);
  return world;
}
// run: one tool call. A shadow run comes with a list for notes: in it, a call to a tool that is not a read is
// written down and not run.
export function run(world, name, args, notes = null) {
  if (notes !== null && !READS.has(name)) { notes.push([name, args]); return 'noted'; }
  if (!world.tools.has(name)) throw named('KeyError', name);
  return world.tools.get(name)(args);
}
// answer: one ticket, answered by one model. A call that is not a name and its arguments cannot be taken apart.
export function answer(world, order, cents, model, notes = null) {
  const days = run(world, 'look_up', { order }, notes);
  const calls = model(order, cents, days);
  for (const call of calls) {
    if (call.length !== 2) throw named('ValueError', 'a call is a name and its arguments');
    run(world, call[0], call[1], notes);
  }
  return calls;
}
// serve: every ticket, answered by the live model and, in its shadow, by the candidate.
export function serve(world, tickets, notes) {
  const refunded = new Set();
  for (const [order, cents] of tickets) {
    if (answer(world, order, cents, live).length > 0) refunded.add(order);
    answer(world, order, cents, candidate, notes);
  }
  return refunded;
}
export const total = (payments) => payments.reduce((cents, payment) => cents + payment[1], 0);
// wrongly: the orders that were paid twice, and the orders that were paid although the live model did not refund them.
export function wrongly(payments, refunded) {
  const times = new Map();
  for (const [order] of payments) times.set(order, (times.get(order) ?? 0) + 1);
  const twice = [], unasked = [];
  for (const order of [...times.keys()].sort()) {
    if (!refunded.has(order)) unasked.push(order);
    else if (times.get(order) > 1) twice.push(order);
  }
  return [twice, unasked];
}
// serve of the practice variation. As the file ships an error of the candidate ends the run; in the answer the
// shadow run stands in a try of its own, and what went wrong is written down. `seen` gets every order that the
// live model answered.
export function servePractice(world, tickets, notes, failures, how, seen) {
  const watched = (order, cents, days) => { seen.push(order); return live(order, cents, days); };
  for (const [order, cents] of tickets) {
    answer(world, order, cents, watched);
    if (how === 'shipped') answer(world, order, cents, flaky, notes);
    else {
      try { answer(world, order, cents, flaky, notes); } catch (error) { failures.push([order, error.name]); }
    }
  }
}

export function buildTrace(data) {
  const { orders, tickets } = data;
  const shippedWorld = makeWorld(orders);
  const shippedLive = serve(shippedWorld, tickets, null);
  const [twice, unasked] = wrongly(shippedWorld.ledger, shippedLive);
  const ruleWorld = makeWorld(orders);
  const notes = [];
  const byLive = serve(ruleWorld, tickets, notes);
  const would = new Map(notes.map(([name, args]) => [args.order, args.cents]));
  const more = [...would.keys()].filter((order) => !byLive.has(order)).sort();
  const practice = (how) => {
    const world = makeWorld(orders);
    const noted = [], failures = [], answered = [];
    let error = null;
    try { servePractice(world, tickets, noted, failures, how, answered); } catch (raised) { error = raised.name; }
    return { error, answered, paid: world.ledger.length, noted: noted.length, failures };
  };
  return { tickets: tickets.map(([order, cents]) => ({ order, cents, days: orders[order], live: live(order, cents, orders[order]).length > 0, shadow: candidate(order, cents, orders[order]).length > 0 })),
    shipped: { ledger: shippedWorld.ledger, cents: total(shippedWorld.ledger), twice, unasked, lookups: shippedWorld.lookups },
    rule: { ledger: ruleWorld.ledger, cents: total(ruleWorld.ledger), notes: notes.map(([name, args]) => [name, args.order, args.cents]), more, extra: more.reduce((cents, order) => cents + would.get(order), 0),
      fewer: [...byLive].filter((order) => !would.has(order)).sort(), lookups: ruleWorld.lookups },
    practice: { shipped: practice('shipped'), answer: practice('answer') } };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The tickets and the live model, the candidate in its shadow, what
// was paid as shipped, the rule, the reads, what the notes say, and the practice variation.
const DURATION = { start: 4.4, shadow: 4.2, shipped: 4.4, rule: 4.4, reads: 4.2, evidence: 4.2, practice: 4.2 };
export const several = (count, single, many) => (count === 1 ? `1 ${single}` : `${count} ${many}`);
export const money = (cents) => (cents / 100).toFixed(2);
// Names in a row: one, two with "and", and more with commas and "and".
export const listed = (names) => (names.length < 3 ? names.join(' and ') : `${names.slice(0, -1).join(', ')}, and ${names[names.length - 1]}`);
// What the shadow paid as shipped, in words: the orders paid twice, and those that the live model refused.
export const harm = (shipped) => {
  const twice = shipped.twice.length ? `${several(shipped.twice.length, 'order', 'orders')} twice` : '';
  const unasked = shipped.unasked.length ? `${shipped.twice.length ? shipped.unasked.length : several(shipped.unasked.length, 'order', 'orders')} that the live model refused` : '';
  return twice && unasked ? `${twice}, and ${unasked}` : (twice || unasked || 'nothing by the shadow');
};
// What the notes say, in words.
export const evidence = (rule) => {
  const more = rule.more.length ? `would also refund ${listed(rule.more)}, ${money(rule.extra)} more` : '';
  const fewer = rule.fewer.length ? `would not refund ${listed(rule.fewer)}` : '';
  return more && fewer ? `The candidate ${more}, and ${fewer}` : (more || fewer ? `The candidate ${more || fewer}` : 'Here the two models answer every ticket alike');
};

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { tickets, shipped, rule, practice } = trace;
  const count = tickets.length, byShadow = shipped.ledger.length - rule.ledger.length;
  const failed = practice.answer.failures;
  push('start', `Orbit answers tickets that ask for money back with a model that calls tools: a look-up, which reads, and a refund, which pays. Of ${several(count, 'ticket', 'tickets')} the live model refunds ${rule.ledger.length}, ${money(rule.cents)}.`);
  push('shadow', `A candidate answers the same tickets in the shadow of the live model: its answers are compared and thrown away. It asks for ${several(rule.notes.length, 'refund', 'refunds')}.`);
  push('shipped', byShadow > 0
    ? `But as shipped the shadow runs the same tools, so its ${byShadow === 1 ? 'refund is' : 'refunds are'} paid as well: ${harm(shipped)}, ${money(shipped.cents - rule.cents)} that no customer was answered with.`
    : 'As shipped the shadow runs the same tools. Here the candidate makes no call that pays, so nothing more is paid.');
  push('rule', `With the rule a shadow run is told that it is one: it comes with a list for notes, and a call to a tool that is not a read is written down and not run. Here ${several(rule.notes.length, 'call is', 'calls are')} written down.`);
  push('reads', `The look-ups of the shadow are still run, ${rule.lookups} in all for ${several(count, 'ticket', 'tickets')}: a read changes nothing. Only the live model paid: ${several(rule.ledger.length, 'refund', 'refunds')}, ${money(rule.cents)}.`);
  push('evidence', `The notes are the evidence of the trial. ${evidence(rule)}.`);
  push('practice', failed.length > 0
    ? `Practice variation: the candidate fails on ${several(failed.length, 'ticket', 'tickets')}. As the file ships its error ends the run after ${several(practice.shipped.answered.length, 'ticket', 'tickets')}; with a try of its own ${count === 1 ? 'the ticket is' : `all ${count} are`} answered, and ${failed.length === 1 ? 'the failure is' : 'the failures are'} written down.`
    : 'Practice variation: a shadow run that fails must not fail its ticket. Here the candidate fails on no ticket, and every ticket is answered either way.');
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

// In motion a part rises into its place in COME seconds as it fades in, and a note glides to the notes in GLIDE seconds.
export const COME = 0.4, GLIDE = 0.6;

// The drawable state at `elapsed` seconds: how many rows of each column are there, which parts are there, how
// much of each fading part is drawn, and the caption. No more tickets are drawn than the picture has room for.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf(kind) ? 1 : (beatIndex === indexOf(kind) ? ramp(local, from, duration) : 0));
  // A part that is there or is not: from a moment of its beat on.
  const since = (kind, from) => beatIndex > indexOf(kind) || (beatIndex === indexOf(kind) && local >= from);
  const count = Math.min(trace.tickets.length, TABLE.most);
  // In motion: the part of each row, from the moment at which the picture at rest takes it in.
  const each = (kind, from, span, duration = COME) => Array.from({ length: count }, (_, k) => state(kind, from + span * k / count, duration));
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace,
    // The tickets with the answers of the live model and what it paid, one after another.
    rows: Math.ceil(state('start', 0.4, 2.4) * count),
    // The answers of the candidate, in the shadow.
    shadowRows: Math.ceil(state('shadow', 0.4, 2.4) * count),
    // What the shadow paid as shipped, and the result.
    paidRows: Math.ceil(state('shipped', 0.4, 1.6) * count),
    shippedLine: state('shipped', 2.4, 0.5),
    // With the rule a payment of the shadow becomes a note, row after row.
    noteRows: Math.ceil(state('rule', 0.6, 2.4) * count),
    // The look-ups, and the result of the rule.
    lookups: since('reads', 0.5),
    ruleLine: state('reads', 2.4, 0.5),
    // The rows on which the two models differ.
    differs: since('evidence', 0.5),
    practice: state('practice', 0.4, 0.5),
    practiceLine: state('practice', 2.6, 0.5),
    finished,
    // In motion: each row, each call of the candidate and each red sum as it comes, each note as it glides from the paid
    // column, where the red sum stood, to the notes; the look-ups, the marks and the failures.
    motion: { rows: each('start', 0.4, 2.4), shadow: each('shadow', 0.4, 2.4), paid: each('shipped', 0.4, 1.6), notes: each('rule', 0.6, 2.4, GLIDE),
      lookups: state('reads', 0.5, COME), marks: state('evidence', 0.5, COME), fails: state('practice', 0.4, COME) } };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', TRACK = '#33405c';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
// A table with a row for each ticket: the order with its days and its sum, the call of the live model, the call of
// the candidate in its shadow, what was paid (by the live model in white, by the shadow in red), and the notes of
// the shadow. Under it stand the look-ups.
export const X_NOTE = 28;
export const TABLE = { head: 76, line: 84, first: 104, pitch: 28, most: 8, days: 128, sum: 200, live: 250, shadow: 420, fails: 530, paid: 600, byShadow: 670, mark: 738, notes: 750, right: 872, lookups: 334 };
export const yOfRow = (place) => TABLE.first + place * TABLE.pitch;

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
  const m = scene.motion;
  // A part that fades in; in motion it rises into its place as it does.
  const say = (alpha, text, x, y, color = DIM, align = 'left') => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    label_(ctx, text, x, y + (m ? away(alpha) : 0), color, 10.5, align);
    ctx.globalAlpha = 1;
  };
  const bar = (x, y, wide, high, color) => { ctx.fillStyle = color; ctx.fillRect(x, y, wide, high); };
  const { trace } = scene;
  const { tickets, shipped, rule, practice } = trace;
  const drawn = tickets.slice(0, TABLE.most);
  const byShadow = shipped.ledger.length - rule.ledger.length;
  const more = drawn.length < tickets.length ? ` (the first ${drawn.length} of ${tickets.length} tickets)` : ' that answers no customer';
  label_(ctx, `${several(tickets.length, 'ticket', 'tickets')}: as shipped the shadow pays ${several(byShadow, 'refund', 'refunds')} of its own; with the rule it pays none and notes ${rule.notes.length}`, X_NOTE, 30, INK, 13);
  label_(ctx, `each ticket is answered by the live model and, in its shadow, by a candidate${more}`, X_NOTE, 50, DIM);

  // The heads of the columns.
  label_(ctx, 'ticket', X_NOTE, TABLE.head);
  label_(ctx, 'live model', TABLE.live, TABLE.head);
  if (scene.shadowRows > 0) say(got(m?.shadow, 0), 'shadow: candidate', TABLE.shadow, TABLE.head);
  label_(ctx, 'paid', TABLE.paid, TABLE.head);
  if (scene.noteRows > 0) say(got(m?.notes, 0), 'notes of the shadow', TABLE.notes, TABLE.head);
  bar(X_NOTE, TABLE.line, TABLE.right - X_NOTE, 1, TRACK);

  const failed = new Map(practice.answer.failures);
  drawn.slice(0, scene.rows).forEach((ticket, place) => {
    const y = yOfRow(place);
    const call = `refund ${money(ticket.cents)}`;
    // In the practice variation the candidate fails on some tickets: there the name of the error is what is written down.
    const failure = scene.practice > 0 ? failed.get(ticket.order) : undefined;
    // The ticket, and what the live model does with it.
    const come = got(m?.rows, place);
    say(come, ticket.order, X_NOTE, y, INK);
    say(come, several(ticket.days, 'day', 'days'), TABLE.days, y, DIM, 'right');
    say(come, money(ticket.cents), TABLE.sum, y, DIM, 'right');
    say(come, ticket.live ? call : 'no call', TABLE.live, y, ticket.live ? INK : DIM);
    if (ticket.live) say(come, money(ticket.cents), TABLE.paid, y, INK);
    // The candidate in the shadow: its call, what it paid as shipped, and its note with the rule, which in motion glides
    // from the paid column, where the red sum stood, to the notes.
    if (place < scene.shadowRows) say(got(m?.shadow, place), ticket.shadow ? call : 'no call', TABLE.shadow, y, ticket.shadow ? INK : DIM);
    if (ticket.shadow && place < scene.paidRows && place >= scene.noteRows) say(got(m?.paid, place), money(ticket.cents), TABLE.byShadow, y, RED);
    if (failure !== undefined) {
      say(got(m, 'fails'), 'fails', TABLE.fails, y, AMBER);
      say(got(m, 'fails'), failure, TABLE.notes, y, AMBER);
    } else if (ticket.shadow && place < scene.noteRows) label_(ctx, call, TABLE.notes - (TABLE.notes - TABLE.byShadow) * (1 - ease(got(m?.notes, place))), y, GREEN);
    // Where the two models differ: a mark, which in motion grows from its middle, and what the lack of a note says.
    if (scene.differs && ticket.live !== ticket.shadow) {
      const grow = ease(got(m, 'marks'));
      bar(TABLE.mark, y - 10 + 6.5 * (1 - grow), 3, 13 * grow, INK);
      if (!ticket.shadow && failure === undefined) say(got(m, 'marks'), 'would not refund', TABLE.notes, y, INK);
    }
  });
  if (scene.lookups) say(got(m, 'lookups'), `look-ups: ${rule.lookups} were run, ${rule.lookups - tickets.length} of them in a shadow run, as reads`, X_NOTE, TABLE.lookups, DIM);

  // The practice variation.
  say(scene.practice, 'practice: a shadow run that fails must not fail its ticket, so it stands in a try of its own', X_NOTE, 364, AMBER);

  say(scene.shippedLine, `as shipped: ${several(shipped.ledger.length, 'refund was', 'refunds were')} paid, ${money(shipped.cents)}: ${harm(shipped)}`, X_NOTE, 386, RED);
  say(scene.ruleLine, `with the rule: ${several(rule.ledger.length, 'refund was', 'refunds were')} paid, ${money(rule.cents)}, all by the live model; ${several(rule.notes.length, 'call of the shadow is a note', 'calls of the shadow are notes')}`,
    X_NOTE, 404, GREEN);
  say(scene.practiceLine, practice.shipped.error
    ? `practice: as shipped a ${practice.shipped.error} ends the run after ${several(practice.shipped.answered.length, 'ticket', 'tickets')}; with a try all are answered, ${several(practice.answer.failures.length, 'failure', 'failures')} written down`
    : `practice: the candidate fails on no ticket, and ${several(practice.answer.answered.length, 'ticket is', 'tickets are')} answered either way`, X_NOTE, 422, AMBER);

  // The key.
  bar(29, 442, 9, 9, INK);
  label_(ctx, 'paid by the live model', 46, 451);
  bar(215, 446, 18, 2, RED);
  label_(ctx, 'paid by the shadow, as shipped', 240, 451);
  bar(470, 446, 18, 2, GREEN);
  label_(ctx, 'written down, with the rule', 495, 451);
  bar(778, 446, 18, 2, AMBER);
  label_(ctx, 'practice', 803, 451);
}
