// The lesson animation must replay the real grounding check: its trace is
// compared with the fixture the Python suite derives from solution.py, its
// timeline must be a reading pace, and its scenes must stay consistent at
// every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, splitSentences, splitCitation, contentWords, checkGrounding, W, H } from '../scenarios/grounding-check-by-sentence-overlap/visuals/groundingModel.js';
import { DROP, CLOSE_IN, COLOR, CH_X0, CH_W, CH_H, SN_X0, SN_W, SN_H, BT_X0, BT_Y0, chunkY, sentenceY, ringBox, citeText } from '../scenarios/grounding-check-by-sentence-overlap/visuals/groundingModel.js';
import { near, motionRecorder } from './helpers/lesson-motion.mjs';

const read = (relative) => JSON.parse(fs.readFileSync(new URL(relative, import.meta.url), 'utf8'));
const data = read('../scenarios/grounding-check-by-sentence-overlap/python/fixtures/answer.json');
const expected = read('../scenarios/grounding-check-by-sentence-overlap/python/fixtures/expected-trace.json');
const trace = buildTrace(data);
const timeline = buildTimeline(trace, data);
const kinds = timeline.beats.map((beat) => beat.kind);
const stopwords = new Set(data.stopwords);

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual(splitSentences('Is it lost? Yes! Rotate it. Then stop'), ['Is it lost?', 'Yes!', 'Rotate it.', 'Then stop']);
  assert.deepEqual(splitCitation('Revoke it [c2, c3].'), { text: 'Revoke it.', cited: ['c2', 'c3'] });
  assert.deepEqual([...contentWords('Revoke the OLD key; revocation takes effect!', stopwords)].sort(), ['effect', 'key', 'old', 'revocation', 'revoke', 'takes']);
  assert.throws(() => checkGrounding('   ', data.chunks, data.threshold, stopwords), /no sentences/);
  assert.deepEqual(checkGrounding(data.answer, data.chunks, data.threshold, stopwords, true).map((row) => row.verdict), expected.practice.verdicts);
});

test('the timeline is a reading pace and complete: no beat under a second, about half a minute in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 1, `${beat.kind} lasts ${beat.duration} seconds`);
  for (const beat of timeline.beats.filter((b) => b.kind === 'sentence')) assert.ok(beat.duration >= 3 && beat.duration <= 3.5, 'about three seconds per sentence');
  assert.equal(timeline.beats.filter((b) => b.kind === 'sentence').length, expected.sentences.length);
  assert.deepEqual(kinds.filter((kind) => kind !== 'sentence'), ['intro', 'outro', 'practice-intro', 'practice']);
});

test('captions state the measured scores and the final scene holds every verdict, with the practice change', () => {
  const captions = timeline.beats.map((beat) => `${beat.caption} ${beat.captionLate || ''}`).join(' ');
  for (const phrase of ['4 of 4 passed', 'Sentence 1 (cites c1): 8 content words; shares 7 with c1 (0.875)', 'Sentence 2 (cites c3): 7 content words; shares 3 with c1 (0.429), 6 with c2 (0.857)',
    'Best c2 at 0.857, at or above 0.6: supported', 'Sentence 3 (cites c1): 6 content words; shares 1 with c1 (0.167)', 'Best c1 at 0.167, below 0.6: unsupported',
    'Every chunk shares only "key"', '5 with c2 (1.000)', '3 of 4 sentences supported; flagged: sentence 3', 'Sentence 2 scores 0.857 against c2 but cites c3: miscited',
    'Now 2 of 4 supported; flagged: sentence 2 (miscited), 3 (unsupported)']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  const outro = timeline.beats.find((beat) => beat.kind === 'outro');
  const atOutro = sceneAt(timeline, trace, data, outro.start + 0.1);
  assert.deepEqual(atOutro.sentences.map((s) => s.verdict), expected.sentences.map((s) => s.verdict));
  assert.deepEqual(atOutro.summary, { checked: 4, total: 4, supported: 3, flagged: ['3'] });
  assert.ok(atOutro.sentences.every((s) => s.verdictAlpha === 1 && s.link && s.link.alpha > 0));
  const end = sceneAt(timeline, trace, data, timeline.duration);
  assert.deepEqual(end.sentences.map((s) => s.verdict), expected.practice.verdicts);
  assert.deepEqual(end.sentences.map((s) => s.color), ['green', 'amber', 'red', 'green']);
  assert.deepEqual(end.summary, { checked: 4, total: 4, supported: 2, flagged: ['2 (miscited)', '3 (unsupported)'] });
  assert.equal(end.finished, true);
});

test('each sentence beat ends with its verdict stamped and its link drawn to the best chunk', () => {
  for (const beat of timeline.beats.filter((b) => b.kind === 'sentence')) {
    const scene = sceneAt(timeline, trace, data, beat.start + beat.duration - 0.01);
    const sentence = scene.sentences[beat.index];
    const entry = expected.sentences[beat.index];
    assert.equal(sentence.state, 'active');
    assert.equal(sentence.verdict, entry.verdict);
    assert.ok(sentence.verdictAlpha > 0.99, `verdict stamped for sentence ${entry.number}`);
    assert.equal(data.chunks[sentence.link.chunkIndex].id, entry.best);
    assert.ok(sentence.link.alpha > 0.99);
    assert.equal(scene.panel.number, entry.number);
    assert.deepEqual(scene.panel.scores.map((s) => s.score), entry.scores.map((s) => s.score));
    assert.ok(scene.panel.words.every((chip) => chip.alpha === 1));
    assert.equal(scene.chunks[sentence.link.chunkIndex].shared.size, entry.scores.find((s) => s.id === entry.best).shared.length);
  }
});

test('every sampled moment is consistent: alphas in range, done sentences keep their verdicts, captions present', () => {
  let maxChecked = 0;
  for (let t = 0; t <= timeline.duration; t += 0.25) {
    const scene = sceneAt(timeline, trace, data, t);
    assert.ok(scene.caption.length > 20, `caption at ${t}`);
    assert.equal(scene.sentences.length, expected.sentences.length);
    assert.equal(scene.chunks.length, data.chunks.length);
    for (const sentence of scene.sentences) {
      for (const value of [sentence.alpha, sentence.verdictAlpha, sentence.highlight, sentence.citeHighlight]) assert.ok(value >= 0 && value <= 1, `alpha at ${t}`);
      if (sentence.link) assert.ok(sentence.link.alpha >= 0 && sentence.link.alpha <= 1 && ['green', 'amber', 'red'].includes(sentence.link.color));
      if (sentence.state === 'done' && !scene.practice) assert.equal(sentence.verdict, expected.sentences[sentence.number - 1].verdict);
    }
    if (scene.panel) for (const s of scene.panel.scores) assert.ok(s.fill >= 0 && s.fill <= s.score + 1e-9, `fill at ${t}`);
    assert.ok(scene.summary.checked >= maxChecked, `checked count shrank at ${t}`);
    maxChecked = scene.summary.checked;
  }
});

test('drawScene runs against a bare 2D context at sampled moments', () => {
  const calls = new Set();
  const ctx = new Proxy({}, {
    get: (target, key) => (key === 'canvas' ? { width: W, height: H } : (...args) => { calls.add(String(key)); return undefined; }),
    set: () => true,
  });
  for (const t of [0, 1, 2.5, 3.6, 4.5, 5.5, 6.5, 7.9, 10, 12.5, 14.4, 17, 18.5, 21, 22, 24, timeline.duration]) {
    drawScene(ctx, sceneAt(timeline, trace, data, t));
  }
  for (const needed of ['fillRect', 'fillText', 'stroke', 'fill', 'beginPath', 'bezierCurveTo']) assert.ok(calls.has(needed), needed);
});

// ---------------------------------------------------------------- motion

// The recorder, with the canvas state that save and restore keep, rounded rectangles recorded as rectangles, and
// every curve recorded with its start, control points, end, colour and alpha.
const drawnAt = (seconds) => {
  const out = motionRecorder(W, H);
  const state = { globalAlpha: 1, fillStyle: '#000', strokeStyle: '#000', lineWidth: 1, font: '', textAlign: 'start' };
  const stack = [];
  const curves = [];
  let at = null;
  const ctx = new Proxy(out.ctx, {
    get: (target, key) => {
      if (key === 'roundRect') return (x, y, w, h) => target.rect(x, y, w, h);
      if (key === 'save') return () => stack.push({ ...state });
      if (key === 'restore') return () => { const saved = stack.pop(); if (saved) for (const [name, value] of Object.entries(saved)) { state[name] = value; target[name] = value; } };
      if (key === 'moveTo') return (x, y) => { at = [x, y]; target.moveTo(x, y); };
      if (key === 'bezierCurveTo') return (ax, ay, bx, by, x, y) => { curves.push({ from: at, c1: [ax, ay], c2: [bx, by], to: [x, y], color: state.strokeStyle, alpha: state.globalAlpha }); at = [x, y]; };
      return target[key];
    },
    set: (target, key, value) => { state[key] = value; target[key] = value; return true; },
  });
  const scene = sceneAt(timeline, trace, data, seconds);
  drawScene(ctx, scene);
  return { ...out, curves, scene };
};
const rising = (values, what) => values.forEach((value, step) => step === 0 || assert.ok(value >= values[step - 1] - 1e-9, `${what} only goes one way`));
const distinct = (values) => new Set(values.map((value) => value.toFixed(2))).size;
const momentsIn = (beat) => { const out = []; for (let t = beat.start; t < beat.start + beat.duration - 1e-6; t += 0.02) out.push(t); return out; };
const framesIn = (beat) => momentsIn(beat).map((t) => [t, drawnAt(t)]);
const beatsOf = (kind) => timeline.beats.filter((beat) => beat.kind === kind);
const endOf = (beat) => drawnAt(beat.start + beat.duration - 1e-6);
const centred = (item, box) => near((item.box[0] + item.box[2]) / 2, box[0] + box[2] / 2, 1e-6) && near((item.box[1] + item.box[3]) / 2, box[1] + box[3] / 2, 1e-6);
const isRing = (item) => item.kind === 'stroke' && [COLOR.amber, COLOR.green, COLOR.red].includes(item.color) && item.alpha > 0 && item.box[2] - item.box[0] > 0 && item.box[3] - item.box[1] > 0;
const ys = (frames, find) => frames.map(([, drawn]) => drawn.texts.find((item) => item.alpha > 0 && find(item))).filter(Boolean).map((item) => item.y);
// A text that drops (or, with `below`, rises) DROP px into its place and settles there.
const comesIn = (values, rest, what, below = false) => {
  rising(below ? values.map((y) => -y) : values, what);
  assert.ok(distinct(values) >= 5 && near(values[0], rest + (below ? DROP : -DROP), 1) && near(values[values.length - 1], rest, 1e-9), `${what} comes ${DROP} px into place`);
};
// A ring seen closing in on its box from CLOSE_IN px out, in its colour; gives the moment it was first seen.
const closing = (frames, kind, index, color, what) => {
  const seen = frames.map(([t, drawn]) => [t, drawn.paths.find((item) => isRing(item) && item.color === color && centred(item, ringBox(drawn.scene, { kind, index }))), ringBox(drawn.scene, { kind, index })]).filter(([, item]) => item);
  assert.ok(seen.length > 0, `${what} is ringed`);
  const widths = seen.map(([, item]) => item.box[2] - item.box[0]);
  const box = seen[seen.length - 1][2];
  rising(widths.map((w) => -w), `the ring on ${what}`);
  assert.ok(distinct(widths) >= 5 && near(widths[0], box[2] + 2 * CLOSE_IN, 0.6) && near(widths[widths.length - 1], box[2], 1e-9), `the ring on ${what} is seen closing in`);
  return seen[0][0];
};

test('the chunks and the sentences drop into place one after another, each box carrying its words', () => {
  const [beat] = beatsOf('intro');
  const frames = framesIn(beat);
  const chunkFirsts = data.chunks.map((chunk, index) => {
    const seen = frames.map(([t, drawn]) => [t, drawn, drawn.texts.find((item) => item.text === chunk.id && near(item.x, CH_X0 + 10) && item.alpha > 0)]).filter(([, , item]) => item);
    comesIn(seen.map(([, , item]) => item.y), chunkY(index) + 17, `chunk ${chunk.id}`);
    const first = chunk.text.split(' ')[0];
    for (const [, drawn, id] of seen) assert.ok(drawn.texts.some((item) => item.text === first && near(item.x, CH_X0 + 10) && near(item.y, id.y + 17, 1e-9)), `the words of ${chunk.id} ride with its box`);
    return seen[0][0];
  });
  const sentenceFirsts = trace.sentences.map((entry, index) => {
    const seen = frames.map(([t, drawn]) => [t, drawn, drawn.texts.find((item) => item.text === String(entry.number) && near(item.x, SN_X0 + 10) && item.alpha > 0)]).filter(([, , item]) => item);
    comesIn(seen.map(([, , item]) => item.y), sentenceY(index) + 17, `sentence ${entry.number}`);
    for (const [, drawn, number] of seen) assert.ok(drawn.texts.some((item) => item.text === citeText(entry) && near(item.y, number.y, 1e-9)), `the citation of sentence ${entry.number} rides with its box`);
    return seen[0][0];
  });
  for (const [firsts, what] of [[chunkFirsts, 'the chunks'], [sentenceFirsts, 'the sentences']]) {
    rising(firsts, `${what} come one after another`);
    assert.equal(distinct(firsts), firsts.length, `${what} come one after another`);
  }
});

test('the summary lines drop into the bottom panel as the intro and the outro begin', () => {
  const lines = [
    ['intro', `${trace.shipped.total} sentences to check against ${data.chunks.length} chunks`],
    ['outro', `${trace.summary.supported} of ${trace.sentences.length} sentences supported; flagged: sentence ${trace.summary.flagged.join(', ')}`],
  ];
  for (const [kind, count] of lines) {
    const frames = framesIn(beatsOf(kind)[0]);
    comesIn(ys(frames, (item) => item.text === count && near(item.x, BT_X0 + 12)), BT_Y0 + 24, `the count line of the ${kind}`);
    comesIn(ys(frames, (item) => item.text.startsWith(`threshold ${trace.threshold}:`) && near(item.x, BT_X0 + 12)), BT_Y0 + 48, `the threshold line of the ${kind}`);
  }
});

test("the shipped check rings each sentence's citation in amber in turn while its line drops into the panel, clear of the column headers", () => {
  const frames = framesIn(beatsOf('intro')[0]);
  const firsts = trace.sentences.map((entry, index) => closing(frames, 'cite', index, COLOR.amber, `the citation of sentence ${entry.number}`));
  rising(firsts, 'one citation after another');
  assert.equal(distinct(firsts), trace.sentences.length);
  const line = `what shipped: ${trace.shipped.with_citation} of ${trace.shipped.total} sentences cite a chunk, all pass`;
  comesIn(ys(frames, (item) => item.text === line && near(item.x, BT_X0 + 12)), BT_Y0 + 72, 'the line of the shipped check');
  for (const [t, drawn] of frames) {
    const onHeaders = drawn.texts.filter((item) => near(item.y, 62) && item.alpha > 0).map((item) => item.text);
    assert.deepEqual(onHeaders, ['retrieved chunks', 'answer sentences (each cites a chunk)'], `only the two headers stand on their line at ${t.toFixed(2)} s`);
  }
});

test('in each sentence beat the header drops in and the content words rise into the panel as chips, one after another', () => {
  for (const beat of beatsOf('sentence')) {
    const entry = trace.sentences[beat.index];
    const frames = framesIn(beat);
    comesIn(ys(frames, (item) => item.text.startsWith(`sentence ${entry.number}: `) && near(item.x, BT_X0 + 12)), BT_Y0 + 20, `the header of sentence ${entry.number}`);
    const end = endOf(beat);
    const chip = (drawn, word) => drawn.texts.find((item) => item.text === word && item.y > BT_Y0 + 28 && item.x < BT_X0 + 470 && item.alpha > 0);
    const firsts = entry.words.map((word) => {
      const rest = chip(end, word);
      const seen = frames.map(([t, drawn]) => [t, chip(drawn, word)]).filter(([, item]) => item && near(item.x, rest.x));
      comesIn(seen.map(([, item]) => item.y), rest.y, `the chip ${word} of sentence ${entry.number}`, true);
      return seen[0][0];
    });
    rising(firsts, `the chips of sentence ${entry.number} come in order`);
    assert.equal(distinct(firsts), entry.words.length, `the chips of sentence ${entry.number} come one after another`);
  }
});

test('the link grows along its curve to the best chunk with its score dropping in at the middle, and the verdict is stamped down into the corner', () => {
  for (const beat of beatsOf('sentence')) {
    const index = beat.index;
    const entry = trace.sentences[index];
    const chunkIndex = data.chunks.findIndex((chunk) => chunk.id === entry.best);
    const [x0, y0] = [SN_X0, sentenceY(index) + SN_H / 2];
    const [x1, y1] = [CH_X0 + CH_W, chunkY(chunkIndex) + CH_H / 2];
    const controls = [[x0, y0], [x0 - 110, y0], [x1 + 110, y1], [x1, y1]];
    const at = (u) => [0, 1].map((k) => (1 - u) ** 3 * controls[0][k] + 3 * (1 - u) ** 2 * u * controls[1][k] + 3 * (1 - u) * u ** 2 * controls[2][k] + u ** 3 * controls[3][k]);
    const frames = framesIn(beat);
    const ownCurve = (drawn) => drawn.curves.find((curve) => near(curve.from[0], x0) && near(curve.from[1], y0) && curve.alpha > 0);
    const ends = frames.map(([, drawn]) => ownCurve(drawn)).filter(Boolean).map((curve) => curve.to);
    rising(ends.map(([x]) => -x), `the link of sentence ${entry.number}`);
    assert.ok(distinct(ends.map(([x]) => x)) >= 5, `the link of sentence ${entry.number} is seen growing`);
    for (const [x, y] of ends) {
      // The end stands on the whole curve: find its place along it from x (the curve runs one way in x), then compare y.
      let [lo, hi] = [0, 1];
      for (let step = 0; step < 60; step += 1) { const mid = (lo + hi) / 2; if (at(mid)[0] > x) lo = mid; else hi = mid; }
      assert.ok(near(at(lo)[1], y, 1e-6), `the link of sentence ${entry.number} keeps to its curve`);
    }
    const last = ownCurve(endOf(beat));
    assert.deepEqual([last.c1, last.c2, last.to], controls.slice(1), `the link of sentence ${entry.number} ends whole on ${entry.best}`);
    const labelRest = (y0 + y1) / 2 - 5 + (index % 2 ? 11 : 0);
    comesIn(ys(frames, (item) => item.text === entry.score.toFixed(3) && near(item.x, (x0 + x1) / 2) && near(item.y, labelRest, DROP + 1)), labelRest, `the score on the link of sentence ${entry.number}`);
    const stampRest = sentenceY(index) + 17;
    comesIn(ys(frames, (item) => item.text === entry.verdict && near(item.x, SN_X0 + SN_W - 10) && near(item.y, stampRest, DROP + 1)), stampRest, `the stamp of sentence ${entry.number}`);
    comesIn(ys(frames, (item) => item.text.startsWith(`best ${entry.best} `) && near(item.x, BT_X0 + 12)), BT_Y0 + 80, `the verdict line of sentence ${entry.number}`, true);
  }
});

test('the outro tallies the verdicts: a ring closes on each stamp in turn, in its colour', () => {
  const frames = framesIn(beatsOf('outro')[0]);
  const firsts = trace.sentences.map((entry, index) => closing(frames, 'verdict', index, entry.verdict === 'supported' ? COLOR.green : COLOR.red, `the stamp of sentence ${entry.number}`));
  rising(firsts, 'one stamp after another');
  assert.equal(distinct(firsts), trace.sentences.length);
});

test('the practice intro rings the citations of the supported sentences, the ones the new rule reads', () => {
  const frames = framesIn(beatsOf('practice-intro')[0]);
  trace.sentences.forEach((entry, index) => {
    if (entry.verdict === 'supported') closing(frames, 'cite', index, COLOR.amber, `the citation of sentence ${entry.number}`);
    else assert.ok(frames.every(([, drawn]) => !drawn.paths.some((item) => isRing(item) && centred(item, ringBox(drawn.scene, { kind: 'cite', index })))), `sentence ${entry.number} is not supported, so the rule does not read its citation`);
  });
});

test("in the practice sentence 2's citation and then its best chunk are ringed in amber, its miscited stamp drops in, and the rule and the new count drop into the panel", () => {
  const frames = framesIn(beatsOf('practice')[0]);
  const changed = trace.sentences.filter((entry, index) => trace.practice.verdicts[index] !== entry.verdict);
  assert.deepEqual(changed.map((entry) => entry.number), [2]);
  for (const entry of changed) {
    const index = entry.number - 1;
    const chunkIndex = data.chunks.findIndex((chunk) => chunk.id === entry.best);
    const cite = closing(frames, 'cite', index, COLOR.amber, `the citation of sentence ${entry.number}`);
    const chunk = closing(frames, 'chunk', chunkIndex, COLOR.amber, `chunk ${entry.best}`);
    assert.ok(cite < chunk, 'the citation first, then the chunk it should have cited');
    const rest = sentenceY(index) + 17;
    const verdict = trace.practice.verdicts[index];
    comesIn(ys(frames, (item) => item.text === verdict && near(item.x, SN_X0 + SN_W - 10)), rest, `the ${verdict} stamp of sentence ${entry.number}`);
    const before = ys(frames, (item) => item.text === entry.verdict && near(item.x, SN_X0 + SN_W - 10) && near(item.y, rest, DROP + 1));
    assert.ok(before.length > 0 && before.every((y) => near(y, rest, 1e-9)), 'the old stamp holds still until the new one lands');
  }
  comesIn(ys(frames, (item) => item.text.startsWith('citations required:') && near(item.x, BT_X0 + 12)), BT_Y0 + 48, 'the rule line');
  const p = trace.practice;
  const count = `${p.supported} of ${trace.sentences.length} sentences supported; flagged: sentence ${p.flagged.map((number) => `${number} (${p.verdicts[number - 1]})`).join(', ')}`;
  comesIn(ys(frames, (item) => item.text === count && near(item.x, BT_X0 + 12)), BT_Y0 + 24, 'the new count');
  const old = ys(frames, (item) => item.text.startsWith(`${trace.summary.supported} of `) && near(item.x, BT_X0 + 12));
  assert.ok(old.length > 0 && old.every((y) => near(y, BT_Y0 + 24, 1e-9)), 'the old count holds still until the verdict lands');
});

test('every step ends on its own picture: no ring, every link whole, every box, stamp and line in its place', () => {
  for (const beat of timeline.beats) {
    const drawn = endOf(beat);
    assert.equal(drawn.paths.filter(isRing).length, 0, `no ring at the end of ${beat.kind}`);
    for (const curve of drawn.curves) {
      const index = trace.sentences.findIndex((entry, i) => near(curve.from[1], sentenceY(i) + SN_H / 2));
      const chunkIndex = data.chunks.findIndex((chunk) => chunk.id === trace.sentences[index].best);
      assert.deepEqual(curve.to, [CH_X0 + CH_W, chunkY(chunkIndex) + CH_H / 2], `the link of sentence ${index + 1} is whole at the end of ${beat.kind}`);
    }
    data.chunks.forEach((chunk, index) => assert.ok(drawn.texts.some((item) => item.text === chunk.id && near(item.x, CH_X0 + 10) && near(item.y, chunkY(index) + 17, 1e-9)), `${chunk.id} in place at the end of ${beat.kind}`));
    drawn.scene.sentences.forEach((sentence, index) => {
      assert.ok(drawn.texts.some((item) => item.text === String(sentence.number) && near(item.x, SN_X0 + 10) && near(item.y, sentenceY(index) + 17, 1e-9)), `sentence ${sentence.number} in place at the end of ${beat.kind}`);
      if (sentence.verdictAlpha > 0) assert.ok(drawn.texts.some((item) => item.text === sentence.verdict && near(item.x, SN_X0 + SN_W - 10) && near(item.y, sentenceY(index) + 17, 1e-9)), `the stamp of sentence ${sentence.number} in place at the end of ${beat.kind}`);
    });
    for (const item of drawn.texts.filter((text) => near(text.x, BT_X0 + 12) && text.y > BT_Y0)) {
      assert.ok([20, 24, 48, 72, 80].some((offset) => near(item.y, BT_Y0 + offset, 1e-9)), `"${item.text}" in its place at the end of ${beat.kind}`);
    }
  }
});
