// The lesson's animation, without a DOM: the same backend, settle,
// may_retry, as_shipped, and by_the_rule as solution.py (and both versions
// of run of the practice variation), run on the same twenty requests
// (python/fixtures/requests.json), recorded as a trace, laid out on a
// reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which the
// Python suite derives from the real functions, so the picture cannot drift.

import { ease, away, ringsFor, drawRings } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// backend: a stand-in for the model backend. True when the call is answered.
export const backend = (data, request, attempt) => !(data.down.includes(request) || (data.once.includes(request) && attempt === 1));
// settle: the budget after one call. Half a token back for a call that was answered, never over the maximum, and
// one token less for a call that failed, never under zero.
export const settle = (data, tokens, answered) => (answered ? Math.min(data.max_tokens, tokens + data.back) : Math.max(0, tokens - 1));
// may_retry: a retry is sent only while the budget is over half of its maximum.
export const mayRetry = (data, tokens) => tokens > data.max_tokens / 2;
// as_shipped: a call that fails is tried again, up to `attempts` times in all.
export function asShipped(data) {
  const calls = [];
  for (const request of data.requests) {
    for (let attempt = 1; attempt <= data.attempts; attempt += 1) {
      const answered = backend(data, request, attempt);
      calls.push([request, attempt, answered]);
      if (answered) break;
    }
  }
  return calls;
}
// by_the_rule: every call settles the budget, and a retry is sent only while the budget allows it.
export function byTheRule(data) {
  const calls = [];
  let tokens = data.max_tokens;
  for (const request of data.requests) {
    for (let attempt = 1; ; attempt += 1) {
      const answered = backend(data, request, attempt);
      tokens = settle(data, tokens, answered);
      calls.push([request, attempt, answered, tokens]);
      if (answered || attempt === data.attempts || !mayRetry(data, tokens)) break;
    }
  }
  return calls;
}
// summed: what a list of calls came to.
export function summed(data, calls) {
  const answered = calls.filter((call) => call[2]).map((call) => call[0]);
  return { calls, made: calls.length, answered, outage: calls.filter((call) => data.down.includes(call[0])).length };
}
// run of the practice variation: the backend can also refuse a request. As the practice file shipped, a refusal
// counts like any failed call; with the answer it is not tried again and leaves the budget as it is.
export function practiceRun(data, kind) {
  const { requests, refused, once } = data.practice;
  const said = (request, attempt) => (refused.includes(request) ? 'refused' : (once.includes(request) && attempt === 1 ? 'failed' : 'answered'));
  const calls = [];
  let tokens = data.max_tokens;
  for (const request of requests) {
    for (let attempt = 1; ; attempt += 1) {
      const word = said(request, attempt);
      if (kind === 'shipped' || word !== 'refused') tokens = settle(data, tokens, word === 'answered');
      calls.push([request, attempt, word, tokens]);
      if (word === 'answered' || (kind === 'answer' && word === 'refused') || attempt === data.attempts || !mayRetry(data, tokens)) break;
    }
  }
  return { calls, answered: calls.filter((call) => call[2] === 'answered').map((call) => call[0]), low: Math.min(...calls.map((call) => call[3])) };
}

export function buildTrace(data) {
  const shipped = summed(data, asShipped(data)), rule = summed(data, byTheRule(data));
  rule.lost = shipped.answered.filter((request) => !rule.answered.includes(request));
  return { attempts: data.attempts, max_tokens: data.max_tokens, back: data.back, requests: data.requests, down: data.down, once: data.once, shipped, rule,
    practice: { requests: data.practice.requests, refused: data.practice.refused, once: data.practice.once, shipped: practiceRun(data, 'shipped'), answer: practiceRun(data, 'answer') } };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The first requests, the outage as shipped, the rest as shipped, the
// first requests with the budget, the outage with the budget, the rest with it, and the practice variation.
const DURATION = { start: 4.0, storm: 4.4, shipped: 4.2, budget: 4.4, pause: 4.6, after: 4.2, practice: 4.2 };
export const several = (count, single, many) => (count === 1 ? `1 ${single}` : `${count} ${many}`);
export const all = (names) => (names.length < 3 ? names.join(' and ') : `${names.slice(0, -1).join(', ')}, and ${names[names.length - 1]}`);
// A number of tokens as text, with two places at the most: tenths do not add up exactly.
export const shown = (tokens) => String(Math.round(tokens * 100) / 100);
// The requests that meet the outage.
export const struck = (trace) => trace.requests.filter((request) => trace.down.includes(request));
// A try of a request, in words.
export const tryWord = (attempt) => (attempt === 1 ? 'first try' : (attempt === 2 ? 'second try' : (attempt === 3 ? 'third try' : `try ${attempt}`)));
// The three parts of a list of calls: before the outage, the outage, and after it. Each is a number of calls.
export function parts(trace, calls) {
  const first = calls.findIndex((call) => trace.down.includes(call[0]));
  if (first < 0) return [calls.length, 0, 0];
  let last = first;
  calls.forEach((call, place) => { if (trace.down.includes(call[0])) last = place; });
  return [first, last + 1 - first, calls.length - last - 1];
}

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { attempts, max_tokens: most, back, requests, down, shipped, rule, practice } = trace;
  const count = requests.length, hit = struck(trace).length;
  const retried = shipped.calls.filter((call) => call[1] === 2 && !down.includes(call[0])).map((call) => call[0]);
  const stopped = rule.calls.find((call) => down.includes(call[0]) && !call[2] && call[3] <= most / 2);
  push('start', `${several(count, 'request goes', 'requests go')} to the model backend. The gateway tries a call that fails again, up to ${attempts} times in all.${retried.length ? ` ${retried[0]} fails once by chance, and its second try is answered.` : ''}`);
  push('storm', hit
    ? `The backend is down for ${several(hit, 'request', 'requests')}. As shipped, ${hit === 1 ? 'it is' : 'each of them is'} tried ${attempts} times: ${shipped.outage} calls for ${several(hit, 'request', 'requests')}, into a backend that answers none of them.`
    : 'The backend is never down here, so a retry is rare.');
  push('shipped', `As shipped, the gateway makes ${several(shipped.made, 'call', 'calls')} for ${several(count, 'request', 'requests')}, and ${several(shipped.answered.length, 'request is', 'requests are')} answered.`);
  push('budget', `With the rule, every call settles a budget of ${most} tokens: a call that fails takes one away, and a call that is answered gives ${back === 0.5 ? 'half a token' : `${back} of a token`} back. A retry is sent only while the budget is over half, which is ${shown(most / 2)}.`);
  push('pause', stopped
    ? `In the outage the ${tryWord(stopped[1])} of ${stopped[0]} takes the budget to ${shown(stopped[3])}, which is not over half. No retry is sent after that: ${several(rule.outage, 'call', 'calls')} for ${several(hit, 'request', 'requests')}, where ${shipped.outage} were made as shipped.`
    : `Here the budget stays over half, and the rule sends the retries that were sent as shipped.`);
  push('after', `With the rule: ${several(rule.made, 'call', 'calls')} for ${several(count, 'request', 'requests')}, and ${rule.answered.length} answered.${rule.lost.length ? ` The budget comes back slowly, so ${all(rule.lost)} ${rule.lost.length === 1 ? 'fails' : 'fail'} once while it is low and ${rule.lost.length === 1 ? 'is' : 'are'} not tried again: that is the price.` : ' No request that was answered as shipped is lost.'}`);
  push('practice', `Practice variation: the backend can refuse a request that is wrong in itself. Such a request is sent once and leaves the budget as it is: ${practice.answer.answered.length} requests are answered, where the practice file as shipped answers ${practice.shipped.answered.length}.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ramp = (t, from, duration) => clamp01((t - from) / duration);

// The drawable state at `elapsed` seconds: how many calls of each row are drawn, and the caption.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf(kind) ? 1 : (beatIndex === indexOf(kind) ? ramp(local, from, duration) : 0));
  // The calls of a row come in three steps: before the outage, the outage, and after it.
  const shown = (calls, kinds) => { const [before, during, after] = parts(trace, calls); return Math.ceil(state(kinds[0], 0.4, 2.2) * before) + Math.ceil(state(kinds[1], 0.4, 2.6) * during) + Math.ceil(state(kinds[2], 0.4, 1.6) * after); };
  // In motion: how far the calls of a row have come, one after another, at the pace at which they come at rest.
  const moved = (calls, kinds) => { const [before, during, after] = parts(trace, calls); return state(kinds[0], 0.4, 2.2) * before + state(kinds[1], 0.4, 2.6) * during + state(kinds[2], 0.4, 1.6) * after; };
  // Rings close where the captions point, red on calls that fail and white on the rest, as the key colors calls: around
  // the two calls of the request that fails once by chance as shipped, once the calls before the outage stand, if they
  // come before it; around the calls of the outage as shipped, once they all stand; on the word half, where the row of
  // the rule has calls before the outage, since the word comes with the first call of its row; around the call with the
  // rule after which no retry is sent, its box and its bar, once it has come; around the calls of the outage with the
  // rule; and around the calls with the rule of each request that was answered as shipped and is lost, with their bars,
  // no more than four, one after another. The calls stand 2 px apart, so a ring around calls stands 1 px off their sides,
  // in the gaps; 2 px over them, under the line of the outage; and 3 px under the numbers of their requests, or 2 px
  // under the foot of their bars. A ring around a text stands 3 px around it.
  const [rings, ring] = ringsFor(beat.kind, local), { shipped, rule, down, max_tokens: most } = trace, xOf = (place) => CALLS.left + place * CALLS.pitch;
  const span = (top, from, count, foot = top + CALLS.high + 15) => ({ box: [xOf(from) - 1, top - 2, (count - 1) * CALLS.pitch + CALLS.wide + 2, foot + 2 - top] });
  const [shippedBefore, shippedDuring] = parts(trace, shipped.calls), [ruleBefore, ruleDuring] = parts(trace, rule.calls);
  const chance = shipped.calls.findIndex((call) => call[1] === 2 && !down.includes(call[0]));
  if (chance > 0 && chance < shippedBefore) ring(span(CALLS.shipped, chance - 1, 2), INK, 'start', 2.8);
  if (shippedDuring > 0) ring(span(CALLS.shipped, shippedBefore, shippedDuring), RED, 'storm', 3.2);
  if (ruleBefore > 0) ring({ box: [xOf(rule.calls.length) + 1, BUDGET.base - (most / 2) * BUDGET.token - 7, 6.3 * 4 + 6, 14] }, INK, 'budget', 3.0);
  const stopped = rule.calls.findIndex((call) => down.includes(call[0]) && !call[2] && call[3] <= most / 2);
  if (stopped >= 0) ring(span(CALLS.rule, stopped, 1, BUDGET.base + 2), INK, 'pause', 0.6 + 2.6 * (stopped - ruleBefore + 1) / ruleDuring);
  if (ruleDuring > 0) ring(span(CALLS.rule, ruleBefore, ruleDuring), RED, 'pause', 3.6);
  rule.lost.slice(0, 4).forEach((request, number) => {
    const first = rule.calls.findIndex((call) => call[0] === request);
    ring(span(CALLS.rule, first, rule.calls.filter((call) => call[0] === request).length, BUDGET.base + 2), RED, 'after', 2.2 + 0.3 * number);
  });
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace,
    shipped: shown(trace.shipped.calls, ['start', 'storm', 'shipped']),
    shippedLine: state('shipped', 2.6, 0.5),
    rule: shown(trace.rule.calls, ['budget', 'pause', 'after']),
    notes: [state('budget', 0.3, 0.5), state('budget', 2.4, 0.5), state('pause', 3.2, 0.5)],
    ruleLine: state('after', 2.6, 0.5),
    practice: state('practice', 0.4, 0.5),
    practiceLine: state('practice', 2.6, 0.5),
    // In motion: how far the calls of each row have come, where at rest each stands whole as it comes; how far the line
    // at half has grown, with the words of the row of the rule, from the first call of that row, which comes in the step
    // of the budget or, where the outage is at the start, in the step of the pause; and the rings.
    motion: { shipped: moved(trace.shipped.calls, ['start', 'storm', 'shipped']), rule: moved(trace.rule.calls, ['budget', 'pause', 'after']), half: state(ruleBefore > 0 ? 'budget' : 'pause', 0.4, 0.8), rings },
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', TRACK = '#33405c';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
// Two rows of calls, in the order they were made. A box is a call: a first try is 18 high, a retry is a low box.
// Under the row of the rule, a bar for the budget after each call.
export const X_NOTE = 28, CALLS = { left: 120, pitch: 20, wide: 18, high: 18, low: 10, shipped: 92, rule: 176 }, BUDGET = { base: 262, token: 8 }, NOTES = { top: 292, row: 18 }, TEXT = { call: 364 };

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
  // In motion a text that fades in rises DROP px into its place as it does, and a text that comes fades and rises in as
  // it comes, where at rest it stands whole.
  const m = scene.motion;
  const rise = (alpha, text, x, y, color) => say(alpha, text, x, y + (m ? away(alpha) : 0), color);
  const come = (p, text, x, y, color) => (m ? say(p, text, x, y + away(p), color) : label_(ctx, text, x, y, color));
  const bar = (x, y, wide, high, color) => { ctx.fillStyle = color; ctx.fillRect(x, y, wide, high); };
  const { trace } = scene;
  const { max_tokens: most, requests, down, shipped, rule, practice } = trace;
  const count = requests.length;
  const xOf = (place) => CALLS.left + place * CALLS.pitch;
  // A row of calls: a box for each, low for a retry and red for a call that fails, the number of its request under a
  // first try, and a line over the calls of the outage. In motion each call fades and rises into its place as it comes,
  // with its number, and the line grows with the calls of the outage as they come, its words coming with it, where at
  // rest each stands whole as it comes. A call at no strength is not drawn, as a text at no strength is not.
  const row = (calls, top, upto, come_) => {
    calls.slice(0, upto).forEach(([request, attempt, answered], place) => {
      const low = attempt > 1, p = m ? Math.min(1, come_ - place) : 1, lift = m ? away(p) : 0;
      if (p <= 0) return;
      ctx.globalAlpha = p;
      bar(xOf(place), top + (low ? CALLS.high - CALLS.low : 0) + lift, CALLS.wide, low ? CALLS.low : CALLS.high, answered ? TRACK : RED);
      if (!low) label_(ctx, request.slice(-2), xOf(place) + CALLS.wide / 2, top + CALLS.high + 12 + lift, DIM, 10.5, 'center');
      ctx.globalAlpha = 1;
    });
    const [before, during] = parts(trace, calls), there = Math.min(upto, before + during) - before;
    if (there > 0) {
      const grown = m ? Math.min(come_, before + during) - before : there;
      bar(xOf(before), top - 6, Math.max(0, grown * CALLS.pitch - 2), 2, INK);
      come(Math.min(1, grown), 'the backend is down', xOf(before), top - 11, INK);
    }
  };
  label_(ctx, `${several(count, 'request', 'requests')} and a backend that is down for ${struck(trace).length} of them: how many calls does the gateway send?`, X_NOTE, 30, INK, 13);
  label_(ctx, 'a box for each call, in the order they were made; a low box is a retry, and the number is the request', X_NOTE, 50, DIM);

  if (scene.shipped > 0) come(m ? Math.min(1, m.shipped) : 1, 'as shipped', X_NOTE, CALLS.shipped + 13, INK);
  row(shipped.calls, CALLS.shipped, scene.shipped, m ? m.shipped : 0);

  if (scene.rule > 0) {
    // In motion the words of the row come and the line at half grows from the left with an ease, with its word at its end.
    const half = m ? m.half : 1;
    come(half, 'with the rule', X_NOTE, CALLS.rule + 13, INK);
    come(half, 'the budget', X_NOTE, BUDGET.base - 4, INK);
    // The line at half of the budget: a retry is sent only while the bar of the last call reaches over it.
    bar(CALLS.left, BUDGET.base - (most / 2) * BUDGET.token, (rule.calls.length * CALLS.pitch - 2) * (m ? ease(half) : 1), 1, DIM);
    come(half, 'half', xOf(rule.calls.length) + 4, BUDGET.base - (most / 2) * BUDGET.token + 4, DIM);
  }
  row(rule.calls, CALLS.rule, scene.rule, m ? m.rule : 0);
  // In motion the bar of the budget after a call grows from the base with an ease as the call comes.
  rule.calls.slice(0, scene.rule).forEach((call, place) => {
    const high = Math.round(call[3] * BUDGET.token * (m ? ease(Math.min(1, m.rule - place)) : 1));
    if (high > 0) bar(xOf(place), BUDGET.base - high, CALLS.wide, high, call[3] > most / 2 ? GREEN : DIM);
  });

  // What the rule does.
  const note = (alpha, line, text, color) => rise(alpha, text, X_NOTE, NOTES.top + line * NOTES.row, color);
  note(scene.notes[0], 0, `a call that fails takes a token away, and a call that is answered gives ${shown(trace.back)} back, up to ${shown(most)}`, INK);
  note(scene.notes[1], 1, `a retry is sent only while the budget is over half: a green bar`, DIM);
  note(scene.notes[2], 2, 'every call counts, first tries and retries alike', DIM);

  // The practice variation.
  rise(scene.practice, 'practice: a request that the backend refuses is sent once and leaves the budget as it is', X_NOTE, TEXT.call, AMBER);

  rise(scene.shippedLine, `as shipped: ${several(shipped.made, 'call', 'calls')} for ${several(count, 'request', 'requests')}, ${shipped.outage} of them into the outage, and ${shipped.answered.length} answered`, X_NOTE, 386, RED);
  rise(scene.ruleLine, `with the rule: ${several(rule.made, 'call', 'calls')} for ${several(count, 'request', 'requests')}, ${rule.outage} of them into the outage, and ${rule.answered.length} answered`, X_NOTE, 404, GREEN);
  rise(scene.practiceLine, `practice: ${practice.answer.answered.length} requests answered in ${several(practice.answer.calls.length, 'call', 'calls')}; as the file shipped, ${practice.shipped.answered.length}`, X_NOTE, 422, AMBER);

  // The key.
  bar(29, 442, 16, 10, TRACK);
  label_(ctx, 'a call that is answered', 52, 451);
  bar(226, 442, 16, 10, RED);
  label_(ctx, 'one that fails', 249, 451);
  bar(362, 446, 16, 6, DIM);
  label_(ctx, 'the budget at half or under', 385, 451);
  bar(588, 442, 16, 10, GREEN);
  label_(ctx, 'the budget over half', 611, 451);
  bar(778, 444, 18, 6, AMBER);
  label_(ctx, 'practice', 803, 451);
  // The rings of the scene, over everything.
  if (m) drawRings(ctx, m.rings, (each) => each.box);
}
