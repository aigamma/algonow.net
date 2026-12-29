// The lesson's animation, without a DOM: the same as_shipped, by_the_rule,
// tokens_of, bill, plain, and summary as solution.py (and the kind_of and
// bill of the practice answer), run on the same requests
// (python/fixtures/requests.json), recorded as a trace, laid out on a
// reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which the
// Python suite derives from the real functions, so the picture cannot drift.
import { clamp01, ramp, ease, got, away, ringsFor, drawRings } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// as_shipped: the time of day first, then the stable parts with the mark after the last of them, then the rest.
export function asShipped(stable, minute, clock, customer, question) {
  return { blocks: [[`the time is ${clock}`, 8], ...stable, [`the customer is ${customer}`, 10], [`question ${minute}`, question]], front: 1 + stable.length };
}

// by_the_rule: what never changes first, the mark after it, and then everything that changes.
export function byTheRule(stable, minute, clock, customer, question) {
  return { blocks: [...stable, [`the time is ${clock}`, 8], [`the customer is ${customer}`, 10], [`question ${minute}`, question]], front: stable.length };
}

export const tokensOf = (blocks) => blocks.reduce((total, [, tokens]) => total + tokens, 0);

// bill: what a provider with a cache for fronts bills, request by request, in hundredths of a plain token.
export function bill(data, build) {
  const lastUsed = new Map();
  return data.requests.map(([minute, clock, customer, question]) => {
    const { blocks, front } = build(data.stable, minute, clock, customer, question);
    const key = JSON.stringify(blocks.slice(0, front));
    const hit = lastUsed.has(key) && minute - lastUsed.get(key) < data.lifetime;
    lastUsed.set(key, minute);
    const frontTokens = tokensOf(blocks.slice(0, front));
    return { minute, blocks, front, frontTokens, kind: hit ? 'hit' : 'write', billed: frontTokens * (hit ? data.read : data.write) + tokensOf(blocks.slice(front)) * 100 };
  });
}

// plain: what the same requests cost without a cache.
export const plain = (data, build) => data.requests.reduce((total, [minute, clock, customer, question]) => total + tokensOf(build(data.stable, minute, clock, customer, question).blocks) * 100, 0);

// summary: the hits, the writes, and the hundredths that are billed in all.
export const summary = (lines) => ({ hits: lines.filter((line) => line.kind === 'hit').length, writes: lines.filter((line) => line.kind !== 'hit').length, billed: lines.reduce((total, line) => total + line.billed, 0) });

// kind_of, from the practice answer: plain under the minimum, a hit when the front is in the cache, a write otherwise.
export const kindOf = (frontTokens, known, minimum) => (frontTokens < minimum ? 'plain' : (known ? 'hit' : 'write'));

// The bill of the practice answer, for prompts that begin with the stable blocks.
export function billSmall(data, stable) {
  const front = tokensOf(stable);
  let lastUsed = null;
  const out = { tokens: front, hits: 0, writes: 0, billed: 0 };
  for (const [minute, , , question] of data.requests) {
    const kind = kindOf(front, lastUsed !== null && minute - lastUsed < data.lifetime, data.practice.minimum);
    if (kind === 'hit') { out.hits += 1; out.billed += front * data.read; } else if (kind === 'write') { out.writes += 1; out.billed += front * data.write; } else out.billed += front * 100;
    lastUsed = minute;
    out.billed += (8 + 10 + question) * 100;
  }
  return out;
}

export function buildTrace(data) {
  const way = (build) => { const requests = bill(data, build); return { requests, ...summary(requests) }; };
  return { write: data.write, read: data.read, lifetime: data.lifetime, stableTokens: tokensOf(data.stable), without: plain(data, asShipped), shipped: way(asShipped), rule: way(byTheRule),
    practice: { minimum: data.practice.minimum, short: billSmall(data, data.practice.short), longer: billSmall(data, data.practice.longer) } };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The parts of a prompt, the
// requests as shipped, why no front is read, the requests with the rule, the
// gap that is longer than the life of the cache, the bills, and the practice
// variation.
const DURATION = { start: 4.2, shipped: 4.6, why: 4.2, rule: 4.6, gap: 4.2, totals: 4.4, practice: 4.4 };
export const grouped = (whole) => String(Math.round(whole)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
export const tokens = (hundredths) => grouped(hundredths / 100);
export const versus = (billed, without) => (billed > without ? `${(100 * (billed - without) / without).toFixed(0)} percent more` : `${(100 * (without - billed) / without).toFixed(0)} percent less`);
// The first request with the rule that writes the front again, and the minutes since the request before it.
export function secondWrite(trace) {
  const rows = trace.rule.requests;
  const place = rows.findIndex((row, index) => index > 0 && row.kind === 'write');
  return place < 0 ? null : { place, minute: rows[place].minute, gap: rows[place].minute - rows[place - 1].minute };
}

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { shipped, rule, without, practice } = trace;
  const count = shipped.requests.length;
  const again = secondWrite(trace);
  push('start', `A prompt in six blocks. Three of them, ${grouped(trace.stableTokens)} tokens, are the same in every request. The provider can keep the front of a prompt, up to a mark, and bills it at ${trace.read} percent when the same front comes again within ${trace.lifetime} minutes.`);
  push('shipped', `As shipped, the time of day comes first, and the mark stands after the examples. ${count} requests: ${shipped.hits === 0 ? 'every front is written' : `${shipped.writes} fronts are written`}, at ${trace.write} percent of the plain price${shipped.hits === 0 ? ', and not one is read' : `, and ${shipped.hits} are read`}.`);
  push('why', shipped.hits === 0 ? `A front is read only when it is the same from its first token on. Here every front begins with another time of day, so ${count} requests have ${count} different fronts.` : 'A front is read only when it is the same from its first token on.');
  push('rule', `With the rule, what never changes comes first, and the mark stands after it. The time of day, the customer, and the question come after the mark. Now ${rule.hits} of ${count} fronts are read, at ${grouped(trace.stableTokens * trace.read / 100)} tokens in place of ${grouped(trace.stableTokens)}.`);
  push('gap', again ? `The request of minute ${again.minute} comes ${again.gap} minutes after the one before it. A front lives ${trace.lifetime} minutes after its last use, so it is gone, and it is written again.` : `Every request comes within ${trace.lifetime} minutes of the one before it, so the front is written once.`);
  push('totals', `Without a cache the ${count} requests are billed like ${tokens(without)} plain tokens. As shipped: ${tokens(shipped.billed)}, ${versus(shipped.billed, without)}. With the rule: ${tokens(rule.billed)}, ${versus(rule.billed, without)}.`);
  push('practice', `Practice variation: this provider does not cache a front under ${grouped(practice.minimum)} tokens. A front of ${grouped(practice.short.tokens)} tokens is billed plain: ${tokens(practice.short.billed)}. With ${grouped(practice.longer.tokens - practice.short.tokens)} tokens of examples added, it is cached: ${tokens(practice.longer.billed)}.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

// How long a part takes to come into its place.
export const COME = 0.4;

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
  const count = trace.shipped.requests.length;
  // In motion the k-th of the requests that come one after another in 2.6 seconds from 0.5 comes in COME seconds.
  const each = (kind) => Array.from({ length: count }, (_, k) => state(kind, 0.5 + 2.6 * k / count, COME));
  // Rings close on the blocks that never change, over each picture; on the first front that is read with the rule, once
  // its request is laid; on the front that is written again after the gap; and on the bars of the two bills.
  const [rings, ring] = ringsFor(beat.kind, local), hit = trace.rule.requests.findIndex((row) => row.kind === 'hit'), again = secondWrite(trace);
  const most = Math.max(trace.without, trace.shipped.billed, trace.rule.billed), bar = (place, billed) => ({ box: [X_BAR - 2, BAR_TOP + place * BAR_ROW - 6, billed / most * BAR_WIDE + 4, 12] });
  if (count) {
    ring({ box: stableBox(X_SHIPPED, trace.shipped.requests[0].blocks) }, INK, 'start', 1.4);
    ring({ box: stableBox(X_RULE, trace.rule.requests[0].blocks) }, INK, 'start', 2.3);
    if (hit >= 0) ring({ box: frontBox(X_RULE, trace.rule.requests[hit], hit) }, GREEN, 'rule', 0.5 + 2.6 * hit / count + COME);
    if (again) ring({ box: frontBox(X_RULE, trace.rule.requests[again.place], again.place) }, INK, 'gap', 0.5);
    ring(bar(1, trace.shipped.billed), RED, 'totals', 2.0);
    ring(bar(2, trace.rule.billed), GREEN, 'totals', 2.8);
  }
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace,
    // The names of the blocks over both pictures.
    names: state('start', 0.4, 0.6),
    // How many requests stand in the picture of what shipped, and then a box around their times of day.
    shippedRows: Math.ceil(state('shipped', 0.5, 2.6) * count),
    timeBox: state('why', 0.5, 0.6),
    // How many requests stand in the picture of the rule, and then the note about the gap.
    ruleRows: Math.ceil(state('rule', 0.5, 2.6) * count),
    gapNote: state('gap', 0.5, 0.6),
    // How far the bars of the three bills have grown.
    bars: state('totals', 0.4, 1.2),
    shippedLine: state('totals', 2.0, 0.5),
    ruleLine: state('totals', 2.8, 0.5),
    practiceLine: state('practice', 0.6, 0.5),
    // In motion each request is laid from its left as it comes, and the frame around the times of day grows down from
    // the first of them to the last.
    motion: { shipped: each('shipped'), rule: each('rule'), frame: state('why', 0.5, 1.6), rings },
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', TRACK = '#33405c';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
// Two pictures side by side, a row for each request and a box for each block of its prompt. The boxes are not to scale.
export const X_NOTE = 28, X_SHIPPED = 28, X_RULE = 462, ROW_TOP = 108, ROW_GAP = 22, BLOCK_HIGH = 12, X_MINUTE = 18, X_BLOCKS = 26, BLOCK_GAP = 2, X_BILL = 346, HEAD = 72, NAMES = 92, MARK_Y = 284;
export const WIDE = { time: 36, rules: 52, tools: 42, examples: 58, customer: 58, question: 58 };
export const X_BAR = 130, BAR_TOP = 306, BAR_ROW = 16, BAR_WIDE = 240, LOWER_TOP = 304;
export const rowY = (place) => ROW_TOP + place * ROW_GAP;
// How long a row of blocks is, from the left of its first block to the right of its last.
export const lengthOf = (blocks) => blocks.reduce((total, [text]) => total + WIDE[roleOf(text)] + BLOCK_GAP, 0) - BLOCK_GAP;
// The box around the names of the blocks that never change, over a picture, and the box around the front of a request.
export function stableBox(left, blocks) {
  let x = left + X_BLOCKS, from = null, to = null;
  for (const [text] of blocks) {
    const role = roleOf(text);
    if (!['time', 'customer', 'question'].includes(role)) { if (from === null) from = x; to = x + WIDE[role]; }
    x += WIDE[role] + BLOCK_GAP;
  }
  return [from - 3, NAMES - 11, to - from + 6, 15];
}
export const frontBox = (left, request, place) => [left + X_BLOCKS - 2, rowY(place) - BLOCK_HIGH / 2 - 2, lengthOf(request.blocks.slice(0, request.front)) + 4, BLOCK_HIGH + 4];
// What a block is, from its text: the time of day, the customer, the question, or one of the stable parts by its name.
export const roleOf = (text) => (text.startsWith('the time is ') ? 'time' : (text.startsWith('the customer is ') ? 'customer' : (text.startsWith('question ') ? 'question' : text)));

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
  // In motion a text rises into its place as it fades in, and what the picture at rest draws whole comes in as its part does.
  const m = scene.motion, up = (alpha) => (m ? away(alpha) : 0);
  const say = (alpha, text, x, y, color, size = 10.5, align = 'left') => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    label_(ctx, text, x, y + up(alpha), color, size, align);
    ctx.globalAlpha = 1;
  };
  const show = (q, text, x, y, color, size, align) => say(m ? q : 1, text, x, y, color, size, align);
  const { trace } = scene;
  const { shipped, rule, without, practice } = trace;
  label_(ctx, 'a cache for the front of a prompt: what never changes comes first, and the mark after it', X_NOTE, 30, INK, 13);
  label_(ctx, 'a row for each request, a box for each block of its prompt (not to scale); the mark ends the front', X_NOTE, 50, DIM);

  // One picture: a head, the names of the blocks over the first row, and a row for each request: its minute, its
  // blocks, the mark after its front, and how its front was billed. A front that is written is filled, and a front
  // that is read from the cache is drawn as an outline.
  const picture = (left, head, color, way, rows, come) => {
    if (scene.names <= 0) return;
    ctx.globalAlpha = scene.names;
    label_(ctx, head, left, HEAD + up(scene.names), color);
    label_(ctx, 'min', left + X_MINUTE, NAMES + up(scene.names), DIM, 10.5, 'right');
    let at = left + X_BLOCKS;
    for (const [text] of way.requests[0].blocks) {
      label_(ctx, roleOf(text), at, NAMES + up(scene.names), DIM);
      at += WIDE[roleOf(text)] + BLOCK_GAP;
    }
    ctx.globalAlpha = 1;
    let markX = null;
    way.requests.forEach((request, place) => {
      if (place >= rows) return;
      // In motion a request is laid from its left as far as `laid`, its blocks one after another, as its mark grows from
      // its middle and its words rise in; the time of day rises in as its block is laid.
      const y = rowY(place), q = got(come, place), laid = left + X_BLOCKS + lengthOf(request.blocks) * (m ? ease(q) : 1);
      show(q, String(request.minute), left + X_MINUTE, y + 4, DIM, 10.5, 'right');
      let x = left + X_BLOCKS;
      request.blocks.forEach(([text], index) => {
        const role = roleOf(text);
        const inFront = index < request.front;
        const wide = Math.min(WIDE[role], laid - x);
        if (wide > 0 && inFront && request.kind === 'hit') {
          ctx.strokeStyle = color;
          ctx.lineWidth = 1;
          ctx.strokeRect(x + 0.5, y - BLOCK_HIGH / 2 + 0.5, Math.max(0, wide - 1), BLOCK_HIGH - 1);
        } else if (wide > 0) {
          ctx.fillStyle = inFront ? color : TRACK;
          ctx.fillRect(x, y - BLOCK_HIGH / 2, wide, BLOCK_HIGH);
        }
        if (role === 'time') show(clamp01((laid - x) / WIDE[role]), text.slice('the time is '.length), x + WIDE[role] / 2, y + 4, INK, 10.5, 'center');
        x += WIDE[role] + BLOCK_GAP;
        if (index === request.front - 1) markX = x - BLOCK_GAP / 2;
      });
      const half = (BLOCK_HIGH / 2 + 3) * (m ? ease(q) : 1);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(markX, y - half);
      ctx.lineTo(markX, y + half);
      ctx.stroke();
      show(q, `${request.kind} ${tokens(request.billed)}`, left + X_BILL, y + 4, color);
    });
    if (rows > 0) show(got(come, 0), 'mark', markX, MARK_Y, INK, 10.5, 'center');
  };
  picture(X_SHIPPED, 'as shipped: the time of day comes first', RED, shipped, scene.shippedRows, m?.shipped);
  picture(X_RULE, 'with the rule: what never changes comes first', GREEN, rule, scene.ruleRows, m?.rule);

  // Why no front is read as shipped: a box around the times of day, which are all different.
  if (scene.timeBox > 0 && scene.shippedRows > 0) {
    ctx.globalAlpha = scene.timeBox;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    const full = (scene.shippedRows - 1) * ROW_GAP + BLOCK_HIGH + 8;
    ctx.strokeRect(X_SHIPPED + X_BLOCKS - 3, rowY(0) - BLOCK_HIGH / 2 - 4, WIDE.time + 6, m ? BLOCK_HIGH + 8 + (full - BLOCK_HIGH - 8) * ease(m.frame) : full);
    ctx.globalAlpha = 1;
  }

  // The gap that is longer than the life of the cache.
  const again = secondWrite(trace);
  if (scene.gapNote > 0 && again) say(scene.gapNote, `minute ${again.minute}: ${again.gap} minutes after the last use, the front is gone`, X_RULE, LOWER_TOP, INK);

  // The three bills as bars: without a cache, as shipped, and with the rule.
  if (scene.bars > 0) {
    const most = Math.max(without, shipped.billed, rule.billed), grown = m ? ease(scene.bars) : scene.bars;
    [['no cache', without, DIM], ['as shipped', shipped.billed, RED], ['the rule', rule.billed, GREEN]].forEach(([name, billed, color], place) => {
      const y = BAR_TOP + place * BAR_ROW;
      show(scene.bars, name, X_NOTE, y + 4, color);
      const wide = billed / most * BAR_WIDE * grown;
      ctx.fillStyle = color;
      ctx.fillRect(X_BAR, y - 4, wide, 8);
      say(scene.bars, tokens(billed), X_BAR + wide + 6, y + 4, color);
    });
  }

  // The practice variation: a front under the minimum, and the same front made longer.
  if (scene.practiceLine > 0) {
    say(scene.practiceLine, `a front of ${grouped(practice.short.tokens)} tokens is not cached: ${practice.short.hits} hits, ${tokens(practice.short.billed)}`, X_RULE, LOWER_TOP + 22, AMBER);
    say(scene.practiceLine, `a front of ${grouped(practice.longer.tokens)} tokens is: ${practice.longer.hits} hits, ${tokens(practice.longer.billed)}`, X_RULE, LOWER_TOP + 38, AMBER);
  }

  say(scene.shippedLine, `as shipped: ${shipped.hits} hits and ${shipped.writes} writes, billed like ${tokens(shipped.billed)}: ${versus(shipped.billed, without)} than without a cache`, X_NOTE, 386, RED);
  say(scene.ruleLine, `with the rule: ${rule.hits} hits and ${rule.writes} writes, billed like ${tokens(rule.billed)}: ${versus(rule.billed, without)} than without a cache`, X_NOTE, 404, GREEN);
  say(scene.practiceLine, `practice: a front under ${grouped(practice.minimum)} tokens is not cached; made longer, the prompt costs less: ${tokens(practice.longer.billed)} against ${tokens(practice.short.billed)}`, X_NOTE, 422, AMBER);
  if (m) drawRings(ctx, m.rings, (one) => one.box);

  // The key.
  ctx.fillStyle = INK;
  ctx.fillRect(28, 443, 18, 8);
  label_(ctx, 'a front that is written', 54, 451);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1;
  ctx.strokeRect(222.5, 443.5, 17, 7);
  label_(ctx, 'a front that is read', 248, 451);
  ctx.fillStyle = TRACK;
  ctx.fillRect(398, 443, 18, 8);
  label_(ctx, 'after the mark: plain price', 424, 451);
  ctx.fillStyle = AMBER;
  ctx.fillRect(618, 443, 18, 8);
  label_(ctx, 'practice: the minimum', 644, 451);
}
