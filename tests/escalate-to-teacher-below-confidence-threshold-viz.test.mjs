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

// ------------------------------------------------------------------ further inputs
// After each rest the figure replays two further audits, each traced by the Python solution in alternate-traces.json:
// ten requests where nothing lies at or below the 0.50 that shipped, the sweep starts on three requests both models
// get right, the teacher is right wherever the student is, so the best is the teacher's own and a target of 0.99 is out
// of reach, and a budget of 4.00 is best spent on nothing; then twelve requests listed out of order, where what shipped
// hands the teacher one it gets wrong for no gain, the curve falls at 0.49, the first target is passed rather than met,
// and the cascade beats the teacher while the student still answers 0.90. Each must replay its stored trace; its
// captions must say what its audit shows; its requests, line, outlines, dots, ring and lines below must move as the
// lesson's do, at its own places; and every text must stay on the canvas and apart from the others.
import { refuse, targetsLine, budgetsLine } from '../scenarios/escalate-to-teacher-below-confidence-threshold/visuals/cascadeModel.js';

const alternateTraces = read('../scenarios/escalate-to-teacher-below-confidence-threshold/python/fixtures/alternate-traces.json');
// A further input the model refuses fails the further tests one by one and leaves the lesson's own to run.
const runOf = (input, label, stored) => {
  try {
    const own = buildTrace(input);
    return { label, data: input, stored, trace: own, timeline: buildTimeline(own) };
  } catch (error) {
    return { label, data: input, stored, error, trace: { requests: [], rows: [], chosen: [], practice: [] }, timeline: { beats: [], markers: [], duration: 0 } };
  }
};
const alternates = read('../scenarios/escalate-to-teacher-below-confidence-threshold/python/fixtures/alternate-inputs.json')
  .map((input, index) => runOf(input, `input ${index + 2}`, alternateTraces[index]));
const lessonRun = { label: 'the lesson', data, stored: expected, trace, timeline };
const sceneFor = (run, seconds) => sceneAt(run.timeline, run.trace, run.data, seconds);
const drawnFor = (run, seconds) => { const out = motionRecorder(W, H); drawScene(out.ctx, sceneFor(run, seconds)); return out; };
const beatIn = (run, kind, label) => run.timeline.beats.find((beat) => beat.kind === kind && (label === undefined || beat.label === label));
const everyMomentOf = (run) => span(0, run.timeline.duration - 1e-6);
const captionsOf = (input) => buildTimeline(buildTrace(input)).beats.map((beat) => beat.caption);
// The captions the narration's rules give an audit, written from its requests alone, without the model's trace or
// timeline: the cascade at every candidate, the stretches of the sweep, and what each one says.
const captionsFrom = (input) => {
  const f2 = (x) => x.toFixed(2);
  const list = (items) => (items.length <= 1 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`);
  const requests = [...input.requests].sort((a, b) => a.confidence - b.confidence);
  const n = requests.length;
  const cascade = (threshold) => {
    const escalated = requests.filter((request) => request.confidence <= threshold).length;
    const right = requests.filter((request) => (request.confidence <= threshold ? request.teacher_right : request.student_right)).length;
    return { threshold, escalated, accuracy: right / n, cost: 1 + (10 * escalated) / n };
  };
  const rows = [0, ...requests.map((request) => request.confidence)].map(cascade);
  const studentRight = requests.filter((request) => request.student_right).length;
  const teacherRight = requests.filter((request) => request.teacher_right).length;
  const [student, teacher] = [studentRight / n, teacherRight / n];
  const out = [`${n} audited requests, placed by the student's confidence. Green is a right answer and red a wrong one. The student alone is right on ${studentRight}, the teacher alone on ${teacherRight}, at 10 times the cost.`];
  const shipped = cascade(input.shipped);
  const sent = shipped.escalated === 0 ? 'no request goes' : (shipped.escalated === 1 ? '1 request goes' : `${shipped.escalated} requests go`);
  const record = shipped.escalated > 0 && shipped.accuracy <= student
    ? `Accuracy ${f2(shipped.accuracy)}, ${shipped.accuracy < student ? 'worse than' : 'no better than'} the student alone, at a cost of ${f2(shipped.cost)}.`
    : `Accuracy ${f2(shipped.accuracy)}, cost ${f2(shipped.cost)}.`;
  const wrong = requests.filter((request) => request.confidence > input.shipped && !request.student_right).map((request) => f2(request.confidence));
  const out2 = wrong.length === 1 ? `The student's wrong answer at ${wrong[0]} was confident enough to go out.` : `The student's wrong answers at ${list(wrong)} were confident enough to go out.`;
  out.push(`What shipped escalates at or below ${f2(input.shipped)}: ${sent} to the teacher. ${record} ${out2}`);
  const goal = input.targets[0];
  const first = rows.findIndex((row) => row.accuracy >= goal);
  const best = Math.max(...rows.map((row) => row.accuracy));
  const peakStart = rows.findIndex((row) => row.accuracy === best);
  let peakEnd = peakStart;
  while (peakEnd + 1 < rows.length && rows[peakEnd + 1].accuracy === best) peakEnd += 1;
  const cuts = [...new Set([0, first, peakStart, peakEnd + 1, rows.length])].sort((a, b) => a - b);
  const counted = ['no', 'one', 'two', 'three', 'four'];
  cuts.slice(0, -1).forEach((from, index) => {
    const part = rows.slice(from, cuts[index + 1]);
    if (from === 0) {
      let caption = `Sweep the threshold over every value the audit can tell apart, starting with ${list(part.map((row) => f2(row.threshold)))}. Each step hands one more request to the teacher: accuracy ${part.map((row) => f2(row.accuracy)).join(', ')}; cost ${f2(part[0].cost)} to ${f2(part[part.length - 1].cost)}.`;
      const falls = part.filter((row, at) => at > 0 && row.accuracy < part[at - 1].accuracy);
      if (part.every((row) => row.accuracy === part[0].accuracy)) caption += ` Both models are right on ${part.length === 2 ? 'that request' : `those ${counted[part.length - 1]}`}, so the extra cost buys nothing.`;
      else if (falls.length === 1) caption += ` At ${f2(falls[0].threshold)} it falls: the teacher is wrong on a request the student had right.`;
      out.push(caption);
    } else if (from === first) {
      const reached = part[0].accuracy === goal ? `${f2(part[0].accuracy)}, the target` : `${f2(part[0].accuracy)}, past the target of ${f2(goal)}`;
      out.push(`At ${f2(part[0].threshold)} the accuracy reaches ${reached}, with ${part[0].escalated} escalated and a cost of ${f2(part[0].cost)}. ${part.slice(1).map((row) => `${f2(row.threshold)} costs ${f2(row.cost)} for the same accuracy`).join('; ')}.`);
    } else if (from === peakStart) {
      const range = `From ${f2(part[0].threshold)} to ${f2(part[part.length - 1].threshold)} the accuracy is ${f2(best)}`;
      const alone = requests.filter((request) => request.student_right && !request.teacher_right).length;
      out.push(best > teacher
        ? `${range}, better than the teacher alone at ${f2(teacher)}: ${alone === 1 ? 'the student is right on a request the teacher gets wrong' : 'the student still answers another request it gets right and the teacher gets wrong'}.`
        : `${range}, the teacher's own, and no threshold does better: the teacher is right on every request the student gets right. Escalating everything costs ${f2(rows[rows.length - 1].cost)}, more than the teacher alone at 10.00.`);
    } else {
      out.push(`At ${f2(part[0].threshold)} that request is escalated too, and the accuracy falls back to ${f2(part[0].accuracy)}. Escalating everything costs ${f2(part[part.length - 1].cost)}, more than the teacher alone at 10.00.`);
    }
  });
  const cheapest = (target) => rows.find((row) => row.accuracy >= target) || null;
  const [chosen, other] = input.targets.map(cheapest);
  const compare = chosen.accuracy === teacher
    ? `That is the teacher's accuracy at ${f2(chosen.cost)} against 10.00.`
    : `It gives ${f2(chosen.accuracy)} at ${f2(chosen.cost)}, against the teacher's ${f2(teacher)} at 10.00.`;
  const then = other ? `A target of ${f2(input.targets[1])} gives ${f2(other.threshold)} at a cost of ${f2(other.cost)}.` : `A target of ${f2(input.targets[1])} is out of reach: no threshold does better than ${f2(best)}.`;
  out.push(`Target ${f2(goal)}: the first threshold that reaches it is the cheapest, ${f2(chosen.threshold)}. ${compare} ${then}`);
  const within = (budget) => {
    let found = null;
    for (const row of rows) {
      if (row.cost > budget) break;
      if (!found || row.accuracy > found.accuracy) found = row;
    }
    return found;
  };
  out.push(`Practice variation: a budget in place of a target. ${input.budgets.map((budget) => {
    const row = within(budget);
    return `A budget of ${f2(budget)} a request gives ${f2(row.threshold)}${row.threshold === 0 ? ', escalating nothing,' : ','} with accuracy ${f2(row.accuracy)} at a cost of ${f2(row.cost)}`;
  }).join('. ')}.`);
  return out;
};
const refusal = (input) => { try { captionsOf(input); return null; } catch (error) { return error.message; } };
const throws = (input, message, what) => assert.equal(refusal(input), message, what);
const fits = (input, what) => assert.equal(refusal(input), null, what);
const edit = (input, change) => { const out = structuredClone(input); change(out); return out; };
const by = (input, id) => input.requests.find((request) => request.id === id);
// Every caption of every input, the lesson's first, as the figure states them.
const CAPTIONS = [
  [
    "10 audited requests, placed by the student's confidence. Green is a right answer and red a wrong one. The student alone is right on 6, the teacher alone on 9, at 10 times the cost.",
    "What shipped escalates at or below 0.50: 1 request goes to the teacher. Accuracy 0.70, cost 2.00. The student's wrong answers at 0.60, 0.70 and 0.80 were confident enough to go out.",
    "Sweep the threshold over every value the audit can tell apart, starting with 0.00, 0.40, 0.55 and 0.60. Each step hands one more request to the teacher: accuracy 0.60, 0.70, 0.70, 0.80; cost 1.00 to 4.00.",
    "At 0.70 the accuracy reaches 0.90, the target, with 4 escalated and a cost of 5.00. 0.75 costs 6.00 for the same accuracy.",
    "From 0.80 to 0.90 the accuracy is 1.00, better than the teacher alone at 0.90: the student is right on a request the teacher gets wrong.",
    "At 0.92 that request is escalated too, and the accuracy falls back to 0.90. Escalating everything costs 11.00, more than the teacher alone at 10.00.",
    "Target 0.90: the first threshold that reaches it is the cheapest, 0.70. That is the teacher's accuracy at 5.00 against 10.00. A target of 0.99 gives 0.80 at a cost of 7.00.",
    "Practice variation: a budget in place of a target. A budget of 6.00 a request gives 0.70, with accuracy 0.90 at a cost of 5.00. A budget of 8.00 a request gives 0.80, with accuracy 1.00 at a cost of 7.00."],
  [
    "10 audited requests, placed by the student's confidence. Green is a right answer and red a wrong one. The student alone is right on 7, the teacher alone on 9, at 10 times the cost.",
    "What shipped escalates at or below 0.50: no request goes to the teacher. Accuracy 0.70, cost 1.00. The student's wrong answers at 0.71, 0.84 and 0.93 were confident enough to go out.",
    "Sweep the threshold over every value the audit can tell apart, starting with 0.00, 0.56, 0.62 and 0.67. Each step hands one more request to the teacher: accuracy 0.70, 0.70, 0.70, 0.70; cost 1.00 to 4.00. Both models are right on those three, so the extra cost buys nothing.",
    "At 0.71 the accuracy reaches 0.80, the target, with 4 escalated and a cost of 5.00. 0.76 costs 6.00 for the same accuracy; 0.80 costs 7.00 for the same accuracy.",
    "From 0.84 to 0.97 the accuracy is 0.90, the teacher's own, and no threshold does better: the teacher is right on every request the student gets right. Escalating everything costs 11.00, more than the teacher alone at 10.00.",
    "Target 0.80: the first threshold that reaches it is the cheapest, 0.71. It gives 0.80 at 5.00, against the teacher's 0.90 at 10.00. A target of 0.99 is out of reach: no threshold does better than 0.90.",
    "Practice variation: a budget in place of a target. A budget of 4.00 a request gives 0.00, escalating nothing, with accuracy 0.70 at a cost of 1.00. A budget of 11.00 a request gives 0.84, with accuracy 0.90 at a cost of 8.00."],
  [
    "12 audited requests, placed by the student's confidence. Green is a right answer and red a wrong one. The student alone is right on 8, the teacher alone on 10, at 10 times the cost.",
    "What shipped escalates at or below 0.55: 2 requests go to the teacher. Accuracy 0.67, no better than the student alone, at a cost of 2.67. The student's wrong answers at 0.58, 0.63 and 0.77 were confident enough to go out.",
    "Sweep the threshold over every value the audit can tell apart, starting with 0.00, 0.42, 0.49 and 0.58. Each step hands one more request to the teacher: accuracy 0.67, 0.75, 0.67, 0.75; cost 1.00 to 3.50. At 0.49 it falls: the teacher is wrong on a request the student had right.",
    "At 0.63 the accuracy reaches 0.83, past the target of 0.80, with 4 escalated and a cost of 4.33. 0.67 costs 5.17 for the same accuracy; 0.72 costs 6.00 for the same accuracy.",
    "From 0.77 to 0.86 the accuracy is 0.92, better than the teacher alone at 0.83: the student still answers another request it gets right and the teacher gets wrong.",
    "At 0.90 that request is escalated too, and the accuracy falls back to 0.83. Escalating everything costs 11.00, more than the teacher alone at 10.00.",
    "Target 0.80: the first threshold that reaches it is the cheapest, 0.63. That is the teacher's accuracy at 4.33 against 10.00. A target of 0.90 gives 0.77 at a cost of 6.83.",
    "Practice variation: a budget in place of a target. A budget of 3.00 a request gives 0.42, with accuracy 0.75 at a cost of 1.83. A budget of 7.00 a request gives 0.77, with accuracy 0.92 at a cost of 6.83."],
];
// The lesson's own captions as published before the further inputs.
const PUBLISHED = [
    "10 audited requests, placed by the student's confidence. Green is a right answer and red a wrong one. The student alone is right on 6, the teacher alone on 9, at 10 times the cost.",
    "What shipped escalates at or below 0.50: 1 request goes to the teacher. Accuracy 0.70, cost 2.00. The student's wrong answers at 0.60, 0.70 and 0.80 were confident enough to go out.",
    "Sweep the threshold over every value the audit can tell apart, starting with 0.00, 0.40, 0.55 and 0.60. Each step hands one more request to the teacher: accuracy 0.60, 0.70, 0.70, 0.80; cost 1.00 to 4.00.",
    "At 0.70 the accuracy reaches 0.90, the target, with 4 escalated and a cost of 5.00. 0.75 costs 6.00 for the same accuracy.",
    "From 0.80 to 0.90 the accuracy is 1.00, better than the teacher alone at 0.90: the student is right on a request the teacher gets wrong.",
    "At 0.92 that request is escalated too, and the accuracy falls back to 0.90. Escalating everything costs 11.00, more than the teacher alone at 10.00.",
    "Target 0.90: the first threshold that reaches it is the cheapest, 0.70. That is the teacher's accuracy at 5.00 against 10.00. A target of 0.99 gives 0.80 at a cost of 7.00.",
    "Practice variation: a budget in place of a target. A budget of 6.00 a request gives 0.70, with accuracy 0.90 at a cost of 5.00. A budget of 8.00 a request gives 0.80, with accuracy 1.00 at a cost of 7.00."];

test('the further inputs replay what the Python solution does, and their captions say what each audit shows', () => {
  assert.equal(alternates.length, 2);
  assert.deepEqual(CAPTIONS[0], PUBLISHED, "the lesson's own captions are as published");
  assert.deepEqual(timeline.beats.map((beat) => beat.caption), PUBLISHED);
  assert.deepEqual(captionsFrom(data), PUBLISHED, 'the rules the further captions are read by give the lesson its own');
  assert.doesNotThrow(() => refuse(trace, data), 'the lesson keeps every rule');
  alternates.forEach((run, index) => {
    assert.ok(!run.error, `${run.label}: ${run.error}`);
    assert.deepEqual(run.trace, run.stored, `${run.label}: the trace is the one the Python solution derives`);
    assert.deepEqual(run.timeline.beats.map((beat) => beat.caption), CAPTIONS[index + 1], `${run.label}: its captions`);
    assert.deepEqual(captionsFrom(run.data), CAPTIONS[index + 1], `${run.label}: its captions say what its requests say`);
  });
  const [second, third] = alternates;
  const alone = (run) => run.trace.requests.filter((request) => request.studentRight && !request.teacherRight).map((request) => request.id);
  assert.deepEqual([lessonRun, second, third].map(alone), [['q2'], [], ['b2', 'b10']], 'the requests only the student gets right');
  // The second: nothing at or below the 0.50 that shipped; a start on three requests both models get right; the best
  // the teacher's own, kept to the end; a request both get wrong, so 0.99 is out of reach; 4.00 best spent on nothing.
  assert.equal(second.trace.shipped.escalated, 0);
  assert.deepEqual(second.trace.rows.map((row) => row.accuracy), [0.7, 0.7, 0.7, 0.7, 0.8, 0.8, 0.8, 0.9, 0.9, 0.9, 0.9]);
  assert.equal(second.trace.rows[second.trace.rows.length - 1].accuracy, second.trace.teacher.accuracy);
  assert.deepEqual(second.trace.chosen.map((entry) => entry.result && entry.result.threshold), [0.71, null]);
  assert.deepEqual(second.trace.practice.map((entry) => entry.result.threshold), [0, 0.84]);
  // The third: listed out of order; what shipped hands the teacher two, b2 among them, which only the student gets
  // right; the curve falls at 0.49 and after 0.86; the first target is passed, not met; both targets are reached.
  assert.deepEqual(third.data.requests.map((request) => request.id).slice(0, 4), ['b7', 'b1', 'b12', 'b4']);
  assert.deepEqual(third.trace.requests.map((request) => request.id), ['b1', 'b2', 'b3', 'b4', 'b5', 'b6', 'b7', 'b8', 'b9', 'b10', 'b11', 'b12']);
  assert.deepEqual([third.trace.shipped.escalated, third.trace.shipped.accuracy], [2, third.trace.student.accuracy]);
  const falls = third.trace.rows.filter((row, index) => index > 0 && row.accuracy < third.trace.rows[index - 1].accuracy).map((row) => row.threshold);
  assert.deepEqual(falls, [0.49, 0.9]);
  assert.ok(third.trace.chosen[0].result.accuracy > third.trace.chosen[0].target);
  assert.deepEqual(third.trace.chosen.map((entry) => entry.result.threshold), [0.63, 0.77]);
  assert.deepEqual(third.trace.practice.map((entry) => entry.result.threshold), [0.42, 0.77]);
  const said = (run) => run.timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['What shipped escalates at or below 0.50: no request goes to the teacher. Accuracy 0.70, cost 1.00.',
    'Both models are right on those three, so the extra cost buys nothing.',
    "From 0.84 to 0.97 the accuracy is 0.90, the teacher's own, and no threshold does better",
    "It gives 0.80 at 5.00, against the teacher's 0.90 at 10.00. A target of 0.99 is out of reach: no threshold does better than 0.90.",
    'A budget of 4.00 a request gives 0.00, escalating nothing, with accuracy 0.70 at a cost of 1.00.']) assert.ok(said(second).includes(phrase), phrase);
  for (const phrase of ['2 requests go to the teacher. Accuracy 0.67, no better than the student alone, at a cost of 2.67.',
    'At 0.49 it falls: the teacher is wrong on a request the student had right.',
    'At 0.63 the accuracy reaches 0.83, past the target of 0.80, with 4 escalated and a cost of 4.33.',
    'the student still answers another request it gets right and the teacher gets wrong.',
    'At 0.90 that request is escalated too, and the accuracy falls back to 0.83.']) assert.ok(said(third).includes(phrase), phrase);
});

test('each further input: its timeline is a reading pace, one step for each stretch of the sweep', () => {
  for (const run of [lessonRun, ...alternates]) {
    assert.ok(run.timeline.duration >= 25 && run.timeline.duration <= 45, `${run.label}: duration ${run.timeline.duration}`);
    for (let index = 1; index < run.timeline.markers.length; index += 1) assert.ok(run.timeline.markers[index] > run.timeline.markers[index - 1]);
    for (const beat of run.timeline.beats) {
      assert.ok(beat.duration >= 3 && beat.duration <= 5.5, `${run.label}: ${beat.kind} lasts ${beat.duration} seconds`);
      assert.ok(beat.caption.length / beat.duration <= 60 + 1e-9, `${run.label}: the ${beat.kind} caption, ${beat.caption.length} characters in ${beat.duration} seconds, reads no faster than the lesson's practice`);
    }
  }
  // The lesson's practice caption sets that pace: 204 characters in 3.4 seconds.
  assert.deepEqual([beatOf('practice').caption.length, beatOf('practice').duration], [204, 3.4]);
  const [second, third] = alternates;
  assert.deepEqual(second.timeline.beats.map((beat) => beat.kind), ['intro', 'shipped', 'sweep', 'sweep', 'sweep', 'choose', 'practice']);
  assert.deepEqual(third.timeline.beats.map((beat) => beat.kind), ['intro', 'shipped', 'sweep', 'sweep', 'sweep', 'sweep', 'choose', 'practice']);
  assert.deepEqual(alternates.map((run) => run.timeline.beats.filter((beat) => beat.kind === 'sweep').map((beat) => [beat.from, beat.to])),
    [[[0, 4], [4, 7], [7, 11]], [[0, 4], [4, 7], [7, 10], [10, 13]]]);
  for (const run of alternates) assert.equal(run.timeline.beats.filter((beat) => beat.kind === 'sweep').at(-1).to, run.trace.rows.length, `${run.label}: the sweep covers every candidate`);
  // A caption longer than the lesson's at its step is held long enough to read at that pace.
  for (const beat of [beatIn(second, 'practice'), beatIn(third, 'shipped')]) {
    assert.ok(near(beat.duration, beat.caption.length / 60), `${beat.kind}: ${beat.caption.length} characters held ${beat.duration} seconds`);
    assert.ok(beat.duration > beatOf(beat.kind).duration);
  }
});

test("each further input: refuse() turns away what the canvas has no room for, and draws what just fits", () => {
  const [second, third] = alternates.map((run) => run.data);
  fits(second, 'input 2');
  fits(third, 'input 3');
  // The axis: a square right of the line at 0.00 from 0.33 (at 0.32 it would stand under it), no label that reads
  // 1.00 as .00, two decimals, one request a confidence.
  fits(edit(third, (out) => { by(out, 'b1').confidence = 0.33; }), 'a request at 0.33');
  throws(edit(third, (out) => { by(out, 'b1').confidence = 0.32; }), 'the request at 0.32 would stand under the line at 0.00', 'a request at 0.32');
  fits(edit(third, (out) => { by(out, 'b12').confidence = 0.99; }), 'a request at 0.99');
  throws(edit(third, (out) => { by(out, 'b12').confidence = 1; }), 'the confidence 1.00 would be labelled .00', 'a request at 1.00');
  throws(edit(third, (out) => { by(out, 'b5').confidence = 0.675; }), 'the confidence 0.675 of b5 has more than two decimals; its label shows two', 'three decimals');
  throws(edit(third, (out) => { by(out, 'b3').confidence = 0.63; }), 'b4 and b3 share the confidence 0.63; each step hands one request to the teacher', 'two requests at one confidence');
  // Labels 0.02 apart have room (0.95 beside 0.97), 0.01 apart they do not; the costs under two neighbours need room
  // by their lengths: 9.33 and 10.17 have it 0.03 apart (0.90 and 0.93), not 0.02.
  fits(edit(second, (out) => { by(out, 'a8').confidence = 0.95; }), 'labels 0.02 apart');
  throws(edit(second, (out) => { by(out, 'a8').confidence = 0.96; }), 'the labels of 0.96 and 0.97 would meet', 'labels 0.01 apart');
  fits(edit(third, (out) => { by(out, 'b11').confidence = 0.93; }), 'costs of four and five characters 0.03 apart');
  throws(edit(third, (out) => { by(out, 'b11').confidence = 0.92; }), 'the costs under 0.90 and 0.92 would meet', 'the same costs 0.02 apart');
  // The chart: every dot above its bottom edge (0.60 is, 0.50 is not) and the first target's dashed line on it.
  fits(edit(second, (out) => { by(out, 'a5').student_right = false; }), 'the student alone at 0.60');
  throws(edit(second, (out) => { by(out, 'a5').student_right = false; by(out, 'a2').student_right = false; }), 'the accuracy 0.50 at 0.00 would sit on the bottom edge of the chart', 'the student alone at 0.50');
  throws(edit(second, (out) => { out.targets = [0.5, 0.99]; }), 'the target 0.50 would draw its dashed line off the chart', 'a target of 0.50');
  throws(edit(second, (out) => { out.targets = [0.51, 0.99]; }), 'the student alone reaches the target 0.51; the sweep would show it reached', 'a target of 0.51 is on the chart');
  throws(edit(second, (out) => { out.targets = [1.01, 0.99]; }), 'the target 1.01 would draw its dashed line off the chart', 'a target of 1.01');
  // The ring around the choice, at its widest, clear of the chart's heading: around an accuracy of 0.97 it is, around
  // 0.98 it is not, and a target of 1.00 met at the lesson's best would put it there.
  throws(edit(data, (out) => { out.targets = [1, 0.99]; }), "the ring around 0.80 would run into the chart's heading", 'a target of 1.00');
  const ringAround = (accuracy) => { const edited = structuredClone(alternates[1].trace); edited.chosen[0].result.accuracy = accuracy; return () => refuse(edited, third); };
  assert.doesNotThrow(ringAround(0.97));
  assert.throws(ringAround(0.98), { message: "the ring around 0.63 would run into the chart's heading" });
  // The lines below: 132 characters fit between the margin and the right edge, with room for a wider monospace. Only
  // absurd budgets reach that: a million and ten thousand a request make 132 characters, a million and a hundred
  // thousand 133.
  const budgets = (pair) => edit(third, (out) => { out.budgets = pair; });
  assert.equal(budgetsLine(buildTrace(budgets([1000000, 10000])).practice).length, 132);
  fits(budgets([1000000, 10000]), 'a line of 132 characters');
  throws(budgets([1000000, 100000]), 'the line of the budgets, 133 characters, would run past the canvas', 'a line of 133');
  // No real target makes its line that long; an edited trace shows the rule holds for it as well.
  const targets = (cost) => { const edited = structuredClone(alternates[0].trace); edited.chosen[1].result = { threshold: 0.97, escalated: 10, accuracy: 0.9, cost }; return edited; };
  assert.deepEqual([targetsLine(targets(1e18).chosen).length, targetsLine(targets(1e19).chosen).length], [132, 133]);
  assert.doesNotThrow(() => refuse(targets(1e18), second));
  assert.throws(() => refuse(targets(1e19), second), { message: 'the line of the targets, 133 characters, would run past the canvas' });
});

test('each further input: refuse() turns away what the captions cannot state truthfully, and keeps what they can', () => {
  const [second, third] = alternates.map((run) => run.data);
  // The prices run_cascade charges, and the two targets and two budgets the captions and the lines below name.
  throws(edit(second, (out) => { out.teacherCost = 20; }), 'the student costs 1 and the teacher 20; run_cascade prices them at 1 and 10', 'a teacher at 20');
  throws(edit(second, (out) => { out.studentCost = 2; }), 'the student costs 2 and the teacher 10; run_cascade prices them at 1 and 10', 'a student at 2');
  throws(edit(second, (out) => { out.targets = [0.8]; }), '1 target; the captions and the line below name two', 'one target');
  throws(edit(second, (out) => { out.targets = [0.8, 0.9, 0.99]; }), '3 targets; the captions and the line below name two', 'three targets');
  throws(edit(second, (out) => { out.budgets = [4]; }), '1 budget; the practice line names two', 'one budget');
  throws(edit(second, (out) => { out.budgets = [4, 8, 11]; }), '3 budgets; the practice line names two', 'three budgets');
  // What shipped: a threshold of two decimals between 0 and 1, above which a wrong answer still goes out.
  fits(edit(second, (out) => { out.shipped = 0.01; }), 'shipped at 0.01');
  throws(edit(second, (out) => { out.shipped = 0; }), 'the threshold that shipped, 0, is not one the line can stand on', 'shipped at 0');
  throws(edit(second, (out) => { out.shipped = 1; }), 'the threshold that shipped, 1, is not one the line can stand on', 'shipped at 1');
  throws(edit(second, (out) => { out.shipped = 0.555; }), 'the threshold that shipped, 0.555, is not one the line can stand on', 'shipped at 0.555');
  fits(edit(second, (out) => { out.shipped = 0.92; }), 'a wrong answer above 0.92');
  throws(edit(second, (out) => { out.shipped = 0.93; }), 'every answer the student keeps above 0.93 is right; the caption names the wrong ones that went out', 'none above 0.93');
  // Targets and budgets of two decimals, a first target some threshold reaches, budgets that buy the student at least.
  throws(edit(second, (out) => { out.targets = [0.805, 0.99]; }), '0.805 has more than two decimals; the captions show two', 'a first target of three decimals');
  throws(edit(second, (out) => { out.targets = [0.8, 0.995]; }), '0.995 has more than two decimals; the captions show two', 'a second target of three decimals');
  fits(edit(second, (out) => { out.budgets = [4.5, 11]; }), 'a budget of 4.50');
  throws(edit(second, (out) => { out.budgets = [4.125, 11]; }), '4.125 has more than two decimals; the captions show two', 'a budget of three decimals');
  throws(edit(second, (out) => { out.targets = [0.95, 0.99]; }), 'no threshold reaches the target 0.95; the line comes to rest on the one that does', 'a first target out of reach');
  fits(edit(second, (out) => { out.budgets = [1, 11]; }), 'a budget of 1.00 buys the student alone');
  throws(edit(second, (out) => { out.budgets = [0.99, 11]; }), 'a budget of 0.99 buys nothing: the student alone costs 1.00', 'a budget of 0.99');
  // The sweep: the target reached after the student alone (0.71 is, 0.70 is not) and before the best (0.80 is, 0.81
  // is not); two to four candidates a step (a fifth both get right at the start makes five, a target met at once one).
  fits(edit(second, (out) => { out.targets = [0.71, 0.99]; }), 'a target of 0.71');
  throws(edit(second, (out) => { out.targets = [0.7, 0.99]; }), 'the student alone reaches the target 0.70; the sweep would show it reached', 'a target of 0.70');
  throws(edit(second, (out) => { out.targets = [0.81, 0.99]; }), 'the target 0.81 is first reached at the best accuracy, 0.90; the captions reach it before the best', 'a target of 0.81');
  throws(edit(second, (out) => { out.requests.push({ id: 'a11', confidence: 0.5, student_right: true, teacher_right: true }); }),
    'the stretch from 0.00 to 0.67 has 5 candidates; a step of the sweep shows two to four', 'five candidates in a step');
  throws(edit(third, (out) => { out.targets = [0.75, 0.9]; }), 'the stretch from 0.00 to 0.00 has 1 candidate; a step of the sweep shows two to four', 'one candidate in a step');
  // One accuracy from the target to the best, and a start that changes nothing only where both models are right.
  throws(edit(third, (out) => { by(out, 'b6').student_right = false; out.targets = [0.75, 0.9]; }), 'the accuracy changes between 0.63 and 0.77; the caption says the same accuracy', 'a change before the best');
  throws(edit(second, (out) => { Object.assign(by(out, 'a2'), { student_right: false, teacher_right: false }); out.targets = [0.7, 0.99]; }),
    'both models are wrong at 0.62; the caption says both are right before the target', 'a flat start on a request both get wrong');
  // The best: above the teacher by the one request the student still answers, or the teacher's own where the teacher
  // is right wherever the student is.
  throws(edit(third, (out) => { by(out, 'b11').teacher_right = false; }), 'at 0.77 the student still answers 2 requests it gets right and the teacher wrong; the captions follow one', 'two kept at the best');
  throws(edit(second, (out) => { Object.assign(by(out, 'a8'), { student_right: true, teacher_right: false }); Object.assign(by(out, 'a3'), { student_right: false, teacher_right: true }); }),
    'no threshold beats the teacher, though the student is right on 1 request the teacher gets wrong; the caption says the teacher is right wherever the student is', 'the best the teacher\'s own, with one the student alone gets right');
});

test('the captions neither further input shows are written by the same rules', () => {
  const [second, third] = alternates.map((run) => run.data);
  const cases = [
    [edit(third, (out) => { by(out, 'b1').student_right = true; }), 'What shipped escalates at or below 0.55: 2 requests go to the teacher. Accuracy 0.67, worse than the student alone, at a cost of 2.67.'],
    [edit(third, (out) => { out.shipped = 0.7; }), "What shipped escalates at or below 0.70: 5 requests go to the teacher. Accuracy 0.83, cost 5.17. The student's wrong answer at 0.77 was confident enough to go out."],
    [edit(second, (out) => { out.requests = out.requests.filter((request) => request.id !== 'a2' && request.id !== 'a9'); out.targets = [0.75, 0.99]; }),
      'Both models are right on that request, so the extra cost buys nothing.'],
    [edit(second, (out) => { by(out, 'a9').confidence = 0.73; }), 'Both models are right on those two, so the extra cost buys nothing.'],
  ];
  for (const [input, caption] of cases) {
    const captions = captionsOf(input);
    assert.ok(captions.some((each) => each.includes(caption)), caption);
    assert.deepEqual(captions, captionsFrom(input), caption);
  }
});

test('each further input: each request drops into place, the least confident first', () => {
  for (const run of alternates) {
    const intro = beatIn(run, 'intro');
    const firsts = [];
    for (const request of run.trace.requests) {
      const ys = [];
      let first = null;
      for (const t of momentsIn(intro)) {
        const square = drawnFor(run, t).rects.find((item) => item.w === MARK && item.alpha > 0 && near(item.x, xOf(request.confidence) - MARK / 2) && item.y < TEACHER_Y - 10);
        if (square) { ys.push(square.y); first ??= t; }
      }
      rising(ys, `${run.label}: ${request.id}`);
      assert.ok(distinct(ys) >= 5 && ys[0] < STUDENT_Y - DROP / 2 && near(ys[ys.length - 1], STUDENT_Y), `${run.label}: ${request.id} is seen dropping into place`);
      firsts.push(first);
    }
    firsts.forEach((first, index) => index === 0 || assert.ok(first > firsts[index - 1], `${run.label}: one after another`));
    assert.deepEqual(run.trace.requests.map((request) => request.confidence), run.data.requests.map((request) => request.confidence).sort((a, b) => a - b), `${run.label}: in the order of confidence`);
  }
});

test('each further input: the line glides in from the left to where it shipped, the band grows with it, and the requests at or below it go to the teacher once the line has reached them', () => {
  const below = (run) => run.trace.requests.filter((request) => request.confidence <= run.data.shipped);
  assert.deepEqual(alternates.map((run) => below(run).map((request) => request.id)), [[], ['b1', 'b2']]);
  for (const run of alternates) {
    const shipped = beatIn(run, 'shipped');
    const xs = [];
    const widths = [];
    const going = new Map(below(run).map((request) => [request.id, { ys: [], reached: Infinity, moved: Infinity }]));
    for (const t of momentsIn(shipped)) {
      const drawn = drawnFor(run, t);
      const line = lineOf(drawn);
      const band = drawn.rects.find((item) => item.color === COLOR.amber && near(item.alpha, 0.1));
      assert.ok(near(band.x + band.w, line.box[0], 1e-6), `${run.label}: the band reaches the line`);
      xs.push(line.box[0]);
      widths.push(band.w);
      for (const request of below(run)) {
        const path = going.get(request.id);
        if (hasReached(line, request)) path.reached = Math.min(path.reached, t);
        const outline = outlineOf(drawn, request);
        path.ys.push(outline.y);
        if (outline.y > STUDENT_Y - 2 + 1e-9) path.moved = Math.min(path.moved, t);
      }
    }
    rising(xs, `${run.label}: the line`);
    rising(widths, `${run.label}: the band`);
    assert.ok(distinct(xs) >= 5 && near(xs[0], ZERO_X + LINE_OFFSET) && near(xs[xs.length - 1], xOf(run.data.shipped) + LINE_OFFSET), `${run.label}: the line is seen gliding from the left to ${run.data.shipped}`);
    for (const [id, { ys, reached, moved }] of going) {
      rising(ys, `${run.label}: ${id}'s outline`);
      assert.ok(distinct(ys) >= 5 && near(ys[0], STUDENT_Y - 2) && near(ys[ys.length - 1], TEACHER_Y - 2), `${run.label}: ${id}'s outline is seen moving down to the teacher's square`);
      assert.ok(Number.isFinite(moved) && moved >= reached, `${run.label}: ${id}'s outline moves only once the line has reached it`);
    }
    const end = drawnFor(run, shipped.start + shipped.duration - 0.01);
    for (const request of run.trace.requests) {
      assert.ok(near(outlineOf(end, request).y, request.confidence <= run.data.shipped ? TEACHER_Y - 2 : STUDENT_Y - 2), `${run.label}: ${request.id}'s answer`);
    }
  }
  const third = alternates[1];
  const [b1, b2] = below(third).map((request) => {
    for (const t of momentsIn(beatIn(third, 'shipped'))) if (outlineOf(drawnFor(third, t), request).y > STUDENT_Y - 2 + 1e-9) return t;
    return Infinity;
  });
  assert.ok(b1 < b2, 'b1, the less confident, goes to the teacher first');
});

test('each further input: the sweep plots one more row at a time, and the requests escalated are those at or below the line', () => {
  for (const run of alternates) {
    const sweeps = run.timeline.beats.filter((beat) => beat.kind === 'sweep');
    const last = sweeps[sweeps.length - 1];
    let previous = 0;
    for (let t = sweeps[0].start; t < last.start + last.duration; t += 0.05) {
      const at = sceneFor(run, t);
      assert.ok(at.plotted >= previous && at.plotted - previous <= 1, `${run.label}: one more row at a time (${t})`);
      previous = at.plotted;
      if (at.plotted === 0) { assert.equal(at.threshold, null); continue; }
      const row = run.stored.rows[at.plotted - 1];
      assert.equal(at.threshold, row.threshold, `${run.label}: the line stands on the latest row`);
      assert.deepEqual(at.result, row, `${run.label}: the numbers shown are that row`);
      const escalated = at.requests.filter((request) => request.escalated);
      assert.equal(escalated.length, row.escalated);
      assert.ok(escalated.every((request) => request.confidence <= row.threshold));
      assert.equal(at.chosen, 0, `${run.label}: no choice before the sweep is over`);
    }
    assert.equal(previous, run.stored.rows.length);
  }
});

test('each further input: an outline moves down only once the line has reached its request, and up only once the line has left it; a row is plotted only once the line stands on it', () => {
  const back = (run) => run.trace.requests.filter((request) => request.confidence <= run.data.shipped || request.confidence > run.trace.chosen[0].result.threshold).map((request) => request.id).sort();
  assert.deepEqual(alternates.map(back), [['a1', 'a10', 'a3', 'a6', 'a7', 'a8'], ['b1', 'b10', 'b11', 'b12', 'b2', 'b5', 'b6', 'b7', 'b8', 'b9']]);
  for (const run of alternates) {
    let before = null;
    const downs = new Set();
    const ups = new Set();
    for (const t of everyMomentOf(run)) {
      const now = sceneFor(run, t);
      const drawn = drawnFor(run, t);
      const line = lineOf(drawn);
      if (before) {
        run.trace.requests.forEach((request, index) => {
          if (now.requests[index].appear < 1 || before.scene.requests[index].appear < 1) return;
          const [was, is] = [outlineOf(before.drawn, request).y, outlineOf(drawn, request).y];
          assert.ok(is >= STUDENT_Y - 2 - 1e-9 && is <= TEACHER_Y - 2 + 1e-9, `${run.label}: the outline stays between the two squares`);
          if (is > was + 1e-9) { assert.ok(hasReached(line, request), `${run.label}: ${request.id}'s outline moves down only once the line has reached it (${t.toFixed(2)})`); downs.add(request.id); }
          if (is < was - 1e-9) { assert.ok(!hasReached(line, request), `${run.label}: ${request.id}'s outline moves up only once the line has left it (${t.toFixed(2)})`); ups.add(request.id); }
        });
        if (now.plotted > before.scene.plotted) {
          const row = now.rows[now.plotted - 1];
          assert.ok(near(line.box[0], xOf(row.threshold) + LINE_OFFSET, 1e-6), `${run.label}: the line stands on ${row.threshold} when its row is plotted (${t.toFixed(2)})`);
        }
      }
      before = { scene: now, drawn };
    }
    assert.deepEqual([...downs].sort(), run.trace.requests.map((request) => request.id).sort(), `${run.label}: every request is seen going to the teacher`);
    assert.deepEqual([...ups].sort(), back(run), `${run.label}: those below what shipped come back when the line returns to the start, and those above the choice when it returns to the choice`);
  }
});

test('each further input: in the sweep the line glides back to the start, then from each candidate to the next, and rests on each as its row is plotted', () => {
  for (const run of alternates) {
    const stops = [run.data.shipped, ...run.trace.rows.map((row) => row.threshold)].map((threshold) => xOf(threshold) + LINE_OFFSET);
    const legs = run.trace.rows.map(() => []);
    for (const beat of run.timeline.beats.filter((each) => each.kind === 'sweep')) {
      for (const t of momentsIn(beat)) {
        const x = lineOf(drawnFor(run, t)).box[0];
        const { plotted } = sceneFor(run, t);
        if (plotted === run.trace.rows.length) { assert.ok(near(x, stops[stops.length - 1], 1e-6), `${run.label}: the line stays on the last candidate (${t.toFixed(2)})`); continue; }
        const [from, to] = [stops[plotted], stops[plotted + 1]];
        assert.ok(x >= Math.min(from, to) - 1e-6 && x <= Math.max(from, to) + 1e-6, `${run.label}: on its way from one stop to the next (${t.toFixed(2)})`);
        legs[plotted].push(x);
      }
    }
    legs.forEach((xs, k) => {
      const toward = Math.sign(stops[k + 1] - stops[k]);
      rising(xs.map((x) => x * toward), `${run.label}: the leg to ${run.trace.rows[k].threshold}`);
      const between = xs.filter((x) => Math.abs(x - stops[k]) > 1e-6 && Math.abs(x - stops[k + 1]) > 1e-6);
      assert.ok(distinct(between) >= 5, `${run.label}: the line is seen gliding to ${run.trace.rows[k].threshold}`);
    });
    assert.equal(Math.sign(stops[1] - stops[0]), -1, `${run.label}: the first leg goes back from where it shipped to the start`);
  }
});

test('each further input: each new dot travels straight from the dot before it to its place, drawing its piece of the curve, and its cost drops in under it', () => {
  const placeOf = (row) => [xOf(row.threshold), yOf(row.accuracy)];
  for (const run of alternates) {
    const moments = everyMomentOf(run);
    run.trace.rows.forEach((row, k) => {
      const [x1, y1] = placeOf(row);
      const [x0, y0] = k === 0 ? [x1, CHART_BOTTOM] : placeOf(run.trace.rows[k - 1]);
      const shares = [];
      const costYs = [];
      for (const t of moments) {
        const now = sceneFor(run, t);
        if (now.beat !== 'sweep' || now.plotted !== k + 1) continue;
        const drawn = drawnFor(run, t);
        const dots = drawn.paths.filter((item) => item.kind === 'fill' && near(radiusOf(item), 4) && centerOf(item)[1] > CHART_TOP - 10 && centerOf(item)[1] < CHART_BOTTOM + 5);
        assert.equal(dots.length, k + 1, `${run.label}: ${k + 1} dots once row ${k} is plotted`);
        dots.slice(0, k).forEach((dot, index) => assert.deepEqual(centerOf(dot), placeOf(run.trace.rows[index]), `${run.label}: the dots before it stand still`));
        const [cx, cy] = centerOf(dots[k]);
        const share = k === 0 ? (cy - y0) / (y1 - y0) : (cx - x0) / (x1 - x0);
        assert.ok(near(k === 0 ? cx : cy, k === 0 ? x0 : y0 + (y1 - y0) * share, 1e-6), `${run.label}: row ${k}'s dot keeps to the straight way`);
        shares.push(share);
        const curve = drawn.paths.find((item) => item.kind === 'stroke' && item.color === COLOR.green && item.box[3] - item.box[1] !== item.box[2] - item.box[0]);
        if (k > 0) assert.ok(near(curve.box[2], Math.max(cx, ...run.trace.rows.slice(0, k).map((other) => xOf(other.threshold))), 1e-6), `${run.label}: the curve reaches the travelling dot`);
        const cost = drawn.texts.find((item) => item.text === String(Math.round(row.cost * 100) / 100) && near(item.x, x1) && item.alpha > 0);
        if (cost) costYs.push(cost.y);
      }
      rising(shares, `${run.label}: row ${k}'s dot`);
      assert.ok(distinct(shares) >= 5 && near(shares[0], 0, 0.05) && near(shares[shares.length - 1], 1), `${run.label}: row ${k}'s dot is seen travelling all the way to its place`);
      rising(costYs, `${run.label}: row ${k}'s cost`);
      assert.ok(distinct(costYs) >= 5 && near(costYs[costYs.length - 1], CHART_BOTTOM + 30), `${run.label}: row ${k}'s cost is seen dropping into place`);
    });
  }
});

test('each further input: when the line returns to the choice, the requests it leaves go back to the student in the order it passes them, and a ring closes in on the chosen dot', () => {
  for (const run of alternates) {
    const firstUp = {};
    const radii = [];
    let before = null;
    const chosen = run.trace.chosen[0].result;
    for (const t of momentsIn(beatIn(run, 'choose'))) {
      const drawn = drawnFor(run, t);
      if (before) for (const request of run.trace.requests) if (outlineOf(drawn, request).y < outlineOf(before, request).y - 1e-9) firstUp[request.id] ??= t;
      const ring = drawn.paths.find((item) => item.kind === 'stroke' && item.color === COLOR.green && near(item.box[2] - item.box[0], item.box[3] - item.box[1], 1e-6));
      if (ring) {
        assert.ok(near(centerOf(ring)[0], xOf(chosen.threshold)) && near(centerOf(ring)[1], yOf(chosen.accuracy)), `${run.label}: the ring is on the chosen dot`);
        radii.push(radiusOf(ring));
      }
      before = drawn;
    }
    const left = run.trace.requests.filter((request) => request.confidence > chosen.threshold).sort((one, other) => other.confidence - one.confidence);
    assert.deepEqual(Object.keys(firstUp).sort(), left.map((request) => request.id).sort(), `${run.label}: exactly the requests above the choice go back to the student`);
    rising(left.map((request) => firstUp[request.id]), `${run.label}: the order they go back in, from the most confident`);
    rising(radii.map((radius) => -radius), `${run.label}: the ring`);
    assert.ok(distinct(radii) >= 5 && radii[0] > 9 + CLOSE_IN / 2 && near(radii[radii.length - 1], 9), `${run.label}: the ring is seen closing in on the chosen dot`);
  }
});

test('each further input: the readout and the lines at the bottom drop into place, saying its own numbers', () => {
  const say = (result) => `the cascade here: ${result.escalated} escalated, accuracy ${result.accuracy.toFixed(2)}, cost ${result.cost.toFixed(2)}`;
  const either = (result) => (result ? `${result.threshold.toFixed(2)} (accuracy ${result.accuracy.toFixed(2)}, cost ${result.cost.toFixed(2)})` : 'none reaches it');
  const below = (run) => [`cheapest threshold for a target of ${run.stored.chosen.map((entry) => `${entry.target.toFixed(2)}: ${either(entry.result)}`).join('; of ')}`,
    `practice, most accurate within a budget of ${run.stored.practice.map((entry) => `${entry.budget.toFixed(2)}: ${either(entry.result)}`).join('; of ')}`];
  assert.deepEqual(below(alternates[0]), ['cheapest threshold for a target of 0.80: 0.71 (accuracy 0.80, cost 5.00); of 0.99: none reaches it',
    'practice, most accurate within a budget of 4.00: 0.00 (accuracy 0.70, cost 1.00); of 11.00: 0.84 (accuracy 0.90, cost 8.00)']);
  for (const run of alternates) {
    const [targetsText, budgetsText] = below(run);
    for (const [kind, text, rest] of [['shipped', say(run.stored.shipped), 228], ['choose', say(run.stored.chosen[0].result), 228], ['choose', targetsText, 424], ['practice', budgetsText, 442]]) {
      const ys = [];
      for (const t of momentsIn(beatIn(run, kind))) { const item = drawnFor(run, t).texts.find((each) => each.alpha > 0 && each.text === text); if (item) ys.push(item.y); }
      rising(ys, `${run.label}: ${text}`);
      assert.ok(distinct(ys) >= 5 && near(ys[ys.length - 1], rest), `${run.label}: "${text}" drops into place`);
    }
  }
});

test('each further input: the line comes to rest on the chosen threshold, and the final scene holds everything', () => {
  for (const run of alternates) {
    const choose = beatIn(run, 'choose');
    const chosen = run.stored.chosen[0].result;
    const moving = sceneFor(run, choose.start + 0.7);
    assert.ok(moving.threshold < run.stored.rows[run.stored.rows.length - 1].threshold && moving.threshold > chosen.threshold, `${run.label}: the line is on its way back`);
    assert.equal(moving.result, null);
    const settled = sceneFor(run, choose.start + choose.duration - 0.01);
    assert.deepEqual([settled.threshold, settled.result, settled.chosen], [chosen.threshold, chosen, 1]);
    assert.equal(sceneFor(run, beatIn(run, 'practice').start).practice, 0);
    const end = sceneFor(run, run.timeline.duration);
    assert.equal(end.finished, true);
    assert.deepEqual([end.threshold, end.plotted, end.chosen, end.practice, end.shippedNote], [chosen.threshold, run.stored.rows.length, 1, 1, 0]);
    assert.deepEqual(end.rows, run.stored.rows);
    assert.deepEqual(end.chosenResults, run.stored.chosen);
    assert.deepEqual(end.practiceResults, run.stored.practice);
    assert.deepEqual(end.requests.filter((request) => request.escalated).map((request) => request.id),
      run.stored.requests.filter((request) => request.confidence <= chosen.threshold).map((request) => request.id));
    const drawn = drawnFor(run, run.timeline.duration);
    const dots = drawn.paths.filter((item) => item.kind === 'fill' && near(radiusOf(item), 4));
    assert.deepEqual(dots.map(centerOf), run.stored.rows.map((row) => [xOf(row.threshold), yOf(row.accuracy)]), `${run.label}: a dot for every row, at its place`);
    assert.deepEqual(dots.map((dot) => dot.color), run.stored.rows.map((row) => (row.accuracy >= run.data.targets[0] ? COLOR.green : COLOR.dim)), `${run.label}: green where the target is reached`);
    for (const row of run.stored.rows) assert.ok(drawn.texts.some((item) => item.text === String(Math.round(row.cost * 100) / 100) && near(item.x, xOf(row.threshold)) && near(item.y, CHART_BOTTOM + 30)), `${run.label}: the cost of ${row.threshold}`);
    for (const request of run.stored.requests) assert.ok(drawn.texts.some((item) => item.text === request.confidence.toFixed(2).slice(1) && near(item.x, xOf(request.confidence))), `${run.label}: the label of ${request.id}`);
    assert.ok(drawn.texts.some((item) => item.text === `at or below ${chosen.threshold.toFixed(2)}: the teacher answers`), `${run.label}: the line's label`);
  }
  // Every input here reaches its target on the fifth candidate; an audit that reaches it on the fourth or the third
  // comes to rest there as well.
  const second = alternates[0].data;
  const sooner = [edit(second, (out) => { by(out, 'a9').confidence = 0.73; }),
    edit(second, (out) => { out.requests = out.requests.filter((request) => request.id !== 'a2' && request.id !== 'a9'); out.targets = [0.75, 0.99]; })].map((input) => runOf(input, 'sooner', null));
  assert.deepEqual([lessonRun, ...alternates, ...sooner].map((run) => run.trace.rows.findIndex((row) => row.threshold === run.trace.chosen[0].result.threshold)), [4, 4, 4, 3, 2]);
  for (const run of sooner) {
    const end = sceneFor(run, run.timeline.duration);
    const chosen = run.trace.chosen[0].result;
    assert.deepEqual([end.threshold, end.result], [chosen.threshold, chosen]);
    assert.deepEqual(end.requests.filter((request) => request.escalated).map((request) => request.id),
      run.trace.requests.filter((request) => request.confidence <= chosen.threshold).map((request) => request.id));
  }
});

test('each further input: every sampled moment is consistent: its requests in order, values in range, the line on the axis', () => {
  for (const run of alternates) {
    const count = run.data.requests.length;
    const top = Math.max(...run.data.requests.map((request) => request.confidence));
    for (let t = 0; t <= run.timeline.duration; t += 0.2) {
      const at = sceneFor(run, t);
      assert.ok(at.caption.length > 20, `${run.label}: caption at ${t}`);
      assert.equal(at.requests.length, count);
      assert.deepEqual(at.requests.map((request) => request.confidence), run.stored.requests.map((request) => request.confidence));
      for (const value of [at.chosen, at.practice, at.shippedNote, at.plotting, at.costIn, at.readoutIn, ...at.requests.map((request) => request.appear), ...at.requests.map((request) => request.outline)]) assert.ok(value >= 0 && value <= 1);
      assert.ok(at.plotted >= 0 && at.plotted <= run.stored.rows.length);
      if (at.threshold !== null) assert.ok(at.threshold >= 0 && at.threshold <= top, `${run.label}: the threshold ${at.threshold} at ${t}`);
      if (at.lineX !== null) assert.ok(at.lineX >= ZERO_X - 1e-9 && at.lineX <= xOf(top) + 1e-9, `${run.label}: the line on the axis at ${t}`);
      if (at.practice > 0 && !at.finished) assert.equal(at.chosen, 1);
    }
    const xs = run.stored.rows.map((row) => xOf(row.threshold));
    assert.deepEqual(xs.slice().sort((a, b) => a - b), xs, `${run.label}: thresholds are laid out left to right`);
    assert.ok(xs[0] > 60 && xs[xs.length - 1] < W - 40);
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
// By the site's rule a text past an edge counts at once, and an overlap once it adds up to a second and a half of
// tenths or is there on a frame a reader rests on (the start of a step, the finished picture).
const lastingIn = (run) => {
  const resting = new Set([...run.timeline.markers, run.timeline.duration]);
  const times = [...resting];
  for (let t = 0; t < run.timeline.duration; t += 0.1) times.push(t);
  const seen = new Map();
  for (const t of times) {
    for (const finding of crowdedIn(drawnFor(run, t))) {
      const entry = seen.get(finding) || { frames: 0, resting: false };
      entry.frames += 1;
      entry.resting = entry.resting || resting.has(t);
      seen.set(finding, entry);
    }
  }
  return [...seen].filter(([finding, entry]) => finding.endsWith('leaves the canvas') || entry.frames * 0.1 >= 1.5 || entry.resting).map(([finding]) => finding);
};
// On the frames a reader rests on, strictly: any visible text past an edge, and any two visible texts that meet at all.
const strictIn = (drawn) => {
  const texts = drawn.texts.filter((item) => item.alpha > 0 && item.text.trim()).map((item) => ({ item, box: boxOf(item) }));
  const out = texts.filter(({ box }) => outside(box)).map(({ item }) => `"${item.text}" leaves the canvas`);
  texts.forEach(({ item, box }, i) => texts.slice(i + 1).forEach((other) => { if (meets(box, other.box)) out.push(`"${item.text}" meets "${other.item.text}"`); }));
  return out;
};
const restingOf = (run) => [...new Set([...run.timeline.beats.flatMap((beat) => [beat.start, beat.start + beat.duration - 0.01]), run.timeline.duration])];
// Every fillRect, strokeRect, fillText and filled or stroked path of one frame, in the order drawn.
const drawnInOrder = (run, seconds) => {
  const ops = [];
  const state = { fillStyle: '#000', strokeStyle: '#000', globalAlpha: 1, font: '10px mono', textAlign: 'left' };
  let box = null;
  const grow = (x, y) => { box = box ? [Math.min(box[0], x), Math.min(box[1], y), Math.max(box[2], x), Math.max(box[3], y)] : [x, y, x, y]; };
  const methods = {
    fillRect: (x, y, w, h) => ops.push({ kind: 'rect', box: [x, y, x + w, y + h], color: state.fillStyle }),
    strokeRect: (x, y, w, h) => ops.push({ kind: 'frame', box: [x, y, x + w, y + h], color: state.strokeStyle }),
    fillText: (text, x, y) => { const item = { text: String(text), x, y, alpha: state.globalAlpha, align: state.textAlign, font: state.font }; ops.push({ kind: 'text', item, box: boxOf(item) }); },
    beginPath: () => { box = null; },
    moveTo: grow,
    lineTo: grow,
    arc: (x, y, r) => { grow(x - r, y - r); grow(x + r, y + r); },
    fill: () => box && ops.push({ kind: 'fill', box, color: state.fillStyle }),
    stroke: () => box && ops.push({ kind: 'stroke', box, color: state.strokeStyle }),
  };
  const ctx = new Proxy({}, { get: (target, key) => (key === 'canvas' ? { width: W, height: H } : (methods[key] || (() => undefined))), set: (target, key, value) => { state[key] = value; return true; } });
  drawScene(ctx, sceneFor(run, seconds));
  return ops;
};
// The threshold line runs down through the readout and the chart's heading; a patch of the background under each of
// those texts, drawn after the line, lets it pass behind them. What a frame breaks of that: a text with no patch
// under it, a line drawn over a patch, or anything else (besides the background and the line) under a patch.
const BACKGROUND = '#0d1119';
const PATCHED = ['student alone:', 'the cascade here:', 'accuracy of the cascade at each threshold'];
const holds = (outer, inner) => outer[0] <= inner[0] + 1e-9 && outer[1] <= inner[1] + 1e-9 && outer[2] >= inner[2] - 1e-9 && outer[3] >= inner[3] - 1e-9;
const patchesBrokenIn = (run, seconds) => {
  const ops = drawnInOrder(run, seconds).map((op, index) => ({ ...op, index }));
  const out = [];
  const line = ops.find((op) => op.kind === 'stroke' && op.color === COLOR.amber);
  const patches = ops.filter((op) => op.kind === 'rect' && op.color === BACKGROUND && op.box[3] - op.box[1] < 20);
  const texts = ops.filter((op) => op.kind === 'text' && op.item.alpha > 0 && PATCHED.some((start) => op.item.text.startsWith(start)));
  if (patches.length !== texts.length) out.push(`${patches.length} patches for ${texts.length} texts`);
  for (const text of texts) {
    const under = patches.find((patch) => patch.index < text.index && holds(patch.box, text.box));
    if (!under) out.push(`no patch under "${text.item.text}"`);
    else if (line && line.index > under.index) out.push(`the line is drawn over "${text.item.text}"`);
  }
  for (const patch of patches) {
    for (const op of ops.slice(1, patch.index)) {
      if (op !== line && meets(op.box, patch.box)) out.push(`${op.kind === 'text' ? `"${op.item.text}"` : `a ${op.kind}`} lies under the patch at ${patch.box[1].toFixed(1)}`);
    }
  }
  return out;
};

test("the threshold line passes behind the readout and the chart's heading, and nothing else is drawn where it does", () => {
  for (const t of [...span(0, timeline.duration - 1e-6, 0.1), timeline.duration]) assert.deepEqual(patchesBrokenIn(lessonRun, t), [], `at ${t.toFixed(2)}`);
  // It does cross them: on 0.40 it runs through all three, and the patches cover it where it does.
  const at = beatOf('sweep', '0').start + 0.3 + 1.2;
  const ops = drawnInOrder(lessonRun, at);
  const line = ops.find((op) => op.kind === 'stroke' && op.color === COLOR.amber);
  assert.ok(near(line.box[0], xOf(0.4) + LINE_OFFSET), 'the line stands on 0.40');
  for (const start of PATCHED) {
    const text = ops.find((op) => op.kind === 'text' && op.item.text.startsWith(start));
    assert.ok(text.box[0] < line.box[0] && text.box[2] > line.box[0] && text.box[1] > line.box[1] && text.box[3] < line.box[3], `the line runs through "${start}"`);
  }
});

test("the layout detectors, pointed at the lesson's own frames, find nothing lasting and nothing touching at rest, and do fire where texts meet", () => {
  assert.deepEqual(lastingIn(lessonRun), []);
  for (const t of restingOf(lessonRun)) assert.deepEqual(strictIn(drawnFor(lessonRun, t)), [], `at ${t.toFixed(2)}`);
  const finished = drawnFor(lessonRun, lessonRun.timeline.duration);
  assert.deepEqual(crowdedIn(finished), []);
  // A confidence label 0.01 from its neighbour meets it; 0.02 away it stands clear, as refuse() has it.
  const label = finished.texts.find((item) => item.text === '.95');
  const movedTo = (x) => strictIn({ texts: [...finished.texts.filter((item) => item !== label), { ...label, x }] });
  assert.deepEqual(movedTo(xOf(0.93)), ['".92" meets ".95"']);
  assert.deepEqual(movedTo(xOf(0.94)), []);
  // And by the site's rule: a copy of a text drawn 2 px to the right overlaps it, and one drawn at the right edge
  // leaves the canvas.
  assert.deepEqual(crowdedIn({ texts: [...finished.texts, { ...label, x: label.x + 2 }] }), ['".95" overlaps ".95"']);
  assert.deepEqual(crowdedIn({ texts: [...finished.texts, { ...label, x: W - 5 }] }), ['".95" leaves the canvas']);
});

test("each further input: the threshold line passes behind the readout and the chart's heading, and nothing else is drawn where it does", () => {
  for (const run of alternates) {
    for (const t of [...span(0, run.timeline.duration - 1e-6, 0.1), run.timeline.duration]) assert.deepEqual(patchesBrokenIn(run, t), [], `${run.label} at ${t.toFixed(2)}`);
  }
});

test("each further input: every text stays on the canvas and apart from the others, by the site's rule in motion and strictly at rest", () => {
  for (const run of alternates) {
    assert.deepEqual(lastingIn(run), [], `${run.label}: nothing lasting by the site's rule`);
    for (const t of restingOf(run)) assert.deepEqual(strictIn(drawnFor(run, t)), [], `${run.label}: nothing touching at ${t.toFixed(2)}`);
  }
  // The costs under 0.90 and 0.94 in the third, 9.33 and 10.17, would meet 0.02 apart and stand clear 0.03 apart, as
  // refuse() has it.
  const third = alternates[1];
  const end = drawnFor(third, third.timeline.duration);
  const cost = end.texts.find((item) => item.text === '10.17');
  const movedTo = (x) => strictIn({ texts: [...end.texts.filter((item) => item !== cost), { ...cost, x }] });
  assert.deepEqual(movedTo(xOf(0.92)), ['"9.33" meets "10.17"']);
  assert.deepEqual(movedTo(xOf(0.93)), []);
});
