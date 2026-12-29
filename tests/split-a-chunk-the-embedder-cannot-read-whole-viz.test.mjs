// The lesson animation must replay the real functions: its trace is compared
// with the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes
// must stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, wordsOf, embed, match, asShipped, pieces, byTheRule, search, neverRead, cutEvery, nearlyEqual, two, listed, several, followed, ORDER,
  X_NOTE, STEP, CHUNK, ASK, TABLE, PARTS, W, H, COME } from '../scenarios/split-a-chunk-the-embedder-cannot-read-whole/visuals/embedLimitModel.js';
import { DROP, ease } from '../src/viz/lessonMotion.js';

const at = (relative) => new URL(`../scenarios/split-a-chunk-the-embedder-cannot-read-whole/python/fixtures/${relative}`, import.meta.url);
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
const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const fine = (value) => Math.round(value * 1000) / 1000;
const STOP = new Set(data.stop);
const SENTENCES = expected.featured.sentences, FLAT = SENTENCES.flat();
const ASKED = new Set(expected.questions[1].asked);
function seeded(seed) {
  let state = seed;
  return () => { state = (state * 1103515245 + 12345) % 2147483648; return (Math.floor(state / 65536) % 10000 + 0.5) / 10000; };
}
// A context that writes down what is drawn: texts and filled boxes.
function recorder() {
  const calls = new Set();
  const written = [], rects = [];
  const state = { globalAlpha: 1 };
  const ctx = new Proxy({}, {
    get: (target, name) => (name === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(name));
      if (name === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle, alpha: state.globalAlpha, align: state.textAlign });
      if (name === 'fillRect' && state.fillStyle !== BG) rects.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.fillStyle, alpha: state.globalAlpha });
      return undefined;
    }),
    set: (target, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written, rects };
}
// The scene without its motion: the picture at rest, which the figure draws for a reader who has turned motion off, and on which every step starts and ends.
const resting = (seconds, of = scene) => ({ ...of(seconds), motion: undefined });
const drawn = (seconds, of = scene) => { const out = recorder(); drawScene(out.ctx, resting(seconds, of)); return out; };
const moving = (seconds, of = scene) => { const out = recorder(); drawScene(out.ctx, of(seconds)); return out; };
// Places in the picture, worked out here. A line of the chunk stands at 92, 109, and 126, and a word begins 6.6
// units after the place of every character before it, from 36 on. A bar under a word is 2 units high, 3 units
// under the line, and one unit shorter than the word.
const lineY = (line) => 92 + 17 * line;
const wordX = (list, place, from = 36) => fine(from + 6.6 * list.slice(0, place).reduce((sum, word) => sum + word.length + 1, 0));
const chunkWords = (picture) => picture.written.filter((entry) => entry.x < 570 && entry.y > 85 && entry.y < 150).map((entry) => [entry.text, fine(entry.x), entry.y, entry.color]);
const wanted = (colorOf) => SENTENCES.flatMap((sentence, line) => sentence.map((word, place) => [word, wordX(sentence, place), lineY(line), colorOf(SENTENCES.slice(0, line).flat().length + place, line)]));
const notes = (picture) => picture.written.filter((entry) => entry.x === 580).map((entry) => [entry.text, entry.y, entry.color]);
const marks = (picture) => picture.rects.filter((rect) => rect.h === 2).map((rect) => [fine(rect.x), rect.y, fine(rect.w), rect.color]);
const pieceBars = (picture) => picture.rects.filter((rect) => rect.x === 28 && rect.w === 3).map((rect) => [rect.y, rect.h, rect.color]);
const texts = (picture, test_) => picture.written.filter(test_).map((entry) => [entry.text, fine(entry.x), entry.y, entry.color]);
const partBars = (picture) => picture.rects.filter((rect) => rect.h === 7).map((rect) => [rect.x, rect.y, fine(rect.w), rect.color]);
const results = (picture) => picture.written.filter((entry) => entry.y > 376 && entry.y < 430);
const other = (changes) => { const given = { ...data, ...changes }; const traced = buildTrace(given); const line = buildTimeline(traced); return { given, traced, line, words: line.beats.map((beat) => beat.caption).join(' '), of: (seconds) => sceneAt(line, traced, given, seconds) }; };
const markOf = (word, line, color) => { const place = SENTENCES[line].indexOf(word); return [wordX(SENTENCES[line], place), lineY(line) + 3, fine(word.length * 6.6 - 1), color]; };

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual([trace.chunks.map((chunk) => chunk.pieces), trace.words, trace.neverRead, trace.vectors, trace.right, trace.questions.map((row) => [row.shipped, row.ruled, row.shippedScore, row.ruledScore, row.piece]), trace.featured.question, trace.featured.ownScore, trace.practice],
    [[[16, 14, 12], [10], [12, 13, 12], [14], [14, 12, 10], [13], [13]], 165, 55, { shipped: 7, ruled: 13 }, { shipped: 2, ruled: 5 },
      [['refunds', 'refunds', 0.447214, 0.447214, 0], ['cards', 'refunds', 0.447214, 0.566947, 1], ['links', 'exports', 0.316228, 0.632456, 2], ['seats', 'keys', 0.333333, 0.5, 1], ['password', 'password', 0.534522, 0.534522, 0]], 1, 0.166667,
      { long: 45, every: [20, 20, 5], parts: [15, 15, 15] }]);
  // The parts of the port, against ones made another way and against what they must hold, on seeded input.
  const next = seeded(1265);
  const vocabulary = [...data.stop.slice(0, 6), ...Array.from({ length: 30 }, (_, number) => `w${number}`)];
  for (let round = 0; round < 150; round += 1) {
    const some = Array.from({ length: Math.floor(next() * 45) }, () => vocabulary[Math.floor(next() * vocabulary.length)]);
    const limit = 5 + Math.floor(next() * 30);
    assert.deepEqual([...embed(some, limit, STOP)].sort(), [...new Set(some.filter((word, place) => place < limit && !data.stop.includes(word)))].sort(), `the embedder, round ${round}`);
    const one = new Set(Array.from({ length: Math.floor(next() * 8) }, () => `w${Math.floor(next() * 12)}`)), another = new Set(Array.from({ length: Math.floor(next() * 8) }, () => `w${Math.floor(next() * 12)}`));
    const way = one.size && another.size ? [...one].filter((word) => another.has(word)).length / (Math.sqrt(one.size) * Math.sqrt(another.size)) : 0;
    assert.ok(Math.abs(match(one, another) - way) < 1e-12 && match(one, another) === match(another, one), `the match, round ${round}`);
    const lengths = Array.from({ length: 1 + Math.floor(next() * 6) }, () => 3 + Math.floor(next() * 12));
    let number = 0;
    const text = `${lengths.map((length) => Array.from({ length }, () => { number += 1; return `v${number}`; }).join(' ')).join('. ')}.`;
    const room = 14 + Math.floor(next() * 20);
    const mine = pieces(text, room);
    assert.deepEqual([mine.flat(), mine.every((piece) => piece.length <= room), mine.map((piece) => piece.length).reduce((sum, size) => sum + size, 0)], [wordsOf(text), true, number], `the pieces keep every word, round ${round}`);
    const ends = new Set(lengths.map((_, place) => lengths.slice(0, place + 1).reduce((sum, length) => sum + length, 0)));
    let held = 0;
    mine.forEach((piece, place) => {
      held += piece.length;
      assert.ok(ends.has(held), `a piece ends where a sentence ends, round ${round}`);
      if (place < mine.length - 1) assert.ok(piece.length + lengths[[...ends].sort((a, b) => a - b).indexOf(held) + 1] > room, `a piece takes every sentence that fits, round ${round}`);
    });
    const long = Array.from({ length: 1 + Math.floor(next() * 200) }, (_, place) => `u${place}`), most = 1 + Math.floor(next() * 40);
    const parts = nearlyEqual(long, most).map((piece) => piece.length);
    assert.deepEqual([nearlyEqual(long, most).flat(), parts.length, Math.max(...parts) - Math.min(...parts) <= 1, Math.max(...parts) <= most], [long, Math.ceil(long.length / most), true, true], `nearly equal parts, round ${round}`);
    assert.deepEqual([cutEvery(long, most).flat(), cutEvery(long, most).slice(0, -1).every((piece) => piece.length === most)], [long, true], `a cut every so many words, round ${round}`);
  }
  const shipped = asShipped(data.chunks, 20, STOP), ruled = byTheRule(data.chunks, 20, STOP);
  assert.deepEqual([wordsOf('A refund, sent. Twice.'), wordsOf(''), data.chunks.every(([, text]) => wordsOf(text).join(' ') === text.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean).join(' ')), [...shipped[0][1]].sort(), shipped.map(([name]) => name), ruled.map(([name]) => name),
    pieces(data.chunks[0][1], 20).map((piece) => piece.length), pieces(data.chunks[0][1], 30).map((piece) => piece.length), pieces('', 20), neverRead(data.chunks, 20), neverRead(data.chunks, 42), search('x', [['one', new Set(['x', 'y'])], ['two', new Set(['x', 'y'])]], 20, STOP),
    search('nothing of this is there', shipped, 20, STOP), search(`${'x '.repeat(20)}y`, [['one', new Set(['x', 'a', 'b', 'c'])], ['two', new Set(['y'])]], 20, STOP), match(new Set(), new Set(['a'])), match(new Set(['a', 'b', 'c', 'd']), new Set(['a'])),
    two(0.566947), listed([16]), listed(['a', 'b']), listed([16, 14, 12]), several(1, 'word', 'words'), several(22, 'word', 'words'), ORDER.slice(0, 3), followed(trace).pieceOf, followed(trace).own, followed(trace).rival, followed(trace).found],
    [['a', 'refund', 'sent', 'twice'], [], true, ['arrive', 'business', 'card', 'days', 'five', 'paid', 'refund', 'sent', 'takes'], ['refunds', 'cards', 'exports', 'links', 'keys', 'seats', 'password'],
      ['refunds', 'refunds', 'refunds', 'cards', 'exports', 'exports', 'exports', 'links', 'keys', 'keys', 'keys', 'seats', 'password'], [16, 14, 12], [30, 12], [], 55, 0, 'one', null, 'one', 0, 0.5,
      '0.57', '16', 'a and b', '16, 14, and 12', '1 word', '22 words', ['first', 'second', 'third'], [0, 1, 2], ['card'], ['closed', 'card'], ['card', 'closed', 'money']]);
  assert.throws(() => pieces(data.chunks[0][1], 15), /a sentence of 16 words does not fit into 15/);
  assert.equal(search('x', [['far', new Set(['x', ...Array.from({ length: 40 }, (_, place) => `v${place}`)])]], 20, STOP), 'far', 'a match is a match, however low: one shared word in a vector of 41 words is found');
  assert.throws(() => buildTrace({ ...data, limit: 12 }), RangeError, 'a limit that a sentence does not fit is refused, and no picture is drawn of it');
  // Other inputs, on which the words fall another way: an embedder that reads every chunk whole, one with room for
  // two sentences, one that reads 16 words, and other questions.
  const wide = other({ limit: 42 }), roomy = other({ limit: 30 }), narrow = other({ limit: 16 }), exports_ = other({ questions: [data.questions[2], data.questions[4]] }), keys = other({ questions: [data.questions[3]] });
  const last = (some) => drawn(999, some.of);
  const afterCut = (some) => drawn(some.line.beats[1].start + some.line.beats[1].duration - 0.01, some.of);
  const easy = other({ questions: [data.questions[0], data.questions[4]] }), short = other({ questions: [data.questions[4]] }), copy = other({ chunks: [...data.chunks, ['copy', data.chunks[6][1]]] });
  assert.deepEqual([easy.traced.right, followed(easy.traced).wrong, easy.words.includes('A question asks: how many business days does a refund take. The vector of refunds holds refund, business, and days and matches with 0.45, which is the best match, so refunds is found.'),
    easy.words.includes('Now the first piece holds refund, business, and days. It matches the question with 0.45 and refunds is found.'), texts(last(easy), (entry) => entry.y === 183), texts(last(easy), (entry) => entry.y === 200 || entry.y === 216),
    marks(last(easy)).map((mark) => mark[3])],
    [{ shipped: 2, ruled: 2 }, false, true, true, [], [['as shipped: refunds matches with 0.45, the best match: refunds is found', 36, 200, DIM], ['with the rule: piece 1 of refunds matches with 0.45: refunds is found', 36, 216, GREEN]], [GREEN, GREEN, GREEN, INK]],
    'when no question goes wrong the picture follows the first one: no other chunk is shown, the score as shipped is not red, and the word days in the third piece keeps a bright bar while the three words in the first piece get green ones');
  assert.deepEqual([short.traced.chunks[6], short.words.includes('The chunk password has 13 words in 1 sentence.'), short.words.includes('It has no more than 20 words, so every word of it is read.'), short.words.includes('13 words fit into 20, so the chunk stays whole and gets one vector.'),
    short.words.includes('Its one vector holds reset and password. It matches the question with 0.53 and password is found.'), notes(afterCut(short)), chunkWords(afterCut(short)).every((entry) => entry[3] === INK), notes(last(short)), pieceBars(last(short)),
    texts(last(short), (entry) => entry.y === 216).map((entry) => entry[0])],
    [{ name: 'password', words: 13, read: 13, pieces: [13] }, true, true, true, true, [], true, [['one piece: 13 words, one vector', 92, GREEN]], [[82, 14, GREEN]], ['with the rule: password matches with 0.53: password is found']],
    'a chunk that fits: every word is read, no word turns red, there is no note about words that were never read, and the rule leaves it as one piece');
  assert.deepEqual([copy.traced.vectors, copy.traced.questions[4].shipped, copy.traced.questions[4].ruled, copy.traced.questions[4].piece], [{ shipped: 8, ruled: 14 }, 'password', 'password', 0], 'a chunk that stands twice: of two equal matches the first is found, and its piece is the first');
  assert.deepEqual([wide.traced.right, wide.traced.vectors, wide.traced.neverRead, wide.traced.questions.map((row) => row.shipped), wide.words.includes('It has no more than 42 words, so every word of it is read.'),
    wide.words.includes('Of its words, card, closed, and money are in the vector of refunds, which matches with 0.33. The chunk cards holds closed and card and matches with 0.45, so cards is found.'), wide.words.includes('42 words fit into 42, so the chunk stays whole and gets one vector.'),
    wide.words.includes('With the rule the question still finds cards, which matches with 0.45. Here the limit was not what stood in the way.'), wide.words.includes('No chunk was split, so there are 7 vectors as before.'), notes(afterCut(wide)).length + chunkWords(afterCut(wide)).filter((entry) => entry[3] === RED).length,
    pieceBars(last(wide)), notes(last(wide)),
    chunkWords(last(wide)).every((entry) => entry[3] === INK), marks(last(wide)).filter((mark) => mark[3] === GREEN).length, texts(last(wide), (entry) => entry.y === 216), texts(last(wide), (entry) => entry.x === 500 && entry.y === 271)],
    [{ shipped: 4, ruled: 4 }, { shipped: 7, ruled: 7 }, 0, ['refunds', 'cards', 'exports', 'keys', 'password'], true, true, true, true, true, 0, [[82, 48, GREEN]], [['one piece: 42 words, one vector', 92, GREEN]], true, 0,
      [['with the rule: cards still matches best, with 0.45', 36, 216, RED]], [['cards', 500, 271, RED]]],
    'an embedder that reads all 42 words drops nothing, and still sends the question about the closed card to cards: the words say so, one green bar spans the three lines, and no mark is green');
  assert.deepEqual([roomy.traced.right, roomy.traced.vectors, roomy.traced.neverRead, followed(roomy.traced).pieceOf, roomy.words.includes('It reads the first 30 words and stops just before the word a. No error is raised, and 12 words are in no vector.'),
    roomy.words.includes('of 30 and 12 words, and each piece gets a vector'), pieceBars(last(roomy)), notes(last(roomy))],
    [{ shipped: 3, ruled: 4 }, { shipped: 7, ruled: 10 }, 25, [0, 0, 1], true, true, [[82, 31, GREEN], [116, 14, GREEN]], [['piece 1: 30 words, a vector of its own', 92, GREEN], ['piece 2: 12 words, a vector of its own', 126, GREEN]]],
    'with room for 30 words the first two sentences are one piece: one green bar spans two lines, and its note stands at the first of them');
  assert.deepEqual([narrow.traced.right, narrow.traced.neverRead, narrow.traced.practice, narrow.words.includes('It reads the first 16 words and stops just before the word if.'), narrow.words.includes('it leaves a last part of 13 words'), partBars(last(narrow)).map((bar) => [bar[2], bar[3]]),
    notes(afterCut(narrow))],
    [{ shipped: 2, ruled: 5 }, 67, { long: 45, every: [16, 16, 13], parts: [15, 15, 15] }, true, true, [[64, DIM], [64, DIM], [52, DIM], [60, AMBER], [60, AMBER], [60, AMBER]], [['16 words read, 26 never read: no error', 109, RED]]],
    'an embedder that reads 16 words: 67 words are in no vector, a cut every 16 words leaves no part that is short enough to be red, and the note stands beside the second line, where the first word that was dropped stands');
  assert.deepEqual([followed(exports_.traced).row.gold, exports_.traced.right, exports_.words.includes('Of its words, none is in the vector of exports, which matches with 0.00. The chunk links holds link and valid and matches with 0.32, so links is found.'),
    exports_.words.includes('Now the third piece holds download, link, valid, and days. It matches the question with 0.63, more than the 0.32 of links, and exports is found.'), exports_.words.includes('Of 2 questions, the right chunk is found for 1 as shipped and for 2 with the rule.'),
    marks(last(exports_)).filter((mark) => mark[3] === GREEN).length, texts(last(exports_), (entry) => entry.y === 72).map((entry) => entry[0]), keys.words.includes('Of 1 question, the right chunk is found for 0 as shipped and for 1 with the rule.'),
    keys.words.includes('Of its words, only key is in the vector of keys, which matches with 0.14.'), texts(last(keys), (entry) => entry.y > 250 && entry.y < 340).map((entry) => [entry[0], entry[2]])],
    ['exports', { shipped: 1, ruled: 2 }, true, true, true, 4, ['chunk exports: 37 words in 3 sentences'], true, true, [['who gets a mail before a key is turned off', 256], ['seats', 256], ['keys', 256], ['0 of 1 right', 273], ['1 of 1 right', 273]]],
    'other questions: the picture follows the chunk of the first question that goes wrong, and the words count one question as one');
  for (const some of [wide, roomy, narrow, exports_, keys, easy, short, copy]) {
    assert.ok(!/undefined|null|NaN/.test(some.words), some.words);
    for (let t = 0; t <= some.line.duration; t += 1.7) assert.ok(drawn(t, some.of).written.every((entry) => !/undefined|null|NaN/.test(entry.text)));
  }
  assert.deepEqual([data.limit, data.chunks.length, data.questions.length, data.chunks[1], data.stop.length], [20, 7, 5, ['cards', 'A closed card can be replaced on the billing page.'], 32], 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['start', 'cut', 'ask', 'split', 'found', 'all', 'practice']);
});

test('captions state the measured results, in the numbers the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ["Orbit's embedder reads 20 words of a chunk and no more. The chunk refunds has 42 words in 3 sentences.", 'It reads the first 20 words and stops just before the word closed. No error is raised, and 22 words are in no vector.',
    'A question asks: where does the money go if my card was closed. Of its words, only card is in the vector of refunds, which matches with 0.17. The chunk cards holds closed and card and matches with 0.45, so cards is found.',
    'The rule measures the chunk against the limit first: 42 words do not fit into 20. So it is split into pieces of whole sentences that fit, of 16, 14, and 12 words, and each piece gets a vector under the name refunds.',
    'Now the second piece holds card, closed, and money. It matches the question with 0.57, more than the 0.45 of cards, and refunds is found.', 'Of 5 questions, the right chunk is found for 2 as shipped and for 5 with the rule. The price is 13 vectors where there were 7.',
    'a sentence of 45 words fits no piece. Cut every 20 words, it leaves a last part of 5 words,', 'Cut into parts of nearly equal length, it gives 15, 15, and 15.']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ['chunk     words  read  pieces', 'refunds      42    20       3', 'cards        10    10       1', 'keys         36    20       3', 'as shipped: 7 vectors; 55 of 165 words are in no vector', 'the rule: 13 vectors; every word is in a vector',
    'where does the money go if my card was closed   cards       refunds', 'for how many days is a download link valid      links       exports', 'who gets a mail before a key is turned off      seats       keys',
    'as shipped: the right chunk for 2 of 5 questions', 'the rule: the right chunk for 5 of 5 questions\nOK']) assert.ok(output.includes(printed), printed);
  for (const printed of ['a sentence of 45 words and a limit of 20: pieces of 15, 15, 15 words', 'the whole text: pieces of 17, 15, 15, 15, 9 words']) assert.ok(practiceOutput.includes(printed), printed);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('the embedder reads 20 words of the chunk, one after another, and the 22 words after them turn red', () => {
  const start = drawn(endOf('start'));
  assert.deepEqual([chunkWords(start), texts(start, (entry) => entry.y === 72), notes(start), marks(start), FLAT.length, SENTENCES.map((sentence) => sentence.length), FLAT[20]],
    [wanted(() => DIM), [['chunk refunds: 42 words in 3 sentences', 36, 72, DIM]], [], [], 42, [16, 14, 12], 'closed'], 'the chunk stands as three lines, a line for a sentence, and no word is bright before the embedder reads');
  const reading = beatOf('cut').start + 0.3 + 1.0;
  assert.deepEqual([scene(reading).read, chunkWords(drawn(reading)), notes(drawn(reading))], [10, wanted((place) => (place < 10 ? INK : DIM)), []], 'the words turn bright one after another, in the order in which they are read');
  const read = beatOf('cut').start + 2.7;
  assert.deepEqual([scene(read).read, scene(read).dropped, chunkWords(drawn(read)), notes(drawn(read))], [20, 0, wanted((place) => (place < 20 ? INK : DIM)), []], 'after 20 words the embedder stops');
  const cut = drawn(endOf('cut'));
  assert.deepEqual([chunkWords(cut), notes(cut), chunkWords(cut).filter((entry) => entry[3] === RED).length, chunkWords(cut).find((entry) => entry[3] === RED), texts(cut, (entry) => entry.y > 150 && entry.y < 376).length],
    [wanted((place) => (place < 20 ? INK : RED)), [['20 words read, 22 never read: no error', 109, RED]], 22, ['closed', wordX(SENTENCES[1], 4), 109, RED], 0],
    'the 22 words after the limit are red, from the word closed on, and a note beside the line in which the embedder stops says that no error was raised');
  assert.deepEqual([wordX(SENTENCES[0], 0), wordX(SENTENCES[0], 1), wordX(SENTENCES[0], 15), wordX(SENTENCES[1], 4), fine(36 + 6.6 * 71 + 6 * 6.6 * 1.1) < 570, STEP, CHUNK], [36, 49.2, 504.6, 148.2, true, 6.6, { left: 36, head: 72, first: 92, line: 17, note: 580, bar: 28 }],
    'a word begins 6.6 units after every character before it, and the longest line ends before the notes begin');
});

test('a question about the red words finds another chunk, and after the split the same question finds its own', () => {
  const ask = drawn(endOf('ask'));
  const rival = expected.featured.rival;
  assert.deepEqual([texts(ask, (entry) => entry.y === 166), texts(ask, (entry) => entry.y === 183), marks(ask), texts(ask, (entry) => entry.y === 200 || entry.y === 216)],
    [[['question: where does the money go if my card was closed', 36, 166, INK], ['its words that count: card, closed, go, money', 470, 166, DIM]], [['chunk cards:', 36, 183, DIM], ...rival.map((word, place) => [word, wordX(rival, place, fine(36 + 13 * 6.6)), 183, INK])],
      [markOf('card', 0, INK), markOf('card', 1, INK), markOf('closed', 1, RED), markOf('money', 1, RED), [wordX(rival, 1, fine(36 + 13 * 6.6)), 186, fine(6 * 6.6 - 1), INK], [wordX(rival, 2, fine(36 + 13 * 6.6)), 186, fine(4 * 6.6 - 1), INK]],
      [['as shipped: cards matches with 0.45 and refunds with 0.17: cards is found', 36, 200, RED]]],
    'a bar under card is bright in both chunks; the bars under closed and money in the chunk refunds are red, because those words are in no vector');
  assert.deepEqual([[...ASKED].filter((word) => FLAT.slice(0, 20).includes(word)), [...ASKED].filter((word) => FLAT.slice(20).includes(word)), [...ASKED].filter((word) => rival.includes(word)), fine(1 / Math.sqrt(4 * 9)), fine(2 / Math.sqrt(4 * 5)), fine(3 / Math.sqrt(4 * 7))],
    [['card'], ['closed', 'money'], ['card', 'closed'], 0.167, 0.447, 0.567], 'of the words of the question only card is among the 20 that are read, and closed and money come after them; one shared word of four against a vector of nine words gives 0.17, two against a vector of five give 0.45, and three against a vector of seven give 0.57');
  const early = beatOf('ask').start + 1.8;
  assert.deepEqual([marks(drawn(early)).length, texts(drawn(early), (entry) => entry.y === 183).length, texts(drawn(early), (entry) => entry.y === 200).length, texts(drawn(beatOf('ask').start + 1.0), (entry) => entry.y === 183).length], [0, 1 + rival.length, 0, 0],
    'the question comes first, then the chunk that is found, then the bars under the words, and then the scores');
  const half = beatOf('split').start + 0.5 + 1.0;
  assert.deepEqual([scene(half).split, chunkWords(drawn(half)), notes(drawn(half)), pieceBars(drawn(half))],
    [2, wanted((place, line) => (line < 2 ? INK : RED)), [['piece 1: 16 words, a vector of its own', 92, GREEN], ['piece 2: 14 words, a vector of its own', 109, GREEN]], [[82, 14, GREEN], [99, 14, GREEN]]],
    'the pieces come one after another: a piece that has its vector is bright, and the sentence that is still waiting is red');
  const split = drawn(endOf('split'));
  assert.deepEqual([chunkWords(split), notes(split), pieceBars(split), marks(split).map((mark) => mark[3])],
    [wanted(() => INK), [['piece 1: 16 words, a vector of its own', 92, GREEN], ['piece 2: 14 words, a vector of its own', 109, GREEN], ['piece 3: 12 words, a vector of its own', 126, GREEN]], [[82, 14, GREEN], [99, 14, GREEN], [116, 14, GREEN]], [INK, INK, INK, INK, INK, INK]],
    'three pieces, each with a green bar and a note, and every word of the chunk is bright: the note about the words that were never read is gone');
  const found = drawn(endOf('found'));
  assert.deepEqual([marks(found).slice(0, 4), texts(found, (entry) => entry.y === 216), texts(drawn(beatOf('found').start + 1.2), (entry) => entry.y === 216).length, marks(drawn(beatOf('found').start + 1.2)).filter((mark) => mark[3] === GREEN).length],
    [[markOf('card', 0, INK), markOf('card', 1, GREEN), markOf('closed', 1, GREEN), markOf('money', 1, GREEN)], [['with the rule: piece 2 of refunds matches with 0.57: refunds is found', 36, 216, GREEN]], 0, 3],
    'the three words of the question in the second piece get green bars, and then the score of that piece is written');
  assert.deepEqual([ASK, fine(36 + 13 * 6.6), 470 + 45 * 6.3 * 1.1 < W, 36 + 55 * 6.3 * 1.1 < 470], [{ question: 166, rival: 183, shipped: 200, ruled: 216, count: 470 }, 121.8, true, true]);
});

test('a table gives the chunk that each way finds for every question, and two rows of bars the practice variation', () => {
  const all = drawn(endOf('all'));
  const rows = expected.questions;
  assert.deepEqual([texts(all, (entry) => entry.y === 240), texts(all, (entry) => entry.y >= 256 && entry.y < 331 && entry.x === 28), texts(all, (entry) => entry.y >= 256 && entry.y < 331 && entry.x === 380), texts(all, (entry) => entry.y >= 256 && entry.y < 331 && entry.x === 500), texts(all, (entry) => entry.y === 333),
    results(all).map((entry) => [entry.text, entry.color])],
    [[['question', 28, 240, DIM], ['as shipped', 380, 240, RED], ['with the rule', 500, 240, GREEN]], rows.map((row, place) => [row.text, 28, 256 + 15 * place, place === 1 ? INK : DIM]), rows.map((row, place) => [row.shipped, 380, 256 + 15 * place, row.shipped === row.gold ? DIM : RED]),
      rows.map((row, place) => [row.ruled, 500, 256 + 15 * place, GREEN]), [['2 of 5 right', 380, 333, RED], ['5 of 5 right', 500, 333, GREEN]],
      [['as shipped: 7 vectors, 55 of 165 words in no vector, the right chunk for 2 of 5 questions', RED], ['with the rule: 13 vectors, every word in a vector, the right chunk for 5 of 5 questions', GREEN]]],
    'five questions: as shipped cards, links, and seats are red, and with the rule every chunk is the right one, in green');
  const part = beatOf('all').start + 0.3 + 0.5;
  assert.deepEqual([scene(part).shippedRow, texts(drawn(part), (entry) => entry.y >= 256 && entry.y < 331 && entry.x === 380).length, texts(drawn(part), (entry) => entry.y === 333).length, texts(drawn(part), (entry) => entry.x === 500).length], [3, 3, 0, 0], 'the questions come one after another, and the count after the last');
  const some = beatOf('all').start + 1.9 + 0.5;
  assert.deepEqual([scene(some).ruleRow, texts(drawn(some), (entry) => entry.y >= 256 && entry.y < 331 && entry.x === 500).length, texts(drawn(some), (entry) => entry.y === 333).map((entry) => entry[0])], [3, 3, ['2 of 5 right']], 'the column of the rule comes after the column as shipped, and its count after its last row');
  const growing = beatOf('practice').start + 0.5 + 0.5;
  assert.ok(scene(growing).practiceBars > 0.3 && scene(growing).practiceBars < 0.6 && Math.abs(partBars(drawn(growing))[0][2] - 80 * scene(growing).practiceBars) < 0.002 && texts(drawn(growing), (entry) => entry.x === 520).length === 0 && partBars(drawn(endOf('all'))).length === 0,
    'the bars of the practice variation grow, and their sizes are written when they are whole');
  const practice = drawn(endOf('practice'));
  assert.deepEqual([partBars(practice), texts(practice, (entry) => entry.y === 352 || entry.y === 368), results(practice).map((entry) => [entry.text, entry.color])[2]],
    [[[300, 345, 80, DIM], [386, 345, 80, DIM], [472, 345, 20, RED], [300, 361, 60, AMBER], [366, 361, 60, AMBER], [432, 361, 60, AMBER]],
      [['practice: a sentence of 45 words', 28, 352, AMBER], ['a cut every 20 words: 20, 20, 5', 520, 352, DIM], ['parts of nearly equal length: 15, 15, 15', 520, 368, AMBER]],
      ['practice: a sentence of 45 words is cut into parts of 15, 15, and 15 words, and not into 20, 20, and 5', AMBER]],
    'a cut every 20 words gives two long bars and a short red one; parts of nearly equal length give three amber bars of the same width, and both rows are as long as the sentence');
  assert.deepEqual([4 * (20 + 20 + 5) + 2 * 6, 4 * 45 + 2 * 6, TABLE, PARTS, 500 + 13 * 6.3 * 1.1 < W, 472 + 20 < 520], [192, 192, { head: 240, first: 256, row: 15, shipped: 380, ruled: 500 }, { every: 352, parts: 368, left: 300, word: 4, gap: 6, note: 520 }, true, true]);
});

test('the steps come in order: the chunk, what is read of it, the question, the split, the question again, and all the questions', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where = `at ${t.toFixed(2)}`;
    assert.ok([now.read, now.split, now.shippedRow, now.ruleRow].every((count) => Number.isInteger(count) && count >= 0) && now.read <= 20 && now.split <= 3 && now.shippedRow <= 5 && now.ruleRow <= 5, where);
    if (now.read > 0) assert.equal(now.chunk, 1, where);
    if (now.dropped > 0) assert.equal(now.read, 20, where);
    if (now.question > 0) assert.equal(now.dropped, 1, where);
    if (now.rival > 0) assert.equal(now.question, 1, where);
    if (now.marks > 0) assert.equal(now.rival, 1, where);
    if (now.shippedScore > 0) assert.equal(now.marks, 1, where);
    if (now.split > 0) assert.equal(now.shippedScore, 1, where);
    if (now.ruleMarks > 0) assert.equal(now.split, 3, where);
    if (now.ruleScore > 0) assert.equal(now.ruleMarks, 1, where);
    if (now.shippedRow > 0) assert.equal(now.ruleScore, 1, where);
    if (now.shippedLine > 0) assert.equal(now.shippedRow, 5, where);
    if (now.ruleRow > 0) assert.equal(now.shippedLine, 1, where);
    if (now.ruleLine > 0) assert.equal(now.ruleRow, 5, where);
    if (now.practiceBars > 0) assert.equal(now.ruleLine, 1, where);
    if (now.practiceLine > 0) assert.equal(now.practiceBars, 1, where);
  }
  // At every moment the picture agrees with itself: a word is bright when the embedder has read it or its piece
  // has a vector, and red only when it was dropped and its piece has none; a note for every piece; bars under
  // the words of the question only once the question and the other chunk stand; a row of the table for every
  // question that has come; and each result with its step.
  const sizes = [16, 14, 12];
  for (let t = 0; t <= timeline.duration; t += 0.1) {
    const picture = drawn(t);
    const now = scene(t);
    const where = `at ${t.toFixed(1)}`;
    const inPieces = sizes.slice(0, now.split).reduce((sum, size) => sum + size, 0);
    const colors = chunkWords(picture).map((entry) => entry[3]);
    assert.deepEqual([colors.length, colors.filter((color) => color === INK).length, colors.filter((color) => color === RED).length], [now.chunk > 0 ? 42 : 0, now.chunk > 0 ? Math.max(inPieces, now.read) : 0, now.dropped > 0 ? 42 - Math.max(inPieces, 20) : 0], where);
    assert.deepEqual([notes(picture).filter((note) => note[2] === GREEN).length, notes(picture).filter((note) => note[2] === RED).length, pieceBars(picture).length], [now.split, now.dropped > 0 && now.split === 0 ? 1 : 0, now.split], where);
    assert.deepEqual([marks(picture).length, marks(picture).filter((mark) => mark[3] === GREEN).length], [now.marks > 0 ? 6 : 0, now.ruleMarks > 0 ? 3 : 0], where);
    assert.deepEqual([texts(picture, (entry) => entry.y >= 256 && entry.y < 331 && entry.x === 380).length, texts(picture, (entry) => entry.y >= 256 && entry.y < 331 && entry.x === 500).length], [now.shippedRow, now.ruleRow], where);
    assert.equal(partBars(picture).length, now.practiceBars > 0 ? 6 : 0, where);
    assert.equal(results(picture).length, (now.shippedLine > 0 ? 1 : 0) + (now.ruleLine > 0 ? 1 : 0) + (now.practiceLine > 0 ? 1 : 0), where);
    assert.deepEqual([texts(picture, (entry) => entry.y === 200).length, texts(picture, (entry) => entry.y === 216).length], [now.shippedScore > 0 ? 1 : 0, now.ruleScore > 0 ? 1 : 0], where);
  }
  assert.deepEqual([results(drawn(endOf('found'))).length, results(drawn(beatOf('all').start + 1.85)).map((entry) => entry.color), results(drawn(endOf('all'))).map((entry) => entry.color)], [0, [RED], [RED, GREEN]], 'the result as shipped comes before the result of the rule, and the practice variation waits for its own step');
});

test('the final scene holds the chunk in three pieces, the question, the table, the practice bars, and the three results, and drawScene runs against a bare 2D context at sampled moments', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  const fields = (now) => [now.chunk, now.read, now.dropped, now.question, now.rival, now.marks, now.shippedScore, now.split, now.ruleMarks, now.ruleScore, now.shippedRow, now.shippedLine, now.ruleRow, now.ruleLine, now.practiceBars, now.practiceLine];
  assert.deepEqual(fields(end), [1, 20, 1, 1, 1, 1, 1, 3, 1, 1, 5, 1, 5, 1, 1, 1]);
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    const values = fields(now);
    if (before) values.forEach((value, index) => assert.ok(value >= before[index] - 1e-9, `nothing is taken back at ${t}`));
    assert.ok(now.caption.length > 20);
    before = values;
  }
  const { ctx, calls, written } = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, resting(t));
  written.length = 0;
  drawScene(ctx, resting(timeline.duration));
  for (const needs of ['fillRect', 'fillText']) assert.ok(calls.has(needs), needs);
  const said = written.map((entry) => entry.text);
  for (const text of ['an embedder reads 20 words: what becomes of the rest of a chunk?', 'a bright word is in a vector; a red word is in none; a bar marks a word of the question', 'chunk refunds: 42 words in 3 sentences', 'question: where does the money go if my card was closed',
    'as shipped: cards matches with 0.45 and refunds with 0.17: cards is found', 'with the rule: piece 2 of refunds matches with 0.57: refunds is found', 'as shipped: 7 vectors, 55 of 165 words in no vector, the right chunk for 2 of 5 questions',
    'with the rule: 13 vectors, every word in a vector, the right chunk for 5 of 5 questions', 'practice: a sentence of 45 words is cut into parts of 15, 15, and 15 words, and not into 20, 20, and 5', 'a word in a vector', 'as shipped: a word in no vector',
    'the rule: a piece that fits', 'practice: a part']) assert.ok(said.includes(text), text);
  assert.deepEqual(written.filter((entry) => entry.y > 376 && entry.y < 430).map((entry) => [entry.color, entry.x, entry.y]), [[RED, X_NOTE, 386], [GREEN, X_NOTE, 404], [AMBER, X_NOTE, 422]]);
  const last = drawn(timeline.duration);
  assert.deepEqual([last.rects.filter((rect) => rect.y > 430).map((rect) => [rect.x, rect.y, rect.w, rect.h, rect.color]), last.written.filter((entry) => entry.y === 451).map((entry) => [entry.text, entry.x, entry.color])],
    [[[29, 444, 18, 6, INK], [206, 444, 18, 6, RED], [466, 444, 18, 6, GREEN], [700, 444, 18, 6, AMBER]], [['a word in a vector', 54, DIM], ['as shipped: a word in no vector', 231, DIM], ['the rule: a piece that fits', 491, DIM], ['practice: a part', 725, DIM]]], 'the key');
  assert.deepEqual([last.written.filter((entry) => entry.y < 60).map((entry) => [entry.x, entry.y, entry.color]), last.written.every((entry) => entry.alpha === 1), 725 + 16 * 6.3 * 1.1 < W, 231 + 31 * 6.3 * 1.1 < 466, 491 + 27 * 6.3 * 1.1 < 700], [[[28, 30, INK], [28, 50, DIM]], true, true, true, true]);
  const picture = (seconds) => { const out = drawn(seconds); return JSON.stringify([out.written, out.rects]); };
  assert.equal(picture(timeline.duration), picture(timeline.duration + 60), 'the still picture is the frame the animation rests on');
});

// ------------------------------------------------------------------ the motion
// The motion, worked out here from the steps and from the moments at which the parts come, and not from the model: a part that starts `from` seconds into
// the step of `kind` and lasts `long` seconds has not come before that step, has come all the way after it, and in it has come this far; a progress within
// a billionth of its start or of its end is that start or that end. A text that fades in rises DROP px into its place as it does.
const four = (value) => (typeof value === 'number' ? Math.round(value * 1e4) / 1e4 : value);
const when = (kind, seconds) => beatOf(kind).start + seconds;
const snapped = (p) => (p > 1 - 1e-9 ? 1 : (p < 1e-9 ? 0 : p));
const stepAt = (line, t) => { const found = line.beats.findIndex((beat) => t < beat.start + beat.duration); return found < 0 ? line.beats.length - 1 : found; };
const progressOf = (line, t, kind, from, long) => {
  const now = stepAt(line, t), of = line.beats.findIndex((beat) => beat.kind === kind);
  return now === of ? snapped(Math.max(0, Math.min(1, ((t - line.beats[of].start) - from) / long))) : (now > of ? 1 : 0);
};
const sayAt = (picture, text) => picture.written.filter((entry) => entry.text === text).map((entry) => [entry.x, entry.y, entry.color, entry.alpha].map(four));
const halved = ([x, y, w, color]) => [x, y, fine(w / 2), color];
// The picture in motion at t, worked out here from the picture at rest at t. Every text between the heading and the key is where the picture at rest puts
// it, DROP px lower as far as it has yet to fade in; a text that the picture at rest draws whole (the note of a piece, a row of the table, the head of a
// column, the count under it, and a size of the practice variation, from 1.7 s into the practice) fades in as its part comes, a piece or a row of k in COME seconds from 0.5 + 2.1 k / pieces into the split, or 0.3 +
// 1.1 k / questions (and 1.9 + 1.1 k / questions for the rule) into the step of all the questions. Every filled box above the key is that of the picture at
// rest, but the bar under a word of the question grows from its left with the ease of the marks (of the green marks for a green one), the bar of a piece
// grows down with the ease of its piece, and a bar of the practice variation is as long as the ease of its growth makes it. And while the embedder reads,
// a bar grows from the left under the word that it is reading: the word that follows the ones already read, as far as the count of the words read, not
// rounded up, is past it.
function inMotion(c, t) {
  const come = (kind, from, long) => progressOf(c.line, t, kind, from, long), still = drawn(t, c.of), { pieceOf, total, chunk } = followed(c.trace);
  const n = c.trace.questions.length, under = 256 + 15 * n + 2, sentences = c.trace.featured.sentences;
  const piece = (k) => come('split', 0.5 + 2.1 * k / chunk.pieces.length, 0.4), rowOf = (x, k) => (x === 500 ? come('all', 1.9 + 1.1 * k / n, 0.4) : come('all', 0.3 + 1.1 * k / n, 0.4));
  const alphaOf = ({ x, y, color, alpha }) => {
    if (x === 580 && color === GREEN) return piece(pieceOf[(y - 92) / 17]);
    if (x === 520) return come('practice', 1.7, 0.4);
    if (y === 240) return rowOf(x, 0);
    if (y >= 256 && y < under) return rowOf(x, (y - 256) / 15);
    return y === under ? rowOf(x, n - 1) : alpha;
  };
  const texts = still.written.filter((entry) => entry.y > 60 && entry.y < 440).map((entry) => [entry, alphaOf(entry)]).filter(([, alpha]) => alpha > 0)
    .map(([entry, alpha]) => [entry.text, entry.x, entry.y + DROP * (1 - ease(alpha)), entry.color, alpha, entry.align]);
  const sizes = [...c.trace.practice.every, ...c.trace.practice.parts];
  let part = 0;
  const rects = still.rects.filter((rect) => rect.y < 430).map((rect) => {
    if (rect.h === 2) return [rect.x, rect.y, rect.w * ease(rect.color === GREEN ? come('found', 0.4, 0.5) : come('ask', 2, 0.5)), rect.h, rect.color, 1];
    if (rect.x === 28 && rect.w === 3) return [rect.x, rect.y, rect.w, rect.h * ease(piece(pieceOf[(rect.y + 10 - 92) / 17])), rect.color, 1];
    if (rect.h === 7) { part += 1; return [rect.x, rect.y, sizes[part - 1] * 4 * ease(come('practice', 0.5, 1.2)), rect.h, rect.color, 1]; }
    return [rect.x, rect.y, rect.w, rect.h, rect.color, 1];
  });
  const read = come('cut', 0.3, 2.2) * Math.min(total, c.trace.limit);
  if (read % 1) {
    const word = Math.floor(read), line = sentences.findIndex((sentence, place) => sentences.slice(0, place + 1).flat().length > word), place = word - sentences.slice(0, line).flat().length;
    rects.unshift([wordX(sentences[line], place), lineY(line) + 3, (sentences[line][place].length * 6.6 - 1) * (read % 1), 2, INK, 1]);
  }
  return [texts, rects].map((list) => list.map((entry) => entry.map(four)));
}
// What the figure draws in motion at t, in the same form.
const seen = (c, t) => {
  const out = moving(t, c.of);
  return [out.written.filter((entry) => entry.y > 60 && entry.y < 440).map((entry) => [entry.text, entry.x, entry.y, entry.color, entry.alpha, entry.align]), out.rects.filter((rect) => rect.y < 430).map((rect) => [rect.x, rect.y, rect.w, rect.h, rect.color, rect.alpha])]
    .map((list) => list.map((entry) => entry.map(four)));
};
// The lesson, and five other runs: an embedder that reads 30 words, so that the first piece takes two sentences; one that reads 16 words, so that the note
// stands beside the second line; one that reads every chunk whole; the question about the password alone, whose chunk fits; and the question about the key
// and the question about the password, so that the table has two rows.
const otherRun = (changes) => { const given = { ...data, ...changes }, traced = buildTrace(given), line = buildTimeline(traced); return { trace: traced, line, of: (seconds) => sceneAt(line, traced, given, seconds) }; };
const LESSON = { trace, line: timeline, of: scene };
const RUNS = { 'room for 30 words': otherRun({ limit: 30 }), 'room for 16 words': otherRun({ limit: 16 }), 'room for every word': otherRun({ limit: 42 }), 'the password alone': otherRun({ questions: [data.questions[4]] }), 'the key and the password': otherRun({ questions: [data.questions[3], data.questions[4]] }) };

test('in motion the chunk rises into its place as it fades in', () => {
  const half = moving(when('start', 0.55));
  assert.deepEqual([sayAt(half, 'chunk refunds: 42 words in 3 sentences'), sayAt(half, 'a'), sayAt(half, 'arrive'), marks(half)], [[[36, 76, DIM, 0.5]], [[36, 96, DIM, 0.5], [36, 130, DIM, 0.5]], [[504.6, 96, DIM, 0.5]], []]);
});

test('in motion a bar grows from its left under the word that the embedder is reading, and the note on the words it drops rises in', () => {
  const reading = moving(when('cut', 1.345)), last = moving(when('cut', 2.4175)), noted = moving(when('cut', 3.15));
  assert.deepEqual([marks(reading), chunkWords(reading), marks(last), chunkWords(last).filter((entry) => entry[3] === INK).length, marks(moving(when('cut', 2.6))), sayAt(noted, '20 words read, 22 never read: no error')],
    [[[293.4, 95, 9.4, INK]], wanted((place) => (place < 10 ? INK : DIM)), [[121.8, 112, 4.7, INK]], 20, [], [[580, 113, RED, 0.5]]]);
});

test('in motion the question, the chunk that is found, and the score rise in, and the bars under the words of the question grow from their left', () => {
  const rival = expected.featured.rival, x = fine(36 + 13 * 6.6);
  assert.deepEqual([sayAt(moving(when('ask', 0.55)), 'question: where does the money go if my card was closed'), sayAt(moving(when('ask', 1.45)), 'chunk cards:'), marks(moving(when('ask', 2.25))), sayAt(moving(when('ask', 3.25)), 'as shipped: cards matches with 0.45 and refunds with 0.17: cards is found')],
    [[[36, 170, INK, 0.5]], [[36, 187, DIM, 0.5]], [markOf('card', 0, INK), markOf('card', 1, INK), markOf('closed', 1, RED), markOf('money', 1, RED), [wordX(rival, 1, x), 186, fine(6 * 6.6 - 1), INK], [wordX(rival, 2, x), 186, fine(4 * 6.6 - 1), INK]].map(halved), [[36, 204, RED, 0.5]]]);
});

test('in motion the bar of each piece grows down from its top as its note rises in, one after another', () => {
  const first = moving(when('split', 0.7)), second = moving(when('split', 1.4));
  const bars = (picture) => pieceBars(picture).map(([y, h, color]) => [y, fine(h), color]);
  assert.deepEqual([bars(first), sayAt(first, 'piece 1: 16 words, a vector of its own'), bars(second), sayAt(second, 'piece 1: 16 words, a vector of its own'), sayAt(second, 'piece 2: 14 words, a vector of its own')],
    [[[82, 7, GREEN]], [[580, 96, GREEN, 0.5]], [[82, 14, GREEN], [99, 7, GREEN]], [[580, 92, GREEN, 1]], [[580, 113, GREEN, 0.5]]]);
});

test('in motion the bars under the words of the question in the piece that matches grow again from their left in green, and the score rises in', () => {
  const rival = expected.featured.rival, x = fine(36 + 13 * 6.6);
  assert.deepEqual([marks(moving(when('found', 0.65))), sayAt(moving(when('found', 1.85)), 'with the rule: piece 2 of refunds matches with 0.57: refunds is found')],
    [[markOf('card', 0, INK), ...[markOf('card', 1, GREEN), markOf('closed', 1, GREEN), markOf('money', 1, GREEN)].map(halved), [wordX(rival, 1, x), 186, fine(6 * 6.6 - 1), INK], [wordX(rival, 2, x), 186, fine(4 * 6.6 - 1), INK]], [[36, 220, GREEN, 0.5]]]);
});

test('in motion the rows of the table rise in one after another, the head of a column with its first row and the count under it with its last', () => {
  const first = moving(when('all', 0.5)), last = moving(when('all', 1.38));
  assert.deepEqual([sayAt(first, 'question'), sayAt(first, 'as shipped'), sayAt(first, 'how many business days does a refund take'), sayAt(first, 'refunds'), sayAt(last, 'how do i reset my password'), sayAt(last, 'who gets a mail before a key is turned off'), sayAt(last, '2 of 5 right'),
    sayAt(moving(when('all', 2.1)), 'with the rule'), sayAt(moving(when('all', 3.45)), 'with the rule: 13 vectors, every word in a vector, the right chunk for 5 of 5 questions')],
    [[[28, 244, DIM, 0.5]], [[380, 244, RED, 0.5]], [[28, 260, DIM, 0.5]], [[380, 260, DIM, 0.5]], [[28, 320, DIM, 0.5]], [[28, 301, DIM, 1]], [[380, 337, RED, 0.5]], [[500, 244, GREEN, 0.5]], [[28, 408, GREEN, 0.5]]]);
});

test('in motion the bars of the practice variation grow eased, its sizes rise in once the bars are whole, and its lines rise in', () => {
  const growing = moving(when('practice', 0.8)), sized = moving(when('practice', 1.9));
  assert.deepEqual([partBars(growing), sayAt(growing, 'practice: a sentence of 45 words'), sayAt(growing, 'a cut every 20 words: 20, 20, 5'), sayAt(sized, 'a cut every 20 words: 20, 20, 5'), sayAt(sized, 'parts of nearly equal length: 15, 15, 15'),
    sayAt(moving(when('practice', 2.65)), 'practice: a sentence of 45 words is cut into parts of 15, 15, and 15 words, and not into 20, 20, and 5')],
    [[[300, 345, 5, DIM], [386, 345, 5, DIM], [472, 345, 1.25, RED], [300, 361, 3.75, AMBER], [366, 361, 3.75, AMBER], [432, 361, 3.75, AMBER]], [[28, 359.5, AMBER, 0.25]], [], [[520, 356, DIM, 0.5]], [[520, 372, AMBER, 0.5]], [[28, 426, AMBER, 0.5]]]);
});

test('in motion every text and every box is where it is worked out here, every 0.02 s of the lesson and every 0.05 s of five other runs', () => {
  assert.deepEqual(Object.values(RUNS).map((c) => [c.trace.limit, followed(c.trace).chunk.pieces, c.trace.questions.length]),
    [[30, [30, 12], 5], [16, [16, 14, 12], 5], [42, [42], 5], [20, [13], 1], [20, [14, 12, 10], 2]]);
  let samples = 0, reading = 0, rising = 0;
  for (const [name, c, every] of [['the lesson', LESSON, 0.02], ...Object.entries(RUNS).map(([name_, run]) => [name_, run, 0.05])]) {
    for (let i = 0; i * every <= c.line.duration + 1e-9; i += 1) {
      const t = Math.min(i * every, c.line.duration), wanted_ = inMotion(c, t);
      assert.deepEqual(seen(c, t), wanted_, `${name} at ${t}`);
      samples += 1;
      reading += stepAt(c.line, t) === 1 && wanted_[1].length > 0 ? 1 : 0;
      rising += wanted_[0].some((entry) => entry[4] < 1) ? 1 : 0;
    }
  }
  assert.deepEqual([samples, reading > 200, rising > 600], [1531 + 5 * 613, true, true], `${samples} moments, ${reading} with a word being read and ${rising} with a text on its way`);
});

test('every step starts and ends on the picture at rest, for the lesson and for the other runs; and at rest every text stands in its place and every bar is whole', () => {
  for (const c of [LESSON, ...Object.values(RUNS)]) {
    for (const t of [...c.line.beats.flatMap((beat) => [beat.start, beat.start + beat.duration - 0.001]), c.line.duration]) {
      const now = moving(t, c.of), still = drawn(t, c.of);
      assert.deepEqual([now.written, now.rects], [still.written, still.rects], `at ${t}`);
    }
  }
  const places = new Set([30, 50, 72, 92, 109, 126, 166, 183, 200, 216, 240, 256, 271, 286, 301, 316, 333, 352, 368, 386, 404, 422, 451]);
  for (let i = 0; i * 0.05 <= timeline.duration; i += 1) {
    const still = drawn(i * 0.05);
    assert.deepEqual([still.written.every((entry) => places.has(entry.y)), marks(still).every(([, , w]) => Number.isInteger(fine((w + 1) / 6.6))), pieceBars(still).every(([, h]) => h === 14)], [true, true, true], `at ${i * 0.05}`);
  }
  const growing = drawn(when('practice', 0.8)), split = drawn(when('split', 0.7)), rows = drawn(when('all', 0.5));
  assert.deepEqual([partBars(growing).map((bar) => bar[2]), sayAt(split, 'piece 1: 16 words, a vector of its own'), sayAt(rows, 'how many business days does a refund take'), marks(drawn(when('cut', 1.345))), sayAt(drawn(when('practice', 1.9)), 'a cut every 20 words: 20, 20, 5')],
    [[20, 20, 5, 15, 15, 15], [[580, 92, GREEN, 1]], [[28, 256, DIM, 1]], [], [[520, 352, DIM, 1]]], 'at rest the bars of the practice grow at an even pace, a note, a row or a size stands whole as it comes, and no bar marks the word being read');
});
