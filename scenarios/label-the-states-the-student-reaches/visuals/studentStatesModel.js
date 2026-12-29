// The lesson's animation, without a DOM: the same teacher, step,
// shown_by_teacher, run, reached, with_labels, and summed as solution.py
// (and both versions of to_ask of the practice variation), run on the same
// ten tasks and five slips (python/fixtures/tasks.json), recorded as a
// trace, laid out on a reading-pace timeline, and turned into a drawable
// scene for any moment. Tests compare the trace with
// python/fixtures/expected-trace.json, which the Python suite derives from
// the real functions, so the picture cannot drift.

import { ease, ramp } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it
// In motion a part comes DROP px into its place, a box grows from its left over 0.2 seconds, the boxes of a run
// 0.1 seconds apart, and a ring closes in on its part from CLOSE_IN px out: 0.3 seconds to close, and 0.4 to fade
// once it has closed.
export const DROP = 8, CLOSE_IN = 6;
const RING_CLOSE = 0.3, RING_FADE = 0.4, COME = 0.4, GROW = 0.2, PACE = 0.1;

// A state is a pair of a stage and the wrong move that was made there, or '' when none was. A table of moves is a
// Map from the two parts of a state, joined, to a move.
export const keyOf = (state) => `${state[0]}|${state[1]}`;
// teacher: the right move of a stage, and a recap after any wrong move.
export const teacher = (data, state) => (state[1] ? 'recap' : data.right[state[0]]);
// step: the right move leads one stage on; any other move is remembered by the state until a recap.
export function step(data, state, move) {
  const [stage, wrong] = state;
  if (wrong) return move === 'recap' ? [stage, ''] : state;
  return move === data.right[stage] ? [data.next[stage], ''] : [stage, move];
}
// shown_by_teacher: for every state in the teacher's own runs, the move that the teacher made.
export function shownByTeacher(data) {
  const table = new Map();
  for (let task = 0; task < data.tasks.length; task += 1) {
    let state = ['start', ''];
    for (let count = 0; count < data.limit && state[0] !== 'done'; count += 1) {
      table.set(keyOf(state), teacher(data, state));
      state = step(data, state, teacher(data, state));
    }
  }
  return table;
}
// The wrong move that the student makes at a move of a task, if it slips there.
export const slipAt = (data, task, count) => { const found = data.slips.find((slip) => slip[0] === task && slip[1] === count); return found ? found[2] : null; };
// run: one task done by the student, which is a table of moves.
export function run(data, table, task) {
  let state = ['start', ''];
  const states = [];
  for (let count = 0; count < data.limit; count += 1) {
    if (state[0] === 'done') return { done: true, moves: count, states };
    states.push(state);
    const slip = slipAt(data, task, count);
    state = step(data, state, slip === null ? (table.has(keyOf(state)) ? table.get(keyOf(state)) : data.fallback) : slip);
  }
  return { done: state[0] === 'done', moves: data.limit, states };
}
// The order of states: by the stage, and then by the wrong move.
export const inOrder = (one, two) => (one[0] < two[0] ? -1 : (one[0] > two[0] ? 1 : (one[1] < two[1] ? -1 : (one[1] > two[1] ? 1 : 0))));
// reached: the states that the student was in and the table has no row for, in a steady order.
export function reached(data, table) {
  const found = new Map();
  for (const task of data.tasks) for (const state of run(data, table, task).states) if (!table.has(keyOf(state))) found.set(keyOf(state), state);
  return [...found.values()].sort(inOrder);
}
// with_labels: a copy of the table with the move of the teacher for each of the states.
export function withLabels(data, table, states) {
  const larger = new Map(table);
  for (const state of states) larger.set(keyOf(state), teacher(data, state));
  return larger;
}
// summed: the tasks that were done, and the moves that all tasks took.
export function summed(data, table) {
  let done = 0, moves = 0;
  for (const task of data.tasks) { const played = run(data, table, task); done += played.done ? 1 : 0; moves += played.moves; }
  return { done, moves };
}
// to_ask of the practice variation: as the file ships, the new states in the order of their names; in the answer,
// the ones in which the most tasks were lost first. No more of them than the budget.
export function toAsk(data, table, budget, how) {
  if (how === 'shipped') return reached(data, table).slice(0, budget);
  const lost = new Map();
  for (const task of data.tasks) {
    const seen = new Map(run(data, table, task).states.map((state) => [keyOf(state), state]));
    for (const [key, state] of seen) if (!table.has(key)) lost.set(key, { state, count: (lost.has(key) ? lost.get(key).count : 0) + 1 });
  }
  return [...lost.values()].sort((one, two) => two.count - one.count || inOrder(one.state, two.state)).slice(0, budget).map((entry) => entry.state);
}

// The states that the practice variation has room for.
export const ROOM = 2;

export function buildTrace(data) {
  const shipped = shownByTeacher(data);
  const asked = reached(data, shipped);
  const ruled = withLabels(data, shipped, asked);
  const played = (table) => ({ rows: data.tasks.map((task) => ({ task, ...run(data, table, task) })), ...summed(data, table), table: table.size });
  const practice = (how) => {
    const table = shownByTeacher(data.practice);
    const chosen = toAsk(data.practice, table, ROOM, how);
    return { asked: chosen, done: summed(data.practice, withLabels(data.practice, table, chosen)).done, tasks: data.practice.tasks.length };
  };
  return { shown: [...shipped.keys()].map((key) => key.split('|')).sort(inOrder), teacher: data.tasks.length * Object.keys(data.right).length, shipped: played(shipped), asked, rule: played(ruled), next: reached(data, ruled),
    practice: { shipped: practice('shipped'), answer: practice('answer') } };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The tasks as far as the student copies the teacher, what follows a
// slip, the result that shipped, the states that the teacher is asked about, the tasks with those rows, their
// result, and the practice variation.
const DURATION = { start: 4.4, lost: 4.2, shipped: 4.2, asked: 4.4, rule: 4.4, result: 4.2, practice: 4.2 };
export const several = (count, single, many) => (count === 1 ? `1 ${single}` : `${count} ${many}`);
export const all = (names) => (names.length < 3 ? names.join(' and ') : `${names.slice(0, -1).join(', ')}, and ${names[names.length - 1]}`);
// A state in words: the stage, and the wrong move after which the student is there.
export const named = (state) => (state[1] ? `${state[0]} after ${state[1]}` : state[0]);

export function buildTimeline(trace, data) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { shipped, rule, asked, practice } = trace;
  const tasks = shipped.rows.length, stages = Object.keys(data.right).length;
  const slipped = shipped.rows.filter((row) => row.states.some((state) => state[1])).length;
  const undone = tasks - shipped.done, more = rule.moves - trace.teacher;
  // What becomes of the tasks in which the student slips, as it shipped.
  const fate = undone === slipped ? `${slipped === 1 ? 'the task is' : 'these tasks are'} never done` : (undone ? `${several(undone, 'task is', 'tasks are')} never done` : 'here that happens to lead back, so every task is done all the same');
  push('start', tasks
    ? `Orbit distills a refund assistant. The teacher's ${several(tasks, 'run shows', 'runs show')} ${several(trace.shown.length, 'state', 'states')}, and the student copies the move of the teacher in each. ${stages <= data.limit ? `A task with no slip is done in ${several(stages, 'move', 'moves')}.` : `A task needs ${several(stages, 'move', 'moves')} and may take ${data.limit}, so none can be done.`}`
    : 'Orbit distills a refund assistant. Here there is no task, so the teacher shows nothing and the student has nothing to copy.');
  push('lost', slipped
    ? `In ${slipped} of the ${tasks} tasks the student slips. Then it is in a state that no run of the teacher shows. It does what it knows there, ${data.fallback}, and ${fate}.`
    : (tasks ? `The student does not slip in ${tasks === 1 ? 'this task' : `these ${tasks} tasks`}, so it is never in a state that the teacher has not shown.` : 'With no task there is no slip either.'));
  push('shipped', tasks
    ? `As shipped, ${shipped.done} of ${tasks} tasks are done. More runs of the teacher add no row: the teacher never slips, so every run shows the same ${several(trace.shown.length, 'state', 'states')}.`
    : 'As shipped, there is nothing to count.');
  push('asked', asked.length
    ? `With the rule, the student is run, and the states that it reached and has no row for are collected: ${asked.length} here. The teacher is asked for its move in each, and that move is a recap.`
    : 'With the rule, the student is run, and the states that it reached and has no row for are collected. Here there is none, and nothing is asked.');
  push('rule', asked.length
    ? `The student is trained again, with ${several(asked.length, 'row', 'rows')} more. Now a slip leads to a state that it has a row for: it recaps, and goes on.`
    : 'The table stays as it is, and so do the runs of the student.');
  // What is left after the round: states that are new once more, or tasks that ran out of moves.
  const left = trace.next.length
    ? ` ${several(trace.next.length, 'state is', 'states are')} new once more: with more rows the student gets further, and slips where it has not been before. That is the next round.`
    : (rule.done < tasks ? ` The others ran out of moves: a task may take ${data.limit}.` : (more > 0 ? ` The ${more} more are the slips and the recaps after them.` : ''));
  push('result', tasks ? `With the rule, ${rule.done} of ${tasks} tasks are done in ${several(rule.moves, 'move', 'moves')}, where the teacher needs ${trace.teacher}.${left}` : 'With the rule, there is nothing to count either.');
  push('practice', `Practice variation: the teacher can be asked about ${ROOM} states only. ${practice.answer.done === practice.shipped.done
    ? `Here both ways of choosing them get ${practice.answer.done} of ${practice.answer.tasks} tasks done.`
    : `With the ones in which the most tasks were lost, ${practice.answer.done} of ${practice.answer.tasks} tasks are done, and with the first ones in the order of their names ${practice.shipped.done}.`}`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

// The lines under the grids that a ring points into, each in pieces: the rows of the table as shipped (the count, and
// the rest); the result as shipped (what comes before the tasks done, the tasks done, what comes between, and the same
// states); the result of the rule (what comes before the tasks done, the tasks done, a comma, the moves, a blank, and
// what the teacher needs); and the result of the practice variation (what comes before the tasks done with the
// answer, those, what comes between, and the tasks done in the order of the names).
export const PRACTICE_SAID = 'practice: with room for few states, ';
export const PRACTICE_FIRST = 'the ones in which the most tasks were lost come first';
export function linesOf(trace) {
  const { shipped, rule, practice } = trace;
  const tasks = shipped.rows.length;
  return {
    rows: [several(shipped.table, 'row', 'rows'), ', from the runs of the teacher'],
    shipped: ['as shipped: ', `${shipped.done} of ${tasks} tasks done`, '; more runs of the teacher show ', `the same ${several(trace.shown.length, 'state', 'states')}`],
    rule: ['with the rule: ', `${rule.done} of ${tasks} tasks done`, ', in ', several(rule.moves, 'move', 'moves'), ' where ', `the teacher needs ${trace.teacher}`],
    practice: ['practice: ', `${practice.answer.done} of ${practice.answer.tasks} tasks done`, ` with room for ${ROOM} states; `, `in the order of their names, ${practice.shipped.done}`],
  };
}
// Where the box of a state stands in a run: its move in the first row whose run is in that state.
export function firstBoxOf(part, state) {
  const place = part.rows.findIndex((row) => row.states.some((other) => other[0] === state[0] && other[1] === state[1]));
  return [place, part.rows[place].states.findIndex((other) => other[0] === state[0] && other[1] === state[1])];
}
// The boxes of each row that stand in a state that the table has no row for: the first such move, and how many.
export const stuckOf = (part, known) => part.rows.map((row) => {
  const moves = row.states.map((state, move) => (state[1] && !known.some((other) => other[0] === state[0] && other[1] === state[1]) ? move : -1)).filter((move) => move >= 0);
  return moves.length ? [moves[0], moves.length] : null;
});

// The drawable state at `elapsed` seconds: how much of each part is drawn, the caption, and the motion: how far each
// part has come, and the rings.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf(kind) ? 1 : (beatIndex === indexOf(kind) ? ramp(local, from, duration) : 0));
  const { shipped, rule, asked } = trace;
  const tasks = shipped.rows.length;
  const shippedLine = state('shipped', 0.6, 0.5), askedLine = state('asked', 0.6, 0.5), ruleLine = state('result', 0.6, 0.5);
  const practice = state('practice', 0.4, 0.5), practiceLine = state('practice', 2.6, 0.5);

  // In motion. Each task comes at the moment that it is counted in: its number drops into its place, and its boxes grow
  // in one after another from the left, as the student makes its moves, and so does the box that ends a task that is
  // done. After a slip each box of a state that the student has no row for grows in as it is counted in. The marks
  // under the states that the teacher is asked about grow in one after another, and each head drops in with its grid.
  // The boxes of a run come PACE seconds apart, or closer when a task may take many moves, so that every run is in
  // well before its step ends.
  const pace = Math.min(PACE, 0.8 / Math.max(1, data.limit));
  const runsOf = (kind, base, span) => Array.from({ length: tasks }, (unused, place) => Array.from({ length: data.limit + 1 }, (none, move) => state(kind, base + span * place / tasks + pace * move, GROW)));
  const coming = (kind, base, span) => Array.from({ length: tasks }, (unused, place) => state(kind, base + span * place / tasks, COME));
  const motion = { shippedRuns: runsOf('start', 0.3, 2.6), shippedIds: coming('start', 0.3, 2.6), lost: Array.from({ length: data.limit }, (unused, k) => state('lost', 0.4 + 2.6 * k / data.limit, GROW)),
    marks: asked.map((one, k) => state('asked', 0.6 + Math.min(0.2, 0.8 / Math.max(1, asked.length - 1)) * k, COME)), ruleRuns: runsOf('rule', 0.4, 2.8), ruleIds: coming('rule', 0.4, 2.8),
    heads: { shipped: state('start', 0.3, COME), rule: state('rule', 0.4, COME) }, texts: { shippedLine, askedLine, ruleLine, practice, practiceLine } };

  // The rings: each closes in on a part that its step points at, and is gone before the step ends.
  const rings = [];
  const ringOn = (spec, color, kind, start) => {
    if (beatIndex !== indexOf(kind)) return;
    const close = ramp(local, start, RING_CLOSE), gone = ramp(local, start + 0.35, RING_FADE);
    if (close > 0 && gone < 1) rings.push({ ...spec, color, close, gone });
  };
  const part = (x, y, before, text) => ({ x, y, before, text, pad: 2 });
  const boxes = (x, y, wide) => ({ box: [x, y, wide, GRID.high], pad: 2 });
  // Several rings one after another over a window of `span` seconds.
  const spread = (from, span, k, count) => from + span * k / Math.max(1, count - 1);
  const lines = linesOf(trace);
  // The first task: the moves on the way of the teacher, and the box that ends it if it is done.
  if (tasks) {
    const first = shipped.rows[0], way = first.states.findIndex((one) => one[1]), moves = way < 0 ? first.states.length : way;
    if (moves) ringOn(boxes(GRID.shipped, yOfTask(0), moves * GRID.pitch - (GRID.pitch - GRID.wide)), INK, 'start', 3.0);
    if (first.done) ringOn(boxes(xOfMove(GRID.shipped, first.moves), yOfTask(0), 8), GREEN, 'start', 3.4);
  }
  // After a slip: the boxes of each task that stand in a state that the student has no row for, one task after another.
  const stuck = stuckOf(shipped, []).map((found, place) => [found, place]).filter(([found]) => found);
  stuck.forEach(([[move, count], place], k) => ringOn(boxes(xOfMove(GRID.shipped, move), yOfTask(place), count * GRID.pitch - (GRID.pitch - GRID.wide)), RED, 'lost', spread(2.5, 0.8, k, stuck.length)));
  // As shipped: the rows of the table, the tasks done, and the states that every run of the teacher shows.
  ringOn(part(GRID.shipped, TEXT.rows, '', lines.rows[0]), INK, 'shipped', 1.3);
  ringOn(part(X_NOTE, 386, lines.shipped[0], lines.shipped[1]), RED, 'shipped', 1.9);
  ringOn(part(X_NOTE, 386, lines.shipped.slice(0, 3).join(''), lines.shipped[3]), INK, 'shipped', 2.5);
  // The states that the teacher is asked about, one after another: the first box of each, and its name.
  asked.forEach((one, k) => {
    const [place, move] = firstBoxOf(shipped, one), at = 1.6 + Math.min(0.5, 1 / Math.max(1, asked.length - 1)) * k;
    ringOn(boxes(xOfMove(GRID.shipped, move), yOfTask(place), GRID.wide), INK, 'asked', at);
    ringOn(part(X_NOTE, TEXT.asked, `asked: ${asked.slice(0, k).map((other) => `${named(other)}, `).join('')}`, named(one)), INK, 'asked', at);
  });
  // With the rule: each box of a state after a slip that the student now has a row for, as it has grown in.
  rule.rows.forEach((row, place) => row.states.forEach((one, move) => {
    if (one[1] && asked.some((other) => other[0] === one[0] && other[1] === one[1])) ringOn(boxes(xOfMove(GRID.rule, move), yOfTask(place), GRID.wide), GREEN, 'rule', Math.min(3.6, 0.4 + 2.8 * place / tasks + pace * move + GROW));
  }));
  // The result of the rule: the tasks done, the moves, and what the teacher needs.
  ringOn(part(X_NOTE, 404, lines.rule[0], lines.rule[1]), GREEN, 'result', 1.3);
  ringOn(part(X_NOTE, 404, lines.rule.slice(0, 3).join(''), lines.rule[3]), INK, 'result', 1.9);
  ringOn(part(X_NOTE, 404, lines.rule.slice(0, 5).join(''), lines.rule[5]), INK, 'result', 2.5);
  // The practice variation: which states come first, and the tasks done each way.
  ringOn(part(X_NOTE, TEXT.call, PRACTICE_SAID, PRACTICE_FIRST), AMBER, 'practice', 1.2);
  ringOn(part(X_NOTE, 422, lines.practice[0], lines.practice[1]), AMBER, 'practice', 3.0);
  ringOn(part(X_NOTE, 422, lines.practice.slice(0, 3).join(''), lines.practice[3]), AMBER, 'practice', 3.4);

  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace, data,
    // The tasks come in one after another, as far as the student is on the way of the teacher.
    rows: Math.ceil(state('start', 0.3, 2.6) * tasks),
    // After a slip the student stays where it is: its moves there come in one after another.
    lost: Math.ceil(state('lost', 0.4, 2.6) * data.limit),
    shippedLine,
    // The states that the teacher is asked about are marked and named.
    asked: askedLine,
    // The tasks once more, with the rows that the teacher added.
    again: Math.ceil(state('rule', 0.4, 2.8) * rule.rows.length),
    ruleLine,
    practice,
    practiceLine,
    finished,
    motion: { ...motion, rings } };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', TRACK = '#33405c';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
// Two grids, one as the student shipped and one with the rule: a row for each task and a box for each move. A box
// is dark while the student is on the way of the teacher, red in a state it has no row for, and light in a state
// after a slip that it has a row for. A green box ends a task that is done.
export const X_NOTE = 28, GRID = { top: 92, row: 20, high: 14, pitch: 30, wide: 26, shipped: 150, rule: 540 }, TEXT = { head: 78, rows: 306, asked: 330, call: 364 };
// Where the box of a move stands, and the row of a task.
export const xOfMove = (left, count) => left + count * GRID.pitch;
export const yOfTask = (place) => GRID.top + place * GRID.row;

// What a picture at rest is drawn with: no motion, every part in its place.
const REST = { rings: [], shippedRuns: [], shippedIds: [], lost: [], marks: [], ruleRuns: [], ruleIds: [], heads: {}, texts: {} };
const got = (list, key) => (list === undefined || list[key] === undefined ? 1 : list[key]);
const away = (progress) => DROP * (1 - ease(progress));
export const CHAR = 6.3;
// The width of a text under the grids: measured by the canvas in its size where it can measure, and counted in signs
// where it cannot.
export const widthOf = (ctx, text) => { ctx.font = `10.5px ${MONO}`; return ctx.measureText(text)?.width ?? [...text].length * CHAR; };
// The box of a ring, `pad` px out: around boxes of a grid, or around a part of a text, from the left of its first sign
// to the right of its last, and from its top to its foot.
function boxOf(ctx, ring) {
  if (ring.box) return [ring.box[0] - ring.pad, ring.box[1] - ring.pad, ring.box[2] + 2 * ring.pad, ring.box[3] + 2 * ring.pad];
  const left = ring.x + widthOf(ctx, ring.before);
  return [left - ring.pad, ring.y - 9 - ring.pad, widthOf(ctx, ring.text) + 2 * ring.pad, 11 + 2 * ring.pad];
}

function label_(ctx, text, x, y, color = DIM, size = 10.5, align = 'left') {
  ctx.font = `${size}px ${MONO}`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

export function drawScene(ctx, scene) {
  const m = scene.motion || REST;
  const off = (key) => away(got(m.texts, key));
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
  // A box that grows from its left: as wide as it has grown.
  const grown = (progress, x, y, wide, high, color) => { if (progress > 0) bar(x, y, wide * ease(progress), high, color); };
  const { trace, data } = scene;
  const { shipped, rule, asked, practice } = trace;
  const tasks = shipped.rows.length;
  label_(ctx, `${several(tasks, 'task', 'tasks')} done by the student: what happens after a slip?`, X_NOTE, 30, INK, 13);
  label_(ctx, 'a row for each task and a box for each move; a red box is a state that the student has no row for', X_NOTE, 50, DIM);

  // One grid: the rows that are drawn, each as far as it may go. In motion the number of a task drops into its place,
  // and its boxes grow in one after another; a box of a state without a row that comes after a slip grows in as it is
  // counted in, when `lostIn` is given.
  const grid = (left, part, count, lostMoves, known, runs, ids, lostIn) => {
    part.rows.slice(0, count).forEach((row, place) => {
      const y = yOfTask(place), came = got(ids, place), run_ = runs[place];
      say(came, String(row.task), left - 12, y + 11 - away(came), DIM, 10.5, 'right');
      let stuck = 0;
      row.states.forEach((state, move) => {
        // A state after a slip that has no row: only as many of these boxes as the scene has reached.
        const lost = Boolean(state[1]), bare = lost && !known.some((other) => other[0] === state[0] && other[1] === state[1]);
        if (bare) { stuck += 1; if (stuck > lostMoves) return; }
        grown(bare && lostIn ? got(lostIn, stuck - 1) : got(run_, move), xOfMove(left, move), y, GRID.wide, GRID.high, bare ? RED : (lost ? DIM : TRACK));
      });
      if (row.done) grown(got(run_, row.moves), xOfMove(left, row.moves), y, 8, GRID.high, GREEN);
    });
  };
  const head = (progress, text, x) => say(progress, text, x, TEXT.head - away(progress), INK);
  if (scene.rows > 0) head(got(m.heads, 'shipped'), 'as shipped', GRID.shipped);
  grid(GRID.shipped, shipped, scene.rows, scene.lost, [], m.shippedRuns, m.shippedIds, m.lost);
  if (scene.again > 0) head(got(m.heads, 'rule'), 'with the rule', GRID.rule);
  grid(GRID.rule, rule, scene.again, data.limit, asked, m.ruleRuns, m.ruleIds);

  // The rows of the two tables, under the grids. In motion each rises into its place as it fades in.
  const lines = linesOf(trace);
  say(scene.shippedLine, lines.rows.join(''), GRID.shipped, TEXT.rows + off('shippedLine'), DIM);
  const ruled = scene.again > 0 ? got(m.heads, 'rule') : 0;
  say(ruled, asked.length ? `${several(rule.table, 'row', 'rows')}: ${asked.length} more, at states that the student reached` : `${several(rule.table, 'row', 'rows')}: there was nothing to add`, GRID.rule, TEXT.rows + away(ruled), DIM);
  // The states that the teacher is asked about: a mark under the first box of each, and their names. In motion each
  // mark grows from its left, one after another.
  if (scene.asked > 0) {
    asked.forEach((state, k) => {
      const [place, move] = firstBoxOf(shipped, state);
      grown(got(m.marks, k), xOfMove(GRID.shipped, move), yOfTask(place) + GRID.high + 1, GRID.wide, 2, INK);
    });
  }
  say(scene.asked, asked.length ? `asked: ${asked.map(named).join(', ')}` : 'asked: nothing, for no state is new', X_NOTE, TEXT.asked + off('askedLine'), INK);

  // The practice variation.
  say(scene.practice, `${PRACTICE_SAID}${PRACTICE_FIRST}`, X_NOTE, TEXT.call + off('practice'), AMBER);

  say(scene.shippedLine, lines.shipped.join(''), X_NOTE, 386 + off('shippedLine'), RED);
  say(scene.ruleLine, lines.rule.join(''), X_NOTE, 404 + off('ruleLine'), GREEN);
  say(scene.practiceLine, lines.practice.join(''), X_NOTE, 422 + off('practiceLine'), AMBER);

  // The key.
  bar(29, 442, 16, 10, TRACK);
  label_(ctx, 'on the way of the teacher', 52, 451);
  bar(248, 442, 16, 10, RED);
  label_(ctx, 'no row for this state', 271, 451);
  bar(440, 442, 16, 10, DIM);
  label_(ctx, 'after a slip, with a row', 463, 451);
  bar(650, 442, 8, 10, GREEN);
  label_(ctx, 'done', 665, 451);
  bar(778, 444, 18, 6, AMBER);
  label_(ctx, 'practice', 803, 451);

  // The rings, over everything: each closes in on its part from a little way out, and fades once it has closed.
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
