// The lesson's animation, without a DOM: the same serve_shipped, serve, and
// waited as solution.py (and the serve and fresh of the practice answer), run
// on the same twelve requests (python/fixtures/requests.json), recorded as a
// trace, laid out on a reading-pace timeline, and turned into a drawable scene
// for any moment. Tests compare the trace with
// python/fixtures/expected-trace.json, which the Python suite derives from the
// real functions, so the picture cannot drift.

import { ease, away, ringsFor, drawRings } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// serve_shipped: from the cache when the answer is there, and a model call when it is not.
export function serveShipped(requests, duration) {
  const ready = new Map();        // prompt -> the time from which its answer is in the cache
  let calls = 0;
  const answers = [];
  for (const [arrival, prompt] of requests) {
    if (ready.has(prompt) && ready.get(prompt) <= arrival) answers.push(['cache', arrival]);
    else {
      calls += 1;
      const done = arrival + duration;
      if (!ready.has(prompt)) ready.set(prompt, done);
      answers.push(['call', done]);
    }
  }
  return [calls, answers];
}

// serve: a request whose answer is being worked on waits for that call. `fresh` is the practice variation's:
// whether an answer in the cache may still be used; without it an answer never grows old.
export function serve(requests, duration, fresh = () => true) {
  const ready = new Map();        // prompt -> the time at which its call is done
  let calls = 0;
  const answers = [];
  for (const [arrival, prompt] of requests) {
    if (ready.has(prompt) && ready.get(prompt) > arrival) answers.push(['wait', ready.get(prompt)]);
    else if (ready.has(prompt) && fresh(ready.get(prompt), arrival)) answers.push(['cache', arrival]);
    else {
      calls += 1;
      ready.set(prompt, arrival + duration);
      answers.push(['call', ready.get(prompt)]);
    }
  }
  return [calls, answers];
}

// waited: the seconds that all the requests together waited for their answers.
export const waited = (requests, answers) => requests.reduce((total, [arrival], place) => total + answers[place][1] - arrival, 0);

const round = (value, places) => Math.round(value * 10 ** places) / 10 ** places;

export function buildTrace(data) {
  const { duration, requests, practice } = data;
  const [shippedCalls, shipped] = serveShipped(requests, duration);
  const [calls, answers] = serve(requests, duration);
  const prompts = [];
  for (const [, prompt] of requests) if (!prompts.includes(prompt)) prompts.push(prompt);
  const more = [...requests, ...practice.later];
  return {
    duration,
    prompts,
    requests: requests.map(([arrival, prompt], place) => ({ arrival, prompt, shipped: { how: shipped[place][0], at: round(shipped[place][1], 3) }, rule: { how: answers[place][0], at: round(answers[place][1], 3) } })),
    shipped: { calls: shippedCalls, waited: round(waited(requests, shipped), 1) },
    rule: { calls, waited: round(waited(requests, answers), 1), waits: answers.filter(([how]) => how === 'wait').length, hits: answers.filter(([how]) => how === 'cache').length },
    practice: { requests: more.length, ttl: practice.ttl, calls: serve(more, duration, (done, arrival) => arrival - done <= practice.ttl)[0], callsBefore: serve(more, duration)[0] },
  };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The requests, what shipped,
// its count, the one call for each prompt, the requests that wait, the
// totals, and the practice variation.
const DURATION = { intro: 4.2, shipped: 4.6, count: 4.2, rule: 4.4, wait: 4.6, totals: 4.4, practice: 4.4 };

// The requests for the first prompt that arrive before its first call is done, the first of them included: the
// caption of what shipped counts them, and the rings of that step close around them. The first request starts the
// first call, so that call is done a call's length after it arrives.
const earlyPlaces = (trace) => trace.requests.flatMap((request, place) => (request.prompt === trace.prompts[0] && request.arrival < trace.requests[0].arrival + trace.duration ? [place] : []));

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { shipped, rule, practice } = trace;
  const total = trace.requests.length;
  const last = trace.requests[total - 1].arrival;
  const early = earlyPlaces(trace).length;
  const leaders = trace.requests.filter((request) => request.rule.how === 'call');
  push('intro', `${total} requests for ${trace.prompts.length} prompts arrive within ${last} seconds. A model call takes ${trace.duration} seconds, and the cache is empty at the start.`);
  push('shipped', `As shipped, a request that does not find its answer in the cache starts a call of its own. ${early} requests for the ${trace.prompts[0]} arrive before the first call is done.`);
  push('count', `That is ${shipped.calls} model calls for ${trace.prompts.length} answers. The cache is filled when the first call is done, and helps only the requests that come after that.`);
  push('rule', `With the rule, the first request for a prompt starts a call, and the time at which it will be done is written down: ${leaders.map((request) => request.rule.at.toFixed(1)).join(' and ')}.`);
  push('wait', `A request that arrives while that call is in flight waits for it and starts none: ${rule.waits} requests wait, and each is answered sooner than a call of its own would answer it.`);
  push('totals', `With the rule there are ${rule.calls} model calls where ${shipped.calls} were made, and the requests wait ${rule.waited.toFixed(1)} seconds in all where they waited ${shipped.waited.toFixed(1)}.`);
  push('practice', `Practice variation: an answer may be used for ${practice.ttl} seconds. Then ${practice.requests} requests need ${practice.calls} model calls, where an answer that never grows old needs ${practice.callsBefore}.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ramp = (t, from, duration) => clamp01((t - from) / duration);

// The drawable state at `elapsed` seconds: how many requests are listed, how
// many rows of each panel are drawn, and the caption.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf(kind) ? 1 : (beatIndex === indexOf(kind) ? ramp(local, from, duration) : 0));
  const rows = trace.requests.length;
  // Rings close where the captions point: in red around each call as shipped for the first prompt that starts before
  // its first call is done, the first included, one after another once every call as shipped is drawn; in red on the
  // count as shipped once it is written whole, and then in white around each answer from the cache as shipped, which
  // comes only once the first call is done; in green around the call of each prompt with the rule once both are drawn;
  // in white around the wait that is answered the most sooner than its call as shipped, and then in red around that
  // call, once every wait is drawn; and, in the step of the totals, on the count as shipped in red and on the count
  // with the rule in green. Several rings of one kind start within 0.6 seconds (0.4 for the calls with the rule), so
  // that every ring is gone before its step ends. A ring stands 3 px around a mark, over the height of its row, and 3
  // px around a text at 6.3 px a character, from 11 px over its foot to 3 px under it.
  const [rings, ring] = ringsFor(beat.kind, local), places = trace.requests.map((request, place) => place);
  const markAt = (panel, place, answer) => { const x = xOf(trace.requests[place].arrival) - 3;
    return { box: [answer.how === 'cache' ? x - 3 : x, rowY(panel, place), answer.how === 'cache' ? 13 : xOf(answer.at) - x + 3, ROW] }; };
  const countAt = (panel, text) => ({ box: [xOf(SECONDS) - 6.3 * text.length - 3, PANELS[panel] - 19, 6.3 * text.length + 6, 14] });
  const inTurn = (list, color, of, from, spread, boxOf) => list.forEach((place, order) => ring(boxOf(place), color, of, from + (spread * order) / Math.max(1, list.length - 1)));
  const [shippedCount, ruleCount] = countsOf(trace);
  inTurn(earlyPlaces(trace), RED, 'shipped', 3.1, 0.6, (place) => markAt('shipped', place, trace.requests[place].shipped));
  ring(countAt('shipped', shippedCount), RED, 'count', 1.2);
  inTurn(places.filter((place) => trace.requests[place].shipped.how === 'cache'), INK, 'count', 2.2, 0.6, (place) => markAt('shipped', place, trace.requests[place].shipped));
  inTurn(places.filter((place) => trace.requests[place].rule.how === 'call'), GREEN, 'rule', 2.3, 0.4, (place) => markAt('rule', place, trace.requests[place].rule));
  const waits = places.filter((place) => trace.requests[place].rule.how === 'wait'), sooner = (place) => trace.requests[place].shipped.at - trace.requests[place].rule.at;
  const most = waits.reduce((best, place) => (best < 0 || sooner(place) > sooner(best) + 1e-9 ? place : best), -1);
  if (most >= 0) { ring(markAt('rule', most, trace.requests[most].rule), INK, 'wait', 3.1); ring(markAt('shipped', most, trace.requests[most].shipped), RED, 'wait', 3.5); }
  ring(countAt('shipped', shippedCount), RED, 'totals', 2.2);
  ring(countAt('rule', ruleCount), GREEN, 'totals', 2.8);
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, duration: trace.duration, prompts: trace.prompts, requests: trace.requests,
    shipped: trace.shipped, rule: trace.rule, practice: trace.practice,
    listed: state('intro', 0.4, 1.8) * rows,
    shippedRows: state('shipped', 0.6, 2.4) * rows,
    shippedLine: state('count', 0.5, 0.5),
    leaders: state('rule', 0.6, 1.4),
    others: state('wait', 0.6, 2.2) * rows,
    ruleLine: state('totals', 0.5, 0.5),
    practiceLine: state('practice', 0.6, 0.5),
    // In motion the parts above come as they fade in, and the rings close.
    motion: { rings },
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', AXIS = '#3a4560';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
export const X_LABEL = 28, X0 = 150, PER_SECOND = 100, PANELS = { shipped: 70, rule: 252 }, ROW = 13, SECONDS = 7;
export const xOf = (seconds) => X0 + PER_SECOND * seconds;
export const rowY = (panel, place) => PANELS[panel] + place * ROW;
// The two counts over the panels: as shipped, and with the rule.
const countsOf = ({ shipped, rule }) => [shipped, rule].map((one) => `${one.calls} model calls, and ${one.waited.toFixed(1)} seconds of waiting in all`);

function label(ctx, text, x, y, color = DIM, size = 10.5, align = 'left') {
  ctx.font = `${size}px ${MONO}`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

// One request in one panel: a thick bar for a model call, a thin line for a wait, and a small square for an answer from the cache.
// In motion a call and a wait grow with an ease, and an answer from the cache fades and rises into its place as its row
// comes, where at rest it stands whole at once.
function mark(ctx, panel, place, request, answer, color, grown = 1, m = undefined) {
  const y = rowY(panel, place);
  const long = (xOf(answer.at) - xOf(request.arrival)) * (m ? ease(grown) : grown);
  if (answer.how === 'call') {
    ctx.fillStyle = color;
    ctx.fillRect(xOf(request.arrival), y + 3, long, 7);
  } else if (answer.how === 'wait') {
    ctx.fillStyle = INK;
    ctx.fillRect(xOf(request.arrival), y + 6, long, 2);
  } else {
    ctx.globalAlpha = m ? grown : 1;
    ctx.fillStyle = INK;
    ctx.fillRect(xOf(request.arrival) - 3, y + 3 + (m ? away(grown) : 0), 7, 7);
    ctx.globalAlpha = 1;
  }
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
  // In motion a part that fades in rises DROP px into its place as it does, where at rest it fades in where it stands.
  const m = scene.motion, lift = (p) => (m ? away(p) : 0);
  const rise = (alpha, text, x, y, color, size, align) => say(alpha, text, x, y + lift(alpha), color, size, align);
  const rows = scene.requests.length;
  const { shipped, rule, practice } = scene;
  label(ctx, 'twelve requests on one clock: from the arrival of each to its answer', X_LABEL, 30, INK, 13);

  // The clock: a faint line at every second through both panels, and the seconds under the lower one.
  for (let second = 0; second <= SECONDS; second += 1) {
    ctx.fillStyle = AXIS;
    ctx.fillRect(xOf(second), PANELS.shipped - 2, 1, rows * ROW + 4);
    ctx.fillRect(xOf(second), PANELS.rule - 2, 1, rows * ROW + 4);
    label(ctx, `${second} s`, xOf(second), PANELS.rule + rows * ROW + 16, DIM, 10.5, 'center');
  }
  label(ctx, 'as shipped', X_LABEL, PANELS.shipped - 8, INK);
  label(ctx, 'with the rule', X_LABEL, PANELS.rule - 8, INK);

  scene.requests.forEach((request, place) => {
    const appear = clamp01(scene.listed - place);
    if (appear <= 0) return;
    const name = `${request.arrival.toFixed(1)} ${request.prompt.split(' ')[0]}`;
    for (const panel of ['shipped', 'rule']) {
      const y = rowY(panel, place) + lift(appear);
      say(appear, name, X_LABEL, y + 10, DIM);
      // The moment of arrival.
      ctx.globalAlpha = appear;
      ctx.fillStyle = DIM;
      ctx.fillRect(xOf(request.arrival), y + 2, 1, 9);
      ctx.globalAlpha = 1;
    }
    const drawn = clamp01(scene.shippedRows - place);
    if (drawn > 0) mark(ctx, 'shipped', place, request, request.shipped, RED, drawn, m);
    if (request.rule.how === 'call') {
      if (scene.leaders > 0) mark(ctx, 'rule', place, request, request.rule, GREEN, scene.leaders, m);
    } else {
      const later = clamp01(scene.others - place);
      if (later > 0) mark(ctx, 'rule', place, request, request.rule, GREEN, later, m);
    }
  });

  const [shippedCount, ruleCount] = countsOf(scene);
  rise(scene.shippedLine, shippedCount, xOf(SECONDS), PANELS.shipped - 8, RED, 10.5, 'right');
  rise(scene.ruleLine, ruleCount, xOf(SECONDS), PANELS.rule - 8, GREEN, 10.5, 'right');
  rise(scene.practiceLine, `practice: when an answer may be used for ${practice.ttl} seconds, ${practice.requests} requests need ${practice.calls} model calls, and not ${practice.callsBefore}`, X_LABEL, 444, AMBER);

  // The key.
  let x = X_LABEL;
  ctx.fillStyle = RED; ctx.fillRect(x, 458, 9, 7);
  ctx.fillStyle = GREEN; ctx.fillRect(x + 9, 458, 9, 7);
  label(ctx, 'a model call', x + 26, 466);
  x += 150;
  ctx.fillStyle = INK; ctx.fillRect(x, 461, 18, 2);
  label(ctx, 'waiting for a call that another request started', x + 26, 466);
  x += 370;
  ctx.fillStyle = INK; ctx.fillRect(x + 5, 458, 7, 7);
  label(ctx, 'answered from the cache', x + 26, 466);
  ctx.globalAlpha = 1;
  // The rings of the scene, over everything.
  if (m) drawRings(ctx, m.rings, (each) => each.box);
}
