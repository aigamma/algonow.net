// The lesson's animation, without a DOM: the same merge_spans, passage, and
// count_words as solution.py (and the practice answer's
// merge_spans_bridging), run on the same two documents and five hits
// (python/fixtures/hits.json), recorded as a trace, laid out on a
// reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which the
// Python suite derives from the real functions, so the picture cannot drift.

import { ease, lerp, ramp } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

const f2 = (x) => x.toFixed(2);
const text = (a, b) => (a < b ? -1 : (a > b ? 1 : 0));
const inOrder = (a, b) => text(a[0], b[0]) || a[1] - b[1] || a[2] - b[2] || a[3] - b[3];        // how Python sorts the tuples

// merge_spans_bridging from practice_answer.py; with a max_gap of 0 it is merge_spans from solution.py.
export function mergeSpansBridging(hits, maxGap) {
  if (maxGap < 0) throw new Error('max_gap must not be negative');
  const merged = [];
  for (const [doc, start, end, score] of [...hits].sort(inOrder)) {
    if (start >= end) throw new Error(`a span from ${start} to ${end} holds no words`);
    const last = merged[merged.length - 1];
    if (last && last[0] === doc && start <= last[2] + maxGap) merged[merged.length - 1] = [doc, last[1], Math.max(last[2], end), Math.max(last[3], score)];
    else merged.push([doc, start, end, score]);
  }
  return merged.sort((a, b) => b[3] - a[3] || text(a[0], b[0]) || a[1] - b[1]);
}

// merge_spans from solution.py.
export const mergeSpans = (hits) => mergeSpansBridging(hits, 0);

// passage from solution.py: the words of one span, as text.
export const passage = (docs, [doc, start, end]) => docs[doc].trim().split(/\s+/).slice(start, end).join(' ');

// count_words from solution.py: how many words in all, and how many different ones.
export function countWords(spans) {
  let total = 0;
  const positions = new Set();
  for (const [doc, start, end] of spans) {
    total += end - start;
    for (let index = start; index < end; index += 1) positions.add(`${doc} ${index}`);
  }
  return { total, different: positions.size };
}

export function buildTrace(data) {
  const { docs, hits, budget } = data;
  const merged = mergeSpans(hits);
  const home = (hit) => merged.findIndex((span) => span[0] === hit[0] && span[1] <= hit[1] && hit[2] <= span[2]);
  let fits = 0;
  let used = 0;
  for (const [, start, end] of hits) {
    if (used + end - start <= budget) { used += end - start; fits += 1; }
  }
  const more = [...hits, data.practice.extra];
  const plain = mergeSpans(more);
  const bridged = mergeSpansBridging(more, data.practice.maxGap);
  const counted = countWords(hits);
  return {
    docs: Object.fromEntries(Object.entries(docs).map(([name, body]) => [name, body.trim().split(/\s+/).length])),
    hits: hits.map((hit) => ({ doc: hit[0], start: hit[1], end: hit[2], score: hit[3], text: passage(docs, hit), span: home(hit) })),
    merged: merged.map((span) => ({ doc: span[0], start: span[1], end: span[2], score: span[3], text: passage(docs, span) })),
    words: { sent: counted.total, different: counted.different, merged: countWords(merged).total },
    budget: { words: budget, fits },
    practice: { extra: data.practice.extra, maxGap: data.practice.maxGap, plain, bridged, plainWords: countWords(plain).total, bridgedWords: countWords(bridged).total },
  };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The documents, the hits, what
// shipped, the merge, its result, the budget, and the practice variation.
const DURATION = { intro: 3.4, hits: 4.0, shipped: 4.0, merge: 4.8, result: 3.4, budget: 3.4, practice: 3.6 };
const HIT_AT = 0.5, HIT_STEP = 0.6;             // hits: one window at a time, best first
const SPAN_AT = 0.6, SPAN_STEP = 0.9;           // merge: one merged span at a time
const GHOST_STEP = 0.3, GHOST_FALL = 0.3;       // merge: each absorbed window falls into the merged row in turn
const SEG_AT = 0.4, SEG_STEP = 0.3;             // shipped: each window is laid into the prompt in turn
const PASS_AT = 0.4, PASS_STEP = 0.35;          // result: each merged passage is laid into the prompt in turn

const listed = (values) => (values.length === 1 ? String(values[0]) : `${values.slice(0, -1).join(', ')} and ${values[values.length - 1]}`);

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { hits, merged, words, budget, practice } = trace;
  const names = Object.keys(trace.docs);
  const size = hits[0].end - hits[0].start;
  const family = hits.filter((hit) => hit.span === 0).sort((a, b) => a.start - b.start);
  const overlap = family[0].end - family[1].start;
  const dropped = hits.slice(budget.fits).map((hit) => hit.doc);
  const twice = [family[1].start, family[family.length - 1].start + overlap - 1];
  push('intro', `${names.length} documents, drawn as strips of words: the ${names[0]} has ${trace.docs[names[0]]} words and the ${names[1]} has ${trace.docs[names[1]]}. They were cut into windows of ${size} words that overlap by ${overlap}.`);
  push('hits', `A query retrieved ${hits.length} windows. ${family.length} of them are neighbours in the ${family[0].doc}: words ${listed(family.map((hit) => `${hit.start} to ${hit.end}`))}.`);
  push('shipped', `What shipped pasted all ${hits.length} windows into the prompt: ${words.sent} words. But words ${twice[0]} to ${twice[1]} of the ${family[0].doc} are in two windows each, so ${words.sent - words.different} of the ${words.sent} were sent for the second time.`);
  push('merge', `Sort the windows by document and start. One that starts at or before the end of the span being built extends it. The ${family.length} neighbours become words ${merged[0].start} to ${merged[0].end}, with their best score, ${f2(merged[0].score)}.`);
  push('result', `${merged.length} passages are cut from the documents, each once: ${words.merged} words, and none repeated.`);
  push('budget', `With room for ${budget.words} words, what shipped fits ${budget.fits} of its ${hits.length} windows and drops the one from the ${dropped[0]}. The merged passages fit, all ${words.merged} words of them.`);
  push('practice', `Practice variation: with one more hit, words ${practice.extra[1]} to ${practice.extra[2]}, three ${practice.extra[0]} spans lie only ${practice.maxGap} words apart. Bridging gaps of up to ${practice.maxGap} words makes them one passage from ${practice.bridged[0][1]} to ${practice.bridged[0][2]}.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

// The drawable state at `elapsed` seconds: which windows are on show, which
// words are sent twice, which merged spans are drawn, and the caption.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf(kind) ? 1 : (beatIndex === indexOf(kind) ? ramp(local, from, duration) : 0));
  const stepped = (kind, at, step, most) => (beatIndex > indexOf(kind) ? most : (beatIndex === indexOf(kind) && local >= at ? Math.min(most, Math.floor((local - at) / step) + 1) : 0));
  const shownHits = stepped('hits', HIT_AT, HIT_STEP, trace.hits.length);
  const shownSpans = stepped('merge', SPAN_AT, SPAN_STEP, trace.merged.length);
  const lanes = [];                                       // per document, the windows already placed in each lane
  const hits = trace.hits.map((hit, index) => {
    const mine = lanes.filter((placed) => placed.doc === hit.doc);
    let lane = 0;
    while (mine.some((placed) => placed.lane === lane && hit.start < placed.end && placed.start < hit.end)) lane += 1;
    lanes.push({ doc: hit.doc, lane, start: hit.start, end: hit.end });
    return { ...hit, lane, shown: index < shownHits, pasted: state('shipped', 0.4, 0.5), settled: hit.span < shownSpans ? 1 : 0,
      grow: state('hits', HIT_AT + index * HIT_STEP, 0.45) };          // a window is drawn across, from its first word to its last
  });
  const seen = new Set();
  const twice = [];
  const twiceFrom = [];                                   // the window that sends each repeated word the second time
  trace.hits.forEach((hit, from) => {
    for (let index = hit.start; index < hit.end; index += 1) {
      const key = `${hit.doc} ${index}`;
      if (seen.has(key)) { twice.push({ doc: hit.doc, index }); twiceFrom.push(from); }
      seen.add(key);
    }
  });
  // The merge: each span's windows, in the order of their starts, fall into the merged row one after another, and
  // the span reaches from its first window to the furthest end it has absorbed so far.
  const merged = trace.merged.map((span, k) => {
    const base = SPAN_AT + k * SPAN_STEP;
    const absorbed = hits.map((hit, index) => ({ ...hit, index })).filter((hit) => hit.span === k).sort((a, b) => a.start - b.start);
    let reach = null;
    const ghosts = absorbed.map((hit, j) => {
      const fall = state('merge', base + j * GHOST_STEP, GHOST_FALL);
      if (fall >= 1) {
        const stretch = state('merge', base + j * GHOST_STEP + GHOST_FALL, 0.2);
        reach = reach === null ? hit.end : lerp(reach, Math.max(reach, hit.end), ease(stretch));
      }
      return { index: hit.index, start: hit.start, end: hit.end, lane: hit.lane, fall };
    });
    return { ...span, shown: k < shownSpans, reach, ghosts };
  });
  // The words of each prompt, laid end to end: what shipped pastes every window in the order of the hits, and keeps
  // a window only while it fits the budget; the merged prompt is the passages.
  let offset = 0;
  let used = 0;
  const sent = new Set();
  const segments = trace.hits.map((hit, k) => {
    const words = hit.end - hit.start;
    const red = [];
    for (let index = hit.start; index < hit.end; index += 1) {
      const key = `${hit.doc} ${index}`;
      if (sent.has(key)) red.push(offset + index - hit.start);
      sent.add(key);
    }
    const fits = used + words <= trace.budget.words;
    if (fits) used += words;
    const segment = { from: offset, words, red, fits, grow: state('shipped', SEG_AT + k * SEG_STEP, SEG_STEP) };
    offset += words;
    return segment;
  });
  let laid = 0;
  const passages = trace.merged.map((span, k) => {
    const passage = { from: laid, words: span.end - span.start, grow: state('result', PASS_AT + k * PASS_STEP, PASS_STEP) };
    laid += passage.words;
    return passage;
  });
  const extra = trace.practice.extra;
  const busy = lanes.filter((placed) => placed.doc === extra[0]);
  let extraLane = 0;
  while (busy.some((placed) => placed.lane === extraLane && extra[1] < placed.end && placed.start < extra[2])) extraLane += 1;
  return { t, beatIndex, beat: beat.kind, caption: beat.caption,
    docs: Object.entries(trace.docs).map(([name, words]) => ({ name, words, shown: state('intro', 0.4, 0.5) })),
    hits, twice, twiceMark: state('shipped', 1.2, 0.5) * (1 - state('result', 0.3, 0.5)),
    twiceFrom, drops: twice.map((word, i) => state('shipped', 1.2 + i * 0.08, 0.45)), clear: state('result', 0.3, 0.5),
    merged,
    prompt: { segments, passages, budget: state('budget', 0.3, 0.8), budgetLabel: state('budget', 1.1, 0.3), strike: state('budget', 1.2, 0.4),
      shippedLabel: state('shipped', SEG_AT, 0.3), mergedLabel: state('result', PASS_AT, 0.3) },
    extra: { doc: extra[0], start: extra[1], end: extra[2], score: extra[3], lane: extraLane, grow: state('practice', 0.4, 0.5) },
    bridge: { spans: trace.practice.bridged.filter((span) => span[0] === extra[0]).map(([doc, start, end, score]) => ({ doc, start, end, score })), grow: state('practice', 0.9, 1.0) },
    lines: { shipped: state('shipped', 2.0, 0.4), merged: state('result', 0.6, 0.4), budget: state('budget', 0.6, 0.4), practice: finished ? 1 : state('practice', 0.6, 0.5) },
    words: trace.words, budget: trace.budget, practiceTrace: trace.practice, finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', LINE = '#232c40', BG = '#0d1119', CELL = '#151c2b';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
export const LEFT = 28;
export const STRIP_X = 80, WORD_W = 18, STRIP_H = 14, BAR_H = 16, LANE = 22;
export const STRIP_Y = [136, 252];             // the top of each document's strip
export const laneY = (row, lane) => STRIP_Y[row] - 22 - lane * LANE;
export const mergedY = (row) => STRIP_Y[row] + STRIP_H + 22;
export const BRIDGE_Y = mergedY(0) + BAR_H + 6;  // practice: the bridged passage, under the merged row
// The words of each prompt, laid end to end, beside the second document.
export const PROMPT = { labelX: 340, x: 450, word: 9, shippedY: 238, mergedY: 262, high: 12 };

function label(ctx, value, x, y, color = DIM, size = 10.5, align = 'left') {
  ctx.font = `${size}px ${MONO}`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(value, x, y);
}

// A window or span as a bar over its words; `grow` draws it across from its first word, its score once it is nearly there.
function bar(ctx, start, end, y, color, fill, score, grow = 1) {
  if (grow <= 0) return;
  const x = STRIP_X + start * WORD_W;
  const full = (end - start) * WORD_W;
  const width = full * ease(grow);
  if (fill) { ctx.fillStyle = CELL; ctx.fillRect(x + 1, y, Math.max(0, width - 2), BAR_H); }
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x + 1.5, y + 0.5, Math.max(0, width - 3), BAR_H - 1);
  ctx.lineWidth = 1;
  if (grow >= 0.7) label(ctx, f2(score), x + full / 2, y + 12, color === GREEN ? GREEN : INK, 10.5, 'center');
}

// Both prompts as rows of words: what shipped (each window, its repeated words in red) and the merged passages,
// with the budget as a line that slides out to its number of words, and the windows that do not fit struck out.
function drawPrompt(ctx, scene) {
  const { prompt } = scene;
  const px = (words) => PROMPT.x + words * PROMPT.word;
  const fade = (alpha, draw) => { if (alpha <= 0) return; ctx.globalAlpha = alpha; draw(); ctx.globalAlpha = 1; };
  fade(prompt.shippedLabel, () => label(ctx, 'what shipped', PROMPT.labelX, PROMPT.shippedY + 10, AMBER));
  for (const segment of prompt.segments) {
    if (segment.grow <= 0) continue;
    const width = segment.words * PROMPT.word * ease(segment.grow);
    ctx.fillStyle = CELL;
    ctx.fillRect(px(segment.from), PROMPT.shippedY, width, PROMPT.high);
    ctx.fillStyle = RED;
    for (const place of segment.red) if (px(place + 1) <= px(segment.from) + width + 1e-9) ctx.fillRect(px(place) + 0.5, PROMPT.shippedY + 1, PROMPT.word - 1, PROMPT.high - 2);
    ctx.strokeStyle = AMBER;
    ctx.strokeRect(px(segment.from) + 0.5, PROMPT.shippedY + 0.5, Math.max(0, width - 1), PROMPT.high - 1);
  }
  const total = prompt.segments.reduce((sum, segment) => sum + segment.words, 0);
  fade(scene.lines.shipped, () => label(ctx, `${total} words`, px(total) + 8, PROMPT.shippedY + 10, AMBER));
  fade(prompt.mergedLabel, () => label(ctx, 'merged', PROMPT.labelX, PROMPT.mergedY + 10, GREEN));
  for (const passage of prompt.passages) {
    if (passage.grow <= 0) continue;
    const width = passage.words * PROMPT.word * ease(passage.grow);
    ctx.fillStyle = CELL;
    ctx.fillRect(px(passage.from), PROMPT.mergedY, width, PROMPT.high);
    ctx.strokeStyle = GREEN;
    ctx.strokeRect(px(passage.from) + 0.5, PROMPT.mergedY + 0.5, Math.max(0, width - 1), PROMPT.high - 1);
  }
  const mergedWords = prompt.passages.reduce((sum, passage) => sum + passage.words, 0);
  fade(scene.lines.merged, () => label(ctx, `${mergedWords} words`, px(mergedWords) + 8, PROMPT.mergedY + 10, GREEN));
  if (prompt.budget > 0) {
    const x = px(scene.budget.words * ease(prompt.budget)) + 0.5;
    ctx.setLineDash([3, 3]);
    ctx.strokeStyle = INK;
    ctx.beginPath(); ctx.moveTo(x, PROMPT.shippedY - 6); ctx.lineTo(x, PROMPT.mergedY + PROMPT.high + 6); ctx.stroke();
    ctx.setLineDash([]);
    fade(prompt.budgetLabel, () => label(ctx, `room for ${scene.budget.words} words`, px(scene.budget.words), PROMPT.mergedY + PROMPT.high + 18, INK, 10.5, 'center'));
  }
  if (prompt.strike > 0) {
    ctx.fillStyle = RED;
    for (const segment of prompt.segments) if (!segment.fits) ctx.fillRect(px(segment.from), PROMPT.shippedY + PROMPT.high / 2 - 1, segment.words * PROMPT.word * ease(prompt.strike), 2);
  }
}

export function drawScene(ctx, scene) {
  ctx.globalAlpha = 1;
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = 'alphabetic';
  ctx.lineWidth = 1;
  label(ctx, 'neighbouring windows share words: merge the spans, then cut the text once', LEFT, 36, INK, 13);

  scene.docs.forEach((doc, row) => {
    if (doc.shown <= 0) return;
    const y = STRIP_Y[row];
    ctx.globalAlpha = doc.shown;
    label(ctx, doc.name, LEFT, y + 12, INK, 12);
    for (let index = 0; index < doc.words; index += 1) {
      ctx.fillStyle = LINE;
      ctx.fillRect(STRIP_X + index * WORD_W + 1, y, WORD_W - 2, STRIP_H);
    }
    for (let tick = 0; tick <= doc.words; tick += 4) label(ctx, String(tick), STRIP_X + tick * WORD_W, y + STRIP_H + 14, DIM, 10.5, 'center');
    ctx.globalAlpha = 1;
  });
  const rowOf = (name) => scene.docs.findIndex((doc) => doc.name === name);
  for (const hit of scene.hits) {
    if (!hit.shown) continue;
    ctx.globalAlpha = 1 - 0.55 * hit.settled;             // a window steps back once its span is merged
    bar(ctx, hit.start, hit.end, laneY(rowOf(hit.doc), hit.lane), hit.pasted > 0.5 && !hit.settled ? AMBER : DIM, true, hit.score, hit.grow);
    ctx.globalAlpha = 1;
  }
  // The words what shipped sends a second time: each falls out of the window that sends it again into its cell, and
  // shrinks away once the merge has sent every word once.
  scene.twice.forEach((word, i) => {
    if (scene.drops[i] <= 0 || scene.clear >= 1) return;
    const row = rowOf(word.doc);
    const y = lerp(laneY(row, scene.hits[scene.twiceFrom[i]].lane), STRIP_Y[row], ease(scene.drops[i]));
    const high = STRIP_H * (1 - ease(scene.clear));
    ctx.fillStyle = RED;
    ctx.fillRect(STRIP_X + word.index * WORD_W + 1, y + (STRIP_H - high) / 2, WORD_W - 2, high);
  });
  for (const span of scene.merged) {
    const row = rowOf(span.doc);
    for (const ghost of span.ghosts) {                    // an absorbed window on its way down into the merged row
      if (ghost.fall <= 0 || ghost.fall >= 1) continue;
      ctx.setLineDash([4, 3]);
      ctx.strokeStyle = GREEN;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(STRIP_X + ghost.start * WORD_W + 1.5, lerp(laneY(row, ghost.lane), mergedY(row), ease(ghost.fall)) + 0.5, (ghost.end - ghost.start) * WORD_W - 3, BAR_H - 1);
      ctx.setLineDash([]);
      ctx.lineWidth = 1;
    }
    if (span.reach !== null) bar(ctx, span.start, span.reach, mergedY(row), GREEN, true, span.score);
  }
  // The practice variation: one more hit, and the passage that bridging short gaps makes of the first document.
  if (scene.extra.grow > 0) {
    ctx.setLineDash([4, 3]);
    bar(ctx, scene.extra.start, scene.extra.end, laneY(rowOf(scene.extra.doc), scene.extra.lane), AMBER, true, scene.extra.score, scene.extra.grow);
    ctx.setLineDash([]);
  }
  if (scene.bridge.grow > 0) {
    label(ctx, 'bridged', LEFT, BRIDGE_Y + 12, AMBER);
    for (const span of scene.bridge.spans) bar(ctx, span.start, span.end, BRIDGE_Y, AMBER, true, span.score, scene.bridge.grow);
  }
  drawPrompt(ctx, scene);
  if (scene.hits.some((hit) => hit.shown)) label(ctx, 'hits', LEFT, STRIP_Y[0] - 10);
  if (scene.merged.some((span) => span.shown)) label(ctx, 'merged', LEFT, STRIP_Y[0] + STRIP_H + 34);

  const say = (alpha, value, y, color) => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    label(ctx, value, LEFT, y, color);
    ctx.globalAlpha = 1;
  };
  const { lines, words, budget } = scene;
  const practice = scene.practiceTrace;
  say(lines.shipped, `what shipped pasted all ${scene.hits.length} windows: ${words.sent} words, ${words.sent - words.different} of them for the second time`, 338, AMBER);
  say(lines.merged, `merged: ${scene.merged.length} passages, ${words.merged} words, none repeated`, 356, GREEN);
  say(lines.budget, `with room for ${budget.words} words, what shipped fits ${budget.fits} of its ${scene.hits.length} windows; the merged passages need ${words.merged}`, 374, INK);
  say(lines.practice, `practice: bridging gaps of up to ${practice.maxGap} words turns ${practice.plain.length} passages into ${practice.bridged.length}, for ${practice.bridgedWords - practice.plainWords} more words`, 392, AMBER);

  // The key.
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = DIM; ctx.strokeRect(LEFT + 0.5, 432.5, 17, 12);
  ctx.strokeStyle = AMBER; ctx.strokeRect(330.5, 432.5, 17, 12);
  ctx.strokeStyle = GREEN; ctx.strokeRect(330.5, 456.5, 17, 12);
  ctx.lineWidth = 1;
  ctx.fillStyle = RED; ctx.fillRect(LEFT + 1, 457, 16, 12);
  label(ctx, 'a retrieved window, with its score', LEFT + 26, 443);
  label(ctx, 'pasted into the prompt in full by what shipped', 356, 443);
  label(ctx, 'a word that is sent twice', LEFT + 26, 467);
  label(ctx, 'a merged span: cut from the document once', 356, 467);
  ctx.globalAlpha = 1;
}
