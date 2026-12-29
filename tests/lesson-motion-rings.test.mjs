// The parts and rings that lesson figures share through src/viz/lessonMotion.js: how far a part has come and how far
// it still is from its place, when a ring is there and how far it has closed and gone, and how the rings are drawn.
// A figure's own tests hold what it rings and when; these hold the motion every such figure shares.

import test from 'node:test';
import assert from 'node:assert/strict';
import { DROP, CLOSE_IN, RING_CLOSE, RING_HOLD, RING_FADE, got, away, ringsFor, drawRings, ease } from '../src/viz/lessonMotion.js';

const near = (one, other, tol = 1e-9) => Math.abs(one - other) <= tol;

test('a part comes 8 px into its place, and a ring closes in from 6 px out in 0.3 seconds, holds, and fades in 0.4 seconds from 0.35 seconds after it came', () => {
  assert.deepEqual([DROP, CLOSE_IN, RING_CLOSE, RING_HOLD, RING_FADE], [8, 6, 0.3, 0.35, 0.4]);
});

test('got gives how far a part has come, and all the way where the scene has no motion for it', () => {
  assert.equal(got(undefined, 0), 1, 'no list: the picture at rest');
  assert.equal(got(undefined, 'line'), 1);
  assert.deepEqual([got([0, 0.25, 1], 0), got([0, 0.25, 1], 1), got([0, 0.25, 1], 2)], [0, 0.25, 1], 'a list: the progress of the part, nothing coming yet included');
  assert.equal(got([0.5], 3), 1, 'a part the list does not hold is in its place');
  assert.deepEqual([got({ line: 0 }, 'line'), got({ line: 0.75 }, 'line'), got({}, 'line')], [0, 0.75, 1], 'the same for the parts of an object');
});

test('away gives how far a part still is from its place: all of DROP before it comes, none once it is there, eased between', () => {
  assert.deepEqual([away(0), away(1)], [8, 0]);
  for (const progress of [0.1, 0.25, 0.5, 0.8, 0.95]) assert.ok(near(away(progress), 8 * (1 - ease(progress))), `at ${progress}`);
  assert.ok(near(away(0.5), 4) && near(away(0.25), 7.5) && near(away(0.75), 0.5), 'slowly at first, then quickly, then slowly again');
});

test('ringsFor adds a ring only in the beat that it is for, from just after it comes until it is gone, with how far it has closed and gone', () => {
  const at = (local, kind = 'run', of = 'run', start = 1) => { const [rings, ring] = ringsFor(kind, local); ring({ x: 4, y: 5, text: 'loss' }, '#62d98a', of, start); return rings; };
  assert.deepEqual(at(1.15, 'run', 'rest'), [], 'another beat: no ring');
  assert.deepEqual(at(1.15, 'rest', 'run'), [], 'nor in another beat the other way');
  assert.deepEqual([at(0.5), at(1)], [[], []], 'before it comes and as it comes: not yet');
  const [half] = at(1.15);
  assert.deepEqual(Object.keys(half), ['x', 'y', 'text', 'color', 'close', 'gone'], 'the spec, then its color, how far it has closed and how far it has gone');
  assert.deepEqual([half.x, half.y, half.text, half.color], [4, 5, 'loss', '#62d98a']);
  assert.ok(near(half.close, 0.5) && half.gone === 0, 'half closed after 0.15 seconds, and not fading');
  const [closed] = at(1.3);
  assert.ok(closed.close === 1 && closed.gone === 0, 'closed after 0.3 seconds');
  const [held] = at(1.35);
  assert.ok(held.close === 1 && held.gone === 0, 'held until 0.35 seconds');
  const [fading] = at(1.55);
  assert.ok(fading.close === 1 && near(fading.gone, 0.5), 'half gone 0.2 seconds into its fade');
  assert.equal(at(1.7499).length, 1, 'still there just before 0.75 seconds');
  assert.deepEqual([at(1.75), at(3)], [[], []], 'gone at 0.75 seconds');
  const [rings, ring] = ringsFor('run', 2.2);
  const spec = { box: [1, 2, 3, 4] };
  ring(spec, 'a', 'run', 2.0);
  ring({ box: [5, 6, 7, 8] }, 'b', 'run', 1.0);
  ring({ box: [9, 9, 9, 9] }, 'c', 'run', 2.1);
  ring({ box: [0, 0, 0, 0] }, 'd', 'other', 2.0);
  assert.deepEqual(rings.map((one) => one.color), ['a', 'c'], 'every ring that is there, in the order they were added, and none that is gone or for another beat');
  assert.deepEqual(spec, { box: [1, 2, 3, 4] }, 'the spec itself is left as it was');
});

// A canvas that records what is done to it, in order.
const recorder = () => {
  const done = [];
  const ctx = new Proxy({}, {
    get: (target, name) => (name in target ? target[name] : (...args) => done.push([name, ...args])),
    set: (target, name, value) => { done.push([`${String(name)}=`, value]); return true; },
  });
  return { ctx, done };
};

test('drawRings draws each ring around its box, out by CLOSE_IN as it comes and closing in as it eases, at the strength it has left, and then sets the strength and the line back', () => {
  const { ctx, done } = recorder();
  const boxes = [];
  const boxOf = (ring) => { boxes.push(ring.name); return ring.box; };
  drawRings(ctx, [{ name: 'first', box: [10, 20, 30, 15], color: '#e9edf6', close: 0, gone: 0 }, { name: 'second', box: [100, 50, 8, 8], color: '#e2606c', close: 0.25, gone: 0.5 },
    { name: 'third', box: [0, 0, 4, 4], color: '#62d98a', close: 1, gone: 0.9 }], boxOf);
  assert.deepEqual(boxes, ['first', 'second', 'third'], 'the box of every ring, from the figure');
  const out = 6 * (1 - ease(0.25));
  const rect = done.filter(([name]) => name === 'rect').map(([, ...args]) => args);
  assert.deepEqual(rect[0], [4, 14, 42, 27], 'not closed: 6 px out on every side');
  assert.ok(rect[1].every((value, k) => near(value, [100 - out, 50 - out, 8 + 2 * out, 8 + 2 * out][k])), 'a quarter closed: eased');
  assert.deepEqual(rect[2], [0, 0, 4, 4], 'closed: on its box');
  const each = (ring) => [['globalAlpha=', 1 - ring.gone], ['strokeStyle=', ring.color], ['lineWidth=', 1.5], ['beginPath'], ['rect', ...ring.rect], ['stroke']];
  assert.deepEqual(done, [...each({ gone: 0, color: '#e9edf6', rect: rect[0] }), ...each({ gone: 0.5, color: '#e2606c', rect: rect[1] }), ...each({ gone: 0.9, color: '#62d98a', rect: rect[2] }),
    ['globalAlpha=', 1], ['lineWidth=', 1]], 'each ring at the strength it has left, in its colour, a line 1.5 px wide, then the strength and the line set back');
  const none = recorder();
  drawRings(none.ctx, [], () => assert.fail('no ring, no box'));
  assert.deepEqual(none.done, [['globalAlpha=', 1], ['lineWidth=', 1]], 'with no ring, only the strength and the line set back');
});
