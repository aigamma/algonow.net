// The lesson animation must replay the real label building: its trace is
// compared with the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, encode, buildLabels, padBatch, fit, W, H } from '../scenarios/mask-prompt-tokens-in-labels/visuals/labelMaskModel.js';
import { DROP, PAD_SLIDE, FALL, TOKEN, X0, CELL_W, ROW0, ROW_PITCH, COLOR, COUNT_Y, COUNT_AT_X, COUNT_AT_Y } from '../scenarios/mask-prompt-tokens-in-labels/visuals/labelMaskModel.js';
import { near, motionRecorder, momentsOf } from './helpers/lesson-motion.mjs';

const read = (relative) => JSON.parse(fs.readFileSync(new URL(relative, import.meta.url), 'utf8'));
const data = read('../scenarios/mask-prompt-tokens-in-labels/python/fixtures/examples.json');
const expected = read('../scenarios/mask-prompt-tokens-in-labels/python/fixtures/expected-trace.json');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.equal(trace.trained, 20);
  assert.equal(trace.real, 33);
  assert.equal(trace.shipped.trained, 33);
  assert.deepEqual(trace.practice.rows.map((row) => row.dropped), [2, 0, 1]);
  const vocab = {};
  assert.deepEqual(encode('my password my', vocab), [2, 3, 2]);
  assert.throws(() => buildLabels({ prompt: 'thanks', completion: '' }, {}, 1, -100), /empty completion/);
  assert.deepEqual(padBatch([], 0, -100), []);
  assert.throws(() => fit([5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 1], [-100, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 1], 10, -100), /does not fit/);
  assert.deepEqual(fit([2, 3, 4, 1], [-100, -100, 4, 1], 3, -100), { ids: [3, 4, 1], labels: [-100, 4, 1] });
});

test('the timeline is a reading pace and complete: no beat under a second, under half a minute in all', () => {
  assert.ok(timeline.duration >= 22 && timeline.duration <= 40, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 1, `${beat.kind} lasts ${beat.duration} seconds`);
  for (const beat of timeline.beats.filter((b) => b.kind === 'example')) assert.ok(beat.duration >= 2.5 && beat.duration <= 3.5, 'a steady beat per example');
  assert.equal(timeline.beats.filter((beat) => beat.kind === 'example').length, 3);
  assert.deepEqual(kinds.filter((kind) => kind !== 'example'), ['intro', 'pad', 'count', 'shipped', 'outro', 'practice-intro', 'practice']);
});

test('captions state the measured counts, and the final scene holds the practice result', () => {
  const captions = timeline.beats.map((beat) => `${beat.caption} ${beat.captionLate || ''}`).join(' ');
  for (const phrase of ['pad is 0, end of sequence is 1, and -100 is the label the loss skips', 'every one of the 33 real tokens, the 13 prompt tokens included',
    'Example 1: "how do i reset my password" then "use the forgot password link". The 6 prompt tokens get the label -100; the 5 completion tokens and eos keep their ids as labels: 6 trained of 12',
    'Example 3: "cancel my plan"', '8 trained of 11', 'padded to its longest row, 12 positions', 'Trained tokens: 20 of 33 real tokens, 61 percent', 'The other 13 are prompt tokens',
    'every real token trained, 33 of 33', 'accepts at most 10 positions, and example 1 has 12', 'example 1 drops 2, example 2 drops 0, example 3 drops 1',
    'The batch pads to 10', 'trained count is still 20, now of 30 real tokens']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  const end = sceneAt(timeline, trace, timeline.duration);
  assert.equal(end.practiceAlpha, 1);
  assert.equal(end.trained, 20);
  assert.equal(end.real, 33);
  assert.deepEqual(end.rows.map((row) => row.dropped), [2, 0, 1]);
  assert.equal(end.rows[0].cells.filter((cell) => cell.dropped).length, 2);
  assert.equal(end.finished, true);
});

test('each example beat ends with its ids and labels shown and the running count including it', () => {
  for (const beat of timeline.beats.filter((b) => b.kind === 'example')) {
    const scene = sceneAt(timeline, trace, beat.start + beat.duration - 0.01);
    assert.equal(scene.rows[beat.index].idsAlpha, 1);
    assert.equal(scene.rows[beat.index].maskAlpha, 1);
    const shownRows = expected.examples.slice(0, beat.index + 1);
    assert.equal(scene.real, shownRows.reduce((sum, example) => sum + example.ids.length, 0));
    assert.equal(scene.trained, shownRows.reduce((sum, example) => sum + example.completion_tokens + 1, 0));
    assert.equal(scene.padAlpha, 0, 'no pads before the pad beat');
    const early = sceneAt(timeline, trace, beat.start + 0.5);
    assert.ok(early.rows[beat.index].idsAlpha > 0 && early.rows[beat.index].maskAlpha === 0, 'ids appear before the labels');
    if (beat.index + 1 < 3) assert.equal(early.rows[beat.index + 1].idsAlpha, 0, 'later rows wait');
  }
  const padded = sceneAt(timeline, trace, timeline.beats.find((b) => b.kind === 'pad').start + 2);
  assert.equal(padded.padAlpha, 1);
  assert.equal(padded.rows[1].cells.filter((cell) => cell.kind === 'pad').length, 2);
  assert.equal(padded.rows[2].cells.filter((cell) => cell.kind === 'pad').length, 1);
  const shippedBeat = timeline.beats.find((b) => b.kind === 'shipped');
  assert.equal(sceneAt(timeline, trace, shippedBeat.start + 1.5).shippedAlpha, 1);
  assert.equal(sceneAt(timeline, trace, shippedBeat.start + shippedBeat.duration + 0.5).shippedAlpha, 0, 'the shipped view reverts');
});

test('every sampled moment is consistent: rows only accumulate, counts bounded, captions present', () => {
  let trained = 0;
  for (let t = 0; t <= timeline.duration; t += 0.25) {
    const scene = sceneAt(timeline, trace, t);
    assert.ok(scene.caption.length > 20, `caption at ${t}`);
    assert.ok(scene.trained >= trained, `trained went backwards at ${t}`);
    trained = scene.trained;
    assert.ok(scene.trained <= 20 && scene.real <= 33);
    assert.equal(scene.rows.length, 3);
    for (const row of scene.rows) {
      assert.equal(row.cells.length, 12);
      assert.ok(row.idsAlpha >= 0 && row.idsAlpha <= 1 && row.maskAlpha >= 0 && row.maskAlpha <= 1);
    }
    for (const alpha of [scene.padAlpha, scene.shippedAlpha, scene.practiceAlpha, scene.countAlpha]) assert.ok(alpha >= 0 && alpha <= 1);
  }
});

test('drawScene runs against a bare 2D context at sampled moments', () => {
  const calls = new Set();
  const ctx = new Proxy({}, {
    get: (target, key) => (key === 'canvas' ? { width: W, height: H } : (...args) => { calls.add(String(key)); return undefined; }),
    set: () => true,
  });
  for (const t of [0, 1, 2, 3, 4.5, 6, 8, 10.5, 12, 13.5, 15, 17, 19, 21, 23, 24.5, 25.5, timeline.duration]) {
    drawScene(ctx, sceneAt(timeline, trace, t), trace);
  }
  for (const needed of ['fillRect', 'fillText', 'stroke', 'fill', 'beginPath', 'clip']) assert.ok(calls.has(needed), needed);
});

// ---------------------------------------------------------------- motion

// What is drawn at a moment. The figure draws its boxes with roundRect, which the shared recorder does not measure,
// so a rounded rectangle is recorded here as the rectangle that bounds it.
function drawnAt(seconds) {
  const out = motionRecorder(W, H);
  const ctx = new Proxy(out.ctx, {
    get: (target, key) => (key === 'roundRect' ? (x, y, w, h) => target.rect(x, y, w, h) : target[key]),
    set: (target, key, value) => { target[key] = value; return true; },
  });
  drawScene(ctx, sceneAt(timeline, trace, seconds), trace);
  return out;
}
const rowTop = (index) => ROW0 + index * ROW_PITCH;
const cellX = (position) => X0 + position * CELL_W;
const boxesOf = (drawn) => drawn.paths.filter((path) => path.kind === 'fill' && near(path.box[2] - path.box[0], CELL_W - 4))
  .map((path) => ({ x: path.box[0], y: path.box[1], color: path.color, alpha: path.alpha }));
const idBox = (drawn, row, at) => boxesOf(drawn).find((box) => box.color === COLOR.panel && near(box.x, at + 2, 1e-6) && box.y > rowTop(row) - 20 && box.y < rowTop(row) + 40);
const textAt = (drawn, text, x, font) => drawn.texts.filter((item) => item.text === text && near(item.x, x, 1e-6) && item.alpha > 0 && (!font || item.font.startsWith(font)));
const down = (values, what) => values.forEach((value, step) => step === 0 || assert.ok(value >= values[step - 1] - 1e-9, `${what} only goes down`));

test('the cells drop into their places, row after row, and while the intro states what shipped the count reads 33 of 33', () => {
  const firsts = [];
  expected.examples.forEach((example, row) => {
    let first = Infinity;
    example.ids.forEach((id, position) => {
      const heights = [];
      for (const t of momentsOf(timeline, 'intro', 0.02)) {
        const drawn = drawnAt(t);
        const box = idBox(drawn, row, cellX(position));
        if (!box) continue;
        assert.ok(box.y <= rowTop(row) + 12 + 1e-9 && box.y >= rowTop(row) + 12 - DROP - 1e-9, `ex ${row + 1} cell ${position + 1} drops from just above its place`);
        assert.ok(drawn.texts.some((item) => near(item.x, cellX(position) + CELL_W / 2) && near(item.y, box.y - 6) && item.alpha > 0), 'its word comes with it');
        heights.push(box.y);
        first = Math.min(first, t);
      }
      down(heights, 'a cell');
      assert.ok(new Set(heights.map((y) => y.toFixed(2))).size >= 5 && near(heights[heights.length - 1], rowTop(row) + 12), `ex ${row + 1} cell ${position + 1} is seen dropping, and rests`);
    });
    firsts.push(first);
  });
  firsts.forEach((moment, row) => row === 0 || assert.ok(moment > firsts[row - 1], 'row after row'));
  for (const t of momentsOf(timeline, 'intro', 0.05)) {
    const count = drawnAt(t).texts.find((item) => item.text.startsWith('trained '));
    assert.ok(['trained 0 of 0 real tokens', `trained ${trace.shipped.trained} of ${trace.real} real tokens`].includes(count.text), `the count reads ${count.text} at ${t.toFixed(2)}`);
  }
  assert.ok(drawnAt(timeline.beats[0].duration - 0.01).texts.some((item) => item.text === 'trained 33 of 33 real tokens'));
});

test('in its beat each id comes down out of its word, left to right; then each completion id is copied down into its label, and -100 drops into each prompt label', () => {
  for (const beat of timeline.beats.filter((item) => item.kind === 'example')) {
    const row = beat.index;
    const example = expected.examples[row];
    const top = rowTop(row);
    const ids = example.ids.map(() => []);
    const labels = example.ids.map(() => []);
    const firsts = example.ids.map(() => Infinity);
    for (const t of momentsOf(timeline, 'example', 0.02).map((moment) => moment - timeline.beats.find((item) => item.kind === 'example').start + beat.start)) {
      const drawn = drawnAt(t);
      example.ids.forEach((id, position) => {
        const x = cellX(position) + CELL_W / 2;
        const idText = textAt(drawn, String(id), x, '12px').find((item) => item.y >= top + 6 - 1e-9 && item.y <= top + 28 + 1e-9);
        if (idText) { ids[position].push(idText.y); firsts[position] = Math.min(firsts[position], t); }
        const prompt = example.labels[position] === trace.ignore;
        const label = textAt(drawn, String(example.labels[position]), x, '11px').find((item) => item.y >= top + (prompt ? 66 - DROP : 28) - 1e-9 && item.y <= top + 66 + 1e-9);
        if (label) {
          assert.ok(idText && near(idText.y, top + 28), `the label of cell ${position + 1} comes only once its id is in its box`);
          labels[position].push(label.y);
        }
      });
      for (let later = row + 1; later < 3; later += 1) {
        expected.examples[later].ids.forEach((id, position) => assert.equal(textAt(drawn, String(id), cellX(position) + CELL_W / 2, '12px').filter((item) => item.y > rowTop(later) && item.y < rowTop(later) + 40).length, 0, 'later rows wait'));
      }
    }
    ids.forEach((seen, position) => {
      down(seen, `ex ${row + 1}: id ${position + 1}`);
      assert.ok(new Set(seen.map((y) => y.toFixed(2))).size >= 5 && near(seen[0], top + 6, 4) && near(seen[seen.length - 1], top + 28), `ex ${row + 1}: id ${position + 1} is seen coming down out of its word, and rests in its box`);
      if (position > 0) assert.ok(firsts[position] > firsts[position - 1], 'left to right');
    });
    labels.forEach((seen, position) => {
      const prompt = example.labels[position] === trace.ignore;
      down(seen, `ex ${row + 1}: label ${position + 1}`);
      assert.ok(new Set(seen.map((y) => y.toFixed(2))).size >= 5 && near(seen[seen.length - 1], top + 66), `ex ${row + 1}: label ${position + 1} is seen arriving, and rests`);
      if (!prompt) assert.ok(seen[0] < top + 40, 'a trained label is copied down from the id box');
    });
    const end = drawnAt(beat.start + beat.duration - 0.01);
    example.ids.forEach((id, position) => {
      const box = boxesOf(end).find((item) => near(item.x, cellX(position) + 2) && near(item.y, top + 50));
      const kind = example.labels[position] === trace.ignore ? COLOR.panel : (id === trace.eos ? COLOR.green : COLOR.blue);
      assert.equal(box.color, kind, `ex ${row + 1}: label box ${position + 1} is grey for a prompt token, blue for a completion token, green for eos`);
    });
  }
});

test('the pads slide in from the right, and the mask digits drop in, left to right, under every row', () => {
  const pads = [];
  trace.batch.forEach((row, index) => row.mask.forEach((bit, position) => { if (!bit) pads.push({ index, position, seen: [] }); }));
  const digits = trace.batch.map((row) => row.mask.map(() => []));
  const firsts = trace.batch.map((row) => row.mask.map(() => Infinity));
  for (const t of momentsOf(timeline, 'pad', 0.02)) {
    const drawn = drawnAt(t);
    for (const pad of pads) {
      const box = boxesOf(drawn).find((item) => item.color === COLOR.panel && near(item.y, rowTop(pad.index) + 12) && item.x >= cellX(pad.position) + 2 - 1e-9 && item.x <= cellX(pad.position) + 2 + PAD_SLIDE + 1e-9);
      if (box) pad.seen.push(box.x);
    }
    trace.batch.forEach((row, index) => row.mask.forEach((bit, position) => {
      const digit = textAt(drawn, String(bit), cellX(position) + CELL_W / 2).find((item) => item.y >= rowTop(index) + 98 - DROP - 1e-9 && item.y <= rowTop(index) + 98 + 1e-9);
      if (digit) { digits[index][position].push(digit.y); firsts[index][position] = Math.min(firsts[index][position], t); }
    }));
  }
  assert.equal(pads.length, 3, 'two pads in ex 2, one in ex 3');
  for (const pad of pads) {
    pad.seen.forEach((x, step) => step === 0 || assert.ok(x <= pad.seen[step - 1] + 1e-9, 'a pad only slides left'));
    assert.ok(new Set(pad.seen.map((x) => x.toFixed(1))).size >= 5 && near(pad.seen[pad.seen.length - 1], cellX(pad.position) + 2), `the pad at ex ${pad.index + 1} position ${pad.position + 1} is seen sliding in, and rests`);
  }
  digits.forEach((row, index) => row.forEach((seen, position) => {
    down(seen, 'a mask digit');
    assert.ok(new Set(seen.map((y) => y.toFixed(2))).size >= 5 && near(seen[seen.length - 1], rowTop(index) + 98), `mask digit ${position + 1} of ex ${index + 1} is seen dropping, and rests`);
    if (position > 0) assert.ok(firsts[index][position] > firsts[index][position - 1], 'left to right');
  }));
});

test('in the count each of the 20 trained labels sends a token to the count of trained tokens, and no prompt or pad does', () => {
  const sent = new Map();
  const target = [COUNT_AT_X, COUNT_AT_Y];
  for (const t of momentsOf(timeline, 'count', 0.02)) {
    const drawn = drawnAt(t);
    assert.ok(drawn.texts.some((item) => item.text === 'trained 20 of 33 real tokens' && near(item.y, COUNT_Y)), 'the count reads 20 of 33');
    const tokens = drawn.rects.filter((rect) => rect.w === TOKEN && rect.h === TOKEN && (rect.color === COLOR.blue || rect.color === COLOR.green));
    for (const token of tokens) {
      const at = [token.x + TOKEN / 2, token.y + TOKEN / 2];
      let owner = null;
      trace.batch.forEach((row, index) => row.labels.forEach((label, position) => {
        const from = [cellX(position) + CELL_W / 2, rowTop(index) + 62];
        const p = (at[0] - from[0]) / (target[0] - from[0]);
        if (p >= -1e-9 && p <= 1 + 1e-9 && near(at[1], from[1] + (target[1] - from[1]) * p, 1e-6)) owner = { index, position, label };
      }));
      assert.ok(owner, `every token is on its way from a label box to the count, at ${t.toFixed(2)}`);
      assert.ok(owner.label !== trace.ignore, 'only a trained label sends one');
      assert.equal(token.color, owner.label === trace.eos ? COLOR.green : COLOR.blue, 'in the color of its label');
      const key = `${owner.index}:${owner.position}`;
      if (!sent.has(key)) sent.set(key, new Set());
      sent.get(key).add(at[0].toFixed(1));
    }
  }
  assert.equal(sent.size, 20, 'all 20 trained labels send a token');
  for (const [key, seen] of sent) assert.ok(seen.size >= 5, `the token of ${key} is seen on its way`);
});

test('what shipped carries each prompt id down into its label and back up, and the count reads 33 of 33 while the prompt is red', () => {
  const paths = new Map();
  for (const t of momentsOf(timeline, 'shipped', 0.02)) {
    const drawn = drawnAt(t);
    const reds = boxesOf(drawn).filter((box) => box.color === COLOR.red);
    if (reds.some((box) => box.alpha > 0.55)) assert.ok(drawn.texts.some((item) => item.text === 'trained 33 of 33 real tokens'), 'the total jumps to 33 of 33');
    expected.examples.forEach((example, index) => example.labels.forEach((label, position) => {
      if (label !== trace.ignore) return;
      const top = rowTop(index);
      const x = cellX(position) + CELL_W / 2;
      const copy = textAt(drawn, String(example.ids[position]), x, '11px').filter((item) => item.y > top + 28 + 1e-9 && item.y < top + 66 - 1e-9);
      const inBox = textAt(drawn, String(example.ids[position]), x, '11px').filter((item) => near(item.y, top + 66));
      const ignored = textAt(drawn, String(trace.ignore), x, '11px').filter((item) => near(item.y, top + 66));
      assert.ok(copy.length <= 1);
      assert.equal(inBox.length + ignored.length, 1, 'the label box shows either the id or -100');
      if (copy.length) assert.equal(ignored.length, 1, 'while the copy is on its way the label is still -100');
      const key = `${index}:${position}`;
      if (!paths.has(key)) paths.set(key, []);
      paths.get(key).push(copy.length ? copy[0].y : (inBox.length ? top + 66 : top + 28));
    }));
  }
  assert.equal(paths.size, 13, 'all 13 prompt labels');
  for (const [key, seen] of paths) {
    const deepest = seen.indexOf(Math.max(...seen));
    down(seen.slice(0, deepest + 1), `the copy of ${key} on its way down`);
    seen.slice(deepest).forEach((y, step, list) => step === 0 || assert.ok(y <= list[step - 1] + 1e-9, `the copy of ${key} on its way back up`));
    const [row] = key.split(':').map(Number);
    assert.ok(near(seen[deepest], rowTop(row) + 66) && near(seen[seen.length - 1], rowTop(row) + 28), `${key} lands in the label box and returns`);
    assert.ok(new Set(seen.slice(0, deepest).map((y) => y.toFixed(1))).size >= 4 && new Set(seen.slice(deepest).map((y) => y.toFixed(1))).size >= 4, `${key} is seen both ways`);
  }
});

test('in the practice the dropped boxes fall away while the rest slide left together, and the practice line drops in', () => {
  const fell = [];
  trace.practice.rows.forEach((row, index) => { for (let position = 0; position < row.dropped; position += 1) fell.push({ index, position, seen: [] }); });
  const slides = trace.practice.rows.map(() => []);
  const line = [];
  for (const t of momentsOf(timeline, 'practice', 0.02)) {
    const drawn = drawnAt(t);
    for (const cell of fell) {
      // a falling box is fading; a kept box sliding past the same place is drawn solid
      const box = boxesOf(drawn).find((item) => item.color === COLOR.panel && item.alpha < 1 - 1e-9 && near(item.x, cellX(cell.position) + 2) && item.y >= rowTop(cell.index) + 12 - 1e-9 && item.y <= rowTop(cell.index) + 12 + FALL + 1e-9);
      if (box) cell.seen.push([box.y, box.alpha]);
    }
    trace.practice.rows.forEach((row, index) => {
      // How far the row has slid, read from its eos, the one id 1 of the row; every kept box stands that far left.
      const example = expected.examples[index];
      const eos = example.ids.length - 1;
      const mark = drawn.texts.find((item) => item.text === String(trace.eos) && item.font.startsWith('12px') && near(item.y, rowTop(index) + 28) && item.x <= cellX(eos) + CELL_W / 2 + 1e-9 && item.x >= cellX(eos - row.dropped) + CELL_W / 2 - 1e-9);
      const slide = (cellX(eos) + CELL_W / 2 - mark.x) / CELL_W;
      for (let position = row.dropped; position < example.ids.length; position += 1) {
        assert.ok(boxesOf(drawn).some((item) => item.color === COLOR.panel && item.alpha === 1 && near(item.y, rowTop(index) + 12) && near(item.x, cellX(position - slide) + 2, 1e-6)), `ex ${index + 1}: kept box ${position + 1} slides with its row`);
      }
      slides[index].push(slide);
    });
    const practice = drawn.texts.find((item) => item.text.startsWith('practice: at most') && item.alpha > 0);
    if (practice) line.push(practice.y);
  }
  assert.equal(fell.length, 3, 'two boxes of ex 1 and one of ex 3');
  for (const cell of fell) {
    cell.seen.forEach(([y, alpha], step) => step === 0 || assert.ok(y >= cell.seen[step - 1][0] - 1e-9 && alpha <= cell.seen[step - 1][1] + 1e-9, 'a dropped box only falls, fading'));
    assert.ok(new Set(cell.seen.map(([y]) => y.toFixed(1))).size >= 5, `ex ${cell.index + 1} box ${cell.position + 1} is seen falling away`);
  }
  slides.forEach((seen, index) => {
    const { dropped } = trace.practice.rows[index];
    seen.forEach((value, step) => step === 0 || assert.ok(value >= seen[step - 1] - 1e-9, 'a row only slides left'));
    assert.ok(near(seen[seen.length - 1], dropped, 1e-6), `ex ${index + 1} slides left by the ${dropped} boxes it dropped`);
    if (dropped) assert.ok(new Set(seen.map((value) => value.toFixed(2))).size >= 5, 'seen sliding');
  });
  down(line, 'the practice line');
  assert.ok(new Set(line.map((y) => y.toFixed(2))).size >= 5 && near(line[line.length - 1], COUNT_Y), 'the practice line is seen dropping, and rests');
});
