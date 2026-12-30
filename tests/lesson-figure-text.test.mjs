// Every lesson figure, every tenth of a second, in the widest face it can get:
// no text may reach past an edge of the drawing, and no two texts may be left
// on top of each other. The browser audit sees the start of each step and the
// finished picture; this one sees the frames in between as well, where a label
// that follows a moving line can run off the figure.
import test from 'node:test';
import assert from 'node:assert/strict';
import { auditAll, judgeFrame, recordingContext, lessonFigures, LASTING_SECONDS, WIDE_EM } from '../scripts/qa/lesson-text-frames.mjs';

const results = await auditAll();
const audited = results.filter((result) => !result.skipped && !result.failed);

test('the audit runs on every lesson figure, however the figure component is wired', () => {
  assert.deepEqual(results.filter((result) => result.failed).map((result) => `${result.slug}: ${result.failed}`), []);
  // lesson-figure.mjs renders the component a page renders and captures what it hands the player, so a lesson
  // whose component reads two fixtures, or one built another way, is audited like the rest: none is skipped.
  assert.deepEqual(results.filter((result) => result.skipped).map((result) => `${result.slug}: ${result.skipped}`), []);
  assert.ok(audited.length >= 218, `${audited.length} figures audited`);
  // Every input a figure replays is a whole run of its own, judged like the lesson's own input.
  for (const result of audited) {
    for (const [index, input] of result.inputs.entries()) {
      const name = index === 0 ? result.slug : `${result.slug} input ${index + 1}`;
      assert.ok(input.frames >= 200, `${name}: ${input.frames} frames`);
      assert.ok(input.duration >= 20 && input.duration <= 60, `${name}: ${input.duration} s`);
    }
  }
});

test('no lesson figure draws text past an edge of its drawing at any moment', () => {
  const clipped = audited.flatMap((result) => result.clipped.map((item) => `${result.slug} at ${item.at} s: ${item.what}`));
  assert.deepEqual(clipped, []);
});

test('no lesson figure leaves two texts on top of each other', () => {
  const lasting = audited.flatMap((result) => result.overlaps
    .filter((item) => item.seconds >= LASTING_SECONDS || item.resting)
    .map((item) => `${result.slug} from ${item.at} s for ${item.seconds} s: ${item.what}`));
  assert.deepEqual(lasting, []);
});

test('the recording context measures text the way the audit says it does', () => {
  const { ctx, texts } = recordingContext(900, 486);
  ctx.font = '10px ui-monospace, Menlo, monospace';
  ctx.fillText('abcde', 100, 50);
  assert.deepEqual([texts[0].left, texts[0].right], [100, 100 + 5 * 10 * WIDE_EM]);
  assert.ok(Math.abs(texts[0].top - 42.2) < 1e-9 && Math.abs(texts[0].bottom - 52.2) < 1e-9, 'an alphabetic baseline sits 0.78 em under the top');
  ctx.textAlign = 'right';
  ctx.fillText('abcde', 100, 50);
  assert.deepEqual([texts[1].left, texts[1].right], [70, 100]);
  ctx.textAlign = 'center';
  ctx.fillText('abcd', 100, 50, 12);
  assert.deepEqual([texts[2].left, texts[2].right], [94, 106], 'a maxWidth squeezes the text');
  ctx.textAlign = 'left';
  ctx.save();
  ctx.translate(200, 100);
  ctx.rotate(-Math.PI / 2);
  ctx.globalAlpha = 0.5;
  ctx.fillText('ab', 0, 0);
  ctx.restore();
  const turned = texts[3];
  assert.ok(Math.abs(turned.bottom - 100) < 1e-6 && Math.abs(turned.top - 88) < 1e-6, 'a text turned a quarter runs up the page');
  assert.equal(turned.alpha, 0.5);
  assert.equal(ctx.globalAlpha, 1, 'restore brings the state back');
  assert.equal(ctx.measureText('abc').width, 3 * 10 * WIDE_EM);
  assert.equal(ctx.measureText('\u23ce').width, 10, 'a sign from another font takes a full em');
});

test('judgeFrame flags what is clipped or covered, and nothing else', () => {
  const box = (text, left, top, width, alpha = 1) => ({ text, left, right: left + width, top, bottom: top + 10, alpha });
  assert.deepEqual(judgeFrame([box('inside', 10, 10, 60)], 900, 486), { clipped: [], overlaps: [] });
  assert.equal(judgeFrame([box('past the right edge', 860, 10, 60)], 900, 486).clipped.length, 1);
  assert.equal(judgeFrame([box('past the left edge', -4, 10, 60)], 900, 486).clipped.length, 1);
  assert.equal(judgeFrame([box('under the bottom', 10, 480, 60)], 900, 486).clipped.length, 1);
  assert.equal(judgeFrame([box('faint', 860, 10, 60, 0.2)], 900, 486).clipped.length, 0, 'a text that has nearly faded is not judged');
  assert.equal(judgeFrame([box('one', 10, 10, 60), box('two', 40, 12, 60)], 900, 486).overlaps.length, 1);
  assert.equal(judgeFrame([box('one', 10, 10, 60), box('two', 68, 10, 60)], 900, 486).overlaps.length, 0, 'a sliver is not an overlap');
  assert.equal(judgeFrame([box('one', 10, 10, 60), box('two', 10, 24, 60)], 900, 486).overlaps.length, 0, 'two lines are not an overlap');
  assert.equal(judgeFrame([box('same', 10, 10, 60), box('same', 10, 10, 60)], 900, 486).overlaps.length, 0, 'a text drawn twice in place');
  assert.equal(judgeFrame([box('one', 10, 10, 60, 0.5), box('two', 20, 10, 60)], 900, 486).overlaps.length, 0, 'a cross-fade is not an overlap');
});

test('every lesson with a figure is found, and a slug picks out its lesson', () => {
  const figures = lessonFigures();
  assert.ok(figures.length >= 218);
  assert.deepEqual(lessonFigures(['bm25-score-by-hand', 'stable-split-by-hash']).map((figure) => figure.slug), ['bm25-score-by-hand', 'stable-split-by-hash']);
});
