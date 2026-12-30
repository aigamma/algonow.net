// How much a lesson figure moves: every drawing call of every frame, ten frames a second.
//
// A figure that only reveals text, line after line, reads as a table that fills in. A figure that animates
// moves or grows its shapes: a card glides to a slot, a bar grows to its value, a request travels down a lane.
// This measures the second kind. Each frame records its shapes (filled or stroked rectangles, arcs and paths,
// by bounding box, colour and kind) and its texts. Between two frames 0.1 s apart a shape has "moved" when it
// is gone from its place and a shape of the same kind and colour stands somewhere else, and a text has "moved"
// when the same words stand somewhere else; a shape that appears or fades in is a reveal, not motion.
//
// The floor every lesson figure is held to (tests/lesson-figure-motion.test.mjs): shapes move or grow for at
// least six seconds of the run, in at least three steps of every five. It was set on 2026-12-28, when 23 of
// the 218 figures met it: the original lessons moved for 6.3 s in the median, and most of the later ones for
// under a second, in one step, as tables that filled in.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { lessonSlugs, loadLessonFigure } from './lesson-figure.mjs';

export const LESSON_MOTION_FLOOR = { seconds: 6, beatShare: 0.6 };
// One run of one input meets the floor; a figure meets it when every input it replays does.
const runMeetsFloor = (run) => run.motionSeconds >= LESSON_MOTION_FLOOR.seconds && run.motionBeats >= Math.ceil(LESSON_MOTION_FLOOR.beatShare * run.beats);
export const meetsFloor = (row) => (row.inputs || [row]).every(runMeetsFloor);
const STEP = 0.1;

function recorder(W, H) {
  const shapes = [];
  const texts = [];
  const state = { fillStyle: '#000', strokeStyle: '#000', globalAlpha: 1, lineWidth: 1, font: '10px monospace', textAlign: 'left', matrix: [1, 0, 0, 1, 0, 0] };
  const stack = [];
  let box = null;
  const point = (x, y) => {
    const [a, b, c, d, e, f] = state.matrix;
    return [a * x + c * y + e, b * x + d * y + f];
  };
  const grow = (x, y) => {
    const [px, py] = point(x, y);
    box = box ? [Math.min(box[0], px), Math.min(box[1], py), Math.max(box[2], px), Math.max(box[3], py)] : [px, py, px, py];
  };
  const add = (kind, b, color) => {
    if (!b || state.globalAlpha <= 0.02) return;
    const [x0, y0, x1, y1] = b.map((v) => Math.round(v));
    if (x0 <= 0 && y0 <= 0 && x1 >= W && y1 >= H) return;      // the background
    shapes.push({ kind, x0, y0, x1, y1, color: String(color), alpha: Math.round(state.globalAlpha * 20) / 20 });
  };
  const multiply = ([a, b, c, d, e, f], [a2, b2, c2, d2, e2, f2]) => [a * a2 + c * b2, b * a2 + d * b2, a * c2 + c * d2, b * c2 + d * d2, a * e2 + c * f2 + e, b * e2 + d * f2 + f];
  const methods = {
    save: () => stack.push({ ...state, matrix: [...state.matrix] }),
    restore: () => { const previous = stack.pop(); if (previous) Object.assign(state, previous); },
    translate: (x, y) => { state.matrix = multiply(state.matrix, [1, 0, 0, 1, x, y]); },
    scale: (x, y) => { state.matrix = multiply(state.matrix, [x, 0, 0, y, 0, 0]); },
    rotate: (t) => { state.matrix = multiply(state.matrix, [Math.cos(t), Math.sin(t), -Math.sin(t), Math.cos(t), 0, 0]); },
    setTransform: (a = 1, b = 0, c = 0, d = 1, e = 0, f = 0) => { state.matrix = typeof a === 'object' ? [a.a, a.b, a.c, a.d, a.e, a.f] : [a, b, c, d, e, f]; },
    resetTransform: () => { state.matrix = [1, 0, 0, 1, 0, 0]; },
    beginPath: () => { box = null; },
    moveTo: (x, y) => grow(x, y),
    lineTo: (x, y) => grow(x, y),
    quadraticCurveTo: (cx, cy, x, y) => { grow(cx, cy); grow(x, y); },
    bezierCurveTo: (a, b, c, d, x, y) => { grow(a, b); grow(c, d); grow(x, y); },
    arc: (x, y, r) => { grow(x - r, y - r); grow(x + r, y + r); },
    arcTo: (x1, y1, x2, y2) => { grow(x1, y1); grow(x2, y2); },
    ellipse: (x, y, rx, ry) => { grow(x - rx, y - ry); grow(x + rx, y + ry); },
    rect: (x, y, w, h) => { grow(x, y); grow(x + w, y + h); },
    roundRect: (x, y, w, h) => { grow(x, y); grow(x + w, y + h); },
    closePath: () => undefined,
    fill: () => add('fill', box, state.fillStyle),
    stroke: () => add('stroke', box, state.strokeStyle),
    fillRect: (x, y, w, h) => { const keep = box; box = null; grow(x, y); grow(x + w, y + h); add('fill', box, state.fillStyle); box = keep; },
    strokeRect: (x, y, w, h) => { const keep = box; box = null; grow(x, y); grow(x + w, y + h); add('stroke', box, state.strokeStyle); box = keep; },
    clearRect: () => undefined,
    fillText: (text, x, y) => { if (state.globalAlpha > 0.02 && String(text).trim()) { const [px, py] = point(x, y); texts.push({ text: String(text), x: Math.round(px), y: Math.round(py), alpha: Math.round(state.globalAlpha * 20) / 20 }); } },
    strokeText: () => undefined,
    measureText: (text) => ({ width: String(text).length * 6 }),
    setLineDash: () => undefined,
    getLineDash: () => [],
    createLinearGradient: () => ({ addColorStop: () => undefined }),
    createRadialGradient: () => ({ addColorStop: () => undefined }),
    drawImage: () => undefined,
    clip: () => undefined,
  };
  const ctx = new Proxy({}, {
    get: (target, key) => (key === 'canvas' ? { width: W, height: H } : (key in methods ? methods[key] : (key in state ? state[key] : () => undefined))),
    set: (target, key, value) => { state[key] = value; return true; },
  });
  return { ctx, shapes, texts };
}

const keyOf = (s) => `${s.kind}|${s.color}|${s.x0},${s.y0},${s.x1},${s.y1}`;
const sortKey = (s) => `${s.kind}|${s.color}`;

// Shapes in `after` that are not in `before`, paired with shapes of the same kind and colour that left `before`.
function compare(before, after) {
  const left = new Map();
  for (const s of before.shapes) left.set(keyOf(s), (left.get(keyOf(s)) || 0) + 1);
  const arrived = [];
  for (const s of after.shapes) {
    const k = keyOf(s);
    if (left.get(k)) left.set(k, left.get(k) - 1); else arrived.push(s);
  }
  const gone = [];
  for (const s of before.shapes) {
    const k = keyOf(s);
    if (left.get(k)) { gone.push(s); left.set(k, left.get(k) - 1); }
  }
  const pool = new Map();
  for (const s of gone) { const k = sortKey(s); if (!pool.has(k)) pool.set(k, []); pool.get(k).push(s); }
  let moved = 0;
  let revealed = 0;
  for (const s of arrived) {
    const candidates = pool.get(sortKey(s));
    if (candidates && candidates.length) { candidates.pop(); moved += 1; } else revealed += 1;
  }
  const textsBefore = new Map();
  for (const t of before.texts) { if (!textsBefore.has(t.text)) textsBefore.set(t.text, []); textsBefore.get(t.text).push(`${t.x},${t.y}`); }
  let textsMoved = 0;
  for (const t of after.texts) {
    const places = textsBefore.get(t.text);
    if (places && !places.includes(`${t.x},${t.y}`) && places.length === after.texts.filter((u) => u.text === t.text).length) textsMoved += 1;
  }
  return { moved, revealed, textsMoved };
}

// The motion of one input of a figure, from its first second to its last.
function measureRun(input, W, H) {
  const { timeline } = input;
  const frames = [];
  for (let t = 0; t <= timeline.duration + 1e-9; t += STEP) {
    const rec = recorder(W, H);
    input.frameAt(rec.ctx, Math.min(t, timeline.duration));
    frames.push({ t, shapes: rec.shapes, texts: rec.texts });
  }
  let motionFrames = 0;
  const motionBeats = new Set();
  for (let i = 1; i < frames.length; i += 1) {
    const c = compare(frames[i - 1], frames[i]);
    if (c.moved > 0 || c.textsMoved > 0) {
      motionFrames += 1;
      const beat = timeline.beats.findIndex((b) => frames[i].t < b.start + b.duration);
      motionBeats.add(beat < 0 ? timeline.beats.length - 1 : beat);
    }
  }
  const last = frames[frames.length - 1];
  const area = (s) => Math.max(1, (s.x1 - s.x0)) * Math.max(1, (s.y1 - s.y0));
  return {
    duration: Number(timeline.duration.toFixed(1)),
    beats: timeline.beats.length,
    motionSeconds: Number((motionFrames * STEP).toFixed(1)),
    motionBeats: motionBeats.size,
    shapes: last.shapes.length,
    texts: last.texts.length,
    shapeArea: Math.round(last.shapes.filter((s) => s.kind === 'fill').reduce((sum, s) => sum + area(s), 0) / (W * H) * 100),
  };
}

// A figure's motion: the numbers of its own input, and inputs, one row for
// every input it replays (its own first).
export async function measure(slug) {
  const figure = await loadLessonFigure(slug);
  if (figure.skipped || figure.failed) return { slug, error: figure.skipped || figure.failed };
  const inputs = figure.instances.map((input) => measureRun(input, figure.W, figure.H));
  return { slug, ...inputs[0], inputs };
}

export async function measureAll(slugs = null) {
  const rows = [];
  for (const slug of (slugs && slugs.length ? slugs : lessonSlugs())) rows.push(await measure(slug));
  return rows;
}

// Usage: node scripts/qa/lesson-motion.mjs [slug ...] [--json]
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const rows = await measureAll(args.filter((arg) => !arg.startsWith('--')));
  if (args.includes('--json')) console.log(JSON.stringify(rows));
  else {
    for (const row of rows) {
      if (row.error) { console.log(`${row.slug}: ${row.error}`); continue; }
      for (const [index, run] of row.inputs.slice(1).entries()) console.log(`${runMeetsFloor(run) ? '  meets' : '  below'} input ${index + 2}: ${run.motionSeconds} s of motion in ${run.motionBeats} of ${run.beats} steps, ${run.duration} s`);
      console.log(`${meetsFloor(row) ? 'MEETS ' : 'BELOW '} ${row.slug}: ${row.motionSeconds} s of motion in ${row.motionBeats} of ${row.beats} steps, ${row.shapes} shapes and ${row.texts} texts at the end`);
    }
    console.log(`\n${rows.filter(meetsFloor).length} of ${rows.length} figures meet the floor (${LESSON_MOTION_FLOOR.seconds} s of motion, in ${LESSON_MOTION_FLOOR.beatShare * 100}% of the steps)`);
  }
}
