// The lesson animation must replay the real merge: its trace is compared with
// the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import { near as close, micro, frame, momentsOf } from './helpers/lesson-motion.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, mergeSpans, mergeSpansBridging, passage, countWords, W, H, STRIP_X, WORD_W, STRIP_H, BAR_H, STRIP_Y, laneY, mergedY, BRIDGE_Y, PROMPT } from '../scenarios/merge-overlapping-retrieved-chunks/visuals/chunkMergeModel.js';

const read = (relative) => JSON.parse(fs.readFileSync(new URL(relative, import.meta.url), 'utf8'));
const data = read('../scenarios/merge-overlapping-retrieved-chunks/python/fixtures/hits.json');
const expected = read('../scenarios/merge-overlapping-retrieved-chunks/python/fixtures/expected-trace.json');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const { docs, hits } = data;

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual(mergeSpans(hits), [['faq', 0, 16, 0.84], ['faq', 28, 36, 0.72], ['guide', 0, 8, 0.58]]);
  assert.deepEqual(mergeSpans([...hits].reverse()), mergeSpans(hits), 'the order of the hits does not matter');
  assert.deepEqual(mergeSpans([['d', 0, 8, 0.5], ['d', 8, 16, 0.9]]), [['d', 0, 16, 0.9]], 'touching spans are one passage');
  assert.deepEqual(mergeSpans([['d', 0, 8, 0.5], ['d', 9, 16, 0.9]]), [['d', 9, 16, 0.9], ['d', 0, 8, 0.5]], 'one word apart is two');
  assert.deepEqual(mergeSpans([['d', 0, 20, 0.5], ['d', 5, 10, 0.9]]), [['d', 0, 20, 0.9]], 'a span inside another does not shorten it');
  assert.deepEqual(mergeSpans([['d', 0, 8, 0.5], ['e', 0, 8, 0.6]]), [['e', 0, 8, 0.6], ['d', 0, 8, 0.5]], 'two documents are never merged');
  assert.deepEqual(mergeSpans([]), []);
  assert.equal(passage(docs, ['faq', 0, 16]), 'To reset your password open the account page and choose security. Enter the code we send');
  assert.equal(passage(docs, ['guide', 7, 20]), 'message only.');
  assert.deepEqual([countWords(hits), countWords(mergeSpans(hits))], [{ total: 40, different: 32 }, { total: 32, different: 32 }]);
  const more = [...hits, data.practice.extra];
  assert.deepEqual(mergeSpansBridging(more, 2), [['faq', 0, 36, 0.84], ['guide', 0, 8, 0.58]]);
  assert.deepEqual(mergeSpansBridging(more, 1), mergeSpans(more), 'a gap of 2 words is not bridged by a max_gap of 1');
  assert.equal(mergeSpans(more).length, 4);
  assert.throws(() => mergeSpans([['faq', 12, 12, 0.5]]), /a span from 12 to 12 holds no words/);
  assert.throws(() => mergeSpansBridging(hits, -1), /max_gap must not be negative/);
  assert.deepEqual(hits[2], ['faq', 28, 36, 0.72], 'the input keeps its order');
});

test('the timeline is a reading pace and complete: no beat under three seconds, a little under half a minute in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['intro', 'hits', 'shipped', 'merge', 'result', 'budget', 'practice']);
});

test('captions state the measured numbers', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['the faq has 44 words and the guide has 9. They were cut into windows of 8 words that overlap by 4',
    'A query retrieved 5 windows. 3 of them are neighbours in the faq: words 0 to 8, 4 to 12 and 8 to 16',
    'What shipped pasted all 5 windows into the prompt: 40 words. But words 4 to 11 of the faq are in two windows each, so 8 of the 40 were sent for the second time',
    'The 3 neighbours become words 0 to 16, with their best score, 0.84',
    '3 passages are cut from the documents, each once: 32 words, and none repeated',
    'With room for 32 words, what shipped fits 4 of its 5 windows and drops the one from the guide',
    'with one more hit, words 18 to 26, three faq spans lie only 2 words apart. Bridging gaps of up to 2 words makes them one passage from 0 to 36']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('the windows appear one at a time, best first, in lanes that keep overlapping ones apart', () => {
  assert.ok(scene(beatOf('intro').start + 3).hits.every((hit) => !hit.shown));
  const beat = beatOf('hits');
  let previous = 0;
  for (let t = beat.start; t < beat.start + beat.duration; t += 0.05) {
    const at = scene(t);
    const shown = at.hits.filter((hit) => hit.shown).length;
    assert.ok(shown >= previous && shown - previous <= 1, `at ${t}`);
    assert.deepEqual(at.hits.map((hit) => hit.shown), at.hits.map((hit, index) => index < shown), 'in the order of the hits');
    assert.ok(at.hits.every((hit) => hit.pasted === 0 && hit.settled === 0) && at.twiceMark === 0 && at.merged.every((span) => !span.shown));
    previous = shown;
  }
  assert.equal(previous, 5);
  const placed = scene(beat.start).hits;
  assert.deepEqual(placed.map((hit) => [hit.doc, hit.start, hit.end, hit.lane]), [['faq', 0, 8, 0], ['faq', 4, 12, 1], ['faq', 28, 36, 0], ['faq', 8, 16, 0], ['guide', 0, 8, 0]]);
  for (const one of placed) {
    for (const other of placed) {
      if (one !== other && one.doc === other.doc && one.lane === other.lane) assert.ok(one.end <= other.start || other.end <= one.start, 'two windows in one lane never overlap');
    }
  }
});

test('what shipped marks exactly the words that lie under two windows', () => {
  const shipped = scene(beatOf('shipped').start + 2.6);
  assert.deepEqual(shipped.twice, [4, 5, 6, 7, 8, 9, 10, 11].map((index) => ({ doc: 'faq', index })));
  assert.equal(shipped.twice.length, trace.words.sent - trace.words.different);
  assert.deepEqual([shipped.twiceMark, shipped.lines.shipped], [1, 1]);
  assert.ok(shipped.hits.every((hit) => hit.pasted === 1));
  assert.ok(shipped.merged.every((span) => !span.shown), 'nothing is merged yet');
});

test('the merged spans appear one at a time and each window steps back when its span is drawn', () => {
  const merge = beatOf('merge');
  let previous = 0;
  for (let t = merge.start; t < merge.start + merge.duration; t += 0.05) {
    const at = scene(t);
    const drawn = at.merged.filter((span) => span.shown).length;
    assert.ok(drawn >= previous && drawn - previous <= 1, `at ${t}`);
    previous = drawn;
    assert.deepEqual(at.hits.map((hit) => hit.settled), at.hits.map((hit) => (hit.span < drawn ? 1 : 0)));
  }
  assert.equal(previous, 3);
  const end = scene(merge.start + merge.duration - 0.01);
  assert.deepEqual(end.merged.map((span) => [span.doc, span.start, span.end, span.score]), [['faq', 0, 16, 0.84], ['faq', 28, 36, 0.72], ['guide', 0, 8, 0.58]]);
  assert.equal(end.twiceMark, 1, 'the repeated words stay marked until the result is stated');
  assert.equal(scene(beatOf('result').start + 2).twiceMark, 0);
});

test('the summary lines are written in the order of the steps', () => {
  const order = ['shipped', 'merged', 'budget', 'practice'];
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const { lines } = scene(t);
    for (let index = 1; index < order.length; index += 1) {
      if (lines[order[index]] > 0) assert.equal(lines[order[index - 1]], 1, `${order[index]} follows ${order[index - 1]} at ${t}`);
    }
  }
  assert.equal(scene(beatOf('budget').start + 2).lines.budget, 1);
  assert.equal(scene(beatOf('practice').start + 0.3).lines.practice, 0);
});

test('the final scene holds the windows, the merged spans, the counts, and the practice line', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual(end.docs.map((doc) => [doc.name, doc.words, doc.shown]), [['faq', 44, 1], ['guide', 9, 1]]);
  assert.ok(end.hits.every((hit) => hit.shown && hit.settled === 1) && end.merged.every((span) => span.shown));
  assert.deepEqual(end.lines, { shipped: 1, merged: 1, budget: 1, practice: 1 });
  assert.equal(end.twiceMark, 0);
  assert.deepEqual([end.words, end.budget], [{ sent: 40, different: 32, merged: 32 }, { words: 32, fits: 4 }]);
  assert.deepEqual([end.practiceTrace.plain.length, end.practiceTrace.bridged.length, end.practiceTrace.bridgedWords - end.practiceTrace.plainWords], [4, 2, 4]);
});

test('every sampled moment is consistent: five windows, three spans, values in range', () => {
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const at = scene(t);
    assert.ok(at.caption.length > 20, `caption at ${t}`);
    assert.deepEqual([at.hits.length, at.merged.length, at.docs.length, at.twice.length], [5, 3, 2, 8]);
    for (const value of [at.twiceMark, ...Object.values(at.lines), ...at.hits.map((hit) => hit.pasted), ...at.docs.map((doc) => doc.shown)]) assert.ok(value >= 0 && value <= 1);
    for (const span of at.merged) if (span.shown) assert.ok(at.hits.every((hit) => hit.shown), 'a span is drawn only after all the windows');
  }
});

test('drawScene runs against a bare 2D context at sampled moments', () => {
  const calls = new Set();
  const ctx = new Proxy({}, {
    get: (target, key) => (key === 'canvas' ? { width: W, height: H } : (...args) => { calls.add(String(key)); return undefined; }),
    set: () => true,
  });
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  drawScene(ctx, scene(timeline.duration));
  for (const needed of ['fillRect', 'fillText', 'strokeRect']) assert.ok(calls.has(needed), needed);
});

// ---------------------------------------------------------------- the motion
// Each window is drawn across its words; each repeated word falls out of the window that sends it again into its
// cell, and shrinks away after the merge; the windows of each merged span fall into the merged row in the order of
// their starts while the span reaches out over them; both prompts are laid out word by word, the budget line slides
// out to its number of words, and the practice bridges the gaps.
const drawnAt = (seconds) => frame(W, H, scene, drawScene, seconds);
const END = scene(timeline.duration);
const RED = '#e2606c', GREEN = '#62d98a', AMBER = '#f0b94b', DIM = '#9aa5bd', INK = '#e9edf6';
const left = (start) => STRIP_X + start * WORD_W + 1.5;

test('each window is drawn across, from its first word to its last, best first', () => {
  let growing = 0;
  for (const t of momentsOf(timeline, 'hits')) {
    const bars = drawnAt(t).strokes.filter((entry) => entry.color === DIM && entry.h === BAR_H - 1);
    for (const entry of bars) {
      const hit = END.hits.find((item) => close(left(item.start), entry.x) && close(laneY(item.doc === 'faq' ? 0 : 1, item.lane) + 0.5, entry.y));
      assert.ok(hit, `a window bar at ${entry.x}, ${entry.y} starts at the first word of a window (${t})`);
      assert.ok(entry.w <= (hit.end - hit.start) * WORD_W - 3 + 1e-9, 'it never runs past its last word');
      if (entry.w < (hit.end - hit.start) * WORD_W - 4) growing += 1;
    }
  }
  assert.ok(growing > 10, 'the windows are seen being drawn across');
});

test('each repeated word falls out of the window that sends it again, straight into its cell, and shrinks away after the merge', () => {
  const inStrip = (t) => drawnAt(t).rects.filter((rect) => rect.color === RED && rect.y < STRIP_Y[0] + STRIP_H + 1);
  let falling = 0;
  for (const t of momentsOf(timeline, 'shipped')) {
    for (const rect of inStrip(t)) {
      const i = END.twice.findIndex((word) => close(STRIP_X + word.index * WORD_W + 1, rect.x));
      assert.ok(i >= 0, `a red square stands over a repeated word (${t})`);
      const from = laneY(0, END.hits[END.twiceFrom[i]].lane);
      assert.ok(rect.y >= from - 1e-9 && rect.y <= STRIP_Y[0] + 1e-9, 'between the window that sends it again and its cell');
      if (rect.y < STRIP_Y[0] - 1) falling += 1;
    }
  }
  assert.ok(falling > 5, 'the repeated words are seen falling');
  const shipped = beatOf('shipped');
  assert.deepEqual(inStrip(shipped.start + shipped.duration - 0.01).map((rect) => [rect.x, rect.y, rect.h]), END.twice.map((word) => [STRIP_X + word.index * WORD_W + 1, STRIP_Y[0], STRIP_H]));
  assert.deepEqual(END.twiceFrom.map((index) => [hits[index][1], hits[index][2]]), [[4, 12], [4, 12], [4, 12], [4, 12], [8, 16], [8, 16], [8, 16], [8, 16]], 'words 4 to 7 come again in window 4 to 12, words 8 to 11 in window 8 to 16');
  assert.ok(momentsOf(timeline, 'result').some((t) => inStrip(t).some((rect) => rect.h > 0 && rect.h < STRIP_H)), 'they are seen shrinking');
  assert.equal(inStrip(timeline.duration).length, 0);
});

test('the windows of each merged span fall into the merged row by their starts, and the span reaches out over each in turn', () => {
  const merge = beatOf('merge');
  const first = END.merged[0];
  assert.deepEqual(first.ghosts.map((ghost) => [ghost.start, ghost.end]), [[0, 8], [4, 12], [8, 16]]);
  let base = merge.start;                                  // the moment the first span is drawn
  while (!scene(base).merged[0].shown) base += 0.01;
  const reachAt = (local) => scene(base + local).merged[0].reach;
  assert.deepEqual([reachAt(0.55), reachAt(0.85), reachAt(1.2)], [8, 12, 16], 'from the first window, out to each end in turn');
  let previous = null;
  let falling = 0;
  for (const t of momentsOf(timeline, 'merge')) {
    const at = scene(t);
    at.merged.forEach((span, k) => {
      if (span.reach !== null) assert.ok(span.reach >= span.ghosts[0].end - 1e-9 && span.reach <= span.end + 1e-9, `span ${k} reaches no further than its end`);
    });
    const reach = at.merged[0].reach;
    if (previous !== null) assert.ok(reach >= previous - 1e-9, 'the span only grows');
    previous = reach;
    for (const entry of drawnAt(t).strokes.filter((item) => item.color === GREEN && item.h === BAR_H - 1)) {
      if (entry.y > mergedY(0) + 0.5 + 1e-9 && entry.y < mergedY(1) - 30) continue;
      if (entry.y < mergedY(0) + 0.5 - 1e-9) falling += 1;
    }
  }
  assert.ok(falling > 5, 'the absorbed windows are seen falling into the merged row');
  assert.deepEqual(END.merged.map((span) => span.reach), END.merged.map((span) => span.end));
});

test('both prompts are laid out word by word: 40 words with 8 repeats, 32 merged, and the budget line slides out and strikes the window that does not fit', () => {
  const end = drawnAt(timeline.duration);
  const shipped = end.strokes.filter((entry) => entry.color === AMBER && close(entry.y, PROMPT.shippedY + 0.5));
  assert.deepEqual(shipped.map((entry) => [micro(entry.x), micro(entry.w)]), hits.map((hit, k) => [micro(PROMPT.x + k * 8 * PROMPT.word + 0.5), (hit[2] - hit[1]) * PROMPT.word - 1]));
  const repeats = end.rects.filter((rect) => rect.color === RED && close(rect.y, PROMPT.shippedY + 1)).map((rect) => Math.round((rect.x - 0.5 - PROMPT.x) / PROMPT.word));
  assert.deepEqual(repeats, [8, 9, 10, 11, 24, 25, 26, 27], 'the second copies, at the start of the second and fourth windows pasted');
  assert.equal(repeats.length, trace.words.sent - trace.words.different);
  const merged = end.strokes.filter((entry) => entry.color === GREEN && close(entry.y, PROMPT.mergedY + 0.5));
  assert.deepEqual(merged.map((entry) => micro(entry.w + 1) / PROMPT.word), trace.merged.map((span) => span.end - span.start));
  const line = (t) => drawnAt(t).paths.filter((path) => path.kind === 'stroke' && path.color === INK && path.box[1] < PROMPT.shippedY && path.box[3] > PROMPT.mergedY);
  assert.deepEqual(line(timeline.duration).map((path) => micro(path.box[0])), [micro(PROMPT.x + trace.budget.words * PROMPT.word + 0.5)]);
  assert.ok(momentsOf(timeline, 'budget').some((t) => line(t).some((path) => path.box[0] > PROMPT.x + 1 && path.box[0] < PROMPT.x + trace.budget.words * PROMPT.word - 1)), 'the budget line is seen sliding out');
  const struck = end.rects.filter((rect) => rect.color === RED && rect.h === 2);
  assert.equal(struck.length, hits.length - trace.budget.fits, 'one window is struck out');
  assert.deepEqual(struck.map((rect) => [micro(rect.x), micro(rect.w)]), [[micro(PROMPT.x + trace.budget.words * PROMPT.word), 8 * PROMPT.word]], 'the window past the budget, the one from the guide');
});

test('the practice adds its hit in a free lane, and the bridged passage is drawn across from word 0 to word 36', () => {
  const end = drawnAt(timeline.duration);
  const extra = end.strokes.filter((entry) => entry.color === AMBER && entry.h === BAR_H - 1 && entry.y < STRIP_Y[0]);
  assert.deepEqual(extra.map((entry) => [entry.x, entry.y, entry.w]), [[left(18), laneY(0, 0) + 0.5, 8 * WORD_W - 3]]);
  const bridged = (t) => drawnAt(t).strokes.filter((entry) => entry.color === AMBER && close(entry.y, BRIDGE_Y + 0.5));
  assert.deepEqual(bridged(timeline.duration).map((entry) => [entry.x, entry.w]), [[left(0), 36 * WORD_W - 3]]);
  assert.ok(momentsOf(timeline, 'practice').some((t) => bridged(t).some((entry) => entry.w > 16 * WORD_W && entry.w < 36 * WORD_W - 4)), 'it is seen reaching across the gaps');
});
