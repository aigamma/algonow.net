// The lesson animation must replay the real ranking: its trace is compared
// with the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, loss, ranked, firstInFile, highestLoss, found, suggested, listOf, rowY, FLOOR,
  X_NAME, PANELS, ROW_TOP, ROW, BAR_H, X_NUM, X_LABEL, X_GIVEN, X_BAR, PX, X_MARK, MARK_X, MARK_W, W, H } from '../scenarios/review-the-highest-loss-examples-first/visuals/lossReviewModel.js';
import { DROP, ease } from '../src/viz/lessonMotion.js';

const at = (relative) => new URL(`../scenarios/review-the-highest-loss-examples-first/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(at('examples.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(at('expected-trace.json'), 'utf8'));
const output = fs.readFileSync(at('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(at('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const endOf = (kind) => beatOf(kind).start + beatOf(kind).duration - 0.01;
const EXAMPLES = data.examples;
const INK = '#e9edf6', DIM = '#9aa5bd', GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c', SLATE = '#8696b8';
const near = (one, other) => Math.abs(one - other) < 1e-6;
const LOSSES = [0.150823, 2.995732, 0.248461, 0.072571, 1.203973, 0.328504, 3.506558, 0.210721, 0.116534, 2.525729, 0.446287, 0.544727];
const ORDER = [7, 2, 10, 5, 12, 11, 6, 3, 8, 1, 9, 4];
// The loss another way: the logarithm of one over the probability, in base two, turned into the natural logarithm.
const lossAnotherWay = (label, probabilities) => Math.log2(1 / Math.max(probabilities[label], 1e-9)) * Math.LN2;
// The ranking another way: the place of an example is one more than the number of examples that go before it.
function rankedAnotherWay(examples) {
  const scores = examples.map(([label, probabilities]) => lossAnotherWay(label, probabilities));
  const order = new Array(examples.length).fill(0);
  scores.forEach((score, index) => {
    const before = scores.filter((other, otherIndex) => other > score + 1e-12 || (Math.abs(other - score) <= 1e-12 && otherIndex < index)).length;
    order[before] = index + 1;
  });
  return order;
}
// Seeded examples for the comparison: three classes, probabilities in steps of a twentieth, so that equal losses occur.
function examplesOf(seed, count) {
  let state = seed;
  const next = (below) => { state = (state * 1103515245 + 12345) % 2147483648; return Math.floor(state / 65536) % below; };
  const names = ['bug', 'billing', 'account'];
  return Array.from({ length: count }, () => {
    const first = next(18) + 1;
    const second = next(19 - first) + 1;
    return [names[next(3)], { bug: first / 20, billing: second / 20, account: (20 - first - second) / 20 }];
  });
}
// A context that writes down the text and the rectangles that are drawn, with their color.
function recorder() {
  const calls = new Set();
  const written = [];
  const rects = [];
  const strokes = [];
  const state = { globalAlpha: 1 };
  const ctx = new Proxy({}, {
    get: (target, name) => (name === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(name));
      if (name === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle, alpha: state.globalAlpha, align: state.textAlign });
      if (name === 'fillRect') rects.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.fillStyle, alpha: state.globalAlpha });
      if (name === 'rect') strokes.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.strokeStyle, alpha: state.globalAlpha, width: state.lineWidth });
      return undefined;
    }),
    set: (target, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written, rects, strokes };
}
// The picture at rest, which a reader who asks for less motion sees, and the picture in motion.
const resting = (seconds, of = scene) => ({ ...of(seconds), motion: undefined });
const drawn = (seconds, of = scene) => { const out = recorder(); drawScene(out.ctx, resting(seconds, of)); return out; };
const moving = (seconds, of = scene) => { const out = recorder(); drawScene(out.ctx, of(seconds)); return out; };
// The parts of one list: the bars of the losses, the line beside the rows that are reviewed, and the notes after a row.
const inList = (entry) => entry.y >= ROW_TOP - 4 && entry.y < rowY(12) + 4;
const barsOf = (picture, panel) => picture.rects.filter((rect) => rect.h === BAR_H && rect.color === SLATE && near(rect.x, PANELS[panel] + X_BAR) && inList(rect));
const marksOf = (picture) => picture.rects.filter((rect) => rect.w === MARK_W && (rect.color === RED || rect.color === GREEN) && inList(rect));
const notesOf = (picture, panel) => picture.written.filter((entry) => near(entry.x, PANELS[panel] + X_MARK) && inList(entry)).map((entry) => [Math.round((entry.y - 10 - ROW_TOP) / ROW), entry.text, entry.color]);
const numbersOf = (picture, panel) => picture.written.filter((entry) => near(entry.x, PANELS[panel] + X_NUM) && entry.align === 'right' && inList(entry)).map((entry) => Number(entry.text));

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual([EXAMPLES.map(([label, probabilities]) => Math.round(1e6 * loss(label, probabilities)) / 1e6), ranked(EXAMPLES).map(([, number]) => number), firstInFile(EXAMPLES, 4), highestLoss(EXAMPLES, 4)], [LOSSES, ORDER, [1, 2, 3, 4], [7, 2, 10, 5]]);
  const sets = [EXAMPLES, [...EXAMPLES].reverse(), [], EXAMPLES.slice(0, 1), examplesOf(1, 40), examplesOf(2, 60), examplesOf(3, 25)];
  for (const examples of sets) {
    const given = JSON.stringify(examples);
    examples.forEach(([label, probabilities]) => assert.ok(Math.abs(loss(label, probabilities) - lossAnotherWay(label, probabilities)) < 1e-9));
    assert.deepEqual(ranked(examples).map(([, number]) => number), rankedAnotherWay(examples));
    for (const budget of [0, 1, 4, 1000]) {
      assert.deepEqual(highestLoss(examples, budget), rankedAnotherWay(examples).slice(0, budget));
      assert.deepEqual(firstInFile(examples, budget), examples.slice(0, budget).map((unused, index) => index + 1));
    }
    examples.forEach(([, probabilities]) => {
      const [name, probability] = suggested(probabilities);
      assert.deepEqual([probability, name], [Math.max(...Object.values(probabilities)), Object.keys(probabilities).find((one) => probabilities[one] === probability)]);
    });
    assert.equal(JSON.stringify(examples), given, 'the examples that are handed in are not changed');
  }
  const equal = examplesOf(1, 40).concat(examplesOf(2, 60)).map(([label, probabilities]) => loss(label, probabilities));
  assert.ok(new Set(equal.map((score) => score.toFixed(9))).size < equal.length, 'the seeded examples hold equal losses, so the order of equals is tested');
  assert.deepEqual([loss('bug', { bug: 1 }) === 0, loss('bug', { bug: 0 }).toFixed(6), FLOOR, found([2, 7, 10, 5], [2, 7, 10]), found([1, 3], [2, 7, 10]), found([], [2]), suggested({ bug: 0.4, billing: 0.4, account: 0.2 }), suggested({ account: 0.2, billing: 0.4, bug: 0.4 })],
    [true, '20.723266', 1e-9, 3, 0, 0, ['bug', 0.4], ['billing', 0.4]]);
  assert.throws(() => loss('biling', { bug: 0.5, billing: 0.5 }), RangeError, 'a label that is not a class is an error, and is not ranked');
  assert.deepEqual([data.wrong, data.budget, EXAMPLES.length, EXAMPLES[6]], [[2, 7, 10], 4, 12, ['bug', { bug: 0.03, billing: 0.09, account: 0.88 }]], 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty-one seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['file', 'losses', 'shipped', 'rank', 'review', 'totals', 'practice']);
});

test('captions state the measured results, in the names the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['12 examples for fine tuning, each with its label and the probability that a model gives that label. The model has not seen them, and there is time to review 4',
    'The loss is minus the logarithm of that probability: 0.151 where the model gives the label 0.86, and 3.507 where it gives the label 0.03',
    'As shipped, the first 4 in the file were reviewed. 1 of the 3 wrong labels was among them, the one of example 2', 'Sorted by loss, highest first: the examples 7, 2, and 10 lead',
    'The highest 4 hold all 3 wrong labels. The label of example 5 is right: a high loss says where to look, and a person decides', '1 of the 3 wrong labels in the order of the file, and 3 of 3 by loss',
    'the list also shows what the model says: account at 0.88 for example 7, and bug at only 0.55 for example 5']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ['12 examples, and time to review 4 of them', 'example  label    the model gives it  loss', '1        bug      0.86                0.151', '7        bug      0.03                3.507   a wrong label, as a full review found later',
    'as shipped, the first 4 in the file: examples 1 2 3 4, with 1 of the 3 wrong labels', 'by loss, the highest 4: examples 7 2 10 5, with 3 of the 3 wrong labels']) assert.ok(output.includes(printed), printed);
  for (const printed of ['the 4 examples with the highest loss, and what the model says', '7        bug      3.507  account, at 0.88', '5        account  1.204  bug, at 0.55']) assert.ok(practiceOutput.includes(printed), printed);
  assert.deepEqual([listOf([2]), listOf([7, 2]), listOf([7, 2, 10])], ['2', '7 and 2', '7, 2, and 10']);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('on the left every example stands in the order of the file, with its label, its probability, and a bar as long as its loss', () => {
  const end = drawn(timeline.duration);
  assert.deepEqual(numbersOf(end, 0), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  const bars = barsOf(end, 0);
  assert.equal(bars.length, 12, 'twelve examples, twelve bars');
  EXAMPLES.forEach(([label, probabilities], index) => {
    const y = rowY(index);
    const score = LOSSES[index];
    assert.deepEqual(bars.filter((rect) => near(rect.y, y)).map((rect) => rect.w.toFixed(4)), [(score * PX).toFixed(4)], `the bar of example ${index + 1} is as long as its loss`);
    for (const [text, x, color, align] of [[`${index + 1}`, PANELS[0] + X_NUM, INK, 'right'], [label, PANELS[0] + X_LABEL, INK, 'left'], [probabilities[label].toFixed(2), PANELS[0] + X_GIVEN, DIM, 'left'], [score.toFixed(3), PANELS[0] + X_BAR + score * PX + 6, INK, 'left']]) {
      assert.ok(end.written.some((entry) => entry.text === text && near(entry.x, x) && near(entry.y, y + 10) && entry.color === color && entry.align === align), `${text} in the row of example ${index + 1}`);
    }
  });
  const widest = Math.max(...bars.map((rect) => rect.w));
  assert.ok(near(widest, 3.506558 * PX) && PANELS[0] + X_BAR + widest + 6 + 40 < PANELS[0] + X_MARK && PANELS[0] + X_MARK + 80 < PANELS[1] + MARK_X, 'the longest bar, its loss, and the note after it fit beside the second list');
  assert.ok(rowY(1) - rowY(0) === ROW && rowY(0) === ROW_TOP && rowY(11) + BAR_H < 360 && PANELS[1] + X_MARK + 80 < W);
});

test('on the right the same examples are sorted by loss, highest first', () => {
  const end = drawn(timeline.duration);
  assert.deepEqual(numbersOf(end, 1), ORDER);
  const bars = barsOf(end, 1).sort((one, other) => one.y - other.y);
  assert.equal(bars.length, 12);
  ORDER.forEach((number, index) => {
    const [label, probabilities] = EXAMPLES[number - 1];
    const y = rowY(index);
    const score = LOSSES[number - 1];
    assert.ok(near(bars[index].y, y) && near(bars[index].w, score * PX), `place ${index + 1} is example ${number}`);
    for (const [text, x, color, align] of [[`${number}`, PANELS[1] + X_NUM, INK, 'right'], [label, PANELS[1] + X_LABEL, INK, 'left'], [probabilities[label].toFixed(2), PANELS[1] + X_GIVEN, DIM, 'left'], [score.toFixed(3), PANELS[1] + X_BAR + score * PX + 6, INK, 'left']]) {
      assert.ok(end.written.some((entry) => entry.text === text && near(entry.x, x) && near(entry.y, y + 10) && entry.color === color && entry.align === align), `${text} at place ${index + 1}`);
    }
  });
  for (let index = 1; index < bars.length; index += 1) assert.ok(bars[index - 1].w > bars[index].w, 'every bar is shorter than the one above it');
  assert.deepEqual([...numbersOf(end, 1)].sort((one, other) => one - other), numbersOf(end, 0), 'the same twelve examples in both lists');
});

test('a line marks the examples that are reviewed, and a wrong label is marked when a review finds it', () => {
  const end = drawn(timeline.duration);
  const span = (rows) => [rowY(0) - 3, rowY(rows - 1) + BAR_H + 3];
  assert.deepEqual(marksOf(end).map((rect) => [rect.x, rect.color, rect.y, rect.y + rect.h]), [[PANELS[0] + MARK_X, RED, ...span(4)], [PANELS[1] + MARK_X, GREEN, ...span(4)]], 'the first four rows of each list, and no more');
  assert.ok(rowY(3) + BAR_H + 3 < rowY(4), 'the line ends before the fifth row');
  assert.deepEqual(notesOf(end, 0), [[1, 'wrong label', RED], [6, 'wrong label', RED], [9, 'wrong label', RED]], 'in the file the wrong labels are the examples 2, 7, and 10');
  assert.deepEqual(notesOf(end, 1), [[0, 'wrong label', RED], [1, 'wrong label', RED], [2, 'wrong label', RED], [3, 'right label', DIM]], 'by loss the first three places, and the fourth is a right label');
  assert.deepEqual([notesOf(end, 0).filter(([index]) => index < 4).length, notesOf(end, 1).filter(([index, text]) => index < 4 && text === 'wrong label').length], [1, 3], 'one wrong label beside the red line, and three beside the green one');
  // The review that shipped finds the wrong label of example 2, and the others are found later, by the review by loss.
  const shipped = drawn(endOf('shipped'));
  assert.deepEqual([notesOf(shipped, 0), marksOf(shipped).map((rect) => rect.color), barsOf(shipped, 1).length], [[[1, 'wrong label', RED]], [RED], 0]);
  const sorted = drawn(endOf('rank'));
  assert.deepEqual([notesOf(sorted, 0).length, notesOf(sorted, 1).length, marksOf(sorted).map((rect) => rect.color), barsOf(sorted, 1).length], [1, 0, [RED], 12], 'the sorted list comes before its review');
  const reviewed = drawn(beatOf('review').start + 2.4);
  assert.deepEqual([notesOf(reviewed, 0).length, notesOf(reviewed, 1), marksOf(reviewed).map((rect) => rect.color)], [3, [[0, 'wrong label', RED], [1, 'wrong label', RED], [2, 'wrong label', RED]], [RED, GREEN]], 'the wrong labels are marked before the right one is named');
  const header = (picture, text) => picture.written.find((entry) => entry.text === text);
  assert.deepEqual([header(drawn(endOf('losses')), 'in the order of the file').color, header(end, 'in the order of the file').color, header(sorted, 'by loss, highest first').color, header(end, 'by loss, highest first').color, header(drawn(endOf('losses')), 'by loss, highest first')],
    [DIM, RED, DIM, GREEN, undefined]);
});

test('the steps come in order: the file, the losses, the review that shipped, the sorted list, and its review', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where = `at ${t.toFixed(2)}`;
    if (now.bars > 0) assert.ok(near(now.rows, 12), where);
    if (now.lossText > 0) assert.equal(now.bars, 1, where);
    if (now.shippedMark > 0) assert.equal(now.lossText, 1, where);
    if (now.shippedFound > 0) assert.equal(now.shippedMark, 1, where);
    if (now.sorted > 0) assert.equal(now.shippedFound, 1, where);
    if (now.lossMark > 0) assert.ok(near(now.sorted, 12), where);
    if (now.lossFound > 0) assert.equal(now.lossMark, 1, where);
    if (now.rightNote > 0) assert.equal(now.lossFound, 1, where);
    if (now.shippedLine > 0) assert.equal(now.rightNote, 1, where);
    if (now.ruleLine > 0) assert.equal(now.shippedLine, 1, where);
    if (now.practiceLine > 0) assert.equal(now.ruleLine, 1, where);
  }
  const first = drawn(endOf('file'));
  assert.deepEqual([numbersOf(first, 0).length, barsOf(first, 0).length, first.written.filter((entry) => /^\d\.\d{3}$/.test(entry.text)).length, marksOf(first).length], [12, 0, 0, 0], 'at first the rows, without their losses');
  const half = drawn(beatOf('file').start + 0.4 + 1.2);
  assert.deepEqual(numbersOf(half, 0), [1, 2, 3, 4, 5, 6], 'the rows come in one by one, in the order of the file');
  const growing = drawn(beatOf('losses').start + 0.5 + 0.8);
  assert.ok(near(scene(beatOf('losses').start + 0.5 + 0.8).bars, 0.5) && barsOf(growing, 0).every((rect) => LOSSES.some((score) => near(rect.w, score * PX / 2))), 'the bars grow to their length together');
  const ranking = drawn(beatOf('rank').start + 0.5 + 1.6);
  assert.deepEqual(numbersOf(ranking, 1), ORDER.slice(0, 6), 'the sorted list comes in from the highest loss down');
});

test('the final scene holds both lists and the three lines, and drawScene runs against a bare 2D context at sampled moments', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual([end.rows, end.bars, end.lossText, end.shippedMark, end.shippedFound, end.sorted, end.lossMark, end.lossFound, end.rightNote, end.shippedLine, end.ruleLine, end.practiceLine], [12, 1, 1, 1, 1, 12, 1, 1, 1, 1, 1, 1]);
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    const values = [now.rows, now.bars, now.lossText, now.shippedMark, now.shippedFound, now.sorted, now.lossMark, now.lossFound, now.rightNote, now.shippedLine, now.ruleLine, now.practiceLine];
    if (before) values.forEach((value, index) => assert.ok(value >= before[index] - 1e-9, `nothing is taken back at ${t}`));
    assert.ok(now.caption.length > 20);
    before = values;
  }
  const { ctx, calls, written } = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  written.length = 0;
  drawScene(ctx, scene(timeline.duration));
  for (const needed of ['fillRect', 'fillText']) assert.ok(calls.has(needed), needed);
  const texts = written.map((entry) => entry.text);
  for (const text of ['twelve examples, and time to review four: the first rows, and the highest loss', 'a row is an example: its number, its label, the probability that the model gives the label, and its loss as a bar',
    'in the order of the file', 'by loss, highest first', '3.507', '0.073', 'wrong label', 'right label',
    'as shipped, the first 4 in the file: examples 1 2 3 4, with 1 of the 3 wrong labels', 'by loss, the highest 4: examples 7 2 10 5, with 3 of the 3 wrong labels',
    'practice: the list also shows what the model says: account at 0.88 for example 7, and bug at only 0.55 for example 5',
    'the loss: minus the logarithm of the probability of the label', 'the examples that are reviewed']) assert.ok(texts.includes(text), text);
  assert.deepEqual([texts.filter((text) => text === 'wrong label').length, texts.filter((text) => text === 'right label').length, texts.filter((text) => /^\d\.\d{3}$/.test(text)).length, texts.filter((text) => text === 'billing').length], [6, 1, 24, 8],
    'two lists: three wrong labels in each, a loss in every row, and every label twice');
  assert.deepEqual(written.filter((entry) => entry.y > 360 && entry.y < 420).map((entry) => [entry.color, entry.x]), [[RED, X_NAME], [GREEN, X_NAME], [AMBER, X_NAME]]);
  assert.deepEqual(JSON.stringify(drawn(timeline.duration).written), JSON.stringify(drawn(timeline.duration + 60).written), 'the still picture is the frame the animation rests on');
});

// ------------------------------------------------------------------ motion
// Progress, worked out here: a part that comes `from` seconds into the step of `kind` and lasts `long` seconds has not come before that step, has come all
// the way after it, and in it has come this far; a progress within a billionth of its start or of its end is that start or that end. A part comes in 0.4
// seconds, DROP px into its place as it fades in; a ring closes from 6 px out in 0.3 seconds, holds, and fades in 0.4 seconds from 0.35 seconds after it came.
const four = (value) => (typeof value === 'number' ? Math.round(value * 1e4) / 1e4 : value);
const when = (kind, seconds) => beatOf(kind).start + seconds;
const snapped = (p) => (p > 1 - 1e-9 ? 1 : (p < 1e-9 ? 0 : p));
const stepAt = (line, t) => { const found_ = line.beats.findIndex((beat) => t < beat.start + beat.duration); return found_ < 0 ? line.beats.length - 1 : found_; };
const progressOf = (line, t, kind, from, long) => {
  const now = stepAt(line, t), of = line.beats.findIndex((beat) => beat.kind === kind);
  return now === of ? snapped(Math.max(0, Math.min(1, ((t - line.beats[of].start) - from) / long))) : (now > of ? 1 : 0);
};
const ringAt = (line, t, kind, start, [x, y, wide, high], color) => {
  const of = line.beats.findIndex((beat) => beat.kind === kind);
  if (stepAt(line, t) !== of) return [];
  const local = t - line.beats[of].start, close = snapped(Math.max(0, Math.min(1, (local - start) / 0.3))), gone = snapped(Math.max(0, Math.min(1, (local - (start + 0.35)) / 0.4)));
  const out = 6 * (1 - ease(close));
  return close > 0 && gone < 1 ? [[x - out, y - out, wide + 2 * out, high + 2 * out, color, 1 - gone, 1.5]] : [];
};
// The picture in motion at t, worked out here from the picture at rest at t and from the trace. The k-th of the n rows in the order of the file comes in 0.4
// seconds from 0.4 + 2.6 k / n seconds into the first step, and the k-th row of the list by loss from 0.5 + 3.4 k / n seconds into the step of that list, the
// moments at which the picture at rest begins them: a row and the bar of its loss fade as far as it has come, as they rise DROP px into their place, and the
// head of the list by loss comes with its first row. A loss fades and rises in as far as its row and its loss have come, the smaller of the two. The bars of
// the losses in the order of the file grow with the ease of their growth, 0.5 to 2.1 seconds into their step; a line beside the rows that are reviewed grows
// down from its top with the ease of its fade; and every other text that fades in rises DROP px into its place as it does. The rings close on the losses of
// the first example and of the highest loss, once the losses have come; on each wrong label that the review as shipped finds, once its note has come; and on
// each wrong label that the review by loss finds, once its note has come. A ring stands 3 px before its text and 1 px over its row, 14 high, as wide as its
// text at 5.7 px a character and 6 px more.
function inMotion(c, t) {
  const come = (kind, from, long) => progressOf(c.line, t, kind, from, long), still = drawn(t, c.of), rise = (p) => DROP * (1 - ease(p));
  const { examples, order, shipped, byLoss } = c.trace, n = examples.length;
  const rowCome = (panel, index) => (panel ? come('rank', 0.5 + 3.4 * index / n, 0.4) : come('file', 0.4 + 2.6 * index / n, 0.4));
  const texts = [];
  for (const entry of still.written.filter((one) => one.y > 60 && one.y < 430)) {
    let { alpha, y } = entry;
    const panel = entry.x >= PANELS[1] + MARK_X ? 1 : 0, left = PANELS[panel], index = Math.round((entry.y - 10 - ROW_TOP) / ROW);
    if (entry.y === 78) alpha = panel ? rowCome(1, 0) : alpha;
    else if ([left + X_NUM, left + X_LABEL, left + X_GIVEN].includes(entry.x)) alpha = rowCome(panel, index);
    else if (/^\d+\.\d{3}$/.test(entry.text)) alpha = Math.min(rowCome(panel, index), panel ? 1 : come('losses', 2.3, 0.5));
    y += rise(alpha);
    if (alpha > 0) texts.push([entry.text, entry.x, y, entry.color, alpha, entry.align]);
  }
  const bars = come('losses', 0.5, 1.6);
  const rects = still.rects.filter((rect) => rect.y < 430 && rect.w !== W).flatMap((rect) => {
    if (rect.w === MARK_W) return [[rect.x, rect.y, rect.w, rect.h * ease(rect.alpha), rect.color, rect.alpha]];
    const panel = rect.x === PANELS[1] + X_BAR ? 1 : 0, index = Math.round((rect.y - ROW_TOP) / ROW), p = rowCome(panel, index);
    const value = examples[(panel ? order[index] : index + 1) - 1].loss;
    return p > 0 ? [[rect.x, rect.y + rise(p), value * PX * (panel ? 1 : ease(bars)), rect.h, rect.color, p]] : [];
  });
  const rings = [], note = (panel, index) => [PANELS[panel] + X_MARK - 3, rowY(index) - 1, 5.7 * 11 + 6, 14];
  for (const number of new Set([1, order[0]])) {
    const value = examples[number - 1].loss;
    rings.push(...ringAt(c.line, t, 'losses', 2.8, [PANELS[0] + X_BAR + value * PX + 6 - 3, rowY(number - 1) - 1, 5.7 * value.toFixed(3).length + 6, 14], INK));
  }
  shipped.numbers.forEach((number) => examples[number - 1].wrong && rings.push(...ringAt(c.line, t, 'shipped', 2.3, note(0, number - 1), RED)));
  byLoss.numbers.forEach((number, place) => examples[number - 1].wrong && rings.push(...ringAt(c.line, t, 'review', 2.2, note(1, place), GREEN)));
  return [texts, rects, rings].map((list) => list.map((entry) => entry.map(four)));
}
// What the figure draws in motion at t, in the same form; and parts of it.
const seen = (c, t) => {
  const out = moving(t, c.of);
  return [out.written.filter((entry) => entry.y > 60 && entry.y < 430).map((entry) => [entry.text, entry.x, entry.y, entry.color, entry.alpha, entry.align]), out.rects.filter((rect) => rect.y < 430 && rect.w !== W).map((rect) => [rect.x, rect.y, rect.w, rect.h, rect.color, rect.alpha]),
    out.strokes.map((ring) => [ring.x, ring.y, ring.w, ring.h, ring.color, ring.alpha, ring.width])].map((list) => list.map((entry) => entry.map(four)));
};
const sayAt = (picture, text) => picture.written.filter((entry) => entry.text === text).map((entry) => [entry.x, entry.y, entry.color, entry.alpha].map(four));
const ringsOf = (picture) => picture.strokes.map((ring) => [ring.x, ring.y, ring.w, ring.h, ring.color, ring.alpha, ring.width].map(four));
const shapesOf = (picture) => picture.rects.filter((rect) => rect.y < 430 && rect.w !== W).map((rect) => [rect.x, rect.y, rect.w, rect.h, rect.color, rect.alpha].map(four));
const barsIn = (picture) => shapesOf(picture).filter((rect) => rect[3] === BAR_H && rect[4] === SLATE);
const marksIn = (picture) => shapesOf(picture).filter((rect) => rect[2] === MARK_W);
const SHIPPED = 'as shipped, the first 4 in the file: examples 1 2 3 4, with 1 of the 3 wrong labels';
const RULE = 'by loss, the highest 4: examples 7 2 10 5, with 3 of the 3 wrong labels';
const PRACTICE = 'practice: the list also shows what the model says: account at 0.88 for example 7, and bug at only 0.55 for example 5';
// The lesson, and four other runs: the first example with the highest loss, so that one ring closes on the losses; a budget of two, so that each review
// takes two rows; no wrong label among the first four, so that no ring closes as shipped and the wrong labels by loss stand apart, first and third; and the
// first eight examples, so that each list has eight rows.
const otherRun = (changes) => { const given = { ...data, ...changes }, traced = buildTrace(given), line = buildTimeline(traced); return { given, trace: traced, line, of: (seconds) => sceneAt(line, traced, given, seconds) }; };
const LESSON = { given: data, trace, line: timeline, of: scene };
const RUNS = { 'the first example with the highest loss': otherRun({ examples: [['bug', { bug: 0.02, billing: 0.9, account: 0.08 }], ...data.examples.slice(1)] }), 'a budget of two': otherRun({ budget: 2 }),
  'no wrong label among the first four': otherRun({ wrong: [7, 10, 12] }), 'the first eight examples': otherRun({ examples: data.examples.slice(0, 8), wrong: [2, 7] }) };

test('in motion each row of the file fades and rises into its place after the one before it', () => {
  const first = moving(0.6), later = moving(1.0);
  assert.deepEqual([sayAt(first, '1'), sayAt(first, 'bug'), sayAt(first, '0.86'), sayAt(first, '2'), sayAt(later, '2'), sayAt(later, '3'), sayAt(later, '4')],
    [[[46, 108, INK, 0.5]], [[54, 108, INK, 0.5]], [[112, 108, DIM, 0.5]], [], [[46, 125.0023, INK, 0.9583]], [[46, 151.6852, INK, 0.4167]], []]);
});

test('in motion the bars of the losses grow eased, the losses rise in, and white rings close on the losses of the first example and of the highest loss once they have come', () => {
  const growing = barsIn(moving(when('losses', 0.9))), losses = moving(when('losses', 2.55));
  assert.deepEqual([growing.length, growing[0], growing[6], sayAt(losses, '0.151'), sayAt(losses, '3.507'), ringsOf(moving(when('losses', 2.75))), ringsOf(moving(when('losses', 2.95))), ringsOf(moving(when('losses', 3.25)))],
    [12, [150, 94, 0.3771, 12, SLATE, 1], [150, 220, 8.7664, 12, SLATE, 1], [[162.0329, 108, INK, 0.5]], [[296.2623, 234, INK, 0.5]], [], [[156.0329, 90, 40.5, 20, INK, 1, 1.5], [290.2623, 216, 40.5, 20, INK, 1, 1.5]],
      [[159.0329, 93, 34.5, 14, INK, 0.75, 1.5], [293.2623, 219, 34.5, 14, INK, 0.75, 1.5]]]);
});

test('in motion the red line grows down beside the first four rows, the wrong label that it finds rises in, and a red ring closes on it once it has come', () => {
  assert.deepEqual([marksIn(moving(when('shipped', 0.8))), sayAt(moving(when('shipped', 2.0)), 'wrong label'), ringsOf(moving(when('shipped', 2.25))), ringsOf(moving(when('shipped', 2.45)))],
    [[[20, 91, 3, 40.5, RED, 0.5]], [[340, 129, RED, 0.5]], [], [[334, 111, 74.7, 20, RED, 1, 1.5]]]);
});

test('in motion the rows of the list by loss fade and rise into their place after the one before it, the head with the first', () => {
  const first = moving(when('rank', 0.7));
  assert.deepEqual([sayAt(first, 'by loss, highest first'), sayAt(first, '7'), sayAt(first, '3.507'), barsIn(first).slice(12)],
    [[[470, 82, DIM, 0.5]], [[46, 230, INK, 1], [488, 108, INK, 0.5]], [[296.2623, 230, INK, 1], [738.2623, 108, INK, 0.5]], [[592, 98, 140.2623, 12, SLATE, 0.5]]]);
});

test('in motion the green line grows down beside the highest four, the wrong labels that it finds rise in, green rings close on them once they have come, and the right label and the lines rise in', () => {
  assert.deepEqual([marksIn(moving(when('review', 0.8))), sayAt(moving(when('review', 1.9)), 'wrong label'), ringsOf(moving(when('review', 2.15))), ringsOf(moving(when('review', 2.35))), sayAt(moving(when('review', 2.95)), 'right label'),
    sayAt(moving(when('totals', 0.75)), SHIPPED), sayAt(moving(when('totals', 1.65)), RULE), sayAt(moving(when('practice', 0.85)), PRACTICE)],
    [[[20, 91, 3, 81, RED, 1], [462, 91, 3, 40.5, GREEN, 0.5]], [[340, 125, RED, 1], [340, 234, RED, 0.5], [340, 297, RED, 0.5], [782, 108, RED, 0.5], [782, 129, RED, 0.5], [782, 150, RED, 0.5]], [],
      [[776, 90, 74.7, 20, GREEN, 1, 1.5], [776, 111, 74.7, 20, GREEN, 1, 1.5], [776, 132, 74.7, 20, GREEN, 1, 1.5]], [[782, 171, DIM, 0.5]], [[28, 376, RED, 0.5]], [[28, 394, GREEN, 0.5]], [[28, 412, AMBER, 0.5]]]);
});

test('in motion every text, row, bar, line, and ring is where it is worked out here, every 0.02 s of the lesson and every 0.05 s of four other runs', () => {
  assert.deepEqual(Object.values(RUNS).map((c) => [c.trace.examples.length, c.trace.order[0], c.trace.shipped.numbers.filter((number) => c.trace.examples[number - 1].wrong).length,
    c.trace.byLoss.numbers.map((number, place) => (c.trace.examples[number - 1].wrong ? place : -1)).filter((place) => place >= 0)]), [[12, 1, 1, [1, 2, 3]], [12, 7, 1, [0, 1]], [12, 7, 0, [0, 2]], [8, 7, 1, [0, 1]]]);
  let samples = 0, ringed = 0, changing = 0;
  for (const [name, c, every] of [['the lesson', LESSON, 0.02], ...Object.entries(RUNS).map(([name_, run]) => [name_, run, 0.05])]) {
    for (let i = 0; i * every <= c.line.duration + 1e-9; i += 1) {
      const t = Math.min(i * every, c.line.duration), wanted = inMotion(c, t), still = drawn(t, c.of);
      assert.deepEqual(seen(c, t), wanted, `${name} at ${t}`);
      samples += 1;
      ringed += wanted[2].length > 0 ? 1 : 0;
      changing += JSON.stringify(wanted[1]) !== JSON.stringify(shapesOf(still)) ? 1 : 0;
    }
  }
  assert.deepEqual([samples, ringed > 200, changing > 500], [1551 + 4 * 621, true, true], `${samples} moments, ${ringed} with a ring, and ${changing} with a bar or a line in motion`);
});

test('every step starts and ends on the picture at rest, for the lesson and for the other runs; and at rest a row fades in as before, the bars grow at an even pace, a line stands whole as it fades in, and no ring is drawn', () => {
  for (const c of [LESSON, ...Object.values(RUNS)]) {
    for (const t of [...c.line.beats.flatMap((beat) => [beat.start, beat.start + beat.duration - 0.001]), c.line.duration]) {
      const now = moving(t, c.of), still = drawn(t, c.of);
      assert.deepEqual([now.written, now.rects, now.strokes], [still.written, still.rects, []], `at ${t}`);
    }
  }
  for (let i = 0; i * 0.05 <= timeline.duration; i += 1) assert.equal(drawn(i * 0.05).calls.has('rect'), false, `at ${i * 0.05}`);
  const sorted = drawn(when('rank', 0.7));
  assert.deepEqual([sayAt(drawn(0.6), '1'), barsIn(drawn(when('losses', 0.9)))[6], sayAt(drawn(when('losses', 2.55)), '0.151'), marksIn(drawn(when('shipped', 0.8))), sayAt(sorted, 'by loss, highest first'), sayAt(sorted, '7'), barsIn(sorted).slice(12)],
    [[[46, 104, INK, 0.9231]], [150, 220, 35.0656, 12, SLATE, 1], [[162.0329, 104, INK, 0.5]], [[20, 91, 3, 81, RED, 0.5]], [[470, 78, DIM, 1]], [[46, 230, INK, 1], [488, 104, INK, 0.7059]], [[592, 94, 140.2623, 12, SLATE, 0.7059]]]);
});
