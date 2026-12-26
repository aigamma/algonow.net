// The lesson animation must replay the real table: its trace is compared with
// the fixture the Python suite derives from solution.py and practice_answer.py,
// its timeline must be a reading pace, and its scenes must stay consistent at
// every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, words, lcsTable, longest, f1, shared, rougeL, overlap, walkBack, lcsWords, W, H } from '../scenarios/rouge-l-by-longest-common-subsequence/visuals/rougeLModel.js';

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
