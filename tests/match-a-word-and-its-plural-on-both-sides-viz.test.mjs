// The lesson animation must replay the real functions: its trace is compared
// with the fixture the Python suite derives from solution.py and the practice
// files, its port of the functions is held against what Python gives for
// other inputs, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, plain, stem, stemmed, counted, best, told, joined, wordsSaid, findings, example, changed, columnX, rowY, X_NOTE, PAGES, GRID, ROOM, W, H, STEP_MS,
  DROP, CLOSE_IN, linesOf, pairOf, widthOf, CHAR } from '../scenarios/match-a-word-and-its-plural-on-both-sides/visuals/pluralMatchModel.js';
import { near as within, frame } from './helpers/lesson-motion.mjs';

const from = (relative) => new URL(`../scenarios/match-a-word-and-its-plural-on-both-sides/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(from('search.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(from('expected-trace.json'), 'utf8'));
const python = JSON.parse(fs.readFileSync(from('matching.json'), 'utf8'));
const output = fs.readFileSync(from('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(from('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
// The scene without its motion: every part that is there stands in its place, as the still picture draws it.
const still = (seconds) => ({ ...scene(seconds), motion: undefined });
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const endOf = (kind) => beatOf(kind).start + beatOf(kind).duration - 0.01;
const at = (kind, seconds) => beatOf(kind).start + seconds;
const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
// A context that writes down what is drawn: texts and filled boxes, and apart from them the boxes that clear the canvas.
function recorder() {
  const calls = new Set();
  const written = [], rects = [], clears = [];
  const state = { globalAlpha: 1 };
  const ctx = new Proxy({}, {
    get: (target_, name) => (name === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(name));
      if (name === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle, alpha: state.globalAlpha, align: state.textAlign, font: state.font, base: state.textBaseline });
      if (name === 'fillRect' && args[2] === W && args[3] === H) clears.push([args[0], args[1], state.fillStyle, state.globalAlpha, written.length + rects.length]);
      if (name === 'fillRect' && !(args[2] === W && args[3] === H)) rects.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.fillStyle, alpha: state.globalAlpha });
      return undefined;
    }),
    set: (target_, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written, rects, clears };
}
// The picture at rest at a moment, as the still picture draws it: every part that is there in its place, and no ring. The tests at the end of this file hold the motion.
const drawn = (seconds, of = scene) => { const out = recorder(); drawScene(out.ctx, { ...of(seconds), motion: undefined }); return out; };
// A place in the picture, kept to four decimals.
const four = (value) => (typeof value === 'number' ? Math.round(value * 1e4) / 1e4 : value);
// The lesson, written out here: the four pages with their words as written and with the rule, and the four queries with the page that each is for, what the search finds for it both ways, how many of its words each page has both ways, and its words with the rule.
const NAMES = ['refunds', 'policy', 'invoice', 'address'];
const TEXTS = ['how refunds are paid back to your card', 'our policy for a late delivery', 'download an invoice for an order', 'change the address on your account'];
const CUT = ['how refund are paid back to your card', 'our policy for a late delivery', 'download an invoice for an order', 'change the address on your account'];
const ASKED = [{ text: 'refund for my cards', for: 0, old: 'policy (1 word)', counts: [0, 1, 1, 0], found: 1, cut: 'refund for my card', fresh: 'refunds (2 words)', again: [2, 1, 1, 0], now: 0 },
  { text: 'deliveries and policies', for: 1, old: 'nothing', counts: [0, 0, 0, 0], found: null, cut: 'delivery and policy', fresh: 'policy (2 words)', again: [0, 2, 0, 0], now: 1 },
  { text: 'invoices for orders', for: 2, old: 'policy (1 word)', counts: [0, 1, 1, 0], found: 1, cut: 'invoice for order', fresh: 'invoice (3 words)', again: [0, 1, 3, 0], now: 2 },
  { text: 'addresses on accounts', for: 3, old: 'address (1 word)', counts: [0, 0, 0, 1], found: 3, cut: 'addresse on account', fresh: 'address (2 words)', again: [0, 0, 0, 2], now: 3 }];
// Places in the picture, worked out here. The pages stand from 88 down, 15 apart, with their names at 28, their words as written at 110 and their words with the rule at 480, under a line of headings at 72. The queries stand from 184 down, 34 apart, under a line of headings at 164;
// what a query finds stands at 250, and the count of each page under the name of the page, from 440 on, 105 apart. What belongs to the rule stands 14 under what belongs to the search as shipped. A box of 6 stands 12 left of the count of the page that is found, 7 above the line
// of the count, and a line 44 wide stands 19 under the query, from 14 left of the page that the query is for.
const COL = (place) => 440 + 105 * place;
const ROW = (place) => 184 + 34 * place;
const TITLE = 'the right page for 1 of 4 queries as written, and for 4 of 4 without the plural endings';
const SECOND = 'a query finds the page that has the most of its words; one rule reads the query and the pages';
const PRACTICE = 'practice: as shipped boxes gives boxe; with the answer it gives box';
const PRACTICE_QUERY = 'practice: "addresses on accounts" finds address (2 words) as shipped, and address (3 words) with the answer';
const OLD_LINE = 'as written: the right page for 1 of 4 queries, by 1 word at most';
const NEW_LINE = 'with the rule on both sides: the right page for 4 of 4 queries';
const PRACTICE_LINE = 'practice: the ending es is cut after ss and after x';
const textsAt = (picture, y) => picture.written.filter((entry) => entry.y === y).map((entry) => [entry.text, entry.x, entry.color]);
// The texts of the pages and of the queries, and every box above the key, each with how strongly it is drawn.
const table = (picture) => picture.written.filter((entry) => entry.y > 60 && entry.y < 330).map((entry) => [entry.text, entry.x, entry.y, entry.color, four(entry.alpha)]);
const boxes = (picture) => picture.rects.filter((rect) => rect.y < 430).map((rect) => [rect.x, rect.y, rect.w, rect.h, rect.color, four(rect.alpha)]);
// What the texts must be for a state of the scene, in the order in which they are drawn.
const wantedTable = (now) => [['page', 28, 72, DIM, 1], ['its words as written', 110, 72, DIM, 1], ...((now.cutPages ?? 0) > 0 ? [['its words with the rule', 480, 72, DIM, 1]] : []),
  ...NAMES.slice(0, now.pages ?? 0).flatMap((name, place) => [[name, 28, 88 + 15 * place, INK, 1], [TEXTS[place], 110, 88 + 15 * place, DIM, 1], ...(place < (now.cutPages ?? 0) ? [[CUT[place], 480, 88 + 15 * place, GREEN, 1]] : [])]),
  ...((now.asked ?? 0) > 0 ? [['query', 28, 164, DIM, 1], ['finds', 250, 164, DIM, 1], ...NAMES.map((name, place) => [name, COL(place), 164, INK, 1])] : []),
  ...ASKED.slice(0, now.asked ?? 0).flatMap((query, row) => [[query.text, 28, ROW(row), INK, 1], [query.old, 250, ROW(row), RED, 1], ...query.counts.map((count, place) => [String(count), COL(place), ROW(row), RED, 1]),
    ...(row < (now.cutQueries ?? 0) ? [[query.cut, 28, ROW(row) + 14, GREEN, 1]] : []), ...(row < (now.again ?? 0) ? [[query.fresh, 250, ROW(row) + 14, GREEN, 1], ...query.again.map((count, place) => [String(count), COL(place), ROW(row) + 14, GREEN, 1])] : [])])];
// What the boxes must be: for each query that is there a red box before the count of the page that it finds, if it finds one, and a green one once it is searched again; and a line under the page that each query is for.
const wantedBoxes = (now) => [...ASKED.slice(0, now.asked ?? 0).flatMap((query, row) => [...(query.found === null ? [] : [[COL(query.found) - 12, ROW(row) - 7, 6, 6, RED, 1]]), ...(row < (now.again ?? 0) ? [[COL(query.now) - 12, ROW(row) + 7, 6, 6, GREEN, 1]] : [])]),
  ...((now.wanted ?? 0) > 0 ? ASKED.map((query, row) => [COL(query.for) - 14, ROW(row) + 19, 44, 1, DIM, four(now.wanted)]) : [])];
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
const other = (changed_) => { const given = { ...data, ...changed_ }; const traced = buildTrace(given); const line = buildTimeline(traced); return { given, traced, line, words: line.beats.map((beat) => beat.caption).join(' '), of: (seconds) => sceneAt(line, traced, given, seconds) }; };
const named = (name, message) => (error) => error.name === name && (message === undefined || error.message === message);
// The second calculation of a count: the words of one list that the other list has, each once.
const shared = (one, another) => one.filter((word, place) => another.includes(word) && one.indexOf(word) === place).length;

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual([data, trace.pages.map((page) => [page.name, page.text, page.plain.join(' '), page.rule.join(' ')]), trace.queries.map((query) => [query.text, query.wanted, query.shipped.told, query.shipped.counts.map((pair) => pair[1]), query.rule.words.join(' '), query.rule.told,
    query.rule.counts.map((pair) => pair[1])]), trace.found, trace.most, trace.practice],
    [{ pages: NAMES.map((name, place) => [name, TEXTS[place]]), queries: ASKED.map((query) => [query.text, NAMES[query.for]]), practice: { query: 'addresses on accounts', words: ['boxes', 'addresses', 'invoices', 'cases', 'policies'] } },
      NAMES.map((name, place) => [name, TEXTS[place], TEXTS[place], CUT[place]]), ASKED.map((query) => [query.text, NAMES[query.for], query.old, query.counts, query.cut, query.fresh, query.again]), { shipped: 1, rule: 4 }, 1,
      { query: 'addresses on accounts', words: ['boxes', 'addresses', 'invoices', 'cases', 'policies'], shipped: { stems: ['boxe', 'addresse', 'invoice', 'case', 'policy'], best: ['address', 2] }, answer: { stems: ['box', 'address', 'invoice', 'case', 'policy'], best: ['address', 3] } }]);
  // The lesson once more, by hand: how many words each query shares with each page, as written and without the plural endings, by a count of this file.
  assert.deepEqual([ASKED.map((query) => TEXTS.map((text) => shared(query.text.split(' '), text.split(' ')))), ASKED.map((query) => CUT.map((text) => shared(query.cut.split(' '), text.split(' ')))), ASKED.map((query) => query.counts.indexOf(Math.max(...query.counts))),
    ASKED.map((query) => query.again.indexOf(Math.max(...query.again)))],
    [ASKED.map((query) => query.counts), ASKED.map((query) => query.again), [1, 0, 1, 3], [0, 1, 2, 3]], 'as written the first query shares the word for with the pages about a policy and about an invoice, and the first of the two is given; so does the third, whose own page is the second of the two; and the second shares nothing with any page');

  // The port of the functions, against what Python gives: stem, with both versions of the practice variation, for 212 words; plain and stemmed for 8 texts; best both ways, and what it is called, for 8 searches made by hand; and 40 seeded searches.
  for (const [word, solved, shipped, answer] of python.stems) assert.deepEqual([stem(word), stem(word, false), stem(word, true)], [solved, shipped, answer], word);
  for (const [text, words, cut] of python.texts) assert.deepEqual([plain(text), stemmed(text)], [words, cut], JSON.stringify(text));
  for (const [query, pages, old, fresh, oldTold, freshTold] of python.searches) {
    assert.deepEqual([best(query, pages, plain), best(query, pages, (text) => stemmed(text)), told(best(query, pages, plain)), told(best(query, pages, (text) => stemmed(text)))], [old, fresh, oldTold, freshTold], query);
  }
  for (const [query, pages, old, fresh, answer, counts] of python.seeded) {
    assert.deepEqual([best(query, pages, plain), best(query, pages, (text) => stemmed(text)), best(query, pages, (text) => stemmed(text, true)), counted(query, pages, (text) => stemmed(text))], [old, fresh, answer, counts], query);
    assert.deepEqual(counted(query, pages, (text) => stemmed(text)).map((pair) => pair[1]), pages.map(([name, text]) => shared(stemmed(query), stemmed(text))), 'the second calculation agrees');
  }
  assert.deepEqual([python.stems.length, python.stems.filter((row) => row[2] !== row[3]).length, python.texts.length, python.searches.length, python.seeded.length, python.seeded.filter((row) => JSON.stringify(row[2]) !== JSON.stringify(row[3])).length], [212, 14, 8, 8, 40, 12]);

  // The same functions, against what they must give, worked out by hand.
  assert.deepEqual([['refunds', 'policies', 'ties', 'flies', 'address', 'status', 'bus', 'gas', 'news', 'boxes', 'addresses', 'cases', 'axes', 'Refunds', 'POLICIES', '', 's', 'ies'].map((word) => stem(word)), ['boxes', 'addresses', 'cases', 'axes', 'glasses', 'taxes', 'wishes', 'sses', 'xes', 'policies', 'refunds'].map((word) => stem(word, true)),
    plain('  Two  Words '), plain(''), stemmed('Late Deliveries'), stemmed('glasses and boxes', true), counted('a b b', [['x', 'b a a'], ['y', 'c']], plain), best('tie', [['first', 'a tie'], ['second', 'tie b']], plain), best('tie b', [['first', 'a tie'], ['second', 'tie b']], plain),
    best('x', [], plain), best('', [['a', 'x']], plain), told(['invoice', 1]), told(['refunds', 2]), told([null, 0]), told(['a', 0])],
    [['refund', 'policy', 'tie', 'fly', 'address', 'status', 'bus', 'gas', 'new', 'boxe', 'addresse', 'case', 'axe', 'Refund', 'POLICIES', '', 's', 'ies'], ['box', 'address', 'case', 'axe', 'glass', 'tax', 'wishe', 'sse', 'xes', 'policy', 'refund'], ['two', 'words'], [], ['late', 'delivery'],
      ['glass', 'and', 'box'], [['x', 2], ['y', 0]], ['first', 1], ['second', 2], [null, 0], [null, 0], 'invoice (1 word)', 'refunds (2 words)', 'nothing', 'a (0 words)'],
    'refunds gives refund and policies gives policy; a word of four letters in ies loses its s alone; address, status and bus are left as they are; with the answer boxes gives box and addresses gives address, and cases still gives case; of pages with as many words the first is given');
  assert.deepEqual([joined([]), joined(['a']), joined(['a', 'b']), joined(['a', 'b', 'c']), [0, 1, 2, 10].map(wordsSaid), findings(trace, 'shipped'), findings(trace, 'rule'), example(trace).text, example({ queries: [{ shipped: { words: ['a'] }, rule: { words: ['a'] }, text: 'one' }, { shipped: { words: ['bs'] },
    rule: { words: ['b'] }, text: 'two' }] }).text, example({ queries: [{ shipped: { words: ['a'] }, rule: { words: ['a'] }, text: 'only' }] }).text, changed(trace), changed({ practice: { words: ['cases', 'taxes'], shipped: { stems: ['case', 'taxe'] }, answer: { stems: ['case', 'tax'] } } }),
    [0, 1, 3].map(columnX), [0, 1, 3].map(rowY), X_NOTE, PAGES, GRID, ROOM],
    ['', 'a', 'a and b', 'a, b and c', ['0 words', '1 word', '2 words', '10 words'], '"refund for my cards" finds policy (1 word), "deliveries and policies" finds nothing, "invoices for orders" finds policy (1 word) and "addresses on accounts" finds address (1 word)',
      '"refund for my cards" finds refunds (2 words), "deliveries and policies" finds policy (2 words), "invoices for orders" finds invoice (3 words) and "addresses on accounts" finds address (2 words)', 'refund for my cards', 'two', 'only', ['boxes', 'boxe', 'box'],
      ['taxes', 'taxe', 'tax'], [440, 545, 755], [184, 218, 286], 28, { head: 72, top: 88, pitch: 15, text: 110, rule: 480 }, { head: 164, top: 184, pitch: 34, found: 250, left: 440, wide: 105, rule: 14, box: 6, boxLeft: 12, boxUp: 7, under: 19, underLeft: 14, underWide: 44 },
      { pages: [2, 4], name: 8, text: 40, queries: [1, 4], query: 25, words: [1, 6], word: 12 }]);

  // Inputs that the picture refuses, each with the name of its error.
  const pages = (changes) => ({ pages: data.pages.map((page, place) => (place in changes ? changes[place] : page)) });
  const practiced = (query, words) => ({ practice: { query, words } });
  const PAGES_ = '2 to 4 pages, each with a name of 8 small letters at most, once, and a text of 40 small letters and single blanks at most';
  const QUERIES_ = '1 to 4 queries of 25 small letters and single blanks at most, each for one of the pages';
  const PRACTICE_ = 'for the practice variation a query of 25 at most and 1 to 6 words of 12 small letters at most, of which the answer cuts one another way';
  for (const [changed_, name, message] of [[{ pages: data.pages.slice(0, 1) }, 'ValueError', PAGES_], [{ pages: [...data.pages, ['extra', 'one more page']] }, 'ValueError', PAGES_], [{ pages: [] }, 'ValueError', PAGES_], [pages({ 1: ['invoicing', 'a text'] }), 'ValueError', PAGES_],
    [pages({ 1: ['Policy', 'a text'] }), 'ValueError', PAGES_], [pages({ 1: ['in voice', 'a text'] }), 'ValueError', PAGES_], [pages({ 1: ['', 'a text'] }), 'ValueError', PAGES_], [pages({ 1: ['refunds', 'a text'] }), 'ValueError', PAGES_], [pages({ 1: ['policy', 'x'.repeat(41)] }), 'ValueError', PAGES_],
    [pages({ 1: ['policy', 'An invoice'] }), 'ValueError', PAGES_], [pages({ 1: ['policy', 'two  blanks'] }), 'ValueError', PAGES_], [pages({ 1: ['policy', ' a blank first'] }), 'ValueError', PAGES_], [pages({ 1: ['policy', 'a blank last '] }), 'ValueError', PAGES_],
    [pages({ 1: ['policy', 'invoice 42'] }), 'ValueError', PAGES_], [pages({ 1: ['policy', ''] }), 'ValueError', PAGES_], [pages({ 1: ['policy', 7] }), 'ValueError', PAGES_], [pages({ 1: ['policy', 'a caf\u00e9'] }), 'ValueError', PAGES_], [pages({ 1: [7, 'a text'] }), 'ValueError', PAGES_],
    [pages({ 1: ['policy', null] }), 'ValueError', PAGES_], [pages({ 1: ['policy', ['a']] }), 'ValueError', PAGES_], [pages({ 1: [null, 'a text'] }), 'ValueError', PAGES_], [{ queries: [[null, 'refunds']] }, 'ValueError', QUERIES_],
    [{ queries: [] }, 'ValueError', QUERIES_], [{ queries: [...data.queries, ['one more', 'policy']] }, 'ValueError', QUERIES_], [{ queries: [['x'.repeat(26), 'policy']] }, 'ValueError', QUERIES_], [{ queries: [['Refunds', 'refunds']] }, 'ValueError', QUERIES_],
    [{ queries: [['refunds', 'returns']] }, 'ValueError', QUERIES_], [{ queries: [['', 'refunds']] }, 'ValueError', QUERIES_], [{ queries: [['two  blanks', 'refunds']] }, 'ValueError', QUERIES_], [practiced('x'.repeat(26), ['boxes']), 'ValueError', PRACTICE_],
    [practiced('Addresses', ['boxes']), 'ValueError', PRACTICE_], [practiced('addresses', []), 'ValueError', PRACTICE_], [practiced('addresses', ['boxes', 'a', 'b', 'c', 'd', 'e', 'f']), 'ValueError', PRACTICE_], [practiced('addresses', ['m'.repeat(9) + 'sses']), 'ValueError', PRACTICE_],
    [practiced('addresses', ['two boxes']), 'ValueError', PRACTICE_], [practiced('addresses', ['invoices', 'cases', 'policies']), 'ValueError', PRACTICE_], [practiced('addresses', ['axes']), 'ValueError', PRACTICE_], [practiced('addresses', ['Boxes']), 'ValueError', PRACTICE_],
    [{ pages: [], queries: [] }, 'ValueError', PAGES_], [{ queries: [], ...practiced('addresses', []) }, 'ValueError', QUERIES_]]) {
    assert.throws(() => buildTrace({ ...data, ...changed_ }), named(name, message), JSON.stringify(changed_).slice(0, 160));
  }

  // Other inputs, on which the words fall another way, and what stands at the edge of the room.
  const two = other({ pages: [['bus', 'the bus stops here'], ['glass', 'a glass of water']], queries: [['buses and glasses', 'glass']], ...practiced('buses and glasses', ['glasses', 'buses']) });
  const ties = other({ pages: [['first', 'a tie'], ['second', 'ties b'], ['third', 'c d']], queries: [['tie', 'second'], ['c ties', 'third'], ['b a', 'first']], ...practiced('boxes', ['taxes']) });
  // What stands at the edge of the room: names of eight letters, a text of 40 letters, queries of 25 that find a page by ten words, and a word of twelve letters.
  const long = 'q r t v w x y z qs rs tss';
  const wide = other({ pages: [['abcdefgw', 'q r t v w x y z qs rs ts'], ['abcdefgx', `x${'e'.repeat(38)}s`], ['abcdefgy', 'a b'], ['abcdefgz', 'c d']], queries: ['abcdefgz', 'abcdefgy', 'abcdefgx', 'abcdefgw'].map((name) => [long, name]),
    ...practiced(long, ['a', 'b', 'c', 'd', 'e', `${'m'.repeat(8)}sses`]) });
  const end = (given_) => drawn(999, given_.of);
  const lines = (given_) => [30, 342, 364, 386, 404, 422].map((y) => textsAt(end(given_), y)[0][0]);
  assert.deepEqual([two.traced.queries.map((query) => [query.shipped.told, query.shipped.counts, query.rule.words, query.rule.told, query.rule.counts]), two.traced.found, two.traced.most, two.traced.practice, lines(two), two.line.beats.map((beat) => beat.caption),
    table(end(two)).map((entry) => entry[0]), boxes(end(two)), [0.5, 1.6, 1.7].map((seconds) => two.of(seconds).pages), [0.5, 1.6, 1.7].map((seconds) => two.of(two.line.beats[1].start + seconds).asked), [0.5, 1.2, 1.3].map((seconds) => two.of(two.line.beats[3].start + seconds).cutPages),
    [2.3, 2.4].map((seconds) => two.of(two.line.beats[3].start + seconds).cutQueries), [two.of(999).pages, two.of(999).asked, two.of(999).cutPages, two.of(999).cutQueries, two.of(999).again]],
    [[['nothing', [['bus', 0], ['glass', 0]], ['buse', 'and', 'glasse'], 'nothing', [['bus', 0], ['glass', 0]]]], { shipped: 0, rule: 0 }, 0, { query: 'buses and glasses', words: ['glasses', 'buses'], shipped: { stems: ['glasse', 'buse'], best: [null, 0] }, answer: { stems: ['glass', 'buse'], best: ['glass', 1] } },
      ['the right page for 0 of 1 queries as written, and for 0 of 1 without the plural endings', 'practice: as shipped glasses gives glasse; with the answer it gives glass', 'practice: "buses and glasses" finds nothing as shipped, and glass (1 word) with the answer',
        'as written: the right page for 0 of 1 queries, by 0 words at most', 'with the rule on both sides: the right page for 0 of 1 queries', PRACTICE_LINE],
      ['2 help pages, each with a short text. The search cuts a text into words, in small letters: the page bus has 4 words.', 'As shipped a query finds the page that has the most of its words, as they are written. "buses and glasses" finds nothing.',
        'So the right page is found for 0 of 1 queries, by 0 words at most. A word and its plural are two words to this search.', 'The rule cuts a plural ending from every word, of the pages and of the queries alike: "buses and glasses" is read as buse and glasse.',
        'With the rule on both sides: "buses and glasses" finds nothing.', 'As written, the right page is found for 0 of 1 queries; with the rule, for 0 of 1. The rule has to read both sides: cut on one side alone, a word and its plural are still two words.',
        'Practice variation: as shipped glasses gives glasse, and with the answer glass. The answer cuts es after ss and after x, and "buses and glasses" finds glass (1 word) where it found nothing.'],
      ['page', 'its words as written', 'its words with the rule', 'bus', 'the bus stops here', 'the bus stop here', 'glass', 'a glass of water', 'a glass of water', 'query', 'finds', 'bus', 'glass', 'buses and glasses', 'nothing', '0', '0', 'buse and glasse', 'nothing', '0', '0'],
      [[COL(1) - 14, 203, 44, 1, DIM, 1]], [1, 1, 2], [1, 1, 1], [1, 1, 2], [0, 1], [2, 1, 2, 1, 1]],
    'with plurals in es the rule finds nothing, as the search as shipped does: buses gives buse and glasses gives glasse. No box is drawn where nothing is found, and the line stands under the page that the query is for');
  assert.deepEqual([ties.traced.queries.map((query) => [query.shipped.best, query.rule.best, query.rule.counts.map((pair) => pair[1])]), ties.traced.found, ties.traced.most, lines(ties)[0], lines(ties)[3], boxes(end(ties)).filter((box) => box[2] === 6).map((box) => [box[0], box[1], box[4]]),
    boxes(end(ties)).filter((box) => box[2] === 44).map((box) => [box[0], box[1]]), ties.line.beats[3].caption, example(ties.traced).text, changed(ties.traced)],
    [[[['first', 1], ['first', 1], [1, 1, 0]], [['second', 1], ['first', 1], [1, 1, 1]], [['first', 1], ['first', 1], [1, 1, 0]]], { shipped: 1, rule: 1 }, 1, 'the right page for 1 of 3 queries as written, and for 1 of 3 without the plural endings', 'as written: the right page for 1 of 3 queries, by 1 word at most',
      [[428, 177, RED], [428, 191, GREEN], [533, 211, RED], [428, 225, GREEN], [428, 245, RED], [428, 259, GREEN]],
      [[531, 203], [636, 237], [426, 271]], 'The rule cuts a plural ending from every word, of the pages and of the queries alike: "c ties" is read as c tie.', 'c ties', ['taxes', 'taxe', 'tax']],
    'of pages that have as many words of a query the first is found: the query for ties finds the second page as written, and with the rule the first, which then has the word too; neither is the third page that the query is for');
  // A page with a word that the answer of the practice variation cuts another way: the worked example reads the pages by its own rule.
  const es = other({ pages: [['box', 'two boxes here'], ['bus', 'a bus']], queries: [['boxes', 'box']] });
  assert.deepEqual([es.traced.pages.map((page) => page.rule), es.traced.queries[0].rule.words, es.traced.queries[0].rule.best, es.traced.found, es.traced.practice.shipped.best, es.traced.practice.answer.best],
    [[['two', 'boxe', 'here'], ['a', 'bus']], ['boxe'], ['box', 1], { shipped: 1, rule: 1 }, [null, 0], [null, 0]], 'the rule of the worked example makes boxe of boxes on both sides, so the query still finds its page');
  const lastWide = end(wide);
  assert.deepEqual([wide.traced.found, wide.traced.queries[0].shipped.told, wide.traced.queries[0].rule.told, Math.max(...lastWide.written.map(rightOf)) <= W, Math.round(Math.max(...lastWide.written.filter((entry) => entry.y !== 451).map(rightOf))), textsAt(lastWide, 364)[0][0].length,
    textsAt(lastWide, 342)[0][0].length, Math.round(28 + 115 * 6.3 * 1.1), long.length, 11 + 25 + 8 + 19 + 17 + 19 + 16, 21 + 12 + 7 + 11 + 27 + 10, Math.round(480 + 40 * 6.3 * 1.1) < W, Math.round(110 + 40 * 6.3 * 1.1) < 480, Math.round(28 + 25 * 6.3 * 1.1) < 250,
    Math.round(250 + 19 * 6.3 * 1.1) < 440 - 12, Math.round(755 + 8 * 6.3 * 1.1) < W, table(lastWide).filter((entry) => entry[2] === 103).map((entry) => entry[0].length), wide.traced.practice.answer.stems[5], wide.traced.practice.shipped.stems[5],
    boxes(lastWide).filter((box) => box[2] === 6).map((box) => box[0]), wide.line.beats[2].caption, textsAt(lastWide, 386)[0][0]],
    [{ shipped: 1, rule: 1 }, 'abcdefgw (10 words)', 'abcdefgw (10 words)', true, 825, 115, 88, 825, 25, 115, 88, true, true, true, true, true, [8, 40, 39], 'mmmmmmmmss', 'mmmmmmmmsse', Array(8).fill(428),
      'So the right page is found for 1 of 4 queries, by 10 words at most. A word and its plural are two words to this search.', 'as written: the right page for 1 of 4 queries, by 10 words at most'],
    'names of eight letters, a text of 40, queries of 25 that find a page by ten words, and a word of twelve: every text stays inside the picture, the longest being the second line of the practice variation with 115 characters, which ends at 825');
  for (const given_ of [two, ties, wide]) {
    for (let t = 0; t <= 30; t += 0.5) {
      const picture = drawn(t, given_.of);
      assert.ok(picture.written.every((entry) => rightOf(entry) <= W && entry.x >= 0) && picture.rects.every((rect) => rect.x >= 0 && rect.x + rect.w <= W && rect.y >= 60 && rect.y + rect.h <= H), `inside the picture at ${t}`);
      assert.deepEqual(meeting(picture), [], `no two texts meet at ${t}`);
    }
  }
});

test('the timeline is a reading pace: seven beats of three to five seconds, thirty seconds in all', () => {
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['pages', 'plain', 'miss', 'stems', 'rule', 'both', 'practice']);
  assert.deepEqual([timeline.beats.map((beat) => beat.duration), Math.round(timeline.duration * 10)], [[4.2, 4.2, 4.4, 4.4, 4.4, 4.2, 4.2], 300], 'thirty seconds: four beats of 4.2 seconds and three of 4.4');
  assert.deepEqual([timeline.markers, timeline.duration], [timeline.beats.map((beat) => beat.start), timeline.beats.reduce((total, beat) => total + beat.duration, 0)], 'a marker at the start of every beat, the first at zero, and no time after the last beat');
  assert.equal(timeline.markers[0], 0);
});

test('captions state the measured results, in the numbers the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['4 help pages, each with a short text. The search cuts a text into words, in small letters: the page refunds has 8 words.',
    'As shipped a query finds the page that has the most of its words, as they are written. "refund for my cards" finds policy (1 word), "deliveries and policies" finds nothing, "invoices for orders" finds policy (1 word) and "addresses on accounts" finds address (1 word).',
    'So the right page is found for 1 of 4 queries, by 1 word at most. A word and its plural are two words to this search.', 'The rule cuts a plural ending from every word, of the pages and of the queries alike: "refund for my cards" is read as refund for my card.',
    'With the rule on both sides: "refund for my cards" finds refunds (2 words), "deliveries and policies" finds policy (2 words), "invoices for orders" finds invoice (3 words) and "addresses on accounts" finds address (2 words).',
    'As written, the right page is found for 1 of 4 queries; with the rule, for 4 of 4. The rule has to read both sides: cut on one side alone, a word and its plural are still two words.',
    'Practice variation: as shipped boxes gives boxe, and with the answer box. The answer cuts es after ss and after x, and "addresses on accounts" finds address (3 words) where it found address (2 words).']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  assert.deepEqual(timeline.beats.map((beat) => beat.caption.length > 60), Array(7).fill(true));
  assert.equal(output, `${'query'.padEnd(25)}${'as shipped'.padEnd(18)}with the rule\n${trace.queries.map((query) => `${query.text.padEnd(25)}${query.shipped.told.padEnd(18)}${query.rule.told}\n`).join('')}\nas shipped: the right page for ${trace.found.shipped} of ${trace.queries.length} queries, by ${
    trace.most} word at most\nwith the rule: the right page for ${trace.found.rule} of ${trace.queries.length} queries\nthe rule reads '${trace.queries[1].text}' as: ${trace.queries[1].rule.words.join(' ')}\nOK\n`);
  for (const printed of ['refund for my cards      policy (1 word)   refunds (2 words)\n', 'deliveries and policies  nothing           policy (2 words)\n', 'invoices for orders      policy (1 word)   invoice (3 words)\n',
    "as shipped: the right page for 1 of 4 queries, by 1 word at most\nwith the rule: the right page for 4 of 4 queries\nthe rule reads 'deliveries and policies' as: delivery and policy\nOK\n"]) assert.ok(output.includes(printed), printed);
  assert.equal(practiceOutput, `${'word'.padEnd(12)}its stem\n${trace.practice.words.map((word, place) => `${word.padEnd(12)}${trace.practice.answer.stems[place]}\n`).join('')}${trace.practice.query} finds ${trace.practice.answer.best[0]} by ${trace.practice.answer.best[1]} words\nOK\n`);
  assert.equal(practiceOutput.split('\n')[6], 'addresses on accounts finds address by 3 words');
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('the pages come one after the other, then the queries with what the search as shipped finds, and a line shows the page that each query is for', () => {
  const early = drawn(0.1);
  assert.deepEqual([early.written.map((entry) => [entry.text, entry.x, entry.y, entry.color]).slice(0, 2), table(early), boxes(early), early.written.filter((entry) => entry.y > 80 && entry.y < 430).length],
    [[[TITLE, 28, 30, INK], [SECOND, 28, 50, DIM]], [['page', 28, 72, DIM, 1], ['its words as written', 110, 72, DIM, 1]], [], 0], 'at first the heading is there, and the two headings of the pages');
  const some = drawn(at('pages', 1.1));
  assert.deepEqual([[0.4, 0.5, 1.0, 1.1, 1.6, 1.7, 2.2, 2.3].map((seconds) => scene(at('pages', seconds)).pages), table(some), boxes(some), table(some).slice(2)],
    [[0, 1, 1, 2, 2, 3, 3, 4], wantedTable({ pages: 2 }), [], [['refunds', 28, 88, INK, 1], ['how refunds are paid back to your card', 110, 88, DIM, 1], ['policy', 28, 103, INK, 1], ['our policy for a late delivery', 110, 103, DIM, 1]]], 'after 0.65 seconds two pages are there, each with its name and its words');
  const all = drawn(endOf('pages'));
  assert.deepEqual([table(all), boxes(all), table(all).filter((entry) => entry[1] === 28).map((entry) => [entry[0], entry[2]])], [wantedTable({ pages: 4 }), [], [['page', 72], ['refunds', 88], ['policy', 103], ['invoice', 118], ['address', 133]]]);
  const asking = drawn(at('plain', 1.1));
  assert.deepEqual([[0.4, 0.5, 1.0, 1.1, 1.6, 1.7, 2.2, 2.3].map((seconds) => scene(at('plain', seconds)).asked), table(asking), boxes(asking), table(asking).filter((entry) => entry[2] === 164), table(asking).filter((entry) => entry[2] === 184), table(asking).filter((entry) => entry[2] === 218).map((entry) => entry[0])],
    [[0, 1, 1, 2, 2, 3, 3, 4], wantedTable({ pages: 4, asked: 2 }), wantedBoxes({ asked: 2 }), [['query', 28, 164, DIM, 1], ['finds', 250, 164, DIM, 1], ['refunds', 440, 164, INK, 1], ['policy', 545, 164, INK, 1], ['invoice', 650, 164, INK, 1], ['address', 755, 164, INK, 1]],
      [['refund for my cards', 28, 184, INK, 1], ['policy (1 word)', 250, 184, RED, 1], ['0', 440, 184, RED, 1], ['1', 545, 184, RED, 1], ['1', 650, 184, RED, 1], ['0', 755, 184, RED, 1]], ['deliveries and policies', 'nothing', '0', '0', '0', '0']],
    'the query about a refund has no word of the page about refunds and one word of two other pages; the first of them, the page about a policy, is found, and a red box stands before its count; the query about deliveries has no word of any page');
  const asked = drawn(endOf('plain'));
  assert.deepEqual([table(asked), boxes(asked), boxes(asked)], [wantedTable({ pages: 4, asked: 4 }), wantedBoxes({ asked: 4 }), [[533, 177, 6, 6, RED, 1], [533, 245, 6, 6, RED, 1], [743, 279, 6, 6, RED, 1]]],
    'three red boxes: twice before the count of the page about a policy, in the first line and in the third, and once before that of the page about an address; the query about deliveries finds nothing and has no box');
  const lined = drawn(endOf('miss'));
  const full = { pages: 4, asked: 4 };
  assert.deepEqual([[0.35, 0.65, 0.95].map((seconds) => Math.round(scene(at('miss', seconds)).wanted * 100)), [1.55, 1.85, 2.15].map((seconds) => Math.round(scene(at('miss', seconds)).oldResult * 100)), boxes(drawn(at('miss', 0.65))), boxes(drawn(at('miss', 0.65))).slice(3), table(lined), boxes(lined),
    results(lined).map((entry) => [entry.text, entry.x, entry.y, entry.color]), Math.round(results(drawn(at('miss', 1.85)))[0].alpha * 100), results(drawn(at('miss', 1.5))).length],
    [[0, 50, 100], [0, 50, 100], wantedBoxes({ asked: 4, wanted: 0.5 }), [[426, 203, 44, 1, DIM, 0.5], [531, 237, 44, 1, DIM, 0.5], [636, 271, 44, 1, DIM, 0.5], [741, 305, 44, 1, DIM, 0.5]], wantedTable(full), wantedBoxes({ asked: 4, wanted: 1 }), [[OLD_LINE, 28, 386, RED]], 50, 0],
    'a line comes under the page that each query is for: the first and the third query have their red box under another page than their line, and the second has no box at all; the first result says that the right page is found for 1 of 4 queries');
  assert.deepEqual([440 + 105 * 3, 755 + 8 * 6.3 * 1.1 < W, 110 + 38 * 6.3 * 1.1 < 480, 480 + 37 * 6.3 * 1.1 < W, 28 + 23 * 6.3 * 1.1 < 250, 250 + 17 * 6.3 * 1.1 < 440 - 12, 133 + 3 < 164 - 8, 184 + 3 < 198 - 7, 198 + 3 < 203 + 1, 286 + 19 + 1 < 342 - 8, 72 + 3 < 88 - 8, 50 + 3 < 72 - 8],
    [755, true, true, true, true, true, true, true, true, true, true, true], 'the last page stands at 755 and its name ends inside the picture; the words of a page end before its words with the rule begin; what a query finds ends before the first box; and the last line of the queries ends above the practice variation');
});

test('the rule cuts the plural endings of the pages and of the queries, and searched again every query finds its page', () => {
  const before = { pages: 4, asked: 4, wanted: 1 };
  const cutting = drawn(at('stems', 0.9));
  assert.deepEqual([[0.4, 0.5, 0.8, 0.9, 1.2, 1.3, 1.6, 1.7].map((seconds) => scene(at('stems', seconds)).cutPages), [2.3, 2.4, 2.7, 2.8, 3.1, 3.2, 3.5, 3.6].map((seconds) => scene(at('stems', seconds)).cutQueries), table(cutting), boxes(cutting), table(cutting).filter((entry) => entry[3] === GREEN)],
    [[0, 1, 1, 2, 2, 3, 3, 4], [0, 1, 1, 2, 2, 3, 3, 4], wantedTable({ ...before, cutPages: 2 }), wantedBoxes(before), [['how refund are paid back to your card', 480, 88, GREEN, 1], ['our policy for a late delivery', 480, 103, GREEN, 1]]],
    'the words of a page stand again without their plural endings: the page about refunds now has the word refund, and the page about a policy is as it was');
  const cut = drawn(endOf('stems'));
  assert.deepEqual([table(cut), boxes(cut), table(cut).filter((entry) => entry[3] === GREEN && entry[1] === 28).map((entry) => [entry[0], entry[2]]), table(cut).filter((entry) => entry[2] === 72).map((entry) => entry[0])],
    [wantedTable({ ...before, cutPages: 4, cutQueries: 4 }), wantedBoxes(before), [['refund for my card', 198], ['delivery and policy', 232], ['invoice for order', 266], ['addresse on account', 300]], ['page', 'its words as written', 'its words with the rule']],
    'under each query stand its words without their plural endings: card for cards, delivery and policy, invoice and order, and addresse for addresses, which the rule does not cut to address');
  const again = drawn(at('rule', 1.1));
  const read = { ...before, cutPages: 4, cutQueries: 4 };
  assert.deepEqual([[0.4, 0.5, 1.0, 1.1, 1.6, 1.7, 2.2, 2.3].map((seconds) => scene(at('rule', seconds)).again), table(again), boxes(again), table(again).filter((entry) => entry[2] === 198), boxes(again).filter((box) => box[4] === GREEN)],
    [[0, 1, 1, 2, 2, 3, 3, 4], wantedTable({ ...read, again: 2 }), wantedBoxes({ ...before, again: 2 }), [['refund for my card', 28, 198, GREEN, 1], ['refunds (2 words)', 250, 198, GREEN, 1], ['2', 440, 198, GREEN, 1], ['1', 545, 198, GREEN, 1], ['1', 650, 198, GREEN, 1], ['0', 755, 198, GREEN, 1]],
      [[428, 191, 6, 6, GREEN, 1], [533, 225, 6, 6, GREEN, 1]]],
    'searched again, the query about a refund has two words of the page about refunds, and the green box stands over the line of that page; the pages about a policy and about an invoice still have their one word');
  const found = drawn(endOf('rule'));
  const done = { ...read, again: 4 };
  assert.deepEqual([table(found), boxes(found), boxes(found).filter((box) => box[4] === GREEN).map((box) => [box[0], box[1]]), boxes(found).filter((box) => box[2] === 44).map((box) => box[0] + 2), table(found).filter((entry) => entry[3] === GREEN && entry[1] === 250).map((entry) => entry[0])],
    [wantedTable(done), wantedBoxes({ ...before, again: 4 }), [[428, 191], [533, 225], [638, 259], [743, 293]], [428, 533, 638, 743], ['refunds (2 words)', 'policy (2 words)', 'invoice (3 words)', 'address (2 words)']],
    'every green box stands over the line of its query: with the rule each query finds the page that it is for');
  const told_ = drawn(endOf('both'));
  assert.deepEqual([results(drawn(at('both', 0.3))).length, Math.round(results(drawn(at('both', 0.65)))[1].alpha * 100), results(told_).map((entry) => [entry.text, entry.x, entry.y, entry.color]), told_.written.filter((entry) => entry.color === AMBER).length, table(told_), boxes(told_)],
    [1, 50, [[OLD_LINE, 28, 386, RED], [NEW_LINE, 28, 404, GREEN]], 0, wantedTable(done), wantedBoxes({ ...before, again: 4 })], 'then the result of the rule comes in green under the one as shipped');
});

test('the practice variation has two lines in amber, with a word that the answer cuts another way and what the last query then finds, and a result', () => {
  const practice = drawn(endOf('practice'));
  const amber = practice.written.filter((entry) => entry.color === AMBER && entry.y < 380).map((entry) => [entry.text, entry.x, entry.y]);
  assert.deepEqual([amber, practice.rects.filter((rect) => rect.color === AMBER && rect.y < 440).length, results(practice).map((entry) => [entry.text, entry.color])[2], results(drawn(at('practice', 2.4))).length, drawn(at('practice', 0.35)).written.filter((entry) => entry.color === AMBER).length,
    drawn(at('practice', 0.65)).written.filter((entry) => entry.color === AMBER).map((entry) => Math.round(entry.alpha * 100)), Math.round(results(drawn(at('practice', 2.85)))[2].alpha * 100), [0.35, 0.65, 0.95].map((seconds) => Math.round(scene(at('practice', seconds)).practiceLine * 100)),
    [2.55, 2.85, 3.15].map((seconds) => Math.round(scene(at('practice', seconds)).practiceResult * 100))],
    [[[PRACTICE, 28, 342], [PRACTICE_QUERY, 28, 364]], 0, [PRACTICE_LINE, AMBER], 2, 0, [50, 50], 50, [0, 50, 100], [0, 50, 100]], 'as shipped boxes gives boxe, and with the answer box; the query about addresses then finds its page by three words where it found it by two');
});

test('the steps come in order: the pages, the search as shipped, the page that each query is for, the rule on the words, the search with the rule, the two results, and the practice variation', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where_ = `at ${t.toFixed(2)}`;
    assert.ok([now.pages, now.asked, now.cutPages, now.cutQueries, now.again].every((value) => Number.isInteger(value) && value >= 0 && value <= 4), where_);
    assert.ok([now.wanted, now.oldResult, now.newResult, now.practiceLine, now.practiceResult].every((value) => value >= 0 && value <= 1), where_);
    if (now.asked > 0) assert.equal(now.pages, 4, where_);
    if (now.wanted > 0) assert.equal(now.asked, 4, where_);
    if (now.oldResult > 0) assert.equal(now.wanted, 1, where_);
    if (now.cutPages > 0) assert.equal(now.oldResult, 1, where_);
    if (now.cutQueries > 0) assert.equal(now.cutPages, 4, where_);
    if (now.again > 0) assert.equal(now.cutQueries, 4, where_);
    if (now.newResult > 0) assert.equal(now.again, 4, where_);
    if (now.practiceLine > 0) assert.equal(now.newResult, 1, where_);
    if (now.practiceResult > 0) assert.equal(now.practiceLine, 1, where_);
  }
  // Each part comes at its moment and not before: a little before it is not there, and a little after it is.
  for (const [kind, from_, field] of [['pages', 0.45, 'pages'], ['plain', 0.45, 'asked'], ['miss', 0.4, 'wanted'], ['miss', 1.6, 'oldResult'], ['stems', 0.45, 'cutPages'], ['stems', 2.35, 'cutQueries'], ['rule', 0.45, 'again'], ['both', 0.4, 'newResult'], ['practice', 0.4, 'practiceLine'],
    ['practice', 2.6, 'practiceResult']]) {
    assert.deepEqual([Number(scene(at(kind, from_ - 0.05))[field]) > 0, Number(scene(at(kind, from_ + 0.05))[field]) > 0], [false, true], field);
  }
  assert.deepEqual([[2.8, 2.9].map((seconds) => scene(at('pages', seconds)).pages), [2.8, 2.9].map((seconds) => scene(at('plain', seconds)).asked), [2.0, 2.1].map((seconds) => scene(at('stems', seconds)).cutPages), [3.9, 4.0].map((seconds) => scene(at('stems', seconds)).cutQueries),
    [2.8, 2.9].map((seconds) => scene(at('rule', seconds)).again)], [[4, 4], [4, 4], [4, 4], [4, 4], [4, 4]], 'the four pages and the four queries take 2.4 seconds each to come, and the rule takes 1.6 seconds for the pages and 1.6 for the queries');
  // At every moment the picture agrees with itself: the pages, the queries, the counts, the boxes, the lines, and each line of text.
  for (let t = 0; t <= timeline.duration; t += 0.1) {
    const picture = drawn(t);
    const now = scene(t);
    const where_ = `at ${t.toFixed(1)}`;
    assert.deepEqual([table(picture), boxes(picture)], [wantedTable(now), wantedBoxes(now)], where_);
    assert.deepEqual([picture.written.filter((entry) => entry.color === AMBER && entry.y < 380).map((entry) => [entry.y, four(entry.alpha)]), results(picture).map((entry) => [entry.y, four(entry.alpha)])],
      [now.practiceLine > 0 ? [[342, four(now.practiceLine)], [364, four(now.practiceLine)]] : [], [...(now.oldResult > 0 ? [[386, four(now.oldResult)]] : []), ...(now.newResult > 0 ? [[404, four(now.newResult)]] : []), ...(now.practiceResult > 0 ? [[422, four(now.practiceResult)]] : [])]], where_);
    assert.ok(picture.written.every((entry) => rightOf(entry) <= W && entry.x >= 0 && entry.align === 'left'), where_);
    assert.deepEqual(meeting(picture), [], where_);
    assert.ok(picture.written.filter((entry) => entry.y === 451 || entry.y < 330).every((entry) => entry.alpha === 1) && picture.rects.filter((rect) => rect.y > 430 || rect.w === 6).every((rect) => rect.alpha === 1), `what does not fade in is drawn in full, ${where_}`);
  }
});

test('the final scene holds the pages both ways, the queries with what they find both ways, the boxes and the lines, the practice variation, and the three results, and drawScene runs against a bare 2D context at sampled moments', () => {
  const end = scene(timeline.duration);
  assert.deepEqual([end.finished, scene(timeline.duration - 0.01).finished, end.t, scene(-5).t, scene(999).t, end.beat, end.beatIndex, scene(0).beat, scene(0).beatIndex, end.caption === timeline.beats[6].caption, end.trace === trace],
    [true, false, timeline.duration, 0, timeline.duration, 'practice', 6, 'pages', 0, true, true]);
  assert.deepEqual([kinds.map((kind) => scene(beatOf(kind).start).beat), kinds.map((kind) => scene(beatOf(kind).start).caption === beatOf(kind).caption), W, H, STEP_MS], [kinds, Array(7).fill(true), 900, 486, 50], 'a beat is on from its first moment, with its own caption');
  const fields = (now) => [now.pages, now.asked, now.wanted, now.oldResult, now.cutPages, now.cutQueries, now.again, now.newResult, now.practiceLine, now.practiceResult];
  assert.deepEqual(fields(end), [4, 4, 1, 1, 4, 4, 4, 1, 1, 1]);
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    const values = fields(now);
    if (before) values.forEach((value, index) => assert.ok(Number(value) >= Number(before[index]) - 1e-9, `nothing is taken back at ${t}`));
    assert.ok(now.caption.length > 20);
    before = values;
  }
  const { ctx, calls, written } = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, still(t));
  written.length = 0;
  drawScene(ctx, scene(timeline.duration));
  assert.deepEqual([...calls].sort(), ['fillRect', 'fillText'], 'at rest nothing but boxes and texts');
  const moving = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.1) drawScene(moving.ctx, scene(t));
  assert.deepEqual([...moving.calls].sort(), ['beginPath', 'fillRect', 'fillText', 'measureText', 'rect', 'stroke'], 'in motion the rings are drawn too, and a word is placed where the canvas measures it');
  const saidAll = written.map((entry) => entry.text);
  for (const text of [TITLE, SECOND, 'page', 'its words as written', 'its words with the rule', ...NAMES, ...TEXTS, CUT[0], 'query', 'finds', ...ASKED.map((query) => query.text), ...ASKED.map((query) => query.old), ...ASKED.map((query) => query.cut), ...ASKED.map((query) => query.fresh), PRACTICE,
    PRACTICE_QUERY, OLD_LINE, NEW_LINE, PRACTICE_LINE, 'as shipped: the words as written', 'the rule: without plural endings', 'practice']) assert.ok(saidAll.includes(text), text);
  assert.deepEqual(written.filter((entry) => entry.y > 376 && entry.y < 430).map((entry) => [entry.color, entry.x, entry.y]), [[RED, X_NOTE, 386], [GREEN, X_NOTE, 404], [AMBER, X_NOTE, 422]]);
  const last = drawn(timeline.duration);
  // Every text of the last frame: the heading and the line under it; three headings and three texts for each of four pages; two headings and four names over the queries; twelve texts for each of four queries; two lines of the practice variation, three results, and
  // three labels of the key. Every box: three red boxes, four green ones, four lines, and the three of the key.
  assert.deepEqual([last.written.length, 2 + 3 + 12 + 6 + 48 + 2 + 3 + 3, last.rects.length, 3 + 4 + 4 + 3], [79, 79, 14, 14]);
  const full = { pages: 4, asked: 4, wanted: 1, cutPages: 4, cutQueries: 4, again: 4 };
  assert.deepEqual([table(last), boxes(last), textsAt(last, 342), textsAt(last, 364)], [wantedTable(full), wantedBoxes(full), [[PRACTICE, 28, AMBER]], [[PRACTICE_QUERY, 28, AMBER]]]);
  assert.deepEqual([last.rects.filter((rect) => rect.y > 440).map((rect) => [rect.x, rect.y, rect.w, rect.h, rect.color]), last.written.filter((entry) => entry.y === 451).map((entry) => [entry.text, entry.x, entry.color])],
    [[[30, 446, 18, 2, RED], [330, 446, 18, 2, GREEN], [778, 446, 18, 2, AMBER]], [['as shipped: the words as written', 55, DIM], ['the rule: without plural endings', 355, DIM], ['practice', 803, DIM]]], 'the key');
  assert.deepEqual([last.written.filter((entry) => entry.y < 60).map((entry) => [entry.x, entry.y, entry.color]), last.written.every((entry) => entry.alpha === 1), last.rects.every((rect) => rect.alpha === 1), 803 + 8 * 6.3 * 1.1 < W, 355 + 32 * 6.3 * 1.1 < 778, 55 + 32 * 6.3 * 1.1 < 330,
    last.written.every((entry) => entry.align === 'left')], [[[28, 30, INK], [28, 50, DIM]], true, true, true, true, true, true]);
  assert.deepEqual([last.clears, last.written.every((entry) => entry.font === `${entry.y === 30 ? 13 : 10.5}px ui-monospace, Menlo, Consolas, monospace` && entry.base === 'alphabetic'), drawn(11.2).clears],
    [[[0, 0, BG, 1, 0]], true, [[0, 0, BG, 1, 0]]], 'the canvas is cleared once, before anything is drawn; the heading is larger than every other text');
  const faint = recorder();
  faint.ctx.globalAlpha = 0.3;
  drawScene(faint.ctx, still(5));
  assert.deepEqual([faint.clears, faint.written.length > 5 && faint.written.every((entry) => entry.alpha === 1)], [[[0, 0, BG, 1, 0]], true], 'a context that comes in faint is set right before the canvas is cleared');
  const picture = (seconds, of = scene) => { const out = recorder(); drawScene(out.ctx, of(seconds)); return JSON.stringify([out.written, out.rects]); };
  assert.deepEqual([picture(timeline.duration), picture(timeline.duration + 60)], [picture(timeline.duration, still), picture(timeline.duration, still)], 'the still picture is the frame the animation rests on');
});

// ---------------------------------------------------------------- motion

const drawnAt = (seconds, of = scene) => frame(W, H, of, drawScene, seconds);
const restingAt = (seconds, of = scene) => frame(W, H, (moment) => ({ ...of(moment), motion: undefined }), drawScene, seconds);
// Every 0.02 s of a step, and its very last moment.
const momentsOf = (beat, of = scene) => {
  const out = [];
  for (let t = beat.start; t < beat.start + beat.duration - 1e-6; t += 0.02) out.push([t, drawnAt(t, of)]);
  out.push([beat.start + beat.duration - 1e-6, drawnAt(beat.start + beat.duration - 1e-6, of)]);
  return out;
};
const oneWay = (values, what) => values.forEach((value, step) => step === 0 || assert.ok(value >= values[step - 1] - 1e-9, `${what} only goes one way`));
const howMany = (values) => new Set(values.map((value) => value.toFixed(2))).size;
// An eased run, sampled every 0.02 s: the steps from one frame to the next rise to one peak and then fall, with no
// jump at either end, and the first and the last step are small beside the largest: it starts slowly and settles
// slowly, which a run at an even pace does not.
const smooth = (values, what) => {
  const steps = values.slice(1).map((value, k) => value - values[k]);
  const peak = steps.indexOf(Math.max(...steps));
  steps.forEach((step, k) => k === 0 || assert.ok(k <= peak ? step >= steps[k - 1] - 1e-9 : step <= steps[k - 1] + 1e-9, `${what} runs smoothly, with no jump`));
  const moving = steps.filter((step) => step > 1e-9);
  assert.ok(moving.length >= 5 && moving[0] < steps[peak] / 2 && moving.at(-1) < steps[peak] / 2, `${what} starts slowly and settles slowly`);
};
// One part through the moments of a step: when it is drawn, and how.
const track = (moments, pick) => moments.map(([t, picture]) => [t, pick(picture)]).filter(([, item]) => item);
// A text that rises DROP px into its place (or, with `above`, drops into it) and settles there `soon` seconds after
// coming in, no sooner and no later, fading in as it comes; gives when it was first drawn.
const settlesOn = (items, rest, what, above = false, soon = 0.4) => {
  const values = items.map(([, item]) => item.y);
  assert.ok(values.length > 0, `${what} is drawn`);
  oneWay(above ? values : values.map((y) => -y), what);
  assert.ok(howMany(values) >= 5 && within(values[0], rest + (above ? -DROP : DROP), 1) && within(values.at(-1), rest), `${what} comes ${DROP} px into place`);
  smooth(above ? values : values.map((y) => -y), what);
  assert.ok(within(items.find(([, item]) => within(item.y, rest))[0] - items[0][0], soon, 0.03), `${what} is in place ${soon} seconds after coming in, no sooner and no later`);
  const alphas = items.map(([, item]) => item.alpha);
  oneWay(alphas, `${what}, fading in`);
  assert.ok(alphas[0] < 0.2 && alphas.at(-1) === 1, `${what} fades in as it comes`);
  return items[0][0];
};
// A text anywhere from DROP px under its place (or, with `above`, over it).
const textOf = (text, x, y, above = false) => (picture) => picture.texts.find((item) => item.alpha > 0 && item.text === text && within(item.x, x, 1e-6) && (above ? item.y <= y && item.y >= y - DROP : item.y >= y && item.y <= y + DROP));
// A word of a text: drawn on its own while the text comes in, 6.3 px a character from where the text starts, and as
// part of the whole text once every word of it is in.
const wordOf = (words, place, x, y) => (picture) => textOf(words[place], x + [...words.slice(0, place).join(' ')].length * 6.3 + (place > 0 ? 6.3 : 0), y)(picture)
  ?? picture.texts.find((item) => item.text === words.join(' ') && within(item.x, x, 1e-6) && within(item.y, y, 1e-6) && item.alpha > 0);
// A box, `high` high and in `color`, whose left edge is at (x, y), however wide it has grown.
const boxAt = (x, y, high, color) => (picture) => picture.rects.find((rect) => within(rect.x, x, 1e-6) && within(rect.y, y, 1e-6) && rect.h === high && rect.color === color);
// A box that grows from its left edge to its full width with an eased run, in `soon` seconds, no faster and no slower;
// gives when it was first drawn.
const grows = (items, wide, what, soon = 0.2) => {
  const widths = items.map(([, item]) => item.w);
  assert.ok(widths.length > 0, `${what} is drawn`);
  oneWay(widths, what);
  assert.ok(howMany(widths) >= 5 && widths[0] < wide * 0.1 && within(widths.at(-1), wide), `${what} grows from its left edge to its full width`);
  smooth(widths, what);
  assert.ok(within(items.find(([, item]) => within(item.w, wide))[0] - items[0][0], soon, 0.03), `${what} grows in ${soon} seconds`);
  return items[0][0];
};
// A ring that closes in on its box from CLOSE_IN px out in 0.3 seconds, and then fades in 0.4 more; gives when it came.
const closesOn = (moments, color, box, what) => {
  const own = (picture) => picture.paths.find((item) => item.kind === 'stroke' && item.color === color && item.alpha > 0 && within((item.box[0] + item.box[2]) / 2, box[0] + box[2] / 2, 1e-6)
    && within((item.box[1] + item.box[3]) / 2, box[1] + box[3] / 2, 1e-6) && within(item.box[3] - item.box[1] - (item.box[2] - item.box[0]), box[3] - box[2], 1e-6));
  const items = moments.map(([t, picture]) => [t, own(picture)]).filter(([, item]) => item);
  const widths = items.map(([, item]) => item.box[2] - item.box[0]);
  assert.ok(widths.length > 0, `${what} is ringed`);
  oneWay(widths.map((w) => -w), `the ring on ${what}`);
  assert.ok(howMany(widths) >= 5 && within(widths[0], box[2] + 2 * CLOSE_IN, 0.6) && within(widths.at(-1), box[2], 1e-6), `the ring on ${what} is seen closing in`);
  smooth(widths.map((w) => -w), `the ring on ${what}`);
  assert.ok(within(items.find(([, item]) => within(item.box[2] - item.box[0], box[2], 1e-6))[0] - items[0][0], 0.29, 0.03), `the ring on ${what} closes in 0.3 seconds`);
  const alphas = items.filter(([, item]) => within(item.box[2] - item.box[0], box[2], 1e-6)).map(([, item]) => item.alpha);
  oneWay(alphas.map((alpha) => -alpha), `the ring on ${what}, fading`);
  assert.ok(alphas[0] === 1 && alphas.at(-1) < 0.1, `the ring on ${what} fades once it has closed`);
  assert.ok(within(items.at(-1)[0] - items[0][0], 0.73, 0.03), `the ring on ${what} is gone 0.75 seconds after it came`);
  return items[0][0];
};
// The rings of a step, each counted once: by its colour and its middle.
const ringsOf = (moments) => {
  const seen = [];
  for (const [, picture] of moments) {
    for (const item of picture.paths) {
      if (item.kind !== 'stroke' || item.alpha <= 0) continue;
      const x = (item.box[0] + item.box[2]) / 2, y = (item.box[1] + item.box[3]) / 2;
      if (!seen.some((one) => one.color === item.color && Math.abs(one.x - x) < 0.5 && Math.abs(one.y - y) < 0.5)) seen.push({ color: item.color, x, y });
    }
  }
  return seen;
};
// Worked out here, where the canvas cannot measure and a sign of a 10.5 px text is 6.3 px wide: the box of a part of
// a text, 2 px out, from its top (9 px over its foot) to a little under its foot.
const partBox = (x, y, before, text) => [x + [...before].length * 6.3 - 2, y - 9 - 2, [...text].length * 6.3 + 4, 11 + 4];
const PAGE_Y = (place) => 88 + 15 * place;

test('in motion the pages come one after another, 0.6 seconds apart: the name of each rises into place, and its words rise in one after another, 0.05 seconds apart; white rings then close on the words of the first page, one word after another', () => {
  const moments = momentsOf(beatOf('pages'));
  TEXTS.forEach((text, place) => {
    const words = text.split(' '), from = 0.45 + 0.6 * place;
    assert.ok(within(settlesOn(track(moments, textOf(NAMES[place], 28, PAGE_Y(place))), PAGE_Y(place), `the name of the page ${NAMES[place]}`), at('pages', from), 0.03), `the page ${NAMES[place]} comes ${from.toFixed(2)} seconds into the step`);
    words.forEach((word, spot) => assert.ok(within(settlesOn(track(moments, wordOf(words, spot, 110, PAGE_Y(place))), PAGE_Y(place), `word ${spot + 1} of the page ${NAMES[place]}`), at('pages', from + 0.05 * spot), 0.03), `word ${spot + 1} of ${NAMES[place]} comes after the one before it`));
  });
  const words = TEXTS[0].split(' ');
  const rung = words.map((word, spot) => closesOn(moments, INK, partBox(110, 88, words.slice(0, spot).join(' ') + (spot > 0 ? ' ' : ''), word), `the word ${word} of the first page`));
  assert.ok(rung.every((came, spot) => within(came, at('pages', 2.6 + 0.1 * spot), 0.03)), 'the eight words of the page refunds, one after another');
  assert.ok(moments.every(([, picture]) => picture.texts.every((item) => item.y < 150 || item.y > 440) && picture.rects.every((rect) => rect.y > 440 || (rect.w === W && rect.h === H))), 'nothing of the queries yet');
  assert.equal(ringsOf(moments).length, 8, 'eight rings in this step');
});

test('in motion the headings of the queries drop into place, and the queries come one after another, 0.6 seconds apart: each rises in, the count of each page rises in after it, one page after another, then the red box grows before the count of the page found and what the query finds rises in, and a red ring closes on it as it lands', () => {
  const moments = momentsOf(beatOf('plain'));
  for (const [text, x] of [['query', 28], ['finds', 250], ...NAMES.map((name, place) => [name, COL(place)])]) assert.ok(within(settlesOn(track(moments, textOf(text, x, 164, true)), 164, `the heading ${text}`, true), at('plain', 0.45), 0.03), `the heading ${text} comes with the first query`);
  ASKED.forEach((query, row) => {
    const from = 0.45 + 0.6 * row, y = ROW(row);
    assert.ok(within(settlesOn(track(moments, textOf(query.text, 28, y)), y, `the query ${query.text}`), at('plain', from), 0.03), `the query ${query.text} comes ${from.toFixed(2)} seconds into the step`);
    query.counts.forEach((count, place) => assert.ok(within(settlesOn(track(moments, textOf(String(count), COL(place), y)), y, `the count of ${NAMES[place]} for ${query.text}`), at('plain', from + 0.1 + 0.06 * place), 0.03), 'one page after another'));
    assert.ok(within(settlesOn(track(moments, textOf(query.old, 250, y)), y, `what ${query.text} finds`), at('plain', from + 0.45), 0.03), 'what it finds comes after the counts');
    if (query.found !== null) assert.ok(within(grows(track(moments, boxAt(COL(query.found) - 12, y - 7, 6, RED)), 6, `the red box of ${query.text}`), at('plain', from + 0.45), 0.03), 'the box grows as what it finds comes');
    assert.ok(within(closesOn(moments, RED, partBox(250, y, '', query.old), `what ${query.text} finds`), at('plain', from + 0.85), 0.03), 'rung as it lands');
  });
  assert.ok(moments.every(([, picture]) => !picture.rects.some((rect) => rect.color === DIM && rect.h === 1)), 'no line under a page yet');
  assert.equal(ringsOf(moments).length, 4, 'four rings in this step');
});

test('in motion the line under the page that each query is for grows from its left, one query after another, and a white ring closes on the count of that page; the result as written rises in, a red ring closes on how many queries find their page, and white rings on a word of a query and its plural on the page that the query is for', () => {
  const moments = momentsOf(beatOf('miss'));
  ASKED.forEach((query, row) => {
    assert.ok(within(grows(track(moments, boxAt(COL(query.for) - 14, ROW(row) + 19, 1, DIM)), 44, `the line under the page that ${query.text} is for`, 0.3), at('miss', 0.4 + 0.2 * row), 0.03), 'one query after another');
    assert.ok(within(closesOn(moments, INK, partBox(COL(query.for), ROW(row), '', String(query.counts[query.for])), `the count of the page that ${query.text} is for`), at('miss', 0.7 + 0.2 * row), 0.03), 'rung once its line has grown');
  });
  assert.ok(within(settlesOn(track(moments, textOf(OLD_LINE, 28, 386)), 386, 'the result as written', false, 0.5), at('miss', 1.6), 0.03), 'the result comes 1.6 seconds into the step');
  assert.ok(within(closesOn(moments, RED, partBox(28, 386, 'as written: the right page for ', '1 of 4 queries'), 'how many queries find their page as written'), at('miss', 2.2), 0.03), 'then how many find their page');
  assert.ok(within(closesOn(moments, INK, partBox(28, 184, '', 'refund'), 'refund in the first query'), at('miss', 2.9), 0.03) && within(closesOn(moments, INK, partBox(110, 88, 'how ', 'refunds'), 'refunds on the page refunds'), at('miss', 3.3), 0.03), 'then the word and its plural');
  assert.equal(ringsOf(moments).length, 7, 'seven rings in this step');
});

test('in motion the heading of the words with the rule drops into place, the words of each page with the rule rise in one after another, then those of each query under it, 0.4 seconds apart; a green ring closes on refund as it comes, the only word of a page that the rule cuts, and then on the first query as the rule reads it', () => {
  const moments = momentsOf(beatOf('stems'));
  assert.ok(within(settlesOn(track(moments, textOf('its words with the rule', 480, 72, true)), 72, 'the heading of the words with the rule', true), at('stems', 0.45), 0.03), 'the heading comes with the first page');
  CUT.forEach((text, place) => {
    const words = text.split(' ');
    words.forEach((word, spot) => assert.ok(within(settlesOn(track(moments, wordOf(words, spot, 480, PAGE_Y(place))), PAGE_Y(place), `word ${spot + 1} of the page ${NAMES[place]} with the rule`), at('stems', 0.45 + 0.4 * place + 0.05 * spot), 0.03), 'one word after another'));
  });
  ASKED.forEach((query, row) => {
    const words = query.cut.split(' ');
    words.forEach((word, spot) => assert.ok(within(settlesOn(track(moments, wordOf(words, spot, 28, ROW(row) + 14)), ROW(row) + 14, `word ${spot + 1} of ${query.text} with the rule`), at('stems', 2.35 + 0.4 * row + 0.05 * spot), 0.03), 'one word after another'));
  });
  assert.ok(within(closesOn(moments, GREEN, partBox(480, 88, 'how ', 'refund'), 'refund on the page refunds'), at('stems', 0.9), 0.03), 'refund is rung as it comes');
  assert.ok(within(closesOn(moments, GREEN, partBox(28, 198, '', 'refund for my card'), 'the first query with the rule'), at('stems', 2.9), 0.03), 'then the query that the caption reads, once its last word has come');
  assert.equal(ringsOf(moments).length, 2, 'two rings in this step');
});

test('in motion every query is searched again with the rule, 0.6 seconds apart: the counts rise in one page after another, then the green box grows and what the query finds rises in, and a green ring closes on it as it lands', () => {
  const moments = momentsOf(beatOf('rule'));
  ASKED.forEach((query, row) => {
    const from = 0.45 + 0.6 * row, y = ROW(row) + 14;
    query.again.forEach((count, place) => assert.ok(within(settlesOn(track(moments, textOf(String(count), COL(place), y)), y, `the count of ${NAMES[place]} for ${query.text} with the rule`), at('rule', from + 0.1 + 0.06 * place), 0.03), 'one page after another'));
    assert.ok(within(settlesOn(track(moments, textOf(query.fresh, 250, y)), y, `what ${query.text} finds with the rule`), at('rule', from + 0.45), 0.03), 'what it finds comes after the counts');
    assert.ok(within(grows(track(moments, boxAt(COL(query.now) - 12, y - 7, 6, GREEN)), 6, `the green box of ${query.text}`), at('rule', from + 0.45), 0.03), 'the box grows as what it finds comes');
    assert.ok(within(closesOn(moments, GREEN, partBox(250, y, '', query.fresh), `what ${query.text} finds with the rule`), at('rule', from + 0.85), 0.03), 'rung as it lands');
  });
  assert.equal(ringsOf(moments).length, 4, 'four rings in this step');
});

test('in motion the result with the rule rises in; a green ring closes on how many queries find their page with it and a red one on how many as written, then green rings on refund in the first query with the rule and on refund on its page, one word now on both sides', () => {
  const moments = momentsOf(beatOf('both'));
  assert.ok(within(settlesOn(track(moments, textOf(NEW_LINE, 28, 404)), 404, 'the result with the rule', false, 0.5), at('both', 0.4), 0.03), 'the result comes 0.4 seconds into the step');
  const standing = (picture) => JSON.stringify([picture.rects, picture.texts.filter((item) => item.text !== NEW_LINE)]);
  const rest = standing(restingAt(at('both', 4.1)));
  assert.ok(moments.every(([, picture]) => standing(picture) === rest), 'nothing else moves');
  assert.ok(within(closesOn(moments, GREEN, partBox(28, 404, 'with the rule on both sides: the right page for ', '4 of 4 queries'), 'how many queries find their page with the rule'), at('both', 1.0), 0.03)
    && within(closesOn(moments, RED, partBox(28, 386, 'as written: the right page for ', '1 of 4 queries'), 'how many queries find their page as written'), at('both', 1.5), 0.03), 'four with the rule, and then one as written');
  assert.ok(within(closesOn(moments, GREEN, partBox(28, 198, '', 'refund'), 'refund in the first query with the rule'), at('both', 2.2), 0.03) && within(closesOn(moments, GREEN, partBox(480, 88, 'how ', 'refund'), 'refund on the page refunds with the rule'), at('both', 2.6), 0.03), 'then the word on both sides');
  assert.equal(ringsOf(moments).length, 4, 'four rings in this step');
});

test('in motion the two lines of the practice variation rise in, amber rings close on boxe, box and what the query finds each way, and the result of the practice variation rises in and is rung', () => {
  const moments = momentsOf(beatOf('practice'));
  assert.ok([[PRACTICE, 342], [PRACTICE_QUERY, 364]].every(([text, y]) => within(settlesOn(track(moments, textOf(text, 28, y)), y, `the line ${text}`, false, 0.5), at('practice', 0.4), 0.03)), 'the two lines come together');
  assert.ok(within(settlesOn(track(moments, textOf(PRACTICE_LINE, 28, 422)), 422, 'the result of the practice variation', false, 0.5), at('practice', 2.6), 0.03), 'the result comes later');
  const rung = [[342, 'practice: as shipped boxes gives ', 'boxe'], [342, 'practice: as shipped boxes gives boxe; with the answer it gives ', 'box'], [364, 'practice: "addresses on accounts" finds ', 'address (2 words)'],
    [364, 'practice: "addresses on accounts" finds address (2 words) as shipped, and ', 'address (3 words)'], [422, 'practice: ', 'the ending es is cut after ss and after x']].map(([y, before, text]) => closesOn(moments, AMBER, partBox(28, y, before, text), text));
  assert.ok([1.0, 1.4, 1.8, 2.2, 3.2].every((seconds, k) => within(rung[k], at('practice', seconds), 0.03)), 'one after another');
  assert.equal(ringsOf(moments).length, 5, 'five rings in this step');
});

test('every step ends on the picture at rest: no ring is left, every part is either not there yet or in place, and the frame is the one drawn without motion', () => {
  assert.deepEqual([DROP, CLOSE_IN, CHAR], [8, 6, 6.3], 'a part comes 8 px into its place, a ring closes in from 6 px out, and a sign is counted 6.3 px wide');
  const picture = (out) => JSON.stringify([out.rects, out.strokes, out.texts, out.paths]);
  for (const beat of timeline.beats) {
    const end = beat.start + beat.duration - 1e-6;
    const { motion } = scene(end);
    assert.deepEqual(motion.rings, [], `${beat.kind}: no ring`);
    const values = [...motion.names, ...motion.words.flat(), ...Object.values(motion.heads), ...motion.queries, ...motion.oldCounts.flat(), ...motion.oldBoxes, ...motion.oldTold, ...motion.under, ...motion.cut.flat(), ...motion.cutQueries.flat(),
      ...motion.newCounts.flat(), ...motion.newBoxes, ...motion.newTold, ...Object.values(motion.texts)];
    assert.ok(values.length === 4 + 26 + 2 + 4 + 16 + 4 + 4 + 4 + 26 + 13 + 16 + 4 + 4 + 4 && values.every((value) => value === 0 || value === 1), `${beat.kind}: every part is either not there yet or in place`);
    assert.equal(picture(drawnAt(end)), picture(restingAt(end)), `${beat.kind}: the moving picture ends on the picture at rest`);
  }
  const lines = linesOf(trace);
  assert.deepEqual([lines, lines.oldResult.join(''), lines.newResult.join(''), lines.practiceStem.join(''), lines.practiceFind.join(''), lines.practiceResult.join('')],
    [{ oldResult: ['as written: the right page for ', '1 of 4 queries', ', by 1 word at most'], newResult: ['with the rule on both sides: the right page for ', '4 of 4 queries'], practiceStem: ['practice: as shipped boxes gives ', 'boxe', '; with the answer it gives ', 'box'],
      practiceFind: ['practice: "addresses on accounts" finds ', 'address (2 words)', ' as shipped, and ', 'address (3 words)', ' with the answer'], practiceResult: ['practice: ', 'the ending es is cut after ss and after x'] }, OLD_LINE, NEW_LINE, PRACTICE, PRACTICE_QUERY, PRACTICE_LINE],
    'the pieces that the rings point into make up the lines that are drawn');
  assert.deepEqual(pairOf(trace), { row: 0, word: 0, place: 0, there: 1 }, 'refund, the first word of the first query, is refunds on the page refunds, the second word there');
  assert.deepEqual([widthOf({ measureText: () => ({ width: 42 }) }, 'abc'), widthOf({ measureText: () => undefined }, 'abc')], [42, 3 * 6.3], 'a width where the canvas can measure, and where it cannot');
});

test('for other inputs too every step ends on the picture at rest, and the motion follows the words: two pages and one query, a query read by the caption that comes late, a query with no word written otherwise on its page, a word and its plural on a page other than the first, a page of twenty words, a query longer than every page whose right page has nine words of it as written and ten with the rule, and the room at its edge', () => {
  const picture = (out) => JSON.stringify([out.rects, out.strokes, out.texts, out.paths]);
  const long = 'q r t v w x y z qs rs tss';
  const variants = {
    two: other({ pages: data.pages.slice(0, 2), queries: [data.queries[0]] }),
    late: other({ queries: [['late delivery', 'policy'], ['refund for my cards', 'refunds']] }),
    none: other({ queries: [['late delivery', 'policy']] }),
    policy: other({ queries: [['deliveries and policies', 'policy']] }),
    nine: other({ pages: [['abc', 'a b c d e f g h i cards'], ['def', 'c d']], queries: [['a b c d e f g h i card x', 'abc']] }),
    twenty: other({ pages: [['abc', 'a b c d e f g h i j k l m n o p q r s t'], ['policy', 'our policy for a late delivery']], queries: [['a b', 'abc']] }),
    wide: other({ pages: [['abcdefgw', 'q r t v w x y z qs rs ts'], ['abcdefgx', `x${'e'.repeat(38)}s`], ['abcdefgy', 'a b'], ['abcdefgz', 'c d']], queries: ['abcdefgz', 'abcdefgy', 'abcdefgx', 'abcdefgw'].map((name) => [long, name]),
      practice: { query: long, words: ['a', 'b', 'c', 'd', 'e', `${'m'.repeat(8)}sses`] } }),
  };
  for (const some of Object.values(variants)) {
    for (const beat of some.line.beats) {
      const end = beat.start + beat.duration - 1e-6;
      assert.deepEqual(some.of(end).motion.rings, [], `${beat.kind}: no ring`);
      assert.equal(picture(drawnAt(end, some.of)), picture(restingAt(end, some.of)), `${beat.kind}: the picture at rest`);
    }
  }
  const beatIn = (some, kind) => some.line.beats.find((beat) => beat.kind === kind);
  const atIn = (some, kind, seconds) => beatIn(some, kind).start + seconds;
  const stepOf = (some, kind) => momentsOf(beatIn(some, kind), some.of);
  // The rings of a step; every ring, text and box inside the picture as it moves.
  const count = (some, kind) => {
    const moments = stepOf(some, kind);
    moments.forEach(([t, drawnThen]) => {
      drawnThen.paths.forEach((path) => assert.ok(path.box[0] >= 0 && path.box[2] <= W && path.box[1] >= 55 && path.box[3] <= H && path.box.every(Number.isFinite), `a ring inside the picture at ${t.toFixed(2)}`));
      drawnThen.texts.forEach((item) => assert.ok(item.x >= 0 && item.x + [...item.text].length * 6.3 * (item.y === 30 ? 13 / 10.5 : 1) <= W && item.y >= 20 && item.y <= H, `a text inside the picture at ${t.toFixed(2)}`));
      drawnThen.rects.forEach((rect) => assert.ok(rect.x >= 0 && rect.x + rect.w <= W && rect.y >= 0 && rect.y + rect.h <= H, `a box inside the picture at ${t.toFixed(2)}`));
    });
    return ringsOf(moments).length;
  };
  assert.deepEqual(Object.fromEntries(Object.entries(variants).map(([name, some]) => [name, kinds.map((kind) => count(some, kind))])), {
    two: [8, 1, 4, 2, 1, 4, 5], late: [8, 2, 5, 2, 2, 4, 5], none: [8, 1, 2, 2, 1, 2, 5], policy: [8, 1, 4, 2, 1, 4, 5], nine: [10, 1, 4, 2, 1, 4, 5], twenty: [20, 1, 2, 1, 1, 2, 5], wide: [11, 4, 5, 2, 4, 2, 5] });
  const { two, late, none, policy, nine, twenty, wide } = variants;
  // Two pages: they come 1.2 seconds apart, and with one query its line grows from 0.4 seconds into its step.
  assert.ok(within(settlesOn(track(stepOf(two, 'pages'), textOf('policy', 28, PAGE_Y(1))), PAGE_Y(1), 'the name of the second of two pages'), atIn(two, 'pages', 0.45 + 1.2), 0.03)
    && within(grows(track(stepOf(two, 'miss'), boxAt(COL(0) - 14, ROW(0) + 19, 1, DIM)), 44, 'the line under the one page asked for', 0.3), atIn(two, 'miss', 0.4), 0.03), 'two pages and one query');
  // The query that the caption reads is the second of two, which the rule reads from 3.15 seconds on and has read at
  // 3.7: its ring closes in late in the step, at 3.6, and the word and its plural are rung in its row.
  assert.deepEqual([example(late.traced).text, pairOf(late.traced)], ['refund for my cards', { row: 1, word: 0, place: 0, there: 1 }]);
  assert.ok(within(closesOn(stepOf(late, 'stems'), GREEN, partBox(28, ROW(1) + 14, '', 'refund for my card'), 'the second query with the rule'), atIn(late, 'stems', 3.6), 0.03)
    && within(closesOn(stepOf(late, 'miss'), INK, partBox(28, ROW(1), '', 'refund'), 'refund in the second query'), atIn(late, 'miss', 2.9), 0.03)
    && within(closesOn(stepOf(late, 'both'), GREEN, partBox(28, ROW(1) + 14, '', 'refund'), 'refund in the second query with the rule'), atIn(late, 'both', 2.2), 0.03), 'a query read by the caption that comes late');
  // No word of the query is written otherwise on its page: nothing to ring as a word and its plural, and the caption
  // reads the first query, whose words the rule leaves as they are.
  assert.deepEqual([pairOf(none.traced), example(none.traced).text], [null, 'late delivery']);
  assert.ok(within(closesOn(stepOf(none, 'stems'), GREEN, partBox(28, ROW(0) + 14, '', 'late delivery'), 'the query with the rule'), atIn(none, 'stems', 2.35 + 0.05 + 0.4), 0.03), 'a query with no word written otherwise');
  // The word and its plural on the second page: deliveries in the query is delivery on the page policy, the sixth word there.
  assert.deepEqual(pairOf(policy.traced), { row: 0, word: 0, place: 1, there: 5 });
  assert.ok(within(closesOn(stepOf(policy, 'miss'), INK, partBox(28, ROW(0), '', 'deliveries'), 'deliveries in the query'), atIn(policy, 'miss', 2.9), 0.03)
    && within(closesOn(stepOf(policy, 'miss'), INK, partBox(110, PAGE_Y(1), 'our policy for a late ', 'delivery'), 'delivery on the page policy'), atIn(policy, 'miss', 3.3), 0.03)
    && within(closesOn(stepOf(policy, 'both'), GREEN, partBox(480, PAGE_Y(1), 'our policy for a late ', 'delivery'), 'delivery on the page policy with the rule'), atIn(policy, 'both', 2.6), 0.03), 'a word and its plural on a page other than the first');
  // A query of eleven words, longer than every page: its words come 0.4 / 10 seconds apart, so that the last of them
  // with the rule comes 0.4 seconds after the first; its right page has nine of its words as written, and the ring
  // under that page closes on the 9, one sign wide; card and cards are its tenth words.
  const nineWords = 'a b c d e f g h i card x'.split(' ');
  assert.ok(within(settlesOn(track(stepOf(nine, 'stems'), wordOf(nineWords, 10, 28, ROW(0) + 14)), ROW(0) + 14, 'the last word of a query of eleven words with the rule'), atIn(nine, 'stems', 2.35 + 0.4), 0.03)
    && within(closesOn(stepOf(nine, 'miss'), INK, partBox(COL(0), ROW(0), '', '9'), 'the nine words of the query on its page as written'), atIn(nine, 'miss', 0.7), 0.03)
    && within(closesOn(stepOf(nine, 'miss'), INK, partBox(28, ROW(0), 'a b c d e f g h i ', 'card'), 'card in the query'), atIn(nine, 'miss', 2.9), 0.03), 'a query longer than every page');
  // Twenty words on a page: they come 0.4 / 19 seconds apart, so that the page is in 0.8 seconds after its first word.
  assert.ok(within(settlesOn(track(stepOf(twenty, 'pages'), wordOf('a b c d e f g h i j k l m n o p q r s t'.split(' '), 19, 110, PAGE_Y(0))), PAGE_Y(0), 'the twentieth word'), atIn(twenty, 'pages', 0.45 + 0.4), 0.03), 'a page of twenty words');
  // The room at its edge: eleven words in a query, 0.04 seconds apart, so that the last query has its words with the
  // rule by 4.35 seconds into a step of 4.4; the word of forty letters loses its s and is rung as it comes.
  const lastWord = long.split(' ').length - 1;
  assert.ok(within(settlesOn(track(stepOf(wide, 'stems'), wordOf(long.split(' '), lastWord, 28, ROW(3) + 14)), ROW(3) + 14, 'the last word of the last query with the rule'), atIn(wide, 'stems', 2.35 + 1.2 + 0.04 * lastWord), 0.03)
    && within(closesOn(stepOf(wide, 'stems'), GREEN, partBox(480, PAGE_Y(1), '', `x${'e'.repeat(38)}`), 'the word of forty letters with the rule'), atIn(wide, 'stems', 0.45 + 0.4 + 0.4), 0.03), 'the room at its edge');
});
