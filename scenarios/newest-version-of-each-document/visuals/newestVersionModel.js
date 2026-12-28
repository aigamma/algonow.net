// The lesson's animation, without a DOM: the same parts, newest, and
// newest_as_text as solution.py (and the practice answer's newest_in_force),
// run on the same documents (python/fixtures/documents.json), recorded as a
// trace, laid out on a reading-pace timeline, and turned into a drawable
// scene for any moment. Tests compare the trace with
// python/fixtures/expected-trace.json, which the Python suite derives from
// the real functions, so the picture cannot drift.

import { ease, lerp, ramp } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// parts from solution.py: a version as whole numbers, "1.10" is [1, 10].
export function parts(version) {
  return version.split('.').map((piece) => {
    if (!/^[0-9]+$/.test(piece)) throw new RangeError(`version '${version}' is not whole numbers with dots between them`);
    return Number(piece);
  });
}

// How Python compares two tuples: part by part, and the one that runs out first is the smaller.
export function laterParts(first, second) {
  for (let index = 0; index < Math.max(first.length, second.length); index += 1) {
    if (index >= first.length) return false;
    if (index >= second.length) return true;
    if (first[index] !== second[index]) return first[index] > second[index];
  }
  return false;
}

// One pass that keeps, for each document, the entry that `later` prefers; the first of two equals stays.
function keepBest(docs, later) {
  const best = new Map();
  for (const entry of docs) {
    if (!best.has(entry.doc) || later(entry.version, best.get(entry.doc).version)) best.set(entry.doc, entry);
  }
  return best;
}

// newest from solution.py: the highest version of each document, compared as numbers.
export const newest = (docs) => keepBest(docs.map((entry) => { parts(entry.version); return entry; }), (first, second) => laterParts(parts(first), parts(second)));

// newest_as_text from solution.py: what shipped, the versions compared as text.
export const newestAsText = (docs) => keepBest(docs, (first, second) => first > second);

// newest_in_force from practice_answer.py: only the versions whose date is not after today count.
export const newestInForce = (docs, dates, today) => newest(docs.filter((entry) => dates.get(`${entry.doc} ${entry.version}`) <= today));

// The steps of a comparison: pairs up to the first two that differ, with null for a side that has run out.
function steps(left, right) {
  const out = [];
  for (let index = 0; index < Math.max(left.length, right.length); index += 1) {
    const a = index < left.length ? left[index] : null;
    const b = index < right.length ? right[index] : null;
    out.push([a, b]);
    if (a !== b) break;
  }
  return out;
}

export function buildTrace(data) {
  const { docs, today } = data;
  const dates = new Map(data.from.map((entry) => [`${entry.doc} ${entry.version}`, entry.date]));
  const shipped = newestAsText(docs);
  const best = newest(docs);
  const inForce = newestInForce(docs, dates, today);
  const first = shipped.get('refunds').version;
  const second = best.get('refunds').version;
  return {
    entries: docs.map((entry) => ({ doc: entry.doc, version: entry.version, parts: parts(entry.version) })),
    documents: [...best.keys()].map((doc) => ({ doc, shipped: shipped.get(doc).version, newest: best.get(doc).version, inForce: inForce.has(doc) ? inForce.get(doc).version : null })),
    old: [...best.keys()].filter((doc) => shipped.get(doc).version !== best.get(doc).version),
    compared: { first, second, characters: steps([...first], [...second]), numbers: steps(parts(first), parts(second)),
      firstIsLaterAsText: first > second, firstIsLaterAsNumbers: laterParts(parts(first), parts(second)) },
    answers: { shipped: shipped.get('refunds').text, newest: best.get('refunds').text },
    today,
  };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The store, the comparison as
// text, the comparison as numbers, what shipped, the newest versions, the two
// answers, and the practice variation.
const DURATION = { intro: 4.2, text: 4.8, numbers: 4.6, shipped: 4.4, newest: 4.2, answers: 4.4, practice: 4.4 };

const list = (items) => (items.length > 2 ? `${items.slice(0, -1).join(', ')}, and ${items[items.length - 1]}` : items.join(' and '));

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { entries, documents, old, compared, answers, today } = trace;
  const lastChars = compared.characters[compared.characters.length - 1];
  const lastNumbers = compared.numbers[compared.numbers.length - 1];
  const waiting = documents.filter((entry) => entry.inForce !== entry.newest);
  push('intro', `${entries.length} versions of ${documents.length} documents are in the store. The index should hold one version of each document: the newest.`);
  push('text', `What shipped compares versions as text, one character after another. The first ${compared.characters.length - 1} are the same, and then ${lastChars[0]} is compared with ${lastChars[1]}. The character ${lastChars[0]} comes later, so as text ${compared.first} is the later version.`);
  push('numbers', `The worked example splits a version at its dots and makes whole numbers of the parts. Then ${lastNumbers[0]} is compared with ${lastNumbers[1]}, and as numbers ${compared.second} is the later version.`);
  push('shipped', `As shipped, ${old.length} of ${documents.length} documents are in the index with an old version: ${list(old)}.`);
  push('newest', `Compared as numbers, every document gets its newest version: ${list(documents.map((entry) => entry.newest))}.`);
  push('answers', `For a customer that is the difference between two answers. From the old version: ${answers.shipped} From the newest: ${answers.newest}`);
  push('practice', `Practice variation: a version counts only from the day it is in force. On ${today}, ${waiting.length} documents have a version that is not in force yet: ${list(waiting.map((entry) => entry.doc))}.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

// The drawable state at `elapsed` seconds: which versions, comparisons,
// choices, and lines are on show, and the caption.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf(kind) ? 1 : (beatIndex === indexOf(kind) ? ramp(local, from, duration) : 0));
  const { compared } = trace;
  // One comparison: its pairs appear one after another, each with its sign, and then what it concludes.
  // A bracket walks from pair to pair as each is looked at, and stays on the pair that decides.
  const panel = (kind, pairs, pace, whole) => ({
    scan: pairs.reduce((at, pair, index) => at + (index === 0 ? 0 : ease(state(kind, 0.3 + index * pace, 0.3))), 0),
    rest: whole.map((values) => values.slice(pairs.length)),
    pairs: pairs.map(([first, second], index) => ({ first, second, same: first === second, shown: state(kind, 0.6 + index * pace, 0.3), sign: state(kind, 0.9 + index * pace, 0.3) })),
    concluded: state(kind, 1.1 + pairs.length * pace, 0.4),
  });
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, compared,
    entries: trace.entries.map((entry, index) => ({ ...entry, shown: state('intro', 0.4 + index * 0.2, 0.3) })),
    text: panel('text', compared.characters, 0.9, [[...compared.first], [...compared.second]]),
    numbers: panel('numbers', compared.numbers, 1.1, [parts(compared.first), parts(compared.second)]),
    documents: trace.documents.map((entry, index) => ({ ...entry, old: trace.old.includes(entry.doc),
      named: state('intro', 0.3 + index * 0.3, 0.3), shippedShown: state('shipped', 0.4 + index * 0.4, 0.3), newestShown: state('newest', 0.4 + index * 0.4, 0.3), inForceShown: state('practice', 0.5 + index * 0.35, 0.3),
      fly: { shipped: state('shipped', 0.4 + index * 0.4, FLY), newest: state('newest', 0.4 + index * 0.4, FLY), inForce: state('practice', 0.5 + index * 0.35, FLY) } })),
    old: { names: trace.old, total: trace.documents.length, alpha: state('shipped', 2.6, 0.4) },
    answers: { ...trace.answers, shippedShown: state('answers', 0.5, 0.4), newestShown: state('answers', 1.8, 0.4) },
    practice: { today: trace.today, alpha: state('practice', 2.5, 0.5) },
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', LINE = '#232c40', BG = '#0d1119', CELL = '#151c2b';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c', TINT = '#b78cff';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
export const LEFT = 28, TEXT_X = 110, NUMBERS_X = 520, PANEL_Y = 74, CELL_H = 22;
export const STORE_X = 140, STORE_STEP = 62, SHIPPED_X = 430, NEWEST_X = 540, FORCE_X = 650, ROW_Y = 198, ROW_STEP = 26, CHIP_W = 56, CHIP_H = 18;
export const DROP = 10;                         // a version drops this far into its place in the store
export const FLY = 0.55;                        // seconds a picked version takes to travel from the store to its column
export const PANELS = { text: { x: TEXT_X, cell: 26 }, numbers: { x: NUMBERS_X, cell: 40 } };

function label(ctx, text, x, y, color = DIM, size = 10.5, align = 'left') {
  ctx.font = `${size}px ${MONO}`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function chip(ctx, x, y, width, text, color, filled, alpha) {
  if (alpha <= 0) return;
  ctx.globalAlpha = Math.min(1, alpha * 2);
  if (filled) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, width, CHIP_H);
  } else {
    ctx.strokeStyle = color;
    ctx.strokeRect(x + 0.5, y + 0.5, width - 1, CHIP_H - 1);
  }
  label(ctx, text, x + width / 2, y + 13, filled ? BG : color, 10.5, 'center');
  ctx.globalAlpha = 1;
}

// One comparison as two rows of cells with a sign under each pair. What comes
// after the pair that decided is drawn pale: it was never looked at.
function comparison(ctx, panel, names, x, cellWidth, color, conclusion, rest) {
  const pitch = cellWidth + 6;
  if (panel.pairs[0].shown > 0) {                         // the pair being looked at
    ctx.globalAlpha = panel.pairs[0].shown;
    ctx.strokeStyle = INK;
    ctx.strokeRect(x + panel.scan * pitch - 3.5, PANEL_Y - 3.5, cellWidth + 7, 2 * CELL_H + 13);
    ctx.globalAlpha = 1;
  }
  panel.pairs.forEach((pair, index) => {
    if (pair.shown <= 0) return;
    ctx.globalAlpha = pair.shown;
    [pair.first, pair.second].forEach((value, row) => {
      const top = PANEL_Y + row * (CELL_H + 6);
      ctx.fillStyle = CELL;
      ctx.fillRect(x + index * pitch, top, cellWidth, CELL_H);
      ctx.strokeStyle = pair.same ? LINE : color;
      ctx.strokeRect(x + index * pitch + 0.5, top + 0.5, cellWidth - 1, CELL_H - 1);
      if (value !== null) label(ctx, String(value), x + index * pitch + cellWidth / 2, top + 15, INK, 10.5, 'center');
    });
    ctx.globalAlpha = pair.sign;
    const sign = pair.same ? 'same' : (pair.first > pair.second ? 'later' : 'earlier');
    label(ctx, sign, x + index * pitch + cellWidth / 2, PANEL_Y + 2 * CELL_H + 22, pair.same ? DIM : color, 10.5, 'center');
    ctx.globalAlpha = 1;
  });
  if (panel.concluded > 0) {
    rest.forEach((values, row) => values.forEach((value, index) => {
      const left = x + (panel.pairs.length + index) * pitch;
      const top = PANEL_Y + row * (CELL_H + 6);
      ctx.globalAlpha = panel.concluded * 0.5;
      ctx.strokeStyle = DIM;
      ctx.strokeRect(left + 0.5, top + 0.5, cellWidth - 1, CELL_H - 1);
      label(ctx, String(value), left + cellWidth / 2, top + 15, DIM, 10.5, 'center');
    }));
    ctx.globalAlpha = panel.concluded;
    label(ctx, conclusion, x + (panel.pairs.length + Math.max(...rest.map((values) => values.length))) * pitch + 14, PANEL_Y + CELL_H + 7, color);
    ctx.globalAlpha = 1;
  }
  names.forEach((name, row) => label(ctx, name, x - 12, PANEL_Y + row * (CELL_H + 6) + 15, INK, 10.5, 'right'));
}

export function drawScene(ctx, scene) {
  ctx.globalAlpha = 1;
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = 'alphabetic';
  ctx.lineWidth = 1;
  const say = (alpha, text, x, y, color, size = 10.5, align = 'left') => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    label(ctx, text, x, y, color, size, align);
    ctx.globalAlpha = 1;
  };
  const { compared, documents } = scene;
  label(ctx, 'a version is numbers with dots between them, and not a text', LEFT, 30, INK, 13);

  // The two comparisons of the same two versions.
  if (scene.text.pairs[0].shown > 0) {
    say(scene.text.pairs[0].shown, 'as text, character by character', TEXT_X - 50, 62, AMBER);
    comparison(ctx, scene.text, [compared.first, compared.second], TEXT_X, 26, RED, `so ${compared.firstIsLaterAsText ? compared.first : compared.second} is later`, scene.text.rest);
  }
  if (scene.numbers.pairs[0].shown > 0) {
    say(scene.numbers.pairs[0].shown, 'as numbers, part by part', NUMBERS_X - 50, 62, GREEN);
    comparison(ctx, scene.numbers, [compared.first, compared.second], NUMBERS_X, 40, GREEN, `so ${compared.firstIsLaterAsNumbers ? compared.first : compared.second} is later`, scene.numbers.rest);
  }

  // The store, and the version of each document that each rule puts into the index.
  label(ctx, 'document', LEFT, 186);
  label(ctx, 'versions in the store', STORE_X, 186);
  say(documents[0].shippedShown, 'as shipped', SHIPPED_X, 186, AMBER);
  say(documents[0].newestShown, 'newest', NEWEST_X, 186, GREEN);
  say(documents[0].inForceShown, `in force on ${scene.practice.today}`, FORCE_X, 186, TINT);
  documents.forEach((entry, row) => {
    const y = ROW_Y + row * ROW_STEP;
    say(entry.named, entry.doc, LEFT, y + 13, INK);
    const stored = scene.entries.filter((version) => version.doc === entry.doc);
    stored.forEach((version, index) => chip(ctx, STORE_X + index * STORE_STEP, y - DROP * (1 - ease(version.shown)), CHIP_W, version.version, DIM, false, version.shown));
    // The version each rule picks is copied out of the store into its column, along the row.
    const from = (version) => STORE_X + stored.findIndex((item) => item.version === version) * STORE_STEP;
    chip(ctx, lerp(from(entry.shipped), SHIPPED_X, ease(entry.fly.shipped)), y, CHIP_W, entry.shipped, entry.old ? RED : AMBER, true, entry.shippedShown);
    chip(ctx, lerp(from(entry.newest), NEWEST_X, ease(entry.fly.newest)), y, CHIP_W, entry.newest, GREEN, true, entry.newestShown);
    if (entry.inForce === null) say(entry.inForceShown, 'none yet', FORCE_X, y + 13, TINT);
    else chip(ctx, lerp(from(entry.inForce), FORCE_X, ease(entry.fly.inForce)), y, CHIP_W, entry.inForce, TINT, entry.inForce !== entry.newest, entry.inForceShown);
  });

  // What it means for the index, and for an answer.
  const { old, answers, practice } = scene;
  say(old.alpha, `as shipped, ${old.names.length} of ${old.total} documents are in the index with an old version`, LEFT, 346, AMBER);
  say(answers.shippedShown, 'refunds, as shipped:', LEFT, 368, RED);
  say(answers.shippedShown, answers.shipped, 180, 368, RED);
  say(answers.newestShown, 'refunds, newest:', LEFT, 386, GREEN);
  say(answers.newestShown, answers.newest, 180, 386, GREEN);
  say(practice.alpha, 'practice: a version counts only from the day it is in force, so the newest is not always the one to use', LEFT, 412, AMBER);

  // The key.
  ctx.fillStyle = AMBER; ctx.fillRect(LEFT, 448, 24, 14);
  label(ctx, 'as shipped', LEFT + 32, 459);
  ctx.fillStyle = RED; ctx.fillRect(150, 448, 24, 14);
  label(ctx, 'an old version', 182, 459);
  ctx.fillStyle = GREEN; ctx.fillRect(300, 448, 24, 14);
  label(ctx, 'the newest', 332, 459);
  ctx.fillStyle = TINT; ctx.fillRect(424, 448, 24, 14);
  label(ctx, 'in force, where that is not the newest', 456, 459);
  ctx.globalAlpha = 1;
}
