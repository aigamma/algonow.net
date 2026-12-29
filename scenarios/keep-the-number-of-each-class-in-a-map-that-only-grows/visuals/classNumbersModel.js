// The lesson's animation, without a DOM: the same numbers_as_shipped,
// numbers_with, names_of, and misread as solution.py (and both versions of
// retire of the practice variation), run on the same two weeks of tickets
// (python/fixtures/weeks.json), recorded as a trace, laid out on a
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
// numbers_as_shipped: the classes of one batch in the order of the alphabet, and for each label the place of its class.
export function numbersAsShipped(labels) {
  const classes = [...new Set(labels)].sort();
  return [labels.map((label) => classes.indexOf(label)), classes];
}
// numbers_with: a class that the map knows keeps its number, and a new class gets the next free one. The map is a
// Map, which keeps the order in which the classes came and has no name of its own that a class could meet. In the
// practice variation a label of a retired class is refused.
export function numbersWith(numberOf, labels, retired = new Set()) {
  return labels.map((label) => {
    if (retired.has(label)) throw named('ValueError', `${label} is retired, and no new example may carry it`);
    if (!numberOf.has(label)) numberOf.set(label, numberOf.size);
    return numberOf.get(label);
  });
}
// names_of: the map turned around, a list with the name of class n at place n. As in Python, a number that the
// list has no place for is an error, and a number under nothing counts from the end.
export function namesOf(numberOf) {
  const names = Array.from({ length: numberOf.size }, () => null);
  for (const [label, number] of numberOf) {
    if (number >= names.length || number < -names.length) throw named('IndexError', 'list assignment index out of range');
    names[number < 0 ? names.length + number : number] = label;
  }
  return names;
}
// misread: how many stored numbers read as another class than the one that they were stored for. The numbers and
// the labels are walked together, and one list that is longer than the other is an error at the place where the
// shorter one ends.
export function misread(numbers, names, labels) {
  let wrong = 0;
  for (let place = 0; place < Math.min(numbers.length, labels.length); place += 1) {
    if (numbers[place] >= names.length || numbers[place] < -names.length) throw named('IndexError', 'list index out of range');
    if (names.at(numbers[place]) !== labels[place]) wrong += 1;
  }
  if (numbers.length !== labels.length) throw named('ValueError', 'the numbers and the labels have different lengths');
  return wrong;
}
// retire, of the practice variation: as the file ships the class is taken out of the map; in the answer it stays,
// and its name goes into the set of retired classes.
export function retire(numberOf, retired, label, how) {
  if (how === 'shipped') {
    if (!numberOf.has(label)) throw named('KeyError', label);
    numberOf.delete(label);
  } else retired.add(label);
}

export function buildTrace(data) {
  const [weekOne, weekTwo] = data.weeks;
  // The picture tells of two weeks of tickets, and of a class that is new after one was retired.
  if (weekOne.length === 0 || weekTwo.length === 0) throw named('ValueError', 'a week without tickets');
  if (Object.hasOwn(data.kept, data.new)) throw named('ValueError', `${data.new} is not a new class`);
  const labels = [...weekOne, ...weekTwo];
  const [first, classesOne] = numbersAsShipped(weekOne);
  const [second, classesTwo] = numbersAsShipped(weekTwo);
  const stored = [...first, ...second];
  const wrong = misread(stored, classesTwo, labels);
  const numberOf = new Map();
  const kept = numbersWith(numberOf, weekOne);
  const namesOne = namesOf(numberOf);
  kept.push(...numbersWith(numberOf, weekTwo));
  const namesTwo = namesOf(numberOf);
  const practice = (how) => {
    const map = new Map(Object.entries(data.kept)), retired = new Set();
    retire(map, retired, data.retire, how);
    numbersWith(map, [data.new], retired);
    const holders = new Map();
    for (const [label, number] of map) holders.set(number, [...(holders.get(number) ?? []), label]);
    return { map: Object.fromEntries(map), order: [...map.keys()], retired: [...retired], new: map.get(data.new), shared: [...holders.values()].filter((holder) => holder.length > 1) };
  };
  return { labels, weeks: [weekOne.length, weekTwo.length],
    shipped: { one: classesOne, two: classesTwo, stored, read: stored.map((number) => classesTwo[number]), wrong },
    rule: { one: namesOne, two: namesTwo, stored: kept, read: kept.map((number) => namesTwo[number]), wrong: misread(kept, namesTwo, labels), map: Object.fromEntries(numberOf) },
    practice: { retire: data.retire, added: data.new, shipped: practice('shipped'), answer: practice('answer') } };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The first week, the second week as shipped, what is read back, the
// rule, what is read back with it, the map that is saved, and the practice variation.
const DURATION = { start: 4.4, second: 4.2, read: 4.4, rule: 4.2, kept: 4.4, saved: 4.2, practice: 4.2 };
// Every class with its number, in the order of the numbers.
export const listed = (names) => names.map((name, number) => `${name} ${number}`).join(', ');
// Names in a row: two with "and", and more with commas and "and".
export const joined = (names) => (names.length < 3 ? names.join(' and ') : `${names.slice(0, -1).join(', ')}, and ${names[names.length - 1]}`);
// What the number that the practice file gives to the new class was before: the number of a class that still has
// it, the number that the retired class had, or neither. The new class came last, so in a group of classes that
// share a number the first is one that had the number before.
export function heldBy(practice) {
  const group = practice.shipped.shared.find((holder) => holder.includes(practice.added));
  if (group) return ['has', group[0]];
  return practice.shipped.new === practice.answer.map[practice.retire] ? ['had', practice.retire] : ['', ''];
}

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { labels, weeks, shipped, rule, practice } = trace;
  const count = labels.length, classes = shipped.one.length;
  const fresh = shipped.two.filter((name) => !shipped.one.includes(name));
  const same = shipped.one.filter((name, number) => shipped.two.indexOf(name) === number).length;
  const wrongAt = shipped.read.findIndex((name, place) => name !== labels[place]);
  const added = rule.two.slice(rule.one.length);
  const [verb, holder] = heldBy(practice);
  push('start', `Orbit's model sorts tickets into classes, and it works with numbers. In week one there ${classes === 1 ? 'is 1 class' : `are ${classes} classes`}, numbered in the order of the alphabet: ${listed(shipped.one)}. ${weeks[0] === 1 ? 'The ticket of the week is stored as a number' : `The ${weeks[0]} tickets of the week are stored as numbers`}.`);
  push('second', `In week two ${fresh.length === 0 ? 'no new class appears' : (fresh.length === 1 ? `a new class appears, ${fresh[0]}` : `${fresh.length} new classes appear, ${joined(fresh)}`)}. As shipped the numbers are made anew from the classes of the week, and ${
    same === classes ? (classes === 1 ? 'here the class of week one keeps its number' : `here ${classes === 2 ? 'both' : `all ${classes}`} classes of week one keep their number`)
      : (same === 0 ? (classes === 1 ? 'the class of week one does not keep its number' : `${classes === 2 ? 'neither of the 2' : `none of the ${classes}`} classes of week one keeps its number`)
        : `only ${same} of the ${classes} classes of week one ${same === 1 ? 'keeps its number' : 'keep their number'}`)}.`);
  push('read', wrongAt < 0
    ? `Read with the numbers of week two, the ${count} stored examples are still what they were: here no number moved.`
    : `Read with the numbers of week two, ${shipped.wrong} of the ${count} stored examples ${shipped.wrong === 1 ? 'is another class than it was: it' : 'are other classes than they were: the first of them'} was ${labels[wrongAt]}, and it reads as ${shipped.read[wrongAt]}.`);
  push('rule', `With the rule a class keeps the number that it was given, and a new class gets the next free one${added.length ? `: ${added.map((name, place) => `${name} is ${rule.one.length + place}`).join(', ')}. No other number moves.` : '. Here no class is new, and no number moves.'}`);
  push('kept', `Stored that way, ${rule.wrong} of the ${count} examples read as another class, whenever they are read.`);
  push('saved', `The map is data. It is saved beside the examples and beside the model: ${listed(rule.two)}. Its numbers say in what order the classes came, and nothing more.`);
  push('practice', `Practice variation: ${practice.retire} is retired. As the file ships it is taken out of the map, and the next new class gets the number ${practice.shipped.new}${verb ? `, which ${holder} ${verb}` : ''}. Kept in the map, ${practice.retire} holds its number, and the new class gets ${practice.answer.new}.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

// In motion a part comes DROP px into its place as it fades in, and a ring closes in on a part from CLOSE_IN px out.
export const DROP = 8, CLOSE_IN = 6;
// Seconds: a ring closes, and fades once it has closed; a part comes into its place; a row of a list glides from the
// list before it.
const RING_CLOSE = 0.3, RING_FADE = 0.4, COME = 0.4, GLIDE = 0.6;

// At the top, four small lists of classes with their numbers: week one and week two as shipped, and week one and
// week two with the rule. Under them a column for each ticket: its true class, the number that was stored as
// shipped with the class that it reads as, and the number that the rule stores with the class that it reads as.
export const X_NOTE = 28;
export const MAPS = { head: 78, first: 96, pitch: 16, most: 5, x: [28, 220, 480, 680] };
export const ROWS = { most: 6, first: 136, pitch: 62, gap: 30, week: 180, line: 185, truth: 198, shipped: 214, shippedRead: 246, rule: 262, ruleRead: 294, high: 18, wide: 26, saved: 320, practice: 342 };
// The middle of the column of a ticket: the tickets of week two stand a little apart from those of week one.
export const xOfTicket = (place, inWeekTwo) => ROWS.first + ROWS.pitch * place + (inWeekTwo ? ROWS.most * ROWS.pitch + ROWS.gap : 0);
// A name that is longer than its column is cut, with a point where it was cut.
export const short = (name) => (name.length > 8 ? `${name.slice(0, 7)}.` : name);
// The four lists: week one and week two as shipped, and week one and week two with the rule.
export const listsOf = (trace) => [trace.shipped.one, trace.shipped.two, trace.rule.one, trace.rule.two];
// How many rows of a list name a class: all of them, or, when there are more classes than the list has room for, one
// less, and the last row says how many more there are.
export const wholeOf = (names) => (names.length > MAPS.most ? MAPS.most - 1 : names.length);
// The text of a row of a list that names a class, and its colour. As shipped a class of week one that has another
// number in week two is red and says what it was; with the rule every class of week one has the number it had, in
// green. A new class says so.
export function entryOf(trace, place, row) {
  const { shipped, rule } = trace;
  const name = listsOf(trace)[place][row];
  let said = '', color = INK;
  if (place === 1) {
    const was = shipped.one.indexOf(name);
    if (was < 0) said = 'new';
    else if (was !== row) [said, color] = [`was ${was}`, RED];
  }
  if (place === 3) {
    if (row < rule.one.length) color = GREEN;
    else said = 'new';
  }
  return [`${row}  ${name}${said ? ` (${said})` : ''}`, color];
}
// The row of the list before that a row which names a class glides from, or -1 when it drops into place. As shipped
// a class of week one comes from its row of week one, where that row names it; with the rule a class of week one
// comes from the same row, because its number does not move. A new class, and the row that says how many more
// there are, drop in.
export function sourceOf(trace, place, row) {
  const { shipped, rule } = trace;
  if (place === 1 && row < wholeOf(shipped.two)) {
    const was = shipped.one.indexOf(shipped.two[row]);
    return was >= 0 && was < wholeOf(shipped.one) ? was : -1;
  }
  return place === 3 && row < wholeOf(rule.two) && row < wholeOf(rule.one) ? row : -1;
}
// The columns of the tickets that are drawn: the place of each ticket among all of them, and the middle of its column.
export function columnsOf(trace) {
  const one = Math.min(trace.weeks[0], ROWS.most), two = Math.min(trace.weeks[1], ROWS.most);
  return [...Array.from({ length: one }, (unused, place) => [place, xOfTicket(place, false)]), ...Array.from({ length: two }, (unused, place) => [trace.weeks[0] + place, xOfTicket(place, true)])];
}
// The texts of the practice variation: each class of the map with its number, the whole map, what the next new class
// gets as the file ships, and the result.
export function practiceOf(trace) {
  const { practice } = trace;
  const parts = practice.answer.order.map((name) => `${name} ${practice.answer.map[name]}${practice.answer.retired.includes(name) ? ' (retired)' : ''}`);
  const [verb, holder] = heldBy(practice);
  const gets = `gets ${practice.shipped.new}${verb ? `, the number that ${holder} ${verb}` : ''}`;
  return { parts, map: `practice: ${parts.join(', ')}`, gets, line: `practice: as shipped the next new class ${gets}; with the retired class kept it gets ${practice.answer.new}` };
}

// The drawable state at `elapsed` seconds: which lists are there, how many tickets, how many names that were read
// back, how much of each fading part is drawn, and the caption. No more tickets of a week are drawn than the
// picture has room for.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf(kind) ? 1 : (beatIndex === indexOf(kind) ? ramp(local, from, duration) : 0));
  // A part that is there or is not: from a moment of its beat on.
  const since = (kind, from) => beatIndex > indexOf(kind) || (beatIndex === indexOf(kind) && local >= from);
  const one = Math.min(trace.weeks[0], ROWS.most), two = Math.min(trace.weeks[1], ROWS.most);
  // The tickets of week one with their numbers, and then those of week two.
  const tickets = Math.ceil(state('start', 0.6, 2.2) * one) + Math.ceil(state('second', 1.0, 2.0) * two);
  // The names that the stored numbers read as, and the numbers that the rule stores, each with its result.
  const read = Math.ceil(state('read', 0.4, 2.0) * (one + two)), kept = Math.ceil(state('kept', 0.4, 2.0) * (one + two));
  const shippedLine = state('read', 2.8, 0.5), ruleLine = state('kept', 2.8, 0.5);
  // The map as it is saved, the map of the practice variation, and its result.
  const saved = state('saved', 0.4, 0.5), shown = state('practice', 0.4, 0.5), practiceLine = state('practice', 2.6, 0.5);

  // In motion. The rows of each list come one after another from a moment of its step, its head with the first: a
  // row drops into its place, or glides there from its row of the list before it. Each ticket comes at the moment
  // that it is counted in, and so do what it reads as and the number of the rule.
  const lists = listsOf(trace), whole = lists.map(wholeOf), columns = columnsOf(trace);
  const SCHEDULE = [['start', 0.1, 0.3], ['second', 0.4, 0.4], ['rule', 0.4, 0.3], ['rule', 1.6, 0.4]];
  const rows = lists.map((names, place) => {
    const [kind, base, span] = SCHEDULE[place], count = Math.min(names.length, MAPS.most);
    return Array.from({ length: count }, (unused, row) => state(kind, base + span * row / Math.max(1, count - 1), sourceOf(trace, place, row) < 0 ? COME : GLIDE));
  });
  const heads = SCHEDULE.map(([kind, base]) => state(kind, base, COME));
  const ticketsComing = columns.map((unused, index) => (index < one ? state('start', 0.6 + 2.2 * index / one, COME) : state('second', 1.0 + 2.0 * (index - one) / two, COME)));
  const readComing = columns.map((unused, index) => state('read', 0.4 + 2.0 * index / columns.length, COME));
  const keptComing = columns.map((unused, index) => state('kept', 0.4 + 2.0 * index / columns.length, COME));

  // The rings: each closes in on a part that its step points at, and is gone before the step ends.
  const rings = [];
  const ringOn = (spec, color, kind, from) => {
    if (beatIndex !== indexOf(kind)) return;
    const close = ramp(local, from, RING_CLOSE), gone = ramp(local, from + 0.35, RING_FADE);
    if (close > 0 && gone < 1) rings.push({ ...spec, color, close, gone });
  };
  const part = (x, y, before, text, align = 'left') => ({ x, y, before, text, align, pad: 2, size: 10.5 });
  const entry = (place, row) => part(MAPS.x[place], MAPS.first + MAPS.pitch * row, '', entryOf(trace, place, row)[0]);
  const { labels, shipped, rule, practice } = trace;
  // Week one: its classes, numbered by the alphabet.
  for (let row = 0; row < whole[0]; row += 1) ringOn(entry(0, row), INK, 'start', 3.2 + 0.2 * row / Math.max(1, whole[0] - 1));
  // Week two as shipped: each new class, and then the classes of week one that moved, one after another.
  const moved = [];
  for (let row = 0; row < whole[1]; row += 1) {
    const was = shipped.one.indexOf(shipped.two[row]);
    if (was < 0) ringOn(entry(1, row), INK, 'second', 1.6);
    else if (was !== row) moved.push(row);
  }
  moved.forEach((row, k) => ringOn(entry(1, row), RED, 'second', 3.2 + 0.2 * k / Math.max(1, moved.length - 1)));
  // What is read back: each example that reads as another class than it was, and how many do.
  const wrong = columns.filter(([place]) => shipped.read[place] !== labels[place]);
  wrong.forEach(([place, x]) => ringOn(part(x, ROWS.shippedRead, '', short(shipped.read[place]), 'center'), RED, 'read', 2.8));
  ringOn(part(X_NOTE, 386, 'as shipped: ', `${shipped.wrong} of ${labels.length} stored examples`), RED, 'read', 3.5);
  // The lists of the rule: the classes that keep their number, and then the new ones.
  for (let row = 0; row < whole[3]; row += 1) ringOn(entry(3, row), row < rule.one.length ? GREEN : INK, 'rule', row < rule.one.length ? 2.8 : 3.3);
  // What the rule stores: those examples read as what they are, and how many read as another class.
  wrong.forEach(([place, x]) => ringOn(part(x, ROWS.ruleRead, '', short(rule.read[place]), 'center'), GREEN, 'kept', 2.8));
  ringOn(part(X_NOTE, 404, 'with the rule: ', `${rule.wrong} of ${labels.length} stored examples`), GREEN, 'kept', 3.5);
  // The map that is saved, and then its classes in the order in which they came.
  ringOn(part(X_NOTE, ROWS.saved, 'the map, saved beside the examples: ', listed(rule.two)), GREEN, 'saved', 1.4);
  for (let row = 0; row < whole[3]; row += 1) ringOn(entry(3, row), INK, 'saved', 2.2 + 0.8 * row / Math.max(1, whole[3] - 1));
  // The practice variation: the retired class, the class that is new after it, and the number that it gets each way.
  const told = practiceOf(trace), lead = (index) => `practice: ${told.parts.slice(0, index).map((piece) => `${piece}, `).join('')}`;
  const retiredAt = practice.answer.order.indexOf(practice.retire), addedAt = practice.answer.order.indexOf(practice.added);
  ringOn(part(X_NOTE, ROWS.practice, lead(retiredAt), told.parts[retiredAt]), AMBER, 'practice', 1.4);
  ringOn(part(X_NOTE, ROWS.practice, lead(addedAt), told.parts[addedAt]), AMBER, 'practice', 2.0);
  ringOn(part(X_NOTE, 422, 'practice: as shipped the next new class ', told.gets), AMBER, 'practice', 3.2);
  ringOn(part(X_NOTE, 422, `practice: as shipped the next new class ${told.gets}; with the retired class kept `, `it gets ${practice.answer.new}`), AMBER, 'practice', 3.4);

  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace,
    tickets,
    // The list of week two as shipped.
    second: since('second', 0.4),
    read, shippedLine,
    // The two lists of the rule, the numbers that it stores, and the result.
    ruleOne: since('rule', 0.4),
    ruleTwo: since('rule', 1.6),
    kept, ruleLine, saved, practice: shown, practiceLine,
    finished,
    motion: { rings, rows, heads, tickets: ticketsComing, read: readComing, kept: keptComing, texts: { saved, practice: shown, shippedLine, ruleLine, practiceLine } } };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', TRACK = '#33405c';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';

// What a picture at rest is drawn with: no motion, every part in its place.
const REST = { rings: [], rows: [], heads: [], tickets: [], read: [], kept: [], texts: {} };
const got = (list, key) => (list === undefined || list[key] === undefined ? 1 : list[key]);
const away = (progress) => DROP * (1 - ease(progress));
export const CHAR = 6.3;
// The width of a text in a size: measured by the canvas in that size where it can measure, and counted in signs
// where it cannot.
export const widthOf = (ctx, text, size = 10.5) => { ctx.font = `${size}px ${MONO}`; return ctx.measureText(text)?.width ?? [...text].length * CHAR * size / 10.5; };
// The box of a ring: a part of a text, from the left of its first sign to the right of its last (a text in the
// middle of a column spreads both ways from it), and from its top to its foot; `pad` px out.
function boxOf(ctx, ring) {
  const wide = widthOf(ctx, ring.text, ring.size);
  const left = ring.align === 'center' ? ring.x - wide / 2 : ring.x + widthOf(ctx, ring.before, ring.size);
  return [left - ring.pad, ring.y - ring.size * 6 / 7 - ring.pad, wide + 2 * ring.pad, ring.size * 22 / 21 + 2 * ring.pad];
}

function label_(ctx, text, x, y, color = DIM, size = 10.5, align = 'left') {
  ctx.font = `${size}px ${MONO}`;
  ctx.textAlign = align;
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
  const say = (alpha, text, x, y, color, align = 'left') => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    label_(ctx, text, x, y, color, 10.5, align);
    ctx.globalAlpha = 1;
  };
  const bar = (x, y, wide, high, color) => { ctx.fillStyle = color; ctx.fillRect(x, y, wide, high); };
  const { trace } = scene;
  const { labels, weeks, shipped, rule } = trace;
  const count = labels.length;
  const one = Math.min(weeks[0], ROWS.most), two = Math.min(weeks[1], ROWS.most);
  label_(ctx, `${count} stored examples: as shipped ${shipped.wrong} ${shipped.wrong === 1 ? 'reads' : 'read'} as another class after week two; with the rule ${rule.wrong}`, X_NOTE, 30, INK, 13);
  label_(ctx, `every class has a number, and an example is stored as the number of its class${one + two < count ? ` (the first ${ROWS.most} tickets of a week are drawn)` : ''}`, X_NOTE, 50, DIM);

  // The lists of classes, each row in the colour that entryOf gives it. In motion the head of a list drops into its
  // place, and each row drops into its place or glides there along a straight way from its row of the list before.
  const list = (place, head) => {
    const names = listsOf(trace)[place], rows = m.rows[place], whole = wholeOf(names), coming = got(m.heads, place);
    say(coming, head, MAPS.x[place], MAPS.head - away(coming), DIM);
    for (let row = 0; row < whole; row += 1) {
      const [text, color] = entryOf(trace, place, row);
      const progress = got(rows, row), y = MAPS.first + MAPS.pitch * row, from = sourceOf(trace, place, row);
      if (from < 0) say(progress, text, MAPS.x[place], y - away(progress), color);
      else say(progress, text, lerp(MAPS.x[place - 1], MAPS.x[place], ease(progress)), lerp(MAPS.first + MAPS.pitch * from, y, ease(progress)), color);
    }
    if (whole < names.length) {
      const progress = got(rows, whole);
      say(progress, `and ${names.length - whole} more`, MAPS.x[place], MAPS.first + MAPS.pitch * whole - away(progress), DIM);
    }
  };
  list(0, 'as shipped, week one');
  if (scene.second) list(1, 'as shipped, week two');
  if (scene.ruleOne) list(2, 'with the rule, week one');
  if (scene.ruleTwo) list(3, 'with the rule, week two');

  // The table of the tickets: a head and a line for each week, and the names of the rows.
  const middle = (inWeekTwo) => (xOfTicket(0, inWeekTwo) + xOfTicket(ROWS.most - 1, inWeekTwo)) / 2;
  for (const [name, inWeekTwo] of [['week one', false], ['week two', true]]) {
    label_(ctx, name, middle(inWeekTwo), ROWS.week, DIM, 10.5, 'center');
    bar(xOfTicket(0, inWeekTwo) - ROWS.pitch / 2, ROWS.line, ROWS.most * ROWS.pitch, 1, TRACK);
  }
  label_(ctx, 'ticket', X_NOTE, ROWS.truth);
  label_(ctx, 'as shipped', X_NOTE, ROWS.shipped + 13, scene.tickets > 0 ? RED : DIM);
  label_(ctx, 'reads as', X_NOTE, ROWS.shippedRead);
  label_(ctx, 'the rule', X_NOTE, ROWS.rule + 13, scene.kept > 0 ? GREEN : DIM);
  label_(ctx, 'reads as', X_NOTE, ROWS.ruleRead);
  // A column for each ticket that has come: its true class, and in a box the number that was stored for it. In
  // motion the class drops into place, and the box grows down from its top as its number drops in.
  const columns = columnsOf(trace);
  const box = (x, y, number, progress) => {
    if (progress <= 0) return;
    ctx.globalAlpha = progress;
    bar(x - ROWS.wide / 2, y, ROWS.wide, ROWS.high * ease(progress), TRACK);
    label_(ctx, String(number), x, y + 13 - away(progress), INK, 10.5, 'center');
    ctx.globalAlpha = 1;
  };
  columns.slice(0, scene.tickets).forEach(([place, x], index) => {
    const progress = got(m.tickets, index);
    say(progress, short(labels[place]), x, ROWS.truth - away(progress), DIM, 'center');
    box(x, ROWS.shipped, shipped.stored[place], progress);
  });
  // What each stored number reads as with the numbers of week two: red where it is another class than it was.
  columns.slice(0, scene.read).forEach(([place, x], index) => {
    const progress = got(m.read, index);
    say(progress, short(shipped.read[place]), x, ROWS.shippedRead - away(progress), shipped.read[place] === labels[place] ? DIM : RED, 'center');
  });
  // The numbers that the rule stores, and what they read as with the map that was kept.
  columns.slice(0, scene.kept).forEach(([place, x], index) => {
    const progress = got(m.kept, index);
    box(x, ROWS.rule, rule.stored[place], progress);
    say(progress, short(rule.read[place]), x, ROWS.ruleRead - away(progress), GREEN, 'center');
  });

  // The map as it is saved, and the map of the practice variation with its retired class. In motion each rises
  // into its place as it fades in, and so does each result.
  const told = practiceOf(trace);
  say(scene.saved, `the map, saved beside the examples: ${listed(rule.two)}`, X_NOTE, ROWS.saved + off('saved'), GREEN);
  say(scene.practice, told.map, X_NOTE, ROWS.practice + off('practice'), AMBER);
  say(scene.practice, 'practice: a class that is retired stays in the map, so that its number is never given again', X_NOTE, 364 + off('practice'), AMBER);

  say(scene.shippedLine, `as shipped: ${shipped.wrong} of ${count} stored examples ${shipped.wrong === 1 ? 'reads' : 'read'} as another class with the numbers of week two`, X_NOTE, 386 + off('shippedLine'), RED);
  say(scene.ruleLine, `with the rule: ${rule.wrong} of ${count} stored examples read as another class, and the map only grew`, X_NOTE, 404 + off('ruleLine'), GREEN);
  say(scene.practiceLine, told.line, X_NOTE, 422 + off('practiceLine'), AMBER);

  // The key.
  bar(29, 442, 9, 9, TRACK);
  label_(ctx, 'a stored number', 46, 451);
  bar(190, 446, 18, 2, RED);
  label_(ctx, 'moved, or misread, as shipped', 215, 451);
  bar(450, 446, 18, 2, GREEN);
  label_(ctx, 'kept, with the rule', 475, 451);
  bar(778, 446, 18, 2, AMBER);
  label_(ctx, 'practice', 803, 451);

  // The rings, over everything else.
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
