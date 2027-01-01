// The lesson's animation, without a DOM: the same by_place, by_name and top
// as solution.py (and the by_name of the practice answer), run on the same
// input (python/fixtures/rows.json), recorded as a trace, laid out on a
// reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which
// the Python suite derives from the real functions, so the picture cannot
// drift.

import { ease, away, ringsFor, drawRings } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// An error with the name that Python gives it.
const named = (name, message) => { const error = new Error(message); error.name = name; return error; };
// by_place: as shipped, the shares of a row are paired with the classes of the training code place by place. As
// in Python, the pairing stops at the shorter list, a class that is named twice keeps its last share, and a class
// that got no share is given none.
export function byPlace(row, classes) {
  const paired = new Map();
  classes.forEach((name, place) => { if (place < row.shares.length) paired.set(name, row.shares[place]); });
  return classes.map((name) => (paired.has(name) ? paired.get(name) : 0));
}
// by_name: the shares of a row under their own names, in the order of the training code. With a table of old
// names, as the answer of the practice variation has it, an old name is read as its new one before anything is
// asked of it. A name that the training code lacks, or that the row has twice, is refused, and after the pairs
// that there are, so is a name or a share too many.
export function byName(row, classes, renamed = {}) {
  const said = new Map();
  for (let place = 0; place < Math.min(row.classes.length, row.shares.length); place += 1) {
    const name = Object.hasOwn(renamed, row.classes[place]) ? renamed[row.classes[place]] : row.classes[place];
    if (!classes.includes(name)) throw named('ValueError', `the row names the class ${name}, which the training code lacks`);
    if (said.has(name)) throw named('ValueError', `the row names the class ${name} twice`);
    said.set(name, row.shares[place]);
  }
  if (row.classes.length !== row.shares.length) throw named('ValueError', 'the row has a name or a share too many');
  return classes.map((name) => (said.has(name) ? said.get(name) : 0));
}
// top: the class with the largest share, and that share; of equal shares the first. As in Python, no shares have
// no largest one, and a share without a class has no name.
export function top(shares, classes) {
  if (shares.length === 0) throw named('ValueError', 'no shares');
  const place = shares.indexOf(Math.max(...shares));
  if (place >= classes.length) throw named('IndexError', `no class ${place} among ${classes.length}`);
  return [classes[place], shares[place]];
}
const lengthOf = (text) => [...text].length;
const isName = (name) => typeof name === 'string' && lengthOf(name) >= 1 && lengthOf(name) <= ROOM.name && !name.includes(' ');
const isRow = (row, classes) => typeof row.text === 'string' && lengthOf(row.text) >= 1 && lengthOf(row.text) <= ROOM.text && row.classes.length >= 1 && row.classes.length <= classes.length && row.classes.every(isName)
  && row.shares.length === row.classes.length && row.shares.every((share) => typeof share === 'number' && share >= 0) && row.shares.reduce((total, share) => total + share, 0) <= 1 + 1e-9;

// The room of the picture: two to five classes with names of eight characters at most without a space; two to
// four rows, each with a text of 36 characters at most, a name for every share, and shares that add up to one at
// most; and a row of the practice variation with one old name, which the worked example refuses and the answer
// reads.
export const ROOM = { classes: [2, 5], name: 8, rows: [2, 4], text: 36 };

const kept = (value) => Math.round(value * 1e9) / 1e9;

export function buildTrace(data) {
  const { classes, rows, practice } = data;
  if (classes.length < ROOM.classes[0] || classes.length > ROOM.classes[1] || !classes.every(isName) || new Set(classes).size !== classes.length) throw named('ValueError', `${ROOM.classes[0]} to ${ROOM.classes[1]} classes, each once, with names of ${ROOM.name} characters at most without a space`);
  if (rows.length < ROOM.rows[0] || rows.length > ROOM.rows[1] || ![...rows, practice.row].every((row) => isRow(row, classes))) {
    throw named('ValueError', `${ROOM.rows[0]} to ${ROOM.rows[1]} rows and one for the practice variation, each with a text of ${ROOM.text} characters at most, a name for every share, no more names than the training code has classes, and shares that add up to one at most`);
  }
  let wrong = 0;
  let fixed = 0;
  const traced = rows.map((row) => {
    const told = top(row.shares, row.classes);
    const old = byPlace(row, classes);
    const fresh = byName(row, classes);
    wrong += top(old, classes)[0] !== told[0] ? 1 : 0;
    fixed += top(fresh, classes)[0] === told[0] ? 1 : 0;
    return { text: row.text, classes: row.classes, shares: row.shares, told, shipped: { target: old, top: top(old, classes), sum: kept(old.reduce((total, share) => total + share, 0)) }, rule: { target: fresh, top: top(fresh, classes) } };
  });
  let shipped;
  try { shipped = byName(practice.row, classes); } catch (error) { shipped = { error: error.name }; }
  if (Array.isArray(shipped) || practice.row.classes.filter((name) => Object.hasOwn(practice.renamed, name)).length !== 1) throw named('ValueError', 'the picture tells of a row with one old name, which the worked example refuses and the answer reads');
  const answer = byName(practice.row, classes, practice.renamed);
  return { classes, rows: traced, wrong, fixed, practice: { renamed: practice.renamed, row: { text: practice.row.text, classes: practice.row.classes, shares: practice.row.shares }, shipped, answer: { target: answer, top: top(answer, classes) } } };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The rows, the reading by place, the rows that it gets wrong, the
// first half of the rows read by name, the second half, the two results, and the practice variation.
const DURATION = { rows: 4.2, place: 4.2, wrong: 4.4, first: 4.4, second: 4.4, both: 4.2, practice: 4.2 };
// Items in a row: the last after "and", and commas between those before it.
export const joined = (items) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`);
// A class and its share as the lesson prints them: returns 0.90.
export const verdict = (pair) => `${pair[0]} ${pair[1].toFixed(2)}`;
// The rows that teach another class by place than the teacher named, as places.
export const misread = (trace) => trace.rows.map((row, place) => place).filter((place) => trace.rows[place].shipped.top[0] !== trace.rows[place].told[0]);
// How many of the rows are read by name in the first of the two steps of the rule: the first half, rounded up.
export const half = (trace) => Math.ceil(trace.rows.length / 2);
// The lowest sum of the shares of a row when it is read by place.
export const lowest = (trace) => Math.min(...trace.rows.map((row) => row.shipped.sum));
// The old name that the row of the practice variation has, with its new name: misc for other.
export const oldName = (trace) => { const name = trace.practice.row.classes.find((one) => Object.hasOwn(trace.practice.renamed, one)); return `${name} for ${trace.practice.renamed[name]}`; };
// What the rows from one place up to another are told to teach, one way: "where is my parcel" teaches returns 0.90.
export const taught = (trace, way, from, to) => joined(trace.rows.slice(from, to).map((row) => `"${row.text}" teaches ${verdict(row[way].top)}`));
// The lines of the results and of the practice variation, each as its words in parts, so that a ring can name the
// part it closes around and the words before it in its line.
const oldWords = (trace) => ['as shipped: another class than the teacher named in ', `${misread(trace).length} of ${trace.rows.length}`, ' rows, and no row adds up to less than ', lowest(trace).toFixed(2)];
const newWords = (trace) => ['with the rule: the class that the teacher named in ', `${trace.fixed} of ${trace.rows.length}`, ' rows'];
const refusedWords = (trace) => [`practice: "${trace.practice.row.text}" still says `, oldName(trace), '; as shipped the row is ', 'refused'];
const answerWords = (trace) => ['practice: with the answer it teaches ', verdict(trace.practice.answer.top)];

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const size = trace.rows.length;
  const wrong = misread(trace);
  push('rows', `${size} rows that a teacher wrote: a text, the names of its classes, and a share for each name. The training code has ${trace.classes.length} classes of its own, in its own order: ${joined(trace.classes)}.`);
  push('place', `As shipped the training code takes the shares by place: the first share for its first class, and so on, whatever name the row has for it. ${taught(trace, 'shipped', 0, size)}.`);
  push('wrong', `That is another class than the teacher named, in ${wrong.length} of ${size} rows: ${joined(wrong.map((place) => `"${trace.rows[place].text}", where the teacher named ${trace.rows[place].told[0]}`))}. No row adds up to less than ${lowest(trace).toFixed(2)}, so no sum shows it.`);
  push('first', `The rule takes each share by its name. ${taught(trace, 'rule', 0, half(trace))}. A class that the row does not have gets nothing.`);
  push('second', `The same for the rest: ${taught(trace, 'rule', half(trace), size)}. The order in which a row was written does not matter any more.`);
  push('both', `Read by place: another class than the teacher named, in ${wrong.length} of ${size} rows. Read by name: the class that the teacher named, in ${trace.fixed} of ${size}, and a name that the training code lacks is refused in place of being read as something else.`);
  push('practice', `Practice variation: the row "${trace.practice.row.text}" still says ${oldName(trace)}. As shipped it is refused; with the answer, which reads an old name under its new one, it teaches ${verdict(trace.practice.answer.top)}.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ramp = (t, from, duration) => clamp01((t - from) / duration);

// A band for each row. At its left the text of the row and what it teaches both ways; at its right a place for
// each class of the training code, with the names that the row has above its shares. The shares stand as bars: as
// the row wrote them, which is where the reading by place takes them from, and under them where the reading by
// name puts them, each bar on its way from its place to the class of its name.
export const X_NOTE = 28;
export const BANDS = { top: 92, high: 58, text: 12, shipped: 28, rule: 44, names: 12, old: 18, fresh: 34, bar: 8, wide: 100, left: 300, pitch: 112, head: 78, mark: 14, markTop: 20, markSize: 8 };
export const slotX = (place) => BANDS.left + BANDS.pitch * place;
export const bandTop = (row) => BANDS.top + BANDS.high * row;

// The drawable state at `elapsed` seconds: how many rows are there, how many are read by place, how far the bars
// of each row have come on their way to their names, how much of each fading part is drawn, and the caption.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf_ = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf_(kind) ? 1 : (beatIndex === indexOf_(kind) ? ramp(local, from, duration) : 0));
  const first = half(trace);
  // Rings close where the captions point: in white around the classes of the training code once every row stands; in
  // white around what each row teaches as shipped, in the order of the rows, each after its row is read; in red around
  // what each row that is read wrong teaches as shipped, and then in white around the name that the teacher gave its
  // largest share, and in white around the lowest sum once the result says it; in green around what each row teaches
  // with the rule once its shares have arrived; in red and then in green around the counts of the two results; and, in
  // the practice variation, in amber around the old name, in red around the word refused, and in green around what the
  // row teaches with the answer. Every ring is gone before its step ends. A ring names its text, where its line
  // begins, and the words before it in that line, or where the last text that it closes around begins, and the
  // drawing sizes it.
  const [rings, ring] = ringsFor(beat.kind, local);
  const around = (text, x, y, before = '', to = undefined) => ({ text: String(text), x, y, before, to });
  const inTurn = (list, of, from, spread, each) => list.forEach((item, order) => ring(...each(item), of, from + (spread * order) / Math.max(1, list.length - 1)));
  const places = trace.rows.map((row, place) => place), wrong = misread(trace), last = trace.classes.length - 1;
  const shippedAt = (place) => around(`as shipped: ${verdict(trace.rows[place].shipped.top)}`, X_NOTE, bandTop(place) + BANDS.shipped);
  const [o0, o1, o2, o3] = oldWords(trace), [n0, n1] = newWords(trace), [r0, r1, r2, r3] = refusedWords(trace), [a0, a1] = answerWords(trace);
  ring(around(trace.classes[last], slotX(0), BANDS.head, '', slotX(last)), INK, 'rows', 3.1);
  inTurn(places, 'place', 2.6, 0.6, (place) => [shippedAt(place), INK]);
  inTurn(wrong, 'wrong', 1.0, 0.6, (place) => [shippedAt(place), RED]);
  inTurn(wrong, 'wrong', 1.3, 0.6, (place) => { const row = trace.rows[place], slot = row.shares.indexOf(Math.max(...row.shares)); return [around(row.classes[slot], slotX(slot), bandTop(place) + BANDS.names), INK]; });
  ring(around(o3, X_NOTE, 386, o0 + o1 + o2), INK, 'wrong', 2.6);
  places.forEach((place) => ring(around(`the rule: ${verdict(trace.rows[place].rule.top)}`, X_NOTE, bandTop(place) + BANDS.rule), GREEN, place < first ? 'first' : 'second', 1.85 + 1.7 * (place < first ? place : place - first)));
  ring(around(o1, X_NOTE, 386, o0), RED, 'both', 1.2);
  ring(around(n1, X_NOTE, 404, n0), GREEN, 'both', 1.8);
  ring(around(r1, X_NOTE, 342, r0), AMBER, 'practice', 1.2);
  ring(around(r3, X_NOTE, 342, r0 + r1 + r2), RED, 'practice', 1.6);
  ring(around(a1, X_NOTE, 364, a0), GREEN, 'practice', 2.0);
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace,
    shown: Math.ceil(state('rows', 0.45, 2.4) * trace.rows.length),
    read: Math.ceil(state('place', 0.45, 2.4) * trace.rows.length),
    marks: state('wrong', 0.4, 0.5),
    oldResult: state('wrong', 1.6, 0.5),
    moved: trace.rows.map((row, place) => (place < first ? state('first', 0.45 + 1.7 * place, 1.3) : state('second', 0.45 + 1.7 * (place - first), 1.3))),
    newResult: state('both', 0.4, 0.5),
    practiceLine: state('practice', 0.4, 0.5),
    practiceResult: state('practice', 2.6, 0.5),
    // In motion: the rings; how far the rows have come and have been read, counted in rows; and how far what each row
    // teaches with the rule has faded in, over 0.3 seconds from the moment its shares arrive.
    motion: { rings, coming: state('rows', 0.45, 2.4) * trace.rows.length, reading: state('place', 0.45, 2.4) * trace.rows.length,
      telling: trace.rows.map((row, place) => (place < first ? state('first', 1.75 + 1.7 * place, 0.3) : state('second', 1.75 + 1.7 * (place - first), 0.3))) },
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', TRACK = '#33405c';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';

// A text's width: measured by the canvas where it can measure, and at 0.6 em of its 10.5 px a character where it
// cannot.
export const CHAR = 6.3;
export const widthOf = (ctx, text) => ctx.measureText(text)?.width ?? lengthOf(text) * CHAR;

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
  const faded = (alpha, draw) => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    draw();
    ctx.globalAlpha = 1;
  };
  const say = (alpha, text, x, y, color) => faded(alpha, () => label_(ctx, text, x, y, color));
  const bar = (x, y, wide, high, color) => { ctx.fillStyle = color; ctx.fillRect(x, y, wide, high); };
  const { trace } = scene;
  const size = trace.rows.length;
  const wrong = misread(trace);
  label_(ctx, `rows that teach another class than the teacher named: ${wrong.length} of ${size} by place, ${size - trace.fixed} by name`, X_NOTE, 30, INK, 13);
  label_(ctx, 'a row has the names of its classes and a share for each; the training code has its own list, in its own order', X_NOTE, 50, DIM);

  // The classes of the training code, each over its place.
  label_(ctx, 'the training code:', X_NOTE, BANDS.head);
  trace.classes.forEach((name, place) => label_(ctx, name, slotX(place), BANDS.head, INK));

  // The rows, as far as they have come: the text, the names that the row has, and its shares as it wrote them, in
  // red once the row is read by place, with what it then teaches.
  // In motion a row fades and rises 8 px into its band as it comes, its shares growing with an ease; read by place,
  // red grows over its shares with an ease, and what it then teaches fades and rises in; the marks rise in; the shares
  // by name move with an ease; what a row teaches with the rule fades and rises in once its shares have arrived; and
  // the lines of the results and of the practice variation rise in. At rest nothing rises and nothing grows with an
  // ease: the rows, the red over them and what they teach stand whole at once, the marks and the lines fade in where
  // they stand, and a share by name moves at an even pace.
  const m = scene.motion, lift = (p) => (m ? away(p) : 0), grown = (p) => (m ? ease(p) : 1);
  const rise = (alpha, text, x, y, color) => say(alpha, text, x, y + lift(alpha), color);
  trace.rows.slice(0, scene.shown).forEach((row, place) => {
    const come = m ? clamp01(m.coming - place) : 1, read = place < scene.read ? (m ? clamp01(m.reading - place) : 1) : 0;
    const y = bandTop(place) + lift(come);
    faded(come, () => {
      label_(ctx, row.text, X_NOTE, y + BANDS.text, INK);
      row.classes.forEach((name, slot) => label_(ctx, name, slotX(slot), y + BANDS.names));
    });
    row.shares.forEach((share, slot) => {
      if (read < 1) bar(slotX(slot), y + BANDS.old, BANDS.wide * share * grown(come), BANDS.bar, TRACK);
      if (read > 0) bar(slotX(slot), y + BANDS.old, BANDS.wide * share * grown(read), BANDS.bar, RED);
    });
    if (read > 0) rise(read, `as shipped: ${verdict(row.shipped.top)}`, X_NOTE, bandTop(place) + BANDS.shipped, RED);
  });
  faded(scene.marks, () => wrong.forEach((place) => bar(BANDS.mark, bandTop(place) + BANDS.markTop + lift(scene.marks), BANDS.markSize, BANDS.markSize, RED)));

  // The reading by name: each share on its way from its place to the class of its name, and what the row teaches
  // once every share has arrived.
  trace.rows.forEach((row, place) => {
    const gone = scene.moved[place];
    if (!(gone > 0)) return;
    const y = bandTop(place);
    row.shares.forEach((share, slot) => {
      const from = slotX(slot);
      bar(from + (slotX(trace.classes.indexOf(row.classes[slot])) - from) * (m ? ease(gone) : gone), y + BANDS.fresh, BANDS.wide * share, BANDS.bar, GREEN);
    });
    if (gone >= 1) rise(m ? m.telling[place] : 1, `the rule: ${verdict(row.rule.top)}`, X_NOTE, y + BANDS.rule, GREEN);
  });

  // The practice variation, and the three results.
  rise(scene.practiceLine, refusedWords(trace).join(''), X_NOTE, 342, AMBER);
  rise(scene.practiceLine, answerWords(trace).join(''), X_NOTE, 364, AMBER);
  rise(scene.oldResult, oldWords(trace).join(''), X_NOTE, 386, RED);
  rise(scene.newResult, newWords(trace).join(''), X_NOTE, 404, GREEN);
  rise(scene.practiceResult, 'practice: an old name of a class is read under its new name', X_NOTE, 422, AMBER);

  // The key.
  bar(30, 446, 18, 2, RED);
  label_(ctx, 'as shipped: the shares by place', 55, 451);
  bar(330, 446, 18, 2, GREEN);
  label_(ctx, 'the rule: each share by its name', 355, 451);
  bar(778, 446, 18, 2, AMBER);
  label_(ctx, 'practice', 803, 451);
  // The rings of the scene, over everything: 3 px around what they close around, from 11 px over the foot of its text
  // to 3 px under it, from where the words before it in its line end to where its last text ends.
  if (m) {
    ctx.font = `10.5px ${MONO}`;
    drawRings(ctx, m.rings, (each) => { const left = each.x + widthOf(ctx, each.before), right = (each.to ?? left) + widthOf(ctx, each.text); return [left - 3, each.y - 11, right - left + 6, 14]; });
  }
}
