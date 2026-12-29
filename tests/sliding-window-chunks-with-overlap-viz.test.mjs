// The lesson animation must replay the real sliding-window chunker: its trace
// is compared with the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, chunkWords, wholeIn, expand, W, H } from '../scenarios/sliding-window-chunks-with-overlap/visuals/windowChunksModel.js';
import { DROP, CLOSE_IN, GROW_AT, GROW, TOKEN_AT, TOKEN_EACH, TOKEN_FLY, INTRO_LATE_AT, COLOR, RX0, RX1, RY, ROW0, ROW_H, BAR_H, SENTENCES, STORAGE_X, FOOT_Y, xAt, rowY, labelInside } from '../scenarios/sliding-window-chunks-with-overlap/visuals/windowChunksModel.js';
import { near, motionRecorder } from './helpers/lesson-motion.mjs';

const read = (relative) => JSON.parse(fs.readFileSync(new URL(relative, import.meta.url), 'utf8'));
const data = read('../scenarios/sliding-window-chunks-with-overlap/python/fixtures/document.json');
const expected = read('../scenarios/sliding-window-chunks-with-overlap/python/fixtures/expected-trace.json');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const words = data.document.split(' ');

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual(trace.chunks.map((chunk) => [chunk.start, chunk.end]), [[0, 12], [8, 20], [16, 28], [24, 36], [32, 39]]);
  assert.equal(trace.stored_words, 55);
  assert.deepEqual(trace.span.whole_in, ['c3']);
  assert.deepEqual(trace.no_overlap.whole_in, []);
  assert.throws(() => chunkWords(data.document, 0, 0), /window/);
  assert.throws(() => chunkWords(data.document, 12, 12), /overlap/);
  assert.deepEqual(chunkWords('', 12, 4), []);
  assert.deepEqual(chunkWords('one two three four', 2, 1).map((c) => [c.start, c.end]), [[0, 2], [1, 3], [2, 4]]);
  assert.deepEqual(wholeIn(trace.chunks, 20, 32), []);
  assert.deepEqual(expand(trace.chunks, words, 'c5').ids, ['c4', 'c5']);
  assert.throws(() => expand(trace.chunks, words, 'c9'), /unknown chunk/);
});

test('the timeline is a reading pace and complete: no beat under a second, under half a minute in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 40, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 1, `${beat.kind} lasts ${beat.duration} seconds`);
  for (const beat of timeline.beats.filter((b) => b.kind === 'chunk')) assert.ok(beat.duration >= 2 && beat.duration <= 3, 'a steady beat per window');
  assert.equal(timeline.beats.filter((beat) => beat.kind === 'chunk').length, 5);
  assert.deepEqual(kinds.filter((kind) => kind !== 'chunk'), ['intro', 'span', 'storage', 'shipped', 'outro', 'practice-intro', 'practice']);
});

test('captions state the measured positions, texts, and counts, and the final scene holds the practice result', () => {
  const captions = timeline.beats.map((beat) => `${beat.caption} ${beat.captionLate || ''}`).join(' ');
  for (const phrase of ['instruction "set the timeout to thirty seconds," sits at words 22 to 27', 'boundary at word 24 cuts the instruction in two',
    'c1: words 0 to 11, "The gateway returns a timeout when the model takes longer than the"',
    'c2: words 8 to 19, "takes longer than the limit. Check the queue depth and the logs."; it starts 8 words after c1 and shares words 8 to 11 with it',
    'c5: words 32 to 38 (the last window is short: 7 words reach the end)', 'lies whole in c3 (words 16 to 27)', 'every span of up to 5 words a home',
    '5 chunks hold 55 words for a document of 39, 1.41 times', 'overlap 0 gives 4 chunks with boundaries at 12, 24, 36',
    'is 12 words long, so no 12-word window at stride 8 holds it whole', 'returns c2, c3, c4: words 8 to 35, which contains the whole sentence (words 20 to 31)',
    'c1 expands to c1 and c2 only']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  const end = sceneAt(timeline, trace, timeline.duration);
  assert.equal(end.placed, 5);
  assert.equal(end.stored, 55);
  assert.equal(end.spanState, 'whole');
  assert.equal(end.practice.phase, 2);
  assert.equal(end.practice.expandAlpha, 1);
  assert.deepEqual(end.practice.expanded, { ids: ['c2', 'c3', 'c4'], start: 8, end: 36 });
  assert.equal(end.finished, true);
});

test('each window beat ends with its bar complete, its overlap hatched, and the stored count including it', () => {
  for (const beat of timeline.beats.filter((b) => b.kind === 'chunk')) {
    const scene = sceneAt(timeline, trace, beat.start + beat.duration - 0.01);
    assert.equal(scene.placed, beat.index + 1, `${expected.chunks[beat.index].id} placed`);
    const bar = scene.bars[beat.index];
    assert.equal(bar.progress, 1);
    if (beat.index) assert.deepEqual(bar.overlap, { start: expected.chunks[beat.index].start, end: expected.chunks[beat.index - 1].end });
    else assert.equal(bar.overlap, null);
    assert.equal(scene.stored, expected.chunks.slice(0, beat.index + 1).reduce((sum, chunk) => sum + chunk.end - chunk.start, 0));
    const growing = sceneAt(timeline, trace, beat.start + 0.45);
    assert.ok(growing.bars[beat.index].progress > 0 && growing.bars[beat.index].progress < 1, 'the bar is growing early in the beat');
    assert.equal(growing.bars[beat.index].overlap, null, 'no hatch before the bar is complete');
    assert.equal(growing.spanState, 'plain');
  }
  const spanBeat = timeline.beats.find((b) => b.kind === 'span');
  assert.equal(sceneAt(timeline, trace, spanBeat.start + 1).spanState, 'whole');
  const shipped = sceneAt(timeline, trace, timeline.beats.find((b) => b.kind === 'shipped').start + 1.5);
  assert.equal(shipped.shippedAlpha, 1);
  assert.equal(sceneAt(timeline, trace, spanBeat.start + 1).shippedAlpha, 0);
  const practiceIntro = sceneAt(timeline, trace, timeline.beats.find((b) => b.kind === 'practice-intro').start + 0.9);
  assert.equal(practiceIntro.practice.phase, 1);
  assert.equal(practiceIntro.practice.expandAlpha, 0);
});

test('every sampled moment is consistent: bars only accumulate, counts bounded, captions present', () => {
  let placed = 0;
  for (let t = 0; t <= timeline.duration; t += 0.25) {
    const scene = sceneAt(timeline, trace, t);
    assert.ok(scene.caption.length > 20, `caption at ${t}`);
    assert.ok(scene.placed >= placed, `bars vanished at ${t}`);
    placed = scene.placed;
    assert.ok(scene.stored <= 55 && scene.placed <= 5);
    assert.equal(scene.bars.length, 5);
    for (const bar of scene.bars) assert.ok(bar.progress >= 0 && bar.progress <= 1);
    for (const alpha of [scene.rulerAlpha, scene.spanPulse, scene.storageAlpha, scene.shippedAlpha]) assert.ok(alpha >= 0 && alpha <= 1);
  }
});

test('drawScene runs against a bare 2D context at sampled moments', () => {
  const calls = new Set();
  const ctx = new Proxy({}, {
    get: (target, key) => (key === 'canvas' ? { width: W, height: H } : (...args) => { calls.add(String(key)); return undefined; }),
    set: () => true,
  });
  for (const t of [0, 1, 2, 3, 4.5, 6, 8.5, 10, 12.4, 14.5, 16, 18, 20.5, 23, 25.5, 27, 28.5, timeline.duration]) {
    drawScene(ctx, sceneAt(timeline, trace, t), trace);
  }
  for (const needed of ['fillRect', 'fillText', 'stroke', 'fill', 'beginPath', 'clip', 'setLineDash']) assert.ok(calls.has(needed), needed);
});

// ---------------------------------------------------------------- motion

// The recorder takes a rounded rectangle as the rectangle it rounds, so the bars, boxes, rings and frame are seen.
const drawnAt = (seconds) => {
  const out = motionRecorder(W, H);
  const ctx = new Proxy(out.ctx, {
    get: (target, key) => (key === 'roundRect' ? (x, y, w, h) => target.rect(x, y, w, h) : target[key]),
    set: (target, key, value) => { target[key] = value; return true; },
  });
  drawScene(ctx, sceneAt(timeline, trace, seconds), trace);
  return out;
};
const rising = (values, what) => values.forEach((value, step) => step === 0 || assert.ok(value >= values[step - 1] - 1e-9, `${what} only goes one way`));
const distinct = (values) => new Set(values.map((value) => value.toFixed(2))).size;
const momentsIn = (beat, from = 0) => { const out = []; for (let t = beat.start + from; t < beat.start + beat.duration - 1e-6; t += 0.02) out.push(t); return out; };
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const chunkBeats = timeline.beats.filter((beat) => beat.kind === 'chunk');
const x = (position) => xAt(trace, position);
const width = (box) => box[2] - box[0];
const dropsIn = (match, beat, what, rest, from = 0) => {
  const ys = [];
  for (const t of momentsIn(beat, from)) {
    const item = drawnAt(t).texts.find((each) => match(each) && each.alpha > 0);
    if (item) ys.push(item.y);
  }
  rising(ys, what);
  assert.ok(distinct(ys) >= 4 && near(ys[0], rest - DROP, 1) && near(ys[ys.length - 1], rest), `${what} drops ${DROP} px into place`);
};

test('the ruler draws out from word 0, each number dropping in as the line reaches it, and the sentences and the instruction grow from their first words', () => {
  const intro = beatOf('intro');
  const reaches = [];
  const firsts = {};
  const ys = {};
  const sentences = SENTENCES.map(() => []);
  const spans = [];
  for (const t of momentsIn(intro)) {
    const drawn = drawnAt(t);
    const line = drawn.paths.find((item) => item.kind === 'stroke' && item.color === COLOR.line && near(item.box[0], RX0) && near(item.box[1], RY) && near(item.box[3], RY));
    const reach = line ? line.box[2] : RX0;
    reaches.push(reach);
    for (const text of drawn.texts.filter((item) => /^\d+$/.test(item.text) && item.alpha > 0 && Math.abs(item.y - RY - 20) <= DROP + 1e-9)) {
      const position = Number(text.text);
      assert.ok(x(position) <= reach + 1e-6, `${position} shows only once the line has reached it`);
      (ys[position] ??= []).push(text.y);
      firsts[position] ??= t;
    }
    SENTENCES.forEach(([start], k) => {
      const box = drawn.paths.find((item) => item.kind === 'fill' && item.color === COLOR.panel && near(item.box[0], x(start) + 1) && near(item.box[1], RY - 30));
      if (box) sentences[k].push(width(box.box));
    });
    const span = drawn.paths.find((item) => item.kind === 'fill' && item.color === COLOR.amber && near(item.box[0], x(trace.span.start) + 1) && near(item.box[1], RY - 7));
    if (span) spans.push(width(span.box));
  }
  rising(reaches, 'the ruler');
  assert.ok(distinct(reaches) >= 8 && near(reaches[reaches.length - 1], RX1), 'the ruler is seen drawn out to the last word');
  const positions = Object.keys(firsts).map(Number).sort((a, b) => a - b);
  assert.deepEqual(positions, [0, 4, 8, 12, 16, 20, 24, 28, 32, 36, 39]);
  rising(positions.map((position) => firsts[position]), 'the numbers come in order');
  for (const position of positions) {
    rising(ys[position], `the number ${position}`);
    assert.ok(distinct(ys[position]) >= 4 && near(ys[position][ys[position].length - 1], RY + 20), `${position} is seen dropping into place`);
  }
  SENTENCES.forEach(([start, end, name], k) => {
    rising(sentences[k], name);
    assert.ok(distinct(sentences[k]) >= 5 && near(sentences[k][sentences[k].length - 1], x(end) - x(start) - 2), `${name} is seen growing out to its last word`);
  });
  rising(spans, 'the instruction');
  assert.ok(distinct(spans) >= 5 && near(spans[spans.length - 1], x(trace.span.end) - x(trace.span.start) - 2), 'the instruction is seen growing out');
});

test('each window grows with its positions riding its end, counting up to its last word, and the window at the edge drops its positions in', () => {
  chunkBeats.forEach((beat) => {
    const chunk = trace.chunks[beat.index];
    const y = rowY(beat.index);
    const inside = labelInside(trace, chunk);
    const ends = [];
    const counts = [];
    const drops = [];
    for (const t of momentsIn(beat)) {
      const drawn = drawnAt(t);
      const bar = drawn.paths.find((item) => item.kind === 'fill' && item.color === COLOR.blue && near(item.box[0], x(chunk.start) + 1) && near(item.box[1], y));
      if (!bar) continue;
      ends.push(bar.box[2]);
      const label = drawn.texts.find((item) => item.text.startsWith(`${chunk.start} to `) && item.alpha > 0 && Math.abs(item.y - (y + BAR_H / 2 + 4)) <= DROP + 1e-9);
      if (!label) continue;
      if (inside) { drops.push(label.y); continue; }
      const end = x(chunk.start) + (x(chunk.end) - x(chunk.start)) * sceneAt(timeline, trace, t).bars[beat.index].progress;
      assert.ok(near(label.x, end + 8, 1e-6), 'the positions ride the end of the bar');
      assert.ok(near(bar.box[2], Math.max(x(chunk.start) + 1, end - 1), 1e-6), 'that end is the bar\'s');
      const last = Number(label.text.split(' to ')[1]);
      assert.ok(last >= chunk.start && last < chunk.end && x(last) < end + 1e-6, `the count names a word the bar has reached (${label.text})`);
      counts.push(last);
    }
    rising(ends, `the bar of ${chunk.id}`);
    assert.ok(distinct(ends) >= 6 && near(ends[ends.length - 1], x(chunk.end) - 1), `${chunk.id} is seen growing to its end`);
    if (inside) {
      rising(drops, `the positions of ${chunk.id}`);
      assert.ok(distinct(drops) >= 4 && near(drops[drops.length - 1], y + BAR_H / 2 + 4), `the positions of ${chunk.id} drop into place`);
    } else {
      rising(counts, `the count of ${chunk.id}`);
      assert.ok(new Set(counts).size >= 5 && counts[counts.length - 1] === chunk.end - 1, `the count of ${chunk.id} climbs to its last word`);
    }
  });
  assert.deepEqual(trace.chunks.filter((chunk) => labelInside(trace, chunk)).map((chunk) => chunk.id), ['c5']);
});

test('the words each window shares with the one before slide, hatched, straight down out of that chunk into its row', () => {
  const amberStrokes = (drawn) => drawn.paths.filter((item) => item.kind === 'stroke' && item.color === COLOR.amber);
  for (const t of momentsIn(chunkBeats[0])) assert.equal(amberStrokes(drawnAt(t)).length, 0, 'the first window shares nothing');
  chunkBeats.slice(1).forEach((beat) => {
    const chunk = trace.chunks[beat.index];
    const previous = trace.chunks[beat.index - 1];
    const ox0 = x(chunk.start);
    const ox1 = x(previous.end);
    const xs = [];
    for (let v = ox0 - BAR_H; v < ox1 + BAR_H; v += 7) xs.push(v);
    const tops = [];
    let first = null;
    for (const t of momentsIn(beat)) {
      const strokes = amberStrokes(drawnAt(t));
      const block = strokes.filter((item) => near(width(item.box), BAR_H) && near(item.box[3] - item.box[1], BAR_H) && item.box[0] >= ox0 - BAR_H - 1e-6 && item.box[0] < ox1 + BAR_H
        && item.box[1] >= rowY(beat.index - 1) - 1e-6 && item.box[1] <= y(beat.index) + 1e-6);
      if (!block.length) continue;
      first ??= t;
      const top = block[0].box[1];
      assert.ok(block.every((item) => near(item.box[1], top, 1e-6)), 'the block moves as one');
      assert.equal(block.length, xs.length);
      block.forEach((item, k) => assert.ok(near(item.box[0], xs[k], 1e-6), 'straight down: every hatch line keeps its place across the row'));
      const outline = strokes.find((item) => near(item.box[0], ox0 + 1) && near(item.box[2], ox1 - 1) && near(item.box[3] - item.box[1], BAR_H));
      if (outline) assert.ok(near(outline.box[1], top, 1e-6), 'the outline travels with the block');
      else assert.ok(near(top, rowY(beat.index), 1e-6), 'the outline goes only once the block has landed');
      tops.push(top);
    }
    rising(tops, `the shared words of ${chunk.id}`);
    assert.ok(distinct(tops) >= 5 && near(tops[0], rowY(beat.index - 1), 0.5) && near(tops[tops.length - 1], rowY(beat.index)), `the shared words of ${chunk.id} are seen sliding down out of ${previous.id}`);
    assert.ok(first >= beat.start + GROW_AT + GROW - 1e-9, 'only once the window is complete');
  });
  function y(index) { return rowY(index); }
});

test('the instruction, ringed in green on the ruler, drops into chunk three, where it lies inside the bar, and leaves', () => {
  const beat = beatOf('span');
  const row = Number(trace.span.whole_in[0].slice(1)) - 1;
  const left = x(trace.span.start) - 2;
  const right = x(trace.span.end) + 2;
  const tops = [];
  const widths = [];
  for (const t of momentsIn(beat)) {
    const ringed = drawnAt(t).paths.find((item) => item.kind === 'stroke' && item.color === COLOR.green && near((item.box[0] + item.box[2]) / 2, (left + right) / 2, 1e-6) && item.alpha > 0);
    if (ringed) { tops.push(ringed.box[1]); widths.push(width(ringed.box)); }
  }
  rising(widths.map((w) => -w), 'the ring');
  assert.ok(near(widths[0], right - left + 2 * CLOSE_IN, 0.6) && near(widths[widths.length - 1], right - left), 'it closes in on the instruction');
  rising(tops, 'the drop');
  assert.ok(distinct(tops) >= 8 && near(tops[0], RY - 10 - CLOSE_IN, 0.6) && near(tops[tops.length - 1], rowY(row) - 3), 'it is seen dropping from the ruler into chunk three');
  const home = trace.chunks[row];
  assert.ok(home.start <= trace.span.start && trace.span.end <= home.end, 'chunk three holds the instruction whole');
  assert.equal(drawnAt(beat.start + beat.duration - 0.01).paths.filter((item) => item.kind === 'stroke' && item.color === COLOR.green).length, 0, 'gone before the step ends');
});

test('the storage beat flies the words each overlap stores again to the storage line, one block after another, and the line drops in as the last lands', () => {
  const beat = beatOf('storage');
  const lands = trace.chunks.slice(1).map((chunk, i) => {
    const from = { x: x(chunk.start) + 1, y: rowY(i + 1) + BAR_H / 2 - 3, w: x(trace.chunks[i].end) - x(chunk.start) - 2 };
    const to = { x: STORAGE_X - 14, y: FOOT_Y - 7, w: 8 };
    const shares = [];
    let last = null;
    for (const t of momentsIn(beat)) {
      for (const token of drawnAt(t).rects.filter((item) => item.color === COLOR.amber && near(item.h, 6))) {
        const share = (token.x - from.x) / (to.x - from.x);
        if (share < -1e-9 || share > 1 + 1e-9 || !near(token.y, from.y + (to.y - from.y) * share, 1e-6) || !near(token.w, from.w + (to.w - from.w) * share, 1e-6)) continue;
        shares.push(share);
        last = t;
      }
    }
    rising(shares, `the words ${chunk.id} stores again`);
    assert.ok(distinct(shares.map((share) => share * 100)) >= 5 && shares[0] < 0.2 && shares[shares.length - 1] > 0.8, `the words ${chunk.id} stores again are seen flying to the storage line`);
    return last;
  });
  rising(lands, 'one block after another');
  assert.equal(new Set(lands).size, trace.chunks.length - 1);
  for (const t of momentsIn(beat)) {
    const tokens = drawnAt(t).rects.filter((item) => item.color === COLOR.amber);
    assert.ok(tokens.length <= trace.chunks.length - 1, 'no block but the four overlaps');
  }
  const landed = beat.start + TOKEN_AT + (trace.chunks.length - 2) * TOKEN_EACH + TOKEN_FLY;
  const match = (item) => item.text === `${trace.stored_words} stored for ${trace.words}: ${trace.factor.toFixed(2)}x the text to embed`;
  for (const t of momentsIn(beat)) if (t < landed - 1e-9) assert.ok(!drawnAt(t).texts.some((item) => match(item) && item.alpha > 0), 'the storage line waits for the last block');
  dropsIn(match, beat, 'the storage line', FOOT_Y);
  assert.equal(trace.stored_words - trace.words, (trace.chunks.length - 1) * trace.overlap, 'the blocks are the difference: each overlap stores its words again');
});

test('what shipped draws the red boundaries down through the rows one after another, drops its label in, and rings the instruction it cuts', () => {
  const top = RY - 36;
  const bottom = ROW0 + trace.chunks.length * ROW_H;
  for (const [beat, from] of [[beatOf('intro'), INTRO_LATE_AT], [beatOf('shipped'), 0]]) {
    const firsts = trace.no_overlap.chunks.slice(1).map((chunk) => {
      const lengths = [];
      let first = null;
      for (const t of momentsIn(beat, from)) {
        const line = drawnAt(t).paths.find((item) => item.kind === 'stroke' && item.color === COLOR.red && near(item.box[0], x(chunk.start)) && near(item.box[2], x(chunk.start)) && item.alpha > 0);
        if (line) { assert.ok(near(line.box[1], top), 'from the top'); lengths.push(line.box[3] - top); first ??= t; }
      }
      rising(lengths, `the boundary at ${chunk.start}`);
      assert.ok(distinct(lengths) >= 5 && near(lengths[lengths.length - 1], bottom - top), `the boundary at ${chunk.start} is seen drawn down through every row (${beat.kind})`);
      return first;
    });
    rising(firsts, 'the boundaries come one after another');
    assert.equal(new Set(firsts).size, firsts.length);
    dropsIn((item) => item.text === `no-overlap boundary at ${trace.no_overlap.boundary} cuts the instruction`, beat, `the label (${beat.kind})`, bottom + 14, from);
  }
  assert.deepEqual(trace.no_overlap.chunks.slice(1).map((chunk) => chunk.start), [12, 24, 36]);
  assert.ok(trace.span.start < trace.no_overlap.boundary && trace.no_overlap.boundary < trace.span.end, 'the boundary falls inside the instruction');
  const beat = beatOf('shipped');
  const left = x(trace.span.start) - 2;
  const right = x(trace.span.end) + 2;
  const widths = [];
  for (const t of momentsIn(beat)) {
    const ringed = drawnAt(t).paths.find((item) => item.kind === 'stroke' && item.color === COLOR.red && near((item.box[0] + item.box[2]) / 2, (left + right) / 2, 1e-6) && width(item.box) > 1 && item.alpha > 0);
    if (ringed) widths.push(width(ringed.box));
  }
  rising(widths.map((w) => -w), 'the ring');
  assert.ok(distinct(widths) >= 5 && near(widths[0], right - left + 2 * CLOSE_IN, 0.6) && near(widths[widths.length - 1], right - left), 'the ring is seen closing in on the instruction');
  assert.equal(drawnAt(beat.start + beat.duration - 0.01).paths.filter((item) => item.kind === 'stroke' && item.color === COLOR.red && width(item.box) > 1).length, 0, 'the ring is gone before the step ends');
});

test('the outro steps a cursor from each window\'s start to the next, stride words on, and then it leaves', () => {
  const beat = beatOf('outro');
  const starts = trace.chunks.map((chunk) => chunk.start);
  starts.slice(1).forEach((start, k) => assert.equal(start - starts[k], trace.stride, 'each window starts a stride after the one before'));
  const seen = [];
  for (const t of momentsIn(beat)) {
    const cursor = drawnAt(t).paths.find((item) => item.kind === 'stroke' && item.color === COLOR.ink && near(width(item.box), 0) && near(item.box[3] - item.box[1], BAR_H + 8) && item.alpha > 0);
    if (cursor) seen.push([cursor.box[0], cursor.box[1] + 4]);
  }
  for (const [cx, cy] of seen) {
    const k = Math.min(Math.floor((cy - ROW0) / ROW_H + 1e-9), starts.length - 2);
    const f = (cy - rowY(k)) / ROW_H;
    assert.ok(near(cx, x(starts[k]) + (x(starts[k + 1]) - x(starts[k])) * f, 1e-6), 'on the straight way from one start to the next');
  }
  rising(seen.map(([cx]) => cx), 'the cursor');
  assert.ok(distinct(seen.map(([cx]) => cx)) >= 10 && near(seen[0][0], x(starts[0])) && near(seen[seen.length - 1][0], x(starts[starts.length - 1])), 'the cursor is seen stepping from the first start to the last');
  assert.equal(drawnAt(beat.start + beat.duration - 0.01).paths.filter((item) => item.kind === 'stroke' && item.color === COLOR.ink).length, 0, 'gone before the step ends');
});

test('the practice closes its outlines in on the sentence and the hit, drops their labels in, and grows the green frame from the hit out to its neighbours', () => {
  const intro = beatOf('practice-intro');
  const beat = beatOf('practice');
  const p = trace.practice;
  const hitRow = Number(p.hit.slice(1)) - 1;
  const sentenceW = x(p.sentence.end) - x(p.sentence.start) - 2;
  const hitW = x(p.alone.end) - x(p.alone.start);
  const sentences = [];
  const hits = [];
  for (const t of momentsIn(intro)) {
    const drawn = drawnAt(t);
    const sentence = drawn.strokes.find((item) => item.color === COLOR.ink && item.y < RY && item.alpha > 0);
    const hit = drawn.strokes.find((item) => item.color === COLOR.ink && item.y > ROW0 - 20 && item.alpha > 0);
    if (sentence) { assert.ok(near(sentence.x + sentence.w / 2, x(p.sentence.start) + 1 + sentenceW / 2, 1e-6), 'the sentence outline closes on its centre'); sentences.push(sentence.w); }
    if (hit) { assert.ok(near(hit.x + hit.w / 2, x(p.alone.start) + hitW / 2, 1e-6), 'the hit outline closes on its centre'); hits.push(hit.w); }
  }
  for (const [widths, rest, what] of [[sentences, sentenceW, 'the sentence'], [hits, hitW, 'the hit']]) {
    rising(widths.map((w) => -w), what);
    assert.ok(distinct(widths) >= 5 && near(widths[0], rest + 2 * CLOSE_IN, 0.6) && near(widths[widths.length - 1], rest), `${what} outline is seen closing in`);
  }
  dropsIn((item) => item.text === `sentence ${p.sentence.start} to ${p.sentence.end - 1}`, intro, 'the sentence label', RY + 62);
  dropsIn((item) => item.text === `hit ${p.hit}`, intro, 'the hit label', rowY(hitRow) + BAR_H / 2 + 4);
  const frames = [];
  for (const t of momentsIn(beat)) {
    const drawn = drawnAt(t);
    const frame = drawn.paths.find((item) => item.kind === 'stroke' && item.color === COLOR.green && item.alpha > 0);
    if (!frame) continue;
    const label = drawn.texts.find((item) => item.text === `expanded ${p.expanded.ids.join(', ')}: words ${p.expanded.start} to ${p.expanded.end - 1}`);
    assert.ok(near(label.x, frame.box[0] + 8, 1e-6) && near(label.y, frame.box[3] + 14, 1e-6), 'the label rides the frame');
    frames.push(frame.box);
  }
  rising(frames.map((box) => -box[0]), 'the left edge');
  rising(frames.map((box) => box[2]), 'the right edge');
  rising(frames.map((box) => -box[1]), 'the top');
  rising(frames.map((box) => box[3]), 'the bottom');
  const firstRow = Number(p.expanded.ids[0].slice(1)) - 1;
  const lastRow = Number(p.expanded.ids[p.expanded.ids.length - 1].slice(1)) - 1;
  assert.ok(frames[0][0] > x(p.alone.start) - 2 - 0.1 * (x(p.alone.start) - x(p.expanded.start)) && frames[0][2] < x(p.alone.end) + 2 + 0.1 * (x(p.expanded.end) - x(p.alone.end)), 'it starts on the hit');
  assert.deepEqual(frames[frames.length - 1].map((v) => Number(v.toFixed(6))), [x(p.expanded.start) - 2, rowY(firstRow) - 6, x(p.expanded.end) + 2, rowY(lastRow) + BAR_H + 6].map((v) => Number(v.toFixed(6))));
  assert.ok(distinct(frames.map((box) => box[2] - box[0])) >= 8, 'the frame is seen growing');
  assert.ok(x(p.expanded.start) <= x(p.sentence.start) && x(p.sentence.end) <= x(p.expanded.end), 'and it holds the whole sentence');
});

test('the finished picture holds none of the passing marks', () => {
  const drawn = drawnAt(timeline.duration);
  assert.equal(drawn.rects.filter((item) => item.color === COLOR.amber).length, 0, 'no block in flight');
  assert.equal(drawn.paths.filter((item) => item.kind === 'stroke' && (item.color === COLOR.red || item.color === COLOR.ink)).length, 0, 'no ring and no cursor');
  assert.equal(drawn.paths.filter((item) => item.kind === 'stroke' && item.color === COLOR.amber && !near(width(item.box), BAR_H)).length, 0, 'no outline around a shared block');
  assert.equal(drawn.paths.filter((item) => item.kind === 'stroke' && item.color === COLOR.green).length, 1, 'only the practice frame');
});
