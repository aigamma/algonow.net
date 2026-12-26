// The lesson animation must replay the real packing and citation check: its
// trace is compared with the fixture the Python suite derives from
// solution.py and practice_answer.py, its timeline must be a reading pace,
// and its scenes must stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, answerLines, pack, numberedContext, cited, citedLists, unknownCitations, shippedLink, W, H } from '../scenarios/number-sources-and-check-citations/visuals/citedSourcesModel.js';

const read = (relative) => JSON.parse(fs.readFileSync(new URL(relative, import.meta.url), 'utf8'));
const data = read('../scenarios/number-sources-and-check-citations/python/fixtures/hits.json');
const expected = read('../scenarios/number-sources-and-check-citations/python/fixtures/expected-trace.json');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const byPattern = (answer) => [...answer.matchAll(/\[([0-9]+)\]/g)].map((match) => Number(match[1]));

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  const hits = [['a', 'one two three'], ['b', 'one two three four five six'], ['c', 'one two'], ['d', 'one']];
  assert.deepEqual([pack(hits, 6), pack(hits, 3), pack(hits, 2), pack([], 10)].map((kept) => kept.map(([doc]) => doc)), [['a', 'c', 'd'], ['a'], ['c'], []]);
  assert.throws(() => pack(data.hits, 7), /no passage fits into a budget of 7 words/);
  const [context, sources] = numberedContext(pack(data.hits, data.budget));
  assert.deepEqual([context.split('\n').length, [...sources]], [3, [[1, 'refunds-eu.md'], [2, 'refunds-calendar.md'], [3, 'cards.md']]]);
  // The numbers of the context are the numbers of the list, and each line holds the text of its source.
  const texts = new Map(data.hits);
  for (const line of context.split('\n')) {
    const [number] = cited(line);
    assert.equal(line, `[${number}] ${texts.get(sources.get(number))}`);
  }
  for (const answer of ['', 'no citation', '[1]', '[1][2]', '[12] and [3].', '[x]', '[]', '[ 3 ]', '[1, 2]', '[', ']', '][', '[[8]', '[9]]', '[1 [2]', 'a [5', '[5] [5] [2]', '[007]', '3] and [1]', data.answer]) {
    assert.deepEqual(cited(answer), byPattern(answer), answer);
  }
  assert.deepEqual([unknownCitations(data.answer, sources), unknownCitations('as said [9], [7], [9], and [1]', sources), unknownCitations('all good [1] [2] [3]', sources)], [[4], [7, 9], []]);
  assert.deepEqual(cited(data.answer).map((number) => shippedLink(number, data.hits)), ['refunds-eu.md', 'refunds-policy.md', 'refunds-calendar.md', 'refunds-us.md']);
  assert.deepEqual([citedLists(data.practice.answer), cited(data.practice.answer), citedLists('see [ 4 ,5 ] and [6,] and [7'), citedLists('[8, x] [1,2,3]')], [[1, 2, 3, 5], [3, 5], [4, 5], [1, 2, 3]]);
  assert.equal(data.hits.length, 5, 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty-five seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['intro', 'pack', 'number', 'answer', 'shipped', 'list', 'count', 'practice']);
});

test('captions state the measured results', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['The retriever returns 5 hits, best first. The prompt has room for 32 words of context',
    'The second one has 32 words and does not fit beside the first, so it is skipped. The third fits, the fourth does not, and the fifth fits: 28 words in all',
    'The third hit is passage 2 of the prompt and the fifth hit is passage 3 of the prompt',
    'cites by number: 1, 2, and 3, and also 4, which no passage in the prompt has',
    "What shipped looked each number up among the retriever's 5 hits. Number 2 is the second hit there: the long passage that was skipped",
    '2 is refunds-calendar.md and 3 is cards.md. And 4 is in no list: it is reported, and gets no link',
    'In this answer, 3 of 4 links were wrong as shipped. On 1,000 random result lists, 500 of 2,572 numbers point at the wrong passage: 19.4%',
    'The answer of the practice cites 1, 2, 3, and 5, and the worked example finds only 3 and 5']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('the hits are tried in order, and the meter holds the words of the hits that were kept so far', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const at = scene(t);
    const tried = at.hits.map((hit) => hit.tried);
    for (let index = 1; index < tried.length; index += 1) assert.ok(tried[index - 1] >= tried[index], `in order at ${t}`);
    assert.equal(at.used, at.hits.filter((hit) => hit.fits && hit.tried === 1).reduce((sum, hit) => sum + hit.words, 0));
    assert.ok(at.used <= at.budget);
    if (tried.some((value) => value > 0)) assert.ok(at.hits.every((hit) => hit.shown === 1), `the five hits are listed before the first is tried at ${t}`);
    if (at.hits.some((hit) => hit.numbered > 0)) assert.ok(tried.every((value) => value === 1), `the numbers come after the packing at ${t}`);
    at.context.forEach((entry) => assert.equal(entry.alpha, at.hits.find((hit) => hit.number === entry.source.number).numbered, 'a line of the context appears with the number of its hit'));
  }
  const packed = beatOf('pack');
  const end = scene(packed.start + packed.duration - 0.01);
  assert.deepEqual([end.used, end.hits.map((hit) => hit.fits)], [28, [true, false, true, false, true]]);
  assert.deepEqual(scene(packed.start + 0.5 + 0.8 + 0.31).used, 10, 'after the second hit was tried the meter still holds the first one only');
});

test('the lookup that shipped is shown before the lookup in the list, citation by citation', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const at = scene(t);
    for (const key of ['asShipped', 'withList']) {
      const values = at.citations.map((entry) => entry[key]);
      for (let index = 1; index < values.length; index += 1) assert.ok(values[index - 1] >= values[index], `${key} goes row by row at ${t}`);
    }
    if (at.citations.some((entry) => entry.asShipped > 0)) assert.equal(at.answer.alpha, 1, `the answer is shown before its citations are looked up at ${t}`);
    if (at.citations.some((entry) => entry.withList > 0)) assert.ok(at.citations.every((entry) => entry.asShipped === 1), `the list comes after what shipped at ${t}`);
    if (at.answer.alpha > 0) assert.ok(at.context.every((entry) => entry.alpha === 1));
    if (at.count.alpha > 0) assert.ok(at.citations.every((entry) => entry.withList === 1));
    assert.ok(at.count.alpha >= at.count.measured);
  }
});

test('the final scene holds the hits, the context with its sources, the four citations, and the counts', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual(end.hits.map((hit) => [hit.doc, hit.words, hit.before, hit.fits, hit.number, hit.shown, hit.tried, hit.numbered]),
    [['refunds-eu.md', 10, 0, true, 1, 1, 1, 1], ['refunds-policy.md', 32, 10, false, null, 1, 1, 0], ['refunds-calendar.md', 10, 10, true, 2, 1, 1, 1], ['refunds-us.md', 18, 20, false, null, 1, 1, 0], ['cards.md', 8, 20, true, 3, 1, 1, 1]]);
  assert.deepEqual(end.context.map((entry) => [entry.line.slice(0, 3), entry.source.doc, entry.alpha]), [['[1]', 'refunds-eu.md', 1], ['[2]', 'refunds-calendar.md', 1], ['[3]', 'cards.md', 1]]);
  assert.deepEqual(end.citations.map((entry) => [entry.number, entry.shipped, entry.right, entry.same, entry.asShipped, entry.withList]),
    [[1, 'refunds-eu.md', 'refunds-eu.md', true, 1, 1], [2, 'refunds-policy.md', 'refunds-calendar.md', false, 1, 1], [3, 'refunds-calendar.md', 'cards.md', false, 1, 1], [4, 'refunds-us.md', 'no such source', false, 1, 1]]);
  assert.deepEqual([end.count.wrong, end.count.random.wrong, end.count.random.numbers, end.count.random.percent, end.count.alpha, end.count.measured], [3, 500, 2572, '19.4', 1, 1]);
  assert.deepEqual([end.practice, end.practiceTrace], [1, { cited: [1, 2, 3, 5], worked: [3, 5], unknown: [5] }]);
  assert.deepEqual(answerLines(data.answer), ['A refund takes 5 working days in Europe [1]. Weekends do not count [2].', 'It goes to the card that paid [3], or to another card [4].']);
  assert.equal(answerLines(data.answer).join(' '), data.answer, 'the two lines are the whole answer');
});

test('every sampled moment is consistent: five hits, values in range, and steps that only add', () => {
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const at = scene(t);
    assert.ok(at.caption.length > 20, `caption at ${t}`);
    assert.deepEqual([at.hits.length, at.context.length, at.citations.length], [5, 3, 4]);
    const values = [...at.hits.flatMap((hit) => [hit.shown, hit.tried, hit.numbered]), ...at.context.map((entry) => entry.alpha), at.answer.alpha,
      ...at.citations.flatMap((entry) => [entry.asShipped, entry.withList]), at.count.alpha, at.count.measured, at.practice, at.used / at.budget];
    for (const value of values) assert.ok(value >= 0 && value <= 1);
    if (before) values.forEach((value, index) => assert.ok(value >= before[index], `nothing is taken back at ${t}`));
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
  for (const needed of ['fillRect', 'fillText', 'strokeRect']) assert.ok(calls.has(needed), needed);
});
