// The lesson animation must replay the real rankings: its trace is compared
// with the fixture the Python suite derives from solution.py,
// practice_answer.py, and starter.py, its timeline must be a reading pace,
// and its scenes must stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, byMatch, nextOne, ranked, countedWith, two, xOf, questionY, rowY,
  X_NOTE, X_MARK, X_PAGE, X_DAY, X_LOW, X_HIGH, AXIS_LOW, AXIS_HIGH, X_SHIPPED, X_RULED, BLOCK_TOP, BLOCK, ROW, DOT, W, H } from '../scenarios/break-a-near-tie-in-match-by-the-newer-page/visuals/nearTieModel.js';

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
  const some = drawn(beatOf('found').start + 0.4 + 1.17);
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
  const some = drawn(beatOf('shipped').start + 0.4 + 1.17);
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
  const some = drawn(beatOf('newest').start + 0.4 + 1.17);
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
    const picture = drawn(t);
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
