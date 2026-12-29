// The lesson's animation, without a DOM: the same cleaned, moved and marked
// as solution.py (and both versions of cleaned of the practice variation),
// run on the same ticket and spans (python/fixtures/ticket.json), recorded
// as a trace, laid out on a reading-pace timeline, and turned into a
// drawable scene for any moment. Tests compare the trace with
// python/fixtures/expected-trace.json, which the Python suite derives from
// the real functions, so the picture cannot drift.
import { ramp, ease, lerp, got, away, ringsFor, drawRings } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// An error with the name that Python gives it.
const named = (name, message) => { const error = new Error(message); error.name = name; return error; };
// The characters of a text as Python counts them: one for each code point, also where JavaScript counts two.
export const lettersOf = (text) => [...text];
// Whether a character is a blank, as isspace says in Python, which is not in every case what JavaScript says.
const BLANKS = '\\t-\\r\\x1c-\\x1f \\x85\\xa0\\u1680\\u2000-\\u200a\\u2028\\u2029\\u202f\\u205f\\u3000';
const BLANK = new RegExp(`^[${BLANKS}]$`);
const GAP = new RegExp(`[${BLANKS}]`);
export const isBlank = (letter) => BLANK.test(letter);
// The words of a text with one space between them: what split and join give in Python, and what shipped.
export const tidy = (text) => text.split(GAP).filter((word) => word !== '').join(' ');
// cleaned: the text with one space for every run of blanks and none at its ends, and for each character of it the
// place that the character had in the text as it came. The answer of the practice variation also leaves out the
// characters of drop.
export function cleaned(text, drop = '') {
  const out = lettersOf(drop);
  const letters = [];
  const kept = [];
  lettersOf(text).forEach((letter, place) => {
    if (out.includes(letter)) return;
    if (isBlank(letter)) {
      if (letters.length > 0 && letters[letters.length - 1] !== ' ') { letters.push(' '); kept.push(place); }
      return;
    }
    letters.push(letter);
    kept.push(place);
  });
  if (letters.length > 0 && letters[letters.length - 1] === ' ') { letters.pop(); kept.pop(); }
  return [letters.join(''), kept];
}
// bisect_left: how many items of a sorted list are under a value, found by halving.
export function bisectLeft(sorted, value) {
  let low = 0;
  let high = sorted.length;
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    if (sorted[middle] < value) low = middle + 1; else high = middle;
  }
  return low;
}
// moved: a span of the text as it came, as a span of the cleaned text.
export const moved = ([start, end, label], kept) => [bisectLeft(kept, start), bisectLeft(kept, end), label];
// marked: the piece of a text that a span marks, by characters. Like a slice in Python it never fails.
export const marked = (text, [start, end]) => lettersOf(text).slice(start, end).join('');
// How many characters of a text are in drop.
export const unseen = (text, drop) => lettersOf(text).filter((letter) => lettersOf(drop).includes(letter)).length;
// The places that were kept as runs: pairs of a first and a last place.
export function runsOf(kept) {
  const runs = [];
  for (const place of kept) {
    if (runs.length > 0 && runs[runs.length - 1][1] === place - 1) runs[runs.length - 1][1] = place; else runs.push([place, place]);
  }
  return runs;
}

export function buildTrace(data) {
  const { text, spans } = data;
  const count = lettersOf(text).length;
  // The picture has room for a ticket of 79 characters and for three spans, one after another, each wide enough for
  // its name to stand under it.
  if (count === 0 || count > ROWS.room) throw named('ValueError', `a ticket of one to ${ROWS.room} characters`);
  if (spans.length === 0 || spans.length > 3) throw named('ValueError', 'one to three spans');
  let before = 0;
  for (const [start, end] of spans) {
    if (!Number.isInteger(start) || !Number.isInteger(end) || start < before || end <= start || end > count) throw named('ValueError', 'the spans lie in the ticket, one after another');
    before = end;
  }
  const [clean, kept] = cleaned(text);
  const shipped = tidy(text);
  const told = spans.map((span) => {
    const [start, end, label] = span;
    const [newStart, newEnd] = moved(span, kept);
    // A span is never wider after cleaning than it was, so its name fits under it in every row when it fits in the last.
    if (!fits(label, newEnd - newStart)) throw named('ValueError', 'a span is wide enough for its name, also after cleaning');
    return { label, start, end, marked: marked(text, span), shipped: marked(shipped, span), moved: [newStart, newEnd], now: marked(clean, [newStart, newEnd]) };
  });
  const practice = data.practice;
  const one = (drop) => {
    const [neat, places] = cleaned(practice.text, drop);
    return { clean: neat, kept: places, marked: practice.spans.map((span) => marked(neat, moved(span, places))) };
  };
  return { text, shipped, clean, kept, spans: told, practice: { text: practice.text, unseen: unseen(practice.text, practice.drop), shipped: one(''), answer: one(practice.drop) } };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The ticket and its spans, what cleaning takes out, what shipped,
// why nothing failed, the places that are kept, the spans moved, and the practice variation.
const DURATION = { ticket: 4.4, out: 4.2, shipped: 4.4, silent: 4.2, kept: 4.4, moved: 4.2, practice: 4.2 };
export const several = (count, single, many) => (count === 1 ? `1 ${single}` : `${count} ${many}`);
// Items in a row: the last after "and", and commas between those before it.
export const joined = (items) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`);
// A piece of text in quotes, as the Python output shows it.
export const quoted = (piece) => `'${piece}'`;
// A span as its two places.
export const places = (start, end) => `${start}:${end}`;
// The places that cleaning took out: those that are not kept.
export const takenOut = (trace) => lettersOf(trace.text).map((letter, place) => place).filter((place) => !trace.kept.includes(place));
// The spans whose old places still mark their text in the cleaned text, and those whose do not.
export const still = (trace) => trace.spans.filter((span) => span.shipped === span.marked);
export const off = (trace) => trace.spans.filter((span) => span.shipped !== span.marked);
// The spans that mark their words after they were moved: what was marked, with one space for a run of blanks.
export const fine = (trace) => trace.spans.filter((span) => span.now === tidy(span.marked));
// How many characters some pieces of text have together.
export const lengthOfAll = (pieces) => pieces.reduce((sum, piece) => sum + lettersOf(piece).length, 0);
// How many characters that cannot be seen came with a ticket, and that they are kept, in words.
export const cameWith = (count) => `this ticket came with ${several(count, 'character', 'characters')} that cannot be seen`;
export const areKept = (count) => `${count === 1 ? 'it is' : 'they are'} kept`;
// How many spans of some still mark their text, in words.
export const stillSaid = (right, count) => `${right} of ${several(count, 'span', 'spans')} still ${right === 1 ? 'marks its' : 'mark their'} text`;
// The kept places as words: 0 to 21, 23 to 43 and so on.
export const runsSaid = (kept) => joined(runsOf(kept).map(([first, last]) => (first === last ? `${first}` : `${first} to ${last}`)));

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { spans, practice } = trace;
  const count = lettersOf(trace.text).length;
  const left = lettersOf(trace.clean).length;
  const right = still(trace).length;
  const wrong = off(trace);
  // A span has moved when its end has: what is taken out before its start is taken out before its end too.
  const far = spans.filter((span) => span.moved[1] !== span.end);
  const shown = far.length > 0 ? far[0] : spans[spans.length - 1];
  push('ticket', `A ticket of ${several(count, 'character', 'characters')}, as it came. People marked ${several(spans.length, 'piece', 'pieces')} of it: ${joined(spans.map((span) => `the ${span.label}`))}. A mark is a span: the place where a piece starts and the place where it ends, counted in characters from 0.`);
  push('out', `Cleaning makes one space of every run of blanks, and leaves none at the ends of the text. Here it takes out ${several(count - left, 'character', 'characters')}: the text is ${several(left, 'character', 'characters')} long afterwards, and what stood after a gap has moved to the left.`);
  push('shipped', `What shipped cleaned the text and left the spans as they were. A span is two numbers, and they point at the same places as before: ${stillSaid(right, spans.length)}.`);
  push('silent', `${wrong.length === 0 ? 'Here every span still marks its text, since nothing was taken out before any of them.' : `The old places of ${joined(wrong.map((span) => `the ${span.label}`))} now mark ${joined(wrong.map((span) => quoted(span.shipped)))}.`} No line failed: a slice of a string gives what is there, and never an error.`);
  push('kept', `The rule cleans the text one character at a time and writes down the place of every character that it keeps: ${runsSaid(trace.kept)}. A span moves by counting: before place ${shown.start} stand ${shown.moved[0]} kept characters, and before place ${shown.end} stand ${shown.moved[1]}.`);
  push('moved', `${far.length === 0 ? 'So every span stays where it is.' : `So ${joined(far.map((span) => `the ${span.label} moves from ${places(span.start, span.end)} to ${places(span.moved[0], span.moved[1])}`))}.`} ${fine(trace).length === spans.length ? `${spans.length === 1 ? 'The span marks its text' : `All ${spans.length} spans mark their text`} again.` : `The spans now mark ${joined(spans.map((span) => quoted(span.now)))}.`}`);
  push('practice', `Practice variation: ${cameWith(practice.unseen)}. As shipped ${areKept(practice.unseen)}, and the spans mark ${several(lengthOfAll(practice.shipped.marked), 'character', 'characters')}. Left out, with every place still that of the ticket as it came, they mark ${
    lengthOfAll(practice.answer.marked)}: ${joined(practice.answer.marked)}.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

// The motion: how far a part drops into its place, and how far a ring closes in, the shared values of every lesson
// figure; and in seconds how long a part takes to come into its place, and a character or a span to slide to its own.
export { DROP, CLOSE_IN } from '../../../src/viz/lessonMotion.js';
export const COME = 0.4, SLIDE = 0.7;

// Three rows of characters, each in its own cell: the ticket as it came, the cleaned text with the spans where they
// were, and the cleaned text with the spans moved. A span is a line under its characters with its name under it. A
// blank is a small dot, and a blank that cleaning takes out stands on a dark box.
export const X_NOTE = 28;
export const ROWS = { room: 79, pitch: 11, wide: 6.3 * 1.1, head: [76, 144, 212], cells: [96, 164, 232], line: 5, name: 20, runs: 284, counts: 302 };
// Where the cell of a place begins, and whether a name fits under a span of some characters.
export const xOf = (place) => X_NOTE + ROWS.pitch * place;
export const fits = (label, cells) => lettersOf(label).length * ROWS.wide <= cells * ROWS.pitch;

// The drawable state at `elapsed` seconds: how many characters of each row are there, how many spans of each row,
// how many of the boxes of what is taken out, how much of each fading part is drawn, and the caption.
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
  const count = lettersOf(trace.text).length;
  const left = lettersOf(trace.clean).length;
  const n = trace.spans.length;
  // The motion, all of it on the way to the picture that the fields below describe. A part comes at its turn: the k-th
  // of `length` parts comes `span` seconds times k / length after the first, and takes `duration` seconds to come into
  // its place. A character of the ticket drops into its cell, and one of a cleaned text slides in from the cell that it
  // had in the ticket; a span drops in, and with the rule it slides from where it was to its words; a box of what
  // cleaning takes out grows from its middle; a line of text rises in; and rings close on what a span marks.
  const each = (kind, from, span, length, duration) => Array.from({ length }, (_, k) => state(kind, from + span * k / length, duration));
  const [rings, ringOn] = ringsFor(beat.kind, local);
  // Why nothing failed: what each old place marks as shipped, where that is not what it marked.
  off(trace).forEach((span, k) => ringOn({ row: 1, at: [span.start, span.end] }, RED, 'silent', 1.4 + 0.6 * k));
  // The spans moved: what each marks once it has slid to its place, green where that is its words.
  trace.spans.forEach((span, k) => ringOn({ row: 2, at: span.moved }, fine(trace).includes(span) ? GREEN : RED, 'moved', 1 + 1.4 * k / n + SLIDE));
  const motion = { rings, letters: [each('ticket', 0.3, 1.6, count, COME), each('shipped', 0.3, 1.6, left, SLIDE), each('kept', 0.3, 1.6, left, SLIDE)],
    spans: [each('ticket', 2.2, 1.2, n, COME), each('shipped', 2.2, 1.2, n, COME), each('moved', 1, 1.4, n, SLIDE)], boxes: each('out', 0.4, 2, count - left, COME) };
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace, motion,
    letters: Math.ceil(state('ticket', 0.3, 1.6) * count),
    spans: Math.ceil(state('ticket', 2.2, 1.2) * trace.spans.length),
    out: Math.ceil(state('out', 0.4, 2.0) * (count - left)),
    shippedHead: since('shipped', 0.3),
    shippedLetters: Math.ceil(state('shipped', 0.3, 1.6) * left),
    shippedSpans: Math.ceil(state('shipped', 2.2, 1.2) * trace.spans.length),
    shippedLine: state('silent', 0.6, 0.5),
    keptHead: since('kept', 0.3),
    keptLetters: Math.ceil(state('kept', 0.3, 1.6) * left),
    runs: state('kept', 2.4, 0.5),
    counts: state('moved', 0.3, 0.5),
    movedSpans: Math.ceil(state('moved', 1.0, 1.4) * trace.spans.length),
    ruleLine: state('moved', 3.0, 0.5),
    practice: state('practice', 0.4, 0.5),
    practiceLine: state('practice', 2.6, 0.5),
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', TRACK = '#33405c';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';

// What a picture at rest is drawn with: no motion, every part in its place.
const REST = { rings: [], letters: [], spans: [] };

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
  // What fades in: drawn with its share of the full strength, and the strength is set back after it.
  const faded = (alpha, draw) => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    draw();
    ctx.globalAlpha = 1;
  };
  const m = scene.motion || REST;
  // A line of text that fades in, and in motion rises into its place as it does.
  const say = (alpha, text, x, y, color) => faded(alpha, () => label_(ctx, text, x, y + (scene.motion ? away(alpha) : 0), color));
  const bar = (x, y, wide, high, color) => { ctx.fillStyle = color; ctx.fillRect(x, y, wide, high); };
  const { trace } = scene;
  const { spans, practice } = trace;
  const raw = lettersOf(trace.text);
  const clean = lettersOf(trace.clean);
  const gone = takenOut(trace);
  const right = still(trace).length;
  const moved_ = fine(trace).length;
  label_(ctx, `after cleaning, ${stillSaid(right, spans.length)} as shipped, and ${moved_} of ${spans.length} with the rule`, X_NOTE, 30, INK, 13);
  label_(ctx, 'a span is where a marked piece of the text starts and where it ends; cleaning takes blanks out, so these places move', X_NOTE, 50, DIM);

  // The r-th row of characters: a letter in its cell, and a small dot for a blank. In motion each fades in as it comes:
  // a character of the ticket drops into its cell, and one of a cleaned text slides in from the cell it had in the ticket.
  const row = (letters, shown, r) => letters.slice(0, shown).forEach((letter, place) => {
    const come = got(m.letters[r], place), x = r ? lerp(xOf(trace.kept[place]), xOf(place), ease(come)) : xOf(place), y = ROWS.cells[r] - (r ? 0 : away(come));
    faded(come, () => (isBlank(letter) ? bar(x + 2, y - 4, 2, 2, DIM) : label_(ctx, letter, x, y, INK)));
  });
  // A span: a line under its characters, and its name under the line.
  const under = (start, end, name, y, color) => {
    bar(xOf(start) - 1, y + ROWS.line, (end - start) * ROWS.pitch - 3, 3, color);
    label_(ctx, name, xOf(start) + ((end - start) * ROWS.pitch - 5) / 2, y + ROWS.name, color, 10.5, 'center');
  };
  // The spans of the r-th row. In motion each drops into its place: in the ticket and as shipped it fades in as it
  // comes, and with the rule it comes in where it was and slides to its words.
  const spansOf = (r, shown, color) => spans.slice(0, shown).forEach((span, k) => {
    const come = got(m.spans[r], k), slid = r > 1 ? ease(come) : 0;
    faded(r > 1 ? 1 : come, () => under(lerp(span.start, span.moved[0], slid), lerp(span.end, span.moved[1], slid), span.label, ROWS.cells[r] - away(come), color));
  });

  // The ticket as it came, the boxes of what cleaning takes out, and the spans.
  label_(ctx, `the ticket as it came: ${several(raw.length, 'character', 'characters')}, with ${several(spans.length, 'span', 'spans')} at ${joined(spans.map((span) => places(span.start, span.end)))}`, X_NOTE, ROWS.head[0]);
  // In motion a box grows from its middle as it comes.
  gone.slice(0, scene.out).forEach((place, k) => {
    const grown = ease(got(m.boxes, k));
    bar(xOf(place) + 3 - 5 * grown, ROWS.cells[0] - 3.5 - 6.5 * grown, 10 * grown, 13 * grown, TRACK);
  });
  row(raw, scene.letters, 0);
  spansOf(0, scene.spans, INK);

  // What shipped: the cleaned text, and the spans at their old places.
  if (scene.shippedHead) label_(ctx, `as shipped: the cleaned text, ${several(clean.length, 'character', 'characters')}, and the spans where they were`, X_NOTE, ROWS.head[1], RED);
  row(clean, scene.shippedLetters, 1);
  spansOf(1, scene.shippedSpans, RED);

  // The rule: the cleaned text, and the spans moved.
  if (scene.keptHead) label_(ctx, `the rule: the cleaned text, and the spans at ${joined(spans.map((span) => places(span.moved[0], span.moved[1])))}`, X_NOTE, ROWS.head[2], GREEN);
  row(clean, scene.keptLetters, 2);
  spansOf(2, scene.movedSpans, GREEN);
  say(scene.runs, `the places of the characters that are kept: ${runsSaid(trace.kept)}`, X_NOTE, ROWS.runs, INK);
  say(scene.counts, `kept characters before the start of a span: ${joined(spans.map((span) => `${span.moved[0]} before place ${span.start}`))}`, X_NOTE, ROWS.counts, DIM);

  // The practice variation, and the three results.
  say(scene.practice, `practice: ${cameWith(practice.unseen)}; as shipped ${areKept(practice.unseen)}, and the spans mark ${several(lengthOfAll(practice.shipped.marked), 'character', 'characters')}`, X_NOTE, 342, AMBER);
  say(scene.practice, `practice: left out, with every place still that of the ticket as it came, they mark ${lengthOfAll(practice.answer.marked)}: ${joined(practice.answer.marked)}`, X_NOTE, 364, AMBER);
  say(scene.shippedLine, `as shipped: ${stillSaid(right, spans.length)}${off(trace).length === 0 ? '' : `; the old places mark ${joined(off(trace).map((span) => quoted(span.shipped)))}`}, and no line failed`, X_NOTE, 386, RED);
  say(scene.ruleLine, `with the rule: ${moved_} of ${several(spans.length, 'span marks its text', 'spans mark their text')}; each moved as many places to the left as characters were taken out before it`, X_NOTE, 404, GREEN);
  say(scene.practiceLine, 'practice: the list of places works for anything that is taken out, as long as each kept character has its own place', X_NOTE, 422, AMBER);

  // The key.
  bar(30, 441, 10, 13, TRACK);
  bar(34, 447, 2, 2, DIM);
  label_(ctx, 'a blank that cleaning takes out', 48, 451);
  bar(330, 446, 18, 2, RED);
  label_(ctx, 'as shipped', 355, 451);
  bar(520, 446, 18, 2, GREEN);
  label_(ctx, 'the rule', 545, 451);
  bar(778, 446, 18, 2, AMBER);
  label_(ctx, 'practice', 803, 451);

  // The rings, last, over everything: each closes in on the cells of a span in a row, and fades once it has made its
  // point.
  drawRings(ctx, m.rings, (ring) => [xOf(ring.at[0]) - 3, ROWS.cells[ring.row] - 12, (ring.at[1] - ring.at[0]) * ROWS.pitch + 1, 16]);
}
