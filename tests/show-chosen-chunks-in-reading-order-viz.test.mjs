// The lesson animation must replay the real listings: its trace is compared
// with the fixture the Python suite derives from solution.py,
// practice_answer.py, and starter.py, its timeline must be a reading pace, and
// its scenes must stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, byScore, inReadingOrder, places, withGaps, withGapsShipped, firstGap, poolY, listY,
  X_LEFT, X_RIGHT, AT_PLACE, AT_SCORE, AT_TEXT, LINE, POOL_TOP, LIST_TOP, W, H, CHAR, widthOf } from '../scenarios/show-chosen-chunks-in-reading-order/visuals/readingOrderModel.js';
import { DROP, CLOSE_IN, ease } from '../src/viz/lessonMotion.js';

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
// A context that writes down the text, the rectangles and the rings around boxes that are drawn, with their color,
// and the font of each text.
function recorder() {
  const calls = new Set();
  const written = [];
  const rects = [];
  const strokes = [];
  const state = { globalAlpha: 1 };
  const ctx = new Proxy({}, {
    get: (target, name) => (name === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(name));
      if (name === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle, alpha: state.globalAlpha, align: state.textAlign, font: state.font });
      if (name === 'fillRect') rects.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.fillStyle, alpha: state.globalAlpha });
      if (name === 'rect') strokes.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.strokeStyle, alpha: state.globalAlpha, width: state.lineWidth });
      return undefined;
    }),
    set: (target, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written, rects, strokes };
}
// The picture at rest, which the tests above read: the scene without its motion, as a reader with motion off sees it
// at every moment; and the picture in motion.
const resting = (seconds, of = scene) => ({ ...of(seconds), motion: undefined });
const drawn = (seconds, of = scene) => { const out = recorder(); drawScene(out.ctx, resting(seconds, of)); return out; };
const moving = (seconds, of = scene) => { const out = recorder(); drawScene(out.ctx, of(seconds)); return out; };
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

// ------------------------------------------------------------------ motion
// Two pictures are the same where every text, box and ring is the same, numbers to a millionth. A progress within
// a billionth of its start or of its end is that start or that end; the step at t; how far a part of a step has come
// at t, at an even pace over `duration` seconds from `from_` seconds into its step; and a ring of a step at t: it
// closes from CLOSE_IN px out in 0.3 seconds, holds, and fades in 0.4 seconds from 0.35 seconds after it came.
const same = (one_, other_) => (Array.isArray(one_) ? Array.isArray(other_) && one_.length === other_.length && one_.every((each, index) => same(each, other_[index]))
  : (typeof one_ === 'number' && typeof other_ === 'number' ? Math.abs(one_ - other_) < 1e-6 : one_ === other_));
const pictureOf = (picture) => [picture.written.map((each) => [each.text, each.x, each.y, each.color, each.alpha, each.align]), picture.rects.map((each) => [each.x, each.y, each.w, each.h, each.color, each.alpha]),
  picture.strokes.map((each) => [each.x, each.y, each.w, each.h, each.color, each.alpha, each.width])];
const snapped = (p) => (p > 1 - 1e-9 ? 1 : (p < 1e-9 ? 0 : p));
const stepAt = (line, t) => { const found = line.beats.findIndex((beat) => t < beat.start + beat.duration); return found < 0 ? line.beats.length - 1 : found; };
const comeAt = (line, t, kind, from_, duration) => {
  const of = line.beats.findIndex((beat) => beat.kind === kind), now = stepAt(line, Math.min(t, line.duration));
  return now > of ? 1 : (now < of ? 0 : Math.max(0, Math.min(1, (Math.min(t, line.duration) - line.beats[of].start - from_) / duration)));
};
const ringAt = (line, t, kind, start, [x, top, wide, high], color) => {
  const of = line.beats.findIndex((beat) => beat.kind === kind);
  if (stepAt(line, Math.min(t, line.duration)) !== of) return [];
  const local = Math.min(t, line.duration) - line.beats[of].start, close = snapped(Math.max(0, Math.min(1, (local - start) / 0.3))), gone = snapped(Math.max(0, Math.min(1, (local - (start + 0.35)) / 0.4)));
  const out = CLOSE_IN * (1 - ease(close));
  return close > 0 && gone < 1 ? [[x - out, top - out, wide + 2 * out, high + 2 * out, color, 1 - gone, 1.5]] : [];
};
const boxes = (picture) => picture.strokes.map((each) => [each.x, each.y, each.w, each.h, each.color, each.alpha, each.width]);
const awayOf = (p) => DROP * (1 - ease(p));
const inStepOf = (c, kind, seconds) => c.line.beats.find((beat) => beat.kind === kind).start + seconds;
const inStep = (kind, seconds) => beatOf(kind).start + seconds;
const sizeOf = (entry) => Number(/([\d.]+)px/.exec(entry.font)[1]);
const rightEdge = (entry) => (entry.align === 'right' ? entry.x : entry.x + entry.text.length * 0.6 * sizeOf(entry));
const textAt = (picture, text) => picture.written.filter((each) => each.text === text).map((each) => [each.x, each.y, each.alpha]);
const SHIPPED_LINE = 'as shipped: the steps of the guide are read in the order 4, 1, 3, so the last step comes first', RULE_LINE = 'by the rule: the same 4 chunks, with the steps of the guide in the order 1, 3, 4';
const PRACTICE_LINE = 'practice: place 2 of the guide was not chosen, and a line in the prompt says so: gaps marked: 1';
// A run: other chunks, with the question and the gap of the lesson unless they change.
const other = (changes) => { const given = { ...data, ...changes, practice: { ...data.practice, ...changes.practice } }; const traced = buildTrace(given); const line = buildTimeline(traced); return { given, traced, line, of: (seconds) => sceneAt(line, traced, given, seconds) }; };
// The lines of the practice answer another way: a gap before each chunk whose place is more than one past the place
// of the chunk before it in the same document.
const linesAnother = (listing, gap) => listing.flatMap(([document, place, text], number) => (number > 0 && listing[number - 1][0] === document && place - listing[number - 1][1] > 1 ? [gap, text] : [text]));
// Where the captions point in a run, worked out here from the best chunks and the reading order found another way.
// A ring stands 3 px around a text at 6.3 px a character, where a canvas cannot measure, from 11 px over its foot to
// 3 px under it. In white around the question 3.5 seconds into the first step; in white around the score of each
// chosen chunk, best first, from 1.5 seconds into the step of the choice, the last 0.9 seconds after the first;
// around each place of the document of the best chunk in the listing as shipped, in the order it is read, red where
// a smaller place of it comes later and white where none does, from 3.0 seconds, the last 0.6 seconds after the
// first; in green around its places in reading order from 1.2 seconds into the step of the rule, the last 0.6
// seconds after the first, and in white around the document of the first chunk of another page 2.4 seconds in; in
// red around the order of the places in the line as shipped, as that line is drawn, 2.3 seconds into the step of the
// results, and in green around the order in the line of the rule 2.9 seconds in; and, in the practice variation, in
// amber around the first line of a gap 2.1 seconds in, and in white around the places of the lines on either side of
// it, from 2.6 seconds, 0.3 seconds apart.
const textBox = (text, x, y) => [x - 3, y - 11, 6.3 * text.length + 6, 14];
function scheduleOf(c) {
  const { chunks, k, question, practice } = c.given, shipped = byScoreAnother(chunks, k), ruled = readingOrderAnother(shipped), document = shipped[0][0], out = [];
  const inTurn = (list, kind, from_, spread, each) => list.forEach((item, order) => out.push([kind, from_ + (spread * order) / Math.max(1, list.length - 1), ...each(item)]));
  const rowsOf = (listing) => listing.flatMap((chunk, row) => (chunk[0] === document ? [row] : []));
  out.push(['pool', 3.5, textBox(question, X_RIGHT, poolY(0)), INK]);
  inTurn(shipped, 'chosen', 1.5, 0.9, (chunk) => [textBox(two(chunk[2]), X_LEFT + AT_SCORE, poolY(chunks.indexOf(chunk))), INK]);
  inTurn(rowsOf(shipped), 'shipped', 3.0, 0.6, (row) => [textBox(String(shipped[row][1]), X_LEFT + AT_PLACE, listY(row)),
    Math.min(Infinity, ...shipped.slice(row + 1).filter((later) => later[0] === document).map((later) => later[1])) < shipped[row][1] ? RED : INK]);
  inTurn(rowsOf(ruled), 'ruled', 1.2, 0.6, (row) => [textBox(String(ruled[row][1]), X_RIGHT + AT_PLACE, listY(row)), GREEN]);
  const follows = ruled.findIndex((chunk) => chunk[0] !== document);
  out.push(['ruled', 2.4, textBox(ruled[follows][0], X_RIGHT, listY(follows)), INK]);
  const end = drawn(c.line.duration, c.of).written, shippedLine = end.find((each) => each.y === 386).text, ruleLine = end.find((each) => each.y === 404).text;
  const orderShipped = rowsOf(shipped).map((row) => shipped[row][1]).join(', '), orderRuled = rowsOf(ruled).map((row) => ruled[row][1]).join(', ');
  out.push(['totals', 2.3, textBox(orderShipped, X_LEFT + 6.3 * shippedLine.indexOf(`${orderShipped}, so`), 386), RED], ['totals', 2.9, textBox(orderRuled, X_LEFT + 6.3 * (ruleLine.length - orderRuled.length), 404), GREEN]);
  const lines = linesAnother(practice.listing, practice.gap), gapRow = lines.indexOf(practice.gap);
  out.push(['practice', 2.1, textBox(practice.gap, X_RIGHT + AT_TEXT, listY(gapRow)), AMBER]);
  inTurn([gapRow - 1, gapRow + 1], 'practice', 2.6, 0.3, (row) => [textBox(String(ruled.find((chunk) => chunk[3] === lines[row])[1]), X_RIGHT + AT_PLACE, listY(row)), INK]);
  return out;
}
// The runs the motion is checked on: the lesson, and two others. In the first two places of the guide come too soon,
// 4 and then 3. In the second the best chunk is of the faq, five chunks are chosen, place 2 of the faq comes before
// place 1 of the guide, which is not a step of the faq, and the gap of the practice variation stands on the third
// line, between the places 2 and 4.
const RUNS = [{ name: 'the lesson', given: data, traced: trace, line: timeline, of: scene },
  { name: 'two steps too soon', ...other({ chunks: [['guide', 1, 0.7, 'open the export page'], ['guide', 3, 0.85, 'import the file'], ['guide', 4, 0.9, 'delete the old data'], ['faq', 2, 0.6, 'members do not move'], ['pricing', 1, 0.2, 'the team plan is free']], k: 4,
    practice: { listing: [['guide', 1, 'open the export page'], ['guide', 3, 'import the file'], ['guide', 4, 'delete the old data'], ['faq', 2, 'members do not move']] } }) },
  { name: 'the faq first, five chosen', ...other({ chunks: [['guide', 2, 0.85, 'wait for the mail'], ['faq', 1, 0.9, 'a workspace has fifty seats'], ['faq', 2, 0.6, 'members do not move'], ['faq', 4, 0.95, 'ask the owner first'], ['guide', 1, 0.55, 'start the export'],
    ['pricing', 1, 0.1, 'the team plan is free']], k: 5, practice: { listing: [['faq', 1, 'a workspace has fifty seats'], ['faq', 2, 'members do not move'], ['faq', 4, 'ask the owner first'], ['guide', 1, 'start the export'], ['guide', 2, 'wait for the mail']] } }) }];
const runNamed = (name) => RUNS.find((each) => each.name === name);

// The picture in motion at t, worked out from the picture at rest at t and from the runs: each text that fades in
// lowered by the eased rest of its strength; each chunk that moves into reading order with the eased share of its
// way, and moved down by the eased share of the lines of the gaps before it; and the rings where the captions point.
function inMotion(c, t) {
  const rest = drawn(t, c.of), line = c.line, k = c.given.k, moved = comeAt(line, t, 'move', 0.4, 3.6) * k, gap = comeAt(line, t, 'practice', 0.6, 0.6);
  const shipped = byScoreAnother(c.given.chunks, k), ruled = readingOrderAnother(shipped), lines = linesAnother(c.given.practice.listing, c.given.practice.gap), OFFSETS = [0, AT_PLACE, AT_SCORE, AT_TEXT];
  const spots = ruled.map((chunk, index) => {
    const move = Math.max(0, Math.min(1, moved - index)), from = shipped.indexOf(chunk), shift = (lines.indexOf(chunk[3]) - index) * LINE;
    const spot = (p, g) => [X_LEFT + (X_RIGHT - X_LEFT) * p, listY(from) + (listY(index) - listY(from)) * p + shift * g];
    return { parts: [chunk[0], String(chunk[1]), two(chunk[2]), chunk[3]], move, rest: spot(move, gap), motion: spot(ease(move), ease(gap)) };
  });
  const written = rest.written.map((each) => {
    for (const s of spots) {
      const part = OFFSETS.findIndex((offset, index) => s.move > 0 && near(each.x, s.rest[0] + offset) && near(each.y, s.rest[1]) && each.text === s.parts[index]);
      if (part >= 0) return [each.text, s.motion[0] + OFFSETS[part], s.motion[1], each.color, each.alpha, each.align];
    }
    return [each.text, each.x, each.y + awayOf(each.alpha), each.color, each.alpha, each.align];
  });
  return [written, rest.rects.map((each) => [each.x, each.y, each.w, each.h, each.color, each.alpha]), scheduleOf(c).flatMap(([kind, start, box, color]) => ringAt(line, t, kind, start, box, color))];
}

test('in motion the chunks of the pages rise into their lines one after another, and a white ring closes around the question once all stand', () => {
  // 1.0 seconds in, 1.4 chunks: the first whole and the second, guide 2, at 0.4 strength 8 * (1 - 4 * 0.4^3) = 5.952
  // px low with all four of its parts, where at rest it stands in its line; the third not there yet.
  const early = inStep('pool', 1.0);
  assert.ok(same([poolOf(moving(early)).map((card) => [card.chunk[0], card.chunk[1], card.y, card.alpha]), poolOf(drawn(early)).map((card) => [card.chunk[1], card.y, card.alpha])],
    [[['guide', 1, 102, 1], ['guide', 2, 125.952, 0.4]], [[1, 102, 1], [2, 120, 0.4]]]), 'the second chunk rising in');
  // From 3.5 seconds a white ring closes around the question, 42 characters: 3.59 seconds in 0.3 closed,
  // 6 * (1 - 4 * 0.3^3) = 5.352 px out, and 4.01 seconds in closed and 0.4 gone.
  assert.ok(same([boxes(moving(inStep('pool', 3.59))), boxes(moving(inStep('pool', 4.01)))], [[[461.648, 85.648, 281.304, 24.704, INK, 1, 1.5]], [[467, 91, 270.6, 14, INK, 0.6, 1.5]]]), 'the ring around the question');
  assert.deepEqual([boxes(moving(inStep('pool', 3.49))), boxes(moving(inStep('pool', 4.26))), boxes(moving(early)), drawn(inStep('pool', 3.59)).strokes], [[], [], [], []], 'none before it comes, once it is gone, earlier, or at rest');
});

test('in motion the words of the choice rise in, and white rings close around the four chosen scores, best first', () => {
  // 0.74 seconds in, 0.3 of the way: both lines of words at 0.3 strength 7.136 px low, where at rest they stand in
  // their lines, and no chunk grey yet.
  const words = inStep('chosen', 0.74);
  assert.ok(same([textAt(moving(words), 'chosen: the 4 highest scores'), textAt(moving(words), 'left out: 3 chunks, in grey'), textAt(drawn(words), 'chosen: the 4 highest scores'), poolOf(moving(words)).map((card) => card.color)],
    [[[470, 145.136, 0.3]], [[470, 163.136, 0.3]], [[470, 138, 0.3]], [INK, INK, INK, INK, INK, INK, INK]]), 'the words rising in');
  // From 1.5 seconds, 0.3 seconds apart, a ring closes around the scores 0.88, 0.84, 0.80 and 0.79 on the lines 4, 1,
  // 6 and 3, 31.2 by 14 px: 1.59 seconds in the first 0.3 closed; 2.19 seconds in the first 0.85 gone, the second
  // closed and 0.1 gone, and the third 0.3 closed.
  assert.ok(same([boxes(moving(inStep('chosen', 1.59))), boxes(moving(inStep('chosen', 2.19)))], [[[97.648, 139.648, 41.904, 24.704, INK, 1, 1.5]],
    [[103, 145, 31.2, 14, INK, 0.15, 1.5], [103, 91, 31.2, 14, INK, 0.9, 1.5], [97.648, 175.648, 41.904, 24.704, INK, 1, 1.5]]]), 'the rings around the chosen scores');
  assert.deepEqual([boxes(moving(inStep('chosen', 1.49))), boxes(moving(inStep('chosen', 3.16))), drawn(inStep('chosen', 1.59)).strokes], [[], [], []], 'none before the first comes, once the last is gone, or at rest');
});

test('in motion the listing as shipped rises in row by row with its heading, and rings close around the places of the guide in the order they are read, red around the one that comes too soon', () => {
  // 0.55 seconds in, 0.3 of the first row: the heading and the first row at 0.3 strength 7.136 px low; 1.1 seconds
  // in, the first row whole and the second, guide 1, at 0.4 strength 5.952 px low, where at rest it stands in its line.
  const first = inStep('shipped', 0.55), second = inStep('shipped', 1.1);
  assert.ok(same([textAt(moving(first), 'as shipped, best first'), leftOf(moving(first)).map((card) => [card.chunk[1], card.y, card.alpha]), leftOf(moving(second)).map((card) => [card.chunk[1], card.y, card.alpha]),
    leftOf(drawn(second)).map((card) => [card.chunk[1], card.y, card.alpha])], [[[28, 255.136, 0.3]], [[4, 275.136, 0.3]], [[4, 268, 1], [1, 291.952, 0.4]], [[4, 268, 1], [1, 286, 0.4]]]), 'the listing rising in');
  // From 3.0 seconds, 0.3 seconds apart, a ring closes around the places 4, 1 and 3 of the guide, 12.3 by 14 px, red
  // around 4 and white around 1 and 3: 3.09 seconds in the first 0.3 closed; 3.69 seconds in the first 0.85 gone, the
  // second closed and 0.1 gone, and the third 0.3 closed.
  assert.ok(same([boxes(moving(inStep('shipped', 3.09))), boxes(moving(inStep('shipped', 3.69)))], [[[75.648, 251.648, 23.004, 24.704, RED, 1, 1.5]],
    [[81, 257, 12.3, 14, RED, 0.15, 1.5], [81, 275, 12.3, 14, INK, 0.9, 1.5], [75.648, 305.648, 23.004, 24.704, INK, 1, 1.5]]]), 'the rings around the places of the guide');
  assert.deepEqual([boxes(moving(inStep('shipped', 2.99))), boxes(moving(inStep('shipped', 4.36))), drawn(inStep('shipped', 3.09)).strokes], [[], [], []], 'none before the first comes, once the last is gone, or at rest');
});

test('in motion each chunk moves into reading order with an ease, one after another, and the heading of the rule rises in with the first', () => {
  // 0.76 seconds in, the first chunk, guide 1, 0.4 of the way from the second line of the left listing to the first
  // of the right: 442 * 0.256 = 113.152 px across and 18 * 0.256 = 4.608 px up, where at rest 176.8 and 7.2, and the
  // heading at 0.4 strength 5.952 px low; 2.56 seconds in, guide 4 0.4 of the way from the first line to the third.
  const first = inStep('move', 0.76), third = inStep('move', 2.56);
  const flying = (picture) => flyingOf(picture).map((card) => [card.chunk[1], card.x, card.y]);
  assert.ok(same([flying(moving(first)), flying(drawn(first)), textAt(moving(first), 'by the rule, in reading order'), flying(moving(third)), flying(drawn(third))],
    [[[1, 141.152, 281.392]], [[1, 204.8, 278.8]], [[470, 253.952, 0.4]], [[4, 141.152, 277.216]], [[4, 204.8, 282.4]]]), 'the chunks moving');
  for (let t = beatOf('move').start; t < beatOf('move').start + beatOf('move').duration; t += 0.05) assert.equal(moving(t).strokes.length, 0, `no ring while the chunks move, at ${t.toFixed(2)}`);
});

test('in the listing of the rule green rings close around the places of the guide in order, and then a white ring around the faq, which follows', () => {
  // From 1.2 seconds, 0.3 seconds apart, a green ring closes around the places 1, 3 and 4, 12.3 by 14 px, and from
  // 2.4 a white ring around faq, 24.9 by 14 px: 1.29 seconds in the first 0.3 closed; 1.89 seconds in the first 0.85
  // gone, the second closed and 0.1 gone, and the third 0.3 closed; 2.49 seconds in the third 0.85 gone and the white
  // 0.3 closed.
  assert.ok(same([boxes(moving(inStep('ruled', 1.29))), boxes(moving(inStep('ruled', 1.89))), boxes(moving(inStep('ruled', 2.49)))], [[[517.648, 251.648, 23.004, 24.704, GREEN, 1, 1.5]],
    [[523, 257, 12.3, 14, GREEN, 0.15, 1.5], [523, 275, 12.3, 14, GREEN, 0.9, 1.5], [517.648, 287.648, 23.004, 24.704, GREEN, 1, 1.5]], [[523, 293, 12.3, 14, GREEN, 0.15, 1.5], [461.648, 305.648, 35.604, 24.704, INK, 1, 1.5]]]), 'the rings of the listing of the rule');
  assert.deepEqual([boxes(moving(inStep('ruled', 1.19))), boxes(moving(inStep('ruled', 3.16))), drawn(inStep('ruled', 1.29)).strokes], [[], [], []], 'none before the first comes, once the last is gone, or at rest');
});

test('in motion the two lines of the results rise in, and rings close around the order of the places in each, red and then green', () => {
  assert.ok(same([textAt(moving(inStep('totals', 0.65)), SHIPPED_LINE), textAt(moving(inStep('totals', 1.55)), RULE_LINE), textAt(drawn(inStep('totals', 1.55)), RULE_LINE)], [[[28, 393.136, 0.3]], [[28, 411.136, 0.3]], [[28, 404, 0.3]]]), 'the lines rising in');
  // A red ring closes around 4, 1, 3, where the 57 characters before it end, from 2.3 seconds, and a green ring around
  // 1, 3, 4, where the 73 before it end, from 2.9, each 50.1 by 14 px: 2.39 seconds in the first 0.3 closed; 2.99
  // seconds in the first 0.85 gone and the second 0.3 closed.
  assert.ok(same([boxes(moving(inStep('totals', 2.39))), boxes(moving(inStep('totals', 2.99)))], [[[378.748, 369.648, 60.804, 24.704, RED, 1, 1.5]],
    [[384.1, 375, 50.1, 14, RED, 0.15, 1.5], [479.548, 387.648, 60.804, 24.704, GREEN, 1, 1.5]]]), 'the rings around the two orders');
  assert.deepEqual([boxes(moving(inStep('totals', 2.29))), boxes(moving(inStep('totals', 3.66))), drawn(inStep('totals', 2.39)).strokes], [[], [], []], 'none before the first comes, once the last is gone, or at rest');
});

test('in motion the line of the gap rises in as the chunks after it move down with an ease, and an amber ring closes around it and then white rings around the places on either side', () => {
  // 0.84 seconds in, 0.4 of the way: the line of the gap at 0.4 strength 5.952 px low on the second line, and the
  // three chunks after it 18 * 0.256 = 4.608 px down, where at rest 7.2; guide 1 stays on the first line. 1.55 seconds
  // in, the practice line at 0.3 strength 7.136 px low.
  const coming = inStep('practice', 0.84), places_ = (picture) => rightOf(picture).map((card) => [card.chunk[1], card.y]);
  assert.ok(same([textAt(moving(coming), GAP), places_(moving(coming)), places_(drawn(coming)), textAt(moving(inStep('practice', 1.55)), PRACTICE_LINE)],
    [[[590, 291.952, 0.4]], [[1, 268], [3, 290.608], [4, 308.608], [2, 326.608]], [[1, 268], [3, 293.2], [4, 311.2], [2, 329.2]], [[28, 429.136, 0.3]]]), 'the gap coming in');
  // From 2.1 seconds an amber ring closes around the line of the gap, 270.6 by 14 px, and from 2.6 and 2.9 white rings
  // around the places 1 and 3: 2.19 seconds in the amber 0.3 closed; 2.99 seconds in the first white closed and 0.1
  // gone, and the second 0.3 closed.
  assert.ok(same([boxes(moving(inStep('practice', 2.19))), boxes(moving(inStep('practice', 2.99)))], [[[581.648, 269.648, 281.304, 24.704, AMBER, 1, 1.5]],
    [[523, 257, 12.3, 14, INK, 0.9, 1.5], [517.648, 287.648, 23.004, 24.704, INK, 1, 1.5]]]), 'the rings around the gap and the places beside it');
  assert.deepEqual([boxes(moving(inStep('practice', 2.09))), boxes(moving(inStep('practice', 3.66))), drawn(inStep('practice', 2.19)).strokes], [[], [], []], 'none before the first comes, once the last is gone, or at rest');
});

test('in the other runs the rings close only where the captions point', () => {
  const at_ = (name, kind, seconds) => { const c = runNamed(name); return boxes(moving(inStepOf(c, kind, seconds), c.of)); };
  const captions = RUNS.slice(1).map((c) => c.line.beats.map((beat) => beat.caption).join(' '));
  for (const [index, phrase] of [[0, 'The 4 chunks with the highest score are chosen: 0.90, 0.85, 0.70, and 0.60'], [0, 'The steps of the guide are read in the order 4, 3, 1: the last step comes first'],
    [1, 'The 5 chunks with the highest score are chosen: 0.95, 0.90, 0.85, 0.60, and 0.55'], [1, 'The steps of the faq are read in the order 4, 1, 2: the last step comes first'],
    [1, 'the steps of the faq are read in the order 1, 2, 4, and the chunk of the guide page follows'], [1, 'place 3 of the faq was not chosen. A line that says so stands between places 2 and 4: gaps marked: 1']]) assert.ok(captions[index].includes(phrase), phrase);
  // Two steps too soon: the first ring of the choice around 0.90 on the third line of the pages, and red rings around
  // the places 4 and 3 of the guide, 0.3 seconds apart, and then a white one around 1.
  assert.ok(same([at_('two steps too soon', 'chosen', 1.59), at_('two steps too soon', 'shipped', 3.39), at_('two steps too soon', 'shipped', 3.69)], [[[97.648, 121.648, 41.904, 24.704, INK, 1, 1.5]],
    [[81, 257, 12.3, 14, RED, 0.9, 1.5], [75.648, 269.648, 23.004, 24.704, RED, 1, 1.5]], [[81, 257, 12.3, 14, RED, 0.15, 1.5], [81, 275, 12.3, 14, RED, 0.9, 1.5], [75.648, 287.648, 23.004, 24.704, INK, 1, 1.5]]]), 'the rings of two steps too soon');
  // The faq first, five chosen: five rings of the choice over the same window, 0.225 seconds apart, so that 2.265
  // seconds in the second is 0.475 gone, the third closed, and the fourth, around 0.60 on the third line, 0.3 closed;
  // the places 4, 1 and 2 of the faq as shipped, on the lines 1, 2 and 4, red around 4 alone, since the place 1 after
  // place 2 is of the guide; the white ring around the guide that follows, 37.5 by 14 px; the orders where the 55 and
  // the 71 characters before them end; and the gap on the third line, between the places 2 and 4.
  assert.ok(same([at_('the faq first, five chosen', 'chosen', 2.265), at_('the faq first, five chosen', 'shipped', 3.69), at_('the faq first, five chosen', 'ruled', 2.49), at_('the faq first, five chosen', 'totals', 2.99),
    at_('the faq first, five chosen', 'practice', 2.19), at_('the faq first, five chosen', 'practice', 2.99)], [[[103, 109, 31.2, 14, INK, 0.525, 1.5], [103, 91, 31.2, 14, INK, 1, 1.5], [97.648, 121.648, 41.904, 24.704, INK, 1, 1.5]],
    [[81, 257, 12.3, 14, RED, 0.15, 1.5], [81, 275, 12.3, 14, INK, 0.9, 1.5], [75.648, 305.648, 23.004, 24.704, INK, 1, 1.5]],
    [[523, 293, 12.3, 14, GREEN, 0.15, 1.5], [461.648, 305.648, 48.204, 24.704, INK, 1, 1.5]], [[371.5, 375, 50.1, 14, RED, 0.15, 1.5], [466.948, 387.648, 60.804, 24.704, GREEN, 1, 1.5]],
    [[581.648, 287.648, 281.304, 24.704, AMBER, 1, 1.5]], [[523, 275, 12.3, 14, INK, 0.9, 1.5], [517.648, 305.648, 23.004, 24.704, INK, 1, 1.5]]]), 'the rings of the faq first');
  // At rest at the end of the step as shipped, the places that stand before an earlier step of their page are red:
  // 4 and 3 of the guide in the first run, and in the second 4 of the faq and 2 of the guide, before its place 1.
  const redAt = (name) => { const c = runNamed(name); return leftOf(drawn(inStepOf(c, 'shipped', 4.5), c.of)).map((card) => [card.chunk[0], card.chunk[1], card.placeColor]); };
  assert.deepEqual([redAt('two steps too soon'), redAt('the faq first, five chosen')], [[['guide', 4, RED], ['guide', 3, RED], ['guide', 1, INK], ['faq', 2, INK]],
    [['faq', 4, RED], ['faq', 1, INK], ['guide', 2, RED], ['faq', 2, INK], ['guide', 1, INK]]], 'the red places as shipped');
});

test('the whole picture in motion is the picture at rest moved as the steps say, with every ring where the captions point, in every run', () => {
  // What each run is, worked out by hand: how many are chosen, the document of the best chunk, its places as shipped,
  // those of them that come too soon, its places in reading order, the line of the first gap in the practice
  // variation, and the number of rings.
  const facts = (c) => { const shipped = byScoreAnother(c.given.chunks, c.given.k), document = shipped[0][0], mine = shipped.filter((chunk) => chunk[0] === document).map((chunk) => chunk[1]);
    return [c.name, c.given.k, document, mine, mine.filter((place, index) => mine.slice(index + 1).some((later) => later < place)), [...mine].sort((one, two_) => one - two_),
      linesAnother(c.given.practice.listing, c.given.practice.gap).indexOf(c.given.practice.gap), scheduleOf(c).length]; };
  assert.deepEqual(RUNS.map(facts), [['the lesson', 4, 'guide', [4, 1, 3], [4], [1, 3, 4], 1, 17], ['two steps too soon', 4, 'guide', [4, 3, 1], [4, 3], [1, 3, 4], 1, 17], ['the faq first, five chosen', 5, 'faq', [4, 1, 2], [4], [1, 2, 4], 2, 18]], 'what each run is');
  let count = 0, held = 0, moved = 0;
  for (const c of RUNS) {
    const every = c.name === 'the lesson' ? 0.02 : 0.05;
    for (let step = 0; step * every <= c.line.duration + 1e-9; step += 1) {
      const t = Math.min(step * every, c.line.duration), picture = moving(t, c.of), expected = inMotion(c, t);
      assert.ok(same(pictureOf(picture), expected), `${c.name} at ${t.toFixed(2)}`);
      count += 1;
      if (picture.strokes.length) held += 1;
      if (!same(pictureOf(picture), pictureOf(drawn(t, c.of)))) moved += 1;
    }
  }
  assert.equal(count, 1531 + 2 * 613, 'every moment counted');
  assert.ok(held > 720 && moved > 1670, `${held} moments with a ring, ${moved} in motion`);
});

test('every step starts and ends on the picture at rest, with no ring, in every run, and the picture at rest never has a ring', () => {
  const calls = new Set();
  for (const c of RUNS) {
    for (const beat of c.line.beats) {
      for (const t of [beat.start, beat.start + beat.duration - 1e-6]) {
        const picture = moving(t, c.of);
        assert.ok(same(pictureOf(picture), pictureOf(drawn(t, c.of))) && picture.strokes.length === 0, `${c.name}, the ${beat.kind} step at ${t.toFixed(2)}`);
        for (const name of picture.calls) calls.add(name);
      }
    }
    for (let t = 0; t <= c.line.duration; t += 0.05) {
      const picture = moving(t, c.of);
      assert.ok(drawn(t, c.of).strokes.length === 0 && picture.written.every((entry) => !/undefined|null|NaN/.test(entry.text) && rightEdge(entry) <= W && entry.y <= H - 4), `${c.name} at ${t.toFixed(2)}`);
      for (const name of picture.calls) calls.add(name);
    }
  }
  assert.deepEqual([...calls].sort(), ['beginPath', 'fillRect', 'fillText', 'measureText', 'rect', 'stroke'], 'the calls the picture makes');
});

test('a ring is as wide as its text measures on a canvas that can measure, in the font of the lines, and starts where the words before it end', () => {
  // A canvas that measures 7 px a character in the 10.5 px font of the lines and 9 px in any other: the red ring
  // around 4, 1, 3, 2.39 seconds into the step of the results, starts at 28 + 7 * 57 - 3 - 5.352 = 418.648 and is
  // 7 * 7 + 6 + 10.704 = 65.704 px wide; the ring around the question, 3.59 seconds into the first step,
  // 7 * 42 + 6 + 10.704 = 310.704 px wide.
  const measuring = (seconds) => { const out = recorder(); let font = '';
    const ctx = new Proxy(out.ctx, { get: (target, key) => (key === 'measureText' ? (text) => ({ width: String(text).length * (font.startsWith('10.5px') ? 7 : 9) }) : target[key]),
      set: (target, key, value) => { if (key === 'font') font = value; target[key] = value; return true; } });
    drawScene(ctx, scene(seconds)); return out; };
  assert.ok(same([boxes(measuring(inStep('totals', 2.39))), boxes(measuring(inStep('pool', 3.59)))], [[[418.648, 369.648, 65.704, 24.704, RED, 1, 1.5]], [[461.648, 85.648, 310.704, 24.704, INK, 1, 1.5]]]), 'the rings measured');
  assert.deepEqual([widthOf({ measureText: (text) => ({ width: text.length * 7 }) }, 'abc'), widthOf({ measureText: () => undefined }, 'abc'), CHAR], [21, 3 * 6.3, 6.3], 'a text is measured by the canvas where it can measure');
});

test('the picture at rest stands whole as each part comes, as a reader with motion off sees it', () => {
  // Mid-fade at rest: a chunk of the pages in its line at 0.4 strength, the words of the choice in their lines at
  // 0.3, a row as shipped in its line at 0.4, a moving chunk at its even share of the way, and the gap in its line at
  // 0.4 with the chunks after it at their even share of the line.
  assert.ok(same([poolOf(drawn(inStep('pool', 1.0))).map((card) => [card.chunk[1], card.y, card.alpha]), textAt(drawn(inStep('chosen', 0.74)), 'left out: 3 chunks, in grey'), leftOf(drawn(inStep('shipped', 1.1))).map((card) => [card.chunk[1], card.y, card.alpha]),
    flyingOf(drawn(inStep('move', 0.76))).map((card) => [card.x, card.y]), textAt(drawn(inStep('practice', 0.84)), GAP), rightOf(drawn(inStep('practice', 0.84))).map((card) => card.y)],
  [[[1, 102, 1], [2, 120, 0.4]], [[470, 156, 0.3]], [[4, 268, 1], [1, 286, 0.4]], [[204.8, 278.8]], [[590, 286, 0.4]], [268, 293.2, 311.2, 329.2]]), 'each part in its place at its strength');
});
