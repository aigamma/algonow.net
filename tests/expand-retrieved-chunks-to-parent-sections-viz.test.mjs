// The lesson animation must replay the real retrieval step: its trace is
// compared with the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, bestHits, sentencesOnly, parentSections, wholeSections, measure, sectionsByTotal, ordinal, W, H } from '../scenarios/expand-retrieved-chunks-to-parent-sections/visuals/parentRetrievalModel.js';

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
