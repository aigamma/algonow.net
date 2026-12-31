// The lesson's animation, without a DOM: the same run_shipped,
// run_with_deadline, in_time, and late_work as solution.py (and the practice
// answer's run_with_fallback), run on the same requests
// (python/fixtures/requests.json), recorded as a trace, laid out on a
// reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which the
// Python suite derives from the real functions, so the picture cannot drift.
// After each rest the figure replays two further inputs
// (python/fixtures/alternate-inputs.json), and buildTrace refuses any input it
// could not draw truthfully, with the reason.

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// run_shipped from solution.py: every attempt gets the full timeout.
export function runShipped(attempts, { timeout, firstWait }) {
  let clock = 0;
  const log = [];
  for (let number = 0; number < attempts.length; number += 1) {
    const needed = attempts[number];
    if (needed <= timeout) {
      log.push([clock, clock + needed, 'answered']);
      return { outcome: 'answered', elapsed: clock + needed, log };
    }
    log.push([clock, clock + timeout, 'timed out']);
    clock += timeout;
    if (number < attempts.length - 1) clock += firstWait * 2 ** number;
  }
  return { outcome: 'gave up', elapsed: clock, log };
}

// run_with_deadline from solution.py: an attempt gets no more time than is
// left, a wait is cut to what is left, and no attempt starts once nothing is left.
export function runWithDeadline(attempts, deadline, { timeout: attemptTimeout, firstWait }) {
  let clock = 0;
  const log = [];
  for (let number = 0; number < attempts.length; number += 1) {
    const needed = attempts[number];
    const left = deadline - clock;
    if (left <= 0) break;
    const timeout = Math.min(attemptTimeout, left);
    if (needed <= timeout) {
      log.push([clock, clock + needed, 'answered']);
      return { outcome: 'answered', elapsed: clock + needed, log };
    }
    log.push([clock, clock + timeout, 'timed out']);
    clock += timeout;
    if (number < attempts.length - 1) clock += Math.min(firstWait * 2 ** number, deadline - clock);
  }
  return { outcome: 'gave up', elapsed: clock, log };
}

// in_time and late_work from solution.py.
export const inTime = (run, deadline) => run.outcome === 'answered' && run.elapsed <= deadline;
export const lateWork = (run, deadline) => run.log.reduce((late, [start, end]) => late + Math.max(0, end - Math.max(start, deadline)), 0);

// run_with_fallback from practice_answer.py: the attempts share the deadline
// minus the reserve, and a fallback that takes the reserve ends the request.
export function runWithFallback(attempts, deadline, reserve, settings) {
  const run = runWithDeadline(attempts, deadline - reserve, settings);
  return run.outcome === 'answered' ? run : { outcome: 'fallback', elapsed: run.elapsed + reserve, log: run.log };
}

// ------------------------------------------------------------------ limits

// The inputs the figure can draw truthfully. Any other is refused with the first limit it breaks, in words that say
// what would go wrong.
export const PREFIX = 'these requests cannot be drawn truthfully: ';
export const FIELDS = ['timeout', 'firstWait', 'deadline', 'reserve', 'requests'];
export const REQUEST_FIELDS = ['name', 'attempts'];
export const REQUEST_COUNT = 4;      // the steps play four requests, each in the part the captions give it
export const ATTEMPTS_MAX = 4;       // the client makes four attempts at most
export const MS_MAX = 99999;         // a number of milliseconds of at most five digits
export const NAME_MAX = 26;          // a name of 26 characters at 28 px ends at 191.8 px, 8.2 px before what the model would take at 200
export const PAD = 4;                // px between the number written in a bar and each end of the bar
export const REST = 0.1;             // seconds between a result that is in and what comes after it
export const PACE = 60;              // characters a second that a caption can be read at
const CHAR = 6.3;                    // px of a character of the labels, at 10.5 px in the monospace font
const NAME = /^[!-~]+(?: [!-~]+)*$/;  // words of printable ASCII one space apart: every character as wide as the others
const SIDE = { shipped: 'as shipped', shared: 'with the deadline' };
const why = (reason) => { throw new RangeError(PREFIX + reason); };
const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const keyed = (value, keys) => isRecord(value) && Object.keys(value).length === keys.length && keys.every((key) => Object.hasOwn(value, key));
const shown = (value) => JSON.stringify(value) ?? String(value);
const whole = (value) => Number.isInteger(value) && value >= 1 && value <= MS_MAX;
const listed = (attempts) => `${attempts.map(fmt).join(', ')} ms`;

function refuseInput(data) {
  if (!keyed(data, FIELDS)) why(`the input holds exactly ${FIELDS.slice(0, -1).join(', ')} and ${FIELDS.at(-1)}`);
  const setting = FIELDS.slice(0, 4).find((key) => !whole(data[key]));
  if (setting) why(`${setting} is ${shown(data[setting])}: a whole number of milliseconds from 1 to ${fmt(MS_MAX)}`);
  const { timeout, firstWait, deadline, reserve, requests } = data;
  if (!(Array.isArray(requests) && requests.length === REQUEST_COUNT && requests.every((request) => keyed(request, REQUEST_FIELDS)))) {
    why(`the requests are ${REQUEST_COUNT} records of a name and the attempts: the steps play a healthy request, one that needs its second attempt, one answered too late as shipped, and one whose model is down`);
  }
  const odd = requests.find(({ name }) => !(typeof name === 'string' && NAME.test(name)));
  if (odd) why(`a request is named ${shown(odd.name)}: words of printable ASCII one space apart, every character as wide as the others`);
  const long = requests.find(({ name }) => name.length > NAME_MAX);
  if (long) why(`the name "${long.name}" has ${long.name.length} characters: at most ${NAME_MAX}, which end before what the model would take`);
  if (new Set(requests.map(({ name }) => name)).size !== REQUEST_COUNT) why('two requests have the same name: the figure names each request once');
  const loose = requests.find(({ attempts }) => !(Array.isArray(attempts) && attempts.length >= 1 && attempts.length <= ATTEMPTS_MAX && attempts.every(whole)));
  if (loose) why(`the attempts of "${loose.name}" are ${shown(loose.attempts)}: for each attempt the client makes, one to ${ATTEMPTS_MAX}, what the model would take, a whole number of milliseconds from 1 to ${fmt(MS_MAX)}`);
  // The settings, as the captions tell them: after an attempt that times out and its wait, a second attempt starts
  // before the deadline, and is allowed less than an attempt may take.
  if (timeout + firstWait >= deadline) why(`an attempt of ${fmt(timeout)} ms and a wait of ${fmt(firstWait)} ms end at ${fmt(timeout + firstWait)} ms, not before the deadline at ${fmt(deadline)}: the captions say that a second attempt starts in time`);
  const left = deadline - timeout - firstWait;
  if (left >= timeout) why(`after an attempt and its wait ${fmt(left)} ms are left, as much as an attempt may take: the captions say that the deadline cuts the time of the second attempt`);
  if (reserve >= deadline) why(`a reserve of ${fmt(reserve)} ms leaves the attempts nothing of the deadline at ${fmt(deadline)}: the practice says they share what is left`);
  // The four requests, as the captions tell them, each listing only the attempts the client makes as shipped.
  const [healthy, second, third, down] = requests;
  if (!(healthy.attempts.length === 1 && healthy.attempts[0] <= timeout)) {
    why(`the first request, "${healthy.name}", would take ${listed(healthy.attempts)}: the captions call it healthy, answered by its one attempt`);
  }
  if (!(second.attempts.length === 2 && second.attempts[0] > timeout && second.attempts[1] <= left)) {
    why(`the second request, "${second.name}", would take ${listed(second.attempts)}: the captions say its first attempt times out, and its second and last needs no more than the ${fmt(left)} ms left`);
  }
  if (!(third.attempts.length >= 3 && third.attempts.slice(0, -1).every((needed) => needed > timeout) && third.attempts.at(-1) <= timeout)) {
    why(`the third request, "${third.name}", would take ${listed(third.attempts)}: the captions say every attempt but its last, the third or the fourth, times out, and the last answers as shipped`);
  }
  if (!(down.attempts.length >= 2 && down.attempts.every((needed) => needed > timeout))) {
    why(`the last request, "${down.name}", would take ${listed(down.attempts)}: the captions say the model is down, so that each of its attempts, two or more, times out`);
  }
}

// The runs as the steps play them, at CLOCK ms of a request a second: the result of each is in, a rest before what
// comes after it, the run with the deadline in the same step or the end of the step. The figure: the time each
// attempt is allowed ends inside the axis, and the number written in each part of a bar fits inside the part.
function refuseDrawing(trace) {
  const runs = trace.requests.flatMap((request, index) => ['shipped', 'shared'].map((side) => {
    const [kind, from] = PLAN[index][side];
    const [otherKind, otherFrom] = PLAN[index].shared;
    const before = side === 'shipped' && otherKind === kind && otherFrom > from;
    const due = before ? otherFrom - 0.3 - REST : DURATION[kind] - REST;
    return { request, side, before, most: Math.round((due - from - 0.4) * CLOCK), layout: layoutRun(request[side], trace, side === 'shared') };
  }));
  const slow = runs.find(({ request, side, most }) => request[side].elapsed > most);
  if (slow) {
    why(`the run of "${slow.request.name}" ${SIDE[slow.side]} lasts ${fmt(slow.request[slow.side].elapsed)} ms: played at ${fmt(CLOCK)} ms a second, a run has its result in ${slow.before ? 'before the run with the deadline starts' : 'before its step ends'} only if it lasts at most ${fmt(slow.most)} ms`);
  }
  const axisMs = Math.max(...trace.requests.map((request) => Math.max(request.shipped.elapsed, request.shared.elapsed)));
  let reach = null;
  for (const run of runs) for (const attempt of run.layout) if (!reach || attempt.windowEnd > reach.end) reach = { run, end: attempt.windowEnd };
  if (reach.end > axisMs) {
    why(`the time an attempt of "${reach.run.request.name}" is allowed ${SIDE[reach.run.side]} ends at ${fmt(reach.end)} ms, after the axis ends at ${fmt(axisMs)}: its outline would run into the results`);
  }
  const scale = (AXIS_END - AXIS_X) / axisMs;
  for (const { request, side, layout } of runs) {
    for (const attempt of layout) {
      for (const part of attempt.parts) {
        const text = fmt(part.to - part.from);
        const width = (part.to - part.from) * scale;
        if (width - text.length * CHAR < 2 * PAD) {
          why(`a part of ${text} ms of "${request.name}" ${SIDE[side]} is drawn ${width.toFixed(2)} px wide: its number needs ${(text.length * CHAR + 2 * PAD).toFixed(2)}, with ${PAD} px at each end`);
        }
      }
    }
  }
}

function refusePace(timeline) {
  const fast = timeline.beats.find((beat) => beat.caption.length / beat.duration > PACE);
  if (fast) why(`the caption of the step ${fast.kind} is read at ${(fast.caption.length / fast.duration).toFixed(1)} characters a second: at most ${PACE}`);
}

export function buildTrace(data) {
  refuseInput(data);
  const { timeout, firstWait, deadline, reserve } = data;
  const settings = { timeout, firstWait };
  const totals = { inTimeShipped: 0, inTimeShared: 0, lateShipped: 0, lateShared: 0 };
  const practice = { fallbacks: 0, nothing: 0, lost: 0 };
  const requests = data.requests.map(({ name, attempts }) => {
    const shipped = runShipped(attempts, settings);
    const shared = runWithDeadline(attempts, deadline, settings);
    const kept = runWithFallback(attempts, deadline, reserve, settings);
    totals.inTimeShipped += inTime(shipped, deadline) ? 1 : 0;
    totals.inTimeShared += inTime(shared, deadline) ? 1 : 0;
    totals.lateShipped += lateWork(shipped, deadline);
    totals.lateShared += lateWork(shared, deadline);
    practice.fallbacks += kept.outcome === 'fallback' ? 1 : 0;
    practice.nothing += shared.outcome === 'gave up' ? 1 : 0;
    practice.lost += shared.outcome === 'answered' && kept.outcome === 'fallback' ? 1 : 0;
    return { name,
      shipped: { ...shipped, inTime: inTime(shipped, deadline), late: lateWork(shipped, deadline) },
      shared: { ...shared, inTime: inTime(shared, deadline), late: lateWork(shared, deadline) },
      fallback: kept };
  });
  const trace = { timeout, firstWait, deadline, reserve, requests, totals, practice };
  refuseDrawing(trace);
  refusePace(buildTimeline(trace));
  return trace;
}

// How one run is drawn. For each attempt: the time it was allowed (as shipped
// the full timeout, with the deadline no more than what was left), and the
// parts of its work before and after the deadline.
export function layoutRun(run, { timeout, deadline }, shares) {
  return run.log.map(([start, end, result]) => {
    const parts = [];
    if (Math.min(end, deadline) > start) parts.push({ from: start, to: Math.min(end, deadline), late: false });
    if (end > Math.max(start, deadline)) parts.push({ from: Math.max(start, deadline), to: end, late: true });
    return { start, end, result, windowEnd: shares ? Math.min(start + timeout, deadline) : start + timeout, parts };
  });
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The settings, a healthy
// request, one that needs its second attempt, one whose answer comes too late
// as shipped and the same request with the deadline, a model that is down,
// the totals, and the practice variation.
const DURATION = { intro: 4.4, healthy: 3.4, second: 4.8, late: 4.6, cut: 4.2, down: 4.8, totals: 4.2, practice: 4.6 };
// The clock of a request runs at this many of its milliseconds a second.
export const CLOCK = 3000;
// For each request: the step in which its run as shipped is played, and the
// step in which its run with the deadline is played, each with the second
// of that step at which its clock starts.
const PLAN = [
  { shipped: ['healthy', 0.5], shared: ['healthy', 1.6] },
  { shipped: ['second', 0.5], shared: ['second', 2.4] },
  { shipped: ['late', 0.5], shared: ['cut', 0.5] },
  { shipped: ['down', 0.5], shared: ['down', 0.5] },
];

const fmt = (ms) => ms.toLocaleString('en-US');

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { requests, totals, practice, deadline, timeout, firstWait, reserve } = trace;
  const [healthy, second, third, down] = requests;
  const [firstTry, secondTry] = second.shared.log;
  push('intro', `A request has ${fmt(deadline)} ms before its caller stops waiting. One attempt may take ${fmt(timeout)} ms, and after an attempt that times out the client waits ${fmt(firstWait)} ms, then twice as long each time.`);
  push('healthy', `A healthy request is answered after ${fmt(healthy.shipped.elapsed)} ms. One attempt, either way: the deadline changes nothing here.`);
  push('second', `The first attempt times out at ${fmt(firstTry[1])} ms. After a wait of ${fmt(secondTry[0] - firstTry[1])} ms, ${fmt(deadline - secondTry[0])} ms are left, so with the deadline the second attempt may take ${fmt(deadline - secondTry[0])} ms where it had ${fmt(timeout)} as shipped. It needs ${fmt(secondTry[1] - secondTry[0])}, and the answer is the same.`);
  push('late', `As shipped, the third request is answered at ${fmt(third.shipped.elapsed)} ms, when its caller has been gone for ${fmt(third.shipped.elapsed - deadline)} ms. Its attempts spent ${fmt(third.shipped.late)} ms working after the deadline.`);
  push('cut', `With the deadline, the second attempt is cut at ${fmt(third.shared.elapsed)} ms, and no third attempt starts. The request gives up when its caller does.`);
  push('down', `With the model down, the request as shipped makes ${down.shipped.log.length} attempts and gives up at ${fmt(down.shipped.elapsed)} ms, with ${fmt(down.shipped.late)} ms of work after the deadline. With the deadline it stops at ${fmt(down.shared.elapsed)} ms.`);
  push('totals', `For the ${requests.length} requests: ${totals.inTimeShared} answers in time either way, and ${fmt(totals.lateShipped)} ms of work after the deadline as shipped against ${fmt(totals.lateShared)} ms with the deadline.`);
  push('practice', `Practice variation: keep ${fmt(reserve)} ms for a fallback answer. The attempts then share ${fmt(deadline - reserve)} ms, and ${practice.fallbacks} requests end with a fallback where ${practice.nothing} ended with nothing. ${practice.lost} of them had a real answer without the reserve.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ramp = (t, from, duration) => clamp01((t - from) / duration);

// The drawable state at `elapsed` seconds: how far the clock of each run has
// come, which labels and results are on show, and the caption.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf(kind) ? 1 : (beatIndex === indexOf(kind) ? ramp(local, from, duration) : 0));
  // One run: the milliseconds of it that have been played, whether its row
  // label is on show, and whether its result is.
  const played = (run, [kind, from]) => ({
    shown: beatIndex > indexOf(kind) ? run.elapsed : (beatIndex === indexOf(kind) ? Math.min(run.elapsed, Math.max(0, (local - from) * CLOCK)) : 0),
    label: state(kind, from - 0.3, 0.3),
    done: state(kind, from + run.elapsed / CLOCK + 0.1, 0.3),
  });
  const groups = trace.requests.map((request, index) => ({
    name: request.name,
    attempts: data.requests[index].attempts,
    header: state('intro', 1.9 + index * 0.45, 0.3),
    shipped: { ...request.shipped, layout: layoutRun(request.shipped, trace, false), ...played(request.shipped, PLAN[index].shipped) },
    shared: { ...request.shared, layout: layoutRun(request.shared, trace, true), ...played(request.shared, PLAN[index].shared) },
  }));
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, deadline: trace.deadline, timeout: trace.timeout, reserve: trace.reserve,
    axisMs: Math.max(...trace.requests.map((request) => Math.max(request.shipped.elapsed, request.shared.elapsed))),
    axis: state('intro', 0.3, 0.5), deadlineShown: state('intro', 1.0, 0.5), groups,
    totals: { ...trace.totals, requests: trace.requests.length, head: state('totals', 0.4, 0.4), rows: [state('totals', 1.0, 0.4), state('totals', 1.9, 0.4)] },
    band: state('practice', 0.5, 0.5), practice: state('practice', 1.4, 0.5), practiceTrace: trace.practice, finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', LINE = '#232c40', BG = '#0d1119';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c', TINT = '#b78cff';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
const LEFT = 28, NEEDS_X = 200, AXIS_X = 156, AXIS_END = 700, RIGHT = 712;
const GROUP_Y = 76, GROUP_STEP = 64, BAR_H = 16;

function label(ctx, text, x, y, color = DIM, size = 10.5, align = 'left') {
  ctx.font = `${size}px ${MONO}`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

export const outcomeText = (run, deadline) => {
  if (run.outcome !== 'answered') return `gave up at ${fmt(run.elapsed)} ms`;
  return run.elapsed <= deadline ? `answered at ${fmt(run.elapsed)} ms` : `late answer at ${fmt(run.elapsed)} ms`;
};

// One run as bars on the time axis: for each attempt an outline of the time
// it was allowed, filled as far as it worked (pale when it timed out, solid
// when it answered, red after the deadline), and a thin line for each wait.
function drawRun(ctx, row, top, color, x) {
  row.layout.forEach((attempt, index) => {
    if (row.shown <= attempt.start) return;
    ctx.globalAlpha = 0.55;
    ctx.strokeStyle = color;
    ctx.strokeRect(x(attempt.start) + 0.5, top + 0.5, x(attempt.windowEnd) - x(attempt.start) - 1, BAR_H - 1);
    ctx.globalAlpha = 1;
    const visible = Math.min(attempt.end, row.shown);
    attempt.parts.forEach((part) => {
      const to = Math.min(part.to, visible);
      if (to <= part.from) return;
      const solid = part.late || attempt.result === 'answered';
      ctx.globalAlpha = solid ? 1 : 0.24;
      ctx.fillStyle = part.late ? RED : color;
      ctx.fillRect(x(part.from), top, x(to) - x(part.from), BAR_H);
      ctx.globalAlpha = 1;
      if (row.shown >= attempt.end) label(ctx, fmt(part.to - part.from), (x(part.from) + x(part.to)) / 2, top + 12, solid ? BG : color, 10.5, 'center');
    });
    const next = row.layout[index + 1];
    if (next && row.shown > attempt.end) {
      ctx.strokeStyle = DIM;
      ctx.beginPath();
      ctx.moveTo(x(attempt.end), top + BAR_H / 2 + 0.5);
      ctx.lineTo(x(Math.min(next.start, row.shown)), top + BAR_H / 2 + 0.5);
      ctx.stroke();
    }
  });
}

export function drawScene(ctx, scene) {
  ctx.globalAlpha = 1;
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = 'alphabetic';
  ctx.lineWidth = 1;
  const say = (alpha, text, tx, y, color, size = 10.5, align = 'left') => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    label(ctx, text, tx, y, color, size, align);
    ctx.globalAlpha = 1;
  };
  const x = (ms) => AXIS_X + ms * (AXIS_END - AXIS_X) / scene.axisMs;
  const { deadline } = scene;
  label(ctx, 'all the attempts of a request share one deadline', LEFT, 30, INK, 13);

  // The time axis: a label for every second, and the moment the caller leaves.
  for (let second = 0; second * 1000 <= scene.axisMs; second += 1) say(scene.axis, second === 0 ? '0' : `${second} s`, x(second * 1000), 64, DIM, 10.5, 'center');
  say(scene.deadlineShown, `the caller stops waiting at ${fmt(deadline)} ms`, x(deadline), 48, INK, 10.5, 'center');
  say(scene.band, `${fmt(scene.reserve)} ms kept for a fallback`, x(deadline - scene.reserve / 2), 340, TINT, 10.5, 'center');
  // The marks behind the two rows of one request: a line for every second,
  // the reserve of the practice variation, and the dashed deadline.
  const marks = (top, bottom) => {
    ctx.globalAlpha = scene.axis;
    ctx.fillStyle = LINE;
    for (let second = 0; second * 1000 <= scene.axisMs; second += 1) ctx.fillRect(Math.round(x(second * 1000)), top, 1, bottom - top);
    ctx.globalAlpha = scene.band * 0.3;
    ctx.fillStyle = TINT;
    ctx.fillRect(x(deadline - scene.reserve), top, x(deadline) - x(deadline - scene.reserve), bottom - top);
    ctx.globalAlpha = scene.deadlineShown;
    ctx.fillStyle = INK;
    for (let y = top; y < bottom; y += 6) ctx.fillRect(Math.round(x(deadline)), y, 1, Math.min(3, bottom - y));
    ctx.globalAlpha = 1;
  };

  // The four requests: what the model would do, and the two runs.
  scene.groups.forEach((group, index) => {
    const y = GROUP_Y + index * GROUP_STEP;
    marks(y + 17, y + 59);
    say(group.header, group.name, LEFT, y + 12, INK);
    say(group.header, `the model would take ${group.attempts.map(fmt).join(', ')} ms`, NEEDS_X, y + 12, DIM);
    [[group.shipped, y + 20, AMBER, 'as shipped'], [group.shared, y + 40, GREEN, 'with the deadline']].forEach(([row, top, color, name]) => {
      say(row.label, name, LEFT, top + 12, color);
      drawRun(ctx, row, top, color, x);
      say(row.done, outcomeText(row, deadline), RIGHT, top + 12, row.outcome === 'answered' && !row.inTime ? RED : color);
    });
  });

  // The totals of the four requests.
  const { totals } = scene;
  say(totals.head, 'as shipped', 220, 362, AMBER);
  say(totals.head, 'with the deadline', 340, 362, GREEN);
  say(totals.rows[0], 'answers in time', LEFT, 380, INK);
  say(totals.rows[0], `${totals.inTimeShipped} of ${totals.requests}`, 220, 380, AMBER);
  say(totals.rows[0], `${totals.inTimeShared} of ${totals.requests}`, 340, 380, GREEN);
  say(totals.rows[1], 'work after the deadline', LEFT, 398, INK);
  say(totals.rows[1], `${fmt(totals.lateShipped)} ms`, 220, 398, RED);
  say(totals.rows[1], `${fmt(totals.lateShared)} ms`, 340, 398, GREEN);

  const { practiceTrace } = scene;
  say(scene.practice, `practice: with that reserve, ${practiceTrace.fallbacks} requests end with a fallback where ${practiceTrace.nothing} ended with nothing`, LEFT, 422, AMBER);

  // The key.
  ctx.globalAlpha = 0.24; ctx.fillStyle = DIM; ctx.fillRect(LEFT, 449, 20, 10); ctx.globalAlpha = 1;
  ctx.strokeStyle = DIM; ctx.strokeRect(LEFT + 0.5, 449.5, 19, 9);
  label(ctx, 'timed out', LEFT + 28, 458);
  ctx.fillStyle = DIM; ctx.fillRect(140, 449, 20, 10);
  label(ctx, 'answered', 168, 458);
  ctx.strokeStyle = DIM; ctx.strokeRect(244.5, 449.5, 19, 9);
  label(ctx, 'time it was allowed', 272, 458);
  ctx.fillStyle = RED; ctx.fillRect(424, 449, 20, 10);
  label(ctx, 'work after the caller has left', 452, 458);
  ctx.strokeStyle = DIM; ctx.beginPath(); ctx.moveTo(684, 454.5); ctx.lineTo(704, 454.5); ctx.stroke();
  label(ctx, 'a wait', 712, 458);
  ctx.globalAlpha = 1;
}
