// The lesson animation must replay the real merge: its trace is compared with
// the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, merge, mergeByMax, top, softmax, addUp, mergeLogits, W, H } from '../scenarios/merge-teacher-probabilities-into-student-classes/visuals/labelMergeModel.js';

const read = (relative) => JSON.parse(fs.readFileSync(new URL(relative, import.meta.url), 'utf8'));
const data = read('../scenarios/merge-teacher-probabilities-into-student-classes/python/fixtures/tickets.json');
const expected = read('../scenarios/merge-teacher-probabilities-into-student-classes/python/fixtures/expected-trace.json');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const labels = Object.keys(data.classOf);
const fineOf = (values) => Object.fromEntries(labels.map((label, index) => [label, values[index]]));
const four = (shares) => Object.values(shares).map((share) => share.toFixed(4));
const close = (a, b) => Math.abs(a - b) < 1e-9;

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  const first = fineOf(data.tickets[0].probabilities);
  assert.deepEqual([four(merge(first, data.classOf)), four(mergeByMax(first, data.classOf))], [['0.6000', '0.3300', '0.0700'], ['0.3929', '0.5357', '0.0714']]);
  assert.deepEqual(Object.keys(merge(first, data.classOf)), ['billing', 'access', 'bug'], 'the classes come in the order their first intent appears');
  // Each merged probability is the sum over the intents of its class, taken class by class.
  for (const { probabilities } of data.tickets) {
    const fine = fineOf(probabilities);
    const merged = merge(fine, data.classOf);
    for (const [name, share] of Object.entries(merged)) {
      const wanted = labels.filter((label) => data.classOf[label] === name).reduce((sum, label) => sum + fine[label], 0);
      assert.ok(close(share, wanted), name);
    }
    assert.ok(close(Object.values(merged).reduce((sum, share) => sum + share, 0), 1));
  }
  assert.throws(() => merge({ ...first, other: 0 }, data.classOf), /the teacher label other has no student class/);
  assert.throws(() => merge({ refund: 0.22, invoice: 0.2, password: 0.3 }, data.classOf), /the teacher's probabilities add up to 0.720, not to 1/);
  assert.throws(() => merge({}, data.classOf), /add up to 0.000, not to 1/);
  assert.deepEqual([top({ billing: 0.2, access: 0.5, bug: 0.3 }), top({ billing: 0.4, access: 0.4, bug: 0.2 })], ['access', 'billing']);
  // The practice answer: the softmax of the merged logits is the merge of the softmax.
  const logits = fineOf(data.logits);
  const viaLogits = softmax(mergeLogits(logits, data.classOf));
  const viaShares = merge(softmax(logits), data.classOf);
  for (const name of Object.keys(viaShares)) assert.ok(close(viaLogits[name], viaShares[name]), name);
  assert.deepEqual(four(softmax(addUp(logits, data.classOf))), ['0.9916', '0.0074', '0.0010']);
  assert.throws(() => mergeLogits({ other: 1 }, data.classOf), /the teacher label other has no student class/);
  assert.equal(data.tickets.length, 4, 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty-five seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['intro', 'shipped', 'first', 'rest', 'compare', 'tickets', 'random', 'practice']);
});

test('captions state the measured results', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ["The teacher's 9 probabilities for one ticket. Three intents belong to each of the student's classes: billing, access, and bug",
    'What shipped took the largest intent of each class, 0.22, 0.30, and 0.04, and scaled them to add up to one. That makes access the top class, with 0.54',
    'Billing has three intents that each got about a fifth: 0.22 plus 0.20 plus 0.18 is 0.60',
    'Access adds up to 0.33, and bug to 0.07. The teacher puts most of its weight on billing',
    'So the student is taught billing 0.60, where what shipped taught access 0.54',
    'On the 4 tickets, what shipped teaches the wrong class for 2, and is off by up to 20.7 points. Where the class is right, the probability can still be wrong: 0.69 for 0.55',
    'On 2,000 random teacher outputs, what shipped changes the top class for 360 of them: 18.0%',
    'so add up their exponentials, and take the logarithm of each sum']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  const output = fs.readFileSync(new URL('../scenarios/merge-teacher-probabilities-into-student-classes/python/fixtures/expected-output.txt', import.meta.url), 'utf8');
  for (const printed of ['added up:   billing 0.60, access 0.33, bug 0.07   -> billing', 'as shipped: billing 0.39, access 0.54, bug 0.07   -> access   the wrong class', 'the wrong class for 2 of 4 tickets', 'off by up to 20.7 points']) assert.ok(output.includes(printed), printed);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('what shipped marks the largest bar of each class, and the sums come class by class after it', () => {
  const shipped = beatOf('shipped');
  const marked = scene(shipped.start + shipped.duration - 0.01);
  assert.deepEqual(marked.fine.filter((bar) => bar.picked === 1).map((bar) => [bar.name, bar.share]), [['refund', '0.22'], ['password', '0.30'], ['crash', '0.04']]);
  assert.ok(marked.student.every((entry) => entry.shippedGrown === 1 && entry.addedGrown === 0), 'the amber bars stand alone first');
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const at = scene(t);
    const added = at.student.map((entry) => entry.addedGrown);
    for (let index = 1; index < added.length; index += 1) assert.ok(added[index - 1] >= added[index], `the classes are added up in order at ${t}`);
    at.sums.forEach((entry, index) => assert.equal(entry.alpha, at.student[index].addedGrown, 'a sum is written while its bar grows'));
    if (added[0] > 0) assert.ok(at.student.every((entry) => entry.shippedGrown === 1), `what shipped is complete before the first sum at ${t}`);
    if (at.fine.some((bar) => bar.picked > 0)) assert.ok(at.fine.every((bar) => bar.shown === 1), `the nine bars are on show before any is marked at ${t}`);
    if (at.compare.alpha > 0) assert.ok(added.every((value) => value === 1), `the comparison waits for the three sums at ${t}`);
    if (at.tickets.some((entry) => entry.alpha > 0)) assert.equal(at.compare.alpha, 1);
    if (at.random.alpha > 0) assert.ok(at.tickets.every((entry) => entry.alpha === 1));
  }
  const first = beatOf('first');
  const during = scene(first.start + first.duration - 0.01);
  assert.deepEqual(during.student.map((entry) => entry.addedGrown), [1, 0, 0], 'billing is added up by itself');
  assert.deepEqual(during.sums[0], { name: 'billing', parts: ['0.22', '0.20', '0.18'], total: '0.6000', alpha: 1 });
});

test('the final scene holds the nine bars, the six bars of the student, the four tickets, and the counts', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual(end.fine.map((bar) => [bar.name, bar.class, bar.share, bar.group, bar.shown]), trace.intents.map((intent, index) => [intent.name, intent.class, trace.tickets[0].fine[index], Math.floor(index / 3), 1]));
  assert.deepEqual(end.student.map((entry) => [entry.name, entry.added, entry.shipped, entry.addedGrown, entry.shippedGrown]),
    [['billing', '0.6000', '0.3929', 1, 1], ['access', '0.3300', '0.5357', 1, 1], ['bug', '0.0700', '0.0714', 1, 1]]);
  assert.deepEqual(end.compare, { alpha: 1, topAdded: 'billing', topShipped: 'access' });
  assert.deepEqual(end.tickets.map((entry) => [entry.topAdded, entry.topShipped, entry.alpha]), [['billing', 'access', 1], ['access', 'access', 1], ['bug', 'access', 1], ['billing', 'billing', 1]]);
  assert.deepEqual(end.random, { alpha: 1, runs: 2000, flips: 360, percent: '18.0' });
  assert.equal(end.practice, 1);
});

test('the bars of the figure are the numbers of the first ticket', () => {
  const end = scene(timeline.duration);
  const sums = end.sums.map((entry) => entry.parts.reduce((total, part) => total + Number(part), 0));
  end.sums.forEach((entry, index) => assert.ok(close(sums[index], Number(entry.total)), `${entry.parts.join(' + ')} is ${entry.total}`));
  const largest = end.fine.filter((bar) => bar.picked === 1).map((bar) => Number(bar.share));
  const total = largest.reduce((sum, value) => sum + value, 0);
  end.student.forEach((entry, index) => assert.equal((largest[index] / total).toFixed(4), entry.shipped, 'an amber bar is the largest of its class, scaled'));
});

test('every sampled moment is consistent: nine bars, three classes, values in range, and steps that only add', () => {
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const at = scene(t);
    assert.ok(at.caption.length > 20, `caption at ${t}`);
    assert.deepEqual([at.fine.length, at.student.length, at.tickets.length], [9, 3, 4]);
    const values = [...at.fine.flatMap((bar) => [bar.shown, bar.picked]), ...at.student.flatMap((entry) => [entry.addedGrown, entry.shippedGrown]), at.compare.alpha,
      ...at.tickets.map((entry) => entry.alpha), at.random.alpha, at.practice];
    for (const value of values) assert.ok(value >= 0 && value <= 1);
    if (before) values.forEach((value, index) => assert.ok(value >= before[index], `nothing is taken back at ${t}`));
    before = values;
  }
});

test('drawScene runs against a bare 2D context at sampled moments', () => {
  const calls = new Set();
  const ctx = new Proxy({}, {
    get: (target, key) => (key === 'canvas' ? { width: W, height: H } : (...args) => { calls.add(String(key)); return undefined; }),
    set: () => true,
  });
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  drawScene(ctx, scene(timeline.duration));
  for (const needed of ['fillRect', 'fillText', 'strokeRect', 'stroke']) assert.ok(calls.has(needed), needed);
});
