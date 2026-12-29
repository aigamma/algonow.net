// The lesson's animation, without a DOM: the same measure, alert_shipped, and
// reasons as solution.py (and the longest_gap of the practice answer), run on
// the same twelve requests (python/fixtures/requests.json), recorded as a
// trace, laid out on a reading-pace timeline, and turned into a drawable scene
// for any moment. Tests compare the trace with
// python/fixtures/expected-trace.json, which the Python suite derives from the
// real functions, so the picture cannot drift.

import { clamp01, ramp, ease, got, away, ringsFor, drawRings } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// measure: the milliseconds to the first token, the tokens a second after the first chunk, the milliseconds in total, and the tokens.
export function measure(sent, chunks) {
  if (chunks.length === 0) return [null, null, null, 0];
  const first = chunks[0][0];
  const last = chunks[chunks.length - 1][0];
  let tokens = 0;
  for (const [, count] of chunks) tokens += count;
  const rate = last > first ? (tokens - chunks[0][1]) * 1000 / (last - first) : null;
  return [first - sent, rate, last - sent, tokens];
}

// alert_shipped: an alert when the total time is above its limit.
export const alertShipped = (total, limit) => total !== null && total > limit;

// reasons: the reasons for an alert, in words; an empty list means quiet.
export function reasons(first, rate, limits) {
  if (first === null) return ['no token'];
  const out = [];
  if (first > limits.first) out.push('slow start');
  if (rate !== null && rate < limits.rate) out.push('slow flow');
  return out;
}

// longest_gap, from the practice answer: the longest time between two chunks that follow each other.
export function longestGap(chunks) {
  let longest = 0;
  for (let place = 1; place < chunks.length; place += 1) longest = Math.max(longest, chunks[place][0] - chunks[place - 1][0]);
  return longest;
}

export function buildTrace(data) {
  const { limits, requests } = data;
  const rows = requests.map(([request, sent, chunks]) => {
    const [first, rate, total, tokens] = measure(sent, chunks);
    return { request, first, rate, total, tokens, offsets: chunks.map(([arrived]) => arrived - sent), shipped: alertShipped(total, limits.total), reasons: reasons(first, rate, limits), gap: longestGap(chunks) };
  });
  const withGap = rows.filter((row) => row.reasons.length > 0 || row.gap > limits.gap).map((row) => row.request);
  return {
    limits,
    requests: rows,
    shipped: rows.filter((row) => row.shipped).map((row) => row.request),
    ours: rows.filter((row) => row.reasons.length > 0).map((row) => row.request),
    practice: { alerts: withGap, stalled: rows.filter((row) => row.gap > limits.gap).map((row) => row.request) },
  };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The streams, the total time,
// what shipped, the time to the first token, the token rate, the totals, and
// the practice variation.
const DURATION = { intro: 4.4, total: 4.2, shipped: 4.6, first: 4.4, rate: 4.6, totals: 4.2, practice: 4.4 };

export const seconds = (milliseconds) => (milliseconds === null ? 'none' : `${(milliseconds / 1000).toFixed(1)} s`);

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const rows = trace.requests;
  const totals = rows.filter((row) => row.total !== null).map((row) => row.total);
  const slowStarts = rows.filter((row) => row.reasons.includes('slow start'));
  const slowFlows = rows.filter((row) => row.reasons.includes('slow flow'));
  const noToken = rows.filter((row) => row.reasons.includes('no token')).map((row) => row.request);
  const onlyShipped = trace.shipped.filter((name) => !trace.ours.includes(name));
  const both = trace.shipped.filter((name) => trace.ours.includes(name));
  const stalled = rows.find((row) => trace.practice.stalled.includes(row.request));
  push('intro', `${rows.length} requests, each drawn from the moment it was sent: a thin line while nothing arrives, then a bar with a tick for each chunk.`);
  push('total', `The dashboard kept one number, the time to the last token. Here it runs from ${seconds(Math.min(...totals))} to ${seconds(Math.max(...totals))}, and it grows with the length of the answer.`);
  push('shipped', `As shipped, an alert fires above ${seconds(trace.limits.total)} in total: ${trace.shipped.length} alerts. ${onlyShipped.length} of them are quiet with the two measures: ${onlyShipped.join(', ')}.`);
  push('first', `The first measure is the time to the first token. ${slowStarts.length} requests wait more than ${seconds(trace.limits.first)}, and ${noToken.join(', ')} never gets a token.`);
  push('rate', `The second measure is the tokens a second after the first chunk. ${slowFlows.map((row) => row.request).join(', ')} flows at ${slowFlows[0].rate.toFixed(1)}, under the limit of ${trace.limits.rate}.`);
  push('totals', `Each way raises ${trace.ours.length} alerts, and they agree on ${both.length}. The total time alerts on length, and the two measures on what a user feels.`);
  push('practice', `Practice variation: ${stalled.request} is quiet, and stood still for ${seconds(stalled.gap)}. The longest gap between two chunks finds it.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

// In motion a stream plays out along the 17 s of the axis in PLAY seconds: ten times as fast as it ran.
export const PLAY = 1.7;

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
  const rows = trace.requests.length;
  // In motion a ring closes on what each step finds: the part of each bar past the limit as its alert comes, each wait
  // past the limit of the first token, the request with no token, the stream that flows too slowly, and each request
  // on which both ways alert.
  const [rings, ring] = ringsFor(beat.kind, local);
  trace.requests.forEach((row, place) => {
    const y = rowY(place) + 3, past = (from, to) => ({ box: [xOf(from), y, xOf(to) - xOf(from), 16] });
    if (row.shipped) ring(past(trace.limits.total, row.total), RED, 'shipped', 1.2 + 1.6 * place / rows);
    if (row.first === null) ring({ box: [X0 - 4, y, 110, 16] }, GREEN, 'first', 1.2);
    if (row.reasons.includes('slow start')) ring(past(trace.limits.first, row.first), GREEN, 'first', 1.2);
    if (row.reasons.includes('slow flow')) ring(past(row.first, row.total), GREEN, 'rate', 0.6);
    if (row.shipped && row.reasons.length > 0) ring({ box: [X_SHIPPED - 6, y, X_RULE - X_SHIPPED + 84, 16] }, INK, 'totals', 0.5);
  });
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, limits: trace.limits, requests: trace.requests, shipped: trace.shipped, ours: trace.ours, practice: trace.practice,
    listed: state('intro', 0.4, 2.0) * rows,
    totals: state('total', 0.5, 1.6) * rows,
    totalLimit: state('shipped', 0.4, 0.6),
    shippedRows: state('shipped', 1.2, 1.6) * rows,
    firstLimit: state('first', 0.4, 0.6),
    slowStarts: state('first', 1.2, 0.8),
    slowFlows: state('rate', 0.6, 0.8),
    ruleRows: state('rate', 1.6, 1.6) * rows,
    shippedLine: state('shipped', 3.4, 0.5),
    ruleLine: state('rate', 3.6, 0.5),
    gapMark: state('practice', 0.5, 0.8),
    practiceLine: state('practice', 1.0, 0.5),
    finished,
    // In motion: how far each stream has played, from the moment its row comes in.
    motion: { rings, played: Array.from({ length: rows }, (_, k) => state('intro', 0.4 + 2 * k / rows, PLAY)) } };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', BAR = '#3a4560';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
export const X_ID = 28, X_TOKENS = 68, X0 = 130, X1 = 610, SPAN = 17000, X_SHIPPED = 640, X_RULE = 730, ROW_TOP = 84, ROW = 22;
export const xOf = (milliseconds) => X0 + milliseconds * (X1 - X0) / SPAN;
export const rowY = (place) => ROW_TOP + place * ROW;

function label(ctx, text, x, y, color = DIM, size = 10.5, align = 'left') {
  ctx.font = `${size}px ${MONO}`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

// The two chunks of a stream that are furthest apart, as milliseconds after the request.
export function widestGap(offsets) {
  let best = null;
  for (let place = 1; place < offsets.length; place += 1) {
    if (best === null || offsets[place] - offsets[place - 1] > best[1] - best[0]) best = [offsets[place - 1], offsets[place]];
  }
  return best;
}

export function drawScene(ctx, scene) {
  ctx.globalAlpha = 1;
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = 'alphabetic';
  ctx.lineWidth = 1;
  const m = scene.motion;
  // In motion a text that fades in rises into its place as it does.
  const up = (alpha) => (m ? away(alpha) : 0);
  const say = (alpha, text, x, y, color, size = 10.5, align = 'left') => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    label(ctx, text, x, y + up(alpha), color, size, align);
    ctx.globalAlpha = 1;
  };
  const rows = scene.requests.length;
  const bottom = rowY(rows);
  label(ctx, 'twelve streamed answers, each on the clock of its own request', X_ID, 30, INK, 13);
  label(ctx, 'request', X_ID - 4, 56, DIM, 9);
  label(ctx, 'tokens', X_TOKENS, 56, DIM, 9);
  label(ctx, 'seconds since the request was sent', X0, 56, DIM);
  if (scene.shippedRows > 0) label(ctx, 'as shipped', X_SHIPPED, 56, DIM);
  if (scene.ruleRows > 0) label(ctx, 'with the two measures', X_RULE, 56, DIM);
  for (const mark of [0, 4, 8, 12, 16]) label(ctx, `${mark}`, xOf(mark * 1000), bottom + 14, DIM, 9, 'center');

  scene.requests.forEach((row, place) => {
    const appear = clamp01(scene.listed - place);
    if (appear <= 0) return;
    const y = rowY(place);
    say(appear, row.request, X_ID, y + 15, INK);
    say(appear, `${row.tokens}`, X_TOKENS, y + 15, DIM);
    ctx.globalAlpha = appear;
    // In motion the stream plays out on the clock of its request: `c` milliseconds of it so far.
    const c = got(m?.played, place) * SPAN;
    if (row.first === null) {
      label(ctx, 'no token arrived', X0, y + 15 + up(appear), scene.slowStarts > 0 ? RED : DIM);
    } else {
      // The wait for the first token, and then the stream with a tick for each chunk.
      ctx.fillStyle = scene.slowStarts > 0 && row.first > scene.limits.first ? RED : DIM;
      ctx.fillRect(X0, y + 10, xOf(Math.min(row.first, c)) - X0, 2);
      if (c >= row.first) {
        ctx.fillStyle = scene.slowFlows > 0 && row.rate !== null && row.rate < scene.limits.rate ? RED : BAR;
        ctx.fillRect(xOf(row.first), y + 5, Math.max(2, xOf(Math.min(row.total, c)) - xOf(row.first)), 12);
      }
      // The practice variation: the longest gap of a stream that stood still. In motion it grows across the pause.
      if (scene.gapMark > 0 && scene.practice.stalled.includes(row.request)) {
        const [from, to] = widestGap(row.offsets);
        ctx.globalAlpha = scene.gapMark;
        ctx.fillStyle = AMBER;
        ctx.fillRect(xOf(from), y + 5, (xOf(to) - xOf(from)) * ease(m ? scene.gapMark : 1), 12);
        ctx.globalAlpha = appear;
      }
      ctx.fillStyle = INK;
      for (const offset of row.offsets) if (offset <= c) ctx.fillRect(xOf(offset) - 1, y + 3, 2, 16);
    }
    ctx.globalAlpha = 1;
    if (row.total !== null) say(clamp01(scene.totals - place), seconds(row.total), xOf(row.total) + 10, y + 15, DIM);
    say(clamp01(scene.shippedRows - place), row.shipped ? 'alert' : 'quiet', X_SHIPPED, y + 15, row.shipped ? RED : DIM);
    say(clamp01(scene.ruleRows - place), row.reasons.length > 0 ? row.reasons.join(' and ') : 'quiet', X_RULE, y + 15, row.reasons.length > 0 ? GREEN : DIM);
  });

  // The limit of what shipped, on the total time; and the limit of the first measure, on the wait.
  if (scene.totalLimit > 0) {
    ctx.globalAlpha = scene.totalLimit;
    ctx.fillStyle = RED;
    // In motion a limit grows down the rows as it fades in.
    ctx.fillRect(xOf(scene.limits.total), ROW_TOP - 4, 1, (bottom - ROW_TOP + 4) * ease(m ? scene.totalLimit : 1));
    label(ctx, `${seconds(scene.limits.total)} in total`, xOf(scene.limits.total) + 4, 76 + up(scene.totalLimit), RED, 9);
    ctx.globalAlpha = 1;
  }
  if (scene.firstLimit > 0) {
    ctx.globalAlpha = scene.firstLimit;
    ctx.fillStyle = GREEN;
    ctx.fillRect(xOf(scene.limits.first), ROW_TOP - 4, 1, (bottom - ROW_TOP + 4) * ease(m ? scene.firstLimit : 1));
    label(ctx, `${seconds(scene.limits.first)} to the first token`, xOf(scene.limits.first) + 4, 76 + up(scene.firstLimit), GREEN, 9);
    ctx.globalAlpha = 1;
  }

  const onlyShipped = scene.shipped.filter((name) => !scene.ours.includes(name));
  const onlyOurs = scene.ours.filter((name) => !scene.shipped.includes(name));
  const stalled = scene.requests.find((row) => scene.practice.stalled.includes(row.request));
  say(scene.shippedLine, `as shipped, by the total time: ${scene.shipped.length} alerts, and ${onlyShipped.length} of them are quiet with the two measures (${onlyShipped.join(' ')})`, X_ID, 390, RED);
  say(scene.ruleLine, `with the two measures: ${scene.ours.length} alerts, each with its reason, and ${onlyOurs.length} of them were quiet as shipped (${onlyOurs.join(' ')})`, X_ID, 408, GREEN);
  say(scene.practiceLine, `practice: the longest gap finds ${stalled.request}, which stood still for ${seconds(stalled.gap)} at an average of ${stalled.rate.toFixed(1)} tokens a second`, X_ID, 426, AMBER);

  // The key.
  let x = X_ID;
  ctx.fillStyle = DIM; ctx.fillRect(x, 458, 22, 2);
  label(ctx, 'waiting for the first token', x + 30, 462);
  x += 240;
  ctx.fillStyle = BAR; ctx.fillRect(x, 452, 30, 12);
  ctx.fillStyle = INK; ctx.fillRect(x + 6, 450, 2, 16); ctx.fillRect(x + 18, 450, 2, 16);
  label(ctx, 'the stream, with a tick for each chunk', x + 38, 462);
  x += 320;
  ctx.fillStyle = RED; ctx.fillRect(x, 452, 22, 12);
  label(ctx, 'beyond a limit', x + 30, 462);
  if (m) drawRings(ctx, m.rings, (one) => one.box);
  ctx.globalAlpha = 1;
}
