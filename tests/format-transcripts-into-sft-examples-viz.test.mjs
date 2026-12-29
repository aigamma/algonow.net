// The lesson animation must replay the real functions: its trace is compared
// with the fixture the Python suite derives from solution.py, its timeline
// must be a reading pace, and its scenes must stay consistent at every
// sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, groupTurns, buildExamples, W, H } from '../scenarios/format-transcripts-into-sft-examples/visuals/transcriptWindowModel.js';
import { DROP, CLOSE_IN, COLOR, LIST_X, LIST_Y0, LIST_H, LANE_Y, CHIP_W, CHIP_H, CARD_X, CARD_Y0, CARD_H, CARD_GAP, ROLE_W, ROLE_H, ROLE_GAP, laneSlot, chipPath } from '../scenarios/format-transcripts-into-sft-examples/visuals/transcriptWindowModel.js';
import { near, motionRecorder } from './helpers/lesson-motion.mjs';

const read = (relative) => JSON.parse(fs.readFileSync(new URL(relative, import.meta.url), 'utf8'));
const data = read('../scenarios/format-transcripts-into-sft-examples/python/fixtures/turns.json');
const expected = read('../scenarios/format-transcripts-into-sft-examples/python/fixtures/expected-trace.json');
const trace = buildTrace(data);
const timeline = buildTimeline(trace, data);
const kinds = timeline.beats.map((beat) => beat.kind);

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual(trace.walk.map((r) => [r.turn, r.decision, r.context_size, r.dropped]), [[2, 'example', 1, 0], [4, 'skipped-empty', 0, 0], [6, 'example', 4, 1], [2, 'example', 1, 0]]);
  assert.throws(() => groupTurns([...data.rows, { conversation: 'c1', turn: 2, role: 'assistant', text: 'Rotate it.' }]), /two turns with index 2/);
  for (const window of [0, 1, 2, 3, 4, 10]) {
    for (const example of buildExamples(data.rows, window).examples) assert.ok(example.context.length <= window, `window ${window}`);
  }
});

test('the timeline is a reading pace and complete: no beat under a second, about half a minute in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 1, `${beat.kind} lasts ${beat.duration} seconds`);
  for (const beat of timeline.beats.filter((b) => b.kind === 'walk')) assert.ok(beat.duration >= 2.2 && beat.duration <= 3.2, 'about three seconds per assistant turn');
  assert.deepEqual(kinds, ['intro', 'sort', 'walk', 'walk', 'walk', 'walk', 'outro', 'practice-intro', 'practice']);
});

test('captions state the measured numbers and the final scene holds the practice result', () => {
  const captions = timeline.beats.map((beat) => `${beat.caption} ${beat.captionLate || ''}`).join(' ');
  for (const phrase of ['9 rows', 'turn 5 before turn 4', '2 examples, and c1\'s context held 5 turns', 'c1 has 6 turns, c2 has 3', 'c1 turn 2: 1 earlier turn', 'context holds 1',
    'c1 turn 4: the assistant text is empty', 'c1 turn 6: 5 earlier turns', 'context holds 4 and turn 1 falls outside the window', 'Example 3', '3 examples, 1 skipped',
    'one with 5 turns of context', 'c2 turn 2 has 2 words and is skipped', '2 examples, 2 skipped']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  const end = sceneAt(timeline, trace, data, timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual(end.counts, { examples: 2, skipped: 2 });
  assert.equal(end.cards.length, 3);
  assert.ok(end.cards.find((card) => card.conversation === 'c2').alpha < 0.5, 'the short answer\'s card fades');
  assert.ok(end.practice && end.practice.systemAlpha === 1);
});

test('the walk beats show the right window and target, and cards appear in order', () => {
  const walks = timeline.beats.filter((b) => b.kind === 'walk');
  walks.forEach((beat, index) => {
    const scene = sceneAt(timeline, trace, data, beat.start + beat.duration - 0.01);
    const record = trace.walk[index];
    assert.equal(scene.target.conversation, record.conversation);
    assert.equal(scene.target.position, record.position);
    if (record.decision === 'example') {
      assert.deepEqual([scene.window.start, scene.window.end], [record.start, record.position]);
      assert.equal(scene.cards.length, beat.number);
      assert.equal(scene.cards[scene.cards.length - 1].contextSize, record.context_size);
    } else {
      assert.equal(scene.window, null);
      assert.equal(scene.target.kind, 'skip');
      assert.ok(scene.skipNote && scene.skipNote.text.includes('empty'));
    }
  });
  const outro = sceneAt(timeline, trace, data, timeline.beats[6].start + 0.1);
  assert.deepEqual(outro.counts, { examples: 3, skipped: 1 });
});

test('every sampled moment is consistent: rows stay on the canvas, counts never exceed the totals, captions present', () => {
  let lastCards = 0;
  for (let t = 0; t <= timeline.duration; t += 0.25) {
    const scene = sceneAt(timeline, trace, data, t);
    assert.ok(scene.caption.length > 20, `caption at ${t}`);
    assert.equal(scene.rows.length, data.rows.length);
    for (const row of scene.rows) assert.ok(row.x >= 0 && row.x <= W && row.y >= 0 && row.y <= H, `row off canvas at ${t}`);
    assert.ok(scene.counts.examples <= trace.examples.length && scene.counts.skipped <= trace.practice.skipped);
    if (scene.beat !== 'practice' && scene.beatIndex < 7) { assert.ok(scene.cards.length >= lastCards, `cards shrank at ${t}`); lastCards = scene.cards.length; }
  }
});

test('drawScene runs against a bare 2D context at sampled moments', () => {
  const calls = new Set();
  const ctx = new Proxy({}, {
    get: (target, key) => (key === 'canvas' ? { width: W, height: H } : (...args) => { calls.add(String(key)); return undefined; }),
    set: () => true,
  });
  for (const t of [0, 1, 2, 3, 3.5, 4.5, 6, 7, 9, 10.5, 12, 13.5, 15, 17, 18.5, 20, 21.5, 22.5, 24, timeline.duration]) {
    drawScene(ctx, sceneAt(timeline, trace, data, t));
  }
  for (const needed of ['fillRect', 'fillText', 'stroke', 'fill', 'beginPath']) assert.ok(calls.has(needed), needed);
});

// ---------------------------------------------------------------- motion

// The recorder takes a rounded rectangle as the rectangle it rounds, so the chips, cards and outlines are seen.
const drawnAt = (seconds) => {
  const out = motionRecorder(W, H);
  const ctx = new Proxy(out.ctx, {
    get: (target, key) => (key === 'roundRect' ? (x, y, w, h) => target.rect(x, y, w, h) : target[key]),
    set: (target, key, value) => { target[key] = value; return true; },
  });
  drawScene(ctx, sceneAt(timeline, trace, data, seconds));
  return out;
};
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const rising = (values, what) => values.forEach((value, step) => step === 0 || assert.ok(value >= values[step - 1] - 1e-9, `${what} only goes one way`));
const distinct = (values) => new Set(values.map((value) => value.toFixed(2))).size;
const span = (from, to, every = 0.02) => { const out = []; for (let t = from; t <= to + 1e-9; t += every) out.push(t); return out; };
const momentsIn = (beat) => span(beat.start, beat.start + beat.duration - 1e-6);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const walks = timeline.beats.filter((beat) => beat.kind === 'walk');
const cardTop = (slot) => CARD_Y0 + slot * (CARD_H + CARD_GAP);
const positionOf = (row) => trace.conversations[row.conversation].findIndex((turn) => turn.turn === row.turn);
const chipLabel = (row) => `t${row.turn} ${row.role === 'assistant' ? 'asst' : 'user'}`;
const width = (path) => path.box[2] - path.box[0];
const middle = (path) => [(path.box[0] + path.box[2]) / 2, (path.box[1] + path.box[3]) / 2];

test('the rows drop into the list one by one, then glide in straight lines into their lanes as the lane labels drop in', () => {
  const firsts = data.rows.map((row, index) => {
    const ys = [];
    let first = null;
    for (const t of momentsIn(beatOf('intro'))) {
      const line = drawnAt(t).texts.find((item) => item.text.startsWith(`${row.conversation}  turn ${row.turn}  `) && item.alpha > 0);
      if (line) { ys.push(line.y); first ??= t; }
    }
    rising(ys, `row ${index}`);
    assert.ok(distinct(ys) >= 5 && near(ys[0], LIST_Y0 + index * LIST_H + 14 - DROP, 0.5) && near(ys[ys.length - 1], LIST_Y0 + index * LIST_H + 14), `row ${index} is seen dropping into the list`);
    return first;
  });
  rising(firsts, 'the rows drop in in export order');
  const sort = beatOf('sort');
  data.rows.forEach((row, index) => {
    const slot = laneSlot(row.conversation, positionOf(row));
    const from = { x: LIST_X + CHIP_W / 2, y: LIST_Y0 + index * LIST_H + 13 };
    const to = { x: slot.x + CHIP_W / 2, y: slot.y + 13 };
    const shares = [];
    for (const t of momentsIn(sort)) {
      const label = drawnAt(t).texts.find((item) => item.text === chipLabel(row) && item.alpha > 0 && near(item.y - 13, scene(t).rows[index].y));
      if (!label) continue;
      const share = (label.x - from.x) / (to.x - from.x);
      assert.ok(near(label.y, from.y + (to.y - from.y) * share, 1e-6), `row ${index} glides in a straight line`);
      shares.push(share);
    }
    rising(shares, `row ${index}'s glide`);
    assert.ok(distinct(shares) >= 5 && near(shares[shares.length - 1], 1), `row ${index} is seen gliding into lane ${row.conversation}`);
  });
  for (const id of ['c1', 'c2']) {
    const ys = [];
    for (const t of momentsIn(sort)) { const label = drawnAt(t).texts.find((item) => item.text === id && item.alpha > 0); if (label) ys.push(label.y); }
    rising(ys, `the ${id} label`);
    assert.ok(distinct(ys) >= 5 && near(ys[ys.length - 1], LANE_Y[id] + 19), `the ${id} label drops in`);
  }
});

test('at each assistant turn a ring closes in on the target chip as it turns green or red, and for an example the dashed bracket closes around the window as its label drops in', () => {
  walks.forEach((beat, index) => {
    const record = trace.walk[index];
    const color = record.decision === 'example' ? COLOR.green : COLOR.red;
    const chip = laneSlot(record.conversation, record.position);
    const rings = [];
    const brackets = [];
    const labels = [];
    for (const t of momentsIn(beat)) {
      const drawn = drawnAt(t);
      for (const path of drawn.paths.filter((item) => item.kind === 'stroke' && item.color === color)) {
        const [cx, cy] = middle(path);
        if (near(cx, chip.x + CHIP_W / 2, 1e-6) && near(cy, chip.y + CHIP_H / 2, 1e-6) && width(path) > CHIP_W + 1e-6) rings.push(width(path));
      }
      if (record.decision === 'example') {
        const a = laneSlot(record.conversation, record.start);
        const b = laneSlot(record.conversation, record.position - 1);
        const bracket = drawn.paths.find((item) => item.kind === 'stroke' && item.color === COLOR.green && near(middle(item)[0], (a.x + b.x + CHIP_W) / 2, 1e-6) && near(middle(item)[1], a.y + CHIP_H / 2, 1e-6));
        if (bracket) brackets.push(width(bracket));
        const label = drawn.texts.find((item) => item.text === `context: ${record.context_size} of ${trace.max_history}` && item.alpha > 0);
        if (label) labels.push(label.y);
      }
    }
    const name = `${record.conversation} turn ${record.turn}`;
    rising(rings.map((w) => -w), `the ring at ${name}`);
    assert.ok(distinct(rings) >= 5 && near(rings[0], CHIP_W + 2 * CLOSE_IN, 0.6), `the ring is seen closing in on ${name}`);
    assert.equal(drawnAt(beat.start + beat.duration - 0.01).paths.filter((item) => item.kind === 'stroke' && item.color === color && width(item) > CHIP_W + 1e-6 && near(middle(item)[0], chip.x + CHIP_W / 2, 1e-6)).length, 0, 'the ring has merged with the chip by the end of the step');
    if (record.decision === 'example') {
      const a = laneSlot(record.conversation, record.start);
      const b = laneSlot(record.conversation, record.position - 1);
      rising(brackets.map((w) => -w), `the bracket at ${name}`);
      assert.ok(distinct(brackets) >= 5 && near(brackets[brackets.length - 1], b.x + CHIP_W - a.x + 8), `the bracket is seen closing around the window at ${name}`);
      rising(labels, `the window label at ${name}`);
      assert.ok(distinct(labels) >= 5 && near(labels[labels.length - 1], a.y - 10), 'its label drops in');
    }
  });
});

test("for each example the card drops in, the window's turns fly up into it one after another as its context chips, and the target drops in after them", () => {
  walks.filter((beat) => beat.record.decision === 'example').forEach((beat) => {
    const card = scene(beat.start + beat.duration - 0.01).cards.find((each) => each.number === beat.number);
    const top = cardTop(card.slotIndex);
    const titles = [];
    const targets = [];
    const departures = [];
    const arrivals = [];
    const shares = card.roles.map(() => []);
    let firstTarget = null;
    for (const t of momentsIn(beat)) {
      const drawn = drawnAt(t);
      const title = drawn.texts.find((item) => item.text.startsWith(`example ${card.number}: `) && item.alpha > 0);
      if (title) titles.push(title.y);
      const target = drawn.texts.find((item) => item.text.startsWith('target: ') && item.alpha > 0 && item.y > top + 50 && item.y <= top + 70 + 1e-9);
      if (target) { targets.push(target.y); firstTarget ??= t; }
      card.roles.forEach((role, i) => {
        const { from, to } = chipPath(card, i);
        const text = drawn.texts.find((item) => item.text === role && near(item.y - 13, from.y + (to.y - from.y) * ((item.x - 6 - from.x) / (to.x - from.x)), 1e-6) && !near(item.x - 6, to.x) && !near(item.x - 6, from.x));
        if (text) {
          shares[i].push((text.x - 6 - from.x) / (to.x - from.x));
          departures[i] ??= t;
          arrivals[i] = t;
        }
      });
    }
    const name = `example ${card.number}`;
    rising(titles, `${name}'s card`);
    assert.ok(distinct(titles) >= 5 && near(titles[titles.length - 1], top + 20), `${name}'s card drops in`);
    shares.forEach((seen, i) => {
      rising(seen, `${name}'s chip ${i}`);
      assert.ok(distinct(seen) >= 5 && seen[0] < 0.2 && seen[seen.length - 1] > 0.8, `${name}'s chip ${i} is seen flying up from the lane`);
    });
    rising(departures, `${name}'s chips leave one after another`);
    assert.equal(new Set(departures).size, departures.length, 'one after another');
    rising(targets, `${name}'s target`);
    assert.ok(distinct(targets) >= 5 && near(targets[targets.length - 1], top + 70) && firstTarget > Math.max(...arrivals), `${name}'s target drops in after its context has landed`);
    assert.equal(shares.length, card.contextSize, 'one chip for each turn of the context');
  });
});

test('the skipped turn\'s note drops in, then moves down as the next card opens above it', () => {
  const skip = walks.find((beat) => beat.record.decision !== 'example');
  const next = walks[walks.indexOf(skip) + 1];
  const note = (t) => drawnAt(t).texts.find((item) => item.text.includes('empty, skipped as a target') && item.alpha > 0);
  const drops = [];
  for (const t of momentsIn(skip)) { const item = note(t); if (item) drops.push(item.y); }
  rising(drops, 'the note');
  assert.ok(distinct(drops) >= 5 && near(drops[drops.length - 1], cardTop(1) + 16), 'the note drops in under the first card');
  const moves = momentsIn(next).map((t) => note(t).y);
  rising(moves, 'the note as the card opens');
  assert.ok(distinct(moves) >= 5 && near(moves[0], cardTop(1) + 16) && near(moves[moves.length - 1], cardTop(2) + 16), 'it moves down by one card');
});

test('the outro closes an outline on the counters, then on the longest context, and both leave before the step ends', () => {
  const outro = beatOf('outro');
  const longest = scene(outro.start + 0.1).cards.reduce((best, card) => (card.contextSize > best.contextSize ? card : best));
  assert.equal(longest.contextSize, trace.max_history, 'the longest context is the window');
  const onCounters = [];
  const onLongest = [];
  let countersFirst = null;
  let longestFirst = null;
  for (const t of momentsIn(outro)) {
    const drawn = drawnAt(t);
    const counter = drawn.paths.find((item) => item.kind === 'stroke' && item.color === COLOR.ink && item.box[1] > H - 60);
    if (counter) { onCounters.push(width(counter)); countersFirst ??= t; }
    const top = cardTop(longest.slotIndex) + 32;
    const context = drawn.paths.find((item) => item.kind === 'stroke' && item.color === COLOR.green && near(middle(item)[1], top + ROLE_H / 2, 1e-6) && near(item.box[0] + width(item) / 2, CARD_X + 12 + (longest.contextSize * (ROLE_W + ROLE_GAP) - ROLE_GAP) / 2, 1e-6));
    if (context) { onLongest.push(width(context)); longestFirst ??= t; }
  }
  rising(onCounters.map((w) => -w), 'the outline on the counters');
  rising(onLongest.map((w) => -w), 'the outline on the longest context');
  assert.ok(distinct(onCounters) >= 5 && distinct(onLongest) >= 5, 'both are seen closing in');
  assert.ok(near(onLongest[onLongest.length - 1], longest.contextSize * (ROLE_W + ROLE_GAP) - ROLE_GAP + 8), 'the second fits the four chips of the longest context');
  assert.ok(countersFirst < longestFirst, 'the counters first, as the caption reads');
  const last = drawnAt(outro.start + outro.duration - 0.01);
  assert.equal(last.paths.filter((item) => item.kind === 'stroke' && (item.color === COLOR.ink || (item.color === COLOR.green && item.box[1] > CARD_Y0))).length, 0, 'both are gone before the step ends');
});

test("in the practice the context chips slide over to make room, the amber system chip drops in at the front of every card, and the short answer's card fades as its note drops in", () => {
  const practice = beatOf('practice');
  const cards = scene(practice.start).cards;
  let systemFirst = Infinity;
  for (const card of cards) {
    const top = cardTop(card.slotIndex);
    const xs = [];
    const ys = [];
    for (const t of momentsIn(practice)) {
      const drawn = drawnAt(t);
      const first = drawn.texts.find((item) => item.text === card.roles[0] && near(item.y, top + 45) && item.x > CARD_X);
      xs.push(first.x);
      const system = drawn.texts.find((item) => item.text === 'system' && near(item.x, CARD_X + 18) && item.alpha > 0 && item.y > top + 30 && item.y <= top + 45 + 1e-9);
      if (system) { ys.push(system.y); systemFirst = Math.min(systemFirst, t); }
    }
    rising(xs, `example ${card.number}'s chips`);
    assert.ok(distinct(xs) >= 5 && near(xs[0], CARD_X + 18) && near(xs[xs.length - 1], CARD_X + 18 + ROLE_W + ROLE_GAP), `example ${card.number}'s chips slide over by one`);
    rising(ys, `example ${card.number}'s system chip`);
    assert.ok(distinct(ys) >= 5 && near(ys[ys.length - 1], top + 45), `example ${card.number}'s system chip drops in`);
  }
  const shortOne = trace.practice.walk.find((record) => record.decision === 'skipped-short');
  const notes = [];
  let noteFirst = null;
  for (const t of momentsIn(practice)) {
    const item = drawnAt(t).texts.find((each) => each.text.startsWith('skipped: ') && each.alpha > 0);
    if (item) { notes.push(item.y); noteFirst ??= t; }
  }
  rising(notes, 'the skipped note');
  const card = cards.find((each) => each.conversation === shortOne.conversation && each.turn === shortOne.turn);
  assert.ok(distinct(notes) >= 5 && near(notes[notes.length - 1], cardTop(card.slotIndex) + 86) && noteFirst > systemFirst, 'the note drops in after the system chips');
});
