// The lesson's animation, without a DOM: the same groups_as_shipped,
// groups, told, and used as solution.py (and both versions of read of the
// practice variation), run on the same records (python/fixtures/stream.json),
// recorded as a trace, laid out on a reading-pace timeline, and turned into
// a drawable scene for any moment. Tests compare the trace with
// python/fixtures/expected-trace.json, which the Python suite derives from
// the real functions, so the picture cannot drift.
import { clamp01, ease, ramp } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// The runs of a stream: every stretch of records with one customer, with its total, the place of its first
// record, and the number of its records. groups_as_shipped writes one total for each of them.
export function runsOf(stream) {
  const out = [];
  stream.forEach(([customer, tokens], place) => {
    if (out.length === 0 || out[out.length - 1].customer !== customer) out.push({ customer, total: 0, from: place, count: 0 });
    out[out.length - 1].total += tokens;
    out[out.length - 1].count += 1;
  });
  return out;
}
export const groupsAsShipped = (stream) => runsOf(stream).map((run) => [run.customer, run.total]);
// groups: the rule. The totals of a sorted stream; for a stream that is not sorted no total, the message of the
// error, and the place of the record at which the job stops, counted from 1.
export function groups(stream) {
  for (let place = 1; place < stream.length; place += 1) {
    if (stream[place][0] < stream[place - 1][0]) {
      return { totals: [], place: place + 1, error: `record ${place + 1} is ${stream[place][0]}, after ${stream[place - 1][0]}: the stream is not sorted by customer` };
    }
  }
  return { totals: groupsAsShipped(stream), place: 0, error: '' };
}
// told: customers and their totals as one line of text. used: the tokens of every record.
export const told = (pairs) => pairs.map(([customer, total]) => `${customer} ${total}`).join(', ');
export const used = (stream) => stream.reduce((sum, record) => sum + record[1], 0);
// The table that the totals are written to, as dict of Python makes it: the last total of a customer stays, in
// the place where the customer was written first.
export function tableOf(pairs) {
  const table = new Map();
  for (const [customer, total] of pairs) table.set(customer, total);
  return [...table];
}
// The records in the order of Python's sorted: by customer, and then by tokens.
export const inOrder = (stream) => stream.slice().sort((one, two) => (one[0] < two[0] ? -1 : (one[0] > two[0] ? 1 : one[1] - two[1])));
// read of the practice variation: as the file ships the first file and then the second; in the answer the two in
// their common order, with the records of the first file first for a customer.
export function read(first, second, how) {
  if (how === 'shipped') return first.concat(second);
  const out = [];
  let one = 0, two = 0;
  while (one < first.length || two < second.length) {
    if (two === second.length || (one < first.length && first[one][0] <= second[two][0])) { out.push(first[one]); one += 1; } else { out.push(second[two]); two += 1; }
  }
  return out;
}

export function buildTrace(data) {
  const { stream } = data;
  const written = groupsAsShipped(stream), table = tableOf(written);
  const ordered = inOrder(stream), ruled = groups(ordered);
  const practice = (how) => { const merged = read(data.practice.first, data.practice.second, how); const got = groups(merged); return { stream: merged, totals: got.totals, error: got.error }; };
  return { stream, used: used(stream), shipped: { written, table, billed: table.reduce((sum, pair) => sum + pair[1], 0) },
    rule: { error: groups(stream).error, ordered, totals: ruled.totals, billed: ruled.totals.reduce((sum, pair) => sum + pair[1], 0) },
    practice: { shipped: practice('shipped'), answer: practice('answer') } };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The records as they were read, the totals as shipped, the table
// that keeps the last of them, where the rule stops, the records in order, their totals, and the practice variation.
const DURATION = { start: 4.2, shipped: 4.4, table: 4.2, rule: 4.2, order: 4.4, result: 4.2, practice: 4.4 };
export const several = (count, single, many) => (count === 1 ? `1 ${single}` : `${count} ${many}`);
// How many tokens are billed, of how many: said as one token when it is one.
export const billedOf = (count, of) => `${several(count, 'token is', 'tokens are')} billed of ${of}`;
export const all = (names) => (names.length < 3 ? names.join(' and ') : `${names.slice(0, -1).join(', ')}, and ${names[names.length - 1]}`);
// The customers that get more than one total as shipped, and the customers whose total in the table is not what they used.
export const twice = (trace) => trace.shipped.table.map((pair) => pair[0]).filter((customer) => trace.shipped.written.filter((pair) => pair[0] === customer).length > 1);
export const short = (trace) => { const right = new Map(trace.rule.totals); return trace.shipped.table.filter((pair) => pair[1] !== right.get(pair[0])).map((pair) => pair[0]); };

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { stream, shipped, rule, practice } = trace;
  const again = twice(trace), wrong = short(trace);
  const stop = groups(stream);
  push('start', `Orbit bills by the tokens of a day. The records come sorted by customer, and the job adds them up in one pass. Today ${several(stream.length, 'record was', 'records were')} read, one file after the other.`);
  push('shipped', `As shipped, a total is written whenever the customer changes: ${several(shipped.written.length, 'total', 'totals')} for ${several(shipped.table.length, 'customer', 'customers')}.`
    + `${again.length ? ` More than one total is written for ${all(again)}.` : ''}`);
  push('table', wrong.length
    ? `The table keeps the last total of a customer. So ${wrong[0]} is billed ${several(shipped.table.find((pair) => pair[0] === wrong[0])[1], 'token', 'tokens')} where it used ${rule.totals.find((pair) => pair[0] === wrong[0])[1]}, and ${billedOf(shipped.billed, trace.used)}.`
    : `The table keeps the last total of a customer. Here the last total of every customer is all that it used: ${billedOf(shipped.billed, trace.used)}.`);
  push('rule', stop.error
    ? `With the rule the job looks at the order as it goes. It stops at the first customer that comes after a later one, and writes nothing: ${stop.error.split(':')[0]}.`
    : 'With the rule the job looks at the order as it goes. Here no customer comes after a later one, so the job runs to its end.');
  push('order', stop.error ? 'The records have to come in order. Here they are sorted, and then one pass is enough.' : 'The records are in order as they are, and one pass is enough.');
  push('result', rule.totals.length
    ? `Now every customer gets one total: ${told(rule.totals)}. ${billedOf(rule.billed, trace.used)}.`
    : 'Here there is no record, so no total is written.');
  push('practice', `Practice variation: read two sorted files in their common order, so that nothing has to be sorted again. As the file ships the job ${practice.shipped.error ? `stops at record ${groups(practice.shipped.stream).place}` : 'runs to its end'}; with the change it writes ${several(practice.answer.totals.length, 'total', 'totals')}.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

// The motion: how far a part drops into its place from above (a record, a customer of the table, the line of the
// rule) or rises into it from below (a line of text), and how far a ring closes in.
export const DROP = 8, CLOSE_IN = 6;
// Seconds: the closing and the fading of a ring.
const RING_CLOSE = 0.3, RING_FADE = 0.4;

// The drawable state at `elapsed` seconds: how much of each part is drawn, and the caption. No more than the
// first boxes of a row are drawn, and so are the totals of the runs that begin in them.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf(kind) ? 1 : (beatIndex === indexOf(kind) ? ramp(local, from, duration) : 0));
  const records = Math.min(trace.stream.length, ROW.most);
  const seen = runsOf(trace.stream.slice(0, records)).length, ordered = runsOf(trace.rule.ordered.slice(0, records)).length;
  const streamed = state('start', 0.4, 2.4) * records, wrote = state('shipped', 0.4, 2.4) * seen;
  const sorted = state('order', 0.4, 2.4) * records, summed = state('result', 0.4, 1.6) * ordered;
  const table = state('table', 0.5, 0.5), shippedLine = state('table', 2.4, 0.5), stopped = state('rule', 0.5, 0.5);
  const ruleLine = state('result', 2.4, 0.5), practice = state('practice', 0.4, 0.5), practiceLine = state('practice', 2.6, 0.5);

  // The motion, all of it on the way to the picture that the fields below describe: each record drops into its box as
  // it fades in, with the head of its row; each total grows from its left as it fades in; the customers of the table
  // drop in one after another; the bar of the rule grows from its middle and its line drops in; the lines of text rise
  // in; and rings close on what makes the point of a step, and fade once they have made it.
  const rings = [];
  const ringOn = (spec, color, kind, from, goneAt) => {
    if (beatIndex !== indexOf(kind)) return;
    const close = ramp(local, from, RING_CLOSE), gone = ramp(local, goneAt, RING_FADE);
    if (close > 0 && gone < 1) rings.push({ ...spec, color, close, gone });
  };
  // A box `pad` px out of a part of the picture: a record, a stretch of records, or a total; and a part of a line of text.
  const square = (x, y, w, h, pad) => ({ kind: 'box', x: x - pad, y: y - pad, w: w + 2 * pad, h: h + 2 * pad });
  const stretch = (y, first, last, pad) => square(xOfRecord(first), y - ROW.up, (last - first) * ROW.pitch + ROW.wide, ROW.high, pad);
  const sum = (y, run) => square(xOfRecord(run.from), y - ROW.up, (Math.min(run.count, ROW.most - run.from) - 1) * ROW.pitch + ROW.wide, ROW.high, 3);
  const piece = (x, y, before, text, pad) => ({ kind: 'part', x, y, before, text, pad });
  const tail = (text, part) => [text.slice(0, text.length - part.length), part];
  const lines = linesOf(trace), shown = trace.stream.slice(0, records), allRuns = runsOf(trace.stream), runs = allRuns.slice(0, seen);
  // The records as they were read: each stretch of them that is in order, once its last record has come in, so the
  // files come one after the other.
  const firsts = shown.map((record, place) => place).filter((place) => place === 0 || shown[place][0] < shown[place - 1][0]);
  firsts.forEach((first, k) => {
    const last = (k + 1 < firsts.length ? firsts[k + 1] : shown.length) - 1, from = 0.4 + 2.4 * (last + 1) / records + 0.05;
    ringOn(stretch(Y.stream, first, last, 4), INK, 'start', from, from + 0.4);
  });
  // As shipped, once every total is written: the totals of each customer that has more than one, customer by customer.
  const doubled = [...new Set(runs.map((run) => run.customer))].filter((customer) => runs.filter((run) => run.customer === customer).length > 1);
  doubled.forEach((customer, k) => {
    const from = 2.9 + 0.6 * k / Math.max(1, doubled.length - 1);
    runs.forEach((run) => run.customer === customer && ringOn(sum(Y.shipped, run), RED, 'shipped', from, from + 0.35));
  });
  // The table, once its customers stand: the last total of each, which is what it keeps; then the first customer that
  // is billed short, in the table and in the records that it used; and then how many tokens are billed.
  const room = trace.shipped.table.length > TABLE.most ? TABLE.most - 1 : TABLE.most, customers = allRuns.map((run) => run.customer);
  trace.shipped.table.slice(0, room).forEach(([customer]) => {
    const at = customers.lastIndexOf(customer);
    if (at < seen) ringOn(sum(Y.shipped, allRuns[at]), INK, 'table', 1.25, 1.6);
  });
  const wrongs = short(trace);
  if (wrongs.length) {
    const place = trace.shipped.table.findIndex(([customer]) => customer === wrongs[0]);
    if (place < room) ringOn(piece(TABLE.left + place * TABLE.pitch, Y.table, '', boxText(...trace.shipped.table[place]), 2), RED, 'table', 1.95, 2.3);
    shown.forEach(([customer], at) => customer === wrongs[0] && ringOn(stretch(Y.stream, at, at, 3), INK, 'table', 1.95, 2.3));
  }
  ringOn(piece(X_NOTE, 386, ...tail(lines.shipped, billedOf(trace.shipped.billed, trace.used)), 2), wrongs.length ? RED : INK, 'table', 3.0, 3.35);
  // The rule, once its bar and its line stand: the record at which it stops, the record before it, and what the line
  // says; or, when it runs to its end, what the line says.
  const halt = groups(trace.stream), cut = lines.stop.indexOf(': ') + 2;
  if (halt.error && halt.place <= records) {
    ringOn(stretch(Y.stream, halt.place - 1, halt.place - 1, 3), GREEN, 'rule', 1.15, 1.5);
    ringOn(stretch(Y.stream, halt.place - 2, halt.place - 2, 3), INK, 'rule', 1.9, 2.25);
  }
  ringOn(piece(ROW.left, Y.rule, lines.stop.slice(0, cut), lines.stop.slice(cut), 2), GREEN, 'rule', halt.error ? 2.6 : 1.15, halt.error ? 2.95 : 1.5);
  // The records in order, once they all stand: the records of each customer, one customer after another from the left.
  const together = runsOf(trace.rule.ordered.slice(0, records));
  together.forEach((run, k) => {
    const from = 2.9 + 0.6 * k / Math.max(1, together.length - 1);
    ringOn(stretch(Y.ordered, run.from, run.from + run.count - 1, 4), INK, 'order', from, from + 0.35);
  });
  // With the records in order, once every total is written: one for every customer; then how many tokens are billed.
  runsOf(trace.rule.ordered).slice(0, ordered).forEach((run) => ringOn(sum(Y.totals, run), GREEN, 'result', 2.05, 2.4));
  ringOn(piece(X_NOTE, 404, ...tail(lines.rule, billedOf(trace.rule.billed, trace.used)), 2), GREEN, 'result', 3.0, 3.35);
  // The practice: what it reads; then whether the job stops as the file ships, and how many totals the change writes.
  ringOn(piece(X_NOTE, 364, 'practice: ', 'read two sorted files in their common order', 2), AMBER, 'practice', 1.1, 1.45);
  ringOn(piece(X_NOTE, 422, 'practice: as the file ships the job ', trace.practice.shipped.error ? 'stops' : 'runs', 2), AMBER, 'practice', 3.2, 3.55);
  ringOn(piece(X_NOTE, 422, ...tail(lines.practice, several(trace.practice.answer.totals.length, 'total', 'totals')), 2), AMBER, 'practice', 3.5, 3.85);
  // The customers of the table, with its label first and the count of the others last, come one after another.
  const items = 1 + Math.min(trace.shipped.table.length, room) + (trace.shipped.table.length > TABLE.most ? 1 : 0);
  const each = (count, length) => Array.from({ length }, (_, k) => clamp01(count - k));
  const motion = { rings, records: each(streamed, records), written: each(wrote, seen), ordered: each(sorted, records), totals: each(summed, ordered),
    table: Array.from({ length: items }, (_, k) => state('table', 0.5 + (items > 1 ? 0.35 * k / (items - 1) : 0), 0.3)),
    texts: { stop: stopped, practice, shippedLine, ruleLine, practiceLine } };

  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace, motion,
    // The records in the order they were read, one after another.
    stream: Math.ceil(streamed),
    // The totals as shipped, run by run.
    written: Math.ceil(wrote),
    // The table that keeps the last total of a customer.
    table,
    shippedLine,
    // Where the rule stops.
    stop: stopped,
    // The records in order, one after another, and then their totals.
    ordered: Math.ceil(sorted),
    totals: Math.ceil(summed),
    ruleLine,
    practice,
    practiceLine,
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', TRACK = '#33405c';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
// Two rows of records, one box for each: the records in the order they were read at the top, and the records in
// order below. Under a row stands a box for every total, as wide as the run of records that it adds up. Between
// the two rows stand the table that the totals as shipped leave, and the place at which the rule stops.
export const X_NOTE = 28;
export const ROW = { left: 42, pitch: 104, wide: 96, high: 20, up: 14, most: 8 };
export const Y = { head: 80, stream: 106, shipped: 138, table: 176, rule: 204, order: 244, ordered: 270, totals: 302 };
export const TABLE = { left: 266, pitch: 96, most: 6 };
export const xOfRecord = (place) => ROW.left + place * ROW.pitch;
// What a box says, cut to what it has room for.
export const boxText = (customer, number) => { const text = `${customer} ${number}`; return text.length > 13 ? `${text.slice(0, 10)}...` : text; };
// The lines of text under the rows: the stop of the rule, the practice, and the three results.
export function linesOf(trace) {
  const { stream, shipped, rule, practice } = trace;
  const stop = groups(stream);
  return { stop: stop.error ? `with the rule the job stops: ${stop.error.split(':')[0]}` : 'with the rule the job runs to its end: no customer comes after a later one',
    note: 'practice: read two sorted files in their common order, so that one pass is enough',
    shipped: `as shipped: ${several(shipped.written.length, 'total', 'totals')} for ${several(shipped.table.length, 'customer', 'customers')}; ${billedOf(shipped.billed, trace.used)}`,
    rule: `with the rule: ${stop.error ? 'the job stops, and with the records in order' : 'the job runs, and'} ${billedOf(rule.billed, trace.used)}`,
    practice: `practice: as the file ships the job ${practice.shipped.error ? 'stops' : 'runs'}; with the files in their common order it writes ${several(practice.answer.totals.length, 'total', 'totals')}` };
}
export const CHAR = 6.3;
// The width of a text: measured by the canvas where it can measure, and counted in signs where it cannot.
export const widthOf = (ctx, text) => ctx.measureText(text)?.width ?? [...text].length * CHAR;
// What a picture at rest is drawn with: no motion, every part in its place.
const REST = { rings: [], records: [], written: [], ordered: [], totals: [], table: [], texts: {} };
const got = (list, key) => (list === undefined || list[key] === undefined ? 1 : list[key]);
const away = (progress) => DROP * (1 - ease(progress));
// The box of a ring: a box as it is, or a part of a line of text from the left of its first sign to the right of its
// last, `pad` px out.
function boxOf(ctx, ring) {
  if (ring.kind === 'box') return [ring.x, ring.y, ring.w, ring.h];
  ctx.font = `10.5px ${MONO}`;
  return [ring.x + widthOf(ctx, ring.before) - ring.pad, ring.y - 9 - ring.pad, widthOf(ctx, ring.text) + 2 * ring.pad, 11 + 2 * ring.pad];
}

function label_(ctx, text, x, y, color = DIM, size = 10.5, align = 'left') {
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
  const m = scene.motion || REST;
  const say = (alpha, text, x, y, color) => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    label_(ctx, text, x, y, color);
    ctx.globalAlpha = 1;
  };
  // A text that drops into its place as it fades in; and how far a line of text still has to rise.
  const drop = (come, text, x, y, color) => say(come, text, x, y - away(come), color);
  const rise = (key) => away(got(m.texts, key));
  const bar = (x, y, wide, high, color) => { ctx.fillStyle = color; ctx.fillRect(x, y, wide, high); };
  const { trace } = scene;
  const { stream, shipped, rule } = trace;
  const stop = groups(stream), lines = linesOf(trace);
  const more = stream.length > ROW.most ? ` (the first ${ROW.most} of ${stream.length})` : '';
  label_(ctx, `${several(stream.length, 'record', 'records')}: ${several(shipped.billed, 'token', 'tokens')} billed as shipped, and ${rule.billed} with the records in order, of ${trace.used} used`, X_NOTE, 30, INK, 13);
  label_(ctx, `a box for each record, a customer and the tokens of one request, and under them a box for each total${more}`, X_NOTE, 50, DIM);

  // A row of records, and under it the totals of its runs: each as wide as the records that it adds up. A record drops
  // into its place as it fades in, its box and its text together; a total grows from its left as it fades in.
  const records = (row, upTo, y, list) => row.slice(0, upTo).forEach(([customer, tokens], place) => {
    const come = got(list, place), lift = away(come);
    ctx.globalAlpha = come;
    bar(xOfRecord(place), y - ROW.up - lift, ROW.wide, ROW.high, TRACK);
    label_(ctx, boxText(customer, tokens), xOfRecord(place) + ROW.wide / 2, y - lift, INK, 10.5, 'center');
    ctx.globalAlpha = 1;
  });
  // A run that goes on beyond the boxes of the row is drawn as wide as its boxes, with the total of all its records.
  const totals = (row, upTo, y, color, list) => runsOf(row).slice(0, upTo).forEach((run, at) => {
    const wide = (Math.min(run.count, ROW.most - run.from) - 1) * ROW.pitch + ROW.wide, grown = got(list, at);
    ctx.globalAlpha = grown;
    bar(xOfRecord(run.from), y - ROW.up, wide * (grown === 1 ? 1 : ease(grown)), ROW.high, color);
    label_(ctx, boxText(run.customer, run.total), xOfRecord(run.from) + wide / 2, y, BG, 10.5, 'center');
    ctx.globalAlpha = 1;
  });

  // The records as they were read, and the totals as shipped.
  if (scene.stream > 0) drop(got(m.records, 0), 'the records in the order they were read', ROW.left, Y.head, DIM);
  records(stream, scene.stream, Y.stream, m.records);
  totals(stream, scene.written, Y.shipped, RED, m.written);
  // The table: the last total of a customer, red where it is not what the customer used.
  // The label, each customer, and the count of the others drop in one after another.
  if (scene.table > 0) {
    drop(got(m.table, 0), 'the table keeps the last total:', ROW.left, Y.table, DIM);
    const room = shipped.table.length > TABLE.most ? TABLE.most - 1 : TABLE.most, right = new Map(rule.totals);
    shipped.table.slice(0, room).forEach((pair, place) => drop(got(m.table, place + 1), boxText(pair[0], pair[1]), TABLE.left + place * TABLE.pitch, Y.table, pair[1] === right.get(pair[0]) ? INK : RED));
    if (shipped.table.length > TABLE.most) drop(got(m.table, room + 1), `and ${shipped.table.length - room} more`, TABLE.left + room * TABLE.pitch, Y.table, DIM);
  }
  // Where the rule stops: a bar before the record, which grows from its middle as it fades in, and the message, which
  // drops in with it.
  if (scene.stop > 0) {
    const shown = got(m.texts, 'stop'), grown = shown === 1 ? 1 : ease(shown);
    if (stop.error && stop.place <= ROW.most) {
      ctx.globalAlpha = shown;
      bar(xOfRecord(stop.place - 1) - 5, Y.stream - ROW.up - 4 + (ROW.high + 8) * (1 - grown) / 2, 2, (ROW.high + 8) * grown, GREEN);
      ctx.globalAlpha = 1;
    }
    drop(shown, lines.stop, ROW.left, Y.rule, GREEN);
  }
  // The records in order, and one total for every customer.
  if (scene.ordered > 0) drop(got(m.ordered, 0), 'the records in order', ROW.left, Y.order, DIM);
  records(rule.ordered, scene.ordered, Y.ordered, m.ordered);
  totals(rule.ordered, scene.totals, Y.totals, GREEN, m.totals);

  // The practice variation, and the results: each line rises in as it fades in.
  say(scene.practice, lines.note, X_NOTE, 364 + rise('practice'), AMBER);

  say(scene.shippedLine, lines.shipped, X_NOTE, 386 + rise('shippedLine'), RED);
  say(scene.ruleLine, lines.rule, X_NOTE, 404 + rise('ruleLine'), GREEN);
  say(scene.practiceLine, lines.practice, X_NOTE, 422 + rise('practiceLine'), AMBER);

  // The key.
  bar(29, 442, 16, 10, TRACK);
  label_(ctx, 'a record', 52, 451);
  bar(140, 442, 16, 10, RED);
  label_(ctx, 'a total as shipped', 163, 451);
  bar(320, 442, 16, 10, GREEN);
  label_(ctx, 'a total with the records in order', 343, 451);
  bar(600, 441, 2, 12, GREEN);
  label_(ctx, 'the rule stops here', 610, 451);
  bar(778, 444, 18, 6, AMBER);
  label_(ctx, 'practice', 803, 451);

  // The rings, last, over everything: each closes in on its part, and fades once it has made its point.
  for (const ring of m.rings) {
    const edge = boxOf(ctx, ring);
    const out = CLOSE_IN * (1 - ease(ring.close));
    ctx.globalAlpha = 1 - ring.gone;
    ctx.strokeStyle = ring.color;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.rect(edge[0] - out, edge[1] - out, edge[2] + 2 * out, edge[3] + 2 * out);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.lineWidth = 1;
}
