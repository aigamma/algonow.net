// The lesson animation must replay the real scoring functions: its trace is
// compared with the fixture the Python suite derives from solution.py, its
// timeline must be a reading pace, and its scenes must stay consistent at
// every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, normalize, tokenF1, exactMatch, scorePair, W, H } from '../scenarios/exact-match-and-token-f1/visuals/answerScoreModel.js';
import { DROP_PX, CLOSE_IN, COLOR, LX, RX, PRED_Y, GOLD_Y, CHIP_H, METER_Y, chipBoxes, listLines, ringBox } from '../scenarios/exact-match-and-token-f1/visuals/answerScoreModel.js';
import { near, motionRecorder } from './helpers/lesson-motion.mjs';

const read = (relative) => JSON.parse(fs.readFileSync(new URL(relative, import.meta.url), 'utf8'));
const data = read('../scenarios/exact-match-and-token-f1/python/fixtures/answers.json');
const expected = read('../scenarios/exact-match-and-token-f1/python/fixtures/expected-trace.json');
const trace = buildTrace(data);
const timeline = buildTimeline(trace, data);
const kinds = timeline.beats.map((beat) => beat.kind);

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual(normalize('  Rotate,   the\tKEY!!  ', data.articles), ['rotate', 'key']);
  assert.deepEqual(normalize('A key in an hour: 7 days', data.articles), ['key', 'in', 'hour', '7', 'days']);
  assert.deepEqual(tokenF1('', '', data.articles), [0, 1, 1, 1]);
  assert.deepEqual(tokenF1('no', 'yes', data.articles), [0, 0, 0, 0]);
  assert.equal(tokenF1('seven days', '7 days', data.articles)[3], tokenF1('7 days', 'seven days', data.articles)[3]);
  assert.equal(exactMatch('read scope', 'scope read', data.articles), 0);
  assert.deepEqual(scorePair('seven days', ['7 days', 'seven days'], data.articles).f1, 1);
});

test('the timeline is a reading pace and complete: no beat under a second, about half a minute in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 1, `${beat.kind} lasts ${beat.duration} seconds`);
  for (const beat of timeline.beats.filter((b) => b.kind === 'pair')) assert.ok(beat.duration >= 2.2 && beat.duration <= 3, 'about three seconds per pair');
  assert.deepEqual(timeline.beats.filter((b) => b.kind === 'pair').map((b) => b.index), [0, 1, 2, 3, 4]);
  assert.deepEqual(kinds.filter((kind) => kind !== 'pair'), ['intro', 'outro', 'practice-intro', 'practice']);
});

test('captions state the measured numbers and the final scene holds the practice result', () => {
  const captions = timeline.beats.map((beat) => `${beat.caption} ${beat.captionLate || ''}`).join(' ');
  for (const phrase of ['0 of 5 pairs are equal as strings', 'both read read scope, so exact match 1 and F1 1.000', '6 tokens against 9 after normalization, 5 shared',
    'precision 0.833, recall 0.556, F1 0.667', '1 shared: precision 0.500, recall 0.500, F1 0.500', 'both read billing then invoices', 'no shared token, so the overlap is 0 and F1 is 0.000',
    'exact match 0.400 (2 of 5) and F1 0.633', 'normalization rescued e1 and e4', 'gave e2 and e3 partial credit', 'e3 gains the gold answer "seven days": exact match 1, F1 1.000',
    "e2's second gold answer scores 0.500, so its 0.667 stands", 'Means: exact match 0.600, F1 0.733']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  const end = sceneAt(timeline, trace, data, timeline.duration);
  assert.equal(end.finished, true);
  assert.equal(end.pair.id, 'e3');
  assert.equal(end.pair.gold, 'seven days');
  assert.equal(end.pair.meters.f1, 1);
  assert.equal(end.pair.em, 1);
  assert.deepEqual(end.running.perPair.map((entry) => entry.f1), [1, 0.666667, 1, 1, 0]);
  assert.equal(end.running.em, 3);
  assert.ok(Math.abs(end.running.meanF1 - expected.practice.mean_f1) < 1e-6);
});

test('each pair beat ends on that pair\'s own scores and links exactly the overlap', () => {
  for (const beat of timeline.beats.filter((b) => b.kind === 'pair')) {
    const scene = sceneAt(timeline, trace, data, beat.start + beat.duration - 0.01);
    const row = expected.rows[beat.index];
    assert.equal(scene.pair.id, row.id);
    assert.deepEqual([scene.pair.meters.precision, scene.pair.meters.recall, scene.pair.meters.f1], [row.precision, row.recall, row.f1]);
    assert.equal(scene.pair.links.length, row.overlap, `${row.id} links`);
    assert.equal(scene.pair.predictionChips.filter((chip) => chip.dropped).length, row.prediction_words.length - row.prediction_tokens.length);
    assert.equal(scene.pair.meters.fill, 1);
    assert.equal(scene.running.n, beat.index + 1);
  }
  const outro = timeline.beats.find((b) => b.kind === 'outro');
  const atOutro = sceneAt(timeline, trace, data, outro.start + 1);
  assert.deepEqual(atOutro.running.perPair.map((entry) => entry.em), [1, 0, 0, 1, 0]);
  assert.equal(atOutro.running.em, 2);
  assert.ok(Math.abs(atOutro.running.meanF1 - expected.mean_f1) < 1e-6);
});

test('every sampled moment is consistent: meters within the unit interval, counts never shrink before the practice, captions present', () => {
  const practice = timeline.beats.find((b) => b.kind === 'practice');
  let lastN = 0;
  for (let t = 0; t <= timeline.duration; t += 0.25) {
    const scene = sceneAt(timeline, trace, data, t);
    assert.ok(scene.caption.length > 20, `caption at ${t}`);
    if (scene.pair) {
      for (const value of [scene.pair.meters.precision, scene.pair.meters.recall, scene.pair.meters.f1, scene.pair.meters.fill, scene.pair.linkAlpha]) {
        assert.ok(value >= 0 && value <= 1, `meter value at ${t}`);
      }
      for (const chip of [...scene.pair.predictionChips, ...scene.pair.goldChips]) assert.ok(chip.alpha >= 0 && chip.alpha <= 1);
    }
    if (t < practice.start) { assert.ok(scene.running.n >= lastN, `scored count shrank at ${t}`); lastN = scene.running.n; }
    assert.equal(scene.running.perPair.length, data.pairs.length);
  }
});

test('drawScene runs against a bare 2D context at sampled moments', () => {
  const calls = new Set();
  const ctx = new Proxy({}, {
    get: (target, key) => (key === 'canvas' ? { width: W, height: H } : (...args) => { calls.add(String(key)); return undefined; }),
    set: () => true,
  });
  for (const t of [0, 1, 2, 3, 3.5, 4.5, 5.5, 6.5, 9, 12, 15, 17.9, 18.5, 20, 21.5, 23, 24, timeline.duration]) {
    drawScene(ctx, sceneAt(timeline, trace, data, t));
  }
  for (const needed of ['fillRect', 'fillText', 'stroke', 'fill', 'beginPath']) assert.ok(calls.has(needed), needed);
});

// ---------------------------------------------------------------- motion

// The recorder, with the canvas state that save and restore keep, rounded rectangles recorded as rectangles, and
// every straight segment recorded with its two ends, colour and alpha.
const drawnWith = (run, seconds) => {
  const out = motionRecorder(W, H);
  const state = { globalAlpha: 1, fillStyle: '#000', strokeStyle: '#000', lineWidth: 1, font: '', textAlign: 'start' };
  const stack = [];
  const segments = [];
  let at = null;
  const ctx = new Proxy(out.ctx, {
    get: (target, key) => {
      if (key === 'roundRect') return (x, y, w, h) => target.rect(x, y, w, h);
      if (key === 'save') return () => stack.push({ ...state });
      if (key === 'restore') return () => { const saved = stack.pop(); if (saved) for (const [name, value] of Object.entries(saved)) { state[name] = value; target[name] = value; } };
      if (key === 'moveTo') return (x, y) => { at = [x, y]; target.moveTo(x, y); };
      if (key === 'lineTo') return (x, y) => { segments.push({ from: at, to: [x, y], color: state.strokeStyle, alpha: state.globalAlpha }); at = [x, y]; target.lineTo(x, y); };
      return target[key];
    },
    set: (target, key, value) => { state[key] = value; target[key] = value; return true; },
  });
  const scene = sceneAt(run.timeline, run.trace, run.data, seconds);
  drawScene(ctx, scene);
  return { ...out, segments, scene };
};
const drawnAt = (seconds) => drawnWith({ timeline, trace, data }, seconds);
const rising = (values, what) => values.forEach((value, step) => step === 0 || assert.ok(value >= values[step - 1] - 1e-9, `${what} only goes one way`));
const distinct = (values) => new Set(values.map((value) => value.toFixed(2))).size;
const momentsIn = (beat) => { const out = []; for (let t = beat.start; t < beat.start + beat.duration - 1e-6; t += 0.02) out.push(t); return out; };
const framesIn = (beat) => momentsIn(beat).map((t) => [t, drawnAt(t)]);
const beatsOf = (kind) => timeline.beats.filter((beat) => beat.kind === kind);
const endOf = (beat) => drawnAt(beat.start + beat.duration - 1e-6);
const centred = (item, box) => near((item.box[0] + item.box[2]) / 2, box[0] + box[2] / 2, 1e-6) && near((item.box[1] + item.box[3]) / 2, box[1] + box[3] / 2, 1e-6);
const boxOf = (ring) => ringBox({}, { pairs: data.pairs }, ring);
const ringBoxes = [0, 1, 2, 3, 4].flatMap((index) => [boxOf({ kind: 'listed', index }), boxOf({ kind: 'row', index })]);
const isRing = (item) => item.kind === 'stroke' && item.alpha > 0 && [COLOR.red, COLOR.green, COLOR.blue, COLOR.amber].includes(item.color) && ringBoxes.some((box) => centred(item, box));
const ys = (frames, find) => frames.map(([, drawn]) => drawn.texts.find((item) => item.alpha > 0 && find(item))).filter(Boolean).map((item) => item.y);
// A text that drops (or, with `below`, rises) DROP_PX into its place and settles there.
const comesIn = (values, rest, what, below = false) => {
  rising(below ? values.map((y) => -y) : values, what);
  assert.ok(distinct(values) >= 5 && near(values[0], rest + (below ? DROP_PX : -DROP_PX), 1) && near(values[values.length - 1], rest, 1e-9), `${what} comes ${DROP_PX} px into place`);
};
// A ring seen closing in on its box from CLOSE_IN px out, in its colour; gives the moment it was first seen.
const closing = (frames, ring, color, what) => {
  const box = boxOf(ring);
  const own = (drawn) => drawn.paths.find((item) => isRing(item) && item.color === color && centred(item, box));
  const widths = frames.map(([, drawn]) => own(drawn)).filter(Boolean).map((item) => item.box[2] - item.box[0]);
  assert.ok(widths.length > 0, `${what} is ringed`);
  rising(widths.map((w) => -w), `the ring on ${what}`);
  assert.ok(distinct(widths) >= 5 && near(widths[0], box[2] + 2 * CLOSE_IN, 0.6) && near(widths[widths.length - 1], box[2], 1e-9), `the ring on ${what} is seen closing in`);
  return frames.find(([, drawn]) => own(drawn))[0];
};
const notRinged = (frames, index, what) => assert.ok(frames.every(([, drawn]) => !drawn.paths.some((item) => isRing(item) && centred(item, boxOf({ kind: 'row', index })))), what);
// The links of one pair view: each grows straight down from its model token to its gold token, one after another.
const linksGrow = (frames, pair, what) => {
  const predBoxes = chipBoxes(pair.predictionChips), goldBoxes = chipBoxes(pair.goldChips);
  const firsts = pair.links.map((link) => {
    const [x0, y0, x1, y1] = [predBoxes[link.from].x + predBoxes[link.from].w / 2, PRED_Y + CHIP_H, goldBoxes[link.to].x + goldBoxes[link.to].w / 2, GOLD_Y];
    const own = (drawn) => drawn.segments.find((segment) => segment.color === COLOR.green && segment.alpha > 0 && near(segment.from[0], x0) && near(segment.from[1], y0));
    const seen = frames.map(([t, drawn]) => [t, own(drawn)]).filter(([, segment]) => segment);
    const reach = seen.map(([, segment]) => (segment.to[1] - y0) / (y1 - y0));
    const word = pair.predictionChips[link.from].text;
    rising(reach, `the link from ${word} in ${what}`);
    assert.ok(distinct(reach) >= 5 && near(reach[reach.length - 1], 1, 1e-9), `the link from ${word} in ${what} grows all the way down`);
    for (const [part, [, segment]] of reach.map((value, k) => [value, seen[k]])) assert.ok(near(segment.to[0], x0 + (x1 - x0) * part, 1e-6), `the link from ${word} in ${what} keeps to its line`);
    return seen[0][0];
  });
  rising(firsts, `the links of ${what} grow one after another`);
  assert.equal(distinct(firsts), firsts.length, `the links of ${what} grow one after another`);
};

test('the five pairs drop into the list one after another, then the shipped line drops in and a red ring closes on each pair in turn: none is equal as a string', () => {
  const frames = framesIn(beatsOf('intro')[0]);
  const firsts = data.pairs.map((pair, index) => {
    const [first, second] = listLines(pair);
    const seen = frames.map(([t, drawn]) => [t, drawn, drawn.texts.find((item) => item.text === first && near(item.x, LX) && item.alpha > 0)]).filter(([, , item]) => item);
    comesIn(seen.map(([, , item]) => item.y), 78 + index * 44, `pair ${pair.id}`);
    for (const [, drawn, line] of seen) assert.ok(drawn.texts.some((item) => item.text === second && near(item.y, line.y + 16, 1e-9)), `the gold line of ${pair.id} moves with it`);
    return seen[0][0];
  });
  rising(firsts, 'one pair after another');
  assert.equal(distinct(firsts), data.pairs.length);
  comesIn(ys(frames, (item) => item.text.startsWith('what shipped: string equality') && near(item.x, LX)), 78 + data.pairs.length * 44 + 4, 'the shipped line');
  assert.equal(trace.shipped.string_equal_count, 0);
  const rings = data.pairs.map((pair, index) => closing(frames, { kind: 'listed', index }, COLOR.red, `pair ${pair.id}`));
  rising(rings, 'one ring after another');
  assert.equal(distinct(rings), data.pairs.length);
});

test('in each pair beat the raw strings rise in, the tokens rise into their rows as chips from left to right, and the dropped articles fade and stay struck through', () => {
  for (const beat of beatsOf('pair')) {
    const frames = framesIn(beat);
    const end = endOf(beat);
    const { pair } = end.scene;
    comesIn(ys(frames, (item) => item.text === `model: "${pair.prediction}"` && near(item.x, LX + 36)), 76, `the model answer of ${pair.id}`, true);
    comesIn(ys(frames, (item) => item.text === `gold:  "${pair.gold}"` && near(item.x, LX + 36)), 94, `the gold answer of ${pair.id}`, true);
    for (const [chips, rowY, what] of [[pair.predictionChips, PRED_Y, 'model'], [pair.goldChips, GOLD_Y, 'gold']]) {
      const boxes = chipBoxes(chips);
      const firsts = chips.map((chip, k) => {
        const centre = boxes[k].x + boxes[k].w / 2;
        const seen = frames.map(([t, drawn]) => [t, drawn.texts.find((item) => item.text === chip.text && near(item.x, centre) && item.y >= rowY + 15 - 1e-9 && item.y <= rowY + 15 + DROP_PX + 1e-9 && item.alpha > 0)]).filter(([, item]) => item);
        comesIn(seen.map(([, item]) => item.y), rowY + 15, `the ${what} chip ${chip.text} of ${pair.id}`, true);
        return seen[0][0];
      });
      rising(firsts, `the ${what} chips of ${pair.id} come left to right`);
      assert.equal(distinct(firsts), chips.length, `the ${what} chips of ${pair.id} come one after another`);
      chips.forEach((chip, k) => {
        if (!chip.dropped) return;
        assert.ok(near(chip.alpha, 0.3, 1e-9), `the article ${chip.text} of ${pair.id} has faded`);
        assert.ok(end.segments.some((segment) => near(segment.from[0], boxes[k].x + 5) && near(segment.from[1], rowY + 11, 1e-9) && near(segment.to[0], boxes[k].x + boxes[k].w - 5)), `the article ${chip.text} of ${pair.id} is struck through`);
      });
    }
  }
});

test('the green links grow one after another from each matched model token down to its gold token, one per shared token', () => {
  for (const beat of beatsOf('pair')) {
    const { pair } = endOf(beat).scene;
    assert.equal(pair.links.length, trace.rows[beat.index].overlap, `${pair.id} links its overlap`);
    linksGrow(framesIn(beat), pair, pair.id);
  }
});

test("as the meters fill the exact-match badge drops in and the pair's bar grows in the chart on the right", () => {
  for (const beat of beatsOf('pair')) {
    const row = trace.rows[beat.index];
    const frames = framesIn(beat);
    comesIn(ys(frames, (item) => item.text.startsWith(`exact match ${row.em}   overlap ${row.overlap} of `) && near(item.x, LX + 82)), METER_Y[2] + 36, `the badge of ${row.id}`);
    const barY = 248 + beat.index * 30;
    const widths = frames.map(([, drawn]) => drawn.paths.find((item) => item.kind === 'fill' && item.alpha > 0 && near(item.box[0], RX + 44) && near(item.box[1], barY) && [COLOR.green, COLOR.blue, COLOR.red].includes(item.color))).filter(Boolean).map((item) => item.box[2] - item.box[0]);
    rising(widths, `the bar of ${row.id}`);
    assert.ok(near(widths[widths.length - 1], 120 * row.f1, 1e-9), `the bar of ${row.id} ends at its F1`);
    if (row.f1 > 0) assert.ok(distinct(widths) >= 5 && widths[0] < 120 * row.f1 * 0.1, `the bar of ${row.id} is seen growing`);
  }
});

test('the running lines that change drop in as each pair is scored; the others hold still', () => {
  let before = null;
  for (const beat of beatsOf('pair')) {
    const frames = framesIn(beat);
    const lineAt = (drawn, y) => drawn.texts.find((item) => near(item.x, RX + 12) && item.alpha > 0 && item.y > y - DROP_PX - 1 && item.y <= y + 1e-9);
    const after = [126, 150, 174].map((y) => lineAt(endOf(beat), y).text);
    [126, 150, 174].forEach((y, k) => {
      const values = frames.map(([, drawn]) => lineAt(drawn, y)).filter((item) => item && item.text === after[k]).map((item) => item.y);
      if (!before || before[k] !== after[k]) comesIn(values, y, `"${after[k]}"`);
      else assert.ok(values.length > 0 && values.every((value) => near(value, y, 1e-9)), `"${after[k]}" holds still`);
    });
    before = after;
  }
});

test('the outro lines drop in one after another while rings mark the pairs normalization rescued, then the pairs F1 gave partial credit', () => {
  const frames = framesIn(beatsOf('outro')[0]);
  const firsts = [0, 1, 2, 3, 4].map((k) => {
    const rest = 96 + k * 28;
    const seen = frames.map(([t, drawn]) => [t, drawn.texts.find((item) => near(item.x, LX) && item.alpha > 0 && item.y > rest - DROP_PX - 1 && item.y <= rest + 1e-9)]).filter(([, item]) => item);
    comesIn(seen.map(([, item]) => item.y), rest, `outro line ${k + 1}`);
    return seen[0][0];
  });
  rising(firsts, 'one line after another');
  assert.equal(distinct(firsts), 5);
  const indicesOf = (keep) => trace.rows.map((row, index) => [row, index]).filter(([row]) => keep(row)).map(([, index]) => index);
  const rescued = indicesOf((row) => row.em === 1 && !row.string_equal);
  const partial = indicesOf((row) => row.em === 0 && row.f1 > 0);
  assert.deepEqual([rescued, partial], [[0, 3], [1, 2]]);
  const rescuedAt = rescued.map((index) => closing(frames, { kind: 'row', index }, COLOR.green, `the bar of ${trace.rows[index].id}`));
  const partialAt = partial.map((index) => closing(frames, { kind: 'row', index }, COLOR.blue, `the bar of ${trace.rows[index].id}`));
  assert.ok(Math.max(...rescuedAt) < Math.min(...partialAt), 'the rescued pairs first, then the partial credit');
  notRinged(frames, 4, 'e5, a plain miss, is not ringed');
});

test('the practice intro rings the pairs that carry more than one acceptable gold answer', () => {
  const frames = framesIn(beatsOf('practice-intro')[0]);
  const several = trace.practice.rows.map((row, index) => [row, index]).filter(([row]) => row.golds.length > 1).map(([, index]) => index);
  assert.deepEqual(several.map((index) => trace.rows[index].id), ['e2', 'e3']);
  const firsts = several.map((index) => closing(frames, { kind: 'row', index }, COLOR.amber, `the bar of ${trace.rows[index].id}`));
  rising(firsts, 'one after another');
  assert.equal(distinct(firsts), several.length);
  for (const index of [0, 3, 4]) notRinged(frames, index, `${trace.rows[index].id} has one gold answer and is not ringed`);
});

test("in the practice e3's first-gold line rises in, its links grow to both tokens, its bar grows from 0.500 to 1.000, and the exact-match count drops in as it turns 3", () => {
  const [beat] = beatsOf('practice');
  const frames = framesIn(beat);
  const index = trace.rows.findIndex((row) => row.id === 'e3');
  comesIn(ys(frames, (item) => item.text.startsWith('first gold: "7 days" scored F1 0.500') && near(item.x, LX + 36)), 112, 'the first-gold line', true);
  const { pair } = endOf(beat).scene;
  assert.equal(pair.links.length, 2);
  linksGrow(frames, pair, 'the practice');
  const widths = frames.map(([, drawn]) => drawn.paths.find((item) => item.kind === 'fill' && item.alpha > 0 && near(item.box[0], RX + 44) && near(item.box[1], 248 + index * 30) && [COLOR.green, COLOR.blue].includes(item.color))).filter(Boolean).map((item) => item.box[2] - item.box[0]);
  rising(widths, "e3's bar");
  assert.ok(distinct(widths) >= 5 && near(widths[0], 60, 1e-9) && near(widths[widths.length - 1], 120, 1e-9), "e3's bar grows from 0.500 to 1.000");
  comesIn(ys(frames, (item) => item.text === 'exact matches  3' && near(item.x, RX + 12)), 150, 'the exact-match count');
  const old = ys(frames, (item) => item.text === 'exact matches  2' && near(item.x, RX + 12));
  assert.ok(old.length > 0 && old.every((y) => near(y, 150, 1e-9)), 'the old count holds still until the blend lands');
});

test('every step ends on its own picture: no ring, every line, chip and link in place, every bar at its F1', () => {
  const listYs = [0, 1, 2, 3, 4].flatMap((index) => [78 + index * 44, 78 + index * 44 + 16]);
  for (const beat of timeline.beats) {
    const drawn = endOf(beat);
    const { scene } = drawn;
    assert.equal(drawn.paths.filter(isRing).length, 0, `no ring at the end of ${beat.kind}`);
    if (scene.pair) {
      const { pair } = scene;
      for (const [chips, rowY] of [[pair.predictionChips, PRED_Y], [pair.goldChips, GOLD_Y]]) {
        const boxes = chipBoxes(chips);
        chips.forEach((chip, k) => assert.ok(drawn.texts.some((item) => item.text === chip.text && near(item.x, boxes[k].x + boxes[k].w / 2) && near(item.y, rowY + 15, 1e-9)), `${chip.text} in place at the end of ${beat.kind}`));
      }
      const whole = drawn.segments.filter((segment) => segment.color === COLOR.green && near(segment.from[1], PRED_Y + CHIP_H) && near(segment.to[1], GOLD_Y, 1e-9));
      assert.equal(whole.length, pair.links.length, `every link whole at the end of ${beat.kind}`);
    }
    scene.running.perPair.forEach((entry, index) => {
      if (entry.alpha <= 0) return;
      const bar = drawn.paths.find((item) => item.kind === 'fill' && near(item.box[0], RX + 44) && near(item.box[1], 248 + index * 30) && [COLOR.green, COLOR.blue, COLOR.red].includes(item.color));
      assert.ok(bar && near(bar.box[2] - bar.box[0], 120 * entry.f1, 1e-9), `the bar of ${entry.id} at its F1 at the end of ${beat.kind}`);
    });
    const rests = new Map([
      [LX, [36, 76, PRED_Y - 8, GOLD_Y - 8, ...METER_Y.map((y) => y + 11), ...listYs, 78 + 5 * 44 + 4, ...[0, 1, 2, 3, 4].map((k) => 96 + k * 28)]],
      [LX + 36, [76, 94, 112]],
      [LX + 82, [METER_Y[2] + 36]],
      [RX + 12, [100, 126, 150, 174, 230, ...[0, 1, 2, 3, 4].map((index) => 248 + index * 30 + 11)]],
    ]);
    for (const [x, allowed] of rests) {
      for (const item of drawn.texts.filter((text) => near(text.x, x))) assert.ok(allowed.some((y) => near(item.y, y, 1e-9)), `"${item.text}" in place at the end of ${beat.kind}`);
    }
  }
});

// After each rest the figure plays another five pairs with their own acceptable
// gold answers. Each must replay what the Python functions do, its captions must
// state its own tokens, scores and practice, and its picture must stay whole.
const alternateTraces = read('../scenarios/exact-match-and-token-f1/python/fixtures/alternate-traces.json');
const alternates = read('../scenarios/exact-match-and-token-f1/python/fixtures/alternate-inputs.json').map((input, index) => {
  const own = buildTrace(input);
  return { data: input, stored: alternateTraces[index], trace: own, timeline: buildTimeline(own, input) };
});
const FURTHER = [
  { phrases: ['e1: "Roll back, then redeploy the last build" against "roll back the release and redeploy the last good build": 6 tokens against 8 after normalization, 5 shared: precision 0.833, recall 0.625, F1 0.714; exact match 0.',
    'e3: "a day" against "24 hours": no shared token, so the overlap is 0 and F1 is 0.000, without dividing by zero.',
    'e4: "It deploys from main" against "main": 4 tokens against 1 after normalization, 1 shared: precision 0.250, recall 1.000, F1 0.400; exact match 0.',
    'Means over the 5 pairs: exact match 0.400 (2 of 5) and F1 0.623. String equality scored 0 of 5; normalization rescued e2 and e5, and F1 gave e1 and e4 partial credit.',
    'e3 gains the gold answer "one day": exact match 0, F1 0.667. e1\'s second gold answer scores 0.500, so its 0.714 stands. Means: exact match 0.400, F1 0.756.'],
    firstGold: 'first gold: "24 hours" scored F1 0.000; the best acceptable answer counts', exact: 2, rescued: [1, 4], partial: [0, 3], several: [0, 2], changed: 2 },
  { phrases: ['e1: "Two-factor authentication" against "two factor authentication": 2 tokens against 3 after normalization, 1 shared: precision 0.500, recall 0.333, F1 0.400; exact match 0.',
    'e3: "Ask an admin" against "an admin": 2 tokens against 1 after normalization, 1 shared: precision 0.500, recall 1.000, F1 0.667; exact match 0.',
    'e5: "by email" against "SMS": no shared token',
    'Means over the 5 pairs: exact match 0.400 (2 of 5) and F1 0.613. String equality scored 0 of 5; normalization rescued e2 and e4, and F1 gave e1 and e3 partial credit.',
    'e3 gains the gold answer "ask an admin": exact match 1, F1 1.000. e1\'s second gold answer scores 0.000, so its 0.400 stands. Means: exact match 0.600, F1 0.680.'],
    firstGold: 'first gold: "an admin" scored F1 0.667; the best acceptable answer counts', exact: 3, rescued: [1, 3], partial: [0, 2], several: [0, 2], changed: 2 },
];
const rowBox = (index) => ringBox({}, { pairs: [] }, { kind: 'row', index });
const ringsOn = (drawn, color) => [0, 1, 2, 3, 4].filter((index) => drawn.paths.some((item) => item.kind === 'stroke' && item.alpha > 0 && item.color === color && centred(item, rowBox(index))));

test('the further inputs replay what the Python functions do, and their captions state their own tokens, scores and practice', () => {
  assert.equal(alternates.length, FURTHER.length);
  alternates.forEach((alt, index) => {
    assert.deepEqual(alt.trace, alt.stored);
    const captions = alt.timeline.beats.map((beat) => `${beat.caption} ${beat.captionLate || ''}`).join(' ');
    for (const phrase of FURTHER[index].phrases) assert.ok(captions.includes(phrase), `input ${index + 2}: ${phrase}`);
    assert.ok(!/7 days|seven days|read scope/.test(captions), `input ${index + 2} borrows nothing from the lesson's pairs`);
  });
  // The hyphen is punctuation, so normalization glues "Two-factor" into one token, and the chips show it.
  const accounts = alternates[1];
  const [first] = accounts.timeline.beats.filter((beat) => beat.kind === 'pair');
  const { pair } = drawnWith(accounts, first.start + first.duration - 1e-6).scene;
  assert.deepEqual([pair.predictionChips.map((chip) => chip.text), pair.goldChips.map((chip) => chip.text)], [['twofactor', 'authentication'], ['two', 'factor', 'authentication']]);
});

test('each further input: chips stay in the left area, the first-gold line ends before the right column, and the outro and practice ring their own pairs', () => {
  alternates.forEach((alt, index) => {
    const expect = FURTHER[index];
    for (const beat of alt.timeline.beats.filter((b) => b.kind === 'pair' || b.kind === 'practice')) {
      const { pair } = drawnWith(alt, beat.start + beat.duration - 1e-6).scene;
      for (const chips of [pair.predictionChips, pair.goldChips]) {
        const boxes = chipBoxes(chips);
        assert.ok(boxes[boxes.length - 1].x + boxes[boxes.length - 1].w <= RX - 20, `input ${index + 2}: ${pair.id}'s chips end before the right column`);
      }
    }
    const practice = alt.timeline.beats.find((beat) => beat.kind === 'practice');
    const end = drawnWith(alt, alt.timeline.duration);
    const line = end.texts.find((item) => item.text === expect.firstGold);
    assert.ok(line && near(line.x, LX + 36) && line.x + 0.6 * 11 * line.text.length <= RX - 8, `input ${index + 2}: ${expect.firstGold} ends before the right column`);
    assert.ok(end.texts.some((item) => item.text === `exact matches  ${expect.exact}` && near(item.x, RX + 12)), `input ${index + 2} ends on ${expect.exact} exact matches`);
    assert.equal(end.scene.pair.id, alt.trace.rows[expect.changed].id);
    const outro = alt.timeline.beats.find((beat) => beat.kind === 'outro');
    const seen = (beat, at, color) => ringsOn(drawnWith(alt, beat.start + at), color);
    assert.deepEqual([seen(outro, 1.05, COLOR.green), seen(outro, 1.35, COLOR.blue)], [expect.rescued, expect.partial], `input ${index + 2}: the outro rings its rescued pairs, then its partial credit`);
    const intro = alt.timeline.beats.find((beat) => beat.kind === 'practice-intro');
    assert.deepEqual(seen(intro, 0.55, COLOR.amber), expect.several, `input ${index + 2}: the practice intro rings its two-gold pairs`);
    const bar = (t) => drawnWith(alt, t).paths.find((item) => item.kind === 'fill' && item.alpha > 0 && near(item.box[0], RX + 44) && near(item.box[1], 248 + expect.changed * 30) && [COLOR.green, COLOR.blue, COLOR.red].includes(item.color));
    const before = bar(practice.start + 0.05), after = bar(practice.start + practice.duration - 1e-6);
    assert.ok(near((before ? before.box[2] - before.box[0] : 0), 120 * alt.trace.rows[expect.changed].f1, 1e-9), `input ${index + 2}: the changed bar starts at its first F1`);
    assert.ok(near(after.box[2] - after.box[0], 120 * alt.trace.practice.rows[expect.changed].f1, 1e-9), `input ${index + 2}: and ends at its practice F1`);
  });
});

test('every step of every further input ends without a ring and with every bar at its F1', () => {
  for (const alt of alternates) {
    for (const beat of alt.timeline.beats) {
      const drawn = drawnWith(alt, beat.start + beat.duration - 1e-6);
      for (const color of [COLOR.red, COLOR.green, COLOR.blue, COLOR.amber]) assert.deepEqual(ringsOn(drawn, color), [], `no ring at the end of ${beat.kind}`);
      drawn.scene.running.perPair.forEach((entry, index) => {
        if (entry.alpha <= 0) return;
        const bar = drawn.paths.find((item) => item.kind === 'fill' && near(item.box[0], RX + 44) && near(item.box[1], 248 + index * 30) && [COLOR.green, COLOR.blue, COLOR.red].includes(item.color));
        assert.ok(entry.f1 === 0 || (bar && near(bar.box[2] - bar.box[0], 120 * entry.f1, 1e-9)), `the bar of ${entry.id} at its F1 at the end of ${beat.kind}`);
      });
    }
    for (let t = 0; t <= alt.timeline.duration; t += 0.25) {
      const scene = sceneAt(alt.timeline, alt.trace, alt.data, t);
      assert.ok(scene.caption.length > 20 && scene.running.meanF1 >= 0 && scene.running.meanF1 <= 1, `consistent at ${t}`);
    }
  }
});

// The means add the unrounded scores and round once, as score_all does. Adding
// six-decimal roundings would give 0.756191 here, where Python's score_all gives
// 0.75619 (derive_trace on these pairs, run 2026-12-29): the deploys pairs with
// e3's gold answer "one day", whose worked scores are those of its practice.
test('the worked and practice means round once, after adding the unrounded scores, as score_all does', () => {
  const pairs = alternates[0].data.pairs.map((pair) => (pair.id === 'e3' ? { ...pair, gold: 'one day' } : pair));
  const golds = Object.fromEntries(pairs.map((pair) => [pair.id, [pair.gold]]));
  const own = buildTrace({ pairs, articles: alternates[0].data.articles, practice_golds: golds });
  assert.deepEqual(own.rows.map((row) => row.f1), [0.714286, 1, 0.666667, 0.4, 1]);
  assert.equal(own.mean_f1, 0.75619);
  assert.equal(own.practice.mean_f1, 0.75619);
});
