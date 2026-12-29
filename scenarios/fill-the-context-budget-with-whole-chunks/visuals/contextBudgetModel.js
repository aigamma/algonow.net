// The lesson's animation, without a DOM: the same size, left_of, pack, and
// build as solution.py (and the pack of the practice answer), run on the same
// parts (python/fixtures/parts.json), recorded as a trace, laid out on a
// reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which the
// Python suite derives from the real functions, so the picture cannot drift.
import { clamp01, ramp, ease, got, away, ringsFor, drawRings } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// size: the tokens of a text, here its words.
export const size = (text) => text.split(/\s+/).filter((word) => word !== '').length;

// left_of: what a cut after `limit` tokens leaves of each part, for parts of these sizes in order.
export function leftOf(sizes, limit) {
  let used = 0;
  return sizes.map((one) => {
    const stay = Math.max(0, Math.min(one, limit - used));
    used += one;
    return stay;
  });
}

// pack: the chunks that fit whole into the room, in the order of their rank; it stops at the first chunk that does not fit.
export function pack(chunks, room) {
  const kept = [];
  let left = room;
  for (const chunk of chunks) {
    if (size(chunk) > left) break;
    kept.push(chunk);
    left -= size(chunk);
  }
  return kept;
}

// packSkipping: the practice variation, a chunk that does not fit is skipped and the next ones are still tried.
export function packSkipping(chunks, room) {
  const kept = [];
  let left = room;
  for (const chunk of chunks) {
    if (size(chunk) > left) continue;
    kept.push(chunk);
    left -= size(chunk);
  }
  return kept;
}

export function buildTrace(data) {
  const { limit, instructions, chunks, question } = data;
  const texts = [instructions, ...chunks, question];
  const names = ['instructions', ...chunks.map((chunk, index) => `chunk ${index + 1}`), 'question'];
  const sizes = texts.map(size);
  const room = limit - size(instructions) - size(question);
  const kept = pack(chunks, room);
  const skipping = packSkipping(chunks, room);
  const fixed = size(instructions) + size(question);
  const total = (some) => some.reduce((sum, chunk) => sum + size(chunk), 0);
  return { limit, room, parts: names.map((name, index) => ({ name, tokens: sizes[index] })), shipped: leftOf(sizes, limit),
    kept: kept.map((chunk) => chunks.indexOf(chunk) + 1), used: fixed + total(kept),
    practice: { kept: skipping.map((chunk) => chunks.indexOf(chunk) + 1), used: fixed + total(skipping) } };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. All the parts, the cut as
// shipped, the room that is set aside, the packing, the result, the totals,
// and the practice variation.
const DURATION = { intro: 4.2, shipped: 4.6, reserve: 4.2, pack: 4.6, result: 4.2, totals: 4.2, practice: 4.4 };

const list = (items) => (items.length <= 1 ? items.join('') : (items.length === 2 ? items.join(' and ') : `${items.slice(0, -1).join(', ')}, and ${items[items.length - 1]}`));

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const chunks = trace.parts.slice(1, -1);
  const all = trace.parts.reduce((sum, part) => sum + part.tokens, 0);
  const first = trace.parts[0];
  const last = trace.parts[trace.parts.length - 1];
  const cut = trace.parts.findIndex((part, index) => trace.shipped[index] > 0 && trace.shipped[index] < part.tokens);
  const gone = trace.parts.filter((part, index) => trace.shipped[index] === 0).map((part) => (part.name === 'question' ? 'the question' : part.name));
  const stopAt = trace.kept.length;
  const usedByChunks = trace.kept.reduce((sum, number) => sum + chunks[number - 1].tokens, 0);
  const extra = trace.practice.kept.filter((number) => !trace.kept.includes(number));
  push('intro', `The instructions, ${chunks.length} chunks in the order of their rank, and the question at the end: ${all} tokens in all, for a room of ${trace.limit}.`);
  push('shipped', `As shipped, all of it is joined and cut after ${trace.limit} tokens. The cut goes through ${trace.parts[cut].name}, and ${list(gone)} are gone.`);
  push('reserve', `The rule first sets aside the room of the instructions and of the question: ${first.tokens} and ${last.tokens} tokens. That leaves ${trace.room} for the chunks.`);
  push('pack', `${list(trace.kept.map((number, index) => `${index === 0 ? 'Chunk' : 'chunk'} ${number}`))} fit whole. Chunk ${stopAt + 1} needs ${chunks[stopAt].tokens} tokens and ${trace.room - usedByChunks} are left, so the packing stops there.`);
  push('result', `The prompt has ${trace.used} tokens. The question is whole, and no chunk is cut in the middle: ${chunks.length - trace.kept.length} chunks are left out whole.`);
  push('totals', `The same parts and the same room: as shipped ${trace.shipped[cut]} of the ${trace.parts[cut].tokens} tokens of ${trace.parts[cut].name} and no question; by the rule ${trace.kept.length} whole chunks and the question.`);
  push('practice', `Practice variation: skip a chunk that does not fit, and try the next. Chunk ${extra[0]} has ${chunks[extra[0] - 1].tokens} tokens and fits: ${trace.practice.used} of ${trace.limit} tokens.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

// In motion a chunk that is packed grows into its place in COME seconds, from the moment the picture at rest takes it in.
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
  // The rings, each around a part in a row: red on the part that the cut as shipped goes through and on the question
  // when it is cut away, in turn once the cut is made; white on the room that is left for the chunks; green on each
  // part of the prompt by the rule, in turn, as the result says that every part is whole; red on the question as
  // shipped and green on the question by the rule as their lines come; and amber on each chunk that the practice adds.
  const [rings, ring] = ringsFor(beat.kind, local);
  const box = (row, from, tokens) => ({ box: [xOf(from) - 2, ROWS[row] - 2, tokens * PX - GAP + 4, BAR + 4] });
  const { parts, shipped } = trace, last = parts.length - 1, question = parts[last];
  const starts = parts.map((part, index) => parts.slice(0, index).reduce((sum, one) => sum + one.tokens, 0));
  const lost = shipped[last] < question.tokens, cut = parts.findIndex((part, index) => shipped[index] > 0 && shipped[index] < part.tokens);
  [...new Set([cut, lost ? last : -1])].filter((index) => index >= 0).forEach((index, k) => ring(box(1, starts[index], parts[index].tokens), RED, 'shipped', 2.3 + 0.5 * k));
  ring(box(2, parts[0].tokens, trace.room), INK, 'reserve', 1.6);
  const rule = layoutOf(trace, trace.kept), whole = rule.filter((one) => one.inPrompt);
  whole.forEach((one, k) => ring(box(2, one.from, one.tokens), GREEN, 'result', 1 + 2 * k / whole.length));
  if (lost) ring(box(1, starts[last], question.tokens), RED, 'totals', 0.5);
  ring(box(2, trace.limit - question.tokens, question.tokens), GREEN, 'totals', 1.4);
  for (const one of layoutOf(trace, trace.practice.kept)) if (one.inPrompt && !rule.find((other) => other.name === one.name).inPrompt) ring(box(3, one.from, one.tokens), AMBER, 'practice', 1.3);
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace,
    parts: state('intro', 0.4, 2.4) * trace.parts.length,
    shippedRow: state('shipped', 0.4, 0.6),
    cut: state('shipped', 1.4, 0.8),
    reserve: state('reserve', 0.5, 0.6),
    packed: state('pack', 0.5, 1.6) * trace.kept.length,
    leftOut: state('pack', 2.6, 0.6),
    result: state('result', 0.5, 0.5),
    shippedLine: state('totals', 0.5, 0.5),
    ruleLine: state('totals', 1.4, 0.5),
    practiceRow: state('practice', 0.4, 0.8),
    practiceLine: state('practice', 1.6, 0.5),
    // In motion: how far each chunk that is packed has grown, the k-th of n from 0.5 + 1.6 k / n seconds into its step.
    motion: { rings, packed: trace.kept.map((number, k) => state('pack', 0.5 + 1.6 * k / trace.kept.length, COME)) },
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const SLATE = '#8696b8', PINK = '#d98ec2', TEAL = '#5fd4d0';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
export const X_NAME = 28, X0 = 124, PX = 8, ROWS = [96, 158, 220, 282], BAR = 20, GAP = 2;
export const xOf = (token) => X0 + token * PX;
export const colorOf = (name) => (name === 'instructions' ? PINK : (name === 'question' ? TEAL : SLATE));

function label(ctx, text, x, y, color = DIM, size_ = 10.5, align = 'left') {
  ctx.font = `${size_}px ${MONO}`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

// One part, or a piece of one: a filled bar when it is in the prompt, and an outline when it is not. In motion a bar
// grows from its start (`grow` of its width).
function bar(ctx, from, tokens, y, inPrompt, color, grow = 1) {
  if (tokens <= 0) return;
  if (inPrompt) {
    const wide = (tokens * PX - GAP) * grow;
    if (wide <= 0) return;
    ctx.fillStyle = color;
    ctx.fillRect(xOf(from), y, wide, BAR);
  } else {
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    ctx.strokeRect(xOf(from) + 0.5, y + 0.5, tokens * PX - GAP - 1, BAR - 1);
  }
}

// The layout of a prompt that is packed by the rule: the instructions at the start, the kept chunks after them, the
// question at the end of the room, and the chunks that are left out past the limit.
export function layoutOf(trace, kept) {
  const chunks = trace.parts.slice(1, -1);
  const first = trace.parts[0];
  const last = trace.parts[trace.parts.length - 1];
  const placed = [{ name: first.name, from: 0, tokens: first.tokens, inPrompt: true }];
  let at = first.tokens;
  for (const number of kept) { placed.push({ name: `chunk ${number}`, from: at, tokens: chunks[number - 1].tokens, inPrompt: true }); at += chunks[number - 1].tokens; }
  placed.push({ name: last.name, from: trace.limit - last.tokens, tokens: last.tokens, inPrompt: true });
  let out = trace.limit + 2;
  chunks.forEach((chunk, index) => {
    if (kept.includes(index + 1)) return;
    placed.push({ name: chunk.name, from: out, tokens: chunk.tokens, inPrompt: false });
    out += chunk.tokens;
  });
  return placed;
}

export function drawScene(ctx, scene) {
  ctx.globalAlpha = 1;
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = 'alphabetic';
  ctx.lineWidth = 1;
  // In motion a part rises into its place as it fades in, and a bar or a line grows as it comes; without motion each
  // stands whole in its place.
  const m = scene.motion;
  const up = (alpha) => (m ? away(alpha) : 0);
  const grown = (progress) => (m ? ease(progress) : 1);
  const say = (alpha, text, x, y, color, size_ = 10.5, align = 'left') => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    label(ctx, text, x, y + up(alpha), color, size_, align);
    ctx.globalAlpha = 1;
  };
  const { trace } = scene;
  const { limit } = trace;
  const all = trace.parts.reduce((sum, part) => sum + part.tokens, 0);
  label(ctx, `one prompt with room for ${limit} tokens: what is cut, and what is left out whole`, X_NAME, 30, INK, 13);
  label(ctx, 'a bar is a part, as wide as its tokens; an outline is a part, or a piece of one, that is not in the prompt', X_NAME, 50, DIM);

  // All the parts, in the order of the prompt, each with its name and its tokens.
  label(ctx, 'all the parts', X_NAME, ROWS[0] + 14, INK);
  let at = 0;
  trace.parts.forEach((part, index) => {
    const appear = clamp01(scene.parts - index);
    if (appear > 0) {
      ctx.globalAlpha = appear;
      bar(ctx, at, part.tokens, ROWS[0], true, colorOf(part.name), grown(appear));
      label(ctx, part.name, xOf(at) + (part.tokens * PX - GAP) / 2, ROWS[0] - 6 + up(appear), DIM, 9, 'center');
      label(ctx, `${part.tokens}`, xOf(at) + (part.tokens * PX - GAP) / 2, ROWS[0] + 14 + up(appear), BG, 10, 'center');
      ctx.globalAlpha = 1;
    }
    at += part.tokens;
  });
  say(clamp01(scene.parts - trace.parts.length + 1), `${all} tokens`, xOf(all) + 8, ROWS[0] + 14, DIM);

  // As shipped: the same order, cut after the limit. In motion the row rises in, and as the cut is made each bar past
  // the line draws back to it.
  if (scene.shippedRow > 0) {
    const lift = up(scene.shippedRow);
    ctx.globalAlpha = scene.shippedRow;
    label(ctx, 'as shipped', X_NAME, ROWS[1] + 14 + lift, RED);
    at = 0;
    trace.parts.forEach((part, index) => {
      const stays = scene.cut > 0 ? trace.shipped[index] : part.tokens;
      bar(ctx, at, m ? stays + (part.tokens - stays) * (1 - ease(scene.cut)) : stays, ROWS[1] + lift, true, colorOf(part.name));
      if (scene.cut > 0) {
        ctx.globalAlpha = scene.shippedRow * scene.cut;
        bar(ctx, at + stays, part.tokens - stays, ROWS[1] + lift, false, part.name === 'question' ? RED : DIM);
        ctx.globalAlpha = scene.shippedRow;
      }
      at += part.tokens;
    });
    ctx.globalAlpha = 1;
  }

  // The rule: the instructions and the question first, then whole chunks while they fit.
  // In motion the row rises in as the question glides from its place after all the parts to the end of the room; each
  // chunk grows into its place as it is packed; and the chunk at which the packing stops glides from the end of the
  // packed chunks, where it does not fit, to its place past the line, as the others that are left out rise in.
  if (scene.reserve > 0) {
    const kept = trace.kept.filter((number, index) => index < Math.ceil(scene.packed - 1e-9));
    const lift = up(scene.reserve), rule = layoutOf(trace, trace.kept);
    ctx.globalAlpha = scene.reserve;
    label(ctx, 'whole chunks', X_NAME, ROWS[2] + 14 + lift, GREEN);
    for (const placed of rule) {
      if (!placed.inPrompt) continue;
      if (placed.name.startsWith('chunk') && !kept.includes(Number(placed.name.slice(6)))) continue;
      const question = placed.name === 'question', chunk = placed.name.startsWith('chunk');
      bar(ctx, question ? placed.from + (all - placed.tokens - placed.from) * (1 - grown(scene.reserve)) : placed.from, placed.tokens, ROWS[2] + lift, true, colorOf(placed.name),
        chunk ? grown(got(m?.packed, trace.kept.indexOf(Number(placed.name.slice(6))))) : 1);
    }
    ctx.globalAlpha = 1;
    if (scene.leftOut > 0) {
      ctx.globalAlpha = scene.leftOut;
      const after = rule.filter((one) => one.inPrompt && one.name !== 'question').reduce((end, one) => one.from + one.tokens, 0);
      rule.filter((one) => !one.inPrompt).forEach((one, k) => bar(ctx, k === 0 ? one.from + (after - one.from) * (1 - grown(scene.leftOut)) : one.from, one.tokens, ROWS[2] + (k === 0 ? 0 : up(scene.leftOut)), false, DIM));
      ctx.globalAlpha = 1;
    }
    say(scene.result, `${trace.used} of ${limit} tokens, and every part whole`, X_NAME + 96, ROWS[2] + BAR + 16, GREEN, 9.5);
  }

  // The practice variation: a chunk that does not fit is skipped, and the next ones are tried.
  // In motion the row rises in, and each chunk that it adds glides from its place past the line in the row above into
  // the room where it fits.
  if (scene.practiceRow > 0) {
    const lift = up(scene.practiceRow), rule = layoutOf(trace, trace.kept);
    ctx.globalAlpha = scene.practiceRow;
    label(ctx, 'skip, try next', X_NAME, ROWS[3] + 14 + lift, AMBER);
    for (const placed of layoutOf(trace, trace.practice.kept)) {
      const before = rule.find((one) => one.name === placed.name);
      const from = placed.inPrompt && !before.inPrompt ? placed.from + (before.from - placed.from) * (1 - grown(scene.practiceRow)) : placed.from;
      bar(ctx, from, placed.tokens, ROWS[3] + lift, placed.inPrompt, placed.inPrompt ? colorOf(placed.name) : DIM);
    }
    label(ctx, `${trace.practice.used} of ${limit} tokens`, X_NAME + 96, ROWS[3] + BAR + 16 + lift, AMBER, 9.5);
    ctx.globalAlpha = 1;
  }

  // The line of the limit, after the last token that has room. In motion it grows down as the cut is made, and down
  // through each row of a prompt as the row comes.
  const lineAlpha = Math.max(scene.cut, scene.reserve);
  if (lineAlpha > 0) {
    const end = (row) => ROWS[row] + BAR + 4;
    let bottom = ROWS[1] - 8 + (end(1) - ROWS[1] + 8) * grown(scene.cut);
    if (scene.reserve > 0) bottom += (end(2) - end(1)) * grown(scene.reserve);
    if (scene.practiceRow > 0) bottom += (end(3) - end(2)) * grown(scene.practiceRow);
    ctx.globalAlpha = lineAlpha;
    ctx.fillStyle = INK;
    ctx.fillRect(xOf(limit) - 1, ROWS[1] - 8, 1, bottom - ROWS[1] + 8);
    label(ctx, `room for ${limit}`, xOf(limit) + 4, ROWS[1] - 8 + up(lineAlpha), INK, 9);
    ctx.globalAlpha = 1;
  }

  const cut = trace.parts.findIndex((part, index) => trace.shipped[index] > 0 && trace.shipped[index] < part.tokens);
  say(scene.shippedLine, `as shipped: ${trace.shipped[cut]} of the ${trace.parts[cut].tokens} tokens of ${trace.parts[cut].name}, and the question is cut away`, X_NAME, 372, RED);
  say(scene.ruleLine, `whole chunks: chunks ${trace.kept.join(' and ')} and the whole question, in ${trace.used} tokens; the room of the question is set aside first`, X_NAME, 390, GREEN);
  say(scene.practiceLine, `practice: a chunk that does not fit is skipped, and chunk ${trace.practice.kept[trace.practice.kept.length - 1]} fits: ${trace.practice.used} of ${limit} tokens`, X_NAME, 408, AMBER);

  // The key.
  let x = X_NAME;
  ctx.fillStyle = PINK; ctx.fillRect(x, 438, 22, 14);
  label(ctx, 'the instructions', x + 30, 449);
  x += 170;
  ctx.fillStyle = SLATE; ctx.fillRect(x, 438, 22, 14);
  label(ctx, 'a retrieved chunk', x + 30, 449);
  x += 176;
  ctx.fillStyle = TEAL; ctx.fillRect(x, 438, 22, 14);
  label(ctx, 'the question', x + 30, 449);
  x += 144;
  ctx.strokeStyle = DIM; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, 438.5, 21, 13);
  label(ctx, 'not in the prompt', x + 30, 449);
  ctx.globalAlpha = 1;
  if (m) drawRings(ctx, m.rings, (one) => one.box);
}
