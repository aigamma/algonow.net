// The lesson's animation, without a DOM: the same in_workspace, top_k,
// filter_then_rank, and rank_then_filter as solution.py (and the practice
// answer's overfetch_then_filter), run on the same ten chunks
// (python/fixtures/index.json), recorded as a trace, laid out on a
// reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which the
// Python suite derives from the real functions, so the picture cannot drift.
// After each rest the figure replays further indexes (alternate-inputs.json);
// refuse() turns away any index the captions cannot state truthfully or the
// canvas has no room for.

import { clamp01, ease, lerp, ramp } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it
export const EM = 0.62;                // a character's width, in ems, for the room checks (Apple's monospace is about 0.617)
const PACE = 60;                       // characters a second: a longer caption holds its beat longer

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
  const trace = {
    k,
    ranked: topK(chunks, chunks.length).map((chunk) => ({ id: chunk.id, workspace: chunk.workspace, score: chunk.score })),
    workspaces: data.workspaces.map((name) => ({ name, available: inWorkspace(chunks, name).length,
      filterFirst: idsOf(filterThenRank(chunks, name, k)), shipped: idsOf(rankThenFilter(chunks, name, k)) })),
    practice: { factors, smallest },
  };
  refuse(trace, data);
  return trace;
}

// The limits an index must keep to be drawn and told truthfully. The index: each workspace is listed once and every
// chunk's workspace is listed, so the table covers every workspace; ids are all different, since a chunk is found by
// its id; and scores are whole hundredths above 0 and at most 1, all different, so the two decimals printed are the
// score, its bar stays inside its row, and no place in the ranking rests on a tie the figure never explains. The
// canvas, at 0.62 em: the eleventh row's text ends at 345, above the practice line's top at 364, which a twelfth would
// meet; the table's rows are 24 apart from 268, so the fourth ends at 343 and a fifth would meet the same line; an id
// from 70 stays 4 px clear of the workspace column at 106 (four characters end at 100, five at 107); a name from 106
// stays 4 px clear of its score, which starts at 194 (eleven characters end at 188, twelve at 195); the first chunk of
// another workspace in the ranking is drawn again in the key, from 456, where its id stays 4 px clear of the words at
// 482 (two characters end at 471; three end at 478, within 4 px of them); and the practice line, from 28 at 10.5 px,
// stays 4 px inside the canvas (133 characters end at 894). The captions: the workspace in focus keeps at least one of
// the best k under what shipped; what shipped comes back short for every workspace, and leaves one with nothing, which
// holds 2 to k chunks so that "they rank" names every one of them; each rank a caption names is tenth or better, the
// last word it has; the practice tries factors 1 to 4, twice as many fetched still leaves the workspace in focus short
// (it always keeps something, since the focus keeps one of the best k), three times gives all k, and some factor works
// for every workspace. k needs no guard of its own. With k = 1 the focus keeps its one best chunk under both orders,
// which is not short. Twice k fetched leaves the focus short only if 2k is under the 11 rows, and with k = 5 its fifth
// best would rank eleventh, past the words. So k is 2 to 4: four slots and their count end at 707, and a filter-first
// result of four ids of four characters ends at 693, clear of what shipped at 708.
export function refuse(trace, data) {
  const fail = (why) => { throw new Error(`this input cannot be drawn truthfully: ${why}`); };
  const { k, ranked } = trace;
  const names = data.workspaces;
  const wide = (text, size) => text.length * EM * size;
  const chunks = (count) => `${count} ${count === 1 ? 'chunk' : 'chunks'}`;
  names.forEach((name, index) => { if (names.indexOf(name) !== index) fail(`${name} is listed twice; the table shows each workspace once`); });
  for (const chunk of data.chunks) if (!names.includes(chunk.workspace)) fail(`${chunk.id} belongs to ${chunk.workspace}, which the table does not list`);
  data.chunks.forEach((chunk, index) => { if (data.chunks.findIndex((other) => other.id === chunk.id) !== index) fail(`two chunks are called ${chunk.id}; a chunk is found by its id`); });
  for (const chunk of data.chunks) if (!(chunk.score > 0 && chunk.score <= 1)) fail(`${chunk.id} scores ${chunk.score}; its bar grows to its score inside its row`);
  for (const chunk of data.chunks) if (Math.abs(chunk.score * 100 - Math.round(chunk.score * 100)) > 1e-9) fail(`${chunk.id} scores ${chunk.score}, not a whole number of hundredths; the ranking prints two decimals`);
  ranked.forEach((chunk, index) => { if (index > 0 && chunk.score === ranked[index - 1].score) fail(`${ranked[index - 1].id} and ${chunk.id} both score ${chunk.score.toFixed(2)}; the figure never shows how a tie is broken`); });
  if (ranked.length > 11) fail(`${ranked.length} chunks; the ranking has room for 11 rows above the practice line`);
  if (names.length > 4) fail(`${names.length} workspaces; the table has room for 4 rows above the practice line`);
  for (const chunk of data.chunks) if (ID_X + wide(chunk.id, 12) + 4 > LEFT + 78) fail(`the id ${chunk.id} would run into its workspace in the ranking`);
  for (const name of names) if (LEFT + 78 + wide(name, 12) + 4 > LEFT + 196 - wide('0.00', 12)) fail(`the name ${name} would run into the scores in the ranking`);
  const keyed = (ranked.find((chunk) => chunk.workspace !== trace.workspaces[0].name) ?? ranked[0]).id;
  if (456 + wide(keyed, 12) + 4 > 482) fail(`the id ${keyed}, drawn in the key, would run into the words after it`);
  const focus = trace.workspaces[0];
  if (focus.shipped.length === 0) fail(`what shipped keeps nothing of ${focus.name}; the caption says what is left of it`);
  for (const workspace of trace.workspaces) if (workspace.shipped.length >= workspace.filterFirst.length) fail(`what shipped returns as much for ${workspace.name} as filtering first; the caption says the same holds for every workspace`);
  const starved = trace.workspaces.find((workspace) => workspace.shipped.length === 0);
  if (!starved) fail('what shipped leaves no workspace with nothing; the caption names one');
  if (starved.available < 2) fail(`${starved.name}, left with nothing, holds only ${chunks(starved.available)}; the caption says "they rank"`);
  if (starved.available > k) fail(`${starved.name}, left with nothing, holds ${chunks(starved.available)}; the caption ranks every one of them, and filtering first returns ${k}`);
  for (const id of [...focus.filterFirst, ...starved.filterFirst]) {
    const index = ranked.findIndex((chunk) => chunk.id === id);
    if (index >= ORDINAL.length) fail(`${id} ranks number ${index + 1}; the captions name ranks in words up to tenth`);
  }
  if (data.factors.join(' ') !== '1 2 3 4') fail(`the factors are ${data.factors.join(', ')}; the practice tries 1, 2, 3 and 4`);
  const [, twice, thrice] = trace.practice.factors;
  const all = k === 2 ? 'both' : `all ${k}`;
  if (twice.results[focus.name].length === k) fail(`fetching ${twice.fetched} already gives ${focus.name} ${all}; the practice shows twice as many coming back short`);
  if (thrice.results[focus.name].length < k) fail(`fetching ${thrice.fetched} gives ${focus.name} ${thrice.results[focus.name].length} of ${k}; the practice says it gives ${all}`);
  if (trace.practice.smallest === 0) fail('no factor up to 4 works for every workspace; the practice names the smallest that does');
  if (LEFT + wide(practiceLine(focus.name, trace.practice), 10.5) + 4 > W) fail('the practice line would run off the canvas');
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
// The practice line under the table: what twice and three times as many fetched give the workspace in focus.
const practiceLine = (focus, { factors, smallest }) => {
  const [, twice, thrice] = factors;
  return `practice: fetch ${twice.fetched}, then filter: ${focus} gets ${shown(twice.results[focus])}. fetch ${thrice.fetched}: ${shown(thrice.results[focus])}. smallest factor for every workspace: ${smallest}`;
};

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => {
    const duration = Math.max(DURATION[kind], caption.length / PACE);
    beats.push({ kind, caption, start: t, duration });
    t += duration;
  };
  const { k, ranked } = trace;
  const focus = trace.workspaces[0];
  const rankOf = (id) => ORDINAL[ranked.findIndex((chunk) => chunk.id === id)];
  const top = ranked.slice(0, k);
  const others = top.filter((chunk) => chunk.workspace !== focus.name);
  const dropped = others.map((chunk) => chunk.id);
  const one = dropped.length === 1;
  const left = focus.shipped.length;
  const starved = trace.workspaces.find((workspace) => workspace.shipped.length === 0);
  const [, twice, thrice] = trace.practice.factors;
  push('intro', `${ranked.length} chunks in one shared index, ranked for one query. A search wants the best ${k} for the workspace ${focus.name}, which holds ${focus.available} of them.`);
  push('shippedRank', `What shipped ranked first: the best ${k} of everything are ${listed(top.map((chunk) => chunk.id))}.`);
  push('shippedFilter', `Then it filtered. ${listed(dropped)} ${one ? 'belongs' : 'belong'} to ${new Set(others.map((chunk) => chunk.workspace)).size === 1 ? 'another workspace' : 'other workspaces'} and ${one ? 'is' : 'are'} dropped. ${left} ${left === 1 ? 'chunk is' : 'chunks are'} left, ${listed(focus.shipped)}, where ${k} were wanted.`);
  push('filter', `Now the other order. Filter first: keep the ${focus.available} chunks of ${focus.name}, wherever they rank.`);
  push('rank', `Then rank: the best ${k} of those are ${listed(focus.filterFirst)}. They rank ${listed(focus.filterFirst.map(rankOf))} in the whole index.`);
  push('others', `The same holds for every workspace. For ${starved.name}, what shipped returns nothing at all, though it has ${starved.available} chunks: they rank ${listed(starved.filterFirst.map(rankOf))}.`);
  push('practice', `Practice variation: an index that cannot filter first can fetch more. Fetching ${twice.fetched} gives ${focus.name} ${listed(twice.results[focus.name])}. Fetching ${thrice.fetched} gives ${k === 2 ? 'both' : `all ${k}`}. The smallest factor that works for every workspace here is ${trace.practice.smallest}.`);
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
    ctx.globalAlpha = scene.practice;
    label(ctx, practiceLine(scene.focus, { factors: scene.factors, smallest: scene.smallest }), LEFT, 372, AMBER);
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
