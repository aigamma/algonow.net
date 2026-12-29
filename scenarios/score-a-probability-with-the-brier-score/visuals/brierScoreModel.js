// The lesson's animation, without a DOM: the same accuracy,
// calibration_error, brier, scored, and best as solution.py (and both
// versions of skill of the practice variation, and isclose of the math
// module, which best uses), run on the same tickets
// and models (python/fixtures/tickets.json), recorded as a trace, laid out
// on a reading-pace timeline, and turned into a drawable scene for any
// moment. Tests compare the trace with python/fixtures/expected-trace.json,
// which the Python suite derives from the real functions, so the picture
// cannot drift.

import { ramp, ease, got, away } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// An error with the name that Python gives it.
const named = (name, message) => { const error = new Error(message); error.name = name; return error; };
// What was said and what happened, ticket by ticket, as zip with strict=True gives them: lists of different
// lengths are refused.
function pairs(said, urgent) {
  if (said.length !== urgent.length) throw named('ValueError', 'zip() arguments have different lengths');
  return said.map((p, place) => [p, urgent[place]]);
}
// A total over a number of tickets: over no tickets it is a division by zero, as in Python.
function over(total, count) {
  if (count === 0) throw named('ZeroDivisionError', 'division by zero');
  return total / count;
}
const sum = (numbers) => numbers.reduce((total, number) => total + number, 0);
// accuracy: the share of the tickets that a model calls rightly, when a probability of at least the bar is a call
// of urgent.
export function accuracy(said, urgent, bar = 0.5) {
  let right = 0;
  for (const [p, u] of pairs(said, urgent)) right += (p >= bar) === (u === 1) ? 1 : 0;
  return over(right, said.length);
}
// calibration_error: how far a probability is from the share of its tickets that were urgent, for the tickets that
// got that probability, over all tickets.
export function calibrationError(said, urgent) {
  const groups = new Map();
  for (const [p, u] of pairs(said, urgent)) groups.set(p, [...(groups.get(p) ?? []), u]);
  let total = 0;
  for (const [p, outcomes] of groups) total += outcomes.length * Math.abs(p - sum(outcomes) / outcomes.length);
  return over(total, said.length);
}
// brier: the mean of the squared distance between the probability said and what happened.
export function brier(said, urgent) {
  let total = 0;
  for (const [p, u] of pairs(said, urgent)) total += (p - u) * (p - u);
  return over(total, said.length);
}
// scored: the score of every model, by one way of scoring, as pairs of a name and a score in the order of the models.
export const scored = (models, urgent, score) => models.map(({ name, said }) => [name, score(said, urgent)]);
// isclose, of the math module: two numbers are close when they differ by no more than a billionth of the larger of
// them, or by no more than the absolute tolerance, which is 0 when none is given.
export const isClose = (a, b, absTol = 0) => Math.abs(a - b) <= Math.max(1e-9 * Math.max(Math.abs(a), Math.abs(b)), absTol);
// best: the names of the models with the best score: the lowest, or the highest when Math.max is given as pick.
// Models that tie are all named, and two scores tie when they are the same to about nine digits. The best of no
// model is refused, as min and max of nothing are in Python.
export function best(scores, pick = Math.min) {
  if (scores.length === 0) throw named('ValueError', 'min() iterable argument is empty');
  const top = pick(...scores.map(([name, score]) => score));
  return scores.filter(([name, score]) => isClose(score, top, 1e-12)).map(([name]) => name);
}
// skill, of the practice variation: as the file ships the Brier score itself; in the answer the share of the Brier
// score of saying the share of urgent tickets for every ticket that a model takes away. No tickets are a division by
// zero in brier, as they are in Python one line earlier.
export function skill(said, urgent, how) {
  if (how === 'shipped') return brier(said, urgent);
  const share = sum(urgent) / urgent.length;
  const flat = brier(urgent.map(() => share), urgent);
  if (flat === 0) throw named('ValueError', 'every ticket came out the same: there is nothing to compare with');
  return 1 - brier(said, urgent) / flat;
}
// A number kept to nine digits.
export const nine = (value) => Number(value.toPrecision(9));

export function buildTrace(data) {
  const { urgent, bar } = data;
  const names = Object.keys(data.models);
  // The picture has room for twelve tickets and three models. An object lists names that are whole numbers before
  // the others, whatever their order in the file, so such a name is refused.
  if (urgent.length === 0 || urgent.length > GRID.room) throw named('ValueError', `one to ${GRID.room} tickets`);
  if (names.length === 0 || names.length > GRID.models) throw named('ValueError', `one to ${GRID.models} models`);
  if (names.some((name) => /^\d+$/.test(name))) throw named('ValueError', 'the name of a model is not a whole number');
  if (urgent.some((u) => u !== 0 && u !== 1)) throw named('ValueError', 'a ticket was urgent, 1, or it was not, 0');
  const list = names.map((name) => ({ name, said: data.models[name] }));
  if (list.some(({ said }) => said.some((p) => !(p >= 0 && p <= 1)))) throw named('ValueError', 'a probability is from 0 to 1');
  const right = scored(list, urgent, (said, happened) => accuracy(said, happened, bar));
  const error = scored(list, urgent, calibrationError);
  const score = scored(list, urgent, brier);
  const models = list.map(({ name, said }, place) => ({ name, said, pays: said.map((p, ticket) => nine((p - urgent[ticket]) * (p - urgent[ticket]))),
    right: said.filter((p, ticket) => (p >= bar) === (urgent[ticket] === 1)).length, accuracy: nine(right[place][1]), calibration: nine(error[place][1]), brier: nine(score[place][1]) }));
  const practice = data.practice;
  const share = sum(practice.urgent) / practice.urgent.length;
  const skills = (how) => Object.fromEntries(Object.keys(practice.models).map((name) => [name, nine(skill(practice.models[name], practice.urgent, how))]));
  return { tickets: urgent.length, urgent, count: sum(urgent), share: nine(sum(urgent) / urgent.length), bar, models,
    best: { accuracy: best(right, Math.max), calibration: best(error), brier: best(score) },
    practice: { flat: nine(brier(practice.urgent.map(() => share), practice.urgent)), shipped: skills('shipped'), answer: skills('answer') } };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The tickets, what the models say, their accuracy, the calibration
// error that shipped, what each ticket costs, the Brier score, and the practice variation.
const DURATION = { tickets: 4.2, said: 4.4, accuracy: 4.2, shipped: 4.4, squares: 4.4, rule: 4.2, practice: 4.2 };
export const several = (count, single, many) => (count === 1 ? `1 ${single}` : `${count} ${many}`);
// Numbers as the Python output writes them: two decimals, three decimals, and a share in percent with one.
export const two = (value) => value.toFixed(2);
export const three = (value) => value.toFixed(3);
export const percent = (value) => `${(100 * value).toFixed(1)}%`;
// Items in a row: the last after "and", and commas between those before it.
export const joined = (items, last = 'and') => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} ${last} ${items[items.length - 1]}`);
// The probabilities that a model says, each once, in the order in which they come.
export const values = (model) => [...new Set(model.said)];
// What a model says, in words.
export const says = (model) => {
  const distinct = values(model);
  if (distinct.length === 1) return `${two(distinct[0])} for every ticket`;
  if (distinct.length > 4) return `${distinct.length} values from ${two(Math.min(...distinct))} to ${two(Math.max(...distinct))}`;
  return joined(distinct.map(two), 'or');
};
// Whether models make the same calls: a probability of at least the bar is a call of urgent.
export const sameCalls = (trace, names) => {
  const calls = trace.models.filter((model) => names.includes(model.name)).map((model) => model.said.map((p) => p >= trace.bar).join());
  return calls.every((one) => one === calls[0]);
};
// The model of a name.
export const modelOf = (trace, name) => trace.models.find((model) => model.name === name);
// The dearest answer: the model and the ticket of the largest payment, the first of them when several are as large.
export const dearest = (trace) => {
  let found = null;
  for (const model of trace.models) model.pays.forEach((pays, place) => { if (found === null || pays > found.pays) found = { name: model.name, ticket: place + 1, pays }; });
  return found;
};
// The names of a pick in a row; of several it is said that they tie.
export const tying = (names) => `${joined(names)}${names.length > 1 ? ', which tie' : ''}`;
// Whether a pick is one model that says one probability for every ticket.
export const flat = (trace, names) => names.length === 1 && values(modelOf(trace, names[0])).length === 1;
// The models whose skill is under 0 in the answer of the practice variation.
export const under = (practice) => Object.keys(practice.answer).filter((name) => practice.answer[name] < 0);

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { models, practice } = trace;
  const names = models.map((model) => model.name);
  const last = trace.tickets - 1;
  const shipped = modelOf(trace, trace.best.calibration[0]);
  const top = dearest(trace);
  const right = trace.best.accuracy;
  push('tickets', `${several(trace.tickets, 'ticket', 'tickets')} came in, and ${trace.count} of them ${trace.count === 1 ? 'was' : 'were'} urgent: 1 stands for urgent and 0 for not. ${
    several(models.length, 'model gives', 'models give')} every ticket a probability that it is urgent: ${joined(names)}.`);
  push('said', `What the models say: ${models.map((model) => `${model.name} ${says(model)}`).join('; ')}. A number in bright letters is a call of urgent: a probability of ${two(trace.bar)} or more.`);
  push('accuracy', `Of ${several(trace.tickets, 'call', 'calls')} the models have right: ${models.map((model) => `${model.name} ${model.right}`).join(', ')}. ${right.length === 1
    ? `By accuracy ${right[0]} is the best, at ${percent(modelOf(trace, right[0]).accuracy)}.`
    : `By accuracy ${joined(right)} tie, at ${percent(modelOf(trace, right[0]).accuracy)}${sameCalls(trace, right) ? ': they make the same calls, and accuracy does not see how sure a model is' : ', though they do not make the same calls'}.`}`);
  push('shipped', `The calibration error holds a probability against the share of its tickets that were urgent. What shipped picked the model with the smallest: ${tying(trace.best.calibration)}, at ${three(shipped.calibration)}.${
    flat(trace, trace.best.calibration) ? ` It says ${two(shipped.said[0])} for every ticket, so it cannot tell one ticket from another.` : ''}`);
  push('squares', `The rule charges a probability the square of its distance from what happened. Ticket ${trace.tickets} was ${trace.urgent[last] === 1 ? 'urgent' : 'not urgent'}: for it ${
    joined(models.map((model) => `${model.name} pays ${two(model.pays[last])}`))}. The dearest answer is that of ${top.name} for ticket ${top.ticket}, at ${two(top.pays)}.`);
  push('rule', `The Brier score is the mean of what a model pays: ${joined(models.map((model) => `${model.name} ${three(model.brier)}`))}. Lower is better, ${trace.best.brier.length === 1 ? `so the rule picks ${trace.best.brier[0]}` : `and ${joined(trace.best.brier)} tie`}.`);
  push('practice', `Practice variation: skill is the share of the Brier score of saying the share of urgent tickets for every ticket, ${three(practice.flat)}, that a model takes away: ${
    joined(Object.keys(practice.answer).map((name) => `${name} ${three(practice.answer[name])}`))}. As the file ships, skill gives the Brier score itself.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

// In motion a part rises into its place in COME seconds as it fades in, and the squares of a row grow in GROW seconds.
export const COME = 0.4, GROW = 0.6;

// A column for each ticket and a row for each model. Over the rows the number of the ticket and what happened to
// it. In a row the probability that the model says, and under it a square with the distance of that probability
// from what happened as its side, so that its area is what the ticket costs the model. At the right the three
// scores of the model.
export const X_NOTE = 28;
export const GRID = { room: 12, models: 3, from: 150, cell: 42, head: 66, number: 78, happened: 96, first: 108, pitch: 68, said: 14, shipped: 30, rule: 44, foot: 60, side: 36, accuracy: 722, calibration: 806, brier: 880, letters: 7, note: 324 };
// The middle of the column of a ticket, and the top of the row of a model.
export const xOf = (ticket) => GRID.from + GRID.cell * ticket + GRID.cell / 2;
export const yOf = (row) => GRID.first + GRID.pitch * row;
// The side of the square of a payment: the distance from what happened, with the full side for a distance of 1.
// A payment that is not nothing has a side of at least 1, so that it is seen.
export const sideOf = (pays) => (pays === 0 ? 0 : Math.max(1, Math.round(GRID.side * Math.sqrt(pays))));
// A name that is longer than its place is cut, with a point where it was cut.
export const brief = (name) => (name.length > GRID.letters ? `${name.slice(0, GRID.letters - 1)}.` : name);
// A pick in the few words that the heading has room for: the name of one model, or how many tie.
export const picked = (names) => (names.length === 1 ? brief(names[0]) : `${names.length} that tie`);

// The drawable state at `elapsed` seconds: how many tickets and how many rows are there, for how many models each
// score is shown, whether each pick is marked, how much of each fading part is drawn, and the caption.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf_ = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf_(kind) ? 1 : (beatIndex === indexOf_(kind) ? ramp(local, from, duration) : 0));
  // A part that is there or is not: from a moment of its beat on.
  const since = (kind, from) => beatIndex > indexOf_(kind) || (beatIndex === indexOf_(kind) && local >= from);
  const count = trace.models.length;
  // In motion: the part of each ticket or row, from the moment at which the picture at rest takes it in.
  const each = (kind, span, length, duration = COME) => Array.from({ length }, (_, k) => state(kind, 0.4 + span * k / length, duration));
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace,
    tickets: Math.ceil(state('tickets', 0.4, 2.4) * trace.tickets),
    rows: Math.ceil(state('said', 0.4, 1.8) * count),
    accuracy: Math.ceil(state('accuracy', 0.4, 1.2) * count),
    calibration: Math.ceil(state('shipped', 0.4, 1.2) * count),
    shippedPick: since('shipped', 2.2),
    shippedLine: state('shipped', 2.8, 0.5),
    squares: Math.ceil(state('squares', 0.4, 1.8) * count),
    note: state('squares', 2.6, 0.5),
    brier: Math.ceil(state('rule', 0.4, 1.2) * count),
    rulePick: since('rule', 2.2),
    ruleLine: state('rule', 2.8, 0.5),
    practice: state('practice', 0.4, 0.5),
    practiceLine: state('practice', 2.6, 0.5),
    finished,
    motion: { tickets: each('tickets', 2.4, trace.tickets), rows: each('said', 1.8, count), accuracy: each('accuracy', 1.2, count), calibration: each('shipped', 1.2, count),
      squares: each('squares', 1.8, count, GROW), brier: each('rule', 1.2, count), picks: [state('shipped', 2.2, COME), state('rule', 2.2, COME)] } };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';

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
  // What fades in: drawn with its share of the full strength, and the strength is set back after it. In motion it
  // rises into its place as it does.
  const say = (alpha, text, x, y, color = DIM, align = 'left') => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    label_(ctx, text, x, y + (m ? away(alpha) : 0), color, 10.5, align);
    ctx.globalAlpha = 1;
  };
  const bar = (x, y, wide, high, color) => { ctx.fillStyle = color; ctx.fillRect(x, y, wide, high); };
  const { trace } = scene;
  const { models, practice, best: picks } = trace;
  const last = trace.tickets - 1;
  const shipped = modelOf(trace, picks.calibration[0]), ruled = modelOf(trace, picks.brier[0]);
  label_(ctx, `${several(trace.tickets, 'ticket', 'tickets')}, ${trace.count} urgent: the calibration error picks ${picked(picks.calibration)}, and the Brier score picks ${picked(picks.brier)}`, X_NOTE, 30, INK, 13);
  label_(ctx, 'a square is what a ticket costs a model: its side is the distance of the probability from what happened, 1 or 0', X_NOTE, 50, DIM);

  // The heads, and the tickets that have come: the number of each and what happened to it.
  label_(ctx, 'ticket', X_NOTE, GRID.number);
  label_(ctx, 'what happened', X_NOTE, GRID.happened);
  label_(ctx, 'accuracy', GRID.accuracy, GRID.number, DIM, 10.5, 'right');
  label_(ctx, 'calibration', GRID.calibration, GRID.head, DIM, 10.5, 'right');
  label_(ctx, 'error', GRID.calibration, GRID.number, DIM, 10.5, 'right');
  label_(ctx, 'Brier', GRID.brier, GRID.head, DIM, 10.5, 'right');
  label_(ctx, 'score', GRID.brier, GRID.number, DIM, 10.5, 'right');
  trace.urgent.slice(0, scene.tickets).forEach((u, ticket) => {
    say(got(m?.tickets, ticket), String(ticket + 1), xOf(ticket), GRID.number, DIM, 'center');
    say(got(m?.tickets, ticket), String(u), xOf(ticket), GRID.happened, u === 1 ? INK : DIM, 'center');
  });

  // A row for each model that has come: its name, what it says, its squares, and its scores.
  models.slice(0, scene.rows).forEach((model, row) => {
    const top = yOf(row);
    const byRule = scene.rulePick && picks.brier.includes(model.name), asShipped = scene.shippedPick && picks.calibration.includes(model.name);
    const come = got(m?.rows, row), grow = ease(got(m?.squares, row));
    say(come, brief(model.name), X_NOTE, top + GRID.said, INK);
    if (asShipped) say(got(m?.picks, 0), 'pick as shipped', X_NOTE, top + GRID.shipped, RED);
    if (byRule) say(got(m?.picks, 1), 'pick of the rule', X_NOTE, top + GRID.rule, GREEN);
    model.said.forEach((p, ticket) => {
      say(come, two(p), xOf(ticket), top + GRID.said, p >= trace.bar ? INK : DIM, 'center');
      // In motion the squares of a row grow from their foot.
      const side = sideOf(model.pays[ticket]), now = side * grow;
      if (row < scene.squares && side > 0) bar(xOf(ticket) - Math.round(side / 2) * grow, top + GRID.foot - now, now, now, byRule ? GREEN : DIM);
    });
    if (row < scene.accuracy) say(got(m?.accuracy, row), percent(model.accuracy), GRID.accuracy, top + GRID.said, INK, 'right');
    if (row < scene.calibration) say(got(m?.calibration, row), three(model.calibration), GRID.calibration, top + GRID.said, asShipped ? RED : INK, 'right');
    if (row < scene.brier) say(got(m?.brier, row), three(model.brier), GRID.brier, top + GRID.said, byRule ? GREEN : INK, 'right');
  });

  // What the last ticket costs each model, and the practice variation.
  say(scene.note, `ticket ${trace.tickets} was ${trace.urgent[last] === 1 ? 'urgent' : 'not urgent'}: for it ${joined(models.map((model) => `${brief(model.name)} pays ${two(model.pays[last])}`))}`, X_NOTE, GRID.note, INK);
  say(scene.practice, `practice: skill, the share of the Brier score of saying the share for every ticket, ${three(practice.flat)}, that a model takes away`, X_NOTE, 342, AMBER);
  say(scene.practice, `practice: ${Object.keys(practice.answer).map((name) => `${brief(name)} ${three(practice.answer[name])}`).join(', ')}`, X_NOTE, 364, AMBER);

  say(scene.shippedLine, `as shipped, by the calibration error: ${tying(picks.calibration.map(brief))}, at ${three(shipped.calibration)}${flat(trace, picks.calibration) ? `; it says ${two(shipped.said[0])} for every ticket` : ''}`, X_NOTE, 386, RED);
  say(scene.ruleLine, `with the rule, by the Brier score, the mean of the squares: ${tying(picks.brier.map(brief))}, at ${three(ruled.brier)}`, X_NOTE, 404, GREEN);
  say(scene.practiceLine, `practice: 1 is sure and right every time, 0 is no better than the share, and ${under(practice).length ? `${joined(under(practice).map(brief))} ${under(practice).length === 1 ? 'is' : 'are'}` : 'no model is'} under 0`, X_NOTE, 422, AMBER);

  // The key.
  bar(30, 443, 8, 8, DIM);
  label_(ctx, 'what a ticket costs a model: the square of the distance', 44, 451);
  bar(468, 446, 18, 2, RED);
  label_(ctx, 'as shipped', 493, 451);
  bar(598, 443, 8, 8, GREEN);
  label_(ctx, 'the pick of the rule', 612, 451);
  bar(778, 446, 18, 2, AMBER);
  label_(ctx, 'practice', 803, 451);
}
