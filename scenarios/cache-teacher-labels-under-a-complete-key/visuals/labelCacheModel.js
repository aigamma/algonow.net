// The lesson's animation, without a DOM: the same teacher, key_shipped,
// key_complete, label_all, and stale as solution.py (and the two text keys of
// the practice file), run on the same prompts (python/fixtures/prompts.json),
// recorded as a trace, laid out on a reading-pace timeline, and turned into a
// drawable scene for any moment. Tests compare the trace with
// python/fixtures/expected-trace.json, which the Python suite derives from the
// real functions, so the picture cannot drift.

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

export function buildTrace(data) {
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

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ramp = (t, from, duration) => clamp01((t - from) / duration);

// The drawable state at `elapsed` seconds: how many cells of each column are filled, looked up, and marked, and the caption.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf(kind) ? 1 : (beatIndex === indexOf(kind) ? ramp(local, from, duration) : 0));
  const count = trace.prompts.length;
  const [one, , three, four] = trace.runs;
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, prompts: trace.prompts, runs: trace.runs, cache: trace.cache, calls: trace.calls, practice: trace.practice,
    old: one.shipped.labels, fresh: three.rule.labels, staleRows: three.shipped.stale, models: [one.model, three.model], instructions: [one.instruction, three.instruction],
    listed: state('intro', 0.4, 1.6) * count,
    filled: state('first', 0.5, 2.0) * count,
    looked: state('changed', 0.8, 1.8) * count,
    marked: state('stale', 0.6, 2.0) * three.shipped.stale.length,
    second: state('rule', 0.4, 0.4),
    answered: state('rule', 0.9, 2.2) * count,
    firstLine: state('first', 3.0, 0.5),
    shippedLine: state('stale', 3.2, 0.5),
    ruleLine: state('rule', 3.4, 0.5),
    cacheLine: state('totals', 0.6, 0.5),
    practiceLine: state('practice', 0.6, 0.5),
    lastCalls: four.rule.calls,
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c', CELL = '#232d45', STALE = '#5a2630', FRESH = '#1f4a36';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
export const LEFT = 28, ROW_TOP = 100, ROW = 19, CELL_WIDTH = 104;
export const COLUMN = { shipped: 262, note: 374, first: 500, second: 640 };
export const rowY = (place) => ROW_TOP + place * ROW;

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
  // One cached label: a cell with its text, and an outline while the cache is asked for it.
  const cell = (alpha, x, place, text, fill, outline = 0) => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = fill;
    ctx.fillRect(x, rowY(place) + 2, CELL_WIDTH, ROW - 4);
    label(ctx, text, x + 8, rowY(place) + 13, INK);
    if (outline > 0) {
      ctx.globalAlpha = alpha * outline;
      ctx.fillStyle = INK;
      ctx.fillRect(x, rowY(place) + 2, CELL_WIDTH, 1);
      ctx.fillRect(x, rowY(place) + ROW - 3, CELL_WIDTH, 1);
    }
    ctx.globalAlpha = 1;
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

  scene.prompts.forEach((prompt, place) => {
    say(clamp01(scene.listed - place), prompt, LEFT, rowY(place) + 13, INK);
    const filled = clamp01(scene.filled - place);
    const turn = scene.staleRows.indexOf(place);
    const marked = turn < 0 ? 0 : clamp01(scene.marked - turn);
    cell(filled, COLUMN.shipped, place, scene.old[place], marked > 0.5 ? STALE : CELL, scene.marked > 0 ? 0 : clamp01(scene.looked - place));
    say(marked, `now: ${scene.fresh[place]}`, COLUMN.note, rowY(place) + 13, RED);
    cell(filled, COLUMN.first, place, scene.old[place], CELL);
    cell(clamp01(scene.answered - place), COLUMN.second, place, scene.fresh[place], FRESH);
  });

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
