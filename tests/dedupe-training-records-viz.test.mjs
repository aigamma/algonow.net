// The lesson animation must replay the real functions: its trace is compared
// with the fixture the Python suite derives from solution.py, its timeline
// must be a reading pace, and its scenes must stay consistent at every
// sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, normalize, W, H } from '../scenarios/dedupe-training-records/visuals/dedupeModel.js';
import { DROP, CLOSE_IN, COLOR, CARD_X, CARD_W, CARD_STEP, BOX_X, BOX_W, BOX_Y, EVAL_Y, SET_X, SET_W, SET_Y, ROW_Y0, ROW_STEP, KEPT_Y, CHIP_W, CHIP_H, CHIP_STEP, COUNTS_Y, cardRect, rowRect, evalRect, around } from '../scenarios/dedupe-training-records/visuals/dedupeModel.js';
import { near as within, motionRecorder } from './helpers/lesson-motion.mjs';

const read = (relative) => JSON.parse(fs.readFileSync(new URL(relative, import.meta.url), 'utf8'));
const data = read('../scenarios/dedupe-training-records/python/fixtures/records.json');
const expected = read('../scenarios/dedupe-training-records/python/fixtures/expected-trace.json');
const trace = buildTrace(data);
const timeline = buildTimeline(trace, data);

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual(trace.steps.map((step) => step.decision), ['kept', 'kept', 'kept', 'dropped', 'kept', 'dropped', 'dropped', 'kept']);
  assert.deepEqual(trace.practice.steps.map((step) => step.decision), ['kept', 'overlap', 'kept', 'dropped', 'overlap', 'overlap', 'dropped', 'kept']);
  assert.equal(normalize('  Rotate,   the\tkey!!  '), 'rotate the key');
  assert.equal(normalize('E4031: key not active'), 'e4031 key not active');
});

test('the timeline is a reading pace and complete: no beat under a second, about half a minute in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 1, `${beat.kind} lasts ${beat.duration} seconds`);
  for (const beat of timeline.beats.filter((b) => b.kind === 'record')) assert.ok(beat.duration >= 2 && beat.duration <= 3, 'a steady beat for the repetitive records');
  assert.equal(timeline.beats.filter((beat) => beat.kind === 'record').length, 8);
  assert.equal(timeline.beats.filter((beat) => beat.kind === 'overlap').length, 1);
  assert.equal(timeline.beats.filter((beat) => beat.kind === 'practice').length, 1);
});

test('captions state the measured keys and decisions, and the scenes end in the right states', () => {
  const captions = timeline.beats.map((beat) => beat.caption + (beat.captionLate || '')).join(' ');
  for (const phrase of ['normalizes to "how do i rotate a key"', 'duplicate of r1', 'duplicate of r2', 'r4 "how do i rotate a key"',
    'r7 "How do I rotate a key ?"', '2 of 3 have a twin', '(r2, r5)', '5 kept, 3 dropped', '3 kept (r1, r3, r8)', '2 duplicates (r4, r7)',
    '3 overlaps (r2, r5, r6)', 'r6 shares the key of r2', 'exact-string dedupe', 'has 8 members']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  const outro = timeline.beats.find((beat) => beat.kind === 'outro');
  const atOutro = sceneAt(timeline, trace, data, outro.start + 0.1);
  assert.deepEqual(atOutro.setRows.map((row) => row.id), ['r1', 'r2', 'r3', 'r5', 'r8']);
  assert.deepEqual(atOutro.keptIds.map((entry) => entry.id), ['r1', 'r2', 'r3', 'r5', 'r8']);
  assert.deepEqual(atOutro.links.map((link) => [data.records[link.card].id, data.records[link.twin].id]), [['r4', 'r1'], ['r6', 'r2'], ['r7', 'r1']]);
  assert.deepEqual(atOutro.evalRows.map((row) => (row.match === null ? null : atOutro.setRows[row.match].id)), ['r2', null, 'r5']);
  assert.deepEqual(atOutro.counts, { kept: 5, dropped: 3, overlaps: 0 });
  const end = sceneAt(timeline, trace, data, timeline.duration);
  assert.deepEqual(end.keptIds.filter((entry) => entry.alpha > 0.5).map((entry) => entry.id), ['r1', 'r3', 'r8']);
  assert.deepEqual(end.cards.filter((card) => card.state === 'overlap').map((card) => card.id), ['r2', 'r5', 'r6']);
  assert.deepEqual(end.counts, { kept: 3, dropped: 2, overlaps: 3 });
  assert.equal(end.finished, true);
});

test('every sampled moment is consistent: bounded sets, monotonic counts until the practice, a ghost that travels', () => {
  const practice = timeline.beats.find((beat) => beat.kind === 'practice');
  let previousKept = 0;
  let sawGhost = false;
  for (let t = 0; t <= timeline.duration; t += 0.25) {
    const scene = sceneAt(timeline, trace, data, t);
    assert.ok(scene.caption.length > 20, `caption at ${t}`);
    assert.ok(scene.setRows.length <= 5 && scene.keptIds.length <= 5 && scene.links.length <= 3, `bounds at ${t}`);
    if (t < practice.start) {
      assert.ok(scene.counts.kept >= previousKept, `monotonic kept at ${t}`);
      previousKept = scene.counts.kept;
    }
    for (const row of scene.setRows) assert.ok(row.alpha >= 0 && row.alpha <= 1 && row.overlap >= 0 && row.overlap <= 1);
    for (const card of scene.cards) assert.ok(['waiting', 'kept', 'dropped', 'overlap'].includes(card.state));
    if (scene.keyBox) for (const stage of scene.keyBox.stages) assert.ok(stage.alpha >= 0 && stage.alpha <= 1);
    if (scene.ghost) {
      sawGhost = true;
      assert.ok(scene.ghost.progress >= 0 && scene.ghost.progress <= 1);
    }
  }
  assert.ok(sawGhost, 'the key must be seen travelling to the set');
});

test('drawScene runs against a bare 2D context at sampled moments', () => {
  const calls = new Set();
  const ctx = new Proxy({}, {
    get: (target, key) => (key === 'canvas' ? { width: W, height: H } : (...args) => { calls.add(String(key)); return undefined; }),
    set: () => true,
  });
  for (const t of [0, 1, 2.9, 3.2, 3.9, 4.6, 5.5, 8.4, 11.2, 13, 16, 18.7, 21.5, 24.4, 25.5, 27, 28.5, 30.5, 31.5, 33, timeline.duration]) {
    drawScene(ctx, sceneAt(timeline, trace, data, t));
  }
  for (const needed of ['fillRect', 'fillText', 'stroke', 'fill', 'beginPath', 'bezierCurveTo']) assert.ok(calls.has(needed), needed);
});

// ---------------------------------------------------------------- motion

// The recorder of the moving figures, measuring text as the QA recorder does (six pixels a character). A curve is
// recorded by its end point. With `boxes`, a rounded box is recorded by its rectangle; without, rounded boxes are
// not recorded, so the only paths left are the links and the rings.
const measureText = (text) => ({ width: String(text).length * 6 });
const sceneOf = (seconds) => sceneAt(timeline, trace, data, seconds);
const drawnAt = (seconds, boxes = false) => {
  const out = motionRecorder(W, H);
  const ctx = new Proxy(out.ctx, {
    get: (target, key) => {
      if (key === 'measureText') return measureText;
      if (key === 'bezierCurveTo') return (x1, y1, x2, y2, x, y) => target.lineTo(x, y);
      if (key === 'roundRect' && boxes) return (x, y, w, h) => target.rect(x, y, w, h);
      return target[key];
    },
    set: (target, key, value) => { target[key] = value; return true; },
  });
  drawScene(ctx, sceneOf(seconds));
  return out;
};
const rising = (values, what) => values.forEach((value, step) => step === 0 || assert.ok(value >= values[step - 1] - 1e-9, `${what} only goes one way`));
const distinct = (values) => new Set(values.map((value) => value.toFixed(2))).size;
// Every 0.02 s of a step, and its very last moment.
const framesIn = (beat, boxes = false) => {
  const out = [];
  for (let t = beat.start; t < beat.start + beat.duration - 1e-6; t += 0.02) out.push([t, drawnAt(t, boxes)]);
  out.push([beat.start + beat.duration - 1e-6, drawnAt(beat.start + beat.duration - 1e-6, boxes)]);
  return out;
};
const beatsOf = (kind) => timeline.beats.filter((beat) => beat.kind === kind);
const indexOf = (id) => trace.steps.findIndex((step) => step.id === id);
// A text that drops DROP px into its place and settles there; gives when it was first seen.
const comesIn = (frames, find, rest, what) => {
  const items = frames.map(([t, drawn]) => [t, drawn.texts.find((item) => item.alpha > 0 && find(item))]).filter(([, item]) => item);
  const values = items.map(([, item]) => item.y);
  assert.ok(values.length > 0, `${what} is drawn`);
  rising(values, what);
  assert.ok(distinct(values) >= 5 && within(values[0], rest - DROP, 1) && within(values[values.length - 1], rest, 1e-9), `${what} drops ${DROP} px into place`);
  return items[0][0];
};
// A ring path that closes in on its box from CLOSE_IN px out, in its colour; gives when it was first seen.
const ringCloses = (frames, color, box, what) => {
  const own = (drawn) => drawn.paths.find((item) => item.kind === 'stroke' && item.color === color && item.alpha > 0 && within((item.box[0] + item.box[2]) / 2, box[0] + box[2] / 2, 1e-6) && within((item.box[1] + item.box[3]) / 2, box[1] + box[3] / 2, 1e-6) && within(item.box[3] - item.box[1] - (item.box[2] - item.box[0]), box[3] - box[2], 1e-6));
  const widths = frames.map(([, drawn]) => own(drawn)).filter(Boolean).map((item) => item.box[2] - item.box[0]);
  assert.ok(widths.length > 0, `${what} is ringed`);
  rising(widths.map((w) => -w), `the ring on ${what}`);
  assert.ok(distinct(widths) >= 5 && within(widths[0], box[2] + 2 * CLOSE_IN, 0.6) && within(widths[widths.length - 1], box[2], 1e-9), `the ring on ${what} is seen closing in`);
  return frames.find(([, drawn]) => own(drawn))[0];
};
// The top of a link drawn out from (x0, y0) up toward a place above it, frame by frame.
const linkTops = (frames, color, x0, y0) => frames.map(([, drawn]) => drawn.paths.find((item) => item.kind === 'stroke' && item.color === color && within(item.box[0], x0) && within(item.box[3], y0))).filter(Boolean).map((item) => item.box[1]);

test('the cards drop in one after another, then a ring closes on all eight as the caption names what shipped: a set of the raw prompts with eight members', () => {
  const frames = framesIn(beatsOf('intro')[0]);
  const landed = data.records.map((record, index) => comesIn(frames, (item) => item.text === record.id && within(item.x, CARD_X + 8), cardRect(index).y + 18, `the card of ${record.id}`));
  rising(landed, 'one card after another');
  assert.equal(distinct(landed), data.records.length);
  const rung = ringCloses(frames, COLOR.ink, around(cardRect(0), 6, (data.records.length - 1) * CARD_STEP), 'the eight raw prompts');
  assert.ok(rung > landed.at(-1), 'the ring comes once every card is in');
  assert.ok(sceneOf(rung).caption.startsWith('What shipped'), 'while the caption names what shipped');
  assert.equal(new Set(data.records.map((record) => record.prompt)).size, data.records.length, 'eight different raw prompts');
});

test('for each record the three stages of normalize drop into the key box in order, and as its key lands a ring closes on its row: green for a new key, red for a repeat', () => {
  for (const beat of beatsOf('record')) {
    const frames = framesIn(beat);
    const { step } = beat;
    const stagesIn = ['lowercase', 'letters, digits, spaces', 'single spaces'].map((label, i) => comesIn(frames, (item) => item.text === label, BOX_Y + 20 + i * 36, `stage ${i + 1} of ${step.id}`));
    rising(stagesIn, `the stages of ${step.id}`);
    assert.equal(distinct(stagesIn), 3);
    const row = trace.kept.indexOf(step.decision === 'kept' ? step.id : step.twin);
    const rung = ringCloses(frames, step.decision === 'kept' ? COLOR.green : COLOR.red, around(rowRect(row)), `the row of the key of ${step.id}`);
    assert.ok(rung > stagesIn[2], 'the key lands after its last stage');
    assert.equal(sceneOf(beat.start + beat.duration - 1e-6).setRows[row].key, step.key, `the key of ${step.id} is on that row`);
  }
});

test('a new key grows the set by one row while it glides in, and its chip drops into the kept list once the row is in', () => {
  let rows = 0;
  for (const beat of beatsOf('record').filter((b) => b.step.decision === 'kept')) {
    rows += 1;
    const frames = framesIn(beat, true);
    const panel = (drawn) => drawn.paths.find((item) => item.kind === 'fill' && item.color === COLOR.panel && within(item.box[0], SET_X) && within(item.box[1], SET_Y));
    const heights = frames.map(([, drawn]) => panel(drawn).box[3] - SET_Y);
    rising(heights, `the set while ${beat.step.id} comes in`);
    const before = 16 + Math.max(rows - 1, 1) * ROW_STEP;
    const after = 16 + rows * ROW_STEP;
    assert.ok(within(heights[0], before) && within(heights.at(-1), after), `the set grows from ${before} to ${after} px`);
    if (rows > 1) assert.ok(distinct(heights) >= 5, `the set is seen growing for ${beat.step.id}`);
    const grown = frames.find(([, drawn]) => within(panel(drawn).box[3] - SET_Y, after))[0];
    const chip = comesIn(frames, (item) => item.text === beat.step.id && within(item.x, SET_X + (rows - 1) * CHIP_STEP + 14), KEPT_Y + 15, `the chip of ${beat.step.id}`);
    assert.ok(chip > grown - 1e-9, 'the chip comes once the row is in');
  }
  assert.equal(rows, trace.kept.length);
});

test('a repeated key draws its red link out from the dropped card to its twin while the key travels', () => {
  for (const beat of beatsOf('record').filter((b) => b.step.decision === 'dropped')) {
    const from = cardRect(beat.index);
    const to = cardRect(indexOf(beat.step.twin));
    const fy = from.y + from.h / 2;
    const ty = to.y + to.h / 2;
    const tops = linkTops(framesIn(beat), COLOR.red, CARD_X + CARD_W, fy);
    rising(tops.map((y) => -y), `the link from ${beat.step.id}`);
    assert.ok(distinct(tops) >= 5 && tops[0] > ty + (fy - ty) / 2 && within(tops.at(-1), ty), `the link from ${beat.step.id} is seen drawn out to ${beat.step.twin}`);
  }
});

test('the evaluation prompts drop in one after another, and amber links are drawn out to the two kept keys they match, each ringed as its link arrives', () => {
  const beat = beatsOf('overlap')[0];
  const frames = framesIn(beat);
  const end = sceneOf(beat.start + beat.duration - 1e-6);
  const landed = trace.overlap.eval_keys.map((key, index) => comesIn(frames, (item) => item.text === `"${key}"` && within(item.x, BOX_X + 8), evalRect(index).y + 16, `the evaluation prompt "${key}"`));
  rising(landed, 'one prompt after another');
  let previous = 0;
  end.evalRows.forEach((row, index) => {
    if (row.match === null) return;
    const from = evalRect(index);
    const to = rowRect(row.match);
    const ty = to.y + to.h / 2;
    const tops = linkTops(frames, COLOR.amber, BOX_X + BOX_W, from.y + from.h / 2);
    rising(tops.map((y) => -y), `the link from "${row.key}"`);
    assert.ok(distinct(tops) >= 5 && within(tops.at(-1), ty), `the link from "${row.key}" is seen drawn out to its kept key`);
    const rung = ringCloses(frames, COLOR.amber, around(to), `the kept key "${end.setRows[row.match].key}"`);
    assert.ok(rung > previous && rung > landed.at(-1), 'one kept key after the other, once the prompts are in');
    previous = rung;
  });
  assert.deepEqual(end.evalRows.map((row) => (row.match === null ? null : end.setRows[row.match].id)), ['r2', null, 'r5']);
});

test('the outro rings the kept list, then each dropped card in turn', () => {
  const frames = framesIn(beatsOf('outro')[0]);
  const kept = ringCloses(frames, COLOR.green, around({ x: SET_X, y: KEPT_Y, w: (trace.kept.length - 1) * CHIP_STEP + CHIP_W, h: CHIP_H }, 4), 'the kept list');
  const drops = trace.dropped.map(([id]) => ringCloses(frames, COLOR.red, around(cardRect(indexOf(id))), `the dropped card ${id}`));
  rising([kept, ...drops], 'the kept list, then the drops in order');
  assert.equal(distinct([kept, ...drops]), 1 + trace.dropped.length);
});

test('the practice rings the evaluation prompts that have a twin, then tags each overlap in turn under a ring while its chip rises out of the kept list and the counts follow', () => {
  const intro = framesIn(beatsOf('practice-intro')[0]);
  const matched = trace.overlap.eval_keys.map((key, index) => (trace.overlap.matches.some((match) => match.key === key) ? index : null)).filter((index) => index !== null);
  assert.deepEqual(matched, [0, 2]);
  rising(matched.map((index) => ringCloses(intro, COLOR.amber, around(evalRect(index)), `evaluation prompt ${index + 1}`)), 'one prompt, then the other');
  const frames = framesIn(beatsOf('practice')[0]);
  const tagged = trace.practice.overlaps.map((id) => ringCloses(frames, COLOR.amber, around(cardRect(indexOf(id))), `the overlap ${id}`));
  rising(tagged, 'one overlap after another');
  assert.equal(distinct(tagged), trace.practice.overlaps.length);
  for (const id of trace.practice.overlaps.filter((overlap) => trace.kept.includes(overlap))) {
    const x = SET_X + trace.kept.indexOf(id) * CHIP_STEP + 14;
    const ys = frames.map(([, drawn]) => drawn.texts.find((item) => item.text === id && item.alpha > 0 && within(item.x, x))).filter(Boolean).map((item) => item.y);
    rising(ys.map((y) => -y), `the chip of ${id}`);
    assert.ok(distinct(ys) >= 5 && within(ys[0], KEPT_Y + 15) && ys.at(-1) < KEPT_Y + 15 - DROP / 2, `the chip of ${id} rises out as it fades`);
    assert.ok(!frames.at(-1)[1].texts.some((item) => item.text === id && within(item.x, x)), `the chip of ${id} is gone`);
  }
  const counts = [...new Set(frames.map(([, drawn]) => drawn.texts.find((item) => within(item.y, COUNTS_Y) && item.text.includes(' kept, ')).text))];
  assert.deepEqual(counts, ['5 kept, 3 dropped', '4 kept, 3 dropped, 1 overlap removed', '3 kept, 3 dropped, 2 overlaps removed', '3 kept, 2 dropped, 3 overlaps removed']);
  const ringed = ringCloses(frames, COLOR.green, around({ x: SET_X, y: COUNTS_Y - 13, w: SET_W, h: 18 }), 'the counts');
  assert.ok(ringed > tagged.at(-1), 'the counts are ringed once every overlap is tagged');
});

test('no card ever reads "duplicates null", and in the practice r6 lets its old tag go before it is tagged as an overlap', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) assert.ok(!drawnAt(t).texts.some((item) => item.alpha > 0 && item.text.includes('null')), `no "null" at ${t.toFixed(2)} s`);
  const r6 = cardRect(indexOf('r6'));
  const seen = framesIn(beatsOf('practice')[0]).map(([, drawn]) => drawn.texts.filter((item) => item.alpha > 0 && within(item.y, r6.y + 18) && within(item.x, r6.x + r6.w - 8)));
  assert.ok(seen.every((tags) => tags.length <= 1), 'r6 never shows two tags at once');
  const order = seen.filter((tags) => tags.length).map((tags) => tags[0].text);
  const swap = order.indexOf('overlaps eval');
  assert.ok(swap > 0 && order.slice(0, swap).every((text) => text === 'duplicates r2') && order.slice(swap).every((text) => text === 'overlaps eval'), 'duplicates r2, then overlaps eval');
});

test('every step ends on its own picture: no ring left, only the links, and every text at rest', () => {
  const rests = new Set([36, 66, EVAL_Y, BOX_Y + 24, ROW_Y0 + 15, KEPT_Y - 10, KEPT_Y + 15, COUNTS_Y,
    ...[0, 1, 2].flatMap((i) => [BOX_Y + 20 + i * 36, BOX_Y + 34 + i * 36]),
    ...data.records.map((record, index) => cardRect(index).y + 18),
    ...data.eval_prompts.map((prompt, index) => evalRect(index).y + 16),
    ...trace.kept.map((id, index) => rowRect(index).y + 15)].map((y) => y.toFixed(6)));
  for (const beat of timeline.beats) {
    const drawn = drawnAt(beat.start + beat.duration - 1e-6);
    for (const item of drawn.paths) assert.ok(within(item.box[0], CARD_X + CARD_W) || within(item.box[0], BOX_X + BOX_W), `only links at the end of ${beat.kind}, no ring`);
    for (const item of drawn.texts) assert.ok(rests.has(item.y.toFixed(6)), `"${item.text}" in place at the end of ${beat.kind}`);
  }
});

// After each rest the figure plays another export of eight records with its
// own evaluation prompts. Each must replay what the Python functions do, its
// captions must state its own keys and decisions, and its set, chips, rings and
// tags must stand where its decisions put them.
const alternateTraces = read('../scenarios/dedupe-training-records/python/fixtures/alternate-traces.json');
const alternates = read('../scenarios/dedupe-training-records/python/fixtures/alternate-inputs.json').map((input, index) => {
  const own = buildTrace(input);
  return { input, stored: alternateTraces[index], trace: own, timeline: buildTimeline(own, input) };
});
const FURTHER = [
  { phrases: ['A set of the raw prompts has 8 members, because every spelling differs, so nothing was dropped.',
    'r3 "how do i update my card" normalizes to "how do i update my card": already seen, so it is dropped as a duplicate of r1. 2 kept, 1 dropped.',
    'r5 "Why was I charged TWICE?" normalizes to "why was i charged twice": already seen, so it is dropped as a duplicate of r2.',
    'r6 "How do I update my card ?" normalizes to "how do i update my card"', '2 of 3 have a twin among the kept records (r2, r7).',
    '4 kept, 4 dropped, each drop naming its twin.',
    'With the overlap removed: 2 kept (r1, r4), 3 duplicates (r3, r6, r8), 3 overlaps (r2, r5, r7). r5 shares the key of r2, so it is an overlap too, never a duplicate of a kept record.'],
    end: '2 kept, 3 dropped, 3 overlaps removed' },
  { phrases: ['r8 "WHY did my deploy fail" normalizes to "why did my deploy fail": already seen, so it is dropped as a duplicate of r1. 5 kept, 3 dropped.',
    'r7 "Where are build logs stored?" normalizes to "where are build logs stored": not seen before, so it is kept. 5 kept, 2 dropped.',
    '2 of 3 have a twin among the kept records (r4, r7).', '5 kept, 3 dropped, each drop naming its twin.',
    'With the overlap removed: 3 kept (r1, r2, r6), 3 duplicates (r3, r5, r8), 2 overlaps (r4, r7).'],
    end: '3 kept, 3 dropped, 2 overlaps removed', noSharedTwin: true },
];
const drawnFor = (alt, seconds) => {
  const out = motionRecorder(W, H);
  const ctx = new Proxy(out.ctx, {
    get: (target, key) => {
      if (key === 'measureText') return measureText;
      if (key === 'bezierCurveTo') return (x1, y1, x2, y2, x, y) => target.lineTo(x, y);
      return target[key];
    },
    set: (target, key, value) => { target[key] = value; return true; },
  });
  drawScene(ctx, sceneAt(alt.timeline, alt.trace, alt.input, seconds));
  return out;
};

test('the further inputs replay what the Python functions do, and their captions state their own keys and decisions', () => {
  assert.equal(alternates.length, FURTHER.length);
  alternates.forEach((alt, index) => {
    assert.deepEqual(alt.trace, alt.stored);
    const captions = alt.timeline.beats.map((beat) => `${beat.caption} ${beat.captionLate || ''}`).join(' ');
    for (const phrase of FURTHER[index].phrases) assert.ok(captions.includes(phrase), `input ${index + 2}: ${phrase}`);
    if (FURTHER[index].noSharedTwin) assert.ok(!captions.includes('shares the key of'), `input ${index + 2} names no shared twin`);
    const end = drawnFor(alt, alt.timeline.duration);
    assert.ok(end.texts.some((item) => item.text === FURTHER[index].end), `input ${index + 2} ends on ${FURTHER[index].end}`);
  });
});

test('each further input: the set ends above the kept chips, each landing key is ringed green when new and red when seen, and no card reads "duplicates null"', () => {
  alternates.forEach((alt, index) => {
    assert.ok(SET_Y + 16 + alt.trace.kept.length * ROW_STEP <= KEPT_Y - 24, `input ${index + 2}'s set ends above "kept records"`);
    assert.ok(SET_X + (alt.trace.kept.length - 1) * CHIP_STEP + CHIP_W <= SET_X + SET_W, `input ${index + 2}'s chips fit beside the set`);
    for (const beat of alt.timeline.beats.filter((b) => b.kind === 'record')) {
      const scene = sceneAt(alt.timeline, alt.trace, alt.input, beat.start + 2.2);
      const row = scene.setRows.findIndex((entry) => entry.key === beat.step.key);
      const color = beat.step.decision === 'kept' ? COLOR.green : COLOR.red;
      assert.ok(scene.rings.some((r) => r.color === color && within(r.box[1], rowRect(row).y - 3, 1e-9) && r.close > 0), `input ${index + 2}: ${beat.step.id} ringed ${beat.step.decision}`);
    }
    for (let t = 0; t <= alt.timeline.duration; t += 0.25) {
      assert.ok(!drawnFor(alt, t).texts.some((item) => /null|undefined/.test(item.text)), `input ${index + 2} at ${t}`);
      assert.ok(sceneAt(alt.timeline, alt.trace, alt.input, t).setRows.length <= 5);
    }
  });
});

test('every step of every further input ends on its own picture: no ring left, and the counts only grow until the practice', () => {
  for (const alt of alternates) {
    for (const beat of alt.timeline.beats) {
      const scene = sceneAt(alt.timeline, alt.trace, alt.input, beat.start + beat.duration - 1e-6);
      assert.equal(scene.rings.filter((r) => r.close > 0 && r.gone < 1).length, 0, `no ring at the end of ${beat.kind}`);
    }
    const practice = alt.timeline.beats.find((beat) => beat.kind === 'practice-intro').start;
    let previous = { kept: 0, dropped: 0 };
    for (let t = 0; t < practice; t += 0.25) {
      const { counts } = sceneAt(alt.timeline, alt.trace, alt.input, t);
      assert.ok(counts.kept >= previous.kept && counts.dropped >= previous.dropped, `counts fall at ${t}`);
      previous = counts;
    }
    assert.deepEqual(previous, { kept: alt.trace.kept.length, dropped: alt.trace.dropped.length, overlaps: 0 });
  }
});
