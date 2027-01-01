// The lesson's animation, without a DOM: the same teacher, key_shipped,
// key_complete, label_all, and stale as solution.py (and the two text keys of
// the practice file), run on the same prompts (python/fixtures/prompts.json),
// recorded as a trace, laid out on a reading-pace timeline, and turned into a
// drawable scene for any moment. Tests compare the trace with
// python/fixtures/expected-trace.json, which the Python suite derives from the
// real functions, so the picture cannot drift. After each rest the figure
// replays two further sets of prompts, and buildTrace refuses any input it
// cannot draw truthfully.

import { along, clamp01, ease, ramp } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// teacher: a stand-in with fixed rules; every call is added to `calls`.
export function teacher(model, instruction, prompt, calls) {
  calls.push([model, prompt]);
  if (prompt.includes('refund') && instruction.includes('refund')) return 'refund';
  if (prompt.includes('refund') || prompt.includes('invoice') || prompt.includes('charge')) return 'billing';
  if (prompt.includes('log in') && model === 'teacher-v2') return 'account';
  if (prompt.includes('down') || prompt.includes('error') || prompt.includes('log in')) return 'outage';
  return 'account';
}

// key_shipped: the prompt alone.
export const keyShipped = (model, instruction, prompt) => prompt;
// key_complete: everything that shapes the answer. Python makes a tuple of the three; a Map compares
// arrays by identity, so here the three are written as one text in which no part can run into the next.
export const keyComplete = (model, instruction, prompt) => JSON.stringify([model, instruction, prompt]);

// label_all: a label for every prompt, from the cache when its key is there, and from the teacher when it is not.
export function labelAll(prompts, model, instruction, cache, makeKey, calls) {
  const labels = [];
  for (const prompt of prompts) {
    const key = makeKey(model, instruction, prompt);
    if (!cache.has(key)) cache.set(key, teacher(model, instruction, prompt, calls));
    labels.push(cache.get(key));
  }
  return labels;
}

// The places of the labels that are not what this teacher gives with this instruction, asked directly.
export function stalePlaces(labels, model, instruction, prompts) {
  const places = [];
  for (let place = 0; place < prompts.length; place += 1) if (labels[place] !== teacher(model, instruction, prompts[place], [])) places.push(place);
  return places;
}

// The two text keys of the practice file: the parts one after another, and the parts as a JSON list.
export const textKeyShipped = (model, instruction, prompt) => model + instruction + prompt;
export const textKey = (model, instruction, prompt) => `[${[model, instruction, prompt].map((part) => JSON.stringify(part)).join(', ')}]`;

// ------------------------------------------------------------------ limits

// The figure draws any twelve prompts whose four runs it can tell truthfully and whose picture fits: the lesson's own
// and two further sets (python/fixtures/alternate-inputs.json), which it replays after each rest. Anything else is
// refused here, with the first limit it breaks, and the Python suite mirrors every limit in the same order.
export const PREFIX = 'these prompts cannot be drawn truthfully: ';
export const FIELDS = ['old', 'new', 'runs', 'prompts'];
// The title counts twelve prompts.
export const COUNT = 12;
// The captions count the stale labels as several.
export const SEVERAL = 2;
// The note of each stale label leaves the teacher 0.4 s after the one before, from 0.6 s into its step, and travels for
// 0.8 s: the fifth arrives at 3.0 s, before the line as shipped begins at 3.2 s, and a sixth would arrive at 3.4 s.
export const MOST_STALE = 5;
// A prompt is written from 28 px: 36 characters of 6.3 px, 0.6 em, end at 254.8 px, 1.2 px short of the cursor that walks
// down the column of what shipped, at 256, and 37 would reach 261.1.
export const LONGEST = 36;
// The teacher box writes the name of the teacher from 8 px into it, and the new name slides in from 24 px: 16 and 13
// characters end at 878.8 and 875.9 px, inside the right edge of the box at 882, and one more would run past it.
export const NAMES = [16, 13];

const cannotDraw = (reason) => { throw new RangeError(PREFIX + reason); };
const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const keyed = (value, keys) => isRecord(value) && Object.keys(value).length === keys.length && keys.every((name) => Object.hasOwn(value, name));
const shown = (value) => (typeof value === 'number' ? String(value) : (JSON.stringify(value) ?? String(value)));
const listed = (value) => (Array.isArray(value) ? `a list of ${value.length}` : shown(value));
// A text the figure can write and measure: one or more characters from the space to the tilde, each 0.6 em wide.
const isText = (value) => typeof value === 'string' && /^[\x20-\x7e]+$/.test(value);
const isRun = (run) => Array.isArray(run) && run.length === 2 && run.every((part) => typeof part === 'string');
const sameRun = (one, other) => one[0] === other[0] && one[1] === other[1];

function refuseInput(data) {
  if (!keyed(data, FIELDS)) cannotDraw('the input holds exactly old, new, runs and prompts');
  const { old, new: fresh, runs, prompts } = data;
  if (!(typeof old === 'string' && typeof fresh === 'string' && old !== fresh)) {
    cannotDraw(`the instructions are ${shown(old)} and ${shown(fresh)}: two different texts, as the caption says that the new teacher comes with a new instruction`);
  }
  if (!(Array.isArray(runs) && runs.length === 4 && runs.every(isRun) && sameRun(runs[1], runs[0]) && sameRun(runs[3], runs[2]) && runs[0][1] === old && runs[2][1] === fresh)) {
    cannotDraw(`the runs are ${shown(runs)}: four, each a teacher and an instruction, run 1 with the old instruction and run 3 with the new one, and run 2 and run 4 the runs before them again, as the captions tell run 2 as run 1 repeated and run 4 as run 3 repeated, and the columns name the instruction of run 1 old and that of run 3 new`);
  }
  const [[first], , [second]] = runs;
  if (!(isText(first) && first.length <= NAMES[0] && isText(second) && second.length <= NAMES[1] && first !== second)) {
    cannotDraw(`the teachers are ${shown(first)} and ${shown(second)}: two different names of printable ASCII characters, from the space to the tilde, the first of at most ${NAMES[0]} and the second of at most ${NAMES[1]}, as the caption says that the teacher becomes the second, and the teacher box writes each name from 8 px into it, the second sliding in from 24 px, so that ${NAMES[0]} and ${NAMES[1]} characters end at 878.8 and 875.9 px, inside its right edge at 882`);
  }
  if (!(Array.isArray(prompts) && prompts.length === COUNT)) cannotDraw(`the prompts are ${listed(prompts)}: a list of ${COUNT}, as the title counts twelve prompts`);
  const odd = prompts.findIndex((prompt) => !(isText(prompt) && prompt.length <= LONGEST));
  if (odd >= 0) {
    cannotDraw(`prompt ${odd + 1} is ${shown(prompts[odd])}: a text of 1 to ${LONGEST} printable ASCII characters, from the space to the tilde, as a prompt is written in one line from 28 px, and ${LONGEST} characters end at 254.8 px, 1.2 px short of the cursor that walks down the column of what shipped, at 256`);
  }
  const twice = prompts.findIndex((prompt, place) => prompts.indexOf(prompt) !== place);
  if (twice >= 0) {
    cannotDraw(`prompt ${twice + 1} is prompt ${prompts.indexOf(prompts[twice]) + 1} again: ${COUNT} different prompts, as the caption says that run 1 asks for all ${COUNT} labels, and a prompt that came twice would be found in the cache the second time`);
  }
  const stale = prompts.filter((prompt) => teacher(first, old, prompt, []) !== teacher(second, fresh, prompt, [])).length;
  if (!(stale >= SEVERAL && stale <= MOST_STALE)) {
    cannotDraw(`the new teacher gives another label for ${stale} of the ${COUNT}: ${SEVERAL} to ${MOST_STALE}, as the captions count the stale labels as several, and the note of each comes 0.4 s after the one before from 0.6 s into its step and travels for 0.8 s, so that the fifth arrives at 3.0 s, before the line as shipped begins at 3.2 s, and a sixth would arrive at 3.4 s`);
  }
}

export function buildTrace(data) {
  refuseInput(data);
  return traceOf(data);
}

function traceOf(data) {
  const { prompts, runs } = data;
  const oldCache = new Map();
  const newCache = new Map();
  const rows = runs.map(([model, instruction]) => {
    const oldCalls = [];
    const newCalls = [];
    const old = labelAll(prompts, model, instruction, oldCache, keyShipped, oldCalls);
    const now = labelAll(prompts, model, instruction, newCache, keyComplete, newCalls);
    return { model, instruction: instruction === data.new ? 'new' : 'old',
      shipped: { calls: oldCalls.length, labels: old, stale: stalePlaces(old, model, instruction, prompts) },
      rule: { calls: newCalls.length, labels: now, stale: stalePlaces(now, model, instruction, prompts) } };
  });
  const keys = new Set();
  for (const [model, instruction] of [runs[0], runs[runs.length - 1]]) for (const prompt of prompts) keys.add(textKey(model, instruction, prompt));
  return {
    prompts,
    runs: rows,
    cache: { shipped: oldCache.size, rule: newCache.size },
    calls: { shipped: rows.reduce((sum, row) => sum + row.shipped.calls, 0), rule: rows.reduce((sum, row) => sum + row.rule.calls, 0) },
    practice: { shared: textKeyShipped('m', 'ab', 'c'), keys: keys.size },
  };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The prompts, the first run and
// its repeat, the change of teacher as shipped, the labels that are stale,
// the same change with the rule, the totals, and the practice variation.
const DURATION = { intro: 4.2, first: 4.6, changed: 4.4, stale: 4.6, rule: 4.6, totals: 4.2, practice: 4.4 };

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const [one, two, three, four] = trace.runs;
  const count = trace.prompts.length;
  push('intro', `${count} prompts to label. A cache keeps every label, so that a run that is repeated does not pay for the same labels twice.`);
  push('first', `Run 1 asks ${one.model} for all ${one.shipped.calls} labels, both ways. Run 2 asks for ${two.shipped.calls}: every label comes out of the cache.`);
  push('changed', `Then the teacher becomes ${three.model}, with a new instruction. As shipped the key is the prompt alone, so all ${count} are found, and run 3 makes ${three.shipped.calls} calls.`);
  push('stale', `Asked directly, the new teacher gives another label for ${three.shipped.stale.length} of the ${count}. Those ${three.shipped.stale.length} labels in the new set are the old teacher's.`);
  push('rule', `With the rule the key holds the teacher and the instruction too. Nothing is found under the new ones, so run 3 makes ${three.rule.calls} calls, and run 4 makes ${four.rule.calls}.`);
  push('totals', `In all: ${trace.calls.shipped} calls and ${three.shipped.stale.length} stale labels as shipped, ${trace.calls.rule} calls and ${four.rule.stale.length} stale labels with the rule. The cache holds ${trace.cache.shipped} labels, or ${trace.cache.rule}.`);
  push('practice', `Practice variation: a key of text for a cache in a file. Written one after another, two requests share the key ${trace.practice.shared}; as a JSON list, ${trace.practice.keys} requests have ${trace.practice.keys} keys.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

// Every call to a teacher is a label that travels: out of the teacher box at the bottom right, up the lane at the
// right edge to the row of its prompt, and left along that row into its cell. A label that the cache already holds
// is found by a cursor that walks down the column, and nothing travels. So the labels that fly are the calls of the
// trace, one for one: twelve into each cache in run 1, none in run 2, none as shipped in run 3, twelve into the
// second column of the rule, and none in run 4.
export const LEFT = 28, ROW_TOP = 100, ROW = 19, CELL_WIDTH = 104;
export const COLUMN = { shipped: 262, note: 374, first: 500, second: 640 };
export const rowY = (place) => ROW_TOP + place * ROW;
export const TEACHER = { x: 770, y: 344, w: 112, h: 66 };
export const LANE_X = TEACHER.x + 4;                    // where a label rises from the teacher to its row
export const OUT_Y = TEACHER.y + 4;                     // a label leaves the box from its top, above its words
export const PANEL = { x: 774, calls: 112, stale: 164, kept: 216, unit: 4, bar: 10 };
export const FLY = { gap: 0.15, duration: 0.8 };        // labels leave a box 0.15 s apart and arrive 0.8 s later
// The way of a label from the teacher to a cell (x, the left edge of the cell, and the row of the prompt), at progress p.
export const handOver = (x, place, p) => along([{ x: LANE_X, y: OUT_Y }, { x: LANE_X, y: rowY(place) + 2 }, { x, y: rowY(place) + 2 }], p);
// The way of the new teacher's label for a stale prompt, to the place of the note beside the cell that shipped.
export const noteWay = (place, p) => along([{ x: LANE_X, y: OUT_Y + 11 }, { x: LANE_X, y: rowY(place) + 13 }, { x: COLUMN.note, y: rowY(place) + 13 }], p);


// Which prompts each run asks the teacher for, cache by cache: the same labelAll as the trace, with its calls kept.
// The labels that fly are these, and no others.
export function askedPlaces(data) {
  const caches = { shipped: new Map(), rule: new Map() };
  return data.runs.map(([model, instruction]) => {
    const asked = {};
    for (const [side, makeKey] of [['shipped', keyShipped], ['rule', keyComplete]]) {
      const calls = [];
      labelAll(data.prompts, model, instruction, caches[side], makeKey, calls);
      asked[side] = calls.map(([, prompt]) => data.prompts.indexOf(prompt));
    }
    return asked;
  });
}

// The drawable state at `elapsed` seconds.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf(kind) ? 1 : (beatIndex === indexOf(kind) ? ramp(local, from, duration) : 0));
  // The progress of the index-th of several motions of one step.
  const each = (kind, from, index, gap, duration) => state(kind, from + index * gap, duration);
  const count = trace.prompts.length;
  const [one, two, three, four] = trace.runs;
  const asked = askedPlaces(data);
  // A flight for every call: run 1 asks for labels in both caches, and run 3 with the rule asks the new teacher. The
  // progress of each prompt's flight, by the order of the calls; a prompt that is not asked has no flight (-1).
  const flights = (list, kind, from) => Array.from({ length: count }, (_, place) => (list.includes(place) ? each(kind, from, list.indexOf(place), FLY.gap, FLY.duration) : -1));
  const firstShipped = flights(asked[0].shipped, 'first', 0.5);
  const firstRun = flights(asked[0].rule, 'first', 0.5);
  const ruleRun = flights(asked[2].rule, 'rule', 0.9);
  // The new teacher's label for each stale prompt travels to the place beside the label that shipped.
  const notes = three.shipped.stale.map((place, turn) => each('stale', 0.6, turn, 0.4, FLY.duration));
  // Runs that find every label: a cursor walks down the column, one row after another.
  const walk = (kind, from, duration) => { const p = state(kind, from, duration); return p > 0 && p < 1 ? p * count : null; };
  const cursors = [];
  const second = walk('first', 3.25, 1.2);                                // run 2, both caches
  if (second !== null) cursors.push([COLUMN.shipped, second], [COLUMN.first, second]);
  const looking = walk('changed', 0.8, 1.8);                               // run 3 as shipped
  if (looking !== null) cursors.push([COLUMN.shipped, looking]);
  const fourth = walk('rule', 3.5, 1.0);                                   // run 4, both ways
  if (fourth !== null) cursors.push([COLUMN.shipped, fourth], [COLUMN.second, fourth]);
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, prompts: trace.prompts, runs: trace.runs, cache: trace.cache, calls: trace.calls, practice: trace.practice,
    old: one.shipped.labels, fresh: three.rule.labels, staleRows: three.shipped.stale, models: [one.model, three.model], instructions: [one.instruction, three.instruction],
    listed: state('intro', 0.4, 1.6) * count,
    asked, firstShipped, firstRun, ruleRun, notes, cursors,
    filled: firstRun.reduce((sum, p) => sum + Math.max(0, p), 0),
    looked: state('changed', 0.8, 1.8) * count,
    marked: notes.reduce((sum, p) => sum + p, 0),
    swap: state('changed', 0.0, 0.6),                                      // the teacher becomes the new one
    second: state('rule', 0.4, 0.4),
    answered: ruleRun.reduce((sum, p) => sum + Math.max(0, p), 0),
    firstLine: state('first', 3.0, 0.5),
    shippedLine: state('stale', 3.2, 0.5),
    ruleLine: state('rule', 3.4, 0.5),
    cacheLine: state('totals', 0.6, 0.5),
    bars: [0, 1, 2].map((index) => each('totals', 0.6, index, 0.3, 0.9)),   // calls, stale labels, labels kept
    practiceLine: state('practice', 0.6, 0.5),
    merge: state('practice', 0.9, 1.2),                                      // the parts of two requests run together
    listing: state('practice', 2.4, 0.5),                                    // the same parts as JSON lists
    counts: { calls: [trace.calls.shipped, trace.calls.rule], stale: [four.shipped.stale.length, four.rule.stale.length], kept: [trace.cache.shipped, trace.cache.rule] },
    lastCalls: four.rule.calls, repeat: two.shipped.calls,
    finished };
}

// The two requests of the practice variation, as parts: written one after another they make one key.
export const PRACTICE_PARTS = [['m', 'ab', 'c'], ['m', 'a', 'bc']];

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c', CELL = '#232d45', STALE = '#5a2630', FRESH = '#1f4a36', BOX = '#1a2236';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
export const CHAR = 6.3;   // the width of one sign of the 10.5 px face, for the parts that run together

function label(ctx, text, x, y, color = DIM, size = 10.5, align = 'left') {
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
  ctx.lineWidth = 1;
  const say = (alpha, text, x, y, color, size = 10.5, align = 'left') => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    label(ctx, text, x, y, color, size, align);
    ctx.globalAlpha = 1;
  };
  // One label: a cell with its text, at any place on its way.
  const chip = (x, y, text, fill) => {
    ctx.fillStyle = fill;
    ctx.fillRect(x, y, CELL_WIDTH, ROW - 4);
    label(ctx, text, x + 8, y + 11, INK);
  };
  // A cell at rest in its column, with an outline once the cache has been asked for it.
  const cell = (x, place, text, fill, outline = 0) => {
    chip(x, rowY(place) + 2, text, fill);
    if (outline > 0) {
      ctx.globalAlpha = outline;
      ctx.fillStyle = INK;
      ctx.fillRect(x, rowY(place) + 2, CELL_WIDTH, 1);
      ctx.fillRect(x, rowY(place) + ROW - 3, CELL_WIDTH, 1);
      ctx.globalAlpha = 1;
    }
  };
  // A label on its way from the teacher, or at rest when it has arrived.
  const flown = (p, x, place, text, fill, outline = 0) => {
    if (p <= 0) return;
    if (p >= 1) { cell(x, place, text, fill, outline); return; }
    const at = handOver(x, place, p);
    chip(at.x, at.y, text, fill);
  };
  const count = scene.prompts.length;
  label(ctx, 'twelve prompts, two teachers, and what each cache gives back', LEFT, 30, INK, 13);
  label(ctx, 'as shipped: key = prompt', COLUMN.shipped, 56, RED, 12);
  label(ctx, 'with the rule: key = teacher, instruction, prompt', COLUMN.first, 56, GREEN, 12);
  label(ctx, 'one label', COLUMN.shipped, 78, DIM);
  label(ctx, 'for a prompt', COLUMN.shipped, 92, DIM);
  label(ctx, scene.models[0], COLUMN.first, 78, DIM);
  label(ctx, `${scene.instructions[0]} instruction`, COLUMN.first, 92, DIM);
  say(scene.second, scene.models[1], COLUMN.second, 78, DIM);
  say(scene.second, `${scene.instructions[1]} instruction`, COLUMN.second, 92, DIM);

  // The teacher that is asked: its name slides out and the new one in when the teacher changes.
  ctx.fillStyle = BOX;
  ctx.fillRect(TEACHER.x, TEACHER.y, TEACHER.w, TEACHER.h);
  label(ctx, 'the teacher', TEACHER.x + 8, TEACHER.y + 42, DIM);
  const swap = ease(scene.swap);
  say(1 - swap, scene.models[0], TEACHER.x + 8 - 16 * swap, TEACHER.y + 58, INK);
  say(swap, scene.models[1], TEACHER.x + 24 - 16 * swap, TEACHER.y + 58, INK);

  scene.prompts.forEach((prompt, place) => {
    const shown = clamp01(scene.listed - place);
    say(shown, prompt, LEFT - 24 * (1 - ease(shown)), rowY(place) + 13, INK);
  });
  // Labels at rest come first, so a label on its way passes over them.
  const travelling = [];
  scene.prompts.forEach((prompt, place) => {
    const turn = scene.staleRows.indexOf(place);
    const stale = turn >= 0 && scene.notes[turn] >= 1;
    const outline = scene.marked > 0 ? 0 : clamp01(scene.looked - place);
    const shipped = scene.firstShipped[place];
    (shipped >= 1 ? flown : (...args) => travelling.push(args))(shipped, COLUMN.shipped, place, scene.old[place], stale ? STALE : CELL, outline);
    const p = scene.firstRun[place];
    (p >= 1 ? flown : (...args) => travelling.push(args))(p, COLUMN.first, place, scene.old[place], CELL);
    const q = scene.ruleRun[place];
    (q >= 1 ? flown : (...args) => travelling.push(args))(q, COLUMN.second, place, scene.fresh[place], FRESH);
  });
  for (const [column, place] of scene.cursors) {
    ctx.fillStyle = INK;
    ctx.fillRect(column - 6, rowY(place) + 2, 3, ROW - 4);
  }
  for (const args of travelling) flown(...args);
  scene.staleRows.forEach((place, turn) => {
    const p = scene.notes[turn];
    if (p <= 0) return;
    const at = noteWay(place, p);
    label(ctx, `now: ${scene.fresh[place]}`, at.x, at.y, RED);
  });

  // The totals, as bars that grow: calls, stale labels, and labels kept, as shipped (red) and with the rule (green).
  [['calls', 'calls', PANEL.calls], ['stale labels', 'stale', PANEL.stale], ['labels kept', 'kept', PANEL.kept]].forEach(([title, key, y], index) => {
    const p = scene.bars[index];
    if (p <= 0) return;
    const grow = ease(p);
    say(Math.min(1, p * 3), title, PANEL.x, y, DIM);
    scene.counts[key].forEach((value, side) => {
      const top = y + 6 + side * (PANEL.bar + 4);
      const wide = value * PANEL.unit * grow;
      ctx.fillStyle = side === 0 ? RED : GREEN;
      if (wide > 0) ctx.fillRect(PANEL.x, top, wide, PANEL.bar);
      label(ctx, String(value), PANEL.x + wide + 4, top + 9, side === 0 ? RED : GREEN);
    });
  });

  // The practice variation: the parts of two requests slide together, and written one after another they are one key.
  if (scene.merge > 0) {
    const close = ease(scene.merge);
    PRACTICE_PARTS.forEach((parts, row) => {
      let at = PANEL.x;
      parts.forEach((part, index) => {
        const spread = index * 12 * (1 - close);
        label(ctx, part, at + spread, 268 + row * 18, close >= 1 ? RED : AMBER);
        at += part.length * CHAR;
      });
    });
    PRACTICE_PARTS.forEach((parts, row) => say(scene.listing, `[${parts.map((part) => JSON.stringify(part)).join(', ')}]`, PANEL.x, 308 + row * 16, AMBER));
  }

  const [one, two, three, four] = scene.runs;
  say(scene.firstLine, `runs 1 and 2, ${one.model}: ${one.shipped.calls} calls and then ${two.shipped.calls}, both ways`, LEFT, 352, INK);
  say(scene.shippedLine, `run 3 as shipped, ${three.model} and a new instruction: ${three.shipped.calls} calls, and ${three.shipped.stale.length} of ${count} labels are stale`, LEFT, 370, RED);
  say(scene.ruleLine, `run 3 with the rule: ${three.rule.calls} calls and ${three.rule.stale.length} stale labels; run 4: ${four.rule.calls} calls`, LEFT, 388, GREEN);
  say(scene.cacheLine, `in all ${scene.calls.shipped} calls as shipped and ${scene.calls.rule} with the rule; the cache holds ${scene.cache.shipped} labels, or ${scene.cache.rule}`, LEFT, 406, INK);
  say(scene.practiceLine, `practice: as text, two requests shared the key ${scene.practice.shared}; as a JSON list, ${scene.practice.keys} requests have ${scene.practice.keys} keys`, LEFT, 424, AMBER);

  // The key.
  let x = LEFT;
  ctx.fillStyle = CELL; ctx.fillRect(x, 453, 18, 12);
  label(ctx, 'a label in the cache', x + 26, 464);
  x += 200;
  ctx.fillStyle = STALE; ctx.fillRect(x, 453, 18, 12);
  label(ctx, 'a label the new teacher would not give', x + 26, 464);
  x += 316;
  ctx.fillStyle = FRESH; ctx.fillRect(x, 453, 18, 12);
  label(ctx, 'a label from the new teacher', x + 26, 464);
  ctx.globalAlpha = 1;
}
