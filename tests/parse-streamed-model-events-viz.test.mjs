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

// ------------------------------------------------------------------ further inputs
// After each rest the figure reads two further streams, each traced by the Python solution in alternate-traces.json:
// five chunks where what shipped crashes on half an event and the usage comes with the last text event, then six
// chunks where one chunk completes a split event and starts the next. Each must replay its stored trace; its captions
// must state its own chunks, lines, waits, crash and usage; its cards, lines, deltas, rows, ring and usage tag must move
// as the lesson's do, at its own places; and every text must stay on the canvas and apart from the others.
const alternateTraces = read('../scenarios/parse-streamed-model-events/python/fixtures/alternate-traces.json');
const alternates = read('../scenarios/parse-streamed-model-events/python/fixtures/alternate-inputs.json').map((input, index) => {
  const own = buildTrace(input);
  return { label: `input ${index + 2}`, data: input, stored: alternateTraces[index], trace: own, timeline: buildTimeline(own) };
});
const lessonRun = { label: 'the lesson', data, stored: expected, trace, timeline };
// The recorder takes a rounded rectangle as the rectangle it rounds, as drawnAt does for the lesson's own run.
const drawnFor = (run, seconds) => {
  const out = motionRecorder(W, H);
  const ctx = new Proxy(out.ctx, {
    get: (target, key) => (key === 'roundRect' ? (x, y, w, h) => target.rect(x, y, w, h) : target[key]),
    set: (target, key, value) => { target[key] = value; return true; },
  });
  drawScene(ctx, sceneAt(run.timeline, run.trace, seconds), run.trace);
  return out;
};
const sceneFor = (run, seconds) => sceneAt(run.timeline, run.trace, seconds);
const beatIn = (run, kind) => run.timeline.beats.find((beat) => beat.kind === kind);
const chunkBeatsOf = (run) => run.timeline.beats.filter((beat) => beat.kind === 'chunk');
const linesBefore = (run, index) => run.stored.steps.slice(0, index).reduce((sum, step) => sum + step.lines.length, 0);
const totalLines = (run) => linesBefore(run, run.stored.steps.length);
// A stream read again from its chunks alone, without the model: each chunk appended to a buffer, every complete line
// split off and classified, and reading stopped at the end marker.
const readChunks = (chunks) => {
  let buffer = '';
  let text = '';
  let events = 0;
  let usage = null;
  let stopped = false;
  const steps = [];
  for (const chunk of chunks) {
    if (stopped) break;
    const held = buffer;
    buffer += chunk;
    const lines = [];
    while (!stopped && buffer.includes('\n')) {
      const line = buffer.slice(0, buffer.indexOf('\n'));
      buffer = buffer.slice(buffer.indexOf('\n') + 1);
      if (line === '') lines.push({ kind: 'blank' });
      else if (line.startsWith(':')) lines.push({ kind: 'comment', line });
      else if (line === 'data: [DONE]') { lines.push({ kind: 'done' }); stopped = true; }
      else {
        const event = JSON.parse(line.slice('data:'.length));
        events += 1;
        if ('delta' in event) { text += event.delta; lines.push({ kind: 'event', delta: event.delta }); } else { usage = event.usage; lines.push({ kind: 'usage' }); }
      }
    }
    steps.push({ held, lines, waiting: buffer.length, text });
  }
  return { steps, text, events, usage, stopped };
};
// What shipped, again from the chunks alone: each chunk parsed as one JSON event until one is not.
const shippedOf = (chunks) => {
  let delivered = '';
  for (let k = 0; k < chunks.length; k += 1) {
    try { delivered += JSON.parse(chunks[k].replace(/^data:/, '').trim()).delta ?? ''; } catch { return { crashed_at: k + 1, delivered }; }
  }
  return { crashed_at: null, delivered };
};
// Why a chunk is not one JSON document, where a caption can say so: no line break in it at all, or exactly two complete
// data lines and nothing else.
const kindNamesOf = (chunks) => chunks.map((chunk) => {
  if (!chunk.includes('\n')) return 'half an event';
  const parts = chunk.split('\n');
  const complete = parts.slice(0, -1).filter((part) => part.trim() !== '');
  return parts[parts.length - 1] === '' && complete.length === 2 && complete.every((part) => part.startsWith('data:')) ? 'two events' : null;
});
// Every caption of every input, the lesson's first, as the figure states them.
const CAPTIONS = [
  [
    ["6 network chunks of one streamed reply. A chunk can carry two events or half of one, so a reader needs a buffer: append the chunk, split off every complete line, keep the rest for the next chunk.", "What shipped parsed each chunk as one event. Chunk 2 was not one JSON document, so the stream died with \"Restart \" delivered."],
    ["Chunk 1 (29 characters): 2 lines released, 1 text event, \"Restart \"; 0 waiting. Text so far: \"Restart \".", null],
    ["Chunk 2 (52 characters): 4 lines released, 2 text events, \"the \" and \"worker\"; 0 waiting. Text so far: \"Restart the worker\".", null],
    ["Chunk 3 (11 characters): 0 lines released, no line break yet, so nothing is released and 11 characters wait in the buffer. Text so far: \"Restart the worker\".", null],
    ["Chunk 4 (30 characters) completes the split event: 4 lines released, 1 text event, \", then \"; a keepalive comment, skipped; 0 waiting. Text so far: \"Restart the worker, then \".", null],
    ["Chunk 5 (37 characters): 2 lines released, 1 text event, \"set the timeout.\"; 0 waiting. Text so far: \"Restart the worker, then set the timeout.\".", null],
    ["Chunk 6 (92 characters): 3 lines released, a usage event with no text; the end marker, so reading stops and the 40 characters after it are never read. Text so far: \"Restart the worker, then set the timeout.\".", null],
    ["One string buffer, one split at the first line break, one loop while a line break is present: a reader independent of how the network cut the stream. 6 events, 41 characters of reply.", null],
    ["What shipped, on the same chunks: each chunk parsed as one JSON event. Chunk 2 held two events and was not valid JSON, so the browser received \"Restart \" and then an error; chunk 3, half an event, would have failed the same way.", null],
    ["Practice variation: capture the usage event the provider sends before the end marker, so the gateway can bill without a second call.", null],
    ["The usage event in chunk 6 carries 9 output tokens. A membership test on the parsed event stores it, and the reader returns it as a fourth value; the text and the 6 events are unchanged.", null]],
  [
    ["5 network chunks of one streamed reply. A chunk can carry two events or half of one, so a reader needs a buffer: append the chunk, split off every complete line, keep the rest for the next chunk.", "What shipped parsed each chunk as one event. Chunk 2 was not one JSON document, so the stream died with \"Rotate \" delivered."],
    ["Chunk 1 (28 characters): 2 lines released, 1 text event, \"Rotate \"; 0 waiting. Text so far: \"Rotate \".", null],
    ["Chunk 2 (23 characters): 0 lines released, no line break yet, so nothing is released and 23 characters wait in the buffer. Text so far: \"Rotate \".", null],
    ["Chunk 3 (20 characters) completes the split event: 4 lines released, 1 text event, \"the key, \"; a keepalive comment, skipped; 0 waiting. Text so far: \"Rotate the key, \".", null],
    ["Chunk 4 (74 characters): 4 lines released, 1 text event, \"then redeploy.\"; a usage event with no text; 0 waiting. Text so far: \"Rotate the key, then redeploy.\".", null],
    ["Chunk 5 (39 characters): 1 line released, the end marker, so reading stops and the 26 characters after it are never read. Text so far: \"Rotate the key, then redeploy.\".", null],
    ["One string buffer, one split at the first line break, one loop while a line break is present: a reader independent of how the network cut the stream. 4 events, 30 characters of reply.", null],
    ["What shipped, on the same chunks: each chunk parsed as one JSON event. Chunk 2 held half an event and was not valid JSON, so the browser received \"Rotate \" and then an error; chunk 4, two events, would have failed the same way.", null],
    ["Practice variation: capture the usage event the provider sends before the end marker, so the gateway can bill without a second call.", null],
    ["The usage event in chunk 4 carries 7 output tokens. A membership test on the parsed event stores it, and the reader returns it as a fourth value; the text and the 4 events are unchanged.", null]],
  [
    ["6 network chunks of one streamed reply. A chunk can carry two events or half of one, so a reader needs a buffer: append the chunk, split off every complete line, keep the rest for the next chunk.", "What shipped parsed each chunk as one event. Chunk 2 was not one JSON document, so the stream died with \"Drain \" delivered."],
    ["Chunk 1 (27 characters): 2 lines released, 1 text event, \"Drain \"; 0 waiting. Text so far: \"Drain \".", null],
    ["Chunk 2 (52 characters): 4 lines released, 2 text events, \"the \" and \"node, \"; 0 waiting. Text so far: \"Drain the node, \".", null],
    ["Chunk 3 (21 characters): 0 lines released, no line break yet, so nothing is released and 21 characters wait in the buffer. Text so far: \"Drain the node, \".", null],
    ["Chunk 4 (18 characters) completes the split event: 2 lines released, 1 text event, \"cordon \"; 11 waiting. Text so far: \"Drain the node, cordon \".", null],
    ["Chunk 5 (39 characters) completes the split event: 4 lines released, 1 text event, \"it, then reboot.\"; a keepalive comment, skipped; 0 waiting. Text so far: \"Drain the node, cordon it, then reboot.\".", null],
    ["Chunk 6 (75 characters): 3 lines released, a usage event with no text; the end marker, so reading stops and the 23 characters after it are never read. Text so far: \"Drain the node, cordon it, then reboot.\".", null],
    ["One string buffer, one split at the first line break, one loop while a line break is present: a reader independent of how the network cut the stream. 6 events, 39 characters of reply.", null],
    ["What shipped, on the same chunks: each chunk parsed as one JSON event. Chunk 2 held two events and was not valid JSON, so the browser received \"Drain \" and then an error; chunk 3, half an event, would have failed the same way.", null],
    ["Practice variation: capture the usage event the provider sends before the end marker, so the gateway can bill without a second call.", null],
    ["The usage event in chunk 6 carries 8 output tokens. A membership test on the parsed event stores it, and the reader returns it as a fourth value; the text and the 6 events are unchanged.", null]],
];
// The lesson's own captions as published before the further inputs.
const PUBLISHED = [
    ["6 network chunks of one streamed reply. A chunk can carry two events or half of one, so a reader needs a buffer: append the chunk, split off every complete line, keep the rest for the next chunk.", "What shipped parsed each chunk as one event. Chunk 2 was not one JSON document, so the stream died with \"Restart \" delivered."],
    ["Chunk 1 (29 characters): 2 lines released, 1 text event, \"Restart \"; 0 waiting. Text so far: \"Restart \".", null],
    ["Chunk 2 (52 characters): 4 lines released, 2 text events, \"the \" and \"worker\"; 0 waiting. Text so far: \"Restart the worker\".", null],
    ["Chunk 3 (11 characters): 0 lines released, no line break yet, so nothing is released and 11 characters wait in the buffer. Text so far: \"Restart the worker\".", null],
    ["Chunk 4 (30 characters) completes the split event: 4 lines released, 1 text event, \", then \"; a keepalive comment, skipped; 0 waiting. Text so far: \"Restart the worker, then \".", null],
    ["Chunk 5 (37 characters): 2 lines released, 1 text event, \"set the timeout.\"; 0 waiting. Text so far: \"Restart the worker, then set the timeout.\".", null],
    ["Chunk 6 (92 characters): 3 lines released, a usage event with no text; the end marker, so reading stops and the 40 characters after it are never read. Text so far: \"Restart the worker, then set the timeout.\".", null],
    ["One string buffer, one split at the first line break, one loop while a line break is present: a reader independent of how the network cut the stream. 6 events, 41 characters of reply.", null],
    ["What shipped, on the same chunks: each chunk parsed as one JSON event. Chunk 2 held two events and was not valid JSON, so the browser received \"Restart \" and then an error; chunk 3, half an event, would have failed the same way.", null],
    ["Practice variation: capture the usage event the provider sends before the end marker, so the gateway can bill without a second call.", null],
    ["The usage event in chunk 6 carries 9 output tokens. A membership test on the parsed event stores it, and the reader returns it as a fourth value; the text and the 6 events are unchanged.", null]];

test('the further inputs replay what the Python solution does, and their captions state their own chunks, lines, waits, crash and usage', () => {
  assert.equal(alternates.length, 2);
  for (const run of alternates) assert.deepEqual(run.trace, run.stored, `${run.label} replays its stored trace`);
  const runs = [lessonRun, ...alternates];
  assert.deepEqual(runs.map((run) => run.timeline.beats.map((beat) => [beat.caption, beat.captionLate ?? null])), CAPTIONS);
  assert.deepEqual(CAPTIONS[0], PUBLISHED, 'the lesson\'s own captions are word for word as published');
  assert.deepEqual(runs.map((run) => kindNamesOf(run.data.chunks)), [
    [null, 'two events', 'half an event', null, null, null],
    [null, 'half an event', null, 'two events', 'two events'],
    [null, 'two events', 'half an event', null, null, null]]);
  for (const run of runs) {
    const chunks = run.data.chunks;
    const stream = readChunks(chunks);
    const whole = chunks.join('');
    assert.ok(stream.stopped && stream.steps.length === chunks.length, `${run.label}: the end marker comes in the last chunk`);
    assert.equal(stream.text, run.trace.text, `${run.label}: the reply`);
    assert.equal(stream.events, run.trace.events, `${run.label}: the events`);
    for (const cut of [1, 7, 13, Math.floor(whole.length / 2), whole.length - 1]) {
      assert.equal(readChunks([whole.slice(0, cut), whole.slice(cut)]).text, stream.text, `${run.label}: the same reply cut at ${cut}`);
    }
    assert.equal(readChunks([...whole]).text, stream.text, `${run.label}: the same reply one character at a time`);
    const crash = shippedOf(chunks);
    assert.deepEqual(crash, run.trace.shipped, `${run.label}: what shipped`);
    const names = kindNamesOf(chunks);
    const caption = (kind) => beatIn(run, kind).caption;
    assert.ok(caption('intro').startsWith(`${chunks.length} network chunks of one streamed reply.`), `${run.label}: the intro`);
    assert.equal(beatIn(run, 'intro').captionLate, `What shipped parsed each chunk as one event. Chunk ${crash.crashed_at} was not one JSON document, so the stream died with "${crash.delivered}" delivered.`);
    chunkBeatsOf(run).forEach((beat, k) => {
      const step = stream.steps[k];
      const completes = k > 0 && stream.steps[k - 1].waiting > 0 && step.lines.length > 0;
      // The buffer a chunk is appended to is what waited after the chunk before it: the tail of what came so far.
      assert.ok(chunks.slice(0, k).join('').endsWith(step.held) && step.held.length === (k ? stream.steps[k - 1].waiting : 0), `${run.label}: chunk ${k + 1} starts from what waited`);
      const deltas = step.lines.filter((line) => line.kind === 'event').map((line) => `"${line.delta}"`);
      const notes = [];
      if (!step.lines.length) notes.push(`no line break yet, so nothing is released and ${step.waiting} characters wait in the buffer`);
      else {
        if (deltas.length) notes.push(`${deltas.length} text event${deltas.length > 1 ? 's' : ''}, ${deltas.join(' and ')}`);
        if (step.lines.some((line) => line.kind === 'comment')) notes.push('a keepalive comment, skipped');
        if (step.lines.some((line) => line.kind === 'usage')) notes.push('a usage event with no text');
        notes.push(step.lines.some((line) => line.kind === 'done') ? `the end marker, so reading stops and the ${step.waiting} characters after it are never read` : `${step.waiting} waiting`);
      }
      const count = step.lines.length;
      assert.equal(beat.caption, `Chunk ${k + 1} (${chunks[k].length} characters)${completes ? ' completes the split event:' : ':'} ${count} line${count === 1 ? '' : 's'} released, ${notes.join('; ')}. Text so far: "${step.text}".`);
    });
    assert.ok(caption('outro').endsWith(`${stream.events} events, ${stream.text.length} characters of reply.`), `${run.label}: the outro`);
    const kind = names[crash.crashed_at - 1];
    const other = names.findIndex((name, index) => index >= crash.crashed_at && name && name !== kind) + 1;
    assert.ok(kind && other > crash.crashed_at, `${run.label}: what shipped crashed on half an event or two, and a later chunk holds the other`);
    assert.throws(() => JSON.parse(chunks[other - 1].replace(/^data:/, '').trim()), SyntaxError, `${run.label}: chunk ${other} would have failed the same way`);
    assert.equal(caption('shipped'), `What shipped, on the same chunks: each chunk parsed as one JSON event. Chunk ${crash.crashed_at} held ${kind} and was not valid JSON, so the browser received "${crash.delivered}" and then an error; chunk ${other}, ${names[other - 1]}, would have failed the same way.`);
    const usageChunk = stream.steps.findIndex((step) => step.lines.some((line) => line.kind === 'usage')) + 1;
    assert.deepEqual(stream.usage, run.trace.practice.usage, `${run.label}: the usage`);
    assert.ok(caption('practice').startsWith(`The usage event in chunk ${usageChunk} carries ${stream.usage.output_tokens} output tokens.`) && caption('practice').endsWith(`the text and the ${stream.events} events are unchanged.`), `${run.label}: the practice`);
  }
  // What the further streams show that the lesson's own cannot: what shipped crashing on half an event, a usage event
  // in a chunk before the last, an end marker alone in its chunk, and a chunk that completes a split event although the
  // chunk before it released lines.
  const [rotate, drain] = alternates;
  assert.equal(rotate.trace.shipped.crashed_at, 2);
  assert.ok(beatIn(rotate, 'shipped').caption.includes('Chunk 2 held half an event') && beatIn(lessonRun, 'shipped').caption.includes('Chunk 2 held two events'));
  assert.ok(beatIn(rotate, 'practice').caption.startsWith('The usage event in chunk 4 carries 7 output tokens.') && rotate.trace.chunks.length === 5);
  assert.ok(chunkBeatsOf(rotate)[4].caption.startsWith('Chunk 5 (39 characters): 1 line released, the end marker'));
  assert.ok(drain.trace.steps[3].lines.length > 0 && drain.trace.steps[3].remaining !== '' && chunkBeatsOf(drain)[4].caption.startsWith('Chunk 5 (39 characters) completes the split event:'));
});

test('each further input: the captions refuse what they cannot state truthfully', () => {
  const [rotate, drain] = alternates;
  const broken = (run, change) => { const copy = structuredClone(run.trace); change(copy); return () => buildTimeline(copy); };
  const single = (copy) => { copy.chunks = copy.chunks.map((chunk) => (chunk.number > 2 ? { ...chunk, text: 'data: {"delta": "x"}\n\n' } : chunk)); };
  assert.throws(broken(rotate, (copy) => { copy.shipped.crashed_at = 1; }), /must crash on a chunk that holds two events or half of one, not on chunk 1/);
  assert.throws(broken(rotate, single), /no chunk after chunk 2 holds two events/);
  assert.throws(broken(drain, single), /no chunk after chunk 2 holds half an event/);
  assert.throws(broken(rotate, (copy) => { copy.steps.forEach((step) => { step.lines = step.lines.filter((line) => line.kind !== 'usage'); }); }), /names the chunk that carries the usage event/);
  assert.throws(broken(drain, (copy) => { copy.steps[4].lines.push({ kind: 'blank', line: '' }); }), /chunk 5 releases 5 lines/);
  assert.throws(broken(rotate, (copy) => { copy.steps[1].waiting = 1; }), /chunk 2 leaves 1 waiting/);
  assert.throws(broken(drain, (copy) => { copy.steps[5].waiting = 1; }), /chunk 6 leaves 1 waiting/);
  for (const run of [lessonRun, ...alternates]) assert.doesNotThrow(() => buildTimeline(structuredClone(run.trace)), `${run.label} as it is`);
});

test('each further input: its timeline is a reading pace, and each chunk beat appends, releases its lines in order and ends with its stored buffer and text', () => {
  for (const run of alternates) {
    const line = run.timeline;
    assert.ok(line.duration >= 22 && line.duration <= 40, `${run.label}: duration ${line.duration}`);
    for (let index = 1; index < line.markers.length; index += 1) assert.ok(line.markers[index] > line.markers[index - 1]);
    for (const beat of line.beats) assert.ok(beat.duration >= 1, `${run.label}: ${beat.kind} lasts ${beat.duration} seconds`);
    assert.equal(chunkBeatsOf(run).length, run.trace.chunks.length);
    assert.deepEqual(line.beats.map((beat) => beat.kind).filter((kind) => kind !== 'chunk'), ['intro', 'outro', 'shipped', 'practice-intro', 'practice']);
    for (const beat of chunkBeatsOf(run)) {
      assert.ok(beat.duration >= 2 && beat.duration <= 3, `${run.label}: a steady beat per chunk`);
      const step = run.stored.steps[beat.index];
      const end = sceneFor(run, beat.start + beat.duration - 0.01);
      assert.equal(end.consumed, beat.index + 1, `${run.label}: chunk ${step.chunk} consumed`);
      assert.equal(end.buffer, step.remaining, `${run.label}: chunk ${step.chunk} buffer`);
      assert.equal(end.text, step.text, `${run.label}: chunk ${step.chunk} text`);
      assert.equal(end.released.length, linesBefore(run, beat.index + 1));
      assert.ok(end.released.every((each) => each.slide === 1), `${run.label}: every line of chunk ${step.chunk} has landed before its beat ends`);
      const early = sceneFor(run, beat.start + 0.05);
      assert.equal(early.consumed, beat.index);
      assert.equal(early.chunks[beat.index].state, 'next');
      const appended = sceneFor(run, beat.start + 0.55);
      assert.equal(appended.buffer, step.appended, `${run.label}: chunk ${step.chunk} appended before any release`);
      assert.equal(appended.chunks[beat.index].state, 'current');
      if (step.lines.length > 1) {
        const partial = sceneFor(run, beat.start + 0.6 + 0.3 * 1.5);
        assert.equal(partial.released.length - linesBefore(run, beat.index), 1, `${run.label}: chunk ${step.chunk} releases one line at a time`);
      }
    }
    assert.equal(sceneFor(run, beatIn(run, 'shipped').start + 1.5).shippedAlpha, 1);
    const end = sceneFor(run, line.duration);
    assert.deepEqual([end.text, end.eventsSoFar, end.consumed, end.done, end.waiting, end.practiceAlpha, end.finished],
      [run.trace.text, run.trace.events, run.trace.chunks.length, true, run.stored.steps[run.stored.steps.length - 1].waiting, 1, true], `${run.label}: the final scene`);
  }
});

test('each further input: every sampled moment is consistent, released lines only accumulate and the text is a prefix of its reply', () => {
  for (const run of alternates) {
    let released = 0;
    const calls = new Set();
    const bare = new Proxy({}, {
      get: (target, key) => (key === 'canvas' ? { width: W, height: H } : () => { calls.add(String(key)); return undefined; }),
      set: () => true,
    });
    for (let t = 0; t <= run.timeline.duration; t += 0.25) {
      const now = sceneFor(run, t);
      assert.ok(now.caption.length > 20, `${run.label}: caption at ${t}`);
      assert.ok(now.released.length >= released, `${run.label}: lines vanished at ${t}`);
      released = now.released.length;
      assert.ok(run.trace.text.startsWith(now.text), `${run.label}: text ${JSON.stringify(now.text)} at ${t}`);
      assert.equal(now.chunks.length, run.trace.chunks.length);
      assert.ok(now.waiting >= 0);
      for (const alpha of [now.shippedAlpha, now.practiceAlpha]) assert.ok(alpha >= 0 && alpha <= 1);
      drawScene(bare, now, run.trace);
    }
    for (const needed of ['fillRect', 'fillText', 'stroke', 'fill', 'beginPath']) assert.ok(calls.has(needed), `${run.label}: ${needed}`);
  }
});

test('each further input: the buffer\'s heading counts the characters waiting, one of them in the singular, on the lesson\'s own frames too', () => {
  const singular = [lessonRun, ...alternates].map((run) => {
    let seen = 0;
    for (let n = 0; n * 0.02 <= run.timeline.duration + 1e-9; n += 1) {
      const now = sceneFor(run, n * 0.02);
      const heading = drawnFor(run, n * 0.02).texts.find((item) => item.text.startsWith('buffer: '));
      assert.equal(heading.text, `buffer: ${now.waiting} ${now.waiting === 1 ? 'character' : 'characters'} waiting${now.done ? ' (unread after the end marker)' : ''}`, `${run.label} at ${(n * 0.02).toFixed(2)}`);
      if (now.waiting === 1) seen += 1;
    }
    return seen > 0;
  });
  assert.deepEqual(singular, [true, true, true], 'every input shows a moment with one character waiting');
});

test('each further input: its chunks drop into the arrival strip one by one', () => {
  for (const run of alternates) {
    const firsts = run.trace.chunks.map((chunk) => {
      const ys = [];
      let first = null;
      for (const t of momentsIn(beatIn(run, 'intro'))) {
        const label = drawnFor(run, t).texts.find((item) => item.text === `chunk ${chunk.number}` && near(item.x, CHUNK_X0 + (chunk.number - 1) * (CHUNK_W + 10) + 8) && item.alpha > 0);
        if (label) { ys.push(label.y); first ??= t; }
      }
      rising(ys, `${run.label}: chunk ${chunk.number}`);
      assert.ok(distinct(ys) >= 5 && near(ys[0], STRIP_Y + 16 - DROP, 0.5) && near(ys[ys.length - 1], STRIP_Y + 16), `${run.label}: chunk ${chunk.number} is seen dropping in`);
      return first;
    });
    rising(firsts, `${run.label}: the chunks drop in in arrival order`);
    assert.equal(new Set(firsts).size, run.trace.chunks.length);
  }
});

test('each further input: in each beat a copy of the chunk\'s card glides straight down into the buffer, landing as its characters appear there', () => {
  for (const run of alternates) {
    chunkBeatsOf(run).forEach((beat) => {
      const number = beat.index + 1;
      const { from, to } = appendPath(number);
      const shares = [];
      let landed = null;
      for (const t of momentsIn(beat)) {
        const copy = drawnFor(run, t).paths.find((item) => item.kind === 'fill' && item.color === COLOR.blue && (item.box[2] - item.box[0] < CHUNK_W - 1e-6 || item.box[1] > STRIP_Y + 1e-6));
        const now = sceneFor(run, t);
        if (copy) {
          const share = (copy.box[0] - from.x) / (to.x - from.x);
          assert.ok(near(copy.box[1], from.y + (to.y - from.y) * share, 1e-6), `${run.label}: chunk ${number}'s card keeps to its straight way`);
          assert.ok(near(copy.box[2] - copy.box[0], CHUNK_W * (1 + (SHRINK - 1) * share), 1e-6), `${run.label}: and shrinks as it goes`);
          assert.notEqual(now.buffer, run.stored.steps[beat.index].appended, `${run.label}: the buffer waits for the chunk to land`);
          shares.push(share);
        } else if (shares.length && landed === null) {
          landed = t;
          assert.equal(now.buffer, run.stored.steps[beat.index].appended, `${run.label}: chunk ${number}'s characters appear as it lands`);
        }
      }
      rising(shares, `${run.label}: chunk ${number}'s card`);
      assert.ok(distinct(shares) >= 5 && shares[0] < 0.2 && shares[shares.length - 1] > 0.8 && landed !== null, `${run.label}: chunk ${number}'s card is seen gliding into the buffer`);
    });
  }
});

test('each further input: each released line slides one at a time from the head of the buffer into its row of the log, and the newest delta drops into the reply', () => {
  for (const run of alternates) {
    chunkBeatsOf(run).forEach((beat) => {
      const step = run.stored.steps[beat.index];
      const starts = [];
      const ends = [];
      step.lines.forEach((line, k) => {
        const index = linesBefore(run, beat.index) + k;
        const shares = [];
        let first = null;
        let last = null;
        for (const t of momentsIn(beat)) {
          if (sceneFor(run, t).released.length !== index + 1) continue;
          const drawn = drawnFor(run, t);
          const label = drawn.texts.find((item) => item.text === line.kind && item.color === kindColor(line.kind) && item.x > BUF_X + 12 + 1e-6 && item.x < LOG_X + 12 - 1e-6);
          if (!label) continue;
          const share = (label.x - BUF_X - 12) / (LOG_X - BUF_X);
          assert.ok(near(label.y, BUF_Y + 40 + (rowY(index) - BUF_Y - 40) * share, 1e-6), `${run.label}: line ${index + 1} slides straight to its row`);
          assert.ok(drawn.texts.some((item) => near(item.x, label.x + 68) && near(item.y, label.y)), `${run.label}: what it carried travels with it`);
          assert.ok(drawn.paths.some((item) => item.kind === 'fill' && item.color === COLOR.chip && item.alpha > 0 && item.box[0] < label.x && item.box[1] < label.y - 8 && item.box[3] > label.y),
            `${run.label}: on a backing chip, so it reads clearly over the text it passes`);
          shares.push(share);
          first ??= t;
          last = t;
        }
        rising(shares, `${run.label}: line ${index + 1}`);
        assert.ok(distinct(shares) >= 5 && shares[0] < 0.2 && shares[shares.length - 1] > 0.8, `${run.label}: line ${index + 1} (${line.kind}) is seen sliding into the log`);
        starts.push(first);
        ends.push(last);
        if (line.kind === 'event') {
          const old = step.text.slice(0, step.text.length - step.lines.slice(k).filter((rest) => rest.kind === 'event').reduce((sum, rest) => sum + rest.delta.length, 0));
          const ys = [];
          for (const t of momentsIn(beat)) {
            const delta = drawnFor(run, t).texts.find((item) => item.text === line.delta && item.color === COLOR.ink && near(item.x, BUF_X + 12 + old.length * 12 * 0.6) && item.alpha > 0 && item.y <= OUT_Y + 22 + 1e-9);
            if (delta && delta.y < OUT_Y + 22 - 1e-9) ys.push(delta.y);
          }
          rising(ys, `${run.label}: the delta ${JSON.stringify(line.delta)}`);
          assert.ok(distinct(ys) >= 5, `${run.label}: the delta ${JSON.stringify(line.delta)} is seen dropping into the reply`);
        }
      });
      for (let k = 1; k < starts.length; k += 1) assert.ok(starts[k] > ends[k - 1], `${run.label}: one line at a time`);
      assert.equal(drawnFor(run, beat.start + beat.duration - 0.01).paths.filter((item) => item.color === COLOR.chip).length, 0, `${run.label}: every chip is gone once its line has landed`);
    });
  }
});

test('each further input: the log scrolls only once it is full, its rows moving up as each new line comes while the top line fades out above them', () => {
  assert.deepEqual(alternates.map(totalLines), [11, 15], 'the first stream fits the log and the second overflows it');
  const scrolled = alternates.map((run) => {
    const counts = [];
    for (const beat of chunkBeatsOf(run)) {
      const ys = [];
      const leaving = [];
      for (const t of momentsIn(beat)) {
        const now = sceneFor(run, t);
        const drawn = drawnFor(run, t);
        if (now.released.length <= LOG_ROWS) {
          // Room in the log: every line that has landed sits in its own row, and nothing moves up.
          now.released.forEach((line, index) => {
            if (line.slide === 1) assert.ok(drawn.texts.some((item) => item.text === line.kind && near(item.x, LOG_X + 12) && near(item.y, rowY(index)) && item.alpha === 1), `${run.label}: line ${index + 1} sits in its row at ${t.toFixed(2)}`);
          });
          continue;
        }
        // Only the newest line moves while the rows scroll, so the top row's label is the lowest of its kind up there.
        const top = now.released[now.released.length - LOG_ROWS];
        const labels = drawn.texts.filter((item) => item.text === top.kind && near(item.x, LOG_X + 12) && item.alpha === 1 && item.y >= rowY(0) - 1e-9 && item.y <= rowY(1) + 1e-9);
        ys.push([now.released.length, Math.max(...labels.map((item) => item.y))]);
        const gone = now.released[now.released.length - LOG_ROWS - 1];
        const fading = drawn.texts.find((item) => item.text === gone.kind && near(item.x, LOG_X + 12) && item.alpha < 1 && item.y < rowY(0) + 1e-9);
        if (fading) leaving.push([now.released.length, fading.alpha, fading.y]);
      }
      for (const count of [...new Set(ys.map(([each]) => each))]) {
        const seen = ys.filter(([each]) => each === count).map(([, y]) => y);
        rising(seen.map((y) => -y), `${run.label}: the rows as line ${count} comes`);
        assert.ok(distinct(seen) >= 5 && near(seen[0], rowY(0) + LOG_PITCH, 0.5) && near(seen[seen.length - 1], rowY(0), 0.5), `${run.label}: the rows are seen scrolling up as line ${count} comes`);
        const out = leaving.filter(([each]) => each === count);
        rising(out.map(([, alpha]) => -alpha), `${run.label}: the line leaving as line ${count} comes fades`);
        rising(out.map(([, , y]) => -y), `${run.label}: and rises`);
        assert.ok(distinct(out.map(([, alpha]) => alpha)) >= 5, `${run.label}: the top line is seen leaving as line ${count} comes`);
        counts.push(count);
      }
    }
    return counts;
  });
  assert.deepEqual(scrolled, [[], [14, 15]]);
});

test('each further input: what shipped drops in, and a red ring closes in on the chunk where it crashed and leaves before the step ends', () => {
  for (const run of alternates) {
    const beat = beatIn(run, 'shipped');
    const x = CHUNK_X0 + (run.trace.shipped.crashed_at - 1) * (CHUNK_W + 10);
    const ys = [];
    const widths = [];
    for (const t of momentsIn(beat)) {
      const drawn = drawnFor(run, t);
      const line = drawn.texts.find((item) => item.text === `what shipped: crashed at chunk ${run.trace.shipped.crashed_at}, delivered only` && item.alpha > 0);
      if (line) ys.push(line.y);
      const ring = drawn.paths.find((item) => item.kind === 'stroke' && item.color === COLOR.red && near((item.box[0] + item.box[2]) / 2, x + CHUNK_W / 2, 1e-6) && item.alpha > 0);
      if (ring) widths.push(ring.box[2] - ring.box[0]);
      if (line) assert.ok(drawn.texts.some((item) => item.text === `${run.trace.shipped.delivered}▌` && near(item.y, line.y + 26, 1e-6)), `${run.label}: what was delivered drops in with it`);
    }
    rising(ys, `${run.label}: the line on what shipped`);
    assert.ok(distinct(ys) >= 5 && near(ys[ys.length - 1], OUT_Y + 58), `${run.label}: what shipped drops in`);
    rising(widths.map((w) => -w), `${run.label}: the ring`);
    assert.ok(distinct(widths) >= 5 && near(widths[0], CHUNK_W + 2 * CLOSE_IN, 0.6) && near(widths[widths.length - 1], CHUNK_W), `${run.label}: the ring is seen closing in on chunk ${run.trace.shipped.crashed_at}`);
    assert.equal(drawnFor(run, beat.start + beat.duration - 0.01).paths.filter((item) => item.kind === 'stroke' && item.color === COLOR.red && item.box[1] < STRIP_Y + 50).length, 0, `${run.label}: it is gone before the step ends`);
  }
});

test('each further input: in the practice the usage tag flies from its line in the log down to the captured usage, which then drops in', () => {
  const rows = alternates.map((run) => {
    const beat = beatIn(run, 'practice');
    const shown = sceneFor(run, beat.start).released.slice(-LOG_ROWS);
    const row = shown.findIndex((line) => line.kind === 'usage');
    const from = { x: LOG_X + 12, y: rowY(row) };
    const to = { x: LOG_X, y: OUT_Y + 84 - DROP };
    const shares = [];
    const ys = [];
    let landed = -Infinity;
    let dropped = null;
    for (const t of momentsIn(beat)) {
      const drawn = drawnFor(run, t);
      const tag = drawn.texts.find((item) => item.text === 'usage' && item.color === COLOR.blue && item.y > from.y + 1e-6);
      if (tag) {
        const share = (tag.y - from.y) / (to.y - from.y);
        assert.ok(near(tag.x, from.x + (to.x - from.x) * share, 1e-6), `${run.label}: the tag flies straight`);
        shares.push(share);
        landed = t;
      }
      const line = drawn.texts.find((item) => item.text === `usage captured: ${run.trace.practice.usage.output_tokens} output tokens` && item.alpha > 0);
      if (line) { ys.push(line.y); dropped ??= t; }
    }
    rising(shares, `${run.label}: the usage tag`);
    assert.ok(distinct(shares) >= 5 && shares[shares.length - 1] > 0.8, `${run.label}: the usage tag is seen flying down`);
    rising(ys, `${run.label}: the captured usage`);
    assert.ok(distinct(ys) >= 5 && near(ys[0], to.y, 0.5) && near(ys[ys.length - 1], OUT_Y + 84) && dropped > landed, `${run.label}: the captured usage drops in from where the tag landed`);
    return row;
  });
  assert.deepEqual(rows, [8, 10], 'the tag leaves from the row its usage line holds: the ninth of eleven, then the eleventh of thirteen shown');
});

// ---------------------------------------------------------------- layout
const boxOf = (item) => {
  const size = Number(/(\d+(?:\.\d+)?)px/.exec(item.font)[1]);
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
// Each finding of a whole input by the site's rule, with the tenths of a second it is seen and whether a reader rests on
// it (the start of a step, the finished picture).
const findingsIn = (run) => {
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
  return seen;
};
// By the site's rule a text past an edge counts at once, and an overlap once it adds up to a second and a half of
// tenths or is there on a frame a reader rests on.
const lastingIn = (run) => [...findingsIn(run)].filter(([finding, entry]) => finding.endsWith('leaves the canvas') || entry.frames * 0.1 >= 1.5 || entry.resting).map(([finding]) => finding);
// On the frames a reader rests on, strictly: any visible text past an edge, and any two visible texts that meet at all.
const strictIn = (drawn) => {
  const texts = drawn.texts.filter((item) => item.alpha > 0 && item.text.trim()).map((item) => ({ item, box: boxOf(item) }));
  const out = texts.filter(({ box }) => outside(box)).map(({ item }) => `"${item.text}" leaves the canvas`);
  texts.forEach(({ item, box }, i) => texts.slice(i + 1).forEach((other) => { if (meets(box, other.box)) out.push(`"${item.text}" meets "${other.item.text}"`); }));
  return out;
};
const restingOf = (run) => [...new Set([...run.timeline.beats.flatMap((beat) => [beat.start, beat.start + beat.duration - 0.01]), run.timeline.duration])];

test('the layout detectors, pointed at the lesson\'s own frames, find nothing lasting and nothing touching at rest, and do fire where texts meet', () => {
  const own = findingsIn(lessonRun);
  assert.deepEqual(lastingIn(lessonRun), []);
  for (const t of restingOf(lessonRun)) assert.deepEqual(strictIn(drawnFor(lessonRun, t)), [], `at ${t.toFixed(2)}`);
  // Positive control in motion: a line on its way from the buffer to the log crosses the texts it passes, solid on its
  // chip, so the site's rule sees it on a frame or two; none lasts, because each line is on its way for 0.3 seconds.
  assert.ok(own.size >= 10, `lines on their way are seen crossing ${own.size} texts`);
  assert.ok([...own.keys()].some((finding) => finding.startsWith('"event" overlaps') || finding.endsWith('overlaps "event"')), 'a text event among them');
  assert.ok([...own.values()].every((entry) => entry.frames * 0.1 < 1.5 && !entry.resting), 'and every one of them brief');
  // And on a solid picture: a copy of the log's heading drawn 2 px to the right overlaps it by the site's rule, and one
  // drawn at the right edge leaves the canvas.
  const finished = drawnFor(lessonRun, lessonRun.timeline.duration);
  assert.deepEqual(crowdedIn(finished), []);
  const heading = finished.texts.find((item) => item.text.startsWith('lines released: '));
  assert.deepEqual(crowdedIn({ texts: [...finished.texts, { ...heading, x: heading.x + 2 }] }), [`"${heading.text}" overlaps "${heading.text}"`]);
  assert.deepEqual(crowdedIn({ texts: [...finished.texts, { ...heading, x: W - 5 }] }), [`"${heading.text}" leaves the canvas`]);
});

test('each further input: every text stays on the canvas and apart from the others, by the site\'s rule in motion and strictly at rest', () => {
  for (const run of alternates) {
    assert.deepEqual(lastingIn(run), [], `${run.label}: nothing lasting by the site's rule`);
    for (const t of restingOf(run)) assert.deepEqual(strictIn(drawnFor(run, t)), [], `${run.label}: nothing touching at ${t.toFixed(2)}`);
  }
});
