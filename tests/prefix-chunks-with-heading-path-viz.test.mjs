// The lesson animation must replay the real reading of the page: its trace is
// compared with the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, splitLines, chunksWithPaths, withHeading, words, best, paragraphChunks, W, H } from '../scenarios/prefix-chunks-with-heading-path/visuals/headingPathModel.js';

const read = (relative) => JSON.parse(fs.readFileSync(new URL(relative, import.meta.url), 'utf8'));
const data = read('../scenarios/prefix-chunks-with-heading-path/python/fixtures/page.json');
const expected = read('../scenarios/prefix-chunks-with-heading-path/python/fixtures/expected-trace.json');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual(splitLines('a\nb\n'), ['a', 'b']);
  assert.deepEqual(splitLines('a\n\n'), ['a', '']);
  assert.deepEqual(splitLines(''), []);
  // A heading closes every heading at its level or deeper; one that skips a level sits under the last open one.
  assert.deepEqual(chunksWithPaths('# A\n## B\n### C\none\n### D\ntwo\n## E\nthree\n# F\nfour\n'), [[['A', 'B', 'C'], 'one'], [['A', 'B', 'D'], 'two'], [['A', 'E'], 'three'], [['F'], 'four']]);
  assert.deepEqual(chunksWithPaths('# A\n### C\nx\n## D\ny'), [[['A', 'C'], 'x'], [['A', 'D'], 'y']]);
  assert.deepEqual(chunksWithPaths('Welcome.\n#  A  \n\n   \n  one  \n'), [[[], 'Welcome.'], [['A'], 'one']]);
  // Every chunk has its own copy of the path: a later heading does not reach back.
  const two = chunksWithPaths('# A\n## B\none\ntwo\n# C\nthree');
  assert.deepEqual(two.map(([path]) => path), [['A', 'B'], ['A', 'B'], ['C']]);
  assert.notEqual(two[0][0], two[1][0]);
  assert.deepEqual([withHeading([['Billing', 'Europe'], 'Five days.']), withHeading([[], 'Welcome.'])], ['Billing > Europe: Five days.', 'Welcome.']);
  assert.deepEqual([...words('Billing > Europe > Refunds: 5 days. the SIGN-IN page?')].sort(), ['5', 'billing', 'days', 'europe', 'page', 'refunds', 'sign-in', 'the']);
  assert.deepEqual([best('refunds in europe', ['invoices in japan', 'refunds in europe', 'refunds in japan']), best('refunds', ['refunds here', 'refunds there'])], [1, 0]);
  assert.throws(() => best('refunds', []), /there are no chunks to search/);
  assert.deepEqual(paragraphChunks('one\n two \n   \nthree\n# A\nfour\nfive'), [[[], 'one two'], [[], 'three'], [['A'], 'four five']]);
  assert.deepEqual(paragraphChunks(data.page), chunksWithPaths(data.page), 'a page with one line for each paragraph gives the same chunks either way');
  assert.equal(data.page.split('\n').length, 15, 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about forty seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['intro', 'shipped', 'walk', 'walk', 'walk', 'walk', 'question', 'tally', 'practice']);
  const walks = timeline.beats.filter((beat) => beat.kind === 'walk');
  assert.deepEqual(walks.map((beat) => [beat.from, beat.to]), [[0, 3], [4, 5], [6, 10], [11, 13]], 'the four stretches of reading cover the fourteen lines');
  timeline.readAt.forEach((at, index) => {
    const walk = walks.find((beat) => index >= beat.from && index <= beat.to);
    assert.ok(at >= walk.start + 0.4 && at + 0.3 <= walk.start + walk.duration - 0.5, `line ${index} is read inside its beat, with time left to look`);
    if (index) assert.ok(at - timeline.readAt[index - 1] >= 0.7, `line ${index} follows the one before at a pace that can be read`);
  });
});

test('captions state the measured results', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['A help page of 14 lines: 9 headings and 5 paragraphs',
    'threw the headings away. Now the two chunks about refunds differ in one word: 10 or 5',
    'the first paragraph gets a copy of the list: Billing, United States, Refunds',
    'The heading Invoices has level 3, so it first deletes what is open at level 3 or deeper: Refunds',
    'The heading Europe has level 2, and it closes 2 headings at once: United States and Invoices. The paragraphs under it get paths that start Billing, Europe',
    'The heading Access has level 1 and closes everything that was open. The last paragraph gets Access, Password',
    'Ask: How long do refunds take in Europe? The text alone shares 1 word with both refund chunks, and the first wins: the wrong one, under the heading United States. With its path, the chunk under Europe shares 2',
    'Over all 5 questions the text alone finds 3, and 2 of those only by a tie that the order of the page decided. With the path in front, all 5 are right',
    'A page of 9 lines then gives 3 chunks, where one chunk for each line makes 4']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('the page is read one line at a time, and the list of open headings follows it', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const at = scene(t);
    const reads = at.lines.map((line) => line.read);
    for (let index = 1; index < reads.length; index += 1) assert.ok(reads[index - 1] >= reads[index], `in order at ${t}`);
    assert.ok(reads.filter((value) => value > 0 && value < 1).length <= 1, `one line at a time at ${t}`);
    const done = reads.filter((value) => value === 1).length;
    assert.deepEqual(at.path, done ? trace.lines[done - 1].path : [], `the list at ${t} is the path after the last line that was read`);
    assert.deepEqual(at.lines.filter((line) => line.open).map((line) => line.text.replace(/^#+ /, '')), at.path, `the green headings at ${t} are the entries of the list`);
    assert.ok(at.lines.filter((line) => line.current).length <= 1);
    at.chunks.forEach((chunk) => assert.equal(chunk.pathAlpha, at.lines.find((line) => line.chunk === chunk.number).read, 'a chunk gets its path when its paragraph is read'));
  }
  const walks = timeline.beats.filter((beat) => beat.kind === 'walk');
  const third = scene(walks[2].start + walks[2].duration - 0.01);
  assert.deepEqual([third.path, third.op.closed, third.op.opened], [['Billing', 'Europe', 'Invoices'], ['Refunds'], 'Invoices']);
  const europe = scene(timeline.readAt[6] + 0.31);
  assert.deepEqual([europe.path, europe.op.level, europe.op.closed, europe.op.opened], [['Billing', 'Europe'], 2, ['United States', 'Invoices'], 'Europe'], 'the heading Europe takes two headings out at once');
  assert.equal(scene(walks[0].start + 0.2).lines.some((line) => line.current), false, 'nothing is being read before the first line');
});

test('what shipped comes first, and the question is scored after the whole page is read', () => {
  const intro = beatOf('intro');
  const early = scene(intro.start + intro.duration - 0.01);
  assert.ok(early.lines.every((line) => line.shown === 1) && early.chunks.every((chunk) => chunk.textAlpha === 0 && chunk.pathAlpha === 0));
  const shipped = beatOf('shipped');
  const sent = scene(shipped.start + shipped.duration - 0.01);
  assert.ok(sent.chunks.every((chunk) => chunk.textAlpha === 1 && chunk.pathAlpha === 0), 'the chunks that shipped are text alone');
  assert.deepEqual(sent.chunks.filter((chunk) => chunk.twin === 1).map((chunk) => chunk.number), [0, 2], 'the two refund chunks are marked');
  const question = beatOf('question');
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const at = scene(t);
    if (at.question.alpha > 0) assert.ok(at.lines.every((line) => line.read === 1), `the question waits for the page at ${t}`);
    assert.ok(at.question.plainAlpha >= at.question.headedAlpha, `the text alone is scored first at ${t}`);
    assert.ok(at.question.alpha >= at.question.plainAlpha);
    if (at.tally.alpha > 0) assert.equal(at.question.headedAlpha, 1);
  }
  const middle = scene(question.start + 2.0);
  assert.deepEqual([middle.question.plainAlpha, middle.question.headedAlpha], [1, 0]);
  assert.deepEqual([middle.question.plain.scores, middle.question.plain.pick, middle.question.headed.scores, middle.question.headed.pick, middle.question.wanted],
    [[1, 0, 1, 0, 0], 0, [1, 0, 2, 1, 0], 2, 2]);
});

test('the final scene holds the page, the five chunks with their paths, the scores, the picks, and the practice line', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.ok(end.lines.every((line) => line.shown === 1 && line.read === 1 && !line.current));
  assert.deepEqual(end.chunks.map((chunk) => [chunk.path.join(' > '), chunk.textAlpha, chunk.pathAlpha]),
    [['Billing > United States > Refunds', 1, 1], ['Billing > United States > Invoices', 1, 1], ['Billing > Europe > Refunds', 1, 1], ['Billing > Europe > Invoices', 1, 1], ['Access > Password', 1, 1]]);
  assert.deepEqual([end.path, end.op.closed, end.op.opened, end.op.line], [['Access', 'Password'], [], 'Password', '## Password']);
  assert.deepEqual(end.lines.filter((line) => line.open).map((line) => line.text), ['# Access', '## Password']);
  assert.deepEqual([end.question.alpha, end.question.plainAlpha, end.question.headedAlpha], [1, 1, 1]);
  assert.deepEqual(end.tally, { alpha: 1, right: { plain: 3, headed: 5 }, wanted: [2, 3, 0, 1, 4], plain: [0, 1, 0, 1, 4], headed: [2, 3, 0, 1, 4] });
  assert.deepEqual([end.practice, end.practiceTrace.lines, end.practiceTrace.perLine, end.practiceTrace.chunks.length], [1, 9, 4, 3]);
});

test('every sampled moment is consistent: fourteen lines, five chunks, values in range, and steps that only add', () => {
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const at = scene(t);
    assert.ok(at.caption.length > 20, `caption at ${t}`);
    assert.deepEqual([at.lines.length, at.chunks.length], [14, 5]);
    const values = [...at.lines.flatMap((line) => [line.shown, line.read]), ...at.chunks.flatMap((chunk) => [chunk.textAlpha, chunk.pathAlpha, chunk.twin]),
      at.question.alpha, at.question.plainAlpha, at.question.headedAlpha, at.tally.alpha, at.practice];
    for (const value of values) assert.ok(value >= 0 && value <= 1);
    if (before) values.forEach((value, index) => assert.ok(value >= before[index], `nothing is taken back at ${t}`));
    at.chunks.forEach((chunk) => { if (chunk.pathAlpha > 0) assert.equal(chunk.textAlpha, 1, `a chunk has its text before it gets its path at ${t}`); });
    if (at.lines.some((line) => line.read > 0)) assert.ok(at.lines.every((line) => line.shown === 1), `the page is complete before it is read at ${t}`);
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
