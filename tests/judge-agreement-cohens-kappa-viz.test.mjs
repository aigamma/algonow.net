// The lesson animation must replay the real kappa computation: its trace is
// compared with the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, kappa, band, collapse, shareOf, W, H, COLOR, LX, LY, ROW_H, TX, TY, CELL_W, CELL_H, PX, PW, GY, GX0, GX1 } from '../scenarios/judge-agreement-cohens-kappa/visuals/kappaModel.js';
import { near, motionRecorder } from './helpers/lesson-motion.mjs';

const read = (relative) => JSON.parse(fs.readFileSync(new URL(relative, import.meta.url), 'utf8'));
const data = read('../scenarios/judge-agreement-cohens-kappa/python/fixtures/grades.json');
const expected = read('../scenarios/judge-agreement-cohens-kappa/python/fixtures/expected-trace.json');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual(trace.counts, { 'fail|fail': 2, 'fail|pass': 1, 'pass|fail': 1, 'pass|pass': 6 });
  assert.equal(trace.kappa, 0.52381);
  assert.equal(trace.always_pass.kappa, 0);
  assert.equal(trace.practice.collapsed.kappa, 0.5);
  assert.throws(() => kappa([]), /no graded answers/);
  assert.throws(() => kappa([{ id: 'a03', human: 'pass', judge: '' }]), /a03 has no judge grade/);
  assert.throws(() => kappa([{ id: 'a01', human: 'pass', judge: 'pass' }]), /undefined/);
  assert.equal(band(0), 'no better than chance');
  assert.equal(band(0.52), 'moderate');
  assert.equal(band(0.95), 'almost perfect');
  const collapsed = collapse(data.practice_grades, data.collapse);
  assert.equal(collapsed.filter((record) => record.judge === 'partial').length, 0);
  assert.equal(data.practice_grades[5].judge, 'partial', 'the input is left alone');
});

test('the timeline is a reading pace and complete: no beat under a second, about forty seconds in all', () => {
  assert.ok(timeline.duration >= 30 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 1, `${beat.kind} lasts ${beat.duration} seconds`);
  for (const beat of timeline.beats.filter((b) => b.kind === 'row')) assert.ok(beat.duration >= 1.5 && beat.duration <= 2.5, 'a steady beat per answer');
  assert.equal(timeline.beats.filter((beat) => beat.kind === 'row').length, 10);
  assert.deepEqual(kinds.filter((kind) => kind !== 'row'), ['intro', 'totals', 'observed', 'chance', 'kappa', 'lazy', 'outro', 'practice-intro', 'practice']);
});

test('captions state the measured pairs and statistics, and the final scene holds the practice result', () => {
  const captions = timeline.beats.map((beat) => `${beat.caption} ${beat.captionLate || ''}`).join(' ');
  for (const phrase of ['agrees with the human on 8 of the 10', 'report said 80 percent agreement', '7 of the 10 pass anyway',
    'a07: human pass, judge fail, disagree: the pass/fail cell, off the diagonal. Agreed so far: 6 of 7',
    'a10: human fail, judge fail, agree: the fail/fail cell, on the diagonal. Agreed so far: 8 of 10',
    'the human passed 7 and failed 3; the judge passed 7 and failed 3', 'diagonal holds 8 of the 10 answers, so 0.80',
    'fail 0.30 x 0.30 + pass 0.70 x 0.70 = 0.58', '(0.80 - 0.58) / (1 - 0.58) = 0.52, moderate',
    'passes everything agrees with the human on 7 of 10, 0.70', 'kappa 0.00, no better than chance',
    'Three labels: observed 0.67, chance 0.40, kappa 0.45', 'Partial counted as fail: observed 0.75, chance 0.50, kappa 0.50',
    'raised raw agreement by 0.08 but kappa by only 0.05']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  const end = sceneAt(timeline, trace, timeline.duration);
  assert.equal(end.placed, 10);
  assert.equal(end.agreedSoFar, 8);
  assert.deepEqual(end.cells, expected.counts);
  assert.equal(end.practicePhase, 2);
  assert.ok(Math.abs(end.marker.value - 0.5) < 1e-9, 'the gauge ends on the collapsed kappa');
  assert.equal(end.finished, true);
});

test('each answer beat ends with its chip landed: the cell counts and the agreed count include it', () => {
  for (const beat of timeline.beats.filter((b) => b.kind === 'row')) {
    const scene = sceneAt(timeline, trace, beat.start + beat.duration - 0.01);
    assert.equal(scene.placed, beat.index + 1, `${expected.items[beat.index].id} placed`);
    assert.equal(scene.flight, null);
    const landed = expected.items.slice(0, beat.index + 1);
    assert.equal(scene.agreedSoFar, landed.filter((item) => item.agree).length);
    assert.equal(Object.values(scene.cells).reduce((a, b) => a + b, 0), beat.index + 1);
    const flying = sceneAt(timeline, trace, beat.start + 0.4);
    assert.ok(flying.flight && flying.flight.index === beat.index && flying.flight.progress > 0 && flying.flight.progress < 1, 'the chip is in flight early in the beat');
    assert.equal(flying.placed, beat.index);
  }
  const afterKappa = sceneAt(timeline, trace, timeline.beats.find((b) => b.kind === 'kappa').start + 3.4);
  assert.ok(Math.abs(afterKappa.marker.value - expected.kappa) < 1e-9, 'the marker reaches kappa by the end of its beat');
  assert.equal(afterKappa.kappaAlpha, 1);
  const afterLazy = sceneAt(timeline, trace, timeline.beats.find((b) => b.kind === 'lazy').start + 2.4);
  assert.ok(Math.abs(afterLazy.marker.value) < 1e-9, 'the lazy judge sits at zero');
});

test('every sampled moment is consistent: cells only accumulate, counts bounded, captions present', () => {
  let placed = 0;
  for (let t = 0; t <= timeline.duration; t += 0.25) {
    const scene = sceneAt(timeline, trace, t);
    assert.ok(scene.caption.length > 20, `caption at ${t}`);
    assert.ok(scene.placed >= placed, `rows vanished at ${t}`);
    placed = scene.placed;
    assert.ok(scene.placed <= 10 && scene.agreedSoFar <= scene.placed);
    assert.equal(scene.items.length, 10);
    for (const alpha of [scene.totalsAlpha, scene.observedAlpha, scene.chanceAlpha, scene.kappaAlpha, scene.lazyAlpha, scene.practiceAlpha]) assert.ok(alpha >= 0 && alpha <= 1);
    if (scene.marker) assert.ok(scene.marker.value >= -1e-9 && scene.marker.value <= 1);
  }
});

test('drawScene runs against a bare 2D context at sampled moments', () => {
  const calls = new Set();
  const ctx = new Proxy({}, {
    get: (target, key) => (key === 'canvas' ? { width: W, height: H } : (...args) => { calls.add(String(key)); return undefined; }),
    set: () => true,
  });
  for (const t of [0, 1, 2, 3, 3.5, 5, 8.2, 12, 16.4, 19.5, 21, 23, 25.5, 28, 30.5, 33, 35, 37, 38.5, timeline.duration]) {
    drawScene(ctx, sceneAt(timeline, trace, t), trace);
  }
  for (const needed of ['fillRect', 'fillText', 'stroke', 'fill', 'beginPath', 'arc', 'rotate']) assert.ok(calls.has(needed), needed);
});

// ------------------------------------------------------------------ further inputs
// After each rest the figure plays two further batches of graded answers, each traced by the Python solution in
// alternate-traces.json. Each must replay its stored trace; its captions must state its own answers and statistics;
// each chip must fly from its row to its own cell and count there once it lands; the panel must print every statistic
// as the exact value from the counts and the gauge must point at it; and every text must stay on the canvas and apart
// from the others, and end inside the statistics panel unless the lesson's own line on that row is as long.
const alternateTraces = read('../scenarios/judge-agreement-cohens-kappa/python/fixtures/alternate-traces.json');
const alternates = read('../scenarios/judge-agreement-cohens-kappa/python/fixtures/alternate-inputs.json').map((input, index) => {
  const own = buildTrace(input);
  return { data: input, stored: alternateTraces[index], trace: own, timeline: buildTimeline(own) };
});
const lessonRun = { data, trace, timeline };
const drawnFor = (run, seconds) => {
  const out = motionRecorder(W, H);
  drawScene(out.ctx, sceneAt(run.timeline, run.trace, seconds), run.trace);
  return out;
};
const LESSON_IDS = /\b[ab](0[1-9]|1[0-2])\b/;
const FURTHER = [
  ["10 answers, each graded by the human reviewer and the model judge: pass or fail. The judge agrees with the human on 9 of the 10.",
    "What shipped: the report said 90 percent agreement and the human review was about to be retired. But 7 of the 10 pass anyway, so two graders who mostly pass agree often by luck.",
    "s01: human pass, judge pass, agree: the pass/pass cell, on the diagonal. Agreed so far: 1 of 1.",
    "s02: human fail, judge fail, agree: the fail/fail cell, on the diagonal. Agreed so far: 2 of 2.",
    "s03: human pass, judge pass, agree: the pass/pass cell, on the diagonal. Agreed so far: 3 of 3.",
    "s04: human pass, judge pass, agree: the pass/pass cell, on the diagonal. Agreed so far: 4 of 4.",
    "s05: human fail, judge pass, disagree: the fail/pass cell, off the diagonal. Agreed so far: 4 of 5.",
    "s06: human pass, judge pass, agree: the pass/pass cell, on the diagonal. Agreed so far: 5 of 6.",
    "s07: human fail, judge fail, agree: the fail/fail cell, on the diagonal. Agreed so far: 6 of 7.",
    "s08: human pass, judge pass, agree: the pass/pass cell, on the diagonal. Agreed so far: 7 of 8.",
    "s09: human pass, judge pass, agree: the pass/pass cell, on the diagonal. Agreed so far: 8 of 9.",
    "s10: human pass, judge pass, agree: the pass/pass cell, on the diagonal. Agreed so far: 9 of 10.",
    "Totals from the cells: the human passed 7 and failed 3; the judge passed 8 and failed 2. Each total is a row sum or a column sum of the table.",
    "Observed agreement: the diagonal holds 9 of the 10 answers, so 0.90.",
    "Chance agreement: for each label, the share the human gives it times the share the judge gives it, summed: fail 0.30 x 0.20 + pass 0.70 x 0.80 = 0.62.",
    "Kappa: (0.90 - 0.62) / (1 - 0.62) = 0.74, substantial: the judge agrees beyond chance about three quarters as much as it possibly could.",
    "A judge that passes everything agrees with the human on 7 of 10, 0.70, and its chance agreement is also 0.70: kappa 0.00, no better than chance. Raw agreement rewards the base rate; kappa does not.",
    "Agreement 0.90 became kappa 0.74: substantial agreement, not the near-perfect judge the percentage suggested. The decision: keep a human sample in the loop and report kappa beside the percentage.",
    "Practice variation: a batch graded with three labels, pass, partial, and fail, where partial is to count as fail. A mapping passes every grade through dict.get before the same kappa runs.",
    "Three labels: observed 0.60, chance 0.35, kappa 0.38. Partial counted as fail: observed 0.70, chance 0.50, kappa 0.40. Collapsing raised raw agreement by 0.10 but kappa by only 0.02, because chance agreement rose too."],
  ["10 answers, each graded by the human reviewer and the model judge: pass or fail. The judge agrees with the human on 8 of the 10.",
    "What shipped: the report said 80 percent agreement and the human review was about to be retired. But 9 of the 10 pass anyway, so two graders who mostly pass agree often by luck.",
    "c01: human pass, judge pass, agree: the pass/pass cell, on the diagonal. Agreed so far: 1 of 1.",
    "c02: human pass, judge pass, agree: the pass/pass cell, on the diagonal. Agreed so far: 2 of 2.",
    "c03: human pass, judge fail, disagree: the pass/fail cell, off the diagonal. Agreed so far: 2 of 3.",
    "c04: human pass, judge pass, agree: the pass/pass cell, on the diagonal. Agreed so far: 3 of 4.",
    "c05: human fail, judge fail, agree: the fail/fail cell, on the diagonal. Agreed so far: 4 of 5.",
    "c06: human pass, judge pass, agree: the pass/pass cell, on the diagonal. Agreed so far: 5 of 6.",
    "c07: human pass, judge pass, agree: the pass/pass cell, on the diagonal. Agreed so far: 6 of 7.",
    "c08: human pass, judge fail, disagree: the pass/fail cell, off the diagonal. Agreed so far: 6 of 8.",
    "c09: human pass, judge pass, agree: the pass/pass cell, on the diagonal. Agreed so far: 7 of 9.",
    "c10: human pass, judge pass, agree: the pass/pass cell, on the diagonal. Agreed so far: 8 of 10.",
    "Totals from the cells: the human passed 9 and failed 1; the judge passed 7 and failed 3. Each total is a row sum or a column sum of the table.",
    "Observed agreement: the diagonal holds 8 of the 10 answers, so 0.80.",
    "Chance agreement: for each label, the share the human gives it times the share the judge gives it, summed: fail 0.10 x 0.30 + pass 0.90 x 0.70 = 0.66.",
    "Kappa: (0.80 - 0.66) / (1 - 0.66) = 0.41, moderate: the judge agrees beyond chance about two fifths as much as it possibly could.",
    "A judge that passes everything agrees with the human on 9 of 10, 0.90, and its chance agreement is also 0.90: kappa 0.00, no better than chance. Raw agreement rewards the base rate; kappa does not.",
    "Agreement 0.80 became kappa 0.41: moderate agreement, not the near-perfect judge the percentage suggested. The decision: keep a human sample in the loop and report kappa beside the percentage.",
    "Practice variation: a batch graded with three labels, pass, partial, and fail, where partial is to count as fail. A mapping passes every grade through dict.get before the same kappa runs.",
    "Three labels: observed 0.58, chance 0.32, kappa 0.39. Partial counted as fail: observed 0.83, chance 0.72, kappa 0.40. Collapsing raised raw agreement by 0.25 but kappa by only 0.01, because chance agreement rose too."],
];

// Two decimals of num / den rounded half up, by integer arithmetic alone: the oracle for every printed statistic.
const exact2 = (num, den) => {
  const hundredths = Math.floor((200 * num + den) / (2 * den));
  return `${Math.floor(hundredths / 100)}.${String(hundredths % 100).padStart(2, '0')}`;
};
const bandOf = (num, den) => (num <= 0 ? 'no better than chance' : 5 * num < den ? 'slight' : 5 * num < 2 * den ? 'fair'
  : 5 * num < 3 * den ? 'moderate' : 5 * num < 4 * den ? 'substantial' : 'almost perfect');
// Observed, chance and kappa of a batch from its counts: kappa = (agreed n - S) / (n^2 - S), S the sum of h_l j_l.
const statsOf = (records) => {
  const n = records.length;
  const labels = [...new Set(records.flatMap((r) => [r.human, r.judge]))].sort();
  const human = (label) => records.filter((r) => r.human === label).length;
  const judge = (label) => records.filter((r) => r.judge === label).length;
  const agreed = records.filter((r) => r.human === r.judge).length;
  const S = labels.reduce((sum, label) => sum + human(label) * judge(label), 0);
  return { n, labels, agreed, human, judge, observed: exact2(agreed, n), chance: exact2(S, n * n),
    kappa: exact2(agreed * n - S, n * n - S), band: bandOf(agreed * n - S, n * n - S) };
};
const collapsed = (records, mapping) => records.map((r) => ({ ...r, human: mapping[r.human] ?? r.human, judge: mapping[r.judge] ?? r.judge }));
const panelTexts = (drawn) => drawn.texts.filter((item) => item.x === PX + 14 && item.align === 'left' && item.alpha > 0);
const gx = (value) => GX0 + value * (GX1 - GX0);
const markerOf = (drawn) => drawn.paths.filter((p) => p.kind === 'fill' && near(p.box[2] - p.box[0], 14, 1e-6) && near(p.box[1], GY - 12, 1e-6) && near(p.box[3], GY - 2, 1e-6));
const endOf = (run, kind) => { const beat = run.timeline.beats.find((b) => b.kind === kind); return beat.start + beat.duration - 1e-6; };

test('the further inputs replay what the Python solution does, and their captions state their own answers and statistics', () => {
  assert.equal(alternates.length, FURTHER.length);
  assert.equal(shareOf(trace.kappa), 'half', 'the lesson keeps its own words');
  alternates.forEach((alt, index) => {
    assert.deepEqual(alt.trace, alt.stored);
    assert.deepEqual(alt.timeline.beats.map((beat) => beat.kind), kinds);
    const captions = alt.timeline.beats.flatMap((beat) => [beat.caption, beat.captionLate].filter(Boolean));
    assert.deepEqual(captions, FURTHER[index], `input ${index + 2}: every caption, in order`);
    assert.ok(!LESSON_IDS.test(captions.join(' ')), `input ${index + 2} borrows no ids from the lesson`);
    for (const beat of alt.timeline.beats) {
      for (const item of drawnFor(alt, beat.start + beat.duration - 1e-6).texts) assert.ok(!LESSON_IDS.test(item.text), `input ${index + 2}: "${item.text}" at the end of ${beat.kind}`);
    }
    const fractions = { 'a fifth': 1 / 5, 'a quarter': 1 / 4, 'a third': 1 / 3, 'two fifths': 2 / 5, half: 1 / 2, 'three fifths': 3 / 5, 'two thirds': 2 / 3, 'three quarters': 3 / 4, 'four fifths': 4 / 5 };
    const words = shareOf(alt.trace.kappa);
    assert.ok(Math.abs(alt.trace.kappa - fractions[words]) <= 0.04, `about ${words}`);
    assert.ok(Object.values(fractions).every((value) => Math.abs(alt.trace.kappa - fractions[words]) <= Math.abs(alt.trace.kappa - value)), 'the nearest simple fraction');
    assert.ok(alt.timeline.beats.find((b) => b.kind === 'kappa').caption.endsWith(`about ${words} as much as it possibly could.`));
    const end = sceneAt(alt.timeline, alt.trace, alt.timeline.duration);
    assert.equal(end.finished, true);
    assert.equal(end.placed, 10);
    assert.equal(end.agreedSoFar, alt.stored.agreed);
    assert.deepEqual(end.cells, alt.stored.counts);
    assert.equal(end.practicePhase, 2);
    assert.ok(near(end.marker.value, alt.stored.practice.collapsed.kappa), 'the gauge ends on the collapsed kappa');
  });
});

test('each further input: each answer flies its chip from its row to its own cell, which counts it once it lands, with the agreed dot in its colour', () => {
  for (const alt of alternates) {
    const { labels } = alt.trace;
    const counts = {};
    let agreed = 0;
    for (const beat of alt.timeline.beats.filter((b) => b.kind === 'row')) {
      const item = alt.stored.items[beat.index];
      const cell = { x: TX + labels.indexOf(item.judge) * CELL_W, y: TY + labels.indexOf(item.human) * CELL_H };
      const from = { x: LX + 104 + 26, y: LY + beat.index * ROW_H + 8 - 4 };
      const to = { x: cell.x + CELL_W / 2, y: cell.y + CELL_H / 2 - 4 };
      const colour = item.agree ? COLOR.green : COLOR.red;
      let last = -1;
      for (const offset of [0.2, 0.4, 0.6, 0.8]) {
        const seconds = beat.start + offset;
        const scene = sceneAt(alt.timeline, alt.trace, seconds);
        if (!scene.flight) continue;
        const p = scene.flight.progress;
        assert.ok(p > last, `${item.id}: the chip moves on`);
        last = p;
        const dots = drawnFor(alt, seconds).paths.filter((path) => path.kind === 'fill' && near(path.box[2] - path.box[0], 12, 1e-6));
        assert.equal(dots.length, 1, `${item.id}: one chip in flight at ${offset}`);
        const [dot] = dots;
        assert.equal(dot.color, colour);
        assert.ok(near((dot.box[0] + dot.box[2]) / 2, from.x + (to.x - from.x) * p, 1e-6) && near((dot.box[1] + dot.box[3]) / 2, from.y + (to.y - from.y) * p, 1e-6), `${item.id}: on the line from its row to its cell`);
      }
      assert.ok(last > 0, `${item.id} was seen in flight`);
      counts[`${item.human}|${item.judge}`] = (counts[`${item.human}|${item.judge}`] || 0) + 1;
      agreed += item.agree ? 1 : 0;
      const landed = drawnFor(alt, beat.start + beat.duration - 1e-6);
      assert.equal(landed.paths.filter((path) => path.kind === 'fill' && near(path.box[2] - path.box[0], 12, 1e-6)).length, 0, `${item.id}: landed`);
      const countText = landed.texts.find((t) => near(t.x, cell.x + CELL_W / 2, 1e-6) && near(t.y, cell.y + CELL_H / 2 + 7, 1e-6));
      assert.equal(countText && countText.text, String(counts[`${item.human}|${item.judge}`]), `${item.id}: its cell counts it`);
      const rowY = LY + beat.index * ROW_H + 8;
      const dot = landed.paths.find((path) => path.kind === 'fill' && near(path.box[0], LX + 172 - 4, 1e-6) && near(path.box[1], rowY - 2 - 4, 1e-6));
      assert.ok(dot && dot.color === colour, `${item.id}: its agreed dot is ${item.agree ? 'green' : 'red'}`);
      assert.ok(landed.texts.some((t) => t.text === `agreed      ${agreed} of ${beat.index + 1}` && t.x === PX + 14), `${item.id}: the panel's running count`);
      assert.ok(landed.texts.some((t) => t.text === `agreed ${agreed} of ${beat.index + 1}` && t.x === LX), `${item.id}: the list's running count`);
    }
    assert.deepEqual(counts, alt.stored.counts);
  }
});

test('each further input: the panel prints every statistic as the exact value from the counts, and the gauge points at kappa, at the lazy judge, then at the collapsed kappa', () => {
  for (const alt of alternates) {
    const main = statsOf(alt.data.grades);
    const three = statsOf(alt.data.practice_grades);
    const two = statsOf(collapsed(alt.data.practice_grades, alt.data.collapse));
    const lines = panelTexts(drawnFor(alt, alt.timeline.duration)).map((item) => item.text);
    const passShare = exact2(main.human('pass'), main.n);
    assert.deepEqual(lines, [
      `agreed      ${main.agreed} of ${main.n}`,
      `observed    ${main.observed}   (${main.agreed} of ${main.n} agree)`,
      `chance      ${main.chance}`,
      ...main.labels.map((label) => `  ${label} ${exact2(main.human(label), main.n)} x ${exact2(main.judge(label), main.n)} = ${exact2(main.human(label) * main.judge(label), main.n * main.n)}`),
      `kappa       ${main.kappa}   ${main.band}`,
      `  (${main.observed} - ${main.chance}) / (1 - ${main.chance})`,
      'judge that passes everything',
      `agreement ${passShare}, kappa 0.00`,
      'practice: three labels',
      `observed ${three.observed} chance ${three.chance} kappa ${three.kappa}`,
      `partial = fail: ${two.observed} ${two.chance} kappa ${two.kappa}`,
    ]);
    for (const [kind, value, colour, text] of [['kappa', alt.stored.kappa, COLOR.blue, main.kappa], ['lazy', 0, COLOR.amber, '0.00'],
      ['practice', alt.stored.practice.collapsed.kappa, COLOR.blue, two.kappa]]) {
      const seconds = kind === 'practice' ? alt.timeline.duration : endOf(alt, kind);
      assert.ok(near(sceneAt(alt.timeline, alt.trace, seconds).marker.value, value), `${kind}: the marker has arrived`);
      const drawn = drawnFor(alt, seconds);
      const markers = markerOf(drawn);
      assert.equal(markers.length, 1, `${kind}: one marker`);
      assert.ok(near((markers[0].box[0] + markers[0].box[2]) / 2, gx(value), 1e-6), `${kind}: the marker points at ${value}`);
      assert.equal(markers[0].color, colour);
      assert.ok(drawn.texts.some((t) => t.text === text && near(t.x, gx(value), 1e-6) && t.y === GY + 58), `${kind}: the marker reads ${text}`);
    }
  }
});

// The audit's box model for a text: 0.6 em a character, from 0.78 em above the baseline, one em tall.
const boxOf = (item) => {
  const size = Number(/([\d.]+)px/.exec(item.font)[1]);
  const width = 0.6 * size * item.text.length;
  const x0 = item.align === 'center' ? item.x - width / 2 : item.align === 'right' ? item.x - width : item.x;
  return [x0, item.y - 0.78 * size, x0 + width, item.y + 0.22 * size];
};
const placed = (drawn) => drawn.texts.filter((item) => item.alpha > 0 && !(item.text === 'human' && item.x === 0 && item.y === 0));   // the rotated axis title draws at the origin of its own frame
const meets = (a, b) => Math.min(a[2], b[2]) - Math.max(a[0], b[0]) > 0 && Math.min(a[3], b[3]) - Math.max(a[1], b[1]) > 0;
const crowded = (drawn) => {
  const texts = placed(drawn).map((item) => ({ item, box: boxOf(item) }));
  const found = [];
  texts.forEach((one, i) => texts.slice(i + 1).forEach((other) => { if (meets(one.box, other.box)) found.push(`"${one.item.text}" meets "${other.item.text}"`); }));
  return found;
};
const PANEL_EDGE = PX + PW - 4;
const overflowing = (drawn) => panelTexts(drawn).filter((item) => boxOf(item)[2] > PANEL_EDGE);
const moments = (run) => { const out = []; for (let t = 0; t <= run.timeline.duration + 1e-9; t += 0.25) out.push(Math.min(t, run.timeline.duration)); return out; };

test('the layout detectors, pointed at the lesson\'s own frames, find no crowded texts and only its known long panel lines', () => {
  const rows = new Set();
  for (const seconds of moments(lessonRun)) {
    const drawn = drawnFor(lessonRun, seconds);
    assert.deepEqual(crowded(drawn), [], `the lesson at ${seconds}`);
    for (const item of overflowing(drawn)) rows.add(`${item.y}: ${item.text}`);
  }
  // Published as they are: the observed line ends 3.4 px inside the panel at 0.6 em, the practice lines (single spaced
  // since a wider face ran past the edge) 10 px past it; both stay on the canvas.
  assert.deepEqual([...rows].sort(), ['112: observed    0.80   (8 of 10 agree)', '326: observed 0.67 chance 0.40 kappa 0.45', '344: partial = fail: 0.75 0.50 kappa 0.50']);
});

test('each further input: every text stays on the canvas and apart from the others, and every panel line ends inside the panel or is no longer than the lesson\'s own on that row', () => {
  for (const alt of alternates) {
    for (const seconds of moments(alt)) {
      const drawn = drawnFor(alt, seconds);
      for (const item of placed(drawn)) {
        const [x0, y0, x1, y1] = boxOf(item);
        assert.ok(x0 >= 0 && y0 >= 0 && x1 <= W && y1 <= H, `"${item.text}" leaves the canvas at ${seconds}`);
      }
      assert.deepEqual(crowded(drawn), [], `input ${alternates.indexOf(alt) + 2} at ${seconds}`);
      const own = panelTexts(drawnFor(lessonRun, seconds));
      for (const item of overflowing(drawn)) {
        const mate = own.find((other) => other.y === item.y);
        assert.ok(mate && item.text.length <= mate.text.length, `"${item.text}" runs past the panel at ${seconds}`);
      }
    }
  }
});
