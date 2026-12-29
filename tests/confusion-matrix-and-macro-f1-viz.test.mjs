// The lesson animation must replay the real counting: its trace is compared
// with the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, confusionMatrix, perClass, summarize, ratio, W, H } from '../scenarios/confusion-matrix-and-macro-f1/visuals/confusionModel.js';
import { DROP, CLOSE_IN, FLY, COLOR, STRIP_X, STRIP_PITCH, STRIP_W, GOLD_Y, GUESS_Y, STRIP_H, MX, MY, CELL_W, CELL_H, TABLE_X, COLUMNS, BRACKET, tokenPath } from '../scenarios/confusion-matrix-and-macro-f1/visuals/confusionModel.js';
import { near, motionRecorder } from './helpers/lesson-motion.mjs';

const read = (relative) => JSON.parse(fs.readFileSync(new URL(relative, import.meta.url), 'utf8'));
const data = read('../scenarios/confusion-matrix-and-macro-f1/python/fixtures/tickets.json');
const expected = read('../scenarios/confusion-matrix-and-macro-f1/python/fixtures/expected-trace.json');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind, label) => timeline.beats.find((beat) => beat.kind === kind && (label === undefined || beat.label === label));
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-12, `${a} != ${b}`);

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  const matrix = confusionMatrix(data.gold, data.router, data.labels);
  assert.deepEqual(matrix, { billing: { billing: 14, outage: 0, account: 0 }, outage: { billing: 3, outage: 1, account: 0 }, account: { billing: 0, outage: 0, account: 2 } });
  const scores = perClass(matrix, data.labels);
  close(scores.billing.precision, 14 / 17);
  close(scores.billing.f1, 28 / 31);
  assert.deepEqual([scores.outage.precision, scores.outage.recall, scores.outage.f1, scores.outage.support], [1, 0.25, 0.4, 4]);
  const summary = summarize(matrix, data.labels);
  assert.equal(summary.accuracy, 0.85);
  close(summary.macroF1, (28 / 31 + 0.4 + 1) / 3);
  close(summary.weightedF1, (14 * 28 / 31 + 4 * 0.4 + 2) / 20);
  assert.equal(ratio(0, 0), 0);
  assert.equal(ratio(1, 4), 0.25);
  assert.throws(() => confusionMatrix(data.gold, data.router.slice(0, 19), data.labels), /shorter/);
  assert.throws(() => confusionMatrix(['outage'], ['outtage'], data.labels), /unknown label in pair \('outage', 'outtage'\)/);
  assert.equal(data.gold.length, 20, 'the input lists are not changed');
});

test('the timeline is a reading pace and complete: no beat under a second, about half a minute in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 1, `${beat.kind} lasts ${beat.duration} seconds`);
  for (const beat of timeline.beats.filter((b) => b.kind === 'class')) assert.ok(beat.duration >= 2.5 && beat.duration <= 3.5, 'a steady beat per class');
  assert.deepEqual(kinds, ['intro', 'tally', 'diagonal', 'class', 'class', 'class', 'macro', 'baseline', 'practice']);
  assert.deepEqual(timeline.beats.filter((b) => b.kind === 'class').map((b) => b.label), ['billing', 'outage', 'account']);
  const tally = beatOf('tally');
  assert.ok(tally.duration / trace.n >= 0.2 && tally.duration <= 6, 'twenty quick counts, not twenty slow ones');
});

test('captions state the measured counts, scores, and comparisons', () => {
  const captions = timeline.beats.map((beat) => `${beat.caption} ${beat.captionLate || ''}`).join(' ');
  for (const phrase of ['20 support tickets, each with its gold label above and the router\'s answer below: 14 billing, 4 outage, and 2 account',
    'What shipped: one number, accuracy 0.85',
    '20 tickets, 20 counts',
    'The diagonal holds the right answers: 14 + 1 + 2 = 17 of 20. That is accuracy, 0.85',
    'billing: its row is the 14 gold tickets, 14 right, so recall is 1.00. Its column is the 17 the router called billing, 14 right, so precision is 0.82. F1 0.90',
    'outage: its row is the 4 gold tickets, 1 right, so recall is 0.25. Its column is the 1 the router called outage, 1 right, so precision is 1.00. F1 0.40',
    'account: its row is the 2 gold tickets, 2 right, so recall is 1.00',
    'Macro F1 is the plain average of the 3: (0.90 + 0.40 + 1.00) / 3 = 0.77. The outage class, 4 tickets, weighs as much as billing with 14',
    'A router that answers billing to everything: accuracy 0.70, only 0.15 below. Macro F1 0.27: 2 classes are never predicted',
    'weight each F1 by its support: (0.90 × 14 + 0.40 × 4 + 1.00 × 2) / 20 = 0.81. Beside accuracy 0.85']) {
    assert.ok(captions.includes(phrase), phrase);
  }
});

test('the tally counts one ticket at a time into the cell of its pair, and ends on the real matrix', () => {
  const tally = beatOf('tally');
  let previous = 0;
  for (let t = tally.start; t < tally.start + tally.duration; t += 0.05) {
    const at = scene(t);
    assert.ok(at.tallied >= previous && at.tallied - previous <= 1, `the count advances one ticket at a time (${t})`);
    previous = at.tallied;
    const counted = Object.values(at.matrix).flatMap((row) => Object.values(row)).reduce((sum, count) => sum + count, 0);
    assert.equal(counted, at.tallied, 'the matrix holds exactly the tickets counted so far');
    if (at.flash) {
      assert.deepEqual([at.flash.row, at.flash.column], trace.pairs[at.current], 'the cell that lights up is the cell of the ticket being counted');
      assert.ok(at.matrix[at.flash.row][at.flash.column] >= 1);
    }
  }
  assert.equal(previous, 20);
  assert.deepEqual(scene(tally.start + tally.duration + 0.01).matrix, expected.router.matrix);
  const third = scene(tally.start + 0.4 + 2 * 0.2 + 0.05);
  assert.equal(third.tallied, 3);
  assert.equal(third.matrix.billing.billing + third.matrix.outage.billing, 3, 'the first three tickets are billing, outage answered billing, billing');
});

test('each class beat lights its row, then its column, then shows its scores', () => {
  for (const label of data.labels) {
    const beat = beatOf('class', label);
    const early = scene(beat.start + 0.05);
    assert.equal(early.focus.label, label);
    assert.ok(early.focus.row < 0.1 && early.focus.column === 0);
    const row = scene(beat.start + 1.0);
    assert.ok(row.focus.row === 1 && row.focus.column === 0, 'the row is lit before the column');
    assert.equal(row.lines.find((line) => line.label === label).alpha, 0, 'no score before both have been read');
    const end = scene(beat.start + beat.duration - 0.01);
    assert.ok(end.focus.row === 1 && end.focus.column === 1);
    const line = end.lines.find((entry) => entry.label === label);
    assert.equal(line.alpha, 1);
    const record = expected.router.classes[label];
    assert.deepEqual([line.precision, line.recall, line.f1, line.support, line.correct, line.claimed],
      [record.precision, record.recall, record.f1, record.support, record.correct, record.claimed]);
  }
});

test('the baseline swaps the matrix and the practice variation brings the router back with the weighted average', () => {
  const baseline = beatOf('baseline');
  const during = scene(baseline.start + 2.0);
  assert.equal(during.matrixIs, 'baseline');
  assert.deepEqual(during.matrix, expected.baseline.matrix);
  assert.deepEqual(Object.values(during.matrix).map((row) => row.billing), [14, 4, 2], 'every ticket sits in the billing column');
  assert.equal(during.summary.baseline, 1);
  assert.equal(during.summary.weighted, 0);
  const end = scene(timeline.duration);
  assert.equal(end.matrixIs, 'router');
  assert.deepEqual(end.matrix, expected.router.matrix);
  assert.deepEqual(end.summary, { accuracy: 1, macro: 1, baseline: 1, weighted: 1 });
  assert.deepEqual(end.lines.map((line) => line.alpha), [1, 1, 1]);
  assert.equal(end.router.weightedF1, 0.812258);
  assert.equal(end.finished, true);
});

test('every sampled moment is consistent: twenty tickets, counts that only grow during the tally, alphas in range', () => {
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const at = scene(t);
    assert.ok(at.caption.length > 20, `caption at ${t}`);
    assert.equal(at.pairs.length, 20);
    assert.ok(at.tallied >= 0 && at.tallied <= 20);
    for (const row of data.labels) for (const column of data.labels) assert.ok(Number.isInteger(at.matrix[row][column]) && at.matrix[row][column] >= 0);
    assert.ok(at.fade >= 0 && at.fade <= 1 && at.diagonal >= 0 && at.diagonal <= 1);
    for (const line of at.lines) assert.ok(line.alpha >= 0 && line.alpha <= 1);
    for (const value of Object.values(at.summary)) assert.ok(value >= 0 && value <= 1);
    if (at.summary.macro > 0) assert.deepEqual(at.lines.map((line) => line.alpha), [1, 1, 1], 'the average appears only after all three classes are scored');
    if (at.beat !== 'baseline' && at.beat !== 'practice') assert.equal(at.matrixIs, 'router');
  }
});

test('drawScene runs against a bare 2D context at sampled moments', () => {
  const calls = new Set();
  const ctx = new Proxy({}, {
    get: (target, key) => (key === 'canvas' ? { width: W, height: H } : (...args) => { calls.add(String(key)); return undefined; }),
    set: () => true,
  });
  for (const t of [0, 1, 2.5, 3.4, 4.2, 5.5, 7.4, 8.6, 9.8, 11.2, 12.4, 13.8, 15.5, 17, 19, 21.5, 23.6, 24.4, 25.5, 27, 28.5, timeline.duration]) drawScene(ctx, scene(t));
  for (const needed of ['fillRect', 'fillText', 'strokeRect', 'fill', 'beginPath']) assert.ok(calls.has(needed), needed);
});

// ---------------------------------------------------------------- motion

const drawnAt = (seconds) => { const out = motionRecorder(W, H); drawScene(out.ctx, scene(seconds)); return out; };
const rising = (values, what) => values.forEach((value, step) => step === 0 || assert.ok(value >= values[step - 1] - 1e-9, `${what} only goes one way`));
const distinct = (values) => new Set(values.map((value) => value.toFixed(2))).size;
const span = (from, to, every = 0.02) => { const out = []; for (let t = from; t <= to + 1e-9; t += every) out.push(t); return out; };
const momentsIn = (beat) => span(beat.start, beat.start + beat.duration - 1e-6);
const LABELS = data.labels;
const colorOf = (label) => COLOR.classes[LABELS.indexOf(label)];
const DIFFER = trace.pairs.map(([truth, guess], index) => (truth === guess ? -1 : index)).filter((index) => index >= 0);

test("the strip's tickets drop in from left to right, and red outlines close in on the three whose answer differs, one after another", () => {
  assert.deepEqual(DIFFER.length, 3);
  const firsts = [];
  const outlineFirsts = [];
  trace.pairs.forEach(([truth, guess], index) => {
    const x = STRIP_X + index * STRIP_PITCH;
    const ys = [];
    const widths = [];
    let first = null;
    let outlined = null;
    for (const t of momentsIn(beatOf('intro'))) {
      const drawn = drawnAt(t);
      const gold = drawn.rects.find((item) => item.alpha > 0 && item.w === STRIP_W && near(item.x, x) && item.color === colorOf(truth) && item.y <= GOLD_Y + 1e-9 && item.y >= GOLD_Y - DROP - 1e-9);
      if (gold) { ys.push(gold.y); first ??= t; }
      const outline = drawn.strokes.find((item) => item.color === COLOR.red && item.alpha > 0 && near(item.x + item.w / 2, x + STRIP_W / 2));
      if (outline) { widths.push(outline.w); outlined ??= t; }
    }
    rising(ys, `ticket ${index}`);
    assert.ok(distinct(ys) >= 5 && near(ys[ys.length - 1], GOLD_Y), `ticket ${index} is seen dropping into the strip`);
    firsts.push(first);
    if (DIFFER.includes(index)) {
      rising(widths.map((w) => -w), `the outline of ticket ${index}`);
      assert.ok(distinct(widths) >= 5 && near(widths[0], STRIP_W + 4 + 2 * CLOSE_IN, 0.5) && near(widths[widths.length - 1], STRIP_W + 4), `the outline is seen closing in on ticket ${index}, where ${truth} was answered ${guess}`);
      assert.ok(outlined > first, 'the outline comes after its ticket');
      outlineFirsts.push(outlined);
    } else assert.equal(widths.length, 0, `ticket ${index}, answered right, is never outlined`);
  });
  rising(firsts, 'the order the tickets drop in');
  assert.ok(outlineFirsts[0] < outlineFirsts[1] && outlineFirsts[1] < outlineFirsts[2], 'the three outlines close in one after another');
});

test('in the tally each ticket flies straight from the strip into the cell of its pair, and lands as its count goes up', () => {
  const tally = beatOf('tally');
  const shares = trace.pairs.map(() => []);
  let before = null;
  for (const t of momentsIn(tally)) {
    const now = scene(t);
    const local = t - tally.start;
    const drawn = drawnAt(t);
    const lowers = drawn.rects.filter((item) => item.w === STRIP_W && item.h === STRIP_H && item.alpha === 1);
    const tokens = lowers.filter((item) => item.y > GOLD_Y + 1e-9 && lowers.some((other) => near(other.x, item.x) && near(other.y, item.y + GUESS_Y - GOLD_Y)));
    const expected = trace.pairs.map((pair, index) => index).filter((index) => now.tallied <= index && local > 0.4 + 0.2 * index - FLY + 1e-9);
    assert.equal(tokens.length, expected.length, `the tickets in flight at ${local.toFixed(2)}`);
    for (const token of tokens) {
      const index = expected.find((candidate) => {
        const { from, to } = tokenPath(LABELS, candidate, trace.pairs[candidate]);
        const share = (token.y - from.y) / (to.y - from.y);
        return near(token.x, from.x + (to.x - from.x) * share, 1e-6) && token.color === colorOf(trace.pairs[candidate][0]);
      });
      assert.notEqual(index, undefined, `a ticket in flight keeps to its straight way (${local.toFixed(2)})`);
      const { from, to } = tokenPath(LABELS, index, trace.pairs[index]);
      const lower = lowers.find((other) => near(other.x, token.x) && near(other.y, token.y + GUESS_Y - GOLD_Y));
      assert.equal(lower.color, colorOf(trace.pairs[index][1]), "the lower square is the router's answer");
      shares[index].push((token.y - from.y) / (to.y - from.y));
    }
    if (before && now.tallied > before.tallied) {
      const landed = now.tallied - 1;
      assert.ok(shares[landed].length && shares[landed][shares[landed].length - 1] > 0.85, `ticket ${landed} has arrived when its count goes up`);
    }
    before = now;
  }
  shares.forEach((seen, index) => {
    rising(seen, `ticket ${index}`);
    assert.ok(distinct(seen) >= 5 && seen[0] < 0.2, `ticket ${index} is seen flying into the cell of (${trace.pairs[index].join(', ')})`);
  });
});

test('the diagonal turns green from the middle of each cell, one cell after another, and accuracy drops in beside it', () => {
  const firsts = [];
  LABELS.forEach((label, r) => {
    const widths = [];
    let first = null;
    for (const t of momentsIn(beatOf('diagonal'))) {
      const fill = drawnAt(t).rects.find((item) => item.color === COLOR.green && item.alpha > 0 && item.alpha < 1 && near(item.x + item.w / 2, MX + r * CELL_W + CELL_W / 2) && near(item.y + item.h / 2, MY + r * CELL_H + CELL_H / 2));
      if (fill) { widths.push(fill.w); first ??= t; assert.ok(near(fill.h / fill.w, CELL_H / CELL_W, 1e-6), 'it grows evenly'); }
    }
    rising(widths, `the green of ${label}`);
    assert.ok(distinct(widths) >= 5 && near(widths[widths.length - 1], CELL_W), `the green of ${label} is seen growing to fill its cell`);
    firsts.push(first);
  });
  assert.ok(firsts[0] < firsts[1] && firsts[1] < firsts[2], 'from the top left to the bottom right');
  const ys = [];
  for (const t of momentsIn(beatOf('diagonal'))) { const item = drawnAt(t).texts.find((each) => each.alpha > 0 && each.text.startsWith('accuracy     17 / 20')); if (item) ys.push(item.y); }
  rising(ys, 'the accuracy line');
  assert.ok(distinct(ys) >= 5, 'accuracy drops into place');
});

test('each class lights its row from the left, then its column from the top, and then its line of scores drops in', () => {
  LABELS.forEach((label, index) => {
    const widths = [];
    const heights = [];
    const ys = [];
    let rowFull = Infinity;
    let columnStart = Infinity;
    for (const t of momentsIn(beatOf('class', label))) {
      const drawn = drawnAt(t);
      const row = drawn.rects.find((item) => item.color === COLOR.blue && near(item.alpha, 0.16));
      const column = drawn.rects.find((item) => item.color === COLOR.amber && near(item.alpha, 0.18));
      if (row) { assert.ok(near(row.x, MX) && near(row.y, MY + index * CELL_H), `the row of ${label}`); widths.push(row.w); if (near(row.w, 3 * CELL_W)) rowFull = Math.min(rowFull, t); }
      if (column) { assert.ok(near(column.x, MX + index * CELL_W) && near(column.y, MY), `the column of ${label}`); heights.push(column.h); columnStart = Math.min(columnStart, t); }
      const line = drawn.texts.find((item) => item.text === label && near(item.x, TABLE_X) && item.alpha > 0 && item.font.startsWith('12px'));
      if (line) ys.push(line.y);
    }
    rising(widths, `${label}'s row`);
    rising(heights, `${label}'s column`);
    assert.ok(distinct(widths) >= 5 && near(widths[widths.length - 1], 3 * CELL_W), `${label}'s row is seen lighting from the left`);
    assert.ok(distinct(heights) >= 5 && near(heights[heights.length - 1], 3 * CELL_H), `${label}'s column is seen lighting from the top`);
    assert.ok(columnStart > rowFull, 'the column lights after the whole row');
    rising(ys, `${label}'s scores`);
    assert.ok(distinct(ys) >= 5 && near(ys[ys.length - 1], MY + 20 + index * 28), `${label}'s scores drop into place`);
  });
});

test('while the three F1 scores are averaged an outline closes in on them, the macro line drops in, and the outline is gone before the step ends', () => {
  const macro = beatOf('macro');
  const widths = [];
  const ys = [];
  for (const t of momentsIn(macro)) {
    const drawn = drawnAt(t);
    const outline = drawn.strokes.find((item) => item.color === COLOR.ink && item.alpha > 0);
    if (outline) {
      assert.ok(near(outline.x + outline.w / 2, BRACKET.x + BRACKET.w / 2) && near(outline.y + outline.h / 2, BRACKET.y + BRACKET.h / 2), 'the outline stays around the F1 scores');
      widths.push(outline.w);
    }
    const line = drawn.texts.find((item) => item.alpha > 0 && item.text.startsWith('macro F1'));
    if (line) ys.push(line.y);
  }
  rising(widths.map((w) => -w), 'the outline');
  assert.ok(distinct(widths) >= 5 && near(widths[widths.length - 1], BRACKET.w), 'the outline is seen closing in');
  const f1s = drawnAt(macro.start + 1.2).texts.filter((item) => near(item.x, TABLE_X + COLUMNS[3]) && /^\d\.\d\d$/.test(item.text));
  assert.deepEqual(f1s.map((item) => item.text), LABELS.map((label) => trace.router.classes[label].f1.toFixed(2)), 'the three F1 scores');
  for (const item of f1s) assert.ok(item.x - 4 * 7.2 > BRACKET.x && item.x < BRACKET.x + BRACKET.w && item.y > BRACKET.y + 10 && item.y < BRACKET.y + BRACKET.h, `${item.text} is inside the outline`);
  assert.equal(drawnAt(macro.start + macro.duration - 0.01).strokes.filter((item) => item.color === COLOR.ink).length, 0, 'the outline is gone before the step ends');
  rising(ys, 'the macro line');
  assert.ok(distinct(ys) >= 5, 'the macro line drops into place');
});

test('for the router that always answers billing, the counts outside the billing column slide along their rows into it, and back out for the practice', () => {
  const centers = LABELS.map((label, c) => MX + c * CELL_W + CELL_W / 2);
  const moving = LABELS.flatMap((row, r) => LABELS.map((column, c) => ({ row, r, c, count: trace.router.matrix[row][column] }))).filter((cell) => cell.c > 0 && cell.count > 0);
  assert.deepEqual(moving.map((cell) => [cell.row, LABELS[cell.c], cell.count]), [['outage', 'outage', 1], ['account', 'account', 2]], 'the tickets that change column');
  for (const [kind, direction] of [['baseline', -1], ['practice', 1]]) {
    for (const cell of moving) {
      const xs = [];
      for (const t of momentsIn(beatOf(kind))) {
        const drawn = drawnAt(t);
        const sliding = drawn.texts.filter((item) => item.font.startsWith('17px') && near(item.y, MY + cell.r * CELL_H + CELL_H / 2 + 6) && !centers.some((x) => near(item.x, x)));
        assert.ok(sliding.length <= 1, 'one count slides along each row');
        if (sliding.length) { assert.equal(sliding[0].text, String(cell.count)); xs.push(sliding[0].x); }
      }
      rising(xs.map((x) => direction * x), `${cell.row}'s count in the ${kind} step`);
      assert.ok(distinct(xs) >= 5 && xs.every((x) => x > centers[0] && x < centers[cell.c]), `${cell.row}'s ${cell.count} is seen sliding between its cell and the billing column`);
    }
    const otherRow = drawnAt(beatOf(kind).start + 0.75).texts.filter((item) => item.font.startsWith('17px') && near(item.y, MY + CELL_H / 2 + 6) && !centers.some((x) => near(item.x, x)));
    assert.equal(otherRow.length, 0, 'nothing slides in the billing row');
  }
});

test('the baseline line and the weighted line drop into place', () => {
  for (const [kind, prefix] of [['baseline', 'always billing: accuracy 0.70'], ['practice', 'weighted F1  0.81']]) {
    const ys = [];
    for (const t of momentsIn(beatOf(kind))) { const item = drawnAt(t).texts.find((each) => each.alpha > 0 && each.text.startsWith(prefix)); if (item) ys.push(item.y); }
    rising(ys, prefix);
    assert.ok(distinct(ys) >= 5, `"${prefix}" drops into place`);
  }
});
