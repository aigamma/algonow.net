// The lesson animation must replay the real functions: its trace is compared
// with the fixture the Python suite derives from solution.py, its timeline
// must be a reading pace, and its scenes must stay consistent at every
// sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, groupTurns, buildExamples, W, H } from '../scenarios/format-transcripts-into-sft-examples/visuals/transcriptWindowModel.js';
import { DROP, CLOSE_IN, COLOR, LIST_X, LIST_Y0, LIST_H, LANE_X, CHIP_W, CHIP_GAP, CHIP_H, CARD_X, CARD_Y0, CARD_W, CARD_H, CARD_GAP, ROLE_W, ROLE_H, ROLE_GAP, laneSlot, chipPath } from '../scenarios/format-transcripts-into-sft-examples/visuals/transcriptWindowModel.js';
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
const laneOf = (conversation) => Object.keys(trace.conversations).indexOf(conversation);   // lanes in first-seen order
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
    const slot = laneSlot(laneOf(row.conversation), positionOf(row));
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
    assert.ok(distinct(ys) >= 5 && near(ys[ys.length - 1], laneSlot(laneOf(id), 0).y + 19), `the ${id} label drops in`);
  }
});

test('at each assistant turn a ring closes in on the target chip as it turns green or red, and for an example the dashed bracket closes around the window as its label drops in', () => {
  walks.forEach((beat, index) => {
    const record = trace.walk[index];
    const color = record.decision === 'example' ? COLOR.green : COLOR.red;
    const chip = laneSlot(laneOf(record.conversation), record.position);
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
        const a = laneSlot(laneOf(record.conversation), record.start);
        const b = laneSlot(laneOf(record.conversation), record.position - 1);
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
      const a = laneSlot(laneOf(record.conversation), record.start);
      const b = laneSlot(laneOf(record.conversation), record.position - 1);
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

// ---------------------------------------------------------------- further inputs

// After each rest the figure formats another export. Each must replay what the Python functions do, its captions
// must state its own conversations, turns and counts, its rows must glide into their own lanes, each assistant turn
// must ring its own chip and bracket its own window, each card must fill from its own lane, the empty turn's note must
// sit under the cards decided so far, the outro must outline the one longest context, the practice must fade the one
// short answer's card, and everything must stay on the canvas, inside its card or lane.
const alternateTraces = read('../scenarios/format-transcripts-into-sft-examples/python/fixtures/alternate-traces.json');
const alternates = read('../scenarios/format-transcripts-into-sft-examples/python/fixtures/alternate-inputs.json').map((input, index) => {
  const own = buildTrace(input);
  return { data: input, stored: alternateTraces[index], trace: own, timeline: buildTimeline(own, input), lanes: Object.keys(own.conversations) };
});
const drawnFor = (run, seconds) => {
  const out = motionRecorder(W, H);
  const ctx = new Proxy(out.ctx, {
    get: (target, key) => (key === 'roundRect' ? (x, y, w, h) => target.rect(x, y, w, h) : target[key]),
    set: (target, key, value) => { target[key] = value; return true; },
  });
  drawScene(ctx, sceneAt(run.timeline, run.trace, run.data, seconds));
  return out;
};
const sceneFor = (run, seconds) => sceneAt(run.timeline, run.trace, run.data, seconds);
const framesFor = (run, beat) => momentsIn(beat).map((t) => [t, drawnFor(run, t)]);
const beatFor = (run, kind) => run.timeline.beats.find((beat) => beat.kind === kind);
const walksOf = (run) => run.timeline.beats.filter((beat) => beat.kind === 'walk');
const LESSON_WORDS = /\b(c1|c2|Orbit|invoice|Billing)\b|API key/;
const FURTHER = [
  ["9 rows from the export: conversation, turn, role, text. Two conversations are interleaved and s2 arrives with turn 3 before turn 2.",
    "What shipped: one example per conversation, the whole transcript as context. 2 examples, and s1's context held 4 turns, over the window of 3; the answer at turn 3 was never a target.",
    "group_turns: a dictionary of lists, one per conversation, each sorted by turn index with a key function. s1 has 5 turns, s2 has 4.",
    "s1 turn 3: 2 earlier turns, window 3, so the context holds 2. Target: \"Evening drops usually mean a crowded channel; set t…\". Example 1.",
    "s1 turn 5: 4 earlier turns, window 3, so the context holds 3 and turn 1 falls outside the window. Target: \"Pick 36 or 149, whichever the scan shows as least c…\". Example 2.",
    "s2 turn 2: the assistant text is empty, so it is skipped as a target. It stays in later contexts as the conversation happened.",
    "s2 turn 3: 2 earlier turns, window 3, so the context holds 2. Target: \"Like this.\". Example 3.",
    "3 examples, 1 skipped. The longest context has 3 turns, the window; what shipped made 2 examples, one with 4 turns of context.",
    "Practice variation: a system message first in every context, and a target shorter than 3 words is skipped.",
    "With the system message first, every context grows by one entry; s2 turn 3 has 2 words and is skipped. 2 examples, 2 skipped."],
  ["8 rows from the export: conversation, turn, role, text. Two conversations are interleaved and m7 arrives with turn 4 before turn 3.",
    "What shipped: one example per conversation, the whole transcript as context. 2 examples, and m7's context held 3 turns, over the window of 2; the answer at turn 2 was never a target.",
    "group_turns: a dictionary of lists, one per conversation, each sorted by turn index with a key function. m4 has 3 turns, m7 has 5.",
    "m4 turn 2: 1 earlier turn, window 2, so the context holds 1. Target: \"Yes, under Disputes.\". Example 1.",
    "m7 turn 2: 1 earlier turn, window 2, so the context holds 1. Target: \"Was it an online purchase?\". Example 2.",
    "m7 turn 4: 3 earlier turns, window 2, so the context holds 2 and turn 1 falls outside the window. Target: \"Online travel payments need 3-D Secure: approve the…\". Example 3.",
    "m7 turn 5: the assistant text is empty, so it is skipped as a target. No later window reaches it, so it appears in no example.",
    "3 examples, 1 skipped. The longest context has 2 turns, the window; what shipped made 2 examples, one with 3 turns of context.",
    "Practice variation: a system message first in every context, and a target shorter than 4 words is skipped.",
    "With the system message first, every context grows by one entry; m4 turn 2 has 3 words and is skipped. 2 examples, 2 skipped."],
];

test('the further inputs replay what the Python solution does, and their captions state their own conversations, turns and counts', () => {
  assert.equal(alternates.length, FURTHER.length);
  alternates.forEach((alt, index) => {
    assert.deepEqual(alt.trace, alt.stored);
    assert.deepEqual(alt.timeline.beats.map((beat) => beat.kind), kinds);
    const captions = alt.timeline.beats.flatMap((beat) => [beat.caption, beat.captionLate].filter(Boolean));
    assert.deepEqual(captions, FURTHER[index], `input ${index + 2}: every caption, in order`);
    assert.ok(!LESSON_WORDS.test(captions.join(' ')), `input ${index + 2} borrows nothing from the lesson's rows`);
    for (const beat of alt.timeline.beats) {
      for (const item of drawnFor(alt, beat.start + beat.duration - 1e-6).texts) assert.ok(!LESSON_WORDS.test(item.text), `input ${index + 2}: "${item.text}" at the end of ${beat.kind}`);
    }
    const end = sceneFor(alt, alt.timeline.duration);
    assert.deepEqual(end.counts, { examples: alt.stored.practice.examples.length, skipped: alt.stored.practice.skipped });
    assert.equal(end.cards.length, alt.stored.examples.length);
    const shortOne = alt.stored.practice.walk.find((record) => record.decision === 'skipped-short');
    for (const card of end.cards) assert.equal(card.alpha < 0.5, card.conversation === shortOne.conversation && card.turn === shortOne.turn, `only the short answer's card fades (example ${card.number})`);
  });
});

test('each further input: the rows drop into the list in export order, then glide in straight lines into their own lanes as the lane labels drop in', () => {
  for (const alt of alternates) {
    const intro = framesFor(alt, beatFor(alt, 'intro'));
    const firsts = alt.data.rows.map((row, index) => {
      const seen = intro.map(([t, drawn]) => [t, drawn.texts.find((item) => item.text.startsWith(`${row.conversation}  turn ${row.turn}  `) && item.alpha > 0)]).filter(([, item]) => item);
      const ys = seen.map(([, item]) => item.y);
      rising(ys, `row ${index}`);
      assert.ok(distinct(ys) >= 5 && near(ys[0], LIST_Y0 + index * LIST_H + 14 - DROP, 0.5) && near(ys.at(-1), LIST_Y0 + index * LIST_H + 14), `row ${index} drops into the list`);
      return seen[0][0];
    });
    rising(firsts, 'the rows drop in in export order');
    const sort = beatFor(alt, 'sort');
    const frames = framesFor(alt, sort);
    alt.data.rows.forEach((row, index) => {
      const lane = alt.lanes.indexOf(row.conversation);
      const slot = laneSlot(lane, alt.trace.conversations[row.conversation].findIndex((turn) => turn.turn === row.turn));
      const from = { x: LIST_X + CHIP_W / 2, y: LIST_Y0 + index * LIST_H + 13 };
      const to = { x: slot.x + CHIP_W / 2, y: slot.y + 13 };
      const shares = [];
      for (const [t, drawn] of frames) {
        const label = drawn.texts.find((item) => item.text === chipLabel(row) && item.alpha > 0 && near(item.y - 13, sceneFor(alt, t).rows[index].y));
        if (!label) continue;
        const share = (label.x - from.x) / (to.x - from.x);
        assert.ok(near(label.y, from.y + (to.y - from.y) * share, 1e-6), `row ${index} glides in a straight line`);
        shares.push(share);
      }
      rising(shares, `row ${index}'s glide`);
      assert.ok(distinct(shares) >= 5 && near(shares.at(-1), 1), `row ${index} glides into lane ${row.conversation}`);
    });
    alt.lanes.forEach((id, lane) => {
      const ys = frames.map(([, drawn]) => drawn.texts.find((item) => item.text === id && item.alpha > 0)).filter(Boolean).map((item) => item.y);
      rising(ys, `the ${id} label`);
      assert.ok(distinct(ys) >= 5 && near(ys.at(-1), laneSlot(lane, 0).y + 19), `the ${id} label drops in beside its lane`);
    });
  }
});

test("each further input: at each assistant turn a ring closes in on its own chip, green or red, and for an example the dashed bracket closes around its window as the window's label drops in", () => {
  for (const alt of alternates) {
    walksOf(alt).forEach((beat, index) => {
      const record = alt.trace.walk[index];
      const lane = alt.lanes.indexOf(record.conversation);
      const color = record.decision === 'example' ? COLOR.green : COLOR.red;
      const chip = laneSlot(lane, record.position);
      const rings = [];
      const brackets = [];
      const labels = [];
      const frames = framesFor(alt, beat);
      for (const [, drawn] of frames) {
        for (const path of drawn.paths.filter((item) => item.kind === 'stroke' && item.color === color)) {
          const [cx, cy] = middle(path);
          if (near(cx, chip.x + CHIP_W / 2, 1e-6) && near(cy, chip.y + CHIP_H / 2, 1e-6) && width(path) > CHIP_W + 1e-6) rings.push(width(path));
        }
        if (record.decision === 'example') {
          const a = laneSlot(lane, record.start);
          const b = laneSlot(lane, record.position - 1);
          const bracket = drawn.paths.find((item) => item.kind === 'stroke' && item.color === COLOR.green && near(middle(item)[0], (a.x + b.x + CHIP_W) / 2, 1e-6) && near(middle(item)[1], a.y + CHIP_H / 2, 1e-6));
          if (bracket) brackets.push(width(bracket));
          const label = drawn.texts.find((item) => item.text === `context: ${record.context_size} of ${alt.trace.max_history}` && item.alpha > 0 && near(item.x, a.x));
          if (label) labels.push(label.y);
        }
      }
      const name = `${record.conversation} turn ${record.turn}`;
      rising(rings.map((w) => -w), `the ring at ${name}`);
      assert.ok(distinct(rings) >= 5 && near(rings[0], CHIP_W + 2 * CLOSE_IN, 0.6), `the ring closes in on ${name}`);
      assert.equal(frames.at(-1)[1].paths.filter((item) => item.kind === 'stroke' && item.color === color && width(item) > CHIP_W + 1e-6 && near(middle(item)[0], chip.x + CHIP_W / 2, 1e-6)).length, 0, 'the ring has merged with its chip by the end of the step');
      if (record.decision === 'example') {
        const a = laneSlot(lane, record.start);
        const b = laneSlot(lane, record.position - 1);
        rising(brackets.map((w) => -w), `the bracket at ${name}`);
        assert.ok(distinct(brackets) >= 5 && near(brackets.at(-1), b.x + CHIP_W - a.x + 8), `the bracket closes around the window at ${name}`);
        rising(labels, `the window label at ${name}`);
        assert.ok(distinct(labels) >= 5 && near(labels.at(-1), a.y - 10), `the window label of ${name} drops in`);
      } else {
        assert.ok(frames.every(([, drawn]) => !drawn.texts.some((item) => item.text.startsWith('context: ') && item.alpha > 0)), `no window at ${name}`);
      }
    });
  }
});

test("each further input: for each example the card drops in, its window's turns fly up from its own lane one after another, and the target drops in after them", () => {
  for (const alt of alternates) {
    walksOf(alt).filter((beat) => beat.record.decision === 'example').forEach((beat) => {
      const card = sceneFor(alt, beat.start + beat.duration - 0.01).cards.find((each) => each.number === beat.number);
      const example = alt.trace.examples[beat.number - 1];
      assert.equal(card.lane, alt.lanes.indexOf(beat.record.conversation));
      assert.deepEqual(card.roles, example.context.map((message) => message.role));
      const top = cardTop(card.slotIndex);
      const titles = [];
      const targets = [];
      const departures = [];
      const arrivals = [];
      const shares = card.roles.map(() => []);
      let firstTarget = null;
      const title = `example ${card.number}: ${card.conversation} turn ${card.turn}, context ${card.contextSize}${card.dropped ? ` (turn ${alt.trace.conversations[card.conversation][0].turn} outside the window)` : ''}`;
      for (const [t, drawn] of framesFor(alt, beat)) {
        const seen = drawn.texts.find((item) => item.text === title && item.alpha > 0);
        if (seen) titles.push(seen.y);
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
      const name = `example ${card.number} of ${card.conversation}`;
      rising(titles, `${name}'s card`);
      assert.ok(distinct(titles) >= 5 && near(titles.at(-1), top + 20), `${name}'s card drops in, titled "${title}"`);
      shares.forEach((seen, i) => {
        rising(seen, `${name}'s chip ${i}`);
        assert.ok(distinct(seen) >= 5 && seen[0] < 0.2 && seen.at(-1) > 0.8, `${name}'s chip ${i} flies up from lane ${card.conversation}`);
      });
      rising(departures, `${name}'s chips leave one after another`);
      assert.equal(new Set(departures).size, departures.length, 'one after another');
      rising(targets, `${name}'s target`);
      assert.ok(distinct(targets) >= 5 && near(targets.at(-1), top + 70) && firstTarget > Math.max(...arrivals), `${name}'s target drops in after its context has landed`);
      assert.equal(shares.length, card.contextSize, 'one chip for each turn of the context');
    });
  }
});

test("each further input: the empty turn's note drops in under the cards decided so far, and moves down by a card as each later card opens", () => {
  for (const alt of alternates) {
    const walks = walksOf(alt);
    const skip = walks.find((beat) => beat.record.decision !== 'example');
    const before = walks.slice(0, walks.indexOf(skip)).filter((beat) => beat.record.decision === 'example').length;
    const text = `${skip.record.conversation} turn ${skip.record.turn}: empty, skipped as a target`;
    const note = (t) => drawnFor(alt, t).texts.find((item) => item.text === text && item.alpha > 0);
    const drops = momentsIn(skip).map(note).filter(Boolean).map((item) => item.y);
    rising(drops, 'the note');
    assert.ok(distinct(drops) >= 5 && near(drops.at(-1), cardTop(before) + 16), `the note drops in under ${before} card${before === 1 ? '' : 's'}`);
    let below = before;
    for (const later of walks.slice(walks.indexOf(skip) + 1)) {
      const ys = momentsIn(later).map((t) => note(t).y);
      rising(ys, 'the note as a card opens');
      assert.ok(distinct(ys) >= 5 && near(ys[0], cardTop(below) + 16) && near(ys.at(-1), cardTop(below + 1) + 16), 'it moves down by one card');
      below += 1;
    }
    assert.ok(near(note(alt.timeline.duration).y, cardTop(alt.trace.examples.length) + 16), 'it ends under the last card');
    // Where it rests it keeps clear of every lane chip beside it.
    const resting = note(alt.timeline.duration);
    for (const chip of drawnFor(alt, alt.timeline.duration).paths.filter((path) => path.kind === 'stroke' && near(path.box[2] - path.box[0], CHIP_W) && near(path.box[3] - path.box[1], CHIP_H))) {
      if (chip.box[3] > resting.y - 11 && chip.box[1] < resting.y + 3) assert.ok(resting.x - chip.box[2] >= 8, `the note rests ${resting.x - chip.box[2]} px from a lane chip`);
    }
    assert.equal(alt.trace.skipped, 1);
  }
});

test('each further input: the outro closes an outline on the counters, then on the one longest context, and both leave before the step ends', () => {
  for (const alt of alternates) {
    const outro = beatFor(alt, 'outro');
    const cards = sceneFor(alt, outro.start + 0.1).cards;
    const longest = cards.reduce((best, card) => (card.contextSize > best.contextSize ? card : best));
    assert.equal(longest.contextSize, alt.trace.max_history, 'the longest context is the window');
    assert.equal(cards.filter((card) => card.contextSize === longest.contextSize).length, 1, 'and only one card holds it');
    const onCounters = [];
    const onLongest = [];
    let countersFirst = null;
    let longestFirst = null;
    for (const [t, drawn] of framesFor(alt, outro)) {
      const counter = drawn.paths.find((item) => item.kind === 'stroke' && item.color === COLOR.ink && item.box[1] > H - 60);
      if (counter) { onCounters.push(width(counter)); countersFirst ??= t; }
      const top = cardTop(longest.slotIndex) + 32;
      const context = drawn.paths.find((item) => item.kind === 'stroke' && item.color === COLOR.green && near(middle(item)[1], top + ROLE_H / 2, 1e-6) && near(item.box[0] + width(item) / 2, CARD_X + 12 + (longest.contextSize * (ROLE_W + ROLE_GAP) - ROLE_GAP) / 2, 1e-6));
      if (context) { onLongest.push(width(context)); longestFirst ??= t; }
    }
    rising(onCounters.map((w) => -w), 'the outline on the counters');
    rising(onLongest.map((w) => -w), 'the outline on the longest context');
    assert.ok(distinct(onCounters) >= 5 && distinct(onLongest) >= 5, 'both are seen closing in');
    assert.ok(near(onLongest.at(-1), longest.contextSize * (ROLE_W + ROLE_GAP) - ROLE_GAP + 8), `the second fits the ${longest.contextSize} chips of example ${longest.number}`);
    assert.ok(countersFirst < longestFirst, 'the counters first, as the caption reads');
    const last = drawnFor(alt, outro.start + outro.duration - 0.01);
    assert.equal(last.paths.filter((item) => item.kind === 'stroke' && (item.color === COLOR.ink || (item.color === COLOR.green && item.box[1] > CARD_Y0))).length, 0, 'both are gone before the step ends');
  }
});

test("each further input: in the practice every card's chips slide over as the amber system chip drops in at its front, and the one short answer's card fades as its note, with this export's minimum, drops in", () => {
  for (const alt of alternates) {
    const practice = beatFor(alt, 'practice');
    const cards = sceneFor(alt, practice.start).cards;
    const frames = framesFor(alt, practice);
    let systemFirst = Infinity;
    for (const card of cards) {
      const top = cardTop(card.slotIndex);
      const xs = [];
      const ys = [];
      for (const [t, drawn] of frames) {
        xs.push(drawn.texts.find((item) => item.text === card.roles[0] && near(item.y, top + 45) && item.x > CARD_X).x);
        const system = drawn.texts.find((item) => item.text === 'system' && near(item.x, CARD_X + 18) && item.alpha > 0 && item.y > top + 30 && item.y <= top + 45 + 1e-9);
        if (system) { ys.push(system.y); systemFirst = Math.min(systemFirst, t); }
      }
      rising(xs, `example ${card.number}'s chips`);
      assert.ok(distinct(xs) >= 5 && near(xs[0], CARD_X + 18) && near(xs.at(-1), CARD_X + 18 + ROLE_W + ROLE_GAP), `example ${card.number}'s chips slide over by one`);
      rising(ys, `example ${card.number}'s system chip`);
      assert.ok(distinct(ys) >= 5 && near(ys.at(-1), top + 45), `example ${card.number}'s system chip drops in`);
    }
    const shortOne = alt.trace.practice.walk.find((record) => record.decision === 'skipped-short');
    const card = cards.find((each) => each.conversation === shortOne.conversation && each.turn === shortOne.turn);
    const text = `skipped: ${shortOne.words} words, under ${alt.trace.practice.min_target_words}`;
    const notes = [];
    let noteFirst = null;
    for (const [t, drawn] of frames) {
      const item = drawn.texts.find((each) => each.text.startsWith('skipped: ') && each.alpha > 0);
      if (!item) continue;
      assert.equal(item.text, text);
      notes.push(item.y);
      noteFirst ??= t;
    }
    rising(notes, 'the skipped note');
    assert.ok(distinct(notes) >= 5 && near(notes.at(-1), cardTop(card.slotIndex) + 86) && noteFirst > systemFirst, `the note drops onto example ${card.number} after the system chips`);
    const end = drawnFor(alt, alt.timeline.duration);
    const title = end.texts.find((item) => item.text.startsWith(`example ${card.number}: `));
    assert.ok(title.alpha < 0.5, `example ${card.number} has faded`);
    for (const other of cards.filter((each) => each !== card)) assert.equal(end.texts.find((item) => item.text.startsWith(`example ${other.number}: `)).alpha, 1, `example ${other.number} stays`);
  }
});

test('each further input: every text stays on the canvas, every lane chip left of the cards, every role chip inside its card, every card and note above the counters', () => {
  const textWidth = (item) => item.text.length * 0.6 * Number(/([\d.]+)px/.exec(item.font)[1]);
  for (const alt of alternates) {
    for (const turns of Object.values(alt.trace.conversations)) assert.ok(LANE_X + (turns.length - 1) * (CHIP_W + CHIP_GAP) + CHIP_W < CARD_X, 'a lane ends before the cards');
    assert.ok(alt.data.rows.length <= data.rows.length, 'the list is no longer than the lesson\'s, so it stays above the lanes');
    for (let t = 0; t <= alt.timeline.duration + 1e-9; t += 0.25) {
      const drawn = drawnFor(alt, Math.min(t, alt.timeline.duration));
      for (const item of drawn.texts.filter((each) => each.alpha > 0)) {
        const left = item.align === 'center' ? item.x - textWidth(item) / 2 : item.x;
        assert.ok(left >= 0 && left + textWidth(item) <= W && item.y > 10 && item.y <= H, `"${item.text}" on the canvas at ${t}`);
        if (item.x >= CARD_X && item.y > CARD_Y0 && item.y < H - 40) assert.ok(left + textWidth(item) <= W, `"${item.text}" within the canvas at ${t}`);
      }
      for (const path of drawn.paths.filter((each) => each.kind === 'stroke' && near(each.box[2] - each.box[0], ROLE_W) && near(each.box[3] - each.box[1], ROLE_H) && each.box[0] >= CARD_X)) {
        assert.ok(path.box[2] <= CARD_X + CARD_W, `a role chip inside its card at ${t}`);
      }
      for (const path of drawn.paths.filter((each) => each.kind === 'fill' && near(each.box[2] - each.box[0], CARD_W))) assert.ok(path.box[3] < H - 26 - 14, `a card above the counters at ${t}`);
    }
  }
});
