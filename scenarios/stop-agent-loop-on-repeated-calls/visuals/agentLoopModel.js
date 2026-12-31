// The lesson's animation, without a DOM: the same tools, stand-in model,
// run_until_answer, and run_agent as solution.py (and the practice answer's
// run_agent_with_warning), run on the same data (python/fixtures/agent.json),
// recorded as a trace, laid out on a reading-pace timeline, and turned into a
// drawable scene for any moment. Tests compare the trace with
// python/fixtures/expected-trace.json, which the Python suite derives from the
// real functions, so the picture cannot drift.

import { ease, lerp, ramp } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// The two tools of solution.py, over the same inline data. Each takes the dictionary of its arguments. An order is
// looked up among the store's own orders, as Python's dict.get looks it up, so that an order named constructor is
// not found either. A question is always one that the index lists, as the limits below ask.
export function toolsFor(data) {
  return {
    find_orders: ({ email }) => data.index[email] ?? [],
    get_order: ({ order }) => (Object.hasOwn(data.orders, order) ? data.orders[order] : 'not found'),
  };
}

// model from solution.py: a stand-in that reads the results so far and returns the next action.
export function model(question, history) {
  if (!history.length) return ['call', 'find_orders', { email: question }];
  const [name, args, result] = history.at(-1);
  if (name === 'find_orders') {
    if (!result.length) return ['answer', 'There is no order for that address.'];
    return ['call', 'get_order', { order: result[0] }];
  }
  if (result.includes('not found')) {
    const listed = history[0][2];                 // what find_orders returned
    const later = listed.slice(listed.indexOf(args.order) + 1);
    if (later.length) return ['call', 'get_order', { order: later[0] }];
    return ['call', 'get_order', args];           // nothing else to try: it asks again
  }
  return ['answer', `Order ${args.order}: ${result}.`];
}

// listening_model from the practice files: it gives up when it is told that it repeats itself.
export function listeningModel(question, history) {
  if (history.length && String(history.at(-1)[2]).startsWith('already called')) return ['answer', `I could not find order ${history.at(-1)[1].order}.`];
  return model(question, history);
}

// A dictionary of arguments cannot be compared as it is; its sorted items, written out, can.
const keyOf = (name, args) => `${name} ${JSON.stringify(Object.entries(args).sort())}`;

// run_until_answer from solution.py: what shipped, with the gateway as the only limit.
export function runUntilAnswer(agent, question, tools, hardStop = 40) {
  const history = [];
  for (let step = 0; step < hardStop; step += 1) {
    const action = agent(question, history);
    if (action[0] === 'answer') return { stopped: 'answered', detail: action[1], history, modelCalls: step + 1 };
    const [, name, args] = action;
    history.push([name, args, tools[name](args)]);
  }
  return { stopped: 'cut off', detail: null, history, modelCalls: hardStop };
}

// run_agent from solution.py: the loop stops at an answer, at a call it has already made, or at the cap.
export function runAgent(agent, question, tools, maxSteps = 8) {
  if (maxSteps < 1) throw new RangeError('max_steps must be at least 1');
  const history = [];
  const seen = new Set();
  for (let step = 0; step < maxSteps; step += 1) {
    const action = agent(question, history);
    if (action[0] === 'answer') return { stopped: 'answered', detail: action[1], history, modelCalls: step + 1 };
    const [, name, args] = action;
    const key = keyOf(name, args);
    if (seen.has(key)) return { stopped: 'repeated call', detail: [name, args], history, modelCalls: step + 1 };
    seen.add(key);
    history.push([name, args, tools[name](args)]);
  }
  return { stopped: 'out of steps', detail: null, history, modelCalls: maxSteps };
}

// run_agent_with_warning from practice_answer.py: the first repeat gets a warning, the next one stops the loop.
export function runAgentWithWarning(agent, question, tools, maxSteps = 8) {
  const history = [];
  const results = new Map();
  let warned = false;
  for (let step = 0; step < maxSteps; step += 1) {
    const action = agent(question, history);
    if (action[0] === 'answer') return { stopped: 'answered', detail: action[1], history, modelCalls: step + 1 };
    const [, name, args] = action;
    const key = keyOf(name, args);
    if (results.has(key)) {
      if (warned) return { stopped: 'repeated call', detail: [name, args], history, modelCalls: step + 1 };
      warned = true;
      history.push([name, args, `already called, and the result was: ${results.get(key)}`]);
      continue;
    }
    results.set(key, tools[name](args));
    history.push([name, args, results.get(key)]);
  }
  return { stopped: 'out of steps', detail: null, history, modelCalls: maxSteps };
}

// results_read from solution.py: every model call reads all the tool results before it.
export const resultsRead = (modelCalls) => modelCalls * (modelCalls - 1) / 2;

// One run of a loop, as the trace records it.
function summary(run) {
  const steps = run.history.map(([name, args, result]) => ({ tool: name, argument: Object.values(args)[0], result: Array.isArray(result) ? result.join(', ') : result }));
  const detail = run.stopped === 'repeated call' ? { tool: run.detail[0], argument: Object.values(run.detail[1])[0] } : run.detail;
  return { stopped: run.stopped, modelCalls: run.modelCalls, read: resultsRead(run.modelCalls), detail, steps };
}

export function buildTrace(data) {
  refuseInput(data);
  const tools = toolsFor(data);
  const sum = (values) => values.reduce((total, value) => total + value, 0);
  const questions = data.questions.map((question) => ({ question,
    shipped: summary(runUntilAnswer(model, question, tools, data.hardStop)), guarded: summary(runAgent(model, question, tools, data.maxSteps)) }));
  const stuck = data.questions[1];
  const trace = {
    questions,
    total: { shipped: sum(questions.map((entry) => entry.shipped.modelCalls)), guarded: sum(questions.map((entry) => entry.guarded.modelCalls)),
      shippedRead: sum(questions.map((entry) => entry.shipped.read)), guardedRead: sum(questions.map((entry) => entry.guarded.read)) },
    alone: { cap: sum(data.questions.map((question) => runUntilAnswer(model, question, tools, data.maxSteps).modelCalls)),
      repeatCheck: sum(data.questions.map((question) => runAgent(model, question, tools, data.hardStop).modelCalls)) },
    practice: { listening: summary(runAgentWithWarning(listeningModel, stuck, tools, data.maxSteps)), stubborn: summary(runAgentWithWarning(model, stuck, tools, data.maxSteps)) },
  };
  refuseRun(trace, data);
  refusePace(trace, data);
  return trace;
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The loop, a healthy request,
// a stuck one as shipped and guarded, a wandering one as shipped and guarded,
// the cost of all three, and the practice variation.
const DURATION = { intro: 4.0, healthy: 4.2, stuckShipped: 4.8, stuckGuarded: 4.4, wanderShipped: 4.6, wanderGuarded: 4.2, cost: 4.6, practice: 4.0 };
// When the boxes of each lane appear: the beat, the second it starts in the beat, and how long it takes.
const LANES = [
  [{ beat: 'healthy', from: 0.5, span: 1.0 }, { beat: 'healthy', from: 2.0, span: 1.0 }],
  [{ beat: 'stuckShipped', from: 0.5, span: 3.2 }, { beat: 'stuckGuarded', from: 0.6, span: 1.8 }],
  [{ beat: 'wanderShipped', from: 0.5, span: 3.2 }, { beat: 'wanderGuarded', from: 0.5, span: 2.4 }],
];
// Motion, in seconds: each box drops into its place in the lane as its model call is made; the guard that refuses
// a repeat looks it up, and a red ring goes from the refused box to the box of the call it repeats; the red bar of
// a cut grows down across the lane; the words that state an outcome, the bars and the lines drop into place.
const BOX_FOR = 0.3, LOOK_FOR = 0.45, LOOK_FADE = 0.25;
export const DROP = 8;

// The boxes of one run, one for each model call: a call, a call that ran before, the answer, or a repeat that was refused.
export function boxesOf(run) {
  const made = new Set();
  const boxes = run.steps.map((step) => {
    const key = `${step.tool} ${step.argument}`;
    const kind = made.has(key) ? 'repeat' : 'call';
    made.add(key);
    return { letter: step.tool[0], kind };
  });
  if (run.stopped === 'answered') boxes.push({ letter: 'A', kind: 'answer' });
  if (run.stopped === 'repeated call') boxes.push({ letter: run.detail.tool[0], kind: 'refused' });
  return boxes;
}

const thousands = (count) => count.toLocaleString('en-US');

export function buildTimeline(trace, data) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const [healthy, stuck, wandering] = trace.questions;
  const sameOrder = stuck.shipped.steps.filter((step) => step.tool === 'get_order').length;
  const listed = data.index[wandering.question].length;
  const { total } = trace;
  push('intro', `An agent loop: the model picks a tool call, the loop runs it, the result joins the history, and the model is called again. Three questions follow, on a scale of model calls that ends at ${data.hardStop}.`);
  push('healthy', `For ${healthy.question} the model finds the order, reads it, and answers at call ${healthy.shipped.modelCalls}. Nothing here needs a guard, and the guarded loop does exactly the same.`);
  push('stuckShipped', `For ${stuck.question} the index lists order ${stuck.guarded.detail.argument}, which is gone. The model is told not found and asks again. As shipped that makes ${sameOrder} calls for the same order, until the gateway cuts it off at call ${stuck.shipped.modelCalls}.`);
  push('stuckGuarded', `The guarded loop keeps a set of the calls it has made. Model call ${stuck.guarded.modelCalls} asks for ${stuck.guarded.detail.tool} ${stuck.guarded.detail.argument} again. That call is in the set, so the loop stops there.`);
  push('wanderShipped', `For ${wandering.question} the index lists ${listed} orders that are gone, and the model tries them one after another. No call repeats until all ${listed} have failed. As shipped, this request also runs to call ${wandering.shipped.modelCalls}.`);
  push('wanderGuarded', `A set cannot help while every call is new. The cap can: the guarded loop stops after ${wandering.guarded.modelCalls} model calls, whatever the model does.`);
  push('cost', `Together the three questions cost ${total.shipped} model calls as shipped, and ${total.guarded} with the guards. A model call reads every result before it: ${thousands(total.shippedRead)} results read, against ${total.guardedRead}.`);
  push('practice', `Practice variation: warn the model once before stopping. A model that listens to the warning then ends with an answer, at call ${trace.practice.listening.modelCalls}.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

// The drawable state at `elapsed` seconds: how many boxes of each lane are
// on show, which outcomes have been stated, the totals, and the caption.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf(kind) ? 1 : (beatIndex === indexOf(kind) ? ramp(local, from, duration) : 0));
  const questions = trace.questions.map((entry, index) => {
    const lane = (run, plan) => {
      const boxes = boxesOf(run);
      const revealed = Math.floor(boxes.length * state(plan.beat, plan.from, plan.span) + 1e-9);
      // the moment each box is made, and how far it has dropped since
      const madeAt = (position) => plan.from + plan.span * (position + 1) / boxes.length;
      const drops = boxes.map((item, position) => (position < revealed ? state(plan.beat, madeAt(position), BOX_FOR) : 0));
      // a refused repeat is looked up: the ring goes back to the box of the call it repeats
      let lookup = null;
      if (run.stopped === 'repeated call') {
        const from = boxes.length - 1;
        const to = run.steps.findIndex((step) => step.tool === run.detail.tool && step.argument === run.detail.argument);
        const at = madeAt(from) + BOX_FOR;
        lookup = { from, to, p: state(plan.beat, at, LOOK_FOR), alpha: 1 - state(plan.beat, at + LOOK_FOR, LOOK_FADE) };
      }
      // the outcome is stated once the last box has dropped into its place
      return { ...run, boxes, revealed, drops, lookup, done: state(plan.beat, plan.from + plan.span + BOX_FOR + 0.05, 0.4) };
    };
    return { question: entry.question, shown: state('intro', 0.4 + index * 0.4, 0.4), shipped: lane(entry.shipped, LANES[index][0]), guarded: lane(entry.guarded, LANES[index][1]) };
  });
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, questions, hardStop: data.hardStop, maxSteps: data.maxSteps,
    cost: { alpha: state('cost', 0.4, 0.5), grown: state('cost', 0.8, 0.9), total: trace.total, alone: trace.alone },
    practice: finished ? 1 : state('practice', 0.6, 0.5), practiceTrace: trace.practice, finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', LINE = '#232c40', BG = '#0d1119', CELL = '#151c2b';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
export const LEFT = 28, LANE_X = 112, PITCH = 19, BOX = 16;
export const BLOCK_Y = [66, 138, 210];
export const COLOR = { ink: INK, dim: DIM, line: LINE, cell: CELL, green: GREEN, amber: AMBER, red: RED };

function label(ctx, text, x, y, color = DIM, size = 10.5, align = 'left') {
  ctx.font = `${size}px ${MONO}`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function box(ctx, x, y, { letter, kind }) {
  ctx.fillStyle = kind === 'answer' ? GREEN : (kind === 'repeat' ? RED : CELL);
  if (kind !== 'refused') ctx.fillRect(x, y, BOX, BOX);
  ctx.strokeStyle = kind === 'refused' ? RED : (kind === 'call' ? LINE : ctx.fillStyle);
  ctx.strokeRect(x + 0.5, y + 0.5, BOX - 1, BOX - 1);
  label(ctx, letter, x + BOX / 2, y + 12, kind === 'call' ? DIM : (kind === 'refused' ? RED : BG), 10.5, 'center');
}

const plural = (count, noun) => `${count} ${noun}${count === 1 ? '' : 's'}`;

// What a run came to, in a few words.
function outcome(name, run) {
  if (run.stopped === 'answered') return `${name}: answered at call ${run.modelCalls}`;
  if (run.stopped === 'cut off') {
    const orders = new Set(run.steps.filter((step) => step.tool === 'get_order').map((step) => step.argument)).size;
    const calls = run.steps.filter((step) => step.tool === 'get_order').length;
    return orders === 1 ? `${name}: cut off at call ${run.modelCalls}, the same order ${calls} times` : `${name}: cut off at call ${run.modelCalls}, ${orders} orders and ${plural(calls - orders, 'repeat')}`;
  }
  return `${name}: stopped at call ${run.modelCalls}, ${run.stopped === 'repeated call' ? 'a repeated call' : 'out of steps'}`;
}

// The practice line: what a model that listens to the warning does.
const practiceLine = (listening) => `practice: warn once before stopping. A model that listens then answers at call ${listening.modelCalls}: ${listening.detail}`;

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
  label(ctx, 'one box for each model call: what the loop did with the action the model picked', LEFT, 36, INK, 13);

  const fall = (alpha) => DROP * (1 - ease(alpha));
  // Three questions, each with the loop that shipped above the guarded loop.
  scene.questions.forEach((entry, index) => {
    const y = BLOCK_Y[index];
    say(entry.shown, entry.question, LEFT, y - fall(entry.shown), INK);
    say(entry.shown, 'as shipped', LEFT, y + 20 - fall(entry.shown), AMBER);
    say(entry.shown, 'with guards', LEFT, y + 42 - fall(entry.shown), GREEN);
    [[entry.shipped, y + 8, 'shipped', AMBER, 150], [entry.guarded, y + 30, 'guarded', GREEN, 520]].forEach(([run, top, name, color, at]) => {
      // each box drops into its place as its model call is made
      run.boxes.slice(0, run.revealed).forEach((item, position) => {
        ctx.globalAlpha = 0.4 + 0.6 * ease(run.drops[position]);
        box(ctx, LANE_X + position * PITCH, top - fall(run.drops[position]), item);
        ctx.globalAlpha = 1;
      });
      // the refused repeat is looked up in the set: a ring goes back to the box of the call it repeats
      if (run.lookup && run.lookup.p > 0 && run.lookup.alpha > 0) {
        ctx.globalAlpha = run.lookup.alpha;
        ctx.strokeStyle = RED;
        ctx.strokeRect(LANE_X + lerp(run.lookup.from, run.lookup.to, ease(run.lookup.p)) * PITCH - 2.5, top - 2.5, BOX + 5, BOX + 5);
        ctx.globalAlpha = 1;
      }
      say(run.done, outcome(name, run), at, y - fall(run.done), color);
      if (run.done <= 0) return;
      const end = LANE_X + run.boxes.length * PITCH;
      ctx.globalAlpha = run.done;
      if (run.stopped === 'cut off' || run.stopped === 'out of steps') {
        // the red bar of the cut grows down across the lane
        ctx.fillStyle = RED;
        ctx.fillRect(end - 1, top - 2, 3, (BOX + 4) * ease(run.done));
      }
      ctx.globalAlpha = 1;
      if (run.stopped === 'answered') say(run.done, run.detail, end + 6, top + 12 - fall(run.done), DIM);
      if (run.stopped === 'repeated call') say(run.done, 'the loop stops: this call is in the set', end + 6, top + 12 - fall(run.done), GREEN);
      if (run.stopped === 'out of steps') say(run.done, `the loop stops: ${scene.maxSteps} steps are the cap`, end + 10, top + 12 - fall(run.done), GREEN);
    });
  });
  // The scale is marked at the first call and at every fifth, up to the call at which the gateway cuts a request off.
  label(ctx, 'model call', LEFT, 274);
  const marks = [1];
  for (let call = 5; call <= scene.hardStop; call += 5) marks.push(call);
  for (const call of marks) label(ctx, String(call), LANE_X + (call - 1) * PITCH + BOX / 2, 274, DIM, 10.5, 'center');

  // What the three questions cost together, and what each guard does by itself.
  const { cost } = scene;
  say(cost.alpha, 'the three questions together', LEFT, 302 - fall(cost.alpha), INK);
  const widest = 332;
  const row = (text, value, most, y, color) => {
    say(cost.alpha, text, LEFT, y - fall(cost.alpha), color);
    if (cost.alpha <= 0) return;
    const width = Math.max(2, widest * value / most * cost.grown);
    ctx.globalAlpha = cost.alpha;
    ctx.fillStyle = color;
    ctx.fillRect(210, y - 9, width, 10);
    ctx.globalAlpha = 1;
    say(cost.grown, thousands(value), 218 + width, y, color);
  };
  row('model calls, as shipped', cost.total.shipped, cost.total.shipped, 320, AMBER);
  row('model calls, with guards', cost.total.guarded, cost.total.shipped, 338, GREEN);
  row('results read, as shipped', cost.total.shippedRead, cost.total.shippedRead, 360, AMBER);
  row('results read, with guards', cost.total.guardedRead, cost.total.shippedRead, 378, GREEN);
  say(cost.grown, 'model calls with one guard only', 640, 302 - fall(cost.grown), INK);
  say(cost.grown, `the cap alone: ${cost.alone.cap}`, 640, 320 - fall(cost.grown), DIM);
  say(cost.grown, `the repeat check alone: ${cost.alone.repeatCheck}`, 640, 338 - fall(cost.grown), DIM);
  say(cost.grown, `both: ${cost.total.guarded}`, 640, 356 - fall(cost.grown), GREEN);

  const { listening } = scene.practiceTrace;
  say(scene.practice, practiceLine(listening), LEFT, 410 - fall(scene.practice), AMBER);

  // The key.
  box(ctx, LEFT, 430, { letter: 'f', kind: 'call' });
  label(ctx, 'find_orders', LEFT + 22, 442);
  box(ctx, 140, 430, { letter: 'g', kind: 'call' });
  label(ctx, 'get_order', 162, 442);
  box(ctx, 240, 430, { letter: 'A', kind: 'answer' });
  label(ctx, 'the answer', 262, 442);
  box(ctx, 346, 430, { letter: 'g', kind: 'repeat' });
  label(ctx, 'a call that ran before, run again', 368, 442);
  box(ctx, 600, 430, { letter: 'g', kind: 'refused' });
  label(ctx, 'a repeat the guard refused', 622, 442);
  label(ctx, 'the cap bounds every request, and the set ends a stuck one long before the cap', LEFT, 468);
  ctx.globalAlpha = 1;
}

// ------------------------------------------------------------------ limits

// What the captions can state truthfully and the canvas has room for. buildTrace turns away anything else, with the
// reason, so a further input cannot draw a false picture.
const PREFIX = 'these questions cannot be drawn truthfully: ';
const why = (reason) => { throw new RangeError(`${PREFIX}${reason}`); };
const isObject = (value) => typeof value === 'object' && value !== null && !Array.isArray(value);
const shown = (value) => JSON.stringify(value) ?? String(value);
const isOrder = (value) => typeof value === 'string' && /^[A-Za-z0-9-]+$/.test(value);
const CHAR = 6.3;                     // a character of the 10.5 px labels
export const EMAIL_MAX = 19;          // a question of 19 characters ends at 147.7 px, short of the outcomes of its lanes at 150
export const STEPS_MIN = 6;           // the set ends a stuck request at call 3: at half the cap or sooner, long before it, as the key says
export const STEPS_MAX = 27;          // 'the loop stops: 27 steps are the cap' ends at 861.8 px, inside the margin at 872
export const GATEWAY_MAX = 40;        // forty boxes fill a lane to 869 px, and a mark at 45 would stand at 956 px, past the canvas

function refuseInput(data) {
  const fields = ['orders', 'index', 'questions', 'maxSteps', 'hardStop'];
  if (!(isObject(data) && Object.keys(data).length === fields.length && fields.every((name) => Object.hasOwn(data, name)))) {
    why('the input is an object of exactly orders, index, questions, maxSteps and hardStop');
  }
  const { orders, index, questions, maxSteps, hardStop } = data;
  if (!(isObject(orders) && Object.entries(orders).every(([order, status]) => isOrder(order) && typeof status === 'string'))) {
    why(`the orders are ${shown(orders)}: an object from order numbers, of letters, digits and hyphens, to the status of each`);
  }
  if (!(isObject(index) && Object.values(index).every((listed) => Array.isArray(listed) && listed.every(isOrder)))) {
    why(`the index is ${shown(index)}: an object from email addresses to the lists of order numbers it holds for them`);
  }
  if (!(Array.isArray(questions) && questions.length === 3 && questions.every((question) => typeof question === 'string' && question.length <= EMAIL_MAX
    && /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+$/.test(question) && Object.hasOwn(index, question)) && new Set(questions).size === 3)) {
    why(`the questions are ${shown(questions)}: three different email addresses that the index lists, each of at most ${EMAIL_MAX} characters, so that it ends short of the outcomes of its lanes at 150 px`);
  }
  if (!(Number.isInteger(maxSteps) && maxSteps >= STEPS_MIN && maxSteps <= STEPS_MAX)) {
    why(`the cap is ${shown(maxSteps)} steps: a whole number from ${STEPS_MIN}, so that the set ends a stuck request at half the cap or sooner, to ${STEPS_MAX}, so that the words of the cap end inside the margin at 872 px`);
  }
  if (!(Number.isInteger(hardStop) && hardStop % 5 === 0 && hardStop <= GATEWAY_MAX)) {
    why(`the gateway cuts a request off at call ${shown(hardStop)}: the scale of model calls is marked at every fifth call up to it, and a mark past ${GATEWAY_MAX} would stand past the canvas`);
  }
  const [healthy, stuck, wandering] = questions.map((question) => index[question]);
  if (!(healthy.length === 1 && Object.hasOwn(orders, healthy[0]))) {
    why(`${questions[0]} lists ${shown(healthy)}: the captions say the model finds its one order in the store, reads it, and answers`);
  }
  const status = orders[healthy[0]];
  if (!(/^[\x20-\x7e]+$/.test(status) && status === status.trim() && !status.includes('not found'))) {
    why(`the status of ${healthy[0]} is ${shown(status)}: the answer prints it, as printable text with no space around it, and a status that says not found would send the model asking again`);
  }
  if (!(stuck.length === 1 && !Object.hasOwn(orders, stuck[0]))) {
    why(`${questions[1]} lists ${shown(stuck)}: the captions say it lists one order, which is gone from the store`);
  }
  if (!(new Set(wandering).size === wandering.length && wandering.every((order) => !Object.hasOwn(orders, order)))) {
    why(`${questions[2]} lists ${shown(wandering)}: the captions say every order it lists is gone, and the model tries each in turn`);
  }
  if (wandering.length < maxSteps - 1) {
    why(`${questions[2]} lists ${plural(wandering.length, 'order')}: the guarded loop would stop before its cap of ${maxSteps}, and the captions say the cap stops it while every call is new`);
  }
  if (wandering.length + 2 > hardStop) {
    why(`${questions[2]} lists ${plural(wandering.length, 'order')}: as shipped, the loop would not try them all and repeat one before the gateway cuts it off at call ${hardStop}, as the captions say it does`);
  }
}

function refuseRun(trace, data) {
  const answer = trace.questions[0].shipped.detail;
  const answerEnd = LANE_X + 3 * PITCH + 6 + answer.length * CHAR;
  if (answerEnd > W - LEFT) why(`the answer ${shown(answer)} would end at ${answerEnd.toFixed(1)} px, past the margin at ${W - LEFT}`);
  const lineEnd = LEFT + practiceLine(trace.practice.listening).length * CHAR;
  if (lineEnd > W - LEFT) why(`the practice line would end at ${lineEnd.toFixed(1)} px, past the margin at ${W - LEFT}`);
  // The orders the questions list fix how each loop ends: the first answers at call 3, the second repeats its call at
  // call 3, the third runs into the cap, and the gateway cuts both off as shipped; the model that listens to the
  // warning answers. So this check refuses nothing that the limits above let through, and stands behind them.
  const ends = [...trace.questions.map((entry) => [entry.shipped.stopped, entry.shipped.modelCalls, entry.guarded.stopped, entry.guarded.modelCalls]),
    [trace.practice.listening.stopped]];
  const told = [['answered', 3, 'answered', 3], ['cut off', data.hardStop, 'repeated call', 3], ['cut off', data.hardStop, 'out of steps', data.maxSteps], ['answered']];
  if (JSON.stringify(ends) !== JSON.stringify(told)) why(`the loops end ${shown(ends)}: the captions say they end ${shown(told)}`);
}

function refusePace(trace, data) {
  const fastest = Math.max(...buildTimeline(trace, data).beats.map((beat) => beat.caption.length / beat.duration));
  if (fastest > 60) why(`a caption would be read at ${fastest.toFixed(1)} characters a second, more than the 60 the captions keep to`);
}
