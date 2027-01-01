// The lesson's animation, without a DOM: the same run_shipped, run, in_time,
// and busy_until as solution.py (and the refused and retry_after of the
// practice answer), run on the same twelve arrivals
// (python/fixtures/arrivals.json), recorded as a trace, laid out on a
// reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which the
// Python suite derives from the real functions, so the picture cannot drift.
// After each rest the figure replays two further sets of requests, and
// buildTrace refuses any input it cannot draw truthfully.

import { clamp01, ease, lerp, ramp } from '../../../src/viz/lessonMotion.js';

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

// ------------------------------------------------------------------ limits
// The figure draws any twelve requests whose story its captions tell truthfully and whose picture fits: the lesson's
// own and two further sets (python/fixtures/alternate-inputs.json), which it replays after each rest. Anything else is
// refused here, with the first limit it breaks, and the Python suite mirrors every limit in the same order.
export const PREFIX = 'these requests cannot be drawn truthfully: ';
export const INPUT = ['service', 'patience', 'arrivals'];
// The title counts twelve requests.
export const COUNT = 12;
// The clock runs 33 px a second from 70 px, and the ring that closes on the answers nobody waited for starts 6 px
// outside them, drawn 1.5 px wide: a clock of 24.5 seconds ends it at 885.25 px, inside the canvas, and one of 25 at
// 901.75, past its edge.
export const LONGEST = 24.5;
// The words answered after the caller left, 30 characters of 6.3 px, 0.6 em, are written from where the first answer
// that came too late starts: from 3.5 seconds, at 185.5 px, they start 14.7 px after the words answered in time, which
// end at 170.8 px, and from 3.0, at 169 px, they would run into them; up to 19.0 seconds they end at 886 px, and from
// 19.5 at 902.5, past the edge of the canvas.
export const WORDS = [3.5, 19];
// A ring closes on each answer kept after the wait came down, half a second after the one before, in 0.4 seconds, and
// the rings leave at 3.4 seconds into the step: the sixth has closed at 3.1, and a seventh would still be closing.
export const RINGS = 6;
const cannotDraw = (reason) => { throw new RangeError(PREFIX + reason); };
const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const keyed = (value, keys) => isRecord(value) && Object.keys(value).length === keys.length && keys.every((name) => Object.hasOwn(value, name));
const asText = (value) => JSON.stringify(value) ?? String(value);
const asList = (value) => (Array.isArray(value) ? `a list of ${value.length}` : asText(value));
// A moment the captions write with one decimal: a number of seconds that is a multiple of a half, which one decimal
// states exactly, and so is every moment the runs give.
const isHalf = (value) => typeof value === 'number' && Number.isInteger(value * 2);
const tenth = (value) => value.toFixed(1);
const are = (count, noun) => `${count} ${noun}${count === 1 ? ' is' : 's are'}`;
const listed = (words) => (words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`);
// The refused list is written 14 px after the last answer of the rule, in characters of 6.3 px, and the ring that
// closes on it starts 4 px and 6 px outside it, drawn 1.5 px wide; the outline of the seconds the replica is free ends
// 1 px before the end of the last answer that shipped, drawn 1.5 px wide.
const listEnd = (trace) => xOf(trace.rule.busyUntil) + 14 + listText(refusedNumbers(trace)).length * 6.3 + 4 + CLOSE_IN + 0.75;
const freeEnd = (trace) => xOf(trace.shipped.busyUntil) - 1 - 0.75;
const refusedNumbers = (trace) => trace.requests.map((request, place) => (request.rule === null ? place + 1 : 0)).filter((number) => number > 0);
const px = (value) => `${Number(value.toFixed(2))} px`;

function refuseInput(data) {
  if (!keyed(data, INPUT)) cannotDraw('the input holds exactly service, patience and arrivals');
  const { service, patience, arrivals } = data;
  if (!(Array.isArray(arrivals) && arrivals.length === COUNT)) cannotDraw(`the arrivals are ${asList(arrivals)}: a list of ${COUNT}, as the title counts twelve requests`);
  const odd = [['the service time', service], ['the patience', patience], ...arrivals.map((arrive, place) => [`the arrival of request ${place + 1}`, arrive])]
    .find(([, value]) => !isHalf(value));
  if (odd) cannotDraw(`${odd[0]} is ${asText(odd[1])}: a number of seconds that is a multiple of 0.5, as the captions write every moment with one decimal, which states a half second exactly`);
  if (!(service > 0 && patience > 0)) cannotDraw(`the service time is ${tenth(service)} and the patience ${tenth(patience)}: both more than 0, as the replica needs time for every answer and a caller waits for it`);
  if (arrivals[0] !== 0) cannotDraw(`request 1 arrives at ${tenth(arrivals[0])}: at 0, as the clock and the captions count the seconds from the first request`);
  let place = arrivals.findIndex((arrive, at) => at > 0 && !(arrive > arrivals[at - 1]));
  if (place >= 0) cannotDraw(`request ${place + 1} arrives at ${tenth(arrivals[place])}, and request ${place} at ${tenth(arrivals[place - 1])}: each later than the one before, as the ticks of the arrivals stand in the order of their numbers`);
  const trace = traceOf(data);
  const { requests, shipped, rule, practice } = trace;
  const first = requests.findIndex((request) => request.late);
  if (first < 0) cannotDraw('as shipped every request is answered while its caller waits: at least one after, as the captions follow the first request answered too late');
  place = requests.findIndex((request, at) => at > first && !request.late);
  if (place >= 0) {
    cannotDraw(`as shipped request ${place + 1} is answered at ${tenth(requests[place].shipped)}, while its caller still waits, after request ${first + 1} was answered too late: every answer from then on too late, as the caption says`);
  }
  if (shipped.inTime < 2) cannotDraw(`as shipped ${are(shipped.inTime, 'request')} answered in time: at least 2, as the caption counts the first ones answered in time`);
  if (shipped.late < 2) cannotDraw(`as shipped ${are(shipped.late, 'request')} answered after the caller left: at least 2, as the caption counts the answers that come too late`);
  if (shipped.busyUntil > LONGEST) {
    cannotDraw(`as shipped the replica is busy until ${tenth(shipped.busyUntil)}: at most ${tenth(LONGEST)}, as the clock runs 33 px a second from 70 px, and the ring that closes on the answers nobody waited for, from 6 px outside them, has to end inside the canvas`);
  }
  const start = requests[first].shipped - service;
  if (start < WORDS[0] || start > WORDS[1]) {
    cannotDraw(`the first answer that came too late, to request ${first + 1}, starts at ${tenth(start)}: from ${tenth(WORDS[0])} to ${tenth(WORDS[1])}, as the words answered after the caller left are written from there, after the words answered in time and inside the canvas`);
  }
  const later = requests.map((request, at) => (at > first && request.rule !== null ? at + 1 : 0)).filter((number) => number > 0);
  if (later.length < 2 || later.length > RINGS) {
    cannotDraw(`with the rule the requests answered after request ${first + 1} was refused are ${later.length ? listed(later.map(String)) : 'none'}: 2 to ${RINGS}, as the caption names them in the plural and a ring closes on each, one after another, before the rings leave`);
  }
  if (rule.refused < 2) cannotDraw(`with the rule ${are(rule.refused, 'request')} refused at the door: at least 2, as the caption counts the callers told at once`);
  const hints = [...new Set(practice.hints)].sort((a, b) => b - a);
  if (hints.length < 2) cannotDraw(`the practice tells every refused caller to come back in ${tenth(hints[0])} seconds: at least two different answers, as its caption names them in the plural, against the one second the file that shipped said every time`);
  if (listEnd(trace) > freeEnd(trace)) {
    cannotDraw(`the list "${listText(refusedNumbers(trace))}", with the ring that closes on it, ends at ${px(listEnd(trace))}: at most ${px(freeEnd(trace))}, inside the outline of the seconds the replica is free, from ${tenth(rule.busyUntil)} to ${tenth(shipped.busyUntil)}`);
  }
}

export function buildTrace(data) {
  refuseInput(data);
  return traceOf(data);
}

function traceOf(data) {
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
  // Arrivals at one pace are told by that pace, and others by the seconds they come within.
  const paces = new Set(requests.slice(1).map((request, place) => request.arrive - requests[place].arrive));
  const pace = paces.size === 1 ? `, one every ${one(requests[1].arrive - requests[0].arrive)} seconds` : ` within ${one(requests[requests.length - 1].arrive)} seconds`;
  push('intro', `${requests.length} requests arrive${pace}. The replica needs ${one(service)} seconds for each, and a caller waits ${one(patience)}.`);
  push('shipped', `As shipped every request waits its turn. The first ${shipped.inTime} are answered in time. Request ${first + 1} is answered at ${one(requests[first].shipped)}, and its caller left at ${one(requests[first].arrive + patience)}.`);
  push('wasted', `From then on every answer comes too late: ${shipped.late} answers, ${one(shipped.late * service)} seconds of work for nobody, and the replica is busy until ${one(shipped.busyUntil)}.`);
  push('rule', `The rule looks at the line when a request arrives. Request ${first + 1} would be answered ${one(requests[first].shipped - requests[first].arrive)} seconds after it came, so it is refused at the door.`);
  push('kept', `Requests ${and(later.map(String))} arrive when the wait has come down, and are answered in time: ${rule.inTime} of ${requests.length} in all, and no answer comes too late.`);
  push('free', `The replica is free at ${one(rule.busyUntil)}, ${one(shipped.busyUntil - rule.busyUntil)} seconds sooner, and ${rule.refused} callers were told at once.`);
  push('practice', `Practice variation: tell a refused caller when to come back. The answers are ${and(hints)} seconds, where the file that shipped said 1.0 every time.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

// How the figure moves: the clock draws out, and a hand sweeps the arrivals as each tick drops in at its moment;
// as shipped the hand rides the clock while the first late request's caller waits out its patience, then leaves
// (a dashed line falls there) before its answer comes; a ring closes on the answers nobody waited for; at the door
// a box walks the arrivals in order, each answer the rule keeps grows from its start and each refused number flies
// from its tick into the list; rings close on the answers kept after the wait came down; the seconds the replica
// is free are outlined and the refused list ringed; and in the practice each refused caller's hint grows from its
// arrival to the moment it should come back. Texts drop or rise into place, and nothing that moves stays.
export const DROP = 8, CLOSE_IN = 6;
export const DOOR_MOVE = 0.4;     // of a request's turn at the door, the part the box spends moving to it
export const VERDICT = 0.5;       // seconds an answer takes to grow, or a refused number to fly to the list
export const INTRO_AT = 0.5, INTRO_SPAN = 2.0, TICK_DROP = 0.35;
export const CLOCK_AT = 0.5, CLOCK_SPAN = 3.8, RULE_AT = 0.5, RULE_SPAN = 3.6;
export const GROUP_AT = 1.0, GROUP_EACH = 1.1, GROUP_GROW = 0.4, GROUP_HOLD = 0.85, GROUP_FADE = 0.2;
// When the door reaches request `place` within the rule's step.
export const doorAt = (place, count) => RULE_AT + (RULE_SPAN * (place + DOOR_MOVE)) / count;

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
  const inBeat = (kind) => beat.kind === kind;
  const n = trace.requests.length;
  const arrives = trace.requests.map((request) => request.arrive);
  const arrived = state('intro', INTRO_AT, INTRO_SPAN) * n;
  const shippedClock = state('shipped', CLOCK_AT, CLOCK_SPAN) * trace.shipped.busyUntil;
  const seen = state('rule', RULE_AT, RULE_SPAN) * n;
  const first = trace.requests.findIndex((request) => request.late);

  // The intro: the clock draws out, and each tick drops in as the hand reaches its arrival.
  const axis = state('intro', 0, 0.6);
  const drops = arrives.map((arrive, place) => state('intro', INTRO_AT + (INTRO_SPAN * place) / n, TICK_DROP));
  let hand = null;
  if (inBeat('intro')) {
    const at = Math.min(Math.floor(arrived), n - 1);
    const seconds = arrived >= n ? arrives[n - 1] : lerp(arrives[at], at + 1 < n ? arrives[at + 1] : arrives[at], arrived - at);
    hand = { seconds, alpha: Math.min(ramp(local, 0.2, 0.3), 1 - ramp(local, 2.8, 0.5)) };
  }
  // As shipped: the hand rides the clock; the first late caller waits out its patience, then leaves.
  let caller = null;
  if (inBeat('shipped')) {
    const fade = 1 - ramp(local, 4.4, 0.5);
    hand = { seconds: shippedClock, alpha: Math.min(ramp(local, 0.2, 0.3), fade) };
    if (first >= 0) {
      const from = arrives[first];
      const left = from + trace.patience;
      const leftAt = CLOCK_AT + (CLOCK_SPAN * left) / trace.shipped.busyUntil;
      caller = { number: first + 1, from, left, until: Math.min(Math.max(shippedClock, from), left), drop: ramp(local, leftAt, 0.3), alpha: fade };
    }
  }
  const lateRing = inBeat('wasted') ? { close: ramp(local, 0.3, 0.4), gone: ramp(local, 3.4, 0.5) } : null;

  // At the door: the box walks the arrivals; once it reaches a request, its answer grows or its number flies.
  let door = null;
  if (inBeat('rule')) {
    const at = Math.min(Math.floor(seen), n - 1);
    const move = at === 0 ? 1 : ease(clamp01((seen - at) / DOOR_MOVE));
    door = { place: at, seconds: at === 0 ? arrives[0] : lerp(arrives[at - 1], arrives[at], move), alpha: Math.min(ramp(local, 0.3, 0.2), 1 - ramp(local, 4.3, 0.4)) };
  }
  const verdicts = arrives.map((arrive, place) => state('rule', doorAt(place, n), VERDICT));

  // The answers kept after the wait came down, ringed one after another.
  const keptRings = [];
  if (inBeat('kept')) {
    trace.requests.forEach((request, place) => {
      if (place > first && request.rule !== null) keptRings.push({ place, close: ramp(local, 0.2 + 0.5 * keptRings.length, 0.4), gone: ramp(local, 3.4, 0.5) });
    });
  }
  const freed = inBeat('free') ? { grow: ramp(local, 0.9, 0.9), ring: ramp(local, 1.9, 0.4), gone: ramp(local, 3.3, 0.5) } : null;
  // The practice: each refused caller's hint, grouped by its value in the caption's order.
  let comeBack = null;
  if (inBeat('practice')) {
    const values = [...new Set(trace.practice.hints)].sort((a, b) => b - a);
    comeBack = values.map((hint, group) => ({ hint, grow: ramp(local, GROUP_AT + GROUP_EACH * group, GROUP_GROW), gone: ramp(local, GROUP_AT + GROUP_EACH * group + GROUP_HOLD, GROUP_FADE) }));
  }
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, requests: trace.requests, service: trace.service, patience: trace.patience,
    shipped: trace.shipped, rule: trace.rule, practice: trace.practice,
    arrived,
    shippedClock,
    wasted: state('wasted', 0.5, 0.5),
    seen,
    freeLabel: state('free', 0.5, 0.5),
    shippedLine: state('wasted', 1.6, 0.5),
    ruleLine: state('kept', 1.2, 0.5),
    practiceLine: state('practice', 0.6, 0.5),
    axis, drops, hand, caller, lateRing, door, verdicts, keptRings, freed, comeBack,
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', GRID = '#1d2638';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
export const FILL = { inTime: '#1f4a36', late: '#5a2630' };
export const LEFT = 28, X0 = 70, PER_SECOND = 33, ARRIVE_Y = 78, LANE = { shipped: 118, rule: 214 }, LANE_HEIGHT = 40, AXIS_Y = 300;
export const xOf = (seconds) => X0 + seconds * PER_SECOND;
export const COLOR = { ink: INK, dim: DIM, grid: GRID, green: GREEN, amber: AMBER, red: RED };
export const WAIT_Y = ARRIVE_Y + 14;     // the row under the arrivals where a wait or a hint is drawn
export const HAND_TOP = ARRIVE_Y + 12, HAND_BOTTOM = AXIS_Y - 2;
// The width of a text of the picture: measured where the canvas can, else 0.6 em a character.
export function textWidth(ctx, text, size = 10.5) {
  ctx.font = `${size}px ${MONO}`;
  const measured = ctx.measureText?.(text);
  return measured && Number.isFinite(measured.width) ? measured.width : text.length * size * 0.6;
}
const REFUSED = 'refused at the door: ';
export const listText = (numbers) => `${REFUSED}${numbers.join(', ')}`;
// Where the refused list starts, and where the k-th refused number stands in it.
export const listLeft = (rule) => xOf(rule.busyUntil) + 14;
export const listSpot = (ctx, rule, numbers, k) => listLeft(rule) + textWidth(ctx, `${REFUSED}${numbers.slice(0, k).map((number) => `${number}, `).join('')}`);
// The boxes of the rings: the answers nobody waited for, an answer of the rule, and the refused list.
export const lateBox = (scene) => {
  const first = scene.requests.find((request) => request.late);
  const from = xOf(first.shipped - scene.service);
  return [from, LANE.shipped - 3, xOf(scene.shipped.busyUntil) - from, LANE_HEIGHT + 6];   // in the gaps beside the blocks
};
export const answerBox = (scene, place) => {
  const request = scene.requests[place];
  const from = xOf(request.rule - scene.service);
  return [from, LANE.rule - 3, xOf(request.rule) - from, LANE_HEIGHT + 6];
};
export const listBox = (ctx, scene, numbers) => [listLeft(scene.rule) - 4, LANE.rule + 4, textWidth(ctx, listText(numbers)) + 8, 17];
export const doorBox = (seconds) => [xOf(seconds) - 8, ARRIVE_Y - 17, 16, 29];

function label(ctx, text, x, y, color = DIM, size = 10.5, align = 'left') {
  ctx.font = `${size}px ${MONO}`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function ring(ctx, [x, y, w, h], color, close, gone) {
  if (close <= 0 || gone >= 1) return;
  const out = CLOSE_IN * (1 - ease(close));
  ctx.globalAlpha = 1 - gone;
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.rect(x - out, y - out, w + 2 * out, h + 2 * out); ctx.stroke();
  ctx.lineWidth = 1;
  ctx.globalAlpha = 1;
}
const fall = (value) => DROP * (1 - ease(value));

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

  // The clock: seconds since the first request, drawn out from the left.
  if (scene.axis > 0) {
    const reach = X0 + (xOf(shipped.busyUntil) - X0) * ease(scene.axis);
    ctx.fillStyle = GRID;
    ctx.fillRect(X0, AXIS_Y, reach - X0, 1);
    for (let seconds = 0; seconds <= shipped.busyUntil; seconds += 2) {
      if (xOf(seconds) > reach + 1e-9) break;
      ctx.fillStyle = GRID;
      ctx.fillRect(xOf(seconds), AXIS_Y, 1, 4);
      label(ctx, String(seconds), xOf(seconds), AXIS_Y + 16, DIM, 10.5, 'center');
    }
    if (xOf(shipped.busyUntil / 2) <= reach + 1e-9) label(ctx, 'seconds', xOf(shipped.busyUntil / 2), AXIS_Y + 32, INK, 10.5, 'center');
  }

  // The arrivals: a tick for each request, with its number, dropping in at its moment.
  requests.forEach((request, place) => {
    const shown = clamp01(scene.arrived - place);
    if (shown <= 0) return;
    const y = ARRIVE_Y - fall(scene.drops[place]);
    ctx.globalAlpha = shown;
    ctx.fillStyle = INK;
    ctx.fillRect(xOf(request.arrive), y - 2, 1, 10);
    label(ctx, String(place + 1), xOf(request.arrive), y - 6, DIM, 9, 'center');
    ctx.globalAlpha = 1;
  });

  // As shipped: every request is answered in its turn, and the clock runs to the end of the last one.
  requests.forEach((request, place) => block(LANE.shipped, place + 1, request.shipped - service, request.shipped, scene.shippedClock, request.late));
  const firstLate = requests.find((request) => request.late);
  // The first late caller's patience, from its arrival to the moment it leaves, and a dashed line where it left.
  if (scene.caller && scene.caller.alpha > 0) {
    const { from, left, until, drop } = scene.caller;
    ctx.globalAlpha = scene.caller.alpha;
    ctx.strokeStyle = RED;
    ctx.lineWidth = 1.5;
    if (until > from) { ctx.beginPath(); ctx.moveTo(xOf(from), WAIT_Y); ctx.lineTo(xOf(until), WAIT_Y); ctx.stroke(); }
    if (drop > 0) {
      ctx.setLineDash([3, 3]);
      ctx.beginPath(); ctx.moveTo(xOf(left), WAIT_Y); ctx.lineTo(xOf(left), WAIT_Y + (LANE.shipped + LANE_HEIGHT - WAIT_Y) * ease(drop)); ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.lineWidth = 1;
    ctx.globalAlpha = 1;
  }
  say(scene.wasted, 'answered in time', xOf(0), LANE.shipped + LANE_HEIGHT + 16 - fall(scene.wasted), GREEN);
  if (firstLate) say(scene.wasted, 'answered after the caller left', xOf(firstLate.shipped - service), LANE.shipped + LANE_HEIGHT + 16 - fall(scene.wasted), RED);
  if (scene.lateRing && firstLate) ring(ctx, lateBox(scene), RED, scene.lateRing.close, scene.lateRing.gone);

  // With the rule: each arrival is looked at in turn, and is answered or refused.
  const numbers = requests.map((request, place) => (request.rule === null ? place + 1 : 0)).filter((number) => number > 0);
  const turned = [];
  const flights = [];
  requests.forEach((request, place) => {
    const verdict = scene.verdicts[place];
    if (verdict <= 0) return;
    if (request.rule === null) { if (verdict >= 1) turned.push(place + 1); else flights.push({ place, p: verdict }); }
    else block(LANE.rule, place + 1, request.rule - service, request.rule, verdict >= 1 ? Infinity : request.rule - service + service * ease(verdict), false);
  });
  const beside = listLeft(rule);
  const listAlpha = turned.length > 0 ? 1 : (flights.length > 0 ? ease(flights[0].p) : 0);
  say(listAlpha, listText(turned), beside, LANE.rule + 16, RED);
  // A refused number flies from its tick to its place in the list.
  for (const flight of flights) {
    const number = String(flight.place + 1);
    const fromX = xOf(requests[flight.place].arrive) - textWidth(ctx, number) / 2;
    const toX = listSpot(ctx, rule, numbers, numbers.indexOf(flight.place + 1));
    const p = ease(flight.p);
    say(Math.min(1, 4 * flight.p), number, lerp(fromX, toX, p), lerp(ARRIVE_Y - 6, LANE.rule + 16, p), RED);
  }
  // The door: a box on the arrival being looked at.
  if (scene.door && scene.door.alpha > 0) {
    const [x, y, w, h] = doorBox(scene.door.seconds);
    ctx.globalAlpha = scene.door.alpha;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.rect(x, y, w, h); ctx.stroke();
    ctx.lineWidth = 1;
    ctx.globalAlpha = 1;
  }
  for (const kept of scene.keptRings) ring(ctx, answerBox(scene, kept.place), GREEN, kept.close, kept.gone);
  say(scene.freeLabel, `free from ${one(rule.busyUntil)} on`, beside, LANE.rule + 34 + fall(scene.freeLabel), GREEN);
  // The seconds the replica is free, outlined from where the rule's answers end to where those that shipped did.
  if (scene.freed && scene.freed.grow > 0 && scene.freed.gone < 1) {
    const from = xOf(rule.busyUntil) + 1;
    ctx.globalAlpha = 1 - scene.freed.gone;
    ctx.strokeStyle = GREEN;
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.rect(from, LANE.rule, (xOf(shipped.busyUntil) - 1 - from) * ease(scene.freed.grow), LANE_HEIGHT); ctx.stroke();
    ctx.lineWidth = 1;
    ctx.globalAlpha = 1;
  }
  if (scene.freed) ring(ctx, listBox(ctx, scene, numbers), RED, scene.freed.ring, scene.freed.gone);

  say(scene.shippedLine, `as shipped: ${shipped.inTime} of ${requests.length} answered in time, ${shipped.late} after the caller left, busy until ${one(shipped.busyUntil)}`, LEFT, 356 + fall(scene.shippedLine), RED);
  say(scene.ruleLine, `with the rule: ${rule.inTime} of ${requests.length} answered in time, ${rule.refused} refused at the door, busy until ${one(rule.busyUntil)}`, LEFT, 374 + fall(scene.ruleLine), GREEN);
  say(scene.ruleLine, `refused when more than ${one(patience - service)} seconds of work stand before a request: ${one(patience)} of patience, less ${one(service)} for its answer`, LEFT, 392 + fall(scene.ruleLine), INK);
  say(scene.practiceLine, `practice: of the ${rule.refused} refused, ${scene.practice.early} would come back too early after one second, and ${scene.practice.late} later than they had to`, LEFT, 410 + fall(scene.practiceLine), AMBER);
  // The practice: each refused caller's hint, from its arrival to the moment it should come back.
  if (scene.comeBack) {
    numbers.forEach((number, k) => {
      const hint = scene.practice.hints[k];
      const group = scene.comeBack.find((item) => item.hint === hint);
      if (!group || group.grow <= 0 || group.gone >= 1) return;
      const from = requests[number - 1].arrive;
      const to = xOf(from + hint * ease(group.grow));
      ctx.globalAlpha = 1 - group.gone;
      ctx.strokeStyle = AMBER;
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(xOf(from), WAIT_Y); ctx.lineTo(to, WAIT_Y); ctx.stroke();
      ctx.lineWidth = 1;
      ctx.fillStyle = AMBER;
      ctx.fillRect(to, WAIT_Y - 4, 1, 8);
      label(ctx, `${hint.toFixed(1)} s`, to, WAIT_Y + 13, AMBER, 10, 'center');
      ctx.globalAlpha = 1;
    });
  }
  // The clock's hand, while a clock runs.
  if (scene.hand && scene.hand.alpha > 0) {
    ctx.globalAlpha = scene.hand.alpha;
    ctx.strokeStyle = DIM;
    ctx.setLineDash([2, 3]);
    ctx.beginPath(); ctx.moveTo(xOf(scene.hand.seconds), HAND_TOP); ctx.lineTo(xOf(scene.hand.seconds), HAND_BOTTOM); ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
  }

  // The key.
  let x = LEFT;
  ctx.fillStyle = FILL.inTime; ctx.fillRect(x, 453, 18, 12);
  label(ctx, 'answered while the caller waits', x + 26, 464);
  x += 270;
  ctx.fillStyle = FILL.late; ctx.fillRect(x, 453, 18, 12);
  label(ctx, 'answered after the caller left', x + 26, 464);
  ctx.globalAlpha = 1;
}
