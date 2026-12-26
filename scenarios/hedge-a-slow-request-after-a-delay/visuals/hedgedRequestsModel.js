// The lesson's animation, without a DOM: the same percentile, waited_shipped,
// waited, and replies as solution.py (and the practice answer's work), run on
// the same twenty calls (python/fixtures/calls.json), recorded as a trace,
// laid out on a reading-pace timeline, and turned into a drawable scene for
// any moment. Tests compare the trace with python/fixtures/expected-trace.json,
// which the Python suite derives from the real functions, so the picture
// cannot drift.

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// percentile: the smallest value with p percent of the values at or below it.
export function percentile(values, p) {
  const ordered = [...values].sort((one, other) => one - other);
  const rank = Math.ceil(p * ordered.length / 100);
  return ordered[Math.max(rank, 1) - 1];
}

// waited_shipped: wait for the first attempt up to the timeout, then start a second one.
export function waitedShipped(first, second, timeout) {
  if (first <= timeout) return first;
  return timeout + second;
}

// waited: ask a second replica after the delay, and take the answer that comes first.
export function waited(first, second, delay) {
  return Math.min(first, delay + second);
}

// replies: the seconds until the reply of every call, and the attempts made.
export function replies(calls, wait, limit) {
  const seconds = [];
  let attempts = 0;
  for (const [first, second] of calls) {
    seconds.push(wait(first, second, limit));
    attempts += 1;
    if (first > limit) attempts += 1;
  }
  return [seconds, attempts];
}

// work, from the practice answer: both attempts are stopped at the moment of the reply.
export function work(first, second, delay) {
  if (first <= delay) return first;
  const reply = waited(first, second, delay);
  return reply + (reply - delay);
}

export function totalWork(calls, delay) {
  let total = 0;
  for (const [first, second] of calls) total += work(first, second, delay);
  return total;
}

const rounded = (value, places) => Math.round(value * 10 ** places) / 10 ** places;

export function buildTrace(data) {
  const { timeout, share, calls } = data;
  const firsts = calls.map(([first]) => first);
  const delay = percentile(firsts, share);
  const [old, oldAttempts] = replies(calls, waitedShipped, timeout);
  const [now, nowAttempts] = replies(calls, waited, delay);
  let full = 0;
  let single = 0;
  for (const [first, second] of calls) {
    single += first;
    full += first;
    if (first > delay) full += second;
  }
  const numbers = (seconds, attempts) => ({ median: rounded(percentile(seconds, 50), 2), p95: rounded(percentile(seconds, 95), 2), slowest: rounded(Math.max(...seconds), 2), attempts });
  return {
    timeout,
    share,
    delay,
    calls: calls.map(([first, second], place) => ({ first, second, secondSent: first > delay, shipped: rounded(old[place], 2), rule: rounded(now[place], 2) })),
    slow: calls.map(([first], place) => (first > delay ? place + 1 : 0)).filter((number) => number > 0),
    shipped: numbers(old, oldAttempts),
    rule: numbers(now, nowAttempts),
    practice: { stopped: rounded(totalWork(calls, delay), 2), full: rounded(full, 2), single: rounded(single, 2) },
  };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The calls on one clock, what
// shipped, the delay, the second attempts, what happens to the tail, what
// it costs, and the practice variation.
const DURATION = { intro: 4.4, shipped: 4.6, delay: 4.2, hedge: 4.8, tail: 4.4, cost: 4.2, practice: 4.4 };

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { calls, timeout, delay, share, shipped, rule, practice, slow } = trace;
  const two = (value) => value.toFixed(2);
  const usual = calls.filter((call) => !call.secondSent).length;
  const [one, other] = slow.map((number) => ({ number, ...calls[number - 1] }));
  push('intro', `${calls.length} calls, one line each, as long as the first attempt takes. ${usual} answer within ${two(delay)} seconds; call ${one.number} takes ${two(one.first)}, and call ${other.number} takes ${two(other.first)}.`);
  push('shipped', `As shipped, a call waits up to ${two(timeout)} seconds and then asks again. Call ${one.number} waits its ${two(one.shipped)} in full; call ${other.number} is dropped at ${two(timeout)} and answered at ${two(other.shipped)}.`);
  push('delay', `The rule sets a delay where ${share} in a hundred first attempts have answered: ${two(delay)} seconds.`);
  push('hedge', `A call without an answer by then asks a second replica, and takes the answer that comes first: call ${one.number} after ${two(one.rule)} seconds, call ${other.number} after ${two(other.rule)}.`);
  push('tail', `The usual call is not touched: the median stays ${two(rule.median)}. The 95th percentile falls from ${two(shipped.p95)} to ${two(rule.p95)}, and the slowest reply from ${two(shipped.slowest)} to ${two(rule.slowest)}.`);
  push('cost', `The price is one attempt: ${rule.attempts} for the ${calls.length} calls, where the timeout made ${shipped.attempts}.`);
  push('practice', `Practice variation: stop the attempt that lost. The ${calls.length} calls then cost ${two(practice.stopped)} replica seconds, not ${two(practice.full)}.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ramp = (t, from, duration) => clamp01((t - from) / duration);
export const CLOCK_END = 5.4;           // the seconds of call time that the opening clock runs through

// The drawable state at `elapsed` seconds: how far every bar, mark, and line is on show, and the caption.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf(kind) ? 1 : (beatIndex === indexOf(kind) ? ramp(local, from, duration) : 0));
  const clock = state('intro', 0.5, 3.0) * CLOCK_END;
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, timeout: trace.timeout, delay: trace.delay, share: trace.share,
    shipped: trace.shipped, rule: trace.rule, practice: trace.practice, clock,
    rows: trace.calls.map((call, place) => {
      const dropped = call.first > trace.timeout;
      return { number: place + 1, ...call,
        grown: Math.min(call.first, clock),
        dropped: dropped ? state('shipped', 1.2, 0.6) : 0,
        shippedSecond: dropped ? state('shipped', 1.8, 0.9) : 0,
        shippedMark: call.secondSent ? state('shipped', 2.8, 0.4) : 0,
        hedge: call.secondSent ? state('hedge', 0.6, 1.4) : 0,
        ruleMark: call.secondSent ? state('hedge', 2.2, 0.4) : 0,
        passed: call.secondSent ? state('hedge', 2.6, 0.6) : 0 };
    }),
    axes: state('intro', 0.1, 0.4),
    timeoutLine: state('shipped', 0.4, 0.5),
    delayLine: state('delay', 0.5, 0.6),
    shippedLine: state('shipped', 3.4, 0.5),
    ruleLine: state('hedge', 3.4, 0.5),
    tailLine: state('tail', 0.5, 0.5),
    costLine: state('cost', 0.5, 0.5),
    practiceLine: state('practice', 0.5, 0.5),
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', GRID = '#1d2638';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c', BAR = '#8696b8';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
export const LEFT = 28, X0 = 62, PER_SECOND = 150, ROW_TOP = 60, ROW_STEP = 12.4, AXIS_Y = 308;

export const xOf = (seconds) => X0 + seconds * PER_SECOND;
export const rowY = (place) => ROW_TOP + place * ROW_STEP;

function label(ctx, text, x, y, color = DIM, size = 10.5, align = 'left') {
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
  ctx.lineWidth = 1;
  const two = (value) => value.toFixed(2);
  const say = (alpha, text, x, y, color, size = 10.5, align = 'left') => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    label(ctx, text, x, y, color, size, align);
    ctx.globalAlpha = 1;
  };
  const bar = (alpha, from, to, y, height, color) => {
    if (alpha <= 0 || to <= from) return;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.fillRect(xOf(from), y, xOf(to) - xOf(from), height);
    ctx.globalAlpha = 1;
  };
  const dashes = (alpha, seconds, color) => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    for (let y = ROW_TOP - 8; y < AXIS_Y; y += 8) ctx.fillRect(xOf(seconds), y, 1, 4);
    ctx.globalAlpha = 1;
  };
  label(ctx, 'twenty calls on one clock: as shipped, and with a second attempt after a delay', LEFT, 30, INK, 13);

  // The clock: seconds since a call was sent.
  if (scene.axes > 0) {
    ctx.globalAlpha = scene.axes;
    ctx.fillStyle = GRID;
    ctx.fillRect(X0, AXIS_Y, xOf(5.4) - X0, 1);
    for (const seconds of [0, 1, 2, 3, 4, 5]) {
      ctx.fillStyle = GRID;
      ctx.fillRect(xOf(seconds), AXIS_Y, 1, 4);
      label(ctx, two(seconds), xOf(seconds), AXIS_Y + 16, DIM, 10.5, 'center');
    }
    label(ctx, 'seconds', xOf(5.4) + 10, AXIS_Y + 16, INK, 10.5, 'right');
    label(ctx, 'call', X0 - 10, ROW_TOP - 12, INK, 10.5, 'right');
    for (const row of scene.rows) label(ctx, String(row.number), X0 - 10, rowY(row.number - 1) + 4, DIM, 9.5, 'right');
    ctx.globalAlpha = 1;
  }
  dashes(scene.timeoutLine, scene.timeout, RED);
  say(scene.timeoutLine, `timeout ${two(scene.timeout)}`, xOf(scene.timeout) + 6, ROW_TOP - 12, RED);
  dashes(scene.delayLine, scene.delay, GREEN);
  say(scene.delayLine, `delay ${two(scene.delay)}`, xOf(scene.delay) + 6, ROW_TOP - 12, GREEN);

  for (const row of scene.rows) {
    const y = rowY(row.number - 1);
    // The first attempt: in full up to the reply of the rule, fainter beyond it once that reply is known,
    // and fainter beyond the timeout once the attempt is dropped there.
    const limit = row.first > scene.timeout ? scene.timeout : row.first;
    const pieces = [[0, Math.min(row.grown, row.rule), 1], [row.rule, Math.min(row.grown, limit), 1 - 0.65 * row.passed],
      [scene.timeout, row.first > scene.timeout ? row.grown : 0, 1 - 0.65 * Math.max(row.passed, row.dropped)]];
    const joined = [];                  // neighbors that are equally solid are drawn as one piece, so that no seam shows
    for (const [from, to, alpha] of pieces) {
      if (to <= from) continue;
      const last = joined[joined.length - 1];
      if (last && last[1] === from && last[2] === alpha) last[1] = to;
      else joined.push([from, to, alpha]);
    }
    for (const [from, to, alpha] of joined) bar(alpha, from, to, y - 3, 5, BAR);
    // The second attempts: the one that shipped starts at the timeout, the one of the rule at the delay.
    bar(1, scene.timeout, scene.timeout + row.second * row.shippedSecond, y + 3, 3, RED);
    bar(1, scene.delay, scene.delay + row.second * row.hedge, y + 3, 3, GREEN);
    // The moment of the reply, both ways.
    if (row.shippedMark > 0) { ctx.globalAlpha = row.shippedMark; ctx.fillStyle = RED; ctx.fillRect(xOf(row.shipped), y - 5, 2, 12); ctx.globalAlpha = 1; }
    if (row.ruleMark > 0) { ctx.globalAlpha = row.ruleMark; ctx.fillStyle = GREEN; ctx.fillRect(xOf(row.rule), y - 5, 2, 12); ctx.globalAlpha = 1; }
  }

  const { shipped, rule, practice } = scene;
  say(scene.shippedLine, `as shipped, a timeout of ${two(scene.timeout)}: median ${two(shipped.median)}, p95 ${two(shipped.p95)}, slowest ${two(shipped.slowest)}, ${shipped.attempts} attempts`, LEFT, 352, RED);
  say(scene.ruleLine, `with the rule, a delay of ${two(scene.delay)}: median ${two(rule.median)}, p95 ${two(rule.p95)}, slowest ${two(rule.slowest)}, ${rule.attempts} attempts`, LEFT, 370, GREEN);
  say(scene.tailLine, `the median stays ${two(rule.median)}; the 95th percentile falls from ${two(shipped.p95)} to ${two(rule.p95)}, the slowest reply from ${two(shipped.slowest)} to ${two(rule.slowest)}`, LEFT, 388, INK);
  say(scene.costLine, `the price: ${rule.attempts - shipped.attempts} attempt more, ${rule.attempts} where the timeout made ${shipped.attempts}`, LEFT, 406, INK);
  say(scene.practiceLine, `practice: with the losing attempt stopped, ${two(practice.stopped)} replica seconds, not ${two(practice.full)}`, LEFT, 424, AMBER);

  // The key.
  let x = LEFT;
  ctx.fillStyle = BAR; ctx.fillRect(x, 456, 18, 5);
  label(ctx, 'first attempt', x + 26, 464);
  x += 150;
  ctx.fillStyle = RED; ctx.fillRect(x, 458, 18, 3);
  label(ctx, 'second attempt as shipped', x + 26, 464);
  x += 226;
  ctx.fillStyle = GREEN; ctx.fillRect(x, 458, 18, 3);
  label(ctx, 'second attempt with the rule', x + 26, 464);
  x += 246;
  ctx.fillStyle = RED; ctx.fillRect(x, 453, 2, 12);
  ctx.fillStyle = GREEN; ctx.fillRect(x + 8, 453, 2, 12);
  label(ctx, 'the reply of a slow call', x + 20, 464);
  ctx.globalAlpha = 1;
}
