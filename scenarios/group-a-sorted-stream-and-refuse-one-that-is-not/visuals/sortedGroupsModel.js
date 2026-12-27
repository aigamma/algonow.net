// The lesson's animation, without a DOM: the same groups_as_shipped,
// groups, told, and used as solution.py (and both versions of read of the
// practice variation), run on the same records (python/fixtures/stream.json),
// recorded as a trace, laid out on a reading-pace timeline, and turned into
// a drawable scene for any moment. Tests compare the trace with
// python/fixtures/expected-trace.json, which the Python suite derives from
// the real functions, so the picture cannot drift.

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

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ramp = (t, from, duration) => clamp01((t - from) / duration);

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
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace,
    // The records in the order they were read, one after another.
    stream: Math.ceil(state('start', 0.4, 2.4) * records),
    // The totals as shipped, run by run.
    written: Math.ceil(state('shipped', 0.4, 2.4) * seen),
    // The table that keeps the last total of a customer.
    table: state('table', 0.5, 0.5),
    shippedLine: state('table', 2.4, 0.5),
    // Where the rule stops.
    stop: state('rule', 0.5, 0.5),
    // The records in order, one after another, and then their totals.
    ordered: Math.ceil(state('order', 0.4, 2.4) * records),
    totals: Math.ceil(state('result', 0.4, 1.6) * ordered),
    ruleLine: state('result', 2.4, 0.5),
    practice: state('practice', 0.4, 0.5),
    practiceLine: state('practice', 2.6, 0.5),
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
  const say = (alpha, text, x, y, color) => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    label_(ctx, text, x, y, color);
    ctx.globalAlpha = 1;
  };
  const bar = (x, y, wide, high, color) => { ctx.fillStyle = color; ctx.fillRect(x, y, wide, high); };
  const { trace } = scene;
  const { stream, shipped, rule, practice } = trace;
  const stop = groups(stream);
  const more = stream.length > ROW.most ? ` (the first ${ROW.most} of ${stream.length})` : '';
  label_(ctx, `${several(stream.length, 'record', 'records')}: ${several(shipped.billed, 'token', 'tokens')} billed as shipped, and ${rule.billed} with the records in order, of ${trace.used} used`, X_NOTE, 30, INK, 13);
  label_(ctx, `a box for each record, a customer and the tokens of one request, and under them a box for each total${more}`, X_NOTE, 50, DIM);

  // A row of records, and under it the totals of its runs: each as wide as the records that it adds up.
  const records = (row, upTo, y) => row.slice(0, upTo).forEach(([customer, tokens], place) => {
    bar(xOfRecord(place), y - ROW.up, ROW.wide, ROW.high, TRACK);
    label_(ctx, boxText(customer, tokens), xOfRecord(place) + ROW.wide / 2, y, INK, 10.5, 'center');
  });
  // A run that goes on beyond the boxes of the row is drawn as wide as its boxes, with the total of all its records.
  const totals = (row, upTo, y, color) => runsOf(row).slice(0, upTo).forEach((run) => {
    const wide = (Math.min(run.count, ROW.most - run.from) - 1) * ROW.pitch + ROW.wide;
    bar(xOfRecord(run.from), y - ROW.up, wide, ROW.high, color);
    label_(ctx, boxText(run.customer, run.total), xOfRecord(run.from) + wide / 2, y, BG, 10.5, 'center');
  });

  // The records as they were read, and the totals as shipped.
  if (scene.stream > 0) label_(ctx, 'the records in the order they were read', ROW.left, Y.head, DIM);
  records(stream, scene.stream, Y.stream);
  totals(stream, scene.written, Y.shipped, RED);
  // The table: the last total of a customer, red where it is not what the customer used.
  if (scene.table > 0) {
    label_(ctx, 'the table keeps the last total:', ROW.left, Y.table, DIM);
    const room = shipped.table.length > TABLE.most ? TABLE.most - 1 : TABLE.most, right = new Map(rule.totals);
    shipped.table.slice(0, room).forEach((pair, place) => label_(ctx, boxText(pair[0], pair[1]), TABLE.left + place * TABLE.pitch, Y.table, pair[1] === right.get(pair[0]) ? INK : RED));
    if (shipped.table.length > TABLE.most) label_(ctx, `and ${shipped.table.length - room} more`, TABLE.left + room * TABLE.pitch, Y.table, DIM);
  }
  // Where the rule stops: a bar before the record, and the message.
  if (scene.stop > 0) {
    if (stop.error && stop.place <= ROW.most) bar(xOfRecord(stop.place - 1) - 5, Y.stream - ROW.up - 4, 2, ROW.high + 8, GREEN);
    label_(ctx, stop.error ? `with the rule the job stops: ${stop.error.split(':')[0]}` : 'with the rule the job runs to its end: no customer comes after a later one', ROW.left, Y.rule, GREEN);
  }
  // The records in order, and one total for every customer.
  if (scene.ordered > 0) label_(ctx, 'the records in order', ROW.left, Y.order, DIM);
  records(rule.ordered, scene.ordered, Y.ordered);
  totals(rule.ordered, scene.totals, Y.totals, GREEN);

  // The practice variation.
  say(scene.practice, 'practice: read two sorted files in their common order, so that one pass is enough', X_NOTE, 364, AMBER);

  say(scene.shippedLine, `as shipped: ${several(shipped.written.length, 'total', 'totals')} for ${several(shipped.table.length, 'customer', 'customers')}; ${billedOf(shipped.billed, trace.used)}`, X_NOTE, 386, RED);
  say(scene.ruleLine, `with the rule: ${stop.error ? 'the job stops, and with the records in order' : 'the job runs, and'} ${billedOf(rule.billed, trace.used)}`, X_NOTE, 404, GREEN);
  say(scene.practiceLine, `practice: as the file ships the job ${practice.shipped.error ? 'stops' : 'runs'}; with the files in their common order it writes ${several(practice.answer.totals.length, 'total', 'totals')}`, X_NOTE, 422, AMBER);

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
}
