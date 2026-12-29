// The lesson animation must replay the real functions: its trace is compared
// with the fixture the Python suite derives from solution.py and the practice
// files, its timeline must be a reading pace, and its scenes must stay
// consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, apart, inverseNormal, boundFor, firstBeyond, boundsOf, several, two, where, told, xOfLook, yOf, X_NOTE, CHART, W, H, STEP_MS, DROP, COME, GLIDE, SLIDE }
  from '../scenarios/plan-the-looks-before-the-first-look/visuals/plannedLooksModel.js';
import { near as within, frame } from './helpers/lesson-motion.mjs';

const from = (relative) => new URL(`../scenarios/plan-the-looks-before-the-first-look/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(from('looks.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(from('expected-trace.json'), 'utf8'));
const output = fs.readFileSync(from('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(from('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const endOf = (kind) => beatOf(kind).start + beatOf(kind).duration - 0.01;
const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', TRACK = '#33405c', GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
function seeded(seed) {
  let state = seed;
  return () => { state = (state * 1103515245 + 12345) % 2147483648; return (Math.floor(state / 65536) % 10000 + 0.5) / 10000; };
}
// A context that writes down what is drawn: texts and filled boxes, and apart from them the boxes that clear the canvas.
function recorder() {
  const calls = new Set();
  const written = [], rects = [], clears = [];
  const state = { globalAlpha: 1 };
  const ctx = new Proxy({}, {
    get: (target, name) => (name === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(name));
      if (name === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle, alpha: state.globalAlpha, align: state.textAlign, font: state.font, base: state.textBaseline });
      if (name === 'fillRect' && args[2] === W && args[3] === H) clears.push([args[0], args[1], state.fillStyle, state.globalAlpha, written.length + rects.length]);
      if (name === 'fillRect' && !(args[2] === W && args[3] === H)) rects.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.fillStyle });
      return undefined;
    }),
    set: (target, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written, rects, clears };
}
// The scene without its motion: every part as the fields of the scene give it, as a reader who has turned motion off
// sees it at every moment, and as every step ends.
const resting = (seconds, of = scene) => ({ ...of(seconds), motion: undefined });
const drawn = (seconds, of = scene) => { const out = recorder(); drawScene(out.ctx, resting(seconds, of)); return out; };
// Places in the picture, worked out here. The looks stand 70 apart from 170 on. A distance of nothing is the line
// at 290, and every unit is 62 higher, so the bound 1.96 stands at 168 and the bound 2.81 at 116. A look is a
// square of 9 around its place, and the look that ends the evaluation as shipped a square of 13. The tickets of a
// look stand at 338. The lines of the chart run from 120 to 850.
const xOf = (place) => 170 + place * 70;
const yAt = (distance) => Math.round(290 - Math.max(-0.5, Math.min(3.5, distance)) * 62);
// How far apart the prompts are at the ten looks of the lesson, and the heights of their squares.
const APART = [1.154701, 1.87663, 2.12132, 1.717911, 1.414214, 1.1717, 0.970143, 0.679366, 0.536056, 0.408248];
const HEIGHTS = [218, 174, 158, 183, 202, 217, 230, 248, 257, 265];
const TICKETS = [50, 100, 150, 200, 250, 300, 350, 400, 450, 500];
// The squares of the looks that have come: white and 9 wide, but for the third once the stop is shown, which is red and 13 wide.
const wantedSquares = (seen, stopped) => HEIGHTS.slice(0, seen).map((y, place) => (stopped && place === 2 ? [xOf(place) - 6, y - 6, 13, 13, RED] : [xOf(place) - 4, y - 4, 9, 9, INK]));
const squaresOf = (picture) => picture.rects.filter((rect) => rect.w === rect.h && rect.y < 430).map((rect) => [rect.x, rect.y, rect.w, rect.h, rect.color]);
const linesOf = (picture) => picture.rects.filter((rect) => rect.w === 730).map((rect) => [rect.x, rect.y, rect.h, rect.color]);
const marksOf = (picture) => picture.rects.filter((rect) => rect.w === 24).map((rect) => [rect.x, rect.y, rect.h, rect.color]);
const wantedMarks = expected.practice.answer.bounds.map((bound, place) => [xOf(place) - 12, yAt(bound), 2, AMBER]);
const textsAt = (picture, y) => picture.written.filter((entry) => entry.y === y).map((entry) => [entry.text, entry.x, entry.color, entry.align]);
const wantedTickets = (seen) => [...TICKETS.slice(0, seen).map((tickets, place) => [String(tickets), xOf(place), DIM, 'center']), ...(seen > 0 ? [['tickets', 106, DIM, 'right']] : [])];
const ONE_LABEL = [['1.96, the bound for one look', 846, RED, 'right']];
const SHARED_LABEL = [['2.81, the bound for each of 10 looks', 846, GREEN, 'right']];
const STOP_LABEL = [['look 3: 2.12', 310, RED, 'center']];
const LAST_LABEL = [['look 10: 0.41', 800, INK, 'center']];
const results = (picture) => picture.written.filter((entry) => entry.y > 376 && entry.y < 430);
// The two ends of a text at 0.6 em a character and a width of 1.1, as the audit of the figure text measures it.
const wideOf = (entry) => entry.text.length * 6.3 * 1.1 * (entry.y === 30 ? 13 / 10.5 : 1);
const rightOf = (entry) => (entry.align === 'center' ? entry.x + wideOf(entry) / 2 : (entry.align === 'right' ? entry.x : entry.x + wideOf(entry)));
const leftOf = (entry) => (entry.align === 'center' ? entry.x - wideOf(entry) / 2 : (entry.align === 'right' ? entry.x - wideOf(entry) : entry.x));
const other = (changed) => { const given = { ...data, ...changed }; const traced = buildTrace(given); const line = buildTimeline(traced); return { given, traced, line, words: line.beats.map((beat) => beat.caption).join(' '), of: (seconds) => sceneAt(line, traced, given, seconds) }; };

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual([trace.alarm, trace.looks.map((look) => look.tickets), trace.looks.map((look) => look.apart), trace.one, trace.shared, trace.shipped, trace.rule, trace.practice.looks.map((look) => look.apart), trace.practice.shipped,
    trace.practice.answer],
    [0.05, TICKETS, APART, 1.959964, 2.807034, { look: 3, tickets: 150, apart: 2.12132, better: 'B' }, null, [0.894427, 1.264911, 1.524002, 1.766904, 2.04939, 2.236068, 2.39188, 2.468854, 2.611715, 2.760262],
      { bounds: [2.807034, 2.807034, 2.807034, 2.807034, 2.807034, 2.807034, 2.807034, 2.807034, 2.807034, 2.807034], found: null },
      { bounds: [3.317247, 3.118429, 2.996914, 2.908096, 2.837597, 2.778887, 2.728431, 2.684091, 2.644473, 2.608616], found: { look: 10, tickets: 500, apart: 2.760262, better: 'B' } }]);
  // The value that a normal number stays under with a given chance, against the values that Python's
  // statistics.NormalDist().inv_cdf gave for the same chances: in the middle of the bell, on its sides, and at its far ends.
  for (const [p, x] of [[0.975, 1.9599639845400536], [0.9975, 2.8070337683438114], [0.5, 0], [0.9, 1.2815515655446008], [0.1, -1.2815515655446008], [0.025, -1.9599639845400538], [0.999999999999, 7.0344869100478356], [1e-12, -7.034483825301132],
    [0.925, 1.439531470938456], [0.075, -1.4395314709384557], [0.9999999, 5.199337582290662], [0.08, -1.4050715603096322], [0.2, -0.8416212335729142], [0.3, -0.5244005127080407], [0.4, -0.2533471031357998], [0.55, 0.12566134685507413],
    [0.6, 0.2533471031357998], [0.7, 0.5244005127080407], [0.8, 0.8416212335729144], [0.92, 1.4050715603096327], [0.95, 1.6448536269514715], [0.99, 2.3263478740408408], [0.999, 3.090232306167813], [0.99999, 4.26489079392384],
    [0.99999999, 5.612001243305506], [1e-3, -3.090232306167813], [1e-6, -4.753424308822899], [1e-9, -5.9978070150076865], [1e-10, -6.361340902404056], [1e-11, -6.706023155495136], [1e-20, -9.262340089798405], [1e-50, -14.933337534788489],
    [1e-100, -21.27345356096532], [1e-300, -37.0470962993612], [0.999999999999999, 7.941444487415977]]) assert.ok(Math.abs(inverseNormal(p) - x) < 1e-12, `the value for ${p}`);
  for (const p of [0, 1, -0.1, 1.5, Number.NaN]) assert.throws(() => inverseNormal(p), /0\.0 < p < 1\.0/);
  let before = -Infinity;
  for (let p = 0.001; p < 1; p += 0.001) {
    const x = inverseNormal(p);
    assert.ok(x > before && Math.abs(x + inverseNormal(1 - p)) < 1e-9, `the values rise with the chance, and are the same on both sides of the bell, at ${p}`);
    before = x;
  }
  // The bounds, against those of the Python functions.
  const six = (number) => Math.round(number * 1e6) / 1e6;
  assert.deepEqual([[1, 2, 3, 4, 5, 10, 12, 20].map((looks) => six(boundFor(looks, 0.05))), six(boundFor(1, 0.2)), six(boundFor(2, 0.2)), six(boundFor(1, 0.01)), boundsOf(3, 0.05, 'answer').map(six), boundsOf(2, 0.06, 'answer').map(six),
    boundsOf(1, 0.05, 'answer').map(six), boundsOf(0, 0.05, 'answer'), boundsOf(0, 0.05, 'shipped'), boundsOf(3, 0.05, 'shipped').map(six), boundsOf(1, 0.05, 'shipped').map(six)],
    [[1.959964, 2.241403, 2.39398, 2.497705, 2.575829, 2.807034, 2.86526, 3.023341], 1.281552, 1.644854, 2.575829, [2.638257, 2.39398, 2.241403], [2.326348, 2.053749], [1.959964], [], [], [2.39398, 2.39398, 2.39398], [1.959964]]);
  assert.throws(() => boundFor(0, 0.05), /division by zero/);
  assert.throws(() => boundFor(1, 2), /0\.0 < p < 1\.0/);
  assert.throws(() => buildTrace({ ...data, looks: [] }), /division by zero/);
  // The parts of the port on seeded looks, against results worked out another way.
  const next = seeded(1511);
  for (let round = 0; round < 400; round += 1) {
    const where_ = `round ${round}`;
    const count = 1 + Math.floor(next() * 12);
    let onlyA = 0, onlyB = 0;
    const looks = Array.from({ length: count }, (unused, place) => { onlyA += Math.floor(next() * 14); onlyB += Math.floor(next() * 14); return [50 * (place + 1), onlyA, onlyB]; });
    const kept = JSON.stringify(looks);
    // How far apart: the tickets that speak for B less the half that chance would give, in units of the spread of as many coin tosses.
    const distances = looks.map(([tickets, a, b]) => (a + b === 0 ? 0 : (b - (a + b) / 2) / (Math.sqrt(a + b) / 2)));
    looks.forEach(([tickets, a, b], place) => assert.ok(Math.abs(apart(a, b) - distances[place]) < 1e-12, where_));
    // The first look beyond one bound, and beyond a bound of its own.
    const bound = 0.5 + next() * 3;
    const own = looks.map(() => 0.5 + next() * 3);
    const places = looks.map((look, place) => place);
    const single = places.filter((place) => Math.abs(apart(looks[place][1], looks[place][2])) >= bound)[0];
    const each = places.filter((place) => Math.abs(apart(looks[place][1], looks[place][2])) >= own[place])[0];
    const found = (place) => (place === undefined ? null : { look: place + 1, tickets: looks[place][0], apart: apart(looks[place][1], looks[place][2]), better: looks[place][2] > looks[place][1] ? 'B' : 'A' });
    assert.deepEqual([firstBeyond(looks, bound), firstBeyond(looks, own), firstBeyond(looks, own.slice(0, 1)), firstBeyond(looks, []), JSON.stringify(looks)],
      [found(single), found(each), Math.abs(apart(looks[0][1], looks[0][2])) >= own[0] ? found(0) : null, null, kept], where_);
    // The trace: the bound for one look and the shared bound, and where each of them stops the evaluation. The shared bound never stops it earlier.
    const traced = buildTrace({ alarm: 0.05, looks, practice: looks });
    assert.deepEqual([traced.one, traced.shared, traced.looks.map((look) => look.tickets), traced.shipped === null ? null : traced.shipped.look, traced.rule === null ? null : traced.rule.look,
      traced.rule === null || (traced.shipped !== null && traced.shipped.look <= traced.rule.look), traced.practice.shipped.bounds.every((value) => value === traced.shared), traced.practice.answer.bounds.length],
      [1.959964, six(boundFor(count, 0.05)), looks.map((look) => look[0]), firstBeyond(looks, boundFor(1, 0.05)) === null ? null : firstBeyond(looks, boundFor(1, 0.05)).look,
        firstBeyond(looks, boundFor(count, 0.05)) === null ? null : firstBeyond(looks, boundFor(count, 0.05)).look, true, true, count], where_);
  }
  assert.deepEqual([apart(0, 0), apart(4, 8) === 4 / Math.sqrt(12), apart(8, 4), apart(0, 4), firstBeyond([], 1.96), firstBeyond([[50, 0, 4]], 2), firstBeyond([[50, 0, 4]], 2.01), firstBeyond([[50, 4, 0]], 2), firstBeyond([[50, 0, 0], [100, 0, 9]], [0.1, 9]),
    firstBeyond([[50, 3, 3]], 0), firstBeyond([[50, 3, 3]], [0]),
    several(1, 'look', 'looks'), several(0, 'look', 'looks'), two(2.12132), two(-0.5), two(2), where(null), where({ look: 3, apart: 2.12132 }), where({ look: 1, apart: -2 }), told({ look: 3, tickets: 150, apart: 2.12132 }), told({ look: 1, tickets: 1, apart: -2 }),
    xOfLook(0), xOfLook(9), yOf(0), yOf(1), yOf(9), yOf(-9), yOf(3.5), yOf(-0.5)],
    [0, true, -4 / Math.sqrt(12), 2, null, { look: 1, tickets: 50, apart: 2, better: 'B' }, null, { look: 1, tickets: 50, apart: -2, better: 'A' }, null, { look: 1, tickets: 50, apart: 0, better: 'A' }, { look: 1, tickets: 50, apart: 0, better: 'A' }, '1 look', '0 looks', '2.12', '-0.50', '2.00', 'no look', 'look 3, at 2.12', 'look 1, at -2.00',
      'look 3, after 150 tickets, is at 2.12', 'look 1, after 1 ticket, is at -2.00', 170, 800, 290, 228, 73, 321, 73, 321]);
  assert.throws(() => firstBeyond([[50, 0, 0]], [9, 9]), TypeError, 'a bound for a look that is not there');
  // Other inputs, on which the words fall another way.
  const one = other({ looks: [[50, 4, 12]] }), quiet = other({ looks: [[50, 5, 6], [100, 11, 12], [150, 17, 18]] }), clear = other({ looks: [[50, 2, 20], [100, 4, 40]] }), aAhead = other({ looks: [[50, 20, 4], [100, 24, 10]] }),
    lastStop = other({ looks: [[50, 5, 6], [100, 11, 12], [150, 12, 28]] }), third = other({ looks: [[50, 5, 6], [100, 11, 12], [150, 12, 28], [200, 20, 30]] }), later = other({ looks: [[50, 4, 12], [100, 5, 25], [150, 6, 26]] }),
    near = other({ looks: [[50, 5, 6], [100, 11, 12], [150, 12, 24], [200, 18, 30]] }), long = other({ looks: [...data.looks, [550, 50, 55], [600, 55, 60]] }), practiceNone = other({ practice: [] }),
    practiceEarly = other({ practice: [[50, 0, 16], [100, 0, 30]] }), loose = other({ alarm: 0.2, looks: [[50, 4, 12]] });
  const end = (given) => drawn(999, given.of);
  const labels = (given) => end(given).written.filter((entry) => entry.text.startsWith('look ') && entry.align === 'center').map((entry) => [entry.text, entry.x, entry.y, entry.color]);
  const bounds = (given) => end(given).written.filter((entry) => entry.align === 'right' && entry.text.includes('bound')).map((entry) => [entry.text, entry.y, entry.color]);
  assert.deepEqual([one.words.includes('The team looks at the result 1 time, and as shipped the first look beyond the bound ends the evaluation.'), one.words.includes('Here look 1, after 50 tickets, is at 2.00: prompt B ships. But every look'),
    one.words.includes('With the rule the 1 look shares the one chance in 20, which gives each look the bound 1.96.'),
    one.words.includes('Here look 1, after 50 tickets, is at 2.00, which is beyond the shared bound: prompt B is called better, with the chance of a false alarm that was planned.'), one.words.includes('The evaluation ends there, after 50 tickets.'),
    end(one).written[0].text, bounds(one), labels(one), squaresOf(end(one)), linesOf(end(one)), results(end(one)).map((entry) => entry.text).slice(0, 2), one.of(999).seen],
    [true, true, true, true, true, '1 look: as shipped look 1 ends it at 2.00; with a shared bound of 1.96 look 1 does', [['1.96, the bound for one look', 163, RED], ['1.96, the bound for each of 1 look', 182, GREEN]], [['look 1: 2.00', 170, 154, RED]],
      [[164, 160, 13, 13, RED]], [[120, 290, 1, TRACK], [120, 168, 2, RED], [120, 168, 2, GREEN]],
      ['as shipped: look 1, after 50 tickets, is at 2.00, and prompt B ships', 'with the rule: the bound for each look is 1.96, and look 1, after 50 tickets, is at 2.00: prompt B is called better'], 1],
    'one look: the two bounds are one line, the label of the shared bound stands under it, and the look that is beyond it ends the evaluation either way');
  assert.deepEqual([quiet.words.includes('Here no look is beyond the bound for one look, so nothing ships. But every look'), quiet.words.includes('No look is beyond it, so the evaluation runs to its end.'),
    quiet.words.includes('At the last look, after 150 tickets, the prompts are 0.17 apart: no prompt is called better.') && !quiet.words.includes('What shipped'), end(quiet).written[0].text, labels(quiet), bounds(quiet),
    squaresOf(end(quiet)).map((square) => square[4]), results(end(quiet)).map((entry) => entry.text).slice(0, 2), [quiet.of(beatOf('looks').start + 4.3).seen, quiet.of(999).seen]],
    [true, true, true, '3 looks: as shipped no look ends it; with a shared bound of 2.39 no look does', [['look 3: 0.17', 310, yAt(1 / Math.sqrt(35)) - 12, INK]], [['1.96, the bound for one look', 163, RED], ['2.39, the bound for each of 3 looks', 137, GREEN]],
      [INK, INK, INK], ['as shipped: no look is beyond the bound for one look, and nothing ships', 'with the rule: the bound for each look is 2.39, and no look is beyond it: no prompt is called better'], [3, 3]],
    'no look beyond either bound: nothing ships, every look is taken as shipped already, and no square is red');
  assert.deepEqual([clear.words.includes('Here look 1, after 50 tickets, is at 3.84: prompt B ships, and the 1 look after it is never taken.'), clear.words.includes('The evaluation ends there, after 50 tickets, and the 1 look after it is not needed.'),
    labels(clear), squaresOf(end(clear)), clear.of(999).seen, aAhead.words.includes('Here look 1, after 50 tickets, is at -3.27: prompt A ships'), aAhead.words.includes('which is beyond the shared bound: prompt A is called better'),
    labels(aAhead), squaresOf(end(aAhead)), results(end(aAhead)).map((entry) => entry.text)[0]],
    [true, true, [['look 1: 3.84', 170, 61, RED]], [[164, 67, 13, 13, RED]], 1, true, true, [['look 1: -3.27', 170, 309, RED]], [[164, 315, 13, 13, RED]], 'as shipped: look 1, after 50 tickets, is at -3.27, and prompt A ships'],
    'a look far beyond both bounds ends the evaluation with the rule as well, and the look after it is not drawn; its square is cut off at the top of the chart, and for prompt A at the bottom');
  assert.deepEqual([lastStop.words.includes('Here look 3, after 150 tickets, is at 2.53: prompt B ships. But every look'), lastStop.words.includes('The evaluation ends there, after 150 tickets.'), labels(lastStop),
    third.words.includes('The evaluation ends there, after 150 tickets, and the 1 look after it is not needed.'), third.of(999).seen, later.traced.shipped.look, later.traced.rule.look,
    later.words.includes('Here look 1, after 50 tickets, is at 2.00: prompt B ships, and the 2 looks after it are never taken.'), later.words.includes('Here look 2, after 100 tickets, is at 3.65, which is beyond the shared bound: prompt B is called better'),
    later.words.includes('The evaluation ends there, after 100 tickets, and the 1 look after it is not needed.'), later.of(999).seen, [later.of(beatOf('looks').start + 4.3).seen, later.of(beatOf('run').start + 4.3).seen], labels(later)],
    [true, true, [['look 3: 2.53', 310, yAt(16 / Math.sqrt(40)) - 12, RED]], true, 3, 1, 2, true, true, true, 2, [1, 2], [['look 1: 2.00', 170, 154, RED]]],
    'a stop at the last look names no look after it; a look that the rule reaches after the stop as shipped ends the evaluation there, and the look after it is never drawn');
  assert.deepEqual([near.traced.shipped.look, near.traced.rule, labels(near), near.words.includes('and the 1 look after it is never taken'), near.words.includes('the 1 look that was never taken as shipped is taken now'),
    near.words.includes('What shipped was the best of 3 looks.'), near.of(999).seen],
    [3, null, [['look 3: 2.00', 310, 154, RED]], true, true, true, 4],
    'when the look after the stop is the last one, its label would meet that of the stop, and is left out');
  assert.deepEqual([end(long).written[1].text, end(long).written[0].text, long.of(999).seen, squaresOf(end(long)).length, labels(long), bounds(long)[1], long.words.includes('The team looks at the result 12 times, every 50 tickets'),
    long.words.includes('the 9 looks that were never taken as shipped are taken now'), long.words.includes('At the last look, after 600 tickets, the prompts are 0.47 apart'), marksOf(end(long)).length],
    ['a square for each look: how far apart the two prompts are, in units of what chance alone does (the first 10 of 12 looks)', '12 looks: as shipped look 3 ends it at 2.12; with a shared bound of 2.87 no look does', 10, 10,
      [['look 3: 2.12', 310, 146, RED], ['look 10: 0.41', 800, 253, INK]], ['2.87, the bound for each of 12 looks', yAt(2.86526) - 5, GREEN], true, true, true, 10],
    'of twelve looks ten are drawn and the line under the heading says so; the bound and the captions are of all twelve');
  assert.deepEqual([practiceNone.words.includes('Practice variation, on another evaluation: a share that grows with the number of the look. Here there is no look and no bound, and no look is beyond its bound.'), marksOf(end(practiceNone)),
    results(end(practiceNone)).map((entry) => entry.text)[2], practiceEarly.words.includes('The bounds go down from 2.39 to 2.13, and look 1, after 50 tickets, is at 4.00.'), marksOf(end(practiceEarly)),
    results(end(practiceEarly)).map((entry) => entry.text)[2], loose.traced.one, loose.traced.shared, loose.words.includes('A difference further out than 1.28 is called real: of equal prompts, chance alone gets that far once in 5 at one look.'), bounds(loose)],
    [true, [], 'practice, on another evaluation: with a bound for each look it ends at no look; with one bound, at no look', true, [[158, yAt(2.39398), 2, AMBER], [228, yAt(2.128045), 2, AMBER]],
      'practice, on another evaluation: with a bound for each look it ends at look 1, at 4.00; with one bound, at look 1, at 4.00', 1.281552, 1.281552, true,
      [['1.28, the bound for one look', yAt(1.281552) - 5, RED], ['1.28, the bound for each of 1 look', yAt(1.281552) + 14, GREEN]]],
    'a practice evaluation with no look has no bound and no mark; one that is plain at its first look ends there either way; a chance of one in five gives a lower bound');
  // More inputs: a rule that speaks for the other prompt, stops at other places, looks at uneven steps, single looks and single tickets, and a tight chance.
  const turned = other({ looks: [[50, 4, 12], [100, 40, 14]] }), lastOnly = other({ looks: [[50, 5, 6], [100, 11, 12], [150, 12, 24]] }), clear3 = other({ looks: [[50, 2, 20], [100, 4, 40], [150, 6, 60]] }),
    five = other({ looks: [[50, 5, 6], [100, 11, 12], [150, 12, 24], [200, 18, 30], [250, 25, 36]] }), oneQuiet = other({ looks: [[50, 5, 7]] }),
    lateStop = other({ looks: [[50, 5, 6], [100, 10, 12], [150, 15, 18], [200, 20, 24], [250, 25, 30], [300, 30, 36], [350, 35, 42], [400, 40, 48], [450, 45, 54], [500, 50, 60], [550, 50, 72], [600, 56, 76]] }),
    uneven = other({ looks: [[50, 5, 6], [120, 11, 12], [150, 17, 18]] }), offset = other({ looks: [[100, 5, 6], [150, 11, 12]] }), firstAlone = other({ looks: [[50, 4, 12], [100, 10, 14], [150, 16, 18]] }),
    tight = other({ alarm: 0.0005, looks: [[50, 5, 6], [100, 11, 12]] }), ones = other({ looks: [[1, 0, 1], [2, 0, 2]] }), single = other({ looks: [[1, 0, 1]] }), oneTicket = other({ looks: [[1, 0, 9]] }),
    practiceLong = other({ practice: [...data.practice, [550, 93, 138], [600, 102, 150]] }), practiceOne = other({ practice: [[50, 5, 6]] });
  assert.deepEqual([turned.traced.shipped, turned.traced.rule, turned.words.includes('Here look 1, after 50 tickets, is at 2.00: prompt B ships, and the 1 look after it is never taken.'),
    turned.words.includes('Here look 2, after 100 tickets, is at -3.54, which is beyond the shared bound: prompt A is called better, with the chance of a false alarm that was planned.'), turned.words.includes('The evaluation ends there, after 100 tickets.'),
    results(end(turned)).map((entry) => entry.text).slice(0, 2), end(turned).written[0].text, squaresOf(end(turned)), labels(turned)],
    [{ look: 1, tickets: 50, apart: 2, better: 'B' }, { look: 2, tickets: 100, apart: -3.538152, better: 'A' }, true, true, true,
      ['as shipped: look 1, after 50 tickets, is at 2.00, and prompt B ships', 'with the rule: the bound for each look is 2.24, and look 2, after 100 tickets, is at -3.54: prompt A is called better'],
      '2 looks: as shipped look 1 ends it at 2.00; with a shared bound of 2.24 look 2 does', [[164, 160, 13, 13, RED], [236, 317, 9, 9, INK]], [['look 1: 2.00', 170, 154, RED]]],
    'the rule may speak for the other prompt than the one that shipped');
  assert.deepEqual([lastOnly.traced.shipped.look, lastOnly.traced.rule, lastOnly.words.includes('Here look 3, after 150 tickets, is at 2.00: prompt B ships. But every look'), lastOnly.words.includes('No look is beyond it, so the evaluation runs to its end.'),
    lastOnly.words.includes('At the last look, after 150 tickets, the prompts are 2.00 apart: no prompt is called better. What shipped was the best of 3 looks.'), labels(lastOnly), lastOnly.of(999).seen],
    [3, null, true, true, true, [['look 3: 2.00', 310, 154, RED]], 3], 'a stop at the last look that the shared bound does not confirm: no look was left out, and the look has one label');
  assert.deepEqual([clear3.words.includes('prompt B ships, and the 2 looks after it are never taken.'), clear3.words.includes('The evaluation ends there, after 50 tickets, and the 2 looks after it are not needed.'), clear3.of(999).seen,
    five.words.includes('prompt B ships, and the 2 looks after it are never taken.'), five.words.includes('so the evaluation runs to its end: the 2 looks that were never taken as shipped are taken now.'), labels(five), five.traced.shared,
    oneQuiet.words.includes('Here no look is beyond the bound for one look, so nothing ships.'), oneQuiet.words.includes('At the last look, after 50 tickets, the prompts are 0.58 apart: no prompt is called better.') && !oneQuiet.words.includes('What shipped'),
    labels(oneQuiet), bounds(oneQuiet), bounds(clear)],
    [true, true, 1, true, true, [['look 3: 2.00', 310, 154, RED], ['look 5: 1.41', 450, 191, INK]], 2.575829, true, true, [['look 1: 0.58', 170, 242, INK]],
      [['1.96, the bound for one look', 163, RED], ['1.96, the bound for each of 1 look', 182, GREEN]], [['1.96, the bound for one look', 163, RED], ['2.24, the bound for each of 2 looks', 146, GREEN]]],
    'two looks after a stop are named in the plural; a stop two looks before the end leaves room for the label of the last look; one quiet look has its label');
  assert.deepEqual([lateStop.traced.shipped, lateStop.traced.rule, end(lateStop).written[0].text, lateStop.words.includes('Here look 11, after 550 tickets, is at 1.99: prompt B ships, and the 1 look after it is never taken.'),
    lateStop.words.includes('so the evaluation runs to its end: the 1 look that was never taken as shipped is taken now.'),
    lateStop.words.includes('At the last look, after 600 tickets, the prompts are 1.74 apart: no prompt is called better. What shipped was the best of 11 looks.'),
    [lateStop.of(beatOf('looks').start + 4.3).seen, lateStop.of(beatOf('stop').start + 1).seen, lateStop.of(999).seen], squaresOf(end(lateStop)).map((square) => square[4]).join(' ') === Array(10).fill(INK).join(' '), labels(lateStop)],
    [{ look: 11, tickets: 550, apart: 1.991786, better: 'B' }, null, '12 looks: as shipped look 11 ends it at 1.99; with a shared bound of 2.87 no look does', true, true, true, [10, 10, 10], true, [['look 10: 0.95', 800, 219, INK]]],
    'a stop at a look that the chart has no room for: every look of the chart comes in as shipped, no square is red, and the last look of the chart has its label');
  assert.deepEqual([uneven.words.includes('The team looks at the result 3 times, and as shipped the first look'), offset.words.includes('The team looks at the result 2 times, and as shipped the first look'),
    ones.words.includes('The team looks at the result 2 times, every 1 ticket, and as shipped the first look'), single.words.includes('At the last look, after 1 ticket, the prompts are 1.00 apart: no prompt is called better.'),
    oneTicket.words.includes('Here look 1, after 1 ticket, is at 3.00: prompt B ships. But every look'), oneTicket.words.includes('The evaluation ends there, after 1 ticket.'),
    firstAlone.words.includes('At the last look, after 150 tickets, the prompts are 0.34 apart: no prompt is called better. What shipped was the first look alone.'), labels(firstAlone),
    [tight.traced.one, tight.traced.shared], tight.words.includes('A difference further out than 3.48 is called real: of equal prompts, chance alone gets that far once in 2000 at one look.'), bounds(tight)],
    [true, true, true, true, true, true, true, [['look 1: 2.00', 170, 154, RED], ['look 3: 0.34', 310, 257, INK]], [3.480756, 3.66226], true,
      [['3.48, the bound for one look', 69, RED], ['3.66, the bound for each of 2 looks', 87, GREEN]]],
    'looks at uneven steps are not said to come at even ones; one ticket is one ticket; a stop at the first look is the first look alone; two bounds that are nearly one line have the second label under it');
  assert.deepEqual([practiceLong.traced.practice.answer.bounds, practiceLong.traced.practice.answer.found, practiceLong.words.includes('The bounds go down from 3.41 to 2.67, and look 10, after 500 tickets, is at 2.76.'),
    marksOf(end(practiceLong)), practiceOne.words.includes('Here the one look has the whole chance and the bound 1.96, and no look is beyond its bound.'), marksOf(end(practiceOne))],
    [[3.413634, 3.219968, 3.101862, 3.015672, 2.947347, 2.890512, 2.841714, 2.798868, 2.760617, 2.726023, 2.694413, 2.665285], { look: 10, tickets: 500, apart: 2.760262, better: 'B' }, true,
      [3.413634, 3.219968, 3.101862, 3.015672, 2.947347, 2.890512, 2.841714, 2.798868, 2.760617, 2.726023].map((bound, place) => [xOf(place) - 12, yAt(bound), 2, AMBER]), true, [[158, 168, 2, AMBER]]],
    'a practice evaluation of twelve looks has ten marks on the chart; one of a single look has one bound, the whole chance');
  const lateRule = other({ looks: [[50, 5, 6], [100, 10, 12], [150, 15, 18], [200, 20, 24], [250, 25, 30], [300, 30, 36], [350, 35, 42], [400, 40, 48], [450, 45, 54], [500, 50, 60], [550, 50, 90], [600, 56, 96]] }),
    behind = other({ looks: [[50, 6, 5], [100, 12, 11]] }), second = other({ looks: [[50, 5, 6], [100, 8, 20], [150, 20, 24]] });
  assert.deepEqual([[lateRule.traced.shipped.look, lateRule.traced.rule.look], end(lateRule).written[0].text, lateRule.words.includes('Here look 11, after 550 tickets, is at 3.38: prompt B ships, and the 1 look after it is never taken.'),
    lateRule.words.includes('Here look 11, after 550 tickets, is at 3.38, which is beyond the shared bound: prompt B is called better'), lateRule.words.includes('The evaluation ends there, after 550 tickets, and the 1 look after it is not needed.'),
    [lateRule.of(beatOf('looks').start + 4.3).seen, lateRule.of(beatOf('run').start + 4.3).seen, lateRule.of(999).seen], labels(lateRule), squaresOf(end(lateRule)).length,
    behind.words.includes('At the last look, after 100 tickets, the prompts are -0.21 apart: no prompt is called better.'), labels(behind), squaresOf(end(behind)), end(aAhead).written[0].text,
    [second.traced.shipped.look, second.traced.rule], second.words.includes('At the last look, after 150 tickets, the prompts are 0.60 apart: no prompt is called better. What shipped was the best of 2 looks.'), labels(second)],
    [[11, 11], '12 looks: as shipped look 11 ends it at 3.38; with a shared bound of 2.87 look 11 does', true, true, true, [10, 10, 10], [], 10, true, [['look 2: -0.21', 240, 291, INK]], [[166, 305, 9, 9, INK], [236, 299, 9, 9, INK]],
      '2 looks: as shipped look 1 ends it at -3.27; with a shared bound of 2.24 look 1 does', [2, null], true, [['look 2: 2.27', 240, 137, RED]]],
    'a stop of the rule at a look that the chart has no room for brings in no look too many and no label; a last look for prompt A keeps its sign; a stop at the second look is the best of two looks');
  for (const given of [one, quiet, clear, aAhead, lastStop, third, later, near, long, practiceNone, practiceEarly, loose, turned, lastOnly, clear3, five, oneQuiet, lateStop, uneven, offset, firstAlone, tight, ones, single, oneTicket, practiceLong, practiceOne,
    lateRule, behind, second]) {
    assert.ok(end(given).written.every((entry) => rightOf(entry) <= W && leftOf(entry) >= 0), 'every text of every other input is inside the picture');
    for (const beat of given.line.beats) assert.ok(/^[A-Z]/.test(beat.caption) && beat.caption.endsWith('.'), beat.caption);
  }
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['start', 'looks', 'stop', 'rule', 'run', 'end', 'practice']);
  assert.deepEqual([timeline.markers, timeline.duration], [timeline.beats.map((beat) => beat.start), timeline.beats.reduce((sum, beat) => sum + beat.duration, 0)], 'a marker at the start of every beat, the first at zero, and no time after the last beat');
  assert.equal(timeline.markers[0], 0);
});

test('captions state the measured results, in the numbers the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['Orbit compares a new prompt, B, with the one in use, A, on tickets that are graded as they come in. A difference further out than 1.96 is called real: of equal prompts, chance alone gets that far once in 20 at one look.',
    'The team looks at the result 10 times, every 50 tickets, and as shipped the first look beyond the bound ends the evaluation.',
    'Here look 3, after 150 tickets, is at 2.12: prompt B ships, and the 7 looks after it are never taken. But every look was one more chance to get that far.',
    'With the rule the 10 looks share the one chance in 20, which gives each look the bound 2.81.',
    'No look is beyond it, so the evaluation runs to its end: the 7 looks that were never taken as shipped are taken now.',
    'At the last look, after 500 tickets, the prompts are 0.41 apart: no prompt is called better. What shipped was the best of 3 looks.',
    'Practice variation, on another evaluation: a share that grows with the number of the look. The bounds go down from 3.32 to 2.61, and look 10, after 500 tickets, is at 2.76.']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ['10 looks at 500 tickets, each answered by both prompts\n\n',
    'as shipped, the evaluation stops at the first look beyond the bound for one look\n  the bound is 1.96, and look 3, after 150 tickets, is at 2.12: prompt B ships\n',
    'with the rule, the 10 looks share one chance of a false alarm in 20\n  the bound for each look is 2.81, and no look is beyond it\n  the last look, after 500 tickets, is at 0.41: no prompt is called better\nOK\n',
    `${trace.looks.length} looks at ${trace.looks[9].tickets} tickets`, `  the bound is ${two(trace.one)}, and ${told(trace.shipped)}: prompt ${trace.shipped.better} ships\n`,
    `the ${trace.looks.length} looks share one chance of a false alarm in ${Math.round(1 / trace.alarm)}\n`, `  the bound for each look is ${two(trace.shared)}, and no look is beyond it\n`,
    `  the last look, after ${trace.looks[9].tickets} tickets, is at ${two(trace.looks[9].apart)}: no prompt is called better\nOK\n`])
    assert.ok(output.includes(printed), printed);
  assert.equal(practiceOutput, '10 looks, and bounds from 3.32 down to 2.61\nlook 10, after 500 tickets, is at 2.76: beyond its bound\nwith the same share for every look the bound is 2.81, and no look is beyond it\nOK\n');
  assert.equal(practiceOutput, `${trace.practice.looks.length} looks, and bounds from ${two(trace.practice.answer.bounds[0])} down to ${two(trace.practice.answer.bounds[9])}\n${told(trace.practice.answer.found)}: beyond its bound\n`
    + `with the same share for every look the bound is ${two(trace.practice.shipped.bounds[0])}, and no look is beyond it\nOK\n`);
  assert.deepEqual([trace.rule, trace.practice.shipped.found], [null, null], 'no look is beyond the shared bound, in the lesson and in the practice file as it ships');
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('the bound for one look comes first, three looks come in, and as shipped the third, above the bound, ends the evaluation', () => {
  const early = drawn(0.1);
  assert.deepEqual([early.rects.filter((rect) => rect.y < 430).map((rect) => [rect.x, rect.y, rect.w, rect.h, rect.color]), early.written.filter((entry) => entry.y < 60).map((entry) => [entry.text, entry.x, entry.y, entry.color]),
    early.written.filter((entry) => entry.y > 60 && entry.y < 430).map((entry) => [entry.text, entry.x, entry.y, entry.color, entry.align])],
    [[[120, 290, 730, 1, TRACK]], [['10 looks: as shipped look 3 ends it at 2.12; with a shared bound of 2.81 no look does', 28, 30, INK],
      ['a square for each look: how far apart the two prompts are, in units of what chance alone does', 28, 50, DIM]], [['0', 106, 294, DIM, 'left']]], 'at first only the line of nothing is there');
  const start = drawn(endOf('start'));
  assert.deepEqual([linesOf(start), textsAt(start, 163), squaresOf(start), linesOf(drawn(beatOf('start').start + 0.4)).length], [[[120, 290, 1, TRACK], [120, 168, 2, RED]], ONE_LABEL, [], 1],
    'a red line at 1.96, the bound for one look, with its name at its right end');
  const some = drawn(beatOf('looks').start + 1.4);
  assert.deepEqual([scene(beatOf('looks').start + 1.4).seen, squaresOf(some), textsAt(some, 338)], [2, wantedSquares(2, false), wantedTickets(2)], 'the looks come in one after another, each with its tickets under the line');
  const looks = drawn(endOf('looks'));
  assert.deepEqual([squaresOf(looks), squaresOf(looks).map((square) => square[1] + 4), textsAt(looks, 338).map((entry) => entry[0]), textsAt(looks, 146), results(looks).length],
    [wantedSquares(3, false), [218, 174, 158], ['50', '100', '150', 'tickets'], [], 0], 'three white squares, the third above the red line at 168: as shipped no further look is taken');
  const stop = drawn(beatOf('stop').start + 1.2);
  assert.deepEqual([squaresOf(stop), textsAt(stop, 146), results(stop).length, squaresOf(drawn(beatOf('stop').start + 0.4))], [wantedSquares(3, true), STOP_LABEL, 0, wantedSquares(3, false)],
    'the third square turns red and larger, with its look and its distance over it');
  const fading = results(drawn(beatOf('stop').start + 2.65));
  assert.deepEqual([fading.length, Math.round(fading[0].alpha * 100)], [1, 50], 'a result fades in: half there in the middle of its half second');
  const stopped = drawn(endOf('stop'));
  assert.deepEqual([results(stopped).map((entry) => [entry.text, entry.color]), linesOf(stopped).length, X_NOTE, CHART],
    [[['as shipped: look 3, after 150 tickets, is at 2.12, and prompt B ships', RED]], 2, 28, { left: 120, right: 850, first: 170, pitch: 70, zero: 290, unit: 62, top: 3.5, low: -0.5, square: 9, most: 10, tickets: 338 }]);
  assert.deepEqual([APART.map(yAt), yAt(1.959964), yAt(2.807034), xOf(9) + 35 < 850, 170 - 35 > 120, yAt(3.5) - 12 - 9 > 50, yAt(-0.5) + 7 < 338 - 9, 338 + 3 < 364 - 9, 4 * 6.3 * 1.1 < 70, 13 * 6.3 * 1.1 / 2 < 170 - 28],
    [HEIGHTS, 168, 116, true, true, true, true, true, true, true],
    'the heights of the squares and of the two bounds; ten looks have room between the ends of the lines, a label over the highest square is under the heading, the lowest square is over the tickets, and the tickets of two looks do not meet');
});

test('with the rule a green line stands at the bound that ten looks share, the seven other looks come in, and none reaches it', () => {
  const rule = drawn(endOf('rule'));
  assert.deepEqual([linesOf(rule), textsAt(rule, 111), squaresOf(rule), linesOf(drawn(beatOf('rule').start + 0.4)).length], [[[120, 290, 1, TRACK], [120, 168, 2, RED], [120, 116, 2, GREEN]], SHARED_LABEL, wantedSquares(3, true), 2],
    'a green line at 2.81, above every look so far');
  const some = drawn(beatOf('run').start + 1.4);
  assert.deepEqual([scene(beatOf('run').start + 1.4).seen, squaresOf(some), textsAt(some, 338)], [6, wantedSquares(6, true), wantedTickets(6)], 'the looks that were never taken as shipped come in');
  const run = drawn(endOf('run'));
  assert.deepEqual([squaresOf(run), squaresOf(run).map((square) => square[1] + (square[2] - 1) / 2), squaresOf(run).every((square) => square[1] > 116), squaresOf(run).filter((square) => square[1] + 4 < 168).length, textsAt(run, 253), results(run).length],
    [wantedSquares(10, true), HEIGHTS, true, 1, [], 1], 'ten squares, all under the green line, and one of them, the third, above the red line');
  const last = drawn(endOf('end'));
  assert.deepEqual([textsAt(last, 253), textsAt(drawn(beatOf('end').start + 0.4), 253), results(last).map((entry) => [entry.text, entry.color]), results(drawn(beatOf('end').start + 2.2)).length, marksOf(last)],
    [LAST_LABEL, [], [['as shipped: look 3, after 150 tickets, is at 2.12, and prompt B ships', RED], ['with the rule: the bound for each look is 2.81, and no look is beyond it: no prompt is called better', GREEN]], 1, []],
    'the last look, after 500 tickets, is at 0.41, and no prompt is called better');
});

test('the practice variation has a line, a mark for the bound of every look, and a result', () => {
  const practice = drawn(endOf('practice'));
  assert.deepEqual([textsAt(drawn(endOf('end')), 364), textsAt(practice, 364), marksOf(practice), marksOf(practice).map((mark) => mark[1]), results(practice).map((entry) => [entry.text, entry.color])[2], results(drawn(beatOf('practice').start + 2.4)).length,
    marksOf(drawn(beatOf('practice').start + 0.3)).length],
    [[], [['practice: a share of the chance that grows with the number of the look, and a bound that goes down', 28, AMBER, 'left']], wantedMarks, [84, 97, 104, 110, 114, 118, 121, 124, 126, 128],
      ['practice, on another evaluation: with a bound for each look it ends at look 10, at 2.76; with one bound, at no look', AMBER], 2, 0],
    'ten amber marks that go down from look to look, the first far above the green line and the last under it');
});

test('the steps come in order: the bound for one look, the looks as shipped, the stop, the shared bound, the other looks, the last look, and the practice variation', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where_ = `at ${t.toFixed(2)}`;
    assert.ok(Number.isInteger(now.seen) && now.seen >= 0 && now.seen <= 10, where_);
    assert.ok([now.one, now.stop, now.shared, now.last].every((value) => value === true || value === false) && [now.shippedLine, now.ruleLine, now.practice, now.practiceLine].every((value) => value >= 0 && value <= 1), where_);
    if (now.seen > 0) assert.equal(now.one, true, where_);
    if (now.stop) assert.equal(now.seen >= 3, true, where_);
    if (now.shippedLine > 0) assert.equal(now.stop, true, where_);
    if (now.shared) assert.equal(now.shippedLine, 1, where_);
    if (now.seen > 3) assert.equal(now.shared, true, where_);
    if (now.last) assert.equal(now.seen, 10, where_);
    if (now.ruleLine > 0) assert.equal(now.last, true, where_);
    if (now.practice > 0) assert.equal(now.ruleLine, 1, where_);
    if (now.practiceLine > 0) assert.equal(now.practice, 1, where_);
  }
  // Each part comes at its moment and not before: a little before it is not there, and a little after it is.
  for (const [kind, from, field] of [['start', 0.5, 'one'], ['stop', 0.5, 'stop'], ['stop', 2.4, 'shippedLine'], ['rule', 0.5, 'shared'], ['end', 0.5, 'last'], ['end', 2.4, 'ruleLine'], ['practice', 0.4, 'practice'], ['practice', 2.6, 'practiceLine']]) {
    assert.deepEqual([Number(scene(beatOf(kind).start + from - 0.05)[field]) > 0, Number(scene(beatOf(kind).start + from + 0.05)[field]) > 0], [false, true], field);
  }
  // What fades in is half there in the middle of its half second.
  assert.deepEqual([results(drawn(beatOf('end').start + 2.65))[1].alpha, results(drawn(beatOf('practice').start + 2.85))[2].alpha, drawn(beatOf('practice').start + 0.65).written.filter((entry) => entry.y === 364)[0].alpha].map((alpha) => Math.round(alpha * 100)),
    [50, 50, 50]);
  assert.deepEqual([scene(beatOf('looks').start + 0.3).seen, scene(beatOf('looks').start + 0.45).seen, scene(endOf('stop')).seen, scene(endOf('rule')).seen, scene(beatOf('run').start + 0.3).seen, scene(beatOf('run').start + 0.45).seen],
    [0, 1, 3, 3, 3, 4], 'the first look is there as soon as its step begins; the fourth comes when the rule runs on, and not before');
  assert.deepEqual([scene(beatOf('run').start + 2).seen, scene(beatOf('looks').start + 1.8).seen], [8, 2], 'the looks come in at an even pace, over two and a half seconds');
  // At every moment the picture agrees with itself: the lines of the bounds, the squares of the looks that have
  // come with their tickets, the two labels of looks, the marks of the practice variation, and each line of text.
  for (let t = 0; t <= timeline.duration; t += 0.1) {
    const picture = drawn(t);
    const now = scene(t);
    const where_ = `at ${t.toFixed(1)}`;
    assert.deepEqual([linesOf(picture), squaresOf(picture), textsAt(picture, 338), textsAt(picture, 163), textsAt(picture, 111), textsAt(picture, 146), textsAt(picture, 253), marksOf(picture)],
      [[[120, 290, 1, TRACK], ...(now.one ? [[120, 168, 2, RED]] : []), ...(now.shared ? [[120, 116, 2, GREEN]] : [])], wantedSquares(now.seen, now.stop), wantedTickets(now.seen), now.one ? ONE_LABEL : [],
        now.shared ? SHARED_LABEL : [], now.stop ? STOP_LABEL : [], now.last ? LAST_LABEL : [], now.practice > 0 ? wantedMarks : []], where_);
    assert.deepEqual([textsAt(picture, 364).length, results(picture).length, picture.rects.filter((rect) => rect.y < 430).length, picture.written.length],
      [now.practice > 0 ? 1 : 0, (now.shippedLine > 0 ? 1 : 0) + (now.ruleLine > 0 ? 1 : 0) + (now.practiceLine > 0 ? 1 : 0), 1 + (now.one ? 1 : 0) + (now.shared ? 1 : 0) + now.seen + (now.practice > 0 ? 10 : 0),
        7 + (now.one ? 1 : 0) + (now.shared ? 1 : 0) + now.seen + (now.seen > 0 ? 1 : 0) + (now.stop ? 1 : 0) + (now.last ? 1 : 0) + (now.practice > 0 ? 1 : 0) + (now.shippedLine > 0 ? 1 : 0) + (now.ruleLine > 0 ? 1 : 0)
          + (now.practiceLine > 0 ? 1 : 0)], where_);
    assert.ok(picture.written.every((entry) => rightOf(entry) <= W && leftOf(entry) >= 0), where_);
    assert.ok(picture.written.filter((entry) => entry.y === 451 || entry.y < 345).every((entry) => entry.alpha === 1), `what does not fade in is drawn in full, ${where_}`);
  }
});

test('the final scene holds the ten looks, both bounds, the marks of the practice variation, and the three results, and drawScene runs against a bare 2D context at sampled moments', () => {
  const end = scene(timeline.duration);
  assert.deepEqual([end.finished, scene(timeline.duration - 0.01).finished, end.t, scene(-5).t, scene(999).t, end.beat, end.beatIndex, scene(0).beat, scene(0).beatIndex, end.caption === timeline.beats[6].caption, end.trace === trace],
    [true, false, timeline.duration, 0, timeline.duration, 'practice', 6, 'start', 0, true, true]);
  assert.deepEqual([kinds.map((kind) => scene(beatOf(kind).start).beat), W, H, STEP_MS], [kinds, 900, 486, 50], 'a beat is on from its first moment');
  const fields = (now) => [now.one, now.seen, now.stop, now.shippedLine, now.shared, now.last, now.ruleLine, now.practice, now.practiceLine];
  assert.deepEqual(fields(end), [true, 10, true, 1, true, true, 1, 1, 1]);
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    const values = fields(now);
    if (before) values.forEach((value, index) => assert.ok(Number(value) >= Number(before[index]) - 1e-9, `nothing is taken back at ${t}`));
    assert.ok(now.caption.length > 20);
    before = values;
  }
  const { ctx, calls, written } = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  written.length = 0;
  drawScene(ctx, scene(timeline.duration));
  assert.deepEqual([...calls].sort(), ['fillRect', 'fillText']);
  const said = written.map((entry) => entry.text);
  for (const text of ['10 looks: as shipped look 3 ends it at 2.12; with a shared bound of 2.81 no look does', 'a square for each look: how far apart the two prompts are, in units of what chance alone does', '0', 'tickets', '50', '500',
    '1.96, the bound for one look', '2.81, the bound for each of 10 looks', 'look 3: 2.12', 'look 10: 0.41', 'practice: a share of the chance that grows with the number of the look, and a bound that goes down',
    'as shipped: look 3, after 150 tickets, is at 2.12, and prompt B ships', 'with the rule: the bound for each look is 2.81, and no look is beyond it: no prompt is called better',
    'practice, on another evaluation: with a bound for each look it ends at look 10, at 2.76; with one bound, at no look', 'a look', 'the bound for one look, as shipped', 'the bound that the looks share', 'practice']) assert.ok(said.includes(text), text);
  assert.deepEqual(written.filter((entry) => entry.y > 376 && entry.y < 430).map((entry) => [entry.color, entry.x, entry.y]), [[RED, X_NOTE, 386], [GREEN, X_NOTE, 404], [AMBER, X_NOTE, 422]]);
  const last = drawn(timeline.duration);
  // Every text of the last frame: the heading and the line under it, the nothing of the chart, the names of two bounds, ten numbers of tickets and their name, the labels of two looks, the practice line, three results, and four labels of
  // the key. Every box: three lines, ten squares, ten marks, and the four of the key.
  assert.deepEqual([last.written.length, 2 + 1 + 2 + 10 + 1 + 2 + 1 + 3 + 4, last.rects.length, 3 + 10 + 10 + 4], [26, 26, 27, 27]);
  assert.deepEqual([linesOf(last), squaresOf(last), textsAt(last, 338), textsAt(last, 163), textsAt(last, 111), textsAt(last, 146), textsAt(last, 253), marksOf(last)],
    [[[120, 290, 1, TRACK], [120, 168, 2, RED], [120, 116, 2, GREEN]], wantedSquares(10, true), wantedTickets(10), ONE_LABEL, SHARED_LABEL, STOP_LABEL, LAST_LABEL, wantedMarks]);
  assert.deepEqual([last.rects.filter((rect) => rect.y > 430).map((rect) => [rect.x, rect.y, rect.w, rect.h, rect.color]), last.written.filter((entry) => entry.y === 451).map((entry) => [entry.text, entry.x, entry.color, entry.align])],
    [[[29, 442, 9, 9, INK], [110, 446, 18, 2, RED], [400, 446, 18, 2, GREEN], [778, 446, 18, 2, AMBER]],
      [['a look', 46, DIM, 'left'], ['the bound for one look, as shipped', 135, DIM, 'left'], ['the bound that the looks share', 425, DIM, 'left'], ['practice', 803, DIM, 'left']]], 'the key');
  assert.deepEqual([last.written.filter((entry) => entry.y < 60).map((entry) => [entry.x, entry.y, entry.color]), last.written.every((entry) => entry.alpha === 1), 803 + 8 * 6.3 * 1.1 < W, 425 + 30 * 6.3 * 1.1 < 778, 135 + 34 * 6.3 * 1.1 < 400,
    46 + 6 * 6.3 * 1.1 < 110], [[[28, 30, INK], [28, 50, DIM]], true, true, true, true, true]);
  assert.deepEqual([last.clears, last.written.every((entry) => entry.font === `${entry.y === 30 ? 13 : 10.5}px ui-monospace, Menlo, Consolas, monospace` && entry.base === 'alphabetic'), drawn(11.2).clears],
    [[[0, 0, BG, 1, 0]], true, [[0, 0, BG, 1, 0]]], 'the canvas is cleared once, before anything is drawn; the heading is larger than every other text');
  const faint = recorder();
  faint.ctx.globalAlpha = 0.3;
  drawScene(faint.ctx, resting(5));
  assert.deepEqual([faint.clears, faint.written.length > 5 && faint.written.every((entry) => entry.alpha === 1)], [[[0, 0, BG, 1, 0]], true], 'a context that comes in faint is set right before the canvas is cleared');
  const picture = (seconds) => { const out = drawn(seconds); return JSON.stringify([out.written, out.rects]); };
  assert.equal(picture(timeline.duration), picture(timeline.duration + 60), 'the still picture is the frame the animation rests on');
});

// ---------------------------------------------------------------- motion

const movingAt = (seconds, of = scene) => frame(W, H, of, drawScene, seconds);
const restingAt = (seconds, of = scene) => frame(W, H, (moment) => resting(moment, of), drawScene, seconds);
const when = (kind, local) => beatOf(kind).start + local;
// A line of text of the results rises in in this many seconds.
const LINE = 0.5;
// Every 0.02 s of a step, and its very last moment.
const momentsIn = (beat, of = scene) => {
  const out = [];
  for (let t = beat.start; t < beat.start + beat.duration - 1e-6; t += 0.02) out.push([t, movingAt(t, of)]);
  out.push([beat.start + beat.duration - 1e-6, movingAt(beat.start + beat.duration - 1e-6, of)]);
  return out;
};
const oneWay = (values, what) => values.forEach((value, step) => step === 0 || assert.ok(value >= values[step - 1] - 1e-9, `${what} only goes one way`));
const howMany = (values) => new Set(values.map((value) => value.toFixed(2))).size;
// An eased run, sampled every 0.02 s: the steps from one frame to the next rise to one peak and then fall, with no
// jump at either end, and the first and the last step are small beside the largest.
const smooth = (values, what) => {
  const steps = values.slice(1).map((value, k) => value - values[k]);
  const peak = steps.indexOf(Math.max(...steps));
  steps.forEach((step, k) => k === 0 || assert.ok(k <= peak ? step >= steps[k - 1] - 1e-9 : step <= steps[k - 1] + 1e-9, `${what} runs smoothly, with no jump`));
  const moving = steps.filter((step) => step > 1e-9);
  assert.ok(moving.length >= 5 && moving[0] < steps[peak] / 2 && moving.at(-1) < steps[peak] / 2, `${what} starts slowly and settles slowly`);
};
// One part through the moments of a step, where it is drawn.
const track = (moments, pick) => moments.map(([t, picture]) => [t, pick(picture)]).filter(([, item]) => item);
// A part that runs by `key` from `from` to `to` with an eased run that lasts `soon` seconds; with `fades`, it fades
// in as it comes, and without, it is drawn in full from the first moment. Gives when it came.
const runs = (items, key, from, to, what, soon, fades = true) => {
  const values = items.map(([, item]) => item[key]);
  assert.ok(values.length > 0, `${what} is drawn`);
  const forward = to >= from ? values : values.map((value) => -value);
  oneWay(forward, what);
  assert.ok(howMany(values) >= 5 && within(values[0], from, 1) && within(values.at(-1), to), `${what} runs from ${from} to ${to}`);
  smooth(forward, what);
  // The moments are 0.02 s apart: the first and the last may each come up to one of them late.
  assert.ok(within(items.find(([, item]) => within(item[key], to))[0] - items[0][0], soon, 0.03), `${what} takes ${soon} seconds to come into its place`);
  const alphas = items.map(([, item]) => item.alpha);
  if (fades) {
    oneWay(alphas, `${what}, fading in`);
    assert.ok(alphas[0] < 0.2 && alphas.at(-1) === 1, `${what} fades in as it comes`);
  } else assert.ok(alphas.every((alpha) => alpha === 1), `${what} is drawn in full from the first moment`);
  return items[0][0];
};
// A text that rises DROP px into its place at y in `soon` seconds, and the text itself, anywhere from y to DROP px under it.
const rises = (items, y, what, soon = COME) => runs(items, 'y', y + DROP, y, what, soon, true);
const textAt = (text, x, y) => (picture) => picture.texts.find((item) => item.alpha > 0 && item.text === text && within(item.x, x, 1e-6) && item.y >= y && item.y <= y + DROP);
// The k-th square of the looks, in the order they are drawn, by its middle and its side; and a line of the chart.
const squareOf = (k) => (picture) => {
  const item = picture.rects.filter((one) => one.w === one.h && one.y < 430)[k];
  return item && { x: item.x + (item.w - 1) / 2, y: item.y + (item.w - 1) / 2, w: item.w, alpha: item.alpha, color: item.color };
};
const lineAt = (y, color) => (picture) => picture.rects.find((item) => item.alpha > 0 && item.x === 120 && item.y === y && item.h === 2 && item.color === color);
const markOf = (k) => (picture) => picture.rects.find((item) => item.alpha > 0 && item.w === 24 && item.x === xOfLook(k) - 12);
// A look glides in a straight line from `from` to `to`, [x, y], in `soon` seconds, drawn in full; gives when it came.
const glides = (items, from, to, what, soon) => {
  const came = runs(items, 'y', from[1], to[1], `${what}, up or down`, soon, false);
  if (from[0] === to[0]) assert.ok(items.every(([, item]) => item.x === to[0]), `${what} stays over its look`);
  else runs(items, 'x', from[0], to[0], `${what}, to the right`, soon, false);
  if (from[0] !== to[0] && from[1] !== to[1]) assert.ok(items.every(([, item]) => within((item.x - from[0]) / (to[0] - from[0]), (item.y - from[1]) / (to[1] - from[1]), 1e-6)), `${what} in a straight line`);
  return came;
};

test('in motion the bound for one look grows from the left from 0.5 in 0.4 seconds, and its name rises in', () => {
  const moments = momentsIn(beatOf('start'));
  assert.ok(within(runs(track(moments, lineAt(168, RED)), 'w', 0, 730, 'the red line', COME, false), when('start', 0.5), 0.03));
  assert.ok(within(rises(track(moments, textAt('1.96, the bound for one look', 846, 163)), 163, 'the name of the red line'), when('start', 0.5), 0.03));
});

test('in motion each look glides from the look before it to its place, the first from the line of nothing, 0.8 seconds apart from 0.4 and each in 0.6 seconds, and its tickets rise in with it', () => {
  const moments = momentsIn(beatOf('looks'));
  [0, 1, 2].forEach((k) => {
    const items = track(moments, squareOf(k));
    const from = k === 0 ? [170, 290] : [xOf(k - 1), HEIGHTS[k - 1]];
    assert.ok(within(glides(items, from, [xOf(k), HEIGHTS[k]], `look ${k + 1}`, GLIDE), when('looks', 0.4 + 0.8 * k), 0.03), `look ${k + 1} at its turn`);
    assert.ok(items.every(([, item]) => item.w === 9 && item.color === INK), `look ${k + 1} is a white square of 9`);
    assert.ok(within(rises(track(moments, textAt(String(TICKETS[k]), xOf(k), 338)), 338, `the tickets of look ${k + 1}`, GLIDE), when('looks', 0.4 + 0.8 * k), 0.03), 'its tickets with it');
  });
  // The third look rises past the red line on its way: it is under the line when it sets out and over it when it lands.
  const third = track(moments, squareOf(2));
  assert.deepEqual([third[0][1].y > 168, third.at(-1)[1].y < 168], [true, true]);
});

test('in motion the third look grows into the red square that ends the evaluation, from 9 to 13 in 0.4 seconds from 0.5 where it stands, and its name rises in; then the result as shipped rises in', () => {
  const moments = momentsIn(beatOf('stop'));
  const items = track(moments, squareOf(2)).filter(([t]) => t >= when('stop', 0.5) - 1e-6);
  assert.ok(within(runs(items, 'w', 9, 13, 'the square of the third look', COME, false), when('stop', 0.5), 0.03));
  assert.ok(items.every(([, item]) => within(item.x, 310, 1e-9) && within(item.y, 158, 1e-9) && (item.w === 9 || item.color === RED)), 'it grows around its place, and is red as it grows');
  assert.ok(within(rises(track(moments, textAt('look 3: 2.12', 310, 146)), 146, 'the name of the third look'), when('stop', 0.5), 0.03));
  assert.ok(within(rises(track(moments, textAt('as shipped: look 3, after 150 tickets, is at 2.12, and prompt B ships', 28, 386)), 386, 'the result as shipped', LINE), when('stop', 2.4), 0.03));
  assert.ok(moments.every(([, picture]) => [0, 1].every((k) => { const square = squareOf(k)(picture); return within(square.x, xOf(k), 1e-9) && within(square.y, HEIGHTS[k], 1e-9) && square.w === 9; })), 'the first two looks stand');
});

test('in motion the shared bound grows from the left from 0.5 in 0.4 seconds, and its name rises in', () => {
  const moments = momentsIn(beatOf('rule'));
  assert.ok(within(runs(track(moments, lineAt(116, GREEN)), 'w', 0, 730, 'the green line', COME, false), when('rule', 0.5), 0.03));
  assert.ok(within(rises(track(moments, textAt('2.81, the bound for each of 10 looks', 846, 111)), 111, 'the name of the green line'), when('rule', 0.5), 0.03));
  assert.ok(moments.every(([, picture]) => within(lineAt(168, RED)(picture).w, 730)), 'the red line stands');
});

test('in motion the seven looks of the rule glide on one after another, 2.4 / 7 seconds apart from 0.4, each from the look before it and in the time until the next one sets out, so that only the newest look moves', () => {
  const moments = momentsIn(beatOf('run'));
  for (let k = 3; k < 10; k += 1) {
    const items = track(moments, squareOf(k));
    assert.ok(within(glides(items, [xOf(k - 1), HEIGHTS[k - 1]], [xOf(k), HEIGHTS[k]], `look ${k + 1}`, 2.4 / 7), when('run', 0.4 + 2.4 * (k - 3) / 7), 0.03), `look ${k + 1} at its turn`);
    assert.ok(within(rises(track(moments, textAt(String(TICKETS[k]), xOf(k), 338)), 338, `the tickets of look ${k + 1}`, 2.4 / 7), when('run', 0.4 + 2.4 * (k - 3) / 7), 0.03), 'its tickets with it');
  }
  for (const [t, picture] of moments) {
    const squares = picture.rects.filter((item) => item.w === item.h && item.y < 430);
    const away_ = squares.filter((item, k) => !within(item.x + (item.w - 1) / 2, xOf(k), 1e-6) || !within(item.y + (item.w - 1) / 2, HEIGHTS[k], 1e-6));
    assert.ok(away_.length <= 1 && (away_.length === 0 || away_[0] === squares.at(-1)), `only the newest look moves, at ${t.toFixed(2)}`);
  }
});

test('in motion the name of the last look rises in from 0.5, and then the result of the rule', () => {
  const moments = momentsIn(beatOf('end'));
  assert.ok(within(rises(track(moments, textAt('look 10: 0.41', 800, 253)), 253, 'the name of the last look'), when('end', 0.5), 0.03));
  assert.ok(within(rises(track(moments, textAt('with the rule: the bound for each look is 2.81, and no look is beyond it: no prompt is called better', 28, 404)), 404, 'the result of the rule', LINE), when('end', 2.4), 0.03));
});

test('in motion each mark of the practice fades in at the bound that the file ships for every look, and then moves in 0.5 seconds, 0.15 seconds apart from 0.9, to its own bound: the first ones up and the last ones down', () => {
  const moments = momentsIn(beatOf('practice'));
  const bounds = expected.practice.answer.bounds;
  bounds.forEach((bound, k) => {
    const items = track(moments, markOf(k));
    const start = when('practice', 0.9 + 0.15 * k);
    const before = items.filter(([t]) => t < start - 1e-6), moving = items.filter(([t]) => t >= start - 1e-6);
    assert.ok(within(items[0][0], when('practice', 0.4), 0.03) && before.every(([, item]) => item.y === 116), `mark ${k + 1} comes at the shared bound with the practice line`);
    oneWay(before.map(([, item]) => item.alpha), `mark ${k + 1}, fading in`);
    assert.ok(before[0][1].alpha < 0.2, `mark ${k + 1} fades in`);
    assert.ok(within(runs(moving, 'y', 116, yAt(bound), `mark ${k + 1}`, SLIDE, false), start, 0.03), `mark ${k + 1} at its turn`);
  });
  assert.deepEqual(bounds.map((bound) => Math.sign(116 - yAt(bound))), [1, 1, 1, 1, 1, -1, -1, -1, -1, -1], 'five marks go up and five go down');
  assert.ok(within(rises(track(moments, textAt('practice: a share of the chance that grows with the number of the look, and a bound that goes down', 28, 364)), 364, 'the practice line', LINE), when('practice', 0.4), 0.03));
  assert.ok(within(rises(track(moments, textAt('practice, on another evaluation: with a bound for each look it ends at look 10, at 2.76; with one bound, at no look', 28, 422)), 422, 'the result of the practice', LINE), when('practice', 2.6), 0.03));
});

test('with motion off nothing moves: every text and box drawn at any moment stands where it stands when one of the steps ends, and only its strength changes', () => {
  const place = { texts: (item) => [item.text, item.x, item.y], rects: (item) => [item.x, item.y, item.w, item.h] };
  const known = Object.fromEntries(Object.keys(place).map((key) => [key, new Set()]));
  for (const beat of timeline.beats) {
    const end = restingAt(beat.start + beat.duration - 1e-6);
    for (const [key, of] of Object.entries(place)) end[key].forEach((item) => known[key].add(JSON.stringify(of(item))));
  }
  for (let t = 0; t <= timeline.duration + 1e-9; t += 0.05) {
    const picture = restingAt(Math.min(t, timeline.duration));
    for (const [key, of] of Object.entries(place)) {
      for (const item of picture[key]) if (item.alpha > 0) assert.ok(known[key].has(JSON.stringify(of(item))), `${key} at ${t.toFixed(2)} s: ${JSON.stringify(of(item))} stands where it stands when a step ends`);
    }
  }
});

test('every step ends on the picture at rest: every part is either not there yet or in place, and the frame is the one drawn without motion', () => {
  assert.deepEqual([DROP, COME, GLIDE, SLIDE], [8, 0.4, 0.6, 0.5], 'a text rises 8 px into its place in 0.4 seconds, a look glides for at most 0.6, and a mark of the practice moves in 0.5');
  const picture = (out) => JSON.stringify([out.rects, out.strokes, out.texts, out.paths]);
  for (const beat of timeline.beats) {
    const end = beat.start + beat.duration - 1e-6;
    const { motion } = scene(end);
    const values = [...motion.looks, motion.one, motion.stop, motion.shared, motion.last, ...motion.bounds];
    assert.ok(values.length === 24 && values.every((value) => value === 0 || value === 1), `${beat.kind}: every part is either not there yet or in place`);
    assert.equal(picture(movingAt(end)), picture(restingAt(end)), `${beat.kind}: the moving picture ends on the picture at rest`);
  }
});

test('for other evaluations too every step ends on the picture at rest, every look glides from the look before it, and every mark of the practice moves from the bound that its file ships to its own', () => {
  const picture = (out) => JSON.stringify([out.rects, out.strokes, out.texts, out.paths]);
  for (const changed of [{ looks: [[50, 4, 12]] }, { looks: [[50, 5, 6], [100, 11, 12], [150, 17, 18]] }, { looks: [[50, 2, 20], [100, 4, 40], [150, 6, 60]] }, { looks: [...data.looks, [550, 50, 55], [600, 55, 60]] },
    { practice: [] }, { practice: [[50, 0, 16], [100, 0, 30]] }, { practice: [...data.practice, [550, 93, 138], [600, 102, 150]] }]) {
    const some = other(changed);
    const what = JSON.stringify(changed).slice(0, 60);
    for (const beat of some.line.beats) {
      const end = beat.start + beat.duration - 1e-6;
      assert.equal(picture(movingAt(end, some.of)), picture(restingAt(end, some.of)), `${what}, ${beat.kind}: the picture at rest`);
    }
    // The looks that are taken: as far as the chart has room, and with the rule up to the look that ends it.
    const looks = some.traced.looks.slice(0, some.traced.rule ? Math.min(some.traced.rule.look, 10) : 10), all = [...momentsIn(some.line.beats[1], some.of), ...momentsIn(some.line.beats[4], some.of)];
    assert.equal(track(all, squareOf(looks.length)).length, 0, `${what}: no look after the last one taken`);
    looks.forEach((look, k) => {
      const items = track(all, squareOf(k));
      // The first moment drawn may be up to 0.02 seconds into the glide.
      assert.ok(within(items[0][1].x, k ? xOfLook(k - 1) : xOfLook(0), 1) && within(items[0][1].y, k ? yOf(looks[k - 1].apart) : 290, 1) && within(items.at(-1)[1].x, xOfLook(k)) && within(items.at(-1)[1].y, yOf(look.apart)),
        `${what}: look ${k + 1} from the look before it`);
    });
    const practice = momentsIn(some.line.beats[6], some.of);
    const marks = some.traced.practice.answer.bounds.slice(0, 10);
    marks.forEach((bound, k) => {
      const items = track(practice, markOf(k));
      // A mark that moves sets out at its turn: the k-th of the marks on the chart 1.5 seconds times k / their number after 0.9.
      const moved = items.find(([, item]) => item.y !== items[0][1].y);
      if (moved) assert.ok(within(moved[0], some.line.beats[6].start + 0.9 + 1.5 * k / marks.length, 0.03), `${what}: mark ${k + 1} at its turn`);
      assert.deepEqual([items[0][1].y, items.at(-1)[1].y], [yOf(some.traced.practice.shipped.bounds[k]), yOf(bound)], `${what}: mark ${k + 1} from the bound its file ships to its own`);
    });
  }
});
