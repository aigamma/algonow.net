// The lesson's animation, without a DOM: the same by_match, next_one, and
// ranked as solution.py (and the counted of the practice answer), run on the
// same chunks (python/fixtures/found.json), recorded as a trace, laid out on
// a reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which the
// Python suite derives from the real functions, so the picture cannot drift.

import { clamp01, ease, ramp } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// A chunk is [page, the day it was published, its match]. A day is written year first, with its zeros, so that two
// days compare as text the way they compare as days.
const matchOf = (chunk) => chunk[2];
const publishedOf = (chunk) => chunk[1];
const apart = (best, chunk) => Math.round((matchOf(best) - matchOf(chunk)) * 1e9) / 1e9;

// by_match: what shipped, the chunks with the best match first; equal matches stay in the order they were found in.
export const byMatch = (found) => [...found].sort((one, other) => matchOf(other) - matchOf(one));

// next_one: of the chunks that are left, those within `margin` of the best match are near ties, and the newest of
// them is taken, by the day that `day` gives; of two that are as new, the better match.
export function nextOne(left, margin, day = publishedOf) {
  const ordered = byMatch(left);
  const best = ordered[0];
  let pick = best;
  for (const chunk of ordered.slice(1)) if (apart(best, chunk) <= margin && day(chunk) > day(pick)) pick = chunk;
  return pick;
}

// ranked: the chunks in the order of the rule.
export function ranked(found, margin, day = publishedOf) {
  const left = [...found];
  const out = [];
  while (left.length > 0) {
    const pick = nextOne(left, margin, day);
    out.push(pick);
    left.splice(left.indexOf(pick), 1);
  }
  return out;
}

// counted, from the practice answer: the day that counts for a page is the day of its last review, if it has one and
// it is later than the day it was published. `reviewed` maps a page to the day of its review.
export const countedWith = (reviewed) => (chunk) => (reviewed[chunk[0]] !== undefined && reviewed[chunk[0]] > chunk[1] ? reviewed[chunk[0]] : chunk[1]);

export function buildTrace(data) {
  const { margin, found, practice } = data;
  const pagesOf = (chunks) => chunks.map((chunk) => chunk[0]);
  const rows = found.map(([question, chunks, right]) => {
    const best = byMatch(chunks)[0];
    return { question, chunks, shipped: pagesOf(byMatch(chunks)), ruled: pagesOf(ranked(chunks, margin)), near: pagesOf(chunks.filter((chunk) => apart(best, chunk) <= margin)), right };
  });
  const reviewed = Object.fromEntries(practice.reviewed);
  const all = [...found, ...practice.more];
  const firsts = all.map(([, chunks]) => { const first = ranked(chunks, margin, countedWith(reviewed))[0]; return [first[0], countedWith(reviewed)(first)]; });
  return { margin, rows, shippedRight: rows.filter((row) => row.shipped[0] === row.right).length, ruledRight: rows.filter((row) => row.ruled[0] === row.right).length,
    practice: { firsts, questions: all.length, right: all.filter(([, , right], place) => firsts[place][0] === right).length, shippedRight: all.filter(([, chunks, right]) => ranked(chunks, margin)[0][0] === right).length } };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The chunks of each question,
// the order that shipped, the band of the near ties, the newest of them,
// the page that has no near tie, the two results, and the practice variation.
const DURATION = { found: 4.4, shipped: 4.4, band: 4.4, newest: 4.6, kept: 4.2, totals: 4.2, practice: 4.4 };
export const two = (value) => value.toFixed(2);

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { rows, practice } = trace;
  const count = rows.length;
  const stale = rows.filter((row) => row.shipped[0] !== row.right);
  const tied = rows.filter((row) => row.near.length > 1);
  const alone = rows.find((row) => row.near.length === 1);
  const moved = rows.find((row) => row.ruled[0] !== row.shipped[0]);
  const price = rows.find((row) => row.shipped[0] === row.right && row.ruled[0] !== row.right);
  const yearOf = (row, page) => row.chunks.find((chunk) => chunk[0] === page)[1].slice(0, 4);
  push('found', `${count} questions, each with the ${rows[0].chunks.length} chunks that the search found: the page, the day it was published, and its match. A square marks the page that holds the answer of today.`);
  push('shipped', `As shipped, the best match comes first. For ${stale.length} of ${count} questions that is a page that is out of date: ${stale.map((row) => row.shipped[0]).join(' and ')}.`);
  push('band', `By the rule, the matches within ${two(trace.margin)} of the best one are near ties: the band. In ${tied.length} of ${count} questions a second chunk lies inside it.`);
  push('newest', `Among near ties the newest page comes first: ${moved.ruled[0]} before ${moved.shipped[0]}. Then the same is done again with the chunks that are left.`);
  push('kept', alone ? `A page that matches clearly best stays first, however old it is: ${alone.shipped[0]}, from ${yearOf(alone, alone.shipped[0])}, has no chunk within its margin.`
    : 'A page that matches clearly best stays first, however old it is. Here every best match has a near tie.');
  push('totals', `The right page comes first for ${trace.shippedRight} of ${count} questions as shipped, and for ${trace.ruledRight} of ${count} by the rule.${price ? ` The price shows in the last one: ${price.ruled[0]} is newer than ${price.right}, matches about as well, and is about something else.` : ''}`);
  push('practice', `Practice variation: a review counts as the day of a page: ${practice.firsts.filter(([page], place) => place < count && page !== rows[place].ruled[0]).map(([page, day]) => `${page}, reviewed on ${day}, comes first again`).join('; ') || 'no order changes'}. With one more question: ${practice.right} of ${practice.questions}.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

export const DROP = 8, CLOSE_IN = 6;   // px a part drops (or rises) into place, at full strength; px a ring closes in from
const LAND = 0.35, SLIDE = 0.7, GROW = 0.9, RING_CLOSE = 0.3, RING_FADE = 0.4;

// The drawable state at `elapsed` seconds: how much of each part is drawn, and the caption.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf(kind) ? 1 : (beatIndex === indexOf(kind) ? ramp(local, from, duration) : 0));
  const count = trace.rows.length;
  const { rows } = trace;
  // A part of the step of `kind` that comes `at` seconds into it and takes `duration`: 0 before its step, 1 after it.
  const into = (kind, at, duration) => (beatIndex > indexOf(kind) ? 1 : (beatIndex === indexOf(kind) ? ramp(local, at, duration) : 0));
  // When a question comes in, and when it is ranked as shipped and by the rule: as the counts of the scene reach it.
  const cameAt = (block) => 0.4 + 3.0 * block / count;
  const shippedAt = (block) => 0.4 + 2.6 * (block + 1) / count;
  const ruledAt = (block) => 0.4 + 2.8 * (block + 1) / count;
  // A ring closes on a circle or a box `at` seconds into the step and fades from `goneAt`.
  const rings = [];
  const ringOn = (shape, color, at, goneAt) => {
    const close = ramp(local, at, RING_CLOSE);
    const gone = ramp(local, goneAt, RING_FADE);
    if (close > 0 && gone < 1) rings.push({ ...shape, color, close, gone });
  };
  // The band: once it has grown, a ring on each near tie of the best match, a question at a time.
  if (beat.kind === 'band') rows.map((row, block) => [row, block]).filter(([row]) => row.near.length > 1).forEach(([row, block], k) => {
    const best = byMatch(row.chunks)[0];
    row.chunks.forEach((chunk, place) => {
      if (chunk[0] !== best[0] && row.near.includes(chunk[0])) ringOn({ circle: [xOf(chunk[2]), rowY(block, place) - 4, DOT + 6] }, INK, 1.6 + k * 0.3, 2.4 + k * 0.3);
    });
  });
  // The newest: where the rule takes another page, a green ring on the day that makes it the newest, just before it is ranked.
  if (beat.kind === 'newest') rows.forEach((row, block) => {
    if (row.ruled[0] === row.shipped[0]) return;
    const place = row.chunks.findIndex((chunk) => chunk[0] === row.ruled[0]);
    ringOn({ box: dayBox(block, place, row.chunks[place][1]) }, GREEN, ruledAt(block) - 0.5, ruledAt(block) + 0.3);
  });
  // Kept: a ring on the band of a best match that has no near tie, with nothing in it but that match, and then on its two first places.
  if (beat.kind === 'kept') rows.map((row, block) => [row, block]).filter(([row]) => row.near.length === 1).forEach(([row, block], k) => {
    ringOn({ box: bandBox(block, row, trace.margin) }, INK, 1.2 + k * 0.3, 2.0 + k * 0.3);
    ringOn({ box: firstsBox(block, row.chunks.findIndex((chunk) => chunk[0] === row.ruled[0])) }, INK, 2.0 + k * 0.3, 2.8 + k * 0.3);
  });
  // The totals: once the result of the rule is in, a ring on the price, the page that holds the answer and the newer page the rule puts first.
  const price = rows.findIndex((row) => row.shipped[0] === row.right && row.ruled[0] !== row.right);
  if (beat.kind === 'totals' && price >= 0) {
    const places = [rows[price].right, rows[price].ruled[0]].map((page) => rows[price].chunks.findIndex((chunk) => chunk[0] === page));
    ringOn({ box: pagesBox(price, Math.min(...places), Math.max(...places), rows[price].chunks) }, INK, 2.2, 3.2);
  }
  const motion = { rings,
    rows: rows.map((row, block) => into('found', cameAt(block), LAND)),
    dots: rows.map((row, block) => into('found', cameAt(block) + 0.15, SLIDE)),
    shipped: rows.map((row, block) => into('shipped', shippedAt(block), LAND)),
    redRing: rows.map((row, block) => into('shipped', shippedAt(block), RING_CLOSE)),
    ruled: rows.map((row, block) => into('newest', ruledAt(block), LAND)),
    greenRing: rows.map((row, block) => into('newest', ruledAt(block), RING_CLOSE)),
    band: into('band', 0.5, GROW), alone: into('kept', 0.5, 0.6), amber: into('practice', 0.6, 0.5),
    lines: { shippedLine: into('totals', 0.5, 0.5), ruleLine: into('totals', 1.4, 0.5), practiceLine: into('practice', 0.6, 0.5) } };
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace, motion,
    // For how many questions the chunks are shown, from the top.
    blocks: state('found', 0.4, 3.0) * count,
    // As shipped: for how many questions the order by match is written and its first chunk ringed.
    shipped: state('shipped', 0.4, 2.6) * count,
    // The band of the near ties of each best match.
    band: state('band', 0.5, 0.6),
    // By the rule: for how many questions the order of the rule is written and its first chunk ringed.
    ruled: state('newest', 0.4, 2.8) * count,
    // The note beside a best match that has no near tie.
    alone: state('kept', 0.5, 0.6),
    shippedLine: state('totals', 0.5, 0.5),
    ruleLine: state('totals', 1.4, 0.5),
    practiceLine: state('practice', 0.6, 0.5),
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', TRACK = '#33405c', BAND = '#1f2a40';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
export const COLOR = { ink: INK, dim: DIM, green: GREEN, red: RED, amber: AMBER };
const away = (value) => DROP * (1 - ease(value));
// How far each part has come into its place: a scene without motion is at rest, which is how every step ends.
const REST = { rings: [], rows: [], dots: [], shipped: [], redRing: [], ruled: [], greenRing: [], band: 1, alone: 1, amber: 1, lines: {} };
const got = (list, key) => (list[key] === undefined ? 1 : list[key]);
// A question is a block of rows, one for each chunk: the page, its day, a dot at its match, and its place both ways.
export const X_NOTE = 28, X_MARK = 38, X_PAGE = 52, X_DAY = 176, X_LOW = 290, X_HIGH = 690, AXIS_LOW = 0.4, AXIS_HIGH = 0.9, X_SHIPPED = 746, X_RULED = 832, BLOCK_TOP = 96, BLOCK = 68, ROW = 16, DOT = 3.5;
export const xOf = (match) => X_LOW + (match - AXIS_LOW) * (X_HIGH - X_LOW) / (AXIS_HIGH - AXIS_LOW);
export const questionY = (block) => BLOCK_TOP + block * BLOCK;
export const rowY = (block, place) => questionY(block) + (place + 1) * ROW;
// The boxes the rings close on, at 6.3 px a character: the day of a chunk; the band of a best match with its rings;
// the first place of a chunk both ways; and the pages of a question from one row to another, with the square.
const textWidth = (text) => Math.ceil(text.length * 6.3);
export const dayBox = (block, place, day) => [X_DAY - 3, rowY(block, place) - 11, textWidth(day) + 6, 15];
export function bandBox(block, row, margin) {
  const best = byMatch(row.chunks)[0][2];
  const left = xOf(best - margin);
  return [left, rowY(block, 0) - 16, xOf(best) + DOT + 13 - left, row.chunks.length * ROW + 8];
}
export const firstsBox = (block, place) => [X_SHIPPED - 10, rowY(block, place) - 11, X_RULED - X_SHIPPED + 20, 15];
export const pagesBox = (block, from, to, chunks) => [X_MARK - 4, rowY(block, from) - 11, X_PAGE + Math.max(...chunks.slice(from, to + 1).map((chunk) => textWidth(chunk[0]))) + 4 - (X_MARK - 4), (to - from) * ROW + 15];

function label(ctx, text, x, y, color = DIM, size = 10.5, align = 'left') {
  ctx.font = `${size}px ${MONO}`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function ring(ctx, x, y, radius, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.stroke();
}

export function drawScene(ctx, scene) {
  ctx.globalAlpha = 1;
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = 'alphabetic';
  const say = (alpha, text, x, y, color, size = 10.5, align = 'left') => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    label(ctx, text, x, y, color, size, align);
    ctx.globalAlpha = 1;
  };
  const { trace } = scene;
  const { rows, practice } = trace;
  const m = scene.motion || REST;
  label(ctx, 'two chunks match about equally: which comes first, the better match or the newer page?', X_NOTE, 30, INK, 13);
  label(ctx, `a dot is a chunk, at its match; the band holds the near ties of the best match: ${two(trace.margin)} wide`, X_NOTE, 50, DIM);
  label(ctx, 'page', X_PAGE, 76, DIM);
  label(ctx, 'published', X_DAY, 76, DIM);
  for (let tenth = Math.round(AXIS_LOW * 10); tenth <= Math.round(AXIS_HIGH * 10); tenth += 1) label(ctx, two(tenth / 10), xOf(tenth / 10), 76, DIM, 10.5, 'center');
  label(ctx, 'as shipped', X_SHIPPED, 76, RED, 10.5, 'center');
  label(ctx, 'by the rule', X_RULED, 76, GREEN, 10.5, 'center');

  rows.forEach((row, block) => {
    const appear = clamp01(scene.blocks - block);
    if (appear <= 0) return;
    const best = byMatch(row.chunks)[0];
    // The band of the near ties: from the margin under the best match up to the best match, across the block. It grows
    // out to the left from the best match as it comes in.
    if (scene.band > 0) {
      const short = m.band === 1 ? 0 : (xOf(best[2]) - xOf(best[2] - trace.margin)) * (1 - ease(m.band));
      ctx.globalAlpha = scene.band;
      ctx.fillStyle = BAND;
      ctx.fillRect(xOf(best[2] - trace.margin) + short, rowY(block, 0) - 13, xOf(best[2]) - xOf(best[2] - trace.margin) + DOT + 3 - short, row.chunks.length * ROW + 2);
      ctx.globalAlpha = 1;
    }
    // A question drops into place as it comes in, and each dot slides along its line from 0.40 to its match.
    const lift = away(got(m.rows, block));
    const slide = got(m.dots, block);
    ctx.globalAlpha = appear;
    label(ctx, row.question, X_PAGE, questionY(block) - lift, DIM);
    row.chunks.forEach(([page, published, match], place) => {
      const y = rowY(block, place) - lift;
      if (page === row.right) { ctx.fillStyle = INK; ctx.fillRect(X_MARK, y - 8, 6, 6); }
      label(ctx, page, X_PAGE, y, INK);
      label(ctx, published, X_DAY, y, DIM);
      ctx.fillStyle = TRACK;
      ctx.fillRect(X_LOW, y - 4, X_HIGH - X_LOW, 1);
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(slide === 1 ? xOf(match) : X_LOW + (xOf(match) - X_LOW) * ease(slide), y - 4, DOT, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalAlpha = 1;
    // As shipped: the place of each chunk by its match, dropping in, and a red ring that closes on the first.
    if (scene.shipped >= block + 1 - 1e-9) {
      const fall = away(got(m.shipped, block));
      const wide = CLOSE_IN * (1 - ease(got(m.redRing, block)));
      row.chunks.forEach(([page, , match], place) => {
        const rank = row.shipped.indexOf(page) + 1;
        label(ctx, String(rank), X_SHIPPED, rowY(block, place) - fall, rank === 1 ? RED : DIM, 10.5, 'center');
        if (rank === 1) ring(ctx, xOf(match), rowY(block, place) - 4, DOT + 3 + wide, RED);
      });
    }
    // By the rule: the place of each chunk, dropping in, and a green ring that closes on the first.
    if (scene.ruled >= block + 1 - 1e-9) {
      const fall = away(got(m.ruled, block));
      const wide = CLOSE_IN * (1 - ease(got(m.greenRing, block)));
      row.chunks.forEach(([page, , match], place) => {
        const rank = row.ruled.indexOf(page) + 1;
        label(ctx, String(rank), X_RULED, rowY(block, place) - fall, rank === 1 ? GREEN : DIM, 10.5, 'center');
        if (rank === 1) ring(ctx, xOf(match), rowY(block, place) - 4, DOT + 6 + wide, GREEN);
      });
    }
    // A best match that has no near tie: the note drops in beside its band.
    if (row.near.length === 1) say(scene.alone, 'no near tie', xOf(best[2] - trace.margin) - 8, rowY(block, row.chunks.findIndex((chunk) => chunk[0] === best[0])) - away(m.alone), DIM, 10.5, 'right');
    // The practice variation: an amber ring that closes on the chunk that comes first when a review counts, where it differs.
    if (scene.practiceLine > 0 && practice.firsts[block][0] !== row.ruled[0]) {
      const place = row.chunks.findIndex((chunk) => chunk[0] === practice.firsts[block][0]);
      ctx.globalAlpha = scene.practiceLine;
      ring(ctx, xOf(row.chunks[place][2]), rowY(block, place) - 4, DOT + 9 + CLOSE_IN * (1 - ease(m.amber)), AMBER);
      ctx.globalAlpha = 1;
    }
  });

  // The three results, each rising into place.
  const count = rows.length;
  say(scene.shippedLine, `as shipped: the best match first; the right page comes first for ${trace.shippedRight} of ${count} questions`, X_NOTE, 386 + away(got(m.lines, 'shippedLine')), RED);
  say(scene.ruleLine, `by the rule: the newest of the near ties first; the right page comes first for ${trace.ruledRight} of ${count} questions`, X_NOTE, 404 + away(got(m.lines, 'ruleLine')), GREEN);
  say(scene.practiceLine, `practice: a review counts as the day of a page; with one more question, the right page comes first for ${practice.right} of ${practice.questions}`, X_NOTE, 422 + away(got(m.lines, 'practiceLine')), AMBER);

  // The key.
  let x = X_NOTE;
  ctx.fillStyle = INK; ctx.fillRect(x, 443, 6, 6);
  label(ctx, 'holds the answer of today', x + 14, 451);
  x += 196;
  ctx.fillStyle = BAND; ctx.fillRect(x, 441, 22, 12);
  label(ctx, `near ties: within ${two(trace.margin)} of the best match`, x + 30, 451);
  x += 290;
  ring(ctx, x + 7, 447, DOT + 3, RED);
  label(ctx, 'first as shipped', x + 20, 451);
  x += 146;
  ring(ctx, x + 7, 447, DOT + 3, GREEN);
  label(ctx, 'first by the rule', x + 20, 451);
  x += 152;
  ring(ctx, x + 7, 447, DOT + 3, AMBER);
  label(ctx, 'practice', x + 20, 451);
  ctx.globalAlpha = 1;

  // The rings of the motion, last: each closes in on its circle or box from CLOSE_IN px out, then fades.
  ctx.lineWidth = 1.5;
  for (const item of m.rings) {
    const out = CLOSE_IN * (1 - ease(item.close));
    ctx.globalAlpha = 1 - item.gone;
    ctx.strokeStyle = item.color;
    ctx.beginPath();
    if (item.circle) ctx.arc(item.circle[0], item.circle[1], item.circle[2] + out, 0, Math.PI * 2);
    else ctx.rect(item.box[0] - out, item.box[1] - out, item.box[2] + 2 * out, item.box[3] + 2 * out);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}
