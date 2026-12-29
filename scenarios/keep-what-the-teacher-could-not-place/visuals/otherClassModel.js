// The lesson's animation, without a DOM: the same placed, trained, scores and
// label_of as solution.py (and both versions of placed of the practice
// variation), run on the same answers and tickets
// (python/fixtures/answers.json), recorded as a trace, laid out on a
// reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which
// the Python suite derives from the real functions, so the picture cannot
// drift.

import { ease, lerp, ramp } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// An error with the name that Python gives it.
const named = (name, message) => { const error = new Error(message); error.name = name; return error; };
// The characters that Python holds to be blanks, which are not in every case those of JavaScript.
const BLANKS = '\\t-\\r\\x1c-\\x1f \\x85\\xa0\\u1680\\u2000-\\u200a\\u2028\\u2029\\u202f\\u205f\\u3000';
const GAP = new RegExp(`[${BLANKS}]`);
const ENDS = new RegExp(`^[${BLANKS}]+|[${BLANKS}]+$`, 'g');
// The words of a text, as split without an argument gives them in Python.
export const wordsOf = (text) => text.split(GAP).filter((word) => word !== '');
// placed: the label of a row, which is the answer of the teacher when it is the name of a queue, and one label for
// every other answer.
export const placed = (answer, queues, other) => (queues.includes(answer) ? answer : other);
// placed, as the answer of the practice variation has it: the name of a queue also with blanks around it, with
// capitals, and with full stops at its ends.
export function tidied(answer, queues, other) {
  const name = answer.replace(ENDS, '').toLowerCase().replace(/^\.+|\.+$/g, '');
  return queues.includes(name) ? name : other;
}
// trained: a student of word counts, which is how many rows each label has, and how often each word stands in the
// rows of each label. Both are Maps, so that a label or a word with the name of something that every object has is
// one like any other, and the labels stay in the order in which they came.
export function trained(rows) {
  const seen = new Map();
  const counts = new Map();
  for (const [text, label] of rows) {
    seen.set(label, (seen.get(label) ?? 0) + 1);
    if (!counts.has(label)) counts.set(label, new Map());
    const words = counts.get(label);
    for (const word of wordsOf(text)) words.set(word, (words.get(word) ?? 0) + 1);
  }
  return { seen, counts };
}
const sum = (numbers) => [...numbers].reduce((total, number) => total + number, 0);
// scores: for each label how likely the words of a ticket are under it, as a logarithm, with one added to every
// count so that a new word is not impossible.
export function scores(model, text) {
  const known = new Set();
  for (const words of model.counts.values()) for (const word of words.keys()) known.add(word);
  const rows = sum(model.seen.values());
  const found = new Map();
  for (const [label, words] of model.counts) {
    const total = sum(words.values());
    let score = Math.log(model.seen.get(label) / rows);
    for (const word of wordsOf(text)) score += Math.log(((words.get(word) ?? 0) + 1) / (total + known.size));
    found.set(label, score);
  }
  return found;
}
// label_of: the label under which the words of a ticket are most likely, and the first of two that are as likely.
// A student with no label has nothing to say, which is an error in Python too.
export function labelOf(model, text) {
  const found = scores(model, text);
  if (found.size === 0) throw named('ValueError', 'max() iterable argument is empty');
  let best = null;
  for (const [label, score] of found) if (best === null || score > found.get(best)) best = label;
  return best;
}
// A number kept to nine digits.
export const nine = (value) => Number(value.toPrecision(9));
// What the picture shows of one student: its rows, how many each label has, what it says for each ticket, and its scores.
const told = (rows, tickets) => {
  const model = trained(rows);
  return { rows: rows.length, seen: Object.fromEntries(model.seen), says: tickets.map((text) => labelOf(model, text)),
    scores: tickets.map((text) => Object.fromEntries([...scores(model, text)].map(([label, score]) => [label, nine(score)]))) };
};

export function buildTrace(data) {
  const { queues, other, answers, tickets, practice } = data;
  // The picture has room for eleven answers, eight tickets and five queues, and for labels of eight characters.
  if (answers.length === 0 || answers.length > ROWS.room) throw named('ValueError', `one to ${ROWS.room} answers`);
  if (tickets.length === 0 || tickets.length > ROWS.tickets) throw named('ValueError', `one to ${ROWS.tickets} tickets`);
  if (queues.length === 0 || queues.length > ROWS.queues) throw named('ValueError', `one to ${ROWS.queues} queues`);
  if ([...queues, other].some((label) => [...label].length === 0 || [...label].length > ROWS.label)) throw named('ValueError', `a label has one to ${ROWS.label} characters`);
  if (queues.includes(other) || new Set(queues).size !== queues.length) throw named('ValueError', 'every queue has a name of its own, and the label for what could not be placed is no queue');
  const kept = answers.filter(([text, answer]) => queues.includes(answer));
  // A student that was shown no row has nothing to say: the picture needs one row that names a queue.
  if (kept.length === 0) throw named('ValueError', 'one answer or more names a queue');
  const rows = answers.map(([text, answer]) => [text, placed(answer, queues, other)]);
  const one = (place) => {
    const labels = practice.answers.map(([text, answer]) => place(answer, queues, other));
    return { placed: labels, ...told(practice.answers.map(([text], index) => [text, labels[index]]), practice.tickets) };
  };
  return { queues, other, answers: answers.map(([text, answer]) => [text, answer, placed(answer, queues, other)]), tickets, shipped: told(kept, tickets), rule: told(rows, tickets),
    practice: { answers: practice.answers, shipped: one(placed), answer: one(tidied) } };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The answers of the teacher, the rows that are dropped, what the
// student that shipped says, why, the rows under a label of their own, what that student says, and the practice
// variation.
const DURATION = { answers: 4.2, dropped: 4.2, shipped: 4.4, why: 4.2, kept: 4.4, rule: 4.4, practice: 4.2 };
export const several = (count, single, many) => (count === 1 ? `1 ${single}` : `${count} ${many}`);
// Items in a row: the last after "and", and commas between those before it.
export const joined = (items) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`);
// How many rows each label has, in words: billing 4, shipping 3 and other 4.
export const seenSaid = (seen) => joined(Object.entries(seen).map(([label, count]) => `${label} ${count}`));
// The answers of the teacher that name no queue, each once, in the order in which they came.
export const unplaced = (trace) => [...new Set(trace.answers.filter(([text, answer, label]) => label === trace.other).map(([text, answer]) => answer))];
// How many answers of the practice variation name a queue untidily: those that the answer reads and what ships does not.
export const untidyOf = (practice) => practice.shipped.placed.filter((label, place) => label !== practice.answer.placed[place]).length;
// The tickets for which the student of the rule says the label for what could not be placed, as their places.
export const caught = (trace) => trace.rule.says.map((label, place) => (label === trace.other ? place : -1)).filter((place) => place >= 0);

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { answers, queues, other, tickets, shipped, rule, practice } = trace;
  const out = answers.length - shipped.rows;
  const told_ = caught(trace);
  const untidy = untidyOf(practice);
  push('answers', `A teacher answered for ${several(answers.length, 'old ticket', 'old tickets')}. It was told to name a queue: ${joined(queues)}. ${several(shipped.rows, 'answer does', 'answers do')}${out === 0 ? ', and none says anything else.' : `, and ${
    several(out, 'does not', 'do not')}: ${joined(unplaced(trace))}.`}`);
  push('dropped', `What shipped kept the rows whose answer is the name of a queue${out === 0 ? ', which is every row here' : ` and dropped the ${out === 1 ? 'other one as a bad row' : `${out} others as bad rows`}`}. The student learns from ${several(shipped.rows, 'row', 'rows')}, and it has ${
    several(Object.keys(shipped.seen).length, 'answer', 'answers')} to give.`);
  push('shipped', `${several(tickets.length, 'new ticket comes', 'new tickets come')}. The student sends ${tickets.length === 1 ? 'it' : 'each'} to a queue: it says ${joined(shipped.says)}.`);
  push('why', `A queue is all that it can say: it was never shown a ticket that belongs to none.${told_.length === 0 ? '' : ` So ${joined(told_.map((place) => `"${tickets[place]}"`))} ${told_.length === 1 ? 'goes' : 'go'} to ${joined(told_.map((place) => shipped.says[place]))}.`}`);
  push('kept', `The rule keeps every row. An answer that is no queue is still an answer: it becomes the label ${other}. ${several(rule.seen[other] ?? 0, 'row has', 'rows have')} it, and the student learns from ${several(rule.rows, 'row', 'rows')}.`);
  push('rule', `This student has ${several(Object.keys(rule.seen).length, 'answer', 'answers')}. It says ${other} for ${told_.length === 0 ? `none of the ${several(tickets.length, 'ticket', 'tickets')}` : `${told_.length} of the ${several(tickets.length, 'ticket', 'tickets')}, and ${
    told_.length === 1 ? 'that one goes' : 'those go'} to a person`}. For ${several(tickets.filter((text, place) => rule.says[place] === shipped.says[place]).length, 'ticket', 'tickets')} it says what the first student said.`);
  push('practice', `Practice variation: a teacher that does not keep to the form writes ${several(untidy, 'name', 'names')} of a queue untidily in ${several(practice.answers.length, 'answer', 'answers')}. As shipped ${several(practice.shipped.seen[other] ?? 0, 'row has', 'rows have')} the label ${
    other}; with the names read, ${practice.answer.seen[other] ?? 0}.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

export const DROP = 8, CLOSE_IN = 6;
// Seconds: a ring closes, and fades once it has closed; a part comes into its place; a label glides from what the
// teacher said to its place under the rule.
const RING_CLOSE = 0.3, RING_FADE = 0.4, COME = 0.4, GLIDE = 0.6;

// On the left a row for each answer of the teacher: the ticket, what the teacher said, what shipped did with the
// row, and the label that the rule gives it. On the right a row for each new ticket: what the student that shipped
// says, and what the student of the rule says. Under them two lines with the rows that each student learns from.
export const X_NOTE = 28;
export const ROWS = { room: 11, tickets: 8, queues: 5, label: 8, head: 86, first: 108, pitch: 15, text: 28, says: 236, shipped: 352, rule: 446, ticket: 560, one: 770, two: 840, letters: 28, answer: 15, learned: [290, 308] };
export const yOf = (row) => ROWS.first + ROWS.pitch * row;
// A text that is longer than its place is cut, with three points where it was cut and no blank before them.
export const short = (text, letters) => ([...text].length > letters ? `${[...text].slice(0, letters - 3).join('').trimEnd()}...` : text);
// The rows whose answer names no queue: shipped drops them, and the rule gives them the label for what could not be
// placed.
export const unnamedOf = (trace) => trace.answers.map(([text, answer], row) => (trace.queues.includes(answer) ? -1 : row)).filter((row) => row >= 0);
// The lines under the tables that a ring points into, each in two pieces: what comes before the part that the ring
// closes on, and that part. The result as shipped and the result of the rule; and the three counts of the practice
// variation: the names of a queue that are untidy, the rows of the label as shipped, and those with the names read.
export const READ_LEAD = 'practice: with the names read whatever their capitals, blanks and full stops, ';
export const PRACTICE_LINE = 'practice: an untidy name of a queue is still that queue, and an answer that names two queues places the ticket in none';
export function linesOf(trace) {
  const { answers, other, tickets, shipped, rule, practice } = trace;
  const out = answers.length - shipped.rows;
  return {
    shipped: [`as shipped: ${several(out, 'row', 'rows')} dropped, ${several(Object.keys(shipped.seen).length, 'answer', 'answers')} to give, and `, `${tickets.length === 1 ? 'the ticket goes' : `all ${tickets.length} tickets go`} to a queue`],
    rule: [`with the rule: no row dropped, ${several(Object.keys(rule.seen).length, 'answer', 'answers')} to give, and `, `${caught(trace).length} of ${several(tickets.length, 'ticket goes', 'tickets go')} to a person`],
    practice: [`${untidyOf(practice)} of ${several(practice.answers.length, 'answer names', 'answers name')} a queue untidily`, `${several(practice.shipped.seen[other] ?? 0, 'row has', 'rows have')} the label ${other}`,
      `${several(practice.answer.seen[other] ?? 0, 'row has', 'rows have')} it`],
  };
}

// The drawable state at `elapsed` seconds: how many rows of each column are there, how much of each fading part is
// drawn, the caption, and the motion: how far each part has come, and the rings.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf_ = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf_(kind) ? 1 : (beatIndex === indexOf_(kind) ? ramp(local, from, duration) : 0));
  // A part that is there or is not: from a moment of its beat on.
  const since = (kind, from) => beatIndex > indexOf_(kind) || (beatIndex === indexOf_(kind) && local >= from);
  const N = trace.answers.length, T = trace.tickets.length;
  const shippedLearned = state('dropped', 3.2, 0.5), shippedLine = state('why', 0.6, 0.5), ruleLearned = state('kept', 3.2, 0.5), ruleLine = state('rule', 2.6, 0.5);
  const practice = state('practice', 0.4, 0.5), practiceLine = state('practice', 2.6, 0.5);

  // In motion. Each row comes at the moment that it is counted in: an answer of the teacher drops into its place, and
  // so does what shipped did with it, while the label of the rule glides to its place from what the teacher said.
  // Each new ticket drops in, and so does what each student says for it. Each head drops in with the first row under
  // it, and the line between the two tables grows down from its top.
  const comingOf = (kind, base, span, count, duration) => Array.from({ length: count }, (unused, row) => state(kind, base + span * row / count, duration));
  const coming = { answers: comingOf('answers', 0.4, 2.4, N, COME), dropped: comingOf('dropped', 0.4, 2.4, N, COME), labels: comingOf('kept', 0.4, 2.4, N, GLIDE),
    tickets: comingOf('shipped', 0.4, 1.2, T, COME), shippedSays: comingOf('shipped', 2.0, 1.6, T, COME), ruleSays: comingOf('rule', 0.4, 1.6, T, COME) };
  const heads = { shipped: state('dropped', 0.4, COME), rule: state('kept', 0.4, COME), board: state('shipped', 0.3, COME), one: state('shipped', 2.0, COME), two: state('rule', 0.4, COME) };

  // The rings: each closes in on a part that its step points at, and is gone before the step ends.
  const rings = [];
  const ringOn = (spec, color, kind, from) => {
    if (beatIndex !== indexOf_(kind)) return;
    const close = ramp(local, from, RING_CLOSE), gone = ramp(local, from + 0.35, RING_FADE);
    if (close > 0 && gone < 1) rings.push({ ...spec, color, close, gone });
  };
  const part = (x, y, before, text) => ({ x, y, before, text, pad: 2 });
  // Several rings one after another over a window of `span` seconds.
  const spread = (from, span, k, count) => from + span * k / Math.max(1, count - 1);
  const { answers, other, tickets, shipped, rule } = trace;
  const unnamed = unnamedOf(trace), told_ = caught(trace), lines = linesOf(trace);
  // The answers of the teacher: those that name no queue, one after another.
  unnamed.forEach((row, k) => ringOn(part(ROWS.says, yOf(row), '', short(answers[row][1], ROWS.answer)), INK, 'answers', spread(3.0, 0.4, k, unnamed.length)));
  // What shipped does: each row that it drops, as its word comes, and then how many rows the student learns from.
  unnamed.forEach((row) => ringOn(part(ROWS.shipped, yOf(row), '', 'dropped'), RED, 'dropped', 0.4 + 2.4 * row / N + COME));
  ringOn(part(X_NOTE, ROWS.learned[0], 'as shipped the student learns from ', several(shipped.rows, 'row', 'rows')), RED, 'dropped', 3.4);
  // Why: the old tickets that the student was never shown, then each new ticket that belongs to none with the queue
  // that it goes to, and the result.
  unnamed.forEach((row, k) => ringOn(part(ROWS.text, yOf(row), '', short(answers[row][0], ROWS.letters)), INK, 'why', spread(1.2, 0.3, k, unnamed.length)));
  told_.forEach((place, k) => {
    const from = spread(2.2, 0.3, k, told_.length);
    ringOn(part(ROWS.ticket, yOf(place), '', short(tickets[place], ROWS.letters)), RED, 'why', from);
    ringOn(part(ROWS.one, yOf(place), '', shipped.says[place]), RED, 'why', from);
  });
  ringOn(part(X_NOTE, 386, ...lines.shipped), RED, 'why', 3.2);
  // The labels of the rule: each row that shipped dropped has the label for what could not be placed, as it comes; and
  // then how many rows the student learns from.
  unnamed.forEach((row) => ringOn(part(ROWS.rule, yOf(row), '', other), GREEN, 'kept', 0.4 + 2.4 * row / N + GLIDE));
  ringOn(part(X_NOTE, ROWS.learned[1], 'with the rule it learns from ', several(rule.rows, 'row', 'rows')), GREEN, 'kept', 3.4);
  // What the student of the rule says: each ticket that goes to a person, as its word comes, and the result.
  told_.forEach((place) => ringOn(part(ROWS.two, yOf(place), '', other), GREEN, 'rule', 0.4 + 1.6 * place / T + COME));
  ringOn(part(X_NOTE, 404, ...lines.rule), GREEN, 'rule', 3.3);
  // The practice variation: how many names of a queue are untidy, how many rows have the label as shipped and with the
  // names read, and the two halves of the result.
  const [untidy, asShipped, read] = lines.practice;
  ringOn(part(X_NOTE, 342, 'practice: ', untidy), AMBER, 'practice', 1.2);
  ringOn(part(X_NOTE, 342, `practice: ${untidy}; as shipped `, asShipped), AMBER, 'practice', 1.7);
  ringOn(part(X_NOTE, 364, READ_LEAD, read), AMBER, 'practice', 2.2);
  ringOn(part(X_NOTE, 422, 'practice: ', 'an untidy name of a queue is still that queue'), AMBER, 'practice', 3.0);
  ringOn(part(X_NOTE, 422, 'practice: an untidy name of a queue is still that queue, and ', 'an answer that names two queues places the ticket in none'), AMBER, 'practice', 3.4);

  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace,
    answers: Math.ceil(state('answers', 0.4, 2.4) * N),
    dropped: Math.ceil(state('dropped', 0.4, 2.4) * N),
    shippedLearned,
    board: since('shipped', 0.3),
    tickets: Math.ceil(state('shipped', 0.4, 1.2) * T),
    shippedSays: Math.ceil(state('shipped', 2.0, 1.6) * T),
    shippedLine,
    labels: Math.ceil(state('kept', 0.4, 2.4) * N),
    ruleLearned,
    ruleSays: Math.ceil(state('rule', 0.4, 1.6) * T),
    ruleLine,
    practice,
    practiceLine,
    finished,
    motion: { rings, ...coming, heads, texts: { shippedLearned, ruleLearned, practice, shippedLine, ruleLine, practiceLine } } };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';

// What a picture at rest is drawn with: no motion, every part in its place.
const REST = { rings: [], answers: [], dropped: [], labels: [], tickets: [], shippedSays: [], ruleSays: [], heads: {}, texts: {} };
const got = (list, key) => (list === undefined || list[key] === undefined ? 1 : list[key]);
const away = (progress) => DROP * (1 - ease(progress));
export const CHAR = 6.3;
// The width of a text of the tables and the lines: measured by the canvas in their size where it can measure, and
// counted in signs where it cannot.
export const widthOf = (ctx, text) => { ctx.font = `10.5px ${MONO}`; return ctx.measureText(text)?.width ?? [...text].length * CHAR; };
// The box of a ring: a part of a text, from the left of its first sign to the right of its last, and from its top to
// its foot; `pad` px out.
function boxOf(ctx, ring) {
  const left = ring.x + widthOf(ctx, ring.before);
  return [left - ring.pad, ring.y - 9 - ring.pad, widthOf(ctx, ring.text) + 2 * ring.pad, 11 + 2 * ring.pad];
}

function label_(ctx, text, x, y, color = DIM, size = 10.5) {
  ctx.font = `${size}px ${MONO}`;
  ctx.textAlign = 'left';
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

export function drawScene(ctx, scene) {
  const m = scene.motion || REST;
  const off = (key) => away(got(m.texts, key));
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
  const { answers, queues, other, tickets, shipped, rule, practice } = trace;
  const out = answers.length - shipped.rows;
  const told_ = caught(trace);
  label_(ctx, `${out} of ${several(answers.length, 'row', 'rows')} dropped as shipped: every ticket gets a queue; with the rule, ${told_.length} of ${tickets.length} go to a person`, X_NOTE, 30, INK, 13);
  label_(ctx, `the teacher was told to name a queue; an answer that names none is still an answer, and the rule keeps its row as ${other}`, X_NOTE, 50, DIM);

  // The answers of the teacher: the ticket, what the teacher said, what shipped did with the row, and its label. In
  // motion a head drops into its place with the first row under it; a row drops into its place, and so does what
  // shipped did with it; and the label of the rule glides along its row to its place from what the teacher said.
  const head = (progress, text, x, color) => say(progress, text, x, ROWS.head - away(progress), color);
  label_(ctx, 'old ticket', ROWS.text, ROWS.head);
  label_(ctx, 'the teacher says', ROWS.says, ROWS.head);
  if (scene.dropped > 0) head(got(m.heads, 'shipped'), 'as shipped', ROWS.shipped, RED);
  if (scene.labels > 0) head(got(m.heads, 'rule'), 'the rule', ROWS.rule, GREEN);
  answers.slice(0, scene.answers).forEach(([text, answer], row) => {
    const progress = got(m.answers, row), y = yOf(row) - away(progress);
    say(progress, short(text, ROWS.letters), ROWS.text, y, INK);
    say(progress, short(answer, ROWS.answer), ROWS.says, y, queues.includes(answer) ? DIM : INK);
  });
  answers.slice(0, scene.dropped).forEach(([text, answer], row) => {
    const progress = got(m.dropped, row);
    say(progress, queues.includes(answer) ? 'kept' : 'dropped', ROWS.shipped, yOf(row) - away(progress), queues.includes(answer) ? DIM : RED);
  });
  answers.slice(0, scene.labels).forEach(([text, answer, label], row) => {
    const progress = got(m.labels, row);
    say(progress, label, lerp(ROWS.says, ROWS.rule, ease(progress)), yOf(row), label === other ? GREEN : DIM);
  });

  // The new tickets, and what each student says for them. In motion the line between the tables grows down from its
  // top as its head drops in, and each ticket, and what each student says for it, drops into its place.
  if (scene.board) {
    const progress = got(m.heads, 'board');
    if (progress > 0) bar(ROWS.ticket - 16, ROWS.head - 10, 1, (yOf(tickets.length - 1) - ROWS.head + 14) * ease(progress), DIM);
    head(progress, 'new ticket', ROWS.ticket, DIM);
  }
  if (scene.shippedSays > 0) head(got(m.heads, 'one'), 'shipped', ROWS.one, RED);
  if (scene.ruleSays > 0) head(got(m.heads, 'two'), 'the rule', ROWS.two, GREEN);
  tickets.slice(0, scene.tickets).forEach((text, row) => {
    const progress = got(m.tickets, row);
    say(progress, short(text, ROWS.letters), ROWS.ticket, yOf(row) - away(progress), INK);
  });
  shipped.says.slice(0, scene.shippedSays).forEach((label, row) => {
    const progress = got(m.shippedSays, row);
    say(progress, label, ROWS.one, yOf(row) - away(progress), RED);
  });
  rule.says.slice(0, scene.ruleSays).forEach((label, row) => {
    const progress = got(m.ruleSays, row);
    say(progress, label, ROWS.two, yOf(row) - away(progress), label === other ? GREEN : DIM);
  });

  // The rows that each student learns from, the practice variation, and the three results. In motion each rises into
  // its place as it fades in.
  const lines = linesOf(trace), [untidy, asShipped, read] = lines.practice;
  say(scene.shippedLearned, `as shipped the student learns from ${several(shipped.rows, 'row', 'rows')}: ${seenSaid(shipped.seen)}`, X_NOTE, ROWS.learned[0] + off('shippedLearned'), RED);
  say(scene.ruleLearned, `with the rule it learns from ${several(rule.rows, 'row', 'rows')}: ${seenSaid(rule.seen)}`, X_NOTE, ROWS.learned[1] + off('ruleLearned'), GREEN);
  say(scene.practice, `practice: ${untidy}; as shipped ${asShipped}`, X_NOTE, 342 + off('practice'), AMBER);
  say(scene.practice, `${READ_LEAD}${read}`, X_NOTE, 364 + off('practice'), AMBER);
  say(scene.shippedLine, lines.shipped.join(''), X_NOTE, 386 + off('shippedLine'), RED);
  say(scene.ruleLine, lines.rule.join(''), X_NOTE, 404 + off('ruleLine'), GREEN);
  say(scene.practiceLine, PRACTICE_LINE, X_NOTE, 422 + off('practiceLine'), AMBER);

  // The key.
  bar(30, 446, 18, 2, RED);
  label_(ctx, 'as shipped', 55, 451);
  bar(330, 446, 18, 2, GREEN);
  label_(ctx, 'the rule, and what goes to a person', 355, 451);
  bar(778, 446, 18, 2, AMBER);
  label_(ctx, 'practice', 803, 451);

  // The rings, over everything: each closes in on its part from a little way out, and fades once it has closed.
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
