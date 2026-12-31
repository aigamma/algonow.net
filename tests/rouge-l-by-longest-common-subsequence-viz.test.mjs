// The lesson animation must replay the real table: its trace is compared with
// the fixture the Python suite derives from solution.py and practice_answer.py,
// its timeline must be a reading pace, and its scenes must stay consistent at
// every sampled moment.
import test from 'node:test';
import { near as within, micro, frame, momentsOf } from './helpers/lesson-motion.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, words, lcsTable, longest, f1, shared, rougeL, overlap, walkBack, lcsWords, W, H, TABLE_X, TABLE_Y, CELL_W, CELL_H, PANEL_X, SLIDE, RISE, COUNT_Y } from '../scenarios/rouge-l-by-longest-common-subsequence/visuals/rougeLModel.js';

const read = (relative) => JSON.parse(fs.readFileSync(new URL(relative, import.meta.url), 'utf8'));
const data = read('../scenarios/rouge-l-by-longest-common-subsequence/python/fixtures/texts.json');
const expected = read('../scenarios/rouge-l-by-longest-common-subsequence/python/fixtures/expected-trace.json');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const REF = ['the', 'customer', 'asked', 'for', 'a', 'refund', 'of', 'the', 'second', 'charge'];
const TEXTS = Object.fromEntries(data.candidates.map((entry) => [entry.name, entry.text]));
const inOrder = (part, whole) => { let place = 0; for (const item of part) { place = whole.indexOf(item, place); if (place < 0) return false; place += 1; } return true; };
// The longest common subsequence by a function that calls itself and remembers its answers.
function byRecursion(first, second) {
  const memory = new Map();
  const go = (i, j) => {
    if (i === 0 || j === 0) return 0;
    const key = i * 1000 + j;
    if (!memory.has(key)) memory.set(key, first[i - 1] === second[j - 1] ? go(i - 1, j - 1) + 1 : Math.max(go(i - 1, j), go(i, j - 1)));
    return memory.get(key);
  };
  return go(first.length, second.length);
}

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual(words(data.reference), REF);
  assert.deepEqual([words("Refund, please!  It's 9:00..."), words(''), words('  ... ')], [['refund', 'please', "it's", '9:00'], [], []]);
  for (const [name, count] of [['close', 8], ['jumbled', 4], ['short', 5], ['swapped', 8]]) {
    const ours = words(TEXTS[name]);
    assert.equal(longest(ours, REF), count, name);
    assert.equal(byRecursion(ours, REF), count);
    assert.equal(longest(REF, ours), count, 'the same whichever text comes first');
    const found = lcsWords(ours, REF);
    assert.ok(found.length === count && inOrder(found, ours) && inOrder(found, REF), `${name}: ${found.join(' ')}`);
  }
  assert.deepEqual(lcsTable(['a', 'b'], ['a', 'b', 'c']), [[0, 0, 0, 0], [0, 1, 1, 1], [0, 1, 2, 2]]);
  const table = lcsTable(['a', 'b'], ['a', 'b', 'c']);
  assert.notEqual(table[0], table[1], 'every row is a list of its own');
  assert.deepEqual([longest([], REF), longest(REF, []), longest(['x'], REF), longest(REF, REF)], [0, 0, 0, 10]);
  assert.deepEqual(data.candidates.map((entry) => overlap(entry.text, data.reference).toFixed(2)), ['0.80', '1.00', '0.67', '1.00']);
  assert.deepEqual(data.candidates.map((entry) => rougeL(entry.text, data.reference).toFixed(2)), ['0.80', '0.40', '0.67', '0.80']);
  assert.deepEqual([rougeL('', data.reference), overlap('', data.reference), f1(0, 0, 0), shared(['the', 'the', 'the'], REF)], [0, 0, 0, 2]);
  assert.deepEqual(lcsWords(words(TEXTS.jumbled), REF), ['customer', 'asked', 'of', 'the']);
  assert.equal(data.candidates.length, 4, 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty-five seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['intro', 'shipped', 'rule', 'fill', 'result', 'all', 'limit', 'practice']);
});

test('captions state the measured results, in the numbers the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['a summary with the same 10 words in another order',
    '10 of 10, so the word overlap is 1.00',
    'Same words: the entry up and to the left, plus 1. Other words: the larger of the entry above and the entry to the left',
    "The last entry is 4. That is 4 of the summary's 10 words, and 4 of the reference's 10: ROUGE-L is 0.40",
    'Word overlap gives the jumbled one and the swapped one 1.00, above the close one. ROUGE-L puts the jumbled one last, at 0.40',
    'the swapped summary changes the meaning, and still scores 0.80, like the close one',
    'take a word wherever the two are the same: customer, asked, of, the']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  const output = fs.readFileSync(new URL('../scenarios/rouge-l-by-longest-common-subsequence/python/fixtures/expected-output.txt', import.meta.url), 'utf8');
  for (const printed of ['close         0.80     0.80', 'jumbled       1.00     0.40', 'short         0.67     0.67', 'swapped       1.00     0.80',
    'the jumbled summary has every word of the reference: overlap 1.00, ROUGE-L 0.40']) assert.ok(output.includes(printed), printed);
  const practice = fs.readFileSync(new URL('../scenarios/rouge-l-by-longest-common-subsequence/python/fixtures/expected-practice-output.txt', import.meta.url), 'utf8');
  for (const printed of ['jumbled  4 words in order: customer asked of the', 'close    8 words in order: the customer asked for a refund of charge']) assert.ok(practice.includes(printed), printed);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('the table is filled entry by entry, row by row, and every entry shown follows from its neighbors', () => {
  let before = 0;
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const at = scene(t);
    assert.ok(Number.isInteger(at.filled) && at.filled >= before && at.filled <= at.total, `the entries only come at ${t.toFixed(2)}`);
    before = at.filled;
    if (at.filled > 0) assert.equal(at.grid, 1, 'the empty table is there before it is filled');
    if (at.last > 0) assert.equal(at.filled, at.total, `the last entry is marked when the table is full at ${t.toFixed(2)}`);
    if (at.focus.inOrderShown > 0) assert.equal(at.last, 1);
    if (at.focus.scoreShown > 0) assert.equal(at.focus.inOrderShown, 1);
    if (at.candidates.some((entry) => entry.shown > 0)) assert.equal(at.focus.scoreShown, 1);
    if (at.walked > 0) assert.ok(at.limit === 1 && at.candidates.every((entry) => entry.shown === 1));
    if (at.named > 0) assert.equal(at.walked, at.path.length, `the words are named when the walk has arrived at ${t.toFixed(2)}`);
    if (at.focus.overlapShown > 0) assert.equal(at.focus.sharedShown, 1);
  }
  const end = scene(timeline.duration);
  const { table, rowWords, columnWords } = end;
  assert.deepEqual([rowWords, columnWords], [words(TEXTS.jumbled), REF]);
  for (let i = 1; i <= rowWords.length; i += 1) {
    for (let j = 1; j <= columnWords.length; j += 1) {
      const rule = rowWords[i - 1] === columnWords[j - 1] ? table[i - 1][j - 1] + 1 : Math.max(table[i - 1][j], table[i][j - 1]);
      assert.equal(table[i][j], rule, `the entry in row ${i} and column ${j}`);
      assert.equal(table[i][j], byRecursion(rowWords.slice(0, i), columnWords.slice(0, j)), 'and it is the count for the words before it');
    }
  }
  assert.ok(table[0].every((value) => value === 0) && table.every((row) => row[0] === 0));
  // The first two rows are filled slowly enough to follow: a fifth of a second for an entry.
  const rule = beatOf('rule');
  assert.equal(scene(rule.start + 0.6 + 2.01).filled, 10, 'the first row takes two seconds');
  assert.equal(scene(rule.start + rule.duration - 0.01).filled, 20);
  assert.equal(scene(beatOf('fill').start + beatOf('fill').duration - 0.01).filled, 100);
});

test('the walk back starts at the last entry, moves one step at a time, and takes the words the answer names', () => {
  const path = walkBack(words(TEXTS.jumbled), REF);
  assert.deepEqual(path, trace.path);
  assert.deepEqual(path[0], [10, 10]);
  const jumbled = words(TEXTS.jumbled);
  for (let index = 1; index < path.length; index += 1) {
    const [i, j] = path[index - 1];
    const [nextI, nextJ] = path[index];
    const same = jumbled[i - 1] === REF[j - 1];
    assert.deepEqual([i - nextI, j - nextJ], same ? [1, 1] : (trace.table[i - 1][j] >= trace.table[i][j - 1] ? [1, 0] : [0, 1]), `step ${index}`);
  }
  const taken = path.filter(([i, j]) => jumbled[i - 1] === REF[j - 1]);
  assert.deepEqual(taken.map(([, j]) => REF[j - 1]).reverse(), ['customer', 'asked', 'of', 'the']);
  assert.equal(taken.length, trace.table[10][10]);
  const practice = beatOf('practice');
  let walkedBefore = 0;
  for (let t = practice.start; t <= practice.start + practice.duration; t += 0.05) {
    const at = scene(t);
    assert.ok(at.walked >= walkedBefore && at.walked <= path.length);
    walkedBefore = at.walked;
  }
  assert.equal(scene(practice.start + practice.duration - 0.01).walked, 15);
});

test('the final scene holds the full table, both scores of the jumbled summary, and the four summaries', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual([end.filled, end.total, end.last, end.grid, end.headers, end.walked, end.named, end.limit], [100, 100, 1, 1, 1, 15, 1, 1]);
  assert.ok(end.rowsShown.every((value) => value === 1) && end.rowsShown.length === 10);
  assert.deepEqual([end.focus.name, end.focus.shared, end.focus.inOrder, end.focus.overlap, end.focus.rougeL, end.focus.named], ['jumbled', 10, 4, '1.0000', '0.4000', ['customer', 'asked', 'of', 'the']]);
  assert.deepEqual([end.focus.sharedShown, end.focus.overlapShown, end.focus.inOrderShown, end.focus.scoreShown], [1, 1, 1, 1]);
  assert.deepEqual(end.candidates.map((entry) => [entry.name, entry.overlap, entry.rougeL, entry.shown]),
    [['close', '0.8000', '0.8000', 1], ['jumbled', '1.0000', '0.4000', 1], ['short', '0.6667', '0.6667', 1], ['swapped', '1.0000', '0.8000', 1]]);
  assert.equal(end.table[10][10], 4);
  assert.deepEqual(end.table.map((row) => row[10]), [0, 1, 1, 2, 2, 2, 2, 3, 3, 3, 4]);
});

test('every sampled moment is consistent: values in range, and steps that only add', () => {
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const at = scene(t);
    assert.ok(at.caption.length > 20, `caption at ${t}`);
    const alphas = [at.headers, ...at.rowsShown, at.grid, at.last, at.focus.sharedShown, at.focus.overlapShown, at.focus.inOrderShown, at.focus.scoreShown, ...at.candidates.map((entry) => entry.shown), at.limit, at.named];
    for (const value of alphas) assert.ok(value >= 0 && value <= 1);
    const values = [...alphas, at.filled, at.walked];
    if (before) values.forEach((value, index) => assert.ok(value >= before[index], `nothing is taken back at ${t}`));
    before = values;
  }
  assert.deepEqual([scene(0).filled, scene(0).walked, scene(0).grid], [0, 0, 0]);
});

test('drawScene writes the entries that are filled and no others, and runs against a bare 2D context', () => {
  const calls = new Set();
  const written = [];
  const ctx = new Proxy({}, {
    get: (target, key) => (key === 'canvas' ? { width: W, height: H } : (...args) => { calls.add(String(key)); if (key === 'fillText') written.push(String(args[0])); return undefined; }),
    set: () => true,
  });
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  for (const needed of ['fillRect', 'fillText', 'strokeRect']) assert.ok(calls.has(needed), needed);
  const numbers = () => written.filter((text) => /^\d$/.test(text)).length;
  // Half way through the second row: 21 zeros of the first row and column, and 15 entries.
  written.length = 0;
  const rule = beatOf('rule');
  const partly = scene(rule.start + 0.6 + 3.01);
  drawScene(ctx, partly);
  assert.equal(partly.filled, 15);
  assert.equal(numbers(), 21 + 15, 'an entry is written when it has been filled');
  written.length = 0;
  drawScene(ctx, scene(timeline.duration));
  assert.equal(numbers(), 121, 'the finished picture has all 121 entries');
  for (const text of ['10 of 10 words shared', 'word overlap 1.00', '4 words in the same order', 'ROUGE-L 0.40', 'jumbled', 'swapped', 'practice: the walk back names the words: customer asked of the']) assert.ok(written.includes(text), text);
  for (const word of REF) assert.ok(written.includes(word), word);
});

// ---------------------------------------------------------------- the motion
// While the first two rows fill, each new entry comes from the neighbor it follows from; a cursor marks the entry
// being filled through both fills; the count in the last entry goes to the panel; the walk back goes from entry to
// entry along its path; the words of the summary slide in, and the rows of the list rise into place.
const drawnAt = (seconds) => frame(W, H, scene, drawScene, seconds);
const END = scene(timeline.duration);
const INK = '#e9edf6', GREEN = '#62d98a';
const middleX = (j) => TABLE_X + j * CELL_W + CELL_W / 2 - 1;
const baseY = (i) => TABLE_Y + i * CELL_H + 15;
const digits = (drawn) => drawn.texts.filter((text) => /^\d$/.test(text.text));
const sourceOf = (i, j) => (END.rowWords[i - 1] === END.columnWords[j - 1] ? [i - 1, j - 1] : (END.table[i - 1][j] >= END.table[i][j - 1] ? [i - 1, j] : [i, j - 1]));

test('while the first two rows fill, each new entry comes from the neighbor it follows from', () => {
  let coming = 0;
  for (const t of momentsOf(timeline, 'rule')) {
    const now = scene(t);
    const away = digits(drawnAt(t)).filter((text) => !END.table.some((row, i) => row.some((value, j) => within(text.x, middleX(j)) && within(text.y, baseY(i)))));
    assert.ok(away.length <= 1, `one entry on its way at a time (${t})`);
    for (const text of away) {
      const order = now.filled - 1;
      const [i, j] = [Math.floor(order / END.columnWords.length) + 1, (order % END.columnWords.length) + 1];
      const [fromI, fromJ] = sourceOf(i, j);
      assert.equal(text.text, String(END.table[i][j]), `the newest entry is the one on its way (${t})`);
      const along = (text.x - middleX(fromJ)) / ((middleX(j) - middleX(fromJ)) || 1);
      const down = (text.y - baseY(fromI)) / ((baseY(i) - baseY(fromI)) || 1);
      if (fromJ !== j && fromI !== i) assert.ok(within(along, down, 1e-6), `straight from up and to the left (${t})`);
      for (const share of [fromJ !== j ? along : null, fromI !== i ? down : null].filter((value) => value !== null)) assert.ok(share > -1e-9 && share < 1 + 1e-9, `between its neighbor and its place (${t})`);
      coming += 1;
    }
  }
  assert.ok(coming > 15, 'the entries are seen coming from their neighbors');
});

test('a cursor marks the entry being filled through both fills, and is gone when the table is full', () => {
  const cursorsAt = (t) => drawnAt(t).strokes.filter((stroke) => stroke.color === INK && within(stroke.w, CELL_W) && within(stroke.h, CELL_H));
  const places = new Set();
  for (const kind of ['rule', 'fill']) for (const t of momentsOf(timeline, kind)) {
    const now = scene(t);
    const cursors = cursorsAt(t);
    if (now.filled === 0 || now.filled === now.total) { assert.equal(cursors.length, 0, `no cursor before or after the fill (${t})`); continue; }
    assert.equal(cursors.length, 1, `one cursor (${t})`);
    const order = now.filled - 1;
    assert.deepEqual([cursors[0].x + 1, cursors[0].y + 1], [TABLE_X + ((order % 10) + 1) * CELL_W, TABLE_Y + (Math.floor(order / 10) + 1) * CELL_H], `on the newest entry (${t})`);
    places.add(`${cursors[0].x},${cursors[0].y}`);
  }
  assert.ok(places.size > 40, 'the cursor is seen moving through the table');
  assert.equal(cursorsAt(timeline.duration).length, 0);
});

test('the count in the last entry goes to the panel, to the line of the words in the same order', () => {
  const result = beatOf('result');
  let going = 0;
  for (const t of momentsOf(timeline, 'result')) {
    const now = scene(t);
    const away = digits(drawnAt(t)).filter((text) => text.color === GREEN);
    if (!away.length) continue;
    assert.equal(away.length, 1);
    const [text] = away;
    assert.equal(text.text, String(END.table[10][10]));
    const share = (text.x - middleX(10)) / (PANEL_X + 3 - middleX(10));
    assert.ok(share > -1e-9 && share < 1 + 1e-9 && within((text.y - baseY(10)) / (COUNT_Y - baseY(10)), share, 1e-6), `on the way from the last entry to the panel (${t})`);
    assert.equal(now.last, 1, 'it goes once the last entry is marked');
    going += 1;
  }
  assert.ok(going > 5, 'the count is seen going to the panel');
  assert.ok(result.duration > 1.2);
});

test('the walk back goes from entry to entry along its path, and is done when it has arrived', () => {
  const walkers = (t) => drawnAt(t).strokes.filter((stroke) => stroke.color === INK && within(stroke.w, CELL_W) && within(stroke.h, CELL_H));
  let between = 0;
  for (const t of momentsOf(timeline, 'practice')) {
    const now = scene(t);
    const found = walkers(t);
    if (now.walked === 0 || now.walked === now.path.length) { assert.equal(found.length, 0, `no walker before or after the walk (${t})`); continue; }
    assert.equal(found.length, 1);
    const [x, y] = [found[0].x + 1, found[0].y + 1];
    const onSome = now.path.slice(0, -1).some(([fromI, fromJ], step) => {
      const [toI, toJ] = now.path[step + 1];
      const [ax, ay, bx, by] = [TABLE_X + fromJ * CELL_W, TABLE_Y + fromI * CELL_H, TABLE_X + toJ * CELL_W, TABLE_Y + toI * CELL_H];
      return x >= Math.min(ax, bx) - 1e-9 && x <= Math.max(ax, bx) + 1e-9 && y >= Math.min(ay, by) - 1e-9 && y <= Math.max(ay, by) + 1e-9;
    });
    assert.ok(onSome, `on a step of the path (${t})`);
    const atEntry = now.path.some(([i, j]) => within(x, TABLE_X + j * CELL_W) && within(y, TABLE_Y + i * CELL_H));
    if (!atEntry) between += 1;
  }
  assert.ok(between > 10, 'the walker is seen going from entry to entry');
});

test('the words of the summary slide in from the left, and the rows of the list rise into place', () => {
  let sliding = 0;
  for (const t of momentsOf(timeline, 'intro')) {
    for (const text of drawnAt(t).texts.filter((item) => item.align === 'right' && END.rowWords.includes(item.text) && item.x < TABLE_X)) {
      assert.ok(text.x >= TABLE_X - 8 - SLIDE - 1e-9 && text.x <= TABLE_X - 8 + 1e-9, `${text.text} (${t})`);
      if (text.x < TABLE_X - 8 - 1e-6) sliding += 1;
    }
  }
  assert.ok(sliding > 10, 'the words are seen sliding in');
  let rising = 0;
  for (const t of momentsOf(timeline, 'all')) {
    for (const text of drawnAt(t).texts.filter((item) => item.x === PANEL_X && ['close', 'jumbled', 'short', 'swapped'].includes(item.text) && item.y > 220)) {
      const index = ['close', 'jumbled', 'short', 'swapped'].indexOf(text.text);
      assert.ok(text.y >= 228 + index * 18 - 1e-9 && text.y <= 228 + index * 18 + RISE + 1e-9);
      if (text.y > 228 + index * 18 + 1e-6) rising += 1;
    }
  }
  assert.ok(rising > 5, 'the rows are seen rising');
  assert.deepEqual(drawnAt(timeline.duration).texts.filter((item) => item.x === PANEL_X && item.y > 220 && item.y < 300).map((item) => micro(item.y)), [228, 246, 264, 282]);
});

// ---------------------------------------------------------- further inputs

// After each rest the figure replays two further sets of texts (alternate-inputs.json): a ward's handover note, a
// reference of nine words with four summaries, and a failed build's report, a reference of ten words with five. Their
// traces (alternate-traces.json) are what the Python suite derives from the real functions. The tests below hold each
// to what the lesson's own texts are held to, against what is found here apart from the model: the words read
// character by character, the words two texts share counted word by word, every entry of the table found by the
// search that calls itself, each score the fraction of whole numbers it is, and the captions, the texts and the boxes
// of the figure written from those.
import { createHash } from 'node:crypto';
import { PREFIX } from '../scenarios/rouge-l-by-longest-common-subsequence/visuals/rougeLModel.js';

const ALTERNATES = read('../scenarios/rouge-l-by-longest-common-subsequence/python/fixtures/alternate-inputs.json');
const ALTERNATE_TRACES = read('../scenarios/rouge-l-by-longest-common-subsequence/python/fixtures/alternate-traces.json');
const replayOf = (input, stored, label) => {
  const built = buildTrace(input);
  const laid = buildTimeline(built);
  return { label, data: input, trace: built, stored, timeline: laid, at: (seconds) => sceneAt(laid, built, input, seconds) };
};
const lessonReplay = replayOf(data, expected, "the lesson's texts");
const FURTHER_LABELS = ["a ward's handover note", "a failed build's report"];
const further = () => ALTERNATES.map((input, index) => replayOf(input, ALTERNATE_TRACES[index], FURTHER_LABELS[index]));
const beatIn = (replay, kind) => replay.timeline.beats.find((beat) => beat.kind === kind);
const drawnFor = (replay, seconds) => frame(W, H, replay.at, drawScene, seconds);
const momentsIn = (beat) => { const out = []; for (let t = beat.start; t < beat.start + beat.duration - 1e-6; t += 0.02) out.push(t); return out; };
// Every frame of a step, every 0.02 s, drawn once for each input, with its scene.
const framesIn = (() => {
  const kept = new Map();
  return (replay, kind) => {
    const key = `${replay.label}\n${kind}`;
    if (!kept.has(key)) kept.set(key, momentsIn(beatIn(replay, kind)).map((t) => [t, drawnFor(replay, t), replay.at(t)]));
    return kept.get(key);
  };
})();
const DIM = '#9aa5bd', LINE = '#232c40', BG = '#0d1119', CELL = '#151c2b', AMBER = '#f0b94b', TINT = '#b78cff';
const two = (text) => Number(text).toFixed(2);
const RULE_LINE = 'same words: the entry up and to the left, plus 1. other words: the larger of the entry above and the one to the left';

// What a set of texts comes to, found here apart from the model: its words read character by character, the words two
// texts share wherever they stand counted word by word, each entry of the table the count that the search calling
// itself finds for the words before it, the walk back by the rule of the practice answer, and each score the fraction
// of whole numbers it is: twice the matches over the two lengths together.
const PUNCTUATION = '.,:;!?';
const wordsOf = (text) => text.split(' ').map((piece) => {
  let [start, end] = [0, piece.length];
  while (start < end && PUNCTUATION.includes(piece[start])) start += 1;
  while (end > start && PUNCTUATION.includes(piece[end - 1])) end -= 1;
  return piece.slice(start, end).toLowerCase();
}).filter((word) => word !== '');
const counts = (list) => list.reduce((found, word) => found.set(word, (found.get(word) ?? 0) + 1), new Map());
const inCommon = (ours, theirs) => [...counts(ours)].reduce((sum, [word, count]) => sum + Math.min(count, counts(theirs).get(word) ?? 0), 0);
const fraction = (matched, ours, theirs) => (2 * matched / (ours.length + theirs.length)).toFixed(4);
const tableOf = (first, second) => Array.from({ length: first.length + 1 }, (_, i) => Array.from({ length: second.length + 1 }, (__, j) => byRecursion(first.slice(0, i), second.slice(0, j))));
const pathOf = (first, second, table) => {
  const cells = [];
  let [i, j] = [first.length, second.length];
  while (i > 0 && j > 0) {
    cells.push([i, j]);
    if (first[i - 1] === second[j - 1]) [i, j] = [i - 1, j - 1]; else if (table[i - 1][j] >= table[i][j - 1]) i -= 1; else j -= 1;
  }
  return cells;
};
const namedOn = (first, second, path) => path.filter(([i, j]) => first[i - 1] === second[j - 1]).map(([i]) => first[i - 1]).reverse();
// The trace a set of texts gives, written here from what it comes to.
const expectedOf = (input) => {
  const reference = wordsOf(input.reference);
  const candidates = input.candidates.map(({ name, text }) => {
    const ours = wordsOf(text);
    const together = byRecursion(ours, reference);
    return { name, text, words: ours, shared: inCommon(ours, reference), inOrder: together, overlap: fraction(inCommon(ours, reference), ours, reference),
      rougeL: fraction(together, ours, reference), named: namedOn(ours, reference, pathOf(ours, reference, tableOf(ours, reference))) };
  });
  const focus = wordsOf(input.candidates.find((entry) => entry.name === input.focus).text);
  const table = tableOf(focus, reference);
  return { reference: input.reference, referenceWords: reference, candidates, focus: input.focus, table, path: pathOf(focus, reference, table) };
};
// What the captions claim of a set of texts, held to what it comes to: the summary in the table and the swapped one have
// the reference's words, every one as often, in another order; the close one stays below a word overlap of 1.00; one
// summary alone has the lowest ROUGE-L; the swapped one scores what the close one does; and every score shown at two
// decimals is its fraction rounded once, as solution.py prints it.
const claimsHold = (input, label) => {
  const s = expectedOf(input);
  const byName = Object.fromEntries(s.candidates.map((entry) => [entry.name, entry]));
  const sameWords = (ours) => ours.join(' ') !== s.referenceWords.join(' ') && ours.length === s.referenceWords.length && inCommon(ours, s.referenceWords) === ours.length;
  for (const name of [input.focus, 'swapped']) assert.ok(sameWords(byName[name].words), `${label}: the ${name} summary has the reference's words in another order`);
  assert.ok(Number(two(byName.close.overlap)) < 1, `${label}: the close summary is below a word overlap of 1.00`);
  const lows = s.candidates.map((entry) => Number(two(entry.rougeL)));
  assert.equal(lows.filter((value) => value === Math.min(...lows)).length, 1, `${label}: one summary has the lowest ROUGE-L`);
  assert.equal(two(byName.swapped.rougeL), two(byName.close.rougeL), `${label}: the swapped summary scores like the close one`);
  for (const entry of s.candidates) {
    const length = entry.words.length + s.referenceWords.length;
    assert.deepEqual([two(entry.overlap), two(entry.rougeL)], [(2 * entry.shared / length).toFixed(2), (2 * entry.inOrder / length).toFixed(2)], `${label}: the scores of ${entry.name}, rounded once`);
  }
};
const listed = (items) => (items.length > 2 ? `${items.slice(0, -1).join(', ')}, and ${items.at(-1)}` : items.join(' and '));
// The eight captions, written here from what the texts come to.
const captionsFor = (input) => {
  const s = expectedOf(input);
  const focus = s.candidates.find((entry) => entry.name === input.focus);
  const byName = Object.fromEntries(s.candidates.map((entry) => [entry.name, entry]));
  const full = s.candidates.filter((entry) => two(entry.overlap) === '1.00').map((entry) => `the ${entry.name} one`);
  const lowest = s.candidates.reduce((best, entry) => (Number(entry.rougeL) < Number(best.rougeL) ? entry : best));
  return [
    `A reference, across the top, and a summary with the same ${s.referenceWords.length} words in another order, down the side.`,
    `What shipped asks how many words the two have in common, wherever they stand: ${focus.shared} of ${focus.words.length}, so the word overlap is ${two(focus.overlap)}.`,
    'The table is filled row by row. An entry looks at one word of each text. Same words: the entry up and to the left, plus 1. Other words: the larger of the entry above and the entry to the left.',
    'Every entry is the answer for the words before it: how many of them the two texts have in common in the same order.',
    `The last entry is ${focus.inOrder}. That is ${focus.inOrder} of the summary's ${focus.words.length} words, and ${focus.inOrder} of the reference's ${s.referenceWords.length}: ROUGE-L is ${two(focus.rougeL)}.`,
    `All ${s.candidates.length} summaries. Word overlap gives ${listed(full)} 1.00, above the close one. ROUGE-L puts the ${lowest.name} one last, at ${two(lowest.rougeL)}.`,
    `A limit: the swapped summary changes the meaning, and still scores ${two(byName.swapped.rougeL)}, like the close one. Order is not meaning.`,
    `Practice variation: walk back from the last entry, and take a word wherever the two are the same: ${focus.named.join(', ')}.`,
  ];
};
// Every text of the finished picture, written here from what the texts come to: what it says, where it stands, its
// colour, and how solid it is. An entry is written dark on a green or violet cell: the last one, and those where the
// walk back takes a word.
const finishedTextsFor = (input) => {
  const s = expectedOf(input);
  const focus = s.candidates.find((entry) => entry.name === input.focus);
  const [rows, columns] = [focus.words.length, s.referenceWords.length];
  const taken = (i, j) => i > 0 && j > 0 && focus.words[i - 1] === s.referenceWords[j - 1] && s.path.some(([a, b]) => a === i && b === j);
  const out = [['words in common, in the same order: a table counts them', 28, 30, INK, 1]];
  s.referenceWords.forEach((word, index) => out.push([word, TABLE_X + (index + 1) * CELL_W + CELL_W / 2, 70, INK, 1]));
  focus.words.forEach((word, index) => out.push([word, TABLE_X - 8, baseY(index + 1), INK, 1]));
  for (let i = 0; i <= rows; i += 1) {
    for (let j = 0; j <= columns; j += 1) {
      const dark = (i === rows && j === columns) || taken(i, j);
      out.push([String(s.table[i][j]), middleX(j), baseY(i), dark ? BG : (i === 0 || j === 0 ? DIM : INK), 1]);
    }
  }
  out.push([`the ${focus.name} summary:`, PANEL_X, 92, INK, 1], [`${focus.shared} of ${focus.words.length} words shared`, PANEL_X, 110, AMBER, 1],
    [`word overlap ${two(focus.overlap)}`, PANEL_X, 128, AMBER, 1], [`${focus.inOrder} words in the same order`, PANEL_X, COUNT_Y, GREEN, 1],
    [`ROUGE-L ${two(focus.rougeL)}`, PANEL_X, 170, GREEN, 1], ['summary', PANEL_X, 208, DIM, 1], ['overlap', PANEL_X + 66, 208, AMBER, 1], ['ROUGE-L', PANEL_X + 128, 208, GREEN, 1]);
  s.candidates.forEach((entry, index) => out.push([entry.name, PANEL_X, 228 + index * 18, INK, 1], [two(entry.overlap), PANEL_X + 66, 228 + index * 18, AMBER, 1],
    [two(entry.rougeL), PANEL_X + 128, 228 + index * 18, GREEN, 1]));
  const swapped = s.candidates.find((entry) => entry.name === 'swapped');
  out.push([RULE_LINE, 28, 350, DIM, 1], [`a limit: the swapped summary says something else, and scores ${two(swapped.rougeL)} all the same`, 28, 374, INK, 1],
    [`practice: the walk back names the words: ${focus.named.join(' ')}`, 28, 398, AMBER, 1],
    ['the two words are the same', 60, 459, DIM, 1], ['the last entry: the count', 282, 459, DIM, 1], ['a word taken on the walk back (practice)', 512, 459, DIM, 1]);
  return out;
};
const byText = (a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] - b[1] || a[2] - b[2]);
const sameTexts = (drawn, wanted, what) => {
  const got = drawn.map((item) => [item.text, item.x, item.y, item.color, item.alpha]).sort(byText);
  const want = [...wanted].sort(byText);
  assert.deepEqual(got.map(([text, , , color, alpha]) => [text, color, alpha]), want.map(([text, , , color, alpha]) => [text, color, alpha]), `${what}: the texts, their colours, how solid`);
  got.forEach(([text, x, y], index) => assert.ok(within(x, want[index][1], 1e-6) && within(y, want[index][2], 1e-6), `${what}: "${text}" stands at ${want[index][1]}, ${want[index][2]}`));
};
// The boxes of the finished picture, in the order they are drawn: the background; every cell of the table, row by row,
// the last one green and those where the walk back takes a word violet; and the two filled boxes of the key. Then the
// outlines: every cell, green where its two words are the same and violet where the walk back passes other words; and
// the outlined box of the key.
const sameShapes = (drawn, input, what) => {
  const s = expectedOf(input);
  const focus = s.candidates.find((entry) => entry.name === input.focus);
  const [rows, columns] = [focus.words.length, s.referenceWords.length];
  const rects = [[0, 0, W, H, BG, 1]];
  const strokes = [];
  for (let i = 0; i <= rows; i += 1) {
    for (let j = 0; j <= columns; j += 1) {
      const same = i > 0 && j > 0 && focus.words[i - 1] === s.referenceWords[j - 1];
      const walked = s.path.some(([a, b]) => a === i && b === j);
      rects.push([TABLE_X + j * CELL_W, TABLE_Y + i * CELL_H, CELL_W - 2, CELL_H - 2, i === rows && j === columns ? GREEN : (walked && same ? TINT : CELL), 1]);
      strokes.push([TABLE_X + j * CELL_W + 0.5, TABLE_Y + i * CELL_H + 0.5, CELL_W - 3, CELL_H - 3, same ? GREEN : (walked ? TINT : LINE), 1]);
    }
  }
  strokes.push([28.5, 448.5, 23, 13, GREEN, 1]);
  rects.push([250, 448, 24, 14, GREEN, 1], [480, 448, 24, 14, TINT, 1]);
  for (const [kind, got, want] of [['boxes', drawn.rects, rects], ['outlines', drawn.strokes, strokes]]) {
    assert.deepEqual(got.map((item) => [item.color, item.alpha]), want.map((item) => [item[4], item[5]]), `${what}: the ${kind}, in order, their colours, how solid`);
    got.forEach((item, index) => assert.ok(['x', 'y', 'w', 'h'].every((key, place) => within(item[key], want[index][place], 1e-6)), `${what}: ${kind} ${index} stands at ${want[index].slice(0, 4).join(', ')}`));
  }
  assert.equal(drawn.paths.length, 0, `${what}: no path is drawn`);
};
const sizeOf = (font) => Number(/([0-9.]+)px/.exec(font)[1]);
// A text's box as the audits measure it: 0.6 em a character, from 0.78 of its size above the baseline to 0.22 below.
const textBox = (item) => {
  const across = item.text.length * 0.6 * sizeOf(item.font);
  const left = item.align === 'center' ? item.x - across / 2 : (item.align === 'right' ? item.x - across : item.x);
  return { text: item.text, x: item.x, y: item.y, left, right: left + across, top: item.y - 0.78 * sizeOf(item.font), bottom: item.y + 0.22 * sizeOf(item.font) };
};
const clear = (a, b) => a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top;
const onCanvas = (box) => box.left >= 0 && box.right <= W && box.top >= 0 && box.bottom <= H;
// At the end of each step every text that is shown keeps on the canvas, and no two touch; across the top each word of
// the reference keeps at least 9 px from the next; and each name of the list ends at least 9 px before its overlap.
const keepsApart = (replay, what) => {
  for (const beat of replay.timeline.beats) {
    const drawn = drawnFor(replay, beat.start + beat.duration - 1e-6);
    const still = drawn.texts.filter((item) => item.alpha > 0).map(textBox);
    for (const box of still) assert.ok(onCanvas(box), `${what}, end of ${beat.kind}: "${box.text}" on the canvas`);
    still.forEach((one, index) => still.slice(index + 1).forEach((other) => assert.ok(clear(one, other), `${what}, end of ${beat.kind}: "${one.text}" and "${other.text}" do not touch`)));
    const across = still.filter((box) => box.y === 70).sort((a, b) => a.left - b.left);
    across.slice(1).forEach((box, index) => assert.ok(box.left - across[index].right >= 9 - 1e-9, `${what}: ${across[index].text} and ${box.text} keep 9 px apart across the top`));
    for (const box of still.filter((each) => each.x === PANEL_X && each.y >= 228 && each.y < 340)) assert.ok(box.right <= PANEL_X + 66 - 9 + 1e-9, `${what}: the name ${box.text} ends 9 px before its overlap`);
  }
};
// Every frame, every 0.1 s, as the list of what drawScene does to the canvas, numbers to six decimals: its digest.
const digestOf = (replay) => {
  const hash = createHash('sha256');
  for (let t = 0; t <= replay.timeline.duration + 1e-9; t += 0.1) {
    const calls = [];
    const state = {};
    const ctx = new Proxy({}, {
      get: (target, key) => (key === 'canvas' ? { width: W, height: H }
        : (Object.hasOwn(state, key) ? state[key] : (...args) => { calls.push(`${String(key)}(${args.map((x) => (typeof x === 'number' ? x.toFixed(6) : JSON.stringify(x))).join(',')})`); })),
      set: (target, key, value) => { state[key] = value; calls.push(`${String(key)}=${JSON.stringify(value)}`); return true; },
    });
    drawScene(ctx, replay.at(t));
    hash.update(`${calls.join(';')}\n`);
  }
  return hash.digest('hex');
};

const PUBLISHED = [
  "A reference, across the top, and a summary with the same 10 words in another order, down the side.",
  "What shipped asks how many words the two have in common, wherever they stand: 10 of 10, so the word overlap is 1.00.",
  "The table is filled row by row. An entry looks at one word of each text. Same words: the entry up and to the left, plus 1. Other words: the larger of the entry above and the entry to the left.",
  "Every entry is the answer for the words before it: how many of them the two texts have in common in the same order.",
  "The last entry is 4. That is 4 of the summary's 10 words, and 4 of the reference's 10: ROUGE-L is 0.40.",
  "All 4 summaries. Word overlap gives the jumbled one and the swapped one 1.00, above the close one. ROUGE-L puts the jumbled one last, at 0.40.",
  "A limit: the swapped summary changes the meaning, and still scores 0.80, like the close one. Order is not meaning.",
  "Practice variation: walk back from the last entry, and take a word wherever the two are the same: customer, asked, of, the.",
];
const PUBLISHED_TEXTS = [
  ["words in common, in the same order: a table counts them",28,30,"#e9edf6"],
  ["the",187,70,"#e9edf6"],
  ["customer",237,70,"#e9edf6"],
  ["asked",287,70,"#e9edf6"],
  ["for",337,70,"#e9edf6"],
  ["a",387,70,"#e9edf6"],
  ["refund",437,70,"#e9edf6"],
  ["of",487,70,"#e9edf6"],
  ["the",537,70,"#e9edf6"],
  ["second",587,70,"#e9edf6"],
  ["charge",637,70,"#e9edf6"],
  ["charge",104,115,"#e9edf6"],
  ["refund",104,137,"#e9edf6"],
  ["second",104,159,"#e9edf6"],
  ["customer",104,181,"#e9edf6"],
  ["the",104,203,"#e9edf6"],
  ["asked",104,225,"#e9edf6"],
  ["of",104,247,"#e9edf6"],
  ["a",104,269,"#e9edf6"],
  ["for",104,291,"#e9edf6"],
  ["the",104,313,"#e9edf6"],
  ["0",136,93,"#9aa5bd"],
  ["0",186,93,"#9aa5bd"],
  ["0",236,93,"#9aa5bd"],
  ["0",286,93,"#9aa5bd"],
  ["0",336,93,"#9aa5bd"],
  ["0",386,93,"#9aa5bd"],
  ["0",436,93,"#9aa5bd"],
  ["0",486,93,"#9aa5bd"],
  ["0",536,93,"#9aa5bd"],
  ["0",586,93,"#9aa5bd"],
  ["0",636,93,"#9aa5bd"],
  ["0",136,115,"#9aa5bd"],
  ["0",186,115,"#e9edf6"],
  ["0",236,115,"#e9edf6"],
  ["0",286,115,"#e9edf6"],
  ["0",336,115,"#e9edf6"],
  ["0",386,115,"#e9edf6"],
  ["0",436,115,"#e9edf6"],
  ["0",486,115,"#e9edf6"],
  ["0",536,115,"#e9edf6"],
  ["0",586,115,"#e9edf6"],
  ["1",636,115,"#e9edf6"],
  ["0",136,137,"#9aa5bd"],
  ["0",186,137,"#e9edf6"],
  ["0",236,137,"#e9edf6"],
  ["0",286,137,"#e9edf6"],
  ["0",336,137,"#e9edf6"],
  ["0",386,137,"#e9edf6"],
  ["1",436,137,"#e9edf6"],
  ["1",486,137,"#e9edf6"],
  ["1",536,137,"#e9edf6"],
  ["1",586,137,"#e9edf6"],
  ["1",636,137,"#e9edf6"],
  ["0",136,159,"#9aa5bd"],
  ["0",186,159,"#e9edf6"],
  ["0",236,159,"#e9edf6"],
  ["0",286,159,"#e9edf6"],
  ["0",336,159,"#e9edf6"],
  ["0",386,159,"#e9edf6"],
  ["1",436,159,"#e9edf6"],
  ["1",486,159,"#e9edf6"],
  ["1",536,159,"#e9edf6"],
  ["2",586,159,"#e9edf6"],
  ["2",636,159,"#e9edf6"],
  ["0",136,181,"#9aa5bd"],
  ["0",186,181,"#e9edf6"],
  ["1",236,181,"#0d1119"],
  ["1",286,181,"#e9edf6"],
  ["1",336,181,"#e9edf6"],
  ["1",386,181,"#e9edf6"],
  ["1",436,181,"#e9edf6"],
  ["1",486,181,"#e9edf6"],
  ["1",536,181,"#e9edf6"],
  ["2",586,181,"#e9edf6"],
  ["2",636,181,"#e9edf6"],
  ["0",136,203,"#9aa5bd"],
  ["1",186,203,"#e9edf6"],
  ["1",236,203,"#e9edf6"],
  ["1",286,203,"#e9edf6"],
  ["1",336,203,"#e9edf6"],
  ["1",386,203,"#e9edf6"],
  ["1",436,203,"#e9edf6"],
  ["1",486,203,"#e9edf6"],
  ["2",536,203,"#e9edf6"],
  ["2",586,203,"#e9edf6"],
  ["2",636,203,"#e9edf6"],
  ["0",136,225,"#9aa5bd"],
  ["1",186,225,"#e9edf6"],
  ["1",236,225,"#e9edf6"],
  ["2",286,225,"#0d1119"],
  ["2",336,225,"#e9edf6"],
  ["2",386,225,"#e9edf6"],
  ["2",436,225,"#e9edf6"],
  ["2",486,225,"#e9edf6"],
  ["2",536,225,"#e9edf6"],
  ["2",586,225,"#e9edf6"],
  ["2",636,225,"#e9edf6"],
  ["0",136,247,"#9aa5bd"],
  ["1",186,247,"#e9edf6"],
  ["1",236,247,"#e9edf6"],
  ["2",286,247,"#e9edf6"],
  ["2",336,247,"#e9edf6"],
  ["2",386,247,"#e9edf6"],
  ["2",436,247,"#e9edf6"],
  ["3",486,247,"#0d1119"],
  ["3",536,247,"#e9edf6"],
  ["3",586,247,"#e9edf6"],
  ["3",636,247,"#e9edf6"],
  ["0",136,269,"#9aa5bd"],
  ["1",186,269,"#e9edf6"],
  ["1",236,269,"#e9edf6"],
  ["2",286,269,"#e9edf6"],
  ["2",336,269,"#e9edf6"],
  ["3",386,269,"#e9edf6"],
  ["3",436,269,"#e9edf6"],
  ["3",486,269,"#e9edf6"],
  ["3",536,269,"#e9edf6"],
  ["3",586,269,"#e9edf6"],
  ["3",636,269,"#e9edf6"],
  ["0",136,291,"#9aa5bd"],
  ["1",186,291,"#e9edf6"],
  ["1",236,291,"#e9edf6"],
  ["2",286,291,"#e9edf6"],
  ["3",336,291,"#e9edf6"],
  ["3",386,291,"#e9edf6"],
  ["3",436,291,"#e9edf6"],
  ["3",486,291,"#e9edf6"],
  ["3",536,291,"#e9edf6"],
  ["3",586,291,"#e9edf6"],
  ["3",636,291,"#e9edf6"],
  ["0",136,313,"#9aa5bd"],
  ["1",186,313,"#e9edf6"],
  ["1",236,313,"#e9edf6"],
  ["2",286,313,"#e9edf6"],
  ["3",336,313,"#e9edf6"],
  ["3",386,313,"#e9edf6"],
  ["3",436,313,"#e9edf6"],
  ["3",486,313,"#e9edf6"],
  ["4",536,313,"#0d1119"],
  ["4",586,313,"#e9edf6"],
  ["4",636,313,"#0d1119"],
  ["the jumbled summary:",690,92,"#e9edf6"],
  ["10 of 10 words shared",690,110,"#f0b94b"],
  ["word overlap 1.00",690,128,"#f0b94b"],
  ["4 words in the same order",690,152,"#62d98a"],
  ["ROUGE-L 0.40",690,170,"#62d98a"],
  ["summary",690,208,"#9aa5bd"],
  ["overlap",756,208,"#f0b94b"],
  ["ROUGE-L",818,208,"#62d98a"],
  ["close",690,228,"#e9edf6"],
  ["0.80",756,228,"#f0b94b"],
  ["0.80",818,228,"#62d98a"],
  ["jumbled",690,246,"#e9edf6"],
  ["1.00",756,246,"#f0b94b"],
  ["0.40",818,246,"#62d98a"],
  ["short",690,264,"#e9edf6"],
  ["0.67",756,264,"#f0b94b"],
  ["0.67",818,264,"#62d98a"],
  ["swapped",690,282,"#e9edf6"],
  ["1.00",756,282,"#f0b94b"],
  ["0.80",818,282,"#62d98a"],
  ["same words: the entry up and to the left, plus 1. other words: the larger of the entry above and the one to the left",28,350,"#9aa5bd"],
  ["a limit: the swapped summary says something else, and scores 0.80 all the same",28,374,"#e9edf6"],
  ["practice: the walk back names the words: customer asked of the",28,398,"#f0b94b"],
  ["the two words are the same",60,459,"#9aa5bd"],
  ["the last entry: the count",282,459,"#9aa5bd"],
  ["a word taken on the walk back (practice)",512,459,"#9aa5bd"],
];
const PUBLISHED_DIGEST = '44ffac651ec08e507cd4787cd223fd421e3704726aad3656278f13f6fcad3a34';
const FURTHER_CAPTIONS = [
  [
    "A reference, across the top, and a summary with the same 9 words in another order, down the side.",
    "What shipped asks how many words the two have in common, wherever they stand: 9 of 9, so the word overlap is 1.00.",
    "The table is filled row by row. An entry looks at one word of each text. Same words: the entry up and to the left, plus 1. Other words: the larger of the entry above and the entry to the left.",
    "Every entry is the answer for the words before it: how many of them the two texts have in common in the same order.",
    "The last entry is 4. That is 4 of the summary's 9 words, and 4 of the reference's 9: ROUGE-L is 0.44.",
    "All 4 summaries. Word overlap gives the jumbled one and the swapped one 1.00, above the close one. ROUGE-L puts the short one last, at 0.33.",
    "A limit: the swapped summary changes the meaning, and still scores 0.78, like the close one. Order is not meaning.",
    "Practice variation: walk back from the last entry, and take a word wherever the two are the same: the, nurse, gave, the.",
  ],
  [
    "A reference, across the top, and a summary with the same 10 words in another order, down the side.",
    "What shipped asks how many words the two have in common, wherever they stand: 10 of 10, so the word overlap is 1.00.",
    "The table is filled row by row. An entry looks at one word of each text. Same words: the entry up and to the left, plus 1. Other words: the larger of the entry above and the entry to the left.",
    "Every entry is the answer for the words before it: how many of them the two texts have in common in the same order.",
    "The last entry is 5. That is 5 of the summary's 10 words, and 5 of the reference's 10: ROUGE-L is 0.50.",
    "All 5 summaries. Word overlap gives the jumbled one, the swapped one, and the reversed one 1.00, above the close one. ROUGE-L puts the reversed one last, at 0.30.",
    "A limit: the swapped summary changes the meaning, and still scores 0.70, like the close one. Order is not meaning.",
    "Practice variation: walk back from the last entry, and take a word wherever the two are the same: the, build, because, an, old.",
  ],
];
test('the further inputs replay what the Python solution traces, and every score is what their words come to', () => {
  assert.equal(ALTERNATES.length, 2);
  for (const replay of [lessonReplay, ...further()]) {
    assert.deepEqual(replay.trace, replay.stored, `${replay.label}: the trace is the Python suite's`);
    assert.deepEqual(replay.trace, expectedOf(replay.data), `${replay.label}: the trace is what its words come to, found here another way`);
  }
});

test("the further inputs leave the lesson's own figure exactly as published", () => {
  assert.deepEqual(timeline.beats.map((beat) => beat.caption), PUBLISHED);
  const end = frame(W, H, scene, drawScene, timeline.duration);
  assert.deepEqual(end.texts.map((item) => [item.text, Math.round(item.x * 100) / 100, item.y, item.color]), PUBLISHED_TEXTS);
  assert.equal(digestOf(lessonReplay), PUBLISHED_DIGEST, 'every frame, every 0.1 s, draws what the published model drew');
});

test("each further input is another set of texts than the lesson's, and its captions' claims hold", () => {
  const replays = [lessonReplay, ...further()];
  const features = ({ data: input, trace: built }) => {
    const byName = Object.fromEntries(built.candidates.map((entry) => [entry.name, entry]));
    const lowest = [...built.candidates].sort((a, b) => Number(a.rougeL) - Number(b.rougeL))[0];
    return [input.reference, byName[input.focus].text, byName.close.text, byName.swapped.text, byName[input.focus].rougeL, byName[input.focus].named.join(' '),
      byName.swapped.rougeL, lowest.name, built.path.length];
  };
  const seen = replays.map(features);
  seen.forEach((one, first) => seen.slice(first + 1).forEach((other, offset) => one.forEach((value, which) => assert.notEqual(value, other[which],
    `${replays[first].label} and ${replays[first + 1 + offset].label} differ in feature ${which}`))));
  for (const replay of replays) claimsHold(replay.data, replay.label);
  // The ward: the jumbled note keeps 4 of its 9 words in order, the patient giving the nurse a dose scores 0.78 like the
  // close note, and the short one comes last at 0.33. The build: the jumbled report keeps 5 of 10 in order, the report
  // where the cache failed because the library held an old build scores 0.70 like the close one, and the reversed one
  // comes last at 0.30.
  assert.deepEqual(further().map(({ trace: built }) => [built.referenceWords.length, built.candidates.map((entry) => [entry.name, entry.shared, entry.inOrder, entry.overlap, entry.rougeL]),
    built.path.length, built.table.at(-1).at(-1)]), [
    [9, [['close', 7, 7, '0.7778', '0.7778'], ['jumbled', 9, 4, '1.0000', '0.4444'], ['short', 2, 2, '0.3333', '0.3333'], ['swapped', 9, 7, '1.0000', '0.7778']], 12, 4],
    [10, [['close', 7, 7, '0.7000', '0.7000'], ['jumbled', 10, 5, '1.0000', '0.5000'], ['short', 3, 3, '0.4615', '0.4615'], ['swapped', 10, 7, '1.0000', '0.7000'],
      ['reversed', 10, 3, '1.0000', '0.3000']], 13, 5],
  ]);
  // Each reads as the lesson's do: the close summary shares all but at most three of the reference's words, the short
  // one has at most half as many words as the reference, rounded up, and the swapped one moves two or three of its words.
  for (const { data: input, label } of replays) {
    const s = expectedOf(input);
    const byName = Object.fromEntries(s.candidates.map((entry) => [entry.name, entry]));
    assert.ok(byName.close.shared >= s.referenceWords.length - 3 && byName.short.words.length < s.referenceWords.length / 2 + 1, label);
    const moved = byName.swapped.words.filter((word, index) => word !== s.referenceWords[index]).length;
    assert.ok(moved >= 2 && moved <= 3, `${label}: the swapped summary moves ${moved} words`);
  }
});

test('each further input states what was found in its captions, at a reading pace, and keeps the published steps and their lengths', () => {
  further().forEach((replay, index) => {
    const captions = replay.timeline.beats.map((beat) => beat.caption);
    assert.deepEqual(captions, FURTHER_CAPTIONS[index], replay.label);
    assert.deepEqual(captions, captionsFor(replay.data), `${replay.label}: the captions are those its texts give`);
    for (const beat of replay.timeline.beats) {
      assert.ok(beat.caption.length / beat.duration <= 60, `${replay.label}, ${beat.kind}: ${(beat.caption.length / beat.duration).toFixed(1)} characters a second`);
      assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
    }
    assert.deepEqual(replay.timeline.beats.map((beat) => [beat.kind, beat.start, beat.duration]), timeline.beats.map((beat) => [beat.kind, beat.start, beat.duration]));
    assert.deepEqual([replay.timeline.duration, replay.timeline.markers], [timeline.duration, timeline.markers]);
  });
  assert.deepEqual(timeline.beats.map((beat) => beat.caption), captionsFor(data), "the lesson's own captions are those its texts give");
});

test('each further input: the table is filled entry by entry, row by row, the first two rows slowly, and every entry follows from its neighbors', () => {
  for (const replay of further()) {
    const { label, timeline: laid } = replay;
    let before = 0;
    for (let t = 0; t <= laid.duration; t += 0.05) {
      const at = replay.at(t);
      assert.ok(Number.isInteger(at.filled) && at.filled >= before && at.filled <= at.total, `${label}: the entries only come at ${t.toFixed(2)}`);
      before = at.filled;
      if (at.filled > 0) assert.equal(at.grid, 1, `${label}: the empty table is there before it is filled`);
      if (at.last > 0) assert.equal(at.filled, at.total, `${label}: the last entry is marked when the table is full at ${t.toFixed(2)}`);
      if (at.focus.inOrderShown > 0) assert.equal(at.last, 1, label);
      if (at.focus.scoreShown > 0) assert.equal(at.focus.inOrderShown, 1, label);
      if (at.candidates.some((entry) => entry.shown > 0)) assert.equal(at.focus.scoreShown, 1, label);
      if (at.walked > 0) assert.ok(at.limit === 1 && at.candidates.every((entry) => entry.shown === 1), label);
      if (at.named > 0) assert.equal(at.walked, at.path.length, `${label}: the words are named when the walk has arrived at ${t.toFixed(2)}`);
      if (at.focus.overlapShown > 0) assert.equal(at.focus.sharedShown, 1, label);
    }
    const end = replay.at(laid.duration);
    const [rows, columns] = [end.rowWords.length, end.columnWords.length];
    assert.deepEqual([end.rowWords, end.columnWords, end.total], [wordsOf(replay.data.candidates.find((entry) => entry.name === replay.data.focus).text), wordsOf(replay.data.reference), rows * columns]);
    assert.deepEqual(end.table, tableOf(end.rowWords, end.columnWords), `${label}: every entry is the count for the words before it`);
    for (let i = 1; i <= rows; i += 1) {
      for (let j = 1; j <= columns; j += 1) {
        const rule = end.rowWords[i - 1] === end.columnWords[j - 1] ? end.table[i - 1][j - 1] + 1 : Math.max(end.table[i - 1][j], end.table[i][j - 1]);
        assert.equal(end.table[i][j], rule, `${label}: the entry in row ${i} and column ${j} follows from its neighbors`);
      }
    }
    const rule = beatIn(replay, 'rule');
    const fill = beatIn(replay, 'fill');
    assert.deepEqual([replay.at(rule.start + 0.6 + 2.01).filled, replay.at(rule.start + rule.duration - 0.01).filled, replay.at(fill.start + fill.duration - 0.01).filled],
      [columns, 2 * columns, rows * columns], `${label}: the first row in two seconds, the second by the end of the rule, and the rest in the next step`);
  }
});

test('each further input: while the first two rows fill, each new entry comes from the neighbor it follows from', () => {
  for (const replay of further()) {
    const { label } = replay;
    const end = replay.at(replay.timeline.duration);
    const columns = end.columnWords.length;
    const sourceIn = (i, j) => (end.rowWords[i - 1] === end.columnWords[j - 1] ? [i - 1, j - 1] : (end.table[i - 1][j] >= end.table[i][j - 1] ? [i - 1, j] : [i, j - 1]));
    let coming = 0;
    const shareOf = new Map();
    for (const [t, drawn, now] of framesIn(replay, 'rule')) {
      const away = digits(drawn).filter((text) => !end.table.some((row, i) => row.some((value, j) => within(text.x, middleX(j)) && within(text.y, baseY(i)))));
      assert.ok(away.length <= 1, `${label}: one entry on its way at a time (${t.toFixed(2)})`);
      for (const text of away) {
        const order = now.filled - 1;
        const [i, j] = [Math.floor(order / columns) + 1, (order % columns) + 1];
        const [fromI, fromJ] = sourceIn(i, j);
        assert.ok(i <= 2, `${label}: only the first two rows fill slowly`);
        assert.equal(text.text, String(end.table[i][j]), `${label}: the newest entry is the one on its way (${t.toFixed(2)})`);
        const along = (text.x - middleX(fromJ)) / ((middleX(j) - middleX(fromJ)) || 1);
        const down = (text.y - baseY(fromI)) / ((baseY(i) - baseY(fromI)) || 1);
        if (fromJ !== j && fromI !== i) assert.ok(within(along, down, 1e-6), `${label}: straight from up and to the left (${t.toFixed(2)})`);
        if (fromJ === j) assert.ok(within(text.x, middleX(j), 1e-6), `${label}: straight down from the entry above (${t.toFixed(2)})`);
        if (fromI === i) assert.ok(within(text.y, baseY(i), 1e-6), `${label}: straight from the entry to the left (${t.toFixed(2)})`);
        for (const share of [fromJ !== j ? along : null, fromI !== i ? down : null].filter((value) => value !== null)) {
          assert.ok(share > -1e-9 && share < 1 + 1e-9, `${label}: between its neighbor and its place (${t.toFixed(2)})`);
        }
        const share = fromJ !== j ? along : down;
        assert.ok(!shareOf.has(order) || share >= shareOf.get(order) - 1e-9, `${label}: the entry in row ${i} and column ${j} only comes nearer its place (${t.toFixed(2)})`);
        shareOf.set(order, share);
        coming += 1;
      }
    }
    assert.ok(coming > 15 && shareOf.size > 8, `${label}: the entries are seen coming from their neighbors`);
  }
});

test('each further input: a cursor marks the entry being filled through both fills, and is gone when the table is full', () => {
  for (const replay of further()) {
    const { label } = replay;
    const columns = replay.trace.referenceWords.length;
    const cursorsIn = (drawn) => drawn.strokes.filter((stroke) => stroke.color === INK && within(stroke.w, CELL_W) && within(stroke.h, CELL_H));
    const places = new Set();
    for (const kind of ['rule', 'fill']) {
      for (const [t, drawn, now] of framesIn(replay, kind)) {
        const cursors = cursorsIn(drawn);
        if (now.filled === 0 || now.filled === now.total) { assert.equal(cursors.length, 0, `${label}: no cursor before or after the fill (${t.toFixed(2)})`); continue; }
        assert.equal(cursors.length, 1, `${label}: one cursor (${t.toFixed(2)})`);
        const order = now.filled - 1;
        assert.deepEqual([cursors[0].x + 1, cursors[0].y + 1], [TABLE_X + ((order % columns) + 1) * CELL_W, TABLE_Y + (Math.floor(order / columns) + 1) * CELL_H], `${label}: on the newest entry (${t.toFixed(2)})`);
        places.add(`${cursors[0].x},${cursors[0].y}`);
      }
    }
    assert.ok(places.size > 40, `${label}: the cursor is seen moving through the table`);
    assert.equal(cursorsIn(drawnFor(replay, replay.timeline.duration)).length, 0, label);
  }
});

test('each further input: the count in the last entry goes to the panel, to the line of the words in the same order', () => {
  for (const replay of further()) {
    const { label } = replay;
    const end = replay.at(replay.timeline.duration);
    const [rows, columns] = [end.rowWords.length, end.columnWords.length];
    let [going, before, midway] = [0, -1, 0];
    for (const [t, drawn, now] of framesIn(replay, 'result')) {
      const away = digits(drawn).filter((text) => text.color === GREEN);
      if (!away.length) continue;
      assert.equal(away.length, 1, label);
      const [text] = away;
      assert.equal(text.text, String(end.table[rows][columns]), label);
      const share = (text.x - middleX(columns)) / (PANEL_X + 3 - middleX(columns));
      assert.ok(share > -1e-9 && share < 1 + 1e-9 && within((text.y - baseY(rows)) / (COUNT_Y - baseY(rows)), share, 1e-6), `${label}: on the way from the last entry to the panel (${t.toFixed(2)})`);
      assert.equal(now.last, 1, `${label}: it goes once the last entry is marked`);
      assert.ok(share >= before - 1e-9, `${label}: the count only comes nearer the panel (${t.toFixed(2)})`);
      before = share;
      if (share > 0.25 && share < 0.75) midway += 1;
      going += 1;
    }
    assert.ok(going > 5 && midway > 2, `${label}: the count is seen going to the panel`);
    const panel = drawnFor(replay, replay.timeline.duration).texts.find((item) => item.x === PANEL_X && item.y === COUNT_Y);
    assert.equal(panel.text, `${end.table[rows][columns]} words in the same order`, label);
  }
});

test('each further input: the walk back goes from entry to entry along its path, and takes the words the practice names', () => {
  for (const replay of further()) {
    const { label, trace: built } = replay;
    const end = replay.at(replay.timeline.duration);
    const { rowWords, columnWords, table } = end;
    assert.deepEqual(built.path, pathOf(rowWords, columnWords, table), label);
    assert.deepEqual(built.path[0], [rowWords.length, columnWords.length], `${label}: the walk starts at the last entry`);
    for (let index = 1; index < built.path.length; index += 1) {
      const [[i, j], [nextI, nextJ]] = [built.path[index - 1], built.path[index]];
      const same = rowWords[i - 1] === columnWords[j - 1];
      assert.deepEqual([i - nextI, j - nextJ], same ? [1, 1] : (table[i - 1][j] >= table[i][j - 1] ? [1, 0] : [0, 1]), `${label}: step ${index}`);
    }
    const [lastI, lastJ] = built.path.at(-1);
    assert.ok(lastI === 1 || lastJ === 1, `${label}: the walk ends at the edge of the table`);
    const taken = built.path.filter(([i, j]) => rowWords[i - 1] === columnWords[j - 1]);
    const named = taken.map(([, j]) => columnWords[j - 1]).reverse();
    assert.deepEqual(named, end.focus.named, `${label}: the words taken are those the practice names`);
    assert.equal(taken.length, table[rowWords.length][columnWords.length], `${label}: as many as the last entry counts`);
    assert.ok(inOrder(named, rowWords) && inOrder(named, columnWords), `${label}: in the same order in both texts`);
    let [between, walkedBefore, onward] = [0, 0, -1];
    for (const [t, drawn, now] of framesIn(replay, 'practice')) {
      assert.ok(now.walked >= walkedBefore && now.walked <= built.path.length, label);
      walkedBefore = now.walked;
      // The cells the walk has passed are marked as it passes them, and no others: violet where it takes a word, edged
      // violet where it passes other words.
      const passed = now.path.slice(0, now.walked);
      const marks = [];
      for (let i = 0; i <= rowWords.length; i += 1) {
        for (let j = 0; j <= columnWords.length; j += 1) {
          const same = i > 0 && j > 0 && rowWords[i - 1] === columnWords[j - 1];
          const on = passed.some(([a, b]) => a === i && b === j);
          marks.push([i === rowWords.length && j === columnWords.length ? GREEN : (on && same ? TINT : CELL), same ? GREEN : (on ? TINT : LINE)]);
        }
      }
      assert.deepEqual(drawn.rects.slice(1, 1 + marks.length).map((item, index) => [item.color, drawn.strokes[index].color]), marks, `${label}: the cells the walk has passed, and no others (${t.toFixed(2)})`);
      const found = drawn.strokes.filter((stroke) => stroke.color === INK && within(stroke.w, CELL_W) && within(stroke.h, CELL_H));
      if (now.walked === 0 || now.walked === now.path.length) { assert.equal(found.length, 0, `${label}: no walker before or after the walk (${t.toFixed(2)})`); continue; }
      assert.equal(found.length, 1, label);
      const [x, y] = [found[0].x + 1, found[0].y + 1];
      // Where the walker stands along the path: a step of it, and how far along that step, on the line between its two
      // entries. It only goes on.
      const places = now.path.slice(0, -1).flatMap(([fromI, fromJ], step) => {
        const [toI, toJ] = now.path[step + 1];
        const [ax, ay, bx, by] = [TABLE_X + fromJ * CELL_W, TABLE_Y + fromI * CELL_H, TABLE_X + toJ * CELL_W, TABLE_Y + toI * CELL_H];
        const share = ax !== bx ? (x - ax) / (bx - ax) : (y - ay) / (by - ay);
        return share > -1e-9 && share < 1 + 1e-9 && within(x, ax + (bx - ax) * share, 1e-6) && within(y, ay + (by - ay) * share, 1e-6) ? [step + share] : [];
      });
      assert.ok(places.length > 0, `${label}: on a step of the path (${t.toFixed(2)})`);
      const ahead = places.filter((place) => place >= onward - 1e-9);
      assert.ok(ahead.length > 0, `${label}: the walker only goes on along the path (${t.toFixed(2)})`);
      onward = Math.min(...ahead);
      if (!now.path.some(([i, j]) => within(x, TABLE_X + j * CELL_W) && within(y, TABLE_Y + i * CELL_H))) between += 1;
    }
    assert.ok(between > 10, `${label}: the walker is seen going from entry to entry`);
    const practice = beatIn(replay, 'practice');
    assert.equal(replay.at(practice.start + practice.duration - 0.01).walked, built.path.length, `${label}: the walk has arrived before the step ends`);
  }
});

test('each further input: the words of the summary slide in from the left, and the rows of the list rise into place', () => {
  for (const replay of further()) {
    const { label, trace: built } = replay;
    const end = replay.at(replay.timeline.duration);
    let sliding = 0;
    for (const [t, drawn] of framesIn(replay, 'intro')) {
      for (const text of drawn.texts.filter((item) => item.align === 'right' && end.rowWords.includes(item.text) && item.x < TABLE_X)) {
        assert.ok(text.x >= TABLE_X - 8 - SLIDE - 1e-9 && text.x <= TABLE_X - 8 + 1e-9, `${label}: ${text.text} (${t.toFixed(2)})`);
        if (text.x < TABLE_X - 8 - 1e-6) sliding += 1;
      }
    }
    assert.ok(sliding > 10, `${label}: the words are seen sliding in`);
    // The words come in row by row, each first seen 16 px left of its place; the words across the top fade in, and
    // then the table.
    const intro = framesIn(replay, 'intro');
    const firsts = end.rowWords.map((word, index) => intro.find(([, drawn]) => drawn.texts.some((item) => item.text === word && item.align === 'right' && item.y === baseY(index + 1) && item.alpha > 0)));
    firsts.forEach((first, index) => {
      const seen = first[1].texts.find((item) => item.text === end.rowWords[index] && item.align === 'right' && item.y === baseY(index + 1));
      assert.ok(within(seen.x, TABLE_X - 8 - SLIDE, 1), `${label}: ${seen.text} is first seen 16 px left of its place, at ${seen.x.toFixed(2)}`);
      if (index > 0) assert.ok(first[0] > firsts[index - 1][0], `${label}: row ${index + 1} comes after row ${index}`);
    });
    const fades = intro.map(([, drawn]) => [drawn.texts.find((item) => item.y === 70 && item.text === end.columnWords[0])?.alpha ?? 0,
      drawn.rects.find((item) => item.x === TABLE_X && item.y === TABLE_Y && item.w === CELL_W - 2)?.alpha ?? 0]);
    for (const [which, what] of [[0, 'the words across the top'], [1, 'the table']]) {
      const alphas = fades.map((pair) => pair[which]);
      alphas.forEach((value, step) => step === 0 || assert.ok(value >= alphas[step - 1] - 1e-9, `${label}: ${what} only come in`));
      assert.ok(alphas.some((value) => value > 0 && value < 1) && alphas.at(-1) === 1, `${label}: ${what} fade in`);
    }
    assert.ok(fades.findIndex(([top]) => top > 0) < fades.findIndex(([, table]) => table > 0), `${label}: the words across the top come before the table`);
    const names = built.candidates.map((entry) => entry.name);
    let rising = 0;
    for (const [t, drawn] of framesIn(replay, 'all')) {
      for (const text of drawn.texts.filter((item) => item.x === PANEL_X && names.includes(item.text) && item.y > 220)) {
        const index = names.indexOf(text.text);
        assert.ok(text.y >= 228 + index * 18 - 1e-9 && text.y <= 228 + index * 18 + RISE + 1e-9, `${label}: ${text.text} (${t.toFixed(2)})`);
        if (text.y > 228 + index * 18 + 1e-6) rising += 1;
      }
    }
    assert.ok(rising > 5, `${label}: the rows are seen rising`);
    const comeIn = names.map((name) => framesIn(replay, 'all').find(([, drawn]) => drawn.texts.some((item) => item.x === PANEL_X && item.text === name && item.y > 220 && item.alpha > 0))?.[0]);
    comeIn.forEach((t, index) => assert.ok(t !== undefined && (index === 0 || t > comeIn[index - 1]), `${label}: the row of ${names[index]} comes after the one above it`));
    assert.deepEqual(drawnFor(replay, replay.timeline.duration).texts.filter((item) => item.x === PANEL_X && item.y > 220 && item.y < 340).map((item) => micro(item.y)),
      names.map((_, index) => 228 + index * 18), `${label}: one row for each summary, 18 px apart`);
  }
});

test('each further input: nothing is taken back, and each step finishes what it starts', () => {
  for (const replay of further()) {
    const { label, timeline: laid } = replay;
    const alphasOf = (at) => [at.headers, ...at.rowsShown, ...at.rowsIn, at.grid, at.last, at.countFly, at.focus.sharedShown, at.focus.overlapShown, at.focus.inOrderShown,
      at.focus.scoreShown, ...at.candidates.map((entry) => entry.shown), at.limit, at.named];
    let before = null;
    for (let t = 0; t <= laid.duration; t += 0.05) {
      const at = replay.at(t);
      assert.ok(at.caption.length > 20, label);
      assert.equal(at.finished, t >= laid.duration, `${label}: finished only at the end (${t.toFixed(2)})`);
      const alphas = alphasOf(at);
      for (const value of alphas) assert.ok(value >= 0 && value <= 1, label);
      const values = [...alphas, at.filled, at.walked];
      if (before) values.forEach((value, index) => assert.ok(value >= before[index], `${label}: nothing is taken back at ${t.toFixed(2)}`));
      before = values;
    }
    for (const beat of laid.beats) {
      const at = replay.at(beat.start + beat.duration - 1e-6);
      assert.ok(alphasOf(at).every((value) => value === 0 || value === 1) && at.arriving === 1, `${label}: everything is in place at the end of ${beat.kind}`);
      assert.ok([0, at.path.length].includes(at.walked), `${label}: the walk is not halfway at the end of ${beat.kind}`);
    }
    assert.deepEqual([replay.at(0).filled, replay.at(0).walked, replay.at(0).grid], [0, 0, 0], label);
  }
});

test('each further input ends on the picture its texts give, text by text and box by box, every text on the canvas and apart', () => {
  for (const replay of [lessonReplay, ...further()]) {
    const end = drawnFor(replay, replay.timeline.duration);
    sameTexts(end.texts, finishedTextsFor(replay.data), replay.label);
    sameShapes(end, replay.data, replay.label);
    keepsApart(replay, replay.label);
    assert.equal(replay.at(replay.timeline.duration).finished, true, replay.label);
  }
});

// Inputs at the edges of the limits: the same list, under the same names, as the Python suite's. Each is the lesson's
// input, the ward's or the build's with changes, a path and a value each (GONE takes the name away), or a whole
// input. Each is drawn (key null), or refused at the first
// limit it breaks, with the reason below.
const GONE = '@gone@';
const LIMIT_CASES = [
  {"name": "the lesson's texts", "base": "lesson", "changes": [], "key": null},
  {"name": "the ward's texts", "base": "ward", "changes": [], "key": null},
  {"name": "the build's texts", "base": "build", "changes": [], "key": null},
  {"name": "an input without a focus", "base": "ward", "changes": [[["focus"], "@gone@"]], "key": "fields"},
  {"name": "an input with a note besides", "base": "ward", "changes": [[["note"], "checked"]], "key": "fields"},
  {"name": "an input with a note in place of its focus", "base": "ward", "changes": [[["focus"], "@gone@"], [["note"], "jumbled"]], "key": "fields"},
  {"name": "an input that is a list", "base": null, "input": ["The nurse gave the patient a second dose today."], "key": "fields"},
  {"name": "an input that is a text", "base": null, "input": "The nurse gave the patient a second dose today.", "key": "fields"},
  {"name": "an input that is a number", "base": null, "input": 9, "key": "fields"},
  {"name": "a reference that is a number", "base": "ward", "changes": [[["reference"], 12]], "key": "reference"},
  {"name": "a reference of true", "base": "ward", "changes": [[["reference"], true]], "key": "reference"},
  {"name": "a reference that is null", "base": "ward", "changes": [[["reference"], null]], "key": "reference"},
  {"name": "a reference written as a list of words", "base": "ward", "changes": [[["reference"], ["the", "nurse", "gave"]]], "key": "reference"},
  {"name": "a reference with a new line after it", "base": "ward", "changes": [[["reference"], "The nurse gave the patient a second dose today.\n"]], "key": "reference"},
  {"name": "a reference with a tab between its words", "base": "ward", "changes": [[["reference"], "The\tnurse gave the patient a second dose today."]], "key": "reference"},
  {"name": "a reference with a no-break space", "base": "ward", "changes": [[["reference"], "The nurse gave the patient a second dose today."]], "key": "reference"},
  {"name": "a reference with a letter outside ASCII", "base": "ward", "changes": [[["reference"], "The nurse gave the patient a second dose todáy."]], "key": "reference"},
  {"name": "a reference with a byte order mark", "base": "ward", "changes": [[["reference"], "The﻿nurse gave the patient a second dose today."]], "key": "reference"},
  {"name": "a reference with a letter JavaScript lowers into two", "base": "ward", "changes": [[["reference"], "İhe nurse gave the patient a second dose today."]], "key": "reference"},
  {"name": "two summaries", "base": "ward", "changes": [[["candidates"], [{"name": "close", "text": "The nurse gave the patient a repeat injection today."}, {"name": "swapped", "text": "The patient gave the nurse a second dose today."}]]], "key": "candidates"},
  {"name": "three summaries", "base": "ward", "changes": [[["candidates"], [{"name": "close", "text": "The nurse gave the patient a repeat injection today."}, {"name": "jumbled", "text": "Second dose, the patient: today a nurse gave the."}, {"name": "swapped", "text": "The patient gave the nurse a second dose today."}]]], "key": null},
  {"name": "six summaries", "base": "build", "changes": [[["candidates"], [{"name": "close", "text": "The build broke because the cache kept an outdated library."}, {"name": "jumbled", "text": "Cache library: the build because an old held, failed the."}, {"name": "short", "text": "The build failed."}, {"name": "swapped", "text": "The cache failed because the library held an old build."}, {"name": "reversed", "text": "Library old an held cache the because failed build the."}, {"name": "brief", "text": "Old library."}]]], "key": null},
  {"name": "seven summaries", "base": "build", "changes": [[["candidates"], [{"name": "close", "text": "The build broke because the cache kept an outdated library."}, {"name": "jumbled", "text": "Cache library: the build because an old held, failed the."}, {"name": "short", "text": "The build failed."}, {"name": "swapped", "text": "The cache failed because the library held an old build."}, {"name": "reversed", "text": "Library old an held cache the because failed build the."}, {"name": "brief", "text": "Old library."}, {"name": "terse", "text": "Cache failed."}]]], "key": "candidates"},
  {"name": "summaries written as a text", "base": "ward", "changes": [[["candidates"], "close"]], "key": "candidates"},
  {"name": "summaries that are null", "base": "ward", "changes": [[["candidates"], null]], "key": "candidates"},
  {"name": "no summaries", "base": "ward", "changes": [[["candidates"], []]], "key": "candidates"},
  {"name": "a summary without a text", "base": "ward", "changes": [[["candidates", 2, "text"], "@gone@"]], "key": "candidate"},
  {"name": "a summary with a score besides", "base": "ward", "changes": [[["candidates", 2, "score"], 0.33]], "key": "candidate"},
  {"name": "a summary with a score in place of its text", "base": "ward", "changes": [[["candidates", 2, "text"], "@gone@"], [["candidates", 2, "score"], 0.33]], "key": "candidate"},
  {"name": "a summary written as a list", "base": "ward", "changes": [[["candidates", 2], ["short", "Second dose given."]]], "key": "candidate"},
  {"name": "a summary that is null", "base": "ward", "changes": [[["candidates", 2], null]], "key": "candidate"},
  {"name": "a summary named with 9 letters", "base": "build", "changes": [[["candidates", 4, "name"], "backwards"]], "key": null},
  {"name": "a summary named with 10 letters", "base": "build", "changes": [[["candidates", 4, "name"], "backwardly"]], "key": "name"},
  {"name": "a summary named with one letter", "base": "ward", "changes": [[["candidates", 2, "name"], "s"]], "key": null},
  {"name": "a summary with an empty name", "base": "ward", "changes": [[["candidates", 2, "name"], ""]], "key": "name"},
  {"name": "a summary named with a capital", "base": "ward", "changes": [[["candidates", 2, "name"], "Short"]], "key": "name"},
  {"name": "a summary named with a hyphen", "base": "ward", "changes": [[["candidates", 2, "name"], "too-short"]], "key": "name"},
  {"name": "a summary named with a digit", "base": "ward", "changes": [[["candidates", 2, "name"], "short2"]], "key": "name"},
  {"name": "a summary named with a space", "base": "ward", "changes": [[["candidates", 2, "name"], "too short"]], "key": "name"},
  {"name": "a summary named with a new line after it", "base": "ward", "changes": [[["candidates", 2, "name"], "short\n"]], "key": "name"},
  {"name": "a summary named with a letter outside ASCII", "base": "ward", "changes": [[["candidates", 2, "name"], "shórt"]], "key": "name"},
  {"name": "a summary named with the Kelvin sign", "base": "ward", "changes": [[["candidates", 2, "name"], "Kelvin"]], "key": "name"},
  {"name": "a summary named as a number", "base": "ward", "changes": [[["candidates", 2, "name"], 5]], "key": "name"},
  {"name": "a summary named true", "base": "ward", "changes": [[["candidates", 2, "name"], true]], "key": "name"},
  {"name": "two summaries named short", "base": "build", "changes": [[["candidates", 4, "name"], "short"]], "key": "names"},
  {"name": "no summary named close", "base": "ward", "changes": [[["candidates", 0, "name"], "near"]], "key": "close"},
  {"name": "no summary named swapped", "base": "ward", "changes": [[["candidates", 3, "name"], "switched"]], "key": "swapped"},
  {"name": "the summaries in another order", "base": "ward", "changes": [[["candidates"], [{"name": "swapped", "text": "The patient gave the nurse a second dose today."}, {"name": "short", "text": "Second dose given."}, {"name": "jumbled", "text": "Second dose, the patient: today a nurse gave the."}, {"name": "close", "text": "The nurse gave the patient a repeat injection today."}]]], "key": null},
  {"name": "the summary in the table named with 9 letters", "base": "ward", "changes": [[["candidates", 1, "name"], "scrambled"], [["focus"], "scrambled"]], "key": null},
  {"name": "a summary in the table that is not one of them", "base": "ward", "changes": [[["focus"], "mixed"]], "key": "focus"},
  {"name": "a summary in the table written as a list", "base": "ward", "changes": [[["focus"], ["jumbled"]]], "key": "focus"},
  {"name": "a summary in the table that is null", "base": "ward", "changes": [[["focus"], null]], "key": "focus"},
  {"name": "a summary in the table named with a capital", "base": "ward", "changes": [[["focus"], "Jumbled"]], "key": "focus"},
  {"name": "the swapped summary in the table", "base": "ward", "changes": [[["focus"], "swapped"]], "key": null},
  {"name": "the close summary in the table", "base": "ward", "changes": [[["focus"], "close"]], "key": "focus order"},
  {"name": "the short summary in the table", "base": "ward", "changes": [[["focus"], "short"]], "key": "focus order"},
  {"name": "a text that is a number", "base": "ward", "changes": [[["candidates", 2, "text"], 3]], "key": "text"},
  {"name": "a text of true", "base": "ward", "changes": [[["candidates", 2, "text"], true]], "key": "text"},
  {"name": "a text that is null", "base": "ward", "changes": [[["candidates", 2, "text"], null]], "key": "text"},
  {"name": "a text written as a list", "base": "ward", "changes": [[["candidates", 2, "text"], ["Second", "dose", "given."]]], "key": "text"},
  {"name": "a text with a new line after it", "base": "ward", "changes": [[["candidates", 2, "text"], "Second dose given.\n"]], "key": "text"},
  {"name": "a text with a tab between its words", "base": "ward", "changes": [[["candidates", 2, "text"], "Second\tdose given."]], "key": "text"},
  {"name": "a text with a letter outside ASCII", "base": "ward", "changes": [[["candidates", 2, "text"], "Second dose givén."]], "key": "text"},
  {"name": "a text with a character JavaScript does not split at", "base": "ward", "changes": [[["candidates", 2, "text"], "Second\u001fdose given."]], "key": "text"},
  {"name": "a reference of no words", "base": "ward", "changes": [[["reference"], " ... "]], "key": "reference words"},
  {"name": "a reference of 2 words", "base": "ward", "changes": [[["reference"], "Dose given."]], "key": "reference words"},
  {"name": "a reference of 3 words", "base": null, "input": {"reference": "Refund the charge.", "candidates": [{"name": "close", "text": "Refund that charge."}, {"name": "jumbled", "text": "Charge the refund."}, {"name": "short", "text": "Refund."}, {"name": "swapped", "text": "The refund charge."}], "focus": "jumbled"}, "key": null},
  {"name": "a reference of 11 words", "base": "build", "changes": [[["reference"], "The build failed because the cache held an old library today."]], "key": "reference words"},
  {"name": "a reference of 10 words in capitals and punctuation", "base": "build", "changes": [[["reference"], "THE BUILD FAILED, because: the cache held an old library!"]], "key": null},
  {"name": "a word of 12 characters in the reference", "base": null, "input": {"reference": "The nurse gave a prescription a second time.", "candidates": [{"name": "close", "text": "The nurse gave a prescription a different week."}, {"name": "jumbled", "text": "Second time: prescription a, a gave nurse the."}, {"name": "short", "text": "A second prescription."}, {"name": "swapped", "text": "A nurse gave the prescription a second time."}], "focus": "jumbled"}, "key": null},
  {"name": "a word of 13 characters in the reference", "base": null, "input": {"reference": "The nurse gave a prescriptions a second time.", "candidates": [{"name": "close", "text": "The nurse gave a prescription a different week."}, {"name": "jumbled", "text": "Second time: prescription a, a gave nurse the."}, {"name": "short", "text": "A second prescription."}, {"name": "swapped", "text": "A nurse gave the prescription a second time."}], "focus": "jumbled"}, "key": "word"},
  {"name": "two words of 14 characters together in the reference", "base": "build", "changes": [[["reference"], "The build stopped because the cache held an old library."]], "key": "pair"},
  {"name": "two words of 13 characters together at the end of the reference", "base": "build", "changes": [[["reference"], "The build failed because the cache held an ageing library."], [["candidates", 1, "text"], "Cache library: the build because an ageing held, failed the."], [["candidates", 3, "text"], "The cache failed because the library held an ageing build."], [["candidates", 4, "text"], "Library ageing an held cache the because failed build the."]], "key": null},
  {"name": "two words of 14 characters together at the end of the reference", "base": "build", "changes": [[["reference"], "The build failed because the cache held an ancient library."]], "key": "pair"},
  {"name": "a summary of no words", "base": "ward", "changes": [[["candidates", 2, "text"], "..."]], "key": "summary words"},
  {"name": "a summary of one word", "base": "ward", "changes": [[["candidates", 2, "text"], "Dose."]], "key": null},
  {"name": "a summary with a word more often than the reference has it", "base": "ward", "changes": [[["candidates", 2, "text"], "Second dose, second dose."]], "key": null},
  {"name": "a summary of 40 words", "base": "ward", "changes": [[["candidates", 2, "text"], "Second dose given, noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted."]], "key": null},
  {"name": "a summary of 41 words", "base": "ward", "changes": [[["candidates", 2, "text"], "Second dose given, noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted."]], "key": "summary words"},
  {"name": "a summary in the table in the reference's own order", "base": "ward", "changes": [[["candidates", 1, "text"], "The nurse gave the patient a second dose today."]], "key": "focus order"},
  {"name": "a summary in the table that is the reference in capitals and other punctuation", "base": "ward", "changes": [[["candidates", 1, "text"], "THE NURSE gave the patient, a second dose today!"]], "key": "focus order"},
  {"name": "a summary in the table with a word missing", "base": "ward", "changes": [[["candidates", 1, "text"], "Second dose, the patient: today a nurse gave."]], "key": "focus order"},
  {"name": "a summary in the table with a word twice", "base": "ward", "changes": [[["candidates", 1, "text"], "Second dose, the patient: today a nurse gave the the."]], "key": "focus order"},
  {"name": "a summary in the table with a word changed", "base": "ward", "changes": [[["candidates", 1, "text"], "Second dose, the patient: today a doctor gave the."]], "key": "focus order"},
  {"name": "a swapped summary in the reference's own order", "base": "ward", "changes": [[["candidates", 3, "text"], "The nurse gave the patient a second dose today."]], "key": "swapped order"},
  {"name": "a swapped summary with a word changed", "base": "ward", "changes": [[["candidates", 3, "text"], "The patient gave the doctor a second dose today."]], "key": "swapped order"},
  {"name": "a ROUGE-L halfway at four decimals", "base": "ward", "changes": [[["candidates", 2, "text"], "Dose second, then rest and check back."]], "key": "rounding"},
  {"name": "a word overlap halfway at four decimals", "base": "ward", "changes": [[["candidates", 2, "text"], "Today the dose given again by staff."]], "key": "rounding"},
  {"name": "a close summary with every word of the reference", "base": "ward", "changes": [[["candidates", 0, "text"], "The nurse gave the patient a second today dose."]], "key": "close overlap"},
  {"name": "two summaries with the lowest ROUGE-L", "base": "ward", "changes": [[["candidates"], [{"name": "close", "text": "The nurse gave the patient a repeat injection today."}, {"name": "jumbled", "text": "Second dose, the patient: today a nurse gave the."}, {"name": "short", "text": "Second dose given."}, {"name": "swapped", "text": "The patient gave the nurse a second dose today."}, {"name": "brief", "text": "Second dose given."}]]], "key": "lowest"},
  {"name": "two summaries with the lowest ROUGE-L at two decimals only", "base": "ward", "changes": [[["candidates"], [{"name": "close", "text": "The nurse gave the patient a repeat injection today."}, {"name": "jumbled", "text": "Second dose, the patient: today a nurse gave the."}, {"name": "short", "text": "Second dose given."}, {"name": "swapped", "text": "The patient gave the nurse a second dose today."}, {"name": "brief", "text": "The nurse gave the patient a second noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted."}]]], "key": "lowest"},
  {"name": "a swapped summary that scores apart from the close one", "base": "ward", "changes": [[["candidates", 3, "text"], "The patient gave the nurse a dose second today."]], "key": "limit"},
  {"name": "a close summary that scores like the swapped one only at two decimals", "base": "ward", "changes": [[["candidates", 0, "text"], "The nurse gave the patient a second dose today, as the ward chart says."]], "key": null},
  {"name": "a close summary that scores like the swapped one at four decimals too", "base": "lesson", "changes": [], "key": null},
];
const BASES = { lesson: data, ward: ALTERNATES[0], build: ALTERNATES[1] };
const inputOf = ({ base, changes, input }) => {
  if (base === null) return structuredClone(input);
  const built = structuredClone(BASES[base]);
  for (const [path, value] of changes) {
    let holder = built;
    for (const part of path.slice(0, -1)) holder = holder[part];
    if (value === GONE) delete holder[path.at(-1)]; else holder[path.at(-1)] = structuredClone(value);
  }
  return built;
};
const REFUSALS = {
  "an input without a focus": "the input holds exactly reference, candidates and focus",
  "an input with a note besides": "the input holds exactly reference, candidates and focus",
  "an input with a note in place of its focus": "the input holds exactly reference, candidates and focus",
  "an input that is a list": "the input holds exactly reference, candidates and focus",
  "an input that is a text": "the input holds exactly reference, candidates and focus",
  "an input that is a number": "the input holds exactly reference, candidates and focus",
  "a reference that is a number": "the reference is 12: one line of printable ASCII characters, which words splits and lowers as solution.py does",
  "a reference of true": "the reference is true: one line of printable ASCII characters, which words splits and lowers as solution.py does",
  "a reference that is null": "the reference is null: one line of printable ASCII characters, which words splits and lowers as solution.py does",
  "a reference written as a list of words": "the reference is [\"the\",\"nurse\",\"gave\"]: one line of printable ASCII characters, which words splits and lowers as solution.py does",
  "a reference with a new line after it": "the reference is \"The nurse gave the patient a second dose today.\\n\": one line of printable ASCII characters, which words splits and lowers as solution.py does",
  "a reference with a tab between its words": "the reference is \"The\\tnurse gave the patient a second dose today.\": one line of printable ASCII characters, which words splits and lowers as solution.py does",
  "a reference with a no-break space": "the reference is \"The nurse gave the patient a second dose today.\": one line of printable ASCII characters, which words splits and lowers as solution.py does",
  "a reference with a letter outside ASCII": "the reference is \"The nurse gave the patient a second dose todáy.\": one line of printable ASCII characters, which words splits and lowers as solution.py does",
  "a reference with a byte order mark": "the reference is \"The﻿nurse gave the patient a second dose today.\": one line of printable ASCII characters, which words splits and lowers as solution.py does",
  "a reference with a letter JavaScript lowers into two": "the reference is \"İhe nurse gave the patient a second dose today.\": one line of printable ASCII characters, which words splits and lowers as solution.py does",
  "two summaries": "the summaries are 2: a list of 3 to 6, as the captions name the close one and the swapped one beside the one in the table, and a seventh row of the list would rise through the line of the rule",
  "seven summaries": "the summaries are 7: a list of 3 to 6, as the captions name the close one and the swapped one beside the one in the table, and a seventh row of the list would rise through the line of the rule",
  "summaries written as a text": "the summaries are \"close\": a list of 3 to 6, as the captions name the close one and the swapped one beside the one in the table, and a seventh row of the list would rise through the line of the rule",
  "summaries that are null": "the summaries are null: a list of 3 to 6, as the captions name the close one and the swapped one beside the one in the table, and a seventh row of the list would rise through the line of the rule",
  "no summaries": "the summaries are 0: a list of 3 to 6, as the captions name the close one and the swapped one beside the one in the table, and a seventh row of the list would rise through the line of the rule",
  "a summary without a text": "a summary is {\"name\":\"short\"}: each holds exactly name and text",
  "a summary with a score besides": "a summary is {\"name\":\"short\",\"text\":\"Second dose given.\",\"score\":0.33}: each holds exactly name and text",
  "a summary with a score in place of its text": "a summary is {\"name\":\"short\",\"score\":0.33}: each holds exactly name and text",
  "a summary written as a list": "a summary is [\"short\",\"Second dose given.\"]: each holds exactly name and text",
  "a summary that is null": "a summary is null: each holds exactly name and text",
  "a summary named with 10 letters": "a summary has the name \"backwardly\": letters a to z, at most 9, as a name of 9 ends 9.3 px before the overlaps in the list",
  "a summary with an empty name": "a summary has the name \"\": letters a to z, at most 9, as a name of 9 ends 9.3 px before the overlaps in the list",
  "a summary named with a capital": "a summary has the name \"Short\": letters a to z, at most 9, as a name of 9 ends 9.3 px before the overlaps in the list",
  "a summary named with a hyphen": "a summary has the name \"too-short\": letters a to z, at most 9, as a name of 9 ends 9.3 px before the overlaps in the list",
  "a summary named with a digit": "a summary has the name \"short2\": letters a to z, at most 9, as a name of 9 ends 9.3 px before the overlaps in the list",
  "a summary named with a space": "a summary has the name \"too short\": letters a to z, at most 9, as a name of 9 ends 9.3 px before the overlaps in the list",
  "a summary named with a new line after it": "a summary has the name \"short\\n\": letters a to z, at most 9, as a name of 9 ends 9.3 px before the overlaps in the list",
  "a summary named with a letter outside ASCII": "a summary has the name \"shórt\": letters a to z, at most 9, as a name of 9 ends 9.3 px before the overlaps in the list",
  "a summary named with the Kelvin sign": "a summary has the name \"Kelvin\": letters a to z, at most 9, as a name of 9 ends 9.3 px before the overlaps in the list",
  "a summary named as a number": "a summary has the name 5: letters a to z, at most 9, as a name of 9 ends 9.3 px before the overlaps in the list",
  "a summary named true": "a summary has the name true: letters a to z, at most 9, as a name of 9 ends 9.3 px before the overlaps in the list",
  "two summaries named short": "two summaries are named short: one, as the captions find each by its name",
  "no summary named close": "no summary is named close: the captions compare the others with the close one",
  "no summary named swapped": "no summary is named swapped: the limit the captions state is the swapped one",
  "a summary in the table that is not one of them": "the summary in the table is \"mixed\": one of the names, close, jumbled, short, swapped",
  "a summary in the table written as a list": "the summary in the table is [\"jumbled\"]: one of the names, close, jumbled, short, swapped",
  "a summary in the table that is null": "the summary in the table is null: one of the names, close, jumbled, short, swapped",
  "a summary in the table named with a capital": "the summary in the table is \"Jumbled\": one of the names, close, jumbled, short, swapped",
  "the close summary in the table": "the summary in the table, close, does not have the reference's words in another order: the first caption says it has",
  "the short summary in the table": "the summary in the table, short, does not have the reference's words in another order: the first caption says it has",
  "a text that is a number": "the text of short is 3: one line of printable ASCII characters, which words splits and lowers as solution.py does",
  "a text of true": "the text of short is true: one line of printable ASCII characters, which words splits and lowers as solution.py does",
  "a text that is null": "the text of short is null: one line of printable ASCII characters, which words splits and lowers as solution.py does",
  "a text written as a list": "the text of short is [\"Second\",\"dose\",\"given.\"]: one line of printable ASCII characters, which words splits and lowers as solution.py does",
  "a text with a new line after it": "the text of short is \"Second dose given.\\n\": one line of printable ASCII characters, which words splits and lowers as solution.py does",
  "a text with a tab between its words": "the text of short is \"Second\\tdose given.\": one line of printable ASCII characters, which words splits and lowers as solution.py does",
  "a text with a letter outside ASCII": "the text of short is \"Second dose givén.\": one line of printable ASCII characters, which words splits and lowers as solution.py does",
  "a text with a character JavaScript does not split at": "the text of short is \"Second\\u001fdose given.\": one line of printable ASCII characters, which words splits and lowers as solution.py does",
  "a reference of no words": "the reference has 0 words: 3 to 10, as the step after the rule fills the rows after the first two, and an eleventh column would end at 710 px, past the panel at 690",
  "a reference of 2 words": "the reference has 2 words: 3 to 10, as the step after the rule fills the rows after the first two, and an eleventh column would end at 710 px, past the panel at 690",
  "a reference of 11 words": "the reference has 11 words: 3 to 10, as the step after the rule fills the rows after the first two, and an eleventh column would end at 710 px, past the panel at 690",
  "a word of 13 characters in the reference": "the reference has the word prescriptions, 13 characters: at most 12, as a word of 12 down the side starts at 12.4 px while it slides in",
  "two words of 14 characters together in the reference": "the reference has stopped and because side by side, 14 characters: at most 13 together, as across the top two words of 13 keep 9.05 px apart, and of 14 only 5.9",
  "two words of 14 characters together at the end of the reference": "the reference has ancient and library side by side, 14 characters: at most 13 together, as across the top two words of 13 keep 9.05 px apart, and of 14 only 5.9",
  "a summary of no words": "the summary short has 0 words: 1 to 40, so that with the reference it has fewer than 64 and no score lands halfway between two values of four decimals, where JavaScript and Python round apart",
  "a summary of 41 words": "the summary short has 41 words: 1 to 40, so that with the reference it has fewer than 64 and no score lands halfway between two values of four decimals, where JavaScript and Python round apart",
  "a summary in the table in the reference's own order": "the summary in the table, jumbled, does not have the reference's words in another order: the first caption says it has",
  "a summary in the table that is the reference in capitals and other punctuation": "the summary in the table, jumbled, does not have the reference's words in another order: the first caption says it has",
  "a summary in the table with a word missing": "the summary in the table, jumbled, does not have the reference's words in another order: the first caption says it has",
  "a summary in the table with a word twice": "the summary in the table, jumbled, does not have the reference's words in another order: the first caption says it has",
  "a summary in the table with a word changed": "the summary in the table, jumbled, does not have the reference's words in another order: the first caption says it has",
  "a swapped summary in the reference's own order": "the swapped summary does not have the reference's words in another order: the captions say its order changes the meaning",
  "a swapped summary with a word changed": "the swapped summary does not have the reference's words in another order: the captions say its order changes the meaning",
  "a ROUGE-L halfway at four decimals": "a score of short is 0.1250 at four decimals: rounded again to two it could differ from what solution.py prints",
  "a word overlap halfway at four decimals": "a score of short is 0.3750 at four decimals: rounded again to two it could differ from what solution.py prints",
  "a close summary with every word of the reference": "the close summary has a word overlap of 1.00: below it, as the captions put the full ones above the close one",
  "two summaries with the lowest ROUGE-L": "2 summaries have the lowest ROUGE-L, 0.33: one, as the captions name the one put last",
  "two summaries with the lowest ROUGE-L at two decimals only": "2 summaries have the lowest ROUGE-L, 0.33: one, as the captions name the one put last",
  "a swapped summary that scores apart from the close one": "the swapped summary has a ROUGE-L of 0.67 and the close one 0.78: the same, as the captions say it scores like the close one",
};
// The limit each refusal names, read from its words, in the model's order.
const KEYS = [
  ['fields', /^the input holds exactly /],
  ['reference', /^the reference is /],
  ['candidates', /^the summaries are /],
  ['candidate', /^a summary is /],
  ['name', /^a summary has the name /],
  ['names', /^two summaries are named /],
  ['close', /^no summary is named close/],
  ['swapped', /^no summary is named swapped/],
  ['focus', /^the summary in the table is /],
  ['text', /^the text of /],
  ['reference words', /^the reference has \d+ words/],
  ['word', /^the reference has the word /],
  ['pair', /^the reference has \S+ and \S+ side by side/],
  ['summary words', /^the summary \S+ has \d+ words/],
  ['focus order', /^the summary in the table, /],
  ['swapped order', /^the swapped summary does not have /],
  ['rounding', /^a score of \S+ is /],
  ['close overlap', /^the close summary has a word overlap /],
  ['lowest', /^\d+ summaries have the lowest ROUGE-L/],
  ['limit', /^the swapped summary has a ROUGE-L of /],
  ['captions pace', /^the caption of the step /],
];
const keyOf = (message) => {
  const found = KEYS.filter(([, pattern]) => pattern.test(message));
  assert.equal(found.length, 1, `one limit names: ${message}`);
  return found[0][0];
};

test('the further inputs are drawn only within the limits: each input at an edge is drawn, or refused with its reason', () => {
  assert.equal(PREFIX, 'these summaries cannot be drawn truthfully: ');
  assert.deepEqual([LIMIT_CASES.length, new Set(LIMIT_CASES.map(({ name }) => name)).size], [94, 94]);
  const refused = {};
  const drawn = [];
  for (const entry of LIMIT_CASES) {
    const { name } = entry;
    const input = inputOf(entry);
    let built;
    try { built = buildTrace(input); } catch (error) {
      assert.ok(error instanceof RangeError && error.message.startsWith(PREFIX), `${name}: ${error.message}`);
      refused[name] = error.message.slice(PREFIX.length);
      assert.equal(keyOf(refused[name]), entry.key, `${name}: refused at ${entry.key}`);
      continue;
    }
    assert.equal(entry.key, null, `${name} is drawn`);
    drawn.push(name);
    // Texts drawn at an edge are traced as they are found here, their captions say what they come to, they finish on the
    // texts and boxes that gives, and they keep every text on the canvas and apart at the end of each step.
    assert.deepEqual(built, expectedOf(input), name);
    claimsHold(input, name);
    const replay = replayOf(input, null, name);
    assert.deepEqual(replay.timeline.beats.map((beat) => beat.caption), captionsFor(input), `${name}: the captions say what the texts come to`);
    const end = drawnFor(replay, replay.timeline.duration);
    sameTexts(end.texts, finishedTextsFor(input), name);
    sameShapes(end, input, name);
    keepsApart(replay, name);
  }
  assert.deepEqual(refused, REFUSALS);
  assert.equal(drawn.length, 19, 'Nineteen inputs at an edge are drawn');
  assert.deepEqual(new Set(Object.values(refused).map(keyOf)), new Set(KEYS.map(([key]) => key).filter((key) => key !== 'captions pace')),
    'every limit but one refuses an input first: the one that stands behind the others');
  // A name of 9 letters ends at 746.7 px, 9.3 px before the overlaps at 756, and one of 10 would end 3 px before them.
  // Ten columns end at 660 px, 30 px before the panel at 690, and an eleventh would end at 710; ten rows end at 318 px,
  // 23.81 px above the top of the line of the rule. The sixth row of the list rises from 328 px, its foot 11.5 px above
  // that line, and a seventh, rising from 346, would cross it. A word of 12 characters down the side starts at 12.4 px
  // as it slides in. Two words of 13 characters side by side keep 9.05 px apart across the top, and of 14 only 5.9. A
  // summary of 40 words and a reference of 10 make 50, under 64.
  const [rest, foot, top] = [350 - 0.78 * 10.5, 0.22 * 10.5, 0.78 * 10.5];
  assert.ok(within(PANEL_X + 9 * 6.3, 746.7, 1e-9) && PANEL_X + 9 * 6.3 <= PANEL_X + 66 - 9 && PANEL_X + 10 * 6.3 > PANEL_X + 66 - 9);
  assert.ok(TABLE_X + 10 * CELL_W + CELL_W - 2 === 660 && 660 <= PANEL_X - 30 && TABLE_X + 11 * CELL_W + CELL_W - 2 === 710 && 710 > PANEL_X);
  assert.ok(TABLE_Y + 10 * CELL_H + CELL_H - 2 === 318 && within(rest - 318, 23.81, 1e-9));
  assert.ok(within(rest - (228 + 5 * 18 + RISE + foot), 11.5, 1e-9) && 228 + 6 * 18 + RISE - top < 350 + foot && 228 + 6 * 18 + RISE + foot > rest);
  assert.ok(within(TABLE_X - 8 - SLIDE - 12 * 6.3, 12.4, 1e-9));
  assert.ok(within(CELL_W - 13 * 6.3 / 2, 9.05, 1e-9) && within(CELL_W - 14 * 6.3 / 2, 5.9, 1e-9));
  for (const name of ["the lesson's texts", "the ward's texts", "the build's texts", 'three summaries', 'six summaries', 'a summary named with 9 letters',
    'a summary named with one letter', 'the summaries in another order', 'the summary in the table named with 9 letters', 'the swapped summary in the table',
    'a reference of 3 words', 'a reference of 10 words in capitals and punctuation', 'a word of 12 characters in the reference',
    'two words of 13 characters together at the end of the reference', 'a summary of one word', 'a summary with a word more often than the reference has it',
    'a summary of 40 words',
    'a close summary that scores like the swapped one only at two decimals', 'a close summary that scores like the swapped one at four decimals too']) {
    assert.ok(drawn.includes(name), name);
  }
  // Where the swapped summary is the one in the table, its table and its walk are drawn, and the words it names.
  const swappedIn = replayOf(inputOf(LIMIT_CASES.find((entry) => entry.name === 'the swapped summary in the table')), null, 'swapped in the table');
  assert.deepEqual([swappedIn.trace.table.at(-1).at(-1), swappedIn.at(swappedIn.timeline.duration).focus.named], [7, ['the', 'gave', 'the', 'a', 'second', 'dose', 'today']]);
});

test('the further inputs: the limit that stands behind the others refuses nothing that they let through', () => {
  // The other limits leave a reference of at most 10 words, and the summary in the table another order of them, so that
  // at most 9 are in the same order; at most 6 summaries, named close, swapped and at most 4 names of 9 letters; and
  // words of at most 12 characters, two side by side at most 13, so that 9 of them come to at most 64. With each at its
  // widest, the captions would be read at no more than 48.57 characters a second, the caption of all the summaries the
  // fastest, then the practice's at 40.68: the pace refuses nothing the other limits let through.
  const names = ['aaaaaaaaa', 'bbbbbbbbb', 'ccccccccc', 'ddddddddd'];
  const named = ['l'.repeat(12), 'a', 'l'.repeat(12), 'a', 'l'.repeat(12), 'a', 'l'.repeat(12), 'a', 'l'.repeat(12)];
  const widest = { referenceWords: Array(10).fill('w'), focus: names[0], candidates: [{ name: 'close', overlap: '0.9000', rougeL: '0.9000' },
    { name: 'swapped', overlap: '1.0000', rougeL: '0.9000' }, ...names.map((name, index) => ({ name, shared: 10, words: Array(10).fill('w'), overlap: '1.0000', inOrder: 9,
      rougeL: index === 0 ? '0.1000' : '0.9000', named }))] };
  const paces = Object.fromEntries(buildTimeline(widest).beats.map((beat) => [beat.kind, beat.caption.length / beat.duration]));
  const order = Object.keys(paces).sort((a, b) => paces[a] - paces[b]);
  assert.deepEqual(order.slice(-2), ['practice', 'all']);
  assert.ok(within(paces.all, 48.57, 0.005) && within(paces.practice, 40.68, 0.005), `${paces.all.toFixed(2)} and ${paces.practice.toFixed(2)} characters a second`);
  assert.ok(paces.all < 60);
  const replays = [...further(), ...LIMIT_CASES.filter((entry) => entry.key === null).map((entry) => replayOf(inputOf(entry), null, entry.name))];
  for (const replay of replays) {
    const { trace: built } = replay;
    const focus = built.candidates.find((entry) => entry.name === built.focus);
    assert.ok(built.referenceWords.length <= 10 && focus.inOrder <= 9 && built.candidates.length <= 6, replay.label);
    assert.ok(built.candidates.every((entry) => entry.name.length <= 9) && focus.named.join('').length <= 64, replay.label);
    for (const beat of replay.timeline.beats) assert.ok(beat.caption.length / beat.duration <= paces[beat.kind] + 1e-9, `${replay.label}, ${beat.kind}`);
  }
});
