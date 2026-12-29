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
