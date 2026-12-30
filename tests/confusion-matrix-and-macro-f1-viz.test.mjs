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

// ------------------------------------------------------------------ further inputs
// After each rest the figure counts two further sets of tickets, each traced by the Python solution in
// alternate-traces.json: a week where the router over-calls account, so account's precision makes it the weakest class,
// then another team's delivery, refund and damaged queues, where delivery loses recall but never precision and refund
// and damaged are confused both ways. Each must replay its stored trace; its captions and drawn lines must state its own
// counts and scores; its tickets, cells, rows, columns, outline and sliding counts must move as the lesson's do, at its
// own places; and every text must stay on the canvas and apart from the others.
const alternateTraces = read('../scenarios/confusion-matrix-and-macro-f1/python/fixtures/alternate-traces.json');
const alternates = read('../scenarios/confusion-matrix-and-macro-f1/python/fixtures/alternate-inputs.json').map((input, index) => {
  const own = buildTrace(input);
  return { label: `input ${index + 2}`, data: input, stored: alternateTraces[index], trace: own, timeline: buildTimeline(own) };
});
const lessonRun = { label: 'the lesson', data, stored: expected, trace, timeline };
const sceneFor = (run, seconds) => sceneAt(run.timeline, run.trace, run.data, seconds);
const drawnFor = (run, seconds) => { const out = motionRecorder(W, H); drawScene(out.ctx, sceneFor(run, seconds)); return out; };
const beatIn = (run, kind, label) => run.timeline.beats.find((beat) => beat.kind === kind && (label === undefined || beat.label === label));
const classColor = (run, label) => COLOR.classes[run.data.labels.indexOf(label)];
const centersOf = (run) => run.data.labels.map((label, c) => MX + c * CELL_W + CELL_W / 2);
const two = (x) => x.toFixed(2);
// A set of tickets read again from its lists alone, without the model: each class's counts and its scores as ratios
// of counts, accuracy, both averages, and the router that always answers the first class.
const readTickets = (input) => {
  const { labels, gold, router } = input;
  const n = gold.length;
  const count = (list, label) => list.filter((item) => item === label).length;
  const classes = labels.map((label) => {
    const support = count(gold, label);
    const claimed = count(router, label);
    const correct = gold.filter((truth, index) => truth === label && router[index] === label).length;
    return { label, support, claimed, correct, precision: correct / claimed, recall: correct / support, f1: (2 * correct) / (claimed + support) };
  });
  const correct = classes.reduce((sum, c) => sum + c.correct, 0);
  const first = classes[0].support;
  return { labels, n, classes, correct, accuracy: correct / n,
    macro: classes.reduce((sum, c) => sum + c.f1, 0) / 3, weighted: classes.reduce((sum, c) => sum + c.f1 * c.support, 0) / n,
    baseAccuracy: first / n, baseMacro: (2 * first) / (n + first) / 3 };
};
const misroutedOf = (run) => run.trace.pairs.map(([truth, guess], index) => (truth === guess ? -1 : index)).filter((index) => index >= 0);
// Every caption of every input, the lesson's first, as the figure states them.
const CAPTIONS = [
  [
    ["20 support tickets, each with its gold label above and the router's answer below: 14 billing, 4 outage, and 2 account.", "What shipped: one number, accuracy 0.85. It does not say which tickets went to the wrong queue."],
    ["Count every (gold, predicted) pair: the cell in the gold label's row and the answer's column goes up by one. 20 tickets, 20 counts.", null],
    ["The diagonal holds the right answers: 14 + 1 + 2 = 17 of 20. That is accuracy, 0.85.", null],
    ["billing: its row is the 14 gold tickets, 14 right, so recall is 1.00. Its column is the 17 the router called billing, 14 right, so precision is 0.82. F1 0.90.", null],
    ["outage: its row is the 4 gold tickets, 1 right, so recall is 0.25. Its column is the 1 the router called outage, 1 right, so precision is 1.00. F1 0.40.", null],
    ["account: its row is the 2 gold tickets, 2 right, so recall is 1.00. Its column is the 2 the router called account, 2 right, so precision is 1.00. F1 1.00.", null],
    ["Macro F1 is the plain average of the 3: (0.90 + 0.40 + 1.00) / 3 = 0.77. The outage class, 4 tickets, weighs as much as billing with 14.", null],
    ["A router that answers billing to everything: accuracy 0.70, only 0.15 below. Macro F1 0.27: 2 classes are never predicted, and a share of nothing counts as zero.", null],
    ["Practice variation: weight each F1 by its support: (0.90 × 14 + 0.40 × 4 + 1.00 × 2) / 20 = 0.81. Beside accuracy 0.85, the weak class is hidden again.", null]],
  [
    ["20 support tickets, each with its gold label above and the router's answer below: 13 billing, 4 outage, and 3 account.", "What shipped: one number, accuracy 0.80. It does not say which tickets went to the wrong queue."],
    ["Count every (gold, predicted) pair: the cell in the gold label's row and the answer's column goes up by one. 20 tickets, 20 counts.", null],
    ["The diagonal holds the right answers: 12 + 2 + 2 = 16 of 20. That is accuracy, 0.80.", null],
    ["billing: its row is the 13 gold tickets, 12 right, so recall is 0.92. Its column is the 13 the router called billing, 12 right, so precision is 0.92. F1 0.92.", null],
    ["outage: its row is the 4 gold tickets, 2 right, so recall is 0.50. Its column is the 2 the router called outage, 2 right, so precision is 1.00. F1 0.67.", null],
    ["account: its row is the 3 gold tickets, 2 right, so recall is 0.67. Its column is the 5 the router called account, 2 right, so precision is 0.40. F1 0.50.", null],
    ["Macro F1 is the plain average of the 3: (0.92 + 0.67 + 0.50) / 3 = 0.70. The account class, 3 tickets, weighs as much as billing with 13.", null],
    ["A router that answers billing to everything: accuracy 0.65, only 0.15 below. Macro F1 0.26: 2 classes are never predicted, and a share of nothing counts as zero.", null],
    ["Practice variation: weight each F1 by its support: (0.92 × 13 + 0.67 × 4 + 0.50 × 3) / 20 = 0.81. Beside accuracy 0.80, the weak class is hidden again.", null]],
  [
    ["18 support tickets, each with its gold label above and the router's answer below: 11 delivery, 4 refund, and 3 damaged.", "What shipped: one number, accuracy 0.78. It does not say which tickets went to the wrong queue."],
    ["Count every (gold, predicted) pair: the cell in the gold label's row and the answer's column goes up by one. 18 tickets, 18 counts.", null],
    ["The diagonal holds the right answers: 10 + 2 + 2 = 14 of 18. That is accuracy, 0.78.", null],
    ["delivery: its row is the 11 gold tickets, 10 right, so recall is 0.91. Its column is the 10 the router called delivery, 10 right, so precision is 1.00. F1 0.95.", null],
    ["refund: its row is the 4 gold tickets, 2 right, so recall is 0.50. Its column is the 4 the router called refund, 2 right, so precision is 0.50. F1 0.50.", null],
    ["damaged: its row is the 3 gold tickets, 2 right, so recall is 0.67. Its column is the 4 the router called damaged, 2 right, so precision is 0.50. F1 0.57.", null],
    ["Macro F1 is the plain average of the 3: (0.95 + 0.50 + 0.57) / 3 = 0.67. The refund class, 4 tickets, weighs as much as delivery with 11.", null],
    ["A router that answers delivery to everything: accuracy 0.61, only 0.17 below. Macro F1 0.25: 2 classes are never predicted, and a share of nothing counts as zero.", null],
    ["Practice variation: weight each F1 by its support: (0.95 × 11 + 0.50 × 4 + 0.57 × 3) / 18 = 0.79. Beside accuracy 0.78, the weak class is hidden again.", null]],
];
// The lesson's own captions as published before the further inputs.
const PUBLISHED = [
    ["20 support tickets, each with its gold label above and the router's answer below: 14 billing, 4 outage, and 2 account.", "What shipped: one number, accuracy 0.85. It does not say which tickets went to the wrong queue."],
    ["Count every (gold, predicted) pair: the cell in the gold label's row and the answer's column goes up by one. 20 tickets, 20 counts.", null],
    ["The diagonal holds the right answers: 14 + 1 + 2 = 17 of 20. That is accuracy, 0.85.", null],
    ["billing: its row is the 14 gold tickets, 14 right, so recall is 1.00. Its column is the 17 the router called billing, 14 right, so precision is 0.82. F1 0.90.", null],
    ["outage: its row is the 4 gold tickets, 1 right, so recall is 0.25. Its column is the 1 the router called outage, 1 right, so precision is 1.00. F1 0.40.", null],
    ["account: its row is the 2 gold tickets, 2 right, so recall is 1.00. Its column is the 2 the router called account, 2 right, so precision is 1.00. F1 1.00.", null],
    ["Macro F1 is the plain average of the 3: (0.90 + 0.40 + 1.00) / 3 = 0.77. The outage class, 4 tickets, weighs as much as billing with 14.", null],
    ["A router that answers billing to everything: accuracy 0.70, only 0.15 below. Macro F1 0.27: 2 classes are never predicted, and a share of nothing counts as zero.", null],
    ["Practice variation: weight each F1 by its support: (0.90 × 14 + 0.40 × 4 + 1.00 × 2) / 20 = 0.81. Beside accuracy 0.85, the weak class is hidden again.", null]];

test('the further inputs replay what the Python solution does, and their captions and drawn lines state their own counts and scores', () => {
  assert.equal(alternates.length, 2);
  for (const run of alternates) assert.deepEqual(run.trace, run.stored, `${run.label} replays its stored trace`);
  const runs = [lessonRun, ...alternates];
  assert.deepEqual(runs.map((run) => run.timeline.beats.map((beat) => [beat.caption, beat.captionLate ?? null])), CAPTIONS);
  assert.deepEqual(CAPTIONS[0], PUBLISHED, 'the lesson\'s own captions are word for word as published');
  for (const run of runs) {
    const r = readTickets(run.data);
    const caption = (kind, label) => beatIn(run, kind, label).caption;
    const supports = r.classes.map((c) => `${c.support} ${c.label}`);
    assert.equal(caption('intro'), `${r.n} support tickets, each with its gold label above and the router's answer below: ${supports[0]}, ${supports[1]}, and ${supports[2]}.`);
    assert.equal(beatIn(run, 'intro').captionLate, `What shipped: one number, accuracy ${two(r.accuracy)}. It does not say which tickets went to the wrong queue.`);
    assert.equal(caption('tally'), `Count every (gold, predicted) pair: the cell in the gold label's row and the answer's column goes up by one. ${r.n} tickets, ${r.n} counts.`);
    assert.equal(caption('diagonal'), `The diagonal holds the right answers: ${r.classes.map((c) => c.correct).join(' + ')} = ${r.correct} of ${r.n}. That is accuracy, ${two(r.accuracy)}.`);
    for (const c of r.classes) {
      assert.equal(caption('class', c.label), `${c.label}: its row is the ${c.support} gold tickets, ${c.correct} right, so recall is ${two(c.recall)}. Its column is the ${c.claimed} the router called ${c.label}, ${c.correct} right, so precision is ${two(c.precision)}. F1 ${two(c.f1)}.`);
    }
    const weakest = r.classes.reduce((a, b) => (b.f1 < a.f1 ? b : a));
    assert.equal(caption('macro'), `Macro F1 is the plain average of the 3: (${r.classes.map((c) => two(c.f1)).join(' + ')}) / 3 = ${two(r.macro)}. The ${weakest.label} class, ${weakest.support} tickets, weighs as much as ${r.labels[0]} with ${r.classes[0].support}.`);
    assert.equal(caption('baseline'), `A router that answers ${r.labels[0]} to everything: accuracy ${two(r.baseAccuracy)}, only ${two(r.accuracy - r.baseAccuracy)} below. Macro F1 ${two(r.baseMacro)}: 2 classes are never predicted, and a share of nothing counts as zero.`);
    assert.equal(caption('practice'), `Practice variation: weight each F1 by its support: (${r.classes.map((c) => `${two(c.f1)} × ${c.support}`).join(' + ')}) / ${r.n} = ${two(r.weighted)}. Beside accuracy ${two(r.accuracy)}, the weak class is hidden again.`);
    // The finished picture draws the same numbers: a line of scores per class, and the four summary lines.
    const end = drawnFor(run, run.timeline.duration).texts;
    r.classes.forEach((c, index) => {
      const at = (x) => end.find((item) => near(item.x, x) && near(item.y, MY + 20 + index * 28))?.text;
      assert.deepEqual([TABLE_X, ...COLUMNS.slice(1).map((x) => TABLE_X + x)].map(at), [c.label, two(c.precision), two(c.recall), two(c.f1), String(c.support)], `${run.label}: ${c.label}'s line of scores`);
    });
    for (const line of [`accuracy     ${r.correct} / ${r.n} = ${two(r.accuracy)}`, `macro F1     (${r.classes.map((c) => two(c.f1)).join(' + ')}) / 3 = ${two(r.macro)}`,
      `always ${r.labels[0]}: accuracy ${two(r.baseAccuracy)}, macro F1 ${two(r.baseMacro)}`, `weighted F1  ${two(r.weighted)} (practice): close to accuracy again`]) {
      assert.ok(end.some((item) => item.text === line && near(item.alpha, 1)), `${run.label}: "${line}" is drawn`);
    }
  }
  // What the further inputs show that the lesson's own cannot. In the lesson every wrong answer is billing, billing's
  // recall is 1.00, and the weakest class fails on recall. The first further input's weakest class fails on precision;
  // in the second the largest class loses recall but keeps a precision of 1.00, and the two small classes are confused
  // both ways. Both send tickets to the wrong queue outside the first class's column.
  const offFirst = (run) => run.data.labels.reduce((sum, row) => sum + run.data.labels.slice(1).reduce((s, column) => s + (row === column ? 0 : run.trace.router.matrix[row][column]), 0), 0);
  assert.deepEqual(runs.map(offFirst), [0, 3, 4]);
  const weakestOf = (run) => readTickets(run.data).classes.reduce((a, b) => (b.f1 < a.f1 ? b : a));
  assert.deepEqual(runs.map((run) => [weakestOf(run).label, weakestOf(run).precision < weakestOf(run).recall]), [['outage', false], ['account', true], ['refund', false]]);
  assert.deepEqual(runs.map((run) => { const first = readTickets(run.data).classes[0]; return [first.precision === 1, first.recall === 1]; }), [[false, true], [false, false], [true, false]]);
  const third = alternates[1].trace.router.matrix;
  assert.ok(third.refund.damaged > 0 && third.damaged.refund > 0, 'refund and damaged are confused both ways');
});

test('each further input: the captions refuse what they cannot state truthfully, and the canvas what it has no room for', () => {
  const [account, delivery] = alternates;
  const broken = (run, change) => { const copy = structuredClone(run.trace); change(copy); return () => buildTimeline(copy); };
  // A class renamed everywhere the trace names it.
  const renamed = (run, from, to) => () => {
    const copy = structuredClone(run.trace);
    const swap = (label) => (label === from ? to : label);
    const rekey = (object) => Object.fromEntries(Object.entries(object).map(([label, value]) => [swap(label), value]));
    copy.labels = copy.labels.map(swap);
    copy.pairs = copy.pairs.map((pair) => pair.map(swap));
    for (const side of [copy.router, copy.baseline]) {
      side.classes = rekey(side.classes);
      side.matrix = rekey(Object.fromEntries(Object.entries(side.matrix).map(([row, cells]) => [row, rekey(cells)])));
    }
    return buildTimeline(copy);
  };
  assert.throws(broken(account, (copy) => { copy.labels.push('refunds'); }), /4 classes; the matrix, the score table and the key have room for three/);
  assert.throws(broken(account, (copy) => { copy.labels.pop(); }), /2 classes; the matrix, the score table and the key have room for three/);
  assert.throws(renamed(delivery, 'refund', 'refund-reviews'), /the class name "refund-reviews" runs past the key's 13 characters/);
  assert.doesNotThrow(renamed(delivery, 'refund', 'refund-review'), 'a name of 13 characters fits the key');
  assert.throws(broken(account, (copy) => { copy.n = 21; }), /21 tickets; the strip has room for 20 before the key/);
  assert.throws(broken(delivery, (copy) => { copy.router.classes.damaged.support = 1; }), /damaged has 1 gold ticket; its caption counts the gold tickets in the plural/);
  assert.throws(broken(account, (copy) => { copy.router.classes.outage.claimed = 0; }), /the router never answers outage/);
  assert.throws(broken(delivery, (copy) => { copy.router.classes.refund.support = 12; }), /the baseline always answers delivery, which must be the largest class/);
  assert.throws(broken(delivery, (copy) => { copy.router.classes.damaged.support = 11; }), /the baseline always answers delivery, which must be the largest class/);
  assert.throws(broken(account, (copy) => { copy.router.correct = 19; }), /1 of 20 tickets in the wrong queue; the intro outlines two to six/);
  assert.throws(broken(account, (copy) => { copy.router.correct = 13; }), /7 of 20 tickets in the wrong queue/);
  assert.doesNotThrow(broken(account, (copy) => { copy.router.correct = 14; }), 'six outlines still close in during the intro');
  assert.throws(broken(delivery, (copy) => { copy.router.classes.damaged.f1 = copy.router.classes.refund.f1; }), /one weakest class, smaller than the largest/);
  assert.throws(broken(account, (copy) => { copy.router.classes.billing.f1 = 0.1; }), /one weakest class, smaller than the largest/);
  assert.throws(broken(account, (copy) => { copy.baseline.accuracy = 0.59; }), /the router's accuracy is 0.21 above the baseline's/);
  assert.doesNotThrow(broken(account, (copy) => { copy.baseline.accuracy = 0.6; }), '0.20 above is still only a little');
  assert.throws(broken(account, (copy) => { copy.baseline.accuracy = 0.8; }), /the router's accuracy is 0.00 above the baseline's/);
  assert.throws(broken(delivery, (copy) => { copy.router.macroF1 = 0.736; }), /macro F1 0.74 is not under accuracy 0.78 by 0.05/);
  assert.doesNotThrow(broken(delivery, (copy) => { copy.router.macroF1 = 0.727778; }), '0.05 under accuracy still shows the weak class');
  assert.throws(broken(account, (copy) => { copy.router.weightedF1 = 0.856; }), /weighted F1 0.86 is more than 0.05 from accuracy 0.80/);
  assert.doesNotThrow(broken(account, (copy) => { copy.router.weightedF1 = 0.85; }), '0.05 from accuracy is still close');
  for (const run of [lessonRun, ...alternates]) assert.doesNotThrow(() => buildTimeline(structuredClone(run.trace)), `${run.label} as it is`);
});

test('each further input: its timeline is a reading pace, and the tally counts one ticket at a time into the cell of its pair, ending on the real matrix', () => {
  for (const run of alternates) {
    const line = run.timeline;
    const { labels, gold, router } = run.data;
    assert.ok(line.duration >= 25 && line.duration <= 45, `${run.label}: duration ${line.duration}`);
    for (let index = 1; index < line.markers.length; index += 1) assert.ok(line.markers[index] > line.markers[index - 1]);
    for (const beat of line.beats) assert.ok(beat.duration >= 1, `${run.label}: ${beat.kind} lasts ${beat.duration} seconds`);
    assert.deepEqual(line.beats.map((beat) => (beat.label ? `${beat.kind}:${beat.label}` : beat.kind)), ['intro', 'tally', 'diagonal', ...labels.map((label) => `class:${label}`), 'macro', 'baseline', 'practice']);
    const tally = beatIn(run, 'tally');
    let previous = 0;
    for (const t of momentsIn(tally)) {
      const now = sceneFor(run, t);
      assert.ok(now.tallied >= previous && now.tallied - previous <= 1, `${run.label}: one ticket at a time`);
      for (const row of labels) {
        for (const column of labels) {
          const counted = gold.slice(0, now.tallied).filter((truth, index) => truth === row && router[index] === column).length;
          assert.equal(now.matrix[row][column], counted, `${run.label}: the cell (${row}, ${column}) holds the first ${now.tallied} tickets`);
        }
      }
      if (now.flash) assert.deepEqual([now.flash.row, now.flash.column], run.trace.pairs[now.tallied - 1], `${run.label}: the cell of the newest pair flashes`);
      previous = now.tallied;
    }
    assert.equal(previous, run.trace.n);
    assert.deepEqual(sceneFor(run, tally.start + tally.duration + 0.01).matrix, run.trace.router.matrix);
  }
});

test("each further input: the strip's tickets drop in from left to right, and red outlines close in on exactly the tickets sent to the wrong queue, one after another", () => {
  for (const run of alternates) {
    const misrouted = misroutedOf(run);
    assert.equal(misrouted.length, 4, `${run.label}: four tickets in the wrong queue`);
    const firsts = [];
    const outlineFirsts = [];
    run.trace.pairs.forEach(([truth, guess], index) => {
      const x = STRIP_X + index * STRIP_PITCH;
      const ys = [];
      const widths = [];
      let first = null;
      let outlined = null;
      for (const t of momentsIn(beatIn(run, 'intro'))) {
        const drawn = drawnFor(run, t);
        const goldSquare = drawn.rects.find((item) => item.alpha > 0 && item.w === STRIP_W && near(item.x, x) && item.color === classColor(run, truth) && item.y <= GOLD_Y + 1e-9 && item.y >= GOLD_Y - DROP - 1e-9);
        if (goldSquare) { ys.push(goldSquare.y); first ??= t; }
        const guessSquare = drawn.rects.find((item) => item.alpha > 0 && item.w === STRIP_W && near(item.x, x) && near(item.y - (goldSquare ? goldSquare.y : NaN), GUESS_Y - GOLD_Y));
        if (goldSquare) assert.equal(guessSquare && guessSquare.color, classColor(run, guess), `${run.label}: ticket ${index}'s lower square is the router's answer`);
        const outline = drawn.strokes.find((item) => item.color === COLOR.red && item.alpha > 0 && near(item.x + item.w / 2, x + STRIP_W / 2));
        if (outline) { widths.push(outline.w); outlined ??= t; }
      }
      rising(ys, `${run.label}: ticket ${index}`);
      assert.ok(distinct(ys) >= 5 && near(ys[ys.length - 1], GOLD_Y), `${run.label}: ticket ${index} is seen dropping into the strip`);
      firsts.push(first);
      if (misrouted.includes(index)) {
        rising(widths.map((w) => -w), `${run.label}: the outline of ticket ${index}`);
        assert.ok(distinct(widths) >= 5 && near(widths[0], STRIP_W + 4 + 2 * CLOSE_IN, 0.5) && near(widths[widths.length - 1], STRIP_W + 4), `${run.label}: the outline is seen closing in on ticket ${index}, where ${truth} was answered ${guess}`);
        assert.ok(outlined > first, `${run.label}: the outline comes after its ticket`);
        outlineFirsts.push(outlined);
      } else assert.equal(widths.length, 0, `${run.label}: ticket ${index}, answered right, is never outlined`);
    });
    rising(firsts, `${run.label}: the order the tickets drop in`);
    outlineFirsts.forEach((first, k) => k === 0 || assert.ok(first > outlineFirsts[k - 1], `${run.label}: the outlines close in one after another`));
  }
});

test('each further input: in the tally each ticket flies straight from the strip into the cell of its pair, and lands as its count goes up', () => {
  for (const run of alternates) {
    const tally = beatIn(run, 'tally');
    const shares = run.trace.pairs.map(() => []);
    let before = null;
    for (const t of momentsIn(tally)) {
      const now = sceneFor(run, t);
      const local = t - tally.start;
      const drawn = drawnFor(run, t);
      const lowers = drawn.rects.filter((item) => item.w === STRIP_W && item.h === STRIP_H && item.alpha === 1);
      const tokens = lowers.filter((item) => item.y > GOLD_Y + 1e-9 && lowers.some((other) => near(other.x, item.x) && near(other.y, item.y + GUESS_Y - GOLD_Y)));
      const inFlight = run.trace.pairs.map((pair, index) => index).filter((index) => now.tallied <= index && local > 0.4 + 0.2 * index - FLY + 1e-9);
      assert.equal(tokens.length, inFlight.length, `${run.label}: the tickets in flight at ${local.toFixed(2)}`);
      for (const token of tokens) {
        const index = inFlight.find((candidate) => {
          const { from, to } = tokenPath(run.data.labels, candidate, run.trace.pairs[candidate]);
          const share = (token.y - from.y) / (to.y - from.y);
          return near(token.x, from.x + (to.x - from.x) * share, 1e-6) && token.color === classColor(run, run.trace.pairs[candidate][0]);
        });
        assert.notEqual(index, undefined, `${run.label}: a ticket in flight keeps to its straight way (${local.toFixed(2)})`);
        const { from, to } = tokenPath(run.data.labels, index, run.trace.pairs[index]);
        const lower = lowers.find((other) => near(other.x, token.x) && near(other.y, token.y + GUESS_Y - GOLD_Y));
        assert.equal(lower.color, classColor(run, run.trace.pairs[index][1]), `${run.label}: the lower square is the router's answer`);
        shares[index].push((token.y - from.y) / (to.y - from.y));
      }
      if (before && now.tallied > before.tallied) {
        const landed = now.tallied - 1;
        assert.ok(shares[landed].length && shares[landed][shares[landed].length - 1] > 0.85, `${run.label}: ticket ${landed} has arrived when its count goes up`);
      }
      before = now;
    }
    shares.forEach((seen, index) => {
      rising(seen, `${run.label}: ticket ${index}`);
      assert.ok(distinct(seen) >= 5 && seen[0] < 0.2, `${run.label}: ticket ${index} is seen flying into the cell of (${run.trace.pairs[index].join(', ')})`);
    });
  }
  // Read off the grid, not off tokenPath: every flight, the lesson's too, ends in the middle of the cell in its gold
  // label's row and its answer's column, and starts at its own place in the strip.
  for (const run of [lessonRun, ...alternates]) {
    run.trace.pairs.forEach(([truth, guess], index) => {
      const { from, to } = tokenPath(run.data.labels, index, [truth, guess]);
      const r = run.data.labels.indexOf(truth);
      const c = run.data.labels.indexOf(guess);
      assert.ok(near(from.x, STRIP_X + index * STRIP_PITCH) && near(from.y, GOLD_Y), `${run.label}: ticket ${index} leaves its place in the strip`);
      assert.ok(near(to.x + STRIP_W / 2, MX + c * CELL_W + CELL_W / 2) && near(to.y + (GUESS_Y + STRIP_H - GOLD_Y) / 2, MY + r * CELL_H + CELL_H / 2), `${run.label}: ticket ${index} lands in the middle of the cell (${truth}, ${guess})`);
    });
  }
});

test('each further input: the diagonal turns green from the middle of each cell, one cell after another, and its accuracy drops in beside it', () => {
  for (const run of alternates) {
    const r = readTickets(run.data);
    const firsts = [];
    run.data.labels.forEach((label, index) => {
      const widths = [];
      let first = null;
      for (const t of momentsIn(beatIn(run, 'diagonal'))) {
        const fill = drawnFor(run, t).rects.find((item) => item.color === COLOR.green && item.alpha > 0 && item.alpha < 1 && near(item.x + item.w / 2, MX + index * CELL_W + CELL_W / 2) && near(item.y + item.h / 2, MY + index * CELL_H + CELL_H / 2));
        if (fill) { widths.push(fill.w); first ??= t; assert.ok(near(fill.h / fill.w, CELL_H / CELL_W, 1e-6), `${run.label}: it grows evenly`); }
      }
      rising(widths, `${run.label}: the green of ${label}`);
      assert.ok(distinct(widths) >= 5 && near(widths[widths.length - 1], CELL_W), `${run.label}: the green of ${label} is seen growing to fill its cell`);
      firsts.push(first);
    });
    assert.ok(firsts[0] < firsts[1] && firsts[1] < firsts[2], `${run.label}: from the top left to the bottom right`);
    const ys = [];
    for (const t of momentsIn(beatIn(run, 'diagonal'))) {
      const item = drawnFor(run, t).texts.find((each) => each.alpha > 0 && each.text === `accuracy     ${r.correct} / ${r.n} = ${two(r.accuracy)}`);
      if (item) ys.push(item.y);
    }
    rising(ys, `${run.label}: the accuracy line`);
    assert.ok(distinct(ys) >= 5, `${run.label}: accuracy drops into place`);
  }
});

test('each further input: each class lights its row from the left, then its column from the top, and then its line of scores drops in', () => {
  for (const run of alternates) {
    run.data.labels.forEach((label, index) => {
      const widths = [];
      const heights = [];
      const ys = [];
      let rowFull = Infinity;
      let columnStart = Infinity;
      for (const t of momentsIn(beatIn(run, 'class', label))) {
        const drawn = drawnFor(run, t);
        const row = drawn.rects.find((item) => item.color === COLOR.blue && near(item.alpha, 0.16));
        const column = drawn.rects.find((item) => item.color === COLOR.amber && near(item.alpha, 0.18));
        if (row) { assert.ok(near(row.x, MX) && near(row.y, MY + index * CELL_H), `${run.label}: the row of ${label}`); widths.push(row.w); if (near(row.w, 3 * CELL_W)) rowFull = Math.min(rowFull, t); }
        if (column) { assert.ok(near(column.x, MX + index * CELL_W) && near(column.y, MY), `${run.label}: the column of ${label}`); heights.push(column.h); columnStart = Math.min(columnStart, t); }
        const line = drawn.texts.find((item) => item.text === label && near(item.x, TABLE_X) && item.alpha > 0 && item.font.startsWith('12px'));
        if (line) ys.push(line.y);
      }
      rising(widths, `${run.label}: ${label}'s row`);
      rising(heights, `${run.label}: ${label}'s column`);
      assert.ok(distinct(widths) >= 5 && near(widths[widths.length - 1], 3 * CELL_W), `${run.label}: ${label}'s row is seen lighting from the left`);
      assert.ok(distinct(heights) >= 5 && near(heights[heights.length - 1], 3 * CELL_H), `${run.label}: ${label}'s column is seen lighting from the top`);
      assert.ok(columnStart > rowFull, `${run.label}: the column lights after the whole row`);
      rising(ys, `${run.label}: ${label}'s scores`);
      assert.ok(distinct(ys) >= 5 && near(ys[ys.length - 1], MY + 20 + index * 28), `${run.label}: ${label}'s scores drop into place`);
    });
  }
});

test('each further input: while its three F1 scores are averaged an outline closes in on them, the macro line drops in, and the outline is gone before the step ends', () => {
  for (const run of alternates) {
    const macro = beatIn(run, 'macro');
    const widths = [];
    const ys = [];
    for (const t of momentsIn(macro)) {
      const drawn = drawnFor(run, t);
      const outline = drawn.strokes.find((item) => item.color === COLOR.ink && item.alpha > 0);
      if (outline) {
        assert.ok(near(outline.x + outline.w / 2, BRACKET.x + BRACKET.w / 2) && near(outline.y + outline.h / 2, BRACKET.y + BRACKET.h / 2), `${run.label}: the outline stays around the F1 scores`);
        widths.push(outline.w);
      }
      const line = drawn.texts.find((item) => item.alpha > 0 && item.text.startsWith('macro F1'));
      if (line) ys.push(line.y);
    }
    rising(widths.map((w) => -w), `${run.label}: the outline`);
    assert.ok(distinct(widths) >= 5 && near(widths[widths.length - 1], BRACKET.w), `${run.label}: the outline is seen closing in`);
    const f1s = drawnFor(run, macro.start + 1.2).texts.filter((item) => near(item.x, TABLE_X + COLUMNS[3]) && /^\d\.\d\d$/.test(item.text));
    assert.deepEqual(f1s.map((item) => item.text), readTickets(run.data).classes.map((c) => two(c.f1)), `${run.label}: its three F1 scores`);
    for (const item of f1s) assert.ok(item.x - 4 * 7.2 > BRACKET.x && item.x < BRACKET.x + BRACKET.w && item.y > BRACKET.y + 10 && item.y < BRACKET.y + BRACKET.h, `${run.label}: ${item.text} is inside the outline`);
    assert.equal(drawnFor(run, macro.start + macro.duration - 0.01).strokes.filter((item) => item.color === COLOR.ink).length, 0, `${run.label}: the outline is gone before the step ends`);
    rising(ys, `${run.label}: the macro line`);
    assert.ok(distinct(ys) >= 5, `${run.label}: the macro line drops into place`);
  }
});

test('each further input: for the router that always answers its first class, the counts outside that column slide along their rows into it together, and back out for the practice', () => {
  for (const run of alternates) {
    const { labels } = run.data;
    const centers = centersOf(run);
    const moving = labels.flatMap((row, r) => labels.map((column, c) => ({ row, r, c, count: run.trace.router.matrix[row][column] }))).filter((cell) => cell.c > 0 && cell.count > 0);
    assert.ok(moving.some((cell) => cell.r === 0), `${run.label}: a count slides in the first class's own row, which the lesson's never does`);
    assert.ok(labels.some((row, r) => moving.filter((cell) => cell.r === r).length === 2), `${run.label}: two counts slide along one row`);
    for (const [kind, direction] of [['baseline', -1], ['practice', 1]]) {
      const tracks = moving.map(() => []);
      for (const t of momentsIn(beatIn(run, kind))) {
        const drawn = drawnFor(run, t);
        labels.forEach((row, r) => {
          const cells = moving.filter((cell) => cell.r === r);
          const sliding = drawn.texts.filter((item) => item.font.startsWith('17px') && near(item.y, MY + r * CELL_H + CELL_H / 2 + 6) && !centers.some((x) => near(item.x, x))).sort((a, b) => a.x - b.x);
          if (!sliding.length) return;
          assert.equal(sliding.length, cells.length, `${run.label}: every count outside the first column of ${row}'s row slides at once`);
          // Ordered by column, each count keeps the same share of its way to the first column as the others in its row.
          const shares = cells.map((cell, k) => (sliding[k].x - centers[0]) / (centers[cell.c] - centers[0]));
          cells.forEach((cell, k) => {
            assert.equal(sliding[k].text, String(cell.count));
            assert.equal(sliding[k].color, cell.r === cell.c ? COLOR.green : COLOR.red, `${run.label}: a right answer slides green and a wrong queue red`);
            assert.ok(near(shares[k], shares[0], 1e-9) && shares[k] > 0 && shares[k] < 1, `${run.label}: ${row}'s counts slide together`);
            tracks[moving.indexOf(cell)].push(sliding[k].x);
          });
        });
      }
      moving.forEach((cell, k) => {
        rising(tracks[k].map((x) => direction * x), `${run.label}: ${cell.row}'s ${cell.count} in the ${kind} step`);
        assert.ok(distinct(tracks[k]) >= 5, `${run.label}: ${cell.row}'s ${cell.count} from column ${cell.c} is seen sliding`);
      });
    }
    // At rest between them, the matrix is the baseline's: every ticket in the first column, under its own heading.
    const baselineEnd = beatIn(run, 'baseline');
    const atRest = drawnFor(run, baselineEnd.start + baselineEnd.duration - 0.01);
    assert.ok(atRest.texts.some((item) => item.text === `a router that always answers ${labels[0]}`), `${run.label}: the heading names the baseline`);
    assert.deepEqual(sceneFor(run, baselineEnd.start + baselineEnd.duration - 0.01).matrix, run.trace.baseline.matrix);
    assert.ok(labels.every((row) => run.trace.baseline.matrix[row][labels[0]] === readTickets(run.data).classes[labels.indexOf(row)].support));
    assert.deepEqual(sceneFor(run, run.timeline.duration).matrix, run.trace.router.matrix, `${run.label}: the practice brings the router back`);
    assert.ok(drawnFor(run, run.timeline.duration).texts.some((item) => item.text === 'the router’s answer'));
  }
});

test('each further input: the baseline line and the weighted line drop into place', () => {
  for (const run of alternates) {
    const r = readTickets(run.data);
    for (const [kind, prefix] of [['baseline', `always ${r.labels[0]}: accuracy ${two(r.baseAccuracy)}`], ['practice', `weighted F1  ${two(r.weighted)}`]]) {
      const ys = [];
      for (const t of momentsIn(beatIn(run, kind))) {
        const item = drawnFor(run, t).texts.find((each) => each.alpha > 0 && each.text.startsWith(prefix));
        if (item) ys.push(item.y);
      }
      rising(ys, `${run.label}: ${prefix}`);
      assert.ok(distinct(ys) >= 5, `${run.label}: "${prefix}" drops into place`);
    }
  }
});

test('each further input: every sampled moment is consistent: its tickets, counts that only grow during the tally, alphas in range, and a bare context draws it', () => {
  for (const run of alternates) {
    const calls = new Set();
    const bare = new Proxy({}, {
      get: (target, key) => (key === 'canvas' ? { width: W, height: H } : () => { calls.add(String(key)); return undefined; }),
      set: () => true,
    });
    const tallyEnd = beatIn(run, 'tally').start + beatIn(run, 'tally').duration;
    let previous = -1;
    for (let t = 0; t <= run.timeline.duration; t += 0.2) {
      const at = sceneFor(run, t);
      assert.ok(at.caption.length > 20, `${run.label}: caption at ${t}`);
      assert.equal(at.pairs.length, run.trace.n);
      const total = run.data.labels.reduce((sum, row) => sum + run.data.labels.reduce((s, column) => s + at.matrix[row][column], 0), 0);
      if (t < tallyEnd) { assert.ok(at.tallied >= previous, `${run.label}: counts only grow at ${t}`); previous = at.tallied; assert.equal(total, at.tallied); } else assert.equal(total, run.trace.n);
      for (const value of [at.fade, at.diagonal, at.bracket, at.slide, ...at.strip.flatMap((item) => [item.appear, item.outline]), ...at.lines.map((line) => line.alpha), ...Object.values(at.summary)]) {
        assert.ok(value >= 0 && value <= 1, `${run.label}: a share in range at ${t}`);
      }
      drawScene(bare, at);
    }
    for (const needed of ['fillRect', 'fillText', 'strokeRect', 'fill', 'beginPath']) assert.ok(calls.has(needed), `${run.label}: ${needed}`);
  }
});

// ---------------------------------------------------------------- layout
const boxOf = (item) => {
  const size = Number(/(\d+(?:\.\d+)?)px/.exec(item.font)[1]);
  const w = 0.6 * size * item.text.length;
  const x0 = item.align === 'center' ? item.x - w / 2 : item.align === 'right' ? item.x - w : item.x;
  return [x0, item.y - 0.78 * size, x0 + w, item.y + 0.22 * size];
};
const meets = (a, b) => Math.min(a[2], b[2]) > Math.max(a[0], b[0]) && Math.min(a[3], b[3]) > Math.max(a[1], b[1]);
const outside = (box) => box[0] < 0 || box[1] < 0 || box[2] > W || box[3] > H;
// One frame by the site's every-frame audit (scripts/qa/lesson-text-frames.mjs): a text of alpha 0.3 or more past an
// edge, or two of alpha 0.6 or more sharing a quarter of the smaller one's box.
const crowdedIn = (drawn) => {
  const texts = drawn.texts.filter((item) => item.text.trim()).map((item) => ({ item, box: boxOf(item) }));
  const out = texts.filter(({ item, box }) => item.alpha >= 0.3 && outside(box)).map(({ item }) => `"${item.text}" leaves the canvas`);
  const solid = texts.filter(({ item }) => item.alpha >= 0.6);
  solid.forEach(({ item, box }, i) => solid.slice(i + 1).forEach((other) => {
    const w = Math.min(box[2], other.box[2]) - Math.max(box[0], other.box[0]);
    const h = Math.min(box[3], other.box[3]) - Math.max(box[1], other.box[1]);
    const smaller = Math.min((box[2] - box[0]) * (box[3] - box[1]), (other.box[2] - other.box[0]) * (other.box[3] - other.box[1]));
    if (w > 0 && h > 0 && (w * h) / smaller >= 0.25) out.push(`"${item.text}" overlaps "${other.item.text}"`);
  }));
  return out;
};
// Each finding of a whole input by the site's rule, with the tenths of a second it is seen and whether a reader rests on
// it (the start of a step, the finished picture), and the moments it is seen.
const findingsIn = (run) => {
  const resting = new Set([...run.timeline.markers, run.timeline.duration]);
  const times = [...resting];
  for (let t = 0; t < run.timeline.duration; t += 0.1) times.push(t);
  const seen = new Map();
  for (const t of times) {
    for (const finding of crowdedIn(drawnFor(run, t))) {
      const entry = seen.get(finding) || { frames: 0, resting: false, at: [] };
      entry.frames += 1;
      entry.resting = entry.resting || resting.has(t);
      entry.at.push(t);
      seen.set(finding, entry);
    }
  }
  return seen;
};
// By the site's rule a text past an edge counts at once, and an overlap once it adds up to a second and a half of
// tenths or is there on a frame a reader rests on.
const lastingIn = (run) => [...findingsIn(run)].filter(([finding, entry]) => finding.endsWith('leaves the canvas') || entry.frames * 0.1 >= 1.5 || entry.resting).map(([finding]) => finding);
// On the frames a reader rests on, strictly: any visible text past an edge, and any two visible texts that meet at all.
const strictIn = (drawn) => {
  const texts = drawn.texts.filter((item) => item.alpha > 0 && item.text.trim()).map((item) => ({ item, box: boxOf(item) }));
  const out = texts.filter(({ box }) => outside(box)).map(({ item }) => `"${item.text}" leaves the canvas`);
  texts.forEach(({ item, box }, i) => texts.slice(i + 1).forEach((other) => { if (meets(box, other.box)) out.push(`"${item.text}" meets "${other.item.text}"`); }));
  return out;
};
const restingOf = (run) => [...new Set([...run.timeline.beats.flatMap((beat) => [beat.start, beat.start + beat.duration - 0.01]), run.timeline.duration])];

test('the layout detectors, pointed at the lesson\'s own frames, find nothing lasting and nothing touching at rest, and do fire where texts meet', () => {
  const own = findingsIn(lessonRun);
  assert.deepEqual(lastingIn(lessonRun), []);
  for (const t of restingOf(lessonRun)) assert.deepEqual(strictIn(drawnFor(lessonRun, t)), [], `at ${t.toFixed(2)}`);
  // Positive control in motion: for the router that always answers billing, the counts that slide into the billing
  // column, and back out for the practice, pass over the numbers fading out and in there, so the site's rule sees them
  // cross; none lasts.
  const sliding = (t) => ['baseline', 'practice'].some((kind) => { const beat = beatIn(lessonRun, kind); return t >= beat.start && t < beat.start + beat.duration; });
  assert.ok(own.size >= 2, `counts are seen crossing ${own.size} times`);
  assert.ok([...own.keys()].every((finding) => /^"\d+" overlaps "\d+"$/.test(finding)), 'every one of them a pair of counts');
  assert.ok([...own.values()].every((entry) => entry.frames * 0.1 < 1.5 && !entry.resting && entry.at.every(sliding)), 'all brief, and all while counts slide');
  // And on a solid picture: a copy of the key's "wrong queue" drawn 2 px to the right overlaps it by the site's rule,
  // and one drawn at the right edge leaves the canvas.
  const finished = drawnFor(lessonRun, lessonRun.timeline.duration);
  assert.deepEqual(crowdedIn(finished), []);
  const label = finished.texts.find((item) => item.text === 'wrong queue');
  assert.deepEqual(crowdedIn({ texts: [...finished.texts, { ...label, x: label.x + 2 }] }), ['"wrong queue" overlaps "wrong queue"']);
  assert.deepEqual(crowdedIn({ texts: [...finished.texts, { ...label, x: W - 5 }] }), ['"wrong queue" leaves the canvas']);
});

test('each further input: every text stays on the canvas and apart from the others, by the site\'s rule in motion and strictly at rest', () => {
  for (const run of alternates) {
    assert.deepEqual(lastingIn(run), [], `${run.label}: nothing lasting by the site's rule`);
    for (const t of restingOf(run)) assert.deepEqual(strictIn(drawnFor(run, t)), [], `${run.label}: nothing touching at ${t.toFixed(2)}`);
  }
});
