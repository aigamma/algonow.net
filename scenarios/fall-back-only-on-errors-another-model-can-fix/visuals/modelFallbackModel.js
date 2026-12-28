// The lesson's animation, without a DOM: the same call, ask_shipped, and ask
// as solution.py (and the practice answer's ask_within), run on the same
// requests (python/fixtures/requests.json), recorded as a trace, laid out on a
// reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which the
// Python suite derives from the real functions, so the picture cannot drift.

import { ease, lerp, ramp } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// An error with the name of the Python error it stands for.
const fail = (name, message) => Object.assign(new Error(message), { name });

// call from solution.py: a stand-in for the model API that writes every call down.
export function call(model, request, calls) {
  calls.push(model);
  const does = request.does[model] ?? 'answers';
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

export function buildTrace(data) {
  const { models, floor } = data;
  const requests = data.requests.map((request) => ({ id: request.id, what: request.what, does: models.map((model) => request.does[model] ?? 'answers'),
    shipped: told((calls) => askShipped(request, models, calls)),
    rule: told((calls) => ask(request, models, calls)),
    floor: told((calls) => askWithin(request, models, floor, calls)) }));
  const total = (key) => requests.reduce((sum, entry) => sum + entry[key].called.length, 0);
  return { models, requests, floor, calls: { shipped: total('shipped'), rule: total('rule') } };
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
  push('slow', `${slow.id}: the ${slow.rule.called[0]} model times out. Another model can help with that, so both versions go on, and the ${slow.rule.model} model answers.`);
  push('wrongShipped', `${wrong.id} is wrong: a field is missing. As shipped that is one more error to skip. ${wrong.shipped.called.length} calls later the ${wrong.shipped.model} model answers, and nothing is reported.`);
  push('wrongRule', `With the rule, the refusal of the ${wrong.rule.called[0]} model is not a reason to fall back. It is passed on after ${plural(wrong.rule.called.length, 'call')}, and somebody hears of the missing field.`);
  push('down', `${down.id}: one model is busy and one times out. Both versions reach the ${down.rule.model} model, and the result of the new one says what failed before: ${down.rule.failed.join('; ')}.`);
  push('totals', `The ${requests.length} requests take ${calls.shipped} calls as shipped and ${calls.rule} with the rule. The difference is the wrong request.`);
  push('practice', `Practice variation: ${down.id} may go no further than the ${floor} model. Then ${down.floor.outcome === 'answered' ? `the ${down.floor.model} model answers` : 'no model answers it'}, where the small one did before.`);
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
    const wrong = row.does[0] === 'refuses';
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
