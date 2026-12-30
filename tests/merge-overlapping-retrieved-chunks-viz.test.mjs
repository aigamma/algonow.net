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

// @@FURTHER@@
// ------------------------------------------------------------------ further inputs
// After each rest the figure replays two further sets of hits, each traced by the Python solution in
// alternate-traces.json: six windows of six words that overlap by three, four of them neighbours in a manual, where
// what shipped drops the window from the memo and the practice bridges gaps of three words; then four windows of ten
// words that overlap by five, two of them neighbours in a policy, where what shipped drops its last window and the
// practice bridges gaps of five words. Each must replay its stored trace; its captions must say what its hits give;
// its windows, repeated words, merged spans, prompts and practice must move and stand as the lesson's do, at its own
// places; and every text must stay on the canvas and apart from the others.
import { motionRecorder } from './helpers/lesson-motion.mjs';
import { EM } from '../scenarios/merge-overlapping-retrieved-chunks/visuals/chunkMergeModel.js';

const alternateTraces = read('../scenarios/merge-overlapping-retrieved-chunks/python/fixtures/alternate-traces.json');
// A further input the model refuses fails the further tests one by one and leaves the lesson's own to run.
const runOf = (input, label, stored) => {
  try {
    const own = buildTrace(input);
    return { label, data: input, stored, trace: own, timeline: buildTimeline(own) };
  } catch (error) {
    return { label, data: input, stored, error, trace: null, timeline: { beats: [], markers: [], duration: 0 } };
  }
};
const alternates = read('../scenarios/merge-overlapping-retrieved-chunks/python/fixtures/alternate-inputs.json')
  .map((input, index) => runOf(input, `input ${index + 2}`, alternateTraces[index]));
const lessonRun = { label: 'the lesson', data, stored: expected, trace, timeline };
const sceneFor = (run, seconds) => sceneAt(run.timeline, run.trace, run.data, seconds);
const drawnFor = (run, seconds) => { const out = motionRecorder(W, H); drawScene(out.ctx, sceneFor(run, seconds)); return out; };
const beatIn = (run, kind) => run.timeline.beats.find((beat) => beat.kind === kind);
const endOf = (run) => sceneFor(run, run.timeline.duration);
const rowIn = (run, doc) => Object.keys(run.data.docs).indexOf(doc);
const px = (count) => PROMPT.x + count * PROMPT.word;
const CELL_LINE = '#232c40';                           // a word's cell in a document's strip
const f2 = (value) => value.toFixed(2);

// The captions a set of hits gives, written again from the documents and hits alone, without the model's merge, trace
// or timeline: every word a hit covers is marked, each run of marked words (bridging holes of up to `gap` words) is a
// passage, and a passage takes the best score of the hits inside it.
const say = (values) => (values.length === 1 ? `${values[0]}` : `${values.slice(0, -1).join(', ')} and ${values[values.length - 1]}`);
const runsOf = (spans, gap = 0) => {
  const out = [];
  for (const doc of [...new Set(spans.map((span) => span[0]))]) {
    const mine = spans.filter((span) => span[0] === doc);
    const marked = [...new Set(mine.flatMap(([, from, to]) => Array.from({ length: to - from }, (_, k) => from + k)))].sort((a, b) => a - b);
    let first = marked[0];
    for (let k = 1; k <= marked.length; k += 1) {
      if (k < marked.length && marked[k] - marked[k - 1] - 1 <= gap) continue;
      const last = marked[k - 1] + 1;
      out.push([doc, first, last, Math.max(...mine.filter(([, from, to]) => from >= first && to <= last).map((span) => span[3]))]);
      first = marked[k];
    }
  }
  return out.sort((a, b) => b[3] - a[3] || (a[0] < b[0] ? -1 : (a[0] > b[0] ? 1 : 0)) || a[1] - b[1]);
};
const captionsFrom = (input) => {
  const { docs: texts, hits: given, budget: room, practice: { extra, maxGap } } = input;
  const names = Object.keys(texts);
  const length = (name) => texts[name].trim().split(/\s+/).length;
  const passages = runsOf(given);
  const [best] = passages;
  const family = given.filter(([doc, from, to]) => doc === best[0] && from >= best[1] && to <= best[2]).sort((a, b) => a[1] - b[1]);
  const size = given[0][2] - given[0][1];
  const overlap = family[0][2] - family[1][1];
  const sent = given.reduce((sum, [, from, to]) => sum + to - from, 0);
  const covered = passages.reduce((sum, [, from, to]) => sum + to - from, 0);
  let used = 0;
  const taken = given.map(([, from, to]) => { const take = used + to - from <= room; if (take) used += to - from; return take; });
  const dropped = given[taken.indexOf(false)];
  const lone = given.filter(([doc]) => doc === dropped[0]).length === 1;
  const [joined] = runsOf([...given, extra], maxGap);
  return [
    `${names.length} documents, drawn as strips of words: the ${names[0]} has ${length(names[0])} words and the ${names[1]} has ${length(names[1])}. They were cut into windows of ${size} words that overlap by ${overlap}.`,
    `A query retrieved ${given.length} windows. ${family.length} of them are neighbours in the ${best[0]}: words ${say(family.map(([, from, to]) => `${from} to ${to}`))}.`,
    `What shipped pasted all ${given.length} windows into the prompt: ${sent} words. But words ${family[1][1]} to ${family[family.length - 1][1] + overlap - 1} of the ${best[0]} are in two windows each, so ${sent - covered} of the ${sent} were sent for the second time.`,
    `Sort the windows by document and start. One that starts at or before the end of the span being built extends it. The ${family.length} neighbours become words ${best[1]} to ${best[2]}, with their best score, ${f2(best[3])}.`,
    `${passages.length} passages are cut from the documents, each once: ${covered} words, and none repeated.`,
    `With room for ${room} words, what shipped fits ${taken.filter(Boolean).length} of its ${given.length} windows and drops ${lone ? `the one from the ${dropped[0]}` : `its last, words ${dropped[1]} to ${dropped[2]} of the ${dropped[0]}`}. The merged passages fit, all ${covered} words of them.`,
    `Practice variation: with one more hit, words ${extra[1]} to ${extra[2]}, three ${extra[0]} spans lie only ${maxGap} words apart. Bridging gaps of up to ${maxGap} words makes them one passage from ${joined[1]} to ${joined[2]}.`,
  ];
};
const refusal = (input) => { try { buildTrace(input); return null; } catch (error) { return error.message; } };
const because = (why) => `these hits cannot be drawn truthfully: ${why}`;
const throws = (input, why, what) => assert.equal(refusal(input), because(why), what);
const fits = (input, what) => assert.equal(refusal(input), null, what);
const edit = (input, change) => { const out = structuredClone(input); change(out); return out; };
const hitTo = (k, value) => (out) => { out.hits[k] = value; };
const scoreOf = (k, value) => (out) => { out.hits[k][3] = value; };
const named = (from, to) => (out) => {
  out.docs = Object.fromEntries(Object.entries(out.docs).map(([name, text]) => [name === from ? to : name, text]));
  out.hits = out.hits.map(([doc, ...rest]) => [doc === from ? to : doc, ...rest]);
  out.practice.extra = [out.practice.extra[0] === from ? to : out.practice.extra[0], ...out.practice.extra.slice(1)];
};
const filler = (count) => Array.from({ length: count }, (_, k) => `w${k}`).join(' ');
const worded = (doc, count) => (out) => { out.docs[doc] = filler(count); };
const [second, third] = alternates.map((run) => run.data);
// Made-up hits at the limits: the widest neighbours, four windows with two-digit places that need a third lane, and a
// caption that names the last window by its words; the widest gap, of 11 words; 42 words sent, the most the
// prompt's row has room for, in five passages; 48 words sent; and a practice hit inside a window of its document.
const WIDE_DOCS = { abcdef: filler(45), ghijkl: filler(14) };
const WIDE_A = { docs: WIDE_DOCS, hits: [['abcdef', 24, 30, 0.9], ['abcdef', 15, 21, 0.8], ['ghijkl', 6, 12, 0.7], ['abcdef', 21, 27, 0.6], ['abcdef', 36, 42, 0.5], ['abcdef', 18, 24, 0.4]],
  budget: 35, practice: { extra: ['abcdef', 31, 35, 0.55], maxGap: 1 } };
const WIDE_B = { docs: WIDE_DOCS, hits: [['abcdef', 3, 9, 0.9], ['abcdef', 36, 42, 0.8], ['ghijkl', 6, 12, 0.7], ['abcdef', 0, 6, 0.6]],
  budget: 21, practice: { extra: ['abcdef', 20, 25, 0.5], maxGap: 11 } };
const SENT_42 = { docs: { manual: second.docs.manual, notice: third.docs.notice },
  hits: [['manual', 0, 7, 0.9], ['manual', 16, 23, 0.85], ['notice', 0, 7, 0.8], ['manual', 4, 11, 0.75], ['manual', 28, 35, 0.7], ['manual', 36, 43, 0.6]],
  budget: 39, practice: { extra: ['manual', 12, 15, 0.5], maxGap: 1 } };
const SENT_48 = { docs: data.docs, hits: [['faq', 0, 8, 0.9], ['faq', 4, 12, 0.85], ['faq', 8, 16, 0.8], ['faq', 24, 32, 0.75], ['faq', 36, 44, 0.7], ['guide', 0, 8, 0.6]],
  budget: 40, practice: { extra: ['faq', 18, 22, 0.5], maxGap: 2 } };
const OWN_SPAN = edit(second, (out) => { out.hits[5] = ['manual', 0, 6, 0.52]; out.practice = { extra: ['manual', 9, 15, 0.58], maxGap: 12 }; });
// The lesson's own captions as published before the further inputs.
const PUBLISHED = [
  '2 documents, drawn as strips of words: the faq has 44 words and the guide has 9. They were cut into windows of 8 words that overlap by 4.',
  'A query retrieved 5 windows. 3 of them are neighbours in the faq: words 0 to 8, 4 to 12 and 8 to 16.',
  'What shipped pasted all 5 windows into the prompt: 40 words. But words 4 to 11 of the faq are in two windows each, so 8 of the 40 were sent for the second time.',
  'Sort the windows by document and start. One that starts at or before the end of the span being built extends it. The 3 neighbours become words 0 to 16, with their best score, 0.84.',
  '3 passages are cut from the documents, each once: 32 words, and none repeated.',
  'With room for 32 words, what shipped fits 4 of its 5 windows and drops the one from the guide. The merged passages fit, all 32 words of them.',
  'Practice variation: with one more hit, words 18 to 26, three faq spans lie only 2 words apart. Bridging gaps of up to 2 words makes them one passage from 0 to 36.',
];
// Each input's summary lines, the counts of its two prompts, its room, and its documents' names, as [text, x, y, color];
// the lesson's first.
const LINES = [
  [['what shipped pasted all 5 windows: 40 words, 8 of them for the second time', 28, 338, AMBER], ['merged: 3 passages, 32 words, none repeated', 28, 356, GREEN],
    ['with room for 32 words, what shipped fits 4 of its 5 windows; the merged passages need 32', 28, 374, INK],
    ['practice: bridging gaps of up to 2 words turns 4 passages into 2, for 4 more words', 28, 392, AMBER],
    ['40 words', 818, 248, AMBER], ['32 words', 746, 272, GREEN], ['room for 32 words', 738, 292, INK], ['faq', 28, 148, INK], ['guide', 28, 264, INK]],
  [['what shipped pasted all 6 windows: 36 words, 9 of them for the second time', 28, 338, AMBER], ['merged: 3 passages, 27 words, none repeated', 28, 356, GREEN],
    ['with room for 34 words, what shipped fits 5 of its 6 windows; the merged passages need 27', 28, 374, INK],
    ['practice: bridging gaps of up to 3 words turns 4 passages into 2, for 6 more words', 28, 392, AMBER],
    ['36 words', 782, 248, AMBER], ['27 words', 701, 272, GREEN], ['room for 34 words', 756, 292, INK], ['manual', 28, 148, INK], ['memo', 28, 264, INK]],
  [['what shipped pasted all 4 windows: 40 words, 5 of them for the second time', 28, 338, AMBER], ['merged: 3 passages, 35 words, none repeated', 28, 356, GREEN],
    ['with room for 35 words, what shipped fits 3 of its 4 windows; the merged passages need 35', 28, 374, INK],
    ['practice: bridging gaps of up to 5 words turns 4 passages into 2, for 10 more words', 28, 392, AMBER],
    ['40 words', 818, 248, AMBER], ['35 words', 773, 272, GREEN], ['room for 35 words', 765, 292, INK], ['policy', 28, 148, INK], ['notice', 28, 264, INK]],
];
const linesIn = (drawn, lines) => lines.map(([text, x, y, color]) => drawn.texts.filter((item) => item.text === text && item.x === x && item.y === y && item.color === color && item.alpha === 1).length);

test('the further inputs replay what the Python solution does, and their captions say what each set of hits gives', () => {
  assert.equal(alternates.length, 2);
  for (const run of alternates) {
    assert.equal(run.error, undefined, `${run.label}: ${run.error && run.error.message}`);
    assert.deepEqual(run.trace, run.stored, run.label);
    assert.deepEqual(run.timeline.beats.map((beat) => beat.caption), captionsFrom(run.data), `${run.label}: the hits alone give the captions`);
  }
  assert.deepEqual(alternates.map((run) => run.timeline.beats.map((beat) => beat.caption)), [[
    '2 documents, drawn as strips of words: the manual has 45 words and the memo has 11. They were cut into windows of 6 words that overlap by 3.',
    'A query retrieved 6 windows. 4 of them are neighbours in the manual: words 9 to 15, 12 to 18, 15 to 21 and 18 to 24.',
    'What shipped pasted all 6 windows into the prompt: 36 words. But words 12 to 20 of the manual are in two windows each, so 9 of the 36 were sent for the second time.',
    'Sort the windows by document and start. One that starts at or before the end of the span being built extends it. The 4 neighbours become words 9 to 24, with their best score, 0.88.',
    '3 passages are cut from the documents, each once: 27 words, and none repeated.',
    'With room for 34 words, what shipped fits 5 of its 6 windows and drops the one from the memo. The merged passages fit, all 27 words of them.',
    'Practice variation: with one more hit, words 27 to 33, three manual spans lie only 3 words apart. Bridging gaps of up to 3 words makes them one passage from 9 to 42.',
  ], [
    '2 documents, drawn as strips of words: the policy has 45 words and the notice has 12. They were cut into windows of 10 words that overlap by 5.',
    'A query retrieved 4 windows. 2 of them are neighbours in the policy: words 30 to 40 and 35 to 45.',
    'What shipped pasted all 4 windows into the prompt: 40 words. But words 35 to 39 of the policy are in two windows each, so 5 of the 40 were sent for the second time.',
    'Sort the windows by document and start. One that starts at or before the end of the span being built extends it. The 2 neighbours become words 30 to 45, with their best score, 0.93.',
    '3 passages are cut from the documents, each once: 35 words, and none repeated.',
    'With room for 35 words, what shipped fits 3 of its 4 windows and drops its last, words 0 to 10 of the policy. The merged passages fit, all 35 words of them.',
    'Practice variation: with one more hit, words 15 to 25, three policy spans lie only 5 words apart. Bridging gaps of up to 5 words makes them one passage from 0 to 45.',
  ]]);
});

test("the lesson's own captions and summary lines are word for word the ones it published before the further inputs", () => {
  assert.deepEqual(timeline.beats.map((beat) => beat.caption), PUBLISHED);
  assert.deepEqual(captionsFrom(data), PUBLISHED, 'and its hits alone give them');
  assert.deepEqual(linesIn(drawnFor(lessonRun, timeline.duration), LINES[0]), LINES[0].map(() => 1));
});

test("the further inputs differ from the lesson's own wherever a caption or a picture could slide back to it", () => {
  const featuresOf = (run) => {
    const { docs: counts, hits: listed, budget, words: counted, practice } = run.trace;
    const end = endOf(run);
    const family = listed.filter((hit) => hit.span === 0).sort((a, b) => a.start - b.start);
    const again = [...new Set(end.twiceFrom)].map((index) => [listed[index].start, listed[index].end]);
    const last = listed[listed.length - 1];
    return [Object.values(counts), listed[0].end - listed[0].start, family[0].end - family[1].start, family.map((hit) => hit.start), listed.length,
      [Math.min(...end.twice.map((word) => word.index)), Math.max(...end.twice.map((word) => word.index))], end.hits.map((hit) => hit.lane), again, budget.words,
      run.timeline.beats[5].caption.split(' and drops ')[1].split('.')[0], counted.merged, practice.extra.slice(1, 3), practice.maxGap,
      practice.bridged[0].slice(1, 3), `${last.doc} ${last.start} to ${last.end}`];
  };
  const [own, ...others] = [lessonRun, ...alternates].map(featuresOf);
  assert.deepEqual(own, [[44, 9], 8, 4, [0, 4, 8], 5, [4, 11], [0, 1, 0, 0, 0], [[4, 12], [8, 16]], 32, 'the one from the guide', 32, [18, 26], 2, [0, 36], 'guide 0 to 8']);
  assert.deepEqual(others, [
    [[45, 11], 6, 3, [9, 12, 15, 18], 6, [12, 20], [0, 0, 0, 1, 1, 0], [[18, 24], [12, 18]], 34, 'the one from the memo', 27, [27, 33], 3, [9, 42], 'memo 0 to 6'],
    [[45, 12], 10, 5, [30, 35], 4, [35, 39], [0, 0, 1, 0], [[30, 40]], 35, 'its last, words 0 to 10 of the policy', 35, [15, 25], 5, [0, 45], 'policy 0 to 10'],
  ]);
  // Every feature differs from the lesson's in each further input. Like the lesson's, each makes three passages, so
  // its practice turns four into two; the made-up hits at the limits make five (see the pace test).
  others.forEach((features, which) => features.forEach((value, index) => assert.notDeepEqual(value, own[index], `input ${which + 2}, feature ${index}`)));
  assert.deepEqual([lessonRun, ...alternates].map((run) => [run.trace.merged.length, run.trace.practice.plain.length, run.trace.practice.bridged.length]), [[3, 4, 2], [3, 4, 2], [3, 4, 2]]);
  // No document's name is shared.
  const names = [lessonRun, ...alternates].flatMap((run) => Object.keys(run.trace.docs));
  assert.equal(new Set(names).size, names.length);
});

// Text boxes as drawn, measured at 0.62 em a character, and the tests that find texts touching or off the canvas.
const textBoxes = (drawn) => drawn.texts.filter((item) => item.alpha >= 0.6).map((item) => {
  const size = Number(/([\d.]+)px/.exec(item.font)[1]);
  const width = item.text.length * EM * size;
  const left = item.align === 'center' ? item.x - width / 2 : item.align === 'right' ? item.x - width : item.x;
  return { text: item.text, left, right: left + width, top: item.y - 0.78 * size, bottom: item.y + 0.22 * size };
});
const touching = (drawn) => {
  const all = textBoxes(drawn);
  return all.flatMap((one, index) => all.slice(index + 1)
    .filter((other) => Math.min(one.right, other.right) > Math.max(one.left, other.left) + 1e-9 && Math.min(one.bottom, other.bottom) > Math.max(one.top, other.top) + 1e-9)
    .map((other) => `${one.text} / ${other.text}`));
};
const offCanvas = (drawn) => textBoxes(drawn).filter((item) => item.left < -1e-9 || item.right > W + 1e-9 || item.top < 0 || item.bottom > H).map((item) => item.text);
const restingMoments = (run) => [...run.timeline.beats.map((beat) => beat.start + beat.duration - 0.01), run.timeline.duration];

test("each further input: its timeline is the lesson's, and every caption of the widest hits the limits allow reads at sixty characters a second or less, with every text on the canvas and apart", () => {
  for (const run of alternates) {
    assert.deepEqual(run.timeline.beats.map((beat) => [beat.kind, beat.start, beat.duration]), timeline.beats.map((beat) => [beat.kind, beat.start, beat.duration]), run.label);
    assert.deepEqual(run.timeline.markers, timeline.markers, run.label);
    assert.equal(run.timeline.duration, timeline.duration, run.label);
  }
  const extremes = [['the widest neighbours', WIDE_A], ['the widest gap', WIDE_B], ['forty two words sent', SENT_42]].map(([label, input]) => runOf(input, label));
  let fastest = ['', '', 0];
  for (const run of [lessonRun, ...alternates, ...extremes]) {
    assert.equal(run.error, undefined, `${run.label}: ${run.error && run.error.message}`);
    assert.deepEqual(run.timeline.beats.map((beat) => beat.caption), captionsFrom(run.data), `${run.label}: the hits alone give the captions`);
    for (const beat of run.timeline.beats) {
      const pace = beat.caption.length / beat.duration;
      assert.ok(pace <= 60, `${run.label}, ${beat.kind}: ${pace.toFixed(1)} characters a second`);
      if (pace > fastest[2]) fastest = [run.label, beat.kind, pace];
    }
    for (const t of restingMoments(run)) {
      const drawn = drawnFor(run, t);
      assert.deepEqual(offCanvas(drawn), [], `${run.label} at ${t.toFixed(2)}`);
      assert.deepEqual(touching(drawn), [], `${run.label} at ${t.toFixed(2)}`);
    }
  }
  assert.deepEqual([fastest[0], fastest[1], fastest[2].toFixed(1)], ['the widest gap', 'practice', '46.4']);
  assert.deepEqual(extremes.map((run) => [run.trace.merged.length, Math.max(...endOf(run).hits.map((hit) => hit.lane)), run.trace.words.sent]), [[3, 2, 36], [3, 1, 24], [5, 1, 42]],
    'five passages, and a third lane for the widest neighbours, clear of the title');
});

test('the further inputs: refuse() turns away hits the captions cannot state truthfully or the canvas has no room for, each limit at its edge', () => {
  fits(second, 'input 2');
  fits(third, 'input 3');
  fits(SENT_42, '42 words sent');
  // Two documents with names of one to six small letters, the first of at most 45 words and the second of at most 14.
  throws(edit(second, (out) => { out.docs.faq = 'Two more words.'; }), '3 documents: the figure has a strip for each of 2');
  throws(edit(second, (out) => { delete out.docs.memo; out.hits.pop(); }), '1 document: the figure has a strip for each of 2');
  throws(edit(second, named('manual', 'manuals')), 'the name "manuals" is not one to six small letters: a longer one runs into its strip');
  throws(edit(second, named('memo', 'Memo')), 'the name "Memo" is not one to six small letters: a longer one runs into its strip');
  throws(edit(second, named('memo', 'memo2')), 'the name "memo2" is not one to six small letters: a longer one runs into its strip');
  throws(edit(second, worded('manual', 46)), 'the manual has 46 words: its strip has room for 45');
  fits(edit(second, worded('memo', 14)), 'a second document of 14 words');
  throws(edit(second, worded('memo', 15)), 'the memo has 15 words: its strip has room for 14, left of the prompts');
  // At most 6 hits, all windows of one size inside their documents, scored in whole hundredths and listed best first.
  throws(edit(second, (out) => { out.hits.push(['manual', 0, 6, 0.5]); }), '7 hits: the hits step draws one every 0.6 s and has room for 6');
  throws(edit(second, hitTo(5, ['memo', 0, 5, 0.52])), 'the hit memo 0 to 5 is not 6 words long like the first: the captions say the documents were cut into windows of 6');
  fits(edit(second, hitTo(5, ['memo', 3, 9, 0.52])), 'the last window that fits the memo');
  throws(edit(second, hitTo(5, ['memo', 6, 12, 0.52])), 'the hit memo 6 to 12 is not inside the memo, which has 11 words');
  throws(edit(second, hitTo(5, ['memo', -3, 3, 0.52])), 'the hit memo -3 to 3 is not inside the memo, which has 11 words');
  fits(edit(third, scoreOf(0, 1)), 'a score of 1');
  throws(edit(third, scoreOf(0, 1.01)), 'the score 1.01 of policy 35 to 45 is not a whole hundredth from 0.01 to 1: the figure writes two decimals');
  fits(edit(third, scoreOf(3, 0.01)), 'a score of 0.01');
  throws(edit(third, scoreOf(3, 0)), 'the score 0 of policy 0 to 10 is not a whole hundredth from 0.01 to 1: the figure writes two decimals');
  throws(edit(third, scoreOf(3, 0.605)), 'the score 0.605 of policy 0 to 10 is not a whole hundredth from 0.01 to 1: the figure writes two decimals');
  fits(edit(second, scoreOf(3, 0.75)), 'listed best first');
  throws(edit(second, scoreOf(3, 0.76)), 'manual 18 to 24 scores no less than the hit before it: a retriever lists its hits best first, and what shipped pastes them in that order');
  throws(edit(third, hitTo(3, ['policy', 35, 45, 0.6])), 'the window policy 35 to 45 is retrieved twice');
  // Neighbours only in the best passage, in the first document, sharing words, on the windows' grid, each word in at
  // most two windows, and the words they share exactly the run the shipped step names.
  throws(edit(third, (out) => { out.hits = [['policy', 0, 10, 0.95], ...out.hits.slice(0, 3)]; }), 'the best passage, policy 0 to 10, holds one window: the captions speak of its neighbours');
  throws(edit(third, hitTo(1, ['policy', 5, 15, 0.79])), "the passage policy 0 to 15 holds more than one window too: the captions call only the best passage's windows neighbours");
  throws(edit(second, (out) => { out.hits = [['memo', 3, 9, 0.9], ['memo', 0, 6, 0.85], ['manual', 9, 15, 0.8], ['manual', 36, 42, 0.7]]; }),
    'the neighbours are in the memo: only the first document has room above its strip for a second lane');
  throws(edit(third, hitTo(2, ['policy', 25, 35, 0.71])), 'the neighbours policy 25 to 35 and policy 35 to 45 share no word: the captions say the windows overlap');
  throws(edit(second, hitTo(5, ['memo', 1, 7, 0.52])), 'the window memo 1 to 7 does not start on a multiple of 3: the captions say the documents were cut into windows of 6 that overlap by 3');
  throws(edit(third, (out) => { out.hits = [['policy', 2, 12, 0.93], ['notice', 0, 10, 0.79], ['policy', 0, 10, 0.71], ['policy', 4, 14, 0.6]]; }),
    'a word is in 3 windows: the captions say each word sent twice is in two');
  throws(edit(second, (out) => { out.hits.splice(0, 1); out.budget = 27; }), 'the words sent twice are not exactly words 12 to 20 of the manual: the captions say they are');
  // What shipped drops one window, with room for what the merged passages need that ends where they do or clears
  // their count, and sends at most 42 words.
  throws(edit(second, (out) => { out.budget = 34.5; }), 'room for 34.5 words is not a whole number of words');
  fits(edit(second, (out) => { out.budget = 35; }), 'room for 35 words');
  throws(edit(second, (out) => { out.budget = 36; }), 'what shipped fits 6 of its 6 windows: the captions say it drops one');
  throws(edit(second, (out) => { out.budget = 29; }), 'what shipped fits 4 of its 6 windows: the captions say it drops one');
  throws(edit(third, (out) => { out.budget = 34; }), 'the merged passages need 35 words, more than the room for 34: the captions say they fit');
  throws(edit(second, (out) => { out.budget = 33; }), 'the budget line at 33 words runs through "27 words", the merged passages\' count: the room must be what they need or clear the count');
  throws(edit(third, (out) => { out.budget = 36; }), 'the budget line at 36 words runs through "35 words", the merged passages\' count: the room must be what they need or clear the count');
  throws(SENT_48, 'what shipped sends 48 words: its row in the prompt has room for 42 and their count');
  // The practice's hit adds a span of its own to the first document, between two others the maximum gap away.
  throws(edit(second, (out) => { out.practice.extra = ['memo', 0, 6, 0.58]; }), "the practice's hit is in the memo: the bridged row is drawn under the first document");
  throws(edit(second, (out) => { out.practice.extra = ['manual', 40, 46, 0.58]; }), "the practice's hit 40 to 46 is not inside the manual, which has 45 words");
  throws(edit(second, (out) => { out.practice.extra[3] = 0.585; }), "the practice's score 0.585 is not a whole hundredth from 0.01 to 1: the figure writes two decimals");
  throws(edit(second, (out) => { out.practice.maxGap = 0; }), 'a gap of 0 words is not a whole number from 1 up: the caption says the spans lie that many words apart');
  throws(edit(second, (out) => { out.practice.maxGap = 2.5; }), 'a gap of 2.5 words is not a whole number from 1 up: the caption says the spans lie that many words apart');
  throws(edit(second, (out) => { out.practice.maxGap = 2; }), "the best bridged passage holds 1 span: the practice's caption says three");
  throws(edit(second, (out) => { out.practice.extra = ['manual', 0, 6, 0.58]; }), "the best bridged passage holds 2 spans: the practice's caption says three");
  throws(edit(second, hitTo(5, ['manual', 0, 6, 0.52])), "the best bridged passage holds 4 spans: the practice's caption says three");
  throws(OWN_SPAN, "the practice's hit 9 to 15 joins another span: the caption counts it as a span of its own");
  throws(edit(second, (out) => { out.practice.maxGap = 4; }), 'the three spans lie 3 and 3 words apart: the caption says 4');
  assert.throws(() => buildTrace(edit(second, (out) => { out.practice.maxGap = -1; })), /max_gap must not be negative/);
  assert.throws(() => buildTrace(edit(second, hitTo(5, ['memo', 6, 6, 0.52]))), /a span from 6 to 6 holds no words/);
});

test('each further input: the windows appear one at a time, best first, each drawn across from its first word to its last, in lanes that keep overlapping ones apart', () => {
  for (const run of alternates) {
    assert.ok(sceneFor(run, beatIn(run, 'intro').start + 3).hits.every((hit) => !hit.shown), run.label);
    let previous = 0;
    let growing = 0;
    for (const t of momentsOf(run.timeline, 'hits')) {
      const at = sceneFor(run, t);
      const shown = at.hits.filter((hit) => hit.shown).length;
      assert.ok(shown >= previous && shown - previous <= 1, `${run.label} at ${t}`);
      assert.deepEqual(at.hits.map((hit) => hit.shown), at.hits.map((hit, index) => index < shown), `${run.label}: in the order of the hits, best first`);
      assert.ok(at.hits.every((hit) => hit.pasted === 0 && hit.settled === 0) && at.twiceMark === 0 && at.merged.every((span) => !span.shown), run.label);
      previous = shown;
      for (const entry of drawnFor(run, t).strokes.filter((item) => item.color === DIM && item.h === BAR_H - 1)) {
        const hit = at.hits.find((item) => close(left(item.start), entry.x) && close(laneY(rowIn(run, item.doc), item.lane) + 0.5, entry.y));
        assert.ok(hit && hit.shown, `${run.label}: a window bar at ${entry.x}, ${entry.y} starts at the first word of a window on show (${t})`);
        assert.ok(entry.w <= (hit.end - hit.start) * WORD_W - 3 + 1e-9, `${run.label}: it never runs past its last word`);
        if (entry.w < (hit.end - hit.start) * WORD_W - 4) growing += 1;
      }
    }
    assert.equal(previous, run.trace.hits.length, run.label);
    assert.ok(growing > 10, `${run.label}: the windows are seen being drawn across`);
    const placed = endOf(run).hits;
    placed.forEach((hit, k) => {
      const crossing = placed.slice(0, k).filter((other) => other.doc === hit.doc && other.start < hit.end && hit.start < other.end);
      let lane = 0;
      while (crossing.some((other) => other.lane === lane)) lane += 1;
      assert.equal(hit.lane, lane, `${run.label}: ${hit.doc} ${hit.start} to ${hit.end} takes the lowest lane no window before it overlaps`);
    });
    const drawn = drawnFor(run, beatIn(run, 'hits').start + beatIn(run, 'hits').duration - 0.01);
    for (const hit of placed) {
      const middle = STRIP_X + (hit.start + hit.end) / 2 * WORD_W;
      assert.equal(drawn.texts.filter((text) => text.text === f2(hit.score) && close(text.x, middle) && close(text.y, laneY(rowIn(run, hit.doc), hit.lane) + 12)).length, 1, `${run.label}: ${hit.doc} ${hit.start} to ${hit.end} with its score`);
    }
  }
  assert.deepEqual(alternates.map((run) => endOf(run).hits.map((hit) => hit.lane)), [[0, 0, 0, 1, 1, 0], [0, 0, 1, 0]]);
});

test('each further input: what shipped marks exactly the words under two windows, each falling, one after another, out of the window that sends it again into its cell, and they shrink away after the merge', () => {
  for (const run of alternates) {
    const end = endOf(run);
    const count = new Map();
    for (const [doc, from, to] of run.data.hits) for (let index = from; index < to; index += 1) count.set(`${doc} ${index}`, (count.get(`${doc} ${index}`) || 0) + 1);
    assert.deepEqual(end.twice.map((word) => `${word.doc} ${word.index}`).sort(), [...count].filter(([, n]) => n === 2).map(([key]) => key).sort(), `${run.label}: the words under two windows`);
    end.twice.forEach((word, i) => {
      const holders = run.data.hits.map((hit, index) => [hit, index]).filter(([hit]) => hit[0] === word.doc && hit[1] <= word.index && word.index < hit[2]);
      assert.equal(end.twiceFrom[i], holders[1][1], `${run.label}: word ${word.index} comes again in the second window that holds it`);
    });
    const shipped = sceneFor(run, beatIn(run, 'shipped').start + 2.6);
    assert.deepEqual([shipped.twiceMark, shipped.lines.shipped], [1, 1], run.label);
    assert.ok(shipped.hits.every((hit) => hit.pasted === 1) && shipped.merged.every((span) => !span.shown), run.label);
    const inStrip = (t) => drawnFor(run, t).rects.filter((rect) => rect.color === RED && rect.y < STRIP_Y[0] + STRIP_H + 1);
    let falling = 0;
    const firstSeen = new Map();
    for (const t of momentsOf(run.timeline, 'shipped', 0.02)) {
      for (const rect of inStrip(t)) {
        const i = end.twice.findIndex((word) => close(STRIP_X + word.index * WORD_W + 1, rect.x));
        assert.ok(i >= 0, `${run.label}: a red square stands over a word sent twice (${t})`);
        const from = laneY(0, end.hits[end.twiceFrom[i]].lane);
        assert.ok(rect.y >= from - 1e-9 && rect.y <= STRIP_Y[0] + 1e-9, `${run.label}: between the window that sends it again and its cell (${t})`);
        if (rect.y < STRIP_Y[0] - 1) falling += 1;
        if (!firstSeen.has(i)) firstSeen.set(i, t);
      }
    }
    assert.ok(falling > 5, `${run.label}: the words are seen falling`);
    assert.deepEqual([...firstSeen.keys()], end.twice.map((word, i) => i), `${run.label}: in the order they are sent again`);
    const times = [...firstSeen.values()];
    for (let k = 1; k < times.length; k += 1) assert.ok(times[k] > times[k - 1] + 0.01, `${run.label}: one after another`);
    const last = beatIn(run, 'shipped');
    assert.deepEqual(inStrip(last.start + last.duration - 0.01).map((rect) => [rect.x, rect.y, rect.h]), end.twice.map((word) => [STRIP_X + word.index * WORD_W + 1, STRIP_Y[0], STRIP_H]), run.label);
    assert.ok(momentsOf(run.timeline, 'result').some((t) => inStrip(t).some((rect) => rect.h > 0 && rect.h < STRIP_H)), `${run.label}: they are seen shrinking`);
    assert.equal(inStrip(run.timeline.duration).length, 0, run.label);
  }
});

test('each further input: the merged spans appear one at a time, the windows of each fall into the merged row by their starts while the span reaches out over each in turn, and each window steps back when its span is drawn', () => {
  for (const run of alternates) {
    const end = endOf(run);
    end.merged.forEach((span, k) => {
      const mine = run.trace.hits.map((hit, index) => ({ ...hit, index })).filter((hit) => hit.span === k).sort((a, b) => a.start - b.start);
      assert.deepEqual(span.ghosts.map((ghost) => [ghost.index, ghost.start, ghost.end]), mine.map((hit) => [hit.index, hit.start, hit.end]), `${run.label}: span ${k}'s windows by their starts`);
    });
    let previous = 0;
    let falling = 0;
    const reaches = end.merged.map(() => null);
    for (const t of momentsOf(run.timeline, 'merge')) {
      const at = sceneFor(run, t);
      const drawn = at.merged.filter((span) => span.shown).length;
      assert.ok(drawn >= previous && drawn - previous <= 1, `${run.label} at ${t}`);
      assert.deepEqual(at.merged.map((span) => span.shown), at.merged.map((span, k) => k < drawn), run.label);
      assert.deepEqual(at.hits.map((hit) => hit.settled), at.hits.map((hit) => (hit.span < drawn ? 1 : 0)), `${run.label}: a window steps back when its span is drawn`);
      previous = drawn;
      at.merged.forEach((span, k) => {
        if (span.reach === null) return;
        assert.ok(span.reach >= span.ghosts[0].end - 1e-9 && span.reach <= span.end + 1e-9, `${run.label}: span ${k} reaches no further than its end`);
        if (reaches[k] !== null) assert.ok(span.reach >= reaches[k] - 1e-9, `${run.label}: span ${k} only grows`);
        reaches[k] = span.reach;
      });
      const ghosts = at.merged.flatMap((span) => span.ghosts.map((ghost) => ({ ...ghost, row: rowIn(run, span.doc), shown: span.shown })));
      for (const entry of drawnFor(run, t).strokes.filter((item) => item.color === GREEN && item.h === BAR_H - 1 && !close(item.y, mergedY(0) + 0.5) && !close(item.y, mergedY(1) + 0.5))) {
        const ghost = ghosts.find((item) => close(left(item.start), entry.x) && close(entry.w, (item.end - item.start) * WORD_W - 3)
          && entry.y > laneY(item.row, item.lane) + 0.5 - 1e-9 && entry.y < mergedY(item.row) + 0.5);
        assert.ok(ghost && ghost.shown, `${run.label}: a window falls from its lane straight down into its merged row (${t})`);
        falling += 1;
      }
    }
    assert.equal(previous, run.trace.merged.length, run.label);
    assert.ok(falling > 5, `${run.label}: the absorbed windows are seen falling`);
    let base = beatIn(run, 'merge').start;                  // the moment the best passage is drawn
    while (!sceneFor(run, base).merged[0].shown) base += 0.01;
    const ends = end.merged[0].ghosts.map((ghost) => ghost.end);
    assert.deepEqual(ends.map((_, j) => sceneFor(run, base + 0.3 * j + 0.55).merged[0].reach), ends.map((_, j) => Math.max(...ends.slice(0, j + 1))),
      `${run.label}: from its first window out to the end of each in turn`);
    assert.deepEqual(end.merged.map((span) => span.reach), end.merged.map((span) => span.end), run.label);
    const bars = drawnFor(run, run.timeline.duration).strokes.filter((item) => item.color === GREEN && item.h === BAR_H - 1 && (close(item.y, mergedY(0) + 0.5) || close(item.y, mergedY(1) + 0.5)));
    assert.deepEqual(bars.map((item) => [item.x, item.y, item.w]), end.merged.map((span) => [left(span.start), mergedY(rowIn(run, span.doc)) + 0.5, (span.end - span.start) * WORD_W - 3]),
      `${run.label}: each merged span over its words, in its document's row`);
  }
});

test('each further input: both prompts are laid out word by word, the budget line slides out to its room, and the one window that does not fit is struck out', () => {
  for (const run of alternates) {
    const { hits: listed, merged, budget, words: counted } = run.trace;
    const end = drawnFor(run, run.timeline.duration);
    let offset = 0;
    const from = listed.map((hit) => { const at = offset; offset += hit.end - hit.start; return at; });
    const shipped = end.strokes.filter((entry) => entry.color === AMBER && close(entry.y, PROMPT.shippedY + 0.5));
    assert.deepEqual(shipped.map((entry) => [micro(entry.x), micro(entry.w)]), listed.map((hit, k) => [micro(px(from[k]) + 0.5), (hit.end - hit.start) * PROMPT.word - 1]),
      `${run.label}: every window end to end, in the order of the hits`);
    const seen = new Set();
    const second = [];
    run.data.hits.forEach(([doc, start, stop], k) => {
      for (let index = start; index < stop; index += 1) {
        if (seen.has(`${doc} ${index}`)) second.push(from[k] + index - start);
        seen.add(`${doc} ${index}`);
      }
    });
    const repeats = end.rects.filter((rect) => rect.color === RED && close(rect.y, PROMPT.shippedY + 1)).map((rect) => Math.round((rect.x - 0.5 - PROMPT.x) / PROMPT.word));
    assert.deepEqual(repeats, second, `${run.label}: the second copies are red`);
    assert.equal(repeats.length, counted.sent - counted.different, run.label);
    let laid = 0;
    const passages = end.strokes.filter((entry) => entry.color === GREEN && close(entry.y, PROMPT.mergedY + 0.5));
    assert.deepEqual(passages.map((entry) => [micro(entry.x), micro(entry.w + 1) / PROMPT.word]),
      merged.map((span) => { const at = laid; laid += span.end - span.start; return [micro(px(at) + 0.5), span.end - span.start]; }), `${run.label}: the merged passages, best first`);
    for (const [kind, color, y, count] of [['shipped', AMBER, PROMPT.shippedY + 0.5, listed.length], ['result', GREEN, PROMPT.mergedY + 0.5, merged.length]]) {
      const firstSeen = [];
      for (const t of momentsOf(run.timeline, kind, 0.02)) {
        drawnFor(run, t).strokes.filter((entry) => entry.color === color && close(entry.y, y)).forEach((entry, k) => { if (firstSeen[k] === undefined) firstSeen[k] = t; });
      }
      assert.equal(firstSeen.length, count, `${run.label} ${kind}`);
      for (let k = 1; k < count; k += 1) assert.ok(firstSeen[k] > firstSeen[k - 1] + 0.1, `${run.label} ${kind}: laid one after another`);
    }
    const line = (t) => drawnFor(run, t).paths.filter((path) => path.kind === 'stroke' && path.color === INK && path.box[1] < PROMPT.shippedY && path.box[3] > PROMPT.mergedY);
    assert.deepEqual(line(run.timeline.duration).map((path) => micro(path.box[0])), [micro(px(budget.words) + 0.5)], run.label);
    assert.ok(momentsOf(run.timeline, 'budget').some((t) => line(t).some((path) => path.box[0] > PROMPT.x + 1 && path.box[0] < px(budget.words) - 1)), `${run.label}: the budget line is seen sliding out`);
    const last = listed[listed.length - 1];
    const struck = end.rects.filter((rect) => rect.color === RED && rect.h === 2);
    assert.deepEqual(struck.map((rect) => [micro(rect.x), micro(rect.w)]), [[micro(px(from[listed.length - 1])), (last.end - last.start) * PROMPT.word]], `${run.label}: the last window, past the room, is struck out`);
    assert.ok(momentsOf(run.timeline, 'budget').some((t) => drawnFor(run, t).rects.some((rect) => rect.color === RED && rect.h === 2 && rect.w > 0 && rect.w < (last.end - last.start) * PROMPT.word - 1)),
      `${run.label}: the strike is seen drawn across`);
  }
});

test('each further input: the practice adds its hit in a free lane, and the bridged passage is drawn across the three spans it joins', () => {
  for (const run of alternates) {
    const [doc, start, stop, score] = run.data.practice.extra;
    const gap = run.data.practice.maxGap;
    const row = rowIn(run, doc);
    const amberIn = (t) => drawnFor(run, t).strokes.filter((entry) => entry.color === AMBER && entry.h === BAR_H - 1 && entry.y < STRIP_Y[0]);
    assert.deepEqual(amberIn(beatIn(run, 'practice').start - 0.01), [], `${run.label}: no hit of the practice before it`);
    const busy = endOf(run).hits.filter((hit) => hit.doc === doc && hit.start < stop && start < hit.end);
    let lane = 0;
    while (busy.some((hit) => hit.lane === lane)) lane += 1;
    assert.deepEqual(amberIn(run.timeline.duration).map((entry) => [entry.x, entry.y, entry.w]), [[left(start), laneY(row, lane) + 0.5, (stop - start) * WORD_W - 3]], run.label);
    const at = (stop + start) / 2;
    assert.equal(drawnFor(run, run.timeline.duration).texts.filter((text) => text.text === f2(score) && close(text.x, STRIP_X + at * WORD_W) && close(text.y, laneY(row, lane) + 12)).length, 1, `${run.label}: with its score`);
    const joined = runsOf([...run.data.hits, run.data.practice.extra], gap).filter((span) => span[0] === doc);
    const bridged = (t) => drawnFor(run, t).strokes.filter((entry) => entry.color === AMBER && close(entry.y, BRIDGE_Y + 0.5));
    assert.deepEqual(bridged(run.timeline.duration).map((entry) => [entry.x, entry.w]), joined.map(([, from, to]) => [left(from), (to - from) * WORD_W - 3]), run.label);
    const [outer] = runsOf([...run.data.hits, run.data.practice.extra], gap);
    assert.ok(momentsOf(run.timeline, 'practice').some((t) => bridged(t).some((entry) => entry.x === left(outer[1]) && entry.w > 0 && entry.w < (outer[2] - outer[1]) * WORD_W - 4)), `${run.label}: it is seen reaching across the gaps`);
    const inner = runsOf([...run.data.hits, run.data.practice.extra]).filter((span) => span[0] === doc && span[1] >= outer[1] && span[2] <= outer[2]).sort((a, b) => a[1] - b[1]);
    assert.deepEqual([inner.length, inner.slice(1).map((span, k) => span[1] - inner[k][2]), inner.some((span) => span[1] === start && span[2] === stop)], [3, [gap, gap], true], run.label);
  }
});

test('each further input: the summary lines are written in the order of the steps, and the final scene holds the windows, the merged spans, the counts and the practice line', () => {
  alternates.forEach((run, which) => {
    const order = ['shipped', 'merged', 'budget', 'practice'];
    for (let t = 0; t <= run.timeline.duration; t += 0.05) {
      const { lines } = sceneFor(run, t);
      for (let index = 1; index < order.length; index += 1) {
        if (lines[order[index]] > 0) assert.equal(lines[order[index - 1]], 1, `${run.label}: ${order[index]} follows ${order[index - 1]} at ${t}`);
      }
    }
    const end = endOf(run);
    assert.equal(end.finished, true);
    assert.deepEqual(end.docs.map((doc) => [doc.name, doc.words, doc.shown]), Object.entries(run.data.docs).map(([name, text]) => [name, text.trim().split(/\s+/).length, 1]), run.label);
    assert.ok(end.hits.every((hit) => hit.shown && hit.settled === 1) && end.merged.every((span) => span.shown && span.reach === span.end), run.label);
    assert.deepEqual([end.lines, end.twiceMark], [{ shipped: 1, merged: 1, budget: 1, practice: 1 }, 0], run.label);
    assert.deepEqual(linesIn(drawnFor(run, run.timeline.duration), LINES[which + 1]), LINES[which + 1].map(() => 1), run.label);
    const drawn = drawnFor(run, run.timeline.duration);
    end.docs.forEach((doc, row) => {
      assert.equal(drawn.rects.filter((rect) => rect.color === CELL_LINE && rect.y === STRIP_Y[row]).length, doc.words, `${run.label}: the ${doc.name}'s strip has a cell for each word`);
      assert.deepEqual(drawn.texts.filter((item) => item.color === DIM && item.y === STRIP_Y[row] + STRIP_H + 14).map((item) => [item.text, item.x]),
        Array.from({ length: Math.floor(doc.words / 4) + 1 }, (_, k) => [String(4 * k), STRIP_X + 4 * k * WORD_W]), `${run.label}: and a number under every fourth word`);
    });
  });
});

test('each further input: every sampled moment is consistent', () => {
  for (const run of alternates) {
    const sizes = [run.trace.hits.length, run.trace.merged.length, 2, run.trace.words.sent - run.trace.words.different];
    for (let t = 0; t <= run.timeline.duration; t += 0.2) {
      const at = sceneFor(run, t);
      assert.equal(at.caption, at.t >= run.timeline.duration ? run.timeline.beats[6].caption : run.timeline.beats.find((beat) => at.t < beat.start + beat.duration).caption, `${run.label} at ${t}`);
      assert.deepEqual([at.hits.length, at.merged.length, at.docs.length, at.twice.length], sizes, `${run.label} at ${t}`);
      for (const value of [at.twiceMark, at.clear, ...at.drops, ...Object.values(at.lines), ...at.hits.map((hit) => hit.pasted), ...at.hits.map((hit) => hit.grow),
        ...at.docs.map((doc) => doc.shown), at.extra.grow, at.bridge.grow, at.prompt.budget, at.prompt.strike]) assert.ok(value >= 0 && value <= 1, `${run.label} at ${t}`);
      for (const span of at.merged) if (span.shown) assert.ok(at.hits.every((hit) => hit.shown), `${run.label}: a span is drawn only after all the windows`);
    }
  }
});

test("the layout detectors, proven on made-up texts, find nothing in the lesson's own frames at the end of every step", () => {
  const made = (texts) => ({ texts: texts.map(([text, x, y, align = 'left']) => ({ text, x, y, align, font: '10.5px mono', alpha: 1, color: INK })) });
  assert.deepEqual(touching(made([['abc', 10, 20], ['def', 25, 20]])), ['abc / def']);
  assert.deepEqual(touching(made([['abc', 10, 20], ['def', 31, 20]])), []);
  assert.deepEqual(touching(made([['abc', 10, 20], ['def', 10, 31]])), []);
  assert.deepEqual(touching(made([['abc', 40, 20, 'center'], ['def', 45, 20]])), ['abc / def']);
  assert.deepEqual(touching(made([['abc', 40, 20, 'center'], ['def', 50, 20]])), []);
  assert.deepEqual(offCanvas(made([['abc', W - 10, 20]])), ['abc']);
  assert.deepEqual(offCanvas(made([['abc', 2, 20]])), []);
  for (const t of restingMoments(lessonRun)) {
    const drawn = drawnFor(lessonRun, t);
    assert.deepEqual(offCanvas(drawn), [], `at ${t}`);
    assert.deepEqual(touching(drawn), [], `at ${t}`);
  }
});

test('each further input: at the end of every step no text touches another and every text is on the canvas', () => {
  for (const run of alternates) {
    for (const t of restingMoments(run)) {
      const drawn = drawnFor(run, t);
      assert.deepEqual(offCanvas(drawn), [], `${run.label} at ${t}`);
      assert.deepEqual(touching(drawn), [], `${run.label} at ${t}`);
    }
  }
});
