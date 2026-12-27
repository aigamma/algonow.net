// The lesson's animation, without a DOM: the same connected, as_shipped,
// by_the_rule, and unread as solution.py (and both versions of the practice
// variation), run on the same eight requests (python/fixtures/requests.json),
// recorded as a trace, laid out on a reading-pace timeline, and turned into a
// drawable scene for any moment. Tests compare the trace with
// python/fixtures/expected-trace.json, which the Python suite derives from the
// real functions, so the picture cannot drift.

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// connected: is the client still there when `sent` tokens have gone out? null: it stays to the end.
export const connected = (leavesAfter, sent) => leavesAfter === null || sent < leavesAfter;

// as_shipped: every token of the answer, whoever is there to read it.
export function asShipped(length) {
  let sent = 0;
  while (sent < length) sent += 1;
  return sent;
}

// by_the_rule: look at the connection every `every` tokens, before the first one too, and stop when the client has
// gone. The tokens that were made, and the moments of the looks.
export function byTheRule(length, leavesAfter, every) {
  const looks = [];
  let sent = 0;
  while (sent < length) {
    if (sent % every === 0) {
      looks.push(sent);
      if (!connected(leavesAfter, sent)) break;
    }
    sent += 1;
  }
  return { made: sent, looks };
}

// unread: the tokens that were made after the client had left.
export const unread = (made, leavesAfter) => (leavesAfter === null ? 0 : Math.max(0, made - leavesAfter));

// The practice variation: a call with several callers. As the practice file shipped, the first caller alone is
// asked; with the answer, the call stops when no caller is left.
export const sharedFirst = (length, callers, every) => byTheRule(length, callers[0], every).made;
export function sharedAll(length, callers, every) {
  let sent = 0;
  while (sent < length) {
    if (sent % every === 0 && !callers.some((leavesAfter) => connected(leavesAfter, sent))) break;
    sent += 1;
  }
  return sent;
}

export function buildTrace(data) {
  const { every } = data;
  let shippedStart = 0, ruledStart = 0;
  const requests = data.requests.map(([name, length, leaves]) => {
    const shipped = asShipped(length), { made: ruled, looks } = byTheRule(length, leaves, every);
    const row = { name, length, leaves, shipped, ruled, shippedUnread: unread(shipped, leaves), ruledUnread: unread(ruled, leaves), looks, shippedStart, ruledStart };
    shippedStart += shipped;
    ruledStart += ruled;
    return row;
  });
  const sum = (key) => requests.reduce((total, row) => total + row[key], 0);
  return { every, requests, made: { shipped: shippedStart, ruled: ruledStart }, unread: { shipped: sum('shippedUnread'), ruled: sum('ruledUnread') },
    lastStart: { shipped: requests[requests.length - 1].shippedStart, ruled: requests[requests.length - 1].ruledStart },
    practice: { length: 200, calls: data.shared.map((callers) => ({ callers, first: sharedFirst(200, callers, every), all: sharedAll(200, callers, every) })) } };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The requests, what shipped,
// the looks of the rule on one answer, the rule on all of them, the look
// before the first token, the one slot, and the practice variation.
const DURATION = { start: 4.0, shipped: 4.6, looks: 4.4, rule: 4.2, first: 4.0, slot: 4.6, practice: 4.4 };
export const listed = (names) => (names.length === 1 ? `${names[0]}` : (names.length === 2 ? `${names[0]} and ${names[1]}` : `${names.slice(0, -1).join(', ')}, and ${names[names.length - 1]}`));
export const several = (count, single, many) => (count === 1 ? `1 ${single}` : `${count} ${many}`);
// What the picture follows: the first request whose client leaves while it reads, and the first whose client
// left while it waited.
export function followed(trace) {
  return { reading: trace.requests.find((row) => row.leaves !== null && row.leaves > 0 && row.leaves < row.length) || null, waiting: trace.requests.find((row) => row.leaves === 0) || null,
    longest: Math.max(...trace.requests.map((row) => row.length)) };
}

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { every, requests, made, lastStart, practice } = trace;
  const { reading, waiting } = followed(trace);
  const leavers = requests.filter((row) => row.leaves !== null && row.leaves < row.length).length;
  const call = practice.calls[0];
  const stretch = every === 1 ? 'at every token' : `every ${every} tokens`;
  push('start', `Orbit's server streams ${several(requests.length, 'answer', 'answers')}, one after another on one model slot. ${leavers === 0 ? 'Here no client leaves' : `A mark shows where a client leaves: ${leavers} of the ${requests.length} ${leavers === 1 ? 'does' : 'do'}${waiting ? ', and one of them left while its request waited' : ''}`}.`);
  push('shipped', `As shipped, the server makes every token of every answer. The red part of a bar was made after the client had left: ${trace.unread.shipped} of ${made.shipped} tokens.`);
  push('looks', reading
    ? `The rule looks at the connection ${stretch}. For ${reading.name}, whose client leaves after ${reading.leaves} tokens, ${reading.looks.length > 6 ? `the first ${reading.looks.length - 1} looks find it there. The` : (reading.looks.length > 1 ? `the ${reading.looks.length > 2 ? 'looks' : 'look'} at ${listed(reading.looks.slice(0, -1))} ${reading.looks.length > 2 ? 'find' : 'finds'} it there. The` : 'the')} look at ${reading.looks[reading.looks.length - 1]} finds it gone, and the answer stops.`
    : `The rule looks at the connection ${stretch}. Here every client stays while it reads, so no look stops an answer.`);
  push('rule', `With the rule, an answer for a client that stays is made in full, and the others stop at the first look after the client has left: ${made.ruled} tokens in all, ${trace.unread.ruled} of them unread.`);
  push('first', waiting
    ? `The first look comes before the first token. ${waiting.name} left while it waited, so nothing is made for it at all, where what shipped made ${several(waiting.length, 'token', 'tokens')}.`
    : 'The first look comes before the first token, so an answer that nobody waits for is never started.');
  push('slot', `The slot is the same for both. As shipped it works through ${made.shipped} tokens, and the last request starts after ${lastStart.shipped}. With the rule the last request starts after ${lastStart.ruled}.`);
  push('practice', `Practice variation: one call can have several callers. Here one leaves after ${call.callers[0]} tokens and ${call.callers[1] === null ? 'one stays' : `one after ${call.callers[1]}`}, and the answer runs to ${call.all}. A look at the first caller only would stop it at ${call.first}.`);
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
  const { reading } = followed(trace);
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace,
    // The requests, one after another: a track as long as the answer, and a mark where the client leaves.
    rows: Math.ceil(state('start', 0.3, 1.6) * trace.requests.length),
    // What shipped: every bar grows to the end of its answer; then the unread tokens, and the result.
    shippedFill: state('shipped', 0.3, 1.8),
    shippedNotes: state('shipped', 2.4, 0.5),
    shippedLine: state('shipped', 3.2, 0.5),
    // The looks of the rule on the answer that the picture follows, one after another.
    looks: Math.ceil(state('looks', 0.4, 2.4) * (reading ? reading.looks.length : 0)),
    // The rule on every answer; then the unread tokens.
    ruleFill: state('rule', 0.3, 1.6),
    ruleNotes: state('rule', 2.2, 0.5),
    // The look before the first token.
    first: state('first', 0.4, 0.6),
    // The one slot: all answers end to end, both ways; then the result of the rule.
    slot: state('slot', 0.4, 1.6),
    ruleLine: state('slot', 3.0, 0.5),
    // The practice variation.
    practice: state('practice', 0.4, 1.4),
    practiceLine: state('practice', 2.4, 0.5),
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', TRACK = '#33405c';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
// A request is a row: its name and the length of its answer, and two thin bars on one track, the upper one for
// what shipped and the lower one for the rule, 2.2 units for a token. Under the rows the one slot, with all
// answers end to end, 0.7 units for a token; then one call of the practice variation.
export const X_NOTE = 28, ROWS = { head: 66, first: 86, row: 21, left: 120, token: 2.2, shipped: 670, ruled: 770 }, SLOT = { shipped: 274, ruled: 306, token: 0.7 }, CALL = { y: 344, left: 300, token: 1.5, note: 616 };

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
  const say = (alpha, text, x, y, color, size = 10.5, align = 'left') => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    label_(ctx, text, x, y, color, size, align);
    ctx.globalAlpha = 1;
  };
  const bar = (x, y, wide, high, color) => { ctx.fillStyle = color; ctx.fillRect(x, y, wide, high); };
  const { trace } = scene;
  const { every, requests, made, lastStart, practice } = trace;
  const { reading, waiting, longest } = followed(trace);
  label_(ctx, 'a client leaves in the middle of an answer: what does the server go on making?', X_NOTE, 30, INK, 13);
  label_(ctx, 'a bar is an answer, token by token: above as shipped, below with the rule; red was made for nobody', X_NOTE, 50, DIM);

  if (scene.rows > 0) label_(ctx, 'answer', X_NOTE, ROWS.head, DIM);
  if (scene.shippedNotes > 0) label_(ctx, 'as shipped', ROWS.shipped, ROWS.head, RED);
  if (scene.ruleNotes > 0) label_(ctx, 'the rule', ROWS.ruled, ROWS.head, GREEN);
  requests.forEach((row, place) => {
    if (place >= scene.rows) return;
    const y = ROWS.first + place * ROWS.row, x = (tokens) => ROWS.left + tokens * ROWS.token;
    const leaves = row.leaves !== null && row.leaves < row.length;
    label_(ctx, `${row.name}: ${row.length}`, X_NOTE, y, row === reading && scene.looks > 0 ? INK : DIM);
    bar(ROWS.left, y - 10, row.length * ROWS.token, 12, TRACK);
    // As shipped: the bar grows to the end of the answer, and what lies after the mark is red.
    const shipped = Math.min(row.shipped, scene.shippedFill * longest);
    const read = leaves ? Math.min(shipped, row.leaves) : shipped;
    if (read > 0) bar(ROWS.left, y - 10, read * ROWS.token, 5, DIM);
    if (shipped > read) bar(x(read), y - 10, (shipped - read) * ROWS.token, 5, RED);
    // With the rule: the bar stops at the look that finds the client gone.
    const ruled = row === reading && scene.ruleFill <= 0 ? (scene.looks > 0 ? row.looks[scene.looks - 1] : 0) : Math.min(row.ruled, scene.ruleFill * longest);
    const kept = leaves ? Math.min(ruled, row.leaves) : ruled;
    if (kept > 0) bar(ROWS.left, y - 3, kept * ROWS.token, 5, GREEN);
    if (ruled > kept) bar(x(kept), y - 3, (ruled - kept) * ROWS.token, 5, RED);
    if (row === reading) row.looks.slice(0, scene.looks).forEach((look) => bar(x(look) - 1, y + 3, 2, 4, INK));
    if (leaves) bar(x(row.leaves) - 1, y - 12, 2, 16, INK);
    if (leaves && scene.shippedNotes > 0) say(scene.shippedNotes, `${row.shippedUnread} unread`, ROWS.shipped, y, RED);
    if (leaves && scene.ruleNotes > 0) say(scene.ruleNotes, row === waiting && scene.first > 0 ? 'never started' : `${row.ruledUnread} unread`, ROWS.ruled, y, GREEN);
  });

  // The one slot: every answer after the one before, as shipped and with the rule.
  if (scene.slot > 0) {
    say(scene.slot, `one slot, as shipped: ${made.shipped} tokens of work, and the last request starts after ${lastStart.shipped}`, X_NOTE, SLOT.shipped - 6, RED);
    say(scene.slot, `one slot, with the rule: ${made.ruled} tokens of work, and the last request starts after ${lastStart.ruled}`, X_NOTE, SLOT.ruled - 6, GREEN);
    requests.forEach((row) => {
      [[SLOT.shipped, row.shippedStart, row.shipped, row.shippedUnread, DIM], [SLOT.ruled, row.ruledStart, row.ruled, row.ruledUnread, GREEN]].forEach(([y, start, tokens, lost, color]) => {
        if (tokens === 0) return;
        const from = X_NOTE + start * SLOT.token * scene.slot, wide = tokens * SLOT.token * scene.slot;
        bar(from, y, Math.max(0, wide - lost * SLOT.token * scene.slot - 1), 8, color);
        if (lost > 0) bar(from + (tokens - lost) * SLOT.token * scene.slot, y, Math.max(1, lost * SLOT.token * scene.slot - 1), 8, RED);
      });
    });
  }

  // The practice variation: one answer with two callers.
  if (scene.practice > 0) {
    const call = practice.calls[0];
    say(scene.practice, 'practice: one answer, two callers', X_NOTE, CALL.y, AMBER);
    bar(CALL.left, CALL.y - 8, practice.length * CALL.token, 12, TRACK);
    bar(CALL.left, CALL.y - 8, call.first * CALL.token * scene.practice, 5, RED);
    bar(CALL.left, CALL.y - 1, call.all * CALL.token * scene.practice, 5, AMBER);
    call.callers.forEach((leaves) => { if (leaves !== null) bar(CALL.left + leaves * CALL.token - 1, CALL.y - 10, 2, 16, INK); });
    say(scene.practice >= 1 ? 1 : 0, `first caller only: ${call.first}; the last: ${call.all}`, CALL.note, CALL.y, AMBER);
  }

  say(scene.shippedLine, `as shipped: ${made.shipped} tokens made, ${trace.unread.shipped} of them after the client had left`, X_NOTE, 386, RED);
  say(scene.ruleLine, `with the rule: ${made.ruled} tokens made, ${trace.unread.ruled} of them unread, with a look ${every === 1 ? 'at every token' : `every ${every} tokens`} and one before the first`, X_NOTE, 404, GREEN);
  say(scene.practiceLine, `practice: a call with several callers stops when the last has left, at ${practice.calls.map((call) => call.all).join(', ')} tokens for the three calls of the file`, X_NOTE, 422, AMBER);

  // The key.
  bar(29, 444, 18, 6, DIM);
  label_(ctx, 'tokens that were read', 54, 451);
  bar(226, 444, 18, 6, RED);
  label_(ctx, 'tokens made for nobody', 251, 451);
  bar(430, 444, 18, 6, GREEN);
  label_(ctx, 'the rule', 455, 451);
  bar(544, 442, 2, 10, INK);
  label_(ctx, 'the client leaves', 554, 451);
  bar(700, 444, 18, 6, AMBER);
  label_(ctx, 'practice', 725, 451);
}
