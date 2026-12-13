import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildTrace, makeTimeline, sceneAt, drawScene } from '../scenarios/verify-quote-playback-window/visuals/model.js';

const read = file => JSON.parse(readFileSync(new URL('../scenarios/verify-quote-playback-window/python/fixtures/' + file, import.meta.url), 'utf8'));
const input = read('input.json');
const trace = buildTrace(input);
const timeline = makeTimeline(input, trace);

test('verify-quote-playback-window agrees with the Python example at every step', () => {
  assert.deepEqual(trace, read('expected-trace.json'));
  assert.ok(timeline.duration >= 18 && timeline.duration <= 40);
  for (const [i, t] of timeline.markers.entries()) {
    assert.equal(sceneAt(timeline, t).beatIndex, i);
    if (i) assert.ok(sceneAt(timeline, t).progress > 0.999);
    assert.ok(sceneAt(timeline, t).caption.length > 12);
  }
  assert.equal(sceneAt(timeline, timeline.duration).beatIndex, timeline.beats.length - 1);
  assert.deepEqual(timeline.beats.slice(1, 6).map(({ overlap, status }) => ({ overlap, status })), trace);
  assert.deepEqual(timeline.beats.slice(-2).map(b => b.status), ['no lead-in', 'whole']);
  assert.throws(() => buildTrace({ cue: [1, 2], clips: [[5, 5]] }), RangeError);
  assert.throws(() => buildTrace({ cue: [1, 0], clips: [] }), RangeError);
});

test('verify-quote-playback-window paints bounded geometry and defined labels', () => {
  const inFrame = (x, y) => assert.ok(x >= 0 && x <= 680 && y >= 0 && y <= 350);
  const ctx = {
    fillText(text, x, y) {
      inFrame(x, y);
      assert.doesNotMatch(text, /undefined|NaN/);
    },
    fillRect(x, y, width, height) {
      inFrame(x, y);
      inFrame(x + width, y + height);
    },
  };
  for (let t = 0; t <= timeline.duration; t += 0.125) drawScene(ctx, sceneAt(timeline, t));
});
