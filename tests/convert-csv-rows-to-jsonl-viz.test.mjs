// The lesson animation must replay the real parse and decisions: its trace is
// compared with the fixture the Python suite derives from solution.py and
// csv.DictReader, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, parseCsv, splitOnCommas, rowsToExamples, jsonLine, W, H } from '../scenarios/convert-csv-rows-to-jsonl/visuals/csvJsonlModel.js';

const read = (relative) => JSON.parse(fs.readFileSync(new URL(relative, import.meta.url), 'utf8'));
const data = read('../scenarios/convert-csv-rows-to-jsonl/python/fixtures/export.json');
const expected = read('../scenarios/convert-csv-rows-to-jsonl/python/fixtures/expected-trace.json');
const trace = buildTrace(data);
const timeline = buildTimeline(trace, data);
const kinds = timeline.beats.map((beat) => beat.kind);

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual(parseCsv(data.csv_text).slice(1).map((fields) => fields.length), [4, 4, 4, 4, 4], 'the field walker agrees with csv.DictReader');
  assert.deepEqual(parseCsv('a,"b ""x"" c",d\n')[0], ['a', 'b "x" c', 'd'], 'a doubled quote inside quotes is one quote');
  assert.deepEqual(splitOnCommas(data.csv_text).map((fields) => fields.length), [4, 5, 4, 2, 4, 4]);
  assert.equal(jsonLine({ prompt: 'A?', completion: 'one\ntwo "q"' }), '{"prompt": "A?", "completion": "one\\ntwo \\"q\\""}');
  const practice = rowsToExamples(trace.rows, 93);
  assert.deepEqual(practice.skipped.too_long, ['t1'], 'one under the longest example drops it');
  assert.deepEqual(rowsToExamples(trace.rows, 94).skipped.too_long, [], 'exactly the budget still fits');
});

test('the timeline is a reading pace and complete: no beat under a second, about half a minute in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 1, `${beat.kind} lasts ${beat.duration} seconds`);
  for (const beat of timeline.beats.filter((b) => b.kind === 'row')) assert.ok(beat.duration >= 2.2 && beat.duration <= 3, 'about three seconds per row');
  assert.equal(timeline.beats.filter((beat) => beat.kind === 'row').length, 5);
  assert.deepEqual(kinds.filter((kind) => kind !== 'row'), ['intro', 'outro', 'practice-intro', 'practice']);
});

test('captions state the measured numbers and the scenes end in the right states', () => {
  const captions = timeline.beats.map((beat) => `${beat.caption} ${beat.captionLate || ''}`).join(' ');
  for (const phrase of ['6 lines with 4, 5, 4, 2, 4, 4 fields', 'two of the 5 rows shredded', 't1: 4 fields, no quotes', 'kept as JSONL line 1',
    'split on commas would give 5 fields', 'kept as JSONL line 2', 'spans two lines of the file', '4 and 2 fields', 'line break as two characters',
    'skipped as not_closed', 'skipped as empty_reply', '5 rows read, 3 examples kept', 'not_closed t4; empty_reply t5', 'budget of 90',
    't1 is 94 characters', 't2 (79) and t3 (76) fit', '2 examples kept']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  const outro = timeline.beats.find((beat) => beat.kind === 'outro');
  const atOutro = sceneAt(timeline, trace, data, outro.start + 0.1);
  assert.deepEqual(atOutro.output.map((line) => line.id), ['t1', 't2', 't3']);
  assert.deepEqual(atOutro.output.map((line) => line.text), expected.steps.filter((step) => step.decision === 'kept').map((step) => step.line));
  assert.deepEqual(atOutro.skipped.map((entry) => [entry.id, entry.reason]), [['t4', 'not_closed'], ['t5', 'empty_reply']]);
  assert.deepEqual(atOutro.counts, { rows: 5, kept: 3, skipped: 2 });
  assert.deepEqual(atOutro.rows.map((row) => row.state), ['kept', 'kept', 'kept', 'skipped', 'skipped']);
  assert.equal(atOutro.meter, null);
  const end = sceneAt(timeline, trace, data, timeline.duration);
  assert.deepEqual(end.meter.items.map((item) => [item.id, item.chars, item.over]), [['t1', 94, true], ['t2', 79, false], ['t3', 76, false]]);
  assert.equal(end.meter.kept, 2);
  assert.equal(end.meter.budget, 90);
  assert.equal(end.finished, true);
});

test('each row beat parses its row, shows the shards, decides, and delivers the line or the skip', () => {
  let delivered = 0;
  for (const beat of timeline.beats.filter((b) => b.kind === 'row')) {
    const mid = sceneAt(timeline, trace, data, beat.start + 1.9);
    assert.equal(mid.parser.id, beat.step.id);
    assert.deepEqual(mid.parser.fields.map((field) => field.value), beat.step.fields);
    assert.ok(mid.parser.fields.every((field) => field.alpha === 1), 'all four fields are in place before the decision');
    assert.deepEqual(mid.parser.shards, beat.step.naive_lines);
    assert.equal(mid.parser.decision, beat.step.decision);
    assert.equal(mid.rows[beat.index].state, beat.step.decision === 'kept' ? 'kept' : 'skipped');
    const end = sceneAt(timeline, trace, data, beat.start + beat.duration - 0.01);
    delivered += 1;
    assert.equal(end.counts.rows, delivered, `row ${beat.step.id} delivered by the end of its beat`);
    assert.equal(end.parser.moving, false);
  }
});

test('every sampled moment is consistent: counts never fall, states only settle, captions present', () => {
  let lastRows = 0;
  for (let t = 0; t <= timeline.duration; t += 0.25) {
    const scene = sceneAt(timeline, trace, data, t);
    assert.ok(scene.caption.length > 20, `caption at ${t}`);
    assert.ok(scene.counts.rows >= lastRows, `rows read fell at ${t}`);
    lastRows = scene.counts.rows;
    assert.equal(scene.counts.kept + scene.counts.skipped, scene.counts.rows);
    assert.equal(scene.rows.length, 5);
    assert.ok(scene.output.length <= 3 && scene.skipped.length <= 2);
    for (const row of scene.rows) assert.ok(['pending', 'active', 'kept', 'skipped'].includes(row.state));
    if (scene.meter) for (const item of scene.meter.items) assert.ok(item.shown >= 0 && item.shown <= item.chars + 1e-9);
  }
});

test('drawScene runs against a bare 2D context at sampled moments', () => {
  const calls = new Set();
  const ctx = new Proxy({}, {
    get: (target, key) => (key === 'canvas' ? { width: W, height: H } : (...args) => { calls.add(String(key)); return undefined; }),
    set: () => true,
  });
  for (const t of [0, 1, 2, 3, 3.5, 4.2, 4.8, 5.5, 6.5, 7.5, 9, 10.5, 12, 13.2, 15, 16.8, 18.5, 19.5, 21.5, 23, 24.5, timeline.duration]) {
    drawScene(ctx, sceneAt(timeline, trace, data, t));
  }
  for (const needed of ['fillRect', 'fillText', 'stroke', 'fill', 'beginPath']) assert.ok(calls.has(needed), needed);
});

// After each rest the figure converts another export. Each must replay what
// the Python functions do, its captions must state its own rows, counts and
// decisions, every row must be parsed, split, decided and carried to its own
// slot, and its split chips must stay inside the parser panel.
import { motionRecorder } from './helpers/lesson-motion.mjs';
const alternateTraces = read('../scenarios/convert-csv-rows-to-jsonl/python/fixtures/alternate-traces.json');
const alternates = read('../scenarios/convert-csv-rows-to-jsonl/python/fixtures/alternate-inputs.json').map((input, index) => {
  const own = buildTrace(input);
  return { data: input, stored: alternateTraces[index], trace: own, timeline: buildTimeline(own, input) };
});
const sceneOf = (run, seconds) => sceneAt(run.timeline, run.trace, run.data, seconds);
// The recorder, with rounded rectangles recorded as rectangles.
const drawnFor = (run, seconds) => {
  const out = motionRecorder(W, H);
  const ctx = new Proxy(out.ctx, {
    get: (target, key) => (key === 'roundRect' ? (x, y, w, h) => target.rect(x, y, w, h) : target[key]),
    set: (target, key, value) => { target[key] = value; return true; },
  });
  drawScene(ctx, sceneOf(run, seconds));
  return out;
};
const PARSER = [324, 78, 596, 378];                 // the parser panel the model draws (checked below)
const DECISION = [334, 340];                        // where a decided row's chip starts
const outSlot = (n) => [616, 78 + n * 52];          // the n-th JSONL line
const skipSlot = (n) => [616, 262 + n * 18];        // the n-th entry of the skipped box
const FURTHER = [
  ['5 rows of the support export, one ticket per record: id, question, reply, status. Two replies are quoted: one holds a comma, one holds a line break.',
    'That gives 6 lines with 4, 5, 3, 2, 4, 4 fields: 3 broken lines, two of the 5 rows shredded.',
    'd1: 4 fields, no quotes. Status closed, reply present: kept as JSONL line 1.',
    'd2: the reply is quoted, so the comma inside it stays in one field; split on commas would give 5 fields. Status closed, reply present: kept as JSONL line 2.',
    'd3: the quoted reply spans two lines of the file, and the module reads it as one field (split on commas would give 3 and 2 fields). json.dumps writes the line break as two characters, so JSONL line 3 stays one line.',
    'd4: status "pending", so it is skipped as not_closed; the reply is never looked at.',
    'd5: status closed, but the reply is empty after strip, so it is skipped as empty_reply.',
    '5 rows read, 3 examples kept: JSONL lines 1 to 3. Skipped: not_closed d4; empty_reply d5. Each kept line is one JSON object, and the line break inside d3 travels as two characters.',
    'a character budget of 80 on the prompt plus the completion',
    'd3 is 84 characters, over the budget of 80, so it is skipped as too_long; d1 (72) and d2 (67) fit. 2 examples kept.'],
  ['Two replies are quoted: one holds a comma, one holds a line break.',
    'That gives 6 lines with 5, 4, 3, 2, 4, 4 fields: 3 broken lines, two of the 5 rows shredded.',
    'b1: the reply is quoted, so the comma inside it stays in one field; split on commas would give 5 fields. Status closed, reply present: kept as JSONL line 1.',
    'b2: 4 fields, no quotes. Status closed, reply present: kept as JSONL line 2.',
    'b3: the quoted reply spans two lines of the file, and the module reads it as one field (split on commas would give 3 and 2 fields).',
    'b4: status closed, but the reply is empty after strip, so it is skipped as empty_reply.',
    'b5: status "open", so it is skipped as not_closed; the reply is never looked at.',
    '5 rows read, 3 examples kept: JSONL lines 1 to 3. Skipped: not_closed b5; empty_reply b4. Each kept line is one JSON object, and the line break inside b3 travels as two characters.',
    'b2 is 81 characters, over the budget of 75, so it is skipped as too_long; b1 (67) and b3 (64) fit. 2 examples kept.'],
];

test('the further inputs replay what the Python solution does, and their captions and the drawn summary state their own rows, counts and decisions', () => {
  assert.equal(alternates.length, FURTHER.length);
  alternates.forEach((alt, index) => {
    assert.deepEqual(alt.trace, alt.stored);
    const captions = alt.timeline.beats.map((beat) => `${beat.caption} ${beat.captionLate || ''}`).join(' ');
    for (const phrase of FURTHER[index]) assert.ok(captions.includes(phrase), `input ${index + 2}: ${phrase}`);
    assert.ok(!/\bt[1-5]\b|API key|invoice|write scope/.test(captions), `input ${index + 2} borrows nothing from the lesson's export`);
    const shredded = alt.trace.steps.filter((step) => step.naive_lines.map((line) => line.length).join() !== '4');
    assert.deepEqual([alt.trace.naive.lines.length, alt.trace.steps.length, shredded.length], [6, 5, 2], 'the drawn "six lines for five rows: two rows shredded" holds');
    const outro = alt.timeline.beats.find((beat) => beat.kind === 'outro');
    const atOutro = sceneOf(alt, outro.start + 0.1);
    assert.deepEqual(atOutro.output.map((line) => line.text), alt.trace.steps.filter((step) => step.decision === 'kept').map((step) => step.line));
    assert.deepEqual(atOutro.skipped.map((entry) => [entry.id, entry.reason]), alt.trace.steps.filter((step) => step.decision !== 'kept').map((step) => [step.id, step.decision]));
    assert.deepEqual(atOutro.counts, { rows: 5, kept: 3, skipped: 2 });
    const end = sceneOf(alt, alt.timeline.duration);
    assert.deepEqual(end.meter.items.map((item) => [item.id, item.chars, item.over]),
      alt.trace.practice.steps.filter((step) => step.decision === 'kept' || step.decision === 'too_long').map((step) => [step.id, step.chars, step.decision === 'too_long']));
    assert.deepEqual([end.meter.items.filter((item) => item.over).length, end.meter.kept, end.meter.budget], [1, 2, alt.data.max_chars]);
  });
});

test('each further input: every row is parsed into its fields and split into its shards, and once decided its chip travels straight to its own slot', () => {
  for (const alt of alternates) {
    let kept = 0;
    let skipped = 0;
    for (const beat of alt.timeline.beats.filter((b) => b.kind === 'row')) {
      const step = beat.step;
      const mid = sceneOf(alt, beat.start + 1.9);
      assert.deepEqual(mid.parser.fields.map((field) => field.value), step.fields);
      assert.deepEqual(mid.parser.shards, step.naive_lines);
      assert.equal(mid.parser.decision, step.decision);
      const label = step.decision === 'kept' ? `${step.id}: line ${kept + 1}` : `${step.id}: ${step.decision}`;
      const [toX, toY] = step.decision === 'kept' ? outSlot(kept) : skipSlot(skipped);
      const points = [];
      for (let t = beat.start; t < beat.start + beat.duration; t += 0.02) {
        const chip = drawnFor(alt, t).texts.find((item) => item.text === label);
        if (chip) points.push([chip.x - 8, chip.y - 15]);
      }
      assert.ok(points.length >= 10 && new Set(points.map(([x]) => x.toFixed(1))).size >= 8, `${label} is seen travelling`);
      for (const [x, y] of points) assert.ok(Math.abs((x - DECISION[0]) * (toY - DECISION[1]) - (y - DECISION[1]) * (toX - DECISION[0])) < 1e-6, `${label} keeps to the straight way`);
      points.forEach(([x], i) => i === 0 || assert.ok(x >= points[i - 1][0], `${label} only goes toward its slot`));
      const end = sceneOf(alt, beat.start + beat.duration - 0.01);
      assert.equal(end.parser.moving, false);
      if (step.decision === 'kept') { assert.equal(end.output[kept].text, step.line); kept += 1; } else { assert.deepEqual([end.skipped[skipped].id, end.skipped[skipped].reason], [step.id, step.decision]); skipped += 1; }
      assert.deepEqual(end.counts, { rows: kept + skipped, kept, skipped });
    }
  }
});

test('each further input: the split chips stay inside the parser panel, every text stays on the canvas, and each meter bar ends before its count', () => {
  alternates.forEach((alt, number) => {
    for (let t = 0; t <= alt.timeline.duration; t += 0.1) {
      const drawn = drawnFor(alt, t);
      assert.ok(drawn.paths.some((path) => path.kind === 'fill' && path.box.join() === PARSER.join()), 'the parser panel is where this test expects it');
      for (const item of drawn.texts) {
        const width = item.text.length * Number(/([\d.]+)px/.exec(item.font)[1]) * 0.61;
        const left = item.align === 'right' ? item.x - width : item.x;
        assert.ok(left >= 4 && left + width <= W - 4, `input ${number + 2} at ${t.toFixed(1)}: "${item.text}" stays on the canvas`);
      }
      for (const chip of drawn.paths.filter((path) => path.kind === 'stroke' && Math.abs(path.box[3] - path.box[1] - 15) < 1e-6)) {
        assert.ok(chip.box[2] <= PARSER[2] - 2, `input ${number + 2} at ${t.toFixed(1)}: a split chip ends at ${chip.box[2].toFixed(1)}, inside the parser panel`);
      }
    }
    const end = drawnFor(alt, alt.timeline.duration);
    for (const item of sceneOf(alt, alt.timeline.duration).meter.items) {
      const bar = end.rects.find((rect) => rect.color !== '#141b2c' && Math.abs(rect.h - 14) < 1e-6 && Math.abs(rect.w - item.chars * 1.96) < 1e-6);
      const count = end.texts.find((text) => text.text === String(item.chars) && text.align === 'right');
      assert.ok(bar.x + bar.w <= count.x - count.text.length * 6.1 - 2, `input ${number + 2}: ${item.id}'s bar ends before its count`);
    }
  });
});
