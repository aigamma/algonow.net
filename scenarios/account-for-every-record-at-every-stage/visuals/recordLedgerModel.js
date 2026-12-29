// The lesson's animation, without a DOM: the same four stages, run, check,
// tally, and count as solution.py (and the newest stage of the practice files,
// as shipped and as answered), run on the same 24 tickets
// (python/fixtures/tickets.json), recorded as a trace, laid out on a
// reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which the
// Python suite derives from the real functions, so the picture cannot drift.

import { clamp01, ease, ramp } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// A stage: a function from the records it gets to [what it keeps, what it drops as [record, reason] pairs].
const split = (records, keep, reason) => {
  const kept = [];
  const dropped = [];
  for (const record of records) {
    if (keep(record)) kept.push(record);
    else dropped.push([record, reason]);
  }
  return [kept, dropped];
};
const wordsOf = (text) => text.split(/[ \t\n\r\v\f]+/).filter((word) => word !== '');
export const parse = (records) => split(records, (record) => record.text !== '', 'no text');
export const longEnough = (shortest) => (records) => split(records, (record) => wordsOf(record.text).length >= shortest, 'too short');
export function dedupe(records) {
  const seen = new Set();
  return split(records, (record) => {
    if (seen.has(record.text)) return false;
    seen.add(record.text);
    return true;
  }, 'duplicate');
}
export const join = (labels) => (records) => split(records, (record) => Object.hasOwn(labels, record.id), 'no label');

// run: send the records through the stages, and keep a ledger with one row for each stage.
export function run(records, stages) {
  const ledger = [];
  let current = records;
  for (const [name, stage] of stages) {
    const [kept, dropped] = stage(current);
    ledger.push({ stage: name, in: current.length, kept: kept.length, dropped });
    current = kept;
  }
  return [current, ledger];
}

// check: what does not add up. An empty list means that every record is accounted for.
export function check(ledger) {
  const problems = [];
  for (const row of ledger) {
    if (row.in - row.kept - row.dropped.length !== 0) problems.push(`${row.stage}: ${row.in} came in, ${row.kept} were kept, and ${row.dropped.length} were dropped`);
  }
  return problems;
}

// tally: the drops, counted by reason and by one field of the record.
export function tally(ledger, field) {
  const counts = {};
  for (const row of ledger) {
    for (const [record, reason] of row.dropped) {
      counts[reason] = counts[reason] || {};
      counts[reason][record[field]] = (counts[reason][record[field]] || 0) + 1;
    }
  }
  return counts;
}

export const count = (records, product) => records.filter((record) => record.product === product).length;

// newest, from the practice files: the newest version of each ticket where its first version stood. As shipped it says nothing about the versions that it replaces.
export function newest(records, silent = false) {
  const latest = new Map();
  const dropped = [];
  for (const record of records) {
    const before = latest.get(record.id);
    if (before === undefined) latest.set(record.id, record);
    else if ((record.version || 1) > (before.version || 1)) {
      dropped.push([before, 'older version']);
      latest.set(record.id, record);
    } else dropped.push([record, 'older version']);
  }
  return [[...latest.values()], silent ? [] : dropped];
}

export function buildTrace(data) {
  const { shortest, records, labels, edits } = data;
  const stages = [['parse', parse], ['filter', longEnough(shortest)], ['dedupe', dedupe], ['join', join(labels)]];
  const [written, ledger] = run(records, stages);
  let current = records.map((record) => record.id);
  const rows = ledger.map((row) => {
    const gone = row.dropped.map(([record]) => record.id);
    current = current.filter((id) => !gone.includes(id));
    return { stage: row.stage, in: row.in, kept: current, dropped: row.dropped.map(([record, reason]) => [record.id, reason]) };
  });
  const products = [...new Set(records.map((record) => record.product))].sort();
  const tickets = records.concat(edits);
  const [kept, dropped] = newest(tickets);
  const [silentKept, silentDropped] = newest(tickets, true);
  return {
    tickets: records.map((record) => ({ id: record.id, product: record.product })),
    stages: rows,
    problems: check(ledger),
    tally: tally(ledger, 'product'),
    products: products.map((product) => ({ product, in: count(records, product), written: count(written, product) })),
    shipped: written.length,
    practice: { in: tickets.length, kept: kept.length, dropped: dropped.length, silent: check([{ stage: 'newest', in: tickets.length, kept: silentKept.length, dropped: silentDropped }]) },
  };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The tickets, the four stages
// one by one, what is written of each product, and the practice variation.
const DURATION = { intro: 4.2, parse: 4.6, filter: 4.2, dedupe: 4.2, join: 4.6, products: 4.6, practice: 4.4 };

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const [parsed, filtered, deduped, joined] = trace.stages;
  const reason = (stage) => stage.dropped[0][1];
  const billing = trace.tally[reason(joined)].billing;
  const by = Object.fromEntries(trace.products.map((row) => [row.product, row]));
  push('intro', `${trace.tickets.length} tickets of three products: ${by.app.in} of the app, ${by.web.in} of the web, and ${by.billing.in} of billing.`);
  push('parse', `parse gets ${parsed.in}, keeps ${parsed.kept.length}, and drops ${parsed.dropped.length} for "${reason(parsed)}". ${parsed.in} is ${parsed.kept.length} and ${parsed.dropped.length}: the stage accounts for all that it got.`);
  push('filter', `filter gets the ${filtered.in} that parse kept, keeps ${filtered.kept.length}, and drops ${filtered.dropped.length} for "${reason(filtered)}".`);
  push('dedupe', `dedupe gets ${deduped.in}, keeps ${deduped.kept.length}, and drops ${deduped.dropped.length}, each a "${reason(deduped)}" of an earlier ticket.`);
  push('join', `join gets ${joined.in}, keeps ${joined.kept.length}, and drops ${joined.dropped.length} for "${reason(joined)}". ${billing} of the ${joined.dropped.length} are billing tickets.`);
  push('products', `As shipped the pipeline printed one number, ${trace.shipped}. By product: ${by.app.written} of ${by.app.in}, ${by.web.written} of ${by.web.in}, and ${by.billing.written} of the ${by.billing.in} billing tickets are written.`);
  push('practice', `Practice variation: a new stage got ${trace.practice.in} records and kept ${trace.practice.kept} without a word. The ledger does not add up, and the check names the stage.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

const STAGE_BEATS = ['parse', 'filter', 'dedupe', 'join'];
export const DROP = 8, CLOSE_IN = 6;   // px a label drops into place; px a ring or an edge closes in from
export const SETTLE = 4, GLIDE = 48;   // px a ticket drops into the first column (half a gap); px a column glides in from
const RING_CLOSE = 0.3, RING_FADE = 0.4, FALL_GAP = 0.12;

// The drawable state at `elapsed` seconds: how much of each part is drawn, the moves, the rings, and the caption.
// Every motion is over before its step ends, so each step ends on the same picture.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf(kind) ? 1 : (beatIndex === indexOf(kind) ? ramp(local, from, duration) : 0));
  const productOf = Object.fromEntries(trace.tickets.map((ticket) => [ticket.id, ticket.product]));
  // The written tickets of each product, in their order in the last column, and how far each has glided into its row.
  const writtenOf = trace.products.map((row) => trace.stages[trace.stages.length - 1].kept.filter((id) => productOf[id] === row.product));
  const tolds = STAGE_BEATS.map((kind, index) => 2.5 + (trace.stages[index].dropped.length - 1) * FALL_GAP);

  // A ring closes on a box `at` seconds into the step and fades from `goneAt`. Intro: the five billing tickets.
  // Each stage: the sum that has to hold, once it is told. Products: the row of a product of which nothing is written.
  const rings = [];
  const ring = (box, color, at, goneAt) => {
    const close = ramp(local, at, RING_CLOSE);
    const gone = ramp(local, goneAt, RING_FADE);
    if (close > 0 && gone < 1) rings.push({ box, color, close, gone });
  };
  if (beat.kind === 'intro') trace.tickets.map((ticket, place) => [ticket.product, place]).filter(([product]) => product === 'billing')
    .forEach(([, place], k) => ring(squareBox(slotX(0, place), slotY(place)), TINTS.billing, 2.8 + k * 0.1, 3.2 + k * 0.1));
  const stageIndex = STAGE_BEATS.indexOf(beat.kind);
  if (stageIndex >= 0) {
    const stage = trace.stages[stageIndex];
    ring(sumBox(stageIndex + 1, `${stage.in} = ${stage.kept.length} + ${stage.dropped.length}`), GREEN, tolds[stageIndex] + 0.4, tolds[stageIndex] + 0.85);
  }
  const none = trace.products.findIndex((row) => row.written === 0);
  if (beat.kind === 'products' && none >= 0) ring(rowBox(none, trace.products[none]), RED, 2.5, 3.1);   // once every glide has landed

  return { t, beatIndex, beat: beat.kind, caption: beat.caption, tickets: trace.tickets, stages: trace.stages, problems: trace.problems, tally: trace.tally, products: trace.products,
    shipped: trace.shipped, practice: trace.practice, rings, writtenOf,
    settle: trace.tickets.map((_, place) => state('intro', 0.4 + place * 0.075, 0.45)),
    falls: STAGE_BEATS.map((kind, index) => trace.stages[index].dropped.map((_, k) => state(kind, 1.8 + k * FALL_GAP, 0.5))),
    edges: STAGE_BEATS.map((kind, index) => trace.stages[index].dropped.map((_, k) => state(kind, 2.3 + k * FALL_GAP, 0.3))),
    told: STAGE_BEATS.map((kind, index) => state(kind, tolds[index], 0.4)),
    landed: writtenOf.map((ids, place) => ids.map((_, index) => state('products', 0.6 + place * 0.5 + index * 0.06, 0.5))),
    listed: state('intro', 0.4, 1.8) * trace.tickets.length,
    kept: STAGE_BEATS.map((kind) => state(kind, 0.5, 1.0)),
    drops: STAGE_BEATS.map((kind) => state(kind, 1.8, 0.8)),
    productRows: state('products', 0.5, 1.5) * trace.products.length,
    shippedLine: state('products', 2.4, 0.5),
    ruleLine: state('products', 3.2, 0.5),
    practiceLine: state('practice', 0.6, 0.5),
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', EMPTY = '#1b2233';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
export const TINTS = { app: '#8696b8', web: '#5fd4d0', billing: '#d98ec2' };
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
export const X_LABEL = 28, X0 = 40, COLUMN = 172, CELL = 16, PITCH = 20, PER_ROW = 6, GRID_TOP = 78, DROP_TOP = 178, X_PRODUCT = 150, PRODUCT_TOP = 262;
export const columnX = (column) => X0 + column * COLUMN;
export const slotX = (column, place) => columnX(column) + (place % PER_ROW) * PITCH;
export const slotY = (place) => GRID_TOP + Math.floor(place / PER_ROW) * PITCH;
const away = (value) => DROP * (1 - ease(value));
// The boxes the rings close on (a label's characters are 6.3 px wide): a square, with a margin that stays in the gap
// to its neighbours; the sum under a stage's column; the row of a product with its count.
const textWidth = (text) => Math.ceil(text.length * 6.3);
export const squareBox = (x, y) => [x - 2, y - 2, CELL + 4, CELL + 4];
export const sumBox = (column, text) => [columnX(column) - 4, DROP_TOP + 37, textWidth(text) + 8, 15];
export const rowBox = (place, row) => [X_PRODUCT - 4, PRODUCT_TOP + place * 22 - 4, row.in * PITCH + 16 + textWidth(`${row.written} of ${row.in}`), CELL + 8];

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
  const productOf = Object.fromEntries(scene.tickets.map((ticket) => [ticket.id, ticket.product]));
  const placeOf = Object.fromEntries(scene.tickets.map((ticket, place) => [ticket.id, place]));
  label(ctx, '24 tickets through four stages: what each stage keeps, and what it drops', X_LABEL, 30, INK, 13);

  // The tickets as they come in: one square for each, in the color of its product. A ticket keeps its place in every column.
  label(ctx, `${scene.tickets.length} tickets`, columnX(0), 64, INK);
  scene.tickets.forEach((ticket, place) => {
    const appear = clamp01(scene.listed - place);
    if (appear <= 0) return;
    ctx.globalAlpha = appear;
    ctx.fillStyle = TINTS[ticket.product];
    ctx.fillRect(slotX(0, place), slotY(place) - SETTLE * (1 - ease(scene.settle[place])), CELL, CELL);   // each drops into place
    ctx.globalAlpha = 1;
  });

  scene.stages.forEach((stage, index) => {
    const column = index + 1;
    const kept = scene.kept[index];
    if (kept <= 0) return;
    ctx.globalAlpha = kept;
    label(ctx, `${stage.stage} keeps ${stage.kept.length}`, columnX(column), 64 - away(kept), INK);
    // The places of the tickets that came in, and in them the tickets that the stage keeps. They glide in from the
    // gap before the column; a ticket that the stage drops keeps its color until it falls out of its place.
    const came = index === 0 ? scene.tickets.map((ticket) => ticket.id) : scene.stages[index - 1].kept;
    const fallOf = Object.fromEntries(stage.dropped.map(([id], k) => [id, scene.falls[index][k]]));
    const shift = kept === 1 ? 0 : GLIDE * (1 - ease(kept));
    for (const id of came) {
      ctx.fillStyle = stage.kept.includes(id) || !(fallOf[id] > 0) ? TINTS[productOf[id]] : EMPTY;
      ctx.fillRect(slotX(column, placeOf[id]) - shift, slotY(placeOf[id]), CELL, CELL);
    }
    ctx.globalAlpha = 1;
    // What the stage drops: each ticket falls from its place into the row under the column, where a red edge
    // closes in on it. Then the reason and the sum that has to hold drop in.
    stage.dropped.forEach(([id], place) => {
      const fall = scene.falls[index][place];
      if (fall <= 0) return;
      const x = columnX(column) + place * PITCH;
      const [fromX, fromY] = [slotX(column, placeOf[id]), slotY(placeOf[id])];
      ctx.fillStyle = TINTS[productOf[id]];
      ctx.fillRect(fall === 1 ? x : fromX + (x - fromX) * ease(fall), fall === 1 ? DROP_TOP : fromY + (DROP_TOP - fromY) * ease(fall), CELL, CELL);
      const edge = scene.edges[index][place];
      if (edge <= 0) return;
      const out = CLOSE_IN * (1 - ease(edge));
      ctx.strokeStyle = RED;
      ctx.lineWidth = 2;
      ctx.strokeRect(x - 1 - out, DROP_TOP - 1 - out, CELL + 2 + 2 * out, CELL + 2 + 2 * out);
      ctx.lineWidth = 1;
    });
    const told = scene.told[index];
    if (told <= 0) return;
    ctx.globalAlpha = told;
    label(ctx, `drops ${stage.dropped.length}: ${stage.dropped[0][1]}`, columnX(column), DROP_TOP + 32 - away(told), RED);
    label(ctx, `${stage.in} = ${stage.kept.length} + ${stage.dropped.length}`, columnX(column), DROP_TOP + 48 - away(told), GREEN);
    ctx.globalAlpha = 1;
  });

  // What is written of each product: one square for each ticket that came in, filled when it is written.
  if (scene.productRows > 0) label(ctx, 'written, of each product', X_LABEL, PRODUCT_TOP - 14, DIM);
  scene.products.forEach((row, place) => {
    const alpha = clamp01(scene.productRows - place);
    if (alpha <= 0) return;
    const y = PRODUCT_TOP + place * 22 - away(alpha);   // each row drops into place
    ctx.globalAlpha = alpha;
    label(ctx, row.product, X_LABEL, y + 12, INK);
    for (let index = 0; index < row.in; index += 1) {
      ctx.fillStyle = index < row.written && scene.landed[place][index] === 1 ? TINTS[row.product] : EMPTY;
      ctx.fillRect(X_PRODUCT + index * PITCH, y, CELL, CELL);
    }
    label(ctx, `${row.written} of ${row.in}`, X_PRODUCT + row.in * PITCH + 8, y + 12, row.written === 0 ? RED : DIM);
    ctx.globalAlpha = 1;
  });
  // The written tickets glide down from the last column into the row of their product.
  scene.writtenOf.forEach((ids, place) => ids.forEach((id, index) => {
    const go = scene.landed[place][index];
    if (go <= 0 || go >= 1) return;
    const [fromX, fromY] = [slotX(scene.stages.length, placeOf[id]), slotY(placeOf[id])];
    const [x, y] = [X_PRODUCT + index * PITCH, PRODUCT_TOP + place * 22];
    ctx.fillStyle = TINTS[productOf[id]];
    ctx.fillRect(fromX + (x - fromX) * ease(go), fromY + (y - fromY) * ease(go), CELL, CELL);
  }));

  const last = scene.stages[scene.stages.length - 1];
  const reason = last.dropped[0][1];
  say(scene.shippedLine, `as shipped, the pipeline printed one line: ${scene.shipped} examples written`, X_LABEL, 350 + away(scene.shippedLine), RED);   // each line rises in
  say(scene.ruleLine, `with the ledger: every stage adds up, and ${last.stage} drops ${last.dropped.length} for "${reason}", ${scene.tally[reason].billing} of them billing tickets`, X_LABEL, 368 + away(scene.ruleLine), GREEN);
  say(scene.practiceLine, `practice: a stage that keeps the newest version got ${scene.practice.in} and kept ${scene.practice.kept} without a word, and the check names it`, X_LABEL, 386 + away(scene.practiceLine), AMBER);

  // The key.
  let x = X_LABEL;
  for (const product of Object.keys(TINTS)) {
    ctx.fillStyle = TINTS[product];
    ctx.fillRect(x, 432, 14, 14);
    label(ctx, product, x + 22, 443);
    x += 40 + product.length * 8;
  }
  x += 20;
  ctx.fillStyle = TINTS.app; ctx.fillRect(x, 432, 14, 14);
  ctx.strokeStyle = RED; ctx.lineWidth = 2; ctx.strokeRect(x - 1, 431, 16, 16); ctx.lineWidth = 1;
  label(ctx, 'dropped, with a reason', x + 24, 443);
  x += 220;
  ctx.fillStyle = EMPTY; ctx.fillRect(x, 432, 14, 14);
  label(ctx, 'no longer there', x + 22, 443);
  ctx.globalAlpha = 1;

  // The rings, last: each closes in on its box from CLOSE_IN px out, then fades once it has made its point.
  ctx.lineWidth = 1.5;
  for (const item of scene.rings) {
    const out = CLOSE_IN * (1 - ease(item.close));
    const [rx, ry, rw, rh] = item.box;
    ctx.globalAlpha = 1 - item.gone;
    ctx.strokeStyle = item.color;
    ctx.beginPath();
    ctx.rect(rx - out, ry - out, rw + 2 * out, rh + 2 * out);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.lineWidth = 1;
}
