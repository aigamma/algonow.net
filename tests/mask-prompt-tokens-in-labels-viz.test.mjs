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

// ------------------------------------------------------------------ further inputs
// After each rest the figure labels two further batches, each traced by the Python solution in alternate-traces.json:
// three order questions under a maximum of eight positions, where every row drops prompt tokens, then three sign-in
// questions under a maximum of nine, where only the twelve-position third row drops and the first keeps a pad in the
// practice. Each must replay its stored trace; its captions must state its own counts; its cells, ids, labels, pads,
// mask digits, tokens and copies must move as the lesson's do, at its own rows and positions; and every text must
// stay on the canvas and apart from the others.
const alternateTraces = read('../scenarios/mask-prompt-tokens-in-labels/python/fixtures/alternate-traces.json');
const alternates = read('../scenarios/mask-prompt-tokens-in-labels/python/fixtures/alternate-inputs.json').map((input, index) => {
  const own = buildTrace(input);
  return { label: `input ${index + 2}`, data: input, stored: alternateTraces[index], trace: own, timeline: buildTimeline(own) };
});
const lessonRun = { label: 'the lesson', data, trace, timeline };
// As drawnAt, for any input.
const drawnFor = (run, seconds) => {
  const out = motionRecorder(W, H);
  const ctx = new Proxy(out.ctx, {
    get: (target, key) => (key === 'roundRect' ? (x, y, w, h) => target.rect(x, y, w, h) : target[key]),
    set: (target, key, value) => { target[key] = value; return true; },
  });
  drawScene(ctx, sceneAt(run.timeline, run.trace, seconds), run.trace);
  return out;
};
const beatOf = (run, kind) => run.timeline.beats.find((beat) => beat.kind === kind);
const momentsIn = (beat, every = 0.02) => {
  const list = [];
  for (let local = 0; local <= beat.duration + 1e-9; local += every) list.push(beat.start + Math.min(local, beat.duration - 1e-6));
  return list;
};
const shownWord = (word) => (word.length > 8 ? `${word.slice(0, 7)}…` : word);
const wordsOfText = (text) => text.split(' ').length;
// Every caption of every input, the lesson's first, as the figure states them.
const CAPTIONS = [
  [
    ["3 training examples, each a customer prompt and the assistant's completion. The stand-in tokenizer gives each new word the next id; pad is 0, end of sequence is 1, and -100 is the label the loss skips.", "What shipped: labels equal to the input ids, so the loss counted every one of the 33 real tokens, the 13 prompt tokens included. The model was trained to write customer questions."],
    ["Example 1: \"how do i reset my password\" then \"use the forgot password link\". The 6 prompt tokens get the label -100; the 5 completion tokens and eos keep their ids as labels: 6 trained of 12.", null],
    ["Example 2: \"where is my invoice\" then \"open billing and choose invoices\". The 4 prompt tokens get the label -100; the 5 completion tokens and eos keep their ids as labels: 6 trained of 10.", null],
    ["Example 3: \"cancel my plan\" then \"go to billing and choose cancel plan\". The 3 prompt tokens get the label -100; the 7 completion tokens and eos keep their ids as labels: 8 trained of 11.", null],
    ["The batch is padded to its longest row, 12 positions: pad ids of 0 on the right, labels of -100 under them, and an attention mask of 1 for a real token and 0 for a pad.", null],
    ["Trained tokens: 20 of 33 real tokens, 61 percent. The other 13 are prompt tokens the model reads but is never asked to predict.", null],
    ["What shipped, on the same batch: every real token trained, 33 of 33. The 13 prompt tokens pulled the loss down just as well as the answers did, and the model learned to produce questions.", null],
    ["Two lists of the same length, ids and labels, with -100 over every prompt position and over every pad: the loss sees only the 17 answer tokens and the 3 end-of-sequence tokens that teach the model to stop.", null],
    ["Practice variation: the trainer accepts at most 10 positions, and example 1 has 12. Rows that are too long lose prompt tokens from the left.", null],
    ["A negative slice keeps the last 10 positions of ids and labels alike: example 1 drops 2, example 2 drops 0, example 3 drops 1. The batch pads to 10, every completion and eos is intact, and the trained count is still 20, now of 30 real tokens.", null]],
  [
    ["3 training examples, each a customer prompt and the assistant's completion. The stand-in tokenizer gives each new word the next id; pad is 0, end of sequence is 1, and -100 is the label the loss skips.", "What shipped: labels equal to the input ids, so the loss counted every one of the 30 real tokens, the 11 prompt tokens included. The model was trained to write customer questions."],
    ["Example 1: \"track my order\" then \"open orders and choose track\". The 3 prompt tokens get the label -100; the 5 completion tokens and eos keep their ids as labels: 6 trained of 9.", null],
    ["Example 2: \"my order arrived broken\" then \"start a return from your orders\". The 4 prompt tokens get the label -100; the 6 completion tokens and eos keep their ids as labels: 7 trained of 11.", null],
    ["Example 3: \"change my delivery address\" then \"edit it under account settings\". The 4 prompt tokens get the label -100; the 5 completion tokens and eos keep their ids as labels: 6 trained of 10.", null],
    ["The batch is padded to its longest row, 11 positions: pad ids of 0 on the right, labels of -100 under them, and an attention mask of 1 for a real token and 0 for a pad.", null],
    ["Trained tokens: 19 of 30 real tokens, 63 percent. The other 11 are prompt tokens the model reads but is never asked to predict.", null],
    ["What shipped, on the same batch: every real token trained, 30 of 30. The 11 prompt tokens pulled the loss down just as well as the answers did, and the model learned to produce questions.", null],
    ["Two lists of the same length, ids and labels, with -100 over every prompt position and over every pad: the loss sees only the 16 answer tokens and the 3 end-of-sequence tokens that teach the model to stop.", null],
    ["Practice variation: the trainer accepts at most 8 positions, and example 2 has 11. Rows that are too long lose prompt tokens from the left.", null],
    ["A negative slice keeps the last 8 positions of ids and labels alike: example 1 drops 1, example 2 drops 3, example 3 drops 2. The batch pads to 8, every completion and eos is intact, and the trained count is still 19, now of 24 real tokens.", null]],
  [
    ["3 training examples, each a customer prompt and the assistant's completion. The stand-in tokenizer gives each new word the next id; pad is 0, end of sequence is 1, and -100 is the label the loss skips.", "What shipped: labels equal to the input ids, so the loss counted every one of the 29 real tokens, the 13 prompt tokens included. The model was trained to write customer questions."],
    ["Example 1: \"reset my password\" then \"use the reset link\". The 3 prompt tokens get the label -100; the 4 completion tokens and eos keep their ids as labels: 5 trained of 8.", null],
    ["Example 2: \"i forgot my username\" then \"check your welcome email\". The 4 prompt tokens get the label -100; the 4 completion tokens and eos keep their ids as labels: 5 trained of 9.", null],
    ["Example 3: \"why was my card declined today\" then \"your bank flagged the charge\". The 6 prompt tokens get the label -100; the 5 completion tokens and eos keep their ids as labels: 6 trained of 12.", null],
    ["The batch is padded to its longest row, 12 positions: pad ids of 0 on the right, labels of -100 under them, and an attention mask of 1 for a real token and 0 for a pad.", null],
    ["Trained tokens: 16 of 29 real tokens, 55 percent. The other 13 are prompt tokens the model reads but is never asked to predict.", null],
    ["What shipped, on the same batch: every real token trained, 29 of 29. The 13 prompt tokens pulled the loss down just as well as the answers did, and the model learned to produce questions.", null],
    ["Two lists of the same length, ids and labels, with -100 over every prompt position and over every pad: the loss sees only the 13 answer tokens and the 3 end-of-sequence tokens that teach the model to stop.", null],
    ["Practice variation: the trainer accepts at most 9 positions, and example 3 has 12. Rows that are too long lose prompt tokens from the left.", null],
    ["A negative slice keeps the last 9 positions of ids and labels alike: example 1 drops 0, example 2 drops 0, example 3 drops 3. The batch pads to 9, every completion and eos is intact, and the trained count is still 16, now of 26 real tokens.", null]],
];
// The lesson's own captions as published before the further inputs.
const PUBLISHED = [
    ["3 training examples, each a customer prompt and the assistant's completion. The stand-in tokenizer gives each new word the next id; pad is 0, end of sequence is 1, and -100 is the label the loss skips.", "What shipped: labels equal to the input ids, so the loss counted every one of the 33 real tokens, the 13 prompt tokens included. The model was trained to write customer questions."],
    ["Example 1: \"how do i reset my password\" then \"use the forgot password link\". The 6 prompt tokens get the label -100; the 5 completion tokens and eos keep their ids as labels: 6 trained of 12.", null],
    ["Example 2: \"where is my invoice\" then \"open billing and choose invoices\". The 4 prompt tokens get the label -100; the 5 completion tokens and eos keep their ids as labels: 6 trained of 10.", null],
    ["Example 3: \"cancel my plan\" then \"go to billing and choose cancel plan\". The 3 prompt tokens get the label -100; the 7 completion tokens and eos keep their ids as labels: 8 trained of 11.", null],
    ["The batch is padded to its longest row, 12 positions: pad ids of 0 on the right, labels of -100 under them, and an attention mask of 1 for a real token and 0 for a pad.", null],
    ["Trained tokens: 20 of 33 real tokens, 61 percent. The other 13 are prompt tokens the model reads but is never asked to predict.", null],
    ["What shipped, on the same batch: every real token trained, 33 of 33. The 13 prompt tokens pulled the loss down just as well as the answers did, and the model learned to produce questions.", null],
    ["Two lists of the same length, ids and labels, with -100 over every prompt position and over every pad: the loss sees only the 20 answer tokens and the 3 end-of-sequence tokens that teach the model to stop.", null],
    ["Practice variation: the trainer accepts at most 10 positions, and example 1 has 12. Rows that are too long lose prompt tokens from the left.", null],
    ["A negative slice keeps the last 10 positions of ids and labels alike: example 1 drops 2, example 2 drops 0, example 3 drops 1. The batch pads to 10, every completion and eos is intact, and the trained count is still 20, now of 30 real tokens.", null]];

test('the further inputs replay what the Python solution does, and their captions state their own counts', () => {
  assert.equal(alternates.length, 2);
  for (const run of alternates) {
    assert.deepEqual(run.trace, run.stored, `${run.label} replays its stored trace`);
    assert.deepEqual(run.timeline.beats.map((beat) => [beat.kind, beat.duration]), timeline.beats.map((beat) => [beat.kind, beat.duration]), `${run.label}: the lesson's steps at the lesson's pace`);
  }
  assert.deepEqual([lessonRun, ...alternates].map((run) => run.timeline.beats.map((beat) => [beat.caption, beat.captionLate ?? null])), CAPTIONS);
  // The lesson's own captions are those it published, but for the outro, which counted the three end-of-sequence
  // tokens twice: 20 is the trained count, the 17 answer tokens and the 3 eos together.
  timeline.beats.forEach((beat, k) => {
    const now = [beat.caption, beat.captionLate ?? null];
    if (beat.kind === 'outro') {
      assert.ok(PUBLISHED[k][0].includes('only the 20 answer tokens and the 3 end-of-sequence tokens'));
      assert.deepEqual(now, [PUBLISHED[k][0].replace('only the 20 answer tokens', 'only the 17 answer tokens'), null]);
    } else assert.deepEqual(now, PUBLISHED[k], `the lesson's ${beat.kind} caption as published`);
  });
  // Every count the captions state, worked out here from the examples' words alone.
  for (const run of [lessonRun, ...alternates]) {
    const examples = run.data.examples;
    const lengths = examples.map((example) => wordsOfText(example.prompt) + wordsOfText(example.completion) + 1);
    const prompts = examples.reduce((sum, example) => sum + wordsOfText(example.prompt), 0);
    const answers = examples.reduce((sum, example) => sum + wordsOfText(example.completion), 0);
    const real = lengths.reduce((a, b) => a + b, 0);
    const trained = answers + examples.length;
    const longest = Math.max(...lengths);
    const kept = lengths.map((length) => Math.min(length, run.data.max_len));
    const text = run.timeline.beats.map((beat) => `${beat.caption} ${beat.captionLate || ''}`).join(' ');
    const phrases = [
      `the loss counted every one of the ${real} real tokens, the ${prompts} prompt tokens included`,
      ...examples.map((example, k) => `Example ${k + 1}: "${example.prompt}" then "${example.completion}". The ${wordsOfText(example.prompt)} prompt tokens get the label -100; the ${wordsOfText(example.completion)} completion tokens and eos keep their ids as labels: ${wordsOfText(example.completion) + 1} trained of ${lengths[k]}.`),
      `padded to its longest row, ${longest} positions`,
      `Trained tokens: ${trained} of ${real} real tokens, ${Math.round((100 * trained) / real)} percent. The other ${real - trained} are prompt tokens`,
      `every real token trained, ${real} of ${real}. The ${prompts} prompt tokens pulled the loss down`,
      `the loss sees only the ${answers} answer tokens and the ${examples.length} end-of-sequence tokens`,
      `accepts at most ${run.data.max_len} positions, and example ${lengths.indexOf(longest) + 1} has ${longest}.`,
      `${lengths.map((length, k) => `example ${k + 1} drops ${length - kept[k]}`).join(', ')}. The batch pads to ${Math.max(...kept)}, every completion and eos is intact, and the trained count is still ${trained}, now of ${kept.reduce((a, b) => a + b, 0)} real tokens.`,
    ];
    for (const phrase of phrases) assert.ok(text.includes(phrase), `${run.label}: ${phrase}`);
  }
  assert.deepEqual(alternates.map(({ trace: t }) => [t.trained, t.real, t.longest, t.practice.max_len, t.practice.longest, t.practice.real]), [[19, 30, 11, 8, 8, 24], [16, 29, 12, 9, 9, 26]]);
});

test('each further input: its cells drop into their places, row after row, each with its word, and while the intro states what shipped the count reads all its real tokens', () => {
  for (const run of alternates) {
    const intro = beatOf(run, 'intro');
    const firsts = [];
    run.trace.examples.forEach((example, row) => {
      let first = Infinity;
      example.ids.forEach((id, position) => {
        const heights = [];
        for (const t of momentsIn(intro)) {
          const drawn = drawnFor(run, t);
          const box = idBox(drawn, row, cellX(position));
          if (!box) continue;
          assert.ok(box.y <= rowTop(row) + 12 + 1e-9 && box.y >= rowTop(row) + 12 - DROP - 1e-9, `${run.label}: ex ${row + 1} cell ${position + 1} drops from just above its place`);
          assert.ok(drawn.texts.some((item) => item.text === shownWord(example.words[position]) && near(item.x, cellX(position) + CELL_W / 2) && near(item.y, box.y - 6) && item.alpha > 0), `${run.label}: its word, ${example.words[position]}, comes with it`);
          heights.push(box.y);
          first = Math.min(first, t);
        }
        down(heights, 'a cell');
        assert.ok(new Set(heights.map((y) => y.toFixed(2))).size >= 5 && near(heights[heights.length - 1], rowTop(row) + 12), `${run.label}: ex ${row + 1} cell ${position + 1} is seen dropping, and rests`);
      });
      firsts.push(first);
    });
    firsts.forEach((moment, row) => row === 0 || assert.ok(moment > firsts[row - 1], 'row after row'));
    const all = `trained ${run.trace.real} of ${run.trace.real} real tokens`;
    for (const t of momentsIn(intro, 0.05)) {
      const count = drawnFor(run, t).texts.find((item) => item.text.startsWith('trained '));
      assert.ok(['trained 0 of 0 real tokens', all].includes(count.text), `${run.label}: the count reads ${count.text} at ${t.toFixed(2)}`);
    }
    assert.ok(drawnFor(run, intro.duration - 0.01).texts.some((item) => item.text === all));
  }
});

test('each further input: in its beat each id comes down out of its word, left to right; then each completion id is copied down into its label, -100 drops into each prompt label, and each label box takes its colour', () => {
  for (const run of alternates) {
    for (const beat of run.timeline.beats.filter((item) => item.kind === 'example')) {
      const row = beat.index;
      const example = run.trace.examples[row];
      const top = rowTop(row);
      const ids = example.ids.map(() => []);
      const labels = example.ids.map(() => []);
      const firsts = example.ids.map(() => Infinity);
      for (const t of momentsIn(beat)) {
        const drawn = drawnFor(run, t);
        example.ids.forEach((id, position) => {
          const x = cellX(position) + CELL_W / 2;
          const idText = textAt(drawn, String(id), x, '12px').find((item) => item.y >= top + 6 - 1e-9 && item.y <= top + 28 + 1e-9);
          if (idText) { ids[position].push(idText.y); firsts[position] = Math.min(firsts[position], t); }
          const prompt = example.labels[position] === run.trace.ignore;
          const label = textAt(drawn, String(example.labels[position]), x, '11px').find((item) => item.y >= top + (prompt ? 66 - DROP : 28) - 1e-9 && item.y <= top + 66 + 1e-9);
          if (label) {
            assert.ok(idText && near(idText.y, top + 28), `${run.label}: the label of cell ${position + 1} comes only once its id is in its box`);
            labels[position].push(label.y);
          }
        });
        for (let later = row + 1; later < 3; later += 1) {
          run.trace.examples[later].ids.forEach((id, position) => assert.equal(textAt(drawn, String(id), cellX(position) + CELL_W / 2, '12px').filter((item) => item.y > rowTop(later) && item.y < rowTop(later) + 40).length, 0, 'later rows wait'));
        }
      }
      ids.forEach((seen, position) => {
        down(seen, `${run.label}, ex ${row + 1}: id ${position + 1}`);
        assert.ok(new Set(seen.map((y) => y.toFixed(2))).size >= 5 && near(seen[0], top + 6, 4) && near(seen[seen.length - 1], top + 28), `${run.label}, ex ${row + 1}: id ${position + 1} is seen coming down out of its word, and rests in its box`);
        if (position > 0) assert.ok(firsts[position] > firsts[position - 1], 'left to right');
      });
      labels.forEach((seen, position) => {
        const prompt = example.labels[position] === run.trace.ignore;
        down(seen, `${run.label}, ex ${row + 1}: label ${position + 1}`);
        assert.ok(new Set(seen.map((y) => y.toFixed(2))).size >= 5 && near(seen[seen.length - 1], top + 66), `${run.label}, ex ${row + 1}: label ${position + 1} is seen arriving, and rests`);
        if (!prompt) assert.ok(seen[0] < top + 40, 'a trained label is copied down from the id box');
      });
      const end = drawnFor(run, beat.start + beat.duration - 0.01);
      example.ids.forEach((id, position) => {
        const box = boxesOf(end).find((item) => near(item.x, cellX(position) + 2) && near(item.y, top + 50));
        const kind = example.labels[position] === run.trace.ignore ? COLOR.panel : (id === run.trace.eos ? COLOR.green : COLOR.blue);
        assert.equal(box.color, kind, `${run.label}, ex ${row + 1}: label box ${position + 1} is grey for a prompt token, blue for a completion token, green for eos`);
      });
    }
  }
});

test('each further input: its pads slide in from the right, and the mask digits drop in, left to right, under every row', () => {
  const padCounts = [];
  for (const run of alternates) {
    const pads = [];
    run.trace.batch.forEach((row, index) => row.mask.forEach((bit, position) => { if (!bit) pads.push({ index, position, seen: [] }); }));
    const digits = run.trace.batch.map((row) => row.mask.map(() => []));
    const firsts = run.trace.batch.map((row) => row.mask.map(() => Infinity));
    for (const t of momentsIn(beatOf(run, 'pad'))) {
      const drawn = drawnFor(run, t);
      for (const pad of pads) {
        const box = boxesOf(drawn).find((item) => item.color === COLOR.panel && near(item.y, rowTop(pad.index) + 12) && item.x >= cellX(pad.position) + 2 - 1e-9 && item.x <= cellX(pad.position) + 2 + PAD_SLIDE + 1e-9);
        if (box) pad.seen.push(box.x);
      }
      run.trace.batch.forEach((row, index) => row.mask.forEach((bit, position) => {
        const digit = textAt(drawn, String(bit), cellX(position) + CELL_W / 2).find((item) => item.y >= rowTop(index) + 98 - DROP - 1e-9 && item.y <= rowTop(index) + 98 + 1e-9);
        if (digit) { digits[index][position].push(digit.y); firsts[index][position] = Math.min(firsts[index][position], t); }
      }));
    }
    padCounts.push(pads.length);
    for (const pad of pads) {
      pad.seen.forEach((x, step) => step === 0 || assert.ok(x <= pad.seen[step - 1] + 1e-9, 'a pad only slides left'));
      assert.ok(new Set(pad.seen.map((x) => x.toFixed(1))).size >= 5 && near(pad.seen[pad.seen.length - 1], cellX(pad.position) + 2), `${run.label}: the pad at ex ${pad.index + 1} position ${pad.position + 1} is seen sliding in, and rests`);
      assert.ok(cellX(pad.position) + 2 + PAD_SLIDE + CELL_W - 4 <= W, 'it slides in from inside the canvas');
    }
    digits.forEach((row, index) => row.forEach((seen, position) => {
      down(seen, 'a mask digit');
      assert.ok(new Set(seen.map((y) => y.toFixed(2))).size >= 5 && near(seen[seen.length - 1], rowTop(index) + 98), `${run.label}: mask digit ${position + 1} of ex ${index + 1} is seen dropping, and rests`);
      if (position > 0) assert.ok(firsts[index][position] > firsts[index][position - 1], 'left to right');
    }));
  }
  assert.deepEqual(padCounts, [3, 7], 'two pads in ex 1 and one in ex 3, then four in ex 1 and three in ex 2');
});

test('each further input: in the count each of its trained labels sends a token to the count of trained tokens, and no prompt or pad does', () => {
  for (const run of alternates) {
    assert.equal(String(run.trace.trained).length, 2, 'the tokens arrive at the middle of a two-digit count');
    const sent = new Map();
    const target = [COUNT_AT_X, COUNT_AT_Y];
    for (const t of momentsIn(beatOf(run, 'count'))) {
      const drawn = drawnFor(run, t);
      assert.ok(drawn.texts.some((item) => item.text === `trained ${run.trace.trained} of ${run.trace.real} real tokens` && near(item.y, COUNT_Y)), `${run.label}: the count reads ${run.trace.trained} of ${run.trace.real}`);
      const tokens = drawn.rects.filter((rect) => rect.w === TOKEN && rect.h === TOKEN && (rect.color === COLOR.blue || rect.color === COLOR.green));
      for (const token of tokens) {
        const at = [token.x + TOKEN / 2, token.y + TOKEN / 2];
        let owner = null;
        run.trace.batch.forEach((row, index) => row.labels.forEach((label, position) => {
          const from = [cellX(position) + CELL_W / 2, rowTop(index) + 62];
          const p = (at[0] - from[0]) / (target[0] - from[0]);
          if (p >= -1e-9 && p <= 1 + 1e-9 && near(at[1], from[1] + (target[1] - from[1]) * p, 1e-6)) owner = { index, position, label };
        }));
        assert.ok(owner, `${run.label}: every token is on its way from a label box to the count, at ${t.toFixed(2)}`);
        assert.ok(owner.label !== run.trace.ignore, 'only a trained label sends one');
        assert.equal(token.color, owner.label === run.trace.eos ? COLOR.green : COLOR.blue, 'in the color of its label');
        const key = `${owner.index}:${owner.position}`;
        if (!sent.has(key)) sent.set(key, new Set());
        sent.get(key).add(at[0].toFixed(1));
      }
    }
    assert.equal(sent.size, run.trace.trained, `${run.label}: all ${run.trace.trained} trained labels send a token`);
    for (const [key, seen] of sent) assert.ok(seen.size >= 5, `${run.label}: the token of ${key} is seen on its way`);
  }
});

test('each further input: what shipped carries each of its prompt ids down into its label and back up, and the count reads all its real tokens while the prompt is red', () => {
  for (const run of alternates) {
    const paths = new Map();
    for (const t of momentsIn(beatOf(run, 'shipped'))) {
      const drawn = drawnFor(run, t);
      const reds = boxesOf(drawn).filter((box) => box.color === COLOR.red);
      if (reds.some((box) => box.alpha > 0.55)) assert.ok(drawn.texts.some((item) => item.text === `trained ${run.trace.real} of ${run.trace.real} real tokens`), `${run.label}: the total jumps to ${run.trace.real} of ${run.trace.real}`);
      run.trace.examples.forEach((example, index) => example.labels.forEach((label, position) => {
        if (label !== run.trace.ignore) return;
        const top = rowTop(index);
        const x = cellX(position) + CELL_W / 2;
        const copy = textAt(drawn, String(example.ids[position]), x, '11px').filter((item) => item.y > top + 28 + 1e-9 && item.y < top + 66 - 1e-9);
        const inBox = textAt(drawn, String(example.ids[position]), x, '11px').filter((item) => near(item.y, top + 66));
        const ignored = textAt(drawn, String(run.trace.ignore), x, '11px').filter((item) => near(item.y, top + 66));
        assert.ok(copy.length <= 1);
        assert.equal(inBox.length + ignored.length, 1, 'the label box shows either the id or -100');
        if (copy.length) assert.equal(ignored.length, 1, 'while the copy is on its way the label is still -100');
        const key = `${index}:${position}`;
        if (!paths.has(key)) paths.set(key, []);
        paths.get(key).push(copy.length ? copy[0].y : (inBox.length ? top + 66 : top + 28));
      }));
    }
    assert.equal(paths.size, run.trace.shipped.prompt_tokens, `${run.label}: all ${run.trace.shipped.prompt_tokens} prompt labels`);
    for (const [key, seen] of paths) {
      const deepest = seen.indexOf(Math.max(...seen));
      down(seen.slice(0, deepest + 1), `the copy of ${key} on its way down`);
      seen.slice(deepest).forEach((y, step, list) => step === 0 || assert.ok(y <= list[step - 1] + 1e-9, `the copy of ${key} on its way back up`));
      const [row] = key.split(':').map(Number);
      assert.ok(near(seen[deepest], rowTop(row) + 66) && near(seen[seen.length - 1], rowTop(row) + 28), `${run.label}: ${key} lands in the label box and returns`);
      assert.ok(new Set(seen.slice(0, deepest).map((y) => y.toFixed(1))).size >= 4 && new Set(seen.slice(deepest).map((y) => y.toFixed(1))).size >= 4, `${run.label}: ${key} is seen both ways`);
    }
  }
});

test('each further input: in the practice its dropped boxes fall away while the rest slide left together, the pads its batch no longer needs fall away too, a pad it still needs stays, and the practice line drops in', () => {
  const stays = [];
  for (const run of alternates) {
    const { trace: tr } = run;
    const fell = [];
    tr.practice.rows.forEach((row, index) => { for (let position = 0; position < row.dropped; position += 1) fell.push({ index, position, seen: [] }); });
    const pads = [];
    tr.batch.forEach((row, index) => {
      const keep = tr.practice.longest - tr.practice.rows[index].ids.length;
      let order = 0;
      row.mask.forEach((bit, position) => { if (!bit) { pads.push({ index, position, stays: order < keep, seen: [] }); order += 1; } });
    });
    stays.push(pads.map((pad) => pad.stays));
    const slides = tr.practice.rows.map(() => []);
    const line = [];
    for (const t of momentsIn(beatOf(run, 'practice'))) {
      const drawn = drawnFor(run, t);
      for (const cell of fell) {
        const box = boxesOf(drawn).find((item) => item.color === COLOR.panel && item.alpha < 1 - 1e-9 && near(item.x, cellX(cell.position) + 2) && item.y >= rowTop(cell.index) + 12 - 1e-9 && item.y <= rowTop(cell.index) + 12 + FALL + 1e-9);
        if (box) cell.seen.push([box.y, box.alpha]);
      }
      tr.practice.rows.forEach((row, index) => {
        const example = tr.examples[index];
        const eos = example.ids.length - 1;
        const mark = drawn.texts.find((item) => item.text === String(tr.eos) && item.font.startsWith('12px') && near(item.y, rowTop(index) + 28) && item.x <= cellX(eos) + CELL_W / 2 + 1e-9 && item.x >= cellX(eos - row.dropped) + CELL_W / 2 - 1e-9);
        const slide = (cellX(eos) + CELL_W / 2 - mark.x) / CELL_W;
        for (let position = row.dropped; position < example.ids.length; position += 1) {
          assert.ok(boxesOf(drawn).some((item) => item.color === COLOR.panel && item.alpha === 1 && near(item.y, rowTop(index) + 12) && near(item.x, cellX(position - slide) + 2, 1e-6)), `${run.label}, ex ${index + 1}: kept box ${position + 1} slides with its row`);
        }
        slides[index].push(slide);
        for (const pad of pads.filter((item) => item.index === index)) {
          const word = drawn.texts.find((item) => item.text === '<pad>' && near(item.x, cellX(pad.position - slide) + CELL_W / 2, 1e-6) && item.y >= rowTop(index) + 6 - 1e-9 && item.y <= rowTop(index) + 6 + FALL + 1e-9);
          if (pad.stays) assert.ok(word && word.alpha === 1 && near(word.y, rowTop(index) + 6), `${run.label}: ex ${index + 1}'s pad at ${pad.position + 1} stays with its row`);
          else if (word) pad.seen.push([word.y, word.alpha]);
        }
      });
      const practice = drawn.texts.find((item) => item.text.startsWith('practice: at most') && item.alpha > 0);
      if (practice) line.push(practice.y);
    }
    assert.equal(fell.length, tr.practice.rows.reduce((sum, row) => sum + row.dropped, 0));
    for (const cell of [...fell, ...pads.filter((pad) => !pad.stays)]) {
      cell.seen.forEach(([y, alpha], step) => step === 0 || assert.ok(y >= cell.seen[step - 1][0] - 1e-9 && alpha <= cell.seen[step - 1][1] + 1e-9, 'a box that goes only falls, fading'));
      assert.ok(new Set(cell.seen.map(([y]) => y.toFixed(1))).size >= 5, `${run.label}: ex ${cell.index + 1} box ${cell.position + 1} is seen falling away`);
    }
    slides.forEach((seen, index) => {
      const { dropped } = tr.practice.rows[index];
      seen.forEach((value, step) => step === 0 || assert.ok(value >= seen[step - 1] - 1e-9, 'a row only slides left'));
      assert.ok(near(seen[seen.length - 1], dropped, 1e-6), `${run.label}: ex ${index + 1} slides left by the ${dropped} boxes it dropped`);
      if (dropped) assert.ok(new Set(seen.map((value) => value.toFixed(2))).size >= 5, 'seen sliding');
    });
    down(line, 'the practice line');
    assert.ok(new Set(line.map((y) => y.toFixed(2))).size >= 5 && near(line[line.length - 1], COUNT_Y), `${run.label}: the practice line is seen dropping, and rests`);
  }
  assert.deepEqual(stays, [[false, false, false], [true, false, false, false, false, false, false]], 'the sign-in batch keeps the first pad of its first row');
});

// The lesson's own suite never looks at the pads in the practice; this one holds the lesson's finished picture too.
test('each further input, and the lesson\'s own: its finished picture holds the practice batch, every row as long as its longest, a kept pad included, and both counts', () => {
  for (const run of [lessonRun, ...alternates]) {
    const { trace: tr } = run;
    const end = sceneAt(run.timeline, tr, run.timeline.duration);
    assert.equal(end.finished, true);
    assert.equal(end.practiceAlpha, 1);
    assert.deepEqual([end.trained, end.real], [tr.trained, tr.real]);
    assert.deepEqual(end.rows.map((row) => row.dropped), tr.practice.rows.map((row) => row.dropped));
    const drawn = drawnFor(run, run.timeline.duration);
    tr.practice.rows.forEach((row, index) => {
      const solid = boxesOf(drawn).filter((item) => item.color === COLOR.panel && item.alpha === 1 && near(item.y, rowTop(index) + 12));
      assert.deepEqual(solid.map((item) => item.x), Array.from({ length: tr.practice.longest }, (unused, position) => cellX(position) + 2), `${run.label}: ex ${index + 1} fills the practice batch's ${tr.practice.longest} positions`);
      const ids = drawn.texts.filter((item) => item.font.startsWith('12px') && near(item.y, rowTop(index) + 28) && item.alpha > 0).map((item) => item.text);
      assert.deepEqual(ids, [...row.ids, ...new Array(tr.practice.longest - row.ids.length).fill(tr.pad)].map(String), `${run.label}: ex ${index + 1} shows the practice ids, a kept pad included`);
    });
    assert.ok(drawn.texts.some((item) => item.text === `trained ${tr.trained} of ${tr.real} real tokens` && near(item.y, COUNT_Y)));
    assert.ok(drawn.texts.some((item) => item.text === `practice: at most ${tr.practice.max_len} positions, ${tr.practice.trained} of ${tr.practice.real} trained` && near(item.y, COUNT_Y) && item.alpha === 1));
  }
});

test('each further input: every sampled moment is consistent, rows only accumulate and the counts stay within the batch', () => {
  for (const run of alternates) {
    let trained = 0;
    for (let t = 0; t <= run.timeline.duration; t += 0.25) {
      const scene = sceneAt(run.timeline, run.trace, t);
      assert.ok(scene.caption.length > 20, `caption at ${t}`);
      assert.ok(scene.trained >= trained, `trained went backwards at ${t}`);
      trained = scene.trained;
      assert.ok(scene.trained <= run.trace.trained && scene.real <= run.trace.real);
      assert.equal(scene.rows.length, 3);
      for (const row of scene.rows) assert.equal(row.cells.length, run.trace.longest);
      for (const alpha of [scene.padAlpha, scene.shippedAlpha, scene.practiceAlpha, scene.countAlpha]) assert.ok(alpha >= 0 && alpha <= 1);
    }
  }
});

const boxOf = (item) => {
  const size = Number(/(\d+(?:\.\d+)?)px/.exec(item.font)[1]);      // the row names are 9.5px, the count 11.5px
  const w = 0.6 * size * item.text.length;
  const x0 = item.align === 'center' ? item.x - w / 2 : item.align === 'right' ? item.x - w : item.x;
  return [x0, item.y - 0.78 * size, x0 + w, item.y + 0.22 * size];
};
const meets = (a, b) => Math.min(a[2], b[2]) > Math.max(a[0], b[0]) && Math.min(a[3], b[3]) > Math.max(a[1], b[1]);
const outside = (box) => box[0] < 0 || box[1] < 0 || box[2] > W || box[3] > H;
// One frame by the site's every-frame audit (scripts/qa/lesson-text-frames.mjs): a text of alpha 0.3 or more past an
// edge, or two of alpha 0.6 or more sharing a quarter of the smaller one's box.
const crowdedIn = (drawn) => {
  const texts = drawn.texts.filter((item) => item.text.trim()).map((item) => ({ item, box: boxOf(item) }));
  const out = texts.filter(({ item, box }) => item.alpha >= 0.3 && outside(box)).map(({ item }) => `"${item.text}" leaves the canvas`);
  const solid = texts.filter(({ item }) => item.alpha >= 0.6);
  solid.forEach(({ item, box }, i) => solid.slice(i + 1).forEach((other) => {
    const w = Math.min(box[2], other.box[2]) - Math.max(box[0], other.box[0]);
    const h = Math.min(box[3], other.box[3]) - Math.max(box[1], other.box[1]);
    const smaller = Math.min((box[2] - box[0]) * (box[3] - box[1]), (other.box[2] - other.box[0]) * (other.box[3] - other.box[1]));
    if (w > 0 && h > 0 && (w * h) / smaller >= 0.25) out.push(`"${item.text}" overlaps "${other.item.text}"`);
  }));
  return out;
};
// A whole input by the site's rule: a text past an edge counts at once, and an overlap once it adds up to a second and a
// half of tenths or is there on a frame a reader rests on (the start of a step, the finished picture), since a copy
// that glides down over a label is motion and not a defect.
const lastingIn = (run) => {
  const resting = new Set([...run.timeline.markers, run.timeline.duration]);
  const times = [...resting];
  for (let t = 0; t < run.timeline.duration; t += 0.1) times.push(t);
  const seen = new Map();
  for (const t of times) {
    for (const finding of crowdedIn(drawnFor(run, t))) {
      const entry = seen.get(finding) || { frames: 0, resting: false };
      entry.frames += 1;
      entry.resting = entry.resting || resting.has(t);
      seen.set(finding, entry);
    }
  }
  return [...seen].filter(([finding, entry]) => finding.endsWith('leaves the canvas') || entry.frames * 0.1 >= 1.5 || entry.resting).map(([finding]) => finding);
};
// On the frames a reader rests on, strictly: any visible text past an edge, and any two visible texts that meet at all.
const strictIn = (drawn) => {
  const texts = drawn.texts.filter((item) => item.alpha > 0 && item.text.trim()).map((item) => ({ item, box: boxOf(item) }));
  const out = texts.filter(({ box }) => outside(box)).map(({ item }) => `"${item.text}" leaves the canvas`);
  texts.forEach(({ item, box }, i) => texts.slice(i + 1).forEach((other) => { if (meets(box, other.box)) out.push(`"${item.text}" meets "${other.item.text}"`); }));
  return out;
};
const restingOf = (run) => [...new Set([...run.timeline.beats.flatMap((beat) => [beat.start, beat.start + beat.duration - 0.01]), run.timeline.duration])];

test('the layout detectors, pointed at the lesson\'s own frames, find nothing lasting and nothing touching at rest, and do see what shipped carry a prompt id down over its label', () => {
  assert.deepEqual(lastingIn(lessonRun), []);
  for (const t of restingOf(lessonRun)) assert.deepEqual(strictIn(drawnFor(lessonRun, t)), [], `at ${t.toFixed(2)}`);
  // Positive control: in what shipped the copy of example 1's first prompt id, "how" (id 2), glides down onto its
  // -100 and back up. Both rules see it on those frames; it is motion, under a second and a half in all.
  const glides = momentsIn(beatOf(lessonRun, 'shipped')).filter((t) => crowdedIn(drawnFor(lessonRun, t)).includes('"-100" overlaps "2"'));
  assert.ok(glides.length >= 5 && glides.length * 0.02 < 1.5, `the copy of "how" is seen over its -100 on ${glides.length} frames`);
  for (const t of glides) assert.ok(strictIn(drawnFor(lessonRun, t)).includes('"-100" meets "2"'), `at ${t.toFixed(2)}`);
});

test('each further input: every text stays on the canvas and apart from the others, by the site\'s rule in motion and strictly at rest', () => {
  for (const run of alternates) {
    assert.deepEqual(lastingIn(run), [], run.label);
    for (const t of restingOf(run)) assert.deepEqual(strictIn(drawnFor(run, t)), [], `${run.label} at ${t.toFixed(2)}`);
  }
});
