// The lesson's animation, without a DOM: the same pay, handle, handle_once,
// and run as solution.py, run on the same eight refunds
// (python/fixtures/refunds.json), recorded as a trace, laid out on a
// reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which the
// Python suite derives from the real functions, so the picture cannot drift.
// One honest shortcut: the key of the practice variation, a sha256 of the
// request, comes from the fixture, where a Python test pins it to hashlib (the
// hash is not reimplemented here).
//
// After each rest the figure replays further sets of refunds
// (python/fixtures/alternate-inputs.json), each traced the same way by the
// Python suite in alternate-traces.json, which also pins the key of each
// practice line to hashlib. refuseInput() and refuse() turn away refunds the
// captions cannot state truthfully or the canvas has no room for; the
// lesson's own refunds pass every check.

import { ease, lerp, ramp } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

const money = (cents) => (cents / 100).toFixed(2);

// pay from solution.py: the action itself. Money leaves, and the ledger records it.
export function pay(ledger, ticket, cents) {
  ledger.push([ticket, cents]);
  return `refunded ${money(cents)} on ${ticket}`;
}

// handle from solution.py: what shipped. The server pays every time it is asked.
export const handle = (ledger, request) => pay(ledger, request.ticket, request.cents);

const sameRequest = (a, b) => Object.keys(a).length === Object.keys(b).length && Object.keys(a).every((field) => a[field] === b[field]);

// handle_once from solution.py: pay once for each key, repeat the first reply for a repeat of the
// key, and refuse a key that comes back with another request.
export function handleOnce(ledger, done, request) {
  const { key } = request;
  if (done.has(key)) {
    const [first, reply] = done.get(key);
    if (!sameRequest(first, request)) throw new RangeError(`key ${key} was first used for another request`);
    return reply;
  }
  const reply = pay(ledger, request.ticket, request.cents);
  done.set(key, [{ ...request }, reply]);
  return reply;
}

// run from solution.py: send every refund once, and again for every reply that was lost.
export function run(refunds, withKeys) {
  const ledger = [];
  const done = new Map();
  for (const refund of refunds) {
    const request = { key: `refund-${refund.ticket}`, ticket: refund.ticket, cents: refund.cents };
    for (let attempt = 0; attempt < refund.lost + 1; attempt += 1) {
      if (withKeys) handleOnce(ledger, done, request); else handle(ledger, request);
    }
  }
  return ledger;
}

export function buildTrace(data) {
  refuseInput(data);
  const { refunds } = data;
  const shipped = run(refunds, false);
  const keyed = run(refunds, true);
  const owed = refunds.reduce((sum, refund) => sum + refund.cents, 0);
  const times = (ledger, ticket) => ledger.filter(([paid]) => paid === ticket).length;
  const side = (ledger) => {
    const paid = ledger.reduce((sum, [, cents]) => sum + cents, 0);
    const tickets = [...new Set(ledger.map(([ticket]) => ticket))].sort();
    return { payments: ledger.length, paid: money(paid), tooMuch: money(paid - owed), repeats: tickets.map((ticket) => [ticket, times(ledger, ticket)]).filter(([, count]) => count > 1) };
  };
  const rows = refunds.map((refund) => ({ ticket: refund.ticket, amount: money(refund.cents), attempts: refund.lost + 1, shipped: times(shipped, refund.ticket), keyed: times(keyed, refund.ticket) }));
  const requests = rows.reduce((sum, row) => sum + row.attempts, 0);
  const trace = { refunds: rows, owed: money(owed), requests, lost: requests - refunds.length, shipped: side(shipped), keyed: side(keyed), practice: { ...data.practice } };
  refuse(trace);
  return trace;
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The refunds, the attempts the
// client made, what shipped paid, the first request of each key, the repeats
// answered from the record, and the practice variation.
const DURATION = { intro: 4.0, retries: 4.8, shipped: 4.8, keys: 4.8, replay: 4.6, practice: 4.4 };

const listed = (values) => (values.length === 1 ? String(values[0]) : `${values.slice(0, -1).join(', ')} and ${values[values.length - 1]}`);
const TIMES = { 2: 'twice', 3: 'three times', 4: 'four times', 5: 'five times' };

// "T-102 and T-105 twice, and T-107 three times", from pairs of a ticket and a count.
function byCount(pairs) {
  const counts = [...new Set(pairs.map(([, count]) => count))].sort((a, b) => a - b);
  const groups = counts.map((count) => `${listed(pairs.filter(([, each]) => each === count).map(([ticket]) => ticket))} ${TIMES[count] ?? `${count} times`}`);
  return groups.length === 1 ? groups[0] : `${groups.slice(0, -1).join(', ')}, and ${groups[groups.length - 1]}`;
}

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { refunds, shipped, keyed, practice } = trace;
  const resent = refunds.filter((refund) => refund.attempts > 1).map((refund) => [refund.ticket, refund.attempts]);
  push('intro', `${refunds.length} refunds to issue through a tool, ${trace.owed} in all. Every request goes over a network, and the server does its work before it replies.`);
  push('retries', `The network lost ${trace.lost} replies. A client that gets no reply sends the request again: ${byCount(resent)}. That is ${trace.requests} requests for ${refunds.length} refunds.`);
  push('shipped', `What shipped paid on every request: ${shipped.payments} payments, ${shipped.paid}. It paid ${byCount(shipped.repeats)}: ${shipped.tooMuch} too much.`);
  push('keys', 'Now every refund carries a key, the same on every attempt. The server pays the first time it sees a key, and keeps its reply under that key.');
  push('replay', `A repeat of a key gets the kept reply again, and no money moves: ${keyed.payments} payments, ${keyed.paid}, and ${trace.requests - keyed.payments} requests answered from the record.`);
  push('practice', `Practice variation: make the key from the request itself, as a hash of its content. The refund on ${practice.ticket} then has the key ${practice.key}, whatever the order of its fields.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

const ROW_FROM = 0.4, ROW_EVERY = 0.36;           // one refund after another
export const TRAVEL = 0.55;                       // a box travels along its row and lands as its row is drawn

// The drawable state at `elapsed` seconds: which refunds are on show, which
// attempts and payments have been drawn, the totals, and the caption.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf(kind) ? 1 : (beatIndex === indexOf(kind) ? ramp(local, from, duration) : 0));
  const rowAlpha = (kind, index) => state(kind, ROW_FROM + index * ROW_EVERY, 0.3);
  const rowTravel = (kind, index) => state(kind, ROW_FROM + index * ROW_EVERY + 0.3 - TRAVEL, TRAVEL);
  const after = ROW_FROM + trace.refunds.length * ROW_EVERY;
  const rows = trace.refunds.map((refund, index) => ({ ...refund, shown: rowAlpha('intro', index), sent: rowAlpha('retries', index),
    paidEvery: rowAlpha('shipped', index), paidOnce: rowAlpha('keys', index), replayed: rowAlpha('replay', index),
    travel: { sent: rowTravel('retries', index), paidEvery: rowTravel('shipped', index), paidOnce: rowTravel('keys', index), replayed: rowTravel('replay', index) } }));
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, rows, requests: trace.requests,
    shipped: { ...trace.shipped, alpha: state('shipped', after, 0.5) },
    keyed: { ...trace.keyed, alpha: state('replay', after, 0.5) },
    payBars: [state('shipped', after + 0.2, 0.8), state('replay', after + 0.2, 0.8)],
    practice: finished ? 1 : state('practice', 0.6, 0.5), practiceTrace: trace.practice, finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', LINE = '#232c40', BG = '#0d1119', CELL = '#151c2b';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
export const LEFT = 28, SENT_X = 170, SHIPPED_X = 400, KEYED_X = 590;
export const TOP = 96, ROW = 30, BOX_H = 18;
export const PAY = { per: 10, high: 6 };               // the payments made, as a bar under each column: 10 px a payment
// Where the boxes of one attempt stand: the request the client sent, the payment as shipped, and what the key gives.
export const sentAt = (attempt) => SENT_X + attempt * 62;
export const shippedAt = (attempt) => SHIPPED_X + attempt * 52;
export const keyedAt = (attempt) => KEYED_X + (attempt === 0 ? 0 : 52 + (attempt - 1) * 86);

function label(ctx, text, x, y, color = DIM, size = 10.5, align = 'left') {
  ctx.font = `${size}px ${MONO}`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function box(ctx, text, x, y, width, stroke, fill, textColor, dashed = false) {
  if (fill) { ctx.fillStyle = fill; ctx.fillRect(x, y, width, BOX_H); }
  ctx.strokeStyle = stroke;
  if (dashed) ctx.setLineDash([4, 3]);
  ctx.strokeRect(x + 0.5, y + 0.5, width - 1, BOX_H - 1);
  ctx.setLineDash([]);
  label(ctx, text, x + width / 2, y + 13, textColor, 10.5, 'center');
}

export function drawScene(ctx, scene) {
  ctx.globalAlpha = 1;
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = 'alphabetic';
  ctx.lineWidth = 1;
  label(ctx, 'send a key with every attempt, and the server acts once', LEFT, 36, INK, 13);
  label(ctx, 'refund', LEFT, TOP - 14);
  if (scene.rows[0].sent > 0) label(ctx, 'requests the client sent', SENT_X, TOP - 14);
  if (scene.rows[0].paidEvery > 0) label(ctx, 'what shipped paid', SHIPPED_X, TOP - 14);
  if (scene.rows[0].paidOnce > 0) label(ctx, 'with a key', KEYED_X, TOP - 14);

  // A box on its way along its row: from where it comes from to where it stands, while its row is being drawn.
  const moving = (p, from, to, y, draw) => {
    if (p <= 0) return;
    draw(p >= 1 ? to : lerp(from, to, ease(p)), p >= 1);
  };
  scene.rows.forEach((row, index) => {
    const y = TOP + index * ROW;
    if (row.shown <= 0) return;
    const slide = 24 * (1 - ease(row.shown));
    ctx.globalAlpha = row.shown;
    label(ctx, row.ticket, LEFT - slide, y + 13, INK);
    label(ctx, row.amount, LEFT + 108 - slide, y + 13, DIM, 10.5, 'right');
    for (let attempt = 0; attempt < row.attempts; attempt += 1) {
      const last = attempt === row.attempts - 1;
      // Every attempt reaches the server; only the reply to the last one gets back. The client's requests slide in.
      if (row.sent > 0) moving(row.travel.sent, sentAt(attempt) - 30, sentAt(attempt), y, (x, rest) => { ctx.globalAlpha = rest ? row.sent : 1; box(ctx, last ? 'reply' : 'lost', x, y, 56, last ? LINE : RED, CELL, last ? INK : RED, !last); });
      // As shipped, every attempt goes on to the server and is paid.
      if (row.paidEvery > 0 && attempt < row.shipped) moving(row.travel.paidEvery, sentAt(attempt), shippedAt(attempt), y, (x, rest) => { ctx.globalAlpha = rest ? row.paidEvery : 1; box(ctx, attempt === 0 ? 'paid' : 'again', x, y, 46, attempt === 0 ? AMBER : RED, attempt === 0 ? CELL : RED, attempt === 0 ? AMBER : BG); });
      // With a key, the first attempt is paid, and a repeat is answered from the record.
      const alpha = attempt === 0 ? row.paidOnce : row.replayed;
      const p = attempt === 0 ? row.travel.paidOnce : row.travel.replayed;
      if (alpha > 0) moving(p, sentAt(attempt), keyedAt(attempt), y, (x, rest) => { ctx.globalAlpha = rest ? alpha : 1; box(ctx, attempt === 0 ? 'paid' : 'kept reply', x, y, attempt === 0 ? 46 : 80, attempt === 0 ? GREEN : DIM, CELL, attempt === 0 ? GREEN : INK, attempt !== 0); });
    }
    ctx.globalAlpha = 1;
  });

  const say = (alpha, text, x, y, color) => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    label(ctx, text, x, y, color);
    ctx.globalAlpha = 1;
  };
  const base = TOP + scene.rows.length * ROW + 14;
  const { shipped, keyed } = scene;
  say(shipped.alpha, `${shipped.payments} payments, ${shipped.paid}`, SHIPPED_X, base, AMBER);
  say(shipped.alpha, `${shipped.tooMuch} too much`, SHIPPED_X, base + 18, RED);
  say(keyed.alpha, `${keyed.payments} payments, ${keyed.paid}`, KEYED_X, base, GREEN);
  say(keyed.alpha, `${scene.requests - keyed.payments} answered from the record`, KEYED_X, base + 18, GREEN);
  // The payments as bars under the totals: what shipped paid for every request, the key for every refund once.
  [[shipped.payments, SHIPPED_X, AMBER], [keyed.payments, KEYED_X, GREEN]].forEach(([payments, x, color], side) => {
    const p = scene.payBars[side];
    if (p <= 0) return;
    ctx.fillStyle = color;
    ctx.fillRect(x, base + 24, payments * PAY.per * ease(p), PAY.high);
  });
  say(scene.practice, `practice: a key made from the content of the request, such as ${scene.practiceTrace.key} for ${scene.practiceTrace.ticket}`, LEFT, base + 46, AMBER);

  // The key.
  ctx.strokeStyle = RED; ctx.setLineDash([4, 3]); ctx.strokeRect(LEFT + 0.5, 434.5, 21, 12); ctx.setLineDash([]);
  ctx.fillStyle = RED; ctx.fillRect(300, 434, 22, 13);
  ctx.strokeStyle = DIM; ctx.setLineDash([4, 3]); ctx.strokeRect(590.5, 434.5, 21, 12); ctx.setLineDash([]);
  label(ctx, 'a reply the network lost', LEFT + 30, 445);
  label(ctx, 'the same refund, paid again', 330, 445);
  label(ctx, 'a repeat, answered from the record', 620, 445);
  label(ctx, 'the server does the work before it replies, so a lost reply does not mean that nothing happened', LEFT, 470);
  ctx.globalAlpha = 1;
}

// ------------------------------------------------------------------ limits

// refuseInput() and refuse() turn away refunds the figure cannot draw truthfully: the captions would say what is not
// so, or the canvas has no room for them. refuseInput() looks at the input before the lesson's functions run on it,
// and refuse() at what they give. The lesson's own refunds pass every check, and so do the further inputs.
export const MAX_REFUNDS = 8;      // with a ninth the bar of the payments with keys would finish growing at 4.64 s, after its step of 4.6 s ends
export const MAX_CENTS = 9999999;  // 99999.99, right-aligned at 136 px, starts at 86 px, 7 px after a ticket of eight ends at 78 px
export const MAX_REQUESTS = 18;    // as a bar of 10 px a payment from 400 px, 18 end at 580 px, 10 px before the bar at 590 px
const plural = (count, one, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;
const why = (text) => { throw new Error(`these refunds cannot be drawn truthfully: ${text}`); };
const TICKET = /^[A-Za-z0-9-]{1,8}$/;
const KEY = /^[0-9a-f]{16}$/;
const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const hasFields = (value, fields) => isObject(value) && Object.keys(value).length === fields.length && fields.every((name) => Object.hasOwn(value, name));

export function refuseInput(data) {
  const refunds = isObject(data) ? data.refunds : undefined;
  // One row a refund, 0.36 s after the one before: with a ninth, the bar of the payments made with keys would start at
  // 3.84 s and grow for 0.8 s, past the end of its step at 4.6 s. And the captions count the refunds in the plural.
  const count = Array.isArray(refunds) ? refunds.length : 0;
  if (count < 2 || count > MAX_REFUNDS) why(`it has ${plural(count, 'refund')}: the figure draws two to eight, one to a row, as the captions count them in the plural, and with a ninth the bar of the payments made with keys would finish growing at 4.64 s, after its step of 4.6 s ends`);
  const shapeless = refunds.find((refund) => !hasFields(refund, ['ticket', 'cents', 'lost']));
  if (shapeless !== undefined) why(`the refund ${JSON.stringify(shapeless)} is not a ticket, an amount in cents and a count of lost replies`);
  const badTicket = refunds.find(({ ticket }) => typeof ticket !== 'string' || !TICKET.test(ticket));
  if (badTicket !== undefined) why(`the ticket ${JSON.stringify(badTicket.ticket)} is not one of one to eight letters, digits or hyphens: the captions list the tickets between commas and spaces, and a ticket is written from 28 px at 6.3 px a character, so that eight end at 78 px, more than a character's width before the widest amount starts at 86 px`);
  const badCents = refunds.find(({ cents }) => !Number.isInteger(cents) || cents < 1 || cents > MAX_CENTS);
  if (badCents !== undefined) why(`the refund on ${badCents.ticket} is ${JSON.stringify(badCents.cents)} cents: an amount is a whole number of cents from 1 to 9999999: a refund pays at least a cent, and 99999.99, right-aligned at 136 px, starts at 86 px, more than a character's width after a ticket of eight ends at 78 px, where 100000.00 would start at 79 px, touching it`);
  const badLost = refunds.find(({ lost }) => !Number.isInteger(lost) || lost < 0 || lost > 2);
  if (badLost !== undefined) why(`the refund on ${badLost.ticket} lost ${JSON.stringify(badLost.lost)} replies: a refund loses none, one or two, as its requests stand 62 px apart from 170 px, and a fourth would end at 412 px, past the column of what shipped at 400 px`);
  const tickets = refunds.map(({ ticket }) => ticket);
  const twice = tickets.find((ticket, index) => tickets.indexOf(ticket) !== index);
  if (twice !== undefined) why(`the ticket ${twice} is in the refunds twice: its requests would share a key, and a row counts the payments on its ticket`);
}

export function refuse(trace) {
  // What the captions say: the network lost replies, in the plural, and the client sent requests again.
  if (trace.lost < 2) why(`the network lost ${plural(trace.lost, 'reply', 'replies')}: the captions tell of replies lost, in the plural, and of requests sent again`);
  if (trace.requests > MAX_REQUESTS) why(`the client sends ${trace.requests} requests: as a bar of ${PAY.per} px a payment from ${SHIPPED_X} px, more than ${MAX_REQUESTS} end past ${SHIPPED_X + MAX_REQUESTS * PAY.per} px, less than 10 px before the bar of the payments with keys at ${KEYED_X} px`);
  // The practice line names a refund and its key; a Python test pins the key to hashlib.
  const { practice } = trace;
  if (!hasFields(practice, ['ticket', 'key']) || !trace.refunds.some((row) => row.ticket === practice.ticket) || typeof practice.key !== 'string' || !KEY.test(practice.key)) why('the practice line needs the ticket of one of these refunds and its key, of sixteen lowercase hexadecimal digits');
  // Under these limits a refund is sent once, twice or three times, which the captions write as words; the totals of
  // what shipped end by 545 px, before the column with a key at 590 px; and no caption is read faster than sixty
  // characters a second: a test fills the captions with the longest tickets and amounts.
}
