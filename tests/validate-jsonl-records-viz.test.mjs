// The lesson animation must replay the real checks: its trace is compared with
// the fixture the Python suite derives from solution.py, its timeline must be
// a reading pace, and its scenes must stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, W, H } from '../scenarios/validate-jsonl-records/visuals/jsonlValidationModel.js';

const read = (relative) => JSON.parse(fs.readFileSync(new URL(relative, import.meta.url), 'utf8'));
const data = read('../scenarios/validate-jsonl-records/python/fixtures/lines.json');
const expected = read('../scenarios/validate-jsonl-records/python/fixtures/expected-trace.json');
const alternates = read('../scenarios/validate-jsonl-records/python/fixtures/alternate-inputs.json');
const trace = buildTrace(data);
const timeline = buildTimeline(trace, data);

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual(trace.steps.map((step) => step.outcome), ['kept', 'kept', 'rejected', 'kept', 'rejected', 'rejected', 'kept', 'rejected', 'blank']);
  assert.deepEqual(trace.practice.steps.map((step) => step.reason).slice(8), ['duplicate prompt', null]);
});

test('the timeline is a reading pace and complete: no beat under a second, about half a minute in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 1, `${beat.kind} lasts ${beat.duration} seconds`);
  for (const beat of timeline.beats.filter((b) => b.kind === 'line')) assert.ok(beat.duration >= 2 && beat.duration <= 3, 'a steady beat for the repetitive lines');
  for (const beat of timeline.beats.filter((b) => b.kind === 'practice-line')) assert.ok(beat.duration >= 2.5 && beat.duration <= 3.5);
  assert.equal(timeline.beats.filter((beat) => beat.kind === 'line').length, 8);
  assert.equal(timeline.beats.filter((beat) => beat.kind === 'blank').length, 1);
  assert.equal(timeline.beats.filter((beat) => beat.kind === 'practice-line').length, 1);
});

test('captions state the measured lines and reasons, and the final scene shows four kept and five rejected', () => {
  const captions = timeline.beats.map((beat) => beat.caption + (beat.captionLate || '')).join(' ');
  for (const phrase of ['Line 3: json.loads raises', 'malformed json', 'Line 5:', 'missing answer', 'Line 6:', 'empty answer',
    'Line 8:', '345 characters, over the limit of 300', 'Line 9 is blank', 'Line 9: passes every check', 'kept from line 1', 'duplicate prompt',
    '4 kept, 4 rejected out of 8 records', 'Line 3 is malformed, so the job crashed']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  const outro = timeline.beats.find((beat) => beat.kind === 'outro');
  const atOutro = sceneAt(timeline, trace, data, outro.start + 0.1);
  assert.deepEqual(atOutro.kept.map((row) => row.line), [1, 2, 4, 7]);
  assert.deepEqual(atOutro.rejected.map((row) => [row.line, row.reason]), [[3, 'malformed json'], [5, 'missing answer'], [6, 'empty answer'], [8, 'answer too long']]);
  const end = sceneAt(timeline, trace, data, timeline.duration);
  assert.equal(end.kept.length, 4);
  assert.deepEqual(end.rejected.map((row) => row.line), [3, 5, 6, 8, 9]);
  assert.equal(end.tally.reduce((sum, entry) => sum + entry.count, 0), 5);
  assert.equal(end.rows.find((row) => row.practice).alpha, 1, 'the practice line is shown at the end');
  assert.equal(end.checks.filter((check) => check.alpha > 0).length, 7, 'the seventh check is shown at the end');
  assert.equal(end.finished, true);
});

test('every sampled moment is consistent: counts never exceed the trace, never decrease, and the tally matches the rejected stack', () => {
  let previousKept = 0;
  let previousRejected = 0;
  let sawChip = false;
  for (let t = 0; t <= timeline.duration; t += 0.25) {
    const scene = sceneAt(timeline, trace, data, t);
    assert.ok(scene.caption.length > 20, `caption at ${t}`);
    assert.ok(scene.kept.length <= 4 && scene.rejected.length <= 5, `stacks at ${t}`);
    assert.ok(scene.kept.length >= previousKept && scene.rejected.length >= previousRejected, `monotonic at ${t}`);
    previousKept = scene.kept.length;
    previousRejected = scene.rejected.length;
    assert.equal(scene.tally.reduce((sum, entry) => sum + entry.count, 0), scene.rejected.length, `tally at ${t}`);
    for (const check of scene.checks) assert.ok(['idle', 'pass', 'fail'].includes(check.state));
    assert.ok(scene.checks.filter((check) => check.state === 'fail').length <= 1, `at most one failed check at ${t}`);
    for (const row of scene.rows) assert.ok(Number.isFinite(row.slot) && row.alpha >= 0 && row.alpha <= 1);
    if (scene.ghost) {
      sawChip = true;
      for (const value of [scene.ghost.toGate, scene.ghost.toStack, scene.ghost.alpha]) assert.ok(value >= 0 && value <= 1);
    }
  }
  assert.ok(sawChip, 'the chip must be seen travelling');
});

test('drawScene runs against a bare 2D context at sampled moments', () => {
  const calls = new Set();
  const ctx = new Proxy({}, {
    get: (target, key) => (key === 'canvas' ? { width: W, height: H } : (...args) => { calls.add(String(key)); return undefined; }),
    set: () => true,
  });
  for (const t of [0, 1, 2.9, 3.2, 3.9, 4.6, 5.4, 8.4, 9.2, 10.5, 13.8, 16.6, 19.2, 22, 24.2, 25.8, 27.5, 28.8, 30, 31, 33, timeline.duration]) {
    drawScene(ctx, sceneAt(timeline, trace, data, t));
  }
  for (const needed of ['fillRect', 'fillText', 'stroke', 'fill', 'beginPath', 'arc']) assert.ok(calls.has(needed), needed);
});

// After each rest the figure plays another export with its own limit and
// faults. Each must replay what the Python generators do, and every caption,
// stack and tally must state that export's own lines and reasons.
const FURTHER = [
  { phrases: ['Line 4 is malformed, so the job crashed there', 'Line 1: parses, is an object, has a non-empty prompt and answer, 89 characters within 200: kept, 1 so far.',
    'Line 2: parses, but it is not an object: rejected, not an object.', 'Line 4: json.loads raises before anything else is checked',
    'Line 5: parses and is an object, but there is no prompt string: rejected, missing prompt.',
    'Line 6: parses with both keys, but the prompt is empty after strip: rejected, empty prompt.',
    'the answer is 258 characters, over the limit of 200: rejected, answer too long. 5 rejected so far.',
    '3 kept, 5 rejected out of 8 records', 'line 9 repeats the prompt of line 1 with a different answer', 'With the duplicate rule: 3 kept, 6 rejected.'],
    crash: 4, kept: [1, 3, 8],
    rejected: [[2, 'not an object'], [4, 'malformed json'], [5, 'missing prompt'], [6, 'empty prompt'], [7, 'answer too long'], [9, 'duplicate prompt']],
    tally: [['not an object', 1], ['malformed json', 1], ['missing prompt', 1], ['empty prompt', 1], ['answer too long', 1], ['duplicate prompt', 1]] },
  { phrases: ['Line 2 is malformed, so the job crashed there', '68 characters within 160: kept, 1 so far.',
    'Line 3: parses and is an object with a prompt, but there is no answer key: rejected, missing answer.',
    'Line 6: json.loads raises before anything else is checked: rejected, malformed json. 3 rejected so far.',
    'the answer is 163 characters, over the limit of 160: rejected, answer too long.', '4 kept, 4 rejected out of 8 records',
    'line 9 repeats the prompt of line 1 with a different answer', 'With the duplicate rule: 4 kept, 5 rejected.'],
    crash: 2, kept: [1, 4, 5, 8],
    rejected: [[2, 'malformed json'], [3, 'missing answer'], [6, 'malformed json'], [7, 'answer too long'], [9, 'duplicate prompt']],
    tally: [['malformed json', 2], ['missing answer', 1], ['answer too long', 1], ['duplicate prompt', 1]] },
];

test('the further inputs replay what the Python generators do, and their captions, stacks and tally state their own lines and reasons', () => {
  assert.equal(alternates.length, FURTHER.length);
  alternates.forEach(({ input, trace: stored }, index) => {
    const want = FURTHER[index];
    const own = buildTrace(input);
    assert.deepEqual(own, stored);
    const line = buildTimeline(own, input);
    const captions = line.beats.map((beat) => `${beat.caption} ${beat.captionLate || ''}`).join(' ');
    for (const phrase of want.phrases) assert.ok(captions.includes(phrase), `input ${index + 2}: ${phrase}`);
    const intro = sceneAt(line, own, input, 2.5);
    assert.deepEqual(intro.rows.filter((row) => row.crash > 0).map((row) => row.line), [want.crash], `input ${index + 2}: the crash mark`);
    const end = sceneAt(line, own, input, line.duration);
    assert.deepEqual(end.kept.map((row) => row.line), want.kept);
    assert.deepEqual(end.rejected.map((row) => [row.line, row.reason]), want.rejected);
    assert.deepEqual(end.tally.map((entry) => [entry.reason, entry.count]), want.tally, 'the drawn tally is most_common at rest');
    assert.deepEqual(end.tally.map((entry) => [entry.reason, entry.count]), stored.practice.by_reason);
    const practiceRow = end.rows.find((row) => row.practice);
    const blankRow = end.rows[input.lines.length - 1];
    assert.equal(practiceRow.slot, input.lines.length - 1);
    assert.deepEqual([blankRow.slot, blankRow.line, blankRow.state], [input.lines.length, input.lines.length + 1, 'skipped']);
  });
});

test('every moment of every further input is consistent: stacks only grow, and the tally matches the rejected stack', () => {
  for (const { input, trace: stored } of alternates) {
    const line = buildTimeline(stored, input);
    let previous = [0, 0];
    for (let t = 0; t <= line.duration; t += 0.25) {
      const scene = sceneAt(line, stored, input, t);
      assert.ok(scene.kept.length >= previous[0] && scene.rejected.length >= previous[1], `monotonic at ${t}`);
      previous = [scene.kept.length, scene.rejected.length];
      assert.ok(scene.kept.length <= 5 && scene.rejected.length <= 6, `stacks fit at ${t}`);
      assert.equal(scene.tally.reduce((sum, entry) => sum + entry.count, 0), scene.rejected.length, `tally at ${t}`);
      assert.ok(scene.checks.filter((check) => check.state === 'fail').length <= 1, `one failed check at ${t}`);
    }
  }
});
