// The lesson's animation, without a DOM: the same in_workspace, top_k,
// filter_then_rank, and rank_then_filter as solution.py (and the practice
// answer's overfetch_then_filter), run on the same ten chunks
// (python/fixtures/index.json), recorded as a trace, laid out on a
// reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which the
// Python suite derives from the real functions, so the picture cannot drift.

import { clamp01, ease, lerp, ramp } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// in_workspace from solution.py: one workspace's chunks, in the order they came in.
export const inWorkspace = (chunks, workspace) => chunks.filter((chunk) => chunk.workspace === workspace);

// top_k from solution.py: the best k by score; equal scores go by id.
export function topK(chunks, k) {
  if (k < 1) throw new Error('k must be at least 1');
  const ranked = [...chunks].sort((a, b) => b.score - a.score || (a.id < b.id ? -1 : (a.id > b.id ? 1 : 0)));
  return ranked.slice(0, k);
}

// filter_then_rank from solution.py.
export const filterThenRank = (chunks, workspace, k) => topK(inWorkspace(chunks, workspace), k);

// rank_then_filter from solution.py: what shipped.
export const rankThenFilter = (chunks, workspace, k) => inWorkspace(topK(chunks, k), workspace);

// overfetch_then_filter from practice_answer.py.
export function overfetchThenFilter(chunks, workspace, k, factor) {
  if (factor < 1) throw new Error('factor must be at least 1');
  return inWorkspace(topK(chunks, k * factor), workspace).slice(0, k);
}

const idsOf = (chunks) => chunks.map((chunk) => chunk.id);
const same = (a, b) => a.length === b.length && a.every((id, index) => id === b[index]);

export function buildTrace(data) {
  const { chunks, k } = data;
  let smallest = 0;
  const factors = data.factors.map((factor) => {
    const results = {};
    let complete = true;
    for (const name of data.workspaces) {
      results[name] = idsOf(overfetchThenFilter(chunks, name, k, factor));
      complete = complete && same(results[name], idsOf(filterThenRank(chunks, name, k)));
    }
    if (complete && smallest === 0) smallest = factor;
    return { factor, fetched: Math.min(k * factor, chunks.length), results };
  });
  return {
    k,
    ranked: topK(chunks, chunks.length).map((chunk) => ({ id: chunk.id, workspace: chunk.workspace, score: chunk.score })),
    workspaces: data.workspaces.map((name) => ({ name, available: inWorkspace(chunks, name).length,
      filterFirst: idsOf(filterThenRank(chunks, name, k)), shipped: idsOf(rankThenFilter(chunks, name, k)) })),
    practice: { factors, smallest },
  };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The ranked index, what shipped
// in its two steps, the other order in its two steps, every workspace side by
// side, and the practice variation.
const DURATION = { intro: 3.6, shippedRank: 3.4, shippedFilter: 3.8, filter: 3.6, rank: 3.6, others: 4.0, practice: 3.6 };
const ROW_AT = 0.3;             // inside the first beat: the best chunk
const ROW_STEP = 0.25;
const PICK_AT = 0.5;            // inside the rank beat: the first chunk returned
const PICK_STEP = 0.7;
const TABLE_AT = 0.5;           // inside the others beat: the first workspace
const TABLE_STEP = 0.8;

const ORDINAL = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'];
const listed = (values) => (values.length === 1 ? String(values[0]) : `${values.slice(0, -1).join(', ')} and ${values[values.length - 1]}`);
const shown = (ids) => (ids.length ? ids.join(' ') : '(none)');

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { k, ranked } = trace;
  const focus = trace.workspaces[0];
  const rankOf = (id) => ORDINAL[ranked.findIndex((chunk) => chunk.id === id)];
  const top = ranked.slice(0, k);
  const dropped = top.filter((chunk) => chunk.workspace !== focus.name).map((chunk) => chunk.id);
  const starved = trace.workspaces.find((workspace) => workspace.shipped.length === 0);
  const [, twice, thrice] = trace.practice.factors;
  push('intro', `${ranked.length} chunks in one shared index, ranked for one query. A search wants the best ${k} for the workspace ${focus.name}, which holds ${focus.available} of them.`);
  push('shippedRank', `What shipped ranked first: the best ${k} of everything are ${listed(top.map((chunk) => chunk.id))}.`);
  push('shippedFilter', `Then it filtered. ${listed(dropped)} belong to another workspace and are dropped. ${focus.shipped.length} chunk is left, ${shown(focus.shipped)}, where ${k} were wanted.`);
  push('filter', `Now the other order. Filter first: keep the ${focus.available} chunks of ${focus.name}, wherever they rank.`);
  push('rank', `Then rank: the best ${k} of those are ${listed(focus.filterFirst)}. They rank ${listed(focus.filterFirst.map(rankOf))} in the whole index.`);
  push('others', `The same holds for every workspace. For ${starved.name}, what shipped returns nothing at all, though it has ${starved.available} chunks: they rank ${listed(starved.filterFirst.map(rankOf))}.`);
  push('practice', `Practice variation: an index that cannot filter first can fetch more. Fetching ${twice.fetched} gives ${focus.name} ${listed(twice.results[focus.name])}. Fetching ${thrice.fetched} gives all ${k}. The smallest factor that works for every workspace here is ${trace.practice.smallest}.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

// The drawable state at `elapsed` seconds: which rows of the ranking are on
// show and how each is marked, which result slots are filled, how much of the
// table of workspaces is written, and the caption.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const state = (kind, from, duration) => {
    const index = timeline.beats.findIndex((b) => b.kind === kind);
    return beatIndex > index ? 1 : (beatIndex === index ? ramp(local, from, duration) : 0);
  };
  const { k, ranked } = trace;
  const focus = trace.workspaces[0];
  const rowsShown = beatIndex > 0 ? ranked.length : (local >= ROW_AT ? Math.min(ranked.length, Math.floor((local - ROW_AT) / ROW_STEP) + 1) : 0);
  const otherOrder = state('filter', 0.2, 0.5);                // the first order's marks leave as the second begins
  const topBox = state('shippedRank', 0.4, 0.5) * (1 - otherOrder);
  const strike = state('shippedFilter', 0.5, 0.5) * (1 - otherOrder);
  // Filtering first: a scan goes down the list, and each chunk of another workspace dims as the scan passes it.
  const scan = state('filter', 0.4, 1.4) * ranked.length;
  const picked = (order) => state('rank', PICK_AT + order * PICK_STEP, 0.4);
  const rows = ranked.map((chunk, index) => {
    const mine = chunk.workspace === focus.name;
    const order = focus.filterFirst.indexOf(chunk.id);
    return { rank: index + 1, ...chunk, shown: index < rowsShown, mine, enter: state('intro', ROW_AT + index * ROW_STEP, 0.4),
      struck: index < k && !mine ? strike : 0, sweep: index < k && !mine ? state('shippedFilter', 0.5, 0.6) : 0,
      dim: mine ? 0 : clamp01((scan - index) / 0.8), picked: order >= 0 ? picked(order) : 0 };
  });
  const shippedAlpha = state('shippedFilter', 1.4, 0.4);
  // A chunk that a result keeps flies from its row in the ranking to its slot; the slot holds it when it arrives.
  const slots = (ids, alphaOf, flyOf) => Array.from({ length: k }, (unused, index) => ({ id: ids[index] ?? null, alpha: alphaOf(index), fly: flyOf(index),
    from: ids[index] === undefined ? null : ranked.findIndex((chunk) => chunk.id === ids[index]) }));
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, k, focus: focus.name, rows, topBox, scan: scan > 0 && scan < ranked.length ? scan : null,
    boxGrow: state('shippedRank', 0.4, 0.8),
    shippedSlots: slots(focus.shipped, () => shippedAlpha, () => state('shippedFilter', 1.4, 0.6)), shippedCount: focus.shipped.length,
    firstSlots: slots(focus.filterFirst, picked, picked), firstCount: focus.filterFirst.length,
    table: trace.workspaces.map((workspace, index) => ({ ...workspace, alpha: state('others', TABLE_AT + index * TABLE_STEP, 0.4) })),
    practice: finished ? 1 : state('practice', 0.6, 0.5), factors: trace.practice.factors, smallest: trace.practice.smallest, finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', LINE = '#232c40', BG = '#0d1119';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const TINTS = ['#8696b8', '#b78cff', '#5fd4d0', '#d98ec2', '#c9c26a'];     // one neutral colour per workspace
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
export const LEFT = 28;
export const LIST_Y = 92, ROW_H = 25;
export const PANEL_X = 392, SLOT_W = 58, SLOT_H = 28, SLOT_PITCH = 66;
export const ID_X = LEFT + 42;                    // where an id stands in the ranking
// The place of a chunk's id: in its row of the ranking, or in a slot of a result (its middle, and the line under it).
export const rowIdAt = (index, id) => ({ x: ID_X + id.length * 3.6, y: LIST_Y + index * ROW_H });
export const slotIdAt = (row, index) => ({ x: PANEL_X + index * SLOT_PITCH + SLOT_W / 2, y: row + 29 });

function label(ctx, text, x, y, color = DIM, size = 10.5, align = 'left') {
  ctx.font = `${size}px ${MONO}`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function drawSlots(ctx, title, slots, count, k, y, color) {
  const alpha = Math.max(...slots.map((slot) => slot.alpha));
  if (alpha <= 0) return;
  ctx.globalAlpha = alpha;
  label(ctx, title, PANEL_X, y, color);
  ctx.globalAlpha = 1;
  slots.forEach((slot, index) => {
    if (slot.alpha <= 0 && !(slot.id && slot.fly > 0)) return;
    const x = PANEL_X + index * SLOT_PITCH;
    ctx.globalAlpha = Math.max(slot.alpha, 0.01);
    if (slot.id && slot.fly < 1) {                     // on its way from the ranking
      ctx.globalAlpha = 1;
      const from = rowIdAt(slot.from, slot.id);
      const to = slotIdAt(y, index);
      const q = ease(slot.fly);
      label(ctx, slot.id, lerp(from.x, to.x, q), lerp(from.y, to.y, q), INK, 12, 'center');
    } else if (slot.id) {
      ctx.strokeStyle = color;
      ctx.strokeRect(x + 0.5, y + 10.5, SLOT_W - 1, SLOT_H - 1);
      label(ctx, slot.id, x + SLOT_W / 2, y + 29, INK, 12, 'center');
    } else {
      ctx.setLineDash([3, 3]);
      ctx.strokeStyle = DIM;
      ctx.strokeRect(x + 0.5, y + 10.5, SLOT_W - 1, SLOT_H - 1);
      ctx.setLineDash([]);
    }
    ctx.globalAlpha = 1;
  });
  if (slots.every((slot) => slot.alpha >= 1)) label(ctx, `${count} of ${k}`, PANEL_X + k * SLOT_PITCH + 6, y + 29, color, 12);
}

export function drawScene(ctx, scene) {
  ctx.globalAlpha = 1;
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = 'alphabetic';
  ctx.lineWidth = 1;
  label(ctx, 'the same two steps in the other order: filter first, then rank', LEFT, 36, INK, 13);

  // The whole index, ranked for the query.
  const names = scene.table.map((workspace) => workspace.name);
  if (scene.rows[0].shown) {
    label(ctx, 'rank', LEFT + 26, LIST_Y - 24, DIM, 10.5, 'right');
    label(ctx, 'id', LEFT + 42, LIST_Y - 24);
    label(ctx, 'workspace', LEFT + 78, LIST_Y - 24);
    label(ctx, 'score', LEFT + 196, LIST_Y - 24, DIM, 10.5, 'right');
  }
  scene.rows.forEach((row, index) => {
    if (!row.shown) return;
    const y = LIST_Y + index * ROW_H;
    const tint = TINTS[names.indexOf(row.workspace) % TINTS.length];
    const slide = 24 * (1 - ease(row.enter));          // a row slides in, and its score bar grows
    ctx.globalAlpha = (1 - 0.62 * row.dim) * Math.max(row.enter, 0.01);
    label(ctx, String(row.rank), LEFT + 26 - slide, y, DIM, 12, 'right');
    label(ctx, row.id, LEFT + 42 - slide, y, INK, 12);
    label(ctx, row.workspace, LEFT + 78 - slide, y, tint, 12);
    label(ctx, row.score.toFixed(2), LEFT + 196 - slide, y, INK, 12, 'right');
    ctx.fillStyle = tint;
    ctx.fillRect(LEFT + 208, y - 9, row.score * 92 * ease(row.enter), 8);
    ctx.globalAlpha = 1;
    if (row.struck > 0) {                              // in the best k of everything, then dropped: the strike sweeps across
      ctx.globalAlpha = row.struck;
      ctx.strokeStyle = RED;
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(LEFT + 36, y - 4.5); ctx.lineTo(LEFT + 36 + 266 * ease(row.sweep), y - 4.5); ctx.stroke();
      ctx.lineWidth = 1;
      ctx.globalAlpha = 1;
    }
    if (row.picked > 0) {                              // returned by filtering first
      ctx.globalAlpha = row.picked;
      ctx.strokeStyle = GREEN;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(LEFT + 34.5, y - 16.5, 272, 22);
      ctx.lineWidth = 1;
      ctx.globalAlpha = 1;
    }
  });
  if (scene.topBox > 0) {                              // the best k of everything: the box grows down over them
    ctx.globalAlpha = scene.topBox;
    ctx.strokeStyle = AMBER;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(LEFT - 3.5, LIST_Y - 18.5, 316, scene.k * ROW_H * ease(scene.boxGrow));
    ctx.lineWidth = 1;
    ctx.globalAlpha = 1;
  }
  if (scene.scan !== null) {                           // the filter, checking the workspace of each chunk in turn
    ctx.fillStyle = GREEN;
    ctx.fillRect(LEFT - 6, LIST_Y + scene.scan * ROW_H - 18, 318, 2);
  }

  // What each order returns for the workspace in focus.
  if (scene.rows[0].shown) label(ctx, `for the workspace ${scene.focus}, the best ${scene.k}`, PANEL_X, LIST_Y - 24, INK, 12);
  drawSlots(ctx, 'rank, then filter (what shipped)', scene.shippedSlots, scene.shippedCount, scene.k, LIST_Y, AMBER);
  drawSlots(ctx, 'filter, then rank', scene.firstSlots, scene.firstCount, scene.k, LIST_Y + 66, GREEN);

  // Every workspace, both orders.
  const tableY = LIST_Y + 152;
  if (scene.table[0].alpha > 0) {
    ctx.globalAlpha = scene.table[0].alpha;
    label(ctx, 'workspace', PANEL_X, tableY);
    label(ctx, 'in index', PANEL_X + 138, tableY, DIM, 10.5, 'right');
    label(ctx, 'filter, then rank', PANEL_X + 160, tableY);
    label(ctx, 'what shipped', PANEL_X + 316, tableY);
    ctx.globalAlpha = 1;
  }
  scene.table.forEach((workspace, index) => {
    if (workspace.alpha <= 0) return;
    const y = tableY + 24 + index * 24;
    const slide = 20 * (1 - ease(workspace.alpha));   // a row of the table slides in from the left
    ctx.globalAlpha = workspace.alpha;
    label(ctx, workspace.name, PANEL_X - slide, y, TINTS[index % TINTS.length], 12);
    label(ctx, String(workspace.available), PANEL_X + 138 - slide, y, INK, 12, 'right');
    label(ctx, shown(workspace.filterFirst), PANEL_X + 160 - slide, y, GREEN, 12);
    label(ctx, shown(workspace.shipped), PANEL_X + 316 - slide, y, workspace.shipped.length ? AMBER : RED, 12);
    ctx.globalAlpha = 1;
  });

  if (scene.practice > 0) {
    const [, twice, thrice] = scene.factors;
    ctx.globalAlpha = scene.practice;
    label(ctx, `practice: fetch ${twice.fetched}, then filter: ${scene.focus} gets ${shown(twice.results[scene.focus])}. fetch ${thrice.fetched}: ${shown(thrice.results[scene.focus])}. smallest factor for every workspace: ${scene.smallest}`, LEFT, 372, AMBER);
    ctx.globalAlpha = 1;
  }

  // The key.
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = AMBER; ctx.strokeRect(LEFT + 0.5, 430.5, 17, 12);
  ctx.strokeStyle = GREEN; ctx.strokeRect(456.5, 430.5, 17, 12);
  ctx.strokeStyle = RED; ctx.beginPath(); ctx.moveTo(LEFT, 461); ctx.lineTo(LEFT + 18, 461); ctx.stroke();
  ctx.lineWidth = 1;
  label(ctx, `the best ${scene.k} of everything: where what shipped starts`, LEFT + 26, 441);
  label(ctx, 'returned by filtering first', 482, 441);
  label(ctx, 'dropped afterwards by what shipped', LEFT + 26, 465);
  ctx.globalAlpha = 0.38;
  label(ctx, (scene.rows.find((row) => !row.mine) ?? scene.rows[0]).id, 456, 465, INK, 12);
  ctx.globalAlpha = 1;
  label(ctx, 'another workspace, filtered out first', 482, 465);
  ctx.globalAlpha = 1;
}
