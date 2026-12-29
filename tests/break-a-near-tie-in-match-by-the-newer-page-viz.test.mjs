// The lesson animation must replay the real rankings: its trace is compared
// with the fixture the Python suite derives from solution.py,
// practice_answer.py, and starter.py, its timeline must be a reading pace,
// and its scenes must stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, byMatch, nextOne, ranked, countedWith, two, xOf, questionY, rowY,
  X_NOTE, X_MARK, X_PAGE, X_DAY, X_LOW, X_HIGH, AXIS_LOW, AXIS_HIGH, X_SHIPPED, X_RULED, BLOCK_TOP, BLOCK, ROW, DOT, W, H } from '../scenarios/break-a-near-tie-in-match-by-the-newer-page/visuals/nearTieModel.js';
import { DROP, CLOSE_IN } from '../scenarios/break-a-near-tie-in-match-by-the-newer-page/visuals/nearTieModel.js';
import { near as within, frame } from './helpers/lesson-motion.mjs';

const at = (relative) => new URL(`../scenarios/break-a-near-tie-in-match-by-the-newer-page/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(at('found.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(at('expected-trace.json'), 'utf8'));
const output = fs.readFileSync(at('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(at('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const endOf = (kind) => beatOf(kind).start + beatOf(kind).duration - 0.01;
const FOUND = data.found;
const MARGIN = data.margin;
const INK = '#e9edf6', DIM = '#9aa5bd', TRACK = '#33405c', BAND = '#1f2a40', GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const near = (first, second) => Math.abs(first - second) < 1e-6;
const fine = (value) => Math.round(value * 1000) / 1000;
const hundredths = (match) => Math.round(match * 100);
// The order of the rule another way, from its definition, with the matches as whole hundredths: of the chunks that
// are left, those within the margin of the best are near ties; the next is the newest of them, then the better
// match, then the one that was found first.
function rankedAnother(found, marginHundredths, day = (chunk) => chunk[1]) {
  let left = found.map((chunk, place) => ({ chunk, place }));
  const out = [];
  while (left.length > 0) {
    const top = Math.max(...left.map((item) => hundredths(item.chunk[2])));
    const ties = left.filter((item) => top - hundredths(item.chunk[2]) <= marginHundredths);
    ties.sort((first, second) => (day(first.chunk) !== day(second.chunk) ? (day(first.chunk) > day(second.chunk) ? -1 : 1) : (hundredths(second.chunk[2]) - hundredths(first.chunk[2])) || (first.place - second.place)));
    out.push(ties[0].chunk);
    left = left.filter((item) => item !== ties[0]);
  }
  return out;
}
// Seeded lists of chunks, with matches in whole hundredths and days that sometimes repeat.
function listsOf(seed, count) {
  let state = seed;
  const next = (below) => { state = (state * 1103515245 + 12345) % 2147483648; return Math.floor(state / 65536) % below; };
  const days = ['2021-05-17', '2023-09-12', '2024-03-04', '2024-03-04', '2025-01-20', '2026-06-02', '2026-09-14', '2026-11-20'];
  return Array.from({ length: count }, () => Array.from({ length: 1 + next(7) }, (unused, place) => [`page ${place}`, days[next(days.length)], (30 + next(66)) / 100]));
}
// A context that writes down what is drawn: texts, rectangles, filled dots, and rings, with their color.
function recorder() {
  const calls = new Set();
  const written = [];
  const rects = [];
  const dots = [];
  const rings = [];
  const state = { globalAlpha: 1 };
  let arc = null;
  const ctx = new Proxy({}, {
    get: (target, name) => (name === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(name));
      if (name === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle, alpha: state.globalAlpha, align: state.textAlign });
      if (name === 'fillRect') rects.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.fillStyle, alpha: state.globalAlpha });
      if (name === 'arc') arc = { x: args[0], y: args[1], r: args[2] };
      if (name === 'fill' && arc) dots.push({ ...arc, color: state.fillStyle, alpha: state.globalAlpha });
      if (name === 'stroke' && arc) rings.push({ ...arc, color: state.strokeStyle, alpha: state.globalAlpha });
      if (name === 'beginPath') arc = null;
      return undefined;
    }),
    set: (target, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written, rects, dots, rings };
}
const drawn = (seconds) => { const out = recorder(); drawScene(out.ctx, scene(seconds)); return out; };
// The picture at rest with the same counts: the scene drawn without its motion. Every step ends on it, and the tests
// of what stands there at a moment read it; the tests of the motion further down read the moving picture.
const still = (seconds) => { const out = recorder(); drawScene(out.ctx, { ...scene(seconds), motion: undefined }); return out; };
const BLOCKS = FOUND.map(([, chunks], block) => chunks.map((chunk, place) => ({ chunk, block, place, x: xOf(chunk[2]), y: rowY(block, place) })));
const ROWS = BLOCKS.flat();
// The rings of one color above the results, as [the block, the place in it, the radius, the alpha].
const ringsOf = (picture, color) => picture.rings.filter((ring) => ring.color === color && ring.y < 376).map((ring) => {
  const row = ROWS.find((item) => near(item.x, ring.x) && near(item.y - 4, ring.y));
  return [row?.block, row?.place, ring.r, ring.alpha];
});
// What stands in one column of the rows: [the block, the place, the text, the color].
const columnOf = (picture, x) => picture.written.filter((entry) => entry.x === x && ROWS.some((item) => near(item.y, entry.y))).map((entry) => {
  const row = ROWS.find((item) => near(item.y, entry.y));
  return [row.block, row.place, entry.text, entry.color];
});
const bandsOf = (picture) => picture.rects.filter((rect) => rect.color === BAND && rect.y < 376);
const results = (picture) => picture.written.filter((entry) => entry.y > 376 && entry.y < 430);
const placeOf = (pages, page) => pages.indexOf(page) + 1;

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual([trace.rows.map((row) => row.shipped[0]), trace.rows.map((row) => row.ruled[0]), trace.rows.map((row) => row.near.length), trace.shippedRight, trace.ruledRight, trace.practice.right, trace.practice.questions, trace.practice.shippedRight, trace.practice.firsts.map(([page]) => page)],
    [['note 2024-03', 'note 2025-01', 'guide passwords', 'guide teams'], ['note 2026-09', 'note 2026-06', 'guide passwords', 'note 2026-08'], [2, 2, 1, 2], 2, 3, 4, 5, 3, ['note 2026-09', 'note 2026-06', 'guide passwords', 'guide teams', 'note 2026-07']]);
  const reviewed = { 'page 0': '2026-12-01', 'page 2': '2020-01-01', 'page 3': '2026-10-20' };
  const counted = (chunk) => (reviewed[chunk[0]] !== undefined && reviewed[chunk[0]] > chunk[1] ? reviewed[chunk[0]] : chunk[1]);
  for (const found of [...FOUND.map(([, chunks]) => chunks), ...listsOf(108, 500)]) {
    assert.deepEqual(byMatch(found), [...found].map((chunk, place) => [chunk, place]).sort((first, second) => (hundredths(second[0][2]) - hundredths(first[0][2])) || (first[1] - second[1])).map(([chunk]) => chunk), 'by match, and equal matches in the order they were found in');
    for (const margin of [0, 2, 5, 10, 30]) {
      const order = ranked(found, margin / 100);
      assert.deepEqual(order, rankedAnother(found, margin), `${JSON.stringify(found)} with a margin of ${margin} hundredths`);
      assert.deepEqual([[...order].sort(), order[0], hundredths(byMatch(found)[0][2]) - hundredths(order[0][2]) <= margin], [[...found].sort(), nextOne(found, margin / 100), true], 'every chunk comes once, and the first is never more than the margin under the best match');
      assert.deepEqual(ranked(found, margin / 100, countedWith(reviewed)), rankedAnother(found, margin, counted), 'with a review that counts');
    }
  }
  const chain = [['a', '2024-01-01', 0.9], ['b', '2025-01-01', 0.86], ['c', '2026-01-01', 0.82]];
  const edge = [['best', '2024-01-01', 0.8], ['at the margin', '2026-01-01', 0.75], ['past it', '2026-06-01', 0.74]];
  assert.deepEqual([ranked(chain, 0.05).map(([page]) => page), ranked(chain, 0.08).map(([page]) => page), nextOne(edge, 0.05)[0], ranked([], 0.05), ranked(FOUND[0][1], 0).map(([page]) => page), ranked(FOUND[0][1], 1).map(([page]) => page)],
    [['b', 'a', 'c'], ['c', 'b', 'a'], 'at the margin', [], ['note 2024-03', 'note 2026-09', 'guide exports'], ['note 2026-09', 'note 2024-03', 'guide exports']], 'the margin is measured from the best match that is left; a chunk at exactly the margin is a near tie; with no margin the order is by match');
  // Other chunks, with a chunk at exactly the margin and no best match that stands alone.
  const other = buildTrace({ margin: 0.05, found: [['question one', edge, 'at the margin'], ['question two', chain, 'b']], practice: { reviewed: [['a', '2026-12-01']], more: [] } });
  assert.deepEqual([other.rows.map((row) => row.near), other.rows.map((row) => row.ruled), other.rows.map((row) => row.shipped[0]), other.shippedRight, other.ruledRight, other.practice],
    [[['best', 'at the margin'], ['a', 'b']], [['at the margin', 'best', 'past it'], ['b', 'a', 'c']], ['best', 'a'], 0, 2, { firsts: [['at the margin', '2026-01-01'], ['a', '2026-12-01']], questions: 2, right: 1, shippedRight: 2 }], 'a chunk at exactly the margin is one of the near ties');
  const words = buildTimeline(other).beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['For 2 of 2 questions that is a page that is out of date: best and a', 'In 2 of 2 questions a second chunk lies inside it', 'Here every best match has a near tie', 'for 0 of 2 questions as shipped, and for 2 of 2 by the rule. Practice', 'a, reviewed on 2026-12-01, comes first again. With one more question: 1 of 2']) assert.ok(words.includes(phrase), phrase);
  const drawnOther = recorder();
  drawScene(drawnOther.ctx, sceneAt(buildTimeline(other), other, data, 999));
  assert.deepEqual([drawnOther.rects.filter((rect) => rect.color === BAND && rect.y < 376).length, drawnOther.written.filter((entry) => entry.text === 'no near tie').length, drawnOther.rings.filter((ring) => ring.color === AMBER && ring.y < 376).length,
    drawnOther.written.some((entry) => entry.text === 'by the rule: the newest of the near ties first; the right page comes first for 2 of 2 questions')], [2, 0, 1, true]);
  const day = countedWith({ a: '2026-10-20', c: '2025-01-01' });
  assert.deepEqual([day(['a', '2023-09-12', 0.8]), day(['b', '2026-08-03', 0.8]), day(['c', '2026-03-01', 0.5])], ['2026-10-20', '2026-08-03', '2026-03-01'], 'a review counts if there is one and it is later than the day of the page');
  assert.deepEqual([FOUND.length, FOUND.map(([, chunks]) => chunks.length), MARGIN, data.practice.reviewed.length, data.practice.more.length, FOUND.every(([, chunks, right]) => chunks.some(([page]) => page === right)), two(0.05), two(0.4)], [4, [3, 3, 3, 3], 0.05, 3, 1, true, '0.05', '0.40'], 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty-one seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['found', 'shipped', 'band', 'newest', 'kept', 'totals', 'practice']);
});

test('captions state the measured results, in the names the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['4 questions, each with the 3 chunks that the search found: the page, the day it was published, and its match', 'As shipped, the best match comes first. For 2 of 4 questions that is a page that is out of date: note 2024-03 and note 2025-01',
    'the matches within 0.05 of the best one are near ties: the band. In 3 of 4 questions a second chunk lies inside it', 'Among near ties the newest page comes first: note 2026-09 before note 2024-03. Then the same is done again with the chunks that are left',
    'A page that matches clearly best stays first, however old it is: guide passwords, from 2022, has no chunk within its margin', 'The right page comes first for 2 of 4 questions as shipped, and for 3 of 4 by the rule. The price shows in the last one: note 2026-08 is newer than guide teams, matches about as well, and is about something else',
    'a review counts as the day of a page: guide teams, reviewed on 2026-10-20, comes first again. With one more question: 4 of 5']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ['  note 2024-03     2024-03-04  0.82', '  by match:    note 2024-03, note 2026-09, guide exports', '  by the rule: note 2026-09, note 2024-03, guide exports', '  the answer of today is in note 2026-09', '  by the rule: note 2026-08, guide teams, note 2024-11', '  the answer of today is in guide teams',
    'as shipped: the right page comes first for 2 of 4 questions', 'by the rule: the right page comes first for 3 of 4 questions']) assert.ok(output.includes(printed), printed);
  for (const printed of ['how do i invite a teammate        guide teams      counted from 2026-10-20', 'how do i change my email          note 2026-07     counted from 2026-07-06', 'the right page comes first for 4 of 5 questions']) assert.ok(practiceOutput.includes(printed), printed);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('every chunk is a row with its page, its day, and a dot at its match, under its question', () => {
  const start = drawn(endOf('found'));
  assert.deepEqual(columnOf(start, X_PAGE).map(([block, place, text, color]) => [block, place, text, color]), ROWS.map((row) => [row.block, row.place, row.chunk[0], INK]), 'each page in its row');
  assert.deepEqual(columnOf(start, X_DAY), ROWS.map((row) => [row.block, row.place, row.chunk[1], DIM]), 'the day it was published');
  assert.deepEqual(start.dots.filter((dot) => dot.y < 376).map((dot) => [fine(dot.x), fine(dot.y), dot.r, dot.color]), ROWS.map((row) => [fine(X_LOW + (hundredths(row.chunk[2]) - 40) * 8), fine(row.y - 4), DOT, INK]), 'a dot at the match: a hundredth is 8 units of the drawing');
  assert.deepEqual(start.rects.filter((rect) => rect.color === TRACK && rect.y < 376).map((rect) => [rect.x, fine(rect.y), rect.w, rect.h]), ROWS.map((row) => [X_LOW, fine(row.y - 4), X_HIGH - X_LOW, 1]), 'a line under every dot, from 0.40 to 0.90');
  assert.deepEqual(start.written.filter((entry) => FOUND.some(([question]) => question === entry.text)).map((entry) => [entry.text, entry.x, entry.y, entry.color]), FOUND.map(([question], block) => [question, X_PAGE, questionY(block), DIM]));
  assert.deepEqual(start.rects.filter((rect) => rect.x === X_MARK && rect.y < 376).map((rect) => [fine(rect.y + 8), rect.w, rect.h, rect.color]), FOUND.map(([, chunks, right], block) => [fine(rowY(block, chunks.findIndex(([page]) => page === right))), 6, 6, INK]), 'a square before the page that holds the answer of today, and before no other');
  assert.deepEqual(start.written.filter((entry) => entry.y === 76).map((entry) => [entry.text, fine(entry.x), entry.color]), [['page', X_PAGE, DIM], ['published', X_DAY, DIM], ['0.40', X_LOW, DIM], ['0.50', X_LOW + 80, DIM], ['0.60', X_LOW + 160, DIM], ['0.70', X_LOW + 240, DIM], ['0.80', X_LOW + 320, DIM], ['0.90', X_HIGH, DIM],
    ['as shipped', X_SHIPPED, RED], ['by the rule', X_RULED, GREEN]]);
  assert.deepEqual([start.rings.filter((ring) => ring.y < 376).length, bandsOf(start).length, columnOf(start, X_SHIPPED).length, columnOf(start, X_RULED).length], [0, 0, 0, 0], 'no ring, no band, and no place yet');
  const some = still(beatOf('found').start + 0.4 + 1.17);
  assert.deepEqual([columnOf(some, X_PAGE).map(([block]) => block), [...new Set(some.written.filter((entry) => entry.x === X_PAGE && ROWS.some((item) => near(item.y, entry.y))).map((entry) => fine(entry.alpha)))]], [[0, 0, 0, 1, 1, 1], [1, 0.56]], 'the questions come in from the top');
  assert.ok(ROWS.every((row) => row.chunk[2] >= AXIS_LOW && row.chunk[2] <= AXIS_HIGH) && xOf(AXIS_LOW) === X_LOW && xOf(AXIS_HIGH) === X_HIGH && BLOCK >= 4 * ROW && rowY(3, 2) + 6 < 372 && questionY(0) === BLOCK_TOP && rowY(1, 0) - rowY(0, 0) === BLOCK
    && X_PAGE + 15 * 6.3 * 1.1 + 6 < X_DAY && X_DAY + 10 * 6.3 * 1.1 + 6 < X_LOW && X_HIGH + DOT + 12 < X_SHIPPED - 5 * 6.3 * 1.1 && X_SHIPPED + 5 * 6.3 * 1.1 + 6 < X_RULED - 5.5 * 6.3 * 1.1 && X_RULED + 5.5 * 6.3 * 1.1 + 12 < W && X_MARK + 6 < X_PAGE,
    'every match lies on the axis, and the columns and the blocks stand clear of each other');
});

test('as shipped the best match of each question is ringed in red, and the places by match are written', () => {
  const end = drawn(endOf('shipped'));
  const bests = FOUND.map(([, chunks]) => chunks.reduce((best, chunk, place) => (hundredths(chunk[2]) > hundredths(chunks[best][2]) ? place : best), 0));
  assert.deepEqual(ringsOf(end, RED), bests.map((place, block) => [block, place, DOT + 3, 1]), 'a red ring around the dot that lies furthest to the right in each question');
  assert.deepEqual(columnOf(end, X_SHIPPED), ROWS.map((row) => { const rank = 1 + BLOCKS[row.block].filter((other) => hundredths(other.chunk[2]) > hundredths(row.chunk[2])).length; return [row.block, row.place, String(rank), rank === 1 ? RED : DIM]; }),
    'the place of each chunk is one more than the number of chunks that match better');
  assert.deepEqual([ringsOf(end, GREEN).length, columnOf(end, X_RULED).length, bandsOf(end).length, bests], [0, 0, 0, [0, 0, 0, 0]], 'nothing of the rule yet');
  const some = still(beatOf('shipped').start + 0.4 + 1.17);
  assert.deepEqual([ringsOf(some, RED).map(([block]) => block), [...new Set(columnOf(some, X_SHIPPED).map(([block]) => block))]], [[0], [0]], 'the questions are ranked one after another');
  assert.deepEqual(FOUND.map(([, chunks, right], block) => chunks[bests[block]][0] === right), [false, false, true, true], 'for two questions the ringed page is not the one with the square');
});

test('the band holds the near ties, the newest of them is ringed in green, and a best match that stands alone is marked', () => {
  assert.equal(bandsOf(drawn(beatOf('band').start + 0.3)).length, 0, 'no band before its moment');
  const band = drawn(endOf('band'));
  const bests = FOUND.map(([, chunks]) => Math.max(...chunks.map((chunk) => hundredths(chunk[2]))));
  assert.deepEqual(bandsOf(band).map((rect) => [fine(rect.x), fine(rect.y), fine(rect.w), rect.h, rect.alpha]), bests.map((best, block) => [fine(X_LOW + (best - 5 - 40) * 8), fine(rowY(block, 0) - 13), 40 + DOT + 3, 3 * ROW + 2, 1]),
    'each band begins 0.05 under the best match of its question, ends just past its dot, and spans the three rows');
  bandsOf(band).forEach((rect, block) => {
    const inside = BLOCKS[block].filter((row) => row.x >= rect.x - 1e-6 && row.x <= rect.x + rect.w && row.y - 4 > rect.y && row.y - 4 < rect.y + rect.h).map((row) => row.chunk[0]);
    assert.deepEqual([inside, inside], [BLOCKS[block].filter((row) => bests[block] - hundredths(row.chunk[2]) <= 5).map((row) => row.chunk[0]), trace.rows[block].near], `question ${block + 1}: the dots inside the band are the near ties`);
  });
  assert.deepEqual([fine(drawn(beatOf('band').start + 0.5 + 0.3).rects.find((rect) => rect.color === BAND && rect.y < 376).alpha), ringsOf(band, GREEN).length], [0.5, 0], 'the bands come in together, before any ring of the rule');
  const end = drawn(endOf('newest'));
  const newest = bandsOf(end).map((rect, block) => {
    const inside = BLOCKS[block].filter((row) => bests[block] - hundredths(row.chunk[2]) <= 5);
    return inside.reduce((pick, row) => (row.chunk[1] > pick.chunk[1] ? row : pick), inside.reduce((best, row) => (hundredths(row.chunk[2]) > hundredths(best.chunk[2]) ? row : best), inside[0])).place;
  });
  assert.deepEqual(ringsOf(end, GREEN), newest.map((place, block) => [block, place, DOT + 6, 1]), 'a green ring around the newest dot inside each band');
  assert.deepEqual(columnOf(end, X_RULED), ROWS.map((row) => { const rank = placeOf(rankedAnother(FOUND[row.block][1], 5).map(([page]) => page), row.chunk[0]); return [row.block, row.place, String(rank), rank === 1 ? GREEN : DIM]; }), 'the place of each chunk by the rule');
  assert.deepEqual([newest, ringsOf(end, RED).map(([, place]) => place), FOUND.map(([, chunks, right], block) => chunks[newest[block]][0] === right)], [[1, 1, 0, 1], [0, 0, 0, 0], [true, true, true, false]], 'in three questions the green ring is on another dot than the red one, and in three it is on the page with the square');
  const some = still(beatOf('newest').start + 0.4 + 1.17);
  assert.deepEqual(ringsOf(some, GREEN).map(([block]) => block), [0], 'the rule is applied to one question after another');
  assert.equal(end.written.filter((entry) => entry.text === 'no near tie').length, 0);
  const kept = drawn(endOf('kept'));
  assert.deepEqual(kept.written.filter((entry) => entry.text === 'no near tie').map((entry) => [fine(entry.x), entry.y, entry.color, entry.align]), [[fine(X_LOW + (88 - 5 - 40) * 8 - 8), rowY(2, 0), DIM, 'right']], 'a note beside the one best match that has no chunk within its margin');
});

test('the steps come in order: the chunks, the order that shipped, the bands, the order of the rule, and the results', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where = `at ${t.toFixed(2)}`;
    assert.ok(now.blocks >= 0 && now.blocks <= 4 + 1e-9 && now.shipped <= 4 + 1e-9 && now.ruled <= 4 + 1e-9, where);
    if (now.shipped > 0) assert.ok(near(now.blocks, 4), where);
    if (now.band > 0) assert.ok(near(now.shipped, 4), where);
    if (now.ruled > 0) assert.equal(now.band, 1, where);
    if (now.alone > 0) assert.ok(near(now.ruled, 4), where);
    if (now.shippedLine > 0) assert.equal(now.alone, 1, where);
    if (now.ruleLine > 0) assert.equal(now.shippedLine, 1, where);
    if (now.practiceLine > 0) assert.equal(now.ruleLine, 1, where);
  }
  // A question is never ranked before its three chunks stand there, and never by the rule before it has its band.
  for (let t = 0; t <= timeline.duration; t += 0.1) {
    const picture = still(t);
    const where = `at ${t.toFixed(1)}`;
    const shown = [0, 1, 2, 3].filter((block) => picture.written.filter((entry) => entry.x === X_PAGE && entry.alpha === 1 && BLOCKS[block].some((row) => near(row.y, entry.y))).length === 3);
    for (const [block] of [...ringsOf(picture, RED), ...ringsOf(picture, GREEN)]) assert.ok(shown.includes(block), where);
    assert.equal(ringsOf(picture, RED).length * 3, columnOf(picture, X_SHIPPED).length, where);
    assert.equal(ringsOf(picture, GREEN).length * 3, columnOf(picture, X_RULED).length, where);
    if (ringsOf(picture, GREEN).length > 0) assert.deepEqual([bandsOf(picture).length, bandsOf(picture).every((rect) => rect.alpha === 1)], [4, true], where);
    assert.equal(ringsOf(picture, AMBER).length > 0, results(picture).some((entry) => entry.color === AMBER), where);
  }
  const totals = drawn(beatOf('totals').start + 1.2);
  assert.deepEqual(results(totals).map((entry) => entry.color), [RED], 'the result as shipped comes before the result of the rule');
  assert.deepEqual([results(drawn(endOf('kept'))).length, results(drawn(endOf('totals'))).map((entry) => entry.color)], [0, [RED, GREEN]], 'no result stands there before the last note, and the practice variation waits for its own step');
});

test('the final scene holds every question ranked both ways and the three results, and drawScene runs against a bare 2D context at sampled moments', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual([end.blocks, end.shipped, end.band, end.ruled, end.alone, end.shippedLine, end.ruleLine, end.practiceLine], [4, 4, 1, 4, 1, 1, 1, 1]);
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    const values = [now.blocks, now.shipped, now.band, now.ruled, now.alone, now.shippedLine, now.ruleLine, now.practiceLine];
    if (before) values.forEach((value, index) => assert.ok(value >= before[index] - 1e-9, `nothing is taken back at ${t}`));
    assert.ok(now.caption.length > 20);
    before = values;
  }
  const { ctx, calls, written } = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  written.length = 0;
  drawScene(ctx, scene(timeline.duration));
  for (const needed of ['fillRect', 'fillText', 'arc', 'fill', 'stroke']) assert.ok(calls.has(needed), needed);
  const texts = written.map((entry) => entry.text);
  for (const text of ['two chunks match about equally: which comes first, the better match or the newer page?', 'a dot is a chunk, at its match; the band holds the near ties of the best match: 0.05 wide',
    'as shipped: the best match first; the right page comes first for 2 of 4 questions', 'by the rule: the newest of the near ties first; the right page comes first for 3 of 4 questions',
    'practice: a review counts as the day of a page; with one more question, the right page comes first for 4 of 5', 'holds the answer of today', 'near ties: within 0.05 of the best match', 'first as shipped', 'first by the rule', 'practice', 'no near tie']) assert.ok(texts.includes(text), text);
  assert.deepEqual(written.filter((entry) => entry.y > 376 && entry.y < 430).map((entry) => [entry.color, entry.x, entry.y]), [[RED, X_NOTE, 386], [GREEN, X_NOTE, 404], [AMBER, X_NOTE, 422]]);
  const last = drawn(timeline.duration);
  assert.deepEqual(ringsOf(last, AMBER), [[3, 0, DOT + 9, 1]], 'an amber ring around the guide for teams, which comes first when its review counts, and around no other dot');
  assert.deepEqual([last.rings.filter((ring) => ring.y > 400).map((ring) => [ring.color, ring.r]), last.rects.filter((rect) => rect.y > 400).map((rect) => [rect.color, rect.w, rect.h]), last.written.filter((entry) => entry.y === 451).map((entry) => [entry.text, entry.color])],
    [[[RED, DOT + 3], [GREEN, DOT + 3], [AMBER, DOT + 3]], [[INK, 6, 6], [BAND, 22, 12]], [['holds the answer of today', DIM], ['near ties: within 0.05 of the best match', DIM], ['first as shipped', DIM], ['first by the rule', DIM], ['practice', DIM]]], 'the key names the square, the band, and the three rings');
  assert.deepEqual([ringsOf(last, RED).length, ringsOf(last, GREEN).length, bandsOf(last).length, last.dots.filter((dot) => dot.y < 376).length, written.filter((entry) => entry.color === AMBER).length], [4, 4, 4, 12, 1]);
  const picture = (seconds) => { const out = drawn(seconds); return JSON.stringify([out.written, out.rects, out.dots, out.rings]); };
  assert.equal(picture(timeline.duration), picture(timeline.duration + 60), 'the still picture is the frame the animation rests on');
});

// ---------------------------------------------------------------- motion

const drawnAt = (seconds) => frame(W, H, scene, drawScene, seconds);
// Every 0.02 s of a step, and its very last moment.
const framesOf = (beat) => {
  const out = [];
  for (let t = beat.start; t < beat.start + beat.duration - 1e-6; t += 0.02) out.push([t, drawnAt(t)]);
  out.push([beat.start + beat.duration - 1e-6, drawnAt(beat.start + beat.duration - 1e-6)]);
  return out;
};
const oneWay = (values, what) => values.forEach((value, step) => step === 0 || assert.ok(value >= values[step - 1] - 1e-9, `${what} only goes one way`));
const howMany = (values) => new Set(values.map((value) => value.toFixed(2))).size;
// A text that drops (or, with `below`, rises) DROP px into its place and settles there within `soon` seconds of coming in; gives when it was first drawn.
const settles = (frames, find, rest, what, below = false, soon = 0.5) => {
  const items = frames.map(([t, drawn]) => [t, drawn.texts.find((item) => item.alpha > 0 && find(item))]).filter(([, item]) => item);
  const values = items.map(([, item]) => item.y);
  assert.ok(values.length > 0, `${what} is drawn`);
  oneWay(below ? values.map((y) => -y) : values, what);
  assert.ok(howMany(values) >= 5 && within(values[0], rest + (below ? DROP : -DROP), 1) && within(values.at(-1), rest), `${what} comes ${DROP} px into place`);
  assert.ok(items.find(([, item]) => within(item.y, rest))[0] - items[0][0] <= soon, `${what} is in place within ${soon} seconds of coming in`);
  return items[0][0];
};
// A ring that closes in on a box from CLOSE_IN px out, in its colour, and fades once it has closed; gives when it was first drawn.
const closesOn = (frames, color, box, what) => {
  const own = (drawn) => drawn.paths.find((item) => item.kind === 'stroke' && item.color === color && item.alpha > 0 && within((item.box[0] + item.box[2]) / 2, box[0] + box[2] / 2, 1e-6)
    && within((item.box[1] + item.box[3]) / 2, box[1] + box[3] / 2, 1e-6) && within(item.box[3] - item.box[1] - (item.box[2] - item.box[0]), box[3] - box[2], 1e-6));
  const items = frames.map(([, drawn]) => own(drawn)).filter(Boolean);
  const widths = items.map((item) => item.box[2] - item.box[0]);
  assert.ok(widths.length > 0, `${what} is ringed`);
  oneWay(widths.map((w) => -w), `the ring on ${what}`);
  assert.ok(howMany(widths) >= 5 && within(widths[0], box[2] + 2 * CLOSE_IN, 0.6) && within(widths.at(-1), box[2]), `the ring on ${what} is seen closing in`);
  const alphas = items.filter((item) => within(item.box[2] - item.box[0], box[2])).map((item) => item.alpha);
  oneWay(alphas.map((alpha) => -alpha), `the ring on ${what}, fading`);
  assert.ok(alphas[0] === 1 && alphas.at(-1) < 0.1, `the ring on ${what} fades once it has closed`);
  return frames.find(([, drawn]) => own(drawn))[0];
};
// A circle that closes in on the dot of a chunk, from CLOSE_IN px out to `radius`, within `soon` seconds of coming in; gives when it was first drawn.
const closesOnDot = (frames, color, block, place, radius, what, soon = 0.35) => {
  const [x, y] = [xOf(FOUND[block][1][place][2]), rowY(block, place) - 4];
  const own = (drawn) => drawn.paths.find((item) => item.kind === 'stroke' && item.color === color && item.alpha > 0 && within((item.box[0] + item.box[2]) / 2, x, 1e-6) && within((item.box[1] + item.box[3]) / 2, y, 1e-6)
    && within(item.box[2] - item.box[0], item.box[3] - item.box[1], 1e-6));
  const items = frames.map(([t, drawn]) => [t, own(drawn)]).filter(([, item]) => item);
  const radii = items.map(([, item]) => (item.box[2] - item.box[0]) / 2);
  assert.ok(radii.length > 0, `${what} is ringed`);
  oneWay(radii.map((r) => -r), `the ring on ${what}`);
  assert.ok(howMany(radii) >= 5 && within(radii[0], radius + CLOSE_IN, 0.6) && within(radii.at(-1), radius), `the ring on ${what} closes in to ${radius}`);
  assert.ok(items.find(([, item]) => within((item.box[2] - item.box[0]) / 2, radius))[0] - items[0][0] <= soon, `the ring on ${what} has closed within ${soon} seconds of coming in`);
  return items[0][0];
};
// The rings of a step that are circles, and those that are boxes, each once, by colour and centre.
const shapesOf = (frames, round) => new Set(frames.flatMap(([, drawn]) => drawn.paths.filter((item) => item.kind === 'stroke' && item.alpha > 0 && item.box[3] < 430
  && (Math.abs((item.box[2] - item.box[0]) - (item.box[3] - item.box[1])) < 1e-6) === round).map((item) => `${item.color} ${((item.box[0] + item.box[2]) / 2).toFixed(1)} ${((item.box[1] + item.box[3]) / 2).toFixed(1)}`)));
// Worked out apart from the model, from the chunks: the best match of each question, its near ties in whole
// hundredths, the near tie the rule takes where it is not the best match, and the question whose best has none.
const BESTS = FOUND.map(([, chunks]) => chunks.reduce((best, chunk, place) => (hundredths(chunk[2]) > hundredths(chunks[best][2]) ? place : best), 0));
const NEAR = FOUND.map(([, chunks], block) => chunks.map((chunk, place) => place).filter((place) => place !== BESTS[block] && hundredths(chunks[BESTS[block]][2]) - hundredths(chunks[place][2]) <= 5));
const NEWER = FOUND.map(([, chunks], block) => [BESTS[block], ...NEAR[block]].reduce((pick, place) => (chunks[place][1] > chunks[pick][1] ? place : pick), BESTS[block]));
const ALONE = NEAR.findIndex((places) => places.length === 0);
const wide_ = (words) => Math.ceil(words.length * 6.3);

test('the questions drop into place one after another from the top, and each dot slides along its line from 0.40 to its match', () => {
  const frames = framesOf(beatOf('found'));
  const came = FOUND.map(([question, chunks], block) => {
    const at = settles(frames, (item) => item.text === question && item.x === X_PAGE, questionY(block), `the question "${question}"`);
    for (const [, drawn] of frames) {
      const head = drawn.texts.find((item) => item.text === question && item.x === X_PAGE);
      if (!head) continue;
      const lift = questionY(block) - head.y;
      chunks.forEach(([page, day], place) => {
        const y = rowY(block, place) - lift;
        assert.ok(drawn.texts.some((item) => item.text === page && item.x === X_PAGE && within(item.y, y, 1e-6)) && drawn.texts.some((item) => item.text === day && item.x === X_DAY && within(item.y, y, 1e-6))
          && drawn.rects.some((rect) => rect.x === X_LOW && rect.w === X_HIGH - X_LOW && within(rect.y, y - 4, 1e-6)), `the row of ${page} moves with its question`);
      });
    }
    const dots = chunks.map(([page, , match], place) => {
      const items = frames.map(([t, drawn]) => [t, drawn.paths.find((item) => item.kind === 'fill' && within(item.box[2] - item.box[0], 2 * DOT, 1e-6) && (item.box[1] + item.box[3]) / 2 <= rowY(block, place) - 4 + 1e-6
        && (item.box[1] + item.box[3]) / 2 >= rowY(block, place) - 4 - DROP - 1e-6)]).filter(([, item]) => item);
      const xs = items.map(([, item]) => (item.box[0] + item.box[2]) / 2);
      oneWay(xs, `the dot of ${page}`);
      assert.ok(howMany(xs) >= 5 && within(xs[0], X_LOW, 1e-6) && within(xs.at(-1), xOf(match), 1e-6), `the dot of ${page} slides from 0.40 to its match, ${two(match)}`);
      return [items[0][0], items.find(([, item]) => within((item.box[0] + item.box[2]) / 2, xOf(match), 1e-6))[0]];
    });
    assert.ok(dots.every(([first, there]) => within(first, at) && within(there, dots[0][1]) && there - first <= 1), `the dots of question ${block + 1} come with it and reach their matches together, within a second`);
    return at;
  });
  oneWay(came, 'the questions, from the top');
  assert.equal(howMany(came), 4);
});

test('as shipped: one question after another, its places drop into the column together and a red ring closes on its best match', () => {
  const frames = framesOf(beatOf('shipped'));
  const came = trace.rows.map((row, block) => {
    const ranks = FOUND[block][1].map(([page], place) => {
      const rank = 1 + FOUND[block][1].filter((other) => hundredths(other[2]) > hundredths(FOUND[block][1][place][2])).length;
      return settles(frames, (item) => item.x === X_SHIPPED && item.text === String(rank) && item.y <= rowY(block, place) && item.y >= rowY(block, place) - DROP, rowY(block, place), `the place of ${page} as shipped`);
    });
    assert.ok(ranks.every((at) => within(at, ranks[0])), `the places of question ${block + 1} come together`);
    assert.ok(within(closesOnDot(frames, RED, block, BESTS[block], DOT + 3, `the best match of question ${block + 1}`), ranks[0]), 'the red ring closes as the places come');
    return ranks[0];
  });
  oneWay(came, 'the questions, from the top');
  assert.equal(howMany(came), 4);
  assert.equal(shapesOf(frames, false).size, 0, 'no box in this step');
});

test('the band: the four bands grow out to the left from their best match together, and then an ink ring closes on the near tie inside each band, a question at a time', () => {
  const frames = framesOf(beatOf('band'));
  const grown = FOUND.map(([, chunks], block) => {
    const best = chunks[BESTS[block]][2];
    const items = frames.map(([t, drawn]) => [t, drawn.rects.find((rect) => rect.color === BAND && within(rect.y, rowY(block, 0) - 13, 1e-6))]).filter(([, rect]) => rect);
    const lefts = items.map(([, rect]) => rect.x);
    oneWay(lefts.map((x) => -x), `the band of question ${block + 1}, growing to the left`);
    assert.ok(items.every(([, rect]) => within(rect.x + rect.w, xOf(best) + DOT + 3, 1e-6)), `the band of question ${block + 1} keeps its right edge just past the best match`);
    assert.ok(howMany(lefts) >= 5 && within(lefts[0], xOf(best), 1) && within(lefts.at(-1), X_LOW + (hundredths(best) - 5 - 40) * 8, 1e-6), `the band of question ${block + 1} grows from its best match out to 0.05 under it`);
    return [items[0][0], items.find(([, rect]) => within(rect.x, X_LOW + (hundredths(best) - 5 - 40) * 8, 1e-6))[0]];
  });
  assert.ok(grown.every(([first, whole]) => within(first, grown[0][0]) && within(whole, grown[0][1]) && whole - first <= 1), 'the four bands grow together, within a second');
  assert.deepEqual(NEAR, [[1], [1], [], [1]], 'one near tie besides the best match in three questions, none in the third');
  const ringed = NEAR.flatMap((places, block) => places.map((place) => closesOnDot(frames, INK, block, place, DOT + 6, `the near tie of question ${block + 1}`)));
  oneWay([grown[0][1], ...ringed], 'the rings, once the bands have grown, from the top');
  assert.equal(howMany(ringed), 3);
  assert.equal(shapesOf(frames, true).size, 4 + 3, 'besides the four red rings, a ring on each near tie and on no other dot');
});

test('the newest: one question after another, a green box closes on the day of the newer page that the rule takes, then the places drop into the column and a green ring closes on its first', () => {
  const frames = framesOf(beatOf('newest'));
  const came = trace.rows.map((row, block) => {
    const order = rankedAnother(FOUND[block][1], 5).map(([page]) => page);
    const ranks = FOUND[block][1].map(([page], place) => settles(frames, (item) => item.x === X_RULED && item.text === String(placeOf(order, page)) && item.y <= rowY(block, place) && item.y >= rowY(block, place) - DROP, rowY(block, place), `the place of ${page} by the rule`));
    assert.ok(ranks.every((at) => within(at, ranks[0])), `the places of question ${block + 1} come together`);
    assert.ok(within(closesOnDot(frames, GREEN, block, NEWER[block], DOT + 6, `the first of question ${block + 1} by the rule`), ranks[0]), 'the green ring closes as the places come');
    return ranks[0];
  });
  oneWay(came, 'the questions, from the top');
  assert.equal(howMany(came), 4);
  assert.deepEqual(NEWER, [1, 1, 0, 1], 'the rule takes the newer near tie in three questions, and keeps the best match in the third');
  const boxed = NEWER.map((place, block) => [place, block]).filter(([place, block]) => place !== BESTS[block]).map(([place, block]) => {
    const day = FOUND[block][1][place][1];
    const at = closesOn(frames, GREEN, [X_DAY - 3, rowY(block, place) - 11, wide_(day) + 6, 15], `the day of ${FOUND[block][1][place][0]}, ${day}`);
    assert.ok(at < came[block] && came[block] - at <= 0.6, `the day in question ${block + 1} is boxed just before the question is ranked`);
    return at;
  });
  assert.equal(boxed.length, 3);
  assert.equal(shapesOf(frames, false).size, 3, 'a box on the day of each newer page the rule takes, and none where the best match stays first');
  const y = rowY(0, 1);
  assert.ok(X_DAY - 3 > X_PAGE + wide_('note 2026-09') && X_DAY + wide_('2026-09-14') + 3 < X_LOW && y - 11 > y - ROW + 3 && y + 4 < y + ROW - 8, 'a box holds its day, and nothing of the page, the line, or the rows above and below');
});

test('kept: the note drops in beside the band of the best match that has no near tie, then an ink ring closes on that band and then on its two first places', () => {
  const frames = framesOf(beatOf('kept'));
  assert.equal(ALONE, 2, 'the third question');
  const place = BESTS[ALONE];
  const best = FOUND[ALONE][1][place][2];
  const said = settles(frames, (item) => item.text === 'no near tie', rowY(ALONE, place), 'the note', false, 0.6);
  const band = [xOf(best - MARGIN), rowY(ALONE, 0) - 16, xOf(best) + DOT + 13 - xOf(best - MARGIN), 3 * ROW + 8];
  const firsts = [X_SHIPPED - 10, rowY(ALONE, place) - 11, X_RULED - X_SHIPPED + 20, 15];
  const onBand = closesOn(frames, INK, band, 'the band with no near tie');
  const onFirsts = closesOn(frames, INK, firsts, 'the two first places');
  assert.ok(said < onBand && onBand < onFirsts, 'the note, then the band, then the places');
  assert.equal(shapesOf(frames, false).size, 2, 'two boxes');
  const noteEnds = xOf(best - MARGIN) - 8;
  assert.ok(band[0] - CLOSE_IN - 0.75 > noteEnds && band[1] < rowY(ALONE, 0) - 13 && band[1] + band[3] > rowY(ALONE, 0) - 13 + 3 * ROW + 2 && band[0] + band[2] > xOf(best) + DOT + 6 + 0.75 + 3 && band[0] + band[2] < X_SHIPPED - 6,
    'the ring holds the band and the rings of its dot, and stays clear of the note even as it closes, and of the places');
  assert.ok(firsts[0] < X_SHIPPED - 4 && firsts[0] + firsts[2] > X_RULED + 4 && firsts[0] > X_HIGH + DOT + 6 && firsts[1] > rowY(ALONE, place) - ROW + 3 && firsts[1] + firsts[3] < rowY(ALONE, place) + ROW - 8,
    'the ring holds the two places 1 and nothing of the rows above and below');
});

test('the totals: the result as shipped rises in, then the result of the rule, and then an ink ring closes on the price: the page that holds the answer and the newer page that the rule puts before it', () => {
  const frames = framesOf(beatOf('totals'));
  const shippedAt = settles(frames, (item) => item.text.startsWith('as shipped: the best match first'), 386, 'the result as shipped', true, 0.6);
  const ruleAt = settles(frames, (item) => item.text.startsWith('by the rule: the newest'), 404, 'the result of the rule', true, 0.6);
  const price = FOUND.findIndex(([, chunks, right], block) => chunks[BESTS[block]][0] === right && chunks[NEWER[block]][0] !== right);
  assert.deepEqual([price, FOUND[price][1][BESTS[price]][0], FOUND[price][1][NEWER[price]][0]], [3, 'guide teams', 'note 2026-08'], 'the price is in the last question');
  const box = [X_MARK - 4, rowY(price, 0) - 11, X_PAGE + wide_('note 2026-08') + 4 - (X_MARK - 4), ROW + 15];
  const at = closesOn(frames, INK, box, 'the price');
  assert.ok(shippedAt < ruleAt && ruleAt < at, 'the two results, then the price');
  assert.equal(shapesOf(frames, false).size, 1, 'one box');
  assert.ok(box[0] < X_MARK && box[0] + box[2] > X_PAGE + wide_('guide teams') && box[0] + box[2] < X_DAY && box[1] > questionY(price) + 2 && box[1] + box[3] < rowY(price, 2) - 8,
    'the ring holds the square and the two pages, and nothing of their days, the question above, or the row below');
});

test('the practice: an amber ring closes on the page that comes first when its review counts, its result rises in, and every ring has gone and every part is in place before its step ends', () => {
  const frames = framesOf(beatOf('practice'));
  const at = closesOnDot(frames, AMBER, 3, 0, DOT + 9, 'the guide for teams', 0.55);
  assert.ok(within(at, settles(frames, (item) => item.text.startsWith('practice: a review counts'), 422, 'the practice result', true, 0.6)), 'the ring and the result come together');
  for (const beat of timeline.beats) {
    const { motion } = scene(beat.start + beat.duration - 1e-6);
    assert.deepEqual(motion.rings, [], `no ring of the motion at the end of ${beat.kind}`);
    const values = [...motion.rows, ...motion.dots, ...motion.shipped, ...motion.redRing, ...motion.ruled, ...motion.greenRing, motion.band, motion.alone, motion.amber, ...Object.values(motion.lines)];
    assert.ok(values.length === 6 * 4 + 3 + 3 && values.every((value) => value === 0 || value === 1), `every part is in place at the end of ${beat.kind}`);
  }
});
