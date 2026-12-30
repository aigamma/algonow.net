// The lesson animation must replay the real margin selection: its trace is
// compared with the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, score, entropy, select, W, H } from '../scenarios/select-examples-by-student-margin/visuals/marginModel.js';
import { COLOR, ROUTE_COLOURS, AX0, AX1, ROW0, ROW_H, VX } from '../scenarios/select-examples-by-student-margin/visuals/marginModel.js';
import { near, motionRecorder } from './helpers/lesson-motion.mjs';

const read = (relative) => JSON.parse(fs.readFileSync(new URL(relative, import.meta.url), 'utf8'));
const data = read('../scenarios/select-examples-by-student-margin/python/fixtures/candidates.json');
const expected = read('../scenarios/select-examples-by-student-margin/python/fixtures/expected-trace.json');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual(trace.picked, ['u4', 'u6', 'u2']);
  assert.deepEqual(trace.ranking, ['u4', 'u6', 'u2', 'u7', 'u3', 'u8', 'u5', 'u1']);
  assert.deepEqual(trace.practice.picked, ['u4', 'u6', 'u3']);
  assert.deepEqual(score([0.34, 0.33, 0.33], data.routes), { top: 'billing', second: 'outage', margin: 0.34 - 0.33 });
  assert.throws(() => score([0.6, 0.6, 0.1], data.routes), /sum to 1/);
  assert.throws(() => score([0.5, 0.5], data.routes), /2 probabilities for 3 routes/);
  assert.throws(() => select(data.candidates, data.routes, 9), /budget/);
  assert.ok(Math.abs(entropy([1 / 3, 1 / 3, 1 / 3], data.routes).entropy - Math.log(3)) < 1e-12);
  assert.equal(entropy([1, 0, 0], data.routes).entropy, 0);
});

test('the timeline is a reading pace and complete: no beat under a second, about thirty seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 40, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 1, `${beat.kind} lasts ${beat.duration} seconds`);
  for (const beat of timeline.beats.filter((b) => b.kind === 'row')) assert.ok(beat.duration >= 1.5 && beat.duration <= 2.5, 'a steady beat per prompt');
  assert.equal(timeline.beats.filter((beat) => beat.kind === 'row').length, 8);
  assert.deepEqual(kinds.filter((kind) => kind !== 'row'), ['intro', 'rank', 'pick', 'shipped', 'outro', 'practice-intro', 'practice']);
});

test('captions state the measured probabilities, margins, picks, and means, and the final scene holds the practice order', () => {
  const captions = timeline.beats.map((beat) => `${beat.caption} ${beat.captionLate || ''}`).join(' ');
  for (const phrase of ['The teacher budget covers 3', 'u1, u2, u3, mean margin 0.42', 'u1 at 0.87, the student already answers with confidence',
    'u1: billing 0.92, access 0.05, outage 0.03. Top billing, second access: margin 0.87, the student is sure',
    'u4: billing 0.34, access 0.33, outage 0.33. Top billing, second outage: margin 0.01, the student is torn',
    'u6: billing 0.39, access 0.21, outage 0.40. Top outage, second billing: margin 0.01',
    'Sorted by margin with ties broken by id: u4, u6, u2, u7, u3, u8, u5, u1', 'go to the teacher: u4, u6, u2, mean margin 0.02',
    'mean margin 0.42 against 0.02', 'Entropy ranks u4 (1.099) and u6 (1.061) first as before, then u3 (0.938) above u2 (0.898)', 'The picks become u4, u6, u3']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  const end = sceneAt(timeline, trace, timeline.duration);
  assert.equal(end.measure, 'entropy');
  const order = [...end.rows].sort((a, b) => a.slot - b.slot).map((row) => row.id);
  assert.deepEqual(order, ['u4', 'u6', 'u3', 'u2', 'u7', 'u8', 'u5', 'u1']);
  assert.deepEqual(end.rows.filter((row) => row.picked).map((row) => row.id), ['u2', 'u3', 'u4', 'u6'].filter((id) => trace.practice.picked.includes(id)));
  assert.equal(end.scored, 8);
  assert.equal(end.finished, true);
});

test('each prompt beat ends with its bracket drawn, rows re-sort by margin in the rank beat, and picks appear in the pick beat', () => {
  for (const beat of timeline.beats.filter((b) => b.kind === 'row')) {
    const scene = sceneAt(timeline, trace, beat.start + beat.duration - 0.01);
    assert.equal(scene.scored, beat.index + 1, `${expected.rows[beat.index].id} scored`);
    assert.equal(scene.rows[beat.index].bracket, 1);
    assert.equal(scene.rows[beat.index].slot, beat.index, 'arrival order until the rank beat');
    const early = sceneAt(timeline, trace, beat.start + 0.3);
    assert.ok(early.rows[beat.index].bracket > 0 && early.rows[beat.index].bracket < 1, 'the bracket is drawing early in the beat');
    assert.equal(early.pickAlpha, 0);
  }
  const ranked = sceneAt(timeline, trace, timeline.beats.find((b) => b.kind === 'rank').start + 2.5);
  const order = [...ranked.rows].sort((a, b) => a.slot - b.slot).map((row) => row.id);
  assert.deepEqual(order, expected.ranking);
  const picked = sceneAt(timeline, trace, timeline.beats.find((b) => b.kind === 'pick').start + 2);
  assert.equal(picked.pickAlpha, 1);
  assert.deepEqual(picked.rows.filter((row) => row.picked).map((row) => row.id), ['u2', 'u4', 'u6']);
  const shipped = sceneAt(timeline, trace, timeline.beats.find((b) => b.kind === 'shipped').start + 1.5);
  assert.equal(shipped.shippedAlpha, 1);
  assert.deepEqual(shipped.rows.filter((row) => row.shipped).map((row) => row.id), ['u1', 'u2', 'u3']);
});

test('every sampled moment is consistent: scored rows only accumulate, slots stay inside the list, captions present', () => {
  let scored = 0;
  for (let t = 0; t <= timeline.duration; t += 0.25) {
    const scene = sceneAt(timeline, trace, t);
    assert.ok(scene.caption.length > 20, `caption at ${t}`);
    assert.ok(scene.scored >= scored, `scored went backwards at ${t}`);
    scored = scene.scored;
    assert.equal(scene.rows.length, 8);
    for (const row of scene.rows) {
      assert.ok(row.slot >= -1e-9 && row.slot <= 7 + 1e-9, `slot ${row.slot} at ${t}`);
      assert.ok(row.bracket >= 0 && row.bracket <= 1 && row.alpha >= 0 && row.alpha <= 1);
    }
    for (const alpha of [scene.pickAlpha, scene.shippedAlpha, scene.practiceAlpha]) assert.ok(alpha >= 0 && alpha <= 1);
  }
});

test('drawScene runs against a bare 2D context at sampled moments', () => {
  const calls = new Set();
  const ctx = new Proxy({}, {
    get: (target, key) => (key === 'canvas' ? { width: W, height: H } : (...args) => { calls.add(String(key)); return undefined; }),
    set: () => true,
  });
  for (const t of [0, 1, 2, 3, 4, 6, 8.5, 11, 13.5, 15, 16.5, 18, 20, 22.5, 25, 27, 28.5, 30, timeline.duration]) {
    drawScene(ctx, sceneAt(timeline, trace, t), trace);
  }
  for (const needed of ['fillRect', 'fillText', 'stroke', 'fill', 'beginPath', 'arc', 'strokeRect']) assert.ok(calls.has(needed), needed);
});

// ------------------------------------------------------------------ further inputs
// After each rest the figure ranks two further batches, each traced by the Python solution in alternate-traces.json:
// nine prompts for a budget of two, where u4 and u7 tie exactly on the budget line, then eight prompts for a budget of
// three, where no two margins tie. Each must replay its stored trace; its captions must state its own margins, tie,
// picks and entropies; its rows, brackets, values, tags and outlines must move as the lesson's do, at its own places;
// and every text must stay on the canvas and apart from the others.
const alternateTraces = read('../scenarios/select-examples-by-student-margin/python/fixtures/alternate-traces.json');
const alternates = read('../scenarios/select-examples-by-student-margin/python/fixtures/alternate-inputs.json').map((input, index) => {
  const own = buildTrace(input);
  return { label: `input ${index + 2}`, data: input, stored: alternateTraces[index], trace: own, timeline: buildTimeline(own) };
});
const lessonRun = { label: 'the lesson', data, trace, timeline };
const drawnFor = (run, seconds) => {
  const out = motionRecorder(W, H);
  drawScene(out.ctx, sceneAt(run.timeline, run.trace, seconds), run.trace);
  return out;
};
const beatOf = (run, kind) => run.timeline.beats.find((beat) => beat.kind === kind);
const momentsIn = (beat, every = 0.02) => {
  const list = [];
  for (let local = 0; local <= beat.duration + 1e-9; local += every) list.push(beat.start + Math.min(local, beat.duration - 1e-6));
  return list;
};
const two = (x) => (Math.round(x * 100) / 100).toFixed(2);
const xOf = (p) => AX0 + p * (AX1 - AX0);
const yOf = (slot) => ROW0 + slot * ROW_H;
// Where a row is drawn: its id, at the left, stands 4 px under the row's line.
const rowY = (drawn, id) => {
  const label = drawn.texts.find((item) => item.text === id && item.x === 40 && item.font.startsWith('11px'));
  return label ? label.y - 4 : null;
};
const textIn = (drawn, x, y) => drawn.texts.filter((item) => item.x === x && near(item.y, y + 4, 1e-6) && item.alpha > 0);
const entropyOrderOfRun = (run) => [...run.trace.practice.rows].sort((a, b) => (b.entropy - a.entropy) || (a.id < b.id ? -1 : 1)).map((row) => row.id);
// Every caption of every input, the lesson's first, as the figure states them.
const CAPTIONS = [
  [
    ["8 unlabeled prompts, each with the student's probabilities over billing, access, outage. The teacher budget covers 3. A dot marks each route's probability; the margin is the gap between the two rightmost dots.", "What shipped: the first 3 prompts in arrival order, u1, u2, u3, mean margin 0.42. One of them, u1 at 0.87, the student already answers with confidence."],
    ["u1: billing 0.92, access 0.05, outage 0.03. Top billing, second access: margin 0.87, the student is sure.", null],
    ["u2: billing 0.07, access 0.48, outage 0.45. Top access, second outage: margin 0.03, the student is torn.", null],
    ["u3: billing 0.15, access 0.60, outage 0.25. Top access, second outage: margin 0.35, some doubt.", null],
    ["u4: billing 0.34, access 0.33, outage 0.33. Top billing, second outage: margin 0.01, the student is torn.", null],
    ["u5: billing 0.05, access 0.15, outage 0.80. Top outage, second access: margin 0.65, the student is sure.", null],
    ["u6: billing 0.39, access 0.21, outage 0.40. Top outage, second billing: margin 0.01, the student is torn.", null],
    ["u7: billing 0.40, access 0.05, outage 0.55. Top outage, second billing: margin 0.15, some doubt.", null],
    ["u8: billing 0.20, access 0.70, outage 0.10. Top access, second billing: margin 0.50, some doubt.", null],
    ["Sorted by margin with ties broken by id: u4, u6, u2, u7, u3, u8, u5, u1. The two ties at 0.01 come first in id order.", null],
    ["The 3 smallest margins go to the teacher: u4, u6, u2, mean margin 0.02. The other 5 wait for a later round.", null],
    ["What shipped, on the same prompts: u1, u2, u3, mean margin 0.42 against 0.02. A teacher call on u1 confirms what the student already knows.", null],
    ["Sort a copy of the probabilities, take the top two, subtract: one number per prompt that says how much a teacher label would teach. Rank by it and spend the budget from the top.", null],
    ["Practice variation: rank by the entropy of the whole distribution instead of the margin between the top two.", null],
    ["Entropy ranks u4 (1.099) and u6 (1.061) first as before, then u3 (0.938) above u2 (0.898): u3 spreads its doubt over three routes, which the two-way margin did not see. The picks become u4, u6, u3.", null]],
  [
    ["9 unlabeled prompts, each with the student's probabilities over refund, password, crash. The teacher budget covers 2. A dot marks each route's probability; the margin is the gap between the two rightmost dots.", "What shipped: the first 2 prompts in arrival order, u1, u2, mean margin 0.55. One of them, u2 at 0.80, the student already answers with confidence."],
    ["u1: refund 0.55, password 0.25, crash 0.20. Top refund, second password: margin 0.30, some doubt.", null],
    ["u2: refund 0.04, password 0.88, crash 0.08. Top password, second crash: margin 0.80, the student is sure.", null],
    ["u3: refund 0.20, password 0.15, crash 0.65. Top crash, second refund: margin 0.45, some doubt.", null],
    ["u4: refund 0.37, password 0.47, crash 0.16. Top password, second refund: margin 0.10, some doubt.", null],
    ["u5: refund 0.30, password 0.28, crash 0.42. Top crash, second refund: margin 0.12, some doubt.", null],
    ["u6: refund 0.35, password 0.33, crash 0.32. Top refund, second password: margin 0.02, the student is torn.", null],
    ["u7: refund 0.40, password 0.10, crash 0.50. Top crash, second refund: margin 0.10, some doubt.", null],
    ["u8: refund 0.07, password 0.25, crash 0.68. Top crash, second password: margin 0.43, some doubt.", null],
    ["u9: refund 0.70, password 0.10, crash 0.20. Top refund, second crash: margin 0.50, some doubt.", null],
    ["Sorted by margin with ties broken by id: u6, u4, u7, u5, u1, u8, u3, u9, u2. u4 and u7 tie at 0.10 on the budget line, and id order gives u4 the last teacher call.", null],
    ["The 2 smallest margins go to the teacher: u6, u4, mean margin 0.06. The other 7 wait for a later round.", null],
    ["What shipped, on the same prompts: u1, u2, mean margin 0.55 against 0.06. A teacher call on u2 confirms what the student already knows.", null],
    ["Sort a copy of the probabilities, take the top two, subtract: one number per prompt that says how much a teacher label would teach. Rank by it and spend the budget from the top.", null],
    ["Practice variation: rank by the entropy of the whole distribution instead of the margin between the top two.", null],
    ["Entropy ranks u6 (1.098) first as before, then u5 (1.082) above u4 (1.016): u5 spreads its doubt over three routes, which the two-way margin did not see. The picks become u6, u5.", null]],
  [
    ["8 unlabeled prompts, each with the student's probabilities over invoice, delivery, app. The teacher budget covers 3. A dot marks each route's probability; the margin is the gap between the two rightmost dots.", "What shipped: the first 3 prompts in arrival order, u1, u2, u3, mean margin 0.33. One of them, u3 at 0.72, the student already answers with confidence."],
    ["u1: invoice 0.30, delivery 0.52, app 0.18. Top delivery, second invoice: margin 0.22, some doubt.", null],
    ["u2: invoice 0.46, delivery 0.40, app 0.14. Top invoice, second delivery: margin 0.06, some doubt.", null],
    ["u3: invoice 0.06, delivery 0.11, app 0.83. Top app, second delivery: margin 0.72, the student is sure.", null],
    ["u4: invoice 0.41, delivery 0.38, app 0.21. Top invoice, second delivery: margin 0.03, the student is torn.", null],
    ["u5: invoice 0.37, delivery 0.27, app 0.36. Top invoice, second app: margin 0.01, the student is torn.", null],
    ["u6: invoice 0.12, delivery 0.80, app 0.08. Top delivery, second invoice: margin 0.68, the student is sure.", null],
    ["u7: invoice 0.50, delivery 0.12, app 0.38. Top invoice, second app: margin 0.12, some doubt.", null],
    ["u8: invoice 0.33, delivery 0.20, app 0.47. Top app, second invoice: margin 0.14, some doubt.", null],
    ["Sorted by margin with ties broken by id: u5, u4, u2, u7, u8, u1, u6, u3. No two margins tie here, so the ids never decide.", null],
    ["The 3 smallest margins go to the teacher: u5, u4, u2, mean margin 0.03. The other 5 wait for a later round.", null],
    ["What shipped, on the same prompts: u1, u2, u3, mean margin 0.33 against 0.03. A teacher call on u3 confirms what the student already knows.", null],
    ["Sort a copy of the probabilities, take the top two, subtract: one number per prompt that says how much a teacher label would teach. Rank by it and spend the budget from the top.", null],
    ["Practice variation: rank by the entropy of the whole distribution instead of the margin between the top two.", null],
    ["Entropy ranks u5 (1.089) and u4 (1.061) first as before, then u8 (1.043) above u2 (0.999): u8 spreads its doubt over three routes, which the two-way margin did not see. The picks become u5, u4, u8.", null]],
];
// The lesson's own captions as published before the further inputs.
const PUBLISHED = [
    ["8 unlabeled prompts, each with the student's probabilities over billing, access, outage. The teacher budget covers 3. A dot marks each route's probability; the margin is the gap between the two rightmost dots.", "What shipped: the first 3 prompts in arrival order, u1, u2, u3, mean margin 0.42. One of them, u1 at 0.87, the student already answers with confidence."],
    ["u1: billing 0.92, access 0.05, outage 0.03. Top billing, second access: margin 0.87, the student is sure.", null],
    ["u2: billing 0.07, access 0.48, outage 0.45. Top access, second outage: margin 0.03, the student is torn.", null],
    ["u3: billing 0.15, access 0.60, outage 0.25. Top access, second outage: margin 0.35, some doubt.", null],
    ["u4: billing 0.34, access 0.33, outage 0.33. Top billing, second outage: margin 0.01, the student is torn.", null],
    ["u5: billing 0.05, access 0.15, outage 0.80. Top outage, second access: margin 0.65, the student is sure.", null],
    ["u6: billing 0.39, access 0.21, outage 0.40. Top outage, second billing: margin 0.01, the student is torn.", null],
    ["u7: billing 0.40, access 0.05, outage 0.55. Top outage, second billing: margin 0.15, some doubt.", null],
    ["u8: billing 0.20, access 0.70, outage 0.10. Top access, second billing: margin 0.50, some doubt.", null],
    ["Sorted by margin with ties broken by id: u4, u6, u2, u7, u3, u8, u5, u1. The two ties at 0.01 come first in id order.", null],
    ["The 3 smallest margins go to the teacher: u4, u6, u2, mean margin 0.02. The other 5 wait for a later round.", null],
    ["What shipped, on the same prompts: u1, u2, u3, mean margin 0.42 against 0.02. A teacher call on u1 confirms what the student already knows.", null],
    ["Sort a copy of the probabilities, take the top two, subtract: one number per prompt that says how much a teacher label would teach. Rank by it and spend the budget from the top.", null],
    ["Practice variation: rank by the entropy of the whole distribution instead of the margin between the top two.", null],
    ["Entropy ranks u4 (1.099) and u6 (1.061) first as before, then u3 (0.938) above u2 (0.898): u3 spreads its doubt over three routes, which the two-way margin did not see. The picks become u4, u6, u3.", null]];

test('the further inputs replay what the Python solution does, and their captions state their own margins, tie, picks and entropies', () => {
  assert.equal(alternates.length, 2);
  for (const run of alternates) {
    assert.deepEqual(run.trace, run.stored, `${run.label} replays its stored trace`);
    const rows = run.data.candidates.length;
    assert.deepEqual(run.timeline.beats.map((beat) => [beat.kind, beat.duration]),
      [timeline.beats[0], ...new Array(rows).fill(timeline.beats[1]), ...timeline.beats.slice(9)].map((beat) => [beat.kind, beat.duration]), `${run.label}: the lesson's steps at the lesson's pace, a step for each prompt`);
  }
  assert.deepEqual([lessonRun, ...alternates].map((run) => run.timeline.beats.map((beat) => [beat.caption, beat.captionLate ?? null])), CAPTIONS);
  assert.deepEqual(CAPTIONS[0], PUBLISHED, 'the lesson\'s own captions, word for word as published');
  // Every claim, worked out here from the candidates alone: the margins and their readings, the ranking with ties by
  // id, the picks and their means, the prompt the student is sure of, the tie, and the change entropy makes.
  for (const run of [lessonRun, ...alternates]) {
    const { candidates, routes, budget } = run.data;
    const text = run.timeline.beats.map((beat) => `${beat.caption} ${beat.captionLate || ''}`).join(' ');
    const rows = candidates.map((candidate) => {
      const pairs = candidate.probs.map((p, i) => [p, routes[i]]).sort((a, b) => (b[0] - a[0]) || (a[1] < b[1] ? 1 : -1));
      const entropy = -candidate.probs.reduce((sum, p) => sum + (p > 0 ? p * Math.log(p) : 0), 0);
      return { id: candidate.id, probs: candidate.probs, top: pairs[0][1], second: pairs[1][1], margin: pairs[0][0] - pairs[1][0], entropy };
    });
    const byId = Object.fromEntries(rows.map((row) => [row.id, row]));
    const ranking = [...rows].sort((a, b) => (a.margin - b.margin) || (a.id < b.id ? -1 : 1)).map((row) => row.id);
    const picked = ranking.slice(0, budget);
    const first = candidates.slice(0, budget).map((candidate) => candidate.id);
    const mean = (ids) => ids.reduce((sum, id) => sum + byId[id].margin, 0) / budget;
    const sure = first.filter((id) => byId[id].margin > 0.6);
    assert.equal(sure.length, 1, `${run.label}: one of the first prompts is one the student is sure of`);
    const phrases = [
      `${candidates.length} unlabeled prompts, each with the student's probabilities over ${routes.join(', ')}. The teacher budget covers ${budget}.`,
      `What shipped: the first ${budget} prompts in arrival order, ${first.join(', ')}, mean margin ${two(mean(first))}. One of them, ${sure[0]} at ${two(byId[sure[0]].margin)}, the student already answers with confidence.`,
      ...rows.map((row) => `${row.id}: ${row.probs.map((p, i) => `${routes[i]} ${p.toFixed(2)}`).join(', ')}. Top ${row.top}, second ${row.second}: margin ${two(row.margin)}, ${row.margin < 0.05 ? 'the student is torn' : (row.margin > 0.6 ? 'the student is sure' : 'some doubt')}.`),
      `Sorted by margin with ties broken by id: ${ranking.join(', ')}.`,
      `The ${budget} smallest margins go to the teacher: ${picked.join(', ')}, mean margin ${two(mean(picked))}. The other ${candidates.length - budget} wait for a later round.`,
      `What shipped, on the same prompts: ${first.join(', ')}, mean margin ${two(mean(first))} against ${two(mean(picked))}. A teacher call on ${sure[0]} confirms what the student already knows.`,
    ];
    const tied = ranking.slice(1).map((id, k) => [ranking[k], id]).filter(([a, b]) => byId[a].margin === byId[b].margin);
    assert.ok(tied.length <= 1);
    if (!tied.length) phrases.push('No two margins tie here, so the ids never decide.');
    else {
      const [[a, b]] = tied;
      const at = ranking.indexOf(a);
      phrases.push(at === 0 ? `The two ties at ${two(byId[a].margin)} come first in id order.`
        : (at === budget - 1 ? `${a} and ${b} tie at ${two(byId[a].margin)} on the budget line, and id order gives ${a} the last teacher call.` : `${a} and ${b} tie at ${two(byId[a].margin)} and keep id order.`));
    }
    const byEntropy = [...rows].sort((x, y) => (y.entropy - x.entropy) || (x.id < y.id ? -1 : 1)).map((row) => row.id);
    let same = 0;
    while (byEntropy[same] === ranking[same]) same += 1;
    assert.ok(same >= 1 && same < budget, `${run.label}: both rankings start alike, and the picks change`);
    const e3 = (id) => byId[id].entropy.toFixed(3);
    const kept = byEntropy.slice(0, same).map((id) => `${id} (${e3(id)})`);
    phrases.push(`Entropy ranks ${kept.length < 3 ? kept.join(' and ') : `${kept.slice(0, -1).join(', ')} and ${kept[kept.length - 1]}`} first as before, then ${byEntropy[same]} (${e3(byEntropy[same])}) above ${ranking[same]} (${e3(ranking[same])}): ${byEntropy[same]} spreads its doubt over three routes, which the two-way margin did not see. The picks become ${byEntropy.slice(0, budget).join(', ')}.`);
    assert.ok(Math.min(...byId[byEntropy[same]].probs) >= Math.min(...byId[ranking[same]].probs) + 0.05 - 1e-9, `${run.label}: ${byEntropy[same]} spreads its doubt over three routes`);
    for (const phrase of phrases) assert.ok(text.includes(phrase), `${run.label}: ${phrase}`);
  }
  assert.deepEqual(alternates.map(({ trace: t }) => [t.rows.length, t.budget, t.picked, t.practice.picked]), [[9, 2, ['u6', 'u4'], ['u6', 'u5']], [8, 3, ['u5', 'u4', 'u2'], ['u5', 'u4', 'u8']]]);
});

test('each further input: its rows fade in one after another, in arrival order, at the start', () => {
  for (const run of alternates) {
    const firsts = [];
    run.trace.rows.forEach((row, index) => {
      const alphas = [];
      let first = Infinity;
      for (const t of momentsIn(beatOf(run, 'intro'))) {
        const drawn = drawnFor(run, t);
        const label = drawn.texts.find((item) => item.text === row.id && item.x === 40);
        if (!label) continue;
        assert.ok(near(label.y - 4, yOf(index), 1e-6), `${run.label}: ${row.id} comes in at its place in arrival order`);
        alphas.push(label.alpha);
        first = Math.min(first, t);
      }
      alphas.forEach((alpha, step) => step === 0 || assert.ok(alpha >= alphas[step - 1] - 1e-9, 'a row only fades in'));
      assert.ok(new Set(alphas.map((a) => a.toFixed(2))).size >= 5 && alphas[alphas.length - 1] === 1, `${run.label}: ${row.id} is seen fading in, and stays`);
      firsts.push(first);
    });
    firsts.forEach((moment, index) => index === 0 || assert.ok(moment > firsts[index - 1], 'one after another'));
  }
});

test('each further input: in its beat each prompt\'s bracket grows from its second dot to its top dot, then its margin and its top two routes appear', () => {
  for (const run of alternates) {
    for (const beat of run.timeline.beats.filter((item) => item.kind === 'row')) {
      const row = run.trace.rows[beat.index];
      const y = yOf(beat.index);
      const sorted = [...row.probs].sort((a, b) => b - a);
      const ends = [];
      for (const t of momentsIn(beat)) {
        const drawn = drawnFor(run, t);
        const brackets = drawn.paths.filter((path) => path.kind === 'stroke' && path.color === COLOR.amber);
        const own = brackets.find((path) => near(path.box[1], y - 9, 1e-6));
        if (own) {
          assert.ok(near(own.box[0], xOf(sorted[1]), 1e-6), `${run.label}: ${row.id}'s bracket starts at its second dot`);
          ends.push(own.box[2]);
        }
        for (let later = beat.index + 1; later < run.trace.rows.length; later += 1) assert.ok(!brackets.some((path) => near(path.box[1], yOf(later) - 9, 1e-6)), 'later rows wait');
        const value = textIn(drawn, VX, y);
        if (value.length) assert.ok(own && near(own.box[2], xOf(sorted[0]), 1e-6), `${run.label}: ${row.id}'s margin comes once its bracket reaches the top dot`);
        row.probs.forEach((p, i) => assert.ok(drawn.paths.some((path) => path.kind === 'fill' && path.color === ROUTE_COLOURS[i] && near(path.box[0], xOf(p) - 5, 1e-6) && near(path.box[1], y - 5, 1e-6)), `${run.label}: ${row.id}'s ${run.trace.routes[i]} dot`));
      }
      ends.forEach((x, step) => step === 0 || assert.ok(x >= ends[step - 1] - 1e-9, 'a bracket only grows'));
      assert.ok(new Set(ends.map((x) => x.toFixed(1))).size >= 5 && near(ends[ends.length - 1], xOf(sorted[0]), 1e-6), `${run.label}: ${row.id}'s bracket is seen growing to its top dot`);
      const end = drawnFor(run, beat.start + beat.duration - 0.01);
      const [value] = textIn(end, VX, y);
      assert.equal(value.text, two(row.margin));
      assert.equal(value.color, row.margin < 0.05 ? COLOR.amber : COLOR.ink, 'a torn margin in amber');
      assert.deepEqual(textIn(end, VX + 70, y).map((item) => item.text), [`${row.top} / ${row.second}`]);
      assert.ok(end.rects.some((rect) => rect.color === COLOR.panel && near(rect.y, y - 14, 1e-6)), `${run.label}: ${row.id}'s row is lit while it is scored`);
    }
  }
});

// How far each row has travelled, read off its id at every moment of a step: it only goes one way, from where it was to
// where it belongs, and a row that moves is seen at five places at least.
const travels = (run, kind, from, to) => {
  const seen = Object.fromEntries(run.trace.rows.map((row) => [row.id, []]));
  for (const t of momentsIn(beatOf(run, kind))) {
    const drawn = drawnFor(run, t);
    for (const row of run.trace.rows) seen[row.id].push(rowY(drawn, row.id));
  }
  for (const row of run.trace.rows) {
    const ys = seen[row.id];
    const [start, stop] = [yOf(from.indexOf(row.id)), yOf(to.indexOf(row.id))];
    assert.ok(near(ys[0], start, 1e-6) && near(ys[ys.length - 1], stop, 1e-6), `${run.label}: in the ${kind} ${row.id} goes from slot ${from.indexOf(row.id)} to slot ${to.indexOf(row.id)}`);
    ys.forEach((y, step) => step === 0 || assert.ok(Math.sign(stop - start) * (y - ys[step - 1]) >= -1e-9, `${run.label}: ${row.id} only goes one way`));
    if (start !== stop) assert.ok(new Set(ys.map((y) => y.toFixed(1))).size >= 5, `${run.label}: ${row.id} is seen moving`);
    else assert.ok(ys.every((y) => near(y, start, 1e-6)), `${run.label}: ${row.id} keeps its place`);
  }
};

test('each further input: in the rank step every row slides from its arrival place to its place by margin', () => {
  for (const run of alternates) travels(run, 'rank', run.trace.rows.map((row) => row.id), run.trace.ranking);
});

test('each further input: in the pick step the picked rows light green and say "to the teacher", the others say "waits", and the footer gives the picks and their mean; then what shipped outlines the first prompts in red', () => {
  for (const run of alternates) {
    const { trace: tr } = run;
    const fy = ROW0 + tr.rows.length * ROW_H + 8;
    const glow = [];
    for (const t of momentsIn(beatOf(run, 'pick'))) {
      const drawn = drawnFor(run, t);
      const greens = drawn.rects.filter((rect) => rect.color === COLOR.green);
      if (greens.length) {
        assert.deepEqual(greens.map((rect) => (rect.y + 14 - ROW0) / ROW_H).sort((a, b) => a - b), tr.picked.map((id) => tr.ranking.indexOf(id)).sort((a, b) => a - b), `${run.label}: only the picked rows light`);
        glow.push(greens[0].alpha);
      }
    }
    glow.forEach((alpha, step) => step === 0 || assert.ok(alpha >= glow[step - 1] - 1e-9, 'the light only grows'));
    assert.ok(new Set(glow.map((a) => a.toFixed(3))).size >= 5, `${run.label}: the picks are seen lighting up`);
    const end = drawnFor(run, beatOf(run, 'pick').start + beatOf(run, 'pick').duration - 0.01);
    tr.ranking.forEach((id, slot) => assert.deepEqual(textIn(end, VX + 190, yOf(slot)).map((item) => item.text), [tr.picked.includes(id) ? 'to the teacher' : 'waits'], `${run.label}: ${id}'s tag`));
    assert.ok(end.texts.some((item) => item.text === `picked ${tr.picked.join(', ')}: mean margin ${two(tr.picked_mean_margin)}` && near(item.y, fy, 1e-6) && item.alpha === 1));
    const shipped = drawnFor(run, beatOf(run, 'shipped').start + beatOf(run, 'shipped').duration - 0.01);
    const reds = shipped.strokes.filter((rect) => rect.color === COLOR.red);
    assert.deepEqual(reds.map((rect) => (rect.y + 14 - ROW0) / ROW_H).sort((a, b) => a - b), tr.shipped.picked.map((id) => tr.ranking.indexOf(id)).sort((a, b) => a - b), `${run.label}: what shipped outlines the first ${tr.budget}`);
    assert.ok(shipped.texts.some((item) => item.text === `what shipped, the first ${tr.budget}: ${tr.shipped.picked.join(', ')}, mean margin ${two(tr.shipped.mean_margin)}` && item.x === 440 && near(item.y, fy, 1e-6)));
    const outline = momentsIn(beatOf(run, 'shipped')).map((t) => drawnFor(run, t).strokes.find((rect) => rect.color === COLOR.red)?.alpha ?? 0);
    outline.forEach((alpha, step) => step === 0 || assert.ok(alpha >= outline[step - 1] - 1e-9, 'the outlines only grow'));
    assert.ok(new Set(outline.map((a) => a.toFixed(3))).size >= 5, `${run.label}: the outlines are seen coming in`);
  }
});

test('each further input: in the practice every row slides from its place by margin to its place by entropy, the values turn to entropies and the teacher\'s tags move to the entropy picks', () => {
  for (const run of alternates) {
    const { trace: tr } = run;
    const order = entropyOrderOfRun(run);
    travels(run, 'practice', tr.ranking, order);
    const end = drawnFor(run, run.timeline.duration);
    order.forEach((id, slot) => {
      const row = tr.practice.rows.find((item) => item.id === id);
      const [value] = textIn(end, VX, yOf(slot));
      assert.deepEqual([value.text, value.color], [row.entropy.toFixed(3), COLOR.blue], `${run.label}: ${id} shows its entropy`);
      assert.deepEqual(textIn(end, VX + 190, yOf(slot)).map((item) => item.text), [tr.practice.picked.includes(id) ? 'to the teacher' : 'waits']);
    });
    const fy = ROW0 + tr.rows.length * ROW_H + 8;
    assert.ok(end.texts.some((item) => item.text === `which prompts earn a teacher label: the ${tr.budget} largest entropies of ${tr.rows.length}`));
    assert.ok(end.texts.some((item) => item.text === `picked by entropy ${tr.practice.picked.join(', ')} (by margin it was ${tr.picked.join(', ')})` && near(item.y, fy, 1e-6)));
    assert.ok(end.texts.some((item) => item.text === `by entropy: ${tr.practice.picked.join(', ')}; an even split would score ${tr.practice.even_split.toFixed(3)}` && item.x === 440));
  }
});

test('each further input: every sampled moment is consistent, scored rows only accumulate and slots stay inside the list', () => {
  for (const run of alternates) {
    let scored = 0;
    const n = run.trace.rows.length;
    for (let t = 0; t <= run.timeline.duration; t += 0.25) {
      const scene = sceneAt(run.timeline, run.trace, t);
      assert.ok(scene.caption.length > 20, `caption at ${t}`);
      assert.ok(scene.scored >= scored, `scored went backwards at ${t}`);
      scored = scene.scored;
      assert.equal(scene.rows.length, n);
      for (const row of scene.rows) assert.ok(row.slot >= -1e-9 && row.slot <= n - 1 + 1e-9 && row.bracket >= 0 && row.bracket <= 1 && row.alpha >= 0 && row.alpha <= 1);
    }
    assert.equal(scored, n);
  }
});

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
// A whole input by the site's rule: a text past an edge counts at once, and an overlap once it adds up to a second and a
// half of tenths or is there on a frame a reader rests on (the start of a step, the finished picture), since rows that
// pass each other while they re-sort are motion and not a defect.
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

test('the layout detectors, pointed at the lesson\'s own frames, find nothing lasting and nothing touching at rest, and do see rows pass each other as they re-sort', () => {
  assert.deepEqual(lastingIn(lessonRun), []);
  for (const t of restingOf(lessonRun)) assert.deepEqual(strictIn(drawnFor(lessonRun, t)), [], `at ${t.toFixed(2)}`);
  // Positive control: in the rank step u1, the surest prompt, slides from the top to the bottom past u2.
  const passing = momentsIn(beatOf(lessonRun, 'rank')).filter((t) => crowdedIn(drawnFor(lessonRun, t)).includes('"u1" overlaps "u2"'));
  assert.ok(passing.length >= 1 && passing.length * 0.02 < 1.5, `u1 is seen passing u2 on ${passing.length} frames`);
  for (const t of passing) assert.ok(strictIn(drawnFor(lessonRun, t)).includes('"u1" meets "u2"'), `at ${t.toFixed(2)}`);
});

test('each further input: every text stays on the canvas and apart from the others, by the site\'s rule in motion and strictly at rest', () => {
  for (const run of alternates) {
    assert.deepEqual(lastingIn(run), [], run.label);
    for (const t of restingOf(run)) assert.deepEqual(strictIn(drawnFor(run, t)), [], `${run.label} at ${t.toFixed(2)}`);
  }
});
