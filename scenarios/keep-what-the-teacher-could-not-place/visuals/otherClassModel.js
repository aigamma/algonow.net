// The lesson's animation, without a DOM: the same placed, trained, scores and
// label_of as solution.py (and both versions of placed of the practice
// variation), run on the same answers and tickets
// (python/fixtures/answers.json), recorded as a trace, laid out on a
// reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which
// the Python suite derives from the real functions, so the picture cannot
// drift.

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

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ramp = (t, from, duration) => clamp01((t - from) / duration);

// On the left a row for each answer of the teacher: the ticket, what the teacher said, what shipped did with the
// row, and the label that the rule gives it. On the right a row for each new ticket: what the student that shipped
// says, and what the student of the rule says. Under them two lines with the rows that each student learns from.
export const X_NOTE = 28;
export const ROWS = { room: 11, tickets: 8, queues: 5, label: 8, head: 86, first: 108, pitch: 15, text: 28, says: 236, shipped: 352, rule: 446, ticket: 560, one: 770, two: 840, letters: 28, answer: 15, learned: [290, 308] };
export const yOf = (row) => ROWS.first + ROWS.pitch * row;
// A text that is longer than its place is cut, with three points where it was cut and no blank before them.
export const short = (text, letters) => ([...text].length > letters ? `${[...text].slice(0, letters - 3).join('').trimEnd()}...` : text);

// The drawable state at `elapsed` seconds: how many rows of each column are there, how much of each fading part is
// drawn, and the caption.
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
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace,
    answers: Math.ceil(state('answers', 0.4, 2.4) * trace.answers.length),
    dropped: Math.ceil(state('dropped', 0.4, 2.4) * trace.answers.length),
    shippedLearned: state('dropped', 3.2, 0.5),
    board: since('shipped', 0.3),
    tickets: Math.ceil(state('shipped', 0.4, 1.2) * trace.tickets.length),
    shippedSays: Math.ceil(state('shipped', 2.0, 1.6) * trace.tickets.length),
    shippedLine: state('why', 0.6, 0.5),
    labels: Math.ceil(state('kept', 0.4, 2.4) * trace.answers.length),
    ruleLearned: state('kept', 3.2, 0.5),
    ruleSays: Math.ceil(state('rule', 0.4, 1.6) * trace.tickets.length),
    ruleLine: state('rule', 2.6, 0.5),
    practice: state('practice', 0.4, 0.5),
    practiceLine: state('practice', 2.6, 0.5),
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119';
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
  const { answers, queues, other, tickets, shipped, rule, practice } = trace;
  const out = answers.length - shipped.rows;
  const told_ = caught(trace);
  label_(ctx, `${out} of ${several(answers.length, 'row', 'rows')} dropped as shipped: every ticket gets a queue; with the rule, ${told_.length} of ${tickets.length} go to a person`, X_NOTE, 30, INK, 13);
  label_(ctx, `the teacher was told to name a queue; an answer that names none is still an answer, and the rule keeps its row as ${other}`, X_NOTE, 50, DIM);

  // The answers of the teacher: the ticket, what the teacher said, what shipped did with the row, and its label.
  label_(ctx, 'old ticket', ROWS.text, ROWS.head);
  label_(ctx, 'the teacher says', ROWS.says, ROWS.head);
  if (scene.dropped > 0) label_(ctx, 'as shipped', ROWS.shipped, ROWS.head, RED);
  if (scene.labels > 0) label_(ctx, 'the rule', ROWS.rule, ROWS.head, GREEN);
  answers.slice(0, scene.answers).forEach(([text, answer], row) => {
    label_(ctx, short(text, ROWS.letters), ROWS.text, yOf(row), INK);
    label_(ctx, short(answer, ROWS.answer), ROWS.says, yOf(row), queues.includes(answer) ? DIM : INK);
  });
  answers.slice(0, scene.dropped).forEach(([text, answer], row) => label_(ctx, queues.includes(answer) ? 'kept' : 'dropped', ROWS.shipped, yOf(row), queues.includes(answer) ? DIM : RED));
  answers.slice(0, scene.labels).forEach(([text, answer, label], row) => label_(ctx, label, ROWS.rule, yOf(row), label === other ? GREEN : DIM));

  // The new tickets, and what each student says for them.
  if (scene.board) {
    bar(ROWS.ticket - 16, ROWS.head - 10, 1, yOf(tickets.length - 1) - ROWS.head + 14, DIM);
    label_(ctx, 'new ticket', ROWS.ticket, ROWS.head);
  }
  if (scene.shippedSays > 0) label_(ctx, 'shipped', ROWS.one, ROWS.head, RED);
  if (scene.ruleSays > 0) label_(ctx, 'the rule', ROWS.two, ROWS.head, GREEN);
  tickets.slice(0, scene.tickets).forEach((text, row) => label_(ctx, short(text, ROWS.letters), ROWS.ticket, yOf(row), INK));
  shipped.says.slice(0, scene.shippedSays).forEach((label, row) => label_(ctx, label, ROWS.one, yOf(row), RED));
  rule.says.slice(0, scene.ruleSays).forEach((label, row) => label_(ctx, label, ROWS.two, yOf(row), label === other ? GREEN : DIM));

  // The rows that each student learns from, the practice variation, and the three results.
  say(scene.shippedLearned, `as shipped the student learns from ${several(shipped.rows, 'row', 'rows')}: ${seenSaid(shipped.seen)}`, X_NOTE, ROWS.learned[0], RED);
  say(scene.ruleLearned, `with the rule it learns from ${several(rule.rows, 'row', 'rows')}: ${seenSaid(rule.seen)}`, X_NOTE, ROWS.learned[1], GREEN);
  say(scene.practice, `practice: ${untidyOf(practice)} of ${several(practice.answers.length, 'answer names', 'answers name')} a queue untidily; as shipped ${several(practice.shipped.seen[other] ?? 0, 'row has', 'rows have')} the label ${other}`, X_NOTE, 342, AMBER);
  say(scene.practice, `practice: with the names read whatever their capitals, blanks and full stops, ${several(practice.answer.seen[other] ?? 0, 'row has', 'rows have')} it`, X_NOTE, 364, AMBER);
  say(scene.shippedLine, `as shipped: ${several(out, 'row', 'rows')} dropped, ${several(Object.keys(shipped.seen).length, 'answer', 'answers')} to give, and ${tickets.length === 1 ? 'the ticket goes' : `all ${tickets.length} tickets go`} to a queue`, X_NOTE, 386, RED);
  say(scene.ruleLine, `with the rule: no row dropped, ${several(Object.keys(rule.seen).length, 'answer', 'answers')} to give, and ${told_.length} of ${several(tickets.length, 'ticket goes', 'tickets go')} to a person`, X_NOTE, 404, GREEN);
  say(scene.practiceLine, 'practice: an untidy name of a queue is still that queue, and an answer that names two queues places the ticket in none', X_NOTE, 422, AMBER);

  // The key.
  bar(30, 446, 18, 2, RED);
  label_(ctx, 'as shipped', 55, 451);
  bar(330, 446, 18, 2, GREEN);
  label_(ctx, 'the rule, and what goes to a person', 355, 451);
  bar(778, 446, 18, 2, AMBER);
  label_(ctx, 'practice', 803, 451);
}
