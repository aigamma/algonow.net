// The lesson's animation, without a DOM: the same level, due, served and
// longest as solution.py (and both versions of due of the practice
// variation), run on the same requests (python/fixtures/requests.json),
// recorded as a trace, laid out on a reading-pace timeline, and turned into
// a drawable scene for any moment. Tests compare the trace with
// python/fixtures/expected-trace.json, which the Python suite derives from
// the real functions, so the picture cannot drift.

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// An error with the name that Python gives it.
const named = (name, message) => { const error = new Error(message); error.name = name; return error; };
// What a dictionary holds under a key, as Python gives it: a key that is not there is a KeyError.
const get = (object, key) => {
  if (!Object.hasOwn(object, key)) throw named('KeyError', String(key));
  return object[key];
};
// level: as shipped, the key of a request is the level of its kind.
export const levelOf = (level) => (request) => get(level, get(request, 'kind'));
// due: the second at which a request is due, which is the second it comes plus the patience of its kind.
export const dueOf = (patience) => (request) => get(request, 'at') + get(patience, get(request, 'kind'));
// due as the answer of the practice variation has it: a patience on the request counts in place of that of its
// kind. The patience of the kind is looked up first, as Python works out the second value of get before it looks.
export const ownDueOf = (patience) => (request) => {
  const at = get(request, 'at');
  const ofKind = get(patience, get(request, 'kind'));
  return at + (Object.hasOwn(request, 'patience') ? request.patience : ofKind);
};
// served: the second at which each request starts, by id and in the order in which one slot serves them. The next
// request is the waiting one with the smallest key, and between equal keys the one that came first.
export function served(requests, key) {
  for (let place = 1; place < requests.length; place += 1) {
    const before = requests[place - 1];
    const after = requests[place];
    if (get(after, 'at') < get(before, 'at')) throw named('ValueError', `${get(after, 'id')} comes before ${get(before, 'id')} and stands behind it`);
  }
  const waiting = [];
  const starts = new Map();
  let clock = 0;
  let place = 0;
  while (place < requests.length || waiting.length > 0) {
    if (waiting.length === 0) clock = Math.max(clock, get(requests[place], 'at'));
    while (place < requests.length && requests[place].at <= clock) {
      waiting.push([key(requests[place]), requests[place]]);
      place += 1;
    }
    let first = 0;
    for (let other = 1; other < waiting.length; other += 1) if (waiting[other][0] < waiting[first][0]) first = other;
    const request = waiting.splice(first, 1)[0][1];
    const name = get(request, 'id');
    if (starts.has(name)) throw named('ValueError', `two requests have the id ${name}`);
    starts.set(name, clock);
    clock += get(request, 'work');
  }
  return starts;
}
// longest: the longest wait of a request of one kind, in seconds.
export function longest(requests, starts, kind) {
  let found = 0;
  for (const request of requests) {
    if (get(request, 'kind') !== kind) continue;
    const name = get(request, 'id');
    if (!starts.has(name)) throw named('KeyError', String(name));
    found = Math.max(found, starts.get(name) - get(request, 'at'));
  }
  return found;
}
const lengthOf = (text) => [...text].length;

// The room of the picture: ten requests with ids of three characters, three kinds with names of five, all the work
// done by second 22, a patience of 99 seconds, waits of 999, 99 requests that come later, and two requests of the
// practice variation with a patience of their own.
export const ROOM = { requests: 10, id: 3, kinds: 3, kind: 5, end: 22, patience: 99, wait: 999, more: 99, own: 2 };

export function buildTrace(data) {
  const { level, patience, requests, more, practice } = data;
  const kinds = Object.keys(level);
  if (kinds.length === 0 || kinds.length > ROOM.kinds || kinds.some((kind) => lengthOf(kind) === 0 || lengthOf(kind) > ROOM.kind)) throw named('ValueError', `one to ${ROOM.kinds} kinds, each with a name of ${ROOM.kind} characters at most`);
  const listed = (list) => list.length >= 1 && list.length <= ROOM.requests && list.every((request) => lengthOf(String(get(request, 'id'))) >= 1 && lengthOf(String(request.id)) <= ROOM.id);
  if (!listed(requests) || !listed(practice.requests)) throw named('ValueError', `one to ${ROOM.requests} requests, each with an id of ${ROOM.id} characters at most`);
  if (more.length < 1 || more.length > ROOM.more) throw named('ValueError', `one to ${ROOM.more} requests that come later`);
  const whole = (list) => list.every((request) => Number.isInteger(get(request, 'at')) && request.at >= 0 && Number.isInteger(get(request, 'work')) && request.work >= 1);
  if (!whole(requests) || !whole(more) || !whole(practice.requests)) throw named('ValueError', 'a request comes at a whole second from 0 on, and has a whole second of work or more');
  const own = practice.requests.filter((request) => Object.hasOwn(request, 'patience'));
  const patient = (seconds) => seconds.every((value) => Number.isInteger(value) && value >= 0 && value <= ROOM.patience);
  if (!patient(Object.values(patience)) || !patient(Object.values(practice.patience)) || !patient(own.map((request) => request.patience))) throw named('ValueError', `a patience is a whole number of seconds from 0 to ${ROOM.patience}`);
  if (own.length < 1 || own.length > ROOM.own) throw named('ValueError', 'one or two requests of the practice variation carry a patience of their own');

  const old = served(requests, levelOf(level));
  const fresh = served(requests, dueOf(patience));
  const rows = requests.map((request) => ({ id: request.id, kind: request.kind, at: request.at, work: request.work, due: dueOf(patience)(request), shipped: old.get(request.id), rule: fresh.get(request.id) }));
  const end = Math.max(...rows.map((row) => row.shipped + row.work));
  if (end > ROOM.end) throw named('ValueError', `all the work is done by second ${ROOM.end}`);
  // The request that waits longest as shipped, and of several the one that came first.
  let job = rows[0];
  for (const row of rows) if (row.shipped - row.at > job.shipped - job.at) job = row;
  const all = [...requests, ...more];
  const lateOld = served(all, levelOf(level));
  const lateNew = served(all, dueOf(patience));
  const asShipped = served(practice.requests, dueOf(practice.patience));
  const answered = served(practice.requests, ownDueOf(practice.patience));
  const practiced = own.map((request) => ({ id: request.id, patience: request.patience, shipped: asShipped.get(request.id) - request.at, answer: answered.get(request.id) - request.at }));
  const later = { count: more.length, shipped: lateOld.get(job.id) - job.at, rule: lateNew.get(job.id) - job.at };
  if ([later.shipped, later.rule, ...practiced.flatMap((row) => [row.shipped, row.answer])].some((wait) => wait > ROOM.wait)) throw named('ValueError', `a wait of ${ROOM.wait} seconds at most`);
  return { kinds: kinds.map((kind) => ({ kind, level: level[kind], patience: get(patience, kind) })), requests: rows, order: { shipped: [...old.keys()], rule: [...fresh.keys()] },
    longest: { shipped: Object.fromEntries(kinds.map((kind) => [kind, longest(requests, old, kind)])), rule: Object.fromEntries(kinds.map((kind) => [kind, longest(requests, fresh, kind)])) }, end, job: job.id, more: later, practice: practiced };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The requests as they come, the service as shipped, what that does
// to the request that waits longest, the due times, the service with the rule, what comes later, and the practice
// variation.
const DURATION = { come: 4.2, shipped: 4.2, starved: 4.4, due: 4.2, rule: 4.4, later: 4.4, practice: 4.2 };
export const several = (count, single, many) => (count === 1 ? `1 ${single}` : `${count} ${many}`);
// Items in a row: the last after "and", and commas between those before it.
export const joined = (items) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`);
// The request that waits longest as shipped.
export const jobOf = (trace) => trace.requests.find((row) => row.id === trace.job);
// The kinds that have requests, in the order of the table of levels.
const present = (trace) => trace.kinds.filter(({ kind }) => trace.requests.some((row) => row.kind === kind));
// How many requests there are of each kind, in words: 8 of the kind chat, 1 of the kind embed and 1 of the kind batch.
export const kindsSaid = (trace) => joined(present(trace).map(({ kind }) => `${trace.requests.filter((row) => row.kind === kind).length} of the kind ${kind}`));
// The longest wait of each kind one way, in words: chat 0 s, embed 13 s and batch 17 s.
export const waitsSaid = (trace, way) => joined(present(trace).map(({ kind }) => `${kind} ${trace.longest[way][kind]} s`));
// The patience of each kind, in words: 0 s for chat, 4 s for embed and 8 s for batch.
export const patienceSaid = (trace) => joined(trace.kinds.map(({ kind, patience }) => `${patience} s for ${kind}`));
// The kinds in the order in which they are served as shipped: the lower level first, and kinds of one level as the
// table has them (a sort keeps the order of what it finds equal).
export const byLevel = (trace) => [...trace.kinds].sort((one, other) => one.level - other.level).map((entry) => entry.kind);
// The waits of the requests with a patience of their own, one way, in words: b1 waits 11 s and c4 waits 0 s.
export const ownSaid = (trace, way) => joined(trace.practice.map((row) => `${row.id} waits ${row[way]} s`));

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const job = jobOf(trace);
  push('come', `${several(trace.requests.length, 'request comes', 'requests come')} to one model slot: ${kindsSaid(trace)}. The slot serves one request at a time, and a request that has the slot keeps it.`);
  push('shipped', `As shipped, the kind decides who is next, in the order ${joined(byLevel(trace))}, and inside a kind the request that came first. The order of service is ${joined(trace.order.shipped)}.`);
  push('starved', `So ${job.id} waits ${job.shipped - job.at} s. How long a request has waited counts for nothing as shipped: it waits for as long as requests of the kinds before it keep coming.`);
  push('due', `The rule gives every request a due time: the second it comes plus the patience of its kind, which is ${patienceSaid(trace)}. So ${job.id}, which comes at second ${job.at}, is due at second ${job.due}.`);
  push('rule', `The request that is due first goes next, and between equal due times the one that came first. The order of service is ${joined(trace.order.rule)}, and ${job.id} waits ${job.rule - job.at} s.`);
  push('later', `With the rule the longest waits are ${waitsSaid(trace, 'rule')}, where they are ${waitsSaid(trace, 'shipped')} as shipped. And when ${several(trace.more.count, 'more request comes', 'more requests come')} after these, ${job.id} waits ${
    trace.more.shipped} s as shipped and ${trace.more.rule} s with the rule${trace.more.rule === job.rule - job.at ? ': what comes after its due time cannot hold it up' : ''}.`);
  push('practice', `Practice variation: a request can carry a patience of its own. As shipped it is not looked at: ${ownSaid(trace, 'shipped')}. When it counts in place of the patience of the kind, ${ownSaid(trace, 'answer')}.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ramp = (t, from, duration) => clamp01((t - from) / duration);

// A lane for each request, in the order in which the requests come: its id, its kind and its due time, then an
// axis of seconds with a mark where the request comes, a bar while it has the slot and a thin line while it waits,
// in red as shipped and under it in green with the rule; and at the right its wait both ways.
export const X_NOTE = 28;
export const LANES = { head: 72, first: 84, pitch: 16, id: 28, kind: 56, due: 108, axis: 150, second: 28, high: 6, thin: 2, old: 772, fresh: 850, lines: [262, 280, 298] };
export const TICKS = [0, 5, 10, 15, 20];
export const xOf = (second) => LANES.axis + LANES.second * second;
export const yOf = (lane) => LANES.first + LANES.pitch * lane;

// The drawable state at `elapsed` seconds: how many lanes and due times are there, how far the clock of each way
// has come, how much of each fading part is drawn, and the caption.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf_ = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf_(kind) ? 1 : (beatIndex === indexOf_(kind) ? ramp(local, from, duration) : 0));
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace,
    lanes: Math.ceil(state('come', 0.4, 2.4) * trace.requests.length),
    clockOld: state('shipped', 0.45, 3.0) * trace.end,
    oldWhy: state('starved', 0.6, 0.5),
    oldLine: state('starved', 2.6, 0.5),
    dues: Math.ceil(state('due', 0.4, 2.4) * trace.requests.length),
    clockNew: state('rule', 0.45, 3.0) * trace.end,
    newWhy: state('later', 0.4, 0.5),
    later: state('later', 1.6, 0.5),
    newLine: state('later', 3.0, 0.5),
    practice: state('practice', 0.4, 0.5),
    practiceLine: state('practice', 2.6, 0.5),
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', TRACK = '#33405c';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';

function label_(ctx, text, x, y, color = DIM, size = 10.5) {
  ctx.font = `${size}px ${MONO}`;
  ctx.textAlign = 'left';
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

export function drawScene(ctx, scene) {
  ctx.globalAlpha = 1;
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = 'alphabetic';
  // What fades in: drawn with its share of the full strength, and the strength is set back after it.
  const say = (alpha, text, x, y, color) => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    label_(ctx, text, x, y, color);
    ctx.globalAlpha = 1;
  };
  const bar = (x, y, wide, high, color) => { ctx.fillStyle = color; ctx.fillRect(x, y, wide, high); };
  const { trace } = scene;
  const job = jobOf(trace);
  const top = LANES.head + 4;
  const tall = yOf(trace.requests.length) - top;
  label_(ctx, `as shipped ${job.id} waits ${job.shipped - job.at} s; served by due time it waits ${job.rule - job.at} s`, X_NOTE, 30, INK, 13);
  label_(ctx, 'one slot; a request is due at the second it comes plus the patience of its kind, and the earliest due time goes next', X_NOTE, 50, DIM);

  // The heads, and the axis of seconds with a thin line every five seconds.
  label_(ctx, 'request', LANES.id, LANES.head);
  if (scene.dues > 0) label_(ctx, 'due', LANES.due, LANES.head, GREEN);
  for (const second of TICKS) {
    bar(xOf(second), top, 1, tall, TRACK);
    label_(ctx, `${second} s`, xOf(second) + 3, LANES.head);
  }
  if (scene.clockOld > 0) label_(ctx, 'as shipped', LANES.old, LANES.head, RED);
  if (scene.clockNew > 0) label_(ctx, 'rule', LANES.fresh, LANES.head, GREEN);

  // The lanes: a request with its mark of arrival, and its wait and its service both ways as far as each clock has come.
  trace.requests.slice(0, scene.lanes).forEach((row, lane) => {
    const y = yOf(lane);
    label_(ctx, row.id, LANES.id, y + 10, INK);
    label_(ctx, row.kind, LANES.kind, y + 10);
    bar(xOf(row.at) - 2, y, 2, 13, INK);
    if (lane < scene.dues) {
      label_(ctx, String(row.due), LANES.due, y + 10, GREEN);
      if (row.due <= ROOM.end) bar(xOf(row.due), y + 7, 2, LANES.high, GREEN);
    }
    [[scene.clockOld, row.shipped, y, RED, LANES.old], [scene.clockNew, row.rule, y + 7, GREEN, LANES.fresh]].forEach(([clock, start, high, color, x]) => {
      if (clock > row.at && start > row.at) bar(xOf(row.at), high + 2, (Math.min(start, clock) - row.at) * LANES.second, LANES.thin, color);
      if (clock > start) {
        bar(xOf(start), high, (Math.min(start + row.work, clock) - start) * LANES.second, LANES.high, color);
        label_(ctx, `${start - row.at} s`, x, y + 10, color);
      }
    });
  });
  // The hand of each clock, while it moves.
  [[scene.clockOld, RED], [scene.clockNew, GREEN]].forEach(([clock, color]) => {
    if (clock > 0 && clock < trace.end) bar(xOf(clock), top, 1, tall, color);
  });

  // The longest waits each way, what comes later, the practice variation, and the three results.
  say(scene.oldWhy, `as shipped the longest waits are ${waitsSaid(trace, 'shipped')}: the kind alone decides who is next`, X_NOTE, LANES.lines[0], RED);
  say(scene.newWhy, `with the rule they are ${waitsSaid(trace, 'rule')}: a later request goes first only inside the patience`, X_NOTE, LANES.lines[1], GREEN);
  say(scene.later, `${several(trace.more.count, 'more request comes', 'more requests come')} later: as shipped ${job.id} then waits ${trace.more.shipped} s, and with the rule ${trace.more.rule} s`, X_NOTE, LANES.lines[2], DIM);
  say(scene.practice, `practice: ${joined(trace.practice.map((row) => `${row.id} has a patience of its own of ${row.patience} s`))}`, X_NOTE, 342, AMBER);
  say(scene.practice, `practice: as shipped ${ownSaid(trace, 'shipped')}; with the answer ${ownSaid(trace, 'answer')}`, X_NOTE, 364, AMBER);
  say(scene.oldLine, 'as shipped: the level of the kind is the key, and a wait has no end while requests of kinds before it keep coming', X_NOTE, 386, RED);
  say(scene.newLine, 'with the rule: the due time is the key, the second a request comes plus the patience of its kind', X_NOTE, 404, GREEN);
  say(scene.practiceLine, 'practice: a patience on the request counts in place of the patience of its kind', X_NOTE, 422, AMBER);

  // The key.
  bar(30, 446, 18, 2, RED);
  label_(ctx, 'as shipped: by the kind', 55, 451);
  bar(330, 446, 18, 2, GREEN);
  label_(ctx, 'the rule: by the due time', 355, 451);
  bar(778, 446, 18, 2, AMBER);
  label_(ctx, 'practice', 803, 451);
}
