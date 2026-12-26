// The lesson animation must replay the real parsers: its trace is compared
// with the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, labelShipped, clean, cleanFirstLine, read, collect, short, shown, ruleText,
  X_STRIP, STRIP_FULL, X_SHIPPED, X_RULE, rowY, W, H } from '../scenarios/take-the-teacher-answer-after-the-last-marker/visuals/answerMarkerModel.js';

const at = (relative) => new URL(`../scenarios/take-the-teacher-answer-after-the-last-marker/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(at('outputs.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(at('expected-trace.json'), 'utf8'));
const output = fs.readFileSync(at('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(at('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const endOf = (kind) => beatOf(kind).start + beatOf(kind).duration - 0.01;
const { marker: MARKER, labels: LABELS, outputs: OUTPUTS } = data;
const TEXTS = OUTPUTS.map(([, text]) => text);
const KEPT = [['t01', 'refund'], ['t02', 'shipping'], ['t03', 'exchange'], ['t04', 'account'], ['t05', 'refund'], ['t06', 'account'], ['t08', 'exchange'], ['t11', 'account'], ['t12', 'shipping']];
const REJECTED = [['t07', 'not a label'], ['t09', 'no marker'], ['t10', 'not a label']];
const INK = '#e9edf6', DIM = '#9aa5bd', GREEN = '#62d98a', RED = '#e2606c', STRIP = '#3a4560';
const near = (one, other) => Math.abs(one - other) < 1e-6;
const SCALE = STRIP_FULL / 145;
// The label of an output another way: walk back from its end, one place at a time, to the last marker, and clean by hand.
function readFromTheEnd(text, labels) {
  for (let start = text.length - MARKER.length; start >= 0; start -= 1) {
    if (text.slice(start, start + MARKER.length) === MARKER) {
      let tail = text.slice(start + MARKER.length);
      while (tail.length && ' .\n'.includes(tail[0])) tail = tail.slice(1);
      while (tail.length && ' .\n'.includes(tail[tail.length - 1])) tail = tail.slice(0, -1);
      const found = tail.toLowerCase();
      return labels.includes(found) ? [found, null] : [null, 'not a label'];
    }
  }
  return [null, 'no marker'];
}
// A context that writes down the text and the rectangles that are drawn, with their color and how solid they are.
function recorder() {
  const calls = new Set();
  const written = [];
  const rects = [];
  const state = { globalAlpha: 1 };
  const ctx = new Proxy({}, {
    get: (target, name) => (name === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(name));
      if (name === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle, alpha: state.globalAlpha });
      if (name === 'fillRect') rects.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.fillStyle, alpha: state.globalAlpha });
      return undefined;
    }),
    set: (target, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written, rects };
}
const drawn = (seconds) => { const out = recorder(); drawScene(out.ctx, scene(seconds)); return out; };
// The pieces of one color in one row of strips, as [first character, one past the last character], read back from what was drawn.
const pieces = (picture, place, color) => picture.rects.filter((rect) => rect.color === color && rect.h === 10 && near(rect.y, rowY(place) + 5))
  .map((rect) => [Math.round((rect.x - X_STRIP) / SCALE), Math.round((rect.x - X_STRIP + rect.w) / SCALE)]);
const ticks = (picture, place) => picture.rects.filter((rect) => rect.w === 2 && rect.h === 16 && near(rect.y, rowY(place) + 2)).map((rect) => Math.round((rect.x - X_STRIP) / SCALE));
const textAt = (picture, x, place) => picture.written.find((entry) => near(entry.x, x) && near(entry.y, rowY(place) + 14));

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual(collect(OUTPUTS, LABELS, MARKER), [KEPT, REJECTED]);
  for (const text of [...TEXTS, '', 'Answer:', 'refund', 'Answer:Answer: refund', 'Answer: refund Answer:', 'answer: refund', 'Answer: REFUND.\n\n', 'x Answer: . refund .', 'An Answer: account']) {
    assert.deepEqual(read(text, LABELS, MARKER), readFromTheEnd(text, LABELS), JSON.stringify(text));
  }
  assert.deepEqual([read('refund', LABELS, MARKER), read('Answer: billing', ['billing'], MARKER), read('Answer: shipping\nAnswer: Exchange.', LABELS, MARKER)], [[null, 'no marker'], ['billing', null], ['exchange', null]]);
  assert.deepEqual([labelShipped('x Answer: one Answer: two ', MARKER), labelShipped('  no marker here \n', MARKER), labelShipped(TEXTS[3], MARKER)], ['one Answer: two', 'no marker here', 'Account.']);
  assert.deepEqual([clean(' Account. '), clean('\nrefund\n'), clean('pre.order'), clean(' refund\n(confidence: high)')], ['account', 'refund', 'pre.order', 'refund\n(confidence: high)']);
  assert.deepEqual([cleanFirstLine(' refund\n(confidence: high)'), cleanFirstLine('\n\nexchange\nI am fairly sure.'), cleanFirstLine(''), cleanFirstLine(' \n '), cleanFirstLine(' Account. ')], ['refund', 'exchange', '', '', 'account']);
  assert.deepEqual(collect([...OUTPUTS, ...data.practice.more], LABELS, MARKER, cleanFirstLine), [[...KEPT, ['t13', 'refund'], ['t14', 'exchange']], [...REJECTED, ['t15', 'not a label']]]);
  assert.deepEqual([short('a\nb', 10), short('abcdefghij', 10), short('abcdefghijk', 10), shown(' refund'), shown('a\nb')], ['a / b', 'abcdefghij', 'abcdefg...', "' refund'", "'a\\nb'"]);
  assert.deepEqual([OUTPUTS.length, OUTPUTS[11][0]], [12, 't12'], 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty-one seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['intro', 'shipped', 'last', 'clean', 'check', 'totals', 'practice']);
});

test('captions state the measured results, in the names the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['12 outputs of the teacher', 'the marker Answer: stands: twice in 2 outputs, and nowhere in 1',
    'whatever follows the first marker is the label, and the whole output when there is no marker: 11 different labels, and 5 examples with one of the 4',
    'The rule takes what follows the last marker', 'Account. and ACCOUNT are both account',
    '3 outputs are set aside, each with its reason',
    'there are 9 examples with 4 different labels, where what shipped wrote 12 examples with 11',
    'Of 15 outputs, 9 are kept before the change, and 11 after it']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ['12 outputs of the teacher, and 4 labels: account, exchange, refund, shipping',
    't03     and one label. The shoes are...   exchange', 't04     Account.                          account', 't09     The parcel is late, and the ...   set aside: no marker',
    'as shipped:    12 examples with 11 different labels; 5 examples have one of the 4 labels',
    'with the rule: 9 examples with 4 different labels; 3 outputs are set aside']) assert.ok(output.includes(printed), printed);
  for (const printed of ['15 outputs: the twelve of the worked example, and three more', 't13  kept as refund', 't14  kept as exchange', 't15  set aside: not a label', 'kept: 11; set aside: 4']) assert.ok(practiceOutput.includes(printed), printed);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('every strip is as long as its text, with a tick at every marker, red from the first marker and green from the last', () => {
  const end = drawn(timeline.duration);
  TEXTS.forEach((text, place) => {
    const places = [];
    for (let found = text.indexOf(MARKER); found >= 0; found = text.indexOf(MARKER, found + 1)) places.push(found);
    assert.deepEqual(pieces(end, place, STRIP), [[0, text.length]], `row ${place}: the strip is as long as the text`);
    assert.deepEqual(ticks(end, place), places, `row ${place}: a tick at every marker`);
    const first = places.length ? places[0] + MARKER.length : 0;
    assert.deepEqual(pieces(end, place, RED), [[first, text.length]], `row ${place}: as shipped, from the first marker to the end, or all of it`);
    assert.deepEqual(pieces(end, place, GREEN), places.length ? [[places[places.length - 1] + MARKER.length, text.length]] : [], `row ${place}: the rule, from the last marker to the end`);
    // What is drawn last is seen: the green part lies over the red one, and the ticks over both.
    const order = (color) => end.rects.findIndex((rect) => rect.color === color && near(rect.y, rowY(place) + 5));
    if (places.length) assert.ok(order(STRIP) < order(RED) && order(RED) < order(GREEN), `row ${place}: green over red over the strip`);
  });
  assert.deepEqual([ticks(end, 2).length, ticks(end, 4).length, ticks(end, 8).length], [2, 2, 0]);
  assert.deepEqual(pieces(end, 8, RED), [[0, TEXTS[8].length]], 'the output without a marker is red from end to end');
  assert.ok(near(STRIP_FULL / Math.max(...TEXTS.map((text) => text.length)), SCALE), 'the longest output fills the width');
});

test('the labels are written beside the strips: as shipped in red where they are not labels, and the rule in green or with its reason', () => {
  const end = drawn(timeline.duration);
  const shippedLabels = TEXTS.map((text) => labelShipped(text, MARKER));
  TEXTS.forEach((text, place) => {
    const left = textAt(end, X_SHIPPED, place);
    assert.deepEqual([left.text, left.color], [short(shippedLabels[place], 31), LABELS.includes(shippedLabels[place]) ? INK : RED], `row ${place}: as shipped`);
    const [label, reason] = read(text, LABELS, MARKER);
    const right = textAt(end, X_RULE, place);
    assert.deepEqual([right.text, right.color], label === null ? [`set aside: ${reason}`, DIM] : [label, GREEN], `row ${place}: the rule`);
  });
  assert.equal(TEXTS.filter((text, place) => textAt(end, X_SHIPPED, place).color === RED).length, 7);
  // Step by step: the text after the last marker, the same cleaned, and then the verdict.
  const stage = (kind) => drawn(endOf(kind));
  assert.deepEqual([3, 9, 6].map((place) => textAt(stage('last'), X_RULE, place).text), ["' Account.'", "' refund or exchange'", "' billing'"]);
  assert.deepEqual([3, 9, 6].map((place) => textAt(stage('clean'), X_RULE, place).text), ['account', 'refund or exchange', 'billing']);
  assert.deepEqual([3, 9, 6].map((place) => textAt(stage('check'), X_RULE, place).text), ['account', 'set aside: not a label', 'set aside: not a label']);
  assert.deepEqual(['last', 'clean', 'check'].map((kind) => textAt(stage(kind), X_RULE, 8).text), ['set aside: no marker', 'set aside: no marker', 'set aside: no marker'], 'without a marker there is nothing to clean');
  assert.equal(textAt(stage('shipped'), X_RULE, 0), undefined, 'the rule is not shown while what shipped is told');
});

test('the final scene holds every output, both totals, and the practice line', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual([end.listed, end.shippedRows, end.lastRows, end.cleanRows, end.checkRows, end.shippedLine, end.ruleLine, end.practiceLine, end.longest], [12, 12, 12, 12, 12, 1, 1, 1, 145]);
  assert.deepEqual([end.shipped, end.rule, end.practice], [{ examples: 12, different: 11, known: 5 }, { kept: 9, different: 4, rejected: 3 }, { outputs: 15, before: 9, after: 11, rejected: 4 }]);
  assert.deepEqual(end.outputs.map((row) => [row.ticket, row.rule.label, row.rule.reason]).filter((row) => row[1] !== null).map((row) => [row[0], row[1]]), KEPT);
  assert.deepEqual(end.outputs.filter((row) => row.rule.reason !== null).map((row) => [row.ticket, row.rule.reason]), REJECTED);
  assert.deepEqual(end.outputs.map((row) => ruleText(end, row, 0).kind), ['label', 'label', 'label', 'label', 'label', 'label', 'aside', 'label', 'aside', 'aside', 'label', 'label']);
});

test('every sampled moment is consistent: twelve outputs, values in range, and steps that only add', () => {
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    assert.ok(now.caption.length > 20, `caption at ${t}`);
    assert.equal(now.outputs.length, 12);
    const rows = [now.listed, now.shippedRows, now.lastRows, now.cleanRows, now.checkRows];
    const lines = [now.shippedLine, now.ruleLine, now.practiceLine];
    for (const value of rows) assert.ok(value >= 0 && value <= 12);
    for (const value of lines) assert.ok(value >= 0 && value <= 1);
    // Each column starts when the one before it is complete.
    for (let index = 1; index < rows.length; index += 1) if (rows[index] > 0) assert.ok(near(rows[index - 1], 12), `at ${t}`);
    if (now.ruleLine > 0) assert.ok(near(now.checkRows, 12));
    if (before) [...rows, ...lines].forEach((value, index) => assert.ok(value >= before[index] - 1e-9, `nothing is taken back at ${t}`));
    before = [...rows, ...lines];
  }
  assert.deepEqual([scene(0).listed, scene(0).shippedRows], [0, 0]);
});

test('drawScene writes the results into the finished picture, and runs against a bare 2D context at sampled moments', () => {
  const { ctx, calls, written } = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  written.length = 0;
  drawScene(ctx, scene(timeline.duration));
  for (const needed of ['fillRect', 'fillText']) assert.ok(calls.has(needed), needed);
  const texts = written.map((entry) => entry.text);
  for (const text of ['twelve outputs of the teacher, and where each way finds the label', 'id', 'the output, with its markers', 'as shipped', 'after the last marker',
    'as shipped, after the first marker: 12 examples with 11 different labels, and 5 with one of the 4',
    'with the rule, after the last marker and checked: 9 examples with 4 different labels, and 3 set aside',
    'practice: with a note under the answer in three more outputs, 9 of 15 are kept before the change and 11 after',
    'a marker', 'taken as the label, as shipped', 'taken by the rule']) assert.ok(texts.includes(text), text);
  const early = drawn(endOf('intro'));
  assert.ok(!early.written.some((entry) => entry.text === 'as shipped') && early.rects.every((rect) => rect.color !== RED || rect.y > 400), 'at first there are only the strips and their ticks');
});
