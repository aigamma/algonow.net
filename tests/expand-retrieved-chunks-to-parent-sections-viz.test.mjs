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
