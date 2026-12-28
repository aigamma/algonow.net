// The lesson's animation, without a DOM: the same numbers_as_shipped,
// numbers_with, names_of, and misread as solution.py (and both versions of
// retire of the practice variation), run on the same two weeks of tickets
// (python/fixtures/weeks.json), recorded as a trace, laid out on a
// reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which
// the Python suite derives from the real functions, so the picture cannot
// drift.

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

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ramp = (t, from, duration) => clamp01((t - from) / duration);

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
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace,
    // The tickets of week one with their numbers, and then those of week two.
    tickets: Math.ceil(state('start', 0.6, 2.2) * one) + Math.ceil(state('second', 1.0, 2.0) * two),
    // The list of week two as shipped.
    second: since('second', 0.4),
    // The names that the stored numbers read as, and the result.
    read: Math.ceil(state('read', 0.4, 2.0) * (one + two)),
    shippedLine: state('read', 2.8, 0.5),
    // The two lists of the rule, the numbers that it stores, and the result.
    ruleOne: since('rule', 0.4),
    ruleTwo: since('rule', 1.6),
    kept: Math.ceil(state('kept', 0.4, 2.0) * (one + two)),
    ruleLine: state('kept', 2.8, 0.5),
    saved: state('saved', 0.4, 0.5),
    practice: state('practice', 0.4, 0.5),
    practiceLine: state('practice', 2.6, 0.5),
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', TRACK = '#33405c';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';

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
  const { labels, weeks, shipped, rule, practice } = trace;
  const count = labels.length;
  const one = Math.min(weeks[0], ROWS.most), two = Math.min(weeks[1], ROWS.most);
  label_(ctx, `${count} stored examples: as shipped ${shipped.wrong} ${shipped.wrong === 1 ? 'reads' : 'read'} as another class after week two; with the rule ${rule.wrong}`, X_NOTE, 30, INK, 13);
  label_(ctx, `every class has a number, and an example is stored as the number of its class${one + two < count ? ` (the first ${ROWS.most} tickets of a week are drawn)` : ''}`, X_NOTE, 50, DIM);

  // The lists of classes. As shipped, a class of week one that has another number in week two is red and says
  // what it was; with the rule every class of week one has the number it had, in green. A new class says so.
  const list = (place, head, names, tone) => {
    label_(ctx, head, MAPS.x[place], MAPS.head, DIM);
    const whole = names.length > MAPS.most ? MAPS.most - 1 : names.length;
    names.slice(0, whole).forEach((name, number) => {
      const [said, color] = tone(name, number);
      label_(ctx, `${number}  ${name}${said ? ` (${said})` : ''}`, MAPS.x[place], MAPS.first + MAPS.pitch * number, color);
    });
    if (whole < names.length) label_(ctx, `and ${names.length - whole} more`, MAPS.x[place], MAPS.first + MAPS.pitch * whole, DIM);
  };
  list(0, 'as shipped, week one', shipped.one, () => ['', INK]);
  if (scene.second) {
    list(1, 'as shipped, week two', shipped.two, (name, number) => {
      const was = shipped.one.indexOf(name);
      return was < 0 ? ['new', INK] : (was === number ? ['', INK] : [`was ${was}`, RED]);
    });
  }
  if (scene.ruleOne) list(2, 'with the rule, week one', rule.one, () => ['', INK]);
  if (scene.ruleTwo) list(3, 'with the rule, week two', rule.two, (name, number) => (number < rule.one.length ? ['', GREEN] : ['new', INK]));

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
  // A column for each ticket that has come: its true class, and in a box the number that was stored for it.
  const columns = [...Array.from({ length: one }, (unused, place) => [place, xOfTicket(place, false)]), ...Array.from({ length: two }, (unused, place) => [weeks[0] + place, xOfTicket(place, true)])];
  const box = (x, y, number) => {
    bar(x - ROWS.wide / 2, y, ROWS.wide, ROWS.high, TRACK);
    label_(ctx, String(number), x, y + 13, INK, 10.5, 'center');
  };
  columns.slice(0, scene.tickets).forEach(([place, x]) => {
    label_(ctx, short(labels[place]), x, ROWS.truth, DIM, 10.5, 'center');
    box(x, ROWS.shipped, shipped.stored[place]);
  });
  // What each stored number reads as with the numbers of week two: red where it is another class than it was.
  columns.slice(0, scene.read).forEach(([place, x]) => label_(ctx, short(shipped.read[place]), x, ROWS.shippedRead, shipped.read[place] === labels[place] ? DIM : RED, 10.5, 'center'));
  // The numbers that the rule stores, and what they read as with the map that was kept.
  columns.slice(0, scene.kept).forEach(([place, x]) => {
    box(x, ROWS.rule, rule.stored[place]);
    label_(ctx, short(rule.read[place]), x, ROWS.ruleRead, GREEN, 10.5, 'center');
  });

  // The map as it is saved, and the map of the practice variation with its retired class.
  say(scene.saved, `the map, saved beside the examples: ${listed(rule.two)}`, X_NOTE, ROWS.saved, GREEN);
  say(scene.practice, `practice: ${practice.answer.order.map((name) => `${name} ${practice.answer.map[name]}${practice.answer.retired.includes(name) ? ' (retired)' : ''}`).join(', ')}`, X_NOTE, ROWS.practice, AMBER);
  say(scene.practice, 'practice: a class that is retired stays in the map, so that its number is never given again', X_NOTE, 364, AMBER);

  const [verb, holder] = heldBy(practice);
  say(scene.shippedLine, `as shipped: ${shipped.wrong} of ${count} stored examples ${shipped.wrong === 1 ? 'reads' : 'read'} as another class with the numbers of week two`, X_NOTE, 386, RED);
  say(scene.ruleLine, `with the rule: ${rule.wrong} of ${count} stored examples read as another class, and the map only grew`, X_NOTE, 404, GREEN);
  say(scene.practiceLine, `practice: as shipped the next new class gets ${practice.shipped.new}${verb ? `, the number that ${holder} ${verb}` : ''}; with the retired class kept it gets ${practice.answer.new}`, X_NOTE, 422, AMBER);

  // The key.
  bar(29, 442, 9, 9, TRACK);
  label_(ctx, 'a stored number', 46, 451);
  bar(190, 446, 18, 2, RED);
  label_(ctx, 'moved, or misread, as shipped', 215, 451);
  bar(450, 446, 18, 2, GREEN);
  label_(ctx, 'kept, with the rule', 475, 451);
  bar(778, 446, 18, 2, AMBER);
  label_(ctx, 'practice', 803, 451);
}
