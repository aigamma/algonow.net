// The lesson animation must replay the real retrieval step: its trace is
// compared with the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import { near, micro, frame, momentsOf } from './helpers/lesson-motion.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, bestHits, sentencesOnly, parentSections, wholeSections, measure, sectionsByTotal, ordinal, W, H, LEFT, RIGHT, TEXT_X, TOP, ROW, HEAD, GAP, WORD, STEP_BOX, STEP_GAP, BRACKET_X, TOTAL, hitBox } from '../scenarios/expand-retrieved-chunks-to-parent-sections/visuals/parentRetrievalModel.js';

const read = (relative) => JSON.parse(fs.readFileSync(new URL(relative, import.meta.url), 'utf8'));
const data = read('../scenarios/expand-retrieved-chunks-to-parent-sections/python/fixtures/help-center.json');
const expected = read('../scenarios/expand-retrieved-chunks-to-parent-sections/python/fixtures/expected-trace.json');
const trace = buildTrace(data);
const timeline = buildTimeline(trace, data);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const { sections, hits, answer, k } = data;

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual(bestHits(hits, k), [['account-security', 1, 0.83], ['reset-password', 3, 0.78], ['reset-password', 0, 0.74], ['billing', 3, 0.52]]);
  assert.deepEqual(bestHits([['a', 0, 0.5], ['b', 0, 0.9], ['c', 0, 0.5]], 3), [['b', 0, 0.9], ['a', 0, 0.5], ['c', 0, 0.5]], 'equal scores keep the order they came in');
  assert.deepEqual(bestHits(hits, 0), []);
  assert.deepEqual(sentencesOnly(hits, sections, k), ['Support staff will never ask for your password.', 'Choose a new password of at least 12 characters.',
    'Go to the sign-in page and choose Forgot password.', 'If the retry fails, sign in and update the card.']);
  assert.deepEqual(parentSections(hits, k), [['account-security', [1]], ['reset-password', [2, 3]], ['billing', [4]]]);
  assert.deepEqual(parentSections(hits, 6), [['account-security', [1, 5]], ['reset-password', [2, 3, 6]], ['billing', [4]]]);
  assert.deepEqual(wholeSections(hits, sections, k), [...sections['account-security'], ...sections['reset-password'], ...sections.billing]);
  assert.deepEqual(measure(sentencesOnly(hits, sections, k), sections, answer), { words: 36, held: 2 });
  assert.deepEqual(measure(wholeSections(hits, sections, k), sections, answer), { words: 89, held: 4 });
  assert.deepEqual(measure([], sections, answer), { words: 0, held: 0 });
  assert.deepEqual(measure(wholeSections(hits, sections, 1), sections, answer).held, 0, 'with one hit, the wrong section');
  assert.deepEqual(sectionsByTotal(hits, k).map(([name, total]) => [name, total.toFixed(2)]), [['reset-password', '1.52'], ['account-security', '0.83'], ['billing', '0.52']]);
  const small = [['a', 0, 0.9], ['b', 0, 0.25], ['b', 1, 0.25], ['c', 0, 0.5]];
  assert.deepEqual(sectionsByTotal(small, 4).map(([name]) => name), ['a', 'c', 'b'], 'equal totals keep the order of their best hit');
  assert.deepEqual(sectionsByTotal(small, 2).map(([name]) => name), ['a', 'c'], 'only the k best hits count');
  assert.deepEqual(hits.map((hit) => hit[2]), [0.78, 0.52, 0.83, 0.41, 0.74, 0.47], 'the input is not changed');
  assert.deepEqual([1, 2, 3, 4, 11, 12, 13, 21, 22].map(ordinal), ['1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st', '22nd']);
});

test('the timeline is a reading pace and complete: no beat under three seconds, a little under half a minute in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['intro', 'hits', 'shipped', 'parents', 'whole', 'practice']);
});

test('captions state the measured results', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['A help center of 3 sections, indexed sentence by sentence: 11 small chunks. The question is: How do I reset my password? The whole answer is the reset-password section, 4 steps',
    'The retriever\'s 4 best hits, by score: 0.83 in account-security; 0.78 and 0.74 in reset-password; and 0.52 in billing',
    'What shipped sent those 4 sentences alone: 36 words, with 2 of the 4 steps of the answer. Steps 2 and 3 are missing',
    'keep every section once, in the order of its best hit: account-security from hit 1; reset-password from hits 2 and 3; and billing from hit 4',
    'Send those sections whole: 11 sentences, 89 words, with 4 of the 4 steps of the answer. The price is 2.5 times the words',
    'Then reset-password, with 1.52, comes before account-security, with 0.83']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('the sections appear one at a time, and then each hit marks its sentence in turn', () => {
  const intro = beatOf('intro');
  let previous = 0;
  for (let t = intro.start; t < intro.start + intro.duration; t += 0.05) {
    const at = scene(t);
    const shown = at.sections.filter((section) => section.shown).length;
    assert.ok(shown >= previous && shown - previous <= 1, `at ${t}`);
    assert.ok(at.hits.every((hit) => hit.alpha === 0), 'no hit yet');
    previous = shown;
  }
  assert.equal(previous, 3);
  const hitBeat = beatOf('hits');
  for (let t = hitBeat.start; t < hitBeat.start + hitBeat.duration; t += 0.05) {
    const at = scene(t);
    const alphas = at.hits.map((hit) => hit.alpha);
    for (let index = 1; index < alphas.length; index += 1) assert.ok(alphas[index - 1] >= alphas[index], `best first at ${t}`);
    for (const hit of at.hits) {
      const sentence = at.sections.find((section) => section.name === hit.section).sentences[hit.index];
      assert.deepEqual([sentence.hitRank, sentence.hitAlpha], [hit.rank, hit.alpha], 'the sentence is marked together with its hit');
    }
    assert.ok(at.sections.every((section) => section.sentences.every((sentence) => sentence.shipped === 0 && sentence.whole === 0)));
  }
  const done = scene(hitBeat.start + hitBeat.duration - 0.01);
  const marked = done.sections.flatMap((section) => section.sentences.filter((sentence) => sentence.hitRank !== null).map((sentence) => [sentence.hitRank, sentence.text]));
  assert.deepEqual(marked.sort((a, b) => a[0] - b[0]).map(([, text]) => text), sentencesOnly(hits, sections, k), 'exactly the four sentences that shipped');
});

test('what shipped marks the four sentences, then each section takes its place and is sent whole', () => {
  const shipped = scene(beatOf('shipped').start + beatOf('shipped').duration - 0.01);
  assert.deepEqual(shipped.sections.flatMap((section) => section.sentences).filter((sentence) => sentence.shipped === 1).length, 4);
  assert.deepEqual([shipped.shipped.words, shipped.shipped.held, shipped.shipped.alpha, shipped.whole.alpha], [36, 2, 1, 0]);
  assert.ok(shipped.sections.every((section) => section.placeAlpha === 0), 'the sections wait for their own step');
  const parents = beatOf('parents');
  for (let t = parents.start; t < parents.start + parents.duration; t += 0.05) {
    const byPlace = [...scene(t).sections].sort((a, b) => a.place - b.place).map((section) => section.placeAlpha);
    for (let index = 1; index < byPlace.length; index += 1) assert.ok(byPlace[index - 1] >= byPlace[index], `in the order of the best hit at ${t}`);
    assert.ok(scene(t).sections.every((section) => section.sentences.every((sentence) => sentence.whole === 0)));
  }
  const placed = scene(parents.start + parents.duration - 0.01);
  assert.deepEqual(placed.sections.map((section) => [section.name, section.place, section.placeAlpha]), [['reset-password', 2, 1], ['account-security', 1, 1], ['billing', 3, 1]]);
  const whole = scene(beatOf('whole').start + beatOf('whole').duration - 0.01);
  assert.equal(whole.sections.flatMap((section) => section.sentences).filter((sentence) => sentence.whole === 1).length, 11);
  assert.deepEqual([whole.whole.sentences, whole.whole.words, whole.whole.held, whole.whole.alpha], [11, 89, 4, 1]);
});

test('the final scene holds the help center, the hits, both counts, and the practice line', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual(end.sections.map((section) => [section.name, section.isAnswer, section.shown, section.sentences.length]), [['reset-password', true, true, 4], ['account-security', false, true, 3], ['billing', false, true, 4]]);
  assert.deepEqual(end.hits.map((hit) => [hit.rank, hit.section, hit.index, hit.score, hit.alpha]), [[1, 'account-security', 1, '0.83', 1], [2, 'reset-password', 3, '0.78', 1], [3, 'reset-password', 0, '0.74', 1], [4, 'billing', 3, '0.52', 1]]);
  assert.deepEqual([end.steps, end.k, end.practice], [4, 4, 1]);
  assert.deepEqual(end.practiceTrace.map((entry) => entry.section), ['reset-password', 'account-security', 'billing']);
  for (const section of end.sections) assert.deepEqual(section.sentences.map((sentence) => sentence.text), sections[section.name], 'the sentences are the help center, word for word');
});

test('every sampled moment is consistent: eleven sentences, values in range, and steps that only add', () => {
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const at = scene(t);
    assert.ok(at.caption.length > 20, `caption at ${t}`);
    const sentences = at.sections.flatMap((section) => section.sentences);
    assert.equal(sentences.length, 11);
    const values = [at.sections.filter((section) => section.shown).length / 3, ...at.hits.map((hit) => hit.alpha), ...sentences.map((sentence) => sentence.shipped),
      at.shipped.alpha, ...at.sections.map((section) => section.placeAlpha), ...sentences.map((sentence) => sentence.whole), at.whole.alpha, at.practice];
    for (const value of values) assert.ok(value >= 0 && value <= 1);
    if (before) values.forEach((value, index) => assert.ok(value >= before[index], `nothing is taken back at ${t}`));
    if (at.sections.some((section) => section.placeAlpha > 0)) assert.equal(at.shipped.alpha, 1, `the sections follow what shipped at ${t}`);
    if (at.practice > 0) assert.equal(at.whole.alpha, 1, `at ${t}`);
    before = values;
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
  for (const needed of ['fillRect', 'fillText', 'strokeRect', 'stroke']) assert.ok(calls.has(needed), needed);
});

// ---------------------------------------------------------------- the motion
// The sections slide in, each hit's outline flies from its line on the left to its sentence, what shipped grows a
// bar of words and fills the steps it holds, each section that is sent gets a bracket down its sentences in its turn,
// the green shade sweeps across the sentences sent whole, and the practice grows each section's total as a bar.
const at = (seconds) => frame(W, H, scene, drawScene, seconds);
const SECTION_TOPS = (() => { let y = TOP; return Object.entries(data.sections).map(([name, sentences]) => { const top = y; y += HEAD + sentences.length * ROW + GAP; return [name, top]; }); })();
const sentenceRow = (name, index) => SECTION_TOPS.find(([section]) => section === name)[1] + HEAD + index * ROW;
const WIDE = W - 28 - TEXT_X + 6;

test('each hit\'s outline flies from its line on the left to its sentence on the right, in the order of the hits', () => {
  for (const hit of trace.hits) {
    const from = hitBox(hit.rank - 1);
    const to = { x: TEXT_X - 6.5, y: sentenceRow(hit.section, hit.index) - 0.5, w: WIDE, h: ROW - 2 };
    let seen = 0;
    let last = -1;
    for (const t of momentsOf(timeline, 'hits')) {
      for (const box of at(t).strokes.filter((entry) => entry.color === '#f0b94b' && !near(entry.x, to.x) && entry.x < to.x)) {
        const share = (box.x - from.x) / (to.x - from.x);
        if (!(near(box.y, from.y + (to.y - from.y) * share, 1e-6) && near(box.w, from.w + (to.w - from.w) * share, 1e-6))) continue;
        assert.ok(share > 0 && share < 1, `the outline of hit ${hit.rank} is between its line and its sentence at ${t}`);
        if (Math.abs(to.y - from.y) > 1) seen += 1;
        last = share;
      }
    }
    assert.ok(seen > 2 || Math.abs(to.y - from.y) <= 1, `the outline of hit ${hit.rank} is seen on its way`);
    const end = at(beatOf('hits').start + beatOf('hits').duration - 0.01).strokes.filter((entry) => entry.color === '#f0b94b' && near(entry.x, to.x) && near(entry.y, to.y));
    assert.equal(end.length, 1, `hit ${hit.rank} outlines its sentence at the end of the step`);
    assert.ok(last <= 1);
  }
});

test('what shipped and the whole sections each grow a bar of words and fill the steps of the answer they hold', () => {
  const end = at(timeline.duration);
  for (const [counts, y0, color] of [[trace.shipped, 240, '#f0b94b'], [trace.whole, 296, '#62d98a']]) {
    const bar = end.rects.find((rect) => near(rect.x, 28) && near(rect.y, y0) && rect.h === 6);
    assert.ok(bar && near(bar.w, counts.words * WORD) && bar.color === color, `${counts.words} words as a bar of ${counts.words * WORD} px`);
    const filled = end.rects.filter((rect) => near(rect.y + rect.h / 2, y0 - 1 + (STEP_BOX - 2) / 2 + 0) && rect.color === color && rect.w === STEP_BOX - 2);
    assert.equal(filled.length, counts.held, `${counts.held} of ${trace.steps} steps are filled`);
    assert.equal(end.strokes.filter((entry) => near(entry.y, y0 - 1.5) && entry.color === color && entry.x < RIGHT).length, trace.steps, 'a box for every step of the answer, in the panel on the left');
  }
  assert.ok(at(beatOf('shipped').start + 0.5).rects.every((rect) => !(near(rect.x, 28) && near(rect.y, 240))), 'no bar before the count is told');
  let before = 0;
  for (const t of momentsOf(timeline, 'whole')) {
    const bar = at(t).rects.find((rect) => near(rect.x, 28) && near(rect.y, 296) && rect.h === 6);
    const w = bar ? bar.w : 0;
    assert.ok(w >= before - 1e-9, `the bar of the whole sections only grows at ${t}`);
    before = w;
  }
});

test('each section that is sent gets a green bracket down its sentences, in its turn, and never across its heading', () => {
  const brackets = (t) => at(t).rects.filter((rect) => near(rect.x, BRACKET_X) && rect.w === 2 && rect.color === '#62d98a').map((rect) => [rect.y, rect.h]);
  const sent = trace.sections.map((entry) => entry.section);
  const tops = sent.map((name) => SECTION_TOPS.find(([section]) => section === name)[1] + HEAD - 1);
  const full = sent.map((name) => data.sections[name].length * ROW - 1);
  assert.deepEqual(brackets(beatOf('parents').start + beatOf('parents').duration - 0.01).sort((a, b) => a[0] - b[0]), tops.map((top, index) => [top, full[index]]).sort((a, b) => a[0] - b[0]));
  let order = [];
  for (const t of momentsOf(timeline, 'parents')) for (const [y] of brackets(t)) { const index = tops.findIndex((top) => near(top, y)); if (!order.includes(index)) order.push(index); }
  assert.deepEqual(order, [0, 1, 2], 'the sections are bracketed in the order they are sent');
  for (const [index, top] of tops.entries()) assert.ok(top > SECTION_TOPS.find(([section]) => section === sent[index])[1] + 12, 'a bracket starts under the heading of its section');
});

test('sent whole, the green shade sweeps across every sentence of the sections that are sent, from the top down', () => {
  const shades = (t) => at(t).rects.filter((rect) => near(rect.x, TEXT_X - 6) && rect.color === '#62d98a' && rect.alpha === 0.18 && rect.h === ROW - 3);
  assert.equal(shades(timeline.duration).filter((rect) => near(rect.w, WIDE)).length, 11, 'all eleven sentences, at full width');
  const mid = shades(beatOf('whole').start + 0.8);
  assert.ok(mid.some((rect) => rect.w > 0 && rect.w < WIDE - 1), 'half way, a shade is still sweeping');
  const sorted = [...mid].sort((a, b) => a.y - b.y);
  for (let index = 1; index < sorted.length; index += 1) assert.ok(sorted[index].w <= sorted[index - 1].w + 1e-9, 'a lower sentence is never further along than one above it');
});

test('the practice grows each section\'s total score as a bar on its heading row, the highest first in the new order', () => {
  const totals = at(timeline.duration).rects.filter((rect) => near(rect.x, TOTAL.x) && rect.h === 6).map((rect) => [rect.y, micro(rect.w)]);
  const want = SECTION_TOPS.map(([name, top]) => [top + 5, micro(Number(trace.practice.find((entry) => entry.section === name).total) * TOTAL.per)]);
  assert.deepEqual(totals.sort((a, b) => a[0] - b[0]), want.sort((a, b) => a[0] - b[0]));
  assert.deepEqual(trace.practice.map((entry) => entry.section), ['reset-password', 'account-security', 'billing'], 'reset-password has the highest total');
  assert.deepEqual(at(beatOf('whole').start + beatOf('whole').duration - 0.01).rects.filter((rect) => near(rect.x, TOTAL.x) && rect.h === 6), []);
});

// @@FURTHER@@
// ---------------------------------------------------------- further inputs

// After each rest the figure replays two further help centers (python/fixtures/alternate-inputs.json), each traced by
// the Python suite (alternate-traces.json). The tests below hold for them, and the lesson's own help center draws as
// published but for one deliberate fix: a box of a step of the answer fills when the context holds that step, where the
// published figure filled the first boxes by count.
import { ROWS_END, MAX_WORDS, MAX_TOTAL } from '../scenarios/expand-retrieved-chunks-to-parent-sections/visuals/parentRetrievalModel.js';
import { motionRecorder } from './helpers/lesson-motion.mjs';

const alternateInputs = read('../scenarios/expand-retrieved-chunks-to-parent-sections/python/fixtures/alternate-inputs.json');
const alternateTraces = read('../scenarios/expand-retrieved-chunks-to-parent-sections/python/fixtures/alternate-traces.json');
// A further input the model turns away fails the tests of the further inputs, not the loading of this suite.
const runOf = (input, name, stored) => {
  let built;
  try { built = buildTrace(input); } catch (error) { return { label: name, data: input, stored, error }; }
  const laid = buildTimeline(built, input);
  return { label: name, data: input, trace: built, stored: stored ?? built, timeline: laid, scene: (seconds) => sceneAt(laid, built, input, seconds) };
};
const alternates = alternateInputs.map((input, index) => runOf(input, `input ${index + 2}`, alternateTraces[index]));
const further = () => alternates.map((run) => { assert.equal(run.error, undefined, `${run.label} is drawn`); return run; });
const lessonRun = runOf(data, "the lesson's own help center", expected);
const beatIn = (run, kind) => run.timeline.beats.find((beat) => beat.kind === kind);
const drawnFor = (run, seconds) => { const out = motionRecorder(W, H); drawScene(out.ctx, run.scene(seconds)); return out; };
const captionsOf = (run) => run.timeline.beats.map((beat) => beat.caption);
const paceOf = (beat) => beat.caption.length / beat.duration;
// Where each section of a help center starts on the right, and the row of each of its sentences.
const topsOf = (input) => { let y = TOP; return Object.entries(input.sections).map(([name, rows]) => { const top = y; y += HEAD + rows.length * ROW + GAP; return [name, top]; }); };
const topOf = (input, name) => topsOf(input).find(([section]) => section === name)[1];
const rowOf = (input, name, index) => topOf(input, name) + HEAD + index * ROW;
const AMBER = '#f0b94b';
const GREEN = '#62d98a';

const FURTHER_CAPTIONS = [
  [
    "A help center of 4 sections, indexed sentence by sentence: 10 small chunks. The question is: How do I track my order? The whole answer is the track-order section, 3 steps.",
    "The retriever's 3 best hits, by score: 0.81 in delivery-times; and 0.79 and 0.72 in track-order. Each hit is one sentence.",
    "What shipped sent those 3 sentences alone: 23 words, with 2 of the 3 steps of the answer. Step 1 is missing.",
    "Now look up the section of each hit, and keep every section once, in the order of its best hit: delivery-times from hit 1; and track-order from hits 2 and 3.",
    "Send those sections whole: 5 sentences, 36 words, with 3 of the 3 steps of the answer. The price is 1.6 times the words.",
    "Practice variation: order the sections by the total score of their hits. Then track-order, with 1.51, comes before delivery-times, with 0.81."
  ],
  [
    "A help center of 4 sections, indexed sentence by sentence: 10 small chunks. The question is: How do I add someone to a channel? The whole answer is the add-members section, 4 steps.",
    "The retriever's 4 best hits, by score: 0.86 in channel-roles; 0.80 in create-channel; and 0.77 and 0.69 in add-members. Each hit is one sentence.",
    "What shipped sent those 4 sentences alone: 25 words, with 2 of the 4 steps of the answer. Steps 1 and 4 are missing.",
    "Now look up the section of each hit, and keep every section once, in the order of its best hit: channel-roles from hit 1; create-channel from hit 2; and add-members from hits 3 and 4.",
    "Send those sections whole: 8 sentences, 52 words, with 4 of the 4 steps of the answer. The price is 2.1 times the words.",
    "Practice variation: order the sections by the total score of their hits. Then add-members, with 1.46, comes before channel-roles, with 0.86."
  ]
];

// The lesson's own captions and finished picture as published, before the further inputs.
const PUBLISHED = [
  "A help center of 3 sections, indexed sentence by sentence: 11 small chunks. The question is: How do I reset my password? The whole answer is the reset-password section, 4 steps.",
  "The retriever's 4 best hits, by score: 0.83 in account-security; 0.78 and 0.74 in reset-password; and 0.52 in billing. Each hit is one sentence.",
  "What shipped sent those 4 sentences alone: 36 words, with 2 of the 4 steps of the answer. Steps 2 and 3 are missing.",
  "Now look up the section of each hit, and keep every section once, in the order of its best hit: account-security from hit 1; reset-password from hits 2 and 3; and billing from hit 4.",
  "Send those sections whole: 11 sentences, 89 words, with 4 of the 4 steps of the answer. The price is 2.5 times the words.",
  "Practice variation: order the sections by the total score of their hits. Then reset-password, with 1.52, comes before account-security, with 0.83."
];
const PUBLISHED_TEXTS = [['match on single sentences, and send the sections they come from', 28, 36, '#e9edf6'],
  ['question: How do I reset my password?', 28, 60, '#e9edf6'],
  ['the help center, one sentence to a chunk', 352, 80, '#9aa5bd'],
  ['reset-password', 352, 104, '#e9edf6'],
  ['the answer: 4 steps', 456.6, 104, '#9aa5bd'],
  ['sent 2nd', 872, 104, '#62d98a'],
  ['hit 3', 352, 124, '#f0b94b'],
  ['Go to the sign-in page and choose Forgot password.', 406, 124, '#e9edf6'],
  ['Enter the email address of your account.', 406, 143, '#e9edf6'],
  ['Open the link in the email within 15 minutes.', 406, 162, '#e9edf6'],
  ['hit 2', 352, 181, '#f0b94b'],
  ['Choose a new password of at least 12 characters.', 406, 181, '#e9edf6'],
  ['account-security', 352, 212, '#e9edf6'],
  ['sent 1st', 872, 212, '#62d98a'],
  ['Turn on two-step sign-in under Settings.', 406, 232, '#e9edf6'],
  ['hit 1', 352, 251, '#f0b94b'],
  ['Support staff will never ask for your password.', 406, 251, '#e9edf6'],
  ['Review your signed-in devices every month.', 406, 270, '#e9edf6'],
  ['billing', 352, 301, '#e9edf6'],
  ['sent 3rd', 872, 301, '#62d98a'],
  ['Invoices are issued on the first day of the month.', 406, 321, '#e9edf6'],
  ['Change the card on file under Billing.', 406, 340, '#e9edf6'],
  ['A failed payment is retried after three days.', 406, 359, '#e9edf6'],
  ['hit 4', 352, 378, '#f0b94b'],
  ['If the retry fails, sign in and update the card.', 406, 378, '#e9edf6'],
  ['the 4 best hits', 28, 80, '#9aa5bd'],
  ['1  0.83  account-security [1]', 28, 104, '#e9edf6'],
  ['2  0.78  reset-password [3]', 28, 126, '#e9edf6'],
  ['3  0.74  reset-password [0]', 28, 148, '#e9edf6'],
  ['4  0.52  billing [3]', 28, 170, '#e9edf6'],
  ['what shipped: 4 sentences alone', 28, 216, '#f0b94b'],
  ['36 words, 2 of 4 steps of the answer', 28, 234, '#f0b94b'],
  ['their sections: 11 sentences', 28, 272, '#62d98a'],
  ['89 words, 4 of 4 steps of the answer', 28, 290, '#62d98a'],
  ['practice: order by total score', 28, 328, '#f0b94b'],
  ['reset-password 1.52, account-security 0.83', 28, 346, '#f0b94b'],
  ['a sentence the retriever hit', 58, 447, '#9aa5bd'],
  ['a sentence sent with its whole section', 382, 447, '#9aa5bd'],
  ['a small chunk is good for matching, and too small for answering', 28, 470, '#9aa5bd']];
const PUBLISHED_RECTS = [[0, 0, 900, 486, '#0d1119', 1], [600, 97, 182.4, 6, '#f0b94b', 1], [400, 112, 472, 16, '#62d98a', 0.18], [400, 131, 472, 16, '#62d98a', 0.18], [400, 150, 472, 16, '#62d98a', 0.18], [400, 169, 472, 16, '#62d98a', 0.18], [394, 111, 2, 75, '#62d98a', 1], [600, 205, 99.6, 6, '#f0b94b', 1], [400, 220, 472, 16, '#62d98a', 0.18], [400, 239, 472, 16, '#62d98a', 0.18], [400, 258, 472, 16, '#62d98a', 0.18], [394, 219, 2, 56, '#62d98a', 1], [600, 294, 62.4, 6, '#f0b94b', 1], [400, 309, 472, 16, '#62d98a', 0.18], [400, 328, 472, 16, '#62d98a', 0.18], [400, 347, 472, 16, '#62d98a', 0.18], [400, 366, 472, 16, '#62d98a', 0.18], [394, 308, 2, 75, '#62d98a', 1], [28, 240, 90, 6, '#f0b94b', 1], [279, 239, 8, 8, '#f0b94b', 1], [295, 239, 8, 8, '#f0b94b', 1], [28, 296, 222.5, 6, '#62d98a', 1], [279, 295, 8, 8, '#62d98a', 1], [295, 295, 8, 8, '#62d98a', 1], [311, 295, 8, 8, '#62d98a', 1], [327, 295, 8, 8, '#62d98a', 1], [352, 436, 22, 13, '#62d98a', 0.18]];
const PUBLISHED_STROKES = [[399.5, 111.5, 472, 17, '#f0b94b'], [399.5, 168.5, 472, 17, '#f0b94b'], [399.5, 238.5, 472, 17, '#f0b94b'], [399.5, 365.5, 472, 17, '#f0b94b'], [278.5, 238.5, 9, 9, '#f0b94b'], [294.5, 238.5, 9, 9, '#f0b94b'], [310.5, 238.5, 9, 9, '#f0b94b'], [326.5, 238.5, 9, 9, '#f0b94b'], [278.5, 294.5, 9, 9, '#62d98a'], [294.5, 294.5, 9, 9, '#62d98a'], [310.5, 294.5, 9, 9, '#62d98a'], [326.5, 294.5, 9, 9, '#62d98a'], [28.5, 436.5, 21, 12, '#f0b94b']];

test('the further inputs replay what the Python solution does, and every caption is pinned', () => {
  assert.equal(alternates.length, 2);
  for (const run of further()) {
    assert.deepEqual(run.trace, run.stored, `${run.label}: the trace is Python's`);
    // Everything again without the lesson's functions: the k best hits by score, equal scores in the order they came
    // in; the sections in the order of their first hit; the words between spaces; the steps of the answer each context
    // holds; and the totals of the practice, highest first.
    const { sections: rows, answer: wanted, k: many } = run.data;
    const best = run.data.hits.map((hit, place) => [hit, place]).sort((a, b) => b[0][2] - a[0][2] || a[1] - b[1]).slice(0, many).map(([hit]) => hit);
    assert.deepEqual(run.trace.hits.map((hit) => [hit.section, hit.index, Number(hit.score)]), best, `${run.label}: the best hits`);
    const order = [...new Set(best.map(([name]) => name))];
    assert.deepEqual(run.trace.sections.map((entry) => [entry.section, entry.ranks, entry.sentences]),
      order.map((name) => [name, best.flatMap(([other], place) => (other === name ? [place + 1] : [])), rows[name].length]), `${run.label}: the sections`);
    const alone = best.map(([name, index]) => rows[name][index]);
    const whole = order.flatMap((name) => rows[name]);
    const count = (texts) => texts.reduce((sum, text) => sum + text.split(' ').length, 0);
    const held = (texts) => rows[wanted].filter((text) => texts.includes(text)).length;
    assert.deepEqual(run.trace.shipped, { sentences: alone.length, words: count(alone), held: held(alone) }, `${run.label}: what shipped`);
    assert.deepEqual(run.trace.whole, { sentences: whole.length, words: count(whole), held: held(whole) }, `${run.label}: the sections sent whole`);
    const totals = order.map((name) => [name, best.filter(([other]) => other === name).reduce((sum, [, , score]) => sum + score, 0)]);
    assert.deepEqual(run.trace.practice, [...totals].sort((a, b) => b[1] - a[1]).map(([name, total]) => ({ section: name, total: total.toFixed(2) })), `${run.label}: the practice`);
  }
  assert.deepEqual(further().map(captionsOf), FURTHER_CAPTIONS);
});

test("the further inputs leave the lesson's own help center as published, but for the boxes of what shipped, which now fill for steps 1 and 4, the steps it holds", () => {
  assert.equal(lessonRun.error, undefined);
  assert.deepEqual(captionsOf(lessonRun), PUBLISHED);
  const round = (value) => Math.round(value * 100) / 100;
  const end = drawnFor(lessonRun, lessonRun.timeline.duration);
  assert.deepEqual(end.texts.map((item) => [item.text, round(item.x), round(item.y), item.color]), PUBLISHED_TEXTS);
  assert.deepEqual(end.strokes.map((item) => [round(item.x), round(item.y), round(item.w), round(item.h), item.color]), PUBLISHED_STROKES);
  // The one deliberate change: the published figure filled the boxes of steps 1 and 2, by count, while its caption says
  // steps 2 and 3 are missing. What shipped holds steps 1 and 4, and now their boxes fill.
  const fixed = PUBLISHED_RECTS.map((rect) => (rect[0] === 295 && rect[1] === 239 ? [327, 239, 8, 8, AMBER, 1] : rect));
  assert.notDeepEqual(fixed, PUBLISHED_RECTS);
  assert.deepEqual(end.rects.map((item) => [round(item.x), round(item.y), round(item.w), round(item.h), item.color, round(item.alpha)]), fixed);
  const last = lessonRun.scene(lessonRun.timeline.duration);
  assert.deepEqual([last.shipped.filled, last.whole.filled], [[true, false, false, true], [true, true, true, true]]);
});

test("the further inputs differ from the lesson's help center: each of ten features differs in at least one of them", () => {
  const features = (run) => {
    const names = Object.keys(run.data.sections);
    const sent = run.trace.sections.map((entry) => entry.section);
    const heldSteps = run.trace.hits.filter((hit) => hit.section === run.trace.answer).map((hit) => hit.index + 1);
    return {
      sections: names.length,
      sent: sent.length,
      answerInFile: names.indexOf(run.trace.answer) + 1,
      k: run.trace.k,
      steps: run.trace.steps,
      missing: Array.from({ length: run.trace.steps }, (_, step) => step + 1).filter((step) => !heldSteps.includes(step)).join(', '),
      answerByBestHit: sent.indexOf(run.trace.answer) + 1,
      wholeIsAll: run.trace.whole.sentences === Object.values(run.data.sections).flat().length,
      practiceLength: run.trace.practice.length,
      price: (run.trace.whole.words / run.trace.shipped.words).toFixed(1),
    };
  };
  const own = features(lessonRun);
  const others = further().map(features);
  assert.deepEqual(own, { sections: 3, sent: 3, answerInFile: 1, k: 4, steps: 4, missing: '2, 3', answerByBestHit: 2, wholeIsAll: true, practiceLength: 3, price: '2.5' });
  assert.deepEqual(others, [
    { sections: 4, sent: 2, answerInFile: 2, k: 3, steps: 3, missing: '1', answerByBestHit: 2, wholeIsAll: false, practiceLength: 2, price: '1.6' },
    { sections: 4, sent: 3, answerInFile: 4, k: 4, steps: 4, missing: '1, 4', answerByBestHit: 3, wholeIsAll: false, practiceLength: 3, price: '2.1' },
  ]);
  for (const key of Object.keys(own)) assert.ok(others.some((each) => each[key] !== own[key]), `a further input differs in ${key}`);
});

const changed = (input, edit) => { const out = structuredClone(input); edit(out); return out; };
const updated = (input, fields) => changed(input, (out) => Object.assign(out, structuredClone(fields)));
const renamed = (input, from, to) => changed(input, (out) => {
  out.sections = Object.fromEntries(Object.entries(out.sections).map(([name, rows]) => [name === from ? to : name, rows]));
  out.hits = out.hits.map(([name, index, score]) => [name === from ? to : name, index, score]);
  if (out.answer === from) out.answer = to;
});
const sentence = (input, name, index, text) => changed(input, (out) => { out.sections[name][index] = text; });
const more = (input, name, texts) => changed(input, (out) => { out.sections[name].push(...texts); });
const scored = (input, scores) => changed(input, (out) => { out.hits = out.hits.map(([name, index], place) => [name, index, scores[place]]); });
const [second, third] = alternateInputs;
// Two sections: what the second help center sends, without the two sections it never sends.
const TWO = {
  sections: { 'track-order': [...second.sections['track-order']], 'delivery-times': [...second.sections['delivery-times']] },
  question: second.question, answer: 'track-order',
  hits: [['track-order', 2, 0.72], ['delivery-times', 1, 0.81], ['track-order', 1, 0.79], ['track-order', 0, 0.58]], k: 3,
};
const FIVES = ['Orders ship on weekdays only.', 'Rural areas can take longer.', 'Holidays add a day more.', 'Heavy boxes travel by freight.',
  'We email when it leaves.', 'Signatures are needed for jewelry.', 'Lockers hold parcels for days.', 'Couriers try three times each.',
  'Weekend delivery costs a little.', 'Some islands need extra days.'];
const EIGHTS = ['Orders placed by noon ship the same day.', 'Orders placed after noon ship the next day.', 'Holidays can add a day or two now.',
  'Heavy boxes travel by freight and take longer.', 'Couriers try three times before it goes back.',
  'Weekend delivery costs a little more than usual.', 'Some islands need two or three extra days.'];
const SIXTY_FOUR = 'Gift cards never expire, and what is left on a card stays there.';
const SIXTY_FIVE = "Gift cards never expire, and what's left on a card stays with it.";
const QUESTION_60 = 'How do I follow my order on its way here from the warehouse?';
const GIFT = updated(second, { answer: 'gift-cards', question: 'How do I check a gift card balance?',
  hits: [['gift-cards', 1, 0.88], ['track-order', 1, 0.79], ['track-order', 2, 0.72], ['returns', 0, 0.64]] });
const TWENTY = sentence(TWO, 'track-order', 2, 'Turn on alerts for updates.');
// The same cases as the Python suite's limits test, in the same order.
const LIMIT_CASES = [
  ['one section', updated(TWO, { sections: { 'track-order': TWO.sections['track-order'] } })],
  ['two sections', TWO],
  ['four sections, two of them never hit', second],
  ['five sections', changed(third, (out) => { out.sections.billing = ['Pay by card under Billing.']; })],
  ['a name of sixteen letters', renamed(second, 'delivery-times', 'delivery-windows')],
  ['a name of seventeen letters', renamed(second, 'delivery-times', 'delivery-schedule')],
  ['a name with a capital', renamed(second, 'returns', 'Returns')],
  ['a name with an underscore', renamed(second, 'gift-cards', 'gift_cards')],
  ['a name that ends in a hyphen', renamed(second, 'gift-cards', 'gift-')],
  ['a sentence of 64 characters', sentence(second, 'gift-cards', 0, SIXTY_FOUR)],
  ['a sentence of 65 characters', sentence(second, 'gift-cards', 0, SIXTY_FIVE)],
  ['a section of no sentences', changed(second, (out) => { out.sections['gift-cards'] = []; })],
  ['two spaces between words', sentence(second, 'gift-cards', 0, 'Gift cards  never expire.')],
  ['a letter outside printable ASCII', sentence(second, 'gift-cards', 0, 'Gift cards never expire, caf\u00e9 or not.')],
  ['a sentence in two sections', sentence(second, 'gift-cards', 1, 'Select Track to see where it is.')],
  ['two sections of fourteen sentences, ending at 410 px', more(TWO, 'delivery-times', FIVES.slice(0, 9))],
  ['two sections of fifteen sentences, ending at 429 px', more(TWO, 'delivery-times', FIVES.slice(0, 10))],
  ['four sections of eleven sentences, ending at 417 px', more(third, 'notifications', ['Snooze alerts for an hour.'])],
  ['a question of 60 characters', updated(second, { question: QUESTION_60 })],
  ['a question of 61 characters', updated(second, { question: `${QUESTION_60.slice(0, -1)}s?` })],
  ['a question without its question mark', updated(second, { question: 'How do I track my order' })],
  ['a question in small letters', updated(second, { question: 'how do I track my order?' })],
  ['an answer that is not a section', updated(second, { answer: 'tracking' })],
  ['an answer of two steps', GIFT],
  ['an answer of one step', updated(TWO, { sections: { 'track-order': TWO.sections['track-order'], 'delivery-times': ['Express orders placed by noon ship that day.'] },
    answer: 'delivery-times', hits: [['track-order', 2, 0.72], ['delivery-times', 0, 0.81], ['track-order', 1, 0.79]] })],
  ['an answer of five steps', more(TWO, 'track-order', ['Choose Details to see each scan.', 'Ask the courier if it stops moving.'])],
  ['k = 2', updated(second, { k: 2 })],
  ['k = 5', updated(third, { k: 5 })],
  ['as many hits as k', updated(second, { hits: [['track-order', 2, 0.72], ['delivery-times', 1, 0.81], ['track-order', 1, 0.79]] })],
  ['fewer hits than k', updated(second, { hits: [['track-order', 2, 0.72], ['delivery-times', 1, 0.81]] })],
  ['a hit on a section that is not there', changed(second, (out) => { out.hits.push(['shipping', 0, 0.2]); })],
  ['a hit past the last sentence of its section', changed(second, (out) => { out.hits.push(['gift-cards', 2, 0.2]); })],
  ['scores of 0.99 and 0.01', scored(second, [0.4, 0.5, 0.99, 0.01, 0.98, 0.3])],
  ['a score of three decimals', scored(second, [0.64, 0.72, 0.815, 0.31, 0.79, 0.58])],
  ['a score of 1', scored(second, [0.64, 0.72, 1.0, 0.31, 0.79, 0.58])],
  ['a score of 0', scored(second, [0.64, 0.72, 0.81, 0, 0.79, 0.58])],
  ['a score given as text', scored(second, [0.64, 0.72, '0.81', 0.31, 0.79, 0.58])],
  ['a sentence hit twice', changed(second, (out) => { out.hits.push(['track-order', 1, 0.2]); })],
  ['two hits that score the same', scored(second, [0.58, 0.72, 0.81, 0.31, 0.79, 0.58])],
  ['what shipped holds both steps of the answer', updated(GIFT, { hits: [['track-order', 1, 0.9], ['gift-cards', 0, 0.8], ['gift-cards', 1, 0.7], ['returns', 0, 0.64]] })],
  ['an answer whose section is never hit', updated(second, { answer: 'returns', question: 'How do I return an order?' })],
  ['whole sections of 96 words', more(TWO, 'delivery-times', [...EIGHTS, 'Tracking updates every hour.'])],
  ['whole sections of 97 words', more(TWO, 'delivery-times', [...EIGHTS, 'Tracking updates every single hour.'])],
  ['a price of 44 words over 20, 2.2', more(TWENTY, 'delivery-times', ['Rural areas can take one more day.', 'Tracking updates every hour.'])],
  ['a price of 45 words over 20, 2.25, halfway', more(TWENTY, 'delivery-times', ['Rural areas can take one more day.', FIVES[0]])],
  ['the best hits all on the answer', scored(updated(third, { k: 3 }), [0.58, 0.3, 0.1, 0.6, 0.2, 0.55, 0.25])],
  ['the first by total, first by its best hit too', scored(data, [0.78, 0.52, 0.83, 0.41, 0.74, 0.80])],
  ['totals of 0.2 + 0.1 and 0.3, both written 0.30', scored(TWO, [0.1, 0.3, 0.2, 0.05])],
  ['a total of 1.75', scored(TWO, [0.86, 0.9, 0.89, 0.58])],
  ['a total of 1.76', scored(TWO, [0.87, 0.9, 0.89, 0.58])],
];
// Each case the model turns away, with its reason word for word; every other case fits.
const REFUSALS = {
  "one section": "it has 1 section: the figure draws two to four, which enter one after another while the intro lasts, and the practice compares two",
  "five sections": "it has 5 sections: the figure draws two to four, which enter one after another while the intro lasts, and the practice compares two",
  "a name of seventeen letters": "the section \"delivery-schedule\" is not a name of up to sixteen small letters joined by hyphens: the heading of the answer writes \"the answer\" after its name, before the totals at 600 px",
  "a name with a capital": "the section \"Returns\" is not a name of up to sixteen small letters joined by hyphens: the heading of the answer writes \"the answer\" after its name, before the totals at 600 px",
  "a name with an underscore": "the section \"gift_cards\" is not a name of up to sixteen small letters joined by hyphens: the heading of the answer writes \"the answer\" after its name, before the totals at 600 px",
  "a name that ends in a hyphen": "the section \"gift-\" is not a name of up to sixteen small letters joined by hyphens: the heading of the answer writes \"the answer\" after its name, before the totals at 600 px",
  "a sentence of 65 characters": "the section gift-cards needs one sentence or more, each of up to 64 printable characters with single spaces between its words: a sentence is written from 406 px, inside its outline, and its words are counted between spaces",
  "a section of no sentences": "the section gift-cards needs one sentence or more, each of up to 64 printable characters with single spaces between its words: a sentence is written from 406 px, inside its outline, and its words are counted between spaces",
  "two spaces between words": "the section gift-cards needs one sentence or more, each of up to 64 printable characters with single spaces between its words: a sentence is written from 406 px, inside its outline, and its words are counted between spaces",
  "a letter outside printable ASCII": "the section gift-cards needs one sentence or more, each of up to 64 printable characters with single spaces between its words: a sentence is written from 406 px, inside its outline, and its words are counted between spaces",
  "a sentence in two sections": "the sentence \"Select Track to see where it is.\" is in the help center twice: the steps of the answer that a context holds are counted by their text",
  "two sections of fifteen sentences, ending at 429 px": "its 2 sections and 15 sentences end at 429 px: the help center must end by 410 px, above the line of the key",
  "four sections of eleven sentences, ending at 417 px": "its 4 sections and 11 sentences end at 417 px: the help center must end by 410 px, above the line of the key",
  "a question of 61 characters": "the question \"How do I follow my order on its way here from the warehouses?\" is not one of up to 60 characters that starts with a capital and ends with a question mark: the intro writes it in its sentence",
  "a question without its question mark": "the question \"How do I track my order\" is not one of up to 60 characters that starts with a capital and ends with a question mark: the intro writes it in its sentence",
  "a question in small letters": "the question \"how do I track my order?\" is not one of up to 60 characters that starts with a capital and ends with a question mark: the intro writes it in its sentence",
  "an answer that is not a section": "the answer \"tracking\" is not one of the sections",
  "an answer of one step": "the answer, delivery-times, has 1 step: the figure draws two to four boxes for its steps",
  "an answer of five steps": "the answer, track-order, has 5 steps: the figure draws two to four boxes for its steps",
  "k = 2": "k is 2: the step of the hits has time for four outlines to fly to their sentences, and the practice needs three hits, two of them on one section",
  "k = 5": "k is 5: the step of the hits has time for four outlines to fly to their sentences, and the practice needs three hits, two of them on one section",
  "fewer hits than k": "there are 2 hits for the 3 best",
  "a hit on a section that is not there": "the hit [\"shipping\",0,0.2] is not a section, the number of one of its sentences, and a score",
  "a hit past the last sentence of its section": "the hit [\"gift-cards\",2,0.2] is not a section, the number of one of its sentences, and a score",
  "a score of three decimals": "the score 0.815 is not a number of two decimals from 0.01 to 0.99: the hits write their scores to two places, and the practice adds them up",
  "a score of 1": "the score 1 is not a number of two decimals from 0.01 to 0.99: the hits write their scores to two places, and the practice adds them up",
  "a score of 0": "the score 0 is not a number of two decimals from 0.01 to 0.99: the hits write their scores to two places, and the practice adds them up",
  "a score given as text": "the score \"0.81\" is not a number of two decimals from 0.01 to 0.99: the hits write their scores to two places, and the practice adds them up",
  "a sentence hit twice": "sentence 1 of track-order is hit twice: what shipped would send it twice, where each hit is one sentence",
  "two hits that score the same": "two hits score 0.58: the best hits are ranked by score, and equal scores would be ranked by the order they came in",
  "what shipped holds both steps of the answer": "what shipped holds both steps of the answer: the caption names the steps it is missing",
  "an answer whose section is never hit": "the sections sent hold 0 of the 3 steps of the answer: the captions say the sections hold all of it",
  "whole sections of 97 words": "the sections sent whole have 97 words: as a bar of 2.5 px a word from 28 px, more than 96 end past 268 px, less than 10 px before the boxes of the steps at 278 px",
  "a price of 45 words over 20, 2.25, halfway": "the price, 45 words over 20, is 2.25, halfway between two tenths, where JavaScript's toFixed and Python's format can round it apart",
  "the best hits all on the answer": "the 3 best hits all come from add-members: the practice compares two sections",
  "the first by total, first by its best hit too": "ordered by total score, account-security (1.63) comes before reset-password (1.52), as it does by its best hit: the practice tells of a section that moves ahead",
  "totals of 0.2 + 0.1 and 0.3, both written 0.30": "ordered by total score, track-order and delivery-times both have 0.30: the practice says one comes before the other",
  "a total of 1.76": "the total of track-order is 1.76: as a bar of 120 px a point from 600 px, more than 1.75 ends past 810 px, less than 10 px before the label that says where it is sent",
};

test('the further inputs: refuseInput() and refuse() turn away a help center the figure cannot draw truthfully, each limit beside one that fits at its edge', () => {
  const labels = LIMIT_CASES.map(([label]) => label);
  assert.equal(new Set(labels).size, labels.length, 'every case has a label of its own');
  assert.ok(Object.keys(REFUSALS).every((label) => labels.includes(label)), 'every refusal is a case');
  assert.deepEqual([LIMIT_CASES.length, LIMIT_CASES.filter(([label]) => !(label in REFUSALS)).length], [50, 12]);
  assert.deepEqual([SIXTY_FOUR.length, SIXTY_FIVE.length, QUESTION_60.length], [64, 65, 60], 'the cases are as long as their labels say');
  for (const [label, input] of LIMIT_CASES) {
    if (label in REFUSALS) {
      assert.throws(() => buildTrace(input), (error) => error.message === `this help center cannot be drawn truthfully: ${REFUSALS[label]}`, label);
      continue;
    }
    const run = runOf(input, label);
    assert.equal(run.error, undefined, `${label} fits`);
    for (const beat of run.timeline.beats) assert.ok(paceOf(beat) <= 60, `${label}: ${beat.kind} reads at ${paceOf(beat).toFixed(1)} characters a second`);
  }
  // What the edges stand on: JavaScript writes 45 words over 20 as 2.3, where Python's format writes 2.2; and 0.2 + 0.1
  // adds up to more than 0.3, while both are written 0.30.
  assert.deepEqual([(45 / 20).toFixed(1), (44 / 20).toFixed(1)], ['2.3', '2.2']);
  assert.ok(0.2 + 0.1 > 0.3 && (0.2 + 0.1).toFixed(2) === '0.30');
  assert.deepEqual([ROWS_END, MAX_WORDS, MAX_TOTAL], [410, 96, 1.75]);
});

// The widest help center the limits allow, drawn: three sections of sixteen letters, twelve sentences of 64 characters
// and eight words each (96 words in all), a question of 60 characters, and a total of 1.75 beside "sent 2nd".
const widestRun = runOf({
  sections: Object.fromEntries(['password-recover', 'account-security', 'billing-overview'].map((name, s) => [name,
    [0, 1, 2, 3].map((r) => `Rows${s + 1}${String(r).padStart(2, '0')} ${'abcdefg '.repeat(6)}abcdefgh`)])),
  question: QUESTION_60, answer: 'password-recover', k: 4,
  hits: [['password-recover', 0, 0.99], ['account-security', 1, 0.88], ['account-security', 2, 0.87], ['billing-overview', 3, 0.86], ['password-recover', 2, 0.5]],
}, 'the widest help center');

test("each further input: its timeline is the lesson's, every caption is read at sixty characters a second or less and so are the widest the limits allow, and every text is on the canvas and clear of the others when a step rests", () => {
  const shape = (run) => run.timeline.beats.map((beat) => [beat.kind, beat.start, beat.duration]);
  for (const run of further()) {
    assert.deepEqual(shape(run), shape(lessonRun), run.label);
    for (const beat of run.timeline.beats) assert.ok(paceOf(beat) <= 60, `${run.label}: ${beat.kind} at ${paceOf(beat).toFixed(1)} characters a second`);
  }
  // Every caption filled with the longest names and numbers there are: three sections of sixteen letters, twelve
  // chunks, a question of 60 characters, three steps missing, two-digit counts and the totals 1.75 and 0.99; and again
  // with a price of two digits before its point, which needs fewer than ten words sent alone.
  const names = ['password-recover', 'account-security', 'billing-overview'];
  const widestData = { sections: Object.fromEntries(names.map((name, s) => [name, [0, 1, 2, 3].map((r) => `s${s}r${r}`)])) };
  const widestTrace = {
    question: QUESTION_60, answer: 'password-recover', steps: 4, k: 4,
    hits: [{ rank: 1, section: names[0], index: 0, score: '0.99' }, { rank: 2, section: names[1], index: 0, score: '0.98' },
      { rank: 3, section: names[1], index: 1, score: '0.97' }, { rank: 4, section: names[2], index: 0, score: '0.96' }],
    shipped: { sentences: 4, words: 10, held: 1 },
    sections: [{ section: names[0], ranks: [1], sentences: 4 }, { section: names[1], ranks: [2, 3], sentences: 4 }, { section: names[2], ranks: [4], sentences: 4 }],
    whole: { sentences: 12, words: 96, held: 4 },
    practice: [{ section: names[1], total: '1.75' }, { section: names[0], total: '0.99' }, { section: names[2], total: '0.96' }],
  };
  const speeds = [10, 4].map((words) => buildTimeline({ ...widestTrace, shipped: { ...widestTrace.shipped, words } }, widestData).beats
    .map((beat) => [beat.kind, beat.caption.length, Number(paceOf(beat).toFixed(1))]));
  assert.deepEqual(speeds, [
    [["intro", 212, 53], ["hits", 155, 33.7], ["shipped", 119, 27], ["parents", 193, 40.2], ["whole", 121, 27.5], ["practice", 148, 32.2]],
    [["intro", 212, 53], ["hits", 155, 33.7], ["shipped", 118, 26.8], ["parents", 193, 40.2], ["whole", 122, 27.7], ["practice", 148, 32.2]],
  ]);
  assert.equal(widestRun.error, undefined, 'the widest help center fits');
  assert.deepEqual([widestRun.trace.whole.words, widestRun.trace.practice[0].total], [96, '1.75']);
  // Every text whole on the canvas and clear of every other, at the moment each step comes to rest, for the lesson's
  // help center, both further inputs and the widest; a character of monospace is taken as 0.62 of the font's size.
  const boxOf = (item) => {
    const size = parseFloat(item.font);
    const width = item.text.length * 0.62 * size;
    const x0 = item.align === 'center' ? item.x - width / 2 : (item.align === 'right' ? item.x - width : item.x);
    return { x0, x1: x0 + width, y0: item.y - 0.78 * size, y1: item.y + 0.22 * size };
  };
  for (const run of [lessonRun, ...further(), widestRun]) {
    for (const beat of run.timeline.beats) {
      const texts = drawnFor(run, beat.start + beat.duration - 1e-3).texts.filter((item) => item.alpha > 0);
      const boxes = texts.map(boxOf);
      boxes.forEach((box, index) => assert.ok(box.x0 >= 0 && box.x1 <= W - 8 && box.y0 >= 0 && box.y1 <= H, `${run.label}, ${beat.kind}: "${texts[index].text}" is on the canvas`));
      boxes.forEach((a, i) => boxes.slice(i + 1).forEach((b, j) => {
        assert.ok(a.x1 <= b.x0 || b.x1 <= a.x0 || a.y1 <= b.y0 || b.y1 <= a.y0, `${run.label}, ${beat.kind}: "${texts[i].text}" and "${texts[i + 1 + j].text}" are apart`);
      }));
    }
    // What the limits stand on, in the finished picture: the help center ends by 410 px; a sentence ends inside its
    // outline; the heading of the answer ends before the totals at 600 px; a bar of words ends by 268 px, ten before
    // the boxes of the steps; and a total's bar ends by 810 px, more than eight before the label of its place.
    const end = drawnFor(run, run.timeline.duration);
    const rows = end.texts.filter((text) => text.x === TEXT_X);
    assert.ok(Math.max(...rows.map((item) => item.y)) - 12 + ROW <= ROWS_END, `${run.label}: the help center ends by ${ROWS_END} px`);
    for (const item of rows) assert.ok(boxOf(item).x1 <= W - LEFT - 4, `${run.label}: "${item.text}" ends inside its outline`);
    const heading = end.texts.find((item) => item.text === `the answer: ${run.trace.steps} steps`);
    assert.ok(heading && boxOf(heading).x1 <= TOTAL.x, `${run.label}: the heading of the answer ends before ${TOTAL.x} px`);
    for (const y0 of [240, 296]) {
      const bar = end.rects.find((rect) => near(rect.x, LEFT) && near(rect.y, y0) && rect.h === 6);
      assert.ok(bar.x + bar.w <= LEFT + MAX_WORDS * WORD + 1e-9 && LEFT + MAX_WORDS * WORD + 10 <= LEFT + 250 + 0.5, `${run.label}: the bar of words at ${y0} px ends by 268 px`);
    }
    for (const bar of end.rects.filter((rect) => near(rect.x, TOTAL.x) && rect.h === 6)) {
      const label = end.texts.find((item) => item.text.startsWith('sent ') && near(item.y, bar.y + 7));
      assert.ok(label && bar.x + bar.w <= TOTAL.x + MAX_TOTAL * TOTAL.per + 1e-9 && boxOf(label).x0 >= TOTAL.x + MAX_TOTAL * TOTAL.per + 8,
        `${run.label}: the bar of a total ends by 810 px, before "${label && label.text}"`);
    }
  }
});

test('each further input: every sampled moment is consistent, and the finished scene holds the help center, the hits, both counts and the practice line', () => {
  for (const run of further()) {
    const count = Object.keys(run.data.sections).length;
    const all = Object.values(run.data.sections).flat().length;
    let before = null;
    for (let t = 0; t <= run.timeline.duration; t += 0.2) {
      const now = run.scene(t);
      assert.ok(now.caption.length > 20, `${run.label}: a caption at ${t}`);
      const sentences = now.sections.flatMap((section) => section.sentences);
      assert.equal(sentences.length, all);
      const values = [now.sections.filter((section) => section.shown).length / count, ...now.hits.map((hit) => hit.alpha), ...sentences.map((item) => item.shipped),
        now.shipped.alpha, ...now.sections.map((section) => section.placeAlpha), ...sentences.map((item) => item.whole), now.whole.alpha, now.practice];
      for (const value of values) assert.ok(value >= 0 && value <= 1, `${run.label}: in range at ${t}`);
      if (before) values.forEach((value, index) => assert.ok(value >= before[index], `${run.label}: nothing is taken back at ${t}`));
      if (now.sections.some((section) => section.placeAlpha > 0)) assert.equal(now.shipped.alpha, 1, `${run.label}: the sections follow what shipped at ${t}`);
      if (now.practice > 0) assert.equal(now.whole.alpha, 1, `${run.label}: the practice follows the whole sections at ${t}`);
      before = values;
    }
    const end = run.scene(run.timeline.duration);
    assert.equal(end.finished, true);
    assert.deepEqual(end.sections.map((section) => [section.name, section.isAnswer, section.shown, section.sentences.map((item) => item.text)]),
      Object.entries(run.data.sections).map(([name, rows]) => [name, name === run.data.answer, true, rows]), `${run.label}: the help center, word for word`);
    assert.deepEqual(end.hits.map((hit) => [hit.rank, hit.section, hit.index, hit.score, hit.alpha]), run.trace.hits.map((hit) => [hit.rank, hit.section, hit.index, hit.score, 1]));
    assert.deepEqual([end.steps, end.k, end.practice, end.shipped.steps.length, end.whole.steps.length], [run.trace.steps, run.data.k, 1, run.trace.steps, run.trace.steps]);
    const sent = run.trace.sections.map((entry) => entry.section);
    assert.deepEqual(end.sections.map((section) => section.place), end.sections.map((section) => (sent.includes(section.name) ? sent.indexOf(section.name) + 1 : null)));
    for (const section of end.sections.filter((item) => item.place === null)) {
      assert.deepEqual([section.bracket, section.placeAlpha, section.total], [0, 0, undefined], `${run.label}: ${section.name} is never sent`);
      assert.ok(section.sentences.every((item) => item.whole === 0 && item.sweep === 0 && item.shipped === 0));
    }
  }
});

test("each further input: the sections slide in one at a time, then each hit's outline flies from its line on the left to its sentence on the right, in the order of the hits", () => {
  for (const run of further()) {
    let previous = 0;
    for (const t of momentsOf(run.timeline, 'intro')) {
      const now = run.scene(t);
      const shown = now.sections.filter((section) => section.shown).length;
      assert.ok(shown >= previous && shown - previous <= 1, `${run.label}: one section at a time at ${t}`);
      assert.ok(now.hits.every((hit) => hit.alpha === 0), `${run.label}: no hit yet at ${t}`);
      previous = shown;
    }
    assert.equal(previous, Object.keys(run.data.sections).length, `${run.label}: every section comes in during the intro`);
    for (const [name] of topsOf(run.data)) {
      const places = new Set(momentsOf(run.timeline, 'intro').flatMap((t) => drawnFor(run, t).texts.filter((item) => item.text === name).map((item) => Math.round(item.x))));
      assert.ok(places.size > 3 && Math.min(...places) === RIGHT, `${run.label}: ${name} slides in from the right to its place`);
    }
    const hitsBeat = beatIn(run, 'hits');
    for (const hit of run.trace.hits) {
      const from = hitBox(hit.rank - 1);
      const to = { x: TEXT_X - 6.5, y: rowOf(run.data, hit.section, hit.index) - 0.5, w: WIDE, h: ROW - 2 };
      let seen = 0;
      for (const t of momentsOf(run.timeline, 'hits')) {
        for (const box of drawnFor(run, t).strokes.filter((entry) => entry.color === AMBER && entry.x < to.x - 1e-6)) {
          const share = (box.x - from.x) / (to.x - from.x);
          if (!(near(box.y, from.y + (to.y - from.y) * share, 1e-6) && near(box.w, from.w + (to.w - from.w) * share, 1e-6))) continue;
          assert.ok(share >= 0 && share < 1, `${run.label}: the outline of hit ${hit.rank} is between its line and its sentence at ${t}`);
          seen += 1;
        }
      }
      assert.ok(seen > 5, `${run.label}: the outline of hit ${hit.rank} is seen on its way`);
      const landed = drawnFor(run, hitsBeat.start + hitsBeat.duration - 0.01).strokes.filter((entry) => entry.color === AMBER && near(entry.x, to.x) && near(entry.y, to.y));
      assert.equal(landed.length, 1, `${run.label}: hit ${hit.rank} outlines its sentence at the end of the step`);
    }
    for (const t of momentsOf(run.timeline, 'hits')) {
      const alphas = run.scene(t).hits.map((hit) => hit.alpha);
      alphas.forEach((alpha, index) => assert.ok(index === 0 || alphas[index - 1] >= alpha, `${run.label}: best first at ${t}`));
    }
    const marked = run.scene(hitsBeat.start + hitsBeat.duration - 0.01).sections.flatMap((section) => section.sentences.filter((item) => item.hitRank !== null).map((item) => [item.hitRank, item.text]));
    assert.deepEqual(marked.sort((a, b) => a[0] - b[0]).map(([, text]) => text), run.trace.hits.map((hit) => run.data.sections[hit.section][hit.index]), `${run.label}: exactly the sentences that shipped`);
  }
});

test('each further input: what shipped and the whole sections each grow a bar of their words and draw a box for every step of the answer, filled for each step they hold', () => {
  for (const run of further()) {
    const end = drawnFor(run, run.timeline.duration);
    const hitSteps = run.trace.hits.filter((hit) => hit.section === run.trace.answer).map((hit) => hit.index).sort((a, b) => a - b);
    const everyStep = Array.from({ length: run.trace.steps }, (_, step) => step);
    for (const [kind, counts, y0, color, holds] of [['shipped', run.trace.shipped, 240, AMBER, hitSteps], ['whole', run.trace.whole, 296, GREEN, everyStep]]) {
      const bar = end.rects.find((rect) => near(rect.x, LEFT) && near(rect.y, y0) && rect.h === 6);
      assert.ok(bar && near(bar.w, counts.words * WORD) && bar.color === color, `${run.label}: ${counts.words} words as a bar of ${counts.words * WORD} px`);
      const boxes = end.strokes.filter((entry) => near(entry.y, y0 - 1.5) && entry.color === color && entry.x < RIGHT);
      assert.deepEqual(boxes.map((entry) => entry.x), everyStep.map((step) => LEFT + 250 + step * (STEP_BOX + STEP_GAP) + 0.5), `${run.label}: a box for each step of the answer`);
      const squares = (drawn) => drawn.rects.filter((rect) => rect.color === color && near(rect.w, rect.h) && rect.w > 0 && near(rect.y + rect.h / 2, y0 - 1 + (STEP_BOX - 2) / 2));
      const stepOf = (rect) => Math.round((rect.x + rect.w / 2 - LEFT - 250 - STEP_BOX / 2) / (STEP_BOX + STEP_GAP));
      assert.deepEqual(squares(end).map(stepOf), holds, `${run.label}: the boxes of the steps it holds are filled, and only those`);
      assert.ok(squares(end).every((rect) => near(rect.w, STEP_BOX - 2)) && squares(end).length === counts.held);
      // The bar grows in its own step, and each filled square grows from nothing.
      let width = 0;
      let growing = 0;
      const sides = new Set();
      for (const t of momentsOf(run.timeline, kind)) {
        const drawn = drawnFor(run, t);
        const now = drawn.rects.find((rect) => near(rect.x, LEFT) && near(rect.y, y0) && rect.h === 6);
        const w = now ? now.w : 0;
        assert.ok(w >= width - 1e-9, `${run.label}: the bar of ${kind} only grows at ${t}`);
        if (w > width + 1e-9) growing += 1;
        width = w;
        for (const rect of squares(drawn)) sides.add(Math.round(rect.w * 100));
      }
      assert.ok(growing > 5, `${run.label}: the bar of ${kind} is seen growing`);
      assert.ok(sides.size > 3, `${run.label}: the squares of ${kind} are seen growing`);
    }
  }
});

test('each further input: each section that is sent gets its place and a green bracket in its turn, the green shade sweeps over the sentences sent whole from the top down, and the practice grows the total of each section sent', () => {
  for (const run of further()) {
    const sent = run.trace.sections.map((entry) => entry.section);
    const brackets = (t) => drawnFor(run, t).rects.filter((rect) => near(rect.x, BRACKET_X) && rect.w === 2 && rect.color === GREEN).map((rect) => [rect.y, rect.h]);
    const tops = sent.map((name) => topOf(run.data, name) + HEAD - 1);
    const parents = beatIn(run, 'parents');
    assert.deepEqual(brackets(parents.start + parents.duration - 0.01).sort((a, b) => a[0] - b[0]),
      sent.map((name, index) => [tops[index], run.data.sections[name].length * ROW - 1]).sort((a, b) => a[0] - b[0]), `${run.label}: a bracket down the sentences of each section sent, under its heading`);
    const order = [];
    for (const t of momentsOf(run.timeline, 'parents')) {
      for (const [y] of brackets(t)) {
        const index = tops.findIndex((top) => near(top, y));
        assert.ok(index >= 0, `${run.label}: a bracket only on a section that is sent, at ${t}`);
        if (!order.includes(index)) order.push(index);
      }
    }
    assert.deepEqual(order, sent.map((_, index) => index), `${run.label}: the sections are bracketed in the order they are sent`);
    const end = drawnFor(run, run.timeline.duration);
    const places = end.texts.filter((item) => item.text.startsWith('sent '));
    assert.deepEqual(places.map((item) => [item.text, item.y, item.color]), sent.map((name, index) => [`sent ${ordinal(index + 1)}`, topOf(run.data, name) + 12, GREEN]).sort((a, b) => a[1] - b[1]));
    // Sent whole, a shade sweeps across every sentence of the sections sent, from the top down, and none other.
    const shades = (t) => drawnFor(run, t).rects.filter((rect) => near(rect.x, TEXT_X - 6) && rect.color === GREEN && rect.alpha === 0.18 && rect.h === ROW - 3);
    const sentRows = sent.flatMap((name) => run.data.sections[name].map((_, index) => rowOf(run.data, name, index))).sort((a, b) => a - b);
    assert.deepEqual(shades(run.timeline.duration).map((rect) => [rect.y, near(rect.w, WIDE)]).sort((a, b) => a[0] - b[0]), sentRows.map((y) => [y, true]));
    let sweeping = 0;
    for (const t of momentsOf(run.timeline, 'whole')) {
      const sorted = shades(t).sort((a, b) => a.y - b.y);
      sorted.forEach((rect, index) => assert.ok(index === 0 || rect.w <= sorted[index - 1].w + 1e-9, `${run.label}: a lower sentence is never further along at ${t}`));
      if (sorted.some((rect) => rect.w > 0 && rect.w < WIDE - 1)) sweeping += 1;
    }
    assert.ok(sweeping > 5, `${run.label}: the shade is seen sweeping`);
    // The practice: a bar on the heading row of each section sent, as long as its total, growing in its step; none for
    // a section never sent; and the practice line names the first two in the new order.
    const totals = (drawn) => drawn.rects.filter((rect) => near(rect.x, TOTAL.x) && rect.h === 6).map((rect) => [rect.y, micro(rect.w)]).sort((a, b) => a[0] - b[0]);
    assert.deepEqual(totals(end), run.trace.practice.map((entry) => [topOf(run.data, entry.section) + 5, micro(Number(entry.total) * TOTAL.per)]).sort((a, b) => a[0] - b[0]));
    const lengths = new Set(momentsOf(run.timeline, 'practice').flatMap((t) => totals(drawnFor(run, t)).map(([, w]) => w)));
    assert.ok(lengths.size > 6, `${run.label}: the bars of the totals are seen growing`);
    assert.equal(end.texts.find((item) => item.x === LEFT && item.y === 346).text, run.trace.practice.slice(0, 2).map((entry) => `${entry.section} ${entry.total}`).join(', '));
    const whole = beatIn(run, 'whole');
    assert.deepEqual(totals(drawnFor(run, whole.start + whole.duration - 0.01)), [], `${run.label}: no total before the practice`);
  }
});
