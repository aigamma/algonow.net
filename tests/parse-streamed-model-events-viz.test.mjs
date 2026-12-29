// The lesson animation must replay the real line buffer: its trace is compared
// with the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, readStream, shipped, W, H } from '../scenarios/parse-streamed-model-events/visuals/streamModel.js';
import { DROP, CLOSE_IN, COLOR, STRIP_Y, CHUNK_W, CHUNK_X0, BUF_X, BUF_Y, LOG_X, LOG_Y, OUT_Y, LOG_ROWS, LOG_PITCH, SHRINK, appendPath } from '../scenarios/parse-streamed-model-events/visuals/streamModel.js';
import { near, motionRecorder } from './helpers/lesson-motion.mjs';

const read = (relative) => JSON.parse(fs.readFileSync(new URL(relative, import.meta.url), 'utf8'));
const data = read('../scenarios/parse-streamed-model-events/python/fixtures/chunks.json');
const expected = read('../scenarios/parse-streamed-model-events/python/fixtures/expected-trace.json');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const REPLY = 'Restart the worker, then set the timeout.';

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.equal(trace.text, REPLY);
  assert.equal(trace.events, 6);
  assert.deepEqual(trace.steps.map((step) => step.waiting), [0, 0, 11, 0, 0, 40]);
  assert.deepEqual(trace.shipped, { crashed_at: 2, delivered: 'Restart ' });
  const whole = data.chunks.join('');
  for (const cut of [1, 5, 12, 29, 40, 81, 100, whole.length - 1]) {
    const result = readStream([whole.slice(0, cut), whole.slice(cut)]);
    assert.equal(result.text, REPLY, `cut at ${cut}`);
  }
  assert.equal(readStream([...whole]).text, REPLY, 'one character at a time');
  assert.throws(() => readStream(['data: {"delta": "x"\n\n']), /malformed event/);
  assert.throws(() => readStream(['data: {"delta": "x"}\n\n']), /without \[DONE\]/);
  assert.deepEqual(shipped([data.chunks[0], data.chunks[2]]), { crashed_at: 2, delivered: 'Restart ' });
});

test('the timeline is a reading pace and complete: no beat under a second, under half a minute in all', () => {
  assert.ok(timeline.duration >= 22 && timeline.duration <= 40, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 1, `${beat.kind} lasts ${beat.duration} seconds`);
  for (const beat of timeline.beats.filter((b) => b.kind === 'chunk')) assert.ok(beat.duration >= 2 && beat.duration <= 3, 'a steady beat per chunk');
  assert.equal(timeline.beats.filter((beat) => beat.kind === 'chunk').length, 6);
  assert.deepEqual(kinds.filter((kind) => kind !== 'chunk'), ['intro', 'outro', 'shipped', 'practice-intro', 'practice']);
});

test('captions state the measured lines, deltas, and waits, and the final scene holds the practice result', () => {
  const captions = timeline.beats.map((beat) => `${beat.caption} ${beat.captionLate || ''}`).join(' ');
  for (const phrase of ['6 network chunks of one streamed reply', 'Chunk 2 was not one JSON document, so the stream died with "Restart " delivered',
    'Chunk 1 (29 characters): 2 lines released, 1 text event, "Restart "; 0 waiting. Text so far: "Restart "',
    'Chunk 2 (52 characters): 4 lines released, 2 text events, "the " and "worker"; 0 waiting',
    'Chunk 3 (11 characters): 0 lines released, no line break yet, so nothing is released and 11 characters wait in the buffer',
    'Chunk 4 (30 characters) completes the split event: 4 lines released, 1 text event, ", then "; a keepalive comment, skipped; 0 waiting',
    'Chunk 6 (92 characters): 3 lines released, a usage event with no text; the end marker, so reading stops and the 40 characters after it are never read',
    '6 events, 41 characters of reply', 'carries 9 output tokens']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  const end = sceneAt(timeline, trace, timeline.duration);
  assert.equal(end.text, REPLY);
  assert.equal(end.eventsSoFar, 6);
  assert.equal(end.consumed, 6);
  assert.equal(end.done, true);
  assert.equal(end.waiting, 40);
  assert.equal(end.practiceAlpha, 1);
  assert.equal(end.finished, true);
});

test('each chunk beat appends, releases its lines in order, and ends with the fixture buffer and text', () => {
  for (const beat of timeline.beats.filter((b) => b.kind === 'chunk')) {
    const step = expected.steps[beat.index];
    const scene = sceneAt(timeline, trace, beat.start + beat.duration - 0.01);
    assert.equal(scene.consumed, beat.index + 1, `chunk ${step.chunk} consumed`);
    assert.equal(scene.buffer, step.remaining, `chunk ${step.chunk} buffer`);
    assert.equal(scene.text, step.text, `chunk ${step.chunk} text`);
    assert.equal(scene.released.length, expected.steps.slice(0, beat.index + 1).reduce((sum, s) => sum + s.lines.length, 0));
    const early = sceneAt(timeline, trace, beat.start + 0.05);
    assert.equal(early.consumed, beat.index);
    assert.equal(early.chunks[beat.index].state, 'next');
    const appended = sceneAt(timeline, trace, beat.start + 0.55);
    assert.equal(appended.buffer, step.appended, `chunk ${step.chunk} appended before any release`);
    assert.equal(appended.chunks[beat.index].state, 'current');
    if (step.lines.length > 1) {
      const partial = sceneAt(timeline, trace, beat.start + 0.6 + 0.3 * 1.5);
      assert.equal(partial.released.length - expected.steps.slice(0, beat.index).reduce((sum, s) => sum + s.lines.length, 0), 1, `chunk ${step.chunk} releases one line at a time`);
    }
  }
  const shippedScene = sceneAt(timeline, trace, timeline.beats.find((b) => b.kind === 'shipped').start + 1.5);
  assert.equal(shippedScene.shippedAlpha, 1);
});

test('every sampled moment is consistent: released lines only accumulate, text is a prefix of the reply, captions present', () => {
  let released = 0;
  for (let t = 0; t <= timeline.duration; t += 0.25) {
    const scene = sceneAt(timeline, trace, t);
    assert.ok(scene.caption.length > 20, `caption at ${t}`);
    assert.ok(scene.released.length >= released, `lines vanished at ${t}`);
    released = scene.released.length;
    assert.ok(REPLY.startsWith(scene.text), `text ${JSON.stringify(scene.text)} at ${t}`);
    assert.equal(scene.chunks.length, 6);
    assert.ok(scene.waiting >= 0);
    for (const alpha of [scene.shippedAlpha, scene.practiceAlpha]) assert.ok(alpha >= 0 && alpha <= 1);
  }
});

test('drawScene runs against a bare 2D context at sampled moments', () => {
  const calls = new Set();
  const ctx = new Proxy({}, {
    get: (target, key) => (key === 'canvas' ? { width: W, height: H } : (...args) => { calls.add(String(key)); return undefined; }),
    set: () => true,
  });
  for (const t of [0, 1, 2, 3, 4, 5.5, 7, 8.5, 10, 12, 13.5, 15, 16.5, 18, 19.5, 21, 23, 25, timeline.duration]) {
    drawScene(ctx, sceneAt(timeline, trace, t), trace);
  }
  for (const needed of ['fillRect', 'fillText', 'stroke', 'fill', 'beginPath']) assert.ok(calls.has(needed), needed);
});

// ---------------------------------------------------------------- motion

// The recorder takes a rounded rectangle as the rectangle it rounds, so the cards and outlines are seen.
const drawnAt = (seconds) => {
  const out = motionRecorder(W, H);
  const ctx = new Proxy(out.ctx, {
    get: (target, key) => (key === 'roundRect' ? (x, y, w, h) => target.rect(x, y, w, h) : target[key]),
    set: (target, key, value) => { target[key] = value; return true; },
  });
  drawScene(ctx, sceneAt(timeline, trace, seconds), trace);
  return out;
};
const scene = (seconds) => sceneAt(timeline, trace, seconds);
const rising = (values, what) => values.forEach((value, step) => step === 0 || assert.ok(value >= values[step - 1] - 1e-9, `${what} only goes one way`));
const distinct = (values) => new Set(values.map((value) => value.toFixed(2))).size;
const span = (from, to, every = 0.02) => { const out = []; for (let t = from; t <= to + 1e-9; t += every) out.push(t); return out; };
const momentsIn = (beat) => span(beat.start, beat.start + beat.duration - 1e-6);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const chunkBeats = timeline.beats.filter((beat) => beat.kind === 'chunk');
const kindColor = (kind) => (kind === 'event' ? COLOR.green : (kind === 'done' ? COLOR.amber : (kind === 'usage' ? COLOR.blue : COLOR.dim)));
const rowY = (index) => LOG_Y + 36 + Math.min(index, LOG_ROWS - 1) * LOG_PITCH;
const before = (index) => expected.steps.slice(0, index).reduce((sum, step) => sum + step.lines.length, 0);

test('the chunks drop into the arrival strip one by one', () => {
  const firsts = trace.chunks.map((chunk) => {
    const ys = [];
    let first = null;
    for (const t of momentsIn(beatOf('intro'))) {
      const label = drawnAt(t).texts.find((item) => item.text === `chunk ${chunk.number}` && near(item.x, CHUNK_X0 + (chunk.number - 1) * (CHUNK_W + 10) + 8) && item.alpha > 0);
      if (label) { ys.push(label.y); first ??= t; }
    }
    rising(ys, `chunk ${chunk.number}`);
    assert.ok(distinct(ys) >= 5 && near(ys[0], STRIP_Y + 16 - DROP, 0.5) && near(ys[ys.length - 1], STRIP_Y + 16), `chunk ${chunk.number} is seen dropping in`);
    return first;
  });
  rising(firsts, 'the chunks drop in in arrival order');
  assert.equal(new Set(firsts).size, trace.chunks.length);
});

test("in each beat a copy of the chunk's card glides straight down into the buffer, landing as its characters appear there", () => {
  chunkBeats.forEach((beat) => {
    const number = beat.index + 1;
    const { from, to } = appendPath(number);
    const shares = [];
    let landed = null;
    for (const t of momentsIn(beat)) {
      const copy = drawnAt(t).paths.find((item) => item.kind === 'fill' && item.color === COLOR.blue && (item.box[2] - item.box[0] < CHUNK_W - 1e-6 || item.box[1] > STRIP_Y + 1e-6));
      const now = scene(t);
      if (copy) {
        const share = (copy.box[0] - from.x) / (to.x - from.x);
        assert.ok(near(copy.box[1], from.y + (to.y - from.y) * share, 1e-6), `chunk ${number}'s card keeps to its straight way`);
        assert.ok(near(copy.box[2] - copy.box[0], CHUNK_W * (1 + (SHRINK - 1) * share), 1e-6), 'and shrinks as it goes');
        assert.notEqual(now.buffer, expected.steps[beat.index].appended, 'the buffer waits for the chunk to land');
        shares.push(share);
      } else if (shares.length && landed === null) {
        landed = t;
        assert.equal(now.buffer, expected.steps[beat.index].appended, `chunk ${number}'s characters appear as it lands`);
      }
    }
    rising(shares, `chunk ${number}'s card`);
    assert.ok(distinct(shares) >= 5 && shares[0] < 0.2 && shares[shares.length - 1] > 0.8 && landed !== null, `chunk ${number}'s card is seen gliding into the buffer`);
  });
});

test('each released line slides one at a time from the head of the buffer into its row of the log, and the newest delta drops into the reply', () => {
  chunkBeats.forEach((beat) => {
    const step = expected.steps[beat.index];
    const starts = [];
    const ends = [];
    step.lines.forEach((line, k) => {
      const index = before(beat.index) + k;
      const shares = [];
      let first = null;
      let last = null;
      for (const t of momentsIn(beat)) {
        // A line is released every RELEASE_EACH seconds and slides for as long, so only the newest can be on its way.
        if (scene(t).released.length !== index + 1) continue;
        const drawn = drawnAt(t);
        const kind = drawn.texts.find((item) => item.text === line.kind && item.color === kindColor(line.kind) && item.x > BUF_X + 12 + 1e-6 && item.x < LOG_X + 12 - 1e-6);
        if (!kind) continue;
        const share = (kind.x - BUF_X - 12) / (LOG_X - BUF_X);
        assert.ok(near(kind.y, BUF_Y + 40 + (rowY(index) - BUF_Y - 40) * share, 1e-6), `line ${index + 1} slides straight to its row`);
        assert.ok(drawn.texts.some((item) => near(item.x, kind.x + 68) && near(item.y, kind.y)), 'what it carried travels with it');
        assert.ok(drawn.paths.some((item) => item.kind === 'fill' && item.color === COLOR.chip && item.alpha > 0 && item.box[0] < kind.x && item.box[1] < kind.y - 8 && item.box[3] > kind.y),
          'on a backing chip, so it reads clearly over the text it passes');
        shares.push(share);
        first ??= t;
        last = t;
      }
      rising(shares, `line ${index + 1}`);
      assert.ok(distinct(shares) >= 5 && shares[0] < 0.2 && shares[shares.length - 1] > 0.8, `line ${index + 1} (${line.kind}) is seen sliding into the log`);
      starts.push(first);
      ends.push(last);
      if (line.kind === 'event') {
        const old = step.text.slice(0, step.text.length - step.lines.slice(k).filter((rest) => rest.kind === 'event').reduce((sum, rest) => sum + rest.delta.length, 0));
        const ys = [];
        for (const t of momentsIn(beat)) {
          const delta = drawnAt(t).texts.find((item) => item.text === line.delta && item.color === COLOR.ink && near(item.x, BUF_X + 12 + old.length * 12 * 0.6) && item.alpha > 0 && item.y <= OUT_Y + 22 + 1e-9);
          if (delta && delta.y < OUT_Y + 22 - 1e-9) ys.push(delta.y);
        }
        rising(ys, `the delta ${JSON.stringify(line.delta)}`);
        assert.ok(distinct(ys) >= 5, `the delta ${JSON.stringify(line.delta)} is seen dropping into the reply`);
      }
    });
    for (let k = 1; k < starts.length; k += 1) assert.ok(starts[k] > ends[k - 1], 'one line at a time');
    assert.equal(drawnAt(beat.start + beat.duration - 0.01).paths.filter((item) => item.color === COLOR.chip).length, 0, 'every chip is gone once its line has landed');
  });
});

test('when the log is full its rows scroll up as each new line comes, and the top line leaves', () => {
  const total = expected.steps.reduce((sum, step) => sum + step.lines.length, 0);
  assert.ok(total > LOG_ROWS, 'the run releases more lines than the log shows');
  const beat = chunkBeats[chunkBeats.length - 1];
  const ys = [];
  for (const t of momentsIn(beat)) {
    const now = scene(t);
    if (now.released.length <= LOG_ROWS) continue;
    const top = now.released[now.released.length - LOG_ROWS];
    const label = drawnAt(t).texts.find((item) => item.text === top.kind && near(item.x, LOG_X + 12) && item.alpha === 1 && item.y >= rowY(0) - 1e-9 && item.y <= rowY(1) + 1e-9);
    ys.push([now.released.length, label.y]);
  }
  for (const count of [...new Set(ys.map(([count]) => count))]) {
    const seen = ys.filter(([each]) => each === count).map(([, y]) => y);
    rising(seen.map((y) => -y), `the rows as line ${count} comes`);
    assert.ok(distinct(seen) >= 5 && near(seen[0], rowY(0) + LOG_PITCH, 0.5) && near(seen[seen.length - 1], rowY(0), 0.5), `the rows are seen scrolling up as line ${count} comes`);
  }
});

test('what shipped drops in, and a red ring closes in on the chunk where it crashed and leaves before the step ends', () => {
  const beat = beatOf('shipped');
  const x = CHUNK_X0 + (trace.shipped.crashed_at - 1) * (CHUNK_W + 10);
  const ys = [];
  const widths = [];
  for (const t of momentsIn(beat)) {
    const drawn = drawnAt(t);
    const line = drawn.texts.find((item) => item.text.startsWith('what shipped: crashed at chunk') && item.alpha > 0);
    if (line) ys.push(line.y);
    const ring = drawn.paths.find((item) => item.kind === 'stroke' && item.color === COLOR.red && near((item.box[0] + item.box[2]) / 2, x + CHUNK_W / 2, 1e-6) && item.alpha > 0);
    if (ring) widths.push(ring.box[2] - ring.box[0]);
  }
  rising(ys, 'the line on what shipped');
  assert.ok(distinct(ys) >= 5 && near(ys[ys.length - 1], OUT_Y + 58), 'what shipped drops in');
  rising(widths.map((w) => -w), 'the ring');
  assert.ok(distinct(widths) >= 5 && near(widths[0], CHUNK_W + 2 * CLOSE_IN, 0.6) && near(widths[widths.length - 1], CHUNK_W), `the ring is seen closing in on chunk ${trace.shipped.crashed_at}`);
  assert.equal(drawnAt(beat.start + beat.duration - 0.01).paths.filter((item) => item.kind === 'stroke' && item.color === COLOR.red && item.box[1] < STRIP_Y + 50).length, 0, 'it is gone before the step ends');
});

test('in the practice the usage tag flies from its line in the log down to the captured usage, which then drops in', () => {
  const beat = beatOf('practice');
  const shown = scene(beat.start).released.slice(-LOG_ROWS);
  const from = { x: LOG_X + 12, y: rowY(shown.findIndex((line) => line.kind === 'usage')) };
  const to = { x: LOG_X, y: OUT_Y + 84 - DROP };
  const shares = [];
  const ys = [];
  let landed = -Infinity;
  let dropped = null;
  for (const t of momentsIn(beat)) {
    const drawn = drawnAt(t);
    const tag = drawn.texts.find((item) => item.text === 'usage' && item.color === COLOR.blue && item.y > from.y + 1e-6);
    if (tag) {
      const share = (tag.y - from.y) / (to.y - from.y);
      assert.ok(near(tag.x, from.x + (to.x - from.x) * share, 1e-6), 'the tag flies straight');
      shares.push(share);
      landed = t;
    }
    const line = drawn.texts.find((item) => item.text.startsWith('usage captured: ') && item.alpha > 0);
    if (line) { ys.push(line.y); dropped ??= t; }
  }
  rising(shares, 'the usage tag');
  assert.ok(distinct(shares) >= 5 && shares[shares.length - 1] > 0.8, 'the usage tag is seen flying down');
  rising(ys, 'the captured usage');
  assert.ok(distinct(ys) >= 5 && near(ys[0], to.y, 0.5) && near(ys[ys.length - 1], OUT_Y + 84) && dropped > landed, 'the captured usage drops in from where the tag landed');
});
