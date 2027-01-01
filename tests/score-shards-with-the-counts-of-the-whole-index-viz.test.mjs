// The lesson animation must replay the real functions: its trace is compared
// with the fixture the Python suite derives from solution.py and the practice
// files, its timeline must be a reading pace, and its scenes must stay
// consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, counts, score, best, searchAsShipped, whole, fromShard, search, practiceSearch, matched, several, all, bestOf, alike, counted, named, documentOf, two, rowsOf, X_NOTE, TABLE, OWN,
  RULE, BAR, W, H, STEP_MS } from '../scenarios/score-shards-with-the-counts-of-the-whole-index/visuals/wholeCountsModel.js';

import { DROP, CLOSE_IN, ease } from '../src/viz/lessonMotion.js';

const from = (relative) => new URL(`../scenarios/score-shards-with-the-counts-of-the-whole-index/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(from('index.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(from('expected-trace.json'), 'utf8'));
const output = fs.readFileSync(from('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(from('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const endOf = (kind) => beatOf(kind).start + beatOf(kind).duration - 0.01;
const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', READ = '#1b2334', GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
function seeded(seed) {
  let state = seed;
  return () => { state = (state * 1103515245 + 12345) % 2147483648; return (Math.floor(state / 65536) % 10000 + 0.5) / 10000; };
}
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
      if (name === 'fillRect' && !(args[2] === W && args[3] === H)) rects.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.fillStyle });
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
// Places in the picture, worked out here. The line of the billing shard stands at 94 and its five documents at
// 112, 130, 148, 166, and 184; the line of the api shard at 212 and its documents at 230 to 302. A row has the name
// of a document at 42 and its words at 78. The score with the counts of its shard stands at 216, with a bar from
// 256 on a track of 180, and a place among the best three at 446; the score with the counts of the index at 530,
// its bar from 570, and its place at 760. A bar is 10 high, 9 above its line, and the longest score is 180 wide.
const ROWS = [112, 130, 148, 166, 184, 230, 248, 266, 284, 302];
const HEADS = [94, 212];
// The ten documents of the lesson as their rows say them: the name, the words of the query, both scores, the width of both bars, and both places.
const TABLE_ = [['b1', 'download invoice', '1.50', '2.08', 130, 180, '3rd', '1st'], ['b2', 'download invoice', '1.50', '2.08', 130, 180, '', '2nd'], ['b3', 'download invoice', '1.50', '2.08', 130, 180, '', '3rd'],
  ['b4', 'invoice', '0.69', '0.98', 60, 85, '', ''], ['b5', 'download invoice', '1.50', '2.08', 130, 180, '', ''], ['a1', 'download', '1.79', '1.10', 155, 95, '1st', ''], ['a2', 'invoice', '1.79', '0.98', 155, 85, '2nd', ''],
  ['a3', 'none', '0.00', '0.00', 0, 0, '', ''], ['a4', 'none', '0.00', '0.00', 0, 0, '', ''], ['a5', 'none', '0.00', '0.00', 0, 0, '', '']];
const HEAD_TEXTS = [['billing', 'billing: 5 documents, download in 4, invoice in 5'], ['api', 'api: 5 documents, download in 1, invoice in 1']];
const onLine = (picture, y) => picture.written.filter((entry) => entry.y === y).map((entry) => [entry.text, entry.x, entry.color]);
const barsOn = (picture, y) => picture.rects.filter((rect) => rect.y === y - 9 && rect.h === 10).map((rect) => [rect.x, rect.w, rect.color]);
// What a row of the lesson has at a moment: its texts and its boxes.
function wantedRow(place, now) {
  const [name, words, own, rule, ownWide, ruleWide, ownPlace, rulePlace] = TABLE_[place];
  if (place >= now.documents) return [[], []];
  const texts = [[name, 42, INK], [words, 78, words === 'download invoice' ? INK : DIM]], boxes = [];
  if (now.own > 0) {
    texts.push([own, 216, own === '0.00' ? DIM : RED]);
    if (now.ownRanks > 0 && ownPlace) texts.push([ownPlace, 446, RED]);
    boxes.push([256, 180, READ], [256, Math.round(ownWide * now.own), RED]);
  }
  if (now.rule > 0) {
    texts.push([rule, 530, rule === '0.00' ? DIM : GREEN]);
    if (now.ruleRanks > 0 && rulePlace) texts.push([rulePlace, 760, GREEN]);
    boxes.push([570, 180, READ], [570, Math.round(ruleWide * now.rule), GREEN]);
  }
  return [texts, boxes];
}
// The line of a shard: its name once its first document is there, and its counts once they have come.
const wantedHead = (at, now) => (now.documents > at * 5 ? [[HEAD_TEXTS[at][at < now.heads ? 1 : 0], 28, at < now.heads ? INK : DIM]] : []);
const WHOLE_LINE = [['the whole index: 10 documents, download in 5, invoice in 6', 28, GREEN]];
const ONE_LINE = [['a1, 1 word: 1.79 and 1.10; b1, 2 words: 1.50 and 2.08', 28, INK]];
const results = (picture) => picture.written.filter((entry) => entry.y > 376 && entry.y < 430);
// The right end of a text at 0.6 em a character and a width of 1.1, as the audit of the figure text measures it.
const rightOf = (entry) => entry.x + entry.text.length * 6.3 * 1.1 * (entry.y === 30 ? 13 / 10.5 : 1);
const other = (changed) => { const given = { ...data, ...changed }; const traced = buildTrace(given); const line = buildTimeline(traced); return { given, traced, line, words: line.beats.map((beat) => beat.caption).join(' '), of: (seconds) => sceneAt(line, traced, given, seconds) }; };
const doc = (name, ...words) => ({ name, words });
// The best k of scored pairs worked out another way: the best one is taken out of the list, k times.
function pickBest(scored, k) {
  const left = scored.slice(), out = [];
  while (out.length < k && left.length > 0) {
    let at = 0;
    for (let place = 1; place < left.length; place += 1) if (left[place][0] > left[at][0] || (left[place][0] === left[at][0] && left[place][1] < left[at][1])) at = place;
    out.push([left[at][1], left[at][0]]);
    left.splice(at, 1);
  }
  return out;
}

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual([trace.query, trace.total, trace.found, trace.shards.map((shard) => [shard.name, shard.total, shard.found]), trace.shards.flatMap((shard) => shard.documents.map((document) => [document.name, document.words.join(' '), document.own, document.whole])),
    trace.shipped, trace.rule, trace.practice],
    [['download', 'invoice'], 10, { download: 5, invoice: 6 }, [['billing', 5, { download: 4, invoice: 5 }], ['api', 5, { download: 1, invoice: 1 }]],
      [['b1', 'download invoice', 1.504077, 2.079442], ['b2', 'download invoice', 1.504077, 2.079442], ['b3', 'download invoice', 1.504077, 2.079442], ['b4', 'invoice', 0.693147, 0.980829], ['b5', 'download invoice', 1.504077, 2.079442],
        ['a1', 'download', 1.791759, 1.098612], ['a2', 'invoice', 1.791759, 0.980829], ['a3', '', 0, 0], ['a4', '', 0, 0], ['a5', '', 0, 0]],
      { names: ['a1', 'a2', 'b1'], complete: 1 }, { names: ['b1', 'b2', 'b3'], complete: 3 }, { shipped: { names: ['b1', 'b2', 'a1', 'a2'], sent: [2, 2] }, answer: { names: ['b1', 'b2', 'b3', 'b5'], sent: [4, 2] } }]);
  // The parts of the port on seeded indexes, against results worked out another way. One of the words is a word
  // that every object of JavaScript has, and one is the name of what an object is made from: a count kept in a plain
  // object would not take that one at all.
  const next = seeded(1501);
  const vocabulary = ['a', 'b', 'c', 'd', 'constructor', '__proto__'];
  for (let round = 0; round < 400; round += 1) {
    const where = `round ${round}`;
    const shards = Array.from({ length: Math.floor(next() * 4) }, (unused, shard) => ({ name: `s${shard}`,
      documents: Array.from({ length: Math.floor(next() * 6) }, (unused2, number) => doc(`s${shard}d${number}`, ...vocabulary.filter(() => next() < 0.4))) }));
    const query = vocabulary.filter(() => next() < 0.4);
    const k = Math.floor(next() * 7);
    const kept = JSON.stringify([shards, query]);
    const every = shards.flatMap((shard) => shard.documents);
    const countOf = (documents, word) => documents.filter((document) => document.words.includes(word)).length;
    const added = (words, total, documents) => { let points = 0; for (const word of query) if (words.includes(word)) points += Math.log(1 + total / countOf(documents, word)); return points; };
    // The counts of a shard and of the whole index.
    for (const shard of shards) assert.deepEqual(counts(shard.documents, query), { total: shard.documents.length, found: Object.fromEntries(query.map((word) => [word, countOf(shard.documents, word)])) }, where);
    assert.deepEqual(whole(shards, query), { total: every.length, found: shards.length ? Object.fromEntries(query.map((word) => [word, countOf(every, word)])) : {} }, where);
    // Both searches: every document scored with the counts of its shard, or with those of all documents, and the best k of all.
    const own = shards.flatMap((shard) => shard.documents.map((document) => [added(document.words, shard.documents.length, shard.documents), document.name]));
    const global = every.map((document) => [added(document.words, every.length, every), document.name]);
    assert.deepEqual([searchAsShipped(shards, query, k), search(shards, query, k), best(global, k), search(shards, query, 99).length, JSON.stringify([shards, query])], [pickBest(own, k), pickBest(global, k), pickBest(global, k), every.length, kept], where);
    for (const document of every) assert.deepEqual([score(document.words, query, every.length, whole(shards, query).found), matched(document.words, query)], [added(document.words, every.length, every), query.filter((word) => document.words.indexOf(word) >= 0)], where);
    // One shard with every document gives what the shards give with the counts of the whole index.
    assert.deepEqual(searchAsShipped([{ name: 'all', documents: every }], query, k), search(shards, query, k), where);
    // The practice variation: what a shard sends, the best k of the documents that have a word when every shard sends k, and the best of the shares.
    const positive = global.filter(([points]) => points > 0);
    const share = shards.length ? Math.floor(k / shards.length) : 0;
    const shares = shards.flatMap((shard) => pickBest(shard.documents.map((document) => [added(document.words, every.length, every), document.name]).filter(([points]) => points > 0), share));
    assert.deepEqual([practiceSearch(shards, query, k, 'answer'), practiceSearch(shards, query, k, 'shipped'),
      shards.map((shard) => fromShard(shard.documents, query, every.length, whole(shards, query).found, 2))],
      [{ names: pickBest(positive, k).map(([name]) => name), sent: shards.map((shard) => Math.min(k, shard.documents.filter((document) => added(document.words, every.length, every) > 0).length)) },
        { names: pickBest(shares.map(([name, points]) => [points, name]), k).map(([name]) => name), sent: shards.map((shard) => Math.min(share, shard.documents.filter((document) => added(document.words, every.length, every) > 0).length)) },
        shards.map((shard) => pickBest(shard.documents.map((document) => [added(document.words, every.length, every), document.name]).filter(([points]) => points > 0), 2))], where);
    // The trace of the index: the best three both ways, and how many of them have every word of the query.
    const traced = buildTrace({ query, shards });
    const full = (results_) => results_.filter(([name]) => query.every((word) => every.find((document) => document.name === name).words.includes(word))).length;
    assert.deepEqual([traced.total, traced.found, traced.shipped, traced.rule, traced.shards.map((shard) => shard.documents.map((document) => document.name)), JSON.stringify([shards, query])],
      [every.length, whole(shards, query).found, { names: pickBest(own, 3).map(([name]) => name), complete: full(pickBest(own, 3)) }, { names: pickBest(global, 3).map(([name]) => name), complete: full(pickBest(global, 3)) },
        shards.map((shard) => shard.documents.map((document) => document.name)), kept], where);
  }
  const given = [[1, 'b'], [2, 'c'], [1, 'a']];
  assert.deepEqual([best(given, 2), given], [[['c', 2], ['a', 1]], [[1, 'b'], [2, 'c'], [1, 'a']]], 'the list that best is given is as it was');
  assert.deepEqual([counts([], ['a']), counts([doc('d', 'a')], []), counts([doc('d', 'constructor')], ['constructor', 'toString']), whole([], ['a']), whole([{ name: 's', documents: [] }], ['a']), score(['a'], ['a', 'b'], 4, { a: 4, b: 0 }) === Math.log(2),
    score([], ['a'], 4, { a: 0 }), best([[1, 'b'], [2, 'c'], [1, 'a']], 2), best([[1, 'b10'], [1, 'b9']], 5), best([[1, 'a']], 0), best([], 3), matched(['invoice', 'download'], ['download', 'invoice']), matched(['tax'], ['download']),
    several(1, 'shard', 'shards'), several(0, 'shard', 'shards'), all([]), all(['a']), all(['a', 'b']), all(['a', 'b', 'c']), all(['a', 'b', 'c', 'd']), named([]), named(['a', 'b']), two(1.791759), two(0), two(2.079442),
    counted(5, { download: 4, invoice: 5 }, ['download', 'invoice']), counted(1, { a: 1 }, ['a']), counted(0, {}, ['a']), counted(5, { invoice: 10 }, ['invoice', 'invoice']), counted(2, { 9: 1, a: 2 }, ['a', '9']),
    bestOf({ names: [], complete: 0 }), bestOf({ names: ['a'], complete: 1 }), bestOf({ names: ['a'], complete: 0 }), bestOf({ names: ['a', 'b'], complete: 1 }), bestOf({ names: ['a', 'b', 'c'], complete: 2 }), alike(trace), documentOf(trace, 'a2')],
    [{ total: 0, found: { a: 0 } }, { total: 1, found: {} }, { total: 1, found: { constructor: 1, toString: 0 } }, { total: 0, found: {} }, { total: 0, found: { a: 0 } }, true, 0, [['c', 2], ['a', 1]], [['b10', 1], ['b9', 1]], [], [],
      ['download', 'invoice'], [], '1 shard', '0 shards', '', 'a', 'a and b', 'a, b, and c', 'a, b, c, and d', 'nothing', 'a and b', '1.79', '0.00', '2.08', '5 documents, download in 4, invoice in 5', '1 document, a in 1', '0 documents',
      '5 documents, invoice in 10', '2 documents, a in 2, 9 in 1', 'no document is found', 'the one result is a, which has every word of the query', 'the one result is a, which does not have every word of the query',
      'the 2 best results are a and b, and 1 of them has every word of the query', 'the 3 best results are a, b, and c, and 2 of them have every word of the query', false, { name: 'a2', words: ['invoice'], own: 1.791759, whole: 0.980829 }]);
  // Other inputs, on which the words fall another way.
  const none = other({ shards: [] }), empty = other({ shards: [{ name: 'billing', documents: [] }, { name: 'api', documents: [] }] }), oneShard = other({ shards: [{ name: 'all', documents: data.shards.flatMap((shard) => shard.documents) }] }),
    oneDoc = other({ shards: [{ name: 'billing', documents: [doc('b1', 'download', 'invoice')] }] }), half = other({ shards: [{ name: 'billing', documents: [doc('b1', 'download')] }] }), noMatch = other({ query: ['zebra', 'yak'] }),
    oneWord = other({ query: ['token'] }), three = other({ shards: [...data.shards, { name: 'mobile', documents: [doc('m1', 'download', 'app'), doc('m2', 'invoice', 'app'), doc('m3', 'push')] }] }),
    long = other({ shards: [{ name: 'billing', documents: [...data.shards[0].documents, doc('b6', 'invoice'), doc('b7', 'download', 'invoice')] }, data.shards[1]] }),
    same = other({ shards: [{ name: 'x', documents: [doc('x1', 'download', 'invoice'), doc('x2', 'download')] }, { name: 'y', documents: [doc('y1', 'invoice'), doc('y2', 'tax')] }] }),
    twins = other({ shards: [{ name: 'x', documents: [doc('x1', 'download')] }, { name: 'y', documents: [doc('y1', 'download')] }] }), built = other({ query: ['constructor', 'download'] }),
    hidden = other({ shards: [...data.shards, { name: 'mobile', documents: [doc('m1', 'download', 'invoice'), doc('m2', 'app'), doc('m3', 'push'), doc('m4', 'login'), doc('m5', 'theme')] }] }),
    uneven = other({ query: ['download'], shards: [{ name: 'x', documents: [doc('x1', 'download'), doc('x2', 'tax')] }, { name: 'y', documents: [doc('y1', 'download'), doc('y2', 'tax'), doc('y3', 'pdf')] }] });
  const end = (given) => drawn(999, given.of);
  const lines = (given, ys) => ys.map((y) => onLine(end(given), y).map((entry) => entry[0]));
  assert.deepEqual([none.words.includes('keeps its documents in 0 shards, one for each product. The query is download invoice: 0 documents have every word of it.'), none.words.includes('counts in its own documents: here there is no shard.'),
    none.words.includes('Here every shard has the same counts, so the scores are made the same way: no document is found.'), none.words.includes('the whole index has 0 documents.'),
    none.words.includes('so a word weighs the same wherever a document is: no document is found.'), none.words.includes('Here the index has no document, and nothing is found.'),
    none.words.includes('With 4 shared out among the 0 shards, the search gives nothing; with 4 from each shard, nothing.'), end(none).written[0].text, end(none).rects.filter((rect) => rect.y < 430), lines(none, [72, 94, 112, 330, 346]),
    results(end(none)).map((entry) => entry.text), none.traced.practice, empty.words.includes('billing has 0 documents, download in 0, invoice in 0; api has 0 documents, download in 0, invoice in 0.'), lines(empty, [94, 212, 330]),
    empty.traced.practice],
    [true, true, true, true, true, true, true, 'download invoice: as shipped 0 of the best 0 have every word, with the rule 0 of 0', [], [['with the counts of its shard', 'with the counts of the whole index'], [], [], ['the whole index: 0 documents'], []],
      ['as shipped: no document is found', 'with the rule: no document is found', 'practice: with shares the search gives nothing; with 4 from each shard, nothing'], { shipped: { names: [], sent: [] }, answer: { names: [], sent: [] } }, true,
      [[], [], ['the whole index: 0 documents, download in 0, invoice in 0']], { shipped: { names: [], sent: [0, 0] }, answer: { names: [], sent: [0, 0] } }],
    'an index with no shard, or with shards that have no document: nothing is found either way, and no row and no line of one document is drawn');
  assert.deepEqual([oneShard.words.includes('keeps its documents in 1 shard,'), oneShard.words.includes('Here every shard has the same counts, so the scores are made the same way: the 3 best results are b1, b2, and b3, and 3 of them have every word of the query.'),
    oneShard.words.includes('Here b1 comes first both ways: 2.08 with the counts of its shard, and 2.08 with those of the index.'), end(oneShard).written[1].text, lines(oneShard, [94, 112, 184, 202, 346]), oneShard.of(999).documents, oneShard.of(999).heads,
    barsOn(end(oneShard), 112), alike(oneShard.traced), oneShard.words.includes('With 4 shared out among the 1 shard, the search gives b1, b2, b3, and b5; with 4 from each shard, b1, b2, b3, and b5.')],
    [true, true, true, 'a row for each document: its words of the query, and its score with each of two sets of counts (5 of 10 documents are drawn)',
      [['all: 10 documents, download in 5, invoice in 6'], ['b1', 'download invoice', '2.08', '1st', '2.08', '1st'], ['b5', 'download invoice', '2.08', '2.08'], [], ['b1 is first both ways: 2.08 with the counts of its shard, 2.08 with those of the index']], 5, 1,
      [[256, 180, READ], [256, 180, RED], [570, 180, READ], [570, 180, GREEN]], true, true],
    'one shard with every document: both scores are the same, five of its ten documents are drawn, and the line under the heading says so');
  assert.deepEqual([oneDoc.words.includes('1 document has every word of it.'), oneDoc.words.includes('billing has 1 document, download in 1, invoice in 1.'), oneDoc.words.includes('the one result is b1, which has every word of the query.'),
    lines(oneDoc, [94, 112, 330, 346]), end(oneDoc).written[0].text, results(end(oneDoc)).map((entry) => entry.text), half.words.includes('the one result is b1, which does not have every word of the query.'), end(half).written[0].text,
    lines(half, [112]), barsOn(end(half), 112)],
    [true, true, true, [['billing: 1 document, download in 1, invoice in 1'], ['b1', 'download invoice', '1.39', '1st', '1.39', '1st'], ['the whole index: 1 document, download in 1, invoice in 1'],
      ['b1 is first both ways: 1.39 with the counts of its shard, 1.39 with those of the index']], 'download invoice: as shipped 1 of the best 1 has every word, with the rule 1 of 1',
      ['as shipped: the one result is b1, which has every word of the query', 'with the rule: the one result is b1, which has every word of the query', 'practice: with shares the search gives b1; with 4 from each shard, b1'], true,
      'download invoice: as shipped 0 of the best 1 have every word, with the rule 0 of 1', [['b1', 'download', '0.69', '1st', '0.69', '1st']], [[256, 180, READ], [256, 180, RED], [570, 180, READ], [570, 180, GREEN]]],
    'one document is said as one, with or without every word of the query; its score is the highest of the picture, so both its bars fill their tracks');
  assert.deepEqual([noMatch.words.includes('the 3 best results are a1, a2, and a3, and 0 of them have every word of the query.'), noMatch.words.includes('Here every shard has the same counts'),
    noMatch.words.includes('Here a1 comes first both ways: 0.00 with the counts of its shard, and 0.00 with those of the index.'), lines(noMatch, [112, 230, 248, 266, 284]), barsOn(end(noMatch), 230), onLine(end(noMatch), 230).map((entry) => entry[2]),
    noMatch.traced.practice.answer, oneWord.words.includes('billing has 5 documents, token in 0; api has 5 documents, token in 2.'), oneWord.words.includes('So the shards do not score with the same counts'),
    oneWord.words.includes('Here a3 comes first both ways: 1.25 with the counts of its shard, and 1.79 with those of the index.'), lines(oneWord, [266, 284]), onLine(end(oneWord), 266).map((entry) => entry[2]),
    oneWord.words.includes('2 documents have every word of it.'), lines(oneWord, [346])],
    [true, true, true, [['b1', 'none', '0.00', '0.00'], ['a1', 'none', '0.00', '1st', '0.00', '1st'], ['a2', 'none', '0.00', '2nd', '0.00', '2nd'], ['a3', 'none', '0.00', '3rd', '0.00', '3rd'],
      ['a4', 'none', '0.00', '0.00']], [[256, 180, READ], [256, 0, RED], [570, 180, READ], [570, 0, GREEN]], [INK, DIM, DIM, RED, DIM, GREEN], { names: [], sent: [0, 0] }, true, true, true,
      [['a3', 'token', '1.25', '1st', '1.79', '1st'], ['a4', 'token', '1.25', '2nd', '1.79', '2nd']], [INK, INK, RED, RED, GREEN, GREEN], true,
      [['a3 is first both ways: 1.25 with the counts of its shard, 1.79 with those of the index']]],
    'a query that no document answers gives three documents with no score, by name, and bars of no width; a query of one word that one shard has scores lower there than with the counts of the index');
  assert.deepEqual([end(three).written[1].text, lines(three, [94, 212, 320]), three.words.includes('api has 5 documents, download in 1, invoice in 1; mobile has 3 documents, download in 1, invoice in 1.'),
    three.words.includes('With 4 shared out among the 3 shards, the search gives b1, a1, and m1; with 4 from each shard, b1, b2, b3, and b5.'), rowsOf(three.traced).map((shard) => shard.name), three.of(999).documents, three.of(999).heads,
    end(long).written[1].text, lines(long, [94, 184, 202]), long.words.includes('billing has 7 documents, download in 5, invoice in 7;'), rowsOf(long.traced).map((shard) => shard.documents.length), long.of(999).documents,
    lines(long, [346]), lines(long, [330]), hidden.traced.shipped.names, hidden.traced.shards[2].documents[0], barsOn(end(hidden), 112), barsOn(end(hidden), 230).slice(2), end(hidden).written[1].text],
    ['a row for each document: its words of the query, and its score with each of two sets of counts (10 of 13 documents are drawn)', [['billing: 5 documents, download in 4, invoice in 5'], ['api: 5 documents, download in 1, invoice in 1'], []], true,
      true, ['billing', 'api'], 10, 2, 'a row for each document: its words of the query, and its score with each of two sets of counts (10 of 12 documents are drawn)',
      [['billing: 7 documents, download in 5, invoice in 7'], ['b5', 'download invoice', '1.57', '2.01'], []], true, [5, 5], 10, [['a1, 1 word: 1.79 and 1.10; b1, 2 words: 1.57 and 2.01']],
      [['the whole index: 12 documents, download in 6, invoice in 8']], ['m1', 'a1', 'a2'], { name: 'm1', words: ['download', 'invoice'], own: 3.583519, whole: 2.397895 }, [[256, 180, READ], [256, 113, RED], [570, 180, READ], [570, 180, GREEN]],
      [[570, 180, READ], [570, 94, GREEN]], 'a row for each document: its words of the query, and its score with each of two sets of counts (10 of 15 documents are drawn)'],
    'two shards and five documents of each are drawn, where the counts and the searches are of the whole index; the longest bar is the highest score that is drawn, also when a document that is not drawn scores higher');
  assert.deepEqual([same.traced.shipped.names, same.traced.rule.names, alike(same.traced), same.words.includes('So the shards do not score with the same counts, and their scores are compared all the same: the 3 best results are x1, y1, and x2,'),
    same.words.includes('Here x1 comes first both ways: 1.79 with the counts of its shard, and 2.20 with those of the index.'), lines(same, [112, 130, 158, 176, 194]), alike(twins.traced),
    twins.words.includes('Here every shard has the same counts, so the scores are made the same way: the 2 best results are x1 and y1, and 0 of them have every word of the query.'), lines(twins, [94, 112, 140, 158]),
    built.traced.found, built.traced.shards.map((shard) => shard.found), built.traced.rule.names, alike(uneven.traced), uneven.traced.shipped.names, uneven.traced.rule.names,
    uneven.words.includes('x has 2 documents, download in 1; y has 3 documents, download in 1.'), uneven.words.includes('So the shards do not score with the same counts, and their scores are compared all the same: the 3 best results are y1, x1, and x2,'),
    uneven.words.includes('Look at y1, which came first as shipped with 1 word of the query: 1.39 with the counts of its shard, and 1.25 with those of the index, where x1 gets 1.25.'), barsOn(end(uneven), 176)],
    [['x1', 'y1', 'x2'], ['x1', 'x2', 'y1'], false, true, true, [['x1', 'download invoice', '1.79', '1st', '2.20', '1st'], ['x2', 'download', '0.69', '3rd', '1.10', '2nd'], ['y: 2 documents, download in 0, invoice in 1'], ['y1', 'invoice', '1.10', '2nd', '1.10', '3rd'],
      ['y2', 'none', '0.00', '0.00']], true, true, [['x: 1 document, download in 1, invoice in 0'], ['x1', 'download', '0.69', '1st', '0.69', '1st'], ['y: 1 document, download in 1, invoice in 0'], ['y1', 'download', '0.69', '2nd', '0.69', '2nd']], { constructor: 0, download: 5 },
      [{ constructor: 0, download: 4 }, { constructor: 0, download: 1 }], ['a1', 'b1', 'b2'], false, ['y1', 'x1', 'x2'], ['x1', 'y1', 'x2'], true, true, true, [[256, 180, READ], [256, 180, RED], [570, 180, READ], [570, 163, GREEN]]],
    'a word that one shard lacks changes the order of two documents; two shards with the same counts score the same both ways; a word that every object has is counted as any other word; and a word that is in one document of each of two shards weighs more in the larger shard');
  for (const given of [none, empty, oneShard, oneDoc, half, noMatch, oneWord, three, long, same, twins, built, hidden, uneven]) {
    assert.ok(end(given).written.every((entry) => rightOf(entry) <= W), 'every text of every other input ends inside the picture');
    for (const beat of given.line.beats) assert.ok(/^[A-Z]/.test(beat.caption) && beat.caption.endsWith('.'), beat.caption);
  }
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['start', 'counts', 'shipped', 'whole', 'rule', 'one', 'practice']);
  assert.deepEqual([timeline.markers, timeline.duration], [timeline.beats.map((beat) => beat.start), timeline.beats.reduce((sum, beat) => sum + beat.duration, 0)], 'a marker at the start of every beat, the first at zero, and no time after the last beat');
  assert.equal(timeline.markers[0], 0);
});

test('captions state the measured results, in the numbers the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ["Orbit's help center search keeps its documents in 2 shards, one for each product. The query is download invoice: 4 documents have every word of it.",
    'A word weighs more the fewer documents have it, and as shipped every shard counts in its own documents: billing has 5 documents, download in 4, invoice in 5; api has 5 documents, download in 1, invoice in 1.',
    'So the shards do not score with the same counts, and their scores are compared all the same: the 3 best results are a1, a2, and b1, and 1 of them has every word of the query.',
    'With the rule the counts are asked for first and added up: the whole index has 10 documents, download in 5, invoice in 6.',
    'Then every shard scores with those counts, so a word weighs the same wherever a document is: the 3 best results are b1, b2, and b3, and 3 of them have every word of the query.',
    'Look at a1, which came first as shipped with 1 word of the query: 1.79 with the counts of its shard, and 1.10 with those of the index, where b1 gets 2.08.',
    'Practice variation: a shard sends its best results and not all of them. With 4 shared out among the 2 shards, the search gives b1, b2, a1, and a2; with 4 from each shard, b1, b2, b3, and b5.']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  const row = (names) => names.map((name) => { const found = documentOf(trace, name); return found; });
  for (const printed of ['10 documents in 2 shards, and the query: download invoice\n\n',
    'as shipped, every shard scores with its own counts\n  billing counts 5 documents: download in 4, invoice in 5\n  api counts 5 documents: download in 1, invoice in 1\n  a1 1.79 (download), a2 1.79 (invoice), b1 1.50 (download, invoice)\n  with every word of the query: 1 of the top 3\n',
    'with the rule, every shard scores with the counts of the whole index\n  the index counts 10 documents: download in 5, invoice in 6\n  b1 2.08 (download, invoice), b2 2.08 (download, invoice), b3 2.08 (download, invoice)\n  with every word of the query: 3 of the top 3\nOK\n',
    `${trace.total} documents in ${trace.shards.length} shards, and the query: ${trace.query.join(' ')}\n`, `  ${row(trace.shipped.names).map((found) => `${found.name} ${two(found.own)} (${found.words.join(', ')})`).join(', ')}\n`,
    `  ${row(trace.rule.names).map((found) => `${found.name} ${two(found.whole)} (${found.words.join(', ')})`).join(', ')}\n`, `  with every word of the query: ${trace.shipped.complete} of the top 3\nwith the rule`,
    `  with every word of the query: ${trace.rule.complete} of the top 3\nOK\n`, ...trace.shards.map((shard) => `  ${shard.name} counts ${shard.total} documents: download in ${shard.found.download}, invoice in ${shard.found.invoice}\n`),
    `  the index counts ${trace.total} documents: download in ${trace.found.download}, invoice in ${trace.found.invoice}\n`])
    assert.ok(output.includes(printed), printed);
  assert.equal(practiceOutput, 'the best 4 of 2 shards: b1 2.08, b2 2.08, b3 2.08, b5 2.08\nevery shard sent its best 4, or all that it has: 4 and 2 results\nOK\n');
  assert.equal(practiceOutput, `the best 4 of ${trace.shards.length} shards: ${trace.practice.answer.names.map((name) => `${name} ${two(documentOf(trace, name).whole)}`).join(', ')}\nevery shard sent its best 4, or all that it has: ${trace.practice.answer.sent.join(' and ')} results\nOK\n`);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('the documents come in under their shards, each shard gets its counts, and as shipped two pages with one word have the longest bars', () => {
  const early = drawn(0.1);
  assert.deepEqual([early.rects.filter((rect) => rect.y < 430), early.written.filter((entry) => entry.y < 60).map((entry) => [entry.text, entry.x, entry.y, entry.color]), early.written.filter((entry) => entry.y > 60 && entry.y < 430)],
    [[], [['download invoice: as shipped 1 of the best 3 has every word, with the rule 3 of 3', 28, 30, INK], ['a row for each document: its words of the query, and its score with each of two sets of counts', 28, 50, DIM]], []]);
  const some = drawn(beatOf('start').start + 1.9);
  assert.deepEqual([scene(beatOf('start').start + 1.9).documents, HEADS.map((y) => onLine(some, y)), ROWS.map((y) => onLine(some, y)).slice(0, 8), some.rects.filter((rect) => rect.y < 430)],
    [7, [[['billing', 28, DIM]], [['api', 28, DIM]]], [[['b1', 42, INK], ['download invoice', 78, INK]], [['b2', 42, INK], ['download invoice', 78, INK]], [['b3', 42, INK], ['download invoice', 78, INK]], [['b4', 42, INK], ['invoice', 78, DIM]],
      [['b5', 42, INK], ['download invoice', 78, INK]], [['a1', 42, INK], ['download', 78, DIM]], [['a2', 42, INK], ['invoice', 78, DIM]], []], []],
    'the documents come in one after another, the name of a shard with its first one; the words of a document that has every word of the query are white');
  const start = drawn(endOf('start'));
  assert.deepEqual([ROWS.map((y) => onLine(start, y).map((entry) => entry[0])), onLine(start, 72), start.rects.filter((rect) => rect.y < 430)], [TABLE_.map((row) => [row[0], row[1]]), [], []]);
  const half = drawn(beatOf('counts').start + 1.0);
  assert.deepEqual([scene(beatOf('counts').start + 1.0).heads, HEADS.map((y) => onLine(half, y))], [1, [[['billing: 5 documents, download in 4, invoice in 5', 28, INK]], [['api', 28, DIM]]]], 'the counts come to one shard after the other');
  const counted_ = drawn(endOf('counts'));
  assert.deepEqual([HEADS.map((y) => onLine(counted_, y)), onLine(counted_, 72), counted_.rects.filter((rect) => rect.y < 430)],
    [[[['billing: 5 documents, download in 4, invoice in 5', 28, INK]], [['api: 5 documents, download in 1, invoice in 1', 28, INK]]], [], []]);
  const growing = drawn(beatOf('shipped').start + 0.9);
  assert.deepEqual([Math.round(scene(beatOf('shipped').start + 0.9).own * 10000), ROWS.map((y) => barsOn(growing, y).map((bar) => bar[1])), onLine(growing, 72), onLine(growing, 112), onLine(growing, 230)],
    [3125, [[180, 41], [180, 41], [180, 41], [180, 19], [180, 41], [180, 48], [180, 48], [180, 0], [180, 0], [180, 0]], [['with the counts of its shard', 216, RED]], [['b1', 42, INK], ['download invoice', 78, INK], ['1.50', 216, RED]],
      [['a1', 42, INK], ['download', 78, DIM], ['1.79', 216, RED]]],
    'the red bars grow on their dark tracks, and the scores stand beside them; no place is named yet');
  const shipped = drawn(endOf('shipped'));
  assert.deepEqual([ROWS.map((y) => onLine(shipped, y)), ROWS.map((y) => barsOn(shipped, y)), results(shipped).map((entry) => [entry.text, entry.color]), onLine(shipped, 330)],
    [TABLE_.map((row) => [[row[0], 42, INK], [row[1], 78, row[1] === 'download invoice' ? INK : DIM], [row[2], 216, row[2] === '0.00' ? DIM : RED], ...(row[6] ? [[row[6], 446, RED]] : [])]),
      TABLE_.map((row) => [[256, 180, READ], [256, row[4], RED]]), [['as shipped: the 3 best results are a1, a2, and b1, and 1 of them has every word of the query', RED]], []],
    'a1 and a2, with one word each, have the longest red bars and are first and second; b1, with both words, is third');
  assert.deepEqual([onLine(drawn(beatOf('shipped').start + 2.1), 230).length, onLine(drawn(beatOf('shipped').start + 2.3), 230).length, results(drawn(beatOf('shipped').start + 2.9)).length], [3, 4, 0]);
  const fading = results(drawn(beatOf('shipped').start + 3.25));
  assert.deepEqual([fading.length, Math.round(fading[0].alpha * 100)], [1, 50], 'a result fades in: half there in the middle of its half second');
  assert.deepEqual([X_NOTE, TABLE, OWN, RULE, BAR], [28, { name: 42, words: 78, top: 94, pitch: 18, gap: 10, shards: 2, documents: 5, head: 72, whole: 330, one: 346 }, { value: 216, left: 256, full: 180, place: 446 },
    { value: 530, left: 570, full: 180, place: 760 }, { high: 10, up: 9 }]);
  assert.deepEqual([94 + 6 * 18 + 10, 212 + 5 * 18, 302 + 3 < 330 - 9, 346 + 3 < 364 - 9, 72 + 3 < 94 - 9, 42 + 2 * 6.3 * 1.1 < 78, 78 + 16 * 6.3 * 1.1 < 216, 216 + 4 * 6.3 * 1.1 < 256, 256 + 180 < 446, 446 + 3 * 6.3 * 1.1 < 530, 530 + 4 * 6.3 * 1.1 < 570,
    570 + 180 < 760, 760 + 3 * 6.3 * 1.1 < W, 18 - 10 > 0], [212, 302, true, true, true, true, true, true, true, true, true, true, true, true],
    'the second shard begins a gap under the first, the last row ends over the line of the whole index, and no column runs into the next');
});

test('with the counts of the whole index the four billing pages with both words have the longest bars, and b1, b2, and b3 are the best three', () => {
  const before = drawn(beatOf('whole').start + 0.4);
  assert.deepEqual([onLine(before, 330), onLine(drawn(endOf('whole')), 330), onLine(drawn(endOf('whole')), 72)], [[], WHOLE_LINE, [['with the counts of its shard', 216, RED]]], 'the counts of the whole index come first, and no green bar yet');
  const growing = drawn(beatOf('rule').start + 0.9);
  assert.deepEqual([ROWS.map((y) => barsOn(growing, y).map((bar) => bar[1])), onLine(growing, 72), onLine(growing, 112).slice(2)],
    [[[180, 130, 180, 56], [180, 130, 180, 56], [180, 130, 180, 56], [180, 60, 180, 27], [180, 130, 180, 56], [180, 155, 180, 30], [180, 155, 180, 27], [180, 0, 180, 0], [180, 0, 180, 0], [180, 0, 180, 0]],
      [['with the counts of its shard', 216, RED], ['with the counts of the whole index', 530, GREEN]], [['1.50', 216, RED], ['3rd', 446, RED], ['2.08', 530, GREEN]]],
    'the green bars grow beside the red ones, which stay');
  const rule = drawn(endOf('rule'));
  assert.deepEqual([ROWS.map((y) => onLine(rule, y)), ROWS.map((y) => barsOn(rule, y)), results(rule).map((entry) => [entry.text, entry.color]), onLine(rule, 346)],
    [TABLE_.map((row) => [[row[0], 42, INK], [row[1], 78, row[1] === 'download invoice' ? INK : DIM], [row[2], 216, row[2] === '0.00' ? DIM : RED], ...(row[6] ? [[row[6], 446, RED]] : []), [row[3], 530, row[3] === '0.00' ? DIM : GREEN],
      ...(row[7] ? [[row[7], 760, GREEN]] : [])]), TABLE_.map((row) => [[256, 180, READ], [256, row[4], RED], [570, 180, READ], [570, row[5], GREEN]]),
      [['as shipped: the 3 best results are a1, a2, and b1, and 1 of them has every word of the query', RED], ['with the rule: the 3 best results are b1, b2, and b3, and 3 of them have every word of the query', GREEN]], []],
    'the four billing pages with both words have the longest green bars, as long as the track, and b1, b2, and b3 are first, second, and third');
  // The widths of the bars are the scores on one scale, on which the highest score of all is the whole track.
  const highest = 2.079442;
  assert.deepEqual([[1.504077, 0.693147, 1.791759].map((points) => Math.round(180 * points / highest)), [2.079442, 0.980829, 1.098612].map((points) => Math.round(180 * points / highest)), TABLE_.every((row) => row[4] > row[5] === Number(row[2]) > Number(row[3]))],
    [[130, 60, 155], [180, 85, 95], true], 'a red bar is longer than the green one of its row where the counts of the shard give the higher score');
  assert.deepEqual([onLine(drawn(beatOf('rule').start + 2.1), 112).length, onLine(drawn(beatOf('rule').start + 2.3), 112).length, results(drawn(beatOf('rule').start + 2.9)).length], [5, 6, 1]);
  const one = drawn(endOf('one'));
  assert.deepEqual([onLine(one, 346), onLine(drawn(beatOf('one').start + 0.4), 346), onLine(one, 364)], [ONE_LINE, [], []], 'one page of each kind both ways: a1 loses its lead, and b1 gains');
});

test('the practice variation has a line and a result', () => {
  assert.deepEqual([onLine(drawn(endOf('one')), 364), onLine(drawn(endOf('practice')), 364), results(drawn(endOf('practice'))).map((entry) => [entry.text, entry.color])[2], results(drawn(beatOf('practice').start + 2.4)).length],
    [[], [['practice: every shard sends its best 4, and not its share of 4', 28, AMBER]], ['practice: with shares the search gives b1, b2, a1, and a2; with 4 from each shard, b1, b2, b3, and b5', AMBER], 2]);
});

test('the steps come in order: the documents, the counts of the shards, the scores as shipped, the counts of the index, the scores of the rule, one document, and the practice variation', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where = `at ${t.toFixed(2)}`;
    assert.ok(Number.isInteger(now.documents) && now.documents >= 0 && now.documents <= 10 && Number.isInteger(now.heads) && now.heads >= 0 && now.heads <= 2, where);
    assert.ok([now.own, now.ownRanks, now.shippedLine, now.whole, now.rule, now.ruleRanks, now.ruleLine, now.one, now.practice, now.practiceLine].every((value) => value >= 0 && value <= 1), where);
    if (now.heads > 0) assert.equal(now.documents, 10, where);
    if (now.own > 0) assert.equal(now.heads, 2, where);
    if (now.ownRanks > 0) assert.equal(now.own, 1, where);
    if (now.shippedLine > 0) assert.equal(now.ownRanks, 1, where);
    if (now.whole > 0) assert.equal(now.shippedLine, 1, where);
    if (now.rule > 0) assert.equal(now.whole, 1, where);
    if (now.ruleRanks > 0) assert.equal(now.rule, 1, where);
    if (now.ruleLine > 0) assert.equal(now.ruleRanks, 1, where);
    if (now.one > 0) assert.equal(now.ruleLine, 1, where);
    if (now.practice > 0) assert.equal(now.one, 1, where);
    if (now.practiceLine > 0) assert.equal(now.practice, 1, where);
  }
  assert.deepEqual([scene(beatOf('start').start + 0.3).documents, scene(beatOf('start').start + 0.45).documents, scene(beatOf('counts').start + 0.4).heads, scene(beatOf('counts').start + 0.6).heads, scene(beatOf('shipped').start + 0.3).own > 0,
    scene(beatOf('shipped').start + 0.5).own > 0, scene(beatOf('rule').start + 0.3).rule > 0, scene(beatOf('rule').start + 0.5).rule > 0],
    [0, 1, 0, 1, false, true, false, true], 'the first document, the first counts, and the first growth of the bars are there as soon as their step begins, and not one step later');
  // At every moment the picture agrees with itself: the rows that have come in with their scores and bars as far
  // as they have grown, the lines of the shards, and each line of text with its step.
  for (let t = 0; t <= timeline.duration; t += 0.1) {
    const picture = drawn(t);
    const now = scene(t);
    const where = `at ${t.toFixed(1)}`;
    assert.deepEqual([ROWS.map((y) => [onLine(picture, y), barsOn(picture, y)]), HEADS.map((y) => onLine(picture, y)), onLine(picture, 72), onLine(picture, 330), onLine(picture, 346)],
      [ROWS.map((y, place) => wantedRow(place, now)), HEADS.map((y, at) => wantedHead(at, now)),
        [...(now.own > 0 ? [['with the counts of its shard', 216, RED]] : []), ...(now.rule > 0 ? [['with the counts of the whole index', 530, GREEN]] : [])], now.whole > 0 ? WHOLE_LINE : [], now.one > 0 ? ONE_LINE : []], where);
    assert.deepEqual([onLine(picture, 364).length, results(picture).length, picture.rects.filter((rect) => rect.y < 430).length],
      [now.practice > 0 ? 1 : 0, (now.shippedLine > 0 ? 1 : 0) + (now.ruleLine > 0 ? 1 : 0) + (now.practiceLine > 0 ? 1 : 0), now.documents * ((now.own > 0 ? 2 : 0) + (now.rule > 0 ? 2 : 0))], where);
    assert.ok(picture.written.every((entry) => rightOf(entry) <= W && entry.align === 'left'), where);
    assert.ok(picture.written.filter((entry) => entry.y === 451 || entry.y < 355).every((entry) => entry.alpha === 1), `what does not fade in is drawn in full, ${where}`);
  }
});

test('the final scene holds the ten documents with both scores, the counts, and the three results, and drawScene runs against a bare 2D context at sampled moments', () => {
  const end = scene(timeline.duration);
  assert.deepEqual([end.finished, scene(timeline.duration - 0.01).finished, end.t, scene(-5).t, scene(999).t, end.beat, end.beatIndex, scene(0).beat, scene(0).beatIndex, end.caption === timeline.beats[6].caption, end.trace === trace],
    [true, false, timeline.duration, 0, timeline.duration, 'practice', 6, 'start', 0, true, true]);
  assert.deepEqual([kinds.map((kind) => scene(beatOf(kind).start).beat), W, H, STEP_MS], [kinds, 900, 486, 50], 'a beat is on from its first moment');
  const fields = (now) => [now.documents, now.heads, now.own, now.ownRanks, now.shippedLine, now.whole, now.rule, now.ruleRanks, now.ruleLine, now.one, now.practice, now.practiceLine];
  assert.deepEqual(fields(end), [10, 2, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1]);
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    const values = fields(now);
    if (before) values.forEach((value, index) => assert.ok(value >= before[index] - 1e-9, `nothing is taken back at ${t}`));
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
  for (const text of ['download invoice: as shipped 1 of the best 3 has every word, with the rule 3 of 3', 'a row for each document: its words of the query, and its score with each of two sets of counts', 'with the counts of its shard',
    'with the counts of the whole index', 'billing: 5 documents, download in 4, invoice in 5', 'api: 5 documents, download in 1, invoice in 1', 'b1', 'download invoice', 'none', '1.79', '2.08', '0.00', '1st', '2nd', '3rd',
    'the whole index: 10 documents, download in 5, invoice in 6', 'a1, 1 word: 1.79 and 1.10; b1, 2 words: 1.50 and 2.08', 'practice: every shard sends its best 4, and not its share of 4',
    'as shipped: the 3 best results are a1, a2, and b1, and 1 of them has every word of the query', 'with the rule: the 3 best results are b1, b2, and b3, and 3 of them have every word of the query',
    'practice: with shares the search gives b1, b2, a1, and a2; with 4 from each shard, b1, b2, b3, and b5', 'a score with the counts of its shard', 'a score with the counts of the whole index', 'practice']) assert.ok(said.includes(text), text);
  assert.deepEqual(written.filter((entry) => entry.y > 376 && entry.y < 430).map((entry) => [entry.color, entry.x, entry.y]), [[RED, X_NOTE, 386], [GREEN, X_NOTE, 404], [AMBER, X_NOTE, 422]]);
  const last = drawn(timeline.duration);
  // Every text of the last frame: the heading and the line under it, two heads of columns, two lines of shards, ten rows with a name, the words, and two scores, six places, the line of the whole index, the line of one document, the
  // practice line, three results, and three labels of the key. Every box: a track and a bar twice for each of ten rows, and the three of the key.
  assert.deepEqual([last.written.length, 2 + 2 + 2 + 10 * 4 + 6 + 1 + 1 + 1 + 3 + 3, last.rects.length, 10 * 4 + 3], [61, 61, 43, 43]);
  assert.deepEqual([ROWS.map((y) => [onLine(last, y), barsOn(last, y)]), HEADS.map((y) => onLine(last, y)), onLine(last, 330), onLine(last, 346)], [ROWS.map((y, place) => wantedRow(place, end)), HEADS.map((y, at) => wantedHead(at, end)), WHOLE_LINE, ONE_LINE]);
  assert.deepEqual([last.rects.filter((rect) => rect.y > 430).map((rect) => [rect.x, rect.y, rect.w, rect.h, rect.color]), last.written.filter((entry) => entry.y === 451).map((entry) => [entry.text, entry.x, entry.color])],
    [[[29, 444, 18, 6, RED], [330, 444, 18, 6, GREEN], [778, 444, 18, 6, AMBER]], [['a score with the counts of its shard', 54, DIM], ['a score with the counts of the whole index', 355, DIM], ['practice', 803, DIM]]], 'the key');
  assert.deepEqual([last.written.filter((entry) => entry.y < 60).map((entry) => [entry.x, entry.y, entry.color]), last.written.every((entry) => entry.alpha === 1), 803 + 8 * 6.3 * 1.1 < W, 355 + 42 * 6.3 * 1.1 < 778, 54 + 36 * 6.3 * 1.1 < 330],
    [[[28, 30, INK], [28, 50, DIM]], true, true, true, true]);
  assert.deepEqual([last.clears, last.written.every((entry) => entry.font === `${entry.y === 30 ? 13 : 10.5}px ui-monospace, Menlo, Consolas, monospace` && entry.base === 'alphabetic'), drawn(11.2).clears],
    [[[0, 0, BG, 1, 0]], true, [[0, 0, BG, 1, 0]]], 'the canvas is cleared once, before anything is drawn; the heading is larger than every other text');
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
  picture.rects.map((each) => [each.x, each.y, each.w, each.h, each.color]), picture.strokes.map((each) => [each.x, each.y, each.w, each.h, each.color, each.alpha, each.width]), picture.clears];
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
const at = (kind, seconds) => beatOf(kind).start + seconds;
// Where the picture draws each line of a shard and each document, walked here: a line, its documents 18 apart, and 10
// more before the next line, over the shards and the documents the picture has room for. The line of a shard is drawn
// once a document at or after it has come, so a shard with no document after the last one has no line. Each line
// keeps which shard it is and how many documents come before it, and each row its document and its number.
function layoutOf(traced) {
  const rows = rowsOf(traced), count = rows.reduce((sum, shard) => sum + shard.documents.length, 0), lines = [], placed = [];
  let y = 94, before = 0;
  rows.forEach((shard) => {
    if (before < count) lines.push({ shard, y, before });
    y += 18;
    for (const document of shard.documents) { placed.push({ document, y, index: before }); before += 1; y += 18; }
    y += 10;
  });
  return { count, lines, placed, rowY: new Map(placed.map((row) => [row.document.name, row.y])) };
}
// Where the captions point in a run, worked out here: 3 px around a text at 6.3 px a character, from 11 px over its
// foot to 3 px under it. The line of each shard with its counts, one after another from 2.3 seconds into the step of
// the counts, 0.4 seconds apart; the places of the best three as shipped, at 446, from 2.7 seconds into the step of the
// scores, 0.3 seconds apart, the place of a document the picture does not draw left out in its turn; the line of the
// whole index, 1.3 seconds into its step; the places with the rule, at 760, as those as shipped; and in the step of one
// document, the score with its shard, at 216, of the document first as shipped at 1.3 seconds, its score with the index,
// at 530, at 1.7, and the score with the index of the document first with the rule at 2.1, where it is another.
const scheduleOf = (traced) => {
  const { lines, rowY } = layoutOf(traced), around = (x, y, text) => [x - 3, y - 11, 6.3 * text.length + 6, 14], out = [];
  lines.forEach(({ shard, y }, number) => out.push(['counts', 2.3 + 0.4 * number, around(28, y, `${shard.name}: ${counted(shard.total, shard.found, traced.query)}`), RED]));
  const places = (names, x, color, kind) => names.forEach((name, place) => { if (rowY.has(name)) out.push([kind, 2.7 + 0.3 * place, around(x, rowY.get(name), ['1st', '2nd', '3rd'][place]), color]); });
  places(traced.shipped.names, 446, RED, 'shipped');
  out.push(['whole', 1.3, around(28, 330, `the whole index: ${counted(traced.total, traced.found, traced.query)}`), GREEN]);
  places(traced.rule.names, 760, GREEN, 'rule');
  if (traced.shipped.names.length) {
    const find = (name) => traced.shards.flatMap((shard) => shard.documents).find((document) => document.name === name);
    const first = find(traced.shipped.names[0]), right = find(traced.rule.names[0]);
    const on = (document, x, points, color, start) => { if (rowY.has(document.name)) out.push(['one', start, around(x, rowY.get(document.name), points.toFixed(2)), color]); };
    on(first, 216, first.own, RED, 1.3);
    on(first, 530, first.whole, GREEN, 1.7);
    if (first.name !== right.name) on(right, 530, right.whole, GREEN, 2.1);
  }
  return out;
};
// The runs the motion is checked on: the lesson, and eight others. A third shard whose document comes first as shipped,
// which the picture has no room for. Two shards whose document x1 comes first both ways. A query of one word, with five
// documents. Two shards with no document at all. A shard with no document before a full one, and after it. The ten
// documents of the lesson in one shard, of which the picture draws five. And no shard at all.
const FULL = [doc('y1', 'download', 'invoice'), doc('y2', 'download')];
const RUNS = [{ name: 'the lesson', traced: trace, line: timeline, of: scene },
  { name: 'a third shard with the best document, not drawn', ...other({ shards: [...data.shards, { name: 'mobile', documents: [doc('m1', 'download', 'invoice'), doc('m2', 'app'), doc('m3', 'push'), doc('m4', 'login'), doc('m5', 'theme')] }] }) },
  { name: 'the same document first both ways', ...other({ shards: [{ name: 'x', documents: [doc('x1', 'download', 'invoice'), doc('x2', 'download')] }, { name: 'y', documents: [doc('y1', 'invoice'), doc('y2', 'tax')] }] }) },
  { name: 'a query of one word', ...other({ query: ['download'], shards: [{ name: 'x', documents: [doc('x1', 'download'), doc('x2', 'tax')] }, { name: 'y', documents: [doc('y1', 'download'), doc('y2', 'tax'), doc('y3', 'pdf')] }] }) },
  { name: 'two shards with no document', ...other({ shards: [{ name: 'billing', documents: [] }, { name: 'api', documents: [] }] }) },
  { name: 'an empty shard before a full one', ...other({ shards: [{ name: 'x', documents: [] }, { name: 'y', documents: FULL }] }) },
  { name: 'an empty shard after a full one', ...other({ shards: [{ name: 'y', documents: FULL }, { name: 'x', documents: [] }] }) },
  { name: 'one shard', ...other({ shards: [{ name: 'all', documents: data.shards.flatMap((shard) => shard.documents) }] }) }, { name: 'no shard at all', ...other({ shards: [] }) }];
const runNamed = (name) => RUNS.find((each) => each.name === name);

// The picture in motion at t, worked out from the picture at rest at t and from the trace: each document fades and
// rises DROP px into its place as it comes, and the line of its shard with the first document at or after it; the
// counts of a shard come in with their line as they come; the numbers of each set of scores fade and rise in with their
// heading over the 0.4 seconds after the bars start; each bar has the eased share of its length; each place fades and
// rises in as it comes; the line of the whole index and the line of one document come; each line below them rises into
// its place as it fades in; and the rings close where the captions point. A text at no strength at all is not drawn.
function inMotion(c, t) {
  const rest = drawn(t, c.of), now = resting(t, c.of), { traced, line } = c, { count, lines, placed } = layoutOf(traced);
  const lineAt = new Map(lines.map((each, number) => [each.y, { number, before: each.before }])), rowAt = new Map(placed.map((row) => [row.y, row]));
  const documents = comeAt(line, t, 'start', 0.4, 2.4) * count, heads = comeAt(line, t, 'counts', 0.5, 1.6) * rowsOf(traced).length;
  const ownShown = comeAt(line, t, 'shipped', 0.4, 0.4), ruleShown = comeAt(line, t, 'rule', 0.4, 0.4), lift = (each, p) => ({ ...each, y: each.y + awayOf(p), alpha: p });
  const written = rest.written.map((each) => {
    if (each.y < 60 || each.y > 440) return each;
    if (each.y === 72) return lift(each, each.x === 216 ? ownShown : ruleShown);
    if (each.y === 330) return lift(each, now.whole);
    if (each.y === 346) return lift(each, now.one);
    if (each.y >= 364) return { ...each, y: each.y + awayOf(each.alpha) };
    if (lineAt.has(each.y)) { const { number, before } = lineAt.get(each.y); return lift(each, each.color === INK ? Math.min(1, heads - number) : Math.min(1, documents - before)); }
    const { index } = rowAt.get(each.y);
    if (each.x === 42 || each.x === 78) return lift(each, Math.min(1, documents - index));
    if (each.x === 216) return lift(each, ownShown);
    if (each.x === 530) return lift(each, ruleShown);
    return lift(each, each.x === 446 ? now.ownRanks : now.ruleRanks);
  });
  const most = Math.max(0, ...placed.map(({ document }) => Math.max(document.own, document.whole)));
  const rects = rest.rects.map((each) => {
    if (each.y > 430 || each.color === READ) return each;
    const { document } = rowAt.get(each.y + 9), [points, grown] = each.color === RED ? [document.own, now.own] : [document.whole, now.rule];
    return { ...each, w: Math.round((most > 0 ? Math.round((180 * points) / most) : 0) * ease(grown)) };
  });
  return [written.filter((each) => each.alpha > 0).map((each) => [each.text, each.x, each.y, each.color, each.alpha, each.align, each.font]), rects.map((each) => [each.x, each.y, each.w, each.h, each.color]),
    scheduleOf(traced).flatMap(([kind, start, box, color]) => ringAt(line, t, kind, start, box, color)), rest.clears];
}

test('in motion each document fades and rises into its place as it comes, the line of its shard with the first of them, and what is drawn after the rows stands at full strength', () => {
  const table = (picture) => picture.written.filter((each) => each.x <= 78 && each.y > 80 && each.y < 320).map((each) => [each.text, each.y, each.alpha]);
  // 1.456 seconds in, 0.44 of the way from 0.4 to 2.8 seconds: 4.4 of the 10 documents have come. The line of billing
  // and four documents stand whole, and b5 is at 0.4 strength 8 * (1 - 4 * 0.4^3) = 5.952 px low, where at rest it
  // stands whole.
  const whole = [['billing', 94, 1], ['b1', 112, 1], ['download invoice', 112, 1], ['b2', 130, 1], ['download invoice', 130, 1], ['b3', 148, 1], ['download invoice', 148, 1], ['b4', 166, 1], ['invoice', 166, 1]];
  assert.ok(same(table(moving(1.456)), [...whole, ['b5', 189.952, 0.4], ['download invoice', 189.952, 0.4]]), 'the fifth document rising in');
  assert.ok(same(table(drawn(1.456)), [...whole, ['b5', 184, 1], ['download invoice', 184, 1]]), 'at rest it stands whole as soon as it comes');
  // 1.696 seconds in, 5.4 documents: the line of api comes with a1, both at 0.4 strength 5.952 px low.
  assert.ok(same(table(moving(1.696)).slice(11), [['api', 217.952, 0.4], ['a1', 235.952, 0.4], ['download', 235.952, 0.4]]), 'the line of a shard comes with its first document');
  assert.ok(same(moving(1.456).written.filter((each) => each.y < 60 || each.y > 440).map((each) => each.alpha), [1, 1, 1, 1, 1]), 'the heading, its line and the key at full strength');
});

test('in motion the counts of each shard come in with its line, and red rings close on the line of each shard with its counts, one after the other', () => {
  const heads = (picture) => picture.written.filter((each) => each.x === 28 && (each.y > 90 && each.y < 100 || each.y > 210 && each.y < 220)).map((each) => [each.text, each.y, each.color, each.alpha]);
  // 0.82 seconds into the step, 0.2 of the way from 0.5 to 2.1 seconds: 0.4 of the two shards have their counts. The line
  // of billing with its counts at 0.4 strength 5.952 px low, where at rest it stands whole, and the name of api alone.
  assert.ok(same([heads(moving(at('counts', 0.82))), heads(drawn(at('counts', 0.82)))], [[['billing: 5 documents, download in 4, invoice in 5', 99.952, INK, 0.4], ['api', 212, DIM, 1]],
    [['billing: 5 documents, download in 4, invoice in 5', 94, INK, 1], ['api', 212, DIM, 1]]]), 'the counts of billing coming in with its line');
  assert.ok(same(heads(moving(at('counts', 1.62))), [['billing: 5 documents, download in 4, invoice in 5', 94, INK, 1], ['api: 5 documents, download in 1, invoice in 1', 217.952, INK, 0.4]]), 'and then those of api');
  // From 2.3 seconds a red ring closes on the line of billing, 49 characters, and from 2.7 seconds on that of api, 45:
  // 2.39 seconds in the first is 0.3 closed, 6 * (1 - 0.108) = 5.352 px out; 2.79 seconds in it is closed and 0.35 gone,
  // and the second is 0.3 closed.
  assert.ok(same([rings(moving(at('counts', 2.39))), rings(moving(at('counts', 2.79)))], [[[19.648, 77.648, 325.404, 24.704, RED, 1, 1.5]], [[25, 83, 314.7, 14, RED, 0.65, 1.5], [19.648, 195.648, 300.204, 24.704, RED, 1, 1.5]]]),
    'the rings on the lines of the shards');
  assert.deepEqual([rings(moving(at('counts', 2.29))), rings(moving(at('counts', 3.46))), drawn(at('counts', 2.79)).strokes], [[], [], []], 'none before the first comes, once the second is gone, or at rest');
});

test('in motion the bars as shipped grow with an ease, their numbers and heading fade and rise in, the places come, and red rings close on the places of the best three, one after the other', () => {
  const widths = (picture, color) => picture.rects.filter((each) => each.color === color && each.y < 430).map((each) => each.w);
  // 0.88 seconds into the step, 0.3 of the way from 0.4 to 2 seconds: each bar has an eased 4 * 0.3^3 = 0.108 of its
  // length, where at rest it has 0.3. The bar of b1 is round(180 * 1.504077 / 2.079442) = 130 long in full, so 14, not
  // 39, and that of b4 is 60, so 6, not 18.
  assert.deepEqual([[0, 3].map((row) => widths(moving(at('shipped', 0.88)), RED)[row]), [0, 3].map((row) => widths(drawn(at('shipped', 0.88)), RED)[row])], [[14, 6], [39, 18]], 'the bars grow with an ease');
  // 0.52 seconds in, 0.3 of the way from 0.4 to 0.8 seconds: the heading and the numbers at 0.3 strength 7.136 px low.
  const column = (picture) => picture.written.filter((each) => each.x === 216 && each.y < 120).map((each) => [each.text, each.y, each.alpha]);
  assert.ok(same([column(moving(at('shipped', 0.52))), column(drawn(at('shipped', 0.52)))], [[['with the counts of its shard', 79.136, 0.3], ['1.50', 119.136, 0.3]], [['with the counts of its shard', 72, 1], ['1.50', 112, 1]]]),
    'the heading and the numbers rising in');
  // 2.32 seconds in, 0.3 of the way from 2.2 to 2.6 seconds: 3rd for b1, 1st for a1, and 2nd for a2 at 0.3 strength.
  const places = (picture) => picture.written.filter((each) => each.x === 446).map((each) => [each.text, each.y, each.alpha]);
  assert.ok(same(places(moving(at('shipped', 2.32))), [['3rd', 119.136, 0.3], ['1st', 237.136, 0.3], ['2nd', 255.136, 0.3]]), 'the places rising in');
  // From 2.7 seconds red rings close on 1st, 2nd and 3rd, 0.3 seconds apart: 3 px around 3 characters.
  assert.ok(same([rings(moving(at('shipped', 2.79))), rings(moving(at('shipped', 3.09))), rings(moving(at('shipped', 3.39)))], [[[437.648, 213.648, 35.604, 24.704, RED, 1, 1.5]],
    [[443, 219, 24.9, 14, RED, 0.9, 1.5], [437.648, 231.648, 35.604, 24.704, RED, 1, 1.5]], [[443, 219, 24.9, 14, RED, 0.15, 1.5], [443, 237, 24.9, 14, RED, 0.9, 1.5], [437.648, 95.648, 35.604, 24.704, RED, 1, 1.5]]]), 'the rings on the places');
  assert.deepEqual([rings(moving(at('shipped', 2.69))), rings(moving(at('shipped', 4.06))), drawn(at('shipped', 3.39)).strokes], [[], [], []], 'none before the first comes, once the last is gone, or at rest');
  assert.ok(same(results(moving(at('shipped', 3.1))).map((each) => [each.color, each.y, each.alpha]), [[RED, 393.744, 0.2]]), 'the result as shipped rising in');
});

test('in motion the line of the counts of the whole index comes, and a green ring closes on it', () => {
  // 0.65 seconds into the step, 0.3 of the way from 0.5 to 1 second: the line at 0.3 strength 7.136 px low.
  const wholeLine = (picture) => picture.written.filter((each) => each.y > 320 && each.y < 340).map((each) => [each.text, each.y, each.color, each.alpha]);
  assert.ok(same([wholeLine(moving(at('whole', 0.65))), wholeLine(drawn(at('whole', 0.65)))], [[[WHOLE_LINE[0][0], 337.136, GREEN, 0.3]], [[WHOLE_LINE[0][0], 330, GREEN, 1]]]), 'the line rising in');
  assert.ok(same([rings(moving(at('whole', 1.39))), rings(moving(at('whole', 1.89)))], [[[19.648, 313.648, 382.104, 24.704, GREEN, 1, 1.5]], [[25, 319, 371.4, 14, GREEN, 0.4, 1.5]]]), 'the ring on the line, 58 characters');
  assert.deepEqual([rings(moving(at('whole', 1.29))), rings(moving(at('whole', 2.06))), drawn(at('whole', 1.39)).strokes], [[], [], []], 'none before it comes, once it is gone, or at rest');
});

test('in motion the bars with the rule grow with an ease, their numbers and heading fade and rise in, the places come, and green rings close on the places of the best three, one after the other', () => {
  const widths = (picture) => picture.rects.filter((each) => each.color === GREEN && each.y < 430).map((each) => each.w);
  // 0.88 seconds into the step the bars at 0.108 of their lengths: b1, the best score of all, round(180 * 0.108) = 19,
  // where at rest 54; b4, 85 in full, 9; and a1, 95 in full, 10.
  assert.deepEqual([[0, 3, 5].map((row) => widths(moving(at('rule', 0.88)))[row]), widths(drawn(at('rule', 0.88)))[0]], [[19, 9, 10], 54], 'the bars grow with an ease');
  const column = (picture) => picture.written.filter((each) => each.x === 530 && each.y < 120).map((each) => [each.text, each.y, each.alpha]);
  assert.ok(same(column(moving(at('rule', 0.52))), [['with the counts of the whole index', 79.136, 0.3], ['2.08', 119.136, 0.3]]), 'the heading and the numbers rising in');
  const places = (picture) => picture.written.filter((each) => each.x === 760).map((each) => [each.text, each.y, each.alpha]);
  assert.ok(same(places(moving(at('rule', 2.32))), [['1st', 119.136, 0.3], ['2nd', 137.136, 0.3], ['3rd', 155.136, 0.3]]), 'the places rising in');
  assert.ok(same([rings(moving(at('rule', 2.79))), rings(moving(at('rule', 3.09)))], [[[751.648, 95.648, 35.604, 24.704, GREEN, 1, 1.5]], [[757, 101, 24.9, 14, GREEN, 0.9, 1.5], [751.648, 113.648, 35.604, 24.704, GREEN, 1, 1.5]]]), 'the rings on the places');
  assert.deepEqual([rings(moving(at('rule', 2.69))), rings(moving(at('rule', 4.06))), drawn(at('rule', 3.09)).strokes], [[], [], []], 'none before the first comes, once the last is gone, or at rest');
  assert.ok(same(results(moving(at('rule', 3.1))).map((each) => [each.color, each.y, each.alpha]), [[RED, 386, 1], [GREEN, 411.744, 0.2]]), 'the result of the rule rising in');
});

test('in motion the line of one document comes, red and green rings close on the two scores of the document first as shipped, and a green ring on the score with the rule of the document first with the rule', () => {
  const oneLine = (picture) => picture.written.filter((each) => each.y > 340 && each.y < 360).map((each) => [each.text, each.y, each.alpha]);
  assert.ok(same(oneLine(moving(at('one', 0.65))), [[ONE_LINE[0][0], 353.136, 0.3]]), 'the line rising in');
  // From 1.3 seconds a red ring on 1.79, the score of a1 with its shard; from 1.7 seconds a green ring on 1.10, its
  // score with the index; and from 2.1 seconds a green ring on 2.08, the score of b1 with the index.
  assert.ok(same([rings(moving(at('one', 1.39))), rings(moving(at('one', 1.79))), rings(moving(at('one', 2.19)))], [[[207.648, 213.648, 41.904, 24.704, RED, 1, 1.5]],
    [[213, 219, 31.2, 14, RED, 0.65, 1.5], [521.648, 213.648, 41.904, 24.704, GREEN, 1, 1.5]], [[527, 219, 31.2, 14, GREEN, 0.65, 1.5], [521.648, 95.648, 41.904, 24.704, GREEN, 1, 1.5]]]), 'the rings on the scores');
  assert.deepEqual([rings(moving(at('one', 1.29))), rings(moving(at('one', 2.86))), drawn(at('one', 1.79)).strokes], [[], [], []], 'none before the first comes, once the last is gone, or at rest');
});

test('in motion the practice line and the result of the practice variation rise in', () => {
  // The practice line 0.5 seconds into its step at 0.2 strength 7.744 px low, and its result 2.78 seconds in at 0.36
  // strength 6.507008 px low.
  assert.ok(same([moving(at('practice', 0.5)).written.filter((each) => each.color === AMBER && each.y > 360 && each.y < 380).map((each) => [each.y, each.alpha]), results(moving(at('practice', 2.78))).map((each) => [each.color, each.y, each.alpha])],
    [[[371.744, 0.2]], [[RED, 386, 1], [GREEN, 404, 1], [AMBER, 428.507008, 0.36]]]), 'the practice line and its result rising in');
});

test('in the other runs the rings close only on what the picture draws, in their turns, and the rows come at the pace of their number', () => {
  const at_ = (name, kind, seconds) => rings(moving(atIn(runNamed(name), kind, seconds), runNamed(name).of));
  // A third shard: m1 comes first as shipped in mobile, which the picture has no room for, so no ring closes at 2.7
  // seconds, and the rings on 2nd for a1 and 3rd for a2 come at 3.0 and 3.3; only the two shards drawn get a ring on
  // their line, the second at 2.7 seconds; and in the step of one document only the green ring on 2.08 of b1 comes.
  const third = 'a third shard with the best document, not drawn';
  assert.ok(same([at_(third, 'shipped', 2.79), at_(third, 'shipped', 3.09), at_(third, 'shipped', 3.39), at_(third, 'counts', 3.19), at_(third, 'one', 1.39), at_(third, 'one', 1.79), at_(third, 'one', 2.19)],
    [[], [[437.648, 213.648, 35.604, 24.704, RED, 1, 1.5]], [[443, 219, 24.9, 14, RED, 0.9, 1.5], [437.648, 231.648, 35.604, 24.704, RED, 1, 1.5]], [[25, 201, 289.5, 14, RED, 0.65, 1.5]], [], [], [[521.648, 95.648, 41.904, 24.704, GREEN, 1, 1.5]]]),
    'a third shard');
  // x1 first both ways: the line of y stands at 158; the places as shipped are 1st for x1 at 112, 2nd for y1 at 176 and
  // 3rd for x2 at 130; and in the step of one document a red ring on 1.79 and a green one on 2.20 of x1, and no third.
  const both = 'the same document first both ways';
  assert.ok(same([at_(both, 'counts', 2.79), at_(both, 'shipped', 3.39), at_(both, 'one', 1.39), at_(both, 'one', 2.19)],
    [[[25, 83, 276.9, 14, RED, 0.65, 1.5], [19.648, 141.648, 287.604, 24.704, RED, 1, 1.5]], [[443, 101, 24.9, 14, RED, 0.15, 1.5], [443, 165, 24.9, 14, RED, 0.9, 1.5], [437.648, 113.648, 35.604, 24.704, RED, 1, 1.5]],
      [[207.648, 95.648, 41.904, 24.704, RED, 1, 1.5]], [[527, 101, 31.2, 14, GREEN, 0.65, 1.5]]]), 'the same document first both ways');
  // Two shards with no document: no line is drawn, so no ring closes in the step of the counts, and none on a place; the
  // ring on the line of the whole index, 57 characters, closes all the same.
  const none = 'two shards with no document';
  assert.ok(same([at_(none, 'counts', 2.39), at_(none, 'counts', 2.79), at_(none, 'shipped', 2.79), at_(none, 'whole', 1.39), at_(none, 'one', 1.39)], [[], [], [], [[19.648, 313.648, 375.804, 24.704, GREEN, 1, 1.5]], []]), 'two shards with no document');
  // No shard at all: the line of the whole index says 0 documents, 28 characters, and its ring closes all the same.
  assert.ok(same(at_('no shard at all', 'whole', 1.39), [[19.648, 313.648, 193.104, 24.704, GREEN, 1, 1.5]]), 'no shard at all');
  // One shard: its counts come at the pace of one, 0.82 seconds in at 0.2 strength 7.744 px low, and a single ring closes
  // on its line, 46 characters.
  const single = runNamed('one shard');
  assert.ok(same([moving(atIn(single, 'counts', 0.82), single.of).written.filter((each) => each.x === 28 && each.y > 90 && each.y < 110).map((each) => [each.text, each.y, each.alpha]), at_('one shard', 'counts', 2.39), at_('one shard', 'counts', 2.79)],
    [[['all: 10 documents, download in 5, invoice in 6', 101.744, 0.2]], [[19.648, 77.648, 306.504, 24.704, RED, 1, 1.5]], [[25, 83, 295.8, 14, RED, 0.65, 1.5]]]), 'one shard');
  // Its rows come at the pace of the five documents the picture draws, not of all ten: 1.072 seconds in, 0.28 of the
  // way, 1.4 documents, and b2 at 0.4 strength 5.952 px low.
  assert.ok(same(moving(atIn(single, 'start', 1.072), single.of).written.filter((each) => each.x <= 78 && each.y > 80 && each.y < 320).map((each) => [each.text, each.y, each.alpha]),
    [['all', 94, 1], ['b1', 112, 1], ['download invoice', 112, 1], ['b2', 135.952, 0.4], ['download invoice', 135.952, 0.4]]), 'the rows of one shard at the pace of the five drawn');
  // A shard with no document before a full one: its line stands at 94 and gets its ring, and the line of y at 122, its
  // documents at 140 and 158; after a full one it has no line and no ring.
  assert.ok(same([at_('an empty shard before a full one', 'counts', 2.79), at_('an empty shard before a full one', 'shipped', 3.09), at_('an empty shard after a full one', 'counts', 2.79), at_('an empty shard after a full one', 'counts', 3.19)],
    [[[25, 83, 276.9, 14, RED, 0.65, 1.5], [19.648, 105.648, 287.604, 24.704, RED, 1, 1.5]], [[443, 129, 24.9, 14, RED, 0.9, 1.5], [437.648, 141.648, 35.604, 24.704, RED, 1, 1.5]], [[25, 83, 276.9, 14, RED, 0.65, 1.5]], []]),
    'an empty shard before and after a full one');
  // The rows at the pace of their number: with two documents, 0.88 seconds in, 0.2 of the way, 0.4 of a document has
  // come, and both lines come with y1, all at 0.4 strength 5.952 px low.
  const first = runNamed('an empty shard before a full one');
  assert.ok(same(moving(atIn(first, 'start', 0.88), first.of).written.filter((each) => each.x <= 78 && each.y > 80 && each.y < 320).map((each) => [each.text, each.y, each.alpha]),
    [['x', 99.952, 0.4], ['y', 127.952, 0.4], ['y1', 145.952, 0.4], ['download invoice', 145.952, 0.4]]), 'the rows at the pace of their number');
});

test('the whole picture in motion is the picture at rest moved as the steps say, with every ring where the captions point, in every run', () => {
  // What each run is, worked out by hand: the shards and the documents the picture draws, the first as shipped and the
  // first with the rule, and the number of its rings.
  assert.deepEqual(RUNS.map((c) => [c.name, rowsOf(c.traced).length, layoutOf(c.traced).count, c.traced.shipped.names[0] ?? '', c.traced.rule.names[0] ?? '', scheduleOf(c.traced).length]),
    [['the lesson', 2, 10, 'a1', 'b1', 12], ['a third shard with the best document, not drawn', 2, 10, 'm1', 'b1', 9], ['the same document first both ways', 2, 4, 'x1', 'x1', 11], ['a query of one word', 2, 5, 'y1', 'x1', 12],
      ['two shards with no document', 2, 0, '', '', 1], ['an empty shard before a full one', 2, 2, 'y1', 'y1', 9], ['an empty shard after a full one', 2, 2, 'y1', 'y1', 8], ['one shard', 1, 5, 'b1', 'b1', 10],
      ['no shard at all', 0, 0, '', '', 1]], 'what each run is');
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
  assert.equal(count, 1501 + 8 * 601, 'every moment counted');
  assert.ok(held > 900 && moved > 2550, `${held} moments with a ring, ${moved} in motion`);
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
  // Mid-fade at rest: every document that has come whole, the counts of a shard whole with its line, the heading and the
  // numbers whole as the bars start, each place whole, the two lines whole, and the practice line in its place at its
  // strength.
  const table = drawn(1.456).written.filter((each) => each.x <= 78 && each.y > 80 && each.y < 320).map((each) => [each.y, each.alpha]);
  assert.ok(same(table, [[94, 1], [112, 1], [112, 1], [130, 1], [130, 1], [148, 1], [148, 1], [166, 1], [166, 1], [184, 1], [184, 1]]), 'the documents');
  const heads = drawn(at('counts', 0.82)).written.filter((each) => each.x === 28 && each.y > 80 && each.y < 320).map((each) => [each.y, each.color, each.alpha]);
  const numbers = drawn(at('shipped', 0.52)).written.filter((each) => each.x === 216).map((each) => [each.y, each.alpha]);
  const places = drawn(at('shipped', 2.32)).written.filter((each) => each.x === 446).map((each) => [each.y, each.alpha]);
  assert.ok(same([heads, numbers, places], [[[94, INK, 1], [212, DIM, 1]], [72, ...ROWS].map((y) => [y, 1]), [[112, 1], [230, 1], [248, 1]]]), 'the counts, the numbers and the places');
  const lines = [drawn(at('whole', 0.65)), drawn(at('one', 0.65)), drawn(at('practice', 0.5))].map((picture) => picture.written.filter((each) => each.y > 320 && each.y < 380).map((each) => [each.y, each.alpha]));
  assert.ok(same(lines, [[[330, 1]], [[330, 1], [346, 1]], [[330, 1], [346, 1], [364, 0.2]]]), 'the line of the whole index, the line of one document, and the practice line');
});
