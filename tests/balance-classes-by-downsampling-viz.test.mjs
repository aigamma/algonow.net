// The lesson animation must replay the real functions: its trace is compared
// with the fixture the Python suite derives from solution.py and
// practice_answer.py (the seeded sample's ids come from that fixture, since
// random.Random is not ported), its timeline must be a reading pace, and its
// scenes must stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, downsample, countLabels, W, H } from '../scenarios/balance-classes-by-downsampling/visuals/classBalanceModel.js';
import { groupByLabel, DROP, CLOSE_IN, BORDER_IN, COL_X, COL_W, HEADER_Y, CARD_Y0, CARD_H, CARD_PITCH, STRIP_X0, STRIP_Y, CHIP_W, CHIP_H, CHIP_PITCH, PANEL, COLOR, countText, ringBox } from '../scenarios/balance-classes-by-downsampling/visuals/classBalanceModel.js';
import { near, motionRecorder } from './helpers/lesson-motion.mjs';

const read = (relative) => JSON.parse(fs.readFileSync(new URL(relative, import.meta.url), 'utf8'));
const data = read('../scenarios/balance-classes-by-downsampling/python/fixtures/records.json');
const expected = read('../scenarios/balance-classes-by-downsampling/python/fixtures/expected-trace.json');
const given = { sampled: expected.sampled, repeats: expected.practice.repeats };
const trace = buildTrace(data, given);
const timeline = buildTimeline(trace, data);
const kinds = timeline.beats.map((beat) => beat.kind);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual(countLabels(data.records), { billing: 7, access: 3, outage: 2 });
  assert.deepEqual(downsample(data.records, 7, {}).dropped, [], 'a cap at the biggest label drops nothing');
  assert.deepEqual(downsample(data.records, 3, given.sampled).kept.map((record) => record.id), expected.kept, 'input order is restored');
  assert.throws(() => downsample(data.records, 0, given.sampled), /cap must be at least 1/);
  assert.throws(() => downsample([{ id: 'r13', text: 'no label' }], 3, {}), /no label/);
  assert.throws(() => downsample(data.records, 3, {}), /no seeded sample/);
});

test('the timeline is a reading pace and complete: no beat under a second, under half a minute in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 1, `${beat.kind} lasts ${beat.duration} seconds`);
  for (const beat of timeline.beats.filter((b) => b.kind === 'label')) assert.ok(beat.duration >= 2.2 && beat.duration <= 3.5, 'about three seconds per label');
  assert.deepEqual(kinds, ['intro', 'count', 'label', 'label', 'label', 'order', 'outro', 'practice-intro', 'practice']);
  assert.deepEqual(timeline.beats.filter((b) => b.kind === 'label').map((b) => b.label), trace.labels);
  assert.deepEqual(timeline.beats.filter((b) => b.kind === 'label').map((b) => b.over), [false, true, false]);
});

test('captions state the measured numbers and the final scene holds the balanced set', () => {
  const captions = timeline.beats.map((beat) => `${beat.caption} ${beat.captionLate || ''}`).join(' ');
  for (const phrase of ['right 7 of 12 times (58 percent)', 'access 3, billing 7, outage 2', 'keeps r6, r8, r12 and drops r1, r3, r4, r9',
    'every record is kept (r2, r7, r11)', 'every record is kept (r5, r10)', 'input order by position: r2, r5, r6, r7, r8, r10, r11, r12',
    '8 kept, 4 dropped', 'right 3 of 8 times (38 percent)', 'outage gains one repeat, r10', 'right 3 of 9 times (33 percent)']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  const end = sceneAt(timeline, trace, data, timeline.duration);
  assert.deepEqual(end.chips.map((chip) => chip.id), expected.practice.kept);
  assert.deepEqual(end.chips.map((chip) => chip.kind), [...expected.kept.map(() => 'kept'), 'repeat']);
  assert.equal(end.cards.length, data.records.length + 1, 'the repeat card joins the twelve');
  const dropped = end.cards.filter((card) => card.border === 'red');
  assert.deepEqual(dropped.map((card) => card.id), expected.dropped);
  for (const card of dropped) assert.ok(card.alpha < 0.5 && card.tag === 'dropped');
  for (const card of end.cards.filter((card) => card.border === 'blue')) assert.equal(card.label, 'billing', 'the sampled label is marked blue');
  for (const card of end.cards.filter((card) => card.border === 'green')) assert.ok(['access', 'outage'].includes(card.label));
  assert.deepEqual(end.counts, { kept: 8, dropped: 4, repeats: 1 });
  assert.ok(end.panel.majorityText.includes('3 of 9'));
  assert.equal(end.finished, true);
});

test('the outro scene holds the worked result before the practice changes it', () => {
  const outro = beatOf('outro');
  const scene = sceneAt(timeline, trace, data, outro.start + outro.duration - 0.01);
  assert.deepEqual(scene.chips.map((chip) => chip.id), expected.kept);
  assert.equal(scene.cards.length, data.records.length);
  assert.deepEqual(scene.panel.rows.map((row) => Math.round(row.afterShown)), [3, 3, 2]);
  assert.equal(scene.panel.majorityLabel, 'best constant answer, before and after');
  assert.ok(scene.panel.majorityText.includes('7 of 12 (58%)') && scene.panel.majorityText.includes('3 of 8 (38%)'));
  const order = beatOf('order');
  const before = sceneAt(timeline, trace, data, order.start - 0.01);
  assert.equal(before.chips.length, 0, 'chips appear only in the order beat');
  assert.equal(before.counts.kept, 8);
});

test('every sampled moment is consistent: alphas bounded, chips inside the canvas, counts only grow', () => {
  let lastChips = 0;
  let lastKept = 0;
  let lastDropped = 0;
  for (let t = 0; t <= timeline.duration; t += 0.25) {
    const scene = sceneAt(timeline, trace, data, t);
    assert.ok(scene.caption.length > 20, `caption at ${t}`);
    assert.ok(scene.cards.length === 12 || scene.cards.length === 13, `cards at ${t}`);
    for (const card of scene.cards) assert.ok(card.alpha >= 0 && card.alpha <= 1 && card.x >= 0 && card.x + 250 <= W && card.y >= 0 && card.y + 28 <= H, `card ${card.id} at ${t}`);
    for (const chip of scene.chips) assert.ok(chip.x >= 0 && chip.x + 44 <= W && chip.y >= 0 && chip.y + 24 <= H && chip.alpha >= 0 && chip.alpha <= 1, `chip ${chip.id} at ${t}`);
    assert.ok(scene.chips.length >= lastChips, `chips shrank at ${t}`);
    assert.ok(scene.counts.kept >= lastKept && scene.counts.dropped >= lastDropped, `counts fell at ${t}`);
    lastChips = scene.chips.length;
    lastKept = scene.counts.kept;
    lastDropped = scene.counts.dropped;
  }
});

test('drawScene runs against a bare 2D context at sampled moments', () => {
  const calls = new Set();
  const ctx = new Proxy({}, {
    get: (target, key) => (key === 'canvas' ? { width: W, height: H } : (...args) => { calls.add(String(key)); return undefined; }),
    set: () => true,
  });
  for (const t of [0, 1, 2, 3.5, 5, 6.5, 9, 10.5, 12, 14, 16, 18, 20, 22, 23.5, 25, 26.5, timeline.duration]) {
    drawScene(ctx, sceneAt(timeline, trace, data, t));
  }
  for (const needed of ['fillRect', 'fillText', 'stroke', 'fill', 'beginPath', 'setLineDash']) assert.ok(calls.has(needed), needed);
});

// ---------------------------------------------------------------- motion

const groups = groupByLabel(data.records);
// The recorder, with the canvas state that save and restore keep, and rounded rectangles recorded as rectangles.
const drawnAt = (seconds) => {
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
  drawScene(ctx, sceneAt(timeline, trace, data, seconds));
  return out;
};
const rising = (values, what) => values.forEach((value, step) => step === 0 || assert.ok(value >= values[step - 1] - 1e-9, `${what} only goes one way`));
const distinct = (values) => new Set(values.map((value) => value.toFixed(2))).size;
const momentsIn = (beat) => { const out = []; for (let t = beat.start; t < beat.start + beat.duration - 1e-6; t += 0.02) out.push(t); return out; };
const centred = (item, box) => near((item.box[0] + item.box[2]) / 2, box[0] + box[2] / 2, 1e-6) && near((item.box[1] + item.box[3]) / 2, box[1] + box[3] / 2, 1e-6);
// The ring around a column's count, and whether a frame draws it.
const countRing = (column) => ringBox({}, { x: COL_X[column], before: trace.before[trace.labels[column]] });
const ringedAt = (drawn, box) => drawn.paths.some((item) => item.kind === 'stroke' && item.color === COLOR.amber && item.alpha > 0 && centred(item, box));
const closesIn = (beat, box, what) => {
  const widths = [];
  for (const t of momentsIn(beat)) {
    const ring = drawnAt(t).paths.find((item) => item.kind === 'stroke' && item.color === COLOR.amber && item.alpha > 0 && centred(item, box));
    if (ring) widths.push(ring.box[2] - ring.box[0]);
  }
  rising(widths.map((w) => -w), what);
  assert.ok(distinct(widths) >= 5 && near(widths[0], box[2] + 2 * CLOSE_IN, 0.6) && near(widths[widths.length - 1], box[2]), `${what} is seen closing in`);
};
// Where a text of the picture travels in one step, while it is drawn.
const textYs = (beat, match) => momentsIn(beat).map((t) => drawnAt(t).texts.find((item) => match(item) && item.alpha > 0)).filter(Boolean).map((item) => item.y);
const dropsIn = (ys, rest, what) => {
  rising(ys, what);
  assert.ok(distinct(ys) >= 5 && near(ys[0], rest - DROP, 1) && near(ys[ys.length - 1], rest), `${what} drops ${DROP} px into place`);
};

test('the cards drop into their columns one after another, in input order', () => {
  const beat = beatOf('intro');
  const frames = momentsIn(beat).map((t) => [t, drawnAt(t)]);
  const firsts = data.records.map((record) => {
    const x = COL_X[trace.labels.indexOf(record.label)] + 8;
    const rest = CARD_Y0 + groups.get(record.label).indexOf(record) * CARD_PITCH + 18;
    const seen = frames.map(([t, drawn]) => [t, drawn.texts.find((item) => item.text === record.id && near(item.x, x) && item.alpha > 0)]).filter(([, item]) => item);
    dropsIn(seen.map(([, item]) => item.y), rest, `the card ${record.id}`);
    return seen[0][0];
  });
  rising(firsts, 'the cards come in input order');
  assert.equal(new Set(firsts.map((t) => t.toFixed(2))).size, data.records.length, 'one after another');
});

test('the counts drop into the headers column after column, then the dashed cap draws across the columns from the left', () => {
  const beat = beatOf('count');
  const frames = momentsIn(beat).map((t) => [t, drawnAt(t)]);
  const firsts = trace.labels.map((label, column) => {
    const text = countText({ before: trace.before[label] });
    const seen = frames.map(([t, drawn]) => [t, drawn.texts.find((item) => item.text === text && near(item.x, COL_X[column] + 80) && item.alpha > 0)]).filter(([, item]) => item);
    dropsIn(seen.map(([, item]) => item.y), HEADER_Y, `the count of ${label}`);
    return seen[0][0];
  });
  rising(firsts, 'column after column');
  const capY = CARD_Y0 + trace.cap * CARD_PITCH - 3;
  const end = COL_X[COL_X.length - 1] + COL_W;
  const lines = frames.map(([, drawn]) => drawn.paths.find((item) => item.kind === 'stroke' && item.color === COLOR.amber && near(item.box[1], capY) && near(item.box[3], capY) && item.alpha > 0)).filter(Boolean);
  for (const line of lines) assert.ok(near(line.box[0], COL_X[0]), 'the cap starts at the first column');
  const ends = lines.map((line) => line.box[2]);
  rising(ends, 'the cap');
  assert.ok(distinct(ends) >= 5 && ends[0] < COL_X[0] + 0.1 * (end - COL_X[0]) && near(ends[ends.length - 1], end), 'the cap is seen drawing across');
  assert.ok(firsts[firsts.length - 1] < momentsIn(beat).find((t) => lines.length && drawnAt(t).paths.some((item) => item.kind === 'stroke' && item.color === COLOR.amber && near(item.box[1], capY) && item.alpha > 0)), 'the counts come before the cap');
  dropsIn(textYs(beat, (item) => item.text === `cap ${trace.cap}`), capY - 5, 'the label of the cap');
});

test("in each label's step an amber ring checks the column's count against the cap, closing in on it alone, gone before the step ends", () => {
  for (const beat of timeline.beats.filter((item) => item.kind === 'label')) {
    const column = trace.labels.indexOf(beat.label);
    closesIn(beat, countRing(column), `the ring on the count of ${beat.label}`);
    for (const t of momentsIn(beat)) {
      const drawn = drawnAt(t);
      trace.labels.forEach((label, other) => other === column || assert.ok(!ringedAt(drawn, countRing(other)), `only ${beat.label} is checked in its step`));
    }
    assert.ok(!ringedAt(drawnAt(beat.start + beat.duration - 0.01), countRing(column)), `the ring on ${beat.label} leaves before the step ends`);
  }
});

test("each card's border closes in on it as it is decided: down the column within the cap; over it, the seeded picks in the order drawn, then the cards left out", () => {
  const colorOf = (record) => (!trace.sampled[record.label].includes(record.id) ? COLOR.red : (trace.before[record.label] > trace.cap ? COLOR.blue : COLOR.green));
  for (const beat of timeline.beats.filter((item) => item.kind === 'label')) {
    const group = groups.get(beat.label);
    const sampled = trace.sampled[beat.label];
    const expected = [...sampled, ...group.filter((record) => !sampled.includes(record.id)).map((record) => record.id)];
    const frames = momentsIn(beat).map((t) => [t, drawnAt(t)]);
    const firsts = {};
    for (const record of group) {
      const card = [COL_X[trace.labels.indexOf(record.label)], CARD_Y0 + group.indexOf(record) * CARD_PITCH, COL_W, CARD_H];
      const widths = [];
      for (const [t, drawn] of frames) {
        const border = drawn.paths.find((item) => item.kind === 'stroke' && item.color === colorOf(record) && item.alpha > 0 && centred(item, card));
        if (!border) continue;
        if (firsts[record.id] === undefined) firsts[record.id] = t;
        widths.push(border.box[2] - border.box[0]);
      }
      rising(widths.map((w) => -w), `the border of ${record.id}`);
      assert.ok(distinct(widths) >= 5 && near(widths[0], COL_W + 2 * BORDER_IN, 0.3) && near(widths[widths.length - 1], COL_W), `the border of ${record.id} closes in on its card`);
    }
    assert.deepEqual(Object.keys(firsts).sort((a, b) => firsts[a] - firsts[b]), expected, `the order ${beat.label} is decided in`);
    assert.equal(new Set(Object.values(firsts).map((t) => t.toFixed(2))).size, group.length, 'one card at a time');
  }
});

test("the strip's label drops in as the chips glide, and the panel of counts drops into place", () => {
  dropsIn(textYs(beatOf('order'), (item) => item.text === 'kept, input order (then repeats)'), STRIP_Y + CHIP_H + 15, 'the label of the strip');
  const outro = beatOf('outro');
  const title = 'records per label: before (amber), after (blue)';
  dropsIn(textYs(outro, (item) => item.text === title), PANEL.y + 18, 'the title of the panel');
  for (const t of momentsIn(outro)) {
    const drawn = drawnAt(t);
    const titleText = drawn.texts.find((item) => item.text === title && item.alpha > 0);
    if (!titleText) continue;
    const panel = drawn.paths.find((item) => item.kind === 'fill' && item.color === COLOR.panel && near(item.box[0], PANEL.x) && near(item.box[2] - item.box[0], PANEL.w));
    assert.ok(panel && near(panel.box[1], titleText.y - 18), 'the panel moves with its title');
  }
});

test('the practice intro rings the label below the floor, closing in, and no other', () => {
  const beat = beatOf('practice-intro');
  const below = trace.labels.filter((label) => trace.after[label] < trace.floor);
  assert.deepEqual(below, ['outage']);
  trace.labels.forEach((label, column) => {
    if (below.includes(label)) closesIn(beat, countRing(column), `the ring on ${label}, below the floor of ${trace.floor}`);
    else assert.ok(momentsIn(beat).every((t) => !ringedAt(drawnAt(t), countRing(column))), `${label} is at the floor already`);
  });
  assert.ok(!ringedAt(drawnAt(beat.start + beat.duration - 0.01), countRing(trace.labels.indexOf('outage'))), 'the ring leaves before the step ends');
});

test('the repeat slides down out of the record it repeats, then its amber chip glides from it to the end of the strip on a straight line', () => {
  const beat = beatOf('practice');
  const [id] = trace.practice.repeats;
  const original = data.records.find((record) => record.id === id);
  const column = trace.labels.indexOf(original.label);
  const fromY = CARD_Y0 + groups.get(original.label).indexOf(original) * CARD_PITCH;
  const toY = CARD_Y0 + groups.get(original.label).length * CARD_PITCH;
  const cards = [];
  const chips = [];
  for (const t of momentsIn(beat)) {
    const drawn = drawnAt(t);
    const card = drawn.paths.find((item) => item.kind === 'stroke' && item.color === COLOR.amber && item.alpha > 0 && near(item.box[0], COL_X[column]) && near(item.box[2] - item.box[0], COL_W));
    if (card) cards.push([t, card.box[1]]);
    const chip = drawn.paths.find((item) => item.kind === 'stroke' && item.color === COLOR.amber && item.alpha > 0 && near(item.box[2] - item.box[0], CHIP_W) && near(item.box[3] - item.box[1], CHIP_H));
    if (chip) chips.push([t, chip.box[0], chip.box[1]]);
  }
  const tops = cards.map(([, y]) => y);
  rising(tops, 'the repeat');
  assert.ok(distinct(tops) >= 5 && near(tops[0], fromY, 0.5) && near(tops[tops.length - 1], toY), `the repeat slides from ${id} to the row below the column`);
  const landed = cards.find(([, y]) => near(y, toY))[0];
  const start = [COL_X[column] + 4, toY + 2];
  const end = [STRIP_X0 + trace.kept.length * CHIP_PITCH, STRIP_Y];
  assert.ok(chips.length >= 5 && chips[0][0] >= landed - 1e-9, 'the chip leaves once the repeat has landed');
  for (const [, x, y] of chips) assert.ok(Math.abs((x - start[0]) * (end[1] - start[1]) - (y - start[1]) * (end[0] - start[0])) < 1e-6, 'the chip keeps to the straight way');
  const xs = chips.map(([, x]) => x);
  rising(xs.map((x) => -x), 'the chip');
  assert.ok(distinct(xs) >= 5 && near(xs[0], start[0], 0.5) && near(chips[chips.length - 1][1], end[0]) && near(chips[chips.length - 1][2], end[1]), 'the chip goes the whole way to the end of the strip');
});

test('every step ends on its own picture: no ring, every border on its card, every chip in its slot', () => {
  for (const beat of timeline.beats) {
    const drawn = drawnAt(beat.start + beat.duration - 1e-6);
    trace.labels.forEach((label, column) => assert.ok(!ringedAt(drawn, countRing(column)), `no ring at the end of ${beat.kind}`));
    for (const border of drawn.paths.filter((item) => item.kind === 'stroke' && [COLOR.green, COLOR.blue, COLOR.red].includes(item.color))) {
      const width = border.box[2] - border.box[0];
      assert.ok(near(width, COL_W) || near(width, CHIP_W), `every border sits on its card or chip at the end of ${beat.kind}`);
    }
  }
  const end = drawnAt(timeline.duration);
  const slots = end.paths.filter((item) => item.kind === 'stroke' && (item.color === COLOR.green || item.color === COLOR.amber) && near(item.box[2] - item.box[0], CHIP_W));
  assert.deepEqual(slots.map((item) => [item.box[0], item.box[1]]), trace.practice.kept.map((id, slot) => [STRIP_X0 + slot * CHIP_PITCH, STRIP_Y]));
});

// ---------------------------------------------------------------- further inputs

// After each rest the figure caps another support export. Each must replay what the Python functions do (its sampled
// ids and repeats come from its stored trace, as the lesson's come from expected-trace.json), its captions must state
// its own labels, counts and ids, each card must be decided in its own order and colour, the kept ids must glide into
// input order, every label below the floor must be ringed and lifted, each repeat must slide into its own label's next
// row and its chip glide to its slot, and nothing may run into the panel.
const alternateTraces = read('../scenarios/balance-classes-by-downsampling/python/fixtures/alternate-traces.json');
const alternates = read('../scenarios/balance-classes-by-downsampling/python/fixtures/alternate-inputs.json').map((input, index) => {
  const stored = alternateTraces[index];
  const own = buildTrace(input, { sampled: stored.sampled, repeats: stored.practice.repeats });
  return { data: input, stored, trace: own, timeline: buildTimeline(own, input), groups: groupByLabel(input.records) };
});
const drawnFor = (run, seconds) => {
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
  drawScene(ctx, sceneAt(run.timeline, run.trace, run.data, seconds));
  return out;
};
const framesFor = (run, beat) => momentsIn(beat).map((t) => [t, drawnFor(run, t)]);
const beatFor = (run, kind) => run.timeline.beats.find((beat) => beat.kind === kind);
const ringFor = (run, column) => ringBox({}, { x: COL_X[column], before: run.trace.before[run.trace.labels[column]] });
const LESSON_WORDS = /\b(billing|access|outage|r(1[0-2]|[1-9]))\b/;
const FURTHER = [
  ["7 records from the support export, each an id, a label, and the customer's text, shown by label. The cap is 2 per label.",
    "What shipped: trained on the skew. Always answering account is right 5 of 7 times (71 percent), so that is what the model learned to do.",
    "count_labels, a Counter that adds one per record: account 5, returns 1, shipping 1. The labels are then visited in sorted order against the cap of 2.",
    "account has 5 records, over the cap: random.Random(7).sample keeps m4, m2 and drops m1, m5, m7.",
    "returns has 1 record, within the cap of 2: every record is kept (m6).",
    "shipping has 1 record, within the cap of 2: every record is kept (m3).",
    "The kept records were gathered label by label, so they are sorted back into input order by position: m2, m3, m4, m6.",
    "4 kept, 3 dropped, every label at 2 or fewer. Always answering account is right 2 of 4 times (50 percent) after, down from 71.",
    "Practice variation: lift every label below a floor of 2 by repeating a seeded random pick of its own records.",
    "returns gains one repeat, m6; shipping gains one repeat, m3: 6 records, every label at 2. The best constant answer is right 2 of 6 times (33 percent)."],
  ["9 records from the support export, each an id, a label, and the customer's text, shown by label. The cap is 3 per label.",
    "What shipped: trained on the skew. Always answering howto is right 6 of 9 times (67 percent), so that is what the model learned to do.",
    "count_labels, a Counter that adds one per record: bug 1, howto 6, request 2. The labels are then visited in sorted order against the cap of 3.",
    "bug has 1 record, within the cap of 3: every record is kept (q2).",
    "howto has 6 records, over the cap: random.Random(42).sample keeps q9, q1, q8 and drops q3, q5, q6.",
    "request has 2 records, within the cap of 3: every record is kept (q4, q7).",
    "The kept records were gathered label by label, so they are sorted back into input order by position: q1, q2, q4, q7, q8, q9.",
    "6 kept, 3 dropped, every label at 3 or fewer. Always answering howto is right 3 of 6 times (50 percent) after, down from 67.",
    "Practice variation: lift every label below a floor of 3 by repeating a seeded random pick of its own records.",
    "bug gains two repeats, q2, q2; request gains one repeat, q7: 9 records, every label at 3. The best constant answer is right 3 of 9 times (33 percent)."],
];

test('the further inputs replay what the Python solution does, and their captions state their own labels, counts and ids', () => {
  assert.equal(alternates.length, FURTHER.length);
  alternates.forEach((alt, index) => {
    assert.deepEqual(alt.trace, alt.stored);
    assert.deepEqual(alt.timeline.beats.map((beat) => beat.kind), kinds);
    const captions = alt.timeline.beats.flatMap((beat) => [beat.caption, beat.captionLate].filter(Boolean));
    assert.deepEqual(captions, FURTHER[index], `input ${index + 2}: every caption, in order`);
    assert.ok(!LESSON_WORDS.test(captions.join(' ')), `input ${index + 2} borrows nothing from the lesson's records`);
    for (const beat of alt.timeline.beats) {
      for (const item of drawnFor(alt, beat.start + beat.duration - 1e-6).texts) assert.ok(!LESSON_WORDS.test(item.text), `input ${index + 2}: "${item.text}" at the end of ${beat.kind}`);
    }
    const end = sceneAt(alt.timeline, alt.trace, alt.data, alt.timeline.duration);
    assert.deepEqual(end.chips.map((chip) => chip.id), alt.stored.practice.kept);
    assert.deepEqual(end.chips.map((chip) => chip.kind), [...alt.stored.kept.map(() => 'kept'), ...alt.stored.practice.repeats.map(() => 'repeat')]);
    assert.deepEqual(end.cards.filter((card) => card.border === 'red').map((card) => card.id), alt.stored.dropped);
    assert.deepEqual(end.counts, { kept: alt.stored.kept.length, dropped: alt.stored.dropped.length, repeats: alt.stored.practice.repeats.length });
    const [top, total] = alt.stored.practice.majority;
    assert.equal(end.panel.majorityText, `at most ${top} of ${total} (${Math.round((100 * top) / total)}%)`);
  });
});

test("each further input: in each label's step a ring checks its count, then each card's border closes in, in its own order and colour", () => {
  for (const alt of alternates) {
    const colorOf = (record) => (!alt.trace.sampled[record.label].includes(record.id) ? COLOR.red : (alt.trace.before[record.label] > alt.trace.cap ? COLOR.blue : COLOR.green));
    for (const beat of alt.timeline.beats.filter((item) => item.kind === 'label')) {
      const column = alt.trace.labels.indexOf(beat.label);
      const frames = framesFor(alt, beat);
      const box = ringFor(alt, column);
      const widths = frames.map(([, drawn]) => drawn.paths.find((item) => item.kind === 'stroke' && item.color === COLOR.amber && item.alpha > 0 && centred(item, box))).filter(Boolean).map((item) => item.box[2] - item.box[0]);
      assert.ok(distinct(widths) >= 5 && near(widths[0], box[2] + 2 * CLOSE_IN, 0.6) && near(widths.at(-1), box[2]), `the ring on the count of ${beat.label} closes in`);
      const group = alt.groups.get(beat.label);
      const sampled = alt.trace.sampled[beat.label];
      const order = [...sampled, ...group.filter((record) => !sampled.includes(record.id)).map((record) => record.id)];
      const firsts = {};
      for (const record of group) {
        const card = [COL_X[column], CARD_Y0 + group.indexOf(record) * CARD_PITCH, COL_W, CARD_H];
        const seen = frames.map(([t, drawn]) => [t, drawn.paths.find((item) => item.kind === 'stroke' && item.color === colorOf(record) && item.alpha > 0 && centred(item, card))]).filter(([, item]) => item);
        firsts[record.id] = seen[0][0];
        const sizes = seen.map(([, item]) => item.box[2] - item.box[0]);
        rising(sizes.map((w) => -w), `the border of ${record.id}`);
        assert.ok(distinct(sizes) >= 5 && near(sizes[0], COL_W + 2 * BORDER_IN, 0.3) && near(sizes.at(-1), COL_W), `the border of ${record.id} closes in on its card`);
      }
      assert.deepEqual(Object.keys(firsts).sort((a, b) => firsts[a] - firsts[b]), order, `the order ${beat.label} is decided in`);
      const end = frames.at(-1)[1];
      for (const record of group.filter((item) => !sampled.includes(item.id))) assert.ok(end.texts.some((item) => item.text === 'dropped' && near(item.y, CARD_Y0 + group.indexOf(record) * CARD_PITCH + 18)), `${record.id} is tagged dropped`);
    }
  }
});

test('each further input: the kept ids glide into the strip in input order, each on a straight line from its card', () => {
  for (const alt of alternates) {
    const beat = beatFor(alt, 'order');
    const frames = framesFor(alt, beat);
    alt.trace.kept.forEach((id, slot) => {
      const record = alt.data.records.find((item) => item.id === id);
      const start = [COL_X[alt.trace.labels.indexOf(record.label)] + 4, CARD_Y0 + alt.groups.get(record.label).indexOf(record) * CARD_PITCH + 2];
      const end = [STRIP_X0 + slot * CHIP_PITCH, STRIP_Y];
      const seen = frames.map(([, drawn]) => drawn.texts.find((item) => item.text === id && item.align === 'center' && item.alpha > 0)).filter(Boolean).map((item) => [item.x - CHIP_W / 2, item.y - 16]);
      assert.ok(distinct(seen.map(([x]) => x)) >= 5, `the chip ${id} is seen gliding`);
      for (const [x, y] of seen) assert.ok(Math.abs((x - start[0]) * (end[1] - start[1]) - (y - start[1]) * (end[0] - start[0])) < 1e-6, `the chip ${id} keeps to the straight way`);
      assert.ok(near(seen.at(-1)[0], end[0]) && near(seen.at(-1)[1], end[1]), `the chip ${id} lands in slot ${slot + 1}`);
    });
  }
});

test("each further input: the practice rings every label below the floor, each repeat slides into its own label's next row, and each repeat chip glides to its slot", () => {
  for (const alt of alternates) {
    const below = alt.trace.labels.filter((label) => alt.trace.after[label] < alt.trace.floor);
    assert.ok(below.length >= 1);
    const intro = framesFor(alt, beatFor(alt, 'practice-intro'));
    alt.trace.labels.forEach((label, column) => {
      const ringed = intro.some(([, drawn]) => drawn.paths.some((item) => item.kind === 'stroke' && item.color === COLOR.amber && item.alpha > 0 && centred(item, ringFor(alt, column))));
      assert.equal(ringed, below.includes(label), `${label} is ${below.includes(label) ? '' : 'not '}ringed below the floor`);
    });
    const frames = framesFor(alt, beatFor(alt, 'practice'));
    const end = frames.at(-1)[1];
    const repeats = alt.trace.practice.repeats;
    const rows = {};
    repeats.forEach((id, extra) => {
      const original = alt.data.records.find((record) => record.id === id);
      const column = alt.trace.labels.indexOf(original.label);
      const row = alt.groups.get(original.label).length + (rows[original.label] || 0);
      rows[original.label] = (rows[original.label] || 0) + 1;
      const toY = CARD_Y0 + row * CARD_PITCH;
      const fromY = CARD_Y0 + alt.groups.get(original.label).indexOf(original) * CARD_PITCH;
      const tops = frames.map(([, drawn]) => drawn.paths.filter((item) => item.kind === 'stroke' && item.color === COLOR.amber && item.alpha > 0 && near(item.box[0], COL_X[column]) && near(item.box[2] - item.box[0], COL_W)).map((item) => item.box[1]).find((y) => Math.abs(y - (fromY + (toY - fromY) * 0.5)) <= Math.abs(toY - fromY) / 2 + 1e-6)).filter((y) => y !== undefined);
      assert.ok(tops.some((y) => near(y, fromY, 0.5)) && end.paths.some((item) => item.kind === 'stroke' && item.color === COLOR.amber && near(item.box[0], COL_X[column]) && near(item.box[1], toY)), `the repeat ${id} slides from its record down to row ${row + 1} of ${original.label}`);
      assert.ok(end.texts.some((item) => item.text === 'repeat' && near(item.y, toY + 18)), `the repeat ${id} is tagged`);
      const slot = alt.trace.kept.length + extra;
      assert.ok(end.paths.some((item) => item.kind === 'stroke' && item.color === COLOR.amber && near(item.box[0], STRIP_X0 + slot * CHIP_PITCH) && near(item.box[1], STRIP_Y) && near(item.box[2] - item.box[0], CHIP_W)), `the chip of the repeat ${id} lands in slot ${slot + 1}`);
    });
    for (const label of alt.trace.labels) {
      const cards = end.paths.filter((item) => item.kind === 'stroke' && item.alpha > 0 && near(item.box[0], COL_X[alt.trace.labels.indexOf(label)]) && near(item.box[2] - item.box[0], COL_W));
      const tops = cards.map((item) => item.box[1]).sort((a, b) => a - b);
      assert.deepEqual(tops, tops.map((_, row) => CARD_Y0 + row * CARD_PITCH), `the cards of ${label} fill their rows with no gap`);
    }
  }
});

test('each further input: every text stays on the canvas, and no card, chip or text runs into the panel', () => {
  const width = (item) => item.text.length * 0.6 * Number(/([\d.]+)px/.exec(item.font)[1]);
  const inPanel = (x0, y0, x1, y1) => x1 > PANEL.x && x0 < PANEL.x + PANEL.w && y1 > PANEL.y - DROP && y0 < PANEL.y + PANEL.h;
  for (const alt of alternates) {
    const outro = beatFor(alt, 'outro');
    for (let t = 0; t <= alt.timeline.duration + 1e-9; t += 0.25) {
      const drawn = drawnFor(alt, Math.min(t, alt.timeline.duration));
      const panelShown = t >= outro.start;
      for (const item of drawn.texts.filter((text) => text.alpha > 0)) {
        const left = item.align === 'center' ? item.x - width(item) / 2 : item.align === 'right' ? item.x - width(item) : item.x;
        assert.ok(left >= 0 && left + width(item) <= W, `"${item.text}" on the canvas at ${t}`);
        const ownPanel = item.x >= PANEL.x + 12 - 1e-9 && item.y > PANEL.y - DROP;
        if (panelShown && !ownPanel) assert.ok(!inPanel(left, item.y - 9, left + width(item), item.y + 2), `"${item.text}" clear of the panel at ${t}`);
      }
      // The cap label stands at the right end of the last column, over the row the cap allows last: it may be hidden
      // by an opaque card drawn over it, but never seen through a faded (dropped) card.
      const capLabel = drawn.texts.find((item) => item.text === `cap ${alt.trace.cap}` && item.alpha > 0);
      if (capLabel) {
        const box = [capLabel.x - width(capLabel), capLabel.y - 9, capLabel.x, capLabel.y + 2];
        for (const card of drawn.paths.filter((path) => path.kind === 'stroke' && path.color === COLOR.red && near(path.box[2] - path.box[0], COL_W))) {
          assert.ok(!(box[2] > card.box[0] && box[0] < card.box[2] && box[3] > card.box[1] && box[1] < card.box[3]), `the cap label is seen through a dropped card at ${t}`);
        }
      }
      if (!panelShown) continue;
      for (const item of drawn.paths.filter((path) => path.kind === 'stroke' && path.alpha > 0 && (near(path.box[2] - path.box[0], COL_W) || near(path.box[2] - path.box[0], CHIP_W)))) {
        assert.ok(!inPanel(...item.box), `a card or chip at ${item.box.map((v) => v.toFixed(0))} clear of the panel at ${t}`);
      }
    }
  }
});
