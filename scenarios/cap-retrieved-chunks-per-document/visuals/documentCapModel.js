// The lesson's animation, without a DOM: the same by_score, top_shipped,
// top_capped, count, and answering as solution.py (and the practice answer's
// top_capped, which fills free places), run on the same twelve chunks
// (python/fixtures/chunks.json), recorded as a trace, laid out on a
// reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which the
// Python suite derives from the real functions, so the picture cannot drift.

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// by_score: the chunks from the best score down; of two equal scores, by id.
export function byScore(scored) {
  return [...scored].sort((one, other) => (other.score - one.score) || (one.id < other.id ? -1 : (one.id > other.id ? 1 : 0)));
}

// top_shipped: the k best scores, whatever they come from.
export const topShipped = (scored, k) => byScore(scored).slice(0, k);

// top_capped: the k best scores among which no document has more than `cap`.
export function topCapped(scored, k, cap) {
  const chosen = [];
  const taken = {};
  for (const chunk of byScore(scored)) {
    if (chosen.length === k) break;
    const { document } = chunk;
    if ((taken[document] || 0) >= cap) continue;
    taken[document] = (taken[document] || 0) + 1;
    chosen.push(chunk);
  }
  return chosen;
}

// top_capped from the practice answer: places that the cap leaves free are filled with the best chunks that were passed over.
export function topCappedFilled(scored, k, cap) {
  const chosen = [];
  const passed = [];
  const taken = {};
  for (const chunk of byScore(scored)) {
    const { document } = chunk;
    if (chosen.length < k && (taken[document] || 0) < cap) {
      taken[document] = (taken[document] || 0) + 1;
      chosen.push(chunk);
    } else passed.push(chunk);
  }
  const free = k - chosen.length;
  return byScore([...chosen, ...passed.slice(0, Math.max(free, 0))]);
}

export const count = (chunks, document) => chunks.filter((chunk) => chunk.document === document).length;
export const answering = (chunks, answers) => chunks.filter((chunk) => answers.includes(chunk.id)).length;
const idsOf = (chunks) => chunks.map((chunk) => chunk.id);

export function buildTrace(data) {
  const { k, cap, answers, scored } = data;
  const old = topShipped(scored, k);
  const now = topCapped(scored, k, cap);
  const ordered = byScore(scored);
  const last = idsOf(ordered).indexOf(now[now.length - 1].id);
  const strict = topCapped(scored, k, 1);
  const filled = topCappedFilled(scored, k, 1);
  return {
    k,
    cap,
    chunks: ordered.map((chunk, place) => ({ id: chunk.id, document: chunk.document, score: chunk.score, answers: answers.includes(chunk.id),
      shipped: old.includes(chunk), rule: now.includes(chunk), passed: !now.includes(chunk) && place < last })),
    shipped: { ids: idsOf(old), handbook: count(old, 'handbook'), answering: answering(old, answers) },
    rule: { ids: idsOf(now), handbook: count(now, 'handbook'), answering: answering(now, answers) },
    answers: answers.length,
    practice: { strict: strict.length, filled: idsOf(filled).filter((name) => !idsOf(strict).includes(name)), ids: idsOf(filled) },
  };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The chunks in order of score,
// the two that answer, what shipped, the walk of the rule, its result, what
// it costs, and the practice variation.
const DURATION = { intro: 4.2, answers: 4.0, shipped: 4.4, walk: 5.0, result: 4.4, cost: 4.2, practice: 4.4 };

const and = (words) => (words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')}, and ${words[words.length - 1]}`);

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { chunks, k, cap, shipped, rule, practice } = trace;
  const two = (value) => value.toFixed(2);
  const handbook = chunks.filter((chunk) => chunk.document === 'handbook').length;
  const places = chunks.map((chunk, place) => (chunk.answers ? place + 1 : 0)).filter((place) => place > 0);
  const passed = chunks.filter((chunk) => chunk.passed).map((chunk) => chunk.id);
  const out = chunks.filter((chunk) => chunk.shipped && !chunk.rule);
  const brought = chunks.filter((chunk) => chunk.rule && !chunk.shipped);
  const documents = new Set(chunks.filter((chunk) => chunk.rule).map((chunk) => chunk.document)).size;
  push('intro', `${chunks.length} chunks in order of score. ${handbook} of them are from one long handbook, which uses the words of nearly every question.`);
  push('answers', `${trace.answers} chunks answer the question. They stand at places ${places.join(' and ')}, in two other documents.`);
  push('shipped', `As shipped the ${k} best scores go into the context: ${shipped.handbook} of them from the handbook, and ${shipped.answering} of the ${trace.answers} chunks that answer.`);
  push('walk', `The rule walks down the list and passes over a chunk when its document already has ${cap} in the context: ${and(passed)}.`);
  push('result', `The ${k} places now go to ${documents} documents: ${rule.handbook} chunks from the handbook, and ${rule.answering} of the ${trace.answers} that answer.`);
  push('cost', `The price: ${out.map((chunk) => `${chunk.id} at ${two(chunk.score)}`).join(' and ')} stay outside, for chunks at ${brought.map((chunk) => two(chunk.score)).join(' and ')}.`);
  push('practice', `Practice variation: with a cap of 1 the documents fill ${practice.strict} of the ${k} places. The change fills the last one with ${practice.filled.join(' and ')}, the best chunk that was passed over.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ramp = (t, from, duration) => clamp01((t - from) / duration);

// The drawable state at `elapsed` seconds: how many rows are listed, taken as shipped, and walked by the rule, and the caption.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf(kind) ? 1 : (beatIndex === indexOf(kind) ? ramp(local, from, duration) : 0));
  const reached = trace.chunks.filter((chunk) => chunk.rule || chunk.passed).length;
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, chunks: trace.chunks, k: trace.k, cap: trace.cap, answers: trace.answers,
    shipped: trace.shipped, rule: trace.rule, practice: trace.practice, reached,
    listed: state('intro', 0.4, 1.8) * trace.chunks.length,
    tagged: state('answers', 0.5, 0.6),
    taken: state('shipped', 0.5, 1.6) * trace.k,
    walked: state('walk', 0.5, 3.2) * reached,
    shippedLine: state('shipped', 2.8, 0.5),
    ruleLine: state('result', 0.6, 0.5),
    costLine: state('cost', 0.6, 0.5),
    practiceLine: state('practice', 0.6, 0.5),
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c', CELL = '#3a2d2f', FRESH = '#1f4a36';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
export const TINT = { handbook: '#8696b8', 'refund-policy': '#b78cff', 'billing-faq': '#5fd4d0', 'release-notes': '#d98ec2' };
export const LEFT = 28, ROW_TOP = 92, ROW = 20, BAR_X = 196, PER_SCORE = 200, CELL_WIDTH = 118;
export const COLUMN = { tag: 416, shipped: 484, rule: 680 };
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
  const two = (value) => value.toFixed(2);
  const say = (alpha, text, x, y, color, size = 10.5, align = 'left') => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    label(ctx, text, x, y, color, size, align);
    ctx.globalAlpha = 1;
  };
  const cell = (alpha, x, place, text, fill) => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = fill;
    ctx.fillRect(x, rowY(place) + 2, CELL_WIDTH, ROW - 4);
    label(ctx, text, x + 8, rowY(place) + 14, INK);
    ctx.globalAlpha = 1;
  };
  label(ctx, 'twelve chunks in order of score, and which five go into the context', LEFT, 30, INK, 13);
  label(ctx, 'chunk', LEFT + 28, 80, DIM);
  label(ctx, 'score', BAR_X, 80, DIM);
  label(ctx, `as shipped: the ${scene.k} best`, COLUMN.shipped, 62, RED, 12);
  label(ctx, `with the rule:`, COLUMN.rule, 62, GREEN, 12);
  label(ctx, `at most ${scene.cap} from a document`, COLUMN.rule, 78, GREEN);

  scene.chunks.forEach((chunk, place) => {
    const shown = clamp01(scene.listed - place);
    if (shown > 0) {
      ctx.globalAlpha = shown;
      label(ctx, String(place + 1), LEFT + 16, rowY(place) + 14, DIM, 10.5, 'right');
      label(ctx, chunk.id, LEFT + 28, rowY(place) + 14, INK);
      ctx.fillStyle = TINT[chunk.document];
      ctx.fillRect(BAR_X, rowY(place) + 5, chunk.score * PER_SCORE, ROW - 10);
      label(ctx, two(chunk.score), BAR_X + chunk.score * PER_SCORE + 8, rowY(place) + 14, DIM);
      ctx.globalAlpha = 1;
    }
    if (chunk.answers) say(scene.tagged, 'answers', COLUMN.tag, rowY(place) + 14, GREEN);
    if (chunk.shipped) cell(clamp01(scene.taken - place), COLUMN.shipped, place, 'in the context', CELL);
    const walked = clamp01(scene.walked - place);
    if (chunk.rule) cell(walked, COLUMN.rule, place, 'in the context', FRESH);
    else if (chunk.passed) say(walked, 'passed over', COLUMN.rule + 8, rowY(place) + 14, RED);
  });

  const { shipped, rule, practice } = scene;
  const out = scene.chunks.filter((chunk) => chunk.shipped && !chunk.rule);
  const brought = scene.chunks.filter((chunk) => chunk.rule && !chunk.shipped);
  say(scene.shippedLine, `as shipped: ${shipped.handbook} of ${scene.k} chunks are from the handbook, and ${shipped.answering} of the ${scene.answers} answering chunks is in the context`, LEFT, 356, RED);
  say(scene.ruleLine, `with the rule: ${rule.handbook} of ${scene.k} chunks are from the handbook, and ${rule.answering} of the ${scene.answers} answering chunks are in the context`, LEFT, 374, GREEN);
  say(scene.costLine, `the price: chunks at ${out.map((chunk) => two(chunk.score)).join(' and ')} stay outside, for chunks at ${brought.map((chunk) => two(chunk.score)).join(' and ')}`, LEFT, 392, INK);
  say(scene.practiceLine, `practice: with a cap of 1, ${practice.strict} of ${scene.k} places are filled; the change gives the last one to ${practice.filled.join(' and ')}`, LEFT, 410, AMBER);

  // The key: the color of each document.
  let x = LEFT;
  for (const [document, tint] of Object.entries(TINT)) {
    ctx.fillStyle = tint;
    ctx.fillRect(x, 453, 18, 12);
    label(ctx, document, x + 26, 464);
    x += 46 + document.length * 7;
  }
  ctx.globalAlpha = 1;
}
