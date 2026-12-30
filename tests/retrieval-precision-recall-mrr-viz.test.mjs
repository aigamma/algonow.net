// The lesson animation must replay the real metrics: its trace is compared
// with the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, precisionAtK, recallAtK, reciprocalRank, ndcgAtK, W, H } from '../scenarios/retrieval-precision-recall-mrr/visuals/retrievalMetricsModel.js';
import { KEYS, DROP, CLOSE_IN, BORDER_IN, COLOR, SLOT_X0, SLOT_STEP_X, SLOT_W, SLOT_H, ROW_Y, RX, RY, BASE, TOP, slotX, meanRingBox } from '../scenarios/retrieval-precision-recall-mrr/visuals/retrievalMetricsModel.js';
import { near, motionRecorder } from './helpers/lesson-motion.mjs';

const read = (relative) => JSON.parse(fs.readFileSync(new URL(relative, import.meta.url), 'utf8'));
const data = read('../scenarios/retrieval-precision-recall-mrr/python/fixtures/queries.json');
const expected = read('../scenarios/retrieval-precision-recall-mrr/python/fixtures/expected-trace.json');
const trace = buildTrace(data);
const timeline = buildTimeline(trace, data);
const kinds = timeline.beats.map((beat) => beat.kind);

test('the animation replays exactly the trace the Python functions produce', () => {
  assert.deepEqual(trace, expected);
  const ranked = ['a', 'b', 'c', 'd', 'e'];
  assert.equal(precisionAtK(ranked, ['b', 'e'], 3), 1 / 3);
  assert.equal(recallAtK(ranked, ['b', 'e'], 3), 1 / 2);
  assert.equal(reciprocalRank(ranked, ['b', 'e']), 1 / 2);
  assert.equal(reciprocalRank(ranked, ['z']), 0);
  assert.equal(ndcgAtK(ranked, ['a'], 3), 1);
  assert.throws(() => precisionAtK(ranked, ['a'], 0), /at least 1/);
  assert.throws(() => recallAtK(ranked, [], 3), /empty/);
});

test('the timeline is a reading pace and complete: no beat under a second, about half a minute in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 1, `${beat.kind} lasts ${beat.duration} seconds`);
  const rankingBeats = timeline.beats.filter((b) => b.kind === 'old' || b.kind === 'new');
  for (const beat of rankingBeats) assert.ok(beat.duration >= 2 && beat.duration <= 3, 'a brisk, steady beat per ranking');
  assert.equal(rankingBeats.length, data.queries.length * 2);
  assert.deepEqual(kinds.filter((kind) => kind !== 'old' && kind !== 'new'), ['intro', 'outro', 'practice-intro', 'practice']);
  assert.deepEqual(rankingBeats.map((b) => `${b.query}${b.kind}`), ['0old', '0new', '1old', '1new', '2old', '2new', '3old', '3new']);
});

test('captions state the measured numbers and the final scene holds the complete table', () => {
  const captions = timeline.beats.map((beat) => `${beat.caption} ${beat.captionLate || ''}`).join(' ');
  for (const phrase of ['felt better', 'q1 “how do I rotate an API key?”, old ranking: the relevant chunk c1 sits at position 3', 'RR 0.333 (first hit at position 3)',
    'q1 new ranking: the relevant chunk c1 sits at position 1', 'The same hit, 2 places earlier', 'relevant chunks c3 and c8 sit at positions 2 and 3', 'P@3 0.667 (2 of 3 results relevant)',
    '1 place later: a small regression', 'Nothing found by either model', 'MRR 0.458 against 0.625', 'finds the same relevant chunks and puts them earlier',
    'q2 old hits at positions 2 and 3 earn 0.631 and 0.500 of a possible 1.631, so 0.693', 'new hits at positions 1 and 2 earn 1.631, so 1.000', 'Means 0.548 old against 0.658 new']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  const end = sceneAt(timeline, trace, data, timeline.duration);
  assert.equal(end.table.rows.length, 8);
  assert.ok(end.table.rows.every((row) => row.alpha === 1));
  assert.equal(end.table.means.alpha, 1);
  assert.equal(end.table.ndcgAlpha, 1);
  assert.equal(end.discount.alpha, 1);
  assert.equal(end.query.id, 'q2', 'the practice shows the query with two relevant chunks');
  assert.deepEqual(end.discount.oldHits, [2, 3]);
  assert.deepEqual(end.discount.newHits, [1, 2]);
  assert.equal(end.rows.old.readout.fill, 1);
  assert.equal(end.finished, true);
});

test('each ranking beat reveals its own row: slots light in order, the readout fills, the table row appears', () => {
  for (const beat of timeline.beats.filter((b) => b.kind === 'old' || b.kind === 'new')) {
    const early = sceneAt(timeline, trace, data, beat.start + 0.05);
    const row = early.rows[beat.kind];
    assert.ok(row.slots.every((slot) => slot.lit === 0), `${beat.kind} ${beat.query} starts unlit`);
    assert.equal(row.readout.alpha, 0);
    const late = sceneAt(timeline, trace, data, beat.start + beat.duration - 0.01);
    const lateRow = late.rows[beat.kind];
    assert.ok(lateRow.slots.every((slot) => slot.lit === 1), 'every slot lit by the end of the beat');
    assert.equal(lateRow.readout.fill, 1);
    const record = expected.rankings[beat.kind].rows[beat.query];
    assert.equal(lateRow.readout.rr, record.rr);
    assert.equal(lateRow.slots.filter((slot) => slot.relevant).length, record.hit_positions.length);
    assert.equal(lateRow.firstHit, record.hit_positions[0] || null);
    const tableRow = late.table.rows.find((r) => r.current);
    assert.ok(tableRow && tableRow.alpha === 1 && tableRow.id === record.id && tableRow.key === beat.kind);
    if (beat.kind === 'new') assert.ok(late.rows.old.slots.every((slot) => slot.lit === 1), 'the old row stays fully shown under the new one');
  }
});

test('every sampled moment is consistent: alphas inside 0..1, the table only grows, captions present', () => {
  let revealed = 0;
  for (let t = 0; t <= timeline.duration; t += 0.25) {
    const scene = sceneAt(timeline, trace, data, t);
    assert.ok(scene.caption.length > 20, `caption at ${t}`);
    for (const key of ['old', 'new']) {
      assert.equal(scene.rows[key].slots.length, 5);
      for (const slot of scene.rows[key].slots) assert.ok(slot.lit >= 0 && slot.lit <= 1);
      assert.ok(scene.rows[key].readout.fill >= 0 && scene.rows[key].readout.fill <= 1);
    }
    const now = scene.table.rows.filter((row) => row.alpha === 1).length;
    assert.ok(now >= revealed, `table shrank at ${t}`);
    revealed = now;
    assert.ok(scene.table.means.alpha >= 0 && scene.table.means.alpha <= 1);
    assert.ok(scene.queryIndex >= 0 && scene.queryIndex < data.queries.length);
  }
});

test('drawScene runs against a bare 2D context at sampled moments', () => {
  const calls = new Set();
  const ctx = new Proxy({}, {
    get: (target, key) => (key === 'canvas' ? { width: W, height: H } : (...args) => { calls.add(String(key)); return undefined; }),
    set: () => true,
  });
  for (const t of [0, 1, 2, 3, 3.5, 4.5, 5.4, 6, 8, 10.2, 12, 15, 18, 20, 22.2, 24, 25.5, 27, 28.5, timeline.duration]) {
    drawScene(ctx, sceneAt(timeline, trace, data, t));
  }
  for (const needed of ['fillRect', 'fillText', 'stroke', 'fill', 'beginPath', 'setLineDash']) assert.ok(calls.has(needed), needed);
});

// ---------------------------------------------------------------- motion

const sceneAtTime = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatsOf = (kind) => timeline.beats.filter((beat) => beat.kind === kind);
// The recorder, with the canvas state that save and restore keep, and rounded rectangles recorded as rectangles.
const drawnAt = (seconds, run = null) => {      // the lesson's own input unless another is given
  const out = motionRecorder(W, H);
  const state = { globalAlpha: 1, fillStyle: '#000', strokeStyle: '#000', lineWidth: 1, font: '', textAlign: 'start' };
  const stack = [];
  const ctx = new Proxy(out.ctx, {
    get: (target, key) => {
      if (key === 'roundRect') return (x, y, w, h) => target.rect(x, y, w, h);
      if (key === 'save') return () => stack.push({ ...state });
      if (key === 'restore') return () => { const saved = stack.pop(); if (saved) for (const [name, value] of Object.entries(saved)) { state[name] = value; target[name] = value; } };
      return target[key];
    },
    set: (target, key, value) => { state[key] = value; target[key] = value; return true; },
  });
  drawScene(ctx, run ? sceneAt(run.timeline, run.trace, run.data, seconds) : sceneAtTime(seconds));
  return out;
};
const rising = (values, what) => values.forEach((value, step) => step === 0 || assert.ok(value >= values[step - 1] - 1e-9, `${what} only goes one way`));
const distinct = (values) => new Set(values.map((value) => value.toFixed(2))).size;
const momentsIn = (beat, from = 0) => { const out = []; for (let t = beat.start + from; t < beat.start + beat.duration - 1e-6; t += 0.02) out.push(t); return out; };
const firstIn = (beat, seen) => momentsIn(beat).find((t) => seen(t));
const dropsIn = (match, beat, what, rest) => {
  const ys = [];
  for (const t of momentsIn(beat)) {
    const item = drawnAt(t).texts.find((each) => match(each) && each.alpha > 0);
    if (item) ys.push(item.y);
  }
  rising(ys, what);
  assert.ok(distinct(ys) >= 4 && near(ys[0], rest - DROP, 1) && near(ys[ys.length - 1], rest), `${what} drops ${DROP} px into place`);
};
const closesIn = (beat, color, box, pad, what) => {
  const widths = [];
  for (const t of momentsIn(beat)) {
    const ringed = drawnAt(t).paths.find((item) => item.kind === 'stroke' && item.color === color && item.alpha > 0
      && near((item.box[0] + item.box[2]) / 2, box[0] + box[2] / 2, 1e-6) && near((item.box[1] + item.box[3]) / 2, box[1] + box[3] / 2, 1e-6));
    if (ringed) widths.push(ringed.box[2] - ringed.box[0]);
  }
  rising(widths.map((w) => -w), what);
  assert.ok(distinct(widths) >= 5 && near(widths[0], box[2] + 2 * pad, 0.6) && near(widths[widths.length - 1], box[2]), `${what} is seen closing in`);
  return widths;
};
const rankingBeats = timeline.beats.filter((beat) => beat.kind === 'old' || beat.kind === 'new');

test('the intro drops the slots into their rows one after another, the old row first, and the box of the judged results closes in', () => {
  const [beat] = beatsOf('intro');
  const firsts = [];
  for (const key of KEYS) {
    for (let position = 1; position <= 5; position += 1) {
      const x = slotX(position);
      const slotOf = (drawn) => drawn.paths.find((item) => item.kind === 'fill' && item.color === COLOR.panel && near(item.box[0], x) && near(item.box[2], x + SLOT_W)
        && item.box[1] > ROW_Y[key] - DROP - 1 && item.box[1] < ROW_Y[key] + 1 && item.alpha > 0);
      const tops = momentsIn(beat).map((t) => slotOf(drawnAt(t))).filter(Boolean).map((item) => item.box[1]);
      rising(tops, `the slot ${key} ${position}`);
      assert.ok(distinct(tops) >= 5 && near(tops[0], ROW_Y[key] - DROP, 1) && near(tops[tops.length - 1], ROW_Y[key]), `the slot ${key} ${position} drops into its row`);
      firsts.push(firstIn(beat, (t) => Boolean(slotOf(drawnAt(t)))));
    }
  }
  rising(firsts, 'one after another, the old row first');
  assert.equal(new Set(firsts.map((t) => t.toFixed(2))).size, 10);
  const inner = data.k * SLOT_STEP_X - (SLOT_STEP_X - SLOT_W) + 10;
  for (const key of KEYS) {
    closesIn(beat, COLOR.amber, [SLOT_X0 - 5, ROW_Y[key] - 5, inner, SLOT_H + 10], CLOSE_IN, `the judged box of the ${key} row`);
    dropsIn((item) => item.text === `top ${data.k} judged` && item.y > ROW_Y[key] - 9 - DROP - 1 && item.y < ROW_Y[key] - 9 + 1, beat, `its label`, ROW_Y[key] - 9);
  }
  const box = drawnAt(beat.start + beat.duration - 0.01).paths.filter((item) => item.kind === 'stroke' && item.color === COLOR.amber);
  assert.equal(box.length, 2, 'two judged boxes');
});

test('as a row lights, the bright border of its first hit closes in on it, and a row with no hit gets none', () => {
  for (const beat of rankingBeats) {
    const first = trace.rankings[beat.kind].rows[beat.query].hit_positions[0];
    const inRow = (item) => item.kind === 'stroke' && item.color === COLOR.ink && near(item.box[1] + item.box[3], 2 * ROW_Y[beat.kind] + SLOT_H, 1e-6);
    if (!first) {
      assert.ok(momentsIn(beat).every((t) => !drawnAt(t).paths.some(inRow)), `no bright border in ${beat.kind} ${beat.query}`);
      continue;
    }
    const widths = closesIn(beat, COLOR.ink, [slotX(first), ROW_Y[beat.kind], SLOT_W, SLOT_H], BORDER_IN, `the border of the first hit in ${beat.kind} ${beat.query}`);
    assert.ok(widths.length >= 10);
  }
});

test('in each new beat the relevant chunks travel from their old slots to their new ones on a straight way, landing on their lit slot', () => {
  const seen = [];
  for (const beat of beatsOf('new')) {
    const query = data.queries[beat.query];
    const moves = query.new.map((id, index) => ({ id, to: index + 1, from: query.old.indexOf(id) + 1 })).filter((move) => query.relevant.includes(move.id) && move.from >= 1);
    for (const move of moves) {
      const points = [];
      let last = null;
      for (const t of momentsIn(beat)) {
        const label = drawnAt(t).texts.find((item) => item.text === move.id && item.y > ROW_Y.old + 26 + 1e-6 && item.y < ROW_Y.new + 26 - 1e-6);
        if (label) { points.push([label.x - SLOT_W / 2, label.y - 26]); last = t; }
      }
      const [x0, y0, x1, y1] = [slotX(move.from), ROW_Y.old, slotX(move.to), ROW_Y.new];
      assert.ok(points.length >= 10 && distinct(points.map(([, y]) => y)) >= 8, `${move.id} is seen travelling`);
      rising(points.map(([, y]) => y), `${move.id} goes down to the new row`);
      rising(points.map(([x]) => (x1 >= x0 ? x : -x)), `${move.id} goes toward its new place`);
      for (const [x, y] of points) assert.ok(near((x - x0) * (y1 - y0), (y - y0) * (x1 - x0), 1e-6), `${move.id} keeps to the straight way`);
      const landed = sceneAtTime(last + 0.02);
      assert.equal(landed.rows.new.slots[move.to - 1].lit, 1, `${move.id} lands on its slot once it is lit`);
      assert.ok(!drawnAt(last + 0.02).texts.some((item) => item.text === move.id && item.y > ROW_Y.old + 26 + 1e-6 && item.y < ROW_Y.new + 26 - 1e-6), 'and is gone');
      seen.push(`${query.id} ${move.id} ${move.from} to ${move.to}`);
    }
  }
  assert.deepEqual(seen, ['q1 c1 3 to 1', 'q2 c3 2 to 1', 'q2 c8 3 to 2', 'q3 c5 1 to 2'], 'the same chunks, earlier for q1 and q2, later for q3, and nothing for q4');
});

test('each row of the table drops in as its ranking is scored', () => {
  rankingBeats.forEach((beat, order) => {
    const record = trace.rankings[beat.kind].rows[beat.query];
    dropsIn((item) => item.text === `${record.id} ${beat.kind}`, beat, `the row ${record.id} ${beat.kind}`, RY + 66 + order * 22);
  });
});

test('the outro drops in the means and the difference line, and a ring marks the two mean reciprocal ranks it compares', () => {
  const [beat] = beatsOf('outro');
  const dividerY = RY + 66 + rankingBeats.length * 22 - 6;
  dropsIn((item) => item.text === 'mean old', beat, 'the mean of the old ranking', dividerY + 22);
  dropsIn((item) => item.text === 'mean new', beat, 'the mean of the new ranking', dividerY + 44);
  dropsIn((item) => item.text.startsWith('new minus old: MRR'), beat, 'the difference line', dividerY + 78);
  const box = meanRingBox(sceneAtTime(beat.start));
  closesIn(beat, COLOR.amber, box, CLOSE_IN, 'the ring on the mean reciprocal ranks');
  assert.ok(!drawnAt(beat.start + beat.duration - 0.01).paths.some((item) => item.kind === 'stroke' && item.color === COLOR.amber && near(item.box[0], box[0])), 'it is gone before the step ends');
  const end = drawnAt(beat.start + beat.duration - 0.01);
  for (const value of [trace.rankings.old.means.mrr, trace.rankings.new.means.mrr]) {
    const text = end.texts.find((item) => item.text === value.toFixed(3) && near(item.x, RX + 228));
    assert.ok(text && box[0] < text.x - 33 && text.x < box[0] + box[2] && box[1] < text.y - 8 && text.y < box[1] + box[3], `the ring holds ${value.toFixed(3)}`);
  }
  assert.equal((trace.rankings.new.means.mrr - trace.rankings.old.means.mrr).toFixed(3), trace.delta.mrr.toFixed(3));
});

test('the discount bars grow from their base, each value riding the top of its bar', () => {
  const [beat] = beatsOf('practice-intro');
  const values = Array.from({ length: 5 }, (_, index) => 1 / Math.log2(index + 2));
  values.forEach((value, index) => {
    const x = SLOT_X0 + index * SLOT_STEP_X;
    const heights = [];
    for (const t of momentsIn(beat)) {
      const drawn = drawnAt(t);
      const bar = drawn.rects.find((item) => near(item.x, x) && near(item.w, SLOT_W) && near(item.y + item.h, BASE));
      if (!bar || bar.h <= 0) continue;
      const label = drawn.texts.find((item) => item.text === value.toFixed(3) && near(item.x, x + SLOT_W / 2));
      assert.ok(label && near(label.y, BASE - bar.h - 5, 1e-6), `${value.toFixed(3)} rides the top of its bar`);
      heights.push(bar.h);
    }
    rising(heights, `the bar of position ${index + 1}`);
    assert.ok(distinct(heights) >= 5 && near(heights[heights.length - 1], (BASE - TOP) * value), `the bar of position ${index + 1} grows to its discount`);
  });
});

test('the practice drops in the nDCG column, and each old hit travels to where the new ranking put the same chunk, earning more there', () => {
  const [beat] = beatsOf('practice');
  rankingBeats.forEach((ranking, order) => {
    const record = trace.rankings[ranking.kind].rows[ranking.query];
    dropsIn((item) => item.text === record.ndcg.toFixed(3) && near(item.x, RX + 284) && item.y > RY + 66 + order * 22 - DROP - 1 && item.y < RY + 66 + order * 22 + 1, beat, `the nDCG of ${record.id} ${ranking.kind}`, RY + 66 + order * 22);
  });
  const query = data.queries[beat.query];
  const values = Array.from({ length: 5 }, (_, index) => 1 / Math.log2(index + 2));
  const moves = query.relevant.map((id) => ({ id, from: query.old.indexOf(id) + 1, to: query.new.indexOf(id) + 1 })).filter((move) => move.from >= 1 && move.from <= data.k && move.to >= 1 && move.to <= data.k);
  assert.deepEqual(moves.map((move) => `${move.id} ${move.from} to ${move.to}`), ['c3 2 to 1', 'c8 3 to 2']);
  for (const move of moves) {
    const [lo, hi] = [Math.min(slotX(move.from), slotX(move.to)) + 1, Math.max(slotX(move.from), slotX(move.to)) + 1];
    const seen = [];
    for (const t of momentsIn(beat)) {
      const outline = drawnAt(t).paths.find((item) => item.kind === 'stroke' && item.color === COLOR.blue && item.box[0] > lo + 1e-9 && item.box[0] < hi - 1e-9);
      if (outline) seen.push([outline.box[0] - 1, BASE - outline.box[1] + 1]);
    }
    const [x0, h0, x1, h1] = [slotX(move.from), (BASE - TOP) * values[move.from - 1], slotX(move.to), (BASE - TOP) * values[move.to - 1]];
    assert.ok(seen.length >= 10 && distinct(seen.map(([x]) => x)) >= 8, `${move.id} is seen travelling`);
    rising(seen.map(([x]) => -x), `${move.id} goes to its earlier place`);
    rising(seen.map(([, h]) => h), `${move.id} earns more as it goes`);
    for (const [x, h] of seen) assert.ok(near((x - x0) / (x1 - x0), (h - h0) / (h1 - h0), 1e-6), `${move.id}'s height follows its place`);
    assert.ok(h1 > h0, 'an earlier place earns more');
  }
  const end = drawnAt(beat.start + beat.duration - 0.01);
  assert.equal(end.paths.filter((item) => item.kind === 'stroke' && item.color === COLOR.blue).length, 0, 'the travelling outlines are gone before the step ends');
});

test('the finished picture holds none of the passing marks', () => {
  const drawn = drawnAt(timeline.duration);
  const strokes = drawn.paths.filter((item) => item.kind === 'stroke');
  assert.equal(strokes.filter((item) => item.color === COLOR.amber).length, 2, 'the two judged boxes, and no ring');
  assert.equal(strokes.filter((item) => item.color === COLOR.blue).length, 0, 'no travelling outline');
  const borders = strokes.filter((item) => item.color === COLOR.ink);
  assert.deepEqual(borders.map((item) => [item.box[0], item.box[1], item.box[2] - item.box[0]]),
    [[slotX(trace.rankings.old.rows[1].hit_positions[0]), ROW_Y.old, SLOT_W], [slotX(trace.rankings.new.rows[1].hit_positions[0]), ROW_Y.new, SLOT_W]], 'the two bright borders, on their slots');
  assert.ok(!drawn.paths.some((item) => item.kind === 'fill' && item.color === COLOR.green && item.box[1] > ROW_Y.old + 1e-6 && item.box[1] < ROW_Y.new - 1e-6), 'no chunk on its way');
});

// After each rest the figure scores another set of questions. Each must replay
// what the Python functions do, its captions must state its own rankings and
// numbers, its comparisons must say exactly what moved, and its chunks and
// outlines must travel to where its new ranking put them.
const alternateTraces = read('../scenarios/retrieval-precision-recall-mrr/python/fixtures/alternate-traces.json');
const alternates = read('../scenarios/retrieval-precision-recall-mrr/python/fixtures/alternate-inputs.json').map((input, index) => {
  const own = buildTrace(input);
  return { data: input, stored: alternateTraces[index], trace: own, timeline: buildTimeline(own, input) };
});
const FURTHER = [
  ['q2 new ranking: the relevant chunks c4 and c6 sit at positions 1 and 3. P@3 0.667 (2 of 3 results relevant), R@3 1.000 (2 of 2 relevant found), RR 1.000 (first hit at position 1). The same hits; the first is 1 place earlier.',
    'q4 “can I pin a deploy?”, old ranking: the relevant chunk c10 sits at position 5. P@3 0.000 (0 of 3 results relevant), R@3 0.000 (0 of 1 relevant found), RR 0.200 (first hit at position 5).',
    'q4 new ranking: the relevant chunk c10 sits at position 4. P@3 0.000 (0 of 3 results relevant), R@3 0.000 (0 of 1 relevant found), RR 0.250 (first hit at position 4). The same hit, 1 place earlier.',
    'Means: P@3 0.333 against 0.333, R@3 0.750 against 0.750, MRR 0.508 against 0.688.',
    'nDCG@3: q2 old hits at positions 2 and 3 earn 0.631 and 0.500 of a possible 1.631, so 0.693; new hits at positions 1 and 3 earn 1.500, so 0.920. Means 0.548 old against 0.638 new.'],
  ['3 questions, each with the chunks a reviewer marked relevant',
    'q2 new ranking: the relevant chunks c6 and c1 sit at positions 1 and 2. P@3 0.667 (2 of 3 results relevant), R@3 1.000 (2 of 2 relevant found), RR 1.000 (first hit at position 1). The first hit stays at position 1, so RR does not change; the second hit moves from position 3 to 2.',
    'q3 new ranking: the relevant chunk c10 sits at position 2. P@3 0.333 (1 of 3 results relevant), R@3 1.000 (1 of 1 relevant found), RR 0.500 (first hit at position 2). The same hit, 1 place later: a small regression the mean would hide.',
    'Means: P@3 0.444 against 0.444, R@3 1.000 against 1.000, MRR 0.778 against 0.833.',
    'nDCG@3: q2 old hits at positions 1 and 3 earn 1.000 and 0.500 of a possible 1.631, so 0.920; new hits at positions 1 and 2 earn 1.631, so 1.000. Means 0.807 old against 0.877 new.'],
];

test('the further inputs replay what the Python functions do, and their captions state their own rankings and numbers', () => {
  assert.equal(alternates.length, FURTHER.length);
  alternates.forEach((alt, index) => {
    assert.deepEqual(alt.trace, alt.stored);
    const captions = alt.timeline.beats.map((beat) => `${beat.caption} ${beat.captionLate || ''}`).join(' ');
    for (const phrase of FURTHER[index]) assert.ok(captions.includes(phrase), `input ${index + 2}: ${phrase}`);
    assert.ok(!/rotate an API key|c3 and c8|No change|Nothing found/.test(captions), `input ${index + 2} borrows nothing from the lesson's queries`);
  });
});

test('each comparison says exactly what moved: all hits together, only the first, only the second, a one-place slip, or nothing', () => {
  const compareOf = (old, fresh, relevant) => {
    const input = { k: 3, queries: [{ id: 'q1', question: 'a question?', relevant, old, new: fresh }] };
    return buildTimeline(buildTrace(input), input).beats.find((beat) => beat.kind === 'new').caption.replace(/^.*\(first hit at position \d\)\. /, '');
  };
  assert.equal(compareOf(['c9', 'c1', 'c2', 'c7', 'c8'], ['c1', 'c2', 'c9', 'c7', 'c8'], ['c1', 'c2']), 'The same hits, 1 place earlier.');
  assert.equal(compareOf(['c9', 'c1', 'c2', 'c7', 'c8'], ['c1', 'c9', 'c2', 'c7', 'c8'], ['c1', 'c2']), 'The same hits; the first is 1 place earlier.');
  assert.equal(compareOf(['c1', 'c9', 'c2', 'c7', 'c8'], ['c1', 'c2', 'c9', 'c7', 'c8'], ['c1', 'c2']), 'The first hit stays at position 1, so RR does not change; the second hit moves from position 3 to 2.');
  assert.equal(compareOf(['c1', 'c9', 'c2', 'c7', 'c8'], ['c1', 'c7', 'c2', 'c9', 'c8'], ['c1', 'c2']), 'No change.');
  assert.equal(compareOf(['c1', 'c9', 'c3', 'c7', 'c8'], ['c9', 'c1', 'c3', 'c7', 'c8'], ['c1']), 'The same hit, 1 place later: a small regression the mean would hide.');
  assert.ok(timeline.beats.filter((beat) => beat.kind === 'new').map((beat) => beat.caption).join(' ').includes('The same hits, 1 place earlier.'), 'the lesson\'s own q2 keeps its sentence');
});

test('each further input: every relevant chunk travels from its old slot to its new one, the practice outlines travel to the new positions, and every step ends with nothing in flight', () => {
  const seen = alternates.map((alt) => {
    const out = [];
    for (const beat of alt.timeline.beats) {
      const scene = sceneAt(alt.timeline, alt.trace, alt.data, beat.start + beat.duration - 1e-6);
      if (beat.kind === 'new') {
        const query = alt.data.queries[beat.query];
        const want = query.new.map((id, to) => ({ id, to, from: query.old.indexOf(id) })).filter((move) => query.relevant.includes(move.id) && move.from >= 0);
        assert.deepEqual(scene.flights.map((flight) => [flight.id, flight.from, flight.to]), want.map((move) => [move.id, move.from, move.to]));
        assert.ok(scene.flights.every((flight) => flight.p === 1), 'every chunk has landed');
        out.push(...scene.flights.map((flight) => `${query.id} ${flight.id} ${flight.from + 1} to ${flight.to + 1}`));
      }
      if (beat.kind === 'practice') {
        assert.ok(scene.discount.moves.length >= 2 && scene.discount.moves.every((move) => move.p === 1));
        out.push(...scene.discount.moves.map((move) => `nDCG ${move.id} ${move.from} to ${move.to}`));
      }
      const drawn = drawnAt(beat.start + beat.duration - 1e-6, alt);
      assert.equal(drawn.paths.filter((item) => item.kind === 'stroke' && item.color === COLOR.blue).length, 0, `no travelling outline at the end of ${beat.kind}`);
      assert.ok(!drawn.paths.some((item) => item.kind === 'fill' && item.color === COLOR.green && item.box[1] > ROW_Y.old + 1e-6 && item.box[1] < ROW_Y.new - 1e-6), `no chunk on its way at the end of ${beat.kind}`);
      assert.equal(drawn.paths.filter((item) => item.kind === 'stroke' && item.color === COLOR.amber).length, 2, `the two judged boxes and no ring at the end of ${beat.kind}`);
    }
    return out;
  });
  assert.deepEqual(seen, [
    ['q1 c2 3 to 1', 'q2 c4 2 to 1', 'q2 c6 3 to 3', 'q3 c8 1 to 2', 'q4 c10 5 to 4', 'nDCG c4 2 to 1', 'nDCG c6 3 to 3'],
    ['q1 c4 3 to 1', 'q2 c6 1 to 1', 'q2 c1 3 to 2', 'q3 c10 1 to 2', 'nDCG c6 1 to 1', 'nDCG c1 3 to 2'],
  ]);
});

test('each further input: the score table holds a row per ranking, the means and the difference line, inside its panel', () => {
  alternates.forEach((alt, number) => {
    const end = sceneAt(alt.timeline, alt.trace, alt.data, alt.timeline.duration);
    assert.equal(end.table.rows.length, 2 * alt.data.queries.length);
    assert.ok(end.table.rows.every((row) => row.alpha === 1));
    const drawn = drawnAt(alt.timeline.duration, alt);
    const delta = drawn.texts.find((item) => item.text.startsWith('nDCG@3 '));
    assert.equal(delta.text, `nDCG@3 +${alt.trace.delta.ndcg.toFixed(3)}`);
    assert.ok(delta.y + 3 <= RY + 384, `input ${number + 2}: the difference line sits inside the panel`);
    const relevant = drawn.texts.find((item) => item.text.startsWith('relevant: '));
    assert.ok(relevant.x + relevant.text.length * 6.6 <= RX - 8, `input ${number + 2}: the relevant list ends before the score table`);
  });
});
