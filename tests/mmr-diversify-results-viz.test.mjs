// The lesson animation must replay the real greedy loop: its trace is
// compared with the fixture the Python suite derives from solution.py and the
// practice answer, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, mmr, topByRelevance, pairwiseMax, W, H } from '../scenarios/mmr-diversify-results/visuals/mmrModel.js';
import { DROP, CLOSE_IN, COLOR, BAR, CX, CW, CY0, PITCH, CH, SX, SW, SY0, SPITCH, RX, RY, LINK_X0, LINK_X1, readoutY } from '../scenarios/mmr-diversify-results/visuals/mmrModel.js';
import { near as within, motionRecorder } from './helpers/lesson-motion.mjs';

const read = (relative) => JSON.parse(fs.readFileSync(new URL(relative, import.meta.url), 'utf8'));
const data = read('../scenarios/mmr-diversify-results/python/fixtures/candidates.json');
const expected = read('../scenarios/mmr-diversify-results/python/fixtures/expected-trace.json');
const trace = buildTrace(data);
const timeline = buildTimeline(trace, data);
const kinds = timeline.beats.map((beat) => beat.kind);
const ids = (indexes) => indexes.map((index) => data.candidates[index].id);

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual(ids(topByRelevance(data.candidates, 3)), ['c1', 'c2', 'c3']);
  assert.deepEqual(ids(mmr(data.candidates, data.similarity, 3, 0.7).picks.map((pick) => pick.index)), ['c1', 'c4', 'c5']);
  assert.deepEqual(ids(mmr(data.candidates, data.similarity, 3, 0.7, 1).picks.map((pick) => pick.index)), ['c1', 'c4', 'c6']);
  assert.throws(() => mmr(data.candidates, data.similarity, 3, 1.5), /between 0 and 1/);
  assert.throws(() => mmr(data.candidates, data.similarity.slice(0, 5), 3, 0.7), /rows/);
  assert.equal(pairwiseMax(data.similarity, [0, 3, 4]), 0.5);
  assert.equal(mmr(data.candidates, data.similarity, 10, 0.7).picks.length, 6, 'k beyond the pool returns every candidate');
});

test('the timeline is a reading pace and complete: no beat under a second, about half a minute in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 1, `${beat.kind} lasts ${beat.duration} seconds`);
  for (const beat of timeline.beats.filter((b) => ['pick', 'score', 'choose'].includes(b.kind))) assert.ok(beat.duration >= 2 && beat.duration <= 3, `about three seconds per decision beat: ${beat.kind} ${beat.duration}`);
  assert.deepEqual(kinds, ['intro', 'pick', 'score', 'choose', 'score', 'choose', 'outro', 'practice-intro', 'practice-block', 'practice-pick']);
});

test('captions state the measured numbers and the scenes end in the right states', () => {
  const captions = timeline.beats.map((beat) => `${beat.caption} ${beat.captionLate || ''}`).join(' ');
  for (const phrase of ['c1, c2, c3: three copies', '0.90 to 0.92', 'c1 scores 0.644', 'c2 0.92 and c3 0.90', 'c2 0.354, c3 0.346, c4 0.425, c5 0.375, c6 0.265',
    'c4 wins at 0.425', 'c2 0.354, c3 0.346, c5 0.375, c6 0.265', 'c5 wins at 0.375', 'highest similarity between any two is 0.50', '2 sources are covered',
    'at most 1 pick per source', 'skips c2 and c3', 'only c6 is allowed', 'c6 is picked at 0.265', 'c1, c4, c6, highest similarity 0.45, three sources']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  const outro = timeline.beats.find((beat) => beat.kind === 'outro');
  const atOutro = sceneAt(timeline, trace, data, outro.start + 0.1);
  assert.deepEqual(atOutro.slots, ['c1', 'c4', 'c5']);
  assert.equal(atOutro.readout.title, 'compare');
  const end = sceneAt(timeline, trace, data, timeline.duration);
  assert.deepEqual(end.slots, ['c1', 'c4', 'c6']);
  assert.deepEqual(end.chips.filter((chip) => chip.state === 'blocked').map((chip) => chip.id), ['c2', 'c3', 'c5']);
  assert.equal(end.finished, true);
  assert.equal(end.inPractice, true);
});

test('each choice beat ends with the round\'s pick in its slot and the round\'s penalties on the chips', () => {
  for (const beat of timeline.beats.filter((b) => b.kind === 'choose' || b.kind === 'pick')) {
    const scene = sceneAt(timeline, trace, data, beat.start + beat.duration - 0.01);
    const round = beat.kind === 'pick' ? expected.rounds[0] : expected.rounds[beat.round];
    const slot = beat.kind === 'pick' ? 0 : beat.round;
    assert.equal(scene.slots[slot], round.picked, `${beat.kind} ${slot}`);
    for (const row of round.rows) {
      const chip = scene.chips.find((c) => c.id === row.id);
      assert.ok(Math.abs(chip.penalty.value - row.penalty) < 1e-9 && Math.abs(chip.score.value - row.score) < 1e-9, `${row.id} in round ${slot}`);
    }
  }
  const scoreBeats = timeline.beats.filter((b) => b.kind === 'score');
  for (const beat of scoreBeats) {
    const scene = sceneAt(timeline, trace, data, beat.start + beat.duration - 0.01);
    for (const row of expected.rounds[beat.round].rows) {
      const chip = scene.chips.find((c) => c.id === row.id);
      assert.ok(Math.abs(chip.penalty.shown - row.penalty) < 1e-9, `penalty bar fully grown for ${row.id}`);
    }
  }
});

test('every sampled moment is consistent: six chips, bounded values, slots only grow until the practice reset', () => {
  let lastFilled = 0;
  for (let t = 0; t <= timeline.duration; t += 0.25) {
    const scene = sceneAt(timeline, trace, data, t);
    assert.ok(scene.caption.length > 20, `caption at ${t}`);
    assert.equal(scene.chips.length, data.candidates.length);
    const filled = scene.slots.filter((id) => id !== null).length;
    assert.ok(filled <= 3);
    if (scene.beat === 'practice-block' && lastFilled === 3) lastFilled = 2;    // the practice replays the third pick
    assert.ok(filled >= lastFilled, `slots shrank at ${t}`);
    lastFilled = filled;
    for (const chip of scene.chips) {
      assert.ok(chip.penalty.value >= 0 && chip.penalty.value <= 1 && chip.penalty.shown <= chip.penalty.value + 1e-9, `penalty of ${chip.id} at ${t}`);
      assert.ok(chip.score.value >= -1 && chip.score.value <= 1, `score of ${chip.id} at ${t}`);
      assert.ok(chip.pos.x >= 0 && chip.pos.x + chip.pos.w <= W && chip.pos.y >= 0 && chip.pos.y + 48 <= H, `${chip.id} inside the canvas at ${t}`);
      assert.ok(chip.alpha >= 0 && chip.alpha <= 1);
    }
    const selectedIds = scene.chips.filter((chip) => chip.state === 'selected').map((chip) => chip.id).sort();
    assert.deepEqual(selectedIds, scene.slots.filter((id) => id !== null).sort(), `selected chips match the slots at ${t}`);
  }
});

test('drawScene runs against a bare 2D context at sampled moments', () => {
  const calls = new Set();
  const ctx = new Proxy({}, {
    get: (target, key) => (key === 'canvas' ? { width: W, height: H } : (...args) => { calls.add(String(key)); return undefined; }),
    set: () => true,
  });
  for (const t of [0, 1, 2, 3.5, 5, 6.5, 8, 9.5, 11, 13, 14.5, 16, 18, 19.5, 21, 23, 24.5, timeline.duration]) {
    drawScene(ctx, sceneAt(timeline, trace, data, t));
  }
  for (const needed of ['fillRect', 'fillText', 'stroke', 'fill', 'beginPath', 'setLineDash']) assert.ok(calls.has(needed), needed);
});

// ---------------------------------------------------------------- motion

// The recorder of the moving figures, measuring text as the QA recorder does (six pixels a character).
const measureText = (text) => ({ width: String(text).length * 6 });
const sceneOf = (seconds) => sceneAt(timeline, trace, data, seconds);
const drawnAt = (seconds) => {
  const out = motionRecorder(W, H);
  const ctx = new Proxy(out.ctx, { get: (target, key) => (key === 'measureText' ? measureText : target[key]), set: (target, key, value) => { target[key] = value; return true; } });
  drawScene(ctx, sceneOf(seconds));
  return out;
};
const rising = (values, what) => values.forEach((value, step) => step === 0 || assert.ok(value >= values[step - 1] - 1e-9, `${what} only goes one way`));
const distinct = (values) => new Set(values.map((value) => value.toFixed(2))).size;
// Every 0.02 s of a step, and its very last moment.
const framesIn = (beat) => {
  const out = [];
  for (let t = beat.start; t < beat.start + beat.duration - 1e-6; t += 0.02) out.push([t, drawnAt(t)]);
  out.push([beat.start + beat.duration - 1e-6, drawnAt(beat.start + beat.duration - 1e-6)]);
  return out;
};
const beatsOf = (kind) => timeline.beats.filter((beat) => beat.kind === kind);
// A text that drops (or, with `below`, rises) DROP px into its place and settles there; gives when it was first seen.
const comesIn = (frames, find, rest, what, below = false) => {
  const items = frames.map(([t, drawn]) => [t, drawn.texts.find((item) => item.alpha > 0 && find(item))]).filter(([, item]) => item);
  const values = items.map(([, item]) => item.y);
  assert.ok(values.length > 0, `${what} is drawn`);
  rising(below ? values.map((y) => -y) : values, what);
  assert.ok(distinct(values) >= 5 && within(values[0], rest + (below ? DROP : -DROP), 1) && within(values[values.length - 1], rest, 1e-9), `${what} comes ${DROP} px into place`);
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
const indexOf = (id) => data.candidates.findIndex((candidate) => candidate.id === id);
const rowY = (index) => CY0 + index * PITCH;
const slotY = (slot) => SY0 + slot * SPITCH;
const slotBox = (slot) => [SX - 4, slotY(slot) - 4, SW + 8, CH + 8];
// The box of a line of the readout, without its leading spaces, and of the source of the chip in a slot.
const lineBox = (text, index) => {
  const lead = text.length - text.trimStart().length;
  return [RX + 12 + lead * 6 - 4, readoutY(index) - 11, text.trim().length * 6 + 8, 15];
};
const sourceBox = (slot, source) => [SX + 40 - 4, slotY(slot) + 36 - 10, source.length * 6 + 8, 14];
const bestLine = (round) => `best: ${round.picked} at ${round.rows.find((row) => row.id === round.picked).score.toFixed(3)}`;
// A line from a row (at y `from`) toward a slot (at y `to`), in its colour: how far it has reached, frame by frame.
const reachOf = (frames, color, from, to) => frames.map(([, drawn]) => drawn.paths.find((item) => {
  if (item.kind !== 'stroke' || item.color !== color || item.alpha <= 0 || !within(item.box[0], LINK_X0)) return false;
  const share = (item.box[2] - LINK_X0) / (LINK_X1 - LINK_X0);
  const end = to < from ? item.box[1] : item.box[3];
  const start = to < from ? item.box[3] : item.box[1];
  return within(start, from) && within(end, from + (to - from) * share, 1e-6);
})).filter(Boolean).map((item) => (item.box[2] - LINK_X0) / (LINK_X1 - LINK_X0));
const linkGrows = (frames, color, from, to, what) => {
  const reach = reachOf(frames, color, from, to);
  rising(reach, what);
  assert.ok(distinct(reach) >= 5 && within(reach.at(-1), 1), `${what} grows all the way to its slot`);
  return frames.find(([, drawn]) => reachOf([[0, drawn]], color, from, to).length)[0];
};
// A chip's name gliding from one place to another; gives the places it was seen at.
const glides = (frames, id, from, to, what) => {
  const seen = frames.map(([, drawn]) => drawn.texts.find((item) => item.text === id && item.alpha > 0)).filter(Boolean);
  rising(seen.map((item) => (item.x - from[0]) * Math.sign(to[0] - from[0])), `${what} across`);
  rising(seen.map((item) => (item.y - from[1]) * Math.sign(to[1] - from[1])), `${what} up or down`);
  assert.ok(distinct(seen.map((item) => item.x)) >= 5 && within(seen[0].x, from[0]) && within(seen[0].y, from[1]) && within(seen.at(-1).x, to[0]) && within(seen.at(-1).y, to[1]), `${what} goes the whole way`);
};

test('the rows drop in one after another and their relevance bars grow to their scores, then a ring closes on the trio that shipped', () => {
  const frames = framesIn(beatsOf('intro')[0]);
  const landed = data.candidates.map((candidate, index) => comesIn(frames, (item) => item.text === candidate.id && within(item.x, CX + 10), rowY(index) + 19, `the row of ${candidate.id}`));
  rising(landed, 'one row after another');
  assert.equal(distinct(landed), data.candidates.length);
  data.candidates.forEach((candidate, index) => {
    const widths = frames.map(([, drawn]) => drawn.rects.find((item) => item.color === COLOR.blue && within(item.x, CX + 40) && item.y >= rowY(index) + 27 - DROP - 1e-9 && item.y <= rowY(index) + 27 + 1e-9)).filter(Boolean).map((item) => item.w);
    rising(widths, `the relevance bar of ${candidate.id}`);
    assert.ok(distinct(widths) >= 5 && within(widths[0], 0, 2) && within(widths.at(-1), BAR * candidate.relevance), `the relevance bar of ${candidate.id} grows to ${candidate.relevance}`);
  });
  const rows = trace.relevance_only.ids.map(indexOf);
  const top = rowY(Math.min(...rows));
  const bottom = rowY(Math.max(...rows)) + CH;
  ringCloses(frames, COLOR.amber, [CX - 6, top - 6, CW + 12, bottom - top + 12], 'the trio that shipped');
});

test('pick 1: the scores and the zero penalties rise in, the best line of the readout drops in under a green ring, and a ring closes on the first slot as the pick lands', () => {
  const frames = framesIn(beatsOf('pick')[0]);
  const round = trace.rounds[0];
  for (const row of round.rows) {
    const y = rowY(indexOf(row.id));
    comesIn(frames, (item) => item.text === row.score.toFixed(3) && within(item.x, CX + CW - 14), y + 29, `the score of ${row.id}`, true);
    comesIn(frames, (item) => item.text === `penalty ${row.penalty.toFixed(2)}` && within(item.x, CX + 228) && item.y > y && item.y < y + PITCH, y + 42, `the penalty of ${row.id}`, true);
  }
  comesIn(frames, (item) => item.text === bestLine(round), readoutY(2), 'the best pick in the readout');
  const named = ringCloses(frames, COLOR.green, lineBox(bestLine(round), 2), 'the best pick');
  glides(frames, round.picked, [CX + 10, rowY(indexOf(round.picked)) + 19], [SX + 10, slotY(0) + 19], `the glide of ${round.picked}`);
  const landed = ringCloses(frames, COLOR.green, slotBox(0), 'the first slot');
  assert.ok(named < landed, 'the best pick is named, then it lands');
});

test('while the penalties grow, a line runs from each remaining row to every selected chunk, amber to the one it is most like, which sets its penalty; the best line drops in under a ring', () => {
  for (const beat of beatsOf('score')) {
    const frames = framesIn(beat);
    const round = trace.rounds[beat.round];
    for (const row of round.rows) {
      const index = indexOf(row.id);
      const from = rowY(index) + CH / 2;
      const similarities = round.selected.map((chosen) => data.similarity[index][indexOf(chosen)]);
      const most = similarities.indexOf(Math.max(...similarities));
      assert.ok(within(similarities[most], row.penalty, 1e-6), `the penalty of ${row.id} is its highest similarity`);
      round.selected.forEach((chosen, s) => linkGrows(frames, s === most ? COLOR.amber : COLOR.dim, from, slotY(trace.picks.ids.indexOf(chosen)) + CH / 2, `the line from ${row.id} to ${chosen} in pick ${beat.round + 1}`));
      const widths = frames.map(([, drawn]) => drawn.rects.find((item) => item.color === COLOR.amber && within(item.x, CX + 40) && within(item.y, rowY(index) + 36))).filter(Boolean).map((item) => item.w);
      rising(widths, `the penalty bar of ${row.id}`);
      assert.ok(distinct(widths) >= 5 && within(widths.at(-1), BAR * row.penalty), `the penalty bar of ${row.id} grows to ${row.penalty}`);
    }
    comesIn(frames, (item) => item.text === bestLine(round), readoutY(2), `the best pick of pick ${beat.round + 1}`);
    ringCloses(frames, COLOR.green, lineBox(bestLine(round), 2), `the best pick of pick ${beat.round + 1}`);
  }
  const third = trace.rounds[2];
  assert.ok(third.selected.length === 2 && third.rows.every((row) => data.similarity[indexOf(row.id)][indexOf(third.selected[0])] > data.similarity[indexOf(row.id)][indexOf(third.selected[1])]), 'in pick 3 every row is still most like the first pick, so the second pick raises no penalty');
});

test('each choice glides its winner from its row into its slot, where a green ring closes on it', () => {
  for (const beat of beatsOf('choose')) {
    const frames = framesIn(beat);
    const round = trace.rounds[beat.round];
    glides(frames, round.picked, [CX + 10, rowY(indexOf(round.picked)) + 19], [SX + 10, slotY(beat.round) + 19], `the glide of ${round.picked}`);
    ringCloses(frames, COLOR.green, slotBox(beat.round), `slot ${beat.round + 1}`);
  }
});

test("the outro's comparison drops in line by line, under a green ring on what MMR picked and an amber ring on what relevance alone picked", () => {
  const beat = beatsOf('outro')[0];
  const frames = framesIn(beat);
  const lines = sceneOf(beat.start + beat.duration - 1e-6).readout.lines;
  comesIn(frames, (item) => item.text === 'compare', RY + 22, 'the title of the comparison');
  const landed = lines.map((line, index) => comesIn(frames, (item) => item.text === line, readoutY(index), `the line "${line.trim()}"`));
  rising(landed, 'one line after another');
  assert.equal(distinct(landed), lines.length);
  assert.ok(lines[1].includes(trace.picks.pairwise_max.toFixed(2)) && lines[3].includes(trace.relevance_only.pairwise_max.toFixed(2)));
  const picked = ringCloses(frames, COLOR.green, lineBox(lines[1], 1), 'what MMR picked');
  const shipped = ringCloses(frames, COLOR.amber, lineBox(lines[3], 3), 'what relevance alone picked');
  assert.ok(picked < shipped, 'MMR, then relevance alone');
});

test('the practice rings the two picks that share a source, sends the third pick back to its row, and fades each blocked chip while a red line runs to the slot that holds its source', () => {
  const sourceOf = (id) => data.candidates[indexOf(id)].source;
  const worked = trace.picks.ids;
  const shared = worked.map((id, slot) => (worked.filter((other) => sourceOf(other) === sourceOf(id)).length > 1 ? slot : null)).filter((slot) => slot !== null);
  assert.deepEqual(shared, [1, 2]);
  const intro = framesIn(beatsOf('practice-intro')[0]);
  const rung = shared.map((slot) => ringCloses(intro, COLOR.red, sourceBox(slot, sourceOf(worked[slot])), `the source of ${worked[slot]}`));
  rising(rung, 'one shared source, then the other');
  const frames = framesIn(beatsOf('practice-block')[0]);
  const round = trace.practice.rounds[2];
  const kept = trace.practice.picks.ids.slice(0, 2);
  const leaving = worked.find((id) => !kept.includes(id));
  glides(frames, leaving, [SX + 10, slotY(worked.indexOf(leaving)) + 19], [CX + 10, rowY(indexOf(leaving)) + 19], `${leaving} going back to its row`);
  const blockedAt = round.blocked.map((id) => {
    const y = rowY(indexOf(id));
    const at = comesIn(frames, (item) => item.text === 'blocked: source at cap' && within(item.x, CX + CW - 14) && item.y > y && item.y < y + CH, y + 42, `the block of ${id}`);
    const label = frames.at(-1)[1].texts.find((item) => item.text === 'blocked: source at cap' && within(item.y, y + 42));
    assert.ok(within(label.alpha, 0.55), `${id} fades to blocked`);
    const holder = kept.find((pick) => sourceOf(pick) === sourceOf(id));
    linkGrows(frames, COLOR.red, y + CH / 2, slotY(kept.indexOf(holder)) + CH / 2, `the red line from ${id} to ${holder}, which holds ${sourceOf(id)}`);
    return at;
  });
  rising(blockedAt, 'one block after another');
  assert.equal(distinct(blockedAt), round.blocked.length);
  for (const row of round.rows) {
    const index = indexOf(row.id);
    const similarities = round.selected.map((chosen) => data.similarity[index][indexOf(chosen)]);
    const most = similarities.indexOf(Math.max(...similarities));
    round.selected.forEach((chosen, s) => linkGrows(frames, s === most ? COLOR.amber : COLOR.dim, rowY(index) + CH / 2, slotY(kept.indexOf(chosen)) + CH / 2, `the line from ${row.id} to ${chosen}`));
  }
  comesIn(frames, (item) => item.text === `blocked by the cap: ${round.blocked.join(', ')}`, readoutY(2), 'the blocks in the readout');
  comesIn(frames, (item) => item.text === bestLine(round), readoutY(3), 'the best allowed pick in the readout');
  ringCloses(frames, COLOR.green, lineBox(bestLine(round), 3), 'the best allowed pick');
});

test('when the allowed chip lands in the third slot a ring closes on it, and then rings close on the three sources one after another', () => {
  const frames = framesIn(beatsOf('practice-pick')[0]);
  const round = trace.practice.rounds[2];
  const picks = trace.practice.picks.ids;
  glides(frames, round.picked, [CX + 10, rowY(indexOf(round.picked)) + 19], [SX + 10, slotY(2) + 19], `the glide of ${round.picked}`);
  const landed = ringCloses(frames, COLOR.green, slotBox(2), 'the third slot');
  const sources = picks.map((id, slot) => ringCloses(frames, COLOR.green, sourceBox(slot, data.candidates[indexOf(id)].source), `the source of ${id}`));
  rising([landed, ...sources], 'the slot, then the sources in order');
  assert.equal(distinct(sources), 3);
  assert.equal(new Set(picks.map((id) => data.candidates[indexOf(id)].source)).size, 3, 'three sources');
});

test('every step ends on its own picture: no ring and no line to a slot, every text in place', () => {
  const rests = [36, 66, RY + 22, ...[0, 1, 2, 3, 4].map(readoutY), ...data.candidates.flatMap((candidate, index) => [19, 29, 33, 36, 42].map((dy) => rowY(index) + dy))];
  for (const beat of timeline.beats) {
    const drawn = drawnAt(beat.start + beat.duration - 1e-6);
    assert.equal(drawn.paths.length, 0, `no ring and no line at the end of ${beat.kind}`);
    for (const item of drawn.texts) assert.ok(rests.some((y) => within(item.y, y)), `"${item.text}" in place at the end of ${beat.kind}`);
    for (const candidate of data.candidates) {
      const bar = drawn.rects.find((item) => item.color === COLOR.blue && within(item.y, rowY(indexOf(candidate.id)) + 27));
      if (bar) assert.ok(within(bar.w, BAR * candidate.relevance), `the relevance bar of ${candidate.id} whole at the end of ${beat.kind}`);
    }
  }
});

// ---------------------------------------------------------------- further inputs

// After each rest the figure diversifies another retrieval. Each must replay what the Python functions do, its captions
// must state its own query, chunks, penalties and scores, each pick must glide from its own row into its slot, every
// remaining row must run a line to each selected chunk, amber to the one that sets its penalty, the practice must block
// its own chips with red lines to the slot that holds their source, and every text must stay whole in its box.
const alternateTraces = read('../scenarios/mmr-diversify-results/python/fixtures/alternate-traces.json');
const alternates = read('../scenarios/mmr-diversify-results/python/fixtures/alternate-inputs.json').map((input, index) => {
  const own = buildTrace(input);
  return { data: input, stored: alternateTraces[index], trace: own, timeline: buildTimeline(own, input) };
});
const drawnFor = (run, seconds) => {
  const out = motionRecorder(W, H);
  const ctx = new Proxy(out.ctx, { get: (target, key) => (key === 'measureText' ? measureText : target[key]), set: (target, key, value) => { target[key] = value; return true; } });
  drawScene(ctx, sceneAt(run.timeline, run.trace, run.data, seconds));
  return out;
};
const framesFor = (run, beat) => {
  const out = [];
  for (let t = beat.start; t < beat.start + beat.duration - 1e-6; t += 0.02) out.push([t, drawnFor(run, t)]);
  out.push([beat.start + beat.duration - 1e-6, drawnFor(run, beat.start + beat.duration - 1e-6)]);
  return out;
};
const LESSON_WORDS = /rotate key|revocation|grace period|command flags|rotation paragraph|runbook|security-faq|cli-reference|\bc[1-6]\b/;
const FURTHER = [
  ['6 candidate chunks for "refund order", each with a relevance score; a similarity matrix behind them says how alike every pair is.',
    'What shipped: the top 3 by relevance, d1, d2, d3: three copies of one paragraph (pairwise similarity 0.88 to 0.93). The expired-card case, d4, never reached the model.',
    'Pick 1: nothing is selected yet, so every penalty is 0 and the score is 0.7 times the relevance; d1 scores 0.665 and is picked.',
    'Pick 2: each remaining chunk is penalized by its similarity to d1: d2 0.88 and d3 0.93 (the copies), d4 0.44, d5 0.51, d6 0.36. Scores: d2 0.387, d3 0.351, d4 0.456, d5 0.400, d6 0.326.',
    "d4 wins at 0.456: its relevance 0.84 costs it against d2, but its penalty 0.44 is half of d2's 0.88. The expired-card case is in.",
    'Pick 3: the penalty is the highest similarity to anything picked, d1 or d4: d2 stays at 0.88, d3 at 0.93, d5 0.51 (its 0.34 to d4 is lower), d6 0.36. Scores: d2 0.387, d3 0.351, d5 0.400, d6 0.326.',
    "d5 wins at 0.400 over d2's 0.387: the partial-refund rule beats a third copy of the refund paragraph.",
    'MMR picks d1, d4, d5: the highest similarity between any two is 0.51 and 2 sources are covered. Relevance alone picks d1, d2, d3: every pair at 0.88 or more, 1 source.',
    'With the cap, pick 3 skips d2 and d3 (help-center already has d1) and d5 (billing-faq already has d4): only d6 is allowed.',
    'd6 is picked at 0.326: the refund command from a third source. The picks become d1, d4, d6, highest similarity 0.44, three sources; the price is a lower-relevance chunk in the third slot.'],
  ['6 candidate chunks for "restore backup", each with a relevance score; a similarity matrix behind them says how alike every pair is.',
    'What shipped: the top 3 by relevance, p1, p2, p3: three copies of one paragraph (pairwise similarity 0.89 to 0.94). The row-count check, p4, never reached the model.',
    'Pick 1: nothing is selected yet, so every penalty is 0 and the score is 0.6 times the relevance; p1 scores 0.540 and is picked.',
    'Pick 2: each remaining chunk is penalized by its similarity to p1: p2 0.94 and p3 0.91 (the copies), p4 0.47, p5 0.49, p6 0.35. Scores: p2 0.152, p3 0.146, p4 0.286, p5 0.236, p6 0.130.',
    "p4 wins at 0.286: its relevance 0.79 costs it against p2, but its penalty 0.47 is half of p2's 0.94. The row-count check is in.",
    'Pick 3: the penalty is the highest similarity to anything picked, p1 or p4: p2 stays at 0.94, p3 at 0.91, p5 0.49 (its 0.31 to p4 is lower), p6 0.35. Scores: p2 0.152, p3 0.146, p5 0.236, p6 0.130.',
    "p5 wins at 0.236 over p2's 0.152: the write pause beats a third copy of the restore paragraph.",
    'MMR picks p1, p4, p5: the highest similarity between any two is 0.49 and 2 sources are covered. Relevance alone picks p1, p2, p3: every pair at 0.89 or more, 1 source.',
    'With the cap, pick 3 skips p2 and p3 (ops-guide already has p1) and p5 (dba-notes already has p4): only p6 is allowed.',
    'p6 is picked at 0.130: the exit codes from a third source. The picks become p1, p4, p6, highest similarity 0.47, three sources; the price is a lower-relevance chunk in the third slot.'],
];

test('the further inputs replay what the Python solution does, and their captions state their own query, chunks, penalties and scores', () => {
  assert.equal(alternates.length, FURTHER.length);
  alternates.forEach((alt, index) => {
    assert.deepEqual(alt.trace, alt.stored);
    assert.deepEqual(alt.timeline.beats.map((beat) => beat.kind), kinds);
    const captions = alt.timeline.beats.flatMap((beat) => [beat.caption, beat.captionLate].filter(Boolean));
    for (const caption of FURTHER[index]) assert.ok(captions.includes(caption), `input ${index + 2}: ${caption}`);
    assert.ok(!LESSON_WORDS.test(captions.join(' ')), `input ${index + 2} borrows nothing from the lesson's chunks`);
    for (const beat of alt.timeline.beats) {
      const drawn = drawnFor(alt, beat.start + beat.duration - 1e-6);
      for (const item of drawn.texts) assert.ok(!LESSON_WORDS.test(item.text), `input ${index + 2}: "${item.text}" at the end of ${beat.kind}`);
    }
    const outro = alt.timeline.beats.find((beat) => beat.kind === 'outro');
    assert.deepEqual(sceneAt(alt.timeline, alt.trace, alt.data, outro.start + outro.duration - 1e-6).slots, alt.trace.picks.ids);
    assert.deepEqual(sceneAt(alt.timeline, alt.trace, alt.data, alt.timeline.duration).slots, alt.trace.practice.picks.ids);
  });
});

test('each further input: every pick glides from its own row into its slot under a green ring, and every remaining row runs a line to each selected chunk, amber to the one that sets its penalty', () => {
  for (const alt of alternates) {
    const at = (id) => alt.data.candidates.findIndex((candidate) => candidate.id === id);
    const pick = alt.timeline.beats.find((beat) => beat.kind === 'pick');
    glides(framesFor(alt, pick), alt.trace.rounds[0].picked, [CX + 10, rowY(at(alt.trace.rounds[0].picked)) + 19], [SX + 10, slotY(0) + 19], `the glide of ${alt.trace.rounds[0].picked}`);
    for (const beat of alt.timeline.beats.filter((item) => item.kind === 'score')) {
      const frames = framesFor(alt, beat);
      const round = alt.trace.rounds[beat.round];
      for (const row of round.rows) {
        const similarities = round.selected.map((chosen) => alt.data.similarity[at(row.id)][at(chosen)]);
        const most = similarities.indexOf(Math.max(...similarities));
        assert.ok(within(similarities[most], row.penalty, 1e-6), `the penalty of ${row.id} is its highest similarity`);
        round.selected.forEach((chosen, s) => linkGrows(frames, s === most ? COLOR.amber : COLOR.dim, rowY(at(row.id)) + CH / 2, slotY(alt.trace.picks.ids.indexOf(chosen)) + CH / 2, `the line from ${row.id} to ${chosen} in pick ${beat.round + 1}`));
        const widths = frames.map(([, drawn]) => drawn.rects.find((item) => item.color === COLOR.amber && within(item.x, CX + 40) && within(item.y, rowY(at(row.id)) + 36))).filter(Boolean).map((item) => item.w);
        assert.ok(distinct(widths) >= 5 && within(widths.at(-1), BAR * row.penalty), `the penalty bar of ${row.id} grows to ${row.penalty}`);
      }
      comesIn(frames, (item) => item.text === bestLine(round), readoutY(2), `the best pick of pick ${beat.round + 1}`);
    }
    for (const beat of alt.timeline.beats.filter((item) => item.kind === 'choose')) {
      const frames = framesFor(alt, beat);
      const round = alt.trace.rounds[beat.round];
      glides(frames, round.picked, [CX + 10, rowY(at(round.picked)) + 19], [SX + 10, slotY(beat.round) + 19], `the glide of ${round.picked}`);
      ringCloses(frames, COLOR.green, slotBox(beat.round), `slot ${beat.round + 1}`);
    }
  }
});

test('each further input: the practice blocks its own chips, each with a red line to the slot that holds its source, and only the chunk from a third source lands, under rings on the three sources', () => {
  for (const alt of alternates) {
    const at = (id) => alt.data.candidates.findIndex((candidate) => candidate.id === id);
    const sourceOf = (id) => alt.data.candidates[at(id)].source;
    const block = alt.timeline.beats.find((beat) => beat.kind === 'practice-block');
    const frames = framesFor(alt, block);
    const round = alt.trace.practice.rounds[2];
    const kept = alt.trace.practice.picks.ids.slice(0, 2);
    const leaving = alt.trace.picks.ids[2];
    glides(frames, leaving, [SX + 10, slotY(2) + 19], [CX + 10, rowY(at(leaving)) + 19], `${leaving} going back to its row`);
    for (const id of round.blocked) {
      const y = rowY(at(id));
      comesIn(frames, (item) => item.text === 'blocked: source at cap' && within(item.x, CX + CW - 14) && item.y > y && item.y < y + CH, y + 42, `the block of ${id}`);
      const holder = kept.find((chosen) => sourceOf(chosen) === sourceOf(id));
      linkGrows(frames, COLOR.red, y + CH / 2, slotY(kept.indexOf(holder)) + CH / 2, `the red line from ${id} to ${holder}, which holds ${sourceOf(id)}`);
    }
    comesIn(frames, (item) => item.text === `blocked by the cap: ${round.blocked.join(', ')}`, readoutY(2), 'the blocks in the readout');
    const land = framesFor(alt, alt.timeline.beats.find((beat) => beat.kind === 'practice-pick'));
    glides(land, round.picked, [CX + 10, rowY(at(round.picked)) + 19], [SX + 10, slotY(2) + 19], `the glide of ${round.picked}`);
    alt.trace.practice.picks.ids.forEach((id, slot) => ringCloses(land, COLOR.green, sourceBox(slot, sourceOf(id)), `the source of ${id}`));
  }
});

test('each further input: every step ends on its own picture, with no ring or line left and every text whole inside its row, slot, or panel', () => {
  const width = (item) => item.text.length * 0.6 * Number(/(\d+)px/.exec(item.font)[1]);
  for (const alt of alternates) {
    const boxes = [[0, 0, W, CY0 - 6], [RX, RY, 252, 150],
      ...alt.data.candidates.map((candidate, index) => [CX, rowY(index), CW, CH]), ...[0, 1, 2].map((slot) => [SX, slotY(slot), SW, CH])];
    for (const beat of alt.timeline.beats) {
      const drawn = drawnFor(alt, beat.start + beat.duration - 1e-6);
      assert.equal(drawn.paths.length, 0, `no ring and no line at the end of ${beat.kind}`);
      for (const item of drawn.texts) {
        assert.ok(!item.text.includes('…'), `"${item.text}" whole at the end of ${beat.kind}`);
        const [x0, x1] = item.align === 'right' ? [item.x - width(item), item.x] : [item.x, item.x + width(item)];
        assert.ok(boxes.some(([x, y, w, h]) => x0 >= x + 4 - 1e-9 && x1 <= x + w - 4 + 1e-9 && item.y > y && item.y <= y + h), `"${item.text}" inside its box at the end of ${beat.kind}`);
      }
    }
  }
});
