// The lesson animation must replay the real functions: its trace is compared
// with the fixture the Python suite derives from solution.py and the practice
// files, its port of the functions is held against what Python gives for
// other inputs, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, plain, stem, stemmed, counted, best, told, joined, wordsSaid, findings, example, changed, columnX, rowY, X_NOTE, PAGES, GRID, ROOM, W, H, STEP_MS } from '../scenarios/match-a-word-and-its-plural-on-both-sides/visuals/pluralMatchModel.js';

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
const drawn = (seconds, of = scene) => { const out = recorder(); drawScene(out.ctx, of(seconds)); return out; };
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
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  written.length = 0;
  drawScene(ctx, scene(timeline.duration));
  assert.deepEqual([...calls].sort(), ['fillRect', 'fillText']);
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
  drawScene(faint.ctx, scene(5));
  assert.deepEqual([faint.clears, faint.written.length > 5 && faint.written.every((entry) => entry.alpha === 1)], [[[0, 0, BG, 1, 0]], true], 'a context that comes in faint is set right before the canvas is cleared');
  const picture = (seconds) => { const out = drawn(seconds); return JSON.stringify([out.written, out.rects]); };
  assert.equal(picture(timeline.duration), picture(timeline.duration + 60), 'the still picture is the frame the animation rests on');
});
