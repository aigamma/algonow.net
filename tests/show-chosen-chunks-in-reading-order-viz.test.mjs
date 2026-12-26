// The lesson animation must replay the real listings: its trace is compared
// with the fixture the Python suite derives from solution.py,
// practice_answer.py, and starter.py, its timeline must be a reading pace, and
// its scenes must stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, byScore, inReadingOrder, places, withGaps, withGapsShipped, firstGap, poolY, listY,
  X_LEFT, X_RIGHT, AT_PLACE, AT_SCORE, AT_TEXT, LINE, POOL_TOP, LIST_TOP, W, H } from '../scenarios/show-chosen-chunks-in-reading-order/visuals/readingOrderModel.js';

const at = (relative) => new URL(`../scenarios/show-chosen-chunks-in-reading-order/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(at('chunks.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(at('expected-trace.json'), 'utf8'));
const output = fs.readFileSync(at('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(at('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const endOf = (kind) => beatOf(kind).start + beatOf(kind).duration - 0.01;
const CHUNKS = data.chunks;
const K = data.k;
const GAP = data.practice.gap;
const INK = '#e9edf6', DIM = '#9aa5bd', FAINT = '#6f7b98', GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const near = (one, other) => Math.abs(one - other) < 1e-6;
const two = (value) => value.toFixed(2);
const short = (listing) => listing.map((chunk) => [chunk[0], chunk[1]]);
const SHIPPED = [['guide', 4], ['guide', 1], ['faq', 2], ['guide', 3]];
const RULED = [['guide', 1], ['guide', 3], ['guide', 4], ['faq', 2]];
// The listing in reading order another way: a group for each document in the order in which the documents first
// appear, each group ordered by the place, and the groups one after another.
function readingOrderAnother(chosen) {
  const groups = new Map();
  for (const chunk of chosen) { if (!groups.has(chunk[0])) groups.set(chunk[0], []); groups.get(chunk[0]).push(chunk); }
  return [...groups.values()].flatMap((group) => [...group].sort((one, other) => one[1] - other[1]));
}
// The best k another way: the highest score is taken out of the list k times, the first of equal scores first.
function byScoreAnother(chunks, k) {
  const left = [...chunks];
  const best = [];
  while (best.length < k && left.length > 0) {
    let top = 0;
    left.forEach((chunk, index) => { if (chunk[2] > left[top][2]) top = index; });
    best.push(left.splice(top, 1)[0]);
  }
  return best;
}
// Seeded lists of chunks of three documents, with some equal scores among them.
function chunksOf(seed, count) {
  let state = seed;
  const next = (below) => { state = (state * 1103515245 + 12345) % 2147483648; return Math.floor(state / 65536) % below; };
  return Array.from({ length: count }, () => Array.from({ length: 2 + next(12) }, (unused, number) => [['guide', 'faq', 'pricing'][next(3)], 1 + next(9), next(20) / 20, `text ${number}`]));
}
// A context that writes down the text and the rectangles that are drawn, with their color.
function recorder() {
  const calls = new Set();
  const written = [];
  const rects = [];
  const state = { globalAlpha: 1 };
  const ctx = new Proxy({}, {
    get: (target, name) => (name === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(name));
      if (name === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle, alpha: state.globalAlpha, align: state.textAlign });
      if (name === 'fillRect') rects.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.fillStyle, alpha: state.globalAlpha });
      return undefined;
    }),
    set: (target, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written, rects };
}
const drawn = (seconds) => { const out = recorder(); drawScene(out.ctx, scene(seconds)); return out; };
// The chunks that are drawn: a document with its place, its score, and its text to the right of it on the same line.
function cardsOf(picture) {
  const cards = [];
  for (const entry of picture.written) {
    const beside = (offset) => picture.written.find((other) => near(other.x, entry.x + offset) && near(other.y, entry.y) && other !== entry);
    const [place, score, text] = [beside(AT_PLACE), beside(AT_SCORE), beside(AT_TEXT)];
    if (place && score && text && /^[0-9]+$/.test(place.text) && /^[0-9]\.[0-9]{2}$/.test(score.text)) cards.push({ x: entry.x, y: entry.y, chunk: [entry.text, Number(place.text), score.text, text.text], color: entry.color, placeColor: place.color, alpha: entry.alpha });
  }
  return cards.sort((one, other) => one.y - other.y || one.x - other.x);
}
const poolOf = (picture) => cardsOf(picture).filter((card) => card.x === X_LEFT && card.y < LIST_TOP - 30);
const leftOf = (picture) => cardsOf(picture).filter((card) => card.x === X_LEFT && card.y >= LIST_TOP);
const rightOf = (picture) => cardsOf(picture).filter((card) => near(card.x, X_RIGHT) && card.y >= LIST_TOP);
const flyingOf = (picture) => cardsOf(picture).filter((card) => card.x > X_LEFT + 1e-6 && card.x < X_RIGHT - 1e-6);
const lineOf = (y) => (y - LIST_TOP) / LINE;
const asText = (chunk) => [chunk[0], chunk[1], two(chunk[2]), chunk[3]];

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual([short(trace.shipped), short(trace.ruled), trace.document, trace.stepsShipped, trace.stepsRuled, trace.practice.gaps, trace.practice.lines.length, trace.practice.shipped.length], [SHIPPED, RULED, 'guide', [4, 1, 3], [1, 3, 4], 1, 5, 4]);
  for (const chunks of [CHUNKS, ...chunksOf(51, 400)]) {
    for (const k of [0, 1, 2, 4, 7, 20]) {
      const chosen = byScore(chunks, k);
      assert.deepEqual(chosen, byScoreAnother(chunks, k), `the best ${k}`);
      const ruled = inReadingOrder(chosen);
      assert.deepEqual(ruled, readingOrderAnother(chosen));
      assert.deepEqual([[...ruled].sort(), inReadingOrder(ruled)], [[...chosen].sort(), ruled], 'the same chunks, and a listing in reading order stays as it is');
      for (const document of ['guide', 'faq', 'pricing']) assert.deepEqual(places(ruled, document), [...places(chosen, document)].sort((one, other) => one - other));
      if (chosen.length > 0) assert.equal(ruled[0][0], chosen[0][0], 'the document of the best chunk comes first');
    }
  }
  assert.deepEqual([byScore(CHUNKS, 0), byScore(CHUNKS, 20).length, short(byScore([['b', 1, 0.5, ''], ['a', 1, 0.5, ''], ['c', 1, 0.9, '']], 3)), short(inReadingOrder([['b', 2, 0.9, ''], ['a', 5, 0.8, ''], ['b', 1, 0.7, ''], ['c', 1, 0.6, ''], ['a', 2, 0.5, '']])), inReadingOrder([])],
    [[], 7, [['c', 1], ['b', 1], ['a', 1]], [['b', 1], ['b', 2], ['a', 2], ['a', 5], ['c', 1]], []], 'equal scores keep their order, and the documents stand in the order of their best chunks');
  assert.deepEqual([withGaps([['guide', 1, 'first'], ['guide', 3, 'third']], GAP), withGaps([['guide', 3, 'third'], ['guide', 4, 'fourth']], GAP), withGaps([['guide', 4, 'fourth'], ['faq', 6, 'sixth']], GAP), withGaps([['guide', 1, 'a'], ['guide', 5, 'e'], ['guide', 6, 'f'], ['guide', 8, 'h']], GAP),
    withGaps([], GAP), withGaps([['guide', 2, 'second']], GAP), withGapsShipped(data.practice.listing), firstGap([1, 3, 4]), firstGap([1, 2, 3]), firstGap([2, 3, 7])],
  [['first', GAP, 'third'], ['third', 'fourth'], ['fourth', 'sixth'], ['a', GAP, 'e', 'f', GAP, 'h'], [], ['second'], data.practice.listing.map((chunk) => chunk[2]), [1, 3], null, [3, 7]]);
  assert.deepEqual([CHUNKS.length, K, short(CHUNKS), data.question, data.practice.listing.map((chunk) => [chunk[0], chunk[1]])], [7, 4, [['guide', 1], ['guide', 2], ['guide', 3], ['guide', 4], ['faq', 1], ['faq', 2], ['pricing', 1]], 'how do I move my data to another workspace', RULED],
    'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty-one seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['pool', 'chosen', 'shipped', 'move', 'ruled', 'totals', 'practice']);
});

test('captions state the measured results, in the names the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['7 chunks of 3 pages, in the order in which they stand there', 'The 4 chunks with the highest score are chosen: 0.88, 0.84, 0.80, and 0.79',
    'they go into the prompt best first. The steps of the guide are read in the order 4, 1, 3: the last step comes first', 'the chunks of one document stand in the order of their places, and the document of the best chunk comes first',
    'The same 4 chunks, in reading order: the steps of the guide are read in the order 1, 3, 4, and the chunk of the faq page follows', 'no chunk is added and none is lost. The order of the steps was 4, 1, 3, and it is 1, 3, 4',
    'place 2 of the guide was not chosen. A line that says so stands between places 1 and 3: gaps marked: 1']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ['4 of 7 chunks chosen by score for: how do I move my data to another workspace', 'as shipped, best first', '  guide 4  0.88  delete the data of the old workspace', 'by the rule, in reading order', '  faq   2  0.80  moving data does not move the members',
    'as shipped: the steps of the guide are read in the order [4, 1, 3]', 'by the rule: the steps of the guide are read in the order [1, 3, 4]']) assert.ok(output.includes(printed), printed);
  for (const printed of ['4 chunks in reading order, and what is left out between them', GAP, 'gaps marked: 1']) assert.ok(practiceOutput.includes(printed), printed);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('the seven chunks stand at the top as they stand in their pages, and the three that are not chosen turn grey', () => {
  const start = drawn(endOf('pool'));
  assert.deepEqual(poolOf(start).map((card) => [card.y, card.chunk, card.color, card.placeColor]), CHUNKS.map((chunk, index) => [poolY(index), asText(chunk), INK, INK]), 'seven lines, in the order of the pages');
  assert.deepEqual([leftOf(start).length, rightOf(start).length], [0, 0]);
  assert.deepEqual(poolOf(drawn(beatOf('pool').start + 0.4 + 1.4)).map((card) => card.chunk[3]), CHUNKS.slice(0, 4).map((chunk) => chunk[3]), 'the chunks come in from the top');
  const picked = drawn(endOf('chosen'));
  assert.deepEqual(poolOf(picked).map((card) => card.color), [INK, FAINT, INK, INK, FAINT, INK, FAINT], 'the chunks with the scores 0.41, 0.35, and 0.22 are grey');
  assert.deepEqual(poolOf(picked).filter((card) => card.color === INK).map((card) => [card.chunk[0], card.chunk[1]]).sort(), [...SHIPPED].sort(), 'the ones that stay are the four that the listings show');
  assert.deepEqual(poolOf(picked).filter((card) => card.color === FAINT).map((card) => Number(card.chunk[2])).every((score) => score < Math.min(...trace.shipped.map((chunk) => chunk[2]))), true);
  assert.ok(picked.written.some((entry) => entry.text === 'chosen: the 4 highest scores' && entry.x === X_RIGHT && entry.y === poolY(2)) && picked.written.some((entry) => entry.text === 'left out: 3 chunks, in grey' && entry.x === X_RIGHT && entry.y === poolY(3))
    && picked.written.some((entry) => entry.text === data.question && entry.x === X_RIGHT && entry.y === poolY(0) && entry.color === INK));
  assert.ok(X_LEFT + AT_TEXT + 43 * 6.3 * 1.1 + 12 < X_RIGHT && X_RIGHT + AT_TEXT + 42 * 6.3 * 1.1 + 12 < W && AT_PLACE > 7 * 6.3 * 1.1 + 4 && AT_SCORE - AT_PLACE > 2 * 6.3 * 1.1 && AT_TEXT - AT_SCORE > 4 * 6.3 * 1.1 + 6 && poolY(6) + 8 < LIST_TOP - 20 - 14 && poolY(1) - poolY(0) === LINE && poolY(0) === POOL_TOP,
    'the longest name of a document ends before its place, a line of the left ends before the right begins, and the chunks of the pages end above the listings');
});

test('as shipped the four chosen chunks stand best first, and the place of a step that stands before an earlier step is red', () => {
  const before = drawn(beatOf('shipped').start + 0.4 + 2.2);
  assert.deepEqual(leftOf(before).map((card) => [lineOf(card.y), card.chunk, card.placeColor]), trace.shipped.map((chunk, index) => [index, asText(chunk), INK]), 'the four chosen chunks, best first');
  const marked = drawn(endOf('shipped'));
  assert.deepEqual(leftOf(marked).map((card) => [card.chunk[0], card.chunk[1], card.placeColor, card.color]), [['guide', 4, RED, INK], ['guide', 1, INK, INK], ['faq', 2, INK, INK], ['guide', 3, INK, INK]]);
  assert.deepEqual(leftOf(marked).map((card) => Number(card.chunk[2])), [0.88, 0.84, 0.8, 0.79], 'the scores fall from the top');
  assert.deepEqual([leftOf(marked).filter((card) => card.placeColor === RED).map((card) => card.chunk[1]), trace.stepsShipped[0], Math.max(...trace.stepsShipped)], [[4], 4, 4], 'the red place is the last of the chosen steps, which stands first');
  assert.ok(marked.written.some((entry) => entry.text === 'as shipped, best first' && entry.x === X_LEFT && entry.y === LIST_TOP - 20 && entry.color === RED));
  assert.deepEqual(leftOf(drawn(beatOf('shipped').start + 0.4 + 0.9)).map((card) => card.chunk[1]), [4, 1], 'the listing fills from the best chunk down');
  assert.deepEqual([rightOf(marked).length, flyingOf(marked).length, poolOf(marked).length], [0, 0, 7]);
});

test('by the rule the same four chunks move one after another into reading order, with the places of the first document in green', () => {
  const settled = drawn(endOf('ruled'));
  assert.deepEqual(rightOf(settled).map((card) => [lineOf(card.y), card.chunk, card.placeColor, card.color]), trace.ruled.map((chunk, index) => [index, asText(chunk), chunk[0] === 'guide' ? GREEN : INK, INK]), 'guide 1, guide 3, guide 4, and then faq 2');
  assert.deepEqual([leftOf(settled).map((card) => card.chunk), rightOf(settled).map((card) => card.chunk).sort()], [trace.shipped.map(asText), trace.shipped.map(asText).sort()], 'the listing that shipped stays at the left, and the right holds the same four chunks');
  assert.ok(settled.written.some((entry) => entry.text === 'by the rule, in reading order' && entry.x === X_RIGHT && entry.y === LIST_TOP - 20 && entry.color === GREEN));
  const first = beatOf('move').start + 0.4 + 0.45;
  assert.ok(near(scene(first).moved, 0.5));
  assert.deepEqual(flyingOf(drawn(first)).map((card) => [card.chunk[0], card.chunk[1], Math.round(card.x * 1000) / 1000, Math.round(lineOf(card.y) * 1000) / 1000]), [['guide', 1, (X_LEFT + X_RIGHT) / 2, 0.5]], 'the first step is halfway from line 2 of the left listing to line 1 of the right');
  const third = beatOf('move').start + 0.4 + 2.25;
  assert.ok(near(scene(third).moved, 2.5));
  assert.deepEqual([rightOf(drawn(third)).map((card) => card.chunk[1]), flyingOf(drawn(third)).map((card) => [card.chunk[1], Math.round(lineOf(card.y) * 1000) / 1000]), rightOf(drawn(third)).map((card) => card.placeColor)], [[1, 3], [[4, 1]], [INK, INK]],
    'two steps have arrived, and the last step is halfway from line 1 to line 3; the places turn green only when all have arrived');
  for (let t = beatOf('move').start; t <= endOf('ruled'); t += 0.05) {
    const picture = drawn(t);
    assert.ok(flyingOf(picture).length <= 1 && leftOf(picture).length === 4, `one chunk moves at a time, at ${t.toFixed(2)}`);
    assert.deepEqual(rightOf(picture).map((card) => card.chunk), trace.ruled.slice(0, rightOf(picture).length).map(asText), 'the right listing fills in reading order');
  }
});

test('the steps come in order, and the practice variation puts a line of its own where a place is missing', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where = `at ${t.toFixed(2)}`;
    assert.ok(now.pool >= 0 && now.pool <= 7 + 1e-9 && now.listed <= 4 + 1e-9 && now.moved <= 4 + 1e-9, where);
    if (now.picked > 0) assert.ok(near(now.pool, 7), where);
    if (now.listed > 0) assert.equal(now.picked, 1, where);
    if (now.wrong > 0) assert.ok(near(now.listed, 4), where);
    if (now.moved > 0) assert.equal(now.wrong, 1, where);
    if (now.right > 0) assert.ok(near(now.moved, 4), where);
    if (now.shippedLine > 0) assert.equal(now.right, 1, where);
    if (now.ruleLine > 0) assert.equal(now.shippedLine, 1, where);
    if (now.gap > 0) assert.equal(now.ruleLine, 1, where);
    if (now.practiceLine > 0) assert.equal(now.gap, 1, where);
  }
  const before = drawn(endOf('totals'));
  assert.deepEqual([rightOf(before).map((card) => lineOf(card.y)), before.written.filter((entry) => entry.color === AMBER && entry.y < 440).length], [[0, 1, 2, 3], 0], 'before the practice variation the four chunks stand on four lines, and nothing but the key is amber');
  const end = drawn(timeline.duration);
  assert.deepEqual(rightOf(end).map((card) => [card.chunk[0], card.chunk[1], lineOf(card.y)]), [['guide', 1, 0], ['guide', 3, 2], ['guide', 4, 3], ['faq', 2, 4]], 'the chunks after the gap have moved down by one line');
  const gap = end.written.filter((entry) => entry.text === GAP);
  assert.deepEqual(gap.map((entry) => [entry.x, lineOf(entry.y), entry.color]), [[X_RIGHT + AT_TEXT, 1, AMBER]], 'the line of the gap stands between place 1 and place 3 of the guide');
  const lines = [...rightOf(end).map((card) => [card.y, card.chunk[3]]), ...gap.map((entry) => [entry.y, entry.text])].sort((one, other) => one[0] - other[0]).map(([, text]) => text);
  assert.deepEqual(lines, trace.practice.lines, 'read from the top, the right listing is what the practice answer prints');
  assert.deepEqual([lines.filter((line) => line === GAP).length, trace.practice.gaps, listY(4) + 8 < 386 - 14], [1, 1, true]);
  const totals = drawn(beatOf('totals').start + 1.2);
  assert.deepEqual(totals.written.filter((entry) => entry.y > 376 && entry.y < 430).map((entry) => entry.color), [RED], 'the result as shipped comes before the result of the rule');
});

test('the final scene holds the chunks, both listings, and the three results, and drawScene runs against a bare 2D context at sampled moments', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual([end.pool, end.picked, end.listed, end.wrong, end.moved, end.right, end.shippedLine, end.ruleLine, end.gap, end.practiceLine], [7, 1, 4, 1, 4, 1, 1, 1, 1, 1]);
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    const values = [now.pool, now.picked, now.listed, now.wrong, now.moved, now.right, now.shippedLine, now.ruleLine, now.gap, now.practiceLine];
    if (before) values.forEach((value, index) => assert.ok(value >= before[index] - 1e-9, `nothing is taken back at ${t}`));
    assert.ok(now.caption.length > 20);
    before = values;
  }
  const { ctx, calls, written } = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  written.length = 0;
  drawScene(ctx, scene(timeline.duration));
  for (const needed of ['fillRect', 'fillText']) assert.ok(calls.has(needed), needed);
  const texts = written.map((entry) => entry.text);
  for (const text of ['the score decides which chunks go into the prompt, and the document decides in which order', 'a line is one chunk: its document, its place in the document, its score for the question, and what it says',
    'the chunks of the pages, as they stand there', 'the question', 'as shipped: the steps of the guide are read in the order 4, 1, 3, so the last step comes first', 'by the rule: the same 4 chunks, with the steps of the guide in the order 1, 3, 4',
    'practice: place 2 of the guide was not chosen, and a line in the prompt says so: gaps marked: 1', 'a step that stands before an earlier step', 'the steps of a document, in order', 'amber: a place is missing here (practice)']) assert.ok(texts.includes(text), text);
  assert.deepEqual(written.filter((entry) => entry.y > 376 && entry.y < 430).map((entry) => [entry.color, entry.x, entry.y]), [[RED, X_LEFT, 386], [GREEN, X_LEFT, 404], [AMBER, X_LEFT, 422]]);
  assert.deepEqual(written.filter((entry) => entry.y === 451).map((entry) => [entry.text, entry.color]), [['4', RED], ['a step that stands before an earlier step', DIM], ['1', GREEN], ['the steps of a document, in order', DIM], ['amber: a place is missing here (practice)', AMBER]],
    'the key has a red place, a green place, and the amber line of the practice variation');
  const key = drawn(timeline.duration);
  assert.deepEqual([poolOf(key).length, leftOf(key).length, rightOf(key).length, flyingOf(key).length], [7, 4, 4, 0]);
  const picture = (seconds) => { const out = drawn(seconds); return JSON.stringify([out.written, out.rects]); };
  assert.equal(picture(timeline.duration), picture(timeline.duration + 60), 'the still picture is the frame the animation rests on');
});
