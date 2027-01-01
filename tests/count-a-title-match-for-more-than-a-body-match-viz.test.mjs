// The lesson animation must replay the real functions: its trace is compared
// with the fixture the Python suite derives from solution.py and the practice
// files, its port of the functions is held against what Python gives for
// other queries, texts and pages, its timeline must be a reading pace, and
// its scenes must stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, wordsOf, scores, textOf, shippedText, fieldsText, scored, matches, ranked, nine, several, joined, matchesSaid, two, firstRows, dialSaid, weightsSaid, countSaid, topOf, yOf, X_NOTE, ROWS, ROOM, W, H,
  STEP_MS } from '../scenarios/count-a-title-match-for-more-than-a-body-match/visuals/titleWeightModel.js';

import { DROP, CLOSE_IN, ease } from '../src/viz/lessonMotion.js';

const from = (relative) => new URL(`../scenarios/count-a-title-match-for-more-than-a-body-match/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(from('pages.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(from('expected-trace.json'), 'utf8'));
const python = JSON.parse(fs.readFileSync(from('scoring.json'), 'utf8'));
const output = fs.readFileSync(from('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(from('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const endOf = (kind) => beatOf(kind).start + beatOf(kind).duration - 0.01;
const at = (kind, seconds) => beatOf(kind).start + seconds;
const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
// A context that writes down what is drawn: texts, filled boxes and rings, and apart from them the boxes that clear the canvas.
function recorder() {
  const calls = new Set();
  const written = [], rects = [], clears = [], strokes = [];
  const state = { globalAlpha: 1 };
  const ctx = new Proxy({}, {
    get: (target, name) => (name === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(name));
      if (name === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle, alpha: state.globalAlpha, align: state.textAlign, font: state.font, base: state.textBaseline });
      if (name === 'fillRect' && args[2] === W && args[3] === H) clears.push([args[0], args[1], state.fillStyle, state.globalAlpha, written.length + rects.length]);
      if (name === 'fillRect' && !(args[2] === W && args[3] === H)) rects.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.fillStyle, alpha: state.globalAlpha });
      if (name === 'rect') strokes.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.strokeStyle, alpha: state.globalAlpha, width: state.lineWidth });
      return undefined;
    }),
    set: (target, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written, rects, clears, strokes };
}
// The picture at rest, which the tests above read: the scene without its motion, as a reader with motion off sees it
// at every moment; and the picture in motion.
const resting = (seconds, of = scene) => ({ ...of(seconds), motion: undefined });
const drawn = (seconds, of = scene) => { const out = recorder(); drawScene(out.ctx, resting(seconds, of)); return out; };
const moving = (seconds, of = scene) => { const out = recorder(); drawScene(out.ctx, of(seconds)); return out; };
// The lesson, written out here: six pages, and for each the matches, the words and the score of its text, as shipped and with the title five times.
const PAGES = [['Refund policy', [4, 61, 1.33422206], [12, 69, 2.22330722]], ['Order status', [3, 15, 1.88735474], [3, 23, 1.82073965]], ['Gift cards', [1, 9, 0.932576763], [1, 17, 0.858798637]], ['Privacy policy', [2, 28, 0.912374461], [6, 36, 1.25211782]],
  ['Shipping times', [0, 20, 0], [0, 28, 0]], ['Contact us', [0, 12, 0], [0, 20, 0]]];
const SHIPPED_ORDER = ['Order status', 'Refund policy', 'Gift cards', 'Privacy policy', 'Shipping times', 'Contact us'];
const RULE_ORDER = ['Refund policy', 'Order status', 'Privacy policy', 'Gift cards', 'Shipping times', 'Contact us'];
const LOG2 = Math.log(2);
// What a word that comes count times adds for each point of its weight, in a text whose length is share times the mean.
const one = (count, share, k = 1.2, b = 0.75) => count * (k + 1) / (count + k * (1 - b + b * share));
// Places in the picture, worked out here. A row is 20 high and the first stands at 108; the heads stand at 86. The title of a page begins at 28. As shipped its matches begin at 164 and its bar at 236; with the rule its matches begin at 490 and its bar at 562. A bar is 9
// high and ends 1 under the line of its row; the bar of the best score of all, 2.22330722, is 150 long. The score stands 6 after its bar, and the word first 6 after the four characters of the score, each 7 wide.
const Y = (row) => 108 + 20 * row;
const TOP = 2.22330722;
const WIDE = (score) => 150 * score / TOP;
const COUNT = (side) => `${String(side[0]).padStart(2)} of ${String(side[1]).padStart(3)}`;
const TITLE = 'as shipped Order status is first for "refund policy"; with the rule, Refund policy';
const SECOND = 'one score for a page: BM25 counts the words of the query in its text and holds the length of the text against it';
const WHY = 'as shipped Order status is first: 3 matches in 15 words; Refund policy has 4 matches in 61 words';
const RULE_WHY = 'with the title 5 times Refund policy is first: 12 matches in 69 words; Order status has 3 matches in 23 words';
const DIAL = 'up to a weight of 2 the first page is still Order status; from 3 on it is Refund policy';
const PRACTICE = 'practice: a weight for each field: title 5, body 1 and tags 3; as shipped only the title and the body are read';
const PRACTICE_READ = 'practice: Send an item back: no match, number 7 of 7 as shipped; 3 matches, number 4 with every field written';
const SHIPPED_LINE = 'as shipped: the title counts once, and the first page is Order status';
const RULE_LINE = 'with the rule: the title counts 5 times, and the first page is Refund policy';
const PRACTICE_LINE = 'practice: every field that has a weight is written into the text, as often as its weight says';
const textsAt = (picture, y) => picture.written.filter((entry) => entry.y === y).map((entry) => [entry.text, entry.x, entry.color]);
// The texts of the table, which are its heads and its rows, and every box above the key, which are the bars.
const table = (picture) => picture.written.filter((entry) => entry.y > 60 && entry.y < 270).map((entry) => [entry.text, entry.x, entry.y, entry.color]);
const boxes = (picture) => picture.rects.filter((rect) => rect.y < 430).map((rect) => [rect.x, rect.y, rect.w, rect.h, rect.color]);
// What the table must hold for a state of the scene, in the order in which it is drawn.
const wantedTable = (now) => [['page', 28, 86, DIM], ['as shipped: matches, and score', 164, 86, RED], ...((now.ruleRows ?? 0) > 0 ? [['the title 5 times: matches, and score', 490, 86, GREEN]] : []),
  ...PAGES.slice(0, now.rows ?? 0).flatMap(([title, shipped], row) => [[title, 28, Y(row), INK], [COUNT(shipped), 164, Y(row), shipped[0] > 0 ? INK : DIM],
    ...(now.shippedValues ? [[shipped[2].toFixed(2), 236 + WIDE(shipped[2]) + 6, Y(row), shipped[2] > 0 ? INK : DIM]] : []), ...(now.shippedFirst && row === 1 ? [['first', 236 + WIDE(shipped[2]) + 12 + 28, Y(row), RED]] : [])]),
  ...PAGES.slice(0, now.ruleRows ?? 0).flatMap(([title, shipped, rule], row) => [[COUNT(rule), 490, Y(row), rule[0] > 0 ? INK : DIM], ...(now.ruleValues ? [[rule[2].toFixed(2), 562 + WIDE(rule[2]) + 6, Y(row), rule[2] > 0 ? INK : DIM]] : []),
    ...(now.ruleFirst && row === 0 ? [['first', 562 + WIDE(rule[2]) + 12 + 28, Y(row), GREEN]] : [])])];
const wantedBoxes = (now) => [...((now.shippedBars ?? 0) > 0 ? PAGES.slice(0, now.rows ?? 0).flatMap(([title, shipped], row) => (shipped[2] > 0 ? [[236, Y(row) - 8, WIDE(shipped[2]) * now.shippedBars, 9, RED]] : [])) : []),
  ...((now.ruleBars ?? 0) > 0 ? PAGES.slice(0, now.ruleRows ?? 0).flatMap(([title, shipped, rule], row) => (rule[2] > 0 ? [[562, Y(row) - 8, WIDE(rule[2]) * now.ruleBars, 9, GREEN]] : [])) : [])];
const results = (picture) => picture.written.filter((entry) => entry.y > 376 && entry.y < 430);
// The two ends of a text at 0.6 em a character and a width of 1.1, as the audit of the figure text measures it.
const wideOf = (entry) => [...entry.text].length * 6.3 * 1.1 * (entry.y === 30 ? 13 / 10.5 : 1);
const rightOf = (entry) => entry.x + wideOf(entry);
// No two texts of one line meet.
const meeting = (picture) => {
  const found = [];
  for (const y of new Set(picture.written.map((entry) => entry.y))) {
    const spans = picture.written.filter((entry) => entry.y === y).map((entry) => [entry.x, rightOf(entry), entry.text]).sort((first, second) => first[0] - second[0]);
    for (let place = 1; place < spans.length; place += 1) if (spans[place][0] < spans[place - 1][1]) found.push([y, spans[place - 1][2], spans[place][2]]);
  }
  return found;
};
const other = (changed) => { const given = { ...data, ...changed }; const traced = buildTrace(given); const line = buildTimeline(traced); return { given, traced, line, words: line.beats.map((beat) => beat.caption).join(' '), of: (seconds) => sceneAt(line, traced, given, seconds) }; };
const named = (name, message) => (error) => error.name === name && (message === undefined || error.message === message);
// What a function gives, or the name of its error and what the error says.
const tried = (run) => { try { return run(); } catch (error) { return { error: error.name, key: error.message }; } };

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual([trace.query, trace.weight, trace.pages.map((row) => [row.title, [row.shipped.matches, row.shipped.words, row.shipped.score], [row.rule.matches, row.rule.words, row.rule.score]]), trace.shipped, trace.rule, trace.firsts, trace.practice.weights,
    trace.practice.shipped.place, trace.practice.shipped.matches, trace.practice.shipped.words, trace.practice.shipped.score, trace.practice.answer.place, trace.practice.answer.matches, trace.practice.answer.words, trace.practice.answer.score, trace.practice.answer.order[3]],
    ['refund policy', 5, PAGES, SHIPPED_ORDER, RULE_ORDER, ['Order status', 'Order status', 'Refund policy', 'Refund policy', 'Refund policy'], { title: 5, body: 1, tags: 3 }, 7, 0, 36, 0, 4, 3, 42, 0.87128381, 'Send an item back']);
  // The scores of the lesson once more, by hand: each word of the query stands on three of the six pages, so each has the weight log 2; as shipped the texts have 145 words together, and with the title five times 193.
  assert.deepEqual([nine(LOG2 * 2 * one(2, 61 / (145 / 6))), nine(LOG2 * (one(2, 15 / (145 / 6)) + one(1, 15 / (145 / 6)))), nine(LOG2 * one(1, 9 / (145 / 6))), nine(LOG2 * one(2, 28 / (145 / 6))), nine(LOG2 * 2 * one(6, 69 / (193 / 6))),
    nine(LOG2 * (one(2, 23 / (193 / 6)) + one(1, 23 / (193 / 6)))), nine(LOG2 * one(1, 17 / (193 / 6))), nine(LOG2 * one(6, 36 / (193 / 6))), PAGES.reduce((sum, page) => sum + page[1][1], 0), PAGES.reduce((sum, page) => sum + page[2][1], 0), topOf(trace)],
    [1.33422206, 1.88735474, 0.932576763, 0.912374461, 2.22330722, 1.82073965, 0.858798637, 1.25211782, 145, 193, TOP]);

  // The port of the functions, against what Python gives: the scores of 26 queries with texts made by hand; the text of 8 small pages for several weights, with both versions of the practice variation; the scores of 36 seeded pages for 40 queries with three weights; the
  // scores of the practice pages for nine sets of weights; and four pages on which the first page changes twice.
  for (const row of python.texts) assert.deepEqual(scores(...row.slice(0, -1)).map(nine), row[row.length - 1], JSON.stringify(row));
  for (const { page, weights, fields } of python.small) {
    for (const [weight, text] of weights) assert.deepEqual(tried(() => textOf(page, weight)), text, JSON.stringify([page, weight]));
    for (const [set, shipped, answer] of fields) assert.deepEqual([tried(() => shippedText(page, set)), tried(() => fieldsText(page, set))], [shipped, answer], JSON.stringify([page, set]));
  }
  for (const row of python.queries) {
    assert.deepEqual(matches(row.query, textOf(python.pages[0], 3)), row.matches, row.query);
    for (const weight of [1, 5, 10]) {
      const found = scored(row.query, python.pages, weight);
      assert.deepEqual([found.map(nine), ranked(python.pages, found).slice(0, 3)], [row[weight].scores, row[weight].first], `${row.query} with a weight of ${weight}`);
    }
  }
  for (const [set, values] of python.practice) assert.deepEqual(scores(data.practice.query, data.practice.pages.map((page) => fieldsText(page, set))).map(nine), values, JSON.stringify(set));
  const turns = python.turns;
  assert.deepEqual([[1, 2, 3, 4, 5, 6, 7, 8, 9].map((weight) => ranked(turns.pages, scored(turns.query, turns.pages, weight))[0]), [1, 2, 3].map((weight) => scored(turns.query, turns.pages, weight).map(nine)), python.texts.length, python.small.length, python.pages.length,
    python.queries.length, python.practice.length, turns.firsts], [turns.firsts, turns.scores, 26, 8, 36, 40, 9, ['refund 0', 'refund 3', 'policy 1', 'policy 1', 'policy 1', 'policy 1', 'policy 1', 'policy 1', 'policy 1']]);

  // The same functions, against what they must give, worked out by hand.
  assert.deepEqual([scores('refund', ['refund', 'parcel']).map(nine), scores('refund', ['refund now', 'parcel']).map(nine), scores('a', ['a a', 'b b']).map(nine), scores('a', ['a', 'a', 'a']).map(nine), scores('a b', ['a b', 'a', 'c']).map(nine),
    scores('a', ['a a a', 'b'], 2.0, 0.0).map(nine), scores('a', ['a a a', 'b'], 1.2, 1.0).map(nine), scores('Refund POLICY', ['refund Policy', 'REFUND']).map(nine), scores('a a', ['a', 'b']).map(nine), scores('', ['a']), scores('a', ['', '']), scores('a', []),
    scores('a', ['a', '']).map(nine), scores('fund', ['refund', 'fund']).map(nine), scores('a', ['a', ''], 1.2, 1.0).map(nine), scores('a', ['a a', '', 'b'], 0.0, 1.0).map(nine), scores('constructor', ['constructor __proto__', 'toString']).map(nine),
    scores('__proto__ toString', ['constructor __proto__', 'tostring']).map(nine)],
    [[nine(LOG2), 0], [nine(0.88 * LOG2), 0], [nine(1.375 * LOG2), 0], Array(3).fill(nine(Math.log(8 / 7))), [nine((Math.log(1.6) + Math.log(8 / 3)) * 2.2 / 2.65), nine(Math.log(1.6) * 2.2 / 1.975), 0], [nine(1.8 * LOG2), 0], [nine(1.375 * LOG2), 0],
      [nine(0.88 * Math.log(2.4)), nine(Math.log(1.2) * 2.2 / 1.9)], [nine(LOG2), 0], [0], [0, 0], [], [nine(LOG2 * 2.2 / 3.1), 0], [0, nine(LOG2)], [nine(LOG2 * 2.2 / 3.4), 0], [nine(Math.log(8 / 3)), 0, 0], [nine(0.88 * LOG2), 0],
      [nine(LOG2 * 2.2 / 2.5), nine(LOG2 * 2.2 / (1 + 1.2 * 0.75))]],
    'a word once in a text of mean length adds its whole weight; a word of the query in capitals is the word in small letters; a word that the query has twice is looked at once; and a text without the word adds nothing, also when it has no word at all');
  const page = { title: 'A b', body: 'c' };
  assert.deepEqual([textOf(page, 0), textOf(page, 1), textOf(page, 2), textOf(page, 5), textOf(page, -1), textOf(page, true), textOf(page, false), textOf({ title: '', body: 'c d' }, 2), textOf({ title: 'A', body: '' }, 2), textOf({ title: 'x  y', body: ' z ' }, 1),
    textOf({ title: 5, body: 'b' }, 0), textOf({ title: 'A', body: 'b', tags: 't' }, 1), tried(() => textOf({ body: 'b' }, 1)), tried(() => textOf({ title: 'a' }, 1)), tried(() => textOf({}, 2.5)).error, tried(() => textOf({ title: 'a' }, 2.5)).error,
    tried(() => textOf(page, 2.5)).error, tried(() => textOf(page, '2')).error, tried(() => textOf(page, null)).error, tried(() => textOf({ title: 5, body: 'b' }, 1)).error, tried(() => textOf({ title: 'a', body: 5 }, 0)).error,
    tried(() => textOf(JSON.parse('{"title": "a", "__proto__": "b"}'), 1)), tried(() => textOf(Object.create({ title: 'a', body: 'b' }), 1))],
    ['c', 'A b c', 'A b A b c', 'A b A b A b A b A b c', 'c', 'A b c', 'c', '  c d', 'A A ', 'x  y  z ', 'b', 'A b', { error: 'KeyError', key: 'title' }, { error: 'KeyError', key: 'body' }, 'KeyError', 'TypeError', 'TypeError', 'TypeError', 'TypeError', 'TypeError',
      'TypeError', { error: 'KeyError', key: 'body' }, { error: 'KeyError', key: 'title' }],
    'the title stands weight times before the body; a weight of 0 or less leaves the title out; a page without a title or a body has no text; and only a whole number will do for a weight, as in Python');
  const tagged = { title: 'A b', body: 'c', tags: 't u' };
  assert.deepEqual([fieldsText(tagged, { title: 5, body: 1, tags: 3 }), fieldsText(tagged, { title: 1, body: 1, tags: 1 }), fieldsText(tagged, { tags: 2 }), fieldsText(tagged, {}), fieldsText(tagged, { tags: 1, title: 2 }), fieldsText(tagged, { nothing: 3 }),
    fieldsText(page, { title: 1, body: 1, tags: 2 }), fieldsText({}, { title: 2 }), fieldsText(page, { constructor: 2, title: 1 }), fieldsText(page, { toString: 1, __proto__: 1, body: 1 }), fieldsText(tagged, { title: -1, body: 1 }), fieldsText(tagged, { title: true }),
    tried(() => fieldsText(tagged, { title: 1.5 })).error, tried(() => fieldsText({ title: 5 }, { title: 1 })).error, fieldsText({ title: 5 }, { title: 0 }), shippedText(tagged, { title: 2, body: 1, tags: 3 }), shippedText(tagged, { title: 0, body: 2 }),
    tried(() => shippedText(tagged, { title: 2 })), tried(() => shippedText(tagged, { body: 2 })), tried(() => shippedText({ body: 'c' }, {})), tried(() => shippedText({ title: 'a' }, { title: 1, body: 1 })), tried(() => shippedText(page, { title: 1.5, body: 1 })).error,
    tried(() => shippedText(page, { title: 1, body: 'x' })).error],
    ['A b A b A b A b A b c t u t u t u', 'A b c t u', 't u t u', '', 't u A b A b', '  ', 'A b c  ', ' ', '  A b', ' c', 'c', 'A b', 'TypeError', 'TypeError', '', 'A b A b c', 'c c', { error: 'KeyError', key: 'body' }, { error: 'KeyError', key: 'title' },
      { error: 'KeyError', key: 'title' }, { error: 'KeyError', key: 'body' }, 'TypeError', 'TypeError'],
    'the answer of the practice variation writes every field that has a weight, and nothing for a field that the page lacks, also when the field has the name of something that every object has; what ships knows the title and the body by name');
  assert.deepEqual([matches('refund policy', 'Refund policy refund'), matches('a', ''), matches('', 'a b'), matches('a a', 'a b'), matches('A', 'a A b'), matches('fund', 'refund fund'), matches('a b', 'b  a\ta\nc'), matches('x', 'a b'), matches('constructor', 'constructor x'),
    ranked(data.pages, [0, 2, 1, 2, -1, 0]), ranked(data.pages.slice(0, 2), [1, 1]), ranked(data.pages.slice(0, 3), [1, 2, 3]), ranked([], []), ranked(data.pages, [5]), ranked(data.pages.slice(0, 3), [0, -0, 0]), ranked(data.pages.slice(0, 2), [-Infinity, -1e300]),
    ranked(data.pages.slice(0, 3), [Infinity, 1, Infinity]), ranked(data.pages.slice(0, 2), [-Infinity, -Infinity]), tried(() => ranked(data.pages.slice(0, 1), [1, 2])), tried(() => ranked([{ body: 'b' }], [1])), ranked(data.pages, [1, 1, 1, 1, 1, 1]),
    scored('refund policy', data.pages, 0)[0] < scored('refund policy', data.pages, 0)[1], scored('zebra', data.pages, 5), scored('refund policy', [], 5)],
    [[3, 3], [0, 0], [0, 2], [1, 2], [2, 3], [1, 2], [3, 4], [0, 2], [1, 2], ['Order status', 'Privacy policy', 'Gift cards', 'Refund policy', 'Contact us', 'Shipping times'], ['Refund policy', 'Order status'], ['Gift cards', 'Order status', 'Refund policy'], [],
      ['Refund policy'], ['Refund policy', 'Order status', 'Gift cards'], ['Order status', 'Refund policy'], ['Refund policy', 'Gift cards', 'Order status'], ['Refund policy', 'Order status'], { error: 'IndexError', key: 'list index out of range' }, { error: 'KeyError', key: 'title' }, data.pages.map((one_) => one_.title), true, [0, 0, 0, 0, 0, 0], []],
    'a word of the query that stands in it twice is counted once; pages with one score keep the order in which they came; and without the title the page with the title in its name is behind the note');
  assert.deepEqual([wordsOf('  A   a '), wordsOf(''), wordsOf('a\x1fb\x85c\ufeffd  e\u00a0f\u2003g\tZ'), wordsOf('\u00c9COLE \u0391\u03a3'), [0.123456789012, 5 / 6, 2.2233072171161683].map(nine), several(1, 'page', 'pages'), several(0, 'page', 'pages'), several(6, 'page', 'pages'),
    joined([]), joined(['a']), joined(['a', 'b']), joined(['a', 'b', 'c']), matchesSaid({ matches: 0, words: 20 }), matchesSaid({ matches: 1, words: 1 }), matchesSaid({ matches: 4, words: 61 }), two(2.22330722), two(0), two(0.932576763), two(12.5),
    firstRows(trace).map((row) => row.title), weightsSaid({ title: 5, body: 1, tags: 3 }), weightsSaid({ title: 5 }), weightsSaid({ title: 5, body: 1 }), countSaid({ matches: 4, words: 61 }), countSaid({ matches: 12, words: 369 }), countSaid({ matches: 0, words: 9 }),
    [0, 3, 7].map(yOf), dialSaid(trace), dialSaid({ weight: 1, firsts: ['A'] }), dialSaid({ weight: 3, firsts: ['A', 'A', 'A'] }), dialSaid({ weight: 3, firsts: ['A', 'B', 'B'] }), dialSaid({ weight: 3, firsts: ['A', 'A', 'B'] }),
    dialSaid({ weight: 3, firsts: ['A', 'B', 'A'] }), dialSaid({ weight: 4, firsts: ['A', 'B', 'C', 'A'] }), dialSaid({ weight: 2, firsts: ['A', 'B'] }), X_NOTE, ROWS, ROOM],
    [['a', 'a'], [], ['a', 'b', 'c\ufeffd', 'e', 'f', 'g', 'z'], ['\u00e9cole', '\u03b1\u03c2'], [0.123456789, 0.833333333, 2.22330722], '1 page', '0 pages', '6 pages', '', 'a', 'a and b', 'a, b and c', 'no match in 20 words', '1 match in 1 word', '4 matches in 61 words',
      '2.22', '0.00', '0.93', '12.50', ['Order status', 'Refund policy'], 'title 5, body 1 and tags 3', 'title 5', 'title 5 and body 1', ' 4 of  61', '12 of 369', ' 0 of   9', [108, 168, 248], DIAL, 'a weight of 1 is what shipped',
      'up to a weight of 3 the first page is A', 'up to a weight of 1 the first page is still A; from 2 on it is B', 'up to a weight of 2 the first page is still A; from 3 on it is B', 'the first page changes 2 times between a weight of 1 and a weight of 3',
      'the first page changes 3 times between a weight of 1 and a weight of 4', 'up to a weight of 1 the first page is still A; from 2 on it is B', 28,
      { head: 86, first: 108, pitch: 20, page: 28, count: 164, bar: 236, rule: 490, ruleBar: 562, wide: 150, high: 9, letter: 7, lines: [276, 294, 312] }, { pages: 8, title: 17, query: 20, weight: 9, words: 999, fields: 3, field: 6 }],
    'the words of a text are in small letters and parted by the blanks of Python; a count of one is said in the singular; and what the weights do to the first page is said in one of four ways');

  // Inputs that the picture refuses, each with the name of its error.
  const many = (count, title = (number) => `Page ${number}`) => Array.from({ length: count }, (unused, number) => ({ title: title(number), body: 'refund here' }));
  const practiced = (changed) => ({ practice: { ...data.practice, ...changed } });
  const TITLES = 'every page has a title of its own, of 17 characters at most';
  const PRACTICE_ROOM = 'the practice variation has a page, and one to 3 fields with a name of 6 characters at most and a weight from 0 to 9';
  for (const [changed, name, message] of [[{ pages: [] }, 'ValueError', 'one to 8 pages'], [{ pages: many(9) }, 'ValueError', 'one to 8 pages'], [{ weight: 0 }, 'ValueError', 'a weight is a whole number from 1 to 9'],
    [{ weight: 10 }, 'ValueError', 'a weight is a whole number from 1 to 9'], [{ weight: 2.5 }, 'ValueError', 'a weight is a whole number from 1 to 9'], [{ weight: '5' }, 'ValueError', 'a weight is a whole number from 1 to 9'],
    [{ query: '' }, 'ValueError', 'a query has a word, and 20 characters at most'], [{ query: ' \t ' }, 'ValueError', 'a query has a word, and 20 characters at most'], [{ query: 'refund policy please!' }, 'ValueError', 'a query has a word, and 20 characters at most'],
    [{ pages: many(2, () => 'Same') }, 'ValueError', TITLES], [{ pages: many(1, () => '') }, 'ValueError', TITLES], [{ pages: many(1, () => 'x'.repeat(18)) }, 'ValueError', TITLES], [{ pages: [{ title: 5, body: 'refund' }] }, 'ValueError', TITLES],
    [{ pages: [{ body: 'refund' }] }, 'ValueError', TITLES], [practiced({ pages: many(2, () => 'Same') }), 'ValueError', TITLES], [practiced({ pages: many(1, () => 'x'.repeat(18)) }), 'ValueError', TITLES],
    [{ query: 'zebra' }, 'ValueError', 'a word of the query stands on a page'], [{ pages: [{ title: 'Refund', body: Array(999).fill('x').join(' ') }], weight: 1, query: 'refund' }, 'ValueError', 'a text has 999 words at most'],
    [{ pages: [{ title: 'Refund', body: Array(991).fill('x').join(' ') }], weight: 9, query: 'refund' }, 'ValueError', 'a text has 999 words at most'], [practiced({ pages: [] }), 'ValueError', PRACTICE_ROOM], [practiced({ weights: {} }), 'ValueError', PRACTICE_ROOM],
    [practiced({ weights: { title: 1, body: 1, tags: 1, kind: 1 } }), 'ValueError', PRACTICE_ROOM], [practiced({ weights: { title: 1, heading: 1 } }), 'ValueError', PRACTICE_ROOM], [practiced({ weights: { title: 1, '': 1 } }), 'ValueError', PRACTICE_ROOM],
    [practiced({ weights: { title: -1, body: 1 } }), 'ValueError', PRACTICE_ROOM], [practiced({ weights: { title: 10, body: 1 } }), 'ValueError', PRACTICE_ROOM], [practiced({ weights: { title: 1.5, body: 1 } }), 'ValueError', PRACTICE_ROOM],
    [practiced({ weights: { title: '1', body: 1 } }), 'ValueError', PRACTICE_ROOM], [{ pages: [{ title: 'Refund' }] }, 'KeyError', 'body'], [practiced({ pages: [{ title: 'Refund' }] }), 'KeyError', 'body'], [practiced({ weights: { body: 1 } }), 'KeyError', 'title'],
    [practiced({ weights: { title: 1, tags: 1 } }), 'KeyError', 'body']])
    assert.throws(() => buildTrace({ ...data, ...changed }), named(name, message), JSON.stringify(changed).slice(0, 200));
  assert.deepEqual([buildTrace({ ...data, pages: many(8) }).pages.length, buildTrace({ ...data, weight: 9 }).firsts.length, buildTrace({ ...data, query: 'refund policy please' }).shipped[0], buildTrace({ ...data, pages: many(1, () => '\u{1f600}'.repeat(17)) }).rule[0],
    buildTrace({ ...data, pages: [{ title: 'Refund', body: Array(998).fill('x').join(' ') }], weight: 1, query: 'refund' }).pages[0].rule.words, buildTrace({ ...data, pages: [{ title: 'Refund', body: Array(990).fill('x').join(' ') }], weight: 9, query: 'refund' }).pages[0].rule,
    buildTrace({ ...data, ...practiced({ weights: { title: 9, body: 0, sixsix: 1 } }) }).practice.answer.place, buildTrace({ ...data, query: `refund ${'\u{1f600}'.repeat(13)}` }).shipped[0],
    buildTrace({ ...data, ...practiced({ weights: { title: 1, body: 1, ['\u{1f600}'.repeat(6)]: 2 } }) }).practice.answer.place, buildTrace({ ...data, query: 'gift cards' }).practice, buildTrace({ ...data, query: 'gift cards' }).shipped[0]],
    [8, 9, 'Order status', '\u{1f600}'.repeat(17), 999, { matches: 9, words: 999, score: nine(Math.log(4 / 3) * 9 * 2.2 / (9 + 1.2)) }, 7, 'Order status', 7, trace.practice, 'Gift cards'],
    'what is at the edge of the room of the picture is drawn: eight pages, a weight of 9, a query of twenty characters, a title of seventeen, and a text of 999 words, with a character outside the first plane counted once; what ships of the practice variation needs a weight for '
    + 'the title and one for the body, as in Python; and the practice variation has a query of its own, so that another query for the lesson leaves it as it was');

  // Other inputs, on which the words fall another way.
  const light = other({ weight: 2 }), shippedOnly = other({ weight: 1 }), heavy = other({ weight: 9 }), single = other({ weight: 1, query: 'refund', pages: [{ title: 'Refund', body: '' }] }),
    pair = other({ weight: 3, query: 'Refund', pages: [{ title: 'Refund', body: 'x' }, { title: 'Notes', body: 'refund refund' }] }), turning = other({ weight: 3, query: python.turns.query, pages: python.turns.pages }),
    lone = other(practiced({ pages: [{ title: 'Only page', body: 'refund', tags: 'policy' }], weights: { title: 1, body: 1 } })), kept = other(practiced({ weights: { title: 5, body: 1 } })),
    odd = other({ weight: 2, query: 'constructor valueOf', pages: [{ title: 'toString', body: 'constructor valueOf constructor' }, { title: 'Constructor', body: 'hasOwnProperty __proto__ and many more words in this body than in the other one' }] }),
    tall = other({ weight: 9, query: 'a b c d e f', pages: [{ title: 'a b c d e f', body: 'x' }, ...Array.from({ length: 7 }, (unused, number) => ({ title: `P${number}`, body: 'x' }))] }),
    room = other({ weight: 9, query: 'aaaaaaaaa bbbbbbbbbb', pages: [{ title: 'Aaaaaaaaa xxxxxxx', body: 'q q q q q q q q q q' }, { title: 'Y'.repeat(17), body: 'aaaaaaaaa' },
      ...Array.from({ length: 6 }, (unused, number) => ({ title: `${'Z'.repeat(15)} ${number}`, body: 'z' }))],
      ...practiced({ pages: [{ title: 'M'.repeat(17), body: 'refund', sixsix: 'refund policy' }, { title: 'Other', body: 'refund refund policy' }], weights: { sixsix: 9, title: 9, body: 9 } }) });
  const end = (given_) => drawn(999, given_.of);
  const title = (given_) => end(given_).written[0].text;
  const told = (given_) => results(end(given_)).map((entry) => entry.text);
  const lines = (given_) => [276, 294, 312].map((y) => textsAt(end(given_), y)[0][0]);
  assert.deepEqual([light.traced.rule[0], light.traced.firsts, title(light), lines(light), told(light).slice(0, 2), light.words.includes('A match is a word of the query in that text: Order status has 3 matches in 15 words.'),
    light.words.includes('the length of a text is held against it: Order status scores 1.89.'), light.words.includes('So Order status comes first. In the one text'),
    light.words.includes('The rule writes the title into the text 2 times, so that a word of the title counts 2 times: Order status has 3 matches in 17 words.'), light.words.includes('The same formula scores the new texts: Order status 1.87. Order status is first, as before.'),
    light.words.includes('The weight is a dial: up to a weight of 2 the first page is Order status.'), table(end(light)).filter((entry) => entry[0] === 'first').map((entry) => [entry[2], entry[3]]), table(end(light))[2]],
    ['Order status', ['Order status', 'Order status'], 'as shipped Order status is first for "refund policy", and with the rule as well',
      ['as shipped Order status is first: 3 matches in 15 words', 'with the title 2 times Order status is first: 3 matches in 17 words', 'up to a weight of 2 the first page is Order status'],
      ['as shipped: the title counts once, and the first page is Order status', 'with the rule: the title counts 2 times, and the first page is Order status'], true, true, true, true, true, true, [[128, RED], [128, GREEN]],
      ['the title 2 times: matches, and score', 490, 86, GREEN]],
    'with a weight of 2 the note is still first: one page is named where the lesson names two, and both words for the first page stand in its row');
  assert.deepEqual([shippedOnly.traced.pages.every((row) => row.shipped.score === row.rule.score && row.shipped.words === row.rule.words), shippedOnly.traced.firsts, lines(shippedOnly).slice(1), told(shippedOnly)[1],
    shippedOnly.words.includes('The rule writes the title into the text once, which is what shipped: Order status has 3 matches in 15 words.'), shippedOnly.words.includes('The weight is a dial: a weight of 1 is what shipped.'), table(end(shippedOnly))[2][0],
    heavy.traced.pages[0].rule, heavy.traced.firsts.length, heavy.traced.firsts.slice(0, 3), lines(heavy)[1], lines(heavy)[2], heavy.words.includes('counts 9 times: Refund policy has 20 matches in 77 words, and Order status 3 matches in 31 words.'),
    heavy.words.includes('The same formula scores the new texts: Refund policy 2.54, and Order status 1.78.')],
    [true, ['Order status'], ['with the title 1 time Order status is first: 3 matches in 15 words', 'a weight of 1 is what shipped'], 'with the rule: the title counts 1 time, and the first page is Order status', true, true, 'the title 1 time: matches, and score',
      { matches: 20, words: 77, score: nine(LOG2 * 2 * one(10, 77 / (241 / 6))) }, 9, ['Order status', 'Order status', 'Refund policy'],
      'with the title 9 times Refund policy is first: 20 matches in 77 words; Order status has 3 matches in 31 words', DIAL, true, true],
    'a weight of 1 is what shipped, in the singular; and with a weight of 9 each word of the title stands ten times in a text of 77 words');
  assert.deepEqual([single.traced.pages, single.traced.firsts, title(single), lines(single), single.words.includes('1 page and the query "refund".'), single.words.includes('Refund has 1 match in 1 word.'), single.words.includes('Refund scores 0.29.'),
    table(end(single)).slice(3), boxes(end(single)), pair.traced.pages, pair.traced.shipped, pair.traced.rule, pair.traced.firsts, title(pair), lines(pair),
    pair.words.includes('2 pages and the query "Refund". As shipped a page is one text: its title, and then its body. A match is a word of the query in that text: Refund has 1 match in 2 words, and Notes 2 matches in 3 words.'),
    pair.words.includes('Notes scores 0.24, and Refund 0.20.'), pair.words.includes('The same formula scores the new texts: Refund 0.29, and Notes 0.24. Refund comes first'), boxes(end(pair)).map((box) => [box[0], box[1], Math.round(box[2] * 100) / 100, box[4]]),
    table(end(pair)).filter((entry) => entry[0] === 'first').map((entry) => [Math.round(entry[1] * 100) / 100, entry[2], entry[3]])],
    [[{ title: 'Refund', shipped: { matches: 1, words: 1, score: nine(Math.log(4 / 3)) }, rule: { matches: 1, words: 1, score: nine(Math.log(4 / 3)) } }], ['Refund'], 'as shipped Refund is first for "refund", and with the rule as well',
      ['as shipped Refund is first: 1 match in 1 word', 'with the title 1 time Refund is first: 1 match in 1 word', 'a weight of 1 is what shipped'], true, true, true,
      [['Refund', 28, 108, INK], [' 1 of   1', 164, 108, INK], ['0.29', 236 + 150 + 6, 108, INK], ['first', 236 + 150 + 12 + 28, 108, RED], [' 1 of   1', 490, 108, INK], ['0.29', 562 + 150 + 6, 108, INK], ['first', 562 + 150 + 12 + 28, 108, GREEN]],
      [[236, 100, 150, 9, RED], [562, 100, 150, 9, GREEN]],
      [{ title: 'Refund', shipped: { matches: 1, words: 2, score: nine(Math.log(1.2) * 2.2 / 2.02) }, rule: { matches: 3, words: 4, score: nine(Math.log(1.2) * 6.6 / 4.1) } },
        { title: 'Notes', shipped: { matches: 2, words: 3, score: nine(Math.log(1.2) * 4.4 / 3.38) }, rule: { matches: 2, words: 5, score: nine(Math.log(1.2) * 4.4 / 3.3) } }], ['Notes', 'Refund'], ['Refund', 'Notes'], ['Notes', 'Refund', 'Refund'],
      'as shipped Notes is first for "Refund"; with the rule, Refund', ['as shipped Notes is first: 2 matches in 3 words; Refund has 1 match in 2 words', 'with the title 3 times Refund is first: 3 matches in 4 words; Notes has 2 matches in 5 words',
        'up to a weight of 1 the first page is still Notes; from 2 on it is Refund'], true, true, true,
      [[236, 100, 101.49, RED], [236, 120, 121.3, RED], [562, 100, 150, GREEN], [562, 120, 124.24, GREEN]], [[397.3, 128, RED], [752, 108, GREEN]]],
    'one page, whose one word is the query: counts of one in the singular, and both bars as long as a bar can be; and two pages of which the second is first as shipped and the first with the rule, from a weight of 2 on');
  assert.deepEqual([turning.traced.firsts, turning.traced.shipped[0], turning.traced.rule[0], lines(turning)[2], turning.words.includes('The weight is a dial: the first page changes 2 times between a weight of 1 and a weight of 3.'), title(turning),
    turning.traced.pages[0].shipped.score === turning.traced.pages[3].shipped.score, lone.traced.practice.shipped, lone.traced.practice.answer.place, textsAt(end(lone), 342)[0][0], textsAt(end(lone), 364)[0][0],
    lone.words.includes('Practice variation: each field has a weight, title 1 and body 1. As shipped only the title and the body are read, and Only page is number 1 of 1; with every field that has a weight it is number 1.'), kept.traced.practice.answer.place,
    kept.traced.practice.answer.matches, textsAt(end(kept), 342)[0][0], textsAt(end(kept), 364)[0][0], kept.words.includes('each field has a weight, title 5 and body 1.')],
    [['refund 0', 'refund 3', 'policy 1'], 'refund 0', 'policy 1', 'the first page changes 2 times between a weight of 1 and a weight of 3', true, 'as shipped refund 0 is first for "refund policy"; with the rule, policy 1', true,
      { scores: [nine(Math.log(4 / 3))], order: ['Only page'], place: 1, matches: 1, words: 3, score: nine(Math.log(4 / 3)) }, 1, 'practice: a weight for each field: title 1 and body 1; as shipped only the title and the body are read',
      'practice: Only page: 1 match, number 1 of 1 as shipped; 1 match, number 1 with every field written', true, 7, 0,
      'practice: a weight for each field: title 5 and body 1; as shipped only the title and the body are read', 'practice: Send an item back: no match, number 7 of 7 as shipped; no match, number 7 with every field written', true],
    'on four small pages the first page changes twice as the weight grows; and a practice variation without tags leaves the page where it was');
  for (const given_ of [light, shippedOnly, heavy, single, pair, turning, kept, odd, tall, room]) {
    assert.ok(end(given_).written.every((entry) => rightOf(entry) <= W && entry.x >= 0), `every text of every other input is inside the picture: ${title(given_)}`);
    assert.deepEqual(meeting(end(given_)), [], 'no two texts of a line meet');
    for (const beat of given_.line.beats) assert.ok(/^[A-Z0-9]/.test(beat.caption) && beat.caption.endsWith('.'), beat.caption);
    assert.ok(boxes(end(given_)).every((box) => box[2] > 0 && box[2] <= 150 && box[0] + box[2] <= 712), 'no bar is longer than the bar of the best score');
  }
  assert.deepEqual([tall.traced.pages[0].rule, table(end(tall)).filter((entry) => entry[2] === 108 && entry[1] > 562).map((entry) => [entry[0], entry[1], entry[3]]), tall.traced.pages[0].shipped.score < 10],
    [{ matches: 54, words: 55, score: nine(6 * Math.log(6) * one(9, 55 / (125 / 8))) }, [['17.07', 562 + 150 + 6, INK], ['first', 562 + 150 + 12 + 35, GREEN]], true],
    'a page with all six words of a query in its title, written nine times, scores 17.07: the score has five characters, and the word first stands 6 after them');
  assert.deepEqual([odd.traced.shipped, odd.traced.rule, odd.traced.pages.map((row) => [row.shipped.matches, row.shipped.words, row.rule.matches, row.rule.words]), room.traced.pages.length, room.traced.shipped[0], room.traced.rule[0],
    room.traced.pages.slice(0, 2).map((row) => [row.shipped.matches, row.shipped.words, nine(row.shipped.score), row.rule.matches, row.rule.words, nine(row.rule.score)]), [room.traced.practice.shipped.place, room.traced.practice.shipped.matches, room.traced.practice.shipped.words],
    [room.traced.practice.answer.place, room.traced.practice.answer.matches, room.traced.practice.answer.words], room.traced.practice.answer.scores[0] === room.traced.practice.answer.scores[1], textsAt(end(room), 364)[0][0], textsAt(end(room), 294)[0][0],
    Math.round(Math.max(...end(room).written.map(rightOf))), title(room).length, title(room)],
    [['toString', 'Constructor'], ['toString', 'Constructor'], [[3, 4, 3, 5], [1, 15, 2, 16]], 8, 'Y'.repeat(17), 'Aaaaaaaaa xxxxxxx',
      [[1, 12, nine(Math.log(1 + 6.5 / 2.5) * one(1, 12 / 4)), 9, 28, nine(Math.log(1 + 6.5 / 2.5) * one(9, 28 / 19))], [1, 2, nine(Math.log(1 + 6.5 / 2.5) * one(1, 2 / 4)), 1, 10, nine(Math.log(1 + 6.5 / 2.5) * one(1, 10 / 19))]], [1, 27, 36], [2, 27, 36], true,
      'practice: Other: 27 matches, number 1 of 2 as shipped; 27 matches, number 2 with every field written',
      'with the title 9 times Aaaaaaaaa xxxxxxx is first: 9 matches in 28 words; YYYYYYYYYYYYYYYYY has 1 match in 10 words', 869, 98,
      'as shipped YYYYYYYYYYYYYYYYY is first for "aaaaaaaaa bbbbbbbbbb"; with the rule, Aaaaaaaaa xxxxxxx'],
    'words with the names of what every object has are words like any other (the eight texts of the room have 32 words as shipped and 152 with a weight of 9, a mean of 4 and of 19); at the edge of the room, with eight pages, titles of seventeen characters, a query of twenty and a weight of 9, the heading is the longest text and ends at 869; and a page of the practice '
    + 'variation can lose a place when the field of another page is read: with the same counts in texts of one length the two pages have one score, and the earlier one is first');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['pages', 'shipped', 'why', 'rule', 'counted', 'dial', 'practice']);
  assert.deepEqual([timeline.beats.map((beat) => beat.duration), Math.round(timeline.duration * 10)], [[4.2, 4.2, 4.4, 4.2, 4.4, 4.4, 4.2], 300], 'thirty seconds: four beats of 4.2 seconds and three of 4.4');
  assert.deepEqual([timeline.markers, timeline.duration], [timeline.beats.map((beat) => beat.start), timeline.beats.reduce((sum, beat) => sum + beat.duration, 0)], 'a marker at the start of every beat, the first at zero, and no time after the last beat');
  assert.equal(timeline.markers[0], 0);
});

test('captions state the measured results, in the numbers the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['6 pages and the query "refund policy". As shipped a page is one text: its title, and then its body. A match is a word of the query in that text: Refund policy has 4 matches in 61 words, and Order status 3 matches in 15 words.',
    'BM25 gives each text one score. A match counts for less each time the word comes again, and the length of a text is held against it: Order status scores 1.89, and Refund policy 1.33.',
    'So Order status comes first, before Refund policy. In the one text the words of a title count like any other words, and a title cannot make up for a long body.',
    'The rule writes the title into the text 5 times, so that a word of the title counts 5 times: Refund policy has 12 matches in 69 words, and Order status 3 matches in 23 words.',
    'The same formula scores the new texts: Refund policy 2.22, and Order status 1.82. Refund policy comes first, and one score still judges a page by its title and its body together.',
    'The weight is a dial: up to a weight of 2 the first page is still Order status; from 3 on it is Refund policy. However often a word comes, it adds less than a ceiling, so a title can lift a page and cannot count for everything.',
    'Practice variation: each field has a weight, title 5, body 1 and tags 3. As shipped only the title and the body are read, and Send an item back is number 7 of 7; with every field that has a weight it is number 4.']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  assert.deepEqual(timeline.beats.map((beat) => beat.caption.length > 60), Array(7).fill(true));
  for (const printed of ['6 pages and the query: refund policy\n\npage                  as shipped     with the rule\n', 'Refund policy      4 of 61  1.33    12 of 69  2.22\nOrder status       3 of 15  1.89     3 of 23  1.82\n',
    'as shipped the first three are: Order status, Refund policy, Gift cards\nwith the rule they are:         Refund policy, Order status, Privacy policy\nwith a weight of 2 the first page is still: Order status\nOK\n',
    trace.pages.map((row) => `${row.title.padEnd(16)}${String(row.shipped.matches).padStart(4)} of ${String(row.shipped.words).padStart(2)}${two(row.shipped.score).padStart(6)}${String(row.rule.matches).padStart(6)} of ${String(row.rule.words).padStart(2)}${
      two(row.rule.score).padStart(6)}\n`).join(''),
    `as shipped the first three are: ${trace.shipped.slice(0, 3).join(', ')}\n`, `with the rule they are:         ${trace.rule.slice(0, 3).join(', ')}\n`, `with a weight of 2 the first page is still: ${trace.firsts[1]}\n`])
    assert.ok(output.includes(printed), printed);
  assert.ok(practiceOutput.endsWith(`the first three are: ${trace.practice.answer.order.slice(0, 3).join(', ')}\nthe page Send an item back is now number ${trace.practice.answer.place} of ${trace.practice.answer.order.length}\nOK\n`));
  assert.ok(practiceOutput.includes(`Send an item back  ${String(trace.practice.answer.matches).padStart(4)} of ${trace.practice.answer.words}${two(trace.practice.answer.score).padStart(7)}\n`));
  assert.equal(practiceOutput.split('\n')[8], 'Send an item back     3 of 42   0.87');
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('six pages come with their matches as shipped, red bars grow to their scores, and the short note is marked as the first', () => {
  const early = drawn(0.1);
  assert.deepEqual([early.written.filter((entry) => entry.y < 60).map((entry) => [entry.text, entry.x, entry.y, entry.color]), table(early), boxes(early), early.written.filter((entry) => entry.y > 270 && entry.y < 430).length],
    [[[TITLE, 28, 30, INK], [SECOND, 28, 50, DIM]], [['page', 28, 86, DIM], ['as shipped: matches, and score', 164, 86, RED]], [], 0], 'at first the heading and two heads are there, and no row');
  const some = drawn(1.63);
  assert.deepEqual([scene(1.63).rows, table(some), [0.35, 0.45, 1.63, 2.35, 2.45].map((seconds) => scene(seconds).rows)], [4, wantedTable({ rows: 4 }), [0, 1, 4, 5, 6]], 'the rows come one after another');
  const pages = drawn(endOf('pages'));
  assert.deepEqual([table(pages), table(pages).filter((entry) => entry[1] === 164 && entry[2] > 86).map((entry) => [entry[0], entry[3] === INK]), boxes(pages)],
    [wantedTable({ rows: 6 }), [[' 4 of  61', true], [' 3 of  15', true], [' 1 of   9', true], [' 2 of  28', true], [' 0 of  20', false], [' 0 of  12', false]], []], 'a page with a match has its count in white, and one without in grey');
  const growing = drawn(at('shipped', 1.23));
  assert.deepEqual([boxes(growing), boxes(growing).map((box) => Math.round(box[2] * 100) / 100), table(growing), boxes(drawn(at('shipped', 0.35))), [0.35, 0.45, 1.23, 1.95, 2.05].map((seconds) => Math.round(scene(at('shipped', seconds)).shippedBars * 1000) / 1000),
    [2.15, 2.25].map((seconds) => scene(at('shipped', seconds)).shippedValues)],
    [wantedBoxes({ rows: 6, shippedBars: scene(at('shipped', 1.23)).shippedBars }), [46.7, 66.05, 32.64, 31.93], wantedTable({ rows: 6 }), [], [0, 0.031, 0.519, 0.969, 1], [false, true]],
    'the bars grow together over 1.6 seconds, and the scores are written when the bars are full');
  const shipped = drawn(endOf('shipped'));
  assert.deepEqual([table(shipped), boxes(shipped), boxes(shipped).map((box) => Math.round(box[2] * 100) / 100), table(shipped).filter((entry) => /^\d\.\d\d$/.test(entry[0])).map((entry) => [entry[0], Math.round(entry[1] * 100) / 100, entry[3] === INK])],
    [wantedTable({ rows: 6, shippedValues: true }), wantedBoxes({ rows: 6, shippedBars: 1 }), [90.02, 127.33, 62.92, 61.56], [['1.33', 332.02, true], ['1.89', 369.33, true], ['0.93', 304.92, true], ['0.91', 303.56, true], ['0.00', 242, false], ['0.00', 242, false]]],
    'the bar of the note about orders is the longest of the four, and a page without a match has no bar and a score of 0.00 in grey');
  const why = drawn(endOf('why'));
  assert.deepEqual([table(drawn(at('why', 0.35))), table(drawn(at('why', 0.45))).filter((entry) => entry[0] === 'first').map((entry) => [Math.round(entry[1] * 100) / 100, entry[2], entry[3]]), table(why), textsAt(drawn(at('why', 0.9)), 276), textsAt(why, 276),
    Math.round(drawn(at('why', 1.25)).written.find((entry) => entry.y === 276).alpha * 100), results(drawn(at('why', 2.5))).length, results(drawn(at('why', 2.85))).map((entry) => [entry.text, entry.x, entry.y, entry.color, Math.round(entry.alpha * 100)]),
    results(why).map((entry) => entry.alpha), textsAt(why, 294), textsAt(why, 312)],
    [wantedTable({ rows: 6, shippedValues: true }), [[403.33, 128, RED]], wantedTable({ rows: 6, shippedValues: true, shippedFirst: true }), [], [[WHY, 28, RED]], 50, 0, [[SHIPPED_LINE, 28, 386, RED, 50]], [1], [], []],
    'the word first stands after the score of the note, in red, and a line says why: three matches in 15 words against four in 61');
  assert.deepEqual([28 + 17 * 6.3 * 1.1 < 164, 164 + 9 * 6.3 * 1.1 < 236, 236 + 150 + 12 + 28 + 5 * 6.3 * 1.1 < 490, 490 + 9 * 6.3 * 1.1 < 562, 562 + 150 + 12 + 28 + 5 * 6.3 * 1.1 < W, 108 + 5 * 20, 108 + 7 * 20 + 3 < 276 - 8, 312 + 3 < 342 - 8,
    Math.round(WIDE(1.88735474) * 100) / 100, 236 + 6, 100 + 9],
    [true, true, true, true, true, 208, true, true, 127.33, 242, 109], 'a title of seventeen characters ends before the counts, a count before its bar, and the word first before the next column; the eighth row stands at 248, above the first line; and a bar ends 1 under the line of its row');
});

test('with the title five times the counts of the page with the title grow, green bars show the new scores, and that page is marked as the first', () => {
  const counting = drawn(at('rule', 1.63));
  assert.deepEqual([scene(at('rule', 1.63)).ruleRows, table(counting), [0.35, 0.45, 1.63, 2.35, 2.45].map((seconds) => scene(at('rule', seconds)).ruleRows), table(drawn(at('rule', 0.35))), boxes(counting)],
    [4, wantedTable({ rows: 6, shippedValues: true, shippedFirst: true, ruleRows: 4 }), [0, 1, 4, 5, 6], wantedTable({ rows: 6, shippedValues: true, shippedFirst: true }), wantedBoxes({ rows: 6, shippedBars: 1 })],
    'the second side begins with its head in green, and its counts come row after row');
  const rule = drawn(endOf('rule'));
  assert.deepEqual([table(rule), table(rule).filter((entry) => entry[1] === 490 && entry[2] > 86).map((entry) => [entry[0], entry[3] === INK])],
    [wantedTable({ rows: 6, shippedValues: true, shippedFirst: true, ruleRows: 6 }), [['12 of  69', true], [' 3 of  23', true], [' 1 of  17', true], [' 6 of  36', true], [' 0 of  28', false], [' 0 of  20', false]]],
    'the page with the title has 12 matches where it had 4, and every text is 8 words longer: two words of a title, four more times');
  const growing = drawn(at('counted', 1.23));
  assert.deepEqual([boxes(growing), boxes(growing).slice(4).map((box) => Math.round(box[2] * 100) / 100), [0.35, 0.45, 1.23, 1.95, 2.05].map((seconds) => Math.round(scene(at('counted', seconds)).ruleBars * 1000) / 1000),
    [2.15, 2.25].map((seconds) => scene(at('counted', seconds)).ruleValues), [2.55, 2.65].map((seconds) => scene(at('counted', seconds)).ruleFirst)],
    [wantedBoxes({ rows: 6, shippedBars: 1, ruleRows: 6, ruleBars: scene(at('counted', 1.23)).ruleBars }), [77.81, 63.72, 30.06, 43.82], [0, 0.031, 0.519, 0.969, 1], [false, true], [false, true]]);
  const counted = drawn(endOf('counted'));
  const full = { rows: 6, shippedValues: true, shippedFirst: true, ruleRows: 6, ruleValues: true, ruleFirst: true };
  assert.deepEqual([table(counted), boxes(counted), boxes(counted).slice(4).map((box) => Math.round(box[2] * 100) / 100), table(counted).filter((entry) => entry[1] > 562 && /^\d\.\d\d$/.test(entry[0])).map((entry) => [entry[0], Math.round(entry[1] * 100) / 100]),
    table(counted).filter((entry) => entry[0] === 'first').map((entry) => [Math.round(entry[1] * 100) / 100, entry[2], entry[3]]), textsAt(drawn(at('counted', 2.7)), 294), textsAt(counted, 294),
    Math.round(drawn(at('counted', 3.05)).written.find((entry) => entry.y === 294).alpha * 100), results(drawn(at('counted', 3.3))).length, Math.round(results(drawn(at('counted', 3.65)))[1].alpha * 100),
    results(counted).map((entry) => [entry.text, entry.x, entry.y, entry.color]), counted.written.filter((entry) => entry.color === AMBER).length, textsAt(counted, 312)],
    [wantedTable(full), wantedBoxes({ rows: 6, shippedBars: 1, ruleRows: 6, ruleBars: 1 }), [150, 122.84, 57.94, 84.48], [['2.22', 718], ['1.82', 690.84], ['0.86', 625.94], ['1.25', 652.48], ['0.00', 568], ['0.00', 568]], [[403.33, 128, RED], [752, 108, GREEN]], [], [[RULE_WHY, 28, GREEN]], 50, 1,
      50, [[SHIPPED_LINE, 28, 386, RED], [RULE_LINE, 28, 404, GREEN]], 0, []],
    'the bar of the page with the title is now the longest of all, 150 long, and the word first stands after its score in green');
  const dial = drawn(endOf('dial'));
  assert.deepEqual([textsAt(drawn(at('dial', 0.5)), 312), textsAt(dial, 312), Math.round(drawn(at('dial', 0.85)).written.find((entry) => entry.y === 312).alpha * 100), table(dial), boxes(dial).length],
    [[], [[DIAL, 28, DIM]], 50, wantedTable(full), 8], 'a line in grey says what lighter weights do: up to 2 the note stays first');
});

test('the practice variation has two lines in amber, with the weights of the three fields and the place of the page whose tags have the word, and a result', () => {
  const practice = drawn(endOf('practice'));
  const amber = practice.written.filter((entry) => entry.color === AMBER && entry.y < 380).map((entry) => [entry.text, entry.x, entry.y]);
  assert.deepEqual([amber, practice.rects.filter((rect) => rect.color === AMBER && rect.y < 440).length, results(practice).map((entry) => [entry.text, entry.color])[2], results(drawn(at('practice', 2.4))).length, drawn(at('practice', 0.35)).written.filter((entry) => entry.color === AMBER).length,
    drawn(at('practice', 0.65)).written.filter((entry) => entry.color === AMBER).map((entry) => Math.round(entry.alpha * 100)), Math.round(results(drawn(at('practice', 2.85)))[2].alpha * 100)],
    [[[PRACTICE, 28, 342], [PRACTICE_READ, 28, 364]], 0, [PRACTICE_LINE, AMBER], 2, 0, [50, 50], 50], 'as shipped the page whose tags have the word is the last of seven, and with every field written it is the fourth');
});

test('the steps come in order: the pages, the scores as shipped, why, the counts of the rule, its scores, the dial, and the practice variation', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where_ = `at ${t.toFixed(2)}`;
    assert.ok([now.rows, now.ruleRows].every((value) => Number.isInteger(value) && value >= 0 && value <= 6) && [now.shippedValues, now.shippedFirst, now.ruleValues, now.ruleFirst].every((value) => value === true || value === false), where_);
    assert.ok([now.shippedBars, now.shippedWhy, now.shippedLine, now.ruleBars, now.ruleWhy, now.ruleLine, now.dial, now.practice, now.practiceLine].every((value) => value >= 0 && value <= 1), where_);
    if (now.shippedBars > 0) assert.equal(now.rows, 6, where_);
    if (now.shippedValues) assert.equal(now.shippedBars, 1, where_);
    if (now.shippedFirst) assert.equal(now.shippedValues, true, where_);
    if (now.shippedWhy > 0) assert.equal(now.shippedFirst, true, where_);
    if (now.shippedLine > 0) assert.equal(now.shippedWhy, 1, where_);
    if (now.ruleRows > 0) assert.equal(now.shippedLine, 1, where_);
    if (now.ruleBars > 0) assert.equal(now.ruleRows, 6, where_);
    if (now.ruleValues) assert.equal(now.ruleBars, 1, where_);
    if (now.ruleFirst) assert.equal(now.ruleValues, true, where_);
    if (now.ruleWhy > 0) assert.equal(now.ruleFirst, true, where_);
    if (now.ruleLine > 0) assert.equal(now.ruleWhy, 1, where_);
    if (now.dial > 0) assert.equal(now.ruleLine, 1, where_);
    if (now.practice > 0) assert.equal(now.dial, 1, where_);
    if (now.practiceLine > 0) assert.equal(now.practice, 1, where_);
  }
  // Each part comes at its moment and not before: a little before it is not there, and a little after it is.
  for (const [kind, from_, field] of [['pages', 0.4, 'rows'], ['shipped', 0.4, 'shippedBars'], ['shipped', 2.2, 'shippedValues'], ['why', 0.4, 'shippedFirst'], ['why', 1.0, 'shippedWhy'], ['why', 2.6, 'shippedLine'], ['rule', 0.4, 'ruleRows'], ['counted', 0.4, 'ruleBars'],
    ['counted', 2.2, 'ruleValues'], ['counted', 2.6, 'ruleFirst'], ['counted', 2.8, 'ruleWhy'], ['counted', 3.4, 'ruleLine'], ['dial', 0.6, 'dial'], ['practice', 0.4, 'practice'], ['practice', 2.6, 'practiceLine']]) {
    assert.deepEqual([Number(scene(at(kind, from_ - 0.05))[field]) > 0, Number(scene(at(kind, from_ + 0.05))[field]) > 0], [false, true], field);
  }
  assert.deepEqual([[1.63, 2.35, 2.45].map((seconds) => scene(seconds).rows), [1.63, 2.35, 2.45].map((seconds) => scene(at('rule', seconds)).ruleRows), [1.23, 1.95, 2.05].map((seconds) => Math.round(scene(at('shipped', seconds)).shippedBars * 1000)),
    [1.23, 1.95, 2.05].map((seconds) => Math.round(scene(at('counted', seconds)).ruleBars * 1000))],
    [[4, 5, 6], [4, 5, 6], [519, 969, 1000], [519, 969, 1000]], 'the last of six rows comes 2 seconds after the first, and a bar is full 1.6 seconds after it began to grow');
  // At every moment the picture agrees with itself: the table, the bars, and each line of text.
  for (let t = 0; t <= timeline.duration; t += 0.1) {
    const picture = drawn(t);
    const now = scene(t);
    const where_ = `at ${t.toFixed(1)}`;
    assert.deepEqual([table(picture), boxes(picture)], [wantedTable(now), wantedBoxes(now)], where_);
    assert.deepEqual([textsAt(picture, 276).length, textsAt(picture, 294).length, textsAt(picture, 312).length, picture.written.filter((entry) => entry.color === AMBER && entry.y < 380).length, results(picture).map((entry) => entry.y)],
      [now.shippedWhy > 0 ? 1 : 0, now.ruleWhy > 0 ? 1 : 0, now.dial > 0 ? 1 : 0, now.practice > 0 ? 2 : 0, [...(now.shippedLine > 0 ? [386] : []), ...(now.ruleLine > 0 ? [404] : []), ...(now.practiceLine > 0 ? [422] : [])]], where_);
    assert.ok(picture.written.every((entry) => rightOf(entry) <= W && entry.x >= 0 && entry.align === 'left'), where_);
    assert.deepEqual(meeting(picture), [], where_);
    assert.ok(picture.written.filter((entry) => entry.y === 451 || entry.y < 270).every((entry) => entry.alpha === 1) && picture.rects.every((rect) => rect.alpha === 1), `what does not fade in is drawn in full, ${where_}`);
  }
});

test('the final scene holds the six pages with their counts, bars and scores on both sides, the three lines, the practice variation, and the three results, and drawScene runs against a bare 2D context at sampled moments', () => {
  const end = scene(timeline.duration);
  assert.deepEqual([end.finished, scene(timeline.duration - 0.01).finished, end.t, scene(-5).t, scene(999).t, end.beat, end.beatIndex, scene(0).beat, scene(0).beatIndex, end.caption === timeline.beats[6].caption, end.trace === trace],
    [true, false, timeline.duration, 0, timeline.duration, 'practice', 6, 'pages', 0, true, true]);
  assert.deepEqual([kinds.map((kind) => scene(beatOf(kind).start).beat), kinds.map((kind) => scene(beatOf(kind).start).caption === beatOf(kind).caption), W, H, STEP_MS], [kinds, Array(7).fill(true), 900, 486, 50], 'a beat is on from its first moment, with its own caption');
  const fields = (now) => [now.rows, now.shippedBars, now.shippedValues, now.shippedFirst, now.shippedWhy, now.shippedLine, now.ruleRows, now.ruleBars, now.ruleValues, now.ruleFirst, now.ruleWhy, now.ruleLine, now.dial, now.practice, now.practiceLine];
  assert.deepEqual(fields(end), [6, 1, true, true, 1, 1, 6, 1, true, true, 1, 1, 1, 1, 1]);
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
  // The animation also closes rings, each a path around a box, stroked.
  assert.deepEqual([...calls].sort(), ['beginPath', 'fillRect', 'fillText', 'rect', 'stroke']);
  const said = written.map((entry) => entry.text);
  for (const text of [TITLE, SECOND, 'page', 'as shipped: matches, and score', 'the title 5 times: matches, and score', ...PAGES.map((page) => page[0]), ...PAGES.map((page) => COUNT(page[1])), ...PAGES.map((page) => COUNT(page[2])), '1.33', '1.89', '2.22', '1.82', '0.00', 'first', WHY,
    RULE_WHY, DIAL, PRACTICE, PRACTICE_READ, SHIPPED_LINE, RULE_LINE, PRACTICE_LINE, 'as shipped: the title once', 'the rule: the title several times', 'practice']) assert.ok(said.includes(text), text);
  assert.deepEqual(written.filter((entry) => entry.y > 376 && entry.y < 430).map((entry) => [entry.color, entry.x, entry.y]), [[RED, X_NOTE, 386], [GREEN, X_NOTE, 404], [AMBER, X_NOTE, 422]]);
  const last = drawn(timeline.duration);
  // Every text of the last frame: the heading and the line under it, three heads, five texts for each of six pages, the word first twice, three lines, two of the practice variation, three results, and three labels of the key. Every box: a bar for each of four pages on
  // both sides, and the three of the key.
  assert.deepEqual([last.written.length, 2 + 3 + 30 + 2 + 3 + 2 + 3 + 3, last.rects.length, 8 + 3], [48, 48, 11, 11]);
  const full = { rows: 6, shippedBars: 1, shippedValues: true, shippedFirst: true, ruleRows: 6, ruleBars: 1, ruleValues: true, ruleFirst: true };
  assert.deepEqual([table(last), boxes(last), textsAt(last, 276), textsAt(last, 294), textsAt(last, 312), textsAt(last, 342), textsAt(last, 364)],
    [wantedTable(full), wantedBoxes(full), [[WHY, 28, RED]], [[RULE_WHY, 28, GREEN]], [[DIAL, 28, DIM]], [[PRACTICE, 28, AMBER]], [[PRACTICE_READ, 28, AMBER]]]);
  assert.deepEqual([last.rects.filter((rect) => rect.y > 440).map((rect) => [rect.x, rect.y, rect.w, rect.h, rect.color]), last.written.filter((entry) => entry.y === 451).map((entry) => [entry.text, entry.x, entry.color])],
    [[[30, 446, 18, 2, RED], [330, 446, 18, 2, GREEN], [778, 446, 18, 2, AMBER]], [['as shipped: the title once', 55, DIM], ['the rule: the title several times', 355, DIM], ['practice', 803, DIM]]], 'the key');
  assert.deepEqual([last.written.filter((entry) => entry.y < 60).map((entry) => [entry.x, entry.y, entry.color]), last.written.every((entry) => entry.alpha === 1), last.rects.every((rect) => rect.alpha === 1), 803 + 8 * 6.3 * 1.1 < W, 355 + 33 * 6.3 * 1.1 < 778, 55 + 26 * 6.3 * 1.1 < 330,
    last.written.every((entry) => entry.align === 'left')], [[[28, 30, INK], [28, 50, DIM]], true, true, true, true, true, true]);
  assert.deepEqual([last.clears, last.written.every((entry) => entry.font === `${entry.y === 30 ? 13 : 10.5}px ui-monospace, Menlo, Consolas, monospace` && entry.base === 'alphabetic'), drawn(11.2).clears],
    [[[0, 0, BG, 1, 0]], true, [[0, 0, BG, 1, 0]]], 'the canvas is cleared once, before anything is drawn; the heading is larger than every other text');
  const faint = recorder();
  faint.ctx.globalAlpha = 0.3;
  drawScene(faint.ctx, scene(5));
  assert.deepEqual([faint.clears, faint.written.length > 5 && faint.written.every((entry) => entry.alpha === 1)], [[[0, 0, BG, 1, 0]], true], 'a context that comes in faint is set right before the canvas is cleared');
  const picture = (seconds) => { const out = drawn(seconds); return JSON.stringify([out.written, out.rects]); };
  assert.equal(picture(timeline.duration), picture(timeline.duration + 60), 'the still picture is the frame the animation rests on');
});

// ------------------------------------------------------------------ motion
// Two pictures are the same where every text, bar and ring is the same, numbers to a millionth. A progress within a
// billionth of its start or of its end is that start or that end; the step at t; how far a part of a step has come at
// t, at an even pace over `duration` seconds from `from` seconds into its step; and a ring of a step at t: it closes
// from CLOSE_IN px out in 0.3 seconds, holds, and fades in 0.4 seconds from 0.35 seconds after it came.
const same = (one_, other_) => (Array.isArray(one_) ? Array.isArray(other_) && one_.length === other_.length && one_.every((each, index) => same(each, other_[index]))
  : (typeof one_ === 'number' && typeof other_ === 'number' ? Math.abs(one_ - other_) < 1e-6 : one_ === other_));
const pictureOf = (picture) => [picture.written.map((each) => [each.text, each.x, each.y, each.color, each.alpha, each.align, each.font]),
  picture.rects.map((each) => [each.x, each.y, each.w, each.h, each.color, each.alpha]), picture.strokes.map((each) => [each.x, each.y, each.w, each.h, each.color, each.alpha, each.width]), picture.clears];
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
const rings = (picture) => picture.strokes.map((each) => [each.x, each.y, each.w, each.h, each.color, each.alpha, each.width]);
const awayOf = (p) => DROP * (1 - ease(p));
const atIn = (c, kind, seconds) => c.line.beats.find((beat) => beat.kind === kind).start + seconds;
// Where the captions point in a run, worked out here: the page that comes first as shipped and the page that comes first
// with the rule, each found by its title in the two orders; 3 px around a text at 6.3 px a character, from 11 px over its
// foot to 3 px under it; a score 6 px past the end of its bar, which is 150 px for the best score of all, and the word
// first 6 px past the score, at 7 px a character. The matches of both pages in the first step, the page first with the
// rule before the other, as the caption names them; their scores as shipped, the page first as shipped before the other;
// the word first as shipped; the matches of both with the rule; and the word first with the rule.
const scheduleOf = (traced) => {
  const rowOf = (title) => traced.pages.findIndex((row) => row.title === title), first = rowOf(traced.shipped[0]), best = rowOf(traced.rule[0]);
  const top = Math.max(...traced.pages.flatMap((row) => [row.shipped.score, row.rule.score])), [f, b] = [traced.pages[first], traced.pages[best]];
  const around = (x, row, text) => [x - 3, Y(row) - 11, 6.3 * text.length + 6, 14], count = (side) => `${String(side.matches).padStart(2)} of ${String(side.words).padStart(3)}`;
  const value = (x, side) => x + (150 * side.score) / top + 6, word = (x, side) => value(x, side) + 6 + 7 * side.score.toFixed(2).length;
  return [['pages', 3.0, around(164, best, count(b.shipped)), RED], ...(first === best ? [] : [['pages', 3.4, around(164, first, count(f.shipped)), RED]]),
    ['shipped', 2.8, around(value(236, f.shipped), first, f.shipped.score.toFixed(2)), RED], ...(first === best ? [] : [['shipped', 3.2, around(value(236, b.shipped), best, b.shipped.score.toFixed(2)), RED]]),
    ['why', 0.9, around(word(236, f.shipped), first, 'first'), RED],
    ['rule', 3.0, around(490, best, count(b.rule)), GREEN], ...(first === best ? [] : [['rule', 3.4, around(490, first, count(f.rule)), GREEN]]),
    ['counted', 3.0, around(word(562, b.rule), best, 'first'), GREEN]];
};
// The runs the motion is checked on: the lesson, and four others. A weight of 1, where one page is first both ways and a
// single ring closes where the caption names one page. Four pages with a weight of 3, where the page first as shipped
// stands above the page first with the rule. Two pages, whose rows come at the pace of two. And eight pages, the room of
// the figure, where the page first as shipped stands in the last row.
const RUNS = [{ name: 'the lesson', traced: trace, line: timeline, of: scene }, { name: 'a weight of 1', ...other({ weight: 1 }) },
  { name: 'four pages, the first as shipped above', ...other({ weight: 3, query: python.turns.query, pages: python.turns.pages }) },
  { name: 'two pages', ...other({ weight: 3, query: 'Refund', pages: [{ title: 'Refund', body: 'x' }, { title: 'Notes', body: 'refund refund' }] }) },
  { name: 'eight pages, the first as shipped last', ...other({ weight: 9, query: 'a b c d e f', pages: [{ title: 'a b c d e f', body: 'x' }, ...Array.from({ length: 7 }, (unused, number) => ({ title: `P${number}`, body: 'a b c d e f '.repeat(number + 1) }))] }) }];
const runNamed = (name) => RUNS.find((each) => each.name === name);

// The picture in motion at t, worked out from the picture at rest at t and from the trace: each row fades and rises DROP px
// into its place as it comes, its title with its matches as shipped, and its matches with the rule in their own step, the
// heading of the rule with the first of them; each bar has the eased share of its length; each score and each word first
// fades and rises in as it comes; each line below the table rises into its place as it fades in; and the rings close where
// the captions point.
function inMotion(c, t) {
  const rest = drawn(t, c.of), now = resting(t, c.of), { traced, line } = c, count = traced.pages.length, fraction = (p) => Math.max(0, Math.min(1, p));
  const rows = comeAt(line, t, 'pages', 0.4, 2.4) * count, ruleRows = comeAt(line, t, 'rule', 0.4, 2.4) * count;
  const values = comeAt(line, t, 'shipped', 2.2, 0.4), firstOn = comeAt(line, t, 'why', 0.4, 0.4), ruleValues = comeAt(line, t, 'counted', 2.2, 0.4), ruleFirst = comeAt(line, t, 'counted', 2.6, 0.4);
  const top = Math.max(...traced.pages.flatMap((row) => [row.shipped.score, row.rule.score])), lift = (each, p) => ({ ...each, y: each.y + awayOf(p), alpha: p });
  const written = rest.written.map((each) => {
    if (each.y < 60 || each.y > 430) return each;
    if (each.y === 86) return each.x === 490 ? lift(each, fraction(ruleRows)) : each;
    if (each.y > 270) return { ...each, y: each.y + awayOf(each.alpha) };
    const place = Math.round((each.y - 108) / 20);
    if (each.x === 28 || each.x === 164) return lift(each, fraction(rows - place));
    if (each.x === 490) return lift(each, fraction(ruleRows - place));
    if (each.x < 490) return lift(each, each.text === 'first' ? firstOn : values);
    return lift(each, each.text === 'first' ? ruleFirst : ruleValues);
  });
  const rects = rest.rects.map((each) => {
    if (each.y > 430) return each;
    const row = traced.pages[Math.round((each.y + 8 - 108) / 20)], side = each.x === 236 ? row.shipped : row.rule;
    return { ...each, w: ((150 * side.score) / top) * ease(each.x === 236 ? now.shippedBars : now.ruleBars) };
  });
  // A text at no strength at all is not drawn.
  return [written.filter((each) => each.alpha > 0).map((each) => [each.text, each.x, each.y, each.color, each.alpha, each.align, each.font]), rects.map((each) => [each.x, each.y, each.w, each.h, each.color, each.alpha]),
    scheduleOf(traced).flatMap(([kind, start, box, color]) => ringAt(line, t, kind, start, box, color)), rest.clears];
}

test('in motion each row fades and rises into its place as it comes, its title with its matches, and what is drawn after the rows stands at full strength', () => {
  const rowsOf = (picture) => picture.written.filter((each) => (each.x === 28 || each.x === 164) && each.y > 100 && each.y < 270).map((each) => [each.text, each.y, each.alpha]);
  // 1.76 seconds in, 0.56 of the way from 0.4 to 2.8 seconds: 3.4 of the 6 rows have come. Three stand whole, and Privacy
  // policy with its matches is at 0.4 strength, 8 * (1 - 4 * 0.4^3) = 5.952 px low, where at rest it stands whole.
  const whole = [['Refund policy', 108, 1], [' 4 of  61', 108, 1], ['Order status', 128, 1], [' 3 of  15', 128, 1], ['Gift cards', 148, 1], [' 1 of   9', 148, 1]];
  assert.ok(same(rowsOf(moving(1.76)), [...whole, ['Privacy policy', 173.952, 0.4], [' 2 of  28', 173.952, 0.4]]), 'the fourth row rising in');
  assert.ok(same(rowsOf(drawn(1.76)), [...whole, ['Privacy policy', 168, 1], [' 2 of  28', 168, 1]]), 'at rest it stands whole as soon as it comes');
  assert.ok(same(moving(1.76).written.filter((each) => each.y < 90 || each.y > 430).map((each) => each.alpha), [1, 1, 1, 1, 1, 1, 1]), 'the heading, its line, the heads and the key at full strength');
});

test('in motion red rings close on the matches of the page first with the rule and of the page first as shipped, in the order the caption names them', () => {
  // From 3 seconds a red ring closes on ' 4 of  61', the matches of Refund policy, and from 3.4 seconds on ' 3 of  15', those
  // of Order status: 3 px around 9 characters at 6.3 px. 3.09 seconds in the first is 0.3 closed, 6 * (1 - 0.108) =
  // 5.352 px out; 3.49 seconds in it is closed and 0.35 gone, and the second is 0.3 closed.
  assert.ok(same([rings(moving(3.09)), rings(moving(3.49))], [[[155.648, 91.648, 73.404, 24.704, RED, 1, 1.5]], [[161, 97, 62.7, 14, RED, 0.65, 1.5], [155.648, 111.648, 73.404, 24.704, RED, 1, 1.5]]]), 'the rings on the matches');
  assert.deepEqual([rings(moving(2.99)), rings(moving(4.16)), drawn(3.49).strokes], [[], [], []], 'none before the first comes, once the second is gone, or at rest');
});

test('in motion the bars as shipped grow with an ease, the scores fade and rise in, and red rings close on the scores of the two pages', () => {
  const widths = (picture, x) => picture.rects.filter((each) => each.x === x && each.y < 430).slice(0, 2).map((each) => each.w);
  // 0.88 seconds into the step, 0.3 of the way from 0.4 to 2 seconds: each bar has an eased 4 * 0.3^3 = 0.108 of its
  // length, where at rest it has 0.3. Refund policy has 150 * 1.33422206 / 2.22330722 * 0.108 = 9.721732 px, not
  // 27.004812, and Order status 150 * 1.88735474 / 2.22330722 * 0.108 = 13.752102, not 38.200282.
  assert.ok(same([widths(moving(at('shipped', 0.88)), 236), widths(drawn(at('shipped', 0.88)), 236)], [[9.721732, 13.752102], [27.004812, 38.200282]]), 'the bars grow with an ease');
  // 2.32 seconds in, 0.3 of the way from 2.2 to 2.6 seconds, the scores at 0.3 strength 7.136 px low, 6 px past their bars.
  const scoresOf = (picture) => picture.written.filter((each) => each.x > 236 && each.x < 490 && each.y < 270).slice(0, 2).map((each) => [each.text, each.x, each.y, each.alpha]);
  assert.ok(same([scoresOf(moving(at('shipped', 2.32))), scoresOf(drawn(at('shipped', 2.32)))], [[['1.33', 332.016039, 115.136, 0.3], ['1.89', 369.334274, 135.136, 0.3]], [['1.33', 332.016039, 108, 1], ['1.89', 369.334274, 128, 1]]]), 'the scores rising in');
  // From 2.8 seconds a red ring closes on 1.89, the score of Order status, and from 3.2 seconds on 1.33, that of Refund
  // policy: 3 px around 4 characters.
  assert.ok(same([rings(moving(at('shipped', 2.89))), rings(moving(at('shipped', 3.29)))], [[[360.982274, 111.648, 41.904, 24.704, RED, 1, 1.5]], [[366.334274, 117, 31.2, 14, RED, 0.65, 1.5], [323.664039, 91.648, 41.904, 24.704, RED, 1, 1.5]]]),
    'the rings on the scores');
  assert.deepEqual([rings(moving(at('shipped', 2.79))), rings(moving(at('shipped', 3.96))), drawn(at('shipped', 3.29)).strokes], [[], [], []], 'none before the first comes, once the second is gone, or at rest');
});

test('in motion the word first as shipped fades and rises in, a red ring closes on it, and the two lines rise in', () => {
  // 0.52 seconds into the step, 0.3 of the way from 0.4 to 0.8 seconds: the word first for Order status at 0.3 strength
  // 7.136 px low, 40 px past the end of its bar: 6, 4 characters of its score at 7 px, and 6 more.
  const word = (picture) => picture.written.filter((each) => each.text === 'first').map((each) => [each.x, each.y, each.color, each.alpha]);
  assert.ok(same([word(moving(at('why', 0.52))), word(drawn(at('why', 0.52)))], [[[403.334274, 135.136, RED, 0.3]], [[403.334274, 128, RED, 1]]]), 'the word first rising in');
  assert.ok(same(rings(moving(at('why', 0.99))), [[394.982274, 111.648, 48.204, 24.704, RED, 1, 1.5]]), 'the ring on the word first');
  assert.deepEqual([rings(moving(at('why', 0.89))), rings(moving(at('why', 1.66))), drawn(at('why', 0.99)).strokes], [[], [], []], 'none before it comes, once it is gone, or at rest');
  // 1.1 seconds in the line of why at 0.2 strength 8 * (1 - 4 * 0.2^3) = 7.744 px low; 2.78 seconds in the result as
  // shipped at 0.36 strength 8 * (1 - 4 * 0.36^3) = 6.507008 px low.
  assert.ok(same([moving(at('why', 1.1)).written.filter((each) => each.text === WHY).map((each) => [each.y, each.alpha]), results(moving(at('why', 2.78))).map((each) => [each.color, each.y, each.alpha])],
    [[[283.744, 0.2]], [[RED, 392.507008, 0.36]]]), 'the two lines rising in');
});

test('in motion the matches with the rule come row by row under their heading, and green rings close on the matches of both pages', () => {
  // 0.52 seconds into the step, 0.05 of the way from 0.4 to 2.8 seconds: 0.3 of a row. The heading and the matches of Refund
  // policy at 0.3 strength 7.136 px low, where at rest they stand whole.
  const column = (picture) => picture.written.filter((each) => each.x === 490).map((each) => [each.text, each.y, each.alpha]);
  assert.ok(same([column(moving(at('rule', 0.52))), column(drawn(at('rule', 0.52)))], [[['the title 5 times: matches, and score', 93.136, 0.3], ['12 of  69', 115.136, 0.3]], [['the title 5 times: matches, and score', 86, 1], ['12 of  69', 108, 1]]]),
    'the heading and the first row rising in');
  assert.ok(same([rings(moving(at('rule', 3.09))), rings(moving(at('rule', 3.49)))], [[[481.648, 91.648, 73.404, 24.704, GREEN, 1, 1.5]], [[487, 97, 62.7, 14, GREEN, 0.65, 1.5], [481.648, 111.648, 73.404, 24.704, GREEN, 1, 1.5]]]), 'the rings on the matches with the rule');
  assert.deepEqual([rings(moving(at('rule', 2.99))), rings(moving(at('rule', 4.16))), drawn(at('rule', 3.49)).strokes], [[], [], []], 'none before the first comes, once the second is gone, or at rest');
});

test('in motion the bars with the rule grow with an ease, the scores and the word first fade and rise in, a green ring closes on the word, and the two lines rise in', () => {
  // 0.88 seconds into the step the bars at 0.108 of their lengths: Refund policy, the best score of all, 150 * 0.108 = 16.2
  // px, and Order status 150 * 1.82073965 / 2.22330722 * 0.108 = 13.266715, where at rest they have 45 and 36.851985.
  const widths = (picture) => picture.rects.filter((each) => each.x === 562 && each.y < 430).slice(0, 2).map((each) => each.w);
  assert.ok(same([widths(moving(at('counted', 0.88))), widths(drawn(at('counted', 0.88)))], [[16.2, 13.266715], [45, 36.851985]]), 'the bars grow with an ease');
  // 2.32 seconds in the scores at 0.3 strength 7.136 px low; 2.72 seconds in the word first for Refund policy at 0.3
  // strength, 40 px past the end of its bar of 150.
  const scoresOf = (picture) => picture.written.filter((each) => each.x > 562 && each.y < 270).slice(0, 3).map((each) => [each.text, each.x, each.y, each.alpha]);
  assert.ok(same([scoresOf(moving(at('counted', 2.32))).slice(0, 2), scoresOf(moving(at('counted', 2.72))).slice(0, 2)], [[['2.22', 718, 115.136, 0.3], ['1.82', 690.83995, 135.136, 0.3]], [['2.22', 718, 108, 1], ['first', 752, 115.136, 0.3]]]),
    'the scores and the word first rising in');
  assert.ok(same(rings(moving(at('counted', 3.09))), [[743.648, 91.648, 48.204, 24.704, GREEN, 1, 1.5]]), 'the ring on the word first with the rule');
  assert.deepEqual([rings(moving(at('counted', 2.99))), rings(moving(at('counted', 3.76))), drawn(at('counted', 3.09)).strokes], [[], [], []], 'none before it comes, once it is gone, or at rest');
  assert.ok(same([moving(at('counted', 2.9)).written.filter((each) => each.text === RULE_WHY).map((each) => [each.y, each.alpha]), results(moving(at('counted', 3.58))).map((each) => [each.color, each.y, each.alpha])],
    [[[301.744, 0.2]], [[RED, 386, 1], [GREEN, 410.507008, 0.36]]]), 'the two lines rising in');
});

test('in motion the dial and the practice variation rise in', () => {
  // The dial 0.75 seconds into its step at 0.3 strength 7.136 px low; the two lines of the practice variation 0.5 seconds
  // into its step at 0.2 strength 7.744 px low; and its result 2.78 seconds in at 0.36 strength 6.507008 px low.
  const lines = (picture, texts) => picture.written.filter((each) => texts.includes(each.text)).map((each) => [each.y, each.alpha]);
  assert.ok(same([lines(moving(at('dial', 0.75)), [DIAL]), lines(moving(at('practice', 0.5)), [PRACTICE, PRACTICE_READ]), results(moving(at('practice', 2.78))).map((each) => [each.color, each.y, each.alpha])],
    [[[319.136, 0.3]], [[349.744, 0.2], [371.744, 0.2]], [[RED, 386, 1], [GREEN, 404, 1], [AMBER, 428.507008, 0.36]]]), 'the dial, the practice variation and its result rising in');
});

test('in the other runs the rings close on the rows of the two pages wherever they stand, once where one page is first both ways, and the rows come at the pace of their number', () => {
  const at_ = (name, kind, seconds) => rings(moving(atIn(runNamed(name), kind, seconds), runNamed(name).of));
  // A weight of 1: Order status is first both ways, and one ring closes in each step that names the two pages, on its row.
  assert.ok(same([at_('a weight of 1', 'pages', 3.09), at_('a weight of 1', 'pages', 3.49), at_('a weight of 1', 'shipped', 2.89), at_('a weight of 1', 'shipped', 3.29), at_('a weight of 1', 'why', 0.99), at_('a weight of 1', 'rule', 3.49), at_('a weight of 1', 'counted', 3.09)],
    [[[155.648, 111.648, 73.404, 24.704, RED, 1, 1.5]], [[161, 117, 62.7, 14, RED, 0.65, 1.5]], [[383.648, 111.648, 41.904, 24.704, RED, 1, 1.5]], [[389, 117, 31.2, 14, RED, 0.65, 1.5]], [[417.648, 111.648, 48.204, 24.704, RED, 1, 1.5]],
      [[487, 117, 62.7, 14, GREEN, 0.65, 1.5]], [[743.648, 111.648, 48.204, 24.704, GREEN, 1, 1.5]]]), 'a weight of 1');
  // Four pages: policy 1, first with the rule, stands in the second row and refund 0, first as shipped, in the first, so
  // the rings of the first step go down and then up; the score of refund 0 stands 150 * 0.27412595 / 0.3249296 + 6 px on.
  assert.ok(same([at_('four pages, the first as shipped above', 'pages', 3.09), at_('four pages, the first as shipped above', 'pages', 3.49), at_('four pages, the first as shipped above', 'shipped', 2.89), at_('four pages, the first as shipped above', 'counted', 3.09)],
    [[[155.648, 111.648, 73.404, 24.704, RED, 1, 1.5]], [[161, 117, 62.7, 14, RED, 0.65, 1.5], [155.648, 91.648, 73.404, 24.704, RED, 1, 1.5]], [[360.195081, 91.648, 41.904, 24.704, RED, 1, 1.5]], [[743.648, 111.648, 48.204, 24.704, GREEN, 1, 1.5]]]),
    'four pages');
  // Eight pages: P6, first as shipped, stands in the last row, 248.
  assert.ok(same([at_('eight pages, the first as shipped last', 'shipped', 2.89), at_('eight pages, the first as shipped last', 'pages', 3.49), at_('two pages', 'shipped', 2.89)],
    [[[372.135364, 231.648, 41.904, 24.704, RED, 1, 1.5]], [[161, 97, 62.7, 14, RED, 0.65, 1.5], [155.648, 231.648, 73.404, 24.704, RED, 1, 1.5]], [[354.949775, 111.648, 41.904, 24.704, RED, 1, 1.5]]]), 'eight pages, and two');
  // Rows at the pace of their number: with four pages, 1.24 seconds in, 0.35 of the way, 1.4 rows, and policy 1 at 0.4
  // strength 5.952 px low; with two pages, 0.88 seconds in, 0.4 of a row, and Refund at 0.4 strength.
  const titles = (name, seconds) => moving(atIn(runNamed(name), 'pages', seconds), runNamed(name).of).written.filter((each) => each.x === 28 && each.y > 100 && each.y < 270).map((each) => [each.text, each.y, each.alpha]);
  assert.ok(same([titles('four pages, the first as shipped above', 1.24), titles('two pages', 0.88)], [[['refund 0', 108, 1], ['policy 1', 133.952, 0.4]], [['Refund', 113.952, 0.4]]]), 'the rows at the pace of their number');
});

test('the whole picture in motion is the picture at rest moved as the steps say, with every ring where the captions point, in every run', () => {
  // What each run is, worked out by hand: its pages, the rows of the page first as shipped and of the page first with the
  // rule, and its rings.
  assert.deepEqual(RUNS.map((c) => [c.name, c.traced.pages.length, c.traced.pages.findIndex((row) => row.title === c.traced.shipped[0]), c.traced.pages.findIndex((row) => row.title === c.traced.rule[0]), scheduleOf(c.traced).length]),
    [['the lesson', 6, 1, 0, 8], ['a weight of 1', 6, 1, 1, 5], ['four pages, the first as shipped above', 4, 0, 1, 8], ['two pages', 2, 1, 0, 8], ['eight pages, the first as shipped last', 8, 7, 0, 8]], 'what each run is');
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
  assert.equal(count, 1501 + 4 * 601, 'every moment counted');
  assert.ok(held > 550 && moved > 1900, `${held} moments with a ring, ${moved} in motion`);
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
    for (let t = 0; t <= c.line.duration; t += 0.05) { assert.equal(drawn(t, c.of).strokes.length, 0, `${c.name} at rest at ${t.toFixed(2)}`); for (const name of moving(t, c.of).calls) calls.add(name); }
  }
  assert.deepEqual([...calls].sort(), ['beginPath', 'fillRect', 'fillText', 'rect', 'stroke'], 'the calls the picture makes');
});

test('the picture at rest stands whole as each part comes, as a reader with motion off sees it', () => {
  // Mid-fade at rest: every row that has come whole; each bar at its share of the length at an even pace; each score and
  // each word first whole in its place as soon as it comes; the heading of the rule whole with its first row; and each line
  // in its place at its strength.
  const rows = drawn(1.76), values = drawn(at('shipped', 2.32)), word = drawn(at('why', 0.52)), heading = drawn(at('rule', 0.52)), line = drawn(at('why', 1.1));
  assert.ok(same([rows.written.filter((each) => each.x === 28 && each.y > 100 && each.y < 270).map((each) => [each.y, each.alpha]), values.written.filter((each) => each.x > 236 && each.x < 490 && each.y < 270).map((each) => [each.y, each.alpha])],
    [[[108, 1], [128, 1], [148, 1], [168, 1]], [108, 128, 148, 168, 188, 208].map((y) => [y, 1])]), 'the rows and the scores');
  assert.ok(same([word.written.filter((each) => each.text === 'first').map((each) => [each.y, each.alpha]), heading.written.filter((each) => each.x === 490).map((each) => [each.y, each.alpha]), line.written.filter((each) => each.text === WHY).map((each) => [each.y, each.alpha])],
    [[[128, 1]], [[86, 1], [108, 1]], [[276, 0.2]]]), 'the word first, the heading of the rule with its first row, and a line');
});
