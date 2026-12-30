// The lesson animation must replay the real functions: its trace is compared
// with the fixture the Python suite derives from the lesson files, its
// timeline must be a reading pace, and its scenes must stay consistent at
// every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, topKSparse, topPSparse, sortKey, klFromStored, W, H } from '../scenarios/truncate-teacher-top-k/visuals/topKTruncateModel.js';
import { DROP, CLOSE_IN, COLOR, PANEL_X, PANEL_W, BASE_Y, BAR_W, barX, yOf, ringBox } from '../scenarios/truncate-teacher-top-k/visuals/topKTruncateModel.js';
import { near, motionRecorder } from './helpers/lesson-motion.mjs';

const read = (relative) => JSON.parse(fs.readFileSync(new URL(relative, import.meta.url), 'utf8'));
const data = read('../scenarios/truncate-teacher-top-k/python/fixtures/positions.json');
const expected = read('../scenarios/truncate-teacher-top-k/python/fixtures/expected-trace.json');
const trace = buildTrace(data);
const timeline = buildTimeline(trace, data);
const kinds = timeline.beats.map((beat) => beat.kind);

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual([[0, 0.3], [1, 0.3], [2, 0.2]].sort(sortKey), [[0, 0.3], [1, 0.3], [2, 0.2]], 'the tie keeps the lower index first');
  assert.deepEqual(topKSparse([0.1, 0.6, 0.3], 2), [[1, 0.6], [2, 0.3]]);
  assert.throws(() => topKSparse(data.positions[0].probs, 7), /between 1 and 6/);
  assert.deepEqual(data.positions.map((position) => topPSparse(position.probs, data.p).length), [4, 4, 1]);
  for (const position of trace.positions) {
    const sparse = topKSparse(position.probs, data.k);
    assert.ok(Math.abs(klFromStored(position.probs, sparse) + Math.log(position.kept_mass)) < 1e-12, 'KL from the stored targets is minus the log of the kept mass');
    assert.deepEqual(position.kept.map(([index]) => index), position.kept.map((_, i) => i), 'the sorted order equals the index order, so the running mass reads left to right');
  }
});

test('the timeline is a reading pace and complete: no beat under a second, about half a minute in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 1, `${beat.kind} lasts ${beat.duration} seconds`);
  for (const beat of timeline.beats.filter((b) => b.kind === 'pick' || b.kind === 'renorm' || b.kind === 'practice')) {
    assert.ok(beat.duration >= 2 && beat.duration <= 3, `about three seconds per decision (${beat.kind} ${beat.duration})`);
  }
  assert.deepEqual(kinds, ['intro', 'pick', 'renorm', 'pick', 'renorm', 'pick', 'renorm', 'outro', 'practice-intro', 'practice', 'practice', 'practice']);
});

test('captions state the measured numbers and the final scene holds the top-p states', () => {
  const captions = timeline.beats.map((beat) => `${beat.caption} ${beat.captionLate || ''}`).join(' ');
  for (const phrase of ['key 0.500, scope 0.200, token 0.150', '0.150 of the mass', 'kept mass 0.850', 'key 0.588, scope 0.235, token 0.176',
    'key and scope tie at 0.300', 'kept mass 0.800', 'key 0.375, scope 0.375, token 0.250', 'kept mass 0.970', 'key 0.928',
    'mean dropped mass 0.127', '0.1625, 0.2231, 0.0305', 'the flat p2 loses the most', 'reaches 0.9', 'fourth token (secret, total 0.950), so 4 are kept and 0.050',
    'fourth token (secret, total 0.900), so 4 are kept and 0.100', 'first token (key, total 0.900), so 1 is kept and 0.100', 'thirty two thousand']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  const end = sceneAt(timeline, trace, data, timeline.duration);
  assert.equal(end.mode, 'practice');
  assert.deepEqual(end.panels.map((panel) => panel.bars.filter((bar) => bar.state === 'kept').length), [4, 4, 1]);
  assert.deepEqual(end.panels.map((panel) => panel.status.count), [4, 4, 1]);
  assert.deepEqual(end.panels.map((panel) => panel.cumulative.crossing), [3, 3, 0]);
  assert.equal(end.finished, true);
});

test('each renormalize beat ends with the kept bars at the renormalized values and the rest faded', () => {
  for (const beat of timeline.beats.filter((b) => b.kind === 'renorm')) {
    const scene = sceneAt(timeline, trace, data, beat.start + beat.duration - 0.01);
    const panel = scene.panels[beat.position];
    const expectedValues = new Map(expected.positions[beat.position].renormalized);
    for (const bar of panel.bars) {
      if (expectedValues.has(bar.index)) {
        assert.equal(bar.state, 'kept');
        assert.ok(Math.abs(bar.height - expectedValues.get(bar.index)) < 1e-6, `bar ${bar.index} height at the end of ${beat.position}`);
        assert.equal(bar.showRenormalized, true);
      } else {
        assert.equal(bar.state, 'dropped');
        assert.ok(bar.alpha < 0.5);
      }
    }
    assert.ok(Math.abs(panel.status.droppedShown - expected.positions[beat.position].dropped) < 1e-9);
    assert.equal(panel.status.renormalized, true);
  }
  const outro = timeline.beats.find((b) => b.kind === 'outro');
  const atOutro = sceneAt(timeline, trace, data, outro.start + outro.duration - 0.01);
  assert.ok(atOutro.summaryAlpha > 0.99);
  assert.ok(atOutro.summary.includes('mean dropped mass 0.127'));
});

test('every sampled moment is consistent: heights and alphas bounded, at most k kept bars in the worked part, captions present', () => {
  for (let t = 0; t <= timeline.duration; t += 0.25) {
    const scene = sceneAt(timeline, trace, data, t);
    assert.ok(scene.caption.length > 20, `caption at ${t}`);
    for (const panel of scene.panels) {
      assert.equal(panel.bars.length, data.vocab.length);
      for (const bar of panel.bars) {
        assert.ok(bar.height >= 0 && bar.height <= 1.000001, `height at ${t}`);
        assert.ok(bar.alpha >= 0.29 && bar.alpha <= 1, `alpha at ${t}`);
        assert.ok(bar.height >= bar.teacher - 1e-9, 'a bar never shrinks below the teacher value');
      }
      const kept = panel.bars.filter((bar) => bar.state === 'kept').length;
      if (scene.mode === 'worked') assert.ok(kept <= data.k, `at most k kept at ${t}`);
      if (panel.cumulative) assert.ok(panel.cumulative.reach <= panel.cumulative.points.length);
    }
  }
});

test('drawScene runs against a bare 2D context at sampled moments', () => {
  const calls = new Set();
  const ctx = new Proxy({}, {
    get: (target, key) => (key === 'canvas' ? { width: W, height: H } : (...args) => { calls.add(String(key)); return undefined; }),
    set: () => true,
  });
  for (const t of [0, 1, 2, 3, 3.5, 5, 6.5, 8, 10, 13, 16, 19, 20, 22, 23, 24, 26, 28, 30, timeline.duration]) {
    drawScene(ctx, sceneAt(timeline, trace, data, t));
  }
  for (const needed of ['fillRect', 'fillText', 'stroke', 'fill', 'beginPath', 'arc']) assert.ok(calls.has(needed), needed);
});

// ---------------------------------------------------------------- motion

// The recorder, with the canvas state that save and restore keep, and rounded rectangles recorded as rectangles.
const drawnAt = (seconds) => {
  const out = motionRecorder(W, H);
  const state = { globalAlpha: 1, fillStyle: '#000', strokeStyle: '#000', lineWidth: 1, font: '', textAlign: 'start' };
  const stack = [];
  const ctx = new Proxy(out.ctx, {
    get: (target, key) => {
      if (key === 'roundRect') return (x, y, w, h) => target.rect(x, y, w, h);
      if (key === 'save') return () => stack.push({ ...state });
      if (key === 'restore') return () => { const saved = stack.pop(); if (saved) for (const [name, value] of Object.entries(saved)) { state[name] = value; target[name] = value; } };
      return target[key];
    },
    set: (target, key, value) => { state[key] = value; target[key] = value; return true; },
  });
  drawScene(ctx, sceneAt(timeline, trace, data, seconds));
  return out;
};
const f3 = (x) => x.toFixed(3);
const rising = (values, what) => values.forEach((value, step) => step === 0 || assert.ok(value >= values[step - 1] - 1e-9, `${what} only goes one way`));
const distinct = (values) => new Set(values.map((value) => value.toFixed(2))).size;
const momentsIn = (beat) => { const out = []; for (let t = beat.start; t < beat.start + beat.duration - 1e-6; t += 0.02) out.push(t); return out; };
const framesIn = (beat) => momentsIn(beat).map((t) => [t, drawnAt(t)]);
const beatsOf = (kind) => timeline.beats.filter((beat) => beat.kind === kind);
const centred = (item, box) => near((item.box[0] + item.box[2]) / 2, box[0] + box[2] / 2, 1e-6) && near((item.box[1] + item.box[3]) / 2, box[1] + box[3] / 2, 1e-6);
const barOf = (drawn, panel, index, color) => drawn.rects.find((rect) => near(rect.x, barX(panel, index)) && rect.w === BAR_W && (!color || rect.color === color) && rect.alpha > 0);
const comesIn = (ys, rest, what) => {
  rising(ys, what);
  assert.ok(distinct(ys) >= 5 && near(ys[0], rest - DROP, 1) && near(ys[ys.length - 1], rest, 1e-9), `${what} drops ${DROP} px into place`);
};

test("the teacher's bars rise from the baseline panel after panel, in index order, each to its teacher height with its value riding its top", () => {
  const [beat] = beatsOf('intro');
  const frames = framesIn(beat);
  assert.equal(drawnAt(0).texts.filter((item) => data.vocab.includes(item.text)).length, 18, 'the tokens stand under the baseline from the start');
  const firsts = [];
  trace.positions.forEach((position, panel) => {
    position.probs.forEach((prob, index) => {
      const seen = frames.map(([t, drawn]) => [t, drawn, barOf(drawn, panel, index, COLOR.blue)]).filter(([, , bar]) => bar);
      const tops = seen.map(([, , bar]) => bar.y);
      rising(tops.map((y) => -y), `bar ${index} of ${position.id}`);
      assert.ok(distinct(tops) >= 5 && tops[0] > BASE_Y - 2 && near(tops[tops.length - 1], yOf(prob), 1e-9), `bar ${index} of ${position.id} rises from the baseline to ${prob}`);
      for (const [, drawn, bar] of seen) {
        assert.ok(drawn.texts.some((item) => item.text === f3(prob) && near(item.x, barX(panel, index) + BAR_W / 2) && near(item.y, bar.y - 6, 1e-9)), `the value of bar ${index} of ${position.id} rides its top`);
      }
      firsts.push(seen[0][0]);
    });
  });
  rising(firsts, 'panel after panel, in index order');
  assert.equal(distinct(firsts), 18, 'one bar after another');
});

test('in each pick a ring closes in on every bar as it is kept, in rank order, its rank dropping in; no ring on a dropped bar, none left at the end', () => {
  for (const beat of beatsOf('pick')) {
    const panel = beat.position;
    const position = trace.positions[panel];
    const frames = framesIn(beat);
    const firsts = position.kept.map(([index, prob], rank) => {
      const box = ringBox(panel, { index, height: position.probs[index] });
      const widths = frames.map(([, drawn]) => drawn.paths.find((item) => item.kind === 'stroke' && item.color === COLOR.green && item.alpha > 0 && centred(item, box))).filter(Boolean).map((item) => item.box[2] - item.box[0]);
      rising(widths.map((w) => -w), `the ring on ${data.vocab[index]} in ${position.id}`);
      assert.ok(distinct(widths) >= 5 && near(widths[0], box[2] + 2 * CLOSE_IN, 0.6) && near(widths[widths.length - 1], box[2], 1e-9), `the ring on ${data.vocab[index]} in ${position.id} is seen closing in`);
      const label = `#${rank + 1}`;
      const ys = frames.map(([, drawn]) => drawn.texts.find((item) => item.text === label && near(item.x, barX(panel, index) + BAR_W / 2) && item.alpha > 0)).filter(Boolean).map((item) => item.y);
      comesIn(ys, yOf(prob) - 18, `the rank ${label} in ${position.id}`);
      return frames.find(([, drawn]) => drawn.paths.some((item) => item.kind === 'stroke' && item.color === COLOR.green && centred(item, box)))[0];
    });
    rising(firsts, `the ranks of ${position.id} come in order`);
    assert.equal(distinct(firsts), position.kept.length);
    const kept = new Set(position.kept.map(([index]) => index));
    position.probs.forEach((prob, index) => {
      if (kept.has(index)) return;
      const box = ringBox(panel, { index, height: prob });
      assert.ok(frames.every(([, drawn]) => !drawn.paths.some((item) => item.kind === 'stroke' && item.color === COLOR.green && centred(item, box))), `${data.vocab[index]} in ${position.id} is dropped, not ringed`);
    });
    const end = drawnAt(beat.start + beat.duration - 1e-6);
    assert.equal(end.paths.filter((item) => item.kind === 'stroke' && item.color === COLOR.green && item.alpha > 0).length, 0, `the rings of ${position.id} leave before the step ends`);
  }
});

test('the status lines drop in together as the counter starts, in each pick and in each practice step', () => {
  for (const beat of [...beatsOf('pick'), ...beatsOf('practice')]) {
    const panel = beat.position;
    const frames = framesIn(beat);
    const count = beat.kind === 'pick' ? trace.k : trace.positions[panel].top_p.count;
    const kept = frames.map(([, drawn]) => drawn.texts.find((item) => item.text.startsWith(`kept ${count} of 6`) && near(item.x, PANEL_X[panel] + 12) && item.alpha > 0)).filter(Boolean).map((item) => item.y);
    const dropped = frames.map(([, drawn]) => drawn.texts.find((item) => item.text.startsWith('dropped mass') && near(item.x, PANEL_X[panel] + 12) && item.alpha > 0)).filter(Boolean).map((item) => item.y);
    comesIn(kept, 366, `the kept line of ${beat.kind} ${panel}`);
    comesIn(dropped, 386, `the dropped line of ${beat.kind} ${panel}`);
    kept.forEach((y, index) => assert.ok(near(dropped[index] - y, 20, 1e-9), 'the two lines move together'));
  }
});

test("the kept bars grow to their renormalized values with their values riding their tops and the teacher's mark left inside", () => {
  for (const beat of beatsOf('renorm')) {
    const panel = beat.position;
    const position = trace.positions[panel];
    const frames = framesIn(beat);
    for (const [index, value] of position.renormalized) {
      const tops = frames.map(([, drawn]) => barOf(drawn, panel, index, COLOR.green)).filter(Boolean).map((bar) => bar.y);
      rising(tops.map((y) => -y), `the bar of ${data.vocab[index]} in ${position.id}`);
      assert.ok(distinct(tops) >= 5 && near(tops[0], yOf(position.probs[index]), 1e-9) && near(tops[tops.length - 1], yOf(value), 1e-6), `the bar of ${data.vocab[index]} grows to ${value}`);
      const end = drawnAt(beat.start + beat.duration - 1e-6);
      assert.ok(end.texts.some((item) => item.text === f3(value) && item.color === COLOR.green && near(item.y, yOf(value) - 6, 1e-6)), `the renormalized value of ${data.vocab[index]} stands on its top`);
      assert.ok(end.paths.some((item) => item.kind === 'stroke' && near(item.box[1], yOf(position.probs[index]) + 0.5, 1e-9) && near(item.box[0], barX(panel, index))), `the teacher's mark stays inside the bar of ${data.vocab[index]}`);
    }
  }
});

test('the summary line drops into place in the outro', () => {
  const [beat] = beatsOf('outro');
  const ys = framesIn(beat).map(([, drawn]) => drawn.texts.find((item) => item.text.startsWith('stored 3 (index, probability) pairs') && item.alpha > 0)).filter(Boolean).map((item) => item.y);
  comesIn(ys, 440, 'the summary');
});

test("for the practice the kept bars shrink back onto the teacher's marks and the faded bars return, so every bar stands blue at its teacher height", () => {
  const [beat] = beatsOf('practice-intro');
  const frames = framesIn(beat);
  trace.positions.forEach((position, panel) => {
    const renormalized = new Map(position.renormalized);
    position.probs.forEach((prob, index) => {
      const seen = frames.map(([, drawn]) => [drawn, barOf(drawn, panel, index, COLOR.blue)]).filter(([, bar]) => bar);
      if (renormalized.has(index)) {
        const tops = seen.map(([, bar]) => bar.y);
        rising(tops, `the bar of ${data.vocab[index]} in ${position.id}`);
        assert.ok(distinct(tops) >= 5 && near(tops[0], yOf(renormalized.get(index)), 1e-6) && near(tops[tops.length - 1], yOf(prob), 1e-6), `the bar of ${data.vocab[index]} in ${position.id} shrinks back to ${prob}`);
        for (const [drawn, bar] of seen) {
          if (bar.y < yOf(prob) - 0.5) assert.ok(drawn.paths.some((item) => item.kind === 'stroke' && near(item.box[1], yOf(prob) + 0.5, 1e-9) && near(item.box[0], barX(panel, index))), "the teacher's mark shows where it is going");
        }
      } else {
        const alphas = seen.map(([, bar]) => bar.alpha);
        rising(alphas, `the faded bar of ${data.vocab[index]} in ${position.id}`);
        assert.ok(distinct(alphas) >= 5 && near(alphas[0], 0.3, 0.01) && near(alphas[alphas.length - 1], 1, 1e-9), `the bar of ${data.vocab[index]} in ${position.id} comes back`);
      }
    });
  });
  const end = drawnAt(beat.start + beat.duration - 1e-6);
  trace.positions.forEach((position, panel) => position.probs.forEach((prob, index) => {
    const bar = barOf(end, panel, index);
    assert.ok(bar.color === COLOR.blue && near(bar.alpha, 1, 1e-9) && near(bar.y, yOf(prob), 1e-9), `${data.vocab[index]} of ${position.id} stands blue at ${prob}`);
  }));
});

test('in each practice step the threshold draws across with its label riding its end, the running mass climbs smoothly to the crossing, and each rank drops in as the mass reaches its bar', () => {
  for (const beat of beatsOf('practice')) {
    const panel = beat.position;
    const position = trace.positions[panel];
    const tp = position.top_p;
    const frames = framesIn(beat);
    const x0 = PANEL_X[panel];
    const lines = frames.map(([, drawn]) => [drawn, drawn.paths.find((item) => item.kind === 'stroke' && item.color === COLOR.amber && item.alpha > 0 && near(item.box[0], x0 + 14) && near(item.box[1], yOf(trace.p)) && near(item.box[3], yOf(trace.p)))]).filter(([, line]) => line);
    const ends = lines.map(([, line]) => line.box[2]);
    rising(ends, `the threshold of ${position.id}`);
    assert.ok(distinct(ends) >= 5 && near(ends[ends.length - 1], x0 + PANEL_W - 14, 1e-9), `the threshold of ${position.id} draws across`);
    for (const [drawn, line] of lines) {
      assert.ok(drawn.texts.some((item) => item.text === `p ${trace.p}` && near(item.x, line.box[2] - 30, 1e-9)), `the label of the threshold rides its end in ${position.id}`);
    }
    // The running mass: a blue path from the first bar's point, its end on the way between two points.
    const points = [];
    let mass = 0;
    position.probs.forEach((prob, index) => { mass += prob; points.push([barX(panel, index) + BAR_W / 2, yOf(mass)]); });
    const paths = frames.map(([, drawn]) => drawn.paths.find((item) => item.kind === 'stroke' && item.color === COLOR.blue && item.alpha > 0 && near(item.box[0], points[0][0], 1e-9))).filter(Boolean);
    const reach = paths.map((item) => item.box[2]);
    rising(reach, `the running mass of ${position.id}`);
    assert.ok(near(reach[reach.length - 1], points[tp.count - 1][0], 1e-6), `the running mass of ${position.id} stops at the bar where it reaches ${trace.p}`);
    if (tp.count > 1) {
      assert.ok(distinct(reach) >= 3 * (tp.count - 1), `the running mass of ${position.id} climbs smoothly, not bar by bar`);
      for (const item of paths) {
        const [endX, endY] = [item.box[2], item.box[1]];
        const step = points.findIndex(([x], index) => index + 1 < points.length && x <= endX + 1e-9 && endX <= points[index + 1][0] + 1e-9);
        const [ax, ay] = points[step];
        const [bx, by] = points[step + 1];
        assert.ok(Math.abs((endX - ax) * (by - ay) - (endY - ay) * (bx - ax)) < 1e-6, `the end of the running mass of ${position.id} keeps to the line between two bars`);
      }
    }
    tp.kept.forEach(([index, prob]) => {
      const label = `#${index + 1}`;
      const ys = frames.map(([, drawn]) => drawn.texts.find((item) => item.text === label && near(item.x, barX(panel, index) + BAR_W / 2) && item.alpha > 0)).filter(Boolean).map((item) => item.y);
      comesIn(ys, yOf(prob) - 18 - 8, `the rank ${label} in the practice of ${position.id}`);
    });
  }
});

test('every step ends on its own picture: no ring, every bar at its full height, the threshold whole', () => {
  for (const beat of timeline.beats) {
    const at = beat.start + beat.duration - 1e-6;
    const drawn = drawnAt(at);
    const scene = sceneAt(timeline, trace, data, at);
    assert.equal(drawn.paths.filter((item) => item.kind === 'stroke' && item.color === COLOR.green && item.alpha > 0).length, 0, `no ring at the end of ${beat.kind}`);
    scene.panels.forEach((panel, p) => panel.bars.forEach((bar) => {
      const drawnBar = barOf(drawn, p, bar.index);
      assert.ok(drawnBar && near(drawnBar.y, yOf(bar.height), 1e-9), `bar ${bar.index} of panel ${p} stands at its height at the end of ${beat.kind}`);
    }));
    for (const line of drawn.paths.filter((item) => item.kind === 'stroke' && item.color === COLOR.amber && item.alpha > 0)) {
      assert.ok(PANEL_X.some((x0) => near(line.box[0], x0 + 14) && near(line.box[2], x0 + PANEL_W - 14)), `the threshold is whole at the end of ${beat.kind}`);
    }
  }
});

// ---------------------------------------------------------------- further inputs

// After each rest the figure truncates another teacher. Each must replay what the Python functions do, its captions
// must state its own positions, tokens, masses and counts, each pick must ring exactly its kept bars in rank order and
// grow them to their renormalized values, each practice step must draw its own threshold and stop the running mass
// where it reaches p, and every text must stay inside its panel, clear of the header.
const alternateTraces = read('../scenarios/truncate-teacher-top-k/python/fixtures/alternate-traces.json');
const alternates = read('../scenarios/truncate-teacher-top-k/python/fixtures/alternate-inputs.json').map((input, index) => {
  const own = buildTrace(input);
  return { data: input, stored: alternateTraces[index], trace: own, timeline: buildTimeline(own, input) };
});
const drawnFor = (run, seconds) => {
  const out = motionRecorder(W, H);
  const state = { globalAlpha: 1, fillStyle: '#000', strokeStyle: '#000', lineWidth: 1, font: '', textAlign: 'start' };
  const stack = [];
  const ctx = new Proxy(out.ctx, {
    get: (target, key) => {
      if (key === 'roundRect') return (x, y, w, h) => target.rect(x, y, w, h);
      if (key === 'save') return () => stack.push({ ...state });
      if (key === 'restore') return () => { const saved = stack.pop(); if (saved) for (const [name, value] of Object.entries(saved)) { state[name] = value; target[name] = value; } };
      return target[key];
    },
    set: (target, key, value) => { state[key] = value; target[key] = value; return true; },
  });
  drawScene(ctx, sceneAt(run.timeline, run.trace, run.data, seconds));
  return out;
};
const framesFor = (run, beat) => momentsIn(beat).map((t) => [t, drawnFor(run, t)]);
const LESSON_WORDS = /\b(key|scope|secret|api|old) 0\.\d{3}|revoke the old|calls need the read|rotate the API|\bp[1-3]\b/;
const FURTHER = [
  ["What shipped: the whole distribution stored at every position, 6 floats here and thirty two thousand in production. The top 2 per position are enough to keep.",
    "o1 (after \"cancel the\"): the 2 largest are order 0.340, refund 0.260. The other 4, 0.400 of the mass, are dropped.",
    "Renormalized by the kept mass 0.600: order 0.567, refund 0.433. They sum to one again; the ratios between them are unchanged.",
    "o2 (after \"track my\"): the 2 largest are order 0.550, refund 0.200. The other 4, 0.250 of the mass, are dropped.",
    "Renormalized by the kept mass 0.750: order 0.733, refund 0.267. They sum to one again; the ratios between them are unchanged.",
    "o3 (after \"where is my\"): the 2 largest are order 0.820, refund 0.070. The other 4, 0.110 of the mass, are dropped.",
    "Renormalized by the kept mass 0.890: order 0.921, refund 0.079. They sum to one again; the ratios between them are unchanged.",
    "Stored: 2 (index, probability) pairs per position instead of 6 probabilities; mean dropped mass 0.253. Distance of the stored targets from the teacher (KL, minus the log of the kept mass): 0.5108, 0.2877, 0.1165; the flat o1 loses the most.",
    "Practice variation: top-p keeps the smallest set of largest probabilities whose running mass reaches 0.8, so a confident position stores fewer tokens and a flat one stores more.",
    "o1: the running mass reaches 0.8 at the fourth token (cart, total 0.900), so 4 are kept and 0.100 is dropped; top-k kept 2.",
    "o2: the running mass reaches 0.8 at the third token (item, total 0.850), so 3 are kept and 0.150 is dropped; top-k kept 2.",
    "o3: the running mass reaches 0.8 at the first token (order, total 0.820), so 1 is kept and 0.180 is dropped; top-k kept 2."],
  ["What shipped: the whole distribution stored at every position, 6 floats here and thirty two thousand in production. The top 4 per position are enough to keep.",
    "e1 (after \"on a timeout,\"): the 4 largest are retry 0.420, wait 0.250, fail 0.140, skip 0.100. The other 2, 0.090 of the mass, are dropped.",
    "Renormalized by the kept mass 0.910: retry 0.462, wait 0.275, fail 0.154, skip 0.110. They sum to one again; the ratios between them are unchanged.",
    "e2 (after \"if the call errors,\"): the 4 largest are retry 0.720, wait 0.120, fail 0.080, skip 0.040. The other 2, 0.040 of the mass, are dropped.",
    "Renormalized by the kept mass 0.960: retry 0.750, wait 0.125, fail 0.083, skip 0.042. They sum to one again; the ratios between them are unchanged.",
    "e3 (after \"when rate limited,\"): the 4 largest are retry 0.300, wait 0.300, fail 0.160, skip 0.120. retry and wait tie at 0.300; the lower index wins. The other 2, 0.120 of the mass, are dropped.",
    "Renormalized by the kept mass 0.880: retry 0.341, wait 0.341, fail 0.182, skip 0.136. They sum to one again; the ratios between them are unchanged.",
    "Stored: 4 (index, probability) pairs per position instead of 6 probabilities; mean dropped mass 0.083. Distance of the stored targets from the teacher (KL, minus the log of the kept mass): 0.0943, 0.0408, 0.1278; the flat e3 loses the most.",
    "Practice variation: top-p keeps the smallest set of largest probabilities whose running mass reaches 0.9, so a confident position stores fewer tokens and a flat one stores more.",
    "e1: the running mass reaches 0.9 at the fourth token (skip, total 0.910), so 4 are kept and 0.090 is dropped; top-k kept 4.",
    "e2: the running mass reaches 0.9 at the third token (fail, total 0.920), so 3 are kept and 0.080 is dropped; top-k kept 4.",
    "e3: the running mass reaches 0.9 at the fifth token (log, total 0.960), so 5 are kept and 0.040 is dropped; top-k kept 4."],
];

test('the further inputs replay what the Python solution does, and their captions state their own positions, tokens, masses and counts', () => {
  assert.equal(alternates.length, FURTHER.length);
  alternates.forEach((alt, index) => {
    assert.deepEqual(alt.trace, alt.stored);
    assert.deepEqual(alt.timeline.beats.map((beat) => beat.kind), kinds);
    const captions = alt.timeline.beats.flatMap((beat) => [beat.caption, beat.captionLate].filter(Boolean));
    for (const caption of FURTHER[index]) assert.ok(captions.includes(caption), `input ${index + 2}: ${caption}`);
    assert.ok(!LESSON_WORDS.test(captions.join(' ')), `input ${index + 2} borrows nothing from the lesson's positions`);
    for (const beat of alt.timeline.beats) {
      for (const item of drawnFor(alt, beat.start + beat.duration - 1e-6).texts) {
        assert.ok(!data.vocab.includes(item.text) && !LESSON_WORDS.test(item.text) && !data.positions.some((position) => item.text.includes(position.context)), `input ${index + 2}: "${item.text}" at the end of ${beat.kind}`);
      }
    }
    const end = sceneAt(alt.timeline, alt.trace, alt.data, alt.timeline.duration);
    assert.deepEqual(end.panels.map((panel) => panel.bars.filter((bar) => bar.state === 'kept').length), alt.stored.positions.map((position) => position.top_p.count));
    assert.deepEqual(end.panels.map((panel) => panel.cumulative.crossing), alt.stored.positions.map((position) => position.top_p.count - 1));
  });
});

test('each further input: each pick rings exactly its kept bars in rank order as their ranks drop in, and each renormalize grows them to their new values', () => {
  for (const alt of alternates) {
    for (const beat of alt.timeline.beats.filter((item) => item.kind === 'pick')) {
      const panel = beat.position;
      const position = alt.trace.positions[panel];
      const frames = framesFor(alt, beat);
      const firsts = position.kept.map(([index, prob], rank) => {
        const box = ringBox(panel, { index, height: position.probs[index] });
        const widths = frames.map(([, drawn]) => drawn.paths.find((item) => item.kind === 'stroke' && item.color === COLOR.green && item.alpha > 0 && centred(item, box))).filter(Boolean).map((item) => item.box[2] - item.box[0]);
        assert.ok(distinct(widths) >= 5 && near(widths[0], box[2] + 2 * CLOSE_IN, 0.6) && near(widths.at(-1), box[2], 1e-9), `the ring on ${alt.data.vocab[index]} in ${position.id} is seen closing in`);
        const ys = frames.map(([, drawn]) => drawn.texts.find((item) => item.text === `#${rank + 1}` && near(item.x, barX(panel, index) + BAR_W / 2) && item.alpha > 0)).filter(Boolean).map((item) => item.y);
        comesIn(ys, yOf(prob) - 18, `the rank #${rank + 1} in ${position.id}`);
        return frames.find(([, drawn]) => drawn.paths.some((item) => item.kind === 'stroke' && item.color === COLOR.green && centred(item, box)))[0];
      });
      rising(firsts, `the ranks of ${position.id} come in order`);
      const kept = new Set(position.kept.map(([index]) => index));
      position.probs.forEach((prob, index) => {
        if (kept.has(index)) return;
        const box = ringBox(panel, { index, height: prob });
        assert.ok(frames.every(([, drawn]) => !drawn.paths.some((item) => item.kind === 'stroke' && item.color === COLOR.green && centred(item, box))), `${alt.data.vocab[index]} in ${position.id} is dropped, not ringed`);
        assert.ok(near(barOf(frames.at(-1)[1], panel, index, COLOR.red).alpha, 0.3, 1e-9), `${alt.data.vocab[index]} in ${position.id} ends faded`);
      });
      const status = frames.at(-1)[1].texts;
      assert.ok(status.some((item) => item.text === `kept ${alt.trace.k} of 6, mass ${position.kept_mass.toFixed(3)}`) && status.some((item) => item.text === `dropped mass ${position.dropped.toFixed(3)}`), `the status of ${position.id}`);
    }
    for (const beat of alt.timeline.beats.filter((item) => item.kind === 'renorm')) {
      const panel = beat.position;
      const position = alt.trace.positions[panel];
      const frames = framesFor(alt, beat);
      for (const [index, value] of position.renormalized) {
        const tops = frames.map(([, drawn]) => barOf(drawn, panel, index, COLOR.green)).filter(Boolean).map((bar) => bar.y);
        rising(tops.map((y) => -y), `the bar of ${alt.data.vocab[index]} in ${position.id}`);
        assert.ok(distinct(tops) >= 5 && near(tops[0], yOf(position.probs[index]), 1e-9) && near(tops.at(-1), yOf(value), 1e-6), `the bar of ${alt.data.vocab[index]} grows to ${value}`);
      }
      const end = drawnFor(alt, beat.start + beat.duration - 1e-6);
      assert.ok(end.texts.some((item) => item.text === 'renormalized: sums to 1.000' && near(item.x, PANEL_X[panel] + 12)));
    }
  }
});

test('each further input: each practice step draws its own threshold, the running mass stops at the bar where it reaches p, and each top-p rank drops in', () => {
  for (const alt of alternates) {
    for (const beat of alt.timeline.beats.filter((item) => item.kind === 'practice')) {
      const panel = beat.position;
      const position = alt.trace.positions[panel];
      const tp = position.top_p;
      const frames = framesFor(alt, beat);
      const x0 = PANEL_X[panel];
      const lines = frames.map(([, drawn]) => drawn.paths.find((item) => item.kind === 'stroke' && item.color === COLOR.amber && item.alpha > 0 && near(item.box[0], x0 + 14) && near(item.box[1], yOf(alt.trace.p)) && near(item.box[3], yOf(alt.trace.p)))).filter(Boolean);
      assert.ok(distinct(lines.map((line) => line.box[2])) >= 5 && near(lines.at(-1).box[2], x0 + PANEL_W - 14, 1e-9), `the threshold of ${position.id} draws across at ${alt.trace.p}`);
      assert.ok(frames.at(-1)[1].texts.some((item) => item.text === `p ${alt.trace.p}`));
      const points = [];
      let mass = 0;
      position.probs.forEach((prob, index) => { mass += prob; points.push([barX(panel, index) + BAR_W / 2, yOf(mass)]); });
      const reach = frames.map(([, drawn]) => drawn.paths.find((item) => item.kind === 'stroke' && item.color === COLOR.blue && item.alpha > 0 && near(item.box[0], points[0][0], 1e-9))).filter(Boolean).map((item) => item.box[2]);
      if (tp.count > 1) {
        rising(reach, `the running mass of ${position.id}`);
        assert.ok(near(reach.at(-1), points[tp.count - 1][0], 1e-6), `the running mass of ${position.id} stops at the bar where it reaches ${alt.trace.p}`);
      } else assert.ok(reach.every((x) => near(x, points[0][0], 1e-9)), `the running mass of ${position.id} reaches ${alt.trace.p} at its first bar`);
      const crossing = frames.at(-1)[1].paths.filter((item) => item.kind === 'fill' && item.color === COLOR.amber && near((item.box[0] + item.box[2]) / 2, points[tp.count - 1][0], 1e-6) && near((item.box[1] + item.box[3]) / 2, points[tp.count - 1][1], 1e-6));
      assert.equal(crossing.length, 1, `the crossing dot of ${position.id} sits on its ${tp.count === 1 ? 'first' : 'last kept'} bar`);
      tp.kept.forEach(([index, prob]) => {
        const ys = frames.map(([, drawn]) => drawn.texts.find((item) => item.text === `#${index + 1}` && near(item.x, barX(panel, index) + BAR_W / 2) && item.alpha > 0)).filter(Boolean).map((item) => item.y);
        comesIn(ys, yOf(prob) - 18 - 8, `the rank #${index + 1} in the practice of ${position.id}`);
      });
    }
  }
});

test('each further input: every text stays inside its panel or the canvas, and every label above a bar stays below the panel header', () => {
  const width = (item) => item.text.length * 0.6 * Number(/([\d.]+)px/.exec(item.font)[1]);
  for (const alt of alternates) {
    for (let t = 0; t <= alt.timeline.duration + 1e-9; t += 0.25) {
      for (const item of drawnFor(alt, Math.min(t, alt.timeline.duration)).texts) {
        if (item.alpha <= 0) continue;
        const x0 = item.align === 'center' ? item.x - width(item) / 2 : item.x;
        const x1 = x0 + width(item);
        assert.ok(x0 >= 0 && x1 <= W - 8, `"${item.text}" on the canvas at ${t}`);
        const panel = PANEL_X.findIndex((left) => item.x > left && item.x < left + PANEL_W);
        if (item.y > 60 && item.y < 410 && panel >= 0) {
          assert.ok(x0 >= PANEL_X[panel] + 4 && x1 <= PANEL_X[panel] + PANEL_W - 4, `"${item.text}" inside panel ${panel + 1} at ${t}`);
          if (item.y > 80) assert.ok(item.y >= 92, `"${item.text}" clear of the header of panel ${panel + 1} at ${t}`);
        }
      }
    }
  }
});
