// The lesson's animation, without a DOM: the same as_shipped, by_the_rule,
// check, learn, follow, and reply as solution.py (and both versions of row_of
// of the practice variation), run on the same six answers
// (python/fixtures/answers.json), recorded as a trace, laid out on a
// reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which the
// Python suite derives from the real functions, so the picture cannot drift.
import { ease, ramp } from '../../../src/viz/lessonMotion.js';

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
// A cell of the table of all replies: how long a reply is, and how it ended.
export const cellOf = (tokens, stops, limit) => `${several(tokens.length, 'token', 'tokens')}, ${stops ? 'stops' : (tokens.length < limit ? 'nothing follows' : 'cut off')}`;
// The three lines of the results: as shipped, with the rule, and the practice variation.
export function resultsOf(trace) {
  const { limit, replies, stopped, practice } = trace;
  const cut = replies.filter((row) => !row.shippedStops && row.shipped.length >= limit).length;
  return [`as shipped: ${stopped.shipped} of ${several(replies.length, 'reply', 'replies')} ${stopped.shipped === 1 ? 'stops' : 'stop'} by ${stopped.shipped === 1 ? 'itself' : 'themselves'}; ${cut} ${cut === 1 ? 'is' : 'are'} cut off at the limit of ${limit} tokens`,
    `with the rule: ${stopped.ruled} of ${several(replies.length, 'reply', 'replies')} ${stopped.ruled === 1 ? 'stops' : 'stop'} by ${stopped.ruled === 1 ? 'itself' : 'themselves'}, after the end token that every row now ends with`,
    `practice: an end token after every answer: the reply ${how(practice.answer, limit)} after ${several(practice.answer.reply.length, 'token', 'tokens')}; one for a conversation: it ${how(practice.shipped, limit)} after ${practice.shipped.reply.length}`];
}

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

// The motion: how far a part drops (or a line of text rises) into its place, and how far a ring closes in.
export const DROP = 8, CLOSE_IN = 6;
// Seconds: the drop of a token, a row, or a cell, and the closing and the fading of a ring.
const LAND = 0.35, RING_CLOSE = 0.3, RING_FADE = 0.4;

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

  // The motion, all of it on the way to the picture that the fields below describe: a row, a token, a cell, or a note
  // drops into its place as it fades in, at the moment the scene writes it; a line of the results rises in as it fades
  // in; and rings close on the parts that make the point of a step, and fade once they have made it.
  const { end, limit, rows, after, replies, practice } = trace;
  const rings = [];
  const ringOn = (spec, color, kind, from, goneAt) => {
    if (beatIndex !== indexOf(kind)) return;
    const close = ramp(local, from, RING_CLOSE), gone = ramp(local, goneAt, RING_FADE);
    if (close > 0 && gone < 1) rings.push({ ...spec, color, close, gone });
  };
  // A run of tokens of a line, from the left of the first to the right of the last, 2 px out; a part of a line of text,
  // `pad` px out, after the text before it; and a column of cells, 4 px out. Each ring is measured where it is drawn.
  const run = (x, y, list, from, to) => ({ kind: 'tokens', x, y, list, from, to });
  const part = (x, y, before, text, pad) => ({ kind: 'part', x, y, before, text, pad });
  // Each part of a list comes when the scene's count passes it: the moment it is written, and the moment it is in place.
  const comes = (from, span, length, place) => from + span * place / length;
  const sequence = (kind, from, span, length) => Array.from({ length }, (_, place) => state(kind, comes(from, span, length, place), LAND));
  // After a period: the two places where another step follows one, and what that comes to; then the end of every row,
  // with nothing after it.
  rows.forEach((row, place) => {
    const y = ROWS.first + place * ROWS.row;
    row.forEach((token, which) => { if (token === '.' && which + 1 < row.length) ringOn(run(X_NOTE, y, row, which, which + 1), RED, 'table', 2.0, 2.6); });
    if (row.length) ringOn(run(X_NOTE, y, row, row.length - 1, row.length - 1), RED, 'table', 3.0, 3.4);
  });
  if (after.shipped.length) ringOn(part(ROWS.after, ROWS.first, 'as shipped: ', times(after.shipped), 2), RED, 'table', 2.0, 2.6);
  // The reply as shipped: the token after its period, once it is in; and then all that it says after its period.
  const period = one.shipped.indexOf('.'), said = one.shipped.length;
  if (period >= 0 && period + 1 < said) {
    const next = Math.min(3.4, comes(0.3, 3.2, said, period + 1) + LAND + 0.05), rest = Math.min(4.0, comes(0.3, 3.2, said, said - 1) + LAND + 0.05);
    ringOn(run(REPLY.left, REPLY.shipped, one.shipped, period, period + 1), RED, 'shipped', next, next + 0.55);
    ringOn(run(REPLY.left, REPLY.shipped, one.shipped, period + 1, said - 1), RED, 'shipped', rest, rest + 0.35);
  }
  // The rule: how often the end token follows a period now, and the check that refuses what shipped.
  const place = after.ruled.findIndex(([token]) => token === end);
  if (place >= 0) ringOn(part(ROWS.after, ROWS.first + 18, `the rule: ${after.ruled.slice(0, place).map(([token, many]) => `${token} ${several(many, 'time', 'times')}, `).join('')}`, `${end} ${several(after.ruled[place][1], 'time', 'times')}`, 2), GREEN, 'rule', 2.55, 3.0);
  if (trace.refused) ringOn(part(ROWS.after, ROWS.first + 44, 'the check on what shipped: ', trace.refused, 2), RED, 'rule', 3.35, 3.7);
  // The reply with the rule: its end token, once it is in; and then how it ended.
  const places = one.ruled.length + (one.ruledStops ? 1 : 0), whole = [...one.ruled, ...(one.ruledStops ? [end] : [])];
  if (one.ruledStops) {
    const landed = comes(0.3, 1.8, places, one.ruled.length) + LAND + 0.03;
    ringOn(run(REPLY.left, REPLY.ruled, whole, one.ruled.length, one.ruled.length), GREEN, 'stops', landed, landed + 0.57);
  }
  ringOn(part(tokenAt(whole, places, REPLY.left), REPLY.ruled, '', ending(one.ruled, one.ruledStops, limit), 2), one.ruledStops ? GREEN : RED, 'stops', 3.15, 3.5);
  // All replies: what is cut off as shipped, if a reply is; and then the replies that stop by themselves with the rule.
  const [asShipped] = resultsOf(trace), told = asShipped.indexOf('; ') + 2;
  if (replies.some((row) => !row.shippedStops && row.shipped.length >= limit)) ringOn(part(X_NOTE, 386, asShipped.slice(0, told), asShipped.slice(told), 2), RED, 'all', 1.65, 2.05);
  const stopping = comes(1.7, 0.9, count, count - 1) + LAND + 0.03;
  replies.reduce((runs, row, at) => {
    if (!row.ruledStops) return runs;
    const last = runs[runs.length - 1];
    if (last && last.to === at - 1) last.to = at; else runs.push({ from: at, to: at });
    return runs;
  }, []).forEach((stretch) => ringOn({ kind: 'column', x: TABLE.ruled, top: TABLE.first + stretch.from * TABLE.row, bottom: TABLE.first + stretch.to * TABLE.row,
    texts: replies.slice(stretch.from, stretch.to + 1).map((row) => cellOf(row.ruled, row.ruledStops, limit)) }, GREEN, 'all', stopping, stopping + 0.4));
  // The practice: what the model writes after its own answer; and then where the answer with an end token for every
  // answer stops.
  const talked = practice.shipped.reply, own = talked.indexOf('.');
  if (own >= 0 && own + 1 < talked.length) {
    const from = comes(0.4, 2.0, talked.length, talked.length - 1) + LAND + 0.03;
    ringOn(run(CALL.left, CALL.y, talked, own + 1, talked.length - 1), RED, 'practice', from, from + 0.45);
  }
  ringOn(part(X_NOTE, 422, 'practice: an end token after every answer: ', `the reply ${how(practice.answer, limit)} after ${several(practice.answer.reply.length, 'token', 'tokens')}`, 2), AMBER, 'practice', 3.35, 3.7);
  const motion = { rings,
    rows: sequence('start', 0.3, 1.8, rows.length),
    // The marks under the periods grow from their left, all together.
    marks: state('table', 0.3, 0.5),
    ends: sequence('rule', 0.3, 1.4, rows.length),
    shippedReply: sequence('shipped', 0.3, 3.2, said),
    ruledReply: sequence('stops', 0.3, 1.8, places),
    shippedRows: sequence('all', 0.3, 0.9, count),
    ruledRows: sequence('all', 1.7, 0.9, count),
    practiceReply: sequence('practice', 0.4, 2.0, talked.length),
    texts: { shippedAfter: state('table', 1.4, 0.5), cutOff: state('shipped', 3.9, 0.5), ruledAfter: state('rule', 2.0, 0.5), checkLine: state('rule', 2.8, 0.5), stopsNote: state('stops', 2.6, 0.5),
      shippedLine: state('all', 1.3, 0.3), ruleLine: state('all', 3.0, 0.5), practiceLine: state('practice', 2.8, 0.5) } };
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace, motion,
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

// Where a token of a line begins: the step of a character after every character before it, a space included.
export function tokenAt(list, place, x) {
  let at = x;
  for (const token of list.slice(0, place)) at += (token.length + 1) * STEP;
  return at;
}
// The width of a text: measured by the canvas where it can measure, and counted in signs where it cannot.
export const CHAR = 6.3;
export const widthOf = (ctx, text) => ctx.measureText(text)?.width ?? [...text].length * CHAR;

// What a picture at rest is drawn with: no motion, every part in its place.
const REST = { rings: [], rows: [], ends: [], shippedReply: [], ruledReply: [], shippedRows: [], ruledRows: [], practiceReply: [], texts: {} };
const got = (list, key) => (list === undefined || list[key] === undefined ? 1 : list[key]);
const away = (progress) => DROP * (1 - ease(progress));
// The box of a ring: a run of tokens, 2 px out; a column of cells, 4 px out; or a part of a line of text, from the
// left of its first sign to the right of its last, `pad` px out.
function boxOf(ctx, ring) {
  ctx.font = `10.5px ${MONO}`;
  if (ring.kind === 'tokens') {
    const left = tokenAt(ring.list, ring.from, ring.x), right = tokenAt(ring.list, ring.to, ring.x) + widthOf(ctx, ring.list[ring.to]);
    return [left - 2, ring.y - 11, right - left + 4, 15];
  }
  if (ring.kind === 'column') return [ring.x - 4, ring.top - 11, Math.max(...ring.texts.map((text) => widthOf(ctx, text))) + 8, ring.bottom - ring.top + 15];
  const left = ring.x + widthOf(ctx, ring.before);
  return [left - ring.pad, ring.y - 11, widthOf(ctx, ring.text) + 2 * ring.pad, 15];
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
  // A text that drops into its place as it fades in: at 1 it is in its place, in full.
  const put = (progress, text, x, y, color) => {
    if (progress <= 0) return;
    ctx.globalAlpha = progress;
    label_(ctx, text, x, y - away(progress), color);
    ctx.globalAlpha = 1;
  };
  // How far a note or a line of the results still has to go.
  const off = (key) => away(got(m.texts, key));
  const say = (alpha, text, x, y, color, size = 10.5, align = 'left') => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    label_(ctx, text, x, y, color, size, align);
    ctx.globalAlpha = 1;
  };
  const bar = (x, y, wide, high, color) => { ctx.fillStyle = color; ctx.fillRect(x, y, wide, high); };
  // A line of tokens, each with its own color, each dropping into its place as it fades in; where the next token
  // would begin.
  const line = (list, x, y, colorOf, markOf = () => null, comeOf = () => 1, grown = 1) => {
    let at = x;
    list.forEach((token, place) => {
      put(comeOf(place), token, at, y, colorOf(place));
      const mark = markOf(place);
      if (mark) bar(at, y + 3, Math.max(4, token.length * STEP - 1) * (grown === 1 ? 1 : ease(grown)), 2, mark);
      at += (token.length + 1) * STEP;
    });
    return at;
  };
  const { trace } = scene;
  const { end, limit, rows, after, replies, practice } = trace;
  const one = followed(trace);
  label_(ctx, 'a model that never saw an answer end: where does its reply stop?', X_NOTE, 30, INK, 13);
  label_(ctx, 'the training rows, what follows a period in them, and a reply, token by token', X_NOTE, 50, DIM);

  // The training rows. A bar marks a period; the end token of the rule stands after the last token of a row.
  if (scene.rows > 0) put(got(m.rows, 0), 'training rows', X_NOTE, ROWS.head, DIM);
  rows.slice(0, scene.rows).forEach((row, place) => {
    const y = ROWS.first + place * ROWS.row, come = got(m.rows, place);
    const next = line(row, X_NOTE, y, () => DIM, (which) => (scene.periods > 0 && row[which] === '.' ? INK : null), () => come, got(m, 'marks'));
    if (place < scene.ends) put(got(m.ends, place), end, next, y, GREEN);
  });
  if (scene.shippedAfter > 0 || scene.ruledAfter > 0) put(got(m.texts, 'shippedAfter'), 'after a period comes', ROWS.after, ROWS.head, DIM);
  say(scene.shippedAfter, `as shipped: ${times(after.shipped)}`, ROWS.after, ROWS.first - off('shippedAfter'), RED);
  say(scene.ruledAfter, `the rule: ${times(after.ruled)}`, ROWS.after, ROWS.first + 18 - off('ruledAfter'), GREEN);
  say(scene.checkLine, trace.refused ? `the check on what shipped: ${trace.refused}` : 'the check lets what shipped pass', ROWS.after, ROWS.first + 44 - off('checkLine'), trace.refused ? RED : DIM);

  // One reply, as shipped and with the rule.
  if (scene.shippedReply > 0) {
    put(got(m.shippedReply, 0), `a reply that begins with ${one.first}`, X_NOTE, REPLY.head, DIM);
    put(got(m.shippedReply, 0), 'as shipped', X_NOTE, REPLY.shipped, RED);
    const next = line(one.shipped.slice(0, scene.shippedReply), REPLY.left, REPLY.shipped, () => INK, () => null, (place) => got(m.shippedReply, place));
    say(scene.cutOff, ending(one.shipped, one.shippedStops, limit), next, REPLY.shipped - off('cutOff'), RED);
  }
  if (scene.ruledReply > 0) {
    put(got(m.ruledReply, 0), 'the rule', X_NOTE, REPLY.ruled, GREEN);
    const next = line(one.ruled.slice(0, scene.ruledReply), REPLY.left, REPLY.ruled, () => INK, () => null, (place) => got(m.ruledReply, place));
    // The scene counts one place more than the reply has tokens only when the reply ended on the end token.
    const after_ = scene.ruledReply > one.ruled.length ? line([end], next, REPLY.ruled, () => GREEN, () => null, () => got(m.ruledReply, one.ruled.length)) : next;
    say(scene.stopsNote, ending(one.ruled, one.ruledStops, limit), after_, REPLY.ruled - off('stopsNote'), one.ruledStops ? GREEN : RED);
  }

  // All replies: one for every first word of the rows.
  if (scene.shippedRows > 0) {
    put(got(m.shippedRows, 0), 'a reply that begins with', X_NOTE, TABLE.head, DIM);
    put(got(m.shippedRows, 0), 'as shipped', TABLE.shipped, TABLE.head, RED);
  }
  if (scene.ruledRows > 0) put(got(m.ruledRows, 0), 'with the rule', TABLE.ruled, TABLE.head, GREEN);
  replies.forEach((row, place) => {
    const y = TABLE.first + place * TABLE.row;
    if (place < scene.shippedRows) {
      put(got(m.shippedRows, place), row.first, X_NOTE, y, row === one ? INK : DIM);
      put(got(m.shippedRows, place), cellOf(row.shipped, row.shippedStops, limit), TABLE.shipped, y, row.shippedStops ? DIM : RED);
    }
    if (place < scene.ruledRows) put(got(m.ruledRows, place), cellOf(row.ruled, row.ruledStops, limit), TABLE.ruled, y, row.ruledStops ? GREEN : RED);
  });

  // The practice variation: the reply of a model that saw one end token for a whole conversation. What it writes
  // after its own answer is red.
  if (scene.practiceReply > 0) {
    put(got(m.practiceReply, 0), 'practice, one end token:', X_NOTE, CALL.y, AMBER);
    const shown = practice.shipped.reply.slice(0, scene.practiceReply), own = practice.shipped.reply.indexOf('.');
    line(shown, CALL.left, CALL.y, (place) => (own >= 0 && place > own ? RED : AMBER), () => null, (place) => got(m.practiceReply, place));
  }

  const [asShipped, withRule, practiced] = resultsOf(trace);
  say(scene.shippedLine, asShipped, X_NOTE, 386 + off('shippedLine'), RED);
  say(scene.ruleLine, withRule, X_NOTE, 404 + off('ruleLine'), GREEN);
  say(scene.practiceLine, practiced, X_NOTE, 422 + off('practiceLine'), AMBER);

  // The key.
  bar(29, 449, 18, 2, INK);
  label_(ctx, 'a period', 54, 451);
  bar(140, 444, 18, 6, RED);
  label_(ctx, 'as shipped: no end', 165, 451);
  bar(330, 444, 18, 6, GREEN);
  label_(ctx, 'the rule: the end token', 355, 451);
  bar(560, 444, 18, 6, AMBER);
  label_(ctx, 'practice: a conversation', 585, 451);

  // The rings, last, over everything: each closes in on its part, and fades once it has made its point.
  for (const ring of m.rings) {
    const box = boxOf(ctx, ring);
    const out = CLOSE_IN * (1 - ease(ring.close));
    ctx.globalAlpha = 1 - ring.gone;
    ctx.strokeStyle = ring.color;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.rect(box[0] - out, box[1] - out, box[2] + 2 * out, box[3] + 2 * out);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}
