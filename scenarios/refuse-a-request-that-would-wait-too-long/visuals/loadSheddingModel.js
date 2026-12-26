// The lesson's animation, without a DOM: the same run_shipped, run, in_time,
// and busy_until as solution.py (and the refused and retry_after of the
// practice answer), run on the same twelve arrivals
// (python/fixtures/arrivals.json), recorded as a trace, laid out on a
// reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which the
// Python suite derives from the real functions, so the picture cannot drift.

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// run_shipped: every request waits its turn. Returns the moment each one is answered.
export function runShipped(arrivals, service) {
  const answered = [];
  let freeAt = 0;
  for (const arrive of arrivals) {
    const start = Math.max(arrive, freeAt);
    freeAt = start + service;
    answered.push(freeAt);
  }
  return answered;
}

// run: refuse a request at the door when its answer could not come while the caller still waits.
export function run(arrivals, service, patience) {
  const answered = [];
  let freeAt = 0;
  for (const arrive of arrivals) {
    const start = Math.max(arrive, freeAt);
    if (start + service - arrive > patience) {
      answered.push(null);
      continue;
    }
    freeAt = start + service;
    answered.push(freeAt);
  }
  return answered;
}

// in_time: how many requests were answered while their caller still waited.
export function inTime(arrivals, answered, patience) {
  let count = 0;
  for (let place = 0; place < arrivals.length; place += 1) if (answered[place] !== null && answered[place] - arrivals[place] <= patience) count += 1;
  return count;
}

// busy_until: the moment the replica has nothing left to do.
export function busyUntil(answered) {
  let last = 0;
  for (const moment of answered) if (moment !== null && moment > last) last = moment;
  return last;
}

// refused, from the practice file: number, arrival, and the moment until which the replica is busy.
export function refused(arrivals, service, patience) {
  const out = [];
  let freeAt = 0;
  for (let place = 0; place < arrivals.length; place += 1) {
    const arrive = arrivals[place];
    const start = Math.max(arrive, freeAt);
    if (start + service - arrive > patience) {
      out.push([place + 1, arrive, freeAt]);
      continue;
    }
    freeAt = start + service;
  }
  return out;
}

// retry_after, from the practice answer: the seconds after which a request that arrives now would be accepted.
export function retryAfter(arrive, freeAt, service, patience) {
  const earliest = freeAt - (patience - service);
  return Math.max(earliest - arrive, 0);
}

export function buildTrace(data) {
  const { service, patience, arrivals } = data;
  const old = runShipped(arrivals, service);
  const now = run(arrivals, service, patience);
  const hints = refused(arrivals, service, patience).map(([, arrive, freeAt]) => retryAfter(arrive, freeAt, service, patience));
  return {
    service,
    patience,
    requests: arrivals.map((arrive, place) => ({ arrive, shipped: old[place], late: old[place] - arrive > patience, rule: now[place] })),
    shipped: { inTime: inTime(arrivals, old, patience), late: arrivals.length - inTime(arrivals, old, patience), busyUntil: busyUntil(old) },
    rule: { inTime: inTime(arrivals, now, patience), refused: now.filter((moment) => moment === null).length, busyUntil: busyUntil(now) },
    practice: { hints, early: hints.filter((hint) => hint > 1).length, late: hints.filter((hint) => hint < 1).length },
  };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The arrivals, what shipped,
// the work that nobody waited for, the rule at the door, what it keeps, when
// the replica is free, and the practice variation.
const DURATION = { intro: 4.2, shipped: 5.0, wasted: 4.2, rule: 5.0, kept: 4.4, free: 4.2, practice: 4.4 };

const and = (words) => (words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`);

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { requests, service, patience, shipped, rule, practice } = trace;
  const one = (value) => value.toFixed(1);
  const first = requests.findIndex((request) => request.late);
  const later = requests.map((request, place) => (place > first && request.rule !== null ? place + 1 : 0)).filter((number) => number > 0);
  const hints = [...new Set(practice.hints)].sort((a, b) => b - a).map(one);
  push('intro', `${requests.length} requests arrive, one every ${one(requests[1].arrive - requests[0].arrive)} seconds. The replica needs ${one(service)} seconds for each, and a caller waits ${one(patience)}.`);
  push('shipped', `As shipped every request waits its turn. The first ${shipped.inTime} are answered in time. Request ${first + 1} is answered at ${one(requests[first].shipped)}, and its caller left at ${one(requests[first].arrive + patience)}.`);
  push('wasted', `From then on every answer comes too late: ${shipped.late} answers, ${one(shipped.late * service)} seconds of work for nobody, and the replica is busy until ${one(shipped.busyUntil)}.`);
  push('rule', `The rule looks at the line when a request arrives. Request ${first + 1} would be answered ${one(requests[first].shipped - requests[first].arrive)} seconds after it came, so it is refused at the door.`);
  push('kept', `Requests ${and(later.map(String))} arrive when the wait has come down, and are answered in time: ${rule.inTime} of ${requests.length} in all, and no answer comes too late.`);
  push('free', `The replica is free at ${one(rule.busyUntil)}, ${one(shipped.busyUntil - rule.busyUntil)} seconds sooner, and ${rule.refused} callers were told at once.`);
  push('practice', `Practice variation: tell a refused caller when to come back. The answers are ${and(hints)} seconds, where the file that shipped said 1.0 every time.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ramp = (t, from, duration) => clamp01((t - from) / duration);

// The drawable state at `elapsed` seconds: how far each clock has run, which arrivals the rule has seen, and the caption.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf(kind) ? 1 : (beatIndex === indexOf(kind) ? ramp(local, from, duration) : 0));
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, requests: trace.requests, service: trace.service, patience: trace.patience,
    shipped: trace.shipped, rule: trace.rule, practice: trace.practice,
    arrived: state('intro', 0.5, 2.0) * trace.requests.length,
    shippedClock: state('shipped', 0.5, 3.8) * trace.shipped.busyUntil,
    wasted: state('wasted', 0.5, 0.5),
    seen: state('rule', 0.5, 3.6) * trace.requests.length,
    freeLabel: state('free', 0.5, 0.5),
    shippedLine: state('wasted', 1.6, 0.5),
    ruleLine: state('kept', 1.2, 0.5),
    practiceLine: state('practice', 0.6, 0.5),
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', GRID = '#1d2638';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
export const FILL = { inTime: '#1f4a36', late: '#5a2630' };
export const LEFT = 28, X0 = 70, PER_SECOND = 33, ARRIVE_Y = 78, LANE = { shipped: 118, rule: 214 }, LANE_HEIGHT = 40, AXIS_Y = 300;
export const xOf = (seconds) => X0 + seconds * PER_SECOND;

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
  const one = (value) => value.toFixed(1);
  const say = (alpha, text, x, y, color, size = 10.5, align = 'left') => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    label(ctx, text, x, y, color, size, align);
    ctx.globalAlpha = 1;
  };
  // One answer of the replica: a block from its start to its end, with the number of the request.
  const block = (lane, number, from, to, until, late) => {
    const end = Math.min(to, until);
    if (end <= from) return;
    ctx.fillStyle = late ? FILL.late : FILL.inTime;
    ctx.fillRect(xOf(from) + 1, lane, xOf(end) - xOf(from) - 2, LANE_HEIGHT);
    if (end >= to) label(ctx, String(number), xOf((from + to) / 2), lane + 25, INK, 10.5, 'center');
  };
  const { requests, service, patience, shipped, rule } = scene;
  label(ctx, 'one replica, twelve requests: every answer on one clock', LEFT, 30, INK, 13);
  label(ctx, 'arrivals', LEFT, ARRIVE_Y - 20, DIM);
  label(ctx, 'as shipped', LEFT, LANE.shipped - 8, RED, 12);
  label(ctx, 'with the rule', LEFT, LANE.rule - 8, GREEN, 12);

  // The clock: seconds since the first request.
  ctx.fillStyle = GRID;
  ctx.fillRect(X0, AXIS_Y, xOf(shipped.busyUntil) - X0, 1);
  for (let seconds = 0; seconds <= shipped.busyUntil; seconds += 2) {
    ctx.fillStyle = GRID;
    ctx.fillRect(xOf(seconds), AXIS_Y, 1, 4);
    label(ctx, String(seconds), xOf(seconds), AXIS_Y + 16, DIM, 10.5, 'center');
  }
  label(ctx, 'seconds', xOf(shipped.busyUntil / 2), AXIS_Y + 32, INK, 10.5, 'center');

  // The arrivals: a tick for each request, with its number.
  requests.forEach((request, place) => {
    const shown = clamp01(scene.arrived - place);
    if (shown <= 0) return;
    ctx.globalAlpha = shown;
    ctx.fillStyle = INK;
    ctx.fillRect(xOf(request.arrive), ARRIVE_Y - 2, 1, 10);
    label(ctx, String(place + 1), xOf(request.arrive), ARRIVE_Y - 6, DIM, 9, 'center');
    ctx.globalAlpha = 1;
  });

  // As shipped: every request is answered in its turn, and the clock runs to the end of the last one.
  requests.forEach((request, place) => block(LANE.shipped, place + 1, request.shipped - service, request.shipped, scene.shippedClock, request.late));
  const firstLate = requests.find((request) => request.late);
  say(scene.wasted, 'answered in time', xOf(0), LANE.shipped + LANE_HEIGHT + 16, GREEN);
  if (firstLate) say(scene.wasted, 'answered after the caller left', xOf(firstLate.shipped - service), LANE.shipped + LANE_HEIGHT + 16, RED);

  // With the rule: each arrival is looked at in turn, and is answered or refused.
  const seen = Math.floor(scene.seen + 1e-9);
  const turned = [];
  requests.forEach((request, place) => {
    if (place >= seen) return;
    if (request.rule === null) turned.push(place + 1);
    else block(LANE.rule, place + 1, request.rule - service, request.rule, Infinity, false);
  });
  const beside = xOf(rule.busyUntil) + 14;
  if (turned.length > 0) label(ctx, `refused at the door: ${turned.join(', ')}`, beside, LANE.rule + 16, RED);
  say(scene.freeLabel, `free from ${one(rule.busyUntil)} on`, beside, LANE.rule + 34, GREEN);

  say(scene.shippedLine, `as shipped: ${shipped.inTime} of ${requests.length} answered in time, ${shipped.late} after the caller left, busy until ${one(shipped.busyUntil)}`, LEFT, 356, RED);
  say(scene.ruleLine, `with the rule: ${rule.inTime} of ${requests.length} answered in time, ${rule.refused} refused at the door, busy until ${one(rule.busyUntil)}`, LEFT, 374, GREEN);
  say(scene.ruleLine, `refused when more than ${one(patience - service)} seconds of work stand before a request: ${one(patience)} of patience, less ${one(service)} for its answer`, LEFT, 392, INK);
  say(scene.practiceLine, `practice: of the ${rule.refused} refused, ${scene.practice.early} would come back too early after one second, and ${scene.practice.late} later than they had to`, LEFT, 410, AMBER);

  // The key.
  let x = LEFT;
  ctx.fillStyle = FILL.inTime; ctx.fillRect(x, 453, 18, 12);
  label(ctx, 'answered while the caller waits', x + 26, 464);
  x += 270;
  ctx.fillStyle = FILL.late; ctx.fillRect(x, 453, 18, 12);
  label(ctx, 'answered after the caller left', x + 26, 464);
  ctx.globalAlpha = 1;
}
