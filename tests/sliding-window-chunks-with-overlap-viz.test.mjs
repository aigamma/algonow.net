// The lesson animation must replay the real sliding-window chunker: its trace
// is compared with the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, chunkWords, wholeIn, expand, sentencesOf, W, H } from '../scenarios/sliding-window-chunks-with-overlap/visuals/windowChunksModel.js';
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

// ------------------------------------------------------------------ further inputs
// After each rest the figure plays two further runbook paragraphs, each traced by the Python solution in
// alternate-traces.json. Each must replay its stored trace; its captions must state its own document, windows, cut
// and home; its ruler, sentences, windows, shared words, instruction, storage, boundaries, cursor and practice must
// move as the lesson's do, at its own positions; and every text must stay on the canvas and apart from the others,
// the red boundaries must keep clear of every text but their own, and the practice frame of every text.
const alternateTraces = read('../scenarios/sliding-window-chunks-with-overlap/python/fixtures/alternate-traces.json');
const alternates = read('../scenarios/sliding-window-chunks-with-overlap/python/fixtures/alternate-inputs.json').map((input, index) => {
  const own = buildTrace(input);
  return { label: `input ${index + 2}`, data: input, stored: alternateTraces[index], trace: own, timeline: buildTimeline(own) };
});
const lessonRun = { label: 'the lesson', data, trace, timeline };
const drawnFor = (run, seconds) => {
  const out = motionRecorder(W, H);
  const ctx = new Proxy(out.ctx, {
    get: (target, key) => (key === 'roundRect' ? (x0, y0, w, h) => target.rect(x0, y0, w, h) : target[key]),
    set: (target, key, value) => { target[key] = value; return true; },
  });
  drawScene(ctx, sceneAt(run.timeline, run.trace, seconds), run.trace);
  return out;
};
const stepOf = (run, kind) => run.timeline.beats.find((beat) => beat.kind === kind);
const lastOf = (beat) => beat.start + beat.duration - 0.01;
const dropsInFor = (run, match, beat, what, rest, from = 0) => {
  const ys = [];
  for (const t of momentsIn(beat, from)) {
    const item = drawnFor(run, t).texts.find((each) => match(each) && each.alpha > 0);
    if (item) ys.push(item.y);
  }
  rising(ys, what);
  assert.ok(distinct(ys) >= 4 && near(ys[0], rest - DROP, 1) && near(ys[ys.length - 1], rest), `${what} drops ${DROP} px into place`);
};
const FURTHER = [
  [
    "One runbook paragraph of 34 words and five sentences, no headings. The ruler counts word positions from 0; the instruction \"pause the consumer for five minutes\" sits at words 17 to 22.",
    "What shipped: windows of 10 words with no overlap, boundaries at every 10th word. The boundary at word 20 cuts the instruction in two: one chunk ends \"pause the consumer\", the next begins \"for five minutes\".",
    "c1: words 0 to 9, \"The billing consumer falls behind at peak. Watch the lag\".",
    "c2: words 7 to 16, \"Watch the lag graph. Note the worst minute. When lagging,\"; it starts 7 words after c1 and shares words 7 to 9 with it.",
    "c3: words 14 to 23, \"minute. When lagging, pause the consumer for five minutes and\"; it starts 7 words after c2 and shares words 14 to 16 with it.",
    "c4: words 21 to 30, \"five minutes and let the backlog drain. Confirm the lag\"; it starts 7 words after c3 and shares words 21 to 23 with it.",
    "c5: words 28 to 33 (the last window is short: 6 words reach the end), \"Confirm the lag returns to zero.\"; it starts 7 words after c4 and shares words 28 to 30 with it.",
    "The instruction, words 17 to 22, lies whole in c3 (words 14 to 23). An overlap of 3 guarantees every span of up to 4 words a home; this six-word span fits by its position.",
    "The price: 5 chunks hold 46 words for a document of 34, 1.35 times the text to embed and store. Each overlap re-stores 3 words.",
    "What shipped, on the same document: overlap 0 gives 4 chunks with boundaries at 10, 20, 30. The boundary at 20 falls inside the instruction, so no chunk holds it whole: a retriever can return \"pause the consumer\" or \"for five minutes\" but never the sentence.",
    "Window 10, overlap 3, stride 7: 5 chunks, every span of up to 4 words whole somewhere, 1.35 times the storage. The window and the overlap are the two knobs of a flat chunker.",
    "Practice variation: the sentence \"When lagging, pause the consumer for five minutes and let the backlog drain.\" is 13 words long, so no 10-word window at stride 7 holds it whole. A hit on c3 alone returns it cut.",
    "Expanding the hit to its neighbours returns c2, c3, c4: words 7 to 30, which contains the whole sentence (words 15 to 27). At the ends of the list, c1 expands to c1 and c2 only."],
  [
    "One runbook paragraph of 42 words and four sentences, no headings. The ruler counts word positions from 0; the instruction \"fail over to the standby\" sits at words 26 to 30.",
    "What shipped: windows of 14 words with no overlap, boundaries at every 14th word. The boundary at word 28 cuts the instruction in two: one chunk ends \"fail over\", the next begins \"to the standby\".",
    "c1: words 0 to 13, \"The primary database stops taking writes when its disk fails. Check the replication lag\".",
    "c2: words 8 to 21, \"disk fails. Check the replication lag and the health of the standby replica first.\"; it starts 8 words after c1 and shares words 8 to 13 with it.",
    "c3: words 16 to 29, \"health of the standby replica first. If writes keep failing, fail over to the\"; it starts 8 words after c2 and shares words 16 to 21 with it.",
    "c4: words 24 to 37, \"keep failing, fail over to the standby and point every writer at its address.\"; it starts 8 words after c3 and shares words 24 to 29 with it.",
    "c5: words 32 to 41 (the last window is short: 10 words reach the end), \"point every writer at its address. Then page the owner.\"; it starts 8 words after c4 and shares words 32 to 37 with it.",
    "The instruction, words 26 to 30, lies whole in c4 (words 24 to 37). An overlap of 6 guarantees every span of up to 7 words a home; this five-word span is one of them.",
    "The price: 5 chunks hold 66 words for a document of 42, 1.57 times the text to embed and store. Each overlap re-stores 6 words.",
    "What shipped, on the same document: overlap 0 gives 3 chunks with boundaries at 14, 28. The boundary at 28 falls inside the instruction, so no chunk holds it whole: a retriever can return \"fail over\" or \"to the standby\" but never the sentence.",
    "Window 14, overlap 6, stride 8: 5 chunks, every span of up to 7 words whole somewhere, 1.57 times the storage. The window and the overlap are the two knobs of a flat chunker.",
    "Practice variation: the sentence \"If writes keep failing, fail over to the standby and point every writer at its address.\" is 16 words long, so no 14-word window at stride 8 holds it whole. A hit on c3 alone returns it cut.",
    "Expanding the hit to its neighbours returns c2, c3, c4: words 8 to 37, which contains the whole sentence (words 22 to 37). At the ends of the list, c1 expands to c1 and c2 only."],
];

test('the further inputs replay what the Python solution does, and their captions state their own documents, windows, cuts and homes', () => {
  assert.equal(alternates.length, 2);
  assert.deepEqual(sentencesOf(trace), SENTENCES, 'the lesson\'s own sentences, as the figure finds them');
  assert.deepEqual(timeline.sentences, SENTENCES);
  alternates.forEach((run, index) => {
    assert.deepEqual(run.trace, run.stored, `${run.label} replays its stored trace`);
    assert.deepEqual(run.timeline.beats.map((beat) => beat.kind), kinds, `${run.label} plays the lesson's steps`);
    assert.deepEqual(run.timeline.beats.flatMap((beat) => [beat.caption, beat.captionLate].filter(Boolean)), FURTHER[index]);
    // Its sentences, found here on their own: a word ending in a full stop, a question mark or an exclamation mark ends one.
    const words = run.data.document.split(' ');
    const ends = words.flatMap((word, k) => (/[.!?]$/.test(word) ? [k + 1] : []));
    assert.equal(ends[ends.length - 1], words.length, 'the paragraph ends a sentence');
    assert.deepEqual(run.timeline.sentences, ends.map((end, k) => [k ? ends[k - 1] : 0, end, `S${k + 1}`]), `${run.label}: a sentence ends at each full stop`);
    run.trace.chunks.forEach((chunk) => assert.equal(chunk.text, words.slice(chunk.start, chunk.end).join(' ')));
    assert.notEqual(run.data.document, data.document);
    assert.notDeepEqual([run.data.window, run.data.overlap], [data.window, data.overlap]);
  });
  assert.deepEqual(alternates.map((run) => run.timeline.sentences.length), [5, 4], 'one paragraph has a sentence count other than the lesson\'s four');
  assert.deepEqual(alternates.map((run) => run.trace.span.whole_in), [['c3'], ['c4']], 'one instruction lives in a chunk other than the lesson\'s c3');
  assert.deepEqual(alternates.map((run) => run.trace.span.end - run.trace.span.start > run.trace.guarantee), [true, false], 'one instruction fits by its position, one is inside the guarantee');
});

test('each further input: the ruler draws out from word 0, each number dropping in at its own position as the line reaches it, and its own sentences and instruction grow from their first words', () => {
  for (const run of alternates) {
    const at = (position) => xAt(run.trace, position);
    const intro = stepOf(run, 'intro');
    const reaches = [];
    const firsts = {};
    const ys = {};
    const boxes = run.timeline.sentences.map(() => []);
    const names = run.timeline.sentences.map(() => []);
    const spans = [];
    for (const t of momentsIn(intro)) {
      const drawn = drawnFor(run, t);
      const line = drawn.paths.find((item) => item.kind === 'stroke' && item.color === COLOR.line && near(item.box[0], RX0) && near(item.box[1], RY) && near(item.box[3], RY));
      const reach = line ? line.box[2] : RX0;
      reaches.push(reach);
      for (const text of drawn.texts.filter((item) => /^\d+$/.test(item.text) && item.alpha > 0 && Math.abs(item.y - RY - 20) <= DROP + 1e-9)) {
        const position = Number(text.text);
        assert.ok(near(text.x, at(position)), `${run.label}: ${position} sits at its own position`);
        assert.ok(at(position) <= reach + 1e-6, `${run.label}: ${position} shows only once the line has reached it`);
        (ys[position] ??= []).push(text.y);
        firsts[position] ??= t;
      }
      run.timeline.sentences.forEach(([start, end, name], k) => {
        const box = drawn.paths.find((item) => item.kind === 'fill' && item.color === COLOR.panel && near(item.box[0], at(start) + 1) && near(item.box[1], RY - 30));
        if (box) boxes[k].push(width(box.box));
        const label = drawn.texts.find((item) => item.text === name && item.alpha > 0);
        if (label) { assert.ok(near(label.x, (at(start) + at(end)) / 2, 1e-6), `${run.label}: ${name} is centred over its sentence`); names[k].push(label.y); }
      });
      const span = drawn.paths.find((item) => item.kind === 'fill' && item.color === COLOR.amber && near(item.box[0], at(run.trace.span.start) + 1) && near(item.box[1], RY - 7));
      if (span) spans.push(width(span.box));
    }
    rising(reaches, 'the ruler');
    assert.ok(distinct(reaches) >= 8 && near(reaches[reaches.length - 1], RX1), `${run.label}: the ruler is seen drawn out to the last word`);
    const numbered = [];
    for (let position = 0; position <= run.trace.words; position += 1) if (position % 4 === 0 || position === run.trace.words) numbered.push(position);
    const positions = Object.keys(firsts).map(Number).sort((a, b) => a - b);
    assert.deepEqual(positions, numbered, `${run.label}: every fourth position and the last are numbered`);
    rising(positions.map((position) => firsts[position]), 'the numbers come in order');
    for (const position of positions) {
      rising(ys[position], `the number ${position}`);
      assert.ok(distinct(ys[position]) >= 4 && near(ys[position][ys[position].length - 1], RY + 20), `${run.label}: ${position} is seen dropping into place`);
    }
    run.timeline.sentences.forEach(([start, end, name], k) => {
      rising(boxes[k], name);
      assert.ok(distinct(boxes[k]) >= 5 && near(boxes[k][boxes[k].length - 1], at(end) - at(start) - 2), `${run.label}: ${name} is seen growing out to its last word`);
      rising(names[k], `the name ${name}`);
      assert.ok(distinct(names[k]) >= 4 && near(names[k][names[k].length - 1], RY - 18), `${run.label}: the name ${name} drops into place`);
    });
    const finished = drawnFor(run, run.timeline.duration);
    assert.equal(finished.paths.filter((item) => item.kind === 'fill' && item.color === COLOR.panel && near(item.box[1], RY - 30)).length, run.timeline.sentences.length, `${run.label}: one box for each of its sentences`);
    assert.deepEqual(finished.texts.filter((item) => /^S\d+$/.test(item.text)).map((item) => item.text), run.timeline.sentences.map(([, , name]) => name));
    rising(spans, 'the instruction');
    assert.ok(distinct(spans) >= 5 && near(spans[spans.length - 1], at(run.trace.span.end) - at(run.trace.span.start) - 2), `${run.label}: the instruction is seen growing out`);
  }
});

test('each further input: each window grows with its positions riding its end, the window at the edge drops its positions in, and the words it shares with the one before slide, hatched, straight down', () => {
  for (const run of alternates) {
    const at = (position) => xAt(run.trace, position);
    const beats = run.timeline.beats.filter((beat) => beat.kind === 'chunk');
    assert.equal(beats.length, run.trace.chunks.length);
    beats.forEach((beat) => {
      const chunk = run.trace.chunks[beat.index];
      const y = rowY(beat.index);
      const inside = labelInside(run.trace, chunk);
      const ends = [];
      const counts = [];
      const drops = [];
      for (const t of momentsIn(beat)) {
        const drawn = drawnFor(run, t);
        const bar = drawn.paths.find((item) => item.kind === 'fill' && item.color === COLOR.blue && near(item.box[0], at(chunk.start) + 1) && near(item.box[1], y));
        if (!bar) continue;
        ends.push(bar.box[2]);
        const label = drawn.texts.find((item) => item.text.startsWith(`${chunk.start} to `) && item.alpha > 0 && Math.abs(item.y - (y + BAR_H / 2 + 4)) <= DROP + 1e-9);
        if (!label) continue;
        if (inside) { assert.ok(near(label.x, at(chunk.end) - 8) && label.align === 'right', `${run.label}: inside the bar, against its end`); drops.push(label.y); continue; }
        const end = at(chunk.start) + (at(chunk.end) - at(chunk.start)) * sceneAt(run.timeline, run.trace, t).bars[beat.index].progress;
        assert.ok(near(label.x, end + 8, 1e-6), `${run.label}: the positions ride the end of the bar`);
        assert.ok(near(bar.box[2], Math.max(at(chunk.start) + 1, end - 1), 1e-6), 'that end is the bar\'s');
        const last = Number(label.text.split(' to ')[1]);
        assert.ok(last >= chunk.start && last < chunk.end && at(last) < end + 1e-6, `${run.label}: the count names a word the bar has reached (${label.text})`);
        counts.push(last);
      }
      rising(ends, `the bar of ${chunk.id}`);
      assert.ok(distinct(ends) >= 6 && near(ends[ends.length - 1], at(chunk.end) - 1), `${run.label}: ${chunk.id} is seen growing to its end`);
      if (inside) {
        rising(drops, `the positions of ${chunk.id}`);
        assert.ok(distinct(drops) >= 4 && near(drops[drops.length - 1], y + BAR_H / 2 + 4), `${run.label}: the positions of ${chunk.id} drop into place`);
      } else {
        rising(counts, `the count of ${chunk.id}`);
        assert.ok(new Set(counts).size >= 5 && counts[counts.length - 1] === chunk.end - 1, `${run.label}: the count of ${chunk.id} climbs to its last word`);
      }
      if (!beat.index) {
        for (const t of momentsIn(beat)) assert.equal(drawnFor(run, t).paths.filter((item) => item.kind === 'stroke' && item.color === COLOR.amber).length, 0, 'the first window shares nothing');
        return;
      }
      // The shared words: one hatch block, its lines at fixed places across the row, from the row before down into this one.
      const previous = run.trace.chunks[beat.index - 1];
      const ox0 = at(chunk.start);
      const ox1 = at(previous.end);
      const xs = [];
      for (let v = ox0 - BAR_H; v < ox1 + BAR_H; v += 7) xs.push(v);
      const tops = [];
      let first = null;
      for (const t of momentsIn(beat)) {
        const strokes = drawnFor(run, t).paths.filter((item) => item.kind === 'stroke' && item.color === COLOR.amber);
        const block = strokes.filter((item) => near(width(item.box), BAR_H) && near(item.box[3] - item.box[1], BAR_H) && xs.some((v) => near(item.box[0], v, 1e-6))
          && item.box[1] >= rowY(beat.index - 1) - 1e-6 && item.box[1] <= y + 1e-6);
        if (!block.length) continue;
        first ??= t;
        const top = block[0].box[1];
        assert.ok(block.every((item) => near(item.box[1], top, 1e-6)), 'the block moves as one');
        assert.equal(block.length, xs.length);
        block.forEach((item, k) => assert.ok(near(item.box[0], xs[k], 1e-6), 'straight down: every hatch line keeps its place across the row'));
        const outline = strokes.find((item) => near(item.box[0], ox0 + 1) && near(item.box[2], ox1 - 1) && near(item.box[3] - item.box[1], BAR_H));
        if (outline) assert.ok(near(outline.box[1], top, 1e-6), 'the outline travels with the block');
        else assert.ok(near(top, y, 1e-6), 'the outline goes only once the block has landed');
        tops.push(top);
      }
      rising(tops, `the shared words of ${chunk.id}`);
      assert.ok(distinct(tops) >= 5 && near(tops[0], rowY(beat.index - 1), 0.5) && near(tops[tops.length - 1], y), `${run.label}: the shared words of ${chunk.id} are seen sliding down out of ${previous.id}`);
      assert.ok(first >= beat.start + GROW_AT + GROW - 1e-9, 'only once the window is complete');
    });
    assert.deepEqual(run.trace.chunks.filter((chunk) => labelInside(run.trace, chunk)).map((chunk) => chunk.id), ['c5']);
  }
});

test('each further input: the instruction, ringed in green, drops into its own home chunk, and the words each overlap stores again fly to the storage line before it drops in', () => {
  for (const run of alternates) {
    const at = (position) => xAt(run.trace, position);
    const { span } = run.trace;
    const beat = stepOf(run, 'span');
    const row = Number(span.whole_in[0].slice(1)) - 1;
    const home = run.trace.chunks[row];
    assert.ok(home.start <= span.start && span.end <= home.end, `${run.label}: ${home.id} holds the instruction whole`);
    const left = at(span.start) - 2;
    const right = at(span.end) + 2;
    const tops = [];
    const widths = [];
    for (const t of momentsIn(beat)) {
      const ringed = drawnFor(run, t).paths.find((item) => item.kind === 'stroke' && item.color === COLOR.green && near((item.box[0] + item.box[2]) / 2, (left + right) / 2, 1e-6) && item.alpha > 0);
      if (ringed) { tops.push(ringed.box[1]); widths.push(width(ringed.box)); }
    }
    rising(widths.map((w) => -w), 'the ring');
    assert.ok(near(widths[0], right - left + 2 * CLOSE_IN, 0.6) && near(widths[widths.length - 1], right - left), `${run.label}: it closes in on the instruction`);
    rising(tops, 'the drop');
    assert.ok(distinct(tops) >= 8 && near(tops[0], RY - 10 - CLOSE_IN, 0.6) && near(tops[tops.length - 1], rowY(row) - 3), `${run.label}: it is seen dropping from the ruler into ${home.id}`);
    assert.equal(drawnFor(run, lastOf(beat)).paths.filter((item) => item.kind === 'stroke' && item.color === COLOR.green).length, 0, 'gone before the step ends');
    const storage = stepOf(run, 'storage');
    const lands = run.trace.chunks.slice(1).map((chunk, i) => {
      const from = { x: at(chunk.start) + 1, y: rowY(i + 1) + BAR_H / 2 - 3, w: at(run.trace.chunks[i].end) - at(chunk.start) - 2 };
      const to = { x: STORAGE_X - 14, y: FOOT_Y - 7, w: 8 };
      const shares = [];
      let last = null;
      for (const t of momentsIn(storage)) {
        for (const token of drawnFor(run, t).rects.filter((item) => item.color === COLOR.amber && near(item.h, 6))) {
          const share = (token.x - from.x) / (to.x - from.x);
          if (share < -1e-9 || share > 1 + 1e-9 || !near(token.y, from.y + (to.y - from.y) * share, 1e-6) || !near(token.w, from.w + (to.w - from.w) * share, 1e-6)) continue;
          shares.push(share);
          last = t;
        }
      }
      rising(shares, `the words ${chunk.id} stores again`);
      assert.ok(distinct(shares.map((share) => share * 100)) >= 5 && shares[0] < 0.2 && shares[shares.length - 1] > 0.8, `${run.label}: the words ${chunk.id} stores again are seen flying to the storage line`);
      return last;
    });
    rising(lands, 'one block after another');
    assert.equal(new Set(lands).size, run.trace.chunks.length - 1);
    for (const t of momentsIn(storage)) assert.ok(drawnFor(run, t).rects.filter((item) => item.color === COLOR.amber).length <= run.trace.chunks.length - 1, 'no block but the overlaps');
    const landed = storage.start + TOKEN_AT + (run.trace.chunks.length - 2) * TOKEN_EACH + TOKEN_FLY;
    const match = (item) => item.text === `${run.trace.stored_words} stored for ${run.trace.words}: ${run.trace.factor.toFixed(2)}x the text to embed`;
    for (const t of momentsIn(storage)) if (t < landed - 1e-9) assert.ok(!drawnFor(run, t).texts.some((item) => match(item) && item.alpha > 0), 'the storage line waits for the last block');
    dropsInFor(run, match, storage, `${run.label}: the storage line`, FOOT_Y);
    assert.equal(run.trace.stored_words - run.trace.words, (run.trace.chunks.length - 1) * run.trace.overlap, 'the blocks are the difference: each overlap stores its words again');
  }
});

test('each further input: what shipped draws its own red boundaries down through the rows and rings the instruction they cut, the cursor steps a stride at a time, and the practice frame grows from the hit to its neighbours', () => {
  for (const run of alternates) {
    const at = (position) => xAt(run.trace, position);
    const tr = run.trace;
    const top = RY - 36;
    const bottom = ROW0 + tr.chunks.length * ROW_H;
    const starts = [];
    for (let position = tr.window; position < tr.words; position += tr.window) starts.push(position);
    assert.deepEqual(tr.no_overlap.chunks.slice(1).map((chunk) => chunk.start), starts, `${run.label}: a boundary at every ${tr.window}th word`);
    for (const [beat, from] of [[stepOf(run, 'intro'), INTRO_LATE_AT], [stepOf(run, 'shipped'), 0]]) {
      const firsts = starts.map((start) => {
        const lengths = [];
        let first = null;
        for (const t of momentsIn(beat, from)) {
          const line = drawnFor(run, t).paths.find((item) => item.kind === 'stroke' && item.color === COLOR.red && near(item.box[0], at(start)) && near(item.box[2], at(start)) && item.alpha > 0);
          if (line) { assert.ok(near(line.box[1], top), 'from the top'); lengths.push(line.box[3] - top); first ??= t; }
        }
        rising(lengths, `the boundary at ${start}`);
        assert.ok(distinct(lengths) >= 5 && near(lengths[lengths.length - 1], bottom - top), `${run.label}: the boundary at ${start} is seen drawn down through every row (${beat.kind})`);
        return first;
      });
      rising(firsts, 'the boundaries come one after another');
      assert.equal(new Set(firsts).size, firsts.length);
      const drawn = drawnFor(run, lastOf(beat));
      const lines = drawn.paths.filter((item) => item.kind === 'stroke' && item.color === COLOR.red && near(width(item.box), 0) && item.alpha > 0);
      assert.deepEqual(lines.map((item) => item.box[0]), starts.map(at), `${run.label}: its own boundaries and no other (${beat.kind})`);
      dropsInFor(run, (item) => item.text === `no-overlap boundary at ${tr.no_overlap.boundary} cuts the instruction`, beat, `${run.label}: the label (${beat.kind})`, bottom + 14, from);
      assert.ok(near(drawn.texts.find((item) => item.text.startsWith('no-overlap boundary')).x, at(tr.no_overlap.boundary)), 'the label stands under the boundary that cuts');
    }
    assert.ok(tr.span.start < tr.no_overlap.boundary && tr.no_overlap.boundary < tr.span.end, `${run.label}: the boundary falls inside the instruction`);
    const shipped = stepOf(run, 'shipped');
    const left = at(tr.span.start) - 2;
    const right = at(tr.span.end) + 2;
    const widths = [];
    for (const t of momentsIn(shipped)) {
      const ringed = drawnFor(run, t).paths.find((item) => item.kind === 'stroke' && item.color === COLOR.red && near((item.box[0] + item.box[2]) / 2, (left + right) / 2, 1e-6) && width(item.box) > 1 && item.alpha > 0);
      if (ringed) widths.push(width(ringed.box));
    }
    rising(widths.map((w) => -w), 'the ring');
    assert.ok(distinct(widths) >= 5 && near(widths[0], right - left + 2 * CLOSE_IN, 0.6) && near(widths[widths.length - 1], right - left), `${run.label}: the ring is seen closing in on the instruction`);
    // The outro's cursor, on the straight way from each window's start to the next.
    const outro = stepOf(run, 'outro');
    const chunkStarts = tr.chunks.map((chunk) => chunk.start);
    chunkStarts.slice(1).forEach((start, k) => assert.equal(start - chunkStarts[k], tr.stride, 'each window starts a stride after the one before'));
    const seen = [];
    for (const t of momentsIn(outro)) {
      const cursor = drawnFor(run, t).paths.find((item) => item.kind === 'stroke' && item.color === COLOR.ink && near(width(item.box), 0) && near(item.box[3] - item.box[1], BAR_H + 8) && item.alpha > 0);
      if (cursor) seen.push([cursor.box[0], cursor.box[1] + 4]);
    }
    for (const [cx, cy] of seen) {
      const k = Math.min(Math.floor((cy - ROW0) / ROW_H + 1e-9), chunkStarts.length - 2);
      const f = (cy - rowY(k)) / ROW_H;
      assert.ok(near(cx, at(chunkStarts[k]) + (at(chunkStarts[k + 1]) - at(chunkStarts[k])) * f, 1e-6), `${run.label}: on the straight way from one start to the next`);
    }
    rising(seen.map(([cx]) => cx), 'the cursor');
    assert.ok(distinct(seen.map(([cx]) => cx)) >= 10 && near(seen[0][0], at(chunkStarts[0])) && near(seen[seen.length - 1][0], at(chunkStarts[chunkStarts.length - 1])), `${run.label}: the cursor is seen stepping from the first start to the last`);
    // The practice: the outlines close in on the sentence and the hit, their labels drop in, and the frame grows.
    const p = tr.practice;
    const intro = stepOf(run, 'practice-intro');
    const practice = stepOf(run, 'practice');
    const hitRow = Number(p.hit.slice(1)) - 1;
    const sentenceW = at(p.sentence.end) - at(p.sentence.start) - 2;
    const hitW = at(p.alone.end) - at(p.alone.start);
    const sentences = [];
    const hits = [];
    for (const t of momentsIn(intro)) {
      const drawn = drawnFor(run, t);
      const sentence = drawn.strokes.find((item) => item.color === COLOR.ink && item.y < RY && item.alpha > 0);
      const hit = drawn.strokes.find((item) => item.color === COLOR.ink && item.y > ROW0 - 20 && item.alpha > 0);
      if (sentence) { assert.ok(near(sentence.x + sentence.w / 2, at(p.sentence.start) + 1 + sentenceW / 2, 1e-6), `${run.label}: the sentence outline closes on its centre`); sentences.push(sentence.w); }
      if (hit) { assert.ok(near(hit.x + hit.w / 2, at(p.alone.start) + hitW / 2, 1e-6) && near(hit.y + hit.h / 2, rowY(hitRow) + BAR_H / 2, 1e-6), `${run.label}: the hit outline closes on its centre`); hits.push(hit.w); }
    }
    for (const [list, rest, what] of [[sentences, sentenceW, 'the sentence'], [hits, hitW, 'the hit']]) {
      rising(list.map((w) => -w), what);
      assert.ok(distinct(list) >= 5 && near(list[0], rest + 2 * CLOSE_IN, 0.6) && near(list[list.length - 1], rest), `${run.label}: ${what} outline is seen closing in`);
    }
    dropsInFor(run, (item) => item.text === `sentence ${p.sentence.start} to ${p.sentence.end - 1}`, intro, `${run.label}: the sentence label`, RY + 62);
    dropsInFor(run, (item) => item.text === `hit ${p.hit}`, intro, `${run.label}: the hit label`, rowY(hitRow) + BAR_H / 2 + 4);
    const frames = [];
    for (const t of momentsIn(practice)) {
      const drawn = drawnFor(run, t);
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
    assert.deepEqual([firstRow, lastRow], [hitRow - 1, hitRow + 1], `${run.label}: the hit and its two neighbours`);
    assert.ok(frames[0][0] > at(p.alone.start) - 2 - 0.1 * (at(p.alone.start) - at(p.expanded.start)) && frames[0][2] < at(p.alone.end) + 2 + 0.1 * (at(p.expanded.end) - at(p.alone.end)), `${run.label}: it starts on the hit`);
    assert.deepEqual(frames[frames.length - 1].map((v) => Number(v.toFixed(6))), [at(p.expanded.start) - 2, rowY(firstRow) - 6, at(p.expanded.end) + 2, rowY(lastRow) + BAR_H + 6].map((v) => Number(v.toFixed(6))));
    assert.ok(distinct(frames.map((box) => box[2] - box[0])) >= 8, `${run.label}: the frame is seen growing`);
    assert.ok(p.expanded.start <= p.sentence.start && p.sentence.end <= p.expanded.end, 'and it holds the whole sentence');
    const finished = drawnFor(run, run.timeline.duration);
    assert.equal(finished.rects.filter((item) => item.color === COLOR.amber).length, 0, 'no block in flight');
    assert.equal(finished.paths.filter((item) => item.kind === 'stroke' && (item.color === COLOR.red || item.color === COLOR.ink)).length, 0, 'no ring and no cursor');
    assert.equal(finished.paths.filter((item) => item.kind === 'stroke' && item.color === COLOR.amber && !near(width(item.box), BAR_H)).length, 0, 'no outline around a shared block');
    assert.equal(finished.paths.filter((item) => item.kind === 'stroke' && item.color === COLOR.green).length, 1, 'only the practice frame');
  }
});

// The box a text takes: 0.6 em a character, from 0.78 em above its baseline to 0.22 em below.
const boxOf = (item) => {
  const size = Number(/(\d+)px/.exec(item.font)[1]);
  const w = 0.6 * size * item.text.length;
  const x0 = item.align === 'center' ? item.x - w / 2 : item.align === 'right' ? item.x - w : item.x;
  return [x0, item.y - 0.78 * size, x0 + w, item.y + 0.22 * size];
};
const meets = (a, b, pad = 0) => Math.min(a[2], b[2]) - Math.max(a[0], b[0]) > -pad && Math.min(a[3], b[3]) - Math.max(a[1], b[1]) > -pad;
// The texts of one frame that crowd. In motion, by the site's every-frame audit (scripts/qa/lesson-text-frames.mjs): a
// text of alpha 0.3 or more past an edge, or two of alpha 0.6 or more sharing a quarter of the smaller one's box, since
// a text that glides across another is motion and not a defect. On a frame a reader rests on, strictly: any visible
// text past an edge, and any two visible texts that meet at all.
const crowdedIn = (drawn, strict) => {
  const texts = drawn.texts.filter((item) => item.alpha > 0 && item.text.trim()).map((item) => ({ item, box: boxOf(item) }));
  const out = [];
  texts.forEach(({ item, box }, i) => {
    if ((strict || item.alpha >= 0.3) && (box[0] < 0 || box[1] < 0 || box[2] > W || box[3] > H)) out.push(`"${item.text}" leaves the canvas`);
    texts.slice(i + 1).forEach((other) => {
      if (strict) { if (meets(box, other.box)) out.push(`"${item.text}" meets "${other.item.text}"`); return; }
      if (item.alpha < 0.6 || other.item.alpha < 0.6) return;
      const w = Math.min(box[2], other.box[2]) - Math.max(box[0], other.box[0]);
      const h = Math.min(box[3], other.box[3]) - Math.max(box[1], other.box[1]);
      const smaller = Math.min((box[2] - box[0]) * (box[3] - box[1]), (other.box[2] - other.box[0]) * (other.box[3] - other.box[1]));
      if (w > 0 && h > 0 && (w * h) / smaller >= 0.25) out.push(`"${item.text}" overlaps "${other.item.text}"`);
    });
  });
  return out;
};
// The frames a reader rests on: where each step starts and ends, and the finished picture.
const restingOf = (run) => [...new Set([...run.timeline.beats.flatMap((beat) => [beat.start, lastOf(beat)]), run.timeline.duration])];
// Every red boundary that passes within 8 px of a text beside it, but for the ruler's number at its own position and
// the instruction label, which the boundary that cuts the instruction runs through on purpose.
const tightAt = (run, drawn) => {
  const out = [];
  for (const line of drawn.paths.filter((item) => item.kind === 'stroke' && item.color === COLOR.red && near(width(item.box), 0) && item.alpha > 0)) {
    const position = Math.round(((line.box[0] - RX0) / (RX1 - RX0)) * run.trace.words);
    for (const item of drawn.texts.filter((each) => each.alpha > 0)) {
      const box = boxOf(item);
      if (box[3] < line.box[1] || box[1] > line.box[3]) continue;
      if (item.text === String(position) || (position === run.trace.no_overlap.boundary && item.text.startsWith('instruction '))) continue;
      const gap = Math.max(box[0] - line.box[0], line.box[0] - box[2]);
      if (gap < 8) out.push(`the boundary at ${position} passes ${gap.toFixed(1)} px from "${item.text}"`);
    }
  }
  return out;
};
// The texts within 2 px of an edge of the green practice frame.
const onFrameEdges = (drawn) => {
  const [x0, y0, x1, y1] = drawn.paths.find((item) => item.kind === 'stroke' && item.color === COLOR.green).box;
  const edges = [[x0, y0, x0, y1], [x1, y0, x1, y1], [x0, y0, x1, y0], [x0, y1, x1, y1]];
  return drawn.texts.filter((item) => item.alpha > 0 && edges.some((edge) => meets(boxOf(item), edge, 2))).map((item) => item.text);
};

test('the layout detectors, pointed at the lesson\'s own frames, find no crowded texts but one in motion, and only its two known tight spots beside the boundary at 36', () => {
  for (let t = 0; t <= timeline.duration + 1e-9; t += 0.1) assert.deepEqual(crowdedIn(drawnFor(lessonRun, t), false), [], `the lesson at ${t.toFixed(1)} s`);
  for (const t of restingOf(lessonRun)) assert.deepEqual(crowdedIn(drawnFor(lessonRun, t), true), [], `the lesson at rest at ${t.toFixed(2)} s`);
  // In motion, the sentence label drops in through the instruction label above it as it fades in: the strict rule sees
  // that, and the site's rule, which reads it as motion, does not.
  const dropping = drawnFor(lessonRun, beatOf('practice-intro').start + 0.2);
  assert.deepEqual(crowdedIn(dropping, true), ['"instruction 22 to 27" meets "sentence 20 to 31"']);
  assert.deepEqual(crowdedIn(dropping, false), []);
  assert.deepEqual(tightAt(lessonRun, drawnFor(lessonRun, lastOf(beatOf('intro')))), ['the boundary at 36 passes 4.3 px from "S4"']);
  assert.deepEqual(tightAt(lessonRun, drawnFor(lessonRun, lastOf(beatOf('shipped')))), ['the boundary at 36 passes 4.3 px from "S4"', 'the boundary at 36 passes 5.5 px from "32 to 38"']);
  assert.deepEqual(onFrameEdges(drawnFor(lessonRun, timeline.duration)), []);
});

test('each further input: every text stays on the canvas and apart from the others, in motion by the site\'s rule and strictly at rest, the red boundaries keep clear of every text but their own, and the practice frame of every text', () => {
  for (const run of alternates) {
    for (let t = 0; t <= run.timeline.duration + 1e-9; t += 0.1) assert.deepEqual(crowdedIn(drawnFor(run, t), false), [], `${run.label} at ${t.toFixed(1)} s`);
    for (const t of restingOf(run)) assert.deepEqual(crowdedIn(drawnFor(run, t), true), [], `${run.label} at rest at ${t.toFixed(2)} s`);
    for (const kind of ['intro', 'shipped']) assert.deepEqual(tightAt(run, drawnFor(run, lastOf(stepOf(run, kind)))), [], `${run.label}: ${kind}`);
    const finished = drawnFor(run, run.timeline.duration);
    assert.deepEqual(onFrameEdges(finished), [], run.label);
    const numbers = finished.texts.filter((item) => /^\d+$/.test(item.text)).map(boxOf).sort((a, b) => a[0] - b[0]);
    numbers.slice(1).forEach((box, k) => assert.ok(box[0] - numbers[k][2] >= 4, `${run.label}: the ruler numbers keep 4 px apart`));
  }
});
