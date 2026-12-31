// The lesson's animation, without a DOM: the same key_shipped, key, and served
// as solution.py (and the practice answer's key_with_plan), run on the same
// requests (python/fixtures/requests.json), recorded as a trace, laid out on a
// reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which the
// Python suite derives from the real functions, so the picture cannot drift.
// After each rest the figure replays two further bursts of requests, and
// buildTrace refuses any requests it cannot draw truthfully.

import { ease, lerp, ramp } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// A key is compared as Python compares a tuple: from the left, and a tie goes on to the next thing.
export function less(one, other) {
  for (let place = 0; place < Math.min(one.length, other.length); place += 1) {
    if (one[place] < other[place]) return true;
    if (one[place] > other[place]) return false;
  }
  return one.length < other.length;
}

// heapq.heappush: the entry goes to the end of the list and climbs while it is smaller than the entry above it.
export function heappush(heap, entry) {
  heap.push(entry);
  let place = heap.length - 1;
  while (place > 0) {
    const above = (place - 1) >> 1;
    if (!less(heap[place], heap[above])) break;
    [heap[place], heap[above]] = [heap[above], heap[place]];
    place = above;
  }
}

// heapq.heappop: the first entry is the smallest; the last one takes its place and sinks.
export function heappop(heap) {
  const smallest = heap[0];
  const last = heap.pop();
  if (heap.length > 0) {
    heap[0] = last;
    let place = 0;
    for (;;) {
      const left = 2 * place + 1;
      const right = left + 1;
      let least = place;
      if (left < heap.length && less(heap[left], heap[least])) least = left;
      if (right < heap.length && less(heap[right], heap[least])) least = right;
      if (least === place) break;
      [heap[place], heap[least]] = [heap[least], heap[place]];
      place = least;
    }
  }
  return smallest;
}

// key_shipped, key, and key_with_plan, each for a table of priorities.
export const keyShipped = (priority) => (request) => [priority[request.kind], request.id];
export const key = (priority) => (request, arrival) => [priority[request.kind], arrival, request.id];
export const keyWithPlan = (priority, paid) => (request, arrival) => [priority[request.kind], paid.includes(request.id) ? 0 : 1, arrival, request.id];

// served from solution.py: the ids in the order in which a heap hands the requests out.
export function served(requests, makeKey) {
  const heap = [];
  requests.forEach((request, arrival) => heappush(heap, makeKey(request, arrival)));
  const order = [];
  while (heap.length > 0) {
    const entry = heappop(heap);
    order.push(entry[entry.length - 1]);
  }
  return order;
}

// ------------------------------------------------------------------ limits

// The figure draws any requests whose steps it can tell truthfully and whose picture fits: the lesson's own and two
// further bursts (python/fixtures/alternate-inputs.json), which it replays after each rest. Anything else is refused
// here, with the first limit it breaks, and the Python suite mirrors every limit in the same order.
export const PREFIX = 'these requests cannot be drawn truthfully: ';
export const FIELDS = ['priority', 'requests', 'paid'];
export const GATEWAY = { chat: 0, embed: 1, batch: 2 };   // the priorities of the gateway, which the lesson's functions read
export const MOST_REQUESTS = 8;          // a row has room for 8 tiles: the eighth runs from 794 to 878 px; a ninth would run from 886 past the canvas at 900
export const ID = /^[A-Za-z][A-Za-z0-9]{1,5}$/;   // 2 to 6 letters and digits that begin with a letter; one of them a digit
export const LEAST_CHAT = 3;             // a step writes the first three keys the heap hands out as shipped with the priority of chat
export const LONGEST_LINE = 133;         // a line of 133 characters, written from 28 px, ends at 865.9, within the canvas less its margin, 872

const cannotDraw = (reason) => { throw new RangeError(PREFIX + reason); };
const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const keyed = (value, keys) => isRecord(value) && Object.keys(value).length === keys.length && keys.every((name) => Object.hasOwn(value, name));
const shown = (value) => JSON.stringify(value) ?? String(value);
const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;

function refuseInput(data) {
  if (!keyed(data, FIELDS)) cannotDraw(`the input holds exactly ${and(FIELDS)}`);
  const { priority, requests, paid } = data;
  const kinds = Object.keys(GATEWAY);
  if (!(keyed(priority, kinds) && Object.keys(priority).join() === kinds.join() && kinds.every((kind) => priority[kind] === GATEWAY[kind]))) {
    cannotDraw(`the priorities are ${shown(priority)}: exactly chat 0, embed 1 and batch 2, in that order, the priorities of the gateway that the lesson's functions read, which the captions name in the order of service and the figure colours kind by kind`);
  }
  if (!(Array.isArray(requests) && requests.length <= MOST_REQUESTS)) {
    cannotDraw(`${Array.isArray(requests) ? `there are ${plural(requests.length, 'request')}` : `the requests are ${shown(requests)}`}: a list of at most ${MOST_REQUESTS}, as a row has room for ${MOST_REQUESTS} tiles: the eighth runs from 794 to 878 px, and a ninth would run from 886 past the edge of the canvas at 900`);
  }
  const odd = requests.findIndex((request) => !keyed(request, ['id', 'kind']));
  if (odd >= 0) cannotDraw(`request ${odd + 1} is ${shown(requests[odd])}: exactly an id and a kind`);
  const unnamed = requests.findIndex(({ id }) => !(typeof id === 'string' && ID.test(id) && /[0-9]/.test(id)));
  if (unnamed >= 0) {
    cannotDraw(`the id of request ${unnamed + 1} is ${shown(requests[unnamed].id)}: 2 to 6 letters and digits that begin with a letter and hold a digit, so that it reads as an id and not as a word or a number, and its key with the rule, at most 14 characters, keeps clear of the key beside it`);
  }
  const unknown = requests.findIndex(({ kind }) => !kinds.includes(kind));
  if (unknown >= 0) cannotDraw(`the kind of request ${unknown + 1} is ${shown(requests[unknown].kind)}: chat, embed or batch, the kinds of the gateway`);
  // A key with the rule is written centred under its request, at 0.6 em of 10.5 px a character: under the last of eight
  // requests, centred at 836 px, one of 11 characters ends at 870.65, and one of 12 would end past the margin.
  requests.forEach(({ id, kind }, place) => {
    const text = shownKey([priority[kind], place, id]);
    const right = X0 + place * STEP + TILE / 2 + text.length * 0.6 * 10.5 / 2;
    if (right > W - LEFT) cannotDraw(`the key with the rule under request ${place + 1}, ${text}, would end at ${right.toFixed(1)} px: within ${W - LEFT}, the canvas less its margin, as it is written centred under its request`);
  });
  const ids = requests.map(({ id }) => id);
  const twice = ids.find((id, place) => ids.indexOf(id) !== place);
  if (twice !== undefined) cannotDraw(`the id ${twice} is given twice: once, as the figure finds each request by its id`);
  if (!(Array.isArray(paid) && paid.length >= 1 && paid.every((id) => typeof id === 'string' && ids.includes(id)) && new Set(paid).size === paid.length)) {
    cannotDraw(`the paid requests are ${shown(paid)}: a list of the ids of one or more of the requests, none given twice, as the last step names them and serves them first inside their kind`);
  }
}

// The two lines at the foot of the figure that grow with the requests, written by one function each for the drawing
// and for the limit.
export const shippedLineOf = ({ outOfTurn, arrived, kinds }) => `as shipped, ${outOfTurn} of ${arrived.length} requests are served out of their turn: ${kinds[0].kind} came ${kinds[0].arrived.join(' ')}, and is served ${kinds[0].shipped.join(' ')}`;
export const practiceLineOf = (practice) => `practice: with ${practice.paid.join(' and ')} on the paid plan, the order is ${practice.order.join(' ')}`;

// The steps tell of three chat requests at least, whose first three keys a step writes; of every kind in its places;
// of a tie that the ids decide against the request that came first; and the lines at the foot fit the canvas.
function refuseTrace(trace) {
  const [chat, ...others] = trace.kinds;
  if (chat.arrived.length < LEAST_CHAT) {
    cannotDraw(`there ${chat.arrived.length === 1 ? 'is' : 'are'} ${plural(chat.arrived.length, 'chat request')}: ${LEAST_CHAT} at least, as a step writes the first three keys the heap hands out as shipped with the priority of chat`);
  }
  const empty = others.find((entry) => entry.arrived.length === 0);
  if (empty) cannotDraw(`there are no ${empty.kind} requests: one at least, as every kind has its places in both orders, a line drawn under them, and its requests in the practice`);
  if (chat.shipped[0] === chat.arrived[0]) {
    cannotDraw(`as shipped the first chat request served, ${chat.shipped[0]}, is the first that came: another, as a step says that the ids decide and put a request before the one that came first`);
  }
  for (const [which, line] of [['as shipped', shippedLineOf(trace)], ['of the practice', practiceLineOf(trace.practice)]]) {
    if (line.length > LONGEST_LINE) cannotDraw(`the line ${which} has ${line.length} characters: at most ${LONGEST_LINE}, which written from 28 px end at 865.9, within the canvas less its margin, 872`);
  }
}

export function buildTrace(data) {
  refuseInput(data);
  const trace = traceOf(data);
  refuseTrace(trace);
  return trace;
}

function traceOf(data) {
  const { priority, requests, paid } = data;
  const arrived = requests.map((request) => request.id);
  const kindOf = Object.fromEntries(requests.map((request) => [request.id, request.kind]));
  const ofKind = (order, kind) => order.filter((id) => kindOf[id] === kind);
  const old = served(requests, keyShipped(priority));
  const now = served(requests, key(priority));
  const kinds = Object.keys(priority).map((kind) => ({ kind, priority: priority[kind], arrived: ofKind(arrived, kind), shipped: ofKind(old, kind), rule: ofKind(now, kind) }));
  return {
    arrived: requests.map((request) => ({ id: request.id, kind: request.kind })),
    shipped: old,
    rule: now,
    kinds,
    outOfTurn: kinds.reduce((sum, entry) => sum + entry.arrived.filter((id, place) => entry.shipped[place] !== id).length, 0),
    practice: { paid: [...paid].sort(), order: served(requests, keyWithPlan(priority, paid)) },
  };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The requests as they came,
// the keys that shipped and the order they give, the tie that the ids decide,
// the keys of the rule, the order they give, the kinds, the totals, and the
// practice variation.
const DURATION = { intro: 4.2, keys: 4.4, tie: 4.4, rule: 4.4, ruleServed: 4.4, kinds: 4.2, totals: 4.0, practice: 4.4 };

const and = (words) => (words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`);
export const shownKey = (parts) => `(${parts.join(', ')})`;
const capital = (word) => word[0].toUpperCase() + word.slice(1);

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { arrived, kinds, shipped, outOfTurn, practice } = trace;
  const first = kinds[0];
  const arrivalOf = (id) => arrived.findIndex((entry) => entry.id === id);
  const ruleKey = (id) => shownKey([first.priority, arrivalOf(id), id]);
  const grouped = (order) => kinds.map((entry) => order.filter((id) => entry.arrived.includes(id)).join(' ')).join(', ');
  push('intro', `${arrived.length} requests in the order in which they arrived: ${and(kinds.map((entry) => `${entry.arrived.length} ${entry.kind}`))}. ${capital(first.kind)} is served first, and ${kinds[kinds.length - 1].kind} last.`);
  push('keys', `As shipped, the key of a request is its priority and its id. The heap hands out the smallest key first: ${and(shipped.slice(0, 3).map((id) => shownKey([first.priority, id])))}.`);
  push('tie', `Inside ${first.kind} the priorities are equal, so the ids decide: ${first.shipped[0]} goes before ${first.arrived[0]}, which came first. ${outOfTurn} of ${arrived.length} requests are served out of their turn.`);
  push('rule', `With the rule, the number of the arrival stands between the priority and the id: ${and(first.arrived.map(ruleKey))}.`);
  push('ruleServed', `Now a tie is decided by who came first, and the id is never reached. ${capital(first.kind)} is served ${and(first.rule)}.`);
  push('kinds', `The kinds are served in the same order either way: ${and(kinds.map((entry) => entry.kind))}. Only the order inside a kind has changed.`);
  push('totals', `0 requests are out of their turn now, where ${outOfTurn} were.`);
  push('practice', `Practice variation: paid requests go first inside their kind. With ${and(practice.paid)} on the paid plan, the order is ${grouped(practice.order)}.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

// The drawable state at `elapsed` seconds: which requests, keys, and served
// tiles are on show, and the caption.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf(kind) ? 1 : (beatIndex === indexOf(kind) ? ramp(local, from, duration) : 0));
  const kindOf = Object.fromEntries(trace.arrived.map((entry) => [entry.id, entry.kind]));
  const inTurn = new Set(trace.kinds.flatMap((entry) => entry.arrived.filter((id, place) => entry.shipped[place] === id)));
  const arrived = trace.arrived.map((entry, arrival) => ({ ...entry, arrival,
    shippedKey: shownKey([data.priority[entry.kind], entry.id]), ruleKey: shownKey([data.priority[entry.kind], arrival, entry.id]),
    shown: state('intro', 0.4 + arrival * 0.25, 0.25),
    keyed: state('keys', 0.3 + arrival * 0.15, 0.25),
    ruled: state('rule', 0.4 + arrival * 0.2, 0.25) }));
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, arrived, kinds: trace.kinds, outOfTurn: trace.outOfTurn, practice: trace.practice,
    shipped: trace.shipped.map((id, place) => ({ id, kind: kindOf[id], turn: inTurn.has(id), shown: state('keys', 2.0 + place * 0.28, 0.25) })),
    rule: trace.rule.map((id, place) => ({ id, kind: kindOf[id], shown: state('ruleServed', 0.5 + place * 0.4, 0.25) })),
    marked: state('tie', 0.6, 0.5),
    shippedLine: state('tie', 1.8, 0.5),
    kindsLine: state('kinds', 0.5, 0.5),
    ruleLine: state('totals', 0.5, 0.5),
    practiceLine: state('practice', 0.5, 0.5),
    // Each request joins the line from the right; each one the heap hands out travels from where it arrived to its
    // turn; the key with the rule drops out of the key that shipped; and a line under each kind is drawn across.
    arrive: trace.arrived.map((entry, arrival) => state('intro', 0.4 + arrival * 0.25, 0.45)),
    flights: { shipped: trace.shipped.map((id, place) => state('keys', 2.0 + place * 0.28, 0.42)), rule: trace.rule.map((id, place) => state('ruleServed', 0.5 + place * 0.4, 0.6)) },
    spans: trace.kinds.map((entry, index) => ({ kind: entry.kind, first: trace.rule.indexOf(entry.rule[0]), count: entry.rule.length, drawn: state('kinds', 0.6 + index * 0.4, 0.5) })),
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', CELL = '#151c2b';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const KIND = { chat: '#5fd4d0', embed: '#b78cff', batch: '#8696b8' };
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
export const LEFT = 28, X0 = 150, STEP = 92, TILE = 84, ARRIVED_Y = 64, SHIPPED_Y = 178, RULE_Y = 244;
export const JOIN = 20;                         // a request joins the line from this far to the right
export const SPAN_Y = SHIPPED_Y + 30 + 18;      // the lines under the kinds, between the two orders
export const KIND_COLOR = { chat: '#5fd4d0', embed: '#b78cff', batch: '#8696b8' };

function label(ctx, text, x, y, color = DIM, size = 10.5, align = 'left') {
  ctx.font = `${size}px ${MONO}`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

// One request as a tile with a band in the color of its kind.
function tile(ctx, x, y, height, entry, alpha) {
  if (alpha <= 0) return;
  ctx.globalAlpha = alpha;
  ctx.fillStyle = CELL;
  ctx.fillRect(x, y, TILE, height);
  ctx.fillStyle = KIND[entry.kind] || DIM;
  ctx.fillRect(x, y, TILE, 4);
  label(ctx, entry.id, x + TILE / 2, y + 20, INK, 10.5, 'center');
  ctx.globalAlpha = 1;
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
  label(ctx, 'a queue with priorities, and what decides between two requests of one priority', LEFT, 30, INK, 13);

  // The requests as they arrived, each with its kind and, once they are on show, its two keys.
  say(scene.arrived[0].shown, 'arrived', LEFT, ARRIVED_Y + 20, INK);
  say(scene.arrived[0].keyed, 'key as shipped', LEFT, ARRIVED_Y + 54, AMBER);
  say(scene.arrived[0].ruled, 'key with the rule', LEFT, ARRIVED_Y + 72, GREEN);
  scene.arrived.forEach((entry, place) => {
    const x = X0 + place * STEP + JOIN * (1 - ease(scene.arrive[place]));
    tile(ctx, x, ARRIVED_Y, 80, entry, entry.shown);
    say(entry.shown, entry.kind, x + TILE / 2, ARRIVED_Y + 36, KIND[entry.kind] || DIM, 10.5, 'center');
    say(entry.keyed, entry.shippedKey, x + TILE / 2, ARRIVED_Y + 54, AMBER, 10.5, 'center');
    say(entry.ruled, entry.ruleKey, x + TILE / 2, ARRIVED_Y + 54 + 18 * ease(entry.ruled), GREEN, 10.5, 'center');   // it drops out of the key that shipped
  });
  // A request the heap hands out, on its way from where it arrived to its turn.
  const travel = (entry, place, top, fly) => {
    const arrival = scene.arrived.findIndex((item) => item.id === entry.id);
    return [lerp(X0 + arrival * STEP, X0 + place * STEP, ease(fly)), lerp(ARRIVED_Y, top, ease(fly))];
  };

  // The order of service as shipped: a red outline for a request that is not in its turn inside its kind.
  say(scene.shipped[0].shown, 'as shipped', LEFT, SHIPPED_Y + 20, AMBER);
  scene.shipped.forEach((entry, place) => {
    const x = X0 + place * STEP;
    const [fx, fy] = travel(entry, place, SHIPPED_Y, scene.flights.shipped[place]);
    tile(ctx, fx, fy, 30, entry, entry.shown);
    if (!entry.turn && scene.marked > 0) {                 // the outline grows out of the middle of the tile
      const grow = ease(scene.marked);
      const [w, h] = [(TILE + 4) * grow, 34 * grow];
      ctx.globalAlpha = scene.marked;
      ctx.strokeStyle = RED;
      ctx.lineWidth = 2;
      ctx.strokeRect(x - 2 + (TILE + 4 - w) / 2, SHIPPED_Y - 2 + (34 - h) / 2, w, h);
      ctx.lineWidth = 1;
      ctx.globalAlpha = 1;
    }
  });
  // Either way the kinds are served in the same places: a line under each kind, drawn across.
  for (const span of scene.spans) {
    if (span.drawn <= 0) continue;
    ctx.fillStyle = KIND[span.kind] || DIM;
    ctx.fillRect(X0 + span.first * STEP, SPAN_Y, ((span.count - 1) * STEP + TILE) * ease(span.drawn), 2);
  }

  // The order of service with the rule.
  say(scene.rule[0].shown, 'with the rule', LEFT, RULE_Y + 20, GREEN);
  scene.rule.forEach((entry, place) => { const [fx, fy] = travel(entry, place, RULE_Y, scene.flights.rule[place]); tile(ctx, fx, fy, 30, entry, entry.shown); });

  say(scene.shippedLine, shippedLineOf(scene), LEFT, 306, RED);
  say(scene.kindsLine, `either way the kinds are served in the order ${scene.kinds.map((entry) => entry.kind).join(', ')}`, LEFT, 324, INK);
  say(scene.ruleLine, `with the rule, 0 requests are out of their turn: ${scene.kinds.map((entry) => `${entry.kind} ${entry.rule.join(' ')}`).join(', ')}`, LEFT, 342, GREEN);
  say(scene.practiceLine, practiceLineOf(scene.practice), LEFT, 360, AMBER);

  // The key.
  let x = LEFT;
  for (const kind of scene.kinds.map((entry) => entry.kind)) {
    ctx.fillStyle = KIND[kind] || DIM;
    ctx.fillRect(x, 396, 22, 4);
    label(ctx, kind, x + 30, 402);
    x += 100;
  }
  ctx.strokeStyle = RED; ctx.lineWidth = 2; ctx.strokeRect(x + 1, 391, 22, 14); ctx.lineWidth = 1;
  label(ctx, 'served out of its turn inside its kind', x + 32, 402);
  ctx.globalAlpha = 1;
}
