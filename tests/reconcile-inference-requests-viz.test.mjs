import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildTrace, makeTimeline, sceneAt, drawScene } from '../scenarios/reconcile-inference-requests/visuals/model.js';

const read = file => JSON.parse(readFileSync(new URL('../scenarios/reconcile-inference-requests/python/fixtures/' + file, import.meta.url), 'utf8'));
const input = read('input.json');
const trace = buildTrace(input);
const timeline = makeTimeline(input, trace);

test('reconcile-inference-requests agrees with the Python example at every step', () => {
  assert.deepEqual(trace, read('expected-trace.json'));
  assert.ok(timeline.duration >= 18 && timeline.duration <= 40);
  for (const [i, t] of timeline.markers.entries()) {
    assert.equal(sceneAt(timeline, t).beatIndex, i);
    if (i) assert.ok(sceneAt(timeline, t).progress > 0.999);
    assert.ok(sceneAt(timeline, t).caption.length > 12);
  }
  assert.equal(sceneAt(timeline, timeline.duration).beatIndex, timeline.beats.length - 1);
  assert.deepEqual(timeline.beats.slice(1, -1).map(b => b.balance), trace);
  assert.deepEqual(buildTrace({ gateway: [], server: ['B', 'B'] }).at(-1), { B: -2 });
  assert.deepEqual(timeline.beats.at(-1).balance, { A: 1, B: -1, C: 0 });
});

test('reconcile-inference-requests paints bounded geometry and defined labels', () => {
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
