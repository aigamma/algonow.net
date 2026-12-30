// The lesson animation must replay the real functions: its trace is compared
// with the fixture the Python suite derives from solution.py, its timeline
// must be a reading pace, and its scenes must stay consistent at every
// sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, klDivergence, jsDivergence, topRoute, W, H } from '../scenarios/kl-divergence-per-example/visuals/klDivergenceModel.js';
import { DROP, CLOSE_IN, COLOR, ROW_X, ROW_Y0, ROW_H, BAR_X, BAR_W, AXIS_X, PX, SLOT_Y0, SLOT_H, KL_BAR_X, KL_BAR_W, KL_MAX, routeBox, topRouteBox, pastLineBox, VALUE_COLUMN } from '../scenarios/kl-divergence-per-example/visuals/klDivergenceModel.js';
import { near as within, frame } from './helpers/lesson-motion.mjs';

const read = (relative) => JSON.parse(fs.readFileSync(new URL(relative, import.meta.url), 'utf8'));
const data = read('../scenarios/kl-divergence-per-example/python/fixtures/examples.json');
const expected = read('../scenarios/kl-divergence-per-example/python/fixtures/expected-trace.json');
const trace = buildTrace(data);
const timeline = buildTimeline(trace, data);
const kinds = timeline.beats.map((beat) => beat.kind);

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.equal(klDivergence([0.5, 0.5], [0.5, 0.5], data.tolerance, data.floor), 0);
  assert.throws(() => klDivergence([0.5, 0.3, 0.1], [0.4, 0.4, 0.2], data.tolerance, data.floor), /sums to/);
  assert.throws(() => klDivergence([1.2, -0.2], [0.5, 0.5], data.tolerance, data.floor), /negative/);
  const clipped = klDivergence([0.7, 0.2, 0.1], [0.7, 0.3, 0.0], data.tolerance, data.floor);
  assert.ok(Number.isFinite(clipped) && clipped > 1.5, 'a zero student probability is clipped, not infinite');
  const e2 = data.examples[1];
  assert.ok(Math.abs(jsDivergence(e2.teacher, e2.student, data.tolerance, data.floor) - jsDivergence(e2.student, e2.teacher, data.tolerance, data.floor)) < 1e-12);
  assert.equal(topRoute([0.1, 0.8, 0.1]), 1);
});

test('the timeline is a reading pace and complete: no beat under a second, about half a minute in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 1, `${beat.kind} lasts ${beat.duration} seconds`);
  for (const beat of timeline.beats.filter((b) => b.kind === 'example')) assert.ok(beat.duration >= 2.2 && beat.duration <= 3.2, 'about three seconds per example');
  assert.equal(timeline.beats.filter((beat) => beat.kind === 'example').length, data.examples.length);
  assert.deepEqual(kinds.filter((kind) => kind !== 'example'), ['intro', 'rank', 'outro', 'practice-intro', 'practice']);
});

test('captions state the measured numbers and the final scene holds the ranking, the verdict, and the JS values', () => {
  const captions = timeline.beats.map((beat) => `${beat.caption} ${beat.captionLate || ''}`).join(' ');
  for (const phrase of ['4 of 4, 100 percent', 'e1: p times the log of p over q per route: billing +0.1079, access -0.0811, outage +0.0000; KL 0.0268',
    'e2: p times the log of p over q per route: billing -0.1386, access +0.3760, outage +0.0000; KL 0.2374', 'puts 0.8 on access and the student only 0.5',
    'e3: p times the log of p over q per route: billing -0.0553, access +0.0315, outage +0.0315; KL 0.0076',
    'e4: p times the log of p over q per route: billing -0.0487, access +0.0112, outage +0.0805; KL 0.0430',
    'Ranked worst first: e2 0.2374, e4 0.0430, e1 0.0268, e3 0.0076', 'Only e2 crosses the 0.2 line', 'Mean KL 0.0787',
    'the student gives access 0.5 where the teacher gives 0.8', 'JS: e2 0.0657, e4 0.0079, e1 0.0070, e3 0.0019']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  const end = sceneAt(timeline, trace, data, timeline.duration);
  assert.deepEqual(end.rankedOrder, ['e2', 'e4', 'e1', 'e3']);
  assert.deepEqual(end.inputOrder.map((id) => end.slots[id].position), [2, 0, 3, 1], 'e1 sits third, e2 first, e3 fourth, e4 second');
  assert.ok(end.rows.every((row) => row.termsProgress === 1 && row.klAlpha === 1));
  assert.equal(end.jsAlpha, 1);
  assert.equal(end.outroAlpha, 1);
  assert.equal(end.worstId, 'e2');
  assert.equal(end.finished, true);
});

test('each example beat ends with its terms fully drawn and its divergence shown, and nothing later is shown early', () => {
  const exampleBeats = timeline.beats.filter((b) => b.kind === 'example');
  exampleBeats.forEach((beat, index) => {
    const scene = sceneAt(timeline, trace, data, beat.start + beat.duration - 0.01);
    assert.equal(scene.rows[index].termsProgress, 1, `terms of e${index + 1}`);
    assert.equal(scene.rows[index].klAlpha, 1, `divergence of e${index + 1}`);
    for (let later = index + 1; later < exampleBeats.length; later += 1) {
      assert.equal(scene.rows[later].termsProgress, 0, `e${later + 1} waits its turn`);
      assert.equal(scene.slots[`e${later + 1}`].alpha, 0);
    }
    assert.equal(scene.thresholdAlpha, 0, 'the threshold appears only in the ranking beat');
    assert.equal(scene.jsAlpha, 0, 'JS appears only in the practice');
  });
});

test('every sampled moment is consistent: slots stay within the panel, progress never runs backwards, captions present', () => {
  let lastDone = 0;
  for (let t = 0; t <= timeline.duration; t += 0.25) {
    const scene = sceneAt(timeline, trace, data, t);
    assert.ok(scene.caption.length > 20, `caption at ${t}`);
    for (const id of scene.inputOrder) {
      const slot = scene.slots[id];
      assert.ok(slot.position >= 0 && slot.position <= 3, `slot ${id} at ${t}`);
      assert.ok(slot.alpha >= 0 && slot.alpha <= 1);
    }
    const done = scene.rows.filter((row) => row.termsProgress === 1).length;
    assert.ok(done >= lastDone, `an example lost its terms at ${t}`);
    lastDone = done;
    assert.equal(scene.rows.length, data.examples.length);
  }
});

test('drawScene runs against a bare 2D context at sampled moments', () => {
  const calls = new Set();
  const ctx = new Proxy({}, {
    get: (target, key) => (key === 'canvas' ? { width: W, height: H } : (...args) => { calls.add(String(key)); return undefined; }),
    set: () => true,
  });
  for (const t of [0, 1, 2, 3, 4.5, 6.5, 9, 12, 14.9, 15.5, 16.5, 18.5, 20, 21.5, 23, 25, timeline.duration]) {
    drawScene(ctx, sceneAt(timeline, trace, data, t));
  }
  for (const needed of ['fillRect', 'fillText', 'stroke', 'fill', 'beginPath', 'strokeRect']) assert.ok(calls.has(needed), needed);
});

// ---------------------------------------------------------------- motion

const drawnAt = (seconds) => frame(W, H, (moment) => sceneAt(timeline, trace, data, moment), drawScene, seconds);
const stepsOf = (kind) => timeline.beats.filter((beat) => beat.kind === kind);
// Every 0.02 s of a step, and its very last moment.
const framesOf = (beat) => {
  const out = [];
  for (let t = beat.start; t < beat.start + beat.duration - 1e-6; t += 0.02) out.push([t, drawnAt(t)]);
  out.push([beat.start + beat.duration - 1e-6, drawnAt(beat.start + beat.duration - 1e-6)]);
  return out;
};
const oneWay = (values, what) => values.forEach((value, step) => step === 0 || assert.ok(value >= values[step - 1] - 1e-9, `${what} only goes one way`));
const howMany = (values) => new Set(values.map((value) => value.toFixed(2))).size;
const klWidth = (value) => (Math.min(value, KL_MAX) / KL_MAX) * KL_BAR_W;
const signed = (value) => (value < 0 ? '' : '+') + value.toFixed(4);
const topRouteOf = (row) => `top route: ${trace.routes[row.teacher_top]} / ${trace.routes[row.student_top]}`;
// A text that drops (or, with `below`, rises) DROP px into its place and settles there; gives when it was first drawn.
const settles = (frames, find, rest, what, below = false) => {
  const items = frames.map(([t, drawn]) => [t, drawn.texts.find((item) => item.alpha > 0 && find(item))]).filter(([, item]) => item);
  const values = items.map(([, item]) => item.y);
  assert.ok(values.length > 0, `${what} is drawn`);
  oneWay(below ? values.map((y) => -y) : values, what);
  assert.ok(howMany(values) >= 5 && within(values[0], rest + (below ? DROP : -DROP), 1) && within(values.at(-1), rest), `${what} comes ${DROP} px into place`);
  return items[0][0];
};
// A ring that closes in on its box from CLOSE_IN px out, in its colour; gives when it was first drawn.
const closesOn = (frames, color, box, what) => {
  const own = (drawn) => drawn.paths.find((item) => item.kind === 'stroke' && item.color === color && item.alpha > 0 && item.box[2] - item.box[0] > 1
    && within((item.box[0] + item.box[2]) / 2, box[0] + box[2] / 2, 1e-6) && within((item.box[1] + item.box[3]) / 2, box[1] + box[3] / 2, 1e-6)
    && within(item.box[3] - item.box[1] - (item.box[2] - item.box[0]), box[3] - box[2], 1e-6));
  const widths = frames.map(([, drawn]) => own(drawn)).filter(Boolean).map((item) => item.box[2] - item.box[0]);
  assert.ok(widths.length > 0, `${what} is ringed`);
  oneWay(widths.map((w) => -w), `the ring on ${what}`);
  assert.ok(howMany(widths) >= 5 && within(widths[0], box[2] + 2 * CLOSE_IN, 0.6) && within(widths.at(-1), box[2]), `the ring on ${what} is seen closing in`);
  return frames.find(([, drawn]) => own(drawn))[0];
};
// Whether a text (six pixels a character, as the QA recorder measures) sits inside a box.
const inside = (item, box) => {
  const width = item.text.length * 6;
  const left = item.align === 'right' ? item.x - width : item.x;
  return left >= box[0] && left + width <= box[0] + box[2] && item.y - 8 >= box[1] && item.y <= box[1] + box[3];
};

test('the rows drop into place one after another as their bars grow; then what shipped rises in, and a ring closes on each top route in turn', () => {
  const [intro] = stepsOf('intro');
  const frames = framesOf(intro);
  const firsts = trace.rows.map((row, index) => settles(frames, (item) => item.text === row.id && within(item.x, ROW_X + 10), ROW_Y0 + index * ROW_H + 20, `row ${row.id}`));
  oneWay(firsts, 'the rows, top to bottom');
  assert.equal(howMany(firsts), trace.rows.length);
  trace.rows.forEach((row, index) => {
    const top = ROW_Y0 + index * ROW_H + 14 - 6;
    const widths = frames.map(([, drawn]) => drawn.rects.find((item) => item.color === COLOR.blue && within(item.x, BAR_X) && item.h === 6 && item.y >= top - DROP - 1e-9 && item.y <= top + 1e-9)).filter(Boolean).map((item) => item.w);
    oneWay(widths, `the teacher bar of ${row.id}`);
    assert.ok(howMany(widths) >= 5 && widths[0] < 0.2 * widths.at(-1) && within(widths.at(-1), BAR_W * row.teacher[0]), `the teacher bar of ${row.id} is seen growing to ${row.teacher[0]}`);
  });
  const shipped = settles(frames, (item) => item.text.startsWith('what shipped'), 354, 'what shipped', true);
  const ringed = trace.rows.map((row, index) => {
    const box = topRouteBox(index, topRouteOf(row));
    assert.ok(inside(drawnAt(intro.start + intro.duration - 1e-6).texts.find((item) => item.text === topRouteOf(row) && item.y > box[1] && item.y < box[1] + box[3]), box), `the ring holds the top route of ${row.id}`);
    return closesOn(frames, COLOR.ink, box, `the top route of ${row.id}`);
  });
  oneWay(ringed, 'the rings, top to bottom');
  assert.equal(howMany(ringed), trace.rows.length);
  assert.ok(ringed[0] > shipped, 'once what shipped is named');
  assert.ok(trace.rows.every((row) => row.teacher_top === row.student_top) && trace.agreement === trace.rows.length, 'every ringed line names one route twice: the agreement that shipped');
});

test('each example: once its terms have grown, its divergence drops in beside the row and grows into the panel as a bar, and a ring closes on the route whose term is largest, the one the caption names', () => {
  for (const beat of stepsOf('example')) {
    const row = trace.rows[beat.index];
    const frames = framesOf(beat);
    const shown = settles(frames, (item) => item.text === `KL ${row.kl.toFixed(4)}`, ROW_Y0 + beat.index * ROW_H + 30, `the divergence of ${row.id}`);
    assert.equal(sceneAt(timeline, trace, data, shown).rows[beat.index].termsProgress, 1, 'after the terms');
    const slotY = SLOT_Y0 + beat.index * SLOT_H + 7;
    const widths = frames.map(([, drawn]) => drawn.rects.find((item) => within(item.x, KL_BAR_X) && item.h === 10 && item.y >= slotY - DROP - 1e-9 && item.y <= slotY + 1e-9)).filter(Boolean).map((item) => item.w);
    oneWay(widths, `the bar of ${row.id}`);
    assert.ok(howMany(widths) >= 5 && widths[0] < 0.2 * widths.at(-1) && within(widths.at(-1), klWidth(row.kl)), `the bar of ${row.id} is seen growing to its length`);
    const big = row.terms.indexOf(Math.max(...row.terms));
    const box = routeBox(beat.index, big);
    const ringed = closesOn(frames, row.kl >= trace.threshold ? COLOR.amber : COLOR.ink, box, `the largest term of ${row.id}`);
    assert.ok(ringed > shown, 'after the divergence');
    const line = frames.at(-1)[1].texts.filter((item) => item.y > box[1] && item.y < box[1] + box[3] && item.x > box[0] && item.x < box[0] + box[2]);
    assert.deepEqual(line.map((item) => item.text), [trace.routes[big], `${row.teacher[big]} / ${row.student[big]}`, signed(row.terms[big])], 'the ring holds the route, its two probabilities and its term');
    for (const item of line) assert.ok(inside(item, box), `"${item.text}" inside the ring`);
    assert.ok(beat.caption.includes(row.kl >= trace.threshold ? `on ${trace.routes[big]}` : `the largest term, ${trace.routes[big]} ${signed(row.terms[big])}`), 'the caption names that route');
  }
});

test('the ranking: each example moves into the slot the last one is leaving, worst first, so no two labels sit on each other for long; the line at 0.2 is drawn down, a ring closes on the part of e2 past it, and the mean rises in', () => {
  const [rank] = stepsOf('rank');
  const frames = framesOf(rank);
  const { moveOrder, inputOrder, rankedOrder } = sceneAt(timeline, trace, data, rank.start);
  assert.deepEqual(moveOrder, ['e2', 'e1', 'e3', 'e4']);
  assert.equal(moveOrder[0], trace.ranked[0][1], 'the worst example moves first');
  moveOrder.forEach((id, k) => assert.equal(inputOrder[rankedOrder.indexOf(id)], moveOrder[(k + 1) % moveOrder.length], `${id} moves into the slot the next mover leaves`));
  const labelY = (drawn, id) => drawn.texts.find((item) => item.text === id && within(item.x, PX + 14)).y;
  for (let one = 0; one < inputOrder.length; one += 1) {
    for (let other = one + 1; other < inputOrder.length; other += 1) {
      let run = 0;
      let longest = 0;
      for (const [, drawn] of frames) {
        run = Math.abs(labelY(drawn, inputOrder[one]) - labelY(drawn, inputOrder[other])) < 11 ? run + 0.02 : 0;
        longest = Math.max(longest, run);
      }
      assert.ok(longest <= 0.4, `${inputOrder[one]} and ${inputOrder[other]} sit on each other for ${longest.toFixed(2)} s`);
    }
  }
  const lineX = KL_BAR_X + klWidth(trace.threshold);
  const ends = frames.map(([, drawn]) => drawn.paths.find((item) => item.kind === 'stroke' && item.color === COLOR.amber && within(item.box[0], lineX) && within(item.box[2], lineX))).filter(Boolean).map((item) => item.box[3]);
  oneWay(ends, 'the line at 0.2');
  assert.ok(howMany(ends) >= 5 && ends[0] < SLOT_Y0 + SLOT_H && within(ends.at(-1), SLOT_Y0 + 4 * SLOT_H), 'the line at 0.2 is seen drawn down through the four slots');
  settles(frames, (item) => item.text === String(trace.threshold), SLOT_Y0 - 8, 'the label of the line');
  const worst = trace.rows.find((row) => row.id === trace.ranked[0][1]);
  const box = pastLineBox(0, trace.threshold, worst.kl);
  assert.ok(within(box[0] + 4, lineX) && within(box[0] + box[2] - 4, KL_BAR_X + klWidth(worst.kl)), 'the ring runs from the line to the end of the bar');
  assert.deepEqual(trace.ranked.filter(([kl]) => kl >= trace.threshold).map(([, id]) => id), [worst.id], 'only that bar crosses the line');
  const ringed = closesOn(frames, COLOR.amber, box, `the part of ${worst.id} past the line`);
  const then = sceneAt(timeline, trace, data, ringed);
  assert.ok(rankedOrder.every((id, position) => then.slots[id].position === position) && then.thresholdReach === 1, 'once every example is in its place and the line is whole');
  settles(frames, (item) => item.text.startsWith('mean KL'), 334, 'the mean', true);
});

test('the outro: the verdict rises into place, and a ring closes on the top route of e2, where teacher and student agree, then on the route where they part, 0.8 against 0.5', () => {
  const [outro] = stepsOf('outro');
  const frames = framesOf(outro);
  settles(frames, (item) => item.text.endsWith('look at it first'), 406, 'the verdict', true);
  settles(frames, (item) => item.text.startsWith('access: teacher'), 426, 'the probabilities in the verdict', true);
  const index = trace.rows.findIndex((row) => row.id === trace.ranked[0][1]);
  const worst = trace.rows[index];
  const agree = closesOn(frames, COLOR.ink, topRouteBox(index, topRouteOf(worst)), `the top route of ${worst.id}`);
  const part = closesOn(frames, COLOR.amber, routeBox(index, worst.teacher_top), `the ${trace.routes[worst.teacher_top]} route of ${worst.id}`);
  assert.ok(agree < part, 'the agreement, then where they part');
  assert.equal(worst.teacher_top, worst.student_top, 'top-route agreement counts it as a match');
  assert.deepEqual([worst.teacher[worst.teacher_top], worst.student[worst.teacher_top]], [0.8, 0.5]);
});

test('the practice: the JS values rise in beside the KL values, their bars grow in the panel worst first, in the same order as KL and smaller, and a ring closes on the column of values', () => {
  const [practice] = stepsOf('practice');
  const frames = framesOf(practice);
  trace.rows.forEach((row, index) => settles(frames, (item) => item.text === `JS ${row.js.toFixed(4)}` && within(item.x, AXIS_X + 128), ROW_Y0 + index * ROW_H + 50, `the JS of ${row.id}`, true));
  const starts = trace.ranked.map(([, id], position) => {
    const row = trace.rows.find((item) => item.id === id);
    const seen = frames.map(([t, drawn]) => [t, drawn.rects.find((item) => within(item.x, KL_BAR_X) && item.h === 5 && within(item.y, SLOT_Y0 + position * SLOT_H + 21))]).filter(([, item]) => item && item.w > 0);
    oneWay(seen.map(([, item]) => item.w), `the JS bar of ${id}`);
    assert.ok(within(seen.at(-1)[1].w, klWidth(row.js)), `the JS bar of ${id} grows to its length`);
    return seen[0][0];
  });
  oneWay(starts, 'the JS bars, worst first');
  assert.equal(howMany(starts), trace.rows.length);
  assert.deepEqual(trace.ranked_js.map(([, id]) => id), trace.ranked.map(([, id]) => id), 'the same order as KL');
  assert.ok(trace.rows.every((row) => row.js < row.kl), 'and smaller numbers');
  const ringed = closesOn(frames, COLOR.green, VALUE_COLUMN, 'the column of values');
  assert.ok(Object.values(sceneAt(timeline, trace, data, ringed).slots).every((slot) => slot.jsGrow === 1), 'once every JS bar is whole');
  const values = frames.at(-1)[1].texts.filter((item) => item.x > KL_BAR_X + KL_BAR_W);
  assert.equal(values.length, 2 * trace.rows.length);
  for (const item of values) assert.ok(inside(item, VALUE_COLUMN), `"${item.text}" inside the ring`);
});

test('every step ends on its own picture: no ring, the line and every bar whole, every text in its place', () => {
  const rests = new Set([36, 54, 88, SLOT_Y0 - 8, SLOT_Y0 + 4 * SLOT_H + 14, 334, 354, 406, 426].map((y) => y.toFixed(6)));
  trace.rows.forEach((row, index) => {
    const top = ROW_Y0 + index * ROW_H;
    for (const y of [top + 20, top + 77, top + 30, top + 50]) rests.add(y.toFixed(6));
    trace.routes.forEach((route, r) => { rests.add((top + 14 + r * 20 + 4).toFixed(6)); rests.add((top + 14 + r * 20 + 3).toFixed(6)); });
    rests.add((SLOT_Y0 + index * SLOT_H + 16).toFixed(6));
    rests.add((SLOT_Y0 + index * SLOT_H + 28).toFixed(6));
  });
  for (const beat of timeline.beats) {
    const moment = beat.start + beat.duration - 1e-6;
    const drawn = drawnAt(moment);
    assert.ok(!drawn.paths.some((item) => item.kind === 'stroke' && item.box[2] - item.box[0] > 1 && item.box[3] - item.box[1] > 1), `no ring at the end of ${beat.kind}`);
    for (const item of drawn.paths.filter((path) => path.kind === 'stroke' && path.color === COLOR.amber)) assert.ok(within(item.box[3], SLOT_Y0 + 4 * SLOT_H), `the line whole at the end of ${beat.kind}`);
    for (const item of drawn.texts) assert.ok(rests.has(item.y.toFixed(6)), `"${item.text}" in its place at the end of ${beat.kind}`);
    const scene = sceneAt(timeline, trace, data, moment);
    assert.ok(scene.rows.every((row) => row.alpha === 0 || row.grow === 1), `the bars whole at the end of ${beat.kind}`);
    assert.ok(Object.values(scene.slots).every((slot) => (slot.alpha === 0 || slot.grow === 1) && (slot.jsGrow === 0 || slot.jsGrow === 1) && Number.isInteger(slot.position)), `the panel at rest at the end of ${beat.kind}`);
  }
});

// After each rest the figure scores another set of examples. Each must replay
// what the Python functions do, its captions must state its own terms,
// divergences and rankings, its bars must be its terms and stay clear of their
// texts, its rings must close on its own routes and its own part past the line,
// and every step must end on its own picture.
const alternateTraces = read('../scenarios/kl-divergence-per-example/python/fixtures/alternate-traces.json');
const alternates = read('../scenarios/kl-divergence-per-example/python/fixtures/alternate-inputs.json').map((input, index) => {
  const own = buildTrace(input);
  return { data: input, stored: alternateTraces[index], trace: own, timeline: buildTimeline(own, input) };
});
const drawnFor = (run, seconds) => frame(W, H, (moment) => sceneAt(run.timeline, run.trace, run.data, moment), drawScene, seconds);
const framesFor = (run, beat) => {
  const out = [];
  for (let t = beat.start; t < beat.start + beat.duration - 1e-6; t += 0.02) out.push([t, drawnFor(run, t)]);
  out.push([beat.start + beat.duration - 1e-6, drawnFor(run, beat.start + beat.duration - 1e-6)]);
  return out;
};
const FURTHER = [
  ['on every example: 4 of 4, 100 percent.',
    'm1: p times the log of p over q per route: allow +0.1068, review -0.0432, block -0.0347; KL 0.0290. Both pick allow; the largest term, allow +0.1068, comes from 0.8 against 0.7.',
    'm2: p times the log of p over q per route: allow -0.0505, review -0.0186, block +0.2961; KL 0.2269. The teacher puts 0.85 on block and the student only 0.6: that one term drives the sum.',
    'm3: p times the log of p over q per route: allow -0.0477, review +0.0000, block +0.0575; KL 0.0099. Both pick allow; the largest term, block +0.0575, comes from 0.2 against 0.15.',
    'm4: p times the log of p over q per route: allow +0.0693, review -0.0483, block +0.0000; KL 0.0210. Both pick review; the largest term, allow +0.0693, comes from 0.1 against 0.05.',
    'Ranked worst first: m2 0.2269, m1 0.0290, m4 0.0210, m3 0.0099. Only m2 crosses the 0.2 line. Mean KL 0.0717.',
    'The divergence says m2 is the example to look at: the student gives block 0.6 where the teacher gives 0.85',
    'JS: m2 0.0691, m1 0.0077, m4 0.0047, m3 0.0024. The same order as KL, smaller numbers'],
  ['on every example: 4 of 4, 100 percent.',
    'q1: p times the log of p over q per route: search +0.1094, chat -0.0462, code -0.0405; KL 0.0226. Both pick search; the largest term, search +0.1094, comes from 0.6 against 0.5.',
    'q2: p times the log of p over q per route: search -0.0432, chat +0.0519, code +0.0000; KL 0.0087. Both pick chat; the largest term, chat +0.0519, comes from 0.7 against 0.65.',
    'q3: p times the log of p over q per route: search -0.0693, chat -0.0693, code +0.3649; KL 0.2263. The teacher puts 0.9 on code and the student only 0.6: that one term drives the sum.',
    'q4: p times the log of p over q per route: search +0.0547, chat -0.0446, code +0.0000; KL 0.0101. Both pick code; the largest term, search +0.0547, comes from 0.3 against 0.25.',
    'Ranked worst first: q3 0.2263, q1 0.0226, q4 0.0101, q2 0.0087. Only q3 crosses the 0.15 line. Mean KL 0.0669.',
    'The divergence says q3 is the example to look at: the student gives code 0.6 where the teacher gives 0.9',
    'JS: q3 0.0633, q1 0.0058, q4 0.0025, q2 0.0023. The same order as KL, smaller numbers'],
];

test('the further inputs replay what the Python solution does, and their captions state their own terms, divergences and rankings', () => {
  assert.equal(alternates.length, FURTHER.length);
  alternates.forEach((alt, index) => {
    assert.deepEqual(alt.trace, alt.stored);
    const captions = alt.timeline.beats.map((beat) => `${beat.caption} ${beat.captionLate || ''}`).join(' ');
    for (const phrase of FURTHER[index]) assert.ok(captions.includes(phrase), `input ${index + 2}: ${phrase}`);
    assert.ok(!/\be[1-4]\b|billing|access|outage/.test(captions), `input ${index + 2} borrows nothing from the lesson's examples`);
  });
});

test('each further input: in each example step the term bars grow to the traced terms, clear of the probabilities and the readouts, and a ring closes on the route whose term is largest, amber only past the line', () => {
  for (const alt of alternates) {
    for (const beat of alt.timeline.beats.filter((b) => b.kind === 'example')) {
      const row = alt.trace.rows[beat.index];
      const frames = framesFor(alt, beat);
      const past = row.kl >= alt.trace.threshold;
      closesOn(frames, past ? COLOR.amber : COLOR.ink, routeBox(beat.index, row.terms.indexOf(Math.max(...row.terms))), `${row.id}'s largest term`);
      const [, end] = frames.at(-1);
      const top = ROW_Y0 + beat.index * ROW_H;
      alt.trace.routes.forEach((route, r) => {
        const y = top + 14 + r * 20;
        const bar = end.rects.find((rect) => within(rect.y, y - 5) && within(rect.h, 8));
        assert.ok(within(bar.w, Math.abs(row.terms[r]) * 190, 1e-6) && within(bar.x, row.terms[r] >= 0 ? AXIS_X : AXIS_X + row.terms[r] * 190, 1e-6), `${row.id} ${route}: the bar is the term`);
        const readout = end.texts.find((item) => item.align === 'right' && within(item.y, y + 3));
        assert.equal(readout.text, signed(row.terms[r]));
        const probabilities = end.texts.find((item) => item.text === `${row.teacher[r]} / ${row.student[r]}` && within(item.y, y + 3));
        assert.ok(bar.x >= probabilities.x + probabilities.text.length * 9.5 * 0.61 + 2, `${row.id} ${route}: the bar clears the probabilities`);
        assert.ok(bar.x + bar.w <= readout.x - readout.text.length * 10 * 0.61 - 2, `${row.id} ${route}: the bar clears its readout`);
      });
      assert.equal(end.texts.find((item) => item.text === `KL ${row.kl.toFixed(4)}`).color, past ? COLOR.amber : COLOR.ink);
    }
  }
});

test('each further input: the ranking moves the examples worst first, no two labels sitting on each other for long; the line at its threshold is drawn down, and a ring closes on the part of the worst bar past it', () => {
  const moves = [];
  for (const alt of alternates) {
    const rank = alt.timeline.beats.find((b) => b.kind === 'rank');
    const frames = framesFor(alt, rank);
    const { moveOrder, inputOrder, rankedOrder } = sceneAt(alt.timeline, alt.trace, alt.data, rank.start);
    moves.push(moveOrder.join(' '));
    assert.equal(moveOrder[0], alt.trace.ranked[0][1], 'the worst example moves first');
    const labelY = (drawn, id) => drawn.texts.find((item) => item.text === id && within(item.x, PX + 14)).y;
    for (let one = 0; one < inputOrder.length; one += 1) {
      for (let other = one + 1; other < inputOrder.length; other += 1) {
        let run = 0;
        let longest = 0;
        for (const [, drawn] of frames) {
          run = Math.abs(labelY(drawn, inputOrder[one]) - labelY(drawn, inputOrder[other])) < 11 ? run + 0.02 : 0;
          longest = Math.max(longest, run);
        }
        assert.ok(longest <= 0.4, `${inputOrder[one]} and ${inputOrder[other]} sit on each other for ${longest.toFixed(2)} s`);
      }
    }
    const lineX = KL_BAR_X + klWidth(alt.trace.threshold);
    const ends = frames.map(([, drawn]) => drawn.paths.find((item) => item.kind === 'stroke' && item.color === COLOR.amber && within(item.box[0], lineX) && within(item.box[2], lineX))).filter(Boolean).map((item) => item.box[3]);
    oneWay(ends, `the line at ${alt.trace.threshold}`);
    assert.ok(howMany(ends) >= 5 && within(ends.at(-1), SLOT_Y0 + 4 * SLOT_H), `the line at ${alt.trace.threshold} is seen drawn down through the four slots`);
    settles(frames, (item) => item.text === String(alt.trace.threshold), SLOT_Y0 - 8, 'the label of the line');
    const worst = alt.trace.rows.find((row) => row.id === alt.trace.ranked[0][1]);
    const box = pastLineBox(0, alt.trace.threshold, worst.kl);
    assert.ok(within(box[0] + 4, lineX) && within(box[0] + box[2] - 4, KL_BAR_X + klWidth(worst.kl)), 'the ring runs from the line to the end of the bar');
    assert.ok(worst.kl < KL_MAX, 'the bar is not cut at the end of the scale');
    assert.deepEqual(alt.trace.ranked.filter(([kl]) => kl >= alt.trace.threshold).map(([, id]) => id), [worst.id], 'only that bar crosses the line');
    const ringed = closesOn(frames, COLOR.amber, box, `the part of ${worst.id} past the line`);
    const then = sceneAt(alt.timeline, alt.trace, alt.data, ringed);
    assert.ok(rankedOrder.every((id, position) => then.slots[id].position === position) && then.thresholdReach === 1, 'once every example is in its place and the line is whole');
  }
  assert.deepEqual(moves, ['m2 m1 m4 m3', 'q3 q1 q2 q4']);
});

test('each further input: the verdict names the worst example and its route, rings close where teacher and student agree and then where they part, and the JS bars grow worst first in the KL order', () => {
  for (const alt of alternates) {
    const worstIndex = alt.trace.rows.findIndex((row) => row.id === alt.trace.ranked[0][1]);
    const worst = alt.trace.rows[worstIndex];
    const route = alt.trace.routes[worst.teacher_top];
    assert.equal(worst.teacher_top, worst.terms.indexOf(Math.max(...worst.terms)), 'where they part is where the largest term is');
    const outro = alt.timeline.beats.find((b) => b.kind === 'outro');
    const frames = framesFor(alt, outro);
    const agreeAt = closesOn(frames, COLOR.ink, topRouteBox(worstIndex, `top route: ${route} / ${alt.trace.routes[worst.student_top]}`), `${worst.id}'s top route`);
    const partAt = closesOn(frames, COLOR.amber, routeBox(worstIndex, worst.teacher_top), `${worst.id}'s ${route} route`);
    assert.ok(partAt > agreeAt);
    const [, end] = frames.at(-1);
    assert.ok(end.texts.some((item) => item.text === `${worst.id} crosses ${alt.trace.threshold}: look at it first`));
    assert.ok(end.texts.some((item) => item.text === `${route}: teacher ${worst.teacher[worst.teacher_top]}, student ${worst.student[worst.teacher_top]}`));
    const practice = alt.timeline.beats.find((b) => b.kind === 'practice');
    closesOn(framesFor(alt, practice), COLOR.green, VALUE_COLUMN, 'the column of values');
    const whole = alt.trace.ranked.map(([, id]) => {
      for (let t = practice.start; t <= practice.start + practice.duration; t += 0.02) if (sceneAt(alt.timeline, alt.trace, alt.data, t).slots[id].jsGrow === 1) return t;
      return Infinity;
    });
    whole.forEach((t, i) => assert.ok(t < Infinity && (i === 0 || t > whole[i - 1]), 'the JS bars grow worst first'));
    assert.deepEqual(alt.trace.ranked_js.map(([, id]) => id), alt.trace.ranked.map(([, id]) => id));
    assert.ok(alt.trace.rows.every((row) => row.js < row.kl), 'smaller numbers');
  }
});

test('each further input: every step ends on its own picture: no ring, the line and every bar whole, every text in its place', () => {
  for (const alt of alternates) {
    const rests = new Set([36, 54, 88, SLOT_Y0 - 8, SLOT_Y0 + 4 * SLOT_H + 14, 334, 354, 406, 426].map((y) => y.toFixed(6)));
    alt.trace.rows.forEach((row, index) => {
      const top = ROW_Y0 + index * ROW_H;
      for (const y of [top + 20, top + 77, top + 30, top + 50]) rests.add(y.toFixed(6));
      alt.trace.routes.forEach((route, r) => { rests.add((top + 14 + r * 20 + 4).toFixed(6)); rests.add((top + 14 + r * 20 + 3).toFixed(6)); });
      rests.add((SLOT_Y0 + index * SLOT_H + 16).toFixed(6));
      rests.add((SLOT_Y0 + index * SLOT_H + 28).toFixed(6));
    });
    for (const beat of alt.timeline.beats) {
      const moment = beat.start + beat.duration - 1e-6;
      const drawn = drawnFor(alt, moment);
      assert.ok(!drawn.paths.some((item) => item.kind === 'stroke' && item.box[2] - item.box[0] > 1 && item.box[3] - item.box[1] > 1), `no ring at the end of ${beat.kind}`);
      for (const item of drawn.paths.filter((path) => path.kind === 'stroke' && path.color === COLOR.amber)) assert.ok(within(item.box[3], SLOT_Y0 + 4 * SLOT_H), `the line whole at the end of ${beat.kind}`);
      for (const item of drawn.texts) assert.ok(rests.has(item.y.toFixed(6)), `"${item.text}" in its place at the end of ${beat.kind}`);
      const scene = sceneAt(alt.timeline, alt.trace, alt.data, moment);
      assert.ok(scene.rows.every((row) => row.alpha === 0 || row.grow === 1), `the bars whole at the end of ${beat.kind}`);
      assert.ok(Object.values(scene.slots).every((slot) => (slot.alpha === 0 || slot.grow === 1) && (slot.jsGrow === 0 || slot.jsGrow === 1) && Number.isInteger(slot.position)), `the panel at rest at the end of ${beat.kind}`);
    }
  }
});
