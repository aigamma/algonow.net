// The lesson animation must replay the real estimator: its trace is compared
// with the fixture the Python suite derives from solution.py, its timeline
// must be a reading pace, and its scenes must stay consistent at every
// sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, comb, passAtK, passAllK, combinations, W, H } from '../scenarios/pass-at-k-estimator/visuals/passAtKModel.js';
import { DROP, SAMPLE_Y, SAMPLE_SIZE, CELL, TW, ROW_H, COLS, TOKEN, sampleAt, subsetAt, squareAt, tokenFrom, tokenTo, rowY, scoreAt } from '../scenarios/pass-at-k-estimator/visuals/passAtKModel.js';
import { near, motionRecorder, momentsOf } from './helpers/lesson-motion.mjs';

const read = (relative) => JSON.parse(fs.readFileSync(new URL(relative, import.meta.url), 'utf8'));
const data = read('../scenarios/pass-at-k-estimator/python/fixtures/problems.json');
const expected = read('../scenarios/pass-at-k-estimator/python/fixtures/expected-trace.json');
const trace = buildTrace(data);
const timeline = buildTimeline(trace, data);
const kinds = timeline.beats.map((beat) => beat.kind);

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.equal(comb(5, 3), 10);
  assert.equal(comb(5, 0), 1);
  assert.equal(comb(3, 5), 0);
  assert.equal(passAtK(5, 2, 3), 0.9);
  assert.equal(passAtK(5, 3, 3), 1);
  assert.equal(passAllK(5, 4, 3), 0.4);
  assert.equal(passAllK(5, 2, 3), 0);
  assert.throws(() => passAtK(5, 2, 6), /k must be between 1 and n/);
  assert.throws(() => passAllK(5, 6, 1), /c must be between 0 and n/);
  assert.equal(combinations(5, 3).length, 10);
  assert.deepEqual(combinations(4, 2), [[0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [2, 3]]);
});

test('the timeline is a reading pace and complete: no beat under a second, about half a minute in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 1, `${beat.kind} lasts ${beat.duration} seconds`);
  for (const beat of timeline.beats.filter((b) => b.kind === 'row')) assert.ok(beat.duration >= 2 && beat.duration <= 3, 'a steady beat per table row');
  assert.equal(timeline.beats.filter((b) => b.kind === 'row').length, data.problems.length);
  assert.deepEqual(kinds.filter((kind) => kind !== 'row'), ['intro', 'samples', 'subsets', 'ratio', 'outro', 'practice-intro', 'practice']);
});

test('captions state the measured numbers and the scenes end in the right states', () => {
  const captions = timeline.beats.map((beat) => `${beat.caption} ${beat.captionLate || ''}`).join(' ');
  for (const phrase of ['5 of 6 problems (0.833)', 'p5 topological sort: 2 of 5 samples passed', '9 hold at least one passing sample', 'pass@3 for p5 = 9/10 = 0.900',
    '(10 - 1)/10', 'p3 LRU cache, 1 of 5 passed: pass@1 = (5 - 4)/5 = 0.200; pass@3 = (10 - 4)/10 = 0.600; pass@5 = 1.000 (only 4 failures',
    'p4 email check, 0 of 5 passed: pass@1 = (5 - 5)/5 = 0.000', 'Means: pass@1 0.500, pass@3 0.750, pass@5 0.833', 'passes 0.500 of the problems',
    'p6 binary search, 4 of 5 passed: 4 of the 10 subsets of 3 are all passes', 'all@3 = C(4,3)/C(5,3) = 0.400', 'all@1 0.500, all@3 0.250, all@5 0.167']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  const ratio = timeline.beats.find((beat) => beat.kind === 'ratio');
  const atRatio = sceneAt(timeline, trace, data, ratio.start + ratio.duration - 0.01);
  assert.equal(atRatio.subsets.filter((s) => s.alpha > 0.99).length, 10);
  assert.equal(atRatio.subsets.filter((s) => s.counts).length, 9);
  assert.equal(atRatio.counter.hits, 9);
  assert.equal(atRatio.rows.filter((row) => row.alpha > 0).length, 0, 'the table is still empty at the ratio');
  const outro = timeline.beats.find((beat) => beat.kind === 'outro');
  const atOutro = sceneAt(timeline, trace, data, outro.start + outro.duration - 0.01);
  assert.equal(atOutro.rows.filter((row) => row.alpha > 0.99).length, 6);
  assert.deepEqual(atOutro.rows.map((row) => row.scores), expected.rows.map((row) => row.scores));
  assert.equal(atOutro.meansAlpha, 1);
  const end = sceneAt(timeline, trace, data, timeline.duration);
  assert.equal(end.mode, 'all');
  assert.equal(end.counter.problem, 'p6');
  assert.equal(end.subsets.filter((s) => s.counts).length, 4);
  assert.deepEqual(end.allRows.map((row) => row.scores), expected.all_k.rows.map((row) => row.scores));
  assert.equal(end.finished, true);
});

test('every sampled moment is consistent: alphas bounded, rows reveal in order, subsets never shrink before the practice', () => {
  const practice = timeline.beats.find((beat) => beat.kind === 'practice');
  let lastVisible = 0;
  for (let t = 0; t <= timeline.duration; t += 0.25) {
    const scene = sceneAt(timeline, trace, data, t);
    assert.ok(scene.caption.length > 20, `caption at ${t}`);
    for (const row of scene.rows) assert.ok(row.alpha >= 0 && row.alpha <= 1);
    for (let i = 1; i < scene.rows.length; i += 1) assert.ok(scene.rows[i].alpha <= scene.rows[i - 1].alpha + 1e-9, `rows reveal in order at ${t}`);
    assert.equal(scene.samples.length, 5);
    assert.equal(scene.subsets.length, 10);
    if (t < practice.start) { assert.ok(scene.visibleSubsets >= lastVisible, `subsets shrank at ${t}`); lastVisible = scene.visibleSubsets; }
    assert.ok(scene.counter.estimate >= 0 && scene.counter.estimate <= 1);
  }
});

test('drawScene runs against a bare 2D context at sampled moments', () => {
  const calls = new Set();
  const ctx = new Proxy({}, {
    get: (target, key) => (key === 'canvas' ? { width: W, height: H } : (...args) => { calls.add(String(key)); return undefined; }),
    set: () => true,
  });
  for (const t of [0, 1, 2, 3.5, 5, 6, 8, 10, 12, 13.5, 16, 20, 24, 27, 29, 31, 33, timeline.duration]) {
    drawScene(ctx, sceneAt(timeline, trace, data, t));
  }
  for (const needed of ['fillRect', 'fillText', 'stroke', 'fill', 'beginPath']) assert.ok(calls.has(needed), needed);
});

// ---------------------------------------------------------------- motion

// What is drawn at a moment. The figure draws its chips with roundRect, which the shared recorder does not
// measure, so a rounded rectangle is recorded here as the rectangle that bounds it.
function drawnAt(seconds) {
  const out = motionRecorder(W, H);
  const ctx = new Proxy(out.ctx, {
    get: (target, key) => (key === 'roundRect' ? (x, y, w, h) => target.rect(x, y, w, h) : target[key]),
    set: (target, key, value) => { target[key] = value; return true; },
  });
  drawScene(ctx, sceneAt(timeline, trace, data, seconds));
  return out;
}
const COLOR = { green: '#62d98a', red: '#e06767', blue: '#5da2ff', line: '#232c40' };
const boxOf = (path) => ({ x: path.box[0], y: path.box[1], w: path.box[2] - path.box[0], h: path.box[3] - path.box[1], color: path.color });
const fills = (drawn) => drawn.paths.filter((path) => path.kind === 'fill').map(boxOf);
const onSegment = ([x, y], [fx, fy], [tx, ty]) => {
  const p = Math.abs(tx - fx) > 1e-9 ? (x - fx) / (tx - fx) : (y - fy) / (ty - fy);
  return p >= -1e-9 && p <= 1 + 1e-9 && near(x, fx + (tx - fx) * p, 1e-6) && near(y, fy + (ty - fy) * p, 1e-6);
};

test('the rows of the table drop in one after another, and then the samples drop into their places', () => {
  const rowHeights = trace.rows.map(() => []);
  for (const t of momentsOf(timeline, 'intro', 0.02)) {
    const drawn = drawnAt(t);
    trace.rows.forEach((row, index) => {
      const name = drawn.texts.find((entry) => entry.text === `${row.id} ${row.name}` && entry.alpha > 0);
      if (!name) return;
      assert.ok(name.y <= rowY(index) + 16 + 1e-9 && name.y >= rowY(index) + 8 - 1e-9, `${row.id} drops from just above its place`);
      rowHeights[index].push([t, name.y]);
    });
  }
  rowHeights.forEach((seen, index) => {
    seen.forEach(([, y], step) => step === 0 || assert.ok(y >= seen[step - 1][1] - 1e-9, `row ${index + 1} only goes down`));
    assert.ok(new Set(seen.map(([, y]) => y.toFixed(2))).size >= 5 && near(seen[seen.length - 1][1], rowY(index) + 16), `row ${index + 1} is seen dropping, and rests`);
    if (index > 0) assert.ok(seen[0][0] > rowHeights[index - 1][0][0], 'one row after another');
  });
  const chips = trace.subsets.samples.map(() => []);
  for (const t of momentsOf(timeline, 'samples', 0.02)) {
    for (const box of fills(drawnAt(t)).filter((box) => near(box.w, SAMPLE_SIZE) && near(box.h, SAMPLE_SIZE))) {
      const index = Math.round((box.x - sampleAt(0).x) / (sampleAt(1).x - sampleAt(0).x));
      assert.ok(near(box.x, sampleAt(index).x) && box.y <= SAMPLE_Y + 1e-9 && box.y >= SAMPLE_Y - DROP - 1e-9, `sample ${index + 1} drops into its place`);
      assert.equal(box.color, trace.subsets.samples[index] ? COLOR.green : COLOR.red, 'green for a pass, red for a failure');
      chips[index].push(box.y);
    }
  }
  chips.forEach((seen, index) => assert.ok(new Set(seen.map((y) => y.toFixed(2))).size >= 5 && near(seen[seen.length - 1], SAMPLE_Y), `sample ${index + 1} is seen dropping, and rests`));
});

test('each subset is made of its samples: its squares fly from the sample chips into its row, and whether it counts is written once they have landed', () => {
  for (const [kind, source] of [['subsets', trace.subsets], ['practice', trace.all_k.subsets]]) {
    const seen = source.subsets.map(() => new Set());
    const first = source.subsets.map(() => Infinity);
    for (const t of momentsOf(timeline, kind, 0.02)) {
      const drawn = drawnAt(t);
      const flying = fills(drawn).filter((box) => (box.color === COLOR.green || box.color === COLOR.red) && near(box.w, box.h) && box.w > CELL + 1e-6 && box.w < SAMPLE_SIZE - 1e-6);
      const owners = flying.map((box) => {
        const owner = source.subsets.flatMap((subset, index) => subset.indexes.map((sample, position) => ({ index, sample, position }))).find(({ index, sample, position }) => {
          const from = sampleAt(sample);
          const to = squareAt(index, position);
          const p = (from.size - box.w) / (from.size - to.size);
          return near(box.x, from.x + (to.x - from.x) * p, 1e-6) && near(box.y, from.y + (to.y - from.y) * p, 1e-6);
        });
        assert.ok(owner, `${kind}: every flying square is on its way from a sample chip to its place in a subset that holds that sample, at ${t.toFixed(2)}`);
        assert.equal(box.color, source.samples[owner.sample] ? COLOR.green : COLOR.red, 'a square has the color of its sample');
        seen[owner.index].add(box.w.toFixed(2));
        first[owner.index] = Math.min(first[owner.index], t);
        return owner.index;
      });
      source.subsets.forEach((subset, index) => {
        const mark = drawn.texts.find((entry) => entry.text === (subset.counts ? 'counts' : 'no') && near(entry.x, subsetAt(index).x + 82) && near(entry.y, subsetAt(index).y + 20));
        if (mark && mark.alpha > 0) {
          assert.ok(!owners.includes(index), `${kind}: subset ${index + 1} is marked only once its squares have landed`);
          subset.indexes.forEach((sample, position) => assert.ok(fills(drawn).some((box) => near(box.x, squareAt(index, position).x) && near(box.y, squareAt(index, position).y) && near(box.w, CELL)), `${kind}: subset ${index + 1} holds its squares`));
        }
      });
    }
    seen.forEach((sizes, index) => assert.ok(sizes.size >= 4, `${kind}: the squares of subset ${index + 1} are seen flying`));
    first.forEach((moment, index) => index === 0 || assert.ok(moment > first[index - 1], `${kind}: one subset after another`));
  }
});

test('the subsets that count each send a token into the counter, and the ratio is written once all have arrived', () => {
  const { subsets } = trace.subsets;
  const sent = subsets.map(() => new Set());
  const panels = [];
  for (const t of momentsOf(timeline, 'ratio', 0.02)) {
    const drawn = drawnAt(t);
    const tokens = drawn.rects.filter((rect) => rect.w === TOKEN && rect.h === TOKEN && rect.color === COLOR.green);
    for (const token of tokens) {
      const point = [token.x + TOKEN / 2, token.y + TOKEN / 2];
      const owner = subsets.findIndex((subset, index) => onSegment(point, tokenFrom(index), tokenTo));
      assert.ok(owner >= 0 && subsets[owner].counts, `a token comes only from a subset that counts, at ${t.toFixed(2)}`);
      sent[owner].add(point[0].toFixed(1));
    }
    const ratio = drawn.texts.find((entry) => entry.text.startsWith('pass@3 for p5 = 9/10 = 0.900'));
    if (ratio && ratio.alpha > 0) assert.equal(tokens.length, 0, 'the ratio is written once every token has arrived');
    const panel = fills(drawn).find((box) => near(box.x, 28) && near(box.y, 392) && near(box.h, 54));
    if (panel) panels.push(panel.w);
  }
  subsets.forEach((subset, index) => assert.equal(sent[index].size >= 5, subset.counts, `subset ${index + 1} ${subset.counts ? 'sends a token' : 'sends none'}`));
  assert.equal(subsets.filter((subset, index) => sent[index].size > 0).length, 9, 'nine tokens for nine of ten');
  panels.forEach((width, step) => step === 0 || assert.ok(width >= panels[step - 1] - 1e-9, 'the counter opens from the left'));
  assert.ok(new Set(panels.map((width) => width.toFixed(1))).size >= 5 && near(panels[panels.length - 1], 400));
});

test('in each row of the table the bars grow to the estimates, while the highlight slides down from the row before', () => {
  for (const beat of timeline.beats.filter((item) => item.kind === 'row')) {
    const { index } = beat;
    const widths = new Set();
    const places = [];
    for (let local = 0; local < beat.duration - 1e-6; local += 0.02) {
      const drawn = drawnAt(beat.start + local);
      trace.rows[index].scores.forEach((score, position) => {
        const bar = drawn.rects.find((rect) => rect.color === COLOR.blue && near(rect.x, COLS[2 + position] - 50) && near(rect.y, rowY(index) + 22));
        if (bar) { assert.ok(bar.w <= 50 * score + 1e-9, `row ${index + 1}: a bar never passes its estimate`); widths.add(`${position}:${bar.w.toFixed(1)}`); }
      });
      for (let later = index + 1; later < trace.rows.length; later += 1) assert.ok(!drawn.rects.some((rect) => rect.color === COLOR.blue && near(rect.y, rowY(later) + 22)), 'later rows wait');
      const highlight = fills(drawn).filter((box) => box.color === COLOR.line && near(box.w, TW - 8) && near(box.h, ROW_H - 6));
      assert.equal(highlight.length, 1, `one highlight in row beat ${index + 1}`);
      const place = (highlight[0].y + 4 - rowY(0)) / ROW_H;
      assert.ok(place >= Math.max(0, index - 1) - 1e-9 && place <= index + 1e-9, 'between the row before and this one');
      if (places.length) assert.ok(place >= places[places.length - 1] - 1e-9, 'the highlight only goes down');
      places.push(place);
    }
    if (trace.rows[index].scores.some((score) => score > 0)) assert.ok(widths.size >= 8, `row ${index + 1}: its bars are seen growing`);
    assert.ok(near(places[places.length - 1], index) && (index === 0 || new Set(places.map((place) => place.toFixed(2))).size >= 4), `row ${index + 1}: the highlight slides to it`);
  }
});

test('for the means, the six scores of each column travel down to it, and the mean is written once they arrive', () => {
  const meansY = rowY(trace.rows.length) + 10;
  const seen = trace.ks.map(() => new Set());
  for (const t of momentsOf(timeline, 'outro', 0.02)) {
    const drawn = drawnAt(t);
    const tokens = drawn.rects.filter((rect) => rect.w === 6 && rect.h === 6 && rect.color === COLOR.blue).map((rect) => [rect.x + 3, rect.y + 3]);
    trace.ks.forEach((k, position) => {
      const to = [COLS[2 + position] - 25, meansY + 9];
      const mine = tokens.filter((point) => trace.rows.some((row, index) => onSegment(point, scoreAt(index, position, row.scores[position]), to)));
      assert.ok(mine.length === 0 || mine.length === trace.rows.length, `column ${position + 1}: all six scores travel together`);
      mine.forEach((point) => seen[position].add(point[1].toFixed(1)));
      const mean = drawn.texts.find((entry) => entry.text === trace.means[position].toFixed(3) && near(entry.x, COLS[2 + position]) && near(entry.y, meansY + 14));
      if (mean && mean.alpha > 0) assert.equal(mine.length, 0, `column ${position + 1}: the mean is written once its scores have arrived`);
    });
    assert.equal(tokens.length % trace.rows.length, 0, 'every token belongs to a column');
  }
  seen.forEach((places, position) => assert.ok(places.size >= 8, `column ${position + 1}: the scores are seen on their way`));
});

// After each rest the figure scores another set of problems. Each must replay
// what the Python functions do, its captions must state its own problems,
// counts and estimates, each subset must be built from its own samples, every
// subset but the one made only of failures must send its token, and the bars
// and means must reach its own estimates.
const alternateTraces = read('../scenarios/pass-at-k-estimator/python/fixtures/alternate-traces.json');
const alternates = read('../scenarios/pass-at-k-estimator/python/fixtures/alternate-inputs.json').map((input, index) => {
  const own = buildTrace(input);
  return { data: input, stored: alternateTraces[index], trace: own, timeline: buildTimeline(own, input) };
});
const drawnFor = (run, seconds) => {
  const out = motionRecorder(W, H);
  const ctx = new Proxy(out.ctx, {
    get: (target, key) => (key === 'roundRect' ? (x, y, w, h) => target.rect(x, y, w, h) : target[key]),
    set: (target, key, value) => { target[key] = value; return true; },
  });
  drawScene(ctx, sceneAt(run.timeline, run.trace, run.data, seconds));
  return out;
};
const FURTHER = [
  ["What shipped: \"any sample passed\" on 4 of 6 problems (0.667), reported as the model's score. That is pass@5, not what a single-sample user sees.",
    "q1 join orders: 3 of 5 samples passed. A user who takes 2 samples: which subsets of 2 hold a pass?",
    "The 10 subsets of 2 from 5: 9 hold at least one passing sample; the 1 made only of failures does not.",
    "pass@2 for q1 = 9/10 = 0.900. In one line: (C(5,2) - C(2,2))/C(5,2) = (10 - 1)/10.",
    "q2 running total, 0 of 5 passed: pass@1 = (5 - 5)/5 = 0.000; pass@2 = (10 - 10)/10 = 0.000; pass@5 = (1 - 1)/1 = 0.000.",
    "q3 top per group, 4 of 5 passed: pass@1 = (5 - 1)/5 = 0.800; pass@2 = 1.000 (only 1 failure: every subset of 2 holds a pass)",
    "q4 date buckets, 1 of 5 passed: pass@1 = (5 - 4)/5 = 0.200; pass@2 = (10 - 6)/10 = 0.400; pass@5 = 1.000 (only 4 failures: every subset of 5 holds a pass).",
    "q5 dedupe rows, 5 of 5 passed: no failures, so every subset holds a pass and pass@1, pass@2, pass@5 are all 1.000.",
    "Means: pass@1 0.433, pass@2 0.550, pass@5 0.667. The shipped \"any sample passed\" (0.667) is the pass@5 mean; a user who takes one sample passes 0.433 of the problems.",
    "q3 top per group, 4 of 5 passed: 6 of the 10 subsets of 2 are all passes, so all@2 = C(4,2)/C(5,2) = 0.600. Means: all@1 0.433, all@2 0.317, all@5 0.167."],
  ["6 problems, 4 samples each: for every problem, c of the 4 samples passed the tests.",
    "What shipped: \"any sample passed\" on 6 of 6 problems (1.000), reported as the model's score. That is pass@4, not what a single-sample user sees.",
    "r4 parse duration: 2 of 4 samples passed. A user who takes 2 samples: which subsets of 2 hold a pass?",
    "The 6 subsets of 2 from 4: 5 hold at least one passing sample; the 1 made only of failures does not.",
    "pass@2 for r4 = 5/6 = 0.833. In one line: (C(4,2) - C(2,2))/C(4,2) = (6 - 1)/6.",
    "r1 slugify title, 3 of 4 passed: pass@1 = (4 - 1)/4 = 0.750; pass@2 = 1.000 (only 1 failure: every subset of 2 holds a pass); pass@4 = 1.000 (only 1 failure: every subset of 4 holds a pass).",
    "r2 roman numerals, 1 of 4 passed: pass@1 = (4 - 3)/4 = 0.250; pass@2 = (6 - 3)/6 = 0.500; pass@4 = 1.000 (only 3 failures: every subset of 4 holds a pass).",
    "r3 word wrap, 4 of 4 passed: no failures, so every subset holds a pass and pass@1, pass@2, pass@4 are all 1.000.",
    "r6 unicode trim, 2 of 4 passed: pass@1 = (4 - 2)/4 = 0.500; pass@2 = (6 - 1)/6 = 0.833; pass@4 = 1.000 (only 2 failures: every subset of 4 holds a pass).",
    "Means: pass@1 0.542, pass@2 0.778, pass@4 1.000. The shipped \"any sample passed\" (1.000) is the pass@4 mean; a user who takes one sample passes 0.542 of the problems.",
    "r1 slugify title, 3 of 4 passed: 3 of the 6 subsets of 2 are all passes, so all@2 = C(3,2)/C(4,2) = 0.500. Means: all@1 0.542, all@2 0.306, all@4 0.167."],
];

test('the further inputs replay what the Python solution does, and their captions state their own problems, counts and estimates', () => {
  assert.equal(alternates.length, FURTHER.length);
  alternates.forEach((alt, index) => {
    assert.deepEqual(alt.trace, alt.stored);
    const captions = alt.timeline.beats.map((beat) => `${beat.caption} ${beat.captionLate || ''}`).join(' ');
    for (const phrase of FURTHER[index]) assert.ok(captions.includes(phrase), `input ${index + 2}: ${phrase}`);
    assert.ok(!/date parsing|interval merge|LRU cache|email check|topological sort|binary search|\bp[1-6]\b/.test(captions), `input ${index + 2} borrows nothing from the lesson's problems`);
    assert.deepEqual(alt.timeline.beats.map((beat) => beat.kind), kinds);
    const end = sceneAt(alt.timeline, alt.trace, alt.data, alt.timeline.duration);
    assert.deepEqual(end.allRows.map((row) => row.scores), alt.stored.all_k.rows.map((row) => row.scores));
    const outro = alt.timeline.beats.find((beat) => beat.kind === 'outro');
    const atOutroEnd = drawnFor(alt, outro.start + outro.duration - 0.01);
    const meansY = rowY(alt.trace.rows.length) + 10;
    alt.trace.means.forEach((mean, position) => assert.ok(atOutroEnd.texts.some((item) => item.text === mean.toFixed(3) && near(item.x, COLS[2 + position]) && near(item.y, meansY + 14) && item.alpha > 0), `input ${index + 2}: the mean of column ${position + 1} is written`));
    assert.ok(atOutroEnd.texts.some((item) => item.text === `shipped: any sample passed ${alt.stored.any_correct}/6 = ${alt.stored.any_rate.toFixed(3)}, the pass@${alt.data.problems[0].n} mean`), `input ${index + 2}: the shipped note states its own rate`);
  });
});

test('each further input: every flying square leaves the chip of its own sample for its place in a subset that holds it, and every subset but the one made only of failures sends its token', () => {
  for (const alt of alternates) {
    for (const [kind, source] of [['subsets', alt.trace.subsets], ['practice', alt.trace.all_k.subsets]]) {
      const beat = alt.timeline.beats.find((item) => item.kind === kind);
      const seen = source.subsets.map(() => new Set());
      for (let t = beat.start; t < beat.start + beat.duration; t += 0.02) {
        const drawn = drawnFor(alt, t);
        for (const box of fills(drawn).filter((b) => (b.color === COLOR.green || b.color === COLOR.red) && near(b.w, b.h) && b.w > CELL + 1e-6 && b.w < SAMPLE_SIZE - 1e-6)) {
          const owner = source.subsets.flatMap((subset, index) => subset.indexes.map((sample, position) => ({ index, sample, position }))).find(({ index, sample, position }) => {
            const from = sampleAt(sample); const to = squareAt(index, position); const p = (from.size - box.w) / (from.size - to.size);
            return near(box.x, from.x + (to.x - from.x) * p, 1e-6) && near(box.y, from.y + (to.y - from.y) * p, 1e-6);
          });
          assert.ok(owner, `${kind}: a flying square on its way from a sample chip to a subset that holds that sample, at ${t.toFixed(2)}`);
          assert.equal(box.color, source.samples[owner.sample] ? COLOR.green : COLOR.red);
          seen[owner.index].add(box.w.toFixed(2));
        }
      }
      seen.forEach((sizes, index) => assert.ok(sizes.size >= 4, `${kind}: the squares of subset ${index + 1} are seen flying`));
      const end = drawnFor(alt, beat.start + beat.duration - 0.01);
      source.subsets.forEach((subset, index) => {
        assert.ok(end.texts.some((item) => item.text === (subset.counts ? 'counts' : 'no') && near(item.x, subsetAt(index).x + 82) && item.alpha > 0.99), `${kind}: subset ${index + 1} is marked`);
        assert.ok(subsetAt(index).x + 184 <= COLS[0] - 20, `${kind}: subset ${index + 1} sits in the left panel`);
      });
    }
    const ratio = alt.timeline.beats.find((item) => item.kind === 'ratio');
    const sent = alt.trace.subsets.subsets.map(() => new Set());
    for (let t = ratio.start; t < ratio.start + ratio.duration; t += 0.02) {
      for (const token of drawnFor(alt, t).rects.filter((rect) => rect.w === TOKEN && rect.h === TOKEN && rect.color === COLOR.green)) {
        const point = [token.x + TOKEN / 2, token.y + TOKEN / 2];
        const owner = alt.trace.subsets.subsets.findIndex((subset, index) => onSegment(point, tokenFrom(index), tokenTo));
        assert.ok(owner >= 0 && alt.trace.subsets.subsets[owner].counts, 'a token comes only from a subset that counts');
        sent[owner].add(point[0].toFixed(1));
      }
    }
    alt.trace.subsets.subsets.forEach((subset, index) => assert.equal(sent[index].size >= 5, subset.counts, `subset ${index + 1} ${subset.counts ? 'sends a token' : 'sends none'}`));
    assert.equal(sent.filter((points) => points.size > 0).length, alt.trace.subsets.total - 1, 'all but the one made only of failures');
    const counter = drawnFor(alt, ratio.start + ratio.duration - 0.01).texts.find((item) => item.y === 416);
    assert.equal(counter.text, `pass@${alt.trace.subsets.k} for ${alt.trace.subsets.problem} = ${alt.trace.subsets.counting}/${alt.trace.subsets.total} = ${alt.trace.subsets.estimate.toFixed(3)}`);
  }
});

test('each further input: in each row the bars grow to its own estimates, and every name ends before the c/n column', () => {
  for (const alt of alternates) {
    for (const beat of alt.timeline.beats.filter((item) => item.kind === 'row')) {
      const row = alt.trace.rows[beat.index];
      const end = drawnFor(alt, beat.start + beat.duration - 0.01);
      row.scores.forEach((score, position) => {
        const bar = end.rects.find((rect) => rect.color === COLOR.blue && near(rect.x, COLS[2 + position] - 50) && near(rect.y, rowY(beat.index) + 22));
        if (score > 0) assert.ok(bar && near(bar.w, 50 * score, 1e-6), `${row.id}: the bar of column ${position + 1} reaches ${score}`);
        else assert.ok(!bar, `${row.id}: no bar for a zero`);
        assert.ok(end.texts.some((item) => item.text === score.toFixed(3) && near(item.x, COLS[2 + position]) && near(item.y, rowY(beat.index) + 16)), `${row.id}: its estimate is written`);
      });
      const name = end.texts.find((item) => item.text === `${row.id} ${row.name}`);
      assert.ok(name.x + name.text.length * 12 * 0.61 <= COLS[1] - 3 * 12 * 0.61 - 4, `${row.id}: the name ends before the c/n column`);
    }
  }
});
