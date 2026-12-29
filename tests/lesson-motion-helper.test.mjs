// The shared recorder of the lesson motion tests must record what a canvas would draw: in particular, restore()
// puts back the drawing state that save() kept, so a colour or an alpha set between them does not leak into what
// is drawn after (a recorder without the stack once logged texts at alpha 0.9 that a canvas draws at 1).
import test from 'node:test';
import assert from 'node:assert/strict';
import { motionRecorder } from './helpers/lesson-motion.mjs';

test('restore puts back the colours and alpha that save kept, as a canvas does', () => {
  const { ctx, texts, rects, paths } = motionRecorder(900, 486);
  ctx.fillStyle = '#62d98a';
  ctx.save();
  ctx.globalAlpha = 0.9;
  ctx.fillStyle = '#f0b94b';
  ctx.strokeStyle = '#e06c6c';
  ctx.fillText('inside', 10, 20);
  ctx.beginPath(); ctx.rect(1, 2, 3, 4); ctx.stroke();
  ctx.restore();
  ctx.fillText('after', 10, 40);
  ctx.fillRect(5, 6, 7, 8);
  ctx.beginPath(); ctx.rect(1, 2, 3, 4); ctx.stroke();
  assert.deepEqual(texts.map(({ text, color, alpha }) => [text, color, alpha]), [['inside', '#f0b94b', 0.9], ['after', '#62d98a', 1]]);
  assert.deepEqual(rects.map(({ color, alpha }) => [color, alpha]), [['#62d98a', 1]]);
  assert.deepEqual(paths.map(({ color, alpha }) => [color, alpha]), [['#e06c6c', 0.9], ['#000', 1]]);
});

test('saves nest, and a restore with nothing saved changes nothing', () => {
  const { ctx, texts } = motionRecorder(900, 486);
  ctx.restore();
  ctx.fillText('start', 0, 0);
  ctx.save(); ctx.globalAlpha = 0.5;
  ctx.save(); ctx.globalAlpha = 0.25; ctx.textAlign = 'center';
  ctx.fillText('deepest', 0, 0);
  ctx.restore();
  ctx.fillText('middle', 0, 0);
  ctx.restore();
  ctx.fillText('top', 0, 0);
  assert.deepEqual(texts.map(({ text, alpha, align }) => [text, alpha, align]), [['start', 1, undefined], ['deepest', 0.25, 'center'], ['middle', 0.5, undefined], ['top', 1, undefined]]);
});
