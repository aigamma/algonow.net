// The lesson animation must replay the real streams: its trace is compared
// with the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, heldBack, streamUntilStop, streamChunkByChunk, streamUntilAnyStop, observe, W, H } from '../scenarios/stop-sequence-across-stream-chunks/visuals/streamStopModel.js';
import { LEFT, BOX_Y, BOX_H, BOX_PAD, SHIPPED_Y, WORKED_Y, SLIDE, DROP, COLOR, widthOf, boxWidth, boxLefts } from '../scenarios/stop-sequence-across-stream-chunks/visuals/streamStopModel.js';
import { near, motionRecorder, momentsOf } from './helpers/lesson-motion.mjs';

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

// ---------------------------------------------------------------- motion

const drawnAt = (seconds) => { const out = motionRecorder(W, H); drawScene(out.ctx, scene(seconds)); return out; };
const lefts = boxLefts(chunks);
const glyphs = (value) => [...value].map((char) => (char === '\n' ? '\\n' : char));
const big = (drawn) => drawn.texts.filter((item) => item.font.startsWith('12px') && item.alpha > 0);
// The characters on their way down: between the row of chunks and the line they go to, and not on a line.
const flyingIn = (drawn, bottom) => big(drawn).filter((item) => item.y > BOX_Y + 20 + 1e-9 && item.y < bottom - 1e-9 && !near(item.y, SHIPPED_Y));
const lineAt = (drawn, y) => big(drawn).filter((item) => near(item.y, y)).map((item) => item.text).join('');
const rising = (values, what) => values.forEach((value, step) => step === 0 || assert.ok(value >= values[step - 1] - 1e-9, `${what} only goes one way`));

test('each chunk slides in from the right as it arrives, one after another, and rests in its place', () => {
  const seen = chunks.map(() => []);
  const firsts = chunks.map(() => Infinity);
  for (const t of momentsOf(timeline, 'intro', 0.02)) {
    const drawn = drawnAt(t);
    for (const rect of drawn.rects.filter((item) => item.color === COLOR.cell && item.h === BOX_H)) {
      const index = chunks.findIndex((chunk) => near(rect.w, boxWidth(chunk)));
      assert.ok(index >= 0 && rect.x >= lefts[index] - 1e-9 && rect.x <= lefts[index] + SLIDE + 1e-9, `a chunk stands at or just right of its place at ${t.toFixed(2)}`);
      const first = big(drawn).find((item) => near(item.y, BOX_Y + 20) && near(item.x, rect.x + BOX_PAD));
      assert.ok(first && first.text === glyphs(chunks[index])[0], 'its text comes with it');
      seen[index].push(-rect.x);
      firsts[index] = Math.min(firsts[index], t);
    }
  }
  seen.forEach((xs, index) => {
    rising(xs, `chunk ${index + 1}`);
    assert.ok(new Set(xs.map((x) => x.toFixed(2))).size >= 5 && near(-xs[xs.length - 1], lefts[index]), `chunk ${index + 1} is seen sliding in, and rests in its place`);
    if (index) assert.ok(firsts[index] > firsts[index - 1], 'one after another');
  });
});

test('the frame of the chunk being handled slides from one chunk to the next, and drops onto the first', () => {
  const paths = new Map();
  for (const kind of ['shipped', 'emit', 'hold', 'stop']) {
    for (const t of momentsOf(timeline, kind, 0.02)) {
      const frames = drawnAt(t).strokes.filter((item) => item.color === COLOR.ink && near(item.h, BOX_H - 1));
      const pointer = scene(t).boxes.findIndex((box) => box.pointer);
      assert.equal(frames.length, pointer < 0 ? 0 : 1, `one frame while a chunk is handled at ${t.toFixed(2)}`);
      if (pointer < 0) continue;
      const [frame] = frames;
      const to = [lefts[pointer] + 0.5, boxWidth(chunks[pointer]) - 1];
      let p;
      if (pointer === 0) {
        p = 1 - (BOX_Y + 0.5 - frame.y) / DROP;
        assert.ok(near(frame.x, to[0]) && near(frame.w, to[1]) && p >= -1e-9 && p <= 1 + 1e-9, 'onto the first chunk it drops');
      } else {
        const from = [lefts[pointer - 1] + 0.5, boxWidth(chunks[pointer - 1]) - 1];
        p = (frame.x - from[0]) / (to[0] - from[0]);
        assert.ok(near(frame.y, BOX_Y + 0.5) && p >= -1e-9 && p <= 1 + 1e-9, 'it slides along the row');
        assert.ok(near(frame.w, from[1] + (to[1] - from[1]) * p, 1e-6), 'and takes the width of the chunk it reaches');
      }
      const key = `${kind}:${pointer}`;
      if (!paths.has(key)) paths.set(key, []);
      paths.get(key).push(p);
    }
  }
  assert.deepEqual([...paths.keys()], ['shipped:0', 'shipped:1', 'shipped:2', 'shipped:3', 'shipped:4', 'shipped:5', 'emit:0', 'emit:1', 'hold:1', 'hold:2', 'stop:2', 'stop:3']);
  for (const [key, seen] of paths) {
    rising(seen, `the frame on ${key}`);
    assert.ok(near(seen[seen.length - 1], 1), `the frame comes to rest on ${key}`);
    if (!['hold:1', 'stop:2'].includes(key)) assert.ok(new Set(seen.map((value) => value.toFixed(2))).size >= 4, `the frame is seen moving to ${key}`);
  }
});

test('in what shipped each chunk travels down from its box to the end of the line, red from the stop sequence on', () => {
  const seen = chunks.map(() => []);
  for (const t of momentsOf(timeline, 'shipped', 0.02)) {
    const drawn = drawnAt(t);
    const flying = flyingIn(drawn, SHIPPED_Y);
    const { count } = scene(t).shipped;
    const index = count - 1;
    const landedBefore = chunks.slice(0, Math.max(0, index)).join('');
    if (!flying.length) {
      // between chunks the line holds every chunk sent; at the instant a chunk is sent it has not left its box yet
      if (count) assert.equal(lineAt(drawn, SHIPPED_Y), glyphs(chunks.slice(0, scene(t).shipFly > 0 ? count : index).join('')).join(''), 'the line holds every chunk that has come down');
      continue;
    }
    assert.deepEqual(flying.map((item) => item.text), glyphs(chunks[index]), 'the chunk just sent');
    assert.equal(lineAt(drawn, SHIPPED_Y), glyphs(landedBefore).join(''), 'the line holds the chunks before it');
    const p = (flying[0].y - (BOX_Y + 20)) / (SHIPPED_Y - (BOX_Y + 20));
    const from = lefts[index] + BOX_PAD;
    const to = LEFT + widthOf(landedBefore);
    assert.ok(near(flying[0].x, from + (to - from) * p, 1e-6), 'straight from its box to the end of the line');
    flying.forEach((item, position) => {
      assert.ok(near(item.y, flying[0].y), 'all its characters together');
      assert.equal(item.color, landedBefore.length + position >= text.indexOf(stop) ? COLOR.red : COLOR.ink, 'red from the stop sequence on');
    });
    seen[index].push(p);
  }
  seen.forEach((values, index) => {
    rising(values, `chunk ${index + 1}`);
    assert.ok(new Set(values.map((value) => value.toFixed(2))).size >= 5, `chunk ${index + 1} is seen on its way`);
  });
  assert.equal(lineAt(drawnAt(beatOf('shipped').start + beatOf('shipped').duration - 0.01), SHIPPED_Y), glyphs(text).join(''));
});

test('chunks 1 and 2 travel whole to the line; chunk 3 sends its full stop and keeps three characters in the amber box; chunk 4 goes into the box, which turns red once it is in', () => {
  const seen = new Map();
  for (const kind of ['emit', 'hold', 'stop']) {
    for (const t of momentsOf(timeline, kind, 0.02)) {
      const at = scene(t);
      const drawn = drawnAt(t);
      const flying = flyingIn(drawn, WORKED_Y);
      const boxes = drawn.strokes.filter((item) => near(item.y, WORKED_Y - 19.5) && near(item.h, BOX_H - 1));
      assert.ok(boxes.length <= 1);
      if (!flying.length) {
        // between chunks the line holds all that is sent; at the instant a chunk is handled nothing has left it yet
        const resting = !at.workFly || at.workFly.p > 0;
        const down = resting ? at.worked.sent : at.worked.sent.slice(0, at.worked.sent.length - at.workFly.sent.length);
        assert.equal(lineAt(drawn, WORKED_Y).startsWith(glyphs(down).join('')), true, `the line holds all that has come down at ${t.toFixed(2)}`);
        if (boxes.length) assert.equal(boxes[0].color, at.worked.complete && resting ? COLOR.red : COLOR.amber);
        continue;
      }
      const { index, sent, kept } = at.workFly;
      assert.deepEqual(flying.map((item) => item.text), glyphs(sent + kept), `chunk ${index + 1}, all of it on its way`);
      const p = (flying[0].y - (BOX_Y + 20)) / (WORKED_Y - (BOX_Y + 20));
      const from = lefts[index] + BOX_PAD;
      const landed = at.worked.sent.slice(0, at.worked.sent.length - sent.length);
      const line = big(drawn).filter((item) => near(item.y, WORKED_Y) && item.x < LEFT + widthOf(at.worked.sent) + 1e-9).map((item) => item.text).join('');
      assert.equal(line, glyphs(landed).join(''), 'the line holds what was sent before');
      const sentGlyphs = glyphs(sent).length;
      if (sent) {
        const to = LEFT + widthOf(landed);
        assert.ok(near(flying[0].x, from + (to - from) * p, 1e-6), 'what it sends goes straight to the end of the line');
        flying.slice(0, sentGlyphs).forEach((item) => assert.equal(item.color, COLOR.ink));
      }
      if (kept) {
        const waiting = at.worked.complete || at.worked.held;
        const before = waiting.slice(0, waiting.length - kept.length);
        const boxAt = LEFT + widthOf(at.worked.sent) + 14;
        const to = boxAt + BOX_PAD + widthOf(before);
        assert.ok(near(flying[sentGlyphs].x, from + widthOf(sent) + (to - from - widthOf(sent)) * p, 1e-6), 'what it keeps goes straight into the box');
        assert.equal(boxes.length, 1);
        assert.equal(boxes[0].color, COLOR.amber, 'the box stays amber until the characters are in');
        assert.ok(near(boxes[0].x, boxAt + 0.5) && boxes[0].w + 1 >= boxWidth(before) - 1e-9 && boxes[0].w + 1 <= boxWidth(waiting) + 1e-9, 'and grows to take them');
        flying.slice(sentGlyphs).forEach((item, position) => assert.equal(item.color, at.worked.complete ? (before.length + position < stop.length ? COLOR.red : COLOR.dim) : COLOR.amber));
        if (!seen.has(`${index}:box`)) seen.set(`${index}:box`, []);
        seen.get(`${index}:box`).push(boxes[0].w);
      }
      if (!seen.has(index)) seen.set(index, []);
      seen.get(index).push(p);
    }
  }
  assert.deepEqual([...seen.keys()].filter((key) => typeof key === 'number'), [0, 1, 2, 3], 'chunks 1 to 4 are handled, and only they');
  for (const [key, values] of seen) {
    rising(values, `chunk ${key}`);
    assert.ok(new Set(values.map((value) => value.toFixed(2))).size >= 5, `${key} is seen moving`);
  }
  const stopBeat = beatOf('stop');
  const ended = drawnAt(stopBeat.start + stopBeat.duration - 0.01);
  assert.equal(lineAt(ended, WORKED_Y).startsWith(glyphs('Restart the router.').join('')), true);
  assert.ok(!lineAt(ended, WORKED_Y).startsWith(glyphs('Restart the router.er').join('')), 'nothing of chunk 4 reaches the line');
  assert.equal(ended.strokes.find((item) => near(item.y, WORKED_Y - 19.5)).color, COLOR.red);
});

test('never read, the comparison and the practice lines drop into place', () => {
  const lines = [
    ['stop', (item) => item.text === 'never read', BOX_Y + 20],
    ['compare', (item) => item.text.startsWith('60 characters, 6 chunks read'), SHIPPED_Y + 22],
    ['compare', (item) => item.text.startsWith('19 characters, 4 chunks read'), WORKED_Y + 52],
    ['practice', (item) => item.text.startsWith('practice: with the stop sequences'), 370],
    ['practice', (item) => item.text.startsWith('with only the first one it runs on'), 390],
  ];
  for (const [kind, which, rest] of lines) {
    const heights = [];
    for (const t of momentsOf(timeline, kind, 0.02)) {
      const item = drawnAt(t).texts.find((entry) => which(entry) && entry.alpha > 0);
      if (item) heights.push(item.y);
    }
    rising(heights, `${kind}: a line`);
    assert.ok(heights[0] < rest - 1 && heights[0] >= rest - DROP - 1e-9 && near(heights[heights.length - 1], rest), `${kind}: a line drops into place`);
    assert.ok(new Set(heights.map((y) => y.toFixed(2))).size >= 5, `${kind}: seen dropping`);
  }
});
// @@FURTHER@@
// ------------------------------------------------------------------ further inputs
// After each rest the figure replays two further replies, each traced by the Python solution in alternate-traces.json:
// five chunks whose stop sequence \nClient: arrives as \nCli at the end of chunk 2, after one whole chunk, and ent: at
// the start of chunk 3, with a practice that ends at \nAgent: after three pieces; then six chunks whose stop sequence
// \nQ: arrives as a lone line break at the end of chunk 4, after three whole chunks, with a practice that ends at the
// third of three stop sequences while the lesson's alone runs to the end of the reply. Each must replay its stored
// trace; its captions must say what its chunks give; its boxes, frame, travelling text and held box must move and stand
// as the lesson's do, at its own places; and every text must stay on the canvas and apart from the others.
import { PACE, CHAR_W, wide, visible, practiceLines } from '../scenarios/stop-sequence-across-stream-chunks/visuals/streamStopModel.js';

const alternateTraces = read('../scenarios/stop-sequence-across-stream-chunks/python/fixtures/alternate-traces.json');
// A further input the model refuses fails the further tests one by one and leaves the lesson's own to run.
const runOf = (input, label, stored) => {
  try {
    const own = buildTrace(input);
    return { label, data: input, stored, trace: own, timeline: buildTimeline(own) };
  } catch (error) {
    return { label, data: input, stored, error, trace: null, timeline: { beats: [], markers: [], duration: 0 } };
  }
};
const alternates = read('../scenarios/stop-sequence-across-stream-chunks/python/fixtures/alternate-inputs.json')
  .map((input, index) => runOf(input, `input ${index + 2}`, alternateTraces[index]));
const lessonRun = { label: 'the lesson', data, stored: expected, trace, timeline };
const everyRun = [lessonRun, ...alternates];
const sceneFor = (run, seconds) => sceneAt(run.timeline, run.trace, run.data, seconds);
const drawnFor = (run, seconds) => { const out = motionRecorder(W, H); drawScene(out.ctx, sceneFor(run, seconds)); return out; };
const beatIn = (run, kind) => run.timeline.beats.find((beat) => beat.kind === kind);
const endOf = (run, kind) => beatIn(run, kind).start + beatIn(run, kind).duration - 0.01;
const holdOf = (run) => run.trace.worked.steps.findIndex((step) => step.held.length > 0);
const [client, unplug] = alternates.map((run) => run.data);

// The captions a reply gives, written again from its chunks alone, without the model's streams, trace or timeline: a
// plain cut of the whole text at the stop sequence, the chunk it starts in and the chunk it ends in, read off the
// chunks' ends, and for the practice a plain cut at the earliest of its stop sequences.
const say = (values) => (values.length === 1 ? `${values[0]}` : `${values.slice(0, -1).join(', ')} and ${values[values.length - 1]}`);
const written = (value) => value.split('\n').join('\\n');
const cutAt = (whole, marks) => {
  const found = marks.map((mark) => whole.indexOf(mark)).filter((at) => at >= 0);
  return found.length ? whole.slice(0, Math.min(...found)) : whole;
};
const captionsFrom = (input) => {
  const { chunks: pieces, stop: mark, practice } = input;
  const whole = pieces.join('');
  const at = whole.indexOf(mark);
  let sum = 0;
  const ends = pieces.map((piece) => (sum += piece.length));
  const first = ends.findIndex((end) => end > at);
  const last = ends.findIndex((end) => end >= at + mark.length);
  const held = whole.slice(at, ends[first]);
  const unread = pieces.map((piece, index) => index + 1).slice(last + 1);
  const before = whole.slice(0, at);
  const wholeChunks = pieces.slice(0, first).map((piece, index) => index + 1);
  return [
    `The reply arrives in ${pieces.length} chunks. The stop sequence is ${written(mark)} and it marks where the reply has to end. It arrives in two halves: at the end of chunk ${first + 1} and at the start of chunk ${last + 1}.`,
    `What shipped looked inside each chunk on its own. No chunk holds the whole stop sequence, so all ${pieces.length} were sent on: ${whole.length} characters, with turns of a conversation that the model made up.`,
    `Now hold back what could be the start of the stop sequence. ${wholeChunks.length === 1 ? 'Chunk 1 ends in nothing of the kind, so it is sent on at once.' : `Chunks ${say(wholeChunks)} end in nothing of the kind, so they are sent on at once.`}`,
    `Chunk ${first + 1} ends in ${written(held)}, which is how the stop sequence starts. The rest of the chunk is sent, and ${held.length === 1 ? 'that 1 character waits' : `those ${held.length} characters wait`}.`,
    `Chunk ${last + 1} completes it: the held text and the new chunk read ${written(held + pieces[last])}. The stream ends there. Nothing held is sent, and ${unread.length === 1 ? `chunk ${unread[0]} is never read` : `chunks ${say(unread)} are never read`}.`,
    `The customer sees ${written(before)} and nothing else: ${before.length} characters, where what shipped sent ${whole.length}.`,
    `Practice variation: watch for several stop sequences at once. With ${say(practice.stops.map(written))}, a second reply ends at ${written(cutAt(practice.chunks.join(''), practice.stops))} although its stop sequence also arrives split.`,
  ];
};
const refusal = (input) => { try { buildTrace(input); return null; } catch (error) { return error.message; } };
const because = (why) => `this input cannot be drawn truthfully: ${why}`;
const throws = (input, why, what) => assert.equal(refusal(input), because(why), what);
const fits = (input, what) => assert.equal(refusal(input), null, what);
const edit = (input, { chunks: pieces, stop: mark, second, stops } = {}) => {
  const out = structuredClone(input);
  if (pieces) out.chunks = pieces;
  if (mark !== undefined) out.stop = mark;
  if (second) out.practice.chunks = second;
  if (stops) out.practice.stops = stops;
  return out;
};
const filler = 'abcdefghijklmnopqrstuvwxyz'.repeat(4);
// The lesson's own captions as published before the further inputs.
const PUBLISHED = [
  'The reply arrives in 6 chunks. The stop sequence is \\nUser: and it marks where the reply has to end. It arrives in two halves: at the end of chunk 3 and at the start of chunk 4.',
  'What shipped looked inside each chunk on its own. No chunk holds the whole stop sequence, so all 6 were sent on: 60 characters, with turns of a conversation that the model made up.',
  'Now hold back what could be the start of the stop sequence. Chunks 1 and 2 end in nothing of the kind, so they are sent on at once.',
  'Chunk 3 ends in \\nUs, which is how the stop sequence starts. The rest of the chunk is sent, and those 3 characters wait.',
  'Chunk 4 completes it: the held text and the new chunk read \\nUser: thanks. The stream ends there. Nothing held is sent, and chunks 5 and 6 are never read.',
  'The customer sees Restart the router. and nothing else: 19 characters, where what shipped sent 60.',
  'Practice variation: watch for several stop sequences at once. With \\nUser: and \\nAssistant:, a second reply ends at Step one. although its stop sequence also arrives split.',
];

test('the further inputs replay what the Python solution does, and their captions say what each reply gives', () => {
  assert.equal(alternates.length, 2);
  for (const run of alternates) {
    assert.equal(run.error, undefined, `${run.label} is drawn`);
    assert.deepEqual(run.trace, run.stored, `${run.label}: the trace the lesson's Python wrote`);
  }
  for (const run of everyRun) assert.deepEqual(run.timeline.beats.map((beat) => beat.caption), captionsFrom(run.data), `${run.label}: the captions its chunks give`);
  assert.deepEqual(alternates.map((run) => run.timeline.beats.map((beat) => beat.caption)), [[
    'The reply arrives in 5 chunks. The stop sequence is \\nClient: and it marks where the reply has to end. It arrives in two halves: at the end of chunk 2 and at the start of chunk 3.',
    'What shipped looked inside each chunk on its own. No chunk holds the whole stop sequence, so all 5 were sent on: 74 characters, with turns of a conversation that the model made up.',
    'Now hold back what could be the start of the stop sequence. Chunk 1 ends in nothing of the kind, so it is sent on at once.',
    'Chunk 2 ends in \\nCli, which is how the stop sequence starts. The rest of the chunk is sent, and those 4 characters wait.',
    'Chunk 3 completes it: the held text and the new chunk read \\nClient: it works. The stream ends there. Nothing held is sent, and chunks 4 and 5 are never read.',
    'The customer sees Clear the cache, then reload. and nothing else: 29 characters, where what shipped sent 74.',
    'Practice variation: watch for several stop sequences at once. With \\nClient: and \\nAgent:, a second reply ends at Try a reboot first. although its stop sequence also arrives split.',
  ], [
    'The reply arrives in 6 chunks. The stop sequence is \\nQ: and it marks where the reply has to end. It arrives in two halves: at the end of chunk 4 and at the start of chunk 5.',
    'What shipped looked inside each chunk on its own. No chunk holds the whole stop sequence, so all 6 were sent on: 70 characters, with turns of a conversation that the model made up.',
    'Now hold back what could be the start of the stop sequence. Chunks 1, 2 and 3 end in nothing of the kind, so they are sent on at once.',
    'Chunk 4 ends in \\n, which is how the stop sequence starts. The rest of the chunk is sent, and that 1 character waits.',
    'Chunk 5 completes it: the held text and the new chunk read \\nQ: what now. The stream ends there. Nothing held is sent, and chunk 6 is never read.',
    'The customer sees Unplug it, wait ten seconds, then plug it in. and nothing else: 45 characters, where what shipped sent 70.',
    'Practice variation: watch for several stop sequences at once. With \\nQ:, \\nA: and \\nNote:, a second reply ends at Hold it down. although its stop sequence also arrives split.',
  ]]);
});

test("the lesson's own captions are word for word the ones it published before the further inputs", () => {
  assert.deepEqual(timeline.beats.map((beat) => beat.caption), PUBLISHED);
  assert.deepEqual(practiceLines(trace.practice), ['practice: with the stop sequences \\nUser: and \\nAssistant:, a second reply ends at Step one.',
    'with only the first one it runs on: Step one.\\nAssistant: Step two.']);
});

test("the further inputs differ from the lesson's own wherever a caption or a picture could slide back to it", () => {
  // Chunks, the stop sequence's length, the whole chunks before it, what the chunk it starts in holds and sends, the
  // chunks read and never read, and the practice: its stop sequences, which ends it, its pieces, and whether the
  // lesson's stop sequence alone runs to the end of the second reply.
  const shape = (run) => {
    const { steps } = run.trace.worked;
    const hold = holdOf(run);
    const { practice } = run.trace;
    const second = practice.chunks.join('');
    const result = practice.pieces.join('');
    return [run.trace.chunks.length, run.trace.stop.length, hold, steps[hold].held, steps[hold].sent.join(''), run.trace.worked.read,
      run.trace.chunks.length - run.trace.worked.read, practice.stops.length, practice.stops.findIndex((value) => second.startsWith(value, result.length)),
      practice.pieces.length, practice.onlyFirst === second];
  };
  assert.deepEqual(everyRun.map(shape), [
    [6, 6, 2, '\nUs', '.', 4, 2, 2, 1, 2, false],
    [5, 8, 1, '\nCli', ', then reload.', 3, 2, 2, 1, 3, false],
    [6, 3, 3, '\n', ', then plug it in.', 5, 1, 3, 2, 2, true],
  ]);
  assert.equal(new Set(everyRun.flatMap((run) => run.trace.chunks)).size, 17, 'no chunk is shared between inputs');
  assert.equal(new Set(everyRun.map((run) => run.trace.stop)).size, 3, 'nor a stop sequence');
  // The second made-up turn: in the chunk after the stop sequence's, then in the chunk after that, then in the last.
  assert.deepEqual(everyRun.map((run) => run.trace.chunks.findIndex((chunk, index) => index > holdOf(run) + 1 && /\n[A-Z][A-Za-z]*:/.test(chunk))), [4, 3, 5]);
});

test("each further input: its timeline is the lesson's, seven steps at the same pace, and every caption reads at sixty characters a second or less", () => {
  for (const run of alternates) {
    assert.deepEqual(run.timeline.beats.map((beat) => [beat.kind, beat.start, beat.duration]), timeline.beats.map((beat) => [beat.kind, beat.start, beat.duration]), run.label);
    assert.equal(run.timeline.duration, timeline.duration);
  }
  assert.equal(PACE, 60);
  for (const run of everyRun) {
    for (const beat of run.timeline.beats) assert.ok(beat.caption.length / beat.duration <= PACE, `${run.label} ${beat.kind}: ${beat.caption.length} characters in ${beat.duration} s`);
  }
  assert.deepEqual(alternates.map((run) => Math.max(...run.timeline.beats.map((beat) => beat.caption.length / beat.duration)).toFixed(1)), ['50.0', '48.3']);
});

test('the further inputs: refuse() turns away chunks and stop sequences the captions cannot state, each at its edge', () => {
  const C = client.chunks;
  const U = unplug.chunks;
  fits(edit(unplug, { chunks: [...U, ' Done.'] }), '7 chunks');
  throws(edit(unplug, { chunks: [...U, ' Done.', ' Bye.'] }), '8 chunks; what shipped sends one every 0.55 s, and an eighth would still be on its way when its step ends');
  fits(edit(client, { chunks: [...C, '!'] }), 'a chunk of one character');
  throws(edit(client, { chunks: [...C, ''] }), 'chunk 6 is empty; each chunk is drawn as a box around its text');
  fits(edit(client, { chunks: [...C.slice(0, 4), ', glad to help.~'] }), 'the last printable character');
  const PRINTABLE = 'holds a backslash or a character that is neither printable ASCII nor a line break; the figure writes each character in a cell of 7.2 px, and a line break as \\n';
  throws(edit(client, { chunks: [...C.slice(0, 4), ', glad to help.\t'] }), `${JSON.stringify(', glad to help.\t')} ${PRINTABLE}`);
  throws(edit(client, { chunks: [...C.slice(0, 4), ', glad\\ to help.'] }), `${JSON.stringify(', glad\\ to help.')} ${PRINTABLE}`, 'a backslash would read as a line break');
  throws(edit(client, { second: ['Try a reboot', ' first\t', '.\nAge', 'nt: Did that help', '?\nClient: yes'] }), `${JSON.stringify(' first\t')} ${PRINTABLE}`, 'the practice is written too');
  throws(edit(client, { stop: '\nClient', stops: ['\nClient', '\nAgent:'] }),
    'the stop sequence \\nClient does not start a turn, a line break, a name and a colon; the captions say what shipped sent on turns that the model made up');
  fits(edit(client, { chunks: [C[0], ', then reload.\nClient', ': it works', C[3], C[4]] }), '7 of its 8 characters held');
  throws(edit(client, { chunks: [C[0], ', then reload.\nClient:', ' it works', C[3], C[4]] }), 'chunk 2 holds the whole stop sequence; the captions say no chunk does');
  const SPLIT = 'the stop sequence does not arrive in two halves, held at the end of one chunk and completed at the start of the next; the captions say it does';
  throws(edit(client, { chunks: [C[0], ', then reload.\nCli', 'en', 't: it works', C[3], C[4]] }), SPLIT, 'in three pieces, held twice');
  throws(edit(unplug, { chunks: [...U.slice(0, 4), 'Q what now', '\nA: It boots.'] }), SPLIT, 'the line break is released and the stop sequence never comes');
  const MADE_UP = 'what shipped sends no turn after the one the stop sequence starts; the captions say turns that the model made up';
  throws(edit(unplug, { chunks: [...U.slice(0, 5), '\na: It boots.'] }), MADE_UP);
  throws(edit(client, { chunks: ['Hi\nAgent: hello', ', then reload.\nCli', 'ent: it works', ' fine', ' now.'] }), MADE_UP, 'a turn before the stop sequence is not one that the model made up');
  throws(edit(client, { chunks: C.slice(1) }), 'the stop sequence starts in chunk 1; the captions send whole chunks before it');
  throws(edit(unplug, { chunks: [...U.slice(0, 3), ' or so', ...U.slice(3)] }), '4 chunks come whole before the stop sequence; the step that sends them sends one every 1.2 s and has room for 3');
  throws(edit(unplug, { chunks: ['Unplug it', ', wait ten', ' seconds, then plug it in.', '\n', 'Q: what now', '\nA: It boots.'] }), 'chunk 4 is all held; the caption says the rest of it is sent');
  throws(edit(unplug, { chunks: [...U.slice(0, 4), 'Q: what now\nA: It boots.'] }), 'the stop sequence is completed in the last chunk; the captions name the chunks that are never read');
});

test('the further inputs: refuse() turns away practices its lines cannot state, each at its edge', () => {
  throws(edit(client, { stops: ['\nAgent:', '\nClient:'] }), "the practice's first stop sequence is \\nAgent:; its second line says what the lesson's stop sequence alone does");
  throws(edit(unplug, { stops: ['\nQ:', '\nA:', '\nNote:', '\nA:'] }), 'the practice lists a stop sequence twice; its line names each once');
  fits(edit(client, { second: ['T', '\nAge', 'nt: Did that help', '?\nClient: yes'] }), 'a practice reply of one character');
  throws(edit(client, { second: ['\nAge', 'nt: Did that help', '?\nClient: yes'] }), 'the practice reply ends before its first character; its line says where it ends');
  fits(edit(client, { second: ['Try a reboot first!', '\nClient: yes'], stops: ['\nClient:', '!\n'] }), "the lesson's stop sequence alone runs on by one character");
  throws(edit(client, { second: ['Try a reboot', ' first', '.\nCli', 'ent: Did that help', '?\nAgent: yes'] }),
    "the lesson's stop sequence alone also ends the practice reply at Try a reboot first.; its second line says it runs on");
  fits(edit(unplug, { second: ['Hold it', ' down.\n', 'Note: the red one', '\nA: ok'] }), 'split after its first character');
  fits(edit(unplug, { second: ['Hold it', ' down.\nNote', ': the red one', '\nA: ok'] }), 'split before its last');
  const WHOLE = 'the practice reply ends at \\nNote:, which arrives whole in one chunk; the caption says it also arrives split';
  throws(edit(unplug, { second: ['Hold it', ' down.', '\nNote: the red one', '\nA: ok'] }), WHOLE, 'a chunk starts with it');
  throws(edit(unplug, { second: ['Hold it', ' down.\nNote:', ' the red one', '\nA: ok'] }), WHOLE, 'a chunk ends with it');
  // Two stop sequences start where the reply ends: the shorter completes first, so it is the one that must arrive split.
  throws(edit(client, { stops: ['\nClient:', '\nAgent: Did', '\nAgent:'], second: ['Try a reboot', ' first', '.\nAgent:', ' Did that help', '?\nClient: yes'] }),
    'the practice reply ends at \\nAgent:, which arrives whole in one chunk; the caption says it also arrives split', 'though the longer one arrives split');
});

test('the further inputs: refuse() keeps the row, the worked line, the practice lines and every caption inside their limits, each to the character', () => {
  const C = client.chunks;
  const P = unplug.practice.chunks;
  fits(edit(client, { chunks: [...C.slice(0, 4), C[4] + filler.slice(0, 19)] }));
  throws(edit(client, { chunks: [...C.slice(0, 4), C[4] + filler.slice(0, 20)] }), 'the row of chunks and its never read label would run off the canvas');
  fits(edit(client, { chunks: [filler.slice(0, 65), ', then.\nCli', 'ent: ok\nAgent: x', '!'] }), 'a worked line of 72 characters');
  throws(edit(client, { chunks: [filler.slice(0, 66), ', then.\nCli', 'ent: ok\nAgent: x', '!'] }), 'the label of the complete stop sequence, after what the worked stream sends, would run off the canvas');
  fits(edit(unplug, { second: [...P.slice(0, 3), P[3] + filler.slice(0, 58)] }), 'a second practice line of 97 characters after its words');
  throws(edit(unplug, { second: [...P.slice(0, 3), P[3] + filler.slice(0, 59)] }), 'a practice line would run off the canvas');
  fits(edit(client, { second: [`Try a reboot first${filler.slice(0, 33)}`, '.\nAge', 'nt:\nClient: yes'] }));
  throws(edit(client, { second: [`Try a reboot first${filler.slice(0, 34)}`, '.\nAge', 'nt:\nClient: yes'] }), 'a practice line would run off the canvas',
    'the first line, whose caption still reads at 59.4 characters a second');
  // The pace: a name of 43 letters reads the first caption at exactly sixty characters a second and one of 44 over it;
  // the caption of the step that stops the stream reads at exactly sixty, then over it.
  const named = (size) => {
    const name = `C${'l'.repeat(size - 1)}`;
    return edit(client, { chunks: ['A', `b\n${name.slice(0, 2)}`, `${name.slice(2)}: ok\nAgent: x`, '!'], stop: `\n${name}:`, stops: [`\n${name}:`, '\nAgent:'],
      second: ['Try a reboot', '.\nAge', 'nt: Did that help', `?\n${name}: yes`] });
  };
  fits(named(43), 'a stop sequence with a name of 43 letters');
  throws(named(44), 'the intro caption reads at 60.3 characters a second; every step holds its caption to 60');
  fits(edit(client, { chunks: ['A', 'b\nCli', `ent: it works\nAgent: ok${filler.slice(0, 59)}`, '!', '?'] }), 'the caption of the step that stops the stream, at sixty');
  throws(edit(client, { chunks: ['A', 'b\nCli', `ent: it works\nAgent: ok${filler.slice(0, 60)}`, '!', '?'] }), 'the stop caption reads at 60.3 characters a second; every step holds its caption to 60');
  // The key needs no guard of its own: the longest stop sequence the first caption's pace allows, 46 characters as the
  // figure writes it, leaves the key's words on the canvas.
  const longest = runOf(named(43), 'the longest stop sequence');
  assert.equal(visible(longest.trace.stop).length, 46);
  assert.equal(beatIn(longest, 'intro').caption.length / beatIn(longest, 'intro').duration, 60);
  const key = drawnFor(longest, longest.timeline.duration).texts.find((item) => item.text === 'the stop sequence, and in what shipped sent on, all that follows it');
  assert.ok(key.x + wide(key.text) + 4 <= W, `the key ends at ${key.x + wide(key.text)}`);
});

// ------------------------------------------------------------------ further inputs: motion
test('each further input: its chunks slide in from the right one after another and rest in their places, with the stop sequence red across the two that carry it', () => {
  for (const run of alternates) {
    const texts = run.trace.chunks;
    const places = boxLefts(texts);
    const seen = texts.map(() => []);
    const firsts = texts.map(() => Infinity);
    for (const t of momentsOf(run.timeline, 'intro', 0.02)) {
      const drawn = drawnFor(run, t);
      for (const rect of drawn.rects.filter((item) => item.color === COLOR.cell && item.h === BOX_H)) {
        const index = texts.findIndex((chunk, at) => near(rect.w, boxWidth(chunk)) && rect.x >= places[at] - 1e-9 && rect.x <= places[at] + SLIDE + 1e-9);
        assert.ok(index >= 0, `${run.label}: a chunk stands at or just right of its place at ${t.toFixed(2)}`);
        const first = big(drawn).find((item) => near(item.y, BOX_Y + 20) && near(item.x, rect.x + BOX_PAD));
        assert.ok(first && first.text === glyphs(texts[index])[0], `${run.label}: its text comes with it`);
        seen[index].push(-rect.x);
        firsts[index] = Math.min(firsts[index], t);
      }
    }
    seen.forEach((xs, index) => {
      rising(xs, `${run.label} chunk ${index + 1}`);
      assert.ok(new Set(xs.map((x) => x.toFixed(2))).size >= 5 && near(-xs[xs.length - 1], places[index]), `${run.label}: chunk ${index + 1} is seen sliding in, and rests in its place`);
      if (index) assert.ok(firsts[index] > firsts[index - 1], `${run.label}: one after another`);
    });
    // At rest the stop sequence's characters are red in the chunk it starts in and the chunk that completes it, and no others.
    const drawn = drawnFor(run, endOf(run, 'intro'));
    const from = texts.join('').indexOf(run.trace.stop);
    let at = 0;
    texts.forEach((chunk, index) => {
      const cells = big(drawn).filter((item) => near(item.y, BOX_Y + 20) && item.x >= places[index] && item.x < places[index] + boxWidth(chunk));
      assert.deepEqual(cells.map((item) => item.text), glyphs(chunk), `${run.label}: chunk ${index + 1} is written in its box`);
      cells.forEach((item, position) => assert.equal(item.color, at + position >= from && at + position < from + run.trace.stop.length ? COLOR.red : COLOR.ink));
      at += chunk.length;
    });
  }
  assert.deepEqual(alternates.map((run) => sceneFor(run, 1).boxes.map((box) => box.inStop.filter(Boolean).length)), [[0, 4, 4, 0, 0], [0, 0, 0, 1, 2, 0]]);
});

test('each further input: the frame of the chunk being handled slides from one chunk to the next, and drops onto the first', () => {
  for (const run of alternates) {
    const texts = run.trace.chunks;
    const places = boxLefts(texts);
    const hold = holdOf(run);
    const paths = new Map();
    for (const kind of ['shipped', 'emit', 'hold', 'stop']) {
      for (const t of momentsOf(run.timeline, kind, 0.02)) {
        const frames = drawnFor(run, t).strokes.filter((item) => item.color === COLOR.ink && near(item.h, BOX_H - 1));
        const pointer = sceneFor(run, t).boxes.findIndex((box) => box.pointer);
        assert.equal(frames.length, pointer < 0 ? 0 : 1, `${run.label}: one frame while a chunk is handled at ${t.toFixed(2)}`);
        if (pointer < 0) continue;
        const [shown] = frames;
        const to = [places[pointer] + 0.5, boxWidth(texts[pointer]) - 1];
        let p;
        if (pointer === 0) {
          p = 1 - (BOX_Y + 0.5 - shown.y) / DROP;
          assert.ok(near(shown.x, to[0]) && near(shown.w, to[1]) && p >= -1e-9 && p <= 1 + 1e-9, `${run.label}: onto the first chunk it drops`);
        } else {
          const from = [places[pointer - 1] + 0.5, boxWidth(texts[pointer - 1]) - 1];
          p = (shown.x - from[0]) / (to[0] - from[0]);
          assert.ok(near(shown.y, BOX_Y + 0.5) && p >= -1e-9 && p <= 1 + 1e-9, `${run.label}: it slides along the row`);
          assert.ok(near(shown.w, from[1] + (to[1] - from[1]) * p, 1e-6), `${run.label}: and takes the width of the chunk it reaches`);
        }
        const key = `${kind}:${pointer}`;
        if (!paths.has(key)) paths.set(key, []);
        paths.get(key).push(p);
      }
    }
    const resting = [`hold:${hold - 1}`, `stop:${hold}`];
    assert.deepEqual([...paths.keys()], [...texts.map((chunk, index) => `shipped:${index}`), ...texts.slice(0, hold).map((chunk, index) => `emit:${index}`),
      resting[0], `hold:${hold}`, resting[1], `stop:${hold + 1}`], run.label);
    for (const [key, seen] of paths) {
      rising(seen, `${run.label}: the frame on ${key}`);
      assert.ok(near(seen[seen.length - 1], 1), `${run.label}: the frame comes to rest on ${key}`);
      if (!resting.includes(key)) assert.ok(new Set(seen.map((value) => value.toFixed(2))).size >= 4, `${run.label}: the frame is seen moving to ${key}`);
    }
  }
});

test('each further input: in what shipped the frame rests on the last chunk for one step of the shipment, then leaves', () => {
  // The frame moves to the next chunk at each shipment; after the last it stays one interval more and is gone.
  for (const run of everyRun) {
    const n = run.trace.chunks.length;
    const arrivals = run.trace.chunks.map(() => null);
    let gone = null;
    for (const t of momentsOf(run.timeline, 'shipped', 0.01)) {
      const pointer = sceneFor(run, t).boxes.findIndex((box) => box.pointer);
      if (pointer >= 0 && arrivals[pointer] === null) arrivals[pointer] = t;
      if (pointer < 0 && arrivals[n - 1] !== null && gone === null) gone = t;
    }
    assert.ok(arrivals.every((at) => at !== null) && gone !== null, `${run.label}: the frame visits every chunk and then leaves`);
    const step = arrivals[n - 1] - arrivals[n - 2];
    assert.ok(Math.abs(gone - arrivals[n - 1] - step) < 0.015, `${run.label}: it leaves ${(gone - arrivals[n - 1]).toFixed(2)} s after reaching the last chunk, one step being ${step.toFixed(2)} s`);
  }
});

test('each further input: in what shipped each chunk travels down from its box to the end of the line, red from the stop sequence on', () => {
  for (const run of alternates) {
    const texts = run.trace.chunks;
    const places = boxLefts(texts);
    const whole = texts.join('');
    const from = whole.indexOf(run.trace.stop);
    const seen = texts.map(() => []);
    for (const t of momentsOf(run.timeline, 'shipped', 0.02)) {
      const drawn = drawnFor(run, t);
      const flying = flyingIn(drawn, SHIPPED_Y);
      const at = sceneFor(run, t);
      const index = at.shipped.count - 1;
      const landedBefore = texts.slice(0, Math.max(0, index)).join('');
      if (!flying.length) {
        if (at.shipped.count) assert.equal(lineAt(drawn, SHIPPED_Y), glyphs(texts.slice(0, at.shipFly > 0 ? at.shipped.count : index).join('')).join(''), `${run.label}: the line holds every chunk that has come down`);
        continue;
      }
      assert.deepEqual(flying.map((item) => item.text), glyphs(texts[index]), `${run.label}: the chunk just sent`);
      assert.equal(lineAt(drawn, SHIPPED_Y), glyphs(landedBefore).join(''), `${run.label}: the line holds the chunks before it`);
      const p = (flying[0].y - (BOX_Y + 20)) / (SHIPPED_Y - (BOX_Y + 20));
      const start = places[index] + BOX_PAD;
      const end = LEFT + widthOf(landedBefore);
      assert.ok(near(flying[0].x, start + (end - start) * p, 1e-6), `${run.label}: straight from its box to the end of the line`);
      flying.forEach((item, position) => {
        assert.ok(near(item.y, flying[0].y), `${run.label}: all its characters together`);
        assert.equal(item.color, landedBefore.length + position >= from ? COLOR.red : COLOR.ink, `${run.label}: red from the stop sequence on`);
      });
      seen[index].push(p);
    }
    seen.forEach((values, index) => {
      rising(values, `${run.label} chunk ${index + 1}`);
      assert.ok(new Set(values.map((value) => value.toFixed(2))).size >= 5, `${run.label}: chunk ${index + 1} is seen on its way`);
    });
    const end = drawnFor(run, endOf(run, 'shipped'));
    assert.equal(lineAt(end, SHIPPED_Y), glyphs(whole).join(''));
    big(end).filter((item) => near(item.y, SHIPPED_Y)).forEach((item, position) => assert.equal(item.color, position >= from ? COLOR.red : COLOR.ink, `${run.label}: at rest, red from the stop sequence on`));
    assert.ok(sceneFor(run, endOf(run, 'shipped')).boxes.every((box) => !box.pointer), `${run.label}: the frame leaves after the last chunk`);
  }
});

test('each further input: its whole chunks travel to the line, the chunk the stop sequence starts in sends the rest and keeps the held text in the amber box, and the next goes into the box, which turns red', () => {
  for (const run of alternates) {
    const texts = run.trace.chunks;
    const places = boxLefts(texts);
    const mark = run.trace.stop;
    const hold = holdOf(run);
    const seen = new Map();
    for (const kind of ['emit', 'hold', 'stop']) {
      for (const t of momentsOf(run.timeline, kind, 0.02)) {
        const at = sceneFor(run, t);
        const drawn = drawnFor(run, t);
        const flying = flyingIn(drawn, WORKED_Y);
        const boxes = drawn.strokes.filter((item) => near(item.y, WORKED_Y - 19.5) && near(item.h, BOX_H - 1));
        assert.ok(boxes.length <= 1);
        if (!flying.length) {
          const resting = !at.workFly || at.workFly.p > 0;
          const down = resting ? at.worked.sent : at.worked.sent.slice(0, at.worked.sent.length - at.workFly.sent.length);
          assert.equal(lineAt(drawn, WORKED_Y).startsWith(glyphs(down).join('')), true, `${run.label}: the line holds all that has come down at ${t.toFixed(2)}`);
          if (boxes.length) assert.equal(boxes[0].color, at.worked.complete && resting ? COLOR.red : COLOR.amber);
          continue;
        }
        const { index, sent, kept } = at.workFly;
        assert.deepEqual(flying.map((item) => item.text), glyphs(sent + kept), `${run.label}: chunk ${index + 1}, all of it on its way`);
        const p = (flying[0].y - (BOX_Y + 20)) / (WORKED_Y - (BOX_Y + 20));
        const from = places[index] + BOX_PAD;
        const landed = at.worked.sent.slice(0, at.worked.sent.length - sent.length);
        const line = big(drawn).filter((item) => near(item.y, WORKED_Y) && item.x < LEFT + widthOf(at.worked.sent) + 1e-9).map((item) => item.text).join('');
        assert.equal(line, glyphs(landed).join(''), `${run.label}: the line holds what was sent before`);
        const sentGlyphs = glyphs(sent).length;
        if (sent) {
          const to = LEFT + widthOf(landed);
          assert.ok(near(flying[0].x, from + (to - from) * p, 1e-6), `${run.label}: what it sends goes straight to the end of the line`);
          flying.slice(0, sentGlyphs).forEach((item) => assert.equal(item.color, COLOR.ink));
        }
        if (kept) {
          const waiting = at.worked.complete || at.worked.held;
          const before = waiting.slice(0, waiting.length - kept.length);
          const boxAt = LEFT + widthOf(at.worked.sent) + 14;
          const to = boxAt + BOX_PAD + widthOf(before);
          assert.ok(near(flying[sentGlyphs].x, from + widthOf(sent) + (to - from - widthOf(sent)) * p, 1e-6), `${run.label}: what it keeps goes straight into the box`);
          assert.equal(boxes.length, 1);
          assert.equal(boxes[0].color, COLOR.amber, `${run.label}: the box stays amber until the characters are in`);
          assert.ok(near(boxes[0].x, boxAt + 0.5) && boxes[0].w + 1 >= boxWidth(before) - 1e-9 && boxes[0].w + 1 <= boxWidth(waiting) + 1e-9, `${run.label}: and grows to take them`);
          flying.slice(sentGlyphs).forEach((item, position) => assert.equal(item.color, at.worked.complete ? (before.length + position < mark.length ? COLOR.red : COLOR.dim) : COLOR.amber));
          if (!seen.has(`${index}:box`)) seen.set(`${index}:box`, []);
          seen.get(`${index}:box`).push(boxes[0].w);
        }
        if (!seen.has(index)) seen.set(index, []);
        seen.get(index).push(p);
      }
    }
    assert.deepEqual([...seen.keys()].filter((key) => typeof key === 'number'), texts.slice(0, hold + 2).map((chunk, index) => index), `${run.label}: the chunks up to the one that completes the stop sequence are handled, and only they`);
    assert.deepEqual([...seen.keys()].filter((key) => typeof key === 'string'), [`${hold}:box`, `${hold + 1}:box`], `${run.label}: the held text and the next chunk go into the box`);
    for (const [key, values] of seen) {
      rising(values, `${run.label} chunk ${key}`);
      assert.ok(new Set(values.map((value) => value.toFixed(2))).size >= 5, `${run.label}: ${key} is seen moving`);
    }
    const ended = drawnFor(run, endOf(run, 'stop'));
    assert.equal(lineAt(ended, WORKED_Y).startsWith(glyphs(run.trace.worked.text).join('')), true);
    assert.ok(!lineAt(ended, WORKED_Y).startsWith(glyphs(run.trace.worked.text + texts[hold + 1][0]).join('')), `${run.label}: nothing of the chunk that completes the stop sequence reaches the line`);
    assert.equal(ended.strokes.find((item) => near(item.y, WORKED_Y - 19.5)).color, COLOR.red);
  }
});

test('each further input: never read, the comparison and the practice lines drop into place and say what its own replies give', () => {
  for (const run of alternates) {
    const { shipped, worked, practice } = run.trace;
    const [stopsLine, onlyFirstLine] = practiceLines(practice);
    const lines = [
      ['stop', (item) => item.text === 'never read', BOX_Y + 20],
      ['compare', (item) => item.text === `${shipped.text.length} characters, ${shipped.read} chunks read, and turns that the model made up`, SHIPPED_Y + 22],
      ['compare', (item) => item.text === `${worked.text.length} characters, ${worked.read} chunks read, and the stream closed`, WORKED_Y + 52],
      ['practice', (item) => item.text === stopsLine, 370],
      ['practice', (item) => item.text === onlyFirstLine, 390],
    ];
    for (const [kind, which, rest] of lines) {
      const heights = [];
      for (const t of momentsOf(run.timeline, kind, 0.02)) {
        const item = drawnFor(run, t).texts.find((entry) => which(entry) && entry.alpha > 0);
        if (item) heights.push(item.y);
      }
      rising(heights, `${run.label} ${kind}: a line`);
      assert.ok(heights.length && heights[0] < rest - 1 && heights[0] >= rest - DROP - 1e-9 && near(heights[heights.length - 1], rest), `${run.label} ${kind}: a line drops into place`);
      assert.ok(new Set(heights.map((y) => y.toFixed(2))).size >= 5, `${run.label} ${kind}: seen dropping`);
    }
    const at = (kind, seconds) => sceneFor(run, beatIn(run, kind).start + seconds);
    assert.deepEqual([at('compare', 0.3).compare, at('compare', 2).compare, at('practice', 0.3).practice, at('practice', 2).practice], [0, 1, 0, 1],
      `${run.label}: the comparison and the practice drop in early in their steps`);
    const last = run.trace.chunks.length - 1;
    const label = drawnFor(run, run.timeline.duration).texts.find((item) => item.text === 'never read');
    assert.ok(near(label.x, boxLefts(run.trace.chunks)[last] + boxWidth(run.trace.chunks[last]) + 12), `${run.label}: never read stands after the last chunk`);
  }
  assert.deepEqual(alternates.map((run) => practiceLines(run.trace.practice)), [[
    'practice: with the stop sequences \\nClient: and \\nAgent:, a second reply ends at Try a reboot first.',
    'with only the first one it runs on: Try a reboot first.\\nAgent: Did that help?',
  ], [
    'practice: with the stop sequences \\nQ:, \\nA: and \\nNote:, a second reply ends at Hold it down.',
    'with only the first one it runs on: Hold it down.\\nNote: the red one\\nA: ok',
  ]]);
});

test('each further input: the worked stream sends its whole chunks, holds the end of the chunk the stop sequence starts in, and ends at the next', () => {
  for (const run of alternates) {
    const { steps } = run.trace.worked;
    const texts = run.trace.chunks;
    const hold = holdOf(run);
    const whole = texts.slice(0, hold).join('');
    const emit = beatIn(run, 'emit');
    assert.deepEqual([sceneFor(run, emit.start + 0.2).worked.sent, sceneFor(run, emit.start + 0.2).worked.started], ['', true]);
    assert.equal(sceneFor(run, emit.start + 1).worked.sent, texts[0], `${run.label}: the first chunk is sent whole`);
    const emitted = sceneFor(run, endOf(run, 'emit'));
    assert.deepEqual([emitted.worked.sent, emitted.worked.held, emitted.worked.complete], [whole, '', ''], `${run.label}: every whole chunk is sent in its step`);
    assert.deepEqual(emitted.boxes.map((box) => box.pointer), texts.map((chunk, index) => index === hold - 1));
    const holdBeat = beatIn(run, 'hold');
    assert.equal(sceneFor(run, holdBeat.start + 0.3).worked.held, '', `${run.label}: nothing is held before the chunk is handled`);
    const held = sceneFor(run, holdBeat.start + 2);
    assert.deepEqual([held.worked.sent, held.worked.held, held.worked.complete, held.worked.ended], [run.trace.worked.text, steps[hold].held, '', 0]);
    assert.deepEqual(held.boxes.map((box) => box.pointer), texts.map((chunk, index) => index === hold));
    const stopBeat = beatIn(run, 'stop');
    const completing = sceneFor(run, stopBeat.start + 1.2);
    assert.deepEqual([completing.worked.sent, completing.worked.held, completing.worked.complete, completing.worked.ended], [run.trace.worked.text, '', steps[hold].held + texts[hold + 1], 0]);
    const ended = sceneFor(run, stopBeat.start + 3);
    assert.equal(ended.worked.ended, 1);
    assert.deepEqual(ended.boxes.map((box) => box.unread), texts.map((chunk, index) => (index > hold + 1 ? 1 : 0)), `${run.label}: the chunks after it are never read`);
    assert.equal(ended.worked.sent, run.trace.worked.text, `${run.label}: nothing more is sent after the stop sequence`);
  }
  assert.deepEqual(alternates.map((run) => [run.trace.worked.steps[holdOf(run)].sent, run.trace.worked.steps[holdOf(run)].held]), [[[', then reload.'], '\nCli'], [[', then plug it in.'], '\n']]);
});

test('each further input: the final scene holds both results, the discarded buffer, and the practice lines', () => {
  for (const run of alternates) {
    const end = sceneFor(run, run.timeline.duration);
    const texts = run.trace.chunks;
    const hold = holdOf(run);
    assert.equal(end.finished, true);
    assert.deepEqual([end.stop, end.stopAt, end.compare, end.practice], [run.trace.stop, texts.join('').indexOf(run.trace.stop), 1, 1]);
    assert.deepEqual(end.shipped, { text: texts.join(''), count: texts.length, total: run.trace.shipped.text.length, read: texts.length });
    assert.deepEqual(end.worked, { sent: run.trace.worked.text, held: '', complete: run.trace.worked.steps[hold].held + texts[hold + 1], ended: 1,
      total: run.trace.worked.text.length, read: hold + 2, started: true });
    assert.deepEqual(end.boxes.map((box) => [box.shown, box.pointer, box.unread]), texts.map((chunk, index) => [true, false, index > hold + 1 ? 1 : 0]));
    // The box of held text holds the stop sequence in red and the rest of its chunk dim.
    const drawn = drawnFor(run, run.timeline.duration);
    const inBox = big(drawn).filter((item) => near(item.y, WORKED_Y) && item.x > LEFT + widthOf(run.trace.worked.text) + 14);
    assert.deepEqual(inBox.map((item) => item.text), glyphs(end.worked.complete), `${run.label}: the box holds the complete stop sequence and the rest of its chunk`);
    inBox.forEach((item, position) => assert.equal(item.color, position < run.trace.stop.length ? COLOR.red : COLOR.dim, `${run.label}: red for the stop sequence, dim after it`));
    // The key writes the input's own stop sequence in red, and its words after it.
    const key = big(drawn).filter((item) => near(item.y, 441));
    assert.deepEqual(key.map((item) => item.text), glyphs(run.trace.stop), `${run.label}: the key writes its stop sequence`);
    key.forEach((item) => assert.equal(item.color, COLOR.red, `${run.label}: in red`));
    const words = drawn.texts.find((item) => item.text === 'the stop sequence, and in what shipped sent on, all that follows it');
    assert.ok(near(words.x, LEFT + widthOf(run.trace.stop) + 10), `${run.label}: and its words after it`);
  }
  assert.deepEqual(alternates.map((run) => [sceneFor(run, run.timeline.duration).stopAt, sceneFor(run, run.timeline.duration).worked.complete]), [[29, '\nClient: it works'], [45, '\nQ: what now']]);
});

test('each further input: every sampled moment is consistent: its own chunks, values in range, the stop sequence never sent', () => {
  for (const run of alternates) {
    for (let t = 0; t <= run.timeline.duration; t += 0.2) {
      const at = sceneFor(run, t);
      assert.ok(at.caption.length > 20, `${run.label}: caption at ${t}`);
      assert.equal(at.boxes.length, run.trace.chunks.length);
      for (const value of [at.compare, at.practice, at.worked.ended, ...at.boxes.map((box) => box.unread)]) assert.ok(value >= 0 && value <= 1);
      assert.ok(at.shipped.count >= 0 && at.shipped.count <= run.trace.chunks.length);
      assert.ok(!(at.worked.held && at.worked.complete), 'text is either held or part of a complete stop sequence, never both');
      assert.ok(!at.worked.sent.includes(at.stop), 'the worked stream never sends the stop sequence');
      assert.ok(run.trace.worked.text.startsWith(at.worked.sent), `${run.label}: what is sent is always the start of the final reply at ${t.toFixed(1)}`);
      if (at.compare > 0) assert.equal(at.worked.ended, 1, `${run.label}: the comparison follows the end of the stream`);
      if (at.practice > 0) assert.equal(at.compare, 1);
    }
  }
});

// ------------------------------------------------------------------ further inputs: layout
// Every text's box, from 0.78 em above its baseline to 0.22 em below: the 12px text in cells of 7.2 px, as the figure
// writes it, and the labels at 0.62 em, which leaves room for Apple's monospace. A text faint enough to read through
// (alpha under 0.6) is left out, as in the site's audit.
const textBoxes = (drawn) => drawn.texts.filter((item) => item.alpha >= 0.6).map((item) => {
  const size = Number(/([\d.]+)px/.exec(item.font)[1]);
  const width = size === 12 ? item.text.length * CHAR_W : wide(item.text, size);
  const left = item.align === 'center' ? item.x - width / 2 : item.x;
  return { text: item.text, left, right: left + width, top: item.y - 0.78 * size, bottom: item.y + 0.22 * size };
});
const touching = (drawn) => {
  const all = textBoxes(drawn);
  return all.flatMap((one, index) => all.slice(index + 1)
    .filter((other) => Math.min(one.right, other.right) > Math.max(one.left, other.left) + 1e-9 && Math.min(one.bottom, other.bottom) > Math.max(one.top, other.top) + 1e-9)
    .map((other) => `${one.text} / ${other.text}`));
};
const offCanvas = (drawn) => textBoxes(drawn).filter((item) => item.left < -1e-9 || item.right > W + 1e-9 || item.top < 0 || item.bottom > H).map((item) => item.text);
const restingMoments = (run) => [...run.timeline.beats.map((beat) => beat.start + beat.duration - 0.01), run.timeline.duration];

test("the layout detectors, proven on the lesson's own frames, find nothing there at the end of any step", () => {
  for (const t of restingMoments(lessonRun)) {
    const drawn = drawnFor(lessonRun, t);
    assert.deepEqual(touching(drawn), [], `at ${t.toFixed(2)}`);
    assert.deepEqual(offCanvas(drawn), [], `at ${t.toFixed(2)}`);
  }
  // They fire: a copy of a label 3 px to the right touches it, and one 10 px from the right edge leaves the canvas.
  const end = drawnFor(lessonRun, timeline.duration);
  const label = end.texts.find((item) => item.text.startsWith('60 characters'));
  end.texts.push({ ...label, x: label.x + 3 });
  assert.deepEqual(touching(end), [`${label.text} / ${label.text}`]);
  end.texts.push({ ...label, x: W - 10 });
  assert.deepEqual(offCanvas(end), [label.text]);
});

test('each further input: no two texts touch at the end of any step, and every text stays on the canvas throughout', () => {
  for (const run of alternates) {
    for (const t of restingMoments(run)) assert.deepEqual(touching(drawnFor(run, t)), [], `${run.label} at ${t.toFixed(2)}`);
    for (let t = 0; t <= run.timeline.duration + 1e-9; t += 0.1) assert.deepEqual(offCanvas(drawnFor(run, t)), [], `${run.label} at ${t.toFixed(1)}`);
  }
});
