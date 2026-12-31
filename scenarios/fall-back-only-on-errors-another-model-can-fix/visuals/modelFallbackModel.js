// The lesson's animation, without a DOM: the same call, ask_shipped, and ask
// as solution.py (and the practice answer's ask_within), run on the same
// requests (python/fixtures/requests.json), recorded as a trace, laid out on a
// reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which the
// Python suite derives from the real functions, so the picture cannot drift.
// The same model draws the further requests of
// python/fixtures/alternate-inputs.json, and refuses any input whose captions it
// cannot state truthfully or whose picture would not fit.

import { ease, lerp, ramp } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// An error with the name of the Python error it stands for.
const fail = (name, message) => Object.assign(new Error(message), { name });

// What a model does with a request: what the request names for it, and a model that is not named answers. Only the
// request's own names count, as with the get of a Python dict.
const doesOf = (request, model) => (Object.hasOwn(request.does, model) ? request.does[model] : 'answers');

// call from solution.py: a stand-in for the model API that writes every call down.
export function call(model, request, calls) {
  calls.push(model);
  const does = doesOf(request, model);
  if (does === 'times out') throw fail('TimeoutError', `${model} did not answer in time`);
  if (does === 'is busy') throw fail('ConnectionError', `${model} is busy`);
  if (does === 'refuses') throw fail('ValueError', `${model} refused the request: the field messages is missing`);
  return `an answer from ${model}`;
}

// ask_shipped from solution.py: whatever goes wrong, try the next model.
export function askShipped(request, models, calls) {
  for (const model of models) {
    try { return { model, answer: call(model, request, calls) }; } catch { /* the next model */ }
  }
  throw fail('RuntimeError', 'no model answered');
}

// ask from solution.py: go on only after a timeout or a busy model, and pass every other error on.
export function ask(request, models, calls) {
  const failed = [];
  for (const model of models) {
    try {
      return { model, answer: call(model, request, calls), failed };
    } catch (error) {
      if (error.name !== 'TimeoutError' && error.name !== 'ConnectionError') throw error;
      failed.push(`${model}: ${error.name}`);
    }
  }
  throw fail('RuntimeError', `no model answered (${failed.join(', ')})`);
}

// ask_within from practice_answer.py: the chain ends at the weakest model that may answer.
export const askWithin = (request, models, weakest, calls) => ask(request, models.slice(0, models.indexOf(weakest) + 1), calls);

// One walk down a chain: how it ended, who answered, the models that were called, and what failed.
function told(walk) {
  const called = [];
  try {
    const result = walk(called);
    return { outcome: 'answered', model: result.model, called, failed: result.failed ?? [], error: null };
  } catch (error) {
    if (error.name === 'ValueError') return { outcome: 'passed on', model: null, called, failed: [], error: error.message };
    if (error.name === 'RuntimeError') return { outcome: 'no model answered', model: null, called, failed: [], error: null };
    throw error;
  }
}

// ------------------------------------------------------------------ limits

// The figure draws any chain and requests whose captions stay true and whose picture fits. buildTrace refuses every
// other input with the first limit it breaks, in words that say what would go wrong.
export const PREFIX = 'these requests cannot be drawn truthfully: ';
export const FIELDS = ['models', 'requests', 'floor'];
export const REQUEST_FIELDS = ['id', 'what', 'does'];
export const MODEL_COUNT = 3;         // the request two models fail needs a third to answer it, and a fourth column would end at 740 px, past the outcomes at 624
export const REQUEST_COUNT = 4;       // the steps play a healthy request, a slow one, a wrong one and one that two models fail, in turn
export const NAME_MAX = 16;           // a header of 16 letters, its number and the name, is 119.7 px wide, so two side by side keep 10.3 px apart
export const LABEL_MAX = 27;          // a label of 27 characters ends at 198.1 px, 11.9 px before the boxes of the first model as they slide in from 210
export const ERRORS = ['times out', 'is busy', 'refuses'];
export const PACE = 60;               // characters a second that a caption can be read at
const NAME = /^[a-z]+$/;
const ID = /^[a-z][a-z0-9]*$/;
const WORDS = /^[\x21-\x7e](?:[\x20-\x7e]*[\x21-\x7e])?$/;
const ORDINAL = ['first', 'second', 'third', 'fourth'];

const refuse = (reason) => { throw new RangeError(PREFIX + reason); };
const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const keyed = (value, keys) => isRecord(value) && Object.keys(value).length === keys.length && keys.every((key) => Object.hasOwn(value, key));
const shown = (value) => JSON.stringify(value) ?? String(value);

function refuseInput(data) {
  if (!keyed(data, FIELDS)) refuse(`the input holds exactly ${FIELDS.slice(0, -1).join(', ')} and ${FIELDS.at(-1)}`);
  const { models, requests, floor } = data;
  if (!(Array.isArray(models) && models.length === MODEL_COUNT)) {
    refuse(`the models are ${Array.isArray(models) ? models.length : shown(models)}: exactly ${MODEL_COUNT}, as the request that two models fail needs a third to answer it, and a fourth column would end at 740 px, past the outcomes at 624`);
  }
  const badName = models.findIndex((model) => typeof model !== 'string' || !NAME.test(model) || model.length > NAME_MAX);
  if (badName >= 0) refuse(`a model is named ${shown(models[badName])}: letters a to z, at most ${NAME_MAX}, as a header of 16 is 119.7 px wide and two side by side keep 10.3 px apart`);
  const twice = models.find((model, index) => models.indexOf(model) !== index);
  if (twice !== undefined) refuse(`two models are named ${twice}: each name once, as each call finds its model by its name`);
  if (floor !== models[1]) {
    refuse(`the chain of the practice ends at ${shown(floor)}: at the middle model, ${models[1]}, so that only the request two models fail loses its answer, as the step says; ending at ${models[0]} the slow request would lose its answer too, and at ${models[2]} nothing would change`);
  }
  if (!(Array.isArray(requests) && requests.length === REQUEST_COUNT)) {
    refuse(`the requests are ${Array.isArray(requests) ? requests.length : shown(requests)}: exactly ${REQUEST_COUNT}, as the steps play a healthy request, a slow one, a wrong one and one that two models fail, in turn, and the line of the calls counts four`);
  }
  const odd = requests.findIndex((request) => !keyed(request, REQUEST_FIELDS));
  if (odd >= 0) refuse(`a request is ${shown(requests[odd])}: each holds exactly ${REQUEST_FIELDS.slice(0, -1).join(', ')} and ${REQUEST_FIELDS.at(-1)}`);
  const badId = requests.findIndex((request) => typeof request.id !== 'string' || !ID.test(request.id));
  if (badId >= 0) refuse(`a request has the id ${shown(requests[badId].id)}: letters a to z and digits, a letter first, as the captions name it`);
  const ids = requests.map((request) => request.id);
  const again = ids.find((id, index) => ids.indexOf(id) !== index);
  if (again !== undefined) refuse(`two requests have the id ${again}: each id once, as the captions tell the requests apart by it`);
  const badWords = requests.findIndex((request) => typeof request.what !== 'string' || !WORDS.test(request.what));
  if (badWords >= 0) refuse(`the words of ${requests[badWords].id} are ${shown(requests[badWords].what)}: printable ASCII characters, the first and the last not a space`);
  const long = requests.findIndex((request) => request.id.length + 2 + request.what.length > LABEL_MAX);
  if (long >= 0) {
    refuse(`the label of ${requests[long].id} has ${requests[long].id.length + 2 + requests[long].what.length} characters: at most ${LABEL_MAX}, as a label of 27 ends 11.9 px before the boxes of the first model as they slide in`);
  }
  const badDoes = requests.findIndex((request) => !isRecord(request.does) || Object.entries(request.does).some(([model, does]) => !models.includes(model) || !ERRORS.includes(does)));
  if (badDoes >= 0) {
    refuse(`what the models do with ${requests[badDoes].id} is ${shown(requests[badDoes].does)}: some of ${models.slice(0, -1).join(', ')} and ${models.at(-1)}, each named with ${ERRORS.slice(0, -1).join(', ')} or ${ERRORS.at(-1)}, and a model that is not named answers`);
  }
}

// The requests in the roles the steps give them, read from what each model does with each of them.
function refuseRoles(models, requests, rows) {
  const refused = requests.findIndex((request, index) => index !== 2 && rows[index].includes('refuses'));
  if (refused >= 0) {
    refuse(`the request ${requests[refused].id} is refused by the ${models[rows[refused].indexOf('refuses')]} model: only the third request is refused, as a request that is wrong is wrong for every model, and the steps tell of one wrong request`);
  }
  const [healthy, slow, wrong, down] = rows;
  const doing = (index) => models.map((model, column) => `${model} ${rows[index][column]}`);
  const gets = (index) => `in the ${ORDINAL[index]} request, ${requests[index].id}, ${doing(index).slice(0, -1).join(', ')} and ${doing(index).at(-1)}`;
  if (healthy[0] !== 'answers') refuse(`${gets(0)}: the first model answers it, as the step says, one call either way`);
  if (!['times out', 'is busy'].includes(slow[0]) || slow[1] !== 'answers') {
    refuse(`${gets(1)}: the first model times out or is busy and the second answers, as the step says, two calls either way`);
  }
  if (wrong[0] === 'answers' || wrong[1] === 'answers' || wrong[2] !== 'answers' || !(wrong[0] === 'refuses' || wrong[1] === 'refuses')) {
    refuse(`${gets(2)}: the first two models fail and the third answers, three calls as shipped, and one of the two refuses, so that the rule passes the refusal on`);
  }
  if (!(down.slice(0, 2).includes('is busy') && down.slice(0, 2).includes('times out') && down[2] === 'answers')) {
    refuse(`${gets(3)}: of the first two models one is busy and one times out, and the third answers, as the step says`);
  }
}

function refusePace(timeline) {
  const fast = timeline.beats.find((beat) => beat.caption.length / beat.duration > PACE);
  if (fast) refuse(`the caption of the step ${fast.kind} is read at ${(fast.caption.length / fast.duration).toFixed(1)} characters a second: at most ${PACE}`);
}

export function buildTrace(data) {
  refuseInput(data);
  const { models, floor } = data;
  const rows = data.requests.map((request) => models.map((model) => doesOf(request, model)));
  refuseRoles(models, data.requests, rows);
  const requests = data.requests.map((request, index) => ({ id: request.id, what: request.what, does: rows[index],
    shipped: told((calls) => askShipped(request, models, calls)),
    rule: told((calls) => ask(request, models, calls)),
    floor: told((calls) => askWithin(request, models, floor, calls)) }));
  const total = (key) => requests.reduce((sum, entry) => sum + entry[key].called.length, 0);
  const trace = { models, requests, floor, calls: { shipped: total('shipped'), rule: total('rule') } };
  refusePace(buildTimeline(trace));
  return trace;
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The chain and the requests, a
// healthy request, a slow model, the wrong request as shipped and with the
// rule, two models down, the calls in all, and the practice variation.
const DURATION = { intro: 4.2, healthy: 3.6, slow: 4.2, wrongShipped: 4.6, wrongRule: 4.2, down: 4.4, totals: 4.0, practice: 4.4 };
// For each request: the step in which its walk as shipped is played, and the
// step for its walk with the rule, each with the second it starts and the
// seconds one call takes.
const PLAN = [
  { shipped: ['healthy', 0.5, 0.7], rule: ['healthy', 1.8, 0.7] },
  { shipped: ['slow', 0.5, 0.7], rule: ['slow', 2.3, 0.7] },
  { shipped: ['wrongShipped', 0.5, 0.9], rule: ['wrongRule', 0.7, 0.9] },
  { shipped: ['down', 0.4, 0.5], rule: ['down', 2.3, 0.5] },
];

const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;

export function outcomeText(walk) {
  if (walk.outcome === 'answered') return `${walk.model} answers, ${plural(walk.called.length, 'call')}`;
  if (walk.outcome === 'passed on') return `passed on: ValueError, ${plural(walk.called.length, 'call')}`;
  return `no model answers, ${plural(walk.called.length, 'call')}`;
}

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { models, requests, calls, floor } = trace;
  const [healthy, slow, wrong, down] = requests;
  push('intro', `A chain of ${models.length} models: ${models.join(', then ')}. And ${requests.length} requests, with what each model does with each of them.`);
  push('healthy', `${healthy.id}: the ${healthy.rule.model} model answers. One call, either way.`);
  push('slow', `${slow.id}: the ${slow.rule.called[0]} model ${slow.does[0]}. Another model can help with that, so both versions go on, and the ${slow.rule.model} model answers.`);
  push('wrongShipped', `${wrong.id} is wrong: a field is missing. As shipped that is one more error to skip. ${wrong.shipped.called.length} calls later the ${wrong.shipped.model} model answers, and nothing is reported.`);
  push('wrongRule', `With the rule, the refusal of the ${wrong.rule.called.at(-1)} model is not a reason to fall back. It is passed on after ${plural(wrong.rule.called.length, 'call')}, and somebody hears of the missing field.`);
  push('down', `${down.id}: one model is busy and one times out. Both versions reach the ${down.rule.model} model, and the result of the new one says what failed before: ${down.rule.failed.join('; ')}.`);
  push('totals', `The ${requests.length} requests take ${calls.shipped} calls as shipped and ${calls.rule} with the rule. The difference is the wrong request.`);
  push('practice', `Practice variation: ${down.id} may go no further than the ${floor} model. Then ${down.floor.outcome === 'answered' ? `the ${down.floor.model} model answers` : 'no model answers it'}, where the ${down.rule.model} one did before.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

// A request travels down the chain as a token: it reaches a model just as that model's mark appears, and its stops
// are the calls of the walk, in order.
export const TRAVEL = 0.35;

// The drawable state at `elapsed` seconds: how many calls of every walk have
// been made, which outcomes are on show, and the caption.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf(kind) ? 1 : (beatIndex === indexOf(kind) ? ramp(local, from, duration) : 0));
  // One walk: a value from 0 to 1 for each of its calls, and one for its outcome.
  const walked = (walk, [kind, from, pace]) => ({ ...walk,
    shown: walk.called.map((_, index) => state(kind, from + index * pace, 0.25)),
    travel: walk.called.map((_, index) => state(kind, from + index * pace - TRAVEL, TRAVEL)),
    done: state(kind, from + walk.called.length * pace, 0.3) });
  const rows = trace.requests.map((request, index) => ({ id: request.id, what: request.what, does: request.does,
    named: state('intro', 1.6 + index * 0.4, 0.3),
    shipped: walked(request.shipped, PLAN[index].shipped), rule: walked(request.rule, PLAN[index].rule),
    floor: { ...request.floor, shown: state('practice', 0.5, 0.5) } }));
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, models: trace.models, floorModel: trace.floor, rows,
    chain: state('intro', 0.3, 0.5),
    unreported: state('wrongShipped', 3.6, 0.4),
    totals: { ...trace.calls, alpha: state('totals', 0.5, 0.5) },
    callBars: [state('totals', 0.8, 0.8), state('totals', 1.1, 0.8)],
    practice: state('practice', 1.6, 0.5), finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', LINE = '#232c40', BG = '#0d1119', CELL = '#151c2b';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c', TINT = '#b78cff';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
export const LEFT = 28, MODEL_X = 230, MODEL_STEP = 130, MODEL_W = 120, OUT_X = 624, ROW_Y = 84, ROW_STEP = 72;
export const START_X = MODEL_X - 30;                         // where a request sets out, before the first model
export const stopX = (column) => MODEL_X + column * MODEL_STEP - 5;   // a token rests in the gap before a model's mark
export const CALL_BAR = { x: 480, per: 14 };                  // the calls in all, as bars on the line that counts them

function label(ctx, text, x, y, color = DIM, size = 10.5, align = 'left') {
  ctx.font = `${size}px ${MONO}`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

// The calls of one walk as marks under the models: an outline for a call
// that failed, and a filled mark for the call that ended the walk.
function track(ctx, walk, models, y, color, wrongAnswer) {
  // The request, on its way down the chain, until its outcome is told.
  if (walk.travel[0] > 0 && walk.done <= 0) {
    let x = START_X;
    walk.called.forEach((model, index) => { if (walk.travel[index] > 0) x = lerp(index === 0 ? START_X : stopX(models.indexOf(walk.called[index - 1])), stopX(models.indexOf(model)), ease(walk.travel[index])); });
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(x, y + 8, 4, 0, Math.PI * 2); ctx.fill();
  }
  walk.called.forEach((model, index) => {
    const alpha = walk.shown[index];
    if (alpha <= 0) return;
    const x = MODEL_X + models.indexOf(model) * MODEL_STEP;
    const last = index === walk.called.length - 1 && walk.outcome !== 'no model answered';
    const fill = last && wrongAnswer ? RED : color;
    ctx.globalAlpha = alpha;
    if (last) {
      ctx.fillStyle = fill;
      ctx.fillRect(x, y, MODEL_W, 16);
    } else {
      ctx.strokeStyle = color;
      ctx.strokeRect(x + 0.5, y + 0.5, MODEL_W - 1, 15);
    }
    label(ctx, last ? (walk.outcome === 'answered' ? 'answers' : 'passed on') : 'the next one', x + MODEL_W / 2, y + 12, last ? BG : color, 10.5, 'center');
    ctx.globalAlpha = 1;
  });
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
  const { models, rows } = scene;
  label(ctx, 'a fallback is for what another model can fix', LEFT, 30, INK, 13);
  models.forEach((model, index) => say(scene.chain, `${index + 1}. ${model}`, MODEL_X + index * MODEL_STEP + MODEL_W / 2, 70, INK, 10.5, 'center'));

  rows.forEach((row, index) => {
    const y = ROW_Y + index * ROW_STEP;
    say(row.named, `${row.id}  ${row.what}`, LEFT, y + 16, INK);
    // What each model does with this request.
    row.does.forEach((does, column) => {
      if (row.named <= 0) return;
      const x = MODEL_X + column * MODEL_STEP - 20 * (1 - ease(row.named));
      ctx.globalAlpha = row.named;
      ctx.fillStyle = CELL;
      ctx.fillRect(x, y, MODEL_W, 24);
      ctx.strokeStyle = LINE;
      ctx.strokeRect(x + 0.5, y + 0.5, MODEL_W - 1, 23);
      label(ctx, does, x + MODEL_W / 2, y + 16, does === 'answers' ? INK : DIM, 10.5, 'center');
      ctx.globalAlpha = 1;
    });
    const wrong = row.does.includes('refuses');
    say(row.shipped.shown[0], 'as shipped', LEFT, y + 40, AMBER);
    track(ctx, row.shipped, models, y + 28, AMBER, wrong);
    say(row.shipped.done, outcomeText(row.shipped), OUT_X, y + 40, wrong ? RED : AMBER);
    say(row.rule.shown[0], 'with the rule', LEFT, y + 58, GREEN);
    track(ctx, row.rule, models, y + 46, GREEN, false);
    say(row.rule.done, outcomeText(row.rule), OUT_X, y + 58, GREEN);
    // The practice variation: where the chain of this request ends, when that changes its outcome.
    if (row.floor.shown > 0 && row.floor.outcome !== row.rule.outcome) {
      const end = MODEL_X + models.indexOf(scene.floorModel) * MODEL_STEP + MODEL_W + 4;
      ctx.fillStyle = TINT;
      ctx.fillRect(end, y - 2, 2, 66 * ease(row.floor.shown));      // the end of the chain grows down its row
    }
  });

  say(scene.unreported, 'as shipped, the weakest model answers a request that is wrong, and no error is reported', LEFT, 384, RED);
  say(scene.totals.alpha, `calls for the four requests: ${scene.totals.shipped} as shipped, ${scene.totals.rule} with the rule`, LEFT, 404, INK);
  [[scene.totals.shipped, AMBER], [scene.totals.rule, GREEN]].forEach(([calls, color], side) => {
    const p = scene.callBars[side];
    if (p <= 0) return;
    ctx.fillStyle = color;
    ctx.fillRect(CALL_BAR.x, 393 + side * 8, calls * CALL_BAR.per * ease(p), 6);
  });
  const last = rows[rows.length - 1];
  say(scene.practice, `practice: ${last.id} may go no further than ${scene.floorModel}: ${outcomeText(last.floor)}`, LEFT, 424, AMBER);

  // The key.
  ctx.strokeStyle = DIM; ctx.strokeRect(LEFT + 0.5, 448.5, 29, 13);
  label(ctx, 'a call that failed', LEFT + 38, 459);
  ctx.fillStyle = DIM; ctx.fillRect(210, 448, 30, 14);
  label(ctx, 'the call that ended it', 248, 459);
  ctx.fillStyle = RED; ctx.fillRect(420, 448, 30, 14);
  label(ctx, 'an answer to a wrong request', 458, 459);
  ctx.fillStyle = TINT; ctx.fillRect(672, 447, 2, 16);
  label(ctx, 'the end of a chain (practice)', 682, 459);
  ctx.globalAlpha = 1;
}
