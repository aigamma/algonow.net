// The lesson's animation, without a DOM: the same tools, replay, by_steps,
// by_state, and differences as solution.py (and both versions of comparable
// of the practice variation), run on the same task and runs
// (python/fixtures/runs.json), recorded as a trace, laid out on a
// reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which
// the Python suite derives from the real functions, so the picture cannot
// drift.
import { ease, ramp } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// A state is the status of each order and the emails sent: pairs of an order and a kind, kept in their order and
// once each, as a set keeps them in Python.
const byPair = (one, two) => (one[0] < two[0] ? -1 : (one[0] > two[0] ? 1 : (one[1] < two[1] ? -1 : 1)));
export const fresh = (state) => JSON.parse(JSON.stringify(state));
// The tools. A lookup only reads; a refund needs an order that exists; only a paid order can be cancelled.
export const TOOLS = {
  lookup: (state, order) => (order in state.orders ? state.orders[order] : 'no such order'),
  refund: (state, order) => { if (order in state.orders) state.orders[order] = 'refunded'; },
  cancel: (state, order) => { if (state.orders[order] === 'paid') state.orders[order] = 'cancelled'; },
  email: (state, order, kind) => {
    if (!state.emails.some((pair) => pair[0] === order && pair[1] === kind)) state.emails.push([order, kind]);
    state.emails.sort(byPair);
  },
};
// The tools of the practice variation: no cancel, and a note in the words of the agent.
export const PRACTICE_TOOLS = {
  lookup: TOOLS.lookup,
  refund: TOOLS.refund,
  email: TOOLS.email,
  note: (state, order, text) => { state.notes[order] = (state.notes[order] || []).concat([text]); },
};
// replay: the calls one after another on a fresh copy of the start; the state they leave.
export function replay(start, calls, tools) {
  const state = fresh(start);
  for (const call of calls) tools[call[0]](state, ...call.slice(1));
  return state;
}
// Two states are equal when their parts are, whatever the order of the keys.
const ordered = (value) => (Array.isArray(value) ? value.map(ordered) : (value && typeof value === 'object' ? Object.fromEntries(Object.keys(value).sort().map((key) => [key, ordered(value[key])])) : value));
export const equal = (left, right) => JSON.stringify(ordered(left)) === JSON.stringify(ordered(right));
// by_steps: what shipped. by_state: the rule.
export const bySteps = (calls, reference) => equal(calls, reference);
export const byState = (start, calls, reference, tools) => equal(replay(start, calls, tools), replay(start, reference, tools));
// differences: where the state of a run is not the expected state.
export function differences(got, expected) {
  const out = [];
  for (const order of Object.keys(expected.orders).sort()) {
    if (got.orders[order] !== expected.orders[order]) out.push(`${order} is ${got.orders[order]} where ${expected.orders[order]} is expected`);
  }
  const has = (state, pair) => state.emails.some((other) => other[0] === pair[0] && other[1] === pair[1]);
  for (const pair of expected.emails.filter((one) => !has(got, one)).sort(byPair)) out.push(`no ${pair[1]} email for ${pair[0]}`);
  for (const pair of got.emails.filter((one) => !has(expected, one)).sort(byPair)) out.push(`a ${pair[1]} email for ${pair[0]} that was not asked for`);
  return out;
}
// comparable of the practice variation: as the file ships, the state as it is; in the answer, the number of the
// notes of each order in place of the notes.
export function comparable(state, how) {
  if (how === 'shipped') return state;
  const plain = fresh(state);
  for (const order of Object.keys(plain.notes)) plain.notes[order] = plain.notes[order].length;
  return plain;
}

export function buildTrace(data) {
  const expected = replay(data.start, data.reference, TOOLS);
  const runs = Object.entries(data.runs).map(([name, calls]) => {
    const left = replay(data.start, calls, TOOLS);
    return { name, calls, state: left, steps: bySteps(calls, data.reference), same: byState(data.start, calls, data.reference, TOOLS), differs: differences(left, expected) };
  });
  const given = data.practice;
  const practice = (how) => Object.entries(given.runs).map(([name, calls]) => [name,
    equal(comparable(replay(given.start, calls, PRACTICE_TOOLS), how), comparable(replay(given.start, given.reference, PRACTICE_TOOLS), how))]);
  return { task: data.task, reference: data.reference, expected, runs, passed: { steps: runs.filter((run) => run.steps).length, state: runs.filter((run) => run.same).length },
    practice: { shipped: practice('shipped'), answer: practice('answer') } };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The task and its reference, the runs, the verdicts by steps, the
// replay of every run, the verdicts by the state, the runs that only the state passes, and the practice variation.
const DURATION = { start: 4.2, runs: 4.4, shipped: 4.2, replay: 4.4, rule: 4.4, result: 4.2, practice: 4.2 };
export const several = (count, single, many) => (count === 1 ? `1 ${single}` : `${count} ${many}`);
export const all = (names) => (names.length < 3 ? names.join(' and ') : `${names.slice(0, -1).join(', ')}, and ${names[names.length - 1]}`);
// A name at the start of a sentence.
export const capital = (text) => text.slice(0, 1).toUpperCase() + text.slice(1);
// The runs with a call that only reads, and the runs that make the reference calls in another order.
export const readers = (trace) => trace.runs.filter((run) => run.calls.some((call) => call[0] === 'lookup')).map((run) => run.name);
export const reordered = (trace) => trace.runs.filter((run) => !run.steps && equal(run.calls.map((call) => call.join(' ')).sort(), trace.reference.map((call) => call.join(' ')).sort())).map((run) => run.name);
// The runs that fail by their steps and leave the state of the reference.
export const rescued = (trace) => trace.runs.filter((run) => run.same && !run.steps).map((run) => run.name);

export function buildTimeline(trace, data) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { runs, passed, practice } = trace;
  const read = readers(trace), other = reordered(trace), saved = rescued(trace), failed = runs.filter((run) => !run.same);
  const count = (pairs) => pairs.filter((pair) => pair[1]).length;
  push('start', `Orbit's agent works with tools. The task: ${trace.task}. The test keeps one list of calls for it, the reference: ${several(trace.reference.length, 'call', 'calls')}.`);
  const said = [];
  const lookups = runs.filter((run) => read.includes(run.name)).map((run) => run.calls.filter((call) => call[0] === 'lookup').length);
  if (read.length === 1) said.push(`${capital(read[0])} has ${several(lookups[0], 'call that only reads', 'calls that only read')}.`);
  if (read.length > 1) said.push(`${capital(all(read))} have calls that only read.`);
  if (other.length) said.push(`${capital(all(other))} ${other.length === 1 ? 'makes' : 'make'} the reference calls in another order.`);
  push('runs', `Here ${runs.length === 1 ? 'is 1 run' : `are ${runs.length} runs`} of the task.${said.length ? ` ${said.join(' ')}` : ''}`);
  push('shipped', `As shipped, a run passes when its calls are the reference calls: ${passed.steps} of ${runs.length} here.`
    + `${read.length + other.length ? ' A read more, or another order, is a failure.' : ''}`);
  push('replay', 'The rule runs the calls of a run on a fresh copy of the starting state, and the reference calls on another. A call that only reads changes nothing.');
  push('rule', `A run passes when the two states are equal: ${passed.state} of ${runs.length} here.`
    + `${failed.slice(0, 2).map((run) => ` ${capital(run.name)} fails: ${run.differs.slice(0, 2).join('; ')}${run.differs.length > 2 ? `; and ${run.differs.length - 2} more` : ''}.`).join('')}`
    + `${failed.length > 2 ? ` And ${several(failed.length - 2, 'run', 'runs')} more.` : ''}`);
  push('result', saved.length
    ? `So ${all(saved)} did the task, and failed the test that shipped. A grader that matches the steps passes one path, and a task can be done by many.`
    : 'Here no run failed by its steps alone: both graders agree on every run.');
  push('practice', `Practice variation: the agent writes a note in its own words. Compare how many notes an order has, and not what they say: then ${count(practice.answer)} of ${practice.answer.length} runs pass, where word for word ${count(practice.shipped)} ${count(practice.shipped) === 1 ? 'does' : 'do'}.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

// The motion: how far a part drops into its place from above (a box, a name, a verdict, a cell, a head) or rises into
// it from below (a line of text), and how far a ring closes in.
export const DROP = 8, CLOSE_IN = 6;
// Seconds: the coming of a part, and the closing and the fading of a ring.
const LAND = 0.35, RING_CLOSE = 0.3, RING_FADE = 0.4;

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
  const rows = Math.min(trace.runs.length, ROWS.most);
  const shippedLine = state('shipped', 2.4, 0.5), ruleLine = state('rule', 2.4, 0.5), marks = state('result', 0.5, 0.5);
  const practice = state('practice', 0.4, 0.5), practiceLine = state('practice', 2.6, 0.5);

  // The motion, all of it on the way to the picture that the fields below describe. Each part that comes one after
  // another (a call of the reference, a row of a run, a verdict, a state) drops into its place as it fades in, at the
  // moment the scene shows it; each line of text rises in as it fades in; a mark grows down from its top; and rings
  // close on what makes the point of a step, and fade once they have made it.
  const calls = Math.min(trace.reference.length, ROWS.calls);
  // The k-th of `count` parts that come one after another over `span` seconds from `from`: how far it has come.
  const nth = (kind, from, span, count) => Array.from({ length: count }, (unused, k) => state(kind, from + span * k / count, LAND));
  const rings = [];
  const ringOn = (spec, color, kind, from, goneAt) => {
    if (beatIndex !== indexOf(kind)) return;
    const close = ramp(local, from, RING_CLOSE), gone = ramp(local, goneAt, RING_FADE);
    if (close > 0 && gone < 1) rings.push({ ...spec, color, close, gone });
  };
  // A part of a line of text after the text before it; a stretch from `x` to the end of a text that begins at `to`;
  // and a box. A part and a stretch stand `pad` px out.
  const piece = (x, y, before, text, pad) => ({ kind: 'part', x, y, before, text, pad });
  const reach = (x, y, to, text, pad) => ({ kind: 'reach', x, y, to, text, pad });
  const square = (x, y, w, h) => ({ kind: 'box', x, y, w, h });
  const { runs, expected } = trace, shown = runs.slice(0, rows);
  const read = readers(trace), other = reordered(trace), saved = rescued(trace);
  const orders = Object.keys(expected.orders).sort().slice(0, COLUMN.most);
  const verdict = (run, at, column) => piece(column, yOfRow(at + 1), '', (column === COLUMN.steps ? run.steps : run.same) ? 'pass' : 'fail', 2);
  // The reference: once its calls stand, the row of them.
  if (calls) ringOn(square(BOX.left - 4, yOfRow(0) - BOX.up - 4, (calls - 1) * BOX.pitch + BOX.wide + 8, BOX.high + 8), INK, 'start', 2.4, 2.8);
  // The runs: once every row stands, each call that only reads, and then the calls of each run made in another order.
  shown.forEach((run, at) => {
    run.calls.slice(0, ROWS.calls).forEach((call, place) => {
      if (read.includes(run.name) && call[0] === 'lookup') ringOn(square(BOX.left + place * BOX.pitch - 3, yOfRow(at + 1) - BOX.up - 3, BOX.wide + 6, BOX.high + 6), INK, 'runs', 3.0, 3.4);
    });
    const many = Math.min(run.calls.length, ROWS.calls);
    if (other.includes(run.name) && many) ringOn(square(BOX.left - 4, yOfRow(at + 1) - BOX.up - 4, (many - 1) * BOX.pitch + BOX.wide + 8, BOX.high + 8), INK, 'runs', 3.5, 3.9);
  });
  // By the steps: once every verdict stands, the runs that pass; after the line, the verdicts of the runs that read
  // more or call in another order.
  shown.forEach((run, at) => {
    if (run.steps) ringOn(verdict(run, at, COLUMN.steps), GREEN, 'shipped', 2.1, 2.5);
    else if (read.includes(run.name) || other.includes(run.name)) ringOn(verdict(run, at, COLUMN.steps), RED, 'shipped', 3.2, 3.6);
  });
  // The states: the state of the reference once it stands, and the state of each run that reads, as it lands.
  const rowOf = (state, place) => reach(COLUMN.orders, yOfRow(place), COLUMN.emails, emailsText(state), 4);
  ringOn(rowOf(expected, 0), INK, 'replay', 0.8, 1.2);
  shown.forEach((run, at) => {
    const from = 0.4 + 2.8 * (at + 1) / (rows + 1) + LAND + 0.05;
    if (read.includes(run.name)) ringOn(rowOf(run.state, at + 1), INK, 'replay', from, from + 0.4);
  });
  // By the state: the runs that pass; then the first two that fail, one after the other, each on the cells where it
  // does not leave what the reference leaves, and on its verdict.
  shown.forEach((run, at) => { if (run.same) ringOn(verdict(run, at, COLUMN.state), GREEN, 'rule', 2.1, 2.5); });
  runs.filter((run) => !run.same).slice(0, 2).forEach((run, k) => {
    const at = runs.indexOf(run);
    if (at >= rows) return;
    const from = 2.7 + 0.6 * k, y = yOfRow(at + 1);
    orders.forEach((order, place) => {
      if (run.state.orders[order] !== expected.orders[order]) ringOn(piece(COLUMN.orders + place * COLUMN.pitch, y, '', run.state.orders[order], 2), RED, 'rule', from, from + 0.4);
    });
    if (!equal(run.state.emails, expected.emails)) ringOn(piece(COLUMN.emails, y, '', emailsText(run.state), 2), RED, 'rule', from, from + 0.4);
    ringOn(verdict(run, at, COLUMN.state), RED, 'rule', from, from + 0.4);
  });
  // The runs that only the state passes: each mark with its name once it stands, then their verdicts by the state,
  // then their verdicts by the steps.
  shown.forEach((run, at) => {
    if (!saved.includes(run.name)) return;
    ringOn(reach(X_NOTE - COLUMN.mark, yOfRow(at + 1), X_NOTE, run.name, 3), INK, 'result', 1.1, 1.5);
    ringOn(verdict(run, at, COLUMN.state), GREEN, 'result', 1.9, 2.3);
    ringOn(verdict(run, at, COLUMN.steps), RED, 'result', 2.6, 3.0);
  });
  // The practice: what it compares, and then how many runs pass so.
  const practiceText = linesOf(trace)[2];
  ringOn(piece(X_NOTE, 364, 'practice: the agent writes a note in its own words; ', 'compare how many notes an order has', 2), AMBER, 'practice', 1.1, 1.5);
  ringOn(piece(X_NOTE, 422, 'practice: ', practiceText.slice('practice: '.length, practiceText.indexOf(' passed') + ' passed'.length), 2), AMBER, 'practice', 3.25, 3.6);
  const motion = { rings,
    calls: nth('start', 0.4, 1.8, calls), rows: nth('runs', 0.4, 2.6, rows), stepped: nth('shipped', 0.4, 1.6, rows),
    states: nth('replay', 0.4, 2.8, rows + 1), stated: nth('rule', 0.4, 1.6, rows),
    texts: { shippedLine, ruleLine, marks, practice, practiceLine } };

  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace, data, motion,
    // The calls of the reference come in one after another.
    reference: Math.ceil(state('start', 0.4, 1.8) * calls),
    // The runs come in row by row.
    runs: Math.ceil(state('runs', 0.4, 2.6) * rows),
    // The verdicts by the steps, row by row.
    stepped: Math.ceil(state('shipped', 0.4, 1.6) * rows),
    shippedLine,
    // The states: that of the reference first, and then one for every run.
    states: Math.ceil(state('replay', 0.4, 2.8) * (rows + 1)),
    // The verdicts by the state, row by row.
    stated: Math.ceil(state('rule', 0.4, 1.6) * rows),
    ruleLine,
    // A mark before the runs that only the state passes.
    marks,
    practice,
    practiceLine,
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', TRACK = '#33405c', READ = '#1b2334';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
// A row for the reference and one for each run: its name, a box for each of its calls, its verdict by the steps,
// the state it leaves (a cell for each order, and one for the emails), and its verdict by the state.
export const X_NOTE = 28;
export const ROWS = { top: 104, pitch: 30, most: 6, calls: 5 };
export const BOX = { left: 104, wide: 74, pitch: 78, high: 18, up: 13, under: 14 };
export const COLUMN = { steps: 502, orders: 556, pitch: 72, most: 3, emails: 772, state: 846, head: 78, mark: 14 };
export const yOfRow = (place) => ROWS.top + place * ROWS.pitch;
// What a box says: the tool and the order it is called with.
export const boxText = (call) => `${call[0]} ${call[1]}`;
// What the cell of the emails says.
export const emailsText = (state) => (state.emails.length ? several(state.emails.length, 'email', 'emails') : 'none');

function label_(ctx, text, x, y, color = DIM, size = 10.5, align = 'left') {
  ctx.font = `${size}px ${MONO}`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

// The line of the practice, and the three lines of the results: as shipped, by the state, and of the practice.
export const PRACTICE = 'practice: the agent writes a note in its own words; compare how many notes an order has';
export function linesOf(trace) {
  const { runs, passed, practice } = trace;
  const count = (pairs) => pairs.filter((pair) => pair[1]).length;
  const saved = rescued(trace).length;
  return [`as shipped: ${passed.steps} of ${several(runs.length, 'run', 'runs')} passed, by having the calls of the reference`,
    `by the state: ${passed.state} of ${several(runs.length, 'run', 'runs')} passed; ${saved} of them failed by ${saved === 1 ? 'its' : 'their'} steps`,
    `practice: ${count(practice.answer)} of ${several(practice.answer.length, 'run', 'runs')} passed with the notes compared by their number, and ${count(practice.shipped)} word for word`];
}
// The width of a text in the type of the figure: measured by the canvas where it can measure, and counted in signs
// where it cannot, a sign being 0.6 of the size of the type.
export const CHAR = 6.3;
export const widthOf = (ctx, text) => { ctx.font = `10.5px ${MONO}`; return ctx.measureText(text)?.width ?? [...text].length * CHAR; };
// What a picture at rest is drawn with: no motion, every part in its place.
const REST = { rings: [], calls: [], rows: [], stepped: [], states: [], stated: [], texts: {} };
const got = (list, key) => (list === undefined || list[key] === undefined ? 1 : list[key]);
const away = (progress) => DROP * (1 - ease(progress));
// The box of a ring: a box as it is given; a part of a line of text, from the left of its first sign to the right of
// its last; or a stretch from `x` to the right of a text that begins at `to`. A part and a stretch stand `pad` px out.
function boxOf(ctx, ring) {
  if (ring.kind === 'box') return [ring.x, ring.y, ring.w, ring.h];
  if (ring.kind === 'reach') return [ring.x - ring.pad, ring.y - 9 - ring.pad, ring.to + widthOf(ctx, ring.text) - ring.x + 2 * ring.pad, 11 + 2 * ring.pad];
  return [ring.x + widthOf(ctx, ring.before) - ring.pad, ring.y - 9 - ring.pad, widthOf(ctx, ring.text) + 2 * ring.pad, 11 + 2 * ring.pad];
}

export function drawScene(ctx, scene) {
  ctx.globalAlpha = 1;
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = 'alphabetic';
  const m = scene.motion || REST;
  const say = (alpha, text, x, y, color, size = 10.5, align = 'left') => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    label_(ctx, text, x, y, color, size, align);
    ctx.globalAlpha = 1;
  };
  // A text that drops into its place as it fades in, `come` of the way there; and how far a line still has to rise.
  const drop = (come, text, x, y, color, size = 10.5, align = 'left') => {
    ctx.globalAlpha = come;
    label_(ctx, text, x, y - away(come), color, size, align);
    ctx.globalAlpha = 1;
  };
  const rise = (key) => away(got(m.texts, key));
  const bar = (x, y, wide, high, color) => { ctx.fillStyle = color; ctx.fillRect(x, y, wide, high); };
  const { trace } = scene;
  const { runs, passed, expected } = trace;
  const shown = runs.slice(0, ROWS.most);
  const orders = Object.keys(expected.orders).sort().slice(0, COLUMN.most);
  const every = Object.keys(expected.orders).length;
  label_(ctx, `${several(runs.length, 'run', 'runs')} of one task; passed by the steps: ${passed.steps}; by the state at the end: ${passed.state}`, X_NOTE, 30, INK, 13);
  label_(ctx, `a row for each run, and a box for each of its calls; on the right, the state that the calls leave${every > COLUMN.most ? ` (${COLUMN.most} of ${every} orders)` : ''}`, X_NOTE, 50, DIM);

  // The calls of a row: a box for each, and a count of those that the row has no room for. Each box drops into its
  // place with its text as it fades in, `comeOf(at)` of the way there.
  const callsOf = (calls, place, upTo, comeOf) => {
    calls.slice(0, Math.min(upTo, ROWS.calls)).forEach((call, at) => {
      const reads = call[0] === 'lookup', come = comeOf(at), lift = away(come);
      ctx.globalAlpha = come;
      bar(BOX.left + at * BOX.pitch, yOfRow(place) - BOX.up - lift, BOX.wide, BOX.high, reads ? READ : TRACK);
      label_(ctx, boxText(call), BOX.left + at * BOX.pitch + BOX.wide / 2, yOfRow(place) - lift, reads ? DIM : INK, 10.5, 'center');
      ctx.globalAlpha = 1;
    });
  };
  // The state of a row: a cell for each order and one for the emails; red where it is not what the reference leaves.
  // The cells of a row drop into their places together.
  const stateOf = (state, place, own, come) => {
    orders.forEach((order, at) => drop(come, state.orders[order], COLUMN.orders + at * COLUMN.pitch, yOfRow(place), own ? INK : (state.orders[order] === expected.orders[order] ? DIM : RED)));
    drop(come, emailsText(state), COLUMN.emails, yOfRow(place), own ? INK : (equal(state.emails, expected.emails) ? DIM : RED));
  };

  // The reference: its name and the head of the boxes come with its first call.
  if (scene.reference > 0) {
    drop(got(m.calls, 0), 'reference', X_NOTE, yOfRow(0), INK);
    drop(got(m.calls, 0), 'calls', BOX.left, COLUMN.head, DIM);
    callsOf(trace.reference, 0, scene.reference, (at) => got(m.calls, at));
  }
  // The runs: a row drops in as a whole, its name, its boxes, and the count of those it has no room for.
  shown.slice(0, scene.runs).forEach((run, at) => {
    const come = got(m.rows, at);
    drop(come, run.name, X_NOTE, yOfRow(at + 1), INK);
    callsOf(run.calls, at + 1, run.calls.length, () => come);
    if (run.calls.length > ROWS.calls) drop(come, `and ${several(run.calls.length - ROWS.calls, 'call', 'calls')} more`, BOX.left, yOfRow(at + 1) + BOX.under, DIM, 9);
  });
  if (scene.runs > 0 && runs.length > ROWS.most) drop(got(m.rows, 0), `and ${several(runs.length - ROWS.most, 'run', 'runs')} more`, X_NOTE, yOfRow(ROWS.most + 1), DIM);

  // By the steps: the head comes with the first verdict.
  if (scene.stepped > 0) drop(got(m.stepped, 0), 'steps', COLUMN.steps, COLUMN.head, DIM);
  shown.slice(0, scene.stepped).forEach((run, at) => drop(got(m.stepped, at), run.steps ? 'pass' : 'fail', COLUMN.steps, yOfRow(at + 1), run.steps ? GREEN : RED));

  // The states: the heads of the cells come with the state of the reference.
  if (scene.states > 0) {
    orders.forEach((order, at) => drop(got(m.states, 0), order, COLUMN.orders + at * COLUMN.pitch, COLUMN.head, DIM));
    drop(got(m.states, 0), 'emails', COLUMN.emails, COLUMN.head, DIM);
    stateOf(expected, 0, true, got(m.states, 0));
  }
  shown.slice(0, Math.max(0, scene.states - 1)).forEach((run, at) => stateOf(run.state, at + 1, false, got(m.states, at + 1)));

  // By the state: the head comes with the first verdict.
  if (scene.stated > 0) drop(got(m.stated, 0), 'state', COLUMN.state, COLUMN.head, DIM);
  shown.slice(0, scene.stated).forEach((run, at) => drop(got(m.stated, at), run.same ? 'pass' : 'fail', COLUMN.state, yOfRow(at + 1), run.same ? GREEN : RED));

  // A mark before a run that fails by its steps and leaves the state of the reference. It grows down from its top as
  // it fades in.
  if (scene.marks > 0) {
    const grown = got(m.texts, 'marks');
    ctx.globalAlpha = grown;
    shown.forEach((run, at) => { if (run.same && !run.steps) bar(X_NOTE - COLUMN.mark, yOfRow(at + 1) - 10, 4, 12 * (grown === 1 ? 1 : ease(grown)), INK); });
    ctx.globalAlpha = 1;
  }

  // The practice variation.
  say(scene.practice, PRACTICE, X_NOTE, 364 + rise('practice'), AMBER);

  const [shippedText, ruleText, practiceText] = linesOf(trace);
  say(scene.shippedLine, shippedText, X_NOTE, 386 + rise('shippedLine'), RED);
  say(scene.ruleLine, ruleText, X_NOTE, 404 + rise('ruleLine'), GREEN);
  say(scene.practiceLine, practiceText, X_NOTE, 422 + rise('practiceLine'), AMBER);

  // The key.
  bar(29, 442, 16, 10, READ);
  label_(ctx, 'a call that only reads', 52, 451);
  bar(228, 442, 16, 10, RED);
  label_(ctx, 'not what the reference leaves', 251, 451);
  bar(478, 441, 4, 12, INK);
  label_(ctx, 'fails only by its steps', 489, 451);
  bar(778, 444, 18, 6, AMBER);
  label_(ctx, 'practice', 803, 451);

  // The rings, last, over everything: each closes in on its part, and fades once it has made its point.
  for (const ring of m.rings) {
    const edge = boxOf(ctx, ring);
    const out = CLOSE_IN * (1 - ease(ring.close));
    ctx.globalAlpha = 1 - ring.gone;
    ctx.strokeStyle = ring.color;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.rect(edge[0] - out, edge[1] - out, edge[2] + 2 * out, edge[3] + 2 * out);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.lineWidth = 1;
}
