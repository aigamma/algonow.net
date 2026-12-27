// The lesson animation must replay the real bills: its trace is compared
// with the fixture the Python suite derives from solution.py,
// practice_answer.py, and starter.py, its timeline must be a reading pace,
// and its scenes must stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, asShipped, byTheRule, tokensOf, bill, plain, summary, kindOf, billSmall, grouped, tokens, versus, secondWrite, rowY, roleOf,
  X_NOTE, X_SHIPPED, X_RULE, ROW_TOP, ROW_GAP, BLOCK_HIGH, X_MINUTE, X_BLOCKS, BLOCK_GAP, X_BILL, HEAD, NAMES, MARK_Y, WIDE, X_BAR, BAR_TOP, BAR_ROW, BAR_WIDE, LOWER_TOP, W, H } from '../scenarios/put-what-never-changes-at-the-front-of-the-prompt/visuals/stableFrontModel.js';

const at = (relative) => new URL(`../scenarios/put-what-never-changes-at-the-front-of-the-prompt/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(at('requests.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(at('expected-trace.json'), 'utf8'));
const output = fs.readFileSync(at('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(at('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const endOf = (kind) => beatOf(kind).start + beatOf(kind).duration - 0.01;
const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', TRACK = '#33405c', GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const fine = (value) => Math.round(value * 1000) / 1000;
const N = data.requests.length;
// The bill another way, without a cache that is kept up to date: for each request the latest earlier request with the
// same front is looked for, and the front is a hit when that one came less than the life of the cache before.
function billAnother(given, build) {
  const built = given.requests.map(([minute, clock, customer, question]) => build(given.stable, minute, clock, customer, question));
  return built.map(({ blocks, front }, place) => {
    const same = [];
    for (let other = 0; other < place; other += 1) if (JSON.stringify(built[other].blocks.slice(0, built[other].front)) === JSON.stringify(blocks.slice(0, front))) same.push(given.requests[other][0]);
    const hit = same.length > 0 && given.requests[place][0] - same[same.length - 1] < given.lifetime;
    const sum = (part) => part.reduce((total, [, count]) => total + count, 0);
    return [hit ? 'hit' : 'write', sum(blocks.slice(0, front)) * (hit ? given.read : given.write) + sum(blocks.slice(front)) * 100];
  });
}
const customerInFront = (stable, minute, clock, customer, question) => ({ blocks: [...stable, [`the customer is ${customer}`, 10], [`the time is ${clock}`, 8], [`question ${minute}`, question]], front: stable.length + 1 });
function seeded(seed, count, meanGap) {
  let state = seed;
  const next = () => { state = (state * 1103515245 + 12345) % 2147483648; return (Math.floor(state / 65536) % 10000 + 0.5) / 10000; };
  let now = 0;
  return Array.from({ length: count }, () => { now += -meanGap * Math.log(1 - next()); return [Math.round(now * 1000) / 1000, `t${Math.floor(now * 2)}`, `customer ${Math.floor(next() * 4)}`, 80 + Math.floor(next() * 200)]; });
}
// A context that writes down what is drawn: texts, filled boxes, outlined boxes, and lines, with their color.
function recorder() {
  const calls = new Set();
  const written = [];
  const rects = [];
  const boxes = [];
  const paths = [];
  const state = { globalAlpha: 1 };
  let points = [];
  const ctx = new Proxy({}, {
    get: (target, name) => (name === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(name));
      if (name === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle, alpha: state.globalAlpha, align: state.textAlign });
      if (name === 'fillRect' && state.fillStyle !== BG) rects.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.fillStyle });
      if (name === 'strokeRect') boxes.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.strokeStyle, width: state.lineWidth });
      if (name === 'beginPath') points = [];
      if (name === 'moveTo' || name === 'lineTo') points.push([args[0], args[1]]);
      if (name === 'stroke' && points.length > 1) paths.push({ points, color: state.strokeStyle, width: state.lineWidth });
      return undefined;
    }),
    set: (target, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written, rects, boxes, paths };
}
const drawn = (seconds) => { const out = recorder(); drawScene(out.ctx, scene(seconds)); return out; };
const Y = (place) => 108 + place * 22;
// Where the boxes of a row stand, worked out here: 26 units after the left edge of a picture, each box as wide as its
// block is given, and 2 units between two boxes.
const WIDTHS = { time: 36, rules: 52, tools: 42, examples: 58, customer: 58, question: 58 };
const boxesOf = (left, order) => { let x = left + 26; return order.map((role) => { const box = [role, x, WIDTHS[role]]; x += WIDTHS[role] + 2; return box; }); };
const SHIPPED_ORDER = ['time', 'rules', 'tools', 'examples', 'customer', 'question'];
const RULE_ORDER = ['rules', 'tools', 'examples', 'time', 'customer', 'question'];
const SHIPPED_BOXES = boxesOf(28, SHIPPED_ORDER);
const RULE_BOXES = boxesOf(462, RULE_ORDER);
const rowRects = (picture, place) => picture.rects.filter((rect) => rect.y === Y(place) - 6).map((rect) => [rect.x, rect.w, rect.h, rect.color]);
const rowBoxes = (picture, place) => picture.boxes.filter((box) => box.y === Y(place) - 5.5).map((box) => [box.x, box.w, box.h, box.color, box.width]);
const bills = (picture, left) => picture.written.filter((entry) => entry.x === left + 346 && entry.y > 100 && entry.y < 270).map((entry) => [entry.text, entry.y, entry.color]);
const results = (picture) => picture.written.filter((entry) => entry.y > 376 && entry.y < 430);
const shown = (local, from, span, count) => Math.ceil(Math.max(0, Math.min(1, (local - from) / span)) * count);

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual([trace.shipped.requests.map((row) => row.kind), trace.rule.requests.map((row) => row.kind), [trace.shipped.hits, trace.shipped.writes, trace.shipped.billed], [trace.rule.hits, trace.rule.writes, trace.rule.billed], trace.without, trace.practice.short, trace.practice.longer],
    [Array(8).fill('write'), ['write', 'hit', 'hit', 'hit', 'hit', 'write', 'hit', 'hit'], [0, 8, 3141000], [6, 2, 1069400], 2539400, { tokens: 700, hits: 0, writes: 0, billed: 699400 }, { tokens: 1100, hits: 6, writes: 2, billed: 480400 }]);
  for (const [gap, seed] of [[0.6, 1161], [2.5, 1162], [6, 1163]]) {
    const given = { ...data, requests: seeded(seed, 200, gap) };
    for (const build of [asShipped, byTheRule, customerInFront]) {
      const lines = bill(given, build);
      assert.deepEqual(lines.map((line) => [line.kind, line.billed]), billAnother(given, build), `a mean gap of ${gap} minutes`);
      assert.ok(summary(lines).hits + summary(lines).writes === 200 && lines.every((line) => line.frontTokens === tokensOf(line.blocks.slice(0, line.front))) && plain(given, build) === lines.reduce((total, line) => total + tokensOf(line.blocks) * 100, 0));
    }
    assert.ok(summary(bill(given, byTheRule)).hits > summary(bill(given, customerInFront)).hits && summary(bill(given, customerInFront)).hits > summary(bill(given, asShipped)).hits, 'the rule reads more fronts than a front for each customer, and that more than what shipped');
  }
  const one = (minutes) => bill({ ...data, requests: minutes.map((minute) => [minute, '09:00', 'Ada', 100]) }, byTheRule).map((line) => line.kind);
  assert.deepEqual([one([0, 4.999]), one([0, 5]), one([0, 4, 8, 12]), one([0, 6, 7]), one([])], [['write', 'hit'], ['write', 'write'], ['write', 'hit', 'hit', 'hit'], ['write', 'write', 'hit'], []], 'every use begins the five minutes again');
  assert.deepEqual([[[700, false], [700, true], [1023, true], [1024, false], [1024, true], [3000, true]].map(([count, known]) => kindOf(count, known, 1024)), billSmall(data, data.stable), asShipped(data.stable, 0, '14:00', 'Ada', 150).front, byTheRule(data.stable, 0, '14:00', 'Ada', 150).front,
    tokensOf(asShipped(data.stable, 0, '14:00', 'Ada', 150).blocks), grouped(31410), grouped(999), tokens(3141000), versus(3141000, 2539400), versus(1069400, 2539400), roleOf('the time is 14:00'), roleOf('question 3'), roleOf('tools')],
    [['plain', 'plain', 'plain', 'write', 'hit', 'hit'], { tokens: 3000, hits: 6, writes: 2, billed: 1069400 }, 4, 3, 3168, '31,410', '999', '31,410', '24 percent more', '58 percent less', 'time', 'question', 'tools']);
  // Other requests, on which the words fall another way: none further apart than the life of the cache, and two that show the same time of day.
  const close = buildTrace({ ...data, requests: data.requests.slice(0, 5) });
  const twins = buildTrace({ ...data, requests: [[0, '14:00', 'Ada', 150], [0.5, '14:00', 'Bo', 180], [1, '14:01', 'Cy', 120]] });
  const wordsOf = (other) => buildTimeline(other).beats.map((beat) => beat.caption).join(' ');
  assert.deepEqual([secondWrite(close), wordsOf(close).includes('Every request comes within 5 minutes of the one before it, so the front is written once.'), wordsOf(close).includes('Now 4 of 5 fronts are read'), secondWrite(trace)], [null, true, true, { place: 5, minute: 12, gap: 8 }]);
  assert.deepEqual([twins.shipped.hits, twins.shipped.writes, wordsOf(twins).includes('3 requests: 2 fronts are written, at 125 percent of the plain price, and 1 are read.'), wordsOf(twins).includes('8 different fronts'), /undefined|null|NaN/.test(wordsOf(twins) + wordsOf(close))], [1, 2, true, false, false],
    'two requests that show the same time of day share a front as shipped');
  const drawnClose = recorder();
  drawScene(drawnClose.ctx, sceneAt(buildTimeline(close), close, data, 999));
  assert.ok(drawnClose.written.every((entry) => !entry.text.includes('the front is gone')) && drawnClose.written.filter((entry) => entry.text === 'mark').length === 2, 'without a second write there is no note about a gap');
  assert.deepEqual([data.requests.length, data.stable, data.write, data.read, data.lifetime, data.practice.minimum], [8, [['rules', 1400], ['tools', 900], ['examples', 700]], 125, 10, 5, 1024], 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['start', 'shipped', 'why', 'rule', 'gap', 'totals', 'practice']);
});

test('captions state the measured results, in the names the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['Three of them, 3,000 tokens, are the same in every request.', 'bills it at 10 percent when the same front comes again within 5 minutes', '8 requests: every front is written, at 125 percent of the plain price, and not one is read.',
    'Here every front begins with another time of day, so 8 requests have 8 different fronts.', 'Now 6 of 8 fronts are read, at 300 tokens in place of 3,000.', 'The request of minute 12 comes 8 minutes after the one before it. A front lives 5 minutes after its last use',
    'Without a cache the 8 requests are billed like 25,394 plain tokens. As shipped: 31,410, 24 percent more. With the rule: 10,694, 58 percent less.', 'does not cache a front under 1,024 tokens. A front of 700 tokens is billed plain: 6,994. With 400 tokens of examples added, it is cached: 4,804.']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ['8 requests, 3,000 tokens that never change, and a cache that lives 5 minutes', '       0  3,008  write        3,920', '       1  3,000  hit            498', '      12  3,000  write        3,908', 'without a cache: billed like 25,394 plain tokens',
    'as shipped: 0 hits and 8 writes, billed like 31,410: 24 percent more than without a cache', 'with the rule: 6 hits and 2 writes, billed like 10,694: 58 percent less than without a cache']) assert.ok(output.includes(printed), printed);
  for (const printed of ['a front of 700 tokens: 0 hits, 0 writes, billed like 6,994', 'a front of 1,100 tokens: 6 hits, 2 writes, billed like 4,804']) assert.ok(practiceOutput.includes(printed), printed);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('as shipped every prompt begins with its time of day, and every front is written', () => {
  const start = drawn(endOf('start'));
  assert.deepEqual([start.written.filter((entry) => entry.y === HEAD).map((entry) => [entry.text, entry.x, entry.color]), start.written.filter((entry) => entry.y === NAMES && entry.x < 460).map((entry) => [entry.text, entry.x, entry.align]), start.written.filter((entry) => entry.y === NAMES && entry.x > 460).map((entry) => [entry.text, entry.x, entry.align])],
    [[['as shipped: the time of day comes first', X_SHIPPED, RED], ['with the rule: what never changes comes first', X_RULE, GREEN]], [['min', 46, 'right'], ...SHIPPED_BOXES.map(([role, x]) => [role, x, 'left'])], [['min', 480, 'right'], ...RULE_BOXES.map(([role, x]) => [role, x, 'left'])]],
    'the names of the blocks stand over both pictures, in the order of each');
  assert.equal(start.rects.filter((rect) => rect.y < 376).length, 0, 'no request yet');
  const local = 0.5 + 1.2;                       // a moment that is not on the edge of a row
  const half = drawn(beatOf('shipped').start + local);
  assert.deepEqual([bills(half, X_SHIPPED).length, shown(local, 0.5, 2.6, N), bills(half, X_RULE).length], [4, 4, 0], 'the requests come one after another');
  const shipped = drawn(endOf('shipped'));
  for (let place = 0; place < N; place += 1) {
    assert.deepEqual([rowRects(shipped, place), rowBoxes(shipped, place)], [SHIPPED_BOXES.map(([role, x, wide], index) => [x, wide, 12, index < 4 ? RED : TRACK]), []], `row ${place}: the time and the three stable blocks are the front, filled since it is written`);
  }
  assert.deepEqual(bills(shipped, X_SHIPPED), [3920, 3950, 3890, 3970, 3930, 3910, 3940, 3900].map((billed, place) => [`write ${billed.toLocaleString('en-US')}`, Y(place) + 4, RED]));
  assert.deepEqual([shipped.written.filter((entry) => entry.x === 72 && entry.align === 'center').map((entry) => [entry.text, entry.y, entry.color]), shipped.written.filter((entry) => entry.x === 46 && entry.y > 100 && entry.y < 270).map((entry) => entry.text), shipped.paths.filter((path) => path.points[0][1] < 376).map((path) => [path.points, path.color, path.width]),
    shipped.written.filter((entry) => entry.text === 'mark').map((entry) => [entry.x, entry.y, entry.color, entry.align])],
    [data.requests.map(([, clock], place) => [clock, Y(place) + 4, INK]), ['0', '1', '2', '3', '4', '12', '13', '14'], data.requests.map((request, place) => [[[249, Y(place) - 9], [249, Y(place) + 9]], INK, 1.5]), [[249, MARK_Y, INK, 'center']]],
    'each row shows its own time of day in its first box, and the mark stands after the examples');
  assert.deepEqual([ROW_TOP, ROW_GAP, BLOCK_HIGH, X_MINUTE, X_BLOCKS, BLOCK_GAP, X_BILL, WIDE, rowY(7), X_SHIPPED + X_BILL + 11 * 6.3 * 1.1 < X_RULE - 4, X_RULE + X_BILL + 11 * 6.3 * 1.1 < W - 4], [108, 22, 12, 18, 26, 2, 346, WIDTHS, 262, true, true]);
});

test('a frame around the eight times of day shows why no front is the same', () => {
  const why = drawn(endOf('why'));
  assert.deepEqual(why.boxes.filter((box) => box.y < 376).map((box) => [box.x, box.y, box.w, box.h, box.color, box.width]), [[51, Y(0) - 10, 42, 7 * 22 + 20, INK, 1.5]], 'one frame, around the first box of all eight rows');
  assert.deepEqual([new Set(data.requests.map(([, clock]) => clock)).size, new Set(expected.shipped.requests.map((row) => JSON.stringify(row.blocks.slice(0, row.front)))).size, new Set(expected.rule.requests.map((row) => JSON.stringify(row.blocks.slice(0, row.front)))).size, drawn(endOf('shipped')).boxes.filter((box) => box.y < 376).length], [8, 8, 1, 0],
    'eight times of day make eight fronts; with the rule there is one front');
});

test('with the rule the front is written twice and read six times', () => {
  const local = 0.5 + 1.2;                       // a moment that is not on the edge of a row
  const half = drawn(beatOf('rule').start + local);
  assert.deepEqual([bills(half, X_RULE).length, shown(local, 0.5, 2.6, N)], [4, 4]);
  const rule = drawn(endOf('rule'));
  for (let place = 0; place < N; place += 1) {
    const written = place === 0 || place === 5;
    assert.deepEqual([rowRects(rule, place).filter(([x]) => x > 460), rowBoxes(rule, place)],
      [RULE_BOXES.filter((box, index) => written || index >= 3).map(([role, x, wide], index) => [x, wide, 12, written && index < 3 ? GREEN : TRACK]), written ? [] : RULE_BOXES.slice(0, 3).map(([role, x, wide]) => [x + 0.5, wide - 1, 11, GREEN, 1])],
      `row ${place}: the front is ${written ? 'filled, since it is written' : 'an outline, since it is read from the cache'}`);
  }
  assert.deepEqual(bills(rule, X_RULE), [['write', 3918], ['hit', 498], ['hit', 438], ['hit', 518], ['hit', 478], ['write', 3908], ['hit', 488], ['hit', 448]].map(([kind, billed], place) => [`${kind} ${billed.toLocaleString('en-US')}`, Y(place) + 4, GREEN]));
  assert.deepEqual([rule.written.filter((entry) => entry.x === 664 && entry.align === 'center').map((entry) => entry.text), rule.paths.filter((path) => path.points[0][0] === 645).length, rule.written.filter((entry) => entry.text === 'mark').map((entry) => entry.x), rule.written.filter((entry) => entry.text.includes('the front is gone')).length],
    [data.requests.map(([, clock]) => clock), 8, [249, 645], 0], 'the time of day stands after the mark, in the fourth box');
  const gap = drawn(endOf('gap'));
  assert.deepEqual([gap.written.filter((entry) => entry.text.includes('the front is gone')).map((entry) => [entry.text, entry.x, entry.y, entry.color]), data.requests[5][0] - data.requests[4][0], gap.rects.filter((rect) => rect.y > 290 && rect.y < 376).length],
    [[['minute 12: 8 minutes after the last use, the front is gone', X_RULE, LOWER_TOP, INK]], 8, 0], 'a note names the request that had to write the front again');
});

test('the steps come in order: what shipped, why, the rule, the gap, and the bills', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where = `at ${t.toFixed(2)}`;
    assert.ok(Number.isInteger(now.shippedRows) && now.shippedRows >= 0 && now.shippedRows <= N && Number.isInteger(now.ruleRows) && now.ruleRows <= N, where);
    if (now.shippedRows > 0) assert.equal(now.names, 1, where);
    if (now.timeBox > 0) assert.equal(now.shippedRows, N, where);
    if (now.ruleRows > 0) assert.equal(now.timeBox, 1, where);
    if (now.gapNote > 0) assert.equal(now.ruleRows, N, where);
    if (now.bars > 0) assert.equal(now.gapNote, 1, where);
    if (now.shippedLine > 0) assert.equal(now.bars, 1, where);
    if (now.ruleLine > 0) assert.equal(now.shippedLine, 1, where);
    if (now.practiceLine > 0) assert.equal(now.ruleLine, 1, where);
  }
  // At every moment the picture agrees with itself: a line of the bill for every row, a filled or an outlined front
  // by its kind, and the practice lines only with the practice result.
  for (let t = 0; t <= timeline.duration; t += 0.1) {
    const picture = drawn(t);
    const now = scene(t);
    const where = `at ${t.toFixed(1)}`;
    assert.deepEqual([bills(picture, X_SHIPPED).length, bills(picture, X_RULE).length], [now.shippedRows, now.ruleRows], where);
    assert.equal(picture.rects.filter((rect) => rect.color === RED && rect.y < 290).length, 4 * now.shippedRows, where);
    assert.equal(picture.rects.filter((rect) => rect.color === GREEN && rect.y < 290).length, 3 * expected.rule.requests.slice(0, now.ruleRows).filter((row) => row.kind === 'write').length, where);
    assert.equal(picture.boxes.filter((box) => box.color === GREEN && box.y < 290).length, 3 * expected.rule.requests.slice(0, now.ruleRows).filter((row) => row.kind === 'hit').length, where);
    assert.equal(picture.written.filter((entry) => entry.color === AMBER && entry.y < 376).length, results(picture).some((entry) => entry.color === AMBER) ? 2 : 0, where);
    assert.equal(picture.rects.filter((rect) => rect.x === X_BAR && rect.y > 290 && rect.y < 376).length, now.bars > 0 ? 3 : 0, where);
  }
  const totals = drawn(beatOf('totals').start + 2.6);
  assert.deepEqual(results(totals).map((entry) => entry.color), [RED], 'the result as shipped comes before the result of the rule');
  assert.deepEqual([results(drawn(endOf('gap'))).length, results(drawn(endOf('totals'))).map((entry) => entry.color)], [0, [RED, GREEN]], 'no result stands there before the bars, and the practice variation waits for its own step');
});

test('the final scene holds both pictures, the three bills, and the three results, and drawScene runs against a bare 2D context at sampled moments', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual([end.names, end.shippedRows, end.timeBox, end.ruleRows, end.gapNote, end.bars, end.shippedLine, end.ruleLine, end.practiceLine], [1, 8, 1, 8, 1, 1, 1, 1, 1]);
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    const values = [now.names, now.shippedRows, now.timeBox, now.ruleRows, now.gapNote, now.bars, now.shippedLine, now.ruleLine, now.practiceLine];
    if (before) values.forEach((value, index) => assert.ok(value >= before[index] - 1e-9, `nothing is taken back at ${t}`));
    assert.ok(now.caption.length > 20);
    before = values;
  }
  const { ctx, calls, written } = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  written.length = 0;
  drawScene(ctx, scene(timeline.duration));
  for (const needs of ['fillRect', 'fillText', 'strokeRect', 'stroke', 'moveTo', 'lineTo']) assert.ok(calls.has(needs), needs);
  const texts = written.map((entry) => entry.text);
  for (const text of ['a cache for the front of a prompt: what never changes comes first, and the mark after it', 'a row for each request, a box for each block of its prompt (not to scale); the mark ends the front',
    'as shipped: 0 hits and 8 writes, billed like 31,410: 24 percent more than without a cache', 'with the rule: 6 hits and 2 writes, billed like 10,694: 58 percent less than without a cache',
    'practice: a front under 1,024 tokens is not cached; made longer, the prompt costs less: 4,804 against 6,994', 'a front that is written', 'a front that is read', 'after the mark: plain price', 'practice: the minimum']) assert.ok(texts.includes(text), text);
  assert.deepEqual(written.filter((entry) => entry.y > 376 && entry.y < 430).map((entry) => [entry.color, entry.x, entry.y]), [[RED, X_NOTE, 386], [GREEN, X_NOTE, 404], [AMBER, X_NOTE, 422]]);
  const last = drawn(timeline.duration);
  const bars = [['no cache', 2539400, DIM], ['as shipped', 3141000, RED], ['the rule', 1069400, GREEN]];
  assert.deepEqual([last.rects.filter((rect) => rect.x === X_BAR && rect.y > 290 && rect.y < 376).map((rect) => [rect.y, fine(rect.w), rect.h, rect.color]), last.written.filter((entry) => entry.x === X_NOTE && entry.y > 290 && entry.y < 376).map((entry) => [entry.text, entry.y, entry.color]),
    last.written.filter((entry) => entry.x > X_BAR && entry.x < 460 && entry.y > 290 && entry.y < 376).map((entry) => [entry.text, fine(entry.x), entry.color])],
    [bars.map(([name, billed, color], place) => [306 + place * 16 - 4, fine(billed / 3141000 * 240), 8, color]), bars.map(([name, billed, color], place) => [name, 306 + place * 16 + 4, color]), [['25,394', fine(130 + 2539400 / 3141000 * 240 + 6), DIM], ['31,410', 376, RED], ['10,694', fine(130 + 1069400 / 3141000 * 240 + 6), GREEN]]],
    'three bars, the longest for what shipped: it costs more than no cache');
  assert.deepEqual(drawn(beatOf('totals').start + 0.4 + 0.6).rects.filter((rect) => rect.x === X_BAR && rect.y > 290 && rect.y < 376).map((rect) => fine(rect.w)), bars.map(([name, billed]) => fine(billed / 3141000 * 240 * 0.5)), 'halfway, every bar has half its length');
  assert.deepEqual([last.written.filter((entry) => entry.color === AMBER && entry.y < 376).map((entry) => [entry.text, entry.x, entry.y]), [BAR_TOP, BAR_ROW, BAR_WIDE, X_BAR, LOWER_TOP]],
    [[['a front of 700 tokens is not cached: 0 hits, 6,994', X_RULE, 326], ['a front of 1,100 tokens is: 6 hits, 4,804', X_RULE, 342]], [306, 16, 240, 130, 304]], 'the practice variation: the shorter front costs more than the longer one');
  assert.deepEqual([last.rects.filter((rect) => rect.y > 400).map((rect) => [rect.x, rect.y, rect.w, rect.h, rect.color]), last.boxes.filter((box) => box.y > 400).map((box) => [box.x, box.y, box.w, box.h, box.color]), last.written.filter((entry) => entry.y === 451).map((entry) => [entry.text, entry.x, entry.color])],
    [[[28, 443, 18, 8, INK], [398, 443, 18, 8, TRACK], [618, 443, 18, 8, AMBER]], [[222.5, 443.5, 17, 7, INK]], [['a front that is written', 54, DIM], ['a front that is read', 248, DIM], ['after the mark: plain price', 424, DIM], ['practice: the minimum', 644, DIM]]],
    'the key tells a filled front from an outlined one');
  const picture = (seconds) => { const out = drawn(seconds); return JSON.stringify([out.written, out.rects, out.boxes, out.paths]); };
  assert.equal(picture(timeline.duration), picture(timeline.duration + 60), 'the still picture is the frame the animation rests on');
});
