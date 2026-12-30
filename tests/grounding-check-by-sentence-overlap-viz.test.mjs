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

// ---------------------------------------------------------------- further inputs

// After each rest the figure checks another runbook answer. Each must replay what the Python functions do, its captions
// must state its own sentences, scores and verdicts, its links must grow to its own best chunks with each chunk turning
// exactly its shared words green, its invented sentence must be stamped unsupported and its miscited one ringed with
// its best chunk in the practice, and every text must stay inside its box.
const alternateTraces = read('../scenarios/grounding-check-by-sentence-overlap/python/fixtures/alternate-traces.json');
const alternates = read('../scenarios/grounding-check-by-sentence-overlap/python/fixtures/alternate-inputs.json').map((input, index) => {
  const own = buildTrace(input);
  return { data: input, stored: alternateTraces[index], trace: own, timeline: buildTimeline(own, input) };
});
const drawnFor = (run, seconds) => {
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
  const scene = sceneAt(run.timeline, run.trace, run.data, seconds);
  drawScene(ctx, scene);
  return { ...out, curves, scene };
};
const framesFor = (run, beat) => momentsIn(beat).map((t) => [t, drawnFor(run, t)]);
const beatOf = (run, kind) => run.timeline.beats.find((beat) => beat.kind === kind);
const plain = (word) => word.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
const LESSON_WORDS = /\b(key|keys|gateway|scopes|revoke|revocation|restart|lost)\b|\bc[1-3]\b/i;
const FURTHER = [
  ["3 retrieved runbook chunks on the left and the assistant's 4-sentence answer on the right, each sentence ending in a citation.",
    "What shipped: a citation-presence check. Every sentence carries a bracket, so 4 of 4 passed, including the invented index rebuild.",
    "Sentence 1 (cites r1): 9 content words; shares 8 with r1 (0.889), 3 with r2 (0.333), 1 with r3 (0.111). Best r1 at 0.889, at or above 0.5: supported.",
    "Sentence 2 (cites r2): 9 content words; shares 1 with r1 (0.111), 1 with r2 (0.111), 0 with r3 (0.000). Best r1 at 0.111, below 0.5: unsupported. No chunk says this.",
    "Sentence 3 (cites r1, r2): 8 content words; shares 2 with r1 (0.250), 7 with r2 (0.875), 0 with r3 (0.000). Best r2 at 0.875, at or above 0.5: supported.",
    "Sentence 4 (cites r1): 10 content words; shares 1 with r1 (0.100), 1 with r2 (0.100), 9 with r3 (0.900). Best r3 at 0.900, at or above 0.5: supported.",
    "3 of 4 sentences supported; flagged: sentence 2. The shipped check passed all 4; the overlap check catches the one sentence no chunk supports.",
    "Practice variation: with citations required, a supported sentence must cite its best chunk, or it is miscited.",
    "Sentence 4 scores 0.900 against r3 but cites r1: miscited. Now 2 of 4 supported; flagged: sentence 2 (unsupported), 4 (miscited)."],
  ["3 retrieved runbook chunks on the left and the assistant's 4-sentence answer on the right, each sentence ending in a citation.",
    "What shipped: a citation-presence check. Every sentence carries a bracket, so 4 of 4 passed, including the invented CDN cache step.",
    "Sentence 1 (cites d1): 8 content words; shares 1 with d1 (0.125), 1 with d2 (0.125), 1 with d3 (0.125). Best d1 at 0.125, below 0.7: unsupported. Every chunk shares only \"rollback\": the step is invented.",
    "Sentence 2 (cites d2): 9 content words; shares 0 with d1 (0.000), 8 with d2 (0.889), 2 with d3 (0.222). Best d2 at 0.889, at or above 0.7: supported.",
    "Sentence 3 (cites d2): 10 content words; shares 1 with d1 (0.100), 2 with d2 (0.200), 9 with d3 (0.900). Best d3 at 0.900, at or above 0.7: supported.",
    "Sentence 4 (cites d3): 7 content words; shares 1 with d1 (0.143), 2 with d2 (0.286), 6 with d3 (0.857). Best d3 at 0.857, at or above 0.7: supported.",
    "3 of 4 sentences supported; flagged: sentence 1. The shipped check passed all 4; the overlap check catches the one sentence no chunk supports.",
    "Practice variation: with citations required, a supported sentence must cite its best chunk, or it is miscited.",
    "Sentence 3 scores 0.900 against d3 but cites d2: miscited. Now 2 of 4 supported; flagged: sentence 1 (unsupported), 3 (miscited)."],
];

test('the further inputs replay what the Python solution does, and their captions state their own sentences, scores and verdicts', () => {
  assert.equal(alternates.length, FURTHER.length);
  alternates.forEach((alt, index) => {
    assert.deepEqual(alt.trace, alt.stored);
    assert.deepEqual(alt.timeline.beats.map((beat) => beat.kind), kinds);
    const captions = alt.timeline.beats.flatMap((beat) => [beat.caption, beat.captionLate].filter(Boolean));
    assert.deepEqual(captions, FURTHER[index], `input ${index + 2}: every caption, in order`);
    assert.ok(!LESSON_WORDS.test(captions.join(' ')), `input ${index + 2} borrows nothing from the lesson's answer`);
    for (const beat of alt.timeline.beats) {
      for (const item of drawnFor(alt, beat.start + beat.duration - 1e-6).texts) {
        assert.ok(!LESSON_WORDS.test(item.text), `input ${index + 2}: "${item.text}" at the end of ${beat.kind}`);
      }
    }
    const outro = sceneAt(alt.timeline, alt.trace, alt.data, beatOf(alt, 'outro').start + 0.1);
    assert.deepEqual(outro.summary, { checked: 4, total: 4, supported: 3, flagged: alt.trace.summary.flagged.map(String) });
    const end = sceneAt(alt.timeline, alt.trace, alt.data, alt.timeline.duration);
    assert.deepEqual(end.sentences.map((s) => s.verdict), alt.stored.practice.verdicts);
    assert.deepEqual(end.sentences.map((s) => s.color), alt.stored.practice.verdicts.map((v) => ({ supported: 'green', miscited: 'amber', unsupported: 'red' })[v]));
    assert.equal(end.finished, true);
  });
});

test('each further input: in each sentence beat the link grows to its own best chunk with its score dropping in, the stamp comes down, and each chunk turns exactly its shared words green', () => {
  for (const alt of alternates) {
    for (const beat of alt.timeline.beats.filter((item) => item.kind === 'sentence')) {
      const index = beat.index;
      const entry = alt.trace.sentences[index];
      const chunkIndex = alt.data.chunks.findIndex((chunk) => chunk.id === entry.best);
      const [x0, y0] = [SN_X0, sentenceY(index) + SN_H / 2];
      const [x1, y1] = [CH_X0 + CH_W, chunkY(chunkIndex) + CH_H / 2];
      const frames = framesFor(alt, beat);
      const ownCurve = (drawn) => drawn.curves.find((curve) => near(curve.from[0], x0) && near(curve.from[1], y0) && curve.alpha > 0);
      const ends = frames.map(([, drawn]) => ownCurve(drawn)).filter(Boolean).map((curve) => curve.to);
      rising(ends.map(([x]) => -x), `the link of sentence ${entry.number}`);
      assert.ok(distinct(ends.map(([x]) => x)) >= 5, `the link of sentence ${entry.number} is seen growing`);
      const end = drawnFor(alt, beat.start + beat.duration - 1e-6);
      assert.deepEqual(ownCurve(end).to, [x1, y1], `the link of sentence ${entry.number} ends on ${entry.best}`);
      const labelRest = (y0 + y1) / 2 - 5 + (index % 2 ? 11 : 0);
      comesIn(ys(frames, (item) => item.text === entry.score.toFixed(3) && near(item.x, (x0 + x1) / 2) && near(item.y, labelRest, DROP + 1)), labelRest, `the score on the link of sentence ${entry.number}`);
      const stampRest = sentenceY(index) + 17;
      comesIn(ys(frames, (item) => item.text === entry.verdict && near(item.x, SN_X0 + SN_W - 10) && near(item.y, stampRest, DROP + 1)), stampRest, `the stamp of sentence ${entry.number}`);
      alt.data.chunks.forEach((chunk, c) => {
        const shared = new Set(entry.scores[c].shared);
        const words = end.texts.filter((item) => item.x >= CH_X0 + 10 - 1e-9 && item.x < CH_X0 + CH_W && item.y > chunkY(c) + 20 && item.y < chunkY(c) + CH_H);
        assert.equal(words.length, chunk.text.split(' ').length, `every word of ${chunk.id} is drawn`);
        for (const item of words) assert.equal(item.color === COLOR.green, shared.has(plain(item.text)), `"${item.text}" of ${chunk.id} for sentence ${entry.number}`);
        for (const word of shared) assert.ok(words.some((item) => plain(item.text) === word && item.color === COLOR.green), `the shared word ${word} turns green in ${chunk.id} for sentence ${entry.number}`);
        assert.equal(end.texts.some((item) => item.text === `shares ${shared.size}` && near(item.y, chunkY(c) + 17, 1e-9)), shared.size > 0, `the share count of ${chunk.id} for sentence ${entry.number}`);
      });
      const best = new Set(entry.scores[chunkIndex].shared);
      const own = end.texts.filter((item) => item.x >= SN_X0 + 10 - 1e-9 && item.x < SN_X0 + SN_W && item.y > sentenceY(index) + 20 && item.y < sentenceY(index) + SN_H);
      assert.equal(own.length, entry.text.split(' ').length, `every word of sentence ${entry.number} is drawn`);
      for (const item of own) assert.equal(item.color === COLOR.green, best.has(plain(item.text)), `"${item.text}" of sentence ${entry.number}`);
      const chips = end.texts.filter((item) => item.y > BT_Y0 + 30 && item.y < BT_Y0 + 75 && item.x < BT_X0 + 480);
      assert.deepEqual(chips.map((item) => item.text), entry.words, `the chips of sentence ${entry.number} are its content words`);
      assert.ok(chips.every((item) => near(item.y, BT_Y0 + 42, 1e-9) || near(item.y, BT_Y0 + 62, 1e-9)), `the chips of sentence ${entry.number} keep to two rows`);
      for (const item of chips) assert.equal(item.color === COLOR.green, best.has(item.text), `the chip ${item.text} of sentence ${entry.number}`);
      const verdictLine = `best ${entry.best} ${entry.score.toFixed(3)} ${entry.score >= alt.trace.threshold ? 'at or above' : 'below'} ${alt.trace.threshold}: ${entry.verdict}`;
      assert.ok(end.texts.some((item) => item.text === verdictLine && near(item.y, BT_Y0 + 80, 1e-9)), `the verdict line of sentence ${entry.number}`);
    }
  }
});

test("each further input: the shipped check rings every citation, the outro rings each stamp in its colour, the practice intro rings the supported citations, and the practice rings the miscited sentence and then its best chunk as its stamp drops in", () => {
  for (const alt of alternates) {
    const intro = framesFor(alt, beatOf(alt, 'intro'));
    rising(alt.trace.sentences.map((entry, index) => closing(intro, 'cite', index, COLOR.amber, `the citation of sentence ${entry.number}`)), 'one citation after another');
    const outro = framesFor(alt, beatOf(alt, 'outro'));
    rising(alt.trace.sentences.map((entry, index) => closing(outro, 'verdict', index, entry.verdict === 'supported' ? COLOR.green : COLOR.red, `the stamp of sentence ${entry.number}`)), 'one stamp after another');
    const rule = framesFor(alt, beatOf(alt, 'practice-intro'));
    alt.trace.sentences.forEach((entry, index) => {
      if (entry.verdict === 'supported') closing(rule, 'cite', index, COLOR.amber, `the citation of sentence ${entry.number}`);
      else assert.ok(rule.every(([, drawn]) => !drawn.paths.some((item) => isRing(item) && centred(item, ringBox(drawn.scene, { kind: 'cite', index })))), `sentence ${entry.number} is unsupported, so the rule does not read its citation`);
    });
    const frames = framesFor(alt, beatOf(alt, 'practice'));
    const changed = alt.trace.sentences.filter((entry, index) => alt.trace.practice.verdicts[index] !== entry.verdict);
    assert.equal(changed.length, 1);
    const [entry] = changed;
    const index = entry.number - 1;
    const cite = closing(frames, 'cite', index, COLOR.amber, `the citation of sentence ${entry.number}`);
    const chunk = closing(frames, 'chunk', alt.data.chunks.findIndex((item) => item.id === entry.best), COLOR.amber, `chunk ${entry.best}`);
    assert.ok(cite < chunk, 'the citation first, then the chunk it should have cited');
    comesIn(ys(frames, (item) => item.text === 'miscited' && near(item.x, SN_X0 + SN_W - 10)), sentenceY(index) + 17, `the miscited stamp of sentence ${entry.number}`);
    const p = alt.trace.practice;
    const count = `${p.supported} of 4 sentences supported; flagged: sentence ${p.flagged.map((number) => `${number} (${p.verdicts[number - 1]})`).join(', ')}`;
    comesIn(ys(frames, (item) => item.text === count && near(item.x, BT_X0 + 12)), BT_Y0 + 24, 'the new count');
    const last = frames.at(-1)[1].curves.find((curve) => near(curve.from[1], sentenceY(index) + SN_H / 2));
    assert.ok(last.color === COLOR.amber && near(last.alpha, 1, 1e-9), `the link of sentence ${entry.number} turns amber and full`);
  }
});

test('each further input: every text stays on the canvas and inside its box, and the scores on the links stay clear of one another', () => {
  const width = (item) => item.text.length * 0.6 * Number(/([\d.]+)px/.exec(item.font)[1]);
  for (const alt of alternates) {
    for (let t = 0; t <= alt.timeline.duration + 1e-9; t += 0.25) {
      const drawn = drawnFor(alt, Math.min(t, alt.timeline.duration));
      const texts = drawn.texts.filter((item) => item.alpha > 0);
      for (const item of texts) {
        const left = item.align === 'center' ? item.x - width(item) / 2 : item.align === 'right' ? item.x - width(item) : item.x;
        const right = left + width(item);
        assert.ok(left >= 0 && right <= W, `"${item.text}" on the canvas at ${t}`);
        const chunk = [0, 1, 2].find((c) => item.x >= CH_X0 && item.x < CH_X0 + CH_W && item.y > chunkY(c) && item.y < chunkY(c) + CH_H);
        if (chunk !== undefined) assert.ok(left >= CH_X0 + 4 && right <= CH_X0 + CH_W - 4 && item.y <= chunkY(chunk) + CH_H - 6, `"${item.text}" inside chunk ${chunk + 1} at ${t}`);
        const sentence = [0, 1, 2, 3].find((s) => item.x >= SN_X0 && item.x < SN_X0 + SN_W && item.y > sentenceY(s) && item.y < sentenceY(s) + SN_H);
        if (sentence !== undefined) assert.ok(left >= SN_X0 + 4 && right <= SN_X0 + SN_W - 4 && item.y <= sentenceY(sentence) + SN_H - 6, `"${item.text}" inside sentence ${sentence + 1} at ${t}`);
        if (item.y > BT_Y0) assert.ok(left >= BT_X0 + 4 && right <= BT_X0 + 844 - 4 && item.y <= BT_Y0 + 90, `"${item.text}" inside the score panel at ${t}`);
      }
      const scores = texts.filter((item) => item.align === 'center' && /^\d\.\d{3}$/.test(item.text));
      for (let a = 0; a < scores.length; a += 1) {
        for (let b = a + 1; b < scores.length; b += 1) assert.ok(Math.abs(scores[a].y - scores[b].y) >= 11, `the link scores ${scores[a].text} and ${scores[b].text} clear of each other at ${t}`);
      }
    }
    // With every link whole, no link runs through the score of another.
    const along = (curve, u) => [0, 1].map((k) => (1 - u) ** 3 * curve.from[k] + 3 * (1 - u) ** 2 * u * curve.c1[k] + 3 * (1 - u) * u ** 2 * curve.c2[k] + u ** 3 * curve.to[k]);
    for (const kind of ['outro', 'practice']) {
      const beat = beatOf(alt, kind);
      const drawn = drawnFor(alt, beat.start + beat.duration - 1e-6);
      assert.equal(drawn.curves.length, 4, `every link drawn at the end of the ${kind}`);
      alt.trace.sentences.forEach((entry, index) => {
        const chunkIndex = alt.data.chunks.findIndex((chunk) => chunk.id === entry.best);
        const labelY = (sentenceY(index) + SN_H / 2 + chunkY(chunkIndex) + CH_H / 2) / 2 - 5 + (index % 2 ? 11 : 0);
        const label = drawn.texts.find((item) => item.text === entry.score.toFixed(3) && item.align === 'center' && near(item.y, labelY, 1e-9));
        assert.ok(label, `the score of sentence ${entry.number} at the end of the ${kind}`);
        const half = (label.text.length * 6.3) / 2;
        for (const curve of drawn.curves.filter((item) => !near(item.from[1], sentenceY(index) + SN_H / 2))) {
          for (let u = 0; u <= 1; u += 0.005) {
            const [x, y] = along(curve, u);
            assert.ok(!(x > label.x - half && x < label.x + half && y > label.y - 8 && y < label.y + 2), `a link runs through the score ${label.text} of sentence ${entry.number} at the end of the ${kind}`);
          }
        }
      });
    }
  }
});
