// The lesson's animation, without a DOM: the same as_shipped, by_the_rule,
// check, learn, follow, and reply as solution.py (and both versions of row_of
// of the practice variation), run on the same six answers
// (python/fixtures/answers.json), recorded as a trace, laid out on a
// reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which the
// Python suite derives from the real functions, so the picture cannot drift.

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

const tokensOf = (text) => text.split(' ').filter(Boolean);

// as_shipped: every answer as its tokens, and nothing after them. by_the_rule: and then the end token.
export const asShipped = (answers) => answers.map(tokensOf);
export const byTheRule = (answers, end) => answers.map((answer) => [...tokensOf(answer), end]);

// check: what is wrong with a training set, or null: a row that does not end with the end token, or has it before
// its end.
export function refusal(rows, end) {
  for (const [place, row] of rows.entries()) {
    if (!row.length || row[row.length - 1] !== end) return `row ${place} does not end with ${end}`;
    if (row.slice(0, -1).includes(end)) return `row ${place} has ${end} before its end`;
  }
  return null;
}

// learn: for every token, how often each token comes after it.
export function learn(rows, start) {
  const table = new Map();
  for (const row of rows) {
    [start, ...row].slice(0, -1).forEach((before, place) => {
      if (!table.has(before)) table.set(before, new Map());
      table.get(before).set(row[place], (table.get(before).get(row[place]) || 0) + 1);
    });
  }
  return table;
}

// follow: the token that comes most often after another; of two that come equally often, the one seen first.
export function follow(table, token) {
  let best = null, most = 0;
  for (const [after, count] of table.get(token) || []) if (count > most) { best = after; most = count; }
  return best;
}

// reply: one token after another, until the model says the end token or the limit cuts it off. The tokens, and
// whether the model stopped by itself.
export function reply(table, first, limit, end) {
  const tokens = [first];
  while (tokens.length < limit) {
    const after = follow(table, tokens[tokens.length - 1]);
    if (after === null || after === end) return [tokens, after === end];
    tokens.push(after);
  }
  return [tokens, false];
}

// The practice variation: a conversation as one row. As the practice file shipped, the end token comes after the
// last turn only; with the answer, after every turn of the assistant.
export const rowShipped = (talk, end) => [...talk.flatMap(([role, text]) => [`${role}:`, ...tokensOf(text)]), end];
export const rowAnswer = (talk, end) => talk.flatMap(([role, text]) => [`${role}:`, ...tokensOf(text), ...(role === 'assistant' ? [end] : [])]);

export function buildTrace(data) {
  const { end, start, limit } = data;
  const shipped = asShipped(data.answers), ruled = byTheRule(data.answers, end);
  const after = (rows) => [...(learn(rows, start).get('.') || [])];
  const firsts = [...new Set(shipped.map((row) => row[0]))];
  const replies = firsts.map((first) => {
    const [one, oneStops] = reply(learn(shipped, start), first, limit, end), [other, otherStops] = reply(learn(ruled, start), first, limit, end);
    return { first, shipped: one, shippedStops: oneStops, ruled: other, ruledStops: otherStops };
  });
  const talk = (rowOf) => {
    const rows = data.talks.map((one) => rowOf(one, end));
    const [tokens, stops] = reply(learn(rows, start), 'assistant:', limit, end);
    return { reply: tokens, stops, after: after(rows), ends: rows.reduce((sum, row) => sum + row.filter((token) => token === end).length, 0) };
  };
  return { end, limit, rows: shipped, after: { shipped: after(shipped), ruled: after(ruled) }, refused: refusal(shipped, end), replies,
    stopped: { shipped: replies.filter((row) => row.shippedStops).length, ruled: replies.filter((row) => row.ruledStops).length }, practice: { shipped: talk(rowShipped), answer: talk(rowAnswer) } };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The rows, what follows a
// period in them, a reply as shipped, the end tokens of the rule, the same
// reply with the rule, all replies, and the practice variation.
const DURATION = { start: 4.0, table: 4.2, shipped: 4.8, rule: 4.2, stops: 4.2, all: 4.2, practice: 4.4 };
export const several = (count, single, many) => (count === 1 ? `1 ${single}` : `${count} ${many}`);
// How a reply ended: by the end token, at the limit, or because the table has nothing after its last token.
export const ending = (tokens, stops, limit) => (stops ? 'stops by itself' : (tokens.length < limit ? 'nothing follows' : `cut off at ${several(limit, 'token', 'tokens')}`));
// The same in one word, for a sentence: a reply stops, is cut off at the limit, or just ends.
export const how = (part, limit) => (part.stops ? 'stops' : (part.reply.length < limit ? 'ends' : 'is cut off'));
export const times = (pairs) => (pairs.length ? pairs.map(([token, count]) => `${token} ${several(count, 'time', 'times')}`).join(', ') : 'nothing');
// The reply that the picture follows: the one that begins with the first word of the first row.
export const followed = (trace) => trace.replies[0];

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { end, limit, rows, after, stopped, practice } = trace;
  const one = followed(trace);
  const period = one.shipped.indexOf('.');
  push('start', `Orbit's training rows: ${several(rows.length, 'answer', 'answers')} of the support team, each as its tokens and nothing after them.`);
  push('table', `The model learns which token follows which. After a period, the rows as shipped have ${after.shipped.length ? `${times(after.shipped)}, and nothing else` : 'nothing at all'}: no row says that an answer is over.`);
  push('shipped', one.shippedStops
    ? `A reply that begins with ${one.first} stops after ${several(one.shipped.length, 'token', 'tokens')} as shipped.`
    : (one.shipped.length < limit
      ? `A reply that begins with ${one.first} ends after ${several(one.shipped.length, 'token', 'tokens')}, because the table has nothing after its last token. That is not a model that stops: it is one that knows nothing more.`
      : `So a reply that begins with ${one.first} does not stop. ${period >= 0 && period + 1 < one.shipped.length ? `After its period the model goes on with ${one.shipped[period + 1]}, and on` : 'It goes on'}, until the limit of ${limit} tokens cuts it off.`));
  push('rule', `The rule writes the end token after every answer. Now a period is followed by ${times(after.ruled)}. ${trace.refused ? `And a check refuses the rows that shipped: ${trace.refused}` : 'The check lets the rows that shipped pass'}.`);
  push('stops', one.ruledStops
    ? `The same reply with the rule: ${one.ruled.join(' ')} and then the end token. The model stops by itself after ${several(one.ruled.length, 'token', 'tokens')}.`
    : `The same reply with the rule is still ${one.ruled.length < limit ? 'without an end' : `cut off at the limit of ${limit} tokens`}.`);
  push('all', `Of ${several(trace.replies.length, 'reply', 'replies')}, one for every first word of the rows, ${stopped.shipped} ${stopped.shipped === 1 ? 'stops' : 'stop'} by ${stopped.shipped === 1 ? 'itself' : 'themselves'} as shipped, and ${stopped.ruled} with the rule.`);
  push('practice', `Practice variation: a conversation is one row. With one end token after its last turn, the model answers and then ${practice.shipped.stops ? 'stops, since no row here has a second answer' : (practice.shipped.reply.includes('user:') ? 'writes the next question of the user itself' : 'goes on')}. With an end token after every answer, the reply ${how(practice.answer, limit)} after ${several(practice.answer.reply.length, 'token', 'tokens')}.`);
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
  const one = followed(trace), count = trace.replies.length;
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace,
    // The training rows, one after another.
    rows: Math.ceil(state('start', 0.3, 1.8) * trace.rows.length),
    // A mark under every period, and what follows a period as shipped.
    periods: state('table', 0.3, 0.5),
    shippedAfter: state('table', 1.4, 0.5),
    // The reply as shipped, token by token, and then the limit.
    shippedReply: Math.ceil(state('shipped', 0.3, 3.2) * one.shipped.length),
    cutOff: state('shipped', 3.9, 0.5),
    // The end tokens of the rule, row by row; what follows a period now; and the check.
    ends: Math.ceil(state('rule', 0.3, 1.4) * trace.rows.length),
    ruledAfter: state('rule', 2.0, 0.5),
    checkLine: state('rule', 2.8, 0.5),
    // The reply with the rule, token by token, the end token last; and then the note that it stopped.
    ruledReply: Math.ceil(state('stops', 0.3, 1.8) * (one.ruled.length + (one.ruledStops ? 1 : 0))),
    stopsNote: state('stops', 2.6, 0.5),
    // All replies, as shipped and with the rule.
    shippedRows: Math.ceil(state('all', 0.3, 0.9) * count),
    shippedLine: state('all', 1.3, 0.3),
    ruledRows: Math.ceil(state('all', 1.7, 0.9) * count),
    ruleLine: state('all', 3.0, 0.5),
    // The practice variation: the reply of a model that saw one end token for a conversation.
    practiceReply: Math.ceil(state('practice', 0.4, 2.0) * trace.practice.shipped.reply.length),
    practiceLine: state('practice', 2.8, 0.5),
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
// A line of tokens is set token by token, at a fixed step for a character. The training rows stand on the left,
// and to their right what follows a period in them. Under them one reply both ways, then a table of all
// replies, and one line for the practice variation.
export const X_NOTE = 28, STEP = 6.6, ROWS = { head: 72, first: 90, row: 17, after: 470 }, REPLY = { head: 204, shipped: 222, ruled: 242, left: 124 }, TABLE = { head: 270, first: 286, row: 14, shipped: 240, ruled: 430 }, CALL = { y: 364, left: 190 };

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
  // A line of tokens, each with its own color; where the next token would begin.
  const line = (list, x, y, colorOf, markOf = () => null) => {
    let at = x;
    list.forEach((token, place) => {
      label_(ctx, token, at, y, colorOf(place));
      const mark = markOf(place);
      if (mark) bar(at, y + 3, Math.max(4, token.length * STEP - 1), 2, mark);
      at += (token.length + 1) * STEP;
    });
    return at;
  };
  const { trace } = scene;
  const { end, limit, rows, after, replies, stopped, practice } = trace;
  const one = followed(trace);
  label_(ctx, 'a model that never saw an answer end: where does its reply stop?', X_NOTE, 30, INK, 13);
  label_(ctx, 'the training rows, what follows a period in them, and a reply, token by token', X_NOTE, 50, DIM);

  // The training rows. A bar marks a period; the end token of the rule stands after the last token of a row.
  if (scene.rows > 0) label_(ctx, 'training rows', X_NOTE, ROWS.head, DIM);
  rows.slice(0, scene.rows).forEach((row, place) => {
    const y = ROWS.first + place * ROWS.row;
    const next = line(row, X_NOTE, y, () => DIM, (which) => (scene.periods > 0 && row[which] === '.' ? INK : null));
    if (place < scene.ends) label_(ctx, end, next, y, GREEN);
  });
  if (scene.shippedAfter > 0 || scene.ruledAfter > 0) label_(ctx, 'after a period comes', ROWS.after, ROWS.head, DIM);
  say(scene.shippedAfter, `as shipped: ${times(after.shipped)}`, ROWS.after, ROWS.first, RED);
  say(scene.ruledAfter, `the rule: ${times(after.ruled)}`, ROWS.after, ROWS.first + 18, GREEN);
  say(scene.checkLine, trace.refused ? `the check on what shipped: ${trace.refused}` : 'the check lets what shipped pass', ROWS.after, ROWS.first + 44, trace.refused ? RED : DIM);

  // One reply, as shipped and with the rule.
  if (scene.shippedReply > 0) {
    label_(ctx, `a reply that begins with ${one.first}`, X_NOTE, REPLY.head, DIM);
    label_(ctx, 'as shipped', X_NOTE, REPLY.shipped, RED);
    const next = line(one.shipped.slice(0, scene.shippedReply), REPLY.left, REPLY.shipped, () => INK);
    say(scene.cutOff, ending(one.shipped, one.shippedStops, limit), next, REPLY.shipped, RED);
  }
  if (scene.ruledReply > 0) {
    label_(ctx, 'the rule', X_NOTE, REPLY.ruled, GREEN);
    const next = line(one.ruled.slice(0, scene.ruledReply), REPLY.left, REPLY.ruled, () => INK);
    // The scene counts one place more than the reply has tokens only when the reply ended on the end token.
    const after_ = scene.ruledReply > one.ruled.length ? line([end], next, REPLY.ruled, () => GREEN) : next;
    say(scene.stopsNote, ending(one.ruled, one.ruledStops, limit), after_, REPLY.ruled, one.ruledStops ? GREEN : RED);
  }

  // All replies: one for every first word of the rows.
  if (scene.shippedRows > 0) {
    label_(ctx, 'a reply that begins with', X_NOTE, TABLE.head, DIM);
    label_(ctx, 'as shipped', TABLE.shipped, TABLE.head, RED);
  }
  if (scene.ruledRows > 0) label_(ctx, 'with the rule', TABLE.ruled, TABLE.head, GREEN);
  const cell = (tokens, stops) => `${several(tokens.length, 'token', 'tokens')}, ${stops ? 'stops' : (tokens.length < limit ? 'nothing follows' : 'cut off')}`;
  replies.forEach((row, place) => {
    const y = TABLE.first + place * TABLE.row;
    if (place < scene.shippedRows) {
      label_(ctx, row.first, X_NOTE, y, row === one ? INK : DIM);
      label_(ctx, cell(row.shipped, row.shippedStops), TABLE.shipped, y, row.shippedStops ? DIM : RED);
    }
    if (place < scene.ruledRows) label_(ctx, cell(row.ruled, row.ruledStops), TABLE.ruled, y, row.ruledStops ? GREEN : RED);
  });

  // The practice variation: the reply of a model that saw one end token for a whole conversation. What it writes
  // after its own answer is red.
  if (scene.practiceReply > 0) {
    label_(ctx, 'practice, one end token:', X_NOTE, CALL.y, AMBER);
    const shown = practice.shipped.reply.slice(0, scene.practiceReply), own = practice.shipped.reply.indexOf('.');
    line(shown, CALL.left, CALL.y, (place) => (own >= 0 && place > own ? RED : AMBER));
  }

  const cut = replies.filter((row) => !row.shippedStops && row.shipped.length >= limit).length;
  say(scene.shippedLine, `as shipped: ${stopped.shipped} of ${several(replies.length, 'reply', 'replies')} ${stopped.shipped === 1 ? 'stops' : 'stop'} by ${stopped.shipped === 1 ? 'itself' : 'themselves'}; ${cut} ${cut === 1 ? 'is' : 'are'} cut off at the limit of ${limit} tokens`, X_NOTE, 386, RED);
  say(scene.ruleLine, `with the rule: ${stopped.ruled} of ${several(replies.length, 'reply', 'replies')} ${stopped.ruled === 1 ? 'stops' : 'stop'} by ${stopped.ruled === 1 ? 'itself' : 'themselves'}, after the end token that every row now ends with`, X_NOTE, 404, GREEN);
  say(scene.practiceLine, `practice: an end token after every answer: the reply ${how(practice.answer, limit)} after ${several(practice.answer.reply.length, 'token', 'tokens')}; one for a conversation: it ${how(practice.shipped, limit)} after ${practice.shipped.reply.length}`, X_NOTE, 422, AMBER);

  // The key.
  bar(29, 449, 18, 2, INK);
  label_(ctx, 'a period', 54, 451);
  bar(140, 444, 18, 6, RED);
  label_(ctx, 'as shipped: no end', 165, 451);
  bar(330, 444, 18, 6, GREEN);
  label_(ctx, 'the rule: the end token', 355, 451);
  bar(560, 444, 18, 6, AMBER);
  label_(ctx, 'practice: a conversation', 585, 451);
}
