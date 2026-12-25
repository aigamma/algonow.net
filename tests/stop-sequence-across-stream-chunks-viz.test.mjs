// The lesson animation must replay the real streams: its trace is compared
// with the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, heldBack, streamUntilStop, streamChunkByChunk, streamUntilAnyStop, observe, W, H } from '../scenarios/stop-sequence-across-stream-chunks/visuals/streamStopModel.js';

const read = (relative) => JSON.parse(fs.readFileSync(new URL(relative, import.meta.url), 'utf8'));
const data = read('../scenarios/stop-sequence-across-stream-chunks/python/fixtures/stream.json');
const expected = read('../scenarios/stop-sequence-across-stream-chunks/python/fixtures/expected-trace.json');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const { chunks, stop } = data;
const text = chunks.join('');

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual(['Restart', '.\nUs', '\nUser', '\n', '', 'User'].map((value) => heldBack(value, stop)), [0, 3, 5, 1, 0, 0]);
  assert.deepEqual(['a', 'aa', 'xaa', 'aaa', 'ab'].map((value) => heldBack(value, 'aab')), [1, 2, 2, 2, 0], 'the longest possible start wins');
  assert.deepEqual([...streamUntilStop(chunks, stop)], ['Restart', ' the router', '.']);
  assert.deepEqual([...streamChunkByChunk(chunks, stop)], chunks);
  assert.deepEqual(observe(streamUntilStop, chunks, stop), { sentAfter: [['Restart'], [' the router'], ['.'], []], read: 4 });
  assert.equal(observe(streamChunkByChunk, chunks, stop).read, 6);
  for (const cutting of [[text], [...text], [text.slice(0, 22), text.slice(22)], [text.slice(0, 19), '', text.slice(19)]]) {
    assert.equal([...streamUntilStop(cutting, stop)].join(''), 'Restart the router.', 'however the text is cut');
  }
  assert.deepEqual([...streamUntilStop(['Reset it.\nUs', 'e the pin.'], stop)], ['Reset it.', '\nUse the pin.'], 'a lookalike is sent once it is known');
  assert.deepEqual([...streamUntilStop(['Reset it.', '\nUs'], stop)], ['Reset it.', '\nUs'], 'held text is sent when the reply ends');
  assert.deepEqual([...streamUntilStop(['\nUser: hi'], stop)], []);
  const { stops, chunks: second } = data.practice;
  assert.deepEqual([...streamUntilAnyStop(second, stops)], ['Step one', '.']);
  assert.deepEqual([...streamUntilAnyStop(second, [...stops].reverse())], ['Step one', '.']);
  assert.equal([...streamUntilAnyStop(['A\nAssistant: B\nUser: C'], stops)].join(''), 'A');
  assert.deepEqual([...streamUntilAnyStop(second, [stop])], [...streamUntilStop(second, stop)], 'a list of one is the worked stream');
  assert.throws(() => [...streamUntilStop(chunks, '')], /the stop sequence is empty/);
  assert.throws(() => [...streamUntilAnyStop(chunks, [])], /every stop sequence needs at least one character/);
  assert.throws(() => [...streamUntilAnyStop(chunks, [stop, ''])], /every stop sequence needs at least one character/);
  assert.equal(chunks.length, 6, 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, a little under half a minute in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['intro', 'shipped', 'emit', 'hold', 'stop', 'compare', 'practice']);
});

test('captions state the measured results', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['The reply arrives in 6 chunks. The stop sequence is \\nUser: and it marks where the reply has to end',
    'It arrives in two halves: at the end of chunk 3 and at the start of chunk 4',
    'No chunk holds the whole stop sequence, so all 6 were sent on: 60 characters',
    'Chunks 1 and 2 end in nothing of the kind, so they are sent on at once',
    'Chunk 3 ends in \\nUs, which is how the stop sequence starts. The rest of the chunk is sent, and those 3 characters wait',
    'Chunk 4 completes it: the held text and the new chunk read \\nUser: thanks. The stream ends there. Nothing held is sent, and chunks 5 and 6 are never read',
    'The customer sees Restart the router. and nothing else: 19 characters, where what shipped sent 60',
    'With \\nUser: and \\nAssistant:, a second reply ends at Step one. although its stop sequence also arrives split']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const beat of timeline.beats) {
    assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
    assert.ok(!beat.caption.includes('\n'), 'a line break is always spelled out in a caption');
  }
});

test('the chunks arrive one at a time, with the stop sequence marked across the third and fourth', () => {
  const intro = beatOf('intro');
  let previous = 0;
  for (let t = intro.start; t < intro.start + intro.duration; t += 0.05) {
    const at = scene(t);
    const shown = at.boxes.filter((box) => box.shown).length;
    assert.ok(shown >= previous && shown - previous <= 1, `chunks at ${t}`);
    assert.deepEqual(at.boxes.map((box) => box.shown), at.boxes.map((box, index) => index < shown), 'in order of arrival');
    assert.deepEqual([at.shipped.count, at.worked.started, at.compare, at.practice], [0, false, 0, 0]);
    previous = shown;
  }
  assert.equal(previous, 6);
  const boxes = scene(1).boxes;
  assert.deepEqual(boxes.map((box) => box.text), chunks);
  assert.deepEqual(boxes.map((box) => box.inStop.filter(Boolean).length), [0, 0, 3, 3, 0, 0]);
  assert.deepEqual(boxes[2].inStop, [false, true, true, true], 'the full stop is not part of it');
  assert.deepEqual(boxes[3].inStop.slice(0, 4), [true, true, true, false]);
  assert.equal(scene(1).stopAt, 19);
});

test('what shipped sends every chunk on, one at a time', () => {
  const shipped = beatOf('shipped');
  let previous = 0;
  for (let t = shipped.start; t < shipped.start + shipped.duration; t += 0.05) {
    const at = scene(t);
    assert.ok(at.shipped.count >= previous && at.shipped.count - previous <= 1, `at ${t}`);
    previous = at.shipped.count;
    assert.equal(at.shipped.text, chunks.slice(0, at.shipped.count).join(''));
    assert.equal(at.worked.started, false, 'the worked stream waits for its own step');
    assert.ok(at.boxes.filter((box) => box.pointer).length <= 1);
  }
  assert.equal(previous, 6);
  const end = scene(shipped.start + shipped.duration - 0.01);
  assert.deepEqual([end.shipped.text, end.shipped.total, end.shipped.read], [text, 60, 6]);
  assert.ok(end.boxes.every((box) => !box.pointer), 'the pointer leaves after the last chunk');
});

test('the worked stream sends two chunks whole, holds part of the third, and ends at the fourth', () => {
  const emit = beatOf('emit');
  assert.deepEqual([scene(emit.start + 0.2).worked.sent, scene(emit.start + 0.2).worked.started], ['', true]);
  assert.equal(scene(emit.start + 1).worked.sent, 'Restart');
  const emitted = scene(emit.start + emit.duration - 0.01);
  assert.deepEqual([emitted.worked.sent, emitted.worked.held, emitted.worked.complete], ['Restart the router', '', '']);
  assert.deepEqual(emitted.boxes.map((box) => box.pointer), [false, true, false, false, false, false]);
  const hold = beatOf('hold');
  assert.equal(scene(hold.start + 0.3).worked.held, '', 'nothing is held before the third chunk is handled');
  const held = scene(hold.start + 2);
  assert.deepEqual([held.worked.sent, held.worked.held, held.worked.complete, held.worked.ended], ['Restart the router.', '\nUs', '', 0]);
  assert.deepEqual(held.boxes.map((box) => box.pointer), [false, false, true, false, false, false]);
  const stopBeat = beatOf('stop');
  const completing = scene(stopBeat.start + 1.2);
  assert.deepEqual([completing.worked.sent, completing.worked.held, completing.worked.complete, completing.worked.ended], ['Restart the router.', '', '\nUser: thanks', 0]);
  const ended = scene(stopBeat.start + 3);
  assert.equal(ended.worked.ended, 1);
  assert.deepEqual(ended.boxes.map((box) => box.unread), [0, 0, 0, 0, 1, 1], 'the last two chunks are never read');
  assert.equal(ended.worked.sent, 'Restart the router.', 'nothing more is sent after the stop sequence');
});

test('the comparison and the practice line come last', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const at = scene(t);
    if (at.compare > 0) assert.equal(at.worked.ended, 1, `the comparison follows the end of the stream at ${t}`);
    if (at.practice > 0) assert.equal(at.compare, 1, `at ${t}`);
    assert.ok(at.worked.sent === '' || 'Restart the router.'.startsWith(at.worked.sent), `what is sent is always the start of the final reply at ${t}`);
  }
  assert.equal(scene(beatOf('compare').start + 2).compare, 1);
  assert.equal(scene(beatOf('practice').start + 0.3).practice, 0);
  assert.equal(scene(beatOf('practice').start + 2).practice, 1);
});

test('the final scene holds both results, the discarded buffer, and the practice line', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual([end.stop, end.stopAt, end.compare, end.practice], ['\nUser:', 19, 1, 1]);
  assert.deepEqual(end.shipped, { text, count: 6, total: 60, read: 6 });
  assert.deepEqual(end.worked, { sent: 'Restart the router.', held: '', complete: '\nUser: thanks', ended: 1, total: 19, read: 4, started: true });
  assert.deepEqual(end.boxes.map((box) => [box.shown, box.pointer, box.unread]), [[true, false, 0], [true, false, 0], [true, false, 0], [true, false, 0], [true, false, 1], [true, false, 1]],
    'no chunk is being handled any more, and the last two were never read');
  assert.deepEqual(end.practiceTrace.pieces, ['Step one', '.']);
});

test('every sampled moment is consistent: six chunks, values in range', () => {
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const at = scene(t);
    assert.ok(at.caption.length > 20, `caption at ${t}`);
    assert.equal(at.boxes.length, 6);
    for (const value of [at.compare, at.practice, at.worked.ended, ...at.boxes.map((box) => box.unread)]) assert.ok(value >= 0 && value <= 1);
    assert.ok(at.shipped.count >= 0 && at.shipped.count <= 6);
    assert.ok(!(at.worked.held && at.worked.complete), 'text is either held or part of a complete stop sequence, never both');
    assert.ok(!at.worked.sent.includes(at.stop), 'the worked stream never sends the stop sequence');
  }
});

test('drawScene runs against a bare 2D context at sampled moments', () => {
  const calls = new Set();
  const ctx = new Proxy({}, {
    get: (target, key) => (key === 'canvas' ? { width: W, height: H } : (...args) => { calls.add(String(key)); return undefined; }),
    set: () => true,
  });
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  drawScene(ctx, scene(timeline.duration));
  for (const needed of ['fillRect', 'fillText', 'strokeRect']) assert.ok(calls.has(needed), needed);
});
