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
