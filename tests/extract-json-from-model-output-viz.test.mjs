// The lesson animation must replay the real brace walk, parse, and checks: its
// trace is compared with the fixture the Python suite derives from solution.py,
// its timeline must be a reading pace, and its scenes must stay consistent at
// every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, findJsonSpan, validate, repairTrailingCommas, CHECK_LABELS, W, H } from '../scenarios/extract-json-from-model-output/visuals/jsonExtractModel.js';
import { motionRecorder, near } from './helpers/lesson-motion.mjs';

const read = (relative) => JSON.parse(fs.readFileSync(new URL(relative, import.meta.url), 'utf8'));
const data = read('../scenarios/extract-json-from-model-output/python/fixtures/replies.json');
const expected = read('../scenarios/extract-json-from-model-output/python/fixtures/expected-trace.json');
const trace = buildTrace(data);
const timeline = buildTimeline(trace, data);
const kinds = timeline.beats.map((beat) => beat.kind);

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual(findJsonSpan('x {"a": {"b": 1}} y'), [2, 16]);
  assert.deepEqual(findJsonSpan('{"a": "say \\"}\\"", "b": 2}'), [0, 25]);
  assert.equal(findJsonSpan('{"a": "unterminated }'), null);
  assert.equal(validate({ intent: 'x', priority: true, tags: [] }, data.required_keys, data.priority_range), 'priority must be an integer from 1 to 3');
  assert.equal(validate({ intent: 'x', priority: 2, tags: ['a'] }, data.required_keys, data.priority_range), null);
  assert.equal(repairTrailingCommas('{"a": [1,\n  ],\n}'), '{"a": [1\n  ]\n}');
});

test('the timeline is a reading pace and complete: no beat under a second, about half a minute in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 1, `${beat.kind} lasts ${beat.duration} seconds`);
  for (const beat of timeline.beats.filter((b) => b.kind === 'reply')) assert.ok(beat.duration >= 3 && beat.duration <= 3.5, 'about three seconds per reply');
  assert.equal(timeline.beats.filter((b) => b.kind === 'reply').length, data.replies.length);
  assert.deepEqual(kinds.filter((kind) => kind !== 'reply'), ['intro', 'outro', 'practice-intro', 'practice']);
});

test('captions state the measured positions and verdicts, and the scenes end in the right states', () => {
  const captions = timeline.beats.map((beat) => `${beat.caption} ${beat.captionLate || ''}`).join(' ');
  for (const phrase of ['parses 2 of the 6 (r1, r5)', 'raises on 4', 'opens at 0 and the object closes at 64', '65 characters', 'before position 8',
    'opens at 34', 'braces at 97 and 101 sit inside a string', 'closes at 104', 'stops at 77', 'no object', 'closes at 61', 'priority must be an integer from 1 to 3',
    'closes at 80', 'invalid json', 'accepted 3 (r1, r2, r3), rejected 3', 'comma at position 79', 'repaired a trailing comma', 'accepted 4, rejected 2']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  const outro = timeline.beats.find((beat) => beat.kind === 'outro');
  const atOutro = sceneAt(timeline, trace, data, outro.start + 0.1);
  assert.deepEqual(atOutro.tally.chips.map((chip) => chip.state), ['accepted', 'accepted', 'accepted', 'rejected', 'rejected', 'rejected']);
  assert.deepEqual([atOutro.tally.accepted, atOutro.tally.rejected], [3, 3]);
  const end = sceneAt(timeline, trace, data, timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual([end.tally.accepted, end.tally.rejected], [4, 2]);
  assert.equal(end.stamp.kind, 'accepted');
  assert.ok(end.stamp.text.includes('repaired a trailing comma'));
  assert.equal(end.practice.removed, true);
  assert.ok(end.checklist.every((item) => item.state === 'ok'));
});

test('each reply beat walks every character, ticks the checks in order, and stamps the recorded verdict', () => {
  for (const beat of timeline.beats.filter((b) => b.kind === 'reply')) {
    const entry = expected.replies[beat.index];
    const end = sceneAt(timeline, trace, data, beat.start + beat.duration - 0.01);
    assert.equal(end.reply.cursor, entry.length, `${entry.id} walked to the end`);
    assert.equal(end.reply.closed, entry.span !== null);
    assert.deepEqual(end.reply.ignored, entry.ignored_braces);
    assert.equal(end.stamp.kind, entry.outcome);
    const states = end.checklist.map((item) => item.state);
    if (entry.outcome === 'accepted') assert.deepEqual(states, CHECK_LABELS.map(() => 'ok'));
    else {
      assert.ok(states.includes('fail'), `${entry.id} shows a failed check`);
      assert.ok(!states.slice(states.indexOf('fail') + 1).includes('ok'), 'nothing after the failed check passes');
    }
    const mid = sceneAt(timeline, trace, data, beat.start + 0.9);
    assert.ok(mid.reply.cursor > 0 && mid.reply.cursor < entry.length, `${entry.id} mid-walk`);
    assert.equal(mid.stamp, null);
  }
});

test('every sampled moment is consistent: cursor within the reply, depth within the walk, tallies never shrink before the practice', () => {
  let lastSettled = 0;
  const practice = timeline.beats.find((beat) => beat.kind === 'practice');
  for (let t = 0; t <= timeline.duration; t += 0.25) {
    const scene = sceneAt(timeline, trace, data, t);
    assert.ok(scene.caption.length > 20, `caption at ${t}`);
    if (scene.reply) {
      assert.ok(scene.reply.cursor >= 0 && scene.reply.cursor <= scene.reply.length, `cursor at ${t}`);
      assert.ok(scene.reply.depth >= 0 && scene.reply.depth <= 1, `depth at ${t}`);
    }
    const settled = scene.tally.accepted + scene.tally.rejected;
    if (t < practice.start) assert.ok(settled >= lastSettled, `tally shrank at ${t}`);
    lastSettled = settled;
    assert.equal(scene.checklist.length, CHECK_LABELS.length);
    assert.equal(scene.tally.chips.length, data.replies.length);
  }
});

test('drawScene runs against a bare 2D context at sampled moments', () => {
  const calls = new Set();
  const ctx = new Proxy({}, {
    get: (target, key) => (key === 'canvas' ? { width: W, height: H } : (...args) => { calls.add(String(key)); return undefined; }),
    set: () => true,
  });
  for (const t of [0, 1, 2, 3.2, 4, 5.5, 6.5, 9, 10.5, 13, 16.5, 20, 23.2, 24, 26, 27, 28.5, 29.8, timeline.duration]) {
    drawScene(ctx, sceneAt(timeline, trace, data, t));
  }
  for (const needed of ['fillRect', 'fillText', 'stroke', 'fill', 'beginPath']) assert.ok(calls.has(needed), needed);
});

// ---------------------------------------------------------------- further inputs

// After each rest the figure reads another six replies. Each must replay what the Python functions do, its captions
// must state its own replies, positions and verdicts, each reply beat must walk the reply's own characters, shade its
// strings, box the braces that do not count, underline exactly its span and stamp its verdict, the practice must
// repair the comma of its own reply, and every text must stay on the canvas, clear of the panels at the right.
const alternateTraces = read('../scenarios/extract-json-from-model-output/python/fixtures/alternate-traces.json');
const alternates = read('../scenarios/extract-json-from-model-output/python/fixtures/alternate-inputs.json').map((input, index) => {
  const own = buildTrace(input);
  return { data: input, stored: alternateTraces[index], trace: own, timeline: buildTimeline(own, input) };
});
const drawnFor = (run, seconds) => {
  const out = motionRecorder(W, H);
  drawScene(out.ctx, sceneAt(run.timeline, run.trace, run.data, seconds));
  return out;
};
const SHADE = 'rgba(93, 162, 255, 0.18)';
// The strip's characters as drawn: one 12px text per cell, left of the depth meter, in reading order.
const stripOf = (drawn) => drawn.texts.filter((item) => item.font.startsWith('12px') && item.x < 680 && item.y > 80 && item.y < 140)
  .sort((a, b) => a.y - b.y || a.x - b.x);
const LESSON_WORDS = /\br[1-6]\b|outage|gateway|error \{502\}|rotation|expired|"keys"/;
const FURTHER = [
  ["What shipped: json.loads on the whole reply parses 2 of the 6 (m2, m6), raises on 4, and passes m6's text priority downstream.",
    "m1: a code fence; the fence characters before position 8 are skipped, the object closes at 71: parses, passes, accepted.",
    "m2: a clean object; the first brace opens at 0 and the object closes at 66 (67 characters, depth never above 1): json parses, every check passes, accepted.",
    "m3: the reply stops at 68 before the object closes; depth never returns to 0, so there is no object: rejected (no object).",
    "m4: prose before and after; the object opens at 19, the braces at 71 and 75 sit inside a string and do not count, it closes at 91: parses, passes, accepted.",
    "m5: the object closes at 64, but the comma before the closing brace is not valid JSON: rejected (invalid json).",
    "m6: the object closes at 62 and parses, but priority is the text urgent, not an integer from 1 to 3: rejected (priority must be an integer from 1 to 3).",
    "accepted 3 (m1, m2, m4), rejected 3, each with a named reason: no object; invalid json; priority must be an integer from 1 to 3.",
    "m5: the comma at position 63 is dropped, the second parse succeeds, every check passes: accepted (repaired a trailing comma); accepted 4, rejected 2."],
  ["What shipped: json.loads on the whole reply parses 2 of the 6 (q2, q3), raises on 4, and passes q2's text priority downstream.",
    "q1: prose before and after; the object opens at 18, the braces at 74 and 79 sit inside a string and do not count, it closes at 93: parses, passes, accepted.",
    "q2: the object closes at 62 and parses, but priority is the text low, not an integer from 1 to 3: rejected (priority must be an integer from 1 to 3).",
    "q3: a clean object; the first brace opens at 0 and the object closes at 68 (69 characters, depth never above 1): json parses, every check passes, accepted.",
    "q4: the object closes at 61, but the comma before the closing brace is not valid JSON: rejected (invalid json).",
    "q5: a code fence; the fence characters before position 8 are skipped, the object closes at 70: parses, passes, accepted.",
    "q6: the reply stops at 66 before the object closes; depth never returns to 0, so there is no object: rejected (no object).",
    "accepted 3 (q1, q3, q5), rejected 3, each with a named reason: priority must be an integer from 1 to 3; invalid json; no object.",
    "q4: the comma at position 60 is dropped, the second parse succeeds, every check passes: accepted (repaired a trailing comma); accepted 4, rejected 2."],
];

test('the further inputs replay what the Python solution does, and their captions state their own replies, positions and verdicts', () => {
  assert.equal(alternates.length, FURTHER.length);
  alternates.forEach((alt, index) => {
    assert.deepEqual(alt.trace, alt.stored);
    assert.deepEqual(alt.timeline.beats.map((beat) => beat.kind), kinds);
    const captions = alt.timeline.beats.flatMap((beat) => [beat.caption, beat.captionLate].filter(Boolean));
    for (const caption of FURTHER[index]) assert.ok(captions.includes(caption), `input ${index + 2}: ${caption}`);
    assert.ok(!LESSON_WORDS.test(captions.join(' ')), `input ${index + 2} borrows nothing from the lesson's replies`);
    for (const beat of alt.timeline.beats) {
      for (const item of drawnFor(alt, beat.start + beat.duration - 1e-6).texts) assert.ok(!LESSON_WORDS.test(item.text), `input ${index + 2}: "${item.text}" at the end of ${beat.kind}`);
    }
    const outro = alt.timeline.beats.find((beat) => beat.kind === 'outro');
    const atOutro = sceneAt(alt.timeline, alt.trace, alt.data, outro.start + 0.1);
    assert.deepEqual(atOutro.tally.chips.map((chip) => chip.state), alt.stored.replies.map((entry) => entry.outcome));
    const end = sceneAt(alt.timeline, alt.trace, alt.data, alt.timeline.duration);
    assert.deepEqual([end.tally.accepted, end.tally.rejected], [4, 2]);
    assert.equal(end.tally.chips.find((chip) => chip.id === alt.stored.practice.id).state, 'accepted');
    assert.equal(end.reply.id, alt.stored.practice.id);
  });
});

test('each further input: every reply beat walks its own characters, shades its strings, boxes the braces that do not count, underlines exactly its span, and stamps its verdict', () => {
  for (const alt of alternates) {
    for (const beat of alt.timeline.beats.filter((item) => item.kind === 'reply')) {
      const entry = alt.stored.replies[beat.index];
      const text = alt.data.replies[beat.index].text;
      const drawn = drawnFor(alt, beat.start + beat.duration - 1e-6);
      const strip = stripOf(drawn);
      assert.equal(strip.map((item) => item.text).join(''), text.replace(/\n/g, '⏎'), `${entry.id}: the strip spells the reply`);
      const cell = strip[1].x - strip[0].x;
      const shaded = drawn.rects.filter((rect) => rect.color === SHADE).map((rect) => strip.findIndex((item) => near(item.x - 0.5, rect.x, 1e-6) && near(item.y - 13, rect.y, 1e-6)));
      assert.deepEqual(shaded, entry.in_string.map((flag, position) => (flag ? position : -1)).filter((position) => position >= 0), `${entry.id}: exactly its strings are shaded`);
      const boxed = drawn.strokes.filter((item) => item.color === '#f0b94b').map((item) => strip.findIndex((char) => near(char.x, item.x, 1e-6) && near(char.y - 13.5, item.y, 1e-6)));
      assert.deepEqual(boxed, entry.ignored_braces, `${entry.id}: the braces that did not count are boxed`);
      assert.ok(boxed.every((position) => '{}'.includes(text[position])));
      const underline = drawn.paths.filter((item) => item.kind === 'stroke' && item.color === '#5da2ff');
      if (entry.span) {
        const [start, end] = entry.span;
        const rows = [...new Set([start, end].map((position) => strip[position].y))];
        assert.equal(underline.length, rows.length, `${entry.id}: one underline a row`);
        assert.ok(near(underline[0].box[0], strip[start].x - 0.5, 1e-6) && near(underline.at(-1).box[2], strip[end].x - 0.5 + cell, 1e-6), `${entry.id}: the underline runs from ${start} to ${end}`);
      } else assert.equal(underline.length, 0, `${entry.id}: no span, no underline`);
      const states = sceneAt(alt.timeline, alt.trace, alt.data, beat.start + beat.duration - 1e-6).checklist.map((item) => item.state);
      const stamp = drawn.texts.find((item) => item.font.startsWith('14px'));
      if (entry.outcome === 'accepted') {
        assert.deepEqual(states, CHECK_LABELS.map(() => 'ok'));
        assert.equal(stamp.text, `${entry.id}: accepted`);
        assert.ok(drawn.texts.some((item) => item.text === `intent ${entry.record.intent}, priority ${entry.record.priority}, tags ${entry.record.tags.join(', ')}`));
      } else {
        assert.equal(states.filter((state) => state === 'fail').length, 1);
        assert.ok(!states.slice(states.indexOf('fail') + 1).includes('ok'), 'nothing after the failed check passes');
        assert.equal(stamp.text, `${entry.id}: rejected`);
        assert.ok(drawn.texts.some((item) => item.text === entry.reason));
      }
      // The walk: the cursor moves forward through every row, and the depth meter shows the walk's depth at the cursor.
      const seen = [];
      for (let t = beat.start; t < beat.start + 1.8; t += 0.05) {
        const scene = sceneAt(alt.timeline, alt.trace, alt.data, t);
        const shown = drawnFor(alt, t);
        assert.equal(shown.rects.filter((rect) => rect.color === '#5da2ff' && rect.w === 28).length, scene.reply.depth, `${entry.id}: the depth meter at ${t.toFixed(2)}`);
        assert.equal(scene.reply.depth, scene.reply.cursor > 0 ? entry.depths[scene.reply.cursor - 1] : 0);
        seen.push(scene.reply.cursor);
      }
      assert.ok(seen.every((value, step) => step === 0 || value >= seen[step - 1]) && seen[0] === 0 && seen.at(-1) === entry.length && new Set(seen).size >= 10, `${entry.id}: the cursor walks the whole reply`);
    }
  }
});

test('each further input: the practice lights the comma before the closing brace of its own reply, drops it, and every check passes', () => {
  for (const alt of alternates) {
    const beat = alt.timeline.beats.find((item) => item.kind === 'practice');
    const reply = alt.data.replies.find((item) => item.id === alt.stored.practice.id);
    const comma = alt.stored.practice.comma_index;
    assert.equal(reply.text[comma], ',');
    assert.ok(reply.text.slice(comma + 1).trimStart().startsWith('}'), 'the next character is the closing brace');
    const lit = drawnFor(alt, beat.start + 1.0);
    const strip = stripOf(lit);
    const glow = lit.rects.filter((rect) => rect.color.startsWith('rgba(224, 103, 103'));
    assert.equal(glow.length, 1);
    assert.ok(near(glow[0].x, strip[comma].x - 1.5, 1e-6), 'the light sits on the comma');
    const end = drawnFor(alt, beat.start + beat.duration - 1e-6);
    const after = stripOf(end).map((item) => item.text).join('');
    assert.equal(after, (reply.text.slice(0, comma) + ' ' + reply.text.slice(comma + 1)).replace(/\n/g, '⏎'), 'the comma is gone and nothing else changed');
    const record = alt.stored.practice.record;
    assert.ok(end.texts.some((item) => item.text === `${reply.id}: accepted (repaired a trailing comma)`));
    assert.ok(end.texts.some((item) => item.text === `intent ${record.intent}, priority ${record.priority}, tags ${record.tags.join(', ')}`));
    assert.ok(sceneAt(alt.timeline, alt.trace, alt.data, alt.timeline.duration).checklist.every((item) => item.state === 'ok'));
  }
});

test('each further input: every text stays on the canvas, and what the left side writes stays clear of the depth meter and the checks', () => {
  const width = (item) => item.text.length * 0.6 * Number(/([\d.]+)px/.exec(item.font)[1]);
  for (const alt of alternates) {
    for (let t = 0; t <= alt.timeline.duration; t += 0.5) {
      for (const item of drawnFor(alt, Math.min(t, alt.timeline.duration)).texts) {
        const x0 = item.align === 'right' ? item.x - width(item) : item.align === 'center' ? item.x - width(item) / 2 : item.x;
        const x1 = x0 + (item.font.startsWith('12px') && item.text.length === 1 ? 7.6 : width(item));
        assert.ok(x0 >= 0 && x1 <= W - 8 && item.y > 0 && item.y < H, `"${item.text}" on the canvas at ${t}`);
        if (x0 < 690 && item.y > 60 && item.y < 290) assert.ok(x1 <= 690, `"${item.text}" clear of the panels at the right at ${t}`);
      }
    }
  }
});
