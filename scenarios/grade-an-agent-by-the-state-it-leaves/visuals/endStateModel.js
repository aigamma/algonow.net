// The lesson's animation, without a DOM: the same tools, replay, by_steps,
// by_state, and differences as solution.py (and both versions of comparable
// of the practice variation), run on the same task and runs
// (python/fixtures/runs.json), recorded as a trace, laid out on a
// reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which
// the Python suite derives from the real functions, so the picture cannot
// drift.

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
  const rows = Math.min(trace.runs.length, ROWS.most);
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace, data,
    // The calls of the reference come in one after another.
    reference: Math.ceil(state('start', 0.4, 1.8) * Math.min(trace.reference.length, ROWS.calls)),
    // The runs come in row by row.
    runs: Math.ceil(state('runs', 0.4, 2.6) * rows),
    // The verdicts by the steps, row by row.
    stepped: Math.ceil(state('shipped', 0.4, 1.6) * rows),
    shippedLine: state('shipped', 2.4, 0.5),
    // The states: that of the reference first, and then one for every run.
    states: Math.ceil(state('replay', 0.4, 2.8) * (rows + 1)),
    // The verdicts by the state, row by row.
    stated: Math.ceil(state('rule', 0.4, 1.6) * rows),
    ruleLine: state('rule', 2.4, 0.5),
    // A mark before the runs that only the state passes.
    marks: state('result', 0.5, 0.5),
    practice: state('practice', 0.4, 0.5),
    practiceLine: state('practice', 2.6, 0.5),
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
  const bar = (x, y, wide, high, color) => { ctx.fillStyle = color; ctx.fillRect(x, y, wide, high); };
  const { trace } = scene;
  const { runs, passed, practice, expected } = trace;
  const shown = runs.slice(0, ROWS.most);
  const orders = Object.keys(expected.orders).sort().slice(0, COLUMN.most);
  const every = Object.keys(expected.orders).length;
  label_(ctx, `${several(runs.length, 'run', 'runs')} of one task; passed by the steps: ${passed.steps}; by the state at the end: ${passed.state}`, X_NOTE, 30, INK, 13);
  label_(ctx, `a row for each run, and a box for each of its calls; on the right, the state that the calls leave${every > COLUMN.most ? ` (${COLUMN.most} of ${every} orders)` : ''}`, X_NOTE, 50, DIM);

  // The calls of a row: a box for each, and a count of those that the row has no room for.
  const callsOf = (calls, place, upTo) => {
    calls.slice(0, Math.min(upTo, ROWS.calls)).forEach((call, at) => {
      const reads = call[0] === 'lookup';
      bar(BOX.left + at * BOX.pitch, yOfRow(place) - BOX.up, BOX.wide, BOX.high, reads ? READ : TRACK);
      label_(ctx, boxText(call), BOX.left + at * BOX.pitch + BOX.wide / 2, yOfRow(place), reads ? DIM : INK, 10.5, 'center');
    });
  };
  // The state of a row: a cell for each order and one for the emails; red where it is not what the reference leaves.
  const stateOf = (state, place, own) => {
    orders.forEach((order, at) => label_(ctx, state.orders[order], COLUMN.orders + at * COLUMN.pitch, yOfRow(place), own ? INK : (state.orders[order] === expected.orders[order] ? DIM : RED)));
    label_(ctx, emailsText(state), COLUMN.emails, yOfRow(place), own ? INK : (equal(state.emails, expected.emails) ? DIM : RED));
  };

  // The reference.
  if (scene.reference > 0) {
    label_(ctx, 'reference', X_NOTE, yOfRow(0), INK);
    label_(ctx, 'calls', BOX.left, COLUMN.head, DIM);
    callsOf(trace.reference, 0, scene.reference);
  }
  // The runs.
  shown.slice(0, scene.runs).forEach((run, at) => {
    label_(ctx, run.name, X_NOTE, yOfRow(at + 1), INK);
    callsOf(run.calls, at + 1, run.calls.length);
    if (run.calls.length > ROWS.calls) label_(ctx, `and ${several(run.calls.length - ROWS.calls, 'call', 'calls')} more`, BOX.left, yOfRow(at + 1) + BOX.under, DIM, 9);
  });
  if (scene.runs > 0 && runs.length > ROWS.most) label_(ctx, `and ${several(runs.length - ROWS.most, 'run', 'runs')} more`, X_NOTE, yOfRow(ROWS.most + 1), DIM);

  // By the steps.
  if (scene.stepped > 0) label_(ctx, 'steps', COLUMN.steps, COLUMN.head, DIM);
  shown.slice(0, scene.stepped).forEach((run, at) => label_(ctx, run.steps ? 'pass' : 'fail', COLUMN.steps, yOfRow(at + 1), run.steps ? GREEN : RED));

  // The states.
  if (scene.states > 0) {
    orders.forEach((order, at) => label_(ctx, order, COLUMN.orders + at * COLUMN.pitch, COLUMN.head, DIM));
    label_(ctx, 'emails', COLUMN.emails, COLUMN.head, DIM);
    stateOf(expected, 0, true);
  }
  shown.slice(0, Math.max(0, scene.states - 1)).forEach((run, at) => stateOf(run.state, at + 1, false));

  // By the state.
  if (scene.stated > 0) label_(ctx, 'state', COLUMN.state, COLUMN.head, DIM);
  shown.slice(0, scene.stated).forEach((run, at) => label_(ctx, run.same ? 'pass' : 'fail', COLUMN.state, yOfRow(at + 1), run.same ? GREEN : RED));

  // A mark before a run that fails by its steps and leaves the state of the reference.
  if (scene.marks > 0) shown.forEach((run, at) => { if (run.same && !run.steps) bar(X_NOTE - COLUMN.mark, yOfRow(at + 1) - 10, 4, 12, INK); });

  // The practice variation.
  say(scene.practice, 'practice: the agent writes a note in its own words; compare how many notes an order has', X_NOTE, 364, AMBER);

  const count = (pairs) => pairs.filter((pair) => pair[1]).length;
  const saved = rescued(trace).length;
  say(scene.shippedLine, `as shipped: ${passed.steps} of ${several(runs.length, 'run', 'runs')} passed, by having the calls of the reference`, X_NOTE, 386, RED);
  say(scene.ruleLine, `by the state: ${passed.state} of ${several(runs.length, 'run', 'runs')} passed; ${saved} of them failed by ${saved === 1 ? 'its' : 'their'} steps`, X_NOTE, 404, GREEN);
  say(scene.practiceLine, `practice: ${count(practice.answer)} of ${several(practice.answer.length, 'run', 'runs')} passed with the notes compared by their number, and ${count(practice.shipped)} word for word`, X_NOTE, 422, AMBER);

  // The key.
  bar(29, 442, 16, 10, READ);
  label_(ctx, 'a call that only reads', 52, 451);
  bar(228, 442, 16, 10, RED);
  label_(ctx, 'not what the reference leaves', 251, 451);
  bar(478, 441, 4, 12, INK);
  label_(ctx, 'fails only by its steps', 489, 451);
  bar(778, 444, 18, 6, AMBER);
  label_(ctx, 'practice', 803, 451);
}
