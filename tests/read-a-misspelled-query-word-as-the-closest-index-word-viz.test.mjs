// The lesson animation must replay the real functions: its trace is compared
// with the fixture the Python suite derives from solution.py and the practice
// files, its port of difflib with pairs that Python counted, its timeline
// must be a reading pace, and its scenes must stay consistent at every
// sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, wordsOf, indexOf, found, matching, howClose, closeMatches, closest, read, closestOnes, nine, several, two, joined, shown, tied, asked, short, xOf, yOf, X_NOTE, ROWS, W, H, STEP_MS }
  from '../scenarios/read-a-misspelled-query-word-as-the-closest-index-word/visuals/closestWordModel.js';

const from = (relative) => new URL(`../scenarios/read-a-misspelled-query-word-as-the-closest-index-word/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(from('searches.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(from('expected-trace.json'), 'utf8'));
const pairs = JSON.parse(fs.readFileSync(from('closeness.json'), 'utf8'));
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
      if (name === 'fillRect' && !(args[2] === W && args[3] === H)) rects.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.fillStyle, alpha: state.globalAlpha });
      return undefined;
    }),
    set: (target, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written, rects, clears };
}
const drawn = (seconds, of = scene) => { const out = recorder(); drawScene(out.ctx, of(seconds)); return out; };
// Places in the picture, worked out here. A block is 80 high and the first begins at 82: the search stands 14 down
// in its block, what shipped finds 34 down, and what the rule finds 54 down. The three closest words of a block
// stand 14, 32 and 50 down, their names ending at 470. A bar begins at 480 and is 320 long for a closeness of 1,
// so 0.60 stands at 672, 0.80 at 736, 0.83 at 747 and 0.93 at 779. The count of a word stands in a column at 814,
// past the end of the longest bar.
const QUERY_Y = [96, 176, 256], SHIPPED_Y = [116, 196, 276], RULE_Y = [136, 216, 296];
const CLOSE = [[['refund', 0.833333333], ['and', 0.444444444], ['card', 0.4]], [['password', 0.933333333], ['card', 0.545454545], ['order', 0.5]], [['order', 0.6], ['privacy', 0.5], ['pay', 0.5]]];
const END = [[747, 622, 608], [779, 655, 640], [672, 640, 640]];
const RULES = ['the rule: P1, refnud read as refund', 'the rule: P2, pasword read as password', 'the rule: no page, opera has no close word'];
const TITLE = '3 searches with a word that the index does not have: as shipped 0 find a page, and with the rule 2';
const SECOND = 'a search finds the pages that have every word of it; the longer a bar, the closer a word of the index is';
const HEADS = [['search', 28, DIM, 'left'], ['closest words', 470, DIM, 'right'], ['how close', 480, DIM, 'left']];
const BAR_LABEL = ['the bar, 0.80', 742, INK, 'left'];
const LOW = 'with a bar of 0.60: opera read as order, and its search finds P4';
const PRACTICE = 'practice: erport, and how close';
const PRACTICE_TIE = 'practice: two words that are equally close';
const SHIPPED_LINE = 'as shipped: 0 of 3 searches find a page, since a word that the index does not have is on no page';
const RULE_LINE = 'with the rule: 2 of 3 searches find a page; opera has no close word';
const PRACTICE_LINE = 'practice: as shipped erport is read as report; with the change the search asks: export or report';
const textsAt = (picture, y) => picture.written.filter((entry) => entry.y === y).map((entry) => [entry.text, entry.x, entry.color, entry.align]);
// The texts at the left of the blocks, and the texts and bars of the closest words.
const left = (picture) => picture.written.filter((entry) => entry.x === 28 && entry.y >= 90 && entry.y <= 300).map((entry) => [entry.text, entry.y, entry.color]);
const wantedLeft = (queries, shipped, rule) => [0, 1, 2].flatMap((block) => [...(block < queries ? [[data.searches[block], QUERY_Y[block], INK]] : []), ...(block < shipped ? [['as shipped: no page', SHIPPED_Y[block], RED]] : []), ...(block < rule ? [[RULES[block], RULE_Y[block], GREEN]] : [])]);
const closeTexts = (picture) => picture.written.filter((entry) => entry.x >= 400 && entry.y >= 90 && entry.y <= 300).map((entry) => [entry.text, entry.x, entry.y, entry.color, entry.align]);
const closeBars = (picture) => picture.rects.filter((rect) => rect.h === 8 && rect.y < 300).map((rect) => [rect.x, rect.y, rect.w, rect.h, rect.color]);
const colorOf = (block, place, marked) => (marked && place === 0 && block < 2 ? GREEN : DIM);
const wantedTexts = (blocks, marked) => CLOSE.slice(0, blocks).flatMap((close, block) => close.flatMap(([word, score], place) => [[word, 470, QUERY_Y[block] + 18 * place, colorOf(block, place, marked), 'right'],
  [score.toFixed(2), 814, QUERY_Y[block] + 18 * place, colorOf(block, place, marked), 'left']]));
const wantedBars = (blocks, marked) => CLOSE.slice(0, blocks).flatMap((close, block) => close.map(([word, score], place) => [480, QUERY_Y[block] + 18 * place - 8, END[block][place] - 480, 8, colorOf(block, place, marked)]));
const lines = (picture) => picture.rects.filter((rect) => rect.w === 1).map((rect) => [rect.x, rect.y, rect.w, rect.h, rect.color]);
const results = (picture) => picture.written.filter((entry) => entry.y > 376 && entry.y < 430);
// The two ends of a text at 0.6 em a character and a width of 1.1, as the audit of the figure text measures it.
const wideOf = (entry) => entry.text.length * 6.3 * 1.1 * (entry.y === 30 ? 13 / 10.5 : 1);
const rightOf = (entry) => (entry.align === 'center' ? entry.x + wideOf(entry) / 2 : (entry.align === 'right' ? entry.x : entry.x + wideOf(entry)));
const leftOf = (entry) => (entry.align === 'center' ? entry.x - wideOf(entry) / 2 : (entry.align === 'right' ? entry.x - wideOf(entry) : entry.x));
// No two texts of one line meet.
const meeting = (picture) => {
  const found_ = [];
  for (const y of new Set(picture.written.map((entry) => entry.y))) {
    const spans = picture.written.filter((entry) => entry.y === y).map((entry) => [leftOf(entry), rightOf(entry), entry.text]).sort((one, other_) => one[0] - other_[0]);
    for (let place = 1; place < spans.length; place += 1) if (spans[place][0] < spans[place - 1][1]) found_.push([y, spans[place - 1][2], spans[place][2]]);
  }
  return found_;
};
const other = (changed) => { const given = { ...data, ...changed }; const traced = buildTrace(given); const line = buildTimeline(traced); return { given, traced, line, words: line.beats.map((beat) => beat.caption).join(' '), of: (seconds) => sceneAt(line, traced, given, seconds) }; };
const named = (name, message) => (error) => error.name === name && (message === undefined || error.message === message);
const setsOf = (index) => Object.fromEntries([...index].map(([word, names]) => [word, [...names].sort()]));

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual([trace.pages, trace.words, trace.bar, trace.low, trace.searches.map((search) => search.query), trace.searches.map((search) => search.unknown), trace.searches.map((search) => search.read), trace.searches.map((search) => search.shipped),
    trace.searches.map((search) => search.words), trace.searches.map((search) => search.pages), trace.searches.map((search) => search.note), trace.searches.map((search) => search.close.map((one) => [one.word, one.close])), trace.searches.map((search) => search.low), trace.practice],
    [5, 24, 0.8, 0.6, ['refnud policy', 'pasword reset', 'delivery opera'], ['refnud', 'pasword', 'opera'], ['refund', 'password', null], [[], [], []], [['refund', 'policy'], ['password', 'reset'], ['delivery', 'opera']], [['P1'], ['P2'], []],
      ['refnud read as refund', 'pasword read as password', 'opera has no close word'], CLOSE,
      [{ read: 'refund', pages: ['P1'], note: 'refnud read as refund' }, { read: 'password', pages: ['P2'], note: 'pasword read as password' }, { read: 'order', pages: ['P4'], note: 'opera read as order' }],
      { word: 'erport', close: [{ word: 'report', close: 0.833333333 }, { word: 'export', close: 0.833333333 }], shipped: ['report'], answer: ['export', 'report'] }]);
  // The port of difflib, against what Python counted: 180 pairs of a word with a slip and a word of the index.
  assert.deepEqual([pairs.length, pairs.filter(([typed, against, score]) => howClose(typed, against) !== score), pairs.filter(([typed, against, score]) => howClose(against, typed) !== score).length > 5, pairs.filter(([typed, against, score]) => score >= 0.8).length > 50],
    [180, [], true, true], 'every pair has the count that Python gave it, among them pairs whose count differs with the way round');
  assert.deepEqual([howClose('refnud', 'refund'), howClose('pasword', 'password'), howClose('opera', 'order'), howClose('refund', 'refund'), howClose('abc', 'xyz'), howClose('', ''), howClose('', 'abc'), howClose('crad', 'card'), howClose('planet', 'plan'), howClose('cacel', 'archive'),
    howClose('archive', 'cacel'), howClose('bcde', 'abcd'), matching('refund', 'refnud'), matching('abcd', 'bcde'), matching('', 'abc'), matching('aaaa', 'aa'), matching('abxcd', 'abcd'), matching('tide', 'diet'), matching('diet', 'tide')],
    [10 / 12, 14 / 15, 0.6, 1, 0, 1, 0, 0.75, 0.8, 0.5, 4 / 12, 0.75, 5, 3, 0, 2, 4, 1, 2],
    'twice the letters that match, over the letters of both words: ten of twelve for refnud and refund; the letters that match are counted from the longest shared run outward, so tide and diet share one letter one way round, the first of tide and the last of diet, and two the other');
  assert.deepEqual([closeMatches('appel', ['ape', 'apple', 'peach', 'puppy'], 3, 0.6), closeMatches('appel', ['ape', 'apple', 'peach', 'puppy'], 1, 0.6), closeMatches('appel', ['ape', 'apple', 'peach', 'puppy'], 1, 0.9), closeMatches('appel', [], 3, 0.6),
    closeMatches('erport', ['export', 'report'], 2, 0.8), closeMatches('erport', ['report', 'export'], 2, 0.8), closeMatches('erport', ['export', 'report'], 1, 0.8), closeMatches('sile', ['size', 'sale', 'file'], 3, 0.7), closeMatches('planet', ['plan', 'page'], 3, 0.8),
    closeMatches('planet', ['plan', 'page'], 3, 0.81), closeMatches('opera', ['order', 'privacy', 'pay', 'for', 'refund'], 3, 0)],
    [['apple', 'ape'], ['apple'], [], [], ['report', 'export'], ['report', 'export'], ['report'], ['size', 'sale', 'file'], ['plan'], [], ['order', 'privacy', 'pay']],
    'as the example of the documentation has it; of words that are equally close the later in the alphabet comes first, whatever their order in the list; a word that is exactly as close as the cutoff is close enough');
  // The functions of the lesson, against what they must give, worked out another way.
  const index = indexOf(data.pages);
  assert.deepEqual([setsOf(index).policy, setsOf(index).order, setsOf(index).a, setsOf(index).delivery, [...index.keys()].slice(0, 6), index.size, setsOf(indexOf({})), setsOf(indexOf({ X: 'one two one', Y: '  two   three ' })), setsOf(indexOf({ X: '' })), wordsOf('  two   three '),
    wordsOf(''), wordsOf('one')],
    [['P1', 'P3'], ['P1', 'P4'], ['P1', 'P2', 'P5'], ['P4', 'P5'], ['refund', 'policy', 'for', 'a', 'canceled', 'order'], 24, {}, { one: ['X'], two: ['X', 'Y'], three: ['Y'] }, {}, ['two', 'three'], [], ['one']],
    'a word that stands twice on a page is on that page once, and blanks around and between words make no words');
  assert.deepEqual([found(index, ['policy']), found(index, ['refund', 'policy']), found(index, ['policy', 'refund']), found(index, ['order', 'card']), found(index, ['refnud', 'policy']), found(index, ['policy', 'refnud']), found(index, []), found(index, ['a']), found(index, ['a', 'a']),
    found(index, ['order', 'the', 'delivery', 'of']), found(new Map(), ['policy']), found(index, ['delivery']), found(indexOf({ B: 'x y', A: 'x y', C: 'x' }), ['x', 'y']), setsOf(index).policy],
    [['P1', 'P3'], ['P1'], ['P1'], [], [], [], [], ['P1', 'P2', 'P5'], ['P1', 'P2', 'P5'], ['P4'], [], ['P4', 'P5'], ['A', 'B'], ['P1', 'P3']], 'the pages that have every word, in order; a word that the index does not have is on no page, wherever it stands');
  assert.deepEqual([closest('refnud', index, 0.8), closest('pasword', index, 0.8), closest('opera', index, 0.8), closest('opera', index, 0.6), closest('opera', index, 0.61), closest('refund', index, 0.8), closest('refnud', new Map(), 0.8), closest('refnud', index, 0.84),
    closest('crad', index, 0.8), closest('crad', index, 0.75), closest('form', index, 0.8), read(index, 'refnud policy', 0.8), read(index, 'delivery opera', 0.8), read(index, 'delivery opera', 0.6), read(index, 'order policy', 0.8), read(index, '', 0.8),
    read(index, 'refnud pasword opera', 0.8), read(index, '  refnud   policy ', 0.8), read(index, 'the form', 0.8)],
    ['refund', 'password', null, 'order', null, 'refund', null, null, null, 'card', 'for', { words: ['refund', 'policy'], notes: ['refnud read as refund'] }, { words: ['delivery', 'opera'], notes: ['opera has no close word'] },
      { words: ['delivery', 'order'], notes: ['opera read as order'] }, { words: ['order', 'policy'], notes: [] }, { words: [], notes: [] }, { words: ['refund', 'password', 'opera'], notes: ['refnud read as refund', 'pasword read as password', 'opera has no close word'] },
      { words: ['refund', 'policy'], notes: ['refnud read as refund'] }, { words: ['the', 'for'], notes: ['form read as for'] }],
    'a word of the index is never changed, and every word that the index does not have gets a note; form, which the index does not have, is read as for');
  const next = seeded(1561);
  const POOL = Object.values(data.pages).concat(Object.values(data.practice.pages)).flatMap((text) => wordsOf(text));
  for (let round = 0; round < 200; round += 1) {
    const word = POOL[Math.floor(next() * POOL.length)];
    const place = Math.floor(next() * word.length);
    const typed = next() < 0.5 ? word.slice(0, place) + word.slice(place + 1) : `${word.slice(0, place)}x${word.slice(place)}`;
    const some = POOL.filter(() => next() < 0.5);
    const scores = some.map((against) => [howClose(typed, against), against]);
    const top = scores.reduce((best, one) => (one[0] > best[0] || (one[0] === best[0] && one[1] > best[1]) ? one : best), [-1, '']);
    for (const cutoff of [0.6, 0.8]) assert.deepEqual(closeMatches(typed, some, 1, cutoff), top[0] >= cutoff ? [top[1]] : [], `round ${round}: ${typed} at ${cutoff}`);
    assert.ok(scores.every(([score, against]) => score >= 0 && score <= 1 && score === 2 * matching(against, typed) / (typed.length + against.length)), `round ${round}`);
    const three = closeMatches(typed, some, 3, 0);
    assert.ok(three.length === Math.min(3, some.length) && three.every((against, at_) => at_ === 0 || howClose(typed, three[at_ - 1]) > howClose(typed, against) || (howClose(typed, three[at_ - 1]) === howClose(typed, against) && three[at_ - 1] >= against)), `round ${round}`);
  }
  const practiceIndex = indexOf(data.practice.pages);
  assert.deepEqual([closestOnes('erport', practiceIndex, 0.8, 'shipped'), closestOnes('erport', practiceIndex, 0.8, 'answer'), closestOnes('ordr', practiceIndex, 0.8, 'answer'), closestOnes('ordr', practiceIndex, 0.8, 'shipped'), closestOnes('delivry', practiceIndex, 0.8, 'answer'),
    closestOnes('opera', practiceIndex, 0.8, 'answer'), closestOnes('opera', practiceIndex, 0.8, 'shipped'), closestOnes('erport', practiceIndex, 0.9, 'answer'), closestOnes('erport', new Map(), 0.8, 'answer'),
    closestOnes('sile', indexOf({ X: 'size', Y: 'sale', Z: 'file' }), 0.7, 'answer'), closestOnes('sile', indexOf({ X: 'size', Y: 'sale', Z: 'file' }), 0.7, 'shipped'), howClose('ordr', 'order'), howClose('ordr', 'orders')],
    [['report'], ['export', 'report'], ['order'], ['order'], ['delivery'], [], [], [], [], ['sale', 'size'], ['size'], 8 / 9, 0.8],
    'as the file ships, the closest word alone; in the answer both of two equally close words, in the order of the alphabet, and one word when it is closer than the next');
  assert.deepEqual([[0.123456789012, 5 / 6, 12.3456789012, 0.000123456789012, 0.30000000000000004].map(nine), [0.8333333, 0.6, 0.545454545, 1, 0].map(two), several(1, 'search', 'searches'), several(0, 'search', 'searches'), several(3, 'search', 'searches'), joined([]), joined(['a']),
    joined(['a', 'b']), joined(['a', 'b', 'c']), shown([]), shown(['P1']), shown(['P1', 'P3']), short('x'.repeat(52)), short('x'.repeat(53)), short(`${'x'.repeat(48)} yz and more`), [0, 0.6, 0.8, 5 / 6, 14 / 15, 0.545454545, 1].map(xOf), [yOf(0, 14), yOf(1, 34), yOf(2, 54), yOf(2, 50)], X_NOTE, ROWS],
    [[0.123456789, 0.833333333, 12.3456789, 0.000123456789, 0.3], ['0.83', '0.60', '0.55', '1.00', '0.00'], '1 search', '0 searches', '3 searches', '', 'a', 'a and b', 'a, b and c', 'no page', 'P1', 'P1 P3', 'x'.repeat(52), `${'x'.repeat(49)}...`, `${'x'.repeat(48)}...`,
      [480, 672, 736, 747, 779, 655, 800], [96, 196, 296, 292], 28,
      { room: 3, head: 78, first: 82, pitch: 80, query: 14, shipped: 34, rule: 54, letters: 52, each: 18, label: 470, from: 480, full: 320, count: 814, high: 8, top: 84, foot: 364, note: 322, practice: 342 }]);
  assert.deepEqual([CLOSE.map((close) => close.map(([word, score]) => Math.round(480 + 320 * score))), 480 + 320 < 814, 814 + 4 * 6.3 * 1.1 < W], [END, true, true], 'where every bar of the lesson ends; the counts stand past the end of a bar of a closeness of 1, inside the picture');
  // Inputs that the picture refuses, each with the name of its error.
  for (const [changed, name, message] of [[{ searches: [] }, 'ValueError', 'one to 3 searches'], [{ searches: ['refnud policy', 'pasword reset', 'delivery opera', 'polcy'] }, 'ValueError', 'one to 3 searches'],
    [{ searches: ['refnud pasword'] }, 'AssertionError', 'the picture shows one word that the index does not have for each search'], [{ searches: ['refund policy'] }, 'AssertionError', 'the picture shows one word that the index does not have for each search'],
    [{ searches: ['refnud policy', ''] }, 'AssertionError', undefined]]) assert.throws(() => buildTrace({ ...data, ...changed }), named(name, message), JSON.stringify(changed));

  // Other inputs, on which the words fall another way.
  const one = other({ searches: ['refnud policy'] }), allRead = other({ searches: ['refnud policy', 'pasword reset'] }), noneRead = other({ searches: ['delivery opera', 'weather policy'] }), severalPages = other({ searches: ['polcy'] }),
    highBar = other({ bar: 0.95 }), lowSame = other({ low: 0.8 }), lowBar = other({ bar: 0.6, low: 0.5 }), longQuery = other({ searches: ['refnud policy for a canceled order and your data from the login page'] }),
    practiceOne = other({ practice: { ...data.practice, word: 'delivry' } }), practiceNone = other({ practice: { ...data.practice, word: 'opera' } }), practiceNotTied = other({ practice: { ...data.practice, word: 'ordr' } }),
    odd = other({ pages: { P1: 'constructor toString refund', P2: '__proto__ policy' }, searches: ['refnud constructor', 'toStrin policy', '__proto__ hasOwnProperty'] }), lowAbove = other({ bar: 0.6, low: 0.9 }),
    asym = other({ pages: { P1: 'archive cancel' }, searches: ['cacel archive'] }),
    manyPages = other({ pages: Object.fromEntries(Array.from({ length: 9 }, (unused, number) => [`P${number + 1}`, `policy note${number + 1}`])), searches: ['polcy'] });
  const end = (given) => drawn(999, given.of);
  const title = (given) => end(given).written[0].text;
  const told = (given) => results(end(given)).map((entry) => entry.text);
  assert.deepEqual([one.words.includes('The search has one word that the index does not have: refnud.'), one.words.includes('so the search finds no page.'), one.words.includes('With the rule 1 of the 1 search finds a page.'),
    one.words.includes('With a bar of 0.60, which is the bar of get_close_matches when none is given, every word is read here as it is with the bar of 0.80.'), title(one), told(one).slice(0, 2), textsAt(end(one), 322)[0][0], left(end(one)), lines(end(one)),
    textsAt(end(one), 148), [one.of(999).queries, one.of(999).shipped, one.of(999).close, one.of(999).rule]],
    [true, true, true, true, '1 search with a word that the index does not have: as shipped 0 find a page, and with the rule 1', ['as shipped: 0 of 1 search finds a page, since a word that the index does not have is on no page', 'with the rule: 1 of 1 search finds a page'],
      'with a bar of 0.60 every word is read as it is with the bar of 0.80', [['refnud policy', 96, INK], ['as shipped: no page', 116, RED], ['the rule: P1, refnud read as refund', 136, GREEN]], [[736, 84, 1, 280, INK], [672, 84, 1, 52, DIM]],
      [['0.60', 672, DIM, 'center']], [1, 1, 1, 1]],
    'one search: words in the singular, one block, and the line of the lower bar ends at the foot of that block, with its number under it');
  assert.deepEqual([allRead.words.includes('Each of 2 searches has one word that the index does not have: refnud and pasword.'), allRead.words.includes('So refnud is read as refund and pasword is read as password.'), allRead.words.includes('under the bar'),
    allRead.words.includes('With the rule 2 of the 2 searches find a page.'), allRead.words.includes('stay'), told(allRead)[1], noneRead.words.includes('Here no word is that close. For opera the closest word is order, at 0.60, which is under the bar. For weather the closest word is the, at 0.60, which is under the bar.'),
    noneRead.words.includes('With the rule 0 of the 2 searches find a page. opera and weather stay as typed, and their searches find no page: a help center that has nothing about a word should say so.'),
    noneRead.words.includes('opera is read as order and its search finds P4; weather is read as the and its search finds no page. A lower bar reads more words, whether they were meant or not.'), told(noneRead)[1], textsAt(end(noneRead), 322)[0][0],
    closeTexts(end(noneRead)).filter((entry) => entry[3] === GREEN).length, title(noneRead)],
    [true, true, false, true, false, 'with the rule: 2 of 2 searches find a page', true, true, true, 'with the rule: 0 of 2 searches find a page; opera and weather have no close word',
      'with a bar of 0.60: opera read as order, and its search finds P4; 1 more word is read in another way too', 0, '2 searches with a word that the index does not have: as shipped 0 find a page, and with the rule 0'],
    'when every word is read, nothing is said about words under the bar; when none is, no bar turns green and both words stay as typed');
  assert.deepEqual([severalPages.traced.searches[0].pages, left(end(severalPages))[2], severalPages.words.includes('the closest to polcy is policy, at 0.91.'), highBar.words.includes('at least as close as the bar of 0.95. Here no word is that close. For refnud the closest word is refund, at 0.83, which is under the bar.'),
    highBar.words.includes('refnud, pasword and opera stay as typed, and their searches find no page'), textsAt(end(highBar), 322)[0][0], lines(end(highBar))[0], textsAt(end(highBar), 78)[3], told(highBar)[1], lowSame.words.includes('With a bar of 0.80, every word is read here as it is with the bar of 0.80.'),
    lowSame.words.includes('get_close_matches'), lowBar.words.includes('So refnud is read as refund, pasword is read as password and opera is read as order.'), lowBar.words.includes('With the rule 3 of the 3 searches find a page.'),
    lowBar.words.includes('With a bar of 0.50, every word is read here as it is with the bar of 0.60.'), closeTexts(end(lowBar)).filter((entry) => entry[3] === GREEN).map((entry) => entry[0]), lines(end(lowBar)), textsAt(end(lowBar), 308),
    lowAbove.words.includes('With a bar of 0.90, refnud is read as no word and its search finds no page; opera is read as no word and its search finds no page.'), textsAt(end(lowAbove), 322)[0][0], lowAbove.words.includes('A lower bar'), lowAbove.traced.searches.map((search) => search.read)],
    [['P1', 'P3'], ['the rule: P1 P3, polcy read as policy', 136, GREEN], true, true, true, 'with a bar of 0.60: refnud read as refund, and its search finds P1; 2 more words are read in another way too', [784, 84, 1, 280, INK], ['the bar, 0.95', 790, INK, 'left'],
      'with the rule: 0 of 3 searches find a page; refnud, pasword and opera have no close word', true, false, true, true, true, ['refund', '0.83', 'password', '0.93', 'order', '0.60'], [[672, 84, 1, 280, INK], [640, 84, 1, 212, DIM]], [['0.50', 640, DIM, 'center']],
      true, 'with a bar of 0.90: refnud has no close word, and its search finds no page; 1 more word is read in another way too', false, ['refund', 'password', 'order']],
    'a search can find several pages; with a bar of 0.95 no word is close enough, and the lower bar reads all three; a lower bar that is not 0.60 is not said to be that of get_close_matches; with a bar of 0.60 order is green too');
  assert.deepEqual([asym.traced.searches[0].close.map((one) => [one.word, one.close]), howClose('archive', 'cacel') === 0.5, asym.traced.searches[0].pages, manyPages.traced.searches[0].pages.length, left(end(manyPages))[2], left(end(manyPages))[2][0].length,
    longQuery.words.includes('stays as typed'), longQuery.words.includes('under the bar'), longQuery.words.includes('So refnud is read as refund.')],
    [[['cancel', 0.909090909], ['archive', 0.5]], false, ['P1'], 9, ['the rule: P1 P2 P3 P4 P5 P6 P7 P8 P9, polcy read...', 136, GREEN], 51, false, false, true],
    'the count of a close word is taken the way round that the search has it: archive is 0.50 from cacel and a third the other way; a result of the rule that is too long is cut; and a word that is read is not said to stay as typed when its search finds no page');
  assert.deepEqual([left(end(longQuery))[0], left(end(longQuery))[2], longQuery.traced.searches[0].pages, longQuery.words.includes('With the rule 0 of the 1 search find a page.'), practiceOne.traced.practice, practiceOne.words.includes('Practice variation: delivry has one closest word, delivery. As the file ships, it is read as delivery and nothing is said. With the change, it is read as delivery too.'),
    told(practiceOne)[2], textsAt(end(practiceOne), 364)[0][0], textsAt(end(practiceOne), 342).map((entry) => entry[0]), textsAt(end(practiceOne), 360), practiceNone.words.includes('Practice variation: opera has no close word. As the file ships, it has no close word. With the change, it has no close word.'),
    told(practiceNone)[2], textsAt(end(practiceNone), 364)[0][0], textsAt(end(practiceNone), 342).length, practiceNotTied.words.includes('Practice variation: ordr has one closest word, order. As the file ships, it is read as order and nothing is said. With the change, it is read as order too.'),
    textsAt(end(practiceNotTied), 364)[0][0], textsAt(end(practiceNotTied), 360).map((entry) => entry[0]), [tied(trace.practice), tied(practiceOne.traced.practice), tied(practiceNone.traced.practice), tied(practiceNotTied.traced.practice)],
    [asked(trace.practice), asked(practiceOne.traced.practice), asked(practiceNone.traced.practice)]],
    [['refnud policy for a canceled order and your data...', 96, INK], ['the rule: no page, refnud read as refund', 136, GREEN], [], true, { word: 'delivry', close: [{ word: 'delivery', close: 0.933333333 }], shipped: ['delivery'], answer: ['delivery'] }, true,
      'practice: as shipped delivry is read as delivery; with the change it is read as delivery too', 'practice: one word that is closest', ['practice: delivry, and how close', 'delivery', '0.93'], [], true,
      'practice: as shipped opera has no close word; with the change it has no close word', 'practice: no word that is close enough', 1, true, 'practice: one word that is closest', ['orders', '0.80'], [true, false, false, false],
      ['the search asks: export or report', 'it is read as delivery too', 'it has no close word']],
    'a long search is cut in the picture; a practice word with one closest word, with none, and with two that are not equally close each have their own words');
  assert.deepEqual([odd.traced.words, odd.traced.searches.map((search) => [search.unknown, search.read, search.pages]), setsOf(indexOf(odd.given.pages)).constructor, [...indexOf(odd.given.pages).keys()], left(end(odd))[8]],
    [5, [['refnud', 'refund', ['P1']], ['toStrin', 'toString', []], ['hasOwnProperty', null, []]], ['P1'], ['constructor', 'toString', 'refund', '__proto__', 'policy'], ['the rule: no page, hasOwnProperty has no close word', 296, GREEN]],
    'words with the names of things that every object has are words like any other');
  for (const given of [one, allRead, noneRead, severalPages, highBar, lowSame, lowBar, longQuery, practiceOne, practiceNone, practiceNotTied, odd, lowAbove, asym, manyPages]) {
    assert.ok(end(given).written.every((entry) => rightOf(entry) <= W && leftOf(entry) >= 0), 'every text of every other input is inside the picture');
    assert.deepEqual(meeting(end(given)), [], 'no two texts of a line meet');
    for (const beat of given.line.beats) assert.ok(/^[A-Z0-9]/.test(beat.caption) && beat.caption.endsWith('.'), beat.caption);
  }
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['start', 'shipped', 'close', 'bar', 'rule', 'low', 'practice']);
  assert.deepEqual([timeline.markers, timeline.duration], [timeline.beats.map((beat) => beat.start), timeline.beats.reduce((sum, beat) => sum + beat.duration, 0)], 'a marker at the start of every beat, the first at zero, and no time after the last beat');
  assert.equal(timeline.markers[0], 0);
});

test('captions state the measured results, in the numbers the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['A search finds the pages that have every word of it. The index has 24 words from 5 pages. Each of 3 searches has one word that the index does not have: refnud, pasword and opera.',
    'What shipped looked each word up as it was typed. A word that the index does not have is on no page, so none of the 3 searches finds a page.',
    'For such a word, difflib counts how close every word of the index is: twice the letters that match, over the letters of both words. The 3 closest are shown as bars, and the closest to refnud is refund, at 0.83.',
    'The rule reads the word as the closest word of the index if that one is at least as close as the bar of 0.80. So refnud is read as refund and pasword is read as password. For opera the closest word is order, at 0.60, which is under the bar.',
    'With the rule 2 of the 3 searches find a page. opera stays as typed, and its search finds no page: a help center that has nothing about a word should say so.',
    'With a bar of 0.60, which is the bar of get_close_matches when none is given, opera is read as order and its search finds P4. A lower bar reads more words, whether they were meant or not.',
    'Practice variation: erport is as close to export as to report, 0.83 each. As the file ships, it is read as report and nothing is said. With the change, the search asks: export or report.']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  assert.deepEqual(timeline.beats.map((beat) => beat.caption.length > 60), Array(7).fill(true));
  const line = (search, pages, note) => `  ${search.query.padEnd(16)}${shown(pages).padEnd(9)}${note}`.trimEnd();
  for (const printed of ['5 pages, 24 words in the index, and 3 searches; a search finds the pages that have every word of it\n\nas shipped, a word is looked up as it was typed\n  refnud policy   no page\n  pasword reset   no page\n  delivery opera  no page\n',
    'with the rule, a word that the index does not have is read as the closest word in it\n  refnud policy   P1       refnud read as refund\n  pasword reset   P2       pasword read as password\n  delivery opera  no page  opera has no close word\n',
    '  how close: refnud and refund 0.83, opera and order 0.60, and the bar is 0.80\n  with a bar of 0.60, opera read as order, and the search finds P4\nOK\n',
    `${trace.pages} pages, ${trace.words} words in the index, and ${trace.searches.length} searches; a search finds the pages that have every word of it\n`, `${trace.searches.map((search) => `${line(search, search.shipped, '')}\n`).join('')}with the rule`,
    `${trace.searches.map((search) => `${line(search, search.pages, search.note)}\n`).join('')}  how close: ${trace.searches[0].unknown} and ${trace.searches[0].close[0].word} ${two(trace.searches[0].close[0].close)}, ${trace.searches[2].unknown} and ${
      trace.searches[2].close[0].word} ${two(trace.searches[2].close[0].close)}, and the bar is ${two(trace.bar)}\n  with a bar of ${two(trace.low)}, ${trace.searches[2].low.note}, and the search finds ${shown(trace.searches[2].low.pages)}\nOK\n`])
    assert.ok(output.includes(printed), printed);
  assert.equal(practiceOutput, '4 pages; the search asks when two words of the index are equally close to a word that it does not have\n  erport orders   no page  erport could be export or report\n  ordr delivry    P4       ordr read as order, delivry read as delivery\n'
    + '  delivery opera  no page  opera has no close word\nOK\n');
  assert.ok(practiceOutput.includes(`${trace.practice.word} could be ${trace.practice.answer.join(' or ')}\n`) && practiceOutput.startsWith(`${Object.keys(data.practice.pages).length} pages;`));
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('as shipped each of the three searches finds no page, in red', () => {
  const early = drawn(0.1);
  assert.deepEqual([early.written.filter((entry) => entry.y < 60).map((entry) => [entry.text, entry.x, entry.y, entry.color]), textsAt(early, 78), left(early), closeTexts(early), early.rects.filter((rect) => rect.y < 440).length, early.written.filter((entry) => entry.y > 300 && entry.y < 430).length],
    [[[TITLE, 28, 30, INK], [SECOND, 28, 50, DIM]], HEADS, [], [], 0, 0], 'at first the heading and three heads are there, and no search');
  const some = drawn(1.3);
  assert.deepEqual([scene(1.3).queries, left(some), [scene(0.35).queries, scene(0.45).queries, scene(1.9).queries, scene(4.3).queries]], [2, wantedLeft(2, 0, 0), [0, 1, 3, 3]], 'the searches come one after another');
  const shipping = drawn(at('shipped', 1.3));
  assert.deepEqual([scene(at('shipped', 1.3)).shipped, left(shipping), [scene(at('shipped', 0.35)).shipped, scene(at('shipped', 0.45)).shipped, scene(at('shipped', 1.9)).shipped], results(shipping).length], [2, wantedLeft(3, 2, 0), [0, 1, 3], 0],
    'under each search what shipped finds: no page');
  const fading = results(drawn(at('shipped', 3.05)));
  assert.deepEqual([fading.length, Math.round(fading[0].alpha * 100)], [1, 50], 'a result fades in: half there in the middle of its half second');
  const shipped = drawn(endOf('shipped'));
  assert.deepEqual([left(shipped), results(shipped).map((entry) => [entry.text, entry.x, entry.y, entry.color]), closeTexts(shipped), lines(shipped)], [wantedLeft(3, 3, 0), [[SHIPPED_LINE, 28, 386, RED]], [], []]);
  assert.deepEqual([28 + 52 * 6.3 * 1.1 < 470 - 8 * 6.3 * 1.1, 470 < 480, 814 > 480 + 320 && 814 + 4 * 6.3 * 1.1 < W, 82 + 80 * 2 + 54, 96 + 18 * 2 < 176 - 8, 292 + 3 < 308 - 8, 308 + 3 < 322 - 8, 322 + 3 < 342 - 8, 742 + 13 * 6.3 * 1.1 < W, 672 - 2 * 6.3 * 1.1 > 480 + 9 * 6.3 * 1.1,
    28 + 44 * 6.3 * 1.1 < 470 - 6 * 6.3 * 1.1],
    [true, true, true, 296, true, true, true, true, true, true, true],
    'a text of 52 letters at the left ends before the longest name of a close word begins; the column of the counts begins past the end of the longest bar and ends inside the picture; the three close words of a block end above the next block; and the practice lines end before the names beside them');
});

test('bars show how close the three closest words of the index are, and the two that reach the bar of 0.80 turn green', () => {
  const some = drawn(at('close', 1.3));
  assert.deepEqual([scene(at('close', 1.3)).close, closeTexts(some), closeBars(some), [scene(at('close', 0.35)).close, scene(at('close', 0.45)).close, scene(at('close', 1.9)).close], lines(some)], [2, wantedTexts(2, false), wantedBars(2, false), [0, 1, 3], []],
    'for one search after another the three closest words come, each with a bar and its count, all in grey');
  const close = drawn(endOf('close'));
  assert.deepEqual([closeTexts(close), closeBars(close), closeBars(close).map((rect) => rect[2]), textsAt(close, 78)], [wantedTexts(3, false), wantedBars(3, false), [267, 142, 128, 299, 175, 160, 192, 160, 160], HEADS],
    'the bar of refund is 267 long and that of password 299, where 256 is the bar of the rule; order, the closest word to opera, has 192');
  const marked = drawn(at('bar', 0.45));
  assert.deepEqual([lines(marked), textsAt(marked, 78), closeTexts(marked), closeBars(marked), lines(drawn(at('bar', 0.35))), textsAt(drawn(at('bar', 0.35)), 78), closeBars(marked).filter((rect) => rect[4] === GREEN).map((rect) => rect[2]),
    closeBars(marked).filter((rect) => rect[2] >= 256).length],
    [[[736, 84, 1, 280, INK]], [...HEADS, BAR_LABEL], wantedTexts(3, true), wantedBars(3, true), [], HEADS, [267, 299], 2], 'a line at 0.80, from the top of the first block to the foot of the practice variation; the two bars that reach it turn green, with their words and counts');
  const rule = drawn(endOf('rule'));
  assert.deepEqual([left(rule), left(drawn(at('rule', 1.3))), results(rule).map((entry) => [entry.text, entry.x, entry.y, entry.color]), Math.round(results(drawn(at('rule', 3.05)))[1].alpha * 100), [scene(at('rule', 0.35)).rule, scene(at('rule', 0.45)).rule, scene(at('rule', 1.9)).rule],
    textsAt(rule, 322)],
    [wantedLeft(3, 3, 3), wantedLeft(3, 3, 2), [[SHIPPED_LINE, 28, 386, RED], [RULE_LINE, 28, 404, GREEN]], 50, [0, 1, 3], []], 'under each search what the rule finds: P1, P2, and no page for the word that has no close word');
  const low = drawn(endOf('low'));
  assert.deepEqual([lines(low), textsAt(low, 308), textsAt(low, 322), lines(drawn(at('low', 0.35))), drawn(at('low', 0.65)).rects.filter((rect) => rect.x === 672).map((rect) => Math.round(rect.alpha * 100)),
    drawn(at('low', 0.65)).written.filter((entry) => entry.y === 308 || entry.y === 322).map((entry) => Math.round(entry.alpha * 100)), textsAt(low, 342)],
    [[[736, 84, 1, 280, INK], [672, 84, 1, 212, DIM]], [['0.60', 672, DIM, 'center']], [[LOW, 28, INK, 'left']], [[736, 84, 1, 280, INK]], [50], [50, 50], []],
    'a second line at 0.60, down to the foot of the last block, with its number under it: the bar of order ends exactly on it');
});

test('the practice variation has two lines, the two equally close words with their bars in amber, and a result', () => {
  const practice = drawn(endOf('practice'));
  const amber = practice.written.filter((entry) => entry.color === AMBER && entry.y < 380).map((entry) => [entry.text, entry.x, entry.y, entry.align]);
  assert.deepEqual([amber, practice.rects.filter((rect) => rect.color === AMBER && rect.y < 440).map((rect) => [rect.x, rect.y, rect.w, rect.h]), results(practice).map((entry) => [entry.text, entry.color])[2], results(drawn(at('practice', 2.4))).length,
    drawn(at('practice', 0.35)).written.filter((entry) => entry.color === AMBER).length, drawn(at('practice', 0.35)).rects.filter((rect) => rect.color === AMBER && rect.y < 440).length,
    drawn(at('practice', 0.65)).written.filter((entry) => entry.color === AMBER).map((entry) => Math.round(entry.alpha * 100)), drawn(at('practice', 0.65)).rects.filter((rect) => rect.color === AMBER && rect.y < 440).map((rect) => Math.round(rect.alpha * 100)),
    Math.round(results(drawn(at('practice', 2.85)))[2].alpha * 100)],
    [[[PRACTICE, 28, 342, 'left'], [PRACTICE_TIE, 28, 364, 'left'], ['report', 470, 342, 'right'], ['0.83', 814, 342, 'left'], ['export', 470, 360, 'right'], ['0.83', 814, 360, 'left']], [[480, 334, 267, 8], [480, 352, 267, 8]], [PRACTICE_LINE, AMBER], 2, 0, 0,
      [50, 50, 50, 50, 50, 50], [50, 50], 50],
    'report and export have bars of one length, 267, past the line of the bar: the two words are equally close');
});

test('the steps come in order: the searches, what shipped finds, the closest words, the bar, what the rule finds, a lower bar, and the practice variation', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where_ = `at ${t.toFixed(2)}`;
    assert.ok([now.queries, now.shipped, now.close, now.rule].every((value) => Number.isInteger(value) && value >= 0 && value <= 3) && (now.bar === true || now.bar === false), where_);
    assert.ok([now.shippedLine, now.ruleLine, now.low, now.practice, now.practiceLine].every((value) => value >= 0 && value <= 1), where_);
    if (now.shipped > 0) assert.equal(now.queries, 3, where_);
    if (now.shippedLine > 0) assert.equal(now.shipped, 3, where_);
    if (now.close > 0) assert.equal(now.shippedLine, 1, where_);
    if (now.bar) assert.equal(now.close, 3, where_);
    if (now.rule > 0) assert.equal(now.bar, true, where_);
    if (now.ruleLine > 0) assert.equal(now.rule, 3, where_);
    if (now.low > 0) assert.equal(now.ruleLine, 1, where_);
    if (now.practice > 0) assert.equal(now.low, 1, where_);
    if (now.practiceLine > 0) assert.equal(now.practice, 1, where_);
  }
  // Each part comes at its moment and not before: a little before it is not there, and a little after it is.
  for (const [kind, from_, field] of [['start', 0.4, 'queries'], ['shipped', 0.4, 'shipped'], ['shipped', 2.8, 'shippedLine'], ['close', 0.4, 'close'], ['bar', 0.4, 'bar'], ['rule', 0.4, 'rule'], ['rule', 2.8, 'ruleLine'], ['low', 0.4, 'low'], ['practice', 0.4, 'practice'],
    ['practice', 2.6, 'practiceLine']]) {
    assert.deepEqual([Number(scene(at(kind, from_ - 0.05))[field]) > 0, Number(scene(at(kind, from_ + 0.05))[field]) > 0], [false, true], field);
  }
  assert.deepEqual([scene(1.3).queries, scene(at('shipped', 1.3)).shipped, scene(at('close', 1.3)).close, scene(at('rule', 1.3)).rule], [2, 2, 2, 2], 'the searches, the results and the closest words come at an even pace');
  // At every moment the picture agrees with itself: the heads, the blocks, the bars, the lines, and each line of text.
  for (let t = 0; t <= timeline.duration; t += 0.1) {
    const picture = drawn(t);
    const now = scene(t);
    const where_ = `at ${t.toFixed(1)}`;
    assert.deepEqual([textsAt(picture, 78), left(picture), closeTexts(picture).filter((entry) => entry[2] !== 308), closeBars(picture), lines(picture)],
      [[...HEADS, ...(now.bar ? [BAR_LABEL] : [])], wantedLeft(now.queries, now.shipped, now.rule), wantedTexts(now.close, now.bar), wantedBars(now.close, now.bar), [...(now.bar ? [[736, 84, 1, 280, INK]] : []), ...(now.low > 0 ? [[672, 84, 1, 212, DIM]] : [])]], where_);
    assert.deepEqual([textsAt(picture, 308).length, textsAt(picture, 322).length, picture.written.filter((entry) => entry.color === AMBER && entry.y < 380).length, picture.rects.filter((rect) => rect.color === AMBER && rect.y < 440).length, results(picture).map((entry) => entry.y)],
      [now.low > 0 ? 1 : 0, now.low > 0 ? 1 : 0, now.practice > 0 ? 6 : 0, now.practice > 0 ? 2 : 0, [...(now.shippedLine > 0 ? [386] : []), ...(now.ruleLine > 0 ? [404] : []), ...(now.practiceLine > 0 ? [422] : [])]], where_);
    assert.deepEqual([picture.rects.filter((rect) => rect.y < 440).length, picture.written.length],
      [(now.bar ? 1 : 0) + (now.low > 0 ? 1 : 0) + 3 * now.close + (now.practice > 0 ? 2 : 0),
        2 + 3 + (now.bar ? 1 : 0) + (now.low > 0 ? 2 : 0) + now.queries + now.shipped + now.rule + 6 * now.close + (now.practice > 0 ? 6 : 0) + results(picture).length + 4], where_);
    assert.ok(picture.written.every((entry) => rightOf(entry) <= W && leftOf(entry) >= 0), where_);
    assert.deepEqual(meeting(picture), [], where_);
    assert.ok(picture.written.filter((entry) => entry.y === 451 || entry.y < 300).every((entry) => entry.alpha === 1) && picture.rects.filter((rect) => rect.h === 8 && rect.y < 300).every((rect) => rect.alpha === 1), `what does not fade in is drawn in full, ${where_}`);
  }
});

test('the final scene holds the three searches with what each way finds, the bars of the closest words, the two lines, the practice variation, and the three results, and drawScene runs against a bare 2D context at sampled moments', () => {
  const end = scene(timeline.duration);
  assert.deepEqual([end.finished, scene(timeline.duration - 0.01).finished, end.t, scene(-5).t, scene(999).t, end.beat, end.beatIndex, scene(0).beat, scene(0).beatIndex, end.caption === timeline.beats[6].caption, end.trace === trace],
    [true, false, timeline.duration, 0, timeline.duration, 'practice', 6, 'start', 0, true, true]);
  assert.deepEqual([kinds.map((kind) => scene(beatOf(kind).start).beat), kinds.map((kind) => scene(beatOf(kind).start).caption === beatOf(kind).caption), W, H, STEP_MS], [kinds, Array(7).fill(true), 900, 486, 50], 'a beat is on from its first moment, with its own caption');
  const fields = (now) => [now.queries, now.shipped, now.shippedLine, now.close, now.bar, now.rule, now.ruleLine, now.low, now.practice, now.practiceLine];
  assert.deepEqual(fields(end), [3, 3, 1, 3, true, 3, 1, 1, 1, 1]);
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
  for (const text of [TITLE, SECOND, 'search', 'closest words', 'how close', 'the bar, 0.80', '0.60', ...data.searches, 'as shipped: no page', ...RULES, 'refund', 'password', 'order', '0.83', '0.93', LOW, PRACTICE, PRACTICE_TIE, 'report', 'export', SHIPPED_LINE, RULE_LINE,
    PRACTICE_LINE, 'how close a word of the index is', 'as shipped', 'at least as close as the bar', 'practice'])
    assert.ok(said.includes(text), text);
  assert.deepEqual(written.filter((entry) => entry.y > 376 && entry.y < 430).map((entry) => [entry.color, entry.x, entry.y]), [[RED, X_NOTE, 386], [GREEN, X_NOTE, 404], [AMBER, X_NOTE, 422]]);
  const last = drawn(timeline.duration);
  // Every text of the last frame: the heading and the line under it, three heads and the name of the bar, the number of the lower bar, three texts at the left and six beside the bars for each of three searches, what a lower bar would do, two lines and four texts of the
  // practice variation, three results, and four labels of the key. Every box: two lines, nine bars, the two bars of the practice variation, and the four of the key.
  assert.deepEqual([last.written.length, 2 + 3 + 1 + 1 + 27 + 1 + 6 + 3 + 4, last.rects.length, 2 + 9 + 2 + 4], [48, 48, 17, 17]);
  assert.deepEqual([textsAt(last, 78), left(last), closeTexts(last).filter((entry) => entry[2] !== 308), closeBars(last), lines(last), textsAt(last, 308), textsAt(last, 322)],
    [[...HEADS, BAR_LABEL], wantedLeft(3, 3, 3), wantedTexts(3, true), wantedBars(3, true), [[736, 84, 1, 280, INK], [672, 84, 1, 212, DIM]], [['0.60', 672, DIM, 'center']], [[LOW, 28, INK, 'left']]]);
  assert.deepEqual([last.rects.filter((rect) => rect.y > 440).map((rect) => [rect.x, rect.y, rect.w, rect.h, rect.color]), last.written.filter((entry) => entry.y === 451).map((entry) => [entry.text, entry.x, entry.color, entry.align])],
    [[[30, 443, 18, 8, DIM], [300, 446, 18, 2, RED], [430, 443, 18, 8, GREEN], [778, 446, 18, 2, AMBER]],
      [['how close a word of the index is', 54, DIM, 'left'], ['as shipped', 325, DIM, 'left'], ['at least as close as the bar', 455, DIM, 'left'], ['practice', 803, DIM, 'left']]], 'the key');
  assert.deepEqual([last.written.filter((entry) => entry.y < 60).map((entry) => [entry.x, entry.y, entry.color]), last.written.every((entry) => entry.alpha === 1), last.rects.every((rect) => rect.alpha === 1), 803 + 8 * 6.3 * 1.1 < W, 455 + 28 * 6.3 * 1.1 < 778, 325 + 10 * 6.3 * 1.1 < 430,
    54 + 32 * 6.3 * 1.1 < 300, last.written.filter((entry) => entry.align === 'right').every((entry) => entry.x === 470), last.written.filter((entry) => entry.align === 'center').map((entry) => entry.text)],
    [[[28, 30, INK], [28, 50, DIM]], true, true, true, true, true, true, true, ['0.60']]);
  assert.deepEqual([last.clears, last.written.every((entry) => entry.font === `${entry.y === 30 ? 13 : 10.5}px ui-monospace, Menlo, Consolas, monospace` && entry.base === 'alphabetic'), drawn(11.2).clears],
    [[[0, 0, BG, 1, 0]], true, [[0, 0, BG, 1, 0]]], 'the canvas is cleared once, before anything is drawn; the heading is larger than every other text');
  const faint = recorder();
  faint.ctx.globalAlpha = 0.3;
  drawScene(faint.ctx, scene(5));
  assert.deepEqual([faint.clears, faint.written.length > 5 && faint.written.every((entry) => entry.alpha === 1)], [[[0, 0, BG, 1, 0]], true], 'a context that comes in faint is set right before the canvas is cleared');
  const picture = (seconds) => { const out = drawn(seconds); return JSON.stringify([out.written, out.rects]); };
  assert.equal(picture(timeline.duration), picture(timeline.duration + 60), 'the still picture is the frame the animation rests on');
});
