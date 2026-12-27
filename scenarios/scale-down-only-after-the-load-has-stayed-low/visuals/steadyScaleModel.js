// The lesson's animation, without a DOM: the same wanted, as_shipped,
// by_the_rule, and run as solution.py (and the wanted of the practice
// answer), run on the same 24 minutes of load (python/fixtures/loads.json),
// recorded as a trace, laid out on a reading-pace timeline, and turned into a
// drawable scene for any moment. Tests compare the trace with
// python/fixtures/expected-trace.json, which the Python suite derives from the
// real functions, so the picture cannot drift.

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// wanted: the replicas that a minute with so many requests needs.
export const wanted = (load, capacity) => Math.ceil(load / capacity);

// as_shipped: the plan for a minute is what the minute before needed.
export const asShipped = (loads, start, capacity) => [start, ...loads.slice(0, -1).map((load) => wanted(load, capacity))];

// by_the_rule: the plan for a minute is the highest number wanted in the `window` minutes before it.
export function byTheRule(loads, start, capacity, window) {
  const wants = loads.map((load) => wanted(load, capacity));
  const plan = [start];
  for (let minute = 1; minute < loads.length; minute += 1) plan.push(Math.max(...wants.slice(Math.max(0, minute - window), minute)));
  return plan;
}

// run: play a plan against the load. A replica that is started answers from `warmup` minutes later, and the newest
// replicas are stopped first.
export function run(plan, loads, capacity, warmup) {
  let readyAt = Array(plan[0]).fill(0);
  const ready = [], away = [];
  let starts = 0, paid = 0;
  loads.forEach((load, minute) => {
    const missing = plan[minute] - readyAt.length;
    if (missing > 0) {
      starts += missing;
      readyAt = readyAt.concat(Array(missing).fill(minute + warmup));
    } else readyAt = readyAt.slice(0, plan[minute]);
    const answering = readyAt.filter((at) => at <= minute).length;
    ready.push(answering);
    away.push(Math.max(0, load - answering * capacity));
    paid += readyAt.length;
  });
  return { ready, away, starts, paid };
}

// wanted of the practice answer: never fewer than `least` replicas.
export const wantedAtLeast = (load, capacity, least = 1) => Math.max(least, wanted(load, capacity));

const sum = (numbers) => numbers.reduce((total, number) => total + number, 0);

export function buildTrace(data) {
  const { capacity, warmup, window, start, loads } = data;
  const played = (plan) => { const out = run(plan, loads, capacity, warmup); return { plan, ready: out.ready, away: out.away, starts: out.starts, lost: sum(out.away), paid: out.paid }; };
  const ruled = byTheRule(loads, start, capacity, window);
  const { night, least } = data.practice;
  return { capacity, warmup, window, start, loads, wants: loads.map((load) => wanted(load, capacity)), shipped: played(asShipped(loads, start, capacity)), ruled: played(ruled),
    falls: ruled.map((count, minute) => minute).filter((minute) => minute > 0 && ruled[minute] < ruled[minute - 1]),
    practice: { night, least, plain: night.map((load) => wanted(load, capacity)), kept: night.map((load) => wantedAtLeast(load, capacity, least)) } };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The load, the plan that
// shipped, what it does, the plan of the rule, what that does, the moment
// the rule lets go, and the practice variation.
const DURATION = { start: 4.2, plan: 4.4, ready: 4.6, rule: 4.4, held: 4.6, down: 4.0, practice: 4.2 };
export const several = (count, single, many) => (count === 1 ? `1 ${single}` : `${count} ${many}`);
// How often a line of numbers changes from one minute to the next.
export const changes = (numbers) => numbers.filter((number, place) => place > 0 && number !== numbers[place - 1]).length;

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { capacity, warmup, window, loads, wants, shipped, ruled, falls, practice } = trace;
  const total = sum(loads);
  const lowest = Math.min(...wants), highest = Math.max(...wants);
  push('start', `The requests of ${several(loads.length, 'minute', 'minutes')}: ${total} in all. One replica answers ${capacity} requests a minute, so the load wants ${lowest === highest ? `${several(lowest, 'replica', 'replicas')} all the time` : `${lowest} to ${highest} replicas, and what it wants changes ${several(changes(wants), 'time', 'times')}`}.`);
  push('plan', `As shipped, the plan for a minute is what the minute before needed. The plan changes ${several(changes(shipped.plan), 'time', 'times')}: every dip stops a replica, and every rise starts one.`);
  push('ready', `A new replica answers ${several(warmup, 'minute', 'minutes')} after its start, and by then the plan has often stopped it again. ${several(shipped.starts, 'start', 'starts')}, and ${shipped.lost} of ${total} requests turned away. At most ${several(Math.max(...shipped.ready), 'replica was', 'replicas were')} ever ready, where the plan asked for up to ${Math.max(...shipped.plan)}.`);
  push('rule', `With the rule, the plan for a minute is the most replicas wanted in the ${several(window, 'minute', 'minutes')} before it. It rises at once, and it changes ${several(changes(ruled.plan), 'time', 'times')} where the plan that shipped changed ${changes(shipped.plan)}.`);
  push('held', `${several(ruled.starts, 'start', 'starts')}, and a replica that is ready stays through every dip: ${ruled.lost} of ${total} requests are turned away. The price is ${ruled.paid} replica minutes, where what shipped paid ${shipped.paid}.`);
  push('down', falls.length > 0
    ? `The rule does scale down: the plan falls at minute ${falls[0]}, after ${several(Math.min(window, falls[0]), 'minute that', 'minutes in a row that')} wanted no more than ${several(ruled.plan[falls[0]], 'replica', 'replicas')}.`
    : `On this load the plan of the rule never falls: no ${several(window, 'minute', 'minutes')} in a row were quiet.`);
  push('practice', `Practice variation: a floor. In a night with minutes of no requests the load wants ${several(Math.min(...practice.plain), 'replica', 'replicas')}, and the first request of the morning waits for one to load. With a floor of ${practice.least}, the plan never falls under ${practice.least}.`);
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
  const minutes = trace.loads.length;
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace,
    // The upper chart: its lines across, and the bars of the load, minute by minute.
    grid: state('start', 0.2, 0.4),
    bars: Math.ceil(state('start', 0.6, 2.2) * minutes),
    // What shipped: the minutes of its plan that are drawn, then the minutes of the replicas that are ready, with
    // the requests turned away, and then its totals.
    shippedPlan: Math.ceil(state('plan', 0.4, 2.6) * minutes),
    shippedReady: Math.ceil(state('ready', 0.4, 2.4) * minutes),
    shippedTotals: state('ready', 3.1, 0.5),
    shippedLine: state('ready', 3.7, 0.5),
    // The rule: the lower chart with the same load, then the same three.
    ruleChart: state('rule', 0.3, 0.5),
    rulePlan: Math.ceil(state('rule', 1.0, 2.6) * minutes),
    ruleReady: Math.ceil(state('held', 0.4, 2.4) * minutes),
    ruleTotals: state('held', 3.1, 0.5),
    ruleLine: state('held', 3.7, 0.5),
    // The quiet minutes after which the plan of the rule falls.
    quiet: state('down', 0.5, 0.6),
    // The practice variation: a night, and its floor.
    practiceChart: state('practice', 0.4, 0.6),
    practiceFloor: state('practice', 1.4, 0.6),
    practiceLine: state('practice', 2.4, 0.5),
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', TRACK = '#33405c';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
// Two charts, one above the other, with a minute for every 24 units from left to right and 2.7 units for a request:
// what shipped above, the rule below. To their right the totals, and under those the night of the practice variation.
export const X_NOTE = 28, CHART = { left: 60, step: 24, high: 108, most: 40, bar: 20 };
export const UPPER = { title: 72, base: 190, ticks: 204 }, LOWER = { title: 226, base: 344, ticks: 358 };
export const X_PANEL = 668, TOTALS = { head: 96, shipped: 116, ruled: 134, starts: 764, away: 812, paid: 872 }, NIGHT = { step: 28, plain: 244, kept: 262 };
export const minuteX = (minute) => CHART.left + minute * CHART.step;
export const requestY = (requests, base) => base - Math.min(requests, CHART.most) / CHART.most * CHART.high;
// A line of steps: level for a minute, then straight up or down to the level of the next.
export function steps(values, left, step, level) {
  const places = [];
  values.forEach((value, minute) => { places.push([left + minute * step, level(value)]); places.push([left + (minute + 1) * step, level(value)]); });
  return places;
}

function label_(ctx, text, x, y, color = DIM, size = 10.5, align = 'left') {
  ctx.font = `${size}px ${MONO}`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function line(ctx, fromX, fromY, toX, toY, color, width) {
  ctx.beginPath();
  ctx.moveTo(fromX, fromY);
  ctx.lineTo(toX, toY);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

// A line through some places, in one stroke.
function path(ctx, places, color, width) {
  if (places.length < 2) return;
  ctx.beginPath();
  places.forEach(([x, y], index) => (index === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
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
  const { trace } = scene;
  const { capacity, window, loads, shipped, ruled, falls, practice } = trace;
  const total = sum(loads);
  const most = Math.round(CHART.most / capacity);
  label_(ctx, 'scale down only after the load has stayed low', X_NOTE, 30, INK, 13);
  label_(ctx, `a bar is the requests of a minute; the lines across mark what 1 to ${most} replicas can answer`, X_NOTE, 50, DIM);

  // One chart: the lines across, the bars of the load, the plan as a thin line of steps, the replicas that are
  // ready as a thick one, and in red the part of a bar that no ready replica could take.
  const chart = (where, title, color, alpha, bars, planned, readied, result) => {
    if (alpha <= 0) return;
    const level = (requests) => requestY(requests, where.base);
    say(alpha, title, CHART.left, where.title, color);
    ctx.globalAlpha = alpha;
    for (let replicas = 1; replicas <= most; replicas += 1) line(ctx, CHART.left, level(replicas * capacity), minuteX(loads.length), level(replicas * capacity), TRACK, 1);
    line(ctx, CHART.left, where.base, minuteX(loads.length), where.base, TRACK, 1);
    ctx.globalAlpha = 1;
    for (let replicas = 1; replicas <= most; replicas += 1) say(alpha, String(replicas), CHART.left - 8, level(replicas * capacity) + 4, DIM, 10.5, 'right');
    for (let minute = 0; minute < loads.length; minute += 4) say(alpha, String(minute), minuteX(minute) + CHART.step / 2, where.ticks, DIM, 10.5, 'center');
    loads.slice(0, bars).forEach((load, minute) => {
      ctx.fillStyle = TRACK;
      ctx.fillRect(minuteX(minute) + 2, level(load), CHART.bar, where.base - level(load));
      if (minute < readied && result.away[minute] > 0) {
        ctx.fillStyle = RED;
        ctx.fillRect(minuteX(minute) + 2, level(load), CHART.bar, level(result.ready[minute] * capacity) - level(load));
      }
    });
    path(ctx, steps(result.plan.slice(0, planned), CHART.left, CHART.step, (count) => level(count * capacity)), DIM, 1);
    path(ctx, steps(result.ready.slice(0, readied), CHART.left, CHART.step, (count) => level(count * capacity)), color, 2);
  };
  chart(UPPER, 'as shipped: the plan for a minute is what the minute before needed', RED, scene.grid, scene.bars, scene.shippedPlan, scene.shippedReady, shipped);
  chart(LOWER, `with the rule: the plan is the most wanted in the last ${several(window, 'minute', 'minutes')}`, GREEN, scene.ruleChart, loads.length, scene.rulePlan, scene.ruleReady, ruled);

  // The quiet minutes after which the plan of the rule falls: a line with two ends over them.
  if (scene.quiet > 0 && falls.length > 0) {
    const from = minuteX(Math.max(0, falls[0] - window)) + 6, to = minuteX(falls[0]) - 6, y = LOWER.base - CHART.high + 26;
    ctx.globalAlpha = scene.quiet;
    line(ctx, from, y, to, y, GREEN, 1.5);
    line(ctx, from, y - 4, from, y + 4, GREEN, 1.5);
    line(ctx, to, y - 4, to, y + 4, GREEN, 1.5);
    ctx.globalAlpha = 1;
    say(scene.quiet, `${several(Math.min(window, falls[0]), 'quiet minute', 'quiet minutes')}`, (from + to) / 2, y - 6, GREEN, 10.5, 'center');
  }

  // The totals of both plans, side by side.
  if (scene.shippedTotals > 0) {
    say(scene.shippedTotals, 'starts', TOTALS.starts, TOTALS.head, DIM, 10.5, 'right');
    say(scene.shippedTotals, 'away', TOTALS.away, TOTALS.head, DIM, 10.5, 'right');
    say(scene.shippedTotals, 'minutes', TOTALS.paid, TOTALS.head, DIM, 10.5, 'right');
  }
  const totals = (alpha, name, y, color, result) => {
    say(alpha, name, X_PANEL, y, color);
    say(alpha, String(result.starts), TOTALS.starts, y, color, 10.5, 'right');
    say(alpha, String(result.lost), TOTALS.away, y, color, 10.5, 'right');
    say(alpha, String(result.paid), TOTALS.paid, y, color, 10.5, 'right');
  };
  totals(scene.shippedTotals, 'as shipped', TOTALS.shipped, RED, shipped);
  totals(scene.ruleTotals, 'the rule', TOTALS.ruled, GREEN, ruled);

  // The practice variation: the requests of a night as bars, the replicas wanted as a thin line that falls to
  // none, and with a floor as a thick line that does not.
  if (scene.practiceChart > 0) {
    const level = (requests) => requestY(requests, LOWER.base);
    say(scene.practiceChart, `practice: a floor of ${several(practice.least, 'replica', 'replicas')}`, X_PANEL, LOWER.title, AMBER);
    say(scene.practiceChart, `wanted: ${practice.plain.join(', ')}`, X_PANEL, NIGHT.plain, DIM);
    ctx.globalAlpha = scene.practiceChart;
    line(ctx, X_PANEL, LOWER.base, X_PANEL + practice.night.length * NIGHT.step, LOWER.base, TRACK, 1);
    ctx.fillStyle = TRACK;
    practice.night.forEach((load, minute) => ctx.fillRect(X_PANEL + minute * NIGHT.step + 2, level(load), NIGHT.step - 4, LOWER.base - level(load)));
    ctx.globalAlpha = 1;
    path(ctx, steps(practice.plain, X_PANEL, NIGHT.step, (count) => level(count * capacity)), DIM, 1);
  }
  if (scene.practiceFloor > 0) {
    say(scene.practiceFloor, `a floor: ${practice.kept.join(', ')}`, X_PANEL, NIGHT.kept, AMBER);
    ctx.globalAlpha = scene.practiceFloor;
    path(ctx, steps(practice.kept, X_PANEL, NIGHT.step, (count) => requestY(count * capacity, LOWER.base)), AMBER, 2);
    ctx.globalAlpha = 1;
  }

  say(scene.shippedLine, `as shipped: ${several(shipped.starts, 'start', 'starts')}, ${shipped.lost} of ${total} requests turned away, ${shipped.paid} replica minutes`, X_NOTE, 386, RED);
  say(scene.ruleLine, `with the rule: ${several(ruled.starts, 'start', 'starts')}, ${ruled.lost} of ${total} requests turned away, ${ruled.paid} replica minutes`, X_NOTE, 404, GREEN);
  say(scene.practiceLine, `practice: a minute without requests keeps ${several(practice.least, 'replica', 'replicas')}, where the plan fell to ${Math.min(...practice.plain)}`, X_NOTE, 422, AMBER);

  // The key.
  ctx.fillStyle = TRACK;
  ctx.fillRect(29, 442, 12, 10);
  label_(ctx, 'requests of a minute', 48, 451);
  ctx.fillStyle = RED;
  ctx.fillRect(203, 442, 12, 10);
  label_(ctx, 'turned away', 222, 451);
  line(ctx, 314, 447, 332, 447, DIM, 1);
  label_(ctx, 'the plan', 340, 451);
  line(ctx, 411, 447, 429, 447, RED, 2);
  label_(ctx, 'ready, as shipped', 437, 451);
  line(ctx, 571, 447, 589, 447, GREEN, 2);
  label_(ctx, 'ready, the rule', 597, 451);
  line(ctx, 717, 447, 735, 447, AMBER, 2);
  label_(ctx, 'practice: a floor', 743, 451);
}
