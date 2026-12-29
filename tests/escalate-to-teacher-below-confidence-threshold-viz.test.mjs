// The lesson animation must replay the real sweep: its trace is compared with
// the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, runCascade, thresholdsToTry, chooseThreshold, chooseWithinBudget, sweepStretches, xOf, W, H } from '../scenarios/escalate-to-teacher-below-confidence-threshold/visuals/cascadeModel.js';
import { DROP, CLOSE_IN, LINE_OFFSET, STUDENT_Y, TEACHER_Y, MARK, ZERO_X, CHART_TOP, CHART_BOTTOM, yOf, COLOR } from '../scenarios/escalate-to-teacher-below-confidence-threshold/visuals/cascadeModel.js';
import { near, motionRecorder } from './helpers/lesson-motion.mjs';

const read = (relative) => JSON.parse(fs.readFileSync(new URL(relative, import.meta.url), 'utf8'));
const data = read('../scenarios/escalate-to-teacher-below-confidence-threshold/python/fixtures/requests.json');
const expected = read('../scenarios/escalate-to-teacher-below-confidence-threshold/python/fixtures/expected-trace.json');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind, label) => timeline.beats.find((beat) => beat.kind === kind && (label === undefined || beat.label === label));

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual(thresholdsToTry(data.requests), [0, 0.4, 0.55, 0.6, 0.7, 0.75, 0.8, 0.85, 0.9, 0.92, 0.95]);
  assert.deepEqual(runCascade(data.requests, 0.5), { threshold: 0.5, escalated: 1, accuracy: 0.7, cost: 2 });
  assert.deepEqual(runCascade(data.requests, 0.7), { threshold: 0.7, escalated: 4, accuracy: 0.9, cost: 5 });
  assert.deepEqual(chooseThreshold(data.requests, 0.9), { threshold: 0.7, escalated: 4, accuracy: 0.9, cost: 5 });
  assert.equal(chooseThreshold(data.requests, 0.99).threshold, 0.8);
  assert.equal(chooseThreshold(data.requests, 1.01), null);
  assert.equal(chooseWithinBudget(data.requests, 6).threshold, 0.7);
  assert.equal(chooseWithinBudget(data.requests, 11).threshold, 0.8, 'more budget is not spent when it buys nothing');
  assert.equal(chooseWithinBudget(data.requests, 0.5), null);
  const one = [{ confidence: 0.7, student_right: false, teacher_right: true }];
  assert.deepEqual([runCascade(one, 0.7).escalated, runCascade(one, 0.69).escalated], [1, 0], 'at the threshold means escalated');
  assert.throws(() => runCascade([], 0.5), /no requests to run/);
  assert.deepEqual(sweepStretches(trace), [{ from: 0, to: 4 }, { from: 4, to: 6 }, { from: 6, to: 9 }, { from: 9, to: 11 }]);
  assert.equal(data.requests.length, 10, 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about half a minute in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5.5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['intro', 'shipped', 'sweep', 'sweep', 'sweep', 'sweep', 'choose', 'practice']);
  const sweeps = timeline.beats.filter((beat) => beat.kind === 'sweep');
  assert.deepEqual(sweeps.map((beat) => [beat.from, beat.to]), [[0, 4], [4, 6], [6, 9], [9, 11]]);
  assert.equal(sweeps[sweeps.length - 1].to, trace.rows.length, 'the sweep covers every candidate');
});

test('captions state the measured counts, accuracies, and costs', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['10 audited requests, placed by the student\'s confidence',
    'The student alone is right on 6, the teacher alone on 9, at 10 times the cost',
    'What shipped escalates at or below 0.50: 1 request goes to the teacher. Accuracy 0.70, cost 2.00. The student\'s wrong answers at 0.60, 0.70 and 0.80 were confident enough to go out',
    'starting with 0.00, 0.40, 0.55 and 0.60. Each step hands one more request to the teacher: accuracy 0.60, 0.70, 0.70, 0.80; cost 1.00 to 4.00',
    'At 0.70 the accuracy reaches 0.90, the target, with 4 escalated and a cost of 5.00. 0.75 costs 6.00 for the same accuracy',
    'From 0.80 to 0.90 the accuracy is 1.00, better than the teacher alone at 0.90: the student is right on a request the teacher gets wrong',
    'At 0.92 that request is escalated too, and the accuracy falls back to 0.90. Escalating everything costs 11.00, more than the teacher alone at 10.00',
    'Target 0.90: the first threshold that reaches it is the cheapest, 0.70. That is the teacher\'s accuracy at 5.00 against 10.00. A target of 0.99 gives 0.80 at a cost of 7.00',
    'A budget of 6.00 a request gives 0.70, with accuracy 0.90 at a cost of 5.00. A budget of 8.00 a request gives 0.80, with accuracy 1.00 at a cost of 7.00']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('the line first stands where it shipped, with that record', () => {
  const intro = beatOf('intro');
  assert.equal(scene(intro.start + 1).threshold, null);
  assert.ok(scene(intro.start + 1).requests.every((request) => !request.escalated));
  const shipped = beatOf('shipped');
  const early = scene(shipped.start + 0.2);
  assert.equal(early.threshold, 0.5);
  assert.equal(early.result, null, 'the numbers follow the line');
  const at = scene(shipped.start + 2);
  assert.deepEqual(at.result, expected.shipped);
  assert.deepEqual(at.requests.filter((request) => request.escalated).map((request) => request.id), ['q10']);
  assert.equal(at.plotted, 0, 'the threshold that shipped is not a row of the sweep');
  assert.equal(at.shippedNote, 1);
});

test('the sweep plots one more row at a time, and the requests escalated are those at or below the line', () => {
  const first = beatOf('sweep', '0');
  const last = beatOf('sweep', '3');
  let previous = 0;
  for (let t = first.start; t < last.start + last.duration; t += 0.05) {
    const at = scene(t);
    assert.ok(at.plotted >= previous && at.plotted - previous <= 1, `one more row at a time (${t})`);
    previous = at.plotted;
    if (at.plotted === 0) { assert.equal(at.threshold, null); continue; }
    const row = expected.rows[at.plotted - 1];
    assert.equal(at.threshold, row.threshold, 'the line stands on the latest row');
    assert.deepEqual(at.result, row, 'the numbers shown are that row');
    const escalated = at.requests.filter((request) => request.escalated);
    assert.equal(escalated.length, row.escalated);
    assert.ok(escalated.every((request) => request.confidence <= row.threshold));
    assert.equal(at.chosen, 0, 'no choice before the sweep is over');
  }
  assert.equal(previous, 11);
  const reaches = scene(beatOf('sweep', '1').start + 0.3 + 0.1);
  assert.deepEqual([reaches.threshold, reaches.result.accuracy, reaches.result.cost], [0.7, 0.9, 5]);
  const peak = scene(beatOf('sweep', '2').start + 0.3 + 0.1);
  assert.deepEqual([peak.threshold, peak.result.accuracy], [0.8, 1]);
});

test('the line comes to rest on the chosen threshold, and the final scene holds everything', () => {
  const choose = beatOf('choose');
  const moving = scene(choose.start + 0.7);
  assert.ok(moving.threshold < 0.95 && moving.threshold > 0.7, 'the line is on its way back');
  assert.equal(moving.result, null);
  const settled = scene(choose.start + choose.duration - 0.01);
  assert.equal(settled.threshold, 0.7);
  assert.deepEqual(settled.result, expected.chosen[0].result);
  assert.equal(settled.chosen, 1);
  assert.equal(scene(beatOf('practice').start).practice, 0);
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual([end.threshold, end.plotted, end.chosen, end.practice, end.shippedNote], [0.7, 11, 1, 1, 0]);
  assert.deepEqual(end.rows, expected.rows);
  assert.deepEqual(end.chosenResults, expected.chosen);
  assert.deepEqual(end.practiceResults, expected.practice);
  assert.deepEqual(end.requests.filter((request) => request.escalated).map((request) => request.id), ['q10', 'q9', 'q8', 'q7']);
});

test('every sampled moment is consistent: ten requests in order, values in range, everything on the canvas', () => {
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const at = scene(t);
    assert.ok(at.caption.length > 20, `caption at ${t}`);
    assert.equal(at.requests.length, 10);
    assert.deepEqual(at.requests.map((request) => request.confidence), expected.requests.map((request) => request.confidence));
    for (const value of [at.chosen, at.practice, at.shippedNote, ...at.requests.map((request) => request.appear)]) assert.ok(value >= 0 && value <= 1);
    assert.ok(at.plotted >= 0 && at.plotted <= 11);
    if (at.threshold !== null) assert.ok(at.threshold >= 0 && at.threshold <= 0.95);
    if (at.practice > 0 && !at.finished) assert.equal(at.chosen, 1);
  }
  const xs = expected.rows.map((row) => xOf(row.threshold));
  assert.deepEqual(xs.slice().sort((a, b) => a - b), xs, 'thresholds are laid out left to right');
  assert.ok(xs[0] > 60 && xs[xs.length - 1] < W - 40);
  for (let index = 1; index < xs.length; index += 1) assert.ok(xs[index] - xs[index - 1] >= 20, 'the cost labels under two neighbours have room');
});

test('drawScene runs against a bare 2D context at sampled moments', () => {
  const calls = new Set();
  const ctx = new Proxy({}, {
    get: (target, key) => (key === 'canvas' ? { width: W, height: H } : (...args) => { calls.add(String(key)); return undefined; }),
    set: () => true,
  });
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  drawScene(ctx, scene(timeline.duration));
  for (const needed of ['fillRect', 'fillText', 'strokeRect', 'arc', 'setLineDash', 'lineTo']) assert.ok(calls.has(needed), needed);
});

// ---------------------------------------------------------------- motion

const drawnAt = (seconds) => { const out = motionRecorder(W, H); drawScene(out.ctx, scene(seconds)); return out; };
const rising = (values, what) => values.forEach((value, step) => step === 0 || assert.ok(value >= values[step - 1] - 1e-9, `${what} only goes one way`));
const distinct = (values) => new Set(values.map((value) => value.toFixed(2))).size;
const span = (from, to, every = 0.02) => { const out = []; for (let t = from; t <= to + 1e-9; t += every) out.push(t); return out; };
const momentsIn = (beat) => span(beat.start, beat.start + beat.duration - 1e-6);
const everyMoment = span(0, timeline.duration - 1e-6);
const centerOf = (path) => [(path.box[0] + path.box[2]) / 2, (path.box[1] + path.box[3]) / 2];
const radiusOf = (path) => (path.box[2] - path.box[0]) / 2;
// The threshold line (the only amber stroke), and the outline of a request (its answer returned).
const lineOf = (drawn) => drawn.paths.find((item) => item.kind === 'stroke' && item.color === COLOR.amber);
const outlineOf = (drawn, request) => drawn.strokes.find((item) => item.color === COLOR.ink && item.w === MARK + 4 && near(item.x, xOf(request.confidence) - MARK / 2 - 2));
const hasReached = (line, request) => Boolean(line) && line.box[0] >= xOf(request.confidence) + LINE_OFFSET - 1e-6;

test('each request drops into place, the least confident first', () => {
  const firsts = [];
  for (const request of trace.requests) {
    const ys = [];
    let first = null;
    for (const t of momentsIn(beatOf('intro'))) {
      const square = drawnAt(t).rects.find((item) => item.w === MARK && item.alpha > 0 && near(item.x, xOf(request.confidence) - MARK / 2) && item.y < TEACHER_Y - 10);
      if (square) { ys.push(square.y); first ??= t; }
    }
    rising(ys, request.id);
    assert.ok(distinct(ys) >= 5 && ys[0] < STUDENT_Y - DROP / 2 && near(ys[ys.length - 1], STUDENT_Y), `${request.id} is seen dropping into place`);
    firsts.push(first);
  }
  rising(firsts, 'the order the requests drop in');
  assert.deepEqual(trace.requests.map((request) => request.confidence), [...trace.requests].map((request) => request.confidence).sort((a, b) => a - b), 'that order is the order of confidence');
});

test('the line glides in from the left to where it shipped, the band grows with it, and q10 goes to the teacher once the line has reached it', () => {
  const q10 = trace.requests[0];
  assert.deepEqual([q10.id, q10.confidence], ['q10', 0.4]);
  const xs = [];
  const widths = [];
  const ys = [];
  let reached = Infinity;
  let moved = Infinity;
  const shipped = beatOf('shipped');
  for (const t of momentsIn(shipped)) {
    const drawn = drawnAt(t);
    const line = lineOf(drawn);
    const band = drawn.rects.find((item) => item.color === COLOR.amber && near(item.alpha, 0.1));
    assert.ok(near(band.x + band.w, line.box[0], 1e-6), 'the band reaches the line');
    xs.push(line.box[0]);
    widths.push(band.w);
    if (hasReached(line, q10)) reached = Math.min(reached, t);
    const outline = outlineOf(drawn, q10);
    ys.push(outline.y);
    if (outline.y > STUDENT_Y - 2 + 1e-9) moved = Math.min(moved, t);
  }
  rising(xs, 'the line');
  rising(widths, 'the band');
  rising(ys, "q10's outline");
  assert.ok(distinct(xs) >= 5 && near(xs[0], ZERO_X + LINE_OFFSET) && near(xs[xs.length - 1], xOf(0.5) + LINE_OFFSET), 'the line is seen gliding from the left to 0.50');
  assert.ok(distinct(ys) >= 5 && near(ys[0], STUDENT_Y - 2) && near(ys[ys.length - 1], TEACHER_Y - 2), "q10's outline is seen moving from the student's square down to the teacher's");
  assert.ok(Number.isFinite(moved) && moved >= reached, "q10's outline moves only once the line has reached it");
  const end = drawnAt(shipped.start + shipped.duration - 0.01);
  for (const request of trace.requests.slice(1)) assert.ok(near(outlineOf(end, request).y, STUDENT_Y - 2), `${request.id} stays with the student`);
});

test('an outline moves down only once the line has reached its request, and up only once the line has left it; a row is plotted only once the line stands on it', () => {
  let before = null;
  const downs = new Set();
  const ups = new Set();
  for (const t of everyMoment) {
    const now = scene(t);
    const drawn = drawnAt(t);
    const line = lineOf(drawn);
    if (before) {
      trace.requests.forEach((request, index) => {
        if (now.requests[index].appear < 1 || before.scene.requests[index].appear < 1) return;
        const [was, is] = [outlineOf(before.drawn, request).y, outlineOf(drawn, request).y];
        assert.ok(is >= STUDENT_Y - 2 - 1e-9 && is <= TEACHER_Y - 2 + 1e-9, 'the outline stays between the two squares');
        if (is > was + 1e-9) { assert.ok(hasReached(line, request), `${request.id}'s outline moves down only once the line has reached it (${t.toFixed(2)})`); downs.add(request.id); }
        if (is < was - 1e-9) { assert.ok(!hasReached(line, request), `${request.id}'s outline moves up only once the line has left it (${t.toFixed(2)})`); ups.add(request.id); }
      });
      if (now.plotted > before.scene.plotted) {
        const row = now.rows[now.plotted - 1];
        assert.ok(near(line.box[0], xOf(row.threshold) + LINE_OFFSET, 1e-6), `the line stands on ${row.threshold} when its row is plotted (${t.toFixed(2)})`);
      }
    }
    before = { scene: now, drawn };
  }
  assert.deepEqual([...downs].sort(), trace.requests.map((request) => request.id).sort(), 'every request is seen going to the teacher in the sweep');
  assert.deepEqual([...ups].sort(), ['q1', 'q10', 'q2', 'q3', 'q4', 'q5', 'q6'].sort(), 'q10 comes back when the line returns to the start, and the six above 0.70 when it returns to the choice');
});

test('each new dot travels straight from the dot before it to its place, drawing its piece of the curve, and its cost drops in under it', () => {
  const placeOf = (row) => [xOf(row.threshold), yOf(row.accuracy)];
  trace.rows.forEach((row, k) => {
    const [x1, y1] = placeOf(row);
    const [x0, y0] = k === 0 ? [x1, CHART_BOTTOM] : placeOf(trace.rows[k - 1]);
    const shares = [];
    const costYs = [];
    for (const t of everyMoment) {
      const now = scene(t);
      if (now.beat !== 'sweep' || now.plotted !== k + 1) continue;
      const drawn = drawnAt(t);
      const dots = drawn.paths.filter((item) => item.kind === 'fill' && near(radiusOf(item), 4) && centerOf(item)[1] > CHART_TOP - 10 && centerOf(item)[1] < CHART_BOTTOM + 5);
      assert.equal(dots.length, k + 1, `${k + 1} dots once row ${k} is plotted`);
      dots.slice(0, k).forEach((dot, index) => assert.deepEqual(centerOf(dot), placeOf(trace.rows[index]), 'the dots before it stand still'));
      const [cx, cy] = centerOf(dots[k]);
      const share = k === 0 ? (cy - y0) / (y1 - y0) : (cx - x0) / (x1 - x0);
      assert.ok(near(k === 0 ? cx : cy, k === 0 ? x0 : y0 + (y1 - y0) * share, 1e-6), `row ${k}'s dot keeps to the straight way`);
      shares.push(share);
      const curve = drawn.paths.find((item) => item.kind === 'stroke' && item.color === COLOR.green && item.box[3] - item.box[1] !== item.box[2] - item.box[0]);
      if (k > 0) assert.ok(near(curve.box[2], Math.max(cx, ...trace.rows.slice(0, k).map((other) => xOf(other.threshold))), 1e-6), 'the curve reaches the travelling dot');
      const cost = drawn.texts.find((item) => item.text === String(Math.round(row.cost * 100) / 100) && near(item.x, x1) && item.alpha > 0);
      if (cost) costYs.push(cost.y);
    }
    rising(shares, `row ${k}'s dot`);
    assert.ok(distinct(shares) >= 5 && near(shares[0], 0, 0.05) && near(shares[shares.length - 1], 1), `row ${k}'s dot is seen travelling all the way to its place`);
    rising(costYs, `row ${k}'s cost`);
    assert.ok(distinct(costYs) >= 5 && near(costYs[costYs.length - 1], CHART_BOTTOM + 30), `row ${k}'s cost is seen dropping into place`);
  });
});

test('when the line returns to the choice, the requests it leaves go back to the student in the order it passes them, and a ring closes in on the chosen dot', () => {
  const firstUp = {};
  const radii = [];
  let before = null;
  const chosen = trace.chosen[0].result;
  for (const t of momentsIn(beatOf('choose'))) {
    const drawn = drawnAt(t);
    if (before) for (const request of trace.requests) if (outlineOf(drawn, request).y < outlineOf(before, request).y - 1e-9) firstUp[request.id] ??= t;
    const ring = drawn.paths.find((item) => item.kind === 'stroke' && item.color === COLOR.green && near(item.box[2] - item.box[0], item.box[3] - item.box[1], 1e-6));
    if (ring) {
      assert.ok(near(centerOf(ring)[0], xOf(chosen.threshold)) && near(centerOf(ring)[1], yOf(chosen.accuracy)), 'the ring is on the chosen dot');
      radii.push(radiusOf(ring));
    }
    before = drawn;
  }
  const left = trace.requests.filter((request) => request.confidence > chosen.threshold).sort((one, other) => other.confidence - one.confidence);
  assert.deepEqual(Object.keys(firstUp).sort(), left.map((request) => request.id).sort(), 'exactly the requests above the choice go back to the student');
  rising(left.map((request) => firstUp[request.id]), 'the order they go back in, from the most confident');
  rising(radii.map((radius) => -radius), 'the ring');
  assert.ok(distinct(radii) >= 5 && radii[0] > 9 + CLOSE_IN / 2 && near(radii[radii.length - 1], 9), 'the ring is seen closing in on the chosen dot');
});

test('the readout and the lines at the bottom drop into place', () => {
  for (const [kind, prefix, rest] of [['shipped', 'the cascade here: 1 escalated', 228], ['choose', 'the cascade here: 4 escalated', 228],
    ['choose', 'cheapest threshold for a target of', 424], ['practice', 'practice, most accurate within a budget of', 442]]) {
    const ys = [];
    for (const t of momentsIn(beatOf(kind))) { const item = drawnAt(t).texts.find((each) => each.alpha > 0 && each.text.startsWith(prefix)); if (item) ys.push(item.y); }
    rising(ys, prefix);
    assert.ok(distinct(ys) >= 5 && near(ys[ys.length - 1], rest), `"${prefix}" drops into place`);
  }
});
